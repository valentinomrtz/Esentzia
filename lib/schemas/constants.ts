// Constantes de los contratos SIN dependencia de Zod: las importan componentes de cliente y así
// el bundle del navegador no incluye Zod (~390 KB). `enums.ts` y `collection-filters.ts` las
// reexportan, de modo que el resto del código no cambia.
import type { CollectionFilters } from "./collection-filters";

// Mismos valores que los enums de Postgres (un test los compara con `Constants` generado).
export const CONCENTRACIONES = ["edc", "edt", "edp", "parfum", "extrait", "otro"] as const;
export const FUENTES = ["scento", "fragella", "perfume_picks", "manual"] as const;
export const ESTACIONES = ["primavera", "verano", "otono", "invierno"] as const;
export const MOMENTOS = ["dia", "noche"] as const;
export const ESTADOS_DESEO = ["deseado", "comprado", "descartado"] as const;
export const IMAGEN_ORIGENES = ["proveedor", "subida", "url"] as const;
export const GENEROS_PERCIBIDOS = ["masculino", "femenino", "unisex"] as const;

/**
 * Ocasiones sugeridas en la interfaz. La lista es extensible: `etiquetas_ocasion`
 * acepta cualquier texto corto normalizado (ver `etiquetaOcasionSchema`).
 */
export const OCASIONES_SUGERIDAS = [
  "diario",
  "trabajo",
  "cita",
  "formal",
  "informal",
  "fiesta",
  "deporte",
  "viaje",
  "evento",
  "casa",
] as const;

export const ESTADOS_COLECCION = ["activos", "archivados", "todos"] as const;
export const ORDENES_COLECCION = ["recientes", "nombre", "valoracion"] as const;

export const FILTRO_TEXTO_MAX = 100;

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
