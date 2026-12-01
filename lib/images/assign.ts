// Flujo común para asignar/quitar la imagen de una ficha (solo servidor):
// validar → procesar → subir (nombres versionados) → actualizar fila → borrar archivos previos.
// Si la actualización de la fila falla, se borran los archivos recién subidos.
import "server-only";
import type { DbErrorCode } from "@/lib/db/result";
import { getFragrance, updateFragrance } from "@/lib/db/fragrances";
import { createClient } from "@/lib/supabase/server";
import { processImage } from "./process";
import { getSignedImageUrls, removeImages, uploadImages } from "./storage";
import { validateImage, type ImageErrorCode } from "./validate";
import type { RemoteErrorCode } from "./fetch-remote";

export type ImageActionErrorCode =
  | DbErrorCode
  | "storage_error"
  | "process_failed"
  | "rate_limited"
  | ImageErrorCode
  | RemoteErrorCode;

export type ImageActionResult =
  | {
      ok: true;
      fragranceId: string;
      /** URL firmada (2 h) de la imagen principal; null si se quitó la imagen. */
      url: string | null;
      /** URL firmada (2 h) de la miniatura; null si se quitó la imagen. */
      thumbUrl: string | null;
      blur: string | null;
      atribucion: string | null;
      /** Enlaces de la atribución (solo fotos propuestas). */
      fuenteUrl: string | null;
      licenciaUrl: string | null;
    }
  | { ok: false; code: ImageActionErrorCode; message: string };

export const imageFail = (code: ImageActionErrorCode, message: string): ImageActionResult => ({
  ok: false,
  code,
  message,
});

/** Atribución que se guarda con la imagen. Los enlaces solo existen en fotos propuestas. */
export type ImageAttribution = {
  texto: string | null;
  fuenteUrl?: string | null;
  licenciaUrl?: string | null;
};

export async function assignImage(
  userId: string,
  fragranceId: string,
  buffer: Buffer,
  origen: "subida" | "url" | "proveedor",
  atribucion: ImageAttribution,
): Promise<ImageActionResult> {
  const fuenteUrl = atribucion.fuenteUrl ?? null;
  const licenciaUrl = atribucion.licenciaUrl ?? null;
  const frag = await getFragrance(fragranceId);
  if (!frag.ok) return imageFail(frag.code, frag.message);

  const valid = await validateImage(buffer);
  if (!valid.ok) return imageFail(valid.code, valid.message);

  let processed;
  try {
    processed = await processImage(buffer);
  } catch {
    return imageFail("process_failed", "No se pudo procesar la imagen. Prueba con otra");
  }

  const db = await createClient();
  const up = await uploadImages(db, userId, fragranceId, processed);
  if (!up.ok) return imageFail("storage_error", up.message);

  const upd = await updateFragrance(fragranceId, {
    imagen_path: up.data.imagen_path,
    imagen_thumb_path: up.data.imagen_thumb_path,
    imagen_blur: processed.blur,
    imagen_origen: origen,
    imagen_atribucion: atribucion.texto,
    imagen_fuente_url: fuenteUrl,
    imagen_licencia_url: licenciaUrl,
  });
  if (!upd.ok) {
    await removeImages([up.data.imagen_path, up.data.imagen_thumb_path]);
    return imageFail(upd.code, upd.message);
  }

  await removeImages([frag.data.imagen_path, frag.data.imagen_thumb_path]);
  const urls = await getSignedImageUrls([up.data.imagen_path, up.data.imagen_thumb_path]);
  return {
    ok: true,
    fragranceId,
    url: urls[up.data.imagen_path] ?? null,
    thumbUrl: urls[up.data.imagen_thumb_path] ?? null,
    blur: processed.blur,
    atribucion: atribucion.texto,
    fuenteUrl,
    licenciaUrl,
  };
}

export async function clearImage(fragranceId: string): Promise<ImageActionResult> {
  const frag = await getFragrance(fragranceId);
  if (!frag.ok) return imageFail(frag.code, frag.message);

  const upd = await updateFragrance(fragranceId, {
    imagen_path: null,
    imagen_thumb_path: null,
    imagen_blur: null,
    imagen_origen: null,
    imagen_atribucion: null,
    imagen_fuente_url: null,
    imagen_licencia_url: null,
  });
  if (!upd.ok) return imageFail(upd.code, upd.message);

  await removeImages([frag.data.imagen_path, frag.data.imagen_thumb_path]);
  return {
    ok: true,
    fragranceId,
    url: null,
    thumbUrl: null,
    blur: null,
    atribucion: null,
    fuenteUrl: null,
    licenciaUrl: null,
  };
}
