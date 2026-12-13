#!/usr/bin/env bash
# Rendimiento (issue #9): carga con Locust, mediciones en el navegador y verificación de umbrales.
# Crea y borra datos: usar solo contra un entorno desechable.
set -euo pipefail
cd "$(dirname "$0")/../.."
API_URL=${API_URL:-http://127.0.0.1:4445}
mkdir -p qa/reports/perf
# El navegador se mide primero, con los datos del dump; la carga llena la base.
node qa/performance/navegador.mjs
locust -f qa/performance/locustfile.py --headless -u 20 -r 5 -t 1m --host "$API_URL" \
  --csv qa/reports/perf/locust --html qa/reports/perf/locust.html --only-summary --exit-code-on-error 0
python qa/performance/check_umbrales.py
