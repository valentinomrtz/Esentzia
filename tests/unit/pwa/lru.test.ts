import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
type FakeCache = {
  keys: () => Promise<string[]>;
  delete: (k: string) => Promise<boolean>;
  put: (k: string, v: unknown) => Promise<void>;
};
const { putFresh, trim } = require("../../../public/sw.js") as {
  putFresh: (c: FakeCache, k: string, v: unknown) => Promise<void>;
  trim: (c: FakeCache, max: number) => Promise<unknown>;
};

/** Como Cache Storage: `put` sobre una clave existente conserva su posición. */
function fakeCache(): FakeCache & { map: Map<string, unknown> } {
  const map = new Map<string, unknown>();
  return {
    map,
    keys: async () => [...map.keys()],
    delete: async (k) => map.delete(k),
    put: async (k, v) => {
      map.set(k, v);
    },
  };
}

describe("caché del SW (LRU aproximado)", () => {
  it("volver a guardar mueve la entrada al final y trim expulsa la más antigua", async () => {
    const c = fakeCache();
    await putFresh(c, "a", 1);
    await putFresh(c, "b", 2);
    await putFresh(c, "a", 3);
    await putFresh(c, "c", 4);
    await trim(c, 2);
    expect([...c.map.keys()]).toEqual(["a", "c"]);
  });
});
