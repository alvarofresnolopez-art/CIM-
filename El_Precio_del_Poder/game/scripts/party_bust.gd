extends Control
## Busto dibujado de un líder (para los partidos de la cámara)
const People = preload("res://scripts/people.gd")
var look: Dictionary = {}
var emo := "neutral"
var bg := Color("#F7F3E8")

func _init(lk: Dictionary = {}, px: float = 72.0, back: Color = Color("#F7F3E8")) -> void:
	look = lk
	bg = back
	custom_minimum_size = Vector2(px, px)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	clip_contents = true

func _draw() -> void:
	var h := size.y
	draw_circle(size / 2.0, h / 2.0, bg)
	var lk := look.duplicate()
	lk["emo"] = emo
	# de medio cuerpo: escala como la ventanita de la videollamada
	var sc := h / 36.0
	People.draw_person(self, Vector2(size.x / 2.0, h * 0.13 + 55.0 * sc), sc, lk, "stand", 0.0, 1.0)
