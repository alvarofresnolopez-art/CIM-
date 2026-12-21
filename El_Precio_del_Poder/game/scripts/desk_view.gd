extends Control

## v1.8: el texto se dibuja nítido encima del pixel art (ver pixel_frame.gd)
const PF = preload("res://scripts/pixel_frame.gd")
var _ptx := Transform2D.IDENTITY
func _xf(p: Vector2, r: float = 0.0, sc: Vector2 = Vector2.ONE) -> void:
	_ptx = Transform2D(r, sc, 0.0, p)
	draw_set_transform(p, r, sc)

var _rd_acc := 0.0
var _was_moving := true
## Mesa del despacho: carpetas, cartas, avisos de llamada y notas que se apilan.
## Cada objeto es clicable; el teléfono suena cuando hay una llamada urgente.

signal item_clicked(id: String)
signal phone_clicked

const ITEM_H := 112.0
const STEP := 116.0
const TOP := 84.0

var head_font: Font
var body_font: Font
var items: Array = []
var hovered := -1
var phone_hover := false
var ringing := false
var phone_badge := 0
var t := 0.0
var born: Dictionary = {}
var known: Dictionary = {}

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	set_process(true)

func set_items(list: Array, ring: bool, badge: int) -> void:
	for it in list:
		var id: String = it.id
		if not known.has(id) and not known.is_empty():
			born[id] = t + 0.12 * born.size()
		known[id] = true
	if known.size() == list.size() and born.is_empty():
		pass
	items = list
	ringing = ring
	phone_badge = badge
	custom_minimum_size = Vector2(0, TOP + (items.size() - 1) * STEP + ITEM_H + 16.0 if items.size() > 0 else TOP + 40.0)
	queue_redraw()

func _process(delta: float) -> void:
	t += delta
	if not is_visible_in_tree():
		return
	_rd_acc += delta
	if _rd_acc < 1.0 / 30.0:
		return
	_rd_acc = 0.0
	# v1.7: solo se redibuja si algo se mueve: el timbrazo del teléfono (a ratos) o papeles que caen.
	# El ratón redibuja solo al cambiar de objeto (en _gui_input).
	# los papeles que ya cayeron (o que no se ven) dejan de animarse
	for id in born.keys():
		if t - float(born[id]) > 0.6:
			born.erase(id)
	var moving := _ring_burst() or not born.is_empty()
	if moving or _was_moving:
		queue_redraw()
	_was_moving = moving

func _item_rect(i: int) -> Rect2:
	var w := size.x - 24.0
	var x := 12.0 + (6.0 if i % 2 == 1 else 0.0)
	return Rect2(x, TOP + i * STEP, w - 6.0, ITEM_H)

## El teléfono suena a timbrazos: 0,9 s de cada 4 s
func _ring_burst() -> bool:
	return ringing and fmod(t, 4.0) < 0.9

func _notification(what: int) -> void:
	if what == NOTIFICATION_MOUSE_EXIT and (hovered >= 0 or phone_hover):
		hovered = -1
		phone_hover = false
		queue_redraw()

func _phone_rect() -> Rect2:
	return Rect2(size.x - 118.0, 6.0, 106.0, 72.0)

func _angle(i: int) -> float:
	return [-0.025, 0.018, -0.012, 0.028, -0.02, 0.01][i % 6]

func _gui_input(ev: InputEvent) -> void:
	if ev is InputEventMouseMotion:
		var h := _hit(ev.position)
		var ph := _phone_rect().has_point(ev.position)
		if h != hovered or ph != phone_hover:
			hovered = h
			phone_hover = ph
			queue_redraw()
		mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if (h >= 0 or ph) else Control.CURSOR_ARROW
	elif ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
		if _phone_rect().has_point(ev.position):
			phone_clicked.emit()
			return
		var h2 := _hit(ev.position)
		if h2 >= 0:
			item_clicked.emit(String(items[h2].id))

