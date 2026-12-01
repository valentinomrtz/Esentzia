// Token del enlace público de la lista de deseos (B3). Sin `server-only`: lo importa también
// `proxy.ts`, que no se compila con la condición react-server. Solo usa node:crypto, así que
// nunca puede ejecutarse en el navegador (el token se genera SIEMPRE en la BD: ver
// rotate_wishlist_share en la migración 20261202000003).
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

/** 32 bytes = 256 bits de entropía. */
export const SHARE_TOKEN_BYTES = 32;
/** base64url sin relleno de 32 bytes: 43 caracteres. Igual que el CHECK de la migración. */
export const SHARE_TOKEN_REGEX = /^[A-Za-z0-9_-]{43}$/;

export const shareTokenSchema = z.string().regex(SHARE_TOKEN_REGEX);

/** Clave opaca de una imagen dentro de un enlace: 22 caracteres base64url (132 bits). */
export const SHARE_IMAGE_KEY_REGEX = /^[A-Za-z0-9_-]{22}$/;
export const shareImageKeySchema = z.string().regex(SHARE_IMAGE_KEY_REGEX);

/**
 * Token con el mismo formato que el de la BD. En producción los tokens los genera SOLO
 * `rotate_wishlist_share()` en Postgres; esto queda para pruebas y utilidades de servidor.
 */
export function generateShareToken(): string {
  return randomBytes(SHARE_TOKEN_BYTES).toString("base64url");
}

/**
 * Identificador opaco de la imagen de un deseo en la página pública. Deriva del token y de la
 * ruta en Storage, así la URL pública no expone la ruta (que contiene el user_id y el id de la
 * ficha) y deja de servir en cuanto el token cambia.
 */
export function shareImageKey(token: string, storagePath: string): string {
  return createHash("sha256")
    .update(`${token}\u0000${storagePath}`)
    .digest("base64url")
    .slice(0, 22);
}

/** Ruta relativa de la página pública. */
export const sharePath = (token: string) => `/compartido/${token}`;
