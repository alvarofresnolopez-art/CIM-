extends Control
## Sede del partido vista en corte (v2.3): dibujo de 340×220 px ampliado por un número entero
## (×3 en la pantalla principal). Las salas son más grandes que en el boceto 03 y tienen más
## detalle. El fondo fijo está en assets/pixel/sede2_*.png (código: tools/sede23.py); aquí se
## pinta todo lo que se mueve: gente que camina, coge el ascensor, escribe, habla por teléfono,
## discute, cuenta monedas o da un discurso; coches en la calle; pantallas y pizarras que
## reflejan la partida.

signal room_clicked(id: String)

const VW := 340
const VH := 220
const TOP := 14
const FH := 59
## id, x0, y0, x1, y1 (píxeles del dibujo)
const ROOMS := [
	["office", 29, 14, 181, 68], ["media", 186, 14, 336, 68],
	["meetings", 29, 73, 181, 127], ["treasury", 186, 73, 336, 127],
	["map", 29, 132, 181, 186], ["parliament", 186, 132, 336, 186],
]
## Ordenador sobre la mesa de Presidencia
const PC_RECT := Rect2(124, 47, 12, 8)
const HINTS := {"computer": "Clic: encender el ordenador (indicadores, sondeos y parte semanal)", "office": "Clic: asuntos de la semana; si no hay, tu despacho (leyes y decretos)", "media": "Clic: ir a Medios", "meetings": "Clic: reunirte con las facciones", "treasury": "Clic: ver las cuentas en el ordenador", "map": "Clic: abrir el mapa regional", "parliament": "Clic: ir al Parlamento"}

const PAL := {
	"ink": Color("#141018"), "navy": Color("#23213A"), "slate": Color("#3B3F5C"), "grey": Color("#6B6F86"),
	"lgrey": Color("#A7A9B8"), "paper": Color("#E8E0C8"), "white": Color("#F7F3E8"), "wood_d": Color("#4A2C22"),
	"wood": Color("#7A4A30"), "wood_l": Color("#A8703F"), "burg": Color("#6E1F2E"), "red": Color("#C8323A"),
	"orange": Color("#E07A3A"), "gold": Color("#E8B84A"), "green_d": Color("#1F3D33"), "green": Color("#3F7A52"),
	"lgreen": Color("#7FBF6A"), "phos": Color("#5CFF8A"), "phos_d": Color("#0E2A18"), "blue": Color("#3A6EA8"),
	"sky": Color("#8CC4E0"), "skin_l": Color("#F0C8A0"), "skin_m": Color("#C88A60"), "skin_d": Color("#8A5A3A"),
	"rose": Color("#E28C96"), "pgreen": Color("#BED696"), "teal": Color("#346868"), "purple": Color("#5C4078"),
}
const SUITS := ["blue", "slate", "orange", "burg", "green", "grey", "wood", "navy", "teal", "purple"]
const SKINS := ["skin_l", "skin_m", "skin_d"]
const HAIRS := ["ink", "wood_d", "gold", "lgrey", "wood", "burg", "orange"]
const TIES := ["", "red", "gold", "blue", "burg", ""]
## Iconos de 3×5 para los bocadillos
const GLYPH := {
	"!": ["010", "010", "010", "000", "010"], "?": ["111", "001", "011", "000", "010"],
	"$": ["011", "110", "010", "011", "110"], ".": ["000", "000", "000", "000", "101"],
	"v": ["000", "001", "001", "101", "010"], "x": ["000", "101", "010", "101", "000"],
	"h": ["000", "101", "111", "111", "010"], "#": ["101", "111", "101", "111", "101"],
}
const BUBBLE_COL := {"!": "red", "?": "blue", "$": "green", ".": "ink", "v": "green", "x": "red", "h": "red", "#": "ink"}

var head_font: Font
var body_font: Font
var data: Dictionary = {}
var t := 0.0
var hover := ""
var walkers: Array = []
var street: Array = []
var cars: Array = []
var actors: Array = []
var bubbles: Array = []
var elev := {"pos": 2.0, "target": 2, "wait": 2.0, "riders": []}
var tex_day: Texture2D = preload("res://assets/pixel/sede2_day.png")
var tex_night: Texture2D = preload("res://assets/pixel/sede2_night.png")
var _s := 1
var _off := Vector2.ZERO
var _acc := 0.0
var _clip := 9999
var _rng := RandomNumberGenerator.new()
var _bubble_cd := 1.0
var _paper := 0.0
const FPS := 10.0

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	custom_minimum_size = Vector2(680, 440)
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_rng.seed = 2023
	_spawn()

func set_data(d: Dictionary) -> void:
	data = d
	queue_redraw()

