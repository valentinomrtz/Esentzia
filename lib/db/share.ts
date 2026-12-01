// API de servidor para el enlace público de la lista de deseos. Ver lib/db/core/share.ts.
import "server-only";
import { getAllowedUser } from "@/lib/auth/session";
import { withDb } from "./client";
import * as core from "./core/share";
import { fail } from "./result";

export type { WishlistShareState } from "./core/share";

export const getWishlistShare = () => withDb((db) => core.getWishlistShare(db));

export async function ensureWishlistShare() {
  const user = await getAllowedUser();
  if (!user) return fail<core.WishlistShareState>("unauthorized");
  return withDb((db) => core.ensureWishlistShare(db, user.id));
}

export async function rotateWishlistShare() {
  const user = await getAllowedUser();
  if (!user) return fail<core.WishlistShareState>("unauthorized");
  return withDb((db) => core.rotateWishlistShare(db, user.id));
}

export const revokeWishlistShare = () => withDb((db) => core.revokeWishlistShare(db));
