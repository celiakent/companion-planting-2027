"""Stop-motion homepage scene for the sketch design.

A farmer plants one seed, a chef waters it, and corn, beans and squash all come up out of that one mound,
the way the Three Sisters are planted together.
The figures are paper cut-outs pinned at the joints; every frame is redrawn with a fresh hand
wobble (line boil), and the cream paper behind them is re-cut and nudged each time, so it moves
like a hand-animated cut-out at 10 frames a second.

Run after draw-sketches.py:
    python3 animate-hero.py
writes  ../../assets/js/sketch-hero-frames.js   (the frames, played by assets/js/sketch.js)
        ../../assets/img/sketch/hero-scene.svg   (the last frame, shown with reduced motion or without JavaScript)
"""
import importlib.util, json, math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
sk = load("sketches", os.path.join(HERE, "draw-sketches.py"))
ff = load("furrow", os.path.join(ROOT, "art-source", "furrow", "build-font.py"))
S, C, L, E, Dot = sk.S, sk.C, sk.L, sk.E, sk.Dot

FPS = 10
END = 5.0                  # seconds of film

# Everything below is timed in seconds of film, played at about the speed things really move.
FRAME = 0                  # the film frame being drawn; waves, nods and splashes alternate on it
LAST = round(END * FPS)    # the last frame, which stays on screen: the waves are timed to end on a cheer
INK, CREAM = "#00356b", "#efe6d3"   # only for the still picture; on the page the colours come from sketch.css
# Two tones only. Most shapes are cream paper with an ink outline; "solid" shapes are filled with ink and edged in
# cream, and lines drawn over them are cream too. The bean leaves, the squash plant, the pumpkin, the seed and the
# mound are solid, and the corn stays cream, so the three plants are easy to tell apart.
SOLID = "k"
LW = 1.9                   # pen width, in scene units
AMP = 0.8                  # hand wobble, in scene units
Q = 2                      # coordinates are written at 1/Q unit precision

# ---------------------------------------------------------------- small helpers
def clamp(v, a=0.0, b=1.0): return max(a, min(b, v))
def lerp(a, b, u): return a + (b - a) * u
def ease(u): u = clamp(u); return u * u * (3 - 2 * u)
def grow(u, k=1.7): u = clamp(u); return 1 - (1 - u) ** k
def add(a, b): return (a[0] + b[0], a[1] + b[1])
def rot(p, deg):
    r = math.radians(deg); c, s = math.cos(r), math.sin(r)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)
def keys(t, ks):
    """Ease between (time, value) keys."""
    if t <= ks[0][0]: return ks[0][1]
    for (t0, v0), (t1, v1) in zip(ks, ks[1:]):
        if t <= t1: return lerp(v0, v1, ease((t - t0) / (t1 - t0)))
    return ks[-1][1]

class Part:
    """One cut-out piece: filled shapes (cream with an ink outline, or SOLID ink), lines (ink, or cream over solid
    shapes) and dots, in drawing order."""
    def __init__(s, name): s.name, s.ops = name, []
    def fill(s, pts, tone=None): s.ops.append(("f", (list(pts), tone))); return s
    def line(s, *strokes, tone=None):
        for p in strokes: s.ops.append(("l", (list(p), tone)))
        return s
    def dot(s, x, y, r=1.6): s.ops.append(("d", (x, y, r))); return s
    def put(s, items, deg=0, to=(0, 0), pivot=(0, 0), scale=1, mirror=False, fill=(), tone=None, cream=()):
        """Rotate items (clockwise, degrees) about pivot, move pivot to `to`. Indices in `fill` become filled shapes,
        styled `tone` (SOLID or None, or a list in the same order as `fill`). Line indices in `cream` are drawn cream."""
        def tf(x, y):
            x, y = (x - pivot[0]) * scale, (y - pivot[1]) * scale
            if mirror: x = -x
            return add(rot((x, y), deg), to)
        for k, it in enumerate(items):
            if isinstance(it, Dot):
                x, y = tf(it.x, it.y); s.dot(x, y, it.r * max(scale, .8))
            else:
                pts = [tf(x, y) for x, y in it]
                if k in fill: s.fill(pts, tone[list(fill).index(k)] if isinstance(tone, (list, tuple)) else tone)
                else: s.line(pts, tone=SOLID if k in cream else None)
        return s

