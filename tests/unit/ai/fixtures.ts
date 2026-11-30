// Datos de prueba del recomendador (sin red ni BD).
import type { UsoContexto } from "@/lib/ai/context";
import type { CollectionItemWithFragrance } from "@/lib/types";

let n = 0;
export const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;

export function item(
  over: Partial<CollectionItemWithFragrance> & { marca?: string; nombre?: string } = {},
): CollectionItemWithFragrance {
  n += 1;
  const id = over.id ?? uuid(n);
  const { marca = `Marca ${n}`, nombre = `Perfume ${n}`, ...rest } = over;
  return {
    id,
    user_id: uuid(9999),
    fragrance_id: uuid(5000 + n),
    tamano_ml: 100,
    fecha_compra: null,
    nivel_restante: 80,
    valoracion_personal: 4,
    nota_personal: null,
    longevidad_percibida: 3,
    proyeccion_percibida: 3,
    etiquetas_estacion: ["otono"],
    etiquetas_momento: ["noche"],
    etiquetas_ocasion: ["cena"],
    activo: true,
    creado_en: "2026-01-01T00:00:00Z",
    actualizado_en: "2026-01-01T00:00:00Z",
    ...rest,
    fragrance: {
      id: uuid(5000 + n),
      user_id: uuid(9999),
      marca,
      nombre,
      anio: null,
      perfumista: null,
      familia_olfativa: "amaderados",
      acordes: ["amaderado", "ámbar"],
      notas_salida: ["bergamota"],
      notas_corazon: ["lavanda"],
      notas_fondo: ["vainilla"],
      concentracion: "edp",
      genero_percibido: null,
      imagen_path: null,
      imagen_thumb_path: null,
      imagen_origen: null,
      imagen_atribucion: null,
      fuente: "manual",
      id_externo: null,
      creado_en: "2026-01-01T00:00:00Z",
      actualizado_en: "2026-01-01T00:00:00Z",
      ...(over.fragrance ?? {}),
    } as CollectionItemWithFragrance["fragrance"],
  } as CollectionItemWithFragrance;
}

export function uso(collection_item_id: string, fecha: string, over: Partial<UsoContexto> = {}) {
  return {
    collection_item_id,
    fecha,
    ocasion_texto: "trabajo",
    valoracion_del_dia: 4,
    nota: null,
    clima: null,
    ...over,
  } satisfies UsoContexto;
}
