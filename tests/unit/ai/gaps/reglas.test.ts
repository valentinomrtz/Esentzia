import { describe, expect, it, vi } from "vitest";
import { item } from "../fixtures";

vi.mock("server-only", () => ({}));

const { sugerirPorReglas } = await import("@/lib/ai/gaps/reglas");
const { CATALOGO } = await import("@/lib/ai/gaps/catalogo");
const { analizarColeccion } = await import("@/lib/ai/gaps/analysis");
const { huecosFiltrosSchema, huecosRespuestaSchema } = await import("@/lib/ai/gaps/schemas");
const { FAMILIA_SLUGS } = await import("@/lib/providers/families");

const filtros = (over: Record<string, unknown> = {}) => huecosFiltrosSchema.parse(over);
const run = (items: ReturnType<typeof item>[], over: Record<string, unknown> = {}) =>
  sugerirPorReglas(analizarColeccion({ items, usos: [] }), items, filtros(over));

describe("catálogo", () => {
  it("tiene entre 3 y 6 perfumes por familia", () => {
    for (const slug of FAMILIA_SLUGS) {
      expect(CATALOGO[slug].length).toBeGreaterThanOrEqual(3);
      expect(CATALOGO[slug].length).toBeLessThanOrEqual(6);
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
});
