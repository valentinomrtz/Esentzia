// Openverse: construcción de la petición y mapeo de la respuesta (módulo puro).
// API: `GET /v1/images/` · Docs: https://api.openverse.org/v1/ (sin registro: 100/min, 1.000/día).
// Solo licencias que permiten recortar y guardar: CC0, PDM, CC BY y CC BY-SA. Nada ND ni NC
// (se pide así a la API y se vuelve a comprobar aquí por si acaso).
import { z } from "@/lib/schemas/zod";
import { MIN_IMAGE_SIDE } from "@/lib/images/limits";
import { isAllowedImageUrl } from "./allowlist";
import { candidataId, marcaCoincide, nombreCoincide, recortar } from "./match";
import { candidataSchema, MAX_ATRIBUCION, type Candidata } from "./schema";

export const OPENVERSE_BASE_URL = "https://api.openverse.org";
export const LICENCIAS_PERMITIDAS = ["cc0", "pdm", "by", "by-sa"] as const;
type LicenciaPermitida = (typeof LICENCIAS_PERMITIDAS)[number];
/** Fuentes cuyas imágenes se sirven desde dominios de la lista blanca. */
export const OPENVERSE_SOURCES = ["wikimedia", "flickr"] as const;
const PAGE_SIZE = 10;

export function openverseSearchUrl(q: string): string {
  const u = new URL("/v1/images/", OPENVERSE_BASE_URL);
  u.searchParams.set("q", q);
  u.searchParams.set("license", LICENCIAS_PERMITIDAS.join(","));
  u.searchParams.set("source", OPENVERSE_SOURCES.join(","));
  u.searchParams.set("mature", "false");
  u.searchParams.set("page_size", String(PAGE_SIZE));
  return u.toString();
}

const resultSchema = z.object({
  id: z.string().max(100),
  title: z.string().max(1000).nullish(),
  foreign_landing_url: z.string().max(1000).nullish(),
  url: z.string().max(1000),
  creator: z.string().max(500).nullish(),
  license: z.string().max(40),
  license_version: z.string().max(20).nullish(),
  license_url: z.string().max(500).nullish(),
  provider: z.string().max(100).nullish(),
  mature: z.boolean().nullish(),
  width: z.number().int().nullish(),
  height: z.number().int().nullish(),
  thumbnail: z.string().max(1000).nullish(),
  tags: z
    .array(z.object({ name: z.string().max(200) }))
    .max(200)
    .nullish(),
});

export const openverseSearchSchema = z.object({ results: z.array(z.unknown()).max(100) });

const esPermitida = (l: string): l is LicenciaPermitida =>
  (LICENCIAS_PERMITIDAS as readonly string[]).includes(l);

/** Nombre corto y URL de la licencia. */
export function licenciaInfo(
  license: LicenciaPermitida,
  version: string | null | undefined,
): { nombre: string; url: string } {
  const v = version && /^\d(\.\d)?$/.test(version) ? version : null;
  switch (license) {
    case "cc0":
      return { nombre: "CC0 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/" };
    case "pdm":
      return {
        nombre: "Dominio público",
        url: "https://creativecommons.org/publicdomain/mark/1.0/",
      };
    case "by":
      return {
        nombre: v ? `CC BY ${v}` : "CC BY",
        url: `https://creativecommons.org/licenses/by/${v ?? "4.0"}/`,
      };
    case "by-sa":
      return {
        nombre: v ? `CC BY-SA ${v}` : "CC BY-SA",
        url: `https://creativecommons.org/licenses/by-sa/${v ?? "4.0"}/`,
      };
  }
}

function fuenteNombre(provider: string | null | undefined): string {
  if (provider === "wikimedia") return "Wikimedia Commons";
  if (provider === "flickr") return "Flickr";
  return "Openverse";
}

const httpsOrNull = (s: string | null | undefined) =>
  s && /^https:\/\/[^\s]+$/.test(s) ? s : null;

/** Respuesta cruda → candidatas con licencia reutilizable y relevantes (marca y nombre). */
export function mapOpenverse(body: unknown, marca: string, nombre: string): Candidata[] {
  const parsed = openverseSearchSchema.safeParse(body);
  if (!parsed.success) return [];
  const out: Candidata[] = [];
  for (const raw of parsed.data.results) {
    const r = resultSchema.safeParse(raw);
    if (!r.success) continue;
    const it = r.data;
    const license = it.license.toLowerCase();
    if (!esPermitida(license)) continue; // descarta ND, NC y cualquier otra
    if (it.mature) continue;
    if (!isAllowedImageUrl(it.url)) continue;
    if (it.width && it.height && Math.min(it.width, it.height) < MIN_IMAGE_SIDE) continue;

    const texto = [it.title ?? "", ...(it.tags ?? []).map((t) => t.name)].join(" ");
    // Openverse trae ruido (p. ej. fotos de eventos de la campaña): marca y nombre en título o etiquetas.
    if (!marcaCoincide(marca, [texto]) || !nombreCoincide(nombre, texto)) continue;

    const origen = httpsOrNull(it.foreign_landing_url);
    if (!origen) continue;
    const lic = licenciaInfo(license, it.license_version);
    const licUrl = httpsOrNull(it.license_url) ?? lic.url;
    const autor = recortar(it.creator?.trim() || "Autor desconocido", 120);
    const fuente = fuenteNombre(it.provider);

    const c = candidataSchema.safeParse({
      id: candidataId("openverse", it.url),
      fuente: "openverse",
      url: it.url,
      miniatura: httpsOrNull(it.thumbnail) ?? it.url,
      ancho: it.width && it.width > 0 ? it.width : null,
      alto: it.height && it.height > 0 ? it.height : null,
      licencia: lic.nombre,
      licencia_url: licUrl,
      autor,
      url_origen: origen,
      texto_atribucion: recortar(`Foto: ${autor}, ${lic.nombre}, ${fuente}`, MAX_ATRIBUCION),
    });
    if (c.success) out.push(c.data);
  }
  return out;
}
