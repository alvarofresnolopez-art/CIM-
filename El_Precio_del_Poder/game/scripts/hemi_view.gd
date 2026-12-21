extends Control
class_name HemiView
## Hemiciclo de 100 escaños en pixel art, como el boceto 04 (320×200 px ampliados por un
## número entero). Los escaños se encienden uno a uno con animate().

const PARTY_COLORS := [Color("#E8B84A"), Color("#3A6EA8"), Color("#E07A3A"), Color("#7FBF6A")]
const PARTY_NAMES := ["Tu partido", "Alianza Cívica", "Frente Regional", "Nueva Izquierda"]
const PARTY_TAGS := ["TÚ", "AC", "FR", "NI"]
## Reparto de la oposición entre los tres partidos rivales.
const OPP_SHARE := [0.55, 0.28, 0.17]
const VW := 320
const RADII := [44, 58, 72, 86, 100, 114, 128]
const INK := Color("#141018")

var gov_seats := 50
var _settled := 0.0
## Looks de los líderes de la oposición (se conservan por compatibilidad)
var opp_looks: Array = []
## Índices (1..3) de los partidos que pactan contigo
var partners: Array = []
var shown := 100.0
var show_leaders := true
var head_font: Font
var t := 0.0
var _rd_acc := 0.0
var bg: Texture2D = preload("res://assets/pixel/hemi_bg.png")
var _seat_pos: Array = []

func _ready() -> void:
	if custom_minimum_size == Vector2.ZERO:
		custom_minimum_size = Vector2(640, 400)
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_build_seats()

func _build_seats() -> void:
	var total := 0
	for r in RADII:
		total += r
	var per: Array = []
	for r in RADII:
		per.append(int(round(100.0 * r / total)))
	var s := 0
	for p in per:
		s += p
	per[per.size() - 1] += 100 - s
	_seat_pos.clear()
	for i in RADII.size():
		var n: int = per[i]
		for k in n:
			var a := PI - (k + 0.5) / n * PI
			_seat_pos.append([a, RADII[i]])
	_seat_pos.sort_custom(func(p, q): return p[0] > q[0])

func animate(duration: float = 2.5) -> void:
	shown = 0.0
	_settled = 0.0
	var tw := create_tween()
	tw.tween_property(self, "shown", 100.0, duration).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)

func _process(d: float) -> void:
	t += d
	# solo se redibuja mientras se encienden los escaños (y un momento después)
	if (shown >= 100.0 and _settled > 1.5) or not is_visible_in_tree():
		return
	if shown >= 100.0:
		_settled += d
	_rd_acc += d
	if _rd_acc >= 1.0 / 15.0:
		_rd_acc = 0.0
		queue_redraw()

func party_seats() -> Array:
	var opp := 100 - gov_seats
	var a := int(round(opp * OPP_SHARE[0]))
	var b := int(round(opp * OPP_SHARE[1]))
	return [gov_seats, a, b, opp - a - b]

func _text(s: String, p: Vector2, col: Color, sc: int, off: Vector2, center: bool = false) -> void:
	var f: Font = head_font if head_font != null else ThemeDB.fallback_font
	var fs := 8 * sc
	var pos := off + p * sc
	if center:
		pos.x -= floor(f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x / 2.0)
	draw_string(f, pos + Vector2(0, 7 * sc), s, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, col)

