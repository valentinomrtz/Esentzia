// Lista blanca de dominios de las fotos propuestas (B1).
import { describe, expect, it, vi } from "vitest";
import { isAllowedImageHost, isAllowedImageUrl } from "@/lib/providers/images/allowlist";

vi.mock("server-only", () => ({}));

describe("isAllowedImageUrl", () => {
  it.each([
    "https://images.openbeautyfacts.org/images/products/334/890/129/2276/front_en.3.full.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/f/f4/Le_Labo.jpg",
    "https://live.staticflickr.com/4277/35154608906_ac0d1d985d_b.jpg",
    "https://farm5.staticflickr.com/1/2_b.jpg",
    "https://IMAGES.openbeautyfacts.org/x.jpg",
  ])("permite %s", (u) => expect(isAllowedImageUrl(u)).toBe(true));

  it.each([
    "http://images.openbeautyfacts.org/x.jpg", // sin TLS
    "https://images.openbeautyfacts.org:8443/x.jpg", // otro puerto
    "https://user:pw@upload.wikimedia.org/x.jpg", // credenciales
    "https://images.openbeautyfacts.org.evil.example/x.jpg", // sufijo engañoso
    "https://evilimages.openbeautyfacts.org/x.jpg",
    "https://staticflickr.com/x.jpg",
    "https://farmx.staticflickr.com/x.jpg",
    "https://api.openverse.org/v1/images/x/thumb/", // la API no es fuente de descarga
    "https://127.0.0.1/x.jpg",
    "https://localhost/x.jpg",
    "ftp://upload.wikimedia.org/x.jpg",
    "no es una url",
  ])("rechaza %s", (u) => expect(isAllowedImageUrl(u)).toBe(false));

  it("host suelto", () => {
    expect(isAllowedImageHost("upload.wikimedia.org")).toBe(true);
    expect(isAllowedImageHost("commons.wikimedia.org")).toBe(false);
  });
});

describe("fetchRemoteImage con lista blanca", () => {
  it("rechaza un host fuera de la lista antes de conectar", async () => {
    const { fetchRemoteImage } = await import("@/lib/images/fetch-remote");
    const res = await fetchRemoteImage("https://example.com/foto.jpg", {
      allowHost: isAllowedImageHost,
    });
    expect(res).toMatchObject({ ok: false, code: "not_allowed" });
  });
});
