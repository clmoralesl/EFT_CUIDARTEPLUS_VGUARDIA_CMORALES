# Informe EFT · Apartado 3: Ajustes del plan de pruebas

## 3.1 Introducción

Este plan actualiza el control de calidad, seguridad y cumplimiento de Cuidarte+ para la versión EFT. Los cambios que lo motivan son la búsqueda de pacientes por RUT, el acceso a exámenes desde el paciente, la carga de hasta 10 documentos PDF y el control de acceso por rol (ERS v2.0). La trazabilidad requisito, norma y caso de prueba está en el apartado 2.

## 3.2 Alcance

| Dentro | Fuera |
|---|---|
| Frontend React, API Express, base PostgreSQL y su despliegue con Docker Compose | Corrección de defectos: el código base no se modifica |
| Los 61 casos de la planilla v11 y los que cubran vacíos | Infraestructura de producción real (el despliegue es simulado) |
| Análisis estático, de dependencias y dinámico | Pruebas activas contra cualquier entorno ajeno al local o de CI |
| Verificación técnica frente a las Leyes 19.628, 20.584 y 21.719 | Dictamen o certificación legal |
| Datos ficticios | Datos reales de pacientes |

## 3.3 Objetivos

1. Comprobar que las funciones del ERS v2.0 operan según lo especificado.
2. Detectar vulnerabilidades en código, dependencias y aplicación en ejecución, sobre todo de control de acceso a datos de salud.
3. Medir rendimiento, usabilidad, accesibilidad, disponibilidad y compatibilidad.
4. Relacionar cada hallazgo con un requisito, una norma y una severidad.
5. Automatizar la regresión y bloquear los defectos nuevos antes de integrarlos en `qa`.

## 3.4 Estrategia

- **Basada en riesgo:** primero control de acceso, autenticación, documentos clínicos y auditoría.
- **Por niveles:** análisis estático → API → interfaz (E2E) → análisis dinámico y rendimiento → pruebas manuales.
- **Automatizar lo repetible** (API, E2E, carga, análisis) y **ejecutar a mano** lo que requiere juicio (usabilidad, accesibilidad, compatibilidad y parte de seguridad).
- **Entorno efímero:** cada ejecución de CI levanta una base nueva con el dump de prueba.
- **Bloquear solo lo nuevo:** los defectos existentes se registran como línea base y se reportan; una etapa falla ante un defecto nuevo o si no puede ejecutarse. La línea base **no significa aceptación**: esos defectos siguen abiertos.

## 3.5 Tipos de prueba

Cada caso tiene un tipo principal, por lo que la suma es 61.

| Tipo | Propósito y justificación | Herramienta | Casos (tipo principal) | Criterio de aceptación |
|---|---|---|---|---|
| Funcional | Verificar que cada requisito hace lo pedido; la versión EFT cambió los flujos de paciente y examen | Playwright, Vitest + Supertest, manual | CP-01, 06, 08, 09, 11, 12, 13, 15, 16, 18, 19, 53, 54, 57, 59, 60 | 100 % de casos VERY_HIGH y HIGH aprobados o con hallazgo registrado |
| Validación | Rechazar entradas inválidas antes de que dañen datos clínicos | Vitest + Supertest, manual | CP-02, 07, 10, 14, 20, 55, 58, 61 | Toda entrada inválida recibe 4xx con mensaje comprensible, sin error 500 |
| Control de acceso | Impedir que un rol o un anónimo acceda a datos ajenos; es el mayor riesgo legal | Vitest + Supertest, manual | CP-05, 17, 25, 56 | 0 accesos no autorizados: 401 sin token y 403 con rol indebido |
| Auditoría | Poder reconstruir quién hizo qué sobre la ficha | Supertest, consulta a la base | CP-21, 22, 23, 24 | Cada acción crítica, incluida la descarga, genera un registro con usuario y fecha |
| Seguridad | Proteger credenciales, sesiones y canal | ESLint, SonarCloud, Snyk, ZAP, Caido | CP-03, 04, 26, 27, 28, 29 | 0 vulnerabilidades high o critical nuevas |
| Normativa | Verificar las obligaciones de protección de datos de salud | Lista de verificación con la matriz legal | CP-30 | Cada obligación de la matriz con resultado: cumple, no cumple o sin cobertura |
| Rendimiento | Cumplir NFR-PERF | Locust, Lighthouse | CP-31, 32, 33, 34, 35, 37, 38 | p95 CRUD < 300 ms; página principal < 2 s; subida ≤ 10 s; error ≤ 1 % |
| Usabilidad | El ERS exige atención a adultos mayores | Observación con usuarios, manual | CP-39, 40, 41 | Sin bloqueos mayores con 5 usuarios representativos |
| Accesibilidad | Uso con teclado, lector de pantalla y zoom | Lighthouse, teclado, lector de pantalla | CP-36, 42, 43 | Lighthouse Accessibility ≥ 90; flujo completo por teclado; utilizable con zoom 200 % |
| Disponibilidad | Comportamiento ante caídas y respaldo de fichas | Docker (detener y reiniciar), `pg_dump` | CP-44, 45, 46, 47 | Error informado sin pérdida de datos; respaldo restaurado con los mismos conteos |
| Compatibilidad | Funcionar en navegadores y pantallas objetivo | Chrome, Firefox, Edge, vista adaptable | CP-48, 49, 50, 51, 52 | Flujos principales sin fallos de diseño ni de función |
| Regresión | Confirmar que los cambios no reabren defectos y que las correcciones se mantienen | Pipeline (Vitest y Playwright) | Transversal: CP-01, 05, 17, 18, 53, 56, 57 (no suman) | 100 % de la suite automática en verde; los fallos conocidos quedan marcados |

