import { CalendarPlus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { esRecomendador } from "@/lib/i18n/recomendador";

import { FragranceImage } from "@/components/fragrance/FragranceImage";
import { Button } from "@/components/ui/button";
import type { Motor } from "@/lib/ai/motor";
import type { RecomendacionRespuesta } from "@/lib/ai/schemas";
import {
  enlaceMeLoPongo,
  itemsPorId,
  ordenarRecomendaciones,
  type ItemVista,
} from "@/lib/recomendador/resultados";

const t = esRecomendador;

type Props = {
  respuesta: RecomendacionRespuesta;
  items: readonly ItemVista[];
  /** Ruta de miniatura → URL firmada. */
  urls: Record<string, string>;
  /** Situación original, para precargar la ocasión en "Me lo pongo". */
  situacion: string;
  /** Quién generó la respuesta; con "reglas" se muestra la etiqueta "Sin IA · por reglas". */
  motor?: Motor;
};

const delay = (i: number) => ({ animationDelay: `${Math.min(i, 8) * 70}ms` });

/** Resultado completo: elección final, recomendaciones, aviso de "sin encaje" y comentario. */
export function Resultados({ respuesta, items, urls, situacion, motor }: Props) {
  const porId = itemsPorId(items);
  const urlDe = (it: ItemVista) => (it.imagen_thumb_path ? urls[it.imagen_thumb_path] : null);
  const recs = ordenarRecomendaciones(respuesta).filter((r) => porId.has(r.collection_item_id));
  const final = respuesta.eleccion_final;
  const finalItem = final ? porId.get(final.collection_item_id) : undefined;
  let n = 0;

  return (
    <div className="space-y-8">
      {motor === "reglas" ? (
        <p className="label-caps text-muted-foreground">{t.motorReglas}</p>
      ) : motor === "gemini" ? (
        <p className="label-caps text-muted-foreground">{t.motorGemini}</p>
      ) : null}
      {respuesta.sin_encaje_bueno ? (
        <div
          className="animate-enter border-brass bg-accent rounded-xl border p-5"
          style={delay(n++)}
        >
          <p className="font-serif text-2xl leading-tight">{t.sinEncajeTitulo}</p>
          <p className="text-muted-foreground mt-1">{t.sinEncajeTexto}</p>
        </div>
      ) : null}

      {finalItem && final ? (
        <section
          aria-labelledby="eleccion-final"
          className="animate-enter border-brass bg-card shadow-soft grid gap-5 rounded-xl border p-5 sm:grid-cols-[10rem_1fr] sm:items-center"
          style={delay(n++)}
        >
          <FragranceImage
            src={urlDe(finalItem)}
            marca={finalItem.marca}
            nombre={finalItem.nombre}
            sizes="(min-width: 640px) 160px, 100vw"
            className="mx-auto max-w-56 sm:max-w-none"
          />
          <div className="space-y-3">
            <h2 id="eleccion-final" className="label-caps text-brass-text">
              {t.eleccionFinal}
            </h2>
            <div>
              <p className="label-caps text-muted-foreground">{finalItem.marca}</p>
              <p className="font-serif text-3xl leading-tight">{finalItem.nombre}</p>
            </div>
            <p className="font-serif text-lg leading-relaxed italic">{final.frase}</p>
            <Acciones id={finalItem.id} situacion={situacion} />
          </div>
        </section>
      ) : null}

      {recs.length > 0 ? (
        <section aria-labelledby="otras" className="space-y-4">
          <h2 id="otras" className="label-caps text-muted-foreground">
            {respuesta.sin_encaje_bueno ? t.cercanas : t.otrasOpciones}
          </h2>
          <ul className="space-y-4">
            {recs.map((r) => {
              const it = porId.get(r.collection_item_id)!;
              return (
                <li
                  key={r.collection_item_id}
                  className="animate-enter bg-card border-border shadow-soft rounded-xl border p-4"
                  style={delay(n++)}
                >
                  <div className="flex gap-4">
                    <FragranceImage
                      src={urlDe(it)}
                      marca={it.marca}
                      nombre={it.nombre}
                      sizes="80px"
                      className="size-20 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="label-caps text-brass-text truncate">{it.marca}</p>
                      <p className="font-serif text-xl leading-tight">{it.nombre}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <div
                          role="img"
                          aria-label={t.encaje(r.puntuacion_encaje)}
                          className="bg-secondary h-1 w-24 overflow-hidden rounded-full"
                        >
                          <div
                            className="bg-brass h-full"
                            style={{ width: `${r.puntuacion_encaje}%` }}
                          />
                        </div>
                        <span aria-hidden className="text-muted-foreground text-xs tabular-nums">
                          {r.puntuacion_encaje}
                        </span>
                      </div>
                    </div>
                  </div>
                  <dl className="mt-4 space-y-3 text-sm leading-relaxed">
                    <div>
                      <dt className="label-caps text-muted-foreground">{t.porNotas}</dt>
                      <dd>{r.justificacion_notas}</dd>
                    </div>
                    <div>
                      <dt className="label-caps text-muted-foreground">{t.porExperiencia}</dt>
                      <dd>{r.justificacion_personal}</dd>
                    </div>
                  </dl>
                  {r.advertencia ? (
                    <p className="bg-accent mt-3 flex items-start gap-2 rounded-lg px-3 py-2 text-sm">
                      <TriangleAlert
                        aria-hidden
                        strokeWidth={1.5}
                        className="text-brass-text mt-0.5 size-4 shrink-0"
                      />
                      <span>
                        <span className="sr-only">{t.advertencia}: </span>
                        {r.advertencia}
                      </span>
                    </p>
                  ) : null}
                  <div className="mt-4">
                    <Acciones id={it.id} situacion={situacion} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <p
        className="animate-enter text-muted-foreground max-w-prose font-serif text-lg leading-relaxed"
        style={delay(n++)}
      >
        {respuesta.comentario_general}
      </p>
    </div>
  );
}

function Acciones({ id, situacion }: { id: string; situacion: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild>
        <Link href={enlaceMeLoPongo(id, situacion)}>
          <CalendarPlus aria-hidden strokeWidth={1.5} />
          {t.mePongo}
        </Link>
      </Button>
      <Button asChild variant="outline">
        <Link href={`/coleccion/${id}`}>{t.verFicha}</Link>
      </Button>
    </div>
  );
}
