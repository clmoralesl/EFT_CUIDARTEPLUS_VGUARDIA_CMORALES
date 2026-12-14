# Informe EFT · Apartados 6, 7 y 8

## 6. Resultados y hallazgos

### 6.1 Resumen de la ejecución

- **Casos de prueba:** 64 ejecutados (61 iniciales y 3 agregados durante la ejecución), 47 aprobados, 17 fallados, 0 bloqueados. Los 19 casos manuales asistidos tienen revisión humana pendiente.
- **Pruebas automatizadas:** 72 de API (54 pasan, 18 defectos conocidos, 68,8 % de líneas cubiertas) y 16 E2E (13 pasan, 3 defectos conocidos).
- **Análisis:** ESLint, 36 hallazgos en la línea base; Snyk, 27 vulnerabilidades en el backend y 67 en el frontend en el primer análisis; ZAP, sin alertas de nivel FAIL.
- **Rendimiento:** con 20 usuarios, el control del pipeline cumple salvo el borrado de documentos (R-27). Con 200 usuarios y las 32 operaciones de la API, ninguna medición cumple (p95 global 4,7 s; `10-carga-200.md`). La accesibilidad del formulario de examen queda en 88 de 90.

### 6.2 Sospechas verificadas

Verificadas el 13-12-2026 en un entorno desechable con `qa/hallazgos/verificar.mjs`; salida en `qa/hallazgos/resultados.json`. Ninguna se descartó.

| ID | Sospecha | Resultado | Evidencia |
|---|---|---|---|
| V-1 | Contraseñas en texto plano | Confirmado | La columna `usuarios.contrasena` coincide con la clave escrita; 0 filas con hash bcrypt |
| V-2 | Registro con 6 caracteres | Confirmado | `POST /autenticacion/registro` con `abc123` responde 201 |
| V-3 | JWT no revocado | Confirmado | No existe `/autenticacion/logout` (404) y el token sigue respondiendo 200 |
| V-4 | Subida sin transacción | Confirmado | Con un fallo provocado en el segundo PDF: respuesta 500, 1 documento guardado, 0 registros de auditoría |
| V-5 | Secreto JWT por defecto | Confirmado | Sin `JWT_SECRET`, un token firmado con `inseguro` obtiene 200 en `GET /usuarios` |
| V-6 | CORS abierto | Confirmado | Preflight desde un origen ajeno: `Access-Control-Allow-Origin: *` |

### 6.3 Registro único de hallazgos

Severidad según la escala del apartado 3.8; seguridad clasificada con OWASP Top 10:2025 y calidad con ISO/IEC 25010:2023. Las evidencias `NN-*.md` están en `qa/evidencias/`, los `CP` en la planilla de casos de prueba de CuidartePlus y `H-nn` en `qa/HALLAZGOS.md`. «—» indica que no se identificó un requisito o una norma directamente afectados.

