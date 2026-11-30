// FormData -> datos validados del registro de uso (lógica pura).
import type { FieldErrors } from "@/lib/coleccion/action-state";
import { numOrNull } from "@/lib/coleccion/form-data";
import { usageLogInsertSchema, usageLogUpdateSchema } from "@/lib/schemas/usage-log";
import { z } from "@/lib/schemas/zod";

export type UsoFormData = z.output<typeof usageLogInsertSchema>;
export type UsoEditData = z.output<typeof usageLogUpdateSchema>;
type Parsed<T> = { ok: true; data: T } | { ok: false; fieldErrors: FieldErrors };

const str = (fd: FormData, key: string): string => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

function rawUso(fd: FormData) {
  return {
    fecha: str(fd, "fecha").trim() || undefined,
    ocasion_texto: str(fd, "ocasion_texto"),
    valoracion_del_dia: numOrNull(str(fd, "valoracion_del_dia")),
    nota: str(fd, "nota"),
  };
}

function run<T>(schema: z.ZodType<T>, raw: unknown): Parsed<T> {
  const r = schema.safeParse(raw);
  if (r.success) return { ok: true, data: r.data };
  return { ok: false, fieldErrors: z.flattenError(r.error).fieldErrors as FieldErrors };
}

/** Alta: `collection_item_id` lo pasa la acción (nunca confiar solo en el cliente para el resto). */
export function parseUsoForm(fd: FormData): Parsed<UsoFormData> {
  return run(usageLogInsertSchema, {
    ...rawUso(fd),
    collection_item_id: str(fd, "collection_item_id"),
  });
}

/** Edición: al editar, vaciar la ocasión/nota/valoración las pone a null. */
export function parseUsoEditForm(fd: FormData): Parsed<UsoEditData> {
  const raw = rawUso(fd);
  return run(usageLogUpdateSchema, { ...raw, fecha: raw.fecha });
}
