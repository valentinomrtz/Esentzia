"use client";

import { useRouter } from "next/navigation";
import { ImagePicker } from "@/components/fragrance/ImagePicker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { esFicha } from "@/lib/i18n/ficha";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (e: Event) => void;
  fragranceId: string;
  marca: string;
  nombre: string;
  currentUrl: string | null;
  currentBlur: string | null;
  currentAtribucion: string | null;
  currentFuenteUrl: string | null;
  currentLicenciaUrl: string | null;
};

/** Diálogo con el selector de imagen. Se carga bajo demanda desde ChangeImageDialog. */
export default function ChangeImageDialogContent({
  open,
  onOpenChange,
  onCloseAutoFocus,
  fragranceId,
  marca,
  nombre,
  currentUrl,
  currentBlur,
  currentAtribucion,
  currentFuenteUrl,
  currentLicenciaUrl,
}: Props) {
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto" onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{esFicha.cambiarImagen}</DialogTitle>
          <DialogDescription>{esFicha.cambiarImagenDescripcion}</DialogDescription>
        </DialogHeader>
        <ImagePicker
          fragranceId={fragranceId}
          marca={marca}
          nombre={nombre}
          currentUrl={currentUrl}
          currentBlur={currentBlur}
          currentAtribucion={currentAtribucion}
          currentFuenteUrl={currentFuenteUrl}
          currentLicenciaUrl={currentLicenciaUrl}
          onChange={() => router.refresh()}
        />
      </DialogContent>
    </Dialog>
  );
}
