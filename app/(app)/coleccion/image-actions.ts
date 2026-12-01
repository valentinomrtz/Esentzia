"use server";

import { revalidatePath } from "next/cache";
import { SESSION_EXPIRED_MESSAGE as NO_AUTH } from "@/lib/auth/errors";
import { getAllowedUser } from "@/lib/auth/session";
import { getFragrance } from "@/lib/db/fragrances";
import { assignImage, clearImage, imageFail, type ImageActionResult } from "@/lib/images/assign";
import { fetchRemoteImage } from "@/lib/images/fetch-remote";
import { MAX_IMAGE_BYTES } from "@/lib/images/validate";
import { esImagenes } from "@/lib/i18n/imagenes";
import { getImageProvider } from "@/lib/providers/images";
import { isAllowedImageHost } from "@/lib/providers/images/allowlist";
import { obfFallbackUrl } from "@/lib/providers/images/obf";
import { candidataIdSchema, type BuscarFotosResult } from "@/lib/providers/images/schema";
import { createRateLimiter } from "@/lib/providers/rate-limit";
import { idSchema } from "@/lib/schemas/common";
import { z } from "@/lib/schemas/zod";

const urlSchema = z.string().trim().min(1).max(2000);

const BAD_INPUT = "Revisa los datos: no se pudo procesar la solicitud.";
const RATE_LIMITED = "Demasiadas imágenes seguidas. Espera un minuto e inténtalo de nuevo.";
const RATE_LIMITED_SEARCH = "Demasiadas búsquedas de fotos seguidas. Espera un minuto.";
const CANDIDATA_NO_DISPONIBLE = "Esa foto ya no está disponible. Vuelve a buscar.";

// Subir/importar descarga, decodifica y procesa con sharp: caro. 10/min por usuario (compartido
// entre subida y URL), en memoria y por instancia (ver lib/providers/rate-limit.ts).
const imageLimiter = createRateLimiter({ limit: 10, windowMs: 60_000 });
// Buscar fotos propuestas: además de los límites globales del proveedor (lib/providers/images).
const searchLimiter = createRateLimiter({ limit: 6, windowMs: 60_000 });

function done(res: ImageActionResult): ImageActionResult {
  if (res.ok) revalidatePath("/coleccion", "layout");
  return res;
}

/** Sube un archivo (campo `file` del FormData) como imagen de la ficha. */
export async function uploadFragranceImage(
  fragranceId: string,
  formData: FormData,
): Promise<ImageActionResult> {
  const user = await getAllowedUser();
  if (!user) return imageFail("unauthorized", NO_AUTH);
  if (!imageLimiter.take(user.id)) return imageFail("rate_limited", RATE_LIMITED);

  const id = idSchema.safeParse(fragranceId);
  const file = formData.get("file");
  if (!id.success || !(file instanceof File)) return imageFail("invalid_input", BAD_INPUT);
  if (file.size > MAX_IMAGE_BYTES)
    return imageFail("too_large", "La imagen supera el máximo de 5 MB");

  const buffer = Buffer.from(await file.arrayBuffer());
  return done(await assignImage(user.id, id.data, buffer, "subida", { texto: null }));
}

/** Descarga la imagen de una URL https pública (con protección SSRF) y la asigna a la ficha. */
export async function importFragranceImageFromUrl(
  fragranceId: string,
  url: string,
): Promise<ImageActionResult> {
  const user = await getAllowedUser();
  if (!user) return imageFail("unauthorized", NO_AUTH);
  if (!imageLimiter.take(user.id)) return imageFail("rate_limited", RATE_LIMITED);

  const id = idSchema.safeParse(fragranceId);
  const u = urlSchema.safeParse(url);
  if (!id.success || !u.success) return imageFail("invalid_input", BAD_INPUT);

  const remote = await fetchRemoteImage(u.data);
  if (!remote.ok) return imageFail(remote.code, remote.message);

  return done(
    await assignImage(user.id, id.data, remote.buffer, "url", {
      texto: `Imagen de ${remote.hostname}`,
    }),
  );
}

/**
 * Busca hasta 3 fotos propuestas del frasco (OBF y, si no hay, Openverse). La consulta sale de
 * la ficha guardada (marca y nombre), no del cliente. No guarda nada.
 */
export async function buscarFotosFragancia(fragranceId: string): Promise<BuscarFotosResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, message: NO_AUTH };
  const id = idSchema.safeParse(fragranceId);
  if (!id.success) return { ok: false, message: BAD_INPUT };
  if (!searchLimiter.take(user.id)) return { ok: false, message: RATE_LIMITED_SEARCH };

  const frag = await getFragrance(id.data);
  if (!frag.ok) return { ok: false, message: frag.message };
  try {
    const candidatas = await getImageProvider().buscar(frag.data.marca, frag.data.nombre);
    return { ok: true, candidatas };
  } catch {
    return { ok: false, message: esImagenes.errorBuscarFotos };
  }
}

/**
 * Guarda una foto propuesta. El cliente solo manda el id de la candidata: el servidor la vuelve
 * a obtener (caché o nueva búsqueda con la marca y el nombre de la ficha), descarga la imagen
 * solo desde la lista blanca de dominios (en cada redirección) y con la protección SSRF, y la
 * procesa con el pipeline habitual. Guarda el texto de atribución y sus enlaces.
 */
export async function usarFotoPropuesta(
  fragranceId: string,
  candidataId: string,
): Promise<ImageActionResult> {
  const user = await getAllowedUser();
  if (!user) return imageFail("unauthorized", NO_AUTH);
  if (!imageLimiter.take(user.id)) return imageFail("rate_limited", RATE_LIMITED);

  const id = idSchema.safeParse(fragranceId);
  const cid = candidataIdSchema.safeParse(candidataId);
  if (!id.success || !cid.success) return imageFail("invalid_input", BAD_INPUT);

  const frag = await getFragrance(id.data);
  if (!frag.ok) return imageFail(frag.code, frag.message);

  let candidata;
  try {
    candidata = await getImageProvider().buscarPorId(frag.data.marca, frag.data.nombre, cid.data);
  } catch {
    candidata = null;
  }
  if (!candidata) return imageFail("not_found", CANDIDATA_NO_DISPONIBLE);

  const opts = { allowHost: isAllowedImageHost };
  let remote = await fetchRemoteImage(candidata.url, opts);
  // OBF: si la foto a tamaño completo pesa demasiado, se usa la versión de 400 px.
  const fallback = obfFallbackUrl(candidata.url);
  if (!remote.ok && remote.code === "too_large" && fallback) {
    remote = await fetchRemoteImage(fallback, opts);
  }
  if (!remote.ok) return imageFail(remote.code, remote.message);

  return done(
    await assignImage(user.id, id.data, remote.buffer, "proveedor", {
      texto: candidata.texto_atribucion,
      fuenteUrl: candidata.url_origen,
      licenciaUrl: candidata.licencia_url,
    }),
  );
}

/** Quita la imagen de la ficha y borra los archivos del bucket. */
export async function removeFragranceImage(fragranceId: string): Promise<ImageActionResult> {
  const user = await getAllowedUser();
  if (!user) return imageFail("unauthorized", NO_AUTH);

  const id = idSchema.safeParse(fragranceId);
  if (!id.success) return imageFail("invalid_input", BAD_INPUT);

  return done(await clearImage(id.data));
}
