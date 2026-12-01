// Miniatura de un deseo de una lista compartida. Sirve los bytes desde el bucket privado con
// la clave de servicio, así la URL pública no expone la ruta de Storage (user_id, id de ficha)
// ni una URL firmada reutilizable. Revocar el enlace corta también las imágenes al instante.
import { getSharedImage } from "@/lib/db/shared-wishlist";

const BASE_HEADERS = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};

const ALLOWED_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);

export async function GET(
  _request: Request,
  ctx: RouteContext<"/compartido/[token]/imagen/[clave]">,
) {
  const { token, clave } = await ctx.params;
  let img: Awaited<ReturnType<typeof getSharedImage>> = null;
  try {
    img = await getSharedImage(token, clave);
  } catch {
    img = null;
  }
  if (!img || !ALLOWED_TYPES.has(img.contentType)) {
    return new Response("No encontrado", {
      status: 404,
      headers: { ...BASE_HEADERS, "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(img.body, {
    headers: { ...BASE_HEADERS, "Content-Type": img.contentType },
  });
}
