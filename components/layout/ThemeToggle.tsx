"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

import { esTema as t } from "@/lib/i18n/tema";
import {
  CLAVE_TEMA,
  TEMAS,
  aplicarTema,
  esTema,
  siguienteTema,
  type Tema,
} from "@/lib/theme/theme";
import { cn } from "@/lib/utils";

const ICONOS: Record<Tema, LucideIcon> = { sistema: Monitor, claro: Sun, oscuro: Moon };
const EVENTO = "esentzia-tema";

function suscribir(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENTO, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENTO, cb);
  };
}

function leer(): Tema {
  try {
    const v = localStorage.getItem(CLAVE_TEMA);
    return esTema(v) ? v : "sistema";
  } catch {
    return "sistema";
  }
}

function elegir(tema: Tema) {
  try {
    localStorage.setItem(CLAVE_TEMA, tema);
  } catch {
    /* almacenamiento bloqueado: el tema solo dura la sesión de la página */
  }
  aplicarTema(tema);
  window.dispatchEvent(new Event(EVENTO));
}

/** Preferencia guardada; en servidor y en la hidratación es "sistema". */
function useTema(): Tema {
  const tema = useSyncExternalStore(suscribir, leer, () => "sistema" as Tema);
  // En "sistema" sigue los cambios de prefers-color-scheme del SO.
  useEffect(() => {
    if (tema !== "sistema") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const alCambiar = () => aplicarTema("sistema");
    mq.addEventListener("change", alCambiar);
    return () => mq.removeEventListener("change", alCambiar);
  }, [tema]);
  return tema;
}

/** "grupo": tres botones (barra lateral). "ciclo": un botón que rota la opción (cabecera móvil). */
export function ThemeToggle({
  variant = "ciclo",
  className,
}: {
  variant?: "grupo" | "ciclo";
  className?: string;
}) {
  const tema = useTema();

  if (variant === "ciclo") {
    const Icono = ICONOS[tema];
    const sig = siguienteTema(tema);
    return (
      <button
        type="button"
        onClick={() => elegir(sig)}
        aria-label={t.ciclo(t[tema], t[sig])}
        className={cn(
          "text-muted-foreground hover:text-foreground flex size-11 items-center justify-center rounded-lg transition-colors",
          className,
        )}
      >
        <Icono strokeWidth={1.5} className="size-5" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div role="group" aria-label={t.grupo} className={cn("flex items-center gap-1", className)}>
      {TEMAS.map((op) => {
        const Icono = ICONOS[op];
        const activo = tema === op;
        return (
          <button
            key={op}
            type="button"
            onClick={() => elegir(op)}
            aria-label={t[op]}
            aria-pressed={activo}
            className={cn(
              "flex size-11 items-center justify-center rounded-lg transition-colors",
              activo ? "bg-accent text-brass-text" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icono strokeWidth={1.5} className="size-5" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
