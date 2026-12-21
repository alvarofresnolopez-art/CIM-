extends RefCounted
class_name GameState
## Motor de reglas de El Precio del Poder (v0.4).
## Única autoridad sobre los resultados: la interfaz solo llama a estos métodos.

const ELECTION_WEEK := 12
const ACTIONS := 3
const BANKRUPTCY := -150
const START_TREASURY := 60
const MAX_PC := 10
const EMERGENCY_CHANCE := 0.4
const WEEKLY_EXPENSES := 14
const SCHEMA := 5
const SAVE_PATH := "user://partida_v4.json"
const REGIONS := ["Norte", "Centro", "Sur"]
const METRIC_NAMES := {"economy": "Economía", "employment": "Empleo", "security": "Seguridad", "corruption": "Corrupción", "debt": "Deuda", "stability": "Estabilidad"}

const FACTION_DEFS := {
	"media": {"name": "Medios de comunicación", "short": "Medios", "leader": "Marcos Vidal", "role": "Director de prensa", "goal": "credibilidad y acceso a información", "trust": 45, "influence": 78, "tone": "desconfiado"},
	"unions": {"name": "Sindicatos", "short": "Sindicatos", "leader": "Antonio Reyes", "role": "Secretario sindical", "goal": "salarios y protección laboral", "trust": 58, "influence": 72, "tone": "firme"},
	"business": {"name": "Empresarios", "short": "Empresarios", "leader": "Clara Montes", "role": "Presidenta empresarial", "goal": "inversión y estabilidad regulatoria", "trust": 62, "influence": 80, "tone": "pragmática"},
	"parties": {"name": "Partidos políticos", "short": "Partidos", "leader": "Elena Soler", "role": "Portavoz parlamentaria", "goal": "votos e influencia legislativa", "trust": 50, "influence": 74, "tone": "calculadora"},
	"criminal": {"name": "Redes criminales ficticias", "short": "Redes", "leader": "Interlocutor anónimo", "role": "Representante clandestino", "goal": "evitar investigaciones y conservar influencia ilegal", "trust": 30, "influence": 42, "tone": "amenazante"}
}
const FACTION_ORDER := ["media", "unions", "business", "parties", "criminal"]

# [id, etiqueta, coste M€, efectos, cambio de confianza, mensaje, popularidad]
const ACTION_DEFS := {
	"media": [
		["briefing", "Convocar rueda de prensa", 1, {"stability": 1}, 6, "La rueda de prensa reduce parte de la incertidumbre.", {"all": 1, "Centro": 1}],
		["open_data", "Publicar datos y documentos", 2, {"corruption": -2}, 9, "La publicación de datos mejora la credibilidad.", {"all": 1}],
		["deny", "Rechazar preguntas", 0, {"stability": -1}, -8, "La negativa deteriora la relación con la prensa.", {"all": -1, "Centro": -2}]],
	"unions": [
		["agreement", "Abrir negociación salarial", 15, {"employment": 1}, 10, "Se abre una mesa de negociación. Baja la tensión, pero cuesta dinero.", {"all": 1}],
		["gradual", "Proponer calendario gradual", 4, {"stability": 2}, 5, "El calendario gradual permite continuar las conversaciones.", {}],
		["reject", "Rechazar la petición", 0, {"stability": -4}, -10, "El rechazo endurece la posición sindical.", {"all": -1}]],
	"business": [
		["investment", "Acordar marco de inversión", 10, {"economy": 3, "employment": 2}, 8, "El compromiso de inversión mejora la economía y el empleo.", {}],
		["tax_relief", "Ofrecer incentivos fiscales", 12, {"economy": 2, "corruption": 1}, 10, "Los incentivos agradan al sector, pero reducen la recaudación.", {"all": -1}],
		["regulate", "Reforzar regulación y controles", 3, {"corruption": -1, "economy": -1}, -5, "La regulación refuerza los controles.", {"all": 1}]],
	"parties": [
		["coalition", "Renegociar acuerdo de coalición", 6, {"stability": 5}, 9, "El acuerdo parlamentario refuerza la mayoría.", {}],
		["commission", "Crear comisión de seguimiento", 4, {"stability": 2}, 5, "La comisión aplaza el conflicto.", {}],
		["hardline", "Mantener la posición sin cambios", 0, {"stability": -4}, -9, "La firmeza conserva el discurso, pero debilita los puentes.", {"all": 1}]],
	"criminal": [
		["investigate", "Garantizar independencia de la investigación", 5, {"security": 5, "corruption": -3, "stability": -1}, -12, "Aumenta la presión a corto plazo, pero mejora la integridad institucional.", {"all": 1}],
		["pact", "Aceptar pacto clandestino ficticio", -25, {"security": -5, "corruption": 8}, 9, "Entra dinero opaco en las arcas y hay calma aparente. El riesgo de escándalo crece.", {}],
		["sanctions", "Aplicar sanciones y supervisión", 6, {"security": 3, "corruption": -2}, -10, "Las sanciones reducen el margen de la organización.", {"Sur": 1}]]
}
const RIVALS := {"unions": "business", "business": "unions", "media": "criminal", "criminal": "media"}
const INFLUENCE_SHIFT := {"pact": ["criminal", 6], "investigate": ["criminal", -6], "sanctions": ["criminal", -4], "tax_relief": ["business", 3], "regulate": ["business", -3], "agreement": ["unions", 3], "reject": ["unions", -2], "open_data": ["media", 2], "deny": ["media", 1], "coalition": ["parties", 2]}
const PROMISES := {
	"gradual": {"fid": "unions", "need": "agreement", "weeks": 3, "text": "cerrar un acuerdo salarial"},
	"commission": {"fid": "parties", "need": "coalition", "weeks": 3, "text": "renegociar el pacto de coalición"},
	"briefing": {"fid": "media", "need": "open_data", "weeks": 2, "text": "publicar los datos prometidos"},
	"sanctions": {"fid": "criminal", "need": "investigate", "weeks": 3, "text": "llevar la investigación hasta el final"}
}
const MOVES := {
	"unions": {"bad": ["Huelga general en el Norte", {"fx": {"economy": -2}, "reg": {"Norte": {"stability": -4, "support": -2}}}], "good": ["Los sindicatos firman la paz social", {"fx": {"stability": 2, "economy": 1}}]},
	"media": {"bad": ["Campaña mediática contra el gobierno", {"pop": {"Centro": -3, "all": -1}}], "good": ["Los medios destacan tu gestión", {"pop": {"all": 2, "Centro": 1}}]},
	"business": {"bad": ["Fuga de capitales", {"fx": {"economy": -2}, "treasury": -10}], "good": ["Los empresarios anuncian inversiones", {"fx": {"employment": 1, "economy": 1}, "treasury": 5}]},
	"parties": {"bad": ["Los partidos bloquean tus leyes", {"fx": {"stability": -3}, "pc": -1}], "good": ["Los partidos respaldan al gobierno", {"pc": 1, "fx": {"stability": 1}}]},
	"criminal": {"bad": ["Ola de intimidaciones en el Sur", {"fx": {"security": -3}, "reg": {"Sur": {"stability": -3, "support": -1}}}], "good": ["Las redes ofrecen «colaboración»", {"treasury": 10, "fx": {"corruption": 3}}]}
}
## Lo que convence (+) u ofende (-) a cada facción según el tipo de argumento
const ARG_NAMES := {"dinero": "dinero", "leyes": "leyes y reformas", "gestos": "gestos públicos", "cargos": "cargos y lealtad", "transparencia": "transparencia", "mano_dura": "mano dura", "patria": "el interés del país"}
const PREFS := {
	"business": {"dinero": 2, "leyes": 2, "mano_dura": 1, "gestos": -1, "transparencia": -1},
	"unions": {"gestos": 2, "dinero": 1, "patria": 1, "cargos": -1, "mano_dura": -2},
	"media": {"transparencia": 2, "gestos": 1, "cargos": -2, "mano_dura": -1, "dinero": -1},
	"parties": {"cargos": 2, "leyes": 1, "patria": 1, "gestos": -1},
	"criminal": {"dinero": 2, "cargos": 1, "mano_dura": -3, "transparencia": -2},
	"civil": {"mano_dura": 1, "dinero": 1, "gestos": 1, "patria": 1, "cargos": -1},
}
const ALLY_TRUST := 50
## Aliados naturales: quién puede interceder por quién
const ALLIES := {"unions": ["media", "parties"], "business": ["parties", "media"], "media": ["unions", "business"], "parties": ["business", "unions"], "criminal": ["business"]}
const RADICAL_START := {"media": 25, "unions": 40, "business": 30, "parties": 35, "criminal": 60}
const SECRETS := {
	"business": "dos filiales del grupo Montes evaden impuestos a través del puerto",
	"unions": "parte de los fondos de formación del sindicato se desvió a gastos internos",
	"media": "la cadena está en quiebra técnica y vive de la publicidad institucional",
	"parties": "la última campaña de su grupo se pagó con donaciones irregulares",
	"criminal": "un juez de Salinas cobra de la red desde hace años",
}
const ADVISORS := {"chief": "Marta Ruiz · Jefa de gabinete", "press": "Óscar Vidal · Asesor de comunicación", "money": "Luis Brea · Tesorero del partido", "field": "Nuria Campos · Coordinadora territorial"}

const LINES_UP := ["Esto sí es una propuesta seria.", "Bien. Podemos trabajar juntos.", "Lo tendremos en cuenta... a tu favor."]
const LINES_DOWN := ["¿Esto es todo lo que ofreces?", "Te arrepentirás de esta decisión.", "No olvidaremos esto."]

var rng := RandomNumberGenerator.new()
var region_defs: Dictionary = {}
var political_events: Array = []
var random_events: Array = []
var personal_events: Array = []

var seed_value := 0
var week := 1
var actions := ACTIONS
var over := false
var defeat: Dictionary = {}
var result: Dictionary = {}
var resolved := false
var treasury := float(START_TREASURY)
var pc := 2
var metrics: Dictionary = {}
var factions: Dictionary = {}
var regions: Dictionary = {}
var flags: Dictionary = {}
var recent: Array = []
var history: Array = []
var event: Dictionary = {}
var emergency: Dictionary = {}
var last_balance := 0
var memory: Dictionary = {}
var promises: Array = []
var moves: Array = []
var week_changes := ""
var last_reaction: Dictionary = {}
## Confianza ganada o perdida solo por el trato en las conversaciones, por facción y semana
var talk_used: Dictionary = {}
var _pre: Dictionary = {}
## Parte semanal: cada cambio de la semana con su causa
## Entrada: {"cause": texto, "who": "you" | "world", "d": [[clave, nombre, delta, unidad], ...]}
var ledger: Array = []
## Último parte cerrado: {"week", "entries", "totals"}
var last_report: Dictionary = {}
## Foto de los indicadores al empezar la semana (para comparar en el ordenador)
var week_start: Dictionary = {}
## Condiciones negociadas para la próxima decisión: {"fid", "price", "rel_mult", "note", "deferred", "fx", "pop", "pc"}
var deal: Dictionary = {}
## Pagos aplazados: {"amount", "due", "who", "from"}
var deferred: Array = []
## Facciones investigadas: fid -> semana del informe
var investigated: Dictionary = {}
var profiled: Dictionary = {}
## Riesgo de escándalo por chantajes (0..1)
var blackmail_risk := 0.0
## Correo del ordenador: {"id", "week", "from", "subject", "body", "kind", "read"}
var inbox: Array = []
## Mensajes de los asesores en el móvil: {"week", "from", "text", "urgent"}
var texts: Array = []
## Tope semanal de reacciones de terceros a los argumentos
var echo_used: Dictionary = {}

func _init() -> void:
	_load_data()
	new_game()

# ---------------- Datos ----------------
func _load_data() -> void:
	var ev := _read_json("res://data/events.json")
	var rg := _read_json("res://data/regions.json")
	political_events = ev.get("political_events", [])
	random_events = ev.get("random_events", [])
	personal_events = ev.get("personal_events", [])
	region_defs = rg.get("regions", {})

func _read_json(path: String) -> Dictionary:
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		push_error("No se pudo abrir " + path)
		return {}
	var data = JSON.parse_string(f.get_as_text())
	return data if data is Dictionary else {}

# ---------------- Partida nueva ----------------
func new_game(seed_in: int = 0) -> void:
	seed_value = seed_in if seed_in > 0 else randi_range(1, 900000000)
	rng.seed = seed_value
	week = 1
	talk_used = {}
	actions = ACTIONS
	over = false
	defeat = {}
	result = {}
	resolved = false
	treasury = START_TREASURY
	pc = 2
	metrics = {"economy": 51.0, "stability": 62.0, "corruption": 28.0, "employment": 58.0, "security": 60.0, "debt": 48.0}
	factions = {}
	for fid in FACTION_DEFS:
		factions[fid] = {"trust": float(FACTION_DEFS[fid].trust), "influence": float(FACTION_DEFS[fid].influence), "radical": float(RADICAL_START[fid]), "split": false}
	regions = {}
	for r in REGIONS:
		var d: Dictionary = region_defs[r]
		regions[r] = {"support": clampf(float(d.support) + rng.randi_range(-4, 4), 0, 100), "employment": clampf(float(d.employment) + rng.randi_range(-3, 3), 0, 100), "stability": float(d.stability)}
	flags = {}
	recent = []
	history = ["Comienza el mandato en la República de Valdoria. Elecciones en la semana %d." % ELECTION_WEEK]
	memory = {}
	for fid in FACTION_ORDER:
		memory[fid] = []
	promises = []
	moves = []
	week_changes = ""
	last_balance = 0
	last_reaction = {}
	ledger = []
	last_report = {}
	deal = {}
	deferred = []
	investigated = {}
	profiled = {}
	blackmail_risk = 0.0
	inbox = []
	texts = []
	echo_used = {}
	_v13_reset()
	_v15_reset()
	_personas_reset()
	_parties_reset()
	_tray_reset()
	_v27_reset()
	echoes = []
	streak = 0
	week_start = _full_snap()
	_new_week_events()
	_ledger_since(week_start, _event_cause(), "world")
	week_base = _full_snap()
	_weekly_comms()
	_mark_concerns()
	_new_goal()

# ---------------- Utilidades ----------------
func popularity() -> float:
	var tot := 0.0
	var w := 0.0
	for r in REGIONS:
		tot += regions[r].support * float(region_defs[r].population)
		w += float(region_defs[r].population)
	return tot / w

func weekly_income() -> int:
	var m := metrics
	return int(round(8 + m.economy * 0.25 + m.employment * 0.1 - m.debt * 0.12 + (6 if flags.get("lithium_income", false) else 0)))

func projected_seats() -> int:
	var s := 0
	for r in REGIONS:
		s += int(round(float(region_defs[r].population) * regions[r].support / 100.0))
	return s

func mood_of(fid: String) -> String:
	if not last_reaction.is_empty() and last_reaction.fid == fid and Time.get_ticks_msec() - int(last_reaction.t) < 5000:
		return "happy" if last_reaction.up else "angry"
	var t: float = factions[fid].trust
	return "happy" if t >= 60 else ("angry" if t < 35 else "neutral")

func log_line(text: String) -> void:
	history.push_front(text)
	if history.size() > 12:
		history.resize(12)

func remember(fid: String, text: String) -> void:
	var m: Array = memory[fid]
	m.push_front("Sem. %d: %s" % [week, text])
	if m.size() > 5:
		m.resize(5)

func faction_name(fid: String) -> String:
	if PARTIES.has(fid):
		return String(PARTIES[fid].name)
	return FACTION_DEFS[fid].name

# ---------------- Selección de acontecimientos ----------------
func _weighted_pick(list: Array, weight_fn: Callable) -> Dictionary:
	var ws: Array = []
	var total := 0.0
	for e in list:
		var w: float = weight_fn.call(e)
		ws.append(w)
		total += w
	if total <= 0:
		return {}
	var x := rng.randf() * total
	for i in list.size():
		x -= ws[i]
		if x <= 0:
			return list[i]
	return list[list.size() - 1]

func _political_weight(e: Dictionary) -> float:
	if e.id in recent:
		return 0.0
	var f := factions
	var m := metrics
	var w := 1.0
	match e.id:
		"labor_conflict":
			if f.unions.trust < 50: w += 1.5
			if m.employment < 50: w += 1.5
		"coalition_crisis":
			if f.parties.trust < 50: w += 1.5
		"public_integrity":
			if m.corruption > 40: w += 2
		"budget_vote":
			w = 0.0 if flags.get("budget_done", false) else (2.0 if week >= 3 else 0.0)
		"mine_closure":
			if regions.Norte.employment < 55: w += 1
		"port_smuggling":
			if f.criminal.influence > 40: w += 0.5
			if m.security < 45: w += 1
		"investment_offer":
			if m.economy < 45: w += 1
		"audio_leaked":
			if f.media.trust < 35: w += 1.5
	return w

func _random_weight(e: Dictionary) -> float:
	if flags.get("done_" + e.id, false) and e.id != "blackout" and e.id != "flood":
		return 0.0
	if e.id in recent:
		return 0.0
	var w := 1.0
	match e.id:
		"blackout":
			if flags.get("grid_upgraded", false): w = 0.1
		"flood":
			if flags.get("dikes_built", false): w = 0.1
		"volcano_alert":
			if flags.get("volcano_alert", false) or flags.get("done_eruption", false): w = 0.0
		"eruption":
			w = 5.0 if flags.get("volcano_alert", false) else 0.15
		"financial_crisis":
			if metrics.debt > 65: w += 1
	return w

func _new_week_events() -> void:
	var pe := _pick_personal()
	if pe.is_empty():
		pe = _weighted_pick(political_events, _political_weight)
	if pe.is_empty():
		pe = political_events[0]
	event = pe.duplicate(true)
	resolved = false
	if pe.id == "budget_vote":
		flags["budget_done"] = true
	recent.push_front(pe.id)
	emergency = {}
	var boost := 0.25 if flags.get("volcano_alert", false) and not flags.get("done_eruption", false) else 0.0
	if week >= 2 and rng.randf() < EMERGENCY_CHANCE + boost:
		var re := _weighted_pick(random_events, _random_weight)
		if not re.is_empty():
			var sev := 1.0
			if re.get("natural", false):
				sev = 0.7 + rng.randf() * 0.7
			emergency = re.duplicate(true)
			emergency["sev"] = sev
			emergency["resolved"] = false
			flags["done_" + re.id] = true
			recent.push_front(re.id)
			_apply_now(re, sev)
			var extra := ""
			if re.get("natural", false):
				extra = " (%s: %s)" % [re.get("severityLabel", "Gravedad"), severity_text(re, sev)]
			log_line("⚠ " + re.title + extra)
	if recent.size() > 6:
		recent.resize(6)
	log_line("Semana %d: %s" % [week, event.title])

func severity_text(e: Dictionary, sev: float) -> String:
	match e.id:
		"earthquake": return "%.1f" % (4.6 + sev * 1.7)
		"eruption": return str(int(round(1 + sev * 3)))
		"wildfire": return str(int(round(sev * 12)))
		"drought": return str(int(round(3 + sev * 5)))
		"flood": return "Rojo" if sev > 1.15 else ("Naranja" if sev > 0.9 else "Amarillo")
	return "%.1f" % sev

func _apply_now(e: Dictionary, sev: float) -> void:
	var now: Dictionary = e.get("now", {})
	var mult := sev
	if e.id == "eruption":
		if flags.get("evacuated", false):
			mult *= 0.5
		elif flags.get("volcano_alert", false):
			mult *= 1.2
			apply_pop({"Sur": -4})
			log_line("No se evacuó a tiempo: la erupción causa víctimas y una ola de indignación en el Sur.")
		flags["volcano_alert"] = false
	if now.has("fx"): apply_fx(_scale(now.fx, mult))
	if now.has("reg"): apply_reg(now.reg, mult)
	if now.has("treasury"): treasury += float(now.treasury)
	if now.has("flag"): flags[now.flag] = true

func _scale(o: Dictionary, k: float) -> Dictionary:
	var r := {}
	for key in o:
		r[key] = round(float(o[key]) * k)
	return r

# ---------------- Efectos ----------------
func apply_fx(fx: Dictionary) -> void:
	for k in fx:
		if metrics.has(k):
			metrics[k] = clampf(metrics[k] + float(fx[k]), 0, 100)
			if k == "employment" or k == "stability":
				for r in REGIONS:
					regions[r][k] = clampf(regions[r][k] + float(fx[k]), 0, 100)

func apply_pop(pop: Dictionary) -> void:
	for k in pop:
		if k == "all":
			for r in REGIONS:
				regions[r].support = clampf(regions[r].support + float(pop[k]), 0, 100)
		elif regions.has(k):
			regions[k].support = clampf(regions[k].support + float(pop[k]), 0, 100)

func apply_reg(reg: Dictionary, k: float = 1.0) -> void:
	for r in reg:
		if regions.has(r):
			for key in reg[r]:
				regions[r][key] = clampf(regions[r][key] + round(float(reg[r][key]) * k), 0, 100)

func apply_rel(rel: Dictionary) -> void:
	for fid in rel:
		if not factions.has(fid):
			continue
		# alas internas: los desplantes dan fuerza a los radicales y los acuerdos a los moderados
		var rv := float(rel[fid])
		var rad: float = float(factions[fid].get("radical", RADICAL_START.get(fid, 35)))
		rad += -rv * 0.6 if rv < 0 else -rv * 0.3
		factions[fid]["radical"] = clampf(rad, 0, 100)
		var v := float(rel[fid])
		factions[fid].trust = clampf(factions[fid].trust + v, 0, 100)
		for r in REGIONS:
			var aff: Dictionary = region_defs[r].affinity
			if aff.has(fid):
				var d: float = v * 0.3 * (float(aff[fid]) - 1.0) * (factions[fid].influence / 70.0)
				regions[r].support = clampf(regions[r].support + d, 0, 100)

