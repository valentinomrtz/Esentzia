// Contrato de las fotos propuestas (módulo puro: lo usan el servidor y, como tipo, el cliente).
// Una candidata nunca se guarda tal cual: al aceptarla, el servidor la vuelve a buscar por su
// `id` y descarga la imagen desde la lista blanca (ver allowlist.ts y app/(app)/coleccion/image-actions.ts).
import { z } from "@/lib/schemas/zod";
import { isAllowedImageUrl } from "./allowlist";

export const FUENTES_IMAGEN = ["openbeautyfacts", "openverse"] as const;
export const fuenteImagenSchema = z.enum(FUENTES_IMAGEN);
export type FuenteImagen = z.infer<typeof fuenteImagenSchema>;

/** Máximo de candidatas que se devuelven al cliente. */
export const MAX_CANDIDATAS = 3;
/** Mismo límite que la columna `imagen_atribucion`. */
export const MAX_ATRIBUCION = 300;
/** Mismo límite que las columnas `imagen_fuente_url` e `imagen_licencia_url`. */
export const MAX_URL_ATRIBUCION = 500;

const httpsUrl = z
  .url({ protocol: /^https$/, hostname: z.regexes.domain })
  .max(MAX_URL_ATRIBUCION)
  .refine((v) => !/\s/.test(v));

/** Id opaco de la candidata: hash corto de fuente + URL (hex). */
export const candidataIdSchema = z.string().regex(/^[0-9a-f]{32}$/);

export const candidataSchema = z.object({
  id: candidataIdSchema,
  fuente: fuenteImagenSchema,
  /** Imagen a descargar (siempre en la lista blanca de dominios). */
  url: httpsUrl.refine(isAllowedImageUrl, "Dominio de imagen no permitido"),
  /** Miniatura para la vista previa en el navegador. */
  miniatura: httpsUrl,
  ancho: z.int().positive().nullable(),
  alto: z.int().positive().nullable(),
  /** Nombre corto de la licencia, p. ej. "CC BY-SA 3.0". */
  licencia: z.string().min(1).max(60),
  licencia_url: httpsUrl,
  autor: z.string().min(1).max(120),
  /** Página de origen (ficha del producto en OBF, archivo en Commons o foto en Flickr). */
  url_origen: httpsUrl,
  /** Texto listo para mostrar: «Foto: autor, licencia, fuente». */
  texto_atribucion: z.string().min(1).max(MAX_ATRIBUCION),
});

export type Candidata = z.infer<typeof candidataSchema>;

/** Resultado de la búsqueda que recibe el cliente. */
export type BuscarFotosResult =
  { ok: true; candidatas: Candidata[] } | { ok: false; message: string };
