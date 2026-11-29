// Acceso a `fragrances` con cliente inyectado. RLS garantiza que solo se tocan filas propias;
// `user_id` lo pone el default `auth.uid()` de la tabla (nunca se envía desde aquí).
import "server-only";
import type { NormalizedFragrance } from "@/lib/providers/types";
import {
  fragranceEditSchema,
  fragranceInsertSchema,
  type FragranceEditInput,
  type FragranceInsertInput,
} from "@/lib/schemas/fragrance";
import { idSchema } from "@/lib/schemas/common";
import type { Fragrance } from "@/lib/types";
import type { DbClient } from "../client";
import { fail, fromPostgrestError, fromZodError, ok, type DbResult } from "../result";

/** Rutas de Storage de una ficha borrada, para que la capa de imágenes borre los archivos. */
export type ImagenesBorradas = {
  imagen_path: string | null;
  imagen_thumb_path: string | null;
};

export type UpsertFragranceResult = {
  fragrance: Fragrance;
  /** true si se insertó ahora; false si ya estaba cacheada (mismo fuente + id_externo). */
  creada: boolean;
};

const PROVIDER_CONFLICT = "user_id,fuente,id_externo";

/**
 * Ficha del proveedor sin campos de imagen: nunca vienen del proveedor y así no se pisan
 * las que haya puesto el usuario. Zod descarta además `atribucion` y `sugerencias`.
 */
const providerFragranceSchema = fragranceInsertSchema.omit({
  imagen_path: true,
  imagen_thumb_path: true,
  imagen_origen: true,
  imagen_atribucion: true,
});

/** Normalizado del proveedor → fila de `fragrances` validada. */
function providerRow(normalized: NormalizedFragrance) {
  const parsed = providerFragranceSchema.safeParse(normalized);
  if (!parsed.success) return fromZodError(parsed.error);
  const { fuente, id_externo } = parsed.data;
  if (!fuente || fuente === "manual" || !id_externo) {
    return fail("invalid_input", "La ficha del proveedor no tiene fuente o id externo.");
  }
  return ok({ ...parsed.data, fuente, id_externo });
}

/**
 * Cachea la ficha de un proveedor. Idempotente por (`user_id`, `fuente`, `id_externo`):
 * si ya existe, la devuelve sin tocarla (respeta ediciones del usuario), salvo con
 * `actualizar: true`, que refresca los datos del proveedor (nunca las imágenes).
 */
export async function upsertFragranceFromProvider(
  db: DbClient,
  normalized: NormalizedFragrance,
  opts: { actualizar?: boolean } = {},
): Promise<DbResult<UpsertFragranceResult>> {
  const row = providerRow(normalized);
  if (!row.ok) return row;

  // INSERT ... ON CONFLICT (user_id, fuente, id_externo) DO NOTHING. user_id lo rellena el
  // default auth.uid() antes de comprobar el conflicto, así que no hace falta enviarlo.
  const ins = await db
    .from("fragrances")
    .upsert(row.data, { onConflict: PROVIDER_CONFLICT, ignoreDuplicates: true })
    .select()
    .maybeSingle();
  if (ins.error) return fromPostgrestError(ins.error);
  if (ins.data) return ok({ fragrance: ins.data, creada: true });

  // Ya existía: se lee (RLS limita a las filas propias).
  const { fuente, id_externo } = row.data;
  const sel = await db
    .from("fragrances")
    .select()
    .eq("fuente", fuente)
    .eq("id_externo", id_externo)
    .maybeSingle();
  if (sel.error) return fromPostgrestError(sel.error);
  if (!sel.data) return fail("db_error");
  if (!opts.actualizar) return ok({ fragrance: sel.data, creada: false });

  const upd = await db.from("fragrances").update(row.data).eq("id", sel.data.id).select().single();
  if (upd.error) return fromPostgrestError(upd.error);
  return ok({ fragrance: upd.data, creada: false });
}

/** Alta manual: `fuente` = manual, sin id externo. */
export async function createManualFragrance(
  db: DbClient,
  input: FragranceInsertInput,
): Promise<DbResult<Fragrance>> {
  const parsed = fragranceInsertSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const res = await db
    .from("fragrances")
    .insert({ ...parsed.data, fuente: "manual", id_externo: null })
    .select()
    .single();
  if (res.error) return fromPostgrestError(res.error);
  return ok(res.data);
}

/** Edita una ficha (no su origen). También la usa la capa de imágenes para fijar rutas. */
export async function updateFragrance(
  db: DbClient,
  id: string,
  input: FragranceEditInput,
): Promise<DbResult<Fragrance>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fromZodError(pid.error);
  const parsed = fragranceEditSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const res = await db
    .from("fragrances")
    .update(parsed.data)
    .eq("id", pid.data)
    .select()
    .maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(res.data) : fail("not_found");
}

export async function getFragrance(db: DbClient, id: string): Promise<DbResult<Fragrance>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fail("not_found");
  const res = await db.from("fragrances").select().eq("id", pid.data).maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(res.data) : fail("not_found");
}

/**
 * Borra la ficha (cae en cascada: sus ítems de colección y sus usos).
 * Devuelve las rutas de imagen para que quien llama borre los archivos del bucket.
 */
export async function deleteFragrance(
  db: DbClient,
  id: string,
): Promise<DbResult<ImagenesBorradas>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fail("not_found");
  const res = await db
    .from("fragrances")
    .delete()
    .eq("id", pid.data)
    .select("imagen_path, imagen_thumb_path")
    .maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(res.data) : fail("not_found");
}