static func fy(i: int) -> int:
	return TOP + i * FH + 54

func _room(id: String) -> Array:
	for r in ROOMS:
		if r[0] == id:
			return r
	return ROOMS[0]

func _look(i: int) -> Dictionary:
	return {
		"suit": SUITS[(i * 3 + 1) % SUITS.size()], "skin": SKINS[(i * 7 + 1) % SKINS.size()],
		"hair": HAIRS[(i * 5 + 2) % HAIRS.size()], "style": (i * 11 + 3) % 4,
		"tie": TIES[(i * 13) % TIES.size()], "legs": "navy" if i % 3 != 1 else "ink",
	}

# ====================== Reparto ======================
func _spawn() -> void:
	walkers.clear()
	actors.clear()
	street.clear()
	cars.clear()
	# Gente sentada o quieta con su tarea. clip = fila que tapa la mesa (o -1).
	# [sala/id, x, y (pies), postura, mira, tarea, clip, look]
	var f0 := fy(0)
	var f1 := fy(1)
	var f2 := fy(2)
	var specs := [
		# Presidencia: tú, detrás de la mesa grande
		["president", 154, f0 - 11 + 6, "sit", -1, "president", f0 - 11, {"suit": "navy", "skin": "skin_m", "hair": "lgrey", "style": 0, "tie": "red", "legs": "navy"}],
		# Prensa: tres periodistas tecleando y una cámara
		["press1", 200, f0 - 9 + 6, "sit", 1, "type", f0 - 9, _look(1)],
		["press2", 234, f0 - 9 + 6, "sit", 1, "phone", f0 - 9, _look(2)],
		["press3", 268, f0 - 9 + 6, "sit", 1, "type", f0 - 9, _look(3)],
		["camera", 292, f0, "stand", 1, "camera", -1, _look(4)],
		# Negociación: reunión alrededor de la mesa
		["neg1", 82, f1 - 10 + 6, "sit", 1, "talk", f1 - 10, _look(5)],
		["neg2", 100, f1 - 10 + 6, "sit", 1, "talk", f1 - 10, _look(6)],
		["neg3", 126, f1 - 10 + 6, "sit", -1, "talk", f1 - 10, _look(7)],
		["neg4", 144, f1 - 10 + 6, "sit", -1, "talk", f1 - 10, _look(8)],
		# Tesorería: contable con la calculadora
		["acct", 272, f1 - 9 + 6, "sit", -1, "calc", f1 - 9, _look(9)],
		# Estrategia: una estratega señala el mapa y otro mueve chinchetas detrás de la mesa
		["strat1", 106, f2, "stand", -1, "point", -1, _look(10)],
		["strat2", 158, f2, "stand", 1, "think", f2 - 9, _look(11)],
		# Parlamento: tu portavoz ensaya en el atril
		["speaker", 284, f2 - 6, "stand", -1, "speech", f2 - 15, _look(12)],
	]
	for s in specs:
		actors.append({"id": s[0], "x": s[1], "y": s[2], "pose": s[3], "face": s[4], "task": s[5], "clip": s[6], "look": s[7], "ph": _rng.randf() * 6.0})
	# Gente que camina por las plantas y coge el ascensor
	var plan := [[0, 60, "folder"], [0, 250, ""], [1, 170, "coffee"], [1, 220, "papers"], [2, 60, ""], [2, 230, "folder"], [1, 40, ""], [2, 310, "phone"]]
	var n := 20
	for p in plan:
		walkers.append({"floor": p[0], "x": float(p[1]), "tx": float(p[1]), "dir": 1.0, "speed": 11.0 + (n % 4) * 2.0,
			"look": _look(n), "state": "idle", "timer": _rng.randf_range(0.5, 3.0), "dest": 0, "item": p[2]})
		n += 1
	# Paseantes por la acera
	for i in 5:
		street.append({"x": 20.0 + i * 70.0, "dir": 1.0 if i % 2 == 0 else -1.0, "speed": 9.0 + i * 2.5, "look": _look(40 + i), "item": ["", "phone", "folder", "", "coffee"][i]})
	for i in 2:
		cars.append({"x": -40.0 - i * 200.0, "dir": 1.0 if i == 0 else -1.0, "speed": 38.0 + i * 10.0, "col": ["red", "blue", "gold", "lgrey", "green"][i]})

