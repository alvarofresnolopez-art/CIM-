extends Control
## Escena de un encuentro: el lugar, el presidente, el interlocutor en grande,
## el público y los efectos según la emoción. Los diálogos salen en bocadillos.

## v1.8: el texto se dibuja nítido encima del pixel art (ver pixel_frame.gd)
const PF = preload("res://scripts/pixel_frame.gd")
var _ptx := Transform2D.IDENTITY
func _xf(p: Vector2, r: float = 0.0, sc: Vector2 = Vector2.ONE) -> void:
	_ptx = Transform2D(r, sc, 0.0, p)
	draw_set_transform(p, r, sc)


const People = preload("res://scripts/people.gd")
const W := 1000.0
const H := 520.0
const FEET := 478.0
const MAIN_S := 3.8
const INK := Color("#23213A")

var loc := "press"
var look: Dictionary = {}
var name_tag := ""
var emotion := "neutral"
var intensity := 1
var waiting := false
var npc_text := ""
var npc_shown := 0.0
var streaming := false
var player_text := ""
var player_until := 0.0
var head_font: Font
var body_font: Font
var t := 0.0
var intro := 0.0
var zoom := 1.0
var focus := 0.5
var flashes: Array = []
var confetti: Array = []
var steam: Array = []
## Capas: 0 = todo, 1 = solo el fondo fijo (se hornea en una textura), 2 = solo lo animado
var layer := 0
var bake_vp: SubViewport
var _acc := 0.0
var _dirty := true
const BAKE_K := 1.25
const BAKE_M := Vector2(120, 60)
const FPS := 30.0

func S() -> bool:
	return layer != 2

func D() -> bool:
	return layer != 1

func _ready() -> void:
	custom_minimum_size = Vector2(640, 360)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	if layer == 1:
		set_process(false)
		return
	# El decorado fijo del lugar se pinta una sola vez en una textura
	bake_vp = SubViewport.new()
	bake_vp.transparent_bg = false
	bake_vp.size = Vector2i(int((W + BAKE_M.x * 2.0) * BAKE_K), int((H + BAKE_M.y * 2.0) * BAKE_K))
	bake_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	add_child(bake_vp)
	var baker: Control = get_script().new()
	baker.layer = 1
	baker.loc = loc
	baker.head_font = head_font
	baker.body_font = body_font
	baker.size = Vector2(bake_vp.size)
	bake_vp.add_child(baker)
	layer = 2

## La frase va llegando mientras la IA la escribe: se muestra ya, sin esperar al final.
func stream(text: String, emo: String) -> void:
	if text == "":
		return
	if waiting or not streaming:
		npc_shown = 0.0
		intensity = 1
		player_until = min(player_until, t)
	streaming = true
	waiting = false
	npc_text = text
	if emo != "":
		emotion = emo

func say(text: String, emo: String, inten: int) -> void:
	# si ya estaba saliendo en directo, se sigue escribiendo desde donde iba
	var keep := streaming and npc_shown > 0.0 and text.begins_with(npc_text.left(int(npc_shown)))
	streaming = false
	npc_text = text
	if not keep:
		npc_shown = 0.0
	emotion = emo
	intensity = inten
	waiting = false
	if emo == "alegre":
		for i in 60 * inten:
			confetti.append({"p": Vector2(randf() * W, -randf() * 200.0), "v": Vector2(randf_range(-30, 30), randf_range(60, 140)), "c": [Color("#C8323A"), Color("#E8B84A"), Color("#346868"), Color("#3B3F5C"), Color("#E8E0C8")][i % 5], "r": randf() * TAU})
	if loc == "press" or loc == "tv" or emo == "sorprendido":
		for i in 4 + inten * 2:
			flashes.append({"p": Vector2(randf_range(60, 940), randf_range(380, 500)), "t": randf_range(0.0, 1.2)})

func player_says(text: String) -> void:
	player_text = text
	player_until = t + 3.5
	waiting = true
	streaming = false

