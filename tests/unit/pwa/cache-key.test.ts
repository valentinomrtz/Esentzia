import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

// public/sw.js exporta la lógica pura con module.exports (sin registrar listeners fuera del SW).
const require = createRequire(import.meta.url);
const { normalizeCacheKey, isCacheablePage } = require("../../../public/sw.js") as {
  normalizeCacheKey: (url: string, origin?: string) => string | null;
  isCacheablePage: (
    url: URL,
    r: { status: number; redirected: boolean; headers?: Headers },
  ) => boolean;
};

const O = "https://esentzia.app";
const signed = (token: string) =>
  `https://abc.supabase.co/storage/v1/object/sign/fragrance-images/u/1/thumb.webp?token=${token}`;

describe("normalizeCacheKey", () => {
  it("ignora el token en la URL directa de Storage", () => {
    expect(normalizeCacheKey(signed("a"), O)).toBe(normalizeCacheKey(signed("b"), O));
    expect(normalizeCacheKey(signed("a"), O)).toBe(
      "https://abc.supabase.co/storage/v1/object/sign/fragrance-images/u/1/thumb.webp",
    );
  });

  it("ignora el token dentro de /_next/image y conserva w y q", () => {
    const img = (t: string) => `${O}/_next/image?url=${encodeURIComponent(signed(t))}&w=256&q=75`;
    expect(normalizeCacheKey(img("a"), O)).toBe(normalizeCacheKey(img("zzz"), O));
    expect(normalizeCacheKey(img("a"), O)).toContain("w=256");
    expect(normalizeCacheKey(img("a"), O)).not.toContain("token");
  });

  it("distingue tamaños distintos", () => {
    const u = encodeURIComponent(signed("a"));
    expect(normalizeCacheKey(`${O}/_next/image?url=${u}&w=64&q=75`, O)).not.toBe(
      normalizeCacheKey(`${O}/_next/image?url=${u}&w=256&q=75`, O),
    );
  });

  it("devuelve null para lo que no es una miniatura de Supabase", () => {
    expect(normalizeCacheKey(`${O}/coleccion`, O)).toBeNull();
    expect(
      normalizeCacheKey(
        `${O}/_next/image?url=${encodeURIComponent("https://evil.com/a.png")}&w=64`,
        O,
      ),
    ).toBeNull();
    expect(normalizeCacheKey("https://evil.com/storage/v1/object/sign/x?token=1", O)).toBeNull();
    expect(normalizeCacheKey("no es url", "")).toBeNull();
  });
});

describe("isCacheablePage", () => {
  const ok = { status: 200, redirected: false };
  it("solo cachea 200 sin redirección fuera de login, auth y offline", () => {
    expect(isCacheablePage(new URL(`${O}/coleccion`), ok)).toBe(true);
    expect(isCacheablePage(new URL(`${O}/coleccion`), { status: 500, redirected: false })).toBe(
      false,
    );
    expect(isCacheablePage(new URL(`${O}/coleccion`), { status: 200, redirected: true })).toBe(
      false,
    );
    expect(isCacheablePage(new URL(`${O}/login`), ok)).toBe(false);
    expect(isCacheablePage(new URL(`${O}/auth/callback`), ok)).toBe(false);
    expect(isCacheablePage(new URL(`${O}/offline`), ok)).toBe(false);
  });
});

describe("isCacheablePage (datos compartidos)", () => {
  it("no cachea /compartido/ ni respuestas no-store", () => {
    const ok = { status: 200, redirected: false };
    expect(isCacheablePage(new URL(`${O}/compartido/abc`), ok)).toBe(false);
    const ns = { ...ok, headers: new Headers({ "Cache-Control": "private, no-store" }) };
    expect(isCacheablePage(new URL(`${O}/coleccion`), ns)).toBe(false);
  });
});

describe("isImageResponse (miniaturas del SW)", () => {
  const { isImageResponse } = require("../../../public/sw.js") as {
    isImageResponse: (r: { status: number; headers: Headers }) => boolean;
  };
  const res = (status: number, type?: string) => ({
    status,
    headers: new Headers(type ? { "Content-Type": type } : {}),
  });

  it("acepta un 200 con image/*", () => {
    expect(isImageResponse(res(200, "image/webp"))).toBe(true);
  });

  it("rechaza HTML, JSON, respuestas sin tipo y errores", () => {
    expect(isImageResponse(res(200, "text/html; charset=utf-8"))).toBe(false);
    expect(isImageResponse(res(200, "application/json"))).toBe(false);
    expect(isImageResponse(res(200))).toBe(false);
    expect(isImageResponse(res(400, "image/webp"))).toBe(false);
  });
});
