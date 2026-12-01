"use client";

import { Check, ExternalLink, Plus, Sparkles, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { esHuecos } from "@/lib/i18n/huecos";
import { esComun } from "@/lib/i18n/comun";
import { esLista } from "@/lib/i18n/lista";

import { anadirSugerenciaADeseos, pedirSugerencias } from "@/app/(app)/actions/huecos";
import { ShopButtons } from "@/components/deseos/ShopButtons";
import { BrandPlaceholder } from "@/components/fragrance/BrandPlaceholder";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { SuggestSuccess } from "@/lib/ai/gaps/suggest";
import type { FamiliaVerificada, SugerenciaVerificada } from "@/lib/ai/gaps/schemas";
import {
  filtrosDesdeForm,
  formatearPresupuesto,
  motivoParaDeseos,
  PRESUPUESTO_DEFECTO,
} from "@/lib/huecos/vista";
import { FAMILIAS, type FamiliaSlug } from "@/lib/providers/families";

const t = esHuecos;
const SELECT =
  "border-input bg-card h-11 w-full rounded-lg border px-3 text-base md:text-sm focus-visible:outline-none focus-visible:ring-3";

type Estado =
  | { tipo: "reposo" }
  | { tipo: "cargando" }
  | { tipo: "error"; code: string; message: string }
  | { tipo: "ok"; data: SuggestSuccess };

export function Sugerencias({ familiaInicial }: { familiaInicial: FamiliaSlug | null }) {
  const [presupuesto, setPresupuesto] = useState(String(PRESUPUESTO_DEFECTO));
  const [tipo, setTipo] = useState("ambos");
  const [intensidad, setIntensidad] = useState("indiferente");
  const [familia, setFamilia] = useState<string>(familiaInicial ?? "");
  const [comentario, setComentario] = useState("");
  const [estado, setEstado] = useState<Estado>({ tipo: "reposo" });
  const [pending, start] = useTransition();

  function enviar() {
    if (pending) return;
    setEstado({ tipo: "cargando" });
    start(async () => {
      try {
        const r = await pedirSugerencias(
          filtrosDesdeForm({ presupuesto, tipo, intensidad, familia, comentario }),
        );
        setEstado(
          r.ok ? { tipo: "ok", data: r.data } : { tipo: "error", code: r.code, message: r.message },
        );
      } catch {
        setEstado({ tipo: "error", code: "api_error", message: esComun.error });
      }
    });
  }

  return (
    <div className="space-y-8">
      <form
        className="border-border bg-card space-y-5 rounded-xl border p-5"
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="hu-presupuesto">{t.presupuesto}</Label>
          <div className="flex items-center gap-3">
            <input
              type="range"
              aria-label={t.presupuesto}
              min={10}
              max={1000}
              step={10}
              value={Math.min(1000, Number(presupuesto) || 10)}
              onChange={(e) => setPresupuesto(e.target.value)}
              className="accent-brass h-11 min-w-0 flex-1"
            />
            <div className="relative w-28 shrink-0">
              <Input
                id="hu-presupuesto"
                type="number"
                inputMode="numeric"
                min={10}
                max={2000}
                value={presupuesto}
                onChange={(e) => setPresupuesto(e.target.value)}
                className="pr-8"
              />
              <span aria-hidden className="text-muted-foreground absolute top-2.5 right-3">
                €
              </span>
            </div>
          </div>
        </div>

        <Opciones
          legend={t.tipo}
          valor={tipo}
          onChange={setTipo}
          opciones={Object.entries(t.tipos)}
        />
        <Opciones
          legend={t.intensidad}
          valor={intensidad}
          onChange={setIntensidad}
          opciones={Object.entries(t.intensidades)}
        />

        <div className="space-y-2">
          <Label htmlFor="hu-familia">{t.familia}</Label>
          <select
            id="hu-familia"
            value={familia}
            onChange={(e) => setFamilia(e.target.value)}
            className={SELECT}
          >
            <option value="">{t.familiaCualquiera}</option>
            {FAMILIAS.map((f) => (
              <option key={f.slug} value={f.slug}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="hu-comentario">{t.comentario}</Label>
          <Textarea
            id="hu-comentario"
            value={comentario}
            maxLength={300}
            onChange={(e) => setComentario(e.target.value)}
            className="min-h-20 resize-none"
          />
          <p className="text-muted-foreground text-xs">
            {t.comentarioAyuda(comentario.length, 300)}
          </p>
        </div>

        <Button type="submit" disabled={pending}>
          <Sparkles aria-hidden strokeWidth={1.5} />
          {pending ? t.sugiriendo : t.sugerir}
        </Button>
      </form>

      <div aria-live="polite" aria-busy={estado.tipo === "cargando"}>
        {estado.tipo === "cargando" ? <Cargando /> : null}
        {estado.tipo === "error" ? (
          <div role="alert" className="animate-enter border-border bg-card rounded-xl border p-5">
            <p className="flex items-center gap-2 font-serif text-xl">
              <TriangleAlert aria-hidden strokeWidth={1.5} className="text-brass-text size-5" />
              {t.errorTitulo}
            </p>
            <p className="text-muted-foreground mt-2 text-sm">{estado.message}</p>
            {estado.code !== "invalid_input" && estado.code !== "unauthorized" ? (
              <Button variant="outline" className="mt-4" onClick={enviar} disabled={pending}>
                {t.reintentar}
              </Button>
            ) : null}
          </div>
        ) : null}
        {estado.tipo === "ok" ? <Resultados data={estado.data} /> : null}
      </div>
    </div>
  );
}

function Opciones({
  legend,
  valor,
  onChange,
  opciones,
}: {
  legend: string;
  valor: string;
  onChange: (v: string) => void;
  opciones: [string, string][];
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-x-2 gap-y-3">
        {opciones.map(([v, label]) => (
          <Chip key={v} variant={valor === v ? "selected" : "default"} onClick={() => onChange(v)}>
            {label}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

function Cargando() {
  return (
    <div className="space-y-4">
      <p className="text-muted-foreground flex items-center gap-2 font-serif text-lg">
        <Sparkles aria-hidden strokeWidth={1.5} className="text-brass-text size-4 animate-pulse" />
        {t.cargando}
      </p>
      {[0, 1].map((i) => (
        <div key={i} className="border-border space-y-3 rounded-xl border p-4" aria-hidden="true">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ))}
    </div>
  );
}

export function Resultados({ data }: { data: SuggestSuccess }) {
  return (
    <div className="animate-enter space-y-8">
      <p className="sr-only">{t.resultadoListo}</p>
      {data.comentario_general ? (
        <p className="text-muted-foreground font-serif text-lg">{data.comentario_general}</p>
      ) : null}
      {data.familias.map((f) => (
        <FamiliaBloque key={f.familia_slug} familia={f} />
      ))}
      {data.descartadas > 0 ? (
        <p className="text-muted-foreground text-xs">{t.descartadas(data.descartadas)}</p>
      ) : null}
    </div>
  );
}

function FamiliaBloque({ familia }: { familia: FamiliaVerificada }) {
  return (
    <section aria-labelledby={`fam-${familia.familia_slug}`} className="space-y-3">
      <div>
        <h3 id={`fam-${familia.familia_slug}`} className="font-serif text-2xl">
          {familia.familia_label}
        </h3>
        <p className="text-muted-foreground mt-1 text-sm">{familia.motivo}</p>
      </div>
      {familia.sugerencias.length === 0 ? (
        <p className="border-border text-muted-foreground rounded-xl border border-dashed p-4 text-sm">
          {familia.aviso ?? t.sinVerificadasFamilia}
        </p>
      ) : (
        <ul className="space-y-4">
          {familia.sugerencias.map((s) => (
            <li key={`${s.fuente}-${s.id_externo}`}>
              <Tarjeta s={s} familia={familia} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Tarjeta({ s, familia }: { s: SugerenciaVerificada; familia: FamiliaVerificada }) {
  const [estado, setEstado] = useState<"reposo" | "anadiendo" | "anadido">("reposo");
  const [error, setError] = useState<string | null>(null);

  async function anadir() {
    setEstado("anadiendo");
    setError(null);
    try {
      const r = await anadirSugerenciaADeseos({
        marca: s.marca,
        nombre: s.nombre,
        familia_slug: familia.familia_slug,
        notas_clave: s.notas_clave,
        motivo: motivoParaDeseos(familia.motivo, s.por_que_encaja),
        presupuesto: s.presupuesto_estimado_eur,
        fuente: s.fuente,
        id_externo: s.id_externo,
        url_fuente: s.url_fuente,
      });
      if (r.ok) setEstado("anadido");
      else {
        setEstado("reposo");
        setError(r.message || t.errorAnadir);
      }
    } catch {
      setEstado("reposo");
      setError(t.errorAnadir);
    }
  }

  return (
    <article className="border-border bg-card space-y-4 rounded-xl border p-5">
      <header className="flex gap-4">
        <div className="w-16 shrink-0">
          <BrandPlaceholder marca={s.marca} nombre={s.nombre} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="label-caps text-brass-text">{s.marca}</p>
          <h4 className="font-serif text-2xl">{s.nombre}</h4>
          <p className="text-muted-foreground mt-1 text-xs">
            {t.tipoPerfume[s.tipo]} · {t.intensidadPerfume[s.intensidad]} ·{" "}
            {formatearPresupuesto(s.presupuesto_estimado_eur)}
          </p>
        </div>
      </header>
      <ul className="flex flex-wrap gap-2" aria-label={t.notasClave}>
        {s.notas_clave.map((n) => (
          <li key={n}>
            <Chip>{n}</Chip>
          </li>
        ))}
      </ul>
      <div>
        <p className="label-caps text-muted-foreground">{t.encaja}</p>
        <p className="mt-1 text-sm">{s.por_que_encaja}</p>
      </div>
      {s.ocasiones_historial.length > 0 ? (
        <div>
          <p className="label-caps text-muted-foreground">{t.ocasionesHistorial}</p>
          <p className="mt-1 text-sm">{s.ocasiones_historial.join(" · ")}</p>
        </div>
      ) : null}
      {s.url_fuente ? (
        <a
          href={s.url_fuente}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brass-text inline-flex min-h-11 items-center gap-1 text-sm underline underline-offset-4"
        >
          {t.fichaProveedor}
          <ExternalLink aria-hidden strokeWidth={1.5} className="size-3.5" />
          <span className="sr-only"> ({esLista.abreNueva})</span>
        </a>
      ) : null}
      <ShopButtons marca={s.marca} nombre={s.nombre} />
      <div className="flex flex-wrap items-center gap-3">
        {estado === "anadido" ? (
          <>
            <span className="text-brass-text inline-flex items-center gap-1 text-sm">
              <Check aria-hidden strokeWidth={1.5} className="size-4" />
              {t.anadido}
            </span>
            <Button asChild variant="outline">
              <Link href="/deseos">{t.verLista}</Link>
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={anadir} disabled={estado === "anadiendo"}>
            <Plus aria-hidden strokeWidth={1.5} />
            {estado === "anadiendo" ? t.anadiendo : t.anadir}
          </Button>
        )}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
      </div>
    </article>
  );
}
