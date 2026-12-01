import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  detectImageKind,
  MAX_IMAGE_BYTES,
  MAX_INPUT_PIXELS,
  validateImage,
} from "@/lib/images/validate";

const base = (w = 600, h = 400) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: 180, g: 120, b: 60 } } });

describe("detectImageKind / validateImage", () => {
  it("acepta JPEG, PNG y WebP reales", async () => {
    const jpeg = await base().jpeg().toBuffer();
    const png = await base().png().toBuffer();
    const webp = await base().webp().toBuffer();
    expect(detectImageKind(jpeg)).toBe("jpeg");
    expect(detectImageKind(png)).toBe("png");
    expect(detectImageKind(webp)).toBe("webp");
    for (const [buf, kind] of [
      [jpeg, "jpeg"],
      [png, "png"],
      [webp, "webp"],
    ] as const) {
      const r = await validateImage(buf);
      expect(r).toMatchObject({ ok: true, kind, width: 600, height: 400 });
    }
  });

  it("rechaza GIF, SVG, texto y HEIC con el mensaje de formato", async () => {
    const gif = Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00\x00;", "binary");
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const txt = Buffer.from("hola mundo, no soy una imagen");
    const heic = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypheic")]);
    for (const b of [gif, svg, txt, heic]) {
      const r = await validateImage(b);
      expect(r).toMatchObject({ ok: false, code: "unsupported_format" });
      if (!r.ok) expect(r.message).toBe("Formato no admitido: usa JPG, PNG o WebP");
    }
  });

  it("decide por bytes, no por extensión: un PNG sigue siendo PNG aunque se llame .jpg", async () => {
    const png = await base().png().toBuffer();
    expect(detectImageKind(png)).toBe("png");
  });

  it("rechaza un archivo truncado", async () => {
    const png = await base(800, 800).png().toBuffer();
    const r = await validateImage(png.subarray(0, Math.floor(png.length / 2)));
    expect(r).toMatchObject({ ok: false, code: "corrupt" });
  });

  it("rechaza cabecera válida con cuerpo basura", async () => {
    const r = await validateImage(
      Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]),
    );
    expect(r.ok).toBe(false);
  });

  it("rechaza más de 5 MB", async () => {
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(MAX_IMAGE_BYTES)]);
    expect(await validateImage(big)).toMatchObject({ ok: false, code: "too_large" });
  });

  it("rechaza imágenes demasiado pequeñas o enormes", async () => {
    expect(await validateImage(await base(150, 600).png().toBuffer())).toMatchObject({
      ok: false,
      code: "too_small",
    });
    // 9000 x 300 de un solo color comprime a muy poco: supera el lado máximo
    expect(await validateImage(await base(9000, 300).png().toBuffer())).toMatchObject({
      ok: false,
      code: "too_big_dimensions",
    });
  });

  it("limita los píxeles totales a 40 MP aunque cada lado esté dentro del máximo", async () => {
    expect(MAX_INPUT_PIXELS).toBe(40_000_000);
    // 6500 x 6500 = 42,25 MP (lado < 8000): se rechaza por megapíxeles, no como dañada.
    const r = await validateImage(await base(6500, 6500).png().toBuffer());
    expect(r).toMatchObject({ ok: false, code: "too_big_dimensions" });
    if (!r.ok) expect(r.message).toContain("40 megapíxeles");
  });
});
