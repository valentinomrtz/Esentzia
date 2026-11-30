import { describe, expect, it, vi } from "vitest";
import { parseUsageFilters, usageFiltersToSearch, historialHref } from "@/lib/uso/filters";
import { agruparPorMesYDia, etiquetaDia, etiquetaMes, hoyISO } from "@/lib/uso/group";
import { parseUsoEditForm, parseUsoForm } from "@/lib/uso/form-data";

vi.mock("server-only", () => ({}));
const { aggregateUsage } = await import("@/lib/db/core/usage");

const ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

describe("agrupación por fecha", () => {
  const usos = [
    { id: 1, fecha: "2026-11-29" },
    { id: 2, fecha: "2026-11-29" },
    { id: 3, fecha: "2026-11-02" },
    { id: 4, fecha: "2026-10-31" },
  ];
  it("agrupa por mes y día conservando el orden", () => {
    const g = agruparPorMesYDia(usos);
    expect(g.map((m) => m.mes)).toEqual(["2026-11", "2026-10"]);
    expect(g[0]!.dias.map((d) => [d.fecha, d.usos.length])).toEqual([
      ["2026-11-29", 2],
      ["2026-11-02", 1],
    ]);
    expect(g[1]!.dias[0]!.usos[0]!.id).toBe(4);
  });
  it("lista vacía", () => expect(agruparPorMesYDia([])).toEqual([]));
  it("etiquetas en español", () => {
    expect(etiquetaMes("2026-03")).toBe("Marzo de 2026");
    expect(etiquetaDia("2026-03-05")).toBe("Jueves 5");
  });
  it("hoyISO usa la fecha local", () => {
    expect(hoyISO(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("parseUsageFilters", () => {
  it("parsea y valida", () => {
    expect(
      parseUsageFilters({
        desde: "2026-01-01",
        hasta: "2026-02-01",
        item: ID,
        ocasion: "Cita",
        min: "4",
      }),
    ).toEqual({
      desde: "2026-01-01",
      hasta: "2026-02-01",
      collectionItemId: ID,
      ocasion: "cita",
      valoracionMin: 4,
    });
  });
  it("ignora valores inválidos y toma el primero si se repite", () => {
    expect(parseUsageFilters({ desde: "ayer", item: "x", min: "9" })).toEqual({});
    expect(parseUsageFilters({ min: ["2", "5"] })).toEqual({ valoracionMin: 2 });
  });
  it("intercambia un rango invertido", () => {
    const f = parseUsageFilters({ desde: "2026-03-01", hasta: "2026-01-01" });
    expect(f).toEqual({ desde: "2026-01-01", hasta: "2026-03-01" });
  });
  it("ida y vuelta a la URL", () => {
    const f = { collectionItemId: ID, valoracionMin: 3, ocasion: "trabajo" };
    expect(
      parseUsageFilters(Object.fromEntries(new URLSearchParams(usageFiltersToSearch(f)))),
    ).toEqual(f);
    expect(historialHref()).toBe("/registrar/historial");
    expect(historialHref({ collectionItemId: ID })).toBe(`/registrar/historial?item=${ID}`);
  });
});

describe("formularios de uso", () => {
  const fd = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };
  it("alta: vacíos → null y valoración opcional", () => {
    const r = parseUsoForm(
      fd({
        collection_item_id: ID,
        fecha: "2026-11-29",
        ocasion_texto: " cita ",
        valoracion_del_dia: "",
        nota: "",
      }),
    );
    expect(r).toMatchObject({
      ok: true,
      data: {
        collection_item_id: ID,
        fecha: "2026-11-29",
        ocasion_texto: "cita",
        valoracion_del_dia: null,
        nota: null,
      },
    });
  });
  it("alta: rechaza id, valoración y fecha inválidos", () => {
    const r = parseUsoForm(
      fd({ collection_item_id: "x", fecha: "mañana", valoracion_del_dia: "9" }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(Object.keys(r.fieldErrors).sort()).toEqual([
        "collection_item_id",
        "fecha",
        "valoracion_del_dia",
      ]);
  });
  it("edición válida", () => {
    expect(
      parseUsoEditForm(fd({ fecha: "2026-11-01", valoracion_del_dia: "5", nota: "bien" })).ok,
    ).toBe(true);
  });
});

describe("aggregateUsage", () => {
  it("ordena por usos y, en empate, por último uso", () => {
    const r = aggregateUsage([
      { collection_item_id: "a", fecha: "2026-01-01" },
      { collection_item_id: "b", fecha: "2026-02-01" },
      { collection_item_id: "b", fecha: "2026-01-15" },
      { collection_item_id: "c", fecha: "2026-03-01" },
    ]);
    expect(r.map((s) => [s.collection_item_id, s.usos, s.ultimo_uso])).toEqual([
      ["b", 2, "2026-02-01"],
      ["c", 1, "2026-03-01"],
      ["a", 1, "2026-01-01"],
    ]);
  });
});
