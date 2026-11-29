import type { Metadata } from "next";
import { CalendarPlus } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/empty-state";
import { es } from "@/lib/i18n/es";

export const metadata: Metadata = { title: es.registrar.titulo };

export default function Page() {
  return (
    <>
      <PageHeader title={es.registrar.titulo} subtitle={es.registrar.subtitulo} />
      <EmptyState
        icon={<CalendarPlus strokeWidth={1.25} className="size-10" />}
        title={es.registrar.vacioTitulo}
        description={es.registrar.vacioTexto}
      />
    </>
  );
}
