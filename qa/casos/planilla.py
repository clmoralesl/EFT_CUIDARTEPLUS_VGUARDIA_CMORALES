"""Genera la planilla de ejecución a partir de la v11 (issue #12). Uso: python qa/casos/planilla.py
Lee qa/reports/casos.json (casos automatizados) y la tabla de qa/evidencias/08-pruebas-manuales.md."""

import json
import re
from collections import Counter
from copy import copy

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill

ORIGEN = "docs/casos-de-prueba/Casos_de_prueba_CuidartePlus_FINAL_v11.xlsx"
DESTINO = "qa/casos/Casos_de_prueba_CuidartePlus_ejecucion_v12.xlsx"
FECHA = "13-12-2026"
AUTO = "Claude Code (automatizado)"
ASISTIDO = "Claude Code (manual asistido); revisión pendiente: clmoralesl"
NUEVAS = ["RESULTADO OBTENIDO", "ESTADO", "EJECUCIÓN", "EVIDENCIA", "FECHA", "EJECUTOR"]

# Qué se observó en los casos funcionales que fallan o que pasan con observación
FALLAS = {
    "CP-03": "La contraseña está guardada en texto plano (H-12)",
    "CP-06": "Con los campos obligatorios no registra: la API exige estado civil y grupo sanguíneo",
    "CP-07": "Acepta un RUT con dígito verificador erróneo",
    "CP-15": "El médico no tiene opción de eliminar; solo el administrador (RF-3.3)",
    "CP-24": "La vista de auditoría no tiene búsqueda ni filtros (RF-5.3)",
    "CP-56": "El paciente abre la vista /pacientes",
    "CP-58": "No guarda nada, pero no informa el máximo de 10 archivos (la API responde 500)",
    "CP-61": "Registra una contraseña de 7 caracteres",
}
OBSERVACIONES = {"CP-17": "No expone datos y avisa 'No autorizado'; además muestra un error de la base (H-06)"}
# Rendimiento: ver qa/evidencias/07-rendimiento.md (medición local)
RENDIMIENTO = {
    "CP-31": "p95 de crear paciente: 40 ms (umbral 300)",
    "CP-32": "Puntaje 100, LCP 646 ms, ficha 740 ms",
    "CP-33": "p95 de editar paciente: 43 ms (umbral 300)",
    "CP-34": "p95 de eliminar paciente: 40 ms (umbral 300)",
    "CP-35": "LCP móvil 1891 ms, CLS 0,001",
    "CP-36": "Accesibilidad 88 (umbral 90) (H-08)",
    "CP-37": "p95 de subir 1 y 3 PDF: 210 y 570 ms (umbral 5000)",
    "CP-38": "Cambio de vista más lento: 237 ms, sin errores",
}
CASOS_NUEVOS = [
    ("CP-62", "Rechazo de un PDF de más de 10 MB", "NFR-SEG-5", "Seguridad / Validación", "PDF de 10 MB + 1 byte",
     "Enviar el archivo a POST /documentos", "La API rechaza y no guarda nada", "Rechazado sin guardar", "Pasa"),
    ("CP-63", "Rechazo de un archivo falso declarado como PDF", "RF-4.3 / NFR-SEG-5", "Seguridad / Validación",
     "Archivo de texto con mimetype application/pdf", "Enviar el archivo a POST /documentos",
     "La API valida el contenido y lo rechaza", "Se acepta: solo se valida el mimetype declarado", "Falla"),
    ("CP-64", "Acceso sin sesión a /files/documentos", "NFR-SEG-4", "Seguridad / Control de Acceso",
     "Petición sin token", "Pedir un archivo de la carpeta /files/documentos", "Responde 401 o 403",
     "La carpeta se sirve como contenido público", "Falla"),
]

