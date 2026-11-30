"use server";
// Server Actions del análisis de huecos. Cada acción: sesión + allowlist → (límite) →
// validación Zod → lib/ai/gaps o lib/db. Al cliente solo llegan códigos y mensajes en español.

import { SESSION_EXPIRED_MESSAGE } from "@/lib/auth/errors";
import { getAllowedUser } from "@/lib/auth/session";
import { anadirSugerenciaSchema, huecosFiltrosSchema } from "@/lib/ai/gaps/schemas";
import {
  getGapsAnalysis,
  HUECOS_MESSAGES,
  suggestForGaps,
  type GapsAnalysisResult,
  type SuggestResult,
} from "@/lib/ai/gaps/suggest";
import { es } from "@/lib/i18n/es";
import { addWishlist, type DbErrorCode } from "@/lib/db";
import { familiaLabel } from "@/lib/providers/families";
import { createRateLimiter } from "@/lib/providers/rate-limit";

// Límites por usuario (en memoria, por instancia): controlan el coste de la API y de Scento.
const porRafaga = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });
const porDia = createRateLimiter({ limit: 20, windowMs: 24 * 60 * 60_000 });

export type ObtenerAnalisisResult = GapsAnalysisResult;
export type PedirSugerenciasResult = SuggestResult;
export type AnadirSugerenciaResult =
  | { ok: true; data: { id: string } }
  | { ok: false; code: DbErrorCode; message: string; fieldErrors?: Record<string, string[]> };

/** Análisis determinista de la colección (sin IA). Rápido; sin límite de uso. */
export async function obtenerAnalisis(): Promise<ObtenerAnalisisResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, code: "unauthorized", message: SESSION_EXPIRED_MESSAGE };
  try {
    return await getGapsAnalysis();
  } catch {
    return { ok: false, code: "db_error", message: HUECOS_MESSAGES.db_error };
  }
}

/** Sugerencias de perfumes verificados para los huecos, según los filtros. */
export async function pedirSugerencias(filtros: unknown): Promise<PedirSugerenciasResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, code: "unauthorized", message: SESSION_EXPIRED_MESSAGE };

  const parsed = huecosFiltrosSchema.safeParse(filtros ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsed.error.issues[0]?.message ?? HUECOS_MESSAGES.invalid_input,
    };
  }

  if (!porRafaga.take(user.id) || !porDia.take(user.id)) {
    return { ok: false, code: "rate_limited", message: HUECOS_MESSAGES.rate_limited };
  }

  try {
    return await suggestForGaps(parsed.data);
  } catch {
    return { ok: false, code: "api_error", message: HUECOS_MESSAGES.api_error };
  }
}

const formatoEuros = (n: number) => n.toLocaleString("es-ES", { maximumFractionDigits: 0 });

/** Añade una sugerencia a la lista de deseos. `motivo` = qué hueco cubre. */
export async function anadirSugerenciaADeseos(input: unknown): Promise<AnadirSugerenciaResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, code: "unauthorized", message: SESSION_EXPIRED_MESSAGE };

  const parsed = anadirSugerenciaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsed.error.issues[0]?.message ?? es.huecos.sugerenciaInvalida,
    };
  }
  const s = parsed.data;

  // Las notas clave no tienen nivel de pirámide fiable: van en el motivo, no en notas_*.
  const partes = [es.huecos.cubreHueco(`${familiaLabel(s.familia_slug)}`, s.motivo)];
  if (s.notas_clave.length > 0) partes.push(es.huecos.notasClaveLinea(s.notas_clave.join(", ")));
  if (s.presupuesto) {
    partes.push(
      es.huecos.precioEstimadoLinea(
        formatoEuros(s.presupuesto.min),
        formatoEuros(s.presupuesto.max),
      ),
    );
  }
  const conRef = s.fuente !== null && s.id_externo !== null;

  try {
    const res = await addWishlist({
      marca: s.marca,
      nombre: s.nombre,
      familia_olfativa: s.familia_slug,
      motivo: partes.join(" ").slice(0, 1000),
      fuente: conRef ? s.fuente! : "manual",
      id_externo: conRef ? s.id_externo : null,
      url_fuente: s.url_fuente,
    });
    if (!res.ok) return res;
    return { ok: true, data: { id: res.data.id } };
  } catch {
    return { ok: false, code: "db_error", message: es.huecos.errorGuardarDeseo };
  }
}
