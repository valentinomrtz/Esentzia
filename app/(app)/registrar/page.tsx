import type { Metadata } from "next";
import { CalendarPlus, History, Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { RegistrarUso, type RegistrarItem } from "@/components/uso/RegistrarUso";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { listCollection } from "@/lib/db/collection";
import { usageStats } from "@/lib/db/usage";
import { es } from "@/lib/i18n/es";
import { getSignedImageUrls } from "@/lib/images/storage";
import { idSchema } from "@/lib/schemas/common";

export const metadata: Metadata = { title: es.registrar.titulo };

const t = es.uso;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader title={es.registrar.titulo} subtitle={es.registrar.subtitulo} />
      <Suspense fallback={<RegistrarSkeleton />}>
        <Registrar searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function RegistrarSkeleton() {
  return (
    <div aria-busy="true" className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
      <span className="sr-only">{es.comun.cargando}</span>
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="aspect-square w-full" />
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-4 w-full" />
        </div>
      ))}
    </div>
  );
}

async function Registrar({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const rawItem = Array.isArray(sp.item) ? sp.item[0] : sp.item;
  const initialItemId = idSchema.safeParse(rawItem).success ? rawItem : undefined;
  const rawOcasion = Array.isArray(sp.ocasion) ? sp.ocasion[0] : sp.ocasion;
  const initialOcasion = rawOcasion?.trim().slice(0, 200) || undefined;

  const [res, stats] = await Promise.all([listCollection({ estado: "activos" }), usageStats()]);

  if (!res.ok) {
    return (
      <EmptyState
        icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
        title={t.errorTitulo}
        description={t.errorTexto}
        action={
          <Button asChild variant="outline">
            <Link href="/registrar">{es.estados.reintentar}</Link>
          </Button>
        }
      />
    );
  }

  if (res.data.length === 0) {
    return (
      <EmptyState
        icon={<CalendarPlus strokeWidth={1.25} className="size-10" />}
        title={t.sinColeccionTitulo}
        description={t.sinColeccionTexto}
        action={
          <Button asChild>
            <Link href="/coleccion/nuevo">
              <Plus aria-hidden strokeWidth={1.5} />
              {t.sinColeccionAccion}
            </Link>
          </Button>
        }
      />
    );
  }

  // Más usados primero (empate: uso más reciente); los que nunca se han usado, al final.
  const orden = new Map((stats.ok ? stats.data : []).map((s, i) => [s.collection_item_id, i]));
  const usos = new Map((stats.ok ? stats.data : []).map((s) => [s.collection_item_id, s.usos]));
  const sorted = [...res.data].sort(
    (a, b) => (orden.get(a.id) ?? Infinity) - (orden.get(b.id) ?? Infinity),
  );
  const urls = await getSignedImageUrls(sorted.map((i) => i.fragrance.imagen_thumb_path));
  const items: RegistrarItem[] = sorted.map((i) => ({
    id: i.id,
    marca: i.fragrance.marca,
    nombre: i.fragrance.nombre,
    thumbUrl: i.fragrance.imagen_thumb_path ? (urls[i.fragrance.imagen_thumb_path] ?? null) : null,
    blur: i.fragrance.imagen_blur,
    usos: usos.get(i.id) ?? 0,
  }));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">{t.elegirAyuda}</p>
        <Button asChild variant="outline">
          <Link href="/registrar/historial">
            <History aria-hidden strokeWidth={1.5} />
            {t.historialEnlace}
          </Link>
        </Button>
      </div>
      <RegistrarUso items={items} initialItemId={initialItemId} initialOcasion={initialOcasion} />
    </div>
  );
}
