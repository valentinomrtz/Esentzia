import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { parsePushPayload, safePath } = require("../../../public/sw.js") as {
  parsePushPayload: (text: string) => { title: string; body: string; url: string; tag: string };
  safePath: (raw: unknown) => string;
};

describe("sw.js: datos de la notificación push", () => {
  it("usa título, cuerpo, URL y tag del mensaje", () => {
    expect(
      parsePushPayload(
        JSON.stringify({ title: "Tu perfume", body: "Hola", url: "/coleccion/1", tag: "t" }),
      ),
    ).toEqual({ title: "Tu perfume", body: "Hola", url: "/coleccion/1", tag: "t" });
  });

  it("valores por defecto si el mensaje no es JSON o está vacío", () => {
    expect(parsePushPayload("no json")).toEqual({
      title: "Esentzia",
      body: "",
      url: "/",
      tag: "esentzia",
    });
    expect(parsePushPayload("").title).toBe("Esentzia");
    expect(parsePushPayload("null").url).toBe("/");
  });

  it("acota la longitud de los textos", () => {
    const p = parsePushPayload(JSON.stringify({ title: "t".repeat(500), body: "b".repeat(500) }));
    expect(p.title).toHaveLength(80);
    expect(p.body).toHaveLength(200);
  });

  it.each([
    "https://evil.test/x",
    "//evil.test/x",
    "/\\evil.test",
    "/\t/evil.test",
    "javascript:alert(1)",
    "coleccion",
    42,
  ])("safePath rechaza URLs externas o raras: %s", (raw) => {
    expect(safePath(raw)).toBe("/");
  });

  it("safePath acepta rutas internas", () => {
    expect(safePath("/coleccion/abc?x=1")).toBe("/coleccion/abc?x=1");
  });
});
