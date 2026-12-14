"""Genera el informe (docx) a partir de los apartados en Markdown (issue #14). Ejecutar desde la raíz.

Requiere python-docx, openpyxl, Pillow y Playwright (qa/node_modules). El PDF se exporta con Word:
powershell -File docs/informe/a_pdf.ps1
"""

import re
import subprocess
from pathlib import Path

import openpyxl
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from PIL import Image, ImageChops

RAIZ = Path(__file__).resolve().parents[2]
BASE = RAIZ / "docs/informe"
TMP = RAIZ / "qa/reports/informe"
TMP.mkdir(parents=True, exist_ok=True)
NOMBRE = "ET_001V_GRUPO_6"
APARTADOS = ["01-introduccion-y-requerimientos", "02-plan-de-pruebas", "04-casos-y-ejecucion",
             "03-resultados-mejoras-conclusiones", "09-anexos"]

# Casos de la planilla: cada caso ocupa varias filas (una por paso)
casos = []
for f in list(openpyxl.load_workbook(RAIZ / "qa/casos/Casos_de_prueba_CuidartePlus_ejecucion_v12.xlsx",
                                     read_only=True).worksheets[0].iter_rows(values_only=True))[1:]:
    if f[0]:
        casos.append({"id": f[0], "titulo": f[1], "req": f[2], "datos": f[6] or "—", "esperado": [f[8]],
                      "obtenido": f[10], "estado": f[11]})
    elif casos and f[8]:
        casos[-1]["esperado"].append(f[8])


def celda(t):
    return " ".join(str(t).split()).replace("|", "/")


def tabla_casos(lista, obtenido):
    cab = ["ID", "Caso y requisito", "Entradas", "Resultado esperado"] + (["Resultado obtenido"] if obtenido else []) + ["Estado"]
    filas = [[c["id"], f"{c['titulo']} ({c['req']})", c["datos"], c["esperado"][-1]]
             + ([c["obtenido"]] if obtenido else []) + [c["estado"]] for c in lista]
    return "\n".join("| " + " | ".join(map(celda, f)) + " |" for f in [cab, ["---"] * len(cab), *filas])


nuevos = [c for c in casos if int(c["id"][3:]) >= 53]
texto = []
for a in APARTADOS:
    t = (BASE / f"{a}.md").read_text(encoding="utf-8")
    t = re.sub(r"^# Informe EFT.*$", "", t, flags=re.M)
    texto.append(t.replace("{{CASOS_NUEVOS}}", tabla_casos(nuevos, True)).replace("{{CASOS_ANEXO}}", tabla_casos(casos, False)))
lineas = "\n".join(texto).split("\n")

# Diagramas mermaid → PNG
diagramas, limpio, i = [], [], 0
while i < len(lineas):
    if lineas[i].strip() == "```mermaid":
        j = lineas.index("```", i + 1)
        n = len(diagramas) + 1
        diagramas.append("\n".join(lineas[i + 1:j]))
        titulo = ["Arquitectura del sistema", "Pipeline de calidad y seguridad"][n - 1]
        limpio.append(f"![{titulo}]({(TMP / f'diagrama{n}.png').as_posix()})")
        i = j + 1
    else:
        limpio.append(lineas[i])
        i += 1
for n, d in enumerate(diagramas, 1):
    (TMP / f"diagrama{n}.mmd").write_text(d.replace("flowchart LR", "flowchart TD"), encoding="utf-8")
(RAIZ / "qa/.mmd.mjs").write_text("""import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const b = await chromium.launch();
for (let n = 1; n <= Number(process.argv[2]); n++) {
  const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  const d = readFileSync(`qa/reports/informe/diagrama${n}.mmd`, "utf8").replace(/</g, "&lt;").replace(/&lt;br/g, "<br");
  await p.setContent(`<body style="margin:0;font-family:Arial"><pre class="mermaid" style="display:inline-block">${d}</pre></body>`);
  await p.addScriptTag({ url: "https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js" });
  await p.evaluate(async () => { mermaid.initialize({ startOnLoad: false, theme: "neutral" }); await mermaid.run(); });
  await p.locator(".mermaid svg").screenshot({ path: `qa/reports/informe/diagrama${n}.png` });
}
await b.close();
""", encoding="utf-8")
subprocess.run(["node", "qa/.mmd.mjs", str(len(diagramas))], cwd=RAIZ, check=True)
(RAIZ / "qa/.mmd.mjs").unlink()

