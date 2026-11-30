import { LIMITS } from "./limits";
import { z } from "./zod";

export {
  CONCENTRACIONES,
  ESTACIONES,
  ESTADOS_DESEO,
  FUENTES,
  GENEROS_PERCIBIDOS,
  IMAGEN_ORIGENES,
  MOMENTOS,
  OCASIONES_SUGERIDAS,
} from "./constants";
import {
  CONCENTRACIONES,
  ESTACIONES,
  ESTADOS_DESEO,
  FUENTES,
  GENEROS_PERCIBIDOS,
  IMAGEN_ORIGENES,
  MOMENTOS,
  OCASIONES_SUGERIDAS,
} from "./constants";

export const concentracionSchema = z.enum(CONCENTRACIONES, { error: "Concentración no válida" });
export const fuenteSchema = z.enum(FUENTES, { error: "Fuente no válida" });
export const estacionSchema = z.enum(ESTACIONES, { error: "Estación no válida" });
export const momentoSchema = z.enum(MOMENTOS, { error: "Momento no válido" });
export const estadoDeseoSchema = z.enum(ESTADOS_DESEO, { error: "Estado no válido" });
export const imagenOrigenSchema = z.enum(IMAGEN_ORIGENES, { error: "Origen de imagen no válido" });
export const generoPercibidoSchema = z.enum(GENEROS_PERCIBIDOS, { error: "Género no válido" });

export type Concentracion = z.infer<typeof concentracionSchema>;
export type Fuente = z.infer<typeof fuenteSchema>;
export type Estacion = z.infer<typeof estacionSchema>;
export type Momento = z.infer<typeof momentoSchema>;
export type EstadoDeseo = z.infer<typeof estadoDeseoSchema>;
export type ImagenOrigen = z.infer<typeof imagenOrigenSchema>;
export type GeneroPercibido = z.infer<typeof generoPercibidoSchema>;
export type OcasionSugerida = (typeof OCASIONES_SUGERIDAS)[number];

/** Normaliza una etiqueta de ocasión: NFC, sin espacios extremos ni dobles, en minúsculas. */
export const etiquetaOcasionSchema = z
  .string()
  .normalize("NFC")
  .trim()
  .toLowerCase()
  .overwrite((s) => s.replace(/\s+/g, " "))
  .min(1, "La ocasión no puede estar vacía")
  .max(LIMITS.etiquetasOcasion.len, `Máximo ${LIMITS.etiquetasOcasion.len} caracteres por ocasión`);
