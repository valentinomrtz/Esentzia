"use server";

import { revalidatePath } from "next/cache";
import { SESSION_EXPIRED_MESSAGE as SESION } from "@/lib/auth/errors";
import { getAllowedUser } from "@/lib/auth/session";
import { formError, formSuccess, type FormState } from "@/lib/coleccion/action-state";
import { deleteUsage, logUsage, updateUsage } from "@/lib/db/usage";
import { z } from "zod";
import { es } from "@/lib/i18n/es";
import { idSchema } from "@/lib/schemas/common";
import { parseUsoEditForm, parseUsoForm } from "@/lib/uso/form-data";

const t = es.uso;
const REVISA = es.formulario.revisaCampos;
const nombreSchema = z.string().trim().max(200).catch("");

function refrescar() {
  revalidatePath("/registrar", "layout");
  revalidatePath("/coleccion", "layout");
}

/** Registra un uso (el nombre del perfume solo sirve para el mensaje de confirmación). */
export async function registrarUsoAction(
  nombre: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getAllowedUser();
  if (!user) return formError(SESION);
  const parsed = parseUsoForm(formData);
  if (!parsed.ok) return formError(REVISA, parsed.fieldErrors);
  try {
    const res = await logUsage(parsed.data);
    if (!res.ok) return formError(res.message, res.fieldErrors);
  } catch {
    return formError(t.error);
  }
  refrescar();
  return formSuccess(t.guardado(nombreSchema.parse(nombre)));
}

export async function editarUsoAction(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getAllowedUser();
  if (!user) return formError(SESION);
  if (!idSchema.safeParse(id).success) return formError(t.error);
  const parsed = parseUsoEditForm(formData);
  if (!parsed.ok) return formError(REVISA, parsed.fieldErrors);
  try {
    const res = await updateUsage(id, parsed.data);
    if (!res.ok) return formError(res.message, res.fieldErrors);
  } catch {
    return formError(t.error);
  }
  refrescar();
  return formSuccess();
}

export async function eliminarUsoAction(id: string): Promise<FormState> {
  const user = await getAllowedUser();
  if (!user) return formError(SESION);
  if (!idSchema.safeParse(id).success) return formError(t.error);
  try {
    const res = await deleteUsage(id);
    if (!res.ok) return formError(res.message);
  } catch {
    return formError(t.error);
  }
  refrescar();
  return formSuccess();
}
