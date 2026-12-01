import { cn } from "@/lib/utils";
import { esImagenes } from "@/lib/i18n/imagenes";

// Ruido SVG muy suave (feTurbulence) como textura; se superpone con opacidad baja.
const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .45 0 0 0 0 .4 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

type Props = {
  marca: string;
  nombre?: string;
  className?: string;
};

/** Perfume sin imagen: inicial de la marca en serif dorada sobre fondo texturizado (marfil o carbón según el tema). */
export function BrandPlaceholder({ marca, nombre, className }: Props) {
  const inicial = (marca.trim().match(/\p{L}|\p{N}/u)?.[0] ?? "·").toUpperCase();
  const etiqueta = `${esImagenes.inicialDe} ${marca}${nombre ? ` ${nombre}` : ""}`;

  return (
    <div
      role="img"
      aria-label={etiqueta}
      className={cn(
        "border-border relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border bg-[radial-gradient(ellipse_at_30%_20%,var(--placeholder-from),var(--placeholder-to)_70%)]",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.1]"
        style={{ backgroundImage: NOISE }}
      />
      <span
        aria-hidden
        className="text-brass-text relative font-serif text-[min(34vw,7rem)] leading-none font-medium select-none"
      >
        {inicial}
      </span>
    </div>
  );
}
