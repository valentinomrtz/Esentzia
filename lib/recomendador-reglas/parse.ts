// Interpreta la situación escrita en español y la convierte en señales estructuradas.
// Módulo puro (sin servidor ni BD). Los diccionarios están en `diccionarios.ts`.
import { hoyMadrid } from "@/lib/fecha";
import { normalizeKey } from "@/lib/providers/families";
import type { Estacion } from "@/lib/schemas/enums";
import {
  ESTACIONES_DICC,
  HUMEDAD_TERMINOS,
  INTENSIDAD_DICC,
  LLUVIA_TERMINOS,
  MESES,
  MOMENTOS_DICC,
  OCASIONES_DICC,
  TEMPERATURAS_DICC,
  type Entrada,
  type IntensidadClave,
  type MomentoClave,
  type OcasionClave,
  type TemperaturaClave,
} from "./diccionarios";

export type Senales = {
  /** Texto normalizado (minúsculas, sin tildes, signos como espacios). */
  texto: string;
  estacion: Estacion;
  /** true si la estación (o un mes/festivo) aparece en el texto; false si sale de la fecha. */
  estacionExplicita: boolean;
  momento: MomentoClave | null;
  ocasiones: OcasionClave[];
  /** Temperatura dicha en el texto (null si no se menciona). */
  temperatura: TemperaturaClave | null;
  lluvia: boolean;
  humedo: boolean;
  intensidad: IntensidadClave | null;
};

/** Minúsculas, sin tildes ni signos: solo letras, números y espacios simples. */
export function normalizarTexto(s: string): string {
  return normalizeKey(s.normalize("NFC"))
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const regexCache = new Map<string, RegExp>();

/** Regex de palabra completa para un término del diccionario (ver reglas en `diccionarios.ts`). */
function regexDe(termino: string): RegExp {
  let re = regexCache.get(termino);
  if (!re) {
    // Los términos solo llevan letras, espacios y "*" (no hay otros caracteres que escapar).
    const cuerpo = normalizeKey(termino)
      .replace(/[^a-z0-9* ]/g, "")
      .split(" ")
      .map((p) => p.replace(/\*/g, "[a-z]*"))
      .join("\\s+");
    const plural = termino.endsWith("*") ? "" : "(?:s|es)?";
    re = new RegExp(`(?<![a-z0-9])${cuerpo}${plural}(?![a-z0-9])`, "g");
    regexCache.set(termino, re);
  }
  return re;
}

const aparece = (texto: string, terminos: readonly string[]) =>
  terminos.some((t) => new RegExp(regexDe(t).source).test(texto));

/** Claves del diccionario cuyos términos aparecen (en orden de diccionario). */
function buscar<K extends string>(texto: string, dicc: readonly Entrada<K>[]): K[] {
  return dicc.filter((e) => aparece(texto, e.terminos)).map((e) => e.clave);
}

function quitar(texto: string, terminos: readonly string[]): string {
  let t = texto;
  for (const term of terminos) t = t.replace(regexDe(term), " ");
  return t;
}

/** Estación del hemisferio norte por mes (dic-feb invierno, mar-may primavera, jun-ago verano). */
export function estacionPorMes(mes: number): Estacion {
  if (mes === 12 || mes <= 2) return "invierno";
  if (mes <= 5) return "primavera";
  if (mes <= 8) return "verano";
  return "otono";
}

export function parseSituacion(situacion: string, now: Date = new Date()): Senales {
  const texto = normalizarTexto(situacion);

  const estaciones = buscar(texto, ESTACIONES_DICC);
  const meses = buscar(texto, MESES);
  const mesFecha = Number(hoyMadrid(now).slice(5, 7));
  const estacionExplicita = estaciones.length > 0 || meses.length > 0;
  const estacion: Estacion =
    estaciones[0] ??
    (meses.length > 0 ? estacionPorMes(Number(meses[0])) : estacionPorMes(mesFecha));

  const momentos = buscar(texto, MOMENTOS_DICC);
  const momento: MomentoClave | null = momentos.includes("mixto")
    ? "mixto"
    : momentos.includes("dia") && momentos.includes("noche")
      ? "mixto"
      : (momentos[0] ?? null);

  const ocasiones = buscar(texto, OCASIONES_DICC);

  // "no tan frío": el frío negado no cuenta.
  const sinNegar = texto.replace(
    /\b(?:no|sin|poco|nada)\s+(?:tan\s+|muy\s+)?(?:frio|calor)\b/g,
    " ",
  );
  const temps = buscar(sinNegar, TEMPERATURAS_DICC);
  // Con varias, manda la más extrema (calor/frío) y, si no, la primera.
  const temperatura: TemperaturaClave | null =
    temps.find((t) => t === "calor" || t === "frio") ?? temps[0] ?? null;

  // Intensidad: lo "discreto" se retira antes de buscar "fuerte"/"que se note".
  const discreto = INTENSIDAD_DICC.find((e) => e.clave === "discreto")!;
  let intensidad: IntensidadClave | null = null;
  if (aparece(texto, discreto.terminos)) intensidad = "discreto";
  else {
    const resto = quitar(texto, discreto.terminos);
    const otras = buscar(
      resto,
      INTENSIDAD_DICC.filter((e) => e.clave !== "discreto"),
    );
    intensidad = otras.includes("intenso") ? "intenso" : (otras[0] ?? null);
  }

  return {
    texto,
    estacion,
    estacionExplicita,
    momento,
    ocasiones,
    temperatura,
    lluvia: aparece(texto, LLUVIA_TERMINOS),
    humedo: aparece(texto, HUMEDAD_TERMINOS),
    intensidad,
  };
}

/** ¿Aparece este texto (normalizado) como palabra(s) completa(s) dentro de otro ya normalizado? */
export function contienePalabra(textoNormalizado: string, buscado: string): boolean {
  const b = normalizarTexto(buscado);
  if (b.length < 3) return false;
  return new RegExp(`(?<![a-z0-9])${b.replace(/ /g, "\\s+")}(?![a-z0-9])`).test(textoNormalizado);
}

/** Ocasiones canónicas que describe un texto libre (etiqueta de ocasión, "ocasión" de un uso…). */
export function ocasionesDeTexto(texto: string | null | undefined): OcasionClave[] {
  if (!texto) return [];
  return buscar(normalizarTexto(texto), OCASIONES_DICC);
}
