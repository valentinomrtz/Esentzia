// Callback del magic link. Soporta PKCE (`?code=`) y plantilla con `?token_hash=&type=`.
import type { EmailOtpType, User } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "@/lib/schemas/zod";
import { isEmailAllowed } from "@/lib/env.server";
import { safeNextPath } from "@/lib/auth/redirect";
import type { LoginErrorCode } from "@/lib/auth/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Ventana en la que consideramos "recién creado" a un usuario no autorizado. */
const JUST_CREATED_MS = 10 * 60 * 1000;

const otpTypeSchema = z.enum([
  "magiclink",
  "signup",
  "email",
  "invite",
  "recovery",
  "email_change",
]);

const paramsSchema = z.object({
  code: z.string().min(1).max(1024).optional(),
  token_hash: z.string().min(1).max(1024).optional(),
  type: otpTypeSchema.optional(),
  // Nunca invalida el enlace: `safeNextPath` decide (longitud incluida).
  next: z.string().optional().catch(undefined),
});

function loginWithError(request: NextRequest, code: LoginErrorCode) {
  const url = new URL("/login", request.nextUrl.origin);
  url.searchParams.set("error", code);
  return NextResponse.redirect(url);
}

/** Solo metadatos (status/code) en el log del servidor; nunca tokens ni mensajes crudos. */
function logAuthError(op: string, error: { status?: number; code?: string }) {
  console.error(`[auth] ${op} falló`, { status: error.status, code: error.code });
}

function wasJustCreated(user: User): boolean {
  const created = Date.parse(user.created_at);
  return Number.isFinite(created) && Date.now() - created < JUST_CREATED_MS;
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const parsed = paramsSchema.safeParse({
    code: sp.get("code") ?? undefined,
    token_hash: sp.get("token_hash") ?? undefined,
    type: sp.get("type") ?? undefined,
    next: sp.get("next") ?? undefined,
  });
  if (!parsed.success) return loginWithError(request, "link_invalid");

  const { code, token_hash, type } = parsed.data;
  const supabase = await createClient();

  let user: User | null = null;
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) logAuthError("exchangeCodeForSession", error);
    else user = data.user;
  } else if (token_hash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash,
      type: type satisfies EmailOtpType,
    });
    if (error) logAuthError("verifyOtp", error);
    else user = data.user;
  }
  if (!user) return loginWithError(request, "link_invalid");

  if (!user.email || !isEmailAllowed(user.email)) {
    await supabase.auth.signOut({ scope: "local" });
    // Solo se borra si la cuenta acaba de crearse: así un error de configuración en
    // ALLOWED_EMAILS nunca puede borrar la cuenta (ni los datos) del propietario.
    if (wasJustCreated(user)) {
      try {
        const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
        if (error)
          console.error("[auth] no se pudo borrar el usuario no autorizado", { code: error.code });
      } catch {
        console.error("[auth] no se pudo borrar el usuario no autorizado");
      }
    }
    return loginWithError(request, "not_allowed");
  }

  const next = safeNextPath(parsed.data.next);
  return NextResponse.redirect(new URL(next, request.nextUrl.origin));
}
