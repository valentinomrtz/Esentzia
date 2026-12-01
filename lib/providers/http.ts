// Cliente HTTP común de los proveedores (solo servidor): timeout, reintentos prudentes y
// traducción de fallos a `ProviderError`. Nunca registra ni devuelve cabeceras (la clave de
// Fragella viaja en `x-api-key`) ni cuerpos crudos.
import "server-only";
import { ProviderError, type ProviderErrorCode } from "./errors";
import type { FuenteProveedor } from "./types";

/** User-Agent genérico: identifica la app, sin datos del usuario. */
export const USER_AGENT = "Esentzia/1.0 (app personal)";
export const DEFAULT_TIMEOUT_MS = 8_000;
/** Presupuesto total (todos los intentos y esperas) para no colgar una Server Action. */
export const DEFAULT_TOTAL_TIMEOUT_MS = 20_000;
export const DEFAULT_MAX_RETRIES = 2;
/** Retry-After máximo que se espera dentro de la misma petición. */
export const MAX_RETRY_AFTER_S = 3;
/** Tamaño máximo de respuesta aceptado (las de Scento/Fragella pesan unos pocos KB). */
export const MAX_BODY_CHARS = 2_000_000;
/** Longitud máxima de una consulta de búsqueda tras normalizar. */
export const MAX_QUERY_LENGTH = 100;

const BACKOFF_BASE_MS = 300;

export type FetchJsonOptions = {
  provider: FuenteProveedor;
  /** Cabeceras extra (p. ej. `x-api-key`). */
  headers?: Record<string, string>;
  /** Signal del llamador; se combina con el timeout. */
  signal?: AbortSignal;
  /** Timeout por intento. */
  timeoutMs?: number;
  /** Presupuesto total para todos los intentos. */
  totalTimeoutMs?: number;
  /** Reintentos máximos (además del primer intento). */
  maxRetries?: number;
  /** Código para HTTP 429: `rate_limited` (Scento) o `quota_exhausted` (Fragella). */
  on429?: Extract<ProviderErrorCode, "rate_limited" | "quota_exhausted">;
  /**
   * false para no reintentar tras un timeout: la petición pudo llegar a servirse (2xx) y,
   * en Fragella, consumir cuota aunque no veamos la respuesta. Por defecto true.
   */
  retryOnTimeout?: boolean;
  /** Estados 4xx que el llamador interpreta él mismo: se devuelven en vez de lanzar. */
  passthroughStatus?: readonly number[];
  /** Inyectables para tests. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  random?: () => number;
};

export type JsonResponse = {
  status: number;
  /** JSON ya parseado (sin validar: el llamador lo pasa por Zod). null si no era JSON. */
  body: unknown;
};

/** trim, colapsa espacios (incluidos los raros de Unicode) y corta a 100 caracteres. */
export function normalizeQuery(q: string): string {
  return q
    .normalize("NFC")
    .replace(/[\s ​-‍﻿]+/g, " ")
    .trim()
    .slice(0, MAX_QUERY_LENGTH)
    .trim();
}

/** Cabecera Retry-After (segundos o fecha HTTP) → segundos ≥ 0, o undefined. */
export function parseRetryAfter(
  value: string | null,
  now: number = Date.now(),
): number | undefined {
  if (!value) return undefined;
  const v = value.trim();
  if (/^\d+$/.test(v)) return Number(v);
  const t = Date.parse(v);
  if (Number.isNaN(t)) return undefined;
  return Math.max(0, Math.ceil((t - now) / 1000));
}

const defaultSleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });

function statusToCode(status: number): ProviderErrorCode {
  if (status === 404 || status === 410) return "not_found";
  if (status === 401 || status === 403) return "not_configured";
  if (status === 402) return "quota_exhausted";
  if (status === 408) return "timeout";
  if (status >= 500) return "unavailable";
  return "invalid_response";
}