func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	t += delta
	_step_elevator(delta)
	for w in walkers:
		_step_walker(w, delta)
	for p in street:
		p.x += p.dir * p.speed * delta
		if p.x > VW + 10:
			p.x = -10.0
		elif p.x < -10:
			p.x = VW + 10.0
	for c in cars:
		c.x += c.dir * c.speed * delta
		if (c.dir > 0 and c.x > VW + 30) or (c.dir < 0 and c.x < -30):
			c.dir = -c.dir if _rng.randf() < 0.3 else c.dir
			c.x = -30.0 - _rng.randf() * 120.0 if c.dir > 0 else VW + 30.0 + _rng.randf() * 120.0
			c.col = ["red", "blue", "gold", "lgrey", "green", "orange", "white"][_rng.randi() % 7]
			c.speed = _rng.randf_range(30.0, 55.0)
	_step_bubbles(delta)
	_paper = fmod(_paper + delta, 7.0)
	# pixel art: basta con 10 imágenes por segundo
	_acc += delta
	if _acc >= 1.0 / FPS:
		_acc = 0.0
		queue_redraw()

# ---------------- Ascensor y paseos ----------------
func _step_elevator(delta: float) -> void:
	var target := float(elev.target)
	if absf(elev.pos - target) > 0.001:
		elev.pos = move_toward(elev.pos, target, delta * 0.3)
		return
	elev.pos = target
	elev.wait -= delta
	var fl: int = elev.target
	# bajan quienes llegan a su planta y suben quienes esperan
	for w in walkers:
		if w.state == "ride" and w.dest == fl and elev.wait < 1.6:
			w.state = "walk"
			w.floor = fl
			w.x = 31.0
			w.tx = _rng.randf_range(40.0, 330.0)
			elev.riders.erase(w)
		elif w.state == "wait" and w.floor == fl and elev.riders.size() < 2 and elev.wait < 1.2:
			w.state = "ride"
			var opts := [0, 1, 2]
			opts.erase(fl)
			w.dest = opts[_rng.randi() % 2]
			elev.riders.append(w)
	if elev.wait <= 0.0:
		elev.wait = 2.2
		var nxt := -1
		if not elev.riders.is_empty():
			nxt = elev.riders[0].dest
		else:
			for w2 in walkers:
				if w2.state == "wait" and w2.floor != fl:
					nxt = w2.floor
					break
		if nxt < 0:
			nxt = [0, 1, 2][_rng.randi() % 3]
		elev.target = nxt

func _step_walker(w: Dictionary, delta: float) -> void:
	match w.state:
		"walk":
			var dx: float = w.tx - w.x
			if absf(dx) < 1.0:
				w.state = "idle"
				w.timer = _rng.randf_range(1.5, 4.5)
				if _rng.randf() < 0.45:
					_add_bubble(w, ["." , "?", "!", "$", "v"][_rng.randi() % 5])
			else:
				w.dir = signf(dx)
				w.x += w.dir * w.speed * delta
		"idle":
			w.timer -= delta
			if w.timer <= 0.0:
				if _rng.randf() < 0.3:
					w.state = "to_elev"
					w.tx = 34.0
				else:
					w.state = "walk"
					w.tx = _rng.randf_range(38.0, 330.0)
		"to_elev":
			var d2: float = w.tx - w.x
			if absf(d2) < 1.0:
				w.state = "wait"
				w.dir = -1.0
			else:
				w.dir = signf(d2)
				w.x += w.dir * w.speed * delta

func _add_bubble(who: Dictionary, g: String) -> void:
	bubbles.append({"who": who, "g": g, "life": 1.8})

func _step_bubbles(delta: float) -> void:
	for b in bubbles:
		b.life -= delta
	bubbles = bubbles.filter(func(b): return b.life > 0.0)
	_bubble_cd -= delta
	if _bubble_cd <= 0.0:
		_bubble_cd = _rng.randf_range(0.8, 1.8)
		# alguien de una reunión o al teléfono dice algo
		var talkers := actors.filter(func(a): return a.task in ["talk", "phone", "speech", "calc", "think"])
		var a: Dictionary = talkers[_rng.randi() % talkers.size()]
		var opts := {"talk": ["$", "?", "!", ".", "x", "v"], "phone": [".", "!", "?"], "speech": ["!", "v", "h"], "calc": ["$", "#"], "think": ["?", "."]}
		var list: Array = opts[a.task]
		if bubbles.filter(func(b): return b.who == a).is_empty():
			_add_bubble(a, list[_rng.randi() % list.size()])

# ====================== Ratón ======================
func _gui_input(ev: InputEvent) -> void:
	if ev is InputEventMouseMotion:
		var h := _hit(ev.position)
		if h != hover:
			hover = h
			mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if h != "" else Control.CURSOR_ARROW
			tooltip_text = HINTS.get(h, "")
			queue_redraw()
	elif ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
		var h2 := _hit(ev.position)
		if h2 != "":
			room_clicked.emit(h2)

