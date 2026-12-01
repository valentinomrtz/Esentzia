"use client";

import { ChevronRight, Heart, LoaderCircle, Search, SearchX, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { anadirDeseoDesdeBusquedaAction } from "@/app/(app)/deseos/actions";
import {
  saveProviderFragrance,
  searchFallback,
  searchFragrances,
} from "@/app/(app)/coleccion/provider-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  canSearch,
  canSearchFallback,
  datosHref,
  manualHref,
  normalizeQuery,
} from "@/lib/nuevo/flow";
import {
  initialSearchState,
  needsFallbackConfirm,
  searchReducer,
  searchView,
} from "@/lib/nuevo/search-state";
import { familiaLabel } from "@/lib/providers/families";
import type { ProviderSearchResult } from "@/lib/providers/types";
import { esNuevo } from "@/lib/i18n/nuevo";
import { esLista } from "@/lib/i18n/lista";
import { esComun } from "@/lib/i18n/comun";

const t = esNuevo;
const DEBOUNCE_MS = 350;

function ResultRow({
  result,
  busy,
  disabled,
  onPick,
  wishState,
  onWish,
}: {
  result: ProviderSearchResult;
  busy: boolean;
  disabled: boolean;
  onPick: () => void;
  wishState?: "busy" | "done";
  onWish?: () => void;
}) {
  const familia = familiaLabel(result.familia);
  const notas = result.notas_principales.slice(0, 4);
  const meta = [result.anio ? String(result.anio) : null, familia].filter(Boolean).join(" · ");
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        disabled={disabled}
        aria-label={t.elegir(result.marca, result.nombre)}
        className="border-border bg-card hover:border-brass focus-visible:ring-ring/50 flex min-h-16 w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:ring-3 disabled:opacity-60"
      >
        <span className="min-w-0 flex-1 space-y-1">
          <span className="label-caps text-brass-text block truncate">{result.marca}</span>
          <span className="block font-serif text-2xl leading-tight font-medium">
            {result.nombre}
          </span>
          {meta ? <span className="text-muted-foreground block text-sm">{meta}</span> : null}
          {notas.length > 0 ? (
            <span className="text-muted-foreground block text-sm">{notas.join(" · ")}</span>
          ) : null}
        </span>
        {busy ? (
          <LoaderCircle
            aria-hidden
            className="text-muted-foreground size-5 shrink-0 animate-spin"
          />
        ) : (
          <ChevronRight
            aria-hidden
            strokeWidth={1.5}
            className="text-muted-foreground size-5 shrink-0"
          />
        )}
      </button>
      {onWish && result.fuente !== "perfume_picks" ? (
        <Button
          type="button"
          variant="ghost"
          className="mt-1"
          disabled={wishState !== undefined}
          onClick={onWish}
        >
          {wishState === "busy" ? (
            <LoaderCircle aria-hidden className="animate-spin" />
          ) : (
            <Heart aria-hidden strokeWidth={1.5} />
          )}
          {wishState === "done"
            ? esLista.anadidoDeseo
            : wishState === "busy"
              ? esLista.anadiendoDeseo
              : esLista.anadirDeseo}
          <span className="sr-only">
            {" "}
            {result.marca} {result.nombre}
          </span>
        </Button>
      ) : null}
    </li>
  );
}

function ResultSkeletons() {
  return (
    <ul aria-hidden className="space-y-3">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="border-border space-y-2 rounded-xl border p-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </li>
      ))}
    </ul>
  );
}

