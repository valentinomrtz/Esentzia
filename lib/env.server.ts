// Variables de entorno SECRETAS. Solo servidor: importar esto desde un Client Component
// rompe el build gracias a `server-only`.
import "server-only";
import { z } from "zod";
import { isAllowed, parseAllowedEmails } from "@/lib/auth/allowlist";

const emailList = z
  .string({ error: "Falta ALLOWED_EMAILS" })
  .transform(parseAllowedEmails)
  .pipe(
    z
      .array(z.email({ error: "ALLOWED_EMAILS contiene un correo no válido" }))
      .min(1, "ALLOWED_EMAILS debe contener al menos un correo"),
  );

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z
    .string({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" })
    .min(1, "Falta SUPABASE_SERVICE_ROLE_KEY"),
  ALLOWED_EMAILS: emailList,
  // Opcional hasta la Fase 3 (recomendador).
  ANTHROPIC_API_KEY: z
    .string()
    .trim()
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  // Modelo del recomendador (opcional; por defecto el de lib/ai/client.ts).
  ANTHROPIC_MODEL: z
    .string()
    .trim()
    .max(100, "ANTHROPIC_MODEL admite como máximo 100 caracteres")
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  // Proveedor de IA: reglas (por defecto) | gemini | claude. Vacío = sin definir.
  AI_PROVIDER: z.preprocess(
    (v) => (typeof v === "string" ? (v.trim() === "" ? undefined : v.trim().toLowerCase()) : v),
    z
      .enum(["reglas", "gemini", "claude"], {
        error: "AI_PROVIDER debe ser reglas, gemini o claude",
      })
      .optional(),
  ),
  GEMINI_API_KEY: z
    .string()
    .trim()
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  GEMINI_MODEL: z
    .string()
    .trim()
    .max(100, "GEMINI_MODEL admite como máximo 100 caracteres")
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
});

export type ServerEnv = {
  supabaseServiceRoleKey: string;
  /** Correos autorizados a iniciar sesión, en minúsculas. */
  allowedEmails: readonly string[];
  anthropicApiKey: string | undefined;
  /** Modelo de Claude configurado (`ANTHROPIC_MODEL`), o undefined para usar el de por defecto. */
  anthropicModel: string | undefined;
  /** Proveedor de IA elegido (AI_PROVIDER), o undefined si no está definido. */
  aiProvider: "reglas" | "gemini" | "claude" | undefined;
  geminiApiKey: string | undefined;
  geminiModel: string | undefined;
};

let cache: ServerEnv | undefined;

/** Valida y devuelve las variables secretas. Perezoso: no se evalúa al importar. */
export function getServerEnv(): ServerEnv {
  if (cache) return cache;
  const parsed = serverEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    ALLOWED_EMAILS: process.env.ALLOWED_EMAILS,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL,
    AI_PROVIDER: process.env.AI_PROVIDER,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
  });
  if (!parsed.success) {
    // Solo nombres de variables y motivos; nunca valores.
    throw new Error(
      `Variables de entorno de servidor no válidas: ${z.prettifyError(parsed.error)}`,
    );
  }
  cache = {
    supabaseServiceRoleKey: parsed.data.SUPABASE_SERVICE_ROLE_KEY,
    allowedEmails: Object.freeze([...parsed.data.ALLOWED_EMAILS]),
    anthropicApiKey: parsed.data.ANTHROPIC_API_KEY,
    anthropicModel: parsed.data.ANTHROPIC_MODEL,
    aiProvider: parsed.data.AI_PROVIDER,
    geminiApiKey: parsed.data.GEMINI_API_KEY,
    geminiModel: parsed.data.GEMINI_MODEL,
  };
  return cache;
}

/** Acceso perezoso por propiedad: `serverEnv.allowedEmails`. */
export const serverEnv: Readonly<ServerEnv> = {
  get supabaseServiceRoleKey() {
    return getServerEnv().supabaseServiceRoleKey;
  },
  get allowedEmails() {
    return getServerEnv().allowedEmails;
  },
  get anthropicApiKey() {
    return getServerEnv().anthropicApiKey;
  },
  get anthropicModel() {
    return getServerEnv().anthropicModel;
  },
  get aiProvider() {
    return getServerEnv().aiProvider;
  },
  get geminiApiKey() {
    return getServerEnv().geminiApiKey;
  },
  get geminiModel() {
    return getServerEnv().geminiModel;
  },
};

