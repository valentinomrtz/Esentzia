import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { fetchJson, normalizeQuery, parseRetryAfter, USER_AGENT } =
  await import("@/lib/providers/http");
const { ProviderError } = await import("@/lib/providers/errors");

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

let fetchMock: ReturnType<typeof vi.fn>;
const sleep = vi.fn(async () => {});
const base = { provider: "scento" as const, sleep, random: () => 0 };

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  sleep.mockClear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

async function code(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(ProviderError);
    return (e as InstanceType<typeof ProviderError>).code;
  }
  throw new Error("no lanzó");
}

describe("normalizeQuery", () => {
  it("recorta, colapsa espacios y limita a 100", () => {
    expect(normalizeQuery("  dior \n\t sauvage  ")).toBe("dior sauvage");
    expect(normalizeQuery("x".repeat(150))).toHaveLength(100);
    expect(normalizeQuery("   ")).toBe("");
  });
});

describe("parseRetryAfter", () => {
  it("acepta segundos y fechas HTTP", () => {
    expect(parseRetryAfter("2")).toBe(2);
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("basura")).toBeUndefined();
    const now = Date.parse("2026-01-01T00:00:00Z");
    expect(parseRetryAfter("Thu, 01 Jan 2026 00:00:05 GMT", now)).toBe(5);
  });
});

describe("fetchJson", () => {
  it("devuelve el JSON y envía User-Agent genérico", async () => {
    fetchMock.mockResolvedValueOnce(json({ a: 1 }));
    const r = await fetchJson("https://x.test/a", { ...base, headers: { "x-api-key": "k" } });
    expect(r).toEqual({ status: 200, body: { a: 1 } });
    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    const h = init.headers as Record<string, string>;
    expect(h["user-agent"]).toBe(USER_AGENT);
    expect(h["x-api-key"]).toBe("k");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("reintenta 5xx con backoff (máx 2) y acaba en unavailable", async () => {
    fetchMock.mockImplementation(async () => json({}, 503));
    expect(await code(fetchJson("https://x.test", base))).toBe("unavailable");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => (c as unknown[])[0])).toEqual([300, 600]);
  });

  it("se recupera si un reintento funciona", async () => {
    fetchMock.mockResolvedValueOnce(json({}, 500)).mockResolvedValueOnce(json({ ok: 1 }));
    await expect(fetchJson("https://x.test", base)).resolves.toEqual({
      status: 200,
      body: { ok: 1 },
    });
  });

  it("respeta maxRetries", async () => {
    fetchMock.mockImplementation(async () => json({}, 502));
    await code(fetchJson("https://x.test", { ...base, maxRetries: 1 }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("error de red → unavailable con reintentos", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await code(fetchJson("https://x.test", base))).toBe("unavailable");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("timeout por intento → timeout (y reintenta salvo retryOnTimeout=false)", async () => {
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_, reject) => {
          init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    expect(await code(fetchJson("https://x.test", { ...base, timeoutMs: 20 }))).toBe("timeout");
    expect(fetchMock).toHaveBeenCalledTimes(3);

    fetchMock.mockClear();
    expect(
      await code(fetchJson("https://x.test", { ...base, timeoutMs: 20, retryOnTimeout: false })),
    ).toBe("timeout");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("si el llamador aborta, no reintenta", async () => {
    const ac = new AbortController();
    ac.abort();
    fetchMock.mockImplementation(async (_u: string, init: RequestInit) => {
      throw init.signal?.reason;
    });
    expect(await code(fetchJson("https://x.test", { ...base, signal: ac.signal }))).toBe("timeout");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("429 con Retry-After ≤ 3 s espera y reintenta", async () => {
    fetchMock
      .mockResolvedValueOnce(json({}, 429, { "retry-after": "2" }))
      .mockResolvedValueOnce(json({ ok: 1 }));
    await expect(fetchJson("https://x.test", base)).resolves.toMatchObject({ status: 200 });
    expect(sleep).toHaveBeenCalledWith(2000, undefined);
  });

  it("429 con Retry-After largo o sin él → rate_limited sin reintentar", async () => {
    fetchMock.mockResolvedValueOnce(json({}, 429, { "retry-after": "60" }));
    const e = await fetchJson("https://x.test", base).catch((x) => x);
    expect(e).toMatchObject({ code: "rate_limited", retryAfter: 60, status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce(json({}, 429));
    expect(await code(fetchJson("https://x.test", base))).toBe("rate_limited");
  });

  it("429 en Fragella → quota_exhausted, nunca reintenta", async () => {
    fetchMock.mockResolvedValue(json({}, 429, { "retry-after": "1" }));
    expect(await code(fetchJson("https://x.test", { ...base, on429: "quota_exhausted" }))).toBe(
      "quota_exhausted",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("traduce 4xx y no reintenta", async () => {
    for (const [status, c] of [
      [404, "not_found"],
      [401, "not_configured"],
      [403, "not_configured"],
      [402, "quota_exhausted"],
      [418, "invalid_response"],
    ] as const) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(json({}, status));
      expect(await code(fetchJson("https://x.test", base))).toBe(c);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });

  it("passthroughStatus devuelve el 4xx al llamador", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { code: "x", message: "y" } }, 400));
    await expect(
      fetchJson("https://x.test", { ...base, passthroughStatus: [400] }),
    ).resolves.toEqual({ status: 400, body: { error: { code: "x", message: "y" } } });
  });

  it("2xx que no es JSON → invalid_response sin reintentar", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 200 }));
    expect(await code(fetchJson("https://x.test", base))).toBe("invalid_response");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
