"""
Única puerta de entrada a la IA de CIM.

Todos los agentes llaman a preguntar_ia() y nunca a Ollama directamente.
Si mañana cambias de proveedor, solo se toca este fichero.

PROVEEDORES (variable CIM_PROVEEDOR):
    ollama      (por defecto) gratis, en tu ordenador, los datos no salen del almacén
    claude      API de Anthropic. Necesita ANTHROPIC_API_KEY. Se paga por uso.
    openai      API de OpenAI (ChatGPT). Necesita OPENAI_API_KEY y CIM_MODELO. Se paga por uso.
    Claude y OpenAI se llaman con urllib (viene con Python): no hay que instalar nada más.

Configuración (variables de entorno, todas opcionales):
    CIM_PROVEEDOR       ollama | claude | openai
    CIM_MODELO          modelo (por defecto "llama3.2" en Ollama y "claude-haiku-5-5" en Claude;
                        en OpenAI pon el nombre del modelo que quieras usar)
    OLLAMA_HOST         dónde está Ollama (por defecto, este mismo ordenador)
    CIM_IA_TIEMPO_MAX   segundos máximos por pregunta (por defecto 90)
    CIM_IA_PARALELO     preguntas a la vez como máximo (por defecto 2)

Optimizaciones:
    · Caché: se pregunta con temperatura 0, así que la misma pregunta da la
      misma respuesta. Las respuestas se guardan en memoria y en almacen.db
      (agentes/memoria.py): tras un reinicio no se vuelve a preguntar.
    · Tiempo máximo: si Ollama se cuelga, la pregunta falla a los N segundos
      en lugar de dejar la pantalla esperando para siempre.
    · Cola: como mucho CIM_IA_PARALELO preguntas a la vez, para no saturar el
      ordenador; el resto espera su turno.
    · El modelo se queda cargado 30 minutos entre preguntas (keep_alive), así
      no se vuelve a cargar en memoria cada vez.

Antes de usarlo: tener Ollama abierto y haber hecho `ollama pull llama3.2`.
"""
import hashlib
import json
import os
import threading
import time
import urllib.error
import urllib.request
from collections import OrderedDict

from . import memoria

PROVEEDOR = os.environ.get("CIM_PROVEEDOR", "ollama").strip().lower()
_MODELO_DEFECTO = {"ollama": "llama3.2", "claude": "claude-haiku-5-5", "openai": ""}
if PROVEEDOR not in _MODELO_DEFECTO:
    raise RuntimeError(f"CIM_PROVEEDOR desconocido: {PROVEEDOR} (usa ollama, claude u openai)")
MODELO = os.environ.get("CIM_MODELO") or _MODELO_DEFECTO[PROVEEDOR]
URL_CLAUDE = os.environ.get("CIM_URL_CLAUDE", "https://api.anthropic.com/v1/messages")
URL_OPENAI = os.environ.get("CIM_URL_OPENAI", "https://api.openai.com/v1/chat/completions")
CLAVE_ENV = {"claude": "ANTHROPIC_API_KEY", "openai": "OPENAI_API_KEY"}
TIEMPO_MAX = float(os.environ.get("CIM_IA_TIEMPO_MAX", "90"))
PARALELO = max(1, int(os.environ.get("CIM_IA_PARALELO", "2")))
MANTENER_CARGADO = "30m"
MAX_CACHE_MEMORIA = 500

_cola = threading.BoundedSemaphore(PARALELO)
_cache = OrderedDict()
_cache_lock = threading.Lock()
_clientes = {}


class ErrorIA(Exception):
    """La IA no ha respondido o ha respondido algo que no es el JSON pedido."""


def _cliente(timeout: float):
    """Un cliente de Ollama por tiempo máximo (se reutilizan: mantienen la conexión abierta)."""
    import ollama   # solo hace falta tenerlo instalado si se usa Ollama
    if timeout not in _clientes:
        _clientes[timeout] = ollama.Client(host=os.environ.get("OLLAMA_HOST"), timeout=timeout)
    return _clientes[timeout]


