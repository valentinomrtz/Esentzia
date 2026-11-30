import { describe, expect, it, vi } from "vitest";
import { recomendacionRespuestaSchema } from "@/lib/ai/schemas";
import { item, uso, uuid } from "../ai/fixtures";

vi.mock("server-only", () => ({}));

const { parseSituacion } = await import("@/lib/recomendador-reglas/parse");
const { recommendByRules, UMBRAL_ENCAJE } = await import("@/lib/recomendador-reglas");
const { puntuarColeccion } = await import("@/lib/recomendador-reglas/score");

// 2026-11-30 (otoño por fecha)
const NOW = new Date("2026-11-30T12:00:00Z");

describe("parseSituacion", () => {
  it("cena formal en otoño, noche fresca", () => {
    const s = parseSituacion("Cena formal en otoño, noche fresca", NOW);
    expect(s.estacion).toBe("otono");
    expect(s.estacionExplicita).toBe(true);
    expect(s.momento).toBe("noche");
    expect(s.ocasiones).toContain("formal");
    expect(s.temperatura).toBe("fresco");
  });

  it("cita informal en una terraza en mayo", () => {
    const s = parseSituacion("Cita informal en una terraza en mayo", NOW);
    expect(s.estacion).toBe("primavera");
    expect(s.estacionExplicita).toBe(true);
    expect(s.ocasiones).toEqual(expect.arrayContaining(["cita", "informal"]));
  });

  it("oficina, algo discreto (sin estación → la de la fecha)", () => {
    const s = parseSituacion("Día de oficina, algo discreto", NOW);
    expect(s.ocasiones).toContain("trabajo");
    expect(s.momento).toBe("dia");
    expect(s.intensidad).toBe("discreto");
    expect(s.estacion).toBe("otono");
    expect(s.estacionExplicita).toBe(false);
  });

  it("gimnasio en verano, calor", () => {
    const s = parseSituacion("Gimnasio en verano, hace calor", NOW);
    expect(s.estacion).toBe("verano");
    expect(s.ocasiones).toContain("deporte");
    expect(s.temperatura).toBe("calor");
  });

  it("navidad, tarde-noche, lluvia e intensidad", () => {
    const s = parseSituacion("Cena de Navidad, tarde-noche con lluvia, que se note", NOW);
    expect(s.estacion).toBe("invierno");
    expect(s.momento).toBe("mixto");
    expect(s.lluvia).toBe(true);
    expect(s.intensidad).toBe("notable");
    expect(parseSituacion("Sin que se note mucho", NOW).intensidad).toBe("discreto");
  });
});

const citrico = item({
  marca: "Aqua",
  nombre: "Citrus Day",
  nivel_restante: 80,
  valoracion_personal: 4,
  proyeccion_percibida: 2,
  longevidad_percibida: 2,
  etiquetas_estacion: ["primavera", "verano"],
  etiquetas_momento: ["dia"],
  etiquetas_ocasion: ["informal", "cita"],
  fragrance: {
    familia_olfativa: "citricos",
    acordes: ["cítrico", "fresco"],
    notas_salida: ["bergamota", "limón"],
    notas_corazon: ["neroli"],
    notas_fondo: ["almizcle"],
  },
} as never);

const ambar = item({
  marca: "Noir",
  nombre: "Ambre Nuit",
  nivel_restante: 70,
  valoracion_personal: 4,
  proyeccion_percibida: 4,
  longevidad_percibida: 5,
  etiquetas_estacion: ["otono", "invierno"],
  etiquetas_momento: ["noche"],
  etiquetas_ocasion: ["cena", "formal"],
  fragrance: {
    familia_olfativa: "ambar-orientales",
    acordes: ["ámbar", "vainilla"],
    notas_salida: ["canela"],
    notas_corazon: ["rosa"],
    notas_fondo: ["ámbar", "haba tonka", "vainilla"],
  },
} as never);

const oficina = item({
  marca: "Clean",
  nombre: "Office",
  etiquetas_estacion: ["primavera", "otono"],
  etiquetas_momento: ["dia"],
  etiquetas_ocasion: ["trabajo"],
  proyeccion_percibida: 1,
  fragrance: { familia_olfativa: "almizclados" },
} as never);

const coleccion = [citrico, ambar, oficina];
const ctx = (usos = [] as ReturnType<typeof uso>[], items = coleccion) => ({
  items,
  usos,
  now: NOW,
});

