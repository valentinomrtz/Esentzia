import { cn } from "@/lib/utils";

type Props = { value: number | null | undefined; label: string | null };

/** Escala 1-5 de solo lectura: cinco puntos y su etiqueta en texto. */
export function ScaleMeter({ value, label }: Props) {
  if (!value || !label) return null;
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className={cn("size-2 rounded-full", n <= value ? "bg-brass" : "bg-border")}
          />
        ))}
      </span>
      <span className="text-sm">{label}</span>
    </div>
  );
}
