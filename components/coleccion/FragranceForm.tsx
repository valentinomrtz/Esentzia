"use client";

import Link from "next/link";
import { useActionState, useState, type FormEvent } from "react";
import { ChipListInput } from "@/components/coleccion/ChipListInput";
import { NativeSelect } from "@/components/coleccion/NativeSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  firstError,
  initialFormState,
  type FieldErrors,
  type FormState,
} from "@/lib/coleccion/action-state";
import { parseFragranceForm } from "@/lib/coleccion/form-data";
import { es } from "@/lib/i18n/es";
import { FAMILIAS, isFamiliaSlug } from "@/lib/providers/families";
import { CONCENTRACIONES } from "@/lib/schemas/constants";
import type { Concentracion } from "@/lib/schemas/enums";
import { LIMITS } from "@/lib/schemas/limits";

const t = es.formulario;

export type FragranceFormDefaults = {
  marca?: string;
  nombre?: string;
  anio?: number | null;
  perfumista?: string | null;
  familia_olfativa?: string | null;
  concentracion?: Concentracion | null;
  acordes?: readonly string[];
  notas_salida?: readonly string[];
  notas_corazon?: readonly string[];
  notas_fondo?: readonly string[];
};

export type FragranceFormProps = {
  defaultValues?: FragranceFormDefaults;
  /** Server Action compatible con `useActionState`. Parsear con `parseFragranceForm(formData)`. */
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  cancelHref?: string;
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

/** Formulario de una ficha de perfume manual (alta y edición). */
export function FragranceForm({
  defaultValues = {},
  action,
  submitLabel,
  cancelHref,
  idPrefix = "frag",
}: FragranceFormProps) {
  const d = defaultValues;
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);

  const [marca, setMarca] = useState(d.marca ?? "");
  const [nombre, setNombre] = useState(d.nombre ?? "");
  const [anio, setAnio] = useState(d.anio != null ? String(d.anio) : "");
  const [perfumista, setPerfumista] = useState(d.perfumista ?? "");
  const [familia, setFamilia] = useState(d.familia_olfativa ?? "");
  const [concentracion, setConcentracion] = useState<string>(d.concentracion ?? "");
  const [acordes, setAcordes] = useState<string[]>([...(d.acordes ?? [])]);
  const [salida, setSalida] = useState<string[]>([...(d.notas_salida ?? [])]);
  const [corazon, setCorazon] = useState<string[]>([...(d.notas_corazon ?? [])]);
  const [fondo, setFondo] = useState<string[]>([...(d.notas_fondo ?? [])]);

  const errors = clientErrors ?? state.fieldErrors;
  const err = (f: string) => firstError(errors, f);
  const eid = (f: string) => `${idPrefix}-${f}-error`;
  const describe = (f: string) => (err(f) ? eid(f) : undefined);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    const parsed = parseFragranceForm(new FormData(e.currentTarget));
    if (!parsed.ok) {
      e.preventDefault();
      setClientErrors(parsed.fieldErrors);
    } else {
      setClientErrors(null);
    }
  }

  const familiaLibre = familia !== "" && !isFamiliaSlug(familia) ? familia : null;

  return (
    <form
      action={formAction}
      onSubmit={onSubmit}
      noValidate
      className="space-y-6"
      aria-busy={pending}
    >
      {state.status === "error" && state.message ? (
        <p role="alert" className="text-destructive-text text-sm">
          {state.message}
        </p>
      ) : null}
      {state.status === "success" && state.message ? (
        <p role="status" className="text-brass-text text-sm">
          {state.message}
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-marca`}>{t.marca}</Label>
          <Input
            id={`${idPrefix}-marca`}
            name="marca"
            required
            maxLength={LIMITS.marca}
            autoComplete="off"
            value={marca}
            onChange={(e) => setMarca(e.target.value)}
            aria-invalid={err("marca") ? true : undefined}
            aria-describedby={describe("marca")}
          />
          <FieldError id={eid("marca")} message={err("marca")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-nombre`}>{t.nombre}</Label>
          <Input
            id={`${idPrefix}-nombre`}
            name="nombre"
            required
            maxLength={LIMITS.nombre}
            autoComplete="off"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            aria-invalid={err("nombre") ? true : undefined}
            aria-describedby={describe("nombre")}
          />
          <FieldError id={eid("nombre")} message={err("nombre")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-anio`}>{t.anio}</Label>
          <Input
            id={`${idPrefix}-anio`}
            name="anio"
            inputMode="numeric"
            placeholder="2012"
            value={anio}
            onChange={(e) => setAnio(e.target.value)}
            aria-invalid={err("anio") ? true : undefined}
            aria-describedby={describe("anio")}
          />
          <FieldError id={eid("anio")} message={err("anio")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-perfumista`}>{t.perfumista}</Label>
          <Input
            id={`${idPrefix}-perfumista`}
            name="perfumista"
            maxLength={LIMITS.perfumista}
            value={perfumista}
            onChange={(e) => setPerfumista(e.target.value)}
            aria-invalid={err("perfumista") ? true : undefined}
            aria-describedby={describe("perfumista")}
          />
          <FieldError id={eid("perfumista")} message={err("perfumista")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-familia`}>{t.familia}</Label>
          <NativeSelect
            id={`${idPrefix}-familia`}
            name="familia_olfativa"
            value={familia}
            onChange={(e) => setFamilia(e.target.value)}
            aria-invalid={err("familia_olfativa") ? true : undefined}
            aria-describedby={describe("familia_olfativa")}
          >
            <option value="">{t.sinFamilia}</option>
            {familiaLibre ? <option value={familiaLibre}>{familiaLibre}</option> : null}
            {FAMILIAS.map((f) => (
              <option key={f.slug} value={f.slug}>
                {f.label}
              </option>
            ))}
          </NativeSelect>
          <FieldError id={eid("familia_olfativa")} message={err("familia_olfativa")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-concentracion`}>{t.concentracion}</Label>
          <NativeSelect
            id={`${idPrefix}-concentracion`}
            name="concentracion"
            value={concentracion}
            onChange={(e) => setConcentracion(e.target.value)}
            aria-invalid={err("concentracion") ? true : undefined}
            aria-describedby={describe("concentracion")}
          >
            <option value="">{t.sinConcentracion}</option>
            {CONCENTRACIONES.map((c) => (
              <option key={c} value={c}>
                {es.enums.concentracion[c]}
              </option>
            ))}
          </NativeSelect>
          <FieldError id={eid("concentracion")} message={err("concentracion")} />
        </div>
      </div>

      <ChipListInput
        name="acordes"
        label={t.acordes}
        value={acordes}
        onChange={setAcordes}
        maxItems={LIMITS.acordes.items}
        maxLen={LIMITS.acordes.len}
        error={err("acordes")}
        errorId={eid("acordes")}
      />
      <ChipListInput
        name="notas_salida"
        label={t.notasSalida}
        value={salida}
        onChange={setSalida}
        maxItems={LIMITS.notas.items}
        maxLen={LIMITS.notas.len}
        error={err("notas_salida")}
        errorId={eid("notas_salida")}
      />
      <ChipListInput
        name="notas_corazon"
        label={t.notasCorazon}
        value={corazon}
        onChange={setCorazon}
        maxItems={LIMITS.notas.items}
        maxLen={LIMITS.notas.len}
        error={err("notas_corazon")}
        errorId={eid("notas_corazon")}
      />
      <ChipListInput
        name="notas_fondo"
        label={t.notasFondo}
        value={fondo}
        onChange={setFondo}
        maxItems={LIMITS.notas.items}
        maxLen={LIMITS.notas.len}
        error={err("notas_fondo")}
        errorId={eid("notas_fondo")}
      />

      {clientErrors ? (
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
            <Link href={cancelHref}>{es.comun.cancelar}</Link>
          </Button>
        ) : null}
      </div>
    </form>
  );
}
