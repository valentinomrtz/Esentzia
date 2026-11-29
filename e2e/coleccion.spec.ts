import { expect, test } from "@playwright/test";

// Rutas protegidas sin sesión: deben redirigir a /login conservando la ruta en `next`.
// No se envía ningún formulario ni se llama a Supabase.

test("visitar /coleccion/nuevo sin sesión redirige a /login con next", async ({ page }) => {
  await page.goto("/coleccion/nuevo");

  await expect(page).toHaveURL(/\/login\?next=%2Fcoleccion%2Fnuevo$/);
});

test("visitar /creditos sin sesión redirige a /login con next", async ({ page }) => {
  await page.goto("/creditos");

  await expect(page).toHaveURL(/\/login\?next=%2Fcreditos$/);
});
