import { describe, expect, it } from "vitest";
import detail from "@/tests/fixtures/scento/detail.json";
import {
  ACCORDS_ES_SIZE,
  NOTES_ES_SIZE,
  translateAccord,
  translateAccords,
  translateNote,
  translateNotes,
} from "@/lib/providers/i18n/notes-es";
import { scentoDetailResponseSchema } from "@/lib/providers/schemas/scento";
import { mapScentoDetail } from "@/lib/providers/map";

describe("diccionarios", () => {
  it("tienen cobertura suficiente", () => {
    expect(NOTES_ES_SIZE).toBeGreaterThanOrEqual(250);
    expect(ACCORDS_ES_SIZE).toBeGreaterThanOrEqual(80);
  });
});

describe("translateNote", () => {
  it("traduce con primera letra en mayúscula", () => {
    expect(translateNote("Bergamot")).toBe("Bergamota");
    expect(translateNote("guaiac wood")).toBe("Madera de guayaco");
    expect(translateNote("Pink Pepper")).toBe("Pimienta rosa");
    expect(translateNote("Tonka Bean")).toBe("Haba tonka");
    expect(translateNote("Ambrette")).toBe("Ambreta");
    expect(translateNote("Black Currant")).toBe("Grosella negra");
  });

  it("ignora mayúsculas, espacios y guiones", () => {
    expect(translateNote("  Ylang-Ylang ")).toBe("Ylang-ylang");
    expect(translateNote("LILY  OF THE   VALLEY")).toBe("Muguete");
    expect(translateNote("Oak-moss")).toBe("Musgo de roble");
  });

  it("las no traducidas pasan sin tocar", () => {
    expect(translateNote("Zorgblat")).toBe("Zorgblat");
    expect(translateNote("Some Weird Note")).toBe("Some Weird Note");
  });
});

describe("translateAccord", () => {
  it("traduce en minúsculas", () => {
    expect(translateAccord("warm spicy")).toBe("especiado cálido");
    expect(translateAccord("Woody")).toBe("amaderado");
    expect(translateAccord("white floral")).toBe("floral blanco");
    expect(translateAccord("unknownish")).toBe("unknownish");
  });
});

describe("deduplicado", () => {
  it("Orris e Iris colapsan en Iris", () => {
    expect(translateNotes(["Orris", "Iris", "Rose"])).toEqual(["Iris", "Rosa"]);
    expect(translateNotes(["Oud", "Agarwood"])).toEqual(["Oud"]);
    expect(translateAccords(["oud", "agarwood", "woody"])).toEqual(["oud", "amaderado"]);
  });
});

describe("fixture real de Scento (Layton)", () => {
  const n = mapScentoDetail(scentoDetailResponseSchema.parse(detail), "layton-parfums-de-marly");

  it("pirámide en español", () => {
    expect(n.notas_salida).toEqual(["Manzana", "Bergamota", "Cardamomo"]);
    expect(n.notas_corazon).toEqual(["Lavanda", "Violeta", "Geranio"]);
    expect(n.notas_fondo).toEqual(["Pachulí", "Vainilla", "Madera de guayaco", "Praliné"]);
  });

  it("acordes en español y minúsculas", () => {
    expect(n.acordes).toEqual([
      "dulce",
      "cálido",
      "fresco",
      "herbal",
      "pachulí",
      "madera de guayaco",
    ]);
  });
});
