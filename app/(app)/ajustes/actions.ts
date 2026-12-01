"use server";
// Server Actions del recordatorio semanal. Cada acción: sesión + allowlist → validación Zod →
// Supabase con la sesión del usuario (RLS). Al cliente solo llegan mensajes en español.

import { SESSION_EXPIRED_MESSAGE } from "@/lib/auth/errors";
import { getAllowedUser } from "@/lib/auth/session";
import { getPushEnv } from "@/lib/env.server";
import { esAjustes as t } from "@/lib/i18n/ajustes";
import { createRateLimiter } from "@/lib/providers/rate-limit";
import { pushEndpointSchema, pushSubscriptionSchema } from "@/lib/push/schema";
import { sendPush } from "@/lib/push/send";
import { createClient } from "@/lib/supabase/server";

export type PushActionResult = { ok: true } | { ok: false; message: string };

// Evita convertir el botón de prueba en un bucle de envíos (por instancia, como el resto).
const pruebas = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

/** Guarda (o renueva) la suscripción de este navegador: `PushSubscription.toJSON()`. */
export async function guardarSuscripcion(input: unknown): Promise<PushActionResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, message: SESSION_EXPIRED_MESSAGE };
  if (!getPushEnv()) return { ok: false, message: t.noConfigurado };

  const parsed = pushSubscriptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: t.suscripcionNoValida };
  const { endpoint, keys } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("push_subscription").upsert(
    {
      user_id: user.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      failed_count: 0,
    },
    { onConflict: "endpoint" },
  );
  return error ? { ok: false, message: t.errorGuardar } : { ok: true };
}

/** Borra la suscripción de este navegador (solo la propia: RLS). */
export async function borrarSuscripcion(endpoint: unknown): Promise<PushActionResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, message: SESSION_EXPIRED_MESSAGE };

  const parsed = pushEndpointSchema.safeParse(endpoint);
  if (!parsed.success) return { ok: false, message: t.errorBorrar };

  const supabase = await createClient();
  const { error } = await supabase
    .from("push_subscription")
    .delete()
    .eq("user_id", user.id)
    .eq("endpoint", parsed.data);
  return error ? { ok: false, message: t.errorBorrar } : { ok: true };
}

/** Envía una notificación de prueba a la suscripción guardada de este navegador. */
export async function enviarPrueba(endpoint: unknown): Promise<PushActionResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, message: SESSION_EXPIRED_MESSAGE };
  const vapid = getPushEnv();
  if (!vapid) return { ok: false, message: t.noConfigurado };

  const parsed = pushEndpointSchema.safeParse(endpoint);
  if (!parsed.success) return { ok: false, message: t.sinSuscripcion };
  if (!pruebas.take(user.id)) return { ok: false, message: t.demasiadasPruebas };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("push_subscription")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", user.id)
    .eq("endpoint", parsed.data)
    .maybeSingle();
  if (error) return { ok: false, message: t.errorPrueba };
  if (!data) return { ok: false, message: t.sinSuscripcion };

  const resultado = await sendPush(
    data,
    { title: t.pruebaTitulo, body: t.pruebaCuerpo, url: "/ajustes", tag: "esentzia-prueba" },
    vapid,
  );
  if (resultado === "gone") {
    await supabase.from("push_subscription").delete().eq("id", data.id);
    return { ok: false, message: t.sinSuscripcion };
  }
  return resultado === "ok" ? { ok: true } : { ok: false, message: t.errorPrueba };
}