func _apply_option(o: Dictionary, sev: float = 1.0) -> String:
	treasury -= int(deal.get("price", option_cost(o, sev)))
	apply_fx(o.get("fx", {}))
	apply_pop(o.get("pop", {}))
	apply_reg(o.get("reg", {}))
	apply_rel(_deal_rel(o.get("rel", {})))
	if o.has("pc"): pc = clampi(pc + int(o.pc), 0, MAX_PC)
	if o.has("flag"): flags[o.flag] = true
	var fm: Dictionary = o.get("fame", {})
	for f in fm:
		fame_change(String(f), float(fm[f]), "Decidiste: %s" % String(o.get("t", "")))
	match String(o.get("secret", "")):
		"confess": _confess_core()
		"deny":
			secret_state = "denied"
			log_line("Niegas lo que dicen de tu pasado.")
		"silence":
			secret_state = "silenced"
			secret_heat = maxf(0.0, secret_heat - 40.0)
	var msg: String = o.get("msg", "")
	if o.has("chance"):
		var ok: bool = rng.randf() < float(o.chance)
		var r: Dictionary = o.win if ok else o.lose
		apply_fx(r.get("fx", {}))
		apply_pop(r.get("pop", {}))
		apply_reg(r.get("reg", {}))
		apply_rel(r.get("rel", {}))
		if r.has("pc"): pc = clampi(pc + int(r.pc), 0, MAX_PC)
		msg = r.get("msg", msg)
	return msg

## Ajusta lo que gana la facción con la que se negoció según las condiciones del trato
func _deal_rel(rel: Dictionary) -> Dictionary:
	if deal.is_empty() or not deal.has("rel_mult"):
		return rel
	var out := rel.duplicate()
	var fid: String = deal.get("fid", "")
	if out.has(fid) and float(out[fid]) > 0:
		out[fid] = float(out[fid]) * float(deal.rel_mult)
	return out

## Aplica lo pactado aparte del precio (votos, deuda, favores…) y devuelve la nota para el registro
func _deal_extras() -> String:
	if deal.is_empty():
		return ""
	apply_fx(deal.get("fx", {}))
	apply_pop(deal.get("pop", {}))
	if deal.has("pc"):
		pc = clampi(pc + int(deal.pc), 0, MAX_PC)
	if deal.has("ask") and not PARTIES.has(String(deal.get("fid", ""))):
		apply_ask(String(deal.ask), int(deal.get("ask_level", 2)), String(deal.get("fid", "")))
	if deal.has("commit"):
		var cm: Dictionary = deal.commit
		add_commitment(String(deal.get("fid", "")), String(deal.get("who", "")), int(cm.amount), String(cm.ask), int(cm.level), String(cm.what))
	if int(deal.get("deferred", 0)) > 0:
		deferred.append({"amount": int(deal.deferred), "due": week + 2, "who": String(deal.get("who", "")), "from": week})
	var note: String = deal.get("note", "")
	deal = {}
	return note

func option_cost(o: Dictionary, sev: float = 1.0) -> int:
	return int(round(float(o.get("cost", 0)) * (sev if o.get("scale", false) else 1.0)))

func cost_tag(o: Dictionary, sev: float = 1.0) -> String:
	var parts: Array = []
	var c := option_cost(o, sev)
	if c > 0: parts.append("−%d M€" % c)
	if c < 0: parts.append("+%d M€" % -c)
	if o.has("pcNeed"): parts.append("%d CP" % int(o.pcNeed))
	elif int(o.get("pc", 0)) > 0: parts.append("+%d CP" % int(o.pc))
	if o.has("chance"): parts.append("%d%% éxito" % int(round(float(o.chance) * 100)))
	return " · ".join(parts)

# ---------------- Motivo de cada cambio ----------------
func _full_snap() -> Dictionary:
	var f := {}
	for k in factions: f[k] = factions[k].trust
	var r := {}
	for k in REGIONS: r[k] = regions[k].support
	return {"pop": popularity(), "tre": treasury, "pc": pc, "m": metrics.duplicate(), "f": f, "r": r}

func _diff_text(a: Dictionary, b: Dictionary) -> String:
	var out: Array = []
	var pairs: Array = [["Popularidad", b.pop - a.pop, "%"], ["Tesoro", b.tre - a.tre, " M€"], ["CP", b.pc - a.pc, ""]]
	for k in b.m: pairs.append([METRIC_NAMES[k], b.m[k] - a.m[k], ""])
	for k in b.f: pairs.append([FACTION_DEFS[k].short, b.f[k] - a.f[k], ""])
	for k in REGIONS: pairs.append(["Apoyo " + k, b.r[k] - a.r[k], ""])
	for p in pairs:
		var di := int(round(float(p[1])))
		if di != 0:
			out.append("%s %s%d%s" % [p[0], "+" if di > 0 else "", di, p[2]])
	return " · ".join(out)

## Lista de cambios entre dos fotos: [clave, nombre, delta entero, unidad]
func diff_list(a: Dictionary, b: Dictionary) -> Array:
	var out: Array = []
	if a.is_empty() or b.is_empty():
		return out
	var pairs: Array = [["pop", "Popularidad", b.pop - a.pop, "%"], ["tre", "Tesoro", b.tre - a.tre, " M€"], ["pc", "Capital político", b.pc - a.pc, ""]]
	for k in ["stability", "economy", "employment", "security", "corruption", "debt"]:
		if b.m.has(k) and a.m.has(k):
			pairs.append([k, METRIC_NAMES[k], b.m[k] - a.m[k], ""])
	for k in FACTION_ORDER:
		if b.f.has(k) and a.f.has(k):
			pairs.append(["f_" + k, "Confianza " + FACTION_DEFS[k].short, b.f[k] - a.f[k], ""])
	for k in REGIONS:
		if b.r.has(k) and a.r.has(k):
			pairs.append(["r_" + k, "Apoyo " + k, b.r[k] - a.r[k], "%"])
	for p in pairs:
		var di := int(round(float(p[2])))
		if di != 0:
			out.append([p[0], p[1], di, p[3]])
	return out

func current_snap() -> Dictionary:
	return _full_snap()

## Apunta en el parte lo que ha cambiado desde la foto «a»
func _ledger_since(a: Dictionary, cause: String, who: String) -> void:
	var d := diff_list(a, _full_snap())
	if d.is_empty() or cause == "":
		return
	ledger.append({"cause": cause, "who": who, "d": d})

func _event_cause() -> String:
	if emergency.is_empty():
		return ""
	return "Imprevisto: " + String(emergency.title)

func _begin() -> void:
	_pre = _full_snap()

func _finish() -> String:
	var d := ""
	if not _pre.is_empty():
		d = _diff_text(_pre, _full_snap())
		var cause: String = String(history[0]) if not history.is_empty() else "Decisión del gobierno"
		_ledger_since(_pre, cause, "you")
	_pre = {}
	if d != "" and not history.is_empty():
		history[0] = String(history[0]) + " ⟶ " + d
	check_defeat()
	return d

func _spend() -> bool:
	if over or actions <= 0:
		return false
	_begin()
	actions -= 1
	return true

# ---------------- Acciones del jugador ----------------
## Todas devuelven {ok, msg, diff}
func resolve_event(i: int) -> Dictionary:
	if resolved or event.is_empty():
		return {"ok": false, "msg": "Ya está resuelto."}
	var c: Dictionary = event.choices[i]
	if c.has("pcNeed") and pc < int(c.pcNeed):
		return {"ok": false, "msg": "No tienes capital político suficiente."}
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	var msg := _apply_option(c)
	resolved = true
	_echo_decision(c, String(event.get("title", "el asunto de la semana")))
	var note := _deal_extras()
	log_line(msg + ((" (" + note + ")") if note != "" else ""))
	return {"ok": true, "msg": msg, "diff": _finish()}

func resolve_emergency(i: int) -> Dictionary:
	if emergency.is_empty() or emergency.resolved:
		return {"ok": false, "msg": ""}
	var c: Dictionary = emergency.choices[i]
	if c.has("pcNeed") and pc < int(c.pcNeed):
		return {"ok": false, "msg": "No tienes capital político suficiente."}
	_begin()
	var msg := _apply_option(c, emergency.sev)
	emergency.resolved = true
	_echo_decision(c, String(emergency.get("title", "la emergencia")))
	var note := _deal_extras()
	log_line("Emergencia: " + msg + ((" (" + note + ")") if note != "" else ""))
	return {"ok": true, "msg": msg, "diff": _finish()}

func do_action(fid: String, aid: String) -> Dictionary:
	var a: Array = []
	for x in ACTION_DEFS[fid]:
		if x[0] == aid: a = x
	if a.is_empty():
		return {"ok": false, "msg": "Acción no disponible"}
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	treasury -= int(deal.get("price", a[2]))
	apply_fx(a[3])
	apply_pop(a[6])
	var rv: float = float(a[4]) * (float(deal.get("rel_mult", 1.0)) if a[4] > 0 else 1.0)
	apply_rel({fid: rv})
	_rivalry(fid, a[4])
	_influence_shift(aid)
	var note := _deal_extras()
	log_line("%s: %s" % [faction_name(fid), a[5]] + ((" (" + note + ")") if note != "" else ""))
	_promise_hooks(fid, aid)
	if FAME_ACTION.has(aid):
		fame_change(String(FAME_ACTION[aid][0]), float(FAME_ACTION[aid][1]), action_label(fid, aid))
	_set_reaction(fid, a[4] >= 0)
	return {"ok": true, "msg": a[5], "diff": _finish(), "line": last_reaction.text}

## Efecto del tono de una conversación (no gasta acciones). Tope de ±6 por facción y semana.
func talk_effect(fid: String, delta: int) -> int:
	if not over and PARTIES.has(fid) and delta != 0:
		var used0: int = int(talk_used.get(fid, 0))
		var allowed0: int = clampi(used0 + delta, -6, 6) - used0
		talk_used[fid] = used0 + allowed0
		party_change(fid, allowed0)
		return allowed0
	if over or not factions.has(fid) or delta == 0:
		return 0
	var used: int = int(talk_used.get(fid, 0))
	var allowed: int = clampi(used + delta, -6, 6) - used
	if allowed == 0:
		return 0
	talk_used[fid] = used + allowed
	var before := _full_snap()
	factions[fid].trust = clampf(factions[fid].trust + allowed, 0, 100)
	_ledger_since(before, "Tu tono al hablar con %s" % faction_name(fid), "you")
	if allowed <= -3:
		remember(fid, "Le ofendió el tono del presidente en una reunión.")
	elif allowed >= 3:
		remember(fid, "Valoró el trato respetuoso del presidente.")
	return allowed

func ask_favor(fid: String) -> Dictionary:
	if pc < 2:
		return {"ok": false, "msg": "Necesitas 2 puntos de capital político."}
	_begin()
	pc -= 2
	apply_rel({fid: 12})
	remember(fid, "Te hizo un favor. Esperará algo a cambio.")
	log_line("%s: cobras un favor pendiente." % faction_name(fid))
	_set_reaction(fid, true)
	return {"ok": true, "msg": "Favor cobrado", "diff": _finish(), "line": last_reaction.text}

func emergency_credit() -> Dictionary:
	if pc < 3:
		return {"ok": false, "msg": "Necesitas 3 puntos de capital político."}
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	pc -= 3
	treasury += 40
	apply_fx({"debt": 4})
	apply_rel({"parties": -2})
	log_line("El Parlamento aprueba un crédito extraordinario de 40 M€. La deuda sube.")
	return {"ok": true, "msg": "Crédito aprobado", "diff": _finish()}

func confidence_vote() -> Dictionary:
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	var ok: bool = rng.randf() < factions.parties.trust / 100.0
	if ok:
		pc = clampi(pc + 2, 0, MAX_PC)
		apply_fx({"stability": 4})
		log_line("Ganas la cuestión de confianza. Sales reforzado.")
	else:
		apply_fx({"stability": -6})
		apply_pop({"all": -3})
		apply_rel({"parties": -5})
		log_line("Pierdes la cuestión de confianza. El gobierno queda tocado.")
	return {"ok": true, "msg": "Cuestión de confianza ganada" if ok else "Cuestión de confianza perdida", "diff": _finish()}

func visit_region(r: String) -> Dictionary:
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	treasury -= 5
	var gain := 3
	if not emergency.is_empty() and (emergency.region == r or emergency.region == "all"):
		gain += 2
	apply_pop({r: gain})
	apply_reg({r: {"stability": 1}})
	log_line("Visitas la región %s. Apoyo local +%d." % [r, gain])
	fame_change("cercania", 4, "Visitaste %s" % REGION_ART.get(r, r), "visita" + r)
	return {"ok": true, "msg": "Visita realizada", "diff": _finish()}

func invest_region(r: String) -> Dictionary:
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	treasury -= 30
	apply_reg({r: {"employment": 4, "support": 2}})
	apply_fx({"economy": 1})
	log_line("Plan de inversión en %s: más empleo y apoyo local." % r)
	return {"ok": true, "msg": "Inversión aprobada", "diff": _finish()}

func _has_any(t: String, words: Array) -> bool:
	for w in words:
		if t.contains(w):
			return true
	return false

func interpret(fid: String, text: String) -> String:
	var t := text.to_lower()
	if t.strip_edges().length() < 3:
		return ""
	match fid:
		"media": return "open_data" if _has_any(t, ["dato", "transpar", "document"]) else ("briefing" if _has_any(t, ["rueda", "entrevista", "comparec"]) else "deny")
		"unions": return "reject" if _has_any(t, ["rechaz", "no voy"]) else ("gradual" if _has_any(t, ["gradual", "calendario"]) else "agreement")
		"business": return "tax_relief" if _has_any(t, ["impuesto", "incentivo", "fiscal"]) else ("regulate" if _has_any(t, ["regular", "control"]) else "investment")
		"parties": return "commission" if _has_any(t, ["comisión", "comision"]) else ("hardline" if _has_any(t, ["sin cambios", "imponer"]) else "coalition")
	return "pact" if _has_any(t, ["pacto", "acuerdo secreto"]) else ("sanctions" if _has_any(t, ["sanci", "supervisi"]) else "investigate")

func action_label(fid: String, aid: String) -> String:
	for x in ACTION_DEFS[fid]:
		if x[0] == aid: return x[1]
	return aid

func _set_reaction(fid: String, up: bool) -> void:
	var arr: Array = LINES_UP if up else LINES_DOWN
	last_reaction = {"fid": fid, "up": up, "text": arr[rng.randi_range(0, arr.size() - 1)], "t": Time.get_ticks_msec()}

func _rivalry(fid: String, v: float) -> void:
	if RIVALS.has(fid) and v > 0:
		var r: String = RIVALS[fid]
		apply_rel({r: -round(v * 0.35)})
		remember(r, "Le molestó que favorecieras a %s." % faction_name(fid).to_lower())

func _influence_shift(aid: String) -> void:
	if INFLUENCE_SHIFT.has(aid):
		var x: Array = INFLUENCE_SHIFT[aid]
		factions[x[0]].influence = clampf(factions[x[0]].influence + x[1], 0, 100)

func _promise_hooks(fid: String, aid: String) -> void:
	var kept: Dictionary = {}
	for p in promises:
		if p.fid == fid and p.need == aid:
			kept = p
	if not kept.is_empty():
		promises.erase(kept)
		apply_rel({fid: 6})
		pc = clampi(pc + 1, 0, MAX_PC)
		remember(fid, "Cumpliste tu promesa: %s." % kept.text)
		fame_change("palabra", 8, "Cumpliste tu promesa: %s" % kept.text)
		log_line("Promesa cumplida con %s: +1 CP." % faction_name(fid))
	var pr: Dictionary = PROMISES.get(aid, {})
	var exists := false
	for p in promises:
		if not pr.is_empty() and p.fid == fid and p.need == pr.need:
			exists = true
	if not pr.is_empty() and pr.fid == fid and not exists:
		promises.append({"fid": fid, "need": pr.need, "text": pr.text, "due": week + int(pr.weeks)})
		remember(fid, "Prometiste %s antes de la semana %d." % [pr.text, week + int(pr.weeks)])
	elif kept.is_empty():
		remember(fid, action_label(fid, aid) + ".")
	if aid == "pact":
		flags["criminal_pact"] = true

# ---------------- Derrotas y elecciones ----------------
func check_defeat() -> bool:
	if over:
		return true
	var d: Array = []
	if treasury <= BANKRUPTCY:
		d = ["Quiebra del Estado", "El déficit supera los %d M€. Los mercados cierran el grifo y el gobierno cae." % -BANKRUPTCY]
	elif metrics.corruption >= 90:
		d = ["Escándalo de corrupción", "Una investigación destapa la red de corrupción del gobierno. Dimisión inmediata."]
	elif metrics.stability <= 10:
		d = ["Revuelta social", "El país es ingobernable. Las protestas obligan a convocar elecciones anticipadas sin ti."]
	elif factions.parties.trust <= 15:
		d = ["Moción de censura", "Los partidos retiran su apoyo y aprueban una moción de censura."]
	if not d.is_empty():
		over = true
		defeat = {"title": d[0], "text": d[1]}
		log_line("DERROTA: " + d[0])
		return true
	return false

func _run_elections() -> void:
	var res: Array = []
	var seats := 0
	for r in REGIONS:
		var vote := clampf(regions[r].support + rng.randf() * 6 - 3, 0, 100)
		var s := int(round(float(region_defs[r].population) * vote / 100.0))
		seats += s
		res.append({"r": r, "vote": vote, "seats": s, "total": int(region_defs[r].population)})
	var win := false
	var verdict := ""
	var bloc := bloc_seats(seats)
	var partners: Array = []
	for p in pacts:
		partners.append(String(PARTIES[p].name))
	if seats >= 51:
		win = true
		verdict = "¡Mayoría absoluta! Valdoria te concede un segundo mandato."
	elif bloc >= 51:
		win = true
		verdict = "Sin mayoría propia, pero con tus socios (%s) sumas %d escaños y formas gobierno." % [", ".join(partners), bloc]
	elif seats >= 45 and factions.parties.trust >= 55:
		win = true
		verdict = "Sin mayoría propia, pero tu buena relación con los partidos te permite formar coalición."
	elif seats >= 45:
		verdict = "Te quedas cerca, pero los partidos no confían en ti para formar coalición. Pasas a la oposición."
	else:
		verdict = "Derrota electoral. La ciudadanía elige un cambio de gobierno."
	result = {"res": res, "seats": seats, "win": win, "verdict": verdict}
	over = true
	log_line("Elecciones: %d escaños de 100. %s" % [seats, verdict])

# ---------------- Fin de semana ----------------
func _check_promises() -> void:
	for p in promises.duplicate():
		if week >= int(p.due):
			apply_rel({p.fid: -12})
			apply_pop({"all": -1})
			remember(p.fid, "Incumpliste tu promesa: %s. No lo olvidará." % p.text)
			fame_change("palabra", -12, "Incumpliste tu promesa: %s" % p.text)
			moves.append({"fid": p.fid, "hostile": true, "text": "%s denuncia que incumpliste tu promesa de %s." % [faction_name(p.fid), p.text]})
			# la prensa lo publica y el resto toma nota
			var others := {}
			for o in FACTION_ORDER:
				if o != p.fid:
					others[o] = -3
			apply_rel(others)
			apply_pop({"Centro": -1})
			moves.append({"fid": "media", "hostile": true, "text": "PORTADA: «El presidente no cumple su palabra». Las demás facciones desconfían."})
			log_line("Promesa incumplida con %s. La prensa lo publica y las demás facciones desconfían." % faction_name(p.fid))
			promises.erase(p)

func _faction_moves() -> void:
	var hostile := 0
	var friendly := 0
	for fid in FACTION_ORDER:
		var f: Dictionary = factions[fid]
		var kind := ""
		var why := ""
		var dw: float = float(f.trust) - float(week_start.get("f", {}).get(fid, f.trust))
		if f.trust < 35 and f.influence >= 40 and hostile < 1 and rng.randf() < 0.55:
			kind = "bad"
		elif f.trust >= 70 and friendly < 1 and rng.randf() < 0.45:
			kind = "good"
		elif dw <= -REACT_DELTA and hostile < 2 and rng.randf() < 0.7:
			kind = "bad"
			why = " (responden a cómo les trataste esta semana)"
		elif dw >= REACT_DELTA and f.trust >= 45 and friendly < 2 and rng.randf() < 0.7:
			kind = "good"
			why = " (agradecen lo que hiciste esta semana)"
		if fid == "criminal" and kind == "good" and not flags.get("criminal_pact", false):
			kind = ""
		if flags.get("criminal_pact", false) and fid == "criminal" and kind == "" and rng.randf() < 0.25:
			kind = "bad"
			moves.append({"fid": fid, "hostile": true, "text": "Chantaje: las redes amenazan con airear vuestro pacto."})
		if kind == "":
			continue
		var mv: Array = MOVES[fid][kind]
		var e: Dictionary = mv[1]
		apply_fx(e.get("fx", {}))
		apply_pop(e.get("pop", {}))
		apply_reg(e.get("reg", {}))
		treasury += float(e.get("treasury", 0))
		pc = clampi(pc + int(e.get("pc", 0)), 0, MAX_PC)
		if kind == "bad":
			hostile += 1
		else:
			friendly += 1
		moves.append({"fid": fid, "hostile": kind == "bad", "text": String(mv[0]) + why})
		log_line("%s: %s." % [faction_name(fid), mv[0]])
		remember(fid, ("Actuó contra ti: " if kind == "bad" else "Te apoyó: ") + String(mv[0]).to_lower() + ".")

