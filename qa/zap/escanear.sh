#!/usr/bin/env bash
# DAST con OWASP ZAP: baseline (pasivo) del frontend y escaneo activo autenticado de la API.
# El escaneo activo crea y modifica datos: usar SOLO contra un entorno desechable.
set -euo pipefail
cd "$(dirname "$0")/../.."

WEB_URL=${WEB_URL:-http://localhost:3334}
API_URL=${API_URL:-http://localhost:4445}
# Direcciones vistas desde el contenedor de ZAP (en Linux comparte la red del host)
ZAP_WEB_URL=${ZAP_WEB_URL:-$WEB_URL}
ZAP_API_URL=${ZAP_API_URL:-$API_URL}
RED=${ZAP_RED---network host}
IMAGEN=${ZAP_IMAGEN:-ghcr.io/zaproxy/zaproxy:stable}
API_CONTENEDOR=${API_CONTENEDOR:-cuidarteplus-backend-et}

# El escaneo activo puede tumbar la API (H-07): que Docker la reinicie y contar las caídas.
docker update --restart on-failure "$API_CONTENEDOR" >/dev/null

salida=qa/reports/zap
rm -rf "$salida" && mkdir -p "$salida"
cp qa/zap/rules.tsv "$salida/"
curl -fsS "$API_URL/openapi.json" -o "$salida/openapi.json"
node qa/zap/openapi.js "$salida/openapi.json" "$ZAP_API_URL"
token=$(curl -fsS "$API_URL/autenticacion/login" -H 'Content-Type: application/json' \
  -d "{\"nombre_usuario\":\"${ZAP_USER:-admin}\",\"password\":\"${ZAP_PASSWORD:-S1st3m@_S3gur0}\"}" |
  node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
chmod -R a+rwX "$salida" # ZAP corre con otro usuario

# En Git Bash hay que evitar que convierta las rutas del contenedor
export MSYS_NO_PATHCONV=1
volumen="$(pwd -W 2>/dev/null || pwd)/$salida:/zap/wrk"

# Corre ZAP desacoplado: en Docker Desktop la conexión de un "docker run" largo puede cortarse.
zap() {
  local id codigo
  id=$(docker run -d $RED -v "$volumen" "$@")
  docker logs -f "$id" || true
  until codigo=$(docker wait "$id"); do sleep 5; done
  docker rm "$id" >/dev/null
  return "$codigo"
}

# Primera versión no bloqueante: solo falla si un escaneo no genera su reporte.
zap "$IMAGEN" zap-baseline.py \
  -t "$ZAP_WEB_URL" -c rules.tsv -a -j -I -r baseline.html -J baseline.json || echo "::warning::ZAP baseline terminó con código $? (1 = alertas FAIL; 3 = error)"

zap -e ZAP_AUTH_HEADER_VALUE="Bearer $token" "$IMAGEN" zap-api-scan.py \
  -t openapi.json -f openapi -c rules.tsv -a -I -r api.html -J api.json \
  -z "-config scanner.maxScanDurationInMins=10 -config scanner.maxRuleDurationInMins=2" ||
  echo "::warning::ZAP API scan terminó con código $? (1 = alertas FAIL; 3 = error)"

caidas=$(docker inspect "$API_CONTENEDOR" --format '{{.RestartCount}}')
echo "$caidas" >"$salida/caidas-api.txt"
[ "$caidas" = 0 ] || echo "::warning::La API se cayó $caidas vez/veces durante el escaneo (H-07)"

test -s "$salida/baseline.json" && test -s "$salida/api.json"
