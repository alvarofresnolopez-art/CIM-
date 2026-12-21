"""
Preparación común de los tests.

Antes de importar nada de CIM se apunta la base de datos y las copias a una
carpeta temporal, así los tests nunca tocan el almacen.db de verdad. La IA se
desactiva: si algún test llegara a preguntarle sin querer, fallaría al
momento en lugar de esperar a Ollama.
"""
import os
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_TMP = tempfile.mkdtemp(prefix="cim-tests-")
os.environ["CIM_BD"] = os.path.join(_TMP, "almacen.db")
os.environ["CIM_COPIAS"] = os.path.join(_TMP, "copias")
os.environ["CIM_PROVEEDOR"] = "ollama"
os.environ["OLLAMA_HOST"] = "http://127.0.0.1:9"     # puerto cerrado: falla en el acto
os.environ["CIM_IA_TIEMPO_MAX"] = "2"
os.environ.pop("CIM_JEV_CLAVE", None)
sys.path.insert(0, RAIZ)
os.chdir(RAIZ)

import pytest  # noqa: E402


@pytest.fixture(scope="session")
def fichero_seur() -> bytes:
    """Un fichero SEUR pequeño (300 envíos buenos y 2 con errores), igual que el de ejemplo."""
    from generar_ejemplo_seur import generar
    return ("\r\n".join(generar(300)) + "\r\n").encode("cp1252")


@pytest.fixture(scope="session")
def centro() -> dict:
    from agentes.comun import cargar_datos
    return cargar_datos("centro.json")


@pytest.fixture(scope="session")
def cliente():
    """Cliente HTTP contra la aplicación real (con su arranque: tablas, migraciones...)."""
    from fastapi.testclient import TestClient
    import main
    with TestClient(main.app) as c:
        yield c


@pytest.fixture
def sin_ia(monkeypatch):
    """Hace que cualquier pregunta a la IA falle como si Ollama estuviera cerrado."""
    from agentes import ia

    def falla(*a, **k):
        raise ia.ErrorIA("IA desactivada en los tests")
    monkeypatch.setattr(ia, "_preguntar", falla)
    return falla
