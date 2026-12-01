// Repositorio del cron con el cliente de servicio (SALTA RLS): cada consulta filtra por
// `user_id` de forma explícita. Solo lo usa app/api/cron/recordatorio.
import "server-only";
import { CONTEXT_LIMITS } from "@/lib/ai/context";
import { isAllowed } from "@/lib/auth/allowlist";
import type { DbClient } from "@/lib/db/client";
import type { CollectionItemWithFragrance } from "@/lib/types";
import { getServerEnv } from "@/lib/env.server";
import type { RecordatorioRepo } from "./recordatorio";

/** Tope de seguridad: app de un usuario, unos pocos dispositivos. */
const MAX_SUSCRIPCIONES = 200;
const MAX_ITEMS = 500;

/**
 * @param allowedEmails ALLOWED_EMAILS ya normalizados. Perezoso por defecto (se lee del entorno
 * de servidor en la primera comprobación) para no exigirlo al construir el repositorio.
 */
export function createRecordatorioRepo(
  admin: DbClient,
  allowedEmails: () => readonly string[] = () => getServerEnv().allowedEmails,
): RecordatorioRepo {
  // Caché por ejecución del cron: una consulta a Auth por usuario como mucho.
  const permitidos = new Map<string, boolean>();
  return {
    async listSubscriptions() {
      const { data, error } = await admin
        .from("push_subscription")
        .select("id, user_id, endpoint, p256dh, auth, last_sent_at, failed_count")
        .order("created_at", { ascending: true })
        .limit(MAX_SUSCRIPCIONES);
      if (error) throw new Error("No se pudieron leer las suscripciones");
      return data;
    },

    async isUserAllowed(userId) {
      const cached = permitidos.get(userId);
      if (cached !== undefined) return cached;
      const { data, error } = await admin.auth.admin.getUserById(userId);
      let permitido: boolean;
      if (error || !data.user) {
        // 404: el usuario ya no existe (sus filas caen en cascada; se trata como no permitido).
        // Cualquier otro error es transitorio: null, no se borra nada.
        if (error && error.status !== 404) return null;
        permitido = false;
      } else {
        permitido = isAllowed(data.user.email, allowedEmails());
      }
      permitidos.set(userId, permitido);
      return permitido;
    },

    async loadUserData(userId) {
      const [items, usos] = await Promise.all([
        admin
          .from("collection_items")
          .select("*, fragrance:fragrances!inner(*)")
          .eq("user_id", userId)
          .eq("activo", true)
          .order("creado_en", { ascending: false })
          .limit(MAX_ITEMS),
        admin
          .from("usage_log")
          .select("collection_item_id, fecha, ocasion_texto, valoracion_del_dia, nota, clima")
          .eq("user_id", userId)
          .order("fecha", { ascending: false })
          .order("creado_en", { ascending: false })
          .limit(CONTEXT_LIMITS.usosQuery),
      ]);
      if (items.error || usos.error) return null;
      const lista: CollectionItemWithFragrance[] = items.data;
      const activos = new Set(lista.map((i) => i.id));
      return { items: lista, usos: usos.data.filter((u) => activos.has(u.collection_item_id)) };
    },

    async deleteSubscription(id) {
      await admin.from("push_subscription").delete().eq("id", id);
    },

    async markSent(id, at) {
      await admin
        .from("push_subscription")
        .update({ last_sent_at: at.toISOString(), failed_count: 0 })
        .eq("id", id);
    },

    async markFailed(id, failedCount) {
      await admin.from("push_subscription").update({ failed_count: failedCount }).eq("id", id);
    },
  };
}
