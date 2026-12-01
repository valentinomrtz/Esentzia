"use client";

import { NativeSelect } from "@/components/coleccion/NativeSelect";
import { Label } from "@/components/ui/label";
import { estacionLabel, momentoLabel, ocasionLabel } from "@/lib/coleccion/labels";
import { esColeccion } from "@/lib/i18n/coleccion";
import { FAMILIAS } from "@/lib/providers/families";
import type { CollectionFilters } from "@/lib/schemas/collection-filters";
import {
  ESTACIONES,
  ESTADOS_COLECCION,
  MOMENTOS,
  OCASIONES_SUGERIDAS,
  ORDENES_COLECCION,
} from "@/lib/schemas/constants";

const c = esColeccion;

/** Campos del panel de filtros (selects nativos: cómodos en móvil y accesibles). */
export function PanelFields({
  idPrefix,
  filters,
  onChange,
}: {
  idPrefix: string;
  filters: CollectionFilters;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}) {
  const f = filters;
  // Ocasiones: las sugeridas más la que esté activa si es libre.
  const ocasiones: string[] = [...OCASIONES_SUGERIDAS];
  if (f.ocasion && !ocasiones.includes(f.ocasion)) ocasiones.push(f.ocasion);
  const field = (name: string, label: string, children: React.ReactNode, value: string) => (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={`${idPrefix}-${name}`} className="text-muted-foreground text-xs">
        {label}
      </Label>
      <NativeSelect
        id={`${idPrefix}-${name}`}
        name={name}
        defaultValue={value}
        onChange={onChange}
        className="h-10"
      >
        {children}
      </NativeSelect>
    </div>
  );
  return (
    <>
      {field(
        "familia",
        c.familia,
        <>
          <option value="">{c.todas}</option>
          {FAMILIAS.map((x) => (
            <option key={x.slug} value={x.slug}>
              {x.label}
            </option>
          ))}
          {f.familia && !FAMILIAS.some((x) => x.slug === f.familia) ? (
            <option value={f.familia}>{f.familia}</option>
          ) : null}
        </>,
        f.familia ?? "",
      )}
      {field(
        "estacion",
        c.estacion,
        <>
          <option value="">{c.todas}</option>
          {ESTACIONES.map((x) => (
            <option key={x} value={x}>
              {estacionLabel(x)}
            </option>
          ))}
        </>,
        f.estacion ?? "",
      )}
      {field(
        "momento",
        c.momento,
        <>
          <option value="">{c.todos}</option>
          {MOMENTOS.map((x) => (
            <option key={x} value={x}>
              {momentoLabel(x)}
            </option>
          ))}
        </>,
        f.momento ?? "",
      )}
      {field(
        "ocasion",
        c.ocasion,
        <>
          <option value="">{c.todas}</option>
          {ocasiones.map((x) => (
            <option key={x} value={x}>
              {ocasionLabel(x)}
            </option>
          ))}
        </>,
        f.ocasion ?? "",
      )}
      {field(
        "valoracion",
        c.valoracion,
        <>
          <option value="">{c.cualquiera}</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {c.valoracionDesde(n)}
            </option>
          ))}
        </>,
        f.valoracion ? String(f.valoracion) : "",
      )}
      {field(
        "estado",
        c.estado,
        <>
          {ESTADOS_COLECCION.map((x) => (
            <option key={x} value={x}>
              {c.estados[x]}
            </option>
          ))}
        </>,
        f.estado,
      )}
      {field(
        "orden",
        c.orden,
        <>
          {ORDENES_COLECCION.map((x) => (
            <option key={x} value={x}>
              {c.ordenes[x]}
            </option>
          ))}
        </>,
        f.orden,
      )}
    </>
  );
}
