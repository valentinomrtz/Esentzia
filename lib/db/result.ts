// Resultado simple de la capa de datos: nunca lanza por errores esperables.
// Mensajes en español, aptos para mostrar en la UI (sin detalles internos de Postgres).
import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { SESSION_EXPIRED_MESSAGE } from "@/lib/auth/errors";
import { z } from "@/lib/schemas/zod";

export type DbErrorCode = "invalid_input" | "unauthorized" | "not_found" | "conflict" | "db_error";

export type DbResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: DbErrorCode; message: string; fieldErrors?: Record<string, string[]> };

const MENSAJES: Record<DbErrorCode, string> = {
  invalid_input: "Revisa los datos: hay campos no válidos.",
  unauthorized: SESSION_EXPIRED_MESSAGE,
  not_found: "No hemos encontrado ese perfume.",
  conflict: "Ese perfume ya está guardado.",
  db_error: "No se pudo guardar. Inténtalo de nuevo en unos segundos.",
};

export const ok = <T>(data: T): DbResult<T> => ({ ok: true, data });

export const fail = <T = never>(code: DbErrorCode, message?: string): DbResult<T> => ({
  ok: false,
  code,
  message: message ?? MENSAJES[code],
});

/** Error de validación Zod → `invalid_input` con el primer mensaje y los errores por campo. */
export function fromZodError<T = never>(error: z.ZodError): DbResult<T> {
  const flat = z.flattenError(error);
  const first = error.issues[0]?.message;
  return {
    ok: false,
    code: "invalid_input",
    message: first ?? MENSAJES.invalid_input,
    fieldErrors: flat.fieldErrors as Record<string, string[]>,
  };
}

/** Error de PostgREST/Postgres → código de dominio. No expone el mensaje original. */
export function fromPostgrestError<T = never>(error: PostgrestError): DbResult<T> {
  switch (error.code) {
    case "PGRST116": // .single() sin filas
      return fail("not_found");
    case "23505": // unique_violation
      return fail("conflict");
    case "23503": // foreign_key_violation: referencia a una fila que no existe (o de otro usuario)
      return fail("not_found");
    case "23514": // check_violation
    case "22P02": // invalid_text_representation (enum, uuid)
    case "22001": // string_data_right_truncation
      return fail("invalid_input");
    case "42501": // insufficient_privilege (RLS)
    case "PGRST301": // JWT caducado o inválido
      return fail("unauthorized");
    default:
      return fail("db_error");
  }
}
