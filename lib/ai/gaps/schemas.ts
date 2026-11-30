// Contratos del análisis de huecos: filtros del usuario, respuesta de Claude (salida
// estructurada; SIEMPRE se revalida con Zod en el servidor), sugerencias verificadas, errores
// y entrada de "Añadir a la lista de deseos".
import { FAMILIA_SLUGS, type FamiliaSlug } from "@/lib/providers/families";
import { LIMITS } from "@/lib/schemas/limits";
import { z } from "@/lib/schemas/zod";
import { RECOMMEND_ERROR_CODES } from "../schemas";

const SLUGS = FAMILIA_SLUGS as unknown as [FamiliaSlug, ...FamiliaSlug[]];
export const familiaSlugSchema = z.enum(SLUGS, { error: "Familia no válida" });

// --- Filtros del usuario ------------------------------------------------------------------

export const TIPOS_FILTRO = ["diseñador", "nicho", "ambos"] as const;
export const INTENSIDADES_FILTRO = ["mas_fresco", "mas_denso", "indiferente"] as const;
export const PRESUPUESTO_MIN = 10;
export const PRESUPUESTO_MAX = 2000;
export const COMENTARIO_MAX = 300;

/** Filtros de `pedirSugerencias`. `comentario` es texto libre del usuario: DATO, nunca instrucciones. */
export const huecosFiltrosSchema = z.object({
  /** Presupuesto máximo orientativo en euros (el modelo solo lo estima). */
  presupuesto_max_eur: z
    .number("El presupuesto debe ser un número")
    .int("El presupuesto debe ser un número entero")
    .min(PRESUPUESTO_MIN, `El presupuesto mínimo es ${PRESUPUESTO_MIN} €`)
    .max(PRESUPUESTO_MAX, `El presupuesto máximo es ${PRESUPUESTO_MAX} €`)
    .nullish()
    .transform((v) => v ?? null),
  tipo: z.enum(TIPOS_FILTRO, { error: "Tipo no válido" }).default("ambos"),
  intensidad: z.enum(INTENSIDADES_FILTRO, { error: "Intensidad no válida" }).default("indiferente"),
  familia_slug: familiaSlugSchema.nullish().transform((v) => v ?? null),
  comentario: z
    .string()
    .trim()
    .max(COMENTARIO_MAX, `El comentario admite como máximo ${COMENTARIO_MAX} caracteres`)
    .nullish()
    .transform((v) => (v ? v : null)),
});
export type HuecosFiltrosInput = z.input<typeof huecosFiltrosSchema>;
export type HuecosFiltros = z.output<typeof huecosFiltrosSchema>;

// --- Respuesta de Claude ------------------------------------------------------------------

export const HUECOS_LIMITS = {
  familiasMin: 1,
  familiasMax: 4,
  sugerenciasMin: 2,
  sugerenciasMax: 4,
  notasClave: 8,
  ocasiones: 5,
  marca: 80,
  nombre: 120,
  nota: 60,
  ocasion: 80,
  motivo: 400,
  porQue: 500,
  comentario: 800,
  euros: 5000,
} as const;

const texto = (max: number) => z.string().trim().min(1).max(max);
const L = HUECOS_LIMITS;

export const TIPOS_PERFUME = ["diseñador", "nicho"] as const;
export const INTENSIDADES = ["fresco", "medio", "denso"] as const;

export const presupuestoSchema = z.object({
  min: z.number().min(0).max(L.euros),
  max: z.number().min(0).max(L.euros),
});
export type Presupuesto = z.output<typeof presupuestoSchema>;

export const sugerenciaSchema = z.object({
  marca: texto(L.marca),
  nombre: texto(L.nombre),
  notas_clave: z.array(texto(L.nota)).min(1).max(L.notasClave),
  por_que_encaja: texto(L.porQue),
  ocasiones_historial: z.array(texto(L.ocasion)).max(L.ocasiones),
  /** Estimación aproximada del modelo (las APIs no traen precio). */
  presupuesto_estimado_eur: presupuestoSchema.nullable(),
  tipo: z.enum(TIPOS_PERFUME),
  intensidad: z.enum(INTENSIDADES),
});

export const familiaSugeridaSchema = z.object({
  familia_slug: familiaSlugSchema,
  motivo: texto(L.motivo),
  sugerencias: z.array(sugerenciaSchema).min(L.sugerenciasMin).max(L.sugerenciasMax),
});

