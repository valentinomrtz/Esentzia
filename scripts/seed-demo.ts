// Añade 20 perfumes famosos con datos personales aleatorios (y ~40 usos) a la cuenta del
// propietario, para probar la app. Uso: `npm run seed:demo`.
// Requisitos: el usuario debe haber entrado una vez en la app con el enlace mágico.
// Datos de perfumes: Scento (proveedor del proyecto) con `getById`; si no hay coincidencia
// exacta de marca y nombre, ficha manual escrita a mano (notas conocidas públicamente).
// Datos personales: PRNG con semilla fija, así que cada ejecución genera lo mismo.
// Usa la service role key: solo para este script de desarrollo, nunca en la app.
// Idempotente: si ya existe la ficha y su ítem en la colección, se omite sin añadir usos.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { parseAllowedEmails } from "../lib/auth/allowlist";
import { scento } from "../lib/providers/scento";
import type { NormalizedFragrance } from "../lib/providers/types";
import type { Database } from "../lib/types/database";
import {
  collectionItemInsertSchema,
  fragranceInsertSchema,
  usageLogInsertSchema,
  z,
  type FragranceInsertData,
  type FragranceInsertInput,
  type CollectionItemInsertData,
  type UsageLogInsertData,
} from "../lib/schemas";

const SEMILLA = 20261130;
const DIA_MS = 24 * 60 * 60 * 1000;
const PAUSA_SCENTO_MS = 300;
const USOS_TOTALES = 40;
const PERFUMES_NIVEL_BAJO = 3;

type Tipo = "fresco" | "calido";

type FichaManual = Omit<FragranceInsertInput, "marca" | "nombre" | "fuente" | "id_externo" | "url_fuente">;

type Entrada = {
  marca: string;
  nombre: string;
  /** Define las etiquetas de estación, momento y ocasión del ítem. */
  tipo: Tipo;
  /** Ficha manual: solo se usa si Scento no tiene el perfume. */
  manual?: FichaManual;
};

const ENTRADAS: readonly Entrada[] = [
  { marca: "Dior", nombre: "Sauvage", tipo: "fresco" },
  {
    marca: "Chanel",
    nombre: "Bleu de Chanel",
    tipo: "fresco",
    manual: {
      anio: 2014,
      familia_olfativa: "verdes-aromaticos",
      acordes: ["cítrico", "aromático", "amaderado", "fresco"],
      notas_salida: ["limón", "pomelo", "menta", "pimienta rosa"],
      notas_corazon: ["jengibre", "jazmín", "nuez moscada"],
      notas_fondo: ["incienso", "sándalo", "vetiver", "cedro", "pachulí"],
      concentracion: "edp",
      genero_percibido: "masculino",
    },
  },
  { marca: "Creed", nombre: "Aventus", tipo: "fresco" },
  { marca: "Yves Saint Laurent", nombre: "Libre", tipo: "fresco" },
  { marca: "Lancôme", nombre: "La Vie Est Belle", tipo: "calido" },
  { marca: "Maison Francis Kurkdjian", nombre: "Baccarat Rouge 540", tipo: "calido" },
  { marca: "Le Labo", nombre: "Santal 33", tipo: "calido" },
  { marca: "Tom Ford", nombre: "Oud Wood", tipo: "calido" },
  { marca: "Dior", nombre: "J'adore", tipo: "fresco" },
  {
    marca: "Chanel",
    nombre: "Coco Mademoiselle",
    tipo: "calido",
    manual: {
      anio: 2001,
      perfumista: "Jacques Polge",
      familia_olfativa: "ambar-orientales",
      acordes: ["cítrico", "floral", "amaderado", "ámbar"],
      notas_salida: ["naranja", "mandarina", "bergamota"],
      notas_corazon: ["rosa", "jazmín", "ylang-ylang"],
      notas_fondo: ["pachulí", "vetiver", "vainilla", "ámbar", "almizcle"],
      concentracion: "edp",
      genero_percibido: "femenino",
    },
  },
  { marca: "Rabanne", nombre: "1 Million", tipo: "fresco" },
  { marca: "Jean Paul Gaultier", nombre: "Le Male Elixir", tipo: "calido" },
  { marca: "Versace", nombre: "Eros", tipo: "calido" },
  { marca: "Giorgio Armani", nombre: "Acqua di Giò Profondo", tipo: "fresco" },
  { marca: "Prada", nombre: "Paradoxe", tipo: "fresco" },
  {
    marca: "Valentino",
    nombre: "Born in Roma Uomo",
    tipo: "fresco",
    manual: {
      anio: 2019,
      familia_olfativa: "verdes-aromaticos",
      acordes: ["aromático", "fresco", "amaderado", "vainilla"],
      notas_salida: ["salvia", "pimienta rosa", "limón"],
      notas_corazon: ["lavanda", "geranio"],
      notas_fondo: ["vainilla", "ámbar", "cedro"],
      concentracion: "edt",
      genero_percibido: "masculino",
    },
  },
  {
    marca: "Viktor&Rolf",
    nombre: "Spicebomb Extreme",
    tipo: "calido",
    manual: {
      anio: 2021,
      familia_olfativa: "especiados",
      acordes: ["especiado", "tabaco", "vainilla", "ámbar"],
      notas_salida: ["pimienta negra", "azafrán"],
      notas_corazon: ["canela", "jengibre"],
      notas_fondo: ["tabaco", "vainilla", "ámbar"],
      concentracion: "edp",
      genero_percibido: "masculino",
    },
  },
  { marca: "Parfums de Marly", nombre: "Layton", tipo: "calido" },
  { marca: "Carolina Herrera", nombre: "Good Girl", tipo: "calido" },
  { marca: "Tom Ford", nombre: "Lost Cherry", tipo: "calido" },
];

