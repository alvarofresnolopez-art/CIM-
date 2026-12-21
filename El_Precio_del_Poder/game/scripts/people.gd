extends RefCounted
## Personajes dibujados en estilo ilustrado plano (vista lateral de cuerpo entero).
## Todo es vectorial: se dibujan con primitivas desde cualquier _draw().

const SKINS := [Color("#F0C8A0"), Color("#C88A60"), Color("#C88A60"), Color("#8A5A3A"), Color("#E8E0C8")]
const HAIRS := [Color("#141018"), Color("#4A2C22"), Color("#A8703F"), Color("#F0C8A0"), Color("#A7A9B8"), Color("#C8323A")]

## Apariencia de los líderes de cada facción y del candidato.
const LEADERS := {
	"president": {"skin": 0, "hair": 4, "style": 0, "top": "#F7F3E8", "jacket": "#3B3F5C", "bottom": "#3B3F5C", "tie": "#8A5A3A"},
	"media": {"skin": 4, "hair": 1, "style": 0, "top": "#F7F3E8", "jacket": "#7A4A30", "bottom": "#4A2C22", "tie": "#A8703F", "glasses": true},
	"unions": {"skin": 2, "hair": 0, "style": 0, "top": "#C8323A", "jacket": "", "bottom": "#3B3F5C", "beard": true},
	"business": {"skin": 0, "hair": 3, "style": 2, "top": "#F7F3E8", "jacket": "#23213A", "bottom": "#23213A", "skirt": true},
	"parties": {"skin": 1, "hair": 5, "style": 1, "top": "#E8E0C8", "jacket": "#6E1F2E", "bottom": "#23213A", "skirt": true},
	"criminal": {"skin": 3, "hair": 0, "style": 4, "top": "#141018", "jacket": "#141018", "bottom": "#141018", "glasses": true},
}

static func look_from_seed(n: int) -> Dictionary:
	var tops := ["#F7F3E8", "#E8E0C8", "#F7F3E8", "#E8E0C8", "#E8E0C8"]
	var vests := ["", "#3B3F5C", "#7A4A30", "", "#1F3D33", "#3B3F5C"]
	var bottoms := ["#3B3F5C", "#4A2C22", "#3B3F5C", "#4A2C22"]
	return {
		"skin": n % SKINS.size(),
		"hair": (n * 7 + 3) % HAIRS.size(),
		"style": (n * 3 + 1) % 4,
		"top": tops[(n * 5) % tops.size()],
		"jacket": vests[(n * 11 + 2) % vests.size()],
		"vest": true,
		"bottom": bottoms[(n * 13 + 1) % bottoms.size()],
		"skirt": n % 3 == 1,
		"tie": "#6E1F2E" if n % 4 == 0 else "",
	}

static func _c(v) -> Color:
	return v if v is Color else Color(String(v))

