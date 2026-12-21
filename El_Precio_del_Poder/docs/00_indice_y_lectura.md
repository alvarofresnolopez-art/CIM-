# Índice de lectura y reparto de trabajo

## Orden recomendado

1. `Documento_de_diseno_y_especificacion.docx`: visión completa y decisiones acordadas.
2. `01_diseno_del_juego.md`: experiencia, facciones, pantallas y dirección artística.
3. `02_especificacion_tecnica.md`: motor, arquitectura, estado, reglas y guardado.
4. `03_diseno_de_IA.md`: IA procedural, generación, memoria, integración remota y límites.
5. `04_roadmap_y_pruebas.md`: alcance, prioridades y pruebas de aceptación.
6. `05_diagramas.mmd`: diagramas editables.

## Qué debería leer cada perfil

- **Programación:** README raíz, documento principal, especificación técnica, diseño de IA y roadmap.
- **Diseño de juego:** documento principal, diseño del juego, facciones y roadmap.
- **Arte/UI:** documento principal, apartados de pantallas y dirección artística, mapa y assets.
- **Producción:** alcance MVP, fases, riesgos y criterios de aceptación.

## Decisiones que no deben cambiarse sin hablarlo con el equipo

- La partida debe poder jugarse sin conexión.
- El motor de reglas es la única autoridad sobre los resultados.
- La IA generativa es opcional y nunca modifica directamente estadísticas.
- El primer hito es un vertical slice de 12 semanas que termina en unas elecciones, no el juego completo.

> **Nota v0.5:** los `.md`, la demo de navegador y el proyecto Godot están al día. Solo el `.docx` sigue en la v0.1; la referencia vigente son los `.md`.
- Las cinco facciones iniciales son medios, sindicatos, empresarios, partidos y redes criminales ficticias.