## Devuelve el balance semanal del tesoro
func next_week() -> int:
	if over:
		return 0
	var seg := _full_snap()
	if not resolved:
		apply_fx({"stability": -2})
		apply_pop({"all": -1})
		log_line("El gobierno deja el acontecimiento sin resolver; aumenta la incertidumbre.")
		_ledger_since(seg, "No resolviste «%s»" % String(event.get("title", "el asunto de la semana")), "you")
	if not emergency.is_empty() and not emergency.resolved:
		seg = _full_snap()
		var r: String = emergency.region
		apply_pop({"all": -3} if r == "all" else {r: -5})
		apply_fx({"stability": -3})
		log_line("No respondiste a «%s». La ciudadanía se siente abandonada." % emergency.title)
		_ledger_since(seg, "No atendiste «%s»" % String(emergency.title), "you")
	_pre = _full_snap()
	talk_used = {}
	moves = []
	_apply_echoes()
	seg = _full_snap()
	_check_promises()
	_ledger_since(seg, "Promesas incumplidas", "you")
	seg = _full_snap()
	_v27_week()
	_ledger_since(seg, "Tu palabra y tu pasado", "you")
	seg = _full_snap()
	var n_moves := moves.size()
	_faction_moves()
	var mv_txt: Array = []
	for i in range(n_moves, moves.size()):
		mv_txt.append(String(moves[i].text))
	_ledger_since(seg, "Las facciones mueven ficha: " + "; ".join(mv_txt) if not mv_txt.is_empty() else "Movimientos de las facciones", "world")
	_check_splits()
	if blackmail_risk > 0.0:
		seg = _full_snap()
		if rng.randf() < blackmail_risk:
			apply_fx({"corruption": 8, "stability": -3})
			apply_pop({"all": -4})
			moves.append({"fid": "media", "hostile": true, "text": "ESCÁNDALO: se filtra que el gobierno chantajea a sus rivales"})
			log_line("Estalla el escándalo de los chantajes.")
			blackmail_risk = 0.0
			_ledger_since(seg, "Escándalo: se descubre que chantajeaste a una facción", "you")
		else:
			blackmail_risk = maxf(0.0, blackmail_risk - 0.1)
	for p in deferred.duplicate():
		if week >= int(p.due):
			seg = _full_snap()
			treasury -= int(p.amount)
			apply_fx({"debt": 1})
			deferred.erase(p)
			log_line("Vence el pago aplazado a %s: %d M€." % [String(p.who), int(p.amount)])
			_ledger_since(seg, "Vence el pago aplazado a %s (acordado en la semana %d)" % [String(p.who), int(p.get("from", week))], "you")
	seg = _full_snap()
	var balance := weekly_income() - WEEKLY_EXPENSES
	treasury += balance
	last_balance = balance
	if treasury < 0:
		apply_fx({"debt": 2})
		treasury -= 3
		log_line("Déficit: pagas intereses y sube la deuda.")
	_ledger_since(seg, "Ingresos y gastos fijos del Estado" + (" (con intereses por déficit)" if treasury < 0 else ""), "world")
	_apply_laws()
	_apply_fiscal()
	_apply_pacts()
	_judge_concerns()
	_judge_goal()
	_judge_tray()
	seg = _full_snap()
	var m := metrics
	if m.economy < 35: apply_fx({"employment": -1})
	if m.corruption > 60:
		apply_fx({"stability": -1})
		apply_pop({"all": -1})
	if m.debt > 75: apply_fx({"economy": -1})
	if m.corruption > 45:
		for r in REGIONS:
			if float(region_defs[r].crime) > 1:
				apply_reg({r: {"stability": -1}})
	for r in REGIONS:
		var g: Dictionary = regions[r]
		g.support = clampf(g.support - 1.5, 0, 100)
		if g.employment < 45: g.support = clampf(g.support - 1, 0, 100)
		if g.stability < 40: g.support = clampf(g.support - 1, 0, 100)
	_ledger_since(seg, "Desgaste del gobierno y situación del país", "world")
	seg = _full_snap()
	var gain := 0
	if popularity() >= 50: gain += 1
	if factions.parties.trust >= 60: gain += 1
	pc = clampi(pc + gain, 0, MAX_PC)
	_ledger_since(seg, "Capital político ganado por tu popularidad y tus apoyos", "world")
	var regs := _region_reactions()
	var grade := _grade_week()
	week_changes = _diff_text(_pre, _full_snap())
	_pre = {}
	last_report = {"week": week, "entries": ledger.duplicate(true), "totals": diff_list(week_start, _full_snap()),
		"grade": grade, "streak": streak, "regions": regs, "top": _top_entry(true), "worst": _top_entry(false), "next": _coming_next(), "poll": [int(round(float(week_start.get("pop", popularity())))), int(round(popularity()))], "fame": fame_report.duplicate(true), "fame_news": fame_news.duplicate(true)}
	ledger = []
	if check_defeat():
		return balance
	if week >= ELECTION_WEEK:
		_run_elections()
		return balance
	week += 1
	actions = ACTIONS
	week_start = _full_snap()
	echo_used = {}
	_tray_new_week()
	_new_week_events()
	_ledger_since(week_start, _event_cause(), "world")
	week_base = _full_snap()
	_weekly_comms()
	_mark_concerns()
	_new_goal()
	check_defeat()
	return balance

func warnings() -> Array:
	var w: Array = []
	if treasury < 0: w.append("Tesoro en números rojos. Quiebra a %d M€." % BANKRUPTCY)
	if metrics.corruption >= 70: w.append("Corrupción muy alta: un escándalo puede tumbar al gobierno (90).")
	if metrics.stability <= 25: w.append("Estabilidad crítica: riesgo de revuelta (10).")
	if factions.parties.trust <= 25: w.append("Los partidos amenazan con una moción de censura (15).")
	for fid in FACTION_ORDER:
		if float(factions[fid].get("radical", 0)) >= 65 and not factions[fid].get("split", false):
			w.append("El ala radical de %s gana fuerza: riesgo de escisión." % FACTION_DEFS[fid].short)
	if blackmail_risk > 0:
		w.append("Hay un chantaje en marcha: puede estallar un escándalo.")
	for p in deferred:
		w.append("Pago aplazado de %d M€ a %s en la semana %d." % [int(p.amount), String(p.who), int(p.due)])
	for p in promises:
		w.append("Promesa a %s: %s antes de la semana %d." % [faction_name(p.fid), p.text, int(p.due)])
	if flags.get("volcano_alert", false) and not flags.get("done_eruption", false):
		w.append("Volcán Tizón en alerta. " + ("Los pueblos están evacuados." if flags.get("evacuated", false) else "Los pueblos siguen habitados."))
	return w

# ---------------- Guardado ----------------
func to_dict() -> Dictionary:
	return {"schema_version": SCHEMA, "seed": seed_value, "rng_state": str(rng.state), "week": week, "actions": actions, "over": over, "defeat": defeat, "result": result, "resolved": resolved, "treasury": treasury, "pc": pc, "metrics": metrics, "factions": factions, "regions": regions, "flags": flags, "recent": recent, "history": history, "event": event, "emergency": emergency, "last_balance": last_balance, "memory": memory, "promises": promises, "week_changes": week_changes, "talk_used": talk_used, "ledger": ledger, "last_report": last_report, "week_start": week_start, "deferred": deferred, "investigated": investigated, "profiled": profiled, "blackmail_risk": blackmail_risk, "inbox": inbox, "texts": texts, "v13": v13_dict(), "v15": v15_dict(), "personas": persona_dict(), "parties": parties_dict(), "tray": tray_dict(), "v22": v22_dict(), "v27": v27_dict()}

func save_game() -> bool:
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(to_dict(), "", false, true))
	return true

func has_save() -> bool:
	return FileAccess.file_exists(SAVE_PATH)

func load_game() -> bool:
	if not has_save():
		return false
	var f := FileAccess.open(SAVE_PATH, FileAccess.READ)
	var d = JSON.parse_string(f.get_as_text())
	if not d is Dictionary or not [4, SCHEMA].has(int(d.get("schema_version", 0))):
		return false
	# Validación básica de tipos: nunca se ejecuta nada del archivo
	for key in ["metrics", "factions", "regions", "flags", "event", "memory"]:
		if not d.get(key) is Dictionary:
			return false
	seed_value = int(d.seed)
	rng.seed = seed_value
	rng.state = int(String(d.rng_state))
	week = int(d.week)
	actions = int(d.actions)
	over = bool(d.over)
	defeat = d.defeat
	result = d.result
	resolved = bool(d.resolved)
	treasury = float(d.treasury)
	pc = int(d.pc)
	metrics = d.metrics
	factions = d.factions
	regions = d.regions
	flags = d.flags
	recent = d.recent
	history = d.history
	event = d.event
	emergency = d.emergency
	last_balance = int(d.last_balance)
	memory = d.memory
	promises = d.promises
	week_changes = String(d.week_changes)
	talk_used = d.get("talk_used", {}) if d.get("talk_used", {}) is Dictionary else {}
	ledger = d.get("ledger", []) if d.get("ledger", []) is Array else []
	last_report = d.get("last_report", {}) if d.get("last_report", {}) is Dictionary else {}
	week_start = d.get("week_start", {}) if d.get("week_start", {}) is Dictionary else {}
	if week_start.is_empty():
		week_start = _full_snap()
	deferred = d.get("deferred", []) if d.get("deferred", []) is Array else []
	deal = {}
	investigated = d.get("investigated", {}) if d.get("investigated", {}) is Dictionary else {}
	profiled = d.get("profiled", {}) if d.get("profiled", {}) is Dictionary else {}
	blackmail_risk = float(d.get("blackmail_risk", 0.0))
	inbox = d.get("inbox", []) if d.get("inbox", []) is Array else []
	texts = d.get("texts", []) if d.get("texts", []) is Array else []
	echo_used = {}
	v13_load(d.get("v13", {}) if d.get("v13", {}) is Dictionary else {})
	v15_load(d.get("v15", {}) if d.get("v15", {}) is Dictionary else {})
	if ask_plan.is_empty():
		_v15_reset()
	persona_load(d.get("personas", {}))
	if personas.is_empty():
		_personas_reset()
	parties_load(d.get("parties", {}))
	tray_load(d.get("tray", {}))
	v22_load(d.get("v22", {}))
	v27_load(d.get("v27", {}))
	for fid in factions:
		if not factions[fid].has("radical"):
			factions[fid]["radical"] = float(RADICAL_START.get(fid, 35))
			factions[fid]["split"] = false
	moves = []
	last_reaction = {}
	return true


# ---------------- Facciones v1.0 ----------------
## Escisiones: si el ala radical domina y la facción no confía en ti, se rompe
func _check_splits() -> void:
	for fid in FACTION_ORDER:
		var f: Dictionary = factions[fid]
		if f.get("split", false):
			continue
		if float(f.get("radical", 0)) >= 75 and float(f.trust) < 35:
			var seg := _full_snap()
			f["split"] = true
			f["radical"] = 30.0
			f.influence = clampf(float(f.influence) - 15, 0, 100)
			apply_fx({"stability": -3})
			moves.append({"fid": fid, "hostile": true, "text": "El ala radical de %s se escinde y monta su propio frente" % FACTION_DEFS[fid].short})
			log_line("Escisión: el ala radical de %s rompe con la dirección." % FACTION_DEFS[fid].short)
			remember(fid, "Su ala radical se escindió. La dirección moderada está más débil.")
			_ledger_since(seg, "Escisión del ala radical de %s" % FACTION_DEFS[fid].short, "world")

## Argumentos: qué le convence u ofende a quien escucha y a terceros
func argument_effect(fid: String, cats: Array, public: bool) -> Dictionary:
	if fame_label("cercania") == "Distante" and cats.has("gestos"):
		cats = cats.duplicate()
		cats.erase("gestos")
	var prefs: Dictionary = PREFS.get(fid, PARTIES.get(fid, {}).get("prefs", {}))
	var score := 0
	var liked: Array = []
	var hated: Array = []
	var mot: String = String(MOTIVES.get(String(persona(fid).get("motive", "")), {}).get("arg", ""))
	for c in cats:
		var w: int = int(prefs.get(c, 0))
		if c == mot:
			w = maxi(w, 0) + 1
		score += w
		if w > 0:
			liked.append(ARG_NAMES.get(c, c))
		elif w < 0:
			hated.append(ARG_NAMES.get(c, c))
	score = clampi(score, -4, 4)
	var echoes: Array = []
	if over:
		return {"score": score, "liked": liked, "hated": hated, "echoes": echoes}
	var names: Array = []
	for c in cats:
		names.append(ARG_NAMES.get(c, c))
	for o in FACTION_ORDER:
		if o == fid or cats.is_empty():
			continue
		if not public and RIVALS.get(fid, "") != o:
			continue
		var op: Dictionary = PREFS.get(o, {})
		var ws := 0
		for c in cats:
			ws += int(op.get(c, 0))
		if ws < 0 and int(echo_used.get(o, 0)) > -3:
			var before := _full_snap()
			factions[o].trust = clampf(factions[o].trust - 1, 0, 100)
			echo_used[o] = int(echo_used.get(o, 0)) - 1
			_ledger_since(before, "A %s le molestan tus argumentos (%s)" % [FACTION_DEFS[o].short, ", ".join(names)], "you")
			echoes.append(FACTION_DEFS[o].short)
	return {"score": score, "liked": liked, "hated": hated, "echoes": echoes}

## Investigar a una facción: informe con lo que la mueve y un secreto
func investigate(fid: String) -> Dictionary:
	if not FACTION_DEFS.has(fid):
		return {"ok": false, "msg": ""}
	if investigated.has(fid):
		return {"ok": false, "msg": "Ya tienes un informe sobre %s." % FACTION_DEFS[fid].short}
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	treasury -= 8
	investigated[fid] = week
	log_line("Encargas un informe reservado sobre %s." % FACTION_DEFS[fid].short)
	inbox.push_front({"id": "inv_%s_%d" % [fid, week], "week": week, "from": "Unidad de análisis", "subject": "Informe reservado: " + FACTION_DEFS[fid].short, "kind": "informe", "read": false, "fid": fid, "body": report_text(fid)})
	return {"ok": true, "msg": "Informe encargado. Lo tienes en el correo del ordenador.", "diff": _finish()}

func prefs_text(fid: String) -> String:
	var likes: Array = []
	var hates: Array = []
	var p: Dictionary = PREFS.get(fid, PARTIES.get(fid, {}).get("prefs", {})).duplicate()
	var mot: String = String(MOTIVES.get(String(persona(fid).get("motive", "")), {}).get("arg", ""))
	if mot != "":
		p[mot] = maxi(int(p.get(mot, 0)), 0) + 1
	for c in p:
		if int(p[c]) > 0:
			likes.append(ARG_NAMES[c])
		elif int(p[c]) < 0:
			hates.append(ARG_NAMES[c])
	return "Le convence: %s. Le ofende: %s." % [", ".join(likes), ", ".join(hates) if not hates.is_empty() else "poca cosa"]

func report_text(fid: String) -> String:
	var f: Dictionary = factions[fid]
	var rad := int(round(float(f.get("radical", 0))))
	return "%s\n\n%s\n\nAlas internas: moderados %d %%, radicales %d %%.\nEn una negociación, ahora mismo no bajarían de un %d %% del precio que pidan.\n\nSECRETO: %s.\nPuedes usarlo para presionar en una negociación, pero si se sabe que chantajeas, habrá escándalo." % [prefs_text(fid), persona_report(fid), 100 - rad, rad, int(round(floor_ratio(fid) * 100)), SECRETS.get(fid, "nada relevante")]

## Parte del precio por debajo de la cual una facción no acepta rebajas
func floor_ratio(fid: String) -> float:
	var trust: float = factions[fid].trust if factions.has(fid) else 50.0
	var rad: float = float(factions[fid].get("radical", 35)) if factions.has(fid) else 35.0
	return clampf((0.55 + (50.0 - trust) * 0.006 + (rad - 40.0) * 0.003) * float(temper(fid).floor) * persona_floor(fid), 0.45, 0.95)

## Pedir a un aliado que interceda
func intercede(fid: String) -> Dictionary:
	var why := intercede_block(fid)
	if why != "":
		return {"ok": false, "msg": why[0].to_upper() + why.substr(1) + "."}
	var ally := best_ally(fid)
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	pc -= 1
	apply_rel({fid: 7, ally: -2})
	remember(fid, "%s intercedió por el presidente." % FACTION_DEFS[ally].short)
	log_line("%s intercede ante %s en tu favor." % [FACTION_DEFS[ally].short, FACTION_DEFS[fid].short])
	return {"ok": true, "msg": "%s habla bien de ti ante %s." % [FACTION_DEFS[ally].short, FACTION_DEFS[fid].short], "diff": _finish()}

## Motivo por el que no se puede pedir que interceda (vacío si se puede)
func intercede_block(fid: String) -> String:
	if not ALLIES.has(fid):
		return "nadie puede interceder ante ellos"
	if best_ally(fid) == "":
		var top := ""
		for a in ALLIES[fid]:
			if top == "" or factions[a].trust > factions[top].trust:
				top = a
		return "hace falta un aliado con confianza %d o más (%s: %d)" % [ALLY_TRUST, FACTION_DEFS[top].short, int(round(factions[top].trust))]
	if pc < 1:
		return "necesitas 1 punto de capital político"
	if actions <= 0:
		return "sin acciones esta semana"
	return ""

func best_ally(fid: String) -> String:
	var best := ""
	for a in ALLIES.get(fid, []):
		if factions[a].trust >= ALLY_TRUST and (best == "" or factions[a].trust > factions[best].trust):
			best = a
	return best

## Enfrentar a una facción con su rival para restarle peso
func pit_rivals(fid: String) -> Dictionary:
	var rival: String = RIVALS.get(fid, "")
	if rival == "":
		return {"ok": false, "msg": "%s no tiene un rival claro al que azuzar." % FACTION_DEFS[fid].short}
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	factions[fid].influence = clampf(factions[fid].influence - 6, 0, 100)
	apply_rel({rival: 4, fid: -5})
	log_line("Azuzas a %s contra %s: pierde influencia, pero lo sabe." % [FACTION_DEFS[rival].short, FACTION_DEFS[fid].short])
	return {"ok": true, "msg": "%s pierde peso; %s se crece." % [FACTION_DEFS[fid].short, FACTION_DEFS[rival].short], "diff": _finish()}

## Tras un chantaje en una negociación
func blackmail_used(fid: String) -> void:
	blackmail_risk = clampf(blackmail_risk + 0.35, 0, 0.9)
	if factions.has(fid):
		factions[fid]["radical"] = clampf(float(factions[fid].get("radical", 0)) + 20, 0, 100)
	remember(fid, "El presidente le chantajeó con su secreto. Lo odia.")
	fame_change("limpieza", -12.0 if fame_label("limpieza") == "Limpio" else -6.0, "Chantajeaste a %s" % faction_name(fid))

## Correos, filtraciones, encuestas y mensajes de asesores de la semana (sin azar)
func _weekly_comms() -> void:
	var wk := week
	var poll := "Intención de voto a tu partido:\n"
	for r in REGIONS:
		poll += "  %s: %d %%\n" % [r, int(round(regions[r].support))]
	poll += "\nEscaños proyectados: %d de 100." % projected_seats()
	inbox.push_front({"id": "poll_%d" % wk, "week": wk, "from": "Instituto Demoscópico de Valdoria", "subject": "Encuesta semanal · semana %d" % wk, "kind": "encuesta", "read": false, "body": poll})
	var fid: String = FACTION_ORDER[(wk + seed_value) % FACTION_ORDER.size()]
	var f: Dictionary = factions[fid]
	var leak := "Fuente anónima sobre %s. %s" % [FACTION_DEFS[fid].name, prefs_text(fid)]
	if float(f.get("radical", 0)) >= 55:
		leak += " Su ala radical presiona a la dirección y podría romper."
	inbox.push_front({"id": "leak_%d" % wk, "week": wk, "from": "Remitente desconocido", "subject": "FILTRACIÓN: lo que mueve a %s" % FACTION_DEFS[fid].short, "kind": "filtracion", "read": false, "fid": fid, "body": leak})
	var memo: Array = []
	if treasury < 20:
		memo.append("El tesoro está muy justo. Cuidado con los rescates: pagar con deuda es una salida, pero cara.")
	if metrics.stability < 40:
		memo.append("La calle está tensa. Un gesto público ayudaría con los sindicatos.")
	if factions.parties.trust < 40:
		memo.append("Elena Soler cuenta escaños. Una moción de censura no es imposible.")
	if not promises.is_empty():
		memo.append("Tienes promesas pendientes. Si las incumples saldrá en portada y todos desconfiarán.")
	if memo.is_empty():
		memo.append("Semana tranquila. Buen momento para atar apoyos antes de las elecciones.")
	inbox.push_front({"id": "memo_%d" % wk, "week": wk, "from": ADVISORS.chief, "subject": "Prioridades de la semana %d" % wk, "kind": "asesor", "read": false, "body": "\n".join(memo)})
	if inbox.size() > 24:
		inbox.resize(24)
	var tx: Array = []
	if not emergency.is_empty() and not emergency.get("positive", false):
		tx.append({"week": wk, "from": "Inés Ferrer · Protección Civil", "text": "Presidente, «%s». Necesito órdenes cuanto antes." % emergency.title, "urgent": true})
	for o in FACTION_ORDER:
		if float(factions[o].get("radical", 0)) >= 65 and not factions[o].get("split", false):
			tx.append({"week": wk, "from": ADVISORS.field, "text": "Ojo con %s: los radicales mandan cada vez más. Si siguen sin fiarse de ti, se rompen." % FACTION_DEFS[o].short, "urgent": false})
			break
	if metrics.debt > 65:
		tx.append({"week": wk, "from": ADVISORS.money, "text": "La deuda ya está en %d. No aplaces más pagos si puedes evitarlo." % int(round(metrics.debt)), "urgent": false})
	var hostile := ""
	for o in FACTION_ORDER:
		if factions[o].trust < 35:
			hostile = o
	if hostile != "":
		tx.append({"week": wk, "from": ADVISORS.press, "text": "%s está en tu contra. Llama a nuestro detective (Reuniones, elige a %s, «Videollamada con el detective»): puede averiguar qué les mueve, buscar sus secretos, conseguir que un aliado interceda o enfrentarles con su rival." % [FACTION_DEFS[hostile].short, FACTION_DEFS[hostile].short], "urgent": false, "fid": hostile})
	if wk == 1:
		for o in FACTION_ORDER:
			if health_note(o) != "":
				tx.append({"week": wk, "from": ADVISORS.chief, "text": "Te lo cuento en confianza y que quede entre nosotros: %s Es su vida privada; trátalo con tacto y nunca lo uses contra esa persona." % health_note(o), "urgent": false, "fid": o})
	# v1.7: aviso de la bandeja de firmas y de las normas nuevas
	var new_rules: Array = tray_rules.filter(func(r): return int(TRAY_RULES[r].from) == wk)
	if wk == 1:
		tx.append({"week": wk, "from": ADVISORS.chief, "text": "Tienes %d expedientes en la bandeja de firmas del Despacho. Léelos bien antes de sellar: alguno esconde una trampa en el texto y el Tribunal de Cuentas revisa cada firma." % tray.size(), "urgent": false})
	elif not new_rules.is_empty():
		tx.append({"week": wk, "from": ADVISORS.chief, "text": "Norma nueva en la bandeja de firmas: %s" % tray_rule_text(String(new_rules[0])), "urgent": false})
	if tx.is_empty():
		tx.append({"week": wk, "from": ADVISORS.chief, "text": "Todo en orden por aquí. Tienes la agenda en la mesa.", "urgent": false})
	for x in tx:
		texts.push_front(x)
	if texts.size() > 20:
		texts.resize(20)

