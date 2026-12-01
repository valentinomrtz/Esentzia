import { PageHeader } from "@/components/layout/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { esEstados } from "@/lib/i18n/estados";
import { esColeccion } from "@/lib/i18n/coleccion";

/** Esqueleto de la colección: cabecera real y rejilla de tarjetas. */
export function ColeccionSkeleton() {
  return (
    <div role="status" aria-label={esEstados.cargandoPagina}>
      <PageHeader title={esColeccion.titulo} subtitle={esColeccion.subtitulo} />
      <Skeleton className="mb-6 h-11 w-full" />
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-square w-full rounded-lg" />
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-5 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
