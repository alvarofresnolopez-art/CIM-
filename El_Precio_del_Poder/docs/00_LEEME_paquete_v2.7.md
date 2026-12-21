# EL PRECIO DEL PODER
## Paquete inicial de diseño y prototipo jugable

**Versión del proyecto:** 2.7.0  
**Fecha:** 21 de diciembre de 2026  
**Idioma del paquete:** español  
**Estilo:** 2D en pixel art (desde la v1.8)  
**Jugabilidad:** híbrida (mapa + gestión + conversaciones)  
**IA:** híbrida (sistemas procedurales offline + personajes con IA local en Ollama; Claude en el navegador)

Este paquete está pensado para que una persona de diseño, programación o arte pueda entender el proyecto y empezar a trabajar sin depender de esta conversación.

## Qué contiene

- `docs/Documento_de_diseno_y_especificacion.docx`: documento principal para leer, compartir y comentar.
- `docs/01_diseno_del_juego.md`: visión, bucle de juego, facciones y pantallas.
- `docs/02_especificacion_tecnica.md`: arquitectura, estructura de carpetas, datos y reglas del prototipo.
- `docs/03_diseno_de_IA.md`: IA procedural, capa generativa opcional, contratos y privacidad.
- `docs/04_roadmap_y_pruebas.md`: alcance del MVP, tareas, criterios de aceptación y pruebas.
- `docs/05_diagramas.mmd`: diagramas editables en Mermaid.
- `game/`: proyecto inicial de Godot 4.8.
- `demo_browser/`: demo jugable offline en HTML, CSS y JavaScript.
- `assets/diagramas/`: diagramas exportados para incluir en presentaciones o documentos.

## Probar la demo inmediatamente

1. Descomprimir el ZIP.
2. Abrir la carpeta `demo_browser`.
3. En Windows, hacer doble clic en `Abrir_demo_en_Windows.bat`; en otros sistemas, abrir `index.html` con el navegador.
4. No necesita instalación, cuenta, servidor ni conexión a Internet.

La demo permite jugar 12 semanas hasta unas elecciones, con 3 acciones por semana. Gestionas popularidad, tesoro y capital político, negocias con cinco facciones, visitas e inviertes en tres regiones distintas y respondes a imprevistos aleatorios (apagones, terremotos, erupciones, incendios, sequías, crisis…). Incluye guardado local del navegador.

## Novedades de la v2.7 (tu propio político)

Las reuniones ya no acaban siempre en «pagar el precio» y ahora juegas con un personaje propio:

- **¿Quién eres?** Al empezar escribes tu nombre, eliges de dónde vienes (sindicato, empresa, juzgado, redacción o ayuntamiento) y un secreto. Tu pasado te da amigos, enemigos y una vieja amistad.
- **Tu fama se forma sola:** Palabra, Mano, Limpieza y Cercanía. Con 65 o más ganas la etiqueta buena (De palabra, Duro, Limpio, Cercano); con 35 o menos, la mala (Mentiroso, Conciliador, Comprador, Distante).
- **Tres salidas nuevas al hablar:** *prometer* (pagas en dos semanas, solo si tienes fama de cumplir), *amenazar* (solo funciona si tienes fama de duro) y *tirar de la vieja amistad* (una vez por partida, y luego te pedirán que devuelvas el favor).
- **Problemas de tu pasado:** acontecimientos propios de cada pasado, tu viejo amigo cobrándose el favor y un periodista que pregunta por tu secreto (confesar, negar o comprar su silencio).
- **El mundo te recuerda:** los personajes te citan, el periódico publica tu PERFIL, el parte trae TU FAMA, el ordenador tiene la app MI FICHA y al final verás cómo te recordará Valdoria.

Detalle en `docs/01_diseno_del_juego.md` §10 duodecies.

## Novedades de la v2.6 (Ollama responde mucho más rápido)

El jugador notaba que los personajes con Ollama tardaban demasiado. Causas encontradas y arreglos:

- **Se releía todo en cada turno.** Antes cada respuesta mandaba un texto de unos 4.500 caracteres con todo mezclado, y Ollama tenía que leerlo entero cada vez. Ahora va como conversación: delante, las **reglas comunes** (iguales para todos los personajes) y la **ficha del personaje** (fija durante la reunión); detrás, los mensajes. Lo que cambia en cada turno (precio actual, confianza, respuestas que quedan) va solo en el último mensaje. Así Ollama reutiliza de su caché lo ya leído y en cada turno solo lee lo nuevo (unas pocas frases).
- **Precarga.** Al arrancar, el juego carga el modelo y deja leídas las reglas. Al entrar en una reunión, Ollama ya lee la ficha del personaje mientras tú lees su primera frase y escribes.
- **El modelo se cargaba dos veces.** La precarga de la v2.5 usaba otras opciones que la conversación y Ollama volvía a cargar el modelo en la primera respuesta. Ahora todas las llamadas usan las mismas opciones (contexto de 4.096, respuesta de 200 como máximo) y el modelo se queda en memoria 60 minutos.
- **Modelo rápido con un clic.** El panel «IA de los personajes» tiene una lista de modelos con botón **Descargar** (con su porcentaje) o **Usar**, sin abrir la terminal. Por defecto se recomienda **gemma3:1b** (815 MB), unas 3 veces más rápido que gemma3:4b en un ordenador sin tarjeta gráfica. Si tienes otro instalado, el juego lo usa.
- **Aviso si va lento.** Si una respuesta tarda más de 12 s con un modelo grande, el juego sugiere pasar a gemma3:1b. El panel muestra cuánto tardó la última respuesta y cuándo salieron las primeras palabras, y trae consejos («¿Va lento?»).

