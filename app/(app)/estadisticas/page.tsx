import type { Metadata } from "next";
import { ChartNoAxesColumn, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { BarList } from "@/components/estadisticas/BarList";
import { EstadisticasSkeleton } from "@/components/estadisticas/EstadisticasSkeleton";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { listCollection } from "@/lib/db/collection";
import { usageStats } from "@/lib/db/usage";
import { calcularEstadisticas } from "@/lib/estadisticas/aggregate";
import { es } from "@/lib/i18n/es";

const t = es.estadisticas;

export const metadata: Metadata = { title: t.titulo };

export default function Page() {
  return (
    <>
      <PageHeader title={t.titulo} subtitle={t.subtitulo} />
      <Suspense fallback={<EstadisticasSkeleton />}>
        <Estadisticas />
      </Suspense>
    </>
  );
}

function Seccion({
  id,
  titulo,
  children,
}: {
  id: string;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="border-border border-t pt-6">
      <h2 id={id} className="font-serif text-2xl font-medium">
        {titulo}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

async function Estadisticas() {
  const [col, uso] = await Promise.all([listCollection({ estado: "activos" }), usageStats()]);

  if (!col.ok) {
    return (
      <EmptyState
        icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
        title={t.errorTitulo}
        description={t.errorTexto}
        action={
          <Button asChild variant="outline">
            <Link href="/estadisticas">{es.estados.reintentar}</Link>
          </Button>
        }
      />
    );
  }

  if (col.data.length === 0) {
    return (
      <EmptyState
        icon={<ChartNoAxesColumn strokeWidth={1.25} className="size-10" />}
        title={t.vacioTitulo}
        description={t.vacioTexto}
        action={
          <Button asChild>
            <Link href="/coleccion/nuevo">{t.vacioAccion}</Link>
          </Button>
        }
      />
    );
  }

  const s = calcularEstadisticas(
    col.data.map((i) => ({
      id: i.id,
      marca: i.fragrance.marca,
      nombre: i.fragrance.nombre,
      familia: i.fragrance.familia_olfativa,
      estaciones: i.etiquetas_estacion,
      valoracion: i.valoracion_personal,
      nivel: i.nivel_restante,
    })),
    uso.ok ? uso.data : [],
  );

  const resumen = [
    { k: t.resumenPerfumes, v: String(s.total) },
    { k: t.resumenUsos, v: String(s.totalUsos) },
    {
      k: t.resumenValoracion,
      v: s.valoracionMedia === null ? "—" : s.valoracionMedia.toLocaleString("es-ES"),
    },
  ];

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-3 gap-3">
        {resumen.map((r) => (
          <div key={r.k} className="border-border bg-card rounded-xl border p-3">
            <dt className="label-caps text-muted-foreground">{r.k}</dt>
            <dd className="text-brass-light mt-1 font-serif text-3xl">{r.v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-muted-foreground -mt-4 text-sm">
        {s.valoracionMedia === null
          ? t.sinValoraciones
          : t.valoracionDe(s.valoracionMedia.toLocaleString("es-ES"), s.valorados)}
      </p>

      <Seccion id="est-familias" titulo={t.familiasTitulo}>
        {s.familias.length === 0 ? null : (
          <BarList
            ariaLabel={t.familiasAria}
            rows={s.familias.map((f) => ({
              key: f.clave,
              label: f.label,
              value: f.count,
              valueText: t.perfumes(f.count),
            }))}
          />
        )}
        {s.sinFamilia > 0 ? (
          <p className="text-muted-foreground mt-4 text-sm">{t.sinFamilia(s.sinFamilia)}</p>
        ) : null}
      </Seccion>

      <Seccion id="est-estaciones" titulo={t.estacionesTitulo}>
        <p className="text-muted-foreground mb-4 text-sm">
          {t.estacionesResumen(s.estacionesCubiertas)}
        </p>
        <BarList
          ariaLabel={t.estacionesAria}
          max={Math.max(1, ...s.estaciones.map((e) => e.count))}
          rows={s.estaciones.map((e) => ({
            key: e.clave,
            label: es.enums.estacion[e.clave],
            value: e.count,
            valueText: e.count === 0 ? t.sinCubrir : t.perfumes(e.count),
          }))}
        />
      </Seccion>

      <Seccion id="est-usados" titulo={t.usadosTitulo}>
        {s.masUsados.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t.sinUsos}</p>
        ) : (
          <BarList
            ariaLabel={t.usadosAria}
            rows={s.masUsados.map((u) => ({
              key: u.id,
              sublabel: u.marca,
              label: u.nombre,
              value: u.usos,
              valueText: t.usos(u.usos),
              href: `/coleccion/${u.id}`,
            }))}
          />
        )}
      </Seccion>

      <Seccion id="est-nivel" titulo={t.nivelTitulo}>
        {s.nivelBajo.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t.nivelNinguno}</p>
        ) : (
          <>
            <p className="text-muted-foreground mb-4 text-sm">{t.nivelTexto}</p>
            <BarList
              ariaLabel={t.nivelTitulo}
              max={100}
              rows={s.nivelBajo.map((n) => ({
                key: n.id,
                sublabel: n.marca,
                label: n.nombre,
                value: n.nivel,
                valueText: es.uso.nivelBajo(n.nivel),
                href: `/coleccion/${n.id}`,
              }))}
            />
          </>
        )}
      </Seccion>
    </div>
  );
}
