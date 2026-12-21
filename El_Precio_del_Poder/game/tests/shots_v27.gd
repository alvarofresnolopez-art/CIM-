extends SceneTree
## v2.7: capturas de «¿Quién eres?», MI FICHA, reunión con promesa, mesa, periódico y parte.
## Uso: SHOTS_DIR=/ruta xvfb-run godot --path game --rendering-driver opengl3 -s res://tests/shots_v27.gd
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
	root.get_texture().get_image().save_png(out + "/" + name + ".png")
	print("shot ", name)

func _clear() -> void:
	for c in main.overlay.get_children():
		if c != main.toast_panel:
			c.queue_free()
	await _wait(5)

func _run() -> void:
	await _wait(10)
	await _clear()
	main._on_new_game()
	await _wait(30)
	main.id_name.text = "Álvaro Fresno"
	main.id_sel.origin = "sindicato"
	main.id_sel.secret = "empresa_familiar"
	main._show_identity()
	await _shot("01_quien_eres")
	main._identity_done()
	await _wait(40)
	await _clear()
	var s = main.state
	# una partida con algo de historia para que la ficha tenga contenido
	s.fame_change("palabra", 18, "Cumpliste tu promesa: cerrar un acuerdo salarial")
	s.fame_change("mano", -8, "Hablaste con tacto a Sindicatos")
	s.fame_change("limpieza", -6, "Te quedaste un sobre de la bandeja de firmas")
	s.fame_change("cercania", 9, "Visitaste el Norte")
	s.secret_heat = 44.0
	s.add_commitment("business", "Empresarios", 18, "", 2, "18 M€")
	s.met_this_week = true
	main.comp_app = "ficha"
	main._go("computer")
	await _shot("02_mi_ficha")
	main._go("office")
	await _shot("03_sede_con_compromiso")
	# reunión: vieja amistad y promesa
	main._open_encounter("faction", "unions", "")
	await _wait(80)
	await _shot("04_reunion_amigo")
	main.enc_input.text = "Antonio, tienes mi palabra: te lo pago en dos semanas."
	main._enc_submit()
	await _wait(160)
	await _shot("05_reunion_promesa")
	main._leave_encounter()
	await _wait(60)
	main._open_encounter("faction", "media", "")
	await _wait(80)
	main.enc_input.text = "O publica lo que le digo o mando a los inspectores. Se arrepentirá."
	main._enc_submit()
	await _wait(160)
	await _shot("06_amenaza_sin_fama")
	main._leave_encounter()
	await _wait(60)
	# cierre de semana con perfil en el periódico y fama en el parte
	s.fame_change("palabra", 3, "Cumpliste tu palabra")
	s.resolved = true
	s.next_week()
	main._refresh_all()
	main._show_report(func(): pass)
	await _wait(400)
	await _shot("07_parte_fama")
	await _clear()
	main._show_newspaper(1)
	await _wait(140)
	await _shot("08_periodico_perfil")
	await _clear()
	# el problema de tu pasado
	s.secret_heat = 61.0
	s.resolved = true
	s.next_week()
	main._refresh_all()
	await _clear()
	main._open_encounter("event", "", "")
	await _wait(80)
	await _shot("09_pregunta_por_tu_pasado")
	quit()
