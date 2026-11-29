// Esquemas Zod de las respuestas crudas de Scento Perfume API (v1).
// Base: https://www.scento.com/api/perfume/v1 · Respuesta "folio" (ver tests/fixtures/scento/openapi.json).
// Tolerantes: solo se exige lo imprescindible; lo opcional cae a null/[] si viene mal.
import { z } from "@/lib/schemas/zod";

const textoONull = z.string().trim().min(1).nullish().catch(null);
const listaTextos = z
  .array(z.string().catch(""))
  .catch([])
  .transform((a) => a.map((s) => s.trim()).filter((s) => s.length > 0));

const enlaceSchema = z.object({ label: z.string(), url: z.string() });

/** Envoltorio común de todas las respuestas. `detail` depende del endpoint. */
export const scentoFolioSchema = <T extends z.ZodType>(detail: T) =>
  z.object({
    folio: z.string().optional(),
    lede: z.string().optional(),
    detail,
    scento_page: enlaceSchema.nullish().catch(null),
    further_reading: z.array(enlaceSchema.catch({ label: "", url: "" })).catch([]),
    cite: z.string().nullish().catch(null),
    continuation: z.string().nullish().catch(null),
  });

/** Elemento de `GET /perfumes?q=`. `kind` puede ser perfume, house o material. */
export const scentoSearchMatchSchema = z.object({
  kind: z.string().optional(),
  name: z.string().trim().min(1),
  house: textoONull,
  family: textoONull,
  page: z.string().trim().min(1),
});

export const scentoSearchDetailSchema = z.object({
  query: z.string().optional(),
  kind: z.string().optional(),
  total: z.number().int().nonnegative().nullish().catch(null),
  // Un elemento mal formado se descarta (null) sin invalidar la página entera.
  matches: z.array(scentoSearchMatchSchema.nullable().catch(null)).catch([]),
});

export const scentoSearchResponseSchema = scentoFolioSchema(scentoSearchDetailSchema);

/** `GET /perfumes/{slug}`: retrato del perfume. */
export const scentoDetailSchema = z.object({
  name: z.string().trim().min(1),
  house: z.string().trim().min(1),
  year: z.number().int().nullish().catch(null),
  perfumer: textoONull,
  concentration: textoONull,
  family: textoONull,
  subfamily: textoONull,
  pyramid: z
    .object({ top: listaTextos, heart: listaTextos, base: listaTextos })
    .catch({ top: [], heart: [], base: [] }),
  /** Lista plana cuando no hay pirámide (forma no documentada: tolerante). */
  notes: listaTextos.nullish().catch(null),
  character: textoONull,
  character_words: listaTextos,
  wears: z.object({ seasons: listaTextos, hours: listaTextos }).catch({ seasons: [], hours: [] }),
  signature_materials: listaTextos,
});

export const scentoDetailResponseSchema = scentoFolioSchema(scentoDetailSchema);

/** Cuerpo de error documentado (HTTP 400). */
export const scentoErrorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

export type ScentoSearchMatch = z.output<typeof scentoSearchMatchSchema>;
export type ScentoSearchResponse = z.output<typeof scentoSearchResponseSchema>;
export type ScentoDetail = z.output<typeof scentoDetailSchema>;
export type ScentoDetailResponse = z.output<typeof scentoDetailResponseSchema>;
