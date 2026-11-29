import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { FragranceForm } from "@/components/coleccion/FragranceForm";
import { Skeleton } from "@/components/ui/skeleton";
import { es } from "@/lib/i18n/es";
import { guessMarcaNombre, normalizeQuery, QUERY_MAX } from "@/lib/nuevo/flow";
import { crearFichaManualAction } from "../actions";

export const metadata: Metadata = { title: es.nuevo.manualTitulo };

const t = es.nuevo;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="space-y-6">
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <Manual searchParams={searchParams} />
    </Suspense>
  );
}

async function Manual({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.q) ? sp.q[0] : sp.q;
  const q = normalizeQuery((raw ?? "").slice(0, QUERY_MAX));
  const { marca, nombre } = guessMarcaNombre(q);

  return (
    <div className="max-w-2xl">
      <Link
        href={q ? `/coleccion/nuevo?${new URLSearchParams({ q }).toString()}` : "/coleccion/nuevo"}
        className="text-muted-foreground hover:text-foreground -ml-1 inline-flex min-h-11 items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
        {t.buscarOtra}
      </Link>
      <header className="animate-enter mt-2 mb-8 md:mb-10">
        <h1 className="font-serif text-4xl leading-tight font-medium tracking-tight md:text-5xl">
          {t.manualTitulo}
        </h1>
        <p className="text-muted-foreground mt-2 text-base">{t.manualSubtitulo}</p>
      </header>
      <FragranceForm
        idPrefix="manual"
        defaultValues={{ marca, nombre }}
        action={crearFichaManualAction}
        submitLabel={t.manualContinuar}
        cancelHref="/coleccion"
      />
    </div>
  );
}
