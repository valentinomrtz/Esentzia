// FormData -> datos validados de un deseo (lógica pura). "Notas principales" se guardan en `acordes`.
import type { FieldErrors } from "@/lib/coleccion/action-state";
import { numOrNull } from "@/lib/coleccion/form-data";
import { wishlistInsertSchema } from "@/lib/schemas/wishlist";
import { z } from "@/lib/schemas/zod";

export const deseoFormSchema = wishlistInsertSchema.pick({
  marca: true,
  nombre: true,
  familia_olfativa: true,
  acordes: true,
  motivo: true,
  precio_objetivo: true,
});
export type DeseoFormData = z.output<typeof deseoFormSchema>;
export type Parsed<T> = { ok: true; data: T } | { ok: false; fieldErrors: FieldErrors };

const str = (fd: FormData, key: string): string => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

export function parseDeseoForm(fd: FormData): Parsed<DeseoFormData> {
  const r = deseoFormSchema.safeParse({
    marca: str(fd, "marca"),
    nombre: str(fd, "nombre"),
    familia_olfativa: str(fd, "familia_olfativa"),
    acordes: fd.getAll("acordes").filter((v): v is string => typeof v === "string"),
    motivo: str(fd, "motivo"),
    precio_objetivo: numOrNull(str(fd, "precio_objetivo")),
  });
  if (r.success) return { ok: true, data: r.data };
  return { ok: false, fieldErrors: z.flattenError(r.error).fieldErrors as FieldErrors };
}
