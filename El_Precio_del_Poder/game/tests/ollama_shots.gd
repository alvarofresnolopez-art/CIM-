extends SceneTree
## Capturas del panel de IA y de una reunión con Ollama (uso: xvfb-run godot --path game -s res://tests/ollama_shots.gd)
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
	await _wait(40)
	root.get_texture().get_image().save_png(out + "/" + name + ".png")
	print("shot ", name)

func _run() -> void:
	await _wait(120)
	await _shot("01_titulo")
	main._open_ai_dialog()
	await _wait(30)
	if main.ai_adapter.backend == "ollama":
		main._ai_test()
		await _wait(150)
	await _shot("02_panel_ia")
	if main.ai_adapter.backend == "ollama" and OS.get_environment("SHOTS_PULL") != "":
		main.ai_adapter.pull_model("gemma3:1b")
		await _wait(20)
		await _shot("02b_descargando")
		await _wait(200)
		await _shot("02c_descargado")
	main._close_ai_dialog()
	for c in main.overlay.get_children():
		if c != main.toast_panel:
			c.queue_free()
	main._on_new_game()
	await _wait(30)
	for c in main.overlay.get_children():
		if c != main.toast_panel:
			c.queue_free()
	await _wait(5)
	main._go("meetings")
	await _shot("03_reuniones")
	main._open_encounter("meeting", "unions", "office")
	await _wait(200)
	await _shot("04_reunion_abre")
	main.enc_input.text = "Te doy 15 millones y ni uno más."
	main._enc_submit()
	await _wait(25)
	await _shot("05_reunion_escribiendo")
	await _wait(200)
	await _shot("06_reunion_respuesta")
	quit()
