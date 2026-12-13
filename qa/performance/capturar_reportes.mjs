// Capturas de los reportes HTML para los anexos (issue #32). Ejecutar desde la raíz.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1280, height: 900 } });
for (const [html, png] of [
  ["qa/evidencias/reportes/locust-20-usuarios.html", "locust-20-usuarios"],
  ["qa/evidencias/reportes/locust-200-usuarios.html", "locust-200-usuarios"],
  ["qa/reports/playwright/index.html", "playwright-e2e"],
]) {
  await pagina.goto(pathToFileURL(resolve(html)).href);
  await pagina.waitForTimeout(3000);
  await pagina.screenshot({ path: `qa/evidencias/reportes/${png}.png`, fullPage: true });
}
await navegador.close();
