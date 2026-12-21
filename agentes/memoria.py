"""
Memoria de los agentes: lo que tiene que sobrevivir a un reinicio.

Se guarda en almacen.db, el mismo fichero que el resto del programa, en tres
tablas propias:

    agentes_decisiones  cada decisión del revisor sobre una recomendación
    agentes_planes      cada plan diario que han calculado los agentes
    ia_cache            respuestas de la IA ya obtenidas (misma pregunta ->
                        misma respuesta, porque se pregunta con temperatura 0)

Igual que el registro de acciones, aquí solo se añaden filas: nada se
modifica. La caché de la IA se limpia sola a los 30 días.

Todo es «lo mejor posible»: si la base de datos no está disponible (por
ejemplo, al probar un agente suelto desde la terminal), las funciones no
fallan, simplemente no guardan nada.
"""
import json
import os
import re
import sqlite3
import threading
import time
from contextlib import contextmanager

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIAS_CACHE_IA = 30
MAX_BYTES = 512 * 1024          # tamaño máximo de un plan o una decisión guardados
RE_CENTRO = re.compile(r"^[A-Z]{2,5}$")
RE_DIA = re.compile(r"^\d{4}-\d{2}-\d{2}$")
VEREDICTOS = {"APROBADA", "DEVUELTA", "ESCALAR", "SIN_REVISOR"}

_lock = threading.Lock()
_tablas_creadas = False


def ruta_bd() -> str:
    """El mismo fichero que usa el resto del servidor (CIM_BD o database.DATABASE_URL)."""
    if os.environ.get("CIM_BD"):
        return os.environ["CIM_BD"]
    try:
        from database import DATABASE_URL
        if DATABASE_URL.startswith("sqlite:///"):
            return DATABASE_URL[len("sqlite:///"):]
    except Exception:
        pass
    return os.path.join(RAIZ, "almacen.db")


