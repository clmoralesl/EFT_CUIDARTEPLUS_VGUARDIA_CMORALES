"""Quita las rutas del equipo de los reportes de Locust y Playwright antes de versionarlos (issue #32)."""

import base64
import io
import re
import sys
import zipfile
from pathlib import Path

RUTA = re.compile(rb"[A-Za-z]:(?:\\+|/)Users(?:\\+|/)[^\"'<>\n]*?(?=(?:site-packages|qa(?:\\+|/)))")
RESTO = re.compile(rb"(?i)[A-Za-z]:(?:\\+|/)Users(?:\\+|/)[^\"'<>\n]*")
INCRUSTADO = re.compile(rb"(?<=base64,)UEsDB[A-Za-z0-9+/=]+")


def limpiar(datos: bytes) -> bytes:
    if datos[:2] == b"PK":
        salida = io.BytesIO()
        with zipfile.ZipFile(io.BytesIO(datos)) as origen, zipfile.ZipFile(salida, "w", zipfile.ZIP_DEFLATED) as destino:
            for nombre in origen.namelist():
                destino.writestr(nombre, limpiar(origen.read(nombre)))
        return salida.getvalue()
    datos = INCRUSTADO.sub(lambda m: base64.b64encode(limpiar(base64.b64decode(m.group()))), datos)
    return RESTO.sub(b"", RUTA.sub(b"", datos))


for archivo in map(Path, sys.argv[1:]):
    archivo.write_bytes(limpiar(archivo.read_bytes()))
