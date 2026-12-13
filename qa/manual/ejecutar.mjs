// Ejecución asistida de los casos no funcionales (issue #11). Usa datos ficticios y un entorno
// DESECHABLE (crea pacientes, detiene el backend y crea una base de datos de restauración).
// Uso: node qa/manual/ejecutar.mjs   (variables: API_URL, WEB_URL, BACKEND_CT, DB_CT)
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import puppeteer from "puppeteer-core";
import { snapshot } from "lighthouse";
import desktop from "lighthouse/core/config/desktop-config.js";

const API = process.env.API_URL || "http://127.0.0.1:4445";
const WEB = process.env.WEB_URL || "http://localhost:3334";
const BACKEND = process.env.BACKEND_CT || "cuidarteplus-backend-et";
const DB = process.env.DB_CT || "cuidarteplus-postgres-et";
const DIR = "qa/evidencias/manuales";
mkdirSync(DIR, { recursive: true });
const CUENTAS = { admin: "S1st3m@_S3gur0", medico: "Clinica*C3ntr0", paciente: "Salud.Vital_26" };
const ARGS = ["--host-resolver-rules=MAP localhost 127.0.0.1"];
const FIREFOX = process.env.FIREFOX || "C:/Program Files/Mozilla Firefox/firefox.exe";
const fecha = new Date().toLocaleDateString("es-CL");
const R = {};
const sh = (c) => execSync(c, { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });

