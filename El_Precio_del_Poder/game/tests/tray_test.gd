extends SceneTree
## v2.4: comprueba que cada expediente irregular tiene su frase trampa y muestra ejemplos.
## Uso: godot --headless --path game -s res://tests/tray_test.gd
func _init() -> void:
	var GS = load("res://scripts/game_state.gd")
	var bad := 0
	var total := 0
	var shown := 0
	for g in 60:
		var s = GS.new()
		s.new_game(g + 7)
		for w in 11:
			for d in s.tray:
				total += 1
				for f in d.flaws:
					if s.tray_trap(d, f) == "":
						bad += 1
						print("SIN TRAMPA ", f, " ", d.text)
				if g == 0 and shown < 24 and (w % 2 == 0):
					shown += 1
					var t := []
					for l in d.text:
						t.append(String(l[0]) + (" [%s]" % l[1] if String(l[1]) != "" else ""))
					print("S%d %s flaws=%s\n   %s" % [s.week, d.kind, d.flaws, "\n   ".join(t)])
			for d in s.tray:
				s.tray_stamp(d.id, (d.flaws as Array).is_empty())
			if s.over:
				break
			s.next_week()
	print("TRAY_TEST expedientes=", total, " sin_trampa=", bad)
	quit()
