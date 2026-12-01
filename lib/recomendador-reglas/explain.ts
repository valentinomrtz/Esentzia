// Redacta en español las justificaciones de la recomendación por reglas. Módulo puro y
// determinista: las plantillas varían según un "seed" (perfume + situación), no al azar.
import { familiaLabel, normalizeKey } from "@/lib/providers/families";
import type { ClaveContexto } from "./afinidad";
import type { Senales } from "./parse";
import { NIVEL_BAJO, type Puntuado } from "./score";

export const AVISO_REGLAS = "Recomendación por reglas, sin IA.";

// --- Utilidades -------------------------------------------------------------------------

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Elige una variante de forma determinista según `seed` y `salt`. */
function variante<T>(opciones: readonly T[], seed: string, salt: string): T {
  return opciones[hash(`${seed}|${salt}`) % opciones.length]!;
}

const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","));
const unir = (partes: readonly string[]) =>
  partes.length <= 1 ? (partes[0] ?? "") : `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`;
const mayus = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
const recortar = (s: string, max: number) =>
  s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;

// --- Notas ------------------------------------------------------------------------------

const NOTAS_CALIDAS = [
  "vainilla",
  "ambar",
  "canela",
  "haba tonka",
  "tonka",
  "incienso",
  "oud",
  "cuero",
  "benjui",
  "pachuli",
  "clavo",
  "cardamomo",
  "azafran",
  "tabaco",
  "cacao",
  "caramelo",
  "miel",
  "resina",
  "mirra",
  "sandalo",
  "cedro",
  "vetiver",
  "labdano",
  "ron",
  "pimienta",
];
const NOTAS_FRESCAS = [
  "bergamota",
  "limon",
  "naranja",
  "mandarina",
  "pomelo",
  "lima",
  "neroli",
  "menta",
  "lavanda",
  "romero",
  "albahaca",
  "te verde",
  "te",
  "jengibre",
  "manzana",
  "pepino",
  "marina",
  "sal",
  "hierba",
  "hojas verdes",
  "petitgrain",
  "cidra",
  "yuzu",
  "mineral",
  "ozonico",
  "salvia",
];

function esDe(lista: readonly string[], nota: string): boolean {
  const k = normalizeKey(nota);
  return lista.some((n) => k === n || k.includes(n));
}

/** 2-3 notas/acordes del perfume, priorizando las que encajan con el clima/momento. */
export function notasDestacadas(p: Puntuado, s: Senales): string[] {
  const f = p.item.fragrance;
  const todas = [
    ...(f.notas_salida ?? []),
    ...(f.notas_corazon ?? []),
    ...(f.notas_fondo ?? []),
    ...(f.acordes ?? []),
  ]
    .map((n) => n.trim())
    .filter(Boolean);
  const unicas = [...new Map(todas.map((n) => [normalizeKey(n), n])).values()];
  const pideCalido = pideCalidez(s);
  const pideFresco = pideFrescura(s);
  const afines = unicas.filter((n) =>
    pideCalido ? esDe(NOTAS_CALIDAS, n) : pideFresco ? esDe(NOTAS_FRESCAS, n) : false,
  );
  const resto = unicas.filter((n) => !afines.includes(n));
  return [...afines, ...resto].slice(0, 3).map((n) => n.toLowerCase());
}

function pideCalidez(s: Senales): boolean {
  return (
    s.temperatura === "frio" ||
    s.temperatura === "fresco" ||
    (s.temperatura == null && (s.estacion === "otono" || s.estacion === "invierno")) ||
    s.momento === "noche"
  );
}
function pideFrescura(s: Senales): boolean {
  return (
    s.temperatura === "calor" ||
    (s.temperatura == null && (s.estacion === "verano" || s.estacion === "primavera")) ||
    s.momento === "dia"
  );
}

// --- Descripción de la situación -------------------------------------------------------

const ESTACION_TXT = {
  primavera: "primavera",
  verano: "verano",
  otono: "otoño",
  invierno: "invierno",
} as const;
const OCASION_TXT = {
  trabajo: "trabajo",
  cita: "cita",
  formal: "plan formal",
  informal: "plan informal",
  deporte: "deporte",
  fiesta: "fiesta",
  viaje: "viaje",
  diario: "uso diario",
} as const;
const TEMP_TXT = {
  calor: "calor",
  templado: "temperatura agradable",
  fresco: "fresco",
  frio: "frío",
} as const;
const INTENSIDAD_TXT = {
  discreto: "algo discreto",
  notable: "que se note",
  intenso: "algo intenso",
} as const;

/** "plan formal, noche, otoño, fresco": lo que se ha entendido de la situación. */
export function describirSenales(s: Senales): string {
  const partes: string[] = [];
  for (const o of s.ocasiones) partes.push(OCASION_TXT[o]);
  if (s.momento)
    partes.push(
      s.momento === "mixto" ? "tarde-noche" : s.momento === "dia" ? "de día" : "de noche",
    );
  partes.push(
    s.estacionExplicita ? ESTACION_TXT[s.estacion] : `${ESTACION_TXT[s.estacion]} (por la fecha)`,
  );
  if (s.temperatura) partes.push(TEMP_TXT[s.temperatura]);
  if (s.lluvia) partes.push("lluvia");
  if (s.humedo) partes.push("humedad");
  if (s.intensidad) partes.push(INTENSIDAD_TXT[s.intensidad]);
  return unir([...new Set(partes)]);
}

