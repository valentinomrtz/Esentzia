// Borra en el navegador las cachés del service worker con datos privados (HTML autenticado y
// miniaturas de las fotos). Se llama antes de cerrar sesión y al montar /login. Ver public/sw.js.

/** Prefijos de las cachés privadas de public/sw.js (cualquier versión). */
export const PRIVATE_CACHE_PREFIXES = ["esentzia-pages-", "esentzia-thumbs-"] as const;

export const isPrivateCacheName = (name: string): boolean =>
  PRIVATE_CACHE_PREFIXES.some((p) => name.startsWith(p));

/** Nunca lanza: sin Cache Storage (contexto no seguro, navegador antiguo) no hace nada. */
export async function clearPrivateCaches(): Promise<void> {
  try {
    if (typeof caches === "undefined") return;
    const names = await caches.keys();
    await Promise.all(names.filter(isPrivateCacheName).map((n) => caches.delete(n)));
  } catch {
    // Sin acceso a Cache Storage: no bloquea el cierre de sesión.
  }
}
