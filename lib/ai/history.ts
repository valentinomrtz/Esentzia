// Lectura del historial del recomendador: convierte filas de `recommendation_history` en
// entradas tipadas para la UI (tolerante con registros antiguos o con otra forma).
import type { ItemMinimo } from "@/lib/db/core/recommendations";
import type { RecommendationHistory } from "@/lib/types";
import { RECOMMEND_MESSAGES } from "./errors";
import {
  historialRespuestaSchema,
  type RecomendacionRespuesta,
  type RecommendErrorCode,
} from "./schemas";

export type HistorialEntrada = {
  id: string;
  /** Situación que describió el usuario. */
  prompt: string;
  creado_en: string;
  modelo: string | null;
  version_prompt: string | null;
  estado: "ok" | "error";
  /** Respuesta validada (solo si `estado === "ok"`). */
  respuesta: RecomendacionRespuesta | null;
  /** Error de la consulta (solo si `estado === "error"`). */
  error: { code: RecommendErrorCode; message: string } | null;
  /** Datos mínimos actuales de los perfumes citados (omitidos si ya no existen). */
  items: ItemMinimo[];
};

/** Ids citados en una respuesta (recomendaciones y elección final), sin repetir. */
export function idsCitados(respuesta: RecomendacionRespuesta | null): string[] {
  if (!respuesta) return [];
  const ids = respuesta.recomendaciones.map((r) => r.collection_item_id);
  if (respuesta.eleccion_final) ids.push(respuesta.eleccion_final.collection_item_id);
  return [...new Set(ids)];
}

/** Fila → entrada (sin `items`). Si `respuesta_json` no tiene la forma esperada, es un error. */
export function parseHistorial(row: RecommendationHistory): Omit<HistorialEntrada, "items"> {
  const base = {
    id: row.id,
    prompt: row.prompt,
    creado_en: row.creado_en,
    modelo: row.modelo,
    version_prompt: row.version_prompt,
  };
  const parsed = historialRespuestaSchema.safeParse(row.respuesta_json);
  if (!parsed.success) {
    return {
      ...base,
      estado: "error",
      respuesta: null,
      error: { code: "invalid_response", message: RECOMMEND_MESSAGES.invalid_response },
    };
  }
  if (parsed.data.estado === "ok") {
    return { ...base, estado: "ok", respuesta: parsed.data.respuesta, error: null };
  }
  const { code, message } = parsed.data.error;
  return { ...base, estado: "error", respuesta: null, error: { code, message } };
}

/** Añade a cada entrada sus perfumes citados, en el orden de la respuesta. */
export function conItems(
  entradas: Omit<HistorialEntrada, "items">[],
  items: readonly ItemMinimo[],
): HistorialEntrada[] {
  const porId = new Map(items.map((i) => [i.id, i]));
  return entradas.map((e) => ({
    ...e,
    items: idsCitados(e.respuesta)
      .map((id) => porId.get(id))
      .filter((i): i is ItemMinimo => i !== undefined),
  }));
}
