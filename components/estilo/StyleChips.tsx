"use client";

import { useState } from "react";

import { Chip } from "@/components/ui/chip";
import { es } from "@/lib/i18n/es";

const notas = es.estilo.notas;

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
        <Chip>{es.estilo.chipEstatica}</Chip>
        <Chip variant="selected">{es.estilo.chipEstaticaSel}</Chip>
      </div>
    </div>
  );
}
