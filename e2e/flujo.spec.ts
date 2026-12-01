import { expect, test, type Page } from "@playwright/test";
import { STATE_FILE } from "./fixtures/session";
import { es } from "../lib/i18n/es";

// Flujo principal de SPEC §10 en móvil, con sesión de un usuario temporal (global-setup) y
// AI_PROVIDER=reglas (playwright.config.ts). Los tests comparten usuario y se ejecutan en serie.
test.describe.configure({ mode: "serial" });
test.use({ storageState: STATE_FILE });

const stamp = Date.now().toString(36);
const PERFUMES: { marca: string; nombre: string; familia: string }[] = [
  { marca: "Marca E2E", nombre: `Uno ${stamp}`, familia: "Amaderados" },
  { marca: "Marca E2E", nombre: `Dos ${stamp}`, familia: "Cítricos" },
];
const MAX_FLUJO_MS = 120_000;
let flujoMs = 0;
const primero = PERFUMES[0]!;

async function anadirManual(page: Page, p: (typeof PERFUMES)[number]) {
  await page.goto("/coleccion/nuevo/manual");
  await page.getByLabel(es.formulario.marca, { exact: true }).fill(p.marca);
  await page.getByLabel(es.formulario.nombre, { exact: true }).fill(p.nombre);
  await page
    .getByLabel(es.formulario.familia)
    .selectOption({ label: p.familia })
    .catch(() => undefined);
  await page.getByRole("button", { name: es.nuevo.manualContinuar }).click();
  await page.getByRole("button", { name: es.nuevo.anadir }).click();
  await expect(page.getByRole("heading", { name: es.nuevo.imagenTitulo })).toBeVisible();
}

test("a) añadir perfumes manuales y verlos en la colección", async ({ page }) => {
  const t0 = Date.now();
  for (const p of PERFUMES) await anadirManual(page, p);
  await page.goto("/coleccion");
  for (const p of PERFUMES) {
    await expect(page.getByText(p.nombre, { exact: true }).first()).toBeVisible();
  }
  flujoMs += Date.now() - t0;
});

test("b) recomendación por reglas con la etiqueta «Sin IA»", async ({ page }) => {
  const t0 = Date.now();
  await page.goto("/");
  await page.getByLabel(es.inicio.etiquetaCampo).fill("Cena romántica en invierno");
  await page.getByRole("button", { name: es.recomendador.enviar }).click();
  await expect(page.getByText(es.recomendador.motorReglas)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("link", { name: es.recomendador.mePongo }).first()).toBeVisible();
  flujoMs += Date.now() - t0;
});

test("c) registrar un uso y verlo en el historial", async ({ page }) => {
  const t0 = Date.now();
  await page.goto("/registrar");
  await page.getByRole("button", { name: es.uso.abrir(primero.marca, primero.nombre) }).click();
  const dialogo = page.getByRole("dialog");
  await dialogo.getByRole("button", { name: es.uso.guardar }).click();
  await expect(
    dialogo.getByText(es.uso.guardado(`${primero.marca} ${primero.nombre}`)),
  ).toBeVisible();
  await page.goto("/registrar/historial");
  await expect(page.getByRole("listitem").filter({ hasText: primero.nombre })).toHaveCount(1);
  flujoMs += Date.now() - t0;
  expect(flujoMs, "a)+b)+c) deben tardar menos de 2 minutos").toBeLessThan(MAX_FLUJO_MS);
  console.log(`Flujo a)+b)+c): ${(flujoMs / 1000).toFixed(1)} s`);
});

test("d) añadir un deseo y quitarlo", async ({ page }) => {
  const nombre = `Deseo ${stamp}`;
  await page.goto("/deseos/nuevo");
  await page.getByLabel(es.lista.marca, { exact: true }).fill("Marca Deseo");
  await page.getByLabel(es.lista.nombre, { exact: true }).fill(nombre);
  await page.getByRole("button", { name: es.lista.guardar }).click();
  await expect(page).toHaveURL(/\/deseos$/);
  await expect(page.getByText(nombre)).toBeVisible();
  await page.getByRole("button", { name: es.lista.eliminar }).click();
  await page.getByRole("dialog").getByRole("button", { name: es.lista.eliminarConfirmar }).click();
  await expect(page.getByText(nombre)).toHaveCount(0);
});

test("e) Huecos muestra el análisis de familias", async ({ page }) => {
  await page.goto("/huecos");
  await expect(page.getByText(es.huecos.coberturaTitulo)).toBeVisible();
  await expect(page.getByText(/Tu colección cubre \d+ de \d+ familias/)).toBeVisible();
});

// B1: el paso de imagen propone fotos al cargar. No depende de la red: con una marca inventada el
// filtro de relevancia no deja pasar ninguna foto, y si OBF/Openverse no responden se muestra el
// error. En ambos casos el flujo sigue disponible (subir, URL, «Buscar foto»).
test("f) el paso de imagen busca fotos propuestas sin bloquear el alta", async ({ page }) => {
  await anadirManual(page, { marca: "Marca E2E", nombre: `Tres ${stamp}`, familia: "Florales" });
  await expect(page.getByRole("button", { name: es.imagenes.buscarFoto })).toBeVisible();
  await expect(
    page.getByText(es.imagenes.sinPropuestas).or(page.getByText(es.imagenes.errorBuscarFotos)),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("propuestas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: es.imagenes.elegirGaleria })).toBeVisible();
});
