import type { Metadata } from "next";
import { Suspense } from "react";

import { Analisis } from "@/components/huecos/Analisis";
import { PageHeader } from "@/components/layout/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { es } from "@/lib/i18n/es";
import { isFamiliaSlug } from "@/lib/providers/families";

export const metadata: Metadata = { title: es.huecos.titulo };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ familia?: string | string[] }>;
}) {
  const { familia } = await searchParams;
  const f = typeof familia === "string" && isFamiliaSlug(familia) ? familia : null;
  return (
    <>
      <PageHeader title={es.huecos.titulo} subtitle={es.huecos.subtitulo} />
      <Suspense fallback={<AnalisisSkeleton />}>
        <Analisis familiaInicial={f} />
      </Suspense>
    </>
  );
}

function AnalisisSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <Skeleton className="h-8 w-2/3" />
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-8" />
        ))}
      </div>
      <Skeleton className="h-24" />
    </div>
  );
}
