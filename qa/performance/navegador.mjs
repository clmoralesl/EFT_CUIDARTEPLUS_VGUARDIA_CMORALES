// Mediciones en el navegador (CP-32, 35, 36 y 38) con Lighthouse sobre el Chromium de Playwright.
// Deja los reportes HTML y los valores medidos en qa/reports/perf/.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import puppeteer from "puppeteer-core";
import { startFlow } from "lighthouse";
import desktop from "lighthouse/core/config/desktop-config.js";

const WEB = process.env.WEB_URL || "http://localhost:3334";
const SALIDA = "qa/reports/perf";
mkdirSync(SALIDA, { recursive: true });
const medidas = {};
const errores = [];

const browser = await puppeteer.launch({
  executablePath: chromium.executablePath(),
  headless: true,
  args: ["--host-resolver-rules=MAP localhost 127.0.0.1", "--no-sandbox"],
});

async function sesion(usuario, password, viewport) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  page.on("pageerror", (e) => errores.push(e.message));
  await page.goto(`${WEB}/login`);
  await page.locator("#nombre_usuario").fill(usuario);
  await page.locator("#password").fill(password);
  await page.locator("::-p-aria(Entrar)").click();
  await page.waitForFunction(() => location.pathname === "/home");
  return page;
}

const puntaje = (lhr, categoria) => Math.round(lhr.categories[categoria].score * 100);
const valor = (lhr, auditoria) => lhr.audits[auditoria].numericValue;
const paso = async (flow, nombre) => {
  writeFileSync(`${SALIDA}/${nombre}.html`, await flow.generateReport());
  return (await flow.createFlowResult()).steps.map((s) => s.lhr);
};

async function buscar(page) {
  await page.locator('::-p-aria(Ir a Pacientes)').click();
  await page.locator("::-p-aria(Buscar por RUT)").fill("11111111-1");
  await page.locator('::-p-aria([name="Buscar"][role="button"])').click();
  await page.waitForSelector("::-p-text(Información del Paciente)");
}

const escritorio = { width: 1350, height: 940 };

// CP-32: buscador (navegación) y carga de la ficha (timespan)
{
  const page = await sesion("admin", "S1st3m@_S3gur0", escritorio);
  const flow = await startFlow(page, { config: desktop, flags: { disableStorageReset: true, onlyCategories: ["performance"] } });
  await flow.navigate(`${WEB}/pacientes`);
  await flow.startTimespan();
  const inicio = Date.now();
  await page.locator("::-p-aria(Buscar por RUT)").fill("11111111-1");
  await page.locator('::-p-aria([name="Buscar"][role="button"])').click();
  await page.waitForSelector("::-p-text(Listar Exámenes)");
  medidas.ficha_ms = Date.now() - inicio;
  await flow.endTimespan();
  const [nav] = await paso(flow, "cp32-pacientes");
  medidas.pacientes_puntaje = puntaje(nav, "performance");
  medidas.pacientes_lcp_ms = Math.round(valor(nav, "largest-contentful-paint"));
  await page.close();
}

// CP-35: Core Web Vitals del inicio en móvil
{
  const page = await sesion("medico", "Clinica*C3ntr0", { width: 412, height: 823, isMobile: true, hasTouch: true });
  const flow = await startFlow(page, { flags: { disableStorageReset: true, onlyCategories: ["performance"] } });
  await flow.navigate(`${WEB}/home`);
  const [nav] = await paso(flow, "cp35-inicio-movil");
  medidas.inicio_lcp_ms = Math.round(valor(nav, "largest-contentful-paint"));
  medidas.inicio_cls = Number(valor(nav, "cumulative-layout-shift").toFixed(3));
  await page.close();
}

// CP-36: accesibilidad del formulario de exámenes
{
  const page = await sesion("medico", "Clinica*C3ntr0", escritorio);
  await buscar(page);
  await page.locator("::-p-text(Nuevo Examen)").click();
  await page.waitForSelector("::-p-text(Documentos del Examen)");
  const flow = await startFlow(page, { config: desktop, flags: { onlyCategories: ["accessibility"] } });
  await flow.snapshot();
  const [foto] = await paso(flow, "cp36-accesibilidad-examen");
  medidas.examen_accesibilidad = puntaje(foto, "accessibility");
  medidas.examen_accesibilidad_fallas = Object.values(foto.audits)
    .filter((a) => a.score === 0)
    .map((a) => a.id);
  await page.close();
}

// CP-38: alternar 5 veces entre Pacientes y Exámenes
{
  errores.length = 0;
  const page = await sesion("medico", "Clinica*C3ntr0", escritorio);
  // El aviso "Sesión iniciada" tapa el menú unos segundos: se espera a que se cierre
  await page.waitForFunction(() => !document.querySelector("[data-sonner-toast]"));
  const tiempos = [];
  for (let i = 0; i < 5; i++) {
    for (const [enlace, texto] of [["Ir a Pacientes", "Gestión de Pacientes"], ["Ir a Exámenes Médicos", "Nuevo Examen"]]) {
      // El enlace se localiza antes de cronometrar: buscarlo no es parte de la respuesta de la app
      const boton = await page.waitForSelector(`::-p-aria(${enlace})`);
      const inicio = Date.now();
      await boton.click();
      await page.waitForSelector(`::-p-text(${texto})`);
      tiempos.push(Date.now() - inicio);
    }
  }
  medidas.alternar_max_ms = Math.max(...tiempos);
  medidas.alternar_ms = tiempos;
  medidas.alternar_errores = errores.length;
  await page.close();
}

await browser.close();
writeFileSync(`${SALIDA}/navegador.json`, JSON.stringify(medidas, null, 2));
console.log(medidas);
