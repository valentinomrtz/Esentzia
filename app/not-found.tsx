import Link from "next/link";
import { Compass } from "lucide-react";

import { StatusScreen } from "@/components/layout/StatusScreen";
import { Button } from "@/components/ui/button";
import { es } from "@/lib/i18n/es";

export default function NotFound() {
  return (
    <StatusScreen
      icon={<Compass strokeWidth={1.25} className="size-10" />}
      title={es.estados.noEncontradoTitulo}
      description={es.estados.noEncontradoTexto}
    >
      <Button asChild>
        <Link href="/">{es.estados.volverInicio}</Link>
      </Button>
    </StatusScreen>
  );
}
