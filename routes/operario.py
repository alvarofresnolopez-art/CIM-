from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Literal

from database import get_db
import models
import schemas

router = APIRouter(prefix="/trabajador", tags=["Trabajador"])

@router.get("/{nombre_trabajador}/mis-tareas", response_model=List[schemas.TareaSchema])
def obtener_mis_tareas_ordenadas(
    nombre_trabajador: str,
    db: Session = Depends(get_db)
):
    tareas = db.query(models.TareaDB).filter(
        models.TareaDB.asignado_a.ilike(nombre_trabajador),
        models.TareaDB.estado != "COMPLETADA"
    ).all()

    ORDEN_PRIORIDAD = {"ALTA": 1, "MEDIA": 2, "BAJA": 3}
    return sorted(tareas, key=lambda t: ORDEN_PRIORIDAD.get(t.prioridad, 99))


@router.patch("/tareas/{tarea_id}/actualizar-estado", response_model=schemas.TareaSchema)
def cambiar_estado_tarea(
    tarea_id: int,
    nuevo_estado: Literal["EN_PROCESO", "COMPLETADA", "PENDIENTE"] = Query(...),
    db: Session = Depends(get_db)
):
    try:
        tarea = db.query(models.TareaDB).filter(models.TareaDB.id == tarea_id).first()
        if not tarea:
            raise HTTPException(status_code=404, detail="Tarea no encontrada")

        tarea.estado = nuevo_estado

        trabajador = db.query(models.EstadoTrabajadorDB).filter(
            models.EstadoTrabajadorDB.nombre.ilike(tarea.asignado_a)
        ).first()

        if trabajador:
            if nuevo_estado == "EN_PROCESO":
                trabajador.disposicion = "OCUPADO"
                trabajador.tarea_actual = f"Tarea #{tarea.id}: {tarea.consigna}"
            elif nuevo_estado in ["COMPLETADA", "PENDIENTE"]:
                trabajador.disposicion = "LIBRE"
                trabajador.tarea_actual = None

        db.commit()
        db.refresh(tarea)
        return tarea

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error al actualizar tarea: {str(e)}")
