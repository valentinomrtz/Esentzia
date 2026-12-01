import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/layout/PageHeader";
import { es } from "@/lib/i18n/es";

export const metadata: Metadata = { title: es.creditos.titulo };

const linkClass = "text-brass-text underline underline-offset-4 hover:no-underline";

export default function Page() {
  const t = es.creditos;
  return (
    <>
      <Link
        href="/coleccion"
        className="text-muted-foreground hover:text-foreground mb-2 -ml-1 inline-flex min-h-11 items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
        {t.volver}
      </Link>
      <PageHeader title={t.titulo} subtitle={t.subtitulo} />

      <div className="max-w-2xl space-y-10">
        <section aria-labelledby="creditos-datos" className="space-y-3">
          <h2 id="creditos-datos" className="font-serif text-3xl font-medium tracking-tight">
            {t.datosTitulo}
          </h2>
          <p>
            {t.datosPrefijo}{" "}
            <a
              href="https://www.scento.com/developers/perfume-api"
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              Scento Perfume API
            </a>
            , scento.com
          </p>
          <p className="text-muted-foreground text-sm">{t.fragella}</p>
          <p className="text-muted-foreground text-sm">{t.noScraping}</p>
        </section>

        <section aria-labelledby="creditos-imagenes" className="space-y-3">
          <h2 id="creditos-imagenes" className="font-serif text-3xl font-medium tracking-tight">
            {t.imagenesTitulo}
          </h2>
          <p>{t.imagenesTexto}</p>
          <p className="text-muted-foreground text-sm">{t.imagenesProveedor}</p>
          <p>
            <a
              href="https://world.openbeautyfacts.org/"
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              {t.obfEnlace}
            </a>
            : fotos de productos con licencia{" "}
            <a
              href="https://creativecommons.org/licenses/by-sa/3.0/"
              target="_blank"
              rel="noopener noreferrer license"
              className={linkClass}
            >
              {t.obfLicenciaEnlace}
            </a>
            .
          </p>
          <p>
            <a
              href="https://openverse.org/"
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              {t.openverseEnlace}
            </a>
            : fotos de Wikimedia Commons y Flickr con licencias Creative Commons. La ficha de cada
            perfume indica el autor y la licencia de su foto.
          </p>
        </section>
      </div>
    </>
  );
}
