import { textoOpcional, textoRequerido } from "./common";
import { LIMITS } from "./limits";
import { z } from "./zod";

/**
 * Texto que el usuario envía al recomendador. Es DATO: nunca se interpola como
 * instrucciones del sistema (el esquema de respuesta de Claude llega en la Fase 3).
 */
export const recommendationPromptSchema = textoRequerido(LIMITS.prompt, "La descripción");

/** Registro de `recommendation_history`. `respuesta_json` es la respuesta ya validada. */
export const recommendationHistoryInsertSchema = z.object({
  prompt: recommendationPromptSchema,
  respuesta_json: z
    .json()
    .refine((v) => v !== null, "La respuesta no puede ser nula")
    .refine(
      (v) => new TextEncoder().encode(JSON.stringify(v)).length <= LIMITS.respuestaJsonBytes,
      "La respuesta es demasiado grande",
    ),
  modelo: textoOpcional(LIMITS.modelo, "El modelo"),
  version_prompt: textoOpcional(LIMITS.versionPrompt, "La versión del prompt"),
});

export type RecommendationHistoryInsertInput = z.input<typeof recommendationHistoryInsertSchema>;
export type RecommendationHistoryInsertData = z.output<typeof recommendationHistoryInsertSchema>;
