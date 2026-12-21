# Desarrollo, calidad y puesta en marcha

Este documento explica las herramientas que mantienen CIM sano a medida que crece
y que piden los departamentos de informática de una empresa grande.

## 1. Tests automáticos

Son programas que comprueban solos que CIM hace bien su trabajo. Están en `tests/`:

| Fichero | Qué comprueba |
|---|---|
| `test_lector.py` | Lee el fichero SEUR, separa las líneas con errores y **ningún dato personal sale del lector** |
| `test_planificador.py` | Todos los bultos se planifican, dos camiones nunca coinciden en un muelle, no se asigna más gente de la que hay, el revisor del plan detecta errores |
| `test_revisor.py` | El revisor nunca aprueba a ciegas: si la IA o Jev fallan o dudan, ESCALAR |
| `test_ia.py` | Caché de la IA, respuestas incompletas y Ollama apagado |
| `test_api.py` | Sincronización entre puestos (sin duplicados, nada se borra), memoria de los agentes, rutas de la v0.7 (incluidos los errores ya corregidos), salud y métricas |
| `test_copias.py` | Copia de seguridad diaria y limpieza de las antiguas |
| `test_interfaz.py` | Los scripts de la interfaz existen y no tienen errores de sintaxis; la demo y la versión móvil se construyen |

Los tests usan una base de datos temporal (nunca tocan `almacen.db`) y no necesitan Ollama.

```bash
pip install -r requirements-dev.txt
pytest            # todos los tests (unos 2 segundos)
ruff check .      # busca fallos en el código: nombres sin definir, imports sobrantes...
```

### Pruebas de navegador

En `tests/e2e/` hay pruebas que usan CIM **como una persona**: arrancan el servidor de verdad,
abren Chromium sin ventana y hacen clic en las pantallas. Comprueban:

| Prueba | Qué hace |
|---|---|
| Contraseña incorrecta | No deja entrar y explica por qué |
| Cada rol entra en su pantalla | Jefe de turno, responsable y administrador en Agentes IA; operaria en su PDA; auditora en Camiones |
| La auditora no ve lo que no debe | Ni Agentes IA ni el modo operario |
| Las 4 pestañas del supervisor | Agentes IA, Camiones, Paquetes y Personas se abren sin errores |
| PDA: consultar paquete | «Simular lectura» da respuesta y queda en el historial; un código que no existe avisa |
| PDA: reportar incidencia | Tipo, foto y ENVIAR; la incidencia queda guardada en el servidor |
| Sincronización entre puestos | El jefe de turno bloquea un muelle y otro ordenador lo ve en segundos sin recargar; una pestaña nueva también |
| Cerrar sesión | Vuelve a la pantalla de entrada |

Además, en todas se comprueba que la página no da ningún error de JavaScript.

```bash
pip install -r requirements-e2e.txt
python -m playwright install chromium   # solo la primera vez
pytest tests/e2e                         # unos 30 segundos
```

Si Playwright no está instalado, `pytest` se las salta y el resto funciona igual. Cuando una falla,
se guarda una captura de lo que se veía en `tests/e2e/capturas/` (en GitHub, en la pestaña Actions,
como «capturas-navegador»).

**Regla de oro:** cada vez que se corrija un error, añadir un test que lo habría detectado.

## 2. Integración continua (CI)

`.github/workflows/ci.yml` hace que GitHub, cada vez que se sube un cambio:

1. Pase `ruff` y todos los tests con Python 3.11, 3.12 y 3.13.
2. Abra CIM en un navegador y pase las pruebas de navegador.
3. Construya la imagen Docker, la arranque y compruebe que `/api/v1/salud` responde.

El resultado aparece en la pestaña **Actions** del repositorio y como ✓ o ✗ junto a cada cambio.

## 3. Docker

Mete CIM y todo lo que necesita en una «caja» que funciona igual en cualquier servidor.

```bash
docker compose up -d                              # CIM + Ollama
docker compose exec ollama ollama pull llama3.2   # solo la primera vez
# abre http://localhost:8000
```

Solo CIM, sin Ollama: `docker build -t cim . && docker run -p 8000:8000 -v cim-datos:/datos cim`

- La base de datos y las copias van en el volumen `/datos`: sobreviven a las actualizaciones.
- El programa corre sin permisos de administrador.
- El «reinicio de la demo» viene **desactivado** en Docker (`CIM_PERMITIR_REINICIO=0`).
- Docker vigila la salud cada 30 s y marca el contenedor como `unhealthy` si deja de responder.

## 4. Monitorización

| Ruta | Para qué |
|---|---|
| `GET /api/v1/salud` | Estado de la base de datos, el disco y las copias. `200` si funciona, `503` si la base de datos no responde. Con `?ia=1` también mira la IA |
| `GET /api/v1/metricas` | Contadores en formato Prometheus: peticiones por ruta y código, tiempos de respuesta, preguntas a la IA (bien, con error, desde la caché) |

Registro (variables de entorno):

| Variable | Efecto |
|---|---|
| `CIM_LOG_JSON=1` | Una línea JSON por evento (lo que esperan Elastic, Datadog, Splunk, Loki...). Activado en Docker |
| `CIM_LOG_NIVEL=DEBUG` | Registra cada petición con su duración |
| `CIM_PETICION_LENTA_MS` | Las peticiones más lentas que esto (2000 por defecto) se registran como aviso |
| `CIM_DISCO_MINIMO_MB` | Con menos disco libre (500 por defecto), la salud pasa a «degradado» |

Los errores 500 se registran siempre con su traza completa.

Para empezar basta con un vigilante gratuito (por ejemplo Uptime Kuma) que llame a
`/api/v1/salud` cada minuto y avise por correo o Telegram. Más adelante, Prometheus +
Grafana leen `/api/v1/metricas` y dibujan las gráficas.

## 5. Control de versiones (Git)

- `main` es la versión buena. Los cambios se hacen en una rama, pasan la CI y luego se unen a `main`.
- `.gitignore` deja fuera la base de datos, las copias, las claves (`.env`) y los ficheros generados
  (`ejemplo_seur.txt` se crea con `python generar_ejemplo_seur.py`; `dist/` con `python tools/construir_demo.py`).
- `.gitattributes` unifica los finales de línea para que Windows y Linux no se pisen.

## Otros cambios de esta versión

- `CIM_BD` cambia de sitio la base de datos también para SQLAlchemy (antes solo para la sincronización).
- `generar_ejemplo_seur.py` tiene la función `generar(n)` para los tests; el fichero que crea es idéntico al de antes.
- La versión para el móvil está en `movil/` (`python movil/build.py . cim.html`).
