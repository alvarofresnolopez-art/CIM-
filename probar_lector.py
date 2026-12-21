"""
Prueba del agente lector SIN arrancar el servidor.
Ejecutar desde la carpeta CIM:
    python probar_lector.py                      (usa ejemplo_seur.txt)
    python probar_lector.py ruta\\al\\fichero.txt  (un fichero real)
"""
import json
import sys

from agentes.lector import leer_fichero

ruta = sys.argv[1] if len(sys.argv) > 1 else "ejemplo_seur.txt"
with open(ruta, "rb") as f:
    r = leer_fichero(f.read())

print("AVISOS DE LA PLANTILLA")
for a in r["avisos_plantilla"]:
    print("  -", a)
print("\nRESUMEN")
print(json.dumps(r["resumen"], ensure_ascii=False, indent=2))
print("\nLÍNEAS CON ERROR")
for e in r["errores"]:
    print(f"  línea {e['linea']}: {e['error']}")
print("\nPRIMER ENVÍO LEÍDO (sin datos personales)")
print(json.dumps(r["envios"][0] if r["envios"] else {}, ensure_ascii=False, indent=2))
