// Recordatorio semanal (Vercel Cron, ver vercel.json). Vercel hace GET con
// `Authorization: Bearer <CRON_SECRET>`; cualquier otra petición recibe 401.
// Logs: solo contadores, nunca endpoints, ids ni nombres de perfumes.
import { getCronSecret, getPushEnv } from "@/lib/env.server";
import { isCronAuthorized } from "@/lib/push/cron-auth";
import { runRecordatorio } from "@/lib/push/recordatorio";
import { createRecordatorioRepo } from "@/lib/push/repo";
import { sendPush } from "@/lib/push/send";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request): Promise<Response> {
  if (!isCronAuthorized(request.headers.get("authorization"), getCronSecret())) {
    return Response.json({ ok: false }, { status: 401, headers: NO_STORE });
  }

  const vapid = getPushEnv();
  if (!vapid) {
    console.error("[cron/recordatorio] Faltan las claves VAPID");
    return Response.json(
      { ok: false, error: "push_no_configurado" },
      { status: 503, headers: NO_STORE },
    );
  }

  try {
    const resumen = await runRecordatorio({
      repo: createRecordatorioRepo(createAdminClient()),
      send: (sub, payload) => sendPush(sub, payload, vapid),
      now: new Date(),
    });
    console.info("[cron/recordatorio]", JSON.stringify(resumen));
    return Response.json({ ok: true, ...resumen }, { headers: NO_STORE });
  } catch {
    console.error("[cron/recordatorio] Error al procesar las suscripciones");
    return Response.json({ ok: false, error: "error_interno" }, { status: 500, headers: NO_STORE });
  }
}
