import { cn } from "@/lib/utils";

type WordmarkProps = {
  /** Alto del logotipo en px (el ancho se calcula por proporción). */
  size?: number;
  className?: string;
  /** Si es decorativo (hay un texto visible al lado) se oculta a lectores de pantalla. */
  decorative?: boolean;
};

/* Wordmark reconstruido del original: trazo uniforme, ≡ inicial, Λ final sin travesaño.
   viewBox en coordenadas del original (recortado); color vía currentColor. */
const VB = { x: 324, y: 405, w: 1032, h: 108 };

export function Wordmark({ size = 20, className, decorative = false }: WordmarkProps) {
  const width = (size * VB.w) / VB.h;
  return (
    <svg
      viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
      width={width}
      height={size}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Esentzia"}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
      className={cn("inline-block shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={5.6}
      strokeLinecap="butt"
      strokeLinejoin="miter"
      strokeMiterlimit={10}
    >
      {/* ≡ */}
      <path d="M329 414.5H410M329 459.5H410M329 504.5H410" />
      {/* S */}
      <path d="M541 428C535 419 524 414.5 510 414.5C492 414.5 481 423.5 481 435C481 459 546 451 546 481C546 497 531 504.5 512 504.5C497 504.5 485 499 477 489" />
      {/* E */}
      <path d="M688 414.5H624.5V504.5H688M624.5 459.5H683" />
      {/* N */}
      <path d="M764 504.5V414.5L841 504.5V414.5" />
      {/* T */}
      <path d="M918 414.5H983M950.5 414.5V504.5" />
      {/* Z */}
      <path d="M1041 414.5H1117L1043 504.5H1119" />
      {/* I */}
      <path d="M1190 414.5V504.5" />
      {/* Λ */}
      <path d="M1263 504.5L1306 412L1349 504.5" />
    </svg>
  );
}
