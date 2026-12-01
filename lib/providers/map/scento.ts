// Mapeo puro Scento → esquema interno.
import { LIMITS } from "@/lib/schemas/limits";
import { familiaFromScento } from "../families";
import { translateAccords, translateNotes } from "../i18n/notes-es";
import type { ScentoDetailResponse, ScentoSearchMatch } from "../schemas/scento";
import {
  ATRIBUCION_PROVEEDOR,
  type NormalizedFragrance,
  type ProviderSearchResult,
} from "../types";
import { clampLista, clampTexto, mapAnio, mapConcentracion, mapSugerencias } from "./common";

const SCENTO_HOSTS = new Set(["scento.com", "www.scento.com"]);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Scento no da id: el slug es el último segmento de la página del perfume,
 * p. ej. https://www.scento.com/perfumes/sauvage-dior → "sauvage-dior".
 * Solo acepta https en scento.com bajo /perfumes/ (admite prefijo de idioma: /es/perfumes/...).
 */
export function slugFromScentoPage(url: string | null | undefined): string | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !SCENTO_HOSTS.has(u.hostname.toLowerCase())) return null;
  const segs = u.pathname.split("/").filter(Boolean);
  const i = segs.indexOf("perfumes");
  if (i === -1 || i !== segs.length - 2) return null;
  let slug: string;
  try {
    slug = decodeURIComponent(segs[i + 1] ?? "").toLowerCase();
  } catch {
    return null;
  }
  return SLUG_RE.test(slug) && slug.length <= LIMITS.idExterno ? slug : null;
}

/** URL de la ficha en Scento si es segura para guardar en `url_fuente`; si no, null. */
export function scentoPageUrl(url: string | null | undefined): string | null {
  if (!url || !slugFromScentoPage(url)) return null;
  return url.length <= LIMITS.urlFuente ? url : null;
}

/**
 * Coincidencia de búsqueda → resultado. Devuelve null si no es un perfume
 * (Scento también devuelve casas y materiales) o si no se puede sacar el slug.
 */
export function mapScentoSearchMatch(match: ScentoSearchMatch): ProviderSearchResult | null {
  if (match.kind && match.kind !== "perfume") return null;
  const id = slugFromScentoPage(match.page);
  const marca = clampTexto(match.house, LIMITS.marca);
  const nombre = clampTexto(match.name, LIMITS.nombre);
  if (!id || !marca || !nombre) return null;
  return {
    id_externo: id,
    marca,
    nombre,
    anio: null,
    familia: familiaFromScento(match.family),
    notas_principales: [],
    fuente: "scento",
    url_fuente: scentoPageUrl(match.page),
  };
}

/**
 * Retrato (`GET /perfumes/{slug}`) → ficha normalizada.
 * - Acordes: Scento no los tiene; se usan `character_words` + `signature_materials` (minúsculas).
 * - Sin pirámide pero con `notes` plano: las notas van a corazón.
 * - `subfamily` se ignora (la familia principal basta para la taxonomía).
 * @param slug id externo con el que se pidió (prevalece sobre el de `scento_page`).
 * @throws TypeError si no hay slug (P2 debe convertirlo en ProviderError "invalid_response").
 */
export function mapScentoDetail(res: ScentoDetailResponse, slug?: string): NormalizedFragrance {
  const d = res.detail;
  const id = slug ?? slugFromScentoPage(res.scento_page?.url);
  if (!id) throw new TypeError("Scento: no se pudo determinar el slug del perfume");

  const { top, heart, base } = d.pyramid;
  const sinPiramide = top.length + heart.length + base.length === 0;
  const notas = (xs: readonly string[]) => clampLista(translateNotes(xs), LIMITS.notas);

  return {
    marca: clampTexto(d.house, LIMITS.marca) ?? d.house,
    nombre: clampTexto(d.name, LIMITS.nombre) ?? d.name,
    anio: mapAnio(d.year),
    perfumista: clampTexto(d.perfumer, LIMITS.perfumista),
    familia_olfativa: familiaFromScento(d.family),
    acordes: clampLista(
      translateAccords(
        [...d.character_words, ...d.signature_materials].map((s) => s.toLowerCase()),
      ),
      LIMITS.acordes,
    ),
    notas_salida: notas(top),
    notas_corazon: notas(sinPiramide && d.notes ? d.notes : heart),
    notas_fondo: notas(base),
    concentracion: mapConcentracion(d.concentration),
    genero_percibido: null,
    fuente: "scento",
    id_externo: id,
    url_fuente: scentoPageUrl(res.scento_page?.url),
    atribucion: clampTexto(res.cite, LIMITS.imagenAtribucion) ?? ATRIBUCION_PROVEEDOR.scento.texto,
    sugerencias: mapSugerencias(d.wears.seasons, d.wears.hours),
  };
}
