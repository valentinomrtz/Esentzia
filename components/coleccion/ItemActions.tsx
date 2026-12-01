"use client";

import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useActionState } from "react";
import { setArchivedAction } from "@/app/(app)/coleccion/[id]/actions";
import { Button } from "@/components/ui/button";
import { useLazyDialog } from "@/components/ui/lazy-dialog";
import { initialFormState } from "@/lib/coleccion/action-state";
import { esFicha } from "@/lib/i18n/ficha";

const t = esFicha;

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

const loadDeleteDialog = () => import("@/components/coleccion/DeleteDialogContent");
const DeleteDialog = dynamic(loadDeleteDialog, { ssr: false });

/** Eliminar con confirmación que nombra el perfume (el diálogo se carga al pulsar). */
export function DeleteButton({ itemId, nombre }: { itemId: string; nombre: string }) {
  const { open, setOpen, mounted, triggerRef, openDialog, restoreFocus } = useLazyDialog();
  return (
    <>
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        className="text-destructive-text"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openDialog}
        onPointerEnter={loadDeleteDialog}
        onFocus={loadDeleteDialog}
      >
        <Trash2 aria-hidden strokeWidth={1.5} />
        {t.eliminar}
      </Button>
      {mounted ? (
        <DeleteDialog
          open={open}
          onOpenChange={setOpen}
          onCloseAutoFocus={restoreFocus}
          itemId={itemId}
          nombre={nombre}
        />
      ) : null}
    </>
  );
}
