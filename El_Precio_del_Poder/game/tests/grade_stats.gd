extends SceneTree
## Reparto de notas semanales con un jugador al azar (uso: godot --headless --path game -s res://tests/grade_stats.gd)
func _init() -> void:
	var GS = load("res://scripts/game_state.gd")
	var grades := {}
	var r := RandomNumberGenerator.new()
	r.seed = 99
	var scores: Array = []
	for g in 150:
		var s = GS.new()
		s.new_game(g + 7)
		while not s.over:
			if not s.emergency.is_empty() and not s.emergency.resolved:
				s.resolve_emergency(r.randi_range(0, s.emergency.choices.size() - 1))
			if not s.resolved:
				s.resolve_event(r.randi_range(0, s.event.choices.size() - 1))
			if r.randf() < 0.5:
				s.issue_decree(s.DECREE_ORDER[r.randi_range(0, s.DECREE_ORDER.size() - 1)])
			while s.actions > 0 and not s.over:
				var fid: String = s.FACTION_ORDER[r.randi_range(0, 4)]
				s.do_action(fid, s.ACTION_DEFS[fid][r.randi_range(0, 2)][0])
			for d in s.tray:
				var right: bool = (d.flaws as Array).is_empty()
				s.tray_stamp(d.id, right if r.randf() < 0.75 else not right)
			s.next_week()
			var gr: Dictionary = s.last_report.get("grade", {})
			if not gr.is_empty():
				grades[gr.letter] = grades.get(gr.letter, 0) + 1
				scores.append(float(gr.score))
	scores.sort()
	var pc: Array = []
	for q in [10, 20, 30, 40, 50, 60, 70, 80, 90]:
		pc.append(scores[scores.size() * q / 100])
	print("NOTAS ", grades, " percentiles 10..90 = ", pc)
	quit()