## pos = punto entre los pies. s = escala (1 ≈ 64 px de alto).
## pose: "stand", "walk", "sit", "type", "talk", "cheer", "angry",
## y gestos: "cross", "shrug", "point", "facepalm", "surprise", "fist".
static func draw_person(ci: CanvasItem, pos: Vector2, s: float, look: Dictionary, pose: String = "stand", t: float = 0.0, facing: float = 1.0) -> void:
	var skin: Color = SKINS[int(look.get("skin", 0)) % SKINS.size()]
	var hair: Color = HAIRS[int(look.get("hair", 0)) % HAIRS.size()]
	var top := _c(look.get("top", "#F7F3E8"))
	var jacket_s: String = String(look.get("jacket", ""))
	var bottom := _c(look.get("bottom", "#3B3F5C"))
	var shoe := Color("#141018")
	var outline := Color(0.09, 0.11, 0.14, 0.35)
	var f := facing
	var P := func(x: float, y: float) -> Vector2: return pos + Vector2(x * f, y) * s

	var sitting := pose == "sit" or pose == "type"
	var hip_y := -24.0 if not sitting else -20.0
	var bob := 0.0
	if pose == "walk":
		bob = abs(sin(t * 8.0)) * 1.2
	elif pose == "cheer":
		bob = abs(sin(t * 6.0)) * 3.0
	var by := -bob

	# --- Piernas ---
	if sitting:
		# muslos hacia delante y pantorrillas hacia abajo
		ci.draw_line(P.call(-1, hip_y + by), P.call(9, hip_y + by), bottom, 5.5 * s)
		ci.draw_line(P.call(9, hip_y + by), P.call(9, -2), bottom, 5.0 * s)
		ci.draw_rect(Rect2(P.call(8 if f > 0 else 13, -2.5), Vector2(5, 2.5) * s), shoe)
	else:
		var sw := 0.0
		if pose == "walk":
			sw = sin(t * 8.0) * 6.0
		var skirt: bool = look.get("skirt", false)
		for side in [-1.0, 1.0]:
			var fx: float = side * 2.0 + sw * side
			var col := bottom if not skirt else skin.darkened(0.08)
			ci.draw_line(P.call(side * 2.2, hip_y + by), P.call(fx, -2), col, 4.2 * s)
			ci.draw_rect(Rect2(P.call(fx - 2.5 if f > 0 else fx + 4.5, -2.6), Vector2(6, 2.6) * s), shoe)
		if skirt:
			ci.draw_colored_polygon(PackedVector2Array([P.call(-5, hip_y - 4 + by), P.call(5, hip_y - 4 + by), P.call(7, hip_y + 9 + by), P.call(-7, hip_y + 9 + by)]), bottom)

	# --- Torso ---
	var sh_y := -45.0 + by
	var torso := PackedVector2Array([P.call(-6, sh_y), P.call(6, sh_y), P.call(5, hip_y + by), P.call(-5, hip_y + by)])
	ci.draw_colored_polygon(torso, top)
	if jacket_s != "":
		var jc := Color(jacket_s)
		if look.get("vest", false):
			ci.draw_colored_polygon(PackedVector2Array([P.call(-6, sh_y + 2), P.call(-1, sh_y + 2), P.call(0, hip_y + by), P.call(-5, hip_y + by)]), jc)
			ci.draw_colored_polygon(PackedVector2Array([P.call(1, sh_y + 2), P.call(6, sh_y + 2), P.call(5, hip_y + by), P.call(0, hip_y + by)]), jc)
		else:
			ci.draw_colored_polygon(PackedVector2Array([P.call(-6.5, sh_y), P.call(-1, sh_y), P.call(0, hip_y + 1 + by), P.call(-5.5, hip_y + 1 + by)]), jc)
			ci.draw_colored_polygon(PackedVector2Array([P.call(1, sh_y), P.call(6.5, sh_y), P.call(5.5, hip_y + 1 + by), P.call(0, hip_y + 1 + by)]), jc)
	var tie_s: String = String(look.get("tie", ""))
	if tie_s != "":
		ci.draw_colored_polygon(PackedVector2Array([P.call(-1, sh_y + 1), P.call(1, sh_y + 1), P.call(1.5, sh_y + 11), P.call(0, sh_y + 13), P.call(-1.5, sh_y + 11)]), Color(tie_s))
	ci.draw_polyline(PackedVector2Array([torso[0], torso[1], torso[2], torso[3], torso[0]]), outline, 1.0)

	# --- Brazos ---
	var arm_col := Color(jacket_s) if (jacket_s != "" and not look.get("vest", false)) else top
	var sh: Vector2 = P.call(4.5, sh_y + 2)
	var sh2: Vector2 = P.call(-4.5, sh_y + 2)
	var late_hands: Array = []
	match pose:
		"cross":
			ci.draw_polyline(PackedVector2Array([sh, P.call(7, sh_y + 10), P.call(-3, sh_y + 9)]), arm_col, 3.4 * s)
			ci.draw_polyline(PackedVector2Array([sh2, P.call(-7, sh_y + 11), P.call(4, sh_y + 12)]), arm_col.darkened(0.08), 3.4 * s)
			ci.draw_circle(P.call(4, sh_y + 12), 1.8 * s, skin)
		"shrug":
			var up := sin(t * 2.5) * 1.0
			ci.draw_polyline(PackedVector2Array([sh, P.call(9, sh_y + 10), P.call(13, sh_y + 1 + up)]), arm_col, 3.4 * s)
			ci.draw_circle(P.call(13.5, sh_y + up), 1.9 * s, skin)
			ci.draw_polyline(PackedVector2Array([sh2, P.call(-9, sh_y + 10), P.call(-13, sh_y + 1 + up)]), arm_col, 3.4 * s)
			ci.draw_circle(P.call(-13.5, sh_y + up), 1.9 * s, skin)
		"point":
			var jab := sin(t * 6.0) * 1.5
			ci.draw_line(sh, P.call(15 + jab, sh_y + 1), arm_col, 3.4 * s)
			ci.draw_circle(P.call(15.5 + jab, sh_y + 1), 1.9 * s, skin)
			ci.draw_line(P.call(16 + jab, sh_y + 1), P.call(19.5 + jab, sh_y + 0.5), skin, 1.1 * s)
			ci.draw_line(sh2, P.call(-5, sh_y + 18), arm_col, 3.4 * s)
		"facepalm":
			ci.draw_polyline(PackedVector2Array([sh, P.call(9, sh_y + 7), P.call(4.5, sh_y - 6)]), arm_col, 3.4 * s)
			late_hands.append([P.call(4.2, sh_y - 7.5), 2.6])
			ci.draw_line(sh2, P.call(-4, sh_y + 18), arm_col, 3.4 * s)
		"surprise":
			ci.draw_polyline(PackedVector2Array([sh, P.call(9, sh_y + 4), P.call(7, sh_y - 5)]), arm_col, 3.4 * s)
			ci.draw_polyline(PackedVector2Array([sh2, P.call(-8, sh_y + 4), P.call(-6, sh_y - 5)]), arm_col, 3.4 * s)
			late_hands.append([P.call(7, sh_y - 6), 1.9])
			late_hands.append([P.call(-6, sh_y - 6), 1.9])
		"fist":
			var sk := sin(t * 10.0) * 2.0
			ci.draw_polyline(PackedVector2Array([sh, P.call(9, sh_y - 6), P.call(7, sh_y - 17 + sk)]), arm_col, 3.4 * s)
			ci.draw_circle(P.call(7, sh_y - 18 + sk), 2.5 * s, skin)
			ci.draw_arc(P.call(7, sh_y - 18 + sk), 2.5 * s, 0, TAU, 10, outline, 0.8)
			ci.draw_polyline(PackedVector2Array([sh2, P.call(-7, sh_y + 10), P.call(-3, sh_y + 14)]), arm_col, 3.4 * s)
			ci.draw_circle(P.call(-3, sh_y + 14), 2.1 * s, skin)
		"type":
			var k := sin(t * 14.0) * 1.2
			ci.draw_line(sh, P.call(11, sh_y + 11 + k), arm_col, 3.4 * s)
			ci.draw_circle(P.call(11.5, sh_y + 11 + k), 1.8 * s, skin)
		"talk":
			var k2 := sin(t * 3.0) * 3.0
			ci.draw_line(sh, P.call(10, sh_y + 4 + k2), arm_col, 3.4 * s)
			ci.draw_circle(P.call(11, sh_y + 3 + k2), 1.8 * s, skin)
			ci.draw_line(sh2, P.call(-5, sh_y + 18), arm_col, 3.4 * s)
		"cheer":
			ci.draw_line(sh, P.call(8, sh_y - 12), arm_col, 3.4 * s)
			ci.draw_circle(P.call(8.5, sh_y - 13), 1.9 * s, skin)
			ci.draw_line(sh2, P.call(-8, sh_y - 12), arm_col, 3.4 * s)
			ci.draw_circle(P.call(-8.5, sh_y - 13), 1.9 * s, skin)
		"angry":
			ci.draw_line(sh, P.call(10, sh_y - 6 + sin(t * 9.0) * 3.0), arm_col, 3.4 * s)
			ci.draw_circle(P.call(10.5, sh_y - 7 + sin(t * 9.0) * 3.0), 2.1 * s, skin)
			ci.draw_line(sh2, P.call(-4, sh_y + 18), arm_col, 3.4 * s)
		"sit":
			ci.draw_line(sh, P.call(9, sh_y + 13), arm_col, 3.4 * s)
			ci.draw_circle(P.call(9.5, sh_y + 13), 1.8 * s, skin)
		_:
			var swing := 0.0
			if pose == "walk":
				swing = sin(t * 8.0) * 5.0
			ci.draw_line(sh, P.call(4 + swing, sh_y + 19), arm_col, 3.4 * s)
			ci.draw_circle(P.call(4 + swing, sh_y + 20), 1.8 * s, skin)

	# --- Cabeza ---
	var hc: Vector2 = P.call(0.5, sh_y - 7)
	ci.draw_line(P.call(0, sh_y), P.call(0, sh_y - 3), skin, 3.0 * s)
	var style: int = int(look.get("style", 0))
	if style == 1:
		# melena larga por detrás
		ci.draw_colored_polygon(PackedVector2Array([P.call(-6, sh_y - 9), P.call(4, sh_y - 9), P.call(3, sh_y + 4), P.call(-7, sh_y + 4)]), hair)
	ci.draw_circle(hc, 5.6 * s, skin)
	ci.draw_circle(P.call(4.6, sh_y - 7), 1.2 * s, skin)  # nariz
	match style:
		0:
			ci.draw_colored_polygon(PackedVector2Array([P.call(-5.8, sh_y - 7), P.call(-5, sh_y - 12), P.call(0, sh_y - 13.6), P.call(5, sh_y - 12), P.call(6, sh_y - 9), P.call(-1, sh_y - 10)]), hair)
		1:
			ci.draw_colored_polygon(PackedVector2Array([P.call(-6.2, sh_y - 4), P.call(-5.5, sh_y - 12), P.call(0, sh_y - 13.8), P.call(5.5, sh_y - 12), P.call(6, sh_y - 8), P.call(1, sh_y - 11), P.call(-3, sh_y - 9)]), hair)
		2:
			ci.draw_colored_polygon(PackedVector2Array([P.call(-6, sh_y - 7), P.call(-5, sh_y - 12), P.call(0, sh_y - 13.6), P.call(5, sh_y - 12), P.call(5.8, sh_y - 9), P.call(-1, sh_y - 10.5)]), hair)
			ci.draw_circle(P.call(-6, sh_y - 11), 3.0 * s, hair)
		3:
			ci.draw_arc(hc + Vector2(-0.5 * f, -0.5) * s, 5.6 * s, PI * (1.05 if f > 0 else -0.05), PI * (1.55 if f > 0 else 0.45), 10, hair, 2.5 * s)
		4:
			# sombrero
			ci.draw_colored_polygon(PackedVector2Array([P.call(-8, sh_y - 13.5), P.call(9, sh_y - 13.5), P.call(9, sh_y - 11.5), P.call(-8, sh_y - 11.5)]), hair.darkened(0.3))
			ci.draw_colored_polygon(PackedVector2Array([P.call(-5, sh_y - 13), P.call(5, sh_y - 13), P.call(4, sh_y - 19), P.call(-4, sh_y - 19)]), hair.darkened(0.3))
	if look.get("beard", false):
		ci.draw_colored_polygon(PackedVector2Array([P.call(-2, sh_y - 5), P.call(5.5, sh_y - 6), P.call(4.5, sh_y - 1.5), P.call(0, sh_y - 1)]), hair)
	var blink := fmod(t + float(int(look.get("skin", 0)) * 1.3 + int(look.get("hair", 0)) * 0.7), 3.7) < 0.12
	if blink:
		ci.draw_line(P.call(2.1, sh_y - 8.5), P.call(3.9, sh_y - 8.5), Color("#141018"), 0.7 * s)
	else:
		ci.draw_circle(P.call(3.0, sh_y - 8.5), 0.8 * s, Color("#141018"))
	if look.get("glasses", false):
		ci.draw_arc(P.call(3.0, sh_y - 8.5), 2.0 * s, 0, TAU, 10, Color("#141018"), 0.8 * s)
	var emo: String = String(look.get("emo", ""))
	var ink := Color("#141018")
	var lip := Color("#6E1F2E")
	if emo != "":
		var talking: bool = look.get("speaking", false) and fmod(t * 7.0, 1.0) < 0.5
		match emo:
			"alegre", "satisfecho":
				ci.draw_arc(P.call(3.0, sh_y - 5.5), 1.7 * s, 0.2, PI - 0.2, 6, lip, 1.0 * s)
				if emo == "alegre":
					ci.draw_circle(P.call(1.0, sh_y - 6.0), 1.1 * s, Color(0.95, 0.45, 0.4, 0.45))
			"enfadado", "irritado":
				ci.draw_line(P.call(1.2, sh_y - 11.5), P.call(4.8, sh_y - 9.8), ink, 1.1 * s)
				ci.draw_arc(P.call(3.0, sh_y - 3.6), 1.5 * s, PI + 0.3, TAU - 0.3, 6, lip, 1.0 * s)
				if emo == "enfadado":
					ci.draw_circle(P.call(1.0, sh_y - 6.0), 1.6 * s, Color(0.9, 0.2, 0.15, 0.35))
			"sorprendido":
				ci.draw_line(P.call(1.5, sh_y - 11.8), P.call(4.5, sh_y - 12.2), ink, 0.8 * s)
				ci.draw_circle(P.call(3.2, sh_y - 4.6), 1.1 * s, lip)
			"triste":
				ci.draw_line(P.call(1.5, sh_y - 10.2), P.call(4.5, sh_y - 11.2), ink, 0.8 * s)
				ci.draw_arc(P.call(3.0, sh_y - 3.8), 1.4 * s, PI + 0.4, TAU - 0.4, 6, lip, 0.9 * s)
			"desconfiado":
				ci.draw_line(P.call(1.5, sh_y - 10.6), P.call(4.5, sh_y - 10.6), ink, 1.0 * s)
				ci.draw_line(P.call(2.0, sh_y - 5.0), P.call(4.4, sh_y - 5.4), lip, 0.9 * s)
			_:
				ci.draw_line(P.call(2.0, sh_y - 5.0), P.call(4.4, sh_y - 5.0), lip, 0.9 * s)
		if talking:
			ci.draw_circle(P.call(3.2, sh_y - 4.8), 1.0 * s, lip)
	elif pose == "angry":
		ci.draw_line(P.call(1.5, sh_y - 11), P.call(4.5, sh_y - 10), Color("#141018"), 0.9 * s)
	elif pose == "cheer" or pose == "talk":
		ci.draw_arc(P.call(3.0, sh_y - 5.5), 1.5 * s, 0.2, PI - 0.2, 6, Color("#6E1F2E"), 0.9 * s)
	for hnd in late_hands:
		ci.draw_circle(hnd[0], float(hnd[1]) * s, skin)
		ci.draw_arc(hnd[0], float(hnd[1]) * s, 0, TAU, 10, outline, 0.8)

