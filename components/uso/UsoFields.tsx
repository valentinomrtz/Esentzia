"use client";

import { useState } from "react";
import { ChoiceScale } from "@/components/coleccion/ChoiceScale";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { firstError, type FieldErrors } from "@/lib/coleccion/action-state";
import { ocasionLabel } from "@/lib/coleccion/labels";
import { OCASIONES_SUGERIDAS } from "@/lib/schemas/constants";
import { LIMITS } from "@/lib/schemas/limits";
import { hoyMadrid } from "@/lib/fecha";
import { esUso } from "@/lib/i18n/uso";

const t = esUso;

export type UsoFieldsDefaults = {
  fecha?: string;
  ocasion_texto?: string | null;
  valoracion_del_dia?: number | null;
  nota?: string | null;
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
 * Campos del uso: ocasión (chips + libre), valoración del día, nota y fecha (por defecto hoy;
 * con `fechaVisible` el campo se muestra siempre, si no queda tras "Cambiar la fecha").
 */
export function UsoFields({
  defaults = {},
  errors,
  idPrefix = "uso",
  fechaVisible = false,
}: {
  defaults?: UsoFieldsDefaults;
  errors?: FieldErrors;
  idPrefix?: string;
  fechaVisible?: boolean;
}) {
  const [ocasion, setOcasion] = useState(defaults.ocasion_texto ?? "");
  const [valoracion, setValoracion] = useState<number | null>(defaults.valoracion_del_dia ?? null);
  const [nota, setNota] = useState(defaults.nota ?? "");
  const [fecha, setFecha] = useState(() => defaults.fecha ?? hoyMadrid());
  const [verFecha, setVerFecha] = useState(fechaVisible);
  const err = (f: string) => firstError(errors, f);
  const eid = (f: string) => `${idPrefix}-${f}-error`;
  const ocasionNorm = ocasion.trim().toLowerCase();

  return (
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm leading-none font-medium">{t.ocasion}</legend>
        <div className="flex flex-wrap gap-x-2 gap-y-3">
          {OCASIONES_SUGERIDAS.map((o) => (
            <Chip
              key={o}
              variant={ocasionNorm === o ? "selected" : "default"}
              onClick={() => setOcasion(ocasionNorm === o ? "" : o)}
            >
              {ocasionLabel(o)}
            </Chip>
          ))}
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${idPrefix}-ocasion`} className="text-muted-foreground">
            {t.ocasionLibre}
          </Label>
          <Input
            id={`${idPrefix}-ocasion`}
            name="ocasion_texto"
            value={ocasion}
            maxLength={LIMITS.ocasionTexto}
            placeholder={t.ocasionLibrePlaceholder}
            onChange={(e) => setOcasion(e.target.value)}
            aria-invalid={err("ocasion_texto") ? true : undefined}
            aria-describedby={err("ocasion_texto") ? eid("ocasion_texto") : undefined}
          />
          <FieldError id={eid("ocasion_texto")} message={err("ocasion_texto")} />
        </div>
      </fieldset>

      <ChoiceScale
        name="valoracion_del_dia"
        legend={t.valoracion}
        variant="stars"
        value={valoracion}
        onChange={setValoracion}
        labelFor={t.valoracionOpcion}
        emptyLabel={t.sinValoracion}
        error={err("valoracion_del_dia")}
        errorId={eid("valoracion_del_dia")}
      />

      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-nota`}>{t.nota}</Label>
        <Textarea
          id={`${idPrefix}-nota`}
          name="nota"
          rows={3}
          maxLength={LIMITS.notaUso}
          placeholder={t.notaPlaceholder}
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          aria-invalid={err("nota") ? true : undefined}
          aria-describedby={err("nota") ? eid("nota") : undefined}
        />
        <FieldError id={eid("nota")} message={err("nota")} />
      </div>

      <div className="space-y-2">
        {verFecha ? (
          <>
            <Label htmlFor={`${idPrefix}-fecha`}>{t.fecha}</Label>
            <Input
              id={`${idPrefix}-fecha`}
              name="fecha"
              type="date"
              min={LIMITS.fechaMin}
              max={hoyMadrid()}
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              aria-invalid={err("fecha") ? true : undefined}
              aria-describedby={err("fecha") ? eid("fecha") : undefined}
            />
          </>
        ) : (
          <>
            <input type="hidden" name="fecha" value={fecha} />
            <Button
              type="button"
              variant="ghost"
              className="text-muted-foreground -ml-3"
              onClick={() => setVerFecha(true)}
            >
              {t.cambiarFecha}
            </Button>
          </>
        )}
        <FieldError id={eid("fecha")} message={err("fecha")} />
      </div>
    </div>
  );
}
