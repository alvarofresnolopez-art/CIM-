"""Sede del partido v2.3: corte ampliado (340x220 px) con salas grandes y más detalle.
Solo lo fijo (paredes, muebles, rótulos). Lo que se mueve lo pinta building_view.gd.
Uso: python3 sede23.py <carpeta_salida>
"""
import sys
from PIL import Image, ImageDraw
from lib import P, C, text, text_w, rect, hline, vline, pset, dither_rect, vgrad, rng

P.update({"teal": (52, 104, 104), "rose": (226, 140, 150), "pgreen": (190, 214, 150),
          "purple": (92, 64, 120), "cream": (240, 200, 160)})

W, H = 340, 220
TOP = 14          # primera planta
FH = 59           # alto de planta (56 interior + 3 forjado)
XL0, XL1 = 29, 181  # sala izquierda
XR0, XR1 = 186, 336  # sala derecha
WALL0, WALL1 = 182, 185


def fy(i):
    """Fila de los pies en la planta i."""
    return TOP + i * FH + 54


def lamp(img, d, cx, y0, night):
    vline(img, cx, y0, y0 + 3, "ink")
    d.polygon([(cx - 4, y0 + 7), (cx + 4, y0 + 7), (cx + 2, y0 + 4), (cx - 2, y0 + 4)], fill=C("gold"), outline=C("ink"))
    dither_rect(img, cx - 18, y0 + 8, cx + 18, y0 + 53, "gold", 0.16 if night else 0.07)


def label(img, d, x, y, name):
    tw = text_w(name)
    rect(d, x, y, x + tw + 5, y + 10, "ink", "gold")
    text(img, x + 3, y + 2, name, "gold")


def wall(img, d, x0, y0, x1, y1, col, stripe="ink", wains="wood_d"):
    rect(d, x0, y0, x1, y1, col)
    for x in range(x0, x1 + 1, 7):
        dither_rect(img, x, y0, x, y1 - 12, stripe, 0.22)
    # zócalo
    rect(d, x0, y1 - 11, x1, y1 - 1, wains)
    hline(img, x0, x1, y1 - 12, "wood_l")
    dither_rect(img, x0, y1 - 10, x1, y1 - 1, "ink", 0.18)
    # suelo
    hline(img, x0, x1, y1, "wood")


