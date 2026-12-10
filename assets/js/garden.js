/* =====================================================================
   The Three Sisters, growing: the painted homepage's hero.
   One corn stalk, a bean vine climbing it, and squash spreading at its
   feet. Each frame is drawn in greys at one pixel per dot, then screened
   into dots, like the halftone squash further down the page.
   It grows once (about 5 seconds) and the ↻ button grows it again.
   With reduced motion it is drawn grown, with no button.

   Shapes are in "design units": the ground is y = 0, up is negative,
   the corn is 560 tall. Timings are in seconds.
   ===================================================================== */
(function () {
  "use strict";
  const fig = document.querySelector(".hero-art");
  const canvas = fig && fig.querySelector("canvas.garden");
  if (!canvas) return;
  const replay = document.querySelector(".hero .replay");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const END = 4.8;

  const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const out3 = (x) => 1 - Math.pow(1 - x, 3);
  const grow = (t, a, b) => out3(seg(t, a, b));
  const lerp = (a, b, x) => a + (b - a) * x;

  // Tones: darker makes bigger dots. GAP is the space cut around each shape so they stay apart.
  const FULL = "#000", MID = "#3c3c3c", BACK = "#808080";
  const GAP = 13;

  /* ---------- drawing helpers ---------- */
  function fillCut(o, path, tone, gap) {
    o.save();
    o.globalCompositeOperation = "destination-out";
    o.lineWidth = gap == null ? GAP : gap; o.lineJoin = "round";
    o.stroke(path); o.fill(path);
    o.restore();
    o.fillStyle = tone; o.fill(path);
  }
  function path(pts) {
    const p = new Path2D();
    pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
    return p;
  }
  function line(o, pts, w, tone) {
    if (pts.length < 2) return;
    o.lineWidth = w; o.strokeStyle = tone; o.lineCap = "round"; o.lineJoin = "round";
    o.stroke(path(pts));
  }
  // a line cut out of whatever is under it (veins, ribs, rows of kernels)
  function cut(o, pts, w, strength) {
    if (pts.length < 2) return;
    o.save();
    o.globalCompositeOperation = "destination-out";
    o.lineWidth = w; o.lineCap = "round"; o.lineJoin = "round";
    o.strokeStyle = `rgba(0,0,0,${strength == null ? 0.8 : strength})`;
    o.stroke(path(pts));
    o.restore();
  }
  // a strip along a centre line, wf(u) wide at fraction u of the way along
  function strip(pts, wf) {
    const n = pts.length, L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const w = wf(i / (n - 1)) / 2;
      L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
      R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
    }
    const p = path(L.concat(R.reverse()));
    p.closePath();
    return p;
  }
  function quadPts(p0, p1, p2, upto, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * upto, v = 1 - u;
      pts.push([v * v * p0[0] + 2 * v * u * p1[0] + u * u * p2[0], v * v * p0[1] + 2 * v * u * p1[1] + u * u * p2[1]]);
    }
    return pts;
  }
  // a pointed oval leaf from (x, y), pointing at angle a
  function leaf(x, y, a, len, wid) {
    const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    const p = new Path2D(), t = P(len, 0), l = P(len * 0.42, -wid), r = P(len * 0.42, wid);
    p.moveTo(x, y);
    p.quadraticCurveTo(l[0], l[1], t[0], t[1]);
    p.quadraticCurveTo(r[0], r[1], x, y);
    return p;
  }

  /* ---------- corn ---------- */
  const STALK = 560;
  const stalkX = (h) => 6 * Math.sin((h / STALK) * 2.4);
  const cornAt = (t) => grow(t, 0.1, 2.9);
  const reach = (f) => 0.1 + 2.8 * (1 - Math.cbrt(1 - f));   // when the stalk reaches fraction f
  const CORN_LEAVES = [0.22, 0.34, 0.46, 0.58, 0.7, 0.8].map((f, i) => ({ f, s: i % 2 ? 1 : -1 }));
  const EAR = 0.4;

  function cornLeaf(o, lf, g) {
    const y = -lf.f * STALK, x = stalkX(-y), s = lf.s;
    const L = 290 * (1 - 0.45 * lf.f), W = 34 * (1 - 0.3 * lf.f);
    const p0 = [x, y], p1 = [x + s * L * 0.4, y - L * 0.6], p2 = [x + s * L * 0.95, y + L * 0.02];
    const pts = quadPts(p0, p1, p2, g, 24);
    const shape = (u) => Math.pow(u, 0.45) * Math.pow(1 - u, 0.85) / 0.43;   // widest a third of the way out
    fillCut(o, strip(pts, (u) => W * shape(Math.max(0.03, u * g)) * Math.min(1, (1 - u) * 5 + (g > 0.98 ? 1 : 0))), FULL);
    cut(o, pts.slice(2, -3), 4.5);
  }

  function corn(o, t) {
    const g = cornAt(t);
    if (g <= 0) return;
    const H = STALK * g, pts = [];
    for (let i = 0; i <= 30; i++) { const h = (H * i) / 30; pts.push([stalkX(h), -h]); }
    fillCut(o, strip(pts, (u) => lerp(18, 8, u * g)), FULL, 8);
    for (const lf of CORN_LEAVES) {
      const lg = grow(t, reach(lf.f) + 0.05, reach(lf.f) + 0.95);
      if (lg > 0) cornLeaf(o, lf, lg);
    }
    // the tassel: a loose spray of spikes that arch over and droop
    const tg = grow(t, 2.7, 3.5);
    if (tg > 0) {
      const tx = stalkX(STALK), ty = -STALK;
      line(o, quadPts([tx, ty + 6], [tx, ty - 40 * tg], [tx + 6 * tg, ty - 74 * tg], 1, 8), 6, FULL);
      for (const [s, at, up, out, drop] of [[-1, 50, 22, 62, 58], [1, 40, 26, 70, 66], [-1, 24, 18, 72, 74], [1, 12, 14, 58, 64]]) {
        const bx = tx, by = ty - at * tg;
        line(o, quadPts([bx, by], [bx + s * out * 0.45 * tg, by - up * tg], [bx + s * out * tg, by + (drop - up) * tg], 1, 12), 5, FULL);
      }
    }
    // the ear, wrapped in its husk, with silk at the tip
    const eg = grow(t, 2.8, 3.6);
    if (eg > 0) {
      const ex = stalkX(EAR * STALK) + 8, ey = -EAR * STALK, a = -0.95, c = Math.cos(a), s = Math.sin(a);
      const len = 108 * eg, wid = 23 * eg;
      const P = (u, v) => [ex + c * u - s * v, ey + s * u + c * v];
      const ear = new Path2D(), tip = P(len, 0);
      ear.moveTo(...P(0, -wid * 0.55));
      ear.bezierCurveTo(...P(len * 0.3, -wid * 1.15), ...P(len * 0.85, -wid * 0.95), ...tip);
      ear.bezierCurveTo(...P(len * 0.85, wid * 0.95), ...P(len * 0.3, wid * 1.15), ...P(0, wid * 0.55));
      ear.closePath();
      fillCut(o, ear, FULL);
      for (const v of [-0.42, 0.06, 0.52]) cut(o, [P(len * 0.42, wid * v), P(len * 0.66, wid * v), P(len * 0.88, wid * v * 0.45)], 4.5);
      fillCut(o, leaf(...P(-4, wid * 0.4), a + 0.12, len * 0.68, wid * 0.62), MID, 9);
      const sg = seg(t, 3.2, 3.7);
      if (sg > 0) for (const d of [-1, 0, 1]) {
        line(o, quadPts(tip, [tip[0] + 20 * sg, tip[1] - 10 + d * 8], [tip[0] + (30 + d * 4) * sg, tip[1] + (6 + d * 12) * sg], 1, 6), 4, FULL);
      }
    }
  }

  /* ---------- beans ---------- */
  const VINE = 470;
  const vineAt = (t) => grow(t, 0.6, 3.6);
  const vineX = (h) => stalkX(h) + 17 * Math.sin(h / 36 + 0.6);
  const vineFront = (h) => Math.cos(h / 36 + 0.6) > 0;
  const vineReach = (f) => 0.6 + 3.0 * (1 - Math.cbrt(1 - f));
  const BEAN_LEAVES = [0.28, 0.5, 0.7, 0.88].map((f, i) => ({ f, s: i % 2 ? -1 : 1 }));
  const PODS = [{ f: 0.42, s: -1 }, { f: 0.62, s: 1 }];

  function trefoil(o, x, y, s, size, g) {
    const r = size * g;
    const bx = x + s * r * 0.34, by = y - r * 0.12;
    line(o, [[x, y], [bx, by]], 5, FULL);
    const base = s > 0 ? -0.3 : Math.PI + 0.3;
    for (const [da, k] of [[-1.05 * s, 0.72], [1.05 * s, 0.72], [0, 1]]) {
      const a = base + da;
      fillCut(o, leaf(bx, by, a, r * k, r * k * 0.46), FULL, 10);
      cut(o, [[bx + Math.cos(a) * r * k * 0.22, by + Math.sin(a) * r * k * 0.22], [bx + Math.cos(a) * r * k * 0.78, by + Math.sin(a) * r * k * 0.78]], 4);
    }
  }

  // "behind": the vine where it passes behind the stalk; "front": where it crosses in front, its leaves and pods
  function beans(o, t, layer) {
    const g = vineAt(t);
    if (g <= 0) return;
    const H = VINE * g;
    const runs = [];
    let run = [];
    for (let h = 0; h <= H; h += 3) {
      const keep = (layer === "behind") !== vineFront(h);
      if (keep) run.push([vineX(h), -h]); else if (run.length) { runs.push(run); run = []; }
    }
    if (run.length) runs.push(run);
    for (const r of runs) if (r.length > 1) fillCut(o, strip(r, () => 6), FULL, layer === "front" ? 9 : 0.01);
    if (layer === "behind") return;
    for (const lf of BEAN_LEAVES) {
      const lg = grow(t, vineReach(lf.f), vineReach(lf.f) + 0.7);
      const h = lf.f * VINE;
      if (lg > 0) trefoil(o, vineX(h), -h, lf.s, 78 * (1 - 0.3 * lf.f), lg);
    }
    for (const p of PODS) {
      const pg = grow(t, 3.5 + p.f * 0.5, 4.2 + p.f * 0.5);
      if (pg <= 0) continue;
      const h = p.f * VINE, x = vineX(h) + p.s * 8, y = -h;
      const pod = quadPts([x, y], [x + p.s * 24, y + 40 * pg], [x + p.s * 12, y + 92 * pg], 1, 14);
      fillCut(o, strip(pod, (u) => 15 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + u)), 0.5)), FULL, 10);
    }
  }

  /* ---------- squash ---------- */
  const RUN = 420;
  const runAt = (t) => grow(t, 0.4, 3.0);
  const runReach = (f) => 0.4 + 2.6 * (1 - Math.cbrt(1 - f));
  // where each leaf stands along the runners, how high, how big, and whether it's in the back row
  const SQUASH_LEAVES = [
    { x: -330, h: 30, r: 62, back: true }, { x: 335, h: 28, r: 60, back: true },
    { x: -200, h: 70, r: 80, back: true }, { x: 215, h: 66, r: 78, back: true },
    { x: -255, h: 6, r: 64, back: false },
    { x: -96, h: 40, r: 84, back: false }, { x: 92, h: 44, r: 80, back: false }
  ];

  function squashLeaf(o, lf, g) {
    const R = lf.r * g, s = Math.sign(lf.x);
    const cx = lf.x, cy = -lf.h * g - R * 0.6, tone = lf.back ? BACK : MID, tilt = s * 0.2;
    // five shallow, pointed lobes, with a notch where the stem joins
    const p = new Path2D(), N = 100;
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * Math.PI * 2;
      const lobes = 0.86 + 0.14 * Math.pow(Math.abs(Math.cos(2.5 * th)), 3);
      const notch = 1 - 0.4 * Math.pow(Math.max(0, -Math.cos(th)), 16);
      const rr = R * lobes * notch;
      const x = cx + Math.sin(th + tilt) * rr * 1.1, y = cy - Math.cos(th + tilt) * rr * 0.9;
      i ? p.lineTo(x, y) : p.moveTo(x, y);
    }
    p.closePath();
    const sx = cx - Math.sin(tilt) * R * 0.55, sy = cy + Math.cos(tilt) * R * 0.5;
    line(o, quadPts([lf.x * 0.94, 0], [sx + s * 4, (sy + 0) / 2], [sx, sy], 1, 8), 7, tone);
    fillCut(o, p, tone);
    for (let k = -2; k <= 2; k++) {
      const th = (k * 2 * Math.PI) / 5 + tilt;
      cut(o, [[sx, sy - R * 0.06], [cx + Math.sin(th) * R * 0.74 * 1.1, cy - Math.cos(th) * R * 0.74 * 0.9]], 4.5);
    }
  }

  function squash(o, t, layer) {
    const g = runAt(t);
    if (g <= 0) return;
    if (layer === "back") for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 30; i++) { const x = s * RUN * g * (i / 30); pts.push([x, -4 - 3 * Math.sin(x / 40)]); }
      line(o, pts, 6, MID);
    }
    for (const lf of SQUASH_LEAVES) {
      if ((layer === "back") !== lf.back) continue;
      const f = Math.abs(lf.x) / RUN;
      const lg = grow(t, runReach(f) + 0.05, runReach(f) + 0.85);
      if (lg > 0) squashLeaf(o, lf, lg);
    }
  }

  function pumpkin(o, t) {
    const g = grow(t, 3.1, 4.2);
    if (g <= 0) return;
    const x = 168, rx = 84 * g, ry = 56 * g, y = -ry;
    const body = new Path2D();
    body.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    fillCut(o, body, FULL, 16);
    for (const k of [-0.56, 0, 0.56]) {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const v = -0.8 + (1.6 * i) / 12;
        pts.push([x + rx * k + rx * 0.16 * Math.sign(k) * (1 - v * v), y + ry * v]);
      }
      cut(o, pts, 5);
    }
    fillCut(o, strip(quadPts([x - 3, y - ry * 0.8], [x + 1, y - ry - 18 * g], [x + 18 * g, y - ry - 26 * g], 1, 8), (u) => lerp(13, 8, u) * g), FULL, 10);
  }

  function flower(o, t) {
    const g = grow(t, 2.5, 3.3);
    if (g <= 0) return;
    const x = -150, y = -36, r = 40 * g;
    const p = new Path2D();
    for (let i = 0; i <= 60; i++) {
      const th = (i / 60) * Math.PI * 2, rr = r * (0.62 + 0.38 * Math.pow(Math.abs(Math.cos(2.5 * th)), 1.5));
      const px = x + Math.sin(th) * rr, py = y - Math.cos(th) * rr;
      i ? p.lineTo(px, py) : p.moveTo(px, py);
    }
    p.closePath();
    fillCut(o, p, FULL, 14);
    o.save(); o.globalCompositeOperation = "destination-out";
    o.beginPath(); o.arc(x, y, r * 0.2, 0, Math.PI * 2); o.fill();
    o.restore();
  }

  function ground(o) {
    o.save();
    o.scale(1, 0.05);
    const gr = o.createRadialGradient(0, 0, 0, 0, 0, 520);
    gr.addColorStop(0, "rgba(80,80,80,.9)"); gr.addColorStop(1, "rgba(80,80,80,0)");
    o.fillStyle = gr; o.beginPath(); o.arc(0, 0, 520, 0, Math.PI * 2); o.fill();
    o.restore();
  }

  function scene(o, t) {
    ground(o);
    squash(o, t, "back");
    beans(o, t, "behind");
    corn(o, t);
    beans(o, t, "front");
    squash(o, t, "front");
    flower(o, t);
    pumpkin(o, t);
  }

  /* ---------- screening into dots ---------- */
  let W = 0, H = 0, ctx, o, cell, cols, rows, k, ox, oy;
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return false;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx = canvas.getContext("2d");
    cell = W < 700 ? 5 : W < 1100 ? 6 : 7;
    cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
    const off = document.createElement("canvas");
    off.width = cols; off.height = rows;
    o = off.getContext("2d", { willReadFrequently: true });
    // the plants are about 660 tall and 900 wide; on a narrow screen the squash spills off the sides
    k = Math.min((H * 0.88) / 660, W / (W < 700 ? 520 : 940));
    ox = W / 2; oy = H - 4 * k;
    return true;
  }
  function draw(t) {
    if (!o && !size()) return;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, cols, rows);
    o.setTransform(k / cell, 0, 0, k / cell, ox / cell, oy / cell);
    scene(o, t);
    const d = o.getImageData(0, 0, cols, rows).data;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = getComputedStyle(canvas).color;
    ctx.beginPath();
    const R = (cell / 2) * 1.02;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const p = (j * cols + i) * 4, a = d[p + 3] / 255;
        if (a < 0.06) continue;
        const lum = (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) / 255;
        const r = R * Math.sqrt(a) * (0.14 + 0.86 * Math.pow(1 - lum, 0.75));
        if (r < 0.45) continue;
        const x = (i + 0.5) * cell, y = (j + 0.5) * cell;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }

  /* ---------- playing ---------- */
  let t0 = 0, now = END, raf = 0;
  function frame(ms) {
    if (!t0) t0 = ms;
    now = Math.min(END, (ms - t0) / 1000);
    draw(now);
    if (now < END) raf = requestAnimationFrame(frame);
    else { fig.classList.add("is-grown"); if (replay) replay.classList.add("is-ready"); }
  }
  function play() {
    cancelAnimationFrame(raf);
    fig.classList.remove("is-grown");
    t0 = 0; now = 0;
    raf = requestAnimationFrame(frame);
  }
  // for checking single moments from the console: gardenAt(2.5)
  window.gardenAt = (t) => { cancelAnimationFrame(raf); now = t; if (size()) draw(t); };

  if (!size()) return;
  if (calm.matches) {
    draw(END);
    fig.classList.add("is-grown");
    if (replay) replay.hidden = true;
  } else {
    draw(0);
    play();
    if (replay) replay.addEventListener("click", play);
  }
  let lastW = window.innerWidth, timer;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (Math.abs(window.innerWidth - lastW) < 2 && canvas.clientHeight === H) return;
      lastW = window.innerWidth;
      if (size()) draw(now);
    }, 120);
  });
})();
