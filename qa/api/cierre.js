// Se carga en la API con --require. Permite cerrarla de forma ordenada (también en Windows)
// para que c8 alcance a escribir la cobertura. No modifica el código de la aplicación.
const puerto = process.env.QA_CIERRE_PORT;
if (puerto) {
  require("http")
    .createServer((_req, res) => res.end("ok", () => process.exit(0)))
    .listen(Number(puerto), "127.0.0.1")
    .unref();
}