# ---------------------------------------------------------------- the farmer (faces right)
F_HIP = 99
F_TORSO = [S((-5, -64), (-17, -62), (-22, -54), (-19, -40), (-17, 0), (17, 0), (19, -40), (22, -54), (15, -62), (3, -64), (-5, -64), n=6),
           L((-13, -44), (12, -44)), L((-13, -44), (-12, -61)), L((11, -44), (10, -61)),
           L((-6, -36), (6, -36), (6, -24), (-6, -24), (-6, -36)), Dot(-12, -44, 1.3), Dot(11, -44, 1.3)]
F_HEAD = [C((-13, -31), (-14, -18), (-7, -7), (4, -6), (12, -14), (13, -29), (0, -33)),        # face
          L((-4, -7), (-4, 1)), L((4, -6), (4, 1)),                                                # neck
          C((-17, -36), (-16, -52), (-2, -60), (12, -53), (14, -36), (-2, -34)),                   # hat crown
          E(-2, -35, 31, 7.5),                                                                     # brim
          S((-16, -41), (-2, -39), (13, -41)),                                                     # band
          Dot(6, -22, 1.8)]
F_HEAD_FILL = (0, 3, 4)
LEG_F = [L((-8, -2), (-9, 44), (-9, 88), (8, 88), (8, 44), (8, -2), (-8, -2)),
         C((-10, 86), (-11, 95), (-6, 99), (12, 99), (14, 93), (9, 86))]
LEG_C = [L((-8, -2), (-8, 40), (-8, 78), (8, 78), (8, 40), (8, -2), (-8, -2)),
         L((-3, 4), (-3.5, 76)), L((3, 4), (3, 76)),
         C((9, 76), (10, 84), (6, 89), (-15, 89), (-17, 83), (-10, 76))]
def arm_items(L_=44):
    return [C((-5, -2), (-6, 22), (-5, L_), (5, L_), (5.5, 22), (5, -2)), E(0, L_ + 5, 5.2, 5.6)]
POUCH = [C((-6, 0), (-9, 10), (-5, 17), (5, 17), (9, 10), (6, 0)), L((-6, 1.5), (6, 1.5)), S((-4, 0), (-6, -5)), S((3, 0), (5, -5))]

def smile_items(cx, cy, big, flip=1):
    if big > 0.5:
        return [C((cx - 5 * flip, cy - 1), (cx, cy + 5), (cx + 5 * flip, cy - 1))], (0,)
    return [S((cx - 5, cy), (cx, cy + 3), (cx + 5, cy))], ()

def farmer(x, bend=0, head=0, armF=0, armB=0, legs=(0, 0), smile=0, seed=None):
    p = Part("farmer")
    lf, lb = legs
    hip = (x, -F_HIP * math.cos(math.radians(max(abs(lf), abs(lb)))))
    p.put(LEG_F, -lb, add(hip, (-8, 0)), fill=(0, 1))                       # back leg
    sB = add(hip, rot((-21, -56), bend))
    p.put(arm_items(), -armB, sB, fill=(0, 1))                                # back arm, holding the seed pouch
    hB = add(sB, rot((0, 52), -armB))
    p.put(POUCH, 0, add(hB, (0, 3)), fill=(0,))
    p.put(LEG_F, -lf, add(hip, (8, 0)), fill=(0, 1))                         # front leg
    p.put(F_TORSO, bend, hip, fill=(0,))
    neck = add(hip, rot((-1, -64), bend))
    hd = bend * 0.55 + head
    p.put(F_HEAD, hd, neck, fill=F_HEAD_FILL)
    sm, fl = smile_items(3, -15, smile)
    p.put(sm, hd, neck, fill=fl)
    sF = add(hip, rot((20, -56), bend))
    p.put(arm_items(), -armF, sF, fill=(0, 1))                                # front arm
    hand = add(sF, rot((0, 52), -armF))
    if seed: p.put(SEEDS[seed], 0, add(hand, (2, 5)), fill=(0,), tone=SOLID)
    return p, hand

# ---------------------------------------------------------------- the chef (faces left)
C_HIP = 89
C_TORSO = [S((-8, -74), (-20, -71), (-26, -62), (-22, -50), (-21, 0), (21, 0), (22, -50), (26, -62), (20, -71), (8, -74), (-8, -74), n=6),
           L((-8, -75), (8, -75), (0, -64), (-8, -75)),
           Dot(-7, -52, 1.4), Dot(-7, -38, 1.4), Dot(-7, -24, 1.4), Dot(7, -52, 1.4), Dot(7, -38, 1.4), Dot(7, -24, 1.4)]
