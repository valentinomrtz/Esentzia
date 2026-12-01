"use client";

import { useRef, useState } from "react";

/**
 * Estado de un diálogo cuyo contenido (Radix) se carga bajo demanda con `next/dynamic`.
 * El botón disparador se pinta desde el servidor como un botón normal; el diálogo se monta
 * en el primer clic. `onCloseAutoFocus` devuelve el foco al botón, como haría `DialogTrigger`.
 */
export function useLazyDialog() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return {
    open,
    setOpen,
    mounted,
    triggerRef,
    openDialog: () => {
      setMounted(true);
      setOpen(true);
    },
    restoreFocus: (e: Event) => {
      e.preventDefault();
      triggerRef.current?.focus();
    },
  };
}