En el navegador nada cambia (sigue con la IA de Claude). Reglas sin cambios.

## Novedades de la v2.5 (personajes con IA local: Ollama)

Las personas con las que te reúnes (sindicato, patronal, prensa, partidos, emergencias…) son **agentes de IA que se ejecutan en tu propio ordenador con Ollama**, sin Internet ni claves. Cada personaje recibe su carácter, su memoria de lo que le has hecho, su confianza en ti, lo que le convence y sus límites secretos, y contesta en streaming (ves la frase mientras la escribe) con una emoción. La IA solo decide qué dice, cómo se siente y qué ha entendido de tu mensaje; las reglas del juego (`game_state.gd`) deciden qué pasa, así que un modelo pequeño no puede romper la partida. Ollama devuelve la respuesta con **salida estructurada** (un esquema JSON con las emociones e intenciones permitidas), lo que hace muy fiables a los modelos pequeños.

**Cómo instalarlo (una sola vez):**

1. Descarga Ollama de https://ollama.com/download e instálalo (Windows, Mac o Linux). Se queda en marcha junto al reloj.
2. En una terminal (en Windows, «Símbolo del sistema»), descarga un modelo: `ollama pull gemma3:4b` (3,3 GB, recomendado). Otros que funcionan: `llama3.2:3b` (equipos modestos), `qwen2.5:7b` (más listo), `gemma3:12b` (con tarjeta gráfica potente).
3. Abre el juego en Godot 4.8 (`game/project.godot`, F5). Encuentra Ollama solo.

**En el juego:** en la portada, en la Agenda de reuniones y en la cabecera de cada reunión hay un botón **«IA de los personajes»** con el estado (verde = Ollama listo). Ahí eliges el motor (Ollama o sin conexión; Claude solo si tienes clave), la dirección de Ollama (por defecto `http://127.0.0.1:11434`; vale otro ordenador de tu red), el **modelo** entre los que tienes instalados, y puedes **probarlo** con una frase. La elección se guarda en `user://ia.json`. Si Ollama no está en marcha o no tiene modelos, el juego **lo avisa** (portada, aviso y rótulo naranja) y los personajes contestan en **modo sin conexión**; si Ollama se cae a mitad de una reunión, esa respuesta sale en modo sin conexión y el juego vuelve a buscarlo. La primera respuesta tarda más porque el modelo se carga en memoria (el juego lo precarga al arrancar).

**En el enlace del navegador** los personajes siguen usando la IA de Claude: la página está aislada por seguridad y solo puede conectarse a su propio servidor, así que no puede llegar a Ollama de tu ordenador (tampoco con `OLLAMA_ORIGINS`). El panel «IA de los personajes» lo explica. Para Ollama, juega la versión de escritorio de este zip.

Código: `game/scripts/ai_adapter.gd` (API de Ollama `/api/tags`, `/api/show`, `/api/chat` con streaming NDJSON) y `main.gd` (sección v2.5, `_open_ai_dialog`). Pruebas: `tests/ollama_test.gd` (necesita Ollama en marcha) y `tests/ollama_shots.gd` (capturas). Variables opcionales: `OLLAMA_HOST` y `PRECIO_OLLAMA_MODEL`. Reglas sin cambios.

## Novedades de la v2.4 (bandeja de firmas: leer y sellar)

La bandeja de firmas es más sencilla: ya no hay casillas de «Cotejar» dato por dato. Cada expediente es un **texto breve**: la primera frase dice **qué se pide** (quién, qué, dónde y cuánto) y debajo vienen 2–4 datos en frases cortas (firma, sello, informe del Tribunal, vigencia, familia…). Al lado solo salen **las normas que afectan a ese tipo de expediente** (numeradas, con la semana actual y la lista de empresas sancionadas dentro de su norma). Se decide con dos sellos grandes: **✖ DENEGAR** o **✔ APROBAR**. Las normas no cambian. El texto esconde **trampas** (un detalle que incumple una norma: «lo firma el jefe de gabinete en nombre del ministro», «el informe del Tribunal llegará el mes que viene», un sello de otra región, una licencia «válida hasta la semana 2» cuando ya es la 5, «su suegra es la ministra de Hacienda»…) y **despistes** que parecen trampa pero están en regla («el ministro lo firmó ayer, antes de salir de viaje», «ganó el concurso frente a una empresa sancionada», «su padre fue ministro hace veinte años, con otro gobierno», el Banco de Alimentos *del Sur* que pide para el Norte…). Si te equivocas, el Tribunal de Cuentas te cita la frase exacta que se te pasó. Detalle en `docs/01_diseno_del_juego.md` §10 sexies. Prueba nueva: `tests/tray_test.gd` (cada expediente irregular tiene su frase trampa).

