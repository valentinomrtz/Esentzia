import {
  imagenFields,
  listaTextos,
  textoOpcional,
  textoRequerido,
  urlFuenteSchema,
} from "./common";
import { concentracionSchema, estadoDeseoSchema, fuenteSchema } from "./enums";
import { familiaOlfativaSchema } from "./familia";
import { LIMITS } from "./limits";
import { noVacio } from "./util";
import { z } from "./zod";

const notas = (campo: string) => listaTextos(LIMITS.notas.items, LIMITS.notas.len, campo);

/** Elemento de la lista de deseos (`wishlist`). Guarda datos suficientes para pasarlo a la colección. */
export const wishlistInsertSchema = z.object({
  marca: textoRequerido(LIMITS.marca, "La marca"),
  nombre: textoRequerido(LIMITS.nombre, "El nombre"),
  familia_olfativa: familiaOlfativaSchema,
  concentracion: concentracionSchema.nullish(),
  acordes: listaTextos(LIMITS.acordes.items, LIMITS.acordes.len, "Acordes").optional(),
  notas_salida: notas("Notas de salida").optional(),
  notas_corazon: notas("Notas de corazón").optional(),
  notas_fondo: notas("Notas de fondo").optional(),
  motivo: textoOpcional(LIMITS.motivo, "El motivo"),
  /** Euros, orientativo. */
  precio_objetivo: z
    .number("El precio debe ser un número")
    .min(0, "El precio no puede ser negativo")
    .max(LIMITS.precioObjetivo.max, "Precio demasiado alto")
    .nullish(),
  estado: estadoDeseoSchema.optional(),
  fuente: fuenteSchema.optional(),
  id_externo: textoOpcional(LIMITS.idExterno, "El id externo"),
  url_fuente: urlFuenteSchema,
  ...imagenFields,
});

export const wishlistUpdateSchema = wishlistInsertSchema
  .partial()
  .refine(noVacio, { error: "No hay cambios que guardar" });

export type WishlistInsertInput = z.input<typeof wishlistInsertSchema>;
export type WishlistInsertData = z.output<typeof wishlistInsertSchema>;
export type WishlistUpdateInput = z.input<typeof wishlistUpdateSchema>;
export type WishlistUpdateData = z.output<typeof wishlistUpdateSchema>;
