// Cliente de la capa de datos. Las funciones de lib/db/core/* reciben un `DbClient`
// (inyección: los tests de integración pasan un cliente autenticado con usuario temporal);
// los wrappers de lib/db/*.ts crean el cliente de servidor con la sesión en cookies.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAllowedUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/types/database";
import { fail, type DbResult } from "./result";

export type DbClient = SupabaseClient<Database>;

/**
 * Ejecuta `fn` con el cliente de servidor (RLS con la sesión del usuario), tras comprobar
 * sesión + allowlist (defensa en profundidad: RLS ya aísla por `auth.uid()`).
 *
 * Es EL guard de allowlist de toda la capa de datos: cada wrapper de lib/db/*.ts pasa por aquí,
 * así que ninguna función exportada por `@/lib/db` toca la base de datos para un usuario sin
 * sesión o con un correo fuera de ALLOWED_EMAILS (devuelve `unauthorized`). Las Server Actions
 * pueden comprobar `getAllowedUser()` antes (para cortar pronto), pero no dependen de ello;
 * `getAllowedUser` está envuelto en `cache()`, así que la doble comprobación no repite la
 * llamada a Auth. Las funciones de lib/db/core/* NO comprueban nada: nunca se exportan al
 * cliente ni se llaman sin un cliente ya autenticado.
 * Lee cookies: quien lo llame es dinámico (con Cache Components, dentro de Suspense).
 */
export async function withDb<T>(fn: (db: DbClient) => Promise<DbResult<T>>): Promise<DbResult<T>> {
  const user = await getAllowedUser();
  if (!user) return fail("unauthorized");
  const db = await createClient();
  return fn(db);
}
