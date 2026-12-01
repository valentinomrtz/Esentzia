// Proveedor de fotos (B1) con `fetch` simulado y respuestas reales guardadas (sin red).
import { describe, expect, it, vi } from "vitest";
import obfSauvage from "@/tests/fixtures/images/obf-search-sauvage.json";
import ovAventus from "@/tests/fixtures/images/openverse-search-aventus.json";
import { consulta, marcaCoincide, nombreCoincide } from "@/lib/providers/images/match";
import { mapObf, obfFallbackUrl, obfSearchUrl } from "@/lib/providers/images/obf";
import { mapOpenverse, openverseSearchUrl } from "@/lib/providers/images/openverse";
import { candidataSchema } from "@/lib/providers/images/schema";

vi.mock("server-only", () => ({}));

const { createImageProvider, parseImageProviders, IMAGE_USER_AGENT, buildImageUserAgent } =
  await import("@/lib/providers/images");

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const VACIO_OBF = { count: 0, page: 1, page_count: 0, page_size: 10, products: [], skip: 0 };
const VACIO_OV = { result_count: 0, page_count: 0, page_size: 10, page: 1, results: [] };

const ovBase = ovAventus.results[0]!;
/** Variante de un resultado de Openverse con otra licencia y URL. */
const ov = (license: string, n: number, extra: Record<string, unknown> = {}) => ({
  ...ovBase,
  id: `x-${n}`,
  license,
  url: `https://live.staticflickr.com/1/${n}_b.jpg`,
  ...extra,
});

function router(handlers: { obf?: () => Response; ov?: () => Response }) {
  return vi.fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>(
    async (input) => {
      const host = new URL(String(input)).hostname;
      if (host === "world.openbeautyfacts.org") return handlers.obf?.() ?? json(VACIO_OBF);
      if (host === "api.openverse.org") return handlers.ov?.() ?? json(VACIO_OV);
      throw new Error(`host inesperado ${host}`);
    },
  );
}
const hostOf = (f: ReturnType<typeof router>, i: number) =>
  new URL(String(f.mock.calls[i]![0])).hostname;

describe("utilidades de relevancia", () => {
  it("quita tildes en la consulta (OBF no encuentra «Lancôme»)", () => {
    expect(consulta("Lancôme", "La Vie Est Belle")).toBe("lancome la vie est belle");
  });
  it("marca y nombre", () => {
    expect(marcaCoincide("Maison Francis Kurkdjian", ["Maison Francis Kurkdjian"])).toBe(true);
    expect(marcaCoincide("Dior", ["Christian Dior", "LVMH"])).toBe(true);
    expect(marcaCoincide("Dior", ["Diorama"])).toBe(false);
    expect(nombreCoincide("La Vie Est Belle", "La Vie est Belle 50 ml")).toBe(true);
    expect(nombreCoincide("Santal 33", "Le Labo Another 13")).toBe(false);
  });
});

