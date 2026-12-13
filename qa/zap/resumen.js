// Tabla de alertas en Markdown a partir de los reportes JSON de ZAP.
const fs = require("fs");
const riesgo = ["Info", "Low", "Medium", "High"];

console.log("### Etapa 5 · DAST (OWASP ZAP)\nModo no bloqueante. Reglas: `qa/zap/rules.tsv`.");
for (const [titulo, archivo] of [["Baseline web", "baseline"], ["API scan", "api"]]) {
  console.log(`\n#### ${titulo}`);
  const ruta = `qa/reports/zap/${archivo}.json`;
  if (!fs.existsSync(ruta)) {
    console.log("No se generó el reporte.");
    continue;
  }
  const alertas = JSON.parse(fs.readFileSync(ruta)).site.flatMap((s) => s.alerts);
  console.log("| Riesgo | Alerta | ID | Instancias |\n|---|---|---|---|");
  for (const a of alertas.sort((x, y) => y.riskcode - x.riskcode)) {
    console.log(`| ${riesgo[a.riskcode]} | ${a.name} | ${a.pluginid} | ${a.count} |`);
  }
}

const caidas = "qa/reports/zap/caidas-api.txt";
if (fs.existsSync(caidas)) console.log(`\n**Caídas de la API durante el escaneo:** ${fs.readFileSync(caidas, "utf8").trim()}`);
