# Informe EFT · Apartados 1 y 2

## 1. Introducción y contexto del sistema

### 1.1 Empresa

CreaLab es una empresa especializada en soluciones tecnológicas para pymes. Desarrolla **Cuidarte+**, una plataforma para que clínicas y centros médicos gestionen pacientes y resultados de exámenes. Trata datos de salud, que la legislación chilena considera sensibles, por lo que la seguridad, la privacidad y el cumplimiento normativo condicionan todo su desarrollo.

### 1.2 Objetivos del sistema

1. Permitir a médicos registrar y buscar pacientes, y gestionar sus exámenes y documentos.
2. Permitir a pacientes consultar y descargar su información clínica.
3. Permitir a administradores gestionar usuarios y auditar las acciones.
4. Cumplir la normativa de protección de datos y los estándares de seguridad.
5. Ser accesible desde escritorio, tableta y móvil, con especial atención a las personas mayores.

### 1.3 Arquitectura

```mermaid
flowchart LR
  U["Navegador<br/>(admin · médico · paciente)"]
  subgraph D["Docker Compose · red cuidarteplus-network"]
    F["Frontend<br/>React 19 + Vite + MUI<br/>servido por nginx · :3334"]
    B["API REST<br/>Node.js + Express 4<br/>JWT · multer · yup · :4445"]
    P[("PostgreSQL 15 · :15443<br/>datos y documentos PDF")]
  end
  U -- "HTTP (descarga la SPA)" --> F
  U -- "HTTP + JSON, token Bearer" --> B
  B -- "SQL (pg)" --> P
```

Los documentos PDF se guardan como binario dentro de la base de datos (`documentos_examen`). El tráfico viaja por **HTTP sin TLS**, lo que incumple NFR-SEG-1.

### 1.4 Rol de la calidad, la seguridad y el cumplimiento legal

La **calidad** asegura que el sistema haga lo que el usuario necesita y lo haga bien; la **seguridad** protege la confidencialidad, integridad y disponibilidad de la información; el **cumplimiento legal** fija obligaciones que el sistema debe satisfacer aunque nadie las pida como función. Los tres se incorporan desde los requisitos y se verifican en cada iteración, porque corregir tarde un fallo sobre datos de salud tiene un costo que incluye el daño a las personas y la responsabilidad del prestador.

| Ejemplo observado en Cuidarte+ | Calidad | Seguridad | Cumplimiento legal |
|---|---|---|---|
| Contraseñas guardadas en texto plano | Incumple NFR-SEG-2 | Una fuga de la base expone todas las cuentas | Falta de diligencia en el cuidado de los datos (art. 11, Ley 19.628) |
| Eliminar usuarios o administrar roles no exige token | Incumple NFR-SEG-4 y RF-2.8 | Cualquiera puede borrar cuentas | Tratamiento no autorizado de datos (art. 4, Ley 19.628) |
| La descarga de documentos no se audita | Incumple RF-5.1 | No se puede reconstruir quién accedió | No permite demostrar la reserva de la ficha clínica (art. 13, Ley 20.584) |
| Flujo de acceso desde el paciente (búsqueda por RUT) | Mejora la usabilidad (NFR-USAB-4) | Reduce la exposición de listados | Favorece acotar el acceso a lo necesario |

Estos ejemplos provienen de revisión de código. La ejecución de pruebas que los confirma corresponde a los apartados 5 y 6.

## 2. Clasificación de requerimientos

Fuente: ERS v2.0 (24/06/2026). Cada requisito tiene una categoría principal: **F** funcional, **NF** no funcional, **S** seguridad, **N** normativo. Los identificadores `ALC`, `RES`, `INT` y `CA` son propios de este informe, para exigencias que el ERS redacta sin número.

**Cobertura:** un CP "asociado" significa que verifica el requisito total o parcialmente, no que la prueba se haya aprobado. Los CP son los de la planilla v11.

### 2.1 Requisitos funcionales

