"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Camera, ImagePlus, Link2, Search, Trash2 } from "lucide-react";
import {
  buscarFotosFragancia,
  importFragranceImageFromUrl,
  removeFragranceImage,
  uploadFragranceImage,
  usarFotoPropuesta,
} from "@/app/(app)/coleccion/image-actions";
import { FragranceImage } from "@/components/fragrance/FragranceImage";
import { ImageAttribution } from "@/components/fragrance/ImageAttribution";
import { PhotoSuggestions } from "@/components/fragrance/PhotoSuggestions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { esImagenes } from "@/lib/i18n/imagenes";
import { esComun } from "@/lib/i18n/comun";
import { MAX_IMAGE_BYTES } from "@/lib/images/limits";
import type { Candidata } from "@/lib/providers/images/schema";

/** Vercel rechaza peticiones de más de 4,5 MB: se reduce en el cliente antes de subir. */
const MAX_UPLOAD_BYTES = 4.5 * 1024 * 1024;
const RESIZE_SIDE = 2000;
const RESIZE_QUALITY = 0.85;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const t = esImagenes;

/**
 * Reduce una imagen grande (lado máx. 2000 px, JPEG/WebP al 85 %), respetando la orientación EXIF.
 * Devuelve el original si no se puede o si el resultado no es más pequeño.
 */
