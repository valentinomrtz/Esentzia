import * as React from "react";

import { cn } from "@/lib/utils";

type ChipProps = Omit<React.ComponentProps<"button">, "type"> & {
  variant?: "default" | "selected";
};

const base =
  "label-caps inline-flex min-h-8 items-center justify-center rounded-full border px-3 py-1 whitespace-nowrap transition-colors";

const variants = {
  default: "border-border bg-transparent text-foreground",
  selected: "border-brass bg-accent text-foreground",
} as const;

/**
 * Etiqueta de perfumería. Con `onClick` actúa como botón toggle (`aria-pressed`);
 * sin él es una etiqueta estática.
 */
function Chip({ className, variant = "default", onClick, children, ...props }: ChipProps) {
  const classes = cn(base, variants[variant], className);

  if (onClick) {
    return (
      <button
        type="button"
        aria-pressed={variant === "selected"}
        onClick={onClick}
        className={cn(
          classes,
          // Área táctil >= 44 px (32 + 2×6) sin agrandar la etiqueta; los contenedores usan gap-y-3 para que no se solapen
          "hover:border-brass relative cursor-pointer before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] disabled:cursor-not-allowed disabled:opacity-60",
        )}
        {...props}
      >
        {children}
      </button>
    );
  }

  return (
    <span data-slot="chip" className={classes}>
      {children}
    </span>
  );
}

export { Chip };
