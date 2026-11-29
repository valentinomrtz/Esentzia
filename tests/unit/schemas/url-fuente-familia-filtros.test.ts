import { describe, expect, it } from "vitest";
import {
  collectionFiltersToSearchParams,
  fragranceEditSchema,
  fragranceInsertSchema,
  parseCollectionFilters,
  urlFuenteSchema,
  wishlistInsertSchema,
} from "@/lib/schemas";

describe("urlFuenteSchema", () => {
  it("acepta https y convierte vacío en null", () => {
    expect(urlFuenteSchema.parse("https://www.scento.com/perfumes/x")).toBe(
      "https://www.scento.com/perfumes/x",
    );
    expect(urlFuenteSchema.parse("  ")).toBeNull();
    expect(urlFuenteSchema.parse(null)).toBeNull();
    expect(urlFuenteSchema.parse(undefined)).toBeUndefined();
  });

  it("rechaza http, javascript:, sin dominio y demasiado larga", () => {
    for (const v of [
      "http://scento.com/x",
      "javascript:alert(1)",
      "https://localhost/x",
      "ftp://a.com/x",
      `https://a.com/${"x".repeat(500)}`,
      "no es url",
    ]) {
      expect(urlFuenteSchema.safeParse(v).success, v).toBe(false);
    }
  });

  it("forma parte de fragrances y wishlist; no se edita en fragranceEditSchema", () => {
    const u = "https://www.scento.com/perfumes/a";
    expect(fragranceInsertSchema.parse({ marca: "a", nombre: "b", url_fuente: u }).url_fuente).toBe(
      u,
    );
    expect(wishlistInsertSchema.parse({ marca: "a", nombre: "b", url_fuente: u }).url_fuente).toBe(
      u,
    );
    expect(fragranceEditSchema.parse({ nombre: "c", url_fuente: u, fuente: "scento" })).toEqual({
      nombre: "c",
    });
    expect(fragranceEditSchema.safeParse({ fuente: "scento" }).success).toBe(false);
  });
});

describe("familia_olfativa", () => {
  it("normaliza etiquetas conocidas a slug y conserva texto libre", () => {
    const p = (familia_olfativa: string) =>
      fragranceInsertSchema.parse({ marca: "a", nombre: "b", familia_olfativa }).familia_olfativa;
    expect(p("Amaderados")).toBe("amaderados");
    expect(p("ámbar y orientales")).toBe("ambar-orientales");
    expect(p("florales-blancos")).toBe("florales-blancos");
    expect(p("Chipre floral")).toBe("Chipre floral");
    expect(p("  ")).toBeNull();
  });
});

describe("parseCollectionFilters", () => {
  it("valores por defecto sin parámetros", () => {
    expect(parseCollectionFilters(undefined)).toEqual({ estado: "activos", orden: "recientes" });
    expect(parseCollectionFilters({})).toEqual({ estado: "activos", orden: "recientes" });
  });

  it("parsea un objeto de searchParams de Next", () => {
    expect(
      parseCollectionFilters({
        q: "  dior ",
        familia: "Amaderados",
        estacion: "otono",
        momento: "noche",
        ocasion: " Cita ",
        valoracion: "4",
        estado: "todos",
        orden: "nombre",
      }),
    ).toEqual({
      q: "dior",
      familia: "amaderados",
      estacion: "otono",
      momento: "noche",
      ocasion: "cita",
      valoracion: 4,
      estado: "todos",
      orden: "nombre",
    });
  });

  it("es tolerante: ignora valores inválidos y toma el primero si se repiten", () => {
    expect(
      parseCollectionFilters({
        q: ["a", "b"],
        estacion: "otoño",
        momento: "tarde",
        valoracion: "9",
        estado: "borrados",
        orden: "x",
        familia: "",
        ocasion: "x".repeat(100),
        otro: "y",
      }),
    ).toEqual({ q: "a", estado: "activos", orden: "recientes" });
    expect(parseCollectionFilters({ q: "x".repeat(101), valoracion: "2.5" })).toEqual({
      estado: "activos",
      orden: "recientes",
    });
  });

  it("acepta URLSearchParams e ida y vuelta", () => {
    const sp = new URLSearchParams("q=sauvage&valoracion=3&estado=archivados");
    const f = parseCollectionFilters(sp);
    expect(f).toEqual({ q: "sauvage", valoracion: 3, estado: "archivados", orden: "recientes" });
    expect(collectionFiltersToSearchParams(f).toString()).toBe(
      "q=sauvage&valoracion=3&estado=archivados",
    );
    expect(collectionFiltersToSearchParams(parseCollectionFilters({})).toString()).toBe("");
  });
});