func _process(delta: float) -> void:
	t += delta
	_acc += delta
	intro = min(intro + delta / 1.4, 1.0)
	if npc_text != "" and npc_shown < npc_text.length():
		npc_shown += delta * 45.0
	var target := 1.0
	var target_focus := 0.5
	if player_until > t:
		target = 1.06
		target_focus = 0.3
	elif npc_text != "" and npc_shown < npc_text.length() + 20:
		target = 1.08
		target_focus = 0.7
	zoom = lerp(zoom, target, delta * 2.0)
	focus = lerp(focus, target_focus, delta * 2.0)
	for c in confetti:
		c.p += c.v * delta
		c.r += delta * 4.0
	confetti = confetti.filter(func(c): return c.p.y < H + 20)
	for f in flashes:
		f.t -= delta
	flashes = flashes.filter(func(f): return f.t > -0.25)
	if (emotion == "enfadado" or (emotion == "irritado" and intensity >= 2)) and randf() < delta * 6.0:
		steam.append({"p": Vector2(0, 0), "a": 1.0, "dx": randf_range(-12, 12)})
	for s in steam:
		s.p.y -= delta * 50.0
		s.p.x += s.dx * delta
		s.a -= delta * 0.8
	steam = steam.filter(func(s): return s.a > 0)
	if loc == "press" and randf() < delta * (0.5 + intensity * 0.4):
		flashes.append({"p": Vector2(randf_range(60, 940), randf_range(400, 510)), "t": 0.0})
	# v1.7: en calma (nadie habla ni hay efectos) basta con 8 imágenes por segundo
	var busy: bool = intro < 1.0 or waiting or player_until > t or (npc_text != "" and npc_shown < npc_text.length() + 20) or not confetti.is_empty() or not flashes.is_empty() or not steam.is_empty() or absf(zoom - target) > 0.004
	if _acc >= 1.0 / (FPS if busy else 8.0) and is_visible_in_tree():
		_acc = 0.0
		queue_redraw()

func _npc_pose() -> String:
	if waiting:
		return "stand"
	var speaking := npc_shown < npc_text.length()
	# Los gestos alternan con la mano que acompaña al habla
	var beat := fmod(t, 3.2) < 1.9
	match emotion:
		"alegre": return "cheer" if intensity >= 3 else ("talk" if speaking else "shrug")
		"satisfecho": return "talk" if speaking else "stand"
		"neutral": return "talk" if speaking else "stand"
		"desconfiado": return "cross" if (beat or not speaking) else "talk"
		"sorprendido": return "surprise" if beat else "talk"
		"triste": return "facepalm" if intensity >= 2 and beat else "shrug"
		"irritado": return ("point" if beat else "cross") if intensity >= 2 else ("cross" if not speaking else "talk")
		"enfadado": return "fist" if (beat and intensity >= 2) else "point"
	return "stand"

func _crowd_pose() -> String:
	match emotion:
		"alegre", "satisfecho": return "cheer" if intensity >= 2 else "talk"
		"enfadado", "irritado": return "angry"
	return "stand"

