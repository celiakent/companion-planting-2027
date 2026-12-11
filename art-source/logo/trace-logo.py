"""Trace the Yale Food Systems Symposium logo into an SVG with no background.

The original (original.png) is a small picture on white. This finds the logo's edges (marching squares on the
anti-aliased pixels, with a threshold that adapts to the area around each pixel, so thin white lines inside the
hands and thin dark roots on white both survive), smooths them, and adds the parts that are too thin to trace:
the stem and the two leaf stems, drawn by hand, and a true circle for the ring.

    python3 art-source/logo/trace-logo.py      # run from the site's root; writes assets/img/yfss-logo.svg

The SVG uses currentColor, so the logo takes the colour of the text around it (navy in the sketch header,
white in the painted one). Use it with <svg><use href="assets/img/yfss-logo.svg#mark"/></svg>.
"""
import math, os
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "original.png")
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "assets", "img", "yfss-logo.svg"))
UP, BLUR, LO, SPAN = 4, 1.6, 0.30, 0.45        # upscale, neighbourhood size (px), threshold = LO + SPAN * neighbourhood darkness
INK = (36, 58, 103)                            # the logo's navy

im = Image.open(SRC).convert("RGB")
im = im.resize((im.width * UP, im.height * UP), Image.BICUBIC)
W, H = im.size
L_ink = 0.299 * INK[0] + 0.587 * INK[1] + 0.114 * INK[2]
px = im.load()
dark = Image.new("L", (W, H)); dpx = dark.load()
for y in range(H):
    for x in range(W):
        r, g, b = px[x, y]
        dpx[x, y] = int(max(0.0, min(1.0, (255 - (0.299 * r + 0.587 * g + 0.114 * b)) / (255 - L_ink))) * 255)
blur = dark.filter(ImageFilter.GaussianBlur(BLUR * UP)).load()
D = [[-1.0] * (W + 2) for _ in range(H + 2)]
for y in range(H):
    for x in range(W):
        D[y + 1][x + 1] = dpx[x, y] / 255 - (LO + SPAN * blur[x, y] / 255)

# marching squares at 0
def ek(a, b): return (a, b) if a < b else (b, a)
links = {}
for y in range(H + 1):
    for x in range(W + 1):
        c = [(x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1)]
        v = [D[y][x], D[y][x + 1], D[y + 1][x + 1], D[y + 1][x]]
        inside = [val >= 0 for val in v]
        if all(inside) or not any(inside): continue
        E = [ek(c[i], c[(i + 1) % 4]) for i in range(4)]
        cross = [i for i in range(4) if inside[i] != inside[(i + 1) % 4]]
        if len(cross) == 2: pairs = [tuple(cross)]
        else:
            joined = (sum(v) / 4 >= 0) == inside[0]
            pairs = [(3, 0), (1, 2)] if joined == inside[0] else [(0, 1), (2, 3)]
        for a, b in pairs:
            links.setdefault(E[a], []).append(E[b]); links.setdefault(E[b], []).append(E[a])

def point(k):
    (x1, y1), (x2, y2) = k; v1, v2 = D[y1][x1], D[y2][x2]
    t = -v1 / (v2 - v1) if v2 != v1 else 0.5
    return (x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)

loops, seen = [], set()
for start in links:
    if start in seen: continue
    loop, prev, cur = [start], None, start; seen.add(start)
    while True:
        nxt = [n for n in links[cur] if n != prev and n not in seen]
        if not nxt: break
        prev, cur = cur, nxt[0]; seen.add(cur); loop.append(cur)
    if len(loop) > 2: loops.append([point(k) for k in loop])

def rdp(p, eps):
    if len(p) < 3: return p
    (xa, ya), (xb, yb) = p[0], p[-1]; dx, dy = xb - xa, yb - ya; L = math.hypot(dx, dy)
    def dist(q): return math.hypot(q[0] - xa, q[1] - ya) if L < 1e-9 else abs(dy * q[0] - dx * q[1] + xb * ya - yb * xa) / L
    i = max(range(1, len(p) - 1), key=lambda k: dist(p[k]))
    return rdp(p[:i + 1], eps)[:-1] + rdp(p[i:], eps) if dist(p[i]) > eps else [p[0], p[-1]]

def chaikin(p):
    q = []
    for i in range(len(p)):
        a, b = p[i], p[(i + 1) % len(p)]
        q += [(a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75)]
    return q

def area(l): return 0.5 * abs(sum(l[i][0] * l[i - 1][1] - l[i - 1][0] * l[i][1] for i in range(len(l))))
loops = [l for l in loops if area(l) >= (1.2 * UP) ** 2]
xs = [x for l in loops for x, _ in l]; ys = [y for l in loops for _, y in l]
side = max(max(xs) - min(xs), max(ys) - min(ys)); cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
def fit(q): return ((q[0] - cx) * 100 / side + 50, (q[1] - cy) * 100 / side + 50)
d = "".join("M" + " ".join(f"{x:.1f} {y:.1f}" for x, y in map(fit, chaikin(rdp(l + [l[0]], 0.12 * UP)[:-1]))) + "Z" for l in loops)

STEMS = "M46.8 28C48.6 31.5 50.2 35.5 51 41.3S53.1 49 53.1 52.6L53.3 57.5M41.6 28.9C44 29.3 46.2 30.2 47.8 31.4M56.2 34.2C54.2 35 52 36.2 50.6 37.8"
body = (f'<path fill="currentColor" fill-rule="evenodd" d="{d}"/>'
        f'<path fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" d="{STEMS}"/>'
        '<circle cx="50" cy="50" r="48.75" fill="none" stroke="currentColor" stroke-width="2.5"/>')
svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n'
       '<!-- Yale Food Systems Symposium logo, no background. Made by art-source/logo/trace-logo.py. -->\n'
       f'<symbol id="mark" viewBox="0 0 100 100">{body}</symbol>\n'
       '<use href="#mark" color="#243a67"/>\n</svg>\n')
open(OUT, "w").write(svg)
print(OUT, len(svg), "bytes,", len(loops), "shapes")
