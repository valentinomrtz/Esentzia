// Genera los iconos PWA (PNG) desde el monograma: tres barras doradas sobre negro carbón.
// Uso: node scripts/generate-icons.mjs   (usa sharp, ya instalado)
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const BG = "#0f0d0b";
const GOLD = "#c9a66b";

/** El glifo ocupa `glyph` (fracción del lienzo) centrado: ≤0.6 deja margen seguro para maskable (círculo 80 %). */
function svg(size, glyph) {
  const w = size * glyph;
  const h = w * (84 / 80); // proporción del Monogram (viewBox 80x90, barras en y=3,45,87)
  const x = (size - w) / 2;
  const y0 = (size - h) / 2;
  const sw = w * (6 / 80);
  const ys = [0, 0.5, 1].map((t) => y0 + t * h);
  const bars = ys
    .map((y) => `<path d="M${x} ${y}H${x + w}" stroke="${GOLD}" stroke-width="${sw}" fill="none"/>`)
    .join("");
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="${BG}"/>${bars}</svg>`,
  );
}

const out = new URL("../public/icons/", import.meta.url);
await mkdir(out, { recursive: true });
const targets = [
  ["icon-192.png", 192, 0.5],
  ["icon-512.png", 512, 0.5],
  ["icon-512-maskable.png", 512, 0.46],
  ["apple-touch-icon.png", 180, 0.5],
];
for (const [name, size, glyph] of targets) {
  await sharp(svg(size, glyph))
    .png()
    .toFile(new URL(name, out).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  console.log("OK", name);
}
// iOS: pantalla de arranque básica (fondo carbón + monograma), iPhone 390x844 @3x.
await sharp(svg(1170, 0.2))
  .resize(1170, 2532, { fit: "contain", background: BG })
  .png()
  .toFile(new URL("splash-1170x2532.png", out).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
console.log("OK splash");
