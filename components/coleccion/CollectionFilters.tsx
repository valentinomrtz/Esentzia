"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { NativeSelect } from "@/components/coleccion/NativeSelect";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildCollectionHref, filtersFromForm, type Vista } from "@/lib/coleccion/filters";
import { estacionLabel, momentoLabel, ocasionLabel } from "@/lib/coleccion/labels";
import { es } from "@/lib/i18n/es";
import { FAMILIAS } from "@/lib/providers/families";
import type { CollectionFilters } from "@/lib/schemas/collection-filters";
import {
  ESTACIONES,
  ESTADOS_COLECCION,
  FILTRO_TEXTO_MAX,
  MOMENTOS,
  OCASIONES_SUGERIDAS,
  ORDENES_COLECCION,
} from "@/lib/schemas/constants";

const c = es.coleccion;

type Props = {
  filters: CollectionFilters;
  vista: Vista;
  /** Nº de filtros del panel activos (para "Filtros (n)"). */
  activeCount: number;
};

/** Campos del panel de filtros (selects nativos: cómodos en móvil y accesibles). */
function PanelFields({
  idPrefix,
  filters,
  onChange,
}: {
  idPrefix: string;
  filters: CollectionFilters;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}) {
  const f = filters;
  // Ocasiones: las sugeridas más la que esté activa si es libre.
  const ocasiones: string[] = [...OCASIONES_SUGERIDAS];
  if (f.ocasion && !ocasiones.includes(f.ocasion)) ocasiones.push(f.ocasion);
  const field = (name: string, label: string, children: React.ReactNode, value: string) => (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={`${idPrefix}-${name}`} className="text-muted-foreground text-xs">
        {label}
      </Label>
      <NativeSelect
        id={`${idPrefix}-${name}`}
        name={name}
        defaultValue={value}
        onChange={onChange}
        className="h-10"
      >
        {children}
      </NativeSelect>
    </div>
  );
  return (
    <>
      {field(
        "familia",
        c.familia,
        <>
          <option value="">{c.todas}</option>
          {FAMILIAS.map((x) => (
            <option key={x.slug} value={x.slug}>
              {x.label}
            </option>
          ))}
          {f.familia && !FAMILIAS.some((x) => x.slug === f.familia) ? (
            <option value={f.familia}>{f.familia}</option>
          ) : null}
        </>,
        f.familia ?? "",
      )}
      {field(
        "estacion",
        c.estacion,
        <>
          <option value="">{c.todas}</option>
          {ESTACIONES.map((x) => (
            <option key={x} value={x}>
              {estacionLabel(x)}
            </option>
          ))}
        </>,
        f.estacion ?? "",
      )}
      {field(
        "momento",
        c.momento,
        <>
          <option value="">{c.todos}</option>
          {MOMENTOS.map((x) => (
            <option key={x} value={x}>
              {momentoLabel(x)}
            </option>
          ))}
        </>,
        f.momento ?? "",
      )}
      {field(
        "ocasion",
        c.ocasion,
        <>
          <option value="">{c.todas}</option>
          {ocasiones.map((x) => (
            <option key={x} value={x}>
              {ocasionLabel(x)}
            </option>
          ))}
        </>,
        f.ocasion ?? "",
      )}
      {field(
        "valoracion",
        c.valoracion,
        <>
          <option value="">{c.cualquiera}</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {c.valoracionDesde(n)}
            </option>
          ))}
        </>,
        f.valoracion ? String(f.valoracion) : "",
      )}
      {field(
        "estado",
        c.estado,
        <>
          {ESTADOS_COLECCION.map((x) => (
            <option key={x} value={x}>
              {c.estados[x]}
            </option>
          ))}
        </>,
        f.estado,
      )}
      {field(
        "orden",
        c.orden,
        <>
          {ORDENES_COLECCION.map((x) => (
            <option key={x} value={x}>
              {c.ordenes[x]}
            </option>
          ))}
        </>,
        f.orden,
      )}
    </>
  );
}

/**
 * Búsqueda y filtros. Todo vive en la URL: cada cambio navega a `/coleccion?...`.
 * Escritorio: fila con selects que aplican al cambiar. Móvil: botón "Filtros (n)" con hoja.
 */
export function CollectionFilters({ filters, vista, activeCount }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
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
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="shrink-0">
              <SlidersHorizontal aria-hidden strokeWidth={1.5} />
              {activeCount > 0 ? `${c.filtros} (${activeCount})` : c.filtros}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-serif text-2xl">{c.filtrosTitulo}</DialogTitle>
              <DialogDescription>{c.filtrosDescripcion}</DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => submit(e, current)} className="grid gap-4">
              <div className="grid grid-cols-2 gap-3">
                <PanelFields idPrefix={`${uid}-m`} filters={filters} />
              </div>
              <DialogFooter className="gap-2">
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => go({ q: filters.q, orden: filters.orden })}
                  >
                    {c.limpiarFiltros}
                  </Button>
                </DialogClose>
                <Button type="submit">{c.aplicar}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
