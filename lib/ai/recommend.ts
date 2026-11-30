// Núcleo del recomendador: valida la entrada, construye el contexto, llama a Claude con salida
// estructurada, valida la respuesta (Zod + ids de la colección) con un reintento y guarda la
// consulta en `recommendation_history`. Las dependencias se inyectan para probarlo sin red.
import "server-only";
import { withDb } from "@/lib/db/client";
import { saveRecommendation } from "@/lib/db/core/recommendations";
import type { ItemMinimo } from "@/lib/db/core/recommendations";
import type { DbResult } from "@/lib/db/result";
import type { RecommendationHistoryInsertInput } from "@/lib/schemas/recommendation";
import type { CollectionItemWithFragrance } from "@/lib/types";
import type { ClaudeCaller } from "./client";
import { getLlmProvider } from "./llm";
import { callerFromProvider } from "./llm/caller";
import type { Motor } from "./motor";
import {
  buildRecommendationContext,
  loadRecommendationData,
  type RecommendationData,
} from "./context";
import { mapClaudeError, recommendError, type RecommendError } from "./errors";
import { MODELO_REGLAS, recommendByRules, REGLAS_VERSION } from "@/lib/recomendador-reglas";
import { PROMPT_VERSION, SYSTEM_PROMPT, TAGS } from "./prompts";
import {
  recommendInputSchema,
  recomendacionRespuestaSchema,
  type HistorialRespuesta,
  type RecomendacionRespuesta,
  type RecommendErrorCode,
} from "./schemas";

export const MAX_INTENTOS = 2;

export type RecommendSuccess = {
  respuesta: RecomendacionRespuesta;
  /** Datos mínimos de cada perfume citado (recomendaciones y elección final), en ese orden. */
  items: ItemMinimo[];
  /** Id en `recommendation_history`, o null si no se pudo guardar. */
  historyId: string | null;
  /** Quién ha respondido: las reglas (sin IA, por defecto), Gemini o Claude. */
  motor: Motor;
};

export type { Motor };

/** Tope de tokens de salida y timeout por intento (ms) de las consultas del recomendador. */
export const RECOMENDADOR_MAX_TOKENS = 16_000;
export const RECOMENDADOR_TIMEOUT_MS = 90_000;

/** Errores de la API de Claude tras los que se recurre a las reglas en vez de fallar. */
const CODIGOS_CON_RESPALDO: ReadonlySet<RecommendErrorCode> = new Set([
  "api_rate_limited",
  "overloaded",
  "api_unavailable",
  "timeout",
  "api_auth",
  "api_error",
]);

const AVISO_RESPALDO =
  "El asistente de IA no ha podido responder ahora, así que te recomiendo con las reglas internas.";

export type RecommendResult =
  { ok: true; data: RecommendSuccess } | { ok: false; code: RecommendErrorCode; message: string };

export type RecommendDeps = {
  /** Marca de IA configurada (id del proveedor); undefined = sin IA, se usan las reglas. */
  apiKey: string | undefined;
  /** Motor que se declara en la respuesta cuando responde la IA (por defecto "claude"). */
  motor?: Motor;
  model: string;
  /** Crea el llamador de Claude (por defecto, el real del SDK). */
  createCaller: (apiKey: string) => ClaudeCaller;
  loadData: () => Promise<DbResult<RecommendationData>>;
  saveHistory: (input: RecommendationHistoryInsertInput) => Promise<DbResult<{ id: string }>>;
  now: () => Date;
};

/** Respuesta honesta cuando no hay perfumes activos (no se llama a la API). */
export const RESPUESTA_COLECCION_VACIA: RecomendacionRespuesta = {
  recomendaciones: [],
  eleccion_final: null,
  sin_encaje_bueno: true,
  comentario_general:
    "Todavía no tienes perfumes activos en tu colección, así que no puedo recomendarte ninguno. Añade los que tengas y vuelve a preguntarme.",
};

// --- Validación de la respuesta -----------------------------------------------------------

export type ValidacionRespuesta =
  { ok: true; data: RecomendacionRespuesta; descartados: number } | { ok: false; detalle: string };

const recortarDetalle = (s: string) => (s.length > 900 ? `${s.slice(0, 899)}…` : s);

/**
 * JSON → Zod → ids. Descarta recomendaciones con ids que no están en la colección enviada (y
 * duplicadas); si no queda ninguna válida cuando el modelo sí recomendó, o la elección final
 * apunta a un id inventado, la respuesta es inválida. Ordena por encaje (estable).
 */
