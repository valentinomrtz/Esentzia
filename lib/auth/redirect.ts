// Validación del parámetro `next` para evitar redirecciones abiertas (open redirect).

const MAX_NEXT_LENGTH = 512;
const PLACEHOLDER_ORIGIN = "http://esentzia.invalid";

/**
 * Devuelve `raw` solo si es una ruta interna relativa segura; si no, `fallback`.
 * - Debe empezar por "/" y no por "//" ni "/\" (URL protocol-relative).
 * - Sin barras invertidas ni caracteres de control.
 * - No vuelve a /login ni a /auth/** (evita bucles).
 */
export function safeNextPath(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string") return fallback;
  if (raw.length === 0 || raw.length > MAX_NEXT_LENGTH) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw)) return fallback;

  let url: URL;
  try {
    url = new URL(raw, PLACEHOLDER_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== PLACEHOLDER_ORIGIN) return fallback;

  const path = url.pathname;
  if (path === "/login" || path.startsWith("/login/")) return fallback;
  if (path === "/auth" || path.startsWith("/auth/")) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}
