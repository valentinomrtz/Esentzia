"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { editarUsoAction, eliminarUsoAction } from "@/app/(app)/registrar/actions";
import { RatingStars } from "@/components/coleccion/RatingStars";
import { FragranceImage } from "@/components/fragrance/FragranceImage";
import { useNativeValidation } from "@/components/coleccion/native-validation";
import { UsoFields } from "@/components/uso/UsoFields";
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
import { formatFecha, ocasionLabel } from "@/lib/coleccion/labels";
import { esUso } from "@/lib/i18n/uso";
import { esComun } from "@/lib/i18n/comun";

const t = esUso;

export type UsoEntradaData = {
  id: string;
  fecha: string;
  ocasion_texto: string | null;
  valoracion_del_dia: number | null;
  nota: string | null;
  itemId: string;
  marca: string;
  nombre: string;
  thumbUrl: string | null;
  blur: string | null;
};

function EditarDialog({ uso, onClose }: { uso: UsoEntradaData; onClose: () => void }) {
  const [state, action, pending] = useActionState(
    editarUsoAction.bind(null, uso.id),
    initialFormState,
  );
  const nv = useNativeValidation();
  useEffect(() => {
    if (state.status === "success") onClose();
  }, [state, onClose]);
  return (
    <Dialog open onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{t.editarTitulo}</DialogTitle>
          <DialogDescription>
            {uso.marca} · {uso.nombre}
          </DialogDescription>
        </DialogHeader>
        <form action={action} {...nv.formProps} className="space-y-6" aria-busy={pending}>
          {state.status === "error" && state.message ? (
            <p role="alert" className="text-destructive-text text-sm">
              {state.message}
            </p>
          ) : null}
          <UsoFields
            idPrefix={`uso-${uso.id}`}
            fechaVisible
            errors={nv.merge(state.fieldErrors)}
            defaults={{
              fecha: uso.fecha,
              ocasion_texto: uso.ocasion_texto,
              valoracion_del_dia: uso.valoracion_del_dia,
              nota: uso.nota,
            }}
          />
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={pending}>
                {esComun.cancelar}
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? t.guardando : esComun.guardar}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EliminarDialog({ uso, onClose }: { uso: UsoEntradaData; onClose: () => void }) {
  const [state, action, pending] = useActionState(
    eliminarUsoAction.bind(null, uso.id),
    initialFormState,
  );
  return (
    <Dialog open onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{t.eliminarTitulo}</DialogTitle>
          <DialogDescription>
            {t.eliminarTexto(`${uso.marca} ${uso.nombre}`, formatFecha(uso.fecha) ?? uso.fecha)}
          </DialogDescription>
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

/** Un uso en la línea de tiempo, con editar y eliminar (con confirmación). */
export function UsoEntrada({ uso }: { uso: UsoEntradaData }) {
  const [editando, setEditando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  return (
    <li className="flex gap-3 py-3">
      <Link
        href={`/coleccion/${uso.itemId}`}
        className="w-14 shrink-0 sm:w-16"
        tabIndex={-1}
        aria-hidden
      >
        {uso.thumbUrl ? (
          <FragranceImage
            src={uso.thumbUrl}
            blur={uso.blur}
            marca={uso.marca}
            nombre={uso.nombre}
            sizes="64px"
          />
        ) : (
          <span className="bg-secondary border-border text-brass-text flex aspect-square w-full items-center justify-center rounded-lg border font-serif text-3xl">
            {(uso.marca.trim().match(/\p{L}|\p{N}/u)?.[0] ?? "·").toUpperCase()}
          </span>
        )}
      </Link>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="label-caps text-brass-text truncate">{uso.marca}</p>
        <Link
          href={`/coleccion/${uso.itemId}`}
          className="block truncate font-serif text-xl leading-tight hover:underline"
        >
          {uso.nombre}
        </Link>
        <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span>{uso.ocasion_texto ? ocasionLabel(uso.ocasion_texto) : t.sinOcasion}</span>
          <RatingStars value={uso.valoracion_del_dia} />
        </p>
        {uso.nota ? <p className="text-sm whitespace-pre-line">{uso.nota}</p> : null}
      </div>
      <div className="flex shrink-0 flex-col">
        <Button variant="ghost" size="icon" onClick={() => setEditando(true)}>
          <Pencil aria-hidden strokeWidth={1.5} />
          <span className="sr-only">{`${t.editar}: ${uso.nombre}, ${uso.fecha}`}</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-destructive-text"
          onClick={() => setBorrando(true)}
        >
          <Trash2 aria-hidden strokeWidth={1.5} />
          <span className="sr-only">{`${t.eliminar}: ${uso.nombre}, ${uso.fecha}`}</span>
        </Button>
      </div>
      {editando ? <EditarDialog uso={uso} onClose={() => setEditando(false)} /> : null}
      {borrando ? <EliminarDialog uso={uso} onClose={() => setBorrando(false)} /> : null}
    </li>
  );
}
