// Caché en memoria del proceso del servidor (Map con TTL y tamaño máximo).
// Es "best effort": en Vercel cada instancia tiene la suya y se pierde al reciclarse.
// Sirve para no repetir peticiones idénticas a Scento y, sobre todo, para no gastar cuota
// de Fragella. Sin dependencias: un Map conserva el orden de inserción, lo que basta para
// un LRU sencillo (al leer se reinserta la entrada; al llenarse se expulsa la más antigua).

export type TtlCacheOptions = {
  /** Vida de cada entrada en milisegundos. */
  ttlMs: number;
  /** Número máximo de entradas; al superarlo se expulsa la usada hace más tiempo. */
  maxEntries: number;
  /** Reloj inyectable para tests. */
  now?: () => number;
};

type Entry<V> = { value: V; expires: number };

export class TtlCache<V> {
  private readonly map = new Map<string, Entry<V>>();
  private readonly inflight = new Map<string, Promise<V>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;

  constructor(opts: TtlCacheOptions) {
    this.ttlMs = opts.ttlMs;
    this.maxEntries = Math.max(1, opts.maxEntries);
    this.now = opts.now ?? Date.now;
  }

  get size(): number {
    return this.map.size;
  }

  get(key: string): V | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (e.expires <= this.now()) {
      this.map.delete(key);
      return undefined;
    }
    // LRU: la entrada leída pasa al final.
    this.map.delete(key);
    this.map.set(key, e);
    return e.value;
  }

  set(key: string, value: V, ttlMs: number = this.ttlMs): void {
    this.map.delete(key);
    this.map.set(key, { value, expires: this.now() + ttlMs });
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next();
      if (oldest.done) break;
      this.map.delete(oldest.value);
    }
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
    this.inflight.clear();
  }

  /**
   * Devuelve el valor cacheado o lo carga con `loader` y lo guarda. Las llamadas
   * concurrentes con la misma clave comparten la misma petición. Los errores no se cachean.
   */
  async getOrLoad(key: string, loader: () => Promise<V>): Promise<V> {
    const hit = this.get(key);
    if (hit !== undefined) return hit;
    const pending = this.inflight.get(key);
    if (pending) return pending;
    const p = loader()
      .then((v) => {
        this.set(key, v);
        return v;
      })
      .finally(() => {
        this.inflight.delete(key);
      });
    this.inflight.set(key, p);
    return p;
  }
}