## Novedades de la v2.3 (pantalla principal según el boceto)

Nueva distribución: **estadísticas arriba** a lo ancho (popularidad, tesoro, capital político, estabilidad y escaños de hoy, con lo que ha cambiado desde el lunes y una barra de color; semana, elecciones y acciones a la derecha), **sede del partido grande** en el centro-izquierda, **mesa** en una columna a la derecha y **opciones de juego** debajo de la sede (Sonido, Nueva, Guardar y Cargar en botones compactos). «Siguiente semana» queda debajo de la mesa. La sede se ha redibujado a 340×220 px (×3 en pantalla): las salas son casi el doble de grandes y tienen más detalle (librería, retrato, cafetera, pizarras, archivadores, caja fuerte, atril, fuente de agua…). Más movimiento: ascensor que sube y baja con gente, personas que pasean entre plantas con carpetas, cafés o papeles, periodistas que teclean y hablan por teléfono, reunión con bocadillos, contable con calculadora, estratega que señala el mapa, portavoz que ensaya en el atril, reloj, impresora, vapor, bandera, nubes y coches en la calle. Dibujo fijo: `game/assets/pixel/sede2_*.png` (código en `assets/codigo_sede/sede23.py`); animación en `game/scripts/building_view.gd`. Reglas sin cambios.

## Novedades de la v2.2 (decisiones con más impacto y decretos claros)

Al cerrar cada semana recibes una nota de la A a la E con premio o castigo, y el parte y el periódico abren con el balance de tu semana: tu decisión clave, la encuesta y cómo reacciona cada región. Las decisiones tienen eco, las facciones reaccionan a cómo las trataste, las leyes pesan más y los decretos se explican con lo que pasa hoy y la semana que viene. Detalle en `docs/01_diseno_del_juego.md` §10 nonies.

## Novedades de la v2.1 (eventos a color y letra fácil de leer)

Los acontecimientos de la semana salen en el periódico con la escena a color (ya no en blanco y negro), con los retratos a color. Letra más fácil de leer en todo el juego: el texto usa Atkinson Hyperlegible (letra libre diseñada para leerse sin esfuerzo) a 17 px como mínimo (15 px en las notas de la mesa), los rótulos de píxeles nunca bajan de 16 px y la pantalla del ordenador usa como mínimo 22 px. Las notas de la mesa son más altas para que quepa el texto. Reglas sin cambios.

## Novedades de la v2.0 (eventos y letra nítida)

Escenas de los acontecimientos semanales e imprevistos redibujadas a mano en pixel art (23 escenas de 320×100 con gente, edificios, cielo tramado y rótulos: huelga ante la fábrica, debate en el plató, puerto de noche con la patrullera, terremoto, erupción, inundación, pánico en la bolsa…). Todas las imágenes se amplían siempre por un número entero (nuevo `scripts/pixel_rect.gd`), sin zoom ni giros, para que ningún píxel salga deformado. Letras más nítidas: Departure Mono (texto, siempre a 11/22 px; sustituida en la v2.1) y Valdoria 5x7 corregida (sin huecos tras la I), ambas con tamaño fijo y escala entera; los papeles de la mesa ya no se giran. Reglas sin cambios.

## Novedades de la v1.9 (como los bocetos)

Las pantallas principales copian ahora la composición de los bocetos de `pixelart/`: la sede en corte, el hemiciclo, el mapa y el despacho son imágenes de 320×200 (mapa 220×150) hechas con el mismo código que los bocetos y ampliadas por un número entero (×2, ×3…), con los personajes y los datos dibujados encima. Retratos 44×48 de los bocetos (cuatro estados de ánimo), letra pixel 5x7 de los bocetos (Valdoria5x7) en todos los títulos, periódico «El Observador» en blanco y negro tramado (foto y bustos con dithering, columna de escándalos y bolsa) y portada sobre el despacho del boceto 01. El ordenador mantiene su versión más clara. Reglas sin cambios.

## Novedades de la v1.8 (todo el juego en pixel art)

