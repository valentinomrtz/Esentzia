// Proveedor Gemini (Google AI Studio, plan gratuito) con `fetch`, sin dependencias.
// Documentación consultada el 30/11/2026 (las páginas antiguas de ai.google.dev ya viven aquí):
// - Salida estructurada (endpoint, cabeceras, subconjunto de JSON Schema):
//   https://aistudio.google.com/docs/structured-output
// - Crear interacción (system_instruction, generation_config.max_output_tokens, response_format):
//   https://aistudio.google.com/api-reference/interactions-api/create-interaction.md
// - Recurso Interaction (status: completed | incomplete | failed ..., steps[].content[].text):
//   https://aistudio.google.com/api-reference/interactions-api.md
// - Modelos (estables): https://aistudio.google.com/docs/models.md
// - Precios (plan gratuito): https://aistudio.google.com/docs/pricing.md
// - Errores HTTP: https://aistudio.google.com/docs/api-errors.md
// - Términos / uso de datos: https://aistudio.google.com/docs/terms.md
// Se usa `POST /v1beta/interactions` (las páginas de `generateContent` figuran como "legacy").
// NO verificado en la doc: cómo se informa de un bloqueo de seguridad (se trata como respuesta
// completada sin texto → "refusal"; `failed` → api_error) ni los límites exactos del plan gratuito.
import "server-only";
import { z, type ZodType } from "zod";
import { LlmError, type LlmProvider, type LlmResult } from "./types";

export const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
export const GEMINI_API_REVISION = "2026-05-20";
/** Modelo Flash estable con plan gratuito según la doc. Alternativa más ligera: gemini-3.5-flash-lite. */
export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";

// --- JSON Schema compatible ---------------------------------------------------------------

const FORMATOS_OK = new Set(["date-time", "date", "time"]);
// Palabras clave admitidas según la doc de salida estructurada (el resto se elimina).
const CLAVES_OK = new Set([
  "type",
  "title",
  "description",
  "properties",
  "required",
  "additionalProperties",
  "enum",
  "format",
  "minimum",
  "maximum",
  "items",
  "prefixItems",
  "minItems",
  "maxItems",
  "$ref",
  "$defs",
]);

type Json = Record<string, unknown>;
const esObjeto = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Deja solo el subconjunto de JSON Schema que admite Gemini (anyOf con null → type [t, "null"]). */
export function sanitizeSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitizeSchema);
  if (!esObjeto(node)) return node;
  let n: Json = { ...node };
  if (Array.isArray(n.anyOf)) {
    const sinNull = n.anyOf.filter((x) => !(esObjeto(x) && x.type === "null"));
    if (sinNull.length === 1 && esObjeto(sinNull[0]) && sinNull.length < n.anyOf.length) {
      const resto = { ...n };
      delete resto.anyOf;
      n = { ...(sinNull[0] as Json), ...resto };
      const t = n.type;
      n.type = Array.isArray(t) ? [...t, "null"] : [t ?? "string", "null"];
    }
  }
  if ("const" in n) {
    n.enum = [n.const];
    delete n.const;
  }
  if (typeof n.format === "string" && !FORMATOS_OK.has(n.format)) delete n.format;
  const out: Json = {};
  for (const [k, v] of Object.entries(n)) {
    if (!CLAVES_OK.has(k)) continue;
    if ((k === "properties" || k === "$defs") && esObjeto(v)) {
      out[k] = Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, sanitizeSchema(pv)]));
    } else if (k === "enum" || k === "required" || k === "type") {
      out[k] = v;
    } else {
      out[k] = sanitizeSchema(v);
    }
  }
  return out;
}

export function toGeminiSchema(schema: ZodType): unknown {
  return sanitizeSchema(z.toJSONSchema(schema, { io: "output", target: "draft-2020-12" }));
}

// --- Errores ------------------------------------------------------------------------------

export function mapGeminiStatus(status: number): LlmError {
  const detail = `HTTP ${status}`;
  if (status === 401 || status === 403) return new LlmError("api_auth", detail);
  if (status === 429) return new LlmError("api_rate_limited", detail);
  if (status === 503) return new LlmError("overloaded", detail);
  if (status === 408 || status === 504) return new LlmError("timeout", detail);
  if (status >= 500) return new LlmError("api_unavailable", detail);
  return new LlmError("api_error", detail);
}

// --- Respuesta ----------------------------------------------------------------------------

export type GeminiInteraction = {
  status?: string;
  model?: string;
  output_text?: string;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
};

function textoDe(r: GeminiInteraction): string {
  const partes: string[] = [];
  for (const step of r.steps ?? []) {
    if (step.type !== "model_output") continue;
    for (const c of step.content ?? []) if (c.type === "text" && c.text) partes.push(c.text);
  }
  if (partes.length > 0) return partes.join("");
  return typeof r.output_text === "string" ? r.output_text : "";
}

export function parseGeminiResponse(r: GeminiInteraction, modeloPedido: string): LlmResult {
  const modelo = r.model || modeloPedido;
  if (r.status === "failed" || r.status === "cancelled") throw new LlmError("api_error", r.status);
  const text = textoDe(r);
  if (r.status === "incomplete") return { data: text, modelo, stop: "max_tokens" };
  if (!text.trim()) return { data: "", modelo, stop: "refusal" };
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    // Texto crudo: lo rechaza la validación del llamador.
  }
  return { data, modelo, stop: "ok" };
}

// --- Proveedor ----------------------------------------------------------------------------

export type GeminiOptions = {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function createGeminiProvider(
  apiKey: string,
  model: string = GEMINI_DEFAULT_MODEL,
  opts: GeminiOptions = {},
): LlmProvider {
  const doFetch = opts.fetch ?? fetch;
  const sleep = opts.sleep ?? esperar;

  async function una(body: string, timeoutMs: number): Promise<GeminiInteraction> {
    let res: Response;
    try {
      res = await doFetch(GEMINI_ENDPOINT, {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
          "Api-Revision": GEMINI_API_REVISION,
        },
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      if (name === "TimeoutError" || name === "AbortError") throw new LlmError("timeout");
      throw new LlmError("api_unavailable");
    }
    if (!res.ok) throw mapGeminiStatus(res.status);
    try {
      return (await res.json()) as GeminiInteraction;
    } catch {
      throw new LlmError("api_error", "respuesta no JSON");
    }
  }

  return {
    id: "gemini",
    model,
    async generateJson(req) {
      const body = JSON.stringify({
        model,
        input: req.user,
        system_instruction: req.system,
        generation_config: { max_output_tokens: req.maxOutputTokens },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: toGeminiSchema(req.schema),
        },
      });
      const reintentos = req.maxRetries ?? 1;
      for (let intento = 0; ; intento++) {
        try {
          return parseGeminiResponse(await una(body, req.timeoutMs), model);
        } catch (e) {
          // Solo se reintenta la saturación (503) y los fallos de conexión; el 429 no.
          const reintentable =
            e instanceof LlmError && (e.code === "overloaded" || e.code === "api_unavailable");
          if (!reintentable || intento >= reintentos) throw e;
          await sleep(1000);
        }
      }
    },
  };
}
