"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useId, useTransition, type FormEvent } from "react";
import { PanelFields } from "@/components/coleccion/FilterFields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLazyDialog } from "@/components/ui/lazy-dialog";
import { buildCollectionHref, filtersFromForm, type Vista } from "@/lib/coleccion/filters";
import { esColeccion } from "@/lib/i18n/coleccion";
import type { CollectionFilters } from "@/lib/schemas/collection-filters";
import { FILTRO_TEXTO_MAX } from "@/lib/schemas/constants";

// La hoja de filtros (Radix Dialog) no hace falta para el primer pintado: se carga al abrirla.
const loadFiltersDialog = () => import("@/components/coleccion/FiltersDialog");
const FiltersDialog = dynamic(loadFiltersDialog, { ssr: false });

const c = esColeccion;

type Props = {
  filters: CollectionFilters;
  vista: Vista;
  /** Nº de filtros del panel activos (para "Filtros (n)"). */
  activeCount: number;
};

/**
 * Búsqueda y filtros. Todo vive en la URL: cada cambio navega a `/coleccion?...`.
 * Escritorio: fila con selects que aplican al cambiar. Móvil: botón "Filtros (n)" con hoja.
 */
export function CollectionFilters({ filters, vista, activeCount }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { open, setOpen, mounted, triggerRef, openDialog, restoreFocus } = useLazyDialog();
  const uid = useId();

  function go(next: Partial<CollectionFilters>) {
    // Sin validar aquí (evita llevar Zod al cliente): la página valida `searchParams` al cargar
    // y descarta los valores no válidos.
    startTransition(() => router.push(buildCollectionHref(next, vista)));
  }

  function submit(e: FormEvent<HTMLFormElement>, extra: Record<string, string> = {}) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const raw = filtersFromForm({
      q: fd.get("q") ?? extra.q,
      familia: fd.get("familia") ?? extra.familia,
      estacion: fd.get("estacion") ?? extra.estacion,
      momento: fd.get("momento") ?? extra.momento,
      ocasion: fd.get("ocasion") ?? extra.ocasion,
      valoracion: fd.get("valoracion") ?? extra.valoracion,
      estado: fd.get("estado") ?? extra.estado,
      orden: fd.get("orden") ?? extra.orden,
    });
    go(raw as Partial<CollectionFilters>);
    setOpen(false);
  }

  // Valores actuales como respaldo de los campos que no están en el formulario enviado.
  const current: Record<string, string> = filtersFromForm({
    q: filters.q,
    familia: filters.familia,
    estacion: filters.estacion,
    momento: filters.momento,
    ocasion: filters.ocasion,
    valoracion: filters.valoracion ? String(filters.valoracion) : undefined,
    estado: filters.estado,
    orden: filters.orden,
  });

  const searchField = (
    <div className="relative min-w-0 flex-1">
      <Label htmlFor={`${uid}-q`} className="sr-only">
        {c.buscar}
      </Label>
      <Search
        aria-hidden
        strokeWidth={1.5}
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
      />
      <Input
        id={`${uid}-q`}
        name="q"
        type="search"
        enterKeyHint="search"
        maxLength={FILTRO_TEXTO_MAX}
        defaultValue={filters.q ?? ""}
        placeholder={c.buscarPlaceholder}
        className="pl-9"
      />
    </div>
  );

  return (
    <div className="space-y-3" aria-busy={pending}>
      {/* Escritorio: búsqueda + filtros en una fila que se aplica al cambiar un select. */}
      <form
        role="search"
        aria-label={c.filtrosTitulo}
        onSubmit={(e) => submit(e, current)}
        className="hidden md:block"
        key={`d-${JSON.stringify(current)}`}
      >
        <div className="flex gap-2">
          {searchField}
          <Button type="submit" variant="secondary">
            {c.buscarBoton}
          </Button>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-3">
          <PanelFields
            idPrefix={`${uid}-d`}
            filters={filters}
            onChange={(e) => e.currentTarget.form?.requestSubmit()}
          />
        </div>
      </form>

      {/* Móvil: búsqueda siempre visible; el resto, en una hoja. */}
      <div className="flex gap-2 md:hidden">
        <form
          role="search"
          onSubmit={(e) => submit(e, current)}
          className="flex min-w-0 flex-1"
          key={`m-${filters.q ?? ""}`}
        >
          {searchField}
        </form>
        <Button
          ref={triggerRef}
          type="button"
          variant="outline"
          className="shrink-0"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={openDialog}
          onPointerEnter={loadFiltersDialog}
          onFocus={loadFiltersDialog}
        >
          <SlidersHorizontal aria-hidden strokeWidth={1.5} />
          {activeCount > 0 ? `${c.filtros} (${activeCount})` : c.filtros}
        </Button>
        {mounted ? (
          <FiltersDialog
            open={open}
            onOpenChange={setOpen}
            onCloseAutoFocus={restoreFocus}
            idPrefix={`${uid}-m`}
            filters={filters}
            onSubmit={(e) => submit(e, current)}
            onClear={() => go({ q: filters.q, orden: filters.orden })}
          />
        ) : null}
      </div>
    </div>
  );
}
