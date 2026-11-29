"use client";

import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { deleteItemAction, setArchivedAction } from "@/app/(app)/coleccion/[id]/actions";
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
import { initialFormState } from "@/lib/coleccion/action-state";
import { es } from "@/lib/i18n/es";

const t = es.ficha;

/** Archivar o restaurar el frasco. */
export function ArchiveButton({ itemId, archived }: { itemId: string; archived: boolean }) {
  const [state, action, pending] = useActionState(
    setArchivedAction.bind(null, itemId, !archived),
    initialFormState,
  );
  return (
    <form action={action} className="contents">
      <Button type="submit" variant="outline" disabled={pending}>
        {archived ? (
          <ArchiveRestore aria-hidden strokeWidth={1.5} />
        ) : (
          <Archive aria-hidden strokeWidth={1.5} />
        )}
        {archived ? t.restaurar : t.archivar}
      </Button>
      {state.status === "error" ? (
        <p role="alert" className="text-destructive-text w-full text-sm">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

/** Eliminar con confirmación que nombra el perfume. */
export function DeleteButton({ itemId, nombre }: { itemId: string; nombre: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(
    deleteItemAction.bind(null, itemId),
    initialFormState,
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-destructive-text">
          <Trash2 aria-hidden strokeWidth={1.5} />
          {t.eliminar}
        </Button>
      </DialogTrigger>
      <DialogContent>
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
                {es.comun.cancelar}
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
