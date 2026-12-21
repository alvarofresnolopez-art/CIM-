"""
Monitorización de CIM: saber que algo va mal antes de que llame el jefe de turno.

    GET /api/v1/salud      ¿Funciona todo? 200 si sí, 503 si algo crítico falla.
                           Lo usan Docker (HEALTHCHECK), el balanceador o cualquier
                           vigilante externo (Uptime Kuma, Zabbix, Azure Monitor...).
    GET /api/v1/metricas   Contadores en formato Prometheus: peticiones, errores,
                           tiempos de respuesta y llamadas a la IA. Grafana los
                           convierte en gráficas y alertas.

Además, cada petición queda en el registro con su duración, y los errores 500
con su traza completa. Con CIM_LOG_JSON=1 el registro sale en JSON (una línea
por evento), que es lo que esperan las herramientas de una empresa grande
(Elastic, Datadog, Splunk, Loki...).

No hace falta instalar nada: solo usa la biblioteca estándar.
"""
import json
import logging
import os
import re
import shutil
import sqlite3
import threading
import time
from collections import defaultdict

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, PlainTextResponse

log = logging.getLogger("cim.peticiones")
INICIO = time.time()
VERSION = "1.0.0"

# Umbral de disco libre por debajo del cual la salud pasa a «degradado»
DISCO_MINIMO_MB = int(os.environ.get("CIM_DISCO_MINIMO_MB", "500"))
# Peticiones más lentas que esto se registran como aviso
LENTA_MS = int(os.environ.get("CIM_PETICION_LENTA_MS", "2000"))

# Cubos del histograma de duración (segundos), al estilo Prometheus
CUBOS = (0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 90)

_lock = threading.Lock()
_peticiones = defaultdict(int)          # (método, ruta, código) -> número
_duracion_cubos = defaultdict(lambda: [0] * len(CUBOS))   # ruta -> cuenta acumulada por cubo
_duracion_suma = defaultdict(float)     # ruta -> segundos
_duracion_cuenta = defaultdict(int)     # ruta -> peticiones
_ia = defaultdict(int)                  # resultado -> número (ok, error, cache)
_ia_segundos = [0.0]


# ---------------------------------------------------------------- registro
class FormatoJSON(logging.Formatter):
    """Una línea JSON por evento, con los campos extra que se pasen en extra={...}."""
    CAMPOS = ("metodo", "ruta", "codigo", "ms", "cliente")

    def format(self, r: logging.LogRecord) -> str:
        d = {"t": self.formatTime(r, "%Y-%m-%dT%H:%M:%S"), "nivel": r.levelname, "origen": r.name, "mensaje": r.getMessage()}
        for c in self.CAMPOS:
            if hasattr(r, c):
                d[c] = getattr(r, c)
        if r.exc_info:
            d["traza"] = self.formatException(r.exc_info)
        return json.dumps(d, ensure_ascii=False)


def configurar_registro() -> None:
    nivel = os.environ.get("CIM_LOG_NIVEL", "INFO").upper()
    raiz = logging.getLogger()
    raiz.setLevel(nivel)
    if not raiz.handlers:
        raiz.addHandler(logging.StreamHandler())
    formato = (FormatoJSON() if os.environ.get("CIM_LOG_JSON") == "1"
               else logging.Formatter("%(levelname)s:     %(name)s · %(message)s"))
    for h in raiz.handlers:
        h.setFormatter(formato)


# ---------------------------------------------------------------- medición
_RE_NUMERO = re.compile(r"/\d+(?=/|$)")


def _ruta_agrupada(request: Request) -> str:
    """Agrupa /supervisor/tareas/17 y /supervisor/tareas/18 como /supervisor/tareas/{id},
    para que las métricas no crezcan sin límite. Los ficheros de la interfaz van juntos."""
    ruta = request.scope.get("route")
    if ruta is not None and getattr(ruta, "path", None) and ruta.path != "/":
        return ruta.path
    p = request.url.path
    if not p.startswith(("/api/", "/supervisor/", "/trabajador/")):
        return "interfaz"
    return _RE_NUMERO.sub("/{id}", p)


async def medir(request: Request, call_next):
    """Middleware: cuenta cada petición, mide su duración y registra errores y lentitud."""
    t0 = time.perf_counter()
    codigo = 500
    try:
        respuesta = await call_next(request)
        codigo = respuesta.status_code
        return respuesta
    except Exception:
        log.exception("Error no controlado en %s %s", request.method, request.url.path)
        raise
    finally:
        seg = time.perf_counter() - t0
        ruta = _ruta_agrupada(request)
        with _lock:
            _peticiones[(request.method, ruta, codigo)] += 1
            cubos = _duracion_cubos[ruta]
            for i, limite in enumerate(CUBOS):
                if seg <= limite:
                    cubos[i] += 1
            _duracion_suma[ruta] += seg
            _duracion_cuenta[ruta] += 1
        if ruta != "interfaz" and not request.url.path.endswith(("/salud", "/metricas")):
            ms = round(seg * 1000)
            extra = {"metodo": request.method, "ruta": request.url.path, "codigo": codigo, "ms": ms,
                     "cliente": request.client.host if request.client else None}
            if codigo >= 500:
                log.error("%s %s -> %s (%s ms)", request.method, request.url.path, codigo, ms, extra=extra)
            elif ms >= LENTA_MS:
                log.warning("Petición lenta: %s %s -> %s (%s ms)", request.method, request.url.path, codigo, ms, extra=extra)
            else:
                log.debug("%s %s -> %s (%s ms)", request.method, request.url.path, codigo, ms, extra=extra)


