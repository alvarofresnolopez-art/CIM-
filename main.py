import asyncio
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

from database import engine, Base, get_db
import models
import copias

import monitor
from agentes import memoria
from routes import supervisor, operario, incidencias, sincronizacion, agentes

CARPETA_STATIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
monitor.configurar_registro()       # CIM_LOG_JSON=1 para registro en JSON; CIM_LOG_NIVEL=DEBUG para ver cada petición
log = logging.getLogger("cim")

Base.metadata.create_all(bind=engine)


def migrar_columnas():
    """create_all() no añade columnas a tablas que ya existen: las añadimos aquí.
    (La v0.7.0 guardaba tarea_id en las incidencias sin tener la columna.)"""
    insp = inspect(engine)
    if "incidencias" in insp.get_table_names():
        columnas = {c["name"] for c in insp.get_columns("incidencias")}
        if "tarea_id" not in columnas:
            with engine.begin() as con:
                con.execute(text("ALTER TABLE incidencias ADD COLUMN tarea_id INTEGER"))


async def copia_diaria():
    """Una copia de almacen.db al día (copias.py). Se comprueba al arrancar y cada hora."""
    while True:
        try:
            await run_in_threadpool(copias.hacer_copia, sincronizacion._ruta_bd())
        except Exception as e:      # una copia fallida no debe parar el servidor
            log.warning("No se ha podido hacer la copia de seguridad: %s", e)
        await asyncio.sleep(3600)


@asynccontextmanager
async def lifespan(app: FastAPI):
    migrar_columnas()
    sincronizacion.crear_tablas()
    memoria.crear_tablas()          # decisiones del revisor, planes diarios y caché de la IA
    db = next(get_db())
    try:
        if db.query(models.EstadoTrabajadorDB).count() == 0:
            trabajadores_iniciales = [
                models.EstadoTrabajadorDB(nombre="Carlos", disposicion="LIBRE"),
                models.EstadoTrabajadorDB(nombre="Juan", disposicion="LIBRE"),
                models.EstadoTrabajadorDB(nombre="María", disposicion="NO_TRABAJANDO")
            ]
            db.add_all(trabajadores_iniciales)
            db.commit()
    finally:
        db.close()
    tarea_copias = asyncio.create_task(copia_diaria())
    yield
    tarea_copias.cancel()

app = FastAPI(
    title="Sistema de Gestión y Optimización de Almacén",
    description="Plataforma modular para gestión logística con base de datos",
    version="1.0.0",
    lifespan=lifespan
)

# Comprime las respuestas grandes (la interfaz pasa de ~770 KB a ~230 KB: carga unas 3 veces más rápido)
app.add_middleware(GZipMiddleware, minimum_size=1024, compresslevel=6)


# Cuenta peticiones, mide tiempos y registra errores (ver monitor.py y /api/v1/metricas)
app.middleware("http")(monitor.medir)


@app.middleware("http")
async def cabeceras_cache(request: Request, call_next):
    """La interfaz se revalida siempre (respuesta 304 si no ha cambiado): tras actualizar
    un fichero ya no hace falta Ctrl+F5. Las respuestas de la API no se guardan nunca."""
    respuesta = await call_next(request)
    if request.url.path.startswith("/api/"):
        respuesta.headers["Cache-Control"] = "no-store"
    else:
        respuesta.headers.setdefault("Cache-Control", "no-cache")
    return respuesta


# API de la v0.7 (se mantiene tal cual para no romper nada)
app.include_router(supervisor.router)
app.include_router(operario.router)
app.include_router(incidencias.router)
# API v1: registro de acciones que sincroniza todos los puestos de la nueva interfaz
app.include_router(sincronizacion.router)
# Agentes de IA (Ollama): revisor, plan diario y su memoria
app.include_router(agentes.router)
# Monitorización: /api/v1/salud y /api/v1/metricas
app.include_router(monitor.router)

# Interfaz: static/index.html en «/» y sus ficheros (css/, js/). Va al final para
# que las rutas de la API tengan prioridad. La interfaz antigua sigue en
# /index_v07_antiguo.html
app.mount("/", StaticFiles(directory=CARPETA_STATIC, html=True), name="interfaz")
