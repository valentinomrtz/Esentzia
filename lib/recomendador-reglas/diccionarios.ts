// Diccionarios del recomendador por reglas. Fáciles de ampliar: cada entrada es una clave
// canónica con los términos (ya sin tildes y en minúsculas) que la activan. Reglas de escritura:
//  - Se buscan como palabra completa (admite plural "s"/"es").
//  - "*" al final de un término = cualquier terminación ("romantic*" → romántica, romántico…).
//  - Los espacios admiten cualquier cantidad de espacios en el texto.
import type { Estacion } from "@/lib/schemas/enums";

export type Entrada<K extends string> = { clave: K; terminos: readonly string[] };

export const ESTACIONES_DICC: readonly Entrada<Estacion>[] = [
  { clave: "primavera", terminos: ["primavera", "primaveral*", "semana santa"] },
  { clave: "verano", terminos: ["verano", "veraniego*", "estival"] },
  { clave: "otono", terminos: ["otono", "otonal*"] },
  {
    clave: "invierno",
    terminos: ["invierno", "invernal*", "navidad", "nochebuena", "nochevieja", "reyes"],
  },
];

/** Meses → número (1-12). Solo se usan si no hay una estación escrita. */
export const MESES: readonly Entrada<string>[] = [
  { clave: "1", terminos: ["enero"] },
  { clave: "2", terminos: ["febrero"] },
  { clave: "3", terminos: ["marzo"] },
  { clave: "4", terminos: ["abril"] },
  { clave: "5", terminos: ["mayo"] },
  { clave: "6", terminos: ["junio"] },
  { clave: "7", terminos: ["julio"] },
  { clave: "8", terminos: ["agosto"] },
  { clave: "9", terminos: ["septiembre", "setiembre"] },
  { clave: "10", terminos: ["octubre"] },
  { clave: "11", terminos: ["noviembre"] },
  { clave: "12", terminos: ["diciembre"] },
];

export type MomentoClave = "dia" | "noche" | "mixto";
export const MOMENTOS_DICC: readonly Entrada<MomentoClave>[] = [
  {
    clave: "noche",
    terminos: [
      "noche",
      "nocturn*",
      "cena",
      "cenar",
      "cenas",
      "medianoche",
      "madrugada",
      "copas",
      "discoteca",
      "after",
    ],
  },
  {
    clave: "dia",
    terminos: [
      "manana",
      "mediodia",
      "tarde",
      "dia",
      "diurn*",
      "oficina",
      "trabajo",
      "brunch",
      "desayuno",
      "almuerzo",
      "comida",
    ],
  },
  {
    clave: "mixto",
    terminos: ["atardecer", "anochecer", "tarde noche", "tarde-noche", "ocaso", "puesta de sol"],
  },
];

export type OcasionClave =
  "trabajo" | "cita" | "formal" | "informal" | "deporte" | "fiesta" | "viaje" | "diario";
export const OCASIONES_DICC: readonly Entrada<OcasionClave>[] = [
  {
    clave: "trabajo",
    terminos: [
      "trabajo",
      "oficina",
      "reunion",
      "reuniones",
      "entrevista",
      "laboral*",
      "cliente",
      "clientes",
      "profesional*",
    ],
  },
  {
    clave: "cita",
    terminos: [
      "cita",
      "romantic*",
      "pareja",
      "aniversario",
      "san valentin",
      "novia",
      "novio",
      "enamorar*",
      "ligar",
      "conquistar",
    ],
  },
  {
    clave: "formal",
    terminos: [
      "formal*",
      "boda",
      "gala",
      "ceremonia",
      "bautizo",
      "comunion",
      "elegante",
      "etiqueta",
      "evento",
      "graduacion",
      "funeral",
    ],
  },
  {
    clave: "informal",
    terminos: [
      "informal*",
      "terraza",
      "paseo",
      "pasear",
      "casual",
      "amigos",
      "playa",
      "cafe",
      "brunch",
      "relajad*",
      "tranquil*",
      "fin de semana",
      "barbacoa",
      "excursion",
      "montana",
      "casa",
    ],
  },
  {
    clave: "deporte",
    terminos: [
      "deporte",
      "gimnasio",
      "gym",
      "correr",
      "running",
      "entrenar",
      "entrenamiento",
      "padel",
      "futbol",
      "yoga",
      "bici",
      "ciclismo",
    ],
  },
  {
    clave: "fiesta",
    terminos: [
      "fiesta",
      "discoteca",
      "club",
      "copas",
      "concierto",
      "cumpleanos",
      "festival",
      "salir de noche",
      "bailar",
      "despedida",
    ],
  },
  {
    clave: "viaje",
    terminos: ["viaje", "viajar", "vacaciones", "aeropuerto", "escapada", "avion", "turismo"],
  },
  {
    clave: "diario",
    terminos: [
      "diario",
      "cada dia",
      "dia a dia",
      "rutina",
      "habitual",
      "normal",
      "uso diario",
      "cualquier dia",
    ],
  },
];

export type TemperaturaClave = "calor" | "templado" | "fresco" | "frio";
export const TEMPERATURAS_DICC: readonly Entrada<TemperaturaClave>[] = [
  {
    clave: "calor",
    terminos: [
      "calor",
      "calur*",
      "sofoc*",
      "bochorno",
      "tropical",
      "canicula",
      "ola de calor",
      "hace calor",
    ],
  },
  {
    clave: "templado",
    terminos: ["templad*", "agradable", "suave de temperatura", "temperatura agradable"],
  },
  { clave: "fresco", terminos: ["fresc*", "fresquito", "fresquita", "ventos*", "brisa"] },
  {
    clave: "frio",
    terminos: [
      "frio",
      "frios",
      "fria",
      "helad*",
      "nieve",
      "nevar",
      "bajo cero",
      "gelid*",
      "invernal*",
    ],
  },
];

export const LLUVIA_TERMINOS = [
  "lluvi*",
  "llover",
  "lloviz*",
  "paraguas",
  "mojado",
  "mojada",
  "tormenta",
];
export const HUMEDAD_TERMINOS = ["humed*", "humid*", "bochorno", "bochornos*", "pegajos*"];

export type IntensidadClave = "discreto" | "notable" | "intenso";
export const INTENSIDAD_DICC: readonly Entrada<IntensidadClave>[] = [
  {
    clave: "discreto",
    terminos: [
      "discret*",
      "suave",
      "suaves",
      "sutil",
      "sutiles",
      "ligero",
      "ligera",
      "cercano a la piel",
      "poco intenso",
      "no muy fuerte",
      "limpio",
      "limpia",
      "sin que se note",
      "que no se note",
      "de puntillas",
      "delicad*",
    ],
  },
  {
    clave: "notable",
    terminos: [
      "que se note",
      "se note",
      "llamativ*",
      "con presencia",
      "dejar huella",
      "dejar estela",
      "estela",
      "proyect*",
      "destacar",
      "destaque",
    ],
  },
  {
    clave: "intenso",
    terminos: [
      "intens*",
      "potente",
      "potentes",
      "fuerte",
      "fuertes",
      "contundente",
      "a tope",
      "arrasar",
    ],
  },
];
