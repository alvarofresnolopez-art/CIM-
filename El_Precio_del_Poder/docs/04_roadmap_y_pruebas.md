# 04. Roadmap, tareas y pruebas

## 1. Objetivo del MVP

Entregar un prototipo de 12 semanas con elecciones finales que se pueda jugar en ordenador, entender en una sesión corta y usar para validar el bucle principal. La prioridad es terminar un ciclo completo antes de añadir más contenido.

## 2. Alcance del primer vertical slice

- 1 país ficticio.
- 3 regiones seleccionables.
- 5 facciones principales.
- 5 personajes principales y posibilidad de ampliar a 15–20.
- 12–20 acontecimientos iniciales (la demo de navegador contiene una selección reducida).
- 3 puntos de acción por semana.
- 12 semanas de juego y elecciones finales.
- Recursos: popularidad, tesoro y capital político.
- 10 acontecimientos políticos y 14 imprevistos aleatorios (desastres naturales, crisis y oportunidades).
- 4 condiciones de derrota anticipada.
- Indicadores nacionales y confianza de facciones.
- Selección regional, reuniones, prensa y parlamento simplificados.
- Guardado/carga local.
- Respuestas procedurales offline.
- Conector generativo opcional con fallback.

## 3. Tareas por prioridad

### P0 — Bloqueantes

- [ ] Importar y ejecutar el proyecto en Godot 4.8.
- [ ] Completar el ciclo semanal y el límite de acciones.
- [ ] Validar que los efectos siempre están dentro de rangos permitidos.
- [ ] Completar las cinco facciones y sus tres acciones básicas.
- [ ] Generar al menos un acontecimiento por semana.
- [ ] Mostrar un balance final al terminar semana 4.
- [ ] Guardar y cargar una partida sin perder semilla ni estado.

### P1 — Experiencia de juego

- [ ] Añadir selección y detalle de regiones.
- [ ] Crear vistas diferenciadas para despacho, mapa, reuniones, prensa y parlamento.
- [ ] Añadir historial de decisiones.
- [ ] Mostrar la causa de cada cambio estadístico.
- [ ] Añadir navegación por teclado y escalado de interfaz.

### P2 — IA generativa

- [ ] Configurar endpoint de manera local y opcional.
- [ ] Añadir timeout y fallback.
- [ ] Validar el esquema de respuesta.
- [ ] Incorporar resúmenes de memoria de personaje.
- [ ] Mostrar un aviso de privacidad para la conexión remota.

### P3 — Contenido y arte

- [ ] Ilustrar mapa y regiones.
- [ ] Crear retratos de líderes y secundarios.
- [ ] Crear fondos de escenarios.
- [ ] Añadir animaciones y sonidos.
- [ ] Ampliar a ocho o más facciones.

## 4. Pruebas de aceptación

| ID | Prueba | Resultado esperado |
|---|---|---|
| T01 | Iniciar partida nueva | Se crea país, semilla, métricas y cinco facciones |
| T02 | Repetir la misma semilla | Se reproduce la misma configuración inicial |
| T03 | Resolver un evento | Consume 1 acción y aplica solo efectos permitidos |
| T04 | Intentar actuar sin acciones | La acción se bloquea y se explica el motivo |
| T05 | Negociar con una facción | Cambian confianza y métricas según la acción |
| T06 | Terminar semana | Semana avanza, se restablecen 2 acciones y aparece evento nuevo |
| T07 | Terminar semana 4 | Se muestra el balance final y no se avanza a semana 5 |
| T08 | Guardar y cargar | Se recuperan semana, semilla, métricas, relaciones e historial |
| T09 | Desactivar Internet | El juego sigue siendo completamente jugable |
| T10 | API generativa falla | Se muestra una respuesta procedural; no se bloquea el juego |
| T11 | API devuelve JSON inválido | Se rechaza el resultado y se usa fallback |
| T12 | Respuesta intenta cambiar estadísticas | Se ignora; solo el simulador modifica el estado |
| T13 | Tesoro llega a −150 M€ | Derrota por quiebra con pantalla explicativa |
| T14 | Cerrar la semana 12 | Se celebran elecciones y se muestran escaños por región |
| T15 | Ignorar una emergencia | La región afectada pierde apoyo al cerrar la semana |
| T16 | Aviso del volcán y luego erupción | Evacuar reduce los daños a la mitad; no evacuar añade víctimas |
| T17 | Contentar a los sindicatos | El apoyo sube en el Norte y baja ligeramente en el Centro |
| T18 | Proponer calendario gradual y no cerrar acuerdo en 3 semanas | Promesa incumplida: −12 de confianza sindical, aparece en el periódico y en la memoria |
| T19 | Sindicatos con confianza < 35 | Posible huelga general al cerrar la semana |
| T20 | Guardar en semana 3, cargar y repetir decisiones | El resultado es idéntico al de no haber guardado |

## 5. Métricas de éxito de la primera prueba

- Un usuario nuevo entiende el objetivo sin explicación externa.
- Puede llegar a las elecciones sin bloqueos y entiende por qué gana o pierde.
- Cada acción tiene una consecuencia visible.
- Una semilla distinta modifica el escenario.
- El guardado/carga no altera la partida.
- La ausencia de IA generativa no reduce la jugabilidad.

## 6. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Alcance demasiado grande | Limitar el MVP a cinco facciones, tres regiones y 12 semanas |
| IA incoherente | El motor controla datos y efectos; la IA solo redacta |
| Costes de API | IA generativa apagada por defecto y límites de uso |
| Partidas imposibles | Reglas de plausibilidad y pruebas de balance |
| Repetición de eventos | Semillas, pesos contextuales y memoria de eventos recientes |
| Pérdida de partidas | Guardado versionado y pruebas de migración |
| Estilo visual caro | Empezar con ilustraciones 2D estáticas y UI vectorial |

## 7. Siguiente sprint recomendado

1. Importar el proyecto Godot y comprobar la escena principal.
2. Replicar en Godot la secuencia jugable de la demo de navegador.
3. Separar datos de facciones y acontecimientos en JSON.
4. Añadir guardado y carga.
5. Probar con dos personas que no hayan participado en el diseño.
6. Ajustar el ritmo de tres acciones por semana, la probabilidad de imprevistos (40 %) y el desgaste semanal según las pruebas.
7. Portar a Godot los cambios de la v0.2 (recursos, regiones, elecciones e imprevistos) leyendo `data/events.json` y `data/regions.json`.
