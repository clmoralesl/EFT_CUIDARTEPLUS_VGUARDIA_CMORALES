// Valores de PRUEBA. La base debe ser desechable: las pruebas crean y borran datos.
export const API_PORT = Number(process.env.QA_API_PORT || 4100);
export const CIERRE_PORT = Number(process.env.QA_CIERRE_PORT || 4101);
export const API_URL = `http://127.0.0.1:${API_PORT}`;
export const DATABASE_URL = process.env.DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:15443/cuidarteplus";
export const JWT_SECRET = process.env.JWT_SECRET || "ci-only-jwt-secret-not-for-production";

// Cuentas del dump de prueba
export const USUARIOS = {
  admin: { nombre_usuario: "admin", password: "S1st3m@_S3gur0" },
  medico: { nombre_usuario: "medico", password: "Clinica*C3ntr0" },
  paciente: { nombre_usuario: "paciente", password: "Salud.Vital_26" },
};
