"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { es } from "@/lib/i18n/es";

/** Demo del diálogo para la guía de estilo. */
export function StyleDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">{es.estilo.abrirDialogo}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{es.estilo.dialogoTitulo}</DialogTitle>
          <DialogDescription>{es.estilo.dialogoTexto}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{es.comun.cancelar}</Button>
          </DialogClose>
          <Button variant="destructive">{es.estilo.eliminar}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
