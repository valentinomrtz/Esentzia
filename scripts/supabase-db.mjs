// Ejecuta el CLI de Supabase contra la base remota usando el Session pooler.
// Uso: node --env-file=.env.local scripts/supabase-db.mjs <subcomando...>
//   p. ej. `db push`, `migration list`, `gen types --lang typescript --out lib/types/database.ts`
// La conexión directa db.<ref>.supabase.co solo funciona por IPv6, de ahí el pooler.
//
// La contraseña NO viaja por argv (visible en la lista de procesos): se pasa la URL sin
// contraseña con `--remote=<url>` y la contraseña en la variable PGPASSWORD del proceso
// hijo. El CLI (v3) aplica la semántica de libpq: si la URL no trae contraseña, usa
// PGPASSWORD. (SUPABASE_DB_PASSWORD solo vale para un proyecto enlazado con `supabase
// link`, y `--remote=<ref>` sin enlazar la ignora.) Aun así, la salida se redacta.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const password = process.env.SUPABASE_DB_PASSWORD;
const host = process.env.SUPABASE_POOLER_HOST ?? "aws-0-eu-west-1.pooler.supabase.com";

if (!url || !password) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_DB_PASSWORD en .env.local");
  process.exit(1);
}

const ref = new URL(url).hostname.split(".")[0];
const dbUrl = `postgresql://postgres.${ref}@${host}:5432/postgres`;

let args = process.argv.slice(2);
if (args.length === 0) {
  console.error("Indica un subcomando del CLI, p. ej. `db push`");
  process.exit(1);
}

// Modo `gen types ... --out <archivo>`: `--out` es del script, no del CLI. Escribe solo
// stdout (sin stderr) en el archivo, y únicamente si el CLI termina bien.
let outFile;
if (args[0] === "gen" && args[1] === "types") {
  const i = args.indexOf("--out");
  if (i !== -1) {
    outFile = args[i + 1];
    if (!outFile || outFile.startsWith("-")) {
      console.error("`--out` necesita una ruta de archivo");
      process.exit(1);
    }
    args = [...args.slice(0, i), ...args.slice(i + 2)];
  }
}

const secrets = [encodeURIComponent(password), password].filter((s) => s.length > 0);
const redact = (text) => secrets.reduce((t, s) => t.split(s).join("***"), text);

/**
 * Redacta por líneas completas: acumula fragmentos hasta ver "\n", así una contraseña
 * partida entre dos `data` no se escapa. El resto sin salto se emite al cerrar.
 */
function lineRedactor(write) {
  let pending = "";
  return {
    push(chunk) {
      pending += chunk.toString("utf8");
      const cut = pending.lastIndexOf("\n");
      if (cut === -1) return;
      write(redact(pending.slice(0, cut + 1)));
      pending = pending.slice(cut + 1);
    },
    flush() {
      if (pending) write(redact(pending));
      pending = "";
    },
  };
}

// Sin shell: en Windows cmd interpretaría caracteres especiales.
const cli = fileURLToPath(new URL("../node_modules/supabase/dist/supabase.js", import.meta.url));
const child = spawn(process.execPath, [cli, ...args, `--remote=${dbUrl}`], {
  stdio: ["inherit", "pipe", "pipe"],
  env: { ...process.env, PGPASSWORD: password },
});

const stdoutChunks = [];
const out = lineRedactor((s) => process.stdout.write(s));
const err = lineRedactor((s) => process.stderr.write(s));

child.stdout.on("data", (d) => (outFile ? stdoutChunks.push(d) : out.push(d)));
child.stderr.on("data", (d) => err.push(d));
child.on("error", (e) => {
  console.error("No se pudo lanzar el CLI de Supabase:", redact(String(e?.message ?? e)));
  process.exit(1);
});
child.on("close", (code) => {
  out.flush();
  err.flush();
  if (outFile) {
    if (code !== 0) {
      console.error(`El CLI terminó con código ${code}; no se escribe ${outFile}`);
    } else {
      writeFileSync(outFile, redact(Buffer.concat(stdoutChunks).toString("utf8")));
      console.error(`Tipos escritos en ${outFile}`);
    }
  }
  process.exit(code ?? 1);
});
