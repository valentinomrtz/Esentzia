"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";

import { StatusScreen } from "@/components/layout/StatusScreen";
import { Button } from "@/components/ui/button";
import { esEstados } from "@/lib/i18n/estados";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <StatusScreen
      icon={<TriangleAlert strokeWidth={1.25} className="size-10" />}
      title={esEstados.errorTitulo}
      description={esEstados.errorTexto}
    >
      <Button onClick={() => reset()}>{esEstados.reintentar}</Button>
      <Button variant="outline" asChild>
        <Link href="/">{esEstados.volverInicio}</Link>
      </Button>
    </StatusScreen>
  );
}