| ID | Descripción | Severidad | Categoría | Requisito | Ley | Evidencia | Recomendación |
|---|---|---|---|---|---|---|---|
| R-01 | Usuarios y roles sin control de acceso: se borran cuentas y se crean roles sin token; un paciente crea un administrador (H-02) | Crítica | A01 Control de acceso roto | NFR-SEG-4, RF-2.8 | 19.628 arts. 4, 7 y 11; 20.584 art. 13 | CP-25; `qa/api/control-acceso.test.mjs` | Middleware único de autenticación y rol en todas las rutas; denegar por defecto |
| R-02 | Una petición multipart mal formada detiene la API (H-07) | Crítica | A10 Manejo de condiciones excepcionales | NFR-DIS-1, NFR-SEG-5 | 19.628 art. 11 | `06-dast.md`, `caidas-api.txt` | Actualizar multer a 2.x, manejar errores y validar el rol antes de leer el cuerpo |
| R-03 | La API solo atiende HTTP: credenciales y datos de salud viajan en claro (H-12) | Alta | A04 Fallos criptográficos | NFR-SEG-1, RES-6 | 19.628 art. 11 | CP-26 | Terminar TLS en un proxy inverso, redirigir a HTTPS y activar HSTS |
| R-04 | Contraseñas guardadas en texto plano (H-12) | Alta | A04 Fallos criptográficos | NFR-SEG-2, RES-5 | 19.628 art. 11 | V-1; CP-03 | bcrypt o Argon2id; migrar las claves existentes y forzar su cambio |
| R-05 | Secreto JWT débil por defecto: sin `JWT_SECRET` el código usa `inseguro` y se puede firmar un token de administrador; compose y README publican además valores conocidos | Alta | A07 Fallos de autenticación | NFR-SEG-9 | 19.628 art. 11 | V-5; `README.md`, `docker-compose.yml` | Sin valor por defecto: la API no arranca si falta; secreto nuevo en un gestor de secretos |
| R-06 | Eliminación física de exámenes, documentos, pacientes y usuarios (H-04) | Alta | A06 Diseño inseguro | CA-1, RF-3.3 | 20.584 art. 13 (conservación de 15 años) | Revisión de código | Borrado lógico con autor y fecha; política de conservación |
| R-07 | Carga de archivos en memoria antes de verificar el rol; validación solo del mimetype; sin vínculo entre documento y paciente del examen (H-05) | Alta | A06 Diseño inseguro | NFR-SEG-5, RF-4.3 | 19.628 art. 11; 20.584 art. 12 | CP-18, CP-20, CP-63 | Autorizar primero, verificar la firma del archivo y que el paciente sea el del examen |
| R-08 | Dependencias con vulnerabilidades críticas y altas (multer, axios, react-router y otras) | Alta | A03 Fallos en la cadena de suministro | NFR-SEG-5 | 19.628 art. 11 | `03-sca-snyk.md` | Actualizar antes del 2027-01-31, cuando vencen las excepciones |
| R-09 | El paciente recibe error 500 al abrir su examen y la respuesta muestra el mensaje de la base (H-06) | Alta | A10 Manejo de condiciones excepcionales | RF-4.1 | 20.584 art. 13; 19.628 art. 12 | CP-16 | Corregir la consulta SQL y devolver errores genéricos |
| R-10 | El buscador por RUT no se puede usar en un móvil vertical (H-10) | Alta | ISO 25010: capacidad de interacción | NFR-COMPAT-2, RES-3 | — | CP-51 | Apilar el campo y los botones en pantallas angostas |
| R-25 | Las escrituras de `/roles` y `DELETE /usuarios` con token aplican el cambio, responden 500 y no quedan auditadas (H-13) | Alta | A09 Fallos de registro y alerta | RF-2.8, RF-5.1, NFR-SEG-6 | 19.628 art. 11; 20.584 art. 13 | `10-carga-200.md`; `locustfile.py` | Guardar el id del usuario en la auditoría y hacer cambio y registro en una transacción |
| R-11 | CORS abierto a cualquier origen | Media | A02 Mala configuración de seguridad | NFR-SEG-5 | 19.628 art. 11 | V-6; `06-dast.md` | Permitir solo el origen del frontend |
| R-12 | El cierre de sesión no revoca el token; además se guarda en `localStorage` (H-11) | Media | A07 Fallos de autenticación | RF-1.2, NFR-SEG-9, INT-1 | 19.628 art. 11 | V-3; CP-04 | Tokens cortos con refresh token revocable y ruta de logout |
| R-13 | El registro acepta contraseñas de 6 caracteres | Media | A07 Fallos de autenticación | RF-2.1, RES-4 | 19.628 art. 11 | V-2; CP-61 | Aplicar la política de 12 caracteres en API y formulario |
| R-14 | La subida de varios documentos no es transaccional: un fallo deja archivos guardados y sin auditar | Media | A10 Manejo de condiciones excepcionales | RF-4.3, RF-5.1 | 20.584 art. 12 | V-4 | Insertar documentos y auditoría en una sola transacción |
| R-15 | La descarga de documentos no se audita (H-03) | Media | A09 Fallos de registro y alerta | RF-5.1, NFR-SEG-6 | 20.584 arts. 12 y 13 | CP-22 | Registrar usuario, documento y fecha en cada descarga |
| R-16 | `/files/documentos` se publica sin sesión | Media | A01 Control de acceso roto | NFR-SEG-4, RES-7 | 19.628 art. 7 | CP-05, CP-64 | Eliminar la carpeta pública |
| R-17 | Sin conexión, los mensajes dicen que el paciente no existe o que las credenciales son inválidas (H-09) | Media | ISO 25010: fiabilidad | NFR-USAB-3 | — | CP-45, CP-46 | Distinguir error de red de respuesta de negocio |
| R-18 | Texto pequeño, contraste insuficiente y campos sin nombre accesible (H-08) | Media | ISO 25010: capacidad de interacción | NFR-USAB-1, INT-3 | — | CP-36, CP-39 | Tamaño mínimo de 14 px, contraste 4,5:1 y etiquetas |
| R-19 | Se llega a exámenes sin pasar por el paciente, y el paciente abre la vista del buscador | Media | A01 Control de acceso roto | ALC-1, NFR-USAB-4, RF-2.2 | 19.628 art. 10 | CP-40, CP-56 | Quitar el menú directo y proteger la ruta `/pacientes` por rol |
| R-20 | No se valida el dígito verificador del RUT | Media | ISO 25010: adecuación funcional | RF-2.3 | 19.628 art. 9 (exactitud) | CP-07 | Validar el dígito en API y formulario |
| R-21 | Funciones incompletas: el médico no elimina exámenes, la auditoría no tiene filtros, no se registra sin estado civil ni grupo sanguíneo y el límite de 10 archivos responde 500 | Media | ISO 25010: adecuación funcional | RF-2.3, RF-3.3, RF-4.3 | — | CP-06, CP-15, CP-24, CP-58 | Ajustar la API al ERS y devolver errores 4xx claros |
| R-26 | Con 200 usuarios los tiempos superan los umbrales: login 12 s, descarga 16 s y subida de 3 PDF 49 s (p95) | Media | ISO 25010: eficiencia de desempeño | NFR-PERF-1, NFR-PERF-3, CA-2 | — | `10-carga-200.md`; `reportes/locust-200-usuarios.html` | Medir en un entorno similar a producción, paginar listados y sacar los documentos de la memoria de la API |
| R-22 | El frontend no envía CSP, protección contra incrustación ni `X-Content-Type-Options`; la API expone tecnología y detalles de error | Baja | A02 Mala configuración de seguridad | NFR-SEG-5 | — | `06-dast.md` | Cabeceras en nginx y `helmet` en la API |
| R-23 | Un nombre de archivo sin sanitizar llega a `Content-Disposition` | Baja | A05 Inyección | NFR-SEG-5 | — | CP-28 (`qa/api`) | Codificar el nombre según RFC 6266 |
| R-24 | El puerto del frontend difiere entre README, compose y `.env` (H-01) | Baja | ISO 25010: mantenibilidad | — | — | `qa/HALLAZGOS.md` | Unificar en 3334 |
| R-27 | Eliminar un documento tarda más de 300 ms: el borrado devuelve el PDF completo desde la base (H-14) | Baja | ISO 25010: eficiencia de desempeño | NFR-PERF-1 | — | Pipeline del PR 33 (p95 400 ms) | Devolver solo el id (`RETURNING id`) |