- **Estilo pixel art en todo el juego**, a partir de los bocetos aprobados: paleta de Valdoria (24 colores más 5 para la interfaz), esquinas en escalera y botones con canto que se hunde al pulsar.
- **Sede, lugares de las reuniones, mapa, hemiciclo, videollamada, mesa del despacho, bustos e iconos** se dibujan a un tercio (o la mitad) de la resolución y se amplían sin suavizado, con los colores ajustados a la paleta. El texto que aparece dentro de esas escenas se dibuja encima, nítido, para que se siga leyendo bien.
- **Retratos, escenas de los acontecimientos, portada y fondos** pasados a imágenes de pixel art con tramado ordenado (40×40 los retratos, 240×80 las escenas, 360×144 la portada).
- **Letras de píxeles:** Valdoria 5x7 (la de los bocetos) para los titulares, Atkinson Hyperlegible para el texto y VT323 para la pantalla del ordenador (licencias libres en `game/fonts`).
- **El ordenador VALDOTEC se ve más claro que en el boceto:** fondo verde más luminoso, texto casi blanco, letra de terminal un 45 % más grande, menús más grandes y líneas de barrido muy suaves, sin viñeta oscura.
- **Transición en cuadrícula** al cambiar de lugar (los cuadrados cubren la pantalla en diagonal y se destapan), y partículas cuadradas.
- Las reglas no cambian. El consumo se mantiene parecido al de la v1.7 (mismas imágenes por segundo en reposo).

## Novedades de la v1.7 (bandeja de firmas y bajo consumo)

- **Bandeja de firmas en el Despacho** (inspirada en la forma de jugar de los juegos de inspección de documentos, con diseño propio): cada semana llegan entre 3 y 6 expedientes (contratos, licencias, nombramientos y subvenciones). Los lees (desde la v2.4, un texto breve con trampas), los comparas con las **normas de la semana** y los sellas con **APROBADO** o **DENEGADO**. Sellar no gasta acciones.
- **Las normas cambian y se acumulan:** la firma del ministro y el sello de la región al principio; después el registro de empresas sancionadas, el informe del Tribunal de Cuentas para contratos grandes, licencias caducadas, familiares de ministros y la región que cobra subvenciones esa semana.
- **Sin casillas (v2.4):** lee el texto y sella; el Tribunal te dice al cerrar la semana qué frase se te pasó.
- **Dilemas:** algunos expedientes llegan con un sobre de dinero (si lo aceptas, sube la corrupción y el riesgo de escándalo) y otros con una carta personal que pide saltarse una norma por una buena causa.
- **El Tribunal de Cuentas revisa al cerrar la semana:** aciertos dan apoyos y bajan la corrupción; errores traen avisos (cada tres, la prensa lo publica). Lo que quede sin firmar resta estabilidad. Una bandeja impecable da +1 de capital político.
- **Gasta mucho menos procesador:** el juego solo redibuja lo que cambia (modo de bajo consumo), el mapa, el hemiciclo, la mesa y el ordenador se quedan quietos cuando no hay nada que animar, el teléfono suena a ratos, las animaciones repetitivas se paran solas, la IA deja de vigilar cuando no hay preguntas y, con la ventana en segundo plano, el juego casi se detiene. En el navegador va a 30 imágenes por segundo como máximo. En las pruebas, el tiempo de procesador bajó a menos de la mitad.

## Novedades de la v1.6 (partidos, líderes e ideología)

- **Tres partidos de oposición con cara y nombre** (todos ficticios): Alianza Cívica (Gonzalo Iturbe, centro-derecha liberal), Frente Regional (Nerea Albás, regionalista del Sur, de centro) y Nueva Izquierda (Samuel Ortega, izquierda ecologista). En el Parlamento ves su retrato, su ideología, sus escaños, su afinidad contigo y las leyes que quieren y odian.
- **La ideología cuenta:** cada ley que apruebas acerca (+8) a quien la defiende y aleja (−10) a quien la odia. Los argumentos que usas al hablar también les convencen u ofenden según su ideología.
- **Puedes convencerlos para gobernar:** «Negociar con…» abre una reunión en el Parlamento, con respuesta libre. Según su afinidad aceptan una coalición (60+), un acuerdo de legislatura (45+) o un apoyo puntual (30+), y a cambio piden una ley de su programa, un cargo, una sede para su región o ayudas sociales. Puedes pedir que rebajen lo que exigen, ofrecer dinero o cargos, o proponer otro pacto.
- **Los pactos suman escaños:** si no llegas a 51, la coalición y el acuerdo de legislatura (si su afinidad sigue en 50+) cuentan para formar gobierno. Dan estabilidad cada semana, pero se desgastan y un socio con afinidad por debajo de 35 rompe el pacto.

## Novedades de la v1.5 (negociaciones variadas y personajes con personalidad)

