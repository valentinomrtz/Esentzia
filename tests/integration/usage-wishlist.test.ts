// Integración de lib/db/core/{usage,wishlist} contra el proyecto Supabase remoto (mismo patrón
// que tests/integration/db.test.ts): usuarios temporales, se omite sin variables de entorno.
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/types";
import type { DbClient } from "@/lib/db/client";

vi.mock("server-only", () => ({}));

const coll = await import("@/lib/db/core/collection");
const frags = await import("@/lib/db/core/fragrances");
const usage = await import("@/lib/db/core/usage");
const wish = await import("@/lib/db/core/wishlist");

try {
  process.loadEnvFile?.(".env.local");
} catch {
  // Sin .env.local: se usan las variables del entorno, si las hay.
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasEnv = Boolean(SUPABASE_URL && ANON && SERVICE);
const TIMEOUT = 60_000;
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

function unwrap<T>(r: { ok: true; data: T } | { ok: false; code: string; message: string }): T {
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return r.data;
}

const describeDb = hasEnv ? describe : describe.skip;

describeDb("lib/db: usage_log y wishlist", { timeout: TIMEOUT }, () => {
  let admin: DbClient;
  let db: DbClient;
  let otro: DbClient;
  const userIds: string[] = [];

  async function createTestUser(): Promise<DbClient> {
    const email = `uw-test+${randomUUID()}@example.com`;
    const password = randomBytes(24).toString("base64url");
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw new Error(`No se pudo crear el usuario: ${error?.message}`);
    userIds.push(data.user.id);
    const client = createClient<Database>(SUPABASE_URL!, ANON!, clientOptions);
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) throw new Error(`No se pudo iniciar sesión: ${signIn.error.message}`);
    return client;
  }

  beforeAll(async () => {
    admin = createClient<Database>(SUPABASE_URL!, SERVICE!, clientOptions);
    db = await createTestUser();
    otro = await createTestUser();
  }, TIMEOUT);

  afterAll(async () => {
    if (!admin) return;
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
  }, TIMEOUT);

  let itemA = "";
  let itemB = "";
  let usoId = "";

  it("logUsage y listUsage con filtros", async () => {
    const fa = unwrap(await frags.createManualFragrance(db, { marca: "Marca A", nombre: "Uno" }));
    const fb = unwrap(await frags.createManualFragrance(db, { marca: "Marca B", nombre: "Dos" }));
    itemA = unwrap(await coll.addToCollection(db, fa.id)).id;
    itemB = unwrap(await coll.addToCollection(db, fb.id)).id;

    const u1 = unwrap(
      await usage.logUsage(db, {
        collection_item_id: itemA,
        fecha: "2026-03-01",
        ocasion_texto: "cita",
        valoracion_del_dia: 5,
        nota: "genial",
      }),
    );
    usoId = u1.id;
    unwrap(
      await usage.logUsage(db, {
        collection_item_id: itemB,
        fecha: "2026-03-10",
        ocasion_texto: "trabajo",
        valoracion_del_dia: 2,
      }),
    );
    unwrap(await usage.logUsage(db, { collection_item_id: itemA, fecha: "2026-04-01" }));

    const todos = unwrap(await usage.listUsage(db));
    expect(todos.map((u) => u.fecha)).toEqual(["2026-04-01", "2026-03-10", "2026-03-01"]);
    expect(todos[0]!.collection_item.fragrance.marca).toBe("Marca A");

    expect(unwrap(await usage.listUsage(db, { collectionItemId: itemA }))).toHaveLength(2);
    expect(unwrap(await usage.listUsage(db, { ocasion: "TRAB" }))).toHaveLength(1);
    expect(unwrap(await usage.listUsage(db, { valoracionMin: 4 }))).toHaveLength(1);
    expect(
      unwrap(await usage.listUsage(db, { desde: "2026-03-05", hasta: "2026-03-31" })),
    ).toHaveLength(1);
    expect(unwrap(await usage.listUsage(db, { limit: 1 }))).toHaveLength(1);

    const stats = unwrap(await usage.usageStats(db));
    expect(stats[0]).toMatchObject({
      collection_item_id: itemA,
      usos: 2,
      ultimo_uso: "2026-04-01",
    });
  });

  it("valida entrada y edita/borra", async () => {
    expect(await usage.logUsage(db, { collection_item_id: "no-uuid" })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(
      await usage.logUsage(db, { collection_item_id: itemA, valoracion_del_dia: 9 }),
    ).toMatchObject({ ok: false, code: "invalid_input" });
    expect(unwrap(await usage.updateUsage(db, usoId, { nota: "mejor aún" })).nota).toBe(
      "mejor aún",
    );
    expect(await usage.updateUsage(db, usoId, {})).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    unwrap(await usage.deleteUsage(db, usoId));
    expect(await usage.deleteUsage(db, usoId)).toMatchObject({ ok: false, code: "not_found" });
  });

  it("RLS: otro usuario no ve, no registra ni toca usos ajenos", async () => {
    expect(unwrap(await usage.listUsage(otro))).toHaveLength(0);
    expect(await usage.logUsage(otro, { collection_item_id: itemA })).toMatchObject({
      ok: false,
      code: "not_found",
    });
    const u = unwrap(await usage.listUsage(db))[0]!;
    expect(await usage.updateUsage(otro, u.id, { nota: "hack" })).toMatchObject({
      ok: false,
      code: "not_found",
    });
    expect(await usage.deleteUsage(otro, u.id)).toMatchObject({ ok: false, code: "not_found" });
  });

  let wishManual = "";
  let wishProv = "";

  it("wishlist: alta, estado, listado y validación", async () => {
    const w = unwrap(
      await wish.addWishlist(db, {
        marca: "Maison X",
        nombre: "Rosa",
        familia_olfativa: "Florales",
        acordes: ["rosa", "pachulí"],
        motivo: "Me falta un floral",
        precio_objetivo: 89.5,
      }),
    );
    wishManual = w.id;
    expect(w).toMatchObject({ estado: "deseado", familia_olfativa: "florales", fuente: "manual" });
    expect(Number(w.precio_objetivo)).toBe(89.5);

    const p = unwrap(
      await wish.addWishlist(db, {
        marca: "Parfums de Marly",
        nombre: "Layton",
        fuente: "scento",
        id_externo: "layton-parfums-de-marly",
        url_fuente: "https://www.scento.com/perfumes/layton-parfums-de-marly",
      }),
    );
    wishProv = p.id;

    expect(await wish.addWishlist(db, { marca: "", nombre: "x" })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(
      await wish.addWishlist(db, { marca: "A", nombre: "B", precio_objetivo: -1 }),
    ).toMatchObject({ ok: false, code: "invalid_input" });

    expect(unwrap(await wish.listWishlist(db, { estado: "deseado" }))).toHaveLength(2);
    expect(unwrap(await wish.setWishlistEstado(db, wishManual, "descartado")).estado).toBe(
      "descartado",
    );
    expect(unwrap(await wish.listWishlist(db, { estado: "deseado" }))).toHaveLength(1);
    expect(unwrap(await wish.countWishlistByEstado(db))).toEqual({
      deseado: 1,
      comprado: 0,
      descartado: 1,
    });
    unwrap(await wish.updateWishlist(db, wishManual, { estado: "deseado", motivo: null }));
  });

  it("moveWishlistToCollection: manual y de proveedor (reutiliza ficha)", async () => {
    const itemId = unwrap(await wish.moveWishlistToCollection(db, wishManual, { tamano_ml: 50 }));
    const item = unwrap(await coll.getCollectionItem(db, itemId));
    expect(item).toMatchObject({
      tamano_ml: 50,
      fragrance: { marca: "Maison X", fuente: "manual" },
    });
    expect(unwrap(await wish.getWishlistItem(db, wishManual)).estado).toBe("comprado");

    // Proveedor: si la ficha ya existe en el catálogo del usuario, se reutiliza.
    const f = unwrap(
      await frags.createManualFragrance(db, { marca: "Parfums de Marly", nombre: "Layton" }),
    );
    await db
      .from("fragrances")
      .update({ fuente: "scento", id_externo: "layton-parfums-de-marly" })
      .eq("id", f.id);
    const itemP = unwrap(await wish.moveWishlistToCollection(db, wishProv));
    const ip = unwrap(await coll.getCollectionItem(db, itemP));
    expect(ip.fragrance.id).toBe(f.id);
    expect(unwrap(await wish.getWishlistItem(db, wishProv)).estado).toBe("comprado");
  });

  it("moveWishlistToCollection de proveedor sin ficha previa la crea con fuente e id", async () => {
    const w = unwrap(
      await wish.addWishlist(db, {
        marca: "Nueva",
        nombre: "Ficha",
        fuente: "scento",
        id_externo: "nueva-ficha",
      }),
    );
    const id = unwrap(await wish.moveWishlistToCollection(db, w.id));
    const item = unwrap(await coll.getCollectionItem(db, id));
    expect(item.fragrance).toMatchObject({ fuente: "scento", id_externo: "nueva-ficha" });
  });

  it("RLS: otro usuario no ve ni modifica deseos ajenos", async () => {
    expect(unwrap(await wish.listWishlist(otro))).toHaveLength(0);
    expect(await wish.updateWishlist(otro, wishManual, { motivo: "x" })).toMatchObject({
      ok: false,
      code: "not_found",
    });
    expect(await wish.deleteWishlist(otro, wishManual)).toMatchObject({
      ok: false,
      code: "not_found",
    });
    expect(await wish.moveWishlistToCollection(otro, wishManual)).toMatchObject({
      ok: false,
      code: "not_found",
    });
  });

  it("deleteWishlist", async () => {
    unwrap(await wish.deleteWishlist(db, wishManual));
    expect(await wish.getWishlistItem(db, wishManual)).toMatchObject({
      ok: false,
      code: "not_found",
    });
  });
  it("el segundo pase devuelve conflict y solo hay un ítem", async () => {
    const w = unwrap(await wish.addWishlist(db, { marca: "Doble", nombre: "Pase" }));
    const id = unwrap(await wish.moveWishlistToCollection(db, w.id));
    expect(await wish.moveWishlistToCollection(db, w.id)).toMatchObject({
      ok: false,
      code: "conflict",
    });
    expect(unwrap(await wish.getWishlistItem(db, w.id)).collection_item_id).toBe(id);
    const { data } = await db
      .from("collection_items")
      .select("id, fragrance:fragrances!inner(nombre)")
      .eq("fragrance.nombre", "Pase");
    expect(data).toHaveLength(1);
  });
});
