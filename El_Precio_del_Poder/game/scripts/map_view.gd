extends Control
class_name MapView
## Mapa de Valdoria en pixel art, como el boceto 05 (220×150 px ampliados por un número
## entero). Emite region_selected al pulsar una región.

signal region_selected(region: String)

const VW := 220
const VH := 150
const INK := Color("#141018")
const POLYS := {
	"Norte": [Vector2(62, 20), Vector2(150, 16), Vector2(178, 38), Vector2(172, 58), Vector2(110, 60), Vector2(58, 57), Vector2(48, 38)],
	"Centro": [Vector2(58, 57), Vector2(110, 60), Vector2(172, 58), Vector2(180, 78), Vector2(174, 94), Vector2(110, 98), Vector2(52, 95), Vector2(46, 75)],
	"Sur": [Vector2(52, 95), Vector2(110, 98), Vector2(174, 94), Vector2(166, 116), Vector2(132, 130), Vector2(80, 128), Vector2(58, 114)],
}
## Cartelas con el nombre y el apoyo de cada región (esquina superior izquierda)
const LABEL_POS := {"Norte": Vector2(2, 4), "Centro": Vector2(170, 44), "Sur": Vector2(2, 96)}
const ALERT_POS := {"Norte": Vector2(118, 26), "Centro": Vector2(140, 66), "Sur": Vector2(124, 104)}

var supports: Dictionary = {"Norte": 50, "Centro": 50, "Sur": 50}
var selected := "Centro"
var hovered := ""
var volcano_alert := false
var emergency_region := ""
var heading_font: Font
var bg: Texture2D = preload("res://assets/pixel/mapa.png")
var _t := 0.0
var _rd_acc := 0.0
var _s := 1
var _off := Vector2.ZERO

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	if custom_minimum_size == Vector2.ZERO:
		custom_minimum_size = Vector2(440, 300)
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST

func _process(delta: float) -> void:
	_t += delta
	# el mapa solo se anima si hay humo de volcán, una emergencia o una región elegida que parpadea
	if not is_visible_in_tree():
		return
	_rd_acc += delta
	var fps := 6.0 if (volcano_alert or emergency_region != "") else 2.0
	if _rd_acc >= 1.0 / fps:
		_rd_acc = 0.0
		queue_redraw()

func _support_color(r: String) -> Color:
	var s: float = supports.get(r, 50)
	if s >= 55: return Color("#7FBF6A")
	if s >= 50: return Color("#BED696")
	if s >= 45: return Color("#E8B84A")
	return Color("#C8323A")

func _draw() -> void:
	_s = maxi(1, int(floor(minf(size.x / VW, size.y / VH))))
	_off = ((size - Vector2(VW, VH) * _s) / 2.0).floor()
	draw_rect(Rect2(Vector2.ZERO, size), Color("#23213A"))
	draw_set_transform(_off, 0.0, Vector2(_s, _s))
	draw_texture(bg, Vector2.ZERO)
	# región elegida: borde blanco que parpadea; la que señala el ratón, borde dorado
	for r in POLYS:
		var pts: Array = POLYS[r]
		var line := PackedVector2Array(pts)
		line.append(pts[0])
		if r == selected:
			draw_polyline(line, Color("#F7F3E8") if fmod(_t, 1.0) < 0.6 else Color("#E8B84A"), 1.0)
		elif r == hovered:
			draw_polyline(line, Color("#E8B84A"), 1.0)
	# humo del volcán
	if volcano_alert:
		for i in 4:
			var k := fmod(_t * 0.8 + i * 0.25, 1.0)
			var px := 81.0 + sin(_t + i) * 2.0 + k * 6.0
			var py := 102.0 - k * 20.0
			var sz := 3.0 + k * 3.0
			draw_rect(Rect2(int(px), int(py), int(sz), int(sz)), Color("#A7A9B8") if i % 2 == 0 else Color("#6B6F86"))
	# alerta roja (= crisis) en la región de la emergencia
	for r in POLYS:
		if emergency_region == r or emergency_region == "all":
			var p: Vector2 = ALERT_POS[r]
			var up := 1 if fmod(_t, 0.8) < 0.4 else 0
			draw_rect(Rect2(p.x, p.y - up, 11, 10), INK)
			draw_rect(Rect2(p.x + 1, p.y + 1 - up, 9, 8), Color("#C8323A"))
			draw_rect(Rect2(p.x + 5, p.y + 2 - up, 1, 4), Color("#F7F3E8"))
			draw_rect(Rect2(p.x + 5, p.y + 7 - up, 1, 1), Color("#F7F3E8"))
	# cartelas
	for r in POLYS:
		var lp: Vector2 = LABEL_POS[r]
		draw_rect(Rect2(lp, Vector2(48, 25)), INK)
		draw_rect(Rect2(lp + Vector2(1, 1), Vector2(46, 23)), Color("#E8E0C8") if r != selected else Color("#F7F3E8"))
		var s: float = supports.get(r, 50)
		draw_rect(Rect2(lp + Vector2(4, 18), Vector2(40, 4)), INK)
		draw_rect(Rect2(lp + Vector2(5, 19), Vector2(int(38.0 * clampf(s, 0, 100) / 100.0), 2)), _support_color(r))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	var f: Font = heading_font if heading_font != null else ThemeDB.fallback_font
	for r in POLYS:
		var lp2: Vector2 = LABEL_POS[r]
		var col := Color("#4A2C22")
		draw_string(f, _off + (lp2 + Vector2(4, 9)) * _s, r.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, 8 * _s, col)
		draw_string(f, _off + (lp2 + Vector2(4, 17)) * _s, "%d%%" % int(round(supports.get(r, 0))), HORIZONTAL_ALIGNMENT_LEFT, -1, 8 * _s, col)

func _region_at(pos: Vector2) -> String:
	var q := (pos - _off) / float(_s)
	for r in POLYS:
		if Geometry2D.is_point_in_polygon(q, PackedVector2Array(POLYS[r])):
			return r
		var lp: Vector2 = LABEL_POS[r]
		if Rect2(lp, Vector2(48, 25)).has_point(q):
			return r
	return ""

func _gui_input(ev: InputEvent) -> void:
	if ev is InputEventMouseMotion:
		var h := _region_at(ev.position)
		if h != hovered:
			hovered = h
			mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if h != "" else Control.CURSOR_ARROW
			queue_redraw()
	elif ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
		var r := _region_at(ev.position)
		if r != "":
			selected = r
			region_selected.emit(r)
			queue_redraw()
