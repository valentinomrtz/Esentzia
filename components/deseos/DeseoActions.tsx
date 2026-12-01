"use client";

import { Pencil, ShoppingBag, Trash2, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import {
  cambiarEstadoDeseoAction,
  eliminarDeseoAction,
  pasarAColeccionAction,
} from "@/app/(app)/deseos/actions";
import { CollectionItemForm } from "@/components/coleccion/CollectionItemForm";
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
import type { EstadoDeseo } from "@/lib/schemas/enums";
import { esLista } from "@/lib/i18n/lista";
import { esComun } from "@/lib/i18n/comun";

const t = esLista;

function CambiarEstado({
  id,
  estado,
  label,
  icon,
  variant = "outline",
}: {
  id: string;
  estado: EstadoDeseo;
  label: string;
  icon: React.ReactNode;
  variant?: "outline" | "ghost";
}) {
  const [state, action, pending] = useActionState(
    cambiarEstadoDeseoAction.bind(null, id, estado),
    initialFormState,
  );
  return (
    <form action={action} className="contents">
      <Button type="submit" variant={variant} disabled={pending}>
        {icon}
        {label}
      </Button>
      {state.status === "error" ? (
        <p role="alert" className="text-destructive-text w-full text-sm">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

/** Diálogo "Pasar a mi colección": datos del frasco (todo opcional) o solo marcar como comprado. */
function PasarDialog({
  id,
  nombre,
  soloMarcable,
  onClose,
}: {
  id: string;
  nombre: string;
  soloMarcable: boolean;
  onClose: () => void;
}) {
  const [state, soloMarcar, pending] = useActionState(
    cambiarEstadoDeseoAction.bind(null, id, "comprado"),
    initialFormState,
  );
  return (
    <Dialog open onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{t.pasarTitulo}</DialogTitle>
          <DialogDescription>{t.pasarTexto(nombre)}</DialogDescription>
        </DialogHeader>
        <CollectionItemForm
          idPrefix={`pasar-${id}`}
          action={pasarAColeccionAction.bind(null, id)}
          submitLabel={t.pasarConfirmar}
        />
        {soloMarcable ? (
          <form action={soloMarcar} className="border-border border-t pt-4">
            <Button type="submit" variant="ghost" disabled={pending}>
              {t.marcarComprado}
            </Button>
            {state.status === "error" ? (
              <p role="alert" className="text-destructive-text mt-2 text-sm">
                {state.message}
              </p>
            ) : null}
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Eliminar({ id, nombre }: { id: string; nombre: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(
    eliminarDeseoAction.bind(null, id),
    initialFormState,
  );
  return (
    <>
      <Button variant="ghost" className="text-destructive-text" onClick={() => setOpen(true)}>
        <Trash2 aria-hidden strokeWidth={1.5} />
        {t.eliminar}
      </Button>
      {open ? (
        <Dialog open onOpenChange={setOpen}>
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
      ) : null}
    </>
  );
}

/** Acciones de una tarjeta de deseo: cambiar estado, pasar a la colección, editar y eliminar. */
export function DeseoActions({
  id,
  nombre,
  estado,
  collectionItemId,
}: {
  id: string;
  nombre: string;
  estado: EstadoDeseo;
  collectionItemId?: string | null;
}) {
  const [pasar, setPasar] = useState(false);
  const verEnColeccion = collectionItemId ? (
    <Button asChild>
      <Link href={`/coleccion/${collectionItemId}`}>
        <ShoppingBag aria-hidden strokeWidth={1.5} />
        {t.verEnColeccion}
      </Link>
    </Button>
  ) : null;
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={nombre}>
      {estado === "deseado" ? (
        <>
          {verEnColeccion ?? (
            <Button onClick={() => setPasar(true)}>
              <ShoppingBag aria-hidden strokeWidth={1.5} />
              {t.marcarComprado}
            </Button>
          )}
          <CambiarEstado
            id={id}
            estado="descartado"
            label={t.marcarDescartado}
            icon={<X aria-hidden strokeWidth={1.5} />}
          />
        </>
      ) : null}
      {estado === "comprado" ? (
        <>
          {verEnColeccion ?? (
            <Button onClick={() => setPasar(true)}>
              <ShoppingBag aria-hidden strokeWidth={1.5} />
              {t.pasarColeccion}
            </Button>
          )}
          <CambiarEstado
            id={id}
            estado="deseado"
            label={t.marcarDeseado}
            icon={<Undo2 aria-hidden strokeWidth={1.5} />}
          />
        </>
      ) : null}
      {estado === "descartado" ? (
        <CambiarEstado
          id={id}
          estado="deseado"
          label={t.marcarDeseado}
          icon={<Undo2 aria-hidden strokeWidth={1.5} />}
        />
      ) : null}
      <Button asChild variant="ghost">
        <Link href={`/deseos/${id}/editar`}>
          <Pencil aria-hidden strokeWidth={1.5} />
          {t.editar}
        </Link>
      </Button>
      <Eliminar id={id} nombre={nombre} />
      {pasar ? (
        <PasarDialog
          id={id}
          nombre={nombre}
          soloMarcable={estado === "deseado"}
          onClose={() => setPasar(false)}
        />
      ) : null}
    </div>
  );
}
