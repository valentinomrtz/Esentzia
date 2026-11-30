import type { Metadata } from "next";
import { WifiOff } from "lucide-react";

import { StatusScreen } from "@/components/layout/StatusScreen";
import { es } from "@/lib/i18n/es";

export const metadata: Metadata = { title: es.pwa.offlineTitulo };

export default function OfflinePage() {
  return (
    <StatusScreen
      icon={<WifiOff strokeWidth={1.25} className="size-10" />}
      title={es.pwa.offlineTitulo}
      description={es.pwa.offlineTexto}
    />
  );
}
