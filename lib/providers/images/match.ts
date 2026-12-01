// Utilidades puras: normalización de texto, filtro de relevancia e id de candidata.
import { createHash } from "node:crypto";
import type { FuenteImagen } from "./schema";

/** Minúsculas, sin tildes y solo letras y números separados por un espacio. */
export function normalizar(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Consulta para las APIs: marca + nombre sin tildes (la búsqueda de OBF no encuentra
 * «Lancôme» pero sí «Lancome»), espacios colapsados y como mucho 100 caracteres.
 */
export function consulta(marca: string, nombre: string): string {
  return normalizar(`${marca} ${nombre}`).slice(0, 100).trim();
}

const tokens = (s: string) => normalizar(s).split(" ").filter(Boolean);

/** La marca coincide si una contiene a la otra (tras normalizar) en alguna de las marcas dadas. */
export function marcaCoincide(marca: string, marcas: string[]): boolean {
  const m = normalizar(marca);
  if (!m) return false;
  return marcas.some((b) => {
    const n = normalizar(b);
    return n.length > 0 && (` ${n} `.includes(` ${m} `) || ` ${m} `.includes(` ${n} `));
  });
}

/** Al menos la mitad (redondeando hacia arriba) de las palabras del nombre aparecen en el texto. */
export function nombreCoincide(nombre: string, texto: string): boolean {
  const pedidas = [...new Set(tokens(nombre))];
  if (pedidas.length === 0) return false;
  const hay = new Set(tokens(texto));
  const aciertos = pedidas.filter((t) => hay.has(t)).length;
  return aciertos >= Math.ceil(pedidas.length / 2);
}

/** Id estable y opaco de una candidata (32 hex): el cliente solo devuelve esto al aceptar. */
export function candidataId(fuente: FuenteImagen, url: string): string {
  return createHash("sha256").update(`${fuente}\n${url}`, "utf8").digest("hex").slice(0, 32);
}

/** Recorta un texto a `max` caracteres (con «…» si se corta). */
export function recortar(s: string, max: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}
