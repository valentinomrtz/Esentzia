"use client";

import { LogOut } from "lucide-react";

import { signOut } from "@/lib/auth/actions";
import { clearPrivateCaches } from "@/lib/auth/clear-caches";
import { esAuth } from "@/lib/i18n/auth";

/** Antes de la Server Action borra las cachés privadas del service worker (es un POST y el SW no lo ve). */
async function cerrarSesion() {
  await clearPrivateCaches();
  await signOut();
}

export function SignOutButton() {
  return (
    <form action={cerrarSesion}>
      <button
        type="submit"
        className="text-muted-foreground hover:text-foreground flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors"
      >
        <LogOut strokeWidth={1.5} className="size-5" aria-hidden="true" />
        <span>{esAuth.cerrarSesion}</span>
      </button>
    </form>
  );
}
