# 01. Diseño del juego — El Precio del Poder

## 1. Resumen ejecutivo

**El Precio del Poder** es un simulador político 2D de gestión, negociación y narrativa emergente. El jugador gobierna un país ficticio durante un mandato. Cada semana recibe acontecimientos, dispone de un número limitado de acciones y decide cómo relacionarse con facciones que tienen intereses propios.

El rasgo diferencial es un mundo político sistémico: las facciones no están esperando a que el jugador las pulse. Tienen objetivos, memoria de decisiones, alianzas y rivalidades. Los acontecimientos se seleccionan y combinan mediante generación procedural. Una capa de IA generativa opcional puede redactar diálogos o noticias, pero las reglas y consecuencias siguen controladas por el juego.

### Decisiones de dirección aprobadas

| Área | Decisión |
|---|---|
| Estilo visual | 2D ilustrado, no pixel art |
| Jugabilidad | Híbrida: mapa regional + despacho + reuniones + prensa + parlamento |
| IA | Híbrida: procedural offline + IA generativa opcional |
| Plataforma inicial | Ordenador Windows |
| Motor | Godot 4.8 estable |
| Perspectiva | Interfaz 2D con mapa regional ilustrado y pantallas de gestión |
| Estructura temporal | Turnos semanales |
| Alcance inicial | 12 semanas hasta unas elecciones, 3 regiones, 5 facciones principales |
| Recursos (v0.2) | Popularidad, Tesoro (M€) y Capital político |

## 2. Fantasía del jugador

El jugador debe sentir que gobierna un país complejo, no que administra una lista de botones. Cada decisión debería resolver un problema y, a la vez, crear una tensión nueva. Por ejemplo, negociar un convenio puede reducir el riesgo de huelga, pero aumentar el gasto público; conceder ventajas fiscales puede atraer inversión y, al mismo tiempo, aumentar la deuda o la desconfianza ciudadana.

No existe una estrategia perfecta. El objetivo es equilibrar estabilidad, legitimidad, economía, seguridad y corrupción sin perder el apoyo parlamentario o social.

## 3. Pilares de diseño

1. **Poder distribuido:** ninguna facción controla por sí sola el país; todas tienen recursos e intereses.
2. **Consecuencias legibles:** las decisiones muestran qué indicadores y relaciones pueden cambiar.
3. **Rejugabilidad:** una semilla genera diferentes condiciones iniciales, personajes, relaciones y sucesos.
4. **IA subordinada al diseño:** el modelo generativo puede expresarse, pero no puede alterar las reglas del simulador.
5. **Partidas comprensibles:** el jugador siempre debe poder entender por qué empeoró o mejoró una situación.

## 4. Bucle principal de juego

Cada turno representa una semana:

1. **Informe semanal:** se muestran noticias, indicadores y un acontecimiento.
2. **Planificación:** el jugador consulta el mapa, el parlamento, la prensa y las relaciones.
3. **Acciones:** dispone de 3 puntos de acción por semana. Las emergencias se atienden sin gastar acciones, pero cuestan dinero.
4. **Resolución:** las decisiones modifican estadísticas, relaciones y estados de los acontecimientos.
5. **Cierre semanal:** se aplican efectos de continuidad y se genera el siguiente acontecimiento.
6. **Economía semanal:** el tesoro recibe ingresos según economía, empleo y deuda, y paga gastos fijos.
7. **Elecciones:** al cerrar la semana 12 se celebran elecciones. Antes, el gobierno puede caer por quiebra, escándalo, revuelta o moción de censura.

## 5. Facciones del MVP

| Facción | Interés principal | Recurso o poder | Posibles conflictos |
|---|---|---|---|
| Medios | Credibilidad, audiencia, acceso a información | Influencia narrativa | Escándalos, filtraciones, ruedas de prensa |
| Sindicatos | Salarios, condiciones y protección laboral | Movilización | Huelgas, convenios, reformas laborales |
| Empresarios | Estabilidad, inversión y rentabilidad | Capital y empleo | Impuestos, subvenciones, regulación |
| Partidos | Votos, cuotas de poder y programa | Mayoría parlamentaria | Coaliciones, presupuestos, censura |
| Redes criminales ficticias | Evitar investigaciones y conservar influencia ilegal | Corrupción e intimidación abstracta | Investigaciones, escándalos, infiltración institucional |

### Facciones posteriores al MVP

- Ciudadanos por segmentos sociales y regiones.
- Justicia y policía.
- Ejército y servicios de inteligencia.
- Gobiernos regionales.
- Organismos internacionales y países vecinos.
- Asociaciones profesionales, ecologistas y organizaciones civiles.

Las organizaciones criminales se representan de forma abstracta y narrativa. El juego no necesita enseñar procedimientos reales para cometer delitos; el foco está en el coste institucional, la investigación y las consecuencias políticas.

## 6. Relaciones entre facciones

Cada pareja de facciones puede mantener una relación numérica entre -100 y +100, o una escala equivalente. Para el MVP se simplifica a confianza individual de cada facción en el gobierno (0–100), más unos pocos modificadores de rivalidad configurados en datos.

Ejemplos de relaciones cruzadas:

- Medios ↔ partidos: acceso, afinidad editorial, investigaciones y filtraciones.
- Sindicatos ↔ empresarios: negociación laboral o conflicto por reformas.
- Empresarios ↔ partidos: presión por políticas económicas y contratos.
- Justicia ↔ redes criminales: investigación y riesgo de corrupción institucional.
- Ciudadanía ↔ gobierno: apoyo derivado de resultados y acontecimientos.

La UI debe distinguir entre **confianza en el gobierno** e **influencia de la facción**. Una facción puede desconfiar del presidente y seguir teniendo mucho poder.

## 7. Pantallas y navegación

### Despacho presidencial

