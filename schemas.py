from pydantic import BaseModel, ConfigDict
from typing import Optional

class TareaSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    asignado_a: str
    consigna: str
    prioridad: str
    estado: str
    codigo_paquete: Optional[str] = None
    zona_almacen: Optional[str] = None
    peso_kg: Optional[float] = None
    destino: Optional[str] = None


class EstadoTrabajadorSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    nombre: str
    disposicion: str
    tarea_actual: Optional[str] = None


class IncidenciaSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reportada_por: str
    tarea_id: Optional[int] = None
    tipo: str
    descripcion: str
    zona: Optional[str] = None
    prioridad: str
    estado: str