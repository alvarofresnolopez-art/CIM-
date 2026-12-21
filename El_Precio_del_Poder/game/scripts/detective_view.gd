extends Control

## v1.8: el texto se dibuja nítido encima del pixel art (ver pixel_frame.gd)
const PF = preload("res://scripts/pixel_frame.gd")
var _ptx := Transform2D.IDENTITY
func _xf(p: Vector2, r: float = 0.0, sc: Vector2 = Vector2.ONE) -> void:
	_ptx = Transform2D(r, sc, 0.0, p)
	draw_set_transform(p, r, sc)

var _rd_acc := 0.0
## Ventana de videollamada con el detective: despacho en penumbra, subtítulos y efectos de vídeo.

const People = preload("res://scripts/people.gd")
const LOOK := {"skin": 2, "hair": 4, "style": 4, "top": "#E8E0C8", "jacket": "#8A5A3A", "bottom": "#4A2C22", "tie": "#4A2C22", "beard": true}

var head_font: Font
var body_font: Font
var t := 0.0
var text := ""
var shown := 0.0
var emotion := "neutral"
var glitch := 0.0
var call_start := 0.0

func _ready() -> void:
	clip_contents = true
	set_process(true)

func say(s: String, emo: String) -> void:
	text = s
	shown = 0.0
	emotion = emo
	glitch = 0.25

func _process(delta: float) -> void:
	t += delta
	if shown < text.length():
		shown += delta * 42.0
	glitch = maxf(0.0, glitch - delta)
	if randf() < delta * 0.08:
		glitch = 0.15
	_rd_acc += delta
	var busy := shown < text.length() or glitch > 0.0
	if _rd_acc >= 1.0 / (30.0 if busy else 10.0) and is_visible_in_tree():
		_rd_acc = 0.0
		queue_redraw()

func _pose() -> String:
	var speaking := shown < text.length()
	match emotion:
		"desconfiado": return "cross" if fmod(t, 3.0) < 2.0 else "talk"
		"irritado": return "point"
		"triste": return "shrug"
		"satisfecho": return "talk" if speaking else "stand"
	return "talk" if speaking else "stand"

