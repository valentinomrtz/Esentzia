import { describe, expect, it } from "vitest";
import { collectionItemInsertSchema, collectionItemUpdateSchema } from "@/lib/schemas";

const FRAG = "0b8e6d1c-2a3f-4e5d-9c7b-1a2b3c4d5e6f";

describe("collectionItemInsertSchema", () => {
  it("acepta el mínimo", () => {
    expect(collectionItemInsertSchema.parse({ fragrance_id: FRAG })).toEqual({
      fragrance_id: FRAG,
    });
  });

  it("acepta datos completos y normaliza etiquetas", () => {
    const r = collectionItemInsertSchema.parse({
      fragrance_id: FRAG,
      tamano_ml: 100,
      fecha_compra: "2024-05-10",
      nivel_restante: 80,
      valoracion_personal: 5,
      nota_personal: "Mi favorito para el verano",
      longevidad_percibida: 3,
      proyeccion_percibida: 2,
      etiquetas_estacion: ["verano", "primavera", "verano"],
      etiquetas_momento: ["dia"],
      etiquetas_ocasion: ["Trabajo", " trabajo ", "Cena con amigos"],
      activo: true,
    });
    expect(r.etiquetas_estacion).toEqual(["verano", "primavera"]);
    expect(r.etiquetas_ocasion).toEqual(["trabajo", "cena con amigos"]);
  });

  it.each([
    [{}, "sin fragrance_id"],
    [{ fragrance_id: "no-uuid" }, "uuid inválido"],
    [{ fragrance_id: FRAG, nivel_restante: 101 }, "nivel > 100"],
    [{ fragrance_id: FRAG, nivel_restante: -1 }, "nivel < 0"],
    [{ fragrance_id: FRAG, valoracion_personal: 0 }, "valoración 0"],
    [{ fragrance_id: FRAG, valoracion_personal: 6 }, "valoración 6"],
    [{ fragrance_id: FRAG, longevidad_percibida: 2.5 }, "longevidad decimal"],
    [{ fragrance_id: FRAG, tamano_ml: 0 }, "tamaño 0"],
    [{ fragrance_id: FRAG, fecha_compra: "10/05/2024" }, "fecha con formato incorrecto"],
    [{ fragrance_id: FRAG, fecha_compra: "1800-01-01" }, "fecha antigua"],
    [{ fragrance_id: FRAG, etiquetas_estacion: ["otoño"] }, "estación con tilde"],
    [{ fragrance_id: FRAG, etiquetas_momento: ["tarde"] }, "momento inválido"],
    [{ fragrance_id: FRAG, etiquetas_ocasion: [""] }, "ocasión vacía"],
    [{ fragrance_id: FRAG, nota_personal: "x".repeat(2001) }, "nota larga"],
  ])("rechaza %o (%s)", (input, caso) => {
    expect(collectionItemInsertSchema.safeParse(input).success, caso).toBe(false);
  });

  it("rechaza más de 20 ocasiones distintas", () => {
    const etiquetas_ocasion = Array.from({ length: 21 }, (_, i) => `o${i}`);
    expect(
      collectionItemInsertSchema.safeParse({ fragrance_id: FRAG, etiquetas_ocasion }).success,
    ).toBe(false);
  });
});

describe("collectionItemUpdateSchema", () => {
  it("permite archivar", () => {
    expect(collectionItemUpdateSchema.parse({ activo: false })).toEqual({ activo: false });
  });

  it("no permite cambiar fragrance_id", () => {
    expect(collectionItemUpdateSchema.safeParse({ fragrance_id: FRAG }).success).toBe(false);
  });

  it("permite borrar la nota con cadena vacía", () => {
    expect(collectionItemUpdateSchema.parse({ nota_personal: "" })).toEqual({
      nota_personal: null,
    });
  });
});
