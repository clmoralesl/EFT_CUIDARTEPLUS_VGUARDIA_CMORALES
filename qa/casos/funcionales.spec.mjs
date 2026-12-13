import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { iniciarSesion, llenarLogin, buscarPaciente, elegir, rutNuevo } from "../e2e/helpers.mjs";

const API = process.env.API_URL || "http://127.0.0.1:4445";
const { Pool } = createRequire(new URL("../../BACKEND/package.json", import.meta.url))("pg");
const db = new Pool({ connectionString: process.env.DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:15443/cuidarteplus" });
const RUT = "11111111-1";
const PDF = { mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% ficticio\n%%EOF\n") };
const pdf = (name) => ({ name, ...PDF });

async function token(request, u, p) {
  const r = await request.post(`${API}/autenticacion/login`, { data: { nombre_usuario: u, password: p } });
  return (await r.json()).token;
}
const auth = async (request) => ({ Authorization: `Bearer ${await token(request, "medico", "Clinica*C3ntr0")}` });

// Examen propio del caso, para no depender de otros casos
async function crearExamen(request, { paciente = 1, diagnosis = "Control de prueba", archivos = 0 } = {}) {
  const headers = await auth(request);
  const examen = await (await request.post(`${API}/examenes`, { headers, data: { tipo_examen_medico_id: 1, paciente_id: paciente, diagnosis } })).json();
  for (let i = 0; i < archivos; i++) {
    await request.post(`${API}/documentos`, { headers, multipart: { examen_medico_id: String(examen.id), paciente_id: String(paciente), documentos: pdf(`informe_${i + 1}.pdf`) } });
  }
  return examen;
}
async function ficha(page, rut = RUT) {
  await buscarPaciente(page, rut);
  await expect(page.getByRole("heading", { name: "Información del Paciente" })).toBeVisible();
}
const registrar = (page) => page.locator("form").getByRole("button", { name: "Registrar Paciente" });
async function formularioPaciente(page) {
  await page.getByRole("link", { name: "Ir a Pacientes" }).click();
  await page.getByRole("button", { name: "Registrar Paciente" }).click();
}
async function llenarPaciente(page, { rut, nombre = "Carlos", apellido = "Soto", email }) {
  await page.getByRole("textbox", { name: "RUT", exact: true }).fill(rut);
  await page.getByLabel("Primer Nombre").fill(nombre);
  await page.getByLabel("Apellido Paterno").fill(apellido);
  await page.getByLabel("Fecha de Nacimiento").fill("1980-04-12");
  await elegir(page, "Sexo", "Masculino");
  await page.getByLabel("Email").fill(email);
}
const subirDocumentos = async (page, archivos) => {
  await page.getByRole("button", { name: "Subir Documentos" }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles(archivos);
};
const ultimaAccion = async (patron) =>
  (await db.query("SELECT a.accion, u.nombre_usuario FROM auditoria a JOIN usuarios u ON u.id = a.usuario_id WHERE a.accion ILIKE $1 ORDER BY a.id DESC LIMIT 1", [patron])).rows[0];

test.afterEach(async ({ page }, info) => {
  const id = info.title.split(" ")[0];
  await page.waitForTimeout(700);
  await page.screenshot({ path: `qa/evidencias/casos/${id}.png` });
});
test.afterAll(() => db.end());

test("CP-01 login válido de paciente", async ({ page }) => {
  await iniciarSesion(page, "paciente");
  await expect(page.getByRole("link", { name: "Ir a Mis Resultados" })).toBeVisible();
});

test("CP-02 contraseña errónea", async ({ page }) => {
  await llenarLogin(page, "paciente", "ClaveErronea2026!");
  await expect(page.getByText("Credenciales inválidas").first()).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("CP-03 contraseñas con bcrypt", async ({ page }) => {
  const { rows } = await db.query("SELECT contrasena FROM usuarios WHERE nombre_usuario = 'paciente'");
  await page.setContent(`<pre>SELECT contrasena FROM usuarios WHERE nombre_usuario='paciente'\n${rows[0].contrasena}</pre>`);
  expect(rows[0].contrasena, "la base guarda la contraseña sin hash bcrypt").toMatch(/^\$2[aby]\$/);
});

test("CP-04 cerrar sesión", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await page.getByRole("link", { name: "Ir a Pacientes" }).click();
  await page.locator("header button").last().click();
  await page.getByText("Cerrar Sesión").click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/login$/);
});

test("CP-05 URL protegida sin sesión", async ({ page }) => {
  await page.goto("/pacientes");
  await expect(page).toHaveURL(/\/login$/);
});

test("CP-06 registrar paciente", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await formularioPaciente(page);
  await llenarPaciente(page, { rut: "22222222-2", email: "carlos.soto@prueba.test" });
  // La previsión de los datos del caso es opcional y no influye en el resultado
  await registrar(page).click();
  await expect(page.getByText("Paciente registrado exitosamente"), "con los campos obligatorios no registra").toBeVisible();
});

test("CP-07 dígito verificador del RUT", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await formularioPaciente(page);
  await llenarPaciente(page, { rut: "11111111-9", email: "dv@prueba.test" });
  await elegir(page, "Estado Civil", "Soltero");
  await elegir(page, "Grupo Sanguíneo", "O+");
  await registrar(page).click();
  await expect(page.getByText(/El RUT debe tener formato válido|dígito verificador/i), "acepta un dígito verificador erróneo").toBeVisible();
});

test("CP-08 ver el registro de un paciente", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await ficha(page);
  for (const dato of ["Juan Pérez Gómez", "paciente@cuidarteplus.com"]) await expect(page.getByText(dato).first()).toBeVisible();
  await page.getByRole("button", { name: "Editar Paciente" }).click();
  await expect(page.getByLabel("Primer Nombre")).toHaveValue("Juan");
});

test("CP-09 editar paciente", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await ficha(page);
  await page.getByRole("button", { name: "Editar Paciente" }).click();
  await page.getByLabel("Dirección").fill("Av. Providencia 9999");
  await page.getByLabel("Teléfono").first().fill("+56912345678");
  await page.getByRole("button", { name: "Actualizar Paciente" }).click();
  await expect(page.getByText("Paciente actualizado exitosamente")).toBeVisible();
  await expect(page.getByText("+56912345678")).toBeVisible();
});

