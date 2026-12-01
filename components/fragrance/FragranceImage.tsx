import Image from "next/image";
import { BrandPlaceholder } from "@/components/fragrance/BrandPlaceholder";
import { cn } from "@/lib/utils";
import { esImagenes } from "@/lib/i18n/imagenes";

type Props = {
  /** URL firmada (ver `getSignedImageUrls`). Sin URL se muestra el placeholder de marca. */
  src: string | null | undefined;
  /** `imagen_blur` de la ficha (data URL WebP diminuta). */
  blur?: string | null;
  marca: string;
  nombre?: string;
  /** Atributo `sizes` de next/image. Por defecto: cuadrícula móvil de 2 columnas. */
  sizes?: string;
  /** true solo para la imagen principal visible al cargar (LCP); desactiva lazy. */
  priority?: boolean;
  className?: string;
};

/** Imagen cuadrada del frasco con borde fino; placeholder de marca si no hay imagen. */
export function FragranceImage({
  src,
  blur,
  marca,
  nombre,
  sizes = "(min-width: 1024px) 240px, 50vw",
  priority = false,
  className,
}: Props) {
  if (!src) return <BrandPlaceholder marca={marca} nombre={nombre} className={className} />;

  return (
    <div
      className={cn(
        "bg-secondary border-border relative aspect-square w-full overflow-hidden rounded-lg border",
        className,
      )}
    >
      <Image
        src={src}
        alt={`${esImagenes.altDe} ${marca}${nombre ? ` ${nombre}` : ""}`}
        fill
        sizes={sizes}
        className="object-cover"
        {...(priority
          ? { priority: true, fetchPriority: "high" as const }
          : { loading: "lazy" as const })}
        {...(blur ? { placeholder: "blur" as const, blurDataURL: blur } : {})}
      />
    </div>
  );
}
