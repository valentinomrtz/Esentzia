// Procesado de imagen con sharp (solo servidor).
//  1. rotate(): aplica la orientación EXIF (si no, las fotos del móvil salen giradas).
//  2. Recorte cuadrado CENTRADO (`fit: "cover"`, `position: "centre"`). Se elige `centre` y no
//     `attention` porque la previsualización del cliente usa `object-fit: cover` centrado:
//     lo que el usuario ve en el preview es exactamente lo que se guarda, y es más barato.
//  3. Principal ≤ 1200 px, miniatura ≤ 400 px, ambas WebP; nunca se amplía (lado = min(...)).
//  4. Sin metadatos: sharp los descarta por defecto (no se usa withMetadata) → sin EXIF/GPS.
//  5. Blur: 16 px WebP en data URL (~100-300 bytes).
import "server-only";
import sharp from "sharp";
import { MAX_INPUT_PIXELS } from "./validate";

export const MAIN_SIZE = 1200;
export const THUMB_SIZE = 400;
export const BLUR_SIZE = 16;
const MAIN_QUALITY = 82;
const THUMB_QUALITY = 75;

export type ProcessedImage = {
  main: Buffer;
  thumb: Buffer;
  /** `data:image/webp;base64,...` */
  blur: string;
};

export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const open = () => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" });

  const meta = await open().metadata();
  const swap = (meta.orientation ?? 1) >= 5; // 90/270°: ancho y alto se intercambian
  const w = (swap ? meta.height : meta.width) ?? 0;
  const h = (swap ? meta.width : meta.height) ?? 0;
  const side = Math.max(1, Math.min(MAIN_SIZE, w, h));

  const main = await open()
    .rotate()
    .resize(side, side, { fit: "cover", position: "centre" })
    .webp({ quality: MAIN_QUALITY })
    .toBuffer();

  // Las derivadas parten de la principal ya recortada: no se decodifica el original otra vez.
  const thumb = await sharp(main)
    .resize(Math.min(THUMB_SIZE, side), Math.min(THUMB_SIZE, side), { fit: "cover" })
    .webp({ quality: THUMB_QUALITY })
    .toBuffer();

  const blurBuf = await sharp(main)
    .resize(BLUR_SIZE, BLUR_SIZE, { fit: "cover" })
    .webp({ quality: 40 })
    .toBuffer();

  return { main, thumb, blur: `data:image/webp;base64,${blurBuf.toString("base64")}` };
}
