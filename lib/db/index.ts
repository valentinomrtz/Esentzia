// Capa de datos (solo servidor). Ver lib/db/core/* para las versiones con cliente inyectado.
import "server-only";
export * from "./result";
export type { DbClient } from "./client";
export * from "./fragrances";
export * from "./collection";
export * from "./recommendations";
export * from "./usage";
export * from "./wishlist";
export * from "./share";
