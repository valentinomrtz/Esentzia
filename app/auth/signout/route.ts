// Cierra la sesión y vuelve a /login. Route handler (no Server Component) porque
// necesita escribir cookies. Lo usa el layout de (app) cuando hay sesión pero el correo
// no está en ALLOWED_EMAILS: `/auth/signout?reason=not_allowed` (evita el bucle
// /login → / → /login, ya que el proxy manda a "/" a quien tiene sesión).
import { NextResponse, type NextRequest } from "next/server";
import { signOutReasonSchema } from "@/lib/auth/input";
import { createClient } from "@/lib/supabase/server";

async function handle(request: NextRequest) {
  const reason = signOutReasonSchema.parse(request.nextUrl.searchParams.get("reason") ?? undefined);

  const supabase = await createClient();
  // scope "local": borra primero la sesión de este dispositivo (cookies) y luego revoca el
  // refresh token; así el cierre no depende de la red y no puede dejar cookies vivas.
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("[auth] signOut falló", { status: error.status, code: error.code });

  const url = new URL("/login", request.nextUrl.origin);
  if (reason) url.searchParams.set("error", reason);
  // 303: tras un POST, el navegador sigue la redirección con GET.
  return NextResponse.redirect(url, 303);
}

export const GET = handle;
export const POST = handle;
