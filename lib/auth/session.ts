// Comprobación de sesión + allowlist para Server Components / Server Actions.
// Defensa en profundidad: el proxy solo mira si hay sesión; esto verifica además el correo.
import "server-only";
import { isEmailAllowed } from "@/lib/env.server";
import { createClient } from "@/lib/supabase/server";

/** Devuelve el usuario autenticado y autorizado, o null. Consulta al servidor de Auth. */
export async function getAllowedUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email || !isEmailAllowed(data.user.email)) return null;
  return data.user;
}
