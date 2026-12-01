// Selección de proveedores y esquemas de entrada de las Server Actions. Solo servidor.
// Principal: Scento (gratis) salvo FRAGRANCE_PROVIDER=fragella. Respaldo: Fragella, solo si
// hay FRAGELLA_API_KEY y no es ya el principal; nunca se llama automáticamente.
import "server-only";
import { getProviderEnv, type ProviderEnv } from "@/lib/env.server";
import { LIMITS } from "@/lib/schemas/limits";
import { z } from "@/lib/schemas/zod";
import { ProviderError } from "./errors";
import { createFragellaProvider, FRAGELLA_MIN_QUERY, type FragellaProvider } from "./fragella";
import type { FragellaQuota } from "./fragella";
import { normalizeQuery } from "./http";
import { scento } from "./scento";
import type { FragranceProvider, FuenteProveedor } from "./types";

export type { FragellaQuota } from "./fragella";
export { ProviderError, isProviderError, providerErrorMessage } from "./errors";
export type { ProviderErrorCode } from "./errors";

/** Proveedor sin implementar: todo lanza `not_configured`. */
const unimplemented = (id: FuenteProveedor): FragranceProvider => ({
  id,
  search: async () => {
    throw new ProviderError("not_configured", id);
  },
  getById: async () => {
    throw new ProviderError("not_configured", id);
  },
});

type Registry = {
  primary: FragranceProvider;
  fallback: FragranceProvider | null;
  fragella: FragellaProvider;
  byFuente: Record<FuenteProveedor, FragranceProvider>;
};

/** Pura: construye el registro a partir del entorno (testeable sin red ni process.env). */
export function buildRegistry(
  env: ProviderEnv,
  deps: { scento: FragranceProvider; fragella: FragellaProvider },
): Registry {
  const primary = env.fragranceProvider === "fragella" ? deps.fragella : deps.scento;
  const fallback = deps.fragella.configured && primary.id !== "fragella" ? deps.fragella : null;
  return {
    primary,
    fallback,
    fragella: deps.fragella,
    byFuente: {
      scento: deps.scento,
      fragella: deps.fragella,
      perfume_picks: unimplemented("perfume_picks"),
    },
  };
}

let registry: Registry | undefined;

function getRegistry(): Registry {
  if (!registry) {
    const env = getProviderEnv();
    registry = buildRegistry(env, {
      scento,
      fragella: createFragellaProvider({ apiKey: env.fragellaApiKey }),
    });
  }
  return registry;
}

/** Proveedor principal (Scento por defecto). */
export function getPrimaryProvider(): FragranceProvider {
  return getRegistry().primary;
}

/** Fragella si hay clave y no es el principal; si no, null. */
export function getFallbackProvider(): FragranceProvider | null {
  return getRegistry().fallback;
}

/** Proveedor de una fuente. Si no está configurado, sus métodos lanzan `not_configured`. */
export function getProvider(fuente: FuenteProveedor): FragranceProvider {
  return getRegistry().byFuente[fuente];
}

/**
 * Cuota de Fragella `{restantes, limite}` o null (sin clave o sin datos). `GET /usage` no
 * consume cuota según su documentación, pero se cachea 1 h igualmente (y se descuenta en
 * local con cada petición 2xx). Nunca lanza.
 */
export async function getFragellaQuota(opts?: {
  signal?: AbortSignal;
}): Promise<FragellaQuota | null> {
  const f = getRegistry().fragella;
  if (!f.configured) return null;
  try {
    return await f.getUsage(opts);
  } catch {
    return null;
  }
}

// --- Esquemas de entrada de las Server Actions (app/(app)/coleccion/provider-actions.ts) -----
// El texto del usuario se normaliza y se acota antes de salir hacia el proveedor.

const MAX_RAW_QUERY = 500;

const querySchema = z
  .string({ error: "Escribe qué perfume buscas" })
  .max(MAX_RAW_QUERY, "La búsqueda es demasiado larga")
  .transform(normalizeQuery)
  .pipe(z.string().min(1, "Escribe qué perfume buscas"));

export const searchInputSchema = z.object({
  query: querySchema,
  continuation: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export const fallbackSearchInputSchema = z.object({
  query: querySchema.pipe(
    z
      .string()
      .min(FRAGELLA_MIN_QUERY, `Escribe al menos ${FRAGELLA_MIN_QUERY} caracteres para buscar`),
  ),
});

/** Solo proveedores implementados. */
export const fuenteProveedorInputSchema = z.enum(["scento", "fragella"], {
  error: "Proveedor no válido",
});

export const providerRefInputSchema = z.object({
  fuente: fuenteProveedorInputSchema,
  idExterno: z
    .string({ error: "Falta el identificador del perfume" })
    .trim()
    .min(1, "Falta el identificador del perfume")
    .max(LIMITS.idExterno, "Identificador demasiado largo"),
});

export type SearchInput = z.input<typeof searchInputSchema>;
export type FallbackSearchInput = z.input<typeof fallbackSearchInputSchema>;
export type ProviderRefInput = z.input<typeof providerRefInputSchema>;
