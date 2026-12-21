"""
Agente previsor de CIM: qué llega hoy, en qué camión y a qué hora.

Entrada: los envíos limpios del agente lector, los camiones previstos
(camiones_hoy.json) y lo aprendido de otros días (historico.json).

  1. Reparte los envíos entre los camiones según su centro de origen.
  2. Calcula por camión: bultos, peso, volumen, frágiles y voluminosos.
  3. Corrige con el histórico: retraso medio por origen y el % de bultos
     que suele llegar de más sobre lo anunciado.
  4. Saca la curva de llegadas hora a hora.
     -> Todo esto es CÁLCULO: código, sin IA.
  5. La IA solo redacta un comentario corto para el supervisor con lo
     que destaca del día. Si la IA no está, lo redacta el código.
"""
import math
from collections import defaultdict

from .comun import a_hhmm, a_min
from .ia import ErrorIA, preguntar_ia

SISTEMA = """Eres el agente previsor de CIM, un almacén de paquetería.
Recibes la previsión de llegadas del día ya calculada. Escribe para el supervisor un
comentario de 2 o 3 frases en español con lo más importante: hora punta, camiones que
coinciden, mercancía especial y avisos. Usa solo las cifras recibidas, no inventes."""
ESQUEMA = {"type": "object", "properties": {"comentario": {"type": "string"}}, "required": ["comentario"]}


def prever(envios: list, camiones: list, historico: dict, usar_ia: bool = True) -> dict:
    avisos = []
    factor = historico.get("factor_volumen", 1.0)
    retrasos = historico.get("retraso_medio_min", {})

    # 1. Reparto de envíos por camión (por centro de origen, en turnos si hay varios camiones)
    camiones_por_centro = defaultdict(list)
    for c in camiones:
        for centro in c["centros_origen"]:
            camiones_por_centro[centro].append(c["id"])
    asignados, sin_camion, turno = defaultdict(list), [], defaultdict(int)
    for e in envios:
        ids = camiones_por_centro.get(e.get("centro_seur"))
        if not ids:
            sin_camion.append(e)
            continue
        asignados[ids[turno[e["centro_seur"]] % len(ids)]].append(e)
        turno[e["centro_seur"]] += 1

    bultos_estimados = any(e.get("numero_bultos") is None for e in envios)
    if bultos_estimados:
        avisos.append("El fichero no trae 'Número de bultos': se cuenta 1 bulto por envío. "
                      "La previsión será más baja que la realidad si hay envíos de varias cajas.")
    if sin_camion:
        centros = sorted({e.get("centro_seur") or "?" for e in sin_camion})
        avisos.append(f"{len(sin_camion)} envíos no tienen camión previsto (centros {', '.join(centros)}).")

    # 2 y 3. Previsión por camión
    previsiones = []
    for c in camiones:
        lista = asignados.get(c["id"], [])
        if not lista:
            avisos.append(f"El camión {c['id']} ({c['origen']}) no trae ningún envío del fichero.")
        bultos = sum(e.get("numero_bultos") or 1 for e in lista)
        retraso = retrasos.get(c["origen"], 0)
        manip = [e.get("manipulacion") or {} for e in lista]
        previsiones.append({
            "camion": c["id"],
            "origen": c["origen"],
            "hora_prevista": c["hora_prevista"],
            "retraso_medio_min": retraso,
            "llegada_estimada": a_hhmm(a_min(c["hora_prevista"]) + retraso),
            "envios": len(lista),
            "bultos_anunciados": bultos,
            "bultos_estimados": math.ceil(bultos * factor),
            "peso_kg": round(sum(e.get("peso") or 0 for e in lista), 1),
            "volumen_m3": round(sum(e.get("volumen_m3") or 0 for e in lista), 2),
            "fragiles": sum(1 for m in manip if m.get("fragil")),
            "voluminosos": sum(1 for m in manip if m.get("voluminoso")),
            "manipulacion_especial": sum(1 for m in manip if m.get("manipulacion_especial")),
        })
    previsiones.sort(key=lambda p: a_min(p["llegada_estimada"]))

    # 4. Curva de llegadas por hora
    curva = defaultdict(lambda: {"camiones": [], "bultos": 0})
    for p in previsiones:
        franja = a_hhmm(a_min(p["llegada_estimada"]) // 60 * 60)
        curva[franja]["camiones"].append(p["camion"])
        curva[franja]["bultos"] += p["bultos_estimados"]
    curva = [{"franja": k, **v} for k, v in sorted(curva.items())]
    punta = max(curva, key=lambda f: f["bultos"]) if curva else None

    resultado = {
        "camiones": previsiones,
        "llegadas_por_hora": curva,
        "hora_punta": punta,
        "totales": {
            "camiones": len(previsiones),
            "bultos_estimados": sum(p["bultos_estimados"] for p in previsiones),
            "peso_kg": round(sum(p["peso_kg"] for p in previsiones), 1),
            "volumen_m3": round(sum(p["volumen_m3"] for p in previsiones), 2),
            "envios_sin_camion": len(sin_camion),
        },
        "bultos_son_estimados": bultos_estimados,
        "avisos": avisos,
    }
    resultado["comentario"] = _comentario(resultado, usar_ia)
    return resultado


def _comentario(r: dict, usar_ia: bool) -> str:
    if usar_ia:
        datos = {k: r[k] for k in ("totales", "llegadas_por_hora", "hora_punta", "avisos")}
        datos["especiales"] = {k: sum(c[k] for c in r["camiones"]) for k in ("fragiles", "voluminosos", "manipulacion_especial")}
        try:
            return preguntar_ia(SISTEMA, datos, ESQUEMA)["comentario"]
        except ErrorIA:
            pass
    t, p = r["totales"], r["hora_punta"]
    texto = f"Hoy llegan {t['camiones']} camiones con unos {t['bultos_estimados']} bultos."
    if p:
        texto += f" La hora punta es a las {p['franja']} con {p['bultos']} bultos ({len(p['camiones'])} camiones)."
    return texto
