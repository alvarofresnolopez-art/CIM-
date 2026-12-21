# Sistema operativo del centro logístico · v1.0

Programa de gestión de operaciones para centros de paquetería de alto volumen, construido siguiendo el documento de especificación (menú del apartado 41, pantallas de los apartados 2 a 38) y con la estética de la web del proyecto (paleta «Ámbar y grafito», Archivo + IBM Plex).

> La marca aparece como **[Tu marca]**, igual que en la web: se cambia en `static/js/01-datos.js` (`MARCA`).

## Arrancar

```bash
pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Abre <http://127.0.0.1:8000>. Cuentas de demostración (contraseña `demo`; en las terminales, tarjeta y PIN `1234`):

| Usuario | Rol | Entra en |
|---|---|---|
| `clopez` | Jefe de turno | Control operativo (Inicio) |
| `agarcia` | Operaria | Modo terminal (PDA) |
| `mruiz` | Responsable de operaciones | Analítica |
| `jpuig` | Administrador | Sistema |
| `lsanz` | Auditora | Inicio, solo lectura |

Con Docker: `docker compose up -d` (CIM y Ollama). Tests, CI, Docker y monitorización se explican en [DESARROLLO.md](DESARROLLO.md).

Sin servidor también funciona: `python tools/construir_demo.py` genera `dist/demo.html`, un único fichero que se abre con doble clic.

## Cómo está hecho

**La idea central es el evento logístico (apartado 43).** Cada paquete guarda su historia completa (prealerta, llegada, descarga, inducción, clasificación, consolidación, staging, carga, salida). El estado de cualquier cosa en cualquier momento se reconstruye a partir de esos eventos; por eso existen el *viaje en el tiempo* y *reproducir jornada*, y por eso nada se borra: una corrección es un evento nuevo.

```
static/
  index.html               entrada de la interfaz
  css/app.css              estilos (tokens de la web, tema claro/oscuro, densidades, móvil)
  js/00-util.js            utilidades (formato es-ES, fechas en Europe/Madrid, plantillas HTML)
  js/01-datos.js           datos maestros: centros, servicios, clientes, roles y permisos, tipos de incidencia…
  js/02-motor.js           motor de operación: camiones, paquetes, contenedores, salidas, personal
  js/03-estado.js          estado de cada paquete en cualquier instante (índices ordenados)
  js/04-alertas.js         condiciones que hacen saltar alertas y su historial
  js/05-historico.js       histórico agregado por día (2025-2026)
  js/06-ia.js              asistente: predicciones, recomendaciones, anomalías y preguntas
  js/07-…08-consultas.js   lo que pide cada pantalla
  js/09-comandos.js        acciones de los usuarios (escaneo, incidencia, ruta, salida, reglas…)
  js/10-api.js             capa de API: modo demostración o servidor
  js/11-ui.js … 20-*.js    interfaz: armazón, pantallas, paneles, modales y PDA
routes/sincronizacion.py   API v1: registro de acciones compartido por todos los puestos
tools/construir_demo.py    genera la versión de un solo fichero
```

Hoy no hay escáneres reales conectados, así que el **motor simula un centro** (Barcelona Hub, ~45.000 paquetes al día con todos sus eventos, más Madrid, Valencia y Zaragoza). La simulación es determinista: todos los puestos ven exactamente el mismo centro.

### Modo demostración y modo servidor

- **Demostración** (fichero suelto o artifact): todo ocurre en el navegador y las acciones se guardan en ese navegador.
- **Servidor** (`uvicorn main:app`): la interfaz detecta `GET /api/v1/estado` y envía cada acción al servidor. El servidor la guarda en `almacen.db` con su hora y un número de secuencia, y cada puesto recoge las nuevas cada 2 segundos. Si el jefe de turno bloquea el muelle M03, el resto de pantallas lo ven en 2 segundos; una pestaña nueva reconstruye todo desde el registro.

### API v1

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/v1/estado` | Salud del servicio y hora del servidor |
| POST | `/api/v1/comandos` | Guarda una acción `{id, tipo, centro, dia, datos, usuario}`; devuelve `{seq, t}`. Si el `id` ya existe (reintento), devuelve el original |
| GET | `/api/v1/comandos?centro=BCN&dia=2026-10-08&desde=N` | Acciones nuevas desde la secuencia N |
| POST | `/api/v1/comandos/reiniciar?centro=&dia=` | Reinicio de la demo: **archiva** (no borra) las acciones del día. Se desactiva con `CIM_PERMITIR_REINICIO=0` |

