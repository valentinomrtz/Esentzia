// Verificación de las sugerencias de Claude en el proveedor de datos (sin estado global).
// Cada perfume propuesto se busca como "marca nombre" (y, si no hay ningún resultado y queda
// presupuesto de búsquedas, como "nombre"); solo se acepta si un resultado coincide
// razonablemente. Concurrencia y número total de búsquedas acotados para no abusar de Scento.
import { isProviderError } from "@/lib/providers/errors";
import { normalizeQuery } from "@/lib/providers/http";
import type { ProviderSearchPage, ProviderSearchResult } from "@/lib/providers/types";
import type { FuenteVerificacion, Sugerencia, SugerenciaVerificada } from "./schemas";

export const VERIFY_LIMITS = {
  /** Búsquedas simultáneas como máximo. */
  concurrencia: 3,
  /** Búsquedas totales por consulta como máximo. */
  maxBusquedas: 16,
} as const;

export type SearchFn = (query: string) => Promise<ProviderSearchPage>;

export type PerfumeRef = { marca: string; nombre: string };

/** Minúsculas, sin tildes, solo letras y números separados por un espacio. */
export function normalizarTexto(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const contiene = (texto: string, parte: string) =>
  parte.length > 0 && ` ${texto} `.includes(` ${parte} `);

/** Nombre normalizado sin la marca delante (p. ej. "Dior Sauvage" → "sauvage"). */
function nombreSinMarca(nombre: string, marca: string): string {
  const n = normalizarTexto(nombre);
  const m = normalizarTexto(marca);
  if (m && n.startsWith(`${m} `)) return n.slice(m.length + 1);
  return n;
}

/**
 * Grado de coincidencia entre una propuesta y un resultado (0 = no coincide):
 * 3 nombre igual, 2 el del resultado contiene el propuesto, 1 el propuesto contiene el del
 * resultado (p. ej. "Bleu de Chanel Eau de Parfum" ↔ "Bleu de Chanel"). La marca debe ser
 * igual o una contener a la otra como palabras completas.
 */
export function gradoCoincidencia(prop: PerfumeRef, res: PerfumeRef): number {
  const pm = normalizarTexto(prop.marca);
  const rm = normalizarTexto(res.marca);
  if (!pm || !rm) return 0;
  if (!(pm === rm || contiene(rm, pm) || contiene(pm, rm))) return 0;
  const pn = nombreSinMarca(prop.nombre, prop.marca);
  const rn = nombreSinMarca(res.nombre, res.marca);
  if (!pn || !rn) return 0;
  if (pn === rn) return 3;
  if (contiene(rn, pn)) return 2;
  if (rn.length >= 4 && contiene(pn, rn)) return 1;
  return 0;
}

/** El mejor resultado que coincide (mayor grado; empate: el primero del proveedor), o null. */
export function mejorCoincidencia(
  prop: PerfumeRef,
  results: readonly ProviderSearchResult[],
): ProviderSearchResult | null {
  let best: ProviderSearchResult | null = null;
  let grado = 0;
  for (const r of results) {
    const g = gradoCoincidencia(prop, r);
    if (g > grado) {
      grado = g;
      best = r;
    }
  }
  return best;
}

/** Ejecuta tareas con un máximo de `n` simultáneas, conservando el orden de los resultados. */
export async function conLimite<T, R>(
  xs: readonly T[],
  n: number,
  fn: (x: T, i: number) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(xs.length);
  let next = 0;
  const worker = async () => {
    while (next < xs.length) {
      const i = next++;
      out[i] = await fn(xs[i]!, i);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(n, xs.length)) }, worker));
  return out;
}

export type ResultadoVerificacion =
  | { estado: "verificada"; sugerencia: SugerenciaVerificada }
  | { estado: "no_encontrada" | "sin_presupuesto" | "error" };

export type VerificacionLote = {
  resultados: ResultadoVerificacion[];
  busquedas: number;
  /** Búsquedas que terminaron sin error (con o sin resultados). */
  busquedasOk: number;
  errores: number;
};

const esFuente = (f: string): f is FuenteVerificacion => f === "scento" || f === "fragella";

/**
 * Verifica las sugerencias en orden (las primeras tienen prioridad en el presupuesto de
 * búsquedas). Si el proveedor devuelve `rate_limited`, no se lanzan más búsquedas.
 */
export async function verificarSugerencias(
  sugerencias: readonly Sugerencia[],
  search: SearchFn,
  limits: { concurrencia: number; maxBusquedas: number } = VERIFY_LIMITS,
): Promise<VerificacionLote> {
  let busquedas = 0;
  let busquedasOk = 0;
  let errores = 0;
  let cortado = false;

  /** null = sin presupuesto o cortado; "error" = fallo del proveedor. */
  const buscar = async (q: string): Promise<ProviderSearchResult[] | null | "error"> => {
    if (cortado || busquedas >= limits.maxBusquedas) return null;
    busquedas++;
    try {
      const page = await search(normalizeQuery(q));
      busquedasOk++;
      return page.results;
    } catch (e) {
      errores++;
      if (isProviderError(e) && e.code === "rate_limited") cortado = true;
      return "error";
    }
  };

  const aceptar = (s: Sugerencia, r: ProviderSearchResult): ResultadoVerificacion =>
    esFuente(r.fuente)
      ? {
          estado: "verificada",
          sugerencia: {
            ...s,
            marca: r.marca,
            nombre: r.nombre,
            fuente: r.fuente,
            id_externo: r.id_externo,
            url_fuente: r.url_fuente,
          },
        }
      : { estado: "no_encontrada" };

  // Fase 1: "marca nombre".
  const primera = await conLimite(sugerencias, limits.concurrencia, (s) =>
    buscar(`${s.marca} ${s.nombre}`),
  );
  const resultados: ResultadoVerificacion[] = sugerencias.map((s, i) => {
    const r = primera[i];
    if (r === null || r === undefined) return { estado: "sin_presupuesto" };
    if (r === "error") return { estado: "error" };
    const m = mejorCoincidencia(s, r);
    return m ? aceptar(s, m) : { estado: "no_encontrada" };
  });

  // Fase 2: solo "nombre" para las que no dieron ningún resultado, si queda presupuesto.
  const reintentar = sugerencias
    .map((s, i) => ({ s, i }))
    .filter(({ i }) => {
      const r = primera[i];
      return Array.isArray(r) && r.length === 0;
    });
  if (reintentar.length > 0) {
    const segunda = await conLimite(reintentar, limits.concurrencia, ({ s }) => buscar(s.nombre));
    reintentar.forEach(({ s, i }, j) => {
      const r = segunda[j];
      if (!Array.isArray(r)) return;
      const m = mejorCoincidencia(s, r);
      if (m) resultados[i] = aceptar(s, m);
    });
  }

  return { resultados, busquedas, busquedasOk, errores };
}
