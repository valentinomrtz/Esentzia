"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isEmailAllowed } from "@/lib/env.server";
import { createClient } from "@/lib/supabase/server";
import { mapAuthError } from "./errors";
import { sendMagicLinkSchema } from "./input";
import { resolveOrigin } from "./origin";
import { safeNextPath } from "./redirect";
import type { SendMagicLinkState } from "./state";

export type { SendMagicLinkState } from "./state";

/**
 * Envía un magic link si el correo está en ALLOWED_EMAILS.
 * Uso: `useActionState(sendMagicLink, initialSendMagicLinkState)` con campos `email` y `next`.
 */
export async function sendMagicLink(
  _prevState: SendMagicLinkState,
  formData: FormData,
): Promise<SendMagicLinkState> {
  const parsed = sendMagicLinkSchema.safeParse({
    email: formData.get("email"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) return { status: "error", code: "invalid_email" };

  const { email } = parsed.data;
  // Allowlist ANTES de tocar Supabase: a un correo no autorizado no se le envía nada.
  if (!isEmailAllowed(email)) return { status: "error", code: "not_allowed" };

  const origin = resolveOrigin(await headers(), process.env.NEXT_PUBLIC_SITE_URL);
  if (!origin) return { status: "error", code: "unknown" };

  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("next", safeNextPath(parsed.data.next));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: callback.toString(), shouldCreateUser: true },
  });

  if (error) {
    // Solo metadatos en el log del servidor; al cliente, un código.
    console.error("[auth] signInWithOtp falló", { status: error.status, code: error.code });
    return { status: "error", code: mapAuthError(error) };
  }
  return { status: "sent" };
}

/** Cierra la sesión y vuelve a /login. */
export async function signOut(): Promise<never> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
