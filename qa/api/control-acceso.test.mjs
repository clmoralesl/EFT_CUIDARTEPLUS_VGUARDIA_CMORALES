import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { api, bearer, pool, tokens, unico, pacienteNuevo, limpieza } from "./helpers.mjs";

const limpia = limpieza();
const roles = [];
let t;
let rolAdmin;
beforeAll(async () => {
  t = await tokens();
  rolAdmin = Number((await pool.query("SELECT id FROM roles WHERE nombre = 'admin'")).rows[0].id);
});
afterAll(async () => {
  await pool.query("DELETE FROM roles WHERE nombre = ANY($1)", [roles]);
  await limpia.fin();
});

const usuarioNuevo = () => {
  const nombre_usuario = `qa_${unico()}`;
  limpia.usuarios.push(nombre_usuario);
  return { nombre_usuario, contrasena_hash: "Clave.Segura_2026", correo: `${nombre_usuario}@prueba.test` };
};

describe("Acceso sin token (CP-05)", () => {
  it.each([
    ["get", "/pacientes"],
    ["get", "/pacientes/1"],
    ["get", "/examenes"],
    ["get", "/examenes/1"],
    ["get", "/examenes/paciente/1"],
    ["get", "/documentos/1"],
    ["get", "/documentos/examen/1"],
    ["get", "/usuarios"],
    ["get", "/auditoria"],
    ["post", "/pacientes"],
  ])("CP-05 %s %s responde 401", async (metodo, ruta) => {
    const peticion = api()[metodo](ruta);
    // La API valida el cuerpo antes que el token: se envía uno válido
    const res = metodo === "post" ? await peticion.send(pacienteNuevo()) : await peticion;
    expect(res.status).toBe(401);
  });
});

describe("Roles en usuarios, roles y auditoría (NFR-SEG-4)", () => {
  it.each(["paciente", "medico"])("CP-25 %s no puede ver la auditoría ni listar usuarios (403)", async (rol) => {
    expect((await api().get("/auditoria").set(bearer(t[rol]))).status).toBe(403);
    expect((await api().get("/usuarios").set(bearer(t[rol]))).status).toBe(403);
  });

  it("CP-23 el administrador consulta la auditoría y los usuarios (200)", async () => {
    const auditoria = await api().get("/auditoria").set(bearer(t.admin));
    expect(auditoria.status).toBe(200);
    expect(auditoria.body.length).toBeGreaterThan(0);
    const usuarios = await api().get("/usuarios").set(bearer(t.admin));
    expect(usuarios.status).toBe(200);
    expect(usuarios.body[0]).toHaveProperty("rol_nombre");
  });

  it("CP-21 el administrador crea y edita un usuario y queda auditado", async () => {
    const datos = usuarioNuevo();
    const creado = await api().post("/usuarios").set(bearer(t.admin)).send(datos);
    expect(creado.status).toBe(201);
    const editado = await api().put(`/usuarios/${creado.body.id}`).set(bearer(t.admin)).send({ correo: `n.${datos.correo}`, rol_id: rolAdmin });
    expect(editado.status).toBe(200);
    const { rows } = await pool.query("SELECT accion FROM auditoria WHERE accion LIKE $1", [`USUARIOS_%${datos.nombre_usuario}%`]);
    expect(rows.length).toBeGreaterThan(0);
  });

  // H-02: endpoints sin control de acceso
  it.fails("CP-25 GET /roles exige token [defecto conocido H-02]", async () => {
    expect((await api().get("/roles")).status).toBe(401);
  });

  it.fails("CP-25 crear un rol exige token [defecto conocido H-02]", async () => {
    const nombre = `qa_${unico()}`;
    roles.push(nombre);
    expect((await api().post("/roles").send({ nombre })).status).toBe(401);
  });

  it.fails("CP-25 eliminar un usuario exige token [defecto conocido H-02]", async () => {
    const creado = await api().post("/usuarios").set(bearer(t.admin)).send(usuarioNuevo());
    expect((await api().delete(`/usuarios/${creado.body.id}`)).status).toBe(401);
  });

  it.fails("CP-25 un paciente no puede crear un administrador [defecto conocido H-02]", async () => {
    const res = await api().post("/usuarios").set(bearer(t.paciente)).send({ ...usuarioNuevo(), rol_id: rolAdmin });
    expect(res.status).toBe(403);
  });
});
