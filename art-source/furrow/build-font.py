"""Furrow: a hand-lettered marker font for the sketch design.

Every letter is drawn as a few pen strokes (a "skeleton"), inked with a round marker
of a given width, then traced back into outlines and saved as a font.
Two weights come from the same skeletons: Bold (headlines) and Regular (small text).
It's a unicase font: capitals use the lowercase shapes, like the lettering it's based on.

    python3 build-font.py            # writes ../../assets/fonts/furrow-*.woff and .ttf
"""
import math, os, random, sys
from PIL import Image, ImageDraw
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "assets", "fonts"))

UPM, XH, ASC, DESC = 1000, 500, 745, -245
A, D = 1.62, -0.62          # ascender and descender levels (x-height = 1)

# ---------------------------------------------------------------- pen helpers
def arc(cx, cy, rx, ry, a0, a1, step=6):
    n = max(2, int(abs(a1 - a0) / step) + 1)
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))),
             cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1)))) for i in range(n)]

def spline(*p, n=10):
    """Catmull-Rom curve through the points."""
    p = list(p); pts = []
    ext = [p[0]] + p + [p[-1]]
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for k in range(n):
            t = k / n; t2, t3 = t * t, t * t * t
            pts.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    pts.append(p[-1])
    return pts

def line(*p): return list(p)
def cat(*parts):
    out = []
    for q in parts: out += q if not out else q[1:] if q[0] == out[-1] else q
    return out
def mirror(strokes, w):
    return [[(w - x, y) for x, y in s] for s in strokes]

# ---------------------------------------------------------------- the letters
# Each entry: strokes (lists of points), dots (x, y, size). Units: x-height = 1.
def bowl(cx=0.45, r=0.45): return arc(cx, 0.5, r, 0.5, 0, 360)
ARCH = lambda x0, x1: spline((x0, 0.55), (x0 + 0.16 * (x1 - x0) / 0.78, 0.9), (x0 + 0.42 * (x1 - x0) / 0.78, 1.0),
                             (x0 + 0.68 * (x1 - x0) / 0.78, 0.88), (x1, 0.58), (x1, 0.0))
G = {}
G["a"] = ([bowl(0.44, 0.43), spline((0.87, 1.0), (0.87, 0.3), (0.89, 0.06), (0.98, 0.0))], [])
G["b"] = ([line((0, A), (0, 0)), bowl(0.45, 0.45)], [])
G["c"] = ([arc(0.46, 0.5, 0.46, 0.5, 42, 316)], [])
G["d"] = ([bowl(0.43, 0.43), spline((0.86, A), (0.86, 0.3), (0.88, 0.06), (0.97, 0.0))], [])
G["e"] = ([cat(line((0.06, 0.45), (0.9, 0.45)), spline((0.9, 0.45), (0.9, 0.62), (0.8, 0.88), (0.5, 1.0), (0.18, 0.9), (0.02, 0.6), (0.04, 0.3), (0.24, 0.04), (0.52, 0.0), (0.78, 0.08), n=8))], [])
G["f"] = ([spline((0.2, 0.0), (0.2, 1.25), (0.3, 1.52), (0.52, 1.62), (0.7, 1.52)), line((0.0, 1.0), (0.54, 1.0))], [])
G["g"] = ([bowl(0.43, 0.43), spline((0.86, 1.0), (0.86, -0.22), (0.72, -0.53), (0.42, -0.62), (0.12, -0.48))], [])
G["h"] = ([line((0, A), (0, 0)), ARCH(0, 0.78)], [])
G["i"] = ([line((0, 1.0), (0, 0))], [(0, 1.42, 1.12)])
G["j"] = ([spline((0.32, 1.0), (0.32, -0.26), (0.2, -0.54), (-0.04, -0.62), (-0.2, -0.5))], [(0.32, 1.42, 1.12)])
G["k"] = ([line((0, A), (0, 0)), line((0.66, 1.0), (0.05, 0.42)), line((0.24, 0.6), (0.72, 0.0))], [])
G["l"] = ([spline((0, A), (0, 0.22), (0.06, 0.04), (0.22, 0.0))], [])
G["m"] = ([line((0, 1.0), (0, 0)),
           spline((0, 0.55), (0.13, 0.9), (0.33, 1.0), (0.52, 0.86), (0.6, 0.56), (0.6, 0.0)),
           spline((0.6, 0.55), (0.73, 0.9), (0.93, 1.0), (1.12, 0.86), (1.2, 0.56), (1.2, 0.0))], [])
