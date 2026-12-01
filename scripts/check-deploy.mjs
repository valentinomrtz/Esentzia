// Comprobación posterior al despliegue. Uso: node scripts/check-deploy.mjs https://dominio
// Sin dependencias: usa fetch nativo. Imprime OK o FALLO por cada comprobación y sale con 1 si alguna falla.
import { readFileSync } from "node:fs";

const TIMEOUT_MS = 15_000;
const CABECERAS_SEGURIDAD = [
  "Content-Security-Policy",
  "X-Frame-Options",
  "X-Content-Type-Options",
  "Referrer-Policy",
  "Strict-Transport-Security",
];

const argumento = process.argv[2];
if (!argumento) {
  console.error("Uso: node scripts/check-deploy.mjs https://dominio");
  process.exit(1);
}

let base;
try {
  base = new URL(argumento);
} catch {
  console.error(`URL no válida: ${argumento}`);
  process.exit(1);
}
if (base.protocol !== "https:" && base.hostname !== "localhost") {
  console.error("Usa una URL https (http solo para localhost).");
  process.exit(1);
}
base.pathname = "/";
base.search = "";
base.hash = "";

let fallos = 0;

function resultado(ok, descripcion, detalle = "") {
  if (!ok) fallos += 1;
  const etiqueta = ok ? "OK    " : "FALLO ";
  console.log(`${etiqueta}${descripcion}${detalle ? ` (${detalle})` : ""}`);
}

async function pedir(ruta, opciones = {}) {
  return fetch(new URL(ruta, base), {
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    ...opciones,
  });
}

async function comprobar(descripcion, fn) {
  try {
    const [ok, detalle] = await fn();
    resultado(ok, descripcion, detalle);
  } catch (error) {
    resultado(false, descripcion, `error de red: ${error.cause?.code ?? error.message}`);
  }
}

console.log(`Comprobando ${base.origin}\n`);

await comprobar("/login responde 200", async () => {
  const res = await pedir("/login");
  return [res.status === 200, `estado ${res.status}`];
});

await comprobar("/ sin sesión redirige a /login", async () => {
  const res = await pedir("/");
  const destino = res.headers.get("location") ?? "";
  const ok = res.status >= 300 && res.status < 400 && new URL(destino, base).pathname === "/login";
  return [ok, `estado ${res.status}, destino ${destino || "ninguno"}`];
});

// El manifest se genera desde app/manifest.ts, que Next sirve en /manifest.webmanifest.
await comprobar("/manifest.webmanifest responde con JSON válido", async () => {
  const res = await pedir("/manifest.webmanifest");
  if (res.status !== 200) return [false, `estado ${res.status}`];
  const manifest = await res.json();
  const ok = typeof manifest.name === "string" && Array.isArray(manifest.icons);
  return [ok, ok ? `nombre "${manifest.name}"` : "faltan name o icons"];
});

await comprobar("/sw.js responde 200", async () => {
  const res = await pedir("/sw.js");
  return [res.status === 200, `estado ${res.status}`];
});

// Solo se comprueban las cabeceras de seguridad si next.config.ts las define.
const configuracion = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
const definidas = CABECERAS_SEGURIDAD.filter((nombre) => configuracion.includes(nombre));

if (definidas.length === 0) {
  console.log("OMITIDO cabeceras de seguridad: next.config.ts no las define");
} else {
  await comprobar("Cabeceras de seguridad de next.config.ts presentes en /login", async () => {
    const res = await pedir("/login");
    const faltan = definidas.filter((nombre) => !res.headers.has(nombre));
    return [faltan.length === 0, faltan.length ? `faltan: ${faltan.join(", ")}` : ""];
  });
}

console.log(
  fallos === 0 ? "\nTodas las comprobaciones pasan." : `\n${fallos} comprobación(es) fallan.`,
);
process.exit(fallos === 0 ? 0 : 1);
