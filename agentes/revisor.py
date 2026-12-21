"""
Agente revisor de CIM (primera versión).

Recibe las predicciones activas y UNA recomendación del panel de IA y decide si
la recomendación puede llegar al supervisor. Solo mira los datos, no el
razonamiento de quien la propuso.

Orden de trabajo:
  1. Comprobaciones con código (rápidas y exactas).
  2. Comprobación de coherencia con IA: ¿la recomendación empeora alguna predicción?
  3. Si la IA falla o duda, ESCALAR: nunca se aprueba nada a ciegas.

Con Jev activo (agentes/jev.py, variable CIM_JEV_CLAVE) el paso 2 cambia:
  · Jev elige APROBADA / DEVUELTA / ESCALAR y da su % de confianza real.
  · Si la confianza llega al umbral (90 % por defecto), su veredicto vale y
    el LLM solo redacta el motivo para el supervisor.
  · Si no llega, ESCALAR: decide el supervisor.
  · Si Jev no responde, se usa el LLM como siempre.
"""
from . import jev
from .ia import ErrorIA, preguntar_ia

SISTEMA = """Eres el agente revisor de CIM, un sistema que organiza un almacén de paquetería.
El flujo del almacén es: Descarga -> Inducción -> Clasificación -> Carga.
Recibes las PREDICCIONES activas y una RECOMENDACIÓN. Decide si la recomendación es coherente.

Reglas:
- DEVUELTA si la recomendación agrava un problema previsto. Ejemplo: si se prevé saturación
  en una etapa, reforzar una etapa ANTERIOR mete aún más paquetes en ella y la empeora.
- DEVUELTA si la recomendación no tiene que ver con ningún problema real y hay una predicción
  de aviso más urgente sin atender.
- APROBADA si ayuda o, al menos, no empeora ninguna predicción.
- ESCALAR si faltan datos para decidirlo.
Usa solo los datos recibidos; no inventes cifras. El motivo, en español, en una o dos frases."""

ESQUEMA = {
    "type": "object",
    "properties": {
        "veredicto": {"type": "string", "enum": ["APROBADA", "DEVUELTA", "ESCALAR"]},
        "motivo": {"type": "string"},
        "prediccion_afectada": {"type": "string"},
    },
    "required": ["veredicto", "motivo"],
}


# Las tres opciones para Jev, con las mismas reglas que el texto SISTEMA
OPCIONES_JEV = {
    "APROBADA": "La recomendación ayuda o, al menos, no empeora ninguna predicción.",
    "DEVUELTA": "La recomendación agrava un problema previsto (por ejemplo, refuerza una etapa anterior a "
                "una que se va a saturar) o no atiende un aviso más urgente.",
    "ESCALAR": "Faltan datos para decidirlo.",
}
INSTRUCCIONES_JEV = ("Almacén de paquetería con el flujo Descarga -> Inducción -> Clasificación -> Carga. "
                     "¿La recomendación es coherente con las predicciones activas?")

SISTEMA_MOTIVO = """Eres el agente revisor de CIM, un almacén de paquetería.
Ya se ha decidido el VEREDICTO sobre la recomendación. Explica al supervisor el motivo en español,
en una o dos frases, usando solo los datos recibidos."""
ESQUEMA_MOTIVO = {"type": "object", "properties": {"motivo": {"type": "string"}}, "required": ["motivo"]}


def _revisar_con_jev(datos: dict) -> dict:
    veredicto, confianza = jev.elegir(datos, INSTRUCCIONES_JEV, OPCIONES_JEV)
    pct = round(confianza * 100)
    if veredicto == "ESCALAR" or confianza < jev.UMBRAL:
        return {"veredicto": "ESCALAR", "confianza": confianza, "comprobacion": "jev",
                "motivo": f"El revisor duda ({pct} % de confianza en «{veredicto.lower()}»): decide tú."}
    try:
        motivo = preguntar_ia(SISTEMA_MOTIVO, {**datos, "veredicto": veredicto}, ESQUEMA_MOTIVO)["motivo"]
    except ErrorIA:
        motivo = OPCIONES_JEV[veredicto]
    return {"veredicto": veredicto, "motivo": motivo, "confianza": confianza, "comprobacion": "jev"}


def _comprobar_forma(predicciones: list, recomendacion: dict) -> str | None:
    """Comprobaciones con código. Devuelve el motivo del fallo o None si todo está bien."""
    if not isinstance(recomendacion, dict) or not recomendacion.get("texto"):
        return "La recomendación no tiene texto."
    if recomendacion.get("prioridad") not in (None, "Crítica", "Alta", "Media", "Baja"):
        return f"Prioridad desconocida: {recomendacion.get('prioridad')}"
    if not isinstance(predicciones, list):
        return "Las predicciones deben ser una lista."
    return None


