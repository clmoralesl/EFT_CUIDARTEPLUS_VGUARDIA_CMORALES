import { expect } from "@playwright/test";

// Cuentas del dump de prueba; se pueden reemplazar con E2E_<ROL>_USER y E2E_<ROL>_PASSWORD.
const POR_DEFECTO = { admin: "S1st3m@_S3gur0", medico: "Clinica*C3ntr0", paciente: "Salud.Vital_26" };

export function credencial(rol) {
  const prefijo = `E2E_${rol.toUpperCase()}`;
  return {
    usuario: process.env[`${prefijo}_USER`] || rol,
    password: process.env[`${prefijo}_PASSWORD`] || POR_DEFECTO[rol],
  };
}

export const RUT_DEL_PACIENTE = "11111111-1"; // Juan Pérez, vinculado al usuario "paciente"

export async function llenarLogin(page, usuario, password) {
  await page.goto("/login");
  await page.getByLabel("Nombre de usuario").fill(usuario);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

export async function iniciarSesion(page, rol) {
  const { usuario, password } = credencial(rol);
  await llenarLogin(page, usuario, password);
  await expect(page).toHaveURL(/\/home$/);
}

export async function buscarPaciente(page, rut) {
  await page.getByRole("link", { name: "Ir a Pacientes" }).click();
  await page.getByLabel("Buscar por RUT").fill(rut);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
}

// Los Select de MUI del frontend no asocian su etiqueta: se llega desde el texto de la etiqueta.
export async function elegir(page, etiqueta, opcion) {
  await page.getByText(etiqueta, { exact: true }).first().locator("..").getByRole("combobox").click();
  await page.getByRole("option", { name: opcion, exact: true }).click();
}

export function rutNuevo() {
  const cuerpo = 30_000_000 + Math.floor(Math.random() * 9_000_000);
  let suma = 0;
  let mult = 2;
  for (const d of String(cuerpo).split("").reverse()) {
    suma += Number(d) * mult;
    mult = mult === 7 ? 2 : mult + 1;
  }
  const r = 11 - (suma % 11);
  return `${cuerpo}-${r === 11 ? "0" : r === 10 ? "K" : r}`;
}
