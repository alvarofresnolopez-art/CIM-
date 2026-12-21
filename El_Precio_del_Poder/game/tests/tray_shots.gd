extends SceneTree
## v2.4: capturas de la bandeja de firmas (uso: SHOTS_DIR=... godot --path game -s res://tests/tray_shots.gd)
var main
var out := ""

func _init() -> void:
	out = OS.get_environment("SHOTS_DIR")
	if out == "":
		out = "user://shots"
	DirAccess.make_dir_recursive_absolute(out)
	main = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	_run()

func _wait(n: int = 20) -> void:
	for i in n:
		await process_frame

func _clear() -> void:
	for c in main.overlay.get_children():
		if c != main.toast_panel:
			c.queue_free()
	await _wait(5)

func _shot(name: String) -> void:
	await _wait(70)
	var img := root.get_texture().get_image()
	img.save_png(out + "/" + name + ".png")
	print("shot ", name)

func _find(pred: Callable) -> Dictionary:
	for d in main.state.tray:
		if pred.call(d):
			return d
	return {}

func _run() -> void:
	await _wait(10)
	await _clear()
	var s = main.state
	# avanza hasta la semana 6 sellando bien
	for i in 5:
		if not s.resolved:
			s.resolve_event(0)
		for d in s.tray:
			s.tray_stamp(d.id, (d.flaws as Array).is_empty())
		s.next_week()
	await _clear()
	main.desk_tab = "firmas"
	main._go("desk")
	for w in 2:
		var i := 0
		for d in s.tray:
			i += 1
			main.tray_doc = String(d.id)
			main._refresh_all()
			await _shot("s%d_%d_%s%s" % [s.week, i, d.kind, "_trampa" if not (d.flaws as Array).is_empty() else ""])
		if w == 0:
			for d in s.tray:
				s.tray_stamp(d.id, (d.flaws as Array).is_empty())
			if not s.resolved:
				s.resolve_event(0)
			s.next_week()
			for d in s.tray:
				s.tray_stamp(d.id, (d.flaws as Array).is_empty())
			if not s.resolved:
				s.resolve_event(0)
			s.next_week()
			await _clear()
			main._go("desk")
	# sella uno y lo muestra
	var d2: Dictionary = s.tray[0]
	main.tray_doc = String(d2.id)
	main._refresh_all()
	await _wait(10)
	main._tray_stamp(String(d2.id), (d2.flaws as Array).is_empty())
	main.tray_doc = String(d2.id)
	main._refresh_all()
	await _wait(12)
	root.get_texture().get_image().save_png(out + "/sellado.png")
	quit()
