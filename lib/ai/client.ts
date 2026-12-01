// Cliente de Claude (solo servidor). La clave nunca sale del servidor.
// `ClaudeCaller` abstrae la llamada para poder simularla en los tests sin red.
import "server-only";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { recomendacionRespuestaSchema } from "./schemas";

/** Modelo por defecto (se puede cambiar con `ANTHROPIC_MODEL`). */
export const DEFAULT_MODEL = "claude-opus-5-5";

/** Tope de tokens de salida (incluye el razonamiento adaptativo). La respuesta JSON ocupa ~1-2k. */
export const MAX_TOKENS = 16000;
/**
 * Timeout por intento (ms). El SDK reintenta 1 vez errores transitorios (429, 5xx, conexión).
 * Llamadas facturables máximas por consulta de `recommend`: 2 intentos de validación (MAX_INTENTOS)
 * x (1 + SDK_MAX_RETRIES) en el primero + 1 en el segundo (maxRetries: 0) = 3 como máximo; un
 * `max_tokens` no se reintenta. Los reintentos por 429/5xx/conexión normalmente no se facturan.
 */
export const TIMEOUT_MS = 90_000;
export const SDK_MAX_RETRIES = 1;

export type ClaudeRequest = {
  model: string;
  system: string;
  user: string;
  /** Reintentos del SDK para esta llamada (por defecto `SDK_MAX_RETRIES`). */
  maxRetries?: number;
};

export type ClaudeReply = {
  /** Texto concatenado de los bloques `text` (el JSON de la salida estructurada). */
  text: string;
  stopReason: string | null;
  /** Modelo que respondió (puede ser el de respaldo si el principal declinó). */
  model: string;
};

export type ClaudeCaller = (req: ClaudeRequest) => Promise<ClaudeReply>;

/** JSON Schema de la salida estructurada, derivado del esquema Zod (el SDK lo adapta). */
export const RESPUESTA_JSON_SCHEMA = zodOutputFormat(recomendacionRespuestaSchema).schema;