async function shrinkImage(file: File): Promise<File> {
  if (file.size <= MAX_UPLOAD_BYTES / 2 && file.type !== "image/png") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, RESIZE_SIDE / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    // Fondo blanco: los PNG con transparencia no pueden pasar a JPEG sin él.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", RESIZE_QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") || "imagen";
    return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export type ImagePickerChange = {
  url: string | null;
  thumbUrl: string | null;
  blur: string | null;
  atribucion: string | null;
  fuenteUrl: string | null;
  licenciaUrl: string | null;
};

type Props = {
  fragranceId: string;
  marca?: string;
  nombre?: string;
  /** URL firmada de la imagen actual, si la hay. */
  currentUrl?: string | null;
  currentBlur?: string | null;
  /** Atribución actual (p. ej. "Imagen de example.com"). */
  currentAtribucion?: string | null;
  /** Enlaces de la atribución actual (fotos propuestas). */
  currentFuenteUrl?: string | null;
  currentLicenciaUrl?: string | null;
  /**
   * Busca fotos propuestas al montar (paso de imagen del alta, si aún no hay imagen).
   * Nunca se busca mientras se escribe: solo al cargar ese paso o al pulsar «Buscar foto».
   */
  buscarAlCargar?: boolean;
  /** Hueco para acciones extra (P4: botón "Buscar imagen"). */
  extraActions?: ReactNode;
  /** Se llama tras guardar o eliminar con éxito (p. ej. `router.refresh()`). */
  onChange?: (change: ImagePickerChange) => void;
};

type Status = { kind: "idle" } | { kind: "ok" | "error"; message: string };
type Propuestas =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ok"; candidatas: Candidata[] }
  | { kind: "error"; message: string };

export function ImagePicker({
  fragranceId,
  marca = "",
  nombre,
  currentUrl = null,
  currentBlur = null,
  currentAtribucion = null,
  currentFuenteUrl = null,
  currentLicenciaUrl = null,
  buscarAlCargar = false,
  extraActions,
  onChange,
}: Props) {
  const [image, setImage] = useState<ImagePickerChange>({
    url: currentUrl,
    thumbUrl: null,
    blur: currentBlur,
    atribucion: currentAtribucion,
    fuenteUrl: currentFuenteUrl,
    licenciaUrl: currentLicenciaUrl,
  });
  const [propuestas, setPropuestas] = useState<Propuestas>({ kind: "idle" });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [remoteUrl, setRemoteUrl] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reducing, setReducing] = useState(false);
  const [pending, startTransition] = useTransition();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  async function buscarFotos() {
    setPropuestas({ kind: "loading" });
    try {
      const res = await buscarFotosFragancia(fragranceId);
      setPropuestas(
        res.ok
          ? { kind: "ok", candidatas: res.candidatas }
          : { kind: "error", message: res.message || t.errorBuscarFotos },
      );
    } catch {
      setPropuestas({ kind: "error", message: t.errorBuscarFotos });
    }
  }

  // Paso de imagen del alta: una sola búsqueda al cargar, si la ficha aún no tiene imagen.
  const autoBuscado = useRef(false);
  useEffect(() => {
    if (!buscarAlCargar || currentUrl || autoBuscado.current) return;
    autoBuscado.current = true;
    void buscarFotos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buscarAlCargar, currentUrl]);

  function elegirPropuesta(c: Candidata) {
    startTransition(async () => {
      try {
        const res = await usarFotoPropuesta(fragranceId, c.id);
        finish(res, t.exito);
        if (res.ok) setPropuestas({ kind: "idle" });
      } catch {
        setStatus({ kind: "error", message: t.errorGenerico });
      }
    });
  }

  // Libera el object URL de la previsualización al cambiarla o desmontar.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function pick(original: File | undefined) {
    if (!original) return;
    // Ayuda previa: la validación real (bytes mágicos) la hace el servidor.
    if (original.type && !ACCEPTED.includes(original.type)) {
      setFile(null);
      setPreview(null);
      return setStatus({ kind: "error", message: t.errorFormato });
    }
    if (original.size > MAX_IMAGE_BYTES * 4) {
      setFile(null);
      setPreview(null);
      return setStatus({ kind: "error", message: t.errorTamano });
    }
    setStatus({ kind: "idle" });
    setReducing(true);
    const f = await shrinkImage(original);
    setReducing(false);
    if (f.size > MAX_UPLOAD_BYTES || f.size > MAX_IMAGE_BYTES) {
      setFile(null);
      setPreview(null);
      return setStatus({ kind: "error", message: t.errorTamanoReducida });
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function discard() {
    setFile(null);
    setPreview(null);
    setStatus({ kind: "idle" });
  }

  function finish(res: Awaited<ReturnType<typeof uploadFragranceImage>>, successMessage: string) {
    if (!res.ok) {
      setStatus({ kind: "error", message: res.message || t.errorGenerico });
      return;
    }
    const change = {
      url: res.url,
      thumbUrl: res.thumbUrl,
      blur: res.blur,
      atribucion: res.atribucion,
      fuenteUrl: res.fuenteUrl,
      licenciaUrl: res.licenciaUrl,
    };
    setImage(change);
    setFile(null);
    setPreview(null);
    setRemoteUrl("");
    setStatus({ kind: "ok", message: successMessage });
    onChange?.(change);
  }

  function upload() {
    if (!file) return;
    const fd = new FormData();
    fd.set("file", file);
    startTransition(async () => {
      try {
        finish(await uploadFragranceImage(fragranceId, fd), t.exito);
      } catch {
        setStatus({ kind: "error", message: t.errorGenerico });
      }
    });
  }

  function importUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!remoteUrl.trim()) return;
    startTransition(async () => {
      try {
        finish(await importFragranceImageFromUrl(fragranceId, remoteUrl.trim()), t.exito);
      } catch {
        setStatus({ kind: "error", message: t.errorGenerico });
      }
    });
  }

  function remove() {
    setConfirmOpen(false);
    startTransition(async () => {
      try {
        finish(await removeFragranceImage(fragranceId), t.eliminada);
      } catch {
        setStatus({ kind: "error", message: t.errorGenerico });
      }
    });
  }

  const hasImage = Boolean(image.url);
  const fileInputs = (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </>
  );

  return (
    <section aria-labelledby={`imgpick-${fragranceId}`} className="grid gap-4">
      <h3 id={`imgpick-${fragranceId}`} className="font-serif text-xl">
        {t.titulo}
      </h3>

      <div className="mx-auto w-full max-w-xs">
        {preview ? (
          <div className="bg-secondary border-border relative aspect-square w-full overflow-hidden rounded-lg border">
            {/* Vista previa local (blob:): <img> con object-fit cover, igual que el recorte del servidor. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt={t.previsualizacion} className="size-full object-cover" />
          </div>
        ) : (
          <FragranceImage
            src={image.url}
            blur={image.blur}
            marca={marca || t.sinImagen}
            nombre={nombre}
            sizes="320px"
          />
        )}
      </div>
      {preview && <p className="text-muted-foreground text-center text-sm">{t.previsualizacion}</p>}
      {!preview && (
        <ImageAttribution
          texto={image.atribucion}
          fuenteUrl={image.fuenteUrl}
          licenciaUrl={image.licenciaUrl}
          className="text-sm"
        />
      )}

      {fileInputs}

      {file ? (
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={upload} disabled={pending}>
            {t.subir}
          </Button>
          <Button variant="outline" onClick={discard} disabled={pending}>
            {t.descartar}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            variant="outline"
            onClick={() => void buscarFotos()}
            disabled={pending || reducing || propuestas.kind === "loading"}
          >
            <Search aria-hidden strokeWidth={1.5} />
            {t.buscarFoto}
          </Button>
          <Button
            variant="outline"
            onClick={() => cameraRef.current?.click()}
            disabled={pending || reducing}
          >
            <Camera aria-hidden strokeWidth={1.5} />
            {t.hacerFoto}
          </Button>
          <Button
            variant="outline"
            onClick={() => galleryRef.current?.click()}
            disabled={pending || reducing}
          >
            <ImagePlus aria-hidden strokeWidth={1.5} />
            {hasImage ? t.sustituir : t.elegirGaleria}
          </Button>
          {extraActions}
          {hasImage && (
            <Button variant="ghost" onClick={() => setConfirmOpen(true)} disabled={pending}>
              <Trash2 aria-hidden strokeWidth={1.5} />
              {t.eliminar}
            </Button>
          )}
        </div>
      )}

      <div aria-live="polite" className="grid gap-2">
        {propuestas.kind === "loading" && (
          <p role="status" className="text-muted-foreground text-center text-sm">
            {t.buscandoFotos}
          </p>
        )}
        {propuestas.kind === "error" && (
          <p className="text-destructive-text text-center text-sm">{propuestas.message}</p>
        )}
        {propuestas.kind === "ok" && propuestas.candidatas.length === 0 && (
          <p className="text-muted-foreground text-center text-sm">{t.sinPropuestas}</p>
        )}
      </div>
      {propuestas.kind === "ok" && propuestas.candidatas.length > 0 && (
        <PhotoSuggestions
          candidatas={propuestas.candidatas}
          disabled={pending}
          onElegir={elegirPropuesta}
          onNinguna={() => setPropuestas({ kind: "idle" })}
        />
      )}

      <form onSubmit={importUrl} className="grid gap-2">
        <Label htmlFor={`imgurl-${fragranceId}`}>{t.pegarUrl}</Label>
        <div className="flex gap-2">
          <Input
            id={`imgurl-${fragranceId}`}
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder={t.urlPlaceholder}
            value={remoteUrl}
            onChange={(e) => setRemoteUrl(e.target.value)}
            aria-describedby={`imgurl-help-${fragranceId}`}
            disabled={pending}
          />
          <Button type="submit" variant="secondary" disabled={pending || !remoteUrl.trim()}>
            <Link2 aria-hidden strokeWidth={1.5} />
            {t.importar}
          </Button>
        </div>
        <p id={`imgurl-help-${fragranceId}`} className="text-muted-foreground text-sm">
          {t.pegarUrlAyuda}
        </p>
      </form>

      <div aria-live="polite" className="min-h-6 text-center text-sm">
        {reducing && <p role="status">{t.reduciendo}</p>}
        {pending && <p role="status">{t.enviando}</p>}
        {!pending && status.kind === "ok" && (
          <p role="status" className="text-brass-text">
            {status.message}
          </p>
        )}
        {!pending && status.kind === "error" && (
          <p role="alert" className="text-destructive-text">
            {status.message}
          </p>
        )}
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.eliminarTitulo}</DialogTitle>
            <DialogDescription>{t.eliminarTexto}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{esComun.cancelar}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={remove}>
              {t.confirmarEliminar}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
