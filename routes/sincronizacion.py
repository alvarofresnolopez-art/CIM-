"""
Sincronización de la nueva interfaz (v1.0).

El programa del navegador lleva el motor de operación completo; el servidor
guarda el REGISTRO DE ACCIONES (escaneos, incidencias, tareas, cambios de
ruta, salidas…) en orden y lo reparte a todos los puestos conectados:

    POST /api/v1/comandos            guarda una acción y le da un número de secuencia
    GET  /api/v1/comandos?desde=N    devuelve las acciones nuevas desde N (cada 2 s)
    GET  /api/v1/estado              salud del servicio y hora del servidor
    POST /api/v1/comandos/reiniciar  archiva las acciones de un día (solo demostración)

Las acciones nunca se borran ni se modifican: una corrección es una acción
nueva. Por eso la tabla solo admite INSERT; el «reinicio» de la demo las
mueve a una tabla de archivo.

Se usa sqlite3 de la biblioteca estándar sobre el mismo fichero de la base de
datos del proyecto (almacen.db). Para pasar a PostgreSQL basta con cambiar
las cinco consultas de este módulo.
"""
import json
import os
import re
import sqlite3
import threading
import time
from contextlib import contextmanager
from typing import Any, Dict, List

from fastapi import APIRouter, Body, HTTPException, Query

from database import DATABASE_URL

VERSION = "1.0.0"
MAX_BYTES = 64 * 1024          # tamaño máximo de una acción
MAX_LOTE = 5000                # acciones devueltas por petición

# Tipos de acción que acepta el servidor (los mismos que aplica el motor del navegador)
TIPOS = {
    "sesion.login", "sesion.logout",
    "incidencia.crear", "incidencia.estado", "incidencia.paso", "incidencia.comentario", "incidencia.asignar",
    "incidencia.prioridad", "incidencia.resolver",
    "paquete.reencaminar", "paquete.retener", "paquete.liberar", "paquete.reetiquetar", "paquete.datosPersonales", "paquete.masivo",
    "camion.asignarMuelle", "muelle.estado",
    "salida.checklist", "salida.darSalida", "salida.reasignarPendientes",
    "tarea.crear", "tarea.estado", "tarea.asignar",
    "alerta.ver", "alerta.resolver",
    "usuario.crear", "usuario.editar",
    "regla.guardar", "regla.borrar", "integracion.estado", "ajustes.guardar", "plan.estado", "vehiculo.estado",
    "nota.turno", "mensaje.enviar", "informe.programar", "exportar", "escaneo",
}
RE_CENTRO = re.compile(r"^[A-Z]{2,5}$")
RE_DIA = re.compile(r"^\d{4}-\d{2}-\d{2}$")
RE_ID = re.compile(r"^[A-Za-z0-9_\-]{4,64}$")

_lock = threading.Lock()


def _ruta_bd() -> str:
    """Mismo fichero que usa SQLAlchemy (sqlite:///./almacen.db)."""
    if os.environ.get("CIM_BD"):
        return os.environ["CIM_BD"]
    url = DATABASE_URL
    if not url.startswith("sqlite:///"):
        raise RuntimeError("La sincronización con sqlite3 necesita una base de datos SQLite")
    return url[len("sqlite:///"):]


@contextmanager
def _conectar():
    """Conexión corta: confirma al terminar (o deshace si hay error) y se cierra siempre."""
    con = sqlite3.connect(_ruta_bd(), timeout=10)
    con.row_factory = sqlite3.Row
    # Con el modo WAL (activado en crear_tablas) esto es seguro ante cortes de luz
    # del programa y hace cada escritura varias veces más rápida.
    con.execute("PRAGMA synchronous=NORMAL")
    try:
        with con:
            yield con
    finally:
        con.close()


def crear_tablas() -> None:
    with _lock, _conectar() as con:
        con.execute("PRAGMA journal_mode=WAL")
        con.executescript(
            """
            CREATE TABLE IF NOT EXISTS comandos (
                seq      INTEGER PRIMARY KEY AUTOINCREMENT,
                id       TEXT NOT NULL UNIQUE,
                centro   TEXT NOT NULL,
                dia      TEXT NOT NULL,
                tipo     TEXT NOT NULL,
                t        INTEGER NOT NULL,
                usuario  TEXT,
                cuerpo   TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS ix_comandos_centro_dia ON comandos (centro, dia, seq);
            CREATE TABLE IF NOT EXISTS comandos_archivados (
                seq      INTEGER,
                id       TEXT,
                centro   TEXT,
                dia      TEXT,
                tipo     TEXT,
                t        INTEGER,
                usuario  TEXT,
                cuerpo   TEXT,
                archivado INTEGER
            );
            """
        )


def ahora_ms() -> int:
    return int(time.time() * 1000)


