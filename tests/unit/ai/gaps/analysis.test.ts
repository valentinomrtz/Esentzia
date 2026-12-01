import { describe, expect, it } from "vitest";
import {
  analizarColeccion,
  estacionDeFecha,
  familiaDeAcorde,
  FAMILIAS_BASE,
  pesoItem,
} from "@/lib/ai/gaps/analysis";
import { item, uso } from "../fixtures";

const amaderado = (over: Parameters<typeof item>[0] = {}) => item(over);
const citrico = (over: Parameters<typeof item>[0] = {}) =>
  item({
    ...over,
    fragrance: {
      familia_olfativa: "citricos",
      acordes: ["cítrico", "aromático"],
      notas_salida: ["limón"],
      notas_corazon: ["neroli"],
      notas_fondo: ["almizcle"],
      ...(over.fragrance ?? {}),
    } as never,
  });

describe("utilidades", () => {
  it("peso por valoración y usos", () => {
    expect(pesoItem(null, 0)).toBe(1);
    expect(pesoItem(5, 0)).toBe(1.5);
    expect(pesoItem(1, 0)).toBe(0.5);
    expect(pesoItem(3, 50)).toBe(2);
  });
  it("estación por fecha", () => {
    expect(estacionDeFecha("2026-01-10")).toBe("invierno");
    expect(estacionDeFecha("2026-07-10")).toBe("verano");
    expect(estacionDeFecha("2026-10-10")).toBe("otono");
    expect(estacionDeFecha("x")).toBeNull();
  });
  it("acordes en español e inglés → familia", () => {
    expect(familiaDeAcorde("Amaderado")).toBe("amaderados");
    expect(familiaDeAcorde("woody")).toBe("amaderados");
    expect(familiaDeAcorde("vainilla")).toBe("gourmand");
    expect(familiaDeAcorde("desconocido")).toBeNull();
  });
});

