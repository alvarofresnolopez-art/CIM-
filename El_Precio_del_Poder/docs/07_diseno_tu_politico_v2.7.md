# Diseño v2.7 · Tu político: pasado, fama y conversaciones que no acaban siempre igual

Fecha: 21-12-2026 · Sobre la v2.6 de *El Precio del Poder*

## 1. Para qué

Álvaro disfruta cuando **habla con las facciones y nota que sus palabras influyen**, y con **los problemas de cada semana**. Lo que lo estropea: **toda conversación acaba en un trato simple** y no hay un personaje propio con el que sentirse dentro del juego.

La causa está en el código: la IA puede decir lo que quiera, pero el resultado solo puede ser una de 9 intenciones fijas (aceptar, rechazar, rebaja, votos, material, deuda, alternativa, chantaje, aclarar; `encounters.gd`). Todas son variaciones de "pagar el precio". El jugador, además, no tiene identidad: es "el presidente" sin pasado ni fama.

**Meta:** que el jugador sea alguien concreto (un pasado que elige y una fama que se gana), que esa identidad abra formas nuevas de cerrar una conversación y que el mundo se lo recuerde.

## 2. Objetivos, no objetivos y lo que sería un fracaso

- **Objetivos:** elegir pasado y secreto al empezar; fama que nace de lo que haces y dices; 3 salidas nuevas de conversación que dependen de esa fama; problemas semanales propios de tu pasado; personajes, periódico y parte que hablan de *tu* personaje.
- **No objetivos:** historias propias de los líderes de las facciones (lo descartó el usuario); cambiar el modelo de IA; partidas más largas que 12 semanas.
- **Sería un fracaso aunque funcione:** que la fama sea un número que nadie nota; que las salidas nuevas sean otra forma de pagar lo mismo; que elegir el pasado sea un formulario largo; que la IA pueda saltarse las reglas.

## 3. Restricciones

- Godot 4.8, mismo proyecto. Pixel art y letra grande (mín. 17 px). Bajo consumo (v1.7).
- **La IA solo clasifica; las reglas deciden** (pilar 4). Las salidas nuevas son intenciones nuevas que el juego valida.
- Debe funcionar igual **sin conexión** (palabras clave), con **Ollama** (esquema JSON con enum de intenciones) y con **Claude** en la web.
- Reglas fijas del chat (`CHAT_RULES`) no cambian dentro de una reunión (caché de Ollama, v2.6). Lo nuevo va en la ficha del personaje, que también es fija por reunión.
- Partidas guardadas: subir `SCHEMA`; las partidas viejas se cargan con valores por defecto.
- Entrega: zip + enlace jugable actualizado (regla del usuario).

## 4. Formas de construirlo (elegida la A)

- **A. Ampliar el embudo con reglas (elegida).** La IA sigue clasificando, pero hay 3 intenciones nuevas (promesa, amenaza, vieja amistad) que el juego acepta o rechaza según tu fama y tu pasado. *Pro:* coherente, funciona sin conexión, equilibrable con la simulación. *Contra:* sigue siendo una lista cerrada (más larga y con sentido).
- **B. Dejar que la IA decida el resultado.** Más libertad aparente, pero la IA se saltaría precios y reglas, el modo sin conexión no podría imitarlo y el equilibrio se rompe. Descartada.
- **C. Solo fama como decorado** (frases y titulares, sin efecto en las reglas). Barata pero no arregla "siempre acaba igual". Descartada.

## 5. Lo que verá el jugador

### 5.1 ¿Quién eres? (al pulsar Nueva partida)

Una sola pantalla, antes del primer periódico:

```
┌──────────────── ¿QUIÉN ERES? ────────────────┐
│ Tu nombre: [ Álvaro Fresno           ]        │
│                                               │
│ DE DÓNDE VIENES                               │
│ [Del sindicato] [De la empresa] [Del juzgado] │
│ [De la redacción] [Del ayuntamiento]          │
│  → 2 líneas: qué te da y qué te cuesta        │
│                                               │
│ LO QUE NADIE SABE (tu secreto)                │
│ [Tesis copiada] [Empresa familiar] [Amigo del │
│  puerto]  → 1 línea: qué pasa si sale         │
│                                   [EMPEZAR]   │
└───────────────────────────────────────────────┘
```

