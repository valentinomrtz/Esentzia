import type { Metadata } from "next";
import { MessageCircleQuestion, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { listarHistorial } from "@/app/(app)/actions/recomendador";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { es } from "@/lib/i18n/es";
import { resumir } from "@/lib/recomendador/resultados";

const t = es.recomendador;

export const metadata: Metadata = { title: t.historialTitulo };

export default function Page() {
  return (
    <>
      <PageHeader title={t.historialTitulo} subtitle={t.historialSubtitulo} />
      <Suspense fallback={<ListaSkeleton />}>
        <Lista />
      </Suspense>
    </>
  );
}

function ListaSkeleton() {
  return (
    <div aria-busy="true" className="space-y-3">
      <span className="sr-only">{es.comun.cargando}</span>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-20 w-full" />
      ))}
    </div>
  );
}

const fecha = (iso: string) =>
  new Intl.DateTimeFormat("es", { dateStyle: "long", timeStyle: "short" }).format(new Date(iso));

async function Lista() {
  const res = await listarHistorial();

  if (!res.ok) {
    return (
      <EmptyState
        icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
        title={t.historialErrorTitulo}
        description={res.message}
        action={
          <Button asChild variant="outline">
            <Link href="/recomendaciones">{es.estados.reintentar}</Link>
          </Button>
        }
      />
    );
  }

  if (res.data.length === 0) {
    return (
      <EmptyState
        icon={<MessageCircleQuestion strokeWidth={1.25} className="size-10" />}
        title={t.historialVacioTitulo}
        description={t.historialVacioTexto}
        action={
          <Button asChild>
            <Link href="/">{t.nuevaConsulta}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <ul className="space-y-3">
      {res.data.map((e, i) => {
        const finalId = e.respuesta?.eleccion_final?.collection_item_id;
        const final = finalId ? e.items.find((x) => x.id === finalId) : undefined;
        return (
          <li
            key={e.id}
            className="animate-enter"
            style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
          >
            <Link
              href={`/recomendaciones/${e.id}`}
              className="bg-card border-border hover:border-brass focus-visible:ring-ring/50 block rounded-xl border p-4 transition-colors focus-visible:ring-3"
            >
              <p className="text-muted-foreground text-xs">
                <time dateTime={e.creado_en}>{fecha(e.creado_en)}</time>
              </p>
              <p className="mt-1 font-serif text-lg leading-snug">{resumir(e.prompt)}</p>
              <p className="mt-2 text-sm">
                {e.estado === "error" ? (
                  <span className="text-muted-foreground">{t.consultaFallida}</span>
                ) : final ? (
                  <>
                    <span className="label-caps text-brass-text">{t.eleccionFinal}: </span>
                    {final.marca} {final.nombre}
                  </>
                ) : (
                  <span className="text-muted-foreground">{t.sinEleccion}</span>
                )}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
