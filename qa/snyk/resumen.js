// Tabla de vulnerabilidades y resultado del quality gate de SCA.
// Por proyecto lee dos reportes de qa/reports: <p>-completo.json (sin excepciones) y
// <p>-gate.json (con qa/snyk/<p>/.snyk). Termina con código 1 si queda una high/critical
// no aceptada o si falta un reporte.
const fs = require("fs");

const ORDEN = ["critical", "high", "medium", "low"];
const dir = process.argv[2] || "qa/reports";

function leer(nombre) {
  const r = JSON.parse(fs.readFileSync(`${dir}/${nombre}.json`, "utf8"));
  if (!Array.isArray(r.vulnerabilities)) throw new Error(r.error || "reporte sin vulnerabilidades");
  // Snyk repite cada vulnerabilidad una vez por ruta de dependencia
  return new Map(r.vulnerabilities.map((v) => [`${v.id}|${v.packageName}@${v.version}`, v]));
}

let fallo = false;
for (const p of ["backend", "frontend"]) {
  console.log(`\n#### ${p.toUpperCase()}\n`);
  let completo;
  let gate;
  try {
    completo = leer(`${p}-completo`);
    gate = leer(`${p}-gate`);
  } catch (e) {
    console.log(`No se pudo leer el reporte: ${e.message}`);
    fallo = true;
    continue;
  }
  const filas = [...completo.entries()].sort(
    ([, a], [, b]) =>
      ORDEN.indexOf(a.severity) - ORDEN.indexOf(b.severity) || a.packageName.localeCompare(b.packageName)
  );
  console.log(`${filas.length} vulnerabilidades únicas.\n`);
  console.log("| Paquete | Versión | Severidad | CVE / ID | Corregida en | Decisión |");
  console.log("|---|---|---|---|---|---|");
  for (const [clave, v] of filas) {
    const grave = ["high", "critical"].includes(v.severity);
    let decision = "Se informa, no bloquea";
    if (!gate.has(clave)) decision = "Excepción temporal";
    else if (grave) {
      decision = "**Bloquea**";
      fallo = true;
    }
    const cve = (v.identifiers && v.identifiers.CVE) || [];
    console.log(
      `| ${v.packageName} | ${v.version} | ${v.severity} | ${[...cve, v.id].join(", ")} | ${
        (v.fixedIn || []).join(", ") || "sin corrección"
      } | ${decision} |`
    );
  }
}
process.exitCode = fallo ? 1 : 0;
