"""
Prueba de los 4 agentes juntos (plan diario) SIN arrancar el servidor.
Ejecutar desde la carpeta CIM:
    python probar_plan_diario.py                      (usa ejemplo_seur.txt)
    python probar_plan_diario.py ruta\\fichero.txt     (un fichero real)
    python probar_plan_diario.py ejemplo_seur.txt sin-ia   (solo código, más rápido)
"""
import sys

from agentes.orquestador import plan_diario

ruta = sys.argv[1] if len(sys.argv) > 1 else "ejemplo_seur.txt"
usar_ia = "sin-ia" not in sys.argv
with open(ruta, "rb") as f:
    r = plan_diario(f.read(), usar_ia=usar_ia)

print("=" * 70, "\nESTADO:", r["estado"], "\n" + "=" * 70)
print("\nPASOS")
for p in r["pasos"]:
    print("  ·", p)
print("\nPREVISIÓN:", r["prevision"]["comentario"])
for a in r["prevision"]["avisos"]:
    print("  ! ", a)
print("\nMUELLES")
for a in r["plan"]["muelles"]:
    espera = f"  ESPERA {a['espera_min']} min" if a["espera_min"] else ""
    print(f"  {a['muelle']}  {a['inicio']}-{a['fin']}  {a['camion']} {a['origen']:<10} {a['bultos']:>4} bultos{espera}")
print("\nMOZOS POR HORA      Desc Ind Clas Carga  | asignados / disponibles")
for d in r["plan"]["dotacion"]:
    if not d["asignados"]:
        continue
    e = d["etapas"]
    marca = lambda k: f"{e[k]['asignados']}{'*' if e[k]['asignados'] < e[k]['necesarios'] else ' '}"
    print(f"  {d['franja']}   {marca('descarga'):>4} {marca('induccion'):>3} {marca('clasificacion'):>4} {marca('carga'):>5}  | {d['asignados']} / {d['disponibles']}")
print("  (* = menos mozos de los necesarios: cuello de botella)")
print("\nREVISOR:", r["revision"]["veredicto"])
for p in r["revision"]["problemas"]:
    print("  - ", p)
print("\nPARA EL SUPERVISOR:", r["plan"]["explicacion"]["explicacion"])
for s in r["plan"]["explicacion"]["sugerencias"]:
    print("  → ", s)
