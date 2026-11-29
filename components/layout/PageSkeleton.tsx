import { Skeleton } from "@/components/ui/skeleton";
import { es } from "@/lib/i18n/es";

/** Esqueleto de página: cabecera y bloques de contenido. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label={es.estados.cargandoPagina} className="space-y-8">
      <div className="space-y-3">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
      <Skeleton className="h-40 w-full rounded-xl" />
      <div className="flex gap-2">
        <Skeleton className="h-11 w-32 rounded-full" />
        <Skeleton className="h-11 w-40 rounded-full" />
      </div>
    </div>
  );
}
