import { LayoutGrid, List } from "lucide-react";
import Link from "next/link";
import { buildCollectionHref, type Vista } from "@/lib/coleccion/filters";
import type { CollectionFilters } from "@/lib/schemas/collection-filters";
import { cn } from "@/lib/utils";
import { esColeccion } from "@/lib/i18n/coleccion";

type Props = { filters: CollectionFilters; vista: Vista };

const OPCIONES = [
  { vista: "grid", label: esColeccion.vistaGrid, Icon: LayoutGrid },
  { vista: "lista", label: esColeccion.vistaLista, Icon: List },
] as const;

/** Conmutador cuadrícula/lista: enlaces que cambian `vista` en la URL (funciona sin JS). */
export function ViewToggle({ filters, vista }: Props) {
  return (
    <nav
      aria-label={esColeccion.vista}
      className="border-border inline-flex rounded-lg border p-0.5"
    >
      {OPCIONES.map(({ vista: v, label, Icon }) => {
        const active = v === vista;
        return (
          <Link
            key={v}
            href={buildCollectionHref(filters, v)}
            aria-label={label}
            aria-current={active ? "true" : undefined}
            scroll={false}
            className={cn(
              "inline-flex size-10 items-center justify-center rounded-md transition-colors",
              active ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon aria-hidden strokeWidth={1.5} className="size-5" />
          </Link>
        );
      })}
    </nav>
  );
}
