// Núcleo de las sugerencias para cubrir huecos: valida los filtros, calcula el análisis
// determinista, llama a Claude con salida estructurada (un reintento si no valida), verifica
// cada perfume propuesto en el proveedor de datos y guarda la consulta en
// `recommendation_history` con `version_prompt = "huecos.v1"`. Dependencias inyectables.
import "server-only";
import { withDb, type DbClient } from "@/lib/db/client";
import { saveRecommendation } from "@/lib/db/core/recommendations";
import { usageStats } from "@/lib/db/core/usage";
import { ok, type DbResult } from "@/lib/db/result";
import { MODELO_REGLAS } from "@/lib/recomendador-reglas";
import { familiaLabel } from "@/lib/providers/families";
import { getPrimaryProvider, getProvider } from "@/lib/providers";
import type { RecommendationHistoryInsertInput } from "@/lib/schemas/recommendation";
import type { CollectionItemWithFragrance } from "@/lib/types";
import type { ClaudeCaller } from "../client";
import { getLlmProvider } from "../llm";
import { callerFromProvider } from "../llm/caller";
import { loadRecommendationData } from "../context";
import { RECOMMEND_MESSAGES } from "../errors";
import { HUECOS_PROMPT_VERSION, HUECOS_SYSTEM_PROMPT } from "../prompts";
import { analizarColeccion, type AnalisisHuecos, type UsoAnalisis } from "./analysis";
import { HUECOS_MAX_TOKENS, HUECOS_TIMEOUT_MS } from "./client";
import { buildHuecosMessage } from "./message";
import { sugerirPorReglas } from "./reglas";
import {
  HUECOS_LIMITS,
  huecosFiltrosSchema,
  huecosRespuestaSchema,
  type FamiliaVerificada,
  type HuecosErrorCode,
  type HuecosFiltros,
  type HuecosHistorial,
  type HuecosRespuesta,
  type Sugerencia,
  type SugerenciaVerificada,
} from "./schemas";
import {
  gradoCoincidencia,
  normalizarTexto,
  verificarSugerencias,
  VERIFY_LIMITS,
  type SearchFn,
} from "./verify";

export const MAX_INTENTOS = 2;
export const AVISO_SIN_VERIFICADAS = "No encontramos sugerencias verificadas";

export const HUECOS_MESSAGES: Record<HuecosErrorCode, string> = {
  ...RECOMMEND_MESSAGES,
  invalid_input: "Revisa los filtros.",
  not_configured:
    "Las sugerencias concretas requieren IA: define AI_PROVIDER=gemini con una clave gratuita (GEMINI_API_KEY, de aistudio.google.com) en el servidor.",
  refused: "El servicio de IA no ha podido responder a esta consulta. Prueba con otros filtros.",
  invalid_response:
    "La respuesta de las sugerencias no era válida. Inténtalo de nuevo en unos segundos.",
  provider_unavailable:
    "No hemos podido comprobar las sugerencias en la base de datos de perfumes. Inténtalo de nuevo en unos minutos.",
};

export const COMENTARIO_COLECCION_VACIA =
  "Todavía no tienes perfumes activos en tu colección, así que no puedo saber qué te falta. Añade los que tengas y vuelve a pedirme sugerencias.";

export type GapsData = {
  items: CollectionItemWithFragrance[];
  usos: UsoAnalisis[];
  /** Usos totales por perfume. */
  usosPorItem: ReadonlyMap<string, number>;
};

export type SuggestSuccess = {
  analisis: AnalisisHuecos;
  familias: FamiliaVerificada[];
  comentario_general: string;
  /** Sugerencias de Claude descartadas (no verificadas, repetidas o ya en la colección). */
  descartadas: number;
  /** Id en `recommendation_history`, o null si no se pudo guardar. */
  historyId: string | null;
};

export type SuggestResult =
  { ok: true; data: SuggestSuccess } | { ok: false; code: HuecosErrorCode; message: string };

export type GapsAnalysisResult =
  { ok: true; data: AnalisisHuecos } | { ok: false; code: HuecosErrorCode; message: string };

export type SuggestDeps = {
  apiKey: string | undefined;
  model: string;
  createCaller: (apiKey: string) => ClaudeCaller;
  loadData: () => Promise<DbResult<GapsData>>;
  saveHistory: (input: RecommendationHistoryInsertInput) => Promise<DbResult<{ id: string }>>;
  /** Búsqueda en el proveedor de verificación. */
  search: SearchFn;
  limits?: { concurrencia: number; maxBusquedas: number };
};

