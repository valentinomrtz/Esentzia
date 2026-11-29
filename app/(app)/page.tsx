import { Sparkles } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Chip } from "@/components/ui/chip";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { es } from "@/lib/i18n/es";

export default function InicioPage() {
  return (
    <>
      <PageHeader title={es.inicio.titulo} subtitle={es.inicio.subtitulo} />

      <section className="animate-enter space-y-3">
        <Label htmlFor="ocasion" className="label-caps text-brass-text">
          {es.inicio.etiquetaCampo}
        </Label>
        <Textarea
          id="ocasion"
          disabled
          placeholder={es.inicio.placeholder}
          className="min-h-40 resize-none font-serif text-xl leading-relaxed md:text-xl"
        />
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <Sparkles strokeWidth={1.5} className="text-brass-text size-4" aria-hidden="true" />
          {es.inicio.proximamente}
        </p>
      </section>

      <section className="mt-10" aria-labelledby="ejemplos">
        <h2 id="ejemplos" className="label-caps text-muted-foreground mb-4">
          {es.inicio.ejemplosTitulo}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {es.inicio.ejemplos.map((texto) => (
            <li key={texto}>
              <Chip>{texto}</Chip>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
