// Resolución del origin público de la app para construir `emailRedirectTo`.
// Pura: recibe las cabeceras, así se puede probar sin Next.

type HeaderGetter = { get(name: string): string | null };

function toOrigin(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Orden: cabecera `origin` → `x-forwarded-host` (+ `x-forwarded-proto`) → `host` →
 * `fallback` (NEXT_PUBLIC_SITE_URL). Devuelve null si nada es válido.
 * Nota: Supabase solo redirige a URLs de su lista "Redirect URLs", así que un host
 * manipulado no produce un open redirect.
 */
export function resolveOrigin(headers: HeaderGetter, fallback?: string | null): string | null {
  const fromOrigin = toOrigin(headers.get("origin"));
  if (fromOrigin) return fromOrigin;

  const host = (headers.get("x-forwarded-host") ?? headers.get("host"))?.split(",")[0]?.trim();
  if (host) {
    const rawProto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const proto =
      rawProto === "http" || rawProto === "https"
        ? rawProto
        : /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
          ? "http"
          : "https";
    const fromHost = toOrigin(`${proto}://${host}`);
    if (fromHost) return fromHost;
  }

  return toOrigin(fallback);
}
