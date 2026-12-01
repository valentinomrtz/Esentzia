import { defineConfig, devices } from "@playwright/test";

// Puerto propio para e2e (E2E_PORT, por defecto 3200): nunca se reutiliza el servidor de
// desarrollo del propietario (:3000). `E2E_REUSE=1` reutiliza uno ya arrancado en ESE puerto.
//
// Por defecto se levanta un servidor de producción (`next build` + `next start`): Next 16
// bloquea `.next/dev` con un lockfile y NO admite un segundo `next dev` en el mismo directorio
// mientras el del propietario está en marcha. Con `E2E_DEV=1` se usa `npm run dev -- -p <puerto>`
// (solo si no hay otro `next dev` en este directorio, p. ej. en CI).
try {
  process.loadEnvFile(".env.local"); // claves de Supabase para el fixture de sesión (nunca se imprimen)
} catch {
  /* sin .env.local: se usan las variables del entorno */
}
// Correo del usuario temporal: se fija una vez en el proceso principal y los workers lo heredan.
process.env.E2E_EMAIL ??= `e2e-${Date.now()}@example.com`;

const PORT = Number(process.env.E2E_PORT) || 3200;
const COMMAND = process.env.E2E_DEV
  ? `npm run dev -- -p ${PORT}`
  : `npm run build && npm run start -- -p ${PORT}`;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: {
    command: COMMAND,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !!process.env.E2E_REUSE,
    timeout: 300_000,
    env: {
      // Solo el usuario temporal; reglas para no depender de la red ni de proveedores de IA.
      ALLOWED_EMAILS: process.env.E2E_EMAIL,
      AI_PROVIDER: "reglas",
    },
  },
});
