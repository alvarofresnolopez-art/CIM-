"""
Construye la demostración en UN solo fichero HTML (sin servidor), a partir
de static/index.html: copia la hoja de estilos y todos los scripts dentro.

    python tools/construir_demo.py            ->  dist/demo.html
    python tools/construir_demo.py --pagina   ->  dist/demo_pagina.html (sin <!doctype>/<head>, para incrustar)

El fichero resultante se abre con doble clic en cualquier navegador y
funciona en modo demostración (simulación en el navegador). Servido por
main.py, el mismo programa se conecta al servidor y sincroniza los puestos.
"""
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC = os.path.join(RAIZ, "static")
DIST = os.path.join(RAIZ, "dist")


def leer(ruta):
    with open(os.path.join(STATIC, ruta), encoding="utf-8") as f:
        return f.read()


def construir(solo_pagina=False):
    html = leer("index.html")
    titulo = re.search(r"<title>.*?</title>", html, re.S).group(0)
    fuentes = "\n".join(re.findall(r'<link rel="(?:preconnect|stylesheet)" href="https://fonts\.[^"]+"[^>]*>', html))
    css = leer("css/app.css")
    scripts = re.findall(r'<script src="(js/[^"]+)"></script>', html)
    partes = []
    for s in scripts:
        js = leer(s)
        if "</script" in js.lower():
            raise SystemExit(f"{s} contiene «</script»: no se puede incrustar")
        partes.append(f"<script>/* {s} */\n{js}\n</script>")
    cuerpo = '<div id="app" aria-live="off"></div>\n<noscript>Este programa necesita JavaScript.</noscript>\n' + "\n".join(partes)
    if solo_pagina:
        return f"{titulo}\n{fuentes}\n<style>\n{css}\n</style>\n{cuerpo}\n"
    return ('<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
            f"{titulo}\n{fuentes}\n<style>\n{css}\n</style>\n</head>\n<body>\n{cuerpo}\n</body>\n</html>\n")


if __name__ == "__main__":
    pagina = "--pagina" in sys.argv
    os.makedirs(DIST, exist_ok=True)
    salida = os.path.join(DIST, "demo_pagina.html" if pagina else "demo.html")
    with open(salida, "w", encoding="utf-8") as f:
        f.write(construir(pagina))
    print(f"{salida}  ({os.path.getsize(salida) // 1024} KB)")