- **Ya no piden siempre dinero.** En cada reunión la facción puede pedir dinero o un favor: exenciones y deducciones fiscales (cuestan recaudación varias semanas), licencias, cargos y asientos en consejos, exclusivas y publicidad, obras para su región, que se apruebe una ley concreta, o que la policía o Hacienda miren hacia otro lado. Cada favor tiene consecuencias distintas.
- **Se negocia de otra manera:** si pides rebajar, te ofrecen una versión menor del favor; también puedes ofrecer dinero para que renuncien (con un mínimo secreto), su apoyo electoral, contratos y cargos a cambio, o presionar con un secreto.
- **Cada partida es distinta:** el orden de lo que pide cada facción se baraja con la semilla, y cada líder tiene un estilo de negociar (duro, pragmático, teatral, impaciente o cordial) que cambia su precio mínimo y su forma de hablar. Los saludos también varían.
- **Personalidad de cada líder (cambia en cada partida):**
  - Carácter: impulsivo, de humor cambiante, desconfiado, orgulloso, vanidoso o leal. Afecta a su precio mínimo, a si acepta tu apoyo electoral y a cómo le sienta la presión o el respeto.
  - Motivación: ambición, ideología, miedo al escándalo, deseo de reconocimiento o sentido de Estado. Ese argumento le convence más.
  - Vida personal: pareja, familia o aficiones, que dan conversación a la IA. Es su vida privada: no se negocia ni se usa como arma.
  - Salud mental (en algunos líderes): ansiedad, depresión o trastorno bipolar estable con tratamiento, tratados con respeto. La jefa de gabinete te lo cuenta en confianza al empezar. Las prisas, los ultimátums y la presión salen mal (−3 de confianza); la paciencia y el tacto la ganan (+2). Usar su salud contra esa persona cuesta −5 de confianza y lo recuerda.
- En Reuniones, el expediente muestra su carácter; su motivación y su vida personal las descubre el detective.

## Novedades de la v1.4 (despacho y pantalla de reuniones)

- **Nuevo apartado Despacho** en la barra inferior (icono de la pluma). Es el despacho del presidente, con mesa de madera, tus fichas de capital político y tres pestañas: **Libro de leyes**, **Decretos** y **Capital político** (crédito extraordinario, cuestión de confianza y accesos a leyes y favores). Todo lo que se firma o se gasta con capital político está ahí.
- En la sede, si pulsas el despacho del candidato y no quedan asuntos pendientes, vas directo a tu Despacho.
- El Parlamento queda para el hemiciclo y para hablar con la portavoz, con un acceso directo al Despacho.
- **Reuniones como pantalla digital.** Ahora es una sala de situación: las 5 facciones en un mosaico con su retrato, un piloto de humor (verde, ámbar o rojo), barras de confianza e influencia y un botón **REUNIRSE**. Al tocar una facción ves su expediente (objetivo, memoria y rival) y su inteligencia (alas internas, informe del detective, favor y reunión).

## Novedades de la v1.3 (ideas de los grandes juegos de gestión)

Mecánicas inspiradas en los juegos de gestión política mejor valorados de Steam, con diseño, nombres y textos propios:

- **Libro de leyes** (idea de los libros de leyes permanentes): 8 leyes en Parlamento. Cuestan capital político y 1 acción, solo se tramita una por semana, alegran a unas facciones y enfadan a otras, y luego actúan solas cada semana hasta las elecciones. No se pueden derogar.
- **Decretos del presidente** (idea de los edictos): 5 decretos de efecto inmediato (campaña institucional, fiesta nacional, subsidio, toque de queda, indulto). No gastan acción, pero solo uno por semana y cada uno tarda 3 semanas en poder repetirse.
- **Lo que preocupa a cada región** (idea de los grupos de votantes): cada región tiene una preocupación principal (empleo, orden, seguridad, corrupción o economía). Si mejora durante la semana te votan más; si empeora, te castigan. Se ve en el Mapa y en el sondeo del ordenador, y sale en el parte semanal.
- **Objetivo de la semana** (idea de las ambiciones): la jefa de gabinete deja en la mesa una carta con un objetivo. Si lo cumples, ganas 1 punto de capital político.
- **Mitin de campaña** (idea del discurso electoral): desde la semana 10, en el Mapa eliges de qué hablas en cada región. Si aciertas con lo que les preocupa, el apoyo se dispara (+6); si no, apenas se mueve.

## Novedades de la v1.2 (rendimiento)

- **Carga más rápida en el navegador.** El motor del juego viaja comprimido: se descargan unos 15 MB en vez de unos 36. Mientras tanto se ve una **pantalla de carga con barra**, los megas descargados y un consejo de juego. En una conexión de unos 20 Mb/s el juego arranca en unos 10 segundos (antes, unos 17). Si el navegador no puede descomprimir, descarga el motor normal y sigue funcionando.
- **La música pesa mucho menos** (OGG en vez de WAV): de 1,9 MB a 0,13 MB.
- **Menos dibujo por código.** La sede del partido y los lugares de los encuentros guardan su parte fija (paredes, muebles, decorados) en una imagen ya hecha y solo redibujan lo que se mueve (personas, nubes, pantallas, relojes). Además, las escenas se redibujan a 30 imágenes por segundo en vez de 60, y la mesa del despacho solo se redibuja cuando algo cambia. Resultado medido: el dibujo de la sede cuesta un 45 % menos por imagen y un 70 % menos por segundo, y el de los encuentros un 65 % menos por imagen.
- **IA más ágil.** Los personajes responden con frases más cortas (2 frases, unas 30 palabras) y **su respuesta va apareciendo mientras la IA la escribe**: el bocadillo y la emoción salen enseguida en vez de esperar con la pantalla quieta. Funciona en el navegador y en escritorio (con clave de API, en streaming).

