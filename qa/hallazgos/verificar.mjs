// Confirma o descarta los hallazgos del issue #13. SOLO contra un entorno DESECHABLE (escribe datos).
// Para probar el secreto por defecto, levantar el backend con JWT_SECRET vacío.
// Variables: API_URL, DB_CT (contenedor de PostgreSQL).
import { createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const API = process.env.API_URL || "http://127.0.0.1:4445";
const DB = process.env.DB_CT || "cuidarteplus-postgres-et";
const sql = (q) =>
  execFileSync("docker", ["exec", DB, "psql", "-U", "postgres", "-d", "cuidarteplus", "-tAc", q]).toString().trim();
const call = (ruta, { token, json, headers = {}, ...o } = {}) =>
  fetch(API + ruta, {
    ...o,
    headers: {
      ...headers,
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(json && { "Content-Type": "application/json" }),
    },
    ...(json && { body: JSON.stringify(json) }),
  });
const login = async (nombre_usuario, password) =>
  (await (await call("/autenticacion/login", { method: "POST", json: { nombre_usuario, password } })).json()).token;

const salida = [];
const anotar = (id, tema, confirmado, evidencia) =>
  salida.push({ id, tema, resultado: confirmado ? "Confirmado" : "Descartado", evidencia });

const admin = await login("admin", "S1st3m@_S3gur0");
if (!admin) throw new Error("No se pudo iniciar sesión como admin");

// 1. Texto plano
const planas = sql("SELECT count(*) FROM usuarios WHERE nombre_usuario='admin' AND contrasena='S1st3m@_S3gur0'");
const hash = sql("SELECT count(*) FROM usuarios WHERE contrasena LIKE '$2%'");
anotar("V-1", "Contraseñas en texto plano", planas === "1" && hash === "0",
  `La columna usuarios.contrasena es igual a la contraseña escrita; filas con hash bcrypt: ${hash}`);

// 2. Registro con 6 caracteres
const nombre = `v13_${Date.now()}`;
const reg = await call("/autenticacion/registro", { method: "POST",
  json: { nombre_usuario: nombre, password: "abc123", correo: `${nombre}@example.com` } });
anotar("V-2", "Registro con 6 caracteres", reg.status === 201, `POST /autenticacion/registro con "abc123": ${reg.status}`);

// 3. JWT no revocado
const salir = await call("/autenticacion/logout", { method: "POST", token: admin });
const despues = await call("/usuarios", { token: admin });
anotar("V-3", "JWT no revocado", salir.status === 404 && despues.status === 200,
  `POST /autenticacion/logout: ${salir.status}; GET /usuarios con el mismo token: ${despues.status}`);

// 4. Subida sin transacción: un disparador de prueba hace fallar el segundo archivo
const paciente = sql("SELECT id FROM pacientes ORDER BY id LIMIT 1");
const creado = await call("/examenes", { method: "POST", token: admin, json: {
  paciente_id: Number(paciente),
  tipo_examen_medico_id: Number(sql("SELECT id FROM tipo_examen_medico ORDER BY id LIMIT 1")),
  diagnosis: "Prueba V-4", tratamiento: "-", observaciones: "-", notas: "-" } });
const examen = (await creado.json()).id;
if (!examen) throw new Error(`No se pudo crear el examen de prueba: ${creado.status}`);
sql(`CREATE OR REPLACE FUNCTION v13_falla() RETURNS trigger AS $f$ BEGIN
  IF NEW.nombre_archivo = 'v13-falla.pdf' THEN RAISE EXCEPTION 'fallo provocado'; END IF; RETURN NEW; END $f$ LANGUAGE plpgsql;
  CREATE TRIGGER v13_t BEFORE INSERT ON documentos_examen FOR EACH ROW EXECUTE FUNCTION v13_falla();`);
const contar = () => Number(sql("SELECT count(*) FROM documentos_examen"));
const auditar = () => Number(sql("SELECT count(*) FROM auditoria WHERE accion LIKE 'DOCUMENTOS_CREAR%'"));
try {
  const antes = contar(), audAntes = auditar();
  const form = new FormData();
  form.append("examen_medico_id", examen);
  form.append("paciente_id", paciente);
  for (const n of ["v13-ok.pdf", "v13-falla.pdf"])
    form.append("documentos", new Blob(["%PDF-1.4 prueba"], { type: "application/pdf" }), n);
  const sub = await call("/documentos", { method: "POST", token: admin, body: form });
  const nuevos = contar() - antes;
  anotar("V-4", "Subida sin transacción", sub.status === 500 && nuevos === 1,
    `Envío de 2 PDF con fallo en el segundo: ${sub.status}; documentos que quedaron: ${nuevos}; registros de auditoría nuevos: ${auditar() - audAntes}`);
} finally {
  sql("DROP TRIGGER v13_t ON documentos_examen; DROP FUNCTION v13_falla();");
}

// 5. Secreto JWT por defecto: se firma un token de administrador sin conocer ninguna contraseña
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const firmar = (secreto) => {
  const adminId = Number(sql("SELECT id FROM usuarios WHERE nombre_usuario='admin'"));
  const cuerpo = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ usuarioId: adminId, rolNombre: "admin",
    roles: [{ nombre: "admin" }], exp: Math.floor(Date.now() / 1000) + 300 })}`;
  return `${cuerpo}.${createHmac("sha256", secreto).update(cuerpo).digest("base64url")}`;
};
const falso = await call("/usuarios", { token: firmar("inseguro") });
anotar("V-5", "Secreto JWT por defecto", falso.status === 200,
  `Token firmado con 'inseguro' (backend sin JWT_SECRET): GET /usuarios responde ${falso.status}`);

// 6. CORS abierto
const cors = await call("/usuarios", { method: "OPTIONS",
  headers: { Origin: "https://atacante.example", "Access-Control-Request-Method": "DELETE" } });
const acao = cors.headers.get("access-control-allow-origin");
anotar("V-6", "CORS abierto", acao === "*" || acao === "https://atacante.example",
  `Preflight desde https://atacante.example: ${cors.status}, Access-Control-Allow-Origin: ${acao}`);

const md = ["| ID | Sospecha | Resultado | Evidencia |", "|---|---|---|---|",
  ...salida.map((r) => `| ${r.id} | ${r.tema} | **${r.resultado}** | ${r.evidencia} |`)].join("\n");
console.log(md);
writeFileSync(new URL("resultados.json", import.meta.url), JSON.stringify(salida, null, 2) + "\n");
