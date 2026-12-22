# Los 4 agentes de IA de CIM

Copia el contenido de esta carpeta encima de tu carpeta CIM (acepta reemplazar).

## Qué hay
| Fichero | Qué es |
|---|---|
| agentes/ia.py | Única conexión con Ollama (si cambias de IA, solo se toca aquí) |
| agentes/lector.py + plantilla_seur.json | Agente LECTOR: lee el fichero SEUR y quita datos personales |
| agentes/previsor.py | Agente PREVISOR: qué llega, en qué camión y cuándo |
| agentes/planificador.py | Agente PLANIFICADOR: muelles, horarios y mozos por zona y hora |
| agentes/revisor.py | Agente REVISOR: revisa recomendaciones del panel y el plan diario |
| agentes/orquestador.py | Hace trabajar a los 4 en orden |
| agentes/comun.py | Utilidades (horas, lectura de datos) |
| datos_centro/centro.json | Muelles, turnos, productividad... CAMBIAR POR LOS REALES |
| datos_centro/camiones_hoy.json | Camiones previstos hoy |
| datos_centro/historico.json | Retrasos medios y % de bultos de más |
| routes/agentes.py | Rutas del servidor (/api/v1/agentes/...) |
| static/js/21-revisor-ia.js | El panel de IA de Inicio usa el revisor |
| static/js/22-vistas-agentes.js | Pestaña 1 «Agentes IA»: flujo de agentes, recomendaciones, plan diario y decisiones del revisor |
| static/js/23-vistas-paquetes-muelles.js | Pestaña 2 «Paquetes»: muelles de entrada y paquetes con su muelle y camión |
| static/js/24-vistas-personas.js | Pestaña 3 «Personas»: disponibilidad y estado de cada persona, cobertura por zona |
| static/js/26-vistas-camiones.js | Pestaña «Camiones»: camiones del día con sus paquetes y la cartera de cada uno |
| static/js/27-vista-general.js | Pestaña «General»: panel del centro (hoy y, con permiso de analítica, 7, 14 o 30 días) |
| static/js/25-menu.js | Supervisor: 5 pestañas (General, Agentes IA, Camiones, Paquetes y Personas). Operario: su terminal y su menú original, como al principio |
| static/js/12-shell.js | Menú lateral con el botón «Modo operario»; al entrar, el supervisor ve «Agentes IA» y el operario su terminal |
| static/index.html | Carga los dos scripts anteriores |

## Probar (terminal de VS Code, dentro de CIM)
    .venv\Scripts\activate
    pip install -r requirements.txt
    ollama pull llama3.2
    python generar_ejemplo_seur.py
    python probar_plan_diario.py ejemplo_seur.txt sin-ia    (solo código, en segundos)
    python probar_plan_diario.py                            (con IA)

## Importante al actualizar
Borra static/js/23-vistas-plan.js de tu carpeta si lo tienes: ya no se usa (su contenido está ahora en 22-vistas-agentes.js).

## Memoria y optimización (versión actual)
Lo que antes se perdía al cerrar o recargar ahora se guarda:
| Qué | Dónde se guarda |
|---|---|
| Decisiones del revisor | almacen.db (tabla agentes_decisiones) y el navegador |
| Plan diario de muelles y mozos | almacen.db (tabla agentes_planes) y el navegador |
| Respuestas de la IA (no se vuelve a preguntar lo mismo) | almacen.db (tabla ia_cache, 30 días) y memoria |
| Acciones hechas sin conexión con el servidor | el navegador; se envían solas al volver la conexión |
| Filtros de cada pestaña | el navegador |
| Copia completa de almacen.db | carpeta copias/ (una al día, se guardan 7) |

Otras mejoras: la IA tiene un tiempo máximo (90 s) y como mucho 2 preguntas a la vez;
el modelo se queda cargado 30 min; si Ollama no responde se deja de preguntar en vez de
esperar; la interfaz viaja comprimida (de ~770 KB a ~230 KB); ya no hace falta Ctrl+F5
tras actualizar ficheros; con la pestaña oculta no se calcula nada y se pregunta al
servidor cada 15 s en vez de cada 2 s.

Ajustes opcionales (variables de entorno): CIM_IA_TIEMPO_MAX (segundos),
CIM_IA_PARALELO (preguntas a la vez), CIM_COPIAS (carpeta), CIM_COPIAS_DIAS (cuántas copias).
Ficheros nuevos: copias.py, agentes/memoria.py. No hay que instalar nada nuevo.

## Cambios del 1 de diciembre de 2026

### Modo operario: «No puedo ahora mismo»
Cada tarea del mozo lleva una casilla «No puedo ahora mismo» (sin motivo).
Al marcarla la tarea queda bloqueada y el supervisor ve «No puede ahora · nombre» en la ficha,
con el botón «Volver a pendiente». Las tareas marcadas siguen visibles en la lista del mozo.
Ficheros: static/js/20-vistas-pda.js, 09-comandos.js, 08-consultas2.js, 16-vistas-tareas.js, static/css/app.css

### El revisor pone las tareas
Si el revisor APRUEBA una recomendación, crea él mismo la tarea y se la asigna a un mozo libre.
Si la DEVUELVE, no hay tarea. Si duda (ESCALAR), decide el supervisor con «Aplicar».
Ficheros: static/js/21-revisor-ia.js, 22-vistas-agentes.js, 13-vistas-inicio.js

### Tareas más simples
Una tarea es solo: qué hay que hacer, zona, prioridad y quién (límite fijo de 30 min).
Se han quitado «Depende de», «Instrucciones», «Tiempo estimado» y «Ubicación concreta».

### Elegir el proveedor de IA (agentes/ia.py)
| Variable | Valores |
|---|---|
| CIM_PROVEEDOR | ollama (por defecto, gratis y local) · claude · openai |
| ANTHROPIC_API_KEY | clave de Claude (si CIM_PROVEEDOR=claude) |
| OPENAI_API_KEY + CIM_MODELO | clave y modelo de ChatGPT (si CIM_PROVEEDOR=openai) |
Claude y OpenAI cuestan dinero por uso y los datos salen del almacén.

### Modelo de decisión Jev (agentes/jev.py)
El revisor usa Jev si existe la variable CIM_JEV_CLAVE (clave de aimlapi.com).
Jev elige APROBADA / DEVUELTA / ESCALAR con su % de confianza real:
con 90 % o más su veredicto vale; con menos, ESCALAR y decide el supervisor.
Si Jev no responde, el revisor usa el LLM como siempre.
Ajustes: CIM_JEV_UMBRAL (por defecto 0.9), CIM_JEV_URL, CIM_JEV_MODELO.

No hay que instalar nada nuevo: Claude, OpenAI y Jev se llaman con urllib (viene con Python).
