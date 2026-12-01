// API de servidor para `collection_items`: crea el cliente con la sesión (cookies) y delega
// en lib/db/core/collection.ts. Usar desde Server Actions, Route Handlers o Server Components.
import "server-only";
import type { CollectionFilters, CollectionFiltersInput } from "@/lib/schemas/collection-filters";
import type { CollectionItemUpdateInput } from "@/lib/schemas/collection-item";
import { withDb } from "./client";
import * as core from "./core/collection";

export type { DatosPersonales, DeleteCollectionItemResult } from "./core/collection";

export const addToCollection = (fragranceId: string, personalData?: core.DatosPersonales) =>
  withDb((db) => core.addToCollection(db, fragranceId, personalData));

export const updateCollectionItem = (id: string, input: CollectionItemUpdateInput) =>
  withDb((db) => core.updateCollectionItem(db, id, input));

export const archiveCollectionItem = (id: string) =>
  withDb((db) => core.archiveCollectionItem(db, id));

export const unarchiveCollectionItem = (id: string) =>
  withDb((db) => core.unarchiveCollectionItem(db, id));

export const deleteCollectionItem = (id: string) =>
  withDb((db) => core.deleteCollectionItem(db, id));

export const countCollectionItemsForFragrance = (fragranceId: string) =>
  withDb((db) => core.countCollectionItemsForFragrance(db, fragranceId));

export const findCollectionItemByFragrance = (fragranceId: string) =>
  withDb((db) => core.findCollectionItemByFragrance(db, fragranceId));

export const getCollectionItem = (id: string) => withDb((db) => core.getCollectionItem(db, id));

export const listCollection = (filters?: CollectionFiltersInput | CollectionFilters) =>
  withDb((db) => core.listCollection(db, filters));
