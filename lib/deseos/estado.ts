// Estado de la lista de deseos desde la URL (lógica pura). Valor no válido -> "deseado".
import { ESTADOS_DESEO, type EstadoDeseo } from "@/lib/schemas/enums";

export function parseEstadoDeseo(raw: string | string[] | undefined): EstadoDeseo {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return ESTADOS_DESEO.find((e) => e === v) ?? "deseado";
}
