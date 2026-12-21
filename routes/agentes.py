"""
Agentes de IA de CIM.

    POST /api/v1/agentes/revisar              revisa una recomendación frente a las predicciones
    POST /api/v1/agentes/leer-seur            lee un fichero SEUR de posiciones fijas
    GET  /api/v1/agentes/plantilla            muestra la plantilla y sus avisos
    POST /api/v1/agentes/plan-diario          lector -> previsor -> planificador <-> revisor
    GET  /api/v1/agentes/plan-diario/ultimo   el último plan guardado hoy (para no perderlo al recargar)
    GET  /api/v1/agentes/decisiones           decisiones del revisor guardadas hoy
    POST /api/v1/agentes/decisiones           guarda una decisión del revisor
    GET  /api/v1/agentes/estado               ¿Ollama conectado y modelo descargado?

Lo que calculan los agentes se guarda en almacen.db (agentes/memoria.py), así
que sobrevive a recargar la página y a reiniciar el servidor.
"""
import json
import logging
import os
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Body, File, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from agentes import memoria
from agentes import jev
from agentes.ia import estado_ia
from agentes.lector import cargar_plantilla, leer_fichero
from agentes.orquestador import plan_diario
from agentes.revisor import revisar

router = APIRouter(prefix="/api/v1/agentes", tags=["Agentes IA"])
log = logging.getLogger("cim.agentes")
MAX_FICHERO = 50 * 1024 * 1024     # 50 MB: un fichero SEUR de un día cabe de sobra


class PeticionRevision(BaseModel):
    predicciones: List[Dict[str, Any]]
    recomendacion: Dict[str, Any]


@router.post("/revisar")
async def revisar_recomendacion(p: PeticionRevision):
    # La IA tarda unos segundos: se ejecuta aparte para no bloquear el servidor.
    return await run_in_threadpool(revisar, p.predicciones, p.recomendacion)


async def _leer_subida(fichero: UploadFile) -> bytes:
    datos = await fichero.read(MAX_FICHERO + 1)
    if len(datos) > MAX_FICHERO:
        raise HTTPException(413, f"El fichero supera los {MAX_FICHERO // (1024 * 1024)} MB.")
    return datos


@router.post("/leer-seur")
async def leer_seur(fichero: UploadFile = File(...), usar_ia: bool = True):
    datos = await _leer_subida(fichero)
    return await run_in_threadpool(leer_fichero, datos, usar_ia)


@router.get("/plantilla")
def ver_plantilla():
    p = cargar_plantilla()
    return {"campos": p["campos"], "avisos": p["avisos"], "longitud_minima": p["longitud_minima"]}


@router.post("/plan-diario")
async def crear_plan_diario(fichero: Optional[UploadFile] = File(None), camiones: Optional[UploadFile] = File(None),
                            usar_ia: bool = True, ejemplo: bool = False,
                            centro: Optional[str] = None, dia: Optional[str] = None):
    """fichero: el de SEUR. ejemplo=true: usa ejemplo_seur.txt de la carpeta CIM
    (se crea con python generar_ejemplo_seur.py). camiones: opcional, un JSON como
    datos_centro/camiones_hoy.json (si no se manda, se usa ese fichero).
    centro y dia: si se indican, el plan se guarda y se recupera al recargar."""
    if ejemplo:
        ruta = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "ejemplo_seur.txt")
        if not os.path.exists(ruta):
            raise HTTPException(404, "No existe ejemplo_seur.txt. Créalo con: python generar_ejemplo_seur.py")
        with open(ruta, "rb") as f:
            datos = f.read()
        nombre = "ejemplo_seur.txt"
    elif fichero is not None:
        datos = await _leer_subida(fichero)
        nombre = fichero.filename or "fichero SEUR"
    else:
        raise HTTPException(400, "Falta el fichero SEUR.")
    lista = None
    if camiones is not None:
        try:
            lista = json.loads(await camiones.read())["camiones"]
        except (ValueError, KeyError):
            raise HTTPException(400, "El fichero de camiones no es un JSON válido con la lista 'camiones'.")
    resultado = await run_in_threadpool(plan_diario, datos, lista, usar_ia)
    if centro and dia:
        try:
            await run_in_threadpool(memoria.guardar_plan, centro, dia, resultado, nombre)
        except Exception as e:   # guardar es una ayuda: si falla, el plan se devuelve igual
            log.warning("No se ha podido guardar el plan diario: %s", e)
    resultado["fichero"] = nombre
    return resultado


@router.get("/plan-diario/ultimo")
def plan_guardado(centro: str = Query(...), dia: str = Query(...)):
    try:
        p = memoria.ultimo_plan(centro, dia)
    except ValueError as e:
        raise HTTPException(422, str(e))
    if not p:
        return {"plan": None}
    p["resultado"]["fichero"] = p["fichero"]
    return {"plan": p["resultado"], "t": p["t"]}


@router.get("/decisiones")
def decisiones_guardadas(centro: str = Query(...), dia: str = Query(...), limite: int = Query(200, ge=1, le=1000)):
    try:
        return {"items": memoria.leer_decisiones(centro, dia, limite)}
    except ValueError as e:
        raise HTTPException(422, str(e))


@router.post("/decisiones")
def guardar_decision(centro: str = Query(...), dia: str = Query(...), decision: Dict[str, Any] = Body(...)):
    try:
        return memoria.guardar_decision(centro, dia, decision)
    except ValueError as e:
        raise HTTPException(422, str(e))


@router.get("/estado")
async def estado_agentes():
    r = await run_in_threadpool(estado_ia)
    r["jev"] = jev.estado()
    return r
