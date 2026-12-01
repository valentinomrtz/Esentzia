import type { Metadata } from "next";
import { Heart, TriangleAlert } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { SharedWishCard } from "@/components/deseos/SharedWishCard";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getSharedWishlist } from "@/lib/db/shared-wishlist";
import { es } from "@/lib/i18n/es";

const t = es.compartido;

// `proxy.ts` ya devuelve un 404 real si el token no es válido o está revocado, y fija
// Cache-Control: private, no-store, Referrer-Policy: no-referrer y X-Robots-Tag. Aquí se repite
// la comprobación (defensa en profundidad y revocación entre ambas consultas).
export const metadata: Metadata = {
  title: t.tituloPagina,
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

type Params = PageProps<"/compartido/[token]">["params"];

export default function Page({ params }: { params: Params }) {
  return (
    <>
      <header className="animate-enter mb-8 md:mb-10">
        <h1 className="font-serif text-4xl leading-tight font-medium tracking-tight md:text-5xl">
          {t.titulo}
        </h1>
        <p className="text-muted-foreground mt-2 text-base">{t.subtitulo}</p>
      </header>
      <Suspense fallback={<ListaSkeleton />}>
        <Lista params={params} />
      </Suspense>
    </>
  );
}

function ListaSkeleton() {
  return (
    <div aria-busy="true" className="space-y-4">
      <span className="sr-only">{es.comun.cargando}</span>
      {[0, 1].map((i) => (
        <Skeleton key={i} className="h-40 w-full" />
      ))}
    </div>
  );
}

async function Lista({ params }: { params: Params }) {
  const { token } = await params;
  const res = await getSharedWishlist(token);
  if (res.status === "not_found") notFound();
  if (res.status === "error") {
    return (
      <EmptyState
        icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
        title={t.errorTitulo}
        description={t.errorTexto}
      />
    );
  }
  if (res.items.length === 0) {
    return (
      <EmptyState
        icon={<Heart strokeWidth={1.25} className="size-10" />}
        title={t.vacioTitulo}
        description={t.vacioTexto}
      />
    );
  }
  return (
    <>
      <p className="label-caps text-muted-foreground mb-4">{t.totalDeseos(res.items.length)}</p>
      <ul className="space-y-4">
        {res.items.map((w, i) => (
          <li key={`${i}-${w.marca}-${w.nombre}`}>
            <SharedWishCard wish={w} />
          </li>
        ))}
      </ul>
    </>
  );
}
