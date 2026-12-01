// Lectura PÚBLICA de una lista de deseos compartida (B3). Usa la clave de servicio (salta RLS),
// por eso solo devuelve una LISTA BLANCA de campos: marca, nombre y la ruta de la miniatura
// (que nunca sale tal cual: se convierte en una clave opaca, ver shareImageKey).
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
export const PUBLIC_WISH_COLUMNS = ["marca", "nombre", "imagen_thumb_path"] as const;
/** Mismo contenido que PUBLIC_WISH_COLUMNS, como literal para que supabase-js infiera el tipo. */
export const PUBLIC_WISH_SELECT = "marca, nombre, imagen_thumb_path";
/** Campos que llegan al HTML público. */
export const PUBLIC_WISH_FIELDS = ["marca", "nombre", "imagen"] as const;

export type PublicWish = { marca: string; nombre: string; imagen: string | null };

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

/** Proyección explícita a los campos públicos (lista blanca; nada se copia por extensión). */
export function toPublicWish(token: string, row: PublicWishRow): PublicWish {
  return {
    marca: row.marca,
    nombre: row.nombre,
    imagen: row.imagen_thumb_path
      ? `${sharePath(token)}/imagen/${shareImageKey(token, row.imagen_thumb_path)}`
      : null,
  };
}
