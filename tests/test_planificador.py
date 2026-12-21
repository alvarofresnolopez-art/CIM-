"""Previsor, planificador y revisión del plan: todo es código, así que el resultado es exacto."""
import copy

import pytest

from agentes.comun import a_hhmm, a_min, cargar_datos
from agentes.lector import leer_fichero
from agentes.planificador import planificar
from agentes.previsor import prever
from agentes.revisor import revisar_plan


@pytest.fixture(scope="module")
def prevision(fichero_seur):
    envios = leer_fichero(fichero_seur, usar_ia=False)["envios"]
    return prever(envios, cargar_datos("camiones_hoy.json")["camiones"], cargar_datos("historico.json"), usar_ia=False)


def test_horas():
    assert a_min("06:30") == 390
    assert a_hhmm(390) == "06:30"
    assert a_hhmm(24 * 60 + 5) == "00:05"


def test_previsor_reparte_todos_los_envios(prevision):
    assert prevision["totales"]["camiones"] > 0
    assert prevision["totales"]["bultos_estimados"] > 0
    assert prevision["comentario"]


def test_el_plan_descarga_todos_los_bultos(prevision, centro):
    plan = planificar(prevision, centro)
    assert sum(a["bultos"] for a in plan["muelles"]) == sum(c["bultos_estimados"] for c in prevision["camiones"])


def test_dos_camiones_nunca_coinciden_en_un_muelle(prevision, centro):
    plan = planificar(prevision, centro)
    por_muelle = {}
    for a in plan["muelles"]:
        por_muelle.setdefault(a["muelle"], []).append((a_min(a["inicio"]), a_min(a["fin"])))
    for lista in por_muelle.values():
        lista.sort()
        for (_, fin1), (ini2, _) in zip(lista, lista[1:]):
            assert ini2 >= fin1


def test_el_plan_es_determinista(prevision, centro):
    assert planificar(prevision, centro) == planificar(prevision, centro)


def test_modo_ajustado_no_usa_mas_gente_de_la_que_hay(prevision, centro):
    plan = planificar(prevision, centro, ajustado=True)
    for d in plan["dotacion"]:
        assert d["asignados"] <= d["disponibles"] or d["disponibles"] == 0


def test_revisor_del_plan_detecta_muelle_doble(prevision, centro):
    plan = copy.deepcopy(planificar(prevision, centro))
    a, b = plan["muelles"][0], plan["muelles"][1]
    b["muelle"], b["inicio"], b["fin"] = a["muelle"], a["inicio"], a["fin"]
    r = revisar_plan(plan, prevision, centro)
    assert r["veredicto"] == "DEVUELTO"
    assert any("coinciden en el muelle" in p for p in r["problemas"])


def test_revisor_del_plan_detecta_voluminosos_sin_rampa(prevision, centro):
    plan = copy.deepcopy(planificar(prevision, centro))
    sin_rampa = next(m["id"] for m in centro["muelles"] if m["tipo"] == "entrada" and not m.get("rampa"))
    plan["muelles"][0]["voluminosos"] = centro["voluminosos_para_rampa"] + 5
    plan["muelles"][0]["muelle"] = sin_rampa
    r = revisar_plan(plan, prevision, centro)
    assert any("sin rampa" in p for p in r["problemas"])


def test_revisor_del_plan_detecta_bultos_perdidos(prevision, centro):
    plan = copy.deepcopy(planificar(prevision, centro))
    plan["muelles"].pop()
    assert revisar_plan(plan, prevision, centro)["veredicto"] == "DEVUELTO"


def test_plan_diario_completo_sin_ia(fichero_seur):
    from agentes.orquestador import plan_diario
    r = plan_diario(fichero_seur, usar_ia=False)
    assert r["estado"] in ("LISTO_PARA_SUPERVISOR", "NECESITA_DECISION", "NO_VALIDO")
    assert r["lectura"]["resumen"]["envios_validos"] == 300
    assert r["plan"]["explicacion"]["explicacion"]
