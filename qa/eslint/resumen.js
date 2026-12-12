// Tablas Markdown a partir del reporte JSON de ESLint (Step Summary y evidencia).
// Uso desde la raíz: node qa/eslint/resumen.js qa/reports/eslint-report.json [--detalle]
const fs = require("fs");
const path = require("path");

// Severidad según la escala del plan de pruebas (apartado 3.8).
const SEVERIDAD = {
  "security/detect-possible-timing-attacks": "Alta",
  "security/detect-unsafe-regex": "Media",
  "react-hooks/exhaustive-deps": "Media",
  "react-hooks/rules-of-hooks": "Alta",
  "security/detect-object-injection": "Baja",
  "no-unused-vars": "Baja",
};
const ORDEN = ["Crítica", "Alta", "Media", "Baja", "Sin clasificar"];

const [archivo, opcion] = process.argv.slice(2);
const reporte = JSON.parse(fs.readFileSync(archivo, "utf8"));
const hallazgos = reporte.flatMap((f) =>
  f.messages.map((m) => {
    const ruta = path.relative(process.cwd(), f.filePath).replace(/\\/g, "/");
    const regla = m.ruleId || "sintaxis";
    return {
      ruta,
      proyecto: ruta.split("/")[0],
      linea: m.line,
      regla,
      nivel: m.severity === 2 ? "error" : "warning",
      severidad: SEVERIDAD[regla] || "Sin clasificar",
    };
  })
);
hallazgos.sort(
  (a, b) =>
    ORDEN.indexOf(a.severidad) - ORDEN.indexOf(b.severidad) ||
    a.ruta.localeCompare(b.ruta) ||
    a.linea - b.linea
);

const grupos = new Map();
for (const h of hallazgos) {
  const clave = [h.severidad, h.regla, h.nivel, h.proyecto].join("|");
  grupos.set(clave, (grupos.get(clave) || 0) + 1);
}
console.log(`Total: ${hallazgos.length} hallazgos\n`);
console.log("| Severidad | Regla | Nivel ESLint | Proyecto | Cantidad |");
console.log("|---|---|---|---|---|");
for (const [clave, n] of grupos) console.log(`| ${clave.split("|").join(" | ")} | ${n} |`);

if (opcion === "--detalle") {
  console.log("\n| Severidad | Regla | Ubicación |");
  console.log("|---|---|---|");
  for (const h of hallazgos) console.log(`| ${h.severidad} | ${h.regla} | \`${h.ruta}:${h.linea}\` |`);
}