describe("puntuación y recomendación", () => {
  it("un cítrico de verano gana en una cita informal en terraza en mayo", () => {
    const r = recommendByRules("Cita informal en una terraza en mayo", ctx());
    expect(r.sin_encaje_bueno).toBe(false);
    expect(r.eleccion_final?.collection_item_id).toBe(citrico.id);
  });

  it("un ámbar de noche gana en una cena formal de otoño, noche fresca", () => {
    const r = recommendByRules("Cena formal en otoño, noche fresca", ctx());
    expect(r.eleccion_final?.collection_item_id).toBe(ambar.id);
    expect(r.recomendaciones[0]!.puntuacion_encaje).toBeGreaterThanOrEqual(UMBRAL_ENCAJE);
  });

  it("oficina, algo discreto: gana el discreto de trabajo", () => {
    const r = recommendByRules("Oficina, algo discreto", ctx());
    expect(r.eleccion_final?.collection_item_id).toBe(oficina.id);
  });

  it("nivel bajo → advertencia y ligera penalización", () => {
    const bajo = { ...ambar, nivel_restante: 10 };
    const s = parseSituacion("Cena formal en otoño, noche fresca", NOW);
    const normal = puntuarColeccion([ambar], [], s, "2026-11-30")[0]!;
    const penal = puntuarColeccion([bajo], [], s, "2026-11-30")[0]!;
    expect(penal.puntuacion).toBeLessThan(normal.puntuacion);
    const r = recommendByRules(
      "Cena formal en otoño, noche fresca",
      ctx([], [bajo, citrico, oficina]),
    );
    const rec = r.recomendaciones.find((x) => x.collection_item_id === bajo.id);
    expect(rec?.advertencia).toMatch(/queda poco/i);
  });

  it("un frasco vacío no se elige aunque sea el que mejor encaja", () => {
    const vacio = { ...ambar, nivel_restante: 0 };
    const r = recommendByRules(
      "Cena formal en otoño, noche fresca",
      ctx([], [vacio, citrico, oficina]),
    );
    expect(r.eleccion_final?.collection_item_id).not.toBe(vacio.id);
    expect(r.recomendaciones[0]!.collection_item_id).not.toBe(vacio.id);
  });

  it("el historial influye: buenos usos similares suben, mal día baja, uso reciente penaliza", () => {
    const s = parseSituacion("Cena formal en otoño, noche fresca", NOW);
    const base = puntuarColeccion([ambar], [], s, "2026-11-30")[0]!.puntuacion;
    const bueno = puntuarColeccion(
      [ambar],
      [uso(ambar.id, "2026-10-01", { ocasion_texto: "boda formal", valoracion_del_dia: 5 })],
      s,
      "2026-11-30",
    )[0]!.puntuacion;
    const malo = puntuarColeccion(
      [ambar],
      [uso(ambar.id, "2026-10-01", { ocasion_texto: "boda formal", valoracion_del_dia: 1 })],
      s,
      "2026-11-30",
    )[0]!.puntuacion;
    const reciente = puntuarColeccion(
      [ambar],
      [uso(ambar.id, "2026-11-29", { ocasion_texto: "paseo", valoracion_del_dia: 3 })],
      s,
      "2026-11-30",
    )[0]!;
    expect(bueno).toBeGreaterThan(base);
    expect(malo).toBeLessThan(base);
    expect(reciente.puntuacion).toBeLessThan(base);
    expect(reciente.detalle.diasDesdeUltimo).toBe(1);
  });

  it("colección vacía o con 1 perfume → honesto (sin_encaje_bueno, sin elección)", () => {
    for (const items of [[], [citrico]]) {
      const r = recommendByRules("Cena formal en otoño", ctx([], items));
      expect(r.sin_encaje_bueno).toBe(true);
      expect(r.eleccion_final).toBeNull();
      expect(r.comentario_general).toMatch(/sin IA/);
      expect(recomendacionRespuestaSchema.safeParse(r).success).toBe(true);
    }
  });

  it("si nada supera el umbral → sin_encaje_bueno con los más cercanos", () => {
    const malo = (n: string) =>
      item({
        nombre: n,
        valoracion_personal: 1,
        etiquetas_estacion: ["verano"],
        etiquetas_momento: ["dia"],
        etiquetas_ocasion: ["deporte"],
        proyeccion_percibida: 1,
        longevidad_percibida: 1,
        fragrance: { familia_olfativa: "citricos" },
      } as never);
    const r = recommendByRules(
      "Cena formal en invierno, noche helada",
      ctx([], [malo("A"), malo("B"), malo("C")]),
    );
    expect(r.sin_encaje_bueno).toBe(true);
    expect(r.recomendaciones.length).toBeGreaterThan(0);
    expect(r.eleccion_final).toBeNull();
  });

  it("la salida valida contra el esquema Zod, con 2-4 recomendaciones y textos en español", () => {
    for (const texto of [
      "Cena formal en otoño, noche fresca",
      "Cita informal en una terraza en mayo",
      "Gimnasio en verano",
      "Oficina, algo discreto",
    ]) {
      const r = recommendByRules(texto, ctx([uso(ambar.id, "2026-11-20")]));
      const parsed = recomendacionRespuestaSchema.safeParse(r);
      expect(parsed.success, texto).toBe(true);
      expect(r.recomendaciones.length).toBeGreaterThanOrEqual(2);
      expect(r.recomendaciones.length).toBeLessThanOrEqual(4);
      expect(r.comentario_general).toMatch(/Recomendación por reglas, sin IA/);
      for (const rec of r.recomendaciones) {
        expect(rec.justificacion_notas.length).toBeGreaterThan(10);
        expect(rec.justificacion_personal.length).toBeGreaterThan(10);
      }
    }
  });

  it("es determinista y el aviso de respaldo aparece en el comentario", () => {
    const a = recommendByRules("Cena formal en otoño", ctx());
    const b = recommendByRules("Cena formal en otoño", ctx());
    expect(a).toEqual(b);
    const c = recommendByRules("Cena formal en otoño", ctx(), { aviso: "Aviso de prueba." });
    expect(c.comentario_general.startsWith("Aviso de prueba.")).toBe(true);
    expect(uuid(1)).toBeTruthy();
  });
});
