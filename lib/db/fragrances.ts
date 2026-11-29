// API de servidor para `fragrances`: crea el cliente con la sesión (cookies) y delega en
// lib/db/core/fragrances.ts. Usar desde Server Actions, Route Handlers o Server Components.
import "server-only";
import type { NormalizedFragrance } from "@/lib/providers/types";
import type { FragranceEditInput, FragranceInsertInput } from "@/lib/schemas/fragrance";
import { withDb } from "./client";
import * as core from "./core/fragrances";

export type { ImagenesBorradas, UpsertFragranceResult } from "./core/fragrances";

export const upsertFragranceFromProvider = (
  normalized: NormalizedFragrance,
  opts?: { actualizar?: boolean },
) => withDb((db) => core.upsertFragranceFromProvider(db, normalized, opts));

export const createManualFragrance = (input: FragranceInsertInput) =>
  withDb((db) => core.createManualFragrance(db, input));

export const updateFragrance = (id: string, input: FragranceEditInput) =>
  withDb((db) => core.updateFragrance(db, id, input));

export const getFragrance = (id: string) => withDb((db) => core.getFragrance(db, id));

export const deleteFragrance = (id: string) => withDb((db) => core.deleteFragrance(db, id));
