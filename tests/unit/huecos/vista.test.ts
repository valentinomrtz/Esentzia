import { describe, expect, it } from "vitest";
import {
  filtrosDesdeForm,
  formatearPresupuesto,
  motivoParaDeseos,
  resumenCobertura,
} from "@/lib/huecos/vista";

const base = { presupuesto: "", tipo: "", intensidad: "", familia: "", comentario: "" };

describe("formatearPresupuesto", () => {
  it("marca el rango como estimación", () => {
    expect(formatearPresupuesto({ min: 80, max: 120 })).toBe("≈ 80–120 € · estimación");
  });
  it("ordena y colapsa rangos iguales", () => {
    expect(formatearPresupuesto({ min: 120, max: 80 })).toBe("≈ 80–120 € · estimación");
    expect(formatearPresupuesto({ min: 90, max: 90 })).toBe("≈ 90 € · estimación");
  });
  it("sin dato", () => {
    expect(formatearPresupuesto(null)).toBe("Precio sin estimar");
  });
});

describe("motivoParaDeseos", () => {
  it("une motivo y por qué encaja", () => {
    expect(motivoParaDeseos(" Falta cítrico. ", "Fresco y limpio.")).toBe(
      "Falta cítrico. Fresco y limpio.",
    );
  });
  it("recorta a 600", () => {
    const r = motivoParaDeseos("a".repeat(500), "b".repeat(500));
    expect(r.length).toBeLessThanOrEqual(600);
    expect(r.endsWith("…")).toBe(true);
  });
});

describe("filtrosDesdeForm", () => {
  it("valores por defecto", () => {
    expect(filtrosDesdeForm(base)).toEqual({
      presupuesto_max_eur: null,
      tipo: "ambos",
      intensidad: "indiferente",
      familia_slug: null,
      comentario: null,
    });
  });
  it("acota presupuesto y limpia comentario", () => {
    const r = filtrosDesdeForm({
      ...base,
      presupuesto: "99999",
      tipo: "nicho",
      comentario: "  hola  ",
      familia: "citricos",
      intensidad: "mas_denso",
    });
    expect(r).toMatchObject({
      presupuesto_max_eur: 2000,
      tipo: "nicho",
      comentario: "hola",
      familia_slug: "citricos",
      intensidad: "mas_denso",
    });
    expect(filtrosDesdeForm({ ...base, presupuesto: "3" }).presupuesto_max_eur).toBe(10);
  });
  it("ignora valores no reconocidos", () => {
    expect(filtrosDesdeForm({ ...base, tipo: "x", presupuesto: "abc" })).toMatchObject({
      tipo: "ambos",
      presupuesto_max_eur: null,
    });
  });
});

it("resumenCobertura", () => {
  expect(resumenCobertura(9, 14)).toBe("Tu colección cubre 9 de 14 familias");
});
