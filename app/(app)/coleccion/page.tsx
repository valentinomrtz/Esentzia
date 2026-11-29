import type { Metadata } from "next";
import { Layers } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/empty-state";
import { es } from "@/lib/i18n/es";

export const metadata: Metadata = { title: es.coleccion.titulo };

export default function Page() {
  return (
    <>
      <PageHeader title={es.coleccion.titulo} subtitle={es.coleccion.subtitulo} />
      <EmptyState
        icon={<Layers strokeWidth={1.25} className="size-10" />}
        title={es.coleccion.vacioTitulo}
        description={es.coleccion.vacioTexto}
      />
    </>
  );
}