El umbral de Lighthouse (90) y el de errores (1 %) son metas de este plan; el ERS no los fija. Los 200 usuarios concurrentes de NFR-PERF-3 se medirán con una carga adicional informativa, aparte de la carga ligera del pipeline (20 usuarios).

### Casos nuevos para vacíos de cobertura (se diseñan en el apartado 4)

Usuarios y roles sin token o con rol indebido (H-02), RF-2.6 y RF-2.8, auditoría de la descarga (H-03), eliminación lógica (H-04), cifrado en reposo, CSRF, archivo mayor de 10 MB, tipo de archivo falsificado y refresh token.

## 3.6 Enfoques de seguridad

| Enfoque | Herramienta | Qué detecta | Qué no detecta |
|---|---|---|---|
| SAST (código sin ejecutar) | ESLint + `eslint-plugin-security`, SonarCloud | Patrones inseguros, secretos en el código, errores y deuda técnica | Fallos de lógica de autorización y de configuración en ejecución |
| SCA (dependencias) | Snyk | Librerías con vulnerabilidades conocidas y versiones corregidas | Fallos del código propio |
| DAST (aplicación en ejecución) | OWASP ZAP: baseline sobre el frontend y API scan sobre `openapi.json` | Cabeceras faltantes, CORS, inyecciones y exposición de información | Rutas no descritas y reglas de negocio por rol |
| Manual | Supertest, Caido, revisión de código | Control de acceso, sesiones, lógica de negocio | No escala ni se repite solo |

Los cuatro son complementarios: H-02 (endpoints sin control de acceso) se encontró por revisión manual.

## 3.7 Criterios

| Momento | Criterio medible |
|---|---|
| **Entrada** | Los 3 servicios healthy; los 3 logins responden 200; datos de prueba cargados; casos revisados; `SNYK_TOKEN` y `SONAR_TOKEN` configurados antes de sus etapas |
| **Aceptación por cambio (PR)** | 0 vulnerabilidades high o critical nuevas; Quality Gate de código nuevo aprobado; 0 pruebas automáticas fallidas fuera de la línea base; p95 CRUD < 300 ms; página principal < 2 s |
| **Suspensión** | El entorno no levanta tras 2 intentos; falla el login (bloquea más del 30 % de los casos); se detectan datos reales o un secreto publicado |
| **Reanudación** | Causa corregida o documentada y entorno verificado de nuevo |
| **Salida** | 100 % de los casos ejecutados o con motivo de no ejecución; todo hallazgo con severidad, evidencia, requisito y recomendación |

La salida cierra el ciclo de pruebas, no aprueba el producto. **El pase a producción** exigiría además 0 hallazgos críticos o altos abiertos (criterio del ERS: pruebas de penetración sin hallazgos críticos).

## 3.8 Severidad de hallazgos y estándares

| Severidad | Definición | Ejemplo | Acción |
|---|---|---|---|
| Crítica | Permite acceder, alterar o destruir datos sin autorización | Eliminar usuarios sin token | Bloquea producción; corregir de inmediato |
| Alta | Expone datos o credenciales con alguna condición previa, o incumple una ley | Contraseñas en texto plano | Bloquea producción |
| Media | Debilita la protección o degrada una función importante | Descarga sin auditoría | Planificar en la siguiente iteración |
| Baja | Molestia o mejora sin riesgo relevante | Puertos inconsistentes | Registrar |