**Gráfico 1. Hallazgos por severidad** (Crítica: 2, Alta: 9, Media: 12, Baja: 4; total 27)

![Hallazgos por severidad](img/severidad.png)

### 6.4 Análisis de las alertas de OWASP ZAP

| Alerta | Dónde | Análisis |
|---|---|---|
| Cross-Domain Misconfiguration | API | Real: cualquier sitio puede llamar a la API. Lo atenúa que el token viaja en cabecera y no en cookie |
| HTTP Only Site | API | Real en este despliegue: no hay TLS |
| CSP Header Not Set | Frontend | Real: amplía el impacto de un XSS, con el token guardado en el navegador |
| Missing Anti-clickjacking Header | Frontend | Real: la aplicación se puede incrustar en otro sitio |
| Sub Resource Integrity Attribute Missing | Frontend | Aceptada, riesgo bajo: hojas de Google Fonts que no admiten SRI |

Durante el escaneo activo la API se cayó repetidamente por una petición multipart mal formada (R-02). Las reglas por rol no las detecta ZAP y se probaron aparte.

### 6.5 Rendimiento

| Indicador | 20 usuarios (control) | 200 usuarios (ERS) |
|---|---|---|
| Duración | 1 minuto | 5 minutos |
| Operaciones de la API | 32 | 32 |
| Cumplimiento de umbrales | Cumple en integración continua, salvo el borrado de documentos | No cumple ninguna de las 33 mediciones |
| Subida de 3 PDF (p95) | 0,33 s | 49 s |
| Descarga de un documento (p95) | 0,12 s | 16 s |
| Inicio de sesión (p95) | 0,07 s | 12 s |

Con 200 usuarios el p95 global fue de 4,7 s. Los valores de 20 usuarios corresponden a integración continua y los de 200 a un equipo local (16 CPU, 8 GB), por lo que no son directamente comparables. Con 200 usuarios se cortaron además 27 conexiones; la API no se reinició.

### 6.6 Capturas de las pruebas