func _draw() -> void:
	_ptx = Transform2D.IDENTITY
	PF.begin(self)
	if layer == 1:
		draw_rect(Rect2(Vector2.ZERO, size), Color("#141018"))
		_xf(BAKE_M * BAKE_K, 0.0, Vector2(BAKE_K, BAKE_K))
		_bg()
		return
	var s: float = min(size.x / W, size.y / H)
	var off := Vector2((size.x - W * s) / 2.0, (size.y - H * s) / 2.0)
	draw_rect(Rect2(Vector2.ZERO, size), Color("#141018"))
	# cámara: un poco de zoom hacia quien habla
	var fx := W * focus
	var sc := s * zoom
	var o := off + Vector2(fx, H * 0.6) * s - Vector2(fx, H * 0.6) * sc
	if emotion == "enfadado" and intensity >= 3 and npc_shown < npc_text.length():
		o += Vector2(sin(t * 14.0) * 0.6, 0.0)
	_xf(o, 0.0, Vector2(sc, sc))
	if layer == 2 and bake_vp != null:
		draw_texture_rect(bake_vp.get_texture(), Rect2(-BAKE_M, Vector2(W, H) + BAKE_M * 2.0), false)
	_bg()
	_crowd_back()
	# personajes principales
	var px: float = lerp(-120.0, 250.0, _ease(intro))
	var ppose := "walk" if intro < 1.0 else ("talk" if player_until > t else "stand")
	var plook: Dictionary = People.LEADERS.president.duplicate()
	plook["emo"] = "neutral"
	plook["speaking"] = player_until > t
	People.draw_person(self, Vector2(px, FEET), MAIN_S, plook, ppose, t, 1.0)
	var nx := 750.0
	if emotion == "enfadado":
		nx += sin(t * 12.0) * (0.4 * intensity) if npc_shown < npc_text.length() else 0.0
	var nlook := look.duplicate()
	nlook["emo"] = emotion if not waiting else "neutral"
	nlook["speaking"] = not waiting and npc_shown < npc_text.length()
	People.draw_person(self, Vector2(nx, FEET), MAIN_S, nlook, _npc_pose(), t, -1.0)
	_foreground()
	# efectos de emoción sobre el interlocutor
	var head := Vector2(nx - 3, FEET - 64 * MAIN_S)
	for st in steam:
		draw_circle(head + Vector2(-14, -10) + st.p, 7.0 + (1.0 - st.a) * 10.0, Color(1, 1, 1, st.a * 0.6))
		draw_circle(head + Vector2(16, -10) + st.p * Vector2(-1, 1), 6.0 + (1.0 - st.a) * 9.0, Color(1, 1, 1, st.a * 0.5))
	if waiting:
		People.draw_bubble(self, head + Vector2(30, -10), 2.0, "dots", Color("#F7F3E8"), t)
	elif emotion == "desconfiado":
		People.draw_bubble(self, head + Vector2(34, -10), 1.8, "question", Color("#F7F3E8"), t)
	elif emotion == "sorprendido":
		People.draw_bubble(self, head + Vector2(34, -10), 1.8, "excl", Color("#E8E0C8"), t)
	elif emotion == "triste":
		var cl := head + Vector2(0, -40)
		for k in [[-14.0, 0.0, 12.0], [0.0, -6.0, 15.0], [15.0, 0.0, 11.0]]:
			draw_circle(cl + Vector2(k[0], k[1]), k[2], Color("#6B6F86"))
		for k in 4:
			var dy := fmod(t * 60.0 + k * 13.0, 40.0)
			draw_line(cl + Vector2(-12 + k * 8, 10 + dy), cl + Vector2(-13 + k * 8, 16 + dy), Color("#8CC4E0"), 2.0)
	for c in confetti:
		_xf(o + c.p * sc, c.r, Vector2(sc, sc))
		draw_rect(Rect2(-4, -2, 8, 4), c.c)
	_xf(o, 0.0, Vector2(sc, sc))
	for f in flashes:
		if f.t <= 0.0:
			var a: float = clamp(1.0 + f.t * 4.0, 0.0, 1.0)
			draw_circle(f.p, 26.0, Color(1, 1, 1, 0.55 * a))
			draw_circle(f.p, 10.0, Color(1, 1, 1, a))
	# bocadillos de diálogo
	if player_until > t and player_text != "":
		_speech(player_text, Vector2(px + 40, FEET - 64 * MAIN_S - 30), false)
	if npc_text != "" and not waiting:
		_speech(npc_text.left(int(npc_shown)), Vector2(nx - 40, FEET - 64 * MAIN_S - 30), true)
	_xf(Vector2.ZERO, 0.0, Vector2.ONE)
	# viñeta roja si el interlocutor está muy enfadado
	if emotion == "enfadado" and not waiting:
		var a2 := 0.07 + 0.015 * sin(t * 2.0)
		for i in 6:
			var g := float(i) * 10.0
			draw_rect(Rect2(Vector2(g, g), size - Vector2(g, g) * 2.0), Color(0.75, 0.1, 0.05, a2 * (1.0 - i / 6.0)), false, 10.0)
	# rótulo con el nombre
	if name_tag != "":
		var f: Font = head_font if head_font else ThemeDB.fallback_font
		var tw := f.get_string_size(name_tag, HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x
		var r := Rect2(size.x - tw - 40, size.y - 40, tw + 24, 28)
		draw_rect(r, Color("#E8E0C8"))
		draw_rect(r, INK, false, 2.0)
		PF.ds(self, _ptx, f, r.position + Vector2(12, 19), name_tag, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, INK)

func _ease(x: float) -> float:
	return 1.0 - pow(1.0 - x, 3.0)

func _speech(text: String, anchor: Vector2, right_side: bool) -> void:
	var f: Font = body_font if body_font else ThemeDB.fallback_font
	var width := 360.0
	var fs := 15
	var sz := f.get_multiline_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, width, fs)
	var box := Rect2(Vector2.ZERO, Vector2(width + 24, sz.y + 20))
	if right_side:
		box.position = Vector2(clamp(anchor.x - box.size.x + 30, 10, W - box.size.x - 10), max(8.0, anchor.y - box.size.y - 14))
	else:
		box.position = Vector2(clamp(anchor.x - 30, 10, W - box.size.x - 10), max(8.0, anchor.y - box.size.y - 14))
	var tail_x: float = clamp(anchor.x, box.position.x + 20, box.end.x - 20)
	var tail := PackedVector2Array([Vector2(tail_x - 10, box.end.y - 1), Vector2(tail_x + 10, box.end.y - 1), Vector2(tail_x + (8 if right_side else -8), box.end.y + 18)])
	draw_rect(box.grow(3), INK)
	draw_colored_polygon(PackedVector2Array([tail[0] + Vector2(-3, 0), tail[1] + Vector2(3, 0), tail[2] + Vector2(0, 4)]), INK)
	draw_rect(box, Color("#F7F3E8") if right_side else Color("#F7F3E8"))
	draw_colored_polygon(tail, Color("#F7F3E8") if right_side else Color("#F7F3E8"))
	PF.dms(self, _ptx, f, box.position + Vector2(12, 10 + fs), text, HORIZONTAL_ALIGNMENT_LEFT, width, fs, -1, INK)

