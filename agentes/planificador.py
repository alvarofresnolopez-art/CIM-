"""
Agente planificador de CIM: qué camión va a cada muelle, a qué hora, y
cuántos mozos hacen falta en cada zona en cada hora.

Entrada: la previsión del agente previsor y los datos del centro (centro.json).

  1. Muelles: cada camión, por orden de llegada, al muelle que quede libre
     antes (los que traen muchos voluminosos, a un muelle con rampa).
  2. Carga de trabajo: los bultos de cada descarga pasan por inducción,
     clasificación y carga con los desfases del centro; se suman por hora.
  3. Mozos: los necesarios por zona y hora según la productividad.
       - modo normal: se asigna lo necesario (puede pasarse de la plantilla).
       - modo ajustado: se reparte la plantilla real: primero los mínimos,
         luego el resto según la necesidad de cada zona.
       - si el revisor lo pide, los camiones que bloquean un muelle se
         descargan con más mozos para que el siguiente no espere.
     -> Todo esto es un ALGORITMO: código, siempre igual ante los mismos datos.
  4. La IA solo explica el plan al supervisor y propone soluciones cuando
     hay problemas que el algoritmo no puede resolver (faltan mozos o muelles).
"""
import math
from collections import defaultdict

from .comun import a_hhmm, a_min
from .ia import ErrorIA, preguntar_ia

ETAPAS = ["descarga", "induccion", "clasificacion", "carga"]
NOMBRE_ETAPA = {"descarga": "Descarga", "induccion": "Inducción", "clasificacion": "Clasificación", "carga": "Carga"}

SISTEMA = """Eres el agente planificador de CIM, un almacén de paquetería.
Recibes el plan del día ya calculado y la revisión con sus problemas.
Explica el plan al supervisor en 2 o 3 frases en español y, si hay problemas, propón
hasta 3 soluciones concretas y realistas (adelantar o alargar un turno, pedir refuerzos,
pedir a un transportista que adelante o retrase la llegada, abrir otro muelle...).
Usa solo las cifras recibidas. No propongas nada que ponga en riesgo la seguridad."""
ESQUEMA = {
    "type": "object",
    "properties": {"explicacion": {"type": "string"}, "sugerencias": {"type": "array", "items": {"type": "string"}}},
    "required": ["explicacion", "sugerencias"],
}


def disponibles(centro: dict, minuto: int) -> int:
    return sum(t["mozos"] for t in centro["turnos"] if a_min(t["inicio"]) <= minuto < a_min(t["fin"]))


