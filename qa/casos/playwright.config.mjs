// Ejecución de los casos funcionales de la planilla (issue #12). Un caso que falla es un resultado,
// no un error de la suite. Requiere el entorno de Docker Compose DESECHABLE y recién creado.
import { defineConfig } from "@playwright/test";
import base from "../e2e/playwright.config.mjs";

export default defineConfig({
  ...base,
  testDir: ".",
  outputDir: "../reports/casos-resultados",
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 8_000 },
  use: { ...base.use, actionTimeout: 10_000 },
  reporter: [["list"], ["json", { outputFile: "../reports/casos.json" }]],
});
