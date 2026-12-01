// Estado del buscador de perfumes (reducer puro, sin React). Las respuestas de una consulta
// anterior se descartan comparando la consulta normalizada (evita resultados obsoletos).
import type { FuenteProveedor, ProviderSearchResult } from "@/lib/providers/types";
import { normalizeQuery } from "./flow";

export type Cuota = { restantes: number; limite: number };

export type SearchError = { code: string; message: string };

export type SearchPhase = "idle" | "typing" | "loading" | "done" | "error";

export type SearchState = {
  /** Texto tal como lo escribe el usuario. */
  query: string;
  phase: SearchPhase;
  results: ProviderSearchResult[];
  continuation: string | null;
  fuente: FuenteProveedor | null;
  fallbackDisponible: boolean;
  cuota: Cuota | null;
  /** Los resultados actuales vienen del respaldo (Fragella). */
  usedFallback: boolean;
  loadingMore: boolean;
  loadingFallback: boolean;
  /** Error de la búsqueda principal (phase "error") o de "Ver más" / respaldo (aviso). */
  error: SearchError | null;
  notice: SearchError | null;
};

export const initialSearchState = (query = ""): SearchState => ({
  query,
  phase: "idle",
  results: [],
  continuation: null,
  fuente: null,
  fallbackDisponible: false,
  cuota: null,
  usedFallback: false,
  loadingMore: false,
  loadingFallback: false,
  error: null,
  notice: null,
});

export type SearchAction =
  | { type: "typed"; query: string; canSearch: boolean }
  | { type: "searchStart"; query: string }
  | {
      type: "searchDone";
      query: string;
      results: ProviderSearchResult[];
      continuation?: string | null;
      fuente: FuenteProveedor;
      fallbackDisponible: boolean;
      cuota?: Cuota | null;
    }
  | { type: "searchError"; query: string; error: SearchError }
  | { type: "moreStart"; query: string }
  | {
      type: "moreDone";
      query: string;
      results: ProviderSearchResult[];
      continuation?: string | null;
    }
  | { type: "moreError"; query: string; error: SearchError }
  | { type: "fallbackStart"; query: string }
  | {
      type: "fallbackDone";
      query: string;
      results: ProviderSearchResult[];
      fuente: FuenteProveedor;
      cuota: Cuota | null;
    }
  | { type: "fallbackError"; query: string; error: SearchError };

const same = (a: string, b: string) => normalizeQuery(a) === normalizeQuery(b);

/** Une páginas sin duplicar por (fuente, id_externo). */
export function mergeResults(
  current: readonly ProviderSearchResult[],
  incoming: readonly ProviderSearchResult[],
): ProviderSearchResult[] {
  const seen = new Set(current.map((r) => `${r.fuente}:${r.id_externo}`));
  const out = [...current];
  for (const r of incoming) {
    const k = `${r.fuente}:${r.id_externo}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(r);
    }
  }
  return out;
}

export function searchReducer(state: SearchState, action: SearchAction): SearchState {
  if (action.type === "typed") {
    // Cambiar el texto invalida todo lo anterior.
    return {
      ...initialSearchState(action.query),
      phase: action.canSearch ? "typing" : "idle",
      fallbackDisponible: state.fallbackDisponible,
      cuota: state.cuota,
    };
  }
  // El resto de acciones solo valen si siguen refiriéndose a la consulta actual.
  if (!same(action.query, state.query)) return state;

  switch (action.type) {
    case "searchStart":
      return { ...state, phase: "loading", error: null, notice: null };
    case "searchDone":
      return {
        ...state,
        phase: "done",
        results: action.results,
        continuation: action.continuation ?? null,
        fuente: action.fuente,
        fallbackDisponible: action.fallbackDisponible,
        cuota: action.cuota ?? null,
        usedFallback: false,
        error: null,
        notice: null,
      };
    case "searchError":
      return { ...state, phase: "error", error: action.error };
    case "moreStart":
      return { ...state, loadingMore: true, notice: null };
    case "moreDone":
      return {
        ...state,
        loadingMore: false,
        results: mergeResults(state.results, action.results),
        continuation: action.continuation ?? null,
      };
    case "moreError":
      return { ...state, loadingMore: false, notice: action.error };
    case "fallbackStart":
      return { ...state, loadingFallback: true, notice: null };
    case "fallbackDone":
      return {
        ...state,
        loadingFallback: false,
        results: action.results,
        continuation: null,
        fuente: action.fuente,
        cuota: action.cuota,
        usedFallback: true,
        notice: null,
      };
    case "fallbackError":
      return { ...state, loadingFallback: false, notice: action.error };
  }
}

/** Estado visual de la lista: escribiendo, cargando, resultados, vacío o error. */
export type SearchView = "idle" | "typing" | "loading" | "results" | "empty" | "error";

export function searchView(state: SearchState): SearchView {
  switch (state.phase) {
    case "idle":
      return "idle";
    case "typing":
      return "typing";
    case "loading":
      return "loading";
    case "error":
      return "error";
    case "done":
      return state.results.length > 0 ? "results" : "empty";
  }
}

/** ¿Hay que pedir confirmación antes de gastar una búsqueda del respaldo? */
export const FALLBACK_CONFIRM_THRESHOLD = 3;
export const needsFallbackConfirm = (cuota: Cuota | null): boolean =>
  cuota !== null && cuota.restantes <= FALLBACK_CONFIRM_THRESHOLD;