def _clave(sistema: str, datos: dict, esquema: dict) -> str:
    texto = json.dumps([PROVEEDOR, MODELO, sistema, datos, esquema], ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()


def _de_cache(clave: str):
    with _cache_lock:
        if clave in _cache:
            _cache.move_to_end(clave)
            return _cache[clave]
    r = memoria.cache_leer(clave)
    if r is not None:
        _a_cache_memoria(clave, r)
    return r


def _a_cache_memoria(clave: str, respuesta: dict) -> None:
    with _cache_lock:
        _cache[clave] = respuesta
        _cache.move_to_end(clave)
        while len(_cache) > MAX_CACHE_MEMORIA:
            _cache.popitem(last=False)


def preguntar_ia(sistema: str, datos: dict, esquema: dict, usar_cache: bool = True) -> dict:
    """Envía las instrucciones del agente y los datos; devuelve un dict con el formato del esquema."""
    clave = _clave(sistema, datos, esquema)
    if usar_cache:
        r = _de_cache(clave)
        if r is not None:
            _anotar("cache")
            return dict(r)

    t0 = time.perf_counter()
    try:
        respuesta = _preguntar(sistema, datos, esquema)
        if not isinstance(respuesta, dict):
            raise ErrorIA("La IA no ha devuelto un JSON válido")
        faltan = [c for c in esquema.get("required", []) if c not in respuesta]
        if faltan:
            raise ErrorIA(f"A la respuesta de la IA le faltan campos: {faltan}")
    except ErrorIA:
        _anotar("error", time.perf_counter() - t0)
        raise
    _anotar("ok", time.perf_counter() - t0)

    _a_cache_memoria(clave, respuesta)
    memoria.cache_guardar(clave, MODELO, respuesta)
    return dict(respuesta)


def _preguntar(sistema: str, datos: dict, esquema: dict) -> dict:
    """Pasa por la cola (como mucho PARALELO a la vez) y llama al proveedor configurado."""
    if not _cola.acquire(timeout=TIEMPO_MAX):
        raise ErrorIA(f"La IA está ocupada: hay más de {PARALELO} preguntas esperando desde hace {int(TIEMPO_MAX)} s")
    try:
        if PROVEEDOR == "claude":
            return _preguntar_claude(sistema, datos, esquema)
        if PROVEEDOR == "openai":
            return _preguntar_openai(sistema, datos, esquema)
        return _preguntar_ollama(sistema, datos, esquema)
    finally:
        _cola.release()


def _anotar(resultado: str, segundos: float = 0.0) -> None:
    """Cuenta la pregunta en las métricas (/api/v1/metricas). Nunca hace fallar a la IA."""
    try:
        import monitor
        monitor.anotar_ia(resultado, segundos)
    except Exception:
        pass


# ---------------------------------------------------------------------
#  Un método por proveedor. Todos devuelven un dict con el formato del esquema.
# ---------------------------------------------------------------------
def _preguntar_ollama(sistema: str, datos: dict, esquema: dict) -> dict:
    try:
        r = _cliente(TIEMPO_MAX).chat(
            model=MODELO,
            format=esquema,                  # obliga a responder con ese JSON
            options={"temperature": 0},      # misma entrada -> misma respuesta
            keep_alive=MANTENER_CARGADO,
            messages=[
                {"role": "system", "content": sistema},
                {"role": "user", "content": json.dumps(datos, ensure_ascii=False)},
            ],
        )
    except Exception as e:  # Ollama cerrado, modelo no descargado, tiempo agotado...
        tipo = type(e).__name__.lower()
        if "timeout" in tipo:
            raise ErrorIA(f"La IA ({MODELO}) ha tardado más de {int(TIEMPO_MAX)} s en responder") from e
        raise ErrorIA(f"No se pudo hablar con Ollama ({MODELO}): {e}") from e
    try:
        return json.loads(r["message"]["content"])
    except (KeyError, TypeError, json.JSONDecodeError) as e:
        raise ErrorIA("La IA no ha devuelto un JSON válido") from e


def _clave_api() -> str:
    nombre = CLAVE_ENV[PROVEEDOR]
    clave = os.environ.get(nombre, "").strip()
    if not clave:
        raise ErrorIA(f"Falta la clave de la API: define la variable {nombre}")
    return clave


def _post(url: str, cabeceras: dict, cuerpo: dict) -> dict:
    """Petición HTTPS con la biblioteca estándar (urllib)."""
    pet = urllib.request.Request(url, data=json.dumps(cuerpo).encode("utf-8"), method="POST",
                                 headers={"content-type": "application/json", **cabeceras})
    try:
        with urllib.request.urlopen(pet, timeout=TIEMPO_MAX) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        detalle = e.read().decode("utf-8", "replace")[:300]
        if e.code == 401:
            raise ErrorIA(f"La clave de {PROVEEDOR} no es válida") from e
        if e.code == 429:
            raise ErrorIA(f"{PROVEEDOR}: demasiadas peticiones o sin saldo; prueba en un momento") from e
        raise ErrorIA(f"{PROVEEDOR} respondió con error {e.code}: {detalle}") from e
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise ErrorIA(f"No se pudo conectar con {PROVEEDOR} ({MODELO}): {e}") from e
    except json.JSONDecodeError as e:
        raise ErrorIA(f"{PROVEEDOR} no devolvió un JSON válido") from e


def _preguntar_claude(sistema: str, datos: dict, esquema: dict) -> dict:
    """Claude: se le da una única «herramienta» cuyo formato es el esquema y se le obliga a usarla,
    así la respuesta llega siempre como JSON con los campos pedidos."""
    r = _post(URL_CLAUDE, {"x-api-key": _clave_api(), "anthropic-version": "2023-06-01"}, {
        "model": MODELO,
        "max_tokens": 1024,
        "system": sistema,
        "tools": [{"name": "responder", "description": "Devuelve la respuesta del agente.", "input_schema": esquema}],
        "tool_choice": {"type": "tool", "name": "responder"},
        "messages": [{"role": "user", "content": json.dumps(datos, ensure_ascii=False)}],
    })
    for bloque in r.get("content", []):
        if bloque.get("type") == "tool_use":
            return bloque.get("input")
    raise ErrorIA("Claude no ha devuelto la respuesta en el formato pedido")


def _preguntar_openai(sistema: str, datos: dict, esquema: dict) -> dict:
    if not MODELO:
        raise ErrorIA("Con OpenAI hay que indicar el modelo en la variable CIM_MODELO")
    r = _post(URL_OPENAI, {"authorization": "Bearer " + _clave_api()}, {
        "model": MODELO,
        "response_format": {"type": "json_schema", "json_schema": {"name": "respuesta", "schema": esquema}},
        "messages": [
            {"role": "system", "content": sistema},
            {"role": "user", "content": json.dumps(datos, ensure_ascii=False)},
        ],
    })
    try:
        return json.loads(r["choices"][0]["message"]["content"])
    except (KeyError, IndexError, TypeError, json.JSONDecodeError) as e:
        raise ErrorIA("OpenAI no ha devuelto un JSON válido") from e


def estado_ia() -> dict:
    """¿Está la IA lista? Lo usa la pestaña «Agentes IA»."""
    if PROVEEDOR != "ollama":
        # No se hace ninguna petición (costaría dinero): solo se mira que haya clave y modelo.
        hay_clave = bool(os.environ.get(CLAVE_ENV[PROVEEDOR], "").strip())
        listo = hay_clave and bool(MODELO)
        return {"conectado": listo, "proveedor": PROVEEDOR, "modelo": MODELO, "modelo_descargado": listo,
                "tiempo_max_s": TIEMPO_MAX, "paralelo": PARALELO,
                "detalle": "Listo." if listo else (f"Falta la variable {CLAVE_ENV[PROVEEDOR]}" if not hay_clave
                                                    else "Falta la variable CIM_MODELO")}
    try:
        r = _cliente(5.0).list()
    except Exception as e:
        return {"conectado": False, "modelo": MODELO, "modelo_descargado": False,
                "detalle": f"Ollama no responde: {e}"}
    modelos = r["models"] if isinstance(r, dict) or hasattr(r, "__getitem__") else getattr(r, "models", [])
    nombres = []
    for m in modelos or []:
        nombre = (m.get("model") or m.get("name")) if isinstance(m, dict) else (getattr(m, "model", None) or getattr(m, "name", None))
        if nombre:
            nombres.append(nombre)
    descargado = any(n == MODELO or n.split(":")[0] == MODELO for n in nombres)
    return {"conectado": True, "proveedor": PROVEEDOR, "modelo": MODELO, "modelo_descargado": descargado, "modelos": nombres,
            "tiempo_max_s": TIEMPO_MAX, "paralelo": PARALELO,
            "detalle": "Listo." if descargado else f"Falta descargar el modelo: ollama pull {MODELO}"}
