// Casos sintéticos según los campos documentados de Fragella (no hay clave: no se llama a la API).
import { describe, expect, it } from "vitest";
import { fragellaAcordes, mapFragellaItem, mapFragellaSearchItem } from "@/lib/providers/map";
import {
  fragellaItemSchema,
  fragellaSearchResponseSchema,
  fragellaUsageSchema,
} from "@/lib/providers/schemas/fragella";
import { fragranceInsertSchema } from "@/lib/schemas";

const completo = {
  _id: "dior-sauvage-edp",
  Name: "Sauvage",
  Brand: "Dior",
  Year: "2018",
  perfumers: "François Demachy; Otro Perfumista",
  OilType: "Eau de Parfum",
  Gender: "men",
  "General Notes": ["Bergamot", "Ambroxan", "Pepper"],
  Notes: {
    Top: [{ name: "Bergamot", imageUrl: "https://x/b.png" }],
    Middle: [{ name: "Lavender", imageUrl: "https://x/l.png" }, { name: "Pepper" }],
    Base: [{ name: "Ambroxan", imageUrl: "https://x/a.png" }, { name: "Vanilla" }],
  },
  "Main Accords": ["fresh spicy", "amber", "citrus", "aromatic"],
  "Main Accords Percentage": {
    "fresh spicy": "Dominant",
    amber: "Prominent",
    citrus: "Prominent",
    aromatic: "Moderate",
  },
  Longevity: "Long Lasting",
  Sillage: "Strong",
  "Image URL": "https://fimgs.example/sauvage.jpg",
  "Season Ranking": [
    { name: "winter", score: 0.5 },
    { name: "fall", score: 0.9 },
    { name: "spring", score: 0.8 },
    { name: "summer", score: 0.3 },
    { name: "day", score: 1 },
    { name: "night", score: 0.7 },
  ],
  "Occasion Ranking": [{ name: "night out", score: 0.4 }],
};

describe("Fragella: ítem completo", () => {
  const item = fragellaItemSchema.parse(completo);
  const n = mapFragellaItem(item);

  it("normaliza los campos documentados", () => {
    expect(n).toEqual({
      marca: "Dior",
      nombre: "Sauvage",
      anio: 2018,
      perfumista: "François Demachy, Otro Perfumista",
      familia_olfativa: "especiados",
      acordes: ["especiado fresco", "ámbar", "cítrico", "aromático"],
      notas_salida: ["Bergamota"],
      notas_corazon: ["Lavanda", "Pimienta"],
      notas_fondo: ["Ambroxan", "Vainilla"],
      concentracion: "edp",
      genero_percibido: "masculino",
      fuente: "fragella",
      id_externo: "dior-sauvage-edp",
      url_fuente: null,
      atribucion: "Datos de Fragella API, fragella.com",
      sugerencias: { estaciones: ["otono", "primavera"], momentos: ["dia", "noche"] },
    });
  });

  it("no expone la imagen del proveedor", () => {
    expect(JSON.stringify(n)).not.toContain("fimgs");
  });

  it("pasa el esquema de inserción", () => {
    const { atribucion: _a, sugerencias: _s, ...row } = n;
    void _a;
    void _s;
    expect(fragranceInsertSchema.parse(row)).toEqual(row);
  });

  it("el resultado de búsqueda lleva la ficha completa y notas principales", () => {
    const r = mapFragellaSearchItem(item);
    expect(r).toMatchObject({
      id_externo: "dior-sauvage-edp",
      anio: 2018,
      familia: "especiados",
      fuente: "fragella",
      notas_principales: ["Bergamota", "Ambroxan", "Pimienta", "Lavanda"],
    });
    expect(r.ficha).toEqual(n);
  });
});

describe("Fragella: campos ausentes o raros", () => {
  it("solo exige Name y Brand", () => {
    expect(fragellaItemSchema.safeParse({ Name: "X" }).success).toBe(false);
    expect(fragellaItemSchema.safeParse({ Brand: "X" }).success).toBe(false);
    const n = mapFragellaItem(fragellaItemSchema.parse({ Name: "Uno", Brand: "Marca Ñ" }));
    expect(n).toMatchObject({
      marca: "Marca Ñ",
      nombre: "Uno",
      anio: null,
      perfumista: null,
      familia_olfativa: null,
      acordes: [],
      notas_salida: [],
      notas_corazon: [],
      notas_fondo: [],
      concentracion: null,
      genero_percibido: null,
      id_externo: "marca-n-uno",
      sugerencias: { estaciones: [], momentos: [] },
    });
  });

  it("campos mal tipados caen a vacío sin romper el ítem", () => {
    const n = mapFragellaItem(
      fragellaItemSchema.parse({
        _id: 12345,
        Name: "Dos",
        Brand: "B",
        Year: "desconocido",
        perfumers: 3,
        Notes: "nada",
        "Main Accords": "woody",
        "Season Ranking": { winter: "0.9", summer: 0.1, rara: "x" },
        Gender: "for women and men",
      }),
    );
    expect(n).toMatchObject({
      id_externo: "12345",
      anio: null,
      perfumista: null,
      notas_salida: [],
      acordes: [],
      genero_percibido: "unisex",
      sugerencias: { estaciones: ["invierno"], momentos: [] },
    });
  });

  it("sin pirámide usa General Notes como corazón; notas como texto suelto", () => {
    const a = mapFragellaItem(
      fragellaItemSchema.parse({ Name: "A", Brand: "B", "General Notes": ["Rose", "rose", ""] }),
    );
    expect(a.notas_corazon).toEqual(["Rosa"]);
    const b = mapFragellaItem(
      fragellaItemSchema.parse({ Name: "A", Brand: "B", Notes: { Top: ["Lemon", { x: 1 }] } }),
    );
    expect(b.notas_salida).toEqual(["Limón"]);
  });

  it("acordes por porcentaje cuando falta Main Accords", () => {
    const item = fragellaItemSchema.parse({
      Name: "A",
      Brand: "B",
      "Main Accords Percentage": { Vanilla: "Moderate", Leather: "Dominant", Fresh: "Subtle" },
    });
    expect(fragellaAcordes(item)).toEqual(["leather", "vanilla", "fresh"]);
    expect(mapFragellaItem(item).familia_olfativa).toBe("cuero-ahumados");
  });

  it("recorta listas y textos a los límites de la BD", () => {
    const n = mapFragellaItem(
      fragellaItemSchema.parse({
        Name: "N".repeat(400),
        Brand: "B",
        "Main Accords": Array.from({ length: 50 }, (_, i) => `acorde ${i}`),
      }),
    );
    expect(n.nombre).toHaveLength(160);
    expect(n.acordes).toHaveLength(30);
    const { atribucion: _a, sugerencias: _s, ...row } = n;
    void _a;
    void _s;
    expect(fragranceInsertSchema.safeParse(row).success).toBe(true);
  });

  it("la búsqueda descarta elementos inválidos", () => {
    const r = fragellaSearchResponseSchema.parse([completo, { Name: "" }, null, "x"]);
    expect(r).toHaveLength(1);
  });

  it("valida /usage de forma tolerante", () => {
    const u = fragellaUsageSchema.parse({
      plan: "free",
      billing_period: { start: "2026-11-01" },
      limit: { total_effective_limit: 20 },
      usage: { requests_made: 3, requests_remaining: "17" },
    });
    expect(u.usage.requests_remaining).toBe(17);
    expect(fragellaUsageSchema.safeParse({}).success).toBe(false);
  });
});
