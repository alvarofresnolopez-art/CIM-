import os, re, sys
SRC = sys.argv[1]; OUT = sys.argv[2]
ST = os.path.join(SRC, "static")
def leer(p):
    with open(os.path.join(ST, p), encoding="utf-8") as f: return f.read()
html = leer("index.html")
titulo = "<title>CIM · Sistema operativo del centro logístico</title>"
fuentes = "\n".join(re.findall(r'<link rel="(?:preconnect|stylesheet)" href="https://fonts\.[^"]+"[^>]*>', html))
css = leer("css/app.css")
scripts = re.findall(r'<script src="(js/[^"]+)"></script>', html)
cambios = {
  "js/22-vistas-agentes.js": [
    ("El borde naranja marca dónde decide la IA (Ollama). El resto de pasos son cálculos con código, siempre iguales con los mismos datos.",
     "En esta versión para el móvil los agentes funcionan dentro del navegador: el código decide, un redactor automático solo escribe los textos y el supervisor aprueba. Ningún dato personal sale del lector."),
    ("<span>Ollama</span>", "<span>Agentes (navegador)</span>"),
    (" Abre Ollama en el ordenador del servidor.", ""),
  ],
}
partes = []
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "agentes-navegador.js"), encoding="utf-8") as f:
    shim = f.read()
for s in scripts:
    js = leer(s)
    for a, b in cambios.get(s, []):
        assert a in js, (s, a); js = js.replace(a, b)
    assert "</script" not in js.lower()
    partes.append(f"<script>/* {s} */\n{js}\n</script>")
    if s == "js/00-util.js":
        partes.insert(0, f"<script>/* agentes-navegador.js */\n{shim}\n</script>")
meta = '<meta name="claude:search" content="CIM, programa de gestión de operaciones para un centro logístico de paquetería. Se entra con un usuario de demostración y se ven muelles, camiones, paquetes, personas, alertas, analítica y los agentes que preparan el plan diario de muelles y mozos. Interfaz de panel de control en ámbar y grafito, con modo terminal para operarios.">'
cuerpo = '<div id="app" aria-live="off"></div>\n<noscript>Este programa necesita JavaScript.</noscript>\n' + "\n".join(partes)
out = ('<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n'
       '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
       f"{titulo}\n{meta}\n{fuentes}\n<style>\n{css}\n</style>\n</head>\n<body>\n{cuerpo}\n</body>\n</html>\n")
with open(OUT, "w", encoding="utf-8") as f: f.write(out)
print(OUT, len(out)//1024, "KB")
