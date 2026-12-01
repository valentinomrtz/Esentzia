import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildShopLinks } from "@/lib/config/shops";
import { cn } from "@/lib/utils";
import { esLista } from "@/lib/i18n/lista";

const t = esLista;

/**
 * Botones "Buscar en tiendas" (§5.6): enlaces de búsqueda a Amazon, Notino y Sephora en
 * pestaña nueva. Si hay etiqueta de afiliado de Amazon, el enlace lo indica de forma visible.
 * Reutilizable (deseos y, en la Fase 5, huecos). `amazonTag` solo se pasa en tests.
 */
export function ShopButtons({
  marca,
  nombre,
  amazonTag,
  className,
}: {
  marca: string;
  nombre: string;
  amazonTag?: string;
  className?: string;
}) {
  const links = buildShopLinks(marca, nombre, amazonTag);
  const hayAfiliado = links.some((l) => l.afiliado);
  return (
    <div className={cn("space-y-2", className)}>
      <p className="label-caps text-muted-foreground">{t.comprarEn}</p>
      <ul className="flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.id}>
            <Button asChild variant="outline" className="min-h-11">
              <a href={l.href} target="_blank" rel="noopener noreferrer">
                {l.label}
                {l.afiliado ? <span className="text-muted-foreground"> · {t.afiliado}</span> : null}
                <ExternalLink aria-hidden strokeWidth={1.5} />
                <span className="sr-only"> ({t.abreNueva})</span>
              </a>
            </Button>
          </li>
        ))}
      </ul>
      {hayAfiliado ? <p className="text-muted-foreground text-xs">{t.afiliadoAyuda}</p> : null}
    </div>
  );
}
