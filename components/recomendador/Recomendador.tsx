"use client";

import { LoaderCircle, Sparkles, TriangleAlert } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { esRecomendador } from "@/lib/i18n/recomendador";
import { esComun } from "@/lib/i18n/comun";
import { esInicio } from "@/lib/i18n/inicio";

import { pedirRecomendacion } from "@/app/(app)/actions/recomendador";
import { firmarMiniaturas } from "@/app/(app)/recomendaciones/actions";
import { Resultados } from "@/components/recomendador/Resultados";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { Motor } from "@/lib/ai/motor";
import type { RecomendacionRespuesta } from "@/lib/ai/schemas";
import { rutasMiniatura, type ItemVista } from "@/lib/recomendador/resultados";

const t = esRecomendador;
const MAX = 600;
const MIN = 3;

type Estado =
  | { tipo: "reposo" }
  | { tipo: "cargando" }
  | { tipo: "error"; code: string; message: string }
  | {
      tipo: "ok";
      situacion: string;
      respuesta: RecomendacionRespuesta;
      items: ItemVista[];
      urls: Record<string, string>;
      motor: Motor;
    };

export function Recomendador() {
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<Estado>({ tipo: "reposo" });
  const [pending, start] = useTransition();
  const campo = useRef<HTMLTextAreaElement>(null);
  const zonaResultado = useRef<HTMLDivElement>(null);
  const valido = texto.trim().length >= MIN;

  /** Lleva a la vista el bloque de estado (pensando / resultado): en móvil queda bajo el teclado. */
  function mostrarZonaResultado() {
    requestAnimationFrame(() => {
      const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      zonaResultado.current?.scrollIntoView({
        behavior: reducir ? "auto" : "smooth",
        block: "start",
      });
    });
  }

  function enviar() {
    if (!valido || pending) return;
    const situacion = texto.trim();
    campo.current?.blur();
    setEstado({ tipo: "cargando" });
    mostrarZonaResultado();
    start(async () => {
      try {
        const r = await pedirRecomendacion({ situacion });
        if (!r.ok) {
          setEstado({ tipo: "error", code: r.code, message: r.message });
          return;
        }
        const urls = await firmarMiniaturas(rutasMiniatura(r.data.items)).catch(() => ({}));
        setEstado({
          tipo: "ok",
          situacion,
          respuesta: r.data.respuesta,
          items: r.data.items,
          urls,
          motor: r.data.motor,
        });
      } catch {
        setEstado({ tipo: "error", code: "api_error", message: esComun.error });
      }
    });
  }

  return (
    <div className="space-y-8">
      <form
        className="animate-enter space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
      >
        <Label htmlFor="ocasion" className="label-caps text-brass-text">
          {esInicio.etiquetaCampo}
        </Label>
        <Textarea
          ref={campo}
          id="ocasion"
          value={texto}
          maxLength={MAX}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              enviar();
            }
          }}
          placeholder={esInicio.placeholder}
          aria-describedby="ocasion-ayuda"
          className="min-h-40 resize-none font-serif text-xl leading-relaxed md:text-xl"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p id="ocasion-ayuda" className="text-muted-foreground text-xs">
            {t.contador(texto.length, MAX)}
            <span className="hidden sm:inline"> · {t.atajo}</span>
          </p>
          <Button type="submit" disabled={!valido || pending}>
            {pending ? (
              <LoaderCircle aria-hidden strokeWidth={1.5} className="animate-spin" />
            ) : (
              <Sparkles aria-hidden strokeWidth={1.5} />
            )}
            {pending ? t.enviando : t.enviar}
          </Button>
        </div>
      </form>

      {/* Los ejemplos solo se muestran en reposo: así el estado aparece justo bajo el campo. */}
      {estado.tipo === "reposo" ? (
        <section aria-labelledby="ejemplos">
          <h2 id="ejemplos" className="label-caps text-muted-foreground mb-3">
            {esInicio.ejemplosTitulo}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {t.ejemplos.map((ej) => (
              <li key={ej}>
                <Chip
                  onClick={() => {
                    setTexto(ej);
                    campo.current?.focus();
                  }}
                >
                  {ej}
                </Chip>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div
        ref={zonaResultado}
        className="scroll-mt-20"
        aria-live="polite"
        aria-busy={estado.tipo === "cargando"}
      >
        {estado.tipo === "cargando" ? <Cargando /> : null}
        {estado.tipo === "error" ? (
          <div role="alert" className="animate-enter border-border bg-card rounded-xl border p-5">
            <p className="flex items-center gap-2 font-serif text-xl">
              <TriangleAlert aria-hidden strokeWidth={1.5} className="text-brass-text size-5" />
              {t.errorTitulo}
            </p>
            <p className="text-muted-foreground mt-2 text-sm">{estado.message}</p>
            {estado.code !== "invalid_input" && estado.code !== "unauthorized" ? (
              <Button variant="outline" className="mt-4" onClick={enviar} disabled={!valido}>
                {t.reintentar}
              </Button>
            ) : null}
          </div>
        ) : null}
        {estado.tipo === "ok" ? (
          <>
            <p className="sr-only">{t.resultadoListo}</p>
            <Resultados
              respuesta={estado.respuesta}
              items={estado.items}
              urls={estado.urls}
              situacion={estado.situacion}
              motor={estado.motor}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}

function Cargando() {
  return (
    <div className="animate-enter space-y-4">
      <p
        role="status"
        className="border-border bg-card flex items-center gap-3 rounded-xl border p-4 font-serif text-xl"
      >
        <LoaderCircle
          aria-hidden
          strokeWidth={1.5}
          className="text-brass-text size-5 shrink-0 animate-spin"
        />
        {t.pensando}
      </p>
      {[0, 1].map((i) => (
        <div key={i} className="border-border flex gap-4 rounded-xl border p-4" aria-hidden="true">
          <Skeleton className="size-20 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-1/4" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
          </div>
        </div>
      ))}
    </div>
  );
}
