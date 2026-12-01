import type { Metadata } from "next";
import { ArrowLeft, History, Pencil, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ChangeImageDialog } from "@/components/coleccion/ChangeImageDialog";
import { FichaSkeleton } from "@/components/coleccion/FichaSkeleton";
import { ArchiveButton, DeleteButton } from "@/components/coleccion/ItemActions";
import { LevelBar } from "@/components/coleccion/LevelBar";
import { OlfactoryPyramid } from "@/components/coleccion/OlfactoryPyramid";
import { RatingStars } from "@/components/coleccion/RatingStars";
import { ScaleMeter } from "@/components/coleccion/ScaleMeter";
import { TagEditor } from "@/components/coleccion/TagEditor";
import { FragranceImage } from "@/components/fragrance/FragranceImage";
import { ImageAttribution } from "@/components/fragrance/ImageAttribution";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import {
  concentracionLabel,
  escalaLabel,
  estacionLabel,
  formatFecha,
  momentoLabel,
  ocasionLabel,
} from "@/lib/coleccion/labels";
import { safeHostname } from "@/lib/coleccion/url";
import { ocasionesVisibles } from "@/lib/coleccion/ocasiones";
import { getCollectionItem } from "@/lib/db/collection";
import { listUsage } from "@/lib/db/usage";
import { es } from "@/lib/i18n/es";
import { getSignedImageUrls } from "@/lib/images/storage";
import { familiaLabel } from "@/lib/providers/families";
import { ATRIBUCION_PROVEEDOR } from "@/lib/providers/types";
import { ESTACIONES, MOMENTOS } from "@/lib/schemas/enums";
import { historialHref } from "@/lib/uso/filters";

export const metadata: Metadata = { title: es.ficha.tituloMeta };

type Params = Promise<{ id: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<FichaSkeleton />}>
      <Ficha params={params} />
    </Suspense>
  );
}

