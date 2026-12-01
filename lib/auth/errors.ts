// Códigos de error de autenticación. Nunca se exponen mensajes crudos de Supabase:
// la UI (T5) traduce estos códigos con `lib/i18n/es.ts`.
import { z } from "@/lib/schemas/zod";

/** Errores que puede devolver la acción `sendMagicLink`. */
export const SEND_LINK_ERROR_CODES = [
  "invalid_email",
  "not_allowed",
  "rate_limited",
  "unknown",
] as const;
export type SendLinkErrorCode = (typeof SEND_LINK_ERROR_CODES)[number];

/** Valores posibles de `/login?error=<code>` (los pone `/auth/callback`). */
export const LOGIN_ERROR_CODES = ["not_allowed", "link_invalid"] as const;
export type LoginErrorCode = (typeof LOGIN_ERROR_CODES)[number];

const loginErrorSchema = z.enum(LOGIN_ERROR_CODES);

/** Interpreta `searchParams.error` de /login; devuelve null si no es un código conocido. */
export function parseLoginError(raw: unknown): LoginErrorCode | null {
  const parsed = loginErrorSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

const RATE_LIMIT_CODES = new Set(["over_email_send_rate_limit", "over_request_rate_limit"]);

/** Traduce un error de Supabase Auth (forma mínima) a un código propio. */
export function mapAuthError(
  error: { status?: number; code?: string } | null | undefined,
): Extract<SendLinkErrorCode, "rate_limited" | "unknown"> {
  if (error && (error.status === 429 || (error.code && RATE_LIMIT_CODES.has(error.code)))) {
    return "rate_limited";
  }
  return "unknown";
}

/** Mensaje único de "sesión caducada / sin permiso" para Server Actions y lib/db. */
export const SESSION_EXPIRED_MESSAGE =
  "Tu sesión ha caducado o no tienes permiso. Vuelve a iniciar sesión.";
