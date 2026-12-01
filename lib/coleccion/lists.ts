// Sin dependencias (lo usan componentes de cliente; `form-data.ts` arrastra Zod).
/** Separa un texto pegado ("rosa, jazmín; ámbar") en elementos limpios y sin duplicados. */
export function splitList(raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(/[,;\n]/)) {
    const t = part.trim().replace(/\s+/g, " ");
    if (t && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out;
}
