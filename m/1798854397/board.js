/* BURIN part: board (loaded when first used) */
/* ---------- a photo of a board becomes a page (task 8.20, switched off with "board" in flags.json).
   A whiteboard, a blackboard or a projector screen photographed in class:
     on this device, no AI: the four corners of the board are found (bdFind: the long straight lines of the picture, the
     four that close the largest well-drawn quadrilateral), the teacher can drag them; the board is pulled straight
     (bdWarp, the board's true width to height worked out from the perspective, Zhang and He's whiteboard scanning) and
     its background, shadows and glare are washed out (bdClean: the board's own colour is measured cell by cell and
     every pixel is divided by it, so the marker keeps its colour on white).
     The page: a new page after this one (landscape for a wide board) holding the cleaned board as its picture (locked,
     like an imported PDF page) and the straightened photo as it was (bd.raw), so the two can be compared at any time
     (bd.v: 'clean', 'photo', 'faint' or 'off', the button in the page's own bar).
     The AI (when set up): reads the cleaned board once into blocks with where they are (text, equations in LaTeX with
     vectors as harpoons, tables, figures, graphs) and lays them on the page where they were: text boxes, equations,
     a table, a graph from a function that the app can draw, and every figure cut from the photo. The board picture
     then goes faint behind them. What the AI read is kept on this device with the handwriting readings (task 8.16,
     keyed by the cleaned picture), so the same board laid out again needs no AI. Reading again replaces the boxes the
     last reading put there (bdk), and is one step to undo ---------- */
const BD = { cv: null, q: null, auto: false, out: null, raw: null, name: '', busy: false, drag: -1, view: null, clean: true };
const BD_SRC = 2400, BD_OUT = 2000, BD_FIND = 480, BD_AI = 1568;

/* ----- the photo ----- */
async function bdLoad(file) {
  const url = URL.createObjectURL(file); let im = null;
  try {
    if (flagOn('picshrink')) { const q = await picSize(file), bm = q && await picSmall(file, q, Math.min(1, BD_SRC / Math.max(q.w, q.h))); if (bm) { const t = document.createElement('canvas'); t.width = bm.width; t.height = bm.height; const g = t.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, t.width, t.height); g.drawImage(bm, 0, 0); if (bm.close) bm.close(); return t; } }
    im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const w0 = im.naturalWidth, h0 = im.naturalHeight; if (!w0 || !h0) throw new Error('no picture');
    const k = Math.min(1, BD_SRC / Math.max(w0, h0)), cv = document.createElement('canvas');
    cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k);
    const c = cv.getContext('2d'); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(im, 0, 0, cv.width, cv.height);
    return cv;
  } finally { URL.revokeObjectURL(url); if (im) im.src = ''; } /* the full-size photo is let go at once */
}
function bdData(cv) { return cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height); }

/* ----- the four corners: the long straight edges of the picture (a Hough transform of its edges), then the four lines
   that close the quadrilateral best supported along all its sides, larger ones preferred ----- */
function bdFind(cv) {
  const k = Math.min(1, BD_FIND / Math.max(cv.width, cv.height)), w = Math.max(8, Math.round(cv.width * k)), h = Math.max(8, Math.round(cv.height * k));
  const t = document.createElement('canvas'); t.width = w; t.height = h;
  const c = t.getContext('2d', { willReadFrequently: true }); c.drawImage(cv, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data; t.width = t.height = 1;
  let g = new Float32Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114;
  g = bdBlur(bdBlur(g, w, h), w, h);
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h), mag = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const a = g[i - w - 1], b = g[i - w], cc = g[i - w + 1], dd = g[i - 1], f = g[i + 1], gg = g[i + w - 1], hh = g[i + w], ii = g[i + w + 1];
    const X = (cc + 2 * f + ii) - (a + 2 * dd + gg), Y = (gg + 2 * hh + ii) - (a + 2 * b + cc);
    gx[i] = X; gy[i] = Y; mag[i] = Math.sqrt(X * X + Y * Y);
  }
  /* the strongest edges only: the top 9 percent, but never the noise of a plain picture */
  const sorted = Array.from(mag.filter((v, i) => i % 3 === 0)).sort((p, q) => p - q), T = Math.max(14, sorted[Math.floor(sorted.length * 0.87)] || 0);
  const D = Math.ceil(Math.hypot(w, h)), NR = 2 * D + 1, acc = new Float32Array(180 * NR), cs = new Float32Array(180), sn = new Float32Array(180);
  for (let a = 0; a < 180; a++) { cs[a] = Math.cos(a * Math.PI / 180); sn[a] = Math.sin(a * Math.PI / 180); }
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x, m = mag[i]; if (m < T) continue;
    let th = Math.round(Math.atan2(gy[i], gx[i]) * 180 / Math.PI); th = ((th % 180) + 180) % 180;
    for (let da = -3; da <= 3; da++) { const a = (th + da + 180) % 180, r = Math.round(x * cs[a] + y * sn[a]) + D; acc[a * NR + r] += m; }
  }
  /* the peaks: each a line x cos a + y sin a = r */
  const peaks = [];
  for (let a = 0; a < 180; a++) for (let r = 1; r < NR - 1; r++) {
    const v = acc[a * NR + r]; if (v <= 0) continue;
    let top = true;
    for (let da = -4; da <= 4 && top; da++) for (let dr = -6; dr <= 6; dr++) {
      if (!da && !dr) continue; let aa = a + da, rr = r + dr; if (aa < 0) { aa += 180; rr = NR - 1 - rr; } else if (aa >= 180) { aa -= 180; rr = NR - 1 - rr; }
      if (rr < 0 || rr >= NR) continue; const u = acc[aa * NR + rr]; if (u > v || (u === v && (da < 0 || (!da && dr < 0)))) { top = false; break; }
    }
    if (top) peaks.push({ a, r: r - D, v });
  }
  peaks.sort((p, q) => q.v - p.v);
  const hz = [], vt = [];
  for (const p of peaks.slice(0, 90)) { if (Math.abs(p.a - 90) < 35) { if (hz.length < 12) hz.push(p); } else if (p.a < 40 || p.a > 140) { if (vt.length < 12) vt.push(p); } }
  const yAt = (p, x) => (p.r - x * cs[p.a]) / (sn[p.a] || 1e-6), xAt = (p, y) => (p.r - y * sn[p.a]) / (Math.abs(cs[p.a]) < 1e-6 ? 1e-6 : cs[p.a]);
  const cross = (p, q) => { const det = cs[p.a] * sn[q.a] - sn[p.a] * cs[q.a]; if (Math.abs(det) < 1e-6) return null; return [(p.r * sn[q.a] - sn[p.a] * q.r) / det, (cs[p.a] * q.r - p.r * cs[q.a]) / det]; };
  /* how much of a side is a real edge: points along it with a strong edge that runs the same way */
  const side = (P, Q) => {
    const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), n = Math.max(12, Math.min(90, Math.round(L / 4))), nx = -(Q[1] - P[1]) / (L || 1), ny = (Q[0] - P[0]) / (L || 1);
    let hit = 0, seen = 0;
    for (let s = 0; s <= n; s++) {
      const fx = P[0] + (Q[0] - P[0]) * s / n, fy = P[1] + (Q[1] - P[1]) * s / n; let ok = false, inside = false;
      for (let o = -2; o <= 2 && !ok; o++) {
        const x = Math.round(fx + nx * o), y = Math.round(fy + ny * o); if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue; inside = true;
        const i = y * w + x, m = mag[i]; if (m < T * 0.6) continue;
        if (Math.abs(gx[i] * nx + gy[i] * ny) / m > 0.85) ok = true;
      }
      if (inside) { seen++; if (ok) hit++; }
    }
    return seen < n * 0.5 ? hit / (n + 1) * 0.7 : hit / Math.max(1, seen);
  };
  /* how bright the inside is, against the brightest of the picture: the board, or the picture a projector throws,
     is the brightest thing in the photo (a projector screen's frame or the wall around it is not) */
  const lumS = Array.from(g.filter((v, i) => i % 5 === 0)).sort((p, q) => p - q), top95 = Math.max(1, lumS[Math.floor(lumS.length * 0.95)] || 255);
  const bright = (Q4) => {
    const m = bdSq(Q4); let s = 0, n = 0;
    for (let a = 1; a < 16; a++) for (let b = 1; b < 16; b++) {
      const u = a / 16, v = b / 16, z = m[6] * u + m[7] * v + 1, x = Math.round((m[0] * u + m[1] * v + m[2]) / z), y = Math.round((m[3] * u + m[4] * v + m[5]) / z);
      if (x < 0 || y < 0 || x >= w || y >= h) continue; s += Math.min(1, g[y * w + x] / top95); n++;
    }
    return n ? s / n : 0;
  };
  let best = null;
  for (let i = 0; i < hz.length; i++) for (let j = 0; j < hz.length; j++) {
    const T0 = hz[i], B0 = hz[j]; if (yAt(T0, w / 2) > yAt(B0, w / 2) - h * 0.2) continue;
    for (let p = 0; p < vt.length; p++) for (let q = 0; q < vt.length; q++) {
      const L0 = vt[p], R0 = vt[q]; if (xAt(L0, h / 2) > xAt(R0, h / 2) - w * 0.2) continue;
      const tl = cross(T0, L0), tr = cross(T0, R0), br = cross(B0, R0), bl = cross(B0, L0); if (!tl || !tr || !br || !bl) continue;
      const Q4 = [tl, tr, br, bl];
      if (Q4.some((P) => P[0] < -w * 0.06 || P[0] > w * 1.06 || P[1] < -h * 0.06 || P[1] > h * 1.06)) continue;
      const area = bdArea(Q4) / (w * h); if (area < 0.18 || !bdConvex(Q4)) continue;
      const sv = [side(tl, tr), side(tr, br), side(br, bl), side(bl, tl)], mean = (sv[0] + sv[1] + sv[2] + sv[3]) / 4, low = Math.min(sv[0], sv[1], sv[2], sv[3]);
      const score = mean * 0.6 + low * 0.4 + area * 0.3 + bright(Q4) * 0.6;
      if (!best || score > best.score) best = { score, q: Q4, low };
    }
  }
  if (!best || best.low < 0.25 || best.score < 0.9) {
    const m = 0.04; return { q: [[cv.width * m, cv.height * m], [cv.width * (1 - m), cv.height * m], [cv.width * (1 - m), cv.height * (1 - m)], [cv.width * m, cv.height * (1 - m)]], auto: false };
  }
  return { q: best.q.map((P) => [clamp(P[0] / k, 0, cv.width), clamp(P[1] / k, 0, cv.height)]), auto: true, score: Math.round(best.score * 100) / 100 };
}
function bdBlur(a, w, h) {
  const o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; s += a[yy * w + xx]; n++; } }
    o[y * w + x] = s / n;
  }
  return o;
}
function bdArea(q) { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
function bdConvex(q) {
  let sg = 0;
  for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4], z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(z) < 1e-9) return false; const s = z > 0 ? 1 : -1; if (sg && s !== sg) return false; sg = s; }
  return true;
}

