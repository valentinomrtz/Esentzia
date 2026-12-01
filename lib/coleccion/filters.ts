// URLs y chips de filtros de la colección (lógica pura; los valores viven en la URL).
import { esColeccion } from "@/lib/i18n/coleccion";
import { familiaLabel } from "@/lib/providers/families";
import { collectionFiltersToSearchParams } from "@/lib/schemas/constants";
import type { CollectionFilters } from "@/lib/schemas/collection-filters";
import { estacionLabel, momentoLabel, ocasionLabel } from "./labels";

export const VISTAS = ["grid", "lista"] as const;
export type Vista = (typeof VISTAS)[number];

export function parseVista(value: string | string[] | undefined): Vista {
  const v = Array.isArray(value) ? value[0] : value;
  return v === "lista" ? "lista" : "grid";
}

/** `/coleccion?...` con los filtros y la vista (se omiten los valores por defecto). */
export function buildCollectionHref(filters: Partial<CollectionFilters>, vista: Vista): string {
  const sp = collectionFiltersToSearchParams(filters);
  if (vista === "lista") sp.set("vista", "lista");
  const qs = sp.toString();
  return qs ? `/coleccion?${qs}` : "/coleccion";
}

type FilterKey = "q" | "familia" | "estacion" | "momento" | "ocasion" | "valoracion" | "estado";

export type ActiveFilter = {
  key: FilterKey;
  /** Texto del chip, p. ej. "Estación: Verano". */
  label: string;
  /** Filtros resultantes al quitar este. */
  without: Partial<CollectionFilters>;
};

/** Filtros activos (todos los visibles como chip, incluida la búsqueda de texto y el estado). */
export function activeFilters(f: CollectionFilters): ActiveFilter[] {
  const c = esColeccion;
  const out: ActiveFilter[] = [];
  const add = (key: FilterKey, label: string) =>
    out.push({ key, label, without: { ...f, [key]: undefined } });
  if (f.q) add("q", `“${f.q}”`);
  if (f.familia) add("familia", `${c.familia}: ${familiaLabel(f.familia) ?? f.familia}`);
  if (f.estacion) add("estacion", `${c.estacion}: ${estacionLabel(f.estacion)}`);
  if (f.momento) add("momento", `${c.momento}: ${momentoLabel(f.momento)}`);
  if (f.ocasion) add("ocasion", `${c.ocasion}: ${ocasionLabel(f.ocasion)}`);
  if (f.valoracion) add("valoracion", `${c.valoracion}: ${c.valoracionDesde(f.valoracion)}`);
  if (f.estado !== "activos") {
    out.push({
      key: "estado",
      label: `${c.estado}: ${c.estados[f.estado]}`,
      without: { ...f, estado: "activos" },
    });
  }
  return out;
}

/** Nº de filtros del panel (todo salvo la búsqueda de texto, que tiene su propio campo). */
export function countPanelFilters(f: CollectionFilters): number {
  return activeFilters(f).filter((a) => a.key !== "q").length;
}

/** Filtros sin nada activo salvo (opcionalmente) orden. */
export function clearedFilters(f: CollectionFilters): Partial<CollectionFilters> {
  return { orden: f.orden };
}

export function hasActiveFilters(f: CollectionFilters): boolean {
  return activeFilters(f).length > 0;
}

/** Construye filtros desde un FormData del panel (valores vacíos = sin filtro). */
export function filtersFromForm(
  data: Record<string, FormDataEntryValue | null | undefined>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === "string" && v.trim() !== "") out[k] = v.trim();
  }
  return out;
}