## Novedades de la v1.1 (el detective)

- **Mover hilos ahora se hace por videollamada con un detective privado**, Bruno Salazar. Se llama desde Reuniones («Videollamada con el detective») o desde mitad de una negociación («Llamar al detective»).
- Le pides lo que quieras, con botones o escribiendo con tus palabras («averigua qué quiere la patronal», «quiero sus trapos sucios», «enfréntales con los sindicatos»…), y **te cobra según el encargo y la facción**:
  - **Averiguar qué les mueve** (lo más barato): qué argumentos les convencen y les ofenden y hasta dónde rebajarían.
  - **Buscar sus trapos sucios** (lo más caro, y más aún con las redes criminales): además consigues un secreto para presionar en la negociación, con riesgo de escándalo.
  - **Que un aliado interceda**: cuanto menos confíe en ti el aliado, más cobra. Antes casi nunca se podía usar porque exigía una confianza de 60; ahora basta con 40.
  - **Enfrentarles con su rival**: les resta influencia, pero sospecharán de ti.
- Puedes regatear el precio («te doy 5»): si te acercas a su mínimo acepta, si no hace una contraoferta, y si insistes demasiado cuelga. Cada encargo gasta 1 acción.
- Si llamas en mitad de una negociación, el trato se actualiza al colgar: ya conoces su secreto o su precio mínimo baja.
- Al escribir, el cuadro de texto ya no pierde el foco tras pulsar Intro.

## Novedades de la v1.0 (facciones con vida propia e interfaz física)

**Facciones**
- **Cada facción se convence con cosas distintas.** La patronal quiere dinero y leyes; los sindicatos, gestos públicos; los partidos, cargos y lealtad; la prensa, transparencia. El juego detecta los argumentos que usas al escribir. El mismo argumento puede convencer a uno y ofender a otro: si hablas en público (prensa o televisión), el resto de facciones también te escucha.
- **Influencia indirecta** (en Reuniones, panel «Mover hilos»): pedir a un aliado de confianza que interceda por ti (1 capital político) o enfrentar a una facción con su rival para restarle peso.
- **Investigar antes de negociar** (8 M€ y 1 acción). Recibes un informe en el correo con lo que les mueve, cuánto están dispuestos a rebajar y un secreto. Puedes usar el secreto para chantajear en la negociación: bajan mucho el precio, pero crece el riesgo de escándalo y se radicalizan.
- **Alas moderada y radical.** Si el ala radical domina y no confían en ti, la facción se escinde: pierde influencia y el país se vuelve más inestable.
- **Las promesas rotas salen en portada.** Si no cumples, la prensa lo publica y las demás facciones desconfían de ti.
- **Tablero de alianzas** en el ordenador: quién está contigo, quién es indeciso u hostil, y si ganarías hoy una votación o una cuestión de confianza.

**Interfaz**
- **Sonido y música** originales y sintetizados: teclado, impresora del parte, sello, periódico, teléfono, alarma, murmullo del hemiciclo y aplausos. La música pasa de tranquila a tensa cuando el gobierno se tambalea. Botón «Sonido» para silenciar.
- **Mesa del despacho física:** los asuntos se apilan como carpetas (rojas si son emergencias, con sello «RESUELTO» al cerrarlas), cartas lacradas para las promesas, avisos rosas de llamadas y notas adhesivas.
- **Teléfono de mesa y móvil:** suena cuando hay una llamada urgente y abre los mensajes de tus asesores.
- **Correo en el ordenador** con encuestas, filtraciones e informes.
- **Mapa vivo** en la sala de estrategia: alarmas, protestas, fábricas humeando y banderas donde ganas.
- **Personajes más expresivos:** se cruzan de brazos, señalan, levantan el puño, se llevan la mano a la cara, se encogen de hombros y parpadean.

## Novedades de la v0.9 (negociar de verdad)

- **Cada personaje pone una propuesta concreta sobre la mesa**, con lo que pide y su precio en millones, y termina con una pregunta directa: «¿Acepta, lo rechaza o me hace otra oferta?». Un recuadro muestra en todo momento lo que hay sobre la mesa, el precio actual y las respuestas que te quedan.
- **Respuesta libre, interpretada.** Escribes lo que quieras y el juego lo entiende como una de estas jugadas:
  - **Aceptar** al precio actual.
  - **Rechazar**: se aplica la salida dura del asunto.
  - **Rebajar el precio**: si tu oferta llega a su mínimo secreto (que depende de su confianza en ti), aceptan; si no, te hacen una contraoferta concreta. Regatear desgasta un poco la relación, y lo que ganan con el trato baja si pagas menos.
  - **Pedir algo a cambio**:
    - **Votos o apoyo**: solo si confían en ti lo suficiente. Ganas apoyo en su región, o capital político en el caso de los partidos.
    - **Compensaciones materiales** (contratos, cargos, terrenos): pagas la mitad en efectivo, pero cuesta 1 de capital político y sube la corrupción.
    - **Pagar con deuda**: no pagas ahora, sino un 20 % más dentro de dos semanas, y sube la deuda pública. El pago aparece en Avisos y en el parte semanal.
  - **Otra salida** distinta de la que piden.
