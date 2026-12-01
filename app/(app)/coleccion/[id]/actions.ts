"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAllowedUser } from "@/lib/auth/session";
import { formError, formSuccess, type FormState } from "@/lib/coleccion/action-state";
import { parseFragranceForm, parseItemForm } from "@/lib/coleccion/form-data";
import {
  archiveCollectionItem,
  getCollectionItem,
  unarchiveCollectionItem,
  updateCollectionItem,
} from "@/lib/db/collection";
import { getFragrance, updateFragrance } from "@/lib/db/fragrances";
import { deleteCollectionItemWithImages } from "@/lib/images/cleanup";
import { idSchema } from "@/lib/schemas/common";
import { estacionSchema, etiquetaOcasionSchema, momentoSchema } from "@/lib/schemas/enums";
import { LIMITS } from "@/lib/schemas/limits";
import { z } from "@/lib/schemas/zod";
import { es } from "@/lib/i18n/es";

const GENERIC = es.ficha.error;
const SESION = es.ficha.sesionCaducada;
const REVISA = es.formulario.revisaCampos;

function refresh() {
  revalidatePath("/coleccion", "layout");
}

/** Actualiza los datos personales del frasco y vuelve a la ficha. */
export async function updateItemAction(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!(await getAllowedUser())) return formError(SESION);
  const pid = idSchema.safeParse(id);
  if (!pid.success) return formError(GENERIC);
  const parsed = parseItemForm(formData);
  if (!parsed.ok) return formError(REVISA, parsed.fieldErrors);

  try {
    const res = await updateCollectionItem(pid.data, parsed.data);
    if (!res.ok) return formError(res.message, res.fieldErrors);
  } catch {
    return formError(GENERIC);
  }
  refresh();
  redirect(`/coleccion/${pid.data}`);
}

/** Actualiza los datos del perfume. Solo fichas manuales (las de proveedor son de solo lectura). */
export async function updateFragranceAction(
  fragranceId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!(await getAllowedUser())) return formError(SESION);
  const pid = idSchema.safeParse(fragranceId);
  if (!pid.success) return formError(GENERIC);
  const parsed = parseFragranceForm(formData);
  if (!parsed.ok) return formError(REVISA, parsed.fieldErrors);

  try {
    const current = await getFragrance(pid.data);
    if (!current.ok) return formError(current.message);
    if (current.data.fuente !== "manual") return formError(es.editar.soloLectura);
    const res = await updateFragrance(pid.data, parsed.data);
    if (!res.ok) return formError(res.message, res.fieldErrors);
  } catch {
    return formError(GENERIC);
  }
  refresh();
  return formSuccess(es.editar.guardado);
}

const tagsSchema = z.discriminatedUnion("campo", [
  z.object({ campo: z.literal("etiquetas_estacion"), valores: z.array(estacionSchema) }),
  z.object({ campo: z.literal("etiquetas_momento"), valores: z.array(momentoSchema) }),
  z.object({
    campo: z.literal("etiquetas_ocasion"),
    valores: z.array(etiquetaOcasionSchema).max(LIMITS.etiquetasOcasion.items),
  }),
]);

export type TagsResult = { ok: true } | { ok: false; message: string };

/** Guarda al instante las etiquetas de un campo (chips editables de la ficha). */
export async function updateTagsAction(
  id: string,
  campo: string,
  valores: string[],
): Promise<TagsResult> {
  if (!(await getAllowedUser())) return { ok: false, message: SESION };
  const pid = idSchema.safeParse(id);
  const tags = tagsSchema.safeParse({ campo, valores });
  if (!pid.success || !tags.success) return { ok: false, message: es.ficha.etiquetasError };
  try {
    const res = await updateCollectionItem(pid.data, { [tags.data.campo]: tags.data.valores });
    if (!res.ok) return { ok: false, message: res.message };
  } catch {
    return { ok: false, message: es.ficha.etiquetasError };
  }
  refresh();
  return { ok: true };
}

/** Archiva o restaura el frasco. */
export async function setArchivedAction(
  id: string,
  archived: boolean,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- firma de useActionState
  _prev: FormState,
): Promise<FormState> {
  if (!(await getAllowedUser())) return formError(SESION);
  const pid = idSchema.safeParse(id);
  if (!pid.success) return formError(GENERIC);
  try {
    const res = archived
      ? await archiveCollectionItem(pid.data)
      : await unarchiveCollectionItem(pid.data);
    if (!res.ok) return formError(res.message);
  } catch {
    return formError(GENERIC);
  }
  refresh();
  return formSuccess();
}

/** Elimina el frasco (y la ficha con su imagen si era el último ítem) y vuelve a la colección. */
export async function deleteItemAction(
  id: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- firma de useActionState
  _prev: FormState,
): Promise<FormState> {
  if (!(await getAllowedUser())) return formError(SESION);
  const pid = idSchema.safeParse(id);
  if (!pid.success) return formError(GENERIC);
  try {
    // Existe y es mío (RLS) antes de borrar; si no, mensaje amable.
    const found = await getCollectionItem(pid.data);
    if (!found.ok) return formError(found.message);
    const res = await deleteCollectionItemWithImages(pid.data);
    if (!res.ok) return formError(res.message);
  } catch {
    return formError(GENERIC);
  }
  refresh();
  redirect("/coleccion");
}