const err = (code: HuecosErrorCode, message?: string) =>
  ({ ok: false, code, message: message ?? HUECOS_MESSAGES[code] }) as const;

// --- Validación de la respuesta -----------------------------------------------------------

export type ValidacionHuecos = { ok: true; data: HuecosRespuesta } | { ok: false; detalle: string };

const recortarDetalle = (s: string) => (s.length > 900 ? `${s.slice(0, 899)}…` : s);

/**
 * JSON → Zod. Quita familias repetidas, y si el filtro pide una familia concreta, las demás.
 * Ordena el rango de presupuesto (min ≤ max).
 */
export function validarHuecos(text: string, filtros: HuecosFiltros): ValidacionHuecos {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, detalle: "La respuesta no es JSON válido." };
  }
  const parsed = huecosRespuestaSchema.safeParse(json);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`)
      .join("; ");
    return { ok: false, detalle: recortarDetalle(`No cumple el esquema: ${issues}`) };
  }
  const vistas = new Set<string>();
  const familias = parsed.data.familias
    .filter((f) => {
      if (vistas.has(f.familia_slug)) return false;
      vistas.add(f.familia_slug);
      return !filtros.familia_slug || f.familia_slug === filtros.familia_slug;
    })
    .map((f) => ({
      ...f,
      sugerencias: f.sugerencias.map((s) => {
        const p = s.presupuesto_estimado_eur;
        return p && p.min > p.max
          ? { ...s, presupuesto_estimado_eur: { min: p.max, max: p.min } }
          : s;
      }),
    }));
  if (familias.length === 0) {
    return { ok: false, detalle: "Ninguna familia coincide con la familia pedida en los filtros." };
  }
  return { ok: true, data: { ...parsed.data, familias } };
}

// --- Verificación y composición ----------------------------------------------------------

/** ¿La sugerencia ya está en la colección? Nombre igual (sin marca delante) o mismo id externo. */
export function enColeccion(
  s: { marca: string; nombre: string; fuente?: string; id_externo?: string },
  items: readonly CollectionItemWithFragrance[],
): boolean {
  return items.some(
    (it) =>
      (s.id_externo != null &&
        it.fragrance.fuente === s.fuente &&
        it.fragrance.id_externo === s.id_externo) ||
      gradoCoincidencia(s, it.fragrance) === 3,
  );
}

const clave = (s: { marca: string; nombre: string }) =>
  `${normalizarTexto(s.marca)}|${normalizarTexto(s.nombre)}`;

export async function verificarRespuesta(
  respuesta: HuecosRespuesta,
  items: readonly CollectionItemWithFragrance[],
  search: SearchFn,
  limits: { concurrencia: number; maxBusquedas: number } = VERIFY_LIMITS,
) {
  // Candidatas: sin las que ya están en la colección ni repetidas (en orden de prioridad).
  const total = respuesta.familias.reduce((n, f) => n + f.sugerencias.length, 0);
  const candidatas: { f: number; s: Sugerencia }[] = [];
  const vistas = new Set<string>();
  respuesta.familias.forEach((fam, f) => {
    for (const s of fam.sugerencias) {
      const k = clave(s);
      if (vistas.has(k) || enColeccion(s, items)) continue;
      vistas.add(k);
      candidatas.push({ f, s });
    }
  });

  const lote = await verificarSugerencias(
    candidatas.map((c) => c.s),
    search,
    limits,
  );

  const porFamilia: SugerenciaVerificada[][] = respuesta.familias.map(() => []);
  const ids = new Set<string>();
  lote.resultados.forEach((r, i) => {
    if (r.estado !== "verificada") return;
    const v = r.sugerencia;
    const id = `${v.fuente}:${v.id_externo}`;
    if (ids.has(id) || enColeccion(v, items)) return;
    ids.add(id);
    porFamilia[candidatas[i]!.f]!.push(v);
  });

  const familias: FamiliaVerificada[] = respuesta.familias.map((fam, f) => ({
    familia_slug: fam.familia_slug,
    familia_label: familiaLabel(fam.familia_slug) ?? fam.familia_slug,
    motivo: fam.motivo,
    sugerencias: porFamilia[f]!,
    aviso: porFamilia[f]!.length === 0 ? AVISO_SIN_VERIFICADAS : null,
  }));
  const aceptadas = porFamilia.reduce((n, xs) => n + xs.length, 0);
  return {
    familias,
    descartadas: total - aceptadas,
    proveedorCaido: lote.busquedas > 0 && lote.busquedasOk === 0 && lote.errores > 0,
  };
}

// --- Historial ----------------------------------------------------------------------------

const TIPO_TEXTO = { diseñador: "diseñador", nicho: "nicho", ambos: "diseñador o nicho" };
const INTENSIDAD_TEXTO = {
  mas_fresco: "más fresco",
  mas_denso: "más denso",
  indiferente: "intensidad indiferente",
};

/** Texto legible de la consulta para la columna `prompt`. */
export function describirFiltros(f: HuecosFiltros): string {
  const partes = ["Análisis de huecos", TIPO_TEXTO[f.tipo], INTENSIDAD_TEXTO[f.intensidad]];
  if (f.presupuesto_max_eur != null) partes.push(`hasta ${f.presupuesto_max_eur} € aprox.`);
  if (f.familia_slug) partes.push(`familia: ${familiaLabel(f.familia_slug)}`);
  if (f.comentario) partes.push(`comentario: ${f.comentario}`);
  return partes.join(" · ").slice(0, 2000);
}

async function guardar(
  deps: SuggestDeps,
  filtros: HuecosFiltros,
  respuesta: HuecosHistorial,
  modelo: string | null,
): Promise<string | null> {
  try {
    const res = await deps.saveHistory({
      prompt: describirFiltros(filtros),
      respuesta_json: respuesta,
      modelo,
      version_prompt: HUECOS_PROMPT_VERSION,
    });
    return res.ok ? res.data.id : null;
  } catch {
    return null;
  }
}

export const AVISO_RESPALDO =
  "El asistente de IA no ha podido responder ahora, así que estas sugerencias salen de las reglas, sin IA.";

const recortarComentario = (s: string) =>
  s.length > HUECOS_LIMITS.comentario ? `${s.slice(0, HUECOS_LIMITS.comentario - 1)}…` : s;

const avisoReintento = (detalle: string) =>
  `\n\nAviso del sistema: el intento anterior no era válido (${detalle}). Devuelve solo el JSON pedido, con familias de la taxonomía (familia_slug del análisis) y entre 2 y 4 sugerencias por familia.`;

// --- Entradas principales ----------------------------------------------------------------

async function cargar(deps: Pick<SuggestDeps, "loadData">) {
  const data = await deps.loadData();
  if (!data.ok) {
    return data.code === "unauthorized" ? err("unauthorized") : err("db_error");
  }
  return { ok: true as const, data: data.data };
}

/** Solo la parte determinista (sin IA ni proveedor). */
export async function getGapsAnalysisWith(
  deps: Pick<SuggestDeps, "loadData">,
): Promise<GapsAnalysisResult> {
  const data = await cargar(deps);
  if (!data.ok) return data;
  return { ok: true, data: analizarColeccion(data.data) };
}

export async function suggestForGapsWith(
  deps: SuggestDeps,
  input: unknown,
): Promise<SuggestResult> {
  const parsed = huecosFiltrosSchema.safeParse(input ?? {});
  if (!parsed.success) {
    return err("invalid_input", parsed.error.issues[0]?.message ?? HUECOS_MESSAGES.invalid_input);
  }
  const filtros = parsed.data;

  const data = await cargar(deps);
  if (!data.ok) return data;
  const { items } = data.data;
  const analisis = analizarColeccion(data.data);

  if (items.length === 0) {
    const respuesta = { familias: [], comentario_general: COMENTARIO_COLECCION_VACIA };
    const historyId = await guardar(
      deps,
      filtros,
      { tipo: "huecos", estado: "ok", filtros, respuesta, descartadas: 0 },
      null,
    );
    return { ok: true, data: { analisis, ...respuesta, descartadas: 0, historyId } };
  }

  const guardarError = (
    code: HuecosErrorCode,
    detalle: string | null,
    intentos: number,
    m: string | null,
  ) =>
    guardar(
      deps,
      filtros,
      {
        tipo: "huecos",
        estado: "error",
        filtros,
        error: { code, message: HUECOS_MESSAGES[code], detalle, intentos },
      },
      m,
    );

  /** Verifica la respuesta en el proveedor, la guarda en el historial y la compone. */
  const finalizar = async (
    propuesta: HuecosRespuesta,
    modelo: string | null,
    intentos: number,
    aviso: string | null,
  ): Promise<SuggestResult> => {
    const ver = await verificarRespuesta(propuesta, items, deps.search, deps.limits);
    if (ver.proveedorCaido) {
      await guardarError("provider_unavailable", null, intentos, modelo);
      return err("provider_unavailable");
    }
    const comentario = recortarComentario(
      aviso ? `${propuesta.comentario_general} ${aviso}` : propuesta.comentario_general,
    );
    const respuesta = {
      familias: ver.familias.map((f) => ({
        familia_slug: f.familia_slug,
        motivo: f.motivo,
        sugerencias: f.sugerencias,
      })),
      comentario_general: comentario,
    };
    const historyId = await guardar(
      deps,
      filtros,
      { tipo: "huecos", estado: "ok", filtros, respuesta, descartadas: ver.descartadas },
      modelo,
    );
    return {
      ok: true,
      data: {
        analisis,
        familias: ver.familias,
        comentario_general: comentario,
        descartadas: ver.descartadas,
        historyId,
      },
    };
  };

  /** Respaldo sin IA; `aviso` solo si la IA estaba configurada y ha fallado. */
  const porReglas = (intentos: number, aviso: string | null) =>
    finalizar(sugerirPorReglas(analisis, items, filtros), MODELO_REGLAS, intentos, aviso);

  if (!deps.apiKey) return porReglas(0, null);

  const userMessage = buildHuecosMessage(analisis, items, filtros);
  const caller = deps.createCaller(deps.apiKey);

  let ultimoDetalle = "";
  let modelo: string | null = deps.model;
  for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
    let reply;
    try {
      reply = await caller({
        model: deps.model,
        system: HUECOS_SYSTEM_PROMPT,
        user: intento === 1 ? userMessage : userMessage + avisoReintento(ultimoDetalle),
      });
    } catch {
      return porReglas(intento, AVISO_RESPALDO);
    }
    modelo = reply.model || deps.model;

    if (reply.stopReason === "refusal") {
      return porReglas(intento, AVISO_RESPALDO);
    }

    const v =
      reply.stopReason === "max_tokens"
        ? ({ ok: false, detalle: "Respuesta cortada por max_tokens." } as const)
        : validarHuecos(reply.text, filtros);
    if (!v.ok) {
      ultimoDetalle = v.detalle;
      continue;
    }

    return finalizar(v.data, modelo, intento, null);
  }

  return porReglas(MAX_INTENTOS, AVISO_RESPALDO);
}

// --- Dependencias reales -----------------------------------------------------------------

/** Colección activa + usos recientes + usos totales por perfume. */
export async function loadGapsData(db: DbClient): Promise<DbResult<GapsData>> {
  const d = await loadRecommendationData(db);
  if (!d.ok) return d;
  if (d.data.items.length === 0) return ok({ items: [], usos: [], usosPorItem: new Map() });
  const stats = await usageStats(db);
  const usosPorItem = new Map(
    stats.ok ? stats.data.map((s) => [s.collection_item_id, s.usos]) : [],
  );
  return ok({ items: d.data.items, usos: d.data.usos, usosPorItem });
}

/** Proveedor de verificación: el principal, salvo Fragella (gasta cuota) → Scento. */
function verificationSearch(): SearchFn {
  return (q) => {
    const primary = getPrimaryProvider();
    const p = primary.id === "fragella" ? getProvider("scento") : primary;
    return p.search(q);
  };
}

export function defaultSuggestDeps(): SuggestDeps {
  const provider = getLlmProvider();
  return {
    apiKey: provider ? provider.id : undefined,
    model: provider?.model ?? "",
    createCaller: () =>
      callerFromProvider(provider!, {
        schema: huecosRespuestaSchema,
        maxOutputTokens: HUECOS_MAX_TOKENS,
        timeoutMs: HUECOS_TIMEOUT_MS,
      }),
    loadData: () => withDb((db) => loadGapsData(db)),
    saveHistory: (input) => withDb((db) => saveRecommendation(db, input)),
    search: verificationSearch(),
  };
}

/** Sugerencias para cubrir huecos con las dependencias reales. */
export function suggestForGaps(filtros: unknown): Promise<SuggestResult> {
  return suggestForGapsWith(defaultSuggestDeps(), filtros);
}

/** Análisis determinista con las dependencias reales. */
export function getGapsAnalysis(): Promise<GapsAnalysisResult> {
  return getGapsAnalysisWith({ loadData: () => withDb((db) => loadGapsData(db)) });
}
