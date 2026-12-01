// Acceso a `wishlist` con cliente inyectado. RLS aísla por usuario.
import "server-only";
import { idSchema } from "@/lib/schemas/common";
import { estadoDeseoSchema, type EstadoDeseo } from "@/lib/schemas/enums";
import { fragranceInsertSchema } from "@/lib/schemas/fragrance";
import {
  wishlistInsertSchema,
  wishlistUpdateSchema,
  type WishlistInsertInput,
  type WishlistUpdateInput,
} from "@/lib/schemas/wishlist";
import type { WishlistItem } from "@/lib/types";
import type { DbClient } from "../client";
import { fail, fromPostgrestError, fromZodError, ok, type DbResult } from "../result";
import { addToCollection, type DatosPersonales } from "./collection";

export const WISHLIST_LIMIT = 500;
/** Bucket de imágenes (mismo valor que `IMAGE_BUCKET` de lib/images/storage; sin importarlo aquí). */
const IMAGE_BUCKET = "fragrance-images";

export async function addWishlist(
  db: DbClient,
  input: WishlistInsertInput,
): Promise<DbResult<WishlistItem>> {
  const parsed = wishlistInsertSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const res = await db.from("wishlist").insert(parsed.data).select().single();
  if (res.error) return fromPostgrestError(res.error);
  return ok(res.data);
}

export async function updateWishlist(
  db: DbClient,
  id: string,
  input: WishlistUpdateInput,
): Promise<DbResult<WishlistItem>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fail("not_found");
  const parsed = wishlistUpdateSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const res = await db
    .from("wishlist")
    .update(parsed.data)
    .eq("id", pid.data)
    .select()
    .maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(res.data) : fail("not_found");
}

export async function setWishlistEstado(
  db: DbClient,
  id: string,
  estado: EstadoDeseo,
): Promise<DbResult<WishlistItem>> {
  const e = estadoDeseoSchema.safeParse(estado);
  if (!e.success) return fromZodError(e.error);
  return updateWishlist(db, id, { estado: e.data });
}

export async function deleteWishlist(db: DbClient, id: string): Promise<DbResult<null>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fail("not_found");
  const res = await db.from("wishlist").delete().eq("id", pid.data).select("id").maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(null) : fail("not_found");
}

export async function getWishlistItem(db: DbClient, id: string): Promise<DbResult<WishlistItem>> {
  const pid = idSchema.safeParse(id);
  if (!pid.success) return fail("not_found");
  const res = await db.from("wishlist").select().eq("id", pid.data).maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return res.data ? ok(res.data) : fail("not_found");
}

export async function listWishlist(
  db: DbClient,
  filters: { estado?: EstadoDeseo } = {},
): Promise<DbResult<WishlistItem[]>> {
  let q = db.from("wishlist").select();
  if (filters.estado) q = q.eq("estado", filters.estado);
  const res = await q.order("creado_en", { ascending: false }).limit(WISHLIST_LIMIT);
  if (res.error) return fromPostgrestError(res.error);
  return ok(res.data);
}

/** Nº de deseos por estado (para las pestañas). */
export async function countWishlistByEstado(
  db: DbClient,
): Promise<DbResult<Record<EstadoDeseo, number>>> {
  const res = await db.from("wishlist").select("estado").limit(WISHLIST_LIMIT);
  if (res.error) return fromPostgrestError(res.error);
  const out: Record<EstadoDeseo, number> = { deseado: 0, comprado: 0, descartado: 0 };
  for (const r of res.data) out[r.estado] += 1;
  return ok(out);
}

/**
 * Pasa un deseo a la colección y lo marca como `comprado`. Si el deseo viene de un proveedor
 * (`fuente` + `id_externo`) se reutiliza la ficha ya cacheada o se crea con los datos del deseo;
 * si es manual se crea una ficha manual. Idempotente: el deseo se "reclama" al principio con un
 * update condicional (`collection_item_id is null`), así un doble pase devuelve `conflict` y no
 * duplica el ítem. Si un paso posterior falla se revierte el estado previo.
 * La imagen del deseo (si la hay y la ficha es nueva) se COPIA en Storage a rutas versionadas
 * propias de la ficha: nunca se comparten rutas. Si la copia falla, la ficha se crea sin imagen.
 */