const TAMANOS_ML = [30, 50, 75, 100, 125, 200] as const;

const NOTAS_PERSONALES = [
  "Mi básico de diario: buena proyección sin resultar agresivo.",
  "Para días de calor, fresco y limpio.",
  "Reservado para noches especiales; una pulverización basta.",
  "Se nota mucho, mejor en exteriores o con poca gente cerca.",
  "Me recuerda a veranos de playa; ideal para la oficina.",
  "Dulce sin empalagar, perfecto para tardes de otoño.",
  "Compré la botella en rebajas; longevidad aceptable en camiseta.",
  "Regalo de cumpleaños; lo uso sobre todo los fines de semana.",
  "Demasiado dulce a mediodía, mejor por la noche.",
  "Frescura de ducha recién salida; repetiría sin dudarlo.",
  "Muy potente en invierno, se desvanece tras unas horas en verano.",
  "Mi favorito para citas; deja buen recuerdo.",
  "Discreto en la oficina, pero se reconoce a distancia.",
  "Lo estrené en una boda y quedó muy elegante.",
  "Algo cargado para el calor, pero con frío es un lujo.",
  "Un clásico que nunca falla; neutro para casi todo.",
  "Lo compré por impulso y ahora lo uso más de lo que pensaba.",
  "Ideal para el gimnasio y paseos: ligero y limpio.",
  "Me cuesta usarlo en casa; prefiero salir con él.",
  "Dura casi todo el día con dos pulverizaciones.",
] as const;

const NOTAS_USO = [
  "Buena elección para hoy.",
  "Me llovieron cumplidos.",
  "Se difuminó pronto en la oficina.",
  "Perfecto con la chaqueta de lana.",
  "Demasiado intenso para el metro.",
  "Ligero, muy agradable.",
  "Lo llevé a la cena y quedó bien.",
  "Olía a verano en pleno noviembre.",
  "Un poco fuerte para un día de sol.",
  "Sin pegas, repetiría.",
  "Cita con buenas vibraciones.",
] as const;

const OCASIONES_FRESCAS = ["diario", "trabajo", "informal", "deporte", "viaje", "casa"] as const;
const OCASIONES_CALIDAS = ["cita", "formal", "fiesta", "evento"] as const;

type Rng = () => number;

