import { createRequire } from "node:module";
import request from "supertest";
import { API_URL, DATABASE_URL, USUARIOS } from "./config.mjs";

export { USUARIOS };

// pg y jsonwebtoken se toman de BACKEND para no duplicar dependencias
const requireBackend = createRequire(new URL("../../BACKEND/package.json", import.meta.url));
export const jwt = requireBackend("jsonwebtoken");
const { Pool } = requireBackend("pg");
export const pool = new Pool({ connectionString: DATABASE_URL });

export const api = () => request(API_URL);
export const bearer = (t) => ({ Authorization: `Bearer ${t}` });

export async function token(rol) {
  const res = await api().post("/autenticacion/login").send(USUARIOS[rol]);
  if (res.status !== 200) throw new Error(`No se pudo iniciar sesión como ${rol}: ${res.status}`);
  return res.body.token;
}

export async function tokens() {
  return { admin: await token("admin"), medico: await token("medico"), paciente: await token("paciente") };
}

let serie = 0;
export const unico = () => `${Date.now().toString(36)}${(serie++).toString(36)}`;

export function dv(cuerpo) {
  let suma = 0;
  let mult = 2;
  for (const d of String(cuerpo).split("").reverse()) {
    suma += Number(d) * mult;
    mult = mult === 7 ? 2 : mult + 1;
  }
  const r = 11 - (suma % 11);
  return r === 11 ? "0" : r === 10 ? "K" : String(r);
}

export function pacienteNuevo(extra = {}) {
  const cuerpo = 30000000 + Math.floor(Math.random() * 10000000);
  return {
    rut: `${cuerpo}-${dv(cuerpo)}`,
    primer_nombre: "Prueba",
    apellido_paterno: "Api",
    fecha_nacimiento: "1990-05-20",
    sexo: "F",
    email: `api.${unico()}@prueba.test`,
    ...extra,
  };
}

// Lleva la cuenta de lo creado para borrarlo al final de cada archivo.
export function limpieza() {
  const pacientes = [];
  const usuarios = [];
  return {
    pacientes,
    usuarios,
    async paciente(t, extra) {
      const res = await api().post("/pacientes").set(bearer(t)).send(pacienteNuevo(extra));
      if (res.status !== 201) throw new Error(`No se pudo crear el paciente: ${res.status} ${res.text}`);
      pacientes.push(res.body.id);
      return res.body;
    },
    // Los exámenes y documentos se borran en cascada con el paciente
    async examen(t, pacienteId) {
      const res = await api()
        .post("/examenes")
        .set(bearer(t))
        .send({ tipo_examen_medico_id: 1, paciente_id: Number(pacienteId), diagnosis: "Prueba API" });
      if (res.status !== 201) throw new Error(`No se pudo crear el examen: ${res.status} ${res.text}`);
      return res.body;
    },
    async fin() {
      if (pacientes.length) await pool.query("DELETE FROM pacientes WHERE id = ANY($1::bigint[])", [pacientes]);
      if (usuarios.length) await pool.query("DELETE FROM usuarios WHERE nombre_usuario = ANY($1)", [usuarios]);
      await pool.end();
    },
  };
}

export async function idPacientePropio() {
  const { rows } = await pool.query(
    "SELECT p.id FROM pacientes p JOIN usuarios u ON u.id = p.usuario_id WHERE u.nombre_usuario = $1",
    [USUARIOS.paciente.nombre_usuario]
  );
  return rows[0].id;
}
