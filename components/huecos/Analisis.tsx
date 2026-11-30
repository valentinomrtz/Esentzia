import { Plus, Sparkles } from "lucide-react";
import Link from "next/link";

import { obtenerAnalisis } from "@/app/(app)/actions/huecos";
import { Sugerencias } from "@/components/huecos/Sugerencias";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import type { CoberturaFamilia } from "@/lib/ai/gaps/analysis";
import { resumenCobertura } from "@/lib/huecos/vista";
import { es } from "@/lib/i18n/es";
import type { FamiliaSlug } from "@/lib/providers/families";
import { cn } from "@/lib/utils";

const t = es.huecos;

const BARRA: Record<CoberturaFamilia["nivel"], string> = {
  ausente: "bg-destructive/70",
  escasa: "bg-brass/60",
  cubierta: "bg-brass",
};

export async function Analisis({ familiaInicial }: { familiaInicial: FamiliaSlug | null }) {
  const r = await obtenerAnalisis();
  if (!r.ok) {
    return (
      <p role="alert" className="text-muted-foreground text-sm">
        {r.message || t.hayError}
      </p>
    );
  }
  const a = r.data;
  if (a.total_perfumes === 0) {
    return (
      <EmptyState
        title={t.vacioTitulo}
        description={t.vacioTexto}
        action={
          <Button asChild>
            <Link href="/coleccion/nuevo">
              <Plus aria-hidden strokeWidth={1.5} />
              {t.vacioAccion}
            </Link>
          </Button>
        }
      />
    );
  }

  const cubiertas = a.cobertura.filter((c) => c.nivel === "cubierta").length;
  const cuotaMax = Math.max(0.01, ...a.cobertura.map((c) => c.cuota));
  const pocos = a.contextos_poco_cubiertos;
  const nada = pocos.estaciones.length + pocos.momentos.length + pocos.ocasiones.length === 0;

  return (
    <div className="space-y-10">
      <section aria-labelledby="cobertura" className="animate-enter space-y-4">
        <h2 id="cobertura" className="font-serif text-3xl">
          {resumenCobertura(cubiertas, a.cobertura.length)}
        </h2>
        <p className="label-caps text-muted-foreground">{t.coberturaTitulo}</p>
        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {a.cobertura.map((c) => (
            <li key={c.familia_slug}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span>{c.familia_label}</span>
                <span className="text-muted-foreground text-xs">
                  {t.niveles[c.nivel]} · {t.perfumesN(c.perfumes)}
                </span>
              </div>
              <div aria-hidden className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full">
                <div
                  className={cn("h-full rounded-full", BARRA[c.nivel])}
                  style={{ width: `${Math.max(c.cuota > 0 ? 4 : 0, (c.cuota / cuotaMax) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="huecos" className="animate-enter space-y-4">
        <h2 id="huecos" className="font-serif text-2xl">
          {t.huecosTitulo}
        </h2>
        {a.huecos.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t.sinHuecos}</p>
        ) : (
          <ul className="space-y-3">
            {a.huecos.slice(0, 6).map((h) => (
              <li
                key={h.familia_slug}
                className="border-border bg-card flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
              >
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-serif text-xl">
                    {h.familia_label}{" "}
                    <span className="label-caps text-brass-text ml-1">{t.niveles[h.nivel]}</span>
                  </p>
                  <p className="text-muted-foreground mt-1 text-sm">{h.motivo}</p>
                </div>
                <Button asChild variant="outline">
                  <Link href={`/huecos?familia=${h.familia_slug}#sugerencias`}>
                    <Sparkles aria-hidden strokeWidth={1.5} />
                    {t.buscarIdeas}
                    <span className="sr-only"> en {h.familia_label}</span>
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="gustos" className="animate-enter space-y-4">
        <h2 id="gustos" className="font-serif text-2xl">
          {t.gustosTitulo}
        </h2>
        <Grupo titulo={t.acordes} items={a.acordes_frecuentes.map((x) => x.acorde)} />
        <Grupo titulo={t.favoritas} items={a.notas_favoritas.map((x) => x.nota)} />
        <Grupo titulo={t.menosValoradas} items={a.notas_menos_valoradas.map((x) => x.nota)} />
      </section>

      <section aria-labelledby="contextos" className="animate-enter space-y-3">
        <h2 id="contextos" className="font-serif text-2xl">
          {t.contextosTitulo}
        </h2>
        {nada ? (
          <p className="text-muted-foreground text-sm">{t.sinContextos}</p>
        ) : (
          <>
            <Grupo
              titulo={t.estaciones_titulo}
              items={pocos.estaciones.map((e) => t.estaciones[e])}
            />
            <Grupo titulo={t.momento_titulo} items={pocos.momentos.map((m) => t.momentos[m])} />
            <Grupo titulo={t.ocasiones} items={pocos.ocasiones} />
          </>
        )}
      </section>

      <section id="sugerencias" aria-labelledby="sug" className="scroll-mt-20 space-y-4">
        <h2 id="sug" className="font-serif text-3xl">
          {t.sugTitulo}
        </h2>
        <p className="text-muted-foreground text-sm">{t.sugIntro}</p>
        <Sugerencias key={familiaInicial ?? "todas"} familiaInicial={familiaInicial} />
      </section>
    </div>
  );
}

function Grupo({ titulo, items }: { titulo: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="label-caps text-muted-foreground">{titulo}</p>
      <ul className="flex flex-wrap gap-2">
        {items.map((i) => (
          <li key={i}>
            <Chip>{i}</Chip>
          </li>
        ))}
      </ul>
    </div>
  );
}
