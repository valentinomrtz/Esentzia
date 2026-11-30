"use client";

import { useEffect } from "react";

import { clearPrivateCaches } from "@/lib/auth/clear-caches";

/** En /login no hay sesión: borra las cachés privadas del SW (cubre cierres por expiración o /auth/signout). */
export function ClearPrivateCaches() {
  useEffect(() => {
    void clearPrivateCaches();
  }, []);
  return null;
}
