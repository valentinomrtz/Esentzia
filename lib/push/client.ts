// Utilidades puras para el navegador (el entorno se inyecta para poder probarlas).

/** Clave VAPID en base64url → bytes para `pushManager.subscribe({ applicationServerKey })`. */
export function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export type PushSoporte = "soportado" | "ios_sin_instalar" | "no_soportado";

export type EntornoNavegador = {
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
  tieneServiceWorker: boolean;
  tienePushManager: boolean;
  tieneNotification: boolean;
};

/** iPhone o iPad (incluido el iPad que se identifica como Mac de escritorio). */
export function esIOS(e: Pick<EntornoNavegador, "userAgent" | "maxTouchPoints">): boolean {
  return (
    /iPad|iPhone|iPod/.test(e.userAgent) || (/Macintosh/.test(e.userAgent) && e.maxTouchPoints > 1)
  );
}

/**
 * Safari en iOS solo expone Push a la PWA instalada (iOS 16.4+): si es iOS y no está en modo
 * standalone, se pide instalarla en lugar de decir "no soportado".
 */
export function soportePush(e: EntornoNavegador): PushSoporte {
  if (esIOS(e) && !e.standalone) return "ios_sin_instalar";
  return e.tieneServiceWorker && e.tienePushManager && e.tieneNotification
    ? "soportado"
    : "no_soportado";
}
