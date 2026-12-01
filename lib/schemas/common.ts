import { hoyMadrid } from "@/lib/fecha";
import { LIMITS } from "./limits";
import { imagenOrigenSchema } from "./enums";
import { unique } from "./util";
import { z } from "./zod";

const minus = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export const idSchema = z.uuid({ error: "Identificador no válido" });

/** Texto obligatorio: se recorta y no puede quedar vacío. */
export const textoRequerido = (max: number, campo: string) =>
  z
    .string({ error: `Falta ${minus(campo)}` })
    .trim()
    .min(1, `Falta ${minus(campo)}`)
    .max(max, `${campo} admite como máximo ${max} caracteres`);

/** Texto opcional: se recorta; cadena vacía se convierte en null (útil para formularios). */
export const textoOpcional = (max: number, campo: string) =>
  z
    .string()
    .trim()
    .max(max, `${campo} admite como máximo ${max} caracteres`)
    .transform((v) => (v === "" ? null : v))
    .nullish();

/** Lista de textos cortos (notas, acordes): recorta, descarta vacíos y duplicados. */
export const listaTextos = (maxItems: number, maxLen: number, campo: string) =>
  z
    .array(z.string().trim().max(maxLen, `${campo}: máximo ${maxLen} caracteres por elemento`))
    .transform((arr) => unique(arr.filter((s) => s.length > 0)))
    .pipe(z.array(z.string()).max(maxItems, `${campo}: máximo ${maxItems} elementos`));

/** Puntuación entera de 1 a 5. */
export const escala1a5 = (campo: string) =>
  z
    .int(`${campo} debe ser un número entero`)
    .min(1, `${campo} debe estar entre 1 y 5`)
    .max(5, `${campo} debe estar entre 1 y 5`);

/**
 * Fecha máxima admitida (AAAA-MM-DD): mañana en Europe/Madrid. El día de margen cubre a quien
 * registra desde otra zona horaria (ya es "hoy" allí y aún "ayer" en Madrid).
 */
export function fechaMaxima(now: Date = new Date()): string {
  const hoy = hoyMadrid(now);
  return new Date(Date.parse(`${hoy}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

/**
 * Fecha pasada o de hoy en formato AAAA-MM-DD (tipo `date` de Postgres), para fechas de
 * compra y de uso: no admite fechas posteriores a `fechaMaxima()` (se evalúa en cada parseo).
 * Ningún uso actual necesita fechas futuras (la lista de deseos no tiene fechas); en los
 * filtros del historial (lib/uso/filters.ts) una fecha futura se ignora, que equivale a no
 * poner ese límite.
 */
export const fechaSchema = z.iso
  .date({ error: "Fecha no válida (AAAA-MM-DD)" })
  .refine((d) => d >= LIMITS.fechaMin, "La fecha es demasiado antigua")
  .refine((d) => d <= fechaMaxima(), "La fecha no puede ser futura");

/**
 * Ruta de un objeto del bucket `fragrance-images`: `{user_id}/{archivo}`.
 * La pertenencia al usuario la garantizan el CHECK de SQL y las políticas de Storage.
 */
export const imagenPathSchema = z
  .string()
  .max(LIMITS.imagenPath)
  .regex(/^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,200}$/, "Ruta de imagen no válida");

/**
 * Enlace a la ficha del perfume en el proveedor (`url_fuente`). Solo https, ≤ 500 caracteres
 * (mismo CHECK que en SQL). Cadena vacía → null.
 */
export const urlFuenteSchema = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(
    z
      .url({
        protocol: /^https$/,
        hostname: z.regexes.domain,
        error: "El enlace debe ser una URL https válida",
      })
      .max(LIMITS.urlFuente, `El enlace admite como máximo ${LIMITS.urlFuente} caracteres`)
      .refine((v) => !/\s/.test(v), "El enlace no puede contener espacios")
      .nullable(),
  )
  .nullish();

/** Campos comunes de imagen (fragrances y wishlist). */
export const imagenFields = {
  imagen_path: imagenPathSchema.nullish(),
  imagen_thumb_path: imagenPathSchema.nullish(),
  imagen_origen: imagenOrigenSchema.nullish(),
  imagen_atribucion: textoOpcional(LIMITS.imagenAtribucion, "La atribución"),
  imagen_blur: z.string().max(LIMITS.imagenBlur, "Placeholder de imagen demasiado largo").nullish(),
  /** Enlaces de la atribución de una foto propuesta (página de origen y licencia). */
  imagen_fuente_url: urlFuenteSchema,
  imagen_licencia_url: urlFuenteSchema,
};
