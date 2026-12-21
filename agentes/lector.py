"""
Agente lector de CIM: lee el fichero de posiciones fijas que el cliente envía a SEUR.

Qué hace, en orden:
  1. Carga la plantilla (plantilla_seur.json) y avisa de sus problemas
     (campos sin posición, campos que se pisan).
  2. Lee el fichero, recorta cada línea por posiciones y convierte números.
     -> Esto es CÓDIGO: tiene que ser exacto y rápido, sin IA.
  3. Quita los datos personales (nombres, NIF, teléfono, e-mail, dirección).
     Nunca salen de aquí ni llegan a la IA.
  4. Valida cada envío (CP, peso, medidas...). Los que fallan van a "errores".
  5. Observaciones (texto libre): reglas de palabras clave y, si no bastan,
     la IA las clasifica (frágil, voluminoso, manipulación especial...).
  6. Devuelve los envíos limpios y un resumen para el agente previsor.
"""
import copy
import json
import os
import re
import threading
from concurrent.futures import ThreadPoolExecutor
from collections import Counter

from . import ia
from .ia import ErrorIA, preguntar_ia

RUTA_PLANTILLA = os.path.join(os.path.dirname(__file__), "plantilla_seur.json")
MAX_LLAMADAS_IA = 100   # tope de observaciones distintas que se mandan a la IA por fichero


# ---------------------------------------------------------------- plantilla
_plantillas = {}   # ruta -> (fecha de modificación, plantilla ya preparada)


def cargar_plantilla(ruta: str = RUTA_PLANTILLA) -> dict:
    """Lee la plantilla. Se guarda en memoria y solo se vuelve a leer si el fichero cambia."""
    mtime = os.path.getmtime(ruta)
    guardada = _plantillas.get(ruta)
    if guardada and guardada[0] == mtime:
        return copy.deepcopy(guardada[1])
    with open(ruta, encoding="utf-8") as f:
        p = json.load(f)
    p["avisos"] = revisar_plantilla(p)
    usados = [c["fin"] for c in p["campos"] if c["fin"]]
    p["longitud_minima"] = max(usados) - (1 if p["posicion_base"] == 1 else 0) - (0 if not p["fin_incluido"] else -1)
    _plantillas[ruta] = (mtime, p)
    return copy.deepcopy(p)


def revisar_plantilla(p: dict) -> list:
    """Problemas de la propia plantilla, para corregirlos en SEUR."""
    avisos = []
    con_pos = [c for c in p["campos"] if c["inicio"] is not None]
    for c in p["campos"]:
        if c["inicio"] is None:
            grave = " (IMPRESCINDIBLE para planificar)" if c["uso"] == "plan" else ""
            avisos.append(f"'{c['nombre']}' no tiene posiciones configuradas{grave}.")
    for i, a in enumerate(con_pos):
        for b in con_pos[i + 1:]:
            if a["inicio"] < b["fin"] and b["inicio"] < a["fin"]:
                avisos.append(f"'{a['nombre']}' ({a['inicio']}-{a['fin']}) y '{b['nombre']}' "
                              f"({b['inicio']}-{b['fin']}) ocupan las mismas posiciones.")
    return avisos


def _recortar(linea: str, c: dict, p: dict) -> str:
    ini = c["inicio"] - p["posicion_base"]
    fin = c["fin"] - p["posicion_base"] + (1 if p["fin_incluido"] else 0)
    return linea[ini:fin].strip()


# ---------------------------------------------------------------- conversión
def _numero(txt: str, decimales: int):
    t = txt.replace(",", ".").strip()
    if not t:
        return None
    if re.fullmatch(r"\d+", t):
        return int(t) / (10 ** decimales) if decimales else int(t)
    if re.fullmatch(r"\d*\.\d+", t):
        return float(t)
    raise ValueError(f"'{txt}' no es un número")


def _si_no(txt: str):
    t = txt.strip().upper()
    if t in ("S", "SI", "Y", "1", "X"):
        return True
    if t in ("N", "NO", "0", ""):
        return False
    raise ValueError(f"'{txt}' no es sí/no")


def _decodificar(datos: bytes) -> str:
    """Los ficheros españoles suelen venir en Windows-1252; si no, UTF-8."""
    try:
        return datos.decode("utf-8")
    except UnicodeDecodeError:
        return datos.decode("cp1252")


# ---------------------------------------------------------------- observaciones
PATRONES_PERSONALES = [
    (re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.]+\b"), "[email]"),
    (re.compile(r"(?:\+?34[\s.-]?)?\b[6789]\d{2}[\s.-]?\d{3}[\s.-]?\d{3}\b"), "[telefono]"),
    (re.compile(r"\b[XYZ]?\d{7,8}[A-Z]\b", re.I), "[dni]"),
]
REGLAS_OBS = {
    "fragil": ["FRAGIL", "FRÁGIL", "CRISTAL", "VIDRIO", "DELICADO", "NO VOLCAR"],
    "voluminoso": ["VOLUMINOSO", "PALET", "PALE", "BULTO GRANDE", "SOBREDIMENSION"],
    "manipulacion_especial": ["ESTE LADO ARRIBA", "NO APILAR", "DOS PERSONAS", "2 PERSONAS", "CARRETILLA", "PELIGROS"],
}
SISTEMA_OBS = """Eres el agente lector de CIM, un almacén de paquetería.
Recibes las observaciones que un cliente escribió en un envío. Indica solo lo que afecta
a cómo se manipula el paquete en el almacén. No inventes: si no lo dice, es false.
nota_logistica: una frase corta en español con lo útil para el mozo, o vacía."""
ESQUEMA_OBS = {
    "type": "object",
    "properties": {
        "fragil": {"type": "boolean"},
        "voluminoso": {"type": "boolean"},
        "manipulacion_especial": {"type": "boolean"},
        "nota_logistica": {"type": "string"},
    },
    "required": ["fragil", "voluminoso", "manipulacion_especial", "nota_logistica"],
}


