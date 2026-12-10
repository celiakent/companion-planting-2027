"""The homepage title sticker for the sketch design: "companion planting" in Furrow Bold on a
die-cut cream sticker. (The animated scene beside it is made by animate-hero.py.)

Run after build-font.py:
    python3 build-hero.py     # writes ../../assets/img/sketch/hero-words.svg
"""
import importlib.util, math, os
from PIL import Image, ImageDraw, ImageFilter
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "assets", "img", "sketch")
INK, CREAM = "#00356b", "#efe6d3"   # Yale blue ink and cream paper (the first version was red, #e1261c)

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
sk = load("sketches", os.path.join(HERE, "draw-sketches.py"))
ff = load("furrow", os.path.join(ROOT, "art-source", "furrow", "build-font.py"))

font = TTFont(os.path.join(ROOT, "assets", "fonts", "furrow-bold.ttf"))
cmap, glyf, hmtx = font.getBestCmap(), font["glyf"], font["hmtx"]

def text_width(s, F): return sum(hmtx[cmap[ord(ch)]][0] for ch in s) * F / 1000

def text_contours(s, F, x, base):
    out, pen = [], 0
    for ch in s:
        g = cmap[ord(ch)]
        gl = glyf[g]
        if gl.numberOfContours > 0:
            coords, ends, _ = gl.getCoordinates(glyf)
            st = 0
            for e in ends:
                out.append([(x + (pen + cx) * F / 1000, base - cy * F / 1000) for cx, cy in coords[st:e + 1]]); st = e + 1
        pen += hmtx[g][0]
    return out

def fig_strokes(scale, ox, oy):
    items = sk.hero()
    strokes, dots = [], []
    for k, it in enumerate(i for i in items if not isinstance(i, sk.Dot)):
        p = sk.rdp(sk.wobble(it, 0.75, 7 * 101 + k), 0.18)
        strokes.append([(ox + x * scale, oy + y * scale) for x, y in p])
    for d in (i for i in items if isinstance(i, sk.Dot)):
        dots.append((ox + d.x * scale, oy + d.y * scale, d.r * scale))
    return strokes, dots

def sticker(letters, strokes, dots, W, H, bridge, grow=30):
    """Die-cut shape: everything, grown outward with rounded corners, holes filled."""
    m = Image.new("L", (W, H), 0); d = ImageDraw.Draw(m)
    d.rounded_rectangle(bridge, radius=40, fill=255)          # joins the words and the drawing into one sticker
    for c in letters: d.polygon(c, fill=255)
    for s in strokes: d.line(s, fill=255, width=14, joint="curve")
    for x, y, r in dots: d.ellipse((x - r - 4, y - r - 4, x + r + 4, y + r + 4), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(grow * 0.62)).point(lambda v: 255 if v > 18 else 0)
    ImageDraw.floodfill(m, (0, 0), 128)                      # outside
    m = m.point(lambda v: 0 if v == 128 else 255)            # everything not outside is sticker
    m = m.filter(ImageFilter.GaussianBlur(6))                # soften the cut
    cs = ff.trace(m, lambda i, j: (i, j))
    return max(cs, key=lambda c: abs(sum(c[i][0] * c[i - 1][1] - c[i - 1][0] * c[i][1] for i in range(len(c)))))

def poly_d(cs):
    return "".join("M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in c) + "Z" for c in cs)

def line_d(strokes):
    out = []
    for p in strokes:
        out.append(f"M{p[0][0]:.1f} {p[0][1]:.1f}" + "".join(f"l{p[i][0] - p[i - 1][0]:.1f} {p[i][1] - p[i - 1][1]:.1f}" for i in range(1, len(p))))
    return "".join(out)

def write(name, letters, strokes, dots, lw, bridge, margin=58):
    xs = [x for c in letters for x, y in c] + [x for p in strokes for x, y in p]
    ys = [y for c in letters for x, y in c] + [y for p in strokes for x, y in p]
    dx, dy = margin - min(xs), margin - min(ys)
    W, H = int(max(xs) + dx + margin), int(max(ys) + dy + margin)
    letters = [[(x + dx, y + dy) for x, y in c] for c in letters]
    strokes = [[(x + dx, y + dy) for x, y in p] for p in strokes]
    dots = [(x + dx, y + dy, r) for x, y, r in dots]
    bridge = (bridge[0] + dx, bridge[1] + dy, bridge[2] + dx, bridge[3] + dy)
    st = sticker(letters, strokes, dots, W, H, bridge)
    # The page places the sticker with <use href="...#words">, so it takes the page's --ink and --cream colours.
    # The colours after the commas are only for opening the file on its own.
    ink, paper = f"var(--ink,{INK})", f"var(--cream,{CREAM})"
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><g id="words">'
           f'<path style="fill:{paper}" d="{poly_d([st])}"/>'
           f'<path style="fill:{ink}" fill-rule="nonzero" d="{poly_d(letters)}"/>'
           + (f'<path style="fill:none;stroke:{ink}" stroke-width="{lw}" stroke-linecap="round" stroke-linejoin="round" d="{line_d(strokes)}"/>' if strokes else "")
           + "".join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" style="fill:{ink}"/>' for x, y, r in dots) + "</g></svg>\n")
    open(os.path.join(OUT, name), "w").write(svg)
    print(name, W, H, len(svg), "bytes")

if __name__ == "__main__":
    # "companion planting" on its own die-cut sticker; the scene next to it is animated (animate-hero.py)
    F = 160
    w1, w2 = text_width("companion", F), text_width("planting", F)
    b1 = 0.78 * F; b2 = b1 + 0.92 * F
    top, bot = b1 - 0.76 * F, b2 + 0.28 * F
    letters = text_contours("companion", F, 0, b1) + text_contours("planting", F, 0.08 * F, b2)
    write("hero-words.svg", letters, [], [], 3.6, bridge=(w2 * 0.15, top + 0.35 * F, w2 * 0.85, bot - 0.25 * F))
