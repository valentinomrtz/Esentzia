// GET /coleccion/exportar.csv: CSV de la colección activa. Protegido por sesión + allowlist
// (el proxy redirige sin sesión; `withDb` devuelve `unauthorized` si el correo no está permitido).
import { collectionCsv } from "@/lib/export/collection";
import { csvFilename } from "@/lib/export/csv";
import { loadExportRows } from "@/lib/export/load";
import { esExportar } from "@/lib/i18n/exportar";

export async function GET() {
  const res = await loadExportRows();
  if (!res.ok) {
    return new Response(res.unauthorized ? "No autorizado" : esExportar.error, {
      status: res.unauthorized ? 401 : 500,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(collectionCsv(res.rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${csvFilename()}"`,
      "Cache-Control": "no-store",
    },
  });
}