def validar(cmd: Dict[str, Any]) -> Dict[str, Any]:
    """Comprueba la forma de una acción y devuelve la versión limpia que se guarda."""
    if not isinstance(cmd, dict):
        raise ValueError("La acción debe ser un objeto JSON")
    if len(json.dumps(cmd, ensure_ascii=False)) > MAX_BYTES:
        raise ValueError("La acción es demasiado grande")
    tipo = cmd.get("tipo")
    if tipo not in TIPOS:
        raise ValueError(f"Tipo de acción desconocido: {tipo!r}")
    cid = str(cmd.get("id", ""))
    if not RE_ID.match(cid):
        raise ValueError("Identificador de acción no válido")
    centro = str(cmd.get("centro", ""))
    dia = str(cmd.get("dia", ""))
    if not RE_CENTRO.match(centro) or not RE_DIA.match(dia):
        raise ValueError("Centro o día no válidos")
    datos = cmd.get("datos") or {}
    usuario = cmd.get("usuario") or {}
    if not isinstance(datos, dict) or not isinstance(usuario, dict):
        raise ValueError("«datos» y «usuario» deben ser objetos")
    usuario = {k: usuario.get(k) for k in ("i", "nombre", "rol", "dispositivo") if k in usuario}
    return {"id": cid, "tipo": tipo, "centro": centro, "dia": dia, "datos": datos, "usuario": usuario}


def guardar_comando(cmd: Dict[str, Any]) -> Dict[str, Any]:
    """Guarda la acción con la hora del servidor. Si ya existía (reintento), devuelve la original."""
    c = validar(cmd)
    with _lock, _conectar() as con:
        fila = con.execute("SELECT seq, t FROM comandos WHERE id = ?", (c["id"],)).fetchone()
        if fila:
            return {"ok": True, "seq": fila["seq"], "t": fila["t"], "repetido": True}
        t = ahora_ms()
        c["t"] = t
        cur = con.execute(
            "INSERT INTO comandos (id, centro, dia, tipo, t, usuario, cuerpo) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (c["id"], c["centro"], c["dia"], c["tipo"], t, str(c["usuario"].get("nombre", ""))[:120], json.dumps(c, ensure_ascii=False)),
        )
        return {"ok": True, "seq": cur.lastrowid, "t": t}


def leer_comandos(centro: str, dia: str, desde: int = 0) -> List[Dict[str, Any]]:
    if not RE_CENTRO.match(centro) or not RE_DIA.match(dia):
        raise ValueError("Centro o día no válidos")
    with _conectar() as con:
        filas = con.execute(
            "SELECT seq, cuerpo FROM comandos WHERE centro = ? AND dia = ? AND seq > ? ORDER BY seq LIMIT ?",
            (centro, dia, int(desde), MAX_LOTE),
        ).fetchall()
    salida = []
    for f in filas:
        c = json.loads(f["cuerpo"])
        c["seq"] = f["seq"]
        salida.append(c)
    return salida


def archivar(centro: str, dia: str) -> int:
    """Reinicio de la demostración: las acciones se archivan, no se borran."""
    if not RE_CENTRO.match(centro) or not RE_DIA.match(dia):
        raise ValueError("Centro o día no válidos")
    with _lock, _conectar() as con:
        n = con.execute("SELECT COUNT(*) FROM comandos WHERE centro = ? AND dia = ?", (centro, dia)).fetchone()[0]
        con.execute(
            "INSERT INTO comandos_archivados SELECT seq, id, centro, dia, tipo, t, usuario, cuerpo, ? FROM comandos WHERE centro = ? AND dia = ?",
            (ahora_ms(), centro, dia),
        )
        con.execute("DELETE FROM comandos WHERE centro = ? AND dia = ?", (centro, dia))
        return n


# ---------------------------------------------------------------- rutas HTTP
router = APIRouter(prefix="/api/v1", tags=["Sincronización"])


@router.get("/estado")
def estado_servicio():
    return {"servicio": "cim", "version": VERSION, "hora": ahora_ms()}


@router.get("/comandos")
def acciones_nuevas(centro: str = Query(...), dia: str = Query(...), desde: int = Query(0, ge=0)):
    try:
        return {"hora": ahora_ms(), "items": leer_comandos(centro, dia, desde)}
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))


@router.post("/comandos")
def registrar_accion(cmd: Dict[str, Any] = Body(...)):
    try:
        return guardar_comando(cmd)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))


@router.post("/comandos/reiniciar")
def reiniciar_demostracion(centro: str = Query(...), dia: str = Query(...)):
    if os.environ.get("CIM_PERMITIR_REINICIO", "1") != "1":
        raise HTTPException(status_code=403, detail="El reinicio está desactivado en este servidor")
    try:
        return {"ok": True, "archivados": archivar(centro, dia)}
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