/** true si el correo está autorizado (comparación sin mayúsculas ni espacios). */
export function isEmailAllowed(email: string): boolean {
  return isAllowed(email, getServerEnv().allowedEmails);
}

// --- Proveedores de datos de perfumes (Fase 2) ---------------------------------------------
// Validación aparte de las de Supabase: elegir proveedor no depende de ellas y así se puede
// probar sin el resto del entorno. Una cadena vacía cuenta como "no definida".
const vacioAUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const providerEnvSchema = z.object({
  FRAGRANCE_PROVIDER: z.preprocess(
    vacioAUndefined,
    z
      .enum(["scento", "fragella"], { error: "FRAGRANCE_PROVIDER debe ser scento o fragella" })
      .optional(),
  ),
  FRAGELLA_API_KEY: z.preprocess(vacioAUndefined, z.string().trim().min(1).optional()),
});

export type ProviderEnv = {
  /** Proveedor principal; por defecto Scento (gratis, sin clave). */
  fragranceProvider: "scento" | "fragella";
  /** Clave de Fragella (respaldo). Solo servidor. */
  fragellaApiKey: string | undefined;
};

let providerCache: ProviderEnv | undefined;

/** Variables de los proveedores, validadas con Zod. Perezoso y cacheado. */
export function getProviderEnv(): ProviderEnv {
  if (providerCache) return providerCache;
  const parsed = providerEnvSchema.safeParse({
    FRAGRANCE_PROVIDER: process.env.FRAGRANCE_PROVIDER,
    FRAGELLA_API_KEY: process.env.FRAGELLA_API_KEY,
  });
  if (!parsed.success) {
    throw new Error(
      `Variables de entorno de proveedores no válidas: ${z.prettifyError(parsed.error)}`,
    );
  }
  providerCache = {
    fragranceProvider: parsed.data.FRAGRANCE_PROVIDER ?? "scento",
    fragellaApiKey: parsed.data.FRAGELLA_API_KEY,
  };
  return providerCache;
}

// --- Web Push y cron (v2, recordatorio semanal) ---------------------------------------------
// Validación aparte: si faltan, solo se desactiva el recordatorio; el resto de la app funciona.
const pushEnvSchema = z.object({
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.preprocess(
    vacioAUndefined,
    z
      .string({ error: "Falta NEXT_PUBLIC_VAPID_PUBLIC_KEY" })
      .trim()
      .regex(/^[A-Za-z0-9_-]{80,100}$/, "NEXT_PUBLIC_VAPID_PUBLIC_KEY no es base64url válido"),
  ),
  VAPID_PRIVATE_KEY: z.preprocess(
    vacioAUndefined,
    z
      .string({ error: "Falta VAPID_PRIVATE_KEY" })
      .trim()
      .regex(/^[A-Za-z0-9_-]{40,50}$/, "VAPID_PRIVATE_KEY no es base64url válido"),
  ),
  // web-push exige un URI https: o mailto: como contacto del remitente.
  VAPID_SUBJECT: z.preprocess(
    vacioAUndefined,
    z
      .string({ error: "Falta VAPID_SUBJECT" })
      .trim()
      .refine(
        (v) => /^(https:\/\/|mailto:)\S+$/.test(v),
        "VAPID_SUBJECT debe ser https: o mailto:",
      ),
  ),
});

export type PushEnv = {
  vapidPublicKey: string;
  vapidPrivateKey: string;
  vapidSubject: string;
};

let pushCache: PushEnv | undefined;

/** Claves VAPID validadas con Zod, o null si faltan o no son válidas (Push desactivado). */
export function getPushEnv(): PushEnv | null {
  if (pushCache) return pushCache;
  const parsed = pushEnvSchema.safeParse({
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
    VAPID_SUBJECT: process.env.VAPID_SUBJECT,
  });
  if (!parsed.success) return null;
  pushCache = {
    vapidPublicKey: parsed.data.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    vapidPrivateKey: parsed.data.VAPID_PRIVATE_KEY,
    vapidSubject: parsed.data.VAPID_SUBJECT,
  };
  return pushCache;
}

/**
 * Secreto que Vercel Cron envía como `Authorization: Bearer <CRON_SECRET>`. Se lee en cada
 * llamada (sin caché) y se exige un mínimo de 16 caracteres, como recomienda Vercel; si falta
 * o es corto devuelve null y el endpoint del cron rechaza todas las peticiones.
 */
export function getCronSecret(): string | null {
  const v = process.env.CRON_SECRET;
  return typeof v === "string" && v.length >= 16 && v === v.trim() ? v : null;
}
