"use server";
// Alta desde la vista previa: guarda la ficha del proveedor (POST) y pasa al paso de datos.
// Se hace aquí y no al pintar la página para que un GET (prefetch, enlace externo) no escriba en BD.

import { redirect } from "next/navigation";
import { getAllowedUser } from "@/lib/auth/session";
import { datosHref, FUENTES_ALTA, previewHref } from "@/lib/nuevo/flow";
import { LIMITS } from "@/lib/schemas/limits";
import { z } from "@/lib/schemas/zod";
import { saveProviderFragrance } from "../provider-actions";

const inputSchema = z.object({
  fuente: z.enum(FUENTES_ALTA),
  id: z.string().min(1).max(LIMITS.idExterno),
});

export async function continuarDesdeVistaPreviaAction(formData: FormData): Promise<void> {
  const user = await getAllowedUser();
  if (!user) redirect("/login");
  const parsed = inputSchema.safeParse({
    fuente: formData.get("fuente"),
    id: formData.get("id"),
  });
  if (!parsed.success) redirect("/coleccion/nuevo");

  const ref = { fuente: parsed.data.fuente, idExterno: parsed.data.id };
  const saved = await saveProviderFragrance(ref);
  if (!saved.ok) redirect(previewHref(ref, true));
  redirect(datosHref(saved.fragranceId, ref, false, saved.sugerencias));
}