func _notification(what: int) -> void:
	if what == NOTIFICATION_MOUSE_EXIT:
		hover = ""
		queue_redraw()

## Centro de una sala en coordenadas del control (para el zoom de la transición)
func room_center(id: String) -> Vector2:
	var r := _room(id)
	return _off + Vector2((r[1] + r[3]) / 2.0, (r[2] + r[4]) / 2.0) * _s

func _hit(p: Vector2) -> String:
	var q := (p - _off) / float(_s)
	if PC_RECT.grow(2).has_point(q):
		return "computer"
	for r in ROOMS:
		if Rect2(r[1], r[2], r[3] - r[1] + 1, r[4] - r[2] + 1).has_point(q):
			return r[0]
	return ""

# ====================== Dibujo ======================
func _px(x: int, y: int, w: int, h: int, c: String) -> void:
	if y + h > _clip:
		h = _clip - y
	# nada se sale del dibujo (coches y paseantes que entran por los lados)
	if x < 0:
		w += x
		x = 0
	if x + w > VW:
		w = VW - x
	if h <= 0 or w <= 0:
		return
	draw_rect(Rect2(x, y, w, h), PAL[c])

func _box(x0: int, y0: int, x1: int, y1: int, fill: String, line: String = "") -> void:
	if line != "":
		_px(x0, y0, x1 - x0 + 1, y1 - y0 + 1, line)
		if x1 - x0 > 1 and y1 - y0 > 1:
			_px(x0 + 1, y0 + 1, x1 - x0 - 1, y1 - y0 - 1, fill)
	else:
		_px(x0, y0, x1 - x0 + 1, y1 - y0 + 1, fill)

func _draw() -> void:
	var night: bool = data.get("night", false)
	_s = maxi(1, int(floor(minf(size.x / VW, size.y / VH))))
	_off = ((size - Vector2(VW, VH) * _s) / 2.0).floor()
	draw_rect(Rect2(Vector2.ZERO, size), PAL["ink"] if night else PAL["navy"])
	draw_set_transform(_off, 0.0, Vector2(_s, _s))
	draw_texture(tex_night if night else tex_day, Vector2.ZERO)
	_clip = 9999
	_draw_sky(night)
	_draw_boards()
	_draw_props()
	_draw_elevator()
	for a in actors:
		_draw_actor(a)
	for w in walkers:
		if w.state != "ride":
			var moving: bool = w.state in ["walk", "to_elev"]
			_person(int(round(w.x)), fy(w.floor), w.look, "walk" if moving else "stand", _frame(w.x, moving), int(w.dir), w.item)
	_draw_street()
	_draw_alerts()
	_draw_bubbles()
	# resalte al pasar el ratón
	if hover == "computer":
		draw_rect(PC_RECT.grow(1), PAL["gold"], false, 1.0)
	for r in ROOMS:
		if r[0] == hover:
			draw_rect(Rect2(r[1], r[2], r[3] - r[1] + 1, r[4] - r[2] + 1), Color(1, 0.9, 0.6, 0.10))
			draw_rect(Rect2(r[1] + 0.5, r[2] + 0.5, r[3] - r[1], r[4] - r[2]), PAL["gold"], false, 1.0)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _frame(x: float, moving: bool) -> int:
	return int(x / 3.0) % 4 if moving else 0

