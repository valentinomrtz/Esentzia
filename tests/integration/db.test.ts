// Integración de lib/db/core/* contra el proyecto Supabase remoto (mismo patrón que
// tests/rls/rls.test.ts): usuarios temporales, se omite sin variables de entorno y limpia al final.
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import detailFixture from "@/tests/fixtures/scento/detail.json";
import { mapScentoDetail } from "@/lib/providers/map";
import { scentoDetailResponseSchema } from "@/lib/providers/schemas/scento";
import type { Database } from "@/lib/types";
import type { DbClient } from "@/lib/db/client";

vi.mock("server-only", () => ({}));

const coll = await import("@/lib/db/core/collection");
const frags = await import("@/lib/db/core/fragrances");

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

describe("ilikeContains", () => {
  it("escapa comodines de ILIKE y comillas para el filtro or de PostgREST", () => {
    expect(coll.ilikeContains("dior")).toBe('"%dior%"');
    expect(coll.ilikeContains("50%_off")).toBe('"%50\\\\%\\\\_off%"');
    expect(coll.ilikeContains('a"b,c(d)')).toBe('"%a\\"b,c(d)%"');
    expect(coll.ilikeContains(" * ")).toBeNull();
  });
});

const describeDb = hasEnv ? describe : describe.skip;

