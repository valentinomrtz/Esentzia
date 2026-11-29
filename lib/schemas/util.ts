/** true si el objeto tiene al menos un campo definido (para esquemas de update). */
export const noVacio = (obj: Record<string, unknown>): boolean =>
  Object.values(obj).some((v) => v !== undefined);

/** Elimina duplicados conservando el orden. */
export const unique = <T>(arr: readonly T[]): T[] => Array.from(new Set(arr));