const FRASE_CLAVE: Record<ClaveContexto, string> = {
  primavera: "luce en primavera",
  verano: "es de los que mejor van en verano",
  otono: "es muy de otoño",
  invierno: "se agradece en invierno",
  calor: "aguanta bien el calor",
  templado: "va de maravilla con temperaturas suaves",
  fresco: "se siente a gusto con el fresco",
  frio: "se defiende muy bien con el frío",
  lluvia: "queda bien en días de lluvia",
  humedo: "no se empalaga con la humedad",
  dia: "funciona muy bien de día",
  noche: "tiene un punto nocturno que viene bien",
  trabajo: "es de los que no molestan en el trabajo",
  cita: "tiene ese aire que suma en una cita",
  formal: "da el toque elegante que pide un plan formal",
  informal: "queda natural en un plan informal",
  deporte: "es ligero para moverse",
  fiesta: "aguanta bien una noche de fiesta",
  viaje: "es cómodo para viajar",
  diario: "es muy llevadero para el día a día",
};

// --- Justificaciones --------------------------------------------------------------------

export function justificacionNotas(p: Puntuado, s: Senales, seed: string): string {
  const fam = familiaLabel(p.item.fragrance.familia_olfativa);
  const notas = notasDestacadas(p, s);
  const claves = p.detalle.afinidadBuena.slice(0, 2).map((c) => FRASE_CLAVE[c]);
  const motivo =
    claves.length > 0
      ? unir(claves)
      : pideCalidez(s) && !pideFrescura(s)
        ? "aporta el cuerpo y la calidez que pide la situación"
        : pideFrescura(s) && !pideCalidez(s)
          ? "da la frescura que pide la situación"
          : "encaja sin estridencias con lo que describes";

  const intro = variante(
    [
      (f: string, n: string) => `${f || "Perfil propio"}${n ? ` con ${n}` : ""}.`,
      (f: string, n: string) =>
        `${f ? `Familia ${f.toLowerCase()}` : "Perfil propio"}${n ? ` con ${n}` : ""}.`,
      (f: string, n: string) =>
        `${n ? `Lleva ${n}` : "Su perfil es sobrio"}${f ? `, de familia ${f.toLowerCase()}` : ""}.`,
    ],
    seed,
    "notas",
  )(fam ?? "", unir(notas));
  const prefijo = variante(["", "Además, ", "En conjunto, "], seed, "pref");
  const base = `${intro} ${prefijo ? prefijo + motivo : mayus(motivo)}.`;

  const contra =
    p.detalle.afinidadMala.length > 0 && p.puntuacion < 70
      ? ` Eso sí, ${FRASE_CLAVE_NEGATIVA[p.detalle.afinidadMala[0]!]}.`
      : "";
  return recortar(base + contra, 690);
}

const FRASE_CLAVE_NEGATIVA: Record<ClaveContexto, string> = {
  primavera: "no es lo más primaveral de tu colección",
  verano: "no es lo más veraniego de tu colección",
  otono: "no es lo más otoñal de tu colección",
  invierno: "no es lo más invernal de tu colección",
  calor: "con calor puede resultar pesado",
  templado: "con temperaturas suaves puede quedar apagado",
  fresco: "con fresco se queda corto",
  frio: "con frío se queda corto",
  lluvia: "con lluvia no es su mejor momento",
  humedo: "con humedad puede resultar denso",
  dia: "de día puede resultar algo intenso",
  noche: "de noche no es lo que más brilla",
  trabajo: "para el trabajo puede resultar demasiado",
  cita: "para una cita no es lo más indicado",
  formal: "para algo formal es algo informal",
  informal: "para algo informal es algo serio",
  deporte: "para el deporte puede pesar",
  fiesta: "para una fiesta puede quedarse corto",
  viaje: "para viajar no es lo más cómodo",
  diario: "para el día a día puede ser demasiado",
};

