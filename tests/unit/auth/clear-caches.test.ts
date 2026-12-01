import { afterEach, describe, expect, it, vi } from "vitest";
import { clearPrivateCaches, isPrivateCacheName } from "@/lib/auth/clear-caches";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("clearPrivateCaches", () => {
  it("borra solo las cachés privadas del SW, de cualquier versión", async () => {
    const names = [
      "esentzia-pages-v1",
      "esentzia-pages-v2",
      "esentzia-thumbs-v2",
      "esentzia-static-v2",
      "esentzia-shell-v2",
      "otra",
    ];
    const del = vi.fn(async () => true);
    vi.stubGlobal("caches", { keys: async () => names, delete: del });
    await clearPrivateCaches();
    expect(del.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      "esentzia-pages-v1",
      "esentzia-pages-v2",
      "esentzia-thumbs-v2",
    ]);
    expect(isPrivateCacheName("esentzia-static-v2")).toBe(false);
  });

  it("no lanza sin Cache Storage ni si falla", async () => {
    vi.stubGlobal("caches", undefined);
    await expect(clearPrivateCaches()).resolves.toBeUndefined();
    vi.stubGlobal("caches", {
      keys: async () => {
        throw new Error("SecurityError");
      },
    });
    await expect(clearPrivateCaches()).resolves.toBeUndefined();
  });
});