/* ----- straight: the board's width to height from the perspective of its corners (Zhang and He, the camera's centre
   at the middle of the photo), then each pixel of the straight board read from the photo ----- */
function bdRatio(q, W, H) {
  const c = (p) => [p[0] - W / 2, p[1] - H / 2, 1];
  const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], Dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const m1 = c(q[0]), m2 = c(q[1]), m4 = c(q[2]), m3 = c(q[3]);
  const wd = (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) + Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1])) / 2;
  const ht = (Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) + Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) / 2;
  const plain = wd / (ht || 1);
  try {
    const k2 = Dt(X(m1, m4), m3) / Dt(X(m2, m4), m3), k3 = Dt(X(m1, m4), m2) / Dt(X(m3, m4), m2);
    const n2 = [k2 * m2[0] - m1[0], k2 * m2[1] - m1[1], k2 * m2[2] - m1[2]], n3 = [k3 * m3[0] - m1[0], k3 * m3[1] - m1[1], k3 * m3[2] - m1[2]];
    const Dm = Math.max(W, H); let f2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]);
    if (!(f2 > 0.16 * Dm * Dm && f2 < 16 * Dm * Dm)) f2 = 0.72 * Dm * Dm; /* a phone's ordinary lens when the corners cannot tell */
    const r = Math.sqrt((n2[0] * n2[0] / f2 + n2[1] * n2[1] / f2 + n2[2] * n2[2]) / (n3[0] * n3[0] / f2 + n3[1] * n3[1] / f2 + n3[2] * n3[2]));
    if (isFinite(r) && r > 0.2 && r < 5 && Math.abs(Math.log(r / plain)) < 0.6) return r;
  } catch (e) { /* the plain measure */ }
  return clamp(plain, 0.2, 5);
}
/* the unit square to the four corners (top left, top right, bottom right, bottom left), as Heckbert wrote it */
function bdSq(q) {
  const x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3; let g = 0, hh = 0;
  if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) { const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1; g = (sx * dy2 - dx2 * sy) / den; hh = (dx1 * sy - sx * dy1) / den; }
  return [x1 - x0 + g * x1, x3 - x0 + hh * x3, x0, y1 - y0 + g * y1, y3 - y0 + hh * y3, y0, g, hh];
}
function bdWarp(cv, q, maxSide) {
  const W = cv.width, H = cv.height, r = bdRatio(q, W, H), M = maxSide || BD_OUT;
  const top = Math.max(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1]));
  let ow = Math.round(Math.min(M, Math.max(200, top * 1.05))), oh = Math.round(ow / r);
  if (oh > M) { oh = M; ow = Math.round(oh * r); }
  const src = bdData(cv).data, out = new ImageData(ow, oh), o = out.data, m = bdSq(q);
  for (let y = 0; y < oh; y++) {
    const v = (y + 0.5) / oh;
    for (let x = 0; x < ow; x++) {
      const u = (x + 0.5) / ow, z = m[6] * u + m[7] * v + 1;
      let sx = (m[0] * u + m[1] * v + m[2]) / z - 0.5, sy = (m[3] * u + m[4] * v + m[5]) / z - 0.5;
      sx = sx < 0 ? 0 : sx > W - 1.001 ? W - 1.001 : sx; sy = sy < 0 ? 0 : sy > H - 1.001 ? H - 1.001 : sy;
      const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy, i0 = (iy * W + ix) * 4, i1 = i0 + W * 4, j = (y * ow + x) * 4;
      const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy;
      o[j] = src[i0] * a + src[i0 + 4] * b + src[i1] * c + src[i1 + 4] * d;
      o[j + 1] = src[i0 + 1] * a + src[i0 + 5] * b + src[i1 + 1] * c + src[i1 + 5] * d;
      o[j + 2] = src[i0 + 2] * a + src[i0 + 6] * b + src[i1 + 2] * c + src[i1 + 6] * d;
      o[j + 3] = 255;
    }
  }
  return out;
}

/* ----- clean: the board's own colour, measured in cells (the brightest part of each, so writing does not count),
   evened out with its neighbours, then every pixel divided by it: shadows, glare and the board's tint go white and the
   marker keeps its colour, a little deeper. A blackboard (dark background) is turned the other way first ----- */
function bdClean(id) {
  const W = id.width, H = id.height, s = id.data, out = new ImageData(W, H), o = out.data;
  let lumSum = 0, nS = 0; for (let i = 0; i < s.length; i += 4 * 97) { lumSum += s[i] * 0.299 + s[i + 1] * 0.587 + s[i + 2] * 0.114; nS++; }
  const dark = lumSum / nS < 95;
  const px = new Uint8ClampedArray(W * H * 3);
  for (let i = 0, j = 0; i < s.length; i += 4, j += 3) { if (dark) { px[j] = 255 - s[i]; px[j + 1] = 255 - s[i + 1]; px[j + 2] = 255 - s[i + 2]; } else { px[j] = s[i]; px[j + 1] = s[i + 1]; px[j + 2] = s[i + 2]; } }
  const cell = Math.max(16, Math.round(Math.max(W, H) / 40)), cx = Math.ceil(W / cell), cy = Math.ceil(H / cell), bg = new Float32Array(cx * cy * 4);
  const hist = new Uint32Array(256);
  for (let gy = 0; gy < cy; gy++) for (let gx = 0; gx < cx; gx++) {
    hist.fill(0); let n = 0;
    const x0 = gx * cell, y0 = gy * cell, x1 = Math.min(W, x0 + cell), y1 = Math.min(H, y0 + cell);
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const j = (y * W + x) * 3; hist[(px[j] * 0.299 + px[j + 1] * 0.587 + px[j + 2] * 0.114) | 0]++; n++; }
    let want = n * 0.3, thr = 255; for (; thr > 0; thr--) { want -= hist[thr]; if (want <= 0) break; }
    let r = 0, g = 0, b = 0, m = 0;
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const j = (y * W + x) * 3, L = px[j] * 0.299 + px[j + 1] * 0.587 + px[j + 2] * 0.114; if (L >= thr) { r += px[j]; g += px[j + 1]; b += px[j + 2]; m++; } }
    const k = (gy * cx + gx) * 4; m = m || 1; bg[k] = r / m; bg[k + 1] = g / m; bg[k + 2] = b / m; bg[k + 3] = (r + g + b) / m / 3;
  }
  /* a cell full of writing or of a drawing reads too dark: the middle of its 5 by 5 neighbours (by brightness) instead,
     then a light blur so no cell edge shows */
  const md = new Float32Array(bg.length);
  for (let gy = 0; gy < cy; gy++) for (let gx = 0; gx < cx; gx++) {
    const ns = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = gy + dy, xx = gx + dx; if (yy < 0 || xx < 0 || yy >= cy || xx >= cx) continue; ns.push((yy * cx + xx) * 4); }
    ns.sort((a, b) => bg[a + 3] - bg[b + 3]);
    const k = (gy * cx + gx) * 4, own = bg[k + 3], mid = ns[Math.floor(ns.length * 0.6)];
    const pick = own < bg[mid + 3] * 0.92 ? mid : k;
    md[k] = bg[pick]; md[k + 1] = bg[pick + 1]; md[k + 2] = bg[pick + 2]; md[k + 3] = bg[pick + 3];
  }
  const sm = new Float32Array(bg.length);
  for (let gy = 0; gy < cy; gy++) for (let gx = 0; gx < cx; gx++) {
    const k = (gy * cx + gx) * 4; let r = 0, g = 0, b = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = gy + dy, xx = gx + dx; if (yy < 0 || xx < 0 || yy >= cy || xx >= cx) continue; const q = (yy * cx + xx) * 4, wt = dx || dy ? 1 : 2; r += md[q] * wt; g += md[q + 1] * wt; b += md[q + 2] * wt; n += wt; }
    sm[k] = Math.max(1, r / n); sm[k + 1] = Math.max(1, g / n); sm[k + 2] = Math.max(1, b / n);
  }
  for (let y = 0; y < H; y++) {
    const fy = clamp((y + 0.5) / cell - 0.5, 0, cy - 1), y0 = Math.floor(fy), y1 = Math.min(cy - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = clamp((x + 0.5) / cell - 0.5, 0, cx - 1), x0 = Math.floor(fx), x1 = Math.min(cx - 1, x0 + 1), tx = fx - x0;
      const a = (y0 * cx + x0) * 4, b = (y0 * cx + x1) * 4, c = (y1 * cx + x0) * 4, d = (y1 * cx + x1) * 4;
      const wa = (1 - tx) * (1 - ty), wb = tx * (1 - ty), wc = (1 - tx) * ty, wd = tx * ty;
      const j = (y * W + x) * 3, i = (y * W + x) * 4;
      const rr = Math.min(1.2, px[j] / (sm[a] * wa + sm[b] * wb + sm[c] * wc + sm[d] * wd));
      const rg = Math.min(1.2, px[j + 1] / (sm[a + 1] * wa + sm[b + 1] * wb + sm[c + 1] * wc + sm[d + 1] * wd));
      const rb = Math.min(1.2, px[j + 2] / (sm[a + 2] * wa + sm[b + 2] * wb + sm[c + 2] * wc + sm[d + 2] * wd));
      const L = rr * 0.299 + rg * 0.587 + rb * 0.114, sat = Math.max(rr, rg, rb) - Math.min(rr, rg, rb);
      /* the board itself (near its own colour, no colour of its own) goes white; a faint coloured marker does not */
      if (L > 0.9 && sat < 0.07) { o[i] = o[i + 1] = o[i + 2] = 255; o[i + 3] = 255; continue; }
      /* how much of a stroke this is; a faint stroke is deepened more than a dark one */
      const st = clamp(Math.max((0.92 - L) / 0.3, (sat - 0.05) / 0.15), 0, 1), gain = 2.1 - 1.1 * st;
      let R = 1 - (1 - Math.min(1, rr)) * gain, G = 1 - (1 - Math.min(1, rg)) * gain, B = 1 - (1 - Math.min(1, rb)) * gain;
      const fade = clamp(Math.max((0.92 - L) / 0.08, (sat - 0.05) / 0.06), 0, 1); /* the faint edge of a stroke blends into white instead of a hard cut */
      R = 1 - (1 - R) * fade; G = 1 - (1 - G) * fade; B = 1 - (1 - B) * fade;
      if (dark) { const v = R * 0.299 + G * 0.587 + B * 0.114; R = G = B = v; } /* chalk on a blackboard: dark strokes on white (the chalk's colour is not kept) */
      o[i] = clamp(R, 0, 1) * 255; o[i + 1] = clamp(G, 0, 1) * 255; o[i + 2] = clamp(B, 0, 1) * 255; o[i + 3] = 255;
    }
  }
  return out;
}

