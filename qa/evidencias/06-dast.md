# DAST con OWASP ZAP (issue #8)

`bash qa/zap/escanear.sh` ejecuta el baseline (pasivo) sobre el frontend y el API scan (activo)
**autenticado como admin** sobre la API. Primera versión no bloqueante. Ejecución local del
12-12-2026 en un entorno aislado. Ambos escaneos: **0 alertas FAIL** (sin inyección SQL, XSS,
comandos ni path traversal detectados). Reportes HTML: artefacto `reporte-zap` en CI.

## Alertas High y Medium

No hubo alertas High.

| Alerta (ZAP) | Dónde | Análisis |
|---|---|---|
| Cross-Domain Misconfiguration (10098) | API | **Real.** `Access-Control-Allow-Origin: *` permite que cualquier sitio llame a la API. Riesgo atenuado porque el token va en cabecera y no en cookie. Restringir al origen del frontend. |
| HTTP Only Site (10106) | API | **Real en este despliegue**: no hay TLS (NFR-SEG-1). Esperable en el entorno de prueba; en producción exigir HTTPS. |
| CSP Header Not Set (10038) | Frontend | **Real.** nginx no envía CSP; amplía el impacto de un XSS (el token está en el navegador). |
| Missing Anti-clickjacking Header (10020) | Frontend | **Real.** La aplicación se puede incrustar en un iframe de otro sitio. |
| Sub Resource Integrity Attribute Missing (90003) | Frontend | **Aceptado / bajo.** Son las hojas de Google Fonts, cuyo contenido cambia según el navegador y no admite SRI. Alternativa: alojar las fuentes. |

## Otras observaciones

- **Caída de la API durante el escaneo** (H-07): el script la configura para reiniciarse y cuenta las
  caídas (`caidas-api.txt`). Las caídas pueden hacer que algunas peticiones no lleguen a analizarse.
- Baja: `X-Powered-By: Express`, versión de nginx en `Server`, falta `X-Content-Type-Options`,
  errores 500 con detalle interno (`POST /roles`).
- Los 4xx y "Unexpected Content-Type" provienen de las entradas inválidas del propio escaneo.

## Rutas que faltan en `openapi.json`

`GET /pacientes/buscar/rut/{rut}`, `POST /auditoria`, `POST /roles`, `GET` y `PUT /roles/{id}`.
`qa/zap/openapi.js` las agrega al contrato que escanea ZAP. La carga múltiple (`documentos`) sí está.

## Limitaciones

- Los `DELETE` se excluyen para no borrar las cuentas que usa el escaneo (cubiertos en las pruebas de API).
- La regla de XSS en DOM está desactivada: abre navegadores y no aplica a una API JSON.
- El frontend se analiza sin sesión (solo la pantalla de acceso y sus recursos).
- En el equipo local, la memoria de Docker no alcanzó para el rastreador AJAX (`-j`): la tabla del
  frontend es de un baseline sin él. En CI se ejecuta con `-j`.
