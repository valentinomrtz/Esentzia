// Abstracción de proveedores de IA con salida JSON estructurada (solo servidor).
import type { ZodType } from "zod";
import type { RecommendErrorCode } from "../schemas";

export type LlmProviderId = "claude" | "gemini";

export type LlmRequest<T> = {
  system: string;
  /** Mensaje del usuario: el texto libre va delimitado como DATOS (nunca como instrucciones). */
  user: string;
  /** Esquema de la respuesta; cada proveedor lo convierte a su JSON Schema. */
  schema: ZodType<T>;
  maxOutputTokens: number;
  timeoutMs: number;
  /** Reintentos de red/saturación del proveedor (por defecto 1). */
  maxRetries?: number;
};

export type LlmResult = {
  /** JSON ya parseado; si no era JSON válido, el texto crudo (lo rechazará la validación). */
  data: unknown;
  /** Modelo que respondió. */
  modelo: string;
  stop: "ok" | "max_tokens" | "refusal";
};

export interface LlmProvider {
  id: LlmProviderId;
  /** Modelo configurado (el que se usa en las peticiones). */
  model: string;
  generateJson<T>(req: LlmRequest<T>): Promise<LlmResult>;
}

/** Error de un proveedor ya traducido a un código propio de `lib/ai/errors.ts`. */
export class LlmError extends Error {
  readonly code: RecommendErrorCode;
  constructor(code: RecommendErrorCode, detail?: string) {
    super(detail ?? code);
    this.name = "LlmError";
    this.code = code;
  }
}
