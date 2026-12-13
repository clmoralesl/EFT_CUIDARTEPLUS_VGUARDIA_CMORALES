// Pruebas E2E de la interfaz EFT (issue #7) contra el entorno de Docker Compose.
import { defineConfig, devices } from "@playwright/test";

const enCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: ".",
  outputDir: "../reports/e2e-resultados",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  workers: 1, // comparten la misma base
  forbidOnly: enCI,
  retries: enCI ? 1 : 0,
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "../reports/playwright" }],
    ["junit", { outputFile: "../reports/e2e-junit.xml" }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3334",
    locale: "es-CL",
    screenshot: "on", // evidencia de cada flujo, adjunta al reporte HTML
    trace: "retain-on-failure",
    // En algunos equipos localhost resuelve a ::1 y Docker no responde ahí
    launchOptions: { args: ["--host-resolver-rules=MAP localhost 127.0.0.1"] },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
