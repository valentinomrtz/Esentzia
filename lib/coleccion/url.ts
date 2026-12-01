/** Hostname de una URL externa, o null si no es una URL válida (nunca lanza). */
export function safeHostname(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname || null;
  } catch {
    return null;
  }
}
