// Usuario temporal para los e2e con sesión: se crea en el global setup y se borra en el teardown.
// Sin email: se genera un magic link con la clave de servicio y se canjea con verifyOtp.
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

export const AUTH_DIR = path.join(__dirname, "..", ".auth");
export const STATE_FILE = path.join(AUTH_DIR, "state.json");
export const SESSION_FILE = path.join(AUTH_DIR, "session.json");
const BUCKET = "fragrance-images";

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Falta ${name} (define .env.local o el entorno).`);
  return v;
}

function adminClient() {
  return createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Crea el usuario, inicia sesión y guarda el storageState con las cookies de @supabase/ssr. */
export async function createSession(email: string, baseURL: string): Promise<void> {
  const admin = adminClient();
  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (created.error) throw new Error(`createUser: ${created.error.message}`);
  const userId = created.data.user.id;
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  // Se guarda ya el id para que el teardown pueda limpiar aunque falle lo siguiente.
  fs.writeFileSync(SESSION_FILE, JSON.stringify({ email, userId }));

  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw new Error(`generateLink: ${link.error.message}`);

  const jar = new Map<string, string>();
  const supabase = createServerClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
      },
      auth: { persistSession: true, autoRefreshToken: false },
    },
  );
  const verified = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: link.data.properties.hashed_token,
  });
  if (verified.error) throw new Error(`verifyOtp: ${verified.error.message}`);

  const domain = new URL(baseURL).hostname;
  const state = {
    cookies: [...jar].map(([name, value]) => ({
      name,
      value,
      domain,
      path: "/",
      expires: -1,
      httpOnly: false,
      secure: false,
      sameSite: "Lax" as const,
    })),
    origins: [],
  };
  fs.writeFileSync(STATE_FILE, JSON.stringify(state));
}

/** Borra los objetos de Storage y el usuario (las filas caen por las FK con cascade). */
export async function destroySession(): Promise<void> {
  if (!fs.existsSync(SESSION_FILE)) return;
  try {
    const { userId } = JSON.parse(fs.readFileSync(SESSION_FILE, "utf8")) as { userId: string };
    const admin = adminClient();
    const list = await admin.storage.from(BUCKET).list(userId, { limit: 1000 });
    if (list.error)
      console.warn("destroySession: no se pudo listar el Storage del usuario de prueba.");
    const paths = (list.data ?? []).map((o) => `${userId}/${o.name}`);
    if (paths.length) {
      const removed = await admin.storage.from(BUCKET).remove(paths);
      if (removed.error)
        console.warn(
          "destroySession: no se pudieron borrar los objetos de Storage del usuario de prueba.",
        );
    }
    // El borrado del usuario se intenta siempre, aunque Storage haya fallado.
    const del = await admin.auth.admin.deleteUser(userId);
    if (del.error) throw new Error(`deleteUser: ${del.error.message}`);
  } finally {
    fs.rmSync(AUTH_DIR, { recursive: true, force: true });
  }
}
