"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SESSION_EXPIRED_MESSAGE as SESION } from "@/lib/auth/errors";
import { getAllowedUser } from "@/lib/auth/session";
import { formError, type FormState } from "@/lib/coleccion/action-state";
import { parseFragranceForm, parseItemForm } from "@/lib/coleccion/form-data";
import { addToCollection, countCollectionItemsForFragrance, type DbResult } from "@/lib/db";
import { createManualFragrance, getFragrance } from "@/lib/db/fragrances";
import { deleteFragranceWithImages } from "@/lib/images/cleanup";
import { es } from "@/lib/i18n/es";
import { datosHref, imagenHref } from "@/lib/nuevo/flow";
import { idSchema } from "@/lib/schemas/common";

const t = es.nuevo;
const REVISA = es.formulario.revisaCampos;

/** Alta del frasco: datos personales sobre una ficha ya guardada. Redirige a la página de imagen. */
export async function crearItemAction(
  fragranceId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getAllowedUser();
  if (!user) return formError(SESION);
  const pid = idSchema.safeParse(fragranceId);
  if (!pid.success) return formError(t.errorAnadir);
  const parsed = parseItemForm(formData);
  if (!parsed.ok) return formError(REVISA, parsed.fieldErrors);

  let itemId: string;
  try {
    const res = await addToCollection(pid.data, parsed.data);
    if (!res.ok) {
      return formError(
        res.code === "conflict" ? t.yaEnColeccionTitulo : res.message,
        res.fieldErrors,
      );
    }
    itemId = res.data.id;
  } catch {
    return formError(t.errorAnadir);
  }
  revalidatePath("/coleccion", "layout");
  redirect(imagenHref(itemId));
}

/** Paso 1 del alta manual: crea la ficha y pasa a "tus datos". */
export async function crearFichaManualAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getAllowedUser();
  if (!user) return formError(SESION);
  const parsed = parseFragranceForm(formData);
  if (!parsed.ok) return formError(REVISA, parsed.fieldErrors);

  let fragranceId: string;
  try {
    const res = await createManualFragrance({ ...parsed.data, fuente: "manual" });
    if (!res.ok) return formError(res.message, res.fieldErrors);
    fragranceId = res.data.id;
  } catch {
    return formError(t.manualCrear);
  }
  redirect(datosHref(fragranceId));
}

/**
 * Borra la ficha (y su imagen) solo si es MANUAL y no la usa ningún frasco (activo o
 * archivado). Una ficha de proveedor nunca se borra aquí: es caché del catálogo y se reutiliza.
 */
async function descartarFichaManual(fragranceId: string): Promise<DbResult<null>> {
  const pid = idSchema.safeParse(fragranceId);
  if (!pid.success) return { ok: false, code: "invalid_input", message: t.errorAnadir };
  const frag = await getFragrance(pid.data);
  if (!frag.ok) return frag;
  if (frag.data.fuente !== "manual") {
    return {
      ok: false,
      code: "invalid_input",
      message: "Solo se pueden descartar fichas manuales.",
    };
  }
  const usos = await countCollectionItemsForFragrance(pid.data);
  if (!usos.ok) return usos;
  if (usos.data > 0) {
    return { ok: false, code: "conflict", message: "La ficha ya está en tu colección." };
  }
  const del = await deleteFragranceWithImages(pid.data);
  return del.ok ? { ok: true, data: null } : del;
}

/**
 * "Descartar" en el paso de datos de una ficha manual: borra la ficha (y su imagen) si es manual
 * y todavía no está en ningún frasco, para no dejar fichas huérfanas. Vuelve siempre a la
 * colección (es una acción de formulario: `Promise<void>`); si no se puede borrar, la ficha se
 * conserva (inofensiva: se reutiliza si se vuelve a añadir) y el motivo queda en el log.
 */
export async function descartarFichaManualAction(fragranceId: string): Promise<void> {
  const user = await getAllowedUser();
  if (user) {
    try {
      const res = await descartarFichaManual(fragranceId);
      if (!res.ok) console.warn("[nuevo] descarte de ficha omitido", { code: res.code });
    } catch {
      // Igual que arriba: la ficha se conserva.
    }
  }
  redirect("/coleccion");
}
