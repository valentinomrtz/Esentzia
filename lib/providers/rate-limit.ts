// Límite de peticiones por usuario, en memoria (ventana deslizante simple).
// Protege a Scento de abusos (bucles en la UI, doble clic...). Es por instancia del servidor:
// no es un límite global, pero basta para una app de un solo usuario.

export type RateLimiterOptions = {
  /** Peticiones permitidas por ventana. */
  limit: number;
  /** Tamaño de la ventana en milisegundos. */
  windowMs: number;
  /** Claves máximas recordadas (evita crecer sin límite). */
  maxKeys?: number;
  now?: () => number;
};

export type RateLimiter = {
  /** true si se permite la petición (y la cuenta); false si se superó el límite. */
  take(key: string): boolean;
  reset(): void;
};

export function createRateLimiter(opts: RateLimiterOptions): RateLimiter {
  const hits = new Map<string, number[]>();
  const now = opts.now ?? Date.now;
  const maxKeys = opts.maxKeys ?? 1000;

  return {
    take(key) {
      const t = now();
      const desde = t - opts.windowMs;
      const lista = (hits.get(key) ?? []).filter((x) => x > desde);
      if (lista.length >= opts.limit) {
        hits.set(key, lista);
        return false;
      }
      lista.push(t);
      hits.delete(key);
      hits.set(key, lista);
      while (hits.size > maxKeys) {
        const oldest = hits.keys().next();
        if (oldest.done) break;
        hits.delete(oldest.value);
      }
      return true;
    },
    reset() {
      hits.clear();
    },
  };
}
