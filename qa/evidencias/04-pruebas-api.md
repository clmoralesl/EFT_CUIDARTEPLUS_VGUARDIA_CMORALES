# Pruebas de API (issue #6)

Ejecución local del 12-12-2026 contra PostgreSQL 15 con el dump de prueba: **72 pruebas, 54 pasan y
18 son defectos conocidos** (`it.fails`). Cobertura de `BACKEND/src`: **68,8 % de líneas**.
Reportes: `qa/reports/junit.xml` y `qa/reports/coverage/` (artefacto `reporte-api` en CI).

## Defectos conocidos

| CP | Defecto observado | Hallazgo |
|---|---|---|
| CP-03 | Contraseñas en texto plano | NFR-SEG-2 |
| CP-04 | No existe logout en el servidor: el token sigue válido | RF-1.2 |
| CP-05 | `/files/documentos` se sirve sin token (comprobado con un archivo sonda; la app guarda los documentos en la base) | |
| CP-06 | La API rechaza estado civil y grupo sanguíneo vacíos | |
| CP-07 | No valida el dígito verificador del RUT | |
| CP-15 | El médico no puede eliminar exámenes | RF-3.3 |
| CP-16 | El paciente recibe error 500 al abrir su examen por id | H-06 |
| CP-18 | Acepta documentos asociados a un paciente distinto al del examen | |
| CP-20 | Acepta un archivo que solo declara ser PDF | |
| CP-22 | La descarga de documentos no se audita | H-03 |
| CP-25 | `/roles` sin token; eliminar usuario sin token; un paciente crea un administrador | H-02 |
| CP-28 | Nombre de archivo sin sanitizar en `Content-Disposition` | |
| CP-58 | Más de 10 archivos responde 500 | |
| CP-59 | `documentos_count` llega como texto | |
| CP-61 | Acepta contraseñas de 6 caracteres | RF-2.1 |