C_HEAD = [C((-16, -29), (-18, -15), (-12, -4), (-1, -1), (10, -5), (16, -17), (16, -28), (0, -31)),
          S((-20, -41), (-29, -55), (-20, -68), (-7, -66), (2, -74), (15, -71), (22, -62), (29, -50), (20, -41), (-20, -41), n=6),
          L((-19, -41), (19, -41), (17, -29), (-17, -29), (-19, -41)),
          L((-7, -39), (-7, -31)), L((6, -39), (6, -31)), Dot(-8, -19, 1.8)]
CAN = [L((70, 44), (70, 82), (34, 82), (34, 44), (70, 44)),                  # body (spout points left)
       L((34, 72), (12, 42), (16, 40), (34, 62)),                            # spout
       E(12, 37, 4.5, 7, rot=-40),                                           # rose
       E(52, 44, 18, 5), S((70, 52), (82, 52), (84, 66), (70, 73)), S((64, 41), (52, 28), (40, 41))]
CAN_PIVOT = (52, 30)
CAN_ROSE = (10, 36)

def chef(x, bend=0, head=0, armF=0, armB=0, legs=(0, 0), smile=0, tilt=0):
    p = Part("chef")
    lf, lb = legs
    hip = (x, -C_HIP * math.cos(math.radians(max(abs(lf), abs(lb)))))
    p.put(LEG_C, lb, add(hip, (10, 0)), fill=(0, 3))                         # back leg (forward = left)
    sB = add(hip, rot((26, -59), -bend))
    p.put(arm_items(), armB, sB, fill=(0, 1))
    p.put(LEG_C, lf, add(hip, (-10, 0)), fill=(0, 3))
    p.put(C_TORSO, -bend, hip, fill=(0, 1))
    neck = add(hip, rot((0, -75), -bend))
    hd = -bend * 0.55 - head
    p.put(C_HEAD, hd, neck, fill=(0, 1, 2))
    sm, fl = smile_items(-7, -11, smile, flip=-1)
    p.put(sm, hd, neck, fill=fl)
    sF = add(hip, rot((-26, -59), -bend))
    hand = add(sF, rot((0, 50), armF))
    # the watering can hangs from the front hand and tips forward to pour
    can = Part("can").put(CAN, -tilt, hand, pivot=CAN_PIVOT, scale=0.62, fill=(1, 0, 2))
    rose = add(hand, rot(((CAN_ROSE[0] - CAN_PIVOT[0]) * 0.62, (CAN_ROSE[1] - CAN_PIVOT[1]) * 0.62), -tilt))
    p.ops += can.ops
    p.put(arm_items(), armF, sF, fill=(0, 1))
    return p, rose

# ---------------------------------------------------------------- seeds and plants
SEEDS = {
    "corn": [C((0, -3.2), (3, -1), (2.2, 3), (-2.2, 3), (-3, -1))],
    "bean": [C((-4, -1), (-1, -2.6), (4, -1.4), (3.2, 2), (-1, 1.4), (-4, 2))],
    "squash": [C((0, -2.6), (4.6, 0), (0, 2.6), (-4.6, 0)), S((-2.6, 0), (2.6, 0))],
}
SPOT = 0           # the one mound: corn in the middle, the bean on its left, the squash on its right
SEED = "squash"    # the shape of the seed the farmer plants

def blade(base, side, length, lift, droop, width=7):
    """A corn leaf: a long blade that arches out from the stalk and droops at the tip."""
    bx, by = base
    tip = (bx + side * length, by - lift + droop)
    up = (bx + side * length * 0.45, by - lift - length * 0.06)
    lo = (bx + side * length * 0.5, by - lift * 0.55 + width * 0.6)
    return [C((bx, by - width / 2), up, tip, lo, (bx, by + width / 2))]

EAR = [S((0, 0), (9, -10), (12, -26), (9, -38)),                                    # outer husk leaf
       C((0, 0), (5, -8), (7, -22), (4, -34), (0, -40), (-4, -34), (-6, -22), (-5, -8)),  # the ear
       S((-2, -6), (-3, -20), (-1, -33)), S((2, -6), (3, -20), (1, -33)),
       L((-5, -14), (5, -14)), L((-5, -23), (6, -23)), L((-3, -31), (4, -31)),
       S((0, -40), (2, -46), (6, -48)), S((-1, -40), (-3, -47))]
POD = [C((0, 0), (3.5, 9), (4.5, 20), (2.5, 31), (-0.5, 32), (0.5, 20), (-1, 9)), L((0, 0), (0, -4))]

