import { test, expect } from "@playwright/test";
import { iniciarSesion, llenarLogin } from "./helpers.mjs";

test("E2E-01 CP-01 login válido lleva al inicio", async ({ page }) => {
  await iniciarSesion(page, "paciente");
  await expect(page.getByRole("link", { name: "Ir a Mis Resultados" })).toBeVisible();
});

test("E2E-02 CP-02 una contraseña incorrecta muestra error y no entra", async ({ page }) => {
  await llenarLogin(page, "admin", "ContrasenaIncorrecta123");
  // La app muestra el aviso dos veces (interceptor y pantalla de login)
  await expect(page.getByText("Credenciales inválidas").first()).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("E2E-03 CP-05 una ruta protegida sin sesión redirige al login", async ({ page }) => {
  await page.goto("/pacientes");
  await expect(page).toHaveURL(/\/login$/);
});

test("CP-04 al cerrar sesión no se vuelve a las pantallas protegidas", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await page.getByRole("button", { name: "Menú de usuario" }).click();
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/pacientes");
  await expect(page).toHaveURL(/\/login$/);
});