# ---------------- Público ----------------
func _crowd_back() -> void:
	var pose := _crowd_pose()
	match loc:
		"unions":
			for i in 7:
				var lk := People.look_from_seed(60 + i)
				lk["style"] = 4 if i % 2 == 0 else lk["style"]
				lk["hair"] = 3
				People.draw_person(self, Vector2(70 + i * 140 + (40 if i > 2 else 0), 390), 2.1, lk, pose, t + i * 0.4, 1.0 if i < 3 else -1.0)
		"parliament":
			for i in 4:
				var lk2 := People.look_from_seed(80 + i)
				People.draw_person(self, Vector2(60 + i * 60 + (i / 2) * 700, 410), 2.0, lk2, "talk" if pose == "stand" else pose, t + i, 1.0 if i < 2 else -1.0)
		"crisis":
			for i in 4:
				var ox := 110.0 + i * 240.0
				People.draw_person(self, Vector2(ox, 380), 1.9, People.look_from_seed(90 + i), "type", t + i, 1.0)
				draw_rect(Rect2(ox + 18, 380 - 46, 70, 8), Color("#3B3F5C"))
				draw_rect(Rect2(ox + 24, 380 - 38, 58, 38), Color("#23213A"))
				draw_rect(Rect2(ox + 40, 380 - 70, 34, 22), Color("#141018"))
				draw_rect(Rect2(ox + 43, 380 - 67, 28, 16), Color("#7FBF6A"))
		"business":
			People.draw_person(self, Vector2(930, 410), 2.0, People.look_from_seed(95), "stand", t, -1.0)

