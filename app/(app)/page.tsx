import { ChartNoAxesColumn, History } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Recomendador } from "@/components/recomendador/Recomendador";
import { AvisoNivelBajo } from "@/components/uso/AvisoNivelBajo";
import { es } from "@/lib/i18n/es";

export default function InicioPage() {
  return (
    <>
      <PageHeader title={es.inicio.titulo} subtitle={es.inicio.subtitulo} />

      <Recomendador />

      <Suspense fallback={null}>
        <AvisoNivelBajo />
      </Suspense>

      <p className="mt-10 flex flex-col gap-1">
        <Link
          href="/recomendaciones"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm underline-offset-4 hover:underline"
        >
          <History aria-hidden strokeWidth={1.5} className="size-4" />
          {es.recomendador.consultasAnteriores}
        </Link>
        <Link
          href="/estadisticas"
          className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-2 text-sm underline-offset-4 hover:underline"
        >
          <ChartNoAxesColumn aria-hidden strokeWidth={1.5} className="size-4" />
          {es.estadisticas.enlace}
        </Link>
      </p>
    </>
  );
}
