// API de servidor para `recommendation_history`: crea el cliente con la sesión (cookies) y
// delega en lib/db/core/recommendations.ts.
import "server-only";
import type { RecommendationHistoryInsertInput } from "@/lib/schemas/recommendation";
import { withDb } from "./client";
import * as core from "./core/recommendations";

export type { ItemMinimo } from "./core/recommendations";

export const saveRecommendation = (input: RecommendationHistoryInsertInput) =>
  withDb((db) => core.saveRecommendation(db, input));

export const listRecommendations = (limit?: number) =>
  withDb((db) => core.listRecommendations(db, limit));

export const getRecommendation = (id: string) => withDb((db) => core.getRecommendation(db, id));

export const listItemsMinimos = (ids: readonly string[]) =>
  withDb((db) => core.listItemsMinimos(db, ids));
