extends SceneTree
## v2.7: promesa, amenaza y vieja amistad en las reuniones (sin IA).
## Uso: godot --headless --path game -s res://tests/talk_test.gd

const Enc = preload("res://scripts/encounters.gd")
var fails := 0

func check(name: String, ok: bool) -> void:
	if not ok:
		fails += 1
	print(("OK   " if ok else "FALLA ") + name)

func _enc(s, fid: String, loc: String) -> Dictionary:
	var e := {"kind": "faction", "fid": fid, "loc": loc, "history": [], "turns": 0, "done": false}
	Enc.setup_deal(s, e)
	e.ask = ""
	e.base_price = 20
	e.price = 20
	e.min_price = 12
	return e

func _state(origin: String):
	var GS = load("res://scripts/game_state.gd")
	var s = GS.new()
	s.new_game(21)
	s.set_identity("Ana", origin, "tesis")
	return s

func _close(s, e: Dictionary, text: String) -> Dictionary:
	var c: Dictionary = Enc.classify(s, e, text)
	return _res(s, e, c)

func _res(s, e: Dictionary, c: Dictionary) -> Dictionary:
	var out: Dictionary = Enc.resolve_intent(s, e, c)
	out["_it"] = String(c.get("intencion", ""))
	return out

func _init() -> void:
	check("intenciones nuevas en la lista", Enc.INTENTS.has("promesa") and Enc.INTENTS.has("amenaza") and Enc.INTENTS.has("amistad"))
	# --- Promesa ---
	var s = _state("empresa")
	s.fame.palabra = 70.0
	var e := _enc(s, "media", "press")
	var out := _close(s, e, "Tiene mi palabra: se lo pago en dos semanas.")
	check("«tiene mi palabra» = promesa", out._it == "promesa")
	check("promesa con Palabra 70 cierra", out.close)
	check("promesa: hoy no se paga", int(out.deal.get("price", -1)) == 0 and out.deal.has("commit"))
	check("promesa: Palabra ≥70 rebaja un 10 %", int(out.deal.commit.amount) == 18)
	s.deal = out.deal
	var tr0: float = s.treasury
	s.do_action("media", Enc.options(s, e)[int(out.opt)].aid)
	check("promesa crea compromiso y no toca el tesoro", s.commitments.size() == 1 and is_equal_approx(s.treasury, tr0))
	var s2 = _state("empresa")
	s2.fame.palabra = 30.0
	s2.factions.media.trust = 40.0
	var e2 := _enc(s2, "media", "press")
	check("promesa de un Mentiroso no cierra", not _close(s2, e2, "Le prometo que se lo pagaré.").close)
	var s2b = _state("empresa")
	s2b.fame.palabra = 50.0
	s2b.factions.media.trust = 70.0
	check("promesa con confianza 65+ cierra", _close(s2b, _enc(s2b, "media", "press"), "Le prometo que se lo pagaré.").close)
	# --- Amenaza ---
	var s3 = _state("empresa")
	s3.fame.mano = 70.0
	var e3 := _enc(s3, "unions", "unions")
	var o3 := _close(s3, e3, "O aceptan o mando a los inspectores. Se arrepentirá.")
	check("frase de amenaza = amenaza", o3._it == "amenaza")
	check("amenaza creíble cierra al 60 %", o3.close and int(o3.deal.price) == 12 and o3.get("threat", false))
	var t0: float = s3.factions.unions.trust
	var m0: float = s3.fame.mano
	s3.threat_used("unions", true)
	check("amenaza creíble: confianza −8 y Mano +6", is_equal_approx(s3.factions.unions.trust, t0 - 8.0) and is_equal_approx(s3.fame.mano, m0 + 6.0))
	var s4 = _state("empresa")
	s4.fame.mano = 40.0
	var o4 := _close(s4, _enc(s4, "unions", "unions"), "O aceptan o mando a los inspectores.")
	check("amenaza no creíble no cierra", not o4.close and o4.get("threat_failed", false))
	var s4b = _state("empresa")
	s4b.fame.mano = 65.0
	check("con las Redes hace falta Mano 70", not s4b.threat_credible("criminal") and s4b.threat_credible("unions"))
	# --- Vieja amistad ---
	var s5 = _state("sindicato")
	var e5 := _enc(s5, "unions", "unions")
	var o5 := _close(s5, e5, "Antonio, ¿te acuerdas de los viejos tiempos? Hazlo por nuestra amistad.")
	check("frase de amistad = amistad", o5._it == "amistad")
	check("amistad con tu amigo cierra a mitad", o5.close and int(o5.deal.price) == 10 and o5.get("friend", false))
	s5.friend_use("unions")
	check("amistad: queda usada y vuelve en 2 semanas", s5.friend_used and s5.friend_due == s5.week + 2)
	check("segunda vez no cierra", not _close(s5, _enc(s5, "unions", "unions"), "Por nuestra amistad, compañero.").close)
	var s6 = _state("sindicato")
	check("amistad con quien no es tu amigo no cierra", not _close(s6, _enc(s6, "business", "business"), "¿Te acuerdas de los viejos tiempos?").close)
	# --- Favores (sin dinero) ---
	var s7 = _state("empresa")
	s7.fame.palabra = 70.0
	var e7 := _enc(s7, "unions", "unions")
	e7.ask = "favor_test"
	e7.price = 0
	e7.base_price = 0
	var o7 := _res(s7, e7, {"intencion": "promesa"})
	check("promesa con favor: se concede más tarde", o7.close and String(o7.deal.commit.ask) == "favor_test" and not o7.deal.has("ask"))
	# --- Ficha de la IA ---
	var sheet: String = Enc.chat_sheet(s5, e5)
	check("la ficha dice quién es el presidente", sheet.contains("Ana") and sheet.contains("sindicato"))
	check("las reglas describen la promesa", Enc.CHAT_RULES.contains("promesa") and Enc.build_prompt(s5, e5, "hola").contains("amistad"))
	var off: Dictionary = Enc.offline_reply(s3, _enc(s3, "unions", "unions"), "O aceptan o se arrepentirán, habrá consecuencias.")
	check("respuesta sin conexión a una amenaza", String(off.respuesta) != "" and off.intencion == "amenaza")
	# Mentiroso: el apoyo en votos pide más confianza
	var s8 = _state("empresa")
	s8.fame.palabra = 30.0
	s8.factions.unions.trust = 50.0
	var e8 := {"kind": "faction", "fid": "unions", "loc": "unions", "history": [], "turns": 0}
	Enc.setup_deal(s8, e8)
	check("Mentiroso: votos piden 55 de confianza", not bool(e8.votes_ok))
	var g: String = Enc.opener(s5, {"kind": "faction", "fid": "business", "loc": "business"})
	var s9 = _state("sindicato")
	check("tu viejo amigo te saluda como tal", Enc.opener(s9, {"kind": "faction", "fid": "unions", "loc": "unions"}).contains("Cuánto tiempo") and g != "")
	var s10 = _state("empresa")
	var e10 := _enc(s10, "unions", "unions")
	check("«cerraré el acuerdo, ya verá» no es amenaza", String(Enc.classify(s10, e10, "De acuerdo, cerraré el acuerdo hoy mismo, ya verá qué bien sale.").intencion) == "aceptar")
	check("«compañero» suelto no es vieja amistad", String(Enc.classify(s10, e10, "Vale, compañero, acepto.").intencion) == "aceptar")
	check("«cumpliré» suelto no es promesa", String(Enc.classify(s10, e10, "Acepto y cumpliré.").intencion) == "aceptar")
	print("TALK_TEST fallos=", fails)
	quit(1 if fails > 0 else 0)
