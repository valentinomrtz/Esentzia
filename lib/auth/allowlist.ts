// Funciones puras de la lista de correos autorizados (ALLOWED_EMAILS).
// Sin dependencias de entorno: se prueban en aislamiento y las reutiliza `lib/env.server.ts`.

/** Normaliza un correo para compararlo: sin espacios alrededor y en minúsculas. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Convierte "a@x.com, B@y.com,," en ["a@x.com", "b@y.com"].
 * Ignora entradas vacías y elimina duplicados. No valida el formato (lo hace Zod en env.server).
 */
export function parseAllowedEmails(raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const email = normalizeEmail(part);
    if (email.length > 0 && !out.includes(email)) out.push(email);
  }
  return out;
}

/** true si el correo (normalizado) coincide exactamente con alguno de la lista. */
export function isAllowed(email: string | null | undefined, list: readonly string[]): boolean {
  if (typeof email !== "string") return false;
  const normalized = normalizeEmail(email);
  if (normalized.length === 0) return false;
  return list.some((allowed) => normalizeEmail(allowed) === normalized);
}