function Seccion({
  titulo,
  children,
  id,
}: {
  titulo: string;
  children: React.ReactNode;
  id: string;
}) {
  return (
    <section aria-labelledby={id} className="space-y-5">
      <h2 id={id} className="font-serif text-3xl font-medium tracking-tight">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Dato({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <dt className="label-caps text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

const SinDato = () => <span className="text-muted-foreground">{es.ficha.sinDato}</span>;

const USOS_FICHA = 10;

type UsosResult = ReturnType<typeof listUsage>;

async function UsosRecientes({ itemId, usos: usosPromise }: { itemId: string; usos: UsosResult }) {
  const res = await usosPromise;
  if (!res.ok) {
    return <p className="text-muted-foreground text-sm">{es.uso.historialError}</p>;
  }
  if (res.data.length === 0) {
    return (
      <EmptyState
        icon={<History strokeWidth={1.25} className="size-9" />}
        title={es.uso.historialVacioTitulo}
        description={es.uso.historialVacioTexto}
        action={
          <Button asChild variant="outline">
            <Link href={`/registrar?item=${itemId}`}>{es.uso.historialVacioAccion}</Link>
          </Button>
        }
      />
    );
  }
  const usos = res.data.slice(0, USOS_FICHA);
  return (
    <div className="space-y-4">
      <ul className="divide-border divide-y">
        {usos.map((u) => (
          <li key={u.id} className="space-y-1 py-3">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="font-serif text-xl">{formatFecha(u.fecha)}</span>
              <RatingStars value={u.valoracion_del_dia} />
            </p>
            <p className="text-muted-foreground text-sm">
              {u.ocasion_texto ? ocasionLabel(u.ocasion_texto) : es.uso.sinOcasion}
            </p>
            {u.nota ? <p className="text-sm whitespace-pre-line">{u.nota}</p> : null}
          </li>
        ))}
      </ul>
      <Button asChild variant="outline">
        <Link href={historialHref({ collectionItemId: itemId })}>{es.uso.verTodos}</Link>
      </Button>
    </div>
  );
}

async function Ficha({ params }: { params: Params }) {
  const { id } = await params;
  // Los usos recientes no dependen de la ficha: se piden a la vez (el id se valida en la consulta).
  const usos = listUsage({ collectionItemId: id, limit: USOS_FICHA + 1 });
  usos.catch(() => undefined); // si la ficha no existe, evita un rechazo sin atender
  const res = await getCollectionItem(id);
  if (!res.ok) {
    if (res.code === "not_found") notFound();
    return (
      <EmptyState
        className="mt-6"
        icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
        title={es.ficha.errorTitulo}
        description={es.ficha.errorTexto}
        action={
          <Button asChild variant="outline">
            <Link href={`/coleccion/${id}`}>{es.estados.reintentar}</Link>
          </Button>
        }
      />
    );
  }

  const item = res.data;
  const f = item.fragrance;
  const urls = await getSignedImageUrls([f.imagen_path]);
  const imageUrl = f.imagen_path ? (urls[f.imagen_path] ?? null) : null;
  const familia = familiaLabel(f.familia_olfativa);
  const concentracion = concentracionLabel(f.concentracion);
  const meta = [concentracion, f.anio ? String(f.anio) : null, f.perfumista].filter(Boolean);
  const atrib = f.fuente === "manual" ? null : ATRIBUCION_PROVEEDOR[f.fuente];
  const fecha = formatFecha(item.fecha_compra);
  const longevidad = escalaLabel("longevidad", item.longevidad_percibida);
  const proyeccion = escalaLabel("proyeccion", item.proyeccion_percibida);

  return (
    <div className="space-y-12">
      <Link
        href="/coleccion"
        className="text-muted-foreground hover:text-foreground -ml-1 inline-flex min-h-11 items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
        {es.ficha.volver}
      </Link>

      <div className="-mt-6 grid gap-8 md:grid-cols-[minmax(0,22rem)_1fr] md:gap-12">
        <div className="mx-auto w-full max-w-sm space-y-3 md:mx-0 md:max-w-none">
          <FragranceImage
            src={imageUrl}
            blur={f.imagen_blur}
            marca={f.marca}
            nombre={f.nombre}
            priority
            sizes="(min-width: 768px) 352px, 90vw"
          />
          <ImageAttribution
            texto={f.imagen_atribucion}
            fuenteUrl={f.imagen_fuente_url}
            licenciaUrl={f.imagen_licencia_url}
          />
          <ChangeImageDialog
            fragranceId={f.id}
            marca={f.marca}
            nombre={f.nombre}
            currentUrl={imageUrl}
            currentBlur={f.imagen_blur}
            currentAtribucion={f.imagen_atribucion}
            currentFuenteUrl={f.imagen_fuente_url}
            currentLicenciaUrl={f.imagen_licencia_url}
          />
        </div>

        <div className="flex flex-col">
          <p className="label-caps text-brass-text">{f.marca}</p>
          <h1 className="mt-2 font-serif text-5xl leading-[1.05] font-medium tracking-tight text-balance md:text-6xl">
            {f.nombre}
          </h1>
          {meta.length > 0 ? (
            <p className="text-muted-foreground mt-3">{meta.join(" · ")}</p>
          ) : null}
          {familia || f.acordes.length > 0 ? (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label={es.ficha.acordes}>
              {familia ? (
                <li>
                  <Chip variant="selected">{familia}</Chip>
                </li>
              ) : null}
              {f.acordes.map((a) => (
                <li key={a}>
                  <Chip>{a}</Chip>
                </li>
              ))}
            </ul>
          ) : null}

          {!item.activo ? (
            <p className="bg-secondary text-muted-foreground mt-5 rounded-lg px-4 py-3 text-sm">
              {es.ficha.archivadoAviso}
            </p>
          ) : null}

          <div
            className="mt-auto flex flex-wrap items-center gap-2 pt-8"
            role="group"
            aria-label={es.ficha.acciones}
          >
            <Button asChild>
              <Link href={`/coleccion/${item.id}/editar`}>
                <Pencil aria-hidden strokeWidth={1.5} />
                {es.ficha.editar}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/registrar?item=${item.id}`}>
                <History aria-hidden strokeWidth={1.5} />
                {es.ficha.registrarUso}
              </Link>
            </Button>
            <ArchiveButton itemId={item.id} archived={!item.activo} />
            <DeleteButton itemId={item.id} nombre={`${f.marca} ${f.nombre}`} />
          </div>
        </div>
      </div>

      <Seccion id="piramide" titulo={es.ficha.piramide}>
        <OlfactoryPyramid salida={f.notas_salida} corazon={f.notas_corazon} fondo={f.notas_fondo} />
      </Seccion>

      <Seccion id="mis-datos" titulo={es.ficha.misDatos}>
        <Card>
          <CardContent className="space-y-6">
            <dl className="grid gap-6 sm:grid-cols-2">
              <Dato label={es.ficha.valoracion}>
                <RatingStars value={item.valoracion_personal} size="md" />
              </Dato>
              <Dato label={es.ficha.nivelRestante}>
                <LevelBar
                  value={item.nivel_restante}
                  label={es.ficha.nivelRestante}
                  showLabel={false}
                />
              </Dato>
              <Dato label={es.ficha.longevidad}>
                {longevidad ? (
                  <ScaleMeter value={item.longevidad_percibida} label={longevidad} />
                ) : (
                  <SinDato />
                )}
              </Dato>
              <Dato label={es.ficha.proyeccion}>
                {proyeccion ? (
                  <ScaleMeter value={item.proyeccion_percibida} label={proyeccion} />
                ) : (
                  <SinDato />
                )}
              </Dato>
              <Dato label={es.ficha.tamano}>
                {item.tamano_ml ? `${item.tamano_ml} ml` : <SinDato />}
              </Dato>
              <Dato label={es.ficha.fechaCompra}>{fecha ?? <SinDato />}</Dato>
            </dl>
            <div className="border-border border-t pt-5">
              <p className="label-caps text-muted-foreground mb-2">{es.ficha.notaPersonal}</p>
              {item.nota_personal ? (
                <p className="font-serif text-xl leading-relaxed whitespace-pre-line">
                  {item.nota_personal}
                </p>
              ) : (
                <p className="text-muted-foreground text-sm">{es.ficha.sinNota}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </Seccion>

      <Seccion id="etiquetas" titulo={es.ficha.etiquetas}>
        <p className="text-muted-foreground -mt-2 text-sm">{es.ficha.etiquetasAyuda}</p>
        <div className="space-y-6">
          <TagEditor
            itemId={item.id}
            campo="etiquetas_estacion"
            legend={es.ficha.estaciones}
            options={ESTACIONES.map((e) => ({ value: e, label: estacionLabel(e) }))}
            selected={item.etiquetas_estacion}
          />
          <TagEditor
            itemId={item.id}
            campo="etiquetas_momento"
            legend={es.ficha.momentos}
            options={MOMENTOS.map((m) => ({ value: m, label: momentoLabel(m) }))}
            selected={item.etiquetas_momento}
          />
          <TagEditor
            itemId={item.id}
            campo="etiquetas_ocasion"
            legend={es.ficha.ocasiones}
            options={ocasionesVisibles(item.etiquetas_ocasion).map((o) => ({
              value: o,
              label: ocasionLabel(o),
            }))}
            selected={item.etiquetas_ocasion}
            allowCustom
          />
        </div>
      </Seccion>

      <Seccion id="historial" titulo={es.ficha.historial}>
        <UsosRecientes itemId={item.id} usos={usos} />
      </Seccion>

      <footer className="border-border text-muted-foreground space-y-1 border-t pt-6 text-xs">
        {atrib ? (
          <p>
            {es.ficha.datosDe} {atrib.texto}
            {safeHostname(f.url_fuente) ? (
              <>
                {" · "}
                <a
                  href={f.url_fuente ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground underline underline-offset-4"
                >
                  {safeHostname(f.url_fuente)}
                </a>
              </>
            ) : null}
          </p>
        ) : null}
        <p>
          <Link
            href="/creditos"
            className="hover:text-foreground underline-offset-4 hover:underline"
          >
            {es.coleccion.creditos}
          </Link>
        </p>
      </footer>
    </div>
  );
}
