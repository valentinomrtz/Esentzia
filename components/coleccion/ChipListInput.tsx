"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { splitList } from "@/lib/coleccion/lists";
import { esFormulario } from "@/lib/i18n/formulario";

type Props = {
  /** Nombre del campo: se envía un valor por elemento (`formData.getAll(name)`). */
  name: string;
  label: string;
  value: string[];
  onChange: (next: string[]) => void;
  maxItems: number;
  maxLen: number;
  error?: string;
  errorId?: string;
};

/** Lista editable de textos cortos (acordes, notas): chips con quitar + campo para añadir. */
export function ChipListInput({
  name,
  label,
  value,
  onChange,
  maxItems,
  maxLen,
  error,
  errorId,
}: Props) {
  const [draft, setDraft] = useState("");
  const inputId = `${name}-input`;

  function commit(raw: string) {
    const parts = splitList(raw);
    if (parts.length === 0) return;
    const next = [...value];
    for (const p of parts) {
      if (next.length >= maxItems) break;
      if (!next.some((x) => x.toLowerCase() === p.toLowerCase())) next.push(p.slice(0, maxLen));
    }
    onChange(next);
    setDraft("");
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>{label}</Label>
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-x-2 gap-y-3" aria-label={label}>
          {value.map((v) => (
            <li key={v}>
              <span className="label-caps border-border inline-flex min-h-8 items-center gap-1 rounded-full border py-1 pr-1 pl-3">
                {v}
                <button
                  type="button"
                  aria-label={esFormulario.listaQuitar(v)}
                  onClick={() => onChange(value.filter((x) => x !== v))}
                  className="hover:bg-muted relative inline-flex size-6 items-center justify-center rounded-full before:absolute before:-inset-2.5 before:content-['']"
                >
                  <X aria-hidden strokeWidth={1.5} className="size-3.5" />
                </button>
              </span>
              <input type="hidden" name={name} value={v} />
            </li>
          ))}
        </ul>
      ) : null}
      <Input
        id={inputId}
        value={draft}
        maxLength={maxLen * 4}
        onChange={(e) => {
          const v = e.target.value;
          if (v.includes(",")) commit(v);
          else setDraft(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(draft);
          } else if (e.key === "Backspace" && draft === "" && value.length > 0) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => commit(draft)}
        placeholder={esFormulario.listaAyuda}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        disabled={value.length >= maxItems}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-destructive-text text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
