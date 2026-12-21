"""Utilidades compartidas por los agentes: horas y ficheros de datos del centro."""
import json
import os

CARPETA_DATOS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "datos_centro")


def a_min(hhmm: str) -> int:
    """'06:30' -> 390 minutos desde medianoche."""
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def a_hhmm(minutos: float) -> str:
    minutos = int(round(minutos))
    return f"{(minutos // 60) % 24:02d}:{minutos % 60:02d}"


def cargar_datos(nombre: str):
    """Lee un fichero JSON de la carpeta datos_centro (centro.json, camiones_hoy.json, historico.json)."""
    with open(os.path.join(CARPETA_DATOS, nombre), encoding="utf-8") as f:
        return json.load(f)
