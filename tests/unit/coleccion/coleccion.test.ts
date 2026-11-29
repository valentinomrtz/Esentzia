import { describe, expect, it } from "vitest";
import {
  activeFilters,
  buildCollectionHref,
  clearedFilters,
  countPanelFilters,
  parseVista,
} from "@/lib/coleccion/filters";
import {
  concentracionLabel,
  escalaLabel,
  estacionLabel,
  formatFecha,
  isNivelBajo,
  ocasionLabel,
} from "@/lib/coleccion/labels";
import {
  addOcasion,
  normalizeOcasion,
  ocasionesVisibles,
  toggleItem,
} from "@/lib/coleccion/ocasiones";
import { parseFragranceForm, parseItemForm, splitList } from "@/lib/coleccion/form-data";
import { parseCollectionFilters } from "@/lib/schemas/collection-filters";
import { CONCENTRACIONES, ESTACIONES } from "@/lib/schemas/enums";

function fd(entries: Array<[string, string]>): FormData {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
}

describe("etiquetas", () => {
  it("traduce todos los enums al español", () => {
    for (const c of CONCENTRACIONES) expect(concentracionLabel(c)).toBeTruthy();
    expect(estacionLabel("otono")).toBe("Otoño");
    expect(concentracionLabel(null)).toBeNull();
  });

  it("escalas 1-5 con la etiqueta documentada y null fuera de rango", () => {
    expect(escalaLabel("longevidad", 1)).toMatch(/muy corta/i);
    expect(escalaLabel("longevidad", 5)).toMatch(/muy larga/i);
    expect(escalaLabel("proyeccion", 1)).toMatch(/íntima/i);
    expect(escalaLabel("proyeccion", 0)).toBeNull();
    expect(escalaLabel("proyeccion", 6)).toBeNull();
    expect(escalaLabel("proyeccion", null)).toBeNull();
  });

  it("nivel bajo: 15 % o menos", () => {
    expect(isNivelBajo(15)).toBe(true);
    expect(isNivelBajo(0)).toBe(true);
    expect(isNivelBajo(16)).toBe(false);
    expect(isNivelBajo(null)).toBe(false);
  });

  it("ocasiones conocidas y libres", () => {
    expect(ocasionLabel("cita")).toBe("Cita");
    expect(ocasionLabel("boda de verano")).toBe("Boda de verano");
  });

  it("formatea fechas sin desfase de zona", () => {
    expect(formatFecha("2024-03-05")).toBe("5 de marzo de 2024");
    expect(formatFecha(null)).toBeNull();
    expect(formatFecha("no-fecha")).toBeNull();
  });
});

