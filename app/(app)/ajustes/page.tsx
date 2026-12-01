import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/PageHeader";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { es } from "@/lib/i18n/es";
import { RecordatorioPush } from "./RecordatorioPush";

export const metadata: Metadata = { title: es.ajustes.titulo };

const tarjeta = "border-border space-y-4 rounded-xl border p-5 md:p-6";

export default function Page() {
  const t = es.ajustes;
  return (
    <>
      <PageHeader title={t.titulo} subtitle={t.subtitulo} />

      <div className="max-w-2xl space-y-6">
        <section aria-labelledby="ajustes-recordatorio" className={tarjeta}>
          <div className="space-y-1">
            <h2
              id="ajustes-recordatorio"
              className="font-serif text-2xl font-medium tracking-tight"
            >
              {t.recordatorioTitulo}
            </h2>
            <p className="text-muted-foreground text-sm">{t.recordatorioTexto}</p>
          </div>
          <RecordatorioPush />
        </section>

        <section aria-labelledby="ajustes-apariencia" className={tarjeta}>
          <div className="space-y-1">
            <h2 id="ajustes-apariencia" className="font-serif text-2xl font-medium tracking-tight">
              {t.aparienciaTitulo}
            </h2>
            <p className="text-muted-foreground text-sm">{t.aparienciaTexto}</p>
          </div>
          <ThemeToggle variant="grupo" className="-ml-1" />
        </section>
      </div>
    </>
  );
}
