import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { api, bearer, pool, tokens, idPacientePropio, limpieza } from "./helpers.mjs";

const limpia = limpieza();
let t;
let propio; // examen del paciente de prueba
let ajeno; // examen de otro paciente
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

describe("Exámenes (RF-3 / RF-4.1)", () => {
  it("CP-11 el médico registra un examen asociado a un paciente (201)", () => {
    expect(Number(ajeno.id)).toBeGreaterThan(0);
  });

  it("CP-14 un examen sin tipo ni paciente se rechaza con 400", async () => {
    expect((await api().post("/examenes").set(bearer(t.medico)).send({ diagnosis: "Incompleto" })).status).toBe(400);
  });

  it("CP-17 un paciente no puede registrar exámenes (403)", async () => {
    const res = await api().post("/examenes").set(bearer(t.paciente)).send({ tipo_examen_medico_id: 1, paciente_id: 1 });
    expect(res.status).toBe(403);
  });

  it("CP-12 el médico obtiene un examen con su tipo y paciente; un inexistente responde 404", async () => {
    const res = await api().get(`/examenes/${ajeno.id}`).set(bearer(t.medico));
    expect(res.body).toHaveProperty("tipo_examen_nombre");
    expect(res.body).toHaveProperty("paciente_rut");
    expect((await api().get("/examenes/999999").set(bearer(t.medico))).status).toBe(404);
  });

  it("CP-16 el paciente lista y abre solo sus exámenes", async () => {
    const lista = await api().get("/examenes").set(bearer(t.paciente));
    expect(lista.status).toBe(200);
    const ids = lista.body.map((e) => e.id);
    expect(ids).toContain(propio.id);
    expect(ids).not.toContain(ajeno.id);
  });

  it.fails("CP-16 el paciente abre su examen por id [defecto conocido H-06: responde 500]", async () => {
    expect((await api().get(`/examenes/${propio.id}`).set(bearer(t.paciente))).status).toBe(200);
  });

  it("CP-17 el paciente no puede ver exámenes de otro paciente", async () => {
    // Hoy responde 500 por H-06: lo exigible es que no entregue datos
    const porId = await api().get(`/examenes/${ajeno.id}`).set(bearer(t.paciente));
    expect(porId.status).toBeGreaterThanOrEqual(400);
    expect(porId.body).not.toHaveProperty("paciente_rut");
    expect((await api().get(`/examenes/paciente/${ajeno.paciente_id}`).set(bearer(t.paciente))).status).toBe(403);
  });

  it("CP-13 el médico edita el diagnóstico de un examen", async () => {
    const res = await api().put(`/examenes/${ajeno.id}`).set(bearer(t.medico)).send({ diagnosis: "Editado" });
    expect(res.status).toBe(200);
    expect(res.body.diagnosis).toBe("Editado");
  });

  it.fails("CP-59 documentos_count es un número [defecto conocido: llega como texto]", async () => {
    const res = await api().get(`/examenes/paciente/${ajeno.paciente_id}`).set(bearer(t.medico));
    expect(typeof res.body[0].documentos_count).toBe("number");
  });

  it("CP-15 un paciente no elimina exámenes y el administrador sí", async () => {
    const victima = await limpia.examen(t.medico, ajeno.paciente_id);
    expect((await api().delete(`/examenes/${victima.id}`).set(bearer(t.paciente))).status).toBe(403);
    expect((await api().delete(`/examenes/${victima.id}`).set(bearer(t.admin))).status).toBe(200);
  });

  it.fails("CP-15 el médico elimina un examen (RF-3.3) [defecto conocido: solo el administrador puede]", async () => {
    const victima = await limpia.examen(t.medico, ajeno.paciente_id);
    expect((await api().delete(`/examenes/${victima.id}`).set(bearer(t.medico))).status).toBe(200);
  });
});