Nombre opcional (por defecto "Presidente"). Preseleccionado al azar para poder pulsar EMPEZAR sin pensar. El tratamiento sigue siendo "presidente".

| Pasado | Te da | Te cuesta | Vieja amistad |
|---|---|---|---|
| Del sindicato | Sindicatos +12, Norte +3 | Empresarios −8 | Antonio Reyes |
| De la empresa | Empresarios +12, Tesoro +15 M€ | Sindicatos −8 | Clara Montes |
| Del juzgado | Corrupción −6, Medios +6, conoces el secreto de las Redes | Redes −10 | — |
| De la redacción | Medios +12, fama Cercano 60 | Partidos −6 | Marcos Vidal |
| Del ayuntamiento | Partidos +8, Sur +5, fama Cercano 58 | Tesoro −5 M€ | Elena Soler |

| Secreto | Si sale a la luz |
|---|---|
| Copiaste parte de tu tesis | Popularidad −3, Palabra −10 |
| La empresa de tu familia tiene contratos públicos | Corrupción +6, Limpieza −15, Medios −6 |
| Un amigo de la infancia trabaja para la red del puerto | Popularidad −4, Limpieza −10, Seguridad −2; las Redes pueden usarlo contra ti |

### 5.2 Tu fama (se forma sola)

Cuatro rasgos de 0 a 100, empiezan en 50 (el pasado ajusta alguno). Con 65 o más, o 35 o menos, se gana una etiqueta que ven todos:

| Rasgo | Alto (≥65) | Bajo (≤35) | Sube con | Baja con |
|---|---|---|---|---|
| Palabra | **De palabra** | **Mentiroso** | cumplir promesas (+8), cumplir compromisos de conversación (+6), pagar deudas a tiempo (+2), confesar tu secreto (+10) | incumplir promesas (−12), incumplir compromisos (−15), negar tu secreto y que salga (−15) |
| Mano | **Duro** | **Conciliador** | amenazar (+6), presionar al hablar (+3), argumentos de mano dura (+2), rechazar propuestas (+2), sanciones/investigar (+2) | hablar con tacto (−2), calendarios graduales, comisiones y acuerdos (−2), ceder apoyo en votos (−1) |
| Limpieza | **Limpio** | **Comprador** | publicar datos y transparencia (+3), investigar (+3), denegar sobornos de la bandeja (+1) | pagar en especie (−4), chantajear (−6), aceptar sobornos (−5), pacto clandestino (−12) |
| Cercanía | **Cercano** | **Distante** | visitar regiones (+4), mitin (+4), ruedas de prensa y comparecer (+2), gestos públicos (+2) | rechazar preguntas y no comentar (−4), semana sin reunirte con nadie (−3) |

Cada reunión cuenta como mucho una vez por rasgo y fuente (igual que el tope de tono actual), para que no se pueda farmear escribiendo lo mismo.

### 5.3 Salidas nuevas en las conversaciones

Además de las 9 actuales:

1. **Promesa** ("tiene mi palabra", "le prometo que…"). Cierras el trato **sin pagar hoy**: lo pagas (o concedes el favor) en 2 semanas. Solo lo aceptan si tu Palabra ≥ 55 o su confianza ≥ 65; con Palabra ≥ 70 además rebajan un 10 %. Aparece en la mesa una nota **COMPROMISO** con botón *Cumplir* (paga/concede ahora). Si llega el cierre de la semana límite sin cumplir: confianza −14, Palabra −15, portada. Si cumples: confianza +4, Palabra +6.
   *Diferencia con la deuda:* sin intereses ni subida de la deuda pública, pero solo funciona si tienes fama y te la juegas.
