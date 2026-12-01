import type { Metadata } from "next";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { obtenerConsulta } from "@/app/(app)/actions/recomendador";
import { PageHeader } from "@/components/layout/PageHeader";
import { Resultados } from "@/components/recomendador/Resultados";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { motorDeModelo } from "@/lib/ai/motor";
import { es } from "@/lib/i18n/es";
import { getSignedImageUrls } from "@/lib/images/storage";
import { rutasMiniatura } from "@/lib/recomendador/resultados";

const t = es.recomendador;

export const metadata: Metadata = { title: t.detalleTitulo };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Button asChild variant="ghost" className="mb-4 -ml-3">
        <Link href="/recomendaciones">
          <ArrowLeft aria-hidden strokeWidth={1.5} />
          {t.volverHistorial}
        </Link>
      </Button>
      <Suspense
        fallback={
          <div aria-busy="true" className="space-y-4">
            <span className="sr-only">{es.comun.cargando}</span>
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        }
      >
        <Detalle params={params} />
      </Suspense>
    </>
  );
}

async function Detalle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await obtenerConsulta(id);

  if (!res.ok) {
    if (res.code === "not_found") notFound();
    return (
      <EmptyState
        icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
        title={t.historialErrorTitulo}
        description={res.message}
        action={
          <Button asChild variant="outline">
            <Link href={`/recomendaciones/${id}`}>{es.estados.reintentar}</Link>
          </Button>
        }
      />
    );
  }

  const e = res.data;
  const urls = await getSignedImageUrls(rutasMiniatura(e.items));
  const fecha = new Intl.DateTimeFormat("es", { dateStyle: "long", timeStyle: "short" }).format(
    new Date(e.creado_en),
  );

  return (
    <div className="space-y-8">
      <PageHeader title={t.tuConsulta} subtitle={fecha} />
      <blockquote className="border-brass border-l-2 pl-4 font-serif text-xl leading-relaxed">
        {e.prompt}
      </blockquote>
      {e.respuesta ? (
        <Resultados
          respuesta={e.respuesta}
          items={e.items}
          urls={urls}
          situacion={e.prompt}
          motor={motorDeModelo(e.modelo)}
        />
      ) : (
        <EmptyState
          icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
          title={t.consultaFallida}
          description={e.error?.message ?? es.comun.error}
        />
      )}
    </div>
  );
}