func unread_mail() -> int:
	var n := 0
	for m in inbox:
		if not m.get("read", false):
			n += 1
	return n

func urgent_call() -> bool:
	return not emergency.is_empty() and not emergency.resolved and not emergency.get("positive", false)


# ---------------- Detective privado (videollamada) ----------------
const DETECTIVE := {"name": "Bruno Salazar", "role": "Investigador privado"}
const DET_JOBS := {"perfil": "Averiguar qué les mueve", "secreto": "Buscar sus trapos sucios", "interceder": "Que un aliado interceda", "enfrentar": "Enfrentarles con su rival"}
const DET_ALLY_TRUST := 40

func knows_prefs(fid: String) -> bool:
	return profiled.has(fid) or investigated.has(fid)

## Lo que cobra el detective por cada encargo (depende de la facción y de lo difícil que sea)
func detective_quote(job: String, fid: String) -> Dictionary:
	if not factions.has(fid):
		return {"ok": false, "why": "No conozco a esa gente."}
	var f: Dictionary = factions[fid]
	var big := float(f.influence) >= 70.0
	var price := 0
	var why := ""
	var note := ""
	match job:
		"perfil":
			if knows_prefs(fid):
				why = "Ya le pasé un informe sobre %s." % FACTION_DEFS[fid].short
			price = 4 + (2 if big else 0) + (3 if fid == "criminal" else 0)
			note = "Le diré qué argumentos les convencen, cuáles les ofenden y hasta dónde rebajarían."
		"secreto":
			if investigated.has(fid):
				why = "Ya tiene sus trapos sucios sobre la mesa."
			price = 9 + (3 if big else 0) + (6 if fid == "criminal" else 0) + (2 if blackmail_risk > 0.0 else 0) - (3 if profiled.has(fid) else 0)
			note = "Además de lo que les mueve, le traeré un secreto. Úselo con cuidado: si se sabe, escándalo."
		"interceder":
			var ally := ""
			for a in ALLIES.get(fid, []):
				if factions[a].trust >= DET_ALLY_TRUST and (ally == "" or factions[a].trust > factions[ally].trust):
					ally = a
			if ally == "":
				why = "Ningún aliado de %s le aprecia lo bastante. Ni yo hago milagros." % FACTION_DEFS[fid].short if ALLIES.has(fid) else "Nadie habla bien de usted ante esa gente."
				return {"ok": false, "why": why, "price": 0}
			price = 5 + int(ceil(maxf(0.0, 65.0 - float(factions[ally].trust)) / 4.0))
			note = "Convenceré a %s para que hable bien de usted." % FACTION_DEFS[ally].short
			if why == "":
				return {"ok": actions > 0, "why": "" if actions > 0 else "No le quedan acciones esta semana.", "price": price, "ally": ally, "note": note}
		"enfrentar":
			var rival: String = RIVALS.get(fid, "")
			if rival == "":
				return {"ok": false, "why": "%s no tiene un rival claro al que azuzar." % FACTION_DEFS[fid].short, "price": 0}
			price = 6 + (2 if big else 0) + (4 if fid == "criminal" or rival == "criminal" else 0)
			note = "Haré llegar a %s unos papeles. Perderán peso, pero sospecharán de usted." % FACTION_DEFS[rival].short
		_:
			return {"ok": false, "why": "No entiendo el encargo.", "price": 0}
	if why == "" and actions <= 0:
		why = "No le quedan acciones esta semana."
	return {"ok": why == "", "why": why, "price": price, "note": note}

## Contratar al detective por el precio acordado
func detective_hire(job: String, fid: String, fee: int) -> Dictionary:
	var q := detective_quote(job, fid)
	if not q.get("ok", false):
		return {"ok": false, "msg": String(q.get("why", ""))}
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	treasury -= fee
	var short: String = FACTION_DEFS[fid].short
	var msg := ""
	match job:
		"perfil":
			profiled[fid] = week
			log_line("El detective entrega un perfil de %s (%d M€)." % [short, fee])
			inbox.push_front({"id": "det_p_%s_%d" % [fid, week], "week": week, "from": DETECTIVE.name + " · detective", "subject": "Perfil: " + short, "kind": "informe", "read": false, "fid": fid, "body": profile_text(fid)})
			msg = "Perfil de %s en tu correo." % short
		"secreto":
			investigated[fid] = week
			profiled[fid] = week
			log_line("El detective consigue un secreto de %s (%d M€)." % [short, fee])
			inbox.push_front({"id": "det_s_%s_%d" % [fid, week], "week": week, "from": DETECTIVE.name + " · detective", "subject": "Confidencial: " + short, "kind": "informe", "read": false, "fid": fid, "body": report_text(fid)})
			msg = "Ya conoces el secreto de %s. El informe está en tu correo." % short
		"interceder":
			var ally: String = q.ally
			apply_rel({fid: 7, ally: -2})
			remember(fid, "%s intercedió por el presidente." % FACTION_DEFS[ally].short)
			log_line("Por encargo del detective, %s intercede ante %s (%d M€)." % [FACTION_DEFS[ally].short, short, fee])
			msg = "%s ha hablado bien de ti ante %s." % [FACTION_DEFS[ally].short, short]
		"enfrentar":
			var rival: String = RIVALS[fid]
			factions[fid].influence = clampf(factions[fid].influence - 6, 0, 100)
			apply_rel({rival: 4, fid: -5})
			log_line("El detective azuza a %s contra %s (%d M€)." % [FACTION_DEFS[rival].short, short, fee])
			msg = "%s pierde peso; %s se crece." % [short, FACTION_DEFS[rival].short]
	return {"ok": true, "msg": msg, "diff": _finish()}

func profile_text(fid: String) -> String:
	var rad := int(round(float(factions[fid].get("radical", 0))))
	return "%s\n\n%s\n\nAlas internas: moderados %d %%, radicales %d %%.\nEn una negociación, ahora mismo no bajarían de un %d %% del precio que pidan.\n\nNo he buscado secretos: eso es otro encargo." % [prefs_text(fid), persona_report(fid), 100 - rad, rad, int(round(floor_ratio(fid) * 100))]

# ---------------- v1.3: leyes, decretos, preocupaciones, objetivos y mitin ----------------
## Libro de leyes: se aprueban con capital político y quedan en vigor hasta las elecciones.
## Contentan a unos y enfadan a otros al aprobarse, y luego actúan cada semana.
const LAWS := {
	"salario": {"name": "Subida del salario mínimo", "pc": 2, "rel": {"unions": 8, "business": -8}, "week_fx": {"employment": -0.5}, "week_pop": {"Sur": 1.0, "Norte": 0.5}, "week_tre": 0, "desc": "Los sindicatos lo celebran; la patronal teme por el empleo."},
	"sociedades": {"name": "Rebaja del impuesto de sociedades", "pc": 2, "rel": {"business": 8, "unions": -6}, "week_fx": {"economy": 1.0}, "week_pop": {}, "week_tre": -3, "desc": "Más actividad económica a cambio de recaudar menos cada semana."},
	"transparencia": {"name": "Ley de transparencia", "pc": 2, "rel": {"media": 8, "criminal": -6, "parties": -3}, "week_fx": {"corruption": -1.5}, "week_pop": {}, "week_tre": 0, "desc": "Baja la corrupción semana a semana. A algunos diputados no les hace gracia."},
	"policia": {"name": "Más policía en las calles", "pc": 2, "rel": {"criminal": -8, "media": -2}, "week_fx": {"security": 1.5}, "week_pop": {}, "week_tre": -2, "desc": "Sube la seguridad cada semana; cuesta dinero."},
	"empleo": {"name": "Plan de empleo público", "pc": 3, "rel": {"unions": 5, "business": -2}, "week_fx": {"employment": 1.0, "debt": 0.5}, "week_pop": {}, "week_tre": -4, "desc": "Crea empleo cada semana, pero tira de deuda y de tesoro."},
	"recortes": {"name": "Recorte del gasto público", "pc": 2, "rel": {"business": 5, "unions": -8}, "week_fx": {"stability": -0.5}, "week_pop": {"all": -0.3}, "week_tre": 5, "desc": "Entra dinero cada semana, pero la calle lo nota."},
	"amnistia": {"name": "Amnistía fiscal", "pc": 1, "rel": {"criminal": 6, "business": 4, "media": -6}, "week_fx": {"corruption": 1.0}, "week_pop": {}, "week_tre": 0, "now_tre": 25, "desc": "Entran 25 M€ de golpe; la corrupción sube cada semana."},
	"autonomia": {"name": "Más autonomía para las regiones", "pc": 3, "rel": {"parties": 8}, "week_fx": {"stability": 1.0}, "week_pop": {}, "week_tre": -1, "desc": "Los partidos regionales se calman y el país gana estabilidad."},
}
const LAW_ORDER := ["salario", "sociedades", "transparencia", "policia", "empleo", "recortes", "amnistia", "autonomia"]
## Decretos del presidente (v2.2): efecto HOY y consecuencia LA SEMANA QUE VIENE.
## «what» = qué hace en una frase, «when» = cuándo conviene. Sin gastar acción; uno por semana.
const DECREES := {
	"anuncios": {"name": "Campaña institucional", "cost": 12, "what": "Llenas el país de anuncios del gobierno.", "when": "Te faltan votos y tienes dinero.",
		"now": {"pop": {"all": 4}, "rel": {"media": -3}}, "later": {"pop": {"all": -1}, "text": "La gente se cansa de tanta propaganda"}},
	"fiesta": {"name": "Fiesta nacional", "cost": 15, "what": "Declaras un día de fiesta en todo el país.", "when": "La calle está tensa (estabilidad baja).",
		"now": {"fx": {"stability": 6}, "pop": {"all": 2}}, "later": {"fx": {"economy": -2}, "text": "Se nota el día sin trabajar"}},
	"subsidio": {"name": "Subsidio de emergencia", "cost": 18, "what": "Pagas una ayuda a los parados.", "when": "El paro es lo que más preocupa.",
		"now": {"fx": {"employment": 3}, "pop": {"Sur": 4, "Norte": 3}, "rel": {"unions": 4}}, "later": {"fx": {"debt": 2}, "text": "El subsidio engorda la deuda"}},
	"toque": {"name": "Toque de queda", "cost": 0, "what": "Nadie puede salir de noche durante una semana.", "when": "La seguridad se hunde.",
		"now": {"fx": {"security": 7, "stability": 3}, "pop": {"all": -4}, "rel": {"media": -5, "criminal": -6}}, "later": {"pop": {"Centro": -2}, "text": "Protestas por las libertades en la capital"}},
	"indulto": {"name": "Indulto a un empresario", "cost": 0, "what": "Perdonas la condena a un empresario amigo.", "when": "Necesitas ya a los empresarios de tu lado.",
		"now": {"fx": {"corruption": 5}, "pop": {"all": -1}, "rel": {"business": 8, "criminal": 4, "media": -6}}, "later": {"tre": 10, "text": "El empresario «agradece» el gesto con una inversión"}},
	"auditoria": {"name": "Auditoría exprés", "cost": 8, "what": "Mandas revisar las cuentas de todos los ministerios.", "when": "La corrupción está alta.",
		"now": {"fx": {"corruption": -6}, "rel": {"media": 4, "parties": -3, "criminal": -4}}, "later": {"pop": {"Centro": 2}, "text": "La capital aplaude la limpieza"}},
}
const DECREE_ORDER := ["anuncios", "fiesta", "subsidio", "toque", "indulto", "auditoria"]
const DECREE_WAIT := 3
## Lo que más preocupa a cada región (los votantes premian que mejore)
const CONCERNS := {"empleo": "el empleo", "orden": "el orden público", "seguridad": "la seguridad", "corrupcion": "la corrupción", "economia": "la economía"}
const RALLY_FROM := 10
const CONCERN_DO := {"empleo": "Sube el empleo", "orden": "Calma la calle", "seguridad": "Mejora la seguridad", "corrupcion": "Baja la corrupción", "economia": "Mejora la economía"}
const CONCERN_GOOD := {"empleo": "sube el empleo", "orden": "vuelve la calma", "seguridad": "mejora la seguridad", "corrupcion": "baja la corrupción", "economia": "mejora la economía"}
const CONCERN_BAD := {"empleo": "cae el empleo", "orden": "crece la tensión", "seguridad": "empeora la seguridad", "corrupcion": "sube la corrupción", "economia": "empeora la economía"}
## Cada región tiene su sensibilidad: el Norte industrial mira el empleo; la capital, los escándalos
const CONCERN_BIAS := {"Norte": {"empleo": 8.0}, "Centro": {"corrupcion": 9.0}, "Sur": {"seguridad": 3.0}}

var laws: Array = []
var law_week := 0
var decree_ready: Dictionary = {}
var decree_week := 0
var concern_start: Dictionary = {}
var goal: Dictionary = {}
var rally_done: Dictionary = {}

func _v13_reset() -> void:
	laws = []
	law_week = 0
	decree_ready = {}
	decree_week = 0
	rally_done = {}
	goal = {}
	_mark_concerns()

func law_cost(id: String) -> int:
	var c := int(LAWS[id].pc)
	# con los partidos en contra, sacar una ley adelante cuesta más
	if float(factions.parties.trust) < 35:
		c += 1
	return c

func law_block(id: String) -> String:
	if laws.has(id):
		return "En vigor"
	if law_week == week:
		return "El Parlamento ya tramitó una ley esta semana"
	if pc < law_cost(id):
		return "Necesitas %d CP" % law_cost(id)
	if actions <= 0:
		return "Sin acciones"
	return ""

func pass_law(id: String) -> Dictionary:
	if not LAWS.has(id):
		return {"ok": false, "msg": "Esa ley no existe."}
	var b := law_block(id)
	if b != "":
		return {"ok": false, "msg": b + "."}
	var cost := law_cost(id)
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	var L: Dictionary = LAWS[id]
	pc -= cost
	treasury += int(L.get("now_tre", 0))
	apply_rel(L.rel)
	laws.append(id)
	law_week = week
	_parties_on_law(id)
	log_line("El Parlamento aprueba: %s." % String(L.name))
	for fid in L.rel:
		remember(fid, ("Aprobaste «%s»." if int(L.rel[fid]) > 0 else "Aprobaste «%s» contra nuestros intereses.") % String(L.name))
	return {"ok": true, "msg": "Ley aprobada: " + String(L.name), "diff": _finish()}

func _apply_laws() -> void:
	if laws.is_empty():
		return
	var seg := _full_snap()
	for id in laws:
		var L: Dictionary = LAWS[id]
		apply_fx(_mul(L.week_fx, LAW_POWER))
		apply_pop(_mul(L.week_pop, LAW_POWER))
		treasury += int(L.week_tre)
	var names: Array = []
	for id in laws:
		names.append(String(LAWS[id].name))
	_ledger_since(seg, "Leyes en vigor: " + ", ".join(names), "you")

func decree_block(id: String) -> String:
	if over:
		return "La legislatura ha terminado"
	if decree_week == week:
		return "Ya firmaste uno esta semana"
	if int(decree_ready.get(id, 0)) > week:
		return "Descansa hasta la semana %d" % int(decree_ready[id])
	if treasury - int(DECREES[id].cost) < BANKRUPTCY + 20:
		return "No hay dinero"
	return ""

func issue_decree(id: String) -> Dictionary:
	if over or not DECREES.has(id):
		return {"ok": false, "msg": "No se puede firmar."}
	var b := decree_block(id)
	if b != "":
		return {"ok": false, "msg": b + "."}
	var D: Dictionary = DECREES[id]
	_begin()
	treasury -= int(D.cost)
	var now: Dictionary = D.now
	apply_fx(now.get("fx", {}))
	apply_pop(now.get("pop", {}))
	apply_rel(now.get("rel", {}))
	treasury += float(now.get("tre", 0))
	var later: Dictionary = D.later
	_queue_echo(week + 1, "Consecuencia del decreto «%s»: %s" % [String(D.name), String(later.get("text", ""))], later, "decree")
	decree_week = week
	decree_ready[id] = week + DECREE_WAIT
	log_line("Decreto del presidente: %s." % String(D.name))
	return {"ok": true, "msg": "Decreto firmado: " + String(D.name), "diff": _finish()}

## Preocupación principal de una región y su valor (cuanto más alto, mejor)
func concern(r: String) -> String:
	var g: Dictionary = regions[r]
	var crime := float(region_defs[r].get("crime", 1.0))
	var sc := {
		"empleo": 56.0 - float(g.employment),
		"orden": 50.0 - float(g.stability),
		"seguridad": (56.0 - float(metrics.security)) * crime,
		"corrupcion": float(metrics.corruption) - 36.0,
		"economia": 50.0 - float(metrics.economy),
	}
	var bias: Dictionary = CONCERN_BIAS.get(r, {})
	for k in bias:
		sc[k] = float(sc[k]) + float(bias[k])
	var best := "empleo"
	for k in sc:
		if float(sc[k]) > float(sc[best]):
			best = k
	return best

func concern_value(r: String, key: String) -> float:
	match key:
		"empleo": return float(regions[r].employment)
		"orden": return float(regions[r].stability)
		"seguridad": return float(metrics.security)
		"corrupcion": return -float(metrics.corruption)
		_: return float(metrics.economy)

func _mark_concerns() -> void:
	concern_start = {}
	for r in REGIONS:
		var k := concern(r)
		concern_start[r] = {"key": k, "v": concern_value(r, k)}

## Los votantes premian (o castigan) lo que pasó con su preocupación esta semana
func _judge_concerns() -> void:
	for r in REGIONS:
		var cs: Dictionary = concern_start.get(r, {})
		if cs.is_empty():
			continue
		var k := String(cs.key)
		var d := concern_value(r, k) - float(cs.v)
		var seg := _full_snap()
		if d >= 3.0:
			apply_pop({r: 1.5})
			_ledger_since(seg, "Los votantes de %s premian que %s" % [r, CONCERN_GOOD[k]], "you")
		elif d <= -2.0:
			apply_pop({r: -2})
			_ledger_since(seg, "Los votantes de %s castigan que %s" % [r, CONCERN_BAD[k]], "world")

## Objetivo de la semana que propone la jefa de gabinete
func _new_goal() -> void:
	var opts: Array = []
	var low := ""
	for fid in ["media", "unions", "business", "parties"]:
		if low == "" or float(factions[fid].trust) < float(factions[low].trust):
			low = fid
	opts.append({"kind": "trust", "fid": low, "target": int(round(float(factions[low].trust))) + 6,
		"text": "Confianza de %s: llega a %d" % [FACTION_DEFS[low].short, int(round(float(factions[low].trust))) + 6]})
	if laws.size() < LAWS.size() and pc >= 1:
		opts.append({"kind": "law", "text": "Aprueba una ley esta semana"})
	var r: String = REGIONS[rng.randi_range(0, REGIONS.size() - 1)]
	var k: String = concern(r)
	opts.append({"kind": "concern", "r": r, "key": k, "v": concern_value(r, k), "text": ("%s en el %s" if k in ["empleo", "orden"] else "%s: lo pide el %s") % [CONCERN_DO[k], r]})
	var tt := int(round(treasury)) + 10
	opts.append({"kind": "treasury", "target": tt, "text": "Cierra la semana con %d M€ o más" % tt})
	goal = opts[rng.randi_range(0, opts.size() - 1)]
	goal["week"] = week

func goal_met() -> bool:
	if goal.is_empty():
		return false
	match String(goal.kind):
		"trust": return float(factions[String(goal.fid)].trust) >= float(goal.target)
		"law": return law_week == int(goal.week)
		"concern": return concern_value(String(goal.r), String(goal.key)) >= float(goal.v) + 2.0
		"treasury": return treasury >= float(goal.target)
	return false

func _judge_goal() -> void:
	if goal.is_empty():
		return
	var seg := _full_snap()
	if goal_met():
		pc = clampi(pc + 1, 0, MAX_PC)
		log_line("Cumples el objetivo de la semana: %s." % String(goal.text))
		_ledger_since(seg, "Objetivo cumplido: %s" % String(goal.text), "you")
	goal = {}

## Mitin de campaña: en las últimas semanas, hablar de lo que preocupa a la región
func rally_block(r: String) -> String:
	if week < RALLY_FROM:
		return "La campaña empieza en la semana %d" % RALLY_FROM
	if int(rally_done.get(r, 0)) == week:
		return "Ya diste un mitin aquí esta semana"
	if actions <= 0:
		return "Sin acciones"
	return ""

func rally(r: String, topic: String) -> Dictionary:
	var b := rally_block(r)
	if b != "":
		return {"ok": false, "msg": b + "."}
	if not _spend():
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	treasury -= 8
	rally_done[r] = week
	fame_change("cercania", 4, "Mitin en %s" % REGION_ART.get(r, r))
	var hit := topic == concern(r)
	apply_pop({r: 6 if hit else 1})
	if hit:
		log_line("Mitin en %s sobre %s: el público se entrega." % [r, CONCERNS[topic]])
	else:
		log_line("Mitin en %s sobre %s: al público le preocupaba más %s." % [r, CONCERNS[topic], CONCERNS[concern(r)]])
	return {"ok": true, "msg": ("¡El mitin es un éxito!" if hit else "Mitin tibio: no era lo que les preocupaba"), "diff": _finish()}