![CP-03. Contraseña almacenada en texto plano](../../qa/evidencias/casos/CP-03.png)

![CP-26. Inicio de sesión sin TLS](../../qa/evidencias/manuales/CP-26.png)

![CP-30. Accesos de un paciente a datos ajenos y error 500 en su propio examen](../../qa/evidencias/manuales/CP-30.png)

![CP-56. El paciente abre el buscador de pacientes](../../qa/evidencias/casos/CP-56.png)

![CP-40. Acceso directo a los exámenes](../../qa/evidencias/manuales/CP-40-acceso-directo.png)

![CP-61. Cuenta creada con una contraseña débil](../../qa/evidencias/casos/CP-61.png)

![CP-45. Sin conexión, informa que el paciente no existe](../../qa/evidencias/manuales/CP-45.png)

![CP-46. Mensaje con el backend detenido](../../qa/evidencias/manuales/CP-46.png)

![CP-51. Campo de búsqueda colapsado en un móvil vertical](../../qa/evidencias/manuales/CP-51-iphone14pro-ficha.png)

![CP-57. Carga de varios documentos](../../qa/evidencias/casos/CP-57.png)

### 6.7 Capturas de las herramientas

![Etapas del pipeline en GitHub Actions](../../qa/evidencias/herramientas/pipeline-etapas.png)

![Flujo del pipeline aprobado](../../qa/evidencias/herramientas/pipeline.png)

![SonarCloud: análisis del código de la aplicación (rama main, sin cambios en la aplicación)](../../qa/evidencias/herramientas/sonarcloud.png)

SonarCloud reporta 8 problemas de seguridad (calificación E), 22 de fiabilidad (C), 121 de mantenibilidad (A) y 12,2 % de duplicación en 11 mil líneas. La calificación E confirma que la seguridad es el punto más débil; la cobertura no se muestra en esta rama y se mide con las pruebas de API.

![ESLint: 36 hallazgos de la línea base](../../qa/evidencias/herramientas/eslint.png)

![Snyk: resumen del primer análisis, generado desde su reporte JSON](../../qa/evidencias/herramientas/snyk.png)

![Cobertura de las pruebas de API: 68,8 % de líneas](../../qa/evidencias/herramientas/cobertura-api.png)

![OWASP ZAP: escaneo activo de la API](../../qa/evidencias/herramientas/zap-api.png)

![OWASP ZAP: escaneo pasivo del frontend](../../qa/evidencias/herramientas/zap-frontend.png)

![Lighthouse: rendimiento del buscador de pacientes](../../qa/evidencias/herramientas/lighthouse-buscador.png)

![Lighthouse: rendimiento del inicio en móvil](../../qa/evidencias/herramientas/lighthouse-inicio-movil.png)

![Lighthouse: accesibilidad del formulario de examen (88 puntos, 24 de 27 auditorías)](../../qa/evidencias/herramientas/lighthouse-accesibilidad.png)

## 7. Propuesta de mejora

### 7.1 Priorización por riesgo y esfuerzo

El orden pone primero el mayor riesgo y, a igual riesgo, el menor esfuerzo. El esfuerzo es una estimación relativa: bajo (hasta 1 día), medio (2 a 5 días), alto (más de 5 días).

| Prioridad | Mejora | Hallazgos | Riesgo | Esfuerzo | Plazo |
|---|---|---|---|---|---|
| 1 | Autenticación y rol en todas las rutas | R-01, R-16, R-19 | Crítico | Medio | Inmediato |
| 2 | Actualizar multer y manejar sus errores; autorizar antes de leer archivos | R-02, R-07 | Crítico | Medio | Inmediato |
| 3 | Secreto JWT obligatorio y CORS restringido | R-05, R-11 | Alto | Bajo | Inmediato |
| 4 | bcrypt, migración de claves y política de 12 caracteres | R-04, R-13 | Alto | Bajo | Inmediato |
| 5 | TLS con proxy inverso y cabeceras de seguridad | R-03, R-22 | Alto | Medio | Antes de producción |
| 6 | Actualizar dependencias | R-08 | Alto | Medio | Antes de producción |
| 7 | Corregir la consulta del examen del paciente y la auditoría de usuarios y roles | R-09, R-25 | Alto | Bajo | Antes de producción |
| 8 | Buscador usable en móvil | R-10 | Alto | Bajo | Antes de producción |
| 9 | Borrado lógico y política de conservación | R-06 | Alto | Alto | Antes de producción |
| 10 | Transacción en la subida y auditoría de descargas | R-14, R-15 | Medio | Bajo | Siguiente iteración |
| 11 | Sesión revocable con refresh token | R-12 | Medio | Alto | Siguiente iteración |
| 12 | Accesibilidad, mensajes de error, validación de RUT y funciones pendientes | R-18, R-17, R-20, R-21 | Medio | Medio | Siguiente iteración |
| 13 | Codificar nombres de archivo, unificar puertos y no devolver el PDF al borrar | R-23, R-24, R-27 | Bajo | Bajo | Cuando se toque el módulo |
| 14 | Rendimiento con 200 usuarios: paginación, almacenamiento de documentos y nueva medición | R-26 | Medio | Alto | Antes de producción |

