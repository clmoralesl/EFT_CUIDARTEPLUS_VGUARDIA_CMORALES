# Pruebas no funcionales manuales (issue #11)

- **Fecha:** 13-12-2026. **Responsable:** ejecución asistida por Claude Code con `qa/manual/ejecutar.mjs`;
  falta la revisión de clmoralesl.
- **Entorno:** Windows 11, Docker Desktop, entorno aislado sobre HTTP en localhost, solo datos ficticios.
- **Navegadores:** Chrome 158.0.8127.108, Firefox 162.0, Edge 159.0.4402.55 y Chromium de Playwright, sin interfaz.
- **Capturas y datos:** `qa/evidencias/manuales/` (una o más por caso y `resultados.json`).

**Cómo difiere de los pasos de la planilla:** las peticiones manipuladas se envían por script y no con
Caido; los tamaños de pantalla se emulan con Playwright y no con Responsive Viewer; fuente y contraste
se calculan en la página y no con DevTools. Las capturas de casos sin interfaz muestran petición y respuesta.

## Resultados

| Caso | Tema | Resultado | Observado |
|---|---|---|---|
| CP-26 | HTTPS/TLS en el login | **Falla** | La API solo atiende HTTP; las credenciales viajan en claro |
| CP-27 | Inyección SQL en el login | Pasa | 3 cargas, todas 401 |
| CP-28 | XSS al registrar paciente | Pasa | La API guarda el texto sin sanear (201); la interfaz lo muestra como texto |
| CP-29 | Token JWT | Pasa | Sin token o alterado: 401; vence en 2 h. No hay logout en la API (H-11) |
| CP-30 | Confidencialidad | Pasa | Datos ajenos: 403 o lista vacía. El detalle de un examen propio da 500 (H-06); ver además H-02 |
| CP-39 | Usabilidad adultos mayores | **Falla** | Texto bajo 14 px (20 de 24 en Mis Resultados) y contraste bajo 4,5:1 |
| CP-40 | Paciente antes que exámenes | **Falla** | El menú "Exámenes Médicos" permite entrar sin elegir paciente |
| CP-41 | Mensaje de confirmación | Pasa | "Paciente registrado exitosamente" |
| CP-42 | Teclado en el login | Pasa | Usuario → contraseña → Entrar, y se ingresa con Enter |
| CP-43 | Nombres accesibles | Pasa | 18 controles con nombre; sin imágenes sin `alt` |
| CP-44 | Sesión al recargar | Pasa | Se mantiene en Mis Resultados |
| CP-45 | Sin conexión | **Falla** | Avisa, pero además dice que el paciente no está registrado (H-09) |
| CP-46 | Backend detenido | **Falla** | El aviso visible es "Credenciales inválidas" (H-09) |
| CP-47 | Respaldo y restauración | Pasa | `pg_dump` y restauración: mismos registros en 4 tablas |
| CP-48 | Chrome | Pasa | Sin errores de página, 1280x720 |
| CP-49 | Firefox | Pasa | Sin errores de página, 1280x720 |
| CP-50 | Móvil apaisado | Pasa | Sin desborde de página; la tabla se desplaza dentro de su marco |
| CP-51 | Móvil vertical | **Falla** | El campo de búsqueda por RUT casi desaparece a 393 px y las tablas requieren desplazamiento (H-10) |
| CP-52 | Tablet | Pasa | Tarjetas redistribuidas a 768 y 820 px |

**Totales:** 13 pasan, 6 fallan, 0 bloqueados.

## Comprobaciones adicionales

| Comprobación | Resultado | Observado |
|---|---|---|
| Lighthouse Accessibility | Pasa (94 a 96) | Falla contraste en las 4 vistas; además `heading-order` y `target-size` |
| Zoom 200 % (640x360 CSS) | Pasa | Sin desborde horizontal en inicio y ficha |
| Cifrado en reposo | **Falla** | Contraseñas en texto plano en la base; no se verificó cifrado del disco |
| Logs y auditoría | Parcial | El log registra método, ruta y estado, sin usuario; existe tabla `auditoria` (ver H-03) |