func v13_dict() -> Dictionary:
	return {"laws": laws, "law_week": law_week, "decree_ready": decree_ready, "decree_week": decree_week, "concern_start": concern_start, "goal": goal, "rally_done": rally_done}

func v13_load(d: Dictionary) -> void:
	laws = d.get("laws", []) if d.get("laws", []) is Array else []
	law_week = int(d.get("law_week", 0))
	decree_ready = d.get("decree_ready", {}) if d.get("decree_ready", {}) is Dictionary else {}
	decree_week = int(d.get("decree_week", 0))
	goal = d.get("goal", {}) if d.get("goal", {}) is Dictionary else {}
	rally_done = d.get("rally_done", {}) if d.get("rally_done", {}) is Dictionary else {}
	concern_start = d.get("concern_start", {}) if d.get("concern_start", {}) is Dictionary else {}
	for id in laws.duplicate():
		if not LAWS.has(String(id)):
			laws.erase(id)
	if concern_start.is_empty():
		_mark_concerns()

# ---------------- v1.5: peticiones variadas en las negociaciones ----------------
## Lo que una facción puede pedir a cambio en lugar de dinero. «light» es su contraoferta
## si el presidente pide rebajar; «cash» es lo que aceptarían en dinero para olvidarse del favor.
const ASKS := {
	"exencion": {"fids": ["business"], "full": "una exención del impuesto de sociedades durante 4 semanas", "light": "la exención solo durante 2 semanas", "cash": 14,
		"fx2": {"fiscal": [4, 4], "fx": {"economy": 1}}, "fx1": {"fiscal": [2, 4], "fx": {"economy": 1}}},
	"licencias": {"fids": ["business"], "full": "licencias exprés para construir en la costa del Sur", "light": "agilizar los permisos de obra sin saltarse controles", "cash": 12,
		"fx2": {"fx": {"corruption": 2, "economy": 1}, "reg": {"Sur": {"stability": -3}}, "pop": {"Sur": -1}}, "fx1": {"fx": {"corruption": 1}}},
	"consejo": {"fids": ["business"], "full": "dos asientos en el consejo del banco público", "light": "un asiento de observador en el consejo", "cash": 10,
		"fx2": {"fx": {"corruption": 2}, "rel": {"unions": -4, "media": -2}}, "fx1": {"fx": {"corruption": 1}, "rel": {"unions": -2}}},
	"deducciones": {"fids": ["unions"], "full": "deducciones fiscales para las familias trabajadoras durante 3 semanas", "light": "las deducciones solo para los salarios más bajos", "cash": 12,
		"fx2": {"fiscal": [3, 4], "pop": {"Norte": 2, "Sur": 1}}, "fx1": {"fiscal": [3, 2], "pop": {"Norte": 1}}},
	"despidos": {"fids": ["unions"], "full": "un decreto que paralice los despidos en la industria del Norte", "light": "una moratoria de despidos de un mes", "cash": 12,
		"fx2": {"fx": {"economy": -2}, "rel": {"business": -6}, "pop": {"Norte": 2}}, "fx1": {"fx": {"economy": -1}, "rel": {"business": -3}, "pop": {"Norte": 1}}},
	"energia": {"fids": ["unions"], "full": "un puesto del sindicato en el consejo de la eléctrica pública", "light": "una mesa de seguimiento con el sindicato en la eléctrica", "cash": 8,
		"fx2": {"rel": {"business": -4}, "fx": {"stability": 1}}, "fx1": {"rel": {"business": -2}}},
	"exclusiva": {"fids": ["media"], "full": "una entrevista en exclusiva y acceso a los documentos del gabinete", "light": "una entrevista en exclusiva, sin documentos", "cash": 6,
		"fx2": {"rel": {"parties": -4}, "fx": {"stability": -1}, "pop": {"Centro": 1}}, "fx1": {"rel": {"parties": -2}}},
	"publicidad": {"fids": ["media"], "full": "toda la publicidad institucional del trimestre para su grupo", "light": "la mitad de la publicidad institucional", "cash": 10,
		"fx2": {"fx": {"corruption": 1}, "rel": {"parties": -2}, "pop": {"Centro": 1}}, "fx1": {"rel": {"parties": -1}}},
	"comision": {"fids": ["parties"], "full": "presidir la comisión de presupuestos con uno de los suyos", "light": "una vicepresidencia en la comisión", "cash": 10,
		"fx2": {"pc": -1, "fx": {"corruption": 1}, "rel": {"media": -3}}, "fx1": {"fx": {"corruption": 1}}},
	"inversion_region": {"fids": ["parties"], "full": "que la próxima gran obra pública vaya a la región de su grupo", "light": "un estudio de viabilidad para esa obra", "cash": 12,
		"fx2": {"reg": {"Sur": {"employment": 3}}, "pop": {"Sur": 2, "Centro": -2}, "rel": {"media": -1}}, "fx1": {"pop": {"Sur": 1}}},
	"puerto": {"fids": ["criminal"], "full": "que la policía deje de vigilar el puerto de Salinas", "light": "menos patrullas en el puerto durante un tiempo", "cash": 10,
		"fx2": {"fx": {"security": -4, "corruption": 3}}, "fx1": {"fx": {"security": -2, "corruption": 1}}},
	"hacienda": {"fids": ["criminal"], "full": "que Hacienda no revise las cuentas de sus empresas pantalla", "light": "que la revisión se aplace hasta después de las elecciones", "cash": 12,
		"fx2": {"fx": {"corruption": 4}, "rel": {"media": -3}}, "fx1": {"fx": {"corruption": 2}}},
}
## Ley que cada facción puede exigir que se apruebe (se aprueba gratis, con sus efectos)
const ASK_LAW := {"unions": "salario", "business": "sociedades", "media": "transparencia", "parties": "autonomia", "criminal": "amnistia"}
## Carácter con el que cada facción afronta esta partida: cambia en cada run
const TEMPERS := {
	"duro": {"name": "duro", "prompt": "Hoy negocias DURO: desconfías, regateas poco y no regalas nada.", "floor": 1.12},
	"pragmatico": {"name": "pragmático", "prompt": "Hoy eres PRAGMÁTICO: buscas un acuerdo rápido si te conviene.", "floor": 1.0},
	"teatral": {"name": "teatral", "prompt": "Hoy eres TEATRAL: exageras, dramatizas y usas ironía, aunque al final cierras tratos.", "floor": 0.95},
	"impaciente": {"name": "impaciente", "prompt": "Hoy tienes PRISA: respuestas secas, odias los rodeos y amenazas con irte.", "floor": 1.05},
	"cordial": {"name": "cordial", "prompt": "Hoy eres CORDIAL: educado y cercano, pero firme en lo que pides.", "floor": 0.9},
}

var ask_plan: Dictionary = {}
var ask_idx: Dictionary = {}
var tempers: Dictionary = {}
var fiscal_favors: Array = []

func _v15_reset() -> void:
	ask_plan = {}
	ask_idx = {}
	tempers = {}
	fiscal_favors = []
	var tk: Array = TEMPERS.keys()
	for fid in FACTION_ORDER:
		var lst: Array = ["dinero", "ley"]
		for id in ASKS:
			if ASKS[id].fids.has(fid):
				lst.append(id)
		# barajado con la semilla de la partida: cada run pide cosas distintas en distinto orden
		for i in range(lst.size() - 1, 0, -1):
			var j := rng.randi_range(0, i)
			var tmp = lst[i]
			lst[i] = lst[j]
			lst[j] = tmp
		ask_plan[fid] = lst
		ask_idx[fid] = 0
		tempers[fid] = tk[rng.randi_range(0, tk.size() - 1)]

func temper(fid: String) -> Dictionary:
	return TEMPERS.get(String(tempers.get(fid, "pragmatico")), TEMPERS.pragmatico)

## Siguiente petición de la facción (rota por su plan de esta partida)
func next_ask(fid: String) -> String:
	if not ask_plan.has(fid):
		return "dinero"
	var lst: Array = ask_plan[fid]
	for _k in lst.size():
		var i := int(ask_idx.get(fid, 0)) % lst.size()
		ask_idx[fid] = i + 1
		var id := String(lst[i])
		if id == "ley" and PARTIES.has(fid):
			if laws.has(PARTY_LAW[fid]):
				continue
			return id
		if id == "ley" and (not ASK_LAW.has(fid) or laws.has(ASK_LAW[fid])):
			continue
		return id
	return "dinero"

func ask_text(id: String, level: int, fid: String = "") -> String:
	if PARTIES.has(fid):
		return party_ask_text(fid, id, level)
	if id == "ley":
		return "que apruebe la ley «%s»" % String(LAWS[ASK_LAW.get(fid, "salario")].name)
	if not ASKS.has(id):
		return ""
	return String(ASKS[id].full if level >= 2 else ASKS[id].light)

func ask_light(id: String, fid: String = "") -> String:
	if PARTIES.has(fid):
		return "" if id == "ley" else String(PARTY_ASKS[fid].light)
	return "" if id == "ley" else String(ASKS.get(id, {}).get("light", ""))

func ask_cash(id: String, fid: String = "") -> int:
	if PARTIES.has(fid):
		return 15 if id == "ley" else int(PARTY_ASKS[fid].cash)
	if id == "ley":
		return 15
	return int(ASKS.get(id, {}).get("cash", 10))

## Aplica lo concedido en el trato
func apply_ask(id: String, level: int, fid: String) -> void:
	if id == "ley":
		var lid: String = ASK_LAW.get(fid, "")
		if lid != "" and not laws.has(lid):
			laws.append(lid)
			apply_rel(LAWS[lid].rel)
			treasury += int(LAWS[lid].get("now_tre", 0))
			_parties_on_law(lid)
			log_line("Por el pacto con %s, el Parlamento aprueba: %s." % [faction_name(fid), String(LAWS[lid].name)])
		return
	if not ASKS.has(id):
		return
	var e: Dictionary = ASKS[id].fx2 if level >= 2 else ASKS[id].fx1
	apply_fx(e.get("fx", {}))
	apply_pop(e.get("pop", {}))
	apply_reg(e.get("reg", {}))
	if e.has("rel"):
		apply_rel(e.rel)
	if e.has("pc"):
		pc = clampi(pc + int(e.pc), 0, MAX_PC)
	if e.has("fiscal"):
		fiscal_favors.append({"weeks": int(e.fiscal[0]), "amt": int(e.fiscal[1]), "who": faction_name(fid), "what": ask_text(id, level)})
	remember(fid, "Nos concediste %s." % ask_text(id, level))

## Los favores fiscales se cobran cada semana en menos recaudación
func _apply_fiscal() -> void:
	if fiscal_favors.is_empty():
		return
	var seg := _full_snap()
	var who: Array = []
	for f in fiscal_favors:
		treasury -= int(f.amt)
		f.weeks = int(f.weeks) - 1
		who.append(String(f.who))
	fiscal_favors = fiscal_favors.filter(func(f): return int(f.weeks) > 0)
	_ledger_since(seg, "Favores fiscales pactados (menos recaudación): " + ", ".join(who), "you")

func v15_dict() -> Dictionary:
	return {"ask_plan": ask_plan, "ask_idx": ask_idx, "tempers": tempers, "fiscal_favors": fiscal_favors}

func v15_load(d: Dictionary) -> void:
	ask_plan = d.get("ask_plan", {}) if d.get("ask_plan", {}) is Dictionary else {}
	ask_idx = d.get("ask_idx", {}) if d.get("ask_idx", {}) is Dictionary else {}
	tempers = d.get("tempers", {}) if d.get("tempers", {}) is Dictionary else {}
	fiscal_favors = d.get("fiscal_favors", []) if d.get("fiscal_favors", []) is Array else []
	for fid in ask_plan.keys():
		var lst: Array = ask_plan[fid] if ask_plan[fid] is Array else []
		ask_plan[fid] = lst.filter(func(x): return String(x) == "dinero" or String(x) == "ley" or ASKS.has(String(x)))
		if (ask_plan[fid] as Array).is_empty():
			ask_plan[fid] = ["dinero"]

# ---------------- v1.5: personalidad de los personajes ----------------
## Cada partida, cada líder recibe un temperamento, una motivación, una vida personal
## y, a veces, un problema de salud mental. Cambian cómo responde y qué le funciona.
const TRAITS := {
	"impulsivo": {"name": "impulsivo", "prompt": "Eres IMPULSIVO: decides rápido, te calientas rápido y se te pasa rápido.", "floor": 0.92, "tip": "decide rápido: una buena primera oferta le convence"},
	"cambiante": {"name": "de humor cambiante", "prompt": "Eres de HUMOR CAMBIANTE: hoy puedes ser generoso y mañana echarte atrás; se nota en tu tono.", "floor": 1.0, "tip": "su humor cambia de un día a otro: si hoy no, prueba otra semana"},
	"desconfiado": {"name": "desconfiado", "prompt": "Eres DESCONFIADO: buscas la trampa en cada propuesta y pides garantías.", "floor": 1.05, "tip": "desconfía: las garantías y la transparencia le tranquilizan"},
	"orgulloso": {"name": "orgulloso", "prompt": "Eres ORGULLOSO: si te faltan al respeto te cierras en banda; el reconocimiento te ablanda.", "floor": 1.0, "tip": "orgulloso: presionarle sale caro, reconocer su papel ayuda"},
	"vanidoso": {"name": "vanidoso", "prompt": "Eres VANIDOSO: te encanta que te halaguen y salir en la foto.", "floor": 0.97, "tip": "vanidoso: los gestos públicos y los elogios funcionan"},
	"leal": {"name": "leal", "prompt": "Eres LEAL: valoras mucho que cumplan lo prometido y lo recuerdas.", "floor": 1.0, "tip": "leal: el trato respetuoso y las promesas cumplidas pesan el doble"},
}
## Motivación: el argumento que más le mueve (suma al convencer)
const MOTIVES := {
	"ambicion": {"name": "ambición", "arg": "cargos", "prompt": "Te mueve la AMBICIÓN: quieres poder y cargos."},
	"ideologia": {"name": "ideología", "arg": "leyes", "prompt": "Te mueve la IDEOLOGÍA: quieres leyes que cambien las cosas."},
	"escandalo": {"name": "miedo al escándalo", "arg": "transparencia", "prompt": "Te mueve el MIEDO AL ESCÁNDALO: nada que pueda salpicarte."},
	"reconocimiento": {"name": "deseo de reconocimiento", "arg": "gestos", "prompt": "Te mueve el DESEO DE RECONOCIMIENTO: quieres que se vea tu papel."},
	"pais": {"name": "sentido de Estado", "arg": "patria", "prompt": "Te mueve el SENTIDO DE ESTADO: el interés del país por encima de todo."},
}
const PARTNERS := ["Javier", "Lucía", "Andrés", "Marta", "Sergio", "Carmen", "Pablo", "Irene", "David", "Elena"]
const LIFE := ["dos hijos adolescentes que le roban el sueño", "una madre mayor a la que cuida cada tarde", "una hija recién nacida", "un perro llamado Ministro", "su fe, que vive con discreción", "el ciclismo de montaña los domingos", "un huerto en el pueblo de sus padres", "la música: toca el piano para desconectar"]
## Salud mental: se trata con respeto. Presionar sale mal; la paciencia y la discreción ganan confianza.
## Nunca es un secreto chantajeable ni motivo de burla.
const HEALTH := {
	"ansiedad": {"name": "ansiedad", "prompt": "Vives con ANSIEDAD, que tratas con terapia. La prisa, los ultimátums y las amenazas te desbordan y te hacen cerrarte; la calma y la claridad te ayudan a decidir.", "tip": "lleva una ansiedad que trata con discreción: las prisas y los ultimátums le bloquean; la calma y la claridad le ayudan"},
	"depresion": {"name": "depresión", "prompt": "Estás pasando una DEPRESIÓN en tratamiento: tienes menos energía y te cuesta entusiasmarte. La presión te hunde; la paciencia y el respeto te animan.", "tip": "atraviesa una depresión en tratamiento: la presión le hunde; la paciencia y el respeto le animan"},
	"bipolar": {"name": "trastorno bipolar", "prompt": "Tienes TRASTORNO BIPOLAR, estable con tratamiento. Llevas tu vida y tu trabajo con normalidad; te molesta mucho que te traten con condescendencia o que alguien lo use contra ti. El respeto y la franqueza te ganan.", "tip": "tiene un trastorno bipolar estable con tratamiento: trato normal, franco y respetuoso; la condescendencia le ofende"},
}
const HEALTH_CHANCE := 0.4
const TACT_WORDS := ["tómese su tiempo", "tomese su tiempo", "sin prisa", "con calma", "cuando pueda", "piénselo", "pienselo", "entiendo", "comprendo", "lo siento", "respeto", "cuídese", "cuidese", "¿cómo está", "como esta usted", "gracias", "por favor", "su familia", "le escucho"]
const PRESSURE_WORDS := ["ahora mismo", "inmediatamente", "ultimátum", "ultimatum", "última oportunidad", "ultima oportunidad", "o lo toma o lo deja", "o lo tomas o lo dejas", "se arrepentirá", "se arrepentira", "te arrepentirás", "más le vale", "mas le vale", "le destruyo", "le hundo", "o si no", "rápido", "deprisa", "ya mismo"]
const HEALTH_WORDS := ["ansiedad", "depresi", "bipolar", "loco", "loca", "pastillas", "medicación", "medicacion", "terapia", "psiqui", "trastorn", "enfermo mental", "enferma mental", "chalad", "pirad", "desequilibr"]

var personas: Dictionary = {}

func _personas_reset() -> void:
	personas = {}
	var tk: Array = TRAITS.keys()
	var mk: Array = MOTIVES.keys()
	var hk: Array = HEALTH.keys()
	var health_left := 2
	for fid in FACTION_ORDER:
		var p := {"trait": tk[rng.randi_range(0, tk.size() - 1)], "motive": mk[rng.randi_range(0, mk.size() - 1)],
			"partner": PARTNERS[rng.randi_range(0, PARTNERS.size() - 1)], "life": LIFE[rng.randi_range(0, LIFE.size() - 1)], "health": ""}
		if health_left > 0 and rng.randf() < HEALTH_CHANCE:
			p.health = hk[rng.randi_range(0, hk.size() - 1)]
			health_left -= 1
		personas[fid] = p

func persona(fid: String) -> Dictionary:
	return personas.get(fid, {})

func persona_floor(fid: String) -> float:
	var p := persona(fid)
	return float(TRAITS.get(String(p.get("trait", "")), {}).get("floor", 1.0))

## Texto para el personaje de la IA (cómo es por dentro)
func persona_prompt(fid: String) -> String:
	var p := persona(fid)
	if p.is_empty():
		return ""
	var parts: Array = [String(TRAITS[p.trait].prompt), String(MOTIVES[p.motive].prompt),
		"Tu vida personal: vives con tu pareja, %s, y tienes %s. Puedes mencionarlo con naturalidad si sale el tema; es privado y no se negocia." % [p.partner, p.life]]
	if String(p.health) != "":
		parts.append(String(HEALTH[p.health].prompt) + " Es parte de tu vida, no te define. Si el presidente lo usa contra ti, se burla o te trata como incapaz, te ofendes muchísimo (confianza -5). Si muestra tacto y paciencia sin ser condescendiente, lo agradeces.")
	return " ".join(parts)

## Lo que el detective cuenta de su forma de ser (en el informe de perfil)
func persona_report(fid: String) -> String:
	var p := persona(fid)
	if p.is_empty():
		return ""
	var t := "Carácter: %s (%s). Le mueve: %s. Vida personal: vive con %s y tiene %s; es su vida privada, no un arma." % [String(TRAITS[p.trait].name), String(TRAITS[p.trait].tip), String(MOTIVES[p.motive].name), p.partner, p.life]
	return t

## Lo que la jefa de gabinete te cuenta en confianza (para tratarle con tacto)
func health_note(fid: String) -> String:
	var h := String(persona(fid).get("health", ""))
	if h == "":
		return ""
	return "%s %s." % [String(FACTION_DEFS[fid].leader), String(HEALTH[h].tip)]

## Ajuste de confianza por el trato según la personalidad. Devuelve [delta, frase]
func persona_talk(fid: String, text: String) -> Array:
	var p := persona(fid)
	if p.is_empty():
		return [0, ""]
	var t := " " + text.to_lower() + " "
	var tact := false
	for w in TACT_WORDS:
		if t.contains(w):
			tact = true
	var press := false
	for w in PRESSURE_WORDS:
		if t.contains(w):
			press = true
	var caps := text.length() > 12 and text == text.to_upper() and text != text.to_lower()
	press = press or caps
	var mentions_health := false
	for w in HEALTH_WORDS:
		if t.contains(w):
			mentions_health = true
	var who: String = String(FACTION_DEFS[fid].leader).split(" ")[0]
	var h := String(p.health)
	var tr := String(p.trait)
	if mentions_health and not tact:
		return [-5, "Has usado la salud de %s contra esta persona. Le ha dolido y no lo olvidará." % who]
	if press:
		if h != "":
			return [-3, "La presión ha bloqueado a %s. Con calma te habría ido mejor." % who]
		if tr == "orgulloso" or tr == "desconfiado":
			return [-2, "A %s no le gusta que le aprieten." % who]
		return [0, ""]
	if tact:
		if h != "":
			return [2, "%s agradece tu paciencia y tu tacto." % who]
		if tr == "leal" or tr == "orgulloso":
			return [2, "A %s le ha gustado el respeto con que le hablas." % who]
	if tr == "vanidoso" and (t.contains("admir") or t.contains("brillante") or t.contains("excelente") or t.contains("gran trabajo")):
		return [2, "A %s le encantan los halagos." % who]
	return [0, ""]

func persona_dict() -> Dictionary:
	return personas

