// Esquemas Zod de las respuestas crudas de Fragella API (v1).
// Base: https://api.fragella.com/api/v1/ · cabecera `x-api-key`.
// Su documentación tiene incoherencias (formato de `_id`, forma de "Season Ranking"):
// solo se exigen `Name` y `Brand`; el resto es opcional y cae a undefined si viene mal.
// "Image URL" se ignora a propósito: sus términos no permiten re-alojar imágenes.
import { z } from "@/lib/schemas/zod";

const opt = <T extends z.ZodType>(s: T) => s.optional().catch(undefined);

const texto = z.string().trim();
const listaTextos = z
  .array(z.string().catch(""))
  .transform((a) => a.map((s) => s.trim()).filter((s) => s.length > 0));

/** Nota de la pirámide: objeto `{ name, imageUrl }` (documentado) o texto suelto (tolerado). */
const notaSchema = z
  .union([z.looseObject({ name: z.string() }).transform((n) => n.name), z.string()])
  .catch("");
const listaNotas = z
  .array(notaSchema)
  .transform((a) => a.map((s) => s.trim()).filter((s) => s.length > 0));

/** Ranking: array `[{ name, score }]` u objeto `{ nombre: puntuación }`; se normaliza a array. */
const rankingSchema = z.union([
  z
    .array(
      z
        .looseObject({ name: z.string(), score: z.coerce.number() })
        .transform((r) => ({ name: r.name, score: r.score }))
        .nullable()
        .catch(null),
    )
    .transform((a) => a.filter((r): r is { name: string; score: number } => r !== null)),
  z.record(z.string(), z.coerce.number().catch(Number.NaN)).transform((o) =>
    Object.entries(o)
      .filter(([, score]) => Number.isFinite(score))
      .map(([name, score]) => ({ name, score })),
  ),
]);

export const fragellaItemSchema = z.looseObject({
  _id: opt(z.union([texto.min(1), z.number().transform(String)])),
  Name: texto.min(1),
  Brand: texto.min(1),
  Year: opt(z.union([z.string(), z.number()])),
  perfumers: opt(z.string()),
  OilType: opt(z.string()),
  Gender: opt(z.string()),
  "General Notes": opt(listaTextos),
  Notes: opt(
    z.looseObject({
      Top: opt(listaNotas),
      Middle: opt(listaNotas),
      Base: opt(listaNotas),
    }),
  ),
  "Main Accords": opt(listaTextos),
  "Main Accords Percentage": opt(z.record(z.string(), z.string().catch(""))),
  Longevity: opt(z.string()),
  Sillage: opt(z.string()),
  "Season Ranking": opt(rankingSchema),
  "Occasion Ranking": opt(rankingSchema),
});

/** `GET /fragrances?search=&limit=`: array plano. Los elementos inválidos se descartan. */
export const fragellaSearchResponseSchema = z
  .array(fragellaItemSchema.nullable().catch(null))
  .transform((a) => a.filter((x): x is FragellaItem => x !== null));

/** `GET /usage`. */
export const fragellaUsageSchema = z.looseObject({
  plan: opt(z.string()),
  billing_period: opt(z.unknown()),
  limit: opt(z.looseObject({ total_effective_limit: opt(z.coerce.number()) })),
  usage: z.looseObject({
    requests_made: opt(z.coerce.number()),
    requests_remaining: opt(z.coerce.number()),
  }),
});

export type FragellaItem = z.output<typeof fragellaItemSchema>;
export type FragellaUsage = z.output<typeof fragellaUsageSchema>;
