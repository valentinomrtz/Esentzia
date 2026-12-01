"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useNativeValidation } from "@/components/coleccion/native-validation";
import { ChoiceScale } from "@/components/coleccion/ChoiceScale";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { firstError, initialFormState, type FormState } from "@/lib/coleccion/action-state";
import { escalaLabel, estacionLabel, momentoLabel, ocasionLabel } from "@/lib/coleccion/labels";
import { addOcasion, ocasionesVisibles, toggleItem } from "@/lib/coleccion/ocasiones";
import { ESTACIONES, MOMENTOS } from "@/lib/schemas/constants";
import type { Estacion, Momento } from "@/lib/schemas/enums";
import { LIMITS } from "@/lib/schemas/limits";
import { hoyMadrid } from "@/lib/fecha";
import { esFormulario } from "@/lib/i18n/formulario";
import { esComun } from "@/lib/i18n/comun";

const t = esFormulario;

export type CollectionItemFormDefaults = {
  tamano_ml?: number | null;
  fecha_compra?: string | null;
  nivel_restante?: number;
  valoracion_personal?: number | null;
  nota_personal?: string | null;
  longevidad_percibida?: number | null;
  proyeccion_percibida?: number | null;
  etiquetas_estacion?: readonly Estacion[];
  etiquetas_momento?: readonly Momento[];
  etiquetas_ocasion?: readonly string[];
};

export type CollectionItemFormProps = {
  defaultValues?: CollectionItemFormDefaults;
  /** Etiquetas que propone el proveedor: se precargan si `defaultValues` no trae las suyas. */
  sugerencias?: { estaciones?: readonly Estacion[]; momentos?: readonly Momento[] };
  /** Server Action compatible con `useActionState` (recibe `(prevState, formData)`). */
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  /** Si se indica, muestra un enlace "Cancelar". */
  cancelHref?: string;
  /** Evita colisiones de `id` si hay varios formularios en la página. */
  idPrefix?: string;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-destructive-text text-sm">
      {message}
    </p>
  );
}

/**
 * Formulario de los datos personales de un frasco. Los campos se envían con los nombres de
 * `collection_items` y se parsean en servidor con `parseItemForm(formData)` (lib/coleccion/form-data).
 */
