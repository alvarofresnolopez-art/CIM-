extends Control
## Iconos planos dibujados por código para la barra de herramientas y el marcador.

## v1.8: el texto se dibuja nítido encima del pixel art (ver pixel_frame.gd)
const PF = preload("res://scripts/pixel_frame.gd")
var _ptx := Transform2D.IDENTITY
func _xf(p: Vector2, r: float = 0.0, sc: Vector2 = Vector2.ONE) -> void:
	_ptx = Transform2D(r, sc, 0.0, p)
	draw_set_transform(p, r, sc)


var icon := "coin"
var tint := Color("#23213A")

func _init(id: String = "coin", px: float = 34.0) -> void:
	icon = id
	custom_minimum_size = Vector2(px, px)
	mouse_filter = Control.MOUSE_FILTER_IGNORE

func _draw() -> void:
	_ptx = Transform2D.IDENTITY
	PF.begin(self)
	var s := size.x / 32.0
	_xf(Vector2.ZERO, 0.0, Vector2(s, s))
	var ink := tint
	match icon:
		"coin":
			draw_circle(Vector2(16, 16), 14, Color("#A8703F"))
			draw_circle(Vector2(16, 15), 13, Color("#E8B84A"))
			draw_circle(Vector2(16, 15), 9, Color("#E8B84A"))
			PF.ds(self, _ptx, ThemeDB.fallback_font, Vector2(10.5, 21), "€", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("#A8703F"))
		"heart":
			draw_circle(Vector2(10.5, 12), 7.5, Color("#C8323A"))
			draw_circle(Vector2(21.5, 12), 7.5, Color("#C8323A"))
			draw_colored_polygon(PackedVector2Array([Vector2(3.4, 14), Vector2(28.6, 14), Vector2(16, 28)]), Color("#C8323A"))
			draw_circle(Vector2(9, 10), 2.5, Color(1, 1, 1, 0.5))
		"star":
			var pts := PackedVector2Array()
			for i in 10:
				var r := 14.0 if i % 2 == 0 else 6.0
				var a := -PI / 2 + i * PI / 5
				pts.append(Vector2(16, 17) + Vector2(cos(a), sin(a)) * r)
			draw_colored_polygon(pts, Color("#3B3F5C"))
		"columns":
			draw_colored_polygon(PackedVector2Array([Vector2(3, 10), Vector2(16, 3), Vector2(29, 10)]), Color("#346868"))
			for x in [6, 13, 20]:
				draw_rect(Rect2(x, 11, 5, 14), Color("#346868"))
			draw_rect(Rect2(3, 26, 26, 4), Color("#346868"))
		"building":
			draw_rect(Rect2(6, 6, 20, 24), ink)
			for r in 3:
				for c in 3:
					draw_rect(Rect2(9 + c * 5.5, 9 + r * 6, 3.5, 4), Color("#E8B84A"))
			draw_rect(Rect2(13, 25, 6, 5), Color("#E8B84A"))
		"map":
			draw_colored_polygon(PackedVector2Array([Vector2(3, 8), Vector2(11, 5), Vector2(21, 8), Vector2(29, 5), Vector2(29, 25), Vector2(21, 28), Vector2(11, 25), Vector2(3, 28)]), Color("#3F7A52"))
			draw_line(Vector2(11, 5), Vector2(11, 25), ink, 1.5)
			draw_line(Vector2(21, 8), Vector2(21, 28), ink, 1.5)
			draw_circle(Vector2(16, 14), 3, Color("#C8323A"))
		"meet":
			draw_circle(Vector2(10, 10), 4.5, ink)
			draw_circle(Vector2(22, 10), 4.5, ink)
			draw_rect(Rect2(4, 16, 12, 10), ink)
			draw_rect(Rect2(16, 16, 12, 10), ink)
			draw_rect(Rect2(2, 22, 28, 4), Color("#A8703F"))
		"mic":
			draw_rect(Rect2(12, 3, 8, 15), ink)
			draw_arc(Vector2(16, 13), 9, 0, PI, 10, ink, 2.5)
			draw_line(Vector2(16, 22), Vector2(16, 28), ink, 2.5)
			draw_line(Vector2(10, 28), Vector2(22, 28), ink, 2.5)
		"hemi":
			for r in [[13.0, 6], [8.0, 4]]:
				for i in r[1]:
					var a := PI - float(i) / float(r[1] - 1) * PI
					draw_circle(Vector2(16, 24) + Vector2(cos(a), -sin(a)) * r[0], 2.6, Color("#C8323A") if i > r[1] / 2 else Color("#346868"))
			draw_rect(Rect2(13, 24, 6, 5), ink)
		"chart":
			draw_rect(Rect2(5, 18, 5, 10), Color("#346868"))
			draw_rect(Rect2(13, 11, 5, 17), Color("#A8703F"))
			draw_rect(Rect2(21, 5, 5, 23), Color("#3B3F5C"))
			draw_line(Vector2(3, 29), Vector2(29, 29), ink, 2.0)
		"save":
			draw_rect(Rect2(5, 5, 22, 22), ink)
			draw_rect(Rect2(9, 5, 14, 8), Color("#F7F3E8"))
			draw_rect(Rect2(9, 17, 14, 10), Color("#E8E0C8"))
		"load":
			draw_colored_polygon(PackedVector2Array([Vector2(3, 9), Vector2(12, 9), Vector2(15, 12), Vector2(29, 12), Vector2(29, 27), Vector2(3, 27)]), Color("#A8703F"))
			draw_line(Vector2(16, 24), Vector2(16, 15), ink, 2.5)
			draw_colored_polygon(PackedVector2Array([Vector2(11, 18), Vector2(21, 18), Vector2(16, 13)]), ink)
		"new":
			draw_rect(Rect2(7, 4, 18, 24), Color("#F7F3E8"))
			draw_rect(Rect2(7, 4, 18, 24), ink, false, 2.0)
			draw_line(Vector2(16, 10), Vector2(16, 22), Color("#3F7A52"), 3.0)
			draw_line(Vector2(10, 16), Vector2(22, 16), Color("#3F7A52"), 3.0)
		"next":
			draw_colored_polygon(PackedVector2Array([Vector2(6, 5), Vector2(19, 16), Vector2(6, 27)]), ink)
			draw_colored_polygon(PackedVector2Array([Vector2(15, 5), Vector2(28, 16), Vector2(15, 27)]), ink)
		"doc":
			draw_rect(Rect2(7, 4, 18, 24), Color("#F7F3E8"))
			draw_rect(Rect2(7, 4, 18, 24), ink, false, 2.0)
			for i in 4:
				draw_line(Vector2(10, 10 + i * 4), Vector2(22, 10 + i * 4), ink, 1.5)
		"alert":
			draw_colored_polygon(PackedVector2Array([Vector2(16, 3), Vector2(30, 28), Vector2(2, 28)]), Color("#C8323A"))
			draw_rect(Rect2(14.5, 11, 3, 9), Color.WHITE)
			draw_circle(Vector2(16, 24), 1.8, Color.WHITE)
		"pc":
			draw_rect(Rect2(3, 4, 26, 18), Color("#E8E0C8"))
			draw_rect(Rect2(5, 6, 22, 14), Color("#1F3D33"))
			draw_rect(Rect2(7, 9, 10, 2), Color("#7FBF6A"))
			draw_rect(Rect2(7, 13, 14, 2), Color("#7FBF6A"))
			draw_rect(Rect2(7, 17, 7, 1.5), Color("#E8B84A"))
			draw_rect(Rect2(13, 22, 6, 3), Color("#D2C4A0"))
			draw_rect(Rect2(8, 25, 16, 3), ink)
		"sound", "mute":
			draw_colored_polygon(PackedVector2Array([Vector2(4, 12), Vector2(10, 12), Vector2(17, 5), Vector2(17, 27), Vector2(10, 20), Vector2(4, 20)]), ink)
			if icon == "sound":
				draw_arc(Vector2(18, 16), 5, -0.9, 0.9, 8, ink, 2.0)
				draw_arc(Vector2(18, 16), 10, -0.9, 0.9, 10, ink, 2.0)
			else:
				draw_line(Vector2(21, 11), Vector2(29, 21), Color("#C8323A"), 2.5)
				draw_line(Vector2(29, 11), Vector2(21, 21), Color("#C8323A"), 2.5)
		"pen":
			draw_rect(Rect2(4, 6, 18, 22), Color("#F7F3E8"))
			draw_rect(Rect2(4, 6, 18, 22), ink, false, 1.5)
			for i in 3:
				draw_line(Vector2(7, 11 + i * 4), Vector2(17, 11 + i * 4), Color(ink, 0.6), 1.2)
			draw_circle(Vector2(11, 24), 3.2, Color("#C8323A"))
			draw_colored_polygon(PackedVector2Array([Vector2(26, 3), Vector2(30, 7), Vector2(17, 22), Vector2(13, 18)]), Color("#23213A"))
			draw_colored_polygon(PackedVector2Array([Vector2(13, 18), Vector2(17, 22), Vector2(11, 25)]), Color("#E8B84A"))
		"handshake":
			draw_colored_polygon(PackedVector2Array([Vector2(2, 14), Vector2(12, 10), Vector2(20, 16), Vector2(14, 22), Vector2(2, 20)]), Color("#C88A60"))
			draw_colored_polygon(PackedVector2Array([Vector2(30, 14), Vector2(20, 10), Vector2(12, 16), Vector2(18, 22), Vector2(30, 20)]), Color("#C88A60"))
	_xf(Vector2.ZERO, 0.0, Vector2.ONE)
