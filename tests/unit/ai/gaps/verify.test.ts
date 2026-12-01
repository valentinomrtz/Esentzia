import { describe, expect, it, vi } from "vitest";
import type { Sugerencia } from "@/lib/ai/gaps/schemas";
import {
  conLimite,
  gradoAceptable,
  gradoCoincidencia,
  mejorCoincidencia,
  normalizarTexto,
  verificarSugerencias,
} from "@/lib/ai/gaps/verify";
import { ProviderError } from "@/lib/providers/errors";
import type { ProviderSearchResult } from "@/lib/providers/types";

const res = (marca: string, nombre: string, id = `${marca}-${nombre}`): ProviderSearchResult => ({
  id_externo: id,
  marca,
  nombre,
  anio: null,
  familia: null,
  notas_principales: [],
  fuente: "scento",
  url_fuente: `https://www.scento.com/p/${encodeURIComponent(id)}`,
});

const sug = (marca: string, nombre: string): Sugerencia => ({
  marca,
  nombre,
  notas_clave: ["bergamota"],
  por_que_encaja: "Cubre los cítricos.",
  ocasiones_historial: [],
  presupuesto_estimado_eur: null,
  tipo: "diseñador",
  intensidad: "fresco",
});

vi.mock("server-only", () => ({}));

describe("coincidencia", () => {
  it("normaliza mayúsculas, tildes, espacios y signos", () => {
    expect(normalizarTexto("  Hermès   Terre d'Hermès ")).toBe("hermes terre d hermes");
  });
  it("grados", () => {
    const p = { marca: "Hermès", nombre: "Terre d'Hermès" };
    expect(gradoCoincidencia(p, { marca: "HERMES", nombre: "terre d hermes" })).toBe(3);
    expect(gradoCoincidencia(p, { marca: "Hermes", nombre: "Terre d'Hermes Parfum" })).toBe(2);
    expect(
      gradoCoincidencia(
        { marca: "Chanel", nombre: "Bleu de Chanel Eau de Parfum" },
        {
          marca: "Chanel",
          nombre: "Bleu de Chanel",
        },
      ),
    ).toBe(1);
    // Marca distinta → no coincide aunque el nombre sí.
    expect(gradoCoincidencia(p, { marca: "Dior", nombre: "Terre d'Hermès" })).toBe(0);
    // Nombre distinto.
    expect(gradoCoincidencia(p, { marca: "Hermès", nombre: "H24" })).toBe(0);
    // Marca repetida al inicio del nombre.
    expect(
      gradoCoincidencia(
        { marca: "Dior", nombre: "Dior Sauvage" },
        { marca: "Dior", nombre: "Sauvage" },
      ),
    ).toBe(3);
  });
  it("elige el mejor resultado", () => {
    const p = { marca: "Dior", nombre: "Sauvage" };
    const r = mejorCoincidencia(p, [
      res("Dior", "Sauvage Elixir"),
      res("Dior", "Sauvage"),
      res("Chanel", "Sauvage"),
    ]);
    expect(r?.nombre).toBe("Sauvage");
    expect(mejorCoincidencia(p, [res("Chanel", "Allure")])).toBeNull();
  });
});

describe("flankers y concentraciones", () => {
  const p = { marca: "Dior", nombre: "Sauvage" };
  it("gradoAceptable rechaza flankers y acepta variantes de concentración", () => {
    expect(gradoAceptable(p, { marca: "Dior", nombre: "Sauvage Elixir" })).toBe(0);
    expect(gradoAceptable(p, { marca: "Dior", nombre: "Sauvage Eau de Parfum" })).toBe(2);
    expect(gradoAceptable(p, { marca: "Dior", nombre: "Sauvage EDT" })).toBe(2);
    // Al revés (la propuesta es el flanker): tampoco.
    expect(gradoAceptable({ marca: "Dior", nombre: "Sauvage Elixir" }, p)).toBe(0);
    expect(
      gradoAceptable(
        { marca: "Chanel", nombre: "Bleu de Chanel Eau de Parfum" },
        { marca: "Chanel", nombre: "Bleu de Chanel" },
      ),
    ).toBe(1);
    // Palabras de la marca partida por el proveedor.
    expect(
      gradoAceptable(
        { marca: "Acqua di Parma", nombre: "Colonia" },
        { marca: "Acqua", nombre: "di Parma Colonia" },
      ),
    ).toBe(2);
  });

  it("mejorCoincidencia descarta un flanker y prefiere el nombre exacto de la página", () => {
    expect(mejorCoincidencia(p, [res("Dior", "Sauvage Elixir")])).toBeNull();
    expect(
      mejorCoincidencia(p, [res("Dior", "Sauvage Elixir"), res("Dior", "Sauvage Parfum")])?.nombre,
    ).toBe("Sauvage Parfum");
    expect(
      mejorCoincidencia(p, [res("Dior", "Sauvage Parfum"), res("Dior", "Sauvage")])?.nombre,
    ).toBe("Sauvage");
  });

  it("verificarSugerencias: flanker → no_encontrada; otra concentración → sin presupuesto", async () => {
    const conPrecio = {
      ...sug("Dior", "Sauvage"),
      presupuesto_estimado_eur: { min: 90, max: 130 },
    };
    const flanker = await verificarSugerencias([conPrecio], async () => ({
      results: [res("Dior", "Sauvage Elixir")],
    }));
    expect(flanker.resultados[0]).toEqual({ estado: "no_encontrada" });

    const edp = await verificarSugerencias([conPrecio], async () => ({
      results: [res("Dior", "Sauvage Eau de Parfum")],
    }));
    expect(edp.resultados[0]).toMatchObject({
      estado: "verificada",
      sugerencia: {
        nombre: "Sauvage Eau de Parfum",
        presupuesto_estimado_eur: null,
        notas_clave: ["bergamota"],
      },
    });

    const exacta = await verificarSugerencias([conPrecio], async () => ({
      results: [res("Dior", "Sauvage")],
    }));
    expect(exacta.resultados[0]).toMatchObject({
      sugerencia: { presupuesto_estimado_eur: { min: 90, max: 130 } },
    });
  });
});

