"use client";

import { useActionState } from "react";
import { deleteItemAction } from "@/app/(app)/coleccion/[id]/actions";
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
import { initialFormState } from "@/lib/coleccion/action-state";
import { esComun } from "@/lib/i18n/comun";
import { esFicha } from "@/lib/i18n/ficha";

const t = esFicha;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (e: Event) => void;
  itemId: string;
  nombre: string;
};

/** Confirmación de borrado. Se carga bajo demanda desde DeleteButton. */
export default function DeleteDialogContent({
  open,
  onOpenChange,
  onCloseAutoFocus,
  itemId,
  nombre,
}: Props) {
  const [state, action, pending] = useActionState(
    deleteItemAction.bind(null, itemId),
    initialFormState,
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{t.eliminarTitulo}</DialogTitle>
          <DialogDescription>{t.eliminarTexto(nombre)}</DialogDescription>
        </DialogHeader>
        {state.status === "error" ? (
          <p role="alert" className="text-destructive-text text-sm">
            {state.message}
          </p>
        ) : null}
        <form action={action}>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={pending}>
                {esComun.cancelar}
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? t.eliminando : t.eliminarConfirmar}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