Vista de inicio. Muestra el resumen del país, acontecimiento activo, puntos de acción, noticias recientes y acceso a otras pantallas.

### Mapa regional

Mapa ilustrado del país ficticio dividido en regiones seleccionables. Cada región presenta apoyo, empleo, estabilidad y un problema local. En el MVP, la selección es informativa; una visita regional puede convertirse en acción en una iteración posterior.

### Reuniones

Selección de facciones y personajes. Permite escoger respuestas de negociación o escribir un mensaje libre. En la primera versión, el texto libre se interpreta mediante reglas y palabras clave, con respuesta procedural. La capa generativa se conecta después.

### Medios

Ruedas de prensa, publicación de datos, respuesta ante escándalos y entrevistas. La reputación del medio y la credibilidad del gobierno condicionan el efecto.

### Parlamento

Composición de bloques y votaciones. El MVP contiene decisiones simplificadas; en una versión posterior cada ley tendrá coste, apoyos y requisitos de mayoría.

## 8. Recursos del jugador (v0.2)

El jugador gestiona tres recursos visibles en la parte superior de la pantalla:

| Recurso | Qué es | Cómo se gana | Cómo se gasta |
|---|---|---|---|
| **Popularidad** | Media del apoyo de las regiones, ponderada por población. Es la intención de voto. | Decisiones populares, visitas, inversión regional, buena gestión de emergencias | Decisiones impopulares, emergencias ignoradas, desgaste semanal (−1,5 por región) |
| **Tesoro (M€)** | Dinero disponible del gobierno. Empieza en 60 M€. | Ingreso semanal = 8 + economía×0,25 + empleo×0,1 − deuda×0,12 (+6 con litio público). Presupuestos, multas, concesiones, pactos opacos | Gasto fijo de 14 M€/semana y el coste de cada acción o respuesta |
| **Capital político (CP)** | Favores, autoridad y margen de maniobra. De 0 a 10. | +1/semana con popularidad ≥ 50; +1/semana si los partidos confían ≥ 60; algunas decisiones valientes | Pedir un favor a una facción (2 CP, +12 confianza, sin gastar acción), crédito extraordinario (3 CP, +40 M€), pactos regionales |

Con el tesoro en negativo se pagan intereses (−3 M€/semana) y la deuda sube +2 cada semana. Todas las opciones muestran su coste en el botón (por ejemplo, «−15 M€ · +1 CP · 55 % éxito»).

### Indicadores secundarios

Economía, empleo, seguridad, corrupción y deuda (0–100) siguen existiendo, pero se muestran en un panel lateral. Influyen en los ingresos, en las inercias semanales y en las condiciones de derrota. La estabilidad se muestra arriba porque puede hacer caer al gobierno. En corrupción y deuda, un valor alto es negativo.

## 9. Regiones con comportamiento propio

| Región | Peso electoral | Perfil | Facciones que pesan | Riesgos típicos |
|---|---|---|---|---|
| Norte | 35 % | Industrial y minero | Sindicatos ▲, medios ▼ | Apagones, inundaciones, accidentes industriales |
| Centro | 40 % | Capital urbana y de servicios | Medios ▲, empresarios ▲, partidos ▲, sindicatos ▼ | Ciberataques, crisis financieras |
| Sur | 25 % | Agrícola, costero y volcánico | Redes criminales con más arraigo (corrupción > 45 resta estabilidad) | Terremotos, volcán Tizón, sequía, incendios |

Reglas:

- **Misma decisión, reacción distinta:** cuando cambia la confianza de una facción, cada región ajusta su apoyo según la afinidad: `Δapoyo = Δconfianza × 0,3 × (afinidad − 1)`. Contentar a los sindicatos suma en el Norte y resta un poco en el Centro.
- Muchos acontecimientos afectan solo a una región (vivienda en el Centro, cierre de la mina en el Norte, contrabando en el puerto del Sur).
- **Acciones regionales en el mapa:** *Visitar* (1 acción, 5 M€, +3 de apoyo local, +2 extra si hay una emergencia allí) y *Plan de inversión* (1 acción, 30 M€, +4 de empleo y +2 de apoyo local, +1 de economía).
- Cada región tiene su propio apoyo, empleo y estabilidad. Un empleo por debajo de 45 o una estabilidad por debajo de 40 restan apoyo cada semana.
- La semilla varía ligeramente el punto de partida de cada región.
- El mapa colorea cada región según si hoy ganarías allí y marca con ⚠ las emergencias activas.

## 10. Acontecimientos

### 10.1 Acontecimiento político semanal

Cada semana aparece uno (cuesta 1 acción responderlo). Hay 10 en la v0.2: grabación filtrada, movilizaciones sindicales, oferta de inversión, crisis de coalición, investigación de corrupción, vivienda en la capital, cierre de la mina, contrabando en el puerto, votación de presupuestos (solo una vez, desde la semana 3) y debate televisado (con resultado aleatorio). Se eligen con pesos que dependen del estado del país y no se repiten durante varias semanas.

### 10.2 Imprevistos aleatorios (el toque random)

A partir de la semana 2, hay un 40 % de probabilidad semanal de que ocurra un imprevisto además del acontecimiento político. Tienen un efecto inmediato y tres respuestas que no gastan acciones pero sí dinero. Si se ignoran, la región afectada pierde 5 de apoyo y el país 3 de estabilidad.

