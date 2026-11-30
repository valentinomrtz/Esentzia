import type { FullConfig } from "@playwright/test";
import { createSession, destroySession } from "./fixtures/session";

export default async function globalSetup(config: FullConfig) {
  const email = process.env.E2E_EMAIL;
  if (!email) throw new Error("E2E_EMAIL no definido (lo fija playwright.config.ts).");
  try {
    await createSession(email, config.projects[0]?.use.baseURL ?? "http://localhost:3200");
  } catch (e) {
    await destroySession(); // Playwright no ejecuta el teardown si el setup falla
    throw e;
  }
}
