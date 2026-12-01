import { expect, test } from "@playwright/test";

// Pruebas de la pantalla de acceso sin sesión. No se envía ningún formulario:
// no se llama a Supabase ni se mandan correos.

test("la pantalla de login muestra título, campo de correo y botón", async ({ page }) => {
  await page.goto("/login");

  await expect(page.getByRole("heading", { level: 1, name: "Esentzia" })).toBeVisible();
  await expect(page.getByLabel("Correo electrónico")).toBeVisible();
  await expect(page.getByRole("button", { name: "Enviarme el enlace" })).toBeVisible();
});

test("visitar /coleccion sin sesión redirige a /login con next", async ({ page }) => {
  await page.goto("/coleccion");

  await expect(page).toHaveURL(/\/login\?next=%2Fcoleccion$/);
});

test("un enlace no válido en /login?error=link_invalid muestra un error", async ({ page }) => {
  await page.goto("/login?error=link_invalid");

  await expect(page.getByRole("alert").filter({ hasText: "caducado" })).toHaveText(
    "El enlace ha caducado o ya se usó. Pide uno nuevo.",
  );
});