export async function moveWishlistToCollection(
  db: DbClient,
  id: string,
  datosPersonales: DatosPersonales = {},
): Promise<DbResult<string>> {
  const w = await getWishlistItem(db, id);
  if (!w.ok) return w;
  const wish = w.data;
  if (wish.collection_item_id) return fail("conflict", MSG_YA_EN_COLECCION);

  const claim = await db
    .from("wishlist")
    .update({ estado: "comprado" })
    .eq("id", wish.id)
    .is("collection_item_id", null)
    .select("id");
  if (claim.error) return fromPostgrestError(claim.error);
  if (!claim.data || claim.data.length === 0) return fail("conflict", MSG_YA_EN_COLECCION);

  const revertir = async () => {
    await db.from("wishlist").update({ estado: wish.estado }).eq("id", wish.id);
  };

  let fragranceId: string | null = null;
  let fichaNueva = false;
  const idExterno = wish.id_externo;
  const esProveedor = wish.fuente !== "manual" && Boolean(idExterno);
  if (esProveedor && idExterno) {
    const ex = await db
      .from("fragrances")
      .select("id")
      .eq("fuente", wish.fuente)
      .eq("id_externo", idExterno)
      .maybeSingle();
    if (ex.error) {
      await revertir();
      return fromPostgrestError(ex.error);
    }
    fragranceId = ex.data?.id ?? null;
  }
  if (!fragranceId) {
    // La ficha se crea sin imagen; después se copian los archivos a rutas propias.
    const parsed = fragranceInsertSchema.safeParse({
      marca: wish.marca,
      nombre: wish.nombre,
      familia_olfativa: wish.familia_olfativa,
      concentracion: wish.concentracion,
      acordes: wish.acordes,
      notas_salida: wish.notas_salida,
      notas_corazon: wish.notas_corazon,
      notas_fondo: wish.notas_fondo,
      fuente: esProveedor ? wish.fuente : "manual",
      id_externo: esProveedor ? idExterno : null,
      url_fuente: esProveedor ? wish.url_fuente : null,
    });
    if (!parsed.success) {
      await revertir();
      return fromZodError(parsed.error);
    }
    const ins = await db.from("fragrances").insert(parsed.data).select("id").single();
    if (ins.error) {
      await revertir();
      return fromPostgrestError(ins.error);
    }
    fragranceId = ins.data.id;
    fichaNueva = true;
  }

  const item = await addToCollection(db, fragranceId, datosPersonales);
  if (!item.ok) {
    if (fichaNueva) await db.from("fragrances").delete().eq("id", fragranceId);
    await revertir();
    return item;
  }

  if (fichaNueva) await copiarImagenAFicha(db, wish, fragranceId);

  const link = await db
    .from("wishlist")
    .update({ collection_item_id: item.data.id })
    .eq("id", wish.id);
  if (link.error) {
    // El ítem ya existe y es válido; sin el enlace el deseo podría pasarse dos veces.
    await db.from("collection_items").delete().eq("id", item.data.id);
    if (fichaNueva) await db.from("fragrances").delete().eq("id", fragranceId);
    await revertir();
    return fromPostgrestError(link.error);
  }
  return ok(item.data.id);
}

const MSG_YA_EN_COLECCION = "Este deseo ya está en tu colección";

/** Copia imagen y miniatura del deseo a rutas nuevas de la ficha. Best-effort: si falla, sin imagen. */
async function copiarImagenAFicha(
  db: DbClient,
  wish: WishlistItem,
  fragranceId: string,
): Promise<void> {
  if (!wish.imagen_path || !wish.imagen_thumb_path) return;
  const ts = Date.now();
  const main = `${wish.user_id}/${fragranceId}-${ts}.webp`;
  const thumb = `${wish.user_id}/${fragranceId}-${ts}_thumb.webp`;
  const bucket = db.storage.from(IMAGE_BUCKET);
  try {
    const a = await bucket.copy(wish.imagen_path, main);
    if (a.error) return;
    const b = await bucket.copy(wish.imagen_thumb_path, thumb);
    if (b.error) {
      await bucket.remove([main]);
      return;
    }
    const up = await db
      .from("fragrances")
      .update({
        imagen_path: main,
        imagen_thumb_path: thumb,
        imagen_origen: wish.imagen_origen,
        imagen_atribucion: wish.imagen_atribucion,
        imagen_fuente_url: wish.imagen_fuente_url,
        imagen_licencia_url: wish.imagen_licencia_url,
        imagen_blur: wish.imagen_blur,
      })
      .eq("id", fragranceId);
    if (up.error) await bucket.remove([main, thumb]);
  } catch {
    // Sin imagen: la ficha ya existe y es válida.
  }
}