/* ----- the sheet: the photo with its four corners to drag (a magnifier shows the corner under the finger), then the
   board straight and clean, and where it goes ----- */
function bdPh(t) { return String(t).split(/ (?!ๆ)/).map((w) => '<span class="nowrap">' + esc(w) + '</span>').join(' '); }
function bdStyle() {
  if ($('#bdStyle')) return;
  const s = document.createElement('style'); s.id = 'bdStyle';
  s.textContent = '#bdSheet .bdstage { position: relative; display: flex; justify-content: center; background: var(--surface-2); border-radius: 12px; overflow: hidden; touch-action: none; }\n'
    + '#bdSheet canvas { display: block; touch-action: none; max-width: 100%; }\n#bdSheet .bdprev { display: flex; justify-content: center; background: #FFFFFF; border-radius: 12px; border: 1px solid var(--line); overflow: hidden; }\n'
    + '#bdSheet .bdprev img { display: block; max-width: 100%; max-height: calc(52 * var(--vh, 1vh)); }\n#bdSheet .bdrow { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; }\n'
    + '#bdSheet .bdrow .btn { min-height: 44px; }\n#bdSheet label.bdchk { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-size: 15px; }\n#bdSheet label.bdchk input { width: 22px; height: 22px; }\n'
    + '#bdSheet .seg button { min-height: 44px; }#bdMore{align-items:center}.bdtn{display:flex;align-items:center;gap:8px;min-height:44px}.bdtn input{width:150px;min-height:44px;margin:0}#bdMore button{min-height:44px}.snq{padding:14px 0;border-top:1px solid var(--line)}.snq .snt{margin-bottom:10px;font-size:17px;line-height:1.6}.snq>.btn{min-height:44px}';
  document.head.appendChild(s);
}
function bdSheet() {
  let sh = $('#bdSheet'); if (sh) return sh;
  bdStyle();
  sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'bdSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel wide" role="dialog" aria-label="ปรับภาพถ่าย"><div class="histtop"><h2>ปรับภาพถ่าย</h2><button class="btn" id="bBdClose" type="button">ปิด</button></div>'
    + '<div id="bdOne"><div class="note" id="bdTip"></div><div class="bdstage" id="bdStage"><canvas id="bdCv" aria-label="ภาพถ่ายกับมุมทั้งสี่ของกระดาน ลากจุดเพื่อปรับ"></canvas></div>'
    + '<div class="bdrow"><button class="btn" id="bBdAuto" type="button">หามุมอีกครั้ง</button><button class="btn" id="bBdWhole" type="button">ใช้ทั้งภาพ</button><button class="btn solid" id="bBdNext" type="button">ดึงภาพให้ตรง</button></div></div>'
    + '<div id="bdTwo" hidden><div class="bdprev"><img id="bdPrev" alt="กระดานที่ดึงให้ตรงแล้ว"></div>'
    + '<div class="bdrow"><label class="bdchk"><input type="checkbox" id="bdCleanChk" checked> ' + bdPh('ล้างพื้นหลัง เงา และแสงสะท้อน') + '</label></div>'
    + '<div class="bdrow" id="bdMore"><button class="btn" id="bBdTurn" type="button">หมุนภาพ</button><label class="bdtn"><span>อ่อน</span><input type="range" id="bdTone" min="-100" max="100" step="5" value="0" aria-label="ความเข้มของภาพ"><span>เข้ม</span></label><span class="seg" id="bdWhere"><button type="button" data-v="page">หน้าใหม่</button><button type="button" data-v="here">หน้านี้</button></span></div>'
    + '<div class="note" id="bdSay"></div>'
    + '<div class="bdrow"><button class="btn" id="bBdBack" type="button">ปรับมุม</button><button class="btn" id="bBdPage" type="button">วางเป็นหน้าใหม่</button><button class="btn solid" id="bBdAI" type="button">วางแล้วให้ AI อ่านเป็นตัวพิมพ์</button></div></div></div>';
  document.body.appendChild(sh);
  sh.addEventListener('click', (e) => { if (e.target === sh && !BD.busy) bdClose(); });
  $('#bBdClose').onclick = () => { if (!BD.busy) bdClose(); };
  $('#bBdAuto').onclick = () => { if (!BD.cv || BD.busy) return; const f = bdFind(BD.cv); BD.q = f.q; BD.auto = f.auto; bdTip(); bdDraw(); };
  $('#bBdWhole').onclick = () => { if (!BD.cv || BD.busy) return; const W = BD.cv.width, H = BD.cv.height; BD.q = [[0, 0], [W, 0], [W, H], [0, H]]; BD.auto = false; bdTip(); bdDraw(); };
  $('#bBdNext').onclick = () => bdStraight();
  $('#bBdBack').onclick = () => { $('#bdTwo').hidden = true; $('#bdOne').hidden = false; bdFit(); };
  $('#bdCleanChk').onchange = (e) => { BD.clean = !!e.target.checked; bdPreview(); };
  snWire();
  $('#bBdPage').onclick = () => bdPlace(false);
  $('#bBdAI').onclick = () => bdPlace(true);
  bdPointer($('#bdCv'));
  window.addEventListener('resize', () => { if (!sh.hidden && !$('#bdOne').hidden) bdFit(); });
  return sh;
}
function bdClose() { const sh = $('#bdSheet'); if (sh) sh.hidden = true; if (BD.prevUrl) { URL.revokeObjectURL(BD.prevUrl); BD.prevUrl = null; } BD.cv = BD.asked = null; BD.raw = BD.out = null; BD.edit = null; }
function bdTip() { $('#bdTip').innerHTML = bdPh(BD.auto ? 'แอปหาขอบให้แล้ว ลากจุดที่มุมทั้งสี่ถ้ายังไม่ตรง แล้วกด ดึงภาพให้ตรง' : 'ยังหาขอบไม่ชัด ลากจุดทั้งสี่ไปที่มุมที่ต้องการ แล้วกด ดึงภาพให้ตรง'); }
/* open with a photo: the corners are found at once */
async function bdOpen(file) {
  if (!S.nb) return;
  const sh = bdSheet(); closeSheets(); sh.hidden = false;
  $('#bdTwo').hidden = true; $('#bdOne').hidden = false; $('#bdTip').innerHTML = bdPh('กำลังหาขอบของภาพ');
  BD.seen = false; BD.src = file; BD.name = (file && file.name) || ''; BD.clean = true; BD.edit = BD.oid = null; BD.turn = BD.tone = 0; BD.lev = false; BD.here = snOn() && store_ls.get('tp-sn-here') === '1'; snSheet();
  /* the sheet closed, or another photo opened, while this one was read: nothing of this one is used */
  const me = BD.asked = {}; let cv = null; BD.cv = null;
  try { cv = await bdLoad(file); } catch (e) { if (BD.asked === me) $('#bdTip').innerHTML = bdPh('เปิดภาพนี้ไม่ได้ ใช้ภาพ JPG หรือ PNG'); return; }
  await new Promise((r) => setTimeout(r, 0)); if (BD.asked !== me) { cv.width = cv.height = 1; return; }
  BD.cv = cv; const f = bdFind(BD.cv); BD.q = f.q; BD.auto = f.auto; bdTip(); bdFit();
}
/* the canvas fits the sheet, the photo kept whole */
function bdFit() {
  const cv = $('#bdCv'), st = $('#bdStage'); if (!cv || !BD.cv) return;
  /* room around the photo, so a corner at its very edge is seen and taken whole */
  const pad = 18, maxW = Math.max(200, (st.clientWidth || 600) - 2 * pad), maxH = Math.max(220, Math.round(window.innerHeight * 0.58));
  const k = Math.min(maxW / BD.cv.width, maxH / BD.cv.height), dpr = Math.min(2, window.devicePixelRatio || 1);
  BD.view = { k, pad, w: Math.round(BD.cv.width * k), h: Math.round(BD.cv.height * k), dpr };
  const cw = BD.view.w + 2 * pad, ch = BD.view.h + 2 * pad;
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  bdDraw();
}
function bdDraw(loupe) {
  const cv = $('#bdCv'), V = BD.view; if (!cv || !V || !BD.cv || !BD.q) return;
  const c = cv.getContext('2d'); c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); c.clearRect(0, 0, V.w + 2 * V.pad, V.h + 2 * V.pad);
  c.translate(V.pad, V.pad); c.drawImage(BD.cv, 0, 0, V.w, V.h);
  const P = BD.q.map((p) => [p[0] * V.k, p[1] * V.k]);
  /* outside the board darker, the board as it is */
  c.save(); c.beginPath(); c.rect(0, 0, V.w, V.h); c.moveTo(P[0][0], P[0][1]); for (let i = 3; i >= 0; i--) c.lineTo(P[i][0], P[i][1]); c.closePath(); c.fillStyle = 'rgba(10,20,40,0.45)'; c.fill('evenodd'); c.restore();
  c.lineWidth = 2.5; c.strokeStyle = '#2F6FEB'; c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.stroke();
  P.forEach((p, i) => { c.beginPath(); c.arc(p[0], p[1], BD.drag === i ? 15 : 12, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.92)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#2F6FEB'; c.stroke(); });
  if (loupe != null && BD.drag >= 0) {
    /* the corner under the finger, three times larger, in the corner of the photo away from it */
    const p = BD.q[BD.drag], R = 58, Z = 3, right = P[BD.drag][0] < V.w / 2, top = P[BD.drag][1] > V.h / 2, cx = right ? V.w - R - 8 : R + 8, cy = top ? R + 8 : V.h - R - 8;
    const sw = (2 * R / Z) / V.k;
    c.save(); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.clip();
    c.drawImage(BD.cv, p[0] - sw / 2, p[1] - sw / 2, sw, sw, cx - R, cy - R, 2 * R, 2 * R);
    c.strokeStyle = '#E5484D'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx - 12, cy); c.lineTo(cx + 12, cy); c.moveTo(cx, cy - 12); c.lineTo(cx, cy + 12); c.stroke();
    c.restore(); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = '#FFFFFF'; c.stroke();
  }
}
function bdPointer(cv) {
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - BD.view.pad) / BD.view.k, (e.clientY - r.top - BD.view.pad) / BD.view.k]; };
  cv.addEventListener('pointerdown', (e) => {
    if (!BD.view || !BD.q) return;
    const p = at(e), lim = (e.pointerType === 'mouse' ? 22 : 40) / BD.view.k; let bi = -1, bd = Infinity;
    BD.q.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; bi = i; } });
    if (bd > lim * 1.6) return;
    BD.drag = bi; BD.off = [BD.q[bi][0] - p[0], BD.q[bi][1] - p[1]]; e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
    bdDraw(1);
  });
  cv.addEventListener('pointermove', (e) => {
    if (BD.drag < 0) return; const p = at(e);
    BD.q[BD.drag] = [clamp(p[0] + BD.off[0], 0, BD.cv.width), clamp(p[1] + BD.off[1], 0, BD.cv.height)]; e.preventDefault(); bdDraw(1);
  });
  const up = () => { if (BD.drag < 0) return; BD.drag = -1; bdDraw(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
/* the corners in order whatever way they were dragged: top left, top right, bottom right, bottom left */
function bdOrder(q) {
  const c = [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4];
  const s = q.slice().sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0]));
  let k = 0, best = Infinity; s.forEach((p, i) => { const v = p[0] + p[1]; if (v < best) { best = v; k = i; } });
  return [s[k], s[(k + 1) % 4], s[(k + 2) % 4], s[(k + 3) % 4]];
}
async function bdStraight() {
  if (!BD.cv || BD.busy) return;
  let q = bdOrder(BD.q); if (snOn() && BD.auto && !BD.edit) { q = snIn(q); BD.auto = false; }
  if (bdArea(q) < BD.cv.width * BD.cv.height * 0.01 || !bdConvex(q)) { toast('มุมทั้งสี่ซ้อนกันหรือไขว้กัน ลากให้เป็นสี่เหลี่ยมก่อน', 3500); return; }
  BD.busy = true; const FL = floatLine('กำลังดึงภาพให้ตรง');
  try {
    await new Promise((r) => setTimeout(r, 30)); if (!BD.cv) return;
    BD.q = q; BD.raw = bdWarp(BD.cv, q); BD.out = null; if (snOn()) { BD.raw = snTurn(BD.raw, BD.turn || 0); if (!BD.edit && !BD.seen) { const d = snDoc(BD.raw); BD.clean = d; BD.lev = !d; } BD.seen = true; snSheet(); }
    $('#bdOne').hidden = true; $('#bdTwo').hidden = false;
    bdPreview();
  } catch (e) { toast('ดึงภาพไม่สำเร็จ ลองปรับมุมใหม่', 3500); } finally { FL(); BD.busy = false; }
}
function bdCanvas(id) { const c = document.createElement('canvas'); c.width = id.width; c.height = id.height; c.getContext('2d').putImageData(id, 0, 0); return c; }
function bdBlob(cv, q) { return new Promise((r) => cv.toBlob(r, 'image/jpeg', q || 0.88)); }
async function bdPreview() {
  if (!BD.raw) return;
  const b = await bdBlob(bdCanvas(snShown()), 0.8);
  if (BD.prevUrl) URL.revokeObjectURL(BD.prevUrl); BD.prevUrl = URL.createObjectURL(b); $('#bdPrev').src = BD.prevUrl;
  const ai = AI.anyReady && AI.anyReady();
  $('#bdSay').innerHTML = BD.edit || BD.here ? bdPh('ภาพต้นฉบับเก็บไว้ กลับมาปรับใหม่ได้เสมอ') : bdPh('ได้หน้าใหม่ต่อจากหน้านี้ ภาพกระดานอยู่ข้างหลัง เขียนทับได้ทันที' + (ai ? ' ถ้าให้ AI อ่าน ข้อความ สมการ ตาราง และรูปจะเป็นกล่องที่แก้ได้ในตำแหน่งเดิม' : ' ให้ AI อ่านเป็นตัวพิมพ์ได้เมื่อตั้งค่า AI แล้ว'));
}

