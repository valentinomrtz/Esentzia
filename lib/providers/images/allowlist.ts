// Lista blanca de dominios desde los que el servidor descarga fotos propuestas (módulo puro).
// Se comprueba al mapear las candidatas y en CADA salto de redirección al descargarlas
// (fetchRemoteImage con `allowHost`), además de la protección SSRF por IP.

/** Hosts exactos permitidos. */
const HOSTS = new Set([
  "images.openbeautyfacts.org", // fotos de Open Beauty Facts
  "upload.wikimedia.org", // Wikimedia Commons vía Openverse
  "live.staticflickr.com", // Flickr vía Openverse
]);

/** Hosts antiguos de Flickr (farm1.staticflickr.com…). */
const FLICKR_FARM = /^farm\d{1,3}\.staticflickr\.com$/;

export function isAllowedImageHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return HOSTS.has(h) || FLICKR_FARM.test(h);
}

/** true si la URL es https, puerto por defecto, sin credenciales y de un host permitido. */
export function isAllowedImageUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  if (url.port && url.port !== "443") return false;
  return isAllowedImageHost(url.hostname);
}
