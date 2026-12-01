import { expect, test } from "@playwright/test";
import { STATE_FILE } from "./fixtures/session";
import { es } from "../lib/i18n/es";

test.use({ storageState: STATE_FILE });

test("Ajustes: enlace en la cabecera móvil, interruptor del recordatorio y tema", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: es.nav.ajustes }).click();
  await expect(page).toHaveURL(/\/ajustes$/);
  await expect(page.getByRole("heading", { level: 1, name: es.ajustes.titulo })).toBeVisible();

  const interruptor = page.getByRole("switch", { name: es.ajustes.interruptor });
  await expect(interruptor).toBeVisible();
  await expect(interruptor).toHaveAttribute("aria-checked", "false");
  // Sale de "Comprobando…" hacia un estado concreto (activo, inactivo o no disponible).
  await expect(page.getByText(es.ajustes.estadoCargando)).toHaveCount(0);

  await expect(page.getByRole("group", { name: es.ajustes.aparienciaTitulo }).last()).toBeVisible();
});

test("el cron no responde sin el secreto", async ({ request }) => {
  const res = await request.get("/api/cron/recordatorio", {
    maxRedirects: 0,
    headers: { authorization: "Bearer incorrecto" },
  });
  // El proxy deja pasar /api/cron/; el endpoint exige el Bearer de CRON_SECRET.
  expect(res.status()).toBe(401);
});