func _foreground() -> void:
	match loc:
		"press":
			# atril con micrófonos delante del presidente
			var lx := 300.0
			draw_colored_polygon(PackedVector2Array([Vector2(lx - 50, FEET - 120), Vector2(lx + 50, FEET - 120), Vector2(lx + 40, FEET), Vector2(lx - 40, FEET)]), Color("#4A2C22"))
			draw_rect(Rect2(lx - 55, FEET - 128, 110, 12), Color("#7A4A30"))
			draw_circle(Vector2(lx, FEET - 80), 18, Color("#A8703F"))
			for k in 3:
				draw_line(Vector2(lx - 20 + k * 20, FEET - 128), Vector2(lx - 30 + k * 30, FEET - 165), Color("#141018"), 3.0)
				draw_circle(Vector2(lx - 30 + k * 30, FEET - 168), 6, [Color("#C8323A"), Color("#3B3F5C"), Color("#E8B84A")][k])
			# periodistas de espaldas en primer plano
			var pose := _crowd_pose()
			for i in 9:
				var hx := 40.0 + i * 115.0
				var hy: float = 510.0 - (abs(sin(t * 6.0 + i)) * 6.0 if pose == "angry" or pose == "cheer" else 0.0)
				draw_rect(Rect2(hx - 34, hy - 20, 68, 60), [Color("#3B3F5C"), Color("#4A2C22"), Color("#3B3F5C")][i % 3])
				draw_circle(Vector2(hx, hy - 34), 20, People.HAIRS[i % People.HAIRS.size()])
				if i % 3 == 1:
					draw_rect(Rect2(hx + 10, hy - 70, 34, 22), Color("#141018"))
					draw_circle(Vector2(hx + 10, hy - 59), 8, Color("#3B3F5C"))
				if pose == "angry" and i % 2 == 0:
					draw_line(Vector2(hx - 20, hy - 20), Vector2(hx - 34, hy - 70 - sin(t * 8.0 + i) * 6.0), Color("#3B3F5C"), 9.0)
		"tv":
			draw_rect(Rect2(250, FEET - 110, 100, 110), Color("#3B3F5C"))
			draw_rect(Rect2(245, FEET - 118, 110, 10), Color("#346868"))
			draw_rect(Rect2(680, FEET - 110, 100, 110), Color("#3B3F5C"))
			draw_rect(Rect2(675, FEET - 118, 110, 10), Color("#C8323A"))
		"unions":
			draw_rect(Rect2(380, FEET - 70, 240, 12), Color("#7A4A30"))
			draw_rect(Rect2(395, FEET - 58, 12, 58), Color("#4A2C22"))
			draw_rect(Rect2(593, FEET - 58, 12, 58), Color("#4A2C22"))
			for k in 4:
				draw_rect(Rect2(410 + k * 50, FEET - 78, 34, 8), Color("#F7F3E8"))
		"business":
			draw_colored_polygon(PackedVector2Array([Vector2(360, FEET - 62), Vector2(640, FEET - 62), Vector2(660, FEET - 48), Vector2(340, FEET - 48)]), Color("#141018"))
			draw_rect(Rect2(380, FEET - 48, 10, 48), Color("#3B3F5C"))
			draw_rect(Rect2(610, FEET - 48, 10, 48), Color("#3B3F5C"))
			draw_rect(Rect2(470, FEET - 74, 30, 12), Color("#F7F3E8"))
		"underworld":
			draw_rect(Rect2(420, FEET - 70, 160, 70), Color("#4A2C22"))
			draw_rect(Rect2(420, FEET - 70, 160, 70), Color("#4A2C22"), false, 4.0)
			draw_line(Vector2(420, FEET - 35), Vector2(580, FEET - 35), Color("#4A2C22"), 3.0)
		"crisis":
			draw_rect(Rect2(380, FEET - 64, 240, 10), Color("#3B3F5C"))
			draw_rect(Rect2(400, FEET - 54, 200, 54), Color("#23213A"))
			for k in 3:
				draw_rect(Rect2(420 + k * 60, FEET - 84, 40, 22), Color("#141018"))
				draw_rect(Rect2(424 + k * 60, FEET - 80, 32, 14), Color("#7FBF6A") if k != 1 else Color("#C8323A"))

