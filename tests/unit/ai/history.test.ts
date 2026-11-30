import { describe, expect, it } from "vitest";
import { conItems, idsCitados, parseHistorial } from "@/lib/ai/history";
import { recommendInputSchema } from "@/lib/ai/schemas";
import type { RecommendationHistory } from "@/lib/types";
import { uuid } from "./fixtures";

const row = (respuesta_json: unknown): RecommendationHistory => ({
  id: uuid(1),
  user_id: uuid(2),
  prompt: "cena",
  respuesta_json: respuesta_json as RecommendationHistory["respuesta_json"],
  modelo: "claude-opus-5-5",
  version_prompt: "recomendador-v1",
  creado_en: "2026-11-29T10:00:00Z",
});

const respuesta = {
  recomendaciones: [
    {
      collection_item_id: uuid(10),
      puntuacion_encaje: 80,
      justificacion_notas: "a",
      justificacion_personal: "b",
    },
  ],
  eleccion_final: { collection_item_id: uuid(11), frase: "c" },
  sin_encaje_bueno: false,
  comentario_general: "d",
};

describe("entrada del recomendador", () => {
  it("recorta y exige 3-600 caracteres", () => {
    expect(recommendInputSchema.parse({ situacion: "  cena  " }).situacion).toBe("cena");
    expect(recommendInputSchema.safeParse({ situacion: "ab" }).success).toBe(false);
    expect(recommendInputSchema.safeParse({ situacion: "x".repeat(601) }).success).toBe(false);
    expect(recommendInputSchema.safeParse({}).success).toBe(false);
  });
});

describe("historial", () => {
  it("parsea consultas correctas y con error", () => {
    const ok = parseHistorial(row({ estado: "ok", respuesta }));
    expect(ok.estado).toBe("ok");
    expect(idsCitados(ok.respuesta)).toEqual([uuid(10), uuid(11)]);

    const ko = parseHistorial(
      row({ estado: "error", error: { code: "timeout", message: "Tardó", intentos: 1 } }),
    );
    expect(ko).toMatchObject({ estado: "error", error: { code: "timeout", message: "Tardó" } });
  });

  it("registros con otra forma se muestran como respuesta inválida", () => {
    expect(parseHistorial(row({ algo: 1 }))).toMatchObject({
      estado: "error",
      error: { code: "invalid_response" },
    });
  });

  it("conItems añade los perfumes existentes en el orden de la respuesta", () => {
    const e = parseHistorial(row({ estado: "ok", respuesta }));
    const item = (id: string) => ({
      id,
      marca: "M",
      nombre: "N",
      imagen_thumb_path: null,
      nivel_restante: 50,
      activo: true,
    });
    const [res] = conItems([e], [item(uuid(11))]);
    expect(res!.items.map((i) => i.id)).toEqual([uuid(11)]);
  });
});
