// Open Beauty Facts: construcción de la petición y mapeo de la respuesta (módulo puro).
// API: búsqueda de texto completo `/cgi/search.pl` (la v2 no admite texto libre).
// Docs: https://openfoodfacts.github.io/openfoodfacts-server/api/ (límite: 10 búsquedas/min).
// Imágenes CC BY-SA 3.0: hay que atribuir a Open Beauty Facts con enlace a la ficha del producto.
import { z } from "@/lib/schemas/zod";
import { MIN_IMAGE_SIDE } from "@/lib/images/limits";
import { isAllowedImageUrl } from "./allowlist";
import { candidataId, marcaCoincide, nombreCoincide, recortar } from "./match";
import { candidataSchema, MAX_ATRIBUCION, type Candidata } from "./schema";

export const OBF_BASE_URL = "https://world.openbeautyfacts.org";
export const OBF_LICENCIA = "CC BY-SA 3.0";
export const OBF_LICENCIA_URL = "https://creativecommons.org/licenses/by-sa/3.0/";
export const OBF_AUTOR = "Colaboradores de Open Beauty Facts";
const PAGE_SIZE = 10;

export function obfSearchUrl(q: string): string {
  const u = new URL("/cgi/search.pl", OBF_BASE_URL);
  u.searchParams.set("search_terms", q);
  u.searchParams.set("search_simple", "1");
  u.searchParams.set("action", "process");
  u.searchParams.set("json", "1");
  u.searchParams.set("page_size", String(PAGE_SIZE));
  u.searchParams.set("fields", "code,product_name,brands,image_front_url,images");
  return u.toString();
}

const sizeSchema = z.object({ w: z.number().int().positive(), h: z.number().int().positive() });
const imageEntrySchema = z.object({ sizes: z.object({ full: sizeSchema.optional() }).optional() });

const productSchema = z.object({
  code: z.string().regex(/^\d{4,24}$/),
  product_name: z.string().max(500).optional(),
  brands: z.string().max(500).optional(),
  image_front_url: z.string().max(500).optional(),
  images: z.record(z.string(), z.unknown()).optional(),
});

export const obfSearchSchema = z.object({ products: z.array(z.unknown()).max(100) });

/** front_<idioma>.<rev>.400.jpg → partes para derivar el tamaño completo y la miniatura. */
const FRONT_RE =
  /^https:\/\/images\.openbeautyfacts\.org\/images\/products\/[\d/]+\/(front_[a-z]{2,3})\.\d+\.400\.jpg$/;

/** URL de la imagen frontal en otro tamaño (`full`, `400`, `200`). */
export function obfImageSize(url400: string, size: "full" | "400" | "200"): string {
  return url400.replace(/\.400\.jpg$/, `.${size}.jpg`);
}

/** Si `url` es la versión completa de OBF, devuelve la de 400 px (respaldo si pesa demasiado). */
export function obfFallbackUrl(url: string): string | null {
  return /^https:\/\/images\.openbeautyfacts\.org\/.+\.full\.jpg$/.test(url)
    ? url.replace(/\.full\.jpg$/, ".400.jpg")
    : null;
}

/** Respuesta cruda de la búsqueda → candidatas relevantes (marca y nombre), validadas. */
export function mapObf(body: unknown, marca: string, nombre: string): Candidata[] {
  const parsed = obfSearchSchema.safeParse(body);
  if (!parsed.success) return [];
  const out: Candidata[] = [];
  const vistas = new Set<string>();
  for (const raw of parsed.data.products) {
    const p = productSchema.safeParse(raw);
    if (!p.success) continue;
    const { code, product_name = "", brands = "", image_front_url, images } = p.data;
    const m = image_front_url?.match(FRONT_RE);
    if (!m) continue;
    if (!marcaCoincide(marca, brands.split(","))) continue;
    if (!nombreCoincide(nombre, product_name)) continue;

    const full = imageEntrySchema.safeParse(images?.[m[1]!]).data?.sizes?.full;
    if (full && Math.min(full.w, full.h) < MIN_IMAGE_SIDE) continue;

    const url = obfImageSize(image_front_url!, "full");
    if (vistas.has(url) || !isAllowedImageUrl(url)) continue;
    vistas.add(url);

    const c = candidataSchema.safeParse({
      id: candidataId("openbeautyfacts", url),
      fuente: "openbeautyfacts",
      url,
      miniatura: obfImageSize(image_front_url!, "200"),
      ancho: full?.w ?? null,
      alto: full?.h ?? null,
      licencia: OBF_LICENCIA,
      licencia_url: OBF_LICENCIA_URL,
      autor: OBF_AUTOR,
      url_origen: `${OBF_BASE_URL}/product/${code}`,
      texto_atribucion: recortar(`Foto: ${OBF_AUTOR}, ${OBF_LICENCIA}`, MAX_ATRIBUCION),
    });
    if (c.success) out.push(c.data);
  }
  return out;
}
