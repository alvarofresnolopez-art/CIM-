extends Control
## Interfaz de El Precio del Poder (v0.4, Godot 4.8).
## Estilo ilustrado de cómic: retratos con expresiones, escenas animadas,
## portada de periódico entre semanas y efectos de feedback.

const GameStateScript = preload("res://scripts/game_state.gd")
const AIAdapterScript = preload("res://scripts/ai_adapter.gd")
const MapViewScript = preload("res://scripts/map_view.gd")
const HemiViewScript = preload("res://scripts/hemi_view.gd")
const BuildingViewScript = preload("res://scripts/building_view.gd")
const IconViewScript = preload("res://scripts/icon_view.gd")
const LocationViewScript = preload("res://scripts/location_view.gd")
const Enc = preload("res://scripts/encounters.gd")
const People = preload("res://scripts/people.gd")
const CrtFx = preload("res://scripts/crt_fx.gd")
const FeedStrip = preload("res://scripts/feed_strip.gd")
const DeskViewScript = preload("res://scripts/desk_view.gd")
const AudioScript = preload("res://scripts/audio.gd")
const DetectiveViewScript = preload("res://scripts/detective_view.gd")
const PartyBust = preload("res://scripts/party_bust.gd")
const PixelFrame = preload("res://scripts/pixel_frame.gd")
const GridWipe = preload("res://scripts/grid_wipe.gd")

## Colores de la pantalla del ordenador
const SCR := Color("#1E4A36")
const PH := Color("#DEFFE4")
const PH_DIM := Color("#9BE6B2")
const UP := Color("#5CFF8A")
const DOWN := Color("#FF9A8E")
const AMBER := Color("#FFD36E")
## Tinta del papel del parte
const P_INK := Color("#141018")
const P_GOOD := Color("#3F7A52")
const P_BAD := Color("#C8323A")
const APPS := [["ficha", "MI FICHA"], ["resumen", "RESUMEN"], ["correo", "CORREO"], ["indicadores", "INDICADORES"], ["facciones", "FACCIONES"], ["alianzas", "ALIANZAS"], ["sondeo", "SONDEO"], ["semana", "ESTA SEMANA"], ["parte", "PARTE SEMANAL"], ["avisos", "AVISOS"]]
const MAIL_TAG := {"encuesta": ["ENCUESTA", Color("#9FD8F5")], "filtracion": ["FILTRACIÓN", Color("#FF9A8E")], "asesor": ["ASESOR", Color("#DEFFE4")], "informe": ["INFORME", Color("#FFD36E")]}

## v2.3: barra de estadísticas de arriba (clave, rótulo, explicación al pasar el ratón)
const STAT_SPECS := [
	["pop", "POPULARIDAD", "Apoyo medio de los votantes en las tres regiones. Por debajo de un tercio, peligro de moción."],
	["tre", "TESORO", "Dinero del gobierno en millones. En números rojos mucho tiempo, quiebra."],
	["pc", "CAPITAL POLÍTICO", "Favores que gastas en leyes, decretos y pactos (máximo 10)."],
	["st", "ESTABILIDAD", "Calma social. Por debajo de 45 hay protestas delante de la sede."],
	["seats", "ESCAÑOS HOY", "Escaños que sacarías si hubiera elecciones hoy. Mayoría: 51 de 100."],
]
const INK := Color("#23213A")
const PAPER := Color("#F7F3E8")
const CARD := Color("#F7F3E8")
const MUTED := Color("#6B6F86")
const BLUE := Color("#3B3F5C")
const TEAL := Color("#346868")
const GOLD := Color("#A8703F")
const RED := Color("#8A5A3A")
const SAND := Color("#F7F3E8")

const EVENT_SCENE := {"audio_leaked": "newspaper", "labor_conflict": "protest", "investment_offer": "factory", "coalition_crisis": "parliament", "public_integrity": "justice", "housing_crisis": "housing", "mine_closure": "mine", "port_smuggling": "port", "budget_vote": "parliament", "tv_debate": "tv"}

var state
var ai_adapter
var page := "office"
var last_page := ""
var selected_faction := "media"
var selected_region := "Centro"
var chat: Dictionary = {}

var font_head: Font
var font_body: Font
var world: Control
var overlay: CanvasLayer
var stats_cards: Array = []
var stat_values: Array = []
var stat_subs: Array = []
var stat_fills: Array = []
var week_chip: Label
var action_chip: Label
var seed_label: Label
var nav_buttons: Dictionary = {}
var content: VBoxContainer
var content_scroll: ScrollContainer
var sidebar: VBoxContainer
var toast_panel: PanelContainer
var toast_label: Label
var prev_snap: Dictionary = {}
var tex_cache: Dictionary = {}
var dot_tex: Texture2D
var building: Control
var building_px: Control
var desk_px: Control
var next_btn: Button
var modal_root: Control
var week_tre: Dictionary = {}
var enc: Dictionary = {}
var enc_root: Control
var loc_view
var enc_input: LineEdit
var enc_send: Button
var enc_name: Label
var enc_emo: Label
var enc_note: Label
var enc_portrait: Control
var enc_result: Label
var enc_deal: Label
var font_mono: Font
var font_body_b: Font
var font_mono_b: Font
var pc_button: Button
var pc_badge: Label
var comp_app := "resumen"
var desk_tab := "firmas"
# v1.7: bandeja de firmas
var tray_doc := ""
var tray_flash := ""
var pc_seen: Dictionary = {}
var mail_open := ""
var audio
var desk
var phone_seen_week := 0
var mute_btn: Button
var last_mail_count := 0
var phone_root: Control
var enc_hilos: HBoxContainer
# v2.5: IA de los personajes con Ollama
var ai_dlg_root: Control
var ai_dlg_body: VBoxContainer
var ai_title_status: Label
var enc_ai_btn: Button
var ai_warned := false
var ai_test_req := -1
var ai_test_label: Label
var ai_url_edit: LineEdit
var ai_pull_label: Label
var ai_pull_text := ""
var ai_slow_warned := false

## v1.7: con la ventana en segundo plano el juego casi se detiene (no gasta procesador)
func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		Engine.max_fps = 5
	elif what == NOTIFICATION_APPLICATION_FOCUS_IN:
		Engine.max_fps = 30 if OS.has_feature("web") else 60

func _ready() -> void:
	if OS.has_feature("web"):
		Engine.max_fps = 30
	_make_fonts()
	_make_dot_texture()
	state = GameStateScript.new()
	audio = AudioScript.new()
	add_child(audio)
	ai_adapter = AIAdapterScript.new()
	add_child(ai_adapter)
	ai_adapter.reply_ready.connect(_on_ai_reply)
	ai_adapter.partial.connect(_on_ai_partial)
	ai_adapter.status_changed.connect(_on_ai_status)
	ai_adapter.pull_progress.connect(_on_ai_pull)
	_build_shell()
	_refresh_all()
	if OS.get_environment("PRECIO_NO_TITLE") == "":
		_show_title()

# =============== Recursos ===============
func _make_fonts() -> void:
	# v1.9: la letra de los bocetos (5x7 px, «Valdoria 5x7») para titulares, botones y rótulos,
	# siempre a 16, 24, 32… px para que cada píxel de la letra sea un cuadrado entero.
	# Atkinson Hyperlegible (v2.1) para el texto pequeño y VT323 para la pantalla del ordenador.
	var fb: FontFile = _pixel_font("res://fonts/DejaVuSansMono.ttf", true)
	# v2.1: el texto usa Atkinson Hyperlegible (letra diseñada para leerse sin esfuerzo),
	# siempre a 17 px como mínimo para no forzar la vista
	var body: FontFile = _pixel_font("res://fonts/AtkinsonHyperlegible-Regular.ttf", true, [fb])
	body.hinting = TextServer.HINTING_LIGHT
	font_body = body
	font_head = _pixel_font("res://fonts/Valdoria5x7.ttf", false, [body, fb], 8)
	font_head.set_meta("grid8", true)
	font_body_b = font_head
	font_mono = _pixel_font("res://fonts/VT323-Regular.ttf", true, [fb])
	font_mono_b = font_mono
	var th := Theme.new()
	th.default_font = font_head
	th.default_font_size = 16
	theme = th
	get_tree().root.theme = th
	# las ventanas sobre la capa superior (móvil, periódico, título) también usan la letra de píxeles
	ThemeDB.fallback_font = font_head
	ThemeDB.fallback_font_size = 16
	get_tree().node_added.connect(_on_node_added)

## Tamaño de la letra de los bocetos: múltiplos de 8 (16 como mínimo)
static func snap8(fsize: int) -> int:
	return 16 if fsize < 20 else (24 if fsize < 28 else int(round(fsize / 8.0)) * 8)

func _on_node_added(n: Node) -> void:
	if n is Button or n is LineEdit or n is Label:
		_snap_font.call_deferred(n)

func _snap_font(n: Control) -> void:
	if not is_instance_valid(n):
		return
	if n.get_theme_font("font") != font_head:
		return
	var fs := n.get_theme_font_size("font_size")
	var s2 := snap8(fs)
	if s2 != fs:
		n.add_theme_font_size_override("font_size", s2)

func _pixel_font(path: String, smooth: bool, fallbacks: Array = [], grid: int = 0) -> FontFile:
	var f: FontFile = load(path)
	if grid > 0:
		# cada píxel de la letra = un número entero de píxeles de pantalla
		f.fixed_size = grid
		f.fixed_size_scale_mode = TextServer.FIXED_SIZE_SCALE_INTEGER_ONLY
	f.antialiasing = TextServer.FONT_ANTIALIASING_GRAY if smooth else TextServer.FONT_ANTIALIASING_NONE
	f.hinting = TextServer.HINTING_NONE
	f.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED
	f.generate_mipmaps = false
	f.multichannel_signed_distance_field = false
	if not fallbacks.is_empty():
		f.fallbacks = fallbacks
	return f

func _make_dot_texture() -> void:
	# v1.8: partículas como píxeles cuadrados (antes, puntos difuminados)
	var img := Image.create(6, 6, false, Image.FORMAT_RGBA8)
	img.fill(Color.WHITE)
	dot_tex = ImageTexture.create_from_image(img)

func _tex(path: String) -> Texture2D:
	if not tex_cache.has(path):
		tex_cache[path] = load(path) if ResourceLoader.exists(path) else null
	return tex_cache[path]

func _portrait_tex(fid: String, mood: String) -> Texture2D:
	return _tex("res://assets/portraits/%s_%s.png" % [fid, mood])

# =============== Estructura ===============
func _build_shell() -> void:
	var bg := ColorRect.new()
	bg.color = PAPER
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	world = Control.new()
	world.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(world)
	var margins := MarginContainer.new()
	margins.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for side in ["left", "right", "top", "bottom"]:
		margins.add_theme_constant_override("margin_" + side, 18)
	world.add_child(margins)
	var shell := VBoxContainer.new()
	shell.add_theme_constant_override("separation", 10)
	margins.add_child(shell)

	# v2.3: distribución del boceto del usuario
	#   ┌──────────── ESTADÍSTICAS ────────────┐
	#   │  SEDE DEL PARTIDO (grande) │  MESA   │
	#   │  OPCIONES DE JUEGO         │ ▶ sem.  │
	var header := _panel(shell, INK, 14, Color(0, 0, 0, 0), 0)
	_sb(header).content_margin_top = 8
	_sb(header).content_margin_bottom = 8
	_sb(header).content_margin_left = 12
	_sb(header).content_margin_right = 12
	var hr := HBoxContainer.new()
	hr.add_theme_constant_override("separation", 10)
	header.add_child(hr)
	var crest := _panel(hr, GOLD, 8, Color(0, 0, 0, 0), 0)
	crest.custom_minimum_size = Vector2(44, 0)
	crest.tooltip_text = "El Precio del Poder · República de Valdoria"
	var cl := _label(crest, "V", 24, INK, font_head)
	cl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	cl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	cl.size_flags_vertical = Control.SIZE_EXPAND_FILL
	stats_cards.clear()
	stat_values.clear()
	stat_subs.clear()
	stat_fills.clear()
	for spec in STAT_SPECS:
		var card := _panel(hr, Color("#2E2B4A"), 6, Color("#3B3F5C"), 2)
		_sb(card).content_margin_top = 6
		_sb(card).content_margin_bottom = 8
		_sb(card).content_margin_left = 10
		_sb(card).content_margin_right = 10
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		card.tooltip_text = spec[2]
		card.mouse_filter = Control.MOUSE_FILTER_STOP
		var cv := _vbox(card, 2)
		cv.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var lab := _label(cv, spec[1], 16, Color("#A7A9B8"), font_head)
		lab.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var row := _hbox(cv, 8)
		row.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var val := _label(row, "—", 24, Color("#F7F3E8"), font_head)
		val.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var sub := _label(row, "", 17, Color("#A7A9B8"))
		sub.size_flags_vertical = Control.SIZE_SHRINK_END
		sub.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var fill := _bar(cv, 50.0, Color("#E8B84A"), 6)
		(fill.get_parent() as ColorRect).color = Color("#141018")
		fill.get_parent().mouse_filter = Control.MOUSE_FILTER_IGNORE
		fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
		stats_cards.append(card)
		stat_values.append(val)
		stat_subs.append(sub)
		stat_fills.append(fill)
	# Semana, elecciones y acciones
	var wk := _panel(hr, Color("#2E2B4A"), 6, Color("#3B3F5C"), 2)
	_sb(wk).content_margin_top = 6
	_sb(wk).content_margin_bottom = 6
	_sb(wk).content_margin_left = 10
	_sb(wk).content_margin_right = 10
	wk.custom_minimum_size = Vector2(196, 0)
	var wv := _vbox(wk, 2)
	week_chip = _label(wv, "SEMANA 1 / 12", 16, Color("#F7F3E8"), font_head)
	seed_label = _label(wv, "Elecciones en 11", 17, Color("#E8B84A"))
	action_chip = _label(wv, "3 acciones", 17, Color("#F0C8A0"))

	# Cuerpo: a la izquierda la sede y debajo las opciones; a la derecha la mesa
	var body := HBoxContainer.new()
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 12)
	shell.add_child(body)
	var left := VBoxContainer.new()
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	left.add_theme_constant_override("separation", 10)
	body.add_child(left)
	content_scroll = ScrollContainer.new()
	content_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	content_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	content_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	left.add_child(content_scroll)
	content = VBoxContainer.new()
	content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	content.size_flags_vertical = Control.SIZE_EXPAND_FILL
	content.add_theme_constant_override("separation", 12)
	content_scroll.add_child(content)
	var right := VBoxContainer.new()
	right.add_theme_constant_override("separation", 10)
	right.custom_minimum_size = Vector2(326, 0)
	body.add_child(right)
	var side_frame := _panel(right, Color("#4A2C22"), 10, Color("#4A2C22"), 2)
	_sb(side_frame).set_content_margin_all(8)
	side_frame.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var side_scroll := ScrollContainer.new()
	side_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	side_frame.add_child(side_scroll)
	sidebar = VBoxContainer.new()
	sidebar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sidebar.add_theme_constant_override("separation", 8)
	side_scroll.add_child(sidebar)
	next_btn = _button(right, "Siguiente semana  ▶", _on_next_week, "gold")
	next_btn.add_theme_font_override("font", font_head)
	next_btn.add_theme_font_size_override("font_size", 16)
	next_btn.custom_minimum_size = Vector2(0, 70)

	# Opciones de juego, debajo de la sede
	var tool_bar := _panel(left, Color("#23213A"), 12, Color(0, 0, 0, 0), 0)
	_sb(tool_bar).content_margin_top = 6
	_sb(tool_bar).content_margin_bottom = 6
	_sb(tool_bar).content_margin_left = 8
	_sb(tool_bar).content_margin_right = 8
	var tb := _hbox(tool_bar, 6)
	for p in [["office", "Sede", "building"], ["computer", "Ordenador", "pc"], ["map", "Mapa", "map"], ["meetings", "Reuniones", "meet"], ["desk", "Despacho", "pen"], ["media", "Medios", "mic"], ["parliament", "Parlamento", "hemi"]]:
		nav_buttons[p[0]] = _tool_button(tb, p[1], p[2], _go.bind(p[0]))
	pc_button = nav_buttons["computer"]
	pc_badge = _label(pc_button, "!", 13, Color.WHITE, font_head)
	var bsb := _style(Color("#C8323A"), 99, Color.WHITE, 2)
	bsb.content_margin_left = 7
	bsb.content_margin_right = 7
	pc_badge.add_theme_stylebox_override("normal", bsb)
	pc_badge.position = Vector2(60, -6)
	pc_badge.visible = false
	pc_badge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tb.add_child(spacer)
	var opt := GridContainer.new()
	opt.columns = 2
	opt.add_theme_constant_override("h_separation", 6)
	opt.add_theme_constant_override("v_separation", 6)
	tb.add_child(opt)
	mute_btn = _tool_button(opt, "Sonido", "sound", _on_mute, true)
	_tool_button(opt, "Nueva", "new", _on_new_game, true)
	_tool_button(opt, "Guardar", "save", _on_save, true)
	_tool_button(opt, "Cargar", "load", _on_load, true)

	# La sede se crea una vez y se conserva para que la animación no se reinicie
	building = BuildingViewScript.new()
	building.head_font = font_head
	building.body_font = font_body
	building.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	building.size_flags_vertical = Control.SIZE_EXPAND_FILL
	building.room_clicked.connect(_on_room)
	building_px = building
	desk = DeskViewScript.new()
	desk.head_font = font_body_b
	desk.body_font = font_body
	desk.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	desk.item_clicked.connect(_on_desk_item)
	desk.phone_clicked.connect(_open_phone)
	desk_px = PixelFrame.new(desk, 2)

	overlay = CanvasLayer.new()
	overlay.layer = 10
	add_child(overlay)
	# v1.8: lo que se abre por encima (móvil, periódico, título) hereda también el tema de píxeles
	overlay.child_entered_tree.connect(func(n: Node):
		if n is Control and (n as Control).theme == null:
			(n as Control).theme = theme)
	toast_panel = _panel(null, INK, 12, Color(0, 0, 0, 0), 0)
	overlay.add_child(toast_panel)
	toast_label = _label(toast_panel, "", 13, Color.WHITE)
	toast_panel.modulate.a = 0.0
	toast_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE

# =============== Ayudantes de interfaz ===============
func _style(fill: Color, radius: int = 12, border: Color = Color(0, 0, 0, 0), bw: int = 0, shadow: int = 0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = fill
	# v1.8: esquinas en escalera de píxeles, sin suavizado
	var r := 0 if radius <= 3 else (3 if radius <= 10 else (6 if radius <= 24 else 9))
	s.set_corner_radius_all(r)
	s.corner_detail = maxi(1, r / 3)
	s.anti_aliasing = false
	s.border_color = border
	s.set_border_width_all(bw)
	s.content_margin_left = 16
	s.content_margin_right = 16
	s.content_margin_top = 12
	s.content_margin_bottom = 12
	if shadow > 0:
		s.shadow_color = Color("#141018")
		s.shadow_size = 1
		s.shadow_offset = Vector2(shadow, shadow)
	return s

func _panel(parent: Node, fill: Color, radius: int = 14, border: Color = Color("#E8E0C8"), bw: int = 1, shadow: int = 0) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _style(fill, radius, border, bw, shadow))
	if parent:
		parent.add_child(p)
	return p

func _sb(p: PanelContainer) -> StyleBoxFlat:
	return p.get_theme_stylebox("panel") as StyleBoxFlat

func _vbox(parent: Node, sep: int = 8) -> VBoxContainer:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", sep)
	parent.add_child(v)
	return v

func _hbox(parent: Node, sep: int = 8) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", sep)
	parent.add_child(h)
	return h

func _label(parent: Node, text: String, fsize: int = 14, color: Color = INK, font: Font = null, wrap: bool = false) -> Label:
	var l := Label.new()
	l.text = text
	# v1.9: rótulos con la letra de los bocetos; el texto, con Atkinson Hyperlegible (v2.1)
	if font == null:
		font = font_body if fsize < 18 else font_head
	if font == font_head:
		fsize = snap8(fsize)
	elif font == font_body:
		fsize = maxi(17, fsize)
	l.add_theme_font_size_override("font_size", fsize)
	l.add_theme_color_override("font_color", color)
	if font:
		l.add_theme_font_override("font", font)
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		l.custom_minimum_size = Vector2(120, 0)
	if parent:
		parent.add_child(l)
	return l

func _eyebrow(parent: Node, text: String, color: Color = GOLD) -> Label:
	return _label(parent, text, 10, color, font_head)

func _chip(parent: Node, text: String, fill: Color, color: Color) -> Label:
	var p := _panel(parent, fill, 99, Color(0, 0, 0, 0), 0)
	_sb(p).content_margin_top = 5
	_sb(p).content_margin_bottom = 5
	_sb(p).content_margin_left = 10
	_sb(p).content_margin_right = 10
	p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	p.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	return _label(p, text, 11, color, font_head)

func _button(parent: Node, text: String, cb: Callable, kind: String = "normal", disabled: bool = false) -> Button:
	var b := Button.new()
	b.text = text
	b.disabled = disabled
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var fill := Color("#F7F3E8")
	var fc := INK
	match kind:
		"primary":
			fill = BLUE
			fc = Color.WHITE
		"gold":
			fill = Color("#F0C8A0")
		"ghost":
			fill = Color(1, 1, 1, 0.12)
			fc = Color("#F7F3E8")
		"tab":
			fill = Color(0, 0, 0, 0)
			fc = MUTED
		"danger":
			fill = Color("#C8323A")
			fc = Color.WHITE
		"ok":
			fill = Color("#3F7A52")
			fc = Color.WHITE
	var is_choice := kind == "choice"
	var normal := _style(fill, 11, Color(0.09, 0.17, 0.23, 0.15) if is_choice else Color(0, 0, 0, 0), 2 if is_choice else 0)
	var hover := _style(fill.lightened(0.06) if kind != "tab" else Color("#F7F3E8"), 11, INK if is_choice else Color(0, 0, 0, 0), 2 if is_choice else 0, 3 if is_choice else 0)
	var pressed := _style(fill.darkened(0.08), 11)
	var dis := _style(Color(fill, fill.a * 0.45), 11)
	# v1.8: botón de pixel art con canto inferior más oscuro (se hunde al pulsar)
	if kind != "tab" and fill.a > 0.5:
		for st in [normal, hover]:
			st.border_color = fill.darkened(0.38)
			st.border_width_bottom = 4
		pressed.border_color = fill.darkened(0.38)
		pressed.border_width_top = 4
	for s in [normal, hover, pressed, dis]:
		s.content_margin_top = 9
		s.content_margin_bottom = 9
		s.content_margin_left = 14
		s.content_margin_right = 14
	b.add_theme_stylebox_override("normal", normal)
	b.add_theme_stylebox_override("hover", hover)
	b.add_theme_stylebox_override("pressed", pressed)
	b.add_theme_stylebox_override("disabled", dis)
	b.add_theme_color_override("font_color", fc)
	b.add_theme_color_override("font_hover_color", fc)
	b.add_theme_color_override("font_pressed_color", fc)
	b.add_theme_color_override("font_disabled_color", Color(fc, 0.45))
	if is_choice:
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.add_theme_font_override("font", font_body_b)
		b.add_theme_font_size_override("font_size", 15)
	b.pressed.connect(_click)
	if cb.is_valid():
		b.pressed.connect(cb)
	if parent:
		parent.add_child(b)
	return b

func _tool_button(parent: Node, text: String, icon_id: String, cb: Callable, compact: bool = false) -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.custom_minimum_size = Vector2(maxi(52, text.length() * 12 + 14), 58) if not compact else Vector2(120, 26)
	b.tooltip_text = text
	# v2.3: las opciones de juego van en botones bajos (icono y texto en una línea)
	var vb: BoxContainer = HBoxContainer.new() if compact else VBoxContainer.new()
	vb.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_theme_constant_override("separation", 6 if compact else 2)
	vb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(vb)
	var ic = IconViewScript.new(icon_id, 16 if compact else 28)
	ic.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	ic.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	vb.add_child(PixelFrame.new(ic, 2))
	var l := _label(vb, text, 11, Color("#E8E0C8"), font_head)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.set_meta("label", l)
	b.set_meta("icon", ic)
	_style_tool(b, false)
	b.pressed.connect(_click)
	b.pressed.connect(cb)
	parent.add_child(b)
	return b

func _style_tool(b: Button, active: bool) -> void:
	var fill := Color("#F0C8A0") if active else Color("#E8E0C8")
	for k in ["normal", "hover", "pressed", "disabled"]:
		var st := _style(fill.lightened(0.08) if k == "hover" else fill, 8, Color("#F0C8A0") if not active else Color("#A8703F"), 2)
		st.set_content_margin_all(4)
		b.add_theme_stylebox_override(k, st)
	(b.get_meta("label") as Label).add_theme_color_override("font_color", INK)

func _choice(parent: Node, text: String, tag: String, cb: Callable, disabled: bool = false) -> Button:
	return _button(parent, text + (("    [" + tag + "]") if tag != "" else "") + "   →", cb, "choice", disabled)

func _bar(parent: Node, pct: float, color: Color, height: int = 6) -> ColorRect:
	var back := ColorRect.new()
	back.color = Color("#F7F3E8")
	back.custom_minimum_size = Vector2(0, height)
	back.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	parent.add_child(back)
	var fill := ColorRect.new()
	fill.color = color
	fill.anchor_bottom = 1.0
	fill.anchor_right = clampf(pct / 100.0, 0, 1)
	back.add_child(fill)
	return fill

func _set_bar(fill: ColorRect, pct: float) -> void:
	var target := clampf(pct / 100.0, 0, 1)
	create_tween().tween_property(fill, "anchor_right", target, 0.8).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)

func _clear(n: Node) -> void:
	for c in n.get_children():
		n.remove_child(c)
		c.queue_free()

