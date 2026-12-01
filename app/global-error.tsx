"use client";

import "./globals.css";

import { Wordmark } from "@/components/brand/Wordmark";
import { esEstados } from "@/lib/i18n/estados";
import { SCRIPT_TEMA } from "@/lib/theme/theme";

/** Último recurso: sustituye al layout raíz, así que define html y body. */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-dvh">
        <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-brass-light">
            <Wordmark size={14} />
          </p>
          <div className="bg-brass my-5 h-px w-12" aria-hidden="true" />
          <h1 className="font-serif text-3xl text-balance">{esEstados.errorTitulo}</h1>
          <p className="text-muted-foreground mt-3 text-pretty">{esEstados.errorTexto}</p>
          <button
            type="button"
            onClick={() => reset()}
            className="bg-primary text-primary-foreground mt-8 inline-flex h-11 items-center rounded-lg px-5 text-sm font-medium"
          >
            {esEstados.reintentar}
          </button>
        </main>
      </body>
    </html>
  );
}
