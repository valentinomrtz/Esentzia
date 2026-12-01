// Datos de la página pública /compartido/[token] (B3). Solo servidor. Ver share-public.ts.
import "server-only";
import {
  createShareLookupClient,
  findActiveShareOwner,
  listPublicImagePaths,
  listPublicWishRows,
  toPublicWish,
  type PublicWish,
} from "./share-public";
import { shareImageKey, shareImageKeySchema } from "./share-token";

/** Bucket de imágenes (mismo valor que `IMAGE_BUCKET` de lib/images/storage; sin importarlo aquí). */
const IMAGE_BUCKET_NAME = "fragrance-images";

export type SharedWishlistResult =
  { status: "ok"; items: PublicWish[] } | { status: "not_found" } | { status: "error" };

/** Deseos públicos del enlace; `not_found` si el token no es válido, no existe o está revocado. */
export async function getSharedWishlist(token: unknown): Promise<SharedWishlistResult> {
  const db = createShareLookupClient();
  const owner = await findActiveShareOwner(db, token);
  if (!owner.ok) return { status: "error" };
  if (!owner.userId) return { status: "not_found" };
  const rows = await listPublicWishRows(db, owner.userId);
  if (!rows) return { status: "error" };
  const t = token as string; // validado por findActiveShareOwner
  return { status: "ok", items: rows.map((r) => toPublicWish(t, r)) };
}

/**
 * Bytes de la miniatura identificada por `key` dentro del enlace; `null` = 404 genérico.
 * La clave es un hash (token + ruta) que no se puede buscar en la BD, así que se leen solo las
 * rutas de miniatura no nulas (una columna, ≤ PUBLIC_WISH_LIMIT filas) y se comparan en memoria
 * (un SHA-256 por ruta, con salida en cuanto coincide). El límite por IP de proxy.ts acota el
 * número de peticiones.
 */
export async function getSharedImage(
  token: unknown,
  key: unknown,
): Promise<{ body: Blob; contentType: string } | null> {
  const k = shareImageKeySchema.safeParse(key);
  if (!k.success) return null;
  const db = createShareLookupClient();
  const owner = await findActiveShareOwner(db, token);
  if (!owner.ok || !owner.userId) return null;
  const paths = await listPublicImagePaths(db, owner.userId);
  const path = paths?.find((p) => shareImageKey(token as string, p) === k.data);
  if (!path) return null;
  const { data, error } = await db.storage.from(IMAGE_BUCKET_NAME).download(path);
  if (error || !data) return null;
  return { body: data, contentType: data.type || "image/webp" };
}
