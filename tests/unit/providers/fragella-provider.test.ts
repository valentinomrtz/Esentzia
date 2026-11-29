// Cliente HTTP de Fragella con `fetch` simulado (sin clave real ni red).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { createFragellaProvider, FRAGELLA_BASE_URL } = await import("@/lib/providers/fragella");

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const item = (id: string, name = "Sauvage") => ({
  _id: id,
  Name: name,
  Brand: "Dior",
  Year: "2015",
  OilType: "Eau de Toilette",
  Gender: "men",
  "General Notes": ["Bergamot", "Ambroxan"],
  Notes: {
    Top: [{ name: "Bergamot" }],
    Middle: [{ name: "Pepper" }],
    Base: [{ name: "Ambroxan" }],
  },
  "Main Accords": ["fresh spicy", "citrus"],
  "Season Ranking": [
    { name: "summer", score: 3 },
    { name: "day", score: 2 },
  ],
});

const usage = (remaining: number) => ({
  plan: "free",
  limit: { total_effective_limit: 20 },
  usage: { requests_made: 20 - remaining, requests_remaining: remaining },
});

let fetchMock: ReturnType<typeof vi.fn>;
const http = { sleep: async () => {}, random: () => 0 };
const KEY = "clave-de-prueba";

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const call = (i: number) => {
  const [url, init] = fetchMock.mock.calls[i] as [string, RequestInit];
  return { url: new URL(url), headers: init.headers as Record<string, string> };
};

describe("fragella sin clave", () => {
  it("todo lanza not_configured sin tocar la red", async () => {
    const p = createFragellaProvider({ apiKey: undefined });
    expect(p.configured).toBe(false);
    await expect(p.search("sauvage")).rejects.toMatchObject({ code: "not_configured" });
    await expect(p.getById("x")).rejects.toMatchObject({ code: "not_configured" });
    await expect(p.getUsage()).rejects.toMatchObject({ code: "not_configured" });
    expect(createFragellaProvider({ apiKey: "  " }).configured).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("fragella.search", () => {
  it("envía x-api-key, limit=10, mapea y guarda fichas (getById sin red)", async () => {
    fetchMock.mockResolvedValueOnce(json([item("a1"), null, { roto: true }, item("a2", "Elixir")]));
    const p = createFragellaProvider({ apiKey: KEY, http });
    const page = await p.search("  dior   sauvage ");
    const c = call(0);
    expect(c.url.origin + c.url.pathname).toBe(`${FRAGELLA_BASE_URL}/fragrances`);
    expect(c.url.searchParams.get("search")).toBe("dior sauvage");
    expect(c.url.searchParams.get("limit")).toBe("10");
    expect(c.headers["x-api-key"]).toBe(KEY);
    expect(page.results.map((r) => r.id_externo)).toEqual(["a1", "a2"]);
    expect(page.results[0]!.ficha).toMatchObject({ fuente: "fragella", marca: "Dior" });

    const ficha = await p.getById("a2");
    expect(ficha.nombre).toBe("Elixir");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("cachea 24 h la búsqueda", async () => {
    fetchMock.mockImplementation(async () => json([item("a1")]));
    let t = 0;
    const p = createFragellaProvider({ apiKey: KEY, http, now: () => t });
    await p.search("sauvage");
    t = 23 * 60 * 60 * 1000;
    await p.search("SAUVAGE");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    t = 25 * 60 * 60 * 1000;
    await p.search("sauvage");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("consulta < 3 caracteres o con continuation → vacío sin gastar cuota", async () => {
    const p = createFragellaProvider({ apiKey: KEY, http });
    await expect(p.search(" ab ")).resolves.toEqual({ results: [] });
    await expect(p.search("sauvage", { continuation: "x" })).resolves.toEqual({ results: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("429 → quota_exhausted sin reintentar", async () => {
    fetchMock.mockResolvedValue(json({ error: "limit" }, 429));
    const p = createFragellaProvider({ apiKey: KEY, http });
    await expect(p.search("sauvage")).rejects.toMatchObject({ code: "quota_exhausted" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("5xx: como mucho 1 reintento", async () => {
    fetchMock.mockImplementation(async () => json({}, 503));
    const p = createFragellaProvider({ apiKey: KEY, http });
    await expect(p.search("sauvage")).rejects.toMatchObject({ code: "unavailable" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("timeout: no reintenta (la petición pudo consumir cuota)", async () => {
    fetchMock.mockImplementation(
      (_u: string, init: RequestInit) =>
        new Promise((_, reject) =>
          init.signal?.addEventListener("abort", () => reject(init.signal?.reason)),
        ),
    );
    const p = createFragellaProvider({ apiKey: KEY, http: { ...http, timeoutMs: 20 } });
    await expect(p.search("sauvage")).rejects.toMatchObject({ code: "timeout" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("401 → not_configured (clave no válida)", async () => {
    fetchMock.mockResolvedValue(json({}, 401));
    await expect(
      createFragellaProvider({ apiKey: KEY, http }).search("sauvage"),
    ).rejects.toMatchObject({ code: "not_configured" });
  });
});

describe("fragella.getById", () => {
  it("pide el detalle si no está en caché (objeto o array de uno)", async () => {
    const p = createFragellaProvider({ apiKey: KEY, http });
    fetchMock.mockResolvedValueOnce(json(item("otro-formato")));
    const a = await p.getById("id 1");
    expect(call(0).url.pathname).toBe("/api/v1/fragrances/id%201");
    expect(a.id_externo).toBe("id 1");

    fetchMock.mockResolvedValueOnce(json([item("b")]));
    await expect(p.getById("b")).resolves.toMatchObject({ id_externo: "b" });

    fetchMock.mockResolvedValueOnce(json([]));
    await expect(p.getById("c")).rejects.toMatchObject({ code: "invalid_response" });

    fetchMock.mockResolvedValueOnce(json({}, 404));
    await expect(p.getById("d")).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("fragella.getUsage", () => {
  it("lee /usage, lo cachea 1 h y descuenta en local cada 2xx", async () => {
    let t = 0;
    const p = createFragellaProvider({ apiKey: KEY, http, now: () => t });
    fetchMock.mockResolvedValueOnce(json(usage(15)));
    await expect(p.getUsage()).resolves.toEqual({ restantes: 15, limite: 20 });
    expect(call(0).url.pathname).toBe("/api/v1/usage");

    fetchMock.mockResolvedValueOnce(json([item("a1")]));
    await p.search("sauvage");
    await expect(p.getUsage()).resolves.toEqual({ restantes: 14, limite: 20 });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    t = 61 * 60 * 1000;
    fetchMock.mockResolvedValueOnce(json(usage(10)));
    await expect(p.getUsage()).resolves.toEqual({ restantes: 10, limite: 20 });
  });

  it("sin números → null; límite deducido de made + remaining", async () => {
    const p = createFragellaProvider({ apiKey: KEY, http });
    fetchMock.mockResolvedValueOnce(json({ usage: {} }));
    await expect(p.getUsage()).resolves.toBeNull();
    fetchMock.mockResolvedValueOnce(json({ usage: { requests_made: 5, requests_remaining: 15 } }));
    await expect(p.getUsage({ force: true })).resolves.toEqual({ restantes: 15, limite: 20 });
  });
});
