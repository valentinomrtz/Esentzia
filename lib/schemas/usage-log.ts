import { escala1a5, fechaSchema, idSchema, textoOpcional } from "./common";
import { LIMITS } from "./limits";
import { noVacio } from "./util";
import { z } from "./zod";

/** Registro de un uso (`usage_log`). `fecha` por defecto es hoy (lo pone la base de datos). */
export const usageLogInsertSchema = z.object({
  collection_item_id: idSchema,
  fecha: fechaSchema.optional(),
  ocasion_texto: textoOpcional(LIMITS.ocasionTexto, "La ocasión"),
  valoracion_del_dia: escala1a5("La valoración del día").nullish(),
  nota: textoOpcional(LIMITS.notaUso, "La nota"),
  clima: textoOpcional(LIMITS.clima, "El clima"),
});

export const usageLogUpdateSchema = usageLogInsertSchema
  .omit({ collection_item_id: true })
  .partial()
  .refine(noVacio, { error: "No hay cambios que guardar" });

export type UsageLogInsertInput = z.input<typeof usageLogInsertSchema>;
export type UsageLogInsertData = z.output<typeof usageLogInsertSchema>;
export type UsageLogUpdateInput = z.input<typeof usageLogUpdateSchema>;
export type UsageLogUpdateData = z.output<typeof usageLogUpdateSchema>;
