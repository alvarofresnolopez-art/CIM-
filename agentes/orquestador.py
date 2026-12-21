"""
Orquestador del plan diario: hace trabajar a los 4 agentes en orden.

    fichero SEUR -> LECTOR -> PREVISOR -> PLANIFICADOR <-> REVISOR -> supervisor

Si el revisor DEVUELVE el plan, el planificador lo rehace en modo ajustado
(con la plantilla real y reforzando las descargas que el revisor indique)
y se vuelve a revisar. Máximo 2 intentos.
"""
from .comun import cargar_datos
from .lector import leer_fichero
from .planificador import explicar, planificar
from .previsor import prever
from .revisor import revisar_plan

MAX_INTENTOS = 2
ESTADO = {"APROBADO": "LISTO_PARA_SUPERVISOR", "ESCALAR": "NECESITA_DECISION", "DEVUELTO": "NO_VALIDO"}


def plan_diario(fichero: bytes, camiones: list | None = None, usar_ia: bool = True) -> dict:
    centro = cargar_datos("centro.json")
    historico = cargar_datos("historico.json")
    camiones = camiones if camiones is not None else cargar_datos("camiones_hoy.json")["camiones"]
    pasos = []

    lectura = leer_fichero(fichero, usar_ia=usar_ia)
    pasos.append(f"Lector: {lectura['resumen']['envios_validos']} envíos válidos, "
                 f"{lectura['resumen']['lineas_con_error']} líneas con error.")

    prevision = prever(lectura["envios"], camiones, historico, usar_ia=usar_ia)
    pasos.append(f"Previsor: {prevision['totales']['camiones']} camiones, "
                 f"{prevision['totales']['bultos_estimados']} bultos estimados.")

    ajustado, refuerzo = False, set()
    for intento in range(1, MAX_INTENTOS + 1):
        plan = planificar(prevision, centro, ajustado=ajustado, refuerzo=refuerzo)
        revision = revisar_plan(plan, prevision, centro)
        pasos.append(f"Planificador (intento {intento}, modo {plan['modo']}) -> Revisor: {revision['veredicto']}"
                     + (f" ({len(revision['problemas'])} problemas)" if revision["problemas"] else ""))
        if revision["veredicto"] != "DEVUELTO":
            break
        ajustado, refuerzo = True, refuerzo | set(revision["refuerzo"])

    plan["explicacion"] = explicar(plan, revision, prevision, usar_ia=usar_ia)
    return {
        "estado": ESTADO[revision["veredicto"]],
        "pasos": pasos,
        "plan": plan,
        "revision": revision,
        "prevision": prevision,
        "lectura": {"resumen": lectura["resumen"], "errores": lectura["errores"], "avisos_plantilla": lectura["avisos_plantilla"]},
    }