export function justificacionPersonal(p: Puntuado, s: Senales, seed: string): string {
  const { item, detalle } = p;
  const partes: string[] = [];

  const etiquetas: string[] = [];
  if (detalle.coincide.ocasiones.length > 0)
    etiquetas.push(`la ocasión («${detalle.coincide.ocasiones[0]}»)`);
  if (detalle.coincide.estacion) etiquetas.push(`la estación (${ESTACION_TXT[s.estacion]})`);
  if (detalle.coincide.momento) etiquetas.push("el momento del día");
  let inicio = "";
  if (etiquetas.length > 0) {
    inicio = `${variante(
      [
        `Lo tienes etiquetado para ${unir(etiquetas)}`,
        `Tus etiquetas lo sitúan en ${unir(etiquetas)}`,
      ],
      seed,
      "etq",
    )}. `;
  }

  const v = item.valoracion_personal;
  if (v != null) {
    partes.push(
      variante(
        [`le pones un ${v} de 5`, `lo valoras con un ${v} sobre 5`, `tu nota para él es un ${v}`],
        seed,
        "val",
      ),
    );
  }

  if (detalle.usosSimilares.n > 0 && detalle.usosSimilares.media != null) {
    const n = detalle.usosSimilares.n;
    partes.push(
      `en ${n === 1 ? "un plan parecido" : `${n} planes parecidos`} el día te salió de media un ${num(detalle.usosSimilares.media)} de 5`,
    );
  }

  if (detalle.intensidad === "bien" && s.intensidad === "discreto")
    partes.push("proyecta con la discreción que buscas");
  else if (
    detalle.intensidad === "bien" &&
    (s.intensidad === "notable" || s.intensidad === "intenso")
  )
    partes.push("tiene la presencia que pides");
  else if (detalle.intensidad === "mal" && s.intensidad === "discreto")
    partes.push("ojo, proyecta más de lo que querrías");
  else if (detalle.intensidad === "mal" && s.intensidad)
    partes.push("quizá proyecte menos de lo que buscas");

  partes.push(
    detalle.usosTotal === 0
      ? "todavía no lo has registrado en tus usos"
      : `lo has llevado ${detalle.usosTotal === 1 ? "una vez" : `${detalle.usosTotal} veces`}`,
  );

  const texto = partes.map((x, i) => (i === 0 ? mayus(x) : x)).join(", ");
  return recortar(`${inicio}${inicio ? mayus(texto) : texto}.`, 690);
}

export function advertencia(p: Puntuado): string | null {
  const avisos: string[] = [];
  const nivel = p.item.nivel_restante;
  if (nivel <= 0) avisos.push("Parece que ya no te queda nada en el frasco.");
  else if (nivel <= NIVEL_BAJO)
    avisos.push(`Te queda poco (${nivel} %): gástalo en una ocasión que lo merezca.`);
  const d = p.detalle.diasDesdeUltimo;
  if (d != null && d <= 2) {
    avisos.push(
      d === 0 ? "Lo has usado hoy." : d === 1 ? "Lo usaste ayer." : "Lo usaste hace dos días.",
    );
  }
  return avisos.length > 0 ? recortar(avisos.join(" "), 290) : null;
}

/** Motivo breve para la frase de la elección final, según lo que más ha pesado. */
function motivoPrincipal(p: Puntuado): string {
  const mejor = [...p.razones]
    .filter((r) => r.maximo > 0 && r.puntos > 0)
    .sort((a, b) => b.puntos / b.maximo - a.puntos / a.maximo || b.maximo - a.maximo)[0];
  switch (mejor?.clave) {
    case "estacion":
      return "es de los que mejor van con la estación";
    case "momento":
      return "va con el momento del día";
    case "ocasion":
      return "lo tienes pensado justo para algo así";
    case "familia":
      return "su perfil olfativo encaja con lo que describes";
    case "intensidad":
      return "proyecta como pide la ocasión";
    case "valoracion":
      return "es de tus favoritos";
    case "historial":
      return "te ha funcionado en planes parecidos";
    default:
      return "es el que mejor encaja en conjunto";
  }
}

export function fraseEleccion(p: Puntuado, seed: string): string {
  const nombre = `${p.item.fragrance.marca} ${p.item.fragrance.nombre}`;
  const motivo = motivoPrincipal(p);
  return recortar(
    variante(
      [
        `Yo me quedaría con ${nombre}: ${motivo}.`,
        `${nombre} es mi elección para hoy, porque ${motivo}.`,
        `Ponte ${nombre}: ${motivo}.`,
      ],
      seed,
      "frase",
    ),
    390,
  );
}

export function comentarioGeneral(args: {
  s: Senales;
  sinEncaje: boolean;
  totalItems: number;
  seed: string;
  aviso?: string;
}): string {
  const { s, sinEncaje, totalItems, seed, aviso } = args;
  const entendido = describirSenales(s);
  const cuerpo = sinEncaje
    ? totalItems < 2
      ? `Con ${totalItems === 1 ? "un solo perfume activo" : "tu colección vacía"} no hay mucho que comparar, así que no puedo decirte que haya un buen encaje. Añade más perfumes y afino mejor.`
      : variante(
          [
            `Siendo honesto, nada de lo que tienes encaja bien con esto (he entendido: ${entendido}). Te dejo lo más cercano.`,
            `Ninguno de tus perfumes brilla para esta situación (he entendido: ${entendido}); estos son los que menos desentonan.`,
          ],
          seed,
          "sin",
        )
    : variante(
        [
          `He entendido: ${entendido}. Te propongo lo que mejor encaja de tu colección.`,
          `Con lo que cuentas (${entendido}), estas son mis opciones.`,
          `Situación leída como: ${entendido}. Esto es lo que mejor te va.`,
        ],
        seed,
        "gen",
      );
  const partes = [aviso, cuerpo, AVISO_REGLAS].filter(Boolean);
  return recortar(partes.join(" "), 990);
}
