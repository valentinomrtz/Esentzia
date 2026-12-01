import type { Metadata } from "next";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { ArchiveButton } from "@/components/coleccion/ItemActions";
import { CollectionItemForm } from "@/components/coleccion/CollectionItemForm";
import { OlfactoryPyramid } from "@/components/coleccion/OlfactoryPyramid";
import { BuscadorPerfumes } from "@/components/registro/BuscadorPerfumes";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { concentracionLabel } from "@/lib/coleccion/labels";
import { findCollectionItemByFragrance } from "@/lib/db/collection";
import { getFragrance } from "@/lib/db/fragrances";
import { es } from "@/lib/i18n/es";
import { datosHref, parseNuevoParams, type FuenteAlta, type NuevoStep } from "@/lib/nuevo/flow";
import { familiaLabel } from "@/lib/providers/families";
import { getProviderDetail } from "../provider-actions";
import { continuarDesdeVistaPreviaAction } from "./preview-actions";
import { crearItemAction, descartarFichaManualAction } from "./actions";

export const metadata: Metadata = { title: es.nuevo.titulo };

const t = es.nuevo;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<NuevoSkeleton />}>
      <Nuevo searchParams={searchParams} />
    </Suspense>
  );
}

function NuevoSkeleton() {
  return (
    <div aria-busy="true" className="space-y-6">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-12 w-2/3" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

function Cabecera({
  titulo,
  subtitulo,
  back,
}: {
  titulo: string;
  subtitulo: string;
  back: string;
}) {
  return (
    <>
      <Link
        href={back}
        className="text-muted-foreground hover:text-foreground -ml-1 inline-flex min-h-11 items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
        {back === "/coleccion" ? t.volverColeccion : t.buscarOtra}
      </Link>
      <header className="animate-enter mt-2 mb-8 md:mb-10">
        <h1 className="font-serif text-4xl leading-tight font-medium tracking-tight md:text-5xl">
          {titulo}
        </h1>
        <p className="text-muted-foreground mt-2 text-base">{subtitulo}</p>
      </header>
    </>
  );
}

async function Nuevo({ searchParams }: { searchParams: SearchParams }) {
  const step = parseNuevoParams(await searchParams);
  if (step.paso === "buscar") {
    return (
      <div className="max-w-2xl">
        <Cabecera titulo={t.titulo} subtitulo={t.subtitulo} back="/coleccion" />
        <BuscadorPerfumes initialQuery={step.q} />
      </div>
    );
  }
  return <PasoDatos step={step} />;
}

function PasoError({ href }: { href: string }) {
  return (
    <div className="max-w-2xl">
      <Cabecera titulo={t.titulo} subtitulo={t.subtitulo} back="/coleccion/nuevo" />
      <EmptyState
        icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
        title={t.errorPasoDatosTitulo}
        description={t.errorPasoDatosTexto}
        action={
          <Button asChild variant="outline">
            <Link href={href}>{es.estados.reintentar}</Link>
          </Button>
        }
      />
    </div>
  );
}

function ResumenPerfume({
  titulo,
  subtitulo,
  back,
  marca,
  nombre,
  meta,
  familia,
  notas,
  children,
}: {
  titulo: string;
  subtitulo: string;
  back: string;
  marca: string;
  nombre: string;
  meta: string;
  familia: string | null | undefined;
  notas: { salida?: string[]; corazon?: string[]; fondo?: string[] };
  children?: React.ReactNode;
}) {
  return (
    <div>
      <Cabecera titulo={titulo} subtitulo={subtitulo} back={back} />
      <Card>
        <CardContent className="space-y-5">
          <div>
            <p className="label-caps text-brass-text">{marca}</p>
            <h2 className="mt-1 font-serif text-3xl leading-tight font-medium">{nombre}</h2>
            {meta ? <p className="text-muted-foreground mt-1 text-sm">{meta}</p> : null}
          </div>
          {familia ? (
            <p className="text-sm">
              <span className="label-caps text-muted-foreground mr-2">{t.familia}</span>
              {familia}
            </p>
          ) : null}
          <OlfactoryPyramid
            salida={notas.salida ?? []}
            corazon={notas.corazon ?? []}
            fondo={notas.fondo ?? []}
          />
          {children}
        </CardContent>
      </Card>
    </div>
  );
}

/** Vista previa de solo lectura: no escribe nada hasta pulsar "Continuar" (POST). */
async function VistaPrevia({
  fuente,
  idExterno,
  error,
}: {
  fuente: FuenteAlta;
  idExterno: string;
  error: boolean;
}) {
  const det = await getProviderDetail({ fuente, idExterno });
  if (!det.ok) return <PasoError href="/coleccion/nuevo" />;
  const f = det.ficha;
  const meta = [concentracionLabel(f.concentracion), f.anio ? String(f.anio) : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="max-w-2xl space-y-6">
      <ResumenPerfume
        titulo={t.paso2Titulo}
        subtitulo={t.vistaPreviaAviso}
        back="/coleccion/nuevo"
        marca={f.marca}
        nombre={f.nombre}
        meta={meta}
        familia={familiaLabel(f.familia_olfativa)}
        notas={{ salida: f.notas_salida, corazon: f.notas_corazon, fondo: f.notas_fondo }}
      >
        <form action={continuarDesdeVistaPreviaAction} className="space-y-3">
          <input type="hidden" name="fuente" value={fuente} />
          <input type="hidden" name="id" value={idExterno} />
          {error ? (
            <p role="alert" className="text-destructive-text text-sm">
              {t.errorContinuar}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full sm:w-auto">
            {t.continuar}
          </Button>
        </form>
      </ResumenPerfume>
    </div>
  );
}

async function PasoDatos({ step }: { step: Extract<NuevoStep, { paso: "datos" }> }) {
  if (step.fragranceId === undefined) {
    return (
      <VistaPrevia fuente={step.fuente} idExterno={step.idExterno} error={Boolean(step.error)} />
    );
  }
  const sugerencias = step.sugerencias;

  const fr = await getFragrance(step.fragranceId);
  if (!fr.ok) return <PasoError href="/coleccion/nuevo" />;
  const f = fr.data;

  // ¿Ya está en la colección (activa o archivada)?
  const dup = await findCollectionItemByFragrance(f.id);
  const existente = dup.ok ? dup.data : null;
  const archivado = existente !== null && !existente.activo;

  const familia = familiaLabel(f.familia_olfativa);
  const meta = [concentracionLabel(f.concentracion), f.anio ? String(f.anio) : null]
    .filter(Boolean)
    .join(" · ");
  const manual = f.fuente === "manual";

  return (
    <div className="max-w-2xl space-y-10">
      <ResumenPerfume
        titulo={t.paso2Titulo}
        subtitulo={t.paso2Subtitulo}
        back={manual ? "/coleccion/nuevo/manual" : "/coleccion/nuevo"}
        marca={f.marca}
        nombre={f.nombre}
        meta={meta}
        familia={familia}
        notas={{ salida: f.notas_salida, corazon: f.notas_corazon, fondo: f.notas_fondo }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={manual ? "/coleccion/nuevo/manual" : "/coleccion/nuevo"}
            className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-sm underline underline-offset-4"
          >
            {t.elegirOtro}
          </Link>
          {manual ? (
            <form action={descartarFichaManualAction.bind(null, f.id)}>
              <button
                type="submit"
                className="text-muted-foreground hover:text-destructive-text min-h-11 text-sm underline underline-offset-4"
              >
                {es.comun.cancelar}
              </button>
            </form>
          ) : null}
        </div>
      </ResumenPerfume>

      {archivado && existente ? (
        <EmptyState
          title={t.archivadoTitulo}
          description={t.archivadoTexto}
          action={
            <div className="flex flex-col gap-3 sm:flex-row">
              <ArchiveButton itemId={existente.id} archived />
              <Button asChild variant="outline">
                <Link href={`/coleccion/${existente.id}`}>{t.verFichaExistente}</Link>
              </Button>
            </div>
          }
        />
      ) : null}

      {existente?.activo && !step.otro ? (
        <EmptyState
          title={t.yaEnColeccionTitulo}
          description={t.yaEnColeccionTexto}
          action={
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href={`/coleccion/${existente.id}`}>{t.verFichaExistente}</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link
                  href={datosHref(
                    f.id,
                    step.fuente && step.idExterno
                      ? { fuente: step.fuente, idExterno: step.idExterno }
                      : undefined,
                    true,
                    sugerencias,
                  )}
                >
                  {t.anadirOtroFrasco}
                </Link>
              </Button>
            </div>
          }
        />
      ) : (
        <CollectionItemForm
          idPrefix="alta"
          sugerencias={sugerencias}
          action={crearItemAction.bind(null, f.id)}
          submitLabel={t.anadir}
          cancelHref="/coleccion"
        />
      )}
    </div>
  );
}
