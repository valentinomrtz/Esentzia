// Etiquetas en español de los enums y reglas de presentación (lógica pura, sin React).
import { esEnums } from "@/lib/i18n/enums";
import type { Concentracion, Estacion, Momento } from "@/lib/schemas/enums";

/** Por debajo (o igual) de este porcentaje se avisa de que queda poco. */
export const NIVEL_BAJO_MAX = 15;

export const isNivelBajo = (nivel: number | null | undefined): boolean =>
  typeof nivel === "number" && nivel <= NIVEL_BAJO_MAX;

export const concentracionLabel = (c: Concentracion | null | undefined): string | null =>
  c ? esEnums.concentracion[c] : null;

export const estacionLabel = (e: Estacion): string => esEnums.estacion[e];
export const momentoLabel = (m: Momento): string => esEnums.momento[m];

const ucfirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Ocasión sugerida → etiqueta; ocasión libre → texto con la primera en mayúscula. */
export function ocasionLabel(o: string): string {
  const known = (esEnums.ocasion as Record<string, string>)[o];
  return known ?? ucfirst(o);
}

/** Etiqueta de una escala 1-5 (longevidad o proyección). `null` si no hay valor o es inválido. */
export function escalaLabel(
  kind: "longevidad" | "proyeccion",
  value: number | null | undefined,
): string | null {
  if (!value || !Number.isInteger(value) || value < 1 || value > 5) return null;
  return esEnums[kind][value - 1] ?? null;
}

/** Fecha AAAA-MM-DD → "5 de marzo de 2024" (sin desfases de zona horaria). */
export function formatFecha(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat("es", { dateStyle: "long", timeZone: "UTC" }).format(d);
}
