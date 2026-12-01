// Descarga de una imagen por URL pegada por el usuario, con protección SSRF (solo servidor).
//
// Técnica anti DNS-rebinding: la validación de la IP y la conexión ocurren en el MISMO paso.
// Se pasa a `https.request` una función `lookup` propia que resuelve el host (`dns.lookup`,
// all: true), rechaza si CUALQUIER dirección es privada/reservada y devuelve al socket
// únicamente direcciones ya validadas. El socket no vuelve a resolver el nombre, así que no hay
// ventana entre "comprobar" y "usar". TLS sigue validando el certificado contra el hostname
// original (SNI normal). Las IP literales no pasan por `lookup`, por eso se comprueban antes
// (`checkRemoteUrl`). Redirecciones manuales (máx. 3): cada destino repite todo el proceso.
// Sin agente compartido (`agent: false`), sin cookies ni cabeceras del usuario.
import "server-only";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import type { IncomingMessage } from "node:http";
import { request } from "node:https";
import { checkRemoteUrl, isBlockedIp } from "./ssrf";
import { detectImageKind, MAX_IMAGE_BYTES } from "./validate";

export const FETCH_TIMEOUT_MS = 10_000;
export const MAX_REDIRECTS = 3;

export type RemoteErrorCode =
  "invalid_url" | "not_allowed" | "download_failed" | "too_large" | "not_image";

const MESSAGES: Record<RemoteErrorCode, string> = {
  invalid_url: "El enlace no es válido: pega la URL completa de la imagen (https://…)",
  not_allowed: "Dirección no permitida: usa un enlace https público a una imagen",
  download_failed: "No se pudo descargar la imagen. Comprueba el enlace e inténtalo de nuevo",
  too_large: "La imagen supera el máximo de 5 MB",
  not_image: "El enlace no es una imagen válida: usa JPG, PNG o WebP",
};

export type RemoteImage =
  | { ok: true; buffer: Buffer; hostname: string }
  | { ok: false; code: RemoteErrorCode; message: string };

class RemoteError extends Error {
  constructor(readonly code: RemoteErrorCode) {
    super(MESSAGES[code]);
  }
}

type LookupCb = (err: Error | null, address?: string | LookupAddress[], family?: number) => void;

/** `lookup` para net/tls: resuelve y solo devuelve direcciones públicas. */
function safeLookup(hostname: string, options: { all?: boolean; family?: number }, cb: LookupCb) {
  dnsLookup(hostname, { all: true, family: options.family }, (err, addrs) => {
    if (err || addrs.length === 0) return cb(err ?? new Error("ENOTFOUND"));
    if (addrs.some((a) => isBlockedIp(a.address))) return cb(new RemoteError("not_allowed"));
    if (options.all) return cb(null, addrs);
    return cb(null, addrs[0]!.address, addrs[0]!.family);
  });
}

function getOnce(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method: "GET",
        agent: false,
        signal,
        lookup: safeLookup as never,
        headers: {
          "user-agent": "Esentzia/1.0 (importacion de imagen)",
          accept: "image/jpeg,image/png,image/webp,*/*;q=0.5",
        },
      },
      resolve,
    );
    req.on("error", reject);
    req.end();
  });
}

async function readBody(res: IncomingMessage): Promise<Buffer> {
  const declared = Number(res.headers["content-length"]);
  if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
    res.destroy();
    throw new RemoteError("too_large");
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of res as AsyncIterable<Buffer>) {
    total += chunk.length;
    if (total > MAX_IMAGE_BYTES) {
      res.destroy();
      throw new RemoteError("too_large");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export type FetchRemoteOptions = {
  /**
   * Lista blanca opcional de hosts (p. ej. fotos propuestas de OBF y Openverse). Se comprueba
   * en la URL inicial y en CADA redirección, además de la protección SSRF por IP.
   */
  allowHost?: (hostname: string) => boolean;
};

async function run(
  rawUrl: string,
  signal: AbortSignal,
  opts: FetchRemoteOptions,
): Promise<RemoteImage> {
  let current = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const check = checkRemoteUrl(current);
    if (!check.ok) throw new RemoteError(check.code);
    if (opts.allowHost && !opts.allowHost(check.url.hostname)) throw new RemoteError("not_allowed");

    const res = await getOnce(check.url, signal);
    const status = res.statusCode ?? 0;

    if (status >= 300 && status < 400 && res.headers.location) {
      res.destroy(); // cierra el socket sin leer el cuerpo (podría ser enorme o lento)
      current = new URL(res.headers.location, check.url).toString();
      continue;
    }
    if (status !== 200) {
      res.destroy();
      throw new RemoteError("download_failed");
    }
    const buffer = await readBody(res);
    if (!detectImageKind(buffer)) throw new RemoteError("not_image");
    return { ok: true, buffer, hostname: check.url.hostname };
  }
  throw new RemoteError("download_failed"); // demasiadas redirecciones
}

export async function fetchRemoteImage(
  rawUrl: string,
  opts: FetchRemoteOptions = {},
): Promise<RemoteImage> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await run(rawUrl, controller.signal, opts);
  } catch (e) {
    const err = e instanceof RemoteError ? e : (e as { cause?: unknown })?.cause;
    const code = err instanceof RemoteError ? err.code : "download_failed";
    return { ok: false, code, message: MESSAGES[code] };
  } finally {
    clearTimeout(timer);
  }
}
