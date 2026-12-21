extends SceneTree
## Prueba automática: juega partidas al azar y comprueba reglas básicas.
## Uso: godot --headless --path game -s res://tests/sim_test.gd

func _init() -> void:
	var GS = load("res://scripts/game_state.gd")
	var outcomes := {}
	var errors := 0
	var r := RandomNumberGenerator.new()
	r.seed = 1234
	for g in 200:
		var s = GS.new()
		s.new_game(g + 1)
		# v2.7: pasado y secreto al azar
		s.set_identity("", s.ORIGIN_ORDER[r.randi_range(0, 4)], s.SECRET_ORDER[r.randi_range(0, 2)])
		var steps := 0
		while not s.over and steps < 200:
			steps += 1
			if not s.emergency.is_empty() and not s.emergency.resolved:
				s.resolve_emergency(r.randi_range(0, s.emergency.choices.size() - 1))
				s.emergency.resolved = true
			if not s.resolved:
				s.resolve_event(r.randi_range(0, s.event.choices.size() - 1))
			while s.actions > 0 and not s.over:
				var x := r.randf()
				if x < 0.2:
					s.visit_region(s.REGIONS[r.randi_range(0, 2)])
				elif x < 0.3:
					s.invest_region(s.REGIONS[r.randi_range(0, 2)])
				else:
					var fid: String = s.FACTION_ORDER[r.randi_range(0, 4)]
					var ad: Array = s.ACTION_DEFS[fid][r.randi_range(0, 2)]
					# v2.7: a veces promete pagar más tarde si su fama lo permite
					if int(ad[2]) > 0 and s.can_promise(fid) and r.randf() < 0.25:
						s.deal = {"fid": fid, "who": s.faction_name(fid), "price": 0, "commit": {"amount": int(ad[2]), "ask": "", "level": 2, "what": "%d M€" % int(ad[2])}}
					s.do_action(fid, ad[0])
					s.deal = {}
			# v1.7: un jugador medio sella la bandeja de firmas y acierta 3 de cada 4
			for d in s.tray:
				var right: bool = (d.flaws as Array).is_empty()
				s.tray_stamp(d.id, right if r.randf() < 0.75 else not right)
			# v2.7: un jugador medio cumple 2 de cada 3 compromisos
			for i in range(s.commitments.size() - 1, -1, -1):
				if r.randf() < 0.66:
					s.fulfill_commitment(i)
			s.met_this_week = r.randf() < 0.8
			if not s.over:
				s.next_week()
			for k in s.metrics:
				if s.metrics[k] < 0 or s.metrics[k] > 100: errors += 1
		var key: String = s.defeat.title if not s.defeat.is_empty() else ("victoria" if s.result.get("win", false) else "derrota electoral")
		outcomes[key] = outcomes.get(key, 0) + 1
	print("RESULTADOS ", outcomes, " errores_rango=", errors)
	# Reproducibilidad y guardado
	var a = GS.new(); a.new_game(42)
	var b = GS.new(); b.new_game(42)
	for i in 5:
		a.resolve_event(0); b.resolve_event(0)
		a.do_action("unions", "gradual"); b.do_action("unions", "gradual")
		if i == 2:
			b.save_game(); b.load_game()
		a.next_week(); b.next_week()
	print("DETERMINISTA_Y_GUARDADO ", JSON.stringify(a.regions) == JSON.stringify(b.regions) and a.treasury == b.treasury and a.event.id == b.event.id)
	for k in a.fame:
		if a.fame[k] < 0 or a.fame[k] > 100: errors += 1
	print("PROMESAS ", a.promises, " MEMORIA ", a.memory.unions)
	quit()
