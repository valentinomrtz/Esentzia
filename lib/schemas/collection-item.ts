import { escala1a5, fechaSchema, idSchema, textoOpcional } from "./common";
import { estacionSchema, etiquetaOcasionSchema, momentoSchema } from "./enums";
import { LIMITS } from "./limits";
import { noVacio, unique } from "./util";
import { z } from "./zod";

/** Datos propios sobre un frasco de la colección (`collection_items`). */
export const collectionItemInsertSchema = z.object({
  fragrance_id: idSchema,
  tamano_ml: z
    .number("El tamaño debe ser un número")
    .positive("El tamaño debe ser mayor que 0")
    .max(LIMITS.tamanoMl.max, `El tamaño no puede superar ${LIMITS.tamanoMl.max} ml`)
    .nullish(),
  fecha_compra: fechaSchema.nullish(),
  nivel_restante: z
    .int("El nivel restante debe ser un número entero")
    .min(0, "El nivel restante va de 0 a 100")
    .max(100, "El nivel restante va de 0 a 100")
    .optional(),
  valoracion_personal: escala1a5("La valoración").nullish(),
  nota_personal: textoOpcional(LIMITS.notaPersonal, "La nota personal"),
  /** Escala 1-5: muy corta (<2 h) · corta · moderada · larga · muy larga (>10 h). */
  longevidad_percibida: escala1a5("La longevidad").nullish(),
  /** Escala 1-5: íntima · suave · moderada · fuerte · enorme. */
  proyeccion_percibida: escala1a5("La proyección").nullish(),
  etiquetas_estacion: z.array(estacionSchema).transform(unique).optional(),
  etiquetas_momento: z.array(momentoSchema).transform(unique).optional(),
  etiquetas_ocasion: z
    .array(etiquetaOcasionSchema)
    .transform(unique)
    .pipe(
      z
        .array(z.string())
        .max(
          LIMITS.etiquetasOcasion.items,
          `Máximo ${LIMITS.etiquetasOcasion.items} etiquetas de ocasión`,
        ),
    )
    .optional(),
  activo: z.boolean().optional(),
});

/** `fragrance_id` no se puede cambiar una vez creado el ítem. */
export const collectionItemUpdateSchema = collectionItemInsertSchema
  .omit({ fragrance_id: true })
  .partial()
  .refine(noVacio, { error: "No hay cambios que guardar" });

export type CollectionItemInsertInput = z.input<typeof collectionItemInsertSchema>;
export type CollectionItemInsertData = z.output<typeof collectionItemInsertSchema>;
export type CollectionItemUpdateInput = z.input<typeof collectionItemUpdateSchema>;
export type CollectionItemUpdateData = z.output<typeof collectionItemUpdateSchema>;
