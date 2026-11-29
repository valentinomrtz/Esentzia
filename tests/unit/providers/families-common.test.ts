import { describe, expect, it } from "vitest";
import { ProviderError, providerErrorMessage, PROVIDER_ERROR_CODES } from "@/lib/providers/errors";
import {
  ACORDE_FAMILIA,
  FAMILIAS,
  FAMILIA_SLUGS,
  familiaFromAcordes,
  familiaFromScento,
  familiaFromText,
  familiaLabel,
  SCENTO_FAMILIAS,
} from "@/lib/providers/families";
import { mapAnio, mapConcentracion, mapGenero, mapSugerencias } from "@/lib/providers/map";
import { LIMITS } from "@/lib/schemas";

describe("taxonomía de familias", () => {
  it("slugs únicos, en formato slug y etiquetas que caben en la BD", () => {
    expect(new Set(FAMILIA_SLUGS).size).toBe(FAMILIAS.length);
    for (const f of FAMILIAS) {
      expect(f.slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(f.label.length).toBeLessThanOrEqual(LIMITS.familiaOlfativa);
    }
  });

  it("las 14 familias de Scento mapean, cada una a una familia distinta", () => {
    const nombres = [
      "Sunlit Citrus",
      "Orchard Fruit",
      "Green Leaf",
      "Petal Garden",
      "White Bloom",
      "Powder Veil",
      "Spice Route",
      "Wood & Root",
      "Smoke & Leather",
      "Amber & Resin",
      "Velvet Sweet",
      "Skin Musk",
      "Salt & Mineral",
      "Oud Court",
    ];
    expect(Object.keys(SCENTO_FAMILIAS).sort()).toEqual([...nombres].sort());
    const slugs = nombres.map(familiaFromScento);
    expect(slugs.every((s) => s && FAMILIA_SLUGS.includes(s))).toBe(true);
    expect(new Set(slugs).size).toBe(14);
    expect(familiaFromScento("wood & root")).toBe("amaderados");
    expect(familiaFromScento("Desconocida")).toBeNull();
    expect(familiaFromScento(null)).toBeNull();
  });

  it("texto → slug sin tildes ni mayúsculas; etiqueta para mostrar", () => {
    expect(familiaFromText("Ámbar y orientales")).toBe("ambar-orientales");
    expect(familiaFromText("ambar & orientales")).toBe("ambar-orientales");
    expect(familiaFromText("CITRICOS")).toBe("citricos");
    expect(familiaFromText("cuero-ahumados")).toBe("cuero-ahumados");
    expect(familiaFromText("Chipre")).toBeNull();
    expect(familiaLabel("verdes-aromaticos")).toBe("Verdes y aromáticos");
    expect(familiaLabel("Chipre")).toBe("Chipre");
    expect(familiaLabel(null)).toBeNull();
  });

  it("acordes de Fragella → familia por el más fuerte reconocido", () => {
    expect(Object.values(ACORDE_FAMILIA).every((s) => FAMILIA_SLUGS.includes(s))).toBe(true);
    const casos: [string[], string | null][] = [
      [["citrus", "woody"], "citricos"],
      [["fresh", "woody"], "amaderados"],
      [["fresh"], "citricos"],
      [["Warm Spicy", "amber"], "especiados"],
      [["fresh spicy"], "especiados"],
      [["sweet", "vanilla"], "gourmand"],
      [["vanilla"], "gourmand"],
      [["amber"], "ambar-orientales"],
      [["balsamic"], "ambar-orientales"],
      [["floral"], "florales"],
      [["white floral"], "florales-blancos"],
      [["powdery"], "atalcados"],
      [["leather"], "cuero-ahumados"],
      [["smoky"], "cuero-ahumados"],
      [["musky"], "almizclados"],
      [["aquatic"], "acuaticos-minerales"],
      [["marine"], "acuaticos-minerales"],
      [["fruity"], "frutales"],
      [["green"], "verdes-aromaticos"],
      [["aromatic"], "verdes-aromaticos"],
      [["oud"], "oud"],
      [["earthy"], "amaderados"],
      [["rare accord", "woody"], "amaderados"],
      [["rare accord"], null],
      [[], null],
    ];
    for (const [acordes, esperado] of casos)
      expect(familiaFromAcordes(acordes), acordes.join()).toBe(esperado);
  });
});

describe("concentración", () => {
  it.each([
    ["eau de toilette", "edt"],
    ["Eau de Toilette", "edt"],
    ["EDT", "edt"],
    ["eau de parfum", "edp"],
    ["Eau de Parfum Intense", "edp"],
    ["E.D.P.", "edp"],
    ["Extrait de Parfum", "extrait"],
    ["Extrait", "extrait"],
    ["Parfum", "parfum"],
    ["pure parfum", "parfum"],
    ["Le Parfum", "parfum"],
    ["Eau de Cologne", "edc"],
    ["Cologne", "edc"],
    ["Elixir", "otro"],
    ["Parfum Elixir", "otro"],
    ["Eau Fraîche", "otro"],
    ["Perfume Oil", "otro"],
  ])("%s → %s", (texto, esperado) => {
    expect(mapConcentracion(texto)).toBe(esperado);
  });

  it("sin texto → null", () => {
    expect(mapConcentracion(null)).toBeNull();
    expect(mapConcentracion("  ")).toBeNull();
  });
});

describe("sugerencias, género y año", () => {
  it("estaciones y franjas en inglés → etiquetas internas sin duplicados", () => {
    expect(
      mapSugerencias(["Spring", "fall", "autumn", "winter", "x"], ["day", "evening", "night"]),
    ).toEqual({ estaciones: ["primavera", "otono", "invierno"], momentos: ["dia", "noche"] });
  });

  it("género", () => {
    expect(mapGenero("women")).toBe("femenino");
    expect(mapGenero("for men")).toBe("masculino");
    expect(mapGenero("Unisex")).toBe("unisex");
    expect(mapGenero("women and men")).toBe("unisex");
    expect(mapGenero("?")).toBeNull();
  });

  it("año", () => {
    expect(mapAnio("2015")).toBe(2015);
    expect(mapAnio(1921)).toBe(1921);
    expect(mapAnio("")).toBeNull();
    expect(mapAnio("1500")).toBeNull();
    expect(mapAnio(null)).toBeNull();
  });
});

describe("ProviderError", () => {
  it("lleva código, proveedor y mensaje en español por defecto", () => {
    const e = new ProviderError("quota_exhausted", "fragella", { status: 429 });
    expect(e).toBeInstanceOf(Error);
    expect(e.code).toBe("quota_exhausted");
    expect(e.provider).toBe("fragella");
    expect(e.status).toBe(429);
    expect(e.retryable).toBe(false);
    expect(e.message).toMatch(/cuota/);
    expect(new ProviderError("timeout", "scento").retryable).toBe(true);
    for (const c of PROVIDER_ERROR_CODES) expect(providerErrorMessage(c).length).toBeGreaterThan(0);
  });
});
