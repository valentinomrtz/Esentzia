import { estacionSchema, etiquetaOcasionSchema, momentoSchema } from "./enums";
import { familiaOlfativaSchema } from "./familia";
import { z } from "./zod";

export const ESTADOS_COLECCION = ["activos", "archivados", "todos"] as const;
export const ORDENES_COLECCION = ["recientes", "nombre", "valoracion"] as const;

export const FILTRO_TEXTO_MAX = 100;

/** Primer valor si llega repetido (`?q=a&q=b`), vacío → undefined. */
const primero = (v: unknown) => {
  const x = Array.isArray(v) ? v[0] : v;
  if (typeof x !== "string") return x;
  const t = x.trim();
  return t === "" ? undefined : t;
};

/** Cualquier valor inválido se descarta (undefined) en lugar de fallar: la URL es del usuario. */
const tolerante = <T extends z.ZodType>(schema: T) =>
  z.preprocess(primero, schema.optional()).catch(undefined);

/**
 * Filtros de la vista de colección, parseados desde `searchParams` de forma tolerante:
 * nunca lanza; los valores no válidos se ignoran y se aplican los valores por defecto.
 */
export const collectionFiltersSchema = z.object({
  /** Búsqueda en marca o nombre (ilike, con comodines escapados). */
  q: tolerante(z.string().max(FILTRO_TEXTO_MAX)),
  /** Slug de familia (o texto libre de fichas antiguas; se normaliza igual que al guardar). */
  familia: tolerante(familiaOlfativaSchema.pipe(z.string())),
  estacion: tolerante(estacionSchema),
  momento: tolerante(momentoSchema),
  ocasion: tolerante(etiquetaOcasionSchema),
  /** Valoración personal mínima (1-5). */
  valoracion: tolerante(z.coerce.number().int().min(1).max(5)),
  estado: z.preprocess(primero, z.enum(ESTADOS_COLECCION)).catch("activos"),
  orden: z.preprocess(primero, z.enum(ORDENES_COLECCION)).catch("recientes"),
});

export type CollectionFilters = z.output<typeof collectionFiltersSchema>;
/** Filtros parciales (p. ej. construidos en código); se completan con los valores por defecto. */
export type CollectionFiltersInput = Partial<CollectionFilters>;

type SearchParamsLike =
  URLSearchParams | Record<string, string | string[] | undefined> | null | undefined;

/** Parsea `searchParams` (objeto de Next o URLSearchParams). Nunca lanza. */
export function parseCollectionFilters(params: SearchParamsLike): CollectionFilters {
  const obj: Record<string, unknown> = {};
  if (params instanceof URLSearchParams) {
    for (const key of new Set(params.keys())) obj[key] = params.getAll(key);
  } else if (params && typeof params === "object") {
    Object.assign(obj, params);
  }
  return collectionFiltersSchema.parse(obj);
}

/** Inverso de `parseCollectionFilters`: omite valores vacíos y los valores por defecto. */
export function collectionFiltersToSearchParams(filters: Partial<CollectionFilters>) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    if (key === "estado" && value === "activos") continue;
    if (key === "orden" && value === "recientes") continue;
    sp.set(key, String(value));
  }
  return sp;
}
