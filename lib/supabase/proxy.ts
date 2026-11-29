// Refresco de sesión para `proxy.ts` (patrón oficial de @supabase/ssr para Next.js).
// No importar `server-only` aquí: el proxy no se compila con la condición react-server.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/lib/types/database";

export type SessionResult = {
  /** Respuesta "continuar" con las cookies de sesión refrescadas. */
  response: NextResponse;
  /** true si hay un JWT válido (verificado por `getClaims`). */
  isAuthenticated: boolean;
  /** Copia cookies y cabeceras de caché de la sesión a otra respuesta (p. ej. un redirect). */
  applyTo: (target: NextResponse) => NextResponse;
};

export async function updateSession(request: NextRequest): Promise<SessionResult> {
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  let response = NextResponse.next({ request });
  const extraHeaders: Record<string, string> = {};

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        Object.assign(extraHeaders, headers);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // IMPORTANTE: no ejecutar código entre createServerClient y getClaims().
  // getClaims() verifica la firma del JWT (y refresca la sesión si caducó).
  const { data, error } = await supabase.auth.getClaims();
  const isAuthenticated = !error && Boolean(data?.claims?.sub);

  const applyTo = (target: NextResponse) => {
    for (const cookie of response.cookies.getAll()) target.cookies.set(cookie);
    for (const [key, value] of Object.entries(extraHeaders)) target.headers.set(key, value);
    return target;
  };

  return { response, isAuthenticated, applyTo };
}
