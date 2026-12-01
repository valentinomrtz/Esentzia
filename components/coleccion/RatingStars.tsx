import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { esColeccion } from "@/lib/i18n/coleccion";

type Props = { value: number | null | undefined; size?: "sm" | "md"; className?: string };

/** Valoración 1-5 de solo lectura (cinco estrellas de línea fina, rellenas en latón). */
export function RatingStars({ value, size = "sm", className }: Props) {
  if (!value) {
    return (
      <span className={cn("text-muted-foreground text-xs", className)}>
        {esColeccion.sinValorar}
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label={esColeccion.valoracionAria(value)}
      className={cn("inline-flex items-center gap-0.5", className)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          strokeWidth={1.5}
          className={cn(
            size === "sm" ? "size-3.5" : "size-5",
            n <= value ? "fill-brass text-brass" : "text-border",
          )}
        />
      ))}
    </span>
  );
}
