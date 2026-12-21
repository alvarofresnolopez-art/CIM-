# Proyecto Godot — El Precio del Poder v0.4

## Cómo abrirlo

1. Instala **Godot 4.8 estable** (https://godotengine.org/download/windows/).
2. En el Project Manager pulsa **Importar** y elige `game/project.godot`.
3. La primera vez Godot importa las imágenes (unos segundos).
4. Pulsa **F5** (o el botón ▶) para jugar.

## Qué incluye

Es el juego completo de la v0.4, igual que la demo de navegador:

- **Recursos:** popularidad, tesoro (M€) y capital político.
- **Mapa** de 3 regiones con comportamiento propio, visitas e inversión.
- **Elecciones** en la semana 12 (100 escaños) y 4 derrotas anticipadas.
- **10 acontecimientos políticos y 14 imprevistos aleatorios**, incluida la cadena del volcán Tizón.
- **Facciones** con confianza e influencia, rivalidades, iniciativa propia, memoria y promesas con plazo.
- **Desglose** del motivo de cada cambio.
- **Guardado** en `user://partida_v4.json`, con semilla y estado del generador aleatorio.

Parte visual (estilo cómic):

- Pantalla de título animada.
- Portada de periódico que entra girando cada semana.
- Retratos con 4 expresiones que respiran y reaccionan.
- Escenas ilustradas con movimiento de cámara y partículas (ceniza y lava, lluvia, brasas, código, chispas…).
- Temblor de pantalla en terremotos y erupciones, y parpadeo en los apagones.
- Números flotantes y monedas sobre los recursos.
- Mapa tipo cartel y hemiciclo animado en el parlamento y en la noche electoral.

## Estructura

```
game/
├── project.godot
├── scenes/main.tscn
├── scripts/
│   ├── game_state.gd   # motor de reglas (única autoridad sobre resultados)
│   ├── main.gd         # interfaz, transiciones y efectos
│   ├── map_view.gd     # mapa dibujado por código
│   ├── hemi_view.gd    # hemiciclo de 100 escaños
│   └── ai_adapter.gd   # IA de los personajes: Ollama local (Claude en el navegador)
├── data/
│   ├── events.json     # acontecimientos políticos e imprevistos
│   ├── regions.json    # regiones, afinidades y riesgos
│   ├── factions.json, characters.json (referencia)
├── assets/
│   ├── portraits/      # 6 personajes × 4 expresiones (SVG)
│   ├── scenes/         # 23 escenas de acontecimientos (SVG)
│   └── backgrounds/    # despacho, reuniones, prensa, título (SVG)
└── tests/sim_test.gd   # prueba automática de reglas
```

Para cambiar el arte, sustituye los SVG o PNG de `assets/` manteniendo los mismos nombres. Los SVG son de 360×360 (retratos), 1200×400 (escenas) y 1800×440 (fondos). Para añadir acontecimientos, edita `data/events.json`: los campos están explicados en `docs/01_diseno_del_juego.md`, sección 10.3.

## Prueba automática

```
godot --headless --path game -s res://tests/sim_test.gd
```

Juega 200 partidas al azar y comprueba los rangos, la reproducibilidad y el guardado. Resultado verificado con Godot 4.8: 0 errores y guardar/cargar reproducible.

## IA de los personajes (Ollama, desde la v2.5)

Los personajes de las reuniones hablan con un modelo de IA local de **Ollama**:

1. Instala Ollama (https://ollama.com/download) y déjalo en marcha.
2. Descarga un modelo: desde el propio juego (panel «IA de los personajes» › Modelos › Descargar) o en una terminal con `ollama pull gemma3:1b` (el más rápido).
3. Abre el proyecto y pulsa F5. En la portada verás «✓ IA de los personajes: Ollama · gemma3:1b». El botón «IA de los personajes» (portada, Agenda de reuniones y cabecera de cada reunión) permite elegir modelo, cambiar la dirección y probarlo.

Sin Ollama, el juego lo avisa y usa el modo sin conexión. La IA solo redacta la respuesta, la emoción y la intención; nunca cambia números. Ajustes por defecto en Project Settings › `ai/ollama_url` y `ai/ollama_model`; la elección del jugador se guarda en `user://ia.json`. Prueba: `godot --headless --path game -s res://tests/ollama_test.gd` (con Ollama en marcha).

## Novedades de la v1.7

Bandeja de firmas en el Despacho (pestaña por defecto): expedientes, normas de la semana, cotejo, sellos, sobornos, cartas y revisión del Tribunal de Cuentas al cerrar la semana (`scripts/game_state.gd`, sección v1.7; `main.gd`, `_render_tray`). Rendimiento: `run/low_processor_mode` en `project.godot`, vistas que solo se redibujan cuando cambian, tweens en bucle limitados y `Engine.max_fps` bajo con la ventana sin foco. `tests/sim_test.gd` simula ahora a un jugador que acierta 3 de cada 4 sellos.

## Novedades de la v2.4 (bandeja de firmas: leer y sellar)

La bandeja de firmas es más sencilla: ya no hay casillas de «Cotejar» dato por dato. Cada expediente es un **texto breve**: la primera frase dice **qué se pide** (quién, qué, dónde y cuánto) y debajo vienen 2–4 datos en frases cortas (firma, sello, informe del Tribunal, vigencia, familia…). Al lado solo salen **las normas que afectan a ese tipo de expediente** (numeradas, con la semana actual y la lista de empresas sancionadas dentro de su norma). Se decide con dos sellos grandes: **✖ DENEGAR** o **✔ APROBAR**. Las normas no cambian. El texto esconde **trampas** (un detalle que incumple una norma: «lo firma el jefe de gabinete en nombre del ministro», «el informe del Tribunal llegará el mes que viene», un sello de otra región, una licencia «válida hasta la semana 2» cuando ya es la 5, «su suegra es la ministra de Hacienda»…) y **despistes** que parecen trampa pero están en regla («el ministro lo firmó ayer, antes de salir de viaje», «ganó el concurso frente a una empresa sancionada», «su padre fue ministro hace veinte años, con otro gobierno», el Banco de Alimentos *del Sur* que pide para el Norte…). Si te equivocas, el Tribunal de Cuentas te cita la frase exacta que se te pasó. Detalle en `docs/01_diseno_del_juego.md` §10 sexies. Prueba nueva: `tests/tray_test.gd` (cada expediente irregular tiene su frase trampa).

## Novedades de la v2.3 (pantalla principal según el boceto)

Nueva distribución: **estadísticas arriba** a lo ancho (popularidad, tesoro, capital político, estabilidad y escaños de hoy, con lo que ha cambiado desde el lunes y una barra de color; semana, elecciones y acciones a la derecha), **sede del partido grande** en el centro-izquierda, **mesa** en una columna a la derecha y **opciones de juego** debajo de la sede (Sonido, Nueva, Guardar y Cargar en botones compactos). «Siguiente semana» queda debajo de la mesa. La sede se ha redibujado a 340×220 px (×3 en pantalla): las salas son casi el doble de grandes y tienen más detalle (librería, retrato, cafetera, pizarras, archivadores, caja fuerte, atril, fuente de agua…). Más movimiento: ascensor que sube y baja con gente, personas que pasean entre plantas con carpetas, cafés o papeles, periodistas que teclean y hablan por teléfono, reunión con bocadillos, contable con calculadora, estratega que señala el mapa, portavoz que ensaya en el atril, reloj, impresora, vapor, bandera, nubes y coches en la calle. Dibujo fijo: `game/assets/pixel/sede2_*.png` (código en `assets/codigo_sede/sede23.py`); animación en `game/scripts/building_view.gd`. Reglas sin cambios.

## Novedades de la v2.2 (decisiones con más impacto y decretos claros)

Cada semana recibe una nota de la A a la E que premia o castiga (capital político, confianza de los partidos, apoyo), con rachas. Las decisiones sobre el asunto y la emergencia tienen eco al cerrar la semana, las facciones reaccionan cuando su confianza cambia mucho, las regiones aclaman o dan la espalda y las leyes pesan más. Los decretos (ahora 6, con la nueva Auditoría exprés) se explican en tarjetas con lo que pasa HOY y LA SEMANA QUE VIENE en verde y rojo, cuándo conviene y una estrella si te conviene ahora. El parte semanal y el periódico abren con el balance de tu semana. Reglas y cifras: `docs/01_diseno_del_juego.md` §10 nonies (`scripts/game_state.gd`, sección v2.2; `main.gd`, `_render_decrees`, `_report_summary`, `_news_week_band`).

## Novedades de la v2.1 (eventos a color y letra fácil de leer)

Los acontecimientos de la semana salen en el periódico con la escena a color (ya no en blanco y negro), con los retratos a color. Letra más fácil de leer en todo el juego: el texto usa Atkinson Hyperlegible (letra libre diseñada para leerse sin esfuerzo) a 17 px como mínimo (15 px en las notas de la mesa), los rótulos de píxeles nunca bajan de 16 px y la pantalla del ordenador usa como mínimo 22 px. Las notas de la mesa son más altas para que quepa el texto. Reglas sin cambios.

## Novedades de la v2.0 (eventos y letra nítida)

Escenas de los acontecimientos semanales e imprevistos redibujadas a mano en pixel art (23 escenas de 320×100 con gente, edificios, cielo tramado y rótulos: huelga ante la fábrica, debate en el plató, puerto de noche con la patrullera, terremoto, erupción, inundación, pánico en la bolsa…). Todas las imágenes se amplían siempre por un número entero (nuevo `scripts/pixel_rect.gd`), sin zoom ni giros, para que ningún píxel salga deformado. Letras más nítidas: Departure Mono (texto, siempre a 11/22 px; sustituida en la v2.1) y Valdoria 5x7 corregida (sin huecos tras la I), ambas con tamaño fijo y escala entera; los papeles de la mesa ya no se giran. Reglas sin cambios. (En la v2.1 el periódico vuelve a color.)

## Novedades de la v1.9 (como los bocetos)

Las pantallas principales copian ahora la composición de los bocetos de `pixelart/`: la sede en corte, el hemiciclo, el mapa y el despacho son imágenes de 320×200 (mapa 220×150) hechas con el mismo código que los bocetos y ampliadas por un número entero (×2, ×3…), con los personajes y los datos dibujados encima. Retratos 44×48 de los bocetos (cuatro estados de ánimo), letra pixel 5x7 de los bocetos (Valdoria5x7) en todos los títulos, periódico «El Observador» en blanco y negro tramado (foto y bustos con dithering, columna de escándalos y bolsa) y portada sobre el despacho del boceto 01. El ordenador mantiene su versión más clara. Reglas sin cambios. Archivos: `assets/pixel/` (sede_day, sede_night, hemi_bg, mapa, despacho), `fonts/Valdoria5x7.ttf`. `scripts/building_view.gd`, `hemi_view.gd` y `map_view.gd` dibujan sobre esas imágenes.

## Novedades de la v1.8 (pixel art)

- `scripts/pixel_frame.gd`: marco que dibuja una vista hecha por código en un `SubViewport` a 1/k de resolución, la amplía sin suavizado y la ajusta a la paleta con `scripts/pixel_palette.gdshader`. Los textos de la vista (`PF.ds`, `PF.dms`, `PF.dso`) se recogen y se dibujan encima a resolución completa. Se usa en la sede, los lugares, el mapa, el hemiciclo, la videollamada, la mesa del despacho, los bustos y los iconos.
- `scripts/grid_wipe.gd`: transición en cuadrícula.
- `assets/portraits`, `assets/scenes` y `assets/backgrounds` son ahora PNG pequeños de pixel art (el filtro de texturas del proyecto es «Nearest»).
- Fuentes: `Valdoria5x7.ttf` (rótulos), `AtkinsonHyperlegible-Regular.ttf` (texto) y `VT323-Regular.ttf` (ordenador), licencia OFL. DejaVu Sans Mono queda como respaldo para símbolos.
- `tests/shots.gd` saca capturas de todas las pantallas: `SHOTS_DIR=/ruta godot --path game -s res://tests/shots.gd`.
