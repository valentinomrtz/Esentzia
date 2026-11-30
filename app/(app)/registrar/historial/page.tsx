import type { Metadata } from "next";
import { ArrowLeft, CalendarPlus, SearchX, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { HistorialFiltros } from "@/components/uso/HistorialFiltros";
import { UsoEntrada } from "@/components/uso/UsoEntrada";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { listCollection } from "@/lib/db/collection";
import { USAGE_LIST_LIMIT } from "@/lib/db/core/usage";
import { listUsage } from "@/lib/db/usage";
import { es } from "@/lib/i18n/es";
import { getSignedImageUrls } from "@/lib/images/storage";
import { hayFiltros, parseUsageFilters } from "@/lib/uso/filters";
import { agruparPorMesYDia, etiquetaDia, etiquetaMes } from "@/lib/uso/group";

export const metadata: Metadata = { title: es.uso.historialTitulo };

const t = es.uso;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <Link
        href="/registrar"
        className="text-muted-foreground hover:text-foreground -ml-1 inline-flex min-h-11 items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
        {t.volverRegistrar}
      </Link>
      <PageHeader title={t.historialTitulo} subtitle={t.historialSubtitulo} />
      <Suspense fallback={<HistorialSkeleton />}>
        <Historial searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function HistorialSkeleton() {
  return (
    <div aria-busy="true" className="space-y-4">
      <span className="sr-only">{t.cargando}</span>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="size-16 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

async function Historial({ searchParams }: { searchParams: SearchParams }) {
  const filters = parseUsageFilters(await searchParams);
  const [res, col] = await Promise.all([
    listUsage(filters),
    listCollection({ estado: "todos", orden: "nombre" }),
  ]);

  if (!res.ok) {
    return (
      <EmptyState
        icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
        title={t.errorTitulo}
        description={t.errorTexto}
        action={
          <Button asChild variant="outline">
            <Link href="/registrar/historial">{es.estados.reintentar}</Link>
          </Button>
        }
      />
    );
  }

  const perfumes = col.ok
    ? col.data.map((i) => ({ id: i.id, label: `${i.fragrance.marca} ${i.fragrance.nombre}` }))
    : [];
  const urls = await getSignedImageUrls(
    res.data.slice(0, USAGE_LIST_LIMIT).map((u) => u.collection_item.fragrance.imagen_thumb_path),
  );
  const truncado = res.data.length > USAGE_LIST_LIMIT;
  const usos = truncado ? res.data.slice(0, USAGE_LIST_LIMIT) : res.data;
  const grupos = agruparPorMesYDia(usos);

  return (
    <>
      <HistorialFiltros filters={filters} perfumes={perfumes} />
      {res.data.length === 0 ? (
        hayFiltros(filters) ? (
          <EmptyState
            icon={<SearchX strokeWidth={1.25} className="size-10" />}
            title={t.vacioFiltrosTitulo}
            description={t.vacioFiltrosTexto}
            action={
              <Button asChild variant="outline">
                <Link href="/registrar/historial">{t.limpiar}</Link>
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<CalendarPlus strokeWidth={1.25} className="size-10" />}
            title={t.vacioTitulo}
            description={t.vacioTexto}
            action={
              <Button asChild>
                <Link href="/registrar">{es.registrar.titulo}</Link>
              </Button>
            }
          />
        )
      ) : (
        <div className="space-y-10">
          {truncado ? (
            <p role="status" className="text-muted-foreground text-sm">
              {t.historialLimite(USAGE_LIST_LIMIT)}
            </p>
          ) : null}
          {grupos.map((mes) => (
            <section key={mes.mes} aria-labelledby={`mes-${mes.mes}`}>
              <h2 id={`mes-${mes.mes}`} className="font-serif text-3xl font-medium tracking-tight">
                {etiquetaMes(mes.mes)}
              </h2>
              <div className="mt-3 space-y-5">
                {mes.dias.map((dia) => (
                  <div key={dia.fecha}>
                    <h3 className="label-caps text-muted-foreground border-border border-b pb-2">
                      {etiquetaDia(dia.fecha)}
                    </h3>
                    <ul className="divide-border divide-y">
                      {dia.usos.map((u) => {
                        const f = u.collection_item.fragrance;
                        return (
                          <UsoEntrada
                            key={u.id}
                            uso={{
                              id: u.id,
                              fecha: u.fecha,
                              ocasion_texto: u.ocasion_texto,
                              valoracion_del_dia: u.valoracion_del_dia,
                              nota: u.nota,
                              itemId: u.collection_item_id,
                              marca: f.marca,
                              nombre: f.nombre,
                              thumbUrl: f.imagen_thumb_path
                                ? (urls[f.imagen_thumb_path] ?? null)
                                : null,
                              blur: f.imagen_blur,
                            }}
                          />
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
