// Lógica pura de presentación del recomendador (sin dependencias de servidor).
import type { RecomendacionRespuesta } from "@/lib/ai/schemas";

export type ItemVista = {
  id: string;
  marca: string;
  nombre: string;
  imagen_thumb_path: string | null;
  nivel_restante: number;
  activo: boolean;
};

export const OCASION_MAX = 200;

/** Recomendaciones ordenadas por encaje descendente (estable en empates). */
export function ordenarRecomendaciones(r: RecomendacionRespuesta) {
  return r.recomendaciones
    .map((x, i) => ({ x, i }))
    .sort((a, b) => b.x.puntuacion_encaje - a.x.puntuacion_encaje || a.i - b.i)
    .map(({ x }) => x);
}

export function itemsPorId<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((i) => [i.id, i]));
}

/** Recorta la situación a una ocasión breve, sin cortar palabras si es posible. */
export function recortarOcasion(situacion: string, max = OCASION_MAX): string {
  const t = situacion.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max);
  const sp = corte.lastIndexOf(" ");
  return (sp > max * 0.6 ? corte.slice(0, sp) : corte).trim();
}

/** Enlace "Me lo pongo": registro de uso con el perfume y la ocasión precargados. */
export function enlaceMeLoPongo(itemId: string, situacion: string): string {
  const q = new URLSearchParams({ item: itemId, ocasion: recortarOcasion(situacion) });
  return `/registrar?${q.toString()}`;
}

/** Texto corto para listas (prompt recortado con elipsis). */
export function resumir(texto: string, max = 90): string {
  const t = texto.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

/** Rutas de miniatura únicas de una lista de perfumes. */
export function rutasMiniatura(items: readonly ItemVista[]): string[] {
  return [...new Set(items.map((i) => i.imagen_thumb_path).filter((p): p is string => !!p))];
}
