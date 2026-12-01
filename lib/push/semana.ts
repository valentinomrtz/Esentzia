// «Perfume de la semana»: situación genérica según la estación y elección con las reglas.
// Puro (sin BD ni red): se prueba directamente.
import { estacionDelMes, fechaMadrid, type UsoContexto } from "@/lib/ai/context";
import { recommendByRules } from "@/lib/recomendador-reglas";
import type { Estacion } from "@/lib/schemas/enums";
import type { CollectionItemWithFragrance } from "@/lib/types";

const ESTACION: Record<Estacion, string> = {
  primavera: "primavera",
  verano: "verano",
  otono: "otoño",
  invierno: "invierno",
};

/** Situación que se pasa al recomendador, p. ej. "Día a día esta semana, invierno". */
export function situacionSemana(now: Date): string {
  return `Día a día esta semana, ${ESTACION[estacionDelMes(fechaMadrid(now).mes)]}`;
}

export type PerfumeSemana = { collectionItemId: string; marca: string; nombre: string };

/**
 * Elige el perfume de la semana entre los activos con el recomendador por reglas. Si ninguno
 * encaja bien se usa el más cercano (es un recordatorio, no una recomendación exigente).
 * null si no hay perfumes activos con producto.
 */
export function elegirPerfumeSemana(
  items: readonly CollectionItemWithFragrance[],
  usos: readonly UsoContexto[],
  now: Date,
): PerfumeSemana | null {
  const activos = items.filter((i) => i.activo && i.nivel_restante > 0);
  if (activos.length === 0) return null;
  const r = recommendByRules(situacionSemana(now), { items: activos, usos, now });
  const id = r.eleccion_final?.collection_item_id ?? r.recomendaciones[0]?.collection_item_id;
  const item = activos.find((i) => i.id === id);
  if (!item) return null;
  return { collectionItemId: item.id, marca: item.fragrance.marca, nombre: item.fragrance.nombre };
}

export type PushPayload = { title: string; body: string; url: string; tag: string };

/** Texto de la notificación (en español). La URL es relativa: el SW la resuelve en su origen. */
export function payloadSemana(p: PerfumeSemana): PushPayload {
  return {
    title: "Tu perfume de la semana",
    body: `Tu perfume de la semana: ${p.marca} ${p.nombre}`,
    url: `/coleccion/${p.collectionItemId}`,
    tag: "esentzia-semana",
  };
}
