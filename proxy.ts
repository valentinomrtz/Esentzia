// Proxy (antes "middleware" en Next < 16): refresca la sesión de Supabase y hace la
// comprobación optimista de acceso. La autorización real se repite en servidor
// (Server Actions / RLS); el proxy no es la única barrera.
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { createShareLookupClient, findActiveShareOwner } from "@/lib/db/share-public";
import { createRateLimiter } from "@/lib/providers/rate-limit";
import { updateSession } from "@/lib/supabase/proxy";

/** Prefijo de la lista de deseos compartida (pública, de solo lectura). */
const SHARE_PREFIX = "/compartido/";

/** Cabeceras de toda respuesta bajo /compartido/: sin caché, sin Referer (el token va en la URL), sin indexar. */
const SHARE_HEADERS: Record<string, string> = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

// Límite por IP en memoria (por instancia; ver lib/providers/rate-limit.ts). Las imágenes van
// aparte: una lista con muchos deseos pide una miniatura por deseo (como mucho
// PUBLIC_WISH_LIMIT = 200 por carga; el navegador las carga en diferido según se ven).
const sharePageLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });
const shareImageLimiter = createRateLimiter({ limit: 200, windowMs: 10 * 60_000 });

/** Rutas accesibles sin sesión. `/estilo` queda PROTEGIDA (decisión T4). */
function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/offline" ||
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/auth" ||
    pathname.startsWith("/auth/") ||
    // Vercel Cron llama sin cookies; cada ruta se protege con `Authorization: Bearer CRON_SECRET`.
    pathname.startsWith("/api/cron/") ||
    // Lista de deseos compartida: el acceso lo decide el token (ver handleShared).
    pathname.startsWith(SHARE_PREFIX)
  );
}

function withShareHeaders<T extends Response>(res: T): T {
  for (const [k, v] of Object.entries(SHARE_HEADERS)) res.headers.set(k, v);
  return res;
}

function clientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || request.headers.get("x-real-ip")?.trim() || "desconocida";
}

/** 404 genérico: el mismo para token mal formado, inexistente o revocado. */
function shareNotFound(request: NextRequest) {
  // Reescribe a una ruta sin página: Next renderiza app/not-found.tsx con estado 404.
  const url = request.nextUrl.clone();
  url.pathname = "/compartido/_/no-encontrado";
  url.search = "";
  return withShareHeaders(NextResponse.rewrite(url, { status: 404 }));
}

/**
 * /compartido/[token] y /compartido/[token]/imagen/[clave]. Sin sesión ni cookies de Supabase.
 * La página comprueba aquí el token para devolver un 404 REAL: con Cache Components la página
 * envía el shell (200) antes de que un notFound() en su interior pueda cambiar el estado.
 * Las imágenes las valida su propio route handler (que sí puede responder 404).
 */
async function handleShared(request: NextRequest): Promise<Response> {
  const parts = request.nextUrl.pathname.slice(SHARE_PREFIX.length).split("/");
  const esImagen = parts.length === 3 && parts[1] === "imagen";
  if (parts.length !== 1 && !esImagen) return shareNotFound(request);

  const limiter = esImagen ? shareImageLimiter : sharePageLimiter;
  if (!limiter.take(clientIp(request))) {
    return withShareHeaders(
      new NextResponse("Demasiadas peticiones. Inténtalo de nuevo en unos minutos.", {
        status: 429,
        headers: { "Retry-After": "600", "Content-Type": "text/plain; charset=utf-8" },
      }),
    );
  }

  if (!esImagen) {
    let owner: Awaited<ReturnType<typeof findActiveShareOwner>>;
    try {
      owner = await findActiveShareOwner(createShareLookupClient(), parts[0]);
    } catch {
      owner = { ok: false };
    }
    if (!owner.ok) {
      return withShareHeaders(new NextResponse(null, { status: 503 }));
    }
    if (!owner.userId) return shareNotFound(request);
  }
  return withShareHeaders(NextResponse.next());
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith(SHARE_PREFIX)) return handleShared(request);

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