def corn(t):
    g = clamp((t - GROW) / 1.9)
    p = Part("corn")
    if g <= 0: return p, 0
    if g < 0.12:
        h = 20 * ease(g / 0.12)
        p.fill(C((-2.2, 0), (-1, -h * 0.7), (1.5, -h), (2.4, -h * 0.5), (2.2, 0)))
        return p, 0
    H = 20 + 280 * grow((g - 0.12) / 0.88, 1.5)
    p.fill(S((-4.2, 0.5), (-3.6, -H * 0.5), (-2, -H), (2, -H), (3.6, -H * 0.5), (4.2, 0.5)) + [(-4.2, 0.5)])
    i, y = 0, 26
    while y < H - 16:
        side = 1 if i % 2 else -1
        age = clamp((H - y) / 80)
        Lf = (66 - 4 * i) * age
        p.fill(blade((side * 3, -y), side, Lf, Lf * 0.38, Lf * 0.16)[0])
        p.line(L((-4, -y + 2), (4, -y + 2)))
        i, y = i + 1, y + 38
    tas = clamp((H - 232) / 60)
    if tas > 0:
        for a in (-48, -22, 4, 28, 52):
            tip = add((0, -H), rot((0, -16 * tas), a))
            p.line(S((0, -H), add((0, -H), rot((0, -9 * tas), a * 0.7)), tip))
    ear = clamp((g - 0.66) / 0.28)
    if ear > 0:
        p.put(EAR, 30, (4, -104), scale=0.5 + 0.5 * ear, fill=(0, 1), tone=(None, SOLID), cream=(2, 3, 4, 5, 6))
    return p, H

def bean_leaf(at, side, k):
    x, y = at
    return C((x, y), (x + side * 5 * k, y - 8 * k), (x + side * 14 * k, y - 9 * k), (x + side * 23 * k, y - 1 * k),
             (x + side * 14 * k, y + 7 * k), (x + side * 5 * k, y + 6 * k))

def beans(t, H):
    g = clamp((t - GROW - 0.1) / 1.8)
    back, front = Part("bean-back"), Part("bean")
    x0 = SPOT - 8
    if g <= 0: return back, front
    if g < 0.14:
        u = ease(g / 0.14)
        front.line(S((x0, 0), (x0 - 1, -9 * u), (x0 + 3, -14 * u), (x0 + 7, -12 * u)))
        if u > 0.6:
            front.fill(bean_leaf((x0 + 3, -14), -1, 0.4), SOLID).fill(bean_leaf((x0 + 4, -14), 1, 0.4), SOLID)
        return back, front
    Hv = min(max(H - 10, 30), 30 + 250 * grow((g - 0.14) / 0.86, 1.4))
    def vx(s): return 11 * math.sin(s * 0.07 + 1.2)
    pts, depth = [], []
    s = 0.0
    while s <= Hv:
        b = ease(s / 56)
        pts.append((lerp(x0, vx(s), b), -s)); depth.append(math.cos(s * 0.07 + 1.2) if b > 0.5 else 1)
        s += 4
    run, cur = [], None
    for q, dpt in zip(pts, depth):
        f = dpt >= 0
        if cur is None or f != cur[0]:
            if cur: cur[1].append(q)
            cur = (f, [q]); run.append(cur)
        else: cur[1].append(q)
    for f, seg in run:
        if len(seg) > 1: (front if f else back).line(seg)
    for k, s in enumerate(range(34, int(Hv) - 6, 30)):
        side = -1 if k % 2 == 0 else 1
        age = clamp((Hv - s) / 40)
        q = pts[min(len(pts) - 1, s // 4)]
        front.line(L(q, (q[0] + side * 4, q[1] - 3)))
        front.fill(bean_leaf((q[0] + side * 4, q[1] - 3), side, 1.1 * age), SOLID)
    pod = clamp((g - 0.74) / 0.22)
    if pod > 0:
        for s, side in ((132, -1), (196, 1)):
            if s < Hv - 10:
                q = pts[s // 4]
                k = 0.4 + 0.6 * pod
                front.put(POD, -18 * side, (q[0] + side * 2, q[1]), scale=k, mirror=side < 0, fill=(0,), tone=SOLID)
    return back, front

def squash_leaf(cx, cy, R):
    pts = []
    for k in range(0, 361, 10):
        a = math.radians(k)
        r = R * (1 + 0.11 * math.cos(5 * a + 0.4)) * (0.78 if abs(((k - 90 + 180) % 360) - 180) < 14 else 1)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a) * 0.82))
    veins = [S((cx, cy + R * 0.6), (cx + dx * R * 0.25, cy + R * 0.1), (cx + dx * R * 0.6, cy - R * 0.45)) for dx in (-1, 0.15, 1)]
    return pts, veins

