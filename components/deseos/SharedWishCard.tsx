import Image from "next/image";

import { BrandPlaceholder } from "@/components/fragrance/BrandPlaceholder";
import { ImageAttribution } from "@/components/fragrance/ImageAttribution";
import { ShopButtons } from "@/components/deseos/ShopButtons";
import { Card, CardContent } from "@/components/ui/card";
import type { PublicWish } from "@/lib/db/share-public";
import { esImagenes } from "@/lib/i18n/imagenes";

/**
 * Tarjeta de un deseo en la página pública. Recibe SOLO `PublicWish` (marca, nombre, imagen y
 * atribución de la imagen): no puede mostrar nada más aunque quisiera. Los enlaces de la
 * atribución ya llegan validados como https (toPublicWish); ImageAttribution vuelve a exigirlo.
 */
export function SharedWishCard({ wish }: { wish: PublicWish }) {
  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex gap-4">
          <div className="w-20 shrink-0 sm:w-24">
            {wish.imagen ? (
              <div className="bg-secondary border-border relative aspect-square w-full overflow-hidden rounded-lg border">
                {/* Sin optimizar: /_next/image cachearía la miniatura más allá de la revocación. */}
                <Image
                  src={wish.imagen}
                  alt={`${esImagenes.altDe} ${wish.marca} ${wish.nombre}`}
                  fill
                  sizes="96px"
                  unoptimized
                  loading="lazy"
                  className="object-cover"
                />
              </div>
            ) : (
              <BrandPlaceholder marca={wish.marca} nombre={wish.nombre} />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="label-caps text-brass-text truncate">{wish.marca}</p>
            <h2 className="font-serif text-2xl leading-tight font-medium">{wish.nombre}</h2>
          </div>
        </div>
        {wish.imagen && wish.atribucion ? (
          <ImageAttribution
            texto={wish.atribucion.texto}
            fuenteUrl={wish.atribucion.fuenteUrl}
            licenciaUrl={wish.atribucion.licenciaUrl}
            className="text-left"
          />
        ) : null}
        <ShopButtons marca={wish.marca} nombre={wish.nombre} />
      </CardContent>
    </Card>
  );
}
