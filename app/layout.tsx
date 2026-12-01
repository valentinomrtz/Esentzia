import type { Metadata, Viewport } from "next";
import { Inter, Jost } from "next/font/google";

import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { es } from "@/lib/i18n/es";

import "./globals.css";

const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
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
  themeColor: "#0f0d0b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      style={{ colorScheme: "dark" }}
      className={`${jost.variable} ${inter.variable}`}
    >
      <body className="min-h-dvh">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
