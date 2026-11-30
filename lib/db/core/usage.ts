// Acceso a `usage_log` con cliente inyectado. RLS aísla por usuario; `user_id` lo pone el default.
import "server-only";
import { hoyMadrid } from "@/lib/fecha";
import { idSchema } from "@/lib/schemas/common";
import {
  usageLogInsertSchema,
  usageLogUpdateSchema,
  type UsageLogInsertInput,
  type UsageLogUpdateInput,
} from "@/lib/schemas/usage-log";
import type { UsageLog } from "@/lib/types";
import type { UsageFilters } from "@/lib/uso/filters";
import type { DbClient } from "../client";
import { fail, fromPostgrestError, fromZodError, ok, type DbResult } from "../result";

/** Perfume mínimo embebido en cada uso (para miniatura y nombre). */
export type UsageFragrance = {
  marca: string;
  nombre: string;
  imagen_path: string | null;
  imagen_thumb_path: string | null;
  imagen_blur: string | null;
};

export type UsageWithItem = UsageLog & {
  collection_item: { id: string; activo: boolean; fragrance: UsageFragrance };
};

const SELECT_USAGE =
  "*, collection_item:collection_items!inner(id, activo, fragrance:fragrances!inner(marca, nombre, imagen_path, imagen_thumb_path, imagen_blur))";

export const USAGE_LIST_LIMIT = 300;

export type UsageStat = { collection_item_id: string; usos: number; ultimo_uso: string };

/** Registra un uso. Comprueba que el ítem es del usuario (RLS) antes de insertar. */
export async function logUsage(
  db: DbClient,
  input: UsageLogInsertInput,
): Promise<DbResult<UsageLog>> {
  const parsed = usageLogInsertSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const item = await db
    .from("collection_items")
    .select("id")
    .eq("id", parsed.data.collection_item_id)
    .maybeSingle();
  if (item.error) return fromPostgrestError(item.error);
  if (!item.data) return fail("not_found");
  // Sin fecha, hoy en Europe/Madrid (no la zona del servidor/BD).
  const datos = { ...parsed.data, fecha: parsed.data.fecha ?? hoyMadrid() };
  const res = await db.from("usage_log").insert(datos).select().single();
  if (res.error) return fromPostgrestError(res.error);
  return ok(res.data);
}

/** Patrón ILIKE "contiene" con comodines escapados. */
const likeContains = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Usos (más recientes primero) con el perfume embebido. */
export async function listUsage(
  db: DbClient,
  filters: UsageFilters = {},
): Promise<DbResult<UsageWithItem[]>> {
  let q = db.from("usage_log").select(SELECT_USAGE);
  if (filters.desde) q = q.gte("fecha", filters.desde);
  if (filters.hasta) q = q.lte("fecha", filters.hasta);
  if (filters.collectionItemId) {
    const pid = idSchema.safeParse(filters.collectionItemId);
    if (!pid.success) return fail("not_found");
    q = q.eq("collection_item_id", pid.data);
  }
  if (filters.ocasion?.trim()) q = q.ilike("ocasion_texto", likeContains(filters.ocasion.trim()));
  if (filters.valoracionMin) q = q.gte("valoracion_del_dia", filters.valoracionMin);
  // Por defecto pide uno más que el límite: si llega, el llamador sabe que hay usos sin mostrar.
  const limit = Math.min(Math.max(filters.limit ?? USAGE_LIST_LIMIT + 1, 1), 1000);
  const res = await q
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false })
    .limit(limit);
  if (res.error) return fromPostgrestError(res.error);
  return ok(res.data as unknown as UsageWithItem[]);
}

export async function updateUsage(
  db: DbClient,
  id: string,
  input: UsageLogUpdateInput,
): Promise<DbResult<UsageLog>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fail("not_found");
  const parsed = usageLogUpdateSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const res = await db
    .from("usage_log")
    .update(parsed.data)
    .eq("id", pid.data)
    .select()
    .maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(res.data) : fail("not_found");
}

export async function deleteUsage(db: DbClient, id: string): Promise<DbResult<null>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fail("not_found");
  const res = await db.from("usage_log").delete().eq("id", pid.data).select("id").maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(null) : fail("not_found");
}

/** Agrega usos por ítem (más usados primero; empate: último uso más reciente). */
export function aggregateUsage(
  rows: ReadonlyArray<{ collection_item_id: string; fecha: string }>,
): UsageStat[] {
  const map = new Map<string, UsageStat>();
  for (const r of rows) {
    const s = map.get(r.collection_item_id);
    if (!s) {
      map.set(r.collection_item_id, {
        collection_item_id: r.collection_item_id,
        usos: 1,
        ultimo_uso: r.fecha,
      });
    } else {
      s.usos += 1;
      if (r.fecha > s.ultimo_uso) s.ultimo_uso = r.fecha;
    }
  }
  return [...map.values()].sort(
    (a, b) => b.usos - a.usos || b.ultimo_uso.localeCompare(a.ultimo_uso),
  );
}

/** Usos por perfume (para "más usados" y ordenar el registro rápido). */
export async function usageStats(db: DbClient): Promise<DbResult<UsageStat[]>> {
  const res = await db
    .from("usage_log")
    .select("collection_item_id, fecha")
    .order("fecha", { ascending: false })
    .limit(5000);
  if (res.error) return fromPostgrestError(res.error);
  return ok(aggregateUsage(res.data));
}