| ID | Descripción | Cat. | Casos de prueba |
|---|---|---|---|
| RF-1.1 | Autenticación con usuario y contraseña | F | CP-01, CP-02, CP-05 |
| RF-1.2 | Cierre de sesión y revocación de tokens | F | CP-04 |
| RF-2.1 | Registro rápido con rol paciente por defecto | F | CP-61 |
| RF-2.2 | Buscar un paciente para saber si está registrado | F | CP-53, CP-54, CP-55, CP-56 |
| RF-2.3 | Registrar paciente | F | CP-06, CP-07, CP-10, CP-54 |
| RF-2.4 | Editar paciente | F | CP-09 |
| RF-2.5 | Ver registro de paciente | F | CP-08 |
| RF-2.6 | Administrador ve los usuarios | F | **Sin cobertura** |
| RF-2.7 | Administrador edita usuarios y asigna roles | F | CP-21 |
| RF-2.8 | Administrador elimina usuarios | F | **Sin cobertura** |
| RF-3.1 | Médico registra un examen | F | CP-11, CP-12, CP-14, CP-59, CP-60 |
| RF-3.2 | Médico edita examen y documentos | F | CP-13 (solo datos; **documentos sin cobertura**) |
| RF-3.3 | Médico elimina examen o documentos | F | CP-15 (solo examen; **documentos sin cobertura**) |
| RF-4.1 | Paciente ve sus exámenes | F | CP-16, CP-17 |
| RF-4.2 | Paciente descarga sus documentos | F | CP-19 |
| RF-4.3 | Médico adjunta documentos (ver 2.6) | F | CP-18, CP-20, CP-57, CP-58 |
| RF-4.4 | Almacenamiento interno referenciado en la base | F | CP-18, CP-19, CP-37, CP-57 |
| RF-5.1 | Auditar acciones críticas, incluidas subida y descarga | F | CP-21, CP-22, CP-57 (**descarga sin cobertura**) |
| RB-1 | El paciente solo lee | F | CP-12, CP-16, CP-17 |
| RB-2 | El administrador tiene acceso completo | F | CP-10 (parcial) |
| RB-3 | El médico ve la información clínica de cualquier paciente | F | CP-08, CP-25 |
| ALC-1 | A los exámenes se llega desde el registro del paciente | F | CP-40 |
| ALC-2 | Carga de múltiples archivos | F | CP-57, CP-58, CP-59 |

### 2.2 Requisitos de seguridad

| ID | Descripción | Cat. | Casos de prueba |
|---|---|---|---|
| NFR-SEG-1 | TLS en todas las comunicaciones | S | CP-26 |
| NFR-SEG-2 | Contraseñas con bcrypt | S | CP-03 |
| NFR-SEG-3 | Cifrado de datos sensibles en reposo | S | **Sin cobertura** |
| NFR-SEG-4 | Control de acceso por rol en el backend | S | CP-17, CP-25, CP-56 |
| NFR-SEG-5 | Protección contra CSRF, XSS e inyección SQL; validación | S | CP-07, CP-20, CP-27, CP-28, CP-58 (**CSRF sin cobertura**) |
| NFR-SEG-6 | Gestión segura de logs | S | CP-21, CP-22 |
| NFR-SEG-7 | Respaldo y recuperación | S | CP-47 |
| NFR-SEG-9 | Sesión mediante JWT | S | CP-01, CP-02, CP-04, CP-05, CP-29, CP-44 |
| RES-4 | Contraseña: 12 caracteres, mayúsculas, minúsculas, número y símbolo | S | CP-61 |
| RES-5 | Hashing en el backend | S | CP-03 |
| RES-6 | Comunicaciones con TLS | S | CP-26 |
| RES-7 | Documentos fuertemente controlados | S | CP-17, CP-19 |
| INT-1 | JWT de corta vigencia y refresh token | S | CP-29 (expiración; **refresh token sin cobertura**) |

### 2.3 Requisitos normativos

| ID | Descripción | Cat. | Casos de prueba |
|---|---|---|---|
| NFR-SEG-8 | Cumplir la normativa de protección de datos personales | N | CP-30, CP-56 |

### 2.4 Requisitos no funcionales

