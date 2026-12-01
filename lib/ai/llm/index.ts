// Selección del proveedor de IA según `AI_PROVIDER` y las claves presentes (solo servidor).
// null = sin IA: se usan las reglas.
import "server-only";
import { serverEnv } from "@/lib/env.server";
import { DEFAULT_MODEL } from "../client";
import { createClaudeProvider } from "./claude";
import { createGeminiProvider, GEMINI_DEFAULT_MODEL } from "./gemini";
import type { LlmProvider } from "./types";

export type LlmEnv = {
  aiProvider?: "reglas" | "gemini" | "claude";
  anthropicApiKey?: string;
  anthropicModel?: string;
  geminiApiKey?: string;
  geminiModel?: string;
};

/**
 * - `reglas` → null; `gemini` sin GEMINI_API_KEY o `claude` sin ANTHROPIC_API_KEY → null.
 * - Sin `AI_PROVIDER` (compatibilidad): Claude si hay ANTHROPIC_API_KEY; si no, null.
 */
export function getLlmProvider(env?: LlmEnv): LlmProvider | null {
  const e: LlmEnv = env ?? {
    aiProvider: serverEnv.aiProvider,
    anthropicApiKey: serverEnv.anthropicApiKey,
    anthropicModel: serverEnv.anthropicModel,
    geminiApiKey: serverEnv.geminiApiKey,
    geminiModel: serverEnv.geminiModel,
  };
  const quiere = e.aiProvider ?? (e.anthropicApiKey ? "claude" : "reglas");
  if (quiere === "gemini" && e.geminiApiKey) {
    return createGeminiProvider(e.geminiApiKey, e.geminiModel ?? GEMINI_DEFAULT_MODEL);
  }
  if (quiere === "claude" && e.anthropicApiKey) {
    return createClaudeProvider(e.anthropicApiKey, e.anthropicModel ?? DEFAULT_MODEL);
  }
  return null;
}
