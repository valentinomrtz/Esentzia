// Agrupación de usos por mes y día (lógica pura, sin zonas horarias: las fechas son AAAA-MM-DD).

export type ConFecha = { fecha: string };

export type GrupoDia<T> = { fecha: string; usos: T[] };
export type GrupoMes<T> = { mes: string; dias: GrupoDia<T>[] };

/** Fecha de hoy local como AAAA-MM-DD. */
export function hoyISO(now: Date = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

/** Agrupa (en orden recibido, normalmente fecha descendente) por mes (AAAA-MM) y día. */
export function agruparPorMesYDia<T extends ConFecha>(usos: readonly T[]): GrupoMes<T>[] {
  const meses: GrupoMes<T>[] = [];
  for (const u of usos) {
    const mes = u.fecha.slice(0, 7);
    let gm = meses[meses.length - 1];
    if (!gm || gm.mes !== mes) {
      gm = { mes, dias: [] };
      meses.push(gm);
    }
    let gd = gm.dias[gm.dias.length - 1];
    if (!gd || gd.fecha !== u.fecha) {
      gd = { fecha: u.fecha, usos: [] };
      gm.dias.push(gd);
    }
    gd.usos.push(u);
  }
  return meses;
}

const ucfirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** "2026-03" → "Marzo de 2026". */
export function etiquetaMes(mes: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(mes);
  if (!m) return mes;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return ucfirst(
    new Intl.DateTimeFormat("es", { month: "long", year: "numeric", timeZone: "UTC" }).format(d),
  );
}

/** "2026-03-05" → "Jueves 5". */
export function etiquetaDia(fecha: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!m) return fecha;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return ucfirst(
    new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", timeZone: "UTC" }).format(d),
  );
}
