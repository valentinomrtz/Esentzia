// Tipos de dominio derivados del esquema de Supabase.
// `database.ts` se genera con `npm run db:types` (escribe y formatea). No editar a mano.
import type { Database, Tables, TablesInsert, TablesUpdate } from "./database";

export type { Database, Json, Enums, Tables, TablesInsert, TablesUpdate } from "./database";
export { Constants } from "./database";

export type TableName = keyof Database["public"]["Tables"];
export type EnumName = keyof Database["public"]["Enums"];

// Filas
export type Fragrance = Tables<"fragrances">;
export type CollectionItem = Tables<"collection_items">;
export type UsageLog = Tables<"usage_log">;
export type WishlistItem = Tables<"wishlist">;
export type RecommendationHistory = Tables<"recommendation_history">;

// Inserciones
export type FragranceInsert = TablesInsert<"fragrances">;
export type CollectionItemInsert = TablesInsert<"collection_items">;
export type UsageLogInsert = TablesInsert<"usage_log">;
export type WishlistItemInsert = TablesInsert<"wishlist">;
export type RecommendationHistoryInsert = TablesInsert<"recommendation_history">;

// Actualizaciones
export type FragranceUpdate = TablesUpdate<"fragrances">;
export type CollectionItemUpdate = TablesUpdate<"collection_items">;
export type UsageLogUpdate = TablesUpdate<"usage_log">;
export type WishlistItemUpdate = TablesUpdate<"wishlist">;
export type RecommendationHistoryUpdate = TablesUpdate<"recommendation_history">;

// Enums de Postgres: una sola fuente, las listas de `lib/schemas/enums.ts` (un test las
// compara con `Constants` generado). Para el tipo crudo de la BD, usa `Enums<"...">`.
export type {
  Concentracion,
  Fuente,
  Estacion,
  Momento,
  EstadoDeseo,
  ImagenOrigen,
  GeneroPercibido,
} from "@/lib/schemas/enums";

/** Ítem de colección con su ficha de perfume embebida (select `*, fragrance:fragrances(*)`). */
export type CollectionItemWithFragrance = CollectionItem & { fragrance: Fragrance };
