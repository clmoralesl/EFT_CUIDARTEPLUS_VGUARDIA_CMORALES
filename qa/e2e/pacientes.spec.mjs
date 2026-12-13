import { test, expect } from "@playwright/test";
import { iniciarSesion, buscarPaciente, elegir, rutNuevo, RUT_DEL_PACIENTE } from "./helpers.mjs";

test.beforeEach(async ({ page }) => {
  await iniciarSesion(page, "medico");
});

async function llenarObligatorios(page, rut) {
  await page.getByLabel("Primer Nombre").fill("Prueba");
  await page.getByLabel("Apellido Paterno").fill("Automatizada");
  await page.getByLabel("Fecha de Nacimiento").fill("1990-05-20");
  await elegir(page, "Sexo", "Femenino");
  await page.getByLabel("Email").fill(`e2e.${rut.replace("-", "")}@example.com`);
}
const registrar = (page) => page.locator("form").getByRole("button", { name: "Registrar Paciente" });

test("CP-53 CP-08 la búsqueda por RUT muestra la ficha del paciente", async ({ page }) => {
  await buscarPaciente(page, RUT_DEL_PACIENTE);
  await expect(page.getByRole("heading", { name: "Información del Paciente" })).toBeVisible();
  await expect(page.getByText(RUT_DEL_PACIENTE).first()).toBeVisible();
  await expect(page.getByRole("tab", { name: "Listar Exámenes" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Nuevo Examen" })).toBeVisible();
});

test("CP-55 sin RUT no se puede buscar", async ({ page }) => {
  await page.getByRole("link", { name: "Ir a Pacientes" }).click();
  await expect(page.getByRole("button", { name: "Buscar", exact: true })).toBeDisabled();
});

test("CP-54 CP-06 CP-09 un RUT inexistente permite registrar al paciente y editarlo", async ({ page }) => {
  const rut = rutNuevo();
  await buscarPaciente(page, rut);
  await expect(page.getByText("no se encuentra registrado en el sistema")).toBeVisible();
  await page.getByRole("button", { name: "Registrar Nuevo Paciente" }).click();

  await llenarObligatorios(page, rut);
  // Sin estos dos campos "opcionales" la API rechaza el registro (ver CP-06 más abajo)
  await elegir(page, "Estado Civil", "Soltero");
  await elegir(page, "Grupo Sanguíneo", "O+");
  await registrar(page).click();
  await expect(page.getByText("Paciente registrado exitosamente")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Información del Paciente" })).toBeVisible();

  await page.getByRole("button", { name: "Editar Paciente" }).click();
  await page.getByLabel("Teléfono").first().fill("+56911112222");
  await page.getByRole("button", { name: "Actualizar Paciente" }).click();
  await expect(page.getByText("Paciente actualizado exitosamente")).toBeVisible();
  await expect(page.getByText("+56911112222")).toBeVisible();
});

test("CP-06 registrar solo con los campos obligatorios", async ({ page }) => {
  test.fail(true, "Defecto conocido: la API rechaza estado civil y grupo sanguíneo vacíos");
  const rut = rutNuevo();
  await buscarPaciente(page, rut);
  await page.getByRole("button", { name: "Registrar Nuevo Paciente" }).click();
  await llenarObligatorios(page, rut);
  await registrar(page).click();
  await expect(page.getByText("Paciente registrado exitosamente")).toBeVisible();
});

test("CP-07 un RUT con formato inválido se rechaza en el formulario", async ({ page }) => {
  await page.getByRole("link", { name: "Ir a Pacientes" }).click();
  await page.getByRole("button", { name: "Registrar Paciente" }).click();
  const rut = page.getByRole("textbox", { name: "RUT", exact: true });
  await rut.fill("abc");
  await rut.blur();
  await expect(page.getByText(/El RUT (debe tener formato válido|es requerido)/)).toBeVisible();
});