describe("mapeo de Open Beauty Facts", () => {
  it("construye la búsqueda documentada", () => {
    const u = new URL(obfSearchUrl("dior sauvage"));
    expect(u.origin + u.pathname).toBe("https://world.openbeautyfacts.org/cgi/search.pl");
    expect(u.searchParams.get("search_terms")).toBe("dior sauvage");
    expect(u.searchParams.get("json")).toBe("1");
  });

  it("mapea a candidatas con atribución CC BY-SA y enlace al producto", () => {
    const c = mapObf(obfSauvage, "Dior", "Sauvage");
    expect(c).toHaveLength(3);
    for (const x of c) expect(candidataSchema.safeParse(x).success).toBe(true);
    expect(c[0]).toMatchObject({
      fuente: "openbeautyfacts",
      url: "https://images.openbeautyfacts.org/images/products/334/890/129/2276/front_en.3.full.jpg",
      miniatura:
        "https://images.openbeautyfacts.org/images/products/334/890/129/2276/front_en.3.200.jpg",
      licencia: "CC BY-SA 3.0",
      licencia_url: "https://creativecommons.org/licenses/by-sa/3.0/",
      url_origen: "https://world.openbeautyfacts.org/product/3348901292276",
      ancho: null,
      alto: null,
    });
    expect(c[0]!.texto_atribucion).toBe("Foto: Colaboradores de Open Beauty Facts, CC BY-SA 3.0");
    expect(c[2]).toMatchObject({ ancho: 987, alto: 997 });
    expect(obfFallbackUrl(c[0]!.url)).toMatch(/front_en\.3\.400\.jpg$/);
  });

  it("descarta otra marca, otro nombre y respuestas mal formadas", () => {
    expect(mapObf(obfSauvage, "Chanel", "Sauvage")).toEqual([]);
    expect(mapObf(obfSauvage, "Dior", "Fahrenheit")).toEqual([]);
    expect(mapObf({ foo: 1 }, "Dior", "Sauvage")).toEqual([]);
    const raro = {
      products: [{ ...obfSauvage.products[0], image_front_url: "https://evil.example/x.400.jpg" }],
    };
    expect(mapObf(raro, "Dior", "Sauvage")).toEqual([]);
  });
});

describe("mapeo de Openverse", () => {
  it("pide solo licencias reutilizables y fuentes de la lista blanca", () => {
    const u = new URL(openverseSearchUrl("creed aventus"));
    expect(u.origin + u.pathname).toBe("https://api.openverse.org/v1/images/");
    expect(u.searchParams.get("license")).toBe("cc0,pdm,by,by-sa");
    expect(u.searchParams.get("source")).toBe("wikimedia,flickr");
    expect(u.searchParams.get("mature")).toBe("false");
  });

  it("mapea autor, licencia y página de origen", () => {
    const c = mapOpenverse(ovAventus, "Creed", "Aventus");
    expect(c).toHaveLength(3);
    expect(c[0]).toMatchObject({
      fuente: "openverse",
      url: "https://live.staticflickr.com/4277/35154608906_ac0d1d985d_b.jpg",
      autor: "alan abdulkadir Sae'd",
      licencia: "CC BY 2.0",
      licencia_url: "https://creativecommons.org/licenses/by/2.0/",
      url_origen: "https://www.flickr.com/photos/24326549@N04/35154608906",
      ancho: 1024,
      alto: 823,
      texto_atribucion: "Foto: alan abdulkadir Sae'd, CC BY 2.0, Flickr",
    });
    expect(c[2]).toMatchObject({ licencia: "Dominio público" });
  });

  it("filtra ND, NC, mature, dominios fuera de lista, imágenes pequeñas y ruido", () => {
    const body = {
      results: [
        ov("by-nd", 1),
        ov("by-nc", 2),
        ov("by-nc-sa", 3),
        ov("by-nc-nd", 4),
        ov("by", 5, { mature: true }),
        ov("by", 6, { url: "https://evil.example/a.jpg" }),
        ov("by", 7, { width: 150, height: 150 }),
        ov("by", 8, { title: "TXT at Dior Sauvage campaign event", tags: [] }),
        ov("by-sa", 9),
        ov("cc0", 10),
      ],
    };
    const c = mapOpenverse(body, "Creed", "Aventus");
    expect(c.map((x) => x.licencia)).toEqual(["CC BY-SA 2.0", "CC0 1.0"]);
  });
});

