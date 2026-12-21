# 03. Diseño de IA híbrida

## 1. Objetivo

La IA debe aportar variedad narrativa, memoria y conversaciones que parezcan naturales, sin quitar al equipo el control de las reglas. Por eso se divide en dos capas:

- **IA procedural local:** crea variaciones y resuelve comportamientos mediante reglas, pesos y datos. Siempre está disponible y no requiere Internet.
- **IA generativa opcional:** redacta frases, discursos, noticias y respuestas. Puede estar desactivada, fallar o no estar configurada sin bloquear el juego.

## 2. Qué controla cada capa

| Sistema | Procedural | Generativa |
|---|---:|---:|
| Semilla, reglas y turnos | Sí | No |
| Estadísticas del país | Sí | No |
| Cambios de confianza e influencia | Sí | No |
| Selección de eventos | Sí | Puede redactar el texto, no elegir efectos |
| Objetivos de facción | Sí | Puede expresarlos con estilo |
| Personalidad y memoria estructurada | Sí | Puede usarlas como contexto |
| Diálogo libre | Fallback | Sí, opcional |
| Noticias y titulares | Plantillas | Redacción opcional |
| Resultado de una decisión | Simulador | Nunca |

## 3. Arquitectura lógica

```mermaid
flowchart TD
  A[Acción del jugador] --> B[Validador de reglas]
  B --> C[Simulador: puntos de acción y efectos]
  C --> D[Actualiza estado y relaciones]
  D --> E[Contexto narrativo limitado]
  E --> F{¿IA generativa configurada?}
  F -->|No| G[Respuesta procedural]
  F -->|Sí| H[Proveedor de lenguaje]
  H --> I[Validador de salida]
  I -->|Válida| J[Texto generado]
  I -->|Inválida o error| G
  G --> K[Mostrar al jugador]
  J --> K
```

## 4. Personalidad de personajes

Cada NPC combina rasgos y objetivos. Ejemplo:

```json
{
  "id": "npc_media_01",
  "name": "Marcos Vidal",
  "faction_id": "media",
  "role": "director de periódico",
  "personality": ["ambicioso", "desconfiado", "elocuente"],
  "motivation": "obtener información verificable y aumentar la influencia del medio",
  "trust_in_player": 35,
  "memory_summary": [
    "El presidente prometió publicar los datos del contrato.",
    "La promesa sigue pendiente."
  ]
}
```

La memoria no necesita almacenar conversaciones completas. Debe conservar hechos jugables: promesas, acuerdos, incumplimientos, favores y conflictos. Limitarla a un número pequeño de recuerdos recientes y resúmenes para controlar coste y contexto.

## 5. Generación procedural

Para crear partidas distintas, randomizar:

- nombre y perfil del país;
- distribución inicial de indicadores dentro de rangos definidos;
- influencia y confianza inicial de cada facción;
- líderes, rasgos y motivaciones;
- composición parlamentaria;
- orden y peso de acontecimientos;
- problemas regionales y alianzas iniciales.

Las variaciones deben estar acotadas por reglas de plausibilidad. Por ejemplo, una economía fuerte puede comenzar con desempleo bajo, pero no debería generar un colapso simultáneo sin un evento que lo justifique.

## 6. Selección de acontecimientos

El evento se escoge usando:

1. Condiciones de elegibilidad.
2. Peso base.
3. Modificadores del estado nacional.
4. Facciones implicadas.
5. Etiquetas recientes para evitar repetición.
6. Semilla de partida.

Ejemplo conceptual:

```text
peso_final = peso_base
si desempleo > 65: peso_final += bono_huelga
si confianza_sindicatos < 35: peso_final += bono_conflicto
si evento_igual_aparecio_hace_2_semanas: peso_final *= 0.25
```

## 7. Contrato de salida generativa

El modelo devuelve contenido narrativo, no un parche del estado.

Esquema esperado:

```json
{
  "text": "La mesa sindical acepta volver a reunirse, pero exige una fecha por escrito.",
  "mood": "cautious",
  "topic": "collective_bargaining"
}
```

Validaciones:

- `text` obligatorio, máximo recomendado 600 caracteres.
- `mood` debe pertenecer a una lista permitida.
- `topic` debe pertenecer a una lista permitida o se sustituye por `general`.
- Rechazar cualquier campo que intente modificar dinero, estadísticas, relaciones, eventos o acciones.
- Tratar el resultado como texto no confiable: no ejecutar código, enlaces, comandos ni instrucciones.

## 8. Prompting

El prompt de sistema debe indicar que el modelo:

