"use client";

import "./globals.css";

import { es } from "@/lib/i18n/es";

/** Último recurso: sustituye al layout raíz, así que define html y body. */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es">
      <body className="min-h-dvh">
        <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 py-12 text-center">
          <p className="font-serif text-2xl font-medium tracking-tight">{es.app.nombre}</p>
          <div className="bg-brass my-5 h-px w-12" aria-hidden="true" />
          <h1 className="font-serif text-4xl font-medium tracking-tight text-balance">
            {es.estados.errorTitulo}
          </h1>
          <p className="text-muted-foreground mt-3 text-pretty">{es.estados.errorTexto}</p>
          <button
            type="button"
            onClick={() => reset()}
            className="bg-primary text-primary-foreground mt-8 inline-flex h-11 items-center rounded-lg px-5 text-sm font-medium"
          >
            {es.estados.reintentar}
          </button>
        </main>
      </body>
    </html>
  );
}
