// Recomendador por reglas: sin IA, sin red y gratis. Devuelve la misma forma de respuesta que
// el de Claude (`RecomendacionRespuesta`), así que la interfaz y el historial no cambian.
import type { UsoContexto } from "@/lib/ai/context";
import type { RecomendacionRespuesta } from "@/lib/ai/schemas";
import { hoyMadrid } from "@/lib/fecha";
import type { CollectionItemWithFragrance } from "@/lib/types";
import {
  advertencia,
  comentarioGeneral,
  fraseEleccion,
  justificacionNotas,
  justificacionPersonal,
} from "./explain";
import { parseSituacion } from "./parse";
import { puntuarColeccion, type Puntuado } from "./score";

export const REGLAS_VERSION = "reglas.v1";
export const MODELO_REGLAS = "reglas";
/** Puntuación mínima (0-100) para considerar que un perfume encaja bien. */
export const UMBRAL_ENCAJE = 50;
export const MAX_RECOMENDADAS = 4;
/** Cuántos "más cercanos" se muestran cuando nada supera el umbral. */
export const MAX_CERCANOS = 3;

export type ContextoReglas = {
  items: readonly CollectionItemWithFragrance[];
  usos: readonly UsoContexto[];
  now: Date;
};

export function recommendByRules(
  situacion: string,
  contexto: ContextoReglas,
  opciones: { aviso?: string } = {},
): RecomendacionRespuesta {
  const senales = parseSituacion(situacion, contexto.now);
  const hoy = hoyMadrid(contexto.now);
  const puntuados = puntuarColeccion(contexto.items, contexto.usos, senales, hoy);
  // Los frascos vacíos nunca se aprueban y van al final, para no recomendarlos si hay otros.
  const vacio = (p: Puntuado) => p.item.nivel_restante <= 0;
  const ranking = [...puntuados.filter((p) => !vacio(p)), ...puntuados.filter(vacio)];
  const seedBase = `${senales.texto}|${hoy}`;

  const aprobados = ranking.filter((p) => p.puntuacion >= UMBRAL_ENCAJE && !vacio(p));
  const sinEncaje = contexto.items.length < 2 || aprobados.length === 0;

  let elegidos: Puntuado[];
  if (sinEncaje) elegidos = ranking.slice(0, MAX_CERCANOS);
  else {
    elegidos = aprobados.slice(0, MAX_RECOMENDADAS);
    // Siempre al menos dos opciones; la segunda puede quedar por debajo del umbral.
    if (elegidos.length < 2 && ranking[1]) elegidos = [ranking[0]!, ranking[1]];
  }

  const recomendaciones = elegidos.map((p) => {
    const seed = `${p.item.id}|${seedBase}`;
    return {
      collection_item_id: p.item.id,
      puntuacion_encaje: p.puntuacion,
      justificacion_notas: justificacionNotas(p, senales, seed),
      justificacion_personal: justificacionPersonal(p, senales, seed),
      advertencia: advertencia(p),
    };
  });

  const mejor = elegidos[0];
  return {
    recomendaciones,
    eleccion_final:
      !sinEncaje && mejor
        ? {
            collection_item_id: mejor.item.id,
            frase: fraseEleccion(mejor, `${mejor.item.id}|${seedBase}`),
          }
        : null,
    sin_encaje_bueno: sinEncaje,
    comentario_general: comentarioGeneral({
      s: senales,
      sinEncaje,
      totalItems: contexto.items.length,
      seed: seedBase,
      aviso: opciones.aviso,
    }),
  };
}