func _hit(p: Vector2) -> int:
	if hovered >= 0 and hovered < items.size() and _item_rect(hovered).grow(4).has_point(p):
		return hovered
	for i in range(items.size() - 1, -1, -1):
		if _item_rect(i).has_point(p):
			return i
	return -1

# ---------------- Dibujo ----------------
func _draw() -> void:
	_ptx = Transform2D.IDENTITY
	PF.begin(self)
	var w := size.x
	var h := size.y
	# Tablero de madera
	draw_rect(Rect2(0, 0, w, h), Color("#7A4A30"))
	for k in range(0, int(h), 9):
		var c := Color("#4A2C22") if (k / 9) % 3 == 0 else Color("#7A4A30")
		draw_line(Vector2(0, k + sin(k * 0.3) * 2.0), Vector2(w, k + cos(k * 0.2) * 2.0), c, 1.0)
	draw_rect(Rect2(0, 0, w, h), Color("#4A2C22"), false, 3.0)
	# Lámpara y taza
	draw_circle(Vector2(30, 30), 22, Color(1.0, 0.85, 0.5, 0.18))
	draw_circle(Vector2(30, 30), 12, Color("#A8703F"))
	draw_circle(Vector2(30, 30), 6, Color("#F0C8A0"))
	draw_circle(Vector2(36, 66), 9, Color("#E8E0C8"))
	draw_circle(Vector2(36, 66), 6, Color("#4A2C22"))
	if head_font:
		PF.ds(self, _ptx, head_font, Vector2(62, 28), "AGENDA", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("#E8E0C8"))
		PF.ds(self, _ptx, body_font, Vector2(62, 50), "%d asuntos" % items.size(), HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color("#D2C4A0"))
		PF.ds(self, _ptx, body_font, Vector2(62, 68), "en la mesa", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color("#D2C4A0"))
	_draw_phone()
	# Pila de objetos (el que está bajo el ratón se dibuja encima)
	var order: Array = []
	for i in items.size():
		if i != hovered:
			order.append(i)
	if hovered >= 0 and hovered < items.size():
		order.append(hovered)
	for i in order:
		_draw_item(i)

func _draw_phone() -> void:
	var r := _phone_rect()
	var shake := Vector2.ZERO
	if ringing:
		if _ring_burst():
			shake = Vector2(sin(t * 60.0) * 2.0, 0)
	var o := r.position + shake + (Vector2(0, -2) if phone_hover else Vector2.ZERO)
	draw_rect(Rect2(o + Vector2(4, 6), r.size), Color(0, 0, 0, 0.25))
	# Base del teléfono
	draw_rect(Rect2(o + Vector2(10, 26), Vector2(86, 44)), Color("#141018"))
	draw_rect(Rect2(o + Vector2(18, 34), Vector2(40, 28)), Color("#3B3F5C"))
	for yy in 3:
		for xx in 3:
			draw_rect(Rect2(o + Vector2(21 + xx * 12, 37 + yy * 8), Vector2(9, 5)), Color("#E8E0C8"))
	draw_rect(Rect2(o + Vector2(64, 36), Vector2(26, 12)), Color("#E8E0C8") if not ringing else (Color("#E28C96") if fmod(t, 0.5) < 0.25 else Color("#6E1F2E")))
	# Auricular (se levanta al sonar)
	var lift := (sin(t * 30.0) * 3.0 - 4.0) if _ring_burst() else 0.0
	var hp := o + Vector2(6, 10 + lift)
	draw_rect(Rect2(hp + Vector2(10, 0), Vector2(74, 14)), Color("#141018"))
	draw_rect(Rect2(hp, Vector2(20, 20)), Color("#141018"))
	draw_rect(Rect2(hp + Vector2(74, 0), Vector2(20, 20)), Color("#141018"))
	# Cordón
	for k in 6:
		draw_arc(o + Vector2(8, 52 + k * 3), 3, 0, PI, 6, Color("#141018"), 2.0)
	if ringing and head_font:
		var a := 0.6 + 0.4 * sin(t * 8.0)
		PF.ds(self, _ptx, head_font, o + Vector2(-6, 4), "¡RIIING!", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(1, 0.85, 0.6, a))
	if phone_badge > 0:
		var c := o + Vector2(98, 22)
		draw_circle(c, 11, Color("#C8323A"))
		draw_arc(c, 11, 0, TAU, 20, Color.WHITE, 2.0)
		PF.ds(self, _ptx, head_font, c + Vector2(-5 if phone_badge < 10 else -9, 5), str(phone_badge), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color.WHITE)

