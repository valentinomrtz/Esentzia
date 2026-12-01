import type { NextConfig } from "next";

// Host de Supabase Storage derivado de NEXT_PUBLIC_SUPABASE_URL (sin hardcodear el ref).
// Si no está definida en build, se admite cualquier proyecto *.supabase.co.
function supabaseHost(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return "*.supabase.co";
  }
}

const nextConfig: NextConfig = {
  // Valores del scaffold de create-next-app (Next 16): Cache Components y Tailwind 4 vía Turbopack.
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    // Vercel limita el cuerpo de las funciones a 4,5 MB: subir más no serviría. El cliente reduce
    // las imágenes grandes antes de enviarlas (ImagePicker); por defecto Next admite solo 1 MB.
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  async headers() {
    return [
      {
        // Cabeceras de seguridad básicas para todas las rutas. Sin CSP estricta a propósito: Next
        // inyecta scripts en línea (hidratación, PPR) y exigiría nonces por petición, lo que
        // obliga a renderizado dinámico total; además las imágenes y la API son de Supabase.
        // El equivalente de `frame-ancestors 'none'` se cubre con X-Frame-Options.
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            // `camera=(self)`: ImagePicker usa <input capture> para fotografiar el frasco.
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()",
          },
        ],
      },
      {
        // El SW no debe quedar en la caché HTTP del navegador: así las versiones nuevas se detectan.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  images: {
    // URLs firmadas del bucket privado (llevan ?token=..., por eso no se fija `search`).
    remotePatterns: [
      {
        protocol: "https",
        hostname: supabaseHost(),
        pathname: "/storage/v1/object/sign/fragrance-images/**",
      },
    ],
  },
};

export default nextConfig;
