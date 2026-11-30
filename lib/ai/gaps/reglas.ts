// Respaldo por reglas de las sugerencias de huecos (sin IA): elige perfumes de un catálogo
// estático según el análisis de la colección y los filtros. Después pasan por la misma
// verificación en el proveedor de datos que las sugerencias de la IA.
import { familiaLabel, type FamiliaSlug } from "@/lib/providers/families";
import type { CollectionItemWithFragrance } from "@/lib/types";
import type { AnalisisHuecos } from "./analysis";
import { CATALOGO, type EntradaCatalogo } from "./catalogo";
import {
  HUECOS_LIMITS,
  type FamiliaSugerida,
  type HuecosFiltros,
  type HuecosRespuesta,
} from "./schemas";
import { gradoCoincidencia } from "./verify";

export const COMENTARIO_REGLAS =
  "Sugerencias por reglas, sin IA: salen de un catálogo de perfumes conocidos, elegido según las familias que te faltan y tus filtros.";

const MAX_FAMILIAS = 3;
const POR_FAMILIA = 3;

type Criterios = { intensidad: boolean; presupuesto: boolean; tipo: boolean };

function cumple(e: EntradaCatalogo, f: HuecosFiltros, c: Criterios): boolean {
  if (c.tipo && f.tipo !== "ambos" && e.tipo !== f.tipo) return false;
  if (c.intensidad) {
    if (f.intensidad === "mas_fresco" && e.intensidad === "denso") return false;
    if (f.intensidad === "mas_denso" && e.intensidad === "fresco") return false;
  }
  const p = e.presupuesto_estimado_eur;
  if (c.presupuesto && f.presupuesto_max_eur != null && p && p.min > f.presupuesto_max_eur) {
    return false;
  }
  return true;
}

/** Relaja en orden: intensidad, presupuesto, tipo. */
const RELAJACIONES: Criterios[] = [
  { intensidad: true, presupuesto: true, tipo: true },
  { intensidad: false, presupuesto: true, tipo: true },
  { intensidad: false, presupuesto: false, tipo: true },
  { intensidad: false, presupuesto: false, tipo: false },
];

function familiasObjetivo(analisis: AnalisisHuecos, filtros: HuecosFiltros) {
  if (filtros.familia_slug) {
    const hueco = analisis.huecos.find((h) => h.familia_slug === filtros.familia_slug);
    return [{ slug: filtros.familia_slug as FamiliaSlug, motivo: hueco?.motivo ?? null }];
  }
  if (analisis.huecos.length > 0) {
    return analisis.huecos
      .slice(0, MAX_FAMILIAS)
      .map((h) => ({ slug: h.familia_slug, motivo: h.motivo as string | null }));
  }
  return [...analisis.cobertura]
    .sort((a, b) => a.peso - b.peso)
    .slice(0, 2)
    .map((c) => ({ slug: c.familia_slug, motivo: null as string | null }));
}

const yaLaTiene = (e: EntradaCatalogo, items: readonly CollectionItemWithFragrance[]): boolean =>
  items.some((it) => gradoCoincidencia(e, it.fragrance) === 3);

export function sugerirPorReglas(
  analisis: AnalisisHuecos,
  items: readonly CollectionItemWithFragrance[],
  filtros: HuecosFiltros,
): HuecosRespuesta {
  const L = HUECOS_LIMITS;
  const familias: FamiliaSugerida[] = [];

  for (const { slug, motivo } of familiasObjetivo(analisis, filtros)) {
    const label = familiaLabel(slug) ?? slug;
    const libres = (CATALOGO[slug] ?? []).filter((e) => !yaLaTiene(e, items));
    let elegidas: EntradaCatalogo[] = [];
    for (const c of RELAJACIONES) {
      elegidas = libres.filter((e) => cumple(e, filtros, c));
      if (elegidas.length >= L.sugerenciasMin) break;
    }
    elegidas = elegidas.slice(0, POR_FAMILIA);
    if (elegidas.length < L.sugerenciasMin) continue;

    const hueco = motivo ?? `Tu colección tiene poca presencia de la familia ${label}.`;
    familias.push({
      familia_slug: slug,
      motivo: hueco.slice(0, L.motivo),
      sugerencias: elegidas.map((e) => ({
        ...e,
        notas_clave: e.notas_clave.slice(0, L.notasClave),
        por_que_encaja:
          `Con ${e.notas_clave.join(", ")} cubre el hueco de ${label.toLowerCase()} en tu colección.`.slice(
            0,
            L.porQue,
          ),
        ocasiones_historial: [],
      })),
    });
  }

  return {
    familias,
    comentario_general: COMENTARIO_REGLAS.slice(0, L.comentario),
  };
}
