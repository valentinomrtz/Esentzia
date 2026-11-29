// Cliente de Supabase para Client Components. Solo claves públicas (anon + URL).
import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/lib/types/database";

export function createClient() {
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  // createBrowserClient ya devuelve un singleton en el navegador.
  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
}
