// Proveedor de fotos de frascos (solo servidor): Open Beauty Facts y, si no hay resultado,
// Openverse. Sin claves. Caché TTL en memoria y límites por instancia para respetar los de las
// APIs (OBF: 10 búsquedas/min; Openverse: 100/min y 1.000/día sin registro).
// Nunca se busca mientras se escribe: solo al pulsar «Buscar foto» (ver ImagePicker).
import "server-only";
import { TtlCache } from "@/lib/providers/cache";
import { createRateLimiter, type RateLimiter } from "@/lib/providers/rate-limit";
import { consulta } from "./match";
import { mapObf, obfSearchUrl } from "./obf";
import { mapOpenverse, openverseSearchUrl } from "./openverse";
import { FUENTES_IMAGEN, MAX_CANDIDATAS, type Candidata, type FuenteImagen } from "./schema";

/** User-Agent genérico de la app, sin datos personales. */
export const IMAGE_USER_AGENT = "Esentzia/1.0 (app personal de coleccion de perfumes)";

/** User-Agent con contacto opcional (`IMAGE_PROVIDER_CONTACT`, p. ej. una URL); sin valor por defecto. */
export function buildImageUserAgent(contact: string | undefined): string {
  const c = (contact ?? "")
    .replace(/[\r\n()]/g, " ")
    .trim()
    .slice(0, 200);
  return c ? `${IMAGE_USER_AGENT.slice(0, -1)}; ${c})` : IMAGE_USER_AGENT;
}
export const IMAGE_TIMEOUT_MS = 6_000;
const MAX_BODY_CHARS = 2_000_000;
const TTL_OK_MS = 24 * 60 * 60 * 1000;
const TTL_VACIO_MS = 60 * 60 * 1000;

export class ImageSearchError extends Error {
  constructor(readonly fuente: FuenteImagen) {
    super(`Búsqueda de imágenes no disponible (${fuente})`);
  }
}

/** `IMAGE_PROVIDER`: lista separada por comas (`obf,openverse` por defecto) o `none`. */
export function parseImageProviders(raw: string | undefined): FuenteImagen[] {
  const v = (raw ?? "").trim().toLowerCase();
  if (!v) return [...FUENTES_IMAGEN];
  if (v === "none" || v === "ninguno") return [];
  const alias: Record<string, FuenteImagen> = {
    obf: "openbeautyfacts",
    openbeautyfacts: "openbeautyfacts",
    openverse: "openverse",
  };
  const out: FuenteImagen[] = [];
  for (const p of v.split(",")) {
    const f = alias[p.trim()];
    if (f && !out.includes(f)) out.push(f);
  }
  // El orden es fijo (OBF primero), sea cual sea el de la variable.
  return FUENTES_IMAGEN.filter((f) => out.includes(f));
}

type Options = {
  fuentes?: FuenteImagen[];
  fetch?: typeof fetch;
  now?: () => number;
  /** Contacto opcional para el User-Agent (IMAGE_PROVIDER_CONTACT). */
  contacto?: string;
};

export type ImageProvider = {
  readonly fuentes: readonly FuenteImagen[];
  /** Hasta 3 candidatas: las de OBF y, solo si no hay ninguna, las de Openverse. */
  buscar(marca: string, nombre: string): Promise<Candidata[]>;
  /** Candidata por id (de la caché o repitiendo la búsqueda). null si ya no aparece. */
  buscarPorId(marca: string, nombre: string, id: string): Promise<Candidata | null>;
};

export function createImageProvider(opts: Options = {}): ImageProvider {
  const fuentes = opts.fuentes ?? [...FUENTES_IMAGEN];
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const now = opts.now ?? Date.now;
  const userAgent = buildImageUserAgent(opts.contacto);
  const resultados = new TtlCache<Candidata[]>({ ttlMs: TTL_OK_MS, maxEntries: 300, now });
  const porId = new TtlCache<Candidata>({ ttlMs: TTL_OK_MS, maxEntries: 1000, now });
  const limites: Record<FuenteImagen, RateLimiter[]> = {
    // Un poco por debajo de los límites publicados (son por IP y Vercel comparte IPs).
    openbeautyfacts: [createRateLimiter({ limit: 8, windowMs: 60_000, now })],
    openverse: [
      createRateLimiter({ limit: 60, windowMs: 60_000, now }),
      createRateLimiter({ limit: 800, windowMs: 24 * 60 * 60 * 1000, now }),
    ],
  };

  async function getJson(url: string, fuente: FuenteImagen): Promise<unknown> {
    let res: Response;
    try {
      res = await doFetch(url, {
        method: "GET",
        headers: { accept: "application/json", "user-agent": userAgent },
        signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
        credentials: "omit",
        redirect: "error",
      });
    } catch {
      throw new ImageSearchError(fuente);
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      throw new ImageSearchError(fuente);
    }
    const text = await res.text().catch(() => {
      throw new ImageSearchError(fuente);
    });
    if (text.length > MAX_BODY_CHARS) throw new ImageSearchError(fuente);
    try {
      return JSON.parse(text);
    } catch {
      throw new ImageSearchError(fuente);
    }
  }

  async function buscarEn(fuente: FuenteImagen, marca: string, nombre: string, q: string) {
    const key = `${fuente}\n${q}`;
    const hit = resultados.get(key);
    if (hit) return hit;
    if (!limites[fuente].every((l) => l.take("global"))) throw new ImageSearchError(fuente);
    const body =
      fuente === "openbeautyfacts"
        ? await getJson(obfSearchUrl(q), fuente)
        : await getJson(openverseSearchUrl(q), fuente);
    const lista = (
      fuente === "openbeautyfacts" ? mapObf(body, marca, nombre) : mapOpenverse(body, marca, nombre)
    ).slice(0, MAX_CANDIDATAS);
    resultados.set(key, lista, lista.length > 0 ? TTL_OK_MS : TTL_VACIO_MS);
    for (const c of lista) porId.set(c.id, c);
    return lista;
  }

  async function buscar(marca: string, nombre: string): Promise<Candidata[]> {
    const q = consulta(marca, nombre);
    if (!q || fuentes.length === 0) return [];
    let fallos = 0;
    for (const fuente of fuentes) {
      try {
        const lista = await buscarEn(fuente, marca, nombre, q);
        if (lista.length > 0) return lista;
      } catch {
        fallos++; // pasa a la siguiente fuente
      }
    }
    if (fallos === fuentes.length) throw new ImageSearchError(fuentes[fuentes.length - 1]!);
    return [];
  }

  async function buscarPorId(marca: string, nombre: string, id: string) {
    const hit = porId.get(id);
    if (hit) return hit;
    const lista = await buscar(marca, nombre);
    return lista.find((c) => c.id === id) ?? null;
  }

  return { fuentes, buscar, buscarPorId };
}

let singleton: ImageProvider | null = null;

/** Proveedor configurado por `IMAGE_PROVIDER` (una instancia por proceso, con su caché). */
export function getImageProvider(): ImageProvider {
  singleton ??= createImageProvider({
    fuentes: parseImageProviders(process.env.IMAGE_PROVIDER),
    contacto: process.env.IMAGE_PROVIDER_CONTACT,
  });
  return singleton;
}
