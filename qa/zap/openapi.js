// Prepara el contrato que escanea ZAP: agrega las rutas que faltan en openapi.json,
// quita los DELETE (borrarían las cuentas que usa el escaneo) y apunta al servidor indicado.
// Uso: node qa/zap/openapi.js <contrato.json> <url del servidor>
const fs = require("fs");
const [archivo, servidor] = process.argv.slice(2);
const spec = JSON.parse(fs.readFileSync(archivo));

const enRuta = (name, type, example) => ({ name, in: "path", required: true, schema: { type }, example });
const json = (properties) => ({ content: { "application/json": { schema: { type: "object", properties } } } });
const rol = { nombre: { type: "string", example: "zap" }, descripcion: { type: "string", example: "zap" } };
const faltantes = {
  "/pacientes/buscar/rut/{rut}": { get: { parameters: [enRuta("rut", "string", "11111111-1")] } },
  "/auditoria": { post: { requestBody: json({ accion: { type: "string", example: "zap" } }) } },
  "/roles": { post: { requestBody: json(rol) } },
  "/roles/{id}": {
    get: { parameters: [enRuta("id", "integer", 1)] },
    put: { parameters: [enRuta("id", "integer", 99)], requestBody: json(rol) },
  },
};

const agregadas = [];
for (const [ruta, metodos] of Object.entries(faltantes)) {
  for (const [metodo, op] of Object.entries(metodos)) {
    if (spec.paths[ruta]?.[metodo]) continue;
    (spec.paths[ruta] ||= {})[metodo] = { ...op, responses: { 200: { description: "OK" } } };
    agregadas.push(`${metodo.toUpperCase()} ${ruta}`);
  }
}
for (const metodos of Object.values(spec.paths)) delete metodos.delete;
spec.servers = [{ url: servidor }];

fs.writeFileSync(archivo, JSON.stringify(spec));
console.log(`Rutas que no están en openapi.json y se agregan al escaneo: ${agregadas.join(", ")}`);
