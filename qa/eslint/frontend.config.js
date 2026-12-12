// Reglas para FRONTEND (React). Igual a FRONTEND/eslint.config.js, más eslint-plugin-security.
const js = require("@eslint/js");
const globals = require("globals");
const reactHooks = require("eslint-plugin-react-hooks");
const reactRefresh = require("eslint-plugin-react-refresh").default;
const security = require("eslint-plugin-security");

const files = ["FRONTEND/**/*.{js,jsx}"];

module.exports = [
  { ...js.configs.recommended, files },
  { ...reactHooks.configs["recommended-latest"], files },
  { ...reactRefresh.configs.vite, files },
  { ...security.configs.recommended, files },
  {
    files,
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      "no-unused-vars": ["error", { varsIgnorePattern: "^[A-Z_]" }],
    },
  },
  {
    // Archivos de configuración que se ejecutan en Node
    files: ["FRONTEND/*.config.js"],
    languageOptions: { globals: globals.node },
  },
];