- Si das demasiados rodeos (5 respuestas), el personaje se levanta de la mesa.
- **Menos temblor:** cuando un personaje se enfada, la pantalla apenas se mueve y la viñeta roja es más suave.
- Con IA o sin ella funciona igual: la IA interpreta y responde en su papel, y las reglas del juego deciden el resultado. El modo sin conexión entiende cifras («te doy 20») y palabras clave.

## Novedades de la v0.8 (el ordenador del despacho y el parte semanal)

- **Las cifras ya no están a la vista.** Desaparece el marcador de arriba. Popularidad, tesoro, capital político, estabilidad, indicadores, facciones y sondeos solo se consultan en el **ordenador del despacho**: pulsa el monitor de la mesa del candidato o el botón «Ordenador».
- **El ordenador** tiene pantalla verde con barrido y siete aplicaciones: Resumen, Indicadores, Facciones, Sondeo, Esta semana, Parte semanal y Avisos. Cada cifra indica cuánto ha subido o bajado desde el lunes. Un aviso rojo en el monitor y en el botón te dice cuándo hay datos nuevos.
- **Parte semanal impreso.** Al cerrar la semana, la impresora del gabinete saca, línea a línea en papel continuo, lo que ha cambiado y por qué: primero lo que hiciste tú (cada decisión, conversación o asunto que dejaste sin atender), después lo que pasó sin ti (facciones, ingresos y gastos, desgaste, imprevistos) y al final el balance de la semana. Termina con el sello «ARCHIVADO» y da paso al periódico.
- En la sede, la televisión, la tesorería, el mapa y el hemiciclo ya no muestran números. Las decisiones solo te dicen qué has hecho; los efectos llegan en el parte.
- Las reglas del juego no cambian (mismos resultados en las 200 partidas simuladas). El guardado incluye el parte.
- Nuevos scripts: `scripts/crt_fx.gd` (efecto de pantalla) y `scripts/feed_strip.gd` (papel continuo). Fuente DejaVu Sans Mono incluida en `game/fonts/` (licencia libre en `LICENSE_DejaVu.txt`).

## Novedades de la v0.7 (escenas con personajes que piensan)

- **Cada asunto ocurre en su sitio.** Al abrir un acontecimiento, una emergencia o una reunión, la cámara entra en la sala de la sede y viajas con una transición animada al lugar: sala de prensa, plató de televisión, sede sindical, despacho de la patronal, pasillos del Parlamento, los bajos fondos o el centro de crisis de Protección Civil.
- **Personajes grandes que se mueven.** El presidente entra caminando, el interlocutor gesticula, la cámara se acerca a quien habla y los bocadillos se escriben letra a letra.
- **Respuesta siempre escrita y libre.** No hay botones de opciones: escribes lo que quieras y el personaje te contesta.
- **Un agente de IA interpreta a cada personaje** (sindicalista, empresaria, periodista, portavoz parlamentaria, capo, jefa de Protección Civil). Se alegra, se enfada, se irrita, desconfía o se sorprende según lo que le digas, y la escena lo muestra: vapor y temblor si se enfada, confeti si se alegra, nube de lluvia si se entristece, la bolsa sube o baja en el despacho de la patronal…
- **La IA decide la reacción y las reglas del juego deciden las consecuencias.** Cuando de lo que dices sale un acuerdo, se aplica la decisión equivalente con sus efectos de siempre. Los insultos o las palabras amables cambian la confianza de la facción (con un tope por semana).
- **Cómo funciona la IA:** en la versión de navegador va integrada. En Godot de escritorio usa la API de Anthropic si pones tu clave en la variable `ANTHROPIC_API_KEY` o en `user://ia.json` (`{"api_key": "..."}`). Sin clave, entra un modo sin conexión que entiende palabras clave y responde con emociones, así que el juego siempre se puede jugar.
- Nuevos scripts: `scripts/encounters.gd` (lugares, personajes, prompt y modo sin conexión), `scripts/location_view.gd` (escenarios animados) y `scripts/ai_adapter.gd` reescrito.

## Novedades de la v0.6 (nuevo aspecto en Godot)

