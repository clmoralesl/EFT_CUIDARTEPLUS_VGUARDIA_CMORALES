import { test, expect } from "@playwright/test";
import { iniciarSesion, buscarPaciente, RUT_DEL_PACIENTE } from "./helpers.mjs";

const pdf = (name) => ({ name, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") });

async function abrirNuevoExamen(page) {
  await iniciarSesion(page, "medico");
  await buscarPaciente(page, RUT_DEL_PACIENTE);
  await page.getByRole("tab", { name: "Nuevo Examen" }).click();
}

test("CP-60 el selector de tipo de examen filtra al escribir", async ({ page }) => {
  await abrirNuevoExamen(page);
  const tipo = page.getByRole("combobox", { name: "Tipo de Examen" });
  await tipo.click();
  const total = await page.getByRole("option").count();
  await tipo.fill("sangre");
  await expect.poll(() => page.getByRole("option").count()).toBeLessThan(total);
});

test("CP-11 CP-57 CP-59 CP-16 CP-19 examen con varios PDF desde la ficha, visible para el paciente", async ({ page, browser }) => {
  const marca = `E2E-${Date.now()}`;
  const archivos = [pdf(`${marca}-a.pdf`), pdf(`${marca}-b.pdf`)];
  await abrirNuevoExamen(page);

  await page.getByRole("combobox", { name: "Tipo de Examen" }).click();
  const opcion = page.getByRole("option").first();
  const tipoExamen = (await opcion.innerText()).trim();
  await opcion.click();
  await page.getByLabel("Diagnóstico").fill(marca);
  await page.locator('input[type="file"]').setInputFiles(archivos);
  await expect(page.getByText("Archivos listos para subir (2)")).toBeVisible();
  await page.getByRole("button", { name: "Crear Examen" }).click();
  await expect(page.getByText("Documentos subidos exitosamente")).toBeVisible();

  // Columna Documentos en el listado de la ficha
  const fila = page.getByRole("row").filter({ hasText: marca });
  await expect(fila.getByText("2 documentos")).toBeVisible();

  // El paciente lo ve y descarga en Mis Resultados (sesión independiente)
  const contexto = await browser.newContext();
  const paciente = await contexto.newPage();
  await iniciarSesion(paciente, "paciente");
  await paciente.getByRole("link", { name: "Ir a Mis Resultados" }).click();
  await paciente.getByRole("button", { name: tipoExamen }).first().click();
  await expect(paciente.getByText(marca, { exact: true })).toBeVisible();
  const descarga = paciente.waitForEvent("download");
  await paciente.getByRole("button", { name: archivos[0].name }).click();
  expect((await descarga).suggestedFilename()).toMatch(/\.pdf$/);
  await test.info().attach("mis-resultados", { body: await paciente.screenshot(), contentType: "image/png" });
  await contexto.close();
});
