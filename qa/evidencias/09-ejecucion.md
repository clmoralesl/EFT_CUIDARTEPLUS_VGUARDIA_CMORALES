# Ejecución de los casos de prueba (issue #12)

Fecha: 13-12-2026. Planilla completa: `qa/casos/Casos_de_prueba_CuidartePlus_ejecucion_v12.xlsx` (61 casos de la v11 y 3 nuevos).
Ejecución: 45 automatizada, 19 manual asistida. Los casos manuales asistidos tienen revisión pendiente.

## Resumen por tipo

| Tipo de prueba | Ejecutados | Aprobados | Fallados | Bloqueados |
|---|---|---|---|---|
| Funcional | 29 | 24 | 5 | 0 |
| No funcional · Accesibilidad | 2 | 2 | 0 | 0 |
| No funcional · Compatibilidad | 5 | 4 | 1 | 0 |
| No funcional · Disponibilidad | 4 | 2 | 2 | 0 |
| No funcional · Rendimiento | 8 | 7 | 1 | 0 |
| No funcional · Seguridad | 5 | 4 | 1 | 0 |
| No funcional · Usabilidad | 3 | 1 | 2 | 0 |
| Seguridad | 8 | 3 | 5 | 0 |
| Total | 64 | 47 | 17 | 0 |

## Casos fallados

CP-03, CP-06, CP-07, CP-15, CP-24, CP-26, CP-36, CP-39, CP-40, CP-45, CP-46, CP-51, CP-56, CP-58, CP-61, CP-63, CP-64

## Regresión

| Defecto del semestre | Estado en la versión EFT | Evidencia |
|---|---|---|
| Búsqueda por RUT pública | Corregido | CP-56 en la API (pruebas de API): exige token y rol |
| Retraso intencional de 5 s en listados | Corregido | Rendimiento, CP-31 a CP-38 |
| Contraseñas en texto plano | Persiste | CP-03 |
| Cierre de sesión sin revocar el token | Persiste | H-11 |
| CORS abierto | Persiste | BACKEND/src/app.js usa cors() sin restricciones |
| Secreto JWT por defecto 'inseguro' | Persiste | BACKEND/src/routes/*.js |
| Dependencias vulnerables | Persiste | Etapa SCA (Snyk) |
| Estado civil y grupo sanguíneo opcionales rechazados | Persiste | CP-06 |

## Casos nuevos y cobertura

CP-53 a CP-61 se ejecutaron. Se agregan CP-62 (archivo sobre 10 MB), CP-63 (mimetype falso) y
CP-64 (`/files/documentos` sin sesión), automatizados en las pruebas de API.
