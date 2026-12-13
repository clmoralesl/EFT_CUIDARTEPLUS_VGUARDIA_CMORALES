import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const aqui = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  test: {
    root: aqui,
    include: ["*.test.mjs"],
    globalSetup: ["./servidor.mjs"],
    fileParallelism: false, // comparten la misma base
    testTimeout: 15000,
    hookTimeout: 30000,
    reporters: ["verbose", "junit"],
    outputFile: { junit: fileURLToPath(new URL("../reports/junit.xml", import.meta.url)) },
  },
});
