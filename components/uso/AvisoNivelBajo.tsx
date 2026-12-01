import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { isNivelBajo } from "@/lib/coleccion/labels";
import { listCollection } from "@/lib/db/collection";
import { esUso } from "@/lib/i18n/uso";

const t = esUso;

/** Aviso discreto en Inicio (§5.8): perfumes activos con nivel restante <= 15 %. Sin avisos, no pinta nada. */
export async function AvisoNivelBajo() {
  const res = await listCollection({ estado: "activos" });
  if (!res.ok) return null;
  const bajos = res.data
    .filter((i) => isNivelBajo(i.nivel_restante))
    .sort((a, b) => a.nivel_restante - b.nivel_restante);
  if (bajos.length === 0) return null;
  return (
    <aside
      aria-labelledby="aviso-nivel"
      className="border-border bg-card mt-10 rounded-xl border p-4"
    >
      <h2 id="aviso-nivel" className="flex items-center gap-2 text-sm font-medium">
        <TriangleAlert
          aria-hidden
          strokeWidth={1.5}
          className="text-destructive-text size-4 shrink-0"
        />
        {t.nivelBajoTitulo}
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">{t.nivelBajoTexto}</p>
      <ul className="mt-2">
        {bajos.map((i) => (
          <li key={i.id}>
            <Link
              href={`/coleccion/${i.id}`}
              className="hover:bg-muted/60 -mx-2 flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 text-sm"
            >
              <span className="min-w-0 truncate">
                <span className="label-caps text-muted-foreground">{i.fragrance.marca}</span>{" "}
                <span className="font-serif text-lg">{i.fragrance.nombre}</span>
              </span>
              <span className="text-destructive-text shrink-0 font-serif text-lg">
                {t.nivelBajo(i.nivel_restante)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
