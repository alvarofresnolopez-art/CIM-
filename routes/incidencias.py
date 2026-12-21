from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional, Literal

from database import get_db
import models
import schemas

router = APIRouter(tags=["Incidencias"])

@router.post("/trabajador/incidencias", response_model=schemas.IncidenciaSchema)
def crear_incidencia(
    reportada_por: str = Query(...),
    tipo: Literal["FALTA_MERCANCIA", "PASILLO_BLOQUEADO", "MAQUINA_AVERIADA", "PRODUCTO_INCORRECTO", "PRODUCTO_MAL_UBICADO", "PROBLEMA_SEGURIDAD", "OTRO"] = Query(...),
    descripcion: str = Query(...),
    prioridad: Literal["ALTA", "MEDIA", "BAJA"] = Query("MEDIA"),
    tarea_id: Optional[int] = Query(None),
    zona: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    nueva_incidencia = models.IncidenciaDB(
        reportada_por=reportada_por,
        tarea_id=tarea_id,
        tipo=tipo,
        descripcion=descripcion,
        zona=zona,
        prioridad=prioridad,
        estado="ABIERTA"
    )
    db.add(nueva_incidencia)
    db.commit()
    db.refresh(nueva_incidencia)
    return nueva_incidencia


@router.get("/supervisor/incidencias", response_model=List[schemas.IncidenciaSchema])
def ver_incidencias(db: Session = Depends(get_db)):
    incidencias = db.query(models.IncidenciaDB).all()
    ORDEN_PRIORIDAD = {"ALTA": 1, "MEDIA": 2, "BAJA": 3}
    return sorted(incidencias, key=lambda i: ORDEN_PRIORIDAD.get(i.prioridad, 99))


@router.patch("/supervisor/incidencias/{incidencia_id}/estado", response_model=schemas.IncidenciaSchema)
def cambiar_estado_incidencia(
    incidencia_id: int,
    nuevo_estado: Literal["ABIERTA", "EN_REVISION", "RESUELTA"] = Query(...),
    db: Session = Depends(get_db)
):
    incidencia = db.query(models.IncidenciaDB).filter(models.IncidenciaDB.id == incidencia_id).first()
    if not incidencia:
        raise HTTPException(status_code=404, detail="Incidencia no encontrada")

    incidencia.estado = nuevo_estado
    db.commit()
    db.refresh(incidencia)
    return incidencia
