import { describe, expect, it } from "vitest";
import { CSV_BOM, csvCell, csvFilename, toCsv } from "@/lib/export/csv";
import {
  buildExportRows,
  collectionCsv,
  EXPORT_HEADERS,
  exportTotals,
} from "@/lib/export/collection";
import type { CollectionItemWithFragrance } from "@/lib/types";

describe("csvCell", () => {
  it("no toca texto simple y vacía null/undefined", () => {
    expect(csvCell("Dior")).toBe("Dior");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(75)).toBe("75");
  });
  it("entrecomilla y duplica comillas, separador y saltos", () => {
    expect(csvCell('Eau "Sauvage"')).toBe('"Eau ""Sauvage"""');
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvCell("a\nb")).toBe('"a\nb"');
    expect(csvCell("a,b")).toBe("a,b");
  });
  it.each(["=1+1", "+34", "-2", "@SUM(A1)", "\tx", "\rx"])("neutraliza fórmula %j", (v) => {
    expect(csvCell(v).startsWith("'") || csvCell(v).startsWith("\"'")).toBe(true);
  });
  it.each([" =1+1", "  @SUM(A1)", "\n=1+1", "＝1+1", "＋1", "－1", "＠SUM(A1)"])(
    "neutraliza variantes %j",
    (v) => {
      expect(csvCell(v)).toMatch(/^"?'/);
    },
  );
  it("no neutraliza texto normal con espacios", () => {
    expect(csvCell(" Dior")).toBe(" Dior");
  });
  it("antepone apóstrofo y además entrecomilla si hace falta", () => {
    expect(csvCell('=HYPERLINK("x";"y")')).toBe('"\'=HYPERLINK(""x"";""y"")"');
    expect(csvCell("-5")).toBe("'-5");
  });
});

describe("toCsv", () => {
  it("lleva BOM, separador ; y CRLF", () => {
    const out = toCsv(
      ["A", "B"],
      [
        ["x", 1],
        ["y;z", null],
      ],
    );
    expect(out.startsWith(CSV_BOM)).toBe(true);
    expect(out).toBe(`${CSV_BOM}A;B\r\nx;1\r\n"y;z";\r\n`);
  });
});

describe("csvFilename", () => {
  it("usa la fecha local con ceros", () => {
    expect(csvFilename(new Date(2026, 0, 5))).toBe("esentzia-coleccion-2026-01-05.csv");
  });
});

const item = {
  id: "i1",
  tamano_ml: 100,
  nivel_restante: 80,
  valoracion_personal: 4,
  etiquetas_ocasion: ["cita"],
  etiquetas_estacion: ["otono"],
  etiquetas_momento: ["noche"],
  fecha_compra: "2026-03-01",
  fragrance: {
    marca: "=Marca",
    nombre: "Uno",
    concentracion: "edp",
    familia_olfativa: "Amaderados",
    notas_salida: ["Bergamota", "Limón"],
    notas_corazon: [],
    notas_fondo: ["Cedro"],
  },
} as unknown as CollectionItemWithFragrance;

describe("collectionCsv", () => {
  const rows = buildExportRows([item], new Map([["i1", { usos: 3, ultimo_uso: "2026-11-30" }]]));
  it("mapea etiquetas legibles y usos", () => {
    expect(rows[0]).toMatchObject({
      concentracion: "Eau de Parfum",
      ocasiones: "Cita",
      estaciones: "Otoño",
      momentos: "Noche",
      salida: "Bergamota, Limón",
      usos: 3,
      ultimoUso: "2026-11-30",
    });
  });
  it("genera cabecera de 16 columnas y neutraliza fórmulas", () => {
    const [head, row] = collectionCsv(rows).replace(CSV_BOM, "").split("\r\n");
    expect(head!.split(";")).toHaveLength(EXPORT_HEADERS.length);
    expect(row!.startsWith("'=Marca;Uno;Eau de Parfum")).toBe(true);
  });
  it("calcula totales", () => {
    expect(exportTotals(rows)).toEqual({ perfumes: 1, ml: 100, valoracionMedia: 4 });
    expect(exportTotals([])).toEqual({ perfumes: 0, ml: 0, valoracionMedia: null });
  });
});
