// Filas exportables de la colección (compartidas por el CSV y la vista imprimible).
import { esEnums } from "@/lib/i18n/enums";
import { esExportar } from "@/lib/i18n/exportar";
import type { CollectionItemWithFragrance } from "@/lib/types";
import { toCsv } from "./csv";

export type UsageSummary = { usos: number; ultimo_uso: string };

export type ExportRow = {
  marca: string;
  nombre: string;
  concentracion: string;
  familia: string;
  salida: string;
  corazon: string;
  fondo: string;
  tamanoMl: number | null;
  nivel: number;
  valoracion: number | null;
  ocasiones: string;
  estaciones: string;
  momentos: string;
  compra: string;
  usos: number;
  ultimoUso: string;
};

const LISTA = ", ";

const label = (map: Record<string, string>, key: string) => map[key] ?? key;

export function buildExportRows(
  items: readonly CollectionItemWithFragrance[],
  usage: ReadonlyMap<string, UsageSummary>,
): ExportRow[] {
  return items.map((it) => {
    const f = it.fragrance;
    const u = usage.get(it.id);
    return {
      marca: f.marca,
      nombre: f.nombre,
      concentracion: f.concentracion ? label(esEnums.concentracion, f.concentracion) : "",
      familia: f.familia_olfativa ?? "",
      salida: f.notas_salida.join(LISTA),
      corazon: f.notas_corazon.join(LISTA),
      fondo: f.notas_fondo.join(LISTA),
      tamanoMl: it.tamano_ml,
      nivel: it.nivel_restante,
      valoracion: it.valoracion_personal,
      ocasiones: it.etiquetas_ocasion.map((o) => label(esEnums.ocasion, o)).join(LISTA),
      estaciones: it.etiquetas_estacion.map((e) => label(esEnums.estacion, e)).join(LISTA),
      momentos: it.etiquetas_momento.map((m) => label(esEnums.momento, m)).join(LISTA),
      compra: it.fecha_compra ?? "",
      usos: u?.usos ?? 0,
      ultimoUso: u?.ultimo_uso ?? "",
    };
  });
}

const c = esExportar.columnas;
export const EXPORT_HEADERS = [
  c.marca,
  c.nombre,
  c.concentracion,
  c.familia,
  c.salida,
  c.corazon,
  c.fondo,
  c.tamano,
  c.nivel,
  c.valoracion,
  c.ocasiones,
  c.estaciones,
  c.momentos,
  c.compraFecha,
  c.usos,
  c.ultimoUso,
] as const;

export function collectionCsv(rows: readonly ExportRow[]): string {
  return toCsv(
    EXPORT_HEADERS,
    rows.map((r) => [
      r.marca,
      r.nombre,
      r.concentracion,
      r.familia,
      r.salida,
      r.corazon,
      r.fondo,
      r.tamanoMl,
      r.nivel,
      r.valoracion,
      r.ocasiones,
      r.estaciones,
      r.momentos,
      r.compra,
      r.usos,
      r.ultimoUso,
    ]),
  );
}

export type ExportTotals = { perfumes: number; ml: number; valoracionMedia: number | null };

export function exportTotals(rows: readonly ExportRow[]): ExportTotals {
  const ml = rows.reduce((s, r) => s + (r.tamanoMl ?? 0), 0);
  const val = rows.flatMap((r) => (r.valoracion ? [r.valoracion] : []));
  return {
    perfumes: rows.length,
    ml,
    valoracionMedia: val.length ? val.reduce((a, b) => a + b, 0) / val.length : null,
  };
}
