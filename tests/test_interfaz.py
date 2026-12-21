"""Interfaz: los scripts existen, no tienen errores de sintaxis y las versiones de un solo fichero se construyen."""
import os
import re
import shutil
import subprocess
import sys

import pytest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC = os.path.join(RAIZ, "static")


def scripts_de_index():
    with open(os.path.join(STATIC, "index.html"), encoding="utf-8") as f:
        return re.findall(r'<script src="(js/[^"]+)"></script>', f.read())


def test_index_carga_scripts_que_existen():
    scripts = scripts_de_index()
    assert scripts
    for s in scripts:
        assert os.path.exists(os.path.join(STATIC, s)), f"index.html carga {s}, que no existe"


def test_no_quedan_scripts_sin_cargar():
    cargados = {os.path.basename(s) for s in scripts_de_index()}
    sueltos = sorted(set(os.listdir(os.path.join(STATIC, "js"))) - cargados)
    assert not sueltos, f"Ficheros en static/js que index.html no carga: {sueltos}"


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js no está instalado")
@pytest.mark.parametrize("fichero", sorted(os.listdir(os.path.join(STATIC, "js"))) + ["../../movil/agentes-navegador.js"])
def test_sintaxis_javascript(fichero):
    r = subprocess.run(["node", "--check", os.path.join(STATIC, "js", fichero)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr


def test_construir_demo_de_un_fichero():
    sys.path.insert(0, os.path.join(RAIZ, "tools"))
    import construir_demo
    html = construir_demo.construir()
    assert html.startswith("<!doctype html>")
    for s in scripts_de_index():
        assert f"/* {s} */" in html


def test_construir_version_movil(tmp_path):
    salida = tmp_path / "cim.html"
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "movil", "build.py"), RAIZ, str(salida)],
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    assert "agentes-navegador.js" in salida.read_text(encoding="utf-8")