G["n"] = ([line((0, 1.0), (0, 0)), ARCH(0, 0.78)], [])
G["o"] = ([arc(0.47, 0.5, 0.47, 0.5, 0, 360)], [])
G["p"] = ([line((0, 1.0), (0, D)), bowl(0.45, 0.45)], [])
G["q"] = ([bowl(0.43, 0.43), spline((0.86, 1.0), (0.86, D + 0.1), (0.9, D + 0.02), (1.0, D))], [])
G["r"] = ([line((0, 1.0), (0, 0)), spline((0, 0.55), (0.12, 0.88), (0.34, 1.0), (0.58, 0.93))], [])
G["s"] = ([spline((0.66, 0.85), (0.48, 1.0), (0.22, 0.97), (0.07, 0.8), (0.16, 0.6), (0.42, 0.5), (0.64, 0.38),
                  (0.68, 0.17), (0.48, 0.01), (0.2, 0.01), (0.02, 0.16))], [])
G["t"] = ([spline((0.2, 1.42), (0.2, 0.26), (0.28, 0.05), (0.48, 0.0), (0.62, 0.07)), line((0.0, 1.0), (0.56, 1.0))], [])
G["u"] = ([spline((0, 1.0), (0, 0.42), (0.1, 0.11), (0.36, 0.0), (0.62, 0.1), (0.76, 0.44)), line((0.78, 1.0), (0.78, 0.0))], [])
G["v"] = ([spline((0, 1.0), (0.16, 0.5), (0.34, 0.04), (0.42, 0.0), (0.5, 0.04), (0.68, 0.5), (0.84, 1.0), n=6)], [])
G["w"] = ([spline((0, 1.0), (0.12, 0.45), (0.24, 0.02), (0.38, 0.4), (0.52, 0.76), (0.66, 0.4), (0.8, 0.02),
                  (0.92, 0.45), (1.04, 1.0), n=6)], [])
G["x"] = ([line((0, 1.0), (0.78, 0.0)), line((0.78, 1.0), (0, 0.0))], [])
G["y"] = ([spline((0, 1.0), (0, 0.45), (0.1, 0.12), (0.36, 0.01), (0.62, 0.11), (0.77, 0.42)),
           spline((0.78, 1.0), (0.78, -0.24), (0.68, -0.52), (0.42, -0.62), (0.14, -0.5))], [])
G["z"] = ([line((0.04, 1.0), (0.74, 1.0), (0.02, 0.0), (0.78, 0.0))], [])
# figures
H = 1.42
G["zero"] = ([arc(0.42, H / 2, 0.42, H / 2, 0, 360)], [])
G["one"] = ([line((0.0, 1.16), (0.34, H), (0.34, 0.0))], [])
G["two"] = ([cat(spline((0.04, 1.08), (0.2, 1.36), (0.46, H), (0.7, 1.26), (0.72, 0.96), (0.5, 0.6), (0.0, 0.0)), line((0.0, 0.0), (0.8, 0.0)))], [])
G["three"] = ([spline((0.06, 1.24), (0.3, H), (0.6, 1.37), (0.7, 1.1), (0.48, 0.84), (0.28, 0.8)),
               spline((0.46, 0.82), (0.72, 0.64), (0.74, 0.3), (0.52, 0.03), (0.24, 0.0), (0.02, 0.16))], [])
G["four"] = ([line((0.6, 0.0), (0.6, H), (0.0, 0.42), (0.84, 0.42))], [])
G["five"] = ([cat(line((0.72, H), (0.12, H), (0.06, 0.8)),
                  spline((0.06, 0.8), (0.36, 0.9), (0.66, 0.8), (0.76, 0.48), (0.64, 0.13), (0.36, 0.0), (0.04, 0.14)))], [])
G["six"] = ([spline((0.68, 1.36), (0.42, H), (0.14, 1.2), (0.0, 0.7), (0.06, 0.24), (0.36, 0.0), (0.66, 0.12),
                    (0.76, 0.44), (0.6, 0.76), (0.3, 0.8), (0.06, 0.6))], [])
