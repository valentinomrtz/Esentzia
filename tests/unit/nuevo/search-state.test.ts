import { describe, expect, it } from "vitest";
import {
  initialSearchState,
  mergeResults,
  needsFallbackConfirm,
  searchReducer,
  searchView,
  type SearchAction,
  type SearchState,
} from "@/lib/nuevo/search-state";
import type { ProviderSearchResult } from "@/lib/providers/types";

const r = (
  id: string,
  fuente: ProviderSearchResult["fuente"] = "scento",
): ProviderSearchResult => ({
  id_externo: id,
  marca: "Dior",
  nombre: id,
  anio: null,
  familia: null,
  notas_principales: [],
  fuente,
  url_fuente: null,
});

function run(state: SearchState, ...actions: SearchAction[]) {
  return actions.reduce(searchReducer, state);
}

describe("searchReducer", () => {
  it("texto corto: idle; texto válido: typing", () => {
    const corto = run(initialSearchState(), { type: "typed", query: "a", canSearch: false });
    expect(searchView(corto)).toBe("idle");
    const ok = run(initialSearchState(), { type: "typed", query: "sa", canSearch: true });
    expect(searchView(ok)).toBe("typing");
  });

  it("flujo normal: typing, loading, results", () => {
    const s = run(
      initialSearchState(),
      { type: "typed", query: "sauvage", canSearch: true },
      { type: "searchStart", query: "sauvage" },
    );
    expect(searchView(s)).toBe("loading");
    const done = searchReducer(s, {
      type: "searchDone",
      query: "sauvage",
      results: [r("a")],
      fuente: "scento",
      fallbackDisponible: true,
      cuota: { restantes: 5, limite: 20 },
    });
    expect(searchView(done)).toBe("results");
    expect(done.cuota).toEqual({ restantes: 5, limite: 20 });
  });

  it("descarta respuestas obsoletas (otra consulta)", () => {
    const s = run(
      initialSearchState(),
      { type: "typed", query: "sau", canSearch: true },
      { type: "searchStart", query: "sau" },
      { type: "typed", query: "sauv", canSearch: true },
    );
    const after = searchReducer(s, {
      type: "searchDone",
      query: "sau",
      results: [r("viejo")],
      fuente: "scento",
      fallbackDisponible: false,
    });
    expect(after).toBe(s);
    expect(searchView(after)).toBe("typing");
  });

  it("ignora diferencias de espacios al comparar consultas", () => {
    const s = run(initialSearchState(), { type: "typed", query: "  sa  uv ", canSearch: true });
    const after = searchReducer(s, {
      type: "searchDone",
      query: "sa uv",
      results: [],
      fuente: "scento",
      fallbackDisponible: false,
    });
    expect(searchView(after)).toBe("empty");
  });

  it("error de búsqueda", () => {
    const s = run(
      initialSearchState(),
      { type: "typed", query: "zz", canSearch: true },
      { type: "searchError", query: "zz", error: { code: "rate_limited", message: "Espera" } },
    );
    expect(searchView(s)).toBe("error");
    expect(s.error?.code).toBe("rate_limited");
  });

  it("ver más añade sin duplicar", () => {
    const s = run(
      initialSearchState(),
      { type: "typed", query: "dior", canSearch: true },
      {
        type: "searchDone",
        query: "dior",
        results: [r("a"), r("b")],
        continuation: "c1",
        fuente: "scento",
        fallbackDisponible: false,
      },
      { type: "moreStart", query: "dior" },
      { type: "moreDone", query: "dior", results: [r("b"), r("c")], continuation: null },
    );
    expect(s.results.map((x) => x.id_externo)).toEqual(["a", "b", "c"]);
    expect(s.continuation).toBeNull();
    expect(s.loadingMore).toBe(false);
  });

  it("el respaldo sustituye los resultados y un fallo solo avisa", () => {
    const vacio = run(
      initialSearchState(),
      { type: "typed", query: "xyz", canSearch: true },
      {
        type: "searchDone",
        query: "xyz",
        results: [],
        fuente: "scento",
        fallbackDisponible: true,
        cuota: { restantes: 2, limite: 20 },
      },
    );
    const fallo = searchReducer(vacio, {
      type: "fallbackError",
      query: "xyz",
      error: { code: "quota_exhausted", message: "Sin cuota" },
    });
    expect(searchView(fallo)).toBe("empty");
    expect(fallo.notice?.code).toBe("quota_exhausted");
    const ok = searchReducer(vacio, {
      type: "fallbackDone",
      query: "xyz",
      results: [r("f1", "fragella")],
      fuente: "fragella",
      cuota: { restantes: 1, limite: 20 },
    });
    expect(searchView(ok)).toBe("results");
    expect(ok.usedFallback).toBe(true);
    expect(ok.cuota?.restantes).toBe(1);
  });
});

describe("mergeResults y confirmación", () => {
  it("distingue por fuente", () => {
    expect(mergeResults([r("a")], [r("a", "fragella")])).toHaveLength(2);
  });

  it("pide confirmación con 3 o menos búsquedas", () => {
    expect(needsFallbackConfirm(null)).toBe(false);
    expect(needsFallbackConfirm({ restantes: 4, limite: 20 })).toBe(false);
    expect(needsFallbackConfirm({ restantes: 3, limite: 20 })).toBe(true);
    expect(needsFallbackConfirm({ restantes: 0, limite: 20 })).toBe(true);
  });
});
