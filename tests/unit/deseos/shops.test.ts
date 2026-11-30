import { describe, expect, it } from "vitest";
import { buildShopLinks, buildShopUrl, SHOPS, shopSearchText } from "@/lib/config/shops";
import { parseEstadoDeseo } from "@/lib/deseos/estado";

const amazon = SHOPS.find((s) => s.id === "amazon")!;

describe("plantillas de tiendas", () => {
  it("normaliza el texto de búsqueda", () => {
    expect(shopSearchText("  Dior ", "Sauvage   Elixir")).toBe("Dior Sauvage Elixir");
  });

  it("codifica caracteres especiales sin romper la URL", () => {
    const links = buildShopLinks("Maison Francis Kurkdjian", "Baccarat Rouge 540 & Co #1", "");
    for (const l of links) {
      const u = new URL(l.href);
      expect(u.protocol).toBe("https:");
      expect(l.href).not.toContain(" ");
      expect(l.href).toContain("%26"); // &
      expect(l.href).toContain("%23"); // #
    }
  });

  it("codifica acentos y apóstrofos", () => {
    const l = buildShopUrl(amazon, "Hermès", "Terre d'Hermès", "");
    expect(l.href).toBe("https://www.amazon.es/s?k=Herm%C3%A8s%20Terre%20d'Herm%C3%A8s");
  });

  it("incluye las tres tiendas con sus patrones de búsqueda", () => {
    const hrefs = buildShopLinks("A", "B", "").map((l) => l.href);
    expect(hrefs).toEqual([
      "https://www.amazon.es/s?k=A%20B",
      "https://www.notino.es/search.asp?exps=A%20B",
      "https://www.sephora.es/buscar?q=A%20B",
    ]);
  });

  it("afiliado desactivado por defecto y activo solo en Amazon con etiqueta válida", () => {
    expect(buildShopUrl(amazon, "A", "B", "").afiliado).toBe(false);
    const on = buildShopLinks("A", "B", "mitag-21");
    expect(on[0]).toMatchObject({ afiliado: true });
    expect(on[0]!.href.endsWith("&tag=mitag-21")).toBe(true);
    expect(on.slice(1).every((l) => !l.afiliado && !l.href.includes("tag="))).toBe(true);
  });

  it("ignora etiquetas de afiliado con caracteres no válidos", () => {
    expect(buildShopUrl(amazon, "A", "B", "x&evil=1").afiliado).toBe(false);
  });
});

describe("parseEstadoDeseo", () => {
  it("acepta estados válidos y cae a deseado", () => {
    expect(parseEstadoDeseo("comprado")).toBe("comprado");
    expect(parseEstadoDeseo(["descartado", "x"])).toBe("descartado");
    expect(parseEstadoDeseo("otro")).toBe("deseado");
    expect(parseEstadoDeseo(undefined)).toBe("deseado");
  });
});
