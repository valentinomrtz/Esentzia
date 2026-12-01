import { cn } from "@/lib/utils";

type MonogramProps = {
  size?: number;
  className?: string;
  decorative?: boolean;
};

/* Marca corta: la E inicial del logotipo (tres barras). */
export function Monogram({ size = 24, className, decorative = false }: MonogramProps) {
  return (
    <svg
      viewBox="0 0 80 90"
      width={(size * 80) / 90}
      height={size}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Esentzia"}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
      className={cn("inline-block shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={6}
    >
      <path d="M0 3H80M0 45H80M0 87H80" />
    </svg>
  );
}
