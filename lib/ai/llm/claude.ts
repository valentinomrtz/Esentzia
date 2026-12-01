// Proveedor Claude: misma llamada que usaba el recomendador (API de Mensajes, salida estructurada,
// esfuerzo `medium`, respaldo del servidor y 1 reintento del SDK), ahora con esquema genérico.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { LlmProvider } from "./types";

const SDK_MAX_RETRIES = 1;

export function createClaudeProvider(apiKey: string, model: string): LlmProvider {
  const client = new Anthropic({ apiKey, maxRetries: SDK_MAX_RETRIES });
  return {
    id: "claude",
    model,
    async generateJson(req) {
      const response = await client.beta.messages.create(
        {
          model,
          max_tokens: req.maxOutputTokens,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: req.system,
          messages: [{ role: "user", content: req.user }],
          output_config: {
            effort: "medium",
            format: { type: "json_schema", schema: zodOutputFormat(req.schema).schema },
          },
        },
        {
          timeout: req.timeoutMs,
          ...(req.maxRetries === undefined ? {} : { maxRetries: req.maxRetries }),
        },
      );
      const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      let data: unknown = text;
      try {
        data = JSON.parse(text);
      } catch {
        // Se devuelve el texto crudo: la validación del llamador lo rechazará.
      }
      const stop =
        response.stop_reason === "refusal"
          ? "refusal"
          : response.stop_reason === "max_tokens"
            ? "max_tokens"
            : "ok";
      return { data, modelo: response.model, stop };
    },
  };
}
