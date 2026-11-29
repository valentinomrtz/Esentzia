// Storage de imágenes de frascos (solo servidor). Bucket privado `fragrance-images`; el cliente
// es el de la sesión del usuario, así que las políticas RLS por carpeta `{auth.uid()}/...` aplican.
//
// Decisión de versionado: cada subida usa un nombre NUEVO `{user}/{fragrance}-{timestamp}.webp`
// (y `_thumb`). Así la URL firmada cambia al sustituir la imagen y ni el CDN de Supabase, ni
// `/_next/image` ni el navegador sirven la anterior. Tras actualizar la fila se borran los
// archivos previos (`removeImages`).
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/types/database";
import type { ProcessedImage } from "./process";

export const IMAGE_BUCKET = "fragrance-images";
export const SIGNED_URL_TTL = 2 * 60 * 60; // 2 h
/**
 * 1 día. Aunque el nombre es inmutable, NO se usa un año: `/_next/image` (y el navegador)
 * cachean la versión optimizada según esta cabecera, así que una imagen borrada o sustituida
 * seguiría accesible con su URL antigua durante todo ese tiempo. Un día acota esa ventana.
 */
const CACHE_CONTROL = String(24 * 60 * 60);

type Db = SupabaseClient<Database>;

export type UploadedPaths = { imagen_path: string; imagen_thumb_path: string };

export type StorageResult<T> = { ok: true; data: T } | { ok: false; message: string };

/** Sube principal y miniatura. Si falla la segunda, borra la primera. */
export async function uploadImages(
  db: Db,
  userId: string,
  fragranceId: string,
  image: Pick<ProcessedImage, "main" | "thumb">,
  now: number = Date.now(),
): Promise<StorageResult<UploadedPaths>> {
  const base = `${userId}/${fragranceId}-${now}`;
  const paths = { imagen_path: `${base}.webp`, imagen_thumb_path: `${base}_thumb.webp` };
  const opts = { upsert: true, contentType: "image/webp", cacheControl: CACHE_CONTROL };
  const bucket = db.storage.from(IMAGE_BUCKET);

  const a = await bucket.upload(paths.imagen_path, image.main, opts);
  if (a.error) return { ok: false, message: "No se pudo guardar la imagen. Inténtalo de nuevo" };
  const b = await bucket.upload(paths.imagen_thumb_path, image.thumb, opts);
  if (b.error) {
    await bucket.remove([paths.imagen_path]);
    return { ok: false, message: "No se pudo guardar la imagen. Inténtalo de nuevo" };
  }
  return { ok: true, data: paths };
}

/** Borra archivos del bucket con un cliente dado. Ignora null/duplicados. No lanza. */
export async function removeImagesWith(db: Db, paths: ReadonlyArray<string | null | undefined>) {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return;
  const { error } = await db.storage.from(IMAGE_BUCKET).remove(unique);
  if (error) console.error("No se pudieron borrar imágenes del bucket", error.message);
}

/** Borra archivos con el cliente de la sesión actual (best-effort, nunca lanza). */
export async function removeImages(paths: ReadonlyArray<string | null | undefined>) {
  if (!paths.some(Boolean)) return;
  await removeImagesWith(await createClient(), paths);
}

// Caché en memoria de URLs firmadas: mantiene la URL estable entre renders (así el caché del
// navegador y el de /_next/image funcionan; un token nuevo en cada render los invalidaría).
// La clave incluye la ruta, que contiene el user_id: no hay mezcla entre usuarios.
const urlCache = new Map<string, { url: string; expiresAt: number }>();
const URL_CACHE_MAX = 1000;
/** Se reutiliza una URL cacheada solo si le quedan más de 30 min de vida. */
const REUSE_MARGIN_MS = 30 * 60 * 1000;

/** Firma en lote con un cliente dado. Devuelve `ruta → URL`; las rutas que fallan se omiten. */
export async function signImagePaths(
  db: Db,
  paths: ReadonlyArray<string | null | undefined>,
  expiresIn: number = SIGNED_URL_TTL,
): Promise<Record<string, string>> {
  // Lee la hora: fuera del prerender del shell (Cache Components); en peticiones, no-op.
  await io();
  const out: Record<string, string> = {};
  const now = Date.now();
  const missing: string[] = [];
  for (const p of new Set(paths.filter((x): x is string => Boolean(x)))) {
    const hit = urlCache.get(p);
    if (hit && hit.expiresAt - REUSE_MARGIN_MS > now) out[p] = hit.url;
    else missing.push(p);
  }
  if (missing.length === 0) return out;

  const { data, error } = await db.storage.from(IMAGE_BUCKET).createSignedUrls(missing, expiresIn);
  if (error || !data) return out;
  if (urlCache.size > URL_CACHE_MAX) urlCache.clear();
  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) {
      out[item.path] = item.signedUrl;
      urlCache.set(item.path, { url: item.signedUrl, expiresAt: now + expiresIn * 1000 });
    }
  }
  return out;
}

/** URLs firmadas (2 h) para una lista de rutas, con la sesión actual. `ruta → URL`. */
export async function getSignedImageUrls(
  paths: ReadonlyArray<string | null | undefined>,
  expiresIn: number = SIGNED_URL_TTL,
): Promise<Record<string, string>> {
  if (!paths.some(Boolean)) return {};
  return signImagePaths(await createClient(), paths, expiresIn);
}
