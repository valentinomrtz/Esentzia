import type { MetadataRoute } from "next";

import { es } from "@/lib/i18n/es";

// Colores = tokens de app/globals.css (--background).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: es.app.nombre,
    short_name: es.app.nombre,
    description: es.app.descripcion,
    lang: "es",
    dir: "ltr",
    display: "standalone",
    orientation: "portrait",
    start_url: "/",
    scope: "/",
    background_color: "#0f0d0b",
    theme_color: "#0f0d0b",
    categories: ["lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
