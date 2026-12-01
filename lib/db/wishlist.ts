// API de servidor para `wishlist` (cliente con la sesión en cookies). Ver lib/db/core/wishlist.ts.
import "server-only";
import type { EstadoDeseo } from "@/lib/schemas/enums";
import type { WishlistInsertInput, WishlistUpdateInput } from "@/lib/schemas/wishlist";
import { withDb } from "./client";
import type { DatosPersonales } from "./core/collection";
import * as core from "./core/wishlist";

export const addWishlist = (input: WishlistInsertInput) =>
  withDb((db) => core.addWishlist(db, input));
export const updateWishlist = (id: string, input: WishlistUpdateInput) =>
  withDb((db) => core.updateWishlist(db, id, input));
export const setWishlistEstado = (id: string, estado: EstadoDeseo) =>
  withDb((db) => core.setWishlistEstado(db, id, estado));
export const deleteWishlist = (id: string) => withDb((db) => core.deleteWishlist(db, id));
export const getWishlistItem = (id: string) => withDb((db) => core.getWishlistItem(db, id));
export const listWishlist = (filters?: { estado?: EstadoDeseo }) =>
  withDb((db) => core.listWishlist(db, filters));
export const countWishlistByEstado = () => withDb((db) => core.countWishlistByEstado(db));
export const moveWishlistToCollection = (id: string, datosPersonales?: DatosPersonales) =>
  withDb((db) => core.moveWishlistToCollection(db, id, datosPersonales));
