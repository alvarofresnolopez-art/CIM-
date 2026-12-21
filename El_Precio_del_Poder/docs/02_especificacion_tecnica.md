# 02. Especificación técnica

## 1. Plataforma y herramientas

- **Motor:** Godot 4.8 estable.
- **Lenguaje principal:** GDScript tipado cuando aporte claridad.
- **Resolución de diseño:** 1600 × 900, con contenedores adaptables.
- **Plataforma inicial:** Windows x86_64.
- **Persistencia:** JSON local en `user://saves/`.
- **Demo alternativa:** HTML/CSS/JavaScript offline.

Godot 4.8 figura como versión estable oficial desde el 10 de diciembre de 2026. Descarga oficial: https://godotengine.org/download/windows/.

## 2. Principios de arquitectura

1. Separar estado del juego, presentación, generación de eventos e integración de IA.
2. No permitir que la UI aplique cambios de estadísticas directamente; debe llamar a métodos del estado/simulador.
3. Mantener el núcleo de simulación reproducible con una semilla.
4. No requerir Internet para iniciar, jugar, guardar o cargar.
5. Validar todos los resultados externos antes de mostrarlos o aplicarlos.
6. Guardar la versión del esquema para facilitar migraciones.

## 3. Diagrama de alto nivel

```mermaid
flowchart TD
  UI[Interfaz 2D Godot] --> CTRL[GameController]
  CTRL --> SIM[Simulation / GameState]
  SIM --> FAC[FactionSystem]
  SIM --> EVT[EventGenerator]
  SIM --> ECO[CountryMetrics]
  SIM --> SAV[SaveManager]
  CTRL --> AI[AIAdapter opcional]
  AI --> LLM[Proveedor compatible de lenguaje]
  LLM --> AI
  AI --> CTRL
  CTRL --> UI
```

La capa generativa solo propone texto. La simulación valida cada acción y calcula todos los cambios numéricos.

## 4. Estructura del proyecto Godot

```text
game/
├── project.godot
├── scenes/
│   └── main.tscn
├── scripts/
│   ├── main.gd                 # UI y coordinación de pantallas
│   ├── game_state.gd           # Estado, turnos, facciones y reglas del MVP
│   └── ai_adapter.gd           # Conector generativo opcional
├── data/
│   ├── events.json             # Catálogo editable de eventos (siguiente iteración)
│   ├── factions.json           # Catálogo editable de facciones (siguiente iteración)
│   └── characters.json        # Personajes (siguiente iteración)
└── README_GODOT.md
```

La demo está condensada deliberadamente; en producción se recomienda dividir `GameState` en `FactionSystem`, `EventGenerator`, `EconomySystem`, `TurnManager` y `SaveManager` cuando aumente el contenido.

## 5. Modelo de datos

### Estado de la partida

```json
{
  "schema_version": 1,
  "seed": 824173,
  "week": 2,
  "actions_left": 1,
  "metrics": {
    "support": 54,
    "economy": 51,
    "stability": 62,
    "corruption": 28,
    "employment": 58,
    "security": 60,
    "debt": 48
  },
  "factions": {
    "media": { "trust": 45, "influence": 78 },
    "unions": { "trust": 58, "influence": 72 }
  }
}
```

### Facción

Campos mínimos:

- `id`: identificador técnico estable.
- `name`: nombre visible.
- `goal`: objetivo público o narrativo.
- `trust`: confianza en el gobierno (0–100).
- `influence`: capacidad de afectar al mundo (0–100).
- `leader`: ID del portavoz principal.
- `tags`: temas que activan eventos y diálogos.
- `memory`: recuerdos recientes estructurados, no transcripciones ilimitadas.

### Personaje

- `id`, `name`, `role`, `faction_id`.
- `personality`: rasgos como pragmático, ambicioso, desconfiado.
- `motivation`: objetivos actuales.
- `trust_in_player`: relación individual.
- `memory_summary`: resumen breve de compromisos, conflictos y promesas.

## 6. Economía de acciones

- El jugador empieza cada semana con 3 puntos de acción (v0.2). Las respuestas a emergencias no consumen acciones.
- Resolver el evento semanal consume 1 punto.
- Una negociación, rueda de prensa o acción parlamentaria consume 1 punto.
- Los botones deben deshabilitarse cuando no queden acciones.
- Terminar semana es siempre posible; el evento no resuelto puede aplicar una consecuencia por defecto.
- La partida MVP finaliza después de la semana 4.

## 7. Reglas de resolución

Todos los cambios se expresan como deltas validados:

```gdscript
func apply_effects(effects: Dictionary) -> void:
    for key in effects.keys():
        if metrics.has(key):
            metrics[key] = clampf(float(metrics[key]) + float(effects[key]), 0.0, 100.0)
```

La función real también debe registrar el motivo del cambio y la facción responsable para que el jugador pueda entender el resultado.

## 8. Aleatoriedad reproducible

- Cada nueva partida recibe una semilla entera.
- Todos los sorteos usan una instancia `RandomNumberGenerator` asociada a esa semilla.
- Evitar llamar a `randi()` global o `randomize()` dentro de eventos individuales.
- Guardar la semilla y el contador/estado de RNG si se necesita reproducción exacta tras cargar una partida.
- El generador pondera eventos por contexto: por ejemplo, desempleo alto aumenta la probabilidad de tensión laboral.

## 9. Guardado y carga

El archivo de guardado incluye:

- `schema_version`;
- semilla y estado del RNG;
- semana y acciones restantes;
- métricas;
- facciones y relaciones;
- región seleccionada;
- evento activo y si se ha resuelto;
- historial reciente.

Validar que el JSON se pueda parsear, comprobar la versión y aplicar valores por defecto si falta un campo opcional. No cargar scripts ni rutas de archivo desde el guardado.

## 10. Diseño de interfaz

- Barra superior: nombre del país, semana, acciones disponibles y menú de guardado.
- Franja de indicadores: apoyo, economía, estabilidad, corrupción.
- Navegación: Despacho / Mapa / Reuniones / Medios / Parlamento.
- Panel principal: contenido contextual de la pantalla.
- Panel lateral: actividad reciente y estado de las facciones.
- Los indicadores deben mostrar número, etiqueta y tendencia; no depender solo de color.
- Toda acción importante muestra una explicación breve de sus efectos.

## 11. Integración generativa

Configuración sugerida:

- Endpoint compatible con API de chat, configurable por el desarrollador.
- Modelo configurable.
- Clave leída de variable de entorno `POLITICA_AI_API_KEY`.
- Endpoint configurable en `Project Settings` o archivo local ignorado por Git.
- Timeout y fallback local.
- No guardar claves en el repositorio ni en partidas.

La respuesta externa ideal usa un contrato JSON pequeño:

```json
{
  "text": "Presidente, el sindicato necesita una señal concreta antes del viernes.",
  "mood": "cautious",
  "topic": "wages"
}
```

En el MVP, `mood` y `topic` solo afectan a presentación o selección de respuestas. **No son una orden para modificar estadísticas.** Los efectos provienen de acciones enumeradas y validadas por el juego.

## 12. Requisitos no funcionales

- Sin conexión: el juego debe seguir siendo completamente jugable.
- Robustez: una respuesta errónea del modelo debe activar fallback procedural.
- Rendimiento: la simulación de 12 semanas debe responder sin pausas perceptibles.
- Accesibilidad: textos legibles, navegación por teclado y señales además del color.
- Localización: centralizar textos y no incrustar las frases en lógica a largo plazo.
- Mantenibilidad: usar IDs estables para eventos, facciones, decisiones y personajes.
