"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  /** Nombre del campo del formulario (valor "" = sin indicar). */
  name: string;
  legend: string;
  value: number | null;
  onChange: (value: number | null) => void;
  /** Texto de cada punto de la escala (1..5); también es la etiqueta accesible. */
  labelFor: (n: number) => string;
  emptyLabel: string;
  variant?: "stars" | "numbers";
  error?: string;
  errorId?: string;
};

const POINTS = [1, 2, 3, 4, 5] as const;
const FOCUS_RING =
  "peer-focus-visible:outline-ring pointer-events-none absolute inset-0 rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2";

/**
 * Escala 1-5 accesible: un grupo de radios nativos (teclado con flechas) con aspecto de
 * estrellas o de números. Incluye "sin indicar" y muestra el texto de la opción elegida.
 */
export function ChoiceScale({
  name,
  legend,
  value,
  onChange,
  labelFor,
  emptyLabel,
  variant = "numbers",
  error,
  errorId,
}: Props) {
  return (
    <fieldset
      className="space-y-2"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
    >
      <legend className="mb-2 text-sm leading-none font-medium">{legend}</legend>
      <div className="flex flex-wrap items-center gap-1">
        {POINTS.map((n) => {
          const checked = value === n;
          const filled = variant === "stars" ? value !== null && n <= value : checked;
          return (
            <label
              key={n}
              className={cn(
                "relative flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors",
                variant === "numbers" &&
                  cn(
                    "border text-sm font-medium",
                    checked
                      ? "border-brass bg-accent text-foreground"
                      : "border-border text-muted-foreground hover:border-brass",
                  ),
                variant === "stars" && "hover:bg-muted",
              )}
            >
              <input
                type="radio"
                name={name}
                value={n}
                checked={checked}
                onChange={() => onChange(n)}
                aria-label={labelFor(n)}
                className="peer sr-only"
              />
              {variant === "stars" ? (
                <Star
                  aria-hidden
                  strokeWidth={1.5}
                  className={cn(
                    "size-6 transition-colors",
                    filled ? "fill-brass text-brass" : "text-muted-foreground",
                  )}
                />
              ) : (
                <span aria-hidden>{n}</span>
              )}
              <span className={FOCUS_RING} />
            </label>
          );
        })}
        <label className="text-muted-foreground relative ml-1 flex min-h-11 cursor-pointer items-center rounded-full px-3 text-sm underline-offset-4 hover:underline">
          <input
            type="radio"
            name={name}
            value=""
            checked={value === null}
            onChange={() => onChange(null)}
            className="peer sr-only"
          />
          <span className={cn(value === null && "text-foreground font-medium")}>{emptyLabel}</span>
          <span className={FOCUS_RING} />
        </label>
      </div>
      <p className="text-muted-foreground min-h-5 text-sm" aria-live="polite">
        {value ? labelFor(value) : ""}
      </p>
      {error ? (
        <p id={errorId} role="alert" className="text-destructive-text text-sm">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
