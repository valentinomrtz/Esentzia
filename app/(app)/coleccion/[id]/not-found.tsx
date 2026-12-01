import { Compass } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { es } from "@/lib/i18n/es";

export default function NotFound() {
  return (
    <EmptyState
      className="mt-6"
      icon={<Compass strokeWidth={1.25} className="size-10" />}
      title={es.ficha.noEncontradoTitulo}
      description={es.ficha.noEncontradoTexto}
      action={
        <Button asChild>
          <Link href="/coleccion">{es.ficha.volver}</Link>
        </Button>
      }
    />
  );
}
