import { describe, expect, it } from "vitest";
import {
  buildImageSearchUrl,
  DEFAULT_IMAGE_SEARCH,
  IMAGE_SEARCH_TEMPLATES,
  imageSearchText,
} from "@/lib/config/image-search";

describe("búsqueda de imágenes", () => {
  it("monta marca, nombre y la palabra perfume con espacios normalizados", () => {
    expect(imageSearchText("  Dior ", "Sauvage   Elixir")).toBe("Dior Sauvage Elixir perfume");
  });

  it("codifica la consulta en la plantilla por defecto (Google Imágenes)", () => {
    expect(DEFAULT_IMAGE_SEARCH.id).toBe("google");
    expect(buildImageSearchUrl("Dior", "Sauvage")).toBe(
      "https://www.google.com/search?tbm=isch&q=Dior%20Sauvage%20perfume",
    );
  });

  it("codifica & y otros caracteres especiales para que no rompan la URL", () => {
    const url = buildImageSearchUrl("Dolce & Gabbana", "Light Blue #1 100%");
    const params = new URL(url).searchParams;
    expect(params.getAll("q")).toEqual(["Dolce & Gabbana Light Blue #1 100% perfume"]);
    expect(url).toContain("Dolce%20%26%20Gabbana");
  });

  it("codifica acentos y no interpreta patrones de reemplazo como $&", () => {
    const url = buildImageSearchUrl("Loewe", "Agua $& Élite");
    expect(new URL(url).searchParams.get("q")).toBe("Loewe Agua $& Élite perfume");
  });

  it("admite otras plantillas con el marcador q", () => {
    const url = buildImageSearchUrl("A", "B", {
      id: "x",
      label: "X",
      template: "https://example.com/s?term={q}",
    });
    expect(url).toBe("https://example.com/s?term=A%20B%20perfume");
  });

  it("todas las plantillas son https y contienen el marcador", () => {
    for (const t of IMAGE_SEARCH_TEMPLATES) {
      expect(t.template.startsWith("https://")).toBe(true);
      expect(t.template).toContain("{q}");
    }
  });
});
