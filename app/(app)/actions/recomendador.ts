"use server";
// Server Actions del recomendador. Cada acción: sesión + allowlist → (límite) → validación Zod
// → lib/ai o lib/db. Al cliente solo llegan códigos y mensajes en español; nunca claves.

import { SESSION_EXPIRED_MESSAGE } from "@/lib/auth/errors";
import { getAllowedUser } from "@/lib/auth/session";
import { RECOMMEND_MESSAGES } from "@/lib/ai/errors";
import { conItems, idsCitados, parseHistorial, type HistorialEntrada } from "@/lib/ai/history";
import { recommend, type RecommendResult } from "@/lib/ai/recommend";
import { recommendInputSchema } from "@/lib/ai/schemas";
import {
  getRecommendation,
  listItemsMinimos,
  listRecommendations,
  type DbErrorCode,
} from "@/lib/db";
import { HISTORY_LIMIT_DEFAULT, HISTORY_LIMIT_MAX } from "@/lib/db/core/recommendations";
import { getLlmProvider } from "@/lib/ai/llm";
import { createRateLimiter } from "@/lib/providers/rate-limit";
import { idSchema } from "@/lib/schemas/common";
import { z } from "@/lib/schemas/zod";

// Límites por usuario (en memoria, por instancia): controlan el coste de la API.
const porRafaga = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });
const porDia = createRateLimiter({ limit: 50, windowMs: 24 * 60 * 60_000 });
// Con Gemini (plan gratuito): intermedios para no agotar la cuota.
const porRafagaGemini = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });
const porDiaGemini = createRateLimiter({ limit: 200, windowMs: 24 * 60 * 60_000 });
// Sin IA el recomendador por reglas no cuesta dinero: límites más laxos.
const porRafagaReglas = createRateLimiter({ limit: 60, windowMs: 10 * 60_000 });
const porDiaReglas = createRateLimiter({ limit: 500, windowMs: 24 * 60 * 60_000 });

export type PedirRecomendacionResult = RecommendResult;

/** Pide una recomendación para la situación descrita (`{ situacion: string }`, 3-600 caracteres). */
export async function pedirRecomendacion(input: unknown): Promise<PedirRecomendacionResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, code: "unauthorized", message: SESSION_EXPIRED_MESSAGE };

  const parsed = recommendInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsed.error.issues[0]?.message ?? RECOMMEND_MESSAGES.invalid_input,
    };
  }

  // Comprueba ambos límites sin gastar el diario si la ráfaga ya está agotada.
  const id = getLlmProvider()?.id;
  const [rafaga, dia] =
    id === "claude"
      ? [porRafaga, porDia]
      : id === "gemini"
        ? [porRafagaGemini, porDiaGemini]
        : [porRafagaReglas, porDiaReglas];
  if (!rafaga.take(user.id) || !dia.take(user.id)) {
    return { ok: false, code: "rate_limited", message: RECOMMEND_MESSAGES.rate_limited };
  }

  try {
    return await recommend(parsed.data);
  } catch {
    return { ok: false, code: "api_error", message: RECOMMEND_MESSAGES.api_error };
  }
}

export type HistorialResult =
  { ok: true; data: HistorialEntrada[] } | { ok: false; code: DbErrorCode; message: string };

export type ConsultaResult =
  { ok: true; data: HistorialEntrada } | { ok: false; code: DbErrorCode; message: string };

const listarInputSchema = z
  .object({ limit: z.int().min(1).max(HISTORY_LIMIT_MAX).optional() })
  .optional();

/** Últimas consultas (por defecto 20, máximo 50), de más reciente a más antigua. */
export async function listarHistorial(input?: { limit?: number }): Promise<HistorialResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, code: "unauthorized", message: SESSION_EXPIRED_MESSAGE };

  const parsed = listarInputSchema.safeParse(input);
  const limit = (parsed.success ? parsed.data?.limit : undefined) ?? HISTORY_LIMIT_DEFAULT;

  const rows = await listRecommendations(limit);
  if (!rows.ok) return rows;
  const entradas = rows.data.map(parseHistorial);
  const items = await listItemsMinimos(entradas.flatMap((e) => idsCitados(e.respuesta)));
  return { ok: true, data: conItems(entradas, items.ok ? items.data : []) };
}

/** Una consulta del historial por id. */
export async function obtenerConsulta(id: string): Promise<ConsultaResult> {
  const user = await getAllowedUser();
  if (!user) return { ok: false, code: "unauthorized", message: SESSION_EXPIRED_MESSAGE };

  const pid = idSchema.safeParse(id);
  if (!pid.success) {
    return { ok: false, code: "not_found", message: "No hemos encontrado esa consulta." };
  }
  const row = await getRecommendation(pid.data);
  if (!row.ok) return row;
  const entrada = parseHistorial(row.data);
  const items = await listItemsMinimos(idsCitados(entrada.respuesta));
  return { ok: true, data: conItems([entrada], items.ok ? items.data : [])[0]! };
}