describe("analizarColeccion", () => {
  it("colección vacía: todas las familias ausentes, base primero", () => {
    const a = analizarColeccion({ items: [], usos: [] });
    expect(a.total_perfumes).toBe(0);
    expect(a.cobertura).toHaveLength(14);
    expect(a.huecos).toHaveLength(14);
    expect(a.huecos.slice(0, 6).map((h) => h.familia_slug)).toEqual(FAMILIAS_BASE);
    expect(a.huecos.every((h) => h.nivel === "ausente")).toBe(true);
  });

  it("cobertura, huecos y orden por relevancia", () => {
    const items = [
      amaderado({ valoracion_personal: 5 }),
      amaderado({ valoracion_personal: 4 }),
      citrico({ valoracion_personal: 2 }),
    ];
    const a = analizarColeccion({ items, usos: [] });
    const cob = Object.fromEntries(a.cobertura.map((c) => [c.familia_slug, c]));
    expect(cob.amaderados!.perfumes).toBe(2);
    expect(cob.amaderados!.nivel).toBe("cubierta");
    expect(cob.amaderados!.valoracion_media).toBe(4.5);
    // Cítricos: un perfume valorado con 2 → escasa.
    expect(cob.citricos!.nivel).toBe("escasa");
    // Ámbar aparece como acorde secundario ("ámbar") en los amaderados → escasa.
    expect(cob["ambar-orientales"]!.presencia_secundaria).toBe(2);
    expect(cob["ambar-orientales"]!.nivel).toBe("escasa");
    // Verdes y aromáticos: secundaria por "aromático".
    expect(cob["verdes-aromaticos"]!.nivel).toBe("escasa");
    expect(cob.oud!.nivel).toBe("ausente");

    const orden = a.huecos.map((h) => h.familia_slug);
    expect(orden).not.toContain("amaderados");
    // Base ausentes (florales, gourmand) y base escasas antes que no-base.
    expect(orden.slice(0, 4)).toEqual(["florales", "gourmand", "citricos", "ambar-orientales"]);
    expect(orden.indexOf("verdes-aromaticos")).toBeLessThan(orden.indexOf("oud"));
    expect(a.huecos[0]!.motivo).toMatch(/ningún perfume/);
    // Suma de cuotas ≈ 1.
    const suma = a.cobertura.reduce((s, c) => s + c.cuota, 0);
    expect(suma).toBeGreaterThan(0.99);
    expect(suma).toBeLessThan(1.01);
  });

  it("es determinista", () => {
    const items = [amaderado(), citrico()];
    expect(analizarColeccion({ items, usos: [] })).toEqual(analizarColeccion({ items, usos: [] }));
  });

  it("usos totales cuentan en el peso", () => {
    const a1 = amaderado({ valoracion_personal: null });
    const c1 = citrico({ valoracion_personal: null });
    const sin = analizarColeccion({ items: [a1, c1], usos: [] });
    const con = analizarColeccion({
      items: [a1, c1],
      usos: [],
      usosPorItem: new Map([[c1.id, 10]]),
    });
    const cuota = (x: typeof sin) => x.cobertura.find((c) => c.familia_slug === "citricos")!.cuota;
    expect(cuota(con)).toBeGreaterThan(cuota(sin));
    expect(con.cobertura.find((c) => c.familia_slug === "citricos")!.usos).toBe(10);
  });

  it("acordes frecuentes y notas favoritas / menos valoradas", () => {
    const items = [
      amaderado({ valoracion_personal: 5 }),
      amaderado({ valoracion_personal: 4 }),
      citrico({ valoracion_personal: 1 }),
    ];
    const a = analizarColeccion({ items, usos: [] });
    expect(a.acordes_frecuentes[0]).toEqual({ acorde: "amaderado", perfumes: 2 });
    expect(a.notas_favoritas.map((n) => n.nota)).toEqual(["bergamota", "lavanda", "vainilla"]);
    expect(a.notas_favoritas[0]!.valoracion_media).toBe(4.5);
    expect(a.notas_menos_valoradas.map((n) => n.nota).sort()).toEqual([
      "almizcle",
      "limón",
      "neroli",
    ]);
  });

  it("contextos poco cubiertos (estaciones, momentos, ocasiones del historial)", () => {
    const a1 = amaderado({
      etiquetas_estacion: ["otono", "invierno"],
      etiquetas_momento: ["noche"],
    });
    const a2 = amaderado({
      etiquetas_estacion: ["invierno"],
      etiquetas_momento: ["noche"],
      etiquetas_ocasion: ["trabajo"],
    });
    const usos = [
      uso(a1.id, "2026-07-01", { ocasion_texto: "Boda en la playa", valoracion_del_dia: 2 }),
      uso(a2.id, "2026-07-08", { ocasion_texto: "boda en la  playa", valoracion_del_dia: 2 }),
      uso(a2.id, "2026-01-10", { ocasion_texto: "Trabajo", valoracion_del_dia: 4 }),
      uso(a1.id, "2026-01-11", { ocasion_texto: "trabajo", valoracion_del_dia: 5 }),
      uso("otro-id", "2026-01-11", { ocasion_texto: "fiesta" }),
    ];
    const a = analizarColeccion({ items: [a1, a2], usos });
    expect(a.total_usos).toBe(4);
    expect(a.contextos_poco_cubiertos.estaciones).toEqual(["primavera", "verano", "otono"]);
    expect(a.contextos_poco_cubiertos.momentos).toEqual(["dia"]);
    const boda = a.contextos.ocasiones.find((o) => o.valor === "boda en la playa")!;
    expect(boda).toMatchObject({
      usos: 2,
      perfumes: 0,
      valoracion_media_usos: 2,
      poco_cubierto: true,
    });
    const trabajo = a.contextos.ocasiones.find((o) => o.valor === "trabajo")!;
    expect(trabajo).toMatchObject({ usos: 2, perfumes: 2, poco_cubierto: false });
    expect(a.contextos_poco_cubiertos.ocasiones).toEqual(["boda en la playa"]);
    expect(a.contextos.ocasiones.map((o) => o.valor)).not.toContain("fiesta");
  });

  it("familia desde acordes si no hay familia guardada; si no, sin_familia", () => {
    const x = item({ fragrance: { familia_olfativa: null, acordes: ["vainilla"] } as never });
    const y = item({ fragrance: { familia_olfativa: "rara", acordes: [] } as never });
    const a = analizarColeccion({ items: [x, y], usos: [] });
    expect(a.cobertura.find((c) => c.familia_slug === "gourmand")!.perfumes).toBe(1);
    expect(a.sin_familia).toBe(1);
  });
});
