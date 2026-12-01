// Acceso a `collection_items` (con su ficha embebida) con cliente inyectado.
import "server-only";
import {
  collectionFiltersSchema,
  type CollectionFilters,
  type CollectionFiltersInput,
} from "@/lib/schemas/collection-filters";
import {
  collectionItemInsertSchema,
  collectionItemUpdateSchema,
  type CollectionItemInsertInput,
  type CollectionItemUpdateInput,
} from "@/lib/schemas/collection-item";
import { idSchema } from "@/lib/schemas/common";
import type { CollectionItemWithFragrance } from "@/lib/types";
import type { DbClient } from "../client";
import { fail, fromPostgrestError, fromZodError, ok, type DbResult } from "../result";
import { deleteFragrance, type ImagenesBorradas } from "./fragrances";

/** Ítem + ficha. `!inner` permite filtrar ítems por columnas de la ficha (marca, familia...). */
const SELECT_ITEM = "*, fragrance:fragrances!inner(*)";

/** Tope de seguridad del listado (colección personal: no hay paginación). */
export const LIST_LIMIT = 500;

export type DatosPersonales = Omit<CollectionItemInsertInput, "fragrance_id">;

export type DeleteCollectionItemResult = {
  /** true si era el último ítem de esa ficha y se borró también la ficha. */
  fragranceEliminada: boolean;
  /** Rutas de imagen de la ficha borrada (para borrar los archivos), o null. */
  imagenes: ImagenesBorradas | null;
};

/**
 * Escapa un texto para un patrón ILIKE dentro de un filtro `or=(...)` de PostgREST:
 * 1) `\`, `%` y `_` se escapan para ILIKE (escape por defecto: barra invertida);
 * 2) el valor va entre comillas dobles (admite comas y paréntesis) escapando `"` y `\`.
 * `*` es comodín en PostgREST y no se puede escapar: se elimina.
 */
export function ilikeContains(text: string): string | null {
  const limpio = text.replace(/\*/g, "").trim();
  if (limpio === "") return null;
  const likeEsc = limpio.replace(/[\\%_]/g, (c) => `\\${c}`);
  const quoted = likeEsc.replace(/["\\]/g, (c) => `\\${c}`);
  return `"%${quoted}%"`;
}

const porNombre = new Intl.Collator("es", { sensitivity: "base", numeric: true });

/** Añade un ítem a la colección para una ficha propia (si no es propia: not_found). */
export async function addToCollection(
  db: DbClient,
  fragranceId: string,
  personalData: DatosPersonales = {},
): Promise<DbResult<CollectionItemWithFragrance>> {
  const parsed = collectionItemInsertSchema.safeParse({
    ...personalData,
    fragrance_id: fragranceId,
  });
  if (!parsed.success) return fromZodError(parsed.error);
  const res = await db.from("collection_items").insert(parsed.data).select(SELECT_ITEM).single();
  if (res.error) return fromPostgrestError(res.error);
  return ok(res.data);
}

export async function updateCollectionItem(
  db: DbClient,
  id: string,
  input: CollectionItemUpdateInput,
): Promise<DbResult<CollectionItemWithFragrance>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fromZodError(pid.error);
  const parsed = collectionItemUpdateSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const res = await db
    .from("collection_items")
    .update(parsed.data)
    .eq("id", pid.data)
    .select(SELECT_ITEM)
    .maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(res.data) : fail("not_found");
}

/** Archivar = `activo: false` (no borra nada; se puede deshacer). */
export function archiveCollectionItem(db: DbClient, id: string) {
  return updateCollectionItem(db, id, { activo: false });
}

export function unarchiveCollectionItem(db: DbClient, id: string) {
  return updateCollectionItem(db, id, { activo: true });
}

/**
 * Borra un ítem (y sus usos, en cascada). Si era el último ítem de su ficha, borra también
 * la ficha y devuelve sus rutas de imagen. No es atómico: si falla el segundo paso, el ítem
 * queda borrado y la ficha huérfana (inofensiva; se reutiliza si se vuelve a añadir).
 */
export async function deleteCollectionItem(
  db: DbClient,
  id: string,
): Promise<DbResult<DeleteCollectionItemResult>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fail("not_found");
  const del = await db
    .from("collection_items")
    .delete()
    .eq("id", pid.data)
    .select("fragrance_id")
    .maybeSingle();
  if (del.error) return fromPostgrestError(del.error);
  if (!del.data) return fail("not_found");

  const fragranceId = del.data.fragrance_id;
  const rest = await db
    .from("collection_items")
    .select("id", { count: "exact", head: true })
    .eq("fragrance_id", fragranceId);
  if (rest.error || rest.count !== 0) {
    return ok({ fragranceEliminada: false, imagenes: null });
  }
  const frag = await deleteFragrance(db, fragranceId);
  if (!frag.ok) return ok({ fragranceEliminada: false, imagenes: null });
  return ok({ fragranceEliminada: true, imagenes: frag.data });
}

