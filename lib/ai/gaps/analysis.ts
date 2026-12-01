// Análisis determinista de huecos de la colección (sin IA, sin BD, sin red).
// Calcula la cobertura de las 14 familias de la taxonomía, los acordes más frecuentes, las
// notas mejor y peor valoradas y los contextos (estaciones, momentos, ocasiones del historial)
// poco cubiertos. El resultado se muestra en la UI y se envía a Claude como DATOS.
import {
  ACORDE_FAMILIA,
  FAMILIAS,
  familiaFromText,
  normalizeKey,
  type FamiliaSlug,
} from "@/lib/providers/families";
import { translateAccord } from "@/lib/providers/i18n/notes-es";
import { ESTACIONES, MOMENTOS, type Estacion, type Momento } from "@/lib/schemas/enums";
import type { CollectionItemWithFragrance } from "@/lib/types";

/** Familias "de base" (§5.5), en orden de prioridad: se sugieren antes que las demás. */
export const FAMILIAS_BASE: readonly FamiliaSlug[] = [
  "citricos",
  "amaderados",
  "ambar-orientales",
  "florales",
  "verdes-aromaticos",
  "gourmand",
];

export const ANALISIS_LIMITS = {
  acordes: 10,
  notas: 10,
  ocasiones: 8,
  ocasionLen: 60,
  /** Usos máximos que suman peso a un perfume. */
  usosPeso: 10,
} as const;

export type UsoAnalisis = {
  collection_item_id: string;
  /** AAAA-MM-DD. */
  fecha: string;
  ocasion_texto: string | null;
  valoracion_del_dia: number | null;
};

export type AnalisisInput = {
  /** Perfumes ACTIVOS de la colección. */
  items: readonly CollectionItemWithFragrance[];
  /** Usos recientes (para estaciones y ocasiones). */
  usos: readonly UsoAnalisis[];
  /** Usos totales por perfume (p. ej. de `usageStats`). Si falta, se cuentan en `usos`. */
  usosPorItem?: ReadonlyMap<string, number>;
};

export type NivelCobertura = "ausente" | "escasa" | "cubierta";

export type CoberturaFamilia = {
  familia_slug: FamiliaSlug;
  familia_label: string;
  base: boolean;
  /** Perfumes cuya familia principal es esta. */
  perfumes: number;
  /** Perfumes de otra familia con algún acorde de esta. */
  presencia_secundaria: number;
  /** Media de la valoración personal (1-5) de los perfumes principales valorados. */
  valoracion_media: number | null;
  /** Usos de los perfumes principales. */
  usos: number;
  /** Peso ponderado por valoración y usos (principal + 0,35 × secundaria). */
  peso: number;
  /** Fracción del peso total de la colección (0-1). */
  cuota: number;
  nivel: NivelCobertura;
};

export type HuecoFamilia = {
  familia_slug: FamiliaSlug;
  familia_label: string;
  nivel: Exclude<NivelCobertura, "cubierta">;
  base: boolean;
  /** Mayor = más relevante. Sirve para ordenar. */
  relevancia: number;
  /** Explicación breve en español. */
  motivo: string;
};

export type ContextoCobertura<T extends string> = {
  valor: T;
  /** Perfumes etiquetados (u ocasiones: etiquetados o con uso bien valorado). */
  perfumes: number;
  /** Usos del historial en ese contexto (momentos: siempre 0, el historial no lo registra). */
  usos: number;
  valoracion_media_usos: number | null;
  poco_cubierto: boolean;
};

export type NotaValorada = { nota: string; perfumes: number; valoracion_media: number };

export type AnalisisHuecos = {
  total_perfumes: number;
  total_usos: number;
  /** Perfumes sin familia reconocible en la taxonomía. */
  sin_familia: number;
  /** Las 14 familias, en el orden de la taxonomía. */
  cobertura: CoberturaFamilia[];
  /** Familias ausentes o escasas, de más a menos relevante. */
  huecos: HuecoFamilia[];
  acordes_frecuentes: { acorde: string; perfumes: number }[];
  /** Notas de los perfumes valorados con 4 o 5 (no proponer nada que choque con ellas). */
  notas_favoritas: NotaValorada[];
  /** Notas de los perfumes valorados con 1 o 2 que no están entre las favoritas. */
  notas_menos_valoradas: NotaValorada[];
  contextos: {
    estaciones: ContextoCobertura<Estacion>[];
    momentos: ContextoCobertura<Momento>[];
    ocasiones: ContextoCobertura<string>[];
  };
  contextos_poco_cubiertos: { estaciones: Estacion[]; momentos: Momento[]; ocasiones: string[] };
};

// --- Utilidades ---------------------------------------------------------------------------