describe("createImageProvider", () => {
  it("OBF primero; si hay resultado no consulta Openverse; máximo 3; cachea", async () => {
    const f = router({ obf: () => json(obfSauvage) });
    const p = createImageProvider({ fetch: f });
    const c = await p.buscar("Dior", "Sauvage");
    expect(c).toHaveLength(3);
    expect(c.every((x) => x.fuente === "openbeautyfacts")).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
    expect(hostOf(f, 0)).toBe("world.openbeautyfacts.org");
    const init = f.mock.calls[0]![1]!;
    expect((init.headers as Record<string, string>)["user-agent"]).toBe(IMAGE_USER_AGENT);
    expect(IMAGE_USER_AGENT).not.toMatch(/@/);

    await p.buscar("DIOR", "sauvage");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("sin resultados en OBF pasa a Openverse", async () => {
    const f = router({ ov: () => json(ovAventus) });
    const p = createImageProvider({ fetch: f });
    const c = await p.buscar("Creed", "Aventus");
    expect(f).toHaveBeenCalledTimes(2);
    expect([hostOf(f, 0), hostOf(f, 1)]).toEqual([
      "world.openbeautyfacts.org",
      "api.openverse.org",
    ]);
    expect(c[0]!.fuente).toBe("openverse");
  });

  it("si OBF falla, pasa a Openverse; si fallan las dos, lanza", async () => {
    const f = router({ obf: () => json({}, 503), ov: () => json(ovAventus) });
    const p = createImageProvider({ fetch: f });
    expect((await p.buscar("Creed", "Aventus"))[0]!.fuente).toBe("openverse");

    const g = router({ obf: () => json({}, 503), ov: () => json({}, 500) });
    await expect(createImageProvider({ fetch: g }).buscar("Creed", "Aventus")).rejects.toThrow();
  });

  it("respeta el límite de OBF (8/min por instancia) y salta a Openverse", async () => {
    let t = 0;
    const f = router({});
    const p = createImageProvider({ fetch: f, now: () => t });
    for (let i = 0; i < 9; i++) await p.buscar("Marca", `Nombre ${i}`);
    const obfCalls = f.mock.calls.filter((c) => String(c[0]).includes("openbeautyfacts"));
    expect(obfCalls).toHaveLength(8);
    t = 61_000;
    await p.buscar("Marca", "Otro");
    expect(f.mock.calls.filter((c) => String(c[0]).includes("openbeautyfacts"))).toHaveLength(9);
  });

  it("buscarPorId usa la caché y, si no está, repite la búsqueda", async () => {
    const f = router({ obf: () => json(obfSauvage) });
    const p = createImageProvider({ fetch: f });
    const [c] = await p.buscar("Dior", "Sauvage");
    expect(await p.buscarPorId("Dior", "Sauvage", c!.id)).toEqual(c);
    expect(f).toHaveBeenCalledTimes(1);

    const q = createImageProvider({ fetch: f });
    expect(await q.buscarPorId("Dior", "Sauvage", c!.id)).toEqual(c);
    expect(await q.buscarPorId("Dior", "Sauvage", "0".repeat(32))).toBeNull();
  });

  it("sin fuentes no hace peticiones", async () => {
    const f = router({});
    expect(await createImageProvider({ fetch: f, fuentes: [] }).buscar("Dior", "Sauvage")).toEqual(
      [],
    );
    expect(f).not.toHaveBeenCalled();
  });
});

describe("IMAGE_PROVIDER", () => {
  it.each([
    [undefined, ["openbeautyfacts", "openverse"]],
    ["", ["openbeautyfacts", "openverse"]],
    ["none", []],
    ["openverse", ["openverse"]],
    ["openverse,obf", ["openbeautyfacts", "openverse"]],
    ["foo", []],
  ])("%s", (raw, esperado) => {
    expect(parseImageProviders(raw)).toEqual(esperado);
  });
});

describe("buildImageUserAgent", () => {
  it("sin contacto devuelve el genérico", () => {
    expect(buildImageUserAgent(undefined)).toBe(IMAGE_USER_AGENT);
    expect(buildImageUserAgent("  ")).toBe(IMAGE_USER_AGENT);
  });
  it("añade el contacto y limpia saltos y paréntesis", () => {
    const ua = buildImageUserAgent("https://ejemplo.org/\r\nx");
    expect(ua).toContain("; https://ejemplo.org/");
    expect(ua).not.toMatch(/[\r\n]/);
    expect(ua.endsWith(")")).toBe(true);
  });
});
