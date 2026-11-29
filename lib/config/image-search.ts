// Búsqueda de imágenes del frasco en una pestaña nueva (sin API ni scraping: solo un enlace).
// Para añadir otro buscador o tienda, añade una entrada a IMAGE_SEARCH_TEMPLATES con `{q}` donde
// debe ir el texto codificado. La primera entrada es la que usa el botón "Buscar imagen".

export type ImageSearchTemplate = {
  id: string;
  label: string;
  /** URL https con el marcador `{q}`. */
  template: string;
};

export const IMAGE_SEARCH_TEMPLATES: readonly ImageSearchTemplate[] = [
  {
    id: "google",
    label: "Google Imágenes",
    template: "https://www.google.com/search?tbm=isch&q={q}",
  },
];

export const DEFAULT_IMAGE_SEARCH = IMAGE_SEARCH_TEMPLATES[0]!;

/** "marca nombre perfume" con espacios normalizados. */
export function imageSearchText(marca: string, nombre: string): string {
  return `${marca} ${nombre} perfume`.replace(/\s+/g, " ").trim();
}

/** Monta la URL de búsqueda con el texto codificado (`&`, `#`, acentos y espacios incluidos). */
export function buildImageSearchUrl(
  marca: string,
  nombre: string,
  template: ImageSearchTemplate = DEFAULT_IMAGE_SEARCH,
): string {
  return template.template.replace("{q}", () => encodeURIComponent(imageSearchText(marca, nombre)));
}
