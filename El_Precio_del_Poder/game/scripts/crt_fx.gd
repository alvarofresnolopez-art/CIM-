extends Control
var _rd_acc := 0.0
## Efecto de pantalla de ordenador: líneas de barrido y una franja de luz que baja.

var t := 0.0

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE

func _process(delta: float) -> void:
	# v1.7: la franja de luz solo pasa a ratos (2 s de cada 8) para no redibujar sin parar
	t += delta
	if fmod(t, 8.0) > 2.0 or not is_visible_in_tree():
		return
	_rd_acc += delta
	if _rd_acc >= 1.0 / 20.0:
		_rd_acc = 0.0
		queue_redraw()

func _draw() -> void:
	var h := size.y
	var y := 0.0
	while y < h:
		draw_rect(Rect2(0, y, size.x, 1), Color(0, 0, 0, 0.05))
		y += 4.0
	var band := minf(fmod(t, 8.0) / 2.0, 1.0) * (h + 160.0) - 80.0
	draw_rect(Rect2(0, band, size.x, 60), Color(0.6, 1.0, 0.8, 0.035))
	# viñeta suave en los bordes
	# v1.8: sin viñeta, para que la pantalla se lea clara
