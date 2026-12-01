// Contrato común de los proveedores de datos de perfumes (Scento, Fragella...).
// Las implementaciones HTTP viven en lib/providers/<proveedor>.ts (solo servidor).
// Todo lo que sale de un proveedor está ya normalizado al esquema interno.
import type { Estacion, Fuente, Momento } from "@/lib/schemas/enums";
import type { FragranceInsertData } from "@/lib/schemas/fragrance";
import type { FamiliaSlug } from "./families";

/** Fuentes que son proveedores externos (todas menos `manual`). */
export type FuenteProveedor = Exclude<Fuente, "manual">;

/** Resultado de búsqueda: lo justo para pintar la lista (marca, nombre, año, notas). */
export type ProviderSearchResult = {
  /** Identificador estable en el proveedor; se pasa tal cual a `getById`. */
  id_externo: string;
  marca: string;
  nombre: string;
  anio: number | null;
  /** Slug de la taxonomía interna (lib/providers/families.ts) o null si no se reconoce. */
  familia: FamiliaSlug | null;
  /** Notas destacadas para la tarjeta (puede ir vacío: Scento no las da en la búsqueda). */
  notas_principales: string[];
  fuente: FuenteProveedor;
  /** Enlace https a la ficha pública en el proveedor, si existe. */
  url_fuente: string | null;
  /**
   * Ficha completa si la búsqueda ya la trae (Fragella devuelve objetos completos).
   * Si está presente, el llamador puede guardarla sin gastar otra petición en `getById`.
   */
  ficha?: NormalizedFragrance;
};

export type ProviderSearchPage = {
  results: ProviderSearchResult[];
  /** Valor opaco para pedir la página siguiente; null/undefined si no hay más. */
  continuation?: string | null;
  /** Total de coincidencias si el proveedor lo informa. */
  total?: number;
};

/** Sugerencias para precargar el formulario del ítem de colección (no van a `fragrances`). */
export type SugerenciasEtiquetas = {
  estaciones: Estacion[];
  momentos: Momento[];
};

/**
 * Ficha normalizada. Los campos de `fragrances` son exactamente los de `FragranceInsertData`
 * (salida de `fragranceInsertSchema`), con `fuente` e `id_externo` obligatorios.
 * Extra (no se guardan en `fragrances`): `atribucion` y `sugerencias`.
 * Las imágenes no vienen del proveedor (Fragella no permite re-alojarlas; Scento no tiene).
 */
export type NormalizedFragrance = Omit<
  FragranceInsertData,
  | "fuente"
  | "id_externo"
  | "url_fuente"
  | "imagen_path"
  | "imagen_thumb_path"
  | "imagen_origen"
  | "imagen_atribucion"
> & {
  fuente: FuenteProveedor;
  id_externo: string;
  url_fuente: string | null;
  /** Texto de atribución que exige la fuente, p. ej. "Scento Perfume API, scento.com". */
  atribucion: string;
  sugerencias: SugerenciasEtiquetas;
};

export type ProviderRequestOptions = {
  /** Para cancelar la petición (timeout del llamador o navegación). */
  signal?: AbortSignal;
};

export type ProviderSearchOptions = ProviderRequestOptions & {
  /** Valor devuelto en `ProviderSearchPage.continuation` para la página siguiente. */
  continuation?: string;
};

/**
 * Proveedor de datos de perfumes. Contrato de errores: cualquier fallo se lanza como
 * `ProviderError` (lib/providers/errors.ts); nunca devuelve datos sin validar.
 * - `search` con una consulta sin resultados devuelve `{ results: [] }` (no es error).
 * - `getById` con un id inexistente lanza `ProviderError("not_found")`.
 */
export interface FragranceProvider {
  readonly id: FuenteProveedor;
  search(query: string, opts?: ProviderSearchOptions): Promise<ProviderSearchPage>;
  getById(externalId: string, opts?: ProviderRequestOptions): Promise<NormalizedFragrance>;
}

/** Atribución por proveedor (pantalla de créditos y fichas cacheadas sin texto propio). */
export const ATRIBUCION_PROVEEDOR: Record<FuenteProveedor, { texto: string; url: string | null }> =
  {
    scento: { texto: "Scento Perfume API, scento.com", url: "https://www.scento.com" },
    fragella: { texto: "Datos de Fragella API, fragella.com", url: "https://fragella.com" },
    // Sin implementar: completar con su documentación si se añade.
    perfume_picks: { texto: "Perfume Picks", url: null },
  };
