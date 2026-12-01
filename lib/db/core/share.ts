// Gestión del enlace público de la lista de deseos (B3) con cliente inyectado. RLS aísla por
// usuario: cada usuario solo ve y modifica su propia fila de `wishlist_share`.
import "server-only";
import type { DbClient } from "../client";
import { fail, fromPostgrestError, ok, type DbResult } from "../result";
import { generateShareToken, shareTokenSchema } from "../share-token";

/** Estado del enlace que ve el propietario. `token` solo si está activo. */
export type WishlistShareState =
  { activo: false } | { activo: true; token: string; creadoEn: string };

function toState(row: { token: string; created_at: string; revoked_at: string | null } | null) {
  if (!row || row.revoked_at) return { activo: false } as const;
  // Defensa: nunca se devuelve un token con formato inesperado.
  if (!shareTokenSchema.safeParse(row.token).success) return { activo: false } as const;
  return { activo: true, token: row.token, creadoEn: row.created_at } as const;
}

export async function getWishlistShare(db: DbClient): Promise<DbResult<WishlistShareState>> {
  const res = await db.from("wishlist_share").select("token, created_at, revoked_at").maybeSingle();
  if (res.error) return fromPostgrestError(res.error);
  return ok(toState(res.data));
}

/**
 * Crea el enlace o, si ya hay uno, lo sustituye por un token NUEVO (el anterior deja de
 * funcionar en el acto). El token se genera aquí, en el servidor, con crypto.randomBytes.
 */
export async function rotateWishlistShare(
  db: DbClient,
  userId: string,
): Promise<DbResult<WishlistShareState>> {
  const res = await db
    .from("wishlist_share")
    .upsert(
      {
        user_id: userId,
        token: generateShareToken(),
        created_at: new Date().toISOString(),
        revoked_at: null,
      },
      { onConflict: "user_id" },
    )
    .select("token, created_at, revoked_at")
    .single();
  if (res.error) return fromPostgrestError(res.error);
  const state = toState(res.data);
  return state.activo ? ok(state) : fail("db_error");
}

/** Crea el enlace solo si no hay uno activo; si lo hay, lo devuelve tal cual. */
export async function ensureWishlistShare(
  db: DbClient,
  userId: string,
): Promise<DbResult<WishlistShareState>> {
  const current = await getWishlistShare(db);
  if (!current.ok) return current;
  if (current.data.activo) return current;
  return rotateWishlistShare(db, userId);
}

/** Revoca el enlace (inmediato: la página pública consulta la BD en cada petición). */
export async function revokeWishlistShare(db: DbClient): Promise<DbResult<WishlistShareState>> {
  const res = await db
    .from("wishlist_share")
    .update({ revoked_at: new Date().toISOString() })
    .is("revoked_at", null)
    .select("id");
  if (res.error) return fromPostgrestError(res.error);
  return ok({ activo: false });
}
