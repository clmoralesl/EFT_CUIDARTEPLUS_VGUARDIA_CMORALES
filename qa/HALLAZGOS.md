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

## H-02 · Endpoints de usuarios y roles sin control de acceso (crítico)

- `DELETE /usuarios/:id` no verifica token ni rol (`BACKEND/src/routes/users.js`).
- `POST`, `PUT` y `DELETE /roles` no verifican token; `GET /roles` responde 200 sin token (comprobado).
- `POST /usuarios` exige token pero no rol admin, y acepta `rol_id`.

Las escrituras se identificaron **por revisión de código y no se han ejecutado**.
Incumple NFR-SEG-4.

## H-03 · La descarga de documentos no se audita

`GET /documentos/:id` no inserta en `auditoria`. Incumple RF-5.1 (revisión de código).

## H-04 · Eliminación física de registros

Exámenes, documentos, pacientes y usuarios se borran con `DELETE`. Incumple el criterio de
eliminación lógica de RF-3 (revisión de código).
