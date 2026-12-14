# Informe EFT · Apartado 9

## 9. Anexos

### Anexo A. Referencias

- CreaLab. Especificación de requerimientos de software de Cuidarte+, versión 2.0.
- Biblioteca del Congreso Nacional de Chile. Ley 19.628, sobre protección de la vida privada. https://bcn.cl/leychile
- Biblioteca del Congreso Nacional de Chile. Ley 20.584, sobre derechos y deberes de los pacientes.
- Biblioteca del Congreso Nacional de Chile. Ley 21.719, sobre protección y tratamiento de los datos personales.
- OWASP Foundation. OWASP Top 10:2025. https://owasp.org/Top10/
- ISO/IEC 25010:2023. Modelo de calidad del producto.
- Repositorio del proyecto: https://github.com/clmoralesl/EFT_CUIDARTEPLUS_VGUARDIA_CMORALES

### Anexo B. Casos de prueba

{{CASOS_ANEXO}}

### Anexo C. Fragmentos de código

Contraseña comparada en texto plano (`BACKEND/src/routes/auth.js`):

```
if (user.contrasena !== password) {
  return res.status(401).json({ error: "Credenciales inválidas" });
}
```

Secreto por defecto y CORS sin restricciones (`auth.js` y `app.js`):

```
const JWT_SECRET = process.env.JWT_SECRET || "inseguro";
app.use(cors());
```

Eliminación de usuarios sin verificar sesión ni rol (`users.js`):

```
router.delete("/:id", async (req, res) => {
  const result = await pool.query(
    "DELETE FROM usuarios WHERE id=$1 RETURNING *", [req.params.id]);
```

Borrado que devuelve el documento completo (`documentos.js`):

```
"DELETE FROM documentos_examen WHERE id=$1 RETURNING *"
```

### Anexo D. Reportes de Locust y Playwright

Los reportes HTML completos se adjuntan en `qa/evidencias/reportes/` del repositorio.

![Reporte de Locust con 20 usuarios](recorte:locust-20-usuarios)

![Reporte de Locust con 200 usuarios](recorte:locust-200-usuarios)

![Reporte de Playwright](../../qa/evidencias/reportes/playwright-e2e.png)

### Anexo E. Evidencias complementarias

![CP-03. Contraseñas almacenadas en texto plano](../../qa/evidencias/capturas-equipo/contrasenas-en-base.png)

![CP-26. La contraseña viaja legible en la solicitud de inicio de sesión](../../qa/evidencias/capturas-equipo/login-payload.png)

![CP-26. La solicitud de inicio de sesión usa HTTP, sin cifrado](../../qa/evidencias/capturas-equipo/login-cabeceras.png)

![CP-45. Sin conexión, informa que el paciente no existe](../../qa/evidencias/manuales/CP-45.png)

![CP-46. Mensaje con el backend detenido](../../qa/evidencias/manuales/CP-46.png)

![CP-51. Campo de búsqueda colapsado en un móvil vertical](../../qa/evidencias/manuales/CP-51-iphone14pro-ficha.png)

![CP-57. Carga de varios documentos](../../qa/evidencias/casos/CP-57.png)

![Etapas del pipeline en GitHub Actions](../../qa/evidencias/herramientas/pipeline-etapas.png)

![ESLint: 36 hallazgos de la línea base](../../qa/evidencias/herramientas/eslint.png)

![Snyk: resumen del primer análisis, generado desde su reporte JSON](../../qa/evidencias/herramientas/snyk.png)

![Cobertura de las pruebas de API: 68,8 % de líneas](../../qa/evidencias/herramientas/cobertura-api.png)

![OWASP ZAP: escaneo pasivo del frontend](../../qa/evidencias/herramientas/zap-frontend.png)

![Lighthouse: accesibilidad del formulario de examen (88 puntos, 24 de 27 auditorías)](../../qa/evidencias/herramientas/lighthouse-accesibilidad.png)