## Bocadillo con icono sobre un personaje.
static func draw_bubble(ci: CanvasItem, tip: Vector2, s: float, icon: String, fill: Color = Color("#F7F3E8"), t: float = 0.0) -> void:
	var c := tip + Vector2(0, -14 - sin(t * 3.0) * 1.5) * s
	var r := Rect2(c - Vector2(11, 11) * s, Vector2(22, 20) * s)
	ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-4, 8) * s, c + Vector2(4, 8) * s, c + Vector2(0, 14) * s]), Color("#23213A"))
	ci.draw_rect(r.grow(1.6 * s), Color("#23213A"))
	ci.draw_rect(r, fill)
	var ink := Color("#23213A")
	match icon:
		"doc":
			ci.draw_rect(Rect2(c + Vector2(-5, -8) * s, Vector2(10, 13) * s), Color.WHITE)
			ci.draw_rect(Rect2(c + Vector2(-5, -8) * s, Vector2(10, 13) * s), ink, false, 1.0)
			for i in 4:
				ci.draw_line(c + Vector2(-3, -5 + i * 3) * s, c + Vector2(3, -5 + i * 3) * s, ink, 1.0)
		"alert":
			ci.draw_rect(Rect2(c + Vector2(-1.5, -8) * s, Vector2(3, 9) * s), Color("#C8323A"))
			ci.draw_circle(c + Vector2(0, 4.5) * s, 1.8 * s, Color("#C8323A"))
		"coin":
			ci.draw_circle(c + Vector2(0, -1) * s, 6.5 * s, Color("#E8B84A"))
			ci.draw_arc(c + Vector2(0, -1) * s, 6.5 * s, 0, TAU, 14, Color("#A8703F"), 1.2)
			ci.draw_line(c + Vector2(-2, -4) * s, c + Vector2(-2, 2) * s, Color("#A8703F"), 1.4)
			ci.draw_line(c + Vector2(-4, -2) * s, c + Vector2(1, -2) * s, Color("#A8703F"), 1.0)
		"chart":
			for i in 3:
				var hgt: float = [5.0, 9.0, 12.0][i]
				ci.draw_rect(Rect2(c + Vector2(-6 + i * 4.5, 5 - hgt) * s, Vector2(3.2, hgt) * s), [Color("#346868"), Color("#A8703F"), Color("#3B3F5C")][i])
		"mic":
			ci.draw_rect(Rect2(c + Vector2(-2.5, -8) * s, Vector2(5, 8) * s), ink)
			ci.draw_arc(c + Vector2(0, -2) * s, 4.5 * s, 0, PI, 8, ink, 1.2)
			ci.draw_line(c + Vector2(0, 2.5) * s, c + Vector2(0, 5) * s, ink, 1.2)
		"heart":
			ci.draw_circle(c + Vector2(-2.6, -3) * s, 3.2 * s, Color("#C8323A"))
			ci.draw_circle(c + Vector2(2.6, -3) * s, 3.2 * s, Color("#C8323A"))
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-5.6, -2) * s, c + Vector2(5.6, -2) * s, c + Vector2(0, 5) * s]), Color("#C8323A"))
		"angry":
			ci.draw_line(c + Vector2(-5, -6) * s, c + Vector2(-1, -2) * s, Color("#C8323A"), 2.0)
			ci.draw_line(c + Vector2(5, -6) * s, c + Vector2(1, -2) * s, Color("#C8323A"), 2.0)
			ci.draw_line(c + Vector2(-5, 2) * s, c + Vector2(-1, -2) * s, Color("#C8323A"), 2.0)
			ci.draw_line(c + Vector2(5, 2) * s, c + Vector2(1, -2) * s, Color("#C8323A"), 2.0)
		"phone":
			ci.draw_rect(Rect2(c + Vector2(-6, -3) * s, Vector2(12, 7) * s), ink)
			ci.draw_arc(c + Vector2(0, -3) * s, 5 * s, PI, TAU, 8, ink, 2.0)
		"dots":
			for k in 3:
				ci.draw_circle(c + Vector2(-5 + k * 5, -1) * s, (1.6 + (0.8 if int(t * 3.0) % 3 == k else 0.0)) * s, ink)
		"question":
			ci.draw_arc(c + Vector2(0, -4) * s, 3.5 * s, PI, TAU + 0.6, 8, ink, 1.6)
			ci.draw_line(c + Vector2(1.5, -1) * s, c + Vector2(0, 2) * s, ink, 1.6)
			ci.draw_circle(c + Vector2(0, 5) * s, 1.2 * s, ink)
		"excl":
			ci.draw_rect(Rect2(c + Vector2(-1.5, -8) * s, Vector2(3, 9) * s), ink)
			ci.draw_circle(c + Vector2(0, 4.5) * s, 1.8 * s, ink)
		"zz":
			ci.draw_polyline(PackedVector2Array([c + Vector2(-5, -6) * s, c + Vector2(1, -6) * s, c + Vector2(-5, 1) * s, c + Vector2(1, 1) * s]), ink, 1.4)
