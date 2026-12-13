"""Compara lo medido (Locust y navegador) con umbrales.json y escribe la tabla en Markdown.

Termina con código 1 si se supera un umbral. Las mediciones marcadas como "defecto_conocido"
se informan pero solo fallan si empeoran respecto de "linea_base".
"""

import csv
import json
import os
import sys
from pathlib import Path

umbrales = json.loads(Path("qa/performance/umbrales.json").read_text(encoding="utf-8"))
salida = Path("qa/reports/perf")
lineas, fallos = [], []


def fila(cp, nombre, medido, limite, ok, conocido=False):
    estado = "✅" if ok else "⚠️ defecto conocido" if conocido else "❌"
    lineas.append(f"| {cp} | {nombre} | {medido} | {limite} | {estado} |")
    if not ok and not conocido:
        fallos.append(f"{nombre}: {medido} (umbral {limite})")


lineas += ["### Etapa 6 · Rendimiento", "", "| CP | Medición | Medido | Umbral | Resultado |", "|---|---|---|---|---|"]
filas = {f["Name"]: f for f in csv.DictReader((salida / "locust_stats.csv").open(encoding="utf-8"))}
for nombre, maximo in umbrales["p95_max_ms"].items():
    cp = nombre.split("[")[1].rstrip("]") if "[CP" in nombre else "Carga"
    medido = filas.get(nombre)
    if not medido or not int(medido["Request Count"]):
        fila(cp, nombre, "sin peticiones", f"p95 ≤ {maximo} ms", False)
        continue
    p95 = float(medido["95%"])
    base = umbrales["defectos_conocidos"].get(nombre)
    conocido = base is not None and maximo < p95 <= base
    fila(cp, f"{nombre} ({medido['Request Count']} pet.)", f"p95 {p95:.0f} ms", f"≤ {maximo} ms", p95 <= maximo, conocido)

total = filas["Aggregated"]
tasa = 100 * int(total["Failure Count"]) / max(int(total["Request Count"]), 1)
maxima = umbrales["tasa_error_max_pct"]
fila("Carga", f"Tasa de error ({total['Request Count']} pet.)", f"{tasa:.2f} %", f"≤ {maxima} %", tasa <= maxima)

navegador = json.loads((salida / "navegador.json").read_text(encoding="utf-8"))
for regla in umbrales["navegador"]:
    medido = navegador[regla["clave"]]
    minimo = "min" in regla
    limite = regla["min"] if minimo else regla["max"]
    cumple = lambda tope: medido >= tope if minimo else medido <= tope
    ok = cumple(limite)
    conocido = not ok and regla.get("defecto_conocido", False) and cumple(regla["linea_base"])
    fila(regla["cp"], regla["nombre"], medido, f"{'≥' if minimo else '≤'} {limite}", ok, conocido)

lineas += ["", f"Accesibilidad, auditorías con fallas: {', '.join(navegador['examen_accesibilidad_fallas']) or 'ninguna'}."]
texto = "\n".join(lineas) + "\n"
(salida / "resumen.md").write_text(texto, encoding="utf-8")
sys.stdout.reconfigure(encoding="utf-8")
print(texto)
if os.getenv("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
        f.write(texto)
for fallo in fallos:
    print(f"::error::{fallo}")
sys.exit(1 if fallos else 0)