func _draw_item(i: int) -> void:
	var it: Dictionary = items[i]
	var r := _item_rect(i)
	var lift := -7.0 if i == hovered else 0.0
	var drop := 0.0
	var alpha := 1.0
	if born.has(it.id):
		var k: float = clamp((t - float(born[it.id])) / 0.45, 0.0, 1.0)
		if k >= 1.0:
			born.erase(it.id)
		drop = -60.0 * (1.0 - k) * (1.0 - k)
		alpha = k
	# v2.0: papeles rectos (girados, los píxeles y las letras salían dentados)
	var ang := 0.0
	var c := (r.position + r.size / 2.0 + Vector2(0, lift + drop)).round()
	_xf(c, ang, Vector2.ONE)
	var rr := Rect2(-r.size / 2.0, r.size)
	var sh := 10.0 if i == hovered else 4.0
	draw_rect(Rect2(rr.position + Vector2(3, sh), rr.size), Color(0, 0, 0, 0.28 * alpha))
	match String(it.kind):
		"folder": _folder(rr, it, alpha)
		"letter": _letter(rr, it, alpha)
		"slip": _slip(rr, it, alpha)
		_: _note(rr, it, alpha)
	_xf(Vector2.ZERO, 0.0, Vector2.ONE)

func _txt(p: Vector2, s: String, fs: int, col: Color, font: Font, width: float, lines: int = 1) -> void:
	if font == null:
		return
	if lines <= 1:
		PF.ds(self, _ptx, font, p, s, HORIZONTAL_ALIGNMENT_LEFT, width, fs, col)
	else:
		PF.dms(self, _ptx, font, p, s, HORIZONTAL_ALIGNMENT_LEFT, width, fs, lines, col)

func _stamp(rr: Rect2, text: String, col: Color) -> void:
	var p := rr.position + Vector2(rr.size.x - 104, 5)
	draw_rect(Rect2(p, Vector2(96, 19)), col, false, 2.0)
	PF.ds(self, _ptx, head_font, p + Vector2(0, 15), text, HORIZONTAL_ALIGNMENT_CENTER, 96, 12, col)

func _folder(rr: Rect2, it: Dictionary, a: float) -> void:
	var col: Color = it.get("color", Color("#E8B84A"))
	if it.get("done", false):
		col = Color("#D2C4A0")
	var dark := col.darkened(0.25)
	draw_rect(Rect2(rr.position + Vector2(10, -8), Vector2(90, 12)), Color(dark, a))
	draw_rect(rr, Color(col, a))
	draw_rect(Rect2(rr.position, Vector2(rr.size.x, 4)), Color(dark, a))
	draw_rect(rr, Color(0.2, 0.14, 0.1, 0.6 * a), false, 1.5)
	# Hojas asomando
	draw_rect(Rect2(rr.position + Vector2(rr.size.x - 40, -4), Vector2(30, 6)), Color(1, 1, 1, 0.85 * a))
	var ink := Color(0.12, 0.1, 0.08, a)
	var stamped: bool = it.get("done", false) or it.get("urgent", false)
	_txt(rr.position + Vector2(12, 22), String(it.get("tag", "")), 16, Color(0.35, 0.18, 0.1, a), head_font, rr.size.x - (110 if stamped else 24))
	_txt(rr.position + Vector2(12, 46), String(it.title).to_upper(), 16, ink, head_font, rr.size.x - 24, 2)
	_txt(rr.position + Vector2(12, rr.size.y - 10), String(it.sub), 15, Color(0.25, 0.2, 0.15, a), body_font, rr.size.x - 24)
	if it.get("done", false):
		_stamp(rr, String(it.get("stamp", "RESUELTO")), Color(0.18, 0.45, 0.4, 0.9 * a))
	elif it.get("urgent", false):
		var pulse := 0.5 + 0.5 * sin(t * 6.0)
		draw_rect(rr.grow(2), Color(1, 0.4, 0.3, 0.6 * pulse * a), false, 3.0)
		_stamp(rr, "URGENTE", Color(0.7, 0.12, 0.1, a))

