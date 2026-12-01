// Contratos del recomendador: entrada del usuario, respuesta de Claude y registro del historial.
// La respuesta de Claude se pide con salida estructurada (JSON Schema derivado de
// `recomendacionRespuestaSchema`) y SIEMPRE se vuelve a validar con Zod en el servidor.
import { idSchema } from "@/lib/schemas/common";
import { z } from "@/lib/schemas/zod";

export const SITUACION_MIN = 3;
export const SITUACION_MAX = 600;
export const MAX_RECOMENDACIONES = 4;

/** Límites de longitud de los textos que devuelve Claude (holgados: si se superan, se reintenta). */
export const RESPUESTA_LIMITS = {
  justificacion: 700,
  advertencia: 300,
  frase: 400,
  comentario: 1000,
} as const;

/** Entrada de `recommend` / `pedirRecomendacion`. El texto es DATO, nunca instrucciones. */
export const recommendInputSchema = z.object({
  situacion: z
    .string({ error: "Describe la ocasión" })
    .trim()
    .min(SITUACION_MIN, `Describe la ocasión con al menos ${SITUACION_MIN} caracteres`)
    .max(SITUACION_MAX, `La descripción admite como máximo ${SITUACION_MAX} caracteres`),
});
export type RecommendInput = z.input<typeof recommendInputSchema>;

const texto = (max: number) => z.string().trim().min(1).max(max);

export const recomendacionSchema = z.object({
  collection_item_id: idSchema,
  /** Encaje con la situación, de 0 a 100. */
  puntuacion_encaje: z.int().min(0).max(100),
  /** Por qué encaja según notas, acordes y familia. */
  justificacion_notas: texto(RESPUESTA_LIMITS.justificacion),
  /** Por qué encaja según la valoración, la nota personal y el historial de usos. */
  justificacion_personal: texto(RESPUESTA_LIMITS.justificacion),
  /** Aviso opcional (p. ej. queda poco en el frasco). */
  advertencia: z.string().trim().max(RESPUESTA_LIMITS.advertencia).nullish(),
});

export const eleccionFinalSchema = z.object({
  collection_item_id: idSchema,
  frase: texto(RESPUESTA_LIMITS.frase),
});

/** Respuesta del recomendador (forma que devuelve Claude). */
export const recomendacionRespuestaSchema = z.object({
  recomendaciones: z.array(recomendacionSchema).max(MAX_RECOMENDACIONES),
  eleccion_final: eleccionFinalSchema.nullable(),
  sin_encaje_bueno: z.boolean(),
  comentario_general: texto(RESPUESTA_LIMITS.comentario),
});

export type Recomendacion = z.output<typeof recomendacionSchema>;
export type RecomendacionRespuesta = z.output<typeof recomendacionRespuestaSchema>;

// --- Registro en `recommendation_history.respuesta_json` ------------------------------------

export const RECOMMEND_ERROR_CODES = [
  "invalid_input",
  "unauthorized",
  "rate_limited",
  "not_configured",
  "api_rate_limited",
  "overloaded",
  "api_unavailable",
  "timeout",
  "api_auth",
  "api_error",
  "refused",
  "invalid_response",
  "db_error",
] as const;
export type RecommendErrorCode = (typeof RECOMMEND_ERROR_CODES)[number];

/**
 * Lo que se guarda en `respuesta_json`: la respuesta validada, o el error de una consulta
 * fallida (sin datos internos: código, mensaje y un detalle técnico breve).
 */
export const historialRespuestaSchema = z.discriminatedUnion("estado", [
  z.object({ estado: z.literal("ok"), respuesta: recomendacionRespuestaSchema }),
  z.object({
    estado: z.literal("error"),
    error: z.object({
      code: z.enum(RECOMMEND_ERROR_CODES),
      message: z.string().max(500),
      detalle: z.string().max(1000).nullish(),
      intentos: z.int().min(0).max(5).optional(),
    }),
  }),
]);
export type HistorialRespuesta = z.output<typeof historialRespuestaSchema>;
