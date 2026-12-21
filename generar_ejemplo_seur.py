"""
Crea ejemplo_seur.txt: un fichero INVENTADO con el formato de la plantilla,
para probar los agentes mientras no haya un fichero real.
Ejecutar desde la carpeta CIM:   python generar_ejemplo_seur.py   (2500 envíos)
                                 python generar_ejemplo_seur.py 300 (300 envíos)
"""
import random
import sys

from agentes.lector import cargar_plantilla

p = cargar_plantilla()
OBS = ["", "", "", "FRAGIL - CONTIENE VIDRIO", "Dejar en conserjería, llamar al 612 345 678",
       "Caja muy pesada, entre dos personas", "Este lado arriba", "Entregar por la mañana"]
CENTROS = ["0812345", "0801000", "2800500", "4600200"]
CPS = ["08038", "08940", "28045", "46010", "08201"]


def linea(i, valores):
    base = p["posicion_base"]
    l = [" "] * (p["longitud_minima"] + 5)
    for c in p["campos"]:
        if c["inicio"] is None or c["id"] not in valores:
            continue
        ini, fin = c["inicio"] - base, c["fin"] - base
        v = str(valores[c["id"]])
        v = v.rjust(fin - ini, "0") if c.get("tipo") == "numero" else v.ljust(fin - ini)
        l[ini:fin] = list(v[: fin - ini])
    return "".join(l)


def generar(N: int = 2500, semilla: int = 7) -> list:
    """Devuelve las líneas del fichero: N envíos buenos y 2 con errores a propósito.
    Los tests la usan para crear ficheros pequeños sin tocar el disco."""
    random.seed(semilla)
    filas = []
    for i in range(1, N + 1):
        filas.append(linea(i, {
            "producto": "002", "servicio": "031", "nif_1": "B12345678", "nombre_1": "CLIENTE EJEMPLO SL",
            "nombre_2": "DESTINATARIO XXXXX", "via": "CALLE XXXXX", "poblacion": "BARCELONA",
            "cp": random.choice(CPS), "telefono": "600000000", "referencia": f"REF{i:06d}",
            "entrega_sabado": random.choice("NNNS"), "codigo_centro_seur": "081",
            "observaciones": ("PALET - VOLUMINOSO" if i % 40 == 0 else random.choice(OBS)), "ecb": f"{i:014d}", "peso": random.randint(1, 30),
            "largo": random.randint(20, 120), "alto": random.randint(10, 80), "ancho": random.randint(10, 60),
            "tipo_mercancia": "1", "cod_pais": "ES", "email": "xxx@xxx.com", "centro_seur": random.choices(CENTROS, weights=[3, 2, 4, 3])[0],
        }))
    filas.append(linea(N + 1, {"referencia": "REF-MAL", "cp": "8038", "peso": 0, "cod_pais": "ES"}))  # línea con errores
    filas.append("LINEA CORTADA")                                                             # línea incompleta
    return filas


if __name__ == "__main__":
    N = int(sys.argv[1]) if len(sys.argv) > 1 else 2500
    filas = generar(N)
    with open("ejemplo_seur.txt", "w", encoding="cp1252", newline="\r\n") as f:
        f.write("\n".join(filas) + "\n")
    print("Creado ejemplo_seur.txt con", len(filas), "líneas (", N, "buenas y 2 con errores a propósito).")
