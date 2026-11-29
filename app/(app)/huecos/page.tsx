import type { Metadata } from "next";
import { SquareDashed } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/empty-state";
import { es } from "@/lib/i18n/es";

export const metadata: Metadata = { title: es.huecos.titulo };

export default function Page() {
  return (
    <>
      <PageHeader title={es.huecos.titulo} subtitle={es.huecos.subtitulo} />
      <EmptyState
        icon={<SquareDashed strokeWidth={1.25} className="size-10" />}
        title={es.huecos.vacioTitulo}
        description={es.huecos.vacioTexto}
      />
    </>
  );
}
