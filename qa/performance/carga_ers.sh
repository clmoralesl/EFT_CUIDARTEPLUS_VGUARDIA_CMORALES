#!/usr/bin/env bash
# Carga del ERS (NFR-PERF-3, issue #32): 200 usuarios, 10 por segundo, 5 minutos. INFORMATIVA.
# Usar solo contra un entorno desechable. Variables: API_URL, BACKEND_CT, DB_CT, USUARIOS, DURACION.
set -euo pipefail
cd "$(dirname "$0")/../.."
API_URL=${API_URL:-http://127.0.0.1:4445}
BACKEND_CT=${BACKEND_CT:-cuidarteplus-backend-et}
DB_CT=${DB_CT:-cuidarteplus-postgres-et}
OUT=qa/reports/perf-ers
mkdir -p "$OUT"
echo "contenedor,cpu,memoria" > "$OUT/recursos.csv"
(while true; do docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' "$BACKEND_CT" "$DB_CT" >> "$OUT/recursos.csv" || true; sleep 5; done) &
MONITOR=$!
trap 'kill $MONITOR 2>/dev/null || true' EXIT
locust -f qa/performance/locustfile.py --headless -u "${USUARIOS:-200}" -r 10 -t "${DURACION:-5m}" --host "$API_URL" \
  --csv "$OUT/locust" --html "$OUT/locust.html" --only-summary --exit-code-on-error 0
docker inspect -f 'reinicios={{.RestartCount}} activo={{.State.Running}} sin_memoria={{.State.OOMKilled}}' "$BACKEND_CT" | tee "$OUT/estado.txt"
