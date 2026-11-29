import type { Metadata } from "next";
import { Heart } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/empty-state";
import { es } from "@/lib/i18n/es";

export const metadata: Metadata = { title: es.deseos.titulo };

export default function Page() {
  return (
    <>
      <PageHeader title={es.deseos.titulo} subtitle={es.deseos.subtitulo} />
      <EmptyState
        icon={<Heart strokeWidth={1.25} className="size-10" />}
        title={es.deseos.vacioTitulo}
        description={es.deseos.vacioTexto}
      />
    </>
  );
}
