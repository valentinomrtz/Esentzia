// Estado de la acción `sendMagicLink` (compatible con `useActionState`).
// Archivo aparte porque un módulo "use server" solo puede exportar funciones async.
import type { SendLinkErrorCode } from "./errors";

export type SendMagicLinkState =
  { status: "idle" } | { status: "sent" } | { status: "error"; code: SendLinkErrorCode };

export const initialSendMagicLinkState: SendMagicLinkState = { status: "idle" };