export function validarRespuesta(text: string, ids: ReadonlySet<string>): ValidacionRespuesta {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, detalle: "La respuesta no es JSON válido." };
  }
  const parsed = recomendacionRespuestaSchema.safeParse(json);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`)
      .join("; ");
    return { ok: false, detalle: recortarDetalle(`No cumple el esquema: ${issues}`) };
  }
  const r = parsed.data;

  const vistos = new Set<string>();
  const recomendaciones = r.recomendaciones.filter((rec) => {
    if (!ids.has(rec.collection_item_id) || vistos.has(rec.collection_item_id)) return false;
    vistos.add(rec.collection_item_id);
    return true;
  });
  const descartados = r.recomendaciones.length - recomendaciones.length;

  if (r.recomendaciones.length > 0 && recomendaciones.length === 0) {
    return {
      ok: false,
      detalle: "Todas las recomendaciones usan ids que no están en la colección.",
    };
  }
  if (r.eleccion_final && !ids.has(r.eleccion_final.collection_item_id)) {
    return { ok: false, detalle: "La elección final usa un id que no está en la colección." };
  }
  if (!r.sin_encaje_bueno) {
    if (recomendaciones.length < 2) {
      return {
        ok: false,
        detalle: "Hacen falta al menos 2 recomendaciones válidas (o indicar sin_encaje_bueno).",
      };
    }
    if (!r.eleccion_final) return { ok: false, detalle: "Falta la elección final." };
    if (!vistos.has(r.eleccion_final.collection_item_id)) {
      return { ok: false, detalle: "La elección final no está entre las recomendaciones." };
    }
  }

  recomendaciones.sort((a, b) => b.puntuacion_encaje - a.puntuacion_encaje);
  return { ok: true, data: { ...r, recomendaciones }, descartados };
}

// --- Utilidades ---------------------------------------------------------------------------

function itemsDe(respuesta: RecomendacionRespuesta, items: CollectionItemWithFragrance[]) {
  const porId = new Map(items.map((i) => [i.id, i]));
  const orden = [
    ...respuesta.recomendaciones.map((r) => r.collection_item_id),
    ...(respuesta.eleccion_final ? [respuesta.eleccion_final.collection_item_id] : []),
  ];
  const out: ItemMinimo[] = [];
  for (const id of new Set(orden)) {
    const it = porId.get(id);
    if (!it) continue;
    out.push({
      id: it.id,
      marca: it.fragrance.marca,
      nombre: it.fragrance.nombre,
      imagen_thumb_path: it.fragrance.imagen_thumb_path,
      nivel_restante: it.nivel_restante,
      activo: it.activo,
    });
  }
  return out;
}

async function guardar(
  deps: RecommendDeps,
  prompt: string,
  respuesta: HistorialRespuesta,
  modelo: string | null,
  versionPrompt: string = PROMPT_VERSION,
): Promise<string | null> {
  try {
    const res = await deps.saveHistory({
      prompt,
      respuesta_json: respuesta,
      modelo,
      version_prompt: versionPrompt,
    });
    return res.ok ? res.data.id : null;
  } catch {
    return null;
  }
}

const avisoReintento = (detalle: string) =>
  `\n\nAviso del sistema: el intento anterior no era válido (${detalle}). Devuelve solo el JSON pedido y usa exclusivamente ids que aparecen en <${TAGS.coleccion}>.`;

async function porReglas(
  deps: RecommendDeps,
  data: RecommendationData,
  situacion: string,
  aviso?: string,
): Promise<RecommendResult> {
  const respuesta = recommendByRules(
    situacion,
    { items: data.items, usos: data.usos, now: deps.now() },
    { aviso },
  );
  const historyId = await guardar(
    deps,
    situacion,
    { estado: "ok", respuesta },
    MODELO_REGLAS,
    REGLAS_VERSION,
  );
  return {
    ok: true,
    data: { respuesta, items: itemsDe(respuesta, data.items), historyId, motor: "reglas" },
  };
}

// --- recommend ----------------------------------------------------------------------------

export async function recommendWith(deps: RecommendDeps, input: unknown): Promise<RecommendResult> {
  const parsedInput = recommendInputSchema.safeParse(input);
  if (!parsedInput.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsedInput.error.issues[0]?.message ?? recommendError("invalid_input").message,
    };
  }
  const situacion = parsedInput.data.situacion;

  const data = await deps.loadData();
  if (!data.ok) {
    if (data.code === "unauthorized") return { ok: false, ...recommendError("unauthorized") };
    return { ok: false, ...recommendError("db_error") };
  }

  if (data.data.items.length === 0) {
    const respuesta = RESPUESTA_COLECCION_VACIA;
    const historyId = await guardar(deps, situacion, { estado: "ok", respuesta }, null);
    return {
      ok: true,
      data: {
        respuesta,
        items: [],
        historyId,
        motor: deps.apiKey ? (deps.motor ?? "claude") : "reglas",
      },
    };
  }

  // Sin clave de API, el modo por defecto son las reglas (gratis y sin red).
  if (!deps.apiKey) return porReglas(deps, data.data, situacion);

  const ctx = buildRecommendationContext(data.data, situacion, deps.now());
  const caller = deps.createCaller(deps.apiKey);

  let ultimoDetalle = "";
  let modelo: string | null = deps.model;
  for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
    let reply;
    try {
      reply = await caller({
        model: deps.model,
        system: SYSTEM_PROMPT,
        user: intento === 1 ? ctx.userMessage : ctx.userMessage + avisoReintento(ultimoDetalle),
        // El reintento por validación no repite reintentos del SDK (acota el coste).
        maxRetries: intento === 1 ? undefined : 0,
      });
    } catch (err) {
      const e: RecommendError = mapClaudeError(err);
      if (CODIGOS_CON_RESPALDO.has(e.code)) {
        return porReglas(deps, data.data, situacion, AVISO_RESPALDO);
      }
      await guardar(
        deps,
        situacion,
        { estado: "error", error: { ...e, detalle: null, intentos: intento } },
        modelo,
      );
      return { ok: false, ...e };
    }
    modelo = reply.model || deps.model;

    if (reply.stopReason === "refusal") {
      const e = recommendError("refused");
      await guardar(
        deps,
        situacion,
        { estado: "error", error: { ...e, detalle: "stop_reason: refusal", intentos: intento } },
        modelo,
      );
      return { ok: false, ...e };
    }

    if (reply.stopReason === "max_tokens") {
      // Reintentar con los mismos parámetros volvería a cortarse: se corta aquí.
      const e = recommendError("invalid_response");
      await guardar(
        deps,
        situacion,
        {
          estado: "error",
          error: { ...e, detalle: "Respuesta cortada por max_tokens.", intentos: intento },
        },
        modelo,
      );
      return {
        ok: false,
        code: e.code,
        message:
          "La respuesta del asistente se cortó por ser demasiado larga. Prueba con una situación más breve.",
      };
    }

    const v = validarRespuesta(reply.text, ctx.ids);
    if (v.ok) {
      const historyId = await guardar(deps, situacion, { estado: "ok", respuesta: v.data }, modelo);
      return {
        ok: true,
        data: {
          respuesta: v.data,
          items: itemsDe(v.data, data.data.items),
          historyId,
          motor: deps.motor ?? "claude",
        },
      };
    }
    ultimoDetalle = v.detalle;
  }

  const e = recommendError("invalid_response");
  await guardar(
    deps,
    situacion,
    { estado: "error", error: { ...e, detalle: ultimoDetalle, intentos: MAX_INTENTOS } },
    modelo,
  );
  return { ok: false, ...e };
}

/** Dependencias reales: sesión (cookies + allowlist vía `withDb`), clave y modelo del entorno. */
export function defaultRecommendDeps(): RecommendDeps {
  const provider = getLlmProvider();
  return {
    apiKey: provider ? provider.id : undefined,
    motor: provider?.id,
    model: provider?.model ?? "",
    createCaller: () =>
      callerFromProvider(provider!, {
        schema: recomendacionRespuestaSchema,
        maxOutputTokens: RECOMENDADOR_MAX_TOKENS,
        timeoutMs: RECOMENDADOR_TIMEOUT_MS,
      }),
    loadData: () => withDb((db) => loadRecommendationData(db)),
    saveHistory: (input) => withDb((db) => saveRecommendation(db, input)),
    now: () => new Date(),
  };
}

/** Pide una recomendación para `{ situacion }` con las dependencias reales. */
export function recommend(input: { situacion: string }): Promise<RecommendResult> {
  return recommendWith(defaultRecommendDeps(), input);
}
