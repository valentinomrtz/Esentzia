"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SESSION_EXPIRED_MESSAGE as SESION } from "@/lib/auth/errors";
import { getAllowedUser } from "@/lib/auth/session";
import { formError, formSuccess, type FormState } from "@/lib/coleccion/action-state";
import { parseItemForm } from "@/lib/coleccion/form-data";
import {
  addWishlist,
  deleteWishlist,
  moveWishlistToCollection,
  setWishlistEstado,
  updateWishlist,
} from "@/lib/db/wishlist";
import { parseDeseoForm } from "@/lib/deseos/form-data";
import { es } from "@/lib/i18n/es";
import { idSchema } from "@/lib/schemas/common";
import { estadoDeseoSchema, fuenteSchema } from "@/lib/schemas/enums";
import { urlFuenteSchema } from "@/lib/schemas/common";
import { z } from "@/lib/schemas/zod";

const t = es.lista;
const REVISA = es.formulario.revisaCampos;

function refrescar() {
  revalidatePath("/deseos", "layout");
  revalidatePath("/coleccion", "layout");
}

export async function crearDeseoAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getAllowedUser();
  if (!user) return formError(SESION);
  const parsed = parseDeseoForm(formData);
  if (!parsed.ok) return formError(REVISA, parsed.fieldErrors);
  try {
    const res = await addWishlist(parsed.data);
    if (!res.ok) return formError(res.message, res.fieldErrors);
  } catch {
    return formError(t.error);
  }
  refrescar();
  redirect("/deseos");
}

export async function editarDeseoAction(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getAllowedUser();
  if (!user) return formError(SESION);
  if (!idSchema.safeParse(id).success) return formError(t.error);
  const parsed = parseDeseoForm(formData);
  if (!parsed.ok) return formError(REVISA, parsed.fieldErrors);
  try {
    const res = await updateWishlist(id, parsed.data);
    if (!res.ok) return formError(res.message, res.fieldErrors);
  } catch {
    return formError(t.error);
  }
  refrescar();
  redirect("/deseos");
}

export async function cambiarEstadoDeseoAction(id: string, estado: string): Promise<FormState> {
  const user = await getAllowedUser();
  if (!user) return formError(SESION);
  const e = estadoDeseoSchema.safeParse(estado);
  if (!e.success || !idSchema.safeParse(id).success) return formError(t.error);
  try {
    const res = await setWishlistEstado(id, e.data);
    if (!res.ok) return formError(res.message);
  } catch {
    return formError(t.error);
  }
  refrescar();
  return formSuccess();
}

export async function eliminarDeseoAction(id: string): Promise<FormState> {
  const user = await getAllowedUser();
  if (!user) return formError(SESION);
  if (!idSchema.safeParse(id).success) return formError(t.error);
  try {
    const res = await deleteWishlist(id);
    if (!res.ok) return formError(res.message);
  } catch {
    return formError(t.error);
  }
  refrescar();
  return formSuccess();
}

/** "Pasar a mi colección": crea la ficha + el frasco con los datos personales y marca el deseo como comprado. */
export async function pasarAColeccionAction(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getAllowedUser();
  if (!user) return formError(SESION);
  if (!idSchema.safeParse(id).success) return formError(t.error);
  const parsed = parseItemForm(formData);
  if (!parsed.ok) return formError(REVISA, parsed.fieldErrors);
  let itemId: string;
  try {
    const res = await moveWishlistToCollection(id, parsed.data);
    if (!res.ok) return formError(res.message, res.fieldErrors);
    itemId = res.data;
  } catch {
    return formError(t.error);
  }
  refrescar();
  redirect(`/coleccion/${itemId}`);
}

const desdeBusquedaSchema = z.object({
  marca: z.string().trim().min(1).max(120),
  nombre: z.string().trim().min(1).max(160),
  fuente: fuenteSchema.exclude(["manual", "perfume_picks"]),
  idExterno: z.string().trim().min(1).max(200),
  urlFuente: urlFuenteSchema,
  familia: z.string().trim().max(80).nullish(),
});

/** Añade a deseos un resultado del buscador de proveedores (datos validados con Zod). */
export async function anadirDeseoDesdeBusquedaAction(
  input: z.input<typeof desdeBusquedaSchema>,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, message: SESION };
  const p = desdeBusquedaSchema.safeParse(input);
  if (!p.success) return { ok: false, message: t.errorDeseo };
  try {
    const res = await addWishlist({
      marca: p.data.marca,
      nombre: p.data.nombre,
      familia_olfativa: p.data.familia ?? null,
      fuente: p.data.fuente,
      id_externo: p.data.idExterno,
      url_fuente: p.data.urlFuente ?? null,
    });
    if (!res.ok) return { ok: false, message: res.message };
  } catch {
    return { ok: false, message: t.errorDeseo };
  }
  refrescar();
  return { ok: true };
}
