import { describe, expect, it } from "vitest";
import {
  recommendationHistoryInsertSchema,
  usageLogInsertSchema,
  usageLogUpdateSchema,
  wishlistInsertSchema,
  wishlistUpdateSchema,
} from "@/lib/schemas";

const ITEM = "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f";

describe("usageLogInsertSchema", () => {
  it("acepta el registro rápido", () => {
    expect(usageLogInsertSchema.parse({ collection_item_id: ITEM, valoracion_del_dia: 4 })).toEqual(
      {
        collection_item_id: ITEM,
        valoracion_del_dia: 4,
      },
    );
  });

  it("acepta todos los campos", () => {
    const r = usageLogInsertSchema.parse({
      collection_item_id: ITEM,
      fecha: "2026-11-29",
      ocasion_texto: "Cena formal",
      valoracion_del_dia: 5,
      nota: "Muchos cumplidos",
      clima: "frío, 8 °C",
    });
    expect(r.fecha).toBe("2026-11-29");
  });

  it.each([
    [{}, "sin ítem"],
    [{ collection_item_id: ITEM, valoracion_del_dia: 7 }, "valoración fuera de rango"],
    [{ collection_item_id: ITEM, fecha: "2026-13-01" }, "fecha imposible"],
    [{ collection_item_id: ITEM, ocasion_texto: "x".repeat(201) }, "ocasión larga"],
    [{ collection_item_id: ITEM, clima: "x".repeat(101) }, "clima largo"],
  ])("rechaza %o (%s)", (input, caso) => {
    expect(usageLogInsertSchema.safeParse(input).success, caso).toBe(false);
  });

  it("update no permite mover el uso a otro ítem", () => {
    expect(usageLogUpdateSchema.safeParse({ collection_item_id: ITEM }).success).toBe(false);
    expect(usageLogUpdateSchema.parse({ nota: "ok" })).toEqual({ nota: "ok" });
  });
});

describe("wishlistInsertSchema", () => {
  it("acepta un deseo con motivo y precio", () => {
    const r = wishlistInsertSchema.parse({
      marca: "Terre d'Hermès",
      nombre: "Eau Givrée",
      familia_olfativa: "Cítrica",
      notas_salida: ["cidra", "pimienta"],
      motivo: "Cubre el hueco de cítricos frescos",
      precio_objetivo: 89.9,
      estado: "deseado",
    });
    expect(r.precio_objetivo).toBe(89.9);
  });

  it.each([
    [{ nombre: "x" }, "sin marca"],
    [{ marca: "a", nombre: "x", precio_objetivo: -1 }, "precio negativo"],
    [{ marca: "a", nombre: "x", estado: "regalado" }, "estado inválido"],
    [{ marca: "a", nombre: "x", motivo: "x".repeat(1001) }, "motivo largo"],
  ])("rechaza %o (%s)", (input, caso) => {
    expect(wishlistInsertSchema.safeParse(input).success, caso).toBe(false);
  });

  it("update de estado", () => {
    expect(wishlistUpdateSchema.parse({ estado: "comprado" })).toEqual({ estado: "comprado" });
  });
});

describe("recommendationHistoryInsertSchema", () => {
  it("acepta prompt y respuesta JSON", () => {
    const r = recommendationHistoryInsertSchema.parse({
      prompt: "  cena formal en otoño ",
      respuesta_json: { recomendaciones: [], honestidad: "Nada encaja del todo" },
      modelo: "claude-x",
    });
    expect(r.prompt).toBe("cena formal en otoño");
  });

  it.each([
    [{ prompt: "", respuesta_json: {} }, "prompt vacío"],
    [{ prompt: "x".repeat(2001), respuesta_json: {} }, "prompt largo"],
    [{ prompt: "hola" }, "sin respuesta"],
    [{ prompt: "hola", respuesta_json: null }, "respuesta nula"],
    [{ prompt: "hola", respuesta_json: { big: "x".repeat(70000) } }, "respuesta enorme"],
    [{ prompt: "hola", respuesta_json: { f: () => 1 } }, "respuesta no JSON"],
  ])("rechaza %o (%s)", (input, caso) => {
    expect(recommendationHistoryInsertSchema.safeParse(input).success, caso).toBe(false);
  });
});