export function CollectionItemForm({
  defaultValues = {},
  sugerencias,
  action,
  submitLabel,
  cancelHref,
  idPrefix = "item",
}: CollectionItemFormProps) {
  const d = defaultValues;
  const [state, formAction, pending] = useActionState(action, initialFormState);

  const [tamano, setTamano] = useState(d.tamano_ml != null ? String(d.tamano_ml) : "");
  const [fecha, setFecha] = useState(d.fecha_compra ?? "");
  const [nivel, setNivel] = useState(d.nivel_restante ?? 100);
  const [valoracion, setValoracion] = useState<number | null>(d.valoracion_personal ?? null);
  const [nota, setNota] = useState(d.nota_personal ?? "");
  const [longevidad, setLongevidad] = useState<number | null>(d.longevidad_percibida ?? null);
  const [proyeccion, setProyeccion] = useState<number | null>(d.proyeccion_percibida ?? null);
  const [estaciones, setEstaciones] = useState<Estacion[]>([
    ...(d.etiquetas_estacion ?? sugerencias?.estaciones ?? []),
  ]);
  const [momentos, setMomentos] = useState<Momento[]>([
    ...(d.etiquetas_momento ?? sugerencias?.momentos ?? []),
  ]);
  const [ocasiones, setOcasiones] = useState<string[]>([...(d.etiquetas_ocasion ?? [])]);
  const [ocasionLibre, setOcasionLibre] = useState("");
  const [ocasionError, setOcasionError] = useState<string | null>(null);

  // Sin validación previa en el cliente (llevaba Zod, ~390 KB, al navegador): valida el servidor.
  const nv = useNativeValidation();
  const errors = nv.merge(state.fieldErrors);
  const err = (f: string) => firstError(errors, f);
  const eid = (f: string) => `${idPrefix}-${f}-error`;
  const hayEstacionSugerida =
    d.etiquetas_estacion === undefined && Boolean(sugerencias?.estaciones?.length);
  const hayMomentoSugerido =
    d.etiquetas_momento === undefined && Boolean(sugerencias?.momentos?.length);

  function addLibre() {
    const r = addOcasion(ocasiones, ocasionLibre);
    if (!r.ok) {
      setOcasionError(
        r.reason === "limite"
          ? `Máximo ${LIMITS.etiquetasOcasion.items} ocasiones`
          : `Escribe una ocasión (máximo ${LIMITS.etiquetasOcasion.len} caracteres)`,
      );
      return;
    }
    setOcasionError(null);
    setOcasiones(r.list);
    setOcasionLibre("");
  }

  const ocasionErr = ocasionError ?? err("etiquetas_ocasion");

  return (
    <form action={formAction} {...nv.formProps} className="space-y-8" aria-busy={pending}>
      {state.status === "error" && state.message ? (
        <p role="alert" className="text-destructive-text text-sm">
          {state.message}
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-tamano`}>{t.tamano}</Label>
          <Input
            id={`${idPrefix}-tamano`}
            name="tamano_ml"
            type="number"
            inputMode="decimal"
            min="0.01"
            max={LIMITS.tamanoMl.max}
            step="any"
            placeholder={t.tamanoPlaceholder}
            value={tamano}
            onChange={(e) => setTamano(e.target.value)}
            aria-invalid={err("tamano_ml") ? true : undefined}
            aria-describedby={err("tamano_ml") ? eid("tamano_ml") : undefined}
          />
          <FieldError id={eid("tamano_ml")} message={err("tamano_ml")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-fecha`}>{t.fechaCompra}</Label>
          <Input
            id={`${idPrefix}-fecha`}
            name="fecha_compra"
            type="date"
            min={LIMITS.fechaMin}
            max={hoyMadrid()}
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            aria-invalid={err("fecha_compra") ? true : undefined}
            aria-describedby={err("fecha_compra") ? eid("fecha_compra") : undefined}
          />
          <FieldError id={eid("fecha_compra")} message={err("fecha_compra")} />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <Label htmlFor={`${idPrefix}-nivel`}>{t.nivel}</Label>
          <output htmlFor={`${idPrefix}-nivel`} className="text-brass-text font-serif text-2xl">
            {nivel} %
          </output>
        </div>
        <input
          id={`${idPrefix}-nivel`}
          name="nivel_restante"
          type="range"
          min={0}
          max={100}
          step={5}
          value={nivel}
          onChange={(e) => setNivel(Number(e.target.value))}
          aria-valuetext={`${nivel} %`}
          className="accent-brass block h-11 w-full cursor-pointer"
        />
        <FieldError id={eid("nivel_restante")} message={err("nivel_restante")} />
      </div>

      <ChoiceScale
        name="valoracion_personal"
        legend={t.valoracion}
        variant="stars"
        value={valoracion}
        onChange={setValoracion}
        labelFor={t.valoracionOpcion}
        emptyLabel={t.sinValoracion}
        error={err("valoracion_personal")}
        errorId={eid("valoracion_personal")}
      />

      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-nota`}>{t.nota}</Label>
        <Textarea
          id={`${idPrefix}-nota`}
          name="nota_personal"
          rows={4}
          maxLength={LIMITS.notaPersonal}
          placeholder={t.notaPlaceholder}
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          aria-invalid={err("nota_personal") ? true : undefined}
          aria-describedby={err("nota_personal") ? eid("nota_personal") : undefined}
        />
        <FieldError id={eid("nota_personal")} message={err("nota_personal")} />
      </div>

      <div className="grid gap-8 sm:grid-cols-2">
        <ChoiceScale
          name="longevidad_percibida"
          legend={t.longevidad}
          value={longevidad}
          onChange={setLongevidad}
          labelFor={(n) => escalaLabel("longevidad", n) ?? String(n)}
          emptyLabel={t.sinEscala}
          error={err("longevidad_percibida")}
          errorId={eid("longevidad_percibida")}
        />
        <ChoiceScale
          name="proyeccion_percibida"
          legend={t.proyeccion}
          value={proyeccion}
          onChange={setProyeccion}
          labelFor={(n) => escalaLabel("proyeccion", n) ?? String(n)}
          emptyLabel={t.sinEscala}
          error={err("proyeccion_percibida")}
          errorId={eid("proyeccion_percibida")}
        />
      </div>

      <div className="space-y-6">
        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm leading-none font-medium">
            {t.estaciones}
            {hayEstacionSugerida ? (
              <span className="text-muted-foreground ml-2 font-normal">· {t.sugerido}</span>
            ) : null}
          </legend>
          <div className="flex flex-wrap gap-x-2 gap-y-3">
            {ESTACIONES.map((e) => (
              <Chip
                key={e}
                variant={estaciones.includes(e) ? "selected" : "default"}
                onClick={() => setEstaciones((l) => toggleItem(l, e))}
              >
                {estacionLabel(e)}
              </Chip>
            ))}
          </div>
          {estaciones.map((e) => (
            <input key={e} type="hidden" name="etiquetas_estacion" value={e} />
          ))}
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm leading-none font-medium">
            {t.momentos}
            {hayMomentoSugerido ? (
              <span className="text-muted-foreground ml-2 font-normal">· {t.sugerido}</span>
            ) : null}
          </legend>
          <div className="flex flex-wrap gap-x-2 gap-y-3">
            {MOMENTOS.map((m) => (
              <Chip
                key={m}
                variant={momentos.includes(m) ? "selected" : "default"}
                onClick={() => setMomentos((l) => toggleItem(l, m))}
              >
                {momentoLabel(m)}
              </Chip>
            ))}
          </div>
          {momentos.map((m) => (
            <input key={m} type="hidden" name="etiquetas_momento" value={m} />
          ))}
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm leading-none font-medium">{t.ocasiones}</legend>
          <div className="flex flex-wrap gap-x-2 gap-y-3">
            {ocasionesVisibles(ocasiones).map((o) => (
              <Chip
                key={o}
                variant={ocasiones.includes(o) ? "selected" : "default"}
                onClick={() => setOcasiones((l) => toggleItem(l, o))}
              >
                {ocasionLabel(o)}
              </Chip>
            ))}
          </div>
          {ocasiones.map((o) => (
            <input key={o} type="hidden" name="etiquetas_ocasion" value={o} />
          ))}
          <div className="flex max-w-sm items-end gap-2">
            <div className="grid flex-1 gap-2">
              <Label htmlFor={`${idPrefix}-ocasion-libre`} className="text-muted-foreground">
                {t.ocasionLibre}
              </Label>
              <Input
                id={`${idPrefix}-ocasion-libre`}
                value={ocasionLibre}
                maxLength={LIMITS.etiquetasOcasion.len}
                placeholder={t.ocasionLibrePlaceholder}
                onChange={(e) => setOcasionLibre(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addLibre();
                  }
                }}
                aria-invalid={ocasionErr ? true : undefined}
                aria-describedby={ocasionErr ? eid("etiquetas_ocasion") : undefined}
              />
            </div>
            <Button type="button" variant="outline" onClick={addLibre}>
              {t.anadirOcasion}
            </Button>
          </div>
          <FieldError id={eid("etiquetas_ocasion")} message={ocasionErr ?? undefined} />
        </fieldset>
      </div>

      {errors && Object.keys(errors).length > 0 ? (
        <p role="alert" className="text-destructive-text text-sm">
          {t.revisaCampos}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t.guardando : submitLabel}
        </Button>
        {cancelHref ? (
          <Button asChild variant="ghost">
            <Link href={cancelHref}>{esComun.cancelar}</Link>
          </Button>
        ) : null}
      </div>
    </form>
  );
}
