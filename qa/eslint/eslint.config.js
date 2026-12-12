// Configuración única para que haya un solo archivo de supresiones. Uso, desde la raíz:
//   qa/node_modules/.bin/eslint -c qa/eslint/eslint.config.js BACKEND FRONTEND
const backend = require("./backend.config.js");
const frontend = require("./frontend.config.js");

module.exports = [
  { ignores: ["**/node_modules/**", "**/dist/**", "**/uploads/**", "**/coverage/**"] },
  ...backend,
  ...frontend,
];
