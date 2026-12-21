"""
Copias de seguridad de la base de datos (almacen.db).

Una vez al día se hace una copia completa en la carpeta «copias», junto a
main.py, y se guardan las 7 más recientes. La copia usa la función de copia
en caliente de SQLite: es segura aunque el programa esté escribiendo.

    copias/almacen-2026-11-26.db
    copias/almacen-2026-11-25.db
    ...

Para recuperar un día: para el servidor, copia el fichero de ese día encima
de almacen.db y vuelve a arrancar.
"""
import datetime
import glob
import logging
import os
import sqlite3

RAIZ = os.path.dirname(os.path.abspath(__file__))
CARPETA = os.environ.get("CIM_COPIAS", os.path.join(RAIZ, "copias"))
MANTENER = int(os.environ.get("CIM_COPIAS_DIAS", "7"))
log = logging.getLogger("cim.copias")


def hacer_copia(ruta_bd: str) -> str | None:
    """Copia de hoy, si todavía no existe. Devuelve la ruta de la copia o None."""
    if not os.path.exists(ruta_bd):
        return None
    os.makedirs(CARPETA, exist_ok=True)
    hoy = datetime.date.today().isoformat()
    destino = os.path.join(CARPETA, f"almacen-{hoy}.db")
    if os.path.exists(destino):
        return None
    temporal = destino + ".tmp"
    origen = sqlite3.connect(ruta_bd, timeout=30)
    try:
        copia = sqlite3.connect(temporal)
        try:
            origen.backup(copia)
        finally:
            copia.close()
    finally:
        origen.close()
    os.replace(temporal, destino)          # la copia solo aparece cuando está completa
    for vieja in sorted(glob.glob(os.path.join(CARPETA, "almacen-*.db")))[:-MANTENER]:
        try:
            os.remove(vieja)
        except OSError:
            pass
    log.info("Copia de seguridad creada: %s", destino)
    return destino
