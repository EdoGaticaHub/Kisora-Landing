"""Regenera la sección «Novedades» de index.html desde novedades.json del producto.

Uso: python3 utilidades_novedades.py [ruta/a/novedades.json]
Por defecto lee ../Kisora-VSC/novedades.json (lo escribe /cerrar). Muestra las 20 últimas.
"""
import html
import json
import re
import sys
from pathlib import Path

AQUI = Path(__file__).parent
ORIGEN = Path(sys.argv[1]) if len(sys.argv) > 1 else AQUI.parent / "Kisora-VSC" / "novedades.json"
INI, FIN = "<!-- novedades:ini -->", "<!-- novedades:fin -->"

items = json.loads(ORIGEN.read_text(encoding="utf-8"))[:20]
def li(n):
    d = n["fecha"]
    return (f'<li><time datetime="{d}">{d[8:]}-{d[5:7]}-{d[:4]}</time>'
            f'<span class="nov-b">Actualización {html.escape(n["build"])}</span>'
            f'<p>{html.escape(n["texto"])}</p></li>')
bloque = f'{INI}\n<ol class="k-nov">\n' + "\n".join(li(n) for n in items) + f'\n</ol>\n{FIN}'
pag = AQUI / "index.html"
t = pag.read_text(encoding="utf-8")
n, c = re.subn(re.escape(INI) + ".*?" + re.escape(FIN), lambda _: bloque, t, flags=re.S)
assert c == 1, "faltan los marcadores de novedades en index.html"
pag.write_text(n, encoding="utf-8")
print(f"{len(items)} novedades en index.html")