func persona_load(d) -> void:
	personas = d if d is Dictionary else {}
	for fid in personas.keys():
		var p = personas[fid]
		if not p is Dictionary or not TRAITS.has(String(p.get("trait", ""))) or not MOTIVES.has(String(p.get("motive", ""))) or (String(p.get("health", "")) != "" and not HEALTH.has(String(p.health))):
			personas.erase(fid)

# ---------------- v1.6: partidos de la cámara, ideología y pactos ----------------
## Partidos ficticios de la oposición. Cada uno con su líder, su ideología y lo que defiende.
const PARTY_ORDER := ["civica", "regional", "izquierda"]
const PARTY_SHARE := {"civica": 0.55, "regional": 0.28, "izquierda": 0.17}
const PARTIES := {
	"civica": {"name": "Alianza Cívica", "short": "Alianza Cívica", "leader": "Gonzalo Iturbe", "role": "Líder de Alianza Cívica",
		"ideology": "Centro-derecha liberal", "goal": "bajar impuestos, orden público y una economía abierta", "tone": "educado, tecnócrata y algo arrogante",
		"color": "#C8323A", "aff": 30, "likes": ["sociedades", "recortes", "policia"], "hates": ["salario", "empleo", "amnistia"],
		"prefs": {"mano_dura": 2, "leyes": 1, "transparencia": 1, "gestos": -1, "dinero": -1},
		"look": {"skin": 0, "hair": 2, "style": 0, "top": "#F7F3E8", "jacket": "#3B3F5C", "bottom": "#3B3F5C", "tie": "#C8323A"}},
	"regional": {"name": "Frente Regional", "short": "Frente Regional", "leader": "Nerea Albás", "role": "Portavoz del Frente Regional",
		"ideology": "Regionalista del Sur, de centro", "goal": "más autogobierno e inversiones para el Sur", "tone": "pragmática, de pueblo y muy negociadora",
		"color": "#E8B84A", "aff": 50, "likes": ["autonomia", "empleo"], "hates": ["recortes"],
		"prefs": {"dinero": 2, "cargos": 1, "patria": -2, "gestos": 1},
		"look": {"skin": 2, "hair": 3, "style": 1, "top": "#E8E0C8", "jacket": "#A8703F", "bottom": "#4A2C22", "skirt": true}},
	"izquierda": {"name": "Nueva Izquierda", "short": "Nueva Izquierda", "leader": "Samuel Ortega", "role": "Líder de Nueva Izquierda",
		"ideology": "Izquierda ecologista", "goal": "derechos sociales, vivienda y limpiar la política", "tone": "idealista, combativo y directo",
		"color": "#704896", "aff": 40, "likes": ["salario", "empleo", "transparencia"], "hates": ["sociedades", "recortes", "amnistia", "policia"],
		"prefs": {"leyes": 2, "transparencia": 2, "dinero": -1, "cargos": -2, "mano_dura": -2},
		"look": {"skin": 3, "hair": 1, "style": 3, "top": "#704896", "jacket": "", "bottom": "#3B3F5C", "beard": true, "glasses": true}},
}
const PARTY_LAW := {"civica": "sociedades", "regional": "autonomia", "izquierda": "empleo"}
const PARTY_ASKS := {
	"civica": {"full": "el Ministerio de Economía para uno de los suyos", "light": "una secretaría de Estado de Economía", "cash": 20,
		"fx2": {"pc": -2, "rel": {"unions": -4}}, "fx1": {"pc": -1}},
	"regional": {"full": "llevar a Salinas la sede de la Agencia de Energía", "light": "una delegación de la Agencia en el Sur", "cash": 18,
		"fx2": {"reg": {"Sur": {"employment": 3}}, "pop": {"Sur": 3, "Centro": -2}}, "fx1": {"pop": {"Sur": 1}}},
	"izquierda": {"full": "un plan de ayudas al alquiler durante 3 semanas", "light": "ayudas al alquiler solo para jóvenes, 2 semanas", "cash": 16,
		"fx2": {"fiscal": [3, 4], "pop": {"Centro": 2}}, "fx1": {"fiscal": [2, 3], "pop": {"Centro": 1}}},
}
const PACT_NAMES := {"coalicion": "Gobierno de coalición", "legislatura": "Acuerdo de legislatura", "puntual": "Apoyo puntual"}
const PACT_NEED := {"coalicion": 60, "legislatura": 45, "puntual": 30}

var party_aff: Dictionary = {}
var pacts: Dictionary = {}

func _parties_reset() -> void:
	party_aff = {}
	pacts = {}
	for p in PARTY_ORDER:
		party_aff[p] = clampf(float(PARTIES[p].aff) + rng.randi_range(-6, 6), 0, 100)
		memory[p] = []
		ask_plan[p] = ["ley", "favor"] if rng.randf() < 0.5 else ["favor", "ley"]
		ask_idx[p] = 0

func is_party(id: String) -> bool:
	return PARTIES.has(id)

func party_seats() -> Dictionary:
	var opp := 100 - projected_seats()
	var a := int(round(opp * PARTY_SHARE.civica))
	var b := int(round(opp * PARTY_SHARE.regional))
	return {"civica": a, "regional": b, "izquierda": opp - a - b}

## Escaños con los que contarías: los tuyos más los de tus socios
func bloc_seats(own: int = -1) -> int:
	var s := projected_seats() if own < 0 else own
	var opp := 100 - s
	for p in pacts:
		var k := String(pacts[p])
		var ps := int(round(opp * float(PARTY_SHARE[p])))
		if k == "coalicion" or (k == "legislatura" and float(party_aff[p]) >= 50):
			s += ps
	return s

func party_text(p: String) -> String:
	var P: Dictionary = PARTIES[p]
	var lk: Array = []
	for l in P.likes:
		lk.append(String(LAWS[l].name))
	var hk: Array = []
	for l in P.hates:
		hk.append(String(LAWS[l].name))
	return "Defiende: %s. Quiere: %s. Odia: %s." % [String(P.goal), ", ".join(lk), ", ".join(hk)]

func party_change(p: String, d: float, why: String = "") -> void:
	if not party_aff.has(p):
		return
	party_aff[p] = clampf(float(party_aff[p]) + d, 0, 100)
	if why != "":
		remember(p, why)
	# un socio muy molesto rompe el pacto
	if pacts.has(p) and float(party_aff[p]) < 35:
		var kind := String(pacts[p])
		pacts.erase(p)
		apply_fx({"stability": -4 if kind == "coalicion" else -2})
		apply_pop({"all": -2 if kind == "coalicion" else -1})
		log_line("%s rompe el %s con el gobierno." % [String(PARTIES[p].name), String(PACT_NAMES[kind]).to_lower()])

## Reacción ideológica de los partidos cuando se aprueba una ley
func _parties_on_law(id: String) -> void:
	for p in PARTY_ORDER:
		var P: Dictionary = PARTIES[p]
		if P.likes.has(id):
			party_change(p, 8, "Aprobaste «%s», que defendemos." % String(LAWS[id].name))
		elif P.hates.has(id):
			party_change(p, -10, "Aprobaste «%s», contra nuestras ideas." % String(LAWS[id].name))

## Lo que piden a cambio de un pacto
func party_ask_text(p: String, id: String, level: int) -> String:
	if id == "ley":
		return "que apruebe la ley «%s»" % String(LAWS[PARTY_LAW[p]].name)
	return String(PARTY_ASKS[p].full if level >= 2 else PARTY_ASKS[p].light)

func party_apply_ask(p: String, id: String, level: int) -> void:
	if id == "ley":
		var lid: String = PARTY_LAW[p]
		if not laws.has(lid):
			laws.append(lid)
			apply_rel(LAWS[lid].rel)
			_parties_on_law(lid)
			log_line("Por el pacto con %s, se aprueba: %s." % [String(PARTIES[p].name), String(LAWS[lid].name)])
		return
	var e: Dictionary = PARTY_ASKS[p].fx2 if level >= 2 else PARTY_ASKS[p].fx1
	apply_fx(e.get("fx", {}))
	apply_pop(e.get("pop", {}))
	apply_reg(e.get("reg", {}))
	if e.has("rel"):
		apply_rel(e.rel)
	if e.has("pc"):
		pc = clampi(pc + int(e.pc), 0, MAX_PC)
	if e.has("fiscal"):
		fiscal_favors.append({"weeks": int(e.fiscal[0]), "amt": int(e.fiscal[1]), "who": String(PARTIES[p].name), "what": party_ask_text(p, id, level)})
	remember(p, "Nos concediste %s." % party_ask_text(p, id, level))

## Cierra (o no) el pacto negociado
func party_pact(p: String, kind: String) -> Dictionary:
	if not PARTIES.has(p):
		return {"ok": false, "msg": "Ese partido no existe."}
	if kind == "nada":
		deal = {}
		party_change(p, -3, "El presidente no quiso pactar con nosotros.")
		return {"ok": true, "msg": "Sin pacto con %s." % String(PARTIES[p].name)}
	if float(party_aff[p]) < float(PACT_NEED.get(kind, 50)) and not bool(deal.get("forced", false)):
		deal = {}
		return {"ok": false, "msg": "%s no está dispuesto a tanto: necesitáis %d de afinidad para un %s (tenéis %d)." % [String(PARTIES[p].leader), int(PACT_NEED[kind]), String(PACT_NAMES[kind]).to_lower(), int(party_aff[p])]}
	if not _spend():
		deal = {}
		return {"ok": false, "msg": "No quedan acciones esta semana."}
	if deal.has("ask"):
		party_apply_ask(p, String(deal.ask), int(deal.get("ask_level", 2)))
	treasury -= int(deal.get("price", 0))
	apply_fx(deal.get("fx", {}))
	if deal.has("pc"):
		pc = clampi(pc + int(deal.pc), 0, MAX_PC)
	if deal.has("commit"):
		var cm: Dictionary = deal.commit
		add_commitment(p, String(deal.get("who", faction_name(p))), int(cm.amount), String(cm.ask), int(cm.level), String(cm.what))
	var note: String = deal.get("note", "")
	deal = {}
	if kind == "puntual":
		pc = clampi(pc + 1, 0, MAX_PC)
		party_change(p, 3)
		log_line("%s te da su apoyo puntual en el Parlamento (+1 CP)." % String(PARTIES[p].name) + ((" (" + note + ")") if note != "" else ""))
	else:
		pacts[p] = kind
		party_change(p, 6)
		apply_fx({"stability": 3 if kind == "coalicion" else 1})
		log_line("%s con %s." % [String(PACT_NAMES[kind]), String(PARTIES[p].name)] + ((" (" + note + ")") if note != "" else ""))
	remember(p, "Firmamos: %s." % String(PACT_NAMES[kind]))
	return {"ok": true, "msg": "%s con %s" % [String(PACT_NAMES[kind]), String(PARTIES[p].name)], "diff": _finish()}

## Efecto semanal de los pactos
func _apply_pacts() -> void:
	if pacts.is_empty():
		return
	var seg := _full_snap()
	var names: Array = []
	for p in pacts.keys():
		var k := String(pacts[p])
		apply_fx({"stability": 1 if k == "coalicion" else 0.5})
		# los socios se desgastan si no se les cuida
		party_change(p, -1.5 if k == "coalicion" else -1.0)
		names.append("%s (%s)" % [String(PARTIES[p].name), String(PACT_NAMES[k]).to_lower()])
	_ledger_since(seg, "Pactos de gobierno: " + ", ".join(names), "you")

func parties_dict() -> Dictionary:
	return {"aff": party_aff, "pacts": pacts}

func parties_load(d) -> void:
	party_aff = {}
	pacts = {}
	if d is Dictionary:
		if d.get("aff", {}) is Dictionary:
			for p in d.aff:
				if PARTIES.has(p):
					party_aff[p] = float(d.aff[p])
		if d.get("pacts", {}) is Dictionary:
			for p in d.pacts:
				if PARTIES.has(p) and PACT_NAMES.has(String(d.pacts[p])):
					pacts[p] = String(d.pacts[p])
	for p in PARTY_ORDER:
		if not party_aff.has(p):
			party_aff[p] = float(PARTIES[p].aff)
		if not memory.has(p):
			memory[p] = []
		if not ask_plan.has(p):
			ask_plan[p] = ["ley", "favor"]
			ask_idx[p] = 0

# ---------------- v1.7: bandeja de firmas (expedientes, normas de la semana y sellos) ----------------
## Cada semana llegan expedientes al despacho. El jugador lee el texto de cada uno, lo compara
## con las normas vigentes y lo sella: APROBADO o DENEGADO. El Tribunal de Cuentas revisa los errores al cerrar la semana.
const TRAY_RULES := {
	"firma": {"from": 1, "short": "Firmado por el ministro", "kinds": ["contrato", "licencia", "nombramiento", "subvencion"], "text": "Debe llegar firmado por el ministro en persona: no vale una firma prometida ni delegada."},
	"sello": {"from": 1, "short": "Sello de la misma región", "kinds": ["contrato", "licencia", "subvencion"], "text": "El sello de la delegación debe ser de la misma región que el expediente."},
	"sancion": {"from": 2, "short": "Nada para empresas sancionadas", "kinds": ["contrato", "licencia"], "text": "Ninguna empresa del Registro de sancionadas puede recibir contratos ni licencias."},
	"tribunal": {"from": 3, "short": "Tribunal de Cuentas", "kinds": ["contrato"], "text": "Los contratos de más de {lim} M€ necesitan ya el informe favorable del Tribunal de Cuentas."},
	"caducidad": {"from": 4, "short": "Licencia aún vigente", "kinds": ["licencia"], "text": "Una licencia solo se renueva si sigue vigente esta semana ({sem}) o después."},
	"parentesco": {"from": 5, "short": "Sin familiares del Gobierno", "kinds": ["nombramiento"], "text": "Ningún cargo para familiares (de cualquier grado) de un miembro del Gobierno actual."},
	"zona": {"from": 6, "short": "Subvenciones solo en {zona}", "kinds": ["subvencion"], "text": "Esta semana Hacienda solo paga subvenciones en la región {zona}."},
}
const TRAY_RULE_ORDER := ["firma", "sello", "sancion", "tribunal", "caducidad", "parentesco", "zona"]
const TRAY_KIND := {
	"contrato": {"name": "CONTRATO PÚBLICO", "fid": "business"},
	"licencia": {"name": "RENOVACIÓN DE LICENCIA", "fid": "business"},
	"nombramiento": {"name": "NOMBRAMIENTO", "fid": "parties"},
	"subvencion": {"name": "SUBVENCIÓN", "fid": "unions"},
}
const TRAY_FIRMS := ["Obras Lindarte", "Construcciones Ebrel", "Grupo Morvane", "Hidráulicas Sorbe", "Talleres Quintanal", "Ferroviaria Altaval", "Puertos de Salinas", "Energías Borrel", "Limpiezas Duque", "Asfaltos Riomar", "Tecnologías Valdo", "Canteras Oyarzo"]
const TRAY_WORKS := ["el nuevo puente de la autovía", "la reforma del hospital comarcal", "el colector de aguas", "la red de fibra rural", "el puerto pesquero", "la rehabilitación de colegios", "el tranvía de la capital"]
const TRAY_ACTIVITIES := ["planta de reciclaje", "cantera de áridos", "mercado mayorista", "parque eólico", "fábrica de conservas", "almacén logístico"]
const TRAY_POSTS := ["Dirección General de Carreteras", "Presidencia del Puerto de Salinas", "Secretaría de Turismo", "Dirección del Instituto de Estadística", "Gerencia del Canal de Aguas"]
const TRAY_PEOPLE := ["Lucía Arrabal", "Tomás Ferrán", "Marina Escalé", "Iván Requena", "Sofía Albarrán", "Hugo Montiel", "Carmen Lizaso", "Raúl Ordóñez"]
const TRAY_ENTITIES := ["Cooperativa del Valle", "Asociación de Vecinos del Ensanche", "Banco de Alimentos del Sur", "Escuela Taller de Puerto Gris", "Club Deportivo Las Eras", "Red de Cuidadoras del Norte"]
const TRAY_MINISTERS := ["Economía", "Interior", "Fomento", "Hacienda"]
const TRAY_LETTERS := [
	{"kind": "licencia", "flaw": "caducidad", "who": "Amparo Lindes, panadera", "text": "Mi panadería lleva cuarenta años en el pueblo. La licencia caducó mientras estaba en el hospital. Si la cierran, se quedan sin pan tres aldeas."},
	{"kind": "subvencion", "flaw": "zona", "who": "Julián Sotés, alcalde de Peñarrubia", "text": "La riada se llevó el puente del pueblo. Sé que este mes no toca a nuestra región, pero sin ese dinero los niños no llegan a la escuela."},
	{"kind": "nombramiento", "flaw": "parentesco", "who": "Inés Varela, ingeniera", "text": "Soy la mejor candidata para dirigir el Canal de Aguas y tengo el informe que lo prueba. Mi único defecto es ser prima de un ministro."},
	{"kind": "contrato", "flaw": "tribunal", "who": "Comité de la fábrica de Altaval", "text": "El informe del Tribunal tardará meses y la obra da trabajo a 300 familias que llevan un año en paro. Le pedimos que firme ya."},
]

var tray: Array = []
var tray_rules: Array = []
var tray_registry: Array = []
var tray_limit := 20
var tray_zone := "Centro"
var tray_warnings := 0
var tray_stats := {"ok": 0, "bad": 0, "perfect": 0}

func tray_rule_text(id: String) -> String:
	return String(TRAY_RULES[id].text).replace("{lim}", str(tray_limit)).replace("{zona}", tray_zone).replace("{sem}", str(week))

func tray_rule_short(id: String) -> String:
	return String(TRAY_RULES[id].short).replace("{zona}", tray_zone)

func _tray_reset() -> void:
	tray = []
	tray_warnings = 0
	tray_stats = {"ok": 0, "bad": 0, "perfect": 0}
	tray_limit = rng.randi_range(15, 25)
	var firms: Array = TRAY_FIRMS.duplicate()
	_shuffle(firms)
	tray_registry = firms.slice(0, 3)
	_tray_new_week()