func _draw() -> void:
	_ptx = Transform2D.IDENTITY
	PF.begin(self)
	var w := size.x
	var h := size.y
	var jit := Vector2(randf_range(-3, 3), 0) if glitch > 0.0 else Vector2.ZERO
	# Fondo: despacho en penumbra con persiana
	draw_rect(Rect2(Vector2.ZERO, size), Color("#141018"))
	draw_rect(Rect2(Vector2(0, h * 0.72), Vector2(w, h * 0.28)), Color("#141018"))
	var win := Rect2(w * 0.08, h * 0.1, w * 0.36, h * 0.45)
	draw_rect(win, Color("#3B3F5C"))
	for k in 12:
		var yy := win.position.y + k * win.size.y / 12.0
		draw_rect(Rect2(win.position.x, yy, win.size.x, win.size.y / 24.0), Color("#D2C4A0", 0.55))
	draw_rect(win, Color("#141018"), false, 6.0)
	# luz de la ventana sobre la pared
	draw_colored_polygon(PackedVector2Array([win.position + Vector2(win.size.x, 0), Vector2(w * 0.9, h * 0.2), Vector2(w * 0.95, h * 0.85), win.end]), Color(1, 0.9, 0.6, 0.05))
	# corcho con fotos e hilo rojo
	var cork := Rect2(w * 0.6, h * 0.08, w * 0.34, h * 0.32)
	draw_rect(cork, Color("#8A5A3A"))
	var pins := [Vector2(0.15, 0.3), Vector2(0.5, 0.2), Vector2(0.8, 0.35), Vector2(0.35, 0.72), Vector2(0.72, 0.75)]
	for i in pins.size():
		var p: Vector2 = cork.position + cork.size * pins[i]
		draw_rect(Rect2(p - Vector2(16, 12), Vector2(32, 24)), Color("#E8E0C8"))
		draw_rect(Rect2(p - Vector2(12, 8), Vector2(24, 14)), Color("#6B6F86"))
	for i in pins.size() - 1:
		draw_line(cork.position + cork.size * pins[i], cork.position + cork.size * pins[i + 1], Color("#C8323A"), 1.5)
	for p in pins:
		draw_circle(cork.position + cork.size * p - Vector2(0, 12), 3, Color("#C8323A"))
	# lámpara
	draw_circle(Vector2(w * 0.88, h * 0.62), 60, Color(1, 0.8, 0.45, 0.08))
	# el detective, de medio cuerpo
	var s := h / 82.0
	var look := LOOK.duplicate()
	look["emo"] = emotion
	look["speaking"] = shown < text.length()
	People.draw_person(self, Vector2(w * 0.5, h * 1.12) + jit, s, look, _pose(), t, 1.0 if fmod(t, 9.0) < 7.0 else -1.0)
	# escritorio delante
	draw_rect(Rect2(Vector2(0, h * 0.9), Vector2(w, h * 0.1)), Color("#4A2C22"))
	draw_rect(Rect2(Vector2(w * 0.1, h * 0.86), Vector2(70, 16)), Color("#E8E0C8"))
	# efectos de vídeo: líneas de barrido y viñeta
	for y in range(0, int(h), 4):
		draw_line(Vector2(0, y), Vector2(w, y), Color(0, 0, 0, 0.08), 1.0)
	if glitch > 0.0:
		var gy := randf_range(0, h)
		draw_rect(Rect2(0, gy, w, randf_range(4, 18)), Color(0.6, 0.9, 1.0, 0.12))
	for k in 6:
		draw_rect(Rect2(Vector2(k * 6, k * 6), size - Vector2(k * 12, k * 12)), Color(0, 0, 0, 0.06), false, 6.0)
	# interfaz de la llamada
	var secs := int(t)
	if head_font:
		draw_rect(Rect2(12, 12, 150, 26), Color(0, 0, 0, 0.55))
		draw_circle(Vector2(26, 25), 5, Color("#C8323A") if fmod(t, 1.0) < 0.6 else Color("#6E1F2E"))
		PF.ds(self, _ptx, head_font, Vector2(38, 31), "EN DIRECTO %02d:%02d" % [secs / 60, secs % 60], HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color.WHITE)
		for k in 4:
			var bh := 5.0 + k * 4.0
			draw_rect(Rect2(w - 46 + k * 8, 34 - bh, 5, bh), Color(1, 1, 1, 0.85 if k < 3 or fmod(t, 4.0) < 3.0 else 0.25))
		PF.ds(self, _ptx, head_font, Vector2(16, h - 16), "B. SALAZAR · INVESTIGACIONES", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color(1, 1, 1, 0.6))
	# tu cámara (esquina)
	var me := Rect2(w - 150, h - 112, 134, 96)
	draw_rect(me, Color("#3B3F5C"))
	var plook: Dictionary = People.LEADERS.president.duplicate()
	plook["emo"] = "neutral"
	_xf(Vector2.ZERO, 0.0, Vector2.ONE)
	People.draw_person(self, Vector2(me.position.x + me.size.x * 0.5, me.end.y + 140), 3.4, plook, "stand", t, -1.0)
	draw_rect(Rect2(me.position.x, me.end.y, me.size.x, 200), Color("#141018"))
	draw_rect(me, Color("#F7F3E8"), false, 2.0)
	if head_font:
		PF.ds(self, _ptx, head_font, me.position + Vector2(6, 14), "TÚ", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color.WHITE)
	# subtítulos
	if text != "" and body_font:
		var vis := text.left(int(shown))
		var box := Rect2(w * 0.06, h * 0.66, w * 0.88 - 150, 0)
		var lines := int(ceil(body_font.get_multiline_string_size(vis if vis != "" else " ", HORIZONTAL_ALIGNMENT_LEFT, box.size.x - 24, 16).y / 20.0))
		box.size.y = clampf(lines * 21.0 + 16.0, 36.0, h * 0.3)
		box.position.y = minf(box.position.y, me.position.y - box.size.y - 8 + 96)
		draw_rect(box, Color(0, 0, 0, 0.7))
		PF.dms(self, _ptx, body_font, box.position + Vector2(12, 24), vis, HORIZONTAL_ALIGNMENT_LEFT, box.size.x - 24, 16, 6, Color("#E8E0C8"))
