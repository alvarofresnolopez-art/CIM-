"""API del servidor: sincronización entre puestos, memoria de los agentes, rutas v0.7 y monitorización."""
import uuid

DIA = "2026-10-08"


def accion(**cambios):
    a = {"id": "t" + uuid.uuid4().hex[:12], "tipo": "muelle.estado", "centro": "BCN", "dia": DIA,
         "datos": {"muelle": "M03", "estado": "bloqueado"}, "usuario": {"nombre": "clopez", "rol": "jefe_turno"}}
    a.update(cambios)
    return a


# ---------------------------------------------------------------- sincronización
def test_estado(cliente):
    r = cliente.get("/api/v1/estado")
    assert r.status_code == 200 and r.json()["servicio"] == "cim"


def test_guardar_y_leer_acciones(cliente):
    a = accion()
    r = cliente.post("/api/v1/comandos", json=a)
    assert r.status_code == 200
    seq = r.json()["seq"]
    items = cliente.get("/api/v1/comandos", params={"centro": "BCN", "dia": DIA, "desde": seq - 1}).json()["items"]
    assert [i["id"] for i in items] == [a["id"]]


def test_un_reintento_no_duplica_la_accion(cliente):
    a = accion()
    r1 = cliente.post("/api/v1/comandos", json=a).json()
    r2 = cliente.post("/api/v1/comandos", json=a).json()
    assert r1["seq"] == r2["seq"] and r2.get("repetido")


def test_rechaza_acciones_raras(cliente):
    assert cliente.post("/api/v1/comandos", json=accion(tipo="borrar.todo")).status_code == 422
    assert cliente.post("/api/v1/comandos", json=accion(centro="barcelona")).status_code == 422
    assert cliente.post("/api/v1/comandos", json=accion(id="x")).status_code == 422
    assert cliente.post("/api/v1/comandos", json=accion(datos={"x": "a" * 70000})).status_code == 422


def test_reiniciar_archiva_y_no_borra(cliente):
    cliente.post("/api/v1/comandos", json=accion(centro="ZGZ"))
    r = cliente.post("/api/v1/comandos/reiniciar", params={"centro": "ZGZ", "dia": DIA})
    assert r.json()["archivados"] == 1
    assert cliente.get("/api/v1/comandos", params={"centro": "ZGZ", "dia": DIA}).json()["items"] == []
    from routes import sincronizacion
    with sincronizacion._conectar() as con:
        assert con.execute("SELECT COUNT(*) FROM comandos_archivados WHERE centro='ZGZ'").fetchone()[0] == 1


# ---------------------------------------------------------------- agentes
def test_plan_diario_por_la_api(cliente, fichero_seur):
    r = cliente.post("/api/v1/agentes/plan-diario", params={"usar_ia": False, "centro": "BCN", "dia": DIA},
                     files={"fichero": ("seur.txt", fichero_seur)})
    assert r.status_code == 200, r.text
    assert r.json()["lectura"]["resumen"]["envios_validos"] == 300
    guardado = cliente.get("/api/v1/agentes/plan-diario/ultimo", params={"centro": "BCN", "dia": DIA}).json()
    assert guardado["plan"]["estado"] == r.json()["estado"]


def test_plan_diario_sin_fichero(cliente):
    assert cliente.post("/api/v1/agentes/plan-diario").status_code == 400


def test_decisiones_no_se_duplican(cliente):
    d = {"id": "dec-1", "clave": "rec-1", "veredicto": "APROBADA", "motivo": "ok"}
    for _ in range(2):
        assert cliente.post("/api/v1/agentes/decisiones", params={"centro": "BCN", "dia": DIA}, json=d).status_code == 200
    items = cliente.get("/api/v1/agentes/decisiones", params={"centro": "BCN", "dia": DIA}).json()["items"]
    assert [i["id"] for i in items].count("dec-1") == 1


def test_decision_con_veredicto_inventado(cliente):
    d = {"id": "dec-2", "clave": "rec-2", "veredicto": "QUIZÁS"}
    assert cliente.post("/api/v1/agentes/decisiones", params={"centro": "BCN", "dia": DIA}, json=d).status_code == 422


# ---------------------------------------------------------------- rutas v0.7
def test_tarea_completa_y_trabajador_ocupado(cliente):
    t = cliente.post("/supervisor/tareas", params={"trabajador": "Carlos", "consigna": "Mover palé", "prioridad": "ALTA",
                                                   "codigo_paquete": "P1", "zona_almacen": "A2", "peso_kg": 12.5}).json()
    assert t["codigo_paquete"] == "P1" and t["peso_kg"] == 12.5     # antes se perdían
    cliente.patch(f"/trabajador/tareas/{t['id']}/actualizar-estado", params={"nuevo_estado": "EN_PROCESO"})
    carlos = [w for w in cliente.get("/supervisor/trabajadores").json() if w["nombre"] == "Carlos"][0]
    assert carlos["disposicion"] == "OCUPADO"
    cliente.patch(f"/trabajador/tareas/{t['id']}/actualizar-estado", params={"nuevo_estado": "COMPLETADA"})
    assert all(x["id"] != t["id"] for x in cliente.get("/trabajador/Carlos/mis-tareas").json())


def test_crear_incidencia_con_tarea(cliente):
    # Error de la v0.7: crear una incidencia fallaba siempre por la columna tarea_id
    r = cliente.post("/trabajador/incidencias", params={"reportada_por": "Juan", "tipo": "PASILLO_BLOQUEADO",
                                                        "descripcion": "Palé en el pasillo 3", "tarea_id": 1})
    assert r.status_code == 200, r.text
    assert r.json()["tarea_id"] == 1


# ---------------------------------------------------------------- interfaz y monitorización
def test_sirve_la_interfaz(cliente):
    r = cliente.get("/")
    assert r.status_code == 200 and "<html" in r.text.lower()


def test_salud(cliente):
    r = cliente.get("/api/v1/salud")
    assert r.status_code == 200
    j = r.json()
    assert j["estado"] in ("ok", "degradado")
    assert j["comprobaciones"]["base_de_datos"]["ok"]


def test_salud_con_ia_apagada_queda_degradado(cliente):
    j = cliente.get("/api/v1/salud", params={"ia": 1}).json()
    assert j["comprobaciones"]["ia"]["ok"] is False
    assert j["estado"] == "degradado"


def test_metricas(cliente):
    cliente.get("/api/v1/estado")
    m = cliente.get("/api/v1/metricas").text
    assert 'cim_peticiones_total{metodo="GET",ruta="/api/v1/estado",codigo="200"}' in m
    assert "cim_ia_preguntas_total" in m


def test_las_rutas_con_numero_se_agrupan_en_las_metricas(cliente):
    cliente.delete("/supervisor/tareas/999999")
    assert 'ruta="/supervisor/tareas/{tarea_id}"' in cliente.get("/api/v1/metricas").text
