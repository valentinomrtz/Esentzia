// Utilidades puras de fecha (sin dependencias de servidor).
export const TIME_ZONE_MADRID = "Europe/Madrid";

/** Fecha de hoy (AAAA-MM-DD) en Europe/Madrid, independiente de la zona del servidor. */
export function hoyMadrid(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE_MADRID,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
