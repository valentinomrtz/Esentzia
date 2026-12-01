// Prueba de integración de RLS y Storage contra el proyecto Supabase remoto.
// Crea dos usuarios temporales (A y B), comprueba el aislamiento y los borra al final.
// Si faltan variables de entorno (p. ej. en CI sin secretos), se omite.
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database, TableName } from "@/lib/types";

try {
  process.loadEnvFile?.(".env.local");
} catch {
  // Sin .env.local: se usan las variables del entorno, si las hay.
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasEnv = Boolean(SUPABASE_URL && ANON && SERVICE);

const BUCKET = "fragrance-images";
const TABLES: TableName[] = [
  "fragrances",
  "collection_items",
  "usage_log",
  "wishlist",
  "recommendation_history",
  "push_subscription",
  "wishlist_share",
];
const TIMEOUT = 60_000;

type Client = SupabaseClient<Database>;
type TestUser = { id: string; email: string; client: Client };

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

// Bytes mínimos con cabecera RIFF/WEBP; el bucket solo comprueba el content-type.
const webpBytes = () =>
  new Blob([Buffer.from("RIFF\x1a\x00\x00\x00WEBPVP8 ", "binary")], { type: "image/webp" });

const describeRls = hasEnv ? describe : describe.skip;

describeRls("RLS y Storage: aislamiento entre usuarios", { timeout: TIMEOUT }, () => {
  let admin: Client;
  let anon: Client;
  let a: TestUser;
  let b: TestUser;
  const ids: Record<TableName, string> = {
    fragrances: "",
    collection_items: "",
    usage_log: "",
    wishlist: "",
    recommendation_history: "",
    push_subscription: "",
    wishlist_share: "",
  };
  let shareToken = "";
  let objectPath = "";

  async function createTestUser(): Promise<TestUser> {
    const email = `rls-test+${randomUUID()}@example.com`;
    const password = randomBytes(24).toString("base64url");
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user)
      throw new Error(`No se pudo crear el usuario de prueba: ${error?.message}`);
    const client = createClient<Database>(SUPABASE_URL!, ANON!, clientOptions);
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) throw new Error(`No se pudo iniciar sesión: ${signIn.error.message}`);
    return { id: data.user.id, email, client };
  }

  beforeAll(async () => {
    admin = createClient<Database>(SUPABASE_URL!, SERVICE!, clientOptions);
    anon = createClient<Database>(SUPABASE_URL!, ANON!, clientOptions);
    a = await createTestUser();
    b = await createTestUser();

    const frag = await a.client
      .from("fragrances")
      .insert({ marca: "Test", nombre: "RLS A", notas_salida: ["bergamota"] })
      .select()
      .single();
    if (frag.error) throw frag.error;
    ids.fragrances = frag.data.id;

    const item = await a.client
      .from("collection_items")
      .insert({
        fragrance_id: ids.fragrances,
        etiquetas_estacion: ["otono"],
        etiquetas_ocasion: ["cita"],
      })
      .select()
      .single();
    if (item.error) throw item.error;
    ids.collection_items = item.data.id;

    const uso = await a.client
      .from("usage_log")
      .insert({ collection_item_id: ids.collection_items, valoracion_del_dia: 4 })
      .select()
      .single();
    if (uso.error) throw uso.error;
    ids.usage_log = uso.data.id;

    const deseo = await a.client
      .from("wishlist")
      .insert({ marca: "Test", nombre: "Deseo A" })
      .select()
      .single();
    if (deseo.error) throw deseo.error;
    ids.wishlist = deseo.data.id;

    const rec = await a.client
      .from("recommendation_history")
      .insert({ prompt: "cena", respuesta_json: { ok: true } })
      .select()
      .single();
    if (rec.error) throw rec.error;
    ids.recommendation_history = rec.data.id;

    const push = await a.client
      .from("push_subscription")
      .insert({
        endpoint: `https://fcm.googleapis.com/fcm/send/rls-${randomUUID()}`,
        p256dh: "B".repeat(87),
        auth: "a".repeat(22),
      })
      .select()
      .single();
    if (push.error) throw push.error;
    ids.push_subscription = push.data.id;

    // El token solo lo genera la BD (rotate_wishlist_share); el usuario no puede insertarlo.
    const rot = await a.client.rpc("rotate_wishlist_share").single();
    if (rot.error) throw rot.error;
    shareToken = rot.data.token;
    const share = await a.client.from("wishlist_share").select("id").single();
    if (share.error) throw share.error;
    ids.wishlist_share = share.data.id;

    objectPath = `${a.id}/test.webp`;
    const up = await a.client.storage
      .from(BUCKET)
      .upload(objectPath, webpBytes(), { contentType: "image/webp" });
    if (up.error) throw up.error;
  }, TIMEOUT);

  afterAll(async () => {
    if (!admin) return;
    if (a) {
      // Borra cualquier objeto de prueba en las carpetas de A y B.
      for (const u of [a, b]) {
        if (!u) continue;
        const { data } = await admin.storage.from(BUCKET).list(u.id);
        const paths = (data ?? []).map((o) => `${u.id}/${o.name}`);
        if (paths.length) await admin.storage.from(BUCKET).remove(paths);
      }
    }
    // Las filas caen por on delete cascade.
    for (const u of [a, b]) if (u) await admin.auth.admin.deleteUser(u.id);
  }, TIMEOUT);

  it("A ve sus propias filas", async () => {
    for (const t of TABLES) {
      const { data, error } = await a.client.from(t).select("id");
      expect(error, t).toBeNull();
      expect(
        data?.map((r) => r.id),
        t,
      ).toEqual([ids[t]]);
    }
  });

  it("B no ve ninguna fila de A", async () => {
    for (const t of TABLES) {
      const { data, error } = await b.client.from(t).select("id");
      expect(error, t).toBeNull();
      expect(data, t).toEqual([]);
      const byId = await b.client.from(t).select("id").eq("id", ids[t]);
      expect(byId.data, t).toEqual([]);
    }
  });

  it("update y delete de B afectan 0 filas", async () => {
    const upd = await b.client
      .from("fragrances")
      .update({ nombre: "hackeado" })
      .eq("id", ids.fragrances)
      .select();
    expect(upd.data).toEqual([]);

    const updItem = await b.client
      .from("collection_items")
      .update({ nivel_restante: 0 })
      .eq("id", ids.collection_items)
      .select();
    expect(updItem.data).toEqual([]);

    for (const t of TABLES) {
      // wishlist_share: sin privilegio de delete (42501, data null); el resto, 0 filas por RLS.
      const del = await b.client.from(t).delete().eq("id", ids[t]).select();
      expect(del.data ?? [], t).toEqual([]);
    }

    // Comprobación desde A: nada cambió.
    const frag = await a.client
      .from("fragrances")
      .select("nombre")
      .eq("id", ids.fragrances)
      .single();
    expect(frag.data?.nombre).toBe("RLS A");
    for (const t of TABLES) {
      const { count } = await a.client.from(t).select("id", { count: "exact", head: true });
      expect(count, t).toBe(1);
    }
  });

  it("B no puede insertar filas con el user_id de A", async () => {
    const frag = await b.client
      .from("fragrances")
      .insert({ user_id: a.id, marca: "x", nombre: "y" });
    expect(frag.error?.code).toBe("42501");
    const deseo = await b.client
      .from("wishlist")
      .insert({ user_id: a.id, marca: "x", nombre: "y" });
    expect(deseo.error).not.toBeNull();
    const rec = await b.client
      .from("recommendation_history")
      .insert({ user_id: a.id, prompt: "x", respuesta_json: {} });
    expect(rec.error).not.toBeNull();
    const push = await b.client.from("push_subscription").insert({
      user_id: a.id,
      endpoint: `https://fcm.googleapis.com/fcm/send/rls-${randomUUID()}`,
      p256dh: "B".repeat(87),
      auth: "a".repeat(22),
    });
    expect(push.error).not.toBeNull();
  });

  it("wishlist_share: B no lee, revoca, sustituye ni suplanta el enlace de A", async () => {
    const byToken = await b.client.from("wishlist_share").select("token").eq("token", shareToken);
    expect(byToken.data).toEqual([]);

    const revoke = await b.client
      .from("wishlist_share")
      .update({
        revoked_at: new Date().toISOString(),
        token: randomBytes(32).toString("base64url"),
      })
      .eq("user_id", a.id)
      .select();
    expect(revoke.data ?? []).toEqual([]);
    expect(revoke.error?.code).toBe("42501"); // authenticated ya no tiene update

    const suplanta = await b.client
      .from("wishlist_share")
      .insert({ user_id: a.id, token: randomBytes(32).toString("base64url") });
    expect(suplanta.error).not.toBeNull();

    const upsert = await b.client
      .from("wishlist_share")
      .upsert(
        { user_id: a.id, token: randomBytes(32).toString("base64url") },
        { onConflict: "user_id" },
      );
    expect(upsert.error).not.toBeNull();

    // Desde A: el enlace sigue igual y activo.
    const mine = await a.client.from("wishlist_share").select("token, revoked_at").single();
    expect(mine.data).toEqual({ token: shareToken, revoked_at: null });

    // anon tampoco puede leerlo ni crear uno.
    const anonRead = await anon.from("wishlist_share").select("token").eq("token", shareToken);
    expect(anonRead.data ?? []).toEqual([]);
    const anonIns = await anon
      .from("wishlist_share")
      .insert({ token: randomBytes(32).toString("base64url") });
    expect(anonIns.error).not.toBeNull();
  });

  it("push_subscription: el endpoint solo admite servicios de push conocidos (CHECK)", async () => {
    const base = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
    for (const endpoint of [
      "https://169.254.169.254/latest/meta-data",
      "https://fcm.googleapis.com:8443/fcm/send/x",
      "https://user:pw@fcm.googleapis.com/fcm/send/x",
      "https://fcm.googleapis.com.evil.com/x",
      "https://fcm.googleapis.com/a b",
    ]) {
      const r = await a.client.from("push_subscription").insert({ ...base, endpoint });
      expect(r.error?.code, endpoint).toBe("23514"); // check_violation
    }
    const ok = await a.client
      .from("push_subscription")
      .insert({ ...base, endpoint: `https://web.push.apple.com/rls-${randomUUID()}` })
      .select("id")
      .single();
    expect(ok.error).toBeNull();
    if (ok.data) await a.client.from("push_subscription").delete().eq("id", ok.data.id);
  });

  it("wishlist_share: el token lo genera la BD (base64url de 32 bytes, distinto cada vez)", async () => {
    expect(shareToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const otro = await b.client.rpc("rotate_wishlist_share").single();
    if (otro.error) throw otro.error;
    expect(otro.data.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(otro.data.token).not.toBe(shareToken);
    expect(otro.data.revoked_at).toBeNull();
    // A sigue con su token: la función solo actúa sobre la fila de auth.uid().
    const mine = await a.client.from("wishlist_share").select("token").single();
    expect(mine.data?.token).toBe(shareToken);
    // anon no puede ejecutar las funciones.
    expect((await anon.rpc("rotate_wishlist_share")).error).not.toBeNull();
    expect((await anon.rpc("revoke_wishlist_share")).error).not.toBeNull();
  });

  it("wishlist_share: un usuario no puede escribir su token a mano ni reactivar uno revocado", async () => {
    const aMano = randomBytes(32).toString("base64url");
    // insert directo (sin fila previa o con ella): sin privilegio.
    const ins = await b.client.from("wishlist_share").insert({ token: aMano });
    expect(ins.error?.code).toBe("42501");
    const ups = await b.client
      .from("wishlist_share")
      .upsert({ user_id: b.id, token: aMano }, { onConflict: "user_id" });
    expect(ups.error?.code).toBe("42501");
    // update directo del token de su propia fila: sin privilegio.
    const upd = await b.client.from("wishlist_share").update({ token: aMano }).eq("user_id", b.id);
    expect(upd.error?.code).toBe("42501");
    const del = await b.client.from("wishlist_share").delete().eq("user_id", b.id);
    expect(del.error?.code).toBe("42501");

    // Revocar y luego intentar reactivar (revoked_at = null) el MISMO token: imposible.
    const antes = await b.client.from("wishlist_share").select("token").single();
    if (antes.error) throw antes.error;
    expect((await b.client.rpc("revoke_wishlist_share")).error).toBeNull();
    const revive = await b.client
      .from("wishlist_share")
      .update({ revoked_at: null })
      .eq("user_id", b.id);
    expect(revive.error?.code).toBe("42501");
    const tras = await b.client.from("wishlist_share").select("token, revoked_at").single();
    expect(tras.data?.token).toBe(antes.data.token);
    expect(tras.data?.revoked_at).not.toBeNull();
    // La lectura pública (service_role) tampoco lo encuentra como activo.
    const activo = await admin
      .from("wishlist_share")
      .select("id")
      .eq("token", antes.data.token)
      .is("revoked_at", null);
    expect(activo.data).toEqual([]);

    // Regenerar sí funciona, pero siempre con un token NUEVO.
    const nuevo = await b.client.rpc("rotate_wishlist_share").single();
    if (nuevo.error) throw nuevo.error;
    expect(nuevo.data.token).not.toBe(antes.data.token);
  });

  it("B no puede referenciar filas de A (FK compuesta)", async () => {
    const item = await b.client.from("collection_items").insert({ fragrance_id: ids.fragrances });
    expect(item.error?.code).toBe("23503"); // foreign_key_violation
    const itemSuplantando = await b.client
      .from("collection_items")
      .insert({ fragrance_id: ids.fragrances, user_id: a.id });
    expect(itemSuplantando.error).not.toBeNull();
    const uso = await b.client
      .from("usage_log")
      .insert({ collection_item_id: ids.collection_items });
    expect(uso.error?.code).toBe("23503");
  });

  it("A no puede regalar sus filas a B cambiando user_id", async () => {
    const r = await a.client
      .from("wishlist")
      .update({ user_id: b.id })
      .eq("id", ids.wishlist)
      .select();
    expect(r.error).not.toBeNull();
  });

  it("B no puede leer, listar, borrar ni subir en la carpeta de A", async () => {
    const bucket = b.client.storage.from(BUCKET);

    const dl = await bucket.download(objectPath);
    expect(dl.error).not.toBeNull();

    const signed = await bucket.createSignedUrl(objectPath, 60);
    expect(signed.error).not.toBeNull();

    const list = await bucket.list(a.id);
    expect(list.data ?? []).toEqual([]);

    await bucket.remove([objectPath]);
    const stillThere = await a.client.storage.from(BUCKET).download(objectPath);
    expect(stillThere.error).toBeNull();

    const up = await bucket.upload(`${a.id}/intruso.webp`, webpBytes(), {
      contentType: "image/webp",
    });
    expect(up.error).not.toBeNull();

    const overwrite = await bucket.upload(objectPath, webpBytes(), {
      contentType: "image/webp",
      upsert: true,
    });
    expect(overwrite.error).not.toBeNull();
  });

  it("A puede usar su carpeta; el bucket rechaza tipos no permitidos", async () => {
    const bucket = a.client.storage.from(BUCKET);
    const list = await bucket.list(a.id);
    expect(list.data?.map((o) => o.name)).toContain("test.webp");

    const txt = await bucket.upload(
      `${a.id}/nota.txt`,
      new Blob(["hola"], { type: "text/plain" }),
      {
        contentType: "text/plain",
      },
    );
    expect(txt.error).not.toBeNull();
  });

  it("anon no ve nada", async () => {
    for (const t of TABLES) {
      const { data } = await anon.from(t).select("id");
      expect(data ?? [], t).toEqual([]);
    }
    const dl = await anon.storage.from(BUCKET).download(objectPath);
    expect(dl.error).not.toBeNull();
    const ins = await anon.from("fragrances").insert({ marca: "x", nombre: "y" });
    expect(ins.error).not.toBeNull();
  });

  it("el bucket es privado", async () => {
    const { data, error } = await admin.storage.getBucket(BUCKET);
    expect(error).toBeNull();
    expect(data?.public).toBe(false);
    expect(data?.file_size_limit).toBe(5 * 1024 * 1024);
    expect([...(data?.allowed_mime_types ?? [])].sort()).toEqual([
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
  });
});
