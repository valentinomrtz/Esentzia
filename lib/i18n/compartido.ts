/** Página pública /compartido/[token]: lista de deseos compartida (solo lectura). */
export const esCompartido = {
  tituloPagina: "Lista de deseos compartida",
  titulo: "Lista de deseos",
  subtitulo: "Perfumes que a esta persona le gustaría tener.",
  vacioTitulo: "Esta lista está vacía por ahora",
  vacioTexto: "Vuelve más adelante: puede que añada algún perfume.",
  errorTitulo: "No hemos podido cargar la lista",
  errorTexto: "Inténtalo de nuevo en unos segundos.",
  hechoCon: "Hecho con",
  totalDeseos: (n: number) => (n === 1 ? "1 perfume" : `${n} perfumes`),
} as const;