doc = Document()
s = doc.sections[0]
s.page_width, s.page_height = Cm(21.59), Cm(27.94)
s.left_margin = s.right_margin = s.top_margin = s.bottom_margin = Cm(2.54)
for nombre in ["Normal", "Heading 1", "Heading 2", "Heading 3", "Caption", "List Bullet", "List Number"]:
    e = doc.styles[nombre]
    e.font.name = "Arial"
    rf = e.element.get_or_add_rPr().get_or_add_rFonts()
    for k in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rf.set(qn(k), "Arial")
    for k in ("w:asciiTheme", "w:hAnsiTheme", "w:cstheme", "w:eastAsiaTheme"):
        rf.attrib.pop(qn(k), None)
    e.font.size = Pt(14 if nombre.startswith("Heading") else 9 if nombre == "Caption" else 11)
    e.font.color.rgb = RGBColor(0, 0, 0)
    e.paragraph_format.line_spacing = 1.5
doc.styles["Caption"].font.bold = False


def campo(parrafo, instruccion):
    for tipo, txt in (("begin", None), (None, instruccion), ("separate", None), ("end", None)):
        run = parrafo.add_run()
        if tipo:
            el = OxmlElement("w:fldChar")
            el.set(qn("w:fldCharType"), tipo)
        else:
            el = OxmlElement("w:instrText")
            el.text = txt
        run._r.append(el)


def centrado(t, tam=11, negrita=False, antes=0):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(antes)
    r = p.add_run(t)
    r.font.size, r.bold = Pt(tam), negrita


# Portada
centrado("Duoc UC", 14, True)
centrado("CuidartePlus", 14, True, 60)
centrado("Informe de calidad, seguridad y cumplimiento normativo", 14, True)
centrado("Evaluación Final Transversal · ISY1102 Seguridad y Calidad en el Desarrollo de Software", antes=24)
for dato in ["Carrera: Ingeniería en Informática", "Sección: 001V", "Docente: Luis Alejandro Ponce Sánchez",
             "Fecha: 16 de diciembre de 2026"]:
    centrado(dato)
centrado("Integrantes", 14, True, 36)
for nombre in ["Valeska Guardia", "Claudio Morales"]:
    centrado(nombre)
s.different_first_page_header_footer = True
pie = s.footer.paragraphs[0]
pie.alignment = WD_ALIGN_PARAGRAPH.CENTER
campo(pie, "PAGE")
doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
p = doc.add_paragraph()
r = p.add_run("Índice")
r.bold, r.font.size = True, Pt(14)
campo(doc.add_paragraph(), 'TOC \\o "1-2" \\h \\z')

EN_LINEA = re.compile(r"(\*\*.+?\*\*|`[^`]+`)")


def escribir(p, t, tam=None, negrita=False):
    for parte in EN_LINEA.split(t.replace("<br/>", " ")):
        if not parte:
            continue
        fuerte = parte.startswith("**")
        cod = parte.startswith("`")
        r = p.add_run(parte.strip("*") if fuerte else parte.strip("`"))
        r.bold = negrita or fuerte
        if tam:
            r.font.size = Pt(tam)
        if cod and not tam:
            r.font.size = Pt(10)


def sombrear(c, color):
    el = OxmlElement("w:shd")
    el.set(qn("w:val"), "clear")
    el.set(qn("w:fill"), color)
    c._tc.get_or_add_tcPr().append(el)


n_tabla = n_figura = 0
titulo_actual = ""


def leyenda(t):
    p = doc.add_paragraph(t, style="Caption")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    return p


def tabla(filas):
    global n_tabla
    n_tabla += 1
    if len(filas[0]) == 8:
        filas = [[f[0].replace("-", "\u2011"), f[1], f[2], "; ".join(x for x in f[3:6] if x != "—") if i else "Categoría, requisito y ley", f[6], f[7]]
                 for i, f in enumerate(filas)]
    else:
        filas = [[re.sub(r"^(CP|RF|R|V)-", "\\1\u2011", f[0]), *f[1:]] for f in filas]
    leyenda(f"Tabla {n_tabla}. {titulo_actual}").paragraph_format.keep_with_next = True
    ncol = len(filas[0])
    t = doc.add_table(rows=len(filas), cols=ncol)
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    letra = 0.17 if ncol > 4 else 0.19  # cm por carácter
    minimo = [0.45 + letra * min(13, max((len(w) for f in filas for w in re.split(r"[ /]", f[c].strip("*`"))), default=1))
              for c in range(ncol)]
    peso = [min(90, sum(len(f[c]) for f in filas) / len(filas)) for c in range(ncol)]
    libre = max(0, 16.5 - sum(minimo))
    anchos = [minimo[c] + libre * peso[c] / sum(peso) for c in range(ncol)]
    for c, ancho in enumerate(anchos):
        t.columns[c].width = Cm(ancho)
    for i, f in enumerate(filas):
        for c in range(ncol):
            cel = t.cell(i, c)
            cel.width = Cm(anchos[c])
            p = cel.paragraphs[0]
            p.paragraph_format.line_spacing = 1.0
            p.paragraph_format.space_after = Pt(0)
            escribir(p, f[c], 8 if ncol > 4 else 9, i == 0)
            if i == 0:
                sombrear(cel, "D9E2F3")
    enc = OxmlElement("w:tblHeader")
    t.rows[0]._tr.get_or_add_trPr().append(enc)


