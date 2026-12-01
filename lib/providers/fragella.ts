// Proveedor Fragella API v1 (respaldo explícito; plan gratuito de 20 peticiones/mes). Solo servidor.
// Docs: https://api.fragella.com/docs.html · cabecera `x-api-key`.
// Cuota: solo consumen las respuestas 2xx (también las vacías y las servidas de su caché);
// 4xx/5xx, HEAD y `/usage` NO consumen. Por eso:
// - búsquedas cacheadas 24 h y fichas de cada resultado guardadas para `getById` sin gastar;
// - consultas < 3 caracteres no salen a la red (la API las rechaza);
// - como mucho 1 reintento, solo tras 5xx/red (nunca tras timeout: pudo servirse y contar);
// - 429 → `quota_exhausted` sin reintentar.
import "server-only";
import { LIMITS } from "@/lib/schemas/limits";
import { z } from "@/lib/schemas/zod";
import { TtlCache } from "./cache";
import { ProviderError } from "./errors";
import { fetchJson, normalizeQuery, type FetchJsonOptions } from "./http";
import { mapFragellaItem, mapFragellaSearchItem } from "./map/fragella";
import {
  fragellaItemSchema,
  fragellaSearchResponseSchema,
  fragellaUsageSchema,
} from "./schemas/fragella";
import type {
  FragranceProvider,
  NormalizedFragrance,
  ProviderRequestOptions,
  ProviderSearchOptions,
  ProviderSearchPage,
} from "./types";

export const FRAGELLA_BASE_URL = "https://api.fragella.com/api/v1";
export const FRAGELLA_MIN_QUERY = 3;
/** Máximo que admite `limit` en `/fragrances`. */
export const FRAGELLA_SEARCH_LIMIT = 10;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Cuota del plan: peticiones que quedan en el periodo y límite total. */
export type FragellaQuota = { restantes: number; limite: number };

export type FragellaProvider = FragranceProvider & {
  readonly configured: boolean;
  /**
   * Cuota restante (`GET /usage`, no consume). Cacheada 1 h y descontada localmente con
   * cada respuesta 2xx de búsqueda/detalle. null si la respuesta no trae los números.
   */
  getUsage(opts?: ProviderRequestOptions & { force?: boolean }): Promise<FragellaQuota | null>;
};

export type FragellaProviderOptions = {
  /** Clave de API; sin ella todo lanza `not_configured` sin tocar la red. */
  apiKey: string | undefined;
  baseUrl?: string;
  now?: () => number;
  http?: Partial<Omit<FetchJsonOptions, "provider" | "signal" | "headers">>;
};

/** El detalle puede venir como objeto o como array de uno (doc incoherente): se toleran ambos. */
const detailResponseSchema = z.union([
  fragellaItemSchema,
  z.array(z.unknown()).transform((a, ctx) => {
    const r = fragellaItemSchema.safeParse(a[0]);
    if (!r.success) {
      ctx.addIssue({ code: "custom", message: "Respuesta de detalle vacía" });
      return z.NEVER;
    }
    return r.data;
  }),
]);

export function createFragellaProvider(opts: FragellaProviderOptions): FragellaProvider {
  const base = opts.baseUrl ?? FRAGELLA_BASE_URL;
  const apiKey = opts.apiKey?.trim() || undefined;
  const now = opts.now;
  const searchCache = new TtlCache<ProviderSearchPage>({ ttlMs: DAY_MS, maxEntries: 200, now });
  const fichaCache = new TtlCache<NormalizedFragrance>({ ttlMs: DAY_MS, maxEntries: 500, now });
  const usageCache = new TtlCache<FragellaQuota | null>({ ttlMs: HOUR_MS, maxEntries: 1, now });

  function requireKey(): string {
    if (!apiKey) throw new ProviderError("not_configured", "fragella");
    return apiKey;
  }

  const get = (url: string, key: string, signal?: AbortSignal) =>
    fetchJson(url, {
      maxRetries: 1,
      ...opts.http,
      provider: "fragella",
      signal,
      headers: { "x-api-key": key },
      on429: "quota_exhausted",
      retryOnTimeout: false,
    });

  /** Una respuesta 2xx gastó una petición: descuenta en la cuota cacheada. */
  function noteConsumed() {
    const q = usageCache.get("usage");
    if (q) usageCache.set("usage", { ...q, restantes: Math.max(0, q.restantes - 1) });
  }

  async function search(query: string, o: ProviderSearchOptions = {}): Promise<ProviderSearchPage> {
    const key = requireKey();
    const q = normalizeQuery(query);
    // Sin paginación en Fragella: no hay página siguiente.
    if (q.length < FRAGELLA_MIN_QUERY || o.continuation) return { results: [] };

    return searchCache.getOrLoad(q.toLowerCase(), async () => {
      const url = new URL(`${base}/fragrances`);
      url.searchParams.set("search", q);
      url.searchParams.set("limit", String(FRAGELLA_SEARCH_LIMIT));
      const { status, body } = await get(url.toString(), key, o.signal);
      noteConsumed();
      const parsed = fragellaSearchResponseSchema.safeParse(body);
      if (!parsed.success) {
        throw new ProviderError("invalid_response", "fragella", { status, cause: parsed.error });
      }
      const vistos = new Set<string>();
      const results = parsed.data
        .map(mapFragellaSearchItem)
        .filter((r) => (vistos.has(r.id_externo) ? false : (vistos.add(r.id_externo), true)));
      for (const r of results) if (r.ficha) fichaCache.set(r.id_externo, r.ficha);
      return { results, continuation: null };
    });
  }

  async function getById(
    externalId: string,
    o: ProviderRequestOptions = {},
  ): Promise<NormalizedFragrance> {
    const key = requireKey();
    const id = externalId.trim();
    if (!id || id.length > LIMITS.idExterno) throw new ProviderError("not_found", "fragella");
    // Ficha traída por una búsqueda reciente: no gasta cuota.
    return fichaCache.getOrLoad(id, async () => {
      const { status, body } = await get(
        `${base}/fragrances/${encodeURIComponent(id)}`,
        key,
        o.signal,
      );
      noteConsumed();
      const parsed = detailResponseSchema.safeParse(body);
      if (!parsed.success) {
        throw new ProviderError("invalid_response", "fragella", { status, cause: parsed.error });
      }
      // Se conserva el id pedido (el `_id` de la respuesta puede venir en otro formato).
      return { ...mapFragellaItem(parsed.data), id_externo: id };
    });
  }

  async function getUsage(
    o: ProviderRequestOptions & { force?: boolean } = {},
  ): Promise<FragellaQuota | null> {
    const key = requireKey();
    if (o.force) usageCache.delete("usage");
    return usageCache.getOrLoad("usage", async () => {
      const { body } = await get(`${base}/usage`, key, o.signal);
      const parsed = fragellaUsageSchema.safeParse(body);
      if (!parsed.success) return null;
      const restantes = parsed.data.usage.requests_remaining;
      const hechas = parsed.data.usage.requests_made;
      const limite =
        parsed.data.limit?.total_effective_limit ??
        (restantes !== undefined && hechas !== undefined ? restantes + hechas : undefined);
      if (restantes === undefined || limite === undefined) return null;
      if (!Number.isFinite(restantes) || !Number.isFinite(limite)) return null;
      return { restantes: Math.max(0, Math.floor(restantes)), limite: Math.floor(limite) };
    });
  }

  return { id: "fragella", configured: Boolean(apiKey), search, getById, getUsage };
}
