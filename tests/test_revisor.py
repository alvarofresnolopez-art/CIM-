"""Revisor de recomendaciones: nunca aprueba a ciegas."""
from agentes import revisor

PRED = [{"id": "p1", "nivel": "alto", "texto": "Saturación prevista en Clasificación a las 07:00"}]
REC = {"texto": "Reforzar Inducción con 2 personas", "prioridad": "Alta", "tipo": "personal"}


def test_sin_texto_se_devuelve():
    r = revisor.revisar(PRED, {"prioridad": "Alta"})
    assert r["veredicto"] == "DEVUELTA"


def test_prioridad_desconocida_se_devuelve():
    r = revisor.revisar(PRED, {**REC, "prioridad": "Urgentísima"})
    assert r["veredicto"] == "DEVUELTA"


def test_sin_avisos_se_aprueba_sin_preguntar_a_la_ia(sin_ia):
    r = revisor.revisar([{"id": "p0", "nivel": "ok", "texto": "Todo bien"}], REC)
    assert r["veredicto"] == "APROBADA"


def test_si_la_ia_falla_se_escala(sin_ia):
    r = revisor.revisar(PRED, REC)
    assert r["veredicto"] == "ESCALAR"


def test_usa_la_respuesta_de_la_ia(monkeypatch):
    monkeypatch.setattr(revisor, "preguntar_ia",
                        lambda *a, **k: {"veredicto": "DEVUELTA", "motivo": "Empeora Clasificación."})
    r = revisor.revisar(PRED, REC)
    assert r["veredicto"] == "DEVUELTA" and r["comprobacion"] == "coherencia"


def test_jev_con_poca_confianza_escala(monkeypatch):
    monkeypatch.setattr(revisor.jev, "activo", lambda: True)
    monkeypatch.setattr(revisor.jev, "elegir", lambda *a, **k: ("APROBADA", 0.6))
    r = revisor.revisar(PRED, REC)
    assert r["veredicto"] == "ESCALAR" and r["comprobacion"] == "jev"


def test_jev_con_confianza_alta_decide(monkeypatch, sin_ia):
    monkeypatch.setattr(revisor.jev, "activo", lambda: True)
    monkeypatch.setattr(revisor.jev, "elegir", lambda *a, **k: ("DEVUELTA", 0.97))
    r = revisor.revisar(PRED, REC)
    assert r["veredicto"] == "DEVUELTA"
    assert r["motivo"] == revisor.OPCIONES_JEV["DEVUELTA"]   # la IA no está: motivo por defecto
