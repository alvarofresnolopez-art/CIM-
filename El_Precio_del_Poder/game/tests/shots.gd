extends SceneTree
## Capturas automáticas de pantallas (uso: godot --path game -s res://tests/shots.gd)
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

func _shot(name: String) -> void:
	await _wait(70)
	var img := root.get_texture().get_image()
	img.save_png(out + "/" + name + ".png")
	print("shot ", name)

func _run() -> void:
	await _wait(10)
	var only := OS.get_environment("SHOTS_ONLY")
	if only != "" and not only.contains("title"):
		for c in main.overlay.get_children():
			if c != main.toast_panel:
				c.queue_free()
		await _wait(5)
	if only == "" or only.contains("title"):
		main._show_title()
		await _wait(90)
		await _shot("00_titulo")
		for c in main.overlay.get_children():
			if c != main.toast_panel:
				c.queue_free()
		await _wait(5)
	for p in ["office", "computer", "map", "meetings", "desk", "media", "parliament"]:
		if only != "" and not only.contains(p):
			continue
		main._go(p)
		await _shot("p_" + p)
	if only == "" or only.contains("apps"):
		for a in ["correo", "facciones", "alianzas", "semana", "parte"]:
			main.comp_app = a
			main._go("computer")
			await _shot("pc_" + a)
	if only == "" or only.contains("tabs"):
		for t in ["leyes", "decretos", "capital"]:
			main.desk_tab = t
			main._go("desk")
			await _shot("desk_" + t)
	if only == "" or only.contains("enc"):
		main._go("office")
		await _wait(5)
		main._open_encounter("event", "", "office")
		await _wait(60)
		await _shot("enc_event")
		main._go("office")
		main._open_encounter("faction", "unions", "")
		await _wait(60)
		await _shot("enc_unions")
		main._go("office")
	if only == "" or only.contains("phone"):
		main._open_phone()
		await _wait(30)
		await _shot("phone")
		for c in main.overlay.get_children():
			if c != main.toast_panel:
				c.queue_free()
	if only == "" or only.contains("news"):
		main._show_newspaper(0)
		await _wait(120)
		await _shot("newspaper")
		for c in main.overlay.get_children():
			if c != main.toast_panel:
				c.queue_free()
		await _wait(5)
	if only == "" or only.contains("case"):
		main._open_case("event")
		await _wait(30)
		await _shot("case_event")
		main._close_case()
		await _wait(5)
	if only == "" or only.contains("det"):
		main._go("meetings")
		await _wait(10)
		main._open_detective("unions")
		await _wait(60)
		await _shot("detective")
		for c in main.overlay.get_children():
			if c != main.toast_panel:
				c.queue_free()
		main._go("office")
		await _wait(10)
	if only == "" or only.contains("report"):
		# una semana con decisiones para ver la nota, la decisión clave y la portada sobre ti
		main.state.resolve_event(0)
		main.state.issue_decree("anuncios")
		main.state.do_action("unions", "agreement")
		main._on_next_week()
		await _wait(260)
		await _shot("report")
		var sc: ScrollContainer = _find_scroll(main.overlay)
		if sc:
			sc.scroll_vertical = 0
			await _shot("report_top")
		for c in main.overlay.get_children():
			if c != main.toast_panel:
				c.queue_free()
		await _wait(5)
		main._show_newspaper(0)
		await _wait(120)
		await _shot("newspaper_week")
	quit()

func _find_scroll(n: Node) -> ScrollContainer:
	for c in n.get_children():
		if c is ScrollContainer:
			return c
		var r := _find_scroll(c)
		if r:
			return r
	return null