@contextmanager
def _conectar():
    con = sqlite3.connect(ruta_bd(), timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA synchronous=NORMAL")   # con WAL es seguro y escribe mucho más rápido
    try:
        with con:
            yield con
    finally:
        con.close()


def crear_tablas() -> None:
    global _tablas_creadas
    with _lock, _conectar() as con:
        con.execute("PRAGMA journal_mode=WAL")
        con.executescript(
            """
            CREATE TABLE IF NOT EXISTS agentes_decisiones (
                id        TEXT PRIMARY KEY,
                centro    TEXT NOT NULL,
                dia       TEXT NOT NULL,
                t         INTEGER NOT NULL,
                clave     TEXT NOT NULL,
                veredicto TEXT NOT NULL,
                cuerpo    TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS ix_decisiones_centro_dia ON agentes_decisiones (centro, dia, t);
            CREATE TABLE IF NOT EXISTS agentes_planes (
                seq     INTEGER PRIMARY KEY AUTOINCREMENT,
                centro  TEXT NOT NULL,
                dia     TEXT NOT NULL,
                t       INTEGER NOT NULL,
                fichero TEXT,
                cuerpo  TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS ix_planes_centro_dia ON agentes_planes (centro, dia, seq);
            CREATE TABLE IF NOT EXISTS ia_cache (
                clave     TEXT PRIMARY KEY,
                t         INTEGER NOT NULL,
                modelo    TEXT NOT NULL,
                respuesta TEXT NOT NULL
            );
            """
        )
        con.execute("DELETE FROM ia_cache WHERE t < ?", (_ahora() - DIAS_CACHE_IA * 86400_000,))
    _tablas_creadas = True


def _ahora() -> int:
    return int(time.time() * 1000)


def _asegurar_tablas() -> bool:
    if _tablas_creadas:
        return True
    try:
        crear_tablas()
        return True
    except Exception:
        return False


def _validar_centro_dia(centro: str, dia: str) -> None:
    if not RE_CENTRO.match(str(centro)) or not RE_DIA.match(str(dia)):
        raise ValueError("Centro o día no válidos")


# ---------------------------------------------------------------- decisiones del revisor
def guardar_decision(centro: str, dia: str, d: dict) -> dict:
    """Guarda una decisión del revisor. Si ya existía (reintento), no la duplica."""
    _validar_centro_dia(centro, dia)
    if not isinstance(d, dict):
        raise ValueError("La decisión debe ser un objeto")
    did, clave, ver = str(d.get("id", "")), str(d.get("clave", "")), d.get("veredicto")
    if not did or len(did) > 300 or not clave or len(clave) > 300:
        raise ValueError("Identificador o clave de decisión no válidos")
    if ver not in VEREDICTOS:
        raise ValueError(f"Veredicto desconocido: {ver!r}")
    cuerpo = json.dumps(d, ensure_ascii=False)
    if len(cuerpo) > MAX_BYTES:
        raise ValueError("La decisión es demasiado grande")
    _asegurar_tablas()
    with _lock, _conectar() as con:
        con.execute(
            "INSERT OR IGNORE INTO agentes_decisiones (id, centro, dia, t, clave, veredicto, cuerpo) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (did, centro, dia, int(d.get("t") or _ahora()), clave, ver, cuerpo),
        )
    return {"ok": True}


def leer_decisiones(centro: str, dia: str, limite: int = 200) -> list:
    """Decisiones del día, de la más reciente a la más antigua."""
    _validar_centro_dia(centro, dia)
    if not _asegurar_tablas():
        return []
    with _conectar() as con:
        filas = con.execute(
            "SELECT cuerpo FROM agentes_decisiones WHERE centro = ? AND dia = ? ORDER BY t DESC LIMIT ?",
            (centro, dia, max(1, min(int(limite), 1000))),
        ).fetchall()
    return [json.loads(f["cuerpo"]) for f in filas]


# ---------------------------------------------------------------- planes diarios
def guardar_plan(centro: str, dia: str, resultado: dict, fichero: str = "") -> None:
    _validar_centro_dia(centro, dia)
    cuerpo = json.dumps(resultado, ensure_ascii=False)
    if len(cuerpo) > MAX_BYTES:
        raise ValueError("El plan es demasiado grande para guardarlo")
    _asegurar_tablas()
    with _lock, _conectar() as con:
        con.execute(
            "INSERT INTO agentes_planes (centro, dia, t, fichero, cuerpo) VALUES (?, ?, ?, ?, ?)",
            (centro, dia, _ahora(), str(fichero)[:200], cuerpo),
        )


def ultimo_plan(centro: str, dia: str):
    """El último plan calculado hoy para ese centro, o None."""
    _validar_centro_dia(centro, dia)
    if not _asegurar_tablas():
        return None
    with _conectar() as con:
        f = con.execute(
            "SELECT t, fichero, cuerpo FROM agentes_planes WHERE centro = ? AND dia = ? ORDER BY seq DESC LIMIT 1",
            (centro, dia),
        ).fetchone()
    if not f:
        return None
    return {"t": f["t"], "fichero": f["fichero"], "resultado": json.loads(f["cuerpo"])}


# ---------------------------------------------------------------- caché de la IA
def cache_leer(clave: str):
    try:
        if not _asegurar_tablas():
            return None
        with _conectar() as con:
            f = con.execute("SELECT respuesta FROM ia_cache WHERE clave = ?", (clave,)).fetchone()
        return json.loads(f["respuesta"]) if f else None
    except Exception:
        return None


def cache_guardar(clave: str, modelo: str, respuesta: dict) -> None:
    try:
        if not _asegurar_tablas():
            return
        with _lock, _conectar() as con:
            con.execute(
                "INSERT OR REPLACE INTO ia_cache (clave, t, modelo, respuesta) VALUES (?, ?, ?, ?)",
                (clave, _ahora(), modelo, json.dumps(respuesta, ensure_ascii=False)),
            )
    except Exception:
        pass