test("CP-10 RUT duplicado", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await formularioPaciente(page);
  await llenarPaciente(page, { rut: RUT, email: "otro.correo@prueba.test" });
  await elegir(page, "Estado Civil", "Soltero");
  await elegir(page, "Grupo Sanguíneo", "O+");
  await registrar(page).click();
  await expect(page.getByText(/Error al crear paciente|ya existe/).first()).toBeVisible();
});

test("CP-11 registrar examen desde la ficha", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await ficha(page);
  await page.getByRole("tab", { name: "Nuevo Examen" }).click();
  await page.getByLabel("Tipo de Examen").fill("Hemo");
  await page.getByRole("option", { name: "Hemograma completo", exact: true }).click();
  await page.getByLabel("Diagnóstico").fill("Control de rutina");
  await page.getByLabel("Observaciones").fill("Parámetros normales");
  await page.getByRole("button", { name: "Crear Examen" }).click();
  await expect(page.getByText("Examen creado exitosamente")).toBeVisible();
  await expect(page.getByText("Control de rutina").first()).toBeVisible();
});

test("CP-12 el paciente consulta sus exámenes", async ({ page, request }) => {
  await crearExamen(request, { diagnosis: "Primer control CP12" });
  await crearExamen(request, { diagnosis: "Segundo control CP12" });
  await iniciarSesion(page, "paciente");
  await page.getByRole("link", { name: "Ir a Mis Resultados" }).click();
  await page.getByRole("button", { name: /Hemograma completo/ }).first().click();
  await expect(page.getByText(/CP12/).first()).toBeVisible();
  await page.getByRole("button", { name: /Hemograma completo/ }).nth(1).click();
  await expect(page.getByText(/CP12/).nth(1)).toBeVisible();
});

test("CP-13 editar un examen", async ({ page, request }) => {
  const examen = await crearExamen(request, { diagnosis: "Antes de editar CP13" });
  await iniciarSesion(page, "medico");
  await ficha(page);
  await page.getByRole("row").filter({ hasText: "Antes de editar CP13" }).getByRole("button", { name: "Editar examen" }).click();
  await page.getByLabel("Diagnóstico").fill("Editado CP13");
  await page.getByRole("button", { name: "Actualizar Examen" }).click();
  await expect(page.getByText("Examen actualizado exitosamente")).toBeVisible();
  await page.goto(`/examenes/${examen.id}`);
  await expect(page.getByText("Editado CP13")).toBeVisible();
});

