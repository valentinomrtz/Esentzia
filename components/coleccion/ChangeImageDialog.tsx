"use client";

import { ImageIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { ImagePicker } from "@/components/fragrance/ImagePicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { es } from "@/lib/i18n/es";

type Props = {
  fragranceId: string;
  marca: string;
  nombre: string;
  currentUrl: string | null;
  currentBlur: string | null;
  currentAtribucion: string | null;
};

/** "Cambiar imagen": abre el selector de imagen (P3) en un diálogo y refresca la ficha al guardar. */
export function ChangeImageDialog({
  fragranceId,
  marca,
  nombre,
  currentUrl,
  currentBlur,
  currentAtribucion,
}: Props) {
  const router = useRouter();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full">
          <ImageIcon aria-hidden strokeWidth={1.5} />
          {es.ficha.cambiarImagen}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{es.ficha.cambiarImagen}</DialogTitle>
          <DialogDescription>{es.ficha.cambiarImagenDescripcion}</DialogDescription>
        </DialogHeader>
        <ImagePicker
          fragranceId={fragranceId}
          marca={marca}
          nombre={nombre}
          currentUrl={currentUrl}
          currentBlur={currentBlur}
          currentAtribucion={currentAtribucion}
          onChange={() => router.refresh()}
        />
      </DialogContent>
    </Dialog>
  );
}
