"""Utilidades de pixel art: paleta, fuente 5x7, tramados y guardado."""
from PIL import Image, ImageDraw
import random

P = {
    "ink": (20, 16, 24), "navy": (35, 33, 58), "slate": (59, 63, 92), "grey": (107, 111, 134),
    "lgrey": (167, 169, 184), "paper": (232, 224, 200), "white": (247, 243, 232),
    "wood_d": (74, 44, 34), "wood": (122, 74, 48), "wood_l": (168, 112, 63),
    "burg": (110, 31, 46), "red": (200, 50, 58), "orange": (224, 122, 58), "gold": (232, 184, 74),
    "green_d": (31, 61, 51), "green": (63, 122, 82), "lgreen": (127, 191, 106),
    "phos": (92, 255, 138), "phos_d": (14, 42, 24), "blue": (58, 110, 168), "sky": (140, 196, 224),
    "skin_l": (240, 200, 160), "skin_m": (200, 138, 96), "skin_d": (138, 90, 58),
}
ORDER = ["ink", "navy", "slate", "grey", "lgrey", "paper", "white", "wood_d", "wood", "wood_l",
         "burg", "red", "orange", "gold", "green_d", "green", "lgreen", "phos_d", "phos", "blue", "sky",
         "skin_d", "skin_m", "skin_l"]

def C(name):
    return P[name] if isinstance(name, str) else name