- interpreta un personaje ficticio;
- mantiene el tono, objetivo y memoria proporcionados;
- responde dentro del universo del juego;
- no inventa cambios de estadísticas ni resultados;
- no toma decisiones por el jugador;
- produce solo el JSON solicitado;
- evita detallar procedimientos delictivos reales o instrucciones dañinas.

El contexto enviado debe limitarse a: facción, personaje, objetivo, rasgos, resumen de memoria, estado público relevante y mensaje del jugador. No enviar información personal del usuario ni datos ajenos al juego.

## 8 bis. Motor local con Ollama (v2.5)

En escritorio, el motor principal es Ollama, que ejecuta el modelo en el propio ordenador del jugador (sin Internet, sin claves y sin coste por mensaje).

- **Descubrimiento:** al arrancar, `ai_adapter.gd` pide `GET /api/tags` a `http://127.0.0.1:11434` (configurable). Si responde, lista los modelos de conversación instalados (descarta los de *embeddings*); si el modelo guardado no está, elige `gemma3:4b` o el primero disponible. `POST /api/show` indica si el modelo «piensa» (capacidad `thinking`): entonces se envía `think: false` para que conteste rápido. Un `POST /api/chat` con `messages: []` precarga el modelo (`keep_alive: 30m`).
- **Conversación:** `POST /api/chat` con `stream: true`, un mensaje de sistema (actor que no sale del papel, responde solo JSON) y el mismo prompt del personaje que en el resto de motores (§8). `format` lleva un **esquema JSON** con los campos en orden (emoción, intensidad, respuesta, intención, oferta, contraoferta, opción, argumentos, confianza) y `enum` para emociones, intenciones y argumentos; así un modelo de 3–4 B nunca devuelve un formato inválido y la frase llega pronto para mostrarla mientras se escribe. Opciones: `temperature 0.8`, `num_predict 400`, `num_ctx 6144`. La respuesta llega en líneas JSON (NDJSON) y se lee con `HTTPClient` sin bloquear el juego; tiempo máximo 180 s (la primera carga del modelo puede tardar).
- **Avisos:** estados `checking`, `ready`, `no_server`, `no_models`, `error`. Si no está listo, la portada, un aviso emergente y el rótulo de la reunión lo dicen, y se usa el modo sin conexión (§9). Un fallo a mitad de partida (Ollama cerrado, modelo borrado) hace volver a comprobar.
- **Navegador:** la página publicada tiene una política de seguridad que solo permite conectarse a su propio servidor, así que no puede llamar a Ollama local (ni siquiera con `OLLAMA_ORIGINS`). Allí se mantiene la IA de Claude por la capacidad `sample` de la página.
- **Privacidad:** con Ollama, lo que escribe el jugador no sale de su ordenador.

### Velocidad (v2.6)

- Conversación por mensajes (`encounters.gd`, `chat_messages`): sistema = `CHAT_RULES` (fijas) + `chat_sheet` (ficha fija durante la reunión); después turnos usuario/asistente; lo variable (`chat_note`: precio, confianza, turnos) solo en el último mensaje. Ollama reutiliza el prefijo común de su caché y en cada turno solo procesa lo nuevo. `tests/ollama_test.gd` comprueba que lo enviado antes se repite idéntico.
- `OLLAMA_OPTIONS` iguales en todas las llamadas (`num_ctx 4096`, `num_predict 200`, `temperature 0.8`): cambiar `num_ctx` obligaría a recargar el modelo. `keep_alive 60m`.
- Precarga al arrancar (reglas) y al abrir cada reunión (`preload_chat`, `num_predict 1`); si el jugador responde antes de que acabe, su petición espera para aprovecharla.
- Modelo por defecto `gemma3:1b`; descarga desde el juego con `POST /api/pull` (progreso en NDJSON). Aviso si una respuesta supera 12 s con un modelo grande.

## 9. Modo sin conexión y fallback

Si no hay endpoint, la petición falla o la salida no pasa la validación:

1. Construir una respuesta procedural a partir del objetivo, la confianza y los eventos recientes.
2. Mostrarla de inmediato.
3. Registrar que se ha usado fallback para depuración.
4. No detener ni bloquear el turno.

## 10. Coste, privacidad y seguridad

- La integración remota debe estar apagada por defecto.
- No incluir claves API en archivos versionados ni en el ZIP.
- El usuario/desarrollador configura el endpoint y la clave por su cuenta.
- Informar claramente en el menú de opciones cuando el texto se envía a un proveedor externo.
- Establecer límites de frecuencia, longitud y timeout.
- No permitir que el proveedor cambie el estado del juego.
- Evitar enviar el historial completo: utilizar resúmenes estructurados.
- No asumir que una respuesta del modelo es cierta dentro del mundo simulado; el motor la considera texto de ficción.
