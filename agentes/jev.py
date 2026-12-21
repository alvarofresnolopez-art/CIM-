"""
Modelo de decisión Jev (TypeSafe AI) para CIM.

Jev no escribe texto: recibe una situación y unas preguntas cerradas y devuelve
la respuesta elegida con su probabilidad. Lo usa el revisor para decidir
APROBADA / DEVUELTA / ESCALAR con un % de confianza REAL.

Se llama a través de la API de AI/ML API (https://docs.aimlapi.com), que da
acceso a Jev con una sola clave. Si usáis otra pasarela, cambiad CIM_JEV_URL.

Configuración (variables de entorno):
    CIM_JEV_CLAVE     clave de la API. Sin ella, Jev está apagado y todo sigue como antes.
    CIM_JEV_URL       por defecto https://api.aimlapi.com/v1/decisions
    CIM_JEV_MODELO    por defecto "typesafe/jev" (la última versión)
    CIM_JEV_UMBRAL    confianza mínima para decidir solo, de 0 a 1 (por defecto 0.9)

Solo usa la biblioteca estándar de Python (urllib): no hay que instalar nada.
"""
import json
import os
import urllib.error
import urllib.request

from .ia import ErrorIA

URL = os.environ.get("CIM_JEV_URL", "https://api.aimlapi.com/v1/decisions")
MODELO = os.environ.get("CIM_JEV_MODELO", "typesafe/jev")
UMBRAL = float(os.environ.get("CIM_JEV_UMBRAL", "0.9"))
TIEMPO_MAX = float(os.environ.get("CIM_JEV_TIEMPO_MAX", "20"))


def activo() -> bool:
    """Jev solo se usa si hay clave."""
    return bool(os.environ.get("CIM_JEV_CLAVE", "").strip())


def decidir(situacion, preguntas: dict) -> dict:
    """
    situacion: texto u objeto JSON con lo que hay que juzgar.
    preguntas: {clave: {"type": "choice"|"noul"|"score", "instructions": ..., "criteria": ...}}
    Devuelve las respuestas de Jev: {clave: {...}}.
    """
    clave = os.environ.get("CIM_JEV_CLAVE", "").strip()
    if not clave:
        raise ErrorIA("Jev no está configurado: falta la variable CIM_JEV_CLAVE")
    cuerpo = {"model": MODELO, "state": situacion, "questions": preguntas}
    pet = urllib.request.Request(URL, data=json.dumps(cuerpo, ensure_ascii=False).encode("utf-8"), method="POST",
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + clave})
    try:
        with urllib.request.urlopen(pet, timeout=TIEMPO_MAX) as resp:
            r = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        if e.code == 401:
            raise ErrorIA("La clave de Jev no es válida") from e
        if e.code == 429:
            raise ErrorIA("Jev: demasiadas peticiones o sin saldo") from e
        raise ErrorIA(f"Jev respondió con error {e.code}: {e.read().decode('utf-8', 'replace')[:200]}") from e
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise ErrorIA(f"No se pudo conectar con Jev: {e}") from e
    except json.JSONDecodeError as e:
        raise ErrorIA("Jev no devolvió un JSON válido") from e

    respuestas = r.get("answers") if isinstance(r, dict) else None
    if not isinstance(respuestas, dict) or any(k not in respuestas for k in preguntas):
        raise ErrorIA("La respuesta de Jev no trae todas las preguntas")
    return respuestas


def elegir(situacion, instrucciones: str, opciones: dict) -> tuple:
    """Una pregunta de opción única. Devuelve (opción elegida, confianza de 0 a 1)."""
    r = decidir(situacion, {"decision": {"type": "choice", "instructions": instrucciones, "criteria": opciones}})["decision"]
    eleccion, confianza = r.get("choice"), r.get("confidence")
    if eleccion not in opciones or not isinstance(confianza, (int, float)):
        raise ErrorIA("Jev devolvió una opción que no estaba en la lista")
    return eleccion, float(confianza)


def estado() -> dict:
    """Para la pestaña «Agentes IA». No hace ninguna petición (costaría dinero)."""
    return {"activo": activo(), "modelo": MODELO, "umbral": UMBRAL,
            "detalle": f"Jev activo (decide solo con ≥ {round(UMBRAL * 100)} % de confianza)." if activo()
            else "Jev apagado: define CIM_JEV_CLAVE para usarlo."}
