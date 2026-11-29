import type { NextConfig } from "next";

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
};

export default nextConfig;