def squash(t):
    g = clamp((t - GROW) / 1.9)
    p = Part("squash")
    x0 = SPOT + 10
    if g <= 0: return p
    if g < 0.13:
        u = ease(g / 0.13)
        p.line(L((x0, 0), (x0, -9 * u)))
        if u > 0.3:
            p.fill(E(x0 - 6 * u, -11 * u, 6 * u, 3.4 * u, rot=-28), SOLID).fill(E(x0 + 6 * u, -11 * u, 6 * u, 3.4 * u, rot=28), SOLID)
        return p
    u = (g - 0.13) / 0.87
    run = 100 * grow(u, 1.4)
    path = [(x0 + s, -1.5 + 2 * math.sin(s * 0.08)) for s in range(0, int(run) + 1, 4)]
    if len(path) > 1: p.line(path)
    if run > 70:
        e = path[-1]; c = clamp((run - 70) / 25)
        p.line(S(e, (e[0] + 6 * c, e[1] - 5 * c), (e[0] + 3 * c, e[1] - 10 * c), (e[0] - 1 * c, e[1] - 7 * c)))
    LEAVES = [(-16, 30, 20, 0.05), (10, 46, 26, 0.0), (44, 36, 27, 0.25), (76, 26, 20, 0.5)]
    for dx, h, R, start in LEAVES:
        k = ease((u - start) / 0.4)
        if k <= 0: continue
        bx = x0 + dx
        top = (bx + 2, -h * k)
        p.line(S((bx, -1), (bx - 3, -h * k * 0.5), top))
        pts, veins = squash_leaf(top[0], top[1] - R * k * 0.55, R * k)
        p.fill(pts, SOLID).line(*veins, tone=SOLID)
    fl = clamp((u - 0.55) / 0.25)
    if 0 < fl and u < 0.9:
        fx, fy = x0 + 64, -10
        p.fill(C((fx, fy), (fx + 9 * fl, fy - 10 * fl), (fx + 2 * fl, fy - 14 * fl), (fx - 6 * fl, fy - 12 * fl)), SOLID)
    pk = clamp((t - GROW - 1.3) / 0.6)
    if pk > 0:
        k = grow(pk, 2)
        rx, ry, cx = 26 * k, 19 * k, x0 + 62
        cy = -ry
        p.fill(E(cx, cy, rx, ry), SOLID)
        p.line(S((cx, cy - ry), (cx - rx * 0.42, cy), (cx, cy + ry)), S((cx, cy - ry), (cx + rx * 0.42, cy), (cx, cy + ry)),
               S((cx - rx * 0.5, cy - ry * 0.9), (cx - rx * 0.92, cy), (cx - rx * 0.5, cy + ry * 0.9)),
               S((cx + rx * 0.5, cy - ry * 0.9), (cx + rx * 0.92, cy), (cx + rx * 0.5, cy + ry * 0.9)), tone=SOLID)
        p.line(S((cx - 1, cy - ry), (cx - 2, cy - ry - 6 * k), (cx + 2, cy - ry - 10 * k)))
    return p

# ---------------------------------------------------------------- the story
# 0.1  the farmer walks in             0.5  plants the seed (0.9 s)        1.4  steps back
# 1.1  the chef walks in               1.7  waters the mound (1.3 s)       3.0  steps back
# 2.6  corn, beans and squash come up out of the mound, all grown by 4.5
# 4.4  everybody cheers, until the end at 5.0
PLANT_T = 0.5                      # the planting starts
GROW = 2.6                         # the shoots come up
REACH = 62                         # the farmer stands this far left of the hole