test("CP-14 tipo de examen obligatorio", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await ficha(page);
  await page.getByRole("tab", { name: "Nuevo Examen" }).click();
  await page.getByLabel("Diagnóstico").fill("Sin tipo");
  let enviado = false;
  page.on("request", (r) => (enviado ||= r.method() === "POST" && r.url().endsWith("/examenes")));
  await page.getByRole("button", { name: "Crear Examen" }).click();
  await page.waitForTimeout(1500);
  expect(enviado).toBe(false);
});

test("CP-15 el médico elimina un examen", async ({ page, request }) => {
  await crearExamen(request, { diagnosis: "Para eliminar CP15" });
  await iniciarSesion(page, "medico");
  await ficha(page);
  const fila = page.getByRole("row").filter({ hasText: "Para eliminar CP15" });
  await expect(fila.getByRole("button", { name: "Eliminar examen" }), "el médico no tiene la opción de eliminar; solo el administrador (RF-3.3)").toBeVisible();
  await fila.getByRole("button", { name: "Eliminar examen" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(fila).toHaveCount(0);
});

test("CP-16 el paciente ve solo sus exámenes", async ({ page, request }) => {
  const otro = await db.query("INSERT INTO pacientes (rut, primer_nombre, apellido_paterno, fecha_nacimiento, sexo, email) VALUES ($1,'Otro','Ficticio','1990-01-01','F',$2) RETURNING id", [rutNuevo(), `cp16.${Date.now()}@prueba.test`]);
  await crearExamen(request, { paciente: Number(otro.rows[0].id), diagnosis: "AJENO CP16" });
  await iniciarSesion(page, "paciente");
  await page.getByRole("link", { name: "Ir a Mis Resultados" }).click();
  await page.getByRole("button", { name: /Hemograma completo/ }).first().click();
  await expect(page.getByText("AJENO CP16")).toHaveCount(0);
});

test("CP-17 el paciente no abre exámenes ajenos", async ({ page, request }) => {
  const { rows } = await db.query("SELECT id FROM pacientes WHERE id <> 1 ORDER BY id LIMIT 1");
  const ajeno = await crearExamen(request, { paciente: Number(rows[0].id), diagnosis: "AJENO CP17" });
  await iniciarSesion(page, "paciente");
  await page.getByRole("link", { name: "Ir a Mis Resultados" }).click();
  await page.goto(`/examenes/${ajeno.id}`);
  await page.waitForTimeout(2000);
  await expect(page.getByText("AJENO CP17")).toHaveCount(0);
  await expect(page.getByText(/Acceso denegado|No autorizado/i), "no expone datos, pero tampoco informa que el acceso está denegado").toBeVisible();
});

test("CP-18 subir un PDF", async ({ page, request }) => {
  const examen = await crearExamen(request);
  await iniciarSesion(page, "medico");
  await page.goto(`/examenes/${examen.id}`);
  await subirDocumentos(page, pdf("informe_hemograma.pdf"));
  await expect(page.getByText("Documentos subidos exitosamente")).toBeVisible();
  await expect(page.getByRole("button", { name: "informe_hemograma.pdf", exact: true })).toBeVisible();
});

test("CP-19 el paciente descarga su documento", async ({ page, request }) => {
  await crearExamen(request, { diagnosis: "Descarga CP19", archivos: 1 });
  await iniciarSesion(page, "paciente");
  await page.getByRole("link", { name: "Ir a Mis Resultados" }).click();
  // Los exámenes más nuevos van primero
  await page.getByRole("button", { name: /Hemograma completo/ }).first().click();
  const descarga = page.waitForEvent("download", { timeout: 10_000 });
  await page.getByRole("button", { name: "informe_1.pdf" }).first().click();
  const { readFileSync } = await import("node:fs");
  expect(readFileSync(await (await descarga).path()).equals(PDF.buffer), "el archivo descargado no es el subido").toBe(true);
});

test("CP-20 rechazo de archivos no permitidos", async ({ page, request }) => {
  const examen = await crearExamen(request);
  await iniciarSesion(page, "medico");
  await page.goto(`/examenes/${examen.id}`);
  const archivos = ["archivo_malicioso.exe", "radiografia.jpg", "ecografia.png"];
  await subirDocumentos(page, archivos.map((name) => ({ name, mimeType: name.endsWith("exe") ? "application/octet-stream" : `image/${name.split(".")[1]}`, buffer: Buffer.from("x") })));
  await page.waitForTimeout(1500);
  const r = await request.post(`${API}/documentos`, { headers: await auth(request), multipart: { examen_medico_id: String(examen.id), paciente_id: "1", documentos: { name: "archivo_malicioso.exe", mimeType: "application/octet-stream", buffer: Buffer.from("MZ") } } });
  expect(r.ok()).toBe(false);
  const { rows } = await db.query("SELECT count(*)::int AS n FROM documentos_examen WHERE examen_medico_id = $1", [examen.id]);
  expect(rows[0].n).toBe(0);
});

test("CP-21 auditoría al editar un usuario", async ({ page }) => {
  const nombre = `cp21_${Date.now()}`;
  const u = await db.query("INSERT INTO usuarios (nombre_usuario, contrasena, correo) VALUES ($1, 'Ficticia.Clave_2026', $2) RETURNING id", [nombre, `${nombre}@prueba.test`]);
  await db.query("INSERT INTO usuario_roles (usuario_id, rol_id) SELECT $1, id FROM roles WHERE nombre = 'medico'", [u.rows[0].id]);
  await iniciarSesion(page, "admin");
  await page.goto(`/usuarios/${u.rows[0].id}/editar`);
  await expect(page.getByLabel("Nombre de usuario")).toHaveValue(nombre);
  await elegir(page, "Rol", "admin");
  await page.getByRole("button", { name: "Actualizar Información" }).click();
  await expect(page.getByText("Información del usuario actualizada")).toBeVisible();
  await page.goto("/auditoria");
  const fila = await ultimaAccion("%USUARIO%ACTUALIZ%");
  expect(fila?.nombre_usuario).toBe("admin");
  await expect(page.getByText(fila.accion).first()).toBeVisible();
});

test("CP-22 auditoría al crear un examen", async ({ page }) => {
  const antes = (await db.query("SELECT coalesce(max(id),0) AS n FROM auditoria")).rows[0].n;
  await iniciarSesion(page, "medico");
  await ficha(page);
  await page.getByRole("tab", { name: "Nuevo Examen" }).click();
  await page.getByLabel("Tipo de Examen").fill("Hemo");
  await page.getByRole("option", { name: "Hemograma completo", exact: true }).click();
  await page.getByRole("button", { name: "Crear Examen" }).click();
  await expect(page.getByText("Examen creado exitosamente")).toBeVisible();
  const { rows } = await db.query("SELECT accion FROM auditoria WHERE id > $1 AND accion ILIKE '%EXAMEN%CREAR%'", [antes]);
  expect(rows.length).toBeGreaterThan(0);
  await page.evaluate(() => localStorage.clear());
  await iniciarSesion(page, "admin");
  await page.goto("/auditoria");
  await expect(page.getByText(rows[0].accion).first()).toBeVisible();
});

test("CP-23 historial de auditoría", async ({ page }) => {
  await iniciarSesion(page, "admin");
  await page.getByRole("link", { name: "Ir a Auditoría" }).click();
  for (const columna of ["ID", "Acción", "Usuario", "Fecha y Hora"]) await expect(page.getByRole("columnheader", { name: columna })).toBeVisible();
  const primera = page.getByRole("row").nth(1);
  const texto = await primera.innerText();
  await page.getByRole("button", { name: /siguiente/i }).click();
  await expect(primera).not.toHaveText(texto);
});

test("CP-24 búsqueda y filtros en auditoría", async ({ page }) => {
  await iniciarSesion(page, "admin");
  await page.getByRole("link", { name: "Ir a Auditoría" }).click();
  await expect(page.getByRole("columnheader", { name: "Acción" })).toBeVisible();
  await expect(page.getByRole("textbox").or(page.getByRole("searchbox")), "la vista no tiene búsqueda ni filtros (RF-5.3)").not.toHaveCount(0, { timeout: 3000 });
});

test("CP-25 acceso restringido e inmutabilidad", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await expect(page.getByRole("link", { name: "Ir a Auditoría" })).toHaveCount(0);
  await page.goto("/auditoria");
  await expect(page.getByText("No autorizado (solo administrador).")).toBeVisible();
  await page.evaluate(() => localStorage.clear());
  await iniciarSesion(page, "admin");
  await page.goto("/auditoria");
  await expect(page.getByRole("columnheader", { name: "Acción" })).toBeVisible();
  await expect(page.getByRole("button", { name: /editar|eliminar/i })).toHaveCount(0);
});

test("CP-53 búsqueda por RUT registrado", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await ficha(page);
  await expect(page.getByText("Juan Pérez Gómez").first()).toBeVisible();
});

