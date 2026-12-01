"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { es } from "@/lib/i18n/es";

export function PrintButton() {
  return (
    <Button type="button" onClick={() => window.print()}>
      <Printer aria-hidden strokeWidth={1.5} />
      {es.exportar.imprimir}
    </Button>
  );
}