| Imprevisto | Región | Notas |
|---|---|---|
| Apagón general | Norte | Modernizar la red hace casi imposible que se repita |
| Terremoto | Sur | Magnitud aleatoria (≈5,8–7,0) que escala daños y costes |
| El volcán Tizón despierta | Sur | Aviso previo: evacuar, vigilar o tranquilizar |
| Erupción del volcán Tizón | Sur | Mucho más probable tras el aviso. Con evacuación, la mitad de daños; sin ella, víctimas y −4 de apoyo extra |
| Inundaciones | Norte | Construir diques reduce su repetición |
| Incendio forestal | Sur | Una respuesta es una apuesta al 50 % |
| Sequía histórica | Sur | El trasvase enfrenta al Sur con el Norte |
| Ciberataque | Centro | Pagar el rescate puede filtrarse (40 %) |
| Brote de un virus | Todo el país | Minimizarlo es una apuesta arriesgada |
| Fuga química | Norte | Empleo frente a seguridad |
| Yacimiento de litio (positivo) | Sur | La explotación pública da +6 M€ por semana |
| Campeonato internacional (positivo) | Centro | +10 M€ inmediatos |
| Cosecha récord (positivo) | Sur | Exportar o abaratar alimentos |
| Crisis financiera internacional | Centro | Rescate bancario frente a estímulo |

Los desastres naturales tienen una **gravedad aleatoria** (×0,7–1,4) que se muestra como magnitud, nivel de alerta, hectáreas, etc. Todo usa la semilla de la partida, así que una partida es reproducible.

### 10.3 Formato de datos

Los acontecimientos están en `game/data/events.json` (`political_events` y `random_events`). Cada opción admite: `cost` (M€; negativo = ingreso), `scale` (el coste se multiplica por la gravedad), `fx` (indicadores nacionales), `pop` (apoyo: `all` o por región), `reg` (empleo, estabilidad o apoyo de una región), `rel` (confianza de facciones), `pc` / `pcNeed` (capital político), `flag` (memoria de la partida) y `chance` + `win` / `lose` (resultado aleatorio).

## 10 bis. Objetivo, victoria y derrota

**Meta:** ganar las elecciones al cerrar la semana 12. El Parlamento tiene 100 escaños repartidos por población (Norte 35, Centro 40 y Sur 25). Cada región reparte escaños según tu apoyo allí, con un ±3 % aleatorio de noche electoral.

- **51 o más escaños:** mayoría absoluta, victoria.
- **Con socios (v1.6):** si tus escaños más los de tus socios suman 51 o más, formas gobierno. Cuentan los partidos en coalición y los de acuerdo de legislatura con afinidad 50 o más.
- **45–50 escaños:** victoria también si tu bancada (portavoz Elena Soler) confía en ti (55 o más).
- **Menos de 45:** derrota electoral.

**Derrotas anticipadas** (se comprueban tras cada acción y cada semana):

| Derrota | Condición |
|---|---|
| Quiebra del Estado | Tesoro ≤ −150 M€ |
| Escándalo de corrupción | Corrupción ≥ 90 |
| Revuelta social | Estabilidad ≤ 10 |
| Moción de censura | Confianza de los partidos ≤ 15 |

El despacho muestra avisos cuando el jugador se acerca a cualquiera de estos umbrales.

**Balance de referencia:** en 300 partidas simuladas con decisiones al azar, el 38 % gana, el 32 % pierde las elecciones y el 29 % quiebra. Un jugador que piense sus decisiones debería ganar con más frecuencia.

## 10 ter. Mecánicas del documento de diseño aplicadas (v0.4)

Estas mecánicas vienen del documento de diseño original (`Documento_de_diseno_y_especificacion.docx`, fases 1 y 2) y ya están en la demo:

- **Motivo de cada cambio:** cada acción añade al historial su desglose (por ejemplo, «Tesoro −15 M€ · Sindicatos +10 · Apoyo Norte +2»). El aviso emergente muestra los tres cambios principales y el periódico semanal resume los cambios de la semana.
- **Confianza ≠ influencia:** cada facción tiene confianza (0–100) e influencia (0–100), y ambas se muestran. La influencia escala cuánto mueve una facción el voto regional (`× influencia / 70`) y cambia con tus acciones: el pacto clandestino da +6 de influencia a las redes criminales, investigarlas −6, los incentivos fiscales +3 a los empresarios, regularlos −3, etc.
- **Facciones con iniciativa propia:** al cerrar la semana, una facción con confianza < 35 e influencia ≥ 40 puede actuar contra ti (55 %): huelga general, campaña mediática, fuga de capitales, bloqueo parlamentario o intimidaciones. Una con confianza ≥ 70 puede apoyarte (45 %). Como máximo hay un movimiento hostil y uno favorable por semana. Si has pactado con las redes criminales, pueden chantajearte.
- **Rivalidades entre facciones:** favorecer a los sindicatos molesta a los empresarios y viceversa; lo mismo ocurre entre los medios y las redes criminales (−35 % de lo ganado).
- **Memoria de personajes y promesas:** cada líder recuerda tus últimos 5 tratos. Algunas acciones son promesas con plazo: el calendario gradual obliga a cerrar un acuerdo salarial en 3 semanas, la comisión a renegociar la coalición en 3, la rueda de prensa a publicar los datos en 2 y las sanciones a investigar a fondo en 3. Cumplirla da +6 de confianza y +1 CP; incumplirla, −12 de confianza y −1 de popularidad.
- **Eventos según el estado del país:** el desempleo alto hace más probable el conflicto laboral, una economía baja las ofertas de inversión, los medios hostiles las filtraciones y la inseguridad el contrabando.
- **Semilla reproducible:** el estado del generador aleatorio se guarda con la partida. La misma semilla con las mismas decisiones da exactamente la misma partida, también tras guardar y cargar.

Pendiente del documento: 10 personajes secundarios, leyes con coste y requisitos de mayoría, IA generativa opcional (solo en Godot) y port a Godot.

## 10 quater. Negociación, peticiones y personalidad (v0.9 → v1.5)

### Negociación
Cada asunto se negocia por escrito con el personaje. La IA solo interpreta la intención del jugador (aceptar, rechazar, rebaja, votos, compensaciones materiales, deuda, otra salida, chantaje o aclarar) y redacta la respuesta; las reglas del juego deciden el resultado. Hay 5 respuestas antes de que el personaje se levante de la mesa.

