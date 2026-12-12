# SAST · ESLint: línea base

Fecha: 2026-12-12. Commit analizado: bc698a8. Reporte sin supresiones.

Total: 36 hallazgos

| Severidad | Regla | Nivel ESLint | Proyecto | Cantidad |
|---|---|---|---|---|
| Alta | security/detect-possible-timing-attacks | warning | BACKEND | 1 |
| Media | security/detect-unsafe-regex | warning | BACKEND | 3 |
| Media | security/detect-unsafe-regex | warning | FRONTEND | 2 |
| Media | react-hooks/exhaustive-deps | warning | FRONTEND | 3 |
| Baja | no-unused-vars | error | BACKEND | 4 |
| Baja | security/detect-object-injection | warning | BACKEND | 6 |
| Baja | no-unused-vars | error | FRONTEND | 16 |
| Baja | security/detect-object-injection | warning | FRONTEND | 1 |

| Severidad | Regla | Ubicación |
|---|---|---|
| Alta | security/detect-possible-timing-attacks | `BACKEND/src/routes/auth.js:21` |
| Media | security/detect-unsafe-regex | `BACKEND/src/validations/auth.js:32` |
| Media | security/detect-unsafe-regex | `BACKEND/src/validations/pacientes.js:8` |
| Media | security/detect-unsafe-regex | `BACKEND/src/validations/pacientes.js:99` |
| Media | security/detect-unsafe-regex | `FRONTEND/src/pages/auth/Register.jsx:29` |
| Media | react-hooks/exhaustive-deps | `FRONTEND/src/pages/examenes/MisResultados.jsx:30` |
| Media | react-hooks/exhaustive-deps | `FRONTEND/src/pages/pacientes/PacienteForm.jsx:19` |
| Media | react-hooks/exhaustive-deps | `FRONTEND/src/pages/pacientes/PacientesTabList.jsx:156` |
| Media | security/detect-unsafe-regex | `FRONTEND/src/validations/pacientes.js:10` |
| Baja | no-unused-vars | `BACKEND/src/app.js:8` |
| Baja | security/detect-object-injection | `BACKEND/src/middleware/validate.js:4` |
| Baja | no-unused-vars | `BACKEND/src/routes/documentos.js:53` |
| Baja | no-unused-vars | `BACKEND/src/routes/examenes.js:39` |
| Baja | security/detect-object-injection | `BACKEND/src/routes/examenes.js:365` |
| Baja | security/detect-object-injection | `BACKEND/src/routes/examenes.js:367` |
| Baja | no-unused-vars | `BACKEND/src/routes/pacientes.js:41` |
| Baja | security/detect-object-injection | `BACKEND/src/routes/pacientes.js:352` |
| Baja | security/detect-object-injection | `BACKEND/src/routes/pacientes.js:355` |
| Baja | security/detect-object-injection | `BACKEND/src/routes/pacientes.js:355` |
| Baja | no-unused-vars | `FRONTEND/src/components/RoleGuard.jsx:28` |
| Baja | security/detect-object-injection | `FRONTEND/src/lib/utils.js:251` |
| Baja | no-unused-vars | `FRONTEND/src/pages/auth/Register.jsx:1` |
| Baja | no-unused-vars | `FRONTEND/src/pages/examenes/MisResultados.jsx:45` |
| Baja | no-unused-vars | `FRONTEND/src/pages/examenes/MisResultados.jsx:71` |
| Baja | no-unused-vars | `FRONTEND/src/pages/pacientes/PacienteForm.jsx:5` |
| Baja | no-unused-vars | `FRONTEND/src/pages/pacientes/PacienteForm.jsx:6` |
| Baja | no-unused-vars | `FRONTEND/src/pages/pacientes/PacienteForm.jsx:12` |
| Baja | no-unused-vars | `FRONTEND/src/pages/pacientes/PacienteForm.jsx:12` |
| Baja | no-unused-vars | `FRONTEND/src/pages/pacientes/PacienteForm.jsx:47` |
| Baja | no-unused-vars | `FRONTEND/src/pages/pacientes/PacientesList.jsx:1` |
| Baja | no-unused-vars | `FRONTEND/src/pages/pacientes/PacientesList.jsx:1` |
| Baja | no-unused-vars | `FRONTEND/src/pages/pacientes/PacientesList.jsx:40` |
| Baja | no-unused-vars | `FRONTEND/src/pages/pacientes/PacientesTabCreate.jsx:1` |
| Baja | no-unused-vars | `FRONTEND/src/pages/pacientes/PacientesTabList.jsx:24` |
| Baja | no-unused-vars | `FRONTEND/src/pages/usuarios/UsuariosList.jsx:14` |
| Baja | no-unused-vars | `FRONTEND/src/pages/usuarios/UsuariosTabCreate.jsx:68` |

## Demostración local del bloqueo

Con un archivo temporal que agrega un error nuevo (código de salida 1):

```

BACKEND\src\demo-error-nuevo.js
  1:7  error  'sinUsar' is assigned a value but never used  no-unused-vars

✖ 1 problem (1 error, 0 warnings)

```
Sin el archivo, el código de salida es 0.

## Demostración del bloqueo en CI

PR desechable #20 (cerrado sin fusionar), con un archivo que agrega un error `no-unused-vars`:

- [Ejecución fallida](https://github.com/clmoralesl/EFT_CUIDARTEPLUS_VGUARDIA_CMORALES/actions/runs/49042374254): ESLint rechazó el error nuevo y el Quality Gate de SonarCloud también falló.
- [Ejecución en verde del PR #19](https://github.com/clmoralesl/EFT_CUIDARTEPLUS_VGUARDIA_CMORALES/actions/runs/49039863566): sin errores nuevos y Quality Gate aprobado.
