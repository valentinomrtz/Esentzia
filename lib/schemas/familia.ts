import { familiaFromText } from "@/lib/providers/families";
import { LIMITS } from "./limits";
import { textoOpcional } from "./common";

/**
 * `familia_olfativa`: se guarda el SLUG de la taxonomía interna (lib/providers/families.ts).
 * Tolerante con altas manuales: si el texto coincide con un slug o una etiqueta conocida
 * ("Cítricos", "citricos", "Ámbar y orientales"...) se normaliza al slug; cualquier otro
 * texto libre se conserva tal cual (fichas antiguas o familias fuera de la taxonomía).
 * Vacío → null.
 */
export const familiaOlfativaSchema = textoOpcional(
  LIMITS.familiaOlfativa,
  "La familia olfativa",
).transform((v) => (v == null ? v : (familiaFromText(v) ?? v)));