/**
 * GET que devuelve JSON. Lanza `ProviderError`:
 * - timeout (por intento o total) → `timeout`; red caída → `unavailable`; 5xx → `unavailable`.
 * - 429 → `on429`; si Retry-After ≤ 3 s y quedan intentos, espera y reintenta (solo `rate_limited`).
 * - 404 → `not_found`; 401/403 → `not_configured`; 402 → `quota_exhausted`; resto → `invalid_response`.
 * - 2xx que no es JSON → `invalid_response`.
 * Reintenta solo errores `retryable` (timeout/unavailable) con backoff exponencial + jitter.
 * Si el llamador aborta, lanza `timeout` sin reintentar.
 */
export async function fetchJson(url: string, opts: FetchJsonOptions): Promise<JsonResponse> {
  const {
    provider,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    totalTimeoutMs = DEFAULT_TOTAL_TIMEOUT_MS,
    maxRetries = DEFAULT_MAX_RETRIES,
    on429 = "rate_limited",
    passthroughStatus = [],
    retryOnTimeout = true,
    sleep = defaultSleep,
    random = Math.random,
  } = opts;
  const external = opts.signal;
  const deadline = Date.now() + totalTimeoutMs;

  for (let attempt = 0; ; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new ProviderError("timeout", provider);
    const canRetry = attempt < maxRetries;
    let waitMs: number | undefined;

    try {
      return await attemptOnce(url, opts, Math.min(timeoutMs, remaining), on429, passthroughStatus);
    } catch (e) {
      const err =
        e instanceof ProviderError ? e : new ProviderError("unavailable", provider, { cause: e });
      if (external?.aborted || !canRetry) throw err;
      if (err.code === "rate_limited" && err.retryAfter !== undefined) {
        if (err.retryAfter > MAX_RETRY_AFTER_S) throw err;
        waitMs = err.retryAfter * 1000;
      } else if (err.retryable && (retryOnTimeout || err.code !== "timeout")) {
        waitMs = BACKOFF_BASE_MS * 2 ** attempt + Math.floor(random() * BACKOFF_BASE_MS);
      } else {
        throw err;
      }
      if (Date.now() + waitMs >= deadline) throw err;
    }

    try {
      await sleep(waitMs, external);
    } catch (e) {
      throw new ProviderError("timeout", provider, { cause: e });
    }
  }
}

async function attemptOnce(
  url: string,
  opts: FetchJsonOptions,
  timeoutMs: number,
  on429: ProviderErrorCode,
  passthroughStatus: readonly number[],
): Promise<JsonResponse> {
  const { provider } = opts;
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = opts.signal ? AbortSignal.any([timeout, opts.signal]) : timeout;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: { accept: "application/json", "user-agent": USER_AGENT, ...opts.headers },
      signal,
      // Sin cookies ni credenciales del navegador: es una llamada servidor → API pública.
      credentials: "omit",
      redirect: "follow",
    });
  } catch (e) {
    if (timeout.aborted || opts.signal?.aborted) {
      throw new ProviderError("timeout", provider, { cause: e });
    }
    throw new ProviderError("unavailable", provider, { cause: e });
  }

  const status = res.status;

  if (status === 429) {
    await discard(res);
    const retryAfter = parseRetryAfter(res.headers.get("retry-after"));
    throw new ProviderError(on429, provider, { status, retryAfter });
  }

  const ok = status >= 200 && status < 300;
  if (!ok && !passthroughStatus.includes(status)) {
    await discard(res);
    throw new ProviderError(statusToCode(status), provider, { status });
  }

  let text: string;
  try {
    text = await res.text();
  } catch (e) {
    if (timeout.aborted || opts.signal?.aborted) {
      throw new ProviderError("timeout", provider, { status, cause: e });
    }
    throw new ProviderError("unavailable", provider, { status, cause: e });
  }
  if (text.length > MAX_BODY_CHARS) {
    throw new ProviderError("invalid_response", provider, { status });
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch (e) {
    if (ok) throw new ProviderError("invalid_response", provider, { status, cause: e });
    body = null;
  }
  return { status, body };
}

/** Libera el cuerpo de una respuesta que no se va a leer (evita fugas de sockets). */
async function discard(res: Response): Promise<void> {
  try {
    await res.body?.cancel();
  } catch {
    // Ignorado.
  }
}