describeDb("lib/db: fragrances y collection_items", { timeout: TIMEOUT }, () => {
  let admin: DbClient;
  let db: DbClient;
  let otro: DbClient;
  const userIds: string[] = [];

  async function createTestUser(): Promise<DbClient> {
    const email = `db-test+${randomUUID()}@example.com`;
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

  const layton = mapScentoDetail(
    scentoDetailResponseSchema.parse(detailFixture),
    "layton-parfums-de-marly",
  );

  beforeAll(async () => {
    admin = createClient<Database>(SUPABASE_URL!, SERVICE!, clientOptions);
    db = await createTestUser();
    otro = await createTestUser();
  }, TIMEOUT);

  afterAll(async () => {
    if (!admin) return;
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
  }, TIMEOUT);

  let laytonId = "";
  let manualId = "";
  let itemLayton = "";
  let itemManual = "";

  it("upsert desde proveedor es idempotente y respeta ediciones", async () => {
    const a = unwrap(await frags.upsertFragranceFromProvider(db, layton));
    expect(a.creada).toBe(true);
    expect(a.fragrance).toMatchObject({
      marca: "Parfums de Marly",
      nombre: "Layton",
      fuente: "scento",
      id_externo: "layton-parfums-de-marly",
      familia_olfativa: "amaderados",
      concentracion: "edp",
      url_fuente: "https://www.scento.com/perfumes/layton-parfums-de-marly",
    });
    laytonId = a.fragrance.id;

    const b = unwrap(await frags.upsertFragranceFromProvider(db, layton));
    expect(b).toMatchObject({ creada: false, fragrance: { id: laytonId } });

    unwrap(await frags.updateFragrance(db, laytonId, { familia_olfativa: "Gourmand" }));
    const c = unwrap(await frags.upsertFragranceFromProvider(db, layton));
    expect(c.fragrance.familia_olfativa).toBe("gourmand");

    const d = unwrap(await frags.upsertFragranceFromProvider(db, layton, { actualizar: true }));
    expect(d).toMatchObject({ creada: false, fragrance: { id: laytonId } });
    expect(d.fragrance.familia_olfativa).toBe("amaderados");

    const { count } = await db.from("fragrances").select("id", { count: "exact", head: true });
    expect(count).toBe(1);
  });

  it("otro usuario cachea la misma ficha por separado y no puede usar la de A", async () => {
    const o = unwrap(await frags.upsertFragranceFromProvider(otro, layton));
    expect(o.creada).toBe(true);
    expect(o.fragrance.id).not.toBe(laytonId);
    const r = await coll.addToCollection(otro, laytonId, {});
    expect(r).toMatchObject({ ok: false, code: "not_found" });
    expect(await frags.getFragrance(otro, laytonId)).toMatchObject({
      ok: false,
      code: "not_found",
    });
  });

  it("valida la entrada", async () => {
    expect(
      await frags.upsertFragranceFromProvider(db, { ...layton, id_externo: "" }),
    ).toMatchObject({ ok: false, code: "invalid_input" });
    expect(await frags.createManualFragrance(db, { marca: "", nombre: "x" })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(await frags.updateFragrance(db, "no-uuid", { nombre: "x" })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(await coll.addToCollection(db, laytonId, { valoracion_personal: 9 })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
  });

  it("alta manual: fuente manual aunque se intente otra", async () => {
    const m = unwrap(
      await frags.createManualFragrance(db, {
        marca: "Casa 50%_Test",
        nombre: 'Rara, "edición" (1)',
        familia_olfativa: "Cítricos",
        notas_salida: ["limón"],
        fuente: "scento",
        id_externo: "intruso",
      }),
    );
    expect(m).toMatchObject({ fuente: "manual", id_externo: null, familia_olfativa: "citricos" });
    manualId = m.id;
  });

  it("añade a la colección y lista con filtros", async () => {
    const i1 = unwrap(
      await coll.addToCollection(db, laytonId, {
        valoracion_personal: 5,
        etiquetas_estacion: ["otono", "invierno"],
        etiquetas_momento: ["noche"],
        etiquetas_ocasion: ["Cita"],
      }),
    );
    expect(i1.fragrance.id).toBe(laytonId);
    expect(i1.etiquetas_ocasion).toEqual(["cita"]);
    itemLayton = i1.id;
    const i2 = unwrap(
      await coll.addToCollection(db, manualId, {
        valoracion_personal: 3,
        etiquetas_estacion: ["verano"],
        etiquetas_ocasion: ["trabajo"],
      }),
    );
    itemManual = i2.id;

    const ids = async (f: Parameters<typeof coll.listCollection>[1]) =>
      unwrap(await coll.listCollection(db, f)).map((i) => i.id);

    expect((await ids({})).sort()).toEqual([itemLayton, itemManual].sort());
    expect(await ids({ q: "layton" })).toEqual([itemLayton]);
    expect(await ids({ q: "MARLY" })).toEqual([itemLayton]);
    expect(await ids({ q: "50%_" })).toEqual([itemManual]);
    expect(await ids({ q: "%" })).toEqual([itemManual]);
    expect(await ids({ q: "_" })).toEqual([itemManual]);
    expect(await ids({ q: 'Rara, "edición" (1)' })).toEqual([itemManual]);
    expect(await ids({ q: "no existe" })).toEqual([]);
    expect(await ids({ familia: "amaderados" })).toEqual([itemLayton]);
    expect(await ids({ estacion: "verano" })).toEqual([itemManual]);
    expect(await ids({ momento: "noche" })).toEqual([itemLayton]);
    expect(await ids({ ocasion: "cita" })).toEqual([itemLayton]);
    expect(await ids({ valoracion: 4 })).toEqual([itemLayton]);
    expect(await ids({ orden: "valoracion" })).toEqual([itemLayton, itemManual]);
    expect(await ids({ orden: "nombre" })).toEqual([itemManual, itemLayton]);

    const item = unwrap(await coll.getCollectionItem(db, itemLayton));
    expect(item.fragrance.nombre).toBe("Layton");
    expect(await coll.getCollectionItem(otro, itemLayton)).toMatchObject({
      ok: false,
      code: "not_found",
    });
    expect(unwrap(await coll.listCollection(otro, {}))).toEqual([]);
  });

  it("edita, archiva y desarchiva", async () => {
    const u = unwrap(await coll.updateCollectionItem(db, itemManual, { nivel_restante: 20 }));
    expect(u.nivel_restante).toBe(20);
    expect(await coll.updateCollectionItem(otro, itemManual, { nivel_restante: 0 })).toMatchObject({
      ok: false,
      code: "not_found",
    });

    unwrap(await coll.archiveCollectionItem(db, itemManual));
    const activos = unwrap(await coll.listCollection(db, {})).map((i) => i.id);
    expect(activos).toEqual([itemLayton]);
    const archivados = unwrap(await coll.listCollection(db, { estado: "archivados" }));
    expect(archivados.map((i) => i.id)).toEqual([itemManual]);
    expect(unwrap(await coll.listCollection(db, { estado: "todos" }))).toHaveLength(2);

    unwrap(await coll.unarchiveCollectionItem(db, itemManual));
    expect(unwrap(await coll.listCollection(db, {}))).toHaveLength(2);
  });

  it("cuenta y encuentra ítems por ficha (activos o archivados), solo del propio usuario", async () => {
    expect(unwrap(await coll.countCollectionItemsForFragrance(db, laytonId))).toBe(1);
    expect(unwrap(await coll.findCollectionItemByFragrance(db, laytonId))).toMatchObject({
      id: itemLayton,
      activo: true,
      fragrance: { id: laytonId },
    });

    // Archivado: sigue contando y se encuentra (para avisar de duplicados archivados).
    unwrap(await coll.archiveCollectionItem(db, itemManual));
    expect(unwrap(await coll.countCollectionItemsForFragrance(db, manualId))).toBe(1);
    expect(unwrap(await coll.findCollectionItemByFragrance(db, manualId))).toMatchObject({
      id: itemManual,
      activo: false,
    });
    // Con un activo y un archivado de la misma ficha, prioriza el activo.
    const otroFrasco = unwrap(await coll.addToCollection(db, manualId, {}));
    expect(unwrap(await coll.countCollectionItemsForFragrance(db, manualId))).toBe(2);
    expect(unwrap(await coll.findCollectionItemByFragrance(db, manualId))?.id).toBe(otroFrasco.id);
    unwrap(await coll.deleteCollectionItem(db, otroFrasco.id));
    unwrap(await coll.unarchiveCollectionItem(db, itemManual));

    // Ficha sin frascos.
    const suelta = unwrap(await frags.createManualFragrance(db, { marca: "Suelta", nombre: "X" }));
    expect(unwrap(await coll.countCollectionItemsForFragrance(db, suelta.id))).toBe(0);
    expect(unwrap(await coll.findCollectionItemByFragrance(db, suelta.id))).toBeNull();
    unwrap(await frags.deleteFragrance(db, suelta.id));

    // Otro usuario no ve los ítems de A (RLS).
    expect(unwrap(await coll.countCollectionItemsForFragrance(otro, laytonId))).toBe(0);
    expect(unwrap(await coll.findCollectionItemByFragrance(otro, laytonId))).toBeNull();

    // Id no válido.
    expect(await coll.countCollectionItemsForFragrance(db, "no-uuid")).toMatchObject({
      ok: false,
      code: "not_found",
    });
    expect(await coll.findCollectionItemByFragrance(db, "no-uuid")).toMatchObject({
      ok: false,
      code: "not_found",
    });
  });

  it("borra en cascada: el último ítem se lleva la ficha (y sus usos)", async () => {
    // Segundo frasco de Layton: borrar uno no debe borrar la ficha.
    const extra = unwrap(await coll.addToCollection(db, laytonId, {}));
    const uso = await db
      .from("usage_log")
      .insert({ collection_item_id: itemLayton })
      .select()
      .single();
    expect(uso.error).toBeNull();

    const r1 = unwrap(await coll.deleteCollectionItem(db, extra.id));
    expect(r1).toEqual({ fragranceEliminada: false, imagenes: null });
    expect((await frags.getFragrance(db, laytonId)).ok).toBe(true);

    expect(await coll.deleteCollectionItem(otro, itemLayton)).toMatchObject({
      ok: false,
      code: "not_found",
    });

    const r2 = unwrap(await coll.deleteCollectionItem(db, itemLayton));
    expect(r2).toEqual({
      fragranceEliminada: true,
      imagenes: { imagen_path: null, imagen_thumb_path: null },
    });
    expect(await frags.getFragrance(db, laytonId)).toMatchObject({ ok: false, code: "not_found" });
    const usos = await db.from("usage_log").select("id");
    expect(usos.data).toEqual([]);

    // deleteFragrance directo: se lleva sus ítems.
    const d = unwrap(await frags.deleteFragrance(db, manualId));
    expect(d).toEqual({ imagen_path: null, imagen_thumb_path: null });
    expect(unwrap(await coll.listCollection(db, { estado: "todos" }))).toEqual([]);
    expect(await frags.deleteFragrance(db, manualId)).toMatchObject({
      ok: false,
      code: "not_found",
    });
  });
});
