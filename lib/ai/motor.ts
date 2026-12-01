// Quién respondió una consulta, deducido del `modelo` guardado en el historial.
export type Motor = "reglas" | "claude" | "gemini";

export const motorDeModelo = (modelo: string | null | undefined): Motor =>
  modelo === "reglas" ? "reglas" : modelo?.startsWith("gemini") ? "gemini" : "claude";
