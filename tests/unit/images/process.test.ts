import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { processImage } = await import("@/lib/images/process");

const photo = (w: number, h: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: 90, g: 60, b: 30 } } });

describe("processImage", () => {
  it("genera principal 1200 y miniatura 400 cuadradas en WebP", async () => {
    const input = await photo(3000, 2000).jpeg().toBuffer();
    const out = await processImage(input);
    const m = await sharp(out.main).metadata();
    const t = await sharp(out.thumb).metadata();
    expect([m.format, m.width, m.height]).toEqual(["webp", 1200, 1200]);
    expect([t.format, t.width, t.height]).toEqual(["webp", 400, 400]);
  });

  it("no amplía imágenes pequeñas y recorta a cuadrado", async () => {
    const out = await processImage(await photo(500, 300).png().toBuffer());
    const m = await sharp(out.main).metadata();
    expect([m.width, m.height]).toEqual([300, 300]);
  });

  it("aplica la orientación EXIF y elimina los metadatos", async () => {
    // 600x300 con orientación 6 (girar 90°) => se ve como 300x600 => cuadrado 300
    const input = await photo(600, 300)
      .jpeg()
      .withExif({ IFD0: { Copyright: "secreto" } })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const before = await sharp(input).metadata();
    expect(before.orientation).toBe(6);
    expect(before.exif).toBeDefined();
    const out = await processImage(input);
    const m = await sharp(out.main).metadata();
    expect([m.width, m.height]).toEqual([300, 300]);
    expect(m.exif).toBeUndefined();
    expect(m.orientation).toBeUndefined();
  });

  it("el blur es un data URL WebP de menos de 1 KB", async () => {
    const out = await processImage(await photo(1000, 1000).png().toBuffer());
    expect(out.blur).toMatch(/^data:image\/webp;base64,/);
    expect(out.blur.length).toBeLessThan(1000);
    expect(out.blur.length).toBeLessThanOrEqual(2000);
  });
});