const redondear = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const media = (xs: readonly number[]) =>
  xs.length === 0 ? null : redondear(xs.reduce((a, b) => a + b, 0) / xs.length);
const porTexto = new Intl.Collator("es", { sensitivity: "base", numeric: true });

/** Acorde en español (o inglés) → familia. Los acordes guardados ya vienen traducidos. */
const ACORDE_ES_FAMILIA: ReadonlyMap<string, FamiliaSlug> = new Map(
  Object.entries(ACORDE_FAMILIA).flatMap(([en, slug]) => [
    [normalizeKey(en), slug] as const,
    [normalizeKey(translateAccord(en)), slug] as const,
  ]),
);

export function familiaDeAcorde(acorde: string): FamiliaSlug | null {
  return ACORDE_ES_FAMILIA.get(normalizeKey(acorde)) ?? null;
}

/** Familia principal: la guardada (slug o etiqueta) o, si no, la del primer acorde reconocido. */
export function familiaPrincipal(item: CollectionItemWithFragrance): FamiliaSlug | null {
  const f = familiaFromText(item.fragrance.familia_olfativa);
  if (f) return f;
  for (const a of item.fragrance.acordes ?? []) {
    const s = familiaDeAcorde(a);
    if (s) return s;
  }
  return null;
}

/** Peso de un perfume: 1 ± valoración (±0,5) + 0,1 por uso (máx. 10 usos). Mínimo 0,25. */
export function pesoItem(valoracion: number | null, usos: number): number {
  const v = valoracion == null ? 0 : (valoracion - 3) * 0.25;
  const u = Math.min(Math.max(usos, 0), ANALISIS_LIMITS.usosPeso) * 0.1;
  return Math.max(0.25, 1 + v + u);
}

/** "AAAA-MM-DD" → estación meteorológica del hemisferio norte. */
export function estacionDeFecha(fecha: string): Estacion | null {
  const mes = Number(fecha.slice(5, 7));
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return null;
  if (mes === 12 || mes <= 2) return "invierno";
  if (mes <= 5) return "primavera";
  if (mes <= 8) return "verano";
  return "otono";
}

/** Texto de ocasión normalizado para agrupar: minúsculas, espacios simples, acotado. */
export function normalizarOcasion(text: string | null | undefined): string | null {
  if (!text) return null;
  const t = text.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
  if (!t) return null;
  return Array.from(t).slice(0, ANALISIS_LIMITS.ocasionLen).join("").trim();
}

/** ¿La etiqueta aparece como palabra(s) completa(s) en el texto? (sin tildes ni mayúsculas). */
function contienePalabras(texto: string, etiqueta: string): boolean {
  const t = ` ${normalizeKey(texto)} `;
  const e = normalizeKey(etiqueta);
  return e.length > 0 && t.includes(` ${e} `);
}

const pocoCubierto = (perfumes: number, usos: number, val: number | null) =>
  perfumes <= 1 || (usos >= 2 && val !== null && val < 3);

// --- Cobertura de familias ----------------------------------------------------------------

function calcularCobertura(
  items: readonly CollectionItemWithFragrance[],
  usosDe: (id: string) => number,
): { cobertura: CoberturaFamilia[]; sinFamilia: number } {
  type Acc = { perfumes: number; sec: number; vals: number[]; usos: number; peso: number };
  const acc = new Map<FamiliaSlug, Acc>(
    FAMILIAS.map((f) => [f.slug, { perfumes: 0, sec: 0, vals: [], usos: 0, peso: 0 }]),
  );
  let sinFamilia = 0;

  for (const it of items) {
    const usos = usosDe(it.id);
    const peso = pesoItem(it.valoracion_personal, usos);
    const principal = familiaPrincipal(it);
    if (principal) {
      const a = acc.get(principal)!;
      a.perfumes += 1;
      a.usos += usos;
      a.peso += peso;
      if (it.valoracion_personal != null) a.vals.push(it.valoracion_personal);
    } else {
      sinFamilia += 1;
    }
    const secundarias = new Set<FamiliaSlug>();
    for (const ac of it.fragrance.acordes ?? []) {
      const s = familiaDeAcorde(ac);
      if (s && s !== principal) secundarias.add(s);
    }
    for (const s of secundarias) {
      const a = acc.get(s)!;
      a.sec += 1;
      a.peso += 0.35 * peso;
    }
  }

  const total = [...acc.values()].reduce((s, a) => s + a.peso, 0);
  const nItems = items.length;
  const cobertura = FAMILIAS.map((f): CoberturaFamilia => {
    const a = acc.get(f.slug)!;
    const valoracion_media = media(a.vals);
    const cuota = total > 0 ? redondear(a.peso / total, 3) : 0;
    let nivel: NivelCobertura = "cubierta";
    if (a.perfumes === 0 && a.sec === 0) nivel = "ausente";
    else if (a.perfumes === 0) nivel = "escasa";
    else if (valoracion_media !== null && valoracion_media < 3 && a.perfumes <= 2) nivel = "escasa";
    else if (nItems >= 8 && a.perfumes === 1 && cuota < 0.08) nivel = "escasa";
    return {
      familia_slug: f.slug,
      familia_label: f.label,
      base: FAMILIAS_BASE.includes(f.slug),
      perfumes: a.perfumes,
      presencia_secundaria: a.sec,
      valoracion_media,
      usos: a.usos,
      peso: redondear(a.peso),
      cuota,
      nivel,
    };
  });
  return { cobertura, sinFamilia };
}

