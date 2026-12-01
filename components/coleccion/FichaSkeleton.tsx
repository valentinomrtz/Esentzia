import { Skeleton } from "@/components/ui/skeleton";
import { esEstados } from "@/lib/i18n/estados";

/** Esqueleto de la ficha: imagen a la izquierda, datos a la derecha. */
export function FichaSkeleton() {
  return (
    <div role="status" aria-label={esEstados.cargandoPagina} className="space-y-10">
      <Skeleton className="h-5 w-40" />
      <div className="grid gap-8 md:grid-cols-[minmax(0,22rem)_1fr]">
        <Skeleton className="aspect-square w-full rounded-lg" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="flex gap-2 pt-4">
            <Skeleton className="h-11 w-28" />
            <Skeleton className="h-11 w-36" />
          </div>
        </div>
      </div>
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}
