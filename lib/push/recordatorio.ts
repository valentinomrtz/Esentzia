// Lógica del recordatorio semanal, independiente de Supabase y de la red: el route handler
// inyecta un repositorio (cliente de servicio) y el envío; los tests, dobles.
import type { UsoContexto } from "@/lib/ai/context";
import type { CollectionItemWithFragrance } from "@/lib/types";
import { elegirPerfumeSemana, payloadSemana, type PushPayload } from "./semana";
import type { SendOutcome, StoredSubscription } from "./send";

export type SubscriptionRow = StoredSubscription & {
  id: string;
  user_id: string;
  last_sent_at: string | null;
  failed_count: number;
};

export type RecordatorioRepo = {
  listSubscriptions(): Promise<SubscriptionRow[]>;
  /**
   * true si el correo del usuario sigue en ALLOWED_EMAILS; false si no (o si el usuario ya no
   * existe); null si no se pudo comprobar (error transitorio: no se envía ni se borra nada).
   */
  isUserAllowed(userId: string): Promise<boolean | null>;
  /** Colección (con producto) y usos recientes de un usuario; null si falla la lectura. */
  loadUserData(
    userId: string,
  ): Promise<{ items: CollectionItemWithFragrance[]; usos: UsoContexto[] } | null>;
  deleteSubscription(id: string): Promise<void>;
  markSent(id: string, at: Date): Promise<void>;
  markFailed(id: string, failedCount: number): Promise<void>;
};

export type RecordatorioDeps = {
  repo: RecordatorioRepo;
  send: (sub: StoredSubscription, payload: PushPayload) => Promise<SendOutcome>;
  now: Date;
};

/** Fallos seguidos (no 404/410) tras los que se borra la suscripción. */
export const MAX_FALLOS = 5;
/**
 * Vercel Cron puede repetir una ejecución: no se reenvía a una suscripción que recibió el
 * recordatorio hace menos de este margen.
 */
export const MARGEN_REENVIO_MS = 20 * 60 * 60 * 1000;

/** Resumen sin datos personales (solo contadores): es lo único que se registra. */
export type RecordatorioResumen = {
  suscripciones: number;
  enviadas: number;
  omitidas: number;
  borradas: number;
  fallidas: number;
  sinPerfume: number;
};

export async function runRecordatorio({
  repo,
  send,
  now,
}: RecordatorioDeps): Promise<RecordatorioResumen> {
  const subs = await repo.listSubscriptions();
  const r: RecordatorioResumen = {
    suscripciones: subs.length,
    enviadas: 0,
    omitidas: 0,
    borradas: 0,
    fallidas: 0,
    sinPerfume: 0,
  };

  const porUsuario = new Map<string, SubscriptionRow[]>();
  for (const s of subs) {
    const lista = porUsuario.get(s.user_id) ?? [];
    lista.push(s);
    porUsuario.set(s.user_id, lista);
  }

  for (const [userId, lista] of porUsuario) {
    // Solo usuarios de la allowlist: si un correo deja de estar autorizado, sus suscripciones
    // se borran y no recibe nada. Se comprueba antes de leer sus datos.
    const permitido = await repo.isUserAllowed(userId);
    if (permitido === null) {
      r.fallidas += lista.length;
      continue;
    }
    if (!permitido) {
      for (const s of lista) await repo.deleteSubscription(s.id);
      r.borradas += lista.length;
      continue;
    }

    const pendientes = lista.filter(
      (s) => !s.last_sent_at || now.getTime() - Date.parse(s.last_sent_at) >= MARGEN_REENVIO_MS,
    );
    r.omitidas += lista.length - pendientes.length;
    if (pendientes.length === 0) continue;

    const datos = await repo.loadUserData(userId);
    const perfume = datos ? elegirPerfumeSemana(datos.items, datos.usos, now) : null;
    if (!perfume) {
      r.sinPerfume += pendientes.length;
      continue;
    }
    const payload = payloadSemana(perfume);

    for (const s of pendientes) {
      const resultado = await send(s, payload);
      if (resultado === "ok") {
        await repo.markSent(s.id, now);
        r.enviadas++;
      } else if (resultado === "gone" || s.failed_count + 1 >= MAX_FALLOS) {
        await repo.deleteSubscription(s.id);
        r.borradas++;
      } else {
        await repo.markFailed(s.id, s.failed_count + 1);
        r.fallidas++;
      }
    }
  }
  return r;
}
