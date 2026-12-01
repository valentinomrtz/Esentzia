import { esImagenes } from "@/lib/i18n/imagenes";
import { cn } from "@/lib/utils";

type Props = {
  /** «Foto: autor, licencia, fuente» (o «Imagen de dominio» en importaciones por URL). */
  texto: string | null | undefined;
  /** Página de origen de la foto (OBF, Commons, Flickr). */
  fuenteUrl?: string | null;
  /** Texto de la licencia. */
  licenciaUrl?: string | null;
  className?: string;
};

const esHttps = (u: string | null | undefined): u is string =>
  typeof u === "string" && u.startsWith("https://");

const linkCls = "hover:text-foreground underline underline-offset-2";

/**
 * Atribución de la imagen con enlaces al origen y a la licencia (lo exigen CC BY, CC BY-SA y
 * Open Beauty Facts). Sin enlaces, muestra solo el texto.
 */
export function ImageAttribution({ texto, fuenteUrl, licenciaUrl, className }: Props) {
  if (!texto) return null;
  const t = esImagenes;
  // Foto de un proveedor con licencia (lleva enlace de origen o de licencia): se recorta y se convierte.
  const esProveedor = esHttps(fuenteUrl) || esHttps(licenciaUrl);
  return (
    <p className={cn("text-muted-foreground text-center text-xs", className)}>
      {texto}
      {esProveedor ? ` ${t.adaptada}` : null}
      {esHttps(fuenteUrl) ? (
        <>
          {" · "}
          <a href={fuenteUrl} target="_blank" rel="noopener noreferrer" className={linkCls}>
            {t.verOrigen}
            <span className="sr-only"> {t.abreNuevaPestana}</span>
          </a>
        </>
      ) : null}
      {esHttps(licenciaUrl) ? (
        <>
          {" · "}
          <a
            href={licenciaUrl}
            target="_blank"
            rel="noopener noreferrer license"
            className={linkCls}
          >
            {t.licencia}
            <span className="sr-only"> {t.abreNuevaPestana}</span>
          </a>
        </>
      ) : null}
    </p>
  );
}
