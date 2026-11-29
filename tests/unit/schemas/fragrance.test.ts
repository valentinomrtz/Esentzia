import { describe, expect, it } from "vitest";
import { fragranceInsertSchema, fragranceUpdateSchema } from "@/lib/schemas";

const USER = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

describe("fragranceInsertSchema", () => {
  it("acepta una ficha mínima y recorta textos", () => {
    const r = fragranceInsertSchema.parse({ marca: "  Guerlain ", nombre: "Shalimar" });
    expect(r).toEqual({ marca: "Guerlain", nombre: "Shalimar" });
  });

  it("acepta una ficha completa y limpia las listas", () => {
    const r = fragranceInsertSchema.parse({
      marca: "Dior",
      nombre: "Sauvage",
      anio: 2015,
      perfumista: "François Demachy",
      familia_olfativa: "Aromática",
      acordes: ["fresco especiado", " ámbar ", "", "ámbar"],
      notas_salida: ["bergamota"],
      notas_corazon: [],
      notas_fondo: ["ambroxan"],
      concentracion: "edt",
      genero_percibido: "masculino",
      imagen_path: `${USER}/abc.webp`,
      imagen_origen: "subida",
      fuente: "scento",
      id_externo: "123",
    });
    expect(r.acordes).toEqual(["fresco especiado", "ámbar"]);
    expect(r.concentracion).toBe("edt");
  });

  it("convierte campos opcionales vacíos en null", () => {
    const r = fragranceInsertSchema.parse({ marca: "a", nombre: "b", perfumista: "  " });
    expect(r.perfumista).toBeNull();
  });

  it("descarta user_id y campos desconocidos", () => {
    const r = fragranceInsertSchema.parse({ marca: "a", nombre: "b", user_id: USER, foo: 1 });
    expect(r).not.toHaveProperty("user_id");
    expect(r).not.toHaveProperty("foo");
  });

  it.each([
    [{ nombre: "x" }, "sin marca"],
    [{ marca: "   ", nombre: "x" }, "marca vacía"],
    [{ marca: "a".repeat(121), nombre: "x" }, "marca larga"],
    [{ marca: "a", nombre: "x", anio: 1500 }, "año fuera de rango"],
    [{ marca: "a", nombre: "x", anio: 2001.5 }, "año decimal"],
    [{ marca: "a", nombre: "x", concentracion: "EDP" }, "concentración inválida"],
    [{ marca: "a", nombre: "x", fuente: "fragrantica" }, "fuente inválida"],
    [
      { marca: "a", nombre: "x", acordes: Array.from({ length: 31 }, (_, i) => `a${i}`) },
      "demasiados acordes",
    ],
    [{ marca: "a", nombre: "x", notas_salida: ["n".repeat(81)] }, "nota larga"],
    [{ marca: "a", nombre: "x", imagen_path: "../otro/x.webp" }, "ruta de imagen inválida"],
  ])("rechaza %o (%s)", (input, caso) => {
    expect(fragranceInsertSchema.safeParse(input).success, caso).toBe(false);
  });

  it("devuelve mensajes en español", () => {
    const r = fragranceInsertSchema.safeParse({ nombre: "x" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Falta la marca");
  });
});

describe("fragranceUpdateSchema", () => {
  it("acepta un cambio parcial", () => {
    expect(fragranceUpdateSchema.parse({ anio: 2020 })).toEqual({ anio: 2020 });
  });

  it("rechaza un update vacío", () => {
    expect(fragranceUpdateSchema.safeParse({}).success).toBe(false);
  });
});
