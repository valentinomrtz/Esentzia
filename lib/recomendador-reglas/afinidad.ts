// Tabla de afinidad familia olfativa ↔ contexto. Para cada familia, las señales del contexto con
// las que va bien (+1) o mal (-1); lo que no aparece es neutro. Fácil de ajustar a mano.
import { familiaFromText, type FamiliaSlug } from "@/lib/providers/families";

export type ClaveContexto =
  | "primavera"
  | "verano"
  | "otono"
  | "invierno"
  | "calor"
  | "templado"
  | "fresco"
  | "frio"
  | "lluvia"
  | "humedo"
  | "dia"
  | "noche"
  | "trabajo"
  | "cita"
  | "formal"
  | "informal"
  | "deporte"
  | "fiesta"
  | "viaje"
  | "diario";

type Afinidad = { bueno: readonly ClaveContexto[]; malo: readonly ClaveContexto[] };

export const AFINIDAD_FAMILIA: Record<FamiliaSlug, Afinidad> = {
  citricos: {
    bueno: [
      "verano",
      "primavera",
      "calor",
      "humedo",
      "dia",
      "deporte",
      "trabajo",
      "informal",
      "diario",
      "viaje",
    ],
    malo: ["invierno", "frio", "noche", "formal"],
  },
  frutales: {
    bueno: ["verano", "primavera", "calor", "dia", "informal", "fiesta", "diario"],
    malo: ["invierno", "frio", "formal"],
  },
  "verdes-aromaticos": {
    bueno: [
      "primavera",
      "verano",
      "calor",
      "templado",
      "dia",
      "trabajo",
      "deporte",
      "informal",
      "diario",
      "viaje",
      "lluvia",
    ],
    malo: ["invierno", "frio", "noche"],
  },
  florales: {
    bueno: ["primavera", "verano", "templado", "dia", "cita", "formal", "informal"],
    malo: ["deporte", "invierno"],
  },
  "florales-blancos": {
    bueno: ["primavera", "verano", "calor", "noche", "cita", "fiesta", "formal"],
    malo: ["deporte", "trabajo", "fresco"],
  },
  atalcados: {
    bueno: [
      "primavera",
      "otono",
      "templado",
      "dia",
      "trabajo",
      "formal",
      "cita",
      "diario",
      "lluvia",
    ],
    malo: ["deporte", "calor", "humedo"],
  },
  especiados: {
    bueno: ["otono", "invierno", "fresco", "frio", "noche", "cita", "fiesta", "formal", "lluvia"],
    malo: ["verano", "calor", "humedo", "deporte"],
  },
  amaderados: {
    bueno: [
      "otono",
      "invierno",
      "fresco",
      "templado",
      "frio",
      "trabajo",
      "formal",
      "diario",
      "cita",
      "lluvia",
    ],
    malo: ["calor", "deporte"],
  },
  "cuero-ahumados": {
    bueno: ["otono", "invierno", "frio", "fresco", "noche", "fiesta", "cita", "formal", "lluvia"],
    malo: ["verano", "calor", "humedo", "deporte", "dia"],
  },
  "ambar-orientales": {
    bueno: ["otono", "invierno", "frio", "fresco", "noche", "cita", "formal", "fiesta", "lluvia"],
    malo: ["verano", "calor", "humedo", "deporte", "trabajo", "dia"],
  },
  gourmand: {
    bueno: ["otono", "invierno", "frio", "fresco", "noche", "cita", "informal", "fiesta", "lluvia"],
    malo: ["verano", "calor", "humedo", "deporte", "trabajo", "formal"],
  },
  almizclados: {
    bueno: [
      "primavera",
      "otono",
      "templado",
      "dia",
      "trabajo",
      "diario",
      "cita",
      "viaje",
      "formal",
      "lluvia",
    ],
    malo: ["fiesta"],
  },
  "acuaticos-minerales": {
    bueno: [
      "verano",
      "primavera",
      "calor",
      "humedo",
      "dia",
      "deporte",
      "trabajo",
      "informal",
      "diario",
      "viaje",
    ],
    malo: ["invierno", "frio", "noche"],
  },
  oud: {
    bueno: ["otono", "invierno", "frio", "fresco", "noche", "formal", "fiesta", "cita", "lluvia"],
    malo: ["verano", "calor", "humedo", "deporte", "trabajo", "dia", "diario"],
  },
};

/** Familia del perfume: por su slug/etiqueta o, si es texto libre, por algún acorde. */
export function familiaDe(
  familia: string | null | undefined,
  acordes: readonly string[] | null | undefined,
): FamiliaSlug | null {
  const directa = familiaFromText(familia);
  if (directa) return directa;
  for (const a of acordes ?? []) {
    const f = familiaFromText(a);
    if (f) return f;
  }
  return null;
}
