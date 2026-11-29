"use server";

import { revalidatePath } from "next/cache";
import { SESSION_EXPIRED_MESSAGE as NO_AUTH } from "@/lib/auth/errors";
import { getAllowedUser } from "@/lib/auth/session";
import { assignImage, clearImage, imageFail, type ImageActionResult } from "@/lib/images/assign";
import { fetchRemoteImage } from "@/lib/images/fetch-remote";
import { MAX_IMAGE_BYTES } from "@/lib/images/validate";
import { createRateLimiter } from "@/lib/providers/rate-limit";
import { idSchema } from "@/lib/schemas/common";
import { z } from "@/lib/schemas/zod";

const urlSchema = z.string().trim().min(1).max(2000);

const BAD_INPUT = "Revisa los datos: no se pudo procesar la solicitud.";
const RATE_LIMITED = "Demasiadas imágenes seguidas. Espera un minuto e inténtalo de nuevo.";

// Subir/importar descarga, decodifica y procesa con sharp: caro. 10/min por usuario (compartido
// entre subida y URL), en memoria y por instancia (ver lib/providers/rate-limit.ts).
const imageLimiter = createRateLimiter({ limit: 10, windowMs: 60_000 });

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
  return done(await assignImage(user.id, id.data, buffer, "subida", null));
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
    await assignImage(user.id, id.data, remote.buffer, "url", `Imagen de ${remote.hostname}`),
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