def anotar_ia(resultado: str, segundos: float = 0.0) -> None:
    """Lo llama agentes/ia.py en cada pregunta: resultado = ok | error | cache."""
    with _lock:
        _ia[resultado] += 1
        _ia_segundos[0] += segundos


# ---------------------------------------------------------------- comprobaciones
def _comprobar_bd(ruta_bd: str) -> dict:
    try:
        t0 = time.perf_counter()
        con = sqlite3.connect(ruta_bd, timeout=5)
        try:
            con.execute("SELECT COUNT(*) FROM comandos").fetchone()
        finally:
            con.close()
        return {"ok": True, "ms": round((time.perf_counter() - t0) * 1000, 1)}
    except Exception as e:
        return {"ok": False, "detalle": str(e)}


def _comprobar_disco(ruta_bd: str) -> dict:
    try:
        libre = shutil.disk_usage(os.path.dirname(os.path.abspath(ruta_bd))).free // (1024 * 1024)
        return {"ok": libre >= DISCO_MINIMO_MB, "libre_mb": libre, "minimo_mb": DISCO_MINIMO_MB}
    except Exception as e:
        return {"ok": False, "detalle": str(e)}


def _comprobar_copias() -> dict:
    import copias
    try:
        ficheros = sorted(f for f in os.listdir(copias.CARPETA) if f.startswith("almacen-") and f.endswith(".db"))
    except FileNotFoundError:
        ficheros = []
    if not ficheros:
        return {"ok": False, "ultima": None, "detalle": "Todavía no hay ninguna copia de seguridad"}
    ultima = os.path.getmtime(os.path.join(copias.CARPETA, ficheros[-1]))
    horas = (time.time() - ultima) / 3600
    return {"ok": horas < 36, "ultima": ficheros[-1], "hace_horas": round(horas, 1)}


def estado_salud(comprobar_ia: bool = False) -> tuple[int, dict]:
    from routes import sincronizacion
    ruta_bd = sincronizacion._ruta_bd()
    comp = {"base_de_datos": _comprobar_bd(ruta_bd), "disco": _comprobar_disco(ruta_bd), "copias": _comprobar_copias()}
    if comprobar_ia:
        # Opcional (?ia=1): pregunta a Ollama si está vivo. La IA no es crítica:
        # sin ella CIM sigue funcionando, así que solo marca «degradado».
        from agentes.ia import estado_ia
        r = estado_ia()
        comp["ia"] = {"ok": bool(r.get("conectado") and r.get("modelo_descargado")), "detalle": r.get("detalle")}
    if not comp["base_de_datos"]["ok"]:
        estado, codigo = "caido", 503
    elif all(c["ok"] for c in comp.values()):
        estado, codigo = "ok", 200
    else:
        estado, codigo = "degradado", 200
    return codigo, {"estado": estado, "version": VERSION, "en_marcha_s": round(time.time() - INICIO),
                    "comprobaciones": comp}


# ---------------------------------------------------------------- rutas
router = APIRouter(prefix="/api/v1", tags=["Monitorización"])


@router.get("/salud")
def salud(ia: bool = False):
    codigo, cuerpo = estado_salud(comprobar_ia=ia)
    return JSONResponse(cuerpo, status_code=codigo)


def _etiqueta(v) -> str:
    return str(v).replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ")


@router.get("/metricas", response_class=PlainTextResponse)
def metricas():
    lineas = [
        "# HELP cim_activo_segundos Segundos desde que arrancó el servidor.",
        "# TYPE cim_activo_segundos gauge",
        f"cim_activo_segundos {time.time() - INICIO:.0f}",
        "# HELP cim_peticiones_total Peticiones HTTP atendidas.",
        "# TYPE cim_peticiones_total counter",
    ]
    with _lock:
        for (metodo, ruta, codigo), n in sorted(_peticiones.items()):
            lineas.append(f'cim_peticiones_total{{metodo="{metodo}",ruta="{_etiqueta(ruta)}",codigo="{codigo}"}} {n}')
        lineas += ["# HELP cim_peticion_segundos Duración de las peticiones HTTP.",
                   "# TYPE cim_peticion_segundos histogram"]
        for ruta in sorted(_duracion_cuenta):
            r = _etiqueta(ruta)
            for limite, n in zip(CUBOS, _duracion_cubos[ruta]):
                lineas.append(f'cim_peticion_segundos_bucket{{ruta="{r}",le="{limite}"}} {n}')
            lineas.append(f'cim_peticion_segundos_bucket{{ruta="{r}",le="+Inf"}} {_duracion_cuenta[ruta]}')
            lineas.append(f'cim_peticion_segundos_sum{{ruta="{r}"}} {_duracion_suma[ruta]:.4f}')
            lineas.append(f'cim_peticion_segundos_count{{ruta="{r}"}} {_duracion_cuenta[ruta]}')
        lineas += ["# HELP cim_ia_preguntas_total Preguntas a la IA por resultado (ok, error, cache).",
                   "# TYPE cim_ia_preguntas_total counter"]
        for res in ("ok", "error", "cache"):
            lineas.append(f'cim_ia_preguntas_total{{resultado="{res}"}} {_ia[res]}')
        lineas += ["# HELP cim_ia_segundos_total Tiempo total esperando a la IA.",
                   "# TYPE cim_ia_segundos_total counter",
                   f"cim_ia_segundos_total {_ia_segundos[0]:.3f}"]
    return "\n".join(lineas) + "\n"
