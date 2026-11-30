// Puente: un `LlmProvider` visto como el `ClaudeCaller` que usan el recomendador y los huecos.
import type { ZodType } from "zod";
import type { ClaudeCaller } from "../client";
import type { LlmProvider } from "./types";

export function callerFromProvider<T>(
  provider: LlmProvider,
  opts: { schema: ZodType<T>; maxOutputTokens: number; timeoutMs: number },
): ClaudeCaller {
  return async ({ system, user, maxRetries }) => {
    const r = await provider.generateJson({ system, user, maxRetries, ...opts });
    return {
      text: typeof r.data === "string" ? r.data : JSON.stringify(r.data),
      stopReason: r.stop === "ok" ? "end_turn" : r.stop,
      model: r.modelo,
    };
  };
}