func _shuffle(a: Array) -> void:
	for i in range(a.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var tmp = a[i]
		a[i] = a[j]
		a[j] = tmp

func _pick(a: Array):
	return a[rng.randi_range(0, a.size() - 1)]

## Prepara la bandeja de la semana: normas vigentes y expedientes nuevos
func _tray_new_week() -> void:
	tray_rules = []
	for r in TRAY_RULE_ORDER:
		if week >= int(TRAY_RULES[r].from):
			tray_rules.append(r)
	tray_zone = String(_pick(REGIONS))
	# cada semana se sanciona a una empresa más (a partir de la tercera)
	if week >= 3 and tray_registry.size() < 3 + (week - 2) / 2:
		var free: Array = TRAY_FIRMS.filter(func(f): return not tray_registry.has(f))
		if not free.is_empty():
			tray_registry.append(_pick(free))
	tray = []
	var n := 3 if week <= 1 else (4 if week <= 3 else (5 if week <= 7 else 6))
	var titles: Array = []
	for i in n:
		var d := _tray_doc(i)
		for _try in 6:
			if not titles.has(String(d.title)):
				break
			d = _tray_doc(i)
		titles.append(String(d.title))
		tray.append(d)
	# siempre hay al menos un expediente limpio y uno irregular
	var nf := 0
	for d in tray:
		if not (d.flaws as Array).is_empty():
			nf += 1
	if nf == 0:
		var last: Dictionary = tray[n - 1]
		var appl: Array = tray_rules.filter(func(r): return (TRAY_RULES[r].kinds as Array).has(String(last.kind)))
		var f: String = _pick(appl)
		var nd := _tray_fields(String(last.kind), [f])
		for k in nd:
			last[k] = nd[k]
		last.flaws = [f]
	elif nf == n:
		var first: Dictionary = tray[0]
		var nd2 := _tray_fields(String(first.kind), [])
		for k in nd2:
			first[k] = nd2[k]
		first.flaws = []
		first.bribe = 0
	if week >= 2 and rng.randf() < 0.55:
		tray.append(_tray_letter(n))

func _tray_doc(i: int) -> Dictionary:
	var kinds: Array = ["contrato", "licencia", "subvencion"]
	if week >= 2:
		kinds.append("nombramiento")
	var k: String = _pick(kinds)
	var flaws: Array = []
	var appl: Array = tray_rules.filter(func(r): return (TRAY_RULES[r].kinds as Array).has(k))
	if rng.randf() < 0.45 and not appl.is_empty():
		flaws.append(_pick(appl))
		if week >= 7 and rng.randf() < 0.2:
			var other: Array = appl.filter(func(r): return not flaws.has(r))
			if not other.is_empty():
				flaws.append(_pick(other))
	var d := _tray_fields(k, flaws)
	d["id"] = "w%d_%d" % [week, i]
	d["flaws"] = flaws
	d["letter"] = false
	d["done"] = ""
	# sobornos: a veces un expediente irregular llega con un sobre
	d["bribe"] = rng.randi_range(3, 8) if (not flaws.is_empty() and week >= 3 and rng.randf() < 0.3) else 0
	return d

func _tray_letter(i: int) -> Dictionary:
	var L: Dictionary = _pick(TRAY_LETTERS)
	var k: String = L.kind
	var flaw: String = L.flaw
	var d := _tray_fields(k, [flaw] if tray_rules.has(flaw) else [])
	d["id"] = "w%d_c%d" % [week, i]
	d["flaws"] = [flaw] if tray_rules.has(flaw) else []
	d["letter"] = true
	d["letter_who"] = L.who
	d["letter_text"] = L.text
	d["done"] = ""
	d["bribe"] = 0
	return d

## v2.4: cada expediente es un texto breve. La primera frase dice qué se pide; las demás dan
## los datos que hay que vigilar. Algunas frases son trampas (incumplen una norma) y otras
## solo lo parecen (despistes), para que haya que leer con atención sin tardar mucho.
const TRAY_PURPOSES := ["abrir un comedor social", "reparar su sede", "un programa de empleo juvenil", "comprar material escolar", "un autobús para personas mayores"]

func _tray_firm(flaws: Array) -> String:
	if flaws.has("sancion"):
		return _pick(tray_registry)
	return _pick(TRAY_FIRMS.filter(func(f): return not tray_registry.has(f)))

func _tray_fields(k: String, flaws: Array) -> Dictionary:
	var reg: String = _pick(REGIONS)
	if k == "subvencion" and tray_rules.has("zona"):
		reg = _pick(REGIONS.filter(func(x): return x != tray_zone)) if flaws.has("zona") else tray_zone
	var seal := reg
	if flaws.has("sello"):
		seal = _pick(REGIONS.filter(func(x): return x != reg))
	var mini: String = _pick(TRAY_MINISTERS)
	var lines: Array = []   # [frase, norma que incumple o ""]
	var head := ""
	var head_rule := ""
	var title := ""
	var amount := 0
	match k:
		"contrato":
			var firm := _tray_firm(flaws)
			var work: String = _pick(TRAY_WORKS)
			amount = rng.randi_range(tray_limit + 2, tray_limit + 30) if flaws.has("tribunal") else rng.randi_range(5, tray_limit + 25)
			title = "%s · %s" % [firm, work]
			var de_work := ("del " + work.substr(3)) if work.begins_with("el ") else ("de " + work)
			if rng.randf() < 0.5:
				head = "%s pide el contrato %s, en la región %s, por %d M€." % [firm, de_work, reg, amount]
			else:
				head = "Se propone adjudicar %s, en la región %s, a %s por %d M€." % [work, reg, firm, amount]
			if flaws.has("sancion"):
				head_rule = "sancion"
			elif tray_rules.has("sancion") and rng.randf() < 0.35:
				lines.append(["Ganó el concurso frente a %s, que quedó fuera." % String(_pick(tray_registry)), ""])
			if flaws.has("tribunal"):
				lines.append([String(_pick(["El informe del Tribunal de Cuentas llegará el mes que viene.", "Por la urgencia de la obra, no se ha pedido informe al Tribunal de Cuentas.", "El Tribunal de Cuentas todavía está estudiando el expediente."])), "tribunal"])
			elif amount > tray_limit:
				lines.append([String(_pick(["Adjunta el informe favorable del Tribunal de Cuentas.", "El Tribunal de Cuentas ya ha dado su visto bueno."])), ""])
			elif rng.randf() < 0.5:
				lines.append([String(_pick(["El informe del Tribunal de Cuentas aún no ha llegado.", "No se ha pedido informe al Tribunal de Cuentas."])), ""])
		"licencia":
			var firm2 := _tray_firm(flaws)
			var act: String = _pick(TRAY_ACTIVITIES)
			var until: int = week - rng.randi_range(1, 3) if flaws.has("caducidad") else week + rng.randi_range(0, 6)
			title = "%s · %s" % [firm2, act]
			head = "%s pide renovar su licencia de %s en la región %s." % [firm2, act, reg]
			if flaws.has("sancion"):
				head_rule = "sancion"
			elif tray_rules.has("sancion") and rng.randf() < 0.3:
				lines.append(["Comparte nave con %s, pero son empresas distintas." % String(_pick(tray_registry)), ""])
			if flaws.has("caducidad"):
				lines.append([String(_pick(["La licencia actual es válida hasta la semana %d." % until, "La licencia actual venció en la semana %d, mientras se tramitaban los papeles." % until])), "caducidad"])
			elif until == week:
				lines.append(["La licencia actual vence esta misma semana, la %d." % week, ""])
			else:
				lines.append(["La licencia actual es válida hasta la semana %d." % until, ""])
		"nombramiento":
			var who: String = _pick(TRAY_PEOPLE)
			var post: String = _pick(TRAY_POSTS)
			title = "%s · %s" % [who, post]
			head = "Se propone a %s para la %s." % [who, post]
			if flaws.has("parentesco"):
				lines.append([String(_pick(["Su tío es el ministro de %s.", "Su hermano es el ministro de %s.", "Su suegra es la ministra de %s.", "Es primo segundo del ministro de %s, aunque apenas se tratan."])) % String(_pick(TRAY_MINISTERS)), "parentesco"])
			elif rng.randf() < 0.6:
				lines.append([String(_pick(["Su hermana es periodista en El Observador.", "Su padre fue ministro hace veinte años, con otro gobierno.", "Su tío es concejal de la oposición en Puerto Gris.", "No tiene ningún familiar en el Gobierno."])), ""])
			lines.append([String(_pick(["El informe de idoneidad es favorable.", "Tiene quince años de experiencia en el sector."])), ""])
		"subvencion":
			var ent: String = _pick(TRAY_ENTITIES)
			amount = rng.randi_range(1, 6)
			title = "%s · %d M€" % [ent, amount]
			head = "%s pide %d M€ para %s en la región %s." % [ent, amount, String(_pick(TRAY_PURPOSES)), reg]
			if flaws.has("zona"):
				head_rule = "zona"
	if k != "nombramiento":
		lines.append([String(_pick(["Lleva el sello de la delegación del %s.", "Sellado en la delegación del %s."])) % seal, "sello" if flaws.has("sello") else ""])
	if flaws.has("firma"):
		lines.append([String(_pick(["El ministro de %s lo firmará a la vuelta de su viaje.", "Lo firma el jefe de gabinete en nombre del ministro de %s.", "Tiene el visto bueno verbal del ministro de %s; la firma llegará después."])) % mini, "firma"])
	else:
		lines.append([String(_pick(["Firmado por el ministro de %s.", "Lo firma el ministro de %s.", "El ministro de %s lo firmó ayer, antes de salir de viaje."])) % mini, ""])
	_shuffle(lines)
	lines.push_front([head, head_rule])
	return {"kind": k, "title": title, "region": reg, "amount": amount, "text": lines}

## Frases del expediente (las partidas guardadas antes de la v2.4 traen campos sueltos)
func tray_lines(d: Dictionary) -> Array:
	var t: Array = d.get("text", [])
	if not t.is_empty():
		return t
	var out: Array = []
	for f in d.get("fields", []):
		out.append(["%s: %s." % [String(f[0]), String(f[1])], ""])
	return out

## La frase que incumple una norma (para explicar el error del Tribunal)
func tray_trap(d: Dictionary, rule: String) -> String:
	for l in tray_lines(d):
		if String(l[1]) == rule:
			return String(l[0])
	return ""

func tray_pending() -> int:
	var n := 0
	for d in tray:
		if String(d.done) == "":
			n += 1
	return n

func _tray_find(id: String) -> Dictionary:
	for d in tray:
		if String(d.id) == id:
			return d
	return {}

## Sella un expediente. Solo el soborno tiene efecto inmediato; el resto se juzga al cerrar la semana.
func tray_stamp(doc_id: String, approve: bool) -> Dictionary:
	var d := _tray_find(doc_id)
	if d.is_empty() or String(d.done) != "" or over:
		return {"ok": false, "msg": "Ese expediente ya está sellado."}
	d.done = "aprobado" if approve else "denegado"
	var msg := "Expediente %s." % d.done
	if int(d.bribe) > 0:
		var seg := _full_snap()
		if approve:
			treasury += int(d.bribe)
			apply_fx({"corruption": 4})
			blackmail_risk = minf(blackmail_risk + 0.1, 0.6)
			msg = "Aprobado. Te quedas el sobre: +%d M€ a los fondos reservados." % int(d.bribe)
			_ledger_since(seg, "Aceptas un sobre de %d M€ en un expediente" % int(d.bribe), "you")
			fame_change("limpieza", -5, "Te quedaste un sobre de la bandeja de firmas")
		else:
			apply_fx({"corruption": -2})
			apply_rel({"media": 2})
			msg = "Denegado. Devuelves el sobre y lo denuncias."
			_ledger_since(seg, "Denuncias un intento de soborno", "you")
			fame_change("limpieza", 1, "Denunciaste un soborno")
	return {"ok": true, "msg": msg}

## El Tribunal de Cuentas revisa la bandeja al cerrar la semana
func _judge_tray() -> void:
	if tray.is_empty():
		return
	var seg := _full_snap()
	var good := 0
	var errs: Array = []
	var pending := 0
	var letters_ok := 0
	for d in tray:
		var done := String(d.done)
		var flawed: bool = not (d.flaws as Array).is_empty()
		var fid: String = TRAY_KIND[d.kind].fid
		var reg: String = d.region
		if done == "":
			pending += 1
			continue
		if bool(d.letter):
			if done == "aprobado":
				apply_pop({reg: 3})
				apply_fx({"corruption": 1})
				letters_ok += 1
			else:
				apply_pop({reg: -1})
			continue
		if done == "aprobado" and not flawed:
			good += 1
			apply_rel({fid: 1})
			apply_pop({reg: 1})
		elif done == "denegado" and flawed:
			good += 1
			apply_fx({"corruption": -1})
		elif done == "aprobado" and flawed:
			apply_fx({"corruption": 2})
			tray_warnings += 1
			var fr := String(d.flaws[0])
			var trap := tray_trap(d, fr)
			errs.append("Aprobaste «%s»: %s (norma: %s)" % [String(d.title), ("decía «%s»" % trap) if trap != "" else "era irregular", tray_rule_short(fr).to_lower()])
		else:
			apply_rel({fid: -1})
			apply_pop({reg: -1})
			errs.append("Denegaste «%s», que estaba en regla" % String(d.title))
	if pending > 0:
		apply_fx({"stability": -float(pending) * 0.5})
	tray_stats.ok = int(tray_stats.ok) + good
	tray_stats.bad = int(tray_stats.bad) + errs.size()
	var cause := "Bandeja de firmas: %d bien" % good
	if not errs.is_empty():
		cause += ", %d errores" % errs.size()
	if pending > 0:
		cause += ", %d sin firmar" % pending
	if letters_ok > 0:
		cause += ", %d excepciones por carta" % letters_ok
	if errs.is_empty() and pending == 0 and good >= 3:
		pc = clampi(pc + 1, 0, MAX_PC)
		tray_stats.perfect = int(tray_stats.perfect) + 1
		cause += " · bandeja impecable (+1 CP)"
	_ledger_since(seg, cause, "you")
	for e in errs:
		log_line("Tribunal de Cuentas: " + e + ".")
	if not errs.is_empty():
		texts.push_front({"week": week, "from": "Tribunal de Cuentas", "text": "Aviso %d: %s." % [tray_warnings, "; ".join(errs)], "urgent": false})
	var w0 := tray_warnings - errs.filter(func(e): return String(e).begins_with("Aprobaste")).size()
	if tray_warnings / 3 > w0 / 3:
		seg = _full_snap()
		apply_pop({"all": -3})
		apply_fx({"stability": -2})
		moves.append({"fid": "media", "hostile": true, "text": "El Tribunal de Cuentas acumula %d avisos al gobierno por firmas irregulares" % tray_warnings})
		_ledger_since(seg, "La prensa publica los avisos del Tribunal de Cuentas", "world")

func tray_dict() -> Dictionary:
	return {"tray": tray, "rules": tray_rules, "registry": tray_registry, "limit": tray_limit, "zone": tray_zone, "warnings": tray_warnings, "stats": tray_stats}

func tray_load(d) -> void:
	if not (d is Dictionary) or not d.has("tray"):
		_tray_reset()
		return
	tray = d.tray
	tray_rules = d.get("rules", [])
	tray_registry = d.get("registry", [])
	tray_limit = int(d.get("limit", 20))
	tray_zone = String(d.get("zone", "Centro"))
	tray_warnings = int(d.get("warnings", 0))
	tray_stats = d.get("stats", {"ok": 0, "bad": 0, "perfect": 0})

# ---------------- v2.2: impacto de las decisiones y cierre de semana ----------------
## Las leyes en vigor pesan un 50 % más cada semana
const LAW_POWER := 1.5
## Si la confianza de una facción cambia 8 o más en la semana, reacciona al cerrarla
const REACT_DELTA := 8.0
## Parte de lo que provoca tu decisión sobre el asunto que vuelve al cerrar la semana
const ECHO_SHARE := 0.5
## Variación de apoyo en una región que provoca una reacción en la calle
const REG_REACT := 4.0
## Nota de la semana: [umbral, letra, título, premio o castigo]
const GRADES := [
	[14.0, "A", "Semana sobresaliente", "El partido cierra filas contigo: +1 capital político y +4 de confianza de los partidos."],
	[5.0, "B", "Buena semana", "Buena prensa: +1 de apoyo en todo el país."],
	[-5.0, "C", "Semana normal", "Sin premio ni castigo."],
	[-14.0, "D", "Mala semana", "Murmullos en el partido: −2 de confianza de los partidos."],
	[-9999.0, "E", "Semana desastrosa", "El partido duda de ti: −1 capital político, −4 de confianza de los partidos y −2 de estabilidad."],
]
const REGION_ART := {"Norte": "el Norte", "Centro": "el Centro", "Sur": "el Sur"}

var echoes: Array = []
var streak := 0
var week_base: Dictionary = {}

func _mul(d: Dictionary, k: float) -> Dictionary:
	var out := {}
	for key in d:
		out[key] = float(d[key]) * k
	return out

## Apunta una consecuencia que llega al cerrar la semana «due»
func _queue_echo(due: int, cause: String, eff: Dictionary, kind: String) -> void:
	var e := {"due": due, "cause": cause, "kind": kind, "from": week}
	for k in ["fx", "pop", "rel"]:
		if eff.has(k) and not (eff[k] as Dictionary).is_empty():
			e[k] = eff[k]
	if eff.has("tre"):
		e["tre"] = float(eff.tre)
	if e.size() > 4:
		echoes.append(e)

## La calle y las facciones siguen hablando de tu decisión: vuelve la mitad de su efecto en apoyo y confianza
func _echo_decision(c: Dictionary, title: String) -> void:
	var pop := {}
	for k in c.get("pop", {}):
		var v := float(c.pop[k]) * ECHO_SHARE
		if absf(v) >= 0.5:
			pop[k] = v
	var rel := {}
	for k in c.get("rel", {}):
		var v2 := float(c.rel[k]) * ECHO_SHARE
		if absf(v2) >= 1.0:
			rel[k] = v2
	_queue_echo(week, "Se sigue hablando de tu decisión sobre «%s»" % title, {"pop": pop, "rel": rel}, "decision")

func _apply_echoes() -> void:
	for e in echoes.duplicate():
		if int(e.due) > week:
			continue
		var seg := _full_snap()
		apply_fx(e.get("fx", {}))
		apply_pop(e.get("pop", {}))
		apply_rel(e.get("rel", {}))
		treasury += float(e.get("tre", 0))
		echoes.erase(e)
		_ledger_since(seg, String(e.cause), "you")

## Las regiones donde tu apoyo se movió mucho reaccionan en la calle
func _region_reactions() -> Array:
	var out: Array = []
	var base: Dictionary = week_start.get("r", {})
	for r in REGIONS:
		var d: float = float(regions[r].support) - float(base.get(r, regions[r].support))
		var item := {"r": r, "d": int(round(d)), "mood": "flat", "text": "%s espera" % _cap1(String(REGION_ART[r])), "short": "sin cambios"}
		var seg := _full_snap()
		if d >= REG_REACT:
			apply_reg({r: {"stability": 2}})
			item.mood = "up"
			item.text = "%s te aclama" % _cap1(String(REGION_ART[r]))
			item.short = "te aclama"
			_ledger_since(seg, "Ambiente de fiesta en %s: tu apoyo sube con fuerza" % String(REGION_ART[r]), "world")
		elif d <= -REG_REACT:
			apply_reg({r: {"stability": -2}})
			item.mood = "down"
			item.text = "%s te da la espalda" % _cap1(String(REGION_ART[r]))
			item.short = "te da la espalda"
			if d <= -REG_REACT * 2:
				apply_fx({"stability": -1})
				item.text = "Manifestaciones en %s" % String(REGION_ART[r])
				item.short = "manifestaciones"
			_ledger_since(seg, "Malestar en %s: tu apoyo cae con fuerza" % String(REGION_ART[r]), "world")
		out.append(item)
	return out

func _cap1(t: String) -> String:
	return t.substr(0, 1).to_upper() + t.substr(1)

## Puntuación de la semana entre dos fotos
func week_score(a: Dictionary, b: Dictionary) -> float:
	if a.is_empty() or b.is_empty():
		return 0.0
	var sc := (float(b.pop) - float(a.pop)) * 3.0
	sc += (float(b.tre) - float(a.tre)) * 0.06
	sc += float(int(b.pc) - int(a.pc)) * 2.0
	sc += (float(b.m.stability) - float(a.m.stability)) * 0.4
	sc -= (float(b.m.corruption) - float(a.m.corruption)) * 0.3
	for k in ["economy", "employment", "security"]:
		sc += (float(b.m[k]) - float(a.m[k])) * 0.25
	for k in ["media", "unions", "business", "parties"]:
		sc += (float(b.f[k]) - float(a.f[k])) * 0.08
	return sc + 4.5   # compensa el desgaste fijo de gobernar (−1,5 de apoyo por semana)

## Nota que tendrías si cerraras ahora la semana (sin contar lo que pasa al cerrarla)
func provisional_grade() -> Array:
	return _grade_for(week_score(week_base, _full_snap()))

func _grade_for(score: float) -> Array:
	for x in GRADES:
		if score >= float(x[0]):
			return x
	return GRADES[GRADES.size() - 1]

func _grade_week() -> Dictionary:
	var score := week_score(week_base, _full_snap())
	var g: Array = _grade_for(score)
	var letter := String(g[1])
	var seg := _full_snap()
	match letter:
		"A":
			pc = clampi(pc + 1, 0, MAX_PC)
			apply_rel({"parties": 4})
		"B":
			apply_pop({"all": 1})
		"D":
			apply_rel({"parties": -2})
		"E":
			pc = clampi(pc - 1, 0, MAX_PC)
			apply_rel({"parties": -4})
			apply_fx({"stability": -2})
	if letter in ["A", "B"]:
		streak = maxi(streak, 0) + 1
	elif letter in ["D", "E"]:
		streak = mini(streak, 0) - 1
	else:
		streak = 0
	var extra := ""
	if streak >= 3:
		apply_pop({"all": 1})
		extra = " Racha de %d semanas buenas: +1 de apoyo extra." % streak
	elif streak <= -3:
		apply_rel({"parties": -2})
		apply_fx({"stability": -1})
		extra = " %d semanas malas seguidas: crisis de liderazgo (−2 de confianza de los partidos, −1 de estabilidad)." % -streak
	_ledger_since(seg, "Nota de la semana: %s · %s" % [letter, String(g[2])], "you")
	return {"letter": letter, "title": String(g[2]), "reward": String(g[3]) + extra, "score": snappedf(score, 0.1)}

## Peso de una línea del parte para el jugador (positivo = le ayuda)
func entry_impact(d: Array) -> float:
	var sc := 0.0
	for x in d:
		var key := String(x[0])
		var v := float(x[2])
		match key:
			"pop": sc += v * 3.0
			"tre": sc += v * 0.06
			"pc": sc += v * 2.0
			"stability": sc += v * 0.4
			"corruption": sc -= v * 0.3
			"debt": sc -= v * 0.2
			"economy", "employment", "security": sc += v * 0.25
			_:
				if key.begins_with("f_") and key != "f_criminal":
					sc += v * 0.08
				elif key.begins_with("r_"):
					sc += v * 0.8
	return sc

## La línea del parte que más pesó: tu decisión principal (best=true) o lo que más te hundió
func _top_entry(best: bool) -> Dictionary:
	var pick := {}
	var val := 0.0
	for e in ledger:
		var c0 := String(e.cause)
		if c0.begins_with("Nota de la semana") or (not best and (c0.begins_with("Desgaste del gobierno") or c0.begins_with("Ingresos y gastos fijos"))):
			continue
		var imp := entry_impact(e.d)
		if best:
			if e.who != "you":
				continue
			if pick.is_empty() or absf(imp) > absf(val):
				pick = e
				val = imp
		elif imp < val:
			pick = e
			val = imp
	if pick.is_empty():
		return {}
	return {"cause": String(pick.cause).split(" ⟶ ")[0].trim_suffix("."), "d": (pick.d as Array).slice(0, 4), "impact": snappedf(val, 0.1), "who": pick.who}

## Lo que ya se sabe que llegará al cerrar la próxima semana
func _coming_next() -> Array:
	var out: Array = []
	for e in echoes:
		if int(e.due) <= week + 1:
			out.append(String(e.cause))
	for p in deferred:
		if int(p.due) <= week + 1:
			out.append("Vence el pago aplazado a %s: %d M€" % [String(p.who), int(p.amount)])
	for p in promises:
		if int(p.due) <= week + 1:
			out.append("Se acaba el plazo de tu promesa a %s: %s" % [faction_name(p.fid), String(p.text)])
	if not laws.is_empty():
		out.append("Tus %d leyes en vigor seguirán actuando" % laws.size() if laws.size() > 1 else "Tu ley en vigor seguirá actuando")
	return out

## Efectos de un decreto en palabras: [[texto, bueno], ...]
func effect_chips(eff: Dictionary, cost: int = 0) -> Array:
	var out: Array = []
	if cost > 0:
		out.append(["Tesoro −%d M€" % cost, false])
	if float(eff.get("tre", 0)) != 0:
		var t := int(eff.tre)
		out.append([("Tesoro +%d M€" if t > 0 else "Tesoro −%d M€") % absi(t), t > 0])
	for k in eff.get("pop", {}):
		var v := int(eff.pop[k])
		var where := "en todo el país" if k == "all" else "en " + String(REGION_ART.get(k, k))
		out.append(["Apoyo %s %s" % [where, _sgn(v)], v > 0])
	for k in eff.get("fx", {}):
		var v2 := int(eff.fx[k])
		var good := v2 < 0 if k in ["corruption", "debt"] else v2 > 0
		out.append(["%s %s" % [METRIC_NAMES[k], _sgn(v2)], good])
	for k in eff.get("rel", {}):
		var v3 := int(eff.rel[k])
		var who := "Redes criminales" if k == "criminal" else String(FACTION_DEFS[k].short)
		out.append(["%s %s" % [who, _sgn(v3)], v3 > 0 if k != "criminal" else v3 < 0])
	return out

func _sgn(v: int) -> String:
	return ("+%d" % v) if v > 0 else ("−%d" % absi(v))

## Por qué un decreto te viene bien ahora («» si no hay motivo claro)
func decree_fit(id: String) -> String:
	match id:
		"anuncios":
			if popularity() < 45: return "Tu popularidad está baja (%d %%)" % int(round(popularity()))
		"fiesta":
			if float(metrics.stability) < 45: return "La estabilidad está baja"
		"subsidio":
			for r in ["Norte", "Sur"]:
				if concern(r) == "empleo": return "Al %s le preocupa el empleo" % r
			if float(metrics.employment) < 45: return "El empleo está bajo"
		"toque":
			if float(metrics.security) < 40: return "La seguridad está bajo mínimos"
			for r in REGIONS:
				if concern(r) == "seguridad": return "Al %s le preocupa la seguridad" % r
		"indulto":
			if float(factions.business.trust) < 45: return "Los empresarios desconfían de ti"
		"auditoria":
			if float(metrics.corruption) > 45: return "La corrupción está alta"
			for r in REGIONS:
				if concern(r) == "corrupcion": return "Al %s le preocupa la corrupción" % r
	return ""

func v22_dict() -> Dictionary:
	return {"echoes": echoes, "streak": streak, "week_base": week_base}

func v22_load(d) -> void:
	echoes = []
	streak = 0
	week_base = {}
	if d is Dictionary:
		echoes = d.get("echoes", []) if d.get("echoes", []) is Array else []
		streak = int(d.get("streak", 0))
		week_base = d.get("week_base", {}) if d.get("week_base", {}) is Dictionary else {}
	if week_base.is_empty():
		week_base = week_start.duplicate(true) if not week_start.is_empty() else _full_snap()

# ---------------- v2.7: tu político (pasado, secreto y fama) ----------------
## De dónde viene el presidente: amigos y enemigos de partida y una vieja amistad.
const ORIGINS := {
	"sindicato": {"name": "Del sindicato", "desc": "Fuiste secretario del metal en el Norte.", "gain": "Sindicatos +12 · Norte +3", "cost": "Empresarios −8", "friend": "unions", "rel": {"unions": 12, "business": -8}, "pop": {"Norte": 3}, "treasury": 0, "fame": {}, "fx": {}, "knows": "", "bond": "compartisteis piquete en la huelga del metal de 2009"},
	"empresa": {"name": "De la empresa", "desc": "Levantaste una empresa de transportes desde cero.", "gain": "Empresarios +12 · Tesoro +15 M€", "cost": "Sindicatos −8", "friend": "business", "rel": {"business": 12, "unions": -8}, "pop": {}, "treasury": 15, "fame": {}, "fx": {}, "knows": "", "bond": "os sentasteis juntos en el consejo de la Cámara de Comercio"},
	"juzgado": {"name": "Del juzgado", "desc": "Fuiste juez anticorrupción en Salinas.", "gain": "Corrupción −6 · Medios +6 · conoces el secreto de las Redes", "cost": "Redes −10", "friend": "", "rel": {"media": 6, "criminal": -10}, "pop": {}, "treasury": 0, "fame": {}, "fx": {"corruption": -6}, "knows": "criminal", "bond": ""},
	"redaccion": {"name": "De la redacción", "desc": "Fuiste periodista de investigación.", "gain": "Medios +12 · empiezas con fama de Cercano", "cost": "Partidos −6", "friend": "media", "rel": {"media": 12, "parties": -6}, "pop": {}, "treasury": 0, "fame": {"cercania": 65}, "fx": {}, "knows": "", "bond": "trabajasteis puerta con puerta en la misma redacción"},
	"ayuntamiento": {"name": "Del ayuntamiento", "desc": "Fuiste alcalde de un pueblo del Sur.", "gain": "Partidos +8 · Sur +5 · algo de fama de Cercano", "cost": "Tesoro −5 M€", "friend": "parties", "rel": {"parties": 8}, "pop": {"Sur": 5}, "treasury": -5, "fame": {"cercania": 58}, "fx": {}, "knows": "", "bond": "hicisteis juntos la campaña municipal de hace diez años"},
}
const ORIGIN_ORDER := ["sindicato", "empresa", "juzgado", "redaccion", "ayuntamiento"]
const OWN_SECRETS := {
	"tesis": {"name": "Tesis copiada", "text": "copiaste parte de tu tesis doctoral", "hit": "Popularidad −3 · Palabra −10", "reveal": {"pop": {"all": -3}, "fame": {"palabra": -10}, "fx": {}, "rel": {}}},
	"empresa_familiar": {"name": "Empresa familiar", "text": "la empresa de tu familia tiene contratos públicos", "hit": "Corrupción +6 · Limpieza −15 · Medios −6", "reveal": {"pop": {}, "fame": {"limpieza": -15}, "fx": {"corruption": 6}, "rel": {"media": -6}}},
	"amigo_puerto": {"name": "Amigo del puerto", "text": "un amigo de la infancia trabaja para la red del puerto de Salinas", "hit": "Popularidad −4 · Limpieza −10 · Seguridad −2", "reveal": {"pop": {"all": -4}, "fame": {"limpieza": -10}, "fx": {"security": -2}, "rel": {}}},
}
const SECRET_ORDER := ["tesis", "empresa_familiar", "amigo_puerto"]
const FAME_KEYS := ["palabra", "mano", "limpieza", "cercania"]
const FAME_NAMES := {"palabra": "Palabra", "mano": "Mano", "limpieza": "Limpieza", "cercania": "Cercanía"}
const FAME_LABELS := {"palabra": ["De palabra", "Mentiroso"], "mano": ["Duro", "Conciliador"], "limpieza": ["Limpio", "Comprador"], "cercania": ["Cercano", "Distante"]}
const FAME_HIGH := 65.0
const FAME_LOW := 35.0
const FAME_ACTION := {"briefing": ["cercania", 2], "open_data": ["limpieza", 3], "deny": ["cercania", -4], "investigate": ["limpieza", 3], "sanctions": ["mano", 2], "pact": ["limpieza", -12], "gradual": ["mano", -2], "commission": ["mano", -2], "agreement": ["mano", -2], "reject": ["mano", 2], "hardline": ["mano", 2]}
const COMMIT_WEEKS := 2
const SECRET_ASK_AT := 60.0

var player: Dictionary = {"name": "Presidente", "origin": "", "secret": ""}
var fame: Dictionary = {}
var fame_log: Array = []
var fame_caps: Dictionary = {}
var fame_week: Dictionary = {}
var fame_news: Array = []
var fame_report: Array = []
var secret_heat := 0.0
var secret_state := "hidden"
var commitments: Array = []
var friend_used := false
var friend_due := 0
var personal_done: Dictionary = {}
var met_this_week := false

func _v27_reset() -> void:
	player = {"name": "Presidente", "origin": "", "secret": ""}
	fame = {}
	for k in FAME_KEYS:
		fame[k] = 50.0
	fame_log = []
	fame_caps = {}
	fame_week = fame.duplicate()
	fame_news = []
	fame_report = []
	secret_heat = 0.0
	secret_state = "hidden"
	commitments = []
	friend_used = false
	friend_due = 0
	personal_done = {}
	met_this_week = false

## Elige pasado y secreto al empezar (tras new_game)
func set_identity(pname: String, origin: String, secret: String) -> void:
	player = {"name": pname.strip_edges() if pname.strip_edges() != "" else "Presidente", "origin": origin if ORIGINS.has(origin) else "", "secret": secret if OWN_SECRETS.has(secret) else ""}
	var o: Dictionary = ORIGINS.get(player.origin, {})
	if o.is_empty():
		return
	for fid in o.rel:
		if factions.has(fid):
			factions[fid].trust = clampf(factions[fid].trust + float(o.rel[fid]), 0, 100)
	apply_pop(o.pop)
	apply_fx(o.fx)
	treasury += int(o.treasury)
	for k in o.fame:
		fame[k] = float(o.fame[k])
	if String(o.knows) != "":
		investigated[String(o.knows)] = true
	if String(o.friend) != "":
		remember(String(o.friend), "Conoce al presidente de antes: %s." % String(o.bond))
	fame_week = fame.duplicate()
	week_start = _full_snap()
	week_base = _full_snap()

func friend_fid() -> String:
	return String(ORIGINS.get(String(player.get("origin", "")), {}).get("friend", ""))

## Mueve un rasgo de fama. cap_key evita que la misma fuente cuente dos veces (p. ej. en una reunión).
func fame_change(k: String, d: float, why: String, cap_key: String = "") -> float:
	if not fame.has(k) or d == 0.0:
		return 0.0
	if cap_key != "":
		var ck := k + "|" + cap_key
		if fame_caps.has(ck):
			return 0.0
		fame_caps[ck] = true
	var before: float = fame[k]
	fame[k] = clampf(before + d, 0, 100)
	var applied: float = fame[k] - before
	if applied != 0.0:
		fame_log.push_front({"k": k, "d": applied, "why": why, "week": week})
		if fame_log.size() > 40:
			fame_log.resize(40)
	return applied

func fame_label(k: String) -> String:
	var v: float = float(fame.get(k, 50.0))
	if v >= FAME_HIGH:
		return String(FAME_LABELS[k][0])
	if v <= FAME_LOW:
		return String(FAME_LABELS[k][1])
	return ""

func fame_labels() -> Array:
	var out: Array = []
	for k in FAME_KEYS:
		var l := fame_label(k)
		if l != "":
			out.append(l)
	return out

func fame_causes(k: String, n: int = 3) -> Array:
	var out: Array = []
	for e in fame_log:
		if String(e.k) == k:
			out.append(e)
			if out.size() >= n:
				break
	return out

## Lo que los personajes saben del presidente (va en su ficha de IA)
func fame_prompt() -> String:
	var o: Dictionary = ORIGINS.get(String(player.get("origin", "")), {})
	var parts: Array = []
	parts.append("El presidente se llama %s." % String(player.get("name", "Presidente")))
	if not o.is_empty():
		parts.append("Viene %s: %s" % [String(o.name).to_lower(), String(o.desc)])
	var labels := fame_labels()
	parts.append("Lo que se dice de él: %s." % (", ".join(labels) if not labels.is_empty() else "aún no tiene fama clara"))
	if secret_state == "revealed" or secret_state == "confessed":
		parts.append("Todo el país sabe que %s." % String(OWN_SECRETS.get(String(player.secret), {}).get("text", "")))
	return " ".join(parts)

func origin_name() -> String:
	return String(ORIGINS.get(String(player.get("origin", "")), {}).get("name", ""))

# --- Compromisos (promesas hechas en una reunión) ---
func add_commitment(fid: String, who: String, amount: int, ask: String, level: int, what: String) -> void:
	commitments.append({"fid": fid, "who": who, "amount": amount, "ask": ask, "level": level, "what": what, "due": week + COMMIT_WEEKS, "from": week})
	if memory.has(fid):
		remember(fid, "El presidente prometió %s antes de acabar la semana %d." % [what, week + COMMIT_WEEKS])
	log_line("Prometes a %s: %s (antes de acabar la semana %d)." % [who, what, week + COMMIT_WEEKS])

func _rel_one(fid: String, v: float) -> void:
	if PARTIES.has(fid):
		party_change(fid, v)
	elif factions.has(fid):
		apply_rel({fid: v})

func fulfill_commitment(i: int) -> Dictionary:
	if i < 0 or i >= commitments.size() or over:
		return {"ok": false, "msg": "Ese compromiso ya no está pendiente."}
	var c: Dictionary = commitments[i]
	_begin()
	treasury -= int(c.amount)
	var ask := String(c.get("ask", ""))
	if ask != "":
		if PARTIES.has(String(c.fid)):
			party_apply_ask(String(c.fid), ask, int(c.level))
		else:
			apply_ask(ask, int(c.level), String(c.fid))
	_rel_one(String(c.fid), 4)
	fame_change("palabra", 6, "Cumpliste lo que prometiste a %s" % String(c.who))
	if memory.has(String(c.fid)):
		remember(String(c.fid), "El presidente cumplió su palabra: %s." % String(c.what))
	commitments.remove_at(i)
	log_line("Cumples tu palabra con %s: %s." % [String(c.who), String(c.what)])
	return {"ok": true, "msg": "Palabra cumplida con %s" % String(c.who), "diff": _finish()}

func _commitments_due() -> void:
	for c in commitments.duplicate():
		if week >= int(c.due):
			_rel_one(String(c.fid), -14)
			fame_change("palabra", -15, "No cumpliste lo que prometiste a %s" % String(c.who))
			if memory.has(String(c.fid)):
				remember(String(c.fid), "Sem. %d: el presidente le prometió %s y no cumplió." % [int(c.from), String(c.what)])
			moves.append({"fid": "media", "hostile": true, "text": "PORTADA: «%s promete y no cumple». %s se siente engañado." % [String(player.name), String(c.who)]})
			log_line("Incumples tu palabra con %s." % String(c.who))
			commitments.erase(c)

# --- Tu secreto ---
func _secret_hit(full: bool) -> void:
	var s: Dictionary = OWN_SECRETS.get(String(player.secret), {})
	if s.is_empty():
		return
	var k := 1.0 if full else 0.5
	var r: Dictionary = s.reveal
	apply_pop(_mul(r.pop, k))
	apply_fx(_mul(r.fx, k))
	var rel: Dictionary = _mul(r.rel, k)
	if not rel.is_empty():
		apply_rel(rel)
	for f in r.fame:
		fame_change(String(f), float(r.fame[f]) * k, "Sale a la luz que %s" % String(s.text))

func confess_secret() -> Dictionary:
	if String(player.secret) == "" or secret_state == "confessed" or secret_state == "revealed" or over:
		return {"ok": false, "msg": "No hay nada que confesar."}
	_begin()
	_confess_core()
	return {"ok": true, "msg": "Has confesado tu secreto", "diff": _finish()}

func _confess_core() -> void:
	if String(player.secret) == "" or secret_state == "confessed" or secret_state == "revealed":
		return
	_secret_hit(false)
	fame_change("palabra", 10, "Confesaste tu secreto antes de que saliera")
	secret_state = "confessed"
	secret_heat = 0.0
	log_line("Confiesas en público que %s." % String(OWN_SECRETS[player.secret].text))
	moves.append({"fid": "media", "hostile": false, "text": "%s confiesa: «%s». Unos le critican, otros valoran la sinceridad." % [String(player.name), _cap1(String(OWN_SECRETS[player.secret].text))]})

func reveal_secret() -> void:
	if String(player.secret) == "" or secret_state == "confessed" or secret_state == "revealed":
		return
	_secret_hit(true)
	if secret_state == "denied":
		fame_change("palabra", -15, "Negaste tu secreto y era verdad")
	secret_state = "revealed"
	secret_heat = 0.0
	moves.append({"fid": "media", "hostile": true, "text": "EXCLUSIVA: %s. El presidente lo había ocultado." % _cap1(String(OWN_SECRETS[player.secret].text))})
	log_line("Sale a la luz tu secreto: %s." % String(OWN_SECRETS[player.secret].text))

func _secret_week() -> void:
	if String(player.secret) == "" or secret_state == "confessed" or secret_state == "revealed":
		return
	if secret_state == "silenced":
		secret_heat += 2.0
	else:
		secret_heat += 4.0
		if factions.media.trust < 35:
			secret_heat += 6.0
	if secret_state == "denied":
		secret_heat += 6.0
	if secret_heat >= 100.0:
		reveal_secret()

## Cierre de semana v2.7 (antes de las elecciones)
func _v27_week() -> void:
	_commitments_due()
	_secret_week()
	if not met_this_week:
		fame_change("cercania", -3, "Una semana entera sin reunirte con nadie")
	fame_report = []
	fame_news = []
	for k in FAME_KEYS:
		var d: float = float(fame[k]) - float(fame_week.get(k, 50.0))
		if absf(d) >= 1.0:
			var why: Array = []
			for e in fame_log:
				if int(e.week) == week and String(e.k) == k and why.size() < 2:
					why.append(String(e.why))
			fame_report.append({"k": k, "d": int(round(d)), "why": why, "label": fame_label(k)})
		var lb_old := _label_for(k, float(fame_week.get(k, 50.0)))
		var lb_new := fame_label(k)
		if lb_new != lb_old:
			fame_news.append({"k": k, "old": lb_old, "new": lb_new})
	fame_week = fame.duplicate()
	fame_caps = {}
	met_this_week = false

func _label_for(k: String, v: float) -> String:
	if v >= FAME_HIGH:
		return String(FAME_LABELS[k][0])
	if v <= FAME_LOW:
		return String(FAME_LABELS[k][1])
	return ""

## Frase final: cómo te recordará Valdoria
func legacy_line() -> String:
	var best := ""
	var bd := 0.0
	for k in FAME_KEYS:
		var d := absf(float(fame[k]) - 50.0)
		if d > bd:
			bd = d
			best = k
	var nm := String(player.get("name", "Presidente"))
	if best == "" or bd < 8.0:
		return "Valdoria recordará a %s como un presidente sin un perfil claro: ni amado ni odiado." % nm
	var high: bool = float(fame[best]) >= 50.0
	var L := {
		"palabra": ["el presidente que siempre cumplía lo que prometía", "el presidente cuyas promesas no valían nada"],
		"mano": ["el presidente de mano de hierro", "el presidente que lo arreglaba todo dialogando"],
		"limpieza": ["el presidente de las manos limpias", "el presidente que compraba voluntades"],
		"cercania": ["el presidente que siempre daba la cara", "el presidente que gobernaba encerrado en su despacho"],
	}
	return "Valdoria recordará a %s como %s." % [nm, String(L[best][0 if high else 1])]

func v27_dict() -> Dictionary:
	return {"player": player, "fame": fame, "fame_log": fame_log, "fame_caps": fame_caps, "fame_week": fame_week, "fame_news": fame_news, "fame_report": fame_report, "secret_heat": secret_heat, "secret_state": secret_state, "commitments": commitments, "friend_used": friend_used, "friend_due": friend_due, "personal_done": personal_done, "met_this_week": met_this_week}

func v27_load(d) -> void:
	_v27_reset()
	if not d is Dictionary:
		return
	if d.get("player") is Dictionary:
		for k in ["name", "origin", "secret"]:
			player[k] = String(d.player.get(k, player[k]))
	if d.get("fame") is Dictionary:
		for k in FAME_KEYS:
			fame[k] = clampf(float(d.fame.get(k, 50.0)), 0, 100)
	fame_log = d.get("fame_log", []) if d.get("fame_log", []) is Array else []
	fame_caps = d.get("fame_caps", {}) if d.get("fame_caps", {}) is Dictionary else {}
	fame_week = d.get("fame_week", fame.duplicate()) if d.get("fame_week") is Dictionary else fame.duplicate()
	fame_news = d.get("fame_news", []) if d.get("fame_news", []) is Array else []
	fame_report = d.get("fame_report", []) if d.get("fame_report", []) is Array else []
	secret_heat = float(d.get("secret_heat", 0.0))
	secret_state = String(d.get("secret_state", "hidden"))
	commitments = d.get("commitments", []) if d.get("commitments", []) is Array else []
	friend_used = bool(d.get("friend_used", false))
	friend_due = int(d.get("friend_due", 0))
	personal_done = d.get("personal_done", {}) if d.get("personal_done", {}) is Dictionary else {}
	met_this_week = bool(d.get("met_this_week", false))

# --- v2.7: lo que tu fama permite en una reunión ---
func _talk_trust(fid: String) -> float:
	if factions.has(fid):
		return float(factions[fid].trust)
	return float(party_aff.get(fid, 50.0))

func can_promise(fid: String) -> bool:
	if fame_label("palabra") == "Mentiroso":
		return false
	return float(fame.palabra) >= 55.0 or _talk_trust(fid) >= 65.0

func threat_credible(fid: String) -> bool:
	return float(fame.mano) >= (70.0 if fid == "criminal" else 60.0)

## Consecuencias de amenazar (main.gd lo llama cuando se aplica la intención)
func threat_used(fid: String, credible: bool) -> void:
	if credible:
		_rel_one(fid, -8)
		if factions.has(fid):
			factions[fid]["radical"] = clampf(float(factions[fid].get("radical", 0)) + 5, 0, 100)
			remember(fid, "El presidente le amenazó y tuvo que ceder. Lo recuerda.")
		fame_change("mano", 6, "Amenazaste a %s y cedió" % faction_name(fid), "amenaza" + fid)
	else:
		_rel_one(fid, -4)
		if factions.has(fid):
			remember(fid, "El presidente le amenazó en vano. Se rió de él.")
		fame_change("mano", 2, "Amenazaste a %s, pero no te creyó" % faction_name(fid), "amenaza" + fid)
		if fid == "criminal":
			apply_fx({"security": -2})
			log_line("Las Redes responden a tu amenaza: sube la inseguridad.")

func friend_use(fid: String) -> void:
	friend_used = true
	friend_due = week + 2
	remember(fid, "El presidente pidió un favor por la vieja amistad. Ahora le debe una.")

## v2.7: problemas de tu pasado. El secreto y el favor del amigo llegan cuando toca;
## los de tu pasado salen de vez en cuando desde la semana 2, una vez cada uno.
func _pick_personal() -> Dictionary:
	if String(player.get("origin", "")) == "" or week < 2:
		return {}
	var cand: Array = []
	for e in personal_events:
		if personal_done.has(String(e.id)):
			continue
		if e.get("secret", false):
			if String(player.secret) != "" and (secret_state == "hidden") and secret_heat >= SECRET_ASK_AT:
				personal_done[String(e.id)] = true
				return e.duplicate(true)
		elif e.has("friend"):
			if friend_due > 0 and week >= friend_due and String(e.friend) == friend_fid():
				personal_done[String(e.id)] = true
				return e.duplicate(true)
		elif String(e.get("origin", "")) == String(player.origin):
			cand.append(e)
	if cand.is_empty() or rng.randf() >= 0.3:
		return {}
	var pick: Dictionary = cand[rng.randi() % cand.size()]
	personal_done[String(pick.id)] = true
	return pick.duplicate(true)