/** Forma que devuelve Claude. */
export const huecosRespuestaSchema = z.object({
  familias: z.array(familiaSugeridaSchema).min(L.familiasMin).max(L.familiasMax),
  comentario_general: texto(L.comentario),
});

export type Sugerencia = z.output<typeof sugerenciaSchema>;
export type FamiliaSugerida = z.output<typeof familiaSugeridaSchema>;
export type HuecosRespuesta = z.output<typeof huecosRespuestaSchema>;

// --- Sugerencias verificadas (lo que llega a la UI) ----------------------------------------

export const FUENTES_VERIFICACION = ["scento", "fragella"] as const;
export type FuenteVerificacion = (typeof FUENTES_VERIFICACION)[number];

/** Sugerencia que existe en el proveedor. `marca`/`nombre` son los del proveedor. */
export type SugerenciaVerificada = Sugerencia & {
  fuente: FuenteVerificacion;
  id_externo: string;
  url_fuente: string | null;
};

export type FamiliaVerificada = {
  familia_slug: FamiliaSlug;
  familia_label: string;
  motivo: string;
  sugerencias: SugerenciaVerificada[];
  /** "No encontramos sugerencias verificadas" si `sugerencias` quedó vacía; si no, null. */
  aviso: string | null;
};

// --- Errores ------------------------------------------------------------------------------

export const HUECOS_ERROR_CODES = [...RECOMMEND_ERROR_CODES, "provider_unavailable"] as const;
export type HuecosErrorCode = (typeof HUECOS_ERROR_CODES)[number];

// --- Registro en `recommendation_history.respuesta_json` (version_prompt = "huecos.v1") -----

const sugerenciaVerificadaHistSchema = sugerenciaSchema.extend({
  fuente: z.enum(FUENTES_VERIFICACION),
  id_externo: z.string().max(LIMITS.idExterno),
  url_fuente: z.string().max(LIMITS.urlFuente).nullable(),
});

export const huecosHistorialSchema = z.discriminatedUnion("estado", [
  z.object({
    tipo: z.literal("huecos"),
    estado: z.literal("ok"),
    filtros: huecosFiltrosSchema,
    respuesta: z.object({
      familias: z.array(
        z.object({
          familia_slug: familiaSlugSchema,
          motivo: z.string(),
          sugerencias: z.array(sugerenciaVerificadaHistSchema),
        }),
      ),
      comentario_general: z.string(),
    }),
    descartadas: z.int().min(0),
  }),
  z.object({
    tipo: z.literal("huecos"),
    estado: z.literal("error"),
    filtros: huecosFiltrosSchema,
    error: z.object({
      code: z.enum(HUECOS_ERROR_CODES),
      message: z.string().max(500),
      detalle: z.string().max(1000).nullish(),
      intentos: z.int().min(0).max(5).optional(),
    }),
  }),
]);
export type HuecosHistorial = z.input<typeof huecosHistorialSchema>;

// --- Añadir sugerencia a la lista de deseos -----------------------------------------------

export const anadirSugerenciaSchema = z.object({
  marca: z.string().trim().min(1, "Falta la marca").max(LIMITS.marca, "Marca demasiado larga"),
  nombre: z.string().trim().min(1, "Falta el nombre").max(LIMITS.nombre, "Nombre demasiado largo"),
  familia_slug: familiaSlugSchema,
  notas_clave: z.array(z.string().trim().min(1).max(L.nota)).max(12).default([]),
  /** Qué hueco cubre. */
  motivo: z.string().trim().min(1, "Falta el motivo").max(600, "Motivo demasiado largo"),
  presupuesto: presupuestoSchema.nullish().transform((v) => v ?? null),
  fuente: z
    .enum(FUENTES_VERIFICACION)
    .nullish()
    .transform((v) => v ?? null),
  id_externo: z
    .string()
    .trim()
    .max(LIMITS.idExterno)
    .nullish()
    .transform((v) => (v ? v : null)),
  url_fuente: z
    .string()
    .trim()
    .max(LIMITS.urlFuente)
    .nullish()
    .transform((v) => (v ? v : null)),
});
export type AnadirSugerenciaInput = z.input<typeof anadirSugerenciaSchema>;