# Condición comprobada en cada caso no funcional (reemplaza el texto de la v11, que describía un paso)
ESPERADO = {
    
"CP-03": "La contraseña está guardada en la base como hash bcrypt, no en texto plano.",
    "CP-05": "Al abrir /pacientes sin sesión, redirige a /login.",
    "CP-20": "La API rechaza un archivo que no es PDF y no queda ningún documento guardado.",
    "CP-26": "El inicio de sesión viaja por HTTPS (TLS).",
    "CP-27": "Las cargas de inyección SQL en el login no permiten ingresar (401).",
    "CP-28": "El texto con código ingresado como nombre no se ejecuta en la interfaz.",
    "CP-29": "Sin token o con token alterado la API responde 401, y el token tiene vencimiento.",
    "CP-30": "El paciente no obtiene datos de otros: 403 o lista vacía.",
    "CP-31": "p95 de crear paciente menor o igual a 300 ms.",
    "CP-32": "Puntaje de rendimiento de 90 o más, LCP hasta 2.000 ms y ficha cargada en hasta 2.000 ms.",
    "CP-33": "p95 de editar paciente menor o igual a 300 ms.",
    "CP-34": "p95 de eliminar paciente (por API) menor o igual a 300 ms.",
    "CP-35": "En móvil, LCP del inicio hasta 2.500 ms y CLS hasta 0,1.",
    "CP-36": "Puntaje de accesibilidad del formulario de examen de 90 o más.",
    "CP-37": "p95 de subir 1 y 3 PDF menor o igual a 5.000 ms.",
    "CP-38": "Al alternar entre vistas, el cambio más lento no supera 2.000 ms y no hay errores de página.",
    "CP-39": "Texto legible: tamaño de al menos 14 px y contraste de al menos 4,5:1.",
    "CP-40": "No se puede llegar a los exámenes sin elegir antes un paciente.",
    "CP-41": "Al registrar un paciente aparece un mensaje de confirmación comprensible.",
    "CP-42": "Se puede ingresar usando solo el teclado (Tab y Enter).",
    "CP-43": "Todos los controles tienen nombre accesible y las imágenes tienen texto alternativo.",
    "CP-44": "Al recargar la página, la sesión se mantiene.",
    "CP-45": "Sin conexión, el aviso informa el problema de red sin entregar información falsa.",
    "CP-46": "Con el backend detenido, el aviso indica que el servicio no está disponible.",
    "CP-47": "La base restaurada desde el respaldo tiene los mismos registros en las tablas revisadas.",
    "CP-48": "En Chrome, las vistas principales cargan sin errores de página.",
    "CP-49": "En Firefox, las vistas principales cargan sin errores de página.",
    "CP-50": "En formato apaisado no hay desborde horizontal de la página.",
    "CP-51": "En teléfono vertical, los controles se ven y se pueden usar.",
    "CP-52": "En tableta vertical, las tarjetas se redistribuyen sin desborde.",
    "CP-56": "Un paciente que abre /pacientes ve «No autorizado».",
    "CP-58": "Con 11 archivos no se guarda ninguno y el mensaje indica el máximo de 10.",
    "CP-62": "La API rechaza un PDF de más de 10 MB y no guarda nada.",
    "CP-63": "La API valida el contenido y rechaza un archivo falso declarado como PDF.",
    "CP-64": "Pedir un archivo de /files/documentos sin sesión responde 401 o 403.",
}


def automatizados():
    res = {}

    def recorrer(suite):
        for spec in suite.get("specs", []):
            res[spec["title"].split()[0]] = spec["ok"]
        for hija in suite.get("suites", []):
            recorrer(hija)

    for suite in json.load(open("qa/reports/casos.json", encoding="utf-8"))["suites"]:
        recorrer(suite)
    return res


def resultados():
    r = {}
    for cp, ok in automatizados().items():
        obtenido = OBSERVACIONES.get(cp, "Cumple el resultado esperado") if ok else FALLAS[cp]
        r[cp] = (obtenido, "Pasa" if ok else "Falla", "Automatizada", f"qa/evidencias/casos/{cp}.png", AUTO)
    for linea in open("qa/evidencias/08-pruebas-manuales.md", encoding="utf-8"):
        m = re.match(r"\| (CP-\d+) \|[^|]*\| \**(Pasa|Falla|Bloqueado)\** \| (.*) \|$", linea.strip())
        if m:
            r[m[1]] = (m[3], m[2], "Manual asistida", "qa/evidencias/manuales/ y 08-pruebas-manuales.md", ASISTIDO)
    for cp, texto in RENDIMIENTO.items():
        r[cp] = (texto, "Falla" if cp == "CP-36" else "Pasa", "Automatizada", "qa/evidencias/07-rendimiento.md", AUTO)
    return r


wb = openpyxl.load_workbook(ORIGEN)
hoja = wb.worksheets[0]
base = hoja.max_column
r = resultados()


def celda(fila, col, valor):
    c = hoja.cell(fila, col, valor)
    c._style = copy(hoja.cell(fila, base)._style)
    c.alignment = Alignment(wrap_text=True, vertical="top")
    return c


for i, titulo in enumerate(NUEVAS, 1):
    c = hoja.cell(1, base + i, titulo)
    c._style = copy(hoja.cell(1, base)._style)
    hoja.column_dimensions[openpyxl.utils.get_column_letter(base + i)].width = 40 if i in (1, 4) else 18

casos = []  # (id, tipo, estado, ejecución)
for fila in range(2, hoja.max_row + 1):
    cp = hoja.cell(fila, 1).value
    if not cp:
        continue
    obtenido, estado, modo, evidencia, quien = r[cp]  # falla si algún caso quedó sin resultado
    for i, valor in enumerate([obtenido, estado, modo, evidencia, FECHA, quien], 1):
        celda(fila, base + i, valor)
    casos.append((cp, hoja.cell(fila, 4).value, estado, modo))