## Retrato animado (respiración y entrada con rebote)
func _portrait(parent: Node, fid: String, mood: String, px: int, pop: bool = false) -> Control:
	# v1.9: retratos de los bocetos (44×48 px) ampliados por un número entero
	var k := maxi(1, int(round(px / 44.0)))
	var sz := Vector2(44 * k, 48 * k)
	var holder := Control.new()
	holder.custom_minimum_size = sz
	holder.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(holder)
	var tr := TextureRect.new()
	tr.texture = _portrait_tex(fid, mood)
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_SCALE
	tr.size = sz
	tr.pivot_offset = Vector2(sz.x / 2.0, sz.y)
	tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	holder.add_child(tr)
	if pop:
		tr.scale = Vector2(0.8, 0.8)
		tr.create_tween().tween_property(tr, "scale", Vector2.ONE, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	return holder

## Escena ilustrada con movimiento de cámara lento y partículas según el suceso
## v2.7: los problemas de tu pasado traen su propia escena en el JSON
func _event_scene_field(id: String) -> String:
	for d in [state.event, state.emergency]:
		if not d.is_empty() and String(d.get("id", "")) == id and d.has("scene"):
			return String(d.scene)
	return "newspaper"

func _scene(parent: Node, id: String, height: int = 220) -> Control:
	var key: String = id if ResourceLoader.exists("res://assets/scenes/%s.png" % id) else EVENT_SCENE.get(id, _event_scene_field(id))
	var frame := _panel(parent, INK, 0, INK, 3, 5)
	_sb(frame).set_content_margin_all(0)
	frame.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	var clip := Control.new()
	clip.clip_contents = true
	# v2.0: la escena entera a ×2 (640×200 px), sin recortar
	var ks := 2 if height >= 150 else 1
	clip.custom_minimum_size = Vector2(320 * ks, 100 * ks)
	frame.add_child(clip)
	# v2.0: escena dibujada a mano (320×100) ampliada por un número entero; sin zoom para no deformar píxeles
	var tr := PixelRect.new(_tex("res://assets/scenes/%s.png" % key))
	tr.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	clip.add_child(tr)
	_scene_fx(clip, tr, key)
	return frame

func _particles(parent: Control, amount: int, color: Color, dir: Vector2, speed: float, scale_px: float, lifetime: float, from_top: bool, gravity: Vector2 = Vector2.ZERO) -> void:
	var p := CPUParticles2D.new()
	p.texture = dot_tex
	p.amount = amount
	p.lifetime = lifetime
	p.preprocess = lifetime
	p.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	p.direction = dir
	p.spread = 15
	p.initial_velocity_min = speed * 0.6
	p.initial_velocity_max = speed
	p.gravity = gravity
	p.scale_amount_min = scale_px / 32.0 * 0.5
	p.scale_amount_max = scale_px / 32.0
	var ramp := Gradient.new()
	ramp.set_color(0, color)
	ramp.set_color(1, Color(color, 0))
	p.color_ramp = ramp
	parent.add_child(p)
	var place := func():
		p.position = Vector2(parent.size.x / 2.0, 0.0 if from_top else parent.size.y)
		p.emission_rect_extents = Vector2(parent.size.x / 2.0, 6)
	parent.resized.connect(place)
	place.call()

func _scene_fx(clip: Control, tr: Control, key: String) -> void:
	match key:
		"eruption":
			_particles(clip, 60, Color("#6B6F86"), Vector2(0.2, 1), 40, 8, 5.0, true)
			_particles(clip, 30, Color("#E07A3A"), Vector2(0, -1), 160, 10, 1.6, false, Vector2(0, 60))
		"volcano_alert":
			_particles(clip, 14, Color("#A7A9B8"), Vector2(0, -1), 30, 26, 4.0, false)
		"earthquake":
			var tw := tr.create_tween().set_loops(3)
			for i in 6:
				tw.tween_property(tr, "position", Vector2(randi_range(-2, 2) * 2, randi_range(-1, 1) * 2), 0.05)
			tw.tween_property(tr, "position", Vector2.ZERO, 0.05)
			tw.tween_interval(0.9)
			_particles(clip, 20, Color("#D2C4A0"), Vector2(0, -1), 30, 14, 2.0, false)
		"blackout":
			var tw2 := tr.create_tween().set_loops(3)
			tw2.tween_property(tr, "modulate", Color(0.4, 0.4, 0.5), 0.08)
			tw2.tween_property(tr, "modulate", Color.WHITE, 0.08)
			tw2.tween_interval(1.4)
			tw2.tween_property(tr, "modulate", Color(0.3, 0.3, 0.4), 0.05)
			tw2.tween_property(tr, "modulate", Color.WHITE, 0.3)
			tw2.tween_interval(0.8)
		"flood":
			_particles(clip, 120, Color(0.9, 0.95, 1.0, 0.8), Vector2(-0.15, 1), 420, 3, 0.8, true)
		"wildfire":
			_particles(clip, 50, Color("#E8B84A"), Vector2(0, -1), 90, 7, 2.2, false)
			_particles(clip, 16, Color(0.4, 0.35, 0.3, 0.6), Vector2(0, -1), 40, 30, 4.0, false)
		"outbreak":
			_particles(clip, 18, Color(0.55, 0.75, 0.45, 0.8), Vector2(1, -0.3), 25, 16, 6.0, false)
		"chemical_leak":
			_particles(clip, 20, Color(0.72, 0.88, 0.29, 0.5), Vector2(1, -0.2), 30, 40, 6.0, false)
		"lithium", "sports_event":
			_particles(clip, 30, Color(1, 1, 0.85, 0.9), Vector2(0, -1), 60, 6, 2.5, false)
		"cyberattack":
			_particles(clip, 60, Color(0.24, 1, 0.54, 0.8), Vector2(0, 1), 160, 4, 1.6, true)
		"drought":
			var tw3 := tr.create_tween().set_loops(3)
			tw3.tween_property(tr, "modulate", Color(1.08, 1.0, 0.9), 1.5)
			tw3.tween_property(tr, "modulate", Color.WHITE, 1.5)

# =============== Refresco general ===============
func _snap() -> Dictionary:
	return {"pop": int(round(state.popularity())), "tre": int(round(state.treasury)), "pc": state.pc, "st": int(round(state.metrics.stability)), "seed": state.seed_value}

func _refresh_all() -> void:
	var before := prev_snap
	_refresh_stats()
	if page == "computer" and not state.over:
		pc_seen = _snap()
	for k in nav_buttons:
		_style_tool(nav_buttons[k], k == page and not state.over)
	next_btn.text = "Ir a las elecciones  ▶" if state.week >= state.ELECTION_WEEK else "Siguiente semana  ▶"
	next_btn.disabled = state.over
	week_tre[state.week] = state.treasury
	_render_page()
	_render_sidebar()
	var key: String = "final" if state.over else page
	if key != last_page:
		content.modulate.a = 0.0
		create_tween().tween_property(content, "modulate:a", 1.0, 0.4)
		last_page = key
		content_scroll.scroll_vertical = 0
	var now := _snap()
	if pc_seen.is_empty() or pc_seen.seed != now.seed:
		pc_seen = now
	var fresh := _pc_new()
	pc_badge.visible = fresh or (state.unread_mail() > 0 and not state.over)
	if fresh and not before.is_empty() and before.seed == now.seed and before.hash() != now.hash():
		_float_text(pc_button, "Datos nuevos", true)
	prev_snap = now
	_update_audio()

## v2.3: estadísticas de arriba, con el cambio desde el lunes de esta semana
func _refresh_stats() -> void:
	var left: int = state.ELECTION_WEEK - state.week
	week_chip.text = "FIN DE PARTIDA" if state.over else "SEMANA %d / %d" % [state.week, state.ELECTION_WEEK]
	seed_label.text = "" if state.over else ("Elecciones al cerrar" if left == 0 else "Elecciones en %d sem." % left)
	action_chip.text = "%d %s esta semana" % [state.actions, "acción" if state.actions == 1 else "acciones"]
	week_chip.get_parent().get_parent().tooltip_text = "Partida con semilla %d" % state.seed_value
	var ws: Dictionary = state.week_start
	var pop: float = state.popularity()
	var seats: int = state.projected_seats()
	var st: float = state.metrics.stability
	var vals := {
		"pop": [pop, "%d %%" % int(round(pop)), float(ws.get("pop", pop)), pop, 45.0, 33.0],
		"tre": [state.treasury, "%d M€" % int(round(state.treasury)), float(ws.get("tre", state.treasury)), clampf(state.treasury / 2.0, 0, 100), 40.0, 0.0],
		"pc": [float(state.pc), "%d" % state.pc, float(ws.get("pc", state.pc)), state.pc * 100.0 / state.MAX_PC, 30.0, 10.0],
		"st": [st, "%d" % int(round(st)), float(ws.get("m", {}).get("stability", st)), st, 55.0, 45.0],
		"seats": [float(seats), "%d" % seats, -1.0, float(seats), 51.0, 40.0],
	}
	for i in STAT_SPECS.size():
		var k: String = STAT_SPECS[i][0]
		var v: Array = vals[k]
		(stat_values[i] as Label).text = v[1]
		var sub: Label = stat_subs[i]
		if k == "seats":
			sub.text = "mayoría ✓" if seats >= 51 else "faltan %d" % (51 - seats)
			sub.add_theme_color_override("font_color", Color("#7FBF6A") if seats >= 51 else Color("#F0C8A0"))
		else:
			var dv := int(round(float(v[0]) - float(v[2])))
			sub.text = "" if dv == 0 or state.over else ("▲ %d" % dv if dv > 0 else "▼ %d" % -dv)
			sub.add_theme_color_override("font_color", Color("#7FBF6A") if dv > 0 else Color("#FF9A8E"))
		var raw: float = v[0] if k == "tre" else v[3]
		var col := Color("#7FBF6A") if raw >= float(v[4]) else (Color("#E8B84A") if raw >= float(v[5]) else Color("#E8505A"))
		var fill: ColorRect = stat_fills[i]
		fill.color = col
		_set_bar(fill, float(v[3]))

func _update_audio() -> void:
	if audio == null:
		return
	var tense: bool = not state.over and (state.metrics.stability < 40.0 or state.urgent_call() or state.popularity() < 33.0 or state.treasury < 0.0 or state.week >= state.ELECTION_WEEK)
	audio.set_mood("tense" if tense else "calm")
	audio.loop("murmur", page == "parliament" and not state.over, -10.0)
	var unread: int = state.unread_mail()
	if unread > last_mail_count:
		audio.play("notify", -6.0)
	last_mail_count = unread
	if mute_btn:
		(mute_btn.get_meta("label") as Label).text = "Silencio" if audio.muted else "Sonido"
		(mute_btn.get_meta("icon") as Control).set("icon", "mute" if audio.muted else "sound")
		(mute_btn.get_meta("icon") as Control).queue_redraw()

func _click() -> void:
	if audio:
		audio.play("click", -8.0, randf_range(0.95, 1.08))

func _on_mute() -> void:
	audio.toggle_mute()
	_update_audio()
	_toast("Sonido desactivado" if audio.muted else "Sonido activado")

func _render_page() -> void:
	if building_px.get_parent() == content:
		content.remove_child(building_px)
	if enc_root != null and is_instance_valid(enc_root) and enc_root.get_parent() == content:
		content.remove_child(enc_root)
	_clear(content)
	if state.over:
		_render_final()
		return
	match page:
		"office": _render_office()
		"map": _render_map()
		"meetings": _render_meetings()
		"media": _render_media()
		"parliament": _render_parliament()
		"desk": _render_desk()
		"reports": _render_reports()
		"computer": _render_computer()
		"encounter":
			if enc_root != null and is_instance_valid(enc_root):
				content.add_child(enc_root)
			else:
				page = "office"
				_render_office()

# =============== Pantallas ===============
func _banner(parent: Node, file: String, height: int = 190) -> void:
	var frame := _panel(parent, INK, 6, INK, 3, 6)
	_sb(frame).set_content_margin_all(0)
	var clip := Control.new()
	clip.clip_contents = true
	clip.custom_minimum_size = Vector2(0, height)
	frame.add_child(clip)
	var tr := PixelRect.new(_tex("res://assets/backgrounds/" + file))
	tr.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	clip.add_child(tr)

func _render_office() -> void:
	_update_building()
	building.custom_minimum_size = Vector2(0, max(420.0, content_scroll.size.y - 4.0))
	content.add_child(building_px)

func _update_building() -> void:
	var trust := {}
	for fid in state.FACTION_ORDER:
		trust[fid] = state.factions[fid].trust
	var sup := {}
	var regf := {}
	for r in state.REGIONS:
		sup[r] = state.regions[r].support
		regf[r] = state.regions[r].duplicate()
	var weeks := week_tre.keys()
	weeks.sort()
	var hist: Array = []
	for wk in weeks:
		hist.append(week_tre[wk])
	var e: Dictionary = state.emergency
	var em_pending: bool = not e.is_empty() and not e.resolved
	var pop: float = state.popularity()
	building.set_data({
		"night": state.week % 3 == 0,
		"event_pending": not state.resolved,
		"emergency_pending": em_pending,
		"emergency_region": String(e.region) if em_pending else "",
		"treasury": state.treasury,
		"treasury_hist": hist,
		"trust": trust,
		"supports": sup,
		"regions_full": regf,
		"seats": state.projected_seats(),
		"stability": state.metrics.stability,
		"popularity": pop,
		"headline": state.history[0] if state.history.size() > 0 else "Comienza la legislatura",
		"president_pose": "angry" if (pop < 35.0 or state.treasury < 0) else "talk",
		"pc_new": _pc_new() or state.unread_mail() > 0,
	})

func _on_room(id: String) -> void:
	match id:
		"office":
			var e: Dictionary = state.emergency
			if not e.is_empty() and not e.resolved:
				_open_encounter("emergency", "", "office")
			elif not state.resolved:
				_open_encounter("event", "", "office")
			else:
				_go("desk")
		"treasury":
			comp_app = "resumen"
			_go("computer")
		"computer":
			_go("computer")
		_:
			_go(id)

## Expediente: ventana con la escena ilustrada y las opciones de un asunto
func _open_case(kind: String) -> void:
	_close_case()
	modal_root = Control.new()
	modal_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(modal_root)
	var dim := ColorRect.new()
	dim.color = Color(0.04, 0.07, 0.1, 0.7)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.gui_input.connect(_on_dim_input)
	modal_root.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	modal_root.add_child(center)
	var vp := get_viewport_rect().size
	var paper := _panel(center, Color("#E8E0C8"), 6, Color("#4A2C22"), 4, 8)
	paper.custom_minimum_size = Vector2(min(820.0, vp.x - 80.0), 0)
	var v := _vbox(paper, 10)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var top := _hbox(v, 8)
	var t := _label(top, "EXPEDIENTE · SEMANA %d" % state.week, 12, Color("#8A5A3A"), font_head)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_button(top, "Cerrar  ✕", _close_case, "normal")
	_render_case(v, kind)
	paper.pivot_offset = Vector2(paper.custom_minimum_size.x / 2.0, 300)
	paper.scale = Vector2(0.9, 0.9)
	paper.modulate.a = 0.0
	var tw := paper.create_tween().set_parallel()
	tw.tween_property(paper, "scale", Vector2.ONE, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(paper, "modulate:a", 1.0, 0.2)

func _close_case() -> void:
	if modal_root != null and is_instance_valid(modal_root):
		modal_root.queue_free()
	modal_root = null

func _render_case(parent: Node, kind: String) -> void:
	var e: Dictionary = state.emergency
	if kind == "emergency" and not e.is_empty():
		var positive: bool = e.get("positive", false)
		var ep := _panel(parent, Color("#F7F3E8") if positive else Color("#F7F3E8"), 8, TEAL if positive else RED, 3, 6)
		_sb(ep).border_width_left = 9
		var ev := _vbox(ep, 8)
		_scene(ev, e.id, 220)
		var where: String = "TODO EL PAÍS" if e.region == "all" else "REGIÓN " + String(e.region).to_upper()
		var sev := ""
		if e.get("natural", false):
			sev = " · %s: %s" % [String(e.get("severityLabel", "Gravedad")).to_upper(), state.severity_text(e, e.sev)]
		_eyebrow(ev, ("OPORTUNIDAD" if positive else "IMPREVISTO") + " · " + where + sev, TEAL if positive else RED)
		_label(ev, String(e.title).to_upper(), 22, INK, font_head, true)
		_label(ev, e.body, 13, MUTED, null, true)
		if e.resolved:
			_label(ev, "✓ Emergencia atendida.", 14, TEAL, font_head)
		else:
			_label(ev, "Respuesta de emergencia: no gasta acciones, sí dinero. Si la ignoras, %s te lo hará pagar." % ("todo el país" if e.region == "all" else "la región " + String(e.region)), 13, INK, null, true)
			for i in e.choices.size():
				var c: Dictionary = e.choices[i]
				_choice(ev, c.t, state.cost_tag(c, e.sev), _on_emergency.bind(i), c.has("pcNeed") and state.pc < int(c.pcNeed))
	if kind != "event":
		return
	var evd: Dictionary = state.event
	var pp := _panel(parent, CARD, 8, GOLD, 3, 6)
	_sb(pp).border_width_left = 9
	var pv := _vbox(pp, 8)
	_scene(pv, evd.id, 200)
	_eyebrow(pv, "ACONTECIMIENTO DE LA SEMANA · SEMANA %d%s" % [state.week, (" · " + String(evd.region).to_upper()) if evd.has("region") else ""])
	_label(pv, String(evd.title).to_upper(), 22, INK, font_head, true)
	_label(pv, evd.body, 13, MUTED, null, true)
	if state.resolved:
		_label(pv, "✓ Acontecimiento resuelto. Usa tus acciones restantes o cierra la semana.", 14, TEAL, font_head, true)
	else:
		_label(pv, "¿Cómo responde el gobierno? (1 acción)", 13, INK)
		for i in evd.choices.size():
			var c2: Dictionary = evd.choices[i]
			_choice(pv, c2.t, state.cost_tag(c2), _on_event.bind(i), c2.has("pcNeed") and state.pc < int(c2.pcNeed))

func _render_map() -> void:
	var p := _panel(content, CARD)
	var v := _vbox(p, 8)
	_eyebrow(v, "TERRITORIO")
	_label(v, "Mapa regional de Valdoria", 22, INK, font_head)
	_label(v, "Cada región vota distinto y reacciona distinto. El color indica si hoy ganarías allí. Población = peso electoral.", 13, MUTED, null, true)
	var row := _hbox(v, 14)
	var mframe := _panel(row, Color("#E8E0C8"), 6, INK, 4, 6)
	_sb(mframe).set_content_margin_all(0)
	mframe.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var mv = MapViewScript.new()
	mv.heading_font = font_head
	for r in state.REGIONS:
		mv.supports[r] = state.regions[r].support
	mv.selected = selected_region
	mv.volcano_alert = state.flags.get("volcano_alert", false)
	mv.emergency_region = state.emergency.region if (not state.emergency.is_empty() and not state.emergency.resolved) else ""
	mv.custom_minimum_size = Vector2(440, 300)
	mv.region_selected.connect(_on_region_selected)
	mframe.add_child(mv)
	var d: Dictionary = state.region_defs[selected_region]
	var reg: Dictionary = state.regions[selected_region]
	var dp := _panel(row, CARD, 14)
	dp.custom_minimum_size = Vector2(290, 0)
	var dv := _vbox(dp, 6)
	_eyebrow(dv, String(d.profile).to_upper())
	_label(dv, "%s · %d%% del voto" % [selected_region, int(d.population)], 18, INK, font_head)
	_label(dv, d.desc, 12, MUTED, null, true)
	_label(dv, "Problema: %s\nRiesgos: %s" % [d.issue, d.risks], 12, INK, null, true)
	for k in [["support", "Apoyo"], ["employment", "Empleo"], ["stability", "Estabilidad"]]:
		var hr := _hbox(dv)
		var l := _label(hr, k[1], 12)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_label(hr, "%d/100" % int(round(reg[k[0]])), 12, INK, font_head)
		_bar(dv, reg[k[0]], TEAL)
	_label(dv, "Facciones que pesan aquí:", 11, MUTED)
	var aff_flow := HFlowContainer.new()
	dv.add_child(aff_flow)
	for fid in d.affinity:
		var a: float = d.affinity[fid]
		var up := a > 1.1
		var down := a < 0.95
		_chip(aff_flow, "%s %s" % [state.FACTION_DEFS[fid].short, "▲" if up else ("▼" if down else "=")], Color("#F7F3E8") if up else (Color("#F7F3E8") if down else Color("#F7F3E8")), Color("#3F7A52") if up else (Color("#7A4A30") if down else Color("#8A5A3A")))
	var ck: String = state.concern(selected_region)
	var cpan := _panel(dv, Color("#E8E0C8"), 6, Color("#E8B84A"), 2)
	var cvb := _vbox(cpan, 2)
	_label(cvb, "LO QUE MÁS LES PREOCUPA", 10, Color("#8A5A3A"), font_head)
	_label(cvb, _cap(String(state.CONCERNS[ck])), 16, INK, font_head)
	_label(cvb, "Si mejora durante la semana, aquí te votarán más; si empeora, te castigarán.", 11, MUTED, null, true)
	_eyebrow(dv, "ACCIONES REGIONALES")
	_choice(dv, "Visitar la región", "1 acción · −5 M€", func(): _apply(state.visit_region(selected_region)))
	_choice(dv, "Plan de inversión", "1 acción · −30 M€", func(): _apply(state.invest_region(selected_region)))
	_eyebrow(dv, "MITIN DE CAMPAÑA")
	var rb: String = state.rally_block(selected_region)
	if state.week < state.RALLY_FROM:
		_label(dv, "Desde la semana %d podrás dar mítines. Acierta con el tema que preocupa aquí y el apoyo se dispara." % state.RALLY_FROM, 11, MUTED, null, true)
	elif rb != "":
		_label(dv, rb + ".", 11, MUTED, null, true)
	else:
		_label(dv, "1 acción · −8 M€. Elige de qué hablas:", 11, MUTED, null, true)
		var tf := HFlowContainer.new()
		dv.add_child(tf)
		for k in state.CONCERNS:
			var bb := _button(tf, _cap(String(state.CONCERNS[k])), func(): _on_rally(k), "gold")
			bb.add_theme_font_size_override("font_size", 11)

func _cap(t: String) -> String:
	return t.left(1).to_upper() + t.substr(1)

func _on_rally(topic: String) -> void:
	var res: Dictionary = state.rally(selected_region, topic)
	if res.get("ok", false):
		audio.play("applause", -4.0 if res.msg.begins_with("¡") else -14.0)
	_apply(res)

func _on_region_selected(r: String) -> void:
	selected_region = r
	_refresh_all()

func _on_faction_pick(ev: InputEvent, fid: String) -> void:
	if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
		selected_faction = fid
		_refresh_all()

# ---- Pantalla digital de reuniones ----
const DG_BG := Color("#141018")
const DG_PANEL := Color("#23213A")
const DG_LINE := Color("#3B3F5C")
const DG_CYAN := Color("#8CC4E0")
const DG_TXT := Color("#F7F3E8")
const DG_DIM := Color("#8CC4E0")
const DG_OK := Color("#7FBF6A")
const DG_WARN := Color("#E8B84A")
const DG_BAD := Color("#E07A3A")

func _dg_bar(parent: Node, pct: float, color: Color, h: int = 6) -> void:
	var back := ColorRect.new()
	back.color = Color("#3B3F5C")
	back.custom_minimum_size = Vector2(0, h)
	back.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	parent.add_child(back)
	var fill := ColorRect.new()
	fill.color = color
	fill.anchor_bottom = 1.0
	fill.anchor_right = clampf(pct / 100.0, 0, 1)
	back.add_child(fill)

func _dg_led(parent: Node, c: Color) -> void:
	var led := Panel.new()
	led.custom_minimum_size = Vector2(10, 10)
	led.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	led.add_theme_stylebox_override("panel", _style(c, 99, c.lightened(0.4), 1))
	led.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(led)

func _dg_button(parent: Node, text: String, cb: Callable, strong: bool = false, disabled: bool = false) -> Button:
	var b := Button.new()
	b.text = text
	b.disabled = disabled
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var fill := DG_CYAN if strong else Color("#3B3F5C")
	var fc := DG_BG if strong else DG_CYAN
	for k in ["normal", "hover", "pressed", "disabled"]:
		var st := _style(fill.lightened(0.12) if k == "hover" else (Color(fill, 0.35) if k == "disabled" else fill), 6, DG_CYAN, 0 if strong else 1)
		st.content_margin_top = 8
		st.content_margin_bottom = 8
		st.content_margin_left = 12
		st.content_margin_right = 12
		b.add_theme_stylebox_override(k, st)
	for k in ["font_color", "font_hover_color", "font_pressed_color"]:
		b.add_theme_color_override(k, fc)
	b.add_theme_color_override("font_disabled_color", Color(DG_DIM, 0.6))
	b.add_theme_font_override("font", font_body_b)
	b.add_theme_font_size_override("font_size", 15)
	b.pressed.connect(_click)
	b.pressed.connect(cb)
	parent.add_child(b)
	return b

func _render_meetings() -> void:
	var scr := _panel(content, DG_BG, 14, Color("#3B3F5C"), 10, 8)
	_sb(scr).set_content_margin_all(14)
	var v := _vbox(scr, 10)
	# barra superior de la pantalla
	var top := _hbox(v, 10)
	_dg_led(top, DG_OK)
	var t := _label(top, "SALA DE SITUACIÓN · AGENDA DE REUNIONES", 15, DG_CYAN, font_head)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_label(top, "SEMANA %d · %d ACCIONES" % [state.week, state.actions], 12, DG_DIM, font_head)
	_button(top, ai_adapter.short_label(), _open_ai_dialog, "ok" if ai_adapter.is_configured() else "gold").tooltip_text = "IA de los personajes: motor y modelo"
	_label(v, "Toca una facción para ver su expediente y pulsa REUNIRSE para ir a su oficina. Lo que agrada a una facción sube tu apoyo donde pesa y lo baja donde no.", 12, DG_DIM, null, true)
	# mosaico de facciones
	var g := GridContainer.new()
	g.columns = 5
	g.add_theme_constant_override("h_separation", 8)
	g.add_theme_constant_override("v_separation", 8)
	v.add_child(g)
	for fid in state.FACTION_ORDER:
		var f: Dictionary = state.factions[fid]
		var sel: bool = fid == selected_faction
		var mood: String = state.mood_of(fid)
		var mc: Color = DG_OK if mood == "happy" else (DG_BAD if mood == "angry" else DG_WARN)
		var tile := _panel(g, Color("#3B3F5C") if sel else DG_PANEL, 8, DG_CYAN if sel else DG_LINE, 2 if sel else 1)
		tile.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_sb(tile).set_content_margin_all(8)
		tile.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		tile.gui_input.connect(_on_faction_pick.bind(fid))
		var tv := _vbox(tile, 4)
		tv.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var th := _hbox(tv, 6)
		th.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_dg_led(th, mc)
		var nm := _label(th, String(state.FACTION_DEFS[fid].short).to_upper(), 12, DG_TXT, font_head)
		nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		nm.mouse_filter = Control.MOUSE_FILTER_IGNORE
		if f.get("split", false):
			_label(th, "ESCINDIDA", 9, DG_BAD, font_head).mouse_filter = Control.MOUSE_FILTER_IGNORE
		var pr := _portrait(tv, fid, mood, 64)
		pr.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		pr.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var ld := _label(tv, String(state.FACTION_DEFS[fid].leader), 11, DG_DIM)
		ld.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		ld.mouse_filter = Control.MOUSE_FILTER_IGNORE
		for k in [["CONFIANZA", float(f.trust), mc], ["INFLUENCIA", float(f.influence), DG_CYAN]]:
			var kr := _hbox(tv, 4)
			kr.mouse_filter = Control.MOUSE_FILTER_IGNORE
			var kl := _label(kr, k[0], 9, DG_DIM, font_head)
			kl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			kl.mouse_filter = Control.MOUSE_FILTER_IGNORE
			_label(kr, "%d" % int(round(k[1])), 10, DG_TXT, font_head).mouse_filter = Control.MOUSE_FILTER_IGNORE
			_dg_bar(tv, k[1], k[2], 5)
		var b := _dg_button(tv, "REUNIRSE", _open_encounter.bind("faction", fid, ""), sel, state.over)
		b.add_theme_font_size_override("font_size", 12)
	# expediente de la facción elegida
	var fd: Dictionary = state.FACTION_DEFS[selected_faction]
	var fs: Dictionary = state.factions[selected_faction]
	var row := _hbox(v, 10)
	var left := _panel(row, DG_PANEL, 8, DG_LINE, 1)
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var lv := _vbox(left, 5)
	var head := _hbox(lv, 10)
	var reacting: bool = not state.last_reaction.is_empty() and state.last_reaction.fid == selected_faction and Time.get_ticks_msec() - int(state.last_reaction.t) < 6000
	_portrait(head, selected_faction, state.mood_of(selected_faction), 84, reacting)
	var hv := _vbox(head, 2)
	_label(hv, "EXPEDIENTE", 10, DG_CYAN, font_head)
	_label(hv, fd.leader, 18, DG_TXT, font_head)
	_label(hv, "%s · %s" % [fd.role, fd.tone], 11, DG_DIM)
	var mood2: String = "happy" if fs.trust >= 60 else ("angry" if fs.trust < 35 else "neutral")
	_label(hv, {"happy": "● SATISFECHO", "neutral": "● RESERVADO", "angry": "● HOSTIL"}[mood2], 11, {"happy": DG_OK, "neutral": DG_WARN, "angry": DG_BAD}[mood2], font_head)
	if reacting:
		_label(lv, "«%s»" % state.last_reaction.text, 13, DG_TXT, font_head, true)
	_label(lv, "Objetivo: %s." % fd.goal, 12, DG_TXT, null, true)
	var ps: Dictionary = state.persona(selected_faction)
	if not ps.is_empty():
		_label(lv, "PERSONALIDAD", 10, DG_CYAN, font_head)
		_label(lv, "Carácter %s: %s." % [String(state.TRAITS[ps.trait].name), String(state.TRAITS[ps.trait].tip)], 12, DG_TXT, null, true)
		if state.profiled.has(selected_faction) or state.investigated.has(selected_faction):
			_label(lv, "Le mueve: %s. Vive con %s y tiene %s." % [String(state.MOTIVES[ps.motive].name), ps.partner, ps.life], 12, DG_TXT, null, true)
		else:
			_label(lv, "Qué le mueve de verdad: pídeselo al detective.", 11, DG_DIM, null, true)
		var hn: String = state.health_note(selected_faction)
		if hn != "":
			_label(lv, "En confianza (Marta Ruiz): " + hn, 11, DG_WARN, null, true)
	for pr2 in state.promises:
		if pr2.fid == selected_faction:
			_label(lv, "Promesa pendiente: %s (antes de la semana %d)" % [pr2.text, int(pr2.due)], 12, DG_WARN, font_head, true)
	_label(lv, "MEMORIA", 10, DG_CYAN, font_head)
	var mem: Array = state.memory[selected_faction]
	if mem.is_empty():
		_label(lv, "· Aún no hay historia entre vosotros.", 12, DG_DIM)
	for i2 in min(4, mem.size()):
		_label(lv, "· " + mem[i2], 12, DG_TXT, null, true)
	if state.RIVALS.has(selected_faction):
		_label(lv, "Rival: %s. Favorecer a uno molesta al otro." % state.faction_name(state.RIVALS[selected_faction]), 11, DG_DIM, null, true)
	var right := _panel(row, DG_PANEL, 8, DG_LINE, 1)
	right.custom_minimum_size = Vector2(380, 0)
	var rv := _vbox(right, 6)
	_label(rv, "INTELIGENCIA · ANTES DE NEGOCIAR", 10, DG_CYAN, font_head)
	var rad: float = float(fs.get("radical", 0))
	var wl := _label(rv, "Alas internas: moderados %d %% · radicales %d %%%s" % [100 - int(round(rad)), int(round(rad)), "  ·  ESCINDIDA" if fs.get("split", false) else ("  ·  riesgo de escisión" if rad >= 65 else "")], 12, DG_BAD if rad >= 65 else DG_TXT, font_head, true)
	wl.tooltip_text = "Los desplantes dan fuerza a los radicales; los acuerdos, a los moderados. Si los radicales dominan y no confían en ti, la facción se rompe."
	var wb := _hbox(rv, 0)
	var wm := ColorRect.new()
	wm.color = DG_OK
	wm.custom_minimum_size = Vector2(0, 8)
	wm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	wm.size_flags_stretch_ratio = maxf(0.01, 100.0 - rad)
	wb.add_child(wm)
	var wr := ColorRect.new()
	wr.color = DG_BAD
	wr.custom_minimum_size = Vector2(0, 8)
	wr.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	wr.size_flags_stretch_ratio = maxf(0.01, rad)
	wb.add_child(wr)
	if state.investigated.has(selected_faction):
		_label(rv, "Tu informe: " + state.prefs_text(selected_faction), 12, DG_TXT, null, true)
		_label(rv, "Conoces su secreto. Puedes usarlo en la negociación… con riesgo de escándalo.", 11, DG_WARN, null, true)
	elif state.profiled.has(selected_faction):
		_label(rv, "Tu perfil: " + state.prefs_text(selected_faction), 12, DG_TXT, null, true)
	else:
		_label(rv, "Sin datos. Tu detective puede averiguar qué le mueve, buscar sus secretos, conseguir que un aliado interceda o enfrentarle con su rival.", 12, DG_DIM, null, true)
	_dg_button(rv, "◉  Videollamada con el detective", _open_detective.bind(selected_faction), false, state.over)
	_dg_button(rv, "Pedir un favor  ·  2 CP  ·  +12 confianza", _on_favor, false, state.pc < 2 or state.over)
	var go := _dg_button(rv, "▶  REUNIRSE CON %s" % String(fd.leader).split(" ")[0].to_upper(), _open_encounter.bind("faction", selected_faction, ""), true, state.over)
	go.add_theme_font_size_override("font_size", 15)
	_label(rv, "En su oficina le hablas por escrito, con tus palabras. Cerrar un acuerdo gasta 1 acción; hablar no.", 11, DG_DIM, null, true)

# ---- Despacho del presidente: leyes, decretos y capital político ----
func _render_desk() -> void:
	var wood := _panel(content, Color("#4A2C22"), 10, Color("#4A2C22"), 4, 6)
	_sb(wood).set_content_margin_all(14)
	var v := _vbox(wood, 10)
	var top := _hbox(v, 12)
	var ic = IconViewScript.new("pen", 46)
	ic.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	top.add_child(PixelFrame.new(ic, 2))
	var tv := _vbox(top, 2)
	tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_label(tv, "DESPACHO DEL PRESIDENTE", 22, Color("#E8B84A"), font_head)
	_label(tv, "Aquí se firman las leyes y los decretos y se gasta el capital político.", 12, Color("#E8E0C8"), null, true)
	var cpv := _vbox(top, 4)
	_label(cpv, "CAPITAL POLÍTICO", 10, Color("#E8E0C8"), font_head)
	var pips := _hbox(cpv, 3)
	for i in state.MAX_PC:
		var pip := Panel.new()
		pip.custom_minimum_size = Vector2(14, 14)
		var on: bool = i < state.pc
		pip.add_theme_stylebox_override("panel", _style(Color("#E8B84A") if on else Color("#4A2C22"), 99, Color("#A8703F") if on else Color("#7A4A30"), 1))
		pips.add_child(pip)
	var nl: int = state.laws.size()
	_label(cpv, "%d de %d puntos · %s" % [state.pc, state.MAX_PC, "ninguna ley en vigor" if nl == 0 else ("1 ley en vigor" if nl == 1 else "%d leyes en vigor" % nl)], 10, Color("#E8E0C8"))
	# pestañas
	var tabs := _hbox(v, 6)
	var npend: int = state.tray_pending()
	for tdef in [["firmas", "BANDEJA DE FIRMAS" + (" (%d)" % npend if npend > 0 else "")], ["leyes", "LIBRO DE LEYES"], ["decretos", "DECRETOS"], ["capital", "CAPITAL POLÍTICO"]]:
		var act: bool = desk_tab == tdef[0]
		var tb := _button(tabs, tdef[1], func(): desk_tab = tdef[0]; _refresh_all(), "gold" if act else "ghost")
		tb.add_theme_font_override("font", font_body_b)
		tb.add_theme_font_size_override("font_size", 15)
	match desk_tab:
		"firmas": _render_tray(v)
		"decretos": _render_decrees(v)
		"capital": _render_capital(v)
		_: _render_laws(v)

# =============== v1.7 / v2.4: bandeja de firmas ===============
## v2.4: leer y sellar. Cada expediente es un texto breve (qué se pide + datos); al lado,
## solo las normas que afectan a ese tipo de expediente. Dos sellos: DENEGADO o APROBADO.
func _render_tray(parent: Node) -> void:
	if state.tray.is_empty():
		_label(parent, "No hay expedientes esta semana.", 17, Color("#E8E0C8"), font_head)
		return
	# expediente seleccionado: el primero sin sellar si no hay ninguno elegido
	var cur: Dictionary = state._tray_find(tray_doc)
	if cur.is_empty():
		for d in state.tray:
			if String(d.done) == "":
				cur = d
				break
		if cur.is_empty():
			cur = state.tray[0]
		tray_doc = String(cur.id)
	# fila de carpetas
	var q := _hbox(parent, 6)
	var idx := 0
	for d in state.tray:
		idx += 1
		var done := String(d.done)
		var lbl := "%d. " % idx + ("✉ " if bool(d.letter) else "") + String(state.TRAY_KIND[d.kind].name).split(" ")[0].capitalize()
		if done != "":
			lbl += (" ✔" if done == "aprobado" else " ✖")
		var kind := "gold" if String(d.id) == tray_doc else "ghost"
		var b := _button(q, lbl, func(): tray_doc = String(d.id); _refresh_all(), kind)
		if String(d.id) != tray_doc:
			if done == "aprobado":
				b.add_theme_color_override("font_color", Color("#7FBF6A"))
			elif done == "denegado":
				b.add_theme_color_override("font_color", Color("#E28C96"))
	var row := _hbox(parent, 12)
	# ---- el papel ----
	var paper := _panel(row, Color("#F7F3E8"), 4, Color("#D2C4A0"), 2, 6)
	paper.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	paper.size_flags_stretch_ratio = 1.5
	var pv := _vbox(paper, 8)
	var hh := _hbox(pv, 8)
	var tl := _label(hh, "VALDORIA · " + String(state.TRAY_KIND[cur.kind].name).to_upper(), 16, Color("#6E1F2E"), font_head, true)
	tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_label(hh, "Exp. %s" % String(cur.id).to_upper(), 16, MUTED, font_head)
	var lines: Array = state.tray_lines(cur)
	if not lines.is_empty():
		_label(pv, "QUÉ SE PIDE", 16, Color("#8A5A3A"), font_head)
		var h := _label(pv, String(lines[0][0]), 22, INK, font_body, true)
		h.add_theme_constant_override("line_spacing", 2)
		var rest: Array = []
		for i in range(1, lines.size()):
			rest.append(String(lines[i][0]))
		if not rest.is_empty():
			var sep := ColorRect.new()
			sep.color = Color("#D2C4A0")
			sep.custom_minimum_size = Vector2(0, 2)
			pv.add_child(sep)
			_label(pv, "DATOS DEL EXPEDIENTE", 16, Color("#8A5A3A"), font_head)
			for t in rest:
				_label(pv, "· " + t, 19, INK, font_body, true)
	if bool(cur.letter):
		var lt := _panel(pv, Color("#FFF4E0"), 4, Color("#F0C8A0"), 1)
		var lv := _vbox(lt, 3)
		_label(lv, "CARTA ADJUNTA · " + String(cur.letter_who), 16, Color("#8A5A3A"), font_head, true)
		_label(lv, "«%s»" % String(cur.letter_text), 18, INK, null, true)
		_label(lv, "Una carta puede pedirte una excepción a sabiendas: tú decides si la concedes.", 17, MUTED, null, true)
	if int(cur.bribe) > 0 and String(cur.done) == "":
		_chip(pv, "Hay un sobre grapado con %d M€ «por las molestias»" % int(cur.bribe), Color("#8A5A3A"), Color.WHITE)
	if String(cur.done) != "":
		var st := _label(pv, String(cur.done).to_upper(), 40, Color("#3F7A52") if cur.done == "aprobado" else Color("#C8323A"), font_head)
		st.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		st.pivot_offset = Vector2(200, 20)
		st.rotation = -0.06
		if tray_flash == String(cur.id):
			tray_flash = ""
			st.scale = Vector2(1.8, 1.8)
			st.create_tween().tween_property(st, "scale", Vector2.ONE, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	else:
		_label(pv, "¿Cumple todas las normas? Apruébalo. ¿Hay algo que no encaja? Deniégalo.", 17, MUTED, null, true)
		var sr := _hbox(pv, 10)
		var no := _button(sr, "✖ DENEGAR", func(): _tray_stamp(String(cur.id), false), "danger")
		no.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		no.custom_minimum_size = Vector2(0, 56)
		no.add_theme_font_override("font", font_head)
		no.add_theme_font_size_override("font_size", 24)
		var yes := _button(sr, "✔ APROBAR", func(): _tray_stamp(String(cur.id), true), "ok")
		yes.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		yes.custom_minimum_size = Vector2(0, 56)
		yes.add_theme_font_override("font", font_head)
		yes.add_theme_font_size_override("font_size", 24)
	# ---- normas que afectan a este expediente ----
	var side := _vbox(row, 8)
	side.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var memo := _panel(side, Color("#E8E0C8"), 4, Color("#E8B84A"), 2, 3)
	var mv := _vbox(memo, 6)
	_label(mv, "NORMAS PARA ESTE EXPEDIENTE", 16, Color("#8A5A3A"), font_head, true)
	_label(mv, "Hoy es la semana %d." % state.week, 17, MUTED, null, true)
	var appl: Array = state.tray_rules.filter(func(r): return (state.TRAY_RULES[r].kinds as Array).has(String(cur.kind)))
	var n := 0
	for r in appl:
		n += 1
		var rb := _vbox(mv, 1)
		var rh := _hbox(rb, 6)
		_label(rh, "%d. %s" % [n, state.tray_rule_short(r)], 16, INK, font_head, true)
		if int(state.TRAY_RULES[r].from) == state.week and state.week > 1:
			_chip(rh, "NUEVA", Color("#C8323A"), Color.WHITE)
		_label(rb, state.tray_rule_text(r), 17, Color("#4A2C22"), null, true)
		if r == "sancion":
			var rp := _panel(rb, Color("#141018"), 3, Color("#141018"), 1)
			_label(rp, "Sancionadas: " + " · ".join(state.tray_registry), 17, Color("#F0C8A0"), null, true)
	var others: int = state.tray_rules.size() - appl.size()
	if others > 0:
		_label(mv, "(Hay %d %s que no afecta%s a este tipo de expediente.)" % [others, "norma más" if others == 1 else "normas más", "" if others == 1 else "n"], 17, MUTED, null, true)
	var info := _panel(side, Color("#4A2C22"), 4, Color("#7A4A30"), 1)
	var iv := _vbox(info, 3)
	_label(iv, "Ojo con las trampas: un detalle del texto puede incumplir una norma, y otros solo lo parecen. El Tribunal de Cuentas revisa tus sellos al cerrar la semana. Sellar no gasta acciones.", 17, Color("#E8E0C8"), null, true)
	_label(iv, "Avisos del Tribunal: %d (al tercero sale en prensa)" % state.tray_warnings, 16, Color("#E8B84A"), font_head, true)

func _tray_stamp(id: String, approve: bool) -> void:
	var r: Dictionary = state.tray_stamp(id, approve)
	audio.play("stamp", -4.0)
	tray_flash = id
	_toast(String(r.get("msg", "")))
	_refresh_all()
	# pasa solo al siguiente expediente pendiente
	get_tree().create_timer(0.6).timeout.connect(func():
		if page != "desk" or desk_tab != "firmas":
			return
		for d in state.tray:
			if String(d.done) == "":
				tray_doc = String(d.id)
				_refresh_all()
				return)

func _render_capital(parent: Node) -> void:
	var p := _panel(parent, Color("#E8E0C8"), 6, Color("#C88A60"), 2, 4)
	var v := _vbox(p, 8)
	_eyebrow(v, "CAPITAL POLÍTICO · FAVORES QUE PUEDES COBRAR", Color("#8A5A3A"))
	_label(v, "Se gana cada semana si tu popularidad está en 50 o más y si los partidos confían en ti (60+). También al cumplir el objetivo de la semana.", 12, MUTED, null, true)
	var pt: Dictionary = state.factions.parties
	_choice(v, "Pedir al Parlamento un crédito extraordinario (+40 M€, más deuda)", "1 acción · 3 CP", func(): _apply(state.emergency_credit()), state.pc < 3)
	_choice(v, "Plantear una cuestión de confianza (si ganas, +2 CP)", "1 acción · %d%% de éxito" % int(round(pt.trust)), func(): _apply(state.confidence_vote()))
	_choice(v, "Aprobar una ley", "1 a 3 CP · pestaña LIBRO DE LEYES", func(): desk_tab = "leyes"; _refresh_all())
	_choice(v, "Pedir un favor a una facción (+12 confianza)", "2 CP · en Reuniones", func(): _go("meetings"))

func _action_grid(parent: Node, fid: String) -> void:
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 7)
	grid.add_theme_constant_override("v_separation", 7)
	parent.add_child(grid)
	for a in state.ACTION_DEFS[fid]:
		var tag: String = state.cost_tag({"cost": a[2]})
		var b := _button(grid, "%s\n%s" % [a[1], tag if tag != "" else "sin coste"], _on_faction_action.bind(fid, a[0]), "choice", state.actions <= 0)
		b.custom_minimum_size = Vector2(0, 58)

func _on_faction_action(fid: String, aid: String) -> void:
	_apply(state.do_action(fid, aid), fid)


## Mover hilos sin salir de la negociación: llamar al detective
func _fill_enc_hilos() -> void:
	if enc_hilos == null or not is_instance_valid(enc_hilos) or enc.is_empty():
		return
	_clear(enc_hilos)
	var lab := _label(enc_hilos, "MOVER HILOS:", 11, Color("#346868"), font_head)
	lab.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var bi := _button(enc_hilos, "◉ Llamar al detective", _open_detective.bind(String(enc.fid)), "normal", enc.get("done", false))
	bi.add_theme_font_size_override("font_size", 12)
	var known := "Conoces su secreto." if state.investigated.has(enc.fid) else ("Conoces lo que les mueve." if state.profiled.has(enc.fid) else "Aún no sabes qué les mueve.")
	var kl := _label(enc_hilos, known, 11, MUTED)
	kl.size_flags_vertical = Control.SIZE_SHRINK_CENTER

## Al colgar al detective en mitad de una negociación, el trato se actualiza
func _enc_after_detective() -> void:
	if enc.is_empty() or not state.factions.has(enc.fid):
		return
	var fid: String = enc.fid
	enc.secret_known = state.investigated.has(fid)
	var ratio: float = state.floor_ratio(fid)
	enc.min_price = mini(int(enc.min_price), int(ceil(int(enc.base_price) * ratio)))
	enc.votes_ok = state.factions[fid].trust >= 45.0 and fid != "civil"
	_fill_enc_hilos()
	_update_deal_label()

func _enc_note_line(t: String) -> void:
	if enc_result and is_instance_valid(enc_result):
		enc_result.text = t
		enc_result.visible = true

func _after_enc_hilos() -> void:
	_fill_enc_hilos()
	_update_deal_label()
	_refresh_stats()
	_render_sidebar()

func _on_favor() -> void:
	_apply(state.ask_favor(selected_faction))

func _render_media() -> void:
	_banner(content, "press.png")
	var p := _panel(content, CARD)
	var v := _vbox(p, 8)
	_eyebrow(v, "COMUNICACIÓN PÚBLICA")
	_label(v, "La opinión pública también es un terreno político.", 22, INK, font_head, true)
	_label(v, "Los medios pesan sobre todo en la capital (Centro, 40% del voto).", 13, MUTED)
	var hero := _panel(v, Color("#3B3F5C"), 14, Color(0, 0, 0, 0), 0)
	var hv := _vbox(hero, 4)
	_eyebrow(hv, "EL OBSERVADOR · EDICIÓN NACIONAL", Color("#F0C8A0"))
	_label(hv, "¿Qué versión de los hechos llegará a la ciudadanía?", 20, Color("#F7F3E8"), font_head, true)
	_label(hv, "Marcos Vidal, director del medio, mantiene una línea editorial independiente.", 13, Color("#A7A9B8"), null, true)
	var m: Dictionary = state.factions.media
	var ch := _hbox(v, 8)
	_chip(ch, "Confianza %d/100" % int(round(m.trust)), Color("#F7F3E8"), INK)
	_chip(ch, "Influencia %d/100" % int(round(m.influence)), Color("#F7F3E8"), INK)
	var go := _button(v, "Convocar una rueda de prensa  ▶", _open_encounter.bind("faction", "media", ""), "primary")
	go.add_theme_font_override("font", font_head)
	go.add_theme_font_size_override("font_size", 16)
	_label(v, "Responderás a Marcos Vidal y a los periodistas con tus propias palabras.", 12, MUTED, null, true)

func _render_parliament() -> void:
	var p := _panel(content, CARD)
	var v := _vbox(p, 8)
	_eyebrow(v, "ASAMBLEA NACIONAL · 100 ESCAÑOS")
	_label(v, "La mayoría nunca está garantizada.", 22, INK, font_head)
	_label(v, "Tres partidos de la oposición, cada uno con su líder y su ideología. Si no llegas a 51 escaños, necesitarás socios: convéncelos para una coalición o un acuerdo de legislatura. Las leyes que apruebes les acercan o les alejan.", 13, MUTED, null, true)
	var seats: int = state.projected_seats()
	_eyebrow(v, "SI HOY HUBIERA ELECCIONES: %d ESCAÑOS DE 100 (MAYORÍA: 51)" % seats)
	var hemi = HemiViewScript.new()
	hemi.gov_seats = seats
	hemi.head_font = font_head
	hemi.opp_looks = [state.PARTIES.civica.look, state.PARTIES.regional.look, state.PARTIES.izquierda.look]
	for pi in 3:
		if state.pacts.has(state.PARTY_ORDER[pi]):
			hemi.partners.append(pi + 1)
	hemi.custom_minimum_size = Vector2(640, 400)
	var frame := _panel(v, Color("#F7F3E8"), 8, Color("#23213A"), 4, 6)
	var legend := _hbox(v, 14)
	legend.alignment = BoxContainer.ALIGNMENT_CENTER
	var ps: Array = hemi.party_seats()
	for i in 4:
		_chip(legend, "%s · %d" % [hemi.PARTY_NAMES[i], ps[i]], hemi.PARTY_COLORS[i], Color.WHITE)
	v.remove_child(legend)
	frame.add_child(hemi)
	v.add_child(legend)
	hemi.animate(1.2)
	_render_party_cards(v, seats)
	var pt: Dictionary = state.factions.parties
	_label(v, "Tu bancada · Portavoz: Elena Soler · Confianza %d/100 · Influencia %d/100" % [int(round(pt.trust)), int(round(pt.influence))], 13, INK, font_head)
	var go := _button(v, "Reunirte con Elena Soler en los pasillos  ▶", _open_encounter.bind("faction", "parties", ""), "primary")
	go.add_theme_font_override("font", font_body_b)
	var gd := _button(v, "Las leyes y los decretos se firman en tu Despacho  ▶", func(): _go("desk"), "gold")
	gd.add_theme_font_override("font", font_body_b)

## v1.6: tarjetas de los partidos de la oposición con su líder, ideología y afinidad
func _render_party_cards(v: Node, seats: int) -> void:
	var bloc: int = state.bloc_seats()
	var need := 51
	var bl := _panel(v, Color("#23213A"), 6, Color("#23213A"), 0, 4)
	var bh := _hbox(bl, 10)
	var bt := _label(bh, "TU BLOQUE: %d escaños propios%s = %d de 100" % [seats, (" + socios " + str(bloc - seats)) if bloc > seats else "", bloc], 15, Color.WHITE, font_head)
	bt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_chip(bh, "MAYORÍA" if bloc >= need else "FALTAN %d" % (need - bloc), Color("#346868") if bloc >= need else Color("#C8323A"), Color.WHITE)
	var ps: Dictionary = state.party_seats()
	var row := _hbox(v, 10)
	for pid in state.PARTY_ORDER:
		var P: Dictionary = state.PARTIES[pid]
		var col := Color(String(P.color))
		var card := _panel(row, Color("#F7F3E8"), 8, col, 3, 4)
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var cv := _vbox(card, 5)
		var top := _hbox(cv, 8)
		var bust = PartyBust.new(P.look, 64.0, col.lightened(0.6))
		top.add_child(PixelFrame.new(bust, 2))
		var nv := _vbox(top, 2)
		nv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_label(nv, String(P.name).to_upper(), 12, col.darkened(0.25), font_head)
		_label(nv, String(P.leader), 16, INK, font_head)
		_label(nv, "%s · %d escaños" % [String(P.ideology), int(ps[pid])], 11, MUTED, null, true)
		var aff: float = float(state.party_aff.get(pid, 0))
		var ar := _hbox(cv, 6)
		_label(ar, "Afinidad", 11, MUTED, font_head)
		var bar := ProgressBar.new()
		bar.max_value = 100
		bar.value = aff
		bar.show_percentage = false
		bar.custom_minimum_size = Vector2(0, 12)
		bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		var fill := _style(Color("#346868") if aff >= 60 else (Color("#E8B84A") if aff >= 45 else Color("#C8323A")), 6)
		bar.add_theme_stylebox_override("fill", fill)
		bar.add_theme_stylebox_override("background", _style(Color("#E8E0C8"), 6))
		ar.add_child(bar)
		_label(ar, str(int(aff)), 12, INK, font_head)
		if state.pacts.has(pid):
			_chip(cv, "PACTO: " + String(state.PACT_NAMES[state.pacts[pid]]).to_upper(), Color("#E8B84A"), INK)
		else:
			var can := "coalición" if aff >= 60 else ("acuerdo de legislatura" if aff >= 45 else ("apoyo puntual" if aff >= 30 else "nada por ahora"))
			_label(cv, "Hoy aceptaría: " + can, 11, Color("#8A5A3A"), font_head, true)
		_label(cv, "«%s»" % String(P.goal), 11, INK, null, true)
		_label(cv, "Quiere: " + state.party_text(pid).get_slice(". Quiere: ", 1), 10, MUTED, null, true)
		var b := _button(cv, "Negociar con %s  ▶" % String(P.leader).split(" ")[0], _open_encounter.bind("party", pid, ""), "primary")
		b.add_theme_font_override("font", font_body_b)

func _fx_tags(rel: Dictionary) -> String:
	var up: Array = []
	var dn: Array = []
	for fid in rel:
		(up if int(rel[fid]) > 0 else dn).append(state.FACTION_DEFS[fid].short)
	var out: Array = []
	if not up.is_empty():
		out.append("Gusta a: " + ", ".join(up))
	if not dn.is_empty():
		out.append("Enfada a: " + ", ".join(dn))
	return " · ".join(out)

func _render_laws(parent: Node) -> void:
	var p := _panel(parent, Color("#E8E0C8"), 6, Color("#C88A60"), 2, 4)
	var v := _vbox(p, 8)
	_eyebrow(v, "LIBRO DE LEYES · %d EN VIGOR" % state.laws.size(), Color("#8A5A3A"))
	_label(v, "Las leyes se quedan hasta las elecciones.", 20, INK, font_head)
	_label(v, "Cada ley cuesta capital político y 1 acción, y el Parlamento solo tramita una por semana. Al aprobarla, unas facciones se alegran y otras se enfadan; después actúa sola cada semana (lo verás en el parte). No se pueden derogar: piénsalo bien.", 12, MUTED, null, true)
	if float(state.factions.parties.trust) < 35:
		_label(v, "Los partidos desconfían de ti: cada ley cuesta 1 CP más.", 12, Color("#7A4A30"), font_head, true)
	var g := GridContainer.new()
	g.columns = 2
	g.add_theme_constant_override("h_separation", 10)
	g.add_theme_constant_override("v_separation", 10)
	v.add_child(g)
	for id in state.LAW_ORDER:
		var L: Dictionary = state.LAWS[id]
		var on: bool = state.laws.has(id)
		var card := _panel(g, Color("#F7F3E8") if on else Color("#F7F3E8"), 6, Color("#346868") if on else Color("#D2C4A0"), 2)
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var cv := _vbox(card, 4)
		var hr := _hbox(cv, 6)
		var t := _label(hr, String(L.name), 14, INK, font_head, true)
		t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		if on:
			_chip(hr, "EN VIGOR", Color("#346868"), Color.WHITE)
		else:
			_chip(hr, "%d CP" % state.law_cost(id), Color("#F0C8A0"), INK)
		_label(cv, String(L.desc), 11, MUTED, null, true)
		_label(cv, _fx_tags(L.rel), 11, Color("#8A5A3A"), null, true)
		if not on:
			var blk: String = state.law_block(id)
			var b := _button(cv, "Votar la ley  ▶" if blk == "" else blk, func(): _on_law(id), "gold" if blk == "" else "normal", blk != "")
			b.add_theme_font_size_override("font_size", 12)

func _on_law(id: String) -> void:
	var res: Dictionary = state.pass_law(id)
	if res.get("ok", false):
		audio.play("stamp", -4.0)
		audio.play("applause", -10.0)
	_apply(res)

## v2.2: decretos explicados en tarjetas: qué hace, qué pasa HOY, qué pasa LA SEMANA QUE VIENE y cuándo conviene
func _render_decrees(parent: Node) -> void:
	var p := _panel(parent, Color("#3B3F5C"), 6, Color(0, 0, 0, 0), 0, 4)
	var v := _vbox(p, 10)
	_eyebrow(v, "DECRETOS DEL PRESIDENTE", Color("#F0C8A0"))
	_label(v, "Una firma tuya y el país cambia hoy mismo.", 24, Color("#F7F3E8"), font_head, true)
	var rules := HFlowContainer.new()
	rules.add_theme_constant_override("h_separation", 8)
	rules.add_theme_constant_override("v_separation", 8)
	v.add_child(rules)
	var used: bool = state.decree_week == state.week
	for rt in ["1 decreto por semana" + (" (ya firmado)" if used else " (te queda 1)"), "No gasta acciones", "Efecto HOY + consecuencia LA SEMANA QUE VIENE", "Luego descansa %d semanas" % state.DECREE_WAIT]:
		var rp := _panel(rules, Color("#23213A"), 99, Color("#F0C8A0"), 1)
		_sb(rp).content_margin_left = 12
		_sb(rp).content_margin_right = 12
		_sb(rp).content_margin_top = 4
		_sb(rp).content_margin_bottom = 4
		_label(rp, rt, 17, Color("#F7F3E8"))
	_label(v, "Verde = te ayuda. Rojo = te perjudica. La estrella marca lo que le conviene al país ahora mismo.", 17, Color("#C8CADB"), null, true)
	var g := GridContainer.new()
	g.columns = 2
	g.add_theme_constant_override("h_separation", 12)
	g.add_theme_constant_override("v_separation", 12)
	v.add_child(g)
	for id in state.DECREE_ORDER:
		_decree_card(g, id)

func _decree_card(parent: Node, id: String) -> void:
	var D: Dictionary = state.DECREES[id]
	var blk: String = state.decree_block(id)
	var fit: String = state.decree_fit(id)
	var cost := int(D.cost)
	var card := _panel(parent, PAPER, 6, Color("#E8B84A") if (fit != "" and blk == "") else Color("#D2C4A0"), 3 if (fit != "" and blk == "") else 2, 3)
	card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var cv := _vbox(card, 6)
	var hr := _hbox(cv, 8)
	var t := _label(hr, String(D.name), 16, INK, font_head, true)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_chip(hr, ("%d M€" % cost) if cost > 0 else "GRATIS", Color("#F0C8A0") if cost > 0 else Color("#C8E6C0"), INK)
	_label(cv, String(D.what), 18, INK, null, true)
	if fit != "":
		var fp := _panel(cv, Color("#FFF1C2"), 4, Color(0, 0, 0, 0), 0)
		_label(fp, "★ Te conviene: " + fit + ".", 17, Color("#6E4A12"), null, true)
	_label(cv, "HOY", 16, Color("#346868"), font_head)
	_effect_flow(cv, state.effect_chips(D.now, cost))
	var later: Dictionary = D.later
	_label(cv, "LA SEMANA QUE VIENE", 16, Color("#8A5A3A"), font_head)
	_effect_flow(cv, state.effect_chips(later))
	_label(cv, "«%s»" % String(later.get("text", "")), 17, MUTED, null, true)
	var wh := String(D.when)
	_label(cv, "Conviene cuando " + wh.substr(0, 1).to_lower() + wh.substr(1), 17, Color("#3B3F5C"), null, true)
	var b := _button(cv, "Firmar decreto" if blk == "" else blk, func(): _on_decree(id), "gold" if blk == "" else "normal", blk != "")
	b.add_theme_font_size_override("font_size", 16)

## Fila de efectos en verde (bueno) o rojo (malo)
func _effect_flow(parent: Node, chips: Array) -> void:
	var fl := HFlowContainer.new()
	fl.add_theme_constant_override("h_separation", 6)
	fl.add_theme_constant_override("v_separation", 6)
	parent.add_child(fl)
	if chips.is_empty():
		_label(fl, "Nada", 17, MUTED)
	for c in chips:
		var good: bool = c[1]
		var cp := _panel(fl, Color("#D8EED2") if good else Color("#F6D4D0"), 4, Color("#3F7A52") if good else Color("#C8323A"), 2)
		_sb(cp).content_margin_left = 8
		_sb(cp).content_margin_right = 8
		_sb(cp).content_margin_top = 2
		_sb(cp).content_margin_bottom = 2
		_label(cp, ("▲ " if good else "▼ ") + String(c[0]), 17, Color("#24502F") if good else Color("#7A1C22"))

func _on_decree(id: String) -> void:
	var res: Dictionary = state.issue_decree(id)
	if res.get("ok", false):
		audio.play("stamp", -3.0)
		var D: Dictionary = state.DECREES[id]
		res["msg"] = "Decreto firmado: %s. La semana que viene: %s." % [String(D.name), String(D.later.get("text", "")).to_lower()]
	_apply(res)

func _render_final() -> void:
	var lost: bool = not state.defeat.is_empty() or not state.result.get("win", false)
	var p := _panel(content, Color("#F7F3E8") if lost else Color("#F7F3E8"), 14)
	var v := _vbox(p, 10)
	if not state.defeat.is_empty():
		_eyebrow(v, "FIN DEL GOBIERNO · SEMANA %d" % state.week, RED)
		var ph := _hbox(v)
		ph.alignment = BoxContainer.ALIGNMENT_CENTER
		_portrait(ph, "president", "shock", 120, true)
		_label(v, String(state.defeat.title).to_upper(), 30, RED, font_head).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_label(v, state.defeat.text, 15, INK, null, true).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_label(v, state.legacy_line(), 18, TEAL, null, true).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	else:
		var r: Dictionary = state.result
		if r.win:
			_scene(v, "sports_event", 170)
		_eyebrow(v, "NOCHE ELECTORAL")
		var ph2 := _hbox(v)
		ph2.alignment = BoxContainer.ALIGNMENT_CENTER
		_portrait(ph2, "president", "happy" if r.win else "angry", 120, true)
		_label(v, "%d / 100" % int(r.seats), 44, INK, font_head).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		var hemi = HemiViewScript.new()
		hemi.gov_seats = int(r.seats)
		hemi.head_font = font_head
		hemi.custom_minimum_size = Vector2(640, 400)
		v.add_child(hemi)
		hemi.animate(2.5)
		_label(v, ("VICTORIA" if r.win else "DERROTA") + ": %d de 100 escaños" % int(r.seats), 24, TEAL if r.win else RED, font_head).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_label(v, r.verdict, 15, INK, null, true).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_label(v, "Así te recordará Valdoria: " + state.legacy_line(), 18, TEAL, null, true).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		var g := GridContainer.new()
		g.columns = 3
		g.add_theme_constant_override("h_separation", 10)
		v.add_child(g)
		for x in r.res:
			var sc := _panel(g, CARD, 12)
			sc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			var sv := _vbox(sc, 0)
			_label(sv, "%s · %d escaños en juego" % [x.r, int(x.total)], 11, MUTED)
			_label(sv, "%d%% → %d" % [int(round(x.vote)), int(x.seats)], 20, INK, font_head)
	var g2 := GridContainer.new()
	g2.columns = 3
	g2.add_theme_constant_override("h_separation", 10)
	g2.add_theme_constant_override("v_separation", 10)
	v.add_child(g2)
	for item in [["Popularidad", "%d%%" % int(round(state.popularity()))], ["Tesoro", "%d M€" % int(round(state.treasury))], ["Capital político", "%d CP" % state.pc], ["Estabilidad", str(int(round(state.metrics.stability)))], ["Corrupción", str(int(round(state.metrics.corruption)))], ["Deuda", str(int(round(state.metrics.debt)))]]:
		var sc2 := _panel(g2, CARD, 12)
		sc2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var sv2 := _vbox(sc2, 0)
		_label(sv2, item[0], 11, MUTED)
		_label(sv2, item[1], 20, INK, font_head)
	var bh := _hbox(v)
	bh.alignment = BoxContainer.ALIGNMENT_CENTER
	_button(bh, "Iniciar otra partida", _on_new_game, "primary")

func _render_sidebar() -> void:
	if desk_px.get_parent() == sidebar:
		sidebar.remove_child(desk_px)
	_clear(sidebar)
	var head := _hbox(sidebar, 6)
	var ht := _label(head, "MESA", 16, Color("#E8E0C8"), font_head)
	ht.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var pending := 0
	var e: Dictionary = state.emergency
	if not e.is_empty() and not e.resolved:
		pending += 1
	if not state.resolved:
		pending += 1
	_chip(head, ("%d PENDIENTE" if pending == 1 else "%d PENDIENTES") % pending, Color("#C8323A") if pending > 0 else Color("#346868"), Color.WHITE)
	# Agenda: puntos de acción
	var ag := _panel(sidebar, Color("#E8E0C8"), 4, Color("#F0C8A0"), 2)
	var agh := _hbox(ag, 6)
	var agl := _label(agh, "Acciones esta semana", 12, INK, font_head)
	agl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	for i in state.ACTIONS:
		var pip := ColorRect.new()
		pip.custom_minimum_size = Vector2(16, 16)
		pip.color = GOLD if i < state.actions else Color("#E8E0C8")
		agh.add_child(pip)
	if state.over:
		return
	# La mesa: carpetas, cartas, avisos de llamada y notas que se apilan
	sidebar.add_child(desk_px)
	desk.set_items(_desk_items(), state.urgent_call(), _phone_badge())
	# Ordenador del despacho (los números ya no están a la vista)
	var cp := _panel(sidebar, SCR, 4, Color("#346868"), 2)
	_sb(cp).set_content_margin_all(10)
	var cv := _vbox(cp, 6)
	_mono(cv, "▣ ORDENADOR DEL DESPACHO", 12, UP, true)
	var fresh := _pc_new()
	_mono(cv, "Hay cifras nuevas sin revisar." if fresh else "Indicadores, sondeos, facciones y el parte semanal.", 11, AMBER if fresh else PH, false, true)
	_button(cv, "Encender el ordenador", _go.bind("computer"), "normal")
	# Titulares recientes
	var hp := _panel(sidebar, Color("#E8E0C8"), 4, Color("#F0C8A0"), 2)
	var hv := _vbox(hp, 4)
	_label(hv, "ÚLTIMOS TITULARES", 11, Color("#8A5A3A"), font_head)
	for i in min(4, state.history.size()):
		_label(hv, "· " + String(state.history[i]).split(" ⟶ ")[0], 11, INK, null, true)

func _goto_faction(fid: String) -> void:
	selected_faction = fid
	_go("meetings")

func _on_card_input(ev: InputEvent, cb: Callable) -> void:
	if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
		cb.call()

func _on_dim_input(ev: InputEvent) -> void:
	if ev is InputEventMouseButton and ev.pressed:
		_close_case()

## Tarjeta de petición con aspecto de titular de periódico
func _headline_card(title: String, sub: String, icon_id: String, status: String, done: bool, accent: Color, cb: Callable) -> void:
	var card := _panel(sidebar, Color("#E8E0C8") if not done else Color("#E8E0C8"), 4, Color("#4A2C22"), 2, 3)
	card.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	card.gui_input.connect(_on_card_input.bind(cb))
	var v := _vbox(card, 4)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var top := _hbox(v, 6)
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ic = IconViewScript.new(icon_id, 24)
	top.add_child(PixelFrame.new(ic, 2))
	var rule := ColorRect.new()
	rule.color = accent
	rule.custom_minimum_size = Vector2(0, 3)
	rule.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	rule.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	rule.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top.add_child(rule)
	var tl := _label(v, title.to_upper(), 17, INK if not done else MUTED, font_head, true)
	tl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sl := _label(v, sub, 11, Color("#4A2C22"), null, true)
	sl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var line := ColorRect.new()
	line.color = Color("#4A2C22")
	line.custom_minimum_size = Vector2(0, 1)
	line.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(line)
	var st := _label(v, status, 11, TEAL if done else Color("#6E1F2E"), font_head, true)
	st.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if not done:
		var tw := card.create_tween().set_loops(3)
		tw.tween_property(card, "modulate", Color(1.05, 1.02, 0.95), 0.9)
		tw.tween_property(card, "modulate", Color.WHITE, 0.9)

func _render_reports() -> void:
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	content.add_child(grid)
	var sidebar_r := grid
	var vp := _panel(sidebar_r, CARD)
	vp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var vv := _vbox(vp, 4)
	_eyebrow(vv, "INTENCIÓN DE VOTO")
	for r in state.REGIONS:
		var hr := _hbox(vv)
		var l := _label(hr, "%s (%d%%)" % [r, int(state.region_defs[r].population)], 12)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_label(hr, "%d%%" % int(round(state.regions[r].support)), 12, INK, font_head)
		_bar(vv, state.regions[r].support, TEAL if state.regions[r].support >= 50 else GOLD, 5)
	var fp := _panel(sidebar_r, CARD)
	fp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var fv := _vbox(fp, 4)
	_eyebrow(fv, "CONFIANZA · INFLUENCIA")
	for fid in state.FACTION_ORDER:
		var f: Dictionary = state.factions[fid]
		var hr2 := _hbox(fv, 6)
		_portrait(hr2, fid, state.mood_of(fid), 26)
		var l2 := _label(hr2, state.FACTION_DEFS[fid].name, 12)
		l2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_label(hr2, "%d%% · %d" % [int(round(f.trust)), int(round(f.influence))], 12, INK, font_head)
		_bar(fv, f.trust, RED if f.trust < 35 else TEAL, 5)
	var ip := _panel(sidebar_r, CARD)
	ip.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var iv := _vbox(ip, 4)
	_eyebrow(iv, "INDICADORES")
	for k in ["economy", "employment", "security", "corruption", "debt"]:
		var bad: bool = k == "corruption" or k == "debt"
		var hr3 := _hbox(iv)
		var l3 := _label(hr3, state.METRIC_NAMES[k] + (" (alto = malo)" if bad else ""), 12)
		l3.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_label(hr3, str(int(round(state.metrics[k]))), 12, INK, font_head)
		_bar(iv, state.metrics[k], RED if bad else BLUE, 5)
	var hp := _panel(sidebar_r, SAND)
	hp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var hv := _vbox(hp, 6)
	_eyebrow(hv, "ÚLTIMOS ACONTECIMIENTOS")
	for i in min(6, state.history.size()):
		_label(hv, state.history[i], 11, MUTED, null, true)

# =============== Acciones ===============
func _go(p: String) -> void:
	if p == "computer" and page != "computer":
		audio.play("boot", -4.0)
	page = p
	_refresh_all()

func _apply(res: Dictionary, fid: String = "") -> void:
	if not res.get("ok", false):
		_toast(res.get("msg", ""))
		_refresh_all()
		return
	_toast(String(res.get("msg", "")).left(170) + "\nLas cifras, en el ordenador y en el parte de fin de semana.")
	if fid != "" and res.has("line"):
		_chat(fid, res.msg)
	_refresh_all()

func _on_event(i: int) -> void:
	_close_case()
	_apply(state.resolve_event(i))

func _on_emergency(i: int) -> void:
	_close_case()
	_apply(state.resolve_emergency(i))

func _on_next_week() -> void:
	_close_case()
	enc = {}
	var was_over: bool = state.over
	var balance: int = state.next_week()
	page = "office"
	_refresh_all()
	if was_over:
		return
	if state.over:
		_show_report(Callable())
		if state.result.get("win", false):
			_coins(next_btn, 14)
	else:
		_show_report(_show_newspaper.bind(balance))
	if state.urgent_call():
		audio.play("phone", -4.0)
	if state.over and state.result.get("win", false):
		audio.play("applause", -2.0)

func _on_new_game() -> void:
	state.new_game()
	week_tre = {}
	chat = {}
	page = "office"
	prev_snap = {}
	last_page = ""
	_refresh_all()
	# v2.7: antes del primer periódico, ¿quién eres?
	id_sel = {"name": "", "origin": state.ORIGIN_ORDER[randi() % state.ORIGIN_ORDER.size()], "secret": state.SECRET_ORDER[randi() % state.SECRET_ORDER.size()]}
	_show_identity()

# =============== v2.7: ¿Quién eres? ===============
var id_sel: Dictionary = {}
var id_root: Control = null
var id_name: LineEdit = null

func _show_identity() -> void:
	if id_name != null and is_instance_valid(id_name):
		id_sel.name = id_name.text
	if id_root != null and is_instance_valid(id_root):
		id_root.queue_free()
	var root := Control.new()
	id_root = root
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(root)
	var bgc := ColorRect.new()
	bgc.color = Color("#141018", 0.94)
	bgc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(bgc)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(center)
	var card := _panel(center, Color("#23213A"), 0, Color("#E8B84A"), 4, 0)
	_sb(card).set_content_margin_all(26)
	card.custom_minimum_size = Vector2(1060, 0)
	var v := _vbox(card, 12)
	var t := _label(v, "¿QUIÉN ERES?", 40, Color("#F7F3E8"), font_head)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var sub := _label(v, "Antes de gobernar Valdoria: tu nombre, de dónde vienes y lo que nadie sabe de ti.", 17, Color("#E8E0C8"), null, true)
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var nh := _hbox(v, 12)
	_label(nh, "Tu nombre:", 18, Color("#E8B84A"), font_head)
	id_name = LineEdit.new()
	id_name.text = String(id_sel.get("name", ""))
	id_name.placeholder_text = "Presidente (escribe tu nombre si quieres)"
	id_name.max_length = 30
	id_name.custom_minimum_size = Vector2(420, 40)
	var ist := _style(Color("#F7F3E8"), 8, Color("#E8B84A"), 2)
	ist.content_margin_left = 10
	id_name.add_theme_stylebox_override("normal", ist)
	id_name.add_theme_stylebox_override("focus", ist)
	id_name.add_theme_color_override("font_color", INK)
	id_name.add_theme_font_size_override("font_size", 18)
	id_name.add_theme_font_override("font", font_body)
	nh.add_child(id_name)
	_label(v, "DE DÓNDE VIENES", 18, Color("#E8B84A"), font_head)
	var oh := _hbox(v, 8)
	for o in state.ORIGIN_ORDER:
		var b := _button(oh, String(state.ORIGINS[o].name), func(): id_sel.origin = o; _show_identity(), "gold" if o == id_sel.origin else "ghost")
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.add_theme_font_size_override("font_size", 17)
	var od: Dictionary = state.ORIGINS[id_sel.origin]
	var ob := _panel(v, Color("#141018"), 0, Color("#3B3F5C"), 2, 0)
	_sb(ob).set_content_margin_all(12)
	var ov := _vbox(ob, 4)
	_label(ov, String(od.desc), 18, Color("#F7F3E8"), null, true)
	_label(ov, "Te da: " + String(od.gain), 17, Color("#7FBF6A"), null, true)
	_label(ov, "Te cuesta: " + String(od.cost), 17, Color("#E07A3A"), null, true)
	var fr := String(od.friend)
	_label(ov, ("Vieja amistad: %s (%s). Podrás pedirle un favor una vez." % [String(state.FACTION_DEFS[fr].leader), String(od.bond)]) if fr != "" else "Sin viejas amistades, pero conoces el secreto de las Redes desde el primer día.", 17, Color("#8CC4E0"), null, true)
	_label(v, "LO QUE NADIE SABE", 18, Color("#E8B84A"), font_head)
	var sh := _hbox(v, 8)
	for k in state.SECRET_ORDER:
		var b2 := _button(sh, String(state.OWN_SECRETS[k].name), func(): id_sel.secret = k; _show_identity(), "gold" if k == id_sel.secret else "ghost")
		b2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b2.add_theme_font_size_override("font_size", 17)
	var sd: Dictionary = state.OWN_SECRETS[id_sel.secret]
	var sb2 := _panel(v, Color("#141018"), 0, Color("#3B3F5C"), 2, 0)
	_sb(sb2).set_content_margin_all(12)
	var sv := _vbox(sb2, 4)
	_label(sv, "Tu secreto: %s." % _cap(String(sd.text)), 18, Color("#F7F3E8"), null, true)
	_label(sv, "Si sale a la luz: " + String(sd.hit) + ". Si lo confiesas tú, duele la mitad.", 17, Color("#E07A3A"), null, true)
	var tip := _label(v, "Tu fama (Palabra, Mano, Limpieza y Cercanía) se forma sola con lo que hagas y digas. Con fama de cumplir te aceptarán promesas; con fama de duro, amenazas.", 17, Color("#E8E0C8"), null, true)
	tip.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var bh := _hbox(v, 12)
	bh.alignment = BoxContainer.ALIGNMENT_CENTER
	_button(bh, "EMPEZAR EL MANDATO", _identity_done, "primary").add_theme_font_size_override("font_size", 20)

func _identity_done() -> void:
	var nm: String = id_name.text if id_name != null and is_instance_valid(id_name) else ""
	state.set_identity(nm, String(id_sel.origin), String(id_sel.secret))
	if id_root != null and is_instance_valid(id_root):
		var r := id_root
		var tw := r.create_tween()
		tw.tween_property(r, "modulate:a", 0.0, 0.4)
		tw.tween_callback(r.queue_free)
	id_root = null
	id_name = null
	prev_snap = {}
	_refresh_all()
	_show_newspaper(0)

func _on_save() -> void:
	_toast("Partida guardada" if state.save_game() else "No se pudo guardar la partida")

func _on_load() -> void:
	if state.load_game():
		week_tre = {}
		chat = {}
		prev_snap = {}
		last_page = ""
		_refresh_all()
		_toast("Partida cargada")
	else:
		_toast("No hay partida guardada válida")

func _chat(fid: String, text: String, player: bool = false) -> void:
	if not chat.has(fid):
		chat[fid] = []
	chat[fid].append({"text": text, "player": player})
	if chat[fid].size() > 10:
		chat[fid] = chat[fid].slice(-10)


# =============== Encuentros: cada asunto en su lugar ===============
func _open_encounter(kind: String, fid: String, from_room: String = "") -> void:
	if state.over:
		return
	_close_case()
	var loc := ""
	if kind == "event":
		if state.resolved:
			_toast("El acontecimiento de esta semana ya está resuelto.")
			return
		var pl: Array = Enc.place_for_event(state.event, false)
		loc = pl[0]
		fid = pl[1]
	elif kind == "emergency":
		if state.emergency.is_empty() or state.emergency.resolved:
			_toast("La emergencia ya está atendida.")
			return
		var pl2: Array = Enc.place_for_event(state.emergency, true)
		loc = pl2[0]
		fid = pl2[1]
	elif kind == "party":
		loc = "parliament"
	else:
		loc = Enc.FACTION_PLACE.get(fid, "press")
	enc = {"kind": kind, "fid": fid, "loc": loc, "history": [], "turns": 0, "done": false, "req": -1, "emotion": "neutral"}
	if kind == "emergency":
		audio.play("alert", -12.0)
	Enc.setup_deal(state, enc)
	if fid == "media" and state.fame_label("limpieza") == "Comprador":
		state.talk_effect("media", -2)
	var go_in := func():
		_build_encounter()
		page = "encounter"
		_refresh_all()
	if from_room != "" and page == "office" and building_px.get_parent() == content:
		var c: Vector2 = building.room_center(from_room)
		building_px.pivot_offset = c
		var tw := building_px.create_tween()
		tw.tween_property(building_px, "scale", Vector2(2.4, 2.4), 0.55).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
		tw.tween_callback(func(): _travel_card(loc, go_in))
	else:
		_travel_card(loc, go_in)

## Cortinilla con el nombre del lugar mientras cambia la escena
func _travel_card(loc: String, then: Callable) -> void:
	# v1.8: transición en cuadrícula de píxeles con el nombre del lugar
	var wipe := GridWipe.new()
	overlay.add_child(wipe)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.modulate.a = 0.0
	overlay.add_child(center)
	var v := _vbox(center, 6)
	var info: Array = Enc.LOCATIONS.get(loc, ["SEDE CENTRAL", "Partido por Valdoria"])
	var t1 := _label(v, info[0], 40, Color("#E8E0C8"), font_head)
	t1.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var t2 := _label(v, info[1], 16, Color("#E8B84A"))
	t2.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var tw := wipe.create_tween()
	tw.tween_property(wipe, "progress", 1.0, 0.35)
	tw.tween_callback(func():
		building_px.scale = Vector2.ONE
		then.call()
		center.modulate.a = 1.0)
	tw.tween_interval(0.6)
	tw.tween_callback(func():
		center.modulate.a = 0.0
		wipe.from_start = false)
	tw.tween_property(wipe, "progress", 0.0, 0.35)
	tw.tween_callback(func():
		wipe.queue_free()
		center.queue_free())

func _build_encounter() -> void:
	if enc.is_empty():
		return
	if enc_root != null and is_instance_valid(enc_root):
		if enc_root.get_parent():
			enc_root.get_parent().remove_child(enc_root)
		enc_root.queue_free()
	var ch: Dictionary = Enc.character(state, enc.fid)
	enc_root = VBoxContainer.new()
	enc_root.add_theme_constant_override("separation", 8)
	enc_root.size_flags_vertical = Control.SIZE_EXPAND_FILL
	# cabecera del lugar
	var head := _panel(enc_root, INK, 10, Color(0, 0, 0, 0), 0)
	_sb(head).content_margin_top = 6
	_sb(head).content_margin_bottom = 6
	var hh := _hbox(head, 10)
	var info: Array = Enc.LOCATIONS[enc.loc]
	var hv := _vbox(hh, 0)
	hv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_label(hv, info[0], 18, Color("#E8E0C8"), font_head)
	var what := "Reunión"
	match enc.kind:
		"event": what = String(state.event.title)
		"emergency": what = String(state.emergency.title)
	_label(hv, info[1] + " · " + what, 11, Color("#A7A9B8"))
	# v2.5: el rótulo de la IA es un botón que abre el panel de Ollama
	enc_ai_btn = _button(hh, "", _open_ai_dialog, "ok" if ai_adapter.is_configured() else "gold")
	enc_ai_btn.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	enc_ai_btn.tooltip_text = "Elegir el motor y el modelo de IA de los personajes"
	_update_enc_ai_btn()
	if ai_adapter.ollama_problem():
		_toast("Ollama no está en marcha: %s responderá en modo sin conexión." % ch.leader, 4.0)
	_button(hh, "Volver a la sede", _leave_encounter, "ghost")
	# escena
	var frame := _panel(enc_root, INK, 6, INK, 3, 4)
	_sb(frame).set_content_margin_all(0)
	frame.size_flags_vertical = Control.SIZE_EXPAND_FILL
	loc_view = LocationViewScript.new()
	loc_view.loc = enc.loc
	loc_view.head_font = font_head
	loc_view.body_font = font_body
	loc_view.look = (state.PARTIES[enc.fid].look as Dictionary).duplicate() if state.PARTIES.has(enc.fid) else People.LEADERS.get(enc.fid, Enc.CIVIL_LOOK)
	loc_view.name_tag = "%s · %s" % [ch.leader, ch.role]
	loc_view.size_flags_vertical = Control.SIZE_EXPAND_FILL
	loc_view.custom_minimum_size = Vector2(0, max(300.0, content_scroll.size.y - 230.0))
	frame.add_child(PixelFrame.new(loc_view, 3))
	# ficha del personaje y entrada de texto
	var bottom := _panel(enc_root, Color("#E8E0C8"), 8, Color("#4A2C22"), 2)
	var bv := _vbox(bottom, 6)
	var row := _hbox(bv, 10)
	enc_portrait = Control.new()
	enc_portrait.custom_minimum_size = Vector2(56, 56)
	row.add_child(enc_portrait)
	var nv := _vbox(row, 1)
	nv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var nh := _hbox(nv, 8)
	enc_name = _label(nh, ch.leader, 15, INK, font_head)
	enc_emo = _chip(nh, "SERENO", Color("#F7F3E8"), Color("#8A5A3A"))
	var stake := ""
	match enc.kind:
		"event": stake = "Cerrar el asunto cuesta 1 acción."
		"emergency": stake = "La emergencia no gasta acciones, pero sí dinero."
		_: stake = "Cerrar un trato gasta 1 acción. El tono también cuenta."
	var hint := "Escribe lo que quieras: aceptar, rechazar, ofrecer menos dinero, pedir sus votos a cambio, ofrecer compensaciones materiales o pagar con deuda. "
	if enc.kind == "party":
		hint = "%s · %s. Escribe lo que quieras: firmar, pedir que rebaje lo que exige, ofrecer dinero o cargos a cambio, o proponer otro pacto (coalición, acuerdo de legislatura o apoyo puntual). Habla de lo que le importa a su ideología. " % [String(state.PARTIES[enc.fid].name), String(state.PARTIES[enc.fid].ideology)]
	hint += _identity_hint() + " "
	enc_note = _label(nv, hint + stake, 11, Color("#4A2C22"), null, true)
	var dp := _panel(bv, Color("#F7F3E8"), 6, GOLD, 2)
	_sb(dp).content_margin_top = 5
	_sb(dp).content_margin_bottom = 5
	enc_deal = _label(dp, "", 13, INK, font_head, true)
	_update_deal_label()
	if state.factions.has(enc.fid) and enc.kind != "emergency":
		enc_hilos = _hbox(bv, 6)
		_fill_enc_hilos()
	enc_result = _label(bv, "", 12, TEAL, font_head, true)
	enc_result.visible = false
	var ih := _hbox(bv, 8)
	enc_input = LineEdit.new()
	enc_input.placeholder_text = "Ej.: «Te doy 20 millones», «tiene mi palabra», «o se atiene a las consecuencias», «¿te acuerdas de…?»"
	enc_input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	enc_input.custom_minimum_size = Vector2(0, 40)
	enc_input.max_length = 600
	var ist := _style(Color("#F7F3E8"), 8, Color("#4A2C22"), 2)
	ist.content_margin_top = 8
	ist.content_margin_bottom = 8
	enc_input.add_theme_stylebox_override("normal", ist)
	var ist2 := _style(Color("#F7F3E8"), 8, BLUE, 3)
	ist2.content_margin_top = 8
	ist2.content_margin_bottom = 8
	enc_input.add_theme_stylebox_override("focus", ist2)
	enc_input.add_theme_color_override("font_color", INK)
	enc_input.add_theme_color_override("font_placeholder_color", Color("#8A5A3A"))
	enc_input.add_theme_font_size_override("font_size", 15)
	enc_input.set("keep_editing_on_text_submit", true)
	enc_input.text_submitted.connect(func(_t): _enc_submit())
	enc_input.text_changed.connect(func(_t): audio.key())
	ih.add_child(enc_input)
	enc_send = _button(ih, "Responder  ➤", _enc_submit, "primary")
	_enc_set_emotion("neutral")
	# el personaje abre la conversación
	var opener: String = Enc.opener(state, enc)
	var emo0 := "neutral"
	var tr: float = state.factions[enc.fid].trust if state.factions.has(enc.fid) else 50.0
	if enc.kind == "emergency":
		emo0 = "sorprendido" if state.emergency.get("positive", false) else "irritado"
	elif tr >= 60:
		emo0 = "satisfecho"
	elif tr < 35:
		emo0 = "irritado"
	elif enc.fid == "criminal":
		emo0 = "desconfiado"
	var start := get_tree().create_timer(1.3)
	# v2.6: Ollama lee ya las reglas y la ficha del personaje mientras el jugador escribe
	if ai_adapter.backend == "ollama":
		ai_adapter.preload_chat(Enc.chat_preload(state, enc))
	start.timeout.connect(func():
		if not enc.is_empty() and loc_view and is_instance_valid(loc_view):
			var first: String = opener + " " + Enc.demand_line(state, enc)
			loc_view.say(first, emo0, 2)
			_enc_set_emotion(emo0)
			enc.history.append({"who": "npc", "text": first}))
	enc_input.call_deferred("grab_focus")

func _enc_set_emotion(emo: String) -> void:
	enc.emotion = emo
	if enc_emo and is_instance_valid(enc_emo):
		enc_emo.text = Enc.EMO_LABEL.get(emo, "SERENO")
		var good := emo == "alegre" or emo == "satisfecho"
		var bad := emo == "enfadado" or emo == "irritado" or emo == "triste"
		var sb := _style(Color("#F7F3E8") if good else (Color("#F7F3E8") if bad else Color("#F7F3E8")), 99)
		sb.content_margin_top = 3
		sb.content_margin_bottom = 3
		sb.content_margin_left = 10
		sb.content_margin_right = 10
		enc_emo.add_theme_stylebox_override("normal", sb)
		enc_emo.add_theme_color_override("font_color", Color("#3F7A52") if good else (Color("#7A4A30") if bad else Color("#8A5A3A")))
	if enc_portrait and is_instance_valid(enc_portrait):
		for c in enc_portrait.get_children():
			c.queue_free()
		if state.FACTION_DEFS.has(enc.fid):
			_portrait(enc_portrait, enc.fid, Enc.EMO_PORTRAIT.get(emo, "neutral"), 56, true)
		elif state.PARTIES.has(enc.fid):
			var bust = PartyBust.new(state.PARTIES[enc.fid].look, 56.0, Color(String(state.PARTIES[enc.fid].color)).lightened(0.55))
			bust.emo = Enc.EMO_PORTRAIT.get(emo, "neutral")
			enc_portrait.add_child(PixelFrame.new(bust, 2))
		else:
			var ic = IconViewScript.new("alert", 48)
			enc_portrait.add_child(PixelFrame.new(ic, 2))

func _enc_submit() -> void:
	if enc.is_empty() or enc.done or (loc_view and loc_view.waiting):
		return
	var txt := enc_input.text.strip_edges()
	if txt.length() < 2:
		return
	enc_input.text = ""
	enc.history.append({"who": "player", "text": txt})
	enc.last_text = txt
	enc.turns = int(enc.turns) + 1
	loc_view.player_says(txt)
	enc_send.disabled = true
	if ai_adapter.is_configured():
		# v2.6: con Ollama va la conversación por mensajes (reutiliza lo ya leído)
		enc.req = ai_adapter.ask_chat(Enc.chat_messages(state, enc), Enc.build_prompt(state, enc, txt))
		enc.pending_text = txt
	else:
		var tm := get_tree().create_timer(1.6)
		tm.timeout.connect(func(): _enc_handle(Enc.offline_reply(state, enc, txt)))

func _on_ai_partial(req_id: int, text: String, emo: String) -> void:
	if req_id == ai_test_req:
		if ai_test_label and is_instance_valid(ai_test_label):
			ai_test_label.text = "«" + text + "»"
		return
	if enc.is_empty() or int(enc.get("req", -1)) != req_id or not is_instance_valid(loc_view):
		return
	var e := emo.to_lower()
	if not ["alegre", "satisfecho", "neutral", "desconfiado", "irritado", "enfadado", "sorprendido", "triste"].has(e):
		e = ""
	elif e != String(enc.get("emotion", "")):
		_enc_set_emotion(e)
	loc_view.stream(text, e)

func _on_ai_reply(req_id: int, ok: bool, text: String) -> void:
	if req_id == ai_test_req:
		_on_ai_test_reply(ok, text)
		return
	if not ok and ai_adapter.backend == "ollama" and not enc.is_empty() and int(enc.get("req", -1)) == req_id:
		_toast("Ollama no ha respondido: esta vez contesta el modo sin conexión.", 3.5)
	if enc.is_empty() or int(enc.get("req", -1)) != req_id:
		return
	var n: int = Enc.options(state, enc).size()
	var res: Dictionary = Enc.parse_ai(text, n) if ok else {}
	if res.is_empty():
		res = Enc.offline_reply(state, enc, String(enc.get("pending_text", "")))
	_enc_handle(res)
	# v2.6: si el modelo va lento en este ordenador, se sugiere uno más rápido (una vez)
	if ok and ai_adapter.backend == "ollama" and ai_adapter.last_ms > 12000 and not ai_adapter.is_fast_model() and not ai_slow_warned:
		ai_slow_warned = true
		_toast("%s ha tardado %d s. Para ir más rápido, descarga gemma3:1b en «IA de los personajes»." % [Enc.character(state, enc.fid).leader, int(ai_adapter.last_ms / 1000)], 6.0)

func _enc_handle(res: Dictionary) -> void:
	if enc.is_empty() or not is_instance_valid(loc_view):
		return
	enc_send.disabled = false
	loc_view.say(res.respuesta, res.emocion, int(res.intensidad))
	_enc_set_emotion(res.emocion)
	enc.history.append({"who": "npc", "text": res.respuesta})
	var lines: Array = []
	var td: int = state.talk_effect(enc.fid, int(res.confianza))
	var pt: Array = state.persona_talk(enc.fid, String(enc.get("last_text", ""))) if state.factions.has(enc.fid) else [0, ""]
	if int(pt[0]) != 0:
		state.talk_effect(enc.fid, int(pt[0]))
		lines.append(String(pt[1]))
	elif td != 0:
		lines.append(("A %s le ha gustado cómo le hablas." if td > 0 else "A %s le ha molestado cómo le hablas.") % Enc.character(state, enc.fid).short)
	# argumentos: convencen u ofenden a quien escucha (y a sus rivales o a todos si es en público)
	var cats: Array = Enc.detect_args(String(enc.get("last_text", "")))
	for c in res.get("argumentos", []):
		if not cats.has(c):
			cats.append(c)
	if not cats.is_empty():
		var public: bool = enc.loc == "press" or enc.loc == "tv"
		var ae: Dictionary = state.argument_effect(enc.fid, cats, public)
		var who_s: String = Enc.character(state, enc.fid).short
		if int(ae.score) >= 2:
			state.talk_effect(enc.fid, 2)
			if int(enc.get("arg_bonus", 0)) <= 0 and int(enc.base_price) > 0:
				enc.min_price = int(round(int(enc.min_price) * 0.85))
				enc.arg_bonus = 1
			lines.append("A %s le convence que hables de %s." % [who_s, ", ".join(ae.liked)])
		elif int(ae.score) <= -2:
			state.talk_effect(enc.fid, -2)
			if int(enc.get("arg_bonus", 0)) >= 0 and int(enc.base_price) > 0:
				enc.min_price = mini(int(enc.price), int(round(int(enc.min_price) * 1.12)))
				enc.arg_bonus = -1
			lines.append("A %s le ofende que hables de %s." % [who_s, ", ".join(ae.hated)])
		if not ae.echoes.is_empty():
			lines.append("Tus argumentos molestan a: %s." % ", ".join(ae.echoes))
	_enc_fame(cats)
	var out: Dictionary = Enc.resolve_intent(state, enc, res)
	if out.get("threat_failed", false):
		state.threat_used(enc.fid, false)
	if not out.close and int(enc.turns) >= Enc.MAX_TURNS:
		# se acabó la paciencia: el personaje se levanta de la mesa
		if enc.kind == "faction" or enc.kind == "party":
			lines.push_front("SIN ACUERDO: %s se levanta de la mesa." % Enc.character(state, enc.fid).leader)
			_enc_close()
			out = {"close": false}
		else:
			out = {"close": true, "opt": int(enc.reject), "deal": {}, "summary": "Sin acuerdo tras tanto rodeo. Se aplica la salida dura: %s." % Enc.options(state, enc)[int(enc.reject)].t}
	if out.get("counter", -1) >= 0:
		enc.price = int(out.counter)
		state.talk_effect(enc.fid, -1)
	if String(out.get("summary", "")) != "" and not out.close:
		lines.append(String(out.summary))
	if out.close:
		var opt: int = int(out.opt)
		state.deal = out.deal
		var r: Dictionary = {}
		match enc.kind:
			"event": r = state.resolve_event(opt)
			"emergency": r = state.resolve_emergency(opt)
			"party":
				r = state.party_pact(enc.fid, String(Enc.options(state, enc)[opt].aid))
			_:
				var o: Dictionary = Enc.options(state, enc)[opt]
				r = state.do_action(enc.fid, o.aid)
		state.deal = {}
		if r.get("ok", false) and out.get("blackmail", false):
			state.blackmail_used(enc.fid)
			state.talk_effect(enc.fid, -6)
		if r.get("ok", false) and out.get("threat", false):
			state.threat_used(enc.fid, true)
		if r.get("ok", false) and out.get("friend", false):
			state.friend_use(enc.fid)
		if r.get("ok", false):
			lines.push_front(("DECISIÓN: " if String(res.get("intencion", "")) == "rechazar" or not out.has("deal") or (out.deal as Dictionary).is_empty() else "ACUERDO: ") + String(out.summary))
			lines.append("Las consecuencias saldrán en el parte de fin de semana.")
			_enc_close()
		else:
			lines.push_front(String(r.get("msg", "No se pudo aplicar la decisión.")))
	_update_deal_label()
	if not lines.is_empty():
		enc_result.text = "\n".join(lines)
		enc_result.visible = true
	_refresh_all()

## v2.7: qué salidas te abre hoy tu fama en esta reunión
func _identity_hint() -> String:
	var bits: Array = []
	bits.append("Prometer (te creen)" if state.can_promise(enc.fid) else "Prometer (no te creen)")
	bits.append("amenazar (te temen)" if state.threat_credible(enc.fid) else "amenazar (no te temen)")
	if enc.fid == state.friend_fid() and not state.friend_used:
		bits.append("tirar de la vieja amistad (una vez)")
	return "Tu fama: " + ", ".join(bits) + "."

## v2.7: cómo hablas también forma tu fama (una vez por reunión y rasgo)
func _enc_fame(cats: Array) -> void:
	state.met_this_week = true
	var who: String = Enc.character(state, enc.fid).short
	var key: String = "reunion%d%s%s" % [state.week, enc.fid, enc.kind]
	var t := " " + String(enc.get("last_text", "")).to_lower() + " "
	var press := false
	for w in state.PRESSURE_WORDS:
		if t.contains(w):
			press = true
	var tact := false
	for w in state.TACT_WORDS:
		if t.contains(w):
			tact = true
	if press:
		state.fame_change("mano", 3, "Presionaste a %s al hablar" % who, key)
	elif tact:
		state.fame_change("mano", -2, "Hablaste con tacto a %s" % who, key)
	if cats.has("mano_dura"):
		state.fame_change("mano", 2, "Defendiste mano dura ante %s" % who, key + "arg")
	if cats.has("gestos"):
		state.fame_change("cercania", 2, "Prometiste dar la cara ante %s" % who, key)

func _enc_close() -> void:
	if enc.get("done", false):
		return
	enc.done = true
	enc_input.editable = false
	enc_input.placeholder_text = "Asunto cerrado. Vuelve a la sede cuando quieras."
	enc_send.text = "Volver a la sede"
	enc_send.pressed.disconnect(_enc_submit)
	enc_send.pressed.connect(_leave_encounter)

func _update_deal_label() -> void:
	if enc.is_empty() or not is_instance_valid(enc_deal):
		return
	var o: Dictionary = Enc.options(state, enc)[int(enc.demand)]
	var p: int = int(enc.price)
	var b: int = int(enc.base_price)
	var txt := "SOBRE LA MESA: %s · %s" % [o.t, Enc.price_text(p)]
	if String(enc.get("ask", "")) != "":
		txt = "SOBRE LA MESA: %s · A CAMBIO DE: %s" % [o.t, Enc.ask_now(state, enc)]
		if enc.get("secret_known", false):
			txt += " · Tu informe: lo cambiarían por %d M€" % int(enc.get("ask_min_cash", 0))
	elif p != b:
		txt += " (pedían %s)" % Enc.price_text(b)
	if enc.get("secret_known", false) and b > 0:
		txt += " · Tu informe: no bajan de %d M€" % int(enc.min_price)
	if enc.get("done", false):
		txt = "ASUNTO CERRADO · " + txt
	else:
		txt += " · Te quedan %d respuestas" % maxi(0, Enc.MAX_TURNS - int(enc.turns))
	enc_deal.text = txt

func _leave_encounter() -> void:
	enc = {}
	_travel_card("", func():
		if enc_root != null and is_instance_valid(enc_root):
			if enc_root.get_parent():
				enc_root.get_parent().remove_child(enc_root)
			enc_root.queue_free()
		enc_root = null
		loc_view = null
		page = "office"
		_refresh_all())

# =============== Efectos ===============
func _toast(t: String, secs: float = 2.4) -> void:
	if t == "":
		return
	toast_label.text = t
	toast_panel.reset_size()
	var vp := get_viewport_rect().size
	toast_panel.position = Vector2((vp.x - toast_panel.size.x) / 2.0, vp.y - toast_panel.size.y - 26)
	var tw := toast_panel.create_tween()
	tw.tween_property(toast_panel, "modulate:a", 1.0, 0.2)
	tw.tween_interval(secs)
	tw.tween_property(toast_panel, "modulate:a", 0.0, 0.4)

func _float_text(anchor: Control, text: String, good: bool) -> void:
	var l := _label(null, text, 22, Color("#3F7A52") if good else Color("#C8323A"), font_head)
	l.add_theme_constant_override("outline_size", 6)
	l.add_theme_color_override("font_outline_color", Color("#F7F3E8"))
	overlay.add_child(l)
	var r := anchor.get_global_rect()
	l.position = Vector2(r.position.x + r.size.x - 90, r.position.y + 18)
	var tw := l.create_tween().set_parallel()
	tw.tween_property(l, "position:y", l.position.y - 46, 1.5).set_ease(Tween.EASE_OUT)
	tw.tween_property(l, "modulate:a", 0.0, 0.6).set_delay(1.0)
	tw.chain().tween_callback(l.queue_free)

func _coins(anchor: Control, n: int = 8) -> void:
	var r := anchor.get_global_rect()
	for i in n:
		var c := _label(null, "€", 14, Color("#8A5A3A"), font_head)
		var sb := _style(Color("#E8B84A"), 99, Color("#A8703F"), 2)
		sb.set_content_margin_all(3)
		c.add_theme_stylebox_override("normal", sb)
		overlay.add_child(c)
		var y0 := r.position.y + 30
		c.position = Vector2(r.position.x + 30 + i * 16, y0)
		var tw := c.create_tween()
		tw.tween_interval(i * 0.05)
		tw.tween_property(c, "position:y", y0 - 44, 0.35).set_ease(Tween.EASE_OUT)
		tw.tween_property(c, "position:y", y0 + 30, 0.45).set_ease(Tween.EASE_IN)
		tw.parallel().tween_property(c, "modulate:a", 0.0, 0.45)
		tw.tween_callback(c.queue_free)

func _shake(strength: float = 9.0) -> void:
	var tw := create_tween()
	for i in 10:
		tw.tween_property(world, "position", Vector2(randf_range(-strength, strength), randf_range(-strength / 2, strength / 2)), 0.04)
	tw.tween_property(world, "position", Vector2.ZERO, 0.06)

func _blackout_flash() -> void:
	var r := ColorRect.new()
	r.color = Color.BLACK
	r.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	overlay.add_child(r)
	var tw := r.create_tween()
	for a in [0.92, 0.1, 0.85, 0.2, 0.9, 0.0]:
		tw.tween_property(r, "modulate:a", a, 0.12)
		tw.tween_interval(0.12)
	tw.tween_callback(r.queue_free)

# =============== Portada de periódico entre semanas ===============
func _show_newspaper(balance: int) -> void:
	audio.play("paper", -4.0)
	var dim := ColorRect.new()
	dim.color = Color(0.04, 0.07, 0.1, 0.72)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.add_child(center)
	# v1.9: periódico tramado como el boceto 07 (blanco y negro + dithering)
	var NP_INK := Color("#141018")
	var NP_SL := Color("#3B3F5C")
	var paper := _panel(center, Color("#E8E0C8"), 0, NP_INK, 4, 22)
	_sb(paper).shadow_color = Color("#141018")
	_sb(paper).shadow_size = 0
	_sb(paper).shadow_offset = Vector2(10, 10)
	paper.custom_minimum_size = Vector2(1000, 0)
	var v := _vbox(paper, 6)
	var mt := _label(v, "EL OBSERVADOR", 48, NP_INK, font_head)
	mt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	for i in 2:
		var rl := ColorRect.new()
		rl.color = NP_INK
		rl.custom_minimum_size = Vector2(0, 3)
		v.add_child(rl)
	var mast := _hbox(v)
	var ml := _label(mast, "EDICIÓN NACIONAL", 16, NP_INK, font_head)
	ml.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_label(mast, "SEMANA %d DE %d · 1,20 €" % [state.week, state.ELECTION_WEEK], 16, NP_INK, font_head)
	var rl2 := ColorRect.new()
	rl2.color = NP_INK
	rl2.custom_minimum_size = Vector2(0, 2)
	v.add_child(rl2)
	_news_week_band(v, NP_INK)
	var e: Dictionary = state.emergency
	var ev: Dictionary = state.event
	var title: String = e.title if not e.is_empty() else ev.title
	var hl := _label(v, title.to_upper(), 32 if state.last_report.get("grade", {}).is_empty() else 24, NP_INK, font_head, true)
	hl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var kicker := "SEMANA %d EN VALDORIA" % state.week
	if not e.is_empty():
		kicker = "BUENAS NOTICIAS" if e.get("positive", false) else "¡ÚLTIMA HORA!"
	var kl := _label(v, kicker, 16, NP_SL, font_head)
	kl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	# v2.7: el periódico habla de tu personaje cuando cambia tu fama
	if balance != 0 or state.week > 1:
		for fn in state.fame_news.slice(0, 1):
			var pp := _panel(v, Color("#F0C8A0"), 0, NP_INK, 3, 0)
			_sb(pp).set_content_margin_all(8)
			var pl := _label(pp, "PERFIL · " + _fame_headline(fn), 18, NP_INK, font_head, true)
			pl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var cols := _hbox(v, 12)
	var left := _vbox(cols, 6)
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var sid: String = e.id if not e.is_empty() else ev.id
	var key: String = sid if ResourceLoader.exists("res://assets/scenes/%s.png" % sid) else EVENT_SCENE.get(sid, _event_scene_field(sid))
	var phf := _panel(left, NP_INK, 0, NP_INK, 3, 0)
	_sb(phf).set_content_margin_all(3)
	phf.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	var ph := PixelRect.new(_tex("res://assets/scenes/%s.png" % key))
	ph.min_scale = 2
	ph.custom_minimum_size = Vector2(640, 200)
	phf.add_child(ph)
	_label(left, "FOTO: " + (String(ev.title) if e.is_empty() else String(e.title)).to_upper(), 16, NP_SL, font_head, true)
	_label(left, ("Además: " + ev.title) if not e.is_empty() else ev.body, 13, NP_INK, null, true)
	var vr := ColorRect.new()
	vr.color = NP_INK
	vr.custom_minimum_size = Vector2(3, 0)
	cols.add_child(vr)
	var right := _vbox(cols, 6)
	right.custom_minimum_size = Vector2(280, 0)
	var hostile := false
	for m in state.moves:
		if m.hostile:
			hostile = true
	var tag := "LA SEMANA"
	var tagc := NP_SL
	if not e.is_empty() and not e.get("positive", false):
		tag = "EMERGENCIA"
		tagc = Color("#C8323A")
	elif hostile:
		tag = "ESCÁNDALO"
		tagc = Color("#C8323A")
	var tg := _panel(right, tagc, 0, Color(0, 0, 0, 0), 0, 3)
	var tl := _label(tg, tag, 16, Color("#F7F3E8"), font_head)
	tl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var shown := 0
	for m in state.moves:
		if shown >= 3:
			break
		shown += 1
		var mh := _hbox(right, 8)
		var pf := _panel(mh, NP_INK, 0, NP_INK, 2, 0)
		_sb(pf).set_content_margin_all(2)
		pf.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		var pt := TextureRect.new()
		pt.texture = _tex("res://assets/portraits/%s_%s.png" % [m.fid, "angry" if m.hostile else "happy"])
		pt.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		pt.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pt.stretch_mode = TextureRect.STRETCH_SCALE
		pt.custom_minimum_size = Vector2(44, 48)
		pf.add_child(pt)
		var mtl := _label(mh, m.text, 13, Color("#6E1F2E") if m.hostile else NP_INK, null, true)
		mtl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if shown == 0:
		_label(right, "Sin movimientos de las facciones esta semana. La redacción vigila.", 13, NP_INK, null, true)
	var sp := Control.new()
	sp.size_flags_vertical = Control.SIZE_EXPAND_FILL
	right.add_child(sp)
	var bx := _panel(right, Color("#F7F3E8"), 0, NP_INK, 3, 4)
	var bh := _hbox(bx)
	var bl := _label(bh, "BOLSA", 16, NP_INK, font_head)
	bl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var pct := clampi(int(round(balance / 2.0)), -9, 9)
	_label(bh, ("▲ %d%%" if pct >= 0 else "▼ %d%%") % absi(pct), 16, Color("#3F7A52") if pct >= 0 else Color("#C8323A"), font_head)
	var rl3 := ColorRect.new()
	rl3.color = NP_INK
	rl3.custom_minimum_size = Vector2(0, 2)
	v.add_child(rl3)
	var foot := _hbox(v)
	var fl := _label(foot, "%d semanas para las elecciones · Las cifras, en el ordenador del despacho" % (state.ELECTION_WEEK - state.week), 12, NP_SL, null, true)
	fl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_button(foot, "Continuar →", _close_newspaper.bind(dim, e.get("id", "")), "primary")
	# Animación de entrada: el periódico gira y se acerca
	dim.modulate.a = 0.0
	await get_tree().process_frame
	if not is_instance_valid(paper):
		return
	paper.pivot_offset = paper.size / 2.0
	paper.scale = Vector2(0.2, 0.2)
	paper.rotation = deg_to_rad(-540)
	var tw := paper.create_tween().set_parallel()
	tw.tween_property(dim, "modulate:a", 1.0, 0.3)
	tw.tween_property(paper, "scale", Vector2.ONE, 0.8).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(paper, "rotation", 0.0, 0.8).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)

const FAME_HEAD := {
	"De palabra": "%s, el presidente que siempre cumple lo que promete",
	"Mentiroso": "%s ya no engaña a nadie: sus promesas no valen nada",
	"Duro": "%s, mano de hierro: nadie se atreve a llevarle la contraria",
	"Conciliador": "%s, el presidente que pacta con todos",
	"Limpio": "%s, manos limpias: rechaza sobres y favores",
	"Comprador": "%s compra voluntades: contratos, cargos y sobres",
	"Cercano": "%s, el presidente que da la cara en la calle",
	"Distante": "%s, encerrado en su despacho: el país no le ve",
}
func _fame_headline(fn: Dictionary) -> String:
	var nm := String(state.player.name)
	if String(fn.new) != "":
		return (FAME_HEAD.get(String(fn.new), "%s cambia de imagen") % nm).to_upper()
	return ("%s deja de ser «%s»" % [nm, String(fn.old)]).to_upper()

func _close_newspaper(dim: Control, eid: String) -> void:
	if dim.has_meta("closing"):
		return
	dim.set_meta("closing", true)
	var tw := dim.create_tween()
	tw.tween_property(dim, "modulate:a", 0.0, 0.4)
	tw.tween_callback(dim.queue_free)
	if eid == "earthquake" or eid == "eruption":
		_shake()
	elif eid == "blackout":
		_blackout_flash()

# =============== Pantalla de título ===============
func _show_title() -> void:
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(root)
	var bgc := ColorRect.new()
	bgc.color = Color("#141018")
	bgc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(bgc)
	var art := PixelRect.new(_tex("res://assets/pixel/despacho.png"))
	art.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	art.pivot_offset = get_viewport_rect().size / 2.0
	root.add_child(art)
	# v1.8: el fondo de pixel art se queda quieto (sin zoom) para que los píxeles no tiemblen
	var stars := Control.new()
	stars.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	stars.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(stars)
	# v1.9: portada = despacho del boceto 01; el cartel va arriba, sobre la pared
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	center.offset_top = 56
	center.offset_bottom = 470
	root.add_child(center)
	var card := _panel(center, Color("#141018", 0.9), 0, Color("#E8B84A"), 4, 0)
	_sb(card).set_content_margin_all(28)
	var v := _vbox(card, 12)
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	var t := _label(v, "EL PRECIO DEL PODER", 56, Color("#F7F3E8"), font_head)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.add_theme_constant_override("shadow_offset_x", 5)
	t.add_theme_constant_override("shadow_offset_y", 5)
	t.add_theme_color_override("font_shadow_color", RED)
	var s := _label(v, "REPÚBLICA DE VALDORIA · 12 SEMANAS PARA LAS ELECCIONES", 16, Color("#E8B84A"), font_head)
	s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var bh := _hbox(v, 12)
	bh.alignment = BoxContainer.ALIGNMENT_CENTER
	_button(bh, "Nueva partida", _title_close.bind(root, true), "gold")
	if state.has_save():
		_button(bh, "Continuar partida", _title_close.bind(root, false), "ghost")
	var tip := _label(v, "Gestiona popularidad, tesoro y capital político. Cuidado con el volcán.", 15, Color("#E8E0C8"))
	tip.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	# v2.5: estado de la IA de los personajes (Ollama) y acceso a su panel
	var ah := _hbox(v, 12)
	ah.alignment = BoxContainer.ALIGNMENT_CENTER
	ai_title_status = _label(ah, "", 17, Color("#E8E0C8"))
	_button(ah, "IA de los personajes", _open_ai_dialog, "ghost")
	_update_ai_title()
	card.modulate.a = 0.0
	card.create_tween().tween_property(card, "modulate:a", 1.0, 1.0).set_delay(0.2)

func _title_close(root: Control, new_game: bool) -> void:
	var tw := root.create_tween()
	tw.tween_property(root, "modulate:a", 0.0, 0.6)
	tw.tween_callback(root.queue_free)
	if new_game:
		_on_new_game()
	else:
		_on_load()

# =============== Ordenador del despacho ===============
func _pc_new() -> bool:
	if pc_seen.is_empty() or state.over:
		return false
	var now := _snap()
	for k in ["pop", "tre", "pc", "st"]:
		if int(pc_seen.get(k, 0)) != int(now[k]):
			return true
	return false

func _mono(parent: Node, text: String, fsize: int = 13, color: Color = PH, bold: bool = false, wrap: bool = false) -> Label:
	# v1.8: VT323 es estrecha; se agranda para que la pantalla se lea con claridad
	var l := _label(parent, text, maxi(22, int(round(fsize * 1.45))), color, font_mono, wrap)
	if bold:
		l.add_theme_constant_override("outline_size", 1)
		l.add_theme_color_override("font_outline_color", Color(color, 0.55))
	return l

func _tbar(parent: Node, pct: float, color: Color, height: int = 9) -> void:
	var back := ColorRect.new()
	back.color = Color("#143326")
	back.custom_minimum_size = Vector2(0, height)
	back.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	parent.add_child(back)
	var fill := ColorRect.new()
	fill.color = color
	fill.anchor_bottom = 1.0
	fill.anchor_right = 0.0
	back.add_child(fill)
	fill.create_tween().tween_property(fill, "anchor_right", clampf(pct / 100.0, 0, 1), 0.7).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	# marcas cada 10 %
	for i in range(1, 10):
		var tick := ColorRect.new()
		tick.color = Color(0, 0, 0, 0.25)
		tick.anchor_left = i / 10.0
		tick.anchor_right = i / 10.0
		tick.anchor_bottom = 1.0
		tick.offset_right = 1
		back.add_child(tick)

func _is_good(key: String, d: int) -> bool:
	if key == "corruption" or key == "debt":
		return d < 0
	return d > 0

func _delta_str(d: int, unit: String) -> String:
	if d == 0:
		return "= igual"
	return ("▲ +%d%s" if d > 0 else "▼ %d%s") % [d, unit]

func _week_deltas() -> Dictionary:
	var out := {}
	for x in state.diff_list(state.week_start, state.current_snap()):
		out[String(x[0])] = int(x[2])
	return out

## Fila de la pantalla: nombre, valor, cambio de la semana y barra
func _trow(parent: Node, name: String, value: String, pct: float, color: Color, key: String, deltas: Dictionary, unit: String = "") -> void:
	var h := _hbox(parent, 10)
	var nl := _mono(h, name, 13, PH)
	nl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_mono(h, value, 13, PH, true)
	var d: int = int(deltas.get(key, 0))
	var dl := _mono(h, _delta_str(d, unit), 12, PH_DIM if d == 0 else (UP if _is_good(key, d) else DOWN))
	dl.custom_minimum_size = Vector2(96, 0)
	dl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_tbar(parent, pct, color)

func _app_button(parent: Node, id: String, title: String) -> void:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	var active := id == comp_app
	b.text = ("▶ " if active else "  ") + title
	if id == "parte" and not state.last_report.is_empty():
		b.text += "  ●"
	if id == "correo" and state.unread_mail() > 0:
		b.text += "  (%d)" % state.unread_mail()
	b.add_theme_font_override("font", font_mono_b)
	b.add_theme_font_size_override("font_size", 19)
	for k in ["normal", "hover", "pressed", "disabled"]:
		var st := _style(Color("#3C8A64") if active else (Color("#143326") if k == "hover" else Color(0, 0, 0, 0)), 4, PH_DIM if active else Color("#143326"), 1)
		st.content_margin_left = 10
		st.content_margin_top = 7
		st.content_margin_bottom = 7
		b.add_theme_stylebox_override(k, st)
	for c in ["font_color", "font_hover_color", "font_pressed_color"]:
		b.add_theme_color_override(c, UP if active else PH)
	b.pressed.connect(_click)
	b.pressed.connect(_on_app.bind(id))
	parent.add_child(b)

func _on_app(id: String) -> void:
	comp_app = id
	mail_open = ""
	_refresh_all()

func _render_computer() -> void:
	var booting := last_page != "computer"
	var bezel := _panel(content, Color("#E8E0C8"), 26, Color("#D2C4A0"), 4, 8)
	_sb(bezel).set_content_margin_all(18)
	_sb(bezel).content_margin_bottom = 10
	bezel.custom_minimum_size = Vector2(0, max(420.0, content_scroll.size.y - 4.0))
	var bv := _vbox(bezel, 8)
	var screen := _panel(bv, SCR, 14, Color("#141018"), 6)
	_sb(screen).set_content_margin_all(14)
	screen.size_flags_vertical = Control.SIZE_EXPAND_FILL
	screen.clip_contents = true
	var sv := _vbox(screen, 8)
	var top := _hbox(sv, 10)
	_mono(top, "VALDOTEC/OS 3.1", 13, UP, true)
	var sp := Control.new()
	sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(sp)
	_mono(top, "SESIÓN: PRESIDENCIA · SEMANA %d/%d · %d ACCIONES" % [state.week, state.ELECTION_WEEK, state.actions], 12, PH_DIM)
	var rule := ColorRect.new()
	rule.color = Color("#143326")
	rule.custom_minimum_size = Vector2(0, 2)
	sv.add_child(rule)
	var main_h := _hbox(sv, 16)
	main_h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var apps := _vbox(main_h, 4)
	apps.custom_minimum_size = Vector2(200, 0)
	for a in APPS:
		_app_button(apps, a[0], a[1])
	var tip := _mono(apps, "\nLas cifras ya no están a la vista: este es el único sitio donde puedes comprobarlas.", 11, PH_DIM, false, true)
	tip.custom_minimum_size = Vector2(190, 0)
	var ps := ScrollContainer.new()
	ps.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ps.size_flags_vertical = Control.SIZE_EXPAND_FILL
	ps.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	main_h.add_child(ps)
	var pane := _vbox(ps, 8)
	pane.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	match comp_app:
		"resumen": _app_resumen(pane)
		"ficha": _app_ficha(pane)
		"correo": _app_correo(pane)
		"alianzas": _app_alianzas(pane)
		"indicadores": _app_indicadores(pane)
		"facciones": _app_facciones(pane)
		"sondeo": _app_sondeo(pane)
		"semana": _app_semana(pane)
		"parte": _app_parte(pane)
		_: _app_avisos(pane)
	var fx = CrtFx.new()
	screen.add_child(fx)
	var foot := _hbox(bv, 10)
	_label(foot, "VALDOTEC", 16, Color("#8A5A3A"), font_head)
	var fm := _label(foot, "TERMINAL DE GABINETE · MODELO G-12", 10, Color("#8A5A3A"))
	fm.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var sp2 := Control.new()
	sp2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	foot.add_child(sp2)
	var led := ColorRect.new()
	led.color = UP
	led.custom_minimum_size = Vector2(12, 12)
	led.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	foot.add_child(led)
	var lt := led.create_tween().set_loops(3)
	lt.tween_property(led, "modulate:a", 0.35, 0.8)
	lt.tween_property(led, "modulate:a", 1.0, 0.8)
	if booting:
		# encendido: destello blanco y el contenido aparece después
		sv.modulate.a = 0.0
		var flash := ColorRect.new()
		flash.color = Color(0.85, 1.0, 0.92, 0.9)
		flash.mouse_filter = Control.MOUSE_FILTER_IGNORE
		screen.add_child(flash)
		var tw := screen.create_tween()
		tw.tween_property(flash, "color:a", 0.0, 0.35)
		tw.tween_callback(flash.queue_free)
		tw.tween_property(sv, "modulate:a", 1.0, 0.45)

func _app_title(pane: Node, title: String, sub: String = "") -> void:
	_mono(pane, "> " + title, 18, UP, true)
	if sub != "":
		_mono(pane, sub, 11, PH_DIM, false, true)

func _app_resumen(pane: Node) -> void:
	_app_title(pane, "ESTADO DEL GOBIERNO", "Cambios desde el lunes de esta semana. Por qué ha cambiado cada cifra: PARTE SEMANAL.")
	var dl := _week_deltas()
	var g := GridContainer.new()
	g.columns = 2
	g.add_theme_constant_override("h_separation", 12)
	g.add_theme_constant_override("v_separation", 12)
	pane.add_child(g)
	var pop: float = state.popularity()
	var t: float = state.treasury
	var st: float = state.metrics.stability
	var income: int = state.weekly_income() - state.WEEKLY_EXPENSES
	var tiles := [
		["POPULARIDAD", "%d %%" % int(round(pop)), pop, "pop", "%", "GANARÍAS LAS ELECCIONES" if pop >= 50 else "PERDERÍAS LAS ELECCIONES", pop >= 50],
		["TESORO", "%d M€" % int(round(t)), (t - state.BANKRUPTCY) / (200.0 - state.BANKRUPTCY) * 100.0, "tre", " M€", "%+d M€ por semana · quiebra a %d" % [income, state.BANKRUPTCY], t >= 0],
		["CAPITAL POLÍTICO", "%d / %d" % [state.pc, state.MAX_PC], state.pc * 10.0, "pc", "", "favores que puedes cobrar", state.pc >= 2],
		["ESTABILIDAD", "%d / 100" % int(round(st)), st, "stability", "", "PAÍS EN CALMA" if st >= 50 else ("TENSIÓN EN LA CALLE" if st >= 25 else "PELIGRO DE REVUELTA"), st >= 50],
	]
	for tl in tiles:
		var tp := _panel(g, Color("#143326"), 6, Color("#3C8A64"), 2)
		tp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_sb(tp).set_content_margin_all(10)
		var tv := _vbox(tp, 4)
		var th := _hbox(tv, 6)
		var n := _mono(th, tl[0], 12, PH_DIM, true)
		n.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var d: int = int(dl.get(tl[3], 0))
		_mono(th, _delta_str(d, tl[4]), 12, PH_DIM if d == 0 else (UP if _is_good(tl[3], d) else DOWN), true)
		_mono(tv, tl[1], 30, PH, true)
		_tbar(tv, tl[2], UP if tl[6] else AMBER, 10)
		_mono(tv, tl[5], 11, PH if tl[6] else AMBER, false, true)
	_mono(pane, "Escaños proyectados: %d de 100 (mayoría: 51)" % state.projected_seats(), 13, PH)
	_mono(pane, "Elecciones en %d semanas." % (state.ELECTION_WEEK - state.week) if state.week < state.ELECTION_WEEK else "Las elecciones se celebran al cerrar esta semana.", 12, AMBER)
	_mono(pane, "\nÚLTIMOS MOVIMIENTOS", 12, PH_DIM, true)
	if state.ledger.is_empty():
		_mono(pane, "Nada todavía esta semana.", 12, PH)
	for i in range(max(0, state.ledger.size() - 4), state.ledger.size()):
		var e: Dictionary = state.ledger[i]
		var parts: Array = []
		for x in e.d:
			if String(x[0]) in ["pop", "tre", "pc", "stability"]:
				parts.append("%s %s" % [String(x[1]), _delta_str(int(x[2]), String(x[3]))])
		_mono(pane, "▸ " + String(e.cause).split(" ⟶ ")[0] + ("" if parts.is_empty() else "\n    " + " · ".join(parts)), 12, AMBER if e.who == "you" else PH, false, true)

func _app_indicadores(pane: Node) -> void:
	_app_title(pane, "INDICADORES DEL PAÍS", "Corrupción y deuda: cuanto más bajas, mejor.")
	var dl := _week_deltas()
	for k in ["stability", "economy", "employment", "security", "corruption", "debt"]:
		var bad: bool = k == "corruption" or k == "debt"
		var v: float = state.metrics[k]
		var good_level: bool = (v < 45) if bad else (v >= 50)
		_trow(pane, state.METRIC_NAMES[k] + (" (alto = malo)" if bad else ""), "%d / 100" % int(round(v)), v, UP if good_level else (DOWN if (v >= 70 if bad else v < 30) else AMBER), k, dl)

func _app_facciones(pane: Node) -> void:
	_app_title(pane, "FACCIONES", "Confianza en tu gobierno (barra) e influencia en el país.")
	var dl := _week_deltas()
	for fid in state.FACTION_ORDER:
		var f: Dictionary = state.factions[fid]
		var h := _hbox(pane, 10)
		_portrait(h, fid, state.mood_of(fid), 34)
		var v := _vbox(h, 3)
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_trow(v, state.FACTION_DEFS[fid].name, "%d %%" % int(round(f.trust)), f.trust, UP if f.trust >= 50 else (DOWN if f.trust < 35 else AMBER), "f_" + fid, dl)
		var rad := int(round(float(f.get("radical", 0))))
		_mono(v, "Influencia %d · %s · ala radical %d %%%s" % [int(round(f.influence)), "te apoya" if f.trust >= 60 else ("hostil" if f.trust < 35 else "a la espera"), rad, " · ESCINDIDA" if f.get("split", false) else (" · RIESGO DE ESCISIÓN" if rad >= 65 else "")], 11, AMBER if rad >= 65 else PH_DIM)
		if state.investigated.has(fid):
			_mono(v, "Informe: " + state.prefs_text(fid), 11, PH, false, true)

func _app_sondeo(pane: Node) -> void:
	_app_title(pane, "SONDEO POR REGIONES", "Intención de voto a tu partido. Cada región pesa según su población.")
	var dl := _week_deltas()
	for r in state.REGIONS:
		var sup: float = state.regions[r].support
		_trow(pane, "%s (%d%% del voto)" % [r, int(state.region_defs[r].population)], "%d %%" % int(round(sup)), sup, UP if sup >= 50 else AMBER, "r_" + r, dl, "%")
		_mono(pane, "  empleo %d · estabilidad %d · les preocupa %s" % [int(round(state.regions[r].employment)), int(round(state.regions[r].stability)), state.CONCERNS[state.concern(r)]], 11, PH_DIM)
	var seats: int = state.projected_seats()
	_mono(pane, "\nESCAÑOS PROYECTADOS", 12, PH_DIM, true)
	_mono(pane, "%d / 100   %s" % [seats, "MAYORÍA" if seats >= 51 else "SIN MAYORÍA"], 22, UP if seats >= 51 else DOWN, true)
	_tbar(pane, seats, UP if seats >= 51 else DOWN, 12)

func _app_semana(pane: Node) -> void:
	_app_title(pane, "MOVIMIENTOS DE ESTA SEMANA", "Lo que ha cambiado desde el lunes y por qué. Lo de fin de semana (facciones, ingresos, desgaste) se apunta al cerrarla.")
	var pg: Array = state.provisional_grade()
	_mono(pane, "NOTA PROVISIONAL DE LA SEMANA: %s · %s" % [String(pg[1]), String(pg[2]).to_upper()], 15, AMBER, true)
	_mono(pane, "Si cierras la semana así: " + String(pg[3]) + " (al cerrar aún cuentan las facciones, las leyes y el desgaste).", 13, PH_DIM, false, true)
	if state.ledger.is_empty():
		_mono(pane, "Aún no hay movimientos. Atiende asuntos en la sede o reúnete con alguien.", 13, PH)
		return
	_ledger_rows(pane, state.ledger, true)

func _app_parte(pane: Node) -> void:
	var rep: Dictionary = state.last_report
	if rep.is_empty():
		_app_title(pane, "PARTE SEMANAL")
		_mono(pane, "Todavía no hay ningún parte. La impresora saca uno cada vez que cierras una semana.", 13, PH, false, true)
		return
	_app_title(pane, "PARTE SEMANAL Nº %02d" % int(rep.week), "Copia en pantalla del último parte impreso.")
	var gr: Dictionary = rep.get("grade", {})
	if not gr.is_empty():
		_mono(pane, "NOTA DE LA SEMANA: %s · %s" % [String(gr.letter), String(gr.title).to_upper()], 15, AMBER, true)
		_mono(pane, String(gr.reward), 13, PH, false, true)
		var tp: Dictionary = rep.get("top", {})
		if not tp.is_empty():
			_mono(pane, "Tu decisión clave: " + String(tp.cause), 13, PH, false, true)
	_mono(pane, "BALANCE DE LA SEMANA", 13, AMBER, true)
	_delta_rows(pane, rep.totals, true)
	_mono(pane, "\nDETALLE", 13, AMBER, true)
	_ledger_rows(pane, rep.entries, true)
	var bh := _hbox(pane)
	_button(bh, "Imprimir otra vez", _show_report.bind(Callable()), "normal")

## v2.7: quién eres, tu fama y lo que debes
func _app_ficha(pane: Node) -> void:
	_app_title(pane, "MI FICHA · " + String(state.player.name).to_upper())
	var o: Dictionary = state.ORIGINS.get(String(state.player.origin), {})
	if not o.is_empty():
		_mono(pane, "%s. %s" % [String(o.name).to_upper(), String(o.desc)], 13, PH, false, true)
		var fr: String = state.friend_fid()
		if fr != "":
			_mono(pane, "Vieja amistad: %s · %s" % [String(state.FACTION_DEFS[fr].leader), "ya usada" if state.friend_used else "puedes pedirle un favor una vez («¿te acuerdas de…?»)"], 12, PH_DIM, false, true)
	_mono(pane, "\nTU FAMA", 12, PH_DIM, true)
	for k in state.FAME_KEYS:
		var h := _hbox(pane, 8)
		var nl := _mono(h, String(state.FAME_NAMES[k]).to_upper(), 13, PH, true)
		nl.custom_minimum_size = Vector2(150, 0)
		var lb: String = state.fame_label(k)
		var v: float = float(state.fame[k])
		var bar := _vbox(h, 0)
		bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		_tbar(bar, v, UP if v >= 50 else AMBER, 12)
		var tl := _mono(h, "%d  %s" % [int(round(v)), lb if lb != "" else "—"], 13, (UP if v >= 65 else (DOWN if v <= 35 else PH)), true)
		tl.custom_minimum_size = Vector2(230, 0)
		for e in state.fame_causes(k, 2):
			_mono(pane, "      %s%d · %s (sem. %d)" % ["+" if float(e.d) > 0 else "", int(round(float(e.d))), String(e.why), int(e.week)], 11, PH_DIM, false, true)
	_mono(pane, "Con 65 o más ganas la etiqueta buena; con 35 o menos, la mala. «De palabra»: te aceptan promesas. «Duro»: te creen las amenazas.", 11, PH_DIM, false, true)
	_mono(pane, "\nTU PALABRA DADA", 12, PH_DIM, true)
	if state.commitments.is_empty():
		_mono(pane, "No debes nada a nadie.", 12, PH)
	for i in state.commitments.size():
		var c: Dictionary = state.commitments[i]
		var ch := _hbox(pane, 8)
		var cl := _mono(ch, "▸ %s: %s · vence al acabar la semana %d" % [String(c.who), String(c.what), int(c.due)], 12, AMBER, false, true)
		cl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_button(ch, "Cumplir", _on_fulfill.bind(i), "ok")
	var sk := String(state.player.secret)
	if sk != "":
		var sd: Dictionary = state.OWN_SECRETS[sk]
		_mono(pane, "\nTU SECRETO", 12, PH_DIM, true)
		_mono(pane, _cap(String(sd.text)) + ".", 13, PH, false, true)
		match String(state.secret_state):
			"confessed": _mono(pane, "Lo confesaste. Ya no te pueden hacer daño con esto.", 12, UP, false, true)
			"revealed": _mono(pane, "Salió a la luz. Todo el país lo sabe.", 12, DOWN, false, true)
			_:
				var rh := _hbox(pane, 8)
				var rl := _mono(rh, "RIESGO DE QUE SALGA", 12, PH, true)
				rl.custom_minimum_size = Vector2(230, 0)
				var rb := _vbox(rh, 0)
				rb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
				rb.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				_tbar(rb, state.secret_heat, DOWN if state.secret_heat >= 60 else AMBER, 12)
				_mono(rh, "%d %%" % int(state.secret_heat), 13, PH, true)
				var note := "Sube cada semana, y más si los Medios desconfían de ti."
				if state.secret_state == "denied":
					note = "Lo negaste: si sale ahora, perderás además 15 de Palabra."
				elif state.secret_state == "silenced":
					note = "Compraste el silencio del periódico, pero el riesgo sigue subiendo poco a poco."
				_mono(pane, note + " Si lo confiesas tú, el golpe es la mitad y ganas Palabra.", 11, PH_DIM, false, true)
				_button(pane, "Confesarlo en público", _on_confess, "danger")

func _on_fulfill(i: int) -> void:
	var r: Dictionary = state.fulfill_commitment(i)
	_toast(String(r.get("msg", "")))
	audio.play("stamp", -6.0)
	_refresh_all()

func _on_confess() -> void:
	var r: Dictionary = state.confess_secret()
	_toast(String(r.get("msg", "")) + (" · " + String(r.diff) if String(r.get("diff", "")) != "" else ""), 4.0)
	_refresh_all()

func _app_avisos(pane: Node) -> void:
	_app_title(pane, "AVISOS Y AGENDA")
	var w: Array = state.warnings()
	if w.is_empty():
		_mono(pane, "Sin alertas graves.", 13, UP)
	for x in w:
		_mono(pane, "⚠ " + String(x), 13, AMBER, false, true)
	_mono(pane, "\nÚLTIMOS ACONTECIMIENTOS", 12, PH_DIM, true)
	for i in min(8, state.history.size()):
		_mono(pane, "· " + String(state.history[i]).split(" ⟶ ")[0], 12, PH, false, true)

## Filas de cambios [clave, nombre, delta, unidad]. screen = pantalla (verde) o papel (tinta)
func _delta_rows(parent: Node, d: Array, screen: bool, big: bool = false) -> Array:
	var out: Array = []
	if d.is_empty():
		out.append(_mono(parent, "   (sin cambios)", 12, PH_DIM if screen else Color("#6B6F86")))
		return out
	for x in d:
		var h := _hbox(parent, 6)
		var key := String(x[0])
		var dv := int(x[2])
		var main_stat: bool = key in ["pop", "tre", "pc", "stability"]
		var fs := 15 if (big and main_stat) else 13
		var nl := _mono(h, "   " + String(x[1]), fs, (PH if screen else P_INK), big and main_stat)
		nl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var good := _is_good(key, dv)
		_mono(h, _delta_str(dv, String(x[3])), fs, (UP if good else DOWN) if screen else (P_GOOD if good else P_BAD), true)
		out.append(h)
	return out

func _ledger_rows(parent: Node, entries: Array, screen: bool) -> Array:
	var out: Array = []
	for e in entries:
		var cause := String(e.cause).split(" ⟶ ")[0]
		out.append(_mono(parent, "▸ " + cause, 13, (AMBER if e.who == "you" else PH) if screen else P_INK, true, true))
		out.append_array(_delta_rows(parent, e.d, screen))
	return out

# =============== Parte semanal impreso ===============
func _paper_line(sheet: Node, band: bool) -> VBoxContainer:
	var p := _panel(sheet, Color("#F7F3E8") if band else Color("#F7F3E8"), 0, Color(0, 0, 0, 0), 0)
	_sb(p).content_margin_left = 18
	_sb(p).content_margin_right = 18
	_sb(p).content_margin_top = 3
	_sb(p).content_margin_bottom = 3
	p.visible = false
	return _vbox(p, 2)

func _show_report(then: Callable) -> void:
	var rep: Dictionary = state.last_report
	if rep.is_empty():
		if then.is_valid():
			then.call()
		return
	var dim := ColorRect.new()
	dim.color = Color(0.04, 0.07, 0.1, 0.8)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.add_child(center)
	var col := _vbox(center, 0)
	# impresora
	var printer := _panel(col, Color("#3B3F5C"), 14, Color("#141018"), 3, 8)
	printer.custom_minimum_size = Vector2(780, 0)
	_sb(printer).content_margin_left = 18
	_sb(printer).content_margin_right = 18
	var ph := _hbox(printer, 10)
	_mono(ph, "IMPRESORA DEL GABINETE", 12, Color("#A7A9B8"), true)
	var sp := Control.new()
	sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ph.add_child(sp)
	var status := _mono(ph, "IMPRIMIENDO…", 12, AMBER, true)
	var led := ColorRect.new()
	led.color = AMBER
	led.custom_minimum_size = Vector2(10, 10)
	led.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	ph.add_child(led)
	var lt := led.create_tween().set_loops(3)
	lt.tween_property(led, "modulate:a", 0.2, 0.25)
	lt.tween_property(led, "modulate:a", 1.0, 0.25)
	var slot_row := CenterContainer.new()
	col.add_child(slot_row)
	var slot := ColorRect.new()
	slot.color = Color("#141018")
	slot.custom_minimum_size = Vector2(716, 7)
	slot_row.add_child(slot)
	# papel continuo
	var paper_row := HBoxContainer.new()
	paper_row.add_theme_constant_override("separation", 0)
	paper_row.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	col.add_child(paper_row)
	var h: float = clampf(get_viewport_rect().size.y - 250.0, 300.0, 600.0)
	var ls = FeedStrip.new()
	ls.set_meta("left", true)
	ls.custom_minimum_size = Vector2(26, h)
	paper_row.add_child(ls)
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(648, h)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	paper_row.add_child(scroll)
	var rs = FeedStrip.new()
	rs.set_meta("left", false)
	rs.custom_minimum_size = Vector2(26, h)
	paper_row.add_child(rs)
	var sheet := _vbox(scroll, 0)
	sheet.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var lines: Array = []
	var band := [false]
	var nl := func() -> VBoxContainer:
		band[0] = not band[0]
		var l := _paper_line(sheet, band[0])
		lines.append(l.get_parent())
		return l
	var l0: VBoxContainer = nl.call()
	_mono(l0, "REPÚBLICA DE VALDORIA · GABINETE DE LA PRESIDENCIA", 12, P_INK, true).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var l1: VBoxContainer = nl.call()
	_mono(l1, "PARTE SEMANAL Nº %02d" % int(rep.week), 24, P_INK, true).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var l2: VBoxContainer = nl.call()
	_mono(l2, "Semana %d de %d · Documento interno · No difundir" % [int(rep.week), state.ELECTION_WEEK], 11, Color("#6B6F86")).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_report_summary(rep, nl)
	var mine: Array = []
	var world_e: Array = []
	for e in rep.entries:
		(mine if e.who == "you" else world_e).append(e)
	for sec in [["1. LO QUE HICISTE TÚ", mine, "(No tomaste ninguna decisión esta semana.)"], ["2. LO QUE PASÓ SIN TI", world_e, "(Nada que anotar.)"]]:
		var hl: VBoxContainer = nl.call()
		_mono(hl, "─────────────────────────────────────────────", 12, Color("#A7A9B8"))
		_mono(hl, sec[0], 14, Color("#6E1F2E"), true)
		if sec[1].is_empty():
			var el: VBoxContainer = nl.call()
			_mono(el, "   " + sec[2], 12, Color("#6B6F86"))
		for e in sec[1]:
			var cl: VBoxContainer = nl.call()
			_mono(cl, "▸ " + String(e.cause).split(" ⟶ ")[0], 13, P_INK, true, true)
			for x in e.d:
				var rl: VBoxContainer = nl.call()
				_delta_rows(rl, [x], false)
	var tl: VBoxContainer = nl.call()
	_mono(tl, "═════════════════════════════════════════════", 12, P_INK)
	_mono(tl, "3. BALANCE DE LA SEMANA", 14, Color("#6E1F2E"), true)
	var totals: Array = rep.totals
	var main_t: Array = []
	var rest_t: Array = []
	for x in totals:
		(main_t if String(x[0]) in ["pop", "tre", "pc", "stability"] else rest_t).append(x)
	if totals.is_empty():
		var z: VBoxContainer = nl.call()
		_mono(z, "   (sin cambios)", 12, Color("#6B6F86"))
	for x in main_t + rest_t:
		var rl2: VBoxContainer = nl.call()
		_delta_rows(rl2, [x], false, true)
	var fr: Array = rep.get("fame", [])
	if not fr.is_empty():
		var fh: VBoxContainer = nl.call()
		_mono(fh, "─────────────────────────────────────────────", 12, Color("#A7A9B8"))
		_mono(fh, "TU FAMA ESTA SEMANA", 14, Color("#6E1F2E"), true)
		for f in fr:
			var frl: VBoxContainer = nl.call()
			var lab := String(f.get("label", ""))
			_mono(frl, "   %s %s%d%s" % [String(state.FAME_NAMES[f.k]), "+" if int(f.d) > 0 else "", int(f.d), ("  → " + lab) if lab != "" else ""], 13, P_GOOD if int(f.d) > 0 else P_BAD, true)
			for w in f.get("why", []):
				_mono(frl, "      · " + String(w), 12, P_INK, false, true)
	var nx: Array = rep.get("next", [])
	if not nx.is_empty():
		var xl: VBoxContainer = nl.call()
		_mono(xl, "─────────────────────────────────────────────", 12, Color("#A7A9B8"))
		_mono(xl, "4. LO QUE LLEGA LA SEMANA QUE VIENE", 14, Color("#6E1F2E"), true)
		for t in nx:
			var xr: VBoxContainer = nl.call()
			_mono(xr, "   → " + String(t), 13, P_INK, false, true)
	var fl: VBoxContainer = nl.call()
	_mono(fl, "Situación: popularidad %d %% · tesoro %d M€ · capital %d · estabilidad %d" % [int(round(state.popularity())), int(round(state.treasury)), state.pc, int(round(state.metrics.stability))], 12, P_INK, false, true)
	_mono(fl, "Se celebran las elecciones." if state.over and state.defeat.is_empty() else ("FIN DEL GOBIERNO." if state.over else "Elecciones en %d semanas." % (state.ELECTION_WEEK - state.week)), 12, Color("#6E1F2E"), true)
	# pie con el botón
	var foot := _hbox(col, 10)
	foot.add_theme_constant_override("separation", 10)
	var fsp := Control.new()
	fsp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	foot.add_child(fsp)
	var btn := _button(foot, "Saltar impresión ⏩", Callable(), "normal")
	btn.custom_minimum_size = Vector2(260, 0)
	dim.set_meta("printing", true)
	audio.play("printer", -6.0)
	btn.pressed.connect(_report_button.bind(dim, btn, lines, scroll, status, led, paper_row, then))
	# animación: el papel sale línea a línea
	dim.modulate.a = 0.0
	var tw := dim.create_tween()
	dim.set_meta("tween", tw)
	tw.tween_property(dim, "modulate:a", 1.0, 0.25)
	for i in lines.size():
		tw.tween_callback(_print_line.bind(lines[i], scroll))
		tw.tween_interval(0.09 if i < 3 else 0.05)
	tw.tween_callback(_report_done.bind(dim, btn, status, led, paper_row, then))

const GRADE_COLORS := {"A": Color("#3F7A52"), "B": Color("#346868"), "C": Color("#6B6F86"), "D": Color("#A8703F"), "E": Color("#C8323A")}

## v2.2: cabecera del parte con la nota de la semana, la encuesta, tu decisión clave y la calle
func _report_summary(rep: Dictionary, nl: Callable) -> void:
	var gr: Dictionary = rep.get("grade", {})
	if gr.is_empty():
		return
	var letter := String(gr.letter)
	var gl: VBoxContainer = nl.call()
	_mono(gl, "═════════════════════════════════════════════", 12, P_INK)
	var gh := _hbox(gl, 14)
	var box := _panel(gh, GRADE_COLORS.get(letter, MUTED), 0, P_INK, 3)
	_sb(box).content_margin_left = 16
	_sb(box).content_margin_right = 16
	box.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var lt := _mono(box, letter, 40, Color.WHITE, true)
	lt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var gv := _vbox(gh, 2)
	gv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_mono(gv, "NOTA DE LA SEMANA", 12, Color("#6B6F86"), true)
	_mono(gv, String(gr.title).to_upper(), 17, GRADE_COLORS.get(letter, P_INK), true, true)
	_mono(gv, String(gr.reward), 12, P_INK, false, true)
	var poll: Array = rep.get("poll", [])
	if poll.size() == 2:
		var pl: VBoxContainer = nl.call()
		var dp := int(poll[1]) - int(poll[0])
		_mono(pl, "ENCUESTA: %d %% → %d %%   %s" % [int(poll[0]), int(poll[1]), _delta_str(dp, " puntos")], 15, P_GOOD if dp > 0 else (P_BAD if dp < 0 else P_INK), true)
	var tp: Dictionary = rep.get("top", {})
	if not tp.is_empty():
		var tl: VBoxContainer = nl.call()
		_mono(tl, "★ TU DECISIÓN CLAVE", 13, Color("#6E1F2E"), true)
		_mono(tl, String(tp.cause), 13, P_INK, true, true)
		_delta_rows(tl, tp.d, false)
	var wp: Dictionary = rep.get("worst", {})
	if not wp.is_empty() and String(wp.cause) != String(tp.get("cause", "")):
		var wl: VBoxContainer = nl.call()
		_mono(wl, "▼ LO QUE MÁS TE HUNDIÓ", 13, P_BAD, true)
		_mono(wl, String(wp.cause), 13, P_INK, true, true)
	var regs: Array = rep.get("regions", [])
	if not regs.is_empty():
		var rl: VBoxContainer = nl.call()
		_mono(rl, "LA CALLE", 13, Color("#6E1F2E"), true)
		for it in regs:
			var d := int(it.d)
			var mood := String(it.mood)
			_mono(rl, "   %s  %s  ·  %s" % [String(it.r).rpad(7), _delta_str(d, " % apoyo"), String(it.text) if mood != "flat" else "sin cambios notables"], 13, P_GOOD if mood == "up" else (P_BAD if mood == "down" else P_INK), mood != "flat")

## v2.2: banda del periódico con el balance de TU semana (portada sobre lo que hiciste)
func _news_week_band(v: Node, NP_INK: Color) -> void:
	var rep: Dictionary = state.last_report
	if rep.is_empty() or int(rep.get("week", 0)) != state.week - 1 or rep.get("grade", {}).is_empty():
		return
	var gr: Dictionary = rep.grade
	var letter := String(gr.letter)
	var band := _hbox(v, 14)
	var box := _panel(band, GRADE_COLORS.get(letter, MUTED), 0, NP_INK, 3, 0)
	_sb(box).content_margin_left = 14
	_sb(box).content_margin_right = 14
	box.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var bv := _vbox(box, 0)
	var nt := _label(bv, "NOTA", 16, Color.WHITE, font_head)
	nt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var lt := _label(bv, letter, 48, Color.WHITE, font_head)
	lt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var mid := _vbox(band, 4)
	mid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_label(mid, "EL BALANCE DE LA SEMANA %d · %s" % [int(rep.week), String(gr.title).to_upper()], 16, Color("#6E1F2E"), font_head, true)
	var tp: Dictionary = rep.get("top", {})
	var head := "El gobierno pasa la semana sin grandes decisiones"
	if not tp.is_empty():
		head = String(tp.cause)
	_label(mid, head, 24, NP_INK, font_head, true)
	var sub: Array = []
	for x in tp.get("d", []):
		sub.append("%s %s" % [String(x[1]), _delta_str(int(x[2]), String(x[3])).substr(2)])
	if not sub.is_empty():
		_label(mid, "Efecto: " + " · ".join(sub.slice(0, 3)), 17, Color("#3B3F5C"), null, true)
	_label(mid, String(gr.reward), 17, NP_INK, null, true)
	# encuesta y regiones
	var side := _panel(band, Color("#F7F3E8"), 0, NP_INK, 3, 0)
	side.custom_minimum_size = Vector2(250, 0)
	var sv := _vbox(side, 3)
	_label(sv, "ENCUESTA", 16, NP_INK, font_head)
	var poll: Array = rep.get("poll", [0, 0])
	var dp := int(poll[1]) - int(poll[0])
	_label(sv, "%d %%  %s" % [int(poll[1]), ("▲ +%d" % dp) if dp > 0 else (("▼ %d" % dp) if dp < 0 else "= igual")], 24, Color("#3F7A52") if dp > 0 else (Color("#C8323A") if dp < 0 else NP_INK), font_head)
	for it in rep.get("regions", []):
		var mood := String(it.mood)
		var arrow := "▲" if int(it.d) > 0 else ("▼" if int(it.d) < 0 else "=")
		var rl := _label(sv, ("%s %s" % [String(it.r), arrow]) + ("  " + String(it.get("short", "")) if mood != "flat" else ""), 17, Color("#3F7A52") if mood == "up" else (Color("#C8323A") if mood == "down" else NP_INK), null, true)
		rl.custom_minimum_size = Vector2(0, 0)
	var rl2 := ColorRect.new()
	rl2.color = NP_INK
	rl2.custom_minimum_size = Vector2(0, 2)
	v.add_child(rl2)

func _print_line(line: Control, scroll: ScrollContainer) -> void:
	if not is_instance_valid(line):
		return
	line.visible = true
	line.modulate.a = 0.0
	line.create_tween().tween_property(line, "modulate:a", 1.0, 0.12)
	_scroll_end.call_deferred(scroll)

func _scroll_end(scroll: ScrollContainer) -> void:
	await get_tree().process_frame
	if is_instance_valid(scroll):
		scroll.scroll_vertical = int(scroll.get_v_scroll_bar().max_value)

func _report_button(dim: Control, btn: Button, lines: Array, scroll: ScrollContainer, status: Label, led: ColorRect, paper_row: Control, then: Callable) -> void:
	if dim.get_meta("printing", false):
		var tw: Tween = dim.get_meta("tween")
		if tw and tw.is_valid():
			tw.kill()
		dim.modulate.a = 1.0
		for l in lines:
			if is_instance_valid(l):
				l.visible = true
				l.modulate.a = 1.0
		_scroll_end.call_deferred(scroll)
		_report_done(dim, btn, status, led, paper_row, then)
		return
	if dim.has_meta("closing"):
		return
	dim.set_meta("closing", true)
	var t2 := dim.create_tween()
	t2.tween_property(dim, "modulate:a", 0.0, 0.3)
	t2.tween_callback(dim.queue_free)
	if then.is_valid():
		t2.tween_callback(then)

func _report_done(dim: Control, btn: Button, status: Label, led: ColorRect, paper_row: Control, then: Callable) -> void:
	if not dim.get_meta("printing", false):
		return
	dim.set_meta("printing", false)
	status.text = "LISTO"
	status.add_theme_color_override("font_color", UP)
	led.color = UP
	btn.text = ("Archivar y leer la prensa  →" if then.is_valid() else "Archivar  →")
	var sc: Node = paper_row.get_child(1) if is_instance_valid(paper_row) else null
	if sc is ScrollContainer:
		_scroll_end.call_deferred(sc)
	# sello
	var stamp := _mono(null, "ARCHIVADO", 26, Color("#C8323A"), true)
	var sb := _style(Color(0, 0, 0, 0), 6, Color("#C8323A"), 4)
	sb.set_content_margin_all(8)
	stamp.add_theme_stylebox_override("normal", sb)
	dim.add_child(stamp)
	await get_tree().process_frame
	if not is_instance_valid(stamp) or not is_instance_valid(paper_row):
		return
	var r := paper_row.get_global_rect()
	stamp.reset_size()
	stamp.pivot_offset = stamp.size / 2.0
	stamp.position = Vector2(r.position.x + r.size.x * 0.5 - stamp.size.x / 2.0, r.end.y - stamp.size.y - 75)
	stamp.rotation = deg_to_rad(-12)
	stamp.scale = Vector2(2.2, 2.2)
	stamp.modulate.a = 0.0
	var tw := stamp.create_tween().set_parallel()
	tw.tween_property(stamp, "scale", Vector2.ONE, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(stamp, "modulate:a", 0.85, 0.2)
	audio.play("stamp", -2.0)
	var gl := String(state.last_report.get("grade", {}).get("letter", ""))
	if gl == "A" or gl == "B":
		audio.play("applause", -8.0 if gl == "B" else -4.0)


# =============== Correo y alianzas ===============
func _app_correo(pane: Node) -> void:
	if mail_open != "":
		for m in state.inbox:
			if String(m.id) == mail_open:
				m.read = true
				var tag: Array = MAIL_TAG.get(String(m.kind), ["CORREO", PH])
				var back := _hbox(pane)
				var bb := _button(back, "← Bandeja de entrada", _open_mail.bind(""), "ghost")
				bb.add_theme_font_override("font", font_mono_b)
				bb.add_theme_font_size_override("font_size", 19)
				_mono(pane, "[%s]  %s" % [tag[0], m.subject], 16, tag[1], true, true)
				_mono(pane, "De: %s · semana %d" % [m.from, int(m.week)], 11, PH_DIM)
				var rule := ColorRect.new()
				rule.color = Color("#143326")
				rule.custom_minimum_size = Vector2(0, 1)
				pane.add_child(rule)
				_mono(pane, String(m.body), 13, PH, false, true)
				if String(m.kind) == "encuesta" and int(m.week) == state.week:
					for r in state.REGIONS:
						var sup: float = state.regions[r].support
						_mono(pane, r, 11, PH_DIM)
						_tbar(pane, sup, UP if sup >= 50 else AMBER)
				pc_badge.visible = _pc_new() or state.unread_mail() > 0
				return
		mail_open = ""
	_app_title(pane, "CORREO", "Encuestas, filtraciones, informes y memorandos del gabinete. Pulsa uno para abrirlo.")
	if state.inbox.is_empty():
		_mono(pane, "Bandeja vacía.", 13, PH)
	for m in state.inbox:
		var tag2: Array = MAIL_TAG.get(String(m.kind), ["CORREO", PH])
		var unread: bool = not m.get("read", false)
		var b := Button.new()
		b.focus_mode = Control.FOCUS_NONE
		b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.clip_text = true
		b.text = "%s [%s] %s  ·  %s · sem %d" % ["●" if unread else " ", tag2[0], m.subject, String(m.from).split(" · ")[0], int(m.week)]
		b.add_theme_font_override("font", font_mono_b if unread else font_mono)
		b.add_theme_font_size_override("font_size", 18)
		for k in ["normal", "hover", "pressed"]:
			var st := _style(Color("#143326") if k == "hover" else Color(0, 0, 0, 0), 4, Color("#143326"), 1)
			st.content_margin_left = 8
			st.content_margin_top = 6
			st.content_margin_bottom = 6
			b.add_theme_stylebox_override(k, st)
		for c in ["font_color", "font_hover_color", "font_pressed_color"]:
			b.add_theme_color_override(c, tag2[1] if unread else PH_DIM)
		b.pressed.connect(_open_mail.bind(String(m.id)))
		pane.add_child(b)

func _open_mail(id: String) -> void:
	mail_open = id
	_refresh_all()

func _app_alianzas(pane: Node) -> void:
	_app_title(pane, "TABLERO DE ALIANZAS", "Antes de una votación, mira con quién cuentas de verdad.")
	for fid in state.FACTION_ORDER:
		var f: Dictionary = state.factions[fid]
		var h := _hbox(pane, 10)
		_portrait(h, fid, state.mood_of(fid), 30)
		var v := _vbox(h, 2)
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var top := _hbox(v, 8)
		var nl := _mono(top, state.FACTION_DEFS[fid].name, 13, PH, true)
		nl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var post := "ALIADO" if f.trust >= 60 else ("HOSTIL" if f.trust < 35 else "INDECISO")
		_mono(top, post, 12, UP if post == "ALIADO" else (DOWN if post == "HOSTIL" else AMBER), true)
		_tbar(v, f.influence, Color("#8CC4E0"), 6)
		var rel: Array = []
		if state.RIVALS.has(fid):
			rel.append("rival: " + state.FACTION_DEFS[state.RIVALS[fid]].short)
		var al: Array = []
		for a in state.ALLIES.get(fid, []):
			al.append(state.FACTION_DEFS[a].short)
		rel.append("le escuchan: " + ", ".join(al))
		rel.append("radicales %d %%" % int(round(float(f.get("radical", 0)))))
		_mono(v, "peso %d · %s" % [int(round(f.influence)), " · ".join(rel)], 11, PH_DIM, false, true)
	var seats: int = state.projected_seats()
	var pt: float = state.factions.parties.trust
	var partner := int(round((100 - seats) * clampf((pt - 30.0) / 70.0, 0.0, 1.0) * 0.7))
	var total := seats + partner
	_mono(pane, "\nSI HOY SE VOTARA EN EL PARLAMENTO", 12, AMBER, true)
	_mono(pane, "Tu grupo: %d · socios de Elena Soler: %d · total: %d de 100 (hacen falta 51)" % [seats, partner, total], 13, UP if total >= 51 else DOWN, true, true)
	_tbar(pane, total, UP if total >= 51 else DOWN, 12)
	_mono(pane, "Cuestión de confianza: la ganarías con un %d %% de probabilidad." % int(round(pt)), 12, PH)


# =============== Mesa del despacho y teléfono ===============
func _desk_items() -> Array:
	var out: Array = []
	var e: Dictionary = state.emergency
	if not e.is_empty():
		var positive: bool = e.get("positive", false)
		var where: String = "TODO EL PAÍS" if e.region == "all" else "REGIÓN " + String(e.region).to_upper()
		out.append({"id": "emergency", "kind": "folder", "color": Color("#8CC4E0") if positive else Color("#C88A60"),
			"tag": ("OPORTUNIDAD · " if positive else "IMPREVISTO · ") + where, "title": String(e.title),
			"sub": "Sin coste de acción · decide antes de cerrar la semana", "done": e.resolved, "stamp": "ATENDIDA",
			"urgent": not positive and not e.resolved})
	var tp: int = state.tray_pending()
	if tp > 0:
		out.append({"id": "tray", "kind": "folder", "color": Color("#D2C4A0"), "tag": "BANDEJA DE FIRMAS", "title": "%d expedientes esperan tu sello" % tp,
			"sub": "Sin coste de acción · el Tribunal de Cuentas revisa al cerrar la semana"})
	if not state.goal.is_empty():
		var met: bool = state.goal_met()
		out.append({"id": "goal", "kind": "letter", "tag": "OBJETIVO", "title": String(state.goal.text),
			"sub": "¡Conseguido! Al cerrar la semana: +1 CP" if met else "Premio: +1 punto de capital político"})
	var evd: Dictionary = state.event
	if not evd.is_empty():
		out.append({"id": "event", "kind": "folder", "color": Color("#E8B84A"), "tag": "ACONTECIMIENTO · SEMANA %d" % state.week,
			"title": String(evd.title), "sub": "Cuesta 1 acción · %d respuestas posibles" % evd.choices.size(), "done": state.resolved, "stamp": "RESUELTO"})
	for pr in state.promises:
		var fid: String = pr.fid
		out.append({"id": "promise_" + fid, "kind": "letter", "tag": "PROMESA", "title": "A %s: %s" % [state.FACTION_DEFS[fid].short, String(pr.text)],
			"sub": "Vence en la semana %d" % int(pr.due), "urgent": int(pr.due) <= state.week})
	for ci in state.commitments.size():
		var cm: Dictionary = state.commitments[ci]
		out.append({"id": "commit_%d" % ci, "kind": "letter", "tag": "COMPROMISO · TU PALABRA", "title": "A %s: %s" % [String(cm.who), String(cm.what)],
			"sub": "Cúmplelo antes de acabar la semana %d (clic para cumplir)" % int(cm.due), "urgent": int(cm.due) <= state.week})
	var n := 0
	for i in state.texts.size():
		var tx: Dictionary = state.texts[i]
		if int(tx.week) != state.week or tx.get("urgent", false):
			continue
		out.append({"id": ("txtf_%s" % String(tx.fid)) if tx.has("fid") else ("txt_%d" % i), "kind": "slip", "title": String(tx.from).split(" · ")[0], "sub": String(tx.text)})
		n += 1
		if n >= 2:
			break
	var ws: Array = state.warnings()
	for i in min(3, ws.size()):
		out.append({"id": "warn_%d" % i, "kind": "note", "title": String(ws[i])})
	return out

func _phone_badge() -> int:
	if phone_seen_week >= state.week:
		return 0
	var n := 0
	for tx in state.texts:
		if int(tx.week) == state.week:
			n += 1
	return n

func _on_desk_item(id: String) -> void:
	audio.play("paper", -8.0)
	if id == "emergency":
		_open_encounter("emergency", "", "")
	elif id == "event":
		_open_encounter("event", "", "")
	elif id.begins_with("promise_"):
		_goto_faction(id.substr(8))
	elif id.begins_with("commit_"):
		comp_app = "ficha"
		_go("computer")
	elif id.begins_with("txtf_"):
		_goto_faction(id.substr(5))
	elif id.begins_with("txt_"):
		_open_phone()
	elif id == "tray":
		desk_tab = "firmas"
		_go("desk")
	elif id == "goal":
		var gk := String(state.goal.get("kind", ""))
		if gk == "law":
			desk_tab = "leyes"
			_go("desk")
		elif gk == "trust":
			_goto_faction(String(state.goal.fid))
		elif gk == "concern":
			selected_region = String(state.goal.r)
			_go("map")
		else:
			comp_app = "resumen"
			_go("computer")
	elif id.begins_with("warn_"):
		comp_app = "avisos"
		_go("computer")

func _close_phone() -> void:
	if phone_root != null and is_instance_valid(phone_root):
		phone_root.queue_free()
	phone_root = null

func _open_phone() -> void:
	_close_phone()
	audio.play("notify", -6.0)
	phone_seen_week = state.week
	phone_root = Control.new()
	phone_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(phone_root)
	var dim := ColorRect.new()
	dim.color = Color(0.04, 0.07, 0.1, 0.55)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.gui_input.connect(func(ev): if ev is InputEventMouseButton and ev.pressed: _close_phone())
	phone_root.add_child(dim)
	var vp := get_viewport_rect().size
	var body := _panel(phone_root, Color("#141018"), 34, Color("#3B3F5C"), 3, 12)
	_sb(body).set_content_margin_all(12)
	var ph_h: float = min(640.0, vp.y - 60.0)
	body.custom_minimum_size = Vector2(340, ph_h)
	body.size = Vector2(340, ph_h)
	body.position = Vector2(vp.x - 400.0, vp.y + 10.0)
	var v := _vbox(body, 8)
	# Altavoz y barra de estado
	var notch := _hbox(v, 6)
	notch.alignment = BoxContainer.ALIGNMENT_CENTER
	var spk := ColorRect.new()
	spk.color = Color("#23213A")
	spk.custom_minimum_size = Vector2(70, 6)
	notch.add_child(spk)
	var screen := _panel(v, Color("#F7F3E8"), 22, Color(0, 0, 0, 0), 0)
	screen.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_sb(screen).set_content_margin_all(0)
	var sv := _vbox(screen, 0)
	var bar := _panel(sv, Color("#3B3F5C"), 0, Color(0, 0, 0, 0), 0)
	_sb(bar).corner_radius_top_left = 22
	_sb(bar).corner_radius_top_right = 22
	_sb(bar).content_margin_top = 10
	_sb(bar).content_margin_bottom = 10
	_sb(bar).content_margin_left = 16
	_sb(bar).content_margin_right = 12
	var bh := _hbox(bar, 6)
	var bt := _label(bh, "MENSAJES · GABINETE", 13, Color.WHITE, font_head)
	bt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_label(bh, "SEM %d  ▮▮▮" % state.week, 11, Color("#A7A9B8"), font_head)
	# Llamada urgente
	if state.urgent_call():
		var call := _panel(sv, Color("#C8323A"), 0, Color(0, 0, 0, 0), 0)
		_sb(call).set_content_margin_all(12)
		var cv := _vbox(call, 6)
		_label(cv, "☎  LLAMADA ENTRANTE", 12, Color("#E8E0C8"), font_head)
		_label(cv, "Inés Ferrer · Protección Civil", 16, Color.WHITE, font_head)
		_label(cv, "«%s». Necesita órdenes ya." % String(state.emergency.title), 12, Color("#F7F3E8"), null, true)
		var ch := _hbox(cv, 8)
		_button(ch, "Atender", func():
			_close_phone()
			_open_encounter("emergency", "", ""), "gold")
		_button(ch, "Luego", _close_phone, "ghost")
		var tw := call.create_tween().set_loops(3)
		tw.tween_property(call, "modulate", Color(1.12, 1.0, 1.0), 0.45)
		tw.tween_property(call, "modulate", Color.WHITE, 0.45)
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sv.add_child(sc)
	var mv := VBoxContainer.new()
	mv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	mv.add_theme_constant_override("separation", 8)
	var mm := MarginContainer.new()
	mm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	for side in ["left", "right", "top", "bottom"]:
		mm.add_theme_constant_override("margin_" + side, 10)
	sc.add_child(mm)
	mm.add_child(mv)
	if state.texts.is_empty():
		_label(mv, "Sin mensajes.", 12, MUTED)
	var last_week := -1
	for tx in state.texts:
		if int(tx.week) != last_week:
			last_week = int(tx.week)
			var d := _label(mv, "— SEMANA %d —" % last_week, 10, MUTED, font_head)
			d.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		var urgent: bool = tx.get("urgent", false)
		var bub := _panel(mv, Color("#F7F3E8") if urgent else Color.WHITE, 14, Color("#E8E0C8") if urgent else Color("#F7F3E8"), 1)
		_sb(bub).corner_radius_top_left = 3
		_sb(bub).content_margin_top = 7
		_sb(bub).content_margin_bottom = 7
		var bv := _vbox(bub, 2)
		_label(bv, String(tx.from), 11, RED if urgent else BLUE, font_head, true)
		_label(bv, String(tx.text), 12, INK, null, true)
	var foot := _hbox(v, 6)
	foot.alignment = BoxContainer.ALIGNMENT_CENTER
	_button(foot, "Guardar el móvil", _close_phone, "ghost")
	var tw2 := body.create_tween()
	tw2.tween_property(body, "position:y", vp.y - ph_h - 30.0, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_refresh_sidebar_only()

func _refresh_sidebar_only() -> void:
	if desk and is_instance_valid(desk):
		desk.set_items(_desk_items(), state.urgent_call(), _phone_badge())


# =============== Videollamada con el detective ===============
var det_root: Control
var det_view
var det_log: VBoxContainer
var det_scroll: ScrollContainer
var det_input: LineEdit
var det_quote: Label
var det_jobs: HBoxContainer
var det_fid := ""
var det_frow: HBoxContainer
var det: Dictionary = {}

const DET_FACTION_WORDS := {"unions": ["sindica", "trabajador", "reyes"], "business": ["patronal", "empresari", "montes", "empresas"], "media": ["medios", "prensa", "periodis", "vidal", "redes sociales"], "parties": ["partido", "diputad", "soler", "coalici"], "criminal": ["crimin", "mafia", "contraband", "puerto", "redes criminales"]}
const DET_JOB_WORDS := {"secreto": ["secreto", "trapos", "sucio", "chantaj", "escándalo", "escandalo", "pruebas", "dossier", "a fondo", "esconden"], "perfil": ["investig", "averigu", "qué les mueve", "que les mueve", "qué quieren", "que quieren", "perfil", "informe", "conocer", "sondear"], "interceder": ["interced", "aliado", "hable bien", "mediar", "media por", "convenc", "intermedi", "recomiend"], "enfrentar": ["enfrent", "rival", "azuz", "divid", "debilit", "hundir", "pelear", "contra ellos", "contra su"]}

func _open_detective(fid: String) -> void:
	if state.over:
		return
	_close_detective()
	det_fid = fid if state.factions.has(fid) else selected_faction
	det = {"job": "", "price": 0, "turns": 0}
	audio.play("phone", -8.0)
	det_root = Control.new()
	det_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(det_root)
	var dim := ColorRect.new()
	dim.color = Color(0.03, 0.05, 0.08, 0.82)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	det_root.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	det_root.add_child(center)
	var vp := get_viewport_rect().size
	var lap := _panel(center, Color("#141018"), 14, Color("#3B3F5C"), 3, 12)
	_sb(lap).set_content_margin_all(12)
	lap.custom_minimum_size = Vector2(minf(1100.0, vp.x - 60.0), minf(760.0, vp.y - 40.0))
	var v := _vbox(lap, 8)
	# barra de la aplicación de vídeo
	var top := _hbox(v, 8)
	var dot := _label(top, "●", 13, Color("#C8323A"), font_head)
	dot.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var tt := _label(top, "LÍNEA SEGURA · %s, %s" % [state.DETECTIVE.name, state.DETECTIVE.role.to_lower()], 13, Color("#F7F3E8"), font_head)
	tt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_button(top, "Colgar  ✕", _close_detective, "ghost")
	var row := _hbox(v, 10)
	row.size_flags_vertical = Control.SIZE_EXPAND_FILL
	# vídeo
	det_view = DetectiveViewScript.new()
	det_view.head_font = font_head
	det_view.body_font = font_body
	det_view.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	det_view.size_flags_vertical = Control.SIZE_EXPAND_FILL
	det_view.size_flags_stretch_ratio = 1.5
	row.add_child(PixelFrame.new(det_view, 3))
	# chat y encargos
	var side := _panel(row, Color("#F7F3E8"), 10, Color(0, 0, 0, 0), 0)
	side.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var sv := _vbox(side, 8)
	_label(sv, "ENCARGO SOBRE", 11, MUTED, font_head)
	det_frow = _hbox(sv, 4)
	_det_fill_factions()
	det_scroll = ScrollContainer.new()
	det_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	det_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sv.add_child(det_scroll)
	det_log = VBoxContainer.new()
	det_log.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	det_log.add_theme_constant_override("separation", 6)
	det_scroll.add_child(det_log)
	var qp := _panel(sv, Color("#F7F3E8"), 6, GOLD, 2)
	_sb(qp).content_margin_top = 5
	_sb(qp).content_margin_bottom = 5
	det_quote = _label(qp, "", 13, INK, font_head, true)
	# encargos rápidos
	_label(sv, "PÍDELE (o escríbelo con tus palabras)", 11, MUTED, font_head)
	det_jobs = HBoxContainer.new()
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	sv.add_child(grid)
	for j in ["perfil", "secreto", "interceder", "enfrentar"]:
		var jb := _button(grid, state.DET_JOBS[j], _det_request.bind(j), "normal")
		jb.add_theme_font_size_override("font_size", 12)
		jb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var ih := _hbox(sv, 6)
	det_input = LineEdit.new()
	det_input.placeholder_text = "«Averigua qué quiere la patronal», «te doy 5», «hecho», «no»…"
	det_input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	det_input.custom_minimum_size = Vector2(0, 38)
	det_input.add_theme_color_override("font_color", INK)
	det_input.add_theme_stylebox_override("normal", _style(Color("#F7F3E8"), 8, Color("#4A2C22"), 2))
	det_input.set("keep_editing_on_text_submit", true)
	det_input.text_submitted.connect(func(_t): _det_submit())
	det_input.text_changed.connect(func(_t): audio.key())
	ih.add_child(det_input)
	_button(ih, "Enviar  ➤", _det_submit, "primary")
	lap.modulate.a = 0.0
	lap.create_tween().tween_property(lap, "modulate:a", 1.0, 0.35)
	_det_update_quote()
	var first := "Presidente. Línea segura, hable tranquilo. ¿Qué necesita saber de %s? Puedo averiguar qué les mueve, buscar sus trapos sucios, conseguir que un aliado hable bien de usted o enfrentarles con su rival. Cada cosa tiene su precio." % state.FACTION_DEFS[det_fid].short
	get_tree().create_timer(0.9).timeout.connect(func():
		if det_log != null and is_instance_valid(det_log) and det_log.get_child_count() == 0:
			_det_say(first, "neutral"))
	det_input.call_deferred("grab_focus")

func _close_detective() -> void:
	if det_root != null and is_instance_valid(det_root):
		det_root.queue_free()
		det_root = null
		_refresh_all()
		_enc_after_detective()

func _det_pick(fid: String) -> void:
	if fid == det_fid:
		return
	det_fid = fid
	det.job = ""
	_det_fill_factions()
	_det_update_quote()
	_det_say("Entendido, hablamos de %s. ¿Qué necesita?" % state.FACTION_DEFS[fid].short, "neutral")

func _det_fill_factions() -> void:
	if det_frow == null or not is_instance_valid(det_frow):
		return
	_clear(det_frow)
	for f in state.FACTION_ORDER:
		var fb := _button(det_frow, state.FACTION_DEFS[f].short, _det_pick.bind(f), "gold" if f == det_fid else "normal")
		fb.add_theme_font_size_override("font_size", 11)
		fb.size_flags_horizontal = Control.SIZE_EXPAND_FILL

func _det_line(who: String, text: String) -> void:
	if det_log == null or not is_instance_valid(det_log):
		return
	var me := who == "me"
	var bub := _panel(det_log, Color("#F7F3E8") if me else Color.WHITE, 10, Color("#A7A9B8") if me else Color("#E8E0C8"), 1)
	_sb(bub).content_margin_top = 6
	_sb(bub).content_margin_bottom = 6
	var bv := _vbox(bub, 1)
	_label(bv, "TÚ" if me else state.DETECTIVE.name.to_upper(), 10, BLUE if me else Color("#8A5A3A"), font_head)
	_label(bv, text, 12, INK, null, true)
	_scroll_end.call_deferred(det_scroll)

func _det_say(text: String, emo: String) -> void:
	if det_view == null or not is_instance_valid(det_view):
		return
	det_view.say(text, emo)
	_det_line("det", text)

func _det_update_quote() -> void:
	if det_quote == null or not is_instance_valid(det_quote):
		return
	var f: String = state.FACTION_DEFS[det_fid].short
	if String(det.job) == "":
		det_quote.text = "Sobre %s · Elige un encargo. Te %s y tienes %d M€." % [f, "queda 1 acción" if state.actions == 1 else "quedan %d acciones" % state.actions, int(round(state.treasury))]
	else:
		det_quote.text = "PRESUPUESTO: %s sobre %s · %d M€ · 1 acción" % [state.DET_JOBS[det.job], f, int(det.price)]

func _det_request(job: String) -> void:
	_det_line("me", state.DET_JOBS[job] + " (%s)." % state.FACTION_DEFS[det_fid].short)
	_det_quote_job(job)

func _det_quote_job(job: String) -> void:
	var q: Dictionary = state.detective_quote(job, det_fid)
	if not q.get("ok", false):
		det.job = ""
		_det_say(String(q.get("why", "Eso no puedo hacerlo.")), "desconfiado")
		_det_update_quote()
		return
	det.job = job
	det.price = int(q.price)
	det.min = int(ceil(int(q.price) * 0.75))
	det.turns = 0
	var lines := {
		"perfil": "Un perfil de %s. Trabajo limpio, pocas preguntas. %s Le cobro %d millones. ¿Trato?",
		"secreto": "Trapos sucios de %s… eso es otra liga: hay que pagar a gente que no existe. %s Le cobro %d millones. ¿Trato?",
		"interceder": "Puedo mover a alguien de confianza para que hable bien de usted ante %s. %s Le cobro %d millones. ¿Trato?",
		"enfrentar": "Enfrentar a %s con su rival tiene riesgo, pero se puede hacer. %s Le cobro %d millones. ¿Trato?",
	}
	_det_say(String(lines[job]) % [state.FACTION_DEFS[det_fid].short, String(q.get("note", "")), det.price], "neutral")
	_det_update_quote()

func _det_submit() -> void:
	if det_input == null or not is_instance_valid(det_input):
		return
	var text := det_input.text.strip_edges()
	if text == "":
		return
	det_input.text = ""
	det_input.call_deferred("grab_focus")
	_det_line("me", text)
	var t := " " + text.to_lower() + " "
	for ch in [",", ".", ";", ":", "!", "¡", "?", "¿"]:
		t = t.replace(ch, " ")
	# ¿habla de otra facción?
	for f in DET_FACTION_WORDS:
		for w in DET_FACTION_WORDS[f]:
			if t.contains(w) and f != det_fid:
				det_fid = f
				det.job = ""
				_det_fill_factions()
				break
	# ¿pide un encargo?
	for j in ["secreto", "interceder", "enfrentar", "perfil"]:
		for w in DET_JOB_WORDS[j]:
			if t.contains(w):
				_det_quote_job(j)
				return
	if String(det.job) == "":
		_det_say("Al grano, presidente. Dígame qué quiere: saber qué les mueve, sus secretos, que un aliado interceda o enfrentarles con su rival. Ahora mismo hablamos de %s." % state.FACTION_DEFS[det_fid].short, "desconfiado")
		_det_update_quote()
		return
	var n := -1
	var rx := RegEx.new()
	rx.compile("\\d+")
	var m := rx.search(t)
	if m:
		n = int(m.get_string())
	var yes := false
	for w in [" sí ", " si ", " vale ", " hecho ", " trato ", " acepto ", " adelante ", " ok ", " de acuerdo ", " hágalo ", " hazlo ", " perfecto "]:
		if t.contains(w):
			yes = true
	var no := false
	for w in [" no ", "olvíd", "olvid", "déjalo", "dejalo", "demasiado caro", "ni hablar", "cancel"]:
		if t.contains(w):
			no = true
	if n >= 0 and n < int(det.price):
		det.turns = int(det.turns) + 1
		if n >= int(det.min):
			det.price = n
			_det_say("Me pilla de buenas. %d millones y no se hable más. ¿Cerramos?" % n, "satisfecho")
		elif int(det.turns) >= 3:
			det.job = ""
			_det_say("Mire, presidente, mi tiempo también cuesta. Cuando quiera pagar lo justo, me llama.", "irritado")
		else:
			var counter: int = maxi(int(det.min), int(ceil((n + int(det.price)) / 2.0)))
			det.price = counter
			_det_say("¿%d? Con eso no pago ni el café de mis fuentes. Lo dejo en %d. Última oferta." % [n, counter], "desconfiado")
		_det_update_quote()
		return
	if no and not yes:
		det.job = ""
		_det_say("Usted sabrá. Si cambia de idea, ya sabe dónde estoy.", "triste")
		_det_update_quote()
		return
	if yes or (n >= int(det.price)):
		_det_hire()
		return
	_det_say("¿Eso es un sí o un no? Son %d millones." % int(det.price), "desconfiado")

func _det_hire() -> void:
	var job: String = det.job
	var res: Dictionary = state.detective_hire(job, det_fid, int(det.price))
	det.job = ""
	if not res.get("ok", false):
		_det_say(String(res.get("msg", "No puedo hacerlo ahora.")), "desconfiado")
		_det_update_quote()
		return
	audio.play("notify", -6.0)
	var done := {
		"perfil": "Hecho. Le dejo el perfil en el correo del ordenador. Léalo antes de sentarse con ellos.",
		"secreto": "Ya lo tengo. Está en su correo, cifrado. Y presidente: si lo usa, que no se note.",
		"interceder": "Hecho. %s" % String(res.msg),
		"enfrentar": "Los papeles ya circulan. %s" % String(res.msg),
	}
	_det_say(String(done[job]), "satisfecho")
	_toast(String(res.msg))
	_det_update_quote()

# =============== v2.5: IA de los personajes (Ollama) ===============
func _on_ai_status() -> void:
	_update_ai_title()
	_update_enc_ai_btn()
	if ai_dlg_root != null and is_instance_valid(ai_dlg_root):
		_render_ai_dialog()
	if page == "meetings" and enc.is_empty():
		_render_page()
	# aviso claro (una vez por sesión) si Ollama no está disponible
	if ai_adapter.ollama_problem() and not ai_warned:
		ai_warned = true
		_toast("Ollama no está en marcha: los personajes hablarán en modo sin conexión. Mira «IA de los personajes».", 5.0)
	elif ai_adapter.backend == "ollama":
		ai_warned = false

func _update_ai_title() -> void:
	if ai_title_status == null or not is_instance_valid(ai_title_status):
		return
	var a = ai_adapter
	if a.backend == "web":
		ai_title_status.text = "IA de los personajes: Claude (en el navegador)"
		ai_title_status.add_theme_color_override("font_color", Color("#9BE6B2"))
	elif a.backend == "ollama":
		ai_title_status.text = "✓ IA de los personajes: Ollama · " + a.ollama_model
		ai_title_status.add_theme_color_override("font_color", Color("#9BE6B2"))
	elif a.backend == "http":
		ai_title_status.text = "✓ IA de los personajes: Claude (clave API)"
		ai_title_status.add_theme_color_override("font_color", Color("#9BE6B2"))
	elif a.motor == "ollama" and a.ollama_state == "checking":
		ai_title_status.text = "Buscando Ollama…"
		ai_title_status.add_theme_color_override("font_color", Color("#E8E0C8"))
	elif a.ollama_problem():
		ai_title_status.text = "⚠ Ollama no está en marcha: modo sin conexión"
		ai_title_status.add_theme_color_override("font_color", Color("#FFB070"))
	else:
		ai_title_status.text = "IA de los personajes: modo sin conexión"
		ai_title_status.add_theme_color_override("font_color", Color("#E8E0C8"))

func _update_enc_ai_btn() -> void:
	if enc_ai_btn == null or not is_instance_valid(enc_ai_btn):
		return
	enc_ai_btn.text = ai_adapter.short_label()

func _open_ai_dialog() -> void:
	_close_ai_dialog()
	ai_dlg_root = Control.new()
	ai_dlg_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(ai_dlg_root)
	var dim := ColorRect.new()
	dim.color = Color(0.04, 0.07, 0.1, 0.72)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.gui_input.connect(func(ev): if ev is InputEventMouseButton and ev.pressed: _close_ai_dialog())
	ai_dlg_root.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ai_dlg_root.add_child(center)
	var vp := get_viewport_rect().size
	var paper := _panel(center, Color("#E8E0C8"), 6, Color("#4A2C22"), 4, 8)
	_sb(paper).set_content_margin_all(20)
	var sc := ScrollContainer.new()
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.custom_minimum_size = Vector2(min(940.0, vp.x - 80.0), min(780.0, vp.y - 80.0))
	paper.add_child(sc)
	ai_dlg_body = _vbox(sc, 12)
	ai_dlg_body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_render_ai_dialog()

func _close_ai_dialog() -> void:
	if ai_dlg_root != null and is_instance_valid(ai_dlg_root):
		ai_dlg_root.queue_free()
	ai_dlg_root = null
	ai_test_label = null
	ai_url_edit = null

func _ai_section(parent: Node, title: String) -> VBoxContainer:
	var p := _panel(parent, Color("#F7F3E8"), 6, Color("#C9B89A"), 2)
	_sb(p).set_content_margin_all(12)
	var v := _vbox(p, 8)
	_label(v, title, 16, Color("#8A5A3A"), font_head)
	return v

func _ai_code(parent: Node, text: String) -> void:
	var p := _panel(parent, Color("#23213A"), 4, Color(0, 0, 0, 0), 0)
	_sb(p).content_margin_top = 6
	_sb(p).content_margin_bottom = 6
	p.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	var l := _label(p, text, 28, Color("#9BE6B2"), font_mono)
	l.mouse_filter = Control.MOUSE_FILTER_PASS

func _render_ai_dialog() -> void:
	if ai_dlg_body == null or not is_instance_valid(ai_dlg_body):
		return
	var keep_url := ai_url_edit.text if (ai_url_edit and is_instance_valid(ai_url_edit)) else ""
	_clear(ai_dlg_body)
	var a = ai_adapter
	var v := ai_dlg_body
	var top := _hbox(v, 8)
	var t := _label(top, "IA DE LOS PERSONAJES", 24, INK, font_head)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_button(top, "Cerrar  ✕", _close_ai_dialog, "normal")
	_label(v, "Cada persona con la que te reúnes es un agente de IA con su carácter, su memoria de lo que le has hecho y sus límites secretos. La IA decide qué dice y cómo se siente; las reglas del juego deciden qué pasa después.", 17, Color("#4A2C22"), null, true)
	if a.backend == "web":
		_render_ai_web(v)
		return
	# motor
	var mv := _ai_section(v, "MOTOR")
	var mh := _hbox(mv, 8)
	var motors := [["ollama", "Ollama (en tu ordenador)"], ["sin_conexion", "Sin conexión"]]
	if a.api_key != "":
		motors.append(["claude", "Claude (clave API)"])
	for m in motors:
		var on: bool = a.motor == m[0]
		_button(mh, ("● " if on else "") + String(m[1]), func(): a.set_motor(String(m[0])), "ok" if on else "normal")
	if a.motor == "sin_conexion":
		_label(mv, "Los personajes contestan con frases escritas a mano según las reglas. Funciona en cualquier equipo, pero no entienden tus mensajes tan bien como una IA.", 17, Color("#4A2C22"), null, true)
	elif a.motor == "claude":
		_label(mv, "Los personajes usan la IA de Claude por Internet con tu clave (ANTHROPIC_API_KEY o user://ia.json).", 17, Color("#4A2C22"), null, true)
	if a.motor == "ollama":
		_render_ai_ollama(v)
	_render_ai_install(v)

func _render_ai_ollama(v: VBoxContainer) -> void:
	var a = ai_adapter
	var sv := _ai_section(v, "OLLAMA")
	var sh := _hbox(sv, 10)
	var col := Color("#3F7A52")
	var head := "Listo"
	match a.ollama_state:
		"checking":
			col = Color("#A8703F")
			head = "Comprobando…"
		"no_server":
			col = Color("#C8323A")
			head = "Ollama no está en marcha"
		"no_models":
			col = Color("#C8323A")
			head = "Falta descargar un modelo"
		"error":
			col = Color("#C8323A")
			head = "Algo no va bien"
		"idle":
			col = Color("#A8703F")
			head = "Sin comprobar"
	var dot := ColorRect.new()
	dot.color = col
	dot.custom_minimum_size = Vector2(18, 18)
	dot.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	sh.add_child(dot)
	_label(sh, head.to_upper(), 16, col, font_head)
	if a.ollama_msg != "":
		_label(sv, a.ollama_msg, 17, Color("#4A2C22"), null, true)
	if a.ollama_problem():
		_label(sv, "Mientras tanto, los personajes contestan en modo sin conexión.", 17, Color("#8A5A3A"), null, true)
	# dirección
	var uh := _hbox(sv, 8)
	_label(uh, "Dirección:", 17, INK)
	ai_url_edit = LineEdit.new()
	ai_url_edit.text = a.ollama_url
	ai_url_edit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ai_url_edit.add_theme_font_override("font", font_body)
	ai_url_edit.add_theme_font_size_override("font_size", 18)
	ai_url_edit.add_theme_color_override("font_color", INK)
	var ust := _style(Color("#FFFFFF"), 6, Color("#4A2C22"), 2)
	ust.content_margin_top = 6
	ust.content_margin_bottom = 6
	ai_url_edit.add_theme_stylebox_override("normal", ust)
	ai_url_edit.text_submitted.connect(func(tx): a.set_ollama_url(tx))
	uh.add_child(ai_url_edit)
	_button(uh, "Comprobar", func(): a.set_ollama_url(ai_url_edit.text if is_instance_valid(ai_url_edit) else a.ollama_url), "primary")
	# modelo
	if not a.ollama_models.is_empty():
		var mh := _hbox(sv, 8)
		_label(mh, "Modelo:", 17, INK)
		var ob := OptionButton.new()
		ob.focus_mode = Control.FOCUS_NONE
		ob.add_theme_font_override("font", font_body)
		ob.add_theme_font_size_override("font_size", 18)
		ob.custom_minimum_size = Vector2(320, 0)
		var obs := _style(Color("#FFFFFF"), 6, Color("#4A2C22"), 2)
		obs.content_margin_top = 6
		obs.content_margin_bottom = 6
		ob.add_theme_stylebox_override("normal", obs)
		ob.add_theme_stylebox_override("hover", obs)
		ob.add_theme_stylebox_override("pressed", obs)
		ob.add_theme_color_override("font_color", INK)
		ob.add_theme_color_override("font_hover_color", INK)
		ob.add_theme_color_override("font_pressed_color", INK)
		for i in a.ollama_models.size():
			ob.add_item(String(a.ollama_models[i]), i)
			if String(a.ollama_models[i]) == a.ollama_model:
				ob.select(i)
		ob.get_popup().add_theme_font_override("font", font_body)
		ob.get_popup().add_theme_font_size_override("font_size", 18)
		ob.item_selected.connect(func(i): a.set_ollama_model(String(a.ollama_models[i])))
		mh.add_child(ob)
		_button(mh, "Probar", _ai_test, "normal", a.backend != "ollama" or ai_test_req >= 0)
		var spacer := Control.new()
		spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		mh.add_child(spacer)
		ai_test_label = _label(sv, "Pulsa «Probar» para oír a un personaje con este modelo." if ai_test_req < 0 else "Escribiendo…", 17, Color("#346868"), null, true)
		if a.last_ms > 0:
			_label(sv, "Última respuesta: %.1f s (primeras palabras a los %.1f s)." % [a.last_ms / 1000.0, a.first_ms / 1000.0], 17, Color("#6B6F86"), null, true)
	_render_ai_models(v)
	var tv := _ai_section(v, "¿VA LENTO?")
	_label(tv, "• Usa un modelo pequeño: gemma3:1b contesta unas 3 veces más rápido que gemma3:4b. Descárgalo arriba con un clic.", 17, INK, null, true)
	_label(tv, "• La primera respuesta tarda más: el modelo se carga en memoria. Al entrar en una reunión, el personaje ya va «leyendo» su ficha mientras tú escribes.", 17, INK, null, true)
	_label(tv, "• Cierra programas pesados (navegador con muchas pestañas, juegos). Con tarjeta gráfica NVIDIA o AMD, Ollama va muchísimo más rápido.", 17, INK, null, true)

func _render_ai_install(v: VBoxContainer) -> void:
	var a = ai_adapter
	var iv := _ai_section(v, "CÓMO INSTALAR OLLAMA (UNA SOLA VEZ)")
	_label(iv, "1. Descarga Ollama de ollama.com/download e instálalo (Windows, Mac o Linux). Se queda en marcha junto al reloj.", 17, INK, null, true)
	_label(iv, "2. Vuelve aquí y pulsa «Comprobar». Si no tienes ningún modelo, descárgalo con el botón «Descargar» de la lista de modelos. También puedes hacerlo en una terminal (en Windows: tecla Windows, escribe cmd y abre «Símbolo del sistema»):", 17, INK, null, true)
	_ai_code(iv, "ollama pull " + a.DEFAULT_OLLAMA_MODEL)
	_label(iv, "3. El juego recuerda el modelo elegido. Si Ollama está en otro ordenador, escribe su dirección arriba (por ejemplo http://192.168.1.20:11434) y arráncalo allí con OLLAMA_HOST=0.0.0.0.", 17, INK, null, true)

func _render_ai_web(v: VBoxContainer) -> void:
	var a = ai_adapter
	var sv := _ai_section(v, "EN EL NAVEGADOR")
	_label(sv, "Estás jugando en el navegador. Aquí los personajes usan la IA de Claude. Estado: " + a.status_text() + ".", 17, INK, null, true)
	var ov := _ai_section(v, "¿Y OLLAMA?")
	_label(ov, "Esta página está aislada por seguridad: solo puede hablar con su propio servidor, así que no puede llegar a Ollama de tu ordenador (tampoco abriéndolo con OLLAMA_ORIGINS, porque lo bloquea la propia página).", 17, INK, null, true)
	_label(ov, "Para que los personajes usen Ollama, juega la versión de escritorio que va en el zip:", 17, INK, null, true)
	_label(ov, "1. Instala Ollama (ollama.com/download) y descarga un modelo:", 17, INK, null, true)
	_ai_code(ov, "ollama pull " + a.DEFAULT_OLLAMA_MODEL)
	_label(ov, "2. Instala Godot 4.8, importa game/project.godot y pulsa F5.", 17, INK, null, true)
	_label(ov, "3. El juego encuentra Ollama solo. En este mismo panel eliges el modelo y lo pruebas.", 17, INK, null, true)

func _ai_test() -> void:
	if ai_adapter.backend != "ollama" or ai_test_req >= 0:
		return
	var p := "Eres Antonio Reyes, secretario sindical de Valdoria, en un juego político ficticio. Tu carácter: firme, directo y desconfiado con el gobierno. El presidente te acaba de saludar y te pregunta qué necesitas.\nResponde en tu papel, en español, en una sola frase corta (unas 20 palabras).\nDevuelve SOLO un objeto JSON: {\"emocion\": \"alegre|satisfecho|neutral|desconfiado|irritado|enfadado|sorprendido|triste\", \"intensidad\": 1-3, \"respuesta\": \"...\", \"intencion\": \"aclarar\", \"oferta\": -1, \"contraoferta\": -1, \"opcion\": -1, \"argumentos\": [], \"confianza\": 0}"
	ai_test_req = ai_adapter.ask(p)
	_render_ai_dialog()

func _on_ai_test_reply(ok: bool, text: String) -> void:
	ai_test_req = -1
	_render_ai_dialog()
	if ai_test_label == null or not is_instance_valid(ai_test_label):
		return
	var r: Dictionary = Enc.parse_ai(text, 1) if ok else {}
	if r.is_empty():
		ai_test_label.text = "No ha funcionado: " + (ai_adapter.ollama_msg if ai_adapter.ollama_msg != "" else "Ollama no ha devuelto una respuesta válida.")
		ai_test_label.add_theme_color_override("font_color", Color("#C8323A"))
	else:
		ai_test_label.text = "Antonio Reyes (%s): «%s»   · %.1f s" % [Enc.EMO_LABEL.get(r.emocion, "SERENO").to_lower(), r.respuesta, ai_adapter.last_ms / 1000.0]

# v2.6: lista de modelos con descarga desde el juego
func _render_ai_models(v: VBoxContainer) -> void:
	var a = ai_adapter
	if a.ollama_state != "ready" and a.ollama_state != "no_models":
		return
	var mv := _ai_section(v, "MODELOS (DESCARGA CON UN CLIC)")
	for m in a.SUGGESTED_MODELS:
		var name := String(m[0])
		var h := _hbox(mv, 10)
		var nl := _label(h, name, 17, INK, font_body_b)
		nl.custom_minimum_size = Vector2(170, 0)
		var dl := _label(h, String(m[1]), 17, Color("#4A2C22"), null, true)
		dl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var installed: String = a._match_model(name)
		if installed != "" and installed == a.ollama_model:
			_chip(h, "EN USO", Color("#3F7A52"), Color.WHITE)
		elif installed != "":
			_button(h, "Usar", func(): a.set_ollama_model(installed), "normal")
		else:
			_button(h, "Descargar", func(): a.pull_model(name), "primary", a.pull_busy)
	ai_pull_label = _label(mv, ai_pull_text, 17, Color("#346868"), null, true)
	ai_pull_label.visible = ai_pull_text != ""

func _on_ai_pull(text: String) -> void:
	ai_pull_text = text
	if ai_pull_label and is_instance_valid(ai_pull_label):
		ai_pull_label.text = text
		ai_pull_label.visible = true
	if not ai_adapter.pull_busy:
		_toast(text, 4.0)
		if ai_dlg_root != null and is_instance_valid(ai_dlg_root):
			_render_ai_dialog()