function motivoHueco(c: CoberturaFamilia): string {
  if (c.nivel === "ausente") return "No tienes ningún perfume de esta familia.";
  if (c.perfumes === 0) {
    return `Solo aparece como acorde secundario en ${c.presencia_secundaria} ${
      c.presencia_secundaria === 1 ? "perfume" : "perfumes"
    }.`;
  }
  if (c.valoracion_media !== null && c.valoracion_media < 3) {
    return `Tus perfumes de esta familia tienen una valoración baja (media ${c.valoracion_media.toLocaleString("es-ES")}).`;
  }
  return "Solo tienes un perfume de esta familia y pesa poco en tu colección.";
}

/** Huecos ordenados: base primero (en el orden de §5.5), ausentes antes que escasas. */
export function ordenarHuecos(cobertura: readonly CoberturaFamilia[]): HuecoFamilia[] {
  const orden = new Map(FAMILIAS.map((f, i) => [f.slug, i]));
  return cobertura
    .filter((c): c is CoberturaFamilia & { nivel: HuecoFamilia["nivel"] } => c.nivel !== "cubierta")
    .map((c) => {
      const iBase = FAMILIAS_BASE.indexOf(c.familia_slug);
      const relevancia =
        (iBase >= 0 ? 100 + (FAMILIAS_BASE.length - iBase) : 0) + (c.nivel === "ausente" ? 40 : 20);
      return {
        familia_slug: c.familia_slug,
        familia_label: c.familia_label,
        nivel: c.nivel,
        base: iBase >= 0,
        relevancia,
        motivo: motivoHueco(c),
      };
    })
    .sort(
      (a, b) =>
        b.relevancia - a.relevancia ||
        (orden.get(a.familia_slug) ?? 0) - (orden.get(b.familia_slug) ?? 0),
    );
}

// --- Acordes y notas ----------------------------------------------------------------------

function contarAcordes(items: readonly CollectionItemWithFragrance[]) {
  const acc = new Map<string, { acorde: string; perfumes: number }>();
  for (const it of items) {
    const vistos = new Set<string>();
    for (const a of it.fragrance.acordes ?? []) {
      const k = normalizeKey(a);
      if (!k || vistos.has(k)) continue;
      vistos.add(k);
      const e = acc.get(k);
      if (e) e.perfumes += 1;
      else acc.set(k, { acorde: a.trim(), perfumes: 1 });
    }
  }
  return [...acc.values()]
    .sort((a, b) => b.perfumes - a.perfumes || porTexto.compare(a.acorde, b.acorde))
    .slice(0, ANALISIS_LIMITS.acordes);
}

function notasDe(it: CollectionItemWithFragrance): string[] {
  const f = it.fragrance;
  return [...(f.notas_salida ?? []), ...(f.notas_corazon ?? []), ...(f.notas_fondo ?? [])];
}

function agregarNotas(items: readonly CollectionItemWithFragrance[]): Map<string, NotaValorada> {
  const acc = new Map<string, { nota: string; vals: number[] }>();
  for (const it of items) {
    if (it.valoracion_personal == null) continue;
    const vistos = new Set<string>();
    for (const n of notasDe(it)) {
      const k = normalizeKey(n);
      if (!k || vistos.has(k)) continue;
      vistos.add(k);
      const e = acc.get(k);
      if (e) e.vals.push(it.valoracion_personal);
      else acc.set(k, { nota: n.trim(), vals: [it.valoracion_personal] });
    }
  }
  return new Map(
    [...acc].map(([k, e]) => [
      k,
      { nota: e.nota, perfumes: e.vals.length, valoracion_media: media(e.vals) ?? 0 },
    ]),
  );
}

