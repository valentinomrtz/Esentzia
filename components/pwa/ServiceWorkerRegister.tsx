"use client";

import { useEffect } from "react";

/** Registra el service worker solo en producción (en dev cachearía módulos y estorba al HMR). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // La lista compartida la abren terceros: no se les instala el service worker.
    if (location.pathname.startsWith("/compartido/")) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {});
  }, []);
  return null;
}