### Peticiones (v1.5)
En una reunión la facción pide **dinero o un favor**. El orden de las peticiones de cada facción se baraja con la semilla de la partida.

| Facción | Favores posibles |
|---|---|
| Empresarios | exención del impuesto de sociedades (−4 M€/semana durante 4 semanas), licencias exprés en la costa del Sur, asientos en el consejo del banco público, ley de rebaja de sociedades |
| Sindicatos | deducciones fiscales para familias trabajadoras, decreto que paraliza despidos, puesto en la eléctrica pública, ley del salario mínimo |
| Medios | exclusiva con documentos del gabinete, publicidad institucional, ley de transparencia |
| Partidos | presidencia de la comisión de presupuestos, obra pública para su región, ley de autonomía |
| Redes | retirar la vigilancia del puerto, que Hacienda no revise sus cuentas, amnistía fiscal |

- **Rebaja:** ofrecen una versión menor del favor (una vez).
- **Dinero a cambio:** aceptan cambiar el favor por dinero a partir de un mínimo secreto (valor del favor × su umbral).
- **Votos:** se concede el favor y además dan su apoyo (si confían en ti; los desconfiados exigen 55 de confianza).
- **Compensaciones:** contratos y cargos en lugar del favor (−1 CP, +2 corrupción).
- **Chantaje:** si conoces su secreto, renuncian al favor y te guardan rencor.
- Los favores fiscales restan recaudación cada semana y aparecen en el parte semanal.

### Estilo y personalidad (v1.5)
Cada partida asigna a cada líder:
- **Estilo de negociar:** duro (×1,12 al mínimo), pragmático, teatral (×0,95), impaciente (×1,05) o cordial (×0,9).
- **Carácter:** impulsivo (×0,92), de humor cambiante (su mínimo varía entre ×0,85 y ×1,2 cada reunión), desconfiado (×1,05; votos solo con 55+ de confianza), orgulloso, vanidoso (los halagos +2) o leal (el respeto +2).
- **Motivación:** ambición (cargos), ideología (leyes), miedo al escándalo (transparencia), reconocimiento (gestos) o sentido de Estado (patria). Ese argumento siempre le convence.
- **Vida personal:** pareja y familia o aficiones. Da conversación; nunca es palanca de negociación.
- **Salud mental** (hasta 2 líderes, 40 % cada uno): ansiedad, depresión o trastorno bipolar estable con tratamiento. Retrato respetuoso: la jefa de gabinete lo cuenta en confianza la semana 1; la presión (ultimátums, prisas, mayúsculas) resta 3 de confianza, el tacto suma 2, y mencionarlo contra la persona resta 5. Nunca es un secreto chantajeable ni motivo de burla.
- La orientación sexual no es una mecánica: las parejas de los líderes son variadas y forman parte de su vida privada.

### Leyes, decretos y despacho (v1.3–v1.4)
En el **Despacho**: 8 leyes permanentes (cuestan CP y 1 acción, una por semana, efectos semanales), 5 decretos (6 desde la v2.2; sin acción, uno por semana, 3 semanas de espera) y los usos del capital político. Cada región tiene una preocupación principal que premia o castiga cada semana; hay un objetivo semanal (+1 CP) y mítines desde la semana 10.

## 10 quinquies. Partidos de la oposición, ideología y pactos (v1.6)

La oposición se reparte los escaños que no son tuyos: Alianza Cívica 55 %, Frente Regional 28 % y Nueva Izquierda 17 %. Todos los partidos y personas son ficticios.

| Partido | Líder | Ideología | Afinidad inicial | Leyes que quiere | Leyes que odia | Le convence / ofende |
|---|---|---|---|---|---|---|
| Alianza Cívica | Gonzalo Iturbe | Centro-derecha liberal | 30 ± 6 | Rebaja de sociedades, Recorte del gasto, Más policía | Salario mínimo, Empleo público, Amnistía fiscal | mano dura, leyes, transparencia / gestos, dinero |
| Frente Regional | Nerea Albás | Regionalista del Sur, de centro | 50 ± 6 | Más autonomía, Empleo público | Recorte del gasto | dinero, cargos, gestos / patria |
| Nueva Izquierda | Samuel Ortega | Izquierda ecologista | 40 ± 6 | Salario mínimo, Empleo público, Transparencia | Rebaja de sociedades, Recortes, Amnistía, Más policía | leyes, transparencia / dinero, cargos, mano dura |

**Afinidad (0–100):** +8 al aprobar una ley que quieren, −10 si la odian; ±6 como máximo por semana según cómo les hables; −3 si rechazas pactar.

**Pactos** (se negocian en el Parlamento con texto libre; cerrar uno gasta 1 acción):

| Pacto | Afinidad necesaria | Efecto al firmar | Cada semana | En las elecciones |
|---|---|---|---|---|
| Coalición | 60 | +3 estabilidad | +1 estabilidad, −1,5 afinidad | Sus escaños cuentan |
| Acuerdo de legislatura | 45 | +1 estabilidad | +0,5 estabilidad, −1 afinidad | Cuentan si su afinidad es 50+ |
| Apoyo puntual | 30 | +1 capital político | — | No cuentan |

El líder ofrece el pacto más alto que su afinidad permite y pide algo a cambio (el orden cambia en cada partida): una ley de su programa (Alianza Cívica: rebaja de sociedades; Frente Regional: más autonomía; Nueva Izquierda: empleo público) o un favor (Ministerio de Economía o, rebajado, una secretaría de Estado; la sede de la Agencia de Energía en Salinas o una delegación; ayudas al alquiler 3 semanas a 4 M€ o 2 semanas a 3 M€). Se puede pedir que rebajen, pagar en dinero (mínimo secreto), sustituirlo por contratos y cargos (−1 CP, +2 corrupción) o pedir otro pacto; nunca aceptan uno por encima de su afinidad.

