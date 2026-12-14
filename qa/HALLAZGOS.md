# Hallazgos

Los defectos se documentan, no se corrigen. El registro consolidado, con severidad y recomendación,
está en el informe (`docs/informe/ET_001V_GRUPO_6.docx`, apartado 6).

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

Comprobado con las pruebas de API (base desechable): sin token se crea un rol y se elimina un
usuario, y un paciente puede crear un administrador.
Incumple NFR-SEG-4.

## H-03 · La descarga de documentos no se audita

`GET /documentos/:id` no inserta en `auditoria`. Incumple RF-5.1 (revisión de código).

## H-04 · Eliminación física de registros

Exámenes, documentos, pacientes y usuarios se borran con `DELETE`. Incumple el criterio de
eliminación lógica de RF-3 (revisión de código).

## H-05 · La carga de archivos se procesa antes de verificar el rol

En `POST /documentos`, `upload.array` (multer, en memoria) se ejecuta antes de `requireRole`
(`BACKEND/src/routes/documentos.js`), por lo que una petición sin token llega a cargarse en
memoria (hasta 10 × 10 MB). Con las vulnerabilidades de denegación de servicio de multer 1.x
informadas por Snyk, aumenta el riesgo. Identificado por revisión de código; no se ha ejecutado.

## H-06 · El paciente no puede abrir un examen por id (error 500)

`GET /examenes/:id` con rol paciente agrega `AND em.paciente_id = $2` después de `GROUP BY`
(`BACKEND/src/routes/examenes.js`), lo que genera SQL inválido. Incumple RF-4.1. Comprobado con
las pruebas de API. La respuesta de error además devuelve el mensaje interno de la base.

## H-07 · Una petición multipart mal formada detiene la API (crítico)

Durante el escaneo activo de ZAP la API se cayó repetidamente (20 veces en una corrida) con
`Error: Unexpected end of form`: un error de `busboy` que `multer` 1.x no captura en
`POST /documentos`. El middleware se ejecuta antes de validar el rol (H-05). Con peticiones
sueltas armadas a mano no se logró reproducir (responden 500), por lo que no se afirma cuál es la
petición exacta que la provoca. Afecta la disponibilidad de todo el sistema.

## H-08 · El formulario de examen no alcanza el nivel de accesibilidad exigido (medio)

Lighthouse le da 88 puntos (umbral 90, CP-36): campos sin nombre accesible (`aria-input-field-name`,
`label`) y contraste insuficiente (`color-contrast`).

## H-09 · Sin conexión con la API, los mensajes inducen a error (medio)

Al buscar un RUT sin red se muestra "no se encuentra registrado" y se ofrece registrarlo; en el login
con el backend detenido se ve "Credenciales inválidas" (CP-45, CP-46).

## H-10 · El buscador por RUT no se puede usar en un móvil vertical (alto)

A 393 px de ancho el campo se reduce a pocos píxeles (CP-51).

## H-11 · El cierre de sesión no revoca el token (medio)

La API no tiene ruta de logout; el token sigue siendo válido hasta vencer (2 h). Incumple RF-1.2.

## H-12 · Sin TLS y contraseñas en texto plano (alto)

La API solo atiende HTTP (CP-26) y las contraseñas se guardan sin bcrypt. Incumple NFR-SEG-1 y NFR-SEG-2.

## H-14 · Eliminar un documento supera los 300 ms (bajo)

`DELETE /documentos/:id` usa `RETURNING *`, que devuelve el PDF completo desde la base (revisión de
código). Medido con PDF de 2 MB: p95 400 ms en CI y entre 310 y 770 ms en local. Incumple NFR-PERF-1.
El pipeline lo informa y solo falla si supera 1000 ms.

## H-13 · Escrituras de usuarios y roles responden 500 y no se auditan (alto)

`DELETE /usuarios/:id` y `POST`, `PUT` y `DELETE /roles` insertan `nombreUsuario` (texto) en
`auditoria.usuario_id` (numérico). Con token, el cambio se aplica, la respuesta es 500 y no queda
registro. Comprobado con `POST /roles` y en la carga de Locust. Incumple RF-5.1.