def revisar(predicciones: list, recomendacion: dict) -> dict:
    fallo = _comprobar_forma(predicciones, recomendacion)
    if fallo:
        return {"veredicto": "DEVUELTA", "motivo": fallo, "comprobacion": "forma"}

    # Al modelo solo le pasamos lo necesario: menos texto, menos confusión.
    datos = {
        "predicciones": [
            {"id": p.get("id"), "nivel": p.get("nivel"), "texto": p.get("texto"), "detalle": p.get("detalle")}
            for p in predicciones if p.get("nivel") != "ok"
        ],
        "recomendacion": {
            "tipo": recomendacion.get("tipo"),
            "prioridad": recomendacion.get("prioridad"),
            "texto": recomendacion.get("texto"),
            "detalle": recomendacion.get("detalle") or recomendacion.get("motivo"),
        },
    }
    if not datos["predicciones"]:
        return {"veredicto": "APROBADA", "motivo": "No hay predicciones de aviso que pueda empeorar.",
                "comprobacion": "forma"}

    if jev.activo():
        try:
            return _revisar_con_jev(datos)
        except ErrorIA:
            pass   # Jev no responde: se sigue con el LLM

    try:
        r = preguntar_ia(SISTEMA, datos, ESQUEMA)
    except ErrorIA as e:
        return {"veredicto": "ESCALAR", "motivo": f"El revisor no pudo decidir: {e}", "comprobacion": "ia"}

    r["comprobacion"] = "coherencia"
    return r


# =====================================================================
#  Revisión del PLAN DIARIO (del agente planificador)
#  Todo con código: son comprobaciones exactas, no opiniones.
# =====================================================================
def revisar_plan(plan: dict, prevision: dict, centro: dict) -> dict:
    """
    DEVUELTO  -> el plan tiene errores que el planificador puede corregir.
    ESCALAR   -> el plan es correcto, pero faltan recursos (mozos o muelles):
                 solo el supervisor puede resolverlo.
    APROBADO  -> sin problemas.
    """
    from .comun import a_min   # import local para no cambiar la cabecera del fichero

    errores, falta_recursos = [], []
    muelles_rampa = {m["id"] for m in centro["muelles"] if m.get("rampa")}

    # 1. Todos los bultos previstos están planificados
    previstos = sum(c["bultos_estimados"] for c in prevision["camiones"])
    planificados = sum(a["bultos"] for a in plan["muelles"])
    if previstos != planificados:
        errores.append(f"Se prevén {previstos} bultos y el plan descarga {planificados}.")

    # 2. Dos camiones no pueden estar a la vez en el mismo muelle
    por_muelle = {}
    for a in plan["muelles"]:
        por_muelle.setdefault(a["muelle"], []).append((a_min(a["inicio"]), a_min(a["fin"]), a["camion"]))
    for m, lista in por_muelle.items():
        lista.sort()
        for (i1, f1, c1), (i2, f2, c2) in zip(lista, lista[1:]):
            if i2 < f1:
                errores.append(f"{c1} y {c2} coinciden en el muelle {m}.")

    # 3. Voluminosos a muelle con rampa
    for a in plan["muelles"]:
        if a["voluminosos"] >= centro.get("voluminosos_para_rampa", 1) and muelles_rampa and a["muelle"] not in muelles_rampa:
            errores.append(f"{a['camion']} trae {a['voluminosos']} voluminosos y va a {a['muelle']}, sin rampa.")

    # 4. Esperas de camiones. Si sobra gente mientras el camión espera, es un error
    #    del plan (se puede descargar más rápido a los que ocupan los muelles);
    #    si no sobra nadie o ya se reforzó, faltan muelles: decide el supervisor.
    reserva = {d["franja"][:5]: d["reserva"] for d in plan["dotacion"]}
    refuerzo = set()
    for a in plan["muelles"]:
        if a["espera_min"] <= centro["espera_maxima_min"]:
            continue
        lleg, ini = a_min(a["llegada_estimada"]), a_min(a["inicio"])
        bloquean = {b["camion"] for b in plan["muelles"]
                    if b["camion"] != a["camion"] and a_min(b["inicio"]) < ini and a_min(b["fin"]) > lleg
                    and b["mozos"] < centro.get("mozos_max_por_muelle", b["mozos"])}
        horas = {f"{h:02d}:00" for h in range(lleg // 60, ini // 60 + 1)}
        sobra = min((reserva.get(h, 0) for h in horas), default=0)
        texto = (f"{a['camion']} esperará {a['espera_min']} min para descargar en {a['muelle']} "
                 f"(llega {a['llegada_estimada']}, empieza {a['inicio']}).")
        if bloquean and sobra >= 2:
            errores.append(texto + f" Hay {sobra} mozos de reserva: reforzar la descarga de {', '.join(sorted(bloquean))}.")
            refuerzo |= bloquean
        else:
            falta_recursos.append(texto + " No hay muelles libres ni margen para descargar más rápido.")

    # 5. Personal: no se puede planificar más gente de la que hay, y cada zona debe cubrir su carga
    for d in plan["dotacion"]:
        if d["asignados"] > d["disponibles"]:
            errores.append(f"{d['franja']}: se planifican {d['asignados']} mozos y solo hay {d['disponibles']}.")
            continue
        for e, v in d["etapas"].items():
            if v["asignados"] < v["necesarios"]:
                falta_recursos.append(f"{d['franja']}: cuello de botella en {e}, faltan {v['necesarios'] - v['asignados']} "
                                      f"mozos ({v['asignados']} de {v['necesarios']} para {v['bultos']} bultos).")
        if d["etapas"]["descarga"]["bultos"] and d["disponibles"] == 0:
            falta_recursos.append(f"{d['franja']}: hay descargas previstas y ningún turno trabajando.")

    if errores:
        veredicto = "DEVUELTO"
    elif falta_recursos:
        veredicto = "ESCALAR"
    else:
        veredicto = "APROBADO"
    return {"veredicto": veredicto, "problemas": errores + falta_recursos,
            "errores_del_plan": errores, "falta_de_recursos": falta_recursos, "refuerzo": sorted(refuerzo)}
