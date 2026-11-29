// Siembra datos de ejemplo (4 perfumes y su colección) para el usuario propietario.
// Uso: `npm run seed` (tsx --env-file=.env.local scripts/seed.ts).
// Requisito: el usuario debe haber entrado una vez en la app con el enlace mágico.
// Usa la service role key: solo para este script de desarrollo, nunca en la app.
// Idempotente: un perfume con la misma marca y nombre para ese usuario se omite.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { parseAllowedEmails } from "../lib/auth/allowlist";
import type { Database } from "../lib/types/database";
import {
  collectionItemInsertSchema,
  fragranceInsertSchema,
  z,
  type CollectionItemInsertData,
  type CollectionItemInsertInput,
  type FragranceInsertData,
  type FragranceInsertInput,
} from "../lib/schemas";

type Seed = {
  fragrance: FragranceInsertInput;
  item: Omit<CollectionItemInsertInput, "fragrance_id">;
};

type ItemSinFicha = Omit<CollectionItemInsertData, "fragrance_id">;
type FilaValidada = { fragrance: FragranceInsertData; item: ItemSinFicha };

const SEEDS: readonly Seed[] = [
  {
    fragrance: {
      marca: "Dior",
      nombre: "Sauvage",
      anio: 2015,
      perfumista: "François Demachy",
      familia_olfativa: "verdes-aromaticos",
      acordes: ["aromático", "especiado", "fresco", "amaderado", "ambarado"],
      notas_salida: ["bergamota de Calabria", "pimienta de Sichuan"],
      notas_corazon: ["lavanda", "pimienta rosa", "geranio", "vetiver"],
      notas_fondo: ["ambroxan", "cedro", "ládano"],
      concentracion: "edp",
      genero_percibido: "masculino",
      fuente: "manual",
    },
    item: {
      tamano_ml: 100,
      fecha_compra: "2023-05-12",
      nivel_restante: 80,
      valoracion_personal: 5,
      longevidad_percibida: 4,
      proyeccion_percibida: 4,
      etiquetas_estacion: ["primavera", "verano"],
      etiquetas_momento: ["dia"],
      etiquetas_ocasion: ["trabajo", "cita", "diario"],
      nota_personal: "Mi básico de diario: buena proyección sin resultar agresivo.",
    },
  },
  {
    fragrance: {
      marca: "Maison Francis Kurkdjian",
      nombre: "Baccarat Rouge 540",
      anio: 2015,
      perfumista: "Francis Kurkdjian",
      familia_olfativa: "ambar-orientales",
      acordes: ["ámbar", "floral", "amaderado", "azafrán", "dulce"],
      notas_salida: ["azafrán", "jazmín"],
      notas_corazon: ["jazmín", "madera de ámbar"],
      notas_fondo: ["resina de abeto", "ambroxan", "cedro"],
      concentracion: "edp",
      genero_percibido: "unisex",
      fuente: "manual",
    },
    item: {
      tamano_ml: 70,
      fecha_compra: "2024-03-10",
      nivel_restante: 45,
      valoracion_personal: 5,
      longevidad_percibida: 5,
      proyeccion_percibida: 5,
      etiquetas_estacion: ["otono", "invierno"],
      etiquetas_momento: ["noche"],
      etiquetas_ocasion: ["cita", "fiesta", "evento"],
      nota_personal: "Para noches frías. Se nota mucho: una pulverización basta.",
    },
  },
  {
    fragrance: {
      marca: "Guerlain",
      nombre: "Shalimar",
      anio: 1925,
      perfumista: "Jacques Guerlain",
      familia_olfativa: "ambar-orientales",
      acordes: ["vainilla", "ahumado", "empolvado", "balsámico"],
      notas_salida: ["bergamota", "limón", "mandarina"],
      notas_corazon: ["iris", "jazmín", "rosa"],
      notas_fondo: ["vainilla", "haba tonka", "ládano", "sándalo"],
      concentracion: "edp",
      genero_percibido: "femenino",
      fuente: "manual",
    },
    item: {
      tamano_ml: 50,
      nivel_restante: 30,
      valoracion_personal: 4,
      longevidad_percibida: 5,
      proyeccion_percibida: 4,
      etiquetas_estacion: ["invierno", "otono"],
      etiquetas_momento: ["noche"],
      etiquetas_ocasion: ["formal", "evento"],
      nota_personal: "Para ocasiones especiales. Pide frío para que no abrume.",
    },
  },
  {
    fragrance: {
      marca: "Diptyque",
      nombre: "Philosykos",
      anio: 1983,
      perfumista: "Olivia Giacobetti",
      familia_olfativa: "verdes-aromaticos",
      acordes: ["verde", "higo", "lechoso", "amaderado"],
      notas_salida: ["hoja de higuera", "higo verde"],
      notas_corazon: ["higo", "leche de higuera"],
      notas_fondo: ["sándalo", "madera de cedro", "almizcle"],
      concentracion: "edt",
      genero_percibido: "unisex",
      fuente: "manual",
    },
    item: {
      tamano_ml: 5,
      nivel_restante: 60,
      valoracion_personal: 4,
      longevidad_percibida: 3,
      proyeccion_percibida: 2,
      etiquetas_estacion: ["verano"],
      etiquetas_momento: ["dia"],
      etiquetas_ocasion: ["casa", "viaje", "informal"],
      nota_personal: "Decant de 5 ml. Ideal para días de calor en casa.",
    },
  },
];