## Muñeco de 9×17 px con los pies en (x, y). pose: stand, walk, sit.
## extra: folder, coffee, papers, phone, point, type, speech, calc, camera.
func _person(x: int, y: int, lk: Dictionary, pose: String, frame: int, facing: int, extra: String = "", clip: int = -1) -> void:
	_clip = clip if clip >= 0 else 9999
	var suit: String = lk.suit
	var hip := y - 5
	if pose == "sit":
		hip = y - 5
		# muslos y piernas
		_px(mini(x, x + 3 * facing), hip, 4, 2, lk.legs)
		_px(x + 3 * facing, hip + 2, 1, 3, lk.legs)
		_px(x + 3 * facing + (1 if facing > 0 else -1), y, 1, 1, "ink")
	else:
		# piernas: ciclo de 4 pasos
		var a := 0
		var b := 0
		if pose == "walk":
			a = [0, -1, 0, 1][frame]
			b = -a
		_px(x - 2 + a, hip + 1, 2, 4, lk.legs)
		_px(x + 1 + b, hip + 1, 2, 4, lk.legs)
		_px(x - 2 + a, y, 2, 1, "ink")
		_px(x + 1 + b, y, 2, 1, "ink")
	# torso con camisa y corbata
	var ty := hip - 5
	_box(x - 3, ty, x + 3, hip, suit, "ink")
	_px(x, ty + 1, 1, 1, "white")
	if lk.tie != "":
		_px(x, ty + 2, 1, 3, lk.tie)
	# brazos
	var swing := 0
	if pose == "walk":
		swing = [0, 1, 0, -1][frame]
	var front := x + 4 * facing
	var back := x - 4 * facing
	match extra:
		"point":
			var up := int(t * 1.5) % 3 != 0
			if up:
				_px(front, ty - 4, 1, 5, suit)
				_px(front + facing, ty - 5, 1, 1, lk.skin)
			else:
				_px(front, ty + 1, 1, 3, suit)
				_px(front, ty + 4, 1, 1, lk.skin)
		"speech":
			var k := int(t * 2.0) % 4
			_px(front, ty - (3 if k == 1 else 0), 1, 4, suit)
			_px(front, ty - (4 if k == 1 else 1), 1, 1, lk.skin)
			_px(back, ty - (3 if k == 3 else 0), 1, 4, suit)
			_px(back, ty - (4 if k == 3 else 1), 1, 1, lk.skin)
		"type", "calc":
			var tap := int(t * 8.0 + x) % 2
			_px(front, ty + 2, 1, 2, suit)
			_px(front + facing, ty + 3 - tap, 1, 1, lk.skin)
			_px(back, ty + 1, 1, 3, suit)
		"phone":
			_px(front - facing, ty - 3, 1, 3, suit)
			_px(x + 3 * facing, hip - 10, 1, 2, "ink")
			_px(back, ty + 1, 1, 3, suit)
		"coffee", "folder", "papers":
			_px(front, ty + 1, 1, 3, suit)
			_px(front, ty + 4, 1, 1, lk.skin)
			_px(back, ty + 1 + swing, 1, 3, suit)
			if extra == "coffee":
				_box(front + facing - (1 if facing < 0 else 0), ty + 2, front + facing + (1 if facing > 0 else 0), ty + 4, "white", "ink")
				if int(t * 2.0) % 2 == 0:
					_px(front + facing, ty, 1, 1, "lgrey")
			elif extra == "folder":
				_box(mini(front, front + 3 * facing), ty + 2, maxi(front, front + 3 * facing), ty + 5, "gold", "wood_d")
			else:
				_box(mini(front, front + 3 * facing), ty + 1, maxi(front, front + 3 * facing), ty + 5, "white", "lgrey")
		"camera":
			_px(front, ty - 1, 1, 3, suit)
			_px(back, ty + 1, 1, 3, suit)
		_:
			_px(front, ty + 1 - swing, 1, 3, suit)
			_px(front, ty + 4 - swing, 1, 1, lk.skin)
			_px(back, ty + 1 + swing, 1, 3, suit)
			_px(back, ty + 4 + swing, 1, 1, lk.skin)
	# cabeza
	var hy := ty - 6
	var bob := 1 if (extra == "talk" or extra == "speech") and int(t * 3.0 + x) % 4 == 0 else 0
	hy -= bob
	_box(x - 3, hy, x + 3, hy + 6, lk.skin, "ink")
	var style: int = lk.style
	if style != 2:
		_px(x - 2, hy, 5, 2, lk.hair)
		_px(x - 2 * facing - (0 if facing > 0 else 0), hy + 1, 1, 2, lk.hair)
	if style == 1:
		_px(x - 3 * facing, hy + 1, 1, 6, lk.hair)
		_px(x - 2 * facing, hy + 2, 1, 4, lk.hair)
	elif style == 3:
		_px(x - 2 * facing - (1 if facing > 0 else 0), hy - 2, 2, 2, lk.hair)
	# ojo (parpadea de vez en cuando) y boca
	var blink := fmod(t + x * 0.37, 4.0) < 0.12
	_px(x + 2 * facing - (0 if facing > 0 else 0), hy + 3, 1, 1, lk.skin if blink else "ink")
	if extra == "angry":
		_px(x + facing, hy + 2, 2, 1, "ink")
		_px(x + 2 * facing, hy + 5, 1, 1, "red")
	elif extra in ["talk", "speech", "phone"] and int(t * 6.0 + x) % 2 == 0:
		_px(x + 2 * facing, hy + 5, 1, 1, "burg")
	_clip = 9999

func _draw_actor(a: Dictionary) -> void:
	var extra: String = a.task
	match a.task:
		"president":
			extra = "angry" if data.get("president_pose", "") == "angry" else ("phone" if data.get("event_pending", false) and int(t / 3.0) % 2 == 0 else "type")
		"think":
			extra = "point" if int(t / 4.0 + a.ph) % 2 == 0 else ""
	_person(a.x, a.y, a.look, a.pose, 0, a.face, extra, a.clip)