func _draw() -> void:
	var vh := 200
	var sc := maxi(1, int(floor(minf(size.x / VW, size.y / vh))))
	var off := ((size - Vector2(VW, vh) * sc) / 2.0).floor()
	draw_rect(Rect2(Vector2.ZERO, size), INK)
	draw_set_transform(off, 0.0, Vector2(sc, sc))
	draw_texture(bg, Vector2.ZERO)
	var ps := party_seats()
	# orden de izquierda a derecha: tu partido, tus socios y el resto
	var order := [0]
	for pi in [3, 2, 1]:
		if partners.has(pi):
			order.append(pi)
	for pi in [3, 2, 1]:
		if not order.has(pi):
			order.append(pi)
	var cols: Array = []
	var with_you: Array = []
	for pi in order:
		for k in ps[pi]:
			cols.append(PARTY_COLORS[pi])
			with_you.append(pi == 0 or partners.has(pi))
	var cx := 160.0
	var cy := 182.0
	for i in _seat_pos.size():
		var a: float = _seat_pos[i][0]
		var rad: float = _seat_pos[i][1]
		var x := int(cx + rad * cos(a))
		var y := int(cy - rad * sin(a) * 0.78)
		var lit := i < int(shown) and i < cols.size()
		var col: Color = cols[i] if lit else Color("#3B3F5C")
		draw_rect(Rect2(x - 3, y - 3, 7, 5), INK)
		draw_rect(Rect2(x - 2, y - 2, 5, 3), col)
		if lit and with_you[i]:
			# escaño que te apoya: se enciende con luz encima
			draw_rect(Rect2(x - 2, y - 2, 5, 1), Color("#F7F3E8"))
			for k in 3:
				draw_rect(Rect2(x - 3 + k * 3, y - 6 + (k % 2), 1, 1), col)
		else:
			draw_rect(Rect2(x - 1, y - 1, 1, 1), INK)
			draw_rect(Rect2(x + 1, y - 2, 1, 1), INK)
	# presidente en la tribuna
	_person(160, 170)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	# marcador superior
	var bloc: int = ps[0]
	for pi in partners:
		bloc += ps[pi]
	var x0 := off + Vector2(62, 3) * sc
	draw_rect(Rect2(x0, Vector2(197, 31) * sc), Color("#E8B84A"))
	draw_rect(Rect2(x0 + Vector2(sc, sc), Vector2(195, 29) * sc), INK)
	_text("ASAMBLEA NACIONAL", Vector2(160, 6), Color("#E8E0C8"), sc, off, true)
	var yes := Color("#7FBF6A") if bloc >= 51 else Color("#C8323A")
	_text("TU BLOQUE %d" % bloc, Vector2(68, 19), yes, sc, off)
	var bar := off + Vector2(150, 19) * sc
	draw_rect(Rect2(bar, Vector2(102, 8) * sc), INK)
	draw_rect(Rect2(bar + Vector2(sc, sc), Vector2(100, 6) * sc), Color("#3B3F5C"))
	draw_rect(Rect2(bar + Vector2(sc, sc), Vector2(int(clampf(bloc, 0, 100)), 6) * sc), yes)
	draw_rect(Rect2(bar + Vector2(51 * sc, -sc), Vector2(sc, 10 * sc)), Color("#F7F3E8"))
	_text("MAYORÍA 51", Vector2(160, 36), Color("#E8B84A"), sc, off, true)
	# leyenda
	for k in 4:
		var lx := 4 if k < 2 else 262
		var ly := 176 + (k % 2) * 10
		draw_rect(Rect2(off + Vector2(lx, ly) * sc, Vector2(6, 6) * sc), INK)
		draw_rect(Rect2(off + Vector2(lx + 1, ly + 1) * sc, Vector2(4, 4) * sc), PARTY_COLORS[k])
		_text("%d %s" % [ps[k], PARTY_TAGS[k]], Vector2(lx + 9, ly - 1), Color("#F7F3E8"), sc, off)

func _person(x: int, y: int) -> void:
	draw_rect(Rect2(x - 2, y - 4, 2, 5), Color("#23213A"))
	draw_rect(Rect2(x + 1, y - 4, 2, 5), Color("#23213A"))
	draw_rect(Rect2(x - 3, y - 9, 7, 6), INK)
	draw_rect(Rect2(x - 2, y - 8, 5, 4), Color("#23213A"))
	draw_rect(Rect2(x - 2, y - 14, 5, 5), INK)
	draw_rect(Rect2(x - 1, y - 13, 3, 3), Color("#C88A60"))
	draw_rect(Rect2(x - 2, y - 14, 5, 1), Color("#A7A9B8"))