2. **Amenaza** ("o acepta o mando a los inspectores", "se arrepentirá"). Sin necesidad de secreto. Creíble si tu Mano ≥ 60 (≥ 70 con las Redes): ceden al 60 % del precio o a la versión menor del favor, pero confianza −8, radicales +5, Mano +6 y te lo guardan. Si no es creíble: se ríen, confianza −4, Mano +2, sin trato. Las Redes, si no te creen, responden (Seguridad −2).
3. **Vieja amistad** ("¿te acuerdas de…?", "nos conocemos desde hace años"). Solo con el líder de tu pasado, una vez por partida y con confianza ≥ 40: aceptan a mitad de precio o la versión menor del favor. A cambio, 2 semanas después te llega un problema: **tu viejo amigo te pide algo** (evento semanal propio).

La fama también toca lo que ya existe:
- **Mentiroso:** para el apoyo en votos piden 10 más de confianza; las promesas no sirven.
- **Comprador:** las Redes abren ofreciendo trato; Medios empieza cada reunión con −2 de confianza.
- **Limpio:** si chantajeas, pierdes el doble de Limpieza.
- **Distante:** los argumentos de "gestos" no convencen a nadie (no te creen). **Cercano:** Sindicatos y Protección Civil bajan su mínimo un 10 %.

### 5.4 Problemas semanales de tu pasado

Se añaden al bolso de acontecimientos de la semana con peso alto (desde la semana 2, una vez cada uno). Funcionan igual que los actuales (lugar, personaje, texto libre, opciones), y sus opciones pueden mover la fama.

- 2 por pasado (10 en total). Ej.: *Del sindicato* → "Tus antiguos compañeros del metal van a la huelga y esperan que te pongas de su lado"; *De la empresa* → "Tu antiguo socio pide un contrato público".
- 4 de "tu viejo amigo te pide algo" (tras usar la vieja amistad).
- 1 de tu secreto: **"Alguien pregunta por tu pasado"**, que sale cuando el riesgo de tu secreto llega a 60. Opciones: confesar (Palabra +10, golpe pequeño), negar (si luego sale, golpe completo y Palabra −15), comprar el silencio (−15 M€, Limpieza −10, riesgo −40).

**Riesgo del secreto:** 0–100, sube 4 por semana, +6 si los Medios desconfían (< 35), +10 cuando un rival lo investiga (evento). A 100 sale solo: golpe completo y portada. Se puede confesar en cualquier momento desde tu ficha (golpe reducido a la mitad, Palabra +10).

### 5.5 El mundo te recuerda

- **Personajes:** la ficha que reciben (IA) incluye tu nombre, tu pasado, tus etiquetas de fama y sus recuerdos (los que ya existen más los nuevos: "Sem. 4: te prometió 20 M€ y no cumplió"). Los saludos sin conexión tienen frases según tu fama y tu pasado ("Dicen que usted cumple lo que promete. Vamos a comprobarlo"; "¡Cuánto tiempo! ¿Te acuerdas del piquete del 2009?").
- **Periódico:** cuando ganas o pierdes una etiqueta, sale un titular de perfil ("PERFIL · El presidente que siempre cumple").
- **Parte semanal:** bloque "TU FAMA" con los cambios de la semana y por qué.
- **Ordenador:** nueva app **MI FICHA**: nombre, pasado, secreto con su barra de riesgo y botón *Confesar*, 4 barras de fama con etiqueta y las 3 últimas causas de cada una, compromisos pendientes.
- **Final:** la pantalla de elecciones o derrota añade "Así te recordará Valdoria", una frase según tus dos rasgos más marcados.

## 6. Lo decidido sobre cómo se hace

- Mismo proyecto Godot 4.8; reglas en `game_state.gd` (sección v2.7), conversación en `encounters.gd`, pantallas en `main.gd`. Esquema JSON de Ollama con las 12 intenciones.
- La IA solo detecta la intención; las reglas comprueban fama, pasado y límites.
- Pruebas: `sim_test` (el jugador al azar también elige pasado y usa a veces las salidas nuevas), prueba propia de fama y de salidas nuevas, capturas.

## 7. Lo que queda a quien lo construya (decisiones mías, marcadas)

- Cifras exactas de equilibrio: se ajustan con `sim_test` para que el porcentaje de victorias al azar siga entre 20 % y 35 %.
- Textos de los 15 acontecimientos nuevos y de los saludos.
- Colocación exacta de MI FICHA y de la nota COMPROMISO dentro de lo que ya hay.