describe("conLimite", () => {
  it("respeta la concurrencia y el orden", async () => {
    let activas = 0;
    let max = 0;
    const out = await conLimite([1, 2, 3, 4, 5, 6, 7], 3, async (x) => {
      activas++;
      max = Math.max(max, activas);
      await new Promise((r) => setTimeout(r, 5));
      activas--;
      return x * 2;
    });
    expect(out).toEqual([2, 4, 6, 8, 10, 12, 14]);
    expect(max).toBe(3);
  });
});

describe("verificarSugerencias", () => {
  it("acepta coincidencias, descarta no encontradas y usa los datos del proveedor", async () => {
    const search = vi.fn(async (q: string) => {
      if (q === "Dior Sauvage") return { results: [res("DIOR", "Sauvage", "s1")] };
      if (q === "Acme Inventado") return { results: [res("Otra", "Cosa")] };
      return { results: [] };
    });
    const r = await verificarSugerencias(
      [sug("Dior", "Sauvage"), sug("Acme", "Inventado")],
      search,
    );
    expect(r.resultados[0]).toMatchObject({
      estado: "verificada",
      sugerencia: { marca: "DIOR", nombre: "Sauvage", fuente: "scento", id_externo: "s1" },
    });
    expect(r.resultados[1]).toEqual({ estado: "no_encontrada" });
    expect(r.busquedas).toBe(2);
  });

  it("si no hay ningún resultado, reintenta solo con el nombre", async () => {
    const search = vi.fn(async (q: string) =>
      q === "Sauvage" ? { results: [res("Dior", "Sauvage")] } : { results: [] },
    );
    const r = await verificarSugerencias([sug("Christian Dior", "Sauvage")], search);
    expect(search.mock.calls.map((c) => c[0])).toEqual(["Christian Dior Sauvage", "Sauvage"]);
    expect(r.resultados[0]!.estado).toBe("verificada");
  });

  it("limita búsquedas totales y concurrentes", async () => {
    let activas = 0;
    let max = 0;
    const search = vi.fn(async () => {
      activas++;
      max = Math.max(max, activas);
      await new Promise((r) => setTimeout(r, 2));
      activas--;
      return { results: [] };
    });
    const muchas = Array.from({ length: 20 }, (_, i) => sug("Marca", `Perfume ${i}`));
    const r = await verificarSugerencias(muchas, search, { concurrencia: 3, maxBusquedas: 16 });
    expect(search).toHaveBeenCalledTimes(16);
    expect(r.busquedas).toBe(16);
    expect(max).toBeLessThanOrEqual(3);
    expect(r.resultados.filter((x) => x.estado === "sin_presupuesto")).toHaveLength(4);
  });

  it("errores del proveedor: cuenta y corta con rate_limited", async () => {
    const search = vi.fn(async () => {
      throw new ProviderError("rate_limited", "scento");
    });
    const r = await verificarSugerencias(
      [sug("A", "Uno"), sug("B", "Dos"), sug("C", "Tres"), sug("D", "Cuatro")],
      search,
      { concurrencia: 1, maxBusquedas: 16 },
    );
    expect(search).toHaveBeenCalledTimes(1);
    expect(r.errores).toBe(1);
    expect(r.busquedasOk).toBe(0);
    expect(r.resultados.map((x) => x.estado)).toEqual([
      "error",
      "sin_presupuesto",
      "sin_presupuesto",
      "sin_presupuesto",
    ]);
  });
});
