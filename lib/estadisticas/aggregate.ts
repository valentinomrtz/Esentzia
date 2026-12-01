// Agregaciones puras de la pantalla de estadísticas (§5.8). Sin acceso a datos: testeables.
import { isNivelBajo } from "@/lib/coleccion/labels";
import { familiaLabel } from "@/lib/providers/families";

export const ESTACIONES = ["primavera", "verano", "otono", "invierno"] as const;
export type EstacionKey = (typeof ESTACIONES)[number];

export type ItemStat = {
  id: string;
  marca: string;
  nombre: string;
  familia: string | null;
  estaciones: readonly string[];
  valoracion: number | null;
  nivel: number;
};

export type UsoStat = { collection_item_id: string; usos: number };

export type Estadisticas = {
  total: number;
  familias: { clave: string; label: string; count: number }[];
  /** Perfumes sin familia asignada (no entran en el reparto). */
  sinFamilia: number;
  estaciones: { clave: EstacionKey; count: number }[];
  estacionesCubiertas: number;
  masUsados: { id: string; marca: string; nombre: string; usos: number }[];
  totalUsos: number;
  valoracionMedia: number | null;
  valorados: number;
  nivelBajo: { id: string; marca: string; nombre: string; nivel: number }[];
};

export function calcularEstadisticas(
  items: readonly ItemStat[],
  usos: readonly UsoStat[],
  topN = 5,
): Estadisticas {
  const porFamilia = new Map<string, number>();
  let sinFamilia = 0;
  for (const i of items) {
    if (!i.familia) sinFamilia += 1;
    else porFamilia.set(i.familia, (porFamilia.get(i.familia) ?? 0) + 1);
  }
  const familias = [...porFamilia.entries()]
    .map(([clave, count]) => ({ clave, label: familiaLabel(clave) ?? clave, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "es"));

  const estaciones = ESTACIONES.map((clave) => ({
    clave,
    count: items.filter((i) => i.estaciones.includes(clave)).length,
  }));

  const byId = new Map(items.map((i) => [i.id, i]));
  const usosActivos = usos.filter((u) => byId.has(u.collection_item_id));
  const masUsados = [...usosActivos]
    .sort((a, b) => b.usos - a.usos)
    .slice(0, topN)
    .map((u) => {
      const it = byId.get(u.collection_item_id)!;
      return { id: it.id, marca: it.marca, nombre: it.nombre, usos: u.usos };
    });
  const totalUsos = usosActivos.reduce((s, u) => s + u.usos, 0);

  const valoraciones = items.map((i) => i.valoracion).filter((v): v is number => v != null);
  const valoracionMedia = valoraciones.length
    ? Math.round((valoraciones.reduce((s, v) => s + v, 0) / valoraciones.length) * 10) / 10
    : null;

  const nivelBajo = items
    .filter((i) => isNivelBajo(i.nivel))
    .sort((a, b) => a.nivel - b.nivel)
    .map((i) => ({ id: i.id, marca: i.marca, nombre: i.nombre, nivel: i.nivel }));

  return {
    total: items.length,
    familias,
    sinFamilia,
    estaciones,
    estacionesCubiertas: estaciones.filter((e) => e.count > 0).length,
    masUsados,
    totalUsos,
    valoracionMedia,
    valorados: valoraciones.length,
    nivelBajo,
  };
}
