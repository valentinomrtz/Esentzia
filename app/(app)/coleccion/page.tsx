import type { Metadata } from "next";
import { Download, Layers, Plus, SearchX, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { ActiveFilterChips } from "@/components/coleccion/ActiveFilterChips";
import { CollectionCard, CollectionRow } from "@/components/coleccion/CollectionCard";
import { CollectionFilters } from "@/components/coleccion/CollectionFilters";
import { ColeccionSkeleton } from "@/components/coleccion/ColeccionSkeleton";
import { ViewToggle } from "@/components/coleccion/ViewToggle";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  buildCollectionHref,
  clearedFilters,
  countPanelFilters,
  hasActiveFilters,
  parseVista,
} from "@/lib/coleccion/filters";
import { listCollection } from "@/lib/db/collection";
import { es } from "@/lib/i18n/es";
import { getSignedImageUrls } from "@/lib/images/storage";
import { parseCollectionFilters } from "@/lib/schemas/collection-filters";

export const metadata: Metadata = { title: es.coleccion.titulo };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ColeccionSkeleton />}>
      <Coleccion searchParams={searchParams} />
    </Suspense>
  );
}

async function Coleccion({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const filters = parseCollectionFilters(sp);
  const vista = parseVista(sp.vista);
  const res = await listCollection(filters);

  const addButton = (
    <Button asChild size="lg" className="w-full sm:w-auto">
      <Link href="/coleccion/nuevo">
        <Plus aria-hidden strokeWidth={1.5} />
        {es.coleccion.anadir}
      </Link>
    </Button>
  );

  const header = (count?: number) => (
    <header className="animate-enter mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between md:mb-10">
      <div>
        <h1 className="font-serif text-4xl leading-tight font-medium tracking-tight md:text-5xl">
          {es.coleccion.titulo}
        </h1>
        <p className="text-muted-foreground mt-2 text-base">
          {count === undefined
            ? es.coleccion.subtitulo
            : count === 1
              ? es.coleccion.contador.uno
              : `${count} ${es.coleccion.contador.otros}`}
        </p>
        <Link
          href="/coleccion/exportar"
          className="text-muted-foreground hover:text-foreground -mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm underline-offset-4 hover:underline"
        >
          <Download aria-hidden className="size-4" strokeWidth={1.5} />
          {es.exportar.enlace}
        </Link>
      </div>
      {addButton}
    </header>
  );

  const footer = (
    <p className="mt-12 flex flex-col items-center gap-1 text-center">
      <Link
        href="/estadisticas"
        className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-xs underline-offset-4 hover:underline"
      >
        {es.estadisticas.enlace}
      </Link>
      <Link
        href="/creditos"
        className="text-muted-foreground hover:text-foreground text-xs underline-offset-4 hover:underline"
      >
        {es.coleccion.creditos}
      </Link>
    </p>
  );

  if (!res.ok) {
    return (
      <>
        {header()}
        <EmptyState
          icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
          title={es.coleccion.errorTitulo}
          description={es.coleccion.errorTexto}
          action={
            <Button asChild variant="outline">
              <Link href={buildCollectionHref(filters, vista)}>{es.estados.reintentar}</Link>
            </Button>
          }
        />
      </>
    );
  }

  const items = res.data;
  const filtrando = hasActiveFilters(filters);

  if (items.length === 0 && !filtrando) {
    return (
      <>
        {header(0)}
        <EmptyState
          icon={<Layers strokeWidth={1.25} className="size-10" />}
          title={es.coleccion.vacioTitulo}
          description={es.coleccion.vacioTexto}
          action={addButton}
        />
        {footer}
      </>
    );
  }

  const urls = await getSignedImageUrls(items.map((i) => i.fragrance.imagen_thumb_path));
  const thumb = (path: string | null) => (path ? urls[path] : undefined);

  return (
    <>
      {header(items.length)}
      <div className="space-y-4">
        <CollectionFilters
          filters={filters}
          vista={vista}
          activeCount={countPanelFilters(filters)}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <ActiveFilterChips filters={filters} vista={vista} />
          </div>
          <ViewToggle filters={filters} vista={vista} />
        </div>
      </div>

      <div className="mt-8">
        {items.length === 0 ? (
          <EmptyState
            icon={<SearchX strokeWidth={1.25} className="size-10" />}
            title={es.coleccion.sinResultadosTitulo}
            description={es.coleccion.sinResultadosTexto}
            action={
              <Button asChild variant="outline">
                <Link href={buildCollectionHref(clearedFilters(filters), vista)}>
                  {es.coleccion.limpiarFiltros}
                </Link>
              </Button>
            }
          />
        ) : vista === "lista" ? (
          <ul className="divide-border divide-y">
            {items.map((item) => (
              <CollectionRow
                key={item.id}
                item={item}
                thumbUrl={thumb(item.fragrance.imagen_thumb_path)}
              />
            ))}
          </ul>
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
            {items.map((item, i) => (
              <CollectionCard
                key={item.id}
                item={item}
                thumbUrl={thumb(item.fragrance.imagen_thumb_path)}
                priority={i < 2}
              />
            ))}
          </ul>
        )}
      </div>
      {footer}
    </>
  );
}
