from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional, Literal

from database import get_db
import models
import schemas

router = APIRouter(prefix="/supervisor", tags=["Supervisor"])

@router.post("/tareas", response_model=schemas.TareaSchema)
def crear_y_asignar_tarea(
    trabajador: str = Query(...),
    consigna: str = Query(...),
    prioridad: Literal["ALTA", "MEDIA", "BAJA"] = Query("MEDIA"),
    codigo_paquete: Optional[str] = Query(None),
    zona_almacen: Optional[str] = Query(None),
    peso_kg: Optional[float] = Query(None),
    destino: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    # la interfaz enviaba los datos del paquete, pero la ruta no los recogía y se perdían
    nueva_tarea = models.TareaDB(
        asignado_a=trabajador,
        consigna=consigna,
        prioridad=prioridad,
        estado="PENDIENTE",
        codigo_paquete=codigo_paquete,
        zona_almacen=zona_almacen,
        peso_kg=peso_kg,
        destino=destino
    )
    db.add(nueva_tarea)
    db.commit()
    db.refresh(nueva_tarea)

    trabajador_db = db.query(models.EstadoTrabajadorDB).filter(
        models.EstadoTrabajadorDB.nombre.ilike(trabajador)
    ).first()

    if not trabajador_db:
        nuevo_trabajador = models.EstadoTrabajadorDB(
            nombre=trabajador,
            disposicion="LIBRE"
        )
        db.add(nuevo_trabajador)
        db.commit()

    return nueva_tarea


@router.get("/tareas", response_model=List[schemas.TareaSchema])
def ver_todas_las_tareas(
    estado: Optional[str] = Query(None),
    trabajador: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(models.TareaDB)
    if estado:
        query = query.filter(models.TareaDB.estado == estado.upper())
    if trabajador:
        query = query.filter(models.TareaDB.asignado_a.ilike(trabajador))
    return query.all()


@router.delete("/tareas/{tarea_id}")
def cancelar_tarea(tarea_id: int, db: Session = Depends(get_db)):
    tarea = db.query(models.TareaDB).filter(models.TareaDB.id == tarea_id).first()
    if not tarea:
        raise HTTPException(status_code=404, detail="Tarea no encontrada")
    
    db.delete(tarea)
    db.commit()
    return {"mensaje": f"La tarea #{tarea_id} ha sido eliminada con éxito"}


@router.get("/trabajadores", response_model=List[schemas.EstadoTrabajadorSchema])
def ver_estado_trabajadores(
    disposicion: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(models.EstadoTrabajadorDB)
    if disposicion:
        query = query.filter(models.EstadoTrabajadorDB.disposicion == disposicion.upper())
    return query.all()


@router.patch("/trabajadores/{nombre_trabajador}/disposicion", response_model=schemas.EstadoTrabajadorSchema)
def cambiar_disposicion_manual(
    nombre_trabajador: str,
    nueva_disposicion: Literal["LIBRE", "OCUPADO", "NO_TRABAJANDO"] = Query(...),
    db: Session = Depends(get_db)
):
    trabajador = db.query(models.EstadoTrabajadorDB).filter(
        models.EstadoTrabajadorDB.nombre.ilike(nombre_trabajador)
    ).first()

    if not trabajador:
        raise HTTPException(status_code=404, detail="Trabajador no encontrado")

    trabajador.disposicion = nueva_disposicion
    if nueva_disposicion in ["LIBRE", "NO_TRABAJANDO"]:
        trabajador.tarea_actual = None

    db.commit()
    db.refresh(trabajador)
    return trabajador
