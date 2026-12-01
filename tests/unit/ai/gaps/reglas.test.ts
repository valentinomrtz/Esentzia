import { describe, expect, it, vi } from "vitest";
import { item } from "../fixtures";

vi.mock("server-only", () => ({}));

const { sugerirPorReglas, ordenarPorNotas, COMENTARIO_REGLAS } =
  await import("@/lib/ai/gaps/reglas");
const { CATALOGO } = await import("@/lib/ai/gaps/catalogo");
const { analizarColeccion } = await import("@/lib/ai/gaps/analysis");
const { huecosFiltrosSchema, huecosRespuestaSchema } = await import("@/lib/ai/gaps/schemas");
const { FAMILIA_SLUGS } = await import("@/lib/providers/families");

const filtros = (over: Record<string, unknown> = {}) => huecosFiltrosSchema.parse(over);
const run = (items: ReturnType<typeof item>[], over: Record<string, unknown> = {}) =>
  sugerirPorReglas(analizarColeccion({ items, usos: [] }), items, filtros(over));

describe("catálogo", () => {
  it("tiene entre 5 y 8 perfumes por familia", () => {
    for (const slug of FAMILIA_SLUGS) {
      expect(CATALOGO[slug].length).toBeGreaterThanOrEqual(5);
      expect(CATALOGO[slug].length).toBeLessThanOrEqual(8);
    }
  });
});

