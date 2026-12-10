/* =====================================================================
   Halftone & dither artwork
   - <canvas data-halftone="cloud" data-seed="3">   pixel-dithered cloud
   - <canvas data-halftone="squash">                halftone squash
   Everything is drawn from code, so it works when the site is opened
   straight from the file system as well as from a web server.
   ===================================================================== */
(function () {
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    .map((row) => row.map((v) => (v + 0.5) / 16));

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const smooth = (e0, e1, x) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  function setup(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return null;
    canvas.width = Math.round(w * DPR);
    canvas.height = Math.round(h * DPR);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  /* ---------- Pixel-dithered cloud ---------- */
  function cloud(canvas) {
    const s = setup(canvas); if (!s) return;
    const { ctx, w, h } = s;
    const rand = rng(+canvas.dataset.seed || 1);
    const cell = +canvas.dataset.cell || 5;

    // A cloud is a row of puffs along a flat base plus a few taller puffs on top.
    const blobs = [];
    const base = 0.68 * h;
    const n = 5 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      blobs.push({ x: (0.12 + 0.76 * t) * w, y: base - rand() * 0.06 * h, r: (0.17 + rand() * 0.07) * h * (1 - Math.abs(t - 0.5) * 0.7) });
    }
    const tops = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < tops; i++) {
      blobs.push({ x: (0.3 + rand() * 0.4) * w, y: base - (0.2 + rand() * 0.12) * h, r: (0.2 + rand() * 0.1) * h });
    }

    const cream = canvas.dataset.light || "#f3eee2";
    const shade = canvas.dataset.shade || "#b9c4d6";
    const gap = Math.max(1, Math.round(cell * 0.22));

    for (let y = 0, j = 0; y < h; y += cell, j++) {
      for (let x = 0, i = 0; x < w; x += cell, i++) {
        const cx = x + cell / 2, cy = y + cell / 2;
        let d = 0;
        for (const b of blobs) {
          const dist = Math.hypot(cx - b.x, (cy - b.y) * 1.15);
          d = Math.max(d, smooth(b.r, b.r * 0.35, dist));
        }
        d *= smooth(base + 0.2 * h, base + 0.02 * h, cy);   // flat underside
        const t = BAYER[j % 4][i % 4];
        if (d <= t) continue;
        const under = smooth(base - 0.12 * h, base + 0.12 * h, cy);   // lower half sits in shadow
        ctx.fillStyle = under * 0.85 > BAYER[(j + 2) % 4][(i + 1) % 4] ? shade : cream;
        ctx.fillRect(x, y, cell - gap, cell - gap);
      }
    }
  }

  /* ---------- Halftone squash (drawn in greys, then screened into dots) ---------- */
  function squash(canvas) {
    const s = setup(canvas); if (!s) return;
    const { ctx, w, h } = s;
    const off = document.createElement("canvas");
    off.width = w; off.height = h;
    const o = off.getContext("2d");
    const k = Math.min(w / 600, h / 500);
    const cx = w / 2, cy = h * 0.56;

    // shadow on the ground
    o.save();
    o.translate(cx + 24 * k, cy + 118 * k);
    o.scale(1, 0.14);
    const sg = o.createRadialGradient(0, 0, 0, 0, 0, 270 * k);
    sg.addColorStop(0, "rgba(30,30,30,.95)");
    sg.addColorStop(1, "rgba(30,30,30,0)");
    o.fillStyle = sg;
    o.beginPath(); o.arc(0, 0, 270 * k, 0, Math.PI * 2); o.fill();
    o.restore();

    // ribbed lobes, back to front: wide and squat, lit from the upper left
    const lobes = [];
    for (const i of [-3, 3, -2, 2, -1, 1, 0]) {
      const a = Math.abs(i);
      lobes.push({
        i,
        x: cx + i * 66 * k * (1 - 0.05 * a),
        y: cy + 6 * a * k,
        rx: (70 - 6 * a) * k,
        ry: (118 - 13 * a) * k
      });
    }
    for (const l of lobes) {
      const g = o.createRadialGradient(l.x - l.rx * 0.35, l.y - l.ry * 0.45, 2 * k, l.x + l.rx * 0.15, l.y + l.ry * 0.1, Math.max(l.rx, l.ry) * 1.05);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.3, "#dcdcdc");
      g.addColorStop(0.72, "#707070");
      g.addColorStop(1, "#1a1a1a");
      o.fillStyle = g;
      o.beginPath(); o.ellipse(l.x, l.y, l.rx, l.ry, 0, 0, Math.PI * 2); o.fill();
    }
    // creases: each lobe's outward edge, where it overlaps the lobe behind it
    o.strokeStyle = "rgba(20,20,20,.85)";
    o.lineCap = "round";
    o.lineWidth = 3.2 * k;
    for (const l of lobes) {
      if (l.i <= 0) { o.beginPath(); o.ellipse(l.x, l.y, l.rx * 0.98, l.ry * 0.97, 0, Math.PI * 0.6, Math.PI * 1.4); o.stroke(); }
      if (l.i >= 0) { o.beginPath(); o.ellipse(l.x, l.y, l.rx * 0.98, l.ry * 0.97, 0, -Math.PI * 0.4, Math.PI * 0.4); o.stroke(); }
    }

    // stem
    o.save();
    o.translate(cx + 4 * k, cy - 108 * k);
    o.scale(k, k);
    const stem = new Path2D("M-14 10 C-16 -20 -8 -52 18 -78 C26 -86 40 -84 42 -74 C30 -62 14 -36 12 -6 C10 8 -12 14 -14 10 Z");
    const stg = o.createLinearGradient(-16, 0, 40, -60);
    stg.addColorStop(0, "#2a2a2a"); stg.addColorStop(0.5, "#6d6d6d"); stg.addColorStop(1, "#1e1e1e");
    o.fillStyle = stg; o.fill(stem);
    o.strokeStyle = "#333"; o.lineWidth = 3.2; o.lineCap = "round";
    o.stroke(new Path2D("M10 -40 C40 -46 58 -30 52 -12 C47 2 30 0 32 -12 C34 -22 46 -20 44 -12"));
    o.restore();

    // screen it
    const cell = +canvas.dataset.cell || 7;
    const data = o.getImageData(0, 0, w, h).data;
    ctx.fillStyle = canvas.dataset.ink || getComputedStyle(canvas).color || "#0b4a96";
    for (let y = cell / 2; y < h; y += cell) {
      for (let x = cell / 2; x < w; x += cell) {
        const p = (Math.floor(y) * w + Math.floor(x)) * 4;
        const alpha = data[p + 3] / 255;
        if (alpha < 0.04) continue;
        const lum = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
        const r = (cell / 2) * 1.06 * Math.sqrt(alpha) * (0.1 + 0.9 * Math.pow(1 - lum, 0.7));
        if (r < 0.35) continue;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }



  const RENDER = { cloud, squash };
  function renderAll() {
    document.querySelectorAll("canvas[data-halftone]").forEach((c) => {
      const fn = RENDER[c.dataset.halftone];
      if (fn) fn(c);
    });
  }

  const start = () => renderAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
  window.addEventListener("load", start);

  let lastW = window.innerWidth, timer;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (Math.abs(window.innerWidth - lastW) < 2) return;
      lastW = window.innerWidth;
      renderAll();
    }, 150);
  });
})();
