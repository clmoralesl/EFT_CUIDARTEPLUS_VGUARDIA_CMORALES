import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { api, bearer, jwt, pool, tokens, unico, limpieza, USUARIOS } from "./helpers.mjs";

const limpia = limpieza();
let t;
beforeAll(async () => {
  t = await tokens();
});
afterAll(() => limpia.fin());

async function registrar(password) {
  const nombre_usuario = `qa_${unico()}`;
  limpia.usuarios.push(nombre_usuario);
  return api().post("/autenticacion/registro").send({ nombre_usuario, password, correo: `${nombre_usuario}@prueba.test` });
}

describe("Autenticación (RF-1 / NFR-SEG-9)", () => {
  it.each(["paciente", "medico", "admin"])("CP-01 login válido como %s entrega un JWT con su rol", async (rol) => {
    const res = await api().post("/autenticacion/login").send(USUARIOS[rol]);
    expect(res.status).toBe(200);
    expect(jwt.decode(res.body.token).roles.map((r) => r.nombre)).toContain(rol);
  });

  it.each(["paciente", "no_existe_api"])("CP-02 login fallido de %s responde 401 sin revelar el motivo", async (nombre_usuario) => {
    const res = await api().post("/autenticacion/login").send({ nombre_usuario, password: "ClaveErronea2026!" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Credenciales inválidas");
    expect(res.body.token).toBeUndefined();
  });

  it("CP-27 una inyección SQL en el login no autentica", async () => {
    const res = await api().post("/autenticacion/login").send({ nombre_usuario: "admin' OR '1'='1", password: "' OR '1'='1" });
    expect(res.status).toBe(401);
  });

  it.fails("CP-03 la contraseña se guarda con bcrypt [defecto conocido: texto plano]", async () => {
    const { rows } = await pool.query("SELECT contrasena FROM usuarios WHERE nombre_usuario = 'paciente'");
    expect(rows[0].contrasena).toMatch(/^\$2[aby]\$\d{2}\$/);
  });

  it.fails("CP-04 tras cerrar sesión el token deja de servir [defecto conocido: no hay logout en el servidor]", async () => {
    const login = await api().post("/autenticacion/login").send(USUARIOS.medico);
    const salida = await api().post("/autenticacion/logout").set(bearer(login.body.token));
    expect(salida.status).toBe(200);
    expect((await api().get("/pacientes").set(bearer(login.body.token))).status).toBe(401);
  });

  it("CP-29 un token con la firma manipulada se rechaza con 401", async () => {
    const [cabecera, carga] = t.paciente.split(".");
    expect((await api().get("/examenes").set(bearer(`${cabecera}.${carga}.firmaFalsa`))).status).toBe(401);
  });

  it("CP-29 un token firmado con otra clave o expirado se rechaza con 401", async () => {
    const otraClave = jwt.sign({ usuarioId: 1 }, "otra-clave-no-valida");
    const expirado = jwt.sign({ usuarioId: 1, exp: 1 }, process.env.JWT_SECRET || "ci-only-jwt-secret-not-for-production");
    for (const malo of [otraClave, expirado]) {
      expect((await api().get("/examenes").set(bearer(malo))).status).toBe(401);
    }
  });
});

describe("Registro (RF-2.1)", () => {
  it("CP-61 un registro válido responde 201 y asigna el rol paciente", async () => {
    const res = await registrar("Clave.Segura_2026");
    expect(res.status).toBe(201);
    const { rows } = await pool.query(
      "SELECT r.nombre FROM usuario_roles ur JOIN roles r ON r.id = ur.rol_id WHERE ur.usuario_id = $1",
      [res.body.usuario.id]
    );
    expect(rows.map((r) => r.nombre)).toEqual(["paciente"]);
  });

  it("CP-61 una contraseña de menos de 6 caracteres se rechaza con 400", async () => {
    expect((await registrar("Ab1.")).status).toBe(400);
  });

  it.fails("CP-61 exige 12 caracteres con complejidad [defecto conocido: acepta 6 caracteres simples]", async () => {
    expect((await registrar("abcdef")).status).toBe(400);
  });
});
