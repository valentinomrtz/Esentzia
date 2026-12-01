import { cn } from "@/lib/utils";
import { esFicha } from "@/lib/i18n/ficha";

type Props = {
  salida: readonly string[];
  corazon: readonly string[];
  fondo: readonly string[];
};

// Degradado tonal sutil de arriba (ligero) a abajo (profundo), solo con tokens de latón.
const NIVELES = [
  { key: "salida", tone: "bg-brass/10", width: "sm:w-[76%]" },
  { key: "corazon", tone: "bg-brass/20", width: "sm:w-[88%]" },
  { key: "fondo", tone: "bg-brass/30", width: "sm:w-full" },
] as const;

/**
 * Pirámide olfativa: tres niveles apilados que se ensanchan hacia el fondo. Lista semántica
 * (`ol`) con un encabezado por nivel; los niveles sin notas se omiten.
 */
export function OlfactoryPyramid({ salida, corazon, fondo }: Props) {
  const notas = { salida, corazon, fondo };
  const niveles = NIVELES.filter((n) => notas[n.key].length > 0);
  if (niveles.length === 0) {
    return <p className="text-muted-foreground text-sm">{esFicha.piramideVacia}</p>;
  }
  return (
    <ol aria-label={esFicha.piramide} className="flex flex-col items-center gap-1.5">
      {niveles.map((n) => (
        <li
          key={n.key}
          className={cn(
            "border-brass/30 w-full rounded-lg border px-5 py-4 text-center",
            n.tone,
            n.width,
          )}
        >
          <h3 className="label-caps text-brass-text">{esFicha[n.key]}</h3>
          <p className="text-foreground/80 mt-0.5 text-xs">{esFicha[`${n.key}Ayuda`]}</p>
          <ul className="mt-3 flex flex-wrap justify-center gap-1.5">
            {notas[n.key].map((nota) => (
              <li
                key={nota}
                className="label-caps border-border bg-background/70 inline-flex min-h-8 items-center rounded-full border px-3 py-1"
              >
                {nota}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
