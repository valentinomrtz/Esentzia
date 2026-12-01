// Puntuación 0-100 de cada perfume activo para una situación. Módulo puro.
//
// Pesos (suman 100 cuando hay señales claras; lo que la situación no menciona se queda
// en un valor neutro para no favorecer ni penalizar):
//   etiquetas del usuario ..... 35  (estación 12 · momento 8 · ocasión 15)
//   familia ↔ contexto ........ 25  (tabla en `afinidad.ts`)
//   intensidad deseada ........ 10  (proyección y longevidad percibidas)
//   valoración personal ....... 15
//   historial de usos ......... 15  (media de la valoración del día en usos de ocasión similar)
//   ajustes: usado en los últimos 2 días (−8 / −4), nivel ≤ 15 % (−5; vacío −15)
import type { UsoContexto } from "@/lib/ai/context";
import { normalizeKey, type FamiliaSlug } from "@/lib/providers/families";
import type { CollectionItemWithFragrance } from "@/lib/types";
import { AFINIDAD_FAMILIA, familiaDe, type ClaveContexto } from "./afinidad";
import { contienePalabra, normalizarTexto, ocasionesDeTexto, type Senales } from "./parse";

export const PESOS = {
  estacion: 12,
  momento: 8,
  ocasion: 15,
  familia: 25,
  intensidad: 10,
  valoracion: 15,
  historial: 15,
} as const;

export const NIVEL_BAJO = 15;

export type ClaveRazon =
  | "estacion"
  | "momento"
  | "ocasion"
  | "familia"
  | "intensidad"
  | "valoracion"
  | "historial"
  | "reciente"
  | "nivel";

export type Razon = { clave: ClaveRazon; puntos: number; maximo: number };

export type DetalleItem = {
  familia: FamiliaSlug | null;
  /** Etiquetas de estación/momento/ocasión del usuario que coinciden con la situación. */
  coincide: { estacion: boolean; momento: boolean; ocasiones: string[] };
  /** Señales del contexto con las que la familia va bien / mal. */
  afinidadBuena: ClaveContexto[];
  afinidadMala: ClaveContexto[];
  /** Encaje de la proyección con la intensidad pedida (null si no hay dato o es indiferente). */
  intensidad: "bien" | "mal" | null;
  usosTotal: number;
  usosSimilares: { n: number; media: number | null };
  /** Días desde el último uso (null si nunca). */
  diasDesdeUltimo: number | null;
  nivelBajo: boolean;
};

export type Puntuado = {
  item: CollectionItemWithFragrance;
  puntuacion: number;
  razones: Razon[];
  detalle: DetalleItem;
};

// --- Utilidades -------------------------------------------------------------------------

