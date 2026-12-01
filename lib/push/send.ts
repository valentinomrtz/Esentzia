// Envío de una notificación Web Push con `web-push` (cifrado aes128gcm + firma VAPID).
// Solo servidor: usa la clave privada VAPID.
import "server-only";
import { sendNotification, WebPushError } from "web-push";
import type { PushEnv } from "@/lib/env.server";
import { isAllowedPushEndpoint } from "./schema";
import type { PushPayload } from "./semana";

export type StoredSubscription = { endpoint: string; p256dh: string; auth: string };

/** ok: entregada al servicio de push. gone: 404/410, la suscripción ya no existe. error: otro fallo. */
export type SendOutcome = "ok" | "gone" | "error";

/** Un día: si el dispositivo no se conecta antes, el recordatorio ya no tiene sentido. */
const TTL_SEGUNDOS = 24 * 60 * 60;
const TIMEOUT_MS = 10_000;

export async function sendPush(
  sub: StoredSubscription,
  payload: PushPayload,
  vapid: PushEnv,
): Promise<SendOutcome> {
  // Defensa anti-SSRF en la salida: el endpoint se validó al guardarlo, pero se vuelve a
  // comprobar antes de hacer el POST por si la fila llegó por otra vía. Si no es un servicio
  // de push permitido no se envía nada y se trata como «gone» (el llamante la borra).
  if (!isAllowedPushEndpoint(sub.endpoint)) return "gone";
  try {
    await sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      {
        // Claves por llamada (sin `setVapidDetails` global).
        vapidDetails: {
          subject: vapid.vapidSubject,
          publicKey: vapid.vapidPublicKey,
          privateKey: vapid.vapidPrivateKey,
        },
        TTL: TTL_SEGUNDOS,
        urgency: "normal",
        timeout: TIMEOUT_MS,
      },
    );
    return "ok";
  } catch (e) {
    const status = e instanceof WebPushError ? e.statusCode : undefined;
    return status === 404 || status === 410 ? "gone" : "error";
  }
}