# ---------------- Cielo, bandera, ventanas ----------------
func _draw_sky(night: bool) -> void:
	if night:
		for i in 12:
			var sx := (i * 53 + 17) % VW
			var sy := (i * 7) % 8 + 1
			if (sx < 118 or sx > 221) and int(t * 2.0 + i) % 5 != 0:
				_px(sx, sy, 1, 1, "white")
		_box(12, 1, 15, 4, "paper")
	else:
		for i in 3:
			var cx := int(fmod(t * (2.0 + i) + i * 120.0, VW + 40.0)) - 20
			if cx > 104 and cx < 222:
				continue
			_px(cx, 2 + i * 2, 10, 2, "white")
			_px(cx + 2, 1 + i * 2, 5, 1, "white")
	# bandera que ondea
	for c in 11:
		var off := 1 if (int(t * 4.0) + c / 3) % 2 == 0 and c > 2 else 0
		_px(301 + c, 1 + off, 1, 2, "burg")
		_px(301 + c, 3 + off, 1, 2, "gold")
		_px(301 + c, 5 + off, 1, 2, "burg")
	# nubes por la ventana de Presidencia (o estrellas de noche)
	if night:
		if int(t * 2.0) % 3 != 0:
			_px(40, 33, 1, 1, "white")
		_px(58, 35, 1, 1, "white")
	else:
		var wx := int(fmod(t * 1.5, 40.0)) + 30
		if wx + 6 <= 64 and wx >= 36:
			_px(wx, 33, 6, 2, "white")
			_px(wx + 1, 32, 3, 1, "white")

# ---------------- Pantallas, pizarras y aparatos ----------------
func _draw_props() -> void:
	var f0 := fy(0)
	var f1 := fy(1)
	var f2 := fy(2)
	# monitores de Prensa: líneas de texto que avanzan
	for k in 3:
		var sx := 194 + k * 34 + 14
		var sy := f0 - 9 - 8
		var ph := int(t * 3.0 + k * 2) % 4
		for row in 3:
			if row <= ph:
				_px(sx, sy + row + (1 if row > 0 else 0), 2 + (row * 3 + k) % 5, 1, "phos" if k != 1 else "sky")
	# reloj de pared en Prensa (la aguja da la vuelta cada minuto)
	_box(276, 27, 284, 35, "white", "ink")
	_px(280, 31, 1, 1, "ink")
	var ang := fmod(t, 60.0) / 60.0 * TAU
	for k in 3:
		_px(280 + int(round(sin(ang) * k)), 31 - int(round(cos(ang) * k)), 1, 1, "red" if k == 2 else "ink")
	_px(280, 28, 1, 1, "ink")
	# impresora que saca hojas
	if _paper > 4.5:
		var out := int((_paper - 4.5) * 4.0)
		_px(319, f0 - 9 - mini(out, 5), 10, mini(out, 5) + 1, "white")
	# luz roja de la cámara
	if int(t * 2.0) % 2 == 0:
		_px(297, f0 - 19, 1, 1, "red")
	# vapor de la cafetera
	for k in 3:
		var sy2 := f1 - 13 - int(fmod(t * 6.0 + k * 3.0, 9.0))
		_px(175 + (k % 2), sy2, 1, 1, "lgrey")
	_px(165, f1 - 15, 5, 1, "orange" if int(t * 2.0) % 2 == 0 else "wood_d")
	# burbujas de la fuente de agua
	if int(t) % 4 == 0:
		_px(320 + int(t * 3.0) % 3, f2 - 15 - int(fmod(t * 8.0, 6.0)), 1, 1, "white")
	# rueda de la caja fuerte
	var a2 := t * 0.8
	_px(324 + int(round(cos(a2) * 2.0)), f1 - 12 + int(round(sin(a2) * 2.0)), 1, 1, "ink")
	# teclas de la calculadora
	if int(t * 8.0) % 3 == 0:
		_px(260 + int(t * 8.0) % 4, f1 - 11, 1, 1, "phos")

