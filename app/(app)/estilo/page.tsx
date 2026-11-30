import type { Metadata } from "next";
import { Layers } from "lucide-react";

import { Monogram } from "@/components/brand/Monogram";
import { Wordmark } from "@/components/brand/Wordmark";
import { StyleDialog } from "@/components/estilo/StyleDialog";
import { StyleChips } from "@/components/estilo/StyleChips";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { es } from "@/lib/i18n/es";

export const metadata: Metadata = {
  title: es.estilo.titulo,
  robots: { index: false, follow: false },
};

const swatches = [
  { name: "background", cls: "bg-background" },
  { name: "surface", cls: "bg-surface" },
  { name: "foreground", cls: "bg-foreground" },
  { name: "muted", cls: "bg-muted" },
  { name: "muted-foreground", cls: "bg-muted-foreground" },
  { name: "brass", cls: "bg-brass" },
  { name: "brass-light", cls: "bg-brass-light" },
  { name: "brass-deep", cls: "bg-brass-deep" },
  { name: "burgundy", cls: "bg-burgundy" },
  { name: "accent", cls: "bg-accent" },
  { name: "border", cls: "bg-border" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-border space-y-4 border-t pt-8">
      <h2 className="label-caps text-brass-text">{title}</h2>
      {children}
    </section>
  );
}

export default function EstiloPage() {
  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-serif text-4xl">{es.estilo.titulo}</h1>
        <p className="text-muted-foreground mt-2">{es.estilo.subtitulo}</p>
      </header>

      <Section title={es.marca.identidad}>
        <div className="border-border bg-background flex flex-col items-center gap-8 rounded-xl border px-6 py-10">
          <Wordmark size={28} className="text-foreground max-w-full" />
          <Wordmark size={18} className="text-brass max-w-full" />
          <div className="flex items-center gap-6">
            <Monogram size={36} className="text-brass" />
            <Monogram size={20} className="text-foreground" />
          </div>
        </div>
        <p className="text-muted-foreground text-sm">{es.marca.tema}</p>
      </Section>

      <Section title={es.estilo.paleta}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {swatches.map((s) => (
            <li key={s.name} className="space-y-1.5">
              <div className={`border-border h-16 rounded-lg border ${s.cls}`} />
              <p className="text-muted-foreground text-xs">{s.name}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={es.estilo.tipografia}>
        <p className="font-serif text-6xl leading-none font-light">Aa</p>
        <p className="font-serif text-2xl font-light tracking-wide">
          {es.estilo.fuenteSerif}, {es.estilo.muestraTitulo}
        </p>
        <p className="font-sans text-base">
          {es.estilo.fuenteSans}. {es.estilo.muestraTexto}
        </p>
        <p className="label-caps text-muted-foreground">{es.estilo.etiquetaMayusculas}</p>
        <p className="animate-enter text-muted-foreground text-sm">{es.estilo.entrada}</p>
      </Section>

      <Section title={es.estilo.botones}>
        <div className="flex flex-wrap items-center gap-3">
          <Button>{es.estilo.btnPrincipal}</Button>
          <Button variant="secondary">{es.estilo.btnSecundario}</Button>
          <Button variant="outline">{es.estilo.btnContorno}</Button>
          <Button variant="ghost">{es.estilo.btnFantasma}</Button>
          <Button variant="destructive">{es.estilo.eliminar}</Button>
          <Button variant="link">{es.estilo.btnEnlace}</Button>
          <Button size="lg">{es.estilo.btnGrande}</Button>
          <Button disabled>{es.estilo.btnDeshabilitado}</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>{es.estilo.badgeNuevo}</Badge>
          <Badge variant="secondary">{es.estilo.badgeSecundaria}</Badge>
          <Badge variant="outline">{es.estilo.insignias}</Badge>
          <Badge variant="destructive">{es.estilo.badgeAgotado}</Badge>
        </div>
      </Section>

      <Section title={es.estilo.tarjetas}>
        <Card>
          <CardHeader>
            <CardTitle>{es.estilo.muestraTitulo}</CardTitle>
            <CardDescription>{es.estilo.muestraMarca}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{es.estilo.muestraTexto}</p>
          </CardContent>
        </Card>
      </Section>

      <Section title={es.estilo.formularios}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="nombre">{es.estilo.etiquetaNombre}</Label>
            <Input id="nombre" placeholder={es.estilo.placeholderNombre} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="notas">{es.estilo.etiquetaNotas}</Label>
            <Textarea id="notas" placeholder={es.estilo.placeholderNotas} />
          </div>
        </div>
      </Section>

      <Section title={es.estilo.chips}>
        <StyleChips />
      </Section>

      <Section title={es.estilo.esqueletos}>
        <div className="space-y-3" aria-label={es.comun.cargando}>
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </Section>

      <Section title={es.estilo.dialogo}>
        <StyleDialog />
      </Section>

      <Section title={es.estilo.estadoVacio}>
        <EmptyState
          icon={<Layers strokeWidth={1.25} className="size-10" />}
          title={es.estilo.emptyTitulo}
          description={es.estilo.emptyTexto}
          action={<Button variant="outline">{es.estilo.emptyAccion}</Button>}
        />
      </Section>
    </div>
  );
}