function ordenarNotas(xs: Iterable<NotaValorada>, mejoresPrimero: boolean): NotaValorada[] {
  return [...xs]
    .sort(
      (a, b) =>
        (mejoresPrimero
          ? b.valoracion_media - a.valoracion_media
          : a.valoracion_media - b.valoracion_media) ||
        b.perfumes - a.perfumes ||
        porTexto.compare(a.nota, b.nota),
    )
    .slice(0, ANALISIS_LIMITS.notas);
}

// --- Contextos ----------------------------------------------------------------------------

function calcularContextos(input: AnalisisInput) {
  const { items } = input;
  const activos = new Set(items.map((i) => i.id));
  const usos = input.usos.filter((u) => activos.has(u.collection_item_id));

  const estaciones = ESTACIONES.map((e): ContextoCobertura<Estacion> => {
    const perfumes = items.filter((i) => i.etiquetas_estacion?.includes(e)).length;
    const delta = usos.filter((u) => estacionDeFecha(u.fecha) === e);
    const vals = delta.flatMap((u) => (u.valoracion_del_dia == null ? [] : [u.valoracion_del_dia]));
    const val = media(vals);
    return {
      valor: e,
      perfumes,
      usos: delta.length,
      valoracion_media_usos: val,
      poco_cubierto: pocoCubierto(perfumes, delta.length, val),
    };
  });

  const momentos = MOMENTOS.map((m): ContextoCobertura<Momento> => {
    const perfumes = items.filter((i) => i.etiquetas_momento?.includes(m)).length;
    return {
      valor: m,
      perfumes,
      usos: 0,
      valoracion_media_usos: null,
      poco_cubierto: pocoCubierto(perfumes, 0, null),
    };
  });

  const grupos = new Map<string, UsoAnalisis[]>();
  for (const u of usos) {
    const k = normalizarOcasion(u.ocasion_texto);
    if (!k) continue;
    const g = grupos.get(k);
    if (g) g.push(u);
    else grupos.set(k, [u]);
  }
  const ocasiones = [...grupos]
    .sort((a, b) => b[1].length - a[1].length || porTexto.compare(a[0], b[0]))
    .slice(0, ANALISIS_LIMITS.ocasiones)
    .map(([ocasion, us]): ContextoCobertura<string> => {
      const cubren = new Set<string>();
      for (const it of items) {
        if ((it.etiquetas_ocasion ?? []).some((t) => contienePalabras(ocasion, t)))
          cubren.add(it.id);
      }
      for (const u of us) {
        if ((u.valoracion_del_dia ?? 0) >= 4) cubren.add(u.collection_item_id);
      }
      const vals = us.flatMap((u) => (u.valoracion_del_dia == null ? [] : [u.valoracion_del_dia]));
      const val = media(vals);
      return {
        valor: ocasion,
        perfumes: cubren.size,
        usos: us.length,
        valoracion_media_usos: val,
        poco_cubierto: pocoCubierto(cubren.size, us.length, val),
      };
    });

  return { estaciones, momentos, ocasiones, totalUsos: usos.length };
}

// --- Entrada principal --------------------------------------------------------------------

export function analizarColeccion(input: AnalisisInput): AnalisisHuecos {
  const { items } = input;
  const contados = new Map<string, number>();
  if (!input.usosPorItem) {
    for (const u of input.usos) {
      contados.set(u.collection_item_id, (contados.get(u.collection_item_id) ?? 0) + 1);
    }
  }
  const usosDe = (id: string) => (input.usosPorItem ?? contados).get(id) ?? 0;

  const { cobertura, sinFamilia } = calcularCobertura(items, usosDe);
  const notasBuenas = agregarNotas(items.filter((i) => (i.valoracion_personal ?? 0) >= 4));
  const notasMalas = agregarNotas(
    items.filter((i) => i.valoracion_personal != null && i.valoracion_personal <= 2),
  );
  for (const k of notasBuenas.keys()) notasMalas.delete(k);
  const ctx = calcularContextos(input);

  return {
    total_perfumes: items.length,
    total_usos: ctx.totalUsos,
    sin_familia: sinFamilia,
    cobertura,
    huecos: ordenarHuecos(cobertura),
    acordes_frecuentes: contarAcordes(items),
    notas_favoritas: ordenarNotas(notasBuenas.values(), true),
    notas_menos_valoradas: ordenarNotas(notasMalas.values(), false),
    contextos: { estaciones: ctx.estaciones, momentos: ctx.momentos, ocasiones: ctx.ocasiones },
    contextos_poco_cubiertos: {
      estaciones: ctx.estaciones.filter((c) => c.poco_cubierto).map((c) => c.valor),
      momentos: ctx.momentos.filter((c) => c.poco_cubierto).map((c) => c.valor),
      ocasiones: ctx.ocasiones.filter((c) => c.poco_cubierto).map((c) => c.valor),
    },
  };
}
