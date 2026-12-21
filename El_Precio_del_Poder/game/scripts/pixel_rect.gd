extends Control
## v2.0 · Imagen de pixel art ampliada SIEMPRE por un número entero (×2, ×3…),
## centrada y recortada para cubrir el hueco. Así ningún píxel sale más ancho que otro.
class_name PixelRect

var texture: Texture2D
var min_scale := 1

func _init(tex: Texture2D = null) -> void:
	texture = tex
	clip_contents = true
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	resized.connect(queue_redraw)

func _draw() -> void:
	if texture == null:
		return
	var ts := texture.get_size()
	var k := maxi(min_scale, int(ceil(maxf(size.x / ts.x, size.y / ts.y) - 0.001)))
	var ds := ts * k
	var off := ((size - ds) / 2.0).floor()
	draw_texture_rect(texture, Rect2(off, ds), false)
