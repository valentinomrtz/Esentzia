// Acceso a `recommendation_history` con cliente inyectado (RLS aísla por usuario).
import "server-only";
import { idSchema } from "@/lib/schemas/common";
import {
  recommendationHistoryInsertSchema,
  type RecommendationHistoryInsertInput,
} from "@/lib/schemas/recommendation";
import type { RecommendationHistory } from "@/lib/types";
import type { DbClient } from "../client";
import { fail, fromPostgrestError, fromZodError, ok, type DbResult } from "../result";

export const HISTORY_LIMIT_DEFAULT = 20;
export const HISTORY_LIMIT_MAX = 50;

/** Datos mínimos de un perfume de la colección para pintar una recomendación. */
export type ItemMinimo = {
  id: string;
  marca: string;
  nombre: string;
  imagen_thumb_path: string | null;
  nivel_restante: number;
  activo: boolean;
};

/** Guarda una consulta del recomendador. Devuelve su id y fecha. */
export async function saveRecommendation(
  db: DbClient,
  input: RecommendationHistoryInsertInput,
): Promise<DbResult<{ id: string; creado_en: string }>> {
  const parsed = recommendationHistoryInsertSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const res = await db
    .from("recommendation_history")
    .insert(parsed.data)
    .select("id, creado_en")
    .single();
  if (res.error) return fromPostgrestError(res.error);
  return ok(res.data);
}

/** Últimas consultas, de más reciente a más antigua. `limit` se acota a 1..50. */
export async function listRecommendations(
  db: DbClient,
  limit: number = HISTORY_LIMIT_DEFAULT,
): Promise<DbResult<RecommendationHistory[]>> {
  const n = Number.isInteger(limit)
    ? Math.min(Math.max(limit, 1), HISTORY_LIMIT_MAX)
    : HISTORY_LIMIT_DEFAULT;
  const res = await db
    .from("recommendation_history")
    .select("*")
    .or("version_prompt.is.null,version_prompt.neq.huecos.v1")
    .order("creado_en", { ascending: false })
    .limit(n);
  if (res.error) return fromPostgrestError(res.error);
  return ok(res.data);
}

export async function getRecommendation(
  db: DbClient,
  id: string,
): Promise<DbResult<RecommendationHistory>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fail("not_found", "No hemos encontrado esa consulta.");
  const res = await db
    .from("recommendation_history")
    .select("*")
    .eq("id", pid.data)
    .or("version_prompt.is.null,version_prompt.neq.huecos.v1")
    .maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(res.data) : fail("not_found", "No hemos encontrado esa consulta.");
}

/** Datos mínimos de varios ítems de colección (activos o archivados). Ids ausentes se omiten. */
export async function listItemsMinimos(
  db: DbClient,
  ids: readonly string[],
): Promise<DbResult<ItemMinimo[]>> {
  const validos = [...new Set(ids)].filter((id) => idSchema.safeParse(id).success);
  if (validos.length === 0) return ok([]);
  const res = await db
    .from("collection_items")
    .select(
      "id, nivel_restante, activo, fragrance:fragrances!inner(marca, nombre, imagen_thumb_path)",
    )
    .in("id", validos);
  if (res.error) return fromPostgrestError(res.error);
  return ok(
    res.data.map((r) => ({
      id: r.id,
      marca: r.fragrance.marca,
      nombre: r.fragrance.nombre,
      imagen_thumb_path: r.fragrance.imagen_thumb_path,
      nivel_restante: r.nivel_restante,
      activo: r.activo,
    })),
  );
}
