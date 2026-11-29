// Utilidades puras anti-SSRF: clasificación de IPs y validación de la URL de entrada.
import { isIP } from "node:net";

/** IPv4 "a.b.c.d" → entero de 32 bits, o null si no es válida. */
function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

// [base, bits]: rangos no enrutables públicamente.
const BLOCKED_V4: ReadonlyArray<readonly [string, number]> = [
  ["0.0.0.0", 8], // "esta red"
  ["10.0.0.0", 8],
  ["100.64.0.0", 10], // CGNAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local (incluye metadatos cloud 169.254.169.254)
  ["172.16.0.0", 12],
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // TEST-NET-1
  ["192.88.99.0", 24], // 6to4 relay (obsoleto)
  ["192.168.0.0", 16],
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // TEST-NET-2
  ["203.0.113.0", 24], // TEST-NET-3
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reservado + broadcast 255.255.255.255
];

function isBlockedV4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  if (n === null) return true; // ante la duda, bloquear
  return BLOCKED_V4.some(([base, bits]) => {
    const b = ipv4ToInt(base)!;
    const mask = (0xffffffff << (32 - bits)) >>> 0;
    return (n & mask) >>> 0 === (b & mask) >>> 0;
  });
}

/** IPv6 → 8 grupos de 16 bits, o null. Admite "::", cola IPv4 y zona (%eth0). */
function parseV6(input: string): number[] | null {
  let ip = input.split("%")[0]!;
  const tail = ip.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (tail) {
    const n = ipv4ToInt(tail[1]!);
    if (n === null) return null;
    ip =
      ip.slice(0, -tail[1]!.length) +
      ((n >>> 16) & 0xffff).toString(16) +
      ":" +
      (n & 0xffff).toString(16);
  }
  const halves = ip.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...rest];
  if (groups.length !== 8) return null;
  const out: number[] = [];
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/i.test(g)) return null;
    out.push(parseInt(g, 16));
  }
  return out;
}

const v4FromGroups = (hi: number, lo: number) => `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;

function isBlockedV6(ip: string): boolean {
  const g = parseV6(ip);
  if (!g) return true;
  const [a, b, c, d, e, f, g6, h] = g as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  // IPv4 mapeada (::ffff:0:0/96) y compatible (::/96, incluye :: y ::1): decide la parte IPv4.
  if (a === 0 && b === 0 && c === 0 && d === 0 && e === 0 && (f === 0xffff || f === 0)) {
    return isBlockedV4(v4FromGroups(g6, h));
  }
  // NAT64 64:ff9b::/96: decide la IPv4 embebida. 64:ff9b:1::/48 (local) cae en el bloqueo final.
  if (a === 0x64 && b === 0xff9b && c === 0 && d === 0 && e === 0 && f === 0) {
    return isBlockedV4(v4FromGroups(g6, h));
  }
  // 6to4 2002::/16: IPv4 en los grupos 2-3.
  if (a === 0x2002) return isBlockedV4(v4FromGroups(b, c));
  // Solo unicast global 2000::/3; el resto (ULA fc00::/7, link-local fe80::/10, multicast ff00::/8,
  // site-local, discard 100::/64...) se bloquea.
  if ((a & 0xe000) !== 0x2000) return true;
  if (a === 0x2001 && b === 0x0db8) return true; // documentación
  if (a === 0x2001 && b === 0) return true; // Teredo
  return false;
}

/** true si la IP (v4 o v6, en texto) no debe contactarse. Entradas no válidas → true. */
export function isBlockedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, "");
  const kind = isIP(clean.split("%")[0]!);
  if (kind === 4) return isBlockedV4(clean);
  if (kind === 6) return isBlockedV6(clean);
  return true;
}

export type UrlCheck =
  { ok: true; url: URL } | { ok: false; code: "invalid_url" | "not_allowed"; message: string };

const MSG_NOT_ALLOWED = "Dirección no permitida: usa un enlace https público a una imagen";
const MSG_INVALID = "El enlace no es válido: pega la URL completa de la imagen (https://…)";

/** Solo https, sin credenciales, puerto 443 y, si el host es una IP literal, pública. */
export function checkRemoteUrl(raw: string): UrlCheck {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, code: "invalid_url", message: MSG_INVALID };
  }
  const notAllowed = { ok: false, code: "not_allowed", message: MSG_NOT_ALLOWED } as const;
  if (url.protocol !== "https:") return notAllowed;
  if (url.username || url.password) return notAllowed;
  if (url.port && url.port !== "443") return notAllowed;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost")) return notAllowed;
  // new URL() normaliza formas raras de IPv4 (0x7f.1, 2130706433) a decimal con puntos.
  if (isIP(host) && isBlockedIp(host)) return notAllowed;
  return { ok: true, url };
}
