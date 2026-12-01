import type { Metadata } from "next";
import { Heart, Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { CompartirLista } from "@/components/deseos/CompartirLista";
import { DeseoActions } from "@/components/deseos/DeseoActions";
import { ShopButtons } from "@/components/deseos/ShopButtons";
import { FragranceImage } from "@/components/fragrance/FragranceImage";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getWishlistShare } from "@/lib/db/share";
import { countWishlistByEstado, listWishlist } from "@/lib/db/wishlist";
import { parseEstadoDeseo } from "@/lib/deseos/estado";
import { es } from "@/lib/i18n/es";
import { getSignedImageUrls } from "@/lib/images/storage";
import { familiaLabel } from "@/lib/providers/families";
import { ESTADOS_DESEO } from "@/lib/schemas/enums";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: es.deseos.titulo };

const t = es.lista;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <header className="animate-enter mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between md:mb-10">
        <div>
          <h1 className="font-serif text-4xl leading-tight font-medium tracking-tight md:text-5xl">
            {es.deseos.titulo}
          </h1>
          <p className="text-muted-foreground mt-2 text-base">{es.deseos.subtitulo}</p>
        </div>
        <Button asChild size="lg" className="w-full sm:w-auto">
          <Link href="/deseos/nuevo">
            <Plus aria-hidden strokeWidth={1.5} />
            {t.anadir}
          </Link>
        </Button>
      </header>
      <Suspense fallback={<DeseosSkeleton />}>
        <Deseos searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<Skeleton className="mt-10 h-40 w-full" />}>
        <Compartir />
      </Suspense>
    </>
  );
}

async function Compartir() {
  const res = await getWishlistShare();
  if (!res.ok) {
    return (
      <p role="alert" className="text-muted-foreground mt-10 text-sm">
        {es.deseos.compartir.errorCarga}
      </p>
    );
  }
  return <CompartirLista inicial={res.data} />;
}

function DeseosSkeleton() {
  return (
    <div aria-busy="true" className="space-y-4">
      <span className="sr-only">{es.comun.cargando}</span>
      <Skeleton className="h-11 w-full max-w-md" />
      {[0, 1].map((i) => (
        <Skeleton key={i} className="h-40 w-full" />
      ))}
    </div>
  );
}

async function Deseos({ searchParams }: { searchParams: SearchParams }) {
  const estado = parseEstadoDeseo((await searchParams).estado);
  const [res, counts] = await Promise.all([listWishlist({ estado }), countWishlistByEstado()]);

  const tabs = (
    <nav aria-label={t.pestanas} className="mb-6">
      <ul className="border-border flex gap-1 border-b">
        {ESTADOS_DESEO.map((e) => {
          const activo = e === estado;
          return (
            <li key={e}>
              <Link
                href={e === "deseado" ? "/deseos" : `/deseos?estado=${e}`}
                aria-current={activo ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm",
                  activo
                    ? "border-brass text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground border-transparent",
                )}
              >
                {t.estados[e]}
                {counts.ok ? (
                  <span className="text-muted-foreground text-xs">{counts.data[e]}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  if (!res.ok) {
    return (
      <>
        {tabs}
        <EmptyState
          icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
          title={t.errorTitulo}
          description={t.errorTexto}
          action={
            <Button asChild variant="outline">
              <Link href="/deseos">{es.estados.reintentar}</Link>
            </Button>
          }
        />
      </>
    );
  }

  if (res.data.length === 0) {
    const titulo =
      estado === "deseado"
        ? es.deseos.vacioTitulo
        : estado === "comprado"
          ? t.vacioComprado
          : t.vacioDescartado;
    return (
      <>
        {tabs}
        <EmptyState
          icon={<Heart strokeWidth={1.25} className="size-10" />}
          title={titulo}
          description={t.vacioTexto}
          action={
            estado === "deseado" ? (
              <Button asChild>
                <Link href="/deseos/nuevo">{t.anadir}</Link>
              </Button>
            ) : undefined
          }
        />
      </>
    );
  }

  const urls = await getSignedImageUrls(res.data.map((w) => w.imagen_thumb_path));

  return (
    <>
      {tabs}
      <ul className="space-y-4">
        {res.data.map((w) => {
          const familia = familiaLabel(w.familia_olfativa);
          const nombre = `${w.marca} ${w.nombre}`;
          const thumb = w.imagen_thumb_path ? (urls[w.imagen_thumb_path] ?? null) : null;
          return (
            <li key={w.id}>
              <Card>
                <CardContent className="space-y-4">
                  <div className="flex gap-4">
                    <div className="w-20 shrink-0 sm:w-24">
                      <FragranceImage
                        src={thumb}
                        blur={w.imagen_blur}
                        marca={w.marca}
                        nombre={w.nombre}
                        sizes="96px"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="label-caps text-brass-text truncate">{w.marca}</p>
                      <h2 className="font-serif text-2xl leading-tight font-medium">{w.nombre}</h2>
                      {familia ? <p className="text-muted-foreground text-sm">{familia}</p> : null}
                      {w.acordes.length > 0 ? (
                        <p className="text-muted-foreground text-sm">
                          <span className="sr-only">{t.notas}: </span>
                          {w.acordes.join(" · ")}
                        </p>
                      ) : null}
                      {w.precio_objetivo != null ? (
                        <p className="text-sm">
                          <span className="text-muted-foreground">{t.precio}: </span>
                          <span className="text-brass-text font-serif text-lg">
                            {t.precioValor(Number(w.precio_objetivo))}
                          </span>
                        </p>
                      ) : null}
                    </div>
                  </div>
                  {w.motivo ? (
                    <p className="text-sm whitespace-pre-line">
                      <span className="text-muted-foreground">{t.motivo}: </span>
                      {w.motivo}
                    </p>
                  ) : null}
                  {w.estado !== "descartado" ? (
                    <ShopButtons marca={w.marca} nombre={w.nombre} />
                  ) : null}
                  <DeseoActions
                    id={w.id}
                    nombre={nombre}
                    estado={w.estado}
                    collectionItemId={w.collection_item_id}
                  />
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
    </>
  );
}