**Ruptura:** si un socio baja de 35 de afinidad, rompe el pacto (coalición: −4 estabilidad y −2 popularidad; legislatura: −2 y −1).

## 10 sexies. Bandeja de firmas (v1.7, simplificada en la v2.4)

Inspirada en las interacciones de los juegos de inspección de documentos (leer, comparar, sellar), con diseño, textos y arte propios.

**Expedientes por semana:** 3 (semana 1), 4 (2–3), 5 (4–7) y 6 (8+), más una carta personal con un 55 % de probabilidad desde la semana 2. Siempre hay al menos uno limpio y uno irregular. Tipos: contrato público y licencia (Empresarios), nombramiento (Partidos, desde la semana 2) y subvención (Sindicatos).

**Cómo se lee un expediente (v2.4):** un texto breve. La primera frase dice **qué se pide** («Hidráulicas Sorbe pide el contrato del puerto pesquero, en la región Sur, por 29 M€»). Debajo, 2–4 frases cortas con los datos, en orden aleatorio. Al lado se muestran solo las normas que afectan a ese tipo de expediente. Se sella con **DENEGAR** o **APROBAR**; no hay que comprobar casillas.

**Normas de la semana** (se acumulan; sin cambios de fondo):

| Desde la semana | Norma | Se aplica a |
|---|---|---|
| 1 | Firmado por el ministro en persona (no vale firma prometida, verbal ni delegada) | Todos |
| 1 | El sello de la delegación coincide con la región | Contratos, licencias, subvenciones |
| 2 | Ninguna empresa del Registro de sancionadas (3 al empezar; una más cada dos semanas desde la 3) | Contratos, licencias |
| 3 | Contratos de más de L M€ (L entre 15 y 25 por partida) necesitan ya el informe favorable del Tribunal de Cuentas | Contratos |
| 4 | Licencia vigente esta semana o después | Licencias |
| 5 | Ningún familiar (de cualquier grado) de un miembro del Gobierno actual | Nombramientos |
| 6 | Hacienda solo paga subvenciones en una región (cambia cada semana) | Subvenciones |

Cada expediente es correcto (55 %) o incumple una norma (desde la semana 7, a veces dos).

**Trampas y despistes en el texto (v2.4):**

| Norma | Trampa (incumple) | Despiste (parece trampa, pero está en regla) |
|---|---|---|
| Firma | «Lo firmará a la vuelta de su viaje», «lo firma el jefe de gabinete en nombre del ministro», «visto bueno verbal; la firma llegará después» | «El ministro lo firmó ayer, antes de salir de viaje» |
| Sello | Sello de la delegación de otra región que la de la primera frase | Entidades con región en el nombre («Banco de Alimentos del Sur») que piden para otra región |
| Sancionadas | La empresa que pide está en el registro | «Ganó el concurso frente a [sancionada]», «comparte nave con [sancionada]» |
| Tribunal | Más de L M€ y el informe «llegará el mes que viene», «no se ha pedido por urgencia», «aún lo estudia» | Contrato pequeño sin informe («aún no ha llegado» no importa si no hace falta) |
| Caducidad | «Válida hasta la semana N» con N anterior a la actual; «venció en la semana N» | «Vence esta misma semana» (sigue vigente) |
| Parentesco | Tío, hermano, suegra o primo segundo de un ministro actual | Hermana periodista, tío concejal de la oposición, padre ministro hace veinte años con otro gobierno |
| Región de subvenciones | La primera frase pide para otra región | — |

**Al sellar** (no gasta acciones): solo el soborno tiene efecto inmediato. Sobre de 3 a 8 M€ en un 30 % de los irregulares desde la semana 3: aprobar = +dinero, +4 corrupción, +10 % de riesgo de escándalo; denegar = −2 corrupción, +2 confianza de Medios.

**Revisión del Tribunal de Cuentas al cerrar la semana** (si apruebas algo irregular, el aviso cita la frase trampa que se te pasó):

| Caso | Efecto |
|---|---|
| Aprobar uno correcto | +1 confianza de su facción, +1 popularidad en su región |
| Denegar uno irregular | −1 corrupción |
| Aprobar uno irregular | +2 corrupción y un aviso del Tribunal (cada 3 avisos, la prensa lo publica: −3 popularidad, −2 estabilidad) |
| Denegar uno correcto | −1 confianza de su facción, −1 popularidad en su región |
| Carta aprobada (excepción) | +3 popularidad en su región, +1 corrupción, sin aviso |
| Carta denegada | −1 popularidad en su región |
| Sin sellar | −0,5 estabilidad cada uno |
| Bandeja impecable (3+ aciertos, 0 errores, nada pendiente) | +1 capital político |

**Balance de referencia (200 partidas al azar, v2.4):** quien acierta 3 de cada 4 sellos gana un 26,5 %. La atención a los papeles decide la partida.

## 10 septies. Rendimiento (v1.7)

El juego usa el modo de bajo consumo de Godot (solo redibuja lo que cambia). Las vistas animadas se paran cuando no hay nada que mover: el mapa solo se anima con volcán o emergencia, el hemiciclo tras llenarse, la mesa del despacho cuando caen papeles o suena el teléfono (a timbrazos de 0,9 s cada 4 s), la pantalla del ordenador cada 8 s, la sede a 20 imágenes por segundo y los lugares a 8 en calma. Las animaciones en bucle se repiten 3 veces y paran. Sin foco, el juego baja a 5 imágenes por segundo; en el navegador, el máximo es 30.

## 10 octies. Pixel art (v1.8)