for cp, titulo, req, tipo, datos, pasos, esperado, obtenido, estado in CASOS_NUEVOS:
    fila = hoja.max_row + 1
    valores = [cp, titulo, req, tipo, titulo, "Entorno de prueba con datos ficticios", datos, pasos, esperado, "HIGH",
               obtenido, estado, "Automatizada", "qa/api/documentos.test.mjs", FECHA, AUTO]
    for col, valor in enumerate(valores, 1):
        c = hoja.cell(fila, col, valor)
        c.alignment = Alignment(wrap_text=True, vertical="top")
    casos.append((cp, tipo, estado, "Automatizada"))

for fila in range(2, hoja.max_row + 1):
    c = hoja.cell(fila, base + 2)
    if c.value in ("Pasa", "Falla"):
        c.fill = PatternFill("solid", fgColor="C6EFCE" if c.value == "Pasa" else "FFC7CE")


def categoria(tipo):
    partes = [p.strip() for p in tipo.split("/")]
    return f"No funcional · {partes[1]}" if partes[0] == "No Funcional" else partes[0]


col_esperado = [c.value for c in hoja[1]].index("RESULTADO ESPERADO") + 1
for fila in range(2, hoja.max_row + 1):
    if texto := ESPERADO.get(hoja.cell(fila, 1).value):
        hoja.cell(fila, col_esperado).value = texto

resumen = wb.create_sheet("Resumen de ejecución")
resumen.append(["Tipo de prueba", "Ejecutados", "Aprobados", "Fallados", "Bloqueados"])
cuenta = Counter((categoria(t), e) for _, t, e, _ in casos)
filas = []
for cat in sorted({c for c, _ in cuenta}):
    p, f, b = (cuenta[(cat, e)] for e in ("Pasa", "Falla", "Bloqueado"))
    filas.append([cat, p + f + b, p, f, b])
filas.append(["Total", *[sum(x[i] for x in filas) for i in range(1, 5)]])
for x in filas:
    resumen.append(x)
resumen.column_dimensions["A"].width = 36

regresion = wb.create_sheet("Regresión")
REGRESION = [
    ("Defecto del semestre", "Estado en la versión EFT", "Evidencia"),
    ("Búsqueda por RUT pública", "Corregido", "CP-56 en la API (pruebas de API): exige token y rol"),
    ("Retraso intencional de 5 s en listados", "Corregido", "Rendimiento, CP-31 a CP-38"),
    ("Contraseñas en texto plano", "Persiste", "CP-03"),
    ("Cierre de sesión sin revocar el token", "Persiste", "H-11"),
    ("CORS abierto", "Persiste", "BACKEND/src/app.js usa cors() sin restricciones"),
    ("Secreto JWT por defecto 'inseguro'", "Persiste", "BACKEND/src/routes/*.js"),
    ("Dependencias vulnerables", "Persiste", "Etapa SCA (Snyk)"),
    ("Estado civil y grupo sanguíneo opcionales rechazados", "Persiste", "CP-06"),
]
for x in REGRESION:
    regresion.append(x)
for col, ancho in zip("ABC", (52, 26, 60)):
    regresion.column_dimensions[col].width = ancho
for h in (resumen, regresion):
    for c in h[1]:
        c.font = Font(bold=True)
wb.save(DESTINO)

sin = [cp for cp, _, e, _ in casos if e not in ("Pasa", "Falla", "Bloqueado")]
assert not sin, sin
tabla = lambda f: "\n".join("| " + " | ".join(map(str, x)) + " |" for x in f)
modos = Counter(m for *_, m in casos)
open("qa/evidencias/09-ejecucion.md", "w", encoding="utf-8", newline="\n").write(f"""# Ejecución de los casos de prueba (issue #12)

Fecha: {FECHA}. Planilla completa: `{DESTINO}` (61 casos de la v11 y 3 nuevos).
Ejecución: {", ".join(f"{n} {m.lower()}" for m, n in modos.items())}. Los casos manuales asistidos tienen revisión pendiente.

## Resumen por tipo

| Tipo de prueba | Ejecutados | Aprobados | Fallados | Bloqueados |
|---|---|---|---|---|
{tabla(filas)}

## Casos fallados

{", ".join(cp for cp, _, e, _ in casos if e == "Falla")}

## Regresión

| {" | ".join(REGRESION[0])} |
|---|---|---|
{tabla(REGRESION[1:])}

## Casos nuevos y cobertura

CP-53 a CP-61 se ejecutaron. Se agregan CP-62 (archivo sobre 10 MB), CP-63 (mimetype falso) y
CP-64 (`/files/documentos` sin sesión), automatizados en las pruebas de API.
""")
print(filas[-1], modos)