func _letter(rr: Rect2, it: Dictionary, a: float) -> void:
	draw_rect(rr, Color(0.98, 0.96, 0.9, a))
	draw_rect(rr, Color(0.6, 0.55, 0.45, a), false, 1.5)
	var p := rr.position
	draw_line(p, p + Vector2(rr.size.x / 2.0, rr.size.y * 0.3), Color(0.75, 0.7, 0.6, a), 1.5)
	draw_line(p + Vector2(rr.size.x, 0), p + Vector2(rr.size.x / 2.0, rr.size.y * 0.3), Color(0.75, 0.7, 0.6, a), 1.5)
	# Lacre
	var sc := p + Vector2(rr.size.x / 2.0, rr.size.y * 0.3)
	draw_circle(sc, 11, Color(0.62, 0.12, 0.12, a))
	draw_circle(sc, 7, Color(0.75, 0.2, 0.18, a))
	PF.ds(self, _ptx, head_font, sc + Vector2(-4, 5), "V", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.45, 0.06, 0.06, a))
	var ink := Color(0.12, 0.1, 0.08, a)
	_txt(p + Vector2(10, 22), String(it.get("tag", "CARTA")), 16, Color(0.45, 0.2, 0.15, a), head_font, rr.size.x / 2.0 - 20)
	_txt(p + Vector2(10, 62), String(it.title), 16, ink, head_font, rr.size.x - 20, 2)
	_txt(p + Vector2(10, rr.size.y - 8), String(it.sub), 15, Color(0.4, 0.3, 0.25, a), body_font, rr.size.x - 20)
	if it.get("urgent", false):
		PF.ds(self, _ptx, head_font, p + Vector2(rr.size.x - 92, 18), "¡VENCE YA!", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.7, 0.12, 0.1, a))

func _slip(rr: Rect2, it: Dictionary, a: float) -> void:
	draw_rect(rr, Color(0.98, 0.82, 0.86, a))
	draw_rect(Rect2(rr.position, Vector2(rr.size.x, 24)), Color(0.85, 0.42, 0.52, a))
	PF.ds(self, _ptx, head_font, rr.position + Vector2(8, 19), "LLAMADA PERDIDA", HORIZONTAL_ALIGNMENT_LEFT, rr.size.x - 16, 16, Color(1, 1, 1, a))
	for k in 3:
		draw_line(rr.position + Vector2(8, 50 + k * 19), rr.position + Vector2(rr.size.x - 8, 50 + k * 19), Color(0.85, 0.6, 0.66, a), 1.0)
	_txt(rr.position + Vector2(10, 44), String(it.title), 16, Color(0.2, 0.08, 0.12, a), head_font, rr.size.x - 20)
	_txt(rr.position + Vector2(10, 64), String(it.sub), 15, Color(0.3, 0.15, 0.2, a), body_font, rr.size.x - 20, 3)

func _note(rr: Rect2, it: Dictionary, a: float) -> void:
	var nr := Rect2(rr.position + Vector2(0, 4), Vector2(rr.size.x, rr.size.y - 8))
	draw_rect(nr, Color(0.99, 0.9, 0.45, a))
	draw_rect(Rect2(nr.position + Vector2(nr.size.x / 2.0 - 26, -6), Vector2(52, 12)), Color(1, 1, 1, 0.45 * a))
	PF.ds(self, _ptx, head_font, nr.position + Vector2(10, 22), "OJO", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(0.6, 0.2, 0.1, a))
	_txt(nr.position + Vector2(10, 44), String(it.title), 15, Color(0.2, 0.15, 0.05, a), body_font, nr.size.x - 20, 3)
