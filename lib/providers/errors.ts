// Errores de la capa de proveedores. Los clientes HTTP (P2) lanzan `ProviderError`;
// la UI muestra `providerErrorMessage(code)` (español). Nunca incluye claves ni cabeceras.
import type { FuenteProveedor } from "./types";

export const PROVIDER_ERROR_CODES = [
  "timeout",
  "rate_limited",
  "quota_exhausted",
  "not_found",
  "unavailable",
  "invalid_response",
  "not_configured",
] as const;

export type ProviderErrorCode = (typeof PROVIDER_ERROR_CODES)[number];

const MENSAJES: Record<ProviderErrorCode, string> = {
  timeout: "El proveedor de datos tardó demasiado en responder. Inténtalo de nuevo.",
  rate_limited: "Demasiadas búsquedas seguidas. Espera unos segundos y vuelve a intentarlo.",
  quota_exhausted: "Se agotó la cuota del proveedor de datos este mes. Prueba con el alta manual.",
  not_found: "No encontramos ese perfume en el proveedor.",
  unavailable: "El proveedor de datos no está disponible ahora mismo. Inténtalo más tarde.",
  invalid_response: "El proveedor devolvió datos que no entendemos. Prueba con el alta manual.",
  not_configured: "Este proveedor de datos no está configurado.",
};

/** true para errores en los que tiene sentido reintentar (con prudencia) o pasar al respaldo. */
export const RETRYABLE: ReadonlySet<ProviderErrorCode> = new Set(["timeout", "unavailable"]);

export function providerErrorMessage(code: ProviderErrorCode): string {
  return MENSAJES[code];
}

export class ProviderError extends Error {
  readonly code: ProviderErrorCode;
  readonly provider: FuenteProveedor;
  /** Estado HTTP de la respuesta, si lo hubo. */
  readonly status?: number;
  /** Segundos sugeridos antes de reintentar (cabecera Retry-After), si los hubo. */
  readonly retryAfter?: number;

  constructor(
    code: ProviderErrorCode,
    provider: FuenteProveedor,
    opts: { message?: string; status?: number; retryAfter?: number; cause?: unknown } = {},
  ) {
    super(opts.message ?? providerErrorMessage(code), { cause: opts.cause });
    this.name = "ProviderError";
    this.code = code;
    this.provider = provider;
    this.status = opts.status;
    this.retryAfter = opts.retryAfter;
  }

  get retryable(): boolean {
    return RETRYABLE.has(this.code);
  }
}

export function isProviderError(e: unknown): e is ProviderError {
  return e instanceof ProviderError;
}