const api = async (ruta, { token, body, method } = {}) => {
  const res = await fetch(API + ruta, {
    method: method || (body ? "POST" : "GET"),
    headers: { ...(body && { "Content-Type": "application/json" }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const texto = await res.text();
  let json;
  try { json = JSON.parse(texto); } catch { json = texto; }
  return { status: res.status, json, headers: res.headers };
};
const token = async (u) => (await api("/autenticacion/login", { body: { nombre_usuario: u, password: CUENTAS[u] } })).json.token;

const navegador = await chromium.launch({ args: ARGS });
async function pagina({ viewport = { width: 1280, height: 720 }, en = navegador, ...extra } = {}) {
  const ctx = await en.newContext({ baseURL: WEB, viewport, ...extra });
  return ctx.newPage();
}
async function entrar(page, usuario, password = CUENTAS[usuario]) {
  await page.goto("/login");
  await page.getByLabel("Nombre de usuario").fill(usuario);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/home$/);
  return page;
}
async function foto(page, nombre) {
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${DIR}/${nombre}.png` });
}
// Evidencia de casos sin interfaz: la petición y su respuesta como imagen
async function fotoTexto(nombre, titulo, texto) {
  const page = await pagina({ viewport: { width: 1100, height: 700 } });
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  await page.setContent(`<body style="font:14px Consolas,monospace;padding:16px"><h2>${esc(titulo)} · ${fecha}</h2><pre style="white-space:pre-wrap">${esc(texto)}</pre>`);
  await page.screenshot({ path: `${DIR}/${nombre}.png`, fullPage: true });
  await page.context().close();
}
const desborde = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
async function aPacientes(page, rut = "11111111-1") {
  // Navegación interna: el menú puede estar colapsado en pantallas chicas
  await page.evaluate(() => { history.pushState({}, "", "/pacientes"); dispatchEvent(new PopStateEvent("popstate")); });
  await page.getByLabel("Buscar por RUT").fill(rut);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
}
const caso = async (id, fn) => {
  try { R[id] = await fn(); } catch (e) { R[id] = { error: e.message.split("\n")[0], en: e.stack.split("\n").find((l) => l.includes("ejecutar.mjs"))?.trim() }; }
  console.log(id, JSON.stringify(R[id]));
};

// ---------- Seguridad y normativa ----------
await caso("CP-26", async () => {
  const page = await pagina();
  const urls = [];
  page.on("request", (q) => q.url().includes("/autenticacion/login") && q.method() === "POST" && urls.push(q.url()));
  await entrar(page, "medico");
  const https = await fetch(API.replace("http:", "https:") + "/").then(() => true, () => false);
  await fotoTexto("CP-26", "CP-26 · transporte del inicio de sesión", `POST ${urls[0]}\n\nAPI por HTTPS: ${https ? "responde" : "no responde (no hay TLS)"}\nLas credenciales viajan en texto claro sobre HTTP.`);
  await page.context().close();
  return { url: urls[0], https };
});
await caso("CP-27", async () => {
  const intentos = [];
  for (const p of ["' OR '1'='1", "admin' --", "' OR 1=1; --"]) {
    const r = await api("/autenticacion/login", { body: { nombre_usuario: p, password: p } });
    intentos.push({ payload: p, status: r.status, respuesta: r.json });
  }
  await fotoTexto("CP-27", "CP-27 · inyección SQL en el login", JSON.stringify(intentos, null, 2));
  return { estados: intentos.map((i) => i.status) };
});
await caso("CP-28", async () => {
  const t = await token("admin");
  const nombre = "<img src=x onerror=alert('XSS')>";
  const rut = "45123456-" + (() => { let s = 0, m = 2; for (const d of "65432154") { s += +d * m; m = m === 7 ? 2 : m + 1; } const r = 11 - (s % 11); return r === 11 ? "0" : r === 10 ? "K" : r; })();
  const alta = await api("/pacientes", { token: t, body: { rut, primer_nombre: nombre, apellido_paterno: "Ficticio", fecha_nacimiento: "1990-01-01", sexo: "F", email: "xss@prueba.test" } });
  const page = await entrar(await pagina(), "admin");
  let dialogo = false;
  page.on("dialog", (d) => { dialogo = true; d.dismiss(); });
  await aPacientes(page, rut);
  await page.getByRole("heading", { name: "Información del Paciente" }).waitFor().catch(() => {});
  await foto(page, "CP-28");
  await page.context().close();
  return { alta: alta.status, respuesta: alta.status >= 400 ? alta.json : "creado", dialogo };
});
await caso("CP-29", async () => {
  const t = await token("paciente");
  const carga = JSON.parse(Buffer.from(t.split(".")[1], "base64url"));
  const r = {
    valido: (await api("/pacientes/1", { token: t })).status,
    sinToken: (await api("/pacientes/1")).status,
    adulterado: (await api("/pacientes/1", { token: t.slice(0, -4) + "AAAA" })).status,
    vigenciaHoras: (carga.exp - carga.iat) / 3600,
  };
  // La API no tiene ruta de logout: el cliente solo borra el token
  r.rutaLogout = (await api("/autenticacion/logout", { token: t, method: "POST" })).status;
  r.despuesDeLogout = (await api("/pacientes/1", { token: t })).status;
  await fotoTexto("CP-29", "CP-29 · JWT", JSON.stringify(r, null, 2));
  return r;
});
await caso("CP-30", async () => {
  const t = await token("paciente");
  const med = await token("medico");
  const todos = (await api("/pacientes", { token: med })).json;
  const lista = Array.isArray(todos) ? todos : todos.data || todos.pacientes || [];
  const ajeno = lista.find((p) => p.rut !== "11111111-1");
  const r = {};
  for (const ruta of ["/pacientes", `/pacientes/${ajeno.id}`, `/pacientes/buscar/rut/${ajeno.rut}`, "/examenes", `/examenes/paciente/${ajeno.id}`, "/usuarios", "/auditoria"]) {
    const x = await api(ruta, { token: t });
    const filas = Array.isArray(x.json) ? x.json : x.json?.data;
    r[ruta] = { status: x.status, registros: Array.isArray(filas) ? filas.length : x.status === 200 ? 1 : 0 };
  }
  // Documento subido por un médico: ¿se puede descargar sin sesión?
  const examen = (await api("/examenes", { token: med, body: { tipo_examen_medico_id: 1, paciente_id: Number(ajeno.id) } })).json;
  const datos = new FormData();
  datos.append("examen_medico_id", examen.id); datos.append("paciente_id", ajeno.id);
  datos.append("documentos", new Blob(["%PDF-1.4\nficticio\n%%EOF"], { type: "application/pdf" }), "ajeno.pdf");
  await fetch(`${API}/documentos`, { method: "POST", headers: { Authorization: `Bearer ${med}` }, body: datos });
  for (const ruta of [`/examenes/${examen.id}`, `/documentos/examen/${examen.id}`]) r[ruta] = { status: (await api(ruta, { token: t })).status };
  const archivo = sh(`docker exec ${BACKEND} ls -t /app/uploads`).split("\n").filter(Boolean);
  // Y el detalle de un examen propio (paciente 1)
  const propio = (await api("/examenes", { token: med, body: { tipo_examen_medico_id: 1, paciente_id: 1 } })).json;
  const detalle = await api(`/examenes/${propio.id}`, { token: t });
  r["detalle de examen propio"] = { status: detalle.status, glosa: detalle.json?.glosa };
  await fotoTexto("CP-30", "CP-30 · accesos de un paciente a datos ajenos", JSON.stringify(r, null, 2));
  return r;
});
await caso("SEG-reposo-logs", async () => {
  const sql = (q) => sh(`docker exec ${DB} psql -U postgres -d cuidarteplus -tAc "${q}"`).trim();
  const columnas = sql("select column_name from information_schema.columns where table_name='usuarios'").split("\n");
  const col = columnas.find((c) => /pass|clave|contra/.test(c));
  const enClaro = sql(`select count(*) from usuarios where ${col}='${CUENTAS.medico}'`);
  const logs = sh(`docker logs --tail 8 ${BACKEND}`);
  const auditoria = sql("select count(*) from auditoria");
  await fotoTexto("SEG-reposo-logs", "Cifrado en reposo y logs", `Columna ${col}: ${enClaro} usuario(s) con la contraseña guardada en texto plano\nRegistros en la tabla auditoria: ${auditoria}\n\nÚltimas líneas del log del backend:\n${logs}`);
  return { contrasenaEnClaro: enClaro !== "0", auditoria };
});

// ---------- Usabilidad ----------
const medirTexto = (page) => page.evaluate(() => {
  const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  let min = 99, chicos = 0, total = 0, bajos = 0;
  for (const e of document.querySelectorAll("body *")) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || !e.getClientRects().length) continue;
    const s = getComputedStyle(e); const t = parseFloat(s.fontSize);
    total++; min = Math.min(min, t); if (t < 14) chicos++;
    let n = e, fondo = [255, 255, 255];
    while (n) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length === 3 || c[3] > 0.5) { fondo = c; break; } n = n.parentElement; }
    const a = lum(rgb(s.color)), b = lum(fondo);
    if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5) bajos++;
  }
  return { textos: total, fuenteMinPx: min, menoresA14: chicos, contrasteBajo45: bajos };
});
await caso("CP-39", async () => {
  const r = {};
  const p = await entrar(await pagina(), "paciente");
  await p.goto("/mis-resultados"); await foto(p, "CP-39-mis-resultados"); r.misResultados = await medirTexto(p);
  await p.context().close();
  const m = await entrar(await pagina(), "medico");
  await aPacientes(m); await foto(m, "CP-39-ficha"); r.ficha = await medirTexto(m);
  await m.context().close();
  return r;
});
await caso("CP-40", async () => {
  const page = await entrar(await pagina(), "medico");
  await aPacientes(page); await foto(page, "CP-40-ficha");
  const enlaces = await page.getByRole("link", { name: /Exámenes/ }).count();
  await page.goto("/examenes"); await foto(page, "CP-40-acceso-directo");
  const url = page.url();
  await page.context().close();
  return { enlacesAExamenes: enlaces, accesoDirecto: url.endsWith("/examenes") };
});
await caso("CP-41", async () => {
  const page = await entrar(await pagina(), "medico");
  await aPacientes(page, "46000000-" + (() => { let s = 0, m = 2; for (const d of "00000064") { s += +d * m; m = m === 7 ? 2 : m + 1; } const r = 11 - (s % 11); return r === 11 ? "0" : r === 10 ? "K" : r; })());
  await page.getByRole("button", { name: "Registrar Nuevo Paciente" }).click();
  await page.getByLabel("Primer Nombre").fill("Prueba");
  await page.getByLabel("Apellido Paterno").fill("Ficticia");
  await page.getByLabel("Fecha de Nacimiento").fill("1950-05-20");
  for (const [etiqueta, opcion] of [["Sexo", "Femenino"], ["Estado Civil", "Soltero"], ["Grupo Sanguíneo", "O+"]]) {
    await page.getByText(etiqueta, { exact: true }).first().locator("..").getByRole("combobox").click();
    await page.getByRole("option", { name: opcion, exact: true }).click();
  }
  await page.getByLabel("Email").fill("usabilidad@prueba.test");
  await page.locator("form").getByRole("button", { name: "Registrar Paciente" }).click();
  const aviso = page.locator("[data-sonner-toast]").filter({ hasText: /Paciente/ });
  await aviso.waitFor();
  await foto(page, "CP-41");
  const texto = await aviso.innerText();
  await page.context().close();
  return { aviso: texto };
});

// ---------- Accesibilidad ----------
await caso("CP-42", async () => {
  const page = await pagina();
  await page.goto("/login");
  const foco = () => page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim() || document.activeElement.getAttribute("aria-label") || document.activeElement.tagName);
  const orden = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    const f = await foco(); orden.push(f);
    if (f === "nombre_usuario") await page.keyboard.type("medico");
    if (f === "password") await page.keyboard.type(CUENTAS.medico);
    if (f === "Entrar") { await foto(page, "CP-42-foco"); await page.keyboard.press("Enter"); break; }
  }
  await page.waitForURL(/\/home$/, { timeout: 8000 }).catch(() => {});
  await foto(page, "CP-42-resultado");
  const entro = page.url().endsWith("/home");
  await page.context().close();
  return { orden, entro };
});
await caso("CP-43", async () => {
  const t = await token("medico");
  const examen = (await api("/examenes", { token: t, body: { tipo_examen_medico_id: 1, paciente_id: 1 } })).json;
  const datos = new FormData();
  datos.append("examen_medico_id", examen.id); datos.append("paciente_id", 1);
  datos.append("documentos", new Blob(["%PDF-1.4\nficticio\n%%EOF"], { type: "application/pdf" }), "resultado.pdf");
  await fetch(`${API}/documentos`, { method: "POST", headers: { Authorization: `Bearer ${t}` }, body: datos });
  const page = await entrar(await pagina(), "medico");
  await page.goto(`/examenes/${examen.id}`);
  await foto(page, "CP-43");
  const r = await page.evaluate(() => {
    const botones = [...document.querySelectorAll("button, a[href]")].filter((b) => b.getClientRects().length);
    return {
      controles: botones.length,
      sinNombre: botones.filter((b) => !(b.getAttribute("aria-label") || b.title || b.innerText.trim() || b.querySelector("img[alt]:not([alt=''])"))).length,
      imagenesSinAlt: document.querySelectorAll("img:not([alt])").length,
    };
  });
  await page.context().close();
  return r;
});
await caso("A11Y-lighthouse", async () => {
  const browser = await puppeteer.launch({ executablePath: chromium.executablePath(), args: ARGS, headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const r = {};
  const medir = async (nombre) => {
    await new Promise((s) => setTimeout(s, 1500));
    const { lhr } = await snapshot(page, { config: desktop, flags: { onlyCategories: ["accessibility"] } });
    r[nombre] = { puntaje: Math.round(lhr.categories.accessibility.score * 100), fallas: lhr.categories.accessibility.auditRefs.map((a) => lhr.audits[a.id]).filter((a) => a.score === 0).map((a) => a.id) };
    await page.setViewport({ width: 1280, height: 800 }); // el snapshot cambia la emulación
  };
  await page.goto(`${WEB}/login`); await medir("login");
  await page.locator("#nombre_usuario").fill("medico");
  await page.locator("#password").fill(CUENTAS.medico);
  await page.locator("::-p-aria(Entrar)").click();
  await page.waitForFunction(() => location.pathname === "/home");
  await medir("inicio");
  await page.locator("::-p-aria(Ir a Pacientes)").click(); await medir("buscador");
  await page.locator("::-p-aria(Buscar por RUT)").fill("11111111-1");
  await page.locator('::-p-aria([name="Buscar"][role="button"])').click();
  await page.waitForSelector("::-p-text(Listar Exámenes)"); await medir("ficha");
  await browser.close();
  await fotoTexto("A11Y-lighthouse", "Lighthouse Accessibility", JSON.stringify(r, null, 2));
  return r;
});
await caso("A11Y-zoom200", async () => {
  // Zoom 200 % sobre 1280x720 equivale a un viewport CSS de 640x360
  const page = await entrar(await pagina({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 }), "medico");
  const r = { inicio: await desborde(page) };
  await foto(page, "A11Y-zoom-inicio");
  await aPacientes(page); r.ficha = await desborde(page); await foto(page, "A11Y-zoom-ficha");
  await page.context().close();
  return { desbordePx: r };
});

// ---------- Disponibilidad ----------
await caso("CP-44", async () => {
  const page = await entrar(await pagina(), "paciente");
  await page.goto("/mis-resultados");
  await page.reload(); await foto(page, "CP-44");
  const url = page.url();
  await page.context().close();
  return { urlTrasRecargar: url.replace(WEB, "") };
});
const textoAvisos = async (page) => { await page.waitForTimeout(2500); return (await page.locator("[data-sonner-toast]").allInnerTexts()).join(" | "); };
await caso("CP-45", async () => {
  const page = await entrar(await pagina(), "medico");
  await page.getByRole("link", { name: "Ir a Pacientes" }).click();
  await page.getByLabel("Buscar por RUT").fill("11111111-1");
  await page.waitForTimeout(5000);
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  const aviso = await textoAvisos(page); await foto(page, "CP-45");
  const cuerpo = (await page.locator("body").innerText()).length;
  await page.context().close();
  return { aviso, pantallaEnBlanco: cuerpo < 50 };
});
await caso("CP-46", async () => {
  const page = await pagina();
  await page.goto("/login");
  sh(`docker stop ${BACKEND}`);
  try {
    await page.getByLabel("Nombre de usuario").fill("medico");
    await page.getByLabel("Contraseña").fill(CUENTAS.medico);
    await page.getByRole("button", { name: "Entrar" }).click();
    const aviso = await textoAvisos(page); await foto(page, "CP-46");
    return { aviso };
  } finally {
    sh(`docker start ${BACKEND}`);
    await page.context().close();
    for (let i = 0; i < 30; i++) { if (await fetch(API + "/").then(() => true, () => false)) break; await new Promise((s) => setTimeout(s, 1000)); }
  }
});
await caso("CP-47", async () => {
  const x = (c) => sh(`docker exec ${DB} sh -c "${c}"`);
  x("pg_dump -U postgres cuidarteplus > /tmp/respaldo.sql");
  x("createdb -U postgres restauracion");
  x("psql -U postgres -v ON_ERROR_STOP=1 -q -d restauracion -f /tmp/respaldo.sql > /dev/null");
  const filas = {};
  for (const t of ["usuarios", "pacientes", "examen_medico", "auditoria"]) {
    const n = (db) => sh(`docker exec ${DB} psql -U postgres -d ${db} -tAc "select count(*) from ${t}"`).trim();
    filas[t] = { original: n("cuidarteplus"), restaurada: n("restauracion") };
  }
  x("dropdb -U postgres restauracion; rm /tmp/respaldo.sql");
  await fotoTexto("CP-47", "CP-47 · respaldo y restauración", JSON.stringify(filas, null, 2));
  return filas;
});

// ---------- Compatibilidad ----------
async function flujo(page, prefijo) {
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  await entrar(page, "medico");
  await aPacientes(page); await page.getByRole("tab", { name: "Listar Exámenes" }).waitFor(); await foto(page, `${prefijo}-ficha`);
  await page.goto("/pacientes/nuevo"); await foto(page, `${prefijo}-nuevo`);
  await page.goto("/examenes"); await foto(page, `${prefijo}-examenes`);
  return errores.length;
}
await caso("CP-48", async () => {
  const b = await chromium.launch({ channel: "chrome", args: ARGS });
  const page = await pagina({ en: b });
  const r = { version: b.version(), resolucion: "1280x720", erroresDePagina: await flujo(page, "CP-48") };
  await b.close(); return r;
});
await caso("CP-49", async () => {
  const b = await puppeteer.launch({ browser: "firefox", executablePath: FIREFOX, headless: true, extraPrefsFirefox: { "network.dns.disableIPv6": true } });
  const page = await b.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  await page.goto(`${WEB}/login`);
  await page.locator("#nombre_usuario").fill("medico");
  await page.locator("#password").fill(CUENTAS.medico);
  await page.locator("::-p-text(Entrar)").click();
  await page.waitForFunction(() => location.pathname === "/home");
  const toma = async (n) => { await new Promise((s) => setTimeout(s, 1500)); await page.screenshot({ path: `${DIR}/CP-49-${n}.png` }); };
  for (const [ruta, n] of [["/pacientes", "pacientes"], ["/pacientes/nuevo", "nuevo"], ["/examenes", "examenes"]]) { await page.goto(WEB + ruta); await toma(n); }
  const r = { version: await b.version(), resolucion: "1280x720", erroresDePagina: errores.length };
  await b.close(); return r;
});
async function responsivo(id, perfiles, en = navegador) {
  const r = {};
  for (const [nombre, width, height] of perfiles) {
    const page = await entrar(await pagina({ en, viewport: { width, height }, isMobile: width < 1000, hasTouch: true }), "medico");
    await foto(page, `${id}-${nombre}-inicio`);
    const d = { inicio: await desborde(page) };
    await aPacientes(page); await page.waitForTimeout(1500); d.ficha = await desborde(page); await foto(page, `${id}-${nombre}-ficha`);
    await page.goto("/examenes"); await page.waitForTimeout(1500); d.examenes = await desborde(page); await foto(page, `${id}-${nombre}-examenes`);
    r[`${nombre} ${width}x${height}`] = d;
    await page.context().close();
  }
  return { desbordePx: r };
}
await caso("CP-50", () => responsivo("CP-50", [["iphone-apaisado", 852, 393], ["android-apaisado", 800, 372]]));
await caso("CP-51", () => responsivo("CP-51", [["iphone14pro", 393, 852], ["galaxyA50", 800, 372], ["tabS7", 842, 526]]));
await caso("CP-52", async () => {
  const b = await chromium.launch({ channel: "msedge", args: ARGS });
  const r = { navegador: `Edge ${b.version()}`, ...(await responsivo("CP-52", [["ipad", 768, 1024], ["ipad-air", 820, 1180]], b)) };
  await b.close(); return r;
});

writeFileSync(`${DIR}/resultados.json`, JSON.stringify({ fecha, resultados: R }, null, 2));
process.exit(0); // cierra también los navegadores que queden abiertos