type Admin = SupabaseClient<Database>;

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

/** Valida todas las filas antes de insertar nada. Devuelve los datos ya normalizados. */
function validarSeeds(): FilaValidada[] {
  const errores: string[] = [];
  const validos: FilaValidada[] = [];
  for (const seed of SEEDS) {
    const etiqueta = `${seed.fragrance.marca} ${seed.fragrance.nombre}`;
    const f = fragranceInsertSchema.safeParse(seed.fragrance);
    const i = collectionItemInsertSchema.omit({ fragrance_id: true }).safeParse(seed.item);
    if (!f.success) errores.push(`${etiqueta} (perfume):\n${z.prettifyError(f.error)}`);
    if (!i.success) errores.push(`${etiqueta} (colección):\n${z.prettifyError(i.error)}`);
    if (f.success && i.success) validos.push({ fragrance: f.data, item: i.data });
  }
  if (errores.length > 0) {
    throw new Error(`Datos de semilla no válidos:\n${errores.join("\n")}`);
  }
  return validos;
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

  const filas = validarSeeds();
  let insertados = 0;
  let omitidos = 0;

  for (const { fragrance, item } of filas) {
    const etiqueta = `${fragrance.marca} ${fragrance.nombre}`;

    const { data: existente, error: errorBusqueda } = await admin
      .from("fragrances")
      .select("id")
      .eq("user_id", userId)
      .eq("marca", fragrance.marca)
      .eq("nombre", fragrance.nombre)
      .maybeSingle();
    if (errorBusqueda) throw new Error(`Error al buscar ${etiqueta}: ${errorBusqueda.message}`);
    if (existente) {
      console.log(`- Omitido (ya existe): ${etiqueta}`);
      omitidos += 1;
      continue;
    }

    const { data: creado, error: errorPerfume } = await admin
      .from("fragrances")
      .insert({ ...fragrance, user_id: userId })
      .select("id")
      .single();
    if (errorPerfume) throw new Error(`Error al insertar ${etiqueta}: ${errorPerfume.message}`);

    const { error: errorItem } = await admin
      .from("collection_items")
      .insert({ ...item, fragrance_id: creado.id, user_id: userId });
    if (errorItem)
      throw new Error(`Error al añadir ${etiqueta} a la colección: ${errorItem.message}`);

    console.log(`+ Insertado: ${etiqueta}`);
    insertados += 1;
  }

  console.log(`Resumen para ${email}: ${insertados} insertados, ${omitidos} omitidos.`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