| ID | Descripción | Cat. | Casos de prueba |
|---|---|---|---|
| NFR-PERF-1 | CRUD simple en menos de 300 ms | NF | CP-31, CP-32, CP-33, CP-34, CP-36 (ver 2.6), CP-37, CP-38 |
| NFR-PERF-2 | Página principal en menos de 2 s en móvil promedio | NF | CP-35 |
| NFR-PERF-3 | 200 usuarios concurrentes por defecto | NF | Carga de 200 usuarios (issue #32) |
| NFR-USAB-1 | Tipografía legible, contraste y controles grandes | NF | CP-39, CP-42, CP-43, CP-60 |
| NFR-USAB-2 | Flujos claros de registro y visualización | NF | **Sin cobertura** |
| NFR-USAB-3 | Ayuda contextual y errores amigables | NF | CP-41, CP-43, CP-46, CP-55 |
| NFR-USAB-4 | Primero el paciente, luego sus exámenes | NF | CP-40 |
| NFR-DIS-1 | Disponibilidad de 99,5 % mensual | NF | CP-44 a CP-47 (resiliencia; **el porcentaje no se mide**) |
| NFR-DIS-2 | Actualizaciones con ventana y migración segura | NF | **Sin cobertura** |
| NFR-COMPAT-1 | Dos últimas versiones de Chrome, Firefox, Safari y Edge | NF | CP-48, CP-49, CP-50 (**Safari y Edge sin cobertura**) |
| NFR-COMPAT-2 | Responsivo en móviles y tabletas | NF | CP-51, CP-52 |
| RES-1 | React, Express y PostgreSQL | NF | **Sin cobertura** (se verifica por inspección) |
| RES-2 | Documentos en almacenamiento interno referenciado | NF | CP-18, CP-19 |
| RES-3 | Múltiples tamaños de pantalla | NF | CP-50, CP-51, CP-52 |
| INT-2 | Colección Swagger con pruebas de los endpoints críticos | NF | **Sin cobertura** |
| INT-3 | Fuente mínima, ARIA, teclado y prueba con 5 adultos mayores | NF | CP-39, CP-42, CP-43 |
| CA-1 | Eliminación lógica con confirmación (criterio de RF-3) | NF | CP-15 (confirmación; **eliminación lógica sin cobertura**) |
| CA-2 | Subida y descarga en 10 s o menos (criterio de RF-4) | NF | CP-37 (subida; **descarga sin cobertura**) |

### 2.5 Cambios respecto del ERS v1.0

| Elemento | v1.0 | v2.0 |
|---|---|---|
| Alcance: exámenes | Carga y visualización de documentos | Se accede y registra navegando desde el paciente |
| Alcance: archivos | Sin mención de múltiples | La carga permite múltiples archivos |
| Buscar paciente | No existía | Nuevo RF-2.2 |
| Registrar, editar y ver paciente | RF-2.2 a 2.4 | RF-2.3 a 2.5 |
| Ver, editar y eliminar usuario | RF-2.5 a 2.7 | RF-2.6 a 2.8 |

### 2.6 Inconsistencias detectadas en la documentación

1. **RF-4.3 contradice el alcance.** RF-4.3 pide *un* documento por examen en PDF, DOC, PPT, JPG o PNG; el alcance pide varios archivos, y la aplicación acepta hasta 10, solo PDF. Los CP siguen el alcance y el código (CP-20 rechaza JPG y PNG). Se recomienda corregir RF-4.3.
2. **CP-23, CP-24 y CP-25 citan RF-5.2, RF-5.3 y RF-5.4**, que no aparecen en el texto del ERS v2.0, donde RF-5 solo tiene RF-5.1.
3. **CP-36** (accesibilidad) está asociado a NFR-PERF-1; corresponde a NFR-USAB-1.
4. **TLS** aparece escrito como "TSL".

## Matriz legal y trazabilidad

### Estado de vigencia (verificado en BCN Ley Chile el 12/12/2026)

- **Ley 19.628:** vigente en su texto anterior a la reforma.
- **Ley 20.584:** vigente; sus artículos 12 y 13 fueron modificados por la Ley 21.668 (28/05/2024).
- **Ley 21.719:** publicada el 13/12/2024, **rige desde el 15/10/2027**. La Ley 21.855 (23/11/2026) postergó la fecha original del 01/12/2026. Hoy no es exigible, pero se incluye para preparar la adecuación.

| Norma | Obligación (resumen) | Requisitos | Casos de prueba |
|---|---|---|---|
| Ley 19.628, arts. 4 y 10 | Tratar datos solo con autorización legal o consentimiento; los sensibles, con las excepciones del art. 10 | NFR-SEG-4, NFR-SEG-8 | CP-17, CP-30, CP-56 |
| Ley 19.628, art. 7 | Secreto de quienes tratan datos | NFR-SEG-4, RES-7 | CP-17, CP-25 |
| Ley 19.628, art. 9 | Usar los datos para su finalidad y mantenerlos exactos | RF-2.4, RF-3.2 | CP-09, CP-13 |
| Ley 19.628, art. 11 | Cuidar los datos con la debida diligencia | NFR-SEG-1, 2, 3, 5 y 7 | CP-03, CP-26, CP-27, CP-28, CP-47 |
| Ley 19.628, art. 12 | Informar al titular, modificar y eliminar sus datos | RF-2.4, RF-4.1 | CP-09, CP-16 |
| Ley 19.628, art. 23 | Indemnizar el daño por tratamiento indebido | NFR-SEG-8 | CP-30 |
| Ley 20.584, art. 12 | Ficha clínica con acceso, conservación, confidencialidad y autenticidad de los cambios; es dato sensible | RF-3.1, RF-3.2, RF-5.1, NFR-SEG-6 | CP-11, CP-13, CP-22 |
| Ley 20.584, art. 13 | Conservar la ficha al menos 15 años | CA-1, NFR-SEG-7 | CP-15, CP-47 (**el plazo sin cobertura**) |
| Ley 20.584, art. 13 | Sin acceso para terceros ajenos a la atención, ni para personal no vinculado a ella | NFR-SEG-4, RB-3 | CP-17, CP-56 |
| Ley 20.584, art. 13 | Entregar la información de la ficha al titular que la solicite | RF-4.1, RF-4.2 | CP-16, CP-19 |
| Ley 21.719 (arts. de la 19.628 reformada), art. 3 | Principios: licitud, finalidad, proporcionalidad, calidad, responsabilidad, seguridad, transparencia, entre otros | NFR-SEG-8 | CP-30 |
| Art. 14 bis | Deber de secreto y confidencialidad | NFR-SEG-4 | CP-17 |
| Art. 14 quáter | Protección desde el diseño y por defecto | NFR-SEG-4, NFR-SEG-8 | CP-05, CP-56 |
| Art. 14 quinquies | Medidas de seguridad: confidencialidad, integridad, disponibilidad y resiliencia | NFR-SEG-1 a 7 | CP-03, CP-26, CP-27, CP-47 |
| Art. 14 sexies | Reportar vulneraciones de seguridad a la Agencia | Sin requisito en el ERS | **Sin cobertura** |
| Art. 15 ter | Evaluación de impacto en protección de datos | Sin requisito en el ERS | **Sin cobertura** |
| Art. 16 bis | Datos de salud: solo para fines de las leyes sanitarias, con las reglas de consentimiento | NFR-SEG-8 | CP-30 (**consentimiento sin cobertura**) |

### Observaciones para el diseño de pruebas

- **RB-3 frente al art. 13 de la Ley 20.584:** el ERS permite que un médico vea la información de cualquier paciente; la ley restringe el acceso al personal vinculado a la atención. Es un riesgo de cumplimiento del propio requisito.
- **Conservación frente a borrado:** la aplicación elimina físicamente exámenes, documentos y pacientes, lo que choca con CA-1 y con la conservación de 15 años.
- **Vacíos a cubrir en los apartados 3 y 4:** RF-2.6, RF-2.8, NFR-SEG-3, NFR-PERF-3, descarga auditada, control de acceso de usuarios y roles, y los marcados arriba como sin cobertura.
