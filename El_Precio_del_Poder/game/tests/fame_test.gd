extends SceneTree
## v2.7: pasado, secreto, fama, compromisos y problemas de tu pasado.
## Uso: godot --headless --path game -s res://tests/fame_test.gd

var fails := 0

func check(name: String, ok: bool) -> void:
	if not ok:
		fails += 1
	print(("OK   " if ok else "FALLA ") + name)

func _init() -> void:
	var GS = load("res://scripts/game_state.gd")
	# --- Task 1: identidad y fama ---
	var s = GS.new()
	s.new_game(7)
	var u0: float = s.factions.unions.trust
	var b0: float = s.factions.business.trust
	s.set_identity("Ana", "sindicato", "tesis")
	check("sindicato sube sindicatos +12", is_equal_approx(s.factions.unions.trust, minf(u0 + 12, 100)))
	check("sindicato baja empresarios -8", is_equal_approx(s.factions.business.trust, b0 - 8))
	check("amigo = sindicatos", s.friend_fid() == "unions")
	check("nombre guardado", s.player.name == "Ana")
	check("fama empieza en 50", is_equal_approx(s.fame.palabra, 50.0))
	s.fame_change("palabra", 20, "prueba")
	check("etiqueta De palabra", s.fame_label("palabra") == "De palabra")
	check("etiquetas en lista", s.fame_labels().has("De palabra"))
	var a1: float = s.fame_change("mano", 5, "x", "reunion1")
	var a2: float = s.fame_change("mano", 5, "x", "reunion1")
	check("tope por reunión", a1 == 5.0 and a2 == 0.0)
	check("prompt de fama menciona pasado", s.fame_prompt().contains("sindicato"))
	var j = GS.new()
	j.new_game(8)
	j.set_identity("", "juzgado", "amigo_puerto")
	check("juzgado conoce el secreto de las redes", j.investigated.has("criminal"))
	check("nombre vacío = Presidente", j.player.name == "Presidente")
	check("juzgado sin amigo", j.friend_fid() == "")
	s.commitments.append({"fid": "unions", "who": "Sindicatos", "amount": 10, "ask": "", "level": 2, "what": "10 M€", "due": 3})
	s.save_game()
	var l = GS.new()
	check("carga la partida", l.load_game())
	check("carga player/fama/compromisos", l.player.origin == "sindicato" and is_equal_approx(l.fame.palabra, 70.0) and l.commitments.size() == 1)
	var old: Dictionary = s.to_dict()
	old.erase("v27")
	old.schema_version = 4
	var f := FileAccess.open(s.SAVE_PATH, FileAccess.WRITE)
	f.store_string(JSON.stringify(old))
	f.close()
	var o = GS.new()
	check("carga partida v2.6", o.load_game() and is_equal_approx(o.fame.mano, 50.0) and o.player.origin == "")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(s.SAVE_PATH))
	# --- Task 2: compromisos, secreto y hábitos ---
	var c = GS.new()
	c.new_game(11)
	c.set_identity("Luis", "empresa", "tesis")
	var ut: float = c.factions.unions.trust
	c.add_commitment("unions", "Sindicatos", 10, "", 2, "10 M€")
	c.met_this_week = true
	c.resolve_event(0)
	c.next_week()
	c.resolve_event(0)
	c.met_this_week = true
	c.next_week()
	check("compromiso sigue tras 2 cierres (vence al acabar la semana 3)", c.commitments.size() == 1)
	c.resolve_event(0)
	c.met_this_week = true
	var p0: float = c.fame.palabra
	c.next_week()
	check("compromiso vencido baja Palabra 15", is_equal_approx(c.fame.palabra, p0 - 15.0) or c.fame_log.any(func(e): return e.k == "palabra" and int(e.d) == -15))
	check("compromiso vencido se quita", c.commitments.is_empty())
	var c2 = GS.new()
	c2.new_game(12)
	c2.set_identity("", "sindicato", "tesis")
	c2.add_commitment("unions", "Sindicatos", 10, "", 2, "10 M€")
	var tr0: float = c2.treasury
	var pw: float = c2.fame.palabra
	var r: Dictionary = c2.fulfill_commitment(0)
	check("cumplir paga y sube Palabra", r.ok and is_equal_approx(c2.treasury, tr0 - 10.0) and is_equal_approx(c2.fame.palabra, pw + 6.0))
	c2.secret_heat = 99.0
	c2.resolved = true
	c2.next_week()
	check("riesgo 100 = secreto revelado", c2.secret_state == "revealed")
	var c3 = GS.new()
	c3.new_game(13)
	c3.set_identity("", "redaccion", "empresa_familiar")
	var pc3: float = c3.fame.palabra
	check("confesar", c3.confess_secret().ok and c3.secret_state == "confessed" and is_equal_approx(c3.fame.palabra, pc3 + 10.0))
	var ce: float = c3.fame.cercania
	c3.resolved = true
	c3.next_week()
	check("semana sin reuniones baja Cercanía 3", is_equal_approx(c3.fame.cercania, ce - 3.0))
	var mn: float = c3.fame.mano
	c3.do_action("unions", "reject")
	check("rechazar sube Mano", c3.fame.mano > mn)
	var lp: float = c3.fame.limpieza
	c3.do_action("criminal", "pact")
	check("pacto clandestino baja Limpieza 12", is_equal_approx(c3.fame.limpieza, lp - 12.0))
	var cv: float = c3.fame.cercania
	c3.visit_region("Sur")
	check("visitar sube Cercanía", c3.fame.cercania > cv)
	# --- Task 4: problemas de tu pasado ---
	var e1 = GS.new()
	e1.new_game(31)
	e1.set_identity("", "sindicato", "tesis")
	e1.secret_heat = 58.0
	e1.resolved = true
	e1.next_week()
	check("riesgo 60 = pregunta por tu pasado", e1.event.id == "s_pasado")
	var ci := -1
	for i in e1.event.choices.size():
		if String(e1.event.choices[i].get("secret", "")) == "deny":
			ci = i
	e1.resolve_event(ci)
	check("negar = secreto negado", e1.secret_state == "denied")
	var e2 = GS.new()
	e2.new_game(32)
	e2.set_identity("", "sindicato", "tesis")
	e2.friend_use("unions")
	e2.resolved = true
	e2.next_week()
	e2.resolved = true
	e2.next_week()
	check("a las 2 semanas tu viejo amigo te pide algo", e2.event.id == "f_unions")
	var seen := 0
	for g in 20:
		var e3 = GS.new()
		e3.new_game(100 + g)
		e3.set_identity("", "redaccion", "tesis")
		for w in 11:
			e3.resolved = true
			e3.metrics.stability = 60.0
			e3.treasury = 50.0
			e3.next_week()
			if e3.over:
				break
			if String(e3.event.id).begins_with("p_"):
				check("evento de tu pasado y no de otro", e3.event.get("origin", "") == "redaccion")
				seen += 1
	check("los problemas de tu pasado aparecen", seen >= 10)
	var e4 = GS.new()
	e4.new_game(33)
	e4.set_identity("", "sindicato", "empresa_familiar")
	e4.secret_heat = 58.0
	e4.resolved = true
	e4.next_week()
	var pal: float = e4.fame.palabra
	e4.resolve_event(0)
	check("confesar desde el evento", e4.secret_state == "confessed" and e4.fame.palabra > pal)
	var o4: String = load("res://scripts/encounters.gd").opener(e4, {"kind": "event", "fid": "media", "loc": "press"})
	check("el periodista cita tu secreto", o4.contains("contratos públicos"))
	print("FAME_TEST fallos=", fails)
	quit(1 if fails > 0 else 0)
