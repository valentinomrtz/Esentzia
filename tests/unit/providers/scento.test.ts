import { describe, expect, it } from "vitest";
import detailFixture from "@/tests/fixtures/scento/detail.json";
import searchFixture from "@/tests/fixtures/scento/search.json";
import { mapScentoDetail, mapScentoSearchMatch, slugFromScentoPage } from "@/lib/providers/map";
import {
  scentoDetailResponseSchema,
  scentoSearchResponseSchema,
} from "@/lib/providers/schemas/scento";
import { fragranceInsertSchema } from "@/lib/schemas";

describe("slugFromScentoPage", () => {
  it("extrae el slug del último segmento", () => {
    expect(slugFromScentoPage("https://www.scento.com/perfumes/sauvage-dior")).toBe("sauvage-dior");
    expect(slugFromScentoPage("https://scento.com/perfumes/layton-parfums-de-marly/")).toBe(
      "layton-parfums-de-marly",
    );
    expect(slugFromScentoPage("https://www.scento.com/es/perfumes/oud-wood?x=1#y")).toBe(
      "oud-wood",
    );
  });

  it("rechaza otros hosts, http, rutas raras y basura", () => {
    expect(slugFromScentoPage("http://www.scento.com/perfumes/a")).toBeNull();
    expect(slugFromScentoPage("https://evil.com/perfumes/a")).toBeNull();
    expect(slugFromScentoPage("https://scento.com.evil.com/perfumes/a")).toBeNull();
    expect(slugFromScentoPage("https://www.scento.com/brand/dior")).toBeNull();
    expect(slugFromScentoPage("https://www.scento.com/perfumes/a/b")).toBeNull();
    expect(slugFromScentoPage("https://www.scento.com/perfumes/a%2F..")).toBeNull();
    expect(slugFromScentoPage("https://www.scento.com/perfumes/%E0%A4%A")).toBeNull();
    expect(slugFromScentoPage("no es una url")).toBeNull();
    expect(slugFromScentoPage(null)).toBeNull();
  });
});

describe("Scento: búsqueda (fixture real)", () => {
  const res = scentoSearchResponseSchema.parse(searchFixture);

  it("valida la respuesta y mapea la coincidencia", () => {
    expect(res.continuation).toBeNull();
    const [match] = res.detail.matches;
    expect(match).not.toBeNull();
    expect(mapScentoSearchMatch(match!)).toEqual({
      id_externo: "layton-parfums-de-marly",
      marca: "Parfums de Marly",
      nombre: "Layton",
      anio: null,
      familia: "amaderados",
      notas_principales: [],
      fuente: "scento",
      url_fuente: "https://www.scento.com/perfumes/layton-parfums-de-marly",
    });
  });

  it("descarta casas, materiales y elementos mal formados", () => {
    const parsed = scentoSearchResponseSchema.parse({
      ...searchFixture,
      detail: {
        ...searchFixture.detail,
        matches: [
          { kind: "house", name: "Dior", page: "https://www.scento.com/brand/dior" },
          { kind: "material", name: "Iris", page: "https://www.scento.com/note/iris" },
          { kind: "perfume", name: "" },
          42,
          {
            kind: "perfume",
            name: "Sauvage",
            house: "Dior",
            family: "Familia Nueva",
            page: "https://www.scento.com/perfumes/sauvage-dior",
          },
        ],
      },
    });
    const results = parsed.detail.matches
      .map((m) => (m ? mapScentoSearchMatch(m) : null))
      .filter(Boolean);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ id_externo: "sauvage-dior", familia: null });
  });

  it("sin casa no se puede guardar: se descarta", () => {
    expect(
      mapScentoSearchMatch({
        kind: "perfume",
        name: "X",
        house: null,
        family: null,
        page: "https://www.scento.com/perfumes/x",
      }),
    ).toBeNull();
  });

  it("continuation y total se conservan", () => {
    const p = scentoSearchResponseSchema.parse({
      ...searchFixture,
      continuation: "abc",
      detail: { ...searchFixture.detail, total: 37 },
    });
    expect(p.continuation).toBe("abc");
    expect(p.detail.total).toBe(37);
  });
});

describe("Scento: retrato (fixture real)", () => {
  const res = scentoDetailResponseSchema.parse(detailFixture);
  const n = mapScentoDetail(res, "layton-parfums-de-marly");

  it("normaliza todos los campos", () => {
    expect(n).toEqual({
      marca: "Parfums de Marly",
      nombre: "Layton",
      anio: null,
      perfumista: null,
      familia_olfativa: "amaderados",
      acordes: ["dulce", "cálido", "fresco", "herbal", "pachulí", "madera de guayaco"],
      notas_salida: ["Manzana", "Bergamota", "Cardamomo"],
      notas_corazon: ["Lavanda", "Violeta", "Geranio"],
      notas_fondo: ["Pachulí", "Vainilla", "Madera de guayaco", "Praliné"],
      concentracion: "edp",
      genero_percibido: null,
      fuente: "scento",
      id_externo: "layton-parfums-de-marly",
      url_fuente: "https://www.scento.com/perfumes/layton-parfums-de-marly",
      atribucion: "Scento Perfume API, scento.com",
      sugerencias: { estaciones: ["primavera", "verano", "otono"], momentos: ["dia", "noche"] },
    });
  });

  it("la ficha pasa el esquema de inserción sin cambios", () => {
    const { atribucion: _a, sugerencias: _s, ...row } = n;
    void _a;
    void _s;
    expect(fragranceInsertSchema.parse(row)).toEqual(row);
  });

  it("sin slug explícito lo saca de scento_page", () => {
    expect(mapScentoDetail(res).id_externo).toBe("layton-parfums-de-marly");
  });

  it("tolera campos ausentes o mal tipados y usa notes plano sin pirámide", () => {
    const raw = {
      ...detailFixture,
      cite: undefined,
      detail: {
        name: "Raro",
        house: "Casa",
        year: "2001",
        perfumer: 7,
        concentration: "Extrait de Parfum",
        family: "Oud Court",
        pyramid: null,
        notes: ["Oud", "Rose", ""],
        wears: { seasons: ["fall", "winter", "monsoon"], hours: ["night"] },
      },
    };
    const m = mapScentoDetail(scentoDetailResponseSchema.parse(raw), "raro-casa");
    expect(m).toMatchObject({
      anio: null,
      perfumista: null,
      familia_olfativa: "oud",
      concentracion: "extrait",
      notas_salida: [],
      notas_corazon: ["Oud", "Rosa"],
      notas_fondo: [],
      acordes: [],
      atribucion: "Scento Perfume API, scento.com",
      sugerencias: { estaciones: ["otono", "invierno"], momentos: ["noche"] },
    });
  });

  it("exige nombre y casa", () => {
    expect(
      scentoDetailResponseSchema.safeParse({ ...detailFixture, detail: { name: "X" } }).success,
    ).toBe(false);
  });

  it("sin slug ni página válida lanza", () => {
    const p = scentoDetailResponseSchema.parse({ ...detailFixture, scento_page: null });
    expect(() => mapScentoDetail(p)).toThrow();
  });
});