# ---------------- fuente 5x7 ----------------
_G = {
 "A": [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
 "B": ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
 "C": [" ### ", "#   #", "#    ", "#    ", "#    ", "#   #", " ### "],
 "D": ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
 "E": ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
 "F": ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
 "G": [" ### ", "#   #", "#    ", "# ###", "#   #", "#   #", " ####"],
 "H": ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
 "I": [" ### ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
 "J": ["  ###", "   # ", "   # ", "   # ", "   # ", "#  # ", " ##  "],
 "K": ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
 "L": ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
 "M": ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
 "N": ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"],
 "O": [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
 "P": ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
 "Q": [" ### ", "#   #", "#   #", "#   #", "# # #", "#  # ", " ## #"],
 "R": ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
 "S": [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
 "T": ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
 "U": ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
 "V": ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
 "W": ["#   #", "#   #", "#   #", "# # #", "# # #", "## ##", "#   #"],
 "X": ["#   #", "#   #", " # # ", "  #  ", " # # ", "#   #", "#   #"],
 "Y": ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "],
 "Z": ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
 "0": [" ### ", "#   #", "#  ##", "# # #", "##  #", "#   #", " ### "],
 "1": ["  #  ", " ##  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
 "2": [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"],
 "3": ["#####", "   # ", "  #  ", "   # ", "    #", "#   #", " ### "],
 "4": ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
 "5": ["#####", "#    ", "#### ", "    #", "    #", "#   #", " ### "],
 "6": ["  ## ", " #   ", "#    ", "#### ", "#   #", "#   #", " ### "],
 "7": ["#####", "    #", "   # ", "  #  ", " #   ", " #   ", " #   "],
 "8": [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "],
 "9": [" ### ", "#   #", "#   #", " ####", "    #", "   # ", " ##  "],
 ".": ["     ", "     ", "     ", "     ", "     ", " ##  ", " ##  "],
 ",": ["     ", "     ", "     ", "     ", " ##  ", "  #  ", " #   "],
 ":": ["     ", " ##  ", " ##  ", "     ", " ##  ", " ##  ", "     "],
 "!": ["  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "     ", "  #  "],
 "¡": ["  #  ", "     ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
 "?": [" ### ", "#   #", "    #", "   # ", "  #  ", "     ", "  #  "],
 "¿": ["  #  ", "     ", "  #  ", " #   ", "#    ", "#   #", " ### "],
 "-": ["     ", "     ", "     ", " ### ", "     ", "     ", "     "],
 "+": ["     ", "  #  ", "  #  ", "#####", "  #  ", "  #  ", "     "],
 "%": ["##   ", "##  #", "   # ", "  #  ", " #   ", "#  ##", "   ##"],
 "/": ["    #", "    #", "   # ", "  #  ", " #   ", "#    ", "#    "],
 "·": ["     ", "     ", "     ", " ##  ", " ##  ", "     ", "     "],
 "€": ["  ###", " #   ", "#### ", " #   ", "#### ", " #   ", "  ###"],
 "'": ["  #  ", "  #  ", "     ", "     ", "     ", "     ", "     "],
 '"': [" # # ", " # # ", "     ", "     ", "     ", "     ", "     "],
 "(": ["   # ", "  #  ", " #   ", " #   ", " #   ", "  #  ", "   # "],
 ")": [" #   ", "  #  ", "   # ", "   # ", "   # ", "  #  ", " #   "],
 ">": [" #   ", "  #  ", "   # ", "    #", "   # ", "  #  ", " #   "],
 "<": ["   # ", "  #  ", " #   ", "#    ", " #   ", "  #  ", "   # "],
 "=": ["     ", "     ", "#####", "     ", "#####", "     ", "     "],
 "x": ["     ", "     ", "#   #", " # # ", "  #  ", " # # ", "#   #"],
 "█": ["#####"] * 7,
 "░": ["# # #", " # # ", "# # #", " # # ", "# # #", " # # ", "# # #"],
 "◆": ["     ", "  #  ", " ### ", "#####", " ### ", "  #  ", "     "],
 "◇": ["     ", "  #  ", " # # ", "#   #", " # # ", "  #  ", "     "],
 "▲": ["     ", "  #  ", "  #  ", " ### ", " ### ", "#####", "     "],
 "▼": ["     ", "#####", " ### ", " ### ", "  #  ", "  #  ", "     "],
 "●": ["     ", " ### ", "#####", "#####", "#####", " ### ", "     "],
 "○": ["     ", " ### ", "#   #", "#   #", "#   #", " ### ", "     "],
 "✓": ["     ", "    #", "   ##", "#  # ", "## # ", " ##  ", "  #  "],
 "×": ["     ", "     ", "#   #", " # # ", "  #  ", " # # ", "#   #"],
 ";": ["     ", " ##  ", " ##  ", "     ", " ##  ", "  #  ", " #   "],
 "_": ["     ", "     ", "     ", "     ", "     ", "     ", "#####"],
 " ": ["     "] * 7,
}
_ACC = {"Á": "A", "É": "E", "Í": "I", "Ó": "O", "Ú": "U", "Ñ": "N", "Ü": "U"}

def text_w(s, scale=1):
    return len(s) * 6 * scale - scale

def text(img, x, y, s, color="ink", scale=1, shadow=None, center=False, right=False):
    s = s.upper()
    if center:
        x = x - text_w(s, scale) // 2
    if right:
        x = x - text_w(s, scale)
    if shadow:
        text(img, x + scale, y + scale, s, shadow, scale)
    px = img.load()
    col = C(color)
    W, H = img.size
    cx = x
    for ch in s:
        base = _ACC.get(ch, ch)
        g = _G.get(base, _G["?"])
        for r, row in enumerate(g):
            for c, v in enumerate(row):
                if v == "#":
                    for a in range(scale):
                        for b in range(scale):
                            X, Y = cx + c * scale + a, y + r * scale + b
                            if 0 <= X < W and 0 <= Y < H:
                                px[X, Y] = col
        if ch in _ACC:  # acento o virgulilla encima
            if ch == "Ñ":
                pts = [(1, -2), (2, -2), (3, -1), (4, -2)] if False else [(1, -1), (2, -2), (3, -1), (4, -2)]
            elif ch == "Ü":
                pts = [(1, -2), (3, -2)]
            else:
                pts = [(2, -1), (3, -2)]
            for (c, r) in pts:
                for a in range(scale):
                    for b in range(scale):
                        X, Y = cx + c * scale + a, y + r * scale + b
                        if 0 <= X < W and 0 <= Y < H:
                            px[X, Y] = col
        cx += 6 * scale
    return cx

# ---------------- primitivas ----------------
def rect(d, x0, y0, x1, y1, fill=None, outline=None):
    x0, x1 = min(x0, x1), max(x0, x1); y0, y1 = min(y0, y1), max(y0, y1)
    d.rectangle([x0, y0, x1, y1], fill=C(fill) if fill else None, outline=C(outline) if outline else None)

def hline(img, x0, x1, y, col):
    px = img.load(); W, H = img.size
    for x in range(max(0, x0), min(W, x1 + 1)):
        if 0 <= y < H:
            px[x, y] = C(col)

def vline(img, x, y0, y1, col):
    px = img.load(); W, H = img.size
    for y in range(max(0, y0), min(H, y1 + 1)):
        if 0 <= x < W:
            px[x, y] = C(col)

def pset(img, x, y, col):
    W, H = img.size
    if 0 <= x < W and 0 <= y < H:
        img.putpixel((x, y), C(col))

BAYER4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

def dither_rect(img, x0, y0, x1, y1, col, level=0.5, mask=None):
    """Pone `col` en un tramado ordenado con densidad `level` (0..1)."""
    px = img.load(); W, H = img.size
    c = C(col)
    for y in range(max(0, y0), min(H, y1 + 1)):
        for x in range(max(0, x0), min(W, x1 + 1)):
            if mask is not None and not mask.getpixel((x, y)):
                continue
            if (BAYER4[y % 4][x % 4] + 0.5) / 16 < level:
                px[x, y] = c

def vgrad(img, x0, y0, x1, y1, cols):
    """Degradado vertical por bandas tramadas entre una lista de colores."""
    n = len(cols) - 1
    h = y1 - y0 + 1
    for y in range(y0, y1 + 1):
        t = (y - y0) / max(1, h - 1) * n
        i = min(int(t), n - 1)
        f = t - i
        for x in range(x0, x1 + 1):
            c = cols[i + 1] if (BAYER4[y % 4][x % 4] + 0.5) / 16 < f else cols[i]
            pset(img, x, y, c)

def caption(img, label, sub=""):
    """Añade una franja inferior con el título del boceto."""
    W, H = img.size
    out = Image.new("RGB", (W, H + 13), C("ink"))
    out.paste(img, (0, 0))
    text(out, 4, H + 3, label, "gold")
    if sub:
        text(out, W - 4, H + 3, sub, "lgrey", right=True)
    return out

def save(img, path, scale=4):
    img.resize((img.width * scale, img.height * scale), Image.NEAREST).save(path, optimize=True)

def rng(seed):
    return random.Random(seed)
