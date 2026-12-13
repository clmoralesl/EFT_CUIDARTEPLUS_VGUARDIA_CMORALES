# Calidad y pruebas (`qa/`)

El código base (`BACKEND/`, `FRONTEND/`, `docker-compose.yml`, README) no se modifica.
Pruebas, configuraciones y dependencias de calidad viven aquí.

## Instalar dependencias

Cada carpeta usa su propio lockfile:

```bash
npm ci --prefix BACKEND
npm ci --prefix FRONTEND
npm ci --prefix qa
```

## Levantar el entorno de CI

Desde la raíz de un clon limpio (no necesita `.env`):

```bash
docker compose -f docker-compose.yml -f docker-compose.ci.yml up -d --build --wait
```

API en http://localhost:4445, frontend en http://localhost:3334 y Postgres en `localhost:15443`.
Para apagarlo y borrar la base: `docker compose -f docker-compose.yml -f docker-compose.ci.yml down -v`.

En algunos equipos Windows con Docker Desktop, `localhost` resuelve a `::1` y la conexión
queda colgada. En ese caso, usar `http://127.0.0.1:4445`.

En GitHub Actions se usa la acción `./.github/actions/entorno-ci`.

## Análisis estático (ESLint)

Desde la raíz, solo errores nuevos:

```bash
qa/node_modules/.bin/eslint -c qa/eslint/eslint.config.js BACKEND FRONTEND --suppressions-location qa/eslint/suppressions.json
```

Sin `--suppressions-location` se obtiene la línea base completa.

## Pruebas de API

Requieren una base PostgreSQL **desechable** con el dump de prueba (crean y borran datos) y las
dependencias instaladas en `BACKEND/` y `qa/`.

```bash
docker compose -f docker-compose.yml -f docker-compose.ci.yml up -d --wait cuidarteplus-postgres-et
npm --prefix qa run test:api
```

La API se levanta sola en el puerto 4100 bajo `c8`; los reportes quedan en `qa/reports/`.
Variables opcionales: `DATABASE_URL`, `QA_API_PORT`, `QA_CIERRE_PORT`.

## Pruebas E2E

Requieren el entorno completo arriba (usan `http://localhost:3334`; crean datos).

```bash
docker compose -f docker-compose.yml -f docker-compose.ci.yml up -d --build --wait
qa/node_modules/.bin/playwright install chromium
npm --prefix qa run test:e2e
```

Reporte HTML con capturas en `qa/reports/playwright/`. Variables opcionales: `E2E_BASE_URL`,
`E2E_<ROL>_USER` y `E2E_<ROL>_PASSWORD`.

## DAST (OWASP ZAP)

Con el entorno completo arriba y **desechable** (el escaneo activo escribe datos y puede tumbar la API):

```bash
bash qa/zap/escanear.sh
```

En Docker Desktop definir `ZAP_RED=`, `ZAP_WEB_URL=http://host.docker.internal:3334` y
`ZAP_API_URL=http://host.docker.internal:4445`. Reportes en `qa/reports/zap/`.

## Rendimiento (Locust y Lighthouse)

Con el entorno completo arriba y **desechable** (crea datos):

```bash
pip install -r qa/performance/requirements.txt
bash qa/performance/medir.sh
```

Umbrales en `qa/performance/umbrales.json`; reportes en `qa/reports/perf/`.
Variables opcionales: `API_URL` y `WEB_URL`.

## Pipeline

`.github/workflows/pipeline-qa.yml` corre en cada PR y push a `qa`: SCA y API → SAST → E2E →
DAST y Rendimiento → Deploy. El job **Resumen del pipeline** falla si alguna etapa no pasa.
En `qa` el deploy espera la aprobación del environment `qa`; en un PR corre como ensayo.
Secretos: `SONAR_TOKEN` y `SNYK_TOKEN`.

## Pruebas no funcionales asistidas

`qa/manual/ejecutar.mjs` ejecuta CP-26 a CP-30 y CP-39 a CP-52 y deja las capturas en
`qa/evidencias/manuales/`. Requiere Chrome, Edge y Firefox instalados y un entorno **desechable**
(detiene el backend y crea datos). Variables: `API_URL`, `WEB_URL`, `BACKEND_CT`, `DB_CT`, `FIREFOX`.

## Casos de la planilla

`qa/casos/funcionales.spec.mjs` ejecuta CP-01 a CP-25 y CP-53 a CP-61 (entorno **desechable** recién
creado; un caso que falla es un resultado, no un error de la suite). Variables: `E2E_BASE_URL`,
`API_URL`, `DATABASE_URL`. Después, `python qa/casos/planilla.py` genera la planilla de ejecución.

```bash
qa/node_modules/.bin/playwright test -c qa/casos/playwright.config.mjs
```

## Verificación de hallazgos

`qa/hallazgos/verificar.mjs` confirma las sospechas del registro contra un entorno **desechable**
(escribe datos). Para el secreto por defecto, levantar el backend con `JWT_SECRET` vacío.
Variables: `API_URL`, `DB_CT`. El gráfico se genera con `python qa/hallazgos/grafico.py`
(requiere matplotlib).

## Carga de 200 usuarios y anexos

`bash qa/performance/carga_ers.sh` ejecuta la carga del ERS (informativa, entorno desechable); en
Actions, lanzar la etapa 6 a mano con `carga_ers`. Antes de versionar reportes de Locust, ejecutar
`python qa/performance/anonimizar.py <reportes .html o .zip>`. Capturas: `capturar_reportes.mjs`, copiado a
`qa/` para que encuentre sus dependencias.