/* ----- the page ----- */
async function bdPlace(ai) {
  if (!BD.raw || BD.busy || !S.nb) return;
  const A = await getAssets(); if (!A) { toast('มุมมองนี้เพิ่มรูปไม่ได้', 3500); return; }
  BD.busy = true; const FL = floatLine(BD.edit || BD.here ? 'กำลังวางภาพ' : 'กำลังวางหน้ากระดาน');
  try {
    if (BD.edit) { if (await snReplace()) bdClose(); else toast('ภาพนี้ไม่อยู่ในหน้านี้แล้ว', 3000); return; }
    const shown = snShown(), cvShow = bdCanvas(shown), [b0, ty] = await snBlob(shown, BD.here && !!S.page), keep = await snKeep(A);
    const up = await A.upload(b0, { type: ty });
    let raw = null; if (BD.clean) { try { raw = (await A.upload(await bdBlob(bdCanvas(BD.raw), 0.82), { type: 'image/jpeg' })).id; } catch (e) { raw = null; } }
    const ar = Math.round(cvShow.height / cvShow.width * 1000) / 1000, land = ar < 0.95, [PW, PH] = pageDims(land ? { orient: 'land' } : null);
    let w = PW; if (ar * w > PH) w = Math.floor(PH / ar);
    let tb = []; try { tb = pdfInkBoxes(cvShow); } catch (e) { tb = []; }
    cvShow.width = cvShow.height = 1;
    const it = Object.assign({ id: 'i' + uid(), by: DEV, type: 'img', asset: up.id, x: Math.round((PW - w) / 2), y: 0, w, ar, lock: true, gbv: 1, bd: Object.assign({ v: 'clean' }, raw ? { raw } : {}, keep) }, tb.length ? { tb } : {});
    if (BD.here && S.page) { const pid = S.pid, w1 = Math.round(Math.min(W - 80, 620, (H - 80) / ar)), at = freeSpot(w1, ar * w1) || viewSpot(w1, ar * w1); delete it.lock; delete it.gbv; delete it.tb; Object.assign(it, { w: w1, x: Math.round(clamp(at[0], 8, Math.max(8, W - w1 - 8))), y: Math.round(clamp(at[1], 8, Math.max(8, H - ar * w1 - 8))) }); shUsed(BD.src); bdClose(); const before = clone(S.page.items || []); setItems(before.concat([it]), before); if (ai && S.pid === pid) { BD.busy = false; await bdRead(it.id); } return; }
    if (typeof planPageOk === 'function' && !planPageOk()) return; /* the free plan: no page added to a teacher's notebook */
    const pid = 'p' + uid();
    await S.store.set('pages/' + pid, Object.assign({ nb: S.nid, paper: 'blank', items: [it], rev: now() }, land ? { orient: 'land' } : {}));
    const pages = ((S.nb && S.nb.pages) || []).slice(), at = pages.indexOf(S.pid); pages.splice(at < 0 ? pages.length : at + 1, 0, pid);
    await S.store.update('notebooks/' + S.nid, { pages, updatedAt: now() });
    S.nb = Object.assign({}, S.nb, { pages });
    shUsed(BD.src); bdClose(); openPage(pid); renderPageList(); renderTitle();
    if (up.queued) toast('วางหน้ากระดานแล้ว แต่ยังส่งภาพขึ้นคลาวด์ไม่ได้ เครื่องอื่นจะเห็นเมื่อส่งสำเร็จ', 5000);
    else if (!ai) { const say = 'วางหน้ากระดานแล้ว หน้า ' + (pages.indexOf(pid) + 1) + ' เขียนทับได้เลย'; if (snOn() && AI.anyReady && AI.anyReady()) toast(say, 5000, 'อ่านเป็นตัวพิมพ์', () => bdRead(it.id)); else toast(say, 3000); }
    if (ai) {
      /* once the new page is open */
      for (let i = 0; i < 100 && !(S.pid === pid && S.pageLoaded === pid && bdItem()); i++) await new Promise((r) => setTimeout(r, 50));
      if (S.pid === pid) { BD.busy = false; await bdRead(); }
    }
  } catch (e) { toast(typeof assetErr === 'function' ? assetErr(e) : 'วางหน้ากระดานไม่สำเร็จ', 4500); }
  finally { FL(); BD.busy = false; }
}
function bdItem(id) { if (id) return snItem(id); return ((S.page && S.page.items) || []).find((x) => x && x.type === 'img' && x.bd && okAsset(x.asset)) || null; }

