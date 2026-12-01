import { describe, expect, it } from "vitest";

import { SCRIPT_TEMA, esTema, resolverTema, siguienteTema } from "./theme";

describe("tema", () => {
  it("valida valores guardados", () => {
    expect(esTema("claro")).toBe(true);
    expect(esTema("sistema")).toBe(true);
    expect(esTema("otro")).toBe(false);
    expect(esTema(null)).toBe(false);
  });
  it("resuelve sistema según el SO", () => {
    expect(resolverTema("sistema", true)).toBe("oscuro");
    expect(resolverTema("sistema", false)).toBe("claro");
    expect(resolverTema("claro", true)).toBe("claro");
    expect(resolverTema("oscuro", false)).toBe("oscuro");
  });
  it("cicla sistema, claro, oscuro", () => {
    expect(siguienteTema("sistema")).toBe("claro");
    expect(siguienteTema("claro")).toBe("oscuro");
    expect(siguienteTema("oscuro")).toBe("sistema");
  });
  it("el script inline es sintácticamente válido", () => {
    expect(() => new Function(SCRIPT_TEMA)).not.toThrow();
  });
});
