// Reglas para BACKEND (Node, CommonJS). Las rutas son relativas a la raíz del repositorio.
const js = require("@eslint/js");
const globals = require("globals");
const security = require("eslint-plugin-security");

const files = ["BACKEND/**/*.js"];

module.exports = [
  { ...js.configs.recommended, files },
  { ...security.configs.recommended, files },
  {
    files,
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "commonjs",
      globals: globals.node,
    },
  },
];
