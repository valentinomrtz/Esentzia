// Variables de entorno PÚBLICAS (seguras para el cliente). Nada de secretos aquí:
// los secretos viven en `lib/env.server.ts` (marcado con `server-only`).
import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ error: "NEXT_PUBLIC_SUPABASE_URL debe ser una URL válida" }),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string({ error: "Falta NEXT_PUBLIC_SUPABASE_ANON_KEY" })
    .min(1, "Falta NEXT_PUBLIC_SUPABASE_ANON_KEY"),
});

export type PublicEnv = {
  supabaseUrl: string;
  supabaseAnonKey: string;
};

let cache: PublicEnv | undefined;

/**
 * Valida y devuelve las variables públicas. Perezoso: no se evalúa al importar,
 * así `next build` no falla si faltan variables y nadie las usa en build.
 */
export function getPublicEnv(): PublicEnv {
  if (cache) return cache;
  // Acceso literal a process.env.NEXT_PUBLIC_* para que Next las incruste en el bundle cliente.
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  if (!parsed.success) {
    throw new Error(`Variables de entorno públicas no válidas: ${z.prettifyError(parsed.error)}`);
  }
  cache = {
    supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
  return cache;
}

/** Acceso perezoso por propiedad: `publicEnv.supabaseUrl`. */
export const publicEnv: Readonly<PublicEnv> = {
  get supabaseUrl() {
    return getPublicEnv().supabaseUrl;
  },
  get supabaseAnonKey() {
    return getPublicEnv().supabaseAnonKey;
  },
};

/**
 * Clave pública VAPID (Web Push), o null si falta o no es base64url. Es pública por diseño:
 * el navegador la necesita como `applicationServerKey`. Aparte del esquema principal para que su
 * ausencia solo desactive el recordatorio semanal. Acceso literal para que Next la incruste.
 */
export function getVapidPublicKey(): string | null {
  const v = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  return v && /^[A-Za-z0-9_-]{80,100}$/.test(v) ? v : null;
}
