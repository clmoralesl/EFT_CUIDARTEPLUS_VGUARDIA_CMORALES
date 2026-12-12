# Hallazgos

Los defectos se documentan, no se corrigen.

## H-01 · Puerto del frontend inconsistente (3333 / 3334)

| Fuente | Puerto |
|---|---|
| `.env.example` (`PORT_FRONTEND`) | 3334 |
| `README.md`, línea 33 | 3334 |
| `README.md`, línea 39 | 3333 |
| `docker-compose.yml`, `FRONTEND_URL` y `ports` (valor por defecto) | 3333 |

**Impacto:** sin `.env`, el frontend queda en 3333 y no en el puerto documentado.

**Mitigación en CI:** `docker-compose.ci.yml` usa 3334 por defecto, sin tocar el compose base.
