// Botones de compra (§5.6): enlaces de BÚSQUEDA en cada tienda, sin scraping ni precios.
// Para añadir una tienda, añade una entrada a SHOPS con `{q}` donde debe ir el texto codificado.
// Plantillas comprobadas el 2026-11-29 (ver README / informe de la Fase 4).

export type Shop = {
  id: "amazon" | "notino" | "sephora";
  label: string;
  /** URL https con el marcador `{q}`. */
  template: string;
};

export const SHOPS: readonly Shop[] = [
  { id: "amazon", label: "Amazon", template: "https://www.amazon.es/s?k={q}" },
  { id: "notino", label: "Notino", template: "https://www.notino.es/search.asp?exps={q}" },
  { id: "sephora", label: "Sephora", template: "https://www.sephora.es/buscar?q={q}" },
];

/** Etiqueta de afiliado de Amazon (opcional, desactivada por defecto). Valor público. */
export const AMAZON_AFFILIATE_TAG = (process.env.NEXT_PUBLIC_AMAZON_AFFILIATE_TAG ?? "").trim();

const TAG_RE = /^[A-Za-z0-9._-]{1,60}$/;

export function shopSearchText(marca: string, nombre: string): string {
  return `${marca} ${nombre}`.replace(/\s+/g, " ").trim();
}

export type ShopLink = { id: Shop["id"]; label: string; href: string; afiliado: boolean };

/** Enlace de búsqueda de una tienda. `amazonTag` solo afecta a Amazon (y solo si es válida). */
export function buildShopUrl(
  shop: Shop,
  marca: string,
  nombre: string,
  amazonTag: string = AMAZON_AFFILIATE_TAG,
): ShopLink {
  let href = shop.template.replace("{q}", () => encodeURIComponent(shopSearchText(marca, nombre)));
  let afiliado = false;
  if (shop.id === "amazon" && TAG_RE.test(amazonTag)) {
    href += `&tag=${encodeURIComponent(amazonTag)}`;
    afiliado = true;
  }
  return { id: shop.id, label: shop.label, href, afiliado };
}

export function buildShopLinks(
  marca: string,
  nombre: string,
  amazonTag: string = AMAZON_AFFILIATE_TAG,
): ShopLink[] {
  return SHOPS.map((s) => buildShopUrl(s, marca, nombre, amazonTag));
}
