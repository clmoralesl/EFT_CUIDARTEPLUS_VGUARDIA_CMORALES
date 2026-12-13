// Resumen en Markdown de las pruebas de API para el Step Summary.
const fs = require("fs");

console.log("### Etapa 3 · Pruebas de API");
if (fs.existsSync("qa/reports/junit.xml")) {
  const xml = fs.readFileSync("qa/reports/junit.xml", "utf8");
  const total = (xml.match(/<testcase /g) || []).length;
  const fallos = (xml.match(/<(failure|error)[ >]/g) || []).length;
  const defectos = [...xml.matchAll(/<testcase [^>]*?name="([^"]*\[defecto conocido[^"]*)"/g)].map((m) => m[1]);
  console.log(`| Total | Fallos nuevos | Defectos conocidos |\n|---|---|---|\n| ${total} | ${fallos} | ${defectos.length} |`);
  console.log("\n**Defectos conocidos** (`it.fails`, no bloquean):");
  for (const d of defectos) console.log(`- ${d}`);
} else {
  console.log("No se generó el reporte JUnit.");
}
const resumen = "qa/reports/coverage/coverage-summary.json";
if (fs.existsSync(resumen)) {
  const t = JSON.parse(fs.readFileSync(resumen)).total;
  console.log(`\n**Cobertura BACKEND/src:** líneas ${t.lines.pct} % · ramas ${t.branches.pct} %`);
}