# ---------------- Fondos ----------------
func _bg() -> void:
	match loc:
		"press": _bg_press()
		"tv": _bg_tv()
		"unions": _bg_unions()
		"business": _bg_business()
		"parliament": _bg_parliament()
		"underworld": _bg_underworld()
		"crisis": _bg_crisis()

func _floor(col: Color) -> void:
	draw_rect(Rect2(-200, FEET - 10, W + 400, H - FEET + 200), col)
	draw_rect(Rect2(-200, FEET - 10, W + 400, 6), col.darkened(0.2))

func _bg_press() -> void:
	if S():
		draw_rect(Rect2(-200, -200, W + 400, H + 400), Color("#3B3F5C"))
		for yy in range(0, int(FEET) - 40, 70):
			for xx in range(0, int(W), 120):
				var cx := xx + (60 if (yy / 70) % 2 == 1 else 0) + 30
				draw_circle(Vector2(cx, yy + 30), 16, Color("#3B3F5C"))
				draw_arc(Vector2(cx, yy + 30), 16, 0, TAU, 20, Color("#A8703F"), 2.0)
				PF.ds(self, _ptx, head_font if head_font else ThemeDB.fallback_font, Vector2(cx - 26, yy + 62), "VALDORIA", HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color("#3A6EA8"))
		_floor(Color("#4A2C22"))
	# banderas
	for bx in [110.0, 890.0]:
		if S():
			draw_line(Vector2(bx, FEET - 10), Vector2(bx, 90), Color("#C88A60"), 4.0)
		if not D():
			continue
		var wv := sin(t * 2.0 + bx) * 6.0
		draw_colored_polygon(PackedVector2Array([Vector2(bx, 96), Vector2(bx + 60, 100 + wv), Vector2(bx + 58, 180 + wv), Vector2(bx, 176)]), Color("#A8703F"))
		draw_colored_polygon(PackedVector2Array([Vector2(bx, 122), Vector2(bx + 59, 126 + wv), Vector2(bx + 59, 150 + wv), Vector2(bx, 146)]), Color("#3B3F5C"))

func _bg_tv() -> void:
	if S():
		draw_rect(Rect2(-200, -200, W + 400, H + 400), Color("#141018"))
	for i in (6 if D() else 0):
		var a := 0.25 + 0.15 * sin(t * 1.5 + i)
		draw_colored_polygon(PackedVector2Array([Vector2(80 + i * 170, -10), Vector2(100 + i * 170, -10), Vector2(180 + i * 170, FEET), Vector2(0 + i * 170, FEET)]), Color(0.5, 0.7, 1.0, a * 0.25))
	if S():
		for r in [260.0, 300.0, 340.0]:
			draw_arc(Vector2(500, FEET + 40), r, PI, TAU, 48, Color(0.25, 0.85, 0.95, 0.5), 4.0)
		var scr := Rect2(380, 60, 240, 120)
		draw_rect(scr.grow(6), Color("#23213A"))
		draw_rect(scr, Color("#C8323A"))
		PF.ds(self, _ptx, head_font if head_font else ThemeDB.fallback_font, scr.position + Vector2(30, 76), "DEBATE", HORIZONTAL_ALIGNMENT_LEFT, -1, 40, Color("#F7F3E8"))
	if D():
		draw_circle(Vector2(620 - 20, 60 + 18), 6, Color("#C8323A") if fmod(t, 1.0) < 0.5 else Color("#6E1F2E"))
	if S():
		_floor(Color("#23213A"))

