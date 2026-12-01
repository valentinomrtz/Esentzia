import { describe, expect, expectTypeOf, it } from "vitest";
import {
  CONCENTRACIONES,
  ESTACIONES,
  ESTADOS_DESEO,
  FUENTES,
  GENEROS_PERCIBIDOS,
  IMAGEN_ORIGENES,
  MOMENTOS,
  OCASIONES_SUGERIDAS,
  etiquetaOcasionSchema,
} from "@/lib/schemas";
import { Constants } from "@/lib/types";
import type { Concentracion, Enums, EstadoDeseo, GeneroPercibido } from "@/lib/types";
import type { Estacion, Fuente, ImagenOrigen, Momento } from "@/lib/types";

describe("enums sincronizados con Postgres", () => {
  const db = Constants.public.Enums;
  it.each([
    ["concentracion", CONCENTRACIONES, db.concentracion],
    ["fuente", FUENTES, db.fuente],
    ["estacion", ESTACIONES, db.estacion],
    ["momento", MOMENTOS, db.momento],
    ["estado_deseo", ESTADOS_DESEO, db.estado_deseo],
    ["imagen_origen", IMAGEN_ORIGENES, db.imagen_origen],
    ["genero_percibido", GENEROS_PERCIBIDOS, db.genero_percibido],
  ] as const)("%s", (_name, zodValues, dbValues) => {
    expect([...zodValues].sort()).toEqual([...dbValues].sort());
  });

  it("los tipos de dominio coinciden con los enums generados", () => {
    expectTypeOf<Concentracion>().toEqualTypeOf<Enums<"concentracion">>();
    expectTypeOf<Fuente>().toEqualTypeOf<Enums<"fuente">>();
    expectTypeOf<Estacion>().toEqualTypeOf<Enums<"estacion">>();
    expectTypeOf<Momento>().toEqualTypeOf<Enums<"momento">>();
    expectTypeOf<EstadoDeseo>().toEqualTypeOf<Enums<"estado_deseo">>();
    expectTypeOf<ImagenOrigen>().toEqualTypeOf<Enums<"imagen_origen">>();
    expectTypeOf<GeneroPercibido>().toEqualTypeOf<Enums<"genero_percibido">>();
  });
});

describe("etiquetaOcasionSchema", () => {
  it("normaliza espacios y mayúsculas", () => {
    expect(etiquetaOcasionSchema.parse("  Cena   CON Amigos ")).toBe("cena con amigos");
  });

  it("rechaza vacías y demasiado largas", () => {
    expect(etiquetaOcasionSchema.safeParse("   ").success).toBe(false);
    expect(etiquetaOcasionSchema.safeParse("x".repeat(41)).success).toBe(false);
  });

  it("todas las ocasiones sugeridas son válidas", () => {
    for (const o of OCASIONES_SUGERIDAS) expect(etiquetaOcasionSchema.parse(o)).toBe(o);
  });
});
