"use server";
// Firma las miniaturas de los perfumes recomendados (las URLs firmadas solo se generan en servidor).
import { getAllowedUser } from "@/lib/auth/session";
import { getSignedImageUrls } from "@/lib/images/storage";
import { z } from "@/lib/schemas/zod";

const rutasSchema = z.array(z.string().min(1).max(300)).max(20);

/** `ruta → URL firmada` para las rutas dadas (vacío si no hay sesión o la entrada no es válida). */
export async function firmarMiniaturas(rutas: unknown): Promise<Record<string, string>> {
  const user = await getAllowedUser();
  if (!user) return {};
  const parsed = rutasSchema.safeParse(rutas);
  if (!parsed.success) return {};
  // Solo rutas propias `{user_id}/...` (sin `..`): el resto se descarta.
  const propias = parsed.data.filter((r) => r.startsWith(`${user.id}/`) && !r.includes(".."));
  if (propias.length === 0) return {};
  return getSignedImageUrls(propias);
}
