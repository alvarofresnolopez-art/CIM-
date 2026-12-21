"""
Preparación de las pruebas de navegador.

Arranca CIM de verdad (uvicorn) en un puerto libre con una base de datos
temporal y abre Chromium sin ventana. Cada prueba recibe un navegador limpio,
como si fuera un puesto nuevo. Si Playwright o Chromium no están instalados,
estas pruebas se saltan y el resto de tests funciona igual.

Si una prueba falla, se guarda una captura de la pantalla en
tests/e2e/capturas/ para ver qué estaba mostrando CIM en ese momento.
"""
import os
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request

import pytest

playwright_api = pytest.importorskip("playwright.sync_api", reason="Playwright no está instalado (pip install -r requirements-e2e.txt)")

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CAPTURAS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "capturas")


def _puerto_libre() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="session")
def servidor():
    """CIM arrancado como lo arrancaría una persona, con su propia base de datos vacía."""
    tmp = tempfile.mkdtemp(prefix="cim-e2e-")
    puerto = _puerto_libre()
    entorno = dict(os.environ, CIM_BD=os.path.join(tmp, "almacen.db"), CIM_COPIAS=os.path.join(tmp, "copias"))
    ruta_log = os.path.join(tmp, "servidor.log")
    log = open(ruta_log, "w")
    proc = subprocess.Popen([sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", str(puerto)],
                            cwd=RAIZ, env=entorno, stdout=log, stderr=subprocess.STDOUT)
    url = f"http://127.0.0.1:{puerto}"
    listo = False
    for _ in range(60):
        if proc.poll() is not None:
            break
        try:
            urllib.request.urlopen(url + "/api/v1/estado", timeout=1)
            listo = True
            break
        except OSError:
            time.sleep(0.5)
    if not listo:
        proc.kill()
        log.close()
        with open(ruta_log) as f:
            pytest.fail("CIM no ha podido arrancar:\n" + f.read())
    yield url
    proc.terminate()
    try:
        proc.wait(10)
    except subprocess.TimeoutExpired:
        proc.kill()
    log.close()


@pytest.fixture(scope="session")
def navegador():
    with playwright_api.sync_playwright() as p:
        try:
            b = p.chromium.launch()
        except Exception as e:  # Chromium no descargado
            pytest.skip(f"Chromium no está disponible (python -m playwright install chromium): {e}")
        yield b
        b.close()


class Puesto:
    """Un puesto de trabajo: una pestaña de navegador con su propia sesión."""

    def __init__(self, navegador, url):
        self.url = url
        self.ctx = navegador.new_context(viewport={"width": 1400, "height": 900}, locale="es-ES", timezone_id="Europe/Madrid")
        self.ctx.set_default_timeout(15000)
        self.page = self.ctx.new_page()
        self.errores = []
        self.page.on("pageerror", lambda e: self.errores.append(str(e)))

    def entrar(self, usuario, clave="demo"):
        """Inicia sesión y, si la contraseña es la buena, elige el primer centro (Barcelona Hub)."""
        pg = self.page
        pg.goto(self.url + "/")
        pg.fill("#l-usuario", usuario)
        pg.fill("#l-clave", clave)
        pg.click("form[data-form=login] button[type=submit]")
        if clave == "demo":
            # Quien trabaja en varios centros elige uno; la operaria entra directa en su terminal.
            pg.locator(".centro-c, .main, .pda").first.wait_for()
            if pg.locator(".centro-c").count():
                pg.locator(".centro-c").first.click()
            pg.locator(".main, .pda").first.wait_for()
        return pg

    def buscar(self, texto):
        """Busca en la barra superior (Ctrl+K, donde también se escanean códigos) y abre el primer resultado que lo nombra."""
        pg = self.page
        pg.locator('[data-a="paleta"]').first.click()
        pg.fill("#paleta-q", texto)
        pg.locator(".paleta-res button", has_text=texto).first.click()


@pytest.fixture
def puesto(navegador, servidor, request):
    """Fábrica de puestos: puesto() abre una pestaña nueva. Al final se comprueba que no hubo errores de JavaScript."""
    abiertos = []

    def nuevo():
        p = Puesto(navegador, servidor)
        abiertos.append(p)
        return p
    yield nuevo
    rep = getattr(request.node, "rep_call", None)
    if rep is not None and rep.failed:
        os.makedirs(CAPTURAS, exist_ok=True)
        for i, p in enumerate(abiertos):
            try:
                p.page.screenshot(path=os.path.join(CAPTURAS, f"{request.node.name}-{i}.png"), full_page=True)
            except Exception:
                pass
    errores = [e for p in abiertos for e in p.errores]
    for p in abiertos:
        p.ctx.close()
    assert not errores, "Errores de JavaScript en la página:\n" + "\n".join(errores)


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    rep = (yield).get_result()
    setattr(item, "rep_" + rep.when, rep)
