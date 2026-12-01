import { expect, test } from "@playwright/test";
import { STATE_FILE } from "./fixtures/session";
import { es } from "../lib/i18n/es";

// B3: enlace público de solo lectura de la lista de deseos. El propietario usa la sesión del
// fixture; el visitante abre el enlace en un contexto SIN cookies.
test.use({ storageState: STATE_FILE });

const t = es.deseos.compartir;
const stamp = Date.now().toString(36);
const NOMBRE = `Compartido ${stamp}`;
const MOTIVO = `MOTIVO-PRIVADO-${stamp}`;
const PRECIO = "987";

test("compartir lista: crear, ver sin sesión y sin datos privados, revocar y 404", async ({
  page,
  browser,
  baseURL,
}) => {
  // Deseo con datos privados (motivo y precio objetivo).
  await page.goto("/deseos/nuevo");
  await page.locator('input[name="marca"]').fill("Marca E2E");
  await page.locator('input[name="nombre"]').fill(NOMBRE);
  await page.locator('textarea[name="motivo"]').fill(MOTIVO);
  await page.locator('input[name="precio_objetivo"]').fill(PRECIO);
  await page.getByRole("button", { name: es.lista.guardar }).click();
  await expect(page).toHaveURL(/\/deseos$/);

  // Crear el enlace.
  await page.getByRole("button", { name: t.crear }).click();
  const input = page.getByLabel(t.enlace);
  await expect(input).toHaveValue(/\/compartido\/[A-Za-z0-9_-]{43}$/);
  const url = await input.inputValue();
  expect(url.startsWith(baseURL!)).toBe(true);

  // Copiar al portapapeles.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: baseURL!,
  });
  await page.getByRole("button", { name: t.copiar }).click();
  await expect(page.getByText(t.copiado)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);

  // Visitante sin cookies.
  const anon = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const visitante = await anon.newPage();
  const res = await visitante.goto(url);
  expect(res?.status()).toBe(200);
  const h = res!.headers();
  expect(h["cache-control"]).toContain("no-store");
  expect(h["cache-control"]).toContain("private");
  expect(h["referrer-policy"]).toBe("no-referrer");
  expect(h["x-robots-tag"]).toContain("noindex");
  await expect(visitante).toHaveURL(url); // no redirige a /login
  await expect(visitante.getByRole("heading", { name: es.compartido.titulo })).toBeVisible();
  await expect(visitante.getByRole("heading", { name: NOMBRE })).toBeVisible();
  await expect(visitante.getByRole("link", { name: /Amazon/ }).first()).toBeVisible();
  await expect(visitante.locator('meta[name="robots"]').first()).toHaveAttribute(
    "content",
    /noindex/,
  );
  const html = await visitante.content();
  expect(html).not.toContain(MOTIVO);
  expect(html).not.toContain(`${PRECIO} €`);
  expect(html).not.toContain(process.env.E2E_EMAIL!);
  expect(html).not.toContain(es.nav.ajustes);

  // Token inexistente: 404 genérico.
  const falso = await visitante.goto(`/compartido/${"A".repeat(43)}`);
  expect(falso?.status()).toBe(404);
  const malFormado = await visitante.goto("/compartido/xyz");
  expect(malFormado?.status()).toBe(404);

  // Revocar.
  await page.getByRole("button", { name: t.revocar }).click();
  await page.getByRole("button", { name: t.revocarConfirmar }).click();
  await expect(page.getByText(t.revocado)).toBeVisible();
  await expect(page.getByRole("button", { name: t.crear })).toBeVisible();

  const revocado = await visitante.goto(url);
  expect(revocado?.status()).toBe(404);
  await expect(visitante.getByText(NOMBRE)).toHaveCount(0);
  await anon.close();
});

// El usuario del fixture es compartido con flujo.spec.ts: se borra el deseo de prueba al acabar.
test.afterEach(async ({ page }) => {
  await page.goto("/deseos");
  const grupo = page.getByRole("group", { name: `Marca E2E ${NOMBRE}` });
  if ((await grupo.count()) === 0) return;
  await grupo.getByRole("button", { name: es.lista.eliminar }).click();
  await page.getByRole("dialog").getByRole("button", { name: es.lista.eliminarConfirmar }).click();
  await expect(page.getByText(NOMBRE)).toHaveCount(0);
});