G["seven"] = ([line((0.0, H), (0.78, H), (0.26, 0.0))], [])
G["eight"] = ([arc(0.4, 1.07, 0.31, 0.33, -90, 270), arc(0.41, 0.38, 0.39, 0.38, 90, 450)], [])
G["nine"] = ([spline((0.08, 0.06), (0.34, 0.0), (0.62, 0.22), (0.76, 0.72), (0.7, 1.18), (0.4, H), (0.1, 1.3),
                     (0.0, 0.98), (0.16, 0.66), (0.46, 0.62), (0.72, 0.84))], [])
# punctuation
G["period"] = ([], [(0, 0.06, 1.08)])
G["comma"] = ([spline((0.06, 0.08), (0.06, -0.08), (0.0, -0.22), (-0.1, -0.32), n=6)], [(0.04, 0.07, 1.08)])
G["colon"] = ([], [(0, 0.06, 1.08), (0, 0.86, 1.08)])
G["semicolon"] = ([spline((0.06, 0.08), (0.06, -0.08), (0.0, -0.22), (-0.1, -0.32), n=6)], [(0.04, 0.07, 1.08), (0.04, 0.86, 1.08)])
G["exclam"] = ([line((0, H), (0, 0.46))], [(0, 0.06, 1.1)])
G["question"] = ([spline((0.0, 1.12), (0.12, 1.36), (0.38, H), (0.62, 1.28), (0.6, 1.0), (0.36, 0.8), (0.32, 0.46))], [(0.32, 0.06, 1.1)])
TICK = lambda x: spline((x + 0.08, 1.56), (x + 0.07, 1.38), (x - 0.03, 1.2), n=6)
TURN = lambda x: spline((x - 0.02, 1.2), (x - 0.01, 1.38), (x + 0.09, 1.56), n=6)
G["quotesingle"] = ([line((0.0, 1.56), (0.0, 1.22))], [])
G["quotedbl"] = ([line((0.0, 1.56), (0.0, 1.22)), line((0.26, 1.56), (0.26, 1.22))], [])
G["quoteright"] = ([TICK(0)], [])
G["quoteleft"] = ([TURN(0)], [])
G["quotedblright"] = ([TICK(0), TICK(0.28)], [])
G["quotedblleft"] = ([TURN(0), TURN(0.28)], [])
G["hyphen"] = ([line((0, 0.52), (0.42, 0.52))], [])
G["endash"] = ([line((0, 0.52), (0.62, 0.52))], [])
G["emdash"] = ([line((0, 0.52), (1.0, 0.52))], [])
G["ampersand"] = ([spline((0.88, 0.0), (0.5, 0.42), (0.22, 0.8), (0.14, 1.08), (0.26, 1.36), (0.46, H), (0.62, 1.28),
                         (0.56, 1.04), (0.28, 0.8), (0.04, 0.52), (0.06, 0.16), (0.34, 0.0), (0.62, 0.1), (0.86, 0.48))], [])
G["slash"] = ([line((0.0, -0.12), (0.6, 1.52))], [])
G["parenleft"] = ([arc(0.62, 0.62, 0.62, 1.0, 118, 242)], [])
G["parenright"] = (mirror([arc(0.62, 0.62, 0.62, 1.0, 118, 242)], 0.3), [])
G["at"] = ([arc(0.74, 0.62, 0.3, 0.32, 0, 360),
            cat(spline((1.04, 0.96), (1.04, 0.42), (1.12, 0.26), (1.3, 0.32), (1.44, 0.62)), arc(0.74, 0.62, 0.72, 0.78, 4, 300))], [])
