// Llamador de Claude para el análisis de huecos (solo servidor). Igual que el del recomendador
// (lib/ai/client.ts: mismo modelo, esfuerzo, reintentos del SDK y respaldo del servidor), pero
// con el JSON Schema de la respuesta de huecos y algo más de margen de tokens y tiempo.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { SDK_MAX_RETRIES, type ClaudeCaller } from "../client";
import { huecosRespuestaSchema } from "./schemas";

/** Hasta 16 sugerencias + razonamiento adaptativo. */
export const HUECOS_MAX_TOKENS = 12_000;
export const HUECOS_TIMEOUT_MS = 120_000;

/** JSON Schema de la salida estructurada, derivado del esquema Zod (el SDK lo adapta). */
export const HUECOS_JSON_SCHEMA = zodOutputFormat(huecosRespuestaSchema).schema;

let cached: { key: string; client: Anthropic } | undefined;

function getClient(apiKey: string): Anthropic {
  if (cached?.key === apiKey) return cached.client;
  const client = new Anthropic({
    apiKey,
    timeout: HUECOS_TIMEOUT_MS,
    maxRetries: SDK_MAX_RETRIES,
  });
  cached = { key: apiKey, client };
  return client;
}

/** Los errores del SDK se propagan; `suggestForGaps` los traduce con `mapClaudeError`. */
export function createHuecosCaller(apiKey: string): ClaudeCaller {
  return async ({ model, system, user }) => {
    const client = getClient(apiKey);
    const response = await client.beta.messages.create({
      model,
      max_tokens: HUECOS_MAX_TOKENS,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content: user }],
      output_config: {
        effort: "medium",
        format: { type: "json_schema", schema: HUECOS_JSON_SCHEMA },
      },
    });
    const text = response.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("");
    return { text, stopReason: response.stop_reason, model: response.model };
  };
}
