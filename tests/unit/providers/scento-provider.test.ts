// Cliente HTTP de Scento con `fetch` simulado y fixtures reales (sin red).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import detailFixture from "@/tests/fixtures/scento/detail.json";
import searchFixture from "@/tests/fixtures/scento/search.json";

vi.mock("server-only", () => ({}));

const { createScentoProvider, SCENTO_BASE_URL } = await import("@/lib/providers/scento");

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
const http = { sleep: async () => {}, random: () => 0 };

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const urlOf = (i: number) => new URL(String(fetchMock.mock.calls[i]![0]));

describe("scento.search", () => {
  it("normaliza la consulta, mapea y cachea", async () => {
    fetchMock.mockResolvedValue(json(searchFixture));
    const p = createScentoProvider({ http });
    const page = await p.search("   Layton   de\tMarly ");
    expect(urlOf(0).origin + urlOf(0).pathname).toBe(`${SCENTO_BASE_URL}/perfumes`);
    expect(urlOf(0).searchParams.get("q")).toBe("Layton de Marly");
    expect(page.total).toBe(1);
    expect(page.continuation).toBeNull();
    expect(page.results).toEqual([
      expect.objectContaining({ id_externo: "layton-parfums-de-marly", fuente: "scento" }),
    ]);

    // Misma consulta (otra capitalización) → caché, sin red.
    await p.search("layton DE marly");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("la caché caduca a la hora", async () => {
    fetchMock.mockImplementation(async () => json(searchFixture));
    let t = 0;
    const p = createScentoProvider({ http, now: () => t });
    await p.search("layton");
    t = 59 * 60 * 1000;
    await p.search("layton");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    t = 61 * 60 * 1000;
    await p.search("layton");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("pasa continuation y la cachea por separado", async () => {
    fetchMock.mockImplementation(async () => json({ ...searchFixture, continuation: "abc" }));
    const p = createScentoProvider({ http });
    const first = await p.search("dior");
    expect(first.continuation).toBe("abc");
    await p.search("dior", { continuation: "abc" });
    expect(urlOf(1).searchParams.get("continuation")).toBe("abc");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sin resultados → results vacío; consulta vacía no sale a la red", async () => {
    fetchMock.mockResolvedValue(
      json({
        ...searchFixture,
        detail: { query: "chanel", kind: "perfume", total: 0, matches: [] },
      }),
    );
    const p = createScentoProvider({ http });
    await expect(p.search("chanel")).resolves.toMatchObject({ results: [], total: 0 });
    await expect(p.search("   ")).resolves.toEqual({ results: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("400 documentado → sin resultados; respuesta inválida → invalid_response", async () => {
    const p = createScentoProvider({ http });
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: "invalid_input", message: '"q" is required.' } }, 400),
    );
    await expect(p.search("x")).resolves.toEqual({ results: [] });
    fetchMock.mockResolvedValueOnce(json({ nada: true }));
    await expect(p.search("y")).rejects.toMatchObject({ code: "invalid_response" });
  });

  it("deduplica resultados con el mismo slug", async () => {
    const m = searchFixture.detail.matches[0];
    fetchMock.mockResolvedValue(
      json({ ...searchFixture, detail: { ...searchFixture.detail, matches: [m, m] } }),
    );
    const page = await createScentoProvider({ http }).search("layton");
    expect(page.results).toHaveLength(1);
  });
});

describe("scento.getById", () => {
  it("pide el slug, mapea y cachea", async () => {
    fetchMock.mockResolvedValue(json(detailFixture));
    const p = createScentoProvider({ http });
    const ficha = await p.getById("layton-parfums-de-marly");
    expect(urlOf(0).pathname).toBe("/api/perfume/v1/perfumes/layton-parfums-de-marly");
    expect(ficha).toMatchObject({
      fuente: "scento",
      id_externo: "layton-parfums-de-marly",
      marca: "Parfums de Marly",
      nombre: "Layton",
    });
    await p.getById("layton-parfums-de-marly");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("usa el slug canónico de scento_page si Scento resolvió un nombre aproximado", async () => {
    fetchMock.mockResolvedValue(json(detailFixture));
    const ficha = await createScentoProvider({ http }).getById("layton");
    expect(ficha.id_externo).toBe("layton-parfums-de-marly");
  });

  it("found:false → not_found", async () => {
    fetchMock.mockResolvedValue(
      json({
        folio: "perfume-portrait",
        lede: "not in the database",
        detail: { query: "no existe", found: false, suggestions: [] },
        further_reading: [],
        continuation: null,
      }),
    );
    await expect(createScentoProvider({ http }).getById("no-existe")).rejects.toMatchObject({
      code: "not_found",
      provider: "scento",
    });
  });

  it("slug con formato no válido → not_found sin red", async () => {
    const p = createScentoProvider({ http });
    await expect(p.getById("../etc/passwd")).rejects.toMatchObject({ code: "not_found" });
    await expect(p.getById("a b")).rejects.toMatchObject({ code: "not_found" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("400 → not_found; ficha mal formada → invalid_response", async () => {
    const p = createScentoProvider({ http });
    fetchMock.mockResolvedValueOnce(json({ error: { code: "x", message: "y" } }, 400));
    await expect(p.getById("a")).rejects.toMatchObject({ code: "not_found" });
    fetchMock.mockResolvedValueOnce(json({ ...detailFixture, detail: { name: "" } }));
    await expect(p.getById("b")).rejects.toMatchObject({ code: "invalid_response" });
  });

  it("5xx se reintenta y acaba en unavailable", async () => {
    fetchMock.mockImplementation(async () => json({}, 503));
    await expect(createScentoProvider({ http }).getById("a")).rejects.toMatchObject({
      code: "unavailable",
      retryable: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