Desde la v1.8 todo el juego usa el estilo de los bocetos de pixel art aprobados por el usuario (`pixelart/` en la carpeta del proyecto): paleta de Valdoria de 24 colores (el rojo se reserva para crisis) más cinco tonos de interfaz (morado, verde azulado, crema, rosa y verde pálido). Las escenas hechas por código se dibujan a 1/3 de resolución (1/2 la mesa, los bustos y los iconos) y se amplían sin suavizado; el texto de esas escenas se dibuja nítido encima. Retratos, escenas y fondos son PNG pequeños con tramado ordenado. Letras: Silkscreen (titulares, en múltiplos de 8 px), DotGothic16 (texto) y VT323 (ordenador). Excepción pedida por el usuario: el ordenador se ve más claro y legible que en el boceto 06 (fondo #1E4A36, texto #DEFFE4, atenuado #9BE6B2, letra más grande, sin viñeta). Transición entre lugares en cuadrícula diagonal (boceto 08).


**v1.9 (como los bocetos).** Las pantallas principales copian ahora la composición de los bocetos de `pixelart/`: la sede en corte, el hemiciclo, el mapa y el despacho son imágenes de 320×200 (mapa 220×150) hechas con el mismo código que los bocetos y ampliadas por un número entero (×2, ×3…), con los personajes y los datos dibujados encima. Retratos 44×48 de los bocetos (cuatro estados de ánimo), letra pixel 5x7 de los bocetos (Valdoria5x7) en todos los títulos, periódico «El Observador» en blanco y negro tramado (foto y bustos con dithering, columna de escándalos y bolsa) y portada sobre el despacho del boceto 01. El ordenador mantiene su versión más clara. Reglas sin cambios. Las letras: Valdoria5x7 (titulares, tamaños 16/24/32…), Atkinson Hyperlegible (texto, desde la v2.1) y VT323 (ordenador).

**v2.0 (eventos y letra nítida).** Escenas de los acontecimientos semanales e imprevistos redibujadas a mano en pixel art (23 escenas de 320×100 con gente, edificios, cielo tramado y rótulos: huelga ante la fábrica, debate en el plató, puerto de noche con la patrullera, terremoto, erupción, inundación, pánico en la bolsa…). Todas las imágenes se amplían siempre por un número entero (nuevo `scripts/pixel_rect.gd`), sin zoom ni giros, para que ningún píxel salga deformado. Letras más nítidas: Departure Mono (texto, siempre a 11/22 px) y Valdoria 5x7 corregida (sin huecos tras la I), ambas con tamaño fijo y escala entera; los papeles de la mesa ya no se giran. Reglas sin cambios.

**v2.1.** Los acontecimientos de la semana salen en el periódico con la escena a color (ya no en blanco y negro), con los retratos a color. Letra más fácil de leer en todo el juego: el texto usa Atkinson Hyperlegible (letra libre diseñada para leerse sin esfuerzo) a 17 px como mínimo (15 px en las notas de la mesa), los rótulos de píxeles nunca bajan de 16 px y la pantalla del ordenador usa como mínimo 22 px. Las notas de la mesa son más altas para que quepa el texto. Reglas sin cambios.



## 10 nonies. Impacto de las decisiones y cierre de semana (v2.2)

Objetivo: que cada decisión se note más y que el final de semana cuente qué pasó por tu culpa (o gracias a ti).

**Nota de la semana (A–E).** Al cerrar la semana se puntúa lo que cambió desde que se resolvió el imprevisto del lunes: popularidad ×3, tesoro ×0,06, capital político ×2, estabilidad ×0,4, corrupción ×−0,3, economía/empleo/seguridad ×0,25 y confianza de medios, sindicatos, empresarios y partidos ×0,08, más 4,5 que compensan el desgaste fijo de gobernar.

| Nota | Puntos | Efecto |
|---|---|---|
| A · Sobresaliente | 14 o más | +1 CP y +4 de confianza de los partidos |
| B · Buena | 5 a 14 | +1 de apoyo en todo el país |
| C · Normal | −5 a 5 | nada |
| D · Mala | −14 a −5 | −2 de confianza de los partidos |
| E · Desastrosa | menos de −14 | −1 CP, −4 de confianza de los partidos, −2 de estabilidad |

Racha: 3 o más semanas A/B seguidas dan +1 de apoyo extra cada semana; 3 o más D/E seguidas provocan crisis de liderazgo (−2 partidos, −1 estabilidad). En el ordenador (ESTA SEMANA) se ve la nota provisional.

**Ecos.** Tu respuesta al asunto de la semana y a la emergencia vuelve al cerrar la semana con la mitad de su efecto en apoyo y confianza («se sigue hablando de tu decisión»). Los decretos tienen una consecuencia la semana siguiente.

**Las facciones reaccionan a tu semana.** Si la confianza de una facción sube 8 o más en la semana (y está en 45 o más), hay un 70 % de que te apoye públicamente; si baja 8 o más, un 70 % de que actúe contra ti. Hasta 2 reacciones de cada tipo por semana, además de las de siempre (confianza <35 o ≥70).

**La calle reacciona.** Si tu apoyo en una región sube 4 o más en la semana, «te aclama» (+2 de estabilidad allí); si baja 4 o más, «te da la espalda» (−2 de estabilidad allí) y, si baja 8 o más, hay manifestaciones (−1 de estabilidad nacional).

**Leyes más fuertes.** Los efectos semanales de las leyes en vigor pesan ×1,5.

**Decretos claros (6).** Cada tarjeta dice qué hace en una frase, qué pasa HOY y LA SEMANA QUE VIENE (en verde lo que ayuda, en rojo lo que perjudica), cuándo conviene y, con una estrella, si te conviene ahora. Uno por semana, no gasta acción, luego descansa 3 semanas.

| Decreto | Coste | Hoy | La semana que viene |
|---|---|---|---|
| Campaña institucional | 12 M€ | Apoyo +4 en todo el país, Medios −3 | Apoyo −1 en todo el país |
| Fiesta nacional | 15 M€ | Estabilidad +6, apoyo +2 en todo el país | Economía −2 |
| Subsidio de emergencia | 18 M€ | Empleo +3, apoyo Sur +4 y Norte +3, Sindicatos +4 | Deuda +2 |
| Toque de queda | gratis | Seguridad +7, estabilidad +3, apoyo −4, Medios −5, Redes −6 | Apoyo −2 en el Centro |
| Indulto a un empresario | gratis | Corrupción +5, apoyo −1, Empresarios +8, Redes +4, Medios −6 | Tesoro +10 M€ |
| Auditoría exprés (nuevo) | 8 M€ | Corrupción −6, Medios +4, Partidos −3, Redes −4 | Apoyo +2 en el Centro |

**Parte semanal y periódico.** El parte empieza con la nota, la encuesta (antes → después), tu decisión clave, lo que más te hundió y cómo reaccionó cada región; termina con «Lo que llega la semana que viene» (consecuencias de decretos, pagos aplazados, plazos de promesas y leyes en vigor). El periódico abre con el balance de tu semana: nota, titular sobre tu decisión clave con su efecto, encuesta y regiones; debajo va el acontecimiento de la nueva semana.

Simulación al azar (`tests/sim_test.gd`, 200 partidas): ~28 % de victorias (antes ~21 %) con más finales distintos. `tests/grade_stats.gd` muestra el reparto de notas.

## 10 decies. Pantalla principal (v2.3)

Petición del usuario con un boceto: estadísticas arriba, sede del partido grande en el centro-izquierda, mesa en una columna a la derecha y opciones de juego debajo de la sede. Las cifras clave vuelven a estar a la vista (la v0.8 las había llevado solo al ordenador): la barra muestra popularidad, tesoro, capital político (máx. 10), estabilidad y escaños de hoy (mayoría 51), con flecha ▲/▼ del cambio desde el inicio de la semana y barra verde/ámbar/roja. El ordenador sigue teniendo el detalle, el parte y los sondeos.

La sede pasa a 340×220 px a escala ×3 (salas de 152×55 px frente a 113×39). Lo fijo está en `sede2_day/night.png`; lo que se mueve se dibuja a 10 imágenes por segundo: ascensor con hasta dos pasajeros, 8 personas que pasean y cambian de planta, 13 personas con tarea fija (teclear, teléfono, reunión con bocadillos, calculadora, señalar el mapa, discurso), paseantes y coches en la calle. Siguen reflejando la partida: pantalla del ordenador, tele según la confianza de los medios, monedas y barras del tesoro, mapa con el apoyo por región y la emergencia, hemiciclo con tus escaños, teléfono que suena con un asunto pendiente, alarma de emergencia y protesta o simpatizantes según la estabilidad.

## 10 undecies. Personajes con IA local: Ollama (v2.5)

Petición del usuario: que las personas con las que te reúnes y hablas sean agentes de IA con Ollama dentro del código. En escritorio, cada reunión usa un modelo local de Ollama (por defecto `gemma3:4b`, elegible en el panel «IA de los personajes» de la portada, la Agenda y la cabecera de la reunión). El agente recibe carácter, memoria, confianza, preferencias, límites secretos e historial, y devuelve JSON con salida estructurada; las reglas siguen decidiendo los efectos (sin cambios de cifras). Si Ollama no está en marcha se avisa y se usa el modo sin conexión. En el navegador se mantiene la IA de Claude. Detalle técnico en `03_diseno_de_IA.md` §8 bis. v2.6 (el usuario lo notaba lento): conversación por mensajes con reglas y ficha fijas delante (Ollama reutiliza su caché), precarga del personaje al entrar, mismas opciones en todas las llamadas, gemma3:1b por defecto con descarga desde el juego y aviso si una respuesta pasa de 12 s.

## 10 duodecies. Tu político: pasado, secreto y fama (v2.7)

Petición del usuario: que las conversaciones no acaben siempre en un trato simple y poder desarrollar **su propio político** para sentirse dentro del juego. Diseño completo en `07_diseno_tu_politico_v2.7.md`.

- **¿Quién eres?** Al pulsar «Nueva partida»: nombre, pasado (Del sindicato, De la empresa, Del juzgado, De la redacción, Del ayuntamiento) y secreto (tesis copiada, empresa familiar con contratos públicos, amigo de la infancia en la red del puerto). Cada pasado cambia confianzas, apoyo, tesoro o corrupción de partida y da una **vieja amistad** con un líder (el juzgado, en su lugar, conoce el secreto de las Redes).
- **Fama:** Palabra, Mano, Limpieza y Cercanía (0–100, empiezan en 50). Con 65 o más: De palabra, Duro, Limpio, Cercano; con 35 o menos: Mentiroso, Conciliador, Comprador, Distante. Se mueve con promesas cumplidas o rotas, compromisos, el tono y los argumentos al hablar, acciones (rueda de prensa, publicar datos, investigar, pacto clandestino…), visitas y mítines, sobornos de la bandeja, chantajes y decisiones de los problemas de tu pasado. Una semana sin reuniones: Cercanía −3. Cada fuente cuenta una vez por reunión.
- **Salidas nuevas en las reuniones** (la IA solo las detecta; las reglas deciden): **promesa** (sin pagar hoy, compromiso a dos semanas; exige Palabra ≥ 55 o confianza ≥ 65, nunca a un Mentiroso; con Palabra ≥ 70, −10 %; cumplir: Palabra +6 y confianza +4; incumplir: Palabra −15, confianza −14 y portada), **amenaza** (creíble con Mano ≥ 60, 70 con las Redes: ceden al 60 % o con la versión menor del favor, confianza −8, radicales +5, Mano +6; si no te creen: confianza −4 y las Redes responden), **vieja amistad** (solo con tu amigo, una vez, confianza ≥ 40: a mitad o versión menor; a las dos semanas te pide que le devuelvas el favor).
- **La fama en lo que ya había:** Mentiroso pide 55 de confianza para el apoyo en votos; Comprador: los Medios empiezan cada reunión con −2; Limpio: chantajear cuesta el doble de Limpieza; Distante: los gestos no convencen; Cercano: Sindicatos y Protección Civil bajan su mínimo un 10 %.
- **Problemas de tu pasado:** 15 acontecimientos nuevos (`personal_events` en `events.json`): 2 por pasado (30 % de probabilidad cada semana desde la 2.ª, una vez cada uno), 4 de «tu viejo amigo te pide algo» y «Alguien pregunta por tu pasado» cuando el riesgo del secreto llega a 60 (confesar, negar o comprar el silencio). El riesgo sube 4 por semana (+6 si los Medios desconfían, +6 si lo negaste, solo +2 si compraste el silencio); a 100 sale solo con el golpe completo (y −15 de Palabra si lo negaste). Confesar desde MI FICHA: la mitad del golpe y Palabra +10.
- **El mundo te recuerda:** la ficha de la IA incluye tu nombre, pasado, fama y si te cree, te teme o te conoce; saludos según tu fama; titular PERFIL en el periódico al ganar o perder una etiqueta; bloque TU FAMA en el parte; app MI FICHA en el ordenador (fama con causas, palabra dada con botón Cumplir, secreto con su riesgo y botón Confesar); nota COMPROMISO en la mesa; «Así te recordará Valdoria» al final.
- **Equilibrio:** `sim_test` elige pasado y secreto al azar, promete a veces y cumple 2 de cada 3 compromisos: ~26 % de victorias al azar. Pruebas nuevas: `tests/fame_test.gd`, `tests/talk_test.gd`; capturas: `tests/shots_v27.gd`. Partidas guardadas de la v2.6 se siguen cargando.

## 11. Dirección artística

- Ilustración 2D editorial, con formas limpias y personajes expresivos.
- Paleta de color cálida y sobria: azul tinta, crema, terracota, verde apagado y dorado.
- Retratos de personajes con siluetas y rasgos legibles a tamaño pequeño.
- Mapa ficticio con regiones de color tenue, iconos y marcadores.
- Paneles y tarjetas con jerarquía clara, evitando una estética militar o excesivamente oscura.
- Animaciones cortas: entrada de noticias, selección de región, asentimiento o gesto de los personajes.

### Assets necesarios

1. Logotipo y emblema del país ficticio.
2. Mapa regional (una ilustración base y capas de regiones).
3. Retratos de 5 líderes de facción y 10 personajes secundarios.
4. Fondos del despacho, sala de reuniones, sala de prensa y parlamento.
5. Iconos de indicadores, eventos y facciones.
6. Elementos UI: botones, insignias, paneles, medidores.

## 11 bis. Dirección visual aplicada en la demo v0.3

Estilo elegido: **ilustrado tipo cómic o novela gráfica** (no pixel art). Todo el arte de la demo es vectorial (SVG) y está dibujado por código, sin archivos de imagen externos. Así funciona sin conexión y sirve como maqueta para que un ilustrador lo sustituya por arte final.

- **Recursos gráficos:** contornos de tinta, tramas de semitono, viñetas con sombra desplazada, titulares en mayúsculas gruesas y bocadillos de diálogo.
- **Personajes:** retratos de los 5 líderes y del presidente con 4 expresiones (satisfecho, reservado, hostil y sorprendido). La expresión depende de la confianza y reaccionan unos segundos tras cada propuesta. Todos tienen animación de respiración y parpadeo.
- **Escenas animadas:** las hay para los 14 imprevistos (lava y ceniza del volcán, edificios que tiemblan, ciudad que parpadea en el apagón, olas, llamas, sol abrasador, código cayendo, virus flotando, nube tóxica, cristales de litio, fuegos artificiales, trigo meciéndose y gráfica bursátil en caída) y para los acontecimientos políticos (periódico, manifestación, fábrica, mina, puerto, balanza de la justicia, plató de televisión, hemiciclo y vivienda).
- **Fondos:** despacho (con ventana de día o de noche), sala de reuniones con los cinco líderes sentados a la mesa, sala de prensa con flashes y hemiciclo de 100 escaños con la proyección de voto.
- **Mapa tipo cartel:** cinta con el título, rosa de los vientos, regiones con contorno de tinta y color según la intención de voto, y el volcán humeando cuando está en alerta.
- **Transiciones:** pantalla de título con skyline nocturno, entrada animada de cada pantalla, portada de periódico que gira al empezar cada semana («ÚLTIMA HORA» si hay emergencia) y hemiciclo que se llena escaño a escaño en la noche electoral.
- **Feedback:** números flotantes (+3 %, −15 M€) sobre los indicadores, monedas cuando entra dinero, temblor de pantalla en terremotos y erupciones, y apagado intermitente en los apagones.
- **Accesibilidad:** con `prefers-reduced-motion` activado, las animaciones se desactivan.

**Siguiente paso de arte:** sustituir los SVG por ilustraciones finales manteniendo los mismos huecos (retrato de 120×120, escena de 600×200 y fondo de 900×220) y las mismas expresiones.

## 12. Alcance explícitamente excluido del MVP

- Simulación económica macroeconómica detallada.
- Campañas militares o combate.
- Sistema electoral completo con circunscripciones (la v0.2 usa un reparto simple de 100 escaños en 3 regiones).
- Mundo multijugador.
- Voz generada, avatares parlantes o animación facial avanzada.
- Generación de imágenes en tiempo real.
- Simulación de redes criminales con procedimientos operativos reales.

El objetivo de excluirlos es que el primer prototipo pueda terminarse, probarse y ampliarse sin rehacer sus cimientos.
