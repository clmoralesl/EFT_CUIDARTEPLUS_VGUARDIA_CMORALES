# Informe EFT · Apartados 4 y 5

## 4. Diseño de casos de prueba

Los casos se derivan de los requisitos del ERS v2.0 y de la matriz legal. Cada uno define identificador, requisito, tipo, precondiciones, datos de entrada, pasos, resultado esperado e importancia. La planilla de casos de prueba de CuidartePlus reúne 64 casos; su definición resumida está en el Anexo B y la completa en el archivo anexo `Casos_de_prueba_CuidartePlus_ejecucion_v12.xlsx`.

### 4.1 Casos nuevos de esta iteración

{{CASOS_NUEVOS}}

## 5. Ejecución de pruebas

### 5.1 Entorno y método

Las pruebas se ejecutaron sobre la aplicación levantada con Docker Compose, con una base nueva y solo datos ficticios. La automatización se integra en un pipeline de GitHub Actions: análisis de dependencias y de código, pruebas de API, pruebas de extremo a extremo, análisis dinámico, rendimiento y despliegue simulado.

### 5.2 Pruebas automatizadas

| Ejecución | Herramienta | Resultado |
|---|---|---|
| Análisis estático | ESLint, SonarCloud | 36 hallazgos de ESLint en la línea base; control de código nuevo aprobado |
| Dependencias | Snyk | 27 vulnerabilidades en el backend y 67 en el frontend en el primer análisis |
| API | Vitest + Supertest | 72 pruebas: 54 pasan y 18 reproducen defectos conocidos; 68,8 % de líneas |
| Extremo a extremo | Playwright | 16 pruebas: 13 pasan y 3 reproducen defectos conocidos |
| Análisis dinámico | OWASP ZAP | Sin alertas de nivel FAIL |
| Rendimiento | Locust, Lighthouse | 32 operaciones de la API, con 20 y 200 usuarios |

### 5.3 Casos de la planilla

De los 64 casos, 45 se ejecutaron de forma automatizada y 19 de forma manual asistida por script.

| Tipo de prueba | Ejecutados | Aprobados | Fallados |
|---|---|---|---|
| Funcional | 29 | 24 | 5 |
| Seguridad | 13 | 7 | 6 |
| Rendimiento | 8 | 7 | 1 |
| Accesibilidad y usabilidad | 5 | 3 | 2 |
| Compatibilidad | 5 | 4 | 1 |
| Disponibilidad | 4 | 2 | 2 |
| Total | 64 | 47 | 17 |
