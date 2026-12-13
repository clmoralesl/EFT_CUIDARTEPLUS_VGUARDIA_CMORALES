import { test, expect } from "@playwright/test";
import { iniciarSesion } from "./helpers.mjs";

const enlace = (page, nombre) => page.getByRole("link", { name: `Ir a ${nombre}` });

test("E2E-04 CP-17 el paciente no ve el buscador ni las opciones de administración", async ({ page }) => {
  await iniciarSesion(page, "paciente");
  await expect(enlace(page, "Mis Resultados")).toBeVisible();
  for (const nombre of ["Pacientes", "Usuarios", "Auditoría"]) {
    await expect(enlace(page, nombre)).toHaveCount(0);
  }
});

test("E2E-05 CP-25 el paciente no abre Usuarios ni Auditoría por URL", async ({ page }) => {
  await iniciarSesion(page, "paciente");
  for (const ruta of ["/usuarios", "/auditoria"]) {
    await page.goto(ruta);
    await expect(page.getByText("No autorizado (solo administrador).")).toBeVisible();
  }
});

test("E2E-06 CP-23 el administrador ve Usuarios y Auditoría", async ({ page }) => {
  await iniciarSesion(page, "admin");
  await expect(enlace(page, "Usuarios")).toBeVisible();
  await expect(enlace(page, "Auditoría")).toBeVisible();
});

test("CP-56 el paciente no abre el buscador de pacientes por URL", async ({ page }) => {
  test.fail(true, "Defecto conocido: la ruta /pacientes no tiene control de rol en el frontend");
  await iniciarSesion(page, "paciente");
  await page.goto("/pacientes");
  await expect(page.getByText(/No autorizado/)).toBeVisible();
});

test("CP-40 a los exámenes solo se llega desde un paciente", async ({ page }) => {
  test.fail(true, "Defecto conocido: el menú Exámenes Médicos permite saltarse al paciente");
  await iniciarSesion(page, "medico");
  await expect(enlace(page, "Pacientes")).toBeVisible();
  await expect(enlace(page, "Exámenes Médicos")).toHaveCount(0);
});