func _draw_boards() -> void:
	var f0 := fy(0)
	var f1 := fy(1)
	var f2 := fy(2)
	# ordenador de Presidencia: parpadea si hay cifras nuevas
	var fresh: bool = data.get("pc_new", false)
	var on := fresh and fmod(t, 1.0) < 0.5
	_box(126, 49, 133, 52, "phos" if on else "phos_d")
	if not on:
		_px(127, 50, 4 + int(t * 2.0) % 3, 1, "phos")
		_px(127, 51, 3, 1, "phos")
	# tele de Prensa: color según la confianza de los medios y rótulo que corre
	var mt: float = data.get("trust", {}).get("media", 50.0)
	var tv := "green" if mt >= 60.0 else ("red" if mt < 35.0 else "orange")
	_box(296, 29, 322, 43, tv)
	_box(300, 32, 306, 37, "skin_l", "ink")
	_px(300, 32, 7, 2, "ink")
	_box(298, 38, 308, 41, "navy")
	_px(303, 38, 1, 2, "white")
	_box(311, 31, 320, 36, "white" if int(t) % 2 == 0 else "paper")
	_px(312, 33, 6, 1, "ink")
	_px(296, 41, 27, 3, "ink")
	var tk := int(t * 8.0) % 8
	for i in 6:
		var xx := 296 + ((i * 5 - tk + 40) % 27)
		_px(xx, 42, 3, 1, "gold" if i % 2 == 0 else "white")
	# Tesorería: barras del historial en la pizarra CUENTAS
	var hist: Array = data.get("treasury_hist", [])
	var n := mini(hist.size(), 9)
	var base := TOP + FH + 35
	for i in n:
		var v: float = hist[hist.size() - n + i]
		var bh := clampi(int(absf(v) / 18.0), 1, 12)
		_px(197 + i * 5, base - bh, 3, bh, "red" if v < 0 else "green")
	# monedas sobre la mesa del contable según el tesoro
	var tre: float = data.get("treasury", 0.0)
	var coins := clampi(int(tre / 15.0), 0, 12)
	for i in coins:
		var cx := 278 + (i % 3) * 4
		var cy := f1 - 11 - (i / 3) * 2
		_box(cx, cy, cx + 3, cy + 1, "gold", "wood_d")
	if tre < 0.0 and fmod(t, 1.0) < 0.6:
		_box(240, TOP + FH + 16, 246, TOP + FH + 25, "red", "ink")
		_px(243, TOP + FH + 18, 1, 4, "white")
		_px(243, TOP + FH + 23, 1, 1, "white")
	# Estrategia: el mapa de Valdoria con tres regiones coloreadas por el apoyo
	var sup: Dictionary = data.get("supports", {})
	var regs := ["Norte", "Centro", "Sur"]
	var y0 := TOP + 2 * FH
	var shape := [[[52, 70], [50, 78], [48, 82]], [[44, 86], [42, 88], [44, 86]], [[50, 80], [54, 76], [58, 70]]]
	for i in 3:
		var s: float = sup.get(regs[i], 50.0)
		var col := "lgreen" if s >= 55.0 else ("pgreen" if s >= 50.0 else ("gold" if s >= 45.0 else "rose"))
		for row in 3:
			var span: Array = shape[i][row]
			var ry := y0 + 24 + i * 6 + row * 2
			_px(span[0], ry, span[1] - span[0], 2, col)
	_px(42, y0 + 42, 50, 1, "lgrey")
	if data.get("emergency_pending", false):
		var ri := regs.find(String(data.get("emergency_region", "")))
		if ri >= 0 and fmod(t, 0.8) < 0.5:
			_box(66, y0 + 25 + ri * 6, 69, y0 + 28 + ri * 6, "red", "ink")
	# Parlamento: hemiciclo de 30 escaños en la pizarra; se encienden los tuyos
	var seats: int = data.get("seats", 50)
	var lit := int(round(seats * 30.0 / 100.0))
	var order: Array = []
	for row in 3:
		var cnt := 14 - row * 4
		for k in cnt:
			order.append([row, k, cnt])
	order.sort_custom(func(a, b): return float(a[1]) / a[2] < float(b[1]) / b[2])
	for i in order.size():
		var o: Array = order[i]
		var ang := PI * (float(o[1]) + 0.5) / float(o[2])
		var rr: float = 23.0 - o[0] * 6.0
		var cx2: float = 228.0 - cos(ang) * rr * 1.3
		var cy2: float = y0 + 40.0 - sin(ang) * rr
		_px(int(cx2) - 1, int(cy2) - 1, 3, 2, "gold" if i < lit else "slate")
	_px(228, y0 + 18, 1, 22, "red")
	_box(225, y0 + 39, 231, y0 + 41, "wood_d")
	# teléfono de Presidencia: suena si hay un asunto pendiente
	if data.get("event_pending", false) or data.get("emergency_pending", false):
		var ring := int(t * 6.0) % 2
		_box(140 + ring, f0 - 15, 145 + ring, f0 - 12, "ink")
		if int(t * 3.0) % 2 == 0:
			_px(139, f0 - 18, 1, 2, "gold")
			_px(147, f0 - 18, 1, 2, "gold")
			_px(143, f0 - 20, 1, 2, "gold")

