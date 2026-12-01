export const esTema = {
  grupo: "Apariencia",
  sistema: "Automático",
  claro: "Claro",
  oscuro: "Oscuro",
  /** Botón de ciclo: describe el estado actual y la acción. */
  ciclo: (actual: string, siguiente: string) => `Apariencia: ${actual}. Cambiar a ${siguiente}`,
} as const;
