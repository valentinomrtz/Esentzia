import type { Metadata } from "next";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CollectionItemForm } from "@/components/coleccion/CollectionItemForm";
import { FichaSkeleton } from "@/components/coleccion/FichaSkeleton";
import { FragranceForm } from "@/components/coleccion/FragranceForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { concentracionLabel } from "@/lib/coleccion/labels";
import { getCollectionItem } from "@/lib/db/collection";
import { es } from "@/lib/i18n/es";
import { familiaLabel } from "@/lib/providers/families";
import { ATRIBUCION_PROVEEDOR } from "@/lib/providers/types";
import { updateFragranceAction, updateItemAction } from "../actions";

export const metadata: Metadata = { title: es.editar.titulo };

type Params = Promise<{ id: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<FichaSkeleton />}>
      <Editar params={params} />
    </Suspense>
  );
}

function Lista({ label, valores }: { label: string; valores: readonly string[] }) {
  if (valores.length === 0) return null;
  return (
    <div className="space-y-2">
      <dt className="label-caps text-muted-foreground">{label}</dt>
      <dd>
        <ul className="flex flex-wrap gap-2">
          {valores.map((v) => (
            <li key={v}>
              <Chip>{v}</Chip>
            </li>
          ))}
        </ul>
      </dd>
    </div>
  );
}

function Campo({ label, valor }: { label: string; valor: string | null | undefined }) {
  if (!valor) return null;
  return (
    <div className="space-y-1">
      <dt className="label-caps text-muted-foreground">{label}</dt>
      <dd className="text-sm">{valor}</dd>
    </div>
  );
}

async function Editar({ params }: { params: Params }) {
  const { id } = await params;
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
            <Link href={`/coleccion/${id}/editar`}>{es.estados.reintentar}</Link>
          </Button>
        }
      />
    );
  }

  const item = res.data;
  const f = item.fragrance;
  const manual = f.fuente === "manual";
  const atrib = f.fuente === "manual" ? null : ATRIBUCION_PROVEEDOR[f.fuente];

  return (
    <div className="space-y-12">
      <div>
        <Link
          href={`/coleccion/${item.id}`}
          className="text-muted-foreground hover:text-foreground -ml-1 inline-flex min-h-11 items-center gap-2 text-sm"
        >
          <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
          {es.editar.volverFicha}
        </Link>
        <header className="animate-enter mt-2">
          <p className="label-caps text-brass-text">{f.marca}</p>
          <h1 className="mt-1 font-serif text-4xl leading-tight font-medium tracking-tight md:text-5xl">
            {es.editar.titulo}
          </h1>
          <p className="text-muted-foreground mt-2">{f.nombre}</p>
        </header>
      </div>

      <section aria-labelledby="editar-item" className="max-w-2xl space-y-6">
        <h2 id="editar-item" className="font-serif text-3xl font-medium tracking-tight">
          {es.editar.subtituloItem}
        </h2>
        <CollectionItemForm
          idPrefix="item"
          defaultValues={{
            tamano_ml: item.tamano_ml,
            fecha_compra: item.fecha_compra,
            nivel_restante: item.nivel_restante,
            valoracion_personal: item.valoracion_personal,
            nota_personal: item.nota_personal,
            longevidad_percibida: item.longevidad_percibida,
            proyeccion_percibida: item.proyeccion_percibida,
            etiquetas_estacion: item.etiquetas_estacion,
            etiquetas_momento: item.etiquetas_momento,
            etiquetas_ocasion: item.etiquetas_ocasion,
          }}
          action={updateItemAction.bind(null, item.id)}
          submitLabel={es.comun.guardar}
          cancelHref={`/coleccion/${item.id}`}
        />
      </section>

      <section
        aria-labelledby="editar-fragancia"
        className="border-border max-w-2xl space-y-6 border-t pt-12"
      >
        <div>
          <h2 id="editar-fragancia" className="font-serif text-3xl font-medium tracking-tight">
            {es.editar.tituloFragancia}
          </h2>
          <p className="text-muted-foreground mt-2 text-sm">
            {manual ? es.editar.subtituloFragancia : es.editar.soloLectura}
          </p>
        </div>
        {manual ? (
          <FragranceForm
            idPrefix="frag"
            defaultValues={{
              marca: f.marca,
              nombre: f.nombre,
              anio: f.anio,
              perfumista: f.perfumista,
              familia_olfativa: f.familia_olfativa,
              concentracion: f.concentracion,
              acordes: f.acordes,
              notas_salida: f.notas_salida,
              notas_corazon: f.notas_corazon,
              notas_fondo: f.notas_fondo,
            }}
            action={updateFragranceAction.bind(null, f.id)}
            submitLabel={es.comun.guardar}
          />
        ) : (
          <Card>
            <CardContent className="space-y-5">
              <dl className="grid gap-5 sm:grid-cols-2">
                <Campo label={es.formulario.marca} valor={f.marca} />
                <Campo label={es.formulario.nombre} valor={f.nombre} />
                <Campo label={es.formulario.anio} valor={f.anio ? String(f.anio) : null} />
                <Campo label={es.formulario.perfumista} valor={f.perfumista} />
                <Campo label={es.formulario.familia} valor={familiaLabel(f.familia_olfativa)} />
                <Campo
                  label={es.formulario.concentracion}
                  valor={concentracionLabel(f.concentracion)}
                />
              </dl>
              <dl className="space-y-5">
                <Lista label={es.formulario.acordes} valores={f.acordes} />
                <Lista label={es.formulario.notasSalida} valores={f.notas_salida} />
                <Lista label={es.formulario.notasCorazon} valores={f.notas_corazon} />
                <Lista label={es.formulario.notasFondo} valores={f.notas_fondo} />
              </dl>
              {atrib ? (
                <p className="text-muted-foreground border-border border-t pt-4 text-xs">
                  {es.ficha.datosDe} {atrib.texto}
                </p>
              ) : null}
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
