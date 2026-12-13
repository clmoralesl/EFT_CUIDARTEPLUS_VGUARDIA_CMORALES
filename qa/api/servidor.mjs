// Global setup de Vitest: levanta la API como proceso aparte bajo c8 y la cierra al terminar.
import { spawn } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { API_PORT, CIERRE_PORT, DATABASE_URL, JWT_SECRET, API_URL } from "./config.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const cobertura = path.join(raiz, "qa/reports/coverage");

export default async function () {
  rmSync(cobertura, { recursive: true, force: true });
  const api = spawn(
    process.execPath,
    [
      path.join(raiz, "qa/node_modules/c8/bin/c8.js"),
      "--reporter=lcov",
      "--reporter=json-summary",
      "--reporter=text-summary",
      `--reports-dir=${cobertura}`,
      "--temp-directory=qa/reports/v8",
      "--all",
      "--src=BACKEND/src",
      "--include=BACKEND/src/**/*.js",
      process.execPath,
      "--require",
      path.join(raiz, "qa/api/cierre.js"),
      "BACKEND/src/app.js",
    ],
    {
      cwd: raiz,
      env: {
        ...process.env,
        PORT: String(API_PORT),
        QA_CIERRE_PORT: String(CIERRE_PORT),
        DATABASE_URL,
        JWT_SECRET,
        NODE_ENV: "test",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  let salida = "";
  api.stdout.on("data", (d) => (salida += d));
  api.stderr.on("data", (d) => (salida += d));
  const fin = new Promise((resolve) => api.on("exit", resolve));

  for (let intento = 0; ; intento++) {
    if (api.exitCode !== null || intento > 100) {
      api.kill();
      throw new Error(`La API no respondió en ${API_URL}:\n${salida.slice(-2000)}`);
    }
    try {
      if ((await fetch(API_URL)).ok) break;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  return async () => {
    await fetch(`http://127.0.0.1:${CIERRE_PORT}/`).catch(() => api.kill());
    await fin;
    const lcov = readFileSync(path.join(cobertura, "lcov.info"), "utf8");
    if (!/^DA:\d+,[1-9]/m.test(lcov)) throw new Error("La cobertura quedó vacía (lcov sin líneas ejecutadas).");
    console.log(salida.slice(salida.indexOf("Coverage summary") - 40));
  };
}
