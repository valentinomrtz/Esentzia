// Borrado de perfumes con limpieza de archivos del bucket (solo servidor).
// Usar SIEMPRE estos helpers (y no `deleteFragrance`/`deleteCollectionItem` de lib/db) desde las
// acciones de P5, para no dejar imágenes huérfanas.
import "server-only";
import { deleteCollectionItem, type DeleteCollectionItemResult } from "@/lib/db/collection";
import { deleteFragrance, type ImagenesBorradas } from "@/lib/db/fragrances";
import type { DbResult } from "@/lib/db/result";
import { removeImages } from "./storage";

/** Borra la ficha y, si se borró, sus archivos (principal y miniatura). */
export async function deleteFragranceWithImages(id: string): Promise<DbResult<ImagenesBorradas>> {
  const res = await deleteFragrance(id);
  if (res.ok) await removeImages([res.data.imagen_path, res.data.imagen_thumb_path]);
  return res;
}

/** Borra el ítem de colección; si la ficha queda sin uso y se elimina, borra también sus archivos. */
export async function deleteCollectionItemWithImages(
  id: string,
): Promise<DbResult<DeleteCollectionItemResult>> {
  const res = await deleteCollectionItem(id);
  if (res.ok && res.data.fragranceEliminada && res.data.imagenes) {
    await removeImages([res.data.imagenes.imagen_path, res.data.imagenes.imagen_thumb_path]);
  }
  return res;
}
