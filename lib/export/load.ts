// Carga la colección activa + usos para exportar (sesión + allowlist vía withDb).
import "server-only";
import { listCollection } from "@/lib/db/collection";
import { usageStats } from "@/lib/db/usage";
import { buildExportRows, type ExportRow, type UsageSummary } from "./collection";

export type ExportLoad = { ok: true; rows: ExportRow[] } | { ok: false; unauthorized: boolean };

export async function loadExportRows(): Promise<ExportLoad> {
  const [col, usage] = await Promise.all([listCollection({ estado: "activos" }), usageStats()]);
  if (!col.ok) return { ok: false, unauthorized: col.code === "unauthorized" };
  if (!usage.ok) return { ok: false, unauthorized: usage.code === "unauthorized" };
  const map = new Map<string, UsageSummary>(
    usage.data.map((s) => [s.collection_item_id, { usos: s.usos, ultimo_uso: s.ultimo_uso }]),
  );
  return { ok: true, rows: buildExportRows(col.data, map) };
}
