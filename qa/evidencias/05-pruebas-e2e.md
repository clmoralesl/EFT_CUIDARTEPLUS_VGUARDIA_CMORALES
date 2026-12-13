# Pruebas E2E (issue #7)

Ejecución local del 12-12-2026 en Chromium, con un entorno de Docker Compose aislado:
**16 pruebas, 13 pasan y 3 son defectos conocidos** (`test.fail`).

| Flujo | Casos |
|---|---|
| Inicio y cierre de sesión | CP-01, CP-02, CP-04, CP-05 |
| Control por rol | CP-17, CP-23, CP-25, CP-56, CP-40 |
| Pacientes: búsqueda, ficha, registro, edición, RUT inválido | CP-06, CP-07, CP-08, CP-09, CP-53, CP-54, CP-55 |
| Exámenes: desde la ficha, varios PDF, columna Documentos, Mis Resultados | CP-11, CP-16, CP-19, CP-57, CP-59, CP-60 |

## Defectos conocidos

| CP | Defecto observado |
|---|---|
| CP-06 | No se puede registrar con estado civil y grupo sanguíneo vacíos, aunque son opcionales |
| CP-40 | El menú "Exámenes Médicos" permite llegar a exámenes sin pasar por el paciente |
| CP-56 | El paciente abre el buscador de pacientes escribiendo `/pacientes` (la API rechaza la búsqueda) |

Las capturas de cada flujo están en el reporte HTML (artefacto `reporte-playwright` en CI).
