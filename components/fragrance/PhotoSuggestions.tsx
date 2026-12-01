"use client";

import { esImagenes } from "@/lib/i18n/imagenes";
import type { Candidata } from "@/lib/providers/images/schema";
import { Button } from "@/components/ui/button";

const t = esImagenes;

type Props = {
  candidatas: Candidata[];
  disabled: boolean;
  onElegir: (c: Candidata) => void;
  onNinguna: () => void;
};

/**
 * Fotos propuestas con su atribución. Las miniaturas se cargan desde la fuente (OBF u Openverse)
 * sin referer; la foto elegida la descarga y la guarda el servidor, nunca el navegador.
 */
export function PhotoSuggestions({ candidatas, disabled, onElegir, onNinguna }: Props) {
  return (
    <section aria-labelledby="propuestas-titulo" className="grid gap-3" data-testid="propuestas">
      <div>
        <h4 id="propuestas-titulo" className="font-serif text-lg">
          {t.propuestasTitulo}
        </h4>
        <p className="text-muted-foreground text-sm">{t.propuestasAyuda}</p>
      </div>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {candidatas.map((c, i) => (
          <li key={c.id} className="border-border grid content-start gap-2 rounded-lg border p-2">
            <div className="bg-secondary aspect-square w-full overflow-hidden rounded-md">
              {/* Miniatura remota de una fuente con licencia libre; no pasa por next/image. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={c.miniatura}
                alt={t.fotoPropuestaAlt(i + 1)}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="size-full object-cover"
              />
            </div>
            <p className="text-muted-foreground text-xs break-words">
              {c.texto_atribucion}
              {" · "}
              <a
                href={c.url_origen}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground underline underline-offset-2"
              >
                {t.verOrigen}
                <span className="sr-only"> {t.abreNuevaPestana}</span>
              </a>
              {" · "}
              <a
                href={c.licencia_url}
                target="_blank"
                rel="noopener noreferrer license"
                className="hover:text-foreground underline underline-offset-2"
              >
                {c.licencia}
                <span className="sr-only"> {t.abreNuevaPestana}</span>
              </a>
            </p>
            <Button
              onClick={() => onElegir(c)}
              disabled={disabled}
              aria-label={t.usarFotoDe(i + 1, c.autor)}
            >
              {t.usarFoto}
            </Button>
          </li>
        ))}
      </ul>
      <Button
        variant="ghost"
        onClick={onNinguna}
        disabled={disabled}
        className="justify-self-center"
      >
        {t.ningunaFoto}
      </Button>
    </section>
  );
}
