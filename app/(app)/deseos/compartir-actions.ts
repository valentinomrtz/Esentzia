"use server";

import { revalidatePath } from "next/cache";
import { SESSION_EXPIRED_MESSAGE as SESION } from "@/lib/auth/errors";
import { getAllowedUser } from "@/lib/auth/session";
import {
  ensureWishlistShare,
  revokeWishlistShare,
  rotateWishlistShare,
  type WishlistShareState,
} from "@/lib/db/share";
import { es } from "@/lib/i18n/es";
import { z } from "@/lib/schemas/zod";

const t = es.deseos.compartir;

/** Única entrada de la acción: qué hacer con el enlace. El token NUNCA llega del cliente. */
const accionSchema = z.enum(["crear", "regenerar", "revocar"]);
export type AccionEnlace = z.infer<typeof accionSchema>;

export type EnlaceResult =
  { ok: true; estado: WishlistShareState } | { ok: false; message: string };

/** Crea, regenera (invalida el anterior) o revoca el enlace público de la lista de deseos. */
export async function gestionarEnlaceAction(accion: unknown): Promise<EnlaceResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, message: SESION };
  const parsed = accionSchema.safeParse(accion);
  if (!parsed.success) return { ok: false, message: t.error };
  try {
    const res =
      parsed.data === "crear"
        ? await ensureWishlistShare()
        : parsed.data === "regenerar"
          ? await rotateWishlistShare()
          : await revokeWishlistShare();
    if (!res.ok) return { ok: false, message: res.message };
    revalidatePath("/deseos");
    return { ok: true, estado: res.data };
  } catch {
    return { ok: false, message: t.error };
  }
}
