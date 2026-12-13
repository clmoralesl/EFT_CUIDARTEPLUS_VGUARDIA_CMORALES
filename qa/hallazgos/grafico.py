"""Genera docs/informe/img/severidad.png a partir del registro de hallazgos. Requiere matplotlib."""
import re
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

raiz = Path(__file__).resolve().parents[2]
texto = (raiz / "docs/informe/03-resultados-mejoras-conclusiones.md").read_text(encoding="utf-8")
niveles = ["Crítica", "Alta", "Media", "Baja"]
severidades = re.findall(r"^\| R-\d+ \|[^|]*\| (\w+) \|", texto, re.M)
cuenta = [severidades.count(n) for n in niveles]

plt.rcParams["font.family"] = ["Arial", "DejaVu Sans"]
fig, ax = plt.subplots(figsize=(6.5, 3), dpi=200)
barras = ax.bar(niveles, cuenta, color="#2a78d6", width=0.55)
ax.bar_label(barras, padding=3, color="#0b0b0b")
ax.set_ylabel("Hallazgos", color="#52514e")
ax.tick_params(length=0, colors="#52514e")
ax.set_yticks([])
ax.spines[["top", "right", "left"]].set_visible(False)
ax.spines["bottom"].set_color("#c3c2b7")
salida = raiz / "docs/informe/img/severidad.png"
salida.parent.mkdir(parents=True, exist_ok=True)
fig.savefig(salida, bbox_inches="tight")
print(dict(zip(niveles, cuenta)), "total", len(severidades))
