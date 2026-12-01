"use server";
// Server Actions de búsqueda y alta desde proveedores (Scento principal, Fragella respaldo).
// Cada acción: sesión + allowlist → límite de peticiones → validación Zod → proveedor.
// Al cliente solo le llegan códigos y mensajes en español (nunca errores crudos ni claves).

import { SESSION_EXPIRED_MESSAGE } from "@/lib/auth/errors";
import { getAllowedUser } from "@/lib/auth/session";
import { upsertFragranceFromProvider, type DbErrorCode } from "@/lib/db";
import {
  fallbackSearchInputSchema,
  getFallbackProvider,
  getFragellaQuota,
  getPrimaryProvider,
  getProvider,
  isProviderError,
  providerErrorMessage,
  providerRefInputSchema,
  searchInputSchema,
  type FragellaQuota,
  type ProviderErrorCode,
} from "@/lib/providers";
import { createRateLimiter } from "@/lib/providers/rate-limit";
import type {
  FuenteProveedor,
  NormalizedFragrance,
  ProviderSearchPage,
  SugerenciasEtiquetas,
} from "@/lib/providers/types";
import { z } from "@/lib/schemas/zod";

export type ProviderActionErrorCode = ProviderErrorCode | DbErrorCode;

export type ProviderActionError = {
  ok: false;
  code: ProviderActionErrorCode;
  /** Mensaje en español listo para mostrar. */
  message: string;
};

export type SearchFragrancesResult =
  | {
      ok: true;
      page: ProviderSearchPage;
      fuente: FuenteProveedor;
      /** Hay respaldo configurado: la UI puede ofrecer "Buscar también en Fragella". */
      fallbackDisponible: boolean;
      /** Cuota del respaldo si está disponible (null si no se pudo leer). */
      cuotaFallback?: FragellaQuota | null;
    }
  | ProviderActionError;

export type SearchFallbackResult =
  | { ok: true; page: ProviderSearchPage; fuente: FuenteProveedor; cuota: FragellaQuota | null }
  | ProviderActionError;

export type ProviderDetailResult = { ok: true; ficha: NormalizedFragrance } | ProviderActionError;

export type SaveProviderFragranceResult =
  | {
      ok: true;
      fragranceId: string;
      /** false si ya estaba en el catálogo del usuario (mismo proveedor + id). */
      creada: boolean;
      /** Estaciones/momentos sugeridos para precargar el formulario de la colección. */
      sugerencias: SugerenciasEtiquetas;
    }
  | ProviderActionError;

// 30 búsquedas/min por usuario (Scento pide ritmo razonable); detalle y guardado aparte.
const searchLimiter = createRateLimiter({ limit: 30, windowMs: 60_000 });
const detailLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

function fail(code: ProviderActionErrorCode, message?: string): ProviderActionError {
  return {
    ok: false,
    code,
    message:
      message ??
      (code === "unauthorized"
        ? SESSION_EXPIRED_MESSAGE
        : code === "invalid_input" || code === "conflict" || code === "db_error"
          ? "No se pudo completar la operación. Inténtalo de nuevo."
          : providerErrorMessage(code)),
  };
}

function invalid(error: z.ZodError): ProviderActionError {
  return fail("invalid_input", error.issues[0]?.message ?? "Revisa los datos de la búsqueda.");
}

function fromError(e: unknown, accion: string): ProviderActionError {
  if (isProviderError(e)) {
    if (!e.retryable && e.code !== "not_found") {
      console.warn(`[providers] ${accion}`, {
        provider: e.provider,
        code: e.code,
        status: e.status,
      });
    }
    return fail(e.code);
  }
  // Solo el tipo: nunca el mensaje (podría contener URLs con parámetros o datos internos).
  console.error(`[providers] ${accion} error inesperado`, {
    name: e instanceof Error ? e.name : typeof e,
  });
  return fail("unavailable");
}

async function guard(limiter: ReturnType<typeof createRateLimiter>) {
  const user = await getAllowedUser();
  if (!user) return fail("unauthorized");
  if (!limiter.take(user.id)) return fail("rate_limited");
  return null;
}

/** Busca en el proveedor principal. No llama al respaldo (lo decide el usuario). */
export async function searchFragrances(input: {
  query: string;
  continuation?: string;
}): Promise<SearchFragrancesResult> {
  const denied = await guard(searchLimiter);
  if (denied) return denied;
  const parsed = searchInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  try {
    const primary = getPrimaryProvider();
    const fallbackDisponible = getFallbackProvider() !== null;
    const [page, cuotaFallback] = await Promise.all([
      primary.search(parsed.data.query, { continuation: parsed.data.continuation }),
      fallbackDisponible ? getFragellaQuota() : Promise.resolve(undefined),
    ]);
    return {
      ok: true,
      page,
      fuente: primary.id,
      fallbackDisponible,
      ...(fallbackDisponible ? { cuotaFallback: cuotaFallback ?? null } : {}),
    };
  } catch (e) {
    return fromError(e, "searchFragrances");
  }
}

/** Busca en el respaldo (Fragella) a petición explícita del usuario. Gasta cuota si no está en caché. */
export async function searchFallback(input: { query: string }): Promise<SearchFallbackResult> {
  const denied = await guard(searchLimiter);
  if (denied) return denied;
  const parsed = fallbackSearchInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  try {
    const fallback = getFallbackProvider();
    if (!fallback) return fail("not_configured");
    const page = await fallback.search(parsed.data.query);
    return { ok: true, page, fuente: fallback.id, cuota: await getFragellaQuota() };
  } catch (e) {
    return fromError(e, "searchFallback");
  }
}

/** Ficha normalizada de un resultado (Fragella la sirve de la caché de búsqueda si puede). */
export async function getProviderDetail(input: {
  fuente: FuenteProveedor;
  idExterno: string;
}): Promise<ProviderDetailResult> {
  const denied = await guard(detailLimiter);
  if (denied) return denied;
  const parsed = providerRefInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  try {
    const ficha = await getProvider(parsed.data.fuente).getById(parsed.data.idExterno);
    return { ok: true, ficha };
  } catch (e) {
    return fromError(e, "getProviderDetail");
  }
}

/**
 * Guarda en el catálogo del usuario la ficha del proveedor. La ficha se obtiene en el
 * servidor a partir de (fuente, idExterno): nunca se confía en datos enviados por el cliente.
 * Si ya existía, devuelve la existente (`creada: false`).
 */
export async function saveProviderFragrance(input: {
  fuente: FuenteProveedor;
  idExterno: string;
}): Promise<SaveProviderFragranceResult> {
  const denied = await guard(detailLimiter);
  if (denied) return denied;
  const parsed = providerRefInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  let ficha: NormalizedFragrance;
  try {
    ficha = await getProvider(parsed.data.fuente).getById(parsed.data.idExterno);
  } catch (e) {
    return fromError(e, "saveProviderFragrance");
  }

  const res = await upsertFragranceFromProvider(ficha);
  if (!res.ok) return fail(res.code, res.message);
  return {
    ok: true,
    fragranceId: res.data.fragrance.id,
    creada: res.data.creada,
    sugerencias: ficha.sugerencias,
  };
}