/* ----- the view of the board behind the page: cleaned, faint, the photo as it was, or hidden ----- */
const BD_VIEWS = [['clean', 'ชัด'], ['faint', 'จาง'], ['photo', 'ภาพถ่ายจริง'], ['off', 'ซ่อน']];
/* v given: that view; none: the next one */
function bdView(v) {
  const it = bdItem(); if (!it) return;
  const cur = it.bd.v || 'clean', list = BD_VIEWS.filter((x) => x[0] !== 'photo' || okAsset(it.bd.raw)).map((x) => x[0]);
  const next = v || list[(list.indexOf(cur) + 1) % list.length];
  const before = clone(S.page.items), items = clone(S.page.items), t = items.find((x) => x.id === it.id); t.bd = Object.assign({}, t.bd, { v: next });
  setItems(items, before);
}

/* ----- the AI reading: once, kept with the readings of the handwriting (task 8.16) ----- */
async function bdHash(blob) {
  const u = new Uint8Array(await blob.arrayBuffer()); let h = 2166136261 >>> 0, g = 5381;
  const step = Math.max(1, Math.floor(u.length / 200000));
  for (let i = 0; i < u.length; i += step) { const c = u[i]; h ^= c; h = Math.imul(h, 16777619) >>> 0; g = (Math.imul(g, 33) + c) >>> 0; }
  return u.length.toString(36) + h.toString(36) + g.toString(36);
}
async function bdMemo(h, v) {
  try {
    await flagsReady(); if (!inkOn()) return null; await need('aipages');
    if (v === undefined) return await ikBoard(h);
    await ikBoard(h, v); return v;
  } catch (e) { return null; }
}
function bdPrompt() {
  return (snOn() ? 'This is a photo of a board, a screen, a printed or handwritten sheet, or a question in a book' : 'This is a photo of a classroom board (a whiteboard, blackboard or projector screen)') + ', already straightened and cleaned. Lay it out again as an editable notebook page.\n'
    + 'Split everything written or drawn on it into blocks, in reading order (top to bottom, then left to right), and give where each block is.\n'
    + 'Kinds of block:\n'
    + '- text: words, a heading, a list, a label. Transcribe faithfully: Thai stays Thai, keep the line breaks of the board, maths inside text in $...$.\n'
    + '- eq: an equation or a derivation, one equation per line, LaTeX without $ signs. Vectors as \\vec{A} (the app draws a half arrow). \\frac, \\sqrt, subscripts, units with \\,\\mathrm{}, Thai words in \\text{}.\n'
    + '- table: a table drawn on the board, as a Markdown table (a header row, then a |---| row). Keep empty cells empty.\n'
    + '- graph: a plotted graph with axes. If the curve is a known function, write it on one line as y = ... in x; otherwise leave the block empty.\n'
    + '- fig: a drawing, sketch or diagram that is not writing. Write a short Thai caption of what it shows.\n'
    + 'Do not solve, correct or add anything. Leave out the frame of the board, the marker tray, magnets, an eraser, and anything that is not on the board.\n'
    + 'Coordinates: x0 y0 x1 y1, the box of the block on the photo, each from 0 to 1000 (x from the left edge across the width, y from the top edge down the height).\n'
    + 'Reply in exactly this format and nothing else, one block after another:\n'
    + '@@BLOCK kind x0 y0 x1 y1\n(content of the block)' + (snOn() ? '\nWhen the page holds questions or exercises for someone to answer, end with one line for each question: its subject and the numbers of its blocks (the first block is 1), figures and choices included:\n@@ASK phys|math|chem|bio|other 2 3\nNone when nothing is asked.' : '');
}
/* what the AI wrote, as blocks with a box (0..1000 of the picture each way) */
function bdParse(text) {
  const out = []; let no = 0;
  for (const s of sections(text)) {
    if (s.key === 'ASK' && snOn()) { out.push({ k: 'ask', b: [0, 0, 0, 0], t: String(s.arg || s.text || '').trim().toLowerCase().slice(0, 80) }); continue; }
    if (s.key !== 'BLOCK') continue; no++;
    const a = s.arg.split(/\s+/), kind = String(a[0] || '').toLowerCase(), n = a.slice(1, 5).map(Number);
    if (!['text', 'eq', 'table', 'graph', 'fig'].includes(kind) || n.length < 4 || n.some((v) => !isFinite(v))) continue;
    const b = [clamp(Math.min(n[0], n[2]), 0, 1000), clamp(Math.min(n[1], n[3]), 0, 1000), clamp(Math.max(n[0], n[2]), 0, 1000), clamp(Math.max(n[1], n[3]), 0, 1000)];
    if (b[2] - b[0] < 3 || b[3] - b[1] < 3) continue;
    const body = String(s.text || '').replace(/^\s*```\w*\s*$/gm, '').trim();
    if (!body && kind !== 'graph' && kind !== 'fig') continue;
    out.push({ k: kind, b, t: body.slice(0, 4000), n: no });
  }
  return out.some((x) => x.k !== 'ask') ? out.slice(0, 92) : [];
}
async function bdShot(blob) {
  const bm = await createImageBitmap(blob), k = Math.min(1, BD_AI / Math.max(bm.width, bm.height)), cv = document.createElement('canvas');
  cv.width = Math.round(bm.width * k); cv.height = Math.round(bm.height * k); const g = cv.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bm, 0, 0, cv.width, cv.height); if (bm.close) bm.close();
  const b = await bdBlob(cv, 0.86); cv.width = cv.height = 1; return b;
}
const BD_DONE = new Set();
async function bdRead(id) {
  const it = bdItem(typeof id === 'string' ? id : ''); if (!it || BD.reading) return;
  let blob = null; try { blob = await getAssetBlob(it.asset); } catch (e) { blob = null; }
  if (!blob) { toast('ยังโหลดภาพกระดานไม่ได้ ลองอีกครั้ง', 3500); return; }
  const h = await bdHash(blob), again = BD_DONE.has(h);
  let blocks = again ? null : await bdMemo(h);
  if (blocks && blocks.length) { BD_DONE.add(h); await bdLay(it, blocks, blob, true, h); return; }
  if (!needAI('read')) return;
  const lim = AI.limits ? AI.limits('read') : null; if (lim && !lim.images) { toast('แหล่ง AI ที่ตั้งไว้สำหรับอ่านลายมือไม่รับภาพ เลือกแหล่งอื่นที่เมนู หัวข้อผู้ช่วย AI', 5000); return; }
  BD.reading = true;
  const ctl = new AbortController(); let timedOut = false;
  const B = floatWait('กำลังอ่านกระดาน', ['ส่งภาพกระดานให้ AI', 'AI กำลังอ่านข้อความ สมการ ตาราง และรูป', 'วางเป็นกล่องที่แก้ได้'], () => ctl.abort(), [it.x + 40, it.y + 40, it.x + 260, it.y + 100]);
  const limit = setTimeout(() => { timedOut = true; ctl.abort(); }, 150000);
  setTimeout(() => B.step(1), 1500);
  try {
    let res;
    try { res = await AI.run('read', bdPrompt(), { images: [await bdShot(blob)], signal: ctl.signal }); }
    catch (e) { if (e && e.code === 'cancelled' && timedOut) throw { code: 'timeout' }; throw e; }
    B.step(2);
    blocks = bdParse(res && res.text);
    if (!blocks.length) { B.close(); toast('AI ไม่พบสิ่งที่อ่านได้บนกระดานนี้ ภาพกระดานยังอยู่ในหน้า เขียนทับได้', 4500); return; }
    BD_DONE.add(h); bdMemo(h, blocks);
    B.close();
    if (S.page && (S.page.items || []).some((x) => x.id === it.id)) await bdLay(bdItem(it.id), blocks, blob, false, h);
  } catch (e) { B.close(); if (!(e && e.code === 'cancelled' && !timedOut)) toast(aiErr(e), 5000); }
  finally { clearTimeout(limit); BD.reading = false; }
}
/* the blocks on the page where they were on the board; the boxes of an earlier reading of this board are replaced */
async function bdLay(it, blocks, blob, memo, h) {
  if (!it) return; const asks = snOn() ? snAsks(blocks) : [], qOf = (k) => { const i = k.n ? asks.findIndex((a) => a.n.includes(k.n)) : -1; return i < 0 ? {} : Object.assign({ snq: i + 1 }, asks[i].s ? { sns: asks[i].s } : {}); }; blocks = blocks.filter((k) => k.k !== 'ask');
  const W0 = it.w, H0 = it.w * (it.ar || 0.7), X = (v) => it.x + v / 1000 * W0, Y = (v) => it.y + v / 1000 * H0;
  const add = [], cnt = { text: 0, eq: 0, table: 0, graph: 0, fig: 0 };
  let bm = null; const pic = async () => { if (!bm) bm = await createImageBitmap(blob); return bm; };
  const A = await getAssets();
  const cut = async (b) => {
    if (!A) return null;
    const im = await pic(), p = 12, sx = Math.max(0, b[0] / 1000 * im.width - p), sy = Math.max(0, b[1] / 1000 * im.height - p), sw = Math.min(im.width - sx, (b[2] - b[0]) / 1000 * im.width + 2 * p), sh = Math.min(im.height - sy, (b[3] - b[1]) / 1000 * im.height + 2 * p);
    if (sw < 8 || sh < 8) return null;
    const cv = document.createElement('canvas'); cv.width = Math.round(sw); cv.height = Math.round(sh); const c = cv.getContext('2d'); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(im, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
    const up = await A.upload(await bdBlob(cv, 0.9), { type: 'image/jpeg' }); const ar = cv.height / cv.width; cv.width = cv.height = 1;
    return { asset: up.id, ar: Math.round(ar * 1000) / 1000, x: Math.round(it.x + sx / im.width * W0), y: Math.round(it.y + sy / im.height * H0), w: Math.max(40, Math.round(sw / im.width * W0)) };
  };
  for (const k of blocks) {
    const n0 = add.length; try {
    const x = Math.round(X(k.b[0])), y = Math.round(Y(k.b[1])), bw = X(k.b[2]) - X(k.b[0]), bh = Y(k.b[3]) - Y(k.b[1]);
    if (k.k === 'text' || k.k === 'eq') {
      const lines = k.t.split('\n').map((l) => l.trim()).filter(Boolean); if (!lines.length) continue;
      const md = k.k === 'eq' ? lines.map((l) => '$$' + l.replace(/^\$+|\$+$/g, '').replace(/^\\\[|\\\]$/g, '').trim() + '$$').join('\n') : lines.join('\n');
      const fs = Math.round(clamp(bh / lines.length * (k.k === 'eq' ? 0.5 : 0.62), 14, 48));
      add.push({ type: 'text', x, y, w: Math.round(clamp(bw * 1.15 + fs, 120, it.x + W0 - x)), md, fs }); cnt[k.k]++;
    } else if (k.k === 'table' && /\|/.test(k.t)) {
      const rows = k.t.split('\n').filter((l) => /\|/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l)).length || 1;
      add.push({ type: 'text', x, y, w: Math.round(clamp(bw, 200, it.x + W0 - x)), md: k.t.split('\n').filter((l) => /\|/.test(l)).join('\n'), fs: Math.round(clamp(bh / rows * 0.42, 13, 28)) }); cnt.table++;
    } else {
      let g = null;
      if (k.k === 'graph' && /=/.test(k.t) && flagOn('typed')) { try { await need('typed'); await loadLib('math'); g = tyGraph(k.t); } catch (e) { g = null; } }
      if (g) { add.push(Object.assign({ x, y, w: Math.round(clamp(bw, 320, 700)) }, g)); cnt.graph++; continue; }
      let c = null; try { c = await cut(k.b); } catch (e) { c = null; }
      if (c) { add.push(Object.assign({ type: 'img' }, c, k.t ? { alt: k.t.slice(0, 120) } : {})); cnt[k.k === 'graph' ? 'graph' : 'fig']++; }
    }
    } finally { if (add.length > n0) Object.assign(add[n0], qOf(k)); }
  }
  if (bm && bm.close) bm.close();
  if (!add.length || !S.page) { toast('ไม่มีสิ่งที่วางได้จากการอ่านครั้งนี้', 3500); return; }
  const pid0 = S.pid, by = snOn() && !it.lock ? await snBeside(it, add) : null; if (S.pid !== pid0) return;
  const before = clone(S.page.items || []);
  const items = before.filter((x) => x.bdk !== it.id).map((x) => (x.id === it.id ? by ? Object.assign({}, x, by, x.bd ? {} : { bd: { v: 'clean' } }) : Object.assign({}, x, { bd: Object.assign({}, x.bd, { v: 'faint' }) }) : x));
  for (const a of add) items.push(Object.assign({ id: 'i' + uid(), by: DEV, bdk: it.id }, a));
  setItems(items, before); if (snOffer(h || it.asset)) return;
  const parts = [['text', 'ข้อความ'], ['eq', 'สมการ'], ['table', 'ตาราง'], ['graph', 'กราฟ'], ['fig', 'รูป']].filter((p) => cnt[p[0]]).map((p) => p[1] + ' ' + cnt[p[0]]);
  toast('วางจากกระดานแล้ว ' + parts.join(' ') + (memo ? ' จากที่อ่านไว้แล้ว' : '') + ' แก้ได้ทุกกล่อง ภาพกระดานจางอยู่ข้างหลัง เลือกดูชัด จาง หรือภาพถ่ายจริงได้ที่แถบ หน้านี้ ในลิ้นชักหน้า', 6000);
}

/* ---------- a photo made good, put on the page and answered (owner 1 Jan 2027; part "board", after board.js; switch "photoq"; prefix sn) ----------
   Any photo, not only of a board: a question, a sheet, a book. On the device, without AI: straightened, cleaned or its light put right,
   turned, darker or lighter, on a new page or on this one; the photo as it was taken is kept with the picture (bd: o the photo, q its
   corners 0..1, t quarter turns, d how dark, c cleaned), so all of it can be changed again later. When the AI has read a photo that holds
   questions, a bar asks once whether to work them out; nothing is worked out before that. snAuto, snAgain, snLook, snSolve are also what the
   companion calls (app/palsnap.js) */
const snOn = () => flagOn('photoq');
const snItem = (id) => ((S.page && S.page.items) || []).find((x) => x && x.id === id && x.type === 'img' && okAsset(x.asset)) || null;
/* paper, a board or a screen: mostly one even, light or dark ground without a colour of its own. A photo of a thing is not */
function snDoc(id) {
  const s = id.data, n = id.width * id.height, step = Math.max(1, Math.floor(n / 20000)), C = new Map(); let grey = 0, m = 0;
  for (let i = 0; i < n; i += step) { const k = i * 4, r = s[k], g = s[k + 1], b = s[k + 2], hi = Math.max(r, g, b), lo = Math.min(r, g, b); m++; if (hi - lo < 46 + hi * 0.12) { grey++; } const L = (r * 0.299 + g * 0.587 + b * 0.114) >> 5; C.set(L, (C.get(L) || 0) + 1); }
  const top = [...C.entries()].sort((a, b) => b[1] - a[1]), two = (top[0][1] + (top[1] ? top[1][1] : 0)) / m; return grey / m > 0.72 && two > 0.5;
}
/* the light of a photo that is not a sheet: the darkest and the lightest hundredth stretched, never by much */
function snLevels(id) {
  const s = id.data, h = new Uint32Array(256); let n = 0; for (let i = 0; i < s.length; i += 28) { h[(s[i] * 0.299 + s[i + 1] * 0.587 + s[i + 2] * 0.114) | 0]++; n++; }
  let a = 0, b = 255, c = 0; while (a < 90 && (c += h[a]) < n * 0.01) a++; c = 0; while (b > 150 && (c += h[b]) < n * 0.01) b--;
  const k = Math.min(1.9, 255 / Math.max(60, b - a)), out = new ImageData(id.width, id.height), o = out.data; for (let i = 0; i < s.length; i += 4) { o[i] = (s[i] - a) * k; o[i + 1] = (s[i + 1] - a) * k; o[i + 2] = (s[i + 2] - a) * k; o[i + 3] = 255; } return out;
}
/* darker (d above 0) or lighter writing; white stays white and black black */
function snTone(id, d) {
  if (!d) return id; const g = Math.pow(2, d * 1.3), T = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) T[i] = Math.round(255 * Math.pow(i / 255, g));
  const s = id.data, out = new ImageData(id.width, id.height), o = out.data; for (let i = 0; i < s.length; i += 4) { o[i] = T[s[i]]; o[i + 1] = T[s[i + 1]]; o[i + 2] = T[s[i + 2]]; o[i + 3] = 255; } return out;
}
function snTurn(id, t) {
  t = ((t % 4) + 4) % 4; if (!t) return id; const W = id.width, H = id.height, out = t === 2 ? new ImageData(W, H) : new ImageData(H, W), a = new Uint32Array(id.data.buffer), b = new Uint32Array(out.data.buffer);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b[t === 1 ? x * H + (H - 1 - y) : t === 2 ? (H - 1 - y) * W + (W - 1 - x) : (W - 1 - x) * H + y] = a[y * W + x]; return out;
}
/* the picture as chosen in the sheet */
function snShown() { const b = BD.clean ? BD.out || (BD.out = bdClean(BD.raw)) : snOn() && BD.lev ? snLevels(BD.raw) : BD.raw; return snOn() ? snTone(b, BD.tone || 0) : b; }
const snQ = () => (BD.cv && BD.q ? BD.q.map((p) => [Math.round(p[0] / BD.cv.width * 1e4) / 1e4, Math.round(p[1] / BD.cv.height * 1e4) / 1e4]) : null);
/* a cleaned sheet among other things of the page has no white of its own: the paper shows through (owner 31 Dec 2026). On dark paper it keeps its white */
async function snBlob(id, loose) {
  if (!snOn() || !loose || !BD.clean || darkBg(curBg())) return [await bdBlob(bdCanvas(id), 0.88), 'image/jpeg'];
  const s = id.data, out = new ImageData(id.width, id.height), o = out.data; for (let i = 0; i < s.length; i += 4) { const lo = Math.min(s[i], s[i + 1], s[i + 2]), a = 255 - lo; if (a < 6) continue; o[i] = (s[i] - lo) * 255 / a; o[i + 1] = (s[i + 1] - lo) * 255 / a; o[i + 2] = (s[i + 2] - lo) * 255 / a; o[i + 3] = a; }
  const b = await new Promise((r) => bdCanvas(out).toBlob(r, 'image/png')); return b && b.size < 3e6 ? [b, 'image/png'] : [await bdBlob(bdCanvas(id), 0.88), 'image/jpeg'];
}
/* what goes along with the picture, so that it can be changed again */
async function snKeep(A) { if (!snOn() || !BD.cv) return {}; let o = BD.oid || null; if (!o) { try { o = (await A.upload(await bdBlob(BD.cv, 0.84), { type: 'image/jpeg', soon: true })).id; } catch (e) { o = null; } } return Object.assign({ c: BD.clean ? 1 : 0, l: BD.lev ? 1 : 0, t: BD.turn || 0, d: BD.tone || 0 }, o ? { o, q: snQ() } : {}); }
/* the photo of a picture that is on the page, in BD as it was set (the sheet, or work without it) */
async function snLoad(it) {
  const b = it.bd || {}, src = okAsset(b.o) ? b.o : okAsset(b.raw) ? b.raw : it.asset, blob = await getAssetBlob(src); if (!blob) throw { code: 'network' };
  BD.src = null; BD.oid = okAsset(b.o) ? b.o : null; BD.cv = await bdLoad(blob); const W = BD.cv.width, H = BD.cv.height;
  BD.q = okAsset(b.o) && Array.isArray(b.q) && b.q.length === 4 ? b.q.map((p) => [clamp(+p[0] || 0, 0, 1) * W, clamp(+p[1] || 0, 0, 1) * H]) : [[0, 0], [W, 0], [W, H], [0, H]]; BD.auto = false; BD.turn = (+b.t || 0) % 4; BD.tone = clamp(+b.d || 0, -1, 1); BD.clean = okAsset(b.o) || okAsset(b.raw) ? b.c !== 0 : false; BD.lev = !!b.l; BD.edit = it.id; BD.out = BD.raw = null;
}
/* the sheet again for a picture of the page */
async function snAgain(id) {
  const it = snItem(id); if (!it || BD.busy || pageLock()) return false; const sh = bdSheet(); closeSheets(); sh.hidden = false; $('#bdTwo').hidden = true; $('#bdOne').hidden = false; $('#bdTip').innerHTML = bdPh('กำลังเปิดภาพ');
  try { await snLoad(it); } catch (e) { $('#bdTip').innerHTML = bdPh('ยังโหลดภาพนี้ไม่ได้ ลองอีกครั้ง'); return false; } snSheet(); bdTip(); bdFit(); return true;
}
/* the changed picture in the place of the one that is there: one step of undo, as wide as before */
async function snReplace() {
  const A = await getAssets(), it = snItem(BD.edit); if (!A || !it) return false; const pid = S.pid, was = it.bd || {}, raw0 = BD.raw, shown = snShown(), cv = bdCanvas(shown), [b0, ty] = await snBlob(shown, !it.lock), up = await A.upload(b0, { type: ty, soon: true }); let raw = null;
  try { raw = (await A.upload(await bdBlob(bdCanvas(raw0), 0.82), { type: 'image/jpeg', soon: true })).id; } catch (e) { raw = null; } const keep = await snKeep(A), ar = Math.round(cv.height / cv.width * 1000) / 1000; let tb = []; if (it.lock) { try { tb = pdfInkBoxes(cv); } catch (e) { tb = []; } } cv.width = cv.height = 1;
  if (S.pid !== pid || !snItem(BD.edit)) return false; const before = clone(S.page.items), items = clone(before), x = items.find((q) => q.id === it.id); delete x.tb; Object.assign(x, { asset: up.id, ar, bd: Object.assign({}, was, { v: was.v && was.v !== 'photo' ? was.v : 'clean' }, raw ? { raw } : {}, keep) }, tb.length ? { tb } : {}); delete x.url;
  if (ar * x.w > H - 8 && !it.lock) x.w = Math.floor((H - 8) / ar); if (!it.lock) x.y = Math.max(0, Math.min(x.y, H - ar * x.w)); setItems(items, before); return true;
}
/* made good by itself: its edges found, straight, clean or its light put right, or only what was asked (o: turn, tone, clean) */
async function snAuto(id, o) {
  const it = snItem(id); if (!it || BD.busy || it.pdf) return ''; o = o || {}; BD.busy = true; const FL = floatLine('กำลังปรับภาพ'); let did = [];
  try {
    await snLoad(it); await new Promise((r) => setTimeout(r, 30)); const fresh = !okAsset((it.bd || {}).o), q0 = JSON.stringify(BD.q);
    if (!o.only) { const f = bdFind(BD.cv); if (f.auto && fresh) { BD.q = snIn(f.q); if (snOff(f.q, BD.cv) > 0.02) did.push('straight'); } }
    BD.raw = snTurn(bdWarp(BD.cv, bdOrder(BD.q)), BD.turn); if (o.turn) { BD.raw = snTurn(BD.raw, o.turn); BD.turn = (BD.turn + o.turn + 4) % 4; did.push('turn'); }
    if (o.tone) { BD.tone = clamp(BD.tone + o.tone, -1, 1); did.push('tone'); } if (o.clean || !o.only) { const doc = snDoc(BD.raw); BD.clean = doc; BD.lev = !doc; did.push(doc ? 'clean' : 'light'); } if (o.plain) { BD.clean = BD.lev = false; BD.tone = 0; BD.q = JSON.parse(q0); did = ['plain']; }
    return (await snReplace()) ? did.join(' ') : '';
  } finally { FL(); BD.busy = false; BD.cv = null; BD.raw = BD.out = null; BD.edit = null; }
}
/* corners the app found itself: a hair inside them, so no edge of the table is left on the picture */
const snIn = (q) => { const o = bdOrder(q), c = [0, 1].map((k) => o.reduce((s, p) => s + p[k], 0) / 4); return o.map((p) => [p[0] + (c[0] - p[0]) * 0.022, p[1] + (c[1] - p[1]) * 0.022]); };
/* what was read from a picture that stands among other things of the page goes beside it, in a column, never on top of it */
async function snBeside(it, add) {
  const gap = 24, pw = Math.round(Math.min(it.w, W * 0.42)), px = Math.round(clamp(it.x, 12, W - pw - 12)), left = px + pw / 2 > W / 2, cw = Math.round(left ? px - gap - 12 : W - px - pw - gap - 12), x = left ? 12 : px + pw + gap, put = async (fs) => { let y = 0; const P = []; for (const a of add) { const w = a.type === 'text' ? cw : Math.min(cw, a.w || cw), h = a.type === 'text' ? (await measureMd(a.md, w, fs)) + 8 : a.type === 'img' ? w * (a.ar || 0.7) : w * 0.75; P.push([w, y, h]); y += h + 12; } return { P, h: y }; };
  let fs = 22, r = await put(fs); while (r.h > H - 48 && fs > 13) { fs -= 3; r = await put(fs); } const y0 = Math.round(clamp(it.y, 12, Math.max(12, H - r.h - 12))); add.forEach((a, i) => { a.x = x; a.y = Math.round(y0 + r.P[i][1]); a.w = Math.round(r.P[i][0]); if (a.type === 'text') a.fs = fs; }); return { x: px, w: pw };
}
/* how far the corners are from those of the whole photo, as a share of its size */
const snOff = (q, cv) => { const W = cv.width, H = cv.height, o = bdOrder(q), c = [[0, 0], [W, 0], [W, H], [0, H]]; return Math.max(...o.map((p, i) => Math.max(Math.abs(p[0] - c[i][0]) / W, Math.abs(p[1] - c[i][1]) / H))); };
/* what would make this photo better, measured here: dark, uneven light, blurred, slanted, small */
async function snLook(id) {
  const it = snItem(id); if (!it) return null; const blob = await getAssetBlob(it.asset); if (!blob) return null; const cv = await bdLoad(blob), L = [], k = Math.min(1, 900 / Math.max(cv.width, cv.height)), c = document.createElement('canvas'); c.width = Math.max(8, Math.round(cv.width * k)); c.height = Math.max(8, Math.round(cv.height * k)); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0, c.width, c.height);
  const id0 = x.getImageData(0, 0, c.width, c.height), s = id0.data, W1 = c.width, H1 = c.height, g = new Float32Array(W1 * H1); let sum = 0; for (let i = 0; i < g.length; i++) { g[i] = s[i * 4] * 0.299 + s[i * 4 + 1] * 0.587 + s[i * 4 + 2] * 0.114; sum += g[i]; }
  const doc = snDoc(id0), mean = sum / g.length, cells = []; for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) { const v = []; for (let yy = Math.floor(a * H1 / 6); yy < (a + 1) * H1 / 6 - 1; yy += 5) for (let xx = Math.floor(b * W1 / 6); xx < (b + 1) * W1 / 6 - 1; xx += 5) v.push(g[yy * W1 + xx]); v.sort((p, q) => p - q); cells.push(v[Math.floor(v.length * 0.8)]); } cells.sort((p, q) => p - q);
  /* sharpness: the steepest thousandth of the steps between neighbours, against the range of the picture */
  const st = []; for (let i = 1; i < g.length; i += 3) st.push(Math.abs(g[i] - g[i - 1])); st.sort((p, q) => p - q); const edge = st[Math.floor(st.length * 0.997)], R = g.slice().sort(), span = Math.max(20, R[Math.floor(R.length * 0.995)] - R[Math.floor(R.length * 0.005)]);
  const f = bdFind(cv), off = f.auto ? snOff(f.q, cv) : 0; if (off > 0.04 && !(it.bd && it.bd.o)) L.push('slant'); if (doc && cells[33] - cells[2] > 34) L.push('shade'); if (mean < 82 && !(doc && mean < 60)) L.push('dark'); if (edge / span < 0.16) L.push('blur'); if (Math.max(cv.width, cv.height) < 700) L.push('small'); cv.width = cv.height = c.width = c.height = 1; return { doc, L };
}

/* ----- the questions in it ----- */
const SN_ASK = /จงหา|จงคำนวณ|จงแสดง|จงพิสูจน์|จงอธิบาย|จงเขียน|จงแก้|ให้หา|คำนวณหา|เท่ากับเท่าใด|เท่าไร|เท่าใด|กี่(?:เมตร|วินาที|นิวตัน|จูล|คน|บาท|วิธี|กรัม|โมล)|ข้อใด|ข้อความใด|เพราะเหตุใด|\?\s*$|\b(?:find|calculate|determine|what is|how (?:many|much|far|long)|prove|solve|which of)\b/im;
/* blocks as read → [{ n: the numbers of its blocks, s: subject }] ; from the AI, else by the words of a question */
function snAsks(blocks) {
  const A = blocks.filter((b) => b.k === 'ask').map((b) => { const m = String(b.t).split(/\s+/), s = /^[a-z]+$/.test(m[0]) ? m.shift() : ''; return { s, n: m.map(Number).filter((v) => v > 0) }; }).filter((a) => a.n.length); if (A.length) return A.slice(0, 12);
  return blocks.filter((b) => b.k === 'text' && SN_ASK.test(b.t)).map((b) => ({ s: '', n: [b.n] })).slice(0, 12);
}
const SNQ = { L: [], pid: null, told: new Set() };
/* the questions of this page, from what was read and is still there, with the words as they stand now (a corrected word counts) */
function snQs() { const its = (S.page && S.page.items) || [], by = new Map(); for (const x of its) if (x.snq) { const k = x.bdk + '|' + x.snq; if (!by.has(k)) by.set(k, []); by.get(k).push(x); } return [...by.entries()].map(([k, L]) => ({ k, it: L[L.length - 1], ids: L.map((x) => x.id), s: L[0].sns || '', q: L.map((x) => x.md || (x.alt ? '[รูป ' + x.alt + ']' : '')).filter(Boolean).join('\n') })).filter((q) => q.q.trim()); }
function snOffer(h) {
  const Q = snQs(); if (!snOn() || !Q.length || S.present || S.show || SNQ.told.has(h)) return false; SNQ.told.add(h);
  const msg = tr('อ่านภาพแล้ว พบโจทย์ ' + Q.length + '\u00a0ข้อ ให้เฉลยไหม', 'The photo is read. ' + Q.length + (Q.length > 1 ? ' questions' : ' question') + ' found. Work ' + (Q.length > 1 ? 'them' : 'it') + ' out?'); laBar(msg, tr('เฉลยเลย', 'Yes, please'), () => snSolve());
  const off = () => { document.removeEventListener('pointerdown', dn, true); clearTimeout(t); if ($('#laMsg').textContent === msg) laBar(null); }, dn = (e) => { if (!e.target.closest('#laBar') && e.target.closest('#viewport')) off(); }, t = setTimeout(off, 30000); setTimeout(() => document.addEventListener('pointerdown', dn, true), 600); return true;
}
/* the questions with their working. One is begun at once (it was asked for), of several each has its button */
function snSolve(only) {
  const Q = snQs().filter((q) => !only || q.ids.includes(only)); if (!Q.length) return 0; bdStyle(); let sh = $('#snSheet'); if (!sh) { sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'snSheet'; document.body.appendChild(sh); sh.addEventListener('click', (e) => { if (e.target === sh) sh.hidden = true; }); }
  sh.innerHTML = '<div class="panel wide" role="dialog" aria-label="เฉลยโจทย์จากภาพ"><div class="histtop"><h2>เฉลยโจทย์จากภาพ</h2><button class="btn" id="bSnClose" type="button">ปิด</button></div><div class="note">' + bdPh('โจทย์อ่านผิดตรงไหน แก้ที่กล่องข้อความบนหน้าก่อน แล้วเฉลยใหม่ได้ วางลงหน้าแล้วแก้ทุกบรรทัดได้') + '</div><div id="snList"></div></div>';
  closeSheets(); sh.hidden = false; $('#bSnClose').onclick = () => { sh.hidden = true; };
  Q.forEach((x, i) => {
    const d = document.createElement('div'); d.className = 'snq'; d.innerHTML = '<div class="snt">' + mdToHtml(x.q) + '</div>'; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn solid'; b.textContent = Q.length > 1 ? tr('เฉลยข้อที่ ' + (i + 1), 'Work out question ' + (i + 1)) : 'เฉลยข้อนี้'; d.appendChild(b); $('#snList').appendChild(d); typeset(d);
    const q = { id: 'sn' + uid(), q: x.q.slice(0, 6000), c: [], e: '', mode: 'work' }; if (/^(?:phys|math|chem|bio|other)$/.test(x.s)) q.subj = x.s;
    b.onclick = () => { if (!needAI('gen')) return; b.hidden = true; showSolution(q, x.it.id, d, { mine: true, done: () => { sh.hidden = true; } }).then(() => { if (!d.querySelector('.solsteps')) b.hidden = false; }); }; if (Q.length === 1 && AI.ready('gen')) b.click();
  }); return Q.length;
}

/* ----- what the sheet has more ----- */
function snSheet() {
  const on = snOn(); $('#bdMore').hidden = !on; $('#bdCleanChk').checked = BD.clean; $('#bdTone').value = Math.round((BD.tone || 0) * 100); const ed = !!BD.edit; $('#bdWhere').hidden = ed || !on; $('#bBdAI').hidden = ed; $('#bBdPage').textContent = ed ? 'ใช้ภาพนี้' : BD.here ? 'วางในหน้านี้' : 'วางเป็นหน้าใหม่';
  for (const b of $('#bdWhere').querySelectorAll('button')) b.setAttribute('aria-pressed', (b.dataset.v === 'here') === !!BD.here ? 'true' : 'false');
}
function snWire() {
  $('#bBdTurn').onclick = () => { if (BD.busy || !BD.raw) return; BD.raw = snTurn(BD.raw, 1); BD.out = null; BD.turn = ((BD.turn || 0) + 1) % 4; bdPreview(); };
  $('#bdTone').oninput = (e) => { BD.tone = clamp(+e.target.value / 100, -1, 1); clearTimeout(snWire.t); snWire.t = setTimeout(() => { if (BD.raw) bdPreview(); }, 120); };
  for (const b of $('#bdWhere').querySelectorAll('button')) b.onclick = () => { BD.here = b.dataset.v === 'here'; store_ls.set('tp-sn-here', BD.here ? '1' : ''); snSheet(); };
}