Los hallazgos de seguridad se clasifican con **OWASP Top 10:2025** (por ejemplo, A01 control de acceso roto, A04 fallos criptográficos, A07 fallos de autenticación y A09 fallos de registro y alerta). La calidad se evalúa con **ISO/IEC 25010:2023**: adecuación funcional, eficiencia de desempeño, compatibilidad, capacidad de interacción (usabilidad y accesibilidad), fiabilidad, seguridad, mantenibilidad, flexibilidad y protección (safety).

## 3.9 Pipeline y quality gates

Diseño objetivo; se implementa en los pasos 4 a 10.

```mermaid
flowchart LR
  PR["PR o push a qa"] --> SCA["SCA · Snyk<br/>Gate: sin high/critical nuevas"]
  PR --> API["API · Vitest + Supertest<br/>Gate: sin fallos nuevos"]
  API --> SAST["SAST · ESLint + SonarCloud<br/>Gate: código nuevo"]
  SCA --> E2E["E2E · Playwright<br/>Gate: sin fallos nuevos"]
  API --> E2E
  SAST --> E2E
  E2E --> DAST["DAST · OWASP ZAP<br/>Gate: informa, falla en inyección SQL"]
  E2E --> PERF["Rendimiento · Locust + Lighthouse<br/>Gate: umbrales"]
  DAST --> DEP["Deploy simulado a qa<br/>Gate: aprobación manual + smoke test"]
  PERF --> DEP
```

En un PR el despliegue es un ensayo sin aprobación; en `qa` espera a un revisor. La rama `qa` solo admite cambios por PR.

## 3.10 Recursos

| Recurso | Detalle |
|---|---|
| Personas | Equipo de hasta 3 integrantes |
| Entorno | Docker Compose (API :4445, frontend :3334, PostgreSQL :15443); runners de GitHub Actions |
| Herramientas | GitHub, ESLint, SonarCloud, Snyk, Vitest, Supertest, c8, Playwright, OWASP ZAP, Caido, Locust, Lighthouse |
| Datos | Dump de prueba y las cuentas admin, médico y paciente |
| Gestión de casos | Planilla v11 (no se usa SquashTM) |

## 3.11 Cronograma y responsables

Las fases siguen el orden de dependencias de los 15 issues. La entrega es en las semanas 17 y 18 del semestre.

| Fase | Issues | Entregable | Depende de | Responsable | Plazo |
|---|---|---|---|---|---|
| 1. Base y análisis | 1–3 | Entorno de CI, requisitos, plan | — | Por asignar | Semana 1 |
| 2. Análisis y automatización | 4–7 | SAST, SCA, API, E2E | 1 | Por asignar | Semana 2 |
| 3. Pruebas dinámicas y orquestación | 8–10 | DAST, rendimiento, pipeline | 4–7 | Por asignar | Semana 2 |
| 4. Ejecución | 11–12 | Pruebas manuales y 61 casos | 3, 6, 7, 9 | Por asignar | Semana 3 |
| 5. Análisis e informe | 13–14 | Hallazgos, mejoras, PDF | 4–12 | Por asignar | Semana 4 (antes de la entrega) |
| 6. Presentación | 15 | Diapositivas y ensayo | 14 | Todos | Semana 4 |

## 3.12 Riesgos del plan

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| Pruebas destructivas borran datos (endpoints sin control de acceso) | Media | Alto | Ejecutarlas solo en el entorno efímero de CI |
| Cuota o caída de Snyk o SonarCloud | Media | Medio | Guardar reportes; repetir la etapa; ESLint como respaldo local |
| Pruebas E2E inestables | Media | Medio | Selectores por rol, esperas explícitas y reintento único |
| Mediciones de rendimiento variables en runners compartidos | Alta | Medio | Usar p95, repetir y anotar el entorno |
| La línea base oculta defectos graves | Media | Alto | Registro de hallazgos visible y excepciones con vencimiento |
| Publicar secretos o datos sensibles (repositorio público) | Baja | Alto | `.env` excluidos, secretos de GitHub y revisión de capturas |
| Falta de tiempo o de integrantes | Media | Alto | Priorizar por riesgo y peso de la pauta |
| `localhost` resuelve a `::1` y la conexión se cuelga en algunos equipos | Media | Bajo | Usar `127.0.0.1` |
