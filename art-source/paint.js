/* Three Sisters: a procedurally painted, growing scene (one corn stalk, one bean vine, one squash).
   ThreeSisters.draw(canvas, t, {post}) paints the frame at time t (seconds).
   Everything is drawn in logical units (640 x 760) and scaled to the canvas. */
(function (global) {
  "use strict";
  const LW = 640, LH = 760, GROUND = 792, T_END = 7.8;

  /* ---------- math ---------- */
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const easeOut = (t) => { t = clamp(t); return 1 - (1 - t) * (1 - t) * (1 - t); };
  const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const norm3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const LIGHT = norm3(0.52, -0.6, 0.6);
  const HALF = norm3(LIGHT[0], LIGHT[1], LIGHT[2] + 1);
  const L2 = [0.63, -0.78]; // light direction on the picture plane

  /* ---------- colour ---------- */
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const rgba = (c, al = 1) => `rgba(${Math.round(clamp(c[0], 0, 255))},${Math.round(clamp(c[1], 0, 255))},${Math.round(clamp(c[2], 0, 255))},${al})`;
  const lum = (c) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
  const SKYR = hex("#5d8dc6");
  let CUR_S = 1;
  function pal(o) { const p = {}; for (const k in o) p[k] = typeof o[k] === "string" ? hex(o[k]) : o[k]; return p; }

  const P = {
    corn: pal({ dark: "#0a1005", mid: "#2a3912", light: "#7b8a36", spec: "#f4f0cc", trans: "#8e9c36", rim: "#ece4a0", rib: "#a3a96a", shin: 16, gloss: 0.62 }),
    cornU: pal({ dark: "#121c10", mid: "#34452a", light: "#728257", spec: "#e6ecd8", trans: "#8a9a4c", rim: "#cfd6b4", rib: "#a9b48e", shin: 10, gloss: 0.3 }),
    stalk: pal({ dark: "#121a08", mid: "#3c4c1b", light: "#8c9247", spec: "#e6e0ac" }),
    sheath: pal({ dark: "#111a08", mid: "#38491a", light: "#868f44", spec: "#e6e0ac" }),
    husk: pal({ dark: "#2a3314", mid: "#6c7a38", light: "#b9bb78", spec: "#f6f2d2", rim: "#e8e6b8", rib: "#c9cc98", shin: 14, gloss: 0.4 }),
    kernel: pal({ dark: "#6a3a0a", mid: "#c08420", light: "#f0c75c", spec: "#fff6d6", shin: 34, gloss: 0.85 }),
    bean: pal({ dark: "#0b1406", mid: "#2a3f15", light: "#788b35", spec: "#f3f4c4", trans: "#8ea23c", rim: "#e0e5a0", rib: "#98a666", shin: 18, gloss: 0.62 }),
    beanU: pal({ dark: "#24301a", mid: "#596a38", light: "#a2ae72", spec: "#eef0d6", trans: "#b0bc66", rim: "#dfe2b8", rib: "#c3c99c", shin: 10, gloss: 0.2 }),
    pod: pal({ dark: "#24340e", mid: "#5b7827", light: "#a6bc60", spec: "#f6f8d8", rim: "#e9efb4", rib: "#bccb86", shin: 30, gloss: 0.65 }),
    podP: pal({ dark: "#1a0b1f", mid: "#482455", light: "#8b5c98", spec: "#f4e6f6", rim: "#d8bfe0", rib: "#a27cb0", shin: 30, gloss: 0.75 }),
    squash: pal({ dark: "#101c0d", mid: "#36502a", light: "#7f9446", spec: "#e4eab8", trans: "#8a9c40", vein: "#c4cb96", rim: "#d8dfa6", shin: 14, gloss: 0.3 }),
    pumpkin: pal({ dark: "#260b03", mid: "#8a3c10", light: "#cf7d38", spec: "#ffe2b4", shin: 24, gloss: 0.55 }),
    delicata: pal({ dark: "#4a4428", mid: "#b2a472", light: "#e4d6a8", spec: "#fff8e0", shin: 24, gloss: 0.5 }),
    stem: pal({ dark: "#2a2a12", mid: "#6e6a34", light: "#b4aa6c", spec: "#efe6c0" }),
    vine: pal({ dark: "#16200a", mid: "#4a5f22", light: "#a3b35c", spec: "#eef2c0" }),
  };

  /* Lambert + translucency + Blinn specular, mapped onto a painter's palette */
  function shade(n, p) {
    const d = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
    let c;
    if (d <= 0) c = mix(p.dark, p.mid, 0.12 + 0.18 * (1 + d));
    else if (d < 0.78) c = mix(mix(p.dark, p.mid, 0.3), p.mid, d / 0.78);
    else c = mix(p.mid, p.light, (d - 0.78) / 0.22);
    if (p.trans && d < 0.1) c = mix(c, p.trans, clamp((0.1 - d) * 0.5, 0, 0.4));
    const gloss = p.gloss == null ? 0.4 : p.gloss;
    const ry = 2 * n[2] * n[1];                       // reflected view ray, vertical part
    const env = Math.pow(clamp(-ry * 1.25), 1.6) * gloss * 0.42 * (1 + (1 - n[2]) * 1.4);
    c = mix(c, mix(SKYR, c, 0.3), clamp(env, 0, 0.55));
    if (p.tint) c = mix(c, p.tint, 0.0);
    const h = Math.max(0, n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]);
    const s = Math.pow(h, p.shin || 16) * gloss;
    return mix(c, p.spec || [255, 248, 220], clamp(s));
  }

  /* shadow cast onto whatever is already painted on this (transparent) layer */
  function castShadow(ctx, path, dist, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.filter = `blur(${(dist * 0.55 * CUR_S).toFixed(2)}px)`;
    ctx.translate(-L2[0] * dist, -L2[1] * dist);
    ctx.fillStyle = `rgba(2,8,4,${alpha})`;
    path(); ctx.fill();
    ctx.restore();
  }

  function quad(ctx, ax, ay, bx, by, cx, cy, dx, dy, col) {
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.lineTo(dx, dy); ctx.closePath();
    const s = rgba(col); ctx.fillStyle = s; ctx.strokeStyle = s; ctx.fill(); ctx.stroke();
  }

  /* ---------- a leaf blade along a spine, lit as a twisted, folded ribbon ---------- */
  function blade(ctx, pts, hw, tw, o) {
    const n = pts.length; if (n < 2) return;
    const p = o.P, pu = o.Pu || o.P, f = o.fold == null ? 0.35 : o.fold;
    const Lx = [], Ly = [], Rx = [], Ry = [], cL = [], cR = [], und = [], iL = [], oL = [], iR = [], oR = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i ? i - 1 : 0], b = pts[i < n - 1 ? i + 1 : n - 1];
      let tx = b.x - a.x, ty = b.y - a.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const c = Math.cos(tw[i]), s = Math.sin(tw[i]);
      const bx = -ty * c, by = tx * c, bz = s;
      let nx = ty * s, ny = -tx * s, nz = c, sg = 1;
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; sg = -1; }
      und.push(sg < 0);
      const pp = sg < 0 ? pu : p;
      const sh = (k) => shade(norm3(nx + k * sg * f * bx, ny + k * sg * f * by, nz + k * sg * f * bz), pp);
      let cl = sh(-1), cr = sh(1), il = sh(-0.35), ir = sh(0.35), ol = sh(-1.9), or = sh(1.9);
      if (o.tint) { const u = i / (n - 1); cl = o.tint(u, cl); cr = o.tint(u, cr); il = o.tint(u, il); ir = o.tint(u, ir); ol = o.tint(u, ol); or = o.tint(u, or); }
      cL.push(cl); cR.push(cr); iL.push(il); iR.push(ir); oL.push(ol); oR.push(or);
      Lx.push(pts[i].x + bx * hw[i]); Ly.push(pts[i].y + by * hw[i]);
      Rx.push(pts[i].x - bx * hw[i]); Ry.push(pts[i].y - by * hw[i]);
    }
    const outline = () => {
      ctx.beginPath(); ctx.moveTo(Lx[0], Ly[0]);
      for (let i = 1; i < n; i++) ctx.lineTo(Lx[i], Ly[i]);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(Rx[i], Ry[i]);
      ctx.closePath();
    };
    if (o.shadow) castShadow(ctx, outline, o.shadow, o.shadowA || 0.4);
    ctx.lineWidth = 0.35; ctx.lineJoin = "round"; ctx.lineCap = "round";
    const half = (i, X, Y, I, C, O) => {
      const x0 = pts[i].x, y0 = pts[i].y, x1 = pts[i + 1].x, y1 = pts[i + 1].y;
      const sx = (x0 + x1) / 2, sy = (y0 + y1) / 2, ex = (X[i] + X[i + 1]) / 2, ey = (Y[i] + Y[i + 1]) / 2;
      if (Math.hypot(ex - sx, ey - sy) < 0.6) { quad(ctx, x0, y0, x1, y1, X[i + 1], Y[i + 1], X[i], Y[i], mix(C[i], C[i + 1], 0.5)); return; }
      const g = ctx.createLinearGradient(sx, sy, ex, ey);
      g.addColorStop(0, rgba(mul(mix(I[i], I[i + 1], 0.5), 0.82)));
      g.addColorStop(0.18, rgba(mix(I[i], I[i + 1], 0.5)));
      g.addColorStop(0.6, rgba(mix(C[i], C[i + 1], 0.5)));
      g.addColorStop(1, rgba(mix(O[i], O[i + 1], 0.5)));
      ctx.fillStyle = g; ctx.strokeStyle = g;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(X[i + 1], Y[i + 1]); ctx.lineTo(X[i], Y[i]); ctx.closePath(); ctx.fill(); ctx.stroke();
    };
    for (let i = 0; i < n - 1; i++) { half(i, Lx, Ly, iL, cL, oL); half(i, Rx, Ry, iR, cR, oR); }
    const E = (j, q, side) => {
      const ex = side > 0 ? Lx[j] : Rx[j], ey = side > 0 ? Ly[j] : Ry[j];
      return [pts[j].x + (ex - pts[j].x) * q, pts[j].y + (ey - pts[j].y) * q];
    };
    ctx.save(); outline(); ctx.clip();
    const r = rng(o.seed || 1);
    const ns = o.strokes == null ? Math.round(n * 2.6) : o.strokes;
    for (let k = 0; k < ns; k++) {
      const i0 = Math.floor(r() * (n - 2)), len = 2 + Math.floor(r() * 7), off = r() * 2 - 1;
      const kk = 0.8 + r() * 0.42, al = 0.15 + r() * 0.14, lw = 0.4 + r() * 1.1;
      const side = off > 0 ? 1 : -1, q = Math.abs(off), col = side > 0 ? cL[i0] : cR[i0];
      ctx.strokeStyle = rgba(mul(col, kk), al); ctx.lineWidth = lw;
      ctx.beginPath();
      for (let j = i0; j < Math.min(n, i0 + len); j++) { const e = E(j, q, side); j === i0 ? ctx.moveTo(e[0], e[1]) : ctx.lineTo(e[0], e[1]); }
      ctx.stroke();
    }
    if (o.veins === "parallel") {
      const offs = [0.24, 0.47, 0.69, 0.87];
      ctx.lineWidth = 0.35;
      for (const side of [1, -1]) for (let v = 0; v < offs.length; v++) {
        ctx.strokeStyle = v % 2 ? rgba(p.light, 0.15) : rgba(p.dark, 0.2);
        ctx.beginPath();
        for (let j = 0; j < n; j++) { const e = E(j, offs[v], side); j ? ctx.lineTo(e[0], e[1]) : ctx.moveTo(e[0], e[1]); }
        ctx.stroke();
      }
    } else if (o.veins === "pinnate") {
      ctx.lineWidth = 0.4;
      for (const side of [1, -1]) for (let v = 1; v <= 5; v++) {
        const is = Math.floor(n * (0.04 + v * 0.14)); if (is >= n - 2) continue;
        const ie = Math.min(n - 1, is + Math.ceil(n * 0.22)), im = Math.floor((is + ie) / 2);
        const a = E(is, 0, side), m = E(im, 0.55, side), e = E(ie, 0.93, side);
        ctx.strokeStyle = rgba(p.rib, 0.34);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(m[0], m[1], e[0], e[1]); ctx.stroke();
      }
    }
    if (o.sheen) {
      // soft highlight bands where the blade turns toward the sun
      const lm2 = lum(p.light) * 0.92;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.filter = `blur(${(0.9 * CUR_S).toFixed(2)}px)`;
      for (const side of [1, -1]) {
        const C = side > 0 ? cL : cR;
        let i = 1;
        while (i < n - 1) {
          if (clamp((lum(C[i]) - lm2) * 5, 0, 1) < 0.08) { i++; continue; }
          let j = i, ks = 0;
          while (j < n - 1 && clamp((lum(C[j]) - lm2) * 5, 0, 1) >= 0.08) { ks += clamp((lum(C[j]) - lm2) * 5, 0, 1); j++; }
          if (j - i >= 2) {
            ctx.beginPath();
            for (let k = i; k <= j; k++) { const e = E(k, 0.3, side); k === i ? ctx.moveTo(e[0], e[1]) : ctx.lineTo(e[0], e[1]); }
            for (let k = j; k >= i; k--) { const e = E(k, 0.66, side); ctx.lineTo(e[0], e[1]); }
            ctx.closePath();
            ctx.fillStyle = rgba(p.spec, 0.3 * o.sheen * ks / (j - i)); ctx.fill();
          }
          i = j + 1;
        }
      }
      ctx.restore();
    }
    if (o.rib) {
      // midrib as one tapered ribbon (no beading at the joints)
      ctx.beginPath();
      const rw = (i) => Math.max(0.08, o.rib * 0.5 * (1 - (i / (n - 1)) * 0.88));
      const nrm = (i) => { const a = pts[i ? i - 1 : 0], b = pts[i < n - 1 ? i + 1 : n - 1]; const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return [-(b.y - a.y) / l, (b.x - a.x) / l]; };
      for (let i = 0; i < n; i++) { const q = nrm(i); const x = pts[i].x + q[0] * rw(i), y = pts[i].y + q[1] * rw(i); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      for (let i = n - 1; i >= 0; i--) { const q = nrm(i); ctx.lineTo(pts[i].x - q[0] * rw(i), pts[i].y - q[1] * rw(i)); }
      ctx.closePath();
      ctx.fillStyle = rgba(und[n >> 1] ? pu.rib : p.rib, 0.5); ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = 0.5; ctx.strokeStyle = rgba(p.dark, 0.3); outline(); ctx.stroke();
    const lm = lum(p.mid);
    for (const side of [1, -1]) {
      const X = side > 0 ? Lx : Rx, Y = side > 0 ? Ly : Ry, C = side > 0 ? cL : cR;
      for (let i = 0; i < n - 1; i++) {
        const k = clamp((lum(C[i]) - lm * 1.12) * 3.4, 0, 0.75);
        if (k < 0.04) continue;
        ctx.strokeStyle = rgba(p.rim || p.light, k); ctx.lineWidth = 0.6;
        ctx.beginPath(); ctx.moveTo(X[i], Y[i]); ctx.lineTo(X[i + 1], Y[i + 1]); ctx.stroke();
      }
    }
  }

  /* ---------- a lit cylinder along a path (stalks, stems, vines) ---------- */
  function tube(ctx, pts, hw, p, o) {
    o = o || {};
    const n = pts.length; if (n < 2) return null;
    const E = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i ? i - 1 : 0], b = pts[i < n - 1 ? i + 1 : n - 1];
      let tx = b.x - a.x, ty = b.y - a.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      let px = -ty, py = tx;
      if (px * L2[0] + py * L2[1] < 0) { px = -px; py = -py; }
      E.push([pts[i].x - px * hw[i], pts[i].y - py * hw[i], pts[i].x + px * hw[i], pts[i].y + py * hw[i]]);
    }
    const stops = o.stops || [[0, mix(p.dark, p.mid, 0.6)], [0.16, p.dark], [0.5, p.mid], [0.76, p.light], [0.86, mix(p.light, p.spec, 0.45)], [1, mix(p.mid, p.light, 0.4)]];
    ctx.lineWidth = 0.3;
    for (let i = 0; i < n - 1; i++) {
      const e0 = E[i], e1 = E[i + 1];
      const g = ctx.createLinearGradient((e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2, (e0[2] + e1[2]) / 2, (e0[3] + e1[3]) / 2);
      for (const st of stops) g.addColorStop(st[0], rgba(st[1]));
      ctx.fillStyle = g; ctx.strokeStyle = g;
      ctx.beginPath(); ctx.moveTo(e0[0], e0[1]); ctx.lineTo(e1[0], e1[1]); ctx.lineTo(e1[2], e1[3]); ctx.lineTo(e0[2], e0[3]); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (o.striae) {
      ctx.lineWidth = 0.3;
      for (const q of [0.2, 0.36, 0.55, 0.7, 0.84]) {
        ctx.strokeStyle = q > 0.6 ? rgba(p.light, 0.22) : rgba(p.dark, 0.22);
        ctx.beginPath();
        for (let i = 0; i < n; i++) { const e = E[i], x = lerp(e[0], e[2], q), y = lerp(e[1], e[3], q); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
    }
    return E;
  }

  /* ---------- a lit 3D surface, drawn as sorted facets (fruit) ---------- */
  function solid(ctx, nu, nv, surf, colorAt, X) {
    const pts = [];
    let cx = 0, cy = 0, cz = 0, cnt = 0;
    for (let j = 0; j <= nv; j++) {
      const row = [];
      for (let i = 0; i <= nu; i++) { const q = X(surf(i / nu, j / nv)); row.push(q); cx += q[0]; cy += q[1]; cz += q[2]; cnt++; }
      pts.push(row);
    }
    cx /= cnt; cy /= cnt; cz /= cnt;
    const qs = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i];
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
      let n = norm3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      const mx = (a[0] + c[0]) / 2 - cx, my = (a[1] + c[1]) / 2 - cy, mz = (a[2] + c[2]) / 2 - cz;
      if (n[0] * mx + n[1] * my + n[2] * mz < 0) n = [-n[0], -n[1], -n[2]];
      qs.push({ a, b, c, d, n, z: (a[2] + b[2] + c[2] + d[2]) / 4, u: (i + 0.5) / nu, v: (j + 0.5) / nv });
    }
    qs.sort((p, q) => p.z - q.z);
    ctx.lineWidth = 0.45; ctx.lineJoin = "round";
    for (const q of qs) {
      if (q.n[2] < -0.05) continue;
      quad(ctx, q.a[0], q.a[1], q.b[0], q.b[1], q.c[0], q.c[1], q.d[0], q.d[1], colorAt(q.u, q.v, q.n));
    }
  }

  function softShadow(ctx, x, y, rx, ry, a) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(10,12,6,${a})`); g.addColorStop(1, "rgba(10,12,6,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  /* ================= CORN ================= */
  function Corn(c) {
    this.c = c;
    const r = rng(c.seed);
    this.L = [];
    for (let i = 0; i < c.nodes; i++) {
      const u = i / (c.nodes - 1);
      this.L.push({
        f: 0.07 + 0.83 * Math.pow(u, 1.05),
        side: (i % 2 ? 1 : -1) * (c.flip ? -1 : 1),
        len: c.leafLen * (0.55 + 0.45 * Math.sin(Math.PI * (0.15 + 0.75 * u))) * (0.86 + r() * 0.28),
        w: c.leafW * (0.85 + r() * 0.3) * (1 - 0.3 * u),
        off: 0.38 + r() * 0.62 - u * 0.2,
        droop: (0.9 + r() * 1.3) * (1 - 0.3 * u),
        tw0: (r() * 2 - 1) * 0.85, twA: 0.5 + r() * 1.5, twP: r() * 6.28, ph: r() * 6.28,
        seed: (c.seed * 131 + i * 17) | 0, behind: r() < 0.28,
      });
    }
  }
  Corn.prototype.at = function (t) {
    const c = this.c, pr = (t - c.t0) / (c.t1 - c.t0), p = 1 - Math.pow(1 - clamp(pr), 2);
    return { pr, p, len: Math.max(0.5, c.H * p) };
  };
  Corn.prototype.pt = function (v, s) {
    const c = this.c, k = s.len / c.H;
    return { x: c.x + c.lean * c.H * v * v * k + c.wob * Math.sin(v * 2.4 + c.seed) * k, y: GROUND - v * s.len };
  };
  Corn.prototype.hw = function (v, s) { const c = this.c; return lerp(c.hw0, c.hw1, Math.pow(v, 0.8)) * (0.4 + 0.6 * s.p); };
  Corn.prototype.leafG = function (lf, s) { return clamp((s.pr - lf.f * 0.9) / 0.3); };

  Corn.prototype.leaf = function (ctx, lf, s, detail) {
    const g = this.leafG(lf, s); if (g <= 0.003) return;
    const idx = this.L.indexOf(lf), nf = idx < this.L.length - 1 ? this.L[idx + 1].f : 1;
    const v0 = clamp(lf.f + Math.max(22 / s.len, (nf - lf.f) * 0.82) * (0.4 + 0.6 * g), 0, 1);
    const b = this.pt(v0, s), side = lf.side;
    let x = b.x + side * this.hw(v0, s) * 0.7, y = b.y;
    const N = detail ? 34 : 22, L = lf.len * easeOut(g), ds = L / (N - 1);
    let a = -Math.PI / 2 + side * lerp(0.1, lf.off, smooth(g * 1.15));
    const droop = lf.droop * Math.pow(smooth(g), 1.25);
    const wid = lf.w * (0.3 + 0.7 * smooth(g * 1.25 - 0.1));
    const pts = [], hw = [], tw = [];
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      pts.push({ x, y });
      const shape = (u < 0.07 ? 0.5 + 0.5 * u / 0.07 : 1) * Math.pow(Math.max(0, 1 - Math.pow(u, 2.3)), 0.8);
      hw.push(wid * shape * (1 + 0.07 * Math.sin(u * 40 + lf.ph) * (1 - u)));
      tw.push(lf.tw0 + lf.twA * Math.sin(u * 3.4 + lf.twP) * u * smooth(g));
      a += side * droop * (0.15 + 1.9 * Math.pow(u, 1.4)) / (N - 1);
      x += Math.cos(a) * ds; y += Math.sin(a) * ds;
    }
    const idx2 = this.L.indexOf(lf), age = clamp(1 - idx2 / 3.2) * (0.5 + 0.5 * ((lf.seed % 7) / 7));
    const tint = (u, c) => {
      let k = smooth((u - 0.62) / 0.38) * age * 0.85;
      c = mix(c, mul(hex("#8a7a3a"), lum(c) * 2.2 + 0.25), k);
      return mul(c, 1 + ((lf.seed % 5) - 2) * 0.035);
    };
    blade(ctx, pts, hw, tw, { P: P.corn, Pu: P.cornU, fold: 0.42, veins: detail ? "parallel" : null, rib: 1.1 * wid / 10, seed: lf.seed, strokes: detail ? undefined : 24, tint, shadow: detail ? 7 : 0, shadowA: 0.42, sheen: detail ? 1 : 0 });
  };

  Corn.prototype.sheath = function (ctx, lf, s) {
    const g = this.leafG(lf, s); if (g <= 0.003) return;
    const idx = this.L.indexOf(lf), nf = idx < this.L.length - 1 ? this.L[idx + 1].f : 1;
    const v0 = lf.f, v1 = clamp(lf.f + Math.max(22 / s.len, (nf - lf.f) * 0.82) * (0.4 + 0.6 * g), 0, 1);
    const pts = [], hw = [];
    for (let i = 0; i <= 12; i++) { const v = lerp(v0, v1, i / 12), u = i / 12; pts.push(this.pt(v, s)); hw.push(this.hw(v, s) * (1.12 + 0.12 * Math.sin(Math.PI * Math.min(1, u * 1.15))) + 0.25 * (1 - u)); }
    tube(ctx, pts, hw, P.sheath, { striae: true });
    const q = this.pt(v0, s), w = this.hw(v0, s) * 1.2;
    ctx.strokeStyle = "rgba(10,14,4,0.22)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(q.x - w, q.y + 0.8); ctx.lineTo(q.x + w, q.y + 0.8); ctx.stroke();
  };

  /* ---------- ear of corn ---------- */
  function cornEar(ctx, x, y, ang, len, rad, g, gs, open, seed) {
    if (g <= 0.003) return;
    const r = rng(seed);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let qx = -dy, qy = dx; if (qx * L2[0] + qy * L2[1] < 0) { qx = -qx; qy = -qy; }
    const Le = len * easeOut(g), sc = 0.45 + 0.55 * smooth(g);
    const A = (s, o) => [x + dx * s + qx * o, y + dy * s + qy * o];
    const prof = (u) => Math.pow(Math.sin(Math.PI * clamp(0.1 + 0.9 * u, 0, 1)), 0.5) * (1 - 0.3 * u);
    // shank
    const sh = [], shw = [];
    for (let i = 0; i <= 6; i++) { const p = A(i * 1.6, 0); sh.push({ x: p[0], y: p[1] }); shw.push(2.2); }
    tube(ctx, sh, shw, P.sheath);
    const s0 = 8, N = 30;
    const hp = (w) => rad * sc * 1.16 * Math.pow(Math.sin(Math.PI * clamp(0.08 + 0.92 * w, 0, 1)), 0.6) * (1 - 0.32 * w) + 0.6;
    const HL = Le * 1.22;
    if (open) {
      // cob
      ctx.fillStyle = rgba(hex("#5a3a12"));
      ctx.beginPath();
      for (let i = 0; i <= N; i++) { const u = i / N, p = A(s0 + u * Le, rad * sc * prof(u)); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
      for (let i = N; i >= 0; i--) { const u = i / N, p = A(s0 + u * Le, -rad * sc * prof(u)); ctx.lineTo(p[0], p[1]); }
      ctx.closePath(); ctx.fill();
      const K = 11, J = 26;
      for (let k = 0; k < K; k++) {
        const phi = -1.5 + (k + 0.5) * (3.0 / K);
        for (let j = 0; j < J; j++) {
          const jit = 0.86 + r() * 0.24;
          const u = (j + 0.5 + (k % 2) * 0.5) / J; if (u > 0.985) continue;
          const R = rad * sc * prof(u);
          const o = R * Math.sin(phi), s = s0 + u * Le;
          const ka = Le / J * 0.5 * 0.92, kb = Math.max(0.25, R * (3.0 / K) * Math.cos(phi) * 0.5 * 0.92);
          const nrm = norm3(qx * Math.sin(phi), qy * Math.sin(phi), Math.cos(phi));
          const base = mul(shade(nrm, P.kernel), jit);
          const p = A(s, o);
          const gr = ctx.createRadialGradient(p[0] + qx * kb * 0.35 - dx * ka * 0.25, p[1] + qy * kb * 0.35 - dy * ka * 0.25, 0.05, p[0], p[1], Math.max(ka, kb) * 1.15);
          gr.addColorStop(0, rgba(mix(base, P.kernel.spec, 0.55)));
          gr.addColorStop(0.45, rgba(base));
          gr.addColorStop(1, rgba(mul(base, 0.48)));
          ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(p[0], p[1], ka, kb, ang, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    // husk leaves
    const piece = (o1, o2, twv, sd, extra) => {
      const M = 28, pts = [], hw = [], tw = [];
      for (let i = 0; i < M; i++) {
        const w = i / (M - 1), H = hp(w), a1 = o1(w, H), a2 = o2(w, H);
        const p = A(s0 - 4 + w * HL, (a1 + a2) / 2);
        pts.push({ x: p[0], y: p[1] }); hw.push(Math.max(0.05, Math.abs(a2 - a1) / 2)); tw.push(twv + 0.15 * Math.sin(w * 5 + sd));
      }
      blade(ctx, pts, hw, tw, Object.assign({ P: P.husk, fold: 0.25, veins: "parallel", rib: 0, seed: sd }, extra || {}));
      return pts;
    };
    if (open) {
      const slit = (w) => 0.62 * Math.pow(Math.sin(Math.PI * clamp((w - 0.12) / 0.7, 0, 1)), 0.75);
      piece((w, H) => -H, (w, H) => H * (0.06 - slit(w)), -0.55, seed + 1);
      piece((w, H) => H * (0.06 + slit(w) * 0.9), (w, H) => H, 0.6, seed + 2);
      // curled edges of the opened husk
      ctx.lineWidth = 0.8; ctx.strokeStyle = rgba(P.husk.rim, 0.6);
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) { const w = 0.1 + 0.74 * i / 24, H = hp(w), p = A(s0 - 4 + w * HL, H * (0.06 + sgn * slit(w) * (sgn > 0 ? 0.9 : 1))); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
        ctx.stroke();
      }
    } else {
      piece((w, H) => -H, (w, H) => H, 0.15, seed + 1, { fold: 0.6 });
      piece((w, H) => H * 0.05, (w, H) => H * 0.98, 0.5, seed + 2);
    }
    // flag leaves at the tip
    const tip = A(s0 - 4 + HL * 0.94, 0);
    for (const sd of [-1, 1]) {
      const M = 16, pts = [], hw = [], tw = [];
      let px = tip[0], py = tip[1], a = ang + sd * 0.25;
      const fl = Le * 0.34 * (sd > 0 ? 1 : 0.75), ds = fl / (M - 1);
      for (let i = 0; i < M; i++) {
        const u = i / (M - 1);
        pts.push({ x: px, y: py }); hw.push(rad * sc * 0.32 * (1 - u) + 0.2); tw.push(0.4 * sd);
        a += sd * 0.07 + 0.03; px += Math.cos(a) * ds; py += Math.sin(a) * ds;
      }
      blade(ctx, pts, hw, tw, { P: P.husk, fold: 0.2, rib: 0, strokes: 10, seed: seed + 5 + sd });
    }
    silk(ctx, tip[0], tip[1], ang, gs, seed + 9, 26 + len * 0.12);
  }

  function silk(ctx, x, y, ang, gs, seed, len) {
    const r = rng(seed);
    const cols = [hex("#dcab6a"), hex("#b8673a"), hex("#8a3f22"), hex("#ecd09a")];
    const dx = Math.cos(ang), dy = Math.sin(ang);
    for (let i = 0; i < 48; i++) {
      const l0 = len * (0.5 + r() * 0.6), sp = r() * 2 - 1, dr = 0.5 + r(), al = 0.45 + r() * 0.4, lw = 0.3 + r() * 0.35;
      if (gs <= 0) continue;
      const l = l0 * easeOut(gs);
      const ex = x + dx * l * 0.7 - dy * sp * l * 0.45, ey = y + dy * l * 0.7 + dx * sp * l * 0.45 + l * 0.35 * dr;
      const cx = x + dx * l * 0.6 - dy * sp * l * 0.2, cy = y + dy * l * 0.6 + dx * sp * l * 0.2 - l * 0.08;
      ctx.strokeStyle = rgba(cols[i % 4], al); ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
    }
  }

  /* ---------- tassel ---------- */
  function branchPts(x, y, a, len, curv, n) {
    const pts = [], ds = len / (n - 1);
    for (let i = 0; i < n; i++) { pts.push({ x, y }); a += curv / (n - 1) * (0.4 + 1.2 * i / (n - 1)); x += Math.cos(a) * ds; y += Math.sin(a) * ds; }
    return pts;
  }
  function drawBranch(ctx, pts, r, g) {
    const n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const u = i / (n - 1);
      ctx.strokeStyle = rgba(mix(hex("#6f5630"), hex("#b8975c"), 0.25 + 0.55 * u)); ctx.lineWidth = 1.25 * (1 - 0.6 * u);
      ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[i + 1].x, pts[i + 1].y); ctx.stroke();
    }
    for (let i = 1; i < n; i++) {
      const p = pts[i], q = pts[i - 1], a = Math.atan2(p.y - q.y, p.x - q.x);
      for (const sd of [-1, 1]) {
        const aa = a + sd * 0.55, l = 2.4 + r() * 1.3, an = r();
        ctx.strokeStyle = rgba(sd > 0 ? hex("#d2b170") : hex("#86663a"), 0.95); ctx.lineWidth = 0.85;
        const ex = p.x + Math.cos(aa) * l, ey = p.y + Math.sin(aa) * l;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(ex, ey); ctx.stroke();
        if (g > 0.6 && an < 0.5) {
          ctx.fillStyle = rgba(hex("#e8d48c"), clamp((g - 0.6) / 0.3) * 0.9);
          ctx.beginPath(); ctx.ellipse(ex, ey + 1.5, 0.55, 1.05, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
  function tassel(ctx, x, y, ang, g, seed, size) {
    if (g <= 0.003) return;
    const r = rng(seed), e = easeOut(g);
    const main = branchPts(x, y, ang, 54 * size * e, 0.12 * (r() - 0.5), 16);
    const bs = [];
    for (let k = 0; k < 9; k++) {
      const idx = Math.min(main.length - 1, Math.round((0.04 + k * 0.05) * (main.length - 1)));
      const side = k % 2 ? 1 : -1;
      const a = ang + side * (0.35 + r() * 0.55 + k * 0.02);
      const len = (24 + r() * 20) * size * easeOut(clamp(g * 1.3 - 0.15 - k * 0.03));
      const curv = side * (0.6 + r() * 0.8);
      if (len > 0.5) bs.push(branchPts(main[idx].x, main[idx].y, a, len, curv, 12));
    }
    const rr = rng(seed + 3);
    for (const b of bs) drawBranch(ctx, b, rr, g);
    drawBranch(ctx, main, rr, g);
  }

  /* ================= BEANS ================= */
  function BeanVine(c) {
    this.c = c;
    const r = rng(c.seed), H = c.corn.c.H;
    this.nodes = [];
    for (let m = 1; m < 80; m++) {
      const ph = Math.PI / 2 + m * Math.PI;
      const v = (ph - c.ph0) / (2 * Math.PI) * c.pitch / H;
      const rr = [r(), r(), r(), r(), r(), r(), r()];
      if (v > c.top - 0.03) break;
      if (v < 0.12 || m % c.every) continue;
      this.nodes.push({ v, side: Math.sin(ph) > 0 ? 1 : -1, size: c.leafSize * (1 - 0.3 * v) * (0.85 + rr[0] * 0.3), a: 0.75 + rr[1] * 0.5, seed: c.seed * 7 + m, pod: rr[2] < c.podP, flower: rr[3] < 0.55, tw: [rr[4] * 1.2 - 0.6, rr[5] * 1.2 - 0.6, rr[6] * 1.2 - 0.6] });
    }
  }
  BeanVine.prototype.draw = function (ctx, t, layer) {
    const c = this.c, s = c.corn.at(t); if (s.p <= 0) return;
    const vt = c.top * easeInOut(prog(t, c.t0, c.t1)); if (vt <= 0.004) return;
    const H = c.corn.c.H;
    const Q = (v) => { const sp = c.corn.pt(v, s), rad = c.corn.hw(v, s) + 1.5, ph = c.ph0 + v * H / c.pitch * 2 * Math.PI; return { x: sp.x + rad * Math.sin(ph), y: sp.y + 2.4 * Math.cos(ph), z: Math.cos(ph), v }; };
    const steps = Math.max(2, Math.ceil(vt * s.len / 2));
    const runs = []; let run = [], fr = null;
    for (let i = 0; i <= steps; i++) {
      const q = Q(vt * i / steps), f = q.z > 0;
      if (fr === null) fr = f;
      if (f !== fr) { run.push(q); runs.push({ front: fr, pts: run }); run = [q]; fr = f; } else run.push(q);
    }
    if (run.length > 1) runs.push({ front: fr, pts: run });
    for (const R of runs) {
      if (R.front !== (layer === "front")) continue;
      const pts = R.pts, hw = pts.map((q) => 1.45 * (1 - 0.45 * q.v / Math.max(vt, 0.01)) * (R.front ? 1 : 0.85));
      if (R.front) tube(ctx, pts, hw, P.vine);
      else { ctx.strokeStyle = rgba(P.vine.dark, 0.95); ctx.lineWidth = 2.1; ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke(); }
    }
    if (layer !== "front") return;
    // searching tip
    const tq = Q(vt), side = Math.sin(c.ph0 + vt * H / c.pitch * 2 * Math.PI) > 0 ? 1 : -1;
    const tip = branchPts(tq.x, tq.y, -Math.PI / 2 + side * 0.5, 11 * smooth(prog(t, c.t0, c.t0 + 0.6)) * (1 - prog(t, c.t1, c.t1 + 0.8) * 0.6), side * 2.2, 8);
    ctx.strokeStyle = rgba(P.vine.mid); ctx.lineWidth = 0.8;
    ctx.beginPath(); tip.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke();
    // leaves, flowers, pods
    for (const nd of this.nodes) {
      const g = Math.max(clamp((vt - nd.v - 0.01) / 0.1), vt > nd.v ? prog(t, c.t1, c.t1 + 0.9) : 0);
      if (g <= 0.003) continue;
      const q = Q(nd.v);
      const pa = -Math.PI / 2 + nd.side * nd.a * lerp(0.4, 1, smooth(g));
      const pl = nd.size * 0.7 * easeOut(g);
      const ptsP = branchPts(q.x, q.y, pa, pl, nd.side * 0.5, 8);
      tube(ctx, ptsP, ptsP.map(() => 0.65), P.vine);
      const e = ptsP[ptsP.length - 1], ta = pa + nd.side * 0.55;
      const r = rng(nd.seed);
      const sizes = [1, 0.84, 0.84], angs = [ta, ta - 1.15, ta + 1.15];
      const order = nd.side > 0 ? [1, 2, 0] : [2, 1, 0];
      for (const k of order) leaflet(ctx, e.x, e.y, angs[k], nd.size * sizes[k], nd.size * sizes[k] * 0.4, g, nd.tw[k], (r() * 2 - 1) * 0.5, nd.seed * 3 + k);
      if (nd.flower) {
        const gf = prog(t, c.tf + nd.v * 0.8, c.tf + 0.7 + nd.v * 0.8);
        beanFlower(ctx, q.x + nd.side * 4, q.y + 3, 4.6, gf, c.pod === "podP", nd.seed);
        beanFlower(ctx, q.x + nd.side * 9, q.y + 7, 3.8, gf * 0.9, c.pod === "podP", nd.seed + 1);
      }
      if (nd.pod) {
        const gp = prog(t, c.tp + nd.v * 0.9, c.tp + 1.2 + nd.v * 0.9);
        pod(ctx, q.x + nd.side * 2, q.y + 2, Math.PI / 2 - nd.side * 0.42, nd.size * 1.35, 3.1, gp, P[c.pod], nd.seed + 7);
        pod(ctx, q.x + nd.side * 3, q.y + 3, Math.PI / 2 - nd.side * 0.12, nd.size * 1.15, 2.8, gp * 0.95, P[c.pod], nd.seed + 8);
      }
    }
  };

  function leaflet(ctx, x, y, ang, len, wid, g, tw0, curv, seed) {
    if (g <= 0.003) return;
    const N = 16, L = len * easeOut(g), W = wid * (0.3 + 0.7 * smooth(g)), ds = L / (N - 1);
    const pts = [], hw = [], tw = [];
    let a = ang, px = x, py = y;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      pts.push({ x: px, y: py });
      hw.push(W * Math.pow(Math.sin(Math.PI * (0.06 + 0.94 * Math.pow(u, 0.78))), 0.8));
      tw.push(tw0 * (0.6 + 0.4 * u));
      a += curv / N + 0.012 * Math.sign(Math.cos(ang)); px += Math.cos(a) * ds; py += Math.sin(a) * ds;
    }
    blade(ctx, pts, hw, tw, { P: P.bean, Pu: P.beanU, fold: 0.5, veins: "pinnate", rib: 0.55, seed, strokes: 30, sheen: 0.8, shadow: 4, shadowA: 0.3 });
  }

  function pod(ctx, x, y, ang, len, wid, g, pp, seed) {
    if (g <= 0.003) return;
    const N = 20, L = len * easeOut(g), W = wid * (0.35 + 0.65 * smooth(g)), ds = L / (N - 1);
    const pts = [], hw = [], tw = [];
    let a = ang, px = x, py = y;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      pts.push({ x: px, y: py });
      hw.push(W * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + u * 0.98)), 0.32) * (1 + 0.12 * Math.abs(Math.sin(u * Math.PI * 5))));
      tw.push(0.4 + 0.15 * Math.sin(u * 3));
      a += 0.018; px += Math.cos(a) * ds; py += Math.sin(a) * ds;
    }
    blade(ctx, pts, hw, tw, { P: pp, fold: 0.15, rib: 0.3, seed, strokes: 18 });
    const e = pts[N - 1];
    ctx.strokeStyle = rgba(pp.mid, 0.9); ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.quadraticCurveTo(e.x + 1.5, e.y + 3, e.x + 3, e.y + 3.5 * g); ctx.stroke();
  }

  function beanFlower(ctx, x, y, s, g, purple, seed) {
    if (g <= 0.003) return;
    const k = easeOut(g) * s;
    ctx.fillStyle = rgba(hex("#4a6222"));
    ctx.beginPath(); ctx.ellipse(x, y + k * 0.55, k * 0.3, k * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    const gr = ctx.createRadialGradient(x + k * 0.25, y - k * 0.45, k * 0.05, x, y, k * 1.1);
    const c0 = purple ? hex("#f0dcf2") : hex("#f6f0f4"), c1 = purple ? hex("#b783c2") : hex("#cdb4d6"), c2 = purple ? hex("#5e2f6c") : hex("#7f5f8c");
    gr.addColorStop(0, rgba(c0)); gr.addColorStop(0.55, rgba(c1)); gr.addColorStop(1, rgba(c2));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(x, y - k * 0.15, k * 0.72, k * 0.6, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba(c2, 0.85);
    ctx.beginPath(); ctx.ellipse(x + k * 0.2, y + k * 0.25, k * 0.34, k * 0.22, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba([255, 250, 240], 0.55);
    ctx.beginPath(); ctx.ellipse(x + k * 0.2, y - k * 0.38, k * 0.18, k * 0.1, -0.4, 0, Math.PI * 2); ctx.fill();
  }

  /* ================= SQUASH ================= */
  function squashLeaf(ctx, L, g) {
    if (g <= 0.003) return;
    const r = rng(L.seed), sc = easeOut(g), R = L.R * (0.12 + 0.88 * sc);
    // the leaf unfurls out of the crown and travels out on its stem as it grows
    const LX = lerp(L.bx, L.x, 0.3 + 0.7 * sc), LY = lerp(L.by, L.y, 0.3 + 0.7 * sc);
    const cup = lerp(0.8, L.cup == null ? 0.3 : L.cup, smooth(g)), tilt = lerp(0.25, L.tilt, smooth(g));
    const ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(L.rot), sr = Math.sin(L.rot);
    const lobeA = [0, 0.98, -0.98, 1.95, -1.95], lobeH = [1, 0.9, 0.9, 0.72, 0.72];
    const wob = [r(), r(), r(), r(), r()], ph = r() * 10, cph = r() * 6.28;
    const rad = (phi) => {
      let m = 0;
      for (let k = 0; k < 5; k++) { const d = phi - lobeA[k]; m = Math.max(m, lobeH[k] * (0.92 + 0.16 * wob[k]) * Math.exp(-(d * d) / 0.21)); }
      let rr = 0.7 + 0.3 * m;
      const a = Math.abs(phi);
      if (a > 2.5) rr *= 0.3 + 0.7 * smooth((Math.PI - a) / 0.64);
      const saw = (((phi * 30) / Math.PI + ph) % 1 + 1) % 1;
      if (a < 2.75) rr *= 1 + 0.022 * (saw - 0.5);
      return rr;
    };
    const P3 = (phi, rho) => {
      const rr = rad(phi) * rho;
      const x = rr * R * Math.sin(phi), y = -rr * R * Math.cos(phi);
      const z = cup * R * rr * rr + 0.05 * R * rho * Math.sin(phi * 5 + rho * 6 + cph) + 0.012 * R * rho * Math.sin(phi * 11 - rho * 13) - 0.12 * R * rho * rho * Math.max(0, Math.cos(phi));
      const Y = y * ct + z * st, Z = -y * st + z * ct;
      return [LX + x * cr - Y * sr, LY + x * sr + Y * cr, Z];
    };
    // petiole (behind the blade)
    const base = P3(0, 0);
    const pp = branchPts(L.bx, L.by, Math.atan2(base[1] - L.by, base[0] - L.bx), Math.hypot(base[0] - L.bx, base[1] - L.by) * (0.3 + 0.7 * sc), 0.3, 10);
    tube(ctx, pp, pp.map((q, i) => 2.6 - i * 0.08), P.vine, { striae: true });
    const M = 140, K = 12, G = [];
    for (let k = 0; k <= K; k++) { const row = []; for (let i = 0; i <= M; i++) row.push(P3(-Math.PI + (2 * Math.PI * i) / M, k / K)); G.push(row); }
    const qs = [];
    for (let k = 0; k < K; k++) for (let i = 0; i < M; i++) {
      const a = G[k][i], b = G[k][i + 1], c = G[k + 1][i + 1], d = G[k + 1][i];
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
      let n = norm3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
      qs.push({ a, b, c, d, n, z: (a[2] + c[2]) / 2, k, i });
    }
    qs.sort((p, q) => p.z - q.z);
    castShadow(ctx, () => { ctx.beginPath(); G[K].forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); }, 9, 0.38);
    ctx.lineWidth = 0.45; ctx.lineJoin = "round";
    const hr = rng(L.seed + 99);
    const jit = []; for (let i = 0; i < K * M; i++) jit.push(0.97 + hr() * 0.06);
    for (const q of qs) {
      let col = shade(q.n, P.squash);
      col = mul(col, jit[q.k * M + q.i] * (0.8 + 0.2 * (q.k / K)) * (0.94 + 0.06 * Math.sin(q.i * 0.31 + q.k * 0.7)));
      quad(ctx, q.a[0], q.a[1], q.b[0], q.b[1], q.c[0], q.c[1], q.d[0], q.d[1], col);
    }
    // texture, veins and mottling inside the blade
    const rim = G[K];
    ctx.save();
    ctx.beginPath(); rim.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.clip();
    const cc = P3(0, 0);
    const dep = ctx.createRadialGradient(cc[0], cc[1], 0, cc[0], cc[1], R * 0.45);
    dep.addColorStop(0, "rgba(8,14,6,0.45)"); dep.addColorStop(1, "rgba(8,14,6,0)");
    ctx.fillStyle = dep; ctx.fillRect(cc[0] - R, cc[1] - R, R * 2, R * 2);
    const tr = rng(L.seed + 7);
    for (let i = 0; i < 220; i++) {
      const phi = tr() * 6.28 - 3.14, rho = 0.1 + tr() * 0.85, l = 0.05 + tr() * 0.1, dark = tr() < 0.5, al = 0.06 + tr() * 0.08, lw = 0.6 + tr() * 1.4;
      const p0 = P3(phi, rho), p1 = P3(phi + (tr() - 0.5) * 0.1, Math.min(0.98, rho + l));
      ctx.strokeStyle = dark ? `rgba(8,16,6,${al})` : rgba(P.squash.light, al); ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    }
    const vein = (pts, w0, w1, al) => {
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < pts.length - 1; i++) {
          const u = i / (pts.length - 1);
          ctx.lineWidth = lerp(w0, w1, u) * (pass ? 1 : 1.9);
          ctx.strokeStyle = pass ? rgba(P.squash.vein, al * (1 - 0.5 * u)) : `rgba(6,12,4,${0.28 * (1 - u)})`;
          ctx.beginPath(); ctx.moveTo(pts[i][0] + (pass ? 0 : 0.5), pts[i][1] + (pass ? 0 : 0.7)); ctx.lineTo(pts[i + 1][0] + (pass ? 0 : 0.5), pts[i + 1][1] + (pass ? 0 : 0.7)); ctx.stroke();
        }
      }
    };
    for (let k = 0; k < 5; k++) {
      const a = lobeA[k], main = [];
      for (let j = 0; j <= 14; j++) main.push(P3(a + Math.sin(j * 0.5) * 0.02, 0.02 + 0.93 * (j / 14)));
      // silver mottling along the main veins
      for (let j = 2; j <= 8; j++) {
        const p = P3(a + (tr() - 0.5) * 0.22, 0.06 + j * 0.06);
        ctx.fillStyle = `rgba(200,214,170,${0.08 + tr() * 0.08})`;
        ctx.beginPath(); ctx.ellipse(p[0], p[1], R * 0.05, R * 0.03, tr() * 3, 0, Math.PI * 2); ctx.fill();
      }
      vein(main, 1.7, 0.35, 0.62);
      for (const rs of [0.32, 0.55, 0.74]) for (const sd of [-1, 1]) {
        const sub = [];
        for (let j = 0; j <= 6; j++) sub.push(P3(a + sd * (0.06 + 0.42 * (j / 6)) * (1.05 - rs * 0.4), rs + 0.24 * (j / 6)));
        vein(sub, 0.8, 0.25, 0.42);
      }
    }
    ctx.restore();
    // edge definition and light catching the rim
    ctx.lineWidth = 0.6; ctx.strokeStyle = "rgba(6,12,4,0.42)";
    ctx.beginPath(); rim.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke();
    for (let i = 0; i < M; i++) {
      const a = rim[i], b = rim[i + 1], ex = b[0] - a[0], ey = b[1] - a[1];
      const nx = ey, ny = -ex, l = Math.hypot(nx, ny) || 1;
      const k = clamp(((nx / l) * L2[0] + (ny / l) * L2[1]) * 0.6, 0, 0.55);
      if (k < 0.05) continue;
      ctx.strokeStyle = rgba(P.squash.rim, k); ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
  }

  function pumpkin(ctx, cx, cy, rx, ry, g, seed) {
    if (g <= 0.003) return;
    const s = easeOut(g), RX = rx * (0.22 + 0.78 * s), RY = ry * (0.22 + 0.78 * s);
    const tilt = 0.42, ct = Math.cos(tilt), st = Math.sin(tilt), nl = 10;
    softShadow(ctx, cx + RX * 0.12, cy + RY * 0.82, RX * 1.25, RY * 0.36, 0.6 * s);
    const surf = (u, v) => {
      const phi = u * Math.PI * 2, th = v * Math.PI;
      const lobe = 1 - 0.085 * Math.pow(1 - Math.abs(Math.sin(phi * nl / 2)), 2.2);
      const sx = Math.sin(th) * lobe;
      let y = -Math.cos(th) * 0.9;
      y += 0.24 * Math.exp(-Math.pow(th / 0.42, 2));
      y -= 0.08 * Math.exp(-Math.pow((Math.PI - th) / 0.4, 2));
      return [sx * Math.sin(phi), y, sx * Math.cos(phi)];
    };
    const X = (p) => { const x = p[0] * RX, y = p[1] * RY, z = p[2] * RX; return [cx + x, cy + y * ct + z * st, -y * st + z * ct]; };
    const green = hex("#5c5a24"), mot = hex("#6a5a22");
    solid(ctx, 140, 56, surf, (u, v, n) => {
      const phi = u * Math.PI * 2;
      let c = shade(n, P.pumpkin);
      const groove = Math.pow(1 - Math.abs(Math.sin(phi * nl / 2)), 4);
      c = mix(c, mul(c, 0.6), groove * 0.75);
      const m = 0.5 + 0.25 * Math.sin(phi * 3 + v * 4 + seed) + 0.25 * Math.sin(phi * 5 - v * 6 + seed * 0.7);
      c = mix(c, mix(c, mot, 0.5), smooth((m - 0.5) / 0.45) * 0.45);
      c = mix(c, green, Math.exp(-Math.pow(v / 0.14, 2)) * 0.65);
      return c;
    }, X);
    // stem
    const top = X([0, -0.9 + 0.24, 0]);
    const sp = branchPts(top[0], top[1] + 2, -Math.PI / 2 - 0.35, 22 * s, 0.7, 9);
    tube(ctx, sp, sp.map((q, i) => (5.2 - i * 0.28) * s), P.stem, { striae: true });
    const e = sp[sp.length - 1];
    ctx.fillStyle = rgba(hex("#cbbf86")); ctx.beginPath(); ctx.ellipse(e.x, e.y, 2.8 * s, 1.6 * s, -0.6, 0, Math.PI * 2); ctx.fill();
  }

  function delicata(ctx, cx, cy, len, rad, rot, g, seed) {
    if (g <= 0.003) return;
    const s = easeOut(g), LL = len * (0.3 + 0.7 * s), RR = rad * (0.3 + 0.7 * s);
    const tilt = 0.32, ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(rot), sr = Math.sin(rot);
    softShadow(ctx, cx + 6, cy + RR * 0.9, LL * 0.62, RR * 0.5, 0.55 * s);
    const surf = (u, v) => {
      const phi = u * Math.PI * 2, x = 2 * v - 1;
      const prof = Math.pow(Math.max(0, 1 - x * x), 0.42) * (1 - 0.06 * x);
      const rib = 1 - 0.06 * Math.pow(1 - Math.abs(Math.sin(phi * 5)), 2);
      return [x, Math.cos(phi) * prof * rib, Math.sin(phi) * prof * rib];
    };
    const X = (p) => {
      const x = p[0] * LL / 2, y = p[1] * RR, z = p[2] * RR;
      const Y = y * ct + z * st, Z = -y * st + z * ct;
      return [cx + x * cr - Y * sr, cy + x * sr + Y * cr, Z];
    };
    const dg = hex("#3a5224"), sp = hex("#6f7a3c");
    solid(ctx, 90, 64, surf, (u, v, n) => {
      const phi = u * Math.PI * 2;
      let c = shade(n, P.delicata);
      const stripe = Math.pow(1 - Math.abs(Math.sin(phi * 5)), 2.6);
      const fleck = 0.5 + 0.5 * Math.sin(v * 90 + phi * 13 + seed) * Math.sin(v * 37 - phi * 29);
      c = mix(c, mul(mix(dg, sp, fleck * 0.5), lum(c) * 1.6 + 0.2), clamp(stripe * 1.15));
      c = mix(c, mul(c, 0.8), Math.exp(-Math.pow((1 - v) / 0.08, 2)));
      return c;
    }, X);
    const end = X([-1, 0, 0]);
    ctx.fillStyle = rgba(hex("#5c5632")); ctx.beginPath(); ctx.ellipse(end[0] - 2, end[1], 2.6 * s, 2.2 * s, 0, 0, Math.PI * 2); ctx.fill();
  }

  function squashFlower(ctx, x, y, size, rot, g, seed) {
    if (g <= 0.003) return;
    const e = easeOut(g), s = size * e, r = rng(seed);
    const flat = 0.62;
    ctx.strokeStyle = rgba(P.vine.mid); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.quadraticCurveTo(x + 3, y + 14, x + 1, y + 26 * e); ctx.stroke();
    // trumpet throat
    ctx.fillStyle = rgba(hex("#b8610f"));
    ctx.beginPath(); ctx.ellipse(x, y + s * 0.18, s * 0.34, s * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 5; k++) {
      const a = rot + (k * 2 * Math.PI) / 5 - Math.PI / 2 + (r() - 0.5) * 0.12;
      const L = s * (0.95 + r() * 0.12), W = s * 0.44 * smooth(g * 1.2);
      const tx = x + Math.cos(a) * L, ty = y + Math.sin(a) * L * flat;
      const nx = -Math.sin(a), ny = Math.cos(a) * flat;
      const m1x = x + Math.cos(a) * L * 0.55 + nx * W, m1y = y + Math.sin(a) * L * 0.55 * flat + ny * W;
      const m2x = x + Math.cos(a) * L * 0.55 - nx * W, m2y = y + Math.sin(a) * L * 0.55 * flat - ny * W;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, L);
      const lit = 0.75 + 0.35 * clamp(Math.cos(a) * L2[0] + Math.sin(a) * L2[1] + 0.3, 0, 1);
      gr.addColorStop(0, rgba(mul(hex("#b55a10"), lit))); gr.addColorStop(0.4, rgba(mul(hex("#e19a24"), lit)));
      gr.addColorStop(0.85, rgba(mul(hex("#f2c64a"), lit))); gr.addColorStop(1, rgba(mul(hex("#f6da7c"), lit)));
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(m1x, m1y, tx, ty); ctx.quadraticCurveTo(m2x, m2y, x, y); ctx.fill();
      ctx.strokeStyle = "rgba(150,70,10,0.45)"; ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
    }
    const cg = ctx.createRadialGradient(x + s * 0.05, y - s * 0.08, 0, x, y, s * 0.22);
    cg.addColorStop(0, "rgba(255,236,150,1)"); cg.addColorStop(1, "rgba(200,130,20,1)");
    ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(x, y, s * 0.16, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  }

  function runner(ctx, pts, g) {
    if (g <= 0) return;
    const n = Math.max(2, Math.round(pts.length * g));
    const sub = pts.slice(0, n);
    tube(ctx, sub, sub.map((q, i) => 2.5 - 1.2 * (i / pts.length)), P.vine, { striae: true });
  }
  function bez(p0, p1, p2, p3, n) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = (1 - t) * (1 - t) * (1 - t), b = 3 * (1 - t) * (1 - t) * t, c = 3 * (1 - t) * t * t, d = t * t * t;
      out.push({ x: a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], y: a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1] });
    }
    return out;
  }
  function tendril(ctx, x, y, g, sd, seed) {
    if (g <= 0) return;
    const r = rng(seed), turns = 2.2 + r() * 1.2, R0 = 5 + r() * 2;
    ctx.strokeStyle = rgba(P.vine.light, 0.85); ctx.lineWidth = 0.55;
    ctx.beginPath(); ctx.moveTo(x, y);
    const n = Math.round(50 * g);
    let px = x, py = y;
    for (let i = 1; i <= n; i++) {
      const u = i / 50, a = sd * u * turns * Math.PI * 2, rr = R0 * (1 - u * 0.75);
      px = x + sd * u * 14 + Math.sin(a) * rr; py = y - u * 18 - Math.cos(a) * rr + rr;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  /* ================= SKY & GROUND ================= */
  function sky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, LH);
    g.addColorStop(0, "#2063ae"); g.addColorStop(0.45, "#175aa6"); g.addColorStop(1, "#0d4a95");
    ctx.fillStyle = g; ctx.fillRect(0, 0, LW, LH);
    const r = rng(77);
    for (let i = 0; i < 90; i++) {
      const x = r() * LW, y = r() * LH, rad = 30 + r() * 150, light = r() < 0.5, a = 0.08 + r() * 0.16;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const c = light ? "60,128,204," : "6,40,100,";
      rg.addColorStop(0, `rgba(${c}${a})`); rg.addColorStop(1, `rgba(${c}0)`);
      ctx.fillStyle = rg; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 3600; i++) {
      const x = r() * LW, y = r() * LH, rad = 3 + r() * 13, lt = r() < 0.5, a = 0.035 + r() * 0.05;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const c = lt ? "92,150,218," : "4,30,80,";
      rg.addColorStop(0, `rgba(${c}${a})`); rg.addColorStop(1, `rgba(${c}0)`);
      ctx.fillStyle = rg; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    const gl = ctx.createRadialGradient(400, 230, 10, 400, 230, 380);
    gl.addColorStop(0, "rgba(110,160,220,0.22)"); gl.addColorStop(1, "rgba(110,160,220,0)");
    ctx.fillStyle = gl; ctx.fillRect(0, 0, LW, LH);
  }
  function ground(ctx) {
    const g = ctx.createLinearGradient(0, 610, 0, LH);
    g.addColorStop(0, "rgba(20,26,14,0)"); g.addColorStop(0.55, "rgba(26,28,16,0.42)"); g.addColorStop(1, "rgba(30,24,14,0.82)");
    ctx.fillStyle = g; ctx.fillRect(0, 610, LW, LH - 610);
  }

  /* ================= SCENE: positions, sizes and timings ================= */
  // One corn stalk, one bean vine climbing it, one squash plant at its feet. They grow together.
  const CORN = new Corn({ x: 318, H: 650, hw0: 11, hw1: 4.4, nodes: 13, leafLen: 258, leafW: 13.4, seed: 7, t0: 0.3, t1: 5.3, lean: 0.02, wob: 7 });
  const EAR = { node: 6, t0: 4.3, t1: 5.9, len: 108, rad: 15, open: true, seed: 303 };
  const VINE = new BeanVine({ corn: CORN, t0: 0.5, t1: 5.6, pitch: 50, ph0: 0.4, seed: 5, top: 0.86, every: 3, leafSize: 47, podP: 0.6, pod: "pod", tf: 4.1, tp: 4.9 });
  const SQUASH_BEHIND = [ // squash leaves behind the corn
    { x: 476, y: 612, R: 96, rot: 0.3, tilt: 0.66, seed: 22, t0: 0.5, bx: 380, by: 800 },
    { x: 168, y: 622, R: 92, rot: -0.34, tilt: 0.64, seed: 21, t0: 0.7, bx: 360, by: 800 },
  ];
  const SQUASH_FRONT = [ // squash leaves in front of the corn
    { x: 58, y: 706, R: 80, rot: -0.62, tilt: 0.6, seed: 3, t0: 1.0, bx: 330, by: 806 },
    { x: 552, y: 700, R: 94, rot: 0.5, tilt: 0.7, seed: 24, t0: 0.9, bx: 400, by: 806 },
  ];
  const SQUASH_LAST = { x: 410, y: 716, R: 86, rot: 0.08, tilt: 0.92, seed: 31, t0: 1.3, bx: 372, by: 810 }; // nearest leaf
  const LEAF_GROW = 3.0;
  const RUNNER = { pts: bez([372, 780], [320, 776], [266, 762], [224, 748], 30), t0: 1.6, t1: 3.6 };
  const FLOWER = { x: 456, y: 648, size: 25, rot: 0.1, t0: 3.0, t1: 3.8, seed: 61 };
  const PUMPKIN = { x: 198, y: 712, rx: 84, ry: 58, t0: 3.4, t1: 6.4, seed: 3 };

  function drawCorn(ctx, corn, t, detail, vine, ears) {
    const s = corn.at(t); if (s.p <= 0.0005) return;
    const N = 48, pts = [], hw = [];
    for (let i = 0; i <= N; i++) { const v = i / N; pts.push(corn.pt(v, s)); hw.push(corn.hw(v, s) * (v > 0.96 ? 0.45 + 0.55 * (1 - v) / 0.04 : 1)); }
    for (const lf of corn.L) if (lf.behind) corn.leaf(ctx, lf, s, detail);
    if (vine) vine.draw(ctx, t, "back");
    tube(ctx, pts, hw, P.stalk, { striae: detail });
    for (const lf of corn.L) corn.sheath(ctx, lf, s);
    for (const lf of corn.L) if (!lf.behind) corn.leaf(ctx, lf, s, detail);
    if (ears) for (const e of ears) {
      const lf = corn.L[e.node], v = lf.f + 0.012, q = corn.pt(v, s), side = lf.side;
      cornEar(ctx, q.x + side * corn.hw(v, s) * 0.9, q.y, -Math.PI / 2 + side * 0.4, e.len, e.rad, prog(t, e.t0, e.t1), prog(t, e.t0 + 1.0, e.t1 + 0.9), e.open, e.seed);
    }
    const top = pts[N];
    tassel(ctx, top.x, top.y, -Math.PI / 2 + corn.c.lean * 0.6, clamp((s.pr - 0.97) / 0.22), corn.c.seed + 500, corn.c.H / 690);
    if (vine) vine.draw(ctx, t, "front");
  }

  const layers = {};
  function layer(name, w, h) {
    let c = layers[name];
    if (!c || c.width !== w || c.height !== h) { c = layers[name] = document.createElement("canvas"); c.width = w; c.height = h; c._fresh = true; }
    return c;
  }

  function draw(canvas, t, opts) {
    opts = opts || {};
    const w = canvas.width, h = canvas.height, S = w / LW;
    let ctx = canvas.getContext("2d");
    CUR_S = S;
    const skyC = layer("sky", w, h);
    if (skyC._fresh) { const c = skyC.getContext("2d"); c.setTransform(S, 0, 0, S, 0, 0); sky(c); skyC._fresh = false; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = "none"; ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(skyC, 0, 0);

    ctx.setTransform(S, 0, 0, S, 0, 0);
    ground(ctx);
    const main = ctx;
    const mid = layer("mid", w, h);
    ctx = mid.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.setTransform(S, 0, 0, S, 0, 0);
    for (const L of SQUASH_BEHIND) squashLeaf(ctx, L, prog(t, L.t0, L.t0 + LEAF_GROW));
    drawCorn(ctx, CORN, t, true, VINE, [EAR]);
    runner(ctx, RUNNER.pts, prog(t, RUNNER.t0, RUNNER.t1));
    tendril(ctx, 300, 760, prog(t, 2.6, 3.8), -1, 5);
    for (const L of SQUASH_FRONT) squashLeaf(ctx, L, prog(t, L.t0, L.t0 + LEAF_GROW));
    squashFlower(ctx, FLOWER.x, FLOWER.y, FLOWER.size, FLOWER.rot, prog(t, FLOWER.t0, FLOWER.t1), FLOWER.seed);
    pumpkin(ctx, PUMPKIN.x, PUMPKIN.y, PUMPKIN.rx, PUMPKIN.ry, prog(t, PUMPKIN.t0, PUMPKIN.t1), PUMPKIN.seed);
    squashLeaf(ctx, SQUASH_LAST, prog(t, SQUASH_LAST.t0, SQUASH_LAST.t0 + LEAF_GROW));
    ctx = main;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(mid, 0, 0);

    const gl = layer("glow", w, h), gx = gl.getContext("2d");
    gx.setTransform(1, 0, 0, 1, 0, 0); gx.filter = `blur(${(5 * S).toFixed(2)}px)`; gx.clearRect(0, 0, w, h); gx.drawImage(canvas, 0, 0); gx.filter = "none";
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = 0.5; ctx.drawImage(gl, 0, 0);
    ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = 0.05; ctx.drawImage(gl, 0, 0);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    if (opts.post !== false && global.PaintPost) global.PaintPost(canvas, opts);
  }

  global.ThreeSisters = { draw, T_END, LW, LH };
})(window);
