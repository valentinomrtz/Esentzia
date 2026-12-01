import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { DeseoForm } from "@/components/deseos/DeseoForm";
import { es } from "@/lib/i18n/es";
import { crearDeseoAction } from "../actions";

export const metadata: Metadata = { title: es.lista.nuevoTitulo };

const t = es.lista;

export default function Page() {
  return (
    <div className="max-w-2xl">
      <Link
        href="/deseos"
        className="text-muted-foreground hover:text-foreground -ml-1 inline-flex min-h-11 items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
        {t.volver}
      </Link>
      <header className="animate-enter mt-2 mb-8 md:mb-10">
        <h1 className="font-serif text-4xl leading-tight font-medium tracking-tight md:text-5xl">
          {t.nuevoTitulo}
        </h1>
        <p className="text-muted-foreground mt-2 text-base">{t.nuevoSubtitulo}</p>
      </header>
      <DeseoForm action={crearDeseoAction} submitLabel={t.guardar} />
    </div>
  );
}
