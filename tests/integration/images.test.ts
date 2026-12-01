// Integración de lib/images/storage contra el bucket real (patrón de db.test.ts): usuarios
// temporales, se omite sin variables de entorno y limpia al final.
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/types";
import type { DbClient } from "@/lib/db/client";

vi.mock("server-only", () => ({}));

const frags = await import("@/lib/db/core/fragrances");
const storage = await import("@/lib/images/storage");
const { processImage } = await import("@/lib/images/process");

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

const describeDb = hasEnv ? describe : describe.skip;

describeDb("lib/images/storage", { timeout: TIMEOUT }, () => {
  let admin: DbClient;
  const userIds: string[] = [];

  async function createTestUser() {
    const email = `img-test+${randomUUID()}@example.com`;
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
    return { client: client as DbClient, id: data.user.id };
  }

  beforeAll(() => {
    admin = createClient<Database>(SUPABASE_URL!, SERVICE!, clientOptions);
  });

  afterAll(async () => {
    if (!admin) return;
    for (const id of userIds) {
      const { data } = await admin.storage.from(storage.IMAGE_BUCKET).list(id);
      if (data?.length) {
        await admin.storage.from(storage.IMAGE_BUCKET).remove(data.map((f) => `${id}/${f.name}`));
      }
      await admin.auth.admin.deleteUser(id);
    }
  }, TIMEOUT);

  it("sube, firma, vincula a la ficha, sustituye y borra; otro usuario no accede", async () => {
    const a = await createTestUser();
    const b = await createTestUser();

    const created = await frags.createManualFragrance(a.client, {
      marca: "Marca Test",
      nombre: "Imagen",
      familia_olfativa: "amaderados",
    });
    if (!created.ok) throw new Error(created.message);
    const fid = created.data.id;

    const input = await sharp({
      create: { width: 900, height: 600, channels: 3, background: { r: 200, g: 100, b: 50 } },
    })
      .jpeg()
      .toBuffer();
    const processed = await processImage(input);

    const up = await storage.uploadImages(a.client, a.id, fid, processed, 1);
    if (!up.ok) throw new Error(up.message);
    expect(up.data.imagen_path).toBe(`${a.id}/${fid}-1.webp`);
    expect(up.data.imagen_thumb_path).toBe(`${a.id}/${fid}-1_thumb.webp`);

    const upd = await frags.updateFragrance(a.client, fid, {
      ...up.data,
      imagen_blur: processed.blur,
      imagen_origen: "subida",
    });
    expect(upd.ok).toBe(true);

    const urls = await storage.signImagePaths(a.client, Object.values(up.data), 300);
    expect(Object.keys(urls)).toHaveLength(2);
    const res = await fetch(urls[up.data.imagen_path]!);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");

    // El otro usuario no puede firmar rutas ajenas (RLS de Storage).
    const ajenas = await storage.signImagePaths(b.client, [up.data.imagen_path], 300);
    expect(ajenas).toEqual({});

    // Sustitución: subida nueva (nombre nuevo) y borrado de la anterior.
    const up2 = await storage.uploadImages(a.client, a.id, fid, processed, 2);
    if (!up2.ok) throw new Error(up2.message);
    await storage.removeImagesWith(a.client, Object.values(up.data));
    const { data: list } = await a.client.storage.from(storage.IMAGE_BUCKET).list(a.id);
    expect(list?.map((f) => f.name).sort()).toEqual(
      [`${fid}-2.webp`, `${fid}-2_thumb.webp`].sort(),
    );

    await storage.removeImagesWith(a.client, Object.values(up2.data));
    const { data: vacio } = await a.client.storage.from(storage.IMAGE_BUCKET).list(a.id);
    expect(vacio).toEqual([]);
  });
});
