// Cliente con service role: SALTA RLS. Solo servidor y solo para tareas administrativas
// puntuales (p. ej. borrar un usuario no autorizado). Nunca para datos de la app.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import type { Database } from "@/lib/types/database";

export function createAdminClient() {
  return createClient<Database>(getPublicEnv().supabaseUrl, serverEnv.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
