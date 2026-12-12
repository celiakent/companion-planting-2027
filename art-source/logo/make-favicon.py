"""Make the browser-tab icons from the traced logo.

    python3 art-source/logo/make-favicon.py      # run from the site's root, after trace-logo.py

Reads assets/img/yfss-logo.svg and writes:
  assets/img/favicon.svg          the tab icon most browsers use (navy logo on a white disc, clear outside the ring,
                                  so it shows up on light and dark tabs)
  assets/img/favicon-32.png       the same at 32px, for browsers that don't take SVG icons
  assets/img/apple-touch-icon.png 180px on solid white, for iPhone/iPad bookmarks and home screens

The PNGs are drawn here with Pillow (8x oversampled, then shrunk), so nothing else is needed.
"""
import math
import os
import re

from PIL import Image, ImageChops, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.normpath(os.path.join(HERE, "..", "..", "assets", "img"))
NAVY = "#243a67"
RING_W = 4.0  # the header logo's ring is 2.5; a little heavier so it still reads at 16px

src = open(os.path.join(IMG, "yfss-logo.svg")).read()
body_d, stems_d = re.findall(r'<path[^>]* d="([^"]+)"', src)
stems_w = float(re.search(r'stroke-width="([\d.]+)"[^>]* d="M46', src).group(1))
cx, cy, r = (float(v) for v in re.search(r'<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"', src).groups())
r_ring = 50 - RING_W / 2  # keep the ring's outer edge on the edge of the icon

svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n'
    "<!-- Yale Food Systems Symposium logo for the browser tab. Made by art-source/logo/make-favicon.py. -->\n"
    f'<circle cx="{cx:g}" cy="{cy:g}" r="{r_ring:g}" fill="#fff"/>\n'
    f'<path fill="{NAVY}" fill-rule="evenodd" d="{body_d}"/>\n'
    f'<path fill="none" stroke="{NAVY}" stroke-width="{stems_w:g}" stroke-linecap="round" stroke-linejoin="round" d="{stems_d}"/>\n'
    f'<circle cx="{cx:g}" cy="{cy:g}" r="{r_ring:g}" fill="none" stroke="{NAVY}" stroke-width="{RING_W:g}"/>\n'
    "</svg>\n"
)
open(os.path.join(IMG, "favicon.svg"), "w").write(svg)


# ---- the same drawing in Pillow ----

def subpaths(d):
    """The traced body: 'M x y x y ... Z' runs of straight lines."""
    for run in re.findall(r"M([^MZ]+)Z", d):
        n = [float(v) for v in run.split()]
        yield list(zip(n[0::2], n[1::2]))


def stem_lines(d):
    """The drawn stems: M, L, C and S commands, flattened into polylines."""
    lines, pts, cur, last_ctrl = [], [], (0, 0), None
    for cmd, args in re.findall(r"([MLCS])([^MLCS]*)", d):
        n = [float(v) for v in re.findall(r"-?\d*\.?\d+", args)]
        if cmd == "M":
            if pts:
                lines.append(pts)
            cur, last_ctrl = (n[0], n[1]), None
            pts = [cur]
        elif cmd == "L":
            cur, last_ctrl = (n[0], n[1]), None
            pts.append(cur)
        else:
            if cmd == "C":
                c1, c2, end = (n[0], n[1]), (n[2], n[3]), (n[4], n[5])
            else:  # S: first control point mirrors the last one
                c1 = (2 * cur[0] - last_ctrl[0], 2 * cur[1] - last_ctrl[1]) if last_ctrl else cur
                c2, end = (n[0], n[1]), (n[2], n[3])
            for i in range(1, 25):
                t = i / 24
                u = 1 - t
                pts.append(tuple(u**3 * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t**3 * p3
                                 for p0, p1, p2, p3 in zip(cur, c1, c2, end)))
            cur, last_ctrl = end, c2
    if pts:
        lines.append(pts)
    return lines


def render(size, background=None, inset=0.0):
    """The logo at `size` px. With a background colour the square is filled and the logo inset by `inset` (0..0.5)."""
    ss = size * 8
    k = ss * (1 - 2 * inset) / 100
    off = ss * inset
    P = lambda p: (off + p[0] * k, off + p[1] * k)

    body = Image.new("L", (ss, ss), 0)
    for poly in subpaths(body_d):  # even-odd: each ring of points flips what's inside it
        m = Image.new("L", (ss, ss), 0)
        ImageDraw.Draw(m).polygon([P(p) for p in poly], fill=255)
        body = ImageChops.logical_xor(body.convert("1"), m.convert("1")).convert("L")

    ink = body.copy()
    dr = ImageDraw.Draw(ink)
    w = stems_w * k
    for line in stem_lines(stems_d):
        dr.line([P(p) for p in line], fill=255, width=max(1, round(w)), joint="curve")
        for p in (line[0], line[-1]):
            x, y = P(p)
            dr.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=255)
    (x0, y0), (x1, y1) = P((cx - 50, cy - 50)), P((cx + 50, cy + 50))
    dr.ellipse((x0, y0, x1, y1), outline=255, width=round(RING_W * k))

    disc = Image.new("L", (ss, ss), 0)
    ImageDraw.Draw(disc).ellipse((x0, y0, x1, y1), fill=255)

    out = Image.new("RGBA", (ss, ss), background or (255, 255, 255, 0))
    out.paste(Image.new("RGBA", (ss, ss), "#ffffff"), (0, 0), disc)
    out.paste(Image.new("RGBA", (ss, ss), NAVY), (0, 0), ink)
    return out.resize((size, size), Image.LANCZOS)


render(32).save(os.path.join(IMG, "favicon-32.png"), optimize=True)
render(180, background="#ffffff", inset=0.08).convert("RGB").save(os.path.join(IMG, "apple-touch-icon.png"), optimize=True)
print("wrote favicon.svg, favicon-32.png, apple-touch-icon.png in", IMG)
