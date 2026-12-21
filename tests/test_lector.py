"""Agente lector: lee el fichero SEUR, quita datos personales y separa los errores."""
from agentes.lector import cargar_plantilla, leer_fichero, limpiar_personales


def test_plantilla_carga_y_tiene_campos():
    p = cargar_plantilla()
    assert p["campos"], "la plantilla no tiene campos"
    assert p["longitud_minima"] > 0


def test_lee_los_envios_buenos_y_separa_los_malos(fichero_seur):
    r = leer_fichero(fichero_seur, usar_ia=False)
    assert r["resumen"]["envios_validos"] == 300
    assert r["resumen"]["lineas_con_error"] == 2
    errores = " ".join(e["error"] for e in r["errores"])
    assert "Línea corta" in errores
    assert "CP '8038' no tiene 5 cifras" in errores


def test_los_datos_personales_no_salen_del_lector(fichero_seur):
    r = leer_fichero(fichero_seur, usar_ia=False)
    texto = repr(r["envios"])
    for dato in ("B12345678", "DESTINATARIO", "CALLE XXXXX", "600000000", "xxx@xxx.com", "612 345 678"):
        assert dato not in texto, f"'{dato}' ha salido del lector"


def test_limpiar_personales():
    t = limpiar_personales("Llamar al 612 345 678 o a ana@correo.es, DNI 12345678Z")
    assert "612" not in t and "ana@" not in t and "12345678Z" not in t
    assert "[telefono]" in t and "[email]" in t and "[dni]" in t


def test_observaciones_por_reglas_sin_ia(fichero_seur):
    r = leer_fichero(fichero_seur, usar_ia=False)
    fragiles = [e for e in r["envios"] if (e.get("manipulacion") or {}).get("fragil")]
    voluminosos = [e for e in r["envios"] if (e.get("manipulacion") or {}).get("voluminoso")]
    assert fragiles and all(e["manipulacion"]["origen"] == "reglas" for e in fragiles)
    assert len(voluminosos) >= 300 // 40


def test_si_la_ia_falla_el_lector_sigue(fichero_seur, sin_ia):
    r = leer_fichero(fichero_seur, usar_ia=True)
    assert r["resumen"]["envios_validos"] == 300


def test_acepta_utf8_y_windows_1252():
    p = cargar_plantilla()
    from generar_ejemplo_seur import generar
    linea = generar(1)[0]
    for codif in ("utf-8", "cp1252"):
        r = leer_fichero((linea + "\n").encode(codif), usar_ia=False, plantilla=p)
        assert r["resumen"]["envios_validos"] == 1
