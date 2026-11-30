// Normalización y edición de etiquetas (lógica pura).
import { OCASIONES_SUGERIDAS } from "@/lib/schemas/constants";
import { LIMITS } from "@/lib/schemas/limits";

/** Normaliza una ocasión libre (minúsculas, sin espacios dobles). `null` si queda vacía o es larga. */
export function normalizeOcasion(raw: string): string | null {
  // Mismas reglas que `etiquetaOcasionSchema` (NFC, trim, minúsculas, espacios dobles, 1..len),
  // sin Zod para no llevarlo al bundle del cliente.
  const t = raw.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
  return t.length >= 1 && t.length <= LIMITS.etiquetasOcasion.len ? t : null;
}

/** Quita/añade `value` de la lista conservando el orden y sin duplicados. */
export function toggleItem<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}

/** Añade una ocasión libre (normalizada). Devuelve la lista o un motivo de rechazo. */
export function addOcasion(
  list: readonly string[],
  raw: string,
): { ok: true; list: string[] } | { ok: false; reason: "vacia" | "limite" } {
  const norm = normalizeOcasion(raw);
  if (!norm) return { ok: false, reason: "vacia" };
  if (list.includes(norm)) return { ok: true, list: [...list] };
  if (list.length >= LIMITS.etiquetasOcasion.items) return { ok: false, reason: "limite" };
  return { ok: true, list: [...list, norm] };
}

/** Sugeridas primero (orden fijo) y después las libres que ya tenga el perfume. */
export function ocasionesVisibles(selected: readonly string[]): string[] {
  const sugeridas: readonly string[] = OCASIONES_SUGERIDAS;
  return [...sugeridas, ...selected.filter((o) => !sugeridas.includes(o))];
}
