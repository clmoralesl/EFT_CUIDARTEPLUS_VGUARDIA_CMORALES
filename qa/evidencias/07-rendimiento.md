# Rendimiento (issue #9)

Medición del **13-12-2026**, en local: Windows 11, Docker Desktop (16 CPU, 8 GB), entorno de Docker
Compose aislado, Chromium de Playwright. Carga: 20 usuarios, 5 por segundo, 1 minuto, sin pausas
de red simuladas entre cliente y servidor. Reportes HTML y CSV: artefacto `reporte-rendimiento` en CI.

## Umbral vs. medido

| CP | Medición | Medido | Umbral | Resultado |
|---|---|---|---|---|
| Carga | POST /autenticacion/login (40 pet.) | p95 76 ms | ≤ 1000 ms | ✅ |
| CP-31 | POST /pacientes [CP-31] (54 pet.) | p95 40 ms | ≤ 300 ms | ✅ |
| CP-33 | PUT /pacientes/:id [CP-33] (77 pet.) | p95 43 ms | ≤ 300 ms | ✅ |
| CP-34 | DELETE /pacientes/:id [CP-34] (34 pet.) | p95 40 ms | ≤ 300 ms | ✅ |
| Carga | GET /pacientes/buscar/rut/:rut (155 pet.) | p95 36 ms | ≤ 300 ms | ✅ |
| Carga | GET /pacientes/:id (154 pet.) | p95 33 ms | ≤ 300 ms | ✅ |
| Carga | GET /examenes/paciente/:id (154 pet.) | p95 33 ms | ≤ 300 ms | ✅ |
| Carga | GET /tipo-examen (72 pet.) | p95 30 ms | ≤ 300 ms | ✅ |
| Carga | POST /examenes (20 pet.) | p95 55 ms | ≤ 300 ms | ✅ |
| CP-37 | POST /documentos 1 PDF [CP-37] (36 pet.) | p95 210 ms | ≤ 5000 ms | ✅ |
| CP-37 | POST /documentos 3 PDF [CP-37] (39 pet.) | p95 570 ms | ≤ 5000 ms | ✅ |
| Carga | Tasa de error (835 pet.) | 0.00 % | ≤ 1 % | ✅ |
| CP-32 | Puntaje de rendimiento del buscador | 100 | ≥ 90 | ✅ |
| CP-32 | LCP del buscador (ms) | 646 | ≤ 2000 | ✅ |
| CP-32 | Carga de la ficha y exámenes (ms) | 740 | ≤ 2000 | ✅ |
| CP-35 | LCP del inicio en móvil (ms) | 1891 | ≤ 2500 | ✅ |
| CP-35 | CLS del inicio en móvil | 0.001 | ≤ 0.1 | ✅ |
| CP-36 | Puntaje de accesibilidad del formulario de examen | 88 | ≥ 90 | ⚠️ defecto conocido |
| CP-38 | Cambio de vista más lento (ms) | 237 | ≤ 2000 | ✅ |
| CP-38 | Errores de página al alternar | 0 | ≤ 0 | ✅ |

Accesibilidad, auditorías con fallas: aria-input-field-name, color-contrast, label.

## Cómo se ejecutó cada caso

| CP | Cómo |
|---|---|
| CP-31, 33, 34 | p95 de crear, editar y eliminar paciente durante la carga (API) |
| CP-32 | Lighthouse escritorio: navegación al buscador y *timespan* al cargar la ficha |
| CP-35 | Lighthouse móvil sobre el inicio con sesión |
| CP-36 | Lighthouse accesibilidad (*snapshot*) del formulario "Nuevo Examen" |
| CP-37 | p95 de subir 1 y 3 PDF de 2 MB durante la carga (API, no desde la pantalla de detalle) |
| CP-38 | 5 alternancias entre Pacientes y Exámenes, con los datos del dump |

**CP-36 no cumple** (88 de 90): controles sin nombre accesible o sin etiqueta y contraste
insuficiente (H-08). Se registra como defecto conocido y la etapa solo falla si baja de 88.