def farmer_pose(t):
    f = FRAME
    walk = [(16, -12), (5, -4), (-12, 16), (-4, 5)]
    def stepping(t0, t1, x0, x1, back=False):
        k = int(round((t - t0) * FPS))
        lf, lb = walk[k % 4]
        if back: lf, lb = -lf, -lb
        return dict(x=lerp(x0, x1, (t - t0) / (t1 - t0)), legs=(lf, lb), armF=-lf * 0.8, armB=-lb * 0.8)
    x = SPOT - REACH
    if t < 0.1: return dict(x=-125)
    if t < PLANT_T: return stepping(0.1, PLANT_T, -125, x)
    u = t - PLANT_T
    if u < 0.9:
        bend = keys(u, [(0, 0), (0.3, 34), (0.6, 34), (0.9, 0)])
        armF = keys(u, [(0, 0), (0.3, 24), (0.5, 24), (0.55, 34), (0.6, 24), (0.9, 0)])
        seed = SEED if 0.15 <= u < 0.3 else None
        return dict(x=x, bend=bend, armF=armF, head=8 if u < 0.7 else 0, seed=seed, armB=-6)
    if t < 2.0: return stepping(1.4, 2.0, x, -140, back=True)
    # watching the water, then leaning back as the plants shoot up, then cheering
    if t < 2.7: return dict(x=-140, head=-4 if f % 6 < 3 else 0)
    if t < 4.4: return dict(x=-140, bend=keys(t, [(2.7, 0), (3.1, -9)]), head=keys(t, [(2.7, 0), (3.6, -12)]), smile=1 if t > 3.8 else 0)
    wave = 168 if ((LAST - f) // 2) % 2 else 146
    return dict(x=-140, bend=-6, head=-12, armF=wave, armB=-20, smile=1, legs=(6, -6) if ((LAST - f) // 2) % 2 else (0, 0))

def chef_pose(t):
    f = FRAME
    walk = [(14, -10), (4, -3), (-10, 14), (-3, 4)]
    def stepping(t0, t1, x0, x1, back=False):
        k = int(round((t - t0) * FPS))
        lf, lb = walk[k % 4]
        if back: lf, lb = -lf, -lb
        return dict(x=lerp(x0, x1, (t - t0) / (t1 - t0)), legs=(lf, lb), armB=-lb * 0.7, armF=4)
    if t < 1.1: return dict(x=185, armF=4, head=keys(t, [(0, 0), (0.5, 0), (0.8, 4)]))
    if t < 1.7: return stepping(1.1, 1.7, 185, 142)
    if t < 3.0:
        armF = keys(t, [(1.7, 4), (2.0, 58), (2.7, 58), (3.0, 6)])
        tilt = keys(t, [(1.7, 0), (2.0, 46), (2.7, 46), (3.0, 0)]) + (5 if 2.0 < t < 2.7 and f % 2 else 0)
        return dict(x=142, armF=armF, tilt=tilt, armB=-10, head=6)
    if t < 3.6: return stepping(3.0, 3.6, 142, 190, back=True)
    if t < 4.4: return dict(x=190, bend=keys(t, [(3.6, 0), (4.0, -8)]), head=keys(t, [(3.6, 0), (4.2, -12)]), armF=6, smile=1 if t > 3.9 else 0)
    wave = -166 if ((LAST - f) // 2) % 2 else -146
    return dict(x=190, bend=-5, head=-12, armB=wave, armF=26, smile=1, tilt=-10, legs=(-6, 6) if ((LAST - f) // 2) % 2 else (0, 0))

def ground(t):
    p = Part("ground")
    p.line(S((-196, 0.5), (-120, -0.5), (-40, 0.5), (40, -0.5), (130, 0.5), (246, 0)))
    for x in (-184, -112, 132, 232):
        p.line(L((x - 4, -1), (x - 6, -7)), L((x, -1), (x, -9)), L((x + 4, -1), (x + 7, -6)))
    p.line(L((-150, 7), (-146, 7)), L((-60, 6), (-55, 6)), L((70, 7), (75, 7)), L((180, 6), (186, 6)))
    x, landed = SPOT, PLANT_T + 0.5
    if t < landed:                                                  # the hole
        p.fill(E(x, 1.5, 8, 2.8), SOLID)
    else:                                                           # the seed is covered over with a mound
        p.fill(L((x - 18, 0), (x - 10, -6.5), (x + 10, -6.5), (x + 18, 0), (x - 18, 0)), SOLID)
        u = t - landed
        if u < 0.25:                                                # a few specks of soil fly up
            for a, d in ((-60, 1), (-25, 1.2), (30, 1.1), (65, .9)):
                q = add((x, -7), rot((0, -(6 + 14 * u * 10) * d), a))
                p.dot(q[0], q[1], 1.3)
    return p

def falling_seed(t):
    p = Part("seed")
    u = t - PLANT_T
    if 0.3 <= u < 0.5:
        _, hand = farmer(**farmer_pose(PLANT_T + 0.3))
        y = lerp(hand[1] + 5, -2, ((u - 0.3) / 0.2) ** 1.6)
        p.put(SEEDS[SEED], (u * 300) % 360, (lerp(hand[0] + 2, SPOT, (u - 0.3) / 0.2), y), fill=(0,), tone=SOLID)
    return p

def water(t):
    p = Part("water")
    rnd = random.Random(5)
    targets = [SPOT + rnd.uniform(-13, 13) for _ in range(16)]
    for k in range(16):
        tb = 1.95 + k * 0.045
        a = t - tb
        if a < 0 or a >= 0.4 or t >= 2.8: continue
        _, rose = chef(**chef_pose(tb))
        def pos(u):
            return (lerp(rose[0], targets[k], u), lerp(rose[1], -3, u) - 70 * u * (1 - u))
        u = a / 0.4
        q0, q1 = pos(max(0, u - 0.09)), pos(u)
        p.line(L(q0, q1))
    if 2.3 <= t < 3.0:                                              # splashes on the mound
        x = SPOT
        if FRAME % 2:
            p.line(L((x - 14, -7), (x - 19, -12)), L((x + 14, -7), (x + 19, -12)))
        else:
            p.line(L((x - 9, -9), (x - 11, -15)), L((x + 9, -9), (x + 11, -15)))
    return p

def scene(t):
    fp, _ = farmer(**farmer_pose(t))
    cp, _ = chef(**chef_pose(t))
    cn, H = corn(t)
    bb, bf = beans(t, H)
    return [ground(t), bb, cn, bf, squash(t), fp, cp, falling_seed(t), water(t)]

# ---------------------------------------------------------------- drawing
def enc(pts, closed):
    q = [(round(x * Q), round(y * Q)) for x, y in pts]
    d = [f"M{q[0][0]} {q[0][1]}"]
    px, py = q[0]
    run = []
    for x, y in q[1:]:
        if (x, y) == (px, py): continue
        run.append(f"{x - px} {y - py}".replace(" -", "-")); px, py = x, y
    return d[0] + ("l" + " ".join(run) if run else "") + ("z" if closed else "")

def wob(pts, seed, closed):
    w = sk.rdp(sk.wobble(pts, AMP, seed), 0.3)
    if closed and len(w) > 2: w[-1] = w[0]
    return w

def render_part(p, boil):
    out, lines, run = [], [], [None]
    base = sum(map(ord, p.name)) * 31
    def flush():
        if lines: out.append(f'<path class="l{" " + run[0] if run[0] else ""}" d="{"".join(lines)}"/>'); lines.clear()
    wobbled = []
    for k, (kind, data) in enumerate(p.ops):
        seed = base + k * 101 + boil * 7919
        if kind == "d":
            x, y, r = data
            flush(); out.append(f'<circle class="d" cx="{round(x * Q)}" cy="{round(y * Q)}" r="{round(r * Q * 1.1)}"/>')
            wobbled.append(("d", data))
        elif kind == "f":
            pts, tone = data
            w = wob(pts, seed, True); flush(); out.append(f'<path class="f{" " + tone if tone else ""}" d="{enc(w, True)}"/>')
            wobbled.append(("f", w))
        else:
            pts, tone = data
            if tone != run[0]: flush(); run[0] = tone
            w = wob(pts, seed, False); lines.append(enc(w, False)); wobbled.append(("l", w))
    flush()
    return "".join(out), wobbled

RS = 1.2      # mask pixels per scene unit
BOX = (-270, -380, 320, 70)   # scene area that can hold paper

def paper(wobbled_parts, seed):
    """Die-cut the cream paper around everything in the frame (with the ground strip), rounded, holes filled."""
    x0, y0, x1, y1 = BOX
    W, Hh = int((x1 - x0) * RS), int((y1 - y0) * RS)
    m = Image.new("L", (W, Hh), 0); d = ImageDraw.Draw(m)
    def px(p): return ((p[0] - x0) * RS, (p[1] - y0) * RS)
    rnd = random.Random(seed)
    d.rounded_rectangle([px((-200 + rnd.uniform(-3, 3), -16)), px((250 + rnd.uniform(-3, 3), 16 + rnd.uniform(-2, 2)))], radius=int(14 * RS), fill=255)
    for ops in wobbled_parts:
        for kind, data in ops:
            if kind == "d":
                x, y, r = data; c = px((x, y)); rr = (r + 3) * RS
                d.ellipse((c[0] - rr, c[1] - rr, c[0] + rr, c[1] + rr), fill=255)
            else:
                pts = [px(q) for q in data]
                if kind == "f" and len(pts) > 2: d.polygon(pts, fill=255)
                if len(pts) > 1: d.line(pts, fill=255, width=int(9 * RS), joint="curve")
    m = m.filter(ImageFilter.GaussianBlur(11 * RS)).point(lambda v: 255 if v > 14 else 0)
    ImageDraw.floodfill(m, (0, 0), 128)
    m = m.point(lambda v: 0 if v == 128 else 255).filter(ImageFilter.GaussianBlur(3.5 * RS))
    cs = ff.trace(m, lambda i, j: ((i / RS + x0) * Q, (j / RS + y0) * Q))
    c = max(cs, key=lambda c: abs(sum(c[i][0] * c[i - 1][1] - c[i - 1][0] * c[i][1] for i in range(len(c)))))
    xs, ys = [p[0] for p in c], [p[1] for p in c]
    return enc([(x / Q, y / Q) for x, y in c], True), (min(xs) / Q, min(ys) / Q, max(xs) / Q, max(ys) / Q)

def main():
    frames, table, index = [], [], {}
    def ref(s):
        if s not in index: index[s] = len(table); table.append(s)
        return index[s]
    n = int(round(END * FPS)) + 1
    bounds = [1e9, 1e9, -1e9, -1e9]
    global FRAME
    for f in range(n):
        FRAME, t = f, f / FPS
        boil = f // 2                     # lines are redrawn every second frame, like animating "on twos"
        parts = scene(t)
        rendered = [render_part(p, boil + k) for k, p in enumerate(parts)]
        pd, bb = paper([w for _, w in rendered], seed=boil)
        rnd = random.Random(boil * 13 + 1)
        # the paper is nudged a little each time; the drawing sits on it with its own small nudge
        pj = (rnd.uniform(-2.6, 2.6), rnd.uniform(-2.2, 2.2), rnd.uniform(-0.9, 0.9))
        dj = (pj[0] + rnd.uniform(-1, 1), pj[1] + rnd.uniform(-1, 1), pj[2] + rnd.uniform(-0.3, 0.3))
        for k in range(4): bounds[k] = (min if k < 2 else max)(bounds[k], bb[k] + (-4 if k < 2 else 4))
        g = lambda j: f'<g transform="translate({round(j[0] * Q)} {round(j[1] * Q)}) rotate({j[2]:.1f} 0 -200)">'
        seq = [ref(g(pj)), ref(f'<path class="p" d="{pd}"/>'), ref("</g>"), ref(g(dj))]
        seq += [ref(s) for s, _ in rendered if s]
        seq.append(ref("</g>"))
        frames.append(seq)
        sys.stdout.write(f"\rframe {f + 1}/{n}"); sys.stdout.flush()
    print()
    pad = 14
    vb = [round((bounds[0] - pad) * Q), round((bounds[1] - pad) * Q),
          round((bounds[2] - bounds[0] + 2 * pad) * Q), round((bounds[3] - bounds[1] + 2 * pad) * Q)]
    data = {"fps": FPS, "viewBox": " ".join(map(str, vb)), "parts": table, "frames": frames}
    js = ("/* Frames for the stop-motion scene on the sketch homepage. Made by art-source/sketches/animate-hero.py; don't edit by hand. */\n"
          "window.SKETCH_HERO = " + json.dumps(data, separators=(",", ":")) + ";\n")
    out_js = os.path.join(ROOT, "assets", "js", "sketch-hero-frames.js")
    open(out_js, "w").write(js)
    style = (f"<style>.p{{fill:{CREAM}}}.f{{fill:{CREAM};stroke:{INK}}}.l{{fill:none;stroke:{INK}}}.d{{fill:{INK}}}"
             + f".f.{SOLID}{{fill:{INK};stroke:{CREAM};stroke-width:{1.2 * Q}}}.l.{SOLID}{{stroke:{CREAM};stroke-width:{1.3 * Q}}}"
             + f".f,.l{{stroke-width:{LW * Q};stroke-linecap:round;stroke-linejoin:round}}</style>")
    last = "".join(table[i] for i in frames[-1])
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{data["viewBox"]}">{style}{last}</svg>\n'
    open(os.path.join(ROOT, "assets", "img", "sketch", "hero-scene.svg"), "w").write(svg)
    print("frames:", n, " unique parts:", len(table), " js:", os.path.getsize(out_js), "bytes  viewBox:", data["viewBox"])

if __name__ == "__main__":
    main()