test("CP-54 RUT no registrado permite registrar", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await buscarPaciente(page, rutNuevo());
  await expect(page.getByText("no se encuentra registrado en el sistema")).toBeVisible();
  await page.getByRole("button", { name: "Registrar Nuevo Paciente" }).click();
  await expect(page.getByLabel("Primer Nombre")).toBeVisible();
});

test("CP-55 búsqueda sin RUT", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await page.getByRole("link", { name: "Ir a Pacientes" }).click();
  await expect(page.getByRole("button", { name: "Buscar", exact: true })).toBeDisabled();
});

test("CP-56 el paciente no accede al buscador", async ({ page }) => {
  await iniciarSesion(page, "paciente");
  await page.goto("/pacientes");
  await expect(page.getByText(/No autorizado/), "la ruta /pacientes abre para el rol paciente").toBeVisible();
});

test("CP-57 carga múltiple de PDF", async ({ page, request }) => {
  const examen = await crearExamen(request);
  await iniciarSesion(page, "medico");
  await page.goto(`/examenes/${examen.id}`);
  await subirDocumentos(page, ["uno.pdf", "dos.pdf", "tres.pdf"].map(pdf));
  await expect(page.getByText("Documentos subidos exitosamente")).toBeVisible();
  for (const n of ["uno.pdf", "dos.pdf", "tres.pdf"]) await expect(page.getByRole("button", { name: n, exact: true })).toBeVisible();
  expect((await ultimaAccion("%DOCUMENTOS_CREAR%"))?.accion).toMatch(/3 documento/);
});

