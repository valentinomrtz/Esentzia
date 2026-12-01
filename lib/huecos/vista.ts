// Lógica pura de la pantalla de huecos (sin React ni red): formato y entradas de formulario.
import { esHuecos } from "@/lib/i18n/huecos";
import type { FamiliaSlug } from "@/lib/providers/families";

export type Presupuesto = { min: number; max: number };

const eur = (n: number) => Math.round(n).toLocaleString("es-ES", { maximumFractionDigits: 0 });

/** "≈ 80–120 € · estimación". Nunca presenta el precio como dato real. */
export function formatearPresupuesto(p: Presupuesto | null | undefined): string {
  if (!p) return esHuecos.precioSinEstimar;
  const min = Math.min(p.min, p.max);
  const max = Math.max(p.min, p.max);
  const rango = Math.round(min) === Math.round(max) ? eur(max) : `${eur(min)}–${eur(max)}`;
  return esHuecos.precioEstimacion(rango);
}

/** Motivo para la lista de deseos: motivo de la familia + por qué encaja (≤ 600). */
export function motivoParaDeseos(motivoFamilia: string, porQueEncaja: string, max = 600): string {
  const txt = `${motivoFamilia.trim()} ${porQueEncaja.trim()}`.trim();
  return txt.length <= max ? txt : `${txt.slice(0, max - 1).trimEnd()}…`;
}

export type FiltrosForm = {
  presupuesto: string;
  tipo: string;
  intensidad: string;
  familia: string;
  comentario: string;
};

export const PRESUPUESTO_DEFECTO = 150;

/** Estado del formulario → argumento de `pedirSugerencias`. Presupuesto vacío/inválido → null. */
export function filtrosDesdeForm(f: FiltrosForm) {
  const n = Number.parseInt(f.presupuesto, 10);
  const presupuesto = Number.isFinite(n) ? Math.min(2000, Math.max(10, n)) : null;
  const tipo = f.tipo === "diseñador" || f.tipo === "nicho" ? f.tipo : "ambos";
  const intensidad =
    f.intensidad === "mas_fresco" || f.intensidad === "mas_denso" ? f.intensidad : "indiferente";
  const comentario = f.comentario.trim().slice(0, 300);
  return {
    presupuesto_max_eur: presupuesto,
    tipo,
    intensidad,
    familia_slug: (f.familia || null) as FamiliaSlug | null,
    comentario: comentario || null,
  } as const;
}

export function resumenCobertura(cubiertas: number, total: number): string {
  return esHuecos.coberturaResumen(cubiertas, total);
}
