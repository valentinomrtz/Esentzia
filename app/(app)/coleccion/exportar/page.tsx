import type { Metadata } from "next";
import { ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { Wordmark } from "@/components/brand/Wordmark";
import { Button } from "@/components/ui/button";
import { exportTotals, type ExportRow } from "@/lib/export/collection";
import { loadExportRows } from "@/lib/export/load";
import { es } from "@/lib/i18n/es";

import { PrintButton } from "./PrintButton";

export const metadata: Metadata = { title: es.exportar.titulo };

// Vista imprimible: en papel se oculta la navegación y se fuerza tinta sobre blanco en ambos temas.
const PRINT_CSS = `
@media print {
  @page { margin: 14mm; }
  html, body { background: #fff !important; color: #111 !important; }
  aside, nav, body header.fixed, .no-print { display: none !important; }
  main { max-width: none !important; padding: 0 !important; margin: 0 !important; }
  .export-sheet, .export-sheet * {
    color: #111 !important;
    background: transparent !important;
    border-color: #bbb !important;
    box-shadow: none !important;
  }
  .export-sheet .export-muted { color: #555 !important; }
  .export-sheet li { break-inside: avoid; }
}
`;

const fechaLarga = new Intl.DateTimeFormat("es-ES", { dateStyle: "long" });
const fechaCorta = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium" });
const num = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

function fmtFecha(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : fechaCorta.format(d);
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Exportar />
    </Suspense>
  );
}

async function Exportar() {
  const t = es.exportar;
  const res = await loadExportRows();
  const rows = res.ok ? res.rows : [];
  const totals = exportTotals(rows);

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="no-print mb-6">
        <Link
          href="/coleccion"
          className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1.5 text-sm"
        >
          <ArrowLeft aria-hidden className="size-4" strokeWidth={1.5} />
          {es.coleccion.titulo}
        </Link>
      </div>

      <div className="no-print mb-8 flex flex-col gap-4">
        <div>
          <h1 className="font-serif text-4xl leading-tight font-medium tracking-tight md:text-5xl">
            {t.titulo}
          </h1>
          <p className="text-muted-foreground mt-2 text-base">{t.subtitulo}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <PrintButton />
          <Button asChild variant="outline">
            <a href="/coleccion/exportar.csv" download>
              <Download aria-hidden strokeWidth={1.5} />
              {t.descargarCsv}
            </a>
          </Button>
        </div>
        <p className="text-muted-foreground text-xs">{t.ayudaPdf}</p>
      </div>

      {!res.ok ? (
        <p role="alert" className="text-destructive-text text-sm">
          {t.error}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t.vacio}</p>
      ) : (
        <article className="export-sheet">
          <header className="border-border mb-5 flex flex-col gap-3 border-b pb-4">
            <div className="flex items-end justify-between gap-4">
              <Wordmark size={14} className="text-brass-light" />
              <p className="export-muted text-muted-foreground text-xs">
                {fechaLarga.format(new Date())}
              </p>
            </div>
            <h2 className="font-serif text-2xl font-medium">{es.coleccion.titulo}</h2>
            <dl className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
              <Total label={t.totalPerfumes} value={String(totals.perfumes)} />
              <Total
                label={t.totalMl}
                value={totals.ml > 0 ? `${num.format(totals.ml)} ml` : t.sinDatos}
              />
              <Total
                label={t.valoracionMedia}
                value={
                  totals.valoracionMedia === null
                    ? t.sinDatos
                    : `${num.format(totals.valoracionMedia)} / 5`
                }
              />
            </dl>
          </header>

          <ul className="divide-border divide-y">
            {rows.map((r, i) => (
              <Entrada key={i} r={r} />
            ))}
          </ul>
        </article>
      )}
    </>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <dt className="export-muted text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function Entrada({ r }: { r: ExportRow }) {
  const t = es.exportar;
  const datos = [
    r.concentracion,
    r.familia,
    r.tamanoMl ? `${num.format(r.tamanoMl)} ml` : "",
    `${t.nivel} ${r.nivel} %`,
    r.valoracion ? `${r.valoracion}/5` : "",
    r.compra ? `${t.compra} ${fmtFecha(r.compra)}` : "",
  ].filter(Boolean);
  const etiquetas = [r.ocasiones, r.estaciones, r.momentos].filter(Boolean).join(" · ");
  const notas = [
    r.salida && `${t.salida}: ${r.salida}`,
    r.corazon && `${t.corazon}: ${r.corazon}`,
    r.fondo && `${t.fondo}: ${r.fondo}`,
  ].filter(Boolean);
  const usos = r.usos
    ? `${t.usos(r.usos)}${r.ultimoUso ? ` · ${t.ultimoUso.toLowerCase()} ${fmtFecha(r.ultimoUso)}` : ""}`
    : "";

  return (
    <li className="py-3 text-sm">
      <p className="font-medium">
        <span className="export-muted text-muted-foreground font-normal">{r.marca}</span> {r.nombre}
      </p>
      <p className="export-muted text-muted-foreground mt-0.5 text-xs">{datos.join(" · ")}</p>
      {notas.length > 0 && (
        <p className="export-muted text-muted-foreground mt-0.5 text-xs">{notas.join(" | ")}</p>
      )}
      {(etiquetas || usos) && (
        <p className="export-muted text-muted-foreground mt-0.5 text-xs">
          {[etiquetas, usos].filter(Boolean).join(" — ")}
        </p>
      )}
    </li>
  );
}
