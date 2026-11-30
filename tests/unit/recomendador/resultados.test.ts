import { describe, expect, it } from "vitest";
import type { RecomendacionRespuesta } from "@/lib/ai/schemas";
import {
  enlaceMeLoPongo,
  itemsPorId,
  ordenarRecomendaciones,
  recortarOcasion,
  resumir,
  rutasMiniatura,
} from "@/lib/recomendador/resultados";

const rec = (id: string, p: number) => ({
  collection_item_id: id,
  puntuacion_encaje: p,
  justificacion_notas: "a",
  justificacion_personal: "b",
});
const resp = (rs: ReturnType<typeof rec>[]): RecomendacionRespuesta => ({
  recomendaciones: rs,
  eleccion_final: null,
  sin_encaje_bueno: false,
  comentario_general: "c",
});

describe("ordenarRecomendaciones", () => {
  it("ordena por encaje descendente y es estable en empates", () => {
    const o = ordenarRecomendaciones(resp([rec("a", 50), rec("b", 90), rec("c", 50)]));
    expect(o.map((r) => r.collection_item_id)).toEqual(["b", "a", "c"]);
  });
});

describe("itemsPorId y rutasMiniatura", () => {
  const items = [
    {
      id: "1",
      marca: "M",
      nombre: "N",
      imagen_thumb_path: "p/1",
      nivel_restante: 50,
      activo: true,
    },
    { id: "2", marca: "M", nombre: "O", imagen_thumb_path: null, nivel_restante: 50, activo: true },
    {
      id: "3",
      marca: "M",
      nombre: "P",
      imagen_thumb_path: "p/1",
      nivel_restante: 50,
      activo: true,
    },
  ];
  it("indexa por id", () => {
    expect(itemsPorId(items).get("2")?.nombre).toBe("O");
    expect(itemsPorId(items).get("x")).toBeUndefined();
  });
  it("rutas únicas y sin nulos", () => {
    expect(rutasMiniatura(items)).toEqual(["p/1"]);
  });
});

describe("enlace Me lo pongo", () => {
  it("codifica item y ocasión", () => {
    const url = new URL(enlaceMeLoPongo("abc", "Cena  con amigos & música"), "http://x");
    expect(url.pathname).toBe("/registrar");
    expect(url.searchParams.get("item")).toBe("abc");
    expect(url.searchParams.get("ocasion")).toBe("Cena con amigos & música");
  });
  it("recorta ocasiones largas sin pasar del máximo", () => {
    const largo = "palabra ".repeat(100);
    const r = recortarOcasion(largo);
    expect(r.length).toBeLessThanOrEqual(200);
    expect(r.endsWith("palabra")).toBe(true);
  });
  it("resumir añade elipsis", () => {
    expect(resumir("corto")).toBe("corto");
    expect(resumir("x".repeat(200), 10)).toHaveLength(10);
  });
});
