// Comprobación de sesión + allowlist para Server Components / Server Actions.
// Defensa en profundidad: el proxy solo mira si hay sesión; esto verifica además el correo.
import "server-only";
import { io } from "next/cache";
import { cache } from "react";
import { isEmailAllowed } from "@/lib/env.server";
import { createClient } from "@/lib/supabase/server";

/**
 * Devuelve el usuario autenticado y autorizado, o null. Consulta al servidor de Auth.
 *
 * - `await io()`: con Cache Components + `partialPrefetching`, el shell se prerenderiza con
 *   cookies y `auth.getUser()` lee `Date.now()` (caducidad del JWT). `io()` suspende el
 *   prerender aquí, así esa lectura queda fuera del shell (sin el aviso "unstable value
 *   Date.now() while prerendering"). En una petición real o en Server Actions resuelve al
 *   instante.
 * - `cache()` de React: deduplica la llamada a Auth dentro de una misma petición (layout,
 *   página y `withDb` de lib/db comparten resultado).
 */
export const getAllowedUser = cache(async () => {
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email || !isEmailAllowed(data.user.email)) return null;
  return data.user;
});
