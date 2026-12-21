extends Control
## v1.8 · Transición de pixel art: la pantalla se cubre de cuadrados en diagonal
## (como el boceto 08) y luego se destapa en el mismo orden.

const CELL := 48.0
var color := Color("#141018")
## 0 = nada cubierto, 1 = todo cubierto
var progress := 0.0:
	set(v):
		progress = v
		queue_redraw()
## true = los cuadrados crecen desde la esquina superior izquierda
var from_start := true

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

func _draw() -> void:
	if progress <= 0.0:
		return
	var cols := int(ceil(size.x / CELL))
	var rows := int(ceil(size.y / CELL))
	var span := float(cols + rows)
	for r in rows:
		for c in cols:
			var order := float(c + r) / span
			if not from_start:
				order = 1.0 - order
			# cada celda tarda un 30 % del recorrido en crecer
			var f := clampf((progress * 1.3 - order) / 0.3, 0.0, 1.0)
			if f <= 0.0:
				continue
			var s := snappedf(CELL * f, 4.0)
			var cx := c * CELL + CELL / 2.0
			var cy := r * CELL + CELL / 2.0
			draw_rect(Rect2(cx - s / 2.0, cy - s / 2.0, s, s), color)
