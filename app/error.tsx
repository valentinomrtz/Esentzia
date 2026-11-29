"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";

import { StatusScreen } from "@/components/layout/StatusScreen";
import { Button } from "@/components/ui/button";
import { es } from "@/lib/i18n/es";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <StatusScreen
      icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
      title={es.estados.errorTitulo}
      description={es.estados.errorTexto}
    >
      <Button onClick={() => reset()}>{es.estados.reintentar}</Button>
      <Button variant="outline" asChild>
        <Link href="/">{es.estados.volverInicio}</Link>
      </Button>
    </StatusScreen>
  );
}
