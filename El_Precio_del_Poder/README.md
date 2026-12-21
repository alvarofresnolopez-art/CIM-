# El Precio del Poder

Juego 2D de política en pixel art. Eres un político que tiene que mantenerse en el poder hasta las elecciones: gestionas facciones, negocias en reuniones, firmas leyes y decretos, respondes a imprevistos y recorres un mapa de regiones que se comportan de forma distinta. Los recursos principales son el **dinero** (tesoro) y la **popularidad**, junto con el capital político.

**Versión:** 2.7 (21 de diciembre de 2026) · **Motor:** Godot 4.8 · **Idioma:** español

![¿Quién eres?](capturas/01_quien_eres.png)

## Cómo jugar

### El juego completo (Godot)

1. Descarga el repositorio: botón verde **Code → Download ZIP** y descomprímelo. El juego está en la carpeta `El_Precio_del_Poder`.
2. Instala **Godot 4.8 estable** desde https://godotengine.org/download/.
3. En el gestor de proyectos de Godot pulsa **Importar** y elige `El_Precio_del_Poder/game/project.godot`.
4. La primera vez Godot importa las imágenes (tarda unos segundos).
5. Pulsa **F5** (o el botón ▶) para jugar.

### Demo antigua en el navegador

La carpeta `demo_browser` tiene una demo simplificada de las primeras versiones (estilo cómic, sin pixel art ni las mecánicas nuevas). Para abrirla, haz doble clic en `Abrir_demo_en_Windows.bat` en Windows o abre `index.html` con el navegador. No necesita Internet.

### Personajes con IA (opcional)

En la versión de Godot, las personas con las que te reúnes pueden hablar con IA local usando **Ollama**, sin Internet ni claves:

1. Instala Ollama desde https://ollama.com/download.
2. Abre el juego y, en el panel **«IA de los personajes»**, pulsa **Descargar** junto a `gemma3:1b` (el modelo recomendado, unos 815 MB).

Sin Ollama el juego funciona igual, con diálogos generados por reglas. La IA solo decide qué dice cada personaje; las reglas del juego deciden qué pasa.

## Qué hay en el juego

- **Tu propio político (nuevo en la v2.7):** al empezar eliges nombre, de dónde vienes (sindicato, empresa, juzgado, redacción o ayuntamiento) y un secreto. Tu fama (Palabra, Mano, Limpieza y Cercanía) se forma con lo que haces.
- **Facciones** con confianza, preferencias, hilos, secretos y alas radicales.
- **Reuniones** en las que negocias: aceptar, rechazar, pedir rebaja, prometer, amenazar o tirar de una vieja amistad.
- **Despacho:** leyes, decretos y bandeja de firmas (con trampas que hay que detectar).
- **Mapa** de regiones con sus propias preocupaciones, visitas, inversiones y mítines.
- **Partidos de la oposición** con líder, ideología y pactos de gobierno.
- **Imprevistos** (apagones, terremotos, erupciones, incendios, crisis…) con escenas a color.
- **Periódico y parte semanal** con tu nota de la semana (A–E).
- **Elecciones** al final de la partida.

## Capturas

| | |
|---|---|
| ![Mi ficha](capturas/02_mi_ficha.png) | ![Sede](capturas/03_sede_con_compromiso.png) |
| ![Reunión con un amigo](capturas/04_reunion_amigo.png) | ![Reunión con promesa](capturas/05_reunion_promesa.png) |
| ![Parte con tu fama](capturas/07_parte_fama.png) | ![Periódico con tu perfil](capturas/08_periodico_perfil.png) |

Hay más en la carpeta [`capturas/`](capturas/).

## Estructura de la carpeta

```
El_Precio_del_Poder/
├── demo_browser/   Demo antigua y simplificada para el navegador
├── game/           Proyecto de Godot 4.8 (escenas, scripts, datos, arte, sonido, pruebas)
│   ├── scripts/    game_state.gd (reglas), main.gd (interfaz), ai_adapter.gd (IA)
│   ├── data/       Facciones, regiones, personajes y eventos en JSON
│   └── tests/      Pruebas y scripts de capturas
├── docs/           Documentos de diseño y especificación técnica
├── assets/         Diagramas y código de apoyo para el arte
└── capturas/       Imágenes de la v2.7
```

## Documentación

- [`docs/00_indice_y_lectura.md`](docs/00_indice_y_lectura.md): por dónde empezar a leer.
- [`docs/01_diseno_del_juego.md`](docs/01_diseno_del_juego.md): visión, bucle de juego, facciones, pantallas y todas las mecánicas.
- [`docs/07_diseno_tu_politico_v2.7.md`](docs/07_diseno_tu_politico_v2.7.md): diseño de tu propio político (v2.7).
- [`docs/02_especificacion_tecnica.md`](docs/02_especificacion_tecnica.md): arquitectura y datos.
- [`docs/03_diseno_de_IA.md`](docs/03_diseno_de_IA.md): cómo funciona la IA de los personajes.
- [`docs/04_roadmap_y_pruebas.md`](docs/04_roadmap_y_pruebas.md): alcance, tareas y pruebas.
- [`docs/00_LEEME_paquete_v2.7.md`](docs/00_LEEME_paquete_v2.7.md): contenido del paquete y novedades de cada versión.
- [`game/README_GODOT.md`](game/README_GODOT.md): detalles del proyecto de Godot.