export function BuscadorPerfumes({ initialQuery = "" }: { initialQuery?: string }) {
  const router = useRouter();
  const [state, dispatch] = useReducer(searchReducer, initialQuery, (q) => ({
    ...initialSearchState(q),
    phase: canSearch(q) ? ("typing" as const) : ("idle" as const),
  }));
  const [saving, setSaving] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [wish, setWish] = useState<Record<string, "busy" | "done">>({});
  const [confirming, setConfirming] = useState(false);
  const [retry, setRetry] = useState(0);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });

  const query = normalizeQuery(state.query);

  // Búsqueda con debounce. Si la consulta cambia, el reducer descarta la respuesta anterior.
  useEffect(() => {
    if (!canSearch(query)) return;
    const timer = setTimeout(async () => {
      dispatch({ type: "searchStart", query });
      const res = await searchFragrances({ query });
      if (res.ok) {
        dispatch({
          type: "searchDone",
          query,
          results: res.page.results,
          continuation: res.page.continuation,
          fuente: res.fuente,
          fallbackDisponible: res.fallbackDisponible,
          cuota: res.cuotaFallback,
        });
      } else {
        dispatch({ type: "searchError", query, error: { code: res.code, message: res.message } });
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, retry]);

  // La consulta queda en la URL (sin navegar) para que recargar conserve la búsqueda.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url);
  }, [query]);

  const loadMore = useCallback(async () => {
    const { continuation } = stateRef.current;
    if (!continuation) return;
    dispatch({ type: "moreStart", query });
    const res = await searchFragrances({ query, continuation });
    if (res.ok) {
      dispatch({
        type: "moreDone",
        query,
        results: res.page.results,
        continuation: res.page.continuation,
      });
    } else {
      dispatch({ type: "moreError", query, error: { code: res.code, message: res.message } });
    }
  }, [query]);

  const runFallback = useCallback(async () => {
    setConfirming(false);
    dispatch({ type: "fallbackStart", query });
    const res = await searchFallback({ query });
    if (res.ok) {
      dispatch({
        type: "fallbackDone",
        query,
        results: res.page.results,
        fuente: res.fuente,
        cuota: res.cuota,
      });
    } else {
      dispatch({ type: "fallbackError", query, error: { code: res.code, message: res.message } });
    }
  }, [query]);

  async function pick(r: ProviderSearchResult) {
    const key = `${r.fuente}:${r.id_externo}`;
    setSaving(key);
    setSaveError(null);
    const res = await saveProviderFragrance({ fuente: r.fuente, idExterno: r.id_externo });
    if (!res.ok) {
      setSaving(null);
      setSaveError(res.message || t.errorGuardar);
      return;
    }
    if (r.fuente === "perfume_picks") {
      setSaving(null);
      return;
    }
    router.push(
      datosHref(
        res.fragranceId,
        { fuente: r.fuente, idExterno: r.id_externo },
        false,
        res.sugerencias,
      ),
    );
  }

  async function addWish(r: ProviderSearchResult) {
    const key = `${r.fuente}:${r.id_externo}`;
    if (r.fuente === "perfume_picks") return;
    setSaveError(null);
    setWish((w) => ({ ...w, [key]: "busy" }));
    const res = await anadirDeseoDesdeBusquedaAction({
      marca: r.marca,
      nombre: r.nombre,
      fuente: r.fuente,
      idExterno: r.id_externo,
      urlFuente: r.url_fuente,
      familia: r.familia,
    });
    if (res.ok) {
      setWish((w) => ({ ...w, [key]: "done" }));
    } else {
      setWish((w) => Object.fromEntries(Object.entries(w).filter(([k]) => k !== key)));
      setSaveError(res.message || esLista.errorDeseo);
    }
  }

  const view = searchView(state);
  const atribucion = state.fuente
    ? `${t.datosDe} ${state.fuente === "fragella" ? "Fragella" : "Scento"}`
    : null;
  const fallbackUsable = state.fallbackDisponible && !state.usedFallback;

  const manualLink = (
    <Button asChild variant="outline" size="lg">
      <Link href={manualHref(query)}>{t.anadirManual}</Link>
    </Button>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="buscar-perfume" className="label-caps text-muted-foreground">
          {t.buscarLabel}
        </Label>
        <div className="relative">
          <Search
            aria-hidden
            strokeWidth={1.5}
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
          />
          <Input
            id="buscar-perfume"
            type="text"
            inputMode="search"
            role="searchbox"
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            maxLength={100}
            value={state.query}
            placeholder={t.buscarPlaceholder}
            onChange={(e) =>
              dispatch({
                type: "typed",
                query: e.target.value,
                canSearch: canSearch(e.target.value),
              })
            }
            className="h-14 pl-12 font-serif text-2xl md:text-2xl"
          />
        </div>
        {view === "idle" && state.query.trim() !== "" ? (
          <p className="text-muted-foreground text-sm">{t.escribeMas}</p>
        ) : null}
      </div>

      <div aria-live="polite" className="space-y-4">
        {saveError ? (
          <p role="alert" className="text-destructive-text text-sm">
            {saveError}
          </p>
        ) : null}

        {view === "typing" || view === "loading" ? (
          <>
            <p className="sr-only">{t.buscando}</p>
            <ResultSkeletons />
          </>
        ) : null}

        {view === "error" && state.error ? (
          <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center">
            <TriangleAlert aria-hidden strokeWidth={1.25} className="text-brass-text size-9" />
            <h2 className="font-serif text-2xl font-semibold">{t.errorTitulo}</h2>
            <p className="text-muted-foreground max-w-sm text-sm">{state.error.message}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button variant="outline" size="lg" onClick={() => setRetry((n) => n + 1)}>
                {t.reintentar}
              </Button>
              {manualLink}
            </div>
          </div>
        ) : null}

        {view === "results" ? (
          <>
            <h2 className="sr-only">{t.resultados}</h2>
            <ul className="space-y-3">
              {state.results.map((r) => {
                const key = `${r.fuente}:${r.id_externo}`;
                return (
                  <ResultRow
                    key={key}
                    result={r}
                    busy={saving === key}
                    disabled={saving !== null}
                    onPick={() => pick(r)}
                    wishState={wish[key]}
                    onWish={() => addWish(r)}
                  />
                );
              })}
            </ul>
            {state.continuation ? (
              <div className="flex justify-center">
                <Button variant="outline" onClick={loadMore} disabled={state.loadingMore}>
                  {state.loadingMore ? t.cargandoMas : t.verMas}
                </Button>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2">
              <p className="text-muted-foreground text-sm">
                {t.noAparece}{" "}
                <Link
                  href={manualHref(query)}
                  className="text-foreground inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {t.anadirManual}
                </Link>
              </p>
              {atribucion ? <p className="text-muted-foreground text-xs">{atribucion}</p> : null}
            </div>
          </>
        ) : null}

        {view === "empty" ? (
          <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center">
            <SearchX aria-hidden strokeWidth={1.25} className="text-brass-text size-9" />
            <h2 className="font-serif text-2xl font-semibold">
              {state.usedFallback ? t.vacioTituloFragella : t.vacioTitulo}
            </h2>
            <p className="text-muted-foreground max-w-sm text-sm">{t.vacioTexto}</p>
            <div className="mt-2 flex w-full max-w-sm flex-col gap-3">
              {fallbackUsable ? (
                <div className="space-y-2">
                  {confirming ? (
                    <div className="space-y-3">
                      <p className="text-sm">{t.confirmarFragella}</p>
                      <div className="flex gap-3">
                        <Button className="flex-1" onClick={runFallback}>
                          {t.confirmarSi}
                        </Button>
                        <Button
                          className="flex-1"
                          variant="outline"
                          onClick={() => setConfirming(false)}
                        >
                          {esComun.cancelar}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      size="lg"
                      className="w-full"
                      disabled={state.loadingFallback || !canSearchFallback(query)}
                      onClick={() =>
                        needsFallbackConfirm(state.cuota) ? setConfirming(true) : runFallback()
                      }
                    >
                      {state.loadingFallback ? (
                        <LoaderCircle aria-hidden className="animate-spin" />
                      ) : null}
                      {state.loadingFallback ? t.buscandoFragella : t.buscarFragella}
                    </Button>
                  )}
                  {!canSearchFallback(query) ? (
                    <p className="text-muted-foreground text-xs">{t.fragellaMinimo}</p>
                  ) : null}
                  {state.cuota ? (
                    <p className="text-muted-foreground text-xs">
                      {t.cuota(state.cuota.restantes, state.cuota.limite)}
                    </p>
                  ) : null}
                </div>
              ) : null}
              {manualLink}
            </div>
          </div>
        ) : null}

        {state.notice ? (
          <p role="alert" className="text-destructive-text text-sm">
            {state.notice.message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