G["plus"] = ([line((0, 0.56), (0.6, 0.56)), line((0.3, 0.26), (0.3, 0.86))], [])
G["equal"] = ([line((0, 0.72), (0.56, 0.72)), line((0, 0.38), (0.56, 0.38))], [])
G["periodcentered"] = ([], [(0, 0.56, 1.08)])
G["numbersign"] = ([line((0.26, 1.3), (0.18, 0.0)), line((0.62, 1.3), (0.54, 0.0)), line((0.0, 0.88), (0.8, 0.88)), line((0.0, 0.42), (0.78, 0.42))], [])
G["percent"] = ([arc(0.26, 1.12, 0.26, 0.3, 0, 360), arc(1.0, 0.3, 0.26, 0.3, 0, 360), line((0.06, 0.0), (1.2, H))], [])
G["asterisk"] = ([line((0.3, 1.5), (0.3, 0.98)), line((0.06, 1.38), (0.54, 1.1)), line((0.06, 1.1), (0.54, 1.38))], [])
G["ellipsis"] = ([], [(0, 0.06, 1.08), (0.5, 0.06, 1.08), (1.0, 0.06, 1.08)])
G["dollar"] = ([*G["s"][0], line((0.34, 1.18), (0.34, -0.18))], [])
G["underscore"] = ([line((0, -0.22), (0.72, -0.22))], [])
G["bullet"] = ([], [(0, 0.56, 1.5)])
G["arrowright"] = ([line((0, 0.56), (0.84, 0.56)), line((0.52, 0.86), (0.86, 0.56), (0.52, 0.26))], [])

# accents (drawn over a base letter, centred on it)
ACC = {
    "acute": ([line((-0.08, 1.26), (0.12, 1.5))], []),
    "grave": ([line((0.08, 1.26), (-0.12, 1.5))], []),
    "circumflex": ([line((-0.2, 1.26), (0.0, 1.48), (0.2, 1.26))], []),
    "dieresis": ([], [(-0.2, 1.36, 0.96), (0.2, 1.36, 0.96)]),
    "tilde": ([spline((-0.26, 1.3), (-0.12, 1.44), (0.1, 1.32), (0.26, 1.44), n=6)], []),
}
COMPOSITES = {
    "aacute": ("a", "acute"), "agrave": ("a", "grave"), "acircumflex": ("a", "circumflex"), "adieresis": ("a", "dieresis"),
    "eacute": ("e", "acute"), "egrave": ("e", "grave"), "ecircumflex": ("e", "circumflex"), "edieresis": ("e", "dieresis"),
    "iacute": ("dotlessi", "acute"), "igrave": ("dotlessi", "grave"), "icircumflex": ("dotlessi", "circumflex"), "idieresis": ("dotlessi", "dieresis"),
    "oacute": ("o", "acute"), "ograve": ("o", "grave"), "ocircumflex": ("o", "circumflex"), "odieresis": ("o", "dieresis"),
    "uacute": ("u", "acute"), "ugrave": ("u", "grave"), "ucircumflex": ("u", "circumflex"), "udieresis": ("u", "dieresis"),
    "ntilde": ("n", "tilde"),
}
G["dotlessi"] = ([line((0, 1.0), (0, 0))], [])
G["ccedilla"] = ([*G["c"][0], spline((0.46, 0.0), (0.5, -0.12), (0.44, -0.26), (0.3, -0.32), n=6)], [])

CHARS = {chr(c): chr(c) for c in range(ord("a"), ord("z") + 1)}
NAMES = {"0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight",
         "9": "nine", ".": "period", ",": "comma", ":": "colon", ";": "semicolon", "!": "exclam", "?": "question",
         "'": "quotesingle", '"': "quotedbl", "’": "quoteright", "‘": "quoteleft", "”": "quotedblright",
         "“": "quotedblleft", "-": "hyphen", "‐": "hyphen", "–": "endash", "—": "emdash", "&": "ampersand",
         "/": "slash", "(": "parenleft", ")": "parenright", "@": "at", "+": "plus", "=": "equal", "·": "periodcentered",
         "#": "numbersign", "%": "percent", "*": "asterisk", "…": "ellipsis", "$": "dollar", "_": "underscore",
         "•": "bullet", "→": "arrowright", "ı": "dotlessi", "ç": "ccedilla",
         "á": "aacute", "à": "agrave", "â": "acircumflex", "ä": "adieresis", "é": "eacute",
         "è": "egrave", "ê": "ecircumflex", "ë": "edieresis", "í": "iacute", "ì": "igrave",
         "î": "icircumflex", "ï": "idieresis", "ó": "oacute", "ò": "ograve", "ô": "ocircumflex",
         "ö": "odieresis", "ú": "uacute", "ù": "ugrave", "û": "ucircumflex", "ü": "udieresis",
         "ñ": "ntilde"}

