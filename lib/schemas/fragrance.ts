import { idSchema, imagenFields, listaTextos, textoOpcional, textoRequerido } from "./common";
import { concentracionSchema, fuenteSchema, generoPercibidoSchema } from "./enums";
import { LIMITS } from "./limits";
import { noVacio } from "./util";
import { z } from "./zod";

const notas = (campo: string) => listaTextos(LIMITS.notas.items, LIMITS.notas.len, campo);

/**
 * Ficha de perfume normalizada (lo que guardamos en `fragrances`).
 * `user_id`, `id` y marcas de tiempo los pone la base de datos: no se aceptan del cliente.
 */
export const fragranceInsertSchema = z.object({
  marca: textoRequerido(LIMITS.marca, "La marca"),
  nombre: textoRequerido(LIMITS.nombre, "El nombre"),
  anio: z
    .int("El año debe ser un número entero")
    .min(LIMITS.anio.min, "Año no válido")
    .max(LIMITS.anio.max, "Año no válido")
    .nullish(),
  perfumista: textoOpcional(LIMITS.perfumista, "El perfumista"),
  familia_olfativa: textoOpcional(LIMITS.familiaOlfativa, "La familia olfativa"),
  acordes: listaTextos(LIMITS.acordes.items, LIMITS.acordes.len, "Acordes").optional(),
  notas_salida: notas("Notas de salida").optional(),
  notas_corazon: notas("Notas de corazón").optional(),
  notas_fondo: notas("Notas de fondo").optional(),
  concentracion: concentracionSchema.nullish(),
  genero_percibido: generoPercibidoSchema.nullish(),
  ...imagenFields,
  fuente: fuenteSchema.optional(),
  id_externo: textoOpcional(LIMITS.idExterno, "El id externo"),
});

export const fragranceUpdateSchema = fragranceInsertSchema.partial().refine(noVacio, {
  error: "No hay cambios que guardar",
});

export const fragranceIdSchema = z.object({ id: idSchema });

export type FragranceInsertInput = z.input<typeof fragranceInsertSchema>;
export type FragranceInsertData = z.output<typeof fragranceInsertSchema>;
export type FragranceUpdateInput = z.input<typeof fragranceUpdateSchema>;
export type FragranceUpdateData = z.output<typeof fragranceUpdateSchema>;