const lista = (a: readonly string[] | null | undefined) => (a ?? []).map(normalizarTexto);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function diasEntre(desdeIso: string, hastaIso: string): number {
  const a = Date.parse(`${desdeIso}T00:00:00Z`);
  const b = Date.parse(`${hastaIso}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/** Claves de contexto de la situación con su peso (la estación deducida de la fecha pesa menos). */
export function clavesContexto(s: Senales): { clave: ClaveContexto; peso: number }[] {
  const out: { clave: ClaveContexto; peso: number }[] = [
    { clave: s.estacion, peso: s.estacionExplicita ? 1 : 0.4 },
  ];
  if (s.temperatura) out.push({ clave: s.temperatura, peso: 1 });
  if (s.lluvia) out.push({ clave: "lluvia", peso: 1 });
  if (s.humedo) out.push({ clave: "humedo", peso: 1 });
  if (s.momento === "dia" || s.momento === "noche") out.push({ clave: s.momento, peso: 1 });
  for (const o of s.ocasiones) out.push({ clave: o, peso: 1 });
  return out;
}

// --- Componentes ------------------------------------------------------------------------

/**
 * Puntos de una señal de etiquetas. `seguridad` 0..1: cuánto menciona la situación esa señal
 * (0 = no se mencionó → valor neutro, igual para todos).
 */
function puntosEtiqueta(
  coincide: boolean,
  tieneEtiquetas: boolean,
  max: number,
  seguridad: number,
): number {
  const neutro = max * 0.5;
  const valor = coincide ? max : tieneEtiquetas ? max * 0.08 : max * 0.4;
  return neutro + (valor - neutro) * seguridad;
}

/** Intensidad objetivo: la pedida, o la que sugiere la ocasión (oficina/deporte → discreto). */
function intensidadObjetivo(s: Senales): "discreto" | "notable" | null {
  if (s.intensidad === "discreto") return "discreto";
  if (s.intensidad === "notable" || s.intensidad === "intenso") return "notable";
  if (s.ocasiones.includes("trabajo") || s.ocasiones.includes("deporte")) return "discreto";
  if (s.ocasiones.includes("fiesta")) return "notable";
  return null;
}

function puntosIntensidad(
  proy: number | null,
  long: number | null,
  s: Senales,
): { puntos: number; veredicto: "bien" | "mal" | null } {
  const objetivo = intensidadObjetivo(s);
  const neutro = PESOS.intensidad * 0.5;
  if (!objetivo || proy == null) return { puntos: neutro, veredicto: null };
  const p = clamp(proy, 1, 5);
  // 1 = encaja del todo, 0 = al revés.
  const ajuste = objetivo === "discreto" ? (5 - p) / 4 : (p - 1) / 4;
  // La longevidad solo pesa cuando se quiere presencia (o un plan largo).
  const largo = objetivo === "notable" || s.ocasiones.some((o) => o === "formal" || o === "viaje");
  const l = long == null ? 0.5 : (clamp(long, 1, 5) - 1) / 4;
  const total = largo ? 0.7 * ajuste + 0.3 * l : ajuste;
  return {
    puntos: PESOS.intensidad * (0.1 + 0.9 * total),
    veredicto: total >= 0.6 ? "bien" : total <= 0.35 ? "mal" : null,
  };
}

// --- API --------------------------------------------------------------------------------

export function puntuarItem(
  item: CollectionItemWithFragrance,
  usos: readonly UsoContexto[],
  s: Senales,
  hoyIso: string,
): Puntuado {
  const razones: Razon[] = [];
  const add = (clave: ClaveRazon, puntos: number, maximo: number) =>
    razones.push({ clave, puntos: Math.round(puntos * 10) / 10, maximo });

  // 1) Etiquetas del usuario.
  const tagsEst = lista(item.etiquetas_estacion);
  const tagsMom = lista(item.etiquetas_momento);
  const tagsOca = lista(item.etiquetas_ocasion);

  const coincideEst = tagsEst.includes(s.estacion);
  add(
    "estacion",
    puntosEtiqueta(coincideEst, tagsEst.length > 0, PESOS.estacion, s.estacionExplicita ? 1 : 0.5),
    PESOS.estacion,
  );

  const momentosPedidos = s.momento === "mixto" ? ["dia", "noche"] : s.momento ? [s.momento] : [];
  const coincideMom = momentosPedidos.some((m) => tagsMom.includes(m));
  add(
    "momento",
    puntosEtiqueta(coincideMom, tagsMom.length > 0, PESOS.momento, s.momento ? 1 : 0),
    PESOS.momento,
  );

  const ocasionesCoinciden = item.etiquetas_ocasion.filter(
    (tag) =>
      ocasionesDeTexto(tag).some((o) => s.ocasiones.includes(o)) || contienePalabra(s.texto, tag),
  );
  const pideOcasion = s.ocasiones.length > 0 || tagsOca.some((t) => contienePalabra(s.texto, t));
  add(
    "ocasion",
    puntosEtiqueta(
      ocasionesCoinciden.length > 0,
      tagsOca.length > 0,
      PESOS.ocasion,
      pideOcasion ? 1 : 0,
    ),
    PESOS.ocasion,
  );

  // 2) Familia ↔ contexto.
  const familia = familiaDe(item.fragrance.familia_olfativa, item.fragrance.acordes);
  const buenas: ClaveContexto[] = [];
  const malas: ClaveContexto[] = [];
  let suma = 0;
  let pesoTotal = 0;
  if (familia) {
    const af = AFINIDAD_FAMILIA[familia];
    for (const { clave, peso } of clavesContexto(s)) {
      pesoTotal += peso;
      if (af.bueno.includes(clave)) {
        suma += peso;
        buenas.push(clave);
      } else if (af.malo.includes(clave)) {
        suma -= peso;
        malas.push(clave);
      }
    }
  }
  const afin = pesoTotal > 0 ? (suma / pesoTotal + 1) / 2 : 0.5;
  add("familia", PESOS.familia * afin, PESOS.familia);

  // 3) Intensidad.
  const inten = puntosIntensidad(item.proyeccion_percibida, item.longevidad_percibida, s);
  add("intensidad", inten.puntos, PESOS.intensidad);

  // 4) Valoración personal (1-5).
  const val = item.valoracion_personal;
  add(
    "valoracion",
    val == null ? PESOS.valoracion * 0.45 : (PESOS.valoracion * (clamp(val, 1, 5) - 1)) / 4,
    PESOS.valoracion,
  );

  // 5) Historial.
  const propios = usos.filter((u) => u.collection_item_id === item.id);
  const similares = propios.filter(
    (u) =>
      s.ocasiones.length > 0 &&
      ocasionesDeTexto(u.ocasion_texto).some((o) => s.ocasiones.includes(o)),
  );
  const valorados = similares.filter((u) => u.valoracion_del_dia != null);
  const media =
    valorados.length > 0
      ? valorados.reduce((a, u) => a + (u.valoracion_del_dia ?? 0), 0) / valorados.length
      : null;
  add(
    "historial",
    media == null ? PESOS.historial * 0.5 : (PESOS.historial * (clamp(media, 1, 5) - 1)) / 4,
    PESOS.historial,
  );

  // 6) Ajustes.
  const ultimo = propios.reduce<string | null>(
    (m, u) => (m == null || u.fecha > m ? u.fecha : m),
    null,
  );
  const dias = ultimo ? Math.max(0, diasEntre(ultimo, hoyIso)) : null;
  if (dias != null && dias <= 1) add("reciente", -8, 8);
  else if (dias === 2) add("reciente", -4, 8);

  const nivelBajo = item.nivel_restante <= NIVEL_BAJO;
  if (nivelBajo) add("nivel", item.nivel_restante <= 0 ? -15 : -5, 15);

  const total = clamp(Math.round(razones.reduce((a, r) => a + r.puntos, 0)), 0, 100);
  return {
    item,
    puntuacion: total,
    razones,
    detalle: {
      familia,
      coincide: { estacion: coincideEst, momento: coincideMom, ocasiones: ocasionesCoinciden },
      afinidadBuena: buenas,
      afinidadMala: malas,
      intensidad: inten.veredicto,
      usosTotal: propios.length,
      usosSimilares: { n: similares.length, media },
      diasDesdeUltimo: dias,
      nivelBajo,
    },
  };
}

/** Puntúa y ordena (mayor a menor; desempate por valoración, nombre e id: determinista). */
export function puntuarColeccion(
  items: readonly CollectionItemWithFragrance[],
  usos: readonly UsoContexto[],
  s: Senales,
  hoyIso: string,
): Puntuado[] {
  return items
    .map((it) => puntuarItem(it, usos, s, hoyIso))
    .sort(
      (a, b) =>
        b.puntuacion - a.puntuacion ||
        (b.item.valoracion_personal ?? 0) - (a.item.valoracion_personal ?? 0) ||
        normalizeKey(a.item.fragrance.nombre).localeCompare(
          normalizeKey(b.item.fragrance.nombre),
        ) ||
        (a.item.id < b.item.id ? -1 : 1),
    );
}
