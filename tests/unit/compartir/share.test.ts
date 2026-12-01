// Unitarios de B3: formato del token, lista blanca de campos públicos y 404 (sin distinguir)
// para tokens mal formados, inexistentes o revocados.
import { describe, expect, it, vi } from "vitest";
import {
  generateShareToken,
  SHARE_TOKEN_REGEX,
  shareImageKey,
  shareImageKeySchema,
  shareTokenSchema,
} from "@/lib/db/share-token";
import {
  findActiveShareOwner,
  PUBLIC_WISH_COLUMNS,
  PUBLIC_WISH_FIELDS,
  PUBLIC_WISH_SELECT,
  toPublicWish,
} from "@/lib/db/share-public";

describe("token del enlace", () => {
  it("son 32 bytes aleatorios en base64url (43 caracteres) y no se repiten", () => {
    const tokens = new Set(Array.from({ length: 200 }, generateShareToken));
    expect(tokens.size).toBe(200);
    for (const t of tokens) {
      expect(t).toMatch(SHARE_TOKEN_REGEX);
      expect(Buffer.from(t, "base64url")).toHaveLength(32);
    }
  });

  it.each([
    ["vacío", ""],
    ["corto", "abc"],
    ["42 caracteres", "a".repeat(42)],
    ["44 caracteres", "a".repeat(44)],
    ["base64 estándar (+ /)", "+".repeat(43)],
    ["relleno =", `${"a".repeat(42)}=`],
    ["inyección", `${"a".repeat(30)}' or 1=1--`],
    ["con barra", `${"a".repeat(21)}/${"a".repeat(21)}`],
    ["no string", 123],
  ])("rechaza %s", (_n, v) => {
    expect(shareTokenSchema.safeParse(v).success).toBe(false);
  });

  it("la clave de imagen es opaca, estable y depende del token", () => {
    const t1 = generateShareToken();
    const t2 = generateShareToken();
    const path = "00000000-0000-0000-0000-000000000000/frag-1_thumb.webp";
    const k = shareImageKey(t1, path);
    expect(shareImageKeySchema.safeParse(k).success).toBe(true);
    expect(k).toBe(shareImageKey(t1, path));
    expect(k).not.toBe(shareImageKey(t2, path));
    expect(k).not.toContain("0000");
  });
});

describe("lista blanca de campos públicos", () => {
  it("solo se leen marca, nombre y la miniatura", () => {
    expect(PUBLIC_WISH_COLUMNS).toEqual(["marca", "nombre", "imagen_thumb_path"]);
    expect(PUBLIC_WISH_SELECT.split(",").map((c) => c.trim())).toEqual([...PUBLIC_WISH_COLUMNS]);
  });

  it("toPublicWish no copia ningún otro campo aunque la fila los traiga", () => {
    const token = generateShareToken();
    const fila = {
      marca: "Dior",
      nombre: "Sauvage",
      imagen_thumb_path: "11111111-2222-3333-4444-555555555555/abc-1_thumb.webp",
      // Campos privados que NUNCA deben salir:
      id: "id-interno",
      user_id: "11111111-2222-3333-4444-555555555555",
      motivo: "secreto",
      precio_objetivo: 99,
      notas_salida: ["bergamota"],
      email: "yo@example.com",
    };
    const pub = toPublicWish(token, fila);
    expect(Object.keys(pub).sort()).toEqual([...PUBLIC_WISH_FIELDS].sort());
    expect(pub.marca).toBe("Dior");
    expect(pub.nombre).toBe("Sauvage");
    expect(pub.imagen).toMatch(new RegExp(`^/compartido/${token}/imagen/[A-Za-z0-9_-]{22}$`));
    const json = JSON.stringify(pub);
    for (const privado of ["secreto", "99", "bergamota", "yo@example.com", "id-interno", "1111"]) {
      expect(json).not.toContain(privado);
    }
  });

  it("sin miniatura, imagen es null", () => {
    const pub = toPublicWish(generateShareToken(), {
      marca: "A",
      nombre: "B",
      imagen_thumb_path: null,
    });
    expect(pub.imagen).toBeNull();
  });
});

/** Cliente falso de supabase-js: registra los filtros y devuelve `result`. */
function fakeDb(result: { data: unknown; error: unknown }) {
  const calls: Array<[string, ...unknown[]]> = [];
  const builder = {
    select: (...a: unknown[]) => (calls.push(["select", ...a]), builder),
    eq: (...a: unknown[]) => (calls.push(["eq", ...a]), builder),
    is: (...a: unknown[]) => (calls.push(["is", ...a]), builder),
    maybeSingle: async () => result,
  };
  const from = vi.fn((t: string) => (calls.push(["from", t]), builder));
  return { db: { from } as never, from, calls };
}

describe("findActiveShareOwner (404 sin distinguir)", () => {
  it("token mal formado: null sin consultar la BD", async () => {
    const { db, from } = fakeDb({ data: null, error: null });
    expect(await findActiveShareOwner(db, "no-es-un-token")).toEqual({ ok: true, userId: null });
    expect(from).not.toHaveBeenCalled();
  });

  it("inexistente o revocado: null (la consulta filtra revoked_at is null)", async () => {
    const token = generateShareToken();
    const { db, calls } = fakeDb({ data: null, error: null });
    expect(await findActiveShareOwner(db, token)).toEqual({ ok: true, userId: null });
    expect(calls).toContainEqual(["from", "wishlist_share"]);
    expect(calls).toContainEqual(["eq", "token", token]);
    expect(calls).toContainEqual(["is", "revoked_at", null]);
  });

  it("activo: devuelve el user_id", async () => {
    const { db } = fakeDb({ data: { user_id: "u1" }, error: null });
    expect(await findActiveShareOwner(db, generateShareToken())).toEqual({
      ok: true,
      userId: "u1",
    });
  });

  it("error de BD: ok false (no se confunde con 404)", async () => {
    const { db } = fakeDb({ data: null, error: { code: "XX000" } });
    expect(await findActiveShareOwner(db, generateShareToken())).toEqual({ ok: false });
  });
});
