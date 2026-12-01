import { describe, expect, it } from "vitest";
import { isAllowed, normalizeEmail, parseAllowedEmails } from "@/lib/auth/allowlist";

describe("parseAllowedEmails", () => {
  it("separa por comas y normaliza", () => {
    expect(parseAllowedEmails("Yo@Mail.com, otro@x.es")).toEqual(["yo@mail.com", "otro@x.es"]);
  });
  it("ignora espacios, vacíos y comas sobrantes", () => {
    expect(parseAllowedEmails("  ,a@x.com,, ,  b@y.com , ,")).toEqual(["a@x.com", "b@y.com"]);
  });
  it("cadena vacía o solo comas → lista vacía", () => {
    expect(parseAllowedEmails("")).toEqual([]);
    expect(parseAllowedEmails(" , ,, ")).toEqual([]);
  });
  it("elimina duplicados tras normalizar", () => {
    expect(parseAllowedEmails("A@x.com,a@x.com , a@X.COM")).toEqual(["a@x.com"]);
  });
});

describe("isAllowed", () => {
  const list = parseAllowedEmails("yo@mail.com");
  it("acepta coincidencia exacta ignorando mayúsculas y espacios", () => {
    expect(isAllowed("yo@mail.com", list)).toBe(true);
    expect(isAllowed("  YO@Mail.COM ", list)).toBe(true);
  });
  it("rechaza parecidos (sin coincidencia parcial)", () => {
    expect(isAllowed("yo@mail.co", list)).toBe(false);
    expect(isAllowed("xyo@mail.com", list)).toBe(false);
    expect(isAllowed("yo@mail.com.evil.com", list)).toBe(false);
  });
  it("rechaza vacíos, null y undefined", () => {
    expect(isAllowed("", list)).toBe(false);
    expect(isAllowed("   ", list)).toBe(false);
    expect(isAllowed(null, list)).toBe(false);
    expect(isAllowed(undefined, list)).toBe(false);
  });
  it("lista vacía no autoriza a nadie", () => {
    expect(isAllowed("yo@mail.com", [])).toBe(false);
  });
  it("normaliza también la lista recibida", () => {
    expect(isAllowed("yo@mail.com", [" YO@mail.com "])).toBe(true);
  });
  it("normalizeEmail", () => {
    expect(normalizeEmail("  A@B.C ")).toBe("a@b.c");
  });
});
