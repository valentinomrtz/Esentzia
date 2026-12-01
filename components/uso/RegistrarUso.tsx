"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { registrarUsoAction } from "@/app/(app)/registrar/actions";
import { FragranceImage } from "@/components/fragrance/FragranceImage";
import { useNativeValidation } from "@/components/coleccion/native-validation";
import { UsoFields } from "@/components/uso/UsoFields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { initialFormState } from "@/lib/coleccion/action-state";
import { esUso } from "@/lib/i18n/uso";
import { esComun } from "@/lib/i18n/comun";

const t = esUso;

export type RegistrarItem = {
  id: string;
  marca: string;
  nombre: string;
  thumbUrl: string | null;
  blur: string | null;
  usos: number;
};

/** Formulario dentro de la hoja. Se monta de nuevo (key) cada vez que se abre o se registra otro. */
function HojaUso({
  item,
  ocasion,
  onClose,
  onAgain,
}: {
  item: RegistrarItem;
  ocasion?: string;
  onClose: () => void;
  onAgain: () => void;
}) {
  const nombre = `${item.marca} ${item.nombre}`;
  const [state, action, pending] = useActionState(
    registrarUsoAction.bind(null, nombre),
    initialFormState,
  );

  const nv = useNativeValidation();

  if (state.status === "success") {
    return (
      <div className="space-y-5" role="status">
        <div className="flex items-center gap-3">
          <CircleCheck aria-hidden strokeWidth={1.5} className="text-brass-text size-8 shrink-0" />
          <p className="font-serif text-2xl leading-tight">{state.message}</p>
        </div>
        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={onAgain}>
            {t.registrarOtro}
          </Button>
          <Button asChild>
            <Link href="/registrar/historial">{t.verLineaTiempo}</Link>
          </Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form action={action} {...nv.formProps} className="space-y-6" aria-busy={pending}>
      <input type="hidden" name="collection_item_id" value={item.id} />
      {state.status === "error" && state.message ? (
        <p role="alert" className="text-destructive-text text-sm">
          {state.message}
        </p>
      ) : null}
      <UsoFields
        errors={nv.merge(state.fieldErrors)}
        idPrefix="nuevo-uso"
        defaults={ocasion ? { ocasion_texto: ocasion } : undefined}
      />
      <DialogFooter className="bg-popover sticky -bottom-6 -mx-6 -mb-6 gap-2 border-t px-6 py-4">
        <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
          {esComun.cancelar}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? t.guardando : t.guardar}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Cuadrícula compacta de perfumes activos; al tocar uno se abre la hoja de registro. */
export function RegistrarUso({
  items,
  initialItemId,
  initialOcasion,
}: {
  items: RegistrarItem[];
  initialItemId?: string;
  initialOcasion?: string;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    initialItemId && items.some((i) => i.id === initialItemId) ? initialItemId : null,
  );
  const [round, setRound] = useState(0);
  const selected = items.find((i) => i.id === selectedId) ?? null;

  return (
    <>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setSelectedId(item.id)}
              aria-label={t.abrir(item.marca, item.nombre)}
              className="group focus-visible:ring-ring/50 block w-full rounded-lg text-left focus-visible:ring-3"
            >
              <FragranceImage
                src={item.thumbUrl}
                blur={item.blur}
                marca={item.marca}
                nombre={item.nombre}
                sizes="(min-width: 1024px) 160px, 33vw"
                className="group-hover:border-brass transition-colors"
              />
              <span className="label-caps text-brass-text mt-2 block truncate">{item.marca}</span>
              <span className="block truncate font-serif text-lg leading-tight">{item.nombre}</span>
              {item.usos > 0 ? (
                <span className="text-muted-foreground block text-xs">{t.usosN(item.usos)}</span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={selected !== null} onOpenChange={(o) => (o ? null : setSelectedId(null))}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle className="font-serif text-2xl">{selected.nombre}</DialogTitle>
                <DialogDescription>
                  {selected.marca} · {t.dialogoTitulo}
                </DialogDescription>
              </DialogHeader>
              <HojaUso
                key={`${selected.id}-${round}`}
                item={selected}
                ocasion={selected.id === initialItemId ? initialOcasion : undefined}
                onClose={() => setSelectedId(null)}
                onAgain={() => {
                  setSelectedId(null);
                  setRound((n) => n + 1);
                }}
              />
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
