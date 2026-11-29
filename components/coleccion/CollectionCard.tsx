import Link from "next/link";
import { FragranceImage } from "@/components/fragrance/FragranceImage";
import { RatingStars } from "@/components/coleccion/RatingStars";
import { isNivelBajo } from "@/lib/coleccion/labels";
import { es } from "@/lib/i18n/es";
import { familiaLabel } from "@/lib/providers/families";
import type { CollectionItemWithFragrance } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  item: CollectionItemWithFragrance;
  /** URL firmada de la miniatura (o undefined si no hay imagen). */
  thumbUrl?: string;
  /** Primeras tarjetas: carga prioritaria (LCP). */
  priority?: boolean;
};

function Avisos({ item, className }: { item: CollectionItemWithFragrance; className?: string }) {
  const bajo = isNivelBajo(item.nivel_restante);
  if (!bajo && item.activo) return null;
  return (
    <span className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      {!item.activo ? (
        <span className="label-caps text-muted-foreground">{es.coleccion.archivado}</span>
      ) : null}
      {bajo ? (
        <span
          className="label-caps text-destructive-text"
          aria-label={es.coleccion.nivelBajoAria(item.nivel_restante)}
        >
          {es.coleccion.nivelBajo}
        </span>
      ) : null}
    </span>
  );
}

/** Tarjeta de la cuadrícula: miniatura, nombre en serif, marca en mayúsculas pequeñas. */
export function CollectionCard({ item, thumbUrl, priority }: Props) {
  const f = item.fragrance;
  const familia = familiaLabel(f.familia_olfativa);
  return (
    <li>
      <Link
        href={`/coleccion/${item.id}`}
        aria-label={`${es.coleccion.verFicha} ${f.marca} ${f.nombre}`}
        className="group block space-y-3 rounded-lg"
      >
        <div className={cn("overflow-hidden rounded-lg", !item.activo && "opacity-70")}>
          <FragranceImage
            src={thumbUrl}
            blur={f.imagen_blur}
            marca={f.marca}
            nombre={f.nombre}
            priority={priority}
            sizes="(min-width: 1280px) 20vw, (min-width: 768px) 28vw, 46vw"
            className="transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </div>
        <div className="space-y-1">
          <p className="label-caps text-muted-foreground truncate">{f.marca}</p>
          <h2 className="font-serif text-xl leading-tight font-medium text-balance">{f.nombre}</h2>
          <p className="text-muted-foreground truncate text-sm">{familia ?? " "}</p>
          <RatingStars value={item.valoracion_personal} />
          <Avisos item={item} />
        </div>
      </Link>
    </li>
  );
}

/** Fila compacta de la vista de lista. */
export function CollectionRow({ item, thumbUrl }: Props) {
  const f = item.fragrance;
  const familia = familiaLabel(f.familia_olfativa);
  return (
    <li>
      <Link
        href={`/coleccion/${item.id}`}
        aria-label={`${es.coleccion.verFicha} ${f.marca} ${f.nombre}`}
        className="hover:bg-muted/60 -mx-2 flex min-h-16 items-center gap-4 rounded-lg px-2 py-2 transition-colors"
      >
        {thumbUrl ? (
          <FragranceImage
            src={thumbUrl}
            blur={f.imagen_blur}
            marca={f.marca}
            nombre={f.nombre}
            sizes="64px"
            className={cn("w-14 shrink-0 sm:w-16", !item.activo && "opacity-70")}
          />
        ) : (
          <span
            aria-hidden
            className="bg-secondary border-border text-brass-text flex size-14 shrink-0 items-center justify-center rounded-lg border font-serif text-3xl sm:size-16"
          >
            {(f.marca.trim().match(/\p{L}|\p{N}/u)?.[0] ?? "·").toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="label-caps text-muted-foreground truncate">{f.marca}</p>
          <p className="truncate font-serif text-lg leading-tight font-medium">{f.nombre}</p>
          <p className="text-muted-foreground truncate text-sm">
            {[familia].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <RatingStars value={item.valoracion_personal} />
          <Avisos item={item} className="justify-end" />
        </div>
      </Link>
    </li>
  );
}
