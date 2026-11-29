import {
  idSchema,
  imagenFields,
  listaTextos,
  textoOpcional,
  textoRequerido,
  urlFuenteSchema,
} from "./common";
import { concentracionSchema, fuenteSchema, generoPercibidoSchema } from "./enums";
import { familiaOlfativaSchema } from "./familia";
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
  /** Slug de la taxonomía interna o texto libre (ver `familiaOlfativaSchema`). */
  familia_olfativa: familiaOlfativaSchema,
  acordes: listaTextos(LIMITS.acordes.items, LIMITS.acordes.len, "Acordes").optional(),
  notas_salida: notas("Notas de salida").optional(),
  notas_corazon: notas("Notas de corazón").optional(),
  notas_fondo: notas("Notas de fondo").optional(),
  concentracion: concentracionSchema.nullish(),
  genero_percibido: generoPercibidoSchema.nullish(),
  ...imagenFields,
  fuente: fuenteSchema.optional(),
  id_externo: textoOpcional(LIMITS.idExterno, "El id externo"),
  url_fuente: urlFuenteSchema,
});

export const fragranceUpdateSchema = fragranceInsertSchema.partial().refine(noVacio, {
  error: "No hay cambios que guardar",
});

/**
 * Edición de una ficha ya guardada (formulario o P3 al asignar imagen). El origen
 * (`fuente`, `id_externo`, `url_fuente`) no se edita: lo fija el alta.
 */
export const fragranceEditSchema = fragranceInsertSchema
  .omit({ fuente: true, id_externo: true, url_fuente: true })
  .partial()
  .refine(noVacio, { error: "No hay cambios que guardar" });

export const fragranceIdSchema = z.object({ id: idSchema });

export type FragranceInsertInput = z.input<typeof fragranceInsertSchema>;
export type FragranceInsertData = z.output<typeof fragranceInsertSchema>;
export type FragranceUpdateInput = z.input<typeof fragranceUpdateSchema>;
export type FragranceUpdateData = z.output<typeof fragranceUpdateSchema>;
export type FragranceEditInput = z.input<typeof fragranceEditSchema>;
export type FragranceEditData = z.output<typeof fragranceEditSchema>;