def window(img, d, x0, y0, x1, y1, night, blinds=False):
    rect(d, x0 - 1, y0 - 1, x1 + 1, y1 + 1, "wood_l")
    rect(d, x0, y0, x1, y1, "navy" if night else "sky")
    if night:
        dither_rect(img, x0, y0, x1, y1, "slate", 0.25)
    else:
        dither_rect(img, x0, (y0 + y1) // 2, x1, y1, "white", 0.2)
    # silueta de ciudad al fondo
    r = rng(x0)
    x = x0
    while x <= x1:
        h = r.randint(3, 8)
        rect(d, x, y1 - h, min(x1, x + 3), y1, "slate" if not night else "ink")
        if night and r.random() < 0.6:
            pset(img, x + 1, y1 - h + 2, "gold")
        x += 4
    vline(img, (x0 + x1) // 2, y0, y1, "wood_l")
    hline(img, x0, x1, (y0 + y1) // 2, "wood_l")
    if blinds:
        for y in range(y0, y0 + 7, 2):
            hline(img, x0, x1, y, "paper")
    rect(d, x0 - 2, y1 + 1, x1 + 2, y1 + 2, "wood", "wood_d")


def plant(img, d, x, f):
    rect(d, x - 3, f - 5, x + 3, f, "wood", "ink")
    for k in range(14):
        pset(img, x - 4 + (k * 5) % 9, f - 7 - (k * 3) % 9, "lgreen" if k % 2 else "green")
        pset(img, x - 3 + (k * 2) % 7, f - 6 - k % 6, "green")


def chair(img, d, x, f, facing, col="slate"):
    # respaldo detrás de la persona sentada
    bx = x - 4 * facing
    rect(d, min(bx, bx - facing), f - 14, max(bx, bx - facing), f - 4, col, "ink")
    rect(d, x - 3, f - 5, x + 3, f - 4, col, "ink")
    vline(img, x, f - 3, f, "ink")
    hline(img, x - 2, x + 2, f, "ink")


def desk(img, d, x0, x1, top, f, col="wood_l"):
    rect(d, x0, top, x1, top + 2, col, "wood_d")
    rect(d, x0 + 1, top + 3, x0 + 3, f, "wood_d")
    rect(d, x1 - 3, top + 3, x1 - 1, f, "wood_d")
    rect(d, x1 - 12, top + 3, x1 - 4, f - 2, "wood", "wood_d")  # cajonera
    hline(img, x1 - 10, x1 - 6, top + 6, "gold")


def monitor(img, d, x, top):
    """Monitor de 12x10 sobre una mesa cuya tapa está en `top`. Pantalla en x+2..x+9, top-8..top-4."""
    rect(d, x, top - 10, x + 11, top - 3, "lgrey", "ink")
    rect(d, x + 2, top - 8, x + 9, top - 5, "phos_d")
    rect(d, x + 5, top - 2, x + 6, top - 1, "grey")
    hline(img, x + 3, x + 8, top - 1, "ink")


def sede(night):
    img = Image.new("RGB", (W, H), C("navy"))
    d = ImageDraw.Draw(img)
    r = rng(23)
    # ---- cielo y tejado ----
    if night:
        vgrad(img, 0, 0, W - 1, 13, [C("ink"), C("navy")])
        for _ in range(30):
            pset(img, r.randint(0, W - 1), r.randint(0, 8), "lgrey")
    else:
        vgrad(img, 0, 0, W - 1, 13, [C("sky"), C("gold")])
    rect(d, 0, 10, W - 1, 13, "wood_d", "ink")
    hline(img, 1, W - 2, 11, "wood")
    rect(d, 118, 0, 221, 12, "ink", "gold")
    text(img, 170, 3, "SEDE DEL PARTIDO", "gold", center=True)
    vline(img, 300, 0, 10, "lgrey")  # mástil (la bandera ondea en el juego)
    # ---- muros exteriores ----
    rect(d, 0, TOP, 2, 190, "lgrey", "ink")
    rect(d, W - 3, TOP, W - 1, 190, "lgrey", "ink")
    # ---- hueco del ascensor ----
    rect(d, 3, TOP, 26, 190, "ink")
    for x in (5, 24):
        vline(img, x, TOP, 190, "slate")
    dither_rect(img, 6, TOP, 23, 190, "navy", 0.35)
    for i in range(3):
        f = fy(i)
        rect(d, 3, f + 1, 26, f + 4, "grey", "ink")
        # marco de la puerta del ascensor y pared con paso
        rect(d, 27, TOP + i * FH, 28, f - 21, "lgrey", "ink")
        rect(d, 27, f - 21, 28, f - 20, "gold")
    # ---- plantas ----
    rooms = [
        [("PRESIDENCIA", "burg"), ("PRENSA", "slate")],
        [("NEGOCIACIÓN", "green_d"), ("TESORERÍA", "wood_d")],
        [("ESTRATEGIA", "navy"), ("PARLAMENTO", "teal")],
    ]
    for i in range(3):
        y0 = TOP + i * FH
        f = fy(i)
        (ln, lc), (rn, rc) = rooms[i]
        wall(img, d, XL0, y0, XL1, f + 1, lc, wains="wood_d" if lc != "wood_d" else "wood")
        wall(img, d, XR0, y0, XR1, f + 1, rc, wains="wood_d" if rc != "wood_d" else "wood")
        # tabique central con puerta
        rect(d, WALL0, y0, WALL1, f + 1, "lgrey", "ink")
        rect(d, WALL0, f - 20, WALL1, f, "wood_d")
        rect(d, WALL0 - 1, f - 22, WALL1 + 1, f - 21, "wood_l")
        # forjado
        rect(d, 3, f + 2, W - 4, f + 4, "grey")
        hline(img, 3, W - 4, f + 4, "ink")
        hline(img, 3, W - 4, f + 2, "lgrey")
        lamp(img, d, (XL0 + XL1) // 2 + 10, y0, night)
        lamp(img, d, (XR0 + XR1) // 2, y0, night)
        label(img, d, XL0 + 3, y0 + 2, ln)
        label(img, d, XR1 - text_w(rn) - 8, y0 + 2, rn)
    # ======== PLANTA 0: PRESIDENCIA ========
    f = fy(0)
    window(img, d, 36, 30, 64, 48, night)
    # librería
    rect(d, 70, 28, 90, f, "wood_d", "ink")
    for k, yy in enumerate((33, 43, 53)):
        hline(img, 71, 89, yy + 7, "wood")
        for b in range(9):
            col = ["burg", "blue", "gold", "green", "paper", "red"][(b + k * 2) % 6]
            rect(d, 72 + b * 2, yy + 1 + (b % 3), 72 + b * 2, yy + 6, col)
    # retrato oficial
    rect(d, 100, 27, 116, 43, "gold", "wood_d")
    rect(d, 102, 29, 114, 41, "slate")
    rect(d, 106, 31, 110, 36, "skin_l", "ink")
    rect(d, 104, 37, 112, 41, "navy")
    hline(img, 106, 110, 31, "lgrey")
    # alfombra
    dither_rect(img, 96, f - 1, 176, f + 1, "red", 0.6)
    # silla del presidente (respaldo alto)
    rect(d, 150, 38, 158, f - 3, "burg", "ink")
    rect(d, 151, 39, 157, 48, "red")
    # mesa grande
    desk(img, d, 118, 172, f - 11, f, "wood_l")
    monitor(img, d, 124, f - 11)
    # teléfono y papeles sobre la mesa
    rect(d, 140, f - 14, 145, f - 12, "ink")
    rect(d, 141, f - 15, 144, f - 15, "ink")
    rect(d, 160, f - 13, 166, f - 12, "white", "paper")
    pset(img, 162, f - 14, "white")
    # bandera
    vline(img, 176, 26, f, "gold")
    rect(d, 177, 27, 180, 37, "burg")
    hline(img, 177, 180, 31, "gold")
    hline(img, 177, 180, 32, "gold")
    rect(d, 174, f - 1, 178, f, "wood_d")
    # ======== PLANTA 0: PRENSA ========
    for k, x in enumerate((194, 228, 262)):
        desk(img, d, x, x + 26, f - 9, f, "wood_l")
        monitor(img, d, x + 12, f - 9)
        rect(d, x + 3, f - 11, x + 8, f - 10, "white", "paper")   # papeles
    # tele en la pared
    rect(d, 294, 27, 324, 45, "ink", "lgrey")
    rect(d, 296, 29, 322, 43, "slate")
    vline(img, 309, 45, 48, "grey")
    # impresora
    rect(d, 314, f - 7, 334, f, "wood", "wood_d")
    rect(d, 317, f - 15, 331, f - 8, "lgrey", "ink")
    hline(img, 319, 329, f - 12, "ink")
    pset(img, 330, f - 10, "lgreen")
    # cámara con trípode
    vline(img, 300, f - 14, f, "grey")
    pset(img, 298, f, "grey")
    pset(img, 302, f, "grey")
    rect(d, 296, f - 20, 304, f - 15, "ink", "grey")
    rect(d, 305, f - 19, 307, f - 16, "grey")
    # carteles
    rect(d, 232, 26, 248, 36, "white", "ink")
    text(img, 234, 28, "ON", "red")
    rect(d, 252, 26, 266, 38, "gold", "ink")
    hline(img, 254, 264, 30, "ink")
    hline(img, 254, 262, 33, "ink")
    # ======== PLANTA 1: NEGOCIACIÓN ========
    y0 = TOP + FH
    f = fy(1)
    window(img, d, 34, y0 + 16, 56, y0 + 32, night, blinds=True)
    plant(img, d, 64, f)
    # sillas y mesa larga
    for k, x in enumerate((82, 100, 126, 144)):
        fc = 1 if x < 113 else -1
        rect(d, x - 4 * fc - (1 if fc > 0 else 0), f - 15, x - 4 * fc + (0 if fc > 0 else 1), f - 6, "slate", "ink")
    rect(d, 72, f - 10, 156, f - 8, "wood", "wood_d")
    rect(d, 74, f - 7, 76, f, "wood_d")
    rect(d, 152, f - 7, 154, f, "wood_d")
    rect(d, 110, f - 7, 117, f - 1, "wood_d")
    # vasos y carpetas sobre la mesa
    for x in (86, 104, 122, 140):
        rect(d, x, f - 12, x + 1, f - 11, "sky")
    rect(d, 112, f - 11, 118, f - 11, "gold")
    # cafetera
    rect(d, 160, f - 9, 179, f, "wood_d", "ink")
    rect(d, 163, f - 19, 171, f - 10, "slate", "ink")
    rect(d, 165, f - 17, 169, f - 14, "ink")
    pset(img, 170, f - 18, "red")
    rect(d, 174, f - 12, 176, f - 10, "white")
    # pizarra con flechas
    rect(d, 124, y0 + 14, 166, y0 + 32, "white", "lgrey")
    hline(img, 128, 140, y0 + 20, "blue")
    hline(img, 146, 160, y0 + 20, "red")
    hline(img, 132, 154, y0 + 26, "ink")
    pset(img, 154, y0 + 25, "ink")
    pset(img, 154, y0 + 27, "ink")
    # ======== PLANTA 1: TESORERÍA ========
    rect(d, 192, y0 + 14, 248, y0 + 40, "white", "ink")
    text(img, 196, y0 + 16, "CUENTAS", "ink")
    hline(img, 194, 246, y0 + 37, "lgrey")
    # mesa del contable con calculadora
    chair(img, d, 270, f, -1, "wood")
    desk(img, d, 254, 292, f - 9, f, "wood_l")
    rect(d, 258, f - 12, 264, f - 10, "lgrey", "ink")
    # archivadores
    for k in range(3):
        rect(d, 296, f - 26 + k * 9, 308, f - 18 + k * 9, "grey", "ink")
        hline(img, 300, 304, f - 22 + k * 9, "lgrey")
    # caja fuerte
    rect(d, 314, f - 22, 333, f, "slate", "ink")
    rect(d, 316, f - 20, 331, f - 2, "grey")
    rect(d, 322, f - 14, 326, f - 10, "lgrey", "ink")
    vline(img, 318, f - 16, f - 8, "lgrey")
    # ======== PLANTA 2: ESTRATEGIA ========
    y0 = TOP + 2 * FH
    f = fy(2)
    rect(d, 35, y0 + 14, 99, y0 + 46, "wood_l", "ink")
    rect(d, 37, y0 + 16, 97, y0 + 44, "sky" if not night else "blue")
    dither_rect(img, 37, y0 + 16, 97, y0 + 44, "white", 0.15)
    text(img, 40, y0 + 17, "VALDORIA", "navy")
    # tablón de corcho con notas e hilo rojo
    rect(d, 106, y0 + 14, 140, y0 + 36, "wood_l", "wood_d")
    dither_rect(img, 107, y0 + 15, 139, y0 + 35, "wood", 0.4)
    notes = [(109, y0 + 17, "white"), (121, y0 + 18, "gold"), (131, y0 + 16, "rose"), (112, y0 + 27, "pgreen"), (127, y0 + 28, "white")]
    for nx, ny, nc in notes:
        rect(d, nx, ny, nx + 6, ny + 5, nc, "wood_d")
        pset(img, nx + 3, ny, "red")
    d.line([(112, y0 + 17), (124, y0 + 18), (134, y0 + 16)], fill=C("red"))
    d.line([(115, y0 + 27), (130, y0 + 28)], fill=C("red"))
    # mesa de trabajo con planos
    desk(img, d, 138, 178, f - 9, f, "wood")
    rect(d, 142, f - 11, 158, f - 10, "paper")
    rect(d, 160, f - 12, 164, f - 10, "white", "lgrey")
    # ======== PLANTA 2: PARLAMENTO ========
    rect(d, 194, y0 + 14, 262, y0 + 46, "white", "ink")
    hline(img, 196, 260, y0 + 43, "lgrey")
    # atril
    d.polygon([(276, f), (292, f), (290, f - 13), (278, f - 13)], fill=C("wood"), outline=C("ink"))
    rect(d, 275, f - 15, 293, f - 13, "wood_l", "ink")
    rect(d, 282, f - 9, 286, f - 5, "gold", "wood_d")
    plant(img, d, 304, f)
    # fuente de agua
    rect(d, 316, f - 12, 326, f, "lgrey", "ink")
    rect(d, 317, f - 22, 325, f - 13, "sky", "ink")
    dither_rect(img, 318, f - 21, 324, f - 14, "white", 0.25)
    pset(img, 318, f - 9, "blue")
    # bancos de escaños de muestra
    for k in range(3):
        rect(d, 200 + k * 22, f - 6, 216 + k * 22, f - 4, "burg", "ink")
        rect(d, 201 + k * 22, f - 3, 202 + k * 22, f, "ink")
        rect(d, 214 + k * 22, f - 3, 215 + k * 22, f, "ink")
    # ---- acera y calzada ----
    rect(d, 0, 191, W - 1, 205, "lgrey")
    for x in range(0, W, 10):
        vline(img, x, 191, 205, "grey")
    dither_rect(img, 0, 191, W - 1, 205, "paper", 0.2)
    hline(img, 0, W - 1, 191, "grey")
    rect(d, 0, 206, W - 1, 207, "grey")
    hline(img, 0, W - 1, 207, "ink")
    rect(d, 0, 208, W - 1, H - 1, "ink" if night else "navy")
    for x in range(4, W, 18):
        hline(img, x, x + 8, 214, "gold" if not night else "grey")
    return img


if __name__ == "__main__":
    out = sys.argv[1]
    sede(False).save(out + "/sede2_day.png", optimize=True)
    sede(True).save(out + "/sede2_night.png", optimize=True)
    big = Image.new("RGB", (W * 3, H * 6 + 6))
    big.paste(sede(False).resize((W * 3, H * 3), Image.NEAREST), (0, 0))
    big.paste(sede(True).resize((W * 3, H * 3), Image.NEAREST), (0, H * 3 + 6))
    big.save("/home/user/w/preview_sede.png")
