// API de servidor para `usage_log` (cliente con la sesión en cookies). Ver lib/db/core/usage.ts.
import "server-only";
import type { UsageLogInsertInput, UsageLogUpdateInput } from "@/lib/schemas/usage-log";
import type { UsageFilters } from "@/lib/uso/filters";
import { withDb } from "./client";
import * as core from "./core/usage";

export type { UsageFragrance, UsageStat, UsageWithItem } from "./core/usage";

export const logUsage = (input: UsageLogInsertInput) => withDb((db) => core.logUsage(db, input));
export const listUsage = (filters?: UsageFilters) => withDb((db) => core.listUsage(db, filters));
export const updateUsage = (id: string, input: UsageLogUpdateInput) =>
  withDb((db) => core.updateUsage(db, id, input));
export const deleteUsage = (id: string) => withDb((db) => core.deleteUsage(db, id));
export const usageStats = () => withDb((db) => core.usageStats(db));