def planificar(prevision: dict, centro: dict, ajustado: bool = False, refuerzo: set | None = None) -> dict:
    """refuerzo: camiones que el revisor pide descargar con más mozos para que no esperen otros."""
    refuerzo = refuerzo or set()
    prod = centro["productividad_bultos_hora"]
    mpm = centro["mozos_por_muelle"]
    muelles = [m for m in centro["muelles"] if m["tipo"] == "entrada"]
    hay_rampa = any(m.get("rampa") for m in muelles)
    libre = {m["id"]: 0 for m in muelles}

    # 1. Muelles
    asignacion = []
    for c in prevision["camiones"]:
        if c["bultos_estimados"] == 0:
            continue
        llegada = a_min(c["llegada_estimada"])
        necesita_rampa = hay_rampa and c["voluminosos"] >= centro.get("voluminosos_para_rampa", 1)
        candidatos = [m for m in muelles if m.get("rampa") or not necesita_rampa]
        # el que antes quede libre; a igualdad, los muelles sin rampa se dejan para quien no la necesita
        m = min(candidatos, key=lambda m: (max(llegada, libre[m["id"]]), bool(m.get("rampa")) != bool(c["voluminosos"]), m["id"]))
        inicio = max(llegada, libre[m["id"]])
        mozos = centro.get("mozos_max_por_muelle", mpm) if c["camion"] in refuerzo else mpm
        duracion = math.ceil(c["bultos_estimados"] / (mozos * prod["descarga"]) * 60)
        fin = inicio + duracion
        libre[m["id"]] = fin + centro["cambio_camion_min"]
        asignacion.append({
            "camion": c["camion"], "origen": c["origen"], "muelle": m["id"], "rampa": bool(m.get("rampa")),
            "llegada_estimada": c["llegada_estimada"], "inicio": a_hhmm(inicio), "fin": a_hhmm(fin),
            "espera_min": inicio - llegada, "bultos": c["bultos_estimados"], "mozos": mozos,
            "fragiles": c["fragiles"], "voluminosos": c["voluminosos"],
            "_ini": inicio, "_fin": fin,
        })

    # 2. Carga de trabajo por hora y etapa
    bultos = defaultdict(lambda: defaultdict(float))
    min_descarga = defaultdict(float)            # minutos-persona de descarga en cada hora
    for a in asignacion:
        dur = a["_fin"] - a["_ini"]
        por_min = a["bultos"] / dur
        for t in range(a["_ini"], a["_fin"]):
            min_descarga[t // 60] += a["mozos"]
            for e in ETAPAS:
                bultos[(t + centro["desfase_min"][e]) // 60][e] += por_min

    horas_turno = [h for h in range(24) if disponibles(centro, h * 60) > 0]
    horas_trabajo = [h for h in bultos if h not in horas_turno]
    horas = sorted(set(horas_turno) | set(horas_trabajo))

    # 3. Mozos por zona y hora
    dotacion = []
    for h in horas:
        disp = disponibles(centro, h * 60)
        hay_trabajo = h in bultos
        nec = {}
        for e in ETAPAS:
            if not hay_trabajo:
                nec[e] = 0
            elif e == "descarga":
                nec[e] = math.ceil(min_descarga[h] / 60)
            else:
                nec[e] = math.ceil(bultos[h][e] / prod[e])
            if hay_trabajo and disp:
                nec[e] = max(nec[e], centro["dotacion_minima"][e])
        asig = dict(nec) if not ajustado else _repartir(nec, disp, centro["dotacion_minima"] if hay_trabajo else {})
        dotacion.append({
            "franja": f"{a_hhmm(h * 60)}-{a_hhmm(h * 60 + 60)}",
            "disponibles": disp,
            "asignados": sum(asig.values()),
            "reserva": max(0, disp - sum(asig.values())),
            "etapas": {e: {"bultos": round(bultos[h][e]), "necesarios": nec[e], "asignados": asig[e]} for e in ETAPAS},
        })

    tareas = [f"{a['inicio']}-{a['fin']} · Descargar {a['camion']} ({a['origen']}) en {a['muelle']} · {a['mozos']} mozos · "
              f"{a['bultos']} bultos" + (f" · {a['fragiles']} frágiles" if a['fragiles'] else "")
              + (f" · {a['voluminosos']} voluminosos" if a['voluminosos'] else "") for a in asignacion]
    tareas += [f"{d['franja']} · " + " · ".join(f"{NOMBRE_ETAPA[e]}: {d['etapas'][e]['asignados']}" for e in ETAPAS)
               for d in dotacion if d["asignados"]]

    for a in asignacion:
        a.pop("_ini"), a.pop("_fin")
    return {"modo": "ajustado" if ajustado else "normal", "muelles": asignacion, "dotacion": dotacion, "tareas": tareas}


def _repartir(nec: dict, disp: int, minimos: dict) -> dict:
    """Reparte la plantilla real: primero mínimos, luego según lo que falta en cada zona."""
    asig = {e: min(nec[e], minimos.get(e, 0)) for e in ETAPAS}
    resto = disp - sum(asig.values())
    while resto > 0:
        faltan = {e: nec[e] - asig[e] for e in ETAPAS if nec[e] > asig[e]}
        if not faltan:
            break
        e = max(faltan, key=lambda x: faltan[x] / max(1, nec[x]))   # a la zona que proporcionalmente más le falta
        asig[e] += 1
        resto -= 1
    return asig


def explicar(plan: dict, revision: dict, prevision: dict, usar_ia: bool = True) -> dict:
    if usar_ia:
        datos = {
            "comentario_previsor": prevision.get("comentario"),
            "muelles": [{k: a[k] for k in ("camion", "muelle", "llegada_estimada", "inicio", "espera_min", "bultos")} for a in plan["muelles"]],
            "dotacion": [{"franja": d["franja"], "disponibles": d["disponibles"], "asignados": d["asignados"]} for d in plan["dotacion"] if d["asignados"]],
            "veredicto_revisor": revision["veredicto"],
            "problemas": revision["problemas"],
        }
        try:
            return preguntar_ia(SISTEMA, datos, ESQUEMA)
        except ErrorIA:
            pass
    n = len(plan["muelles"])
    texto = f"Plan con {n} descargas en {len({a['muelle'] for a in plan['muelles']})} muelles."
    if revision["problemas"]:
        n = len(revision["problemas"])
        texto += (" El revisor ha encontrado 1 problema que necesita una decisión." if n == 1
                  else f" El revisor ha encontrado {n} problemas que necesitan una decisión.")
    return {"explicacion": texto, "sugerencias": []}
