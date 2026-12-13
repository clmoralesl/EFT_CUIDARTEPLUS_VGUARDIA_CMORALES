import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { api, bearer, dv, pool, tokens, pacienteNuevo, idPacientePropio, limpieza } from "./helpers.mjs";

const limpia = limpieza();
let t;
let paciente;
beforeAll(async () => {
  t = await tokens();
  paciente = await limpia.paciente(t.medico);
});
afterAll(() => limpia.fin());

async function registrar(datos, quien = t.medico) {
  const res = await api().post("/pacientes").set(bearer(quien)).send(datos);
  if (res.status === 201) limpia.pacientes.push(res.body.id);
  return res;
}

describe("Registro y edición (RF-2.3 / RF-2.4)", () => {
  it("CP-06 el médico registra un paciente y el RUT se normaliza sin puntos", async () => {
    const cuerpo = 30000000 + Math.floor(Math.random() * 10000000);
    const res = await registrar(pacienteNuevo({ rut: `${cuerpo.toLocaleString("de-DE")}-${dv(cuerpo)}` }));
    expect(res.status).toBe(201);
    expect(res.body.rut).toBe(`${cuerpo}-${dv(cuerpo)}`);
  });

  it("CP-07 un RUT con formato inválido se rechaza con 400", async () => {
    expect((await registrar(pacienteNuevo({ rut: "12ABC678" }))).status).toBe(400);
  });

  it.fails("CP-07 un dígito verificador erróneo se rechaza [defecto conocido: la API no valida el DV]", async () => {
    const datos = pacienteNuevo();
    const [cuerpo, digito] = datos.rut.split("-");
    datos.rut = `${cuerpo}-${digito === "1" ? "2" : "1"}`;
    expect((await registrar(datos)).status).toBe(400);
  });

  it("CP-10 un RUT duplicado se rechaza con 400", async () => {
    const res = await registrar(pacienteNuevo({ rut: paciente.rut }));
    expect(res.status).toBe(400);
    expect(res.body.glosa).toMatch(/RUT o email ya existe/);
  });

  it.fails("CP-06 estado civil y grupo sanguíneo vacíos son opcionales [defecto conocido: la API rechaza '']", async () => {
    expect((await registrar(pacienteNuevo({ estado_civil: "", grupo_sanguineo: "" }))).status).toBe(201);
  });

  it("CP-17 un paciente no puede registrar pacientes (403)", async () => {
    expect((await registrar(pacienteNuevo(), t.paciente)).status).toBe(403);
  });

  it("CP-09 el médico edita los datos de un paciente", async () => {
    const res = await api().put(`/pacientes/${paciente.id}`).set(bearer(t.medico)).send({ telefono: "+56911112222" });
    expect(res.status).toBe(200);
    const { rows } = await pool.query("SELECT telefono FROM pacientes WHERE id = $1", [paciente.id]);
    expect(rows[0].telefono).toBe("+56911112222");
  });
});

describe("Consulta y búsqueda (RF-2.2 / RF-2.5 / NFR-SEG-8)", () => {
  it("CP-08 el médico obtiene un paciente por id y un inexistente responde 404", async () => {
    const res = await api().get(`/pacientes/${paciente.id}`).set(bearer(t.medico));
    expect(res.body.rut).toBe(paciente.rut);
    expect((await api().get("/pacientes/999999").set(bearer(t.medico))).status).toBe(404);
  });

  it("CP-17 un paciente ve sus datos y no los de otro (403)", async () => {
    expect((await api().get(`/pacientes/${await idPacientePropio()}`).set(bearer(t.paciente))).status).toBe(200);
    expect((await api().get(`/pacientes/${paciente.id}`).set(bearer(t.paciente))).status).toBe(403);
  });

  it("CP-53 el médico busca por RUT un paciente registrado", async () => {
    const res = await api().get(`/pacientes/buscar/rut/${paciente.rut}`).set(bearer(t.medico));
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(paciente.id);
  });

  it("CP-54 un RUT no registrado responde 404", async () => {
    expect((await api().get(`/pacientes/buscar/rut/${pacienteNuevo().rut}`).set(bearer(t.medico))).status).toBe(404);
  });

  it("CP-56 la búsqueda por RUT exige token (401) y rol (403)", async () => {
    expect((await api().get(`/pacientes/buscar/rut/${paciente.rut}`)).status).toBe(401);
    expect((await api().get(`/pacientes/buscar/rut/${paciente.rut}`).set(bearer(t.paciente))).status).toBe(403);
  });
});

describe("Eliminación por API (CP-34)", () => {
  it("CP-34 solo el administrador elimina un paciente, en menos de 300 ms", async () => {
    const nuevo = await limpia.paciente(t.medico);
    expect((await api().delete(`/pacientes/${nuevo.id}`).set(bearer(t.medico))).status).toBe(403);
    const inicio = performance.now();
    const res = await api().delete(`/pacientes/${nuevo.id}`).set(bearer(t.admin));
    expect(performance.now() - inicio).toBeLessThan(300);
    expect(res.status).toBe(200);
    expect((await api().get(`/pacientes/${nuevo.id}`).set(bearer(t.admin))).status).toBe(404);
  });
});