describe("sugerirPorReglas", () => {
  it("pasa el esquema y marca que es sin IA", () => {
    const r = run([item({ marca: "Dior", nombre: "Sauvage" })]);
    expect(huecosRespuestaSchema.safeParse(r).success).toBe(true);
    expect(r.comentario_general).toMatch(/reglas, sin IA/);
    expect(r.familias.length).toBeLessThanOrEqual(3);
    for (const f of r.familias) {
      expect(f.sugerencias.length).toBeGreaterThanOrEqual(2);
      expect(f.sugerencias.length).toBeLessThanOrEqual(3);
      expect(f.sugerencias.every((s) => s.ocasiones_historial.length === 0)).toBe(true);
    }
  });

  it("respeta familia_slug", () => {
    const r = run([item()], { familia_slug: "oud" });
    expect(r.familias.map((f) => f.familia_slug)).toEqual(["oud"]);
  });

  it("excluye los perfumes que ya están en la colección", () => {
    const tengo = CATALOGO.citricos[0]!;
    const r = run([item({ marca: tengo.marca, nombre: tengo.nombre })], {
      familia_slug: "citricos",
    });
    const nombres = r.familias[0]!.sugerencias.map((s) => s.nombre);
    expect(nombres).not.toContain(tengo.nombre);
    expect(nombres.length).toBeGreaterThanOrEqual(2);
  });

  it("aplica los filtros cuando hay suficientes", () => {
    // Una familia con al menos 2 nicho no densos, para que no haga falta relajar.
    const familia = FAMILIA_SLUGS.find(
      (f) => CATALOGO[f].filter((e) => e.tipo === "nicho" && e.intensidad !== "denso").length >= 2,
    )!;
    const r = run([item()], { familia_slug: familia, tipo: "nicho", intensidad: "mas_fresco" });
    const sug = r.familias[0]!.sugerencias;
    expect(sug.every((s) => s.tipo === "nicho" && s.intensidad !== "denso")).toBe(true);
  });

  it("relaja los filtros si quedan menos de 2", () => {
    const r = run([item()], {
      familia_slug: "oud",
      intensidad: "mas_fresco",
      presupuesto_max_eur: 50,
    });
    expect(r.familias).toHaveLength(1);
    expect(r.familias[0]!.sugerencias.length).toBeGreaterThanOrEqual(2);
    expect(huecosRespuestaSchema.safeParse(r).success).toBe(true);
  });

  it("sin relajar, el comentario es el base", () => {
    const familia = FAMILIA_SLUGS.find(
      (f) => CATALOGO[f].filter((e) => e.tipo === "nicho" && e.intensidad !== "denso").length >= 2,
    )!;
    const r = run([item()], { familia_slug: familia, tipo: "nicho", intensidad: "mas_fresco" });
    expect(r.comentario_general).toBe(COMENTARIO_REGLAS);
  });

  it("si relaja, el comentario dice qué filtros y en qué familia", () => {
    const r = run([item()], { familia_slug: "oud", tipo: "nicho", presupuesto_max_eur: 60 });
    expect(r.comentario_general).not.toMatch(/según las familias que te faltan y tus filtros/);
    expect(r.comentario_general).toContain(
      "En Oud no había suficientes opciones nicho por debajo de 60 €, así que he ampliado el presupuesto.",
    );
    // Solo se relajó el presupuesto: siguen siendo nicho.
    expect(r.familias[0]!.sugerencias.every((s) => s.tipo === "nicho")).toBe(true);
  });

  it("nombra todos los filtros relajados (intensidad, presupuesto y tipo)", () => {
    const r = run([item()], {
      familia_slug: "oud",
      tipo: "diseñador",
      intensidad: "mas_fresco",
      presupuesto_max_eur: 50,
    });
    expect(r.comentario_general).toContain(
      "En Oud no había suficientes opciones de diseñador más frescas por debajo de 50 €, así que he incluido nicho y diseñador, he ampliado la intensidad y he ampliado el presupuesto.",
    );
    expect(r.comentario_general.length).toBeLessThanOrEqual(800);
    expect(huecosRespuestaSchema.safeParse(r).success).toBe(true);
  });

  it("no menciona filtros que el usuario no puso", () => {
    const r = run([item()], { familia_slug: "oud", presupuesto_max_eur: 50 });
    expect(r.comentario_general).toContain(
      "En Oud no había suficientes opciones por debajo de 50 €, así que he ampliado el presupuesto.",
    );
    expect(r.comentario_general).not.toMatch(/intensidad|nicho y diseñador/);
  });

  it("evita las notas peor valoradas y prioriza las favoritas", () => {
    const items = [item()];
    const analisis = {
      ...analizarColeccion({ items, usos: [] }),
      notas_favoritas: [{ nota: "Vetiver", perfumes: 2, valoracion_media: 5 }],
      notas_menos_valoradas: [{ nota: "NARANJA", perfumes: 1, valoracion_media: 1 }],
    };
    const r = sugerirPorReglas(analisis, items, filtros({ familia_slug: "citricos" }));
    const sug = r.familias[0]!.sugerencias;
    expect(sug.map((s) => s.nombre)).toEqual([
      "Eau Sauvage",
      "Un Jardin sur le Nil",
      "Aqua Allegoria Bergamote Calabria",
    ]);
    expect(sug.some((s) => s.notas_clave.includes("naranja"))).toBe(false);
  });
});

describe("ordenarPorNotas", () => {
  const e = (nombre: string, notas_clave: string[]) => ({
    marca: "M",
    nombre,
    notas_clave,
    tipo: "nicho" as const,
    intensidad: "medio" as const,
    presupuesto_estimado_eur: null,
  });

  it("excluye las entradas con notas malas si quedan suficientes", () => {
    const out = ordenarPorNotas(
      [e("A", ["oud"]), e("B", ["rosa"]), e("C", ["vainilla de Madagascar"]), e("D", ["iris"])],
      ["vainilla"],
      ["Oud"],
    );
    expect(out.map((x) => x.nombre)).toEqual(["C", "B", "D"]);
  });

  it("si no quedan suficientes, las conserva pero al final", () => {
    const out = ordenarPorNotas([e("A", ["oud", "rosa"]), e("B", ["rosa"])], [], ["oud"]);
    expect(out.map((x) => x.nombre)).toEqual(["B", "A"]);
  });
});
