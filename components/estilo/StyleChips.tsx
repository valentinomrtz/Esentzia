"use client";

import { useState } from "react";
import { esEstilo } from "@/lib/i18n/estilo";

import { Chip } from "@/components/ui/chip";

const notas = esEstilo.notas;

/** Demo de chips toggle para la guía de estilo. */
export function StyleChips() {
  const [selected, setSelected] = useState<string[]>([notas[3]]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-x-2 gap-y-3">
        {notas.map((n) => (
          <Chip
            key={n}
            variant={selected.includes(n) ? "selected" : "default"}
            onClick={() =>
              setSelected((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]))
            }
          >
            {n}
          </Chip>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-2 gap-y-3">
        <Chip>{esEstilo.chipEstatica}</Chip>
        <Chip variant="selected">{esEstilo.chipEstaticaSel}</Chip>
      </div>
    </div>
  );
}
