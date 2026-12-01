import { isNivelBajo } from "@/lib/coleccion/labels";
import { cn } from "@/lib/utils";

type Props = { value: number; label: string; showLabel?: boolean; className?: string };

/** Barra de nivel restante (0-100) con texto accesible; en burdeos si queda poco. */
export function LevelBar({ value, label, showLabel = true, className }: Props) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className={showLabel ? "text-muted-foreground text-sm" : "sr-only"}>{label}</span>
        <span
          className={cn(
            "font-serif text-xl",
            isNivelBajo(v) ? "text-destructive-text" : "text-brass-text",
          )}
        >
          {v} %
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v}
        aria-valuetext={`${v} %`}
        className="bg-secondary h-2 w-full overflow-hidden rounded-full"
      >
        <div
          className={cn("h-full rounded-full", isNivelBajo(v) ? "bg-burgundy" : "bg-brass")}
          style={{ width: `${v}%` }}
        />
      </div>
    </div>
  );
}