### 7.2 Plan de mantenimiento

| Tipo | Actividades | Frecuencia o disparador | Responsable | Indicador |
|---|---|---|---|---|
| **Correctivo** | Corregir los hallazgos según 7.1; cada corrección convierte su `it.fails` o `test.fail` en una prueba normal | Crítico: 48 horas; alto: 2 semanas; medio: siguiente iteración | Desarrollo | 0 críticos y altos abiertos antes de producción |
| **Preventivo · dependencias** | Análisis Snyk, actualización de versiones y revisión de excepciones | En cada PR; revisión mensual; las excepciones vencen el 2027-01-31 | Desarrollo | 0 vulnerabilidades altas o críticas sin excepción vigente |
| **Preventivo · regresión** | Pipeline completo (SCA, API, SAST, E2E, DAST, rendimiento) como control obligatorio | En cada PR y push a `qa` | QA | Pipeline aprobado; la cobertura no baja de 68,8 % |
| **Preventivo · respaldos** | `pg_dump` cifrado, copia fuera del servidor y prueba de restauración | Respaldo diario; restauración mensual | Operaciones | Restauración verificada; pérdida máxima de 24 horas |
| **Preventivo · auditoría** | Revisar registros de acceso, cuentas y roles; alertar accesos anómalos | Semanal; cuentas cada trimestre | Administrador y responsable de seguridad | Acciones críticas auditadas al 100 % |
| **Adaptativo · legal** | Preparar la Ley 21.719: registro de tratamientos, consentimiento, notificación de brechas y evaluación de impacto | Plan durante 2027; rige desde el 15-10-2027 | Responsable de datos | Brechas de la matriz legal cerradas |
| **Adaptativo · plataforma** | Actualizar Node, PostgreSQL, imágenes base y navegadores soportados | Semestral o por fin de soporte | Operaciones | Ningún componente sin soporte |
| **Perfectivo** | Accesibilidad y usabilidad para adultos mayores, filtros de auditoría, rendimiento y refresh token | Por iteración, según uso y opinión de usuarios | Desarrollo y UX | Lighthouse ≥ 90; p95 < 300 ms |

La frecuencia, los responsables y los plazos son propuestos; CreaLab debe aprobarlos.

## 8. Conclusiones

### 8.1 Calidad

Las funciones principales operan: 47 de 64 casos aprueban y el rendimiento cumple con la carga ligera de 20 usuarios, pero no con los 200 que exige el ERS (NFR-PERF-3), medidos en un equipo local que no equivale a producción. Los incumplimientos se concentran en validaciones, manejo de errores, accesibilidad y uso en móvil. El pipeline permite detectar regresiones nuevas sin ocultar los defectos conocidos.

### 8.2 Seguridad

La versión evaluada **no está en condiciones de pasar a producción**: hay 2 hallazgos críticos y 9 altos abiertos, y el criterio de salida exige cero. Mejoró respecto de la versión anterior (la búsqueda por RUT ya exige rol), pero persisten el control de acceso incompleto, las contraseñas en claro y la falta de TLS.

### 8.3 Cumplimiento normativo

Con la evidencia reunida, el sistema no demuestra la diligencia que pide el artículo 11 de la Ley 19.628 ni la reserva y conservación de la ficha clínica de los artículos 12 y 13 de la Ley 20.584. Los principales riesgos son el acceso sin autorización, la falta de auditoría de descargas y el borrado físico. La Ley 21.719 aún no es exigible (rige desde el 15-10-2027), pero conviene adecuarse desde ahora. Este análisis es técnico y no reemplaza una revisión jurídica.

### 8.4 Recomendación

Aplicar las prioridades 1 a 4 antes de cualquier uso con datos reales, completar la 5 a la 9 antes de producción y repetir las pruebas sobre la versión corregida.
