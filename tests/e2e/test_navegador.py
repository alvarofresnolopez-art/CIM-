"""
Pruebas de navegador: usan CIM como lo usaría una persona, con clics y teclado,
contra el servidor de verdad. Comprueban los recorridos que no pueden fallar.

    pip install -r requirements-e2e.txt
    python -m playwright install chromium
    pytest tests/e2e
"""
import json
import re
import urllib.parse
import urllib.request

import pytest
from playwright.sync_api import expect

ERROR_PANTALLA = "No se ha podido mostrar esta pantalla"


def test_contrasena_incorrecta_no_deja_entrar(puesto):
    pg = puesto().entrar("clopez", clave="mala")
    expect(pg.get_by_role("alert")).to_contain_text("Usuario o contraseña incorrectos")
    expect(pg.locator(".centro-c")).to_have_count(0)


@pytest.mark.parametrize("usuario, pantalla", [
    ("clopez", "ia"),          # jefe de turno → Agentes IA
    ("agarcia", "pda"),        # operaria → su terminal
    ("mruiz", "ia"),           # responsable de operaciones
    ("jpuig", "ia"),           # administrador
    ("lsanz", "camiones"),     # auditora: sin IA, empieza en Camiones
])
def test_cada_rol_entra_en_su_pantalla(puesto, usuario, pantalla):
    pg = puesto().entrar(usuario)
    expect(pg).to_have_url(re.compile("#" + pantalla + "$"))
    expect(pg.locator("body")).not_to_contain_text(ERROR_PANTALLA)


def test_la_auditora_no_ve_los_agentes_ni_el_modo_operario(puesto):
    pg = puesto().entrar("lsanz")
    menu = pg.locator("nav").first
    expect(menu).to_contain_text("Camiones")
    expect(menu).not_to_contain_text("Agentes IA")
    expect(pg.locator("body")).not_to_contain_text("Modo operario")


@pytest.mark.parametrize("pestana, titulo", [
    ("ia", "Agentes IA"), ("camiones", "Camiones"), ("paquetes", "Paquetes"), ("personas", "Personas"),
])
def test_las_cuatro_pestanas_del_supervisor_se_abren(puesto, pestana, titulo):
    pg = puesto().entrar("clopez")
    pg.locator(f'nav [data-ruta="{pestana}"]').click()
    expect(pg).to_have_url(re.compile("#" + pestana + "$"))
    expect(pg.locator(".main")).to_contain_text(titulo)
    expect(pg.locator(".main")).not_to_contain_text(ERROR_PANTALLA)


def test_pda_consultar_paquete_con_el_lector(puesto):
    pg = puesto().entrar("agarcia")
    pg.get_by_role("button", name=re.compile("Consultar paquete")).click()
    respuesta = pg.locator(".pda-respuesta")
    expect(respuesta).to_have_class(re.compile("esperando"))
    pg.get_by_role("button", name="Simular lectura").click()
    expect(respuesta).not_to_have_class(re.compile("esperando"))
    expect(pg.locator(".pda-hist .h")).to_have_count(1)


def test_pda_codigo_inexistente_avisa(puesto):
    pg = puesto().entrar("agarcia")
    pg.get_by_role("button", name=re.compile("Consultar paquete")).click()
    pg.fill("#pda-codigo", "NOEXISTE-000")
    pg.press("#pda-codigo", "Enter")
    expect(pg.locator(".pda-respuesta")).not_to_have_class(re.compile("esperando|ok"))


def test_pda_reportar_incidencia_llega_al_servidor(puesto, servidor):
    pg = puesto().entrar("agarcia")
    enviados = []
    pg.on("request", lambda r: r.method == "POST" and r.url.endswith("/api/v1/comandos") and enviados.append(json.loads(r.post_data)))
    pg.get_by_role("button", name=re.compile("Reportar incidencia")).click()
    pg.locator('[data-a="pdaIncTipo"]').first.click()
    pg.get_by_role("button", name=re.compile("Foto")).click()
    pg.get_by_role("button", name="ENVIAR").click()
    expect(pg.locator(".aviso").last).to_contain_text(re.compile(r"Incidencia \S+ enviada"))

    # La incidencia está guardada en el servidor, no solo en la pantalla de la PDA.
    cmd = next(c for c in enviados if c["tipo"] == "incidencia.crear")
    q = urllib.parse.urlencode({"centro": cmd["centro"], "dia": cmd["dia"]})
    with urllib.request.urlopen(f"{servidor}/api/v1/comandos?{q}") as r:
        guardados = json.load(r)["items"]
    assert any(c.get("id") == cmd["id"] for c in guardados), "La incidencia no aparece en el registro del servidor"


def test_bloquear_un_muelle_lo_ve_otro_puesto_al_momento(puesto):
    """El jefe de turno bloquea un muelle y la responsable, que lo tiene abierto en otro ordenador, lo ve sin recargar."""
    jefe = puesto()
    pg_jefe = jefe.entrar("clopez")
    pg_jefe.locator('nav [data-ruta="paquetes"]').click()
    muelle = pg_jefe.locator(".muelle-t .id").first.inner_text()

    otra = puesto()
    pg_otra = otra.entrar("mruiz")
    otra.buscar(muelle)
    expect(pg_otra.get_by_text("Muelle " + muelle, exact=True)).to_be_visible()
    expect(pg_otra.get_by_role("button", name="Marcar disponible")).to_have_count(0)

    jefe.buscar(muelle)
    pg_jefe.get_by_role("button", name="Bloquear", exact=True).click()
    pg_jefe.locator('[data-m="motivo"]').fill("Puerta averiada (prueba automática)")
    pg_jefe.get_by_role("button", name="Bloquear muelle").click()
    expect(pg_jefe.get_by_role("button", name="Marcar disponible")).to_be_visible()

    # El otro puesto recoge las acciones nuevas cada 2 segundos.
    expect(pg_otra.get_by_text("Puerta averiada (prueba automática)").first).to_be_visible(timeout=10000)
    expect(pg_otra.get_by_role("button", name="Marcar disponible")).to_be_visible()

    # Una pestaña nueva lo reconstruye todo desde el registro del servidor.
    nueva = puesto()
    nueva.entrar("jpuig")
    nueva.buscar(muelle)
    expect(nueva.page.get_by_text("Puerta averiada (prueba automática)").first).to_be_visible()


def test_cerrar_sesion_vuelve_al_inicio(puesto):
    pg = puesto().entrar("agarcia")
    pg.get_by_role("button", name=re.compile("Cerrar sesión")).click()
    expect(pg.locator("#l-usuario")).to_be_visible()
