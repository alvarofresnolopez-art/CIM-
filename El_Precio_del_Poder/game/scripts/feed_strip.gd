extends Control
## Tira lateral de papel continuo con los agujeros de arrastre.

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(26, 0)

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("#F7F3E8"))
	var y := 12.0
	while y < size.y:
		draw_circle(Vector2(size.x / 2.0, y), 4.5, Color("#3B3F5C"))
		y += 22.0
	# línea perforada
	var x := size.x - 1.0 if get_meta("left", true) else 0.0
	var yy := 0.0
	while yy < size.y:
		draw_line(Vector2(x, yy), Vector2(x, yy + 4), Color("#D2C4A0"), 1.0)
		yy += 8.0