- **Sede del partido en corte:** la pantalla principal es un edificio de tres plantas con seis salas (Despacho, Gabinete de prensa, Sala de negociación, Tesorería, Sala de estrategia y Enlace parlamentario). El personal trabaja, camina y muestra bocadillos según lo que pasa. Cada sala se puede pulsar para ir a esa parte del juego.
- **La sede refleja la partida:** líderes de facción hostiles de pie y enfadados, monedas y gráfico en la Tesorería, alarma en la Sala de estrategia si hay emergencia, mapa con el apoyo por región, manifestantes en la calle si la estabilidad cae, noche cada tres semanas.
- **Mesa de peticiones** a la derecha con tarjetas tipo titular (emergencia, acontecimiento, promesas, avisos), sondeo y últimos titulares. Cada tarjeta abre el expediente con sus opciones.
- **Marcador con iconos** arriba, botón grande de **Siguiente semana** y **barra de iconos** abajo (Sede, Mapa, Reuniones, Medios, Parlamento, Informes, Nueva, Guardar, Cargar).
- **Hemiciclo** más grande con cuatro partidos por colores y sus líderes delante.
- Nueva pantalla **Informes** con intención de voto, facciones, indicadores e historial.
- Estilo ilustrado plano elegido por el usuario. Personajes y salas dibujados por código (`scripts/people.gd`, `scripts/building_view.gd`, `scripts/icon_view.gd`).
- La demo de navegador se queda con el aspecto de la v0.4; las reglas son las mismas.

## Novedades de la v0.5 (proyecto Godot al día)

- El proyecto `game/` abre y se juega en **Godot 4.8**: abre `game/project.godot` y pulsa F5.
- Trae todo lo de la v0.4: mecánicas del documento, mapa, reuniones, medios, parlamento, periódico entre semanas, retratos con expresiones, escenas animadas y partículas.
- Prueba automática: `godot --headless --path game -s res://tests/sim_test.gd` (200 partidas).
- Detalles en `game/README_GODOT.md`.

## Novedades de la v0.4 (mecánicas del documento de diseño)

- Desglose del motivo de cada cambio tras cada acción y cada semana.
- La influencia de las facciones cuenta, y las facciones actúan solas (huelgas, campañas, fuga de capitales, bloqueos, chantajes… o apoyos).
- Rivalidades: sindicatos frente a empresarios y medios frente a redes criminales.
- Memoria de cada líder y promesas con plazo que se pueden cumplir o incumplir.
- Eventos ponderados por el estado del país y semilla reproducible incluso tras guardar y cargar.

## Novedades de la v0.3 (visual)

- Estilo ilustrado de cómic: retratos animados con expresiones, escenas animadas para cada acontecimiento y desastre, fondos de despacho, reuniones, prensa y parlamento, y mapa tipo cartel.
- Transiciones: pantalla de título, portada de periódico al empezar cada semana, entrada animada de pantallas y noche electoral con hemiciclo animado.
- Efectos: números flotantes, monedas, temblor de pantalla y parpadeo en los apagones.

## Novedades de la v0.2

- **Recursos:** Popularidad (intención de voto), Tesoro en M€ con ingresos y gastos semanales, y Capital político para pedir favores.
- **Regiones con personalidad:** Norte industrial, Centro urbano y Sur volcánico. Cada una tiene su peso electoral, sus facciones afines y sus riesgos, y reacciona distinto a la misma decisión.
- **Objetivo:** elecciones en la semana 12 (100 escaños). Puedes perder antes por quiebra, escándalo de corrupción, revuelta o moción de censura.
- **Imprevistos aleatorios:** 14 sucesos con gravedad aleatoria, incluida una cadena del volcán Tizón (aviso, evacuación y erupción).
- El `.docx` sigue en la v0.1; la referencia vigente son los `.md`.

## Abrir el proyecto Godot

1. Instalar **Godot 4.8 estable** desde https://godotengine.org/download/windows/.
2. Abrir Godot y pulsar **Importar**.
3. Seleccionar `game/project.godot`.
4. Ejecutar con F6/F5 o el botón de reproducir.

El proyecto Godot contiene el esqueleto funcional de la interfaz y la lógica principal del prototipo. En este entorno de preparación no estaba instalado Godot, por lo que el proyecto no se ha podido ejecutar dentro del editor; la demo de navegador sí se ha preparado como alternativa inmediata para probar el diseño.

## Enfoque técnico

- El motor de reglas y las estadísticas son deterministas y pertenecen al juego.
- La aleatoriedad se controla con una semilla para reproducir partidas y depurar errores.
- La IA procedural funciona offline y nunca necesita un servicio externo.
- La IA generativa es opcional: solo propone texto y nunca modifica directamente dinero, popularidad, relaciones o resultados.
- El primer objetivo es un vertical slice de 12 semanas con elecciones, no un juego completo.

## Primera meta de desarrollo

Completar y validar una partida de 12 semanas en la que el jugador pueda:

1. Leer un acontecimiento semanal.
2. Elegir cómo responder.
3. Negociar con las facciones disponibles.
4. Usar el mapa para consultar regiones.
5. Consultar el parlamento y los medios.
6. Terminar la semana y observar las consecuencias.
7. Guardar y recuperar la partida.

## Licencia y uso

El contenido original de este paquete se entrega para que el equipo pueda estudiarlo, modificarlo y ampliarlo. Antes de publicar el juego, el equipo deberá revisar las licencias de cualquier tipografía, ilustración, sonido, plugin, modelo o servicio externo que incorpore.
