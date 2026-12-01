// API de servidor para el enlace público de la lista de deseos. Ver lib/db/core/share.ts.
// withDb comprueba sesión + allowlist; la BD solo actúa sobre la fila de auth.uid().
import "server-only";
import { withDb } from "./client";
import * as core from "./core/share";

export type { WishlistShareState } from "./core/share";

export const getWishlistShare = () => withDb((db) => core.getWishlistShare(db));
export const ensureWishlistShare = () => withDb((db) => core.ensureWishlistShare(db));
export const rotateWishlistShare = () => withDb((db) => core.rotateWishlistShare(db));
export const revokeWishlistShare = () => withDb((db) => core.revokeWishlistShare(db));