/** Nº de ítems (activos o archivados) que usan la ficha. Solo cuenta (`head: true`): sin filas. */
export async function countCollectionItemsForFragrance(
  db: DbClient,
  fragranceId: string,
): Promise<DbResult<number>> {
  const pid = idSchema.safeParse(fragranceId);
  if (!pid.success) return fail("not_found");
  const res = await db
    .from("collection_items")
    .select("id", { count: "exact", head: true })
    .eq("fragrance_id", pid.data);
  if (res.error) return fromPostgrestError(res.error);
  return ok(res.count ?? 0);
}

/**
 * Ítem de colección (activo o archivado) de esa ficha, o null si no hay ninguno. Si hay varios
 * frascos, prioriza uno activo y, después, el más reciente. Sirve para avisar de duplicados
 * (p. ej. "ya lo tienes archivado") antes de añadir otro.
 */
export async function findCollectionItemByFragrance(
  db: DbClient,
  fragranceId: string,
): Promise<DbResult<CollectionItemWithFragrance | null>> {
  const pid = idSchema.safeParse(fragranceId);
  if (!pid.success) return fail("not_found");
  const res = await db
    .from("collection_items")
    .select(SELECT_ITEM)
    .eq("fragrance_id", pid.data)
    .order("activo", { ascending: false })
    .order("creado_en", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return ok(res.data ?? null);
}

export async function getCollectionItem(
  db: DbClient,
  id: string,
): Promise<DbResult<CollectionItemWithFragrance>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fail("not_found");
  const res = await db
    .from("collection_items")
    .select(SELECT_ITEM)
    .eq("id", pid.data)
    .maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(res.data) : fail("not_found");
}

/**
 * Lista la colección con filtros (ya parseados con `parseCollectionFilters` o crudos: se
 * vuelven a validar de forma tolerante). Por defecto solo activos y más recientes primero.
 */
export async function listCollection(
  db: DbClient,
  filters: CollectionFiltersInput | CollectionFilters = {},
): Promise<DbResult<CollectionItemWithFragrance[]>> {
  const f = collectionFiltersSchema.parse(filters);
  let q = db.from("collection_items").select(SELECT_ITEM);

  if (f.estado === "activos") q = q.eq("activo", true);
  else if (f.estado === "archivados") q = q.eq("activo", false);

  if (f.estacion) q = q.contains("etiquetas_estacion", [f.estacion]);
  if (f.momento) q = q.contains("etiquetas_momento", [f.momento]);
  if (f.ocasion) q = q.contains("etiquetas_ocasion", [f.ocasion]);
  if (f.valoracion) q = q.gte("valoracion_personal", f.valoracion);
  if (f.familia) q = q.eq("fragrance.familia_olfativa", f.familia);
  if (f.q) {
    const pat = ilikeContains(f.q);
    if (pat) q = q.or(`marca.ilike.${pat},nombre.ilike.${pat}`, { referencedTable: "fragrance" });
  }

  if (f.orden === "valoracion") {
    q = q.order("valoracion_personal", { ascending: false, nullsFirst: false });
  }
  q = q.order("creado_en", { ascending: false }).limit(LIST_LIMIT);

  const res = await q;
  if (res.error) return fromPostgrestError(res.error);
  const items: CollectionItemWithFragrance[] = res.data;
  if (f.orden === "nombre") {
    items.sort(
      (a, b) =>
        porNombre.compare(a.fragrance.marca, b.fragrance.marca) ||
        porNombre.compare(a.fragrance.nombre, b.fragrance.nombre),
    );
  }
  return ok(items);
}