/** PRNG mulberry32: misma semilla, misma secuencia. */
function crearRng(semilla: number): Rng {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function entero(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function elegir<T>(rng: Rng, xs: readonly T[]): T {
  const x = xs[Math.floor(rng() * xs.length)];
  if (x === undefined) throw new Error("elegir: lista vacía");
  return x;
}

function mezclar<T>(rng: Rng, xs: readonly T[]): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

function subconjunto<T>(rng: Rng, xs: readonly T[], min: number, max: number): T[] {
  return mezclar(rng, xs).slice(0, entero(rng, min, max));
}

const aFecha = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

type ItemPlan = {
  entrada: Entrada;
  item: Omit<CollectionItemInsertData, "fragrance_id">;
  /** Días hacia atrás de la compra (siempre ≥ 7, para que haya ventana de usos). */
  compraDiasAtras: number;
};

type UsoPlan = { indice: number; uso: Omit<UsageLogInsertData, "collection_item_id"> };

/** Genera todos los datos personales de forma determinista. No toca la base de datos. */
function planificar(hoyMs: number): { items: ItemPlan[]; usos: UsoPlan[] } {
  const rng = crearRng(SEMILLA);
  const bajos = new Set(subconjunto(rng, ENTRADAS.map((_, i) => i), PERFUMES_NIVEL_BAJO, PERFUMES_NIVEL_BAJO));
  const notasPersonales = mezclar(rng, NOTAS_PERSONALES);

  const items: ItemPlan[] = ENTRADAS.map((entrada, i) => {
    const frescos = entrada.tipo === "fresco";
    const compraDiasAtras = entero(rng, 7, 3 * 365);
    const item: ItemPlan["item"] = {
      tamano_ml: elegir(rng, TAMANOS_ML),
      fecha_compra: aFecha(hoyMs - compraDiasAtras * DIA_MS),
      nivel_restante: bajos.has(i) ? entero(rng, 5, 15) : entero(rng, 5, 100),
      valoracion_personal: entero(rng, 2, 5),
      longevidad_percibida: entero(rng, 1, 5),
      proyeccion_percibida: entero(rng, 1, 5),
      nota_personal: notasPersonales[i] ?? undefined,
      etiquetas_estacion: subconjunto(rng, frescos ? ["primavera", "verano"] : ["otono", "invierno"], 1, 2),
      etiquetas_momento: ["noche"],
      etiquetas_ocasion: subconjunto(rng, frescos ? OCASIONES_FRESCAS : OCASIONES_CALIDAS, 2, 3),
    };
    if (frescos) item.etiquetas_momento = ["dia"];
    return { entrada, item, compraDiasAtras };
  });

  // Los usos caen en los últimos 90 días, tras la compra; los mejor valorados se usan más.
  const usos: UsoPlan[] = [];
  for (let n = 0; n < USOS_TOTALES; n += 1) {
    const pesos = items.map((p) => (p.item.valoracion_personal ?? 3) ** 2);
    const total = pesos.reduce((s, w) => s + w, 0);
    let r = rng() * total;
    let indice = 0;
    for (let k = 0; k < pesos.length; k += 1) {
      r -= pesos[k] ?? 0;
      if (r <= 0) {
        indice = k;
        break;
      }
    }
    const plan = items[indice];
    if (!plan) throw new Error("planificar: índice fuera de rango");
    const inicioMs = Math.max(hoyMs - plan.compraDiasAtras * DIA_MS, hoyMs - 90 * DIA_MS);
    const diasRango = Math.floor((hoyMs - inicioMs) / DIA_MS);
    const fecha = aFecha(hoyMs - entero(rng, 0, diasRango) * DIA_MS);
    const base = plan.item.valoracion_personal ?? 3;
    const delta = rng() < 0.3 ? -1 : rng() < 0.3 ? 1 : 0;
    const valoracion = Math.min(5, Math.max(2, base + delta));
    usos.push({
      indice,
      uso: {
        fecha,
        ocasion_texto: elegir(rng, plan.item.etiquetas_ocasion ?? ["diario"]),
        valoracion_del_dia: valoracion,
        nota: rng() < 0.35 ? elegir(rng, NOTAS_USO) : undefined,
      },
    });
  }
  return { items, usos };
}

type Admin = SupabaseClient<Database>;
type Ficha = Omit<FragranceInsertData, "user_id">;

function leerEnv(nombre: string): string | undefined {
  const valor = process.env[nombre]?.trim();
  return valor ? valor : undefined;
}

/** Correo objetivo: SEED_USER_EMAIL o, si no está, el primero de ALLOWED_EMAILS. */
function correoObjetivo(): string {
  const explicito = leerEnv("SEED_USER_EMAIL");
  if (explicito) return explicito.toLowerCase();
  const primero = parseAllowedEmails(leerEnv("ALLOWED_EMAILS") ?? "")[0];
  if (!primero) {
    throw new Error("Define SEED_USER_EMAIL o ALLOWED_EMAILS en .env.local");
  }
  return primero;
}

/** Busca el id del usuario recorriendo las páginas de auth.admin.listUsers. */
async function buscarUsuario(admin: Admin, email: string): Promise<string | null> {
  const perPage = 200;
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(`No se pudo listar usuarios: ${error.message}`);
    const encontrado = data.users.find((u) => u.email?.trim().toLowerCase() === email);
    if (encontrado) return encontrado.id;
    if (data.users.length < perPage) return null;
  }
}

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Clave comparable: sin tildes, minúsculas y sin signos (J'adore = jadore = j adore). */
function clave(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Sufijos de concentración que Scento añade al nombre base ("Eros" → "Eros Eau de Parfum"). */
const SUFIJOS_ACEPTADOS = new Set(["eau de parfum", "edp", "eau de toilette", "edt", "parfum"]);

function coincideNombre(encontrado: string, buscado: string): boolean {
  const a = clave(encontrado);
  const b = clave(buscado);
  if (a === b) return true;
  return a.startsWith(`${b} `) && SUFIJOS_ACEPTADOS.has(a.slice(b.length + 1));
}

/** Ficha de Scento si hay coincidencia exacta de marca y nombre; si no, null. */
async function fichaDeScento(marca: string, nombre: string): Promise<NormalizedFragrance | null> {
  const pagina = await scento.search(`${marca} ${nombre}`);
  await pausa(PAUSA_SCENTO_MS);
  const hit = pagina.results.find(
    (r) => clave(r.marca) === clave(marca) && coincideNombre(r.nombre, nombre),
  );
  if (!hit) return null;
  const ficha = await scento.getById(hit.id_externo);
  await pausa(PAUSA_SCENTO_MS);
  return ficha;
}

/** Ficha lista para insertar (sin user_id), validada con Zod. */
function fichaValidada(
  origen: Omit<FragranceInsertInput, "marca" | "nombre"> & { marca: string; nombre: string },
): Ficha {
  const r = fragranceInsertSchema.safeParse(origen);
  if (!r.success) {
    throw new Error(
      `Ficha no válida (${origen.marca} ${origen.nombre}):\n${z.prettifyError(r.error)}`,
    );
  }
  return r.data;
}

async function main(): Promise<void> {
  const url = leerEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceKey = leerEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  }

  const email = correoObjetivo();
  const admin: Admin = createClient<Database>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const userId = await buscarUsuario(admin, email);
  if (!userId) {
    console.error(
      `No existe el usuario ${email}. Entra una vez en la app con tu enlace mágico y vuelve a ejecutar el seed.`,
    );
    process.exitCode = 1;
    return;
  }

  const hoyMs = Date.UTC(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth(),
    new Date().getUTCDate(),
  );
  const { items, usos } = planificar(hoyMs);

  let deScento = 0;
  let manuales = 0;
  let saltados = 0;
  let usosInsertados = 0;

  for (const [i, plan] of items.entries()) {
    const { marca, nombre } = plan.entrada;
    const etiqueta = `${marca} ${nombre}`;

    const { data: existente, error: errorBusqueda } = await admin
      .from("fragrances")
      .select("id")
      .eq("user_id", userId)
      .eq("marca", marca)
      .eq("nombre", nombre)
      .maybeSingle();
    if (errorBusqueda) throw new Error(`Error al buscar ${etiqueta}: ${errorBusqueda.message}`);

    let fragranceId: string;
    if (existente) {
      const { data: enColeccion, error: errorItemBusqueda } = await admin
        .from("collection_items")
        .select("id")
        .eq("user_id", userId)
        .eq("fragrance_id", existente.id)
        .maybeSingle();
      if (errorItemBusqueda) {
        throw new Error(`Error al buscar ${etiqueta} en la colección: ${errorItemBusqueda.message}`);
      }
      if (enColeccion) {
        console.log(`- Omitido (ya en la colección): ${etiqueta}`);
        saltados += 1;
        continue;
      }
      fragranceId = existente.id;
    } else {
      let ficha: Ficha;
      let origen: "scento" | "manual";
      const fuenteScento = await fichaDeScento(marca, nombre).catch((err: unknown) => {
        if (!plan.entrada.manual) throw err;
        console.warn(`  ! Scento no disponible para ${etiqueta}; uso ficha manual.`);
        return null;
      });
      if (fuenteScento) {
        origen = "scento";
        ficha = fichaValidada({
          marca: fuenteScento.marca,
          nombre: fuenteScento.nombre,
          anio: fuenteScento.anio,
          perfumista: fuenteScento.perfumista,
          familia_olfativa: fuenteScento.familia_olfativa,
          acordes: fuenteScento.acordes,
          notas_salida: fuenteScento.notas_salida,
          notas_corazon: fuenteScento.notas_corazon,
          notas_fondo: fuenteScento.notas_fondo,
          concentracion: fuenteScento.concentracion,
          genero_percibido: fuenteScento.genero_percibido,
          fuente: "scento",
          id_externo: fuenteScento.id_externo,
          url_fuente: fuenteScento.url_fuente,
        });
      } else if (plan.entrada.manual) {
        origen = "manual";
        ficha = fichaValidada({ ...plan.entrada.manual, marca, nombre, fuente: "manual" });
      } else {
        throw new Error(`Scento no tiene ${etiqueta} y no hay ficha manual`);
      }

      const { data: creado, error: errorPerfume } = await admin
        .from("fragrances")
        .insert({ ...ficha, user_id: userId })
        .select("id")
        .single();
      if (errorPerfume) throw new Error(`Error al insertar ${etiqueta}: ${errorPerfume.message}`);
      fragranceId = creado.id;
      if (origen === "scento") deScento += 1;
      else manuales += 1;
      console.log(`+ Ficha (${origen}): ${etiqueta}`);
    }

    const itemValidado = collectionItemInsertSchema
      .omit({ fragrance_id: true })
      .safeParse(plan.item);
    if (!itemValidado.success) {
      throw new Error(`Ítem no válido (${etiqueta}):\n${z.prettifyError(itemValidado.error)}`);
    }
    const { data: itemCreado, error: errorItem } = await admin
      .from("collection_items")
      .insert({ ...itemValidado.data, fragrance_id: fragranceId, user_id: userId })
      .select("id")
      .single();
    if (errorItem) throw new Error(`Error al añadir ${etiqueta} a la colección: ${errorItem.message}`);

    const filasUso = usos
      .filter((u) => u.indice === i)
      .map(({ uso }) => {
        const r = usageLogInsertSchema.safeParse({ ...uso, collection_item_id: itemCreado.id });
        if (!r.success) {
          throw new Error(`Uso no válido (${etiqueta}):\n${z.prettifyError(r.error)}`);
        }
        return { ...r.data, user_id: userId };
      });
    if (filasUso.length > 0) {
      const { error: errorUsos } = await admin.from("usage_log").insert(filasUso);
      if (errorUsos) throw new Error(`Error al añadir usos de ${etiqueta}: ${errorUsos.message}`);
      usosInsertados += filasUso.length;
    }
    console.log(`  + Añadido a la colección con ${filasUso.length} usos`);
  }

  console.log(
    `Resumen para ${email}: ${deScento} de Scento, ${manuales} manuales, ${saltados} saltados, ${usosInsertados} usos.`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