func _draw_elevator() -> void:
	var ey: float = float(TOP) + elev.pos * FH + 54.0
	var top := int(round(ey)) - 21
	# cable y polea
	_px(14, TOP, 1, maxi(0, top - TOP), "lgrey")
	_box(7, top, 22, int(round(ey)) + 1, "slate", "ink")
	_px(8, top + 1, 14, 2, "gold")
	_box(8, top + 3, 21, int(round(ey)), "navy")
	var k := 0
	for w in elev.riders:
		_person(11 + k * 7, int(round(ey)), w.look, "stand", 0, 1 if k == 0 else -1, "")
		k += 1
	# luz de planta encendida junto a la puerta
	for i in 3:
		var here := absf(elev.pos - i) < 0.05
		_px(27, fy(i) - 20, 2, 1, "phos" if here else "gold")

func _draw_street() -> void:
	var stab: float = data.get("stability", 60.0)
	var night: bool = data.get("night", false)
	for c in cars:
		var x := int(round(c.x))
		var y := 210 if c.dir > 0 else 214
		_box(x - 9, y, x + 9, y + 4, c.col, "ink")
		_box(x - 5 + (1 if c.dir > 0 else -1), y - 3, x + 4 + (1 if c.dir > 0 else -1), y, c.col, "ink")
		_px(x - 3 + (1 if c.dir > 0 else -1), y - 2, 6, 2, "sky")
		_box(x - 7, y + 4, x - 4, y + 5, "ink")
		_box(x + 4, y + 4, x + 7, y + 5, "ink")
		_px(x + 9 * int(c.dir), y + 1, 1, 1, "gold" if night else "white")
	for p in street:
		_person(int(round(p.x)), 204, p.look, "walk", _frame(p.x, true), int(p.dir), p.item)
	# manifestación o simpatizantes según la estabilidad
	if stab < 45.0:
		for i in 6:
			var x2 := 110 + i * 18
			var hop := int(t * 4.0 + i) % 2
			_person(x2, 204 - hop, _look(30 + i), "stand", 0, 1 if i % 2 == 0 else -1, "")
			var sy := 184 - hop
			_px(x2 + 4, sy + 6, 1, 10, "wood_d")
			_box(x2 + 1, sy, x2 + 9, sy + 6, "white", "ink")
			_px(x2 + 3, sy + 2, 5, 2, "red")
	elif stab >= 70.0:
		for i in 4:
			var x3 := 130 + i * 20
			_person(x3, 204, _look(50 + i), "stand", 0, 1, "")
			var wave := int(t * 3.0 + i) % 2
			_px(x3 + 4, 186 - wave, 1, 8, "wood_d")
			_px(x3 + 5, 186 - wave, 5, 3, "gold")

func _draw_alerts() -> void:
	# alarma de emergencia en Presidencia
	if data.get("emergency_pending", false):
		var on := fmod(t, 0.6) < 0.3
		_box(138, 15, 143, 18, "red" if on else "burg", "ink")
		if on:
			_px(136, 19, 10, 1, "red")
			_px(134, 21, 14, 1, "red")

func _draw_bubbles() -> void:
	# asunto pendiente: bocadillo fijo encima del presidente
	var em: bool = data.get("emergency_pending", false)
	var ev: bool = data.get("event_pending", false)
	if em or ev:
		var bx := 156
		var by := 24 - (1 if fmod(t, 1.0) < 0.5 else 0)
		_box(bx, by, bx + 8, by + 8, "red" if em else "white", "ink")
		_px(bx + 1, by + 9, 2, 1, "ink")
		_glyph("!", bx + 3, by + 2, "white" if em else "red")
	for b in bubbles:
		var who: Dictionary = b.who
		var x: int
		var y: int
		if who.has("floor"):
			if who.state == "ride":
				continue
			x = int(round(who.x))
			y = fy(who.floor) - 27
		else:
			x = int(who.x)
			y = int(who.y) - (27 if who.pose == "stand" else 26)
		var pop := 1 if b.life > 1.6 else 0
		_box(x - 1, y + pop, x + 7, y + 8, "white", "ink")
		_px(x, y + 9, 2, 1, "ink")
		_glyph(b.g, x + 2, y + 2 + pop, BUBBLE_COL.get(b.g, "ink"))

func _glyph(g: String, x: int, y: int, col: String) -> void:
	var rows: Array = GLYPH.get(g, GLYPH["?"])
	for r in rows.size():
		var row: String = rows[r]
		for c in row.length():
			if row[c] == "1":
				_px(x + c, y + r, 1, 1, col)
