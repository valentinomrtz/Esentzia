"use client";

import { ImageIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { useLazyDialog } from "@/components/ui/lazy-dialog";
import { esFicha } from "@/lib/i18n/ficha";

// El diálogo y el selector de imagen (Radix, canvas, subida) se cargan al pulsar el botón.
const loadContent = () => import("@/components/coleccion/ChangeImageDialogContent");
const Content = dynamic(loadContent, { ssr: false });

type Props = {
  fragranceId: string;
  marca: string;
  nombre: string;
  currentUrl: string | null;
  currentBlur: string | null;
  currentAtribucion: string | null;
  currentFuenteUrl: string | null;
  currentLicenciaUrl: string | null;
};

/** "Cambiar imagen": abre el selector de imagen (P3) en un diálogo y refresca la ficha al guardar. */
export function ChangeImageDialog(props: Props) {
  const { open, setOpen, mounted, triggerRef, openDialog, restoreFocus } = useLazyDialog();
  return (
    <>
      <Button
        ref={triggerRef}
        type="button"
        variant="outline"
        className="w-full"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openDialog}
        onPointerEnter={loadContent}
        onFocus={loadContent}
      >
        <ImageIcon aria-hidden strokeWidth={1.5} />
        {esFicha.cambiarImagen}
      </Button>
      {mounted ? (
        <Content open={open} onOpenChange={setOpen} onCloseAutoFocus={restoreFocus} {...props} />
      ) : null}
    </>
  );
}
