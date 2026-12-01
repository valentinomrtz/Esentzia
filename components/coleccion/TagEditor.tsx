"use client";

import { useOptimistic, useState, useTransition } from "react";
import { updateTagsAction } from "@/app/(app)/coleccion/[id]/actions";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addOcasion, toggleItem } from "@/lib/coleccion/ocasiones";
import { LIMITS } from "@/lib/schemas/limits";
import { esFicha } from "@/lib/i18n/ficha";
import { esFormulario } from "@/lib/i18n/formulario";

type Props = {
  itemId: string;
  campo: "etiquetas_estacion" | "etiquetas_momento" | "etiquetas_ocasion";
  legend: string;
  /** Todas las opciones visibles (valor + etiqueta en español). */
  options: readonly { value: string; label: string }[];
  selected: readonly string[];
  /** Permite añadir una ocasión libre. */
  allowCustom?: boolean;
};

/** Chips de etiquetas editables con guardado inmediato y estado optimista. */
export function TagEditor({ itemId, campo, legend, options, selected, allowCustom }: Props) {
  const [optimistic, setOptimistic] = useOptimistic<string[], string[]>(
    [...selected],
    (_cur, next) => next,
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  function save(next: string[]) {
    setError(null);
    startTransition(async () => {
      setOptimistic(next);
      try {
        const res = await updateTagsAction(itemId, campo, next);
        if (!res.ok) setError(res.message);
      } catch {
        setError(esFicha.etiquetasError);
      }
    });
  }

  function addCustom() {
    const r = addOcasion(optimistic, draft);
    if (!r.ok) {
      setError(
        r.reason === "limite"
          ? `Máximo ${LIMITS.etiquetasOcasion.items} ocasiones`
          : `Escribe una ocasión (máximo ${LIMITS.etiquetasOcasion.len} caracteres)`,
      );
      return;
    }
    setDraft("");
    save(r.list);
  }

  const inputId = `${campo}-${itemId}-libre`;
  return (
    <fieldset className="space-y-3" aria-busy={pending}>
      <legend className="mb-1 text-sm leading-none font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-x-2 gap-y-3">
        {options.map((o) => (
          <Chip
            key={o.value}
            variant={optimistic.includes(o.value) ? "selected" : "default"}
            onClick={() => save(toggleItem(optimistic, o.value))}
          >
            {o.label}
          </Chip>
        ))}
      </div>
      {allowCustom ? (
        <div className="flex max-w-sm items-end gap-2">
          <div className="grid flex-1 gap-2">
            <Label htmlFor={inputId} className="text-muted-foreground">
              {esFormulario.ocasionLibre}
            </Label>
            <Input
              id={inputId}
              value={draft}
              maxLength={LIMITS.etiquetasOcasion.len}
              placeholder={esFormulario.ocasionLibrePlaceholder}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustom();
                }
              }}
            />
          </div>
          <Button type="button" variant="outline" onClick={addCustom}>
            {esFormulario.anadirOcasion}
          </Button>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-destructive-text text-sm">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