def figura(titulo, ruta):
    global n_figura
    n_figura += 1
    if ruta.startswith("recorte:"):
        nombre = ruta.split(":")[1]
        im = Image.open(RAIZ / f"qa/evidencias/reportes/{nombre}.png")
        ruta = TMP / f"{nombre}.png"
        im.crop((0, 0, im.width, min(im.height, int(im.width * 1.25)))).save(ruta)
    else:
        ruta = Path(ruta) if Path(ruta).is_absolute() else (BASE / ruta)
    if ruta.name in ("CP-03.png", "CP-26.png", "CP-30.png"):
        im = Image.open(ruta).convert("RGB")
        caja = ImageChops.difference(im, Image.new("RGB", im.size, im.getpixel((im.width - 1, im.height - 1)))).getbbox()
        ruta = TMP / ruta.name
        im.crop((0, 0, min(im.width, max(caja[2] + 20, 640)), min(im.height, caja[3] + 20))).save(ruta)
    with Image.open(ruta) as im:
        prop = im.height / im.width
    # Capturas más chicas en las evidencias complementarias para que el informe sea ejecutivo
    ancho = min(11, 7.5 / prop) if "complementarias" in titulo_actual else min(14, 11 / prop)
    if ruta.parent.name == "capturas-equipo":  # texto pequeño: a todo el ancho
        ancho = 11 if ruta.name == "login-cabeceras.png" else 15.5
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.line_spacing = 1.0
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(ruta), width=Cm(ancho))
    leyenda(f"Figura {n_figura}. {titulo}")


i, primero = 0, True
while i < len(limpio):
    l = limpio[i].rstrip()
    m = re.match(r"^(#{2,4}) (.*)", l)
    if m:
        nivel = len(m.group(1)) - 1
        titulo_actual = re.sub(r"^(Anexo [A-Z]\.|[\d.]+)\s*", "", m.group(2))
        h = doc.add_heading(m.group(2), level=nivel)
        if nivel == 1:
            h.paragraph_format.page_break_before = True
    elif l.startswith("|"):
        filas = []
        while i < len(limpio) and limpio[i].startswith("|"):
            celdas = [c.strip() for c in limpio[i].strip().strip("|").split("|")]
            if not all(set(c) <= set("-: ") for c in celdas):
                filas.append(celdas)
            i += 1
        tabla(filas)
        continue
    elif l.startswith("!["):
        m = re.match(r"!\[(.*?)\]\((.*?)\)", l)
        figura(m.group(1), m.group(2))
    elif l.startswith("```"):
        i += 1
        while not limpio[i].startswith("```"):
            p = doc.add_paragraph()
            p.paragraph_format.line_spacing = 1.0
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(limpio[i])
            r.font.name, r.font.size = "Consolas", Pt(9)
            i += 1
    elif re.match(r"^\*\*Gráfico \d", l):
        pass  # la figura que sigue ya lleva leyenda
    elif re.match(r"^\s*- ", l):
        escribir(doc.add_paragraph(style="List Bullet"), re.sub(r"^\s*- ", "", l))
    elif re.match(r"^\d+\. ", l):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent, p.paragraph_format.first_line_indent = Cm(1), Cm(-0.6)
        escribir(p, l.replace(". ", ".\t", 1))
    elif l:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        escribir(p, l)
    i += 1

doc.core_properties.author = "Valeska Guardia, Claudio Morales"
doc.core_properties.title = "CuidartePlus: informe de calidad, seguridad y cumplimiento"
doc.save(BASE / f"{NOMBRE}.docx")
print("tablas", n_tabla, "figuras", n_figura)
