// Selección de proveedores según el entorno y esquemas de entrada de las actions.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

async function load(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v as string);
  return import("@/lib/providers");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("selector de proveedores", () => {
  it("por defecto: Scento principal y sin respaldo", async () => {
    const p = await load({ FRAGRANCE_PROVIDER: "", FRAGELLA_API_KEY: "" });
    expect(p.getPrimaryProvider().id).toBe("scento");
    expect(p.getFallbackProvider()).toBeNull();
    expect(p.getProvider("scento").id).toBe("scento");
    await expect(p.getProvider("fragella").search("sauvage")).rejects.toMatchObject({
      code: "not_configured",
    });
    await expect(p.getProvider("perfume_picks").getById("x")).rejects.toMatchObject({
      code: "not_configured",
    });
    await expect(p.getFragellaQuota()).resolves.toBeNull();
  });

  it("con FRAGELLA_API_KEY: Fragella como respaldo", async () => {
    const p = await load({ FRAGRANCE_PROVIDER: "scento", FRAGELLA_API_KEY: "k" });
    expect(p.getPrimaryProvider().id).toBe("scento");
    expect(p.getFallbackProvider()?.id).toBe("fragella");
  });

  it("FRAGRANCE_PROVIDER=fragella: principal Fragella y sin respaldo", async () => {
    const p = await load({ FRAGRANCE_PROVIDER: "fragella", FRAGELLA_API_KEY: "k" });
    expect(p.getPrimaryProvider().id).toBe("fragella");
    expect(p.getFallbackProvider()).toBeNull();
  });

  it("FRAGRANCE_PROVIDER no válido → error sin mostrar valores secretos", async () => {
    const p = await load({ FRAGRANCE_PROVIDER: "fragrantica", FRAGELLA_API_KEY: "secreta" });
    expect(() => p.getPrimaryProvider()).toThrow(/FRAGRANCE_PROVIDER/);
    try {
      p.getPrimaryProvider();
    } catch (e) {
      expect(String(e)).not.toContain("secreta");
    }
  });
});

describe("esquemas de entrada", () => {
  it("searchInputSchema normaliza y valida", async () => {
    const p = await import("@/lib/providers");
    expect(p.searchInputSchema.parse({ query: "  dior   sauvage " })).toEqual({
      query: "dior sauvage",
      continuation: undefined,
    });
    expect(p.searchInputSchema.parse({ query: "x", continuation: " " }).continuation).toBe(
      undefined,
    );
    expect(p.searchInputSchema.safeParse({ query: "   " }).success).toBe(false);
    expect(p.searchInputSchema.safeParse({ query: "x".repeat(501) }).success).toBe(false);
    expect(p.searchInputSchema.parse({ query: "x".repeat(300) }).query).toHaveLength(100);
    expect(p.searchInputSchema.safeParse({ query: 3 }).success).toBe(false);
    expect(p.searchInputSchema.safeParse(null).success).toBe(false);
  });

  it("fallbackSearchInputSchema exige ≥ 3 caracteres", async () => {
    const p = await import("@/lib/providers");
    const r = p.fallbackSearchInputSchema.safeParse({ query: " ab " });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/al menos 3/);
    expect(p.fallbackSearchInputSchema.parse({ query: "abc" })).toEqual({ query: "abc" });
  });

  it("providerRefInputSchema solo acepta proveedores implementados", async () => {
    const p = await import("@/lib/providers");
    expect(p.providerRefInputSchema.parse({ fuente: "scento", idExterno: " a-b " })).toEqual({
      fuente: "scento",
      idExterno: "a-b",
    });
    for (const bad of [
      { fuente: "manual", idExterno: "a" },
      { fuente: "perfume_picks", idExterno: "a" },
      { fuente: "scento", idExterno: "" },
      { fuente: "scento", idExterno: "x".repeat(201) },
    ]) {
      expect(p.providerRefInputSchema.safeParse(bad).success).toBe(false);
    }
  });
});
