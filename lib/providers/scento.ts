// Proveedor Scento Perfume API v1 (gratis, sin clave). Solo servidor.
// Docs: https://www.scento.com/api/perfume/v1 (OpenAPI en tests/fixtures/scento/openapi.json).
// Responde con `Cache-Control: public, max-age=3600` y pide "cachear respuestas y mantener
// un ritmo razonable": caché en memoria de 1 h para búsquedas y fichas.
// No se usa `next: { revalidate }`: con Cache Components (next.config `cacheComponents`) la
// caché de `fetch` es el modelo antiguo y estas llamadas salen de Server Actions, que no
// cachean; la caché en memoria es suficiente y predecible.
import "server-only";
import { z } from "@/lib/schemas/zod";
import { LIMITS } from "@/lib/schemas/limits";
import { TtlCache } from "./cache";
import { ProviderError } from "./errors";
import { fetchJson, normalizeQuery, type FetchJsonOptions } from "./http";
import { mapScentoDetail, mapScentoSearchMatch, slugFromScentoPage } from "./map/scento";
import {
  scentoDetailResponseSchema,
  scentoErrorSchema,
  scentoSearchResponseSchema,
} from "./schemas/scento";
import type {
  FragranceProvider,
  NormalizedFragrance,
  ProviderRequestOptions,
  ProviderSearchOptions,
  ProviderSearchPage,
  ProviderSearchResult,
} from "./types";

export const SCENTO_BASE_URL = "https://www.scento.com/api/perfume/v1";
const HOUR_MS = 60 * 60 * 1000;
const MAX_CONTINUATION = 1000;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Ficha pedida con un slug que Scento no conoce: 200 con `detail.found === false`. */
const notFoundSchema = z.object({ detail: z.object({ found: z.literal(false) }) });

export type ScentoProviderOptions = {
  baseUrl?: string;
  cacheTtlMs?: number;
  cacheMaxEntries?: number;
  now?: () => number;
  /** Ajustes de `fetchJson` (tests: `sleep`, `random`, `timeoutMs`). */
  http?: Partial<Omit<FetchJsonOptions, "provider" | "signal">>;
};

export function createScentoProvider(opts: ScentoProviderOptions = {}): FragranceProvider {
  const base = opts.baseUrl ?? SCENTO_BASE_URL;
  const cacheOpts = {
    ttlMs: opts.cacheTtlMs ?? HOUR_MS,
    maxEntries: opts.cacheMaxEntries ?? 200,
    now: opts.now,
  };
  const searchCache = new TtlCache<ProviderSearchPage>(cacheOpts);
  const detailCache = new TtlCache<NormalizedFragrance>(cacheOpts);

  const get = (url: string, signal?: AbortSignal) =>
    fetchJson(url, { ...opts.http, provider: "scento", signal, passthroughStatus: [400] });

  async function search(query: string, o: ProviderSearchOptions = {}): Promise<ProviderSearchPage> {
    const q = normalizeQuery(query);
    const cont = o.continuation?.trim() || undefined;
    if (!q || (cont && cont.length > MAX_CONTINUATION)) return { results: [] };

    const key = `${q.toLowerCase()}\u0000${cont ?? ""}`;
    return searchCache.getOrLoad(key, async () => {
      const url = new URL(`${base}/perfumes`);
      url.searchParams.set("q", q);
      if (cont) url.searchParams.set("continuation", cont);
      const { status, body } = await get(url.toString(), o.signal);

      if (status === 400) {
        // "The input could not be used" (p. ej. q vacía o continuation caducada): sin resultados.
        if (scentoErrorSchema.safeParse(body).success) return { results: [] };
        throw new ProviderError("invalid_response", "scento", { status });
      }

      const parsed = scentoSearchResponseSchema.safeParse(body);
      if (!parsed.success) {
        throw new ProviderError("invalid_response", "scento", { status, cause: parsed.error });
      }
      const vistos = new Set<string>();
      const results: ProviderSearchResult[] = [];
      for (const m of parsed.data.detail.matches) {
        const r = m ? mapScentoSearchMatch(m) : null;
        if (r && !vistos.has(r.id_externo)) {
          vistos.add(r.id_externo);
          results.push(r);
        }
      }
      const page: ProviderSearchPage = {
        results,
        continuation: parsed.data.continuation ?? null,
      };
      if (typeof parsed.data.detail.total === "number") page.total = parsed.data.detail.total;
      return page;
    });
  }

  async function getById(
    externalId: string,
    o: ProviderRequestOptions = {},
  ): Promise<NormalizedFragrance> {
    const slug = externalId.trim().toLowerCase();
    if (!SLUG_RE.test(slug) || slug.length > LIMITS.idExterno) {
      throw new ProviderError("not_found", "scento");
    }
    return detailCache.getOrLoad(slug, async () => {
      const { status, body } = await get(`${base}/perfumes/${encodeURIComponent(slug)}`, o.signal);
      if (status === 400 || notFoundSchema.safeParse(body).success) {
        throw new ProviderError("not_found", "scento", { status });
      }
      const parsed = scentoDetailResponseSchema.safeParse(body);
      if (!parsed.success) {
        throw new ProviderError("invalid_response", "scento", { status, cause: parsed.error });
      }
      // Scento resuelve nombres aproximados ("sauvage" → sauvage-dior): se guarda el slug
      // canónico de `scento_page` para que el mismo perfume no se duplique en la caché.
      const canonical = slugFromScentoPage(parsed.data.scento_page?.url) ?? slug;
      try {
        return mapScentoDetail(parsed.data, canonical);
      } catch (e) {
        throw new ProviderError("invalid_response", "scento", { status, cause: e });
      }
    });
  }

  return { id: "scento", search, getById };
}

/** Instancia compartida (una caché por proceso del servidor). */
export const scento: FragranceProvider = createScentoProvider();
