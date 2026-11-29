import { describe, expect, it } from "vitest";
import { safeHostname } from "@/lib/coleccion/url";

describe("safeHostname", () => {
  it("devuelve el host de una URL válida", () => {
    expect(safeHostname("https://www.scento.com/p/1")).toBe("www.scento.com");
  });
  it("no lanza con valores inválidos", () => {
    expect(safeHostname("no es url")).toBeNull();
    expect(safeHostname("javascript:alert(1)")).toBeNull();
    expect(safeHostname(null)).toBeNull();
  });
});
