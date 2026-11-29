import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth/redirect";

describe("safeNextPath", () => {
  it("acepta rutas internas relativas", () => {
    expect(safeNextPath("/")).toBe("/");
    expect(safeNextPath("/coleccion")).toBe("/coleccion");
    expect(safeNextPath("/coleccion/abc?tab=notas#x")).toBe("/coleccion/abc?tab=notas#x");
  });
  it("rechaza no-strings y vacíos", () => {
    expect(safeNextPath(undefined)).toBe("/");
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath(42)).toBe("/");
    expect(safeNextPath("")).toBe("/");
  });
  it("rechaza URLs absolutas y protocol-relative", () => {
    expect(safeNextPath("https://evil.com")).toBe("/");
    expect(safeNextPath("//evil.com")).toBe("/");
    expect(safeNextPath("//evil.com/path")).toBe("/");
    expect(safeNextPath("/\\evil.com")).toBe("/");
    expect(safeNextPath("/\\/evil.com")).toBe("/");
    expect(safeNextPath("\\\\evil.com")).toBe("/");
    expect(safeNextPath("javascript:alert(1)")).toBe("/");
    expect(safeNextPath("coleccion")).toBe("/");
  });
  it("rechaza caracteres de control (tab/salto de línea)", () => {
    expect(safeNextPath("/\t/evil.com")).toBe("/");
    expect(safeNextPath("/\n/evil.com")).toBe("/");
  });
  it("evita bucles hacia /login y /auth", () => {
    expect(safeNextPath("/login")).toBe("/");
    expect(safeNextPath("/login?next=/x")).toBe("/");
    expect(safeNextPath("/auth/callback")).toBe("/");
  });
  it("normaliza segmentos .. sin salir del origen", () => {
    expect(safeNextPath("/a/../coleccion")).toBe("/coleccion");
  });
  it("rechaza rutas demasiado largas", () => {
    expect(safeNextPath("/" + "a".repeat(600))).toBe("/");
  });
  it("usa el fallback indicado", () => {
    expect(safeNextPath("//evil.com", "/coleccion")).toBe("/coleccion");
  });
});
