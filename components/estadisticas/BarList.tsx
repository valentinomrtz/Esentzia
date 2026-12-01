import Link from "next/link";

export type BarRow = {
  key: string;
  label: string;
  sublabel?: string;
  value: number;
  /** Texto del valor (siempre visible: el dato no depende solo del color). */
  valueText: string;
  href?: string;
};

type BarListProps = {
  rows: readonly BarRow[];
  ariaLabel: string;
  /** Máximo de la escala; por defecto el mayor valor. Una sola serie, un solo tono (dorado). */
  max?: number;
};

/** Barras finas en HTML/CSS: etiqueta, barra dorada con extremo redondeado y valor en texto. */
export function BarList({ rows, ariaLabel, max }: BarListProps) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul aria-label={ariaLabel} className="space-y-4">
      {rows.map((r) => {
        const pct = r.value > 0 ? Math.max(2, Math.round((r.value / top) * 100)) : 0;
        const head = (
          <>
            <span className="min-w-0 truncate text-sm">
              {r.sublabel ? (
                <span className="label-caps text-muted-foreground mr-1.5">{r.sublabel}</span>
              ) : null}
              {r.label}
            </span>
            <span className="text-foreground shrink-0 text-sm tabular-nums">{r.valueText}</span>
          </>
        );
        return (
          <li key={r.key}>
            {r.href ? (
              <Link
                href={r.href}
                className="hover:text-brass-light flex min-h-11 items-center justify-between gap-3 rounded-sm"
              >
                {head}
              </Link>
            ) : (
              <div className="flex items-baseline justify-between gap-3">{head}</div>
            )}
            <div
              aria-hidden
              className={`bg-muted ${r.href ? "-mt-1" : "mt-1.5"} h-1.5 w-full overflow-hidden rounded-full`}
            >
              <div
                className="bg-brass h-full rounded-r-full motion-safe:transition-[width]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
