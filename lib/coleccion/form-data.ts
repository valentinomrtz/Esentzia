// FormData ↔ datos validados de los formularios de colección (lógica pura, usable en cliente y servidor).
// El servidor valida siempre; el cliente lo usa solo como ayuda.
import { collectionItemInsertSchema } from "@/lib/schemas/collection-item";
import { fragranceInsertSchema } from "@/lib/schemas/fragrance";
import { z } from "@/lib/schemas/zod";
import type { FieldErrors } from "./action-state";

/** Datos personales de un collection_item (sin `fragrance_id`). Sirven para alta y edición. */
export const itemFormSchema = collectionItemInsertSchema.omit({ fragrance_id: true });
export type ItemFormData = z.output<typeof itemFormSchema>;

/** Datos de una ficha manual (sin origen). Sirven para alta (+ `fuente: "manual"`) y edición. */
export const fragranceFormSchema = fragranceInsertSchema.omit({
  fuente: true,
  id_externo: true,
  url_fuente: true,
});
export type FragranceFormData = z.output<typeof fragranceFormSchema>;

export type ParseResult<T> = { ok: true; data: T } | { ok: false; fieldErrors: FieldErrors };

const str = (fd: FormData, key: string): string => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};
const all = (fd: FormData, key: string): string[] =>
  fd.getAll(key).filter((v): v is string => typeof v === "string");

/** "" → null; si no, número (NaN si no es numérico, para que Zod lo rechace). */
export function numOrNull(raw: string): number | null {
  const t = raw.trim();
  if (t === "") return null;
  return Number(t.replace(",", "."));
}

function run<T>(schema: z.ZodType<T>, raw: unknown): ParseResult<T> {
  const r = schema.safeParse(raw);
  if (r.success) return { ok: true, data: r.data };
  return { ok: false, fieldErrors: z.flattenError(r.error).fieldErrors as FieldErrors };
}

export function parseItemForm(fd: FormData): ParseResult<ItemFormData> {
  const nivel = str(fd, "nivel_restante").trim();
  return run(itemFormSchema, {
    tamano_ml: numOrNull(str(fd, "tamano_ml")),
    fecha_compra: str(fd, "fecha_compra").trim() || null,
    nivel_restante: nivel === "" ? undefined : Number(nivel),
    valoracion_personal: numOrNull(str(fd, "valoracion_personal")),
    nota_personal: str(fd, "nota_personal"),
    longevidad_percibida: numOrNull(str(fd, "longevidad_percibida")),
    proyeccion_percibida: numOrNull(str(fd, "proyeccion_percibida")),
    etiquetas_estacion: all(fd, "etiquetas_estacion"),
    etiquetas_momento: all(fd, "etiquetas_momento"),
    etiquetas_ocasion: all(fd, "etiquetas_ocasion"),
  });
}

export function parseFragranceForm(fd: FormData): ParseResult<FragranceFormData> {
  return run(fragranceFormSchema, {
    marca: str(fd, "marca"),
    nombre: str(fd, "nombre"),
    anio: numOrNull(str(fd, "anio")),
    perfumista: str(fd, "perfumista"),
    familia_olfativa: str(fd, "familia_olfativa"),
    concentracion: str(fd, "concentracion").trim() || null,
    acordes: all(fd, "acordes"),
    notas_salida: all(fd, "notas_salida"),
    notas_corazon: all(fd, "notas_corazon"),
    notas_fondo: all(fd, "notas_fondo"),
  });
}

/** Separa un texto pegado ("rosa, jazmín; ámbar") en elementos limpios y sin duplicados. */
export function splitList(raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(/[,;\n]/)) {
    const t = part.trim().replace(/\s+/g, " ");
    if (t && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out;
}
