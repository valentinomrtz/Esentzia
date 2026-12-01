import { describe, expect, it, vi } from "vitest";
import { TtlCache } from "@/lib/providers/cache";
import { createRateLimiter } from "@/lib/providers/rate-limit";

describe("TtlCache", () => {
  it("caduca por TTL", () => {
    let t = 0;
    const c = new TtlCache<number>({ ttlMs: 100, maxEntries: 10, now: () => t });
    c.set("a", 1);
    t = 99;
    expect(c.get("a")).toBe(1);
    t = 100;
    expect(c.get("a")).toBeUndefined();
    expect(c.size).toBe(0);
  });

  it("expulsa la entrada menos usada al superar el máximo", () => {
    const c = new TtlCache<number>({ ttlMs: 1000, maxEntries: 2 });
    c.set("a", 1);
    c.set("b", 2);
    c.get("a"); // a pasa a ser la más reciente
    c.set("c", 3);
    expect(c.get("b")).toBeUndefined();
    expect(c.get("a")).toBe(1);
    expect(c.get("c")).toBe(3);
  });

  it("getOrLoad comparte la carga concurrente y no cachea errores", async () => {
    const c = new TtlCache<number>({ ttlMs: 1000, maxEntries: 10 });
    const loader = vi.fn(async () => 7);
    const [x, y] = await Promise.all([c.getOrLoad("k", loader), c.getOrLoad("k", loader)]);
    expect([x, y]).toEqual([7, 7]);
    expect(loader).toHaveBeenCalledTimes(1);

    const failing = vi.fn(async () => {
      throw new Error("x");
    });
    await expect(c.getOrLoad("e", failing)).rejects.toThrow("x");
    await expect(c.getOrLoad("e", failing)).rejects.toThrow("x");
    expect(failing).toHaveBeenCalledTimes(2);
  });
});

describe("createRateLimiter", () => {
  it("limita por clave en ventana deslizante", () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: () => t });
    expect(rl.take("u")).toBe(true);
    expect(rl.take("u")).toBe(true);
    expect(rl.take("u")).toBe(false);
    expect(rl.take("otro")).toBe(true);
    t = 1001;
    expect(rl.take("u")).toBe(true);
  });
});
