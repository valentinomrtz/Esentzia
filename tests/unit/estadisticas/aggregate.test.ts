import { describe, expect, it } from "vitest";
import { calcularEstadisticas, type ItemStat } from "@/lib/estadisticas/aggregate";

const it_ = (o: Partial<ItemStat> & { id: string }): ItemStat => ({
  marca: "M",
  nombre: o.id,
  familia: null,
  estaciones: [],
  valoracion: null,
  nivel: 100,
  ...o,
});

describe("calcularEstadisticas", () => {
  const items = [
    it_({
      id: "a",
      familia: "citricos",
      estaciones: ["verano", "primavera"],
      valoracion: 5,
      nivel: 10,
    }),
    it_({ id: "b", familia: "citricos", estaciones: ["verano"], valoracion: 4 }),
    it_({ id: "c", familia: "oud", estaciones: ["invierno"], nivel: 40 }),
    it_({ id: "d" }),
  ];
  const s = calcularEstadisticas(
    items,
    [
      { collection_item_id: "b", usos: 7 },
      { collection_item_id: "a", usos: 2 },
      { collection_item_id: "zz", usos: 99 }, // ítem que ya no está activo
    ],
    2,
  );

  it("reparte por familias ordenado y cuenta los sin familia", () => {
    expect(s.familias.map((f) => [f.label, f.count])).toEqual([
      ["Cítricos", 2],
      ["Oud", 1],
    ]);
    expect(s.sinFamilia).toBe(1);
  });

  it("cuenta estaciones y cubiertas", () => {
    expect(Object.fromEntries(s.estaciones.map((e) => [e.clave, e.count]))).toEqual({
      primavera: 1,
      verano: 2,
      otono: 0,
      invierno: 1,
    });
    expect(s.estacionesCubiertas).toBe(3);
  });

  it("ordena los más usados e ignora ítems fuera de la colección", () => {
    expect(s.masUsados.map((u) => u.id)).toEqual(["b", "a"]);
    expect(s.totalUsos).toBe(9);
  });

  it("calcula la valoración media con un decimal y el nivel bajo", () => {
    expect(s.valoracionMedia).toBe(4.5);
    expect(s.valorados).toBe(2);
    expect(s.nivelBajo.map((n) => n.id)).toEqual(["a"]);
  });

  it("sin datos devuelve ceros y media nula", () => {
    const v = calcularEstadisticas([], []);
    expect(v.total).toBe(0);
    expect(v.valoracionMedia).toBeNull();
    expect(v.estacionesCubiertas).toBe(0);
  });
});
