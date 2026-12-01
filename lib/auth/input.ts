// Esquemas de entrada de las acciones de auth. Aparte de `actions.ts` porque un módulo
// "use server" solo puede exportar funciones async (y así se prueban en aislamiento).
import { z } from "@/lib/schemas/zod";

export const sendMagicLinkSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  // `next` nunca invalida el formulario: si no es un texto, se descarta. La longitud y
  // la forma las controla `safeNextPath` (vuelve a "/" si no es seguro).
  next: z.string().optional().catch(undefined),
});

export type SendMagicLinkInput = z.infer<typeof sendMagicLinkSchema>;

/** Motivos aceptados en `/auth/signout?reason=<code>`; cualquier otro valor se ignora. */
export const signOutReasonSchema = z.enum(["not_allowed"]).optional().catch(undefined);
