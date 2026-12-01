// Proxy (antes "middleware" en Next < 16): refresca la sesión de Supabase y hace la
// comprobación optimista de acceso. La autorización real se repite en servidor
// (Server Actions / RLS); el proxy no es la única barrera.
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

/** Rutas accesibles sin sesión. `/estilo` queda PROTEGIDA (decisión T4). */
function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/offline" ||
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/auth" ||
    pathname.startsWith("/auth/") ||
    // Vercel Cron llama sin cookies; cada ruta se protege con `Authorization: Bearer CRON_SECRET`.
    pathname.startsWith("/api/cron/")
  );
}

export async function proxy(request: NextRequest) {
  const { response, isAuthenticated, applyTo } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  if (!isAuthenticated && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    return applyTo(NextResponse.redirect(url));
  }

  if (isAuthenticated && (pathname === "/login" || pathname.startsWith("/login/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return applyTo(NextResponse.redirect(url));
  }

  return response;
}

export const config = {
  matcher: [
    // Todo salvo estáticos, optimizador de imágenes, favicon, PWA (manifest, sw, iconos)
    // y archivos de imagen servidos desde /public.
    "/((?!_next/static|_next/image|favicon\\.ico|manifest\\.webmanifest|sw\\.js|workbox-.*|icons/|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