test("CP-58 más de 10 archivos", async ({ page, request }) => {
  const examen = await crearExamen(request);
  await iniciarSesion(page, "medico");
  await page.goto(`/examenes/${examen.id}`);
  await subirDocumentos(page, Array.from({ length: 11 }, (_, i) => pdf(`d${i}.pdf`)));
  await page.waitForTimeout(2500);
  const { rows } = await db.query("SELECT count(*)::int AS n FROM documentos_examen WHERE examen_medico_id = $1", [examen.id]);
  expect(rows[0].n).toBe(0);
  await expect(page.getByText(/máximo (de )?10 archivos/i), "no guarda nada, pero el mensaje no indica el máximo de 10").toBeVisible();
});

test("CP-59 indicador de documentos", async ({ page, request }) => {
  await crearExamen(request, { diagnosis: "Con tres CP59", archivos: 3 });
  await crearExamen(request, { diagnosis: "Sin ninguno CP59" });
  await iniciarSesion(page, "medico");
  await ficha(page);
  await expect(page.getByRole("row").filter({ hasText: "Con tres CP59" })).toContainText("3 documentos");
  await expect(page.getByRole("row").filter({ hasText: "Sin ninguno CP59" })).toContainText("Sin documentos");
});

test("CP-60 buscar en el selector de tipo de examen", async ({ page }) => {
  await iniciarSesion(page, "medico");
  await ficha(page);
  await page.getByRole("tab", { name: "Nuevo Examen" }).click();
  const tipo = page.getByLabel("Tipo de Examen");
  await tipo.fill("Eco");
  for (const t of await page.getByRole("option").allInnerTexts()) expect(t.toLowerCase()).toContain("eco");
  await page.getByRole("option", { name: "Ecografía abdominal" }).click();
  await expect(tipo).toHaveValue("Ecografía abdominal");
  await tipo.fill("xyz");
  await expect(page.getByText("No se encontraron tipos de examen")).toBeVisible();
});

test("CP-61 política de contraseñas al registrarse", async ({ page }) => {
  const nombre = `cp61_${Date.now()}`;
  await page.goto("/registro");
  await page.locator("#nombre_usuario").fill(nombre);
  await page.locator("#correo").fill(`${nombre}@prueba.test`);
  if (await page.locator("#rut").count()) await page.locator("#rut").fill(rutNuevo());
  await page.locator("#password").fill("Clave1!");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.waitForTimeout(2000);
  const { rows } = await db.query("SELECT 1 FROM usuarios WHERE nombre_usuario = $1", [nombre]);
  expect(rows.length, "registra una contraseña de 7 caracteres").toBe(0);
});
