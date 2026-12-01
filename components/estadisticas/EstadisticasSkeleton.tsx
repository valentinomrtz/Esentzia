import { Skeleton } from "@/components/ui/skeleton";

export function EstadisticasSkeleton() {
  return (
    <div aria-busy="true" className="space-y-8">
      <Skeleton className="h-10 w-56" />
      <div className="grid grid-cols-3 gap-3">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}
