// Contrato de la suscripción Web Push que envía el navegador (`PushSubscription.toJSON()`).
// Puro (sin servidor): lo usan la Server Action y los tests.
import { z } from "@/lib/schemas/zod";

/** Límites de las claves en base64url (p256dh: 65 bytes ≈ 87 caracteres; auth: 16 ≈ 22). */
export const PUSH_LIMITS = {
  endpointMax: 2048,
  p256dhMin: 80,
  p256dhMax: 100,
  authMin: 16,
  authMax: 32,
} as const;

/**
 * Servicios de push de los navegadores principales (Chrome/Edge/Opera/Samsung → FCM o WNS,
 * Firefox → Mozilla, Safari → Apple). El servidor hace POST a `endpoint`: limitarlo a estos
 * dominios evita que una suscripción manipulada lo use contra hosts internos (SSRF).
 */
export const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "notify.windows.com",
  "push.apple.com",
] as const;

export function isPushHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return PUSH_HOSTS.some((base) => h === base || h.endsWith(`.${base}`));
}

const base64url = (min: number, max: number, campo: string) =>
  z
    .string({ error: `Falta ${campo}` })
    .min(min, `${campo} no es válida`)
    .max(max, `${campo} no es válida`)
    .regex(/^[A-Za-z0-9_-]+={0,2}$/, `${campo} no es válida`);

export const pushSubscriptionSchema = z.object({
  endpoint: z
    .string({ error: "Falta el endpoint" })
    .max(PUSH_LIMITS.endpointMax, "El endpoint es demasiado largo")
    .refine((v) => {
      try {
        const u = new URL(v);
        return (
          u.protocol === "https:" &&
          u.username === "" &&
          u.password === "" &&
          u.port === "" &&
          isPushHost(u.hostname)
        );
      } catch {
        return false;
      }
    }, "El endpoint no es un servicio de push conocido"),
  // El navegador puede incluirlo; no se guarda.
  expirationTime: z.number().nullish(),
  keys: z.object({
    p256dh: base64url(PUSH_LIMITS.p256dhMin, PUSH_LIMITS.p256dhMax, "La clave p256dh"),
    auth: base64url(PUSH_LIMITS.authMin, PUSH_LIMITS.authMax, "La clave auth"),
  }),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

/** Para borrar: solo el endpoint (misma validación). */
export const pushEndpointSchema = pushSubscriptionSchema.shape.endpoint;
