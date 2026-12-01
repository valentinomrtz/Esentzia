// Utilidades puras compartidas por los mapeos de proveedores.
import type { Concentracion, Estacion, GeneroPercibido, Momento } from "@/lib/schemas/enums";
import { LIMITS } from "@/lib/schemas/limits";
import { unique } from "@/lib/schemas/util";
import { normalizeKey } from "../families";
import type { SugerenciasEtiquetas } from "../types";

/**
 * Texto de concentración del proveedor → enum `concentracion` de Postgres.
 * Orden importante: "eau de parfum" y "extrait de parfum" contienen "parfum".
 * Elixir, eau fraîche, aceites, etc. → `otro`. Sin texto → null (desconocida).
 */
export function mapConcentracion(text: string | null | undefined): Concentracion | null {
  if (!text) return null;
  const t = normalizeKey(text.replace(/[.'’]/g, ""));
  if (t === "") return null;
  if (/\bextrait\b|\bextract\b/.test(t)) return "extrait";
  if (/\belixir\b/.test(t)) return "otro";
  if (/\beau de parfum\b|\bedp\b/.test(t)) return "edp";
  if (/\beau de toilette\b|\bedt\b/.test(t)) return "edt";
  if (/\beau de cologne\b|\bedc\b|^cologne$/.test(t)) return "edc";
  if (/^(pure |le )?parfum$|^perfume$/.test(t)) return "parfum";
  return "otro";
}

const ESTACIONES_EN: Record<string, Estacion> = {
  spring: "primavera",
  summer: "verano",
  autumn: "otono",
  fall: "otono",
  winter: "invierno",
};

const MOMENTOS_EN: Record<string, Momento> = {
  day: "dia",
  daytime: "dia",
  evening: "noche",
  night: "noche",
};

/** Estaciones y franjas en inglés (Scento `wears`, Fragella rankings) → etiquetas internas. */
export function mapSugerencias(
  seasons: readonly string[],
  hours: readonly string[],
): SugerenciasEtiquetas {
  const estaciones = unique(
    seasons.map((s) => ESTACIONES_EN[normalizeKey(s)]).filter((x): x is Estacion => !!x),
  );
  const momentos = unique(
    hours.map((h) => MOMENTOS_EN[normalizeKey(h)]).filter((x): x is Momento => !!x),
  );
  return { estaciones, momentos };
}

export function isEstacionEn(s: string): boolean {
  return Object.hasOwn(ESTACIONES_EN, normalizeKey(s));
}

export function isMomentoEn(s: string): boolean {
  return Object.hasOwn(MOMENTOS_EN, normalizeKey(s));
}

/** Género declarado por el proveedor → enum interno, o null si no se reconoce. */
export function mapGenero(text: string | null | undefined): GeneroPercibido | null {
  if (!text) return null;
  const t = normalizeKey(text);
  const mujer = /\b(women|woman|female|her)\b/.test(t);
  const hombre = /\b(men|man|male|him)\b/.test(t);
  if (/\b(unisex|shared)\b/.test(t) || (mujer && hombre)) return "unisex";
  if (mujer) return "femenino";
  if (hombre) return "masculino";
  return null;
}

/** Año válido para la BD (texto o número) o null. */
export function mapAnio(value: string | number | null | undefined): number | null {
  if (value == null) return null;
  const n = typeof value === "number" ? value : Number.parseInt(value.trim(), 10);
  if (!Number.isInteger(n) || n < LIMITS.anio.min || n > LIMITS.anio.max) return null;
  return n;
}

/** Recorta un texto opcional a `max`; vacío → null. */
export function clampTexto(s: string | null | undefined, max: number): string | null {
  const t = s?.trim() ?? "";
  if (t === "") return null;
  return t.length > max ? t.slice(0, max).trimEnd() : t;
}

/** Limpia una lista para que pase los CHECK de SQL: sin vacíos ni duplicados, recortada. */
export function clampLista(
  items: readonly string[],
  limits: { items: number; len: number },
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const s = clampTexto(raw, limits.len);
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= limits.items) break;
  }
  return out;
}
