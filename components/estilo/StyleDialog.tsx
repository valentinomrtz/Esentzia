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
import { esEstilo } from "@/lib/i18n/estilo";
import { esComun } from "@/lib/i18n/comun";

/** Demo del diálogo para la guía de estilo. */
export function StyleDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">{esEstilo.abrirDialogo}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{esEstilo.dialogoTitulo}</DialogTitle>
          <DialogDescription>{esEstilo.dialogoTexto}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{esComun.cancelar}</Button>
          </DialogClose>
          <Button variant="destructive">{esEstilo.eliminar}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
