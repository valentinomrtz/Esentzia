// Respaldo por reglas de las sugerencias de huecos (sin IA): elige perfumes de un catálogo
// estático según el análisis de la colección y los filtros. Después pasan por la misma
// verificación en el proveedor de datos que las sugerencias de la IA. Se evitan las notas peor
// valoradas y se priorizan las favoritas; si hay que relajar filtros, el comentario lo dice.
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
import { gradoCoincidencia, normalizarTexto } from "./verify";

export const COMENTARIO_REGLAS =
  "Sugerencias por reglas, sin IA: salen de un catálogo de perfumes conocidos, elegido según las familias que te faltan y tus filtros.";

/** Variante cuando en alguna familia hubo que relajar filtros (se detalla después). */
export const COMENTARIO_REGLAS_RELAJADO =
  "Sugerencias por reglas, sin IA: salen de un catálogo de perfumes conocidos, elegido según las familias que te faltan y, en lo posible, tus filtros.";

const MAX_FAMILIAS = 3;
const POR_FAMILIA = 3;

type Criterio = "intensidad" | "presupuesto" | "tipo";
type Criterios = Record<Criterio, boolean>;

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
const RELAJACIONES: readonly Criterios[] = [
  { intensidad: true, presupuesto: true, tipo: true },
  { intensidad: false, presupuesto: true, tipo: true },
  { intensidad: false, presupuesto: false, tipo: true },
  { intensidad: false, presupuesto: false, tipo: false },
];

/** Filtros que el usuario puso de verdad (solo de esos tiene sentido decir que se relajaron). */
const activos = (f: HuecosFiltros): Criterios => ({
  intensidad: f.intensidad !== "indiferente",
  presupuesto: f.presupuesto_max_eur != null,
  tipo: f.tipo !== "ambos",
});

/** Orden en que se nombran los filtros en el aviso. */
const ORDEN: readonly Criterio[] = ["tipo", "intensidad", "presupuesto"];

const ACCION: Record<Criterio, string> = {
  tipo: "he incluido nicho y diseñador",
  intensidad: "he ampliado la intensidad",
  presupuesto: "he ampliado el presupuesto",
};

/** "a", "a y b", "a, b y c". */
const enumerar = (xs: readonly string[]) =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;

/**
 * Frase que explica qué filtros se relajaron en una familia, p. ej. "En Oud no había
 * suficientes opciones nicho por debajo de 60 €, así que he ampliado el presupuesto."
 */
export function avisoRelajacion(
  label: string,
  relajados: readonly Criterio[],
  f: HuecosFiltros,
): string {
  const r = ORDEN.filter((c) => relajados.includes(c));
  // Se describe la combinación de filtros que no dio resultado (todos los que puso el usuario).
  const a = activos(f);
  const desc: string[] = [];
  if (a.tipo) desc.push(f.tipo === "nicho" ? "nicho" : "de diseñador");
  if (a.intensidad) desc.push(f.intensidad === "mas_fresco" ? "más frescas" : "más densas");
  if (a.presupuesto) desc.push(`por debajo de ${f.presupuesto_max_eur} €`);
  return `En ${label} no había suficientes opciones ${desc.join(" ")}, así que ${enumerar(r.map((c) => ACCION[c]))}.`;
}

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

/** Dos notas coinciden si, normalizadas, son iguales o una contiene a la otra como palabras. */
function coincideNota(a: string, b: string): boolean {
  const x = normalizarTexto(a);
  const y = normalizarTexto(b);
  if (!x || !y) return false;
  return x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `);
}

const cuentaNotas = (e: EntradaCatalogo, notas: readonly string[]) =>
  e.notas_clave.filter((n) => notas.some((m) => coincideNota(n, m))).length;

/**
 * Excluye las entradas con alguna nota peor valorada (salvo que sin ellas no se llegue al
 * mínimo: entonces se conservan, pero al final) y prioriza las que tienen más notas favoritas.
 * Orden estable: a igualdad, el del catálogo.
 */
export function ordenarPorNotas(
  entradas: readonly EntradaCatalogo[],
  favoritas: readonly string[],
  malas: readonly string[],
  minimo: number = HUECOS_LIMITS.sugerenciasMin,
): EntradaCatalogo[] {
  const puntuadas = entradas.map((e, i) => ({
    e,
    i,
    malas: cuentaNotas(e, malas),
    favs: cuentaNotas(e, favoritas),
  }));
  const limpias = puntuadas.filter((p) => p.malas === 0);
  const base = limpias.length >= minimo ? limpias : puntuadas;
  return [...base]
    .sort((a, b) => a.malas - b.malas || b.favs - a.favs || a.i - b.i)
    .map((p) => p.e);
}

/** Comentario base y, mientras quepan enteros en `HUECOS_LIMITS.comentario`, los avisos. */
function componerComentario(avisos: readonly string[]): string {
  const max = HUECOS_LIMITS.comentario;
  let out = (avisos.length > 0 ? COMENTARIO_REGLAS_RELAJADO : COMENTARIO_REGLAS).slice(0, max);
  for (const a of avisos) {
    if (out.length + 1 + a.length > max) break;
    out += ` ${a}`;
  }
  return out;
}

export function sugerirPorReglas(
  analisis: AnalisisHuecos,
  items: readonly CollectionItemWithFragrance[],
  filtros: HuecosFiltros,
): HuecosRespuesta {
  const L = HUECOS_LIMITS;
  const familias: FamiliaSugerida[] = [];
  const avisos: string[] = [];
  const puestos = activos(filtros);
  const favoritas = analisis.notas_favoritas.map((n) => n.nota);
  const malas = analisis.notas_menos_valoradas.map((n) => n.nota);

  for (const { slug, motivo } of familiasObjetivo(analisis, filtros)) {
    const label = familiaLabel(slug) ?? slug;
    const libres = ordenarPorNotas(
      (CATALOGO[slug] ?? []).filter((e) => !yaLaTiene(e, items)),
      favoritas,
      malas,
    );
    let elegidas: EntradaCatalogo[] = [];
    let usada: Criterios = RELAJACIONES[0]!;
    for (const c of RELAJACIONES) {
      elegidas = libres.filter((e) => cumple(e, filtros, c));
      usada = c;
      if (elegidas.length >= L.sugerenciasMin) break;
    }
    elegidas = elegidas.slice(0, POR_FAMILIA);
    if (elegidas.length < L.sugerenciasMin) continue;

    // Solo se avisa de los filtros que el usuario puso y que hubo que soltar en esta familia.
    const relajados = ORDEN.filter((c) => puestos[c] && !usada[c]);
    if (relajados.length > 0) avisos.push(avisoRelajacion(label, relajados, filtros));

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

  return { familias, comentario_general: componerComentario(avisos) };
}
