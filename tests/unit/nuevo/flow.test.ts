import { describe, expect, it } from "vitest";
import {
  canSearch,
  canSearchFallback,
  datosHref,
  guessMarcaNombre,
  imagenHref,
  manualHref,
  normalizeQuery,
  parseNuevoParams,
  previewHref,
} from "@/lib/nuevo/flow";

const UUID = "3f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b";

describe("parseNuevoParams", () => {
  it("sin parámetros: paso buscar", () => {
    expect(parseNuevoParams({})).toEqual({ paso: "buscar", q: "" });
  });

  it("recupera la consulta", () => {
    expect(parseNuevoParams({ q: " sauvage " })).toEqual({ paso: "buscar", q: "sauvage" });
  });

  it("paso datos con fuente e id", () => {
    expect(parseNuevoParams({ paso: "datos", fuente: "scento", id: "sauvage-dior" })).toEqual({
      paso: "datos",
      fuente: "scento",
      idExterno: "sauvage-dior",
      otro: false,
    });
  });

  it("paso datos con fragrance", () => {
    expect(parseNuevoParams({ paso: "datos", fragrance: UUID, otro: "1" })).toEqual({
      paso: "datos",
      fragranceId: UUID,
      otro: true,
    });
  });

  it("valores inválidos vuelven a buscar", () => {
    expect(parseNuevoParams({ paso: "datos" }).paso).toBe("buscar");
    expect(parseNuevoParams({ paso: "datos", fuente: "otra", id: "x" }).paso).toBe("buscar");
    expect(parseNuevoParams({ paso: "datos", fragrance: "no-uuid" }).paso).toBe("buscar");
    expect(parseNuevoParams({ paso: "hack", q: "a" })).toEqual({ paso: "buscar", q: "a" });
  });

  it("toma el primer valor si llega repetido", () => {
    expect(parseNuevoParams({ q: ["uno", "dos"] })).toEqual({ paso: "buscar", q: "uno" });
  });

  it("descarta ids demasiado largos", () => {
    const step = parseNuevoParams({ paso: "datos", fuente: "scento", id: "x".repeat(300) });
    expect(step.paso).toBe("buscar");
  });
});

describe("helpers de URL", () => {
  it("datosHref incluye el estado y es reconstruible", () => {
    const href = datosHref(UUID, { fuente: "scento", idExterno: "sauvage-dior" });
    const params = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(parseNuevoParams(params)).toEqual({
      paso: "datos",
      fragranceId: UUID,
      fuente: "scento",
      idExterno: "sauvage-dior",
      otro: false,
    });
  });

  it("manualHref codifica la consulta", () => {
    expect(manualHref("Dolce & Gabbana")).toBe("/coleccion/nuevo/manual?q=Dolce+%26+Gabbana");
    expect(manualHref("  ")).toBe("/coleccion/nuevo/manual");
  });

  it("imagenHref", () => {
    expect(imagenHref(UUID)).toBe(`/coleccion/nuevo/imagen?item=${UUID}`);
  });
});

describe("consulta", () => {
  it("normaliza espacios", () => {
    expect(normalizeQuery("  a   b ")).toBe("a b");
  });

  it("mínimos: 2 para Scento y 3 para Fragella", () => {
    expect(canSearch("a")).toBe(false);
    expect(canSearch(" a ")).toBe(false);
    expect(canSearch("ab")).toBe(true);
    expect(canSearchFallback("ab")).toBe(false);
    expect(canSearchFallback("abc")).toBe(true);
  });

  it("guessMarcaNombre", () => {
    expect(guessMarcaNombre("Chanel Bleu de Chanel")).toEqual({
      marca: "Chanel",
      nombre: "Bleu de Chanel",
    });
    expect(guessMarcaNombre("chanel")).toEqual({ marca: "", nombre: "chanel" });
  });

  it("sugerencias por URL: valida, descarta inválidos y duplicados", () => {
    const r = parseNuevoParams({
      paso: "datos",
      fuente: "fragella",
      id: "x",
      sug_e: "primavera,verano,nope,primavera",
      sug_m: "dia",
    });
    expect(r).toMatchObject({
      paso: "datos",
      sugerencias: { estaciones: ["primavera", "verano"], momentos: ["dia"] },
    });
    const sin = parseNuevoParams({ paso: "datos", fuente: "fragella", id: "x", sug_e: "zzz" });
    expect(sin).not.toHaveProperty("sugerencias");
  });

  it("datosHref incluye las sugerencias", () => {
    const href = datosHref(
      "11111111-1111-4111-8111-111111111111",
      { fuente: "scento", idExterno: "a" },
      false,
      { estaciones: ["otono", "invierno"], momentos: ["noche"] },
    );
    expect(href).toContain("sug_e=otono%2Cinvierno");
    expect(href).toContain("sug_m=noche");
  });

  it("previewHref no incluye fragrance", () => {
    expect(previewHref({ fuente: "scento", idExterno: "a" })).toBe(
      "/coleccion/nuevo?paso=datos&fuente=scento&id=a",
    );
  });
});