Las rutas de la v0.7 (`/supervisor/…`, `/trabajador/…`) siguen funcionando y la interfaz antigua está en `/index_v07_antiguo.html`.

## Errores corregidos de la v0.7

1. **Crear una incidencia fallaba siempre**: la ruta pasaba `tarea_id` al modelo `IncidenciaDB`, que no tenía esa columna. Se añade la columna al modelo y una migración automática al arrancar (`ALTER TABLE`), porque `create_all()` no modifica tablas existentes.
2. **Los datos del paquete de una tarea se perdían**: la interfaz enviaba `codigo_paquete`, `zona_almacen`, `peso_kg` y `destino`, pero `POST /supervisor/tareas` no los recogía.
3. La conexión a la base de datos del arranque no se cerraba.

## Del documento al programa

| Documento | Dónde está |
|---|---|
| 1 · Estructura, barra superior, búsqueda global | Armazón, `Ctrl K`, lector de códigos en cualquier pantalla |
| 2-3 · Inicio y estado de la operación | Inicio: KPI, flujo por etapa con cuello de botella, muelles, salidas, alertas, eventos |
| 4-6 · Vista en vivo, entradas, recepción | Operación › Vista en vivo / Entradas; ficha de camión |
| 7-9 · Base de datos, ficha, historial | Paquetes › Base de datos / Buscar (masiva) / Historial con reproducir jornada |
| 10-12 · Clasificación, staging, salidas | Operación › Clasificación (plan con versiones) / Staging / Salidas (riesgo, checklist, secuencia) |
| 13-15 · Rutas, vehículos, contenedores | Transporte › Rutas / Vehículos / Camiones / Planificación de muelles; Paquetes › Contenedores |
| 16-17 · Tareas y asignación automática | Tareas › Mis tareas / Todas / Planificación (la IA propone, crea la tarea y la asigna) |
| 18-20 · Incidencias y alertas | Incidencias con flujo guiado y fotos; centro de alertas con quién la vio y la resolvió |
| 21-24 · Personal, roles, turnos, productividad | Personal; 10 roles con matriz de permisos; productividad por zona (individual solo para responsables) |
| 25-27 · Analítica, histórico, IA | Analítica › Operación / Rendimiento / Calidad / Histórico / Informes; asistente en el Inicio y en la barra |
| 29-30 · Escáneres y modo operario | Modo operario: respuesta a pantalla completa, pitido, vibración y modo sin conexión |
| 31-36 · Configuración, reglas, integraciones, auditoría, seguridad, conexión | Administración |
| 37-38 · Exportación e informes | CSV en todas las tablas, filtros guardados, informes programados, parte diario |

## Antes de producción

- **Autenticación real.** El inicio de sesión de la interfaz es de demostración y la API v1, como la v0.7, no comprueba quién llama. Antes de exponer el servidor fuera de una red de pruebas hay que añadir sesiones o tokens (con MFA para administradores) y comprobar los permisos del rol en cada acción.
- **Datos reales.** El motor está separado de la interfaz: las consultas (`07-08-consultas.js`) son las que habría que servir desde el servidor cuando lleguen los eventos de los escáneres, el sorter y las prealertas.
- **Base de datos de eventos.** El registro de acciones está en SQLite para empezar; para varios centros, PostgreSQL con una tabla de eventos particionada por día.
