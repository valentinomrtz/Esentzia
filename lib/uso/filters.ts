// Filtros de la línea de tiempo (lógica pura): URL <-> filtros validados. Tolerante: lo no válido se ignora.
import { fechaSchema, idSchema } from "@/lib/schemas/common";

export type UsageFilters = {
  /** AAAA-MM-DD, inclusive. */
  desde?: string;
  hasta?: string;
  collectionItemId?: string;
  ocasion?: string;
  valoracionMin?: number;
  limit?: number;
};

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined): string | undefined =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

export const USAGE_LIMIT_DEFAULT = 300;
export const USAGE_LIMIT_MAX = 1000;

/** Parsea los parámetros de la URL (`desde`, `hasta`, `item`, `ocasion`, `min`). */
export function parseUsageFilters(raw: Raw): UsageFilters {
  const out: UsageFilters = {};
  const desde = fechaSchema.safeParse(first(raw.desde));
  if (desde.success) out.desde = desde.data;
  const hasta = fechaSchema.safeParse(first(raw.hasta));
  if (hasta.success) out.hasta = hasta.data;
  if (out.desde && out.hasta && out.desde > out.hasta) {
    [out.desde, out.hasta] = [out.hasta, out.desde];
  }
  const item = idSchema.safeParse(first(raw.item));
  if (item.success) out.collectionItemId = item.data;
  const ocasion = first(raw.ocasion);
  if (ocasion) out.ocasion = ocasion.slice(0, 40).toLowerCase();
  const min = Number(first(raw.min));
  if (Number.isInteger(min) && min >= 1 && min <= 5) out.valoracionMin = min;
  return out;
}

/** Filtros → query string (sin `?`). */
export function usageFiltersToSearch(f: UsageFilters): string {
  const p = new URLSearchParams();
  if (f.desde) p.set("desde", f.desde);
  if (f.hasta) p.set("hasta", f.hasta);
  if (f.collectionItemId) p.set("item", f.collectionItemId);
  if (f.ocasion) p.set("ocasion", f.ocasion);
  if (f.valoracionMin) p.set("min", String(f.valoracionMin));
  return p.toString();
}

export const historialHref = (f: UsageFilters = {}): string => {
  const q = usageFiltersToSearch(f);
  return q ? `/registrar/historial?${q}` : "/registrar/historial";
};

export const hayFiltros = (f: UsageFilters): boolean => usageFiltersToSearch(f) !== "";
