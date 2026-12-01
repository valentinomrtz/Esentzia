// Lectura PÚBLICA de una lista de deseos compartida (B3). Usa la clave de servicio (salta RLS),
// por eso solo devuelve una LISTA BLANCA de campos: marca, nombre, la ruta de la miniatura
// (que nunca sale tal cual: se convierte en una clave opaca, ver shareImageKey) y la atribución
// de la imagen (texto y enlaces https de origen y licencia, que exigen CC BY/BY-SA y OBF).
//
// Sin `server-only` a propósito: `proxy.ts` comprueba aquí el token antes de renderizar para
// devolver un 404 real (con Cache Components, un notFound() en la página llega con 200). La
// guarda de `window` y el uso de SUPABASE_SERVICE_ROLE_KEY (sin prefijo NEXT_PUBLIC_, que Next
// nunca incrusta en el bundle del cliente) impiden que funcione fuera del servidor.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/lib/types/database";
import { shareImageKey, shareTokenSchema, sharePath } from "./share-token";

type Db = SupabaseClient<Database>;

/** Máximo de deseos que muestra la página pública. */
export const PUBLIC_WISH_LIMIT = 200;

/**
 * Columnas de `wishlist` que se leen para la página pública. Todo lo demás (motivo, precio
 * objetivo, notas, estado, ids, fechas, user_id, fuente...) queda fuera por construcción.
 */
export const PUBLIC_WISH_COLUMNS = [
  "marca",
  "nombre",
  "imagen_thumb_path",
  "imagen_atribucion",
  "imagen_fuente_url",
  "imagen_licencia_url",
] as const;
/** Mismo contenido que PUBLIC_WISH_COLUMNS, como literal para que supabase-js infiera el tipo. */
export const PUBLIC_WISH_SELECT =
  "marca, nombre, imagen_thumb_path, imagen_atribucion, imagen_fuente_url, imagen_licencia_url";
/** Campos que llegan al HTML público. */
export const PUBLIC_WISH_FIELDS = ["marca", "nombre", "imagen", "atribucion"] as const;

/** Atribución de la imagen. Los enlaces solo se incluyen si son https válidos. */
export type PublicAttribution = {
  texto: string;
  fuenteUrl: string | null;
  licenciaUrl: string | null;
};

export type PublicWish = {
  marca: string;
  nombre: string;
  imagen: string | null;
  atribucion: PublicAttribution | null;
};

/** Mismo tope que el CHECK de la BD para las URL de atribución. */
const MAX_ATTRIBUTION_URL = 500;

/**
 * La URL si es https absoluta, sin credenciales ni espacios; null en otro caso. Evita pintar
 * `javascript:`, `data:` u otros esquemas aunque la fila se hubiera escrito por otra vía.
 */
export function safeHttpsUrl(v: string | null | undefined): string | null {
  if (typeof v !== "string" || v.length > MAX_ATTRIBUTION_URL || /\s/.test(v)) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" || u.username !== "" || u.password !== "") return null;
    return u.href;
  } catch {
    return null;
  }
}

type PublicWishRow = Pick<
  Database["public"]["Tables"]["wishlist"]["Row"],
  (typeof PUBLIC_WISH_COLUMNS)[number]
>;

function assertServer() {
  if (typeof window !== "undefined") throw new Error("share-public solo se usa en el servidor");
}

/** Cliente con service role, sin sesión. Solo servidor (proxy, páginas y route handlers). */
export function createShareLookupClient(): Db {
  assertServer();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY");
  return createClient<Database>(getPublicEnv().supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export type LookupResult = { ok: true; userId: string | null } | { ok: false };

/**
 * user_id del enlace ACTIVO (no revocado) con ese token; `null` si el token no tiene formato
 * válido, no existe o está revocado (sin distinguir). `ok: false` solo ante un error de BD.
 */
export async function findActiveShareOwner(db: Db, token: unknown): Promise<LookupResult> {
  assertServer();
  const parsed = shareTokenSchema.safeParse(token);
  if (!parsed.success) return { ok: true, userId: null };
  const { data, error } = await db
    .from("wishlist_share")
    .select("user_id")
    .eq("token", parsed.data)
    .is("revoked_at", null)
    .maybeSingle();
  if (error) return { ok: false };
  return { ok: true, userId: data?.user_id ?? null };
}

/** Filas de deseos PENDIENTES (estado «deseado») del usuario, solo con las columnas públicas. */
export async function listPublicWishRows(db: Db, userId: string): Promise<PublicWishRow[] | null> {
  assertServer();
  const { data, error } = await db
    .from("wishlist")
    .select(PUBLIC_WISH_SELECT)
    .eq("user_id", userId)
    .eq("estado", "deseado")
    .order("creado_en", { ascending: false })
    .limit(PUBLIC_WISH_LIMIT);
  if (error) return null;
  return data;
}

/**
 * Rutas de las miniaturas de los deseos pendientes del usuario (solo esa columna y solo las no
 * nulas). Es la consulta del handler de imágenes: más ligera que la lista completa.
 */
export async function listPublicImagePaths(db: Db, userId: string): Promise<string[] | null> {
  assertServer();
  const { data, error } = await db
    .from("wishlist")
    .select("imagen_thumb_path")
    .eq("user_id", userId)
    .eq("estado", "deseado")
    .not("imagen_thumb_path", "is", null)
    .order("creado_en", { ascending: false })
    .limit(PUBLIC_WISH_LIMIT);
  if (error) return null;
  return data.flatMap((r) => (r.imagen_thumb_path ? [r.imagen_thumb_path] : []));
}

/** Proyección explícita a los campos públicos (lista blanca; nada se copia por extensión). */
export function toPublicWish(token: string, row: PublicWishRow): PublicWish {
  const imagen = row.imagen_thumb_path
    ? `${sharePath(token)}/imagen/${shareImageKey(token, row.imagen_thumb_path)}`
    : null;
  // La atribución acompaña a la imagen: sin imagen no hay nada que atribuir.
  const texto = imagen ? row.imagen_atribucion?.trim() : "";
  return {
    marca: row.marca,
    nombre: row.nombre,
    imagen,
    atribucion: texto
      ? {
          texto,
          fuenteUrl: safeHttpsUrl(row.imagen_fuente_url),
          licenciaUrl: safeHttpsUrl(row.imagen_licencia_url),
        }
      : null,
  };
}
