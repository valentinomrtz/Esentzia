// Validación de imágenes recibidas (subida o descarga por URL). Lógica pura + sharp.
// El tipo se decide SOLO por bytes mágicos: ni `content-type` ni la extensión ni `file.type` cuentan.
import sharp from "sharp";

import { MAX_IMAGE_BYTES, MAX_IMAGE_SIDE, MIN_IMAGE_SIDE } from "./limits";

export { MAX_IMAGE_BYTES, MAX_IMAGE_SIDE, MIN_IMAGE_SIDE };

// Un hilo de libvips por imagen (ajuste global de sharp; este módulo lo cargan validación y
// procesado). App de un solo usuario: prima no acaparar CPU/memoria en el servidor frente a la
// latencia de una subida ocasional.
sharp.concurrency(1);
/**
 * Tope de píxeles que sharp aceptará decodificar (anti bomba de descompresión). 40 MP: cubre
 * fotos de móvil (≈12-48 MP con lado ≤ MAX_IMAGE_SIDE) y limita la memoria a ~160 MB RGBA.
 */
export const MAX_INPUT_PIXELS = 40_000_000;

export type ImageKind = "jpeg" | "png" | "webp";

export type ImageErrorCode =
  "unsupported_format" | "too_large" | "too_small" | "too_big_dimensions" | "corrupt";

export const IMAGE_ERROR_MESSAGES: Record<ImageErrorCode, string> = {
  unsupported_format: "Formato no admitido: usa JPG, PNG o WebP",
  too_large: "La imagen supera el máximo de 5 MB",
  too_small: `La imagen es demasiado pequeña (mínimo ${MIN_IMAGE_SIDE} px por lado)`,
  too_big_dimensions: `La imagen es demasiado grande (máximo ${MAX_IMAGE_SIDE} px por lado y ${MAX_INPUT_PIXELS / 1_000_000} megapíxeles)`,
  corrupt: "No se pudo leer la imagen: el archivo está dañado o incompleto",
};

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Tipo real por bytes mágicos, o null si no es JPEG/PNG/WebP (SVG, GIF, HEIC, texto...). */
export function detectImageKind(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  if (bytes.length >= 8 && PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return "png";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export type ImageValidation =
  | { ok: true; kind: ImageKind; width: number; height: number }
  | { ok: false; code: ImageErrorCode; message: string };

const bad = (code: ImageErrorCode): ImageValidation => ({
  ok: false,
  code,
  message: IMAGE_ERROR_MESSAGES[code],
});

/**
 * Valida tamaño, tipo real, dimensiones y que se pueda decodificar entera (detecta archivos
 * truncados). Con `limitInputPixels` sharp aborta antes de reservar memoria para bombas.
 */
export async function validateImage(buffer: Buffer): Promise<ImageValidation> {
  if (buffer.length > MAX_IMAGE_BYTES) return bad("too_large");
  const kind = detectImageKind(buffer);
  if (!kind) return bad("unsupported_format");

  try {
    // metadata() solo lee la cabecera; sin `limitInputPixels` para poder distinguir "demasiado
    // grande" de "dañada" (con el límite, sharp lanza el mismo error para ambos).
    const meta = await sharp(buffer).metadata();
    const { width, height } = meta;
    if (!width || !height) return bad("corrupt");
    if (Math.min(width, height) < MIN_IMAGE_SIDE) return bad("too_small");
    if (Math.max(width, height) > MAX_IMAGE_SIDE || width * height > MAX_INPUT_PIXELS) {
      return bad("too_big_dimensions");
    }
    // Decodificación completa a un tamaño mínimo (JPEG usa shrink-on-load: barato).
    await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
      .resize(8, 8, { fit: "fill" })
      .raw()
      .toBuffer();
    return { ok: true, kind, width, height };
  } catch {
    return bad("corrupt");
  }
}
