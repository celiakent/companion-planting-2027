/* Oil-paint finish: smooth Kuwahara filter (keeps edges, flattens into brush-like patches),
   a faint canvas weave, and a warm varnish grade. */
(function (global) {
  "use strict";
  let weave = null, wW = 0, wH = 0;
  function makeWeave(w, h) {
    const t = new Float32Array(w * h);
    let s = 1234567;
    const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = Math.sin((x + y) * 1.05) * Math.sin((x - y) * 1.05);
      t[y * w + x] = a * 0.6 + (rnd() - 0.5) * 0.8;
    }
    return t;
  }
  global.PaintPost = function (canvas, opts) {
    const w = canvas.width, h = canvas.height, ctx = canvas.getContext("2d");
    const img = ctx.getImageData(0, 0, w, h), d = img.data;
    const r = opts.radius || Math.max(2, Math.round(w / 480));
    const blend = opts.blend == null ? 0.45 : opts.blend;
    const W1 = w + 1, sz = W1 * (h + 1);
    const IR = new Float64Array(sz), IG = new Float64Array(sz), IB = new Float64Array(sz), IL = new Float64Array(sz), IL2 = new Float64Array(sz);
    for (let y = 0; y < h; y++) {
      let sr = 0, sg = 0, sb = 0, sl = 0, sl2 = 0;
      const o = (y + 1) * W1, o2 = y * W1;
      for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4, R = d[k], G = d[k + 1], B = d[k + 2], L = 0.3 * R + 0.59 * G + 0.11 * B;
        sr += R; sg += G; sb += B; sl += L; sl2 += L * L;
        IR[o + x + 1] = IR[o2 + x + 1] + sr; IG[o + x + 1] = IG[o2 + x + 1] + sg; IB[o + x + 1] = IB[o2 + x + 1] + sb;
        IL[o + x + 1] = IL[o2 + x + 1] + sl; IL2[o + x + 1] = IL2[o2 + x + 1] + sl2;
      }
    }
    if (!weave || wW !== w || wH !== h) { weave = makeWeave(w, h); wW = w; wH = h; }
    const out = img.data;
    const src = new Uint8ClampedArray(d);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let ws = 0, ar = 0, ag = 0, ab = 0;
        for (let q = 0; q < 4; q++) {
          let x0 = q & 1 ? x : x - r, x1 = q & 1 ? x + r + 1 : x + 1, y0 = q & 2 ? y : y - r, y1 = q & 2 ? y + r + 1 : y + 1;
          if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 > w) x1 = w; if (y1 > h) y1 = h;
          const n = (x1 - x0) * (y1 - y0);
          const a = y1 * W1 + x1, b = y0 * W1 + x1, c = y1 * W1 + x0, e = y0 * W1 + x0;
          const mL = (IL[a] - IL[b] - IL[c] + IL[e]) / n;
          const v = (IL2[a] - IL2[b] - IL2[c] + IL2[e]) / n - mL * mL;
          const wq = 1 / ((1 + v) * (1 + v));
          ws += wq;
          ar += wq * (IR[a] - IR[b] - IR[c] + IR[e]) / n;
          ag += wq * (IG[a] - IG[b] - IG[c] + IG[e]) / n;
          ab += wq * (IB[a] - IB[b] - IB[c] + IB[e]) / n;
        }
        const k = (y * w + x) * 4;
        let R = src[k] + (ar / ws - src[k]) * blend, G = src[k + 1] + (ag / ws - src[k + 1]) * blend, B = src[k + 2] + (ab / ws - src[k + 2]) * blend;
        R = R + 0.4 * R * (1 - R / 255) * (2 * R / 255 - 1); G = G + 0.4 * G * (1 - G / 255) * (2 * G / 255 - 1); B = B + 0.4 * B * (1 - B / 255) * (2 * B / 255 - 1);
        const l = (0.3 * R + 0.59 * G + 0.11 * B) / 255;
        const hi = l > 0.55 ? (l - 0.55) / 0.45 : 0;
        R += 9 * hi; G += 4 * hi; B -= 7 * hi;          // warm varnish in the lights
        const sh = (1 - l) * (1 - l) * (1 - l);
        R += 5 * sh; G += 4 * sh; B += 1 * sh;           // lift the deepest darks a touch
        const wv = weave[y * w + x] * 4.2;
        out[k] = R + wv; out[k + 1] = G + wv; out[k + 2] = B + wv;
      }
    }
    ctx.putImageData(img, 0, 0);
  };
})(window);
