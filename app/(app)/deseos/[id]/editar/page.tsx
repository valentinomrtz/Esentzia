import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { DeseoForm } from "@/components/deseos/DeseoForm";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getWishlistItem } from "@/lib/db/wishlist";
import { es } from "@/lib/i18n/es";
import { editarDeseoAction } from "../../actions";

export const metadata: Metadata = { title: es.lista.editarTitulo };

const t = es.lista;

type Params = Promise<{ id: string }>;

export default function Page({ params }: { params: Params }) {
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
          {t.editarTitulo}
        </h1>
      </header>
      <Suspense fallback={<Skeleton className="h-96 w-full" aria-busy="true" />}>
        <Editar params={params} />
      </Suspense>
    </div>
  );
}

async function Editar({ params }: { params: Params }) {
  const { id } = await params;
  const res = await getWishlistItem(id);
  if (!res.ok) {
    if (res.code === "not_found") notFound();
    return <EmptyState title={t.errorTitulo} description={t.errorTexto} />;
  }
  const w = res.data;
  return (
    <DeseoForm
      idPrefix="editar"
      action={editarDeseoAction.bind(null, w.id)}
      submitLabel={t.guardar}
      defaultValues={{
        marca: w.marca,
        nombre: w.nombre,
        familia_olfativa: w.familia_olfativa,
        acordes: w.acordes,
        motivo: w.motivo,
        precio_objetivo: w.precio_objetivo,
      }}
    />
  );
}
