// Utilidades CSV para Excel en español: BOM UTF-8, separador `;`, CRLF y comillas escapadas.
export const CSV_BOM = "﻿";
export const CSV_SEPARATOR = ";";
export const CSV_EOL = "\r\n";

/** Caracteres que Excel interpreta como inicio de fórmula (OWASP: CSV injection). */
const FORMULA_START = /^\s*[=+\-@＝＋－＠]|^[\t\r\n]/;

/**
 * Convierte un valor en una celda CSV segura: neutraliza fórmulas anteponiendo un apóstrofo
 * y entrecomilla (duplicando comillas) si hay separador, comillas o saltos de línea.
 */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (FORMULA_START.test(s)) s = `'${s}`;
  return /[";\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

/** Une filas en un CSV completo (con BOM y CRLF final). */
export function toCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>,
): string {
  const lines = [headers, ...rows].map((r) => r.map(csvCell).join(CSV_SEPARATOR));
  return CSV_BOM + lines.join(CSV_EOL) + CSV_EOL;
}

export function isoDate(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** Nombre de archivo `esentzia-coleccion-YYYY-MM-DD.csv` (fecha local). */
export function csvFilename(date: Date = new Date()): string {
  return `esentzia-coleccion-${isoDate(date)}.csv`;
}
