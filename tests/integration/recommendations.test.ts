// Integración de lib/db/core/recommendations contra el proyecto Supabase remoto (mismo patrón
// que tests/integration/db.test.ts): usuarios temporales, se omite sin variables y limpia al final.
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { DbClient } from "@/lib/db/client";
import type { Database } from "@/lib/types";

vi.mock("server-only", () => ({}));

const recs = await import("@/lib/db/core/recommendations");
const frags = await import("@/lib/db/core/fragrances");
const coll = await import("@/lib/db/core/collection");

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

describeDb("lib/db: recommendation_history", { timeout: TIMEOUT }, () => {
  let admin: DbClient;
  let db: DbClient;
  let otro: DbClient;
  const userIds: string[] = [];

  async function createTestUser(): Promise<DbClient> {
    const email = `rec-test+${randomUUID()}@example.com`;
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

  it("guarda, lista y obtiene consultas; aisladas por usuario", async () => {
    const respuesta_json = {
      estado: "ok",
      respuesta: {
        recomendaciones: [],
        eleccion_final: null,
        sin_encaje_bueno: true,
        comentario_general: "Nada encaja.",
      },
    };
    const saved = unwrap(
      await recs.saveRecommendation(db, {
        prompt: "cena formal",
        respuesta_json,
        modelo: "claude-opus-5-5",
        version_prompt: "recomendador-v1",
      }),
    );
    expect(saved.id).toMatch(/^[0-9a-f-]{36}$/);

    const lista = unwrap(await recs.listRecommendations(db, 5));
    expect(lista.map((r) => r.id)).toContain(saved.id);
    const una = unwrap(await recs.getRecommendation(db, saved.id));
    expect(una).toMatchObject({ prompt: "cena formal", respuesta_json });

    expect(unwrap(await recs.listRecommendations(otro))).toEqual([]);
    expect(await recs.getRecommendation(otro, saved.id)).toMatchObject({
      ok: false,
      code: "not_found",
    });
  });

  it("rechaza entradas no válidas", async () => {
    expect(
      await recs.saveRecommendation(db, { prompt: "  ", respuesta_json: { a: 1 } }),
    ).toMatchObject({ ok: false, code: "invalid_input" });
  });

  it("listItemsMinimos devuelve datos mínimos solo de ítems propios", async () => {
    const frag = unwrap(await frags.createManualFragrance(db, { marca: "Test", nombre: "Rec" }));
    const it1 = unwrap(await coll.addToCollection(db, frag.id, { nivel_restante: 10 }));
    const mios = unwrap(await recs.listItemsMinimos(db, [it1.id, randomUUID(), "no-uuid"]));
    expect(mios).toEqual([
      {
        id: it1.id,
        marca: "Test",
        nombre: "Rec",
        imagen_thumb_path: null,
        nivel_restante: 10,
        activo: true,
      },
    ]);
    expect(unwrap(await recs.listItemsMinimos(otro, [it1.id]))).toEqual([]);
  });
});