func _bg_unions() -> void:
	if S():
		draw_rect(Rect2(-200, -200, W + 400, H + 400), Color("#7A4A30"))
		for y in range(0, int(FEET), 22):
			var shift := 0 if (y / 22) % 2 == 0 else 26
			for x in range(-60 + shift, int(W) + 60, 52):
				draw_rect(Rect2(x, y, 48, 18), Color("#7A4A30"))
	var bn := Rect2(150, 40, 700, 90)
	if D():
		var wv := sin(t * 1.5) * 4.0
		draw_colored_polygon(PackedVector2Array([bn.position, Vector2(bn.end.x, bn.position.y + wv), Vector2(bn.end.x, bn.end.y + wv), Vector2(bn.position.x, bn.end.y)]), Color("#C8323A"))
		var f: Font = head_font if head_font else ThemeDB.fallback_font
		PF.ds(self, _ptx, f, bn.position + Vector2(40, 58), "¡SALARIOS DIGNOS YA!", HORIZONTAL_ALIGNMENT_LEFT, -1, 42, Color("#F7F3E8"))
		PF.ds(self, _ptx, f, bn.position + Vector2(220, 84), "CONFEDERACIÓN DE TRABAJADORES", HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color("#E8E0C8"))
	if S():
		for k in 3:
			draw_rect(Rect2(60 + k * 330, 170, 70, 96), Color("#E8E0C8"))
			draw_circle(Vector2(95 + k * 330, 205), 18, Color("#C8323A"))
			draw_rect(Rect2(70 + k * 330, 236, 50, 6), Color("#23213A"))
		_floor(Color("#4A2C22"))
func _bg_business() -> void:
	if S():
		var day := Color("#8CC4E0")
		draw_rect(Rect2(-200, -200, W + 400, H + 400), day)
		for b in [[0.0, 200.0, 90.0], [100.0, 280.0, 70.0], [190.0, 150.0, 110.0], [320.0, 320.0, 80.0], [420.0, 230.0, 100.0], [540.0, 300.0, 70.0], [630.0, 180.0, 120.0], [770.0, 260.0, 90.0], [880.0, 210.0, 110.0]]:
			draw_rect(Rect2(b[0], FEET - b[1], b[2], b[1]), Color("#A7A9B8"))
			for wy in range(int(FEET - b[1]) + 10, int(FEET) - 10, 18):
				for wx in range(int(b[0]) + 8, int(b[0] + b[2]) - 8, 16):
					draw_rect(Rect2(wx, wy, 8, 10), Color("#A7A9B8"))
		for x in range(0, int(W) + 1, 200):
			draw_rect(Rect2(x - 4, -10, 8, FEET), Color("#23213A"))
		draw_rect(Rect2(-200, -10, W + 400, 14), Color("#23213A"))
		# pantalla con la bolsa
		var scr0 := Rect2(60, 60, 200, 120)
		draw_rect(scr0.grow(5), Color("#141018"))
		draw_rect(scr0, Color("#141018"))
	if D():
		var scr := Rect2(60, 60, 200, 120)
		var up := emotion == "alegre" or emotion == "satisfecho"
		var down := emotion == "enfadado" or emotion == "irritado"
		var pts := PackedVector2Array()
		for i in 12:
			var v := sin(i * 1.3 + t) * 8.0 + (i * 6.0 if up else (-i * 6.0 if down else 0.0))
			pts.append(Vector2(scr.position.x + 10 + i * 16, scr.position.y + 60 - v))
		draw_polyline(pts, Color("#7FBF6A") if not down else Color("#C8323A"), 3.0)
	if S():
		_floor(Color("#E8E0C8"))

func _bg_parliament() -> void:
	if not S():
		return
	draw_rect(Rect2(-200, -200, W + 400, H + 400), Color("#E8E0C8"))
	for i in 6:
		var cx := 40.0 + i * 190.0
		draw_rect(Rect2(cx, 40, 50, FEET - 50), Color("#D2C4A0"))
		for k in 4:
			draw_line(Vector2(cx + 10 + k * 10, 50), Vector2(cx + 10 + k * 10, FEET - 20), Color("#D2C4A0"), 2.0)
		draw_rect(Rect2(cx - 8, 30, 66, 16), Color("#D2C4A0"))
	for i in 3:
		var px2 := 140.0 + i * 380.0
		draw_rect(Rect2(px2 - 4, 90, 100, 130), Color("#A8703F"))
		draw_rect(Rect2(px2 + 4, 98, 84, 114), [Color("#7A4A30"), Color("#346868"), Color("#3B3F5C")][i])
	# lámpara de araña
	draw_line(Vector2(500, -10), Vector2(500, 40), Color("#8A5A3A"), 3.0)
	for k in 7:
		var a := PI * k / 6.0
		draw_circle(Vector2(500, 50) + Vector2(cos(a) * 50, sin(a) * 14), 5, Color("#F0C8A0"))
	_floor(Color("#D2C4A0"))
	draw_rect(Rect2(380, FEET - 10, 240, 60), Color("#C8323A"))