describe("ocasiones", () => {
  it("normaliza ocasiones libres", () => {
    expect(normalizeOcasion("  Boda   de VERANO ")).toBe("boda de verano");
    expect(normalizeOcasion("   ")).toBeNull();
    expect(normalizeOcasion("x".repeat(41))).toBeNull();
  });

  it("añade sin duplicar y respeta el límite", () => {
    const r = addOcasion(["cita"], " Cita ");
    expect(r).toEqual({ ok: true, list: ["cita"] });
    expect(addOcasion(["cita"], "boda")).toEqual({ ok: true, list: ["cita", "boda"] });
    expect(addOcasion([], "")).toEqual({ ok: false, reason: "vacia" });
    const lleno = Array.from({ length: 20 }, (_, i) => `o${i}`);
    expect(addOcasion(lleno, "nueva")).toEqual({ ok: false, reason: "limite" });
  });

  it("toggle y lista visible (sugeridas + libres)", () => {
    expect(toggleItem(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleItem(["a", "b"], "a")).toEqual(["b"]);
    const v = ocasionesVisibles(["boda", "cita"]);
    expect(v).toContain("boda");
    expect(v.filter((x) => x === "cita")).toHaveLength(1);
    expect(v.at(-1)).toBe("boda");
  });
});

describe("filtros de la colección", () => {
  it("construye URLs omitiendo valores por defecto y conserva la vista", () => {
    expect(buildCollectionHref({}, "grid")).toBe("/coleccion");
    expect(buildCollectionHref({ estado: "activos", orden: "recientes" }, "lista")).toBe(
      "/coleccion?vista=lista",
    );
    const href = buildCollectionHref(
      { q: "dior", estacion: "verano", valoracion: 4, estado: "archivados" },
      "grid",
    );
    const sp = new URL(href, "http://x").searchParams;
    expect(sp.get("q")).toBe("dior");
    expect(sp.get("estacion")).toBe("verano");
    expect(sp.get("valoracion")).toBe("4");
    expect(sp.get("estado")).toBe("archivados");
    expect(sp.has("vista")).toBe(false);
  });

  it("ida y vuelta URL ↔ filtros", () => {
    const f = parseCollectionFilters({ q: "rosa", ocasion: "cita", valoracion: "3" });
    const href = buildCollectionHref(f, "grid");
    const back = parseCollectionFilters(new URL(href, "http://x").searchParams);
    expect(back).toEqual(f);
  });

  it("chips de filtros activos y su quitar", () => {
    const f = parseCollectionFilters({ q: "rosa", estacion: "otono", estado: "todos" });
    const chips = activeFilters(f);
    expect(chips.map((c) => c.key)).toEqual(["q", "estacion", "estado"]);
    expect(chips[1]!.label).toBe("Estación: Otoño");
    expect(chips[1]!.without.estacion).toBeUndefined();
    expect(chips[1]!.without.q).toBe("rosa");
    expect(chips[2]!.without.estado).toBe("activos");
    expect(countPanelFilters(f)).toBe(2);
    expect(buildCollectionHref(chips[0]!.without, "grid")).not.toContain("q=");
  });

  it("limpiar conserva solo el orden; filtros inválidos se ignoran", () => {
    const f = parseCollectionFilters({ orden: "nombre", estacion: "nada", valoracion: "9" });
    expect(f.estacion).toBeUndefined();
    expect(f.valoracion).toBeUndefined();
    expect(clearedFilters(f)).toEqual({ orden: "nombre" });
  });

  it("vista por defecto: cuadrícula", () => {
    expect(parseVista(undefined)).toBe("grid");
    expect(parseVista("lista")).toBe("lista");
    expect(parseVista(["lista", "grid"])).toBe("lista");
    expect(parseVista("otra")).toBe("grid");
    expect(ESTACIONES).toContain("otono");
  });
});

describe("formularios", () => {
  it("parsea los datos personales y limpia vacíos", () => {
    const r = parseItemForm(
      fd([
        ["tamano_ml", "100"],
        ["fecha_compra", ""],
        ["nivel_restante", "40"],
        ["valoracion_personal", "5"],
        ["nota_personal", "  Mi favorito "],
        ["longevidad_percibida", ""],
        ["proyeccion_percibida", "3"],
        ["etiquetas_estacion", "verano"],
        ["etiquetas_estacion", "verano"],
        ["etiquetas_ocasion", " Cita "],
      ]),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data).toMatchObject({
      tamano_ml: 100,
      fecha_compra: null,
      nivel_restante: 40,
      valoracion_personal: 5,
      nota_personal: "Mi favorito",
      longevidad_percibida: null,
      proyeccion_percibida: 3,
      etiquetas_estacion: ["verano"],
      etiquetas_ocasion: ["cita"],
    });
  });

  it("devuelve errores por campo", () => {
    const r = parseItemForm(
      fd([
        ["tamano_ml", "abc"],
        ["nivel_restante", "150"],
        ["valoracion_personal", "9"],
      ]),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.fieldErrors)).toEqual(
      expect.arrayContaining(["tamano_ml", "nivel_restante", "valoracion_personal"]),
    );
  });

  it("acepta coma decimal en el tamaño", () => {
    const r = parseItemForm(fd([["tamano_ml", "7,5"]]));
    expect(r.ok && r.data.tamano_ml).toBe(7.5);
  });

  it("ficha manual: requiere marca y nombre, normaliza familia y listas", () => {
    const bad = parseFragranceForm(
      fd([
        ["marca", ""],
        ["nombre", "X"],
      ]),
    );
    expect(bad.ok).toBe(false);
    const ok = parseFragranceForm(
      fd([
        ["marca", " Dior "],
        ["nombre", "Sauvage"],
        ["anio", "2015"],
        ["familia_olfativa", "Cítricos"],
        ["concentracion", "edt"],
        ["acordes", "fresco"],
        ["acordes", "fresco"],
        ["notas_salida", "bergamota"],
      ]),
    );
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.data.marca).toBe("Dior");
    expect(ok.data.anio).toBe(2015);
    expect(ok.data.familia_olfativa).toBe("citricos");
    expect(ok.data.acordes).toEqual(["fresco"]);
    expect(ok.data.concentracion).toBe("edt");
  });

  it("separa listas pegadas por coma, punto y coma o salto de línea", () => {
    expect(splitList("rosa, Jazmín; rosa\n ámbar ")).toEqual(["rosa", "Jazmín", "ámbar"]);
    expect(splitList(" , ")).toEqual([]);
  });
});
