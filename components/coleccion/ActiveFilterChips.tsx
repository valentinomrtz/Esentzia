import { X } from "lucide-react";
import Link from "next/link";
import {
  activeFilters,
  buildCollectionHref,
  clearedFilters,
  type Vista,
} from "@/lib/coleccion/filters";
import { esColeccion } from "@/lib/i18n/coleccion";
import type { CollectionFilters } from "@/lib/schemas/collection-filters";

type Props = { filters: CollectionFilters; vista: Vista };

/** Chips de filtros activos; cada uno es un enlace que lo quita. */
export function ActiveFilterChips({ filters, vista }: Props) {
  const active = activeFilters(filters);
  if (active.length === 0) return null;
  return (
    <ul
      aria-label={esColeccion.filtrosActivos}
      className="flex flex-wrap items-center gap-x-2 gap-y-3"
    >
      {active.map((a) => (
        <li key={a.key}>
          <Link
            href={buildCollectionHref(a.without, vista)}
            aria-label={`${esColeccion.quitarFiltro}: ${a.label}`}
            className="label-caps border-brass bg-accent hover:bg-secondary relative inline-flex min-h-8 items-center gap-1.5 rounded-full border py-1 pr-2 pl-3 transition-colors before:absolute before:inset-x-0 before:-inset-y-2 before:content-['']"
          >
            {a.label}
            <X aria-hidden strokeWidth={1.5} className="size-3.5" />
          </Link>
        </li>
      ))}
      <li>
        <Link
          href={buildCollectionHref(clearedFilters(filters), vista)}
          className="text-brass-text inline-flex min-h-11 items-center px-2 text-sm underline-offset-4 hover:underline"
        >
          {esColeccion.limpiarFiltros}
        </Link>
      </li>
    </ul>
  );
}
