import Link from "next/link";
import { NativeSelect } from "@/components/coleccion/NativeSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hayFiltros, type UsageFilters } from "@/lib/uso/filters";
import { esUso } from "@/lib/i18n/uso";

const t = esUso;

/** Filtros por URL (formulario GET: funciona sin JavaScript). */
export function HistorialFiltros({
  filters,
  perfumes,
}: {
  filters: UsageFilters;
  perfumes: { id: string; label: string }[];
}) {
  return (
    <details
      className="border-border bg-card mb-8 rounded-xl border"
      open={hayFiltros(filters) || undefined}
    >
      <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium">
        {t.filtros}
      </summary>
      <form
        method="get"
        action="/registrar/historial"
        className="grid gap-4 p-4 pt-2 sm:grid-cols-2"
      >
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="f-item">{t.filtroPerfume}</Label>
          <NativeSelect id="f-item" name="item" defaultValue={filters.collectionItemId ?? ""}>
            <option value="">{t.todosPerfumes}</option>
            {perfumes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="f-ocasion">{t.filtroOcasion}</Label>
          <Input
            id="f-ocasion"
            name="ocasion"
            maxLength={40}
            defaultValue={filters.ocasion ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="f-min">{t.filtroValoracion}</Label>
          <NativeSelect id="f-min" name="min" defaultValue={filters.valoracionMin ?? ""}>
            <option value="">{t.cualquierValoracion}</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {t.valoracionMin(n)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="f-desde">{t.filtroDesde}</Label>
          <Input id="f-desde" name="desde" type="date" defaultValue={filters.desde ?? ""} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="f-hasta">{t.filtroHasta}</Label>
          <Input id="f-hasta" name="hasta" type="date" defaultValue={filters.hasta ?? ""} />
        </div>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <Button type="submit">{t.aplicar}</Button>
          {hayFiltros(filters) ? (
            <Button asChild variant="ghost">
              <Link href="/registrar/historial">{t.limpiar}</Link>
            </Button>
          ) : null}
        </div>
      </form>
    </details>
  );
}
