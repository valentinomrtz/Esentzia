// Server Actions de proveedores con sesión, BD y `fetch` simulados (sin red ni Supabase).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import detailFixture from "@/tests/fixtures/scento/detail.json";
import searchFixture from "@/tests/fixtures/scento/search.json";

vi.mock("server-only", () => ({}));
const getAllowedUser = vi.fn();
vi.mock("@/lib/auth/session", () => ({ getAllowedUser: () => getAllowedUser() }));
const upsertFragranceFromProvider = vi.fn();
vi.mock("@/lib/db", () => ({
  upsertFragranceFromProvider: (...a: unknown[]) => upsertFragranceFromProvider(...a),
}));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
let actions: typeof import("@/app/(app)/coleccion/provider-actions");

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("FRAGRANCE_PROVIDER", "");
  vi.stubEnv("FRAGELLA_API_KEY", "");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  getAllowedUser.mockReset().mockResolvedValue({ id: "u1", email: "yo@x.com" });
  upsertFragranceFromProvider.mockReset();
  actions = await import("@/app/(app)/coleccion/provider-actions");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("searchFragrances", () => {
  it("sin sesión → unauthorized sin tocar la red", async () => {
    getAllowedUser.mockResolvedValue(null);
    const r = await actions.searchFragrances({ query: "layton" });
    expect(r).toMatchObject({ ok: false, code: "unauthorized" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("entrada no válida → invalid_input con mensaje en español", async () => {
    const r = await actions.searchFragrances({ query: "   " });
    expect(r).toEqual({ ok: false, code: "invalid_input", message: "Escribe qué perfume buscas" });
    const r2 = await actions.searchFragrances({ query: 5 } as unknown as { query: string });
    expect(r2).toMatchObject({ ok: false, code: "invalid_input" });
  });

  it("busca en Scento sin respaldo configurado", async () => {
    fetchMock.mockResolvedValue(json(searchFixture));
    const r = await actions.searchFragrances({ query: "layton" });
    expect(r).toMatchObject({ ok: true, fuente: "scento", fallbackDisponible: false });
    if (!r.ok) throw new Error();
    expect(r.page.results[0]?.id_externo).toBe("layton-parfums-de-marly");
    expect("cuotaFallback" in r).toBe(false);
  });

  it("con Fragella configurado: fallbackDisponible y cuota, sin buscar en Fragella", async () => {
    vi.resetModules();
    vi.stubEnv("FRAGELLA_API_KEY", "k");
    actions = await import("@/app/(app)/coleccion/provider-actions");
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("fragella")
        ? json({
            usage: { requests_made: 2, requests_remaining: 18 },
            limit: { total_effective_limit: 20 },
          })
        : json(searchFixture),
    );
    const r = await actions.searchFragrances({ query: "layton" });
    expect(r).toMatchObject({
      ok: true,
      fallbackDisponible: true,
      cuotaFallback: { restantes: 18, limite: 20 },
    });
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls.some((u) => u.includes("/fragrances"))).toBe(false);
  });

  it("error del proveedor → código y mensaje del catálogo, nunca el crudo", async () => {
    fetchMock.mockResolvedValue(json({ basura: "Error interno con secretos" }));
    const r = await actions.searchFragrances({ query: "layton" });
    expect(r).toEqual({
      ok: false,
      code: "invalid_response",
      message: "El proveedor devolvió datos que no entendemos. Prueba con el alta manual.",
    });
  });

  it("límite de 30 búsquedas por minuto → rate_limited", async () => {
    fetchMock.mockResolvedValue(json(searchFixture));
    for (let i = 0; i < 30; i++) {
      expect((await actions.searchFragrances({ query: "layton" })).ok).toBe(true);
    }
    expect(await actions.searchFragrances({ query: "layton" })).toMatchObject({
      ok: false,
      code: "rate_limited",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1); // el resto, de la caché
  });
});

describe("searchFallback", () => {
  it("sin respaldo → not_configured; < 3 caracteres → invalid_input", async () => {
    expect(await actions.searchFallback({ query: "sauvage" })).toMatchObject({
      ok: false,
      code: "not_configured",
    });
    expect(await actions.searchFallback({ query: "ab" })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cuota agotada → mensaje claro", async () => {
    vi.resetModules();
    vi.stubEnv("FRAGELLA_API_KEY", "k");
    actions = await import("@/app/(app)/coleccion/provider-actions");
    fetchMock.mockResolvedValue(json({}, 429));
    expect(await actions.searchFallback({ query: "sauvage" })).toEqual({
      ok: false,
      code: "quota_exhausted",
      message: "Se agotó la cuota del proveedor de datos este mes. Prueba con el alta manual.",
    });
  });
});

describe("getProviderDetail y saveProviderFragrance", () => {
  it("detalle de Scento", async () => {
    fetchMock.mockResolvedValue(json(detailFixture));
    const r = await actions.getProviderDetail({
      fuente: "scento",
      idExterno: "layton-parfums-de-marly",
    });
    expect(r).toMatchObject({ ok: true, ficha: { nombre: "Layton", fuente: "scento" } });
  });

  it("fuente no válida → invalid_input", async () => {
    const r = await actions.getProviderDetail({
      fuente: "manual" as "scento",
      idExterno: "x",
    });
    expect(r).toMatchObject({ ok: false, code: "invalid_input" });
  });

  it("guarda la ficha obtenida en el servidor", async () => {
    fetchMock.mockResolvedValue(json(detailFixture));
    upsertFragranceFromProvider.mockResolvedValue({
      ok: true,
      data: { fragrance: { id: "f-1" }, creada: true },
    });
    const r = await actions.saveProviderFragrance({
      fuente: "scento",
      idExterno: "layton-parfums-de-marly",
    });
    expect(r).toMatchObject({ ok: true, fragranceId: "f-1", creada: true });
    if (!r.ok) throw new Error();
    expect(r.sugerencias).toHaveProperty("estaciones");
    const enviada = upsertFragranceFromProvider.mock.calls[0]![0];
    expect(enviada).toMatchObject({ fuente: "scento", id_externo: "layton-parfums-de-marly" });
  });

  it("propaga el error de BD y not_found del proveedor", async () => {
    fetchMock.mockResolvedValueOnce(json(detailFixture));
    upsertFragranceFromProvider.mockResolvedValue({
      ok: false,
      code: "db_error",
      message: "No se pudo guardar. Inténtalo de nuevo en unos segundos.",
    });
    expect(
      await actions.saveProviderFragrance({ fuente: "scento", idExterno: "layton" }),
    ).toMatchObject({ ok: false, code: "db_error" });

    fetchMock.mockResolvedValueOnce(
      json({ folio: "perfume-portrait", detail: { found: false }, further_reading: [] }),
    );
    expect(
      await actions.saveProviderFragrance({ fuente: "scento", idExterno: "no-existe" }),
    ).toMatchObject({ ok: false, code: "not_found" });
  });
});
