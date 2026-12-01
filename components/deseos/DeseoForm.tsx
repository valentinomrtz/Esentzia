"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ChipListInput } from "@/components/coleccion/ChipListInput";
import { useNativeValidation } from "@/components/coleccion/native-validation";
import { NativeSelect } from "@/components/coleccion/NativeSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { firstError, initialFormState, type FormState } from "@/lib/coleccion/action-state";
import { FAMILIAS, isFamiliaSlug } from "@/lib/providers/families";
import { LIMITS } from "@/lib/schemas/limits";
import { esLista } from "@/lib/i18n/lista";
import { esFormulario } from "@/lib/i18n/formulario";

const t = esLista;

export type DeseoFormDefaults = {
  marca?: string;
  nombre?: string;
  familia_olfativa?: string | null;
  acordes?: readonly string[];
  motivo?: string | null;
  precio_objetivo?: number | null;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-destructive-text text-sm">
      {message}
    </p>
  );
}

/** Formulario corto de un deseo (alta y edición). El servidor valida con `parseDeseoForm`. */
export function DeseoForm({
  defaultValues = {},
  action,
  submitLabel,
  idPrefix = "deseo",
}: {
  defaultValues?: DeseoFormDefaults;
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  idPrefix?: string;
}) {
  const d = defaultValues;
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const [familia, setFamilia] = useState(d.familia_olfativa ?? "");
  const [notas, setNotas] = useState<string[]>([...(d.acordes ?? [])]);
  const nv = useNativeValidation();
  const errors = nv.merge(state.fieldErrors);
  const err = (f: string) => firstError(errors, f);
  const eid = (f: string) => `${idPrefix}-${f}-error`;
  const familiaLibre = familia !== "" && !isFamiliaSlug(familia) ? familia : null;

  return (
    <form action={formAction} {...nv.formProps} className="space-y-6" aria-busy={pending}>
      {state.status === "error" && state.message ? (
        <p role="alert" className="text-destructive-text text-sm">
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
            defaultValue={d.marca ?? ""}
            aria-invalid={err("marca") ? true : undefined}
            aria-describedby={err("marca") ? eid("marca") : undefined}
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
            defaultValue={d.nombre ?? ""}
            aria-invalid={err("nombre") ? true : undefined}
            aria-describedby={err("nombre") ? eid("nombre") : undefined}
          />
          <FieldError id={eid("nombre")} message={err("nombre")} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-familia`}>{t.familia}</Label>
        <NativeSelect
          id={`${idPrefix}-familia`}
          name="familia_olfativa"
          value={familia}
          onChange={(e) => setFamilia(e.target.value)}
          aria-invalid={err("familia_olfativa") ? true : undefined}
          aria-describedby={err("familia_olfativa") ? eid("familia_olfativa") : undefined}
        >
          <option value="">{esFormulario.sinFamilia}</option>
          {familiaLibre ? <option value={familiaLibre}>{familiaLibre}</option> : null}
          {FAMILIAS.map((f) => (
            <option key={f.slug} value={f.slug}>
              {f.label}
            </option>
          ))}
        </NativeSelect>
        <FieldError id={eid("familia_olfativa")} message={err("familia_olfativa")} />
      </div>

      <ChipListInput
        name="acordes"
        label={t.notasPrincipales}
        value={notas}
        onChange={setNotas}
        maxItems={LIMITS.acordes.items}
        maxLen={LIMITS.acordes.len}
        error={err("acordes")}
        errorId={eid("acordes")}
      />

      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-motivo`}>{t.motivoLabel}</Label>
        <Textarea
          id={`${idPrefix}-motivo`}
          name="motivo"
          rows={3}
          maxLength={LIMITS.motivo}
          placeholder={t.motivoPlaceholder}
          defaultValue={d.motivo ?? ""}
          aria-invalid={err("motivo") ? true : undefined}
          aria-describedby={err("motivo") ? eid("motivo") : undefined}
        />
        <FieldError id={eid("motivo")} message={err("motivo")} />
      </div>

      <div className="max-w-xs space-y-2">
        <Label htmlFor={`${idPrefix}-precio`}>{t.precioLabel}</Label>
        <Input
          id={`${idPrefix}-precio`}
          name="precio_objetivo"
          type="number"
          inputMode="decimal"
          min={0}
          max={LIMITS.precioObjetivo.max}
          step="any"
          placeholder={t.precioPlaceholder}
          defaultValue={d.precio_objetivo != null ? String(d.precio_objetivo) : ""}
          aria-invalid={err("precio_objetivo") ? true : undefined}
          aria-describedby={err("precio_objetivo") ? eid("precio_objetivo") : undefined}
        />
        <FieldError id={eid("precio_objetivo")} message={err("precio_objetivo")} />
      </div>

      {errors ? (
        <p role="alert" className="text-destructive-text text-sm">
          {esFormulario.revisaCampos}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t.guardando : submitLabel}
        </Button>
        <Button asChild variant="ghost">
          <Link href="/deseos">{t.cancelar}</Link>
        </Button>
      </div>
    </form>
  );
}
