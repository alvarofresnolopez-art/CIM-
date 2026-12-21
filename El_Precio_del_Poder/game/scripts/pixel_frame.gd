extends SubViewportContainer
## v1.8 · Marco de pixel art.
## Dibuja una vista hecha por código a baja resolución (1/k) y la amplía sin suavizado,
## con los colores ajustados a la paleta de Valdoria. El texto de la vista no se pixela:
## se recoge y se dibuja encima a resolución completa con la fuente de píxeles, para que
## se siga leyendo bien.

const PALETTE_SHADER := preload("res://scripts/pixel_palette.gdshader")

var view: Control
var k := 3
var vp: SubViewport
var holder: Control
var text_layer: Control
## textos recogidos por cada lienzo: instance_id -> Array de entradas
var texts: Dictionary = {}

class TextLayer extends Control:
	var frame
	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
	func _draw() -> void:
		for key in frame.texts:
			for e in frame.texts[key]:
				_draw_entry(e)
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	func _draw_entry(e: Dictionary) -> void:
		var xf: Transform2D = e.xf
		var sx: float = xf.get_scale().x
		var font: Font = e.font
		if true:
			# v2.0: el texto siempre recto y a tamaño real (girado se veía dentado): se dibuja a tamaño real para que los píxeles de la letra queden enteros
			draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
			var p: Vector2 = (xf * e.pos).round()
			var fs := maxi(1, int(round(e.size * sx)))
			var w: float = e.width * sx if e.width > 0 else -1.0
			match e.kind:
				"s":
					draw_string(font, p, e.text, e.align, w, fs, e.color)
				"o":
					draw_string_outline(font, p, e.text, e.align, w, fs, maxi(1, int(round(e.outline * sx))), e.color)
				"m":
					draw_multiline_string(font, p, e.text, e.align, w, fs, e.lines, e.color)
		else:
			draw_set_transform_matrix(xf)
			match e.kind:
				"s":
					draw_string(font, e.pos, e.text, e.align, e.width, e.size, e.color)
				"o":
					draw_string_outline(font, e.pos, e.text, e.align, e.width, e.size, e.outline, e.color)
				"m":
					draw_multiline_string(font, e.pos, e.text, e.align, e.width, e.size, e.lines, e.color)

func _init(v: Control = null, shrink: int = 3, quantize: bool = true) -> void:
	if v == null:
		return
	view = v
	k = shrink
	set_meta("pixel_frame", true)
	v.set_meta("pixel_frame_ref", self)
	stretch = true
	stretch_shrink = k
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	size_flags_horizontal = v.size_flags_horizontal
	size_flags_vertical = v.size_flags_vertical
	mouse_filter = v.mouse_filter if v.mouse_filter != Control.MOUSE_FILTER_IGNORE else Control.MOUSE_FILTER_IGNORE
	vp = SubViewport.new()
	vp.transparent_bg = true
	vp.snap_2d_transforms_to_pixel = true
	vp.snap_2d_vertices_to_pixel = true
	vp.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_NEAREST
	vp.handle_input_locally = true
	vp.gui_disable_input = false
	add_child(vp)
	holder = Control.new()
	holder.scale = Vector2.ONE / float(k)
	holder.mouse_filter = Control.MOUSE_FILTER_PASS
	vp.add_child(holder)
	holder.add_child(v)
	v.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	text_layer = TextLayer.new()
	text_layer.frame = self
	text_layer.use_parent_material = false
	add_child(text_layer)
	if quantize:
		var m := ShaderMaterial.new()
		m.shader = PALETTE_SHADER
		material = m
	v.minimum_size_changed.connect(_sync_min)
	_sync_min()

func _sync_min() -> void:
	if view == null:
		return
	var m := view.get_combined_minimum_size()
	custom_minimum_size = m

func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED and holder != null:
		holder.size = size
		text_layer.position = Vector2.ZERO
		text_layer.size = size

func _get_tooltip(_at: Vector2) -> String:
	return view.tooltip_text if view != null else ""

## Convierte una posición de la vista a coordenadas del marco (para zooms y efectos)
func to_frame(p: Vector2) -> Vector2:
	return p

# ---------------- textos ----------------
static func _frame_of(ci: CanvasItem):
	var n: Node = ci
	while n != null:
		if n.has_meta("pixel_frame_ref"):
			return n.get_meta("pixel_frame_ref")
		n = n.get_parent()
	return null

static func begin(ci: CanvasItem) -> void:
	var f = _frame_of(ci)
	if f != null:
		f.texts.erase(ci.get_instance_id())
		f.text_layer.queue_redraw()

static func _entry(ci: CanvasItem, xf: Transform2D, e: Dictionary) -> bool:
	var f = _frame_of(ci)
	if f == null:
		return false
	var m := Transform2D.IDENTITY
	if ci.get_viewport() == f.vp and ci is CanvasItem:
		m = Transform2D.IDENTITY.scaled(Vector2(f.k, f.k)) * ci.get_global_transform()
	e["xf"] = m * xf
	var id := ci.get_instance_id()
	if not f.texts.has(id):
		f.texts[id] = []
		ci.tree_exiting.connect(func(): if is_instance_valid(f): f.texts.erase(id), CONNECT_ONE_SHOT)
	f.texts[id].append(e)
	f.text_layer.queue_redraw()
	return true

## v2.1: el texto con la letra de lectura nunca baja de 15 px
static func _rd(font: Font, fsize: int) -> int:
	if font is FontFile and String(font.resource_path).contains("Atkinson"):
		return maxi(15, fsize)
	if font is FontFile and String(font.resource_path).contains("Valdoria"):
		return maxi(16, fsize)
	return fsize

static func ds(ci: CanvasItem, xf: Transform2D, font: Font, pos: Vector2, text: String, align: int = HORIZONTAL_ALIGNMENT_LEFT, width: float = -1.0, fsize: int = 16, color: Color = Color.WHITE) -> void:
	fsize = _rd(font, fsize)
	if not _entry(ci, xf, {"kind": "s", "font": font, "pos": pos, "text": text, "align": align, "width": width, "size": fsize, "color": color}):
		ci.draw_string(font, pos, text, align, width, fsize, color)

static func dso(ci: CanvasItem, xf: Transform2D, font: Font, pos: Vector2, text: String, align: int = HORIZONTAL_ALIGNMENT_LEFT, width: float = -1.0, fsize: int = 16, outline: int = 1, color: Color = Color.WHITE) -> void:
	fsize = _rd(font, fsize)
	if not _entry(ci, xf, {"kind": "o", "font": font, "pos": pos, "text": text, "align": align, "width": width, "size": fsize, "outline": outline, "color": color}):
		ci.draw_string_outline(font, pos, text, align, width, fsize, outline, color)

static func dms(ci: CanvasItem, xf: Transform2D, font: Font, pos: Vector2, text: String, align: int = HORIZONTAL_ALIGNMENT_LEFT, width: float = -1.0, fsize: int = 16, lines: int = -1, color: Color = Color.WHITE) -> void:
	fsize = _rd(font, fsize)
	if not _entry(ci, xf, {"kind": "m", "font": font, "pos": pos, "text": text, "align": align, "width": width, "size": fsize, "lines": lines, "color": color}):
		ci.draw_multiline_string(font, pos, text, align, width, fsize, lines, color)
