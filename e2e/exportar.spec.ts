import { expect, test } from "@playwright/test";
import { STATE_FILE } from "./fixtures/session";
import { es } from "../lib/i18n/es";
import { EXPORT_HEADERS } from "../lib/export/collection";

test.use({ storageState: STATE_FILE });

test("exportar: vista imprimible y CSV con cabecera de columnas", async ({ page }) => {
  await page.goto("/coleccion/exportar");
  await expect(page.getByRole("heading", { name: es.exportar.titulo })).toBeVisible();
  await expect(page.getByRole("button", { name: es.exportar.imprimir })).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: es.exportar.descargarCsv }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^esentzia-coleccion-\d{4}-\d{2}-\d{2}\.csv$/);
  const path = await download.path();
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(path, "utf8");
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text.slice(1).split("\r\n")[0]).toBe(EXPORT_HEADERS.join(";"));
});
