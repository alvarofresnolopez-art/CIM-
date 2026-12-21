"""Puerta de entrada a la IA: caché, validación de la respuesta y métricas."""
import pytest

from agentes import ia
import monitor

ESQUEMA = {"type": "object", "properties": {"x": {"type": "integer"}}, "required": ["x"]}


def test_la_misma_pregunta_sale_de_la_cache(monkeypatch):
    llamadas = []

    def falsa(sistema, datos, esquema):
        llamadas.append(datos)
        return {"x": 1}
    monkeypatch.setattr(ia, "_preguntar", falsa)
    antes = monitor._ia["cache"]
    assert ia.preguntar_ia("s", {"n": "cache-1"}, ESQUEMA) == {"x": 1}
    assert ia.preguntar_ia("s", {"n": "cache-1"}, ESQUEMA) == {"x": 1}
    assert len(llamadas) == 1
    assert monitor._ia["cache"] == antes + 1


def test_respuesta_sin_campos_obligatorios_falla(monkeypatch):
    monkeypatch.setattr(ia, "_preguntar", lambda *a: {"y": 2})
    antes = monitor._ia["error"]
    with pytest.raises(ia.ErrorIA):
        ia.preguntar_ia("s", {"n": "faltan-campos"}, ESQUEMA)
    assert monitor._ia["error"] == antes + 1


def test_ollama_cerrado_da_error_controlado():
    with pytest.raises(ia.ErrorIA):
        ia.preguntar_ia("s", {"n": "ollama-cerrado"}, ESQUEMA, usar_cache=False)
