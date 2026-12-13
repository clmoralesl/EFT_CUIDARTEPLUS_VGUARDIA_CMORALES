import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { api, bearer, pool, tokens, unico, idPacientePropio, limpieza } from "./helpers.mjs";

const PDF = Buffer.from("%PDF-1.4\n%%EOF\n");
const limpia = limpieza();
let t;
let ajeno; // examen de otro paciente
let propio; // examen del paciente de prueba
beforeAll(async () => {
  t = await tokens();
  const otro = await limpia.paciente(t.medico);
  ajeno = await limpia.examen(t.medico, otro.id);
  propio = await limpia.examen(t.medico, await idPacientePropio());
});
afterAll(async () => {
  await pool.query("DELETE FROM examen_medico WHERE id = $1", [propio.id]);
  await limpia.fin();
});

function subir(examen, archivos, quien = t.medico, pacienteId = examen.paciente_id) {
  let req = api()
    .post("/documentos")
    .set(bearer(quien))
    .field("examen_medico_id", String(examen.id))
    .field("paciente_id", String(pacienteId));
  for (const a of archivos) {
    req = req.attach("documentos", a.contenido || PDF, { filename: a.nombre, contentType: a.tipo || "application/pdf" });
  }
  return req;
}
const pdfs = (n) => Array.from({ length: n }, (_, i) => ({ nombre: `doc${i}.pdf` }));
const cuantos = async () =>
  Number((await pool.query("SELECT count(*) FROM documentos_examen WHERE examen_medico_id = $1", [ajeno.id])).rows[0].count);

describe("Carga de documentos (RF-4.3 / RF-4.4)", () => {
  it.each([1, 10])("CP-57 el médico sube %i PDF (201)", async (n) => {
    const res = await subir(ajeno, pdfs(n));
    expect(res.status).toBe(201);
    expect(res.body.documentos).toHaveLength(n);
  });

  it.each([
    ["CP-58 11 archivos", pdfs(11)],
    ["CP-20 un archivo que no es PDF", [{ nombre: "foto.png", tipo: "image/png" }]],
    ["CP-58 un archivo de más de 10 MB", [{ nombre: "grande.pdf", contenido: Buffer.alloc(10 * 1024 * 1024 + 1) }]],
  ])("%s se rechaza y no se guarda nada", async (_caso, archivos) => {
    const antes = await cuantos();
    const res = await subir(ajeno, archivos);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(await cuantos()).toBe(antes);
  });

  it.fails("CP-58 el rechazo de 11 archivos es controlado (4xx) [defecto conocido: MulterError responde 500]", async () => {
    const res = await subir(ajeno, pdfs(11));
    expect(res.status).toBeLessThan(500);
  });

  it("CP-17 un paciente no puede subir documentos (403)", async () => {
    expect((await subir(ajeno, pdfs(1), t.paciente)).status).toBe(403);
  });

  it.fails("CP-20 un archivo falso declarado como PDF se rechaza [defecto conocido: solo se valida el mimetype]", async () => {
    const res = await subir(ajeno, [{ nombre: "falso.pdf", contenido: Buffer.from("MZ esto no es un PDF") }]);
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it.fails("CP-18 el documento debe pertenecer al paciente del examen [defecto conocido: no se valida]", async () => {
    const res = await subir(ajeno, pdfs(1), t.medico, await idPacientePropio());
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it("CP-22 la subida queda registrada en la auditoría", async () => {
    await subir(ajeno, pdfs(1));
    const { rows } = await pool.query("SELECT 1 FROM auditoria WHERE accion LIKE $1", [`DOCUMENTOS_CREAR:%examen ID ${ajeno.id}`]);
    expect(rows.length).toBeGreaterThan(0);
  });
});

describe("Descarga y eliminación (RF-4.2 / NFR-SEG-4)", () => {
  let docAjeno;
  let docPropio;
  beforeAll(async () => {
    docAjeno = (await subir(ajeno, pdfs(1))).body.documentos[0];
    docPropio = (await subir(propio, pdfs(1))).body.documentos[0];
  });

  it("CP-19 el paciente descarga su documento", async () => {
    const res = await api().get(`/documentos/${docPropio.id}`).set(bearer(t.paciente));
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/application\/pdf/);
  });

  it("CP-17 el paciente no obtiene ni lista documentos de otro (403)", async () => {
    expect((await api().get(`/documentos/${docAjeno.id}`).set(bearer(t.paciente))).status).toBe(403);
    expect((await api().get(`/documentos/examen/${ajeno.id}`).set(bearer(t.paciente))).status).toBe(403);
  });

  it("CP-05 sin token no se descarga (401)", async () => {
    expect((await api().get(`/documentos/${docAjeno.id}`)).status).toBe(401);
  });

  it("CP-15 un paciente no elimina documentos y el administrador sí", async () => {
    const doc = (await subir(ajeno, pdfs(1))).body.documentos[0];
    expect((await api().delete(`/documentos/${doc.id}`).set(bearer(t.paciente))).status).toBe(403);
    expect((await api().delete(`/documentos/${doc.id}`).set(bearer(t.admin))).status).toBe(200);
  });

  it.fails("CP-22 la descarga queda auditada [defecto conocido H-03]", async () => {
    await api().get(`/documentos/${docAjeno.id}`).set(bearer(t.medico));
    const { rows } = await pool.query("SELECT 1 FROM auditoria WHERE accion LIKE 'DOCUMENTOS_DESCARGA%'");
    expect(rows.length).toBeGreaterThan(0);
  });

  it.fails("CP-28 un nombre con comillas no rompe Content-Disposition [defecto conocido: sin sanitizar]", async () => {
    // Cuerpo armado a mano: las librerías codifican las comillas antes de enviarlas
    const limite = `qa${unico()}`;
    const campo = (nombre, valor) => `--${limite}\r\nContent-Disposition: form-data; name="${nombre}"\r\n\r\n${valor}\r\n`;
    const cuerpo = Buffer.concat([
      Buffer.from(
        campo("examen_medico_id", ajeno.id) +
          campo("paciente_id", ajeno.paciente_id) +
          `--${limite}\r\nContent-Disposition: form-data; name="documentos"; filename="a\\"; x=\\"b.pdf"\r\nContent-Type: application/pdf\r\n\r\n`
      ),
      PDF,
      Buffer.from(`\r\n--${limite}--\r\n`),
    ]);
    const subida = await api()
      .post("/documentos")
      .set(bearer(t.medico))
      .set("Content-Type", `multipart/form-data; boundary=${limite}`)
      .send(cuerpo);
    const res = await api().get(`/documentos/${subida.body.documentos[0].id}`).set(bearer(t.medico));
    expect(res.headers["content-disposition"]).toMatch(/^attachment; filename="[^"]*"$/);
  });
});

describe("Carpeta estática /files/documentos", () => {
  const carpeta = fileURLToPath(new URL("../../BACKEND/uploads/documentos/", import.meta.url));
  const nombre = `qa-sonda-${unico()}.txt`;
  beforeAll(() => {
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(carpeta + nombre, "sonda");
  });
  afterAll(() => rmSync(carpeta + nombre, { force: true }));

  it.fails("CP-05 /files/documentos no se sirve sin token [defecto conocido: carpeta pública]", async () => {
    expect((await api().get(`/files/documentos/${nombre}`)).status).not.toBe(200);
  });
});