def limpiar_personales(texto: str) -> str:
    for patron, sustituto in PATRONES_PERSONALES:
        texto = patron.sub(sustituto, texto)
    return texto


def _clasificar_por_reglas(texto: str):
    t = texto.upper()
    r = {k: any(p in t for p in palabras) for k, palabras in REGLAS_OBS.items()}
    return r if any(r.values()) else None


# ---------------------------------------------------------------- lector
def leer_fichero(datos: bytes, usar_ia: bool = True, plantilla: dict | None = None) -> dict:
    p = plantilla or cargar_plantilla()
    campos = [c for c in p["campos"] if c["inicio"] is not None and c["uso"] != "personal"]
    lineas = [l.rstrip("\r\n") for l in _decodificar(datos).splitlines()]

    envios, errores = [], []
    for n, linea in enumerate(lineas, start=1):
        if not linea.strip():
            continue
        if len(linea) < p["longitud_minima"]:
            errores.append({"linea": n, "error": f"Línea corta: {len(linea)} caracteres, se esperan al menos {p['longitud_minima']}."})
            continue
        envio, fallos = {"linea": n}, []
        for c in campos:
            txt = _recortar(linea, c, p)
            try:
                if c.get("tipo") in ("numero", "entero"):
                    envio[c["id"]] = _numero(txt, c.get("decimales", 0))
                elif c.get("tipo") == "si_no":
                    envio[c["id"]] = _si_no(txt)
                elif c.get("tipo") == "texto_libre":
                    envio[c["id"]] = limpiar_personales(txt)
                else:
                    envio[c["id"]] = txt
            except ValueError as e:
                fallos.append(f"{c['nombre']}: {e}")
        fallos += _validar(envio)
        if fallos:
            errores.append({"linea": n, "referencia": envio.get("referencia"), "error": "; ".join(fallos)})
            continue
        envio["volumen_m3"] = _volumen(envio)
        envios.append(envio)

    _clasificar_observaciones(envios, usar_ia)
    return {"envios": envios, "errores": errores, "avisos_plantilla": p["avisos"], "resumen": _resumen(envios, errores)}


def _validar(e: dict) -> list:
    fallos = []
    if e.get("cod_pais", "ES") in ("ES", "") and e.get("cp") and not re.fullmatch(r"\d{5}", e["cp"]):
        fallos.append(f"CP '{e['cp']}' no tiene 5 cifras")
    if e.get("peso") is not None and not (0 < e["peso"] < 2000):
        fallos.append(f"Peso fuera de rango: {e['peso']}")
    for m in ("largo", "alto", "ancho"):
        if e.get(m) is not None and e[m] > 400:
            fallos.append(f"{m} fuera de rango: {e[m]} cm")
    if not e.get("referencia") and not e.get("ecb"):
        fallos.append("Sin referencia ni código ECB: no se podrá identificar")
    return fallos


def _volumen(e: dict):
    if all(e.get(m) for m in ("largo", "alto", "ancho")):
        return round(e["largo"] * e["alto"] * e["ancho"] / 1_000_000, 4)
    return None


def _clasificar_observaciones(envios: list, usar_ia: bool):
    """Primero reglas de palabras clave; lo que no resuelven, a la IA.
    Cada texto distinto se clasifica una sola vez. Las preguntas a la IA van en
    paralelo (tantas como permite ia.PARALELO) y, si Ollama no responde, se deja
    de preguntar en lugar de esperar a que falle cada una."""
    cache, pendientes = {}, []
    for e in envios:
        obs = e.get("observaciones") or ""
        if not obs or obs in cache:
            continue
        r = _clasificar_por_reglas(obs)
        if r is not None:
            r["origen"] = "reglas"
        elif usar_ia and len(pendientes) < MAX_LLAMADAS_IA:
            pendientes.append(obs)
        cache[obs] = r

    if pendientes:
        sin_ia = threading.Event()

        def clasificar(obs):
            if sin_ia.is_set():
                return obs, None
            try:
                r = preguntar_ia(SISTEMA_OBS, {"observaciones": obs}, ESQUEMA_OBS)
                r["origen"] = "ia"
                return obs, r
            except ErrorIA:
                sin_ia.set()          # Ollama no está: no tiene sentido seguir preguntando
                return obs, None

        with ThreadPoolExecutor(max_workers=ia.PARALELO) as ex:
            for obs, r in ex.map(clasificar, pendientes):
                cache[obs] = r

    for e in envios:
        obs = e.get("observaciones") or ""
        if obs:
            e["manipulacion"] = cache.get(obs) or {"origen": "sin_clasificar"}


def _resumen(envios: list, errores: list) -> dict:
    def suma(k):
        return round(sum(e[k] for e in envios if e.get(k)), 2)
    especiales = Counter(k for e in envios for k in ("fragil", "voluminoso", "manipulacion_especial")
                         if (e.get("manipulacion") or {}).get(k))
    return {
        "envios_validos": len(envios),
        "lineas_con_error": len(errores),
        "peso_total_kg": suma("peso"),
        "volumen_total_m3": suma("volumen_m3"),
        "por_centro_seur": dict(Counter(e.get("centro_seur") or "?" for e in envios).most_common()),
        "por_provincia_cp": dict(Counter((e.get("cp") or "??")[:2] for e in envios).most_common()),
        "entrega_sabado": sum(1 for e in envios if e.get("entrega_sabado")),
        "manipulacion_especial": dict(especiales),
    }
