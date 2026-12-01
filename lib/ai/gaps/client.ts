// Llamador de Claude para el análisis de huecos (solo servidor). Igual que el del recomendador
// (lib/ai/client.ts: mismo modelo, esfuerzo, reintentos del SDK y respaldo del servidor), pero
// con el JSON Schema de la respuesta de huecos y algo más de margen de tokens y tiempo.
import "server-only";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { huecosRespuestaSchema } from "./schemas";

/** Hasta 16 sugerencias + razonamiento adaptativo. */
export const HUECOS_MAX_TOKENS = 12_000;
export const HUECOS_TIMEOUT_MS = 120_000;

/** JSON Schema de la salida estructurada, derivado del esquema Zod (el SDK lo adapta). */
export const HUECOS_JSON_SCHEMA = zodOutputFormat(huecosRespuestaSchema).schema;
