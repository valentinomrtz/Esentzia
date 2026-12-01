// Autorización del cron: Vercel Cron envía `Authorization: Bearer <CRON_SECRET>`.
import { createHash, timingSafeEqual } from "node:crypto";

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest();

/**
 * true solo si hay secreto configurado y la cabecera es exactamente `Bearer <secreto>`.
 * Compara en tiempo constante: se comparan los SHA-256 (misma longitud siempre), así ni el
 * contenido ni la longitud del secreto se filtran por el tiempo de respuesta.
 */
export function isCronAuthorized(
  authorization: string | null | undefined,
  secret: string | null | undefined,
): boolean {
  if (!secret || typeof authorization !== "string") return false;
  return timingSafeEqual(sha256(authorization), sha256(`Bearer ${secret}`));
}
