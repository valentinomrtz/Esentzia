// Mapeo puro Fragella → esquema interno. "Image URL" no se usa (términos de Fragella).
import { LIMITS } from "@/lib/schemas/limits";
import { familiaFromAcordes, normalizeKey } from "../families";
import { translateAccords, translateNotes } from "../i18n/notes-es";
import type { FragellaItem } from "../schemas/fragella";
import {
  ATRIBUCION_PROVEEDOR,
  type NormalizedFragrance,
  type ProviderSearchResult,
} from "../types";
import {
  clampLista,
  clampTexto,
  isEstacionEn,
  isMomentoEn,
  mapAnio,
  mapConcentracion,
  mapGenero,
  mapSugerencias,
} from "./common";

/** Peso de "Main Accords Percentage" (cuanto mayor, más fuerte). */
const PESO: Record<string, number> = {
  dominant: 5,
  prominent: 4,
  moderate: 3,
  subtle: 2,
  faint: 1,
};

/**
 * Acordes ordenados de más a menos fuertes, en minúsculas: "Main Accords" (orden del
 * proveedor) reordenado por el peso de "Main Accords Percentage" si existe; si falta
 * "Main Accords", se usan las claves de "Main Accords Percentage".
 */
export function fragellaAcordes(item: FragellaItem): string[] {
  const base = item["Main Accords"] ?? [];
  const pct = item["Main Accords Percentage"] ?? {};
  const pesos = new Map(
    Object.entries(pct).map(([k, v]) => [normalizeKey(k), PESO[normalizeKey(v)] ?? 0]),
  );
  const lista = base.length > 0 ? base : Object.keys(pct);
  return lista
    .map((a, i) => ({ a: a.trim().toLowerCase(), i, p: pesos.get(normalizeKey(a)) ?? 0 }))
    .filter((x) => x.a.length > 0)
    .sort((x, y) => y.p - x.p || x.i - y.i)
    .map((x) => x.a);
}

/** Estaciones y día/noche más votadas (≥ 60 % de la mejor puntuación de su grupo). */
function sugerenciasDeRanking(item: FragellaItem) {
  const ranking = item["Season Ranking"] ?? [];
  const top = (rs: { name: string; score: number }[]) => {
    const max = Math.max(0, ...rs.map((r) => r.score));
    return max > 0 ? rs.filter((r) => r.score >= max * 0.6).map((r) => r.name) : [];
  };
  const seasons = top(ranking.filter((r) => isEstacionEn(r.name)));
  const hours = top(ranking.filter((r) => isMomentoEn(r.name)));
  return mapSugerencias(seasons, hours);
}

/** Slug de respaldo si falta `_id` (la doc de Fragella es incoherente en este campo). */
function slugify(s: string): string {
  return normalizeKey(s)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, LIMITS.idExterno);
}

/** `_id` si es utilizable; si no, slug "marca-nombre" (puede no servir para `getById`). */
export function fragellaExternalId(item: FragellaItem): string {
  const id = item._id?.trim();
  if (id && id.length <= LIMITS.idExterno) return id;
  return slugify(`${item.Brand} ${item.Name}`) || "sin-id";
}

/** Objeto de Fragella (búsqueda o detalle, misma forma) → ficha normalizada. */
export function mapFragellaItem(item: FragellaItem): NormalizedFragrance {
  const acordes = fragellaAcordes(item);
  const notas = (xs: readonly string[] | undefined) =>
    clampLista(translateNotes(xs ?? []), LIMITS.notas);
  const perfumistas = (item.perfumers ?? "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");

  const top = notas(item.Notes?.Top);
  const middle = notas(item.Notes?.Middle);
  const base = notas(item.Notes?.Base);
  const sinPiramide = top.length + middle.length + base.length === 0;

  return {
    marca: clampTexto(item.Brand, LIMITS.marca) ?? item.Brand,
    nombre: clampTexto(item.Name, LIMITS.nombre) ?? item.Name,
    anio: mapAnio(item.Year),
    perfumista: clampTexto(perfumistas, LIMITS.perfumista),
    familia_olfativa: familiaFromAcordes(acordes),
    acordes: clampLista(translateAccords(acordes), LIMITS.acordes),
    notas_salida: top,
    // Sin pirámide, "General Notes" va a corazón (mismo criterio que Scento).
    notas_corazon: sinPiramide ? notas(item["General Notes"]) : middle,
    notas_fondo: base,
    concentracion: mapConcentracion(item.OilType),
    genero_percibido: mapGenero(item.Gender),
    fuente: "fragella",
    id_externo: fragellaExternalId(item),
    url_fuente: null,
    atribucion: ATRIBUCION_PROVEEDOR.fragella.texto,
    sugerencias: sugerenciasDeRanking(item),
  };
}

/** Objeto de Fragella → resultado de búsqueda, con la ficha completa (ahorra cuota). */
export function mapFragellaSearchItem(item: FragellaItem): ProviderSearchResult {
  const ficha = mapFragellaItem(item);
  const principales = [
    ...translateNotes(item["General Notes"] ?? []),
    ...(ficha.notas_salida ?? []),
    ...(ficha.notas_corazon ?? []),
  ];
  return {
    id_externo: ficha.id_externo,
    marca: ficha.marca,
    nombre: ficha.nombre,
    anio: ficha.anio ?? null,
    familia: familiaFromAcordes(fragellaAcordes(item)),
    notas_principales: clampLista(principales, { items: 5, len: LIMITS.notas.len }),
    fuente: "fragella",
    url_fuente: null,
    ficha,
  };
}
