"""Pasa novedades.json del producto a la sección «Novedades» de index.html.

Uso: python3 utilidades_novedades.py [ruta/a/novedades.json]
Reescribe solo lo que hay entre las marcas NOVEDADES; el resto de la página no se toca.
"""
import html
import json
import re
import sys
from datetime import date
from pathlib import Path

VISIBLES = 4
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
         "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
ORIGEN = Path(__file__).resolve().parent.parent / "Kisora-VSC" / "novedades.json"
INDEX = Path(__file__).resolve().parent / "index.html"


def fila(n):
    d = date.fromisoformat(n["fecha"])
    return (f'<li><time datetime="{d.isoformat()}">{d.day} de {MESES[d.month - 1]} de {d.year}</time>'
            f'<p>{html.escape(n["texto"], quote=False)}</p></li>')


def bloque(novedades):
    novedades = sorted(novedades, key=lambda n: (n["fecha"], n["build"]), reverse=True)
    listas = [novedades[:VISIBLES], novedades[VISIBLES:]]
    salida = f'<ul class="k-nov">{"".join(fila(n) for n in listas[0])}</ul>'
    if listas[1]:
        salida += (f'\n    <details class="k-nov-mas"><summary>Ver anteriores ({len(listas[1])})</summary>'
                   f'<ul class="k-nov">{"".join(fila(n) for n in listas[1])}</ul></details>')
    return salida


def main():
    origen = Path(sys.argv[1]) if len(sys.argv) > 1 else ORIGEN
    nuevo = bloque(json.loads(origen.read_text(encoding="utf-8")))
    s = INDEX.read_text(encoding="utf-8")
    s, n = re.subn(r"(<!--NOVEDADES-->\n    ).*?(\n    <!--/NOVEDADES-->)",
                   lambda m: m.group(1) + nuevo + m.group(2), s, flags=re.S)
    if n != 1:
        sys.exit("No encontré las marcas NOVEDADES en index.html")
    INDEX.write_text(s, encoding="utf-8")


if __name__ == "__main__":
    main()
