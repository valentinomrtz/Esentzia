// Cliente de Supabase para Server Components, Server Actions y Route Handlers.
// Usa la clave anónima + la sesión del usuario en cookies (respeta RLS).
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/lib/types/database";

/** Crea un cliente nuevo por petición. Nunca compartir entre peticiones. */
export async function createClient() {
  const cookieStore = await cookies();
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Llamado desde un Server Component (no puede escribir cookies).
          // Es seguro ignorarlo: `proxy.ts` refresca la sesión en cada petición.
        }
      },
    },
  });
}
