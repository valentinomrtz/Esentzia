import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";

import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { es } from "@/lib/i18n/es";
import { COLOR_BARRA, SCRIPT_TEMA } from "@/lib/theme/theme";

import "./globals.css";

// Serif editorial para títulos y nombres de perfume. Solo dos pesos para no penalizar la carga.
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: es.app.nombre, template: `%s · ${es.app.nombre}` },
  description: es.app.descripcion,
  applicationName: es.app.nombre,
  appleWebApp: {
    capable: true,
    title: es.app.nombre,
    statusBarStyle: "black-translucent",
    // iOS no usa el manifest para el splash: imagen básica para iPhone de 390x844 (@3x).
    startupImage: [
      {
        url: "/icons/splash-1170x2532.png",
        media:
          "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)",
      },
    ],
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  // Sigue al SO; el script de tema y ThemeToggle lo ajustan si el usuario elige un modo.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: COLOR_BARRA.claro },
    { media: "(prefers-color-scheme: dark)", color: COLOR_BARRA.oscuro },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${cormorant.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        {/* Aplica el tema antes del primer pintado (evita el parpadeo). Cadena constante: estático. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