# ---------------------------------------------------------------- inking
TUCK = {"j": 0.34}                      # x-height units the glyph may hang left of its origin

def ink(name, W, seed):
    """Return (outline contours in font units, advance width) for one glyph at pen width W."""
    if name in COMPOSITES:
        base, acc = COMPOSITES[name]
        bs, bd = G[base]
        bx = [p[0] for s in bs for p in s] + [d[0] for d in bd]
        cx = (min(bx) + max(bx)) / 2
        a_s, a_d = ACC[acc]
        strokes = bs + [[(x + cx, y) for x, y in s] for s in a_s]
        dots = bd + [(x + cx, y, k) for x, y, k in a_d]
    else:
        strokes, dots = G[name]
    y0c, y1c = W / 2, XH - W / 2
    ascC, descC = ASC - W / 2, DESC + W / 2
    S = y1c - y0c
    def Y(L):
        if L <= 1 and L >= 0: return y0c + L * S
        if L > 1: return y1c + (L - 1) / (A - 1) * (ascC - y1c)
        return y0c + L / D * (descC - y0c)
    rnd = random.Random(seed)
    xs = [p[0] for s in strokes for p in s] + [d[0] for d in dots]
    minx, maxx = min(xs), max(xs)
    sb = 0.06 * S + 5
    # hand-drawn wobble: the letter sits a touch off the line and leans a little
    rot = math.radians(rnd.uniform(-3.6, 3.6)); dy = rnd.uniform(-0.04, 0.04) * S
    ph = [rnd.uniform(0, 6.28) for _ in range(6)]
    cxm = (minx + maxx) / 2
    def P(x, L):
        X = (x - cxm) * S; Yv = Y(L) - XH / 2
        X, Yv = X * math.cos(rot) - Yv * math.sin(rot), X * math.sin(rot) + Yv * math.cos(rot)
        X += 0.02 * S * math.sin(L * 3.1 + ph[0]) + 0.01 * S * math.sin(L * 7.3 + ph[1])
        Yv += 0.02 * S * math.sin(x * 3.3 + ph[2]) + 0.008 * S * math.sin(x * 9.1 + ph[5]) + dy
        return X + (cxm - minx) * S + sb + W / 2, Yv + XH / 2
    adv = round((maxx - minx) * S + 2 * sb + W)
    pad = 40
    ox, oy = -pad, ASC + 220            # raster origin in font units (left, top)
    Wpx, Hpx = adv + 2 * pad, ASC + 220 - DESC + 220
    SS = 1                              # draw at 1 px per unit, trace at half that (with sub-pixel accuracy)
    img = Image.new("L", (Wpx * SS, Hpx * SS), 0)
    d = ImageDraw.Draw(img)
    def px(x, y): return ((x - ox) * SS, (oy - y) * SS)
    for si, s in enumerate(strokes):
        pts = []
        for i in range(len(s) - 1):
            (xa, ya), (xb, yb) = s[i], s[i + 1]
            seg = math.hypot((xb - xa) * S, (Y(yb) - Y(ya)))
            k = max(1, int(seg / 8))
            pts += [(xa + (xb - xa) * j / k, ya + (yb - ya) * j / k) for j in range(k)]
        pts.append(s[-1])
        n = len(pts); prev = None
        for i, (x, L) in enumerate(pts):
            u = i / max(1, n - 1)
            # marker ink: a little uneven along the stroke, pooling slightly where the pen lands and lifts
            w = W * (1 + 0.08 * math.sin(u * 5.5 + ph[3] + si) + 0.04 * math.sin(u * 13 + ph[4])
                     + 0.09 * math.exp(-(u / 0.05) ** 2) + 0.07 * math.exp(-((1 - u) / 0.05) ** 2))
            X, Yv = P(x, L); cxp, cyp = px(X, Yv); r = w / 2 * SS
            d.ellipse((cxp - r, cyp - r, cxp + r, cyp + r), fill=255)
            if prev:
                (pxp, pyp, pr) = prev
                dxl, dyl = cxp - pxp, cyp - pyp; ll = math.hypot(dxl, dyl) or 1
                nx, ny = -dyl / ll, dxl / ll
                d.polygon([(pxp + nx * pr, pyp + ny * pr), (cxp + nx * r, cyp + ny * r),
                           (cxp - nx * r, cyp - ny * r), (pxp - nx * pr, pyp - ny * pr)], fill=255)
            prev = (cxp, cyp, r)
    for (x, L, k) in dots:
        X, Yv = P(x, L); cxp, cyp = px(X, Yv); r = W / 2 * k * SS
        d.ellipse((cxp - r, cyp - r * 0.96, cxp + r, cyp + r * 0.96), fill=255)
    img = img.resize((Wpx // 2, Hpx // 2), Image.BOX)
    contours = trace(img, lambda i, j: (ox + i * 2, oy - j * 2))
    if name in TUCK:                    # let a descender tail tuck under the letter before it
        t = TUCK[name] * S
        contours = [[(x - t, y) for x, y in c] for c in contours]
        adv = round(adv - t)
    return contours, adv

# ---------------------------------------------------------------- tracing
def trace(img, to_units):
    w, h = img.size
    bbox = img.getbbox()
    if not bbox: return []
    x0, y0, x1, y1 = max(0, bbox[0] - 2), max(0, bbox[1] - 2), min(w, bbox[2] + 2), min(h, bbox[3] + 2)
    data = img.load()
    def v(i, j):
        if i < x0 or j < y0 or i >= x1 or j >= y1: return 0.0
        return data[i, j] / 255.0
    pt = {}
    def ep(e):
        if e in pt: return pt[e]
        kind, i, j = e
        if kind == "h": va, vb, a, b = v(i, j), v(i + 1, j), (i, j), (i + 1, j)
        else: va, vb, a, b = v(i, j), v(i, j + 1), (i, j), (i, j + 1)
        t = 0.5 if vb == va else (0.5 - va) / (vb - va)
        p = (a[0] + (b[0] - a[0]) * t + 0.5, a[1] + (b[1] - a[1]) * t + 0.5)
        pt[e] = p; return p
    adj = {}
    def link(a, b):
        adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
    for j in range(y0 - 1, y1):
        for i in range(x0 - 1, x1):
            a, b, c, dd = v(i, j) >= .5, v(i + 1, j) >= .5, v(i + 1, j + 1) >= .5, v(i, j + 1) >= .5
            idx = a * 8 + b * 4 + c * 2 + dd
            if idx in (0, 15): continue
            T, R, B, L = ("h", i, j), ("v", i + 1, j), ("h", i, j + 1), ("v", i, j)
            ctr = (v(i, j) + v(i + 1, j) + v(i + 1, j + 1) + v(i, j + 1)) / 4 >= .5
            segs = {1: [(L, B)], 2: [(B, R)], 3: [(L, R)], 4: [(T, R)], 6: [(T, B)], 7: [(L, T)], 8: [(L, T)],
                    9: [(T, B)], 11: [(T, R)], 12: [(L, R)], 13: [(B, R)], 14: [(L, B)],
                    5: [(L, T), (B, R)] if ctr else [(T, R), (L, B)],
                    10: [(T, R), (L, B)] if ctr else [(L, T), (B, R)]}[idx]
            for s in segs: link(*s)
    seen, loops = set(), []
    for start in adj:
        if start in seen: continue
        loop, prev, cur = [], None, start
        while True:
            seen.add(cur); loop.append(ep(cur))
            nxt = [n for n in adj[cur] if n != prev]
            if not nxt: break
            prev, cur = cur, nxt[0]
            if cur == start: break
        if len(loop) > 6: loops.append(loop)
    out = []
    for lp in loops:
        u = [to_units(x, y) for x, y in lp]
        u = rdp_closed(u, 1.4)
        if len(u) >= 4: out.append(u)
    # orientation: outer contours clockwise, holes counter-clockwise (TrueType)
    def area(c): return sum(c[i][0] * c[i - 1][1] - c[i - 1][0] * c[i][1] for i in range(len(c))) / 2
    def inside(p, c):
        x, y = p; r = False
        for i in range(len(c)):
            (xa, ya), (xb, yb) = c[i - 1], c[i]
            if (ya > y) != (yb > y) and x < (xb - xa) * (y - ya) / (yb - ya) + xa: r = not r
        return r
    fixed = []
    for k, c in enumerate(out):
        depth = sum(inside(c[0], o) for m, o in enumerate(out) if m != k)
        want_cw = depth % 2 == 0
        a = area(c)  # positive = counter-clockwise (y up)... see below
        is_cw = a > 0     # with this formula and y-up coordinates, a > 0 means clockwise
        if is_cw != want_cw: c = c[::-1]
        fixed.append([(round(x), round(y)) for x, y in c])
    return fixed

def rdp(pts, eps):
    if len(pts) < 3: return pts
    (xa, ya), (xb, yb) = pts[0], pts[-1]
    dx, dy = xb - xa, yb - ya; L = math.hypot(dx, dy) or 1e-9
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        dd = abs(dy * pts[i][0] - dx * pts[i][1] + xb * ya - yb * xa) / L
        if dd > dmax: dmax, idx = dd, i
    if dmax > eps: return rdp(pts[:idx + 1], eps)[:-1] + rdp(pts[idx:], eps)
    return [pts[0], pts[-1]]

def rdp_closed(pts, eps):
    far = max(range(len(pts)), key=lambda i: (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2)
    a = rdp(pts[:far + 1], eps); b = rdp(pts[far:] + [pts[0]], eps)
    return a[:-1] + b[:-1]

# ---------------------------------------------------------------- font
def build(style, W, weight):
    order = [".notdef", "space"]
    cmap = {32: "space", 160: "space"}
    for ch in CHARS:
        cmap[ord(ch)] = ch; cmap[ord(ch.upper())] = ch
    for ch, nm in NAMES.items():
        cmap[ord(ch)] = nm
        up = ch.upper()
        if len(up) == 1 and up != ch and ord(up) not in cmap: cmap[ord(up)] = nm   # capitals share the lowercase shapes
    names = sorted(set(cmap.values()) - {"space"}, key=lambda n: (len(n) > 1, n))
    order += names
    glyphs, metrics = {}, {}
    pen = TTGlyphPen(None); glyphs[".notdef"] = pen.glyph(); metrics[".notdef"] = (round(W * 3), 0)
    pen = TTGlyphPen(None); glyphs["space"] = pen.glyph(); metrics["space"] = (round(250 + W * 0.45), 0)
    for k, nm in enumerate(names):
        contours, adv = ink(nm, W, seed=sum(map(ord, nm)) * 7 + 3)
        pen = TTGlyphPen(None)
        xmin = 0
        for c in contours:
            pen.moveTo(c[0])
            for p in c[1:]: pen.lineTo(p)
            pen.closePath()
        if contours: xmin = min(p[0] for c in contours for p in c)
        glyphs[nm] = pen.glyph(); metrics[nm] = (adv, xmin)
        sys.stdout.write(f"\r{style}: {k + 1}/{len(names)} {nm:16s}"); sys.stdout.flush()
    print()
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=900, descent=-300, lineGap=0)
    fb.setupNameTable({"familyName": "Furrow", "styleName": style, "uniqueFontIdentifier": f"Furrow-{style}",
                       "fullName": f"Furrow {style}", "psName": f"Furrow-{style}", "version": "Version 1.000",
                       "copyright": "Drawn for the Yale Food Systems Symposium, 2027"})
    fb.setupOS2(version=4, sTypoAscender=900, sTypoDescender=-300, sTypoLineGap=0, usWinAscent=960, usWinDescent=330,
                sxHeight=XH, sCapHeight=XH, usWeightClass=weight, fsSelection=(0x20 if weight >= 700 else 0x40) | 0x80,
                achVendID="YFSS")
    fb.setupPost()
    os.makedirs(OUT, exist_ok=True)
    base = os.path.join(OUT, f"furrow-{style.lower()}")
    fb.save(base + ".ttf")
    f = TTFont(base + ".ttf"); f.flavor = "woff"; f.save(base + ".woff")
    print(base + ".woff", os.path.getsize(base + ".woff"), "bytes")

if __name__ == "__main__":
    build("Bold", 158, 700)
    build("Regular", 76, 400)
