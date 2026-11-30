// Traducción de errores del SDK de Anthropic a códigos propios con mensajes en español.
// Nunca se expone el mensaje original de la API al cliente.
import Anthropic from "@anthropic-ai/sdk";
import { LlmError } from "./llm/types";
import type { RecommendErrorCode } from "./schemas";

export const RECOMMEND_MESSAGES: Record<RecommendErrorCode, string> = {
  invalid_input: "Revisa la descripción de la ocasión.",
  unauthorized: "Tu sesión ha caducado o no tienes permiso. Vuelve a iniciar sesión.",
  rate_limited: "Has hecho muchas consultas seguidas. Espera un poco y vuelve a intentarlo.",
  not_configured:
    "El recomendador con IA no está configurado: define AI_PROVIDER con su clave (GEMINI_API_KEY o ANTHROPIC_API_KEY) en el servidor.",
  api_rate_limited:
    "El servicio de IA ha recibido demasiadas peticiones. Inténtalo de nuevo en un minuto.",
  overloaded: "El servicio de IA está saturado ahora mismo. Inténtalo de nuevo en unos minutos.",
  api_unavailable:
    "No se pudo contactar con el servicio de IA. Inténtalo de nuevo en unos segundos.",
  timeout: "El servicio de IA ha tardado demasiado en responder. Inténtalo de nuevo.",
  api_auth:
    "La clave del servicio de IA no es válida o no tiene permiso. Revisa la configuración del servidor.",
  api_error: "El servicio de IA no ha podido procesar la consulta. Inténtalo de nuevo.",
  refused:
    "El servicio de IA no ha podido responder a esta consulta. Prueba a describirla de otra forma.",
  invalid_response:
    "La respuesta del recomendador no era válida. Inténtalo de nuevo en unos segundos.",
  db_error: "No se pudo leer tu colección. Inténtalo de nuevo en unos segundos.",
};

export type RecommendError = { code: RecommendErrorCode; message: string };

export const recommendError = (code: RecommendErrorCode, message?: string): RecommendError => ({
  code,
  message: message ?? RECOMMEND_MESSAGES[code],
});

/** Error del SDK (o desconocido) → código propio. Del más específico al más general. */
export function mapClaudeError(err: unknown): RecommendError {
  if (err instanceof LlmError) return recommendError(err.code);
  if (err instanceof Anthropic.APIConnectionTimeoutError) return recommendError("timeout");
  if (err instanceof Anthropic.APIConnectionError) return recommendError("api_unavailable");
  if (err instanceof Anthropic.APIError) {
    const status = err.status;
    if (status === 401 || status === 403) return recommendError("api_auth");
    if (status === 429) return recommendError("api_rate_limited");
    if (status === 529 || status === 503) return recommendError("overloaded");
    if (status === 408 || status === 504) return recommendError("timeout");
    if (typeof status === "number" && status >= 500) return recommendError("api_unavailable");
    return recommendError("api_error");
  }
  return recommendError("api_error");
}
