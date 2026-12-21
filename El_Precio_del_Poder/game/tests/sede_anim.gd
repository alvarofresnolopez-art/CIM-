extends SceneTree
## v2.3: fotogramas de la sede en movimiento (uso: godot --path game -s res://tests/sede_anim.gd)
## SEDE_MODE = normal | crisis ; SHOTS_DIR = carpeta de salida
var main
func _init() -> void:
	var out := OS.get_environment("SHOTS_DIR")
	var mode := OS.get_environment("SEDE_MODE")
	main = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	for i in 10:
		await process_frame
	for c in main.overlay.get_children():
		if c != main.toast_panel:
			c.queue_free()
	main._go("office")
	for i in 30:
		await process_frame
	var b = main.building
	if mode == "crisis":
		var d: Dictionary = b.data.duplicate()
		d.night = true
		d.stability = 30.0
		d.emergency_pending = true
		d.emergency_region = "Sur"
		d.treasury = -20.0
		d.president_pose = "angry"
		d.trust = {"media": 20.0}
		b.set_data(d)
	b.t = 40.0
	b._process(6.0)
	for k in int(OS.get_environment("FRAMES") if OS.get_environment("FRAMES") != "" else "1"):
		b._process(0.1)
		b.queue_redraw()
		await process_frame
		await process_frame
		var img := root.get_texture().get_image()
		img.save_png(out + "/f_%03d.png" % k)
	quit()
