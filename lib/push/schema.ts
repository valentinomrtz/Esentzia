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

/**
 * Forma literal exigida al endpoint, equivalente al CHECK `push_subscription_endpoint_host`
 * (migración 20261202000003): https, host = uno de PUSH_HOSTS o un subdominio suyo, sin puerto
 * ni credenciales, y ruta sin espacios, caracteres de control ni barras invertidas (así ningún
 * parser de URL puede interpretar otro host distinto del que se ha validado).
 */
export const PUSH_ENDPOINT_REGEX = new RegExp(
  String.raw`^https://([a-z0-9-]+\.)*(` +
    PUSH_HOSTS.map((h) => h.replaceAll(".", String.raw`\.`)).join("|") +
    String.raw`)([/?#][^\s\x00-\x1f\x7f-\x9f\\]*)?$`,
  "i",
);

/**
 * true si `v` es un endpoint de un servicio de push permitido. La usan el esquema Zod (entrada)
 * y `sendPush` (salida: se revalida antes de cada envío por si la fila se escribió por otra vía).
 */
export function isAllowedPushEndpoint(v: unknown): v is string {
  if (typeof v !== "string" || v.length > PUSH_LIMITS.endpointMax) return false;
  if (!PUSH_ENDPOINT_REGEX.test(v)) return false;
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
    .refine(isAllowedPushEndpoint, "El endpoint no es un servicio de push conocido"),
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
