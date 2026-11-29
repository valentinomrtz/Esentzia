// Estado del flujo de alta en la URL (lógica pura). Todo valor desconocido o inválido se ignora.
import { idSchema } from "@/lib/schemas/common";
import { estacionSchema, momentoSchema } from "@/lib/schemas/enums";
import { LIMITS } from "@/lib/schemas/limits";
import { z } from "@/lib/schemas/zod";

/** Proveedores desde los que se puede dar de alta (los que están implementados). */
export const FUENTES_ALTA = ["scento", "fragella"] as const;
export type FuenteAlta = (typeof FUENTES_ALTA)[number];

export const QUERY_MIN = 2;
export const QUERY_MAX = 100;
export const FALLBACK_QUERY_MIN = 3;

const primero = (v: unknown) => {
  const x = Array.isArray(v) ? v[0] : v;
  return typeof x === "string" ? x.trim() : undefined;
};

const sp = <T extends z.ZodType>(schema: T) =>
  z.preprocess(primero, schema.optional()).catch(undefined);

/** Lista separada por comas (`primavera,verano`): descarta valores inválidos y duplicados. */
const csv = <T extends z.ZodType>(item: T) =>
  z
    .preprocess(primero, z.string().max(100).optional())
    .catch(undefined)
    .transform((v) => {
      const out: z.output<T>[] = [];
      for (const part of (v ?? "").split(",")) {
        const r = item.safeParse(part.trim());
        if (r.success && !out.includes(r.data)) out.push(r.data);
      }
      return out;
    });

export type SugerenciasUrl = {
  estaciones: z.output<typeof estacionSchema>[];
  momentos: z.output<typeof momentoSchema>[];
};

const paramsSchema = z.object({
  paso: sp(z.literal("datos")),
  fuente: sp(z.enum(FUENTES_ALTA)),
  id: sp(z.string().min(1).max(LIMITS.idExterno)),
  fragrance: sp(idSchema),
  q: sp(z.string().max(QUERY_MAX)),
  /** `otro=1`: añadir otro frasco aunque la ficha ya esté en la colección. */
  otro: sp(z.literal("1")),
  /** `error=1`: falló el guardado desde la vista previa. */
  error: sp(z.literal("1")),
  /** Etiquetas sugeridas (solo precargan el formulario): `sug_e=primavera,verano&sug_m=dia`. */
  sug_e: csv(estacionSchema),
  sug_m: csv(momentoSchema),
});

export type NuevoStep =
  | { paso: "buscar"; q: string }
  | {
      paso: "datos";
      fragranceId: string;
      fuente?: FuenteAlta;
      idExterno?: string;
      otro: boolean;
      sugerencias?: SugerenciasUrl;
    }
  | {
      paso: "datos";
      fragranceId?: undefined;
      fuente: FuenteAlta;
      idExterno: string;
      otro: boolean;
      error?: boolean;
      sugerencias?: SugerenciasUrl;
    };

/**
 * Interpreta `?paso=datos&fuente=scento&id=sauvage-dior[&fragrance=<uuid>]`.
 * Sin datos suficientes para el paso 2 vuelve a la búsqueda (con `?q=` opcional).
 */
export function parseNuevoParams(raw: Record<string, string | string[] | undefined>): NuevoStep {
  const p = paramsSchema.parse(raw);
  const sugerencias: { sugerencias?: SugerenciasUrl } =
    p.sug_e.length || p.sug_m.length
      ? { sugerencias: { estaciones: p.sug_e, momentos: p.sug_m } }
      : {};
  if (p.paso === "datos") {
    if (p.fragrance) {
      return {
        paso: "datos",
        fragranceId: p.fragrance,
        otro: p.otro === "1",
        ...sugerencias,
        ...(p.fuente && p.id ? { fuente: p.fuente, idExterno: p.id } : {}),
      };
    }
    if (p.fuente && p.id)
      return {
        paso: "datos",
        fuente: p.fuente,
        idExterno: p.id,
        otro: p.otro === "1",
        ...(p.error === "1" ? { error: true } : {}),
        ...sugerencias,
      };
  }
  return { paso: "buscar", q: p.q ?? "" };
}

/** URL de la vista previa (solo lectura, sin guardar nada) de un resultado del proveedor. */
export function previewHref(ref: { fuente: FuenteAlta; idExterno: string }, error = false): string {
  const q = new URLSearchParams({ paso: "datos", fuente: ref.fuente, id: ref.idExterno });
  if (error) q.set("error", "1");
  return `/coleccion/nuevo?${q.toString()}`;
}

/** URL del paso 2 una vez guardada la ficha. */
export function datosHref(
  fragranceId: string,
  ref?: { fuente: FuenteAlta; idExterno: string },
  otro = false,
  sugerencias?: { estaciones?: readonly string[]; momentos?: readonly string[] },
): string {
  const q = new URLSearchParams({ paso: "datos" });
  if (otro) q.set("otro", "1");
  if (ref) {
    q.set("fuente", ref.fuente);
    q.set("id", ref.idExterno);
  }
  if (sugerencias?.estaciones?.length) q.set("sug_e", sugerencias.estaciones.join(","));
  if (sugerencias?.momentos?.length) q.set("sug_m", sugerencias.momentos.join(","));
  q.set("fragrance", fragranceId);
  return `/coleccion/nuevo?${q.toString()}`;
}

export function manualHref(q?: string): string {
  const t = q?.trim();
  return t
    ? `/coleccion/nuevo/manual?${new URLSearchParams({ q: t }).toString()}`
    : "/coleccion/nuevo/manual";
}

export function imagenHref(itemId: string): string {
  return `/coleccion/nuevo/imagen?${new URLSearchParams({ item: itemId }).toString()}`;
}

/** Texto normalizado de búsqueda: espacios colapsados y recortado. */
export function normalizeQuery(q: string): string {
  return q.replace(/\s+/g, " ").trim();
}

export const canSearch = (q: string): boolean => normalizeQuery(q).length >= QUERY_MIN;
export const canSearchFallback = (q: string): boolean =>
  normalizeQuery(q).length >= FALLBACK_QUERY_MIN;

/**
 * Separa "Marca Nombre" sin saber dónde acaba la marca: se usa solo para precargar la alta manual.
 * Primera palabra = marca, resto = nombre (el usuario lo corrige). Si hay una sola palabra va al nombre.
 */
export function guessMarcaNombre(q: string): { marca: string; nombre: string } {
  const t = normalizeQuery(q);
  const i = t.indexOf(" ");
  if (i === -1) return { marca: "", nombre: t };
  return { marca: t.slice(0, i), nombre: t.slice(i + 1) };
}