func _bg_underworld() -> void:
	if S():
		draw_rect(Rect2(-200, -200, W + 400, H + 400), Color("#141018"))
		for x in range(0, int(W), 120):
			draw_rect(Rect2(x, 0, 116, FEET), Color("#141018"))
		# coche
		draw_colored_polygon(PackedVector2Array([Vector2(40, FEET), Vector2(40, FEET - 60), Vector2(100, FEET - 110), Vector2(260, FEET - 110), Vector2(320, FEET - 60), Vector2(360, FEET - 55), Vector2(360, FEET)]), Color("#141018"))
		draw_circle(Vector2(110, FEET), 26, Color("#141018"))
		draw_circle(Vector2(300, FEET), 26, Color("#141018"))
	if D():
		draw_rect(Rect2(340, FEET - 56, 18, 10), Color("#E8B84A") if fmod(t, 3.0) < 2.8 else Color("#4A2C22"))
		# lámpara que oscila
		var sw := sin(t * 1.3) * 0.18
		var top := Vector2(600, -10)
		var lamp := top + Vector2(sin(sw), cos(sw)) * 140.0
		draw_line(top, lamp, Color("#1F3D33"), 2.0)
		draw_colored_polygon(PackedVector2Array([lamp + Vector2(-16, 0), lamp + Vector2(16, 0), lamp + Vector2(sin(sw) * 330 + 190, FEET), lamp + Vector2(sin(sw) * 330 - 190, FEET)]), Color(1, 0.85, 0.5, 0.12))
		draw_circle(lamp, 9, Color("#F0C8A0"))
	if S():
		_floor(Color("#141018"))
	for k in (6 if D() else 0):
		var sm := fmod(t * 12.0 + k * 90.0, 600.0)
		draw_circle(Vector2(100 + k * 150, FEET - 30 - sm * 0.3), 30 + sm * 0.08, Color(0.7, 0.7, 0.75, 0.05))

func _bg_crisis() -> void:
	if S():
		draw_rect(Rect2(-200, -200, W + 400, H + 400), Color("#141018"))
	for i in 3:
		var scr := Rect2(60 + i * 310, 40, 270, 150)
		if S():
			draw_rect(scr.grow(5), Color("#23213A"))
			draw_rect(scr, Color("#23213A"))
			if i == 1:
				draw_colored_polygon(PackedVector2Array([scr.position + Vector2(40, 20), scr.position + Vector2(230, 14), scr.position + Vector2(220, 130), scr.position + Vector2(50, 136)]), Color("#346868"))
		if not D():
			continue
		if i == 1:
			var pr := 14.0 + 6.0 * sin(t * 5.0)
			draw_circle(scr.position + Vector2(150, 90), pr, Color(1, 0.25, 0.2, 0.6))
			draw_circle(scr.position + Vector2(150, 90), 6, Color("#C8323A"))
		else:
			for k in 6:
				var hh := 20.0 + fmod(k * 37.0 + t * 20.0 * (i + 1), 90.0)
				draw_rect(Rect2(scr.position.x + 16 + k * 42, scr.end.y - 10 - hh, 26, hh), Color("#7FBF6A") if k % 3 else Color("#E8B84A"))
	if S():
		_floor(Color("#141018"))
	if not D():
		return
	# baliza giratoria
	var a := t * 4.0
	draw_colored_polygon(PackedVector2Array([Vector2(500, 210), Vector2(500, 210) + Vector2(cos(a), sin(a) * 0.3) * 600 + Vector2(0, -40), Vector2(500, 210) + Vector2(cos(a), sin(a) * 0.3) * 600 + Vector2(0, 40)]), Color(1, 0.2, 0.15, 0.10))
	draw_circle(Vector2(500, 210), 10, Color("#C8323A"))
