from sqlalchemy import Column, Integer, String, Float
from database import Base

class TareaDB(Base):
    __tablename__ = "tareas"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    asignado_a = Column(String, index=True)
    consigna = Column(String)
    prioridad = Column(String, default="MEDIA")
    estado = Column(String, default="PENDIENTE")
    
    # Datos del Paquete
    codigo_paquete = Column(String, index=True, nullable=True)
    zona_almacen = Column(String, nullable=True)
    peso_kg = Column(Float, nullable=True)
    destino = Column(String, nullable=True)


class EstadoTrabajadorDB(Base):
    __tablename__ = "trabajadores"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    nombre = Column(String, unique=True, index=True)
    disposicion = Column(String, default="LIBRE")
    tarea_actual = Column(String, nullable=True)


class IncidenciaDB(Base):
    __tablename__ = "incidencias"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    reportada_por = Column(String)
    tarea_id = Column(Integer, nullable=True)  # faltaba: la ruta POST /trabajador/incidencias ya lo enviaba
    tipo = Column(String)
    descripcion = Column(String)
    zona = Column(String, nullable=True)
    prioridad = Column(String, default="MEDIA")
    estado = Column(String, default="ABIERTA")