"use client";

import type { FormEvent } from "react";
import { PanelFields } from "@/components/coleccion/FilterFields";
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
import { esColeccion } from "@/lib/i18n/coleccion";
import type { CollectionFilters } from "@/lib/schemas/collection-filters";

const c = esColeccion;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (e: Event) => void;
  idPrefix: string;
  filters: CollectionFilters;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onClear: () => void;
};

/** Hoja de filtros del móvil. Se carga bajo demanda (Radix Dialog) desde CollectionFilters. */
export default function FiltersDialog({
  open,
  onOpenChange,
  onCloseAutoFocus,
  idPrefix,
  filters,
  onSubmit,
  onClear,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto" onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{c.filtrosTitulo}</DialogTitle>
          <DialogDescription>{c.filtrosDescripcion}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <PanelFields idPrefix={idPrefix} filters={filters} />
          </div>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button type="button" variant="ghost" onClick={onClear}>
                {c.limpiarFiltros}
              </Button>
            </DialogClose>
            <Button type="submit">{c.aplicar}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
