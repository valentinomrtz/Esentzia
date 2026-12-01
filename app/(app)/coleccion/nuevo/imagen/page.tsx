import type { Metadata } from "next";
import { CircleCheck, ExternalLink, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { ImagenAltaPicker } from "@/components/fragrance/ImagenAltaPicker";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { buildImageSearchUrl } from "@/lib/config/image-search";
import { getCollectionItem } from "@/lib/db/collection";
import { es } from "@/lib/i18n/es";
import { getSignedImageUrls } from "@/lib/images/storage";
import { idSchema } from "@/lib/schemas/common";

export const metadata: Metadata = { title: es.nuevo.imagenTitulo };

const t = es.nuevo;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="space-y-6">
          <Skeleton className="h-12 w-1/2" />
          <Skeleton className="aspect-square w-full max-w-sm" />
        </div>
      }
    >
      <Imagen searchParams={searchParams} />
    </Suspense>
  );
}

async function Imagen({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.item) ? sp.item[0] : sp.item;
  const id = idSchema.safeParse(raw);
  const res = id.success ? await getCollectionItem(id.data) : null;

  if (!res || !res.ok) {
    return (
      <EmptyState
        className="mt-6"
        icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
        title={t.imagenErrorTitulo}
        description={t.errorPasoDatosTexto}
        action={
          <Button asChild variant="outline">
            <Link href="/coleccion">{es.nuevo.volverColeccion}</Link>
          </Button>
        }
      />
    );
  }

  const item = res.data;
  const f = item.fragrance;
  const urls = await getSignedImageUrls([f.imagen_path]);
  const imageUrl = f.imagen_path ? (urls[f.imagen_path] ?? null) : null;

  return (
    <div className="max-w-2xl space-y-8">
      <header className="animate-enter">
        <p className="label-caps text-brass-text flex items-center gap-2">
          <CircleCheck aria-hidden strokeWidth={1.5} className="size-4" />
          {f.marca}
        </p>
        <h1 className="mt-1 font-serif text-4xl leading-tight font-medium tracking-tight md:text-5xl">
          {t.imagenTitulo}
        </h1>
        <p className="text-muted-foreground mt-2 text-base">
          {f.nombre}. {t.imagenSubtitulo}
        </p>
      </header>

      <ImagenAltaPicker
        fragranceId={f.id}
        marca={f.marca}
        nombre={f.nombre}
        currentUrl={imageUrl}
        currentBlur={f.imagen_blur}
        currentAtribucion={f.imagen_atribucion}
        currentFuenteUrl={f.imagen_fuente_url}
        currentLicenciaUrl={f.imagen_licencia_url}
        extraActions={
          <div className="space-y-2">
            <Button asChild variant="outline" className="w-full">
              <a
                href={buildImageSearchUrl(f.marca, f.nombre)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink aria-hidden strokeWidth={1.5} />
                {t.buscarImagen}
                <span className="sr-only"> ({t.buscarImagenAbre})</span>
              </a>
            </Button>
            <p className="text-muted-foreground text-sm">{t.buscarImagenAyuda}</p>
          </div>
        }
      />

      <div className="border-border flex flex-col gap-3 border-t pt-8 sm:flex-row">
        <Button asChild size="lg" className="sm:flex-1">
          <Link href={`/coleccion/${item.id}`}>{t.verFicha}</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="sm:flex-1">
          <Link href="/coleccion/nuevo">{t.anadirOtro}</Link>
        </Button>
      </div>
    </div>
  );
}
