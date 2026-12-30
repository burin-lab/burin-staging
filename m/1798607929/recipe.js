/* BURIN part: recipe (loaded when first used) */
/* Pictures from a recipe (task 3.7, the part m/recipe.js, switched off with "recipe" in flags.json).
   A picture is a short recipe (JSON, a few KB at most): parts made of a few general shapes (ball, rounded box,
   cylinder, cone, ring, tube along points, a profile turned round an axis, an outline pushed into depth, joined
   smoothly or carved out of each other), each with a place, a turn, a material and a colour, the sky, the camera,
   and labels pinned to parts. The device turns it ONCE into triangle meshes (rcmesh.js: a part alone straight from
   its shape; parts joined or carved from their distance function, in pieces of a few ms so the page never stands
   still) and draws those with ordinary light WebGL (rcdraw.js: three small programs for every recipe, a shadow map,
   the light from around worked out once for every point). Marching a ray through 20 to 40 parts for every pixel,
   which this file did before 24 Dec 2026, was never answered by the chip of the owner's iPad Air 3.
   The chip is given one picture at a time and the next only when that one is known to be done (rcPoll; never by
   the clock after a draw call): while it turns, a picture sized to what this chip does in a frame; when nothing is
   touched, the light from around and one picture at full size. Why the chip was left, if it was, is kept (rcWhy).
   A finger, pen or mouse turns it; the Thai labels follow their parts because the app knows where every part is
   (the same shapes as distance functions in JavaScript: rcPartJS, rcMapJS, rcMarchJS for labels and picking).
   Only pictures on screen are drawn. No WebGL, or a chip that does not answer: the same meshes drawn in JavaScript
   (rcSoft). A lost context: a new one once, then JavaScript.
   rcCheck(text or object) gives { r, warn } or { err }; rcView(host, recipe) makes a picture that turns;
   rcPrompt(words), what the AI is asked, is in rcdemo.js. */
const RC_SHAPES = { ball: 1, box: 1, cyl: 1, cone: 1, torus: 1, tube: 1, lathe: 1, slab: 1 };
const RC_MATS = ['matte', 'gloss', 'metal', 'glass', 'liquid', 'skin', 'cloth', 'wood', 'stone', 'glow'];
const RC_SEE = { glass: 1, liquid: 1 };
const RC_MAXP = 40, RC_MAXL = 12, RC_MAXB = 16000;
/* the sky: [top, horizon, ground, light colour, light direction, the light around, floor, the sky's light in the still, the lamp's size, how much the floor darkens away from the scene] */
const RC_SKY = {
  studio: ['#bcc4d0', '#e3e6ec', '#8d8f96', [1.55, 1.5, 1.42], [0.55, 0.8, 0.45], 0.62, '#e6e2dc', 0.72, 0.14, 0.4],
  day: ['#4f8fe0', '#cfe3f7', '#7d7a6e', [1.7, 1.6, 1.45], [0.5, 0.75, 0.35], 0.55, '#cbbf9e', 0.9, 0.05],
  dusk: ['#3c3d6e', '#f0a060', '#4a3a36', [1.7, 1.15, 0.8], [-0.6, 0.35, 0.55], 0.45, '#6e5a4a', 1, 0.07],
  night: ['#0d1424', '#2a3550', '#15161a', [0.75, 0.85, 1.15], [0.4, 0.7, 0.3], 0.35, '#2b2e36', 2.5, 0.12, 0.3]
};
const RC_SYMS = /[\u2190-\u21ff\u27f0-\u27ff\u2900-\u297f\u2b00-\u2bff\u2600-\u27bf\ufe0f\u200b]|[\ud83c-\ud83e][\udc00-\udfff]/g;
/* px: the pixels of a picture while it turns; it grows only when the chip was seen to be early. ms: the chip's time for it */
const RC = { pt: 1 /* patience with the chip: tests of the picture raise it */, lost: 0, views: [], raf: 0, cache: new Map(), px: 2.6e5, hot: [], ms: 12, busy: 0, dn: 0, bad: 0, gpu: '', gen: 0 };

/* ----- the recipe ----- */
function rcN(x, lo, hi, d) { x = typeof x === 'string' ? parseFloat(x) : x; return typeof x === 'number' && isFinite(x) ? Math.round(Math.min(hi, Math.max(lo, x)) * 1000) / 1000 : d; }
function rcVec(a, n, lo, hi, d) { const o = []; for (let i = 0; i < n; i++) o.push(rcN(Array.isArray(a) ? a[i] : null, lo, hi, d[i])); return o; }
function rcCol(c) {
  if (typeof c !== 'string') return null; c = c.trim();
  let m = /^#?([0-9a-f]{6})$/i.exec(c); if (m) return '#' + m[1].toLowerCase();
  m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c); return m ? ('#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toLowerCase() : null;
}
function rcText(t, n) { return String(t == null ? '' : t).replace(/[\u0000-\u001f<>]/g, '').replace(RC_SYMS, '').replace(/\s+/g, ' ').trim().slice(0, n); }
function rcPts(a, n0, n1, dim, lo, hi) {
  if (!Array.isArray(a)) return null; const o = [];
  for (const q of a.slice(0, n1)) { if (!Array.isArray(q)) continue; o.push(rcVec(q, dim, lo, hi, dim === 3 ? [0, 0, 0] : [0, 0])); }
  return o.length >= n0 ? o : null;
}
function rcCheck(src) {
  let o = src; const warn = [];
  if (typeof o === 'string') {
    if (o.length > RC_MAXB) return { err: 'สูตรยาวเกินไป' };
    const a = o.indexOf('{'), b = o.lastIndexOf('}');
    if (a < 0 || b < a) return { err: 'ไม่พบสูตรภาพในคำตอบ' };
    try { o = JSON.parse(o.slice(a, b + 1)); } catch (e) { return { err: 'อ่านสูตรภาพไม่ได้' }; }
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { err: 'ไม่พบสูตรภาพในคำตอบ' };
  const r = { v: 1, t: rcText(o.t, 60), sky: RC_SKY[o.sky] ? o.sky : 'studio', p: [], l: [] };
  if (o.floor === 0 || o.floor === false || o.floor === 'none') r.floor = 0; else if (rcCol(o.floor)) r.floor = rcCol(o.floor);
  if (Array.isArray(o.cam)) r.cam = [rcN(o.cam[0], -360, 360, 30), rcN(o.cam[1], -10, 85, 18), rcN(o.cam[2], 0, 80, 0)];
  const ids = {}, list = Array.isArray(o.p) ? o.p : [];
  if (list.length > RC_MAXP) warn.push('ชิ้นส่วนเกิน ' + RC_MAXP + ' ชิ้น ใช้เฉพาะ ' + RC_MAXP + ' ชิ้นแรก');
  for (const q of list.slice(0, RC_MAXP)) {
    if (!q || !RC_SHAPES[q.s]) { warn.push('ข้ามรูปทรงที่ไม่รู้จัก ' + rcText(q && q.s, 12)); continue; }
    const p = { s: q.s };
    const id = typeof q.id === 'string' ? q.id.replace(/[^\w-]/g, '').slice(0, 24) : '';
    if (id && !ids[id]) { p.id = id; ids[id] = 1; }
    p.at = rcVec(q.at, 3, -20, 20, [0, 0, 0]);
    if (Array.isArray(q.rot) && q.rot.some((x) => rcN(x, -360, 360, 0))) p.rot = rcVec(q.rot, 3, -360, 360, [0, 0, 0]);
    p.m = RC_MATS.indexOf(q.m) >= 0 ? q.m : 'matte';
    const c = rcCol(q.c); if (c) p.c = c;
    let ok = true;
    if (q.s === 'ball') { p.r = Array.isArray(q.r) ? rcVec(q.r, 3, 0.01, 20, [0.5, 0.5, 0.5]) : rcN(q.r, 0.01, 20, 0.5); }
    else if (q.s === 'box') { p.size = rcVec(q.size, 3, 0.01, 40, [1, 1, 1]); const rd = rcN(q.rd, 0, 5, 0); if (rd) p.rd = Math.min(rd, Math.min.apply(null, p.size) / 2); }
    else if (q.s === 'cyl') { p.r = rcN(q.r, 0.005, 20, 0.5); p.h = rcN(q.h, 0.005, 40, 1); const rd = rcN(q.rd, 0, 5, 0); if (rd) p.rd = Math.min(rd, p.r, p.h / 2); }
    else if (q.s === 'cone') { p.r = rcN(q.r, 0, 20, 0.5); p.r2 = rcN(q.r2, 0, 20, 0); p.h = rcN(q.h, 0.005, 40, 1); if (!p.r && !p.r2) p.r = 0.01; }
    else if (q.s === 'torus') { p.R = rcN(q.R, 0.01, 20, 1); p.r = rcN(q.r, 0.003, 10, 0.2); }
    else if (q.s === 'tube') { p.pts = rcPts(q.pts, 2, 8, 3, -20, 20); p.r = rcN(q.r, 0.003, 10, 0.1); const r2 = rcN(q.r2, 0.003, 10, p.r); if (r2 !== p.r) p.r2 = r2; ok = !!p.pts; }
    else if (q.s === 'lathe') { p.pts = rcPts(q.pts, 2, 12, 2, -20, 20); if (p.pts) p.pts.forEach((v) => { v[0] = Math.max(0, v[0]); }); const th = rcN(q.th, 0, 2, 0); if (th) p.th = th; ok = !!p.pts; }
    else if (q.s === 'slab') { p.pts = rcPts(q.pts, 3, 12, 2, -20, 20); p.d = rcN(q.d, 0.005, 20, 0.2); const rd = rcN(q.rd, 0, 2, 0); if (rd) p.rd = Math.min(rd, p.d / 2); ok = !!p.pts; }
    if (!ok) { warn.push('ข้ามชิ้นที่จุดไม่ครบ ' + (p.id || q.s)); continue; }
    if (r.p.length) { if (q.cut) p.cut = 1; const k = rcN(q.k, 0, 2, 0); if (k) p.k = k; }
    r.p.push(p);
  }
  if (!r.p.length) return { err: 'สูตรไม่มีชิ้นส่วนที่วาดได้' };
  const ls = Array.isArray(o.l) ? o.l : [];
  for (const q of ls) {
    if (r.l.length >= RC_MAXL) { warn.push('ป้ายเกิน ' + RC_MAXL + ' ป้าย'); break; }
    const t = rcText(q && q.t, 40); if (!t) continue;
    const L = { t };
    if (q.on && ids[q.on]) L.on = String(q.on); else if (Array.isArray(q.at)) L.at = rcVec(q.at, 3, -20, 20, [0, 0, 0]); else { warn.push('ป้าย ' + t + ' ไม่บอกว่าชี้ที่ไหน'); continue; }
    if (q.side === 'l' || q.side === 'r') L.side = q.side;
    r.l.push(L);
  }
  return { r, warn };
}
function rcKey(r) { return JSON.stringify(r); }


/* ----- geometry the shader and the JavaScript both use ----- */
function rcRot(rot) {
  if (!rot) return null;
  const [a, b, c] = rot.map((x) => x * Math.PI / 180), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  /* R = Rz * Ry * Rx; the part's own space is R^T (p - at) */
  const R = [[cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa], [sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa], [-sb, cb * sa, cb * ca]];
  return [[R[0][0], R[1][0], R[2][0]], [R[0][1], R[1][1], R[2][1]], [R[0][2], R[1][2], R[2][2]]];
}
function rcMul(M, v) { return [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]]; }
function rcTr(M) { return [[M[0][0], M[1][0], M[2][0]], [M[0][1], M[1][1], M[2][1]], [M[0][2], M[1][2], M[2][2]]]; }
/* how far a part reaches from its place, and the middle of what it shows (for its label) */
function rcReach(p) {
  const L = (a) => Math.hypot.apply(null, a);
  if (p.s === 'ball') return Array.isArray(p.r) ? Math.max.apply(null, p.r) : p.r;
  if (p.s === 'box') return L(p.size) / 2;
  if (p.s === 'cyl') return Math.hypot(p.r, p.h / 2);
  if (p.s === 'cone') return Math.hypot(Math.max(p.r, p.r2), p.h / 2);
  if (p.s === 'torus') return p.R + p.r;
  if (p.s === 'tube') return Math.max.apply(null, p.pts.map(L)) + Math.max(p.r, p.r2 || p.r);
  if (p.s === 'lathe') return Math.max.apply(null, p.pts.map(L)) + (p.th || 0);
  return Math.max.apply(null, p.pts.map(L)) + p.d / 2 + 0.01;
}
function rcMid(p) {
  let c = [0, 0, 0];
  if (p.s === 'lathe') { const ys = p.pts.map((v) => v[1]); c = [0, (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2, 0]; }
  else if (p.s === 'tube') c = p.pts[Math.floor((p.pts.length - 1) / 2)].slice();
  else if (p.s === 'slab') { const n = p.pts.length; c = [p.pts.reduce((s, v) => s + v[0], 0) / n, p.pts.reduce((s, v) => s + v[1], 0) / n, 0]; }
  const R = rcRot(p.rot); if (R) c = rcMul(rcTr(R), c);
  return [p.at[0] + c[0], p.at[1] + c[1], p.at[2] + c[2]];
}
/* the parts in groups: a part with k or cut joins the group of the part before it */
function rcGroups(r) {
  const G = [];
  r.p.forEach((p, i) => { if ((p.k || p.cut) && G.length) G[G.length - 1].push(i); else G.push([i]); });
  return G.map((g) => {
    const c = r.p[g[0]].at; let R = 0;
    g.forEach((i) => { const p = r.p[i]; if (!p.cut) R = Math.max(R, Math.hypot(p.at[0] - c[0], p.at[1] - c[1], p.at[2] - c[2]) + rcReach(p) + (p.k || 0)); });
    return { ids: g, c, R };
  });
}
/* the box a part fills in the scene (corners of its own box, turned) */
function rcAabb(p) {
  const P = p.pts, mm = (f, i) => f.apply(null, P.map((v) => v[i])), g = p.s === 'tube' ? Math.max(p.r, p.r2 || p.r) : p.th || 0, m = p.s === 'cone' ? Math.max(p.r, p.r2) : p.s === 'torus' ? p.R + p.r : p.r;
  let hi = p.s === 'ball' ? (Array.isArray(p.r) ? p.r : [m, m, m]) : p.s === 'box' ? p.size.map((x) => x / 2) : [m, p.s === 'torus' ? p.r : p.h / 2, m], lo = hi.map((x) => -x);
  if (p.s === 'lathe') { const w = mm(Math.max, 0) + g; lo = [-w, mm(Math.min, 1) - g, -w]; hi = [w, mm(Math.max, 1) + g, w]; }
  else if (P) { lo = [mm(Math.min, 0) - g, mm(Math.min, 1) - g, p.s === 'tube' ? mm(Math.min, 2) - g : -p.d / 2]; hi = [mm(Math.max, 0) + g, mm(Math.max, 1) + g, p.s === 'tube' ? mm(Math.max, 2) + g : p.d / 2]; }
  const R = rcRot(p.rot), T = R ? rcTr(R) : null, out = [];
  for (let i = 0; i < 8; i++) { let c = [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]; if (T) c = rcMul(T, c); out.push([c[0] + p.at[0], c[1] + p.at[1], c[2] + p.at[2]]); }
  return out;
}
function rcBounds(r) {
  /* the box of what shows: the camera aims at it and fits it, the lamp and the shadow map are sized by its sphere */
  const pts = []; let k = 0; r.p.forEach((p) => { if (!p.cut) pts.push.apply(pts, rcAabb(p)); k = Math.max(k, p.k || 0); });
  const a = [0, 1, 2].map((i) => Math.min.apply(null, pts.map((v) => v[i]))), b = [0, 1, 2].map((i) => Math.max.apply(null, pts.map((v) => v[i])));
  if (r.floor !== 0) a[1] = Math.max(a[1], 0);
  const corners = [], fc = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], fr = Math.max(0.3, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2);
  for (let i = 0; i < 8; i++) corners.push([i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]);
  return { c: fc, R: fr + k + 0.2, fc, corners, fr };
}
function rcLin(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.pow(x / 255, 2.2)); }
const RC_TINT = { matte: '#b9b2a6', gloss: '#e9e6e0', metal: '#c8ccd2', glass: '#eef6ff', liquid: '#7fb6f0', skin: '#e8a890', cloth: '#7d8fb0', wood: '#a0703f', stone: '#8f8a83', glow: '#ffb24a' };

/* a tube's radius at each of its points: from r to r2 along its length */
function rcTubeR(p) {
  const r2 = p.r2 == null ? p.r : p.r2, P = p.pts, acc = [0]; let L = 0;
  for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); acc.push(L); }
  return acc.map((x) => p.r + (r2 - p.r) * (L ? x / L : 0));
}
function rcLathePts(p) { const a = p.pts; return p.th ? a : [[0, a[0][1]]].concat(a, [[0, a[a.length - 1][1]]]); }

/* ----- the camera ----- */
function rcCam(v) {
  const y = v.yaw * Math.PI / 180, x = v.pitch * Math.PI / 180, T = v.tgt;
  const ro = [T[0] + v.dist * Math.cos(x) * Math.sin(y), T[1] + v.dist * Math.sin(x), T[2] + v.dist * Math.cos(x) * Math.cos(y)];
  const ww = [T[0] - ro[0], T[1] - ro[1], T[2] - ro[2]], wl = Math.hypot(ww[0], ww[1], ww[2]); ww[0] /= wl; ww[1] /= wl; ww[2] /= wl;
  const uu = [-ww[2], 0, ww[0]], ul = Math.hypot(uu[0], uu[2]) || 1; uu[0] /= ul; uu[2] /= ul;
  const vv = [uu[1] * ww[2] - uu[2] * ww[1], uu[2] * ww[0] - uu[0] * ww[2], uu[0] * ww[1] - uu[1] * ww[0]];
  return { ro, uu, vv, ww, fl: 2.2 };
}
/* a point of the scene on the picture, in the picture's pixels (top left 0,0); null behind the camera */
function rcProject(C, P, W, H) {
  const d = [P[0] - C.ro[0], P[1] - C.ro[1], P[2] - C.ro[2]], z = d[0] * C.ww[0] + d[1] * C.ww[1] + d[2] * C.ww[2];
  if (z < 0.05) return null;
  const x = (d[0] * C.uu[0] + d[1] * C.uu[1] + d[2] * C.uu[2]) / z * C.fl, y = (d[0] * C.vv[0] + d[1] * C.vv[1] + d[2] * C.vv[2]) / z * C.fl;
  return [(x * H + W) / 2, H - (y * H + H) / 2, z];
}

/* ----- the same shapes in JavaScript: where labels point, and a still where there is no WebGL ----- */
/* the distance to an outline (inside is negative: closed) or to a line of points (open), with its numbers laid out flat */
function rcPolyFn(pts, open) {
  const n = pts.length, m = open ? n - 1 : n, X = new Float64Array(m), Y = new Float64Array(m), EX = new Float64Array(m), EY = new Float64Array(m), IL = new Float64Array(m), YJ = new Float64Array(m);
  for (let i = 0; i < m; i++) { const a = pts[open ? i : i], b = pts[open ? i + 1 : (i + n - 1) % n]; X[i] = a[0]; Y[i] = a[1]; EX[i] = b[0] - a[0]; EY[i] = b[1] - a[1]; YJ[i] = b[1]; IL[i] = 1 / (EX[i] * EX[i] + EY[i] * EY[i] || 1e-6); }
  return (px, py) => {
    let dd = 1e18, in_ = false;
    for (let i = 0; i < m; i++) {
      const ex = EX[i], ey = EY[i], ux = px - X[i], uy = py - Y[i]; let h = (ux * ex + uy * ey) * IL[i]; h = h < 0 ? 0 : h > 1 ? 1 : h;
      const qx = ux - ex * h, qy = uy - ey * h, q = qx * qx + qy * qy; if (q < dd) dd = q;
      if (!open) { const c1 = py >= Y[i], c2 = py < YJ[i], c3 = ex * uy > ey * ux; if (c1 ? c2 && c3 : !c2 && !c3) in_ = !in_; }
    }
    return in_ ? -Math.sqrt(dd) : Math.sqrt(dd);
  };
}
/* a part's distance function (Math.sqrt throughout: the meshes ask it some hundred thousand times) */
function rcPartJS(p) {
  const R = rcRot(p.rot), at = p.at, Q = Math.sqrt, mx = Math.max, mn = Math.min;
  let f;
  if (p.s === 'ball') { const r = Array.isArray(p.r) ? p.r : [p.r, p.r, p.r], a = 1 / r[0], b = 1 / r[1], c = 1 / r[2]; f = r[0] === r[1] && r[1] === r[2] ? (x, y, z) => Q(x * x + y * y + z * z) - r[0] : (x, y, z) => { x *= a; y *= b; z *= c; const k0 = Q(x * x + y * y + z * z); x *= a; y *= b; z *= c; return k0 * (k0 - 1) / mx(Q(x * x + y * y + z * z), 1e-5); }; }
  else if (p.s === 'box') { const b = p.size.map((s) => s / 2), rd = p.rd || 0; f = (x, y, z) => { const qx = Math.abs(x) - b[0] + rd, qy = Math.abs(y) - b[1] + rd, qz = Math.abs(z) - b[2] + rd, ax = mx(qx, 0), ay = mx(qy, 0), az = mx(qz, 0); const m = qx > qy ? (qx > qz ? qx : qz) : qy > qz ? qy : qz; return Q(ax * ax + ay * ay + az * az) + (m < 0 ? m : 0) - rd; }; }
  else if (p.s === 'cyl') { const rd = p.rd || 0; f = (x, y, z) => { const dx = Q(x * x + z * z) - p.r + rd, dy = Math.abs(y) - p.h / 2 + rd, ax = mx(dx, 0), ay = mx(dy, 0); return mn(mx(dx, dy), 0) + Q(ax * ax + ay * ay) - rd; }; }
  else if (p.s === 'cone') {
    const h = p.h / 2, r1 = p.r, r2 = p.r2;
    f = (x, y, z) => { const qx = Q(x * x + z * z), qy = y, k2x = r2 - r1, k2y = 2 * h, cax = qx - mn(qx, qy < 0 ? r1 : r2), cay = Math.abs(qy) - h, t = mx(0, mn(1, ((r2 - qx) * k2x + (h - qy) * k2y) / (k2x * k2x + k2y * k2y))), cbx = qx - r2 + k2x * t, cby = qy - h + k2y * t; return (cbx < 0 && cay < 0 ? -1 : 1) * Q(mn(cax * cax + cay * cay, cbx * cbx + cby * cby)); };
  } else if (p.s === 'torus') f = (x, y, z) => { const w = Q(x * x + z * z) - p.R; return Q(w * w + y * y) - p.r; };
  else if (p.s === 'tube') {
    const P = p.pts, rr = rcTubeR(p);
    f = (x, y, z) => { let d = 1e5; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], ax = x - a[0], ay = y - a[1], az = z - a[2], h = mx(0, mn(1, (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz || 1e-6))), ux = ax - bx * h, uy = ay - by * h, uz = az - bz * h; d = mn(d, Q(ux * ux + uy * uy + uz * uz) - (rr[i] + (rr[i + 1] - rr[i]) * h)); } return d; };
  } else if (p.s === 'lathe') {
    const pts = rcLathePts(p);
    const pf = rcPolyFn(pts, !!p.th), t = (p.th || 0) / 2;
    f = (x, y, z) => pf(Q(x * x + z * z), y) - t;
  } else { const rd = p.rd || 0, pf = rcPolyFn(p.pts); f = (x, y, z) => { const wx = pf(x, y) + rd, wy = Math.abs(z) - p.d / 2 + rd, ax = mx(wx, 0), ay = mx(wy, 0); return mn(mx(wx, wy), 0) + Q(ax * ax + ay * ay) - rd; }; }
  return R ? (x, y, z) => { x -= at[0]; y -= at[1]; z -= at[2]; return f(R[0][0] * x + R[0][1] * y + R[0][2] * z, R[1][0] * x + R[1][1] * y + R[1][2] * z, R[2][0] * x + R[2][1] * y + R[2][2] * z); } : (x, y, z) => f(x - at[0], y - at[1], z - at[2]);
}
/* the whole scene's distance at a point; RC.hm is then the part there + 1 (0 the floor); skip(i) leaves parts out
   (labels look through glass) */
function rcMapJS(r) {
  const fs = r.p.map(rcPartJS), G = rcGroups(r), fl = r.floor !== 0;
  return (x, y, z, skip, noFloor) => {
    let rd = fl && !noFloor ? y : 1e5, rm = 0;
    for (const grp of G) {
      const cx = x - grp.c[0], cy = y - grp.c[1], cz = z - grp.c[2], lim = rd + grp.R;
      if (lim < 0 || cx * cx + cy * cy + cz * cz > lim * lim) continue;
      let g = null, gm = 0;
      for (const i of grp.ids) {
        const p = r.p[i]; if (skip && skip(i)) continue;
        if (g == null && p.cut) continue;
        const d = fs[i](x, y, z);
        if (g == null) { g = d; gm = i + 1; continue; }
        const k = p.k || 0;
        if (p.cut) { if (k) { const h = Math.max(0, Math.min(1, 0.5 - 0.5 * (g + d) / k)); g = g + (-d - g) * h + k * h * (1 - h); } else g = Math.max(g, -d); }
        else if (k) { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (d - g) / k)); if (d < g) gm = i + 1; g = d + (g - d) * h - k * h * (1 - h); }
        else if (d < g) { g = d; gm = i + 1; }
      }
      if (g != null && g < rd) { rd = g; rm = gm; }
    }
    RC.hm = rm; return rd;
  };
}
/* the same as [distance, part + 1] */
function rcJS(r) { const map = rcMapJS(r); return (x, y, z, skip, noFloor) => [map(x, y, z, skip, noFloor), RC.hm]; }
function rcMarchJS(map, ro, rd, tmax, skip) {
  let t = 0;
  for (let i = 0; i < 90; i++) { const h = map(ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t, skip); if (h[0] < 0.001 + 0.001 * t) return [t, h[1]]; t += h[0] * 0.9; if (t > tmax) break; }
  return null;
}

/* ----- a picture -----
   in ms from when it came on screen, each when the chip had done it: v.first the first picture, v.queue the part
   of it spent waiting, v.cms the compile it waited for, v.mms making its meshes, v.aoms the light from around,
   v.full the still with all of it; v.tris and v.verts what is drawn, v.gpu the chip, v.cpu drawn without it */
function rcView(host, r, o) {
  o = o || {};
  const B = rcBounds(r), cam = r.cam || [30, 18, 0];
  const v = { r, host, o, B, tgt: B.fc.slice(), yaw0: cam[0], pitch0: cam[1], dist0: cam[2] || 0, need: 'low', vis: false, w: 0, h: 0, ch: 0, gv: 0, t0: performance.now(), first: 0, frames: 0, sides: {}, js: rcJS(r), still: false, cms: null };
  v.yaw = v.yaw0; v.pitch = v.pitch0; if (!v.dist0) v.dist0 = rcFit(v, 1 / (o.ar || 0.75)); v.dist = v.dist0;
  const cv = document.createElement('canvas'); cv.className = 'rccv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', r.t || 'ภาพสามมิติ');
  host.appendChild(cv); v.cv = cv; cv.rv = v; v.ctx = cv.getContext('2d'); v.base = document.createElement('canvas'); v.bctx = v.base.getContext('2d');
  rcSize2(v); rcPointer(v);
  if (!RC.io && window.IntersectionObserver) RC.io = new IntersectionObserver((es) => { es.forEach((e) => { const w = e.target.rv; if (w) { w.vis = e.isIntersecting; if (w.vis) { RC.busy = performance.now(); if (!w.first && !w.seen) w.t0 = RC.busy; w.seen = true; rcKick(); } } }); });
  if (RC.io) RC.io.observe(cv); else v.vis = true;
  if (!RC.ro && window.ResizeObserver) RC.ro = new ResizeObserver((es) => { es.forEach((e) => { const w = e.target.rv; if (w && rcSize2(w)) rcAgain(w); }); });
  if (RC.ro) RC.ro.observe(cv);
  const ck = RC.cache.get(rcKey(r) + '|' + v.base.width + 'x' + v.base.height);
  if (ck) { v.bctx.drawImage(ck, 0, 0); rcLabels(v); v.first = 1; v.cms = 0; v.still = v.done = true; v.need = null; }
  /* move part i: its mesh stays as it is, only where it is drawn changes (parts joined with others are meshed
     again together); the labels' shapes follow */
  v.move = (i, at, rot) => {
    const p = r.p[i]; if (!p) return;
    if (at) p.at = at; if (rot) p.rot = rot;
    v.B = Object.assign(rcBounds(r), { fc: v.B.fc, fr: v.B.fr }); v.tr = v.grp = null; v.js = rcJS(r); rcAgain(v);
  };
  /* nothing is made better while anything is touched, scrolled or typed, here or anywhere in the app */
  if (!RC.ear) { RC.ear = 1; ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'scroll', 'keydown'].forEach((n) => addEventListener(n, (e) => { const t = e.type, c = t[7]; RC.dn = c === 'd' ? 1 : c === 'u' || c === 'c' ? 0 : RC.dn; if (c !== 'm' || e.buttons || e.pointerType !== 'mouse') RC.busy = performance.now(); }, { capture: true, passive: true })); document.addEventListener('visibilitychange', rcKick); }
  rcGL(); v.gpu = RC.gpu || ''; RC.views.push(v); RC.busy = performance.now(); rcKick();
  return v;
}
/* the distance at which the whole picture fits, with a margin (the labels sit at the sides) */
function rcFit(v, asp) {
  let lo = v.B.fr * 0.5, hi = v.B.fr * 12;
  for (let i = 0; i < 28; i++) {
    const d = (lo + hi) / 2; v.dist = d; const C = rcCam(v); let ok = true;
    for (const P of v.B.corners) { const s = rcProject(C, P, 2 * asp, 2); if (!s || Math.abs(s[0] - asp) > asp * 0.8 || Math.abs(s[1] - 1) > 0.86) { ok = false; break; } }
    if (ok) hi = d; else lo = d;
  }
  return hi;
}
function rcSize2(v) {
  const w = Math.round(v.cv.clientWidth || v.host.clientWidth || 320), h = Math.round(w * (v.o.ar || 0.75)), k = Math.min(window.devicePixelRatio || 1, 2);
  if (w === v.w && h === v.h && v.cv.width) return false;
  v.w = w; v.h = h; v.cv.style.height = h + 'px';
  let W = Math.round(w * k), H = Math.round(h * k); const big = W * H / 1.3e6; if (big > 1) { W = Math.round(W / Math.sqrt(big)); H = Math.round(H / Math.sqrt(big)); }
  v.cv.width = W; v.cv.height = H; v.base.width = W; v.base.height = H; v.k = W / w;
  return true;
}
function rcKick() { if (!RC.raf) RC.raf = requestAnimationFrame(rcFrame); }
function rcAgain(v) { v.ch++; v.need = 'low'; rcKick(); }
function rcAll() { RC.views.forEach((v) => { v.fail = 0; rcAgain(v); }); }
/* why the chip was left, or what went wrong with it: told in the text to copy */
function rcWhy(t) { RC.why = RC.why || []; if (RC.why.length < 8) RC.why.push(t); }
/* the things of the picture as it is now (meshes, kept by shape): true when they are there. What only moved is
   there at once; a new shape is made in pieces of a few ms and the picture waits for it */
function rcPrep(v) {
  if (v.th && v.tr === v.r) return true;
  if (v.tj) { if (v.tjr === v.r) return false; v.tj.off = true; v.tj = null; }
  const r = v.r, g = rmThings(v), end = (err) => { v.tj = null; if (err) { v.need = null; return; } if (v.r === r) { v.tr = r; v.gv++; } rcKick(); };
  v.tjr = r; RM.t1 = performance.now() + 4;
  let x; try { x = g.next(); } catch (e) { RM.err = String(e && e.message || e).slice(0, 200); v.need = null; return false; }
  if (x.done) { v.tr = r; v.gv++; return true; }
  v.tj = rmDo(g, end); return false;
}
/* the light from around for the picture as it is now: true when it is there */
function rcLight(v) {
  if (v.aor === v.tr) return true;
  if (v.aj) { if (v.ajr === v.tr) return false; v.aj.off = true; }
  const r = v.tr; v.ajr = r; v.aj = rmDo(rmAo(v), (err) => { v.aj = null; if (v.tr === r) v.aor = r; rcKick(); });
  return false;
}
/* A picture has gone to the chip. Drawing calls return at once while the chip works on (in Safari in another
   process), so nothing more is sent until it is done: a fence asked without waiting (WebGL 2), else one pixel
   read back when the picture has had half its time, which waits for the rest of it. Time is never taken from
   the clock after a drawing call. */
function rcSent(k, px, fn, what) {
  const gl = RC.gl; RC.job = { t: performance.now(), k, px, fn, what, s: RC.g2 && !RC.nf ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null };
  gl.flush(); RC.jt = setTimeout(rcPoll, 3);
}
/* true: nothing is in flight (a picture just done has been shown and has set the size of the next) */
function rcPoll() {
  const J = RC.job, gl = RC.gl; clearTimeout(RC.jt); if (!J) return true;
  if (!gl || gl.isContextLost()) { RC.job = null; return true; }
  /* a picture that turns may take RC.ms of the chip: 60 a second */
  const k = J.k, b = RC.ms; let dt = performance.now() - J.t; const late = J.s && dt > (RC.hot[k] ? 1500 : 3000) * RC.pt;
  if (RC.f0 && gl.clientWaitSync(RC.f0, 0, 0) !== gl.TIMEOUT_EXPIRED) { gl.deleteSync(RC.f0); RC.f0 = null; RC.sig = 1; }
  if (J.s ? !late && gl.clientWaitSync(J.s, 0, 0) === gl.TIMEOUT_EXPIRED : dt < b / 2) { RC.jt = setTimeout(rcPoll, 3); return false; }
  /* no answer for seconds: fences never answer here (ask by reading from now on) or, where one has, a hopeless chip */
  if (J.s) { gl.deleteSync(J.s); if (!late) RC.sig = 1; else if (RC.sig) dt = 1e4 * RC.pt; else RC.nf = 1; }
  if (!J.s || RC.nf) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); dt = performance.now() - J.t; }
  RC.job = null; RC.last = Math.round(dt);
  /* the next turning picture: smaller at once when this took too long, larger (twice at most) when it was early.
     The first tells nothing: the chip was still making its pipeline */
  const q = (b + 2) / Math.max(dt, 1);   /* it is seen done up to 3 ms late */
  if (!RC.hot[k]) RC.hot[k] = 1;
  else if (!k) RC.px = q < 1 ? Math.max(2e4, J.px * Math.max(q, 0.3)) : Math.min(1.4e6, Math.max(RC.px, J.px * Math.min(q, 2)));
  /* a small picture takes a quarter second three times running, or there is no answer at all: the chip is left alone */
  const dead = dt > 9999 * RC.pt;
  if (dead || (dt > 250 * RC.pt && J.px < 5e4)) {
    if (++RC.bad > 2 || dead) { rcWhy((dead ? 'ไม่ตอบหลัง ' : 'ช้าสามครั้ง ล่าสุด ') + Math.round(Math.min(dt, performance.now() - J.t)) + ' ms ตอนวาด' + J.what + ' ' + J.px + ' จุด'); RC.noGL = true; RC.gl = null; rcAll(); return true; }
  } else RC.bad = 0;
  if (J.fn) J.fn();
  rcKick(); return true;
}
/* One picture a frame at most, and only when the one before is done. First what turns or has no picture yet (the
   longest waiting first), so every picture on screen shows before any is made better; then, while nothing is
   touched, the light from around for one picture and its still at full size. */
function rcFrame() {
  RC.raf = 0;
  RC.views = RC.views.filter((v) => { if (v.cv.isConnected) return true; if (RC.io) RC.io.unobserve(v.cv); if (RC.ro) RC.ro.unobserve(v.cv); if (v.tj) v.tj.off = true; if (v.aj) v.aj.off = true; if (RC.cur === v) RC.cur = null; if (RC.gone) RC.gone(v); return false; });
  if (document.hidden) return;
  const on = RC.views.filter((v) => v.vis && v.w && v.cv.offsetParent), now = performance.now(), gl = rcGL(), soft = !gl || (!rcReady() && RC.noGL);
  on.forEach((v) => { if (v.spin) { v.yaw += v.spin * (now - v.st) / 16; v.st = now; v.ch++; v.need = 'low'; } });
  if (!soft && !RC.gl) return rcKick();           /* the program did not link: once more with WebGL 1 */
  if (!soft && !RC.P.ok) { on.forEach((v) => { if (v.need) rcPrep(v); }); if (on.length) rcKick(); return; }
  if (soft ? RC.sj : !rcPoll()) return soft ? 0 : rcKick();
  if (!soft && !RC.gl) return rcKick();           /* the chip was given up just now: the next frame draws without it */
  const low = on.filter((x) => x.need === 'low').sort((a, b) => (a.lt || 0) - (b.lt || 0));
  let v = low.find((x) => rcPrep(x));
  if (v) return soft ? rcSoftShot(v, now, 0) : rcShot(v, now, 0);
  if (low.length || !on.some((x) => x.need)) return;
  if (RC.dn && now - RC.busy > 9000) RC.dn = 0;
  if (RC.dn || now - RC.busy < 250) { clearTimeout(RC.qt); RC.qt = setTimeout(rcKick, 260); return; }
  v = on.find((x) => x.need === 'full');
  if (v && rcPrep(v) && rcLight(v)) return soft ? rcSoftShot(v, now, 1) : rcShot(v, now, 1);
}
/* the picture goes to the chip: small enough for a frame while it turns, at full size when it is still */
function rcShot(v, now, full) {
  const W = v.base.width, H = v.base.height, s = full ? 1 : Math.min(1, Math.sqrt(RC.px / W / H)), rw = Math.max(32, Math.round(W * s)), rh = Math.max(24, Math.round(H * s)), c = v.ch, mv = v.act || v.spin;
  rcRoom(rw, rh); v.lt = now; if (!v.sub) v.sub = now;
  rcDraw(v, rw, rh);
  rcSent(full, rw * rh, () => {
    v.bctx.imageSmoothingEnabled = true; v.bctx.drawImage(RC.cv, 0, RC.cv.height - rh, rw, rh, 0, 0, W, H); v.still = !!full; v.cpu = false; v.lw = rw; v.lh = rh;
    if (v.ch === c) { if (full) { v.need = null; v.done = true; if (!v.full) v.full = Math.round(performance.now() - v.t0); rcKeep(v); } else if (v.need === 'low') { v.need = v.act ? null : 'full'; v.done = false; } }
    if (!v.first) { v.first = Math.round(performance.now() - v.t0); v.queue = Math.max(0, Math.round(v.sub - v.t0)); v.cms = RC.P.at > v.t0 ? RC.P.ms : 0; }
    if (mv) v.frames++;
    rcLabels(v);
  }, full ? 'ภาพเต็ม' : 'ภาพหมุน');
}
/* the same without the chip: the meshes drawn in JavaScript (rcSoft), small while it turns */
function rcSoftShot(v, now, full) {
  const W0 = v.base.width, H0 = v.base.height, s = Math.min(1, (full ? 560 : 300) / W0), W = Math.max(40, Math.round(W0 * s)), H = Math.max(30, Math.round(H0 * s)), c = v.ch, mv = v.act || v.spin, out = {};
  v.lt = now; if (!v.sub) v.sub = now;
  RC.sj = rmDo(rcSoft(v, W, H, out), (err) => {
    RC.sj = null; if (err || !out.img || !v.cv.isConnected) { if (err) v.need = null; return rcKick(); }
    const t = RC.sc || (RC.sc = document.createElement('canvas')); t.width = W; t.height = H; t.getContext('2d').putImageData(out.img, 0, 0);
    v.bctx.imageSmoothingEnabled = true; v.bctx.drawImage(t, 0, 0, W0, H0); v.still = !!full; v.cpu = true; v.lw = W; v.lh = H;
    if (v.ch === c) { if (full) { v.need = null; v.done = true; if (!v.full) v.full = Math.round(performance.now() - v.t0); } else if (v.need === 'low') { v.need = v.act ? null : 'full'; v.done = false; } }
    if (!v.first) { v.first = Math.round(performance.now() - v.t0); v.queue = Math.max(0, Math.round(v.sub - v.t0)); v.cms = 0; }
    if (mv) v.frames++;
    rcLabels(v); rcKick();
  });
}
const RC_EX = 0.56;
function rcKeep(v) {
  if (v.yaw !== v.yaw0 || v.pitch !== v.pitch0 || v.dist !== v.dist0) return;
  const c = document.createElement('canvas'); c.width = v.base.width; c.height = v.base.height; c.getContext('2d').drawImage(v.base, 0, 0);
  RC.cache.set(rcKey(v.r) + '|' + c.width + 'x' + c.height, c);
  while (RC.cache.size > 16) RC.cache.delete(RC.cache.keys().next().value);
}

/* turning it, lifting a part, taking apart: rcPointer(v) and the rest are in rcparts.js */

/* ----- labels: the app knows where every part is, so each label points at what it names ----- */
function rcAnchor(v, L, C) {
  const r = v.r; let P, idx = -1;
  if (L.on) { idx = r.p.findIndex((p) => p.id === L.on); P = rcMid(r.p[idx]); } else P = L.at;
  if (idx < 0) return { P, seen: true };
  /* look from the camera at the part: glass in front is seen through, the part's own nearest point is the anchor */
  const d = [P[0] - C.ro[0], P[1] - C.ro[1], P[2] - C.ro[2]], dl = Math.hypot(d[0], d[1], d[2]); d[0] /= dl; d[1] /= dl; d[2] /= dl;
  const hit = rcMarchJS(v.js, C.ro, d, dl + v.B.R, (i) => i !== idx && !!RC_SEE[r.p[i].m]);
  if (!v.grp) { v.grp = {}; rcGroups(r).forEach((g, n) => g.ids.forEach((i) => { v.grp[i] = n; })); }
  if (hit && hit[1] && v.grp[hit[1] - 1] === v.grp[idx]) return { P: [C.ro[0] + d[0] * hit[0], C.ro[1] + d[1] * hit[0], C.ro[2] + d[2] * hit[0]], seen: true };
  return { P, seen: false };
}
function rcLabels(v) {
  const ctx = v.ctx, W = v.cv.width, H = v.cv.height, k = v.k || 1;
  ctx.drawImage(v.base, 0, 0);
  if (!v.r.l.length || v.o.noLabels) return;
  const C = rcCam(v), fs = Math.round(Math.max(11, Math.min(15, v.w / 34)) * k), pad = 5 * k, m = 6 * k;
  if (!RC.font) RC.font = (getComputedStyle(document.body).getPropertyValue('--ui') || '').trim() || 'sans-serif';
  ctx.font = '600 ' + fs + 'px ' + RC.font;
  const items = [];
  v.r.l.forEach((L, i) => {
    const A = rcAnchor(v, L, C), s = rcProject(C, A.P, W, H); if (!s) return;
    let side = L.side || v.sides[i] || (s[0] < W / 2 ? 'l' : 'r');
    if (!L.side) { if (side === 'l' && s[0] > W * 0.62) side = 'r'; else if (side === 'r' && s[0] < W * 0.38) side = 'l'; v.sides[i] = side; }
    /* a long label wraps only at its spaces (Thai words are never cut); the column is at most 40% of the picture */
    const maxw = W * 0.4 - m - 2 * pad, words = L.t.split(' '), lines = []; let cur = '';
    words.forEach((w) => { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > maxw) { lines.push(cur); cur = w; } else cur = t; }); lines.push(cur);
    const tw = Math.min(maxw, Math.max.apply(null, lines.map((t) => ctx.measureText(t).width)));
    items.push({ s, side, lines, w: tw + 2 * pad, h: lines.length * fs * 1.3 + pad * 1.2, seen: A.seen, y: 0 });
  });
  ['l', 'r'].forEach((side) => {
    const col = items.filter((x) => x.side === side).sort((a, b) => a.s[1] - b.s[1]);
    let y = m; col.forEach((x) => { x.y = Math.max(y, Math.min(H - m - x.h, x.s[1] - x.h / 2)); y = x.y + x.h + 4 * k; });
    let bot = H - m; for (let i = col.length - 1; i >= 0; i--) { col[i].y = Math.min(col[i].y, bot - col[i].h); bot = col[i].y - 4 * k; }
  });
  const dark = '#1f2633';
  /* every line and point first, then every label over them, so no line hides under another label */
  items.forEach((x) => {
    x.bx = x.side === 'l' ? m : W - m - x.w; const ex = x.side === 'l' ? x.bx + x.w : x.bx, ey = x.y + x.h / 2;
    /* a light edge under the dark line, so it shows on dark rock as well as on white paper */
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(x.s[0], x.s[1]); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3.6 * k; ctx.stroke(); ctx.strokeStyle = 'rgba(31,38,51,0.85)'; ctx.lineWidth = 1.4 * k; ctx.stroke();
    ctx.beginPath(); ctx.arc(x.s[0], x.s[1], 3.2 * k, 0, Math.PI * 2);
    if (x.seen) { ctx.fillStyle = dark; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2 * k; ctx.stroke(); } else { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.4 * k; ctx.stroke(); }
  });
  items.forEach((x) => {
    const bx = x.bx;
    ctx.fillStyle = 'rgba(255,255,255,0.93)'; ctx.strokeStyle = 'rgba(31,38,51,0.25)'; ctx.lineWidth = k;
    const rr = 7 * k; ctx.beginPath(); ctx.moveTo(bx + rr, x.y); ctx.arcTo(bx + x.w, x.y, bx + x.w, x.y + x.h, rr); ctx.arcTo(bx + x.w, x.y + x.h, bx, x.y + x.h, rr); ctx.arcTo(bx, x.y + x.h, bx, x.y, rr); ctx.arcTo(bx, x.y, bx + x.w, x.y, rr); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = dark; ctx.textBaseline = 'middle';
    x.lines.forEach((t, i) => ctx.fillText(t, bx + pad, x.y + pad * 0.6 + fs * 1.3 * (i + 0.5), x.w - 2 * pad));
  });
}

/* Meshes for pictures from a recipe (task 3.7, in the part m/recipe.js after recipe.js).
   A recipe is turned once, on this device, into triangles: every chip draws those lightly, where marching a ray
   through 20 to 40 shapes for every pixel stopped the owner's iPad Air 3.
   - a part on its own gets an exact mesh of its shape (rmPart): turned profiles, rounded boxes, tubes as round
     cones, outlines pushed into depth; corners stay sharp, round things get smooth normals
   - parts joined smoothly or carved (k, cut) are meshed together from the same distance function the labels use
     (rmSdf): a grid only where the surface is, a point in each cell the surface crosses, each point then put on
     the shape it belongs to, and on the edge where two shapes meet, so carved edges are sharp
   - light from around (how much sky a point sees) is worked out once for every point from the distance function
     (rmAo), and for the floor as a small picture (rmFloor)
   All of it runs in pieces of a few ms (rmPump), so the page never stands still. A mesh is kept by what it is made
   of (not by where it is), so lifting a part or taking the picture apart makes no new mesh.
   A mesh: { p positions, n normals, i corners of triangles, rg: [{ part, s, n }] the triangles of each part, R } */
const RM = { cache: new Map(), tris: 0, q: [], on: 0, u32: false, ms: 6, SM: Math.cos(35 * Math.PI / 180) };

/* ----- pieces of work: generators that give way every few ms ----- */
function rmDo(gen, done) { const j = { gen, done, off: false }; RM.q.push(j); rmKick(); return j; }
function rmKick() { if (!RM.on && RM.q.length) { RM.on = 1; setTimeout(rmPump, 0); } }
function rmPump() {
  RM.on = 0; const t0 = performance.now(); RM.t1 = t0 + RM.ms;
  while (RM.q.length && performance.now() < RM.t1) {
    const j = RM.q[0]; let r = { done: true };
    if (!j.off) { try { r = j.gen.next(); } catch (e) { j.err = e; RM.err = String(e && e.message || e).slice(0, 200); } }
    if (r.done) { RM.q.shift(); if (!j.off && j.done) j.done(j.err); }
  }
  rmKick();
}

/* ----- building a mesh ----- */
function rmNew() { return { p: [], n: [], q: [] }; }
function rmV(m, x, y, z, nx, ny, nz) { m.p.push(x, y, z); m.n.push(nx, ny, nz); return m.p.length / 3 - 1; }
function rmQuad(m, a, b, c, d) { m.q.push(a, b, c, a, c, d); }
/* typed arrays; every triangle is made to face the way its normals point, empty ones are dropped */
function rmDone(m, ranges) {
  const p = new Float32Array(m.p), n = new Float32Array(m.n), nv = p.length / 3, rg = [], out = [];
  let R = 0; for (let i = 0; i < p.length; i += 3) R = Math.max(R, p[i] * p[i] + p[i + 1] * p[i + 1] + p[i + 2] * p[i + 2]);
  (ranges || [{ part: 0, q: m.q }]).forEach((g) => {
    const s = out.length, q = g.q;
    for (let t = 0; t < q.length; t += 3) {
      const a = q[t] * 3, b = q[t + 1] * 3, c = q[t + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
      if (gx * gx + gy * gy + gz * gz < 1e-20) continue;
      const d = gx * (n[a] + n[b] + n[c]) + gy * (n[a + 1] + n[b + 1] + n[c + 1]) + gz * (n[a + 2] + n[b + 2] + n[c + 2]);
      if (d < 0) out.push(q[t], q[t + 2], q[t + 1]); else out.push(q[t], q[t + 1], q[t + 2]);
    }
    if (out.length > s) rg.push({ part: g.part, s, n: out.length - s });
  });
  return { p, n, i: nv > 65535 ? new Uint32Array(out) : new Uint16Array(out), rg, R: Math.sqrt(R), nv, nt: out.length / 3 };
}

/* a line of points [x, y] (the outside to the right of the way: for a closed line, counter-clockwise) as points with
   normals: a corner turning less than 35 degrees is round (one normal), else sharp (two points); stretches longer
   than L are cut up. Gives the points [x, y, nx, ny, mx, my] (m: the way a corner moves when the line is set in)
   and the pieces between them as pairs of indexes */
function rmProf(P0, closed, L) {
  const P = P0.filter((q, i) => { const o = P0[(i + P0.length - 1) % P0.length]; return (!i && !closed) || Math.abs(q[0] - o[0]) + Math.abs(q[1] - o[1]) > 1e-7; });
  const n = P.length, m = closed ? n : n - 1, N = [], pts = [], sg = [];
  for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1; N.push([dy / l, -dx / l, l]); }
  /* the normals at each point: [before, after, as one] */
  const at = P.map((q, i) => {
    const a = closed ? N[(i + m - 1) % m] : N[i - 1], b = closed ? N[i % m] : N[i];
    if (!a || !b) { const o = a || b; return [o, o, 1, [o[0], o[1]]]; }
    const d = a[0] * b[0] + a[1] * b[1], k = 1 / Math.max(0.25, 1 + d), mv = [(a[0] + b[0]) * k, (a[1] + b[1]) * k];
    if (d < RM.SM) return [a, b, 0, mv];
    const l = Math.sqrt((a[0] + b[0]) ** 2 + (a[1] + b[1]) ** 2) || 1, o = [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; return [o, o, 1, mv];
  });
  const idx = [], put = (q, nn, mv) => { pts.push([q[0], q[1], nn[0], nn[1], mv[0], mv[1]]); return pts.length - 1; };
  P.forEach((q, i) => { const A = at[i]; idx.push(A[2] ? [put(q, A[0], A[3])] : [put(q, A[0], A[3]), put(q, A[1], A[3])]); });
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % n, a = idx[i][idx[i].length - 1], b = idx[j][0], A = pts[a], B = pts[b], k = Math.max(1, Math.ceil(N[i][2] / L)); let prev = a;
    for (let s = 1; s < k; s++) { const t = s / k, nx = A[2] + (B[2] - A[2]) * t, ny = A[3] + (B[3] - A[3]) * t, l = Math.sqrt(nx * nx + ny * ny) || 1; pts.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, nx / l, ny / l, N[i][0], N[i][1]]); sg.push([prev, pts.length - 1]); prev = pts.length - 1; }
    sg.push([prev, b]);
  }
  return { pts, sg };
}
function rmArea(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
/* a profile turned round the y axis (or the axis ey of a frame F: [origin, ex, ey, ez]) in seg steps */
function rmRev(m, pr, seg, F) {
  const base = m.p.length / 3, S = seg + 1;
  pr.pts.forEach((q) => {
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = q[0] * c, z = q[0] * s, nx = q[2] * c, nz = q[2] * s;
      if (F) rmV(m, F[0][0] + F[1][0] * x + F[2][0] * q[1] + F[3][0] * z, F[0][1] + F[1][1] * x + F[2][1] * q[1] + F[3][1] * z, F[0][2] + F[1][2] * x + F[2][2] * q[1] + F[3][2] * z, F[1][0] * nx + F[2][0] * q[3] + F[3][0] * nz, F[1][1] * nx + F[2][1] * q[3] + F[3][1] * nz, F[1][2] * nx + F[2][2] * q[3] + F[3][2] * nz);
      else rmV(m, x, q[1], z, nx, q[3], nz);
    }
  });
  pr.sg.forEach((e) => { if (pr.pts[e[0]][0] < 1e-7 && pr.pts[e[1]][0] < 1e-7) return; for (let j = 0; j < seg; j++) rmQuad(m, base + e[0] * S + j, base + e[1] * S + j, base + e[1] * S + j + 1, base + e[0] * S + j + 1); });
}
function rmSeg(r, D) { return Math.max(10, Math.min(56, 2 * Math.ceil(Math.PI * r / D.c))); }
function rmCircle(cx, cy, r, a0, a1, n) { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; }
/* the outline of a line with a thickness (half of it t), counter-clockwise; nothing crosses the axis x = 0 */
function rmStroke(P, t) {
  const out = [], walk = (Q) => {
    const N = []; for (let i = 0; i + 1 < Q.length; i++) { const dx = Q[i + 1][0] - Q[i][0], dy = Q[i + 1][1] - Q[i][1], l = Math.sqrt(dx * dx + dy * dy) || 1; N.push([dy / l, -dx / l]); }
    out.push([Q[0][0] + t * N[0][0], Q[0][1] + t * N[0][1]]);
    for (let i = 1; i + 1 < Q.length; i++) {
      const a = N[i - 1], b = N[i], z = a[0] * b[1] - a[1] * b[0], d = a[0] * b[0] + a[1] * b[1];
      if (z > 1e-6) { const a0 = Math.atan2(a[1], a[0]); let a1 = Math.atan2(b[1], b[0]); if (a1 < a0) a1 += Math.PI * 2; out.push.apply(out, rmCircle(Q[i][0], Q[i][1], t, a0, a1, Math.max(1, Math.ceil((a1 - a0) / 0.4)))); }
      else { const k = t / Math.max(0.3, 1 + d); out.push([Q[i][0] + (a[0] + b[0]) * k, Q[i][1] + (a[1] + b[1]) * k]); }
    }
    const e = Q[Q.length - 1], ne = N[N.length - 1]; out.push([e[0] + t * ne[0], e[1] + t * ne[1]]);
    /* a round end, but not on the axis (the thing is closed there) */
    if (e[0] > 1e-6) { const a0 = Math.atan2(ne[1], ne[0]); out.push.apply(out, rmCircle(e[0], e[1], t, a0, a0 + Math.PI, 8).slice(1, -1)); }
  };
  walk(P); walk(P.slice().reverse());
  return out.map((q) => [Math.max(0, q[0]), q[1]]);
}
/* a counter-clockwise outline cut into triangles (ears) */
function rmEars(P) {
  const V = P.map((q, i) => i), T = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 0;
  while (V.length > 3 && guard++ < 400) {
    let cut = false; const n = V.length;
    for (let i = 0; i < n && !cut; i++) {
      const ia = V[(i + n - 1) % n], ib = V[i], ic = V[(i + 1) % n], a = P[ia], b = P[ib], c = P[ic];
      if (cr(a, b, c) <= 1e-12) continue;
      let ok = true;
      for (const j of V) { if (j === ia || j === ib || j === ic) continue; const q = P[j]; if (cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0) { ok = false; break; } }
      if (ok) { T.push(ia, ib, ic); V.splice(i, 1); cut = true; }
    }
    if (!cut) V.splice(0, 1);
  }
  if (V.length === 3) T.push(V[0], V[1], V[2]);
  return T;
}

/* ----- one part in its own space (before its turn and place). D: { c the chord of a round thing, f the longest flat piece } ----- */
function rmPart(p, D) {
  const m = rmNew(), H = Math.PI / 2;
  if (p.s === 'ball') {
    const r = Array.isArray(p.r) ? p.r : [p.r, p.r, p.r], seg = rmSeg(Math.max(r[0], r[2]), D), nl = Math.max(6, Math.round(rmSeg(Math.max(r[0], r[1], r[2]), D) / 2));
    rmRev(m, rmProf(rmCircle(0, 0, 1, -H, H, nl), false, 9), seg);
    for (let i = 0; i < m.p.length; i += 3) { let l = 0; for (let a = 0; a < 3; a++) { m.p[i + a] *= r[a]; m.n[i + a] /= r[a]; l += m.n[i + a] * m.n[i + a]; } l = Math.sqrt(l) || 1; for (let a = 0; a < 3; a++) m.n[i + a] /= l; }
  } else if (p.s === 'box') {
    const b = p.size.map((x) => x / 2), rd = Math.min(p.rd || 0, b[0], b[1], b[2]);
    const A = b.map((B) => { const o = [], f = B - rd, k = rd > 0 ? 3 : 0, nf = Math.max(1, Math.ceil(2 * f / D.f)); for (let j = k; j > 0; j--) o.push(-(f + rd * Math.tan(j / k * Math.PI / 4))); for (let j = 0; j <= nf; j++) o.push(-f + 2 * f * j / nf); for (let j = 1; j <= k; j++) o.push(f + rd * Math.tan(j / k * Math.PI / 4)); return o; });
    for (let a = 0; a < 3; a++) for (let s = -1; s <= 1; s += 2) {
      const u = (a + 1) % 3, w = (a + 2) % 3, U = A[u], W = A[w], base = m.p.length / 3, q = [0, 0, 0], nn = [0, 0, 0], d = [0, 0, 0];
      for (let i = 0; i < U.length; i++) for (let j = 0; j < W.length; j++) {
        q[a] = s * b[a]; q[u] = U[i]; q[w] = W[j]; nn[a] = s; nn[u] = nn[w] = 0;
        if (rd > 0) { let l = 0; for (let c = 0; c < 3; c++) { d[c] = q[c] - Math.max(rd - b[c], Math.min(b[c] - rd, q[c])); l += d[c] * d[c]; } l = Math.sqrt(l) || 1; for (let c = 0; c < 3; c++) { nn[c] = d[c] / l; q[c] += rd * nn[c] - d[c]; } }
        rmV(m, q[0], q[1], q[2], nn[0], nn[1], nn[2]);
      }
      for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < W.length; j++) rmQuad(m, base + i * W.length + j, base + (i + 1) * W.length + j, base + (i + 1) * W.length + j + 1, base + i * W.length + j + 1);
    }
  } else if (p.s === 'cyl') {
    const h = p.h / 2, rd = Math.min(p.rd || 0, p.r, h); let P = [[0, -h], [p.r, -h], [p.r, h], [0, h]];
    if (rd > 0) P = [[0, -h]].concat(rmCircle(p.r - rd, rd - h, rd, -H, 0, 4), rmCircle(p.r - rd, h - rd, rd, 0, H, 4), [[0, h]]);
    rmRev(m, rmProf(P, false, D.f), rmSeg(p.r, D));
  } else if (p.s === 'cone') rmRev(m, rmProf([[0, -p.h / 2], [p.r, -p.h / 2], [p.r2, p.h / 2], [0, p.h / 2]], false, D.f), rmSeg(Math.max(p.r, p.r2), D));
  else if (p.s === 'torus') rmRev(m, rmProf(rmCircle(p.R, 0, p.r, -H, 3 * H, Math.max(8, Math.min(24, rmSeg(p.r, D)))).slice(0, -1), true, 9), rmSeg(p.R + p.r, D));
  else if (p.s === 'lathe') {
    let P = p.th ? rmStroke(p.pts, p.th / 2) : rcLathePts(p); if (rmArea(P) < 0) P = P.slice().reverse();
    rmRev(m, rmProf(P, true, D.f), rmSeg(Math.max.apply(null, P.map((q) => q[0])), D));
  } else if (p.s === 'tube') {
    /* round cones laid over one another (the depth of the picture joins them) and a ball at every point */
    const P = p.pts, rr = rcTubeR(p);
    P.forEach((c, i) => { const seg = Math.max(8, Math.min(24, rmSeg(rr[i], D))); rmRev(m, rmProf(rmCircle(0, 0, rr[i], -H, H, seg / 2), false, 9), seg, [c, [1, 0, 0], [0, 1, 0], [0, 0, 1]]); });
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), sn = l ? (rr[i] - rr[i + 1]) / l : 2;
      if (Math.abs(sn) >= 1) continue;
      const cs = Math.sqrt(1 - sn * sn), ey = d.map((x) => x / l), t = Math.abs(ey[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let ex = [t[1] * ey[2] - t[2] * ey[1], t[2] * ey[0] - t[0] * ey[2], t[0] * ey[1] - t[1] * ey[0]]; const el = Math.sqrt(ex[0] * ex[0] + ex[1] * ex[1] + ex[2] * ex[2]); ex = ex.map((x) => x / el);
      const ez = [ex[1] * ey[2] - ex[2] * ey[1], ex[2] * ey[0] - ex[0] * ey[2], ex[0] * ey[1] - ex[1] * ey[0]];
      rmRev(m, { pts: [[rr[i] * cs, rr[i] * sn, cs, sn], [rr[i + 1] * cs, l + rr[i + 1] * sn, cs, sn]], sg: [[0, 1]] }, Math.max(8, Math.min(24, rmSeg(Math.max(rr[i], rr[i + 1]), D))), [a, ex, ey, ez]);
    }
  } else {
    /* an outline pushed into depth: its edge rounded by rd towards both faces */
    let P = p.pts; if (rmArea(P) < 0) P = P.slice().reverse();
    const h = p.d / 2, rd = Math.min(p.rd || 0, h), pr = rmProf(P, true, D.f), k = rd > 0 ? 3 : 0, ring = { '-1': [], 1: [] };
    for (let s = -1; s <= 1; s += 2) for (let j = 0; j <= k; j++) { const a = k ? j / k * H : 0, cs = Math.cos(a), sn = Math.sin(a), ins = rd * (1 - cs), z = s * (h - rd + rd * sn); ring[s].push(m.p.length / 3); pr.pts.forEach((q) => rmV(m, q[0] - q[4] * ins, q[1] - q[5] * ins, z, q[2] * cs, q[3] * cs, s * sn)); }
    pr.sg.forEach((e) => { rmQuad(m, ring[-1][0] + e[0], ring[-1][0] + e[1], ring[1][0] + e[1], ring[1][0] + e[0]); for (let s = -1; s <= 1; s += 2) for (let j = 0; j < k; j++) rmQuad(m, ring[s][j] + e[0], ring[s][j] + e[1], ring[s][j + 1] + e[1], ring[s][j + 1] + e[0]); });
    /* the two faces: the outline set in by rd, cut into triangles */
    const at = {}; pr.pts.forEach((q) => { at[q[0] + ',' + q[1]] = [q[4], q[5]]; });
    const C = P.filter((q) => at[q[0] + ',' + q[1]]).map((q) => { const mv = at[q[0] + ',' + q[1]]; return [q[0] - mv[0] * rd, q[1] - mv[1] * rd]; }), T = rmEars(C);
    for (let s = -1; s <= 1; s += 2) { const b0 = m.p.length / 3; C.forEach((q) => rmV(m, q[0], q[1], s * h, 0, 0, s)); for (let t = 0; t < T.length; t += 3) m.q.push(b0 + T[t], b0 + T[t + 1], b0 + T[t + 2]); }
  }
  return rmDone(m);
}

/* ----- parts joined or carved: a mesh from their distance function -----
   parts: copies whose places are measured from the first one. Gives way (yield) every few hundred points */
function* rmSdf(parts, D, maxV) {
  const n = parts.length, fs = parts.map(rcPartJS), cutS = parts.map((p) => (p.cut ? -1 : 1)), kOf = parts.map((p) => p.k || 0), F = { m: 0, a: 0, v: 0 }, dl = new Float64Array(n), ALL = parts.map((p, i) => i), off = new Float64Array(n), wall = new Float64Array(n).fill(1e9); let TH = 0;
  /* the same joining as rcMapJS, of the parts in L (those that can matter near the point); F.m the part whose colour
     shows, F.a the part whose surface it is, F.v that part's own distance; pre: the parts' distances are in dl already */
  const field = (x, y, z, L, pre) => {
    let g = 1e5, has = false;
    for (let j = 0; j < L.length; j++) {
      const i = L[j], k = kOf[i], c = cutS[i] < 0; if (!has && c) continue; const d = (pre ? dl[i] : fs[i](x, y, z)) + TH * off[i];
      if (!has) { g = d; has = true; F.m = F.a = i; F.v = d; continue; }
      if (c) { if (-d > g) { F.a = i; F.v = -d; } if (k) { const h = Math.max(0, Math.min(1, 0.5 - 0.5 * (g + d) / k)); g = g + (-d - g) * h + k * h * (1 - h); } else if (-d > g) g = -d; }
      else { if (d < g) { F.m = F.a = i; F.v = d; } if (k) { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (d - g) / k)); g = d + (g - d) * h - k * h * (1 - h); } else if (d < g) g = d; }
    }
    return g;
  };
  /* the box of what shows, and the size of a cell: small enough for the thinnest part, never more than 88 cells a side */
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let kk = 0, thin = 1e9;
  parts.forEach((p) => {
    kk = Math.max(kk, p.k || 0); if (p.cut) return;
    rcAabb(p).forEach((c) => { for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], c[a]); hi[a] = Math.max(hi[a], c[a]); } });
    thin = Math.min(thin, p.s === 'ball' ? Math.min.apply(null, [].concat(p.r)) : p.s === 'box' ? Math.min.apply(null, p.size) / 2 : p.s === 'cyl' ? Math.min(p.r, p.h / 2) : p.s === 'cone' ? Math.min(Math.max(p.r, p.r2), p.h / 2) : p.s === 'tube' ? Math.min(p.r, p.r2 || p.r) : p.s === 'slab' ? p.d / 2 : p.s === 'torus' ? p.r : p.th ? p.th / 2 : 1e9);
  });
  /* a part hollowed by a smaller one inside it: the wall that is left must not be thinner than a cell */
  const bx = parts.map((p) => { const c = rcAabb(p), l = [1e9, 1e9, 1e9], u = [-1e9, -1e9, -1e9]; c.forEach((q) => { for (let a = 0; a < 3; a++) { l[a] = Math.min(l[a], q[a]); u[a] = Math.max(u[a], q[a]); } }); return [l, u]; });
  parts.forEach((p, i) => { if (!p.cut) return; for (let j = 0; j < i; j++) { if (parts[j].cut) continue; let w = 1e9; for (let a = 0; a < 3; a++) w = Math.min(w, bx[i][0][a] - bx[j][0][a], bx[j][1][a] - bx[i][1][a]); if (w > 1e-4) { thin = Math.min(thin, w); wall[i] = Math.min(wall[i], w); } } });
  const big = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) + 2 * kk;
  let h = Math.max(big / 88, Math.min(D.c, thin * 0.8)), mesh = null;
  while (!mesh) {
    /* a wall thinner than two cells would come out with holes: the grid is asked about a wall made that thick (the part
       that hollows it taken a little smaller), and every point is then put on the true surfaces all the same */
    for (let i = 0; i < n; i++) off[i] = wall[i] < 1.8 * h ? 1.8 * h - wall[i] : 0;
    TH = 1;
    const o = lo.map((x) => x - kk - 1.5 * h), N = hi.map((x, a) => Math.max(2, Math.ceil((x + kk + 1.5 * h - o[a]) / h))), BK = 4;
    const X = N[0] + 1, Y = N[1] + 1, XY = X * Y, val = new Float32Array(XY * (N[2] + 1)).fill(NaN), cell = new Int32Array(N[0] * N[1] * N[2]).fill(-1);
    const vp = [], vc = [], vl = [], S3 = Math.sqrt(3) / 2, c8 = new Float64Array(8), lip = parts.some((p) => p.s === 'ball' && Array.isArray(p.r)) ? 1.3 : 1.12; let work = 0;
    /* pass 1: block by block of cells. A block the surface cannot cross is left out; in the others only the parts
       near enough to matter are asked, at the corners of the half-blocks the surface may cross; a point in every
       cell it does cross */
    for (let bz = 0; bz < N[2]; bz += BK) for (let by = 0; by < N[1]; by += BK) for (let bx = 0; bx < N[0]; bx += BK) {
      const mx = o[0] + (bx + BK / 2) * h, my = o[1] + (by + BK / 2) * h, mz = o[2] + (bz + BK / 2) * h; let near = 0, dn = 1e9;
      for (let i = 0; i < n; i++) { dl[i] = fs[i](mx, my, mz); if (cutS[i] > 0 && dl[i] < dn) { dn = dl[i]; near = i; } }
      if (Math.abs(field(0, 0, 0, ALL, true)) > BK * h * S3 * lip) continue;
      const L = ALL.filter((i) => i === near || dl[i] < kk + (BK * S3 + 1.8) * h * lip);
      for (let sz = bz; sz < bz + BK && sz < N[2]; sz += 2) for (let sy = by; sy < by + BK && sy < N[1]; sy += 2) for (let sx = bx; sx < bx + BK && sx < N[0]; sx += 2) {
        if (Math.abs(field(o[0] + (sx + 1) * h, o[1] + (sy + 1) * h, o[2] + (sz + 1) * h, L)) > 2 * h * S3 * lip) continue;
        const ex = Math.min(N[0], sx + 2), ey = Math.min(N[1], sy + 2), ez = Math.min(N[2], sz + 2);
        for (let z = sz; z <= ez; z++) for (let y = sy; y <= ey; y++) for (let x = sx; x <= ex; x++) { const i = x + y * X + z * XY; if (val[i] !== val[i]) val[i] = field(o[0] + x * h, o[1] + y * h, o[2] + z * h, L); }
        for (let z = sz; z < ez; z++) for (let y = sy; y < ey; y++) for (let x = sx; x < ex; x++) {
          const i = x + y * X + z * XY; c8[0] = val[i]; c8[1] = val[i + 1]; c8[2] = val[i + X]; c8[3] = val[i + X + 1]; c8[4] = val[i + XY]; c8[5] = val[i + XY + 1]; c8[6] = val[i + XY + X]; c8[7] = val[i + XY + X + 1];
          let neg = 0; for (let q = 0; q < 8; q++) if (c8[q] < 0) neg++;
          if (!neg || neg === 8) continue;
          let sx2 = 0, sy2 = 0, sz2 = 0, cnt = 0;
          for (let e = 0; e < 12; e++) {
            const a = e >> 2, r = e & 3, u = (a + 1) % 3, w = (a + 2) % 3, q0 = ((r & 1) << u) | ((r >> 1) << w), d0 = c8[q0], d1 = c8[q0 | (1 << a)];
            if ((d0 < 0) === (d1 < 0)) continue;
            const t = d0 / (d0 - d1); sx2 += a === 0 ? t : q0 & 1; sy2 += a === 1 ? t : (q0 >> 1) & 1; sz2 += a === 2 ? t : (q0 >> 2) & 1; cnt++;
          }
          cell[x + y * N[0] + z * N[0] * N[1]] = vp.length / 3; vp.push(o[0] + (x + sx2 / cnt) * h, o[1] + (y + sy2 / cnt) * h, o[2] + (z + sz2 / cnt) * h); vc.push(x, y, z); vl.push(L);
        }
      }
      if (++work > 3 && performance.now() > RM.t1) { work = 0; yield; }
    }
    const nv = vp.length / 3;
    if (nv > maxV && h < big / 12) { h *= 1.35; continue; }
    /* pass 2: a square for every edge of the grid the surface crosses; whose surface and whose colour it is */
    const quads = [], own = new Array(nv), ST = [1, X, XY], CS = [1, N[0], N[0] * N[1]], q4 = [0, 0, 0, 0];
    for (let v = 0; v < nv; v++) {
      const x = vc[v * 3], y = vc[v * 3 + 1], z = vc[v * 3 + 2], i = x + y * X + z * XY, ci = x + y * N[0] + z * N[0] * N[1];
      for (let a = 0; a < 3; a++) {
        const u = (a + 1) % 3, w = (a + 2) % 3; if (!vc[v * 3 + u] || !vc[v * 3 + w] || (val[i] < 0) === (val[i + ST[a]] < 0)) continue;
        q4[0] = v; q4[1] = cell[ci - CS[u]]; q4[2] = cell[ci - CS[u] - CS[w]]; q4[3] = cell[ci - CS[w]]; if (q4[1] < 0 || q4[2] < 0 || q4[3] < 0) continue;
        /* asked where the surface crosses this edge of the grid: a point that is surely on this sheet of it */
        const t = val[i] / (val[i] - val[i + ST[a]]); field(o[0] + (x + (a === 0 ? t : 0)) * h, o[1] + (y + (a === 1 ? t : 0)) * h, o[2] + (z + (a === 2 ? t : 0)) * h, vl[v]);
        const id = F.a * 64 + F.m; quads.push(q4[0], q4[1], q4[2], q4[3], id);
        for (let j = 0; j < 4; j++) { const O = own[q4[j]] || (own[q4[j]] = []); if (O.indexOf(id) < 0) O.push(id); }
      }
      if (++work > 200 && performance.now() > RM.t1) { work = 0; yield; }
    }
    TH = 0;
    /* pass 3: every point onto the shape it belongs to; where shapes meet, onto the edge between them, with a normal
       for each; where they are joined smoothly, onto the joined surface */
    const m = rmNew(), at = new Map(), e = h * 0.2, G = [0, 0, 0], As = [], Ms = [], CF = [], CS2 = [], IX = [], ONE = [], PX = [0, 0, 0];
    /* the way a function grows at a point, as a direction (times s) and how fast: from six points, or from three and the value there */
    const grad = (f, s, x, y, z, L) => { const gx = f(x + e, y, z, L) - f(x - e, y, z, L), gy = f(x, y + e, z, L) - f(x, y - e, z, L), gz = f(x, y, z + e, L) - f(x, y, z - e, L), l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; G[0] = gx * s / l; G[1] = gy * s / l; G[2] = gz * s / l; return l / (2 * e); };
    const gradQ = (f, s, x, y, z, d) => { const gx = f(x + e, y, z) - d, gy = f(x, y + e, z) - d, gz = f(x, y, z + e) - d, l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; G[0] = gx * s / l; G[1] = gy * s / l; G[2] = gz * s / l; return l / e; };
    const cw = [], put = (x, y, z, m1, m2, w) => { cw.push(m1, m2, w); return rmV(m, x, y, z, G[0], G[1], G[2]); };
    for (let v = 0; v < nv; v++) {
      const O = own[v]; if (!O) continue;
      const L = vl[v], x0 = vp[v * 3], y0 = vp[v * 3 + 1], z0 = vp[v * 3 + 2], g0 = field(x0, y0, z0, L); As.length = 0; for (let j = 0; j < O.length; j++) if (As.indexOf(O[j] >> 6) < 0) As.push(O[j] >> 6);
      const soft = Math.abs(g0 - F.v) > 1e-4;
      if (soft) {
        /* joined smoothly: one point for all, its colour mixed from the two nearest parts by how far into each other they are */
        let m1 = -1, m2 = -1, d1 = 1e9, d2 = 1e9; for (let j = 0; j < L.length; j++) { const i = L[j]; if (cutS[i] < 0) continue; const d = fs[i](x0, y0, z0); if (d < d1) { m2 = m1; d2 = d1; m1 = i; d1 = d; } else if (d < d2) { m2 = i; d2 = d; } }
        const kb = m2 < 0 ? 0 : Math.max(kOf[m1], kOf[m2]), w = kb > 0.004 ? Math.max(0, Math.min(1, 0.5 + 0.5 * (d2 - d1) / kb)) : 1;
        grad(field, 1, x0, y0, z0, L); const i = put(x0 - g0 * G[0], y0 - g0 * G[1], z0 - g0 * G[2], m1 < 0 ? O[0] & 63 : m1, m2 < 0 || w === 1 ? (m1 < 0 ? O[0] & 63 : m1) : m2, Math.round(255 * w * w * (3 - 2 * w))); for (let j = 0; j < O.length; j++) at.set(v * 4096 + O[j], i);
      } else {
        /* what the point must lie on: the surfaces it belongs to, and, where two colours meet on one surface, the line
           between them. Surfaces that meet here: one place on the edge between them, a point with its own normal for
           each. Surfaces that only pass near each other (the two faces of a thin wall): a place of its own on each */
        CF.length = CS2.length = Ms.length = IX.length = 0; for (let j = 0; j < As.length; j++) { CF.push(fs[As[j]]); CS2.push(cutS[As[j]]); IX.push(j); }
        for (let j = 0; j < O.length; j++) if (Ms.indexOf(O[j] & 63) < 0) Ms.push(O[j] & 63);
        for (let j = 1; j < Ms.length && j < 3; j++) if (As.indexOf(Ms[0]) < 0 || As.indexOf(Ms[j]) < 0) { const fa = fs[Ms[0]], fb = fs[Ms[j]]; CF.push((px, py, pz) => fa(px, py, pz) - fb(px, py, pz)); CS2.push(1); IX.push(CF.length - 1); }
        const solve = (idx) => {
          let x = x0, y = y0, z = z0; const n = idx.length;
          for (let it = 0; it < (n > 1 ? 4 : 2); it++) for (let j = 0; j < n; j++) { const c = idx[j], d = CF[c](x, y, z), l = it || n > 1 ? gradQ(CF[c], CS2[c], x, y, z, d) : grad(CF[c], CS2[c], x, y, z), st = CS2[c] * d / Math.max(l, 0.3); x -= st * G[0]; y -= st * G[1]; z -= st * G[2]; }
          if ((x - x0) ** 2 + (y - y0) ** 2 + (z - z0) ** 2 > 2.3 * h * h) return false;
          if (n > 1) for (let j = 0; j < n; j++) if (Math.abs(CF[idx[j]](x, y, z)) > 0.06 * h) return false;
          PX[0] = x; PX[1] = y; PX[2] = z; return Math.abs(field(x, y, z, L)) < 0.3 * h;
        };
        const each = (a, ok) => { if (ok) grad(fs[a], cutS[a], PX[0], PX[1], PX[2]); else { PX[0] = x0; PX[1] = y0; PX[2] = z0; grad(field, 1, x0, y0, z0, L); } for (let j = 0; j < O.length; j++) { const id = O[j]; if (id >> 6 !== a) continue; let i = -1; for (let q = 0; q < j; q++) if (O[q] === id) i = at.get(v * 4096 + id); if (i < 0) i = put(PX[0], PX[1], PX[2], id & 63, id & 63, 255); at.set(v * 4096 + id, i); } };
        if (solve(IX)) { const sx = PX[0], sy = PX[1], sz = PX[2]; for (let j = 0; j < As.length; j++) { PX[0] = sx; PX[1] = sy; PX[2] = sz; each(As[j], true); } }
        else for (let j = 0; j < As.length; j++) {
          /* not all of them meet here (a thin wall has two faces and an end in one cell): this surface with all but one of the
             others, then with one other, whichever edge is nearest; then alone */
          const nA = As.length, nC = CF.length; let ok = false, bd = 1e9, bx = 0, by = 0, bz = 0;
          const tryIt = () => { if (!solve(ONE)) return; const d = (PX[0] - x0) ** 2 + (PX[1] - y0) ** 2 + (PX[2] - z0) ** 2; if (d < bd) { bd = d; bx = PX[0]; by = PX[1]; bz = PX[2]; ok = true; } };
          if (nA > 3) for (let o2 = 0; o2 < nA; o2++) { if (o2 === j) continue; ONE.length = 0; for (let q = 0; q < nC; q++) if (q !== o2) ONE.push(q); tryIt(); }
          if (!ok && nA > 2) for (let o2 = 0; o2 < nA; o2++) { if (o2 === j) continue; ONE.length = 0; ONE.push(j, o2); for (let q = nA; q < nC; q++) ONE.push(q); tryIt(); }
          if (!ok && nC > nA) { ONE.length = 0; ONE.push(j); for (let q = nA; q < nC; q++) ONE.push(q); tryIt(); }
          if (!ok) { ONE.length = 0; ONE.push(j); tryIt(); }
          PX[0] = bx; PX[1] = by; PX[2] = bz; each(As[j], ok);
        }
      }
      if (++work > 60 && performance.now() > RM.t1) { work = 0; yield; }
    }
    yield; const by = {}; for (let q = 0; q < quads.length; q += 5) { const id = quads[q + 4], k = id & 63, Q = by[k] || (by[k] = []), a = at.get(quads[q] * 4096 + id), b = at.get(quads[q + 1] * 4096 + id), c = at.get(quads[q + 2] * 4096 + id), d = at.get(quads[q + 3] * 4096 + id); Q.push(a, b, c, a, c, d); if (!(q % 5000) && performance.now() > RM.t1) yield; }
    yield;
    mesh = rmDone(m, Object.keys(by).map((k) => ({ part: +k, q: by[k] }))); mesh.h = h; mesh.sdf = 1; mesh.cw = new Uint8Array(cw);
  }
  return mesh;
}

/* ----- the things of a picture: a mesh, a turn and a place for every part or joined group ----- */
function rmKeyOf(p) { const o = {}; for (const k in p) if (k !== 'at' && k !== 'rot' && k !== 'id' && k !== 'm' && k !== 'c') o[k] = p[k]; return o; }
function rmKeep(key, mesh) {
  RM.cache.set(key, mesh); RM.tris += mesh.nt;
  /* old meshes go when there are too many triangles (their buffers on the chip with them) */
  for (const [k, m] of RM.cache) { if (RM.tris < 9e5 || m === mesh) break; RM.cache.delete(k); RM.tris -= m.nt; m.dead = true; if (m.free) m.free(); }
}
/* gives way while meshes are made; then v.th is the list of things. Things that only moved keep their mesh and their light */
function* rmThings(v) {
  const r = v.r, G = rcGroups(r), old = v.th || [], out = [], fr = v.B.fr, D = { c: fr / 40, f: fr / 9 }, dk = Math.round(Math.log(fr) * 6), t0 = performance.now();
  let made = 0;
  for (const g of G) {
    const P = g.ids.map((i) => r.p[i]), one = P.length === 1 && !(P[0].s === 'tube' && RC_SEE[P[0].m]), a0 = P[0].at;
    const key = dk + (one ? JSON.stringify(rmKeyOf(P[0])) : JSON.stringify(P.map((p) => Object.assign(rmKeyOf(p), { at: p.at.map((x, a) => Math.round((x - a0[a]) * 1e4) / 1e4), rot: p.rot }))));
    let mesh = RM.cache.get(key);
    if (!mesh) {
      if (one) mesh = rmPart(P[0], D);
      else mesh = yield* rmSdf(P.map((p) => Object.assign({}, p, { at: p.at.map((x, a) => x - a0[a]) })), D, RM.u32 ? 150000 : 60000);
      rmKeep(key, mesh); made++; if (performance.now() > RM.t1) yield;
    }
    const T = one && P[0].rot ? rcTr(rcRot(P[0].rot)) : [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const th = { mesh, key, ids: g.ids, t: a0.slice(), M: new Float32Array([T[0][0], T[1][0], T[2][0], T[0][1], T[1][1], T[2][1], T[0][2], T[1][2], T[2][2]]), see: !!RC_SEE[P[0].m], c: g.c, R: g.R };
    if (mesh.cw) {
      /* the colours at the points of a joined group (as square roots in bytes) */
      const cw = mesh.cw, col = th.col = new Uint8Array(mesh.nv * 3), C = P.map((p) => rcLin(p.c || RC_TINT[p.m]));
      for (let i = 0; i < mesh.nv; i++) { const a = C[cw[i * 3]], b = C[cw[i * 3 + 1]], w = cw[i * 3 + 2] / 255; for (let c = 0; c < 3; c++) col[i * 3 + c] = Math.round(255 * Math.sqrt(b[c] + (a[c] - b[c]) * w)); }
    }
    const was = old.find((o) => o.key === key && !o.used && o.ids[0] === g.ids[0]); if (was) { was.used = 1; th.ao = was.ao; th.aob = was.aob; th.aov = was.aov; th.cob = was.cob; }
    out.push(th);
  }
  old.forEach((o) => { if (!o.used && RC.dropBuf) { if (o.aob) RC.dropBuf(o.aob); if (o.cob) RC.dropBuf(o.cob); } delete o.used; });
  v.th = out; v.tris = out.reduce((s, t) => s + t.mesh.nt, 0); v.verts = out.reduce((s, t) => s + t.mesh.nv, 0);
  if (made) v.mms = (v.mms || 0) + Math.round(performance.now() - t0);
}
/* a point of a thing in the scene */
function rmAt(th, i, o) { const p = th.mesh.p, M = th.M, x = p[i], y = p[i + 1], z = p[i + 2]; o[0] = M[0] * x + M[3] * y + M[6] * z + th.t[0]; o[1] = M[1] * x + M[4] * y + M[7] * z + th.t[1]; o[2] = M[2] * x + M[5] * y + M[8] * z + th.t[2]; }
function rmDir(th, i, o) { const p = th.mesh.n, M = th.M, x = p[i], y = p[i + 1], z = p[i + 2]; o[0] = M[0] * x + M[3] * y + M[6] * z; o[1] = M[1] * x + M[4] * y + M[7] * z; o[2] = M[2] * x + M[5] * y + M[8] * z; }

/* ----- light from around: how open each point is, four steps out along its normal (as the ray marcher did);
   see-through things shade nothing. The floor gets the same as a small picture (v.fao, RM_FA a side) ----- */
const RM_FA = 64;
function* rmAo(v) {
  const r = v.r, map = rcMapJS(r), P = [0, 0, 0], N = [0, 0, 0], t0 = performance.now(), fl = r.floor !== 0; let work = 0, skip = null;
  const open = (x, y, z, nx, ny, nz, nf) => { let o = 0, s = 1; for (let i = 0; i < 4; i++) { const hh = 0.02 + 0.12 * i; o += Math.max(-0.05, hh - map(x + nx * hh, y + ny * hh, z + nz * hh, skip, nf)) * s; s *= 0.7; } return Math.max(0, Math.min(1, 1 - 2.4 * o)); };
  for (const th of v.th) {
    const m = th.mesh, nv = m.nv, ao = new Uint8Array(nv).fill(255), mine = {}, see = (i) => !!RC_SEE[r.p[i].m]; th.ids.forEach((i) => { mine[i] = 1; });
    if (!th.see) {
      /* a joined group's own shape shades it the same wherever it stands: worked out once and kept with the mesh */
      if (m.sdf && !m.ao) {
        const own = new Uint8Array(nv); skip = (i) => !mine[i];
        for (let i = 0; i < nv; i++) { rmAt(th, i * 3, P); rmDir(th, i * 3, N); own[i] = Math.round(255 * open(P[0], P[1], P[2], N[0], N[1], N[2], true)); if (++work > 40 && performance.now() > RM.t1) { work = 0; yield; } }
        m.ao = own;
      }
      skip = m.ao ? (i) => mine[i] || see(i) : see;
      for (let i = 0; i < nv; i++) { rmAt(th, i * 3, P); rmDir(th, i * 3, N); const a = open(P[0], P[1], P[2], N[0], N[1], N[2], !fl); ao[i] = m.ao ? Math.round(m.ao[i] * a) : Math.round(255 * a); if (++work > 40 && performance.now() > RM.t1) { work = 0; yield; } }
    }
    th.ao = ao; th.aov = (th.aov || 0) + 1;
  }
  skip = (i) => !!RC_SEE[r.p[i].m];
  if (fl) {
    const S = v.B.fr * 2.2, c = v.B.fc, fa = new Uint8Array(RM_FA * RM_FA);
    for (let j = 0; j < RM_FA; j++) { for (let i = 0; i < RM_FA; i++) fa[j * RM_FA + i] = i && j && i < RM_FA - 1 && j < RM_FA - 1 ? Math.round(255 * open(c[0] + ((i + 0.5) / RM_FA * 2 - 1) * S, 0, c[2] + ((j + 0.5) / RM_FA * 2 - 1) * S, 0, 1, 0, true)) : 255; if (performance.now() > RM.t1) yield; }
    v.fao = { a: fa, c: [c[0], c[2]], S, n: (v.fao ? v.fao.n : 0) + 1 };
  } else v.fao = null;
  v.aoms = Math.round(performance.now() - t0);
}

/* Drawing the meshes of a picture from a recipe (task 3.7, in the part m/recipe.js after rcmesh.js).
   Ordinary, light WebGL (version 1 shaders, which WebGL 2 takes as well): three small programs that compile in a
   moment. One draws every thing and the floor: the lamp with a shadow from one shadow map (the floor's shadow is
   the things laid flat on it, blurred), light from around by how open each point is (worked out with the mesh),
   the sky mirrored in gloss and metal, grain on wood, stone, cloth and skin, and the film curve. Glass and liquid
   are drawn last over the rest: first they tint what is behind them, then their own shine is added; neither
   depends on the order, so nothing is sorted. One draws depth as the lamp sees it, one the sky.
   The shadow map is drawn again only when a thing has moved or another picture is drawn, not when it turns.
   Without WebGL the same meshes are drawn in JavaScript (rcSoft): lit at their points, small, in pieces of a few ms. */
const RD_COMMON = `
uniform vec3 uTop,uHor,uLC,uLD,uLB;uniform vec4 uFc;uniform float uEx;uniform vec2 uRes;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 tone(vec3 c){vec2 q=gl_FragCoord.xy/uRes-.5;c*=uEx*(1.-.4*dot(q,q));c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);return pow(c,vec3(.4545))+(h1(gl_FragCoord.xy)-.5)/255.;}
vec3 env(vec3 d,float sp){
 vec3 c=mix(uHor,uTop,pow(uFc.w<.5?abs(d.y):max(d.y,0.),.6));
 if(sp>.5)c+=uLC*(.35*pow(clamp(dot(d,uLD),0.,1.),48.)+.55*smoothstep(.9,.97,dot(d,uLB)));
 return c;}
`;
const RD_VS = `attribute vec3 aP,aN,aC;attribute float aA;uniform mat4 uVP,uSM;uniform mat3 uR;uniform vec3 uT;
varying vec3 vP,vN,vQ,vS,vC;varying float vA;
void main(){vec3 w=uR*aP+uT;vP=w;vQ=aP;vN=uR*aN;vA=aA;vC=aC*aC;vS=(uSM*vec4(w,1.)).xyz;gl_Position=uVP*vec4(w,1.);}`;
/* uM: x the material (10 the floor), y 0 solid, 1 see-through tint, 2 see-through shine, z how thick a liquid is */
const RD_FS = `uniform vec3 uRo,uGrd,uCol,uBc;uniform vec4 uM,uFa;uniform float uAmb,uFog,uPl,uSh,uBr;
uniform sampler2D uS,uF,uG;
varying vec3 vP,vN,vQ,vS,vC;varying float vA;
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec3 n3(vec3 x){vec3 i=floor(x),f=fract(x),r=vec3(0.);f=f*f*(3.-2.*f);
 for(int k=0;k<8;k++){vec3 o=vec3(mod(float(k),2.),mod(floor(float(k)/2.),2.),floor(float(k)/4.)),w=mix(1.-f,f,o);r+=h3(i+o)*w.x*w.y*w.z;}return r;}
float lamp(float nl){
 if(uSh<.5||vS.x<0.||vS.x>1.||vS.y<0.||vS.y>1.||vS.z>1.)return 1.;
 float r=0.,z=vS.z-.0012-.004*(1.-nl);
 for(int i=0;i<9;i++){vec2 o=(vec2(mod(float(i),3.),floor(float(i)/3.))-1.)*uSh;r+=step(z,dot(texture2D(uS,vS.xy+o).rgb,vec3(1.,1./255.,1./65025.)));}
 return r/9.;}
void main(){
 vec3 rd=normalize(vP-uRo),n=normalize(vN),a=uCol*vC;float k=uM.x,ao=vA,lit=1.;
 if(k>9.5){vec2 w=vP.xz-uBc.xz,uv=(vP.xz-uFa.xy)*uFa.z+.5;a*=1.-uPl*(1.-exp(-dot(w,w)/(uBr*uBr*5.)));ao=texture2D(uF,uv).r;lit=mix(1.,texture2D(uG,uv,uFa.w).r,.8);}
 if(k>8.5&&k<9.5){gl_FragColor=vec4(tone(a*1.8),1.);return;}
 if(k>2.5&&k<4.5){
  float nv=clamp(dot(-rd,n),0.,1.),fz=.04+.96*pow(1.-nv,5.);
  if(uM.y<1.5){vec3 t=exp(-(1.-a)*(k<3.5?.08/max(nv,.2):1.3*uM.z*(.6+.4*nv)))*(1.-fz)*(k<3.5?mix(1.,.6,pow(1.-nv,2.5)):1.);gl_FragColor=vec4(pow(t,vec3(.4545)),1.);}
  else gl_FragColor=vec4(pow(tone(1.25*fz*env(reflect(rd,n),1.)+uLC*pow(clamp(dot(n,normalize(uLD-rd)),0.,1.),90.)*.8),vec3(1.4)),1.);
  return;}
 if(k<.5||(k>4.5&&k<8.5)){
  vec3 z=vec3(0.),pp=vQ*(k>6.5&&k<7.5?vec3(2.5,19.,2.5):vec3(k<.5?50.:k<5.5?24.:k<6.5?70.:4.5));float w=.65;
  for(int o=0;o<2;o++){z+=w*n3(pp);pp=pp*3.1+z*3.;w=.35;}
  a*=1.+(k<.5?.03:k<5.5?.12:k<6.5?.16:k<7.5?.75:.8)*(z.x-.5);
  n=normalize(n+(k<.5?.025:k<5.5?.09:k<6.5?.16:k<7.5?.14:.26)*(z-.5));}
 float mt=k>1.5&&k<2.5?1.:0.,gl=(k>.5&&k<1.5)||k>9.5?1.:0.,fl=k>9.5?1.:0.,wr=k>4.5&&k<5.5?.45:0.;
 float nl=dot(n,uLD),df=clamp((nl+wr)/(1.+wr),0.,1.),nh=clamp(dot(n,normalize(uLD-rd)),0.,1.),fr=pow(clamp(1.+dot(n,rd),0.,1.),5.);
 if(k<9.5&&df>.001)lit=lamp(clamp(nl,0.,1.));
 vec3 li=uLC*lit;
 vec3 c=li*(mt>.5?a*(pow(nh,45.)*1.6+df*.2):a*df+vec3(gl>.5?pow(nh,70.)*(.8-.7*fl):pow(nh,16.)*.035));
 if(wr>0.)c+=a*vec3(1.,.4,.3)*.2*(1.-df)*uLC*ao;
 vec3 e=env(reflect(rd,n),1.)*ao;
 c+=a*mix(uGrd*.9,uTop*.6+uHor*.5,.5+.5*n.y)*uAmb*ao*(1.-.85*mt)+(mt>.5?a*e*.85:gl>.5?e*(.04+.5*fr)*(1.-.7*fl):k>5.5&&k<6.5?a*fr*.7*ao:vec3(0.));
 if(k>9.5){float t=length(vP-uRo),fg=1.-exp(-uFog*t*t);c=c*(1.-fg)+fg*uHor;}
 gl_FragColor=vec4(tone(c),1.);}`;
/* depth as the lamp sees it (packed in three bytes), or a thing laid flat on the floor along the light (uK.a > 0: its shade) */
const RD_DVS = `attribute vec3 aP;uniform mat4 uSC;uniform mat3 uR;uniform vec3 uT,uLD;uniform vec4 uK;
void main(){vec3 w=uR*aP+uT;if(uK.a>.5)w-=uLD*(w.y/uLD.y);gl_Position=uSC*vec4(w,1.);}`;
const RD_DFS = `uniform vec4 uK;
void main(){if(uK.a>.5){gl_FragColor=vec4(uK.rgb,1.);return;}vec3 e=fract(gl_FragCoord.z*vec3(1.,255.,65025.));e.xy-=e.yz/255.;gl_FragColor=vec4(e,1.);}`;
const RD_KVS = 'attribute vec2 aP;void main(){gl_Position=vec4(aP,1.,1.);}';
const RD_KFS = 'uniform mat3 uCam;uniform float uFl;void main(){gl_FragColor=vec4(tone(env(normalize(uCam*vec3((2.*gl_FragCoord.xy-uRes)/uRes.y,uFl)),1.)),1.);}';
const RD_SM = 1024, RD_FM = 256;

/* ----- the one WebGL canvas and the three programs every picture is drawn through ----- */
function rcGL() {
  if (RC.gl || RC.noGL) return RC.gl;
  const cv = document.createElement('canvas'), o = { antialias: true, depth: true, stencil: false, alpha: false, preserveDrawingBuffer: true }; cv.width = cv.height = 64;
  /* WebGL 2 where there is one: it tells when the chip is done without waiting for it (rcPoll). A picture is taken
     from the canvas in a later task than drew it, hence preserveDrawingBuffer */
  let gl = null, g2 = false; try { if (!window.__rcNoGL && RC.lost < 2) { gl = !window.__rcGL1 && !RC.no2 && cv.getContext('webgl2', o); g2 = !!gl; gl = gl || cv.getContext('webgl', o); } } catch (e) { gl = null; }
  if (!gl) { RC.noGL = true; rcWhy(RC.lost > 1 ? 'การ์ดจอหลุดสองครั้ง' : 'เบราว์เซอร์ไม่ให้ WebGL'); RM.u32 = true; return null; }
  if (gl.isContextLost()) { RC.lost++; rcWhy('การ์ดจอหลุดครั้งที่ ' + RC.lost + ' ตอนเริ่ม'); RM.u32 = true; return null; } /* taken back at once: drawn without it this time, asked for again next time */
  /* the context is lost: the pictures stay and a new one draws them again; lost twice, the meshes are drawn in JavaScript */
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (RC.cv !== cv) return; clearTimeout(RC.jt); rcWhy('การ์ดจอหลุดครั้งที่ ' + (RC.lost + 1) + (RC.job ? ' ตอนวาด' + RC.job.what + ' ' + RC.job.px + ' จุด' : ' ตอนว่าง')); RC.gl = RC.P = RC.cur = RC.job = RC.fa = null; RC.lost++; rcAll(); });
  /* a fence with nothing before it: one that answers tells that fences work here, so a picture that gets no answer
     later is a chip that is too slow, and nothing has to wait for it to find that out */
  RC.f0 = g2 ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null; if (g2) gl.flush();
  RC.g2 = g2; RC.gen++; RC.nf = RC.sig = 0; RC.hot = []; RC.par = gl.getExtension('KHR_parallel_shader_compile'); RC.hi = glHigh(gl);
  RM.u32 = g2 || !!gl.getExtension('OES_element_index_uint');
  try { const d = gl.getExtension('WEBGL_debug_renderer_info'); RC.gpu = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { RC.gpu = ''; }
  /* the programs start to compile now; with KHR_parallel_shader_compile nothing waits (rcReady asks each frame) */
  const pre = 'precision ' + (RC.hi ? 'highp' : 'mediump') + ' float;\n';
  const mk = (vs, fs, at) => {
    const sh = (type, x) => { const q = gl.createShader(type); gl.shaderSource(q, x); gl.compileShader(q); return q; };
    const pr = gl.createProgram(), f = sh(gl.FRAGMENT_SHADER, pre + fs); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, f); at.forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr);
    return { pr, fs: f, u: {} };
  };
  RC.P = mk(RD_VS, RD_COMMON + RD_FS, ['aP', 'aN', 'aA', 'aC']); RC.D = mk(RD_DVS, RD_DFS, ['aP']); RC.K = mk(RD_KVS, RD_COMMON + RD_KFS, ['aP']);
  const buf = (a) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return b; };
  RC.tri = buf([-1, -1, 3, -1, -1, 3]); RC.quad = buf([-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0]);
  /* the shadow map, the floor's shadow (with smaller copies of itself: read blurred), the floor's light from around */
  const tex = (w, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : mip === 0 ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mip == null ? gl.NEAREST : gl.LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((f) => gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE)); if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, w, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); return t; };
  const fbo = (t, w, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (depth) { const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, w); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); } const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return ok ? f : null; };
  RC.st = tex(RD_SM); RC.sf = RC.hi ? fbo(RC.st, RD_SM, true) : null; RC.gt = tex(RD_FM, 1); gl.generateMipmap(gl.TEXTURE_2D); RC.gf = fbo(RC.gt, RD_FM, false); RC.ft = tex(0, 0);
  if (!RC.sf) rcWhy('ไม่มีแผนที่เงา' + (RC.hi ? '' : ' (ไม่มี highp)'));
  RC.P.t0 = performance.now(); RC.cv = cv; RC.gl = gl; return gl;
}
/* are the programs there yet? false while they compile; one that does not link: once more with WebGL 1, then without the chip */
function rcReady() {
  const gl = RC.gl, P = RC.P; if (!gl || !P) return false; if (P.ok) return true;
  const now = performance.now(), all = [P, RC.D, RC.K];
  /* without the extension the first question waits for the compiler: give it a moment in its own process first */
  if (RC.par ? all.some((X) => !gl.getProgramParameter(X.pr, RC.par.COMPLETION_STATUS_KHR)) : now - P.t0 < 40) return false;
  for (const X of all) {
    if (!gl.getProgramParameter(X.pr, gl.LINK_STATUS) || window.__rcBadLink) { RC.err = String(gl.getShaderInfoLog(X.fs) || gl.getProgramInfoLog(X.pr) || 'link').slice(0, 300); rcWhy('โปรแกรมวาดใช้ไม่ได้บน ' + (RC.g2 ? 'WebGL 2' : 'WebGL 1') + ': ' + RC.err); RC.gl = RC.P = null; RC.noGL = !!RC.no2 || !RC.g2; RC.no2 = 1; return false; }
    for (let i = gl.getProgramParameter(X.pr, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(X.pr, i).name.replace('[0]', ''); X.u[n] = gl.getUniformLocation(X.pr, n); }
  }
  P.at = performance.now(); P.ms = Math.round(P.at - P.t0); return P.ok = true;
}
function rcRoom(w, h) { const c = RC.cv; if (c.width < w || c.height < h) { c.width = Math.min(2048, Math.max(c.width, w, 64)); c.height = Math.min(2048, Math.max(c.height, h, 64)); } }
RC.dropBuf = (b) => { if (RC.gl && b.gen === RC.gen) RC.gl.deleteBuffer(b.b); };
RC.gone = (v) => { (v.th || []).forEach((t) => { if (t.aob) RC.dropBuf(t.aob); if (t.cob) RC.dropBuf(t.cob); }); };
/* a mesh on the chip (again after the context was lost) */
function rcBufs(gl, m) {
  if (m.g && m.g.gen === RC.gen) return m.g;
  const g = m.g = { gen: RC.gen, p: gl.createBuffer(), n: gl.createBuffer(), i: gl.createBuffer(), ty: m.i.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, sz: m.i.BYTES_PER_ELEMENT };
  gl.bindBuffer(gl.ARRAY_BUFFER, g.p); gl.bufferData(gl.ARRAY_BUFFER, m.p, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, g.n); gl.bufferData(gl.ARRAY_BUFFER, m.n, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
  m.free = () => { if (RC.gl && g.gen === RC.gen) { RC.gl.deleteBuffer(g.p); RC.gl.deleteBuffer(g.n); RC.gl.deleteBuffer(g.i); } m.g = null; };
  return g;
}
/* the camera as a matrix: a point of the scene to the picture, nearer things in front */
function rcVP(C, W, H, near, far) {
  const sx = C.fl * H / W, A = (far + near) / (far - near), B = -2 * far * near / (far - near), d = (a) => a[0] * C.ro[0] + a[1] * C.ro[1] + a[2] * C.ro[2];
  return new Float32Array([C.uu[0] * sx, C.vv[0] * C.fl, C.ww[0] * A, C.ww[0], C.uu[1] * sx, C.vv[1] * C.fl, C.ww[1] * A, C.ww[1], C.uu[2] * sx, C.vv[2] * C.fl, C.ww[2] * A, C.ww[2], -d(C.uu) * sx, -d(C.vv) * C.fl, -d(C.ww) * A + B, -d(C.ww)]);
}
/* the lamp of a picture: its direction, and the scene as it sees it (to -1..1; k 0.5: to 0..1) */
function rcLamp(v) {
  const sky = RC_SKY[v.r.sky], ld = sky[4], ln = Math.hypot(ld[0], ld[1], ld[2]), LD = ld.map((x) => x / ln), LB = [-LD[2] * 0.6 + LD[0] * 0.4, 0.85, LD[0] * 0.6 + LD[2] * 0.4], lb = Math.hypot(LB[0], LB[1], LB[2]);
  let lu = [LD[2], 0, -LD[0]]; const ul = Math.hypot(lu[0], lu[2]) || 1; lu = lu.map((x) => x / ul); const lv = [LD[1] * lu[2] - LD[2] * lu[1], LD[2] * lu[0] - LD[0] * lu[2], LD[0] * lu[1] - LD[1] * lu[0]];
  const c = v.B.c, S = v.B.R + 0.05, mat = (k, o) => { const d = (a) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], q = k / S; return new Float32Array([lu[0] * q, lv[0] * q, -LD[0] * q, 0, lu[1] * q, lv[1] * q, -LD[1] * q, 0, lu[2] * q, lv[2] * q, -LD[2] * q, 0, -d(lu) * q + o, -d(lv) * q + o, d(LD) * q + o, 1]); };
  return { sky, LD, LB: LB.map((x) => x / lb), clip: mat(1, 0), unit: mat(0.5, 0.5) };
}
/* the whole picture, rw by rh in the corner of the canvas: every call returns at once, the chip draws afterwards */
function rcDraw(v, rw, rh) {
  const gl = RC.gl, P = RC.P, u = P.u, r = v.r, C = rcCam(v), B = v.B, far = Math.max(30, B.R * 14), fl = r.floor !== 0, L = v.lamp && v.lamp.gv === v.gv ? v.lamp : (v.lamp = Object.assign(rcLamp(v), { gv: v.gv }));
  const things = (prog, each) => {
    for (const th of v.th) {
      const g = rcBufs(gl, th.mesh); if (each(th, g) === false) continue;
      gl.uniformMatrix3fv(prog.u.uR, false, th.M); gl.uniform3fv(prog.u.uT, th.t);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.p); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.i);
      if (prog === P) {
        gl.bindBuffer(gl.ARRAY_BUFFER, g.n); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
        if (th.ao) {
          if (!th.aob || th.aob.gen !== RC.gen) th.aob = { gen: RC.gen, b: gl.createBuffer(), v: -1 };
          gl.bindBuffer(gl.ARRAY_BUFFER, th.aob.b); if (th.aob.v !== th.aov) { gl.bufferData(gl.ARRAY_BUFFER, th.ao, gl.STATIC_DRAW); th.aob.v = th.aov; }
          gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, 0, 0);
        } else { gl.disableVertexAttribArray(2); gl.vertexAttrib1f(2, 1); }
        /* a joined group: its colours are at its points */
        if (th.col) {
          if (!th.cob || th.cob.gen !== RC.gen) { th.cob = { gen: RC.gen, b: gl.createBuffer() }; gl.bindBuffer(gl.ARRAY_BUFFER, th.cob.b); gl.bufferData(gl.ARRAY_BUFFER, th.col, gl.STATIC_DRAW); }
          gl.bindBuffer(gl.ARRAY_BUFFER, th.cob.b); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.UNSIGNED_BYTE, true, 0, 0); gl.uniform3f(u.uCol, 1, 1, 1);
        } else { gl.disableVertexAttribArray(3); gl.vertexAttrib3f(3, 1, 1, 1); }
        for (const q of th.mesh.rg) { const p = r.p[th.ids[q.part]], k = RC_MATS.indexOf(p.m); if (!th.col) gl.uniform3fv(u.uCol, rcLin(p.c || RC_TINT[p.m])); gl.uniform4f(u.uM, k, th.pass || 0, Math.min(2.5, th.mesh.R * 1.25), 0); gl.drawElements(gl.TRIANGLES, q.n, g.ty, q.s * g.sz); }
      } else gl.drawElements(gl.TRIANGLES, th.mesh.i.length, g.ty, 0);
    }
  };
  gl.enableVertexAttribArray(0); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
  /* what the lamp sees, and the floor's shadow: only when the picture's things have changed or another picture was drawn last */
  if (RC.cur !== v || RC.curg !== v.gv) {
    const D = RC.D; gl.useProgram(D.pr); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.uniform3fv(D.u.uLD, L.LD);
    if (RC.sf) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, RC.sf); gl.viewport(0, 0, RD_SM, RD_SM); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(D.u.uSC, false, L.clip); gl.uniform4f(D.u.uK, 0, 0, 0, 0); gl.cullFace(gl.FRONT); things(D, (th) => !th.see); gl.cullFace(gl.BACK);
    }
    if (fl && RC.gf) {
      const S = B.fr * 2.2, c = B.fc;
      gl.bindFramebuffer(gl.FRAMEBUFFER, RC.gf); gl.viewport(0, 0, RD_FM, RD_FM); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(2, 2, RD_FM - 4, RD_FM - 4);
      gl.uniformMatrix4fv(D.u.uSC, false, new Float32Array([1 / S, 0, 0, 0, 0, 0, 0, 0, 0, 1 / S, 0, 0, -c[0] / S, -c[2] / S, 0, 1]));
      gl.uniform4f(D.u.uK, 0, 0, 0, 1); things(D, (th) => !th.see);
      gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); things(D, (th) => { if (!th.see) return false; const p = r.p[th.ids[0]], a = rcLin(p.c || RC_TINT[p.m]); gl.uniform4f(D.u.uK, 0.55 + 0.3 * a[0], 0.55 + 0.3 * a[1], 0.55 + 0.3 * a[2], 1); });
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, RC.gt); gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); RC.cur = v; RC.curg = v.gv;
  }
  if (RC.fa !== v.fao || RC.fav !== v) {
    RC.fa = v.fao; RC.fav = v; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, RC.ft); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (v.fao) gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, RM_FA, RM_FA, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, v.fao.a); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([255]));
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RC.st); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, RC.ft); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, RC.gt); gl.activeTexture(gl.TEXTURE0);
  gl.viewport(0, 0, rw, rh); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, rw, rh); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
  const sky = L.sky, fc = rcLin(r.floor || sky[6]).concat(fl ? 1 : 0), common = (X) => {
    const f = (n, x) => gl.uniform1f(X.u[n], x), f3 = (n, x) => gl.uniform3fv(X.u[n], x);
    gl.useProgram(X.pr); f3('uTop', rcLin(sky[0])); f3('uHor', rcLin(sky[1])); f3('uLC', sky[3]); f3('uLD', L.LD); f3('uLB', L.LB); gl.uniform4fv(X.u.uFc, fc); f('uEx', RC_EX); gl.uniform2f(X.u.uRes, rw, rh);
    return f;
  };
  let f = common(P);
  gl.uniformMatrix4fv(u.uVP, false, rcVP(C, rw, rh, Math.max(0.03, B.R * 0.02), far * 1.6)); gl.uniformMatrix4fv(u.uSM, false, L.unit); gl.uniform3fv(u.uRo, C.ro); gl.uniform3fv(u.uGrd, rcLin(sky[2])); gl.uniform3fv(u.uBc, B.c);
  f('uAmb', sky[5]); f('uFog', 4 / (far * far)); f('uPl', sky[9] || 0); f('uSh', RC.sf ? 1.25 / RD_SM : 0); f('uBr', B.R + 0.05);
  gl.uniform4f(u.uFa, B.fc[0], B.fc[2], 1 / (B.fr * 4.4), 0.8 + 14 * sky[8]); gl.uniform1i(u.uS, 0); gl.uniform1i(u.uF, 1); gl.uniform1i(u.uG, 2);
  gl.enableVertexAttribArray(1);
  things(P, (th) => { th.pass = 0; return !th.see; });
  gl.disableVertexAttribArray(3); gl.vertexAttrib3f(3, 1, 1, 1);
  if (fl) {
    gl.disableVertexAttribArray(2); gl.vertexAttrib1f(2, 1); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix3fv(u.uR, false, [far, 0, 0, 0, 1, 0, 0, 0, far]); gl.uniform3f(u.uT, B.c[0], 0, B.c[2]); gl.uniform3fv(u.uCol, fc.slice(0, 3)); gl.uniform4f(u.uM, 10, 0, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, RC.quad); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.enable(gl.CULL_FACE);
  }
  /* the sky behind everything */
  gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
  f = common(RC.K); gl.uniformMatrix3fv(RC.K.u.uCam, false, C.uu.concat(C.vv, C.ww)); f('uFl', C.fl);
  gl.bindBuffer(gl.ARRAY_BUFFER, RC.tri); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  /* glass and liquid: tint what is behind, then add their shine (neither depends on the order) */
  if (v.th.some((th) => th.see)) {
    gl.useProgram(P.pr); gl.enableVertexAttribArray(1); gl.depthMask(false); gl.enable(gl.BLEND);
    gl.blendFunc(gl.ZERO, gl.SRC_COLOR); things(P, (th) => { th.pass = 1; return th.see; });
    gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE); things(P, (th) => { th.pass = 2; return th.see; });
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
  }
}

/* ----- without the chip: the same meshes drawn in JavaScript, W by H, into out.img. Each point is lit once (no
   shadow between things; the floor has the things laid flat on it, blurred, and its light from around), the
   triangles are filled nearest first by depth. Gives way every few ms ----- */
function* rcSoft(v, W, H, out) {
  const r = v.r, C = rcCam(v), B = v.B, L = v.lamp && v.lamp.gv === v.gv ? v.lamp : rcLamp(v), sky = L.sky, far = Math.max(30, B.R * 14), fl = r.floor !== 0, ro = C.ro, LD = L.LD, LC = sky[3], amb = sky[5];
  const img = new ImageData(W, H), px = img.data, zb = new Float32Array(W * H).fill(1e9), top = rcLin(sky[0]), hor = rcLin(sky[1]), grd = rcLin(sky[2]), fcol = rcLin(r.floor || sky[6]), E = [0, 0, 0];
  const tone = (c) => { c *= RC_EX; c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return 255 * Math.pow(c < 0 ? 0 : c > 1 ? 1 : c, 0.4545); };
  const env = (dy) => { const k = Math.pow(fl ? Math.max(dy, 0) : Math.abs(dy), 0.6); for (let i = 0; i < 3; i++) E[i] = hor[i] + (top[i] - hor[i]) * k; };
  /* the floor's shadow: every thing flat on the floor along the light, as a small blurred picture */
  const MS = 96, S = B.fr * 2.2; let mask = v.smask && v.smask.gv === v.gv ? v.smask.m : null;
  if (fl && !mask) {
    const m = new Float32Array(MS * MS).fill(1), P = [0, 0, 0], q = new Float32Array(6);
    for (const th of v.th) {
      const I = th.mesh.i, dk = th.see ? 0.75 : 0;
      for (let t = 0; t < I.length; t += 3) {
        for (let j = 0; j < 3; j++) { rmAt(th, I[t + j] * 3, P); const k = P[1] / LD[1]; q[j * 2] = ((P[0] - LD[0] * k - B.fc[0]) / S * 0.5 + 0.5) * MS; q[j * 2 + 1] = ((P[2] - LD[2] * k - B.fc[2]) / S * 0.5 + 0.5) * MS; }
        const x0 = Math.max(1, Math.floor(Math.min(q[0], q[2], q[4]))), x1 = Math.min(MS - 2, Math.ceil(Math.max(q[0], q[2], q[4]))), y0 = Math.max(1, Math.floor(Math.min(q[1], q[3], q[5]))), y1 = Math.min(MS - 2, Math.ceil(Math.max(q[1], q[3], q[5])));
        const ar = (q[2] - q[0]) * (q[5] - q[1]) - (q[3] - q[1]) * (q[4] - q[0]), sg = ar < 0 ? -1 : 1;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const cx = x + 0.5, cy = y + 0.5; if (sg * ((q[2] - q[0]) * (cy - q[1]) - (q[3] - q[1]) * (cx - q[0])) >= -0.5 && sg * ((q[4] - q[2]) * (cy - q[3]) - (q[5] - q[3]) * (cx - q[2])) >= -0.5 && sg * ((q[0] - q[4]) * (cy - q[5]) - (q[1] - q[5]) * (cx - q[4])) >= -0.5) m[y * MS + x] = Math.min(m[y * MS + x], dk); }
        if (!(t % 3000) && performance.now() > RM.t1) yield;
      }
    }
    const b = new Float32Array(MS * MS), rad = Math.max(1, Math.round(1 + 10 * sky[8]));
    for (let pass = 0; pass < 2; pass++) { const a = pass ? b : m, o = pass ? m : b, st = pass ? MS : 1; for (let i = 0; i < MS * MS; i++) { let s = 0, n = 0; for (let d = -rad; d <= rad; d++) { const j = i + d * st; if (j >= 0 && j < MS * MS) { s += a[j]; n++; } } o[i] = s / n; } yield; }
    mask = m; v.smask = { gv: v.gv, m };
  }
  const tex = (a, n, x, z) => { const fx = ((x - B.fc[0]) / S * 0.5 + 0.5) * n - 0.5, fz = ((z - B.fc[2]) / S * 0.5 + 0.5) * n - 0.5, ix = Math.floor(fx), iz = Math.floor(fz); if (ix < 0 || iz < 0 || ix >= n - 1 || iz >= n - 1) return 1; const tx = fx - ix, i = iz * n + ix, p = a[i] + (a[i + 1] - a[i]) * tx, q = a[i + n] + (a[i + n + 1] - a[i + n]) * tx; return p + (q - p) * (fz - iz); };
  /* behind everything: the sky, and the floor point by point */
  const pl = sky[9] || 0, br2 = (B.R + 0.05) * (B.R + 0.05) * 5, fog = 4 / (far * far), fa = v.fao && v.aor === v.tr ? v.fao.a : null;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = (2 * x + 1 - W) / H, w = -(2 * y + 1 - H) / H; let dx = C.uu[0] * u + C.vv[0] * w + C.ww[0] * C.fl, dy = C.uu[1] * u + C.vv[1] * w + C.ww[1] * C.fl, dz = C.uu[2] * u + C.vv[2] * w + C.ww[2] * C.fl; const l = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;
      const o = (y * W + x) * 4, vg = 1 - 0.4 * (((x + 0.5) / W - 0.5) ** 2 + ((y + 0.5) / H - 0.5) ** 2), t = fl && dy < -1e-4 && ro[1] > 0 ? -ro[1] / dy : 1e9;
      if (t < far) {
        const X = ro[0] + dx * t, Z = ro[2] + dz * t, wx = X - B.c[0], wz = Z - B.c[2], dim = 1 - pl * (1 - Math.exp(-(wx * wx + wz * wz) / br2)), ao = fa ? tex(fa, RM_FA, X, Z) / 255 : 1, sh = mask ? tex(mask, MS, X, Z) : 1, fg = 1 - Math.exp(-fog * t * t);
        for (let i = 0; i < 3; i++) px[o + i] = tone(((fcol[i] * dim * (LC[i] * LD[1] * sh * sh + (grd[i] * 0.9 + (top[i] * 0.6 + hor[i] * 0.5 - grd[i] * 0.9)) * amb * ao)) * (1 - fg) + fg * hor[i]) * vg);
      } else { env(dy); for (let i = 0; i < 3; i++) px[o + i] = tone(E[i] * vg); }
      px[o + 3] = 255;
    }
    if (performance.now() > RM.t1) yield;
  }
  /* the things: their points lit and put on the picture, then their triangles; glass and liquid after the rest */
  const P = [0, 0, 0], N = [0, 0, 0], sxk = C.fl * H / 2, near = Math.max(0.03, B.R * 0.02); let sc = RC.sv || (RC.sv = new Float32Array(1 << 16));
  const pow = Math.pow, cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), E2 = [0, 0, 0];
  for (let pass = 0; pass < 2; pass++) for (const th of v.th) {
    if (!!th.see !== !!pass) continue;
    const m = th.mesh, nv = m.nv, ao = v.aor === v.tr ? th.ao : null, part = new Uint8Array(nv); if (sc.length < nv * 9) sc = RC.sv = new Float32Array(nv * 9);
    m.rg.forEach((g) => { for (let t = g.s; t < g.s + g.n; t++) part[m.i[t]] = g.part; });
    for (let i = 0; i < nv; i++) {
      rmAt(th, i * 3, P); rmDir(th, i * 3, N); const p = r.p[th.ids[part[i]]], k = RC_MATS.indexOf(p.m), o = i * 9; let a = p.lin || (p.lin = rcLin(p.c || RC_TINT[p.m]));
      if (th.col) { a = E2; for (let c = 0; c < 3; c++) a[c] = (th.col[i * 3 + c] / 255) ** 2; }
      let dx = P[0] - ro[0], dy = P[1] - ro[1], dz = P[2] - ro[2]; const zc = dx * C.ww[0] + dy * C.ww[1] + dz * C.ww[2], dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
      sc[o] = zc > near ? W / 2 + (dx * C.uu[0] + dy * C.uu[1] + dz * C.uu[2]) / zc * sxk : 0; sc[o + 1] = zc > near ? H / 2 - (dx * C.vv[0] + dy * C.vv[1] + dz * C.vv[2]) / zc * sxk : 0; sc[o + 2] = zc > near ? zc : -1;
      dx /= dl; dy /= dl; dz /= dl;
      const nl = N[0] * LD[0] + N[1] * LD[1] + N[2] * LD[2], nd = N[0] * dx + N[1] * dy + N[2] * dz, fr = pow(cl(1 + nd), 5), ry = dy - 2 * nd * N[1], A = ao ? ao[i] / 255 : 1;
      let hx = LD[0] - dx, hy = LD[1] - dy, hz = LD[2] - dz; const hl = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1, nh = cl((N[0] * hx + N[1] * hy + N[2] * hz) / hl);
      env(ry);
      if (pass) {
        const nvw = cl(-nd), fz = 0.04 + 0.96 * pow(1 - nvw, 5), th2 = k === 3 ? 0.08 / Math.max(nvw, 0.2) : 1.3 * Math.min(2, m.R * 0.8) * (0.5 + 0.5 * nvw);
        for (let c = 0; c < 3; c++) { sc[o + 3 + c] = pow(Math.exp(-(1 - a[c]) * th2) * (1 - fz), 0.4545); sc[o + 6 + c] = tone(fz * E[c] + LC[c] * pow(nh, 90) * 0.8); }
      } else if (k === 9) { for (let c = 0; c < 3; c++) sc[o + 3 + c] = tone(a[c] * 1.8); }
      else {
        const mt = k === 2, gl = k === 1, wr = k === 5 ? 0.45 : 0, df = cl((nl + wr) / (1 + wr)), hm = 0.5 + 0.5 * N[1];
        for (let c = 0; c < 3; c++) {
          let q = LC[c] * (mt ? a[c] * (pow(nh, 45) * 1.6 + df * 0.2) : a[c] * df + (gl ? pow(nh, 70) * 0.8 : pow(nh, 16) * 0.035));
          q += a[c] * (grd[c] * 0.9 + (top[c] * 0.6 + hor[c] * 0.5 - grd[c] * 0.9) * hm) * amb * A * (mt ? 0.15 : 1) + (mt ? a[c] * E[c] * A * 0.85 : gl ? E[c] * A * (0.04 + 0.5 * fr) : k === 6 ? a[c] * fr * 0.7 * A : 0);
          sc[o + 3 + c] = tone(q);
        }
      }
      if (!(i % 400) && performance.now() > RM.t1) yield;
    }
    const I = m.i;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 9, b = I[t + 1] * 9, c = I[t + 2] * 9; if (sc[a + 2] < 0 || sc[b + 2] < 0 || sc[c + 2] < 0) continue;
      const ax = sc[a], ay = sc[a + 1], bx = sc[b], by = sc[b + 1], cx = sc[c], cy = sc[c + 1], ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (ar >= -1e-6) continue;   /* facing away (the picture's y runs down) */
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5)), ia = 1 / ar;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const fx = x + 0.5, fy = y + 0.5, w0 = ((cx - bx) * (fy - by) - (cy - by) * (fx - bx)) * ia, w1 = ((ax - cx) * (fy - cy) - (ay - cy) * (fx - cx)) * ia, w2 = 1 - w0 - w1;
        if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
        const z = sc[a + 2] * w0 + sc[b + 2] * w1 + sc[c + 2] * w2, zi = y * W + x; if (z >= zb[zi]) continue;
        const o = zi * 4;
        if (pass) for (let j = 0; j < 3; j++) { const d = px[o + j] * (sc[a + 3 + j] * w0 + sc[b + 3 + j] * w1 + sc[c + 3 + j] * w2); px[o + j] = d + (sc[a + 6 + j] * w0 + sc[b + 6 + j] * w1 + sc[c + 6 + j] * w2) * (1 - d / 255); }
        else { zb[zi] = z; px[o] = sc[a + 3] * w0 + sc[b + 3] * w1 + sc[c + 3] * w2; px[o + 1] = sc[a + 4] * w0 + sc[b + 4] * w1 + sc[c + 4] * w2; px[o + 2] = sc[a + 5] * w0 + sc[b + 5] * w1 + sc[c + 5] * w2; }
      }
      if (!(t % 1500) && performance.now() > RM.t1) yield;
    }
  }
  out.img = img;
}

/* Hands on a picture from a recipe (task 3.7, round three; in the part m/recipe.js after recipe.js). No AI, and no
   compile: a part that moves is the same mesh somewhere else (only a joined group whose own parts move against each
   other is meshed again).
   - turning: a drag turns the picture, two fingers or the wheel bring it nearer, a double tap puts all back
   - lifting a part out: hold still on it for a moment, then drag; it comes away with its label and stays there
   - taking apart: one slider from whole to apart; every part moves away from the middle (things on a floor keep
     their feet on it, a thing inside another rises out of it); parts joined smoothly or carved (k, cut) are one thing
   - putting together a thing at a time, with its label, for teaching: each new thing flies in to its place
   The recipe itself is never changed: the picture draws a copy with the places of the moment (rpBuild).
   rpBar(v) is the one quiet row of controls of a picture; whoever shows the picture puts it under it. */
const RP_HOLD = 350, RP_K = 0.55;
function rpState(v) {
  if (v.rp) return v.rp;
  const F = v.r, grp = [], box = [], E = [], C = v.B.fc, fr = v.B.fr, fl = F.floor !== 0;
  rcGroups(F).forEach((g, n) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    g.ids.forEach((i) => { grp[i] = n; if (!F.p[i].cut) rcAabb(F.p[i]).forEach((c) => { for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], c[a]); hi[a] = Math.max(hi[a], c[a]); } }); });
    box.push({ lo, hi, c: lo.map((x, a) => (x + hi[a]) / 2), vol: (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]), r: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 });
  });
  /* where each thing is when all is apart, the large ones first: away from the middle; out of the smallest thing it
     sits in (upwards where there is a floor) */
  box.map((b, n) => n).sort((a, b) => box[b].vol - box[a].vol).forEach((n) => {
    const b = box[n]; let h = -1;
    box.forEach((q, m) => { if (m !== n && E[m] && q.vol > b.vol * 1.5 && b.c.every((x, a) => x > q.lo[a] && x < q.hi[a]) && (h < 0 || q.vol < box[h].vol)) h = m; });
    if (h < 0) E[n] = [(b.c[0] - C[0]) * RP_K, fl ? Math.max(0, b.lo[1]) * RP_K : (b.c[1] - C[1]) * RP_K, (b.c[2] - C[2]) * RP_K];
    else {
      const q = box[h], e = E[h]; let d = b.c.map((x, a) => x - q.c[a]), len = Math.hypot(d[0], d[1], d[2]);
      if (fl) E[n] = [e[0] + d[0] * RP_K, e[1] + q.hi[1] - b.lo[1] + 0.06 * fr, e[2] + d[2] * RP_K];
      else { if (len < 0.03 * fr) { d = [0, 1, 0]; len = 1; } const far = Math.max(len * RP_K, q.r + b.r * 0.6 - len); E[n] = e.map((x, a) => x + d[a] / len * far); }
    }
  });
  /* fd: the distance from which all of it fits as it is now; the camera keeps its share of that */
  const d0 = v.dist, fd = rcFit(v, 1 / (v.o.ar || 0.75)); v.dist = d0;
  v.rp = { F, n: box.length, grp, box, E, fd, t: 0, man: {}, step: 0, fly: null, map: F.p.map((p, i) => i) };
  return v.rp;
}
/* how far thing n is from its place now */
function rpOff(S, n) {
  const m = S.man[n] || [0, 0, 0], k = S.t * S.t * (3 - 2 * S.t) + (S.fly && S.fly.n === n ? S.fly.k : 0), e = S.E[n];
  return [e[0] * k + m[0], e[1] * k + m[1], e[2] * k + m[2]];
}
/* the copy that is drawn: the things shown, each where it is now; the labels of what is shown. One build a frame */
function rpBuild(v, fit) {
  const S = rpState(v); S.fit = S.fit || fit;
  if (S.raf) return; S.raf = requestAnimationFrame(() => {
    S.raf = 0; if (!v.cv.isConnected) return;
    const F = S.F, p = [], all = [], ids = {}; S.map = [];
    F.p.forEach((q, i) => { const n = S.grp[i], o = rpOff(S, n), m = Object.assign({}, q, { at: [q.at[0] + o[0], q.at[1] + o[1], q.at[2] + o[2]] }); all.push(m); if (S.step && n >= S.step) return; p.push(m); S.map.push(i); if (q.id) ids[q.id] = 1; });
    v.r = Object.assign({}, F, { p, l: F.l.filter((L) => (L.on ? ids[L.on] : !S.step || S.step >= S.n)) });
    v.B = Object.assign(rcBounds(v.r), { fc: v.B.fc, fr: v.B.fr }); v.grp = v.tr = null; v.js = rcJS(v.r); v.sides = {}; if (RC.cur === v) RC.cur = null;
    /* taken apart it is wider: the camera steps back so that all of it (what a step hides too) fills the same
       share of the picture as before */
    if (S.fit) { const z = v.dist / S.fd, c = v.B.corners; v.B.corners = rcBounds(Object.assign({}, F, { p: all })).corners; S.fd = rcFit(v, 1 / (v.o.ar || 0.75)); v.dist = S.fd * z; v.B.corners = c; S.fit = 0; }
    RC.busy = performance.now(); rcAgain(v);
  });
}
/* the thing under a point of the canvas (client pixels): which, and how far along the camera's view */
function rpPick(v, cx, cy) {
  const S = rpState(v), b = v.cv.getBoundingClientRect(), C = rcCam(v), u = (2 * (cx - b.left) - b.width) / b.height, w = -(2 * (cy - b.top) - b.height) / b.height;
  const rd = [0, 1, 2].map((a) => C.uu[a] * u + C.vv[a] * w + C.ww[a] * C.fl), rl = Math.hypot(rd[0], rd[1], rd[2]), hit = rcMarchJS(v.js, C.ro, rd.map((x) => x / rl), Math.max(30, v.B.R * 14));
  return hit && hit[1] ? { n: S.grp[S.map[hit[1] - 1]], k: 2 * hit[0] * C.fl / rl / (C.fl * b.height), C } : null;
}
/* the lifted thing follows the finger across the picture; it stays above the floor and near the scene */
function rpDrag(v, L, dx, dy) {
  const S = v.rp, m = S.man[L.n] || [0, 0, 0], C = L.C, base = rpOff(S, L.n)[1] - m[1], lim = v.B.fr * 2.5;
  for (let a = 0; a < 3; a++) m[a] = Math.max(-lim, Math.min(lim, m[a] + (C.uu[a] * dx - C.vv[a] * dy) * L.k));
  if (S.F.floor !== 0) m[1] = Math.max(m[1], -S.box[L.n].lo[1] - base);
  S.man[L.n] = m; rpBuild(v);
}
/* all back: every thing in its place, whole */
function rpHome(v) {
  const S = v.rp; if (!S || (!S.t && !Object.keys(S.man).length)) return;
  S.man = {}; S.t = 0; if (S.sl) S.sl.value = 0; rpBuild(v, 1);
}
function rpStep(v, k) {
  const S = rpState(v), was = S.step; S.step = Math.max(0, Math.min(S.n, k)); S.man = {}; S.t = 0; if (S.sl) S.sl.value = 0;
  cancelAnimationFrame(S.fr); S.fly = null;
  /* the thing that joins flies in from where it is when all is apart */
  if (S.step > was && was && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    const t0 = performance.now(), go = () => { const u = Math.min(1, (performance.now() - t0) / 450); S.fly = u < 1 ? { n: S.step - 1, k: (1 - u) * (1 - u) } : null; rpBuild(v); if (u < 1) S.fr = requestAnimationFrame(go); };
    S.fly = { n: S.step - 1, k: 1 }; S.fr = requestAnimationFrame(go);
  }
  rpBuild(v, 1); rpBarSync(v);
}
/* ----- the one row of controls ----- */
function rpBar(v) {
  const S = rpState(v), bar = document.createElement('div'); bar.className = 'rpbar'; S.bar = bar;
  if (S.n < 2) { bar.hidden = true; return bar; }
  if (!document.getElementById('rpStyle')) {
    const st = document.createElement('style'); st.id = 'rpStyle';
    st.textContent = '.rpbar{display:flex;align-items:center;gap:8px;margin:6px 2px 0;font-size:13px;min-height:44px}.rpbar label{display:flex;align-items:center;gap:8px;flex:1 1 auto;min-width:0;white-space:nowrap;opacity:.8}'
      + '.rpbar input[type=range]{flex:1 1 60px;min-width:60px;height:44px;margin:0}.rpbar .btn{font-size:13px;padding:0 10px;flex:0 0 auto}.rpbar .rpn{line-height:44px;flex:1 1 auto;text-align:center;white-space:nowrap;opacity:.8}.rpbar [hidden]{display:none}@media(max-width:480px){.rpbar{gap:4px}.rpbar .btn{padding:0 6px}.rpbar .rpn{font-size:12px}}';
    document.head.appendChild(st);
  }
  const B = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = t; b.onclick = f; return b; };
  const lab = document.createElement('label'), sp = document.createElement('span'), sl = document.createElement('input'); sp.textContent = 'แยกชิ้นส่วน'; sl.type = 'range'; sl.min = 0; sl.max = 100; sl.value = 0; sl.setAttribute('aria-label', 'แยกชิ้นส่วน จากประกอบอยู่ถึงแยกออก');
  sl.oninput = () => { S.t = sl.value / 100; rpBuild(v, 1); }; lab.append(sp, sl); S.sl = sl;
  S.ui = { lab, one: B('ประกอบทีละชิ้น', () => rpStep(v, 1)), prev: B('ก่อนหน้า', () => rpStep(v, S.step - 1)), num: document.createElement('span'), next: B('ถัดไป', () => rpStep(v, S.step + 1)), all: B('ครบทุกชิ้น', () => rpStep(v, 0)) };
  S.ui.num.className = 'rpn'; S.ui.num.setAttribute('aria-live', 'polite');
  bar.append(lab, S.ui.one, S.ui.prev, S.ui.num, S.ui.next, S.ui.all); rpBarSync(v);
  return bar;
}
function rpBarSync(v) {
  const S = v.rp, U = S && S.ui; if (!U) return; const on = !!S.step;
  U.lab.hidden = U.one.hidden = on; U.prev.hidden = U.num.hidden = U.next.hidden = U.all.hidden = !on;
  U.prev.disabled = S.step < 2; U.next.disabled = S.step >= S.n; U.num.textContent = 'ชิ้นที่\u00a0' + S.step + ' จาก\u00a0' + S.n;
}
/* ----- the fingers on the picture ----- */
function rcPointer(v) {
  const cv = v.cv, P = new Map(); let last = 0, tap = 0, pinch = 0, hold = 0, lift = null;
  cv.style.touchAction = 'none';
  const change = () => rcAgain(v);
  cv.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine without it */ }
    P.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY]); v.act = true; e.preventDefault(); e.stopPropagation();
    clearTimeout(hold); lift = null;
    if (P.size === 2) { const a = [...P.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); }
    else {
      /* held still on a thing: it is lifted (a small start towards the eye shows that it has come loose) */
      const id = e.pointerId; hold = setTimeout(() => {
        const q = P.get(id); if (!q || P.size !== 1 || Math.hypot(q[0] - q[2], q[1] - q[3]) > 6) return;
        lift = rpPick(v, q[0], q[1]); if (!lift) return;
        const S = v.rp, m = S.man[lift.n] || [0, 0, 0], s = v.B.fr * 0.05; S.man[lift.n] = m.map((x, a) => x + (lift.C.vv[a] - lift.C.ww[a] * 0.6) * s); cv.style.cursor = 'grabbing'; rpBuild(v);
      }, RP_HOLD);
    }
  });
  cv.addEventListener('pointermove', (e) => {
    const q = P.get(e.pointerId); if (!q) return; e.preventDefault();
    const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY;
    if (lift) { RC.busy = performance.now(); return rpDrag(v, lift, dx, dy); }
    if (P.size === 1) { if (Math.hypot(q[0] - q[2], q[1] - q[3]) > 6) clearTimeout(hold); v.yaw -= dx * 0.45; v.pitch = Math.max(-8, Math.min(85, v.pitch + dy * 0.35)); }
    if (P.size === 2) { const a = [...P.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch > 10) v.dist = Math.max(v.B.R * 0.9, Math.min(v.B.R * 8, v.dist * pinch / d)); pinch = d; }
    change();
  });
  const up = (e) => {
    const q = P.get(e.pointerId); if (!q) return; P.delete(e.pointerId);
    if (!P.size) {
      clearTimeout(hold); v.act = false; cv.style.cursor = ''; rcAgain(v);
      const moved = Math.hypot(e.clientX - q[2], e.clientY - q[3]) > 10 || lift, t = e.timeStamp; lift = null;
      if (!moved && t - tap < 330) { v.yaw = v.yaw0; v.pitch = v.pitch0; v.dist = v.dist0; v.sides = {}; tap = 0; rpHome(v); change(); } else if (!moved) tap = t;
    }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const t = performance.now(); v.dist = Math.max(v.B.R * 0.9, Math.min(v.B.R * 8, v.dist * Math.exp(e.deltaY * 0.0015))); v.act = t - last < 200; last = t; change(); clearTimeout(v.wt); v.wt = setTimeout(() => { v.act = false; change(); }, 220); }, { passive: false });
}

/* The sheet to try pictures from a recipe (task 3.7, proof of the idea; in the part m/recipe.js after recipe.js).
   Six recipes from different subjects, written the way the AI is asked to write them (rcPrompt), each a picture that
   turns; a box to have the AI compose a new one from words; the recipe of each picture to read and change; and the
   numbers the owner asked for (recipe size, first picture, frames a second while turning), to copy and send. */
/* rcPrompt: what the AI is asked (moved here from recipe.js so the renderer stays under 60 KB) (same signature: words in, instruction out; AI.run adds the language).
   Richer pictures under the same limits: scale, proportion, how k / cut / lathe / tube are used, materials, the camera,
   the sky, and one compact example (a mug of tea) that uses a lathe, a tube joined smoothly and a liquid. The example passes
   rcCheck as it stands. */
function rcPrompt(words) {
  return 'Compose a 3D picture of: ' + String(words).slice(0, 600) + '\n'
    + 'An app draws it from simple shapes with soft light, shadows, glass and liquid that bends light. Build it the way a sculptor or a good diagram maker would: recognisable, in true proportion, with the parts a learner needs to see clearly, and with real detail where it teaches (a lip on a vessel, a bevel on a block, a taper on a limb), not a pile of plain balls and boxes. No text, letters or numbers inside the picture.\n'
    + 'Answer with ONE JSON object only, no other words:\n'
    + '{"t":"short title","sky":"studio|day|dusk|night","floor":"#rrggbb" or 0,"cam":[yaw,pitch,distance],"p":[parts],"l":[labels]}\n'
    + 'A part: {"id":"name","s":"shape","at":[x,y,z],"rot":[x,y,z degrees],"m":"material","c":"#rrggbb", sizes}. Use "id" only on parts a label points to. Round numbers to 2 decimals. Keep the whole answer under 3,800 characters and at most 40 parts: a few parts of well chosen shapes beat many tiny ones.\n'
    + 'Scale and place: y is up, the floor is the plane y=0 and things stand on it (a part sitting on the floor has its lowest point at y=0, so a cylinder of height h stands at y=h/2). Make the whole subject about 3 to 6 units wide or tall, centred near x=0 z=0. Compare sizes honestly (a door is about 2.2, a person 1.7, a cup 0.4). Do not put two surfaces in exactly the same plane (nudge by 0.01 to 0.03).\n'
    + 'Shapes (every part is centred on "at" unless said):\n'
    + ' ball  "r": radius, or [rx,ry,rz] for an egg, a lens, a flat dish or a bean\n'
    + ' box   "size":[w,h,d], "rd": rounded edges (0.02 to 0.1 makes a block look made, not computed)\n'
    + ' cyl   "r","h" upright along y, "rd" (rolled edge)\n'
    + ' cone  "r" bottom radius, "r2" top radius (a cut cone), "h"\n'
    + ' torus "R" ring radius, "r" thickness; it lies flat around y, use "rot":[90,0,0] or [0,0,90] to stand it up (rims, rings, wheels, handles)\n'
    + ' tube  "pts":[[x,y,z],...] 2 to 8 points relative to "at", "r" at the start, "r2" at the end (pipes, vessels, legs, stems, roots, lava, rays). More points make a curve: put a point at every bend\n'
    + ' lathe "pts":[[radius,y],...] 2 to 12 points of a profile turned around y, y measured from "at" (so "at" is the base); with "th" it is a hollow wall of that thickness (bottles, beakers, flasks, cups, bowls), without it a solid (vases, bells, domes, columns, a liquid that fills a vessel). Use all 12 points for mouldings, a lip, a shoulder, a taper\n'
    + ' slab  "pts":[[x,y],...] 3 to 12 corners of an outline in the xy plane pushed along z for depth "d", "rd" (roofs, leaves, wings, signs, a cross section)\n'
    + 'Joining: a part with "k" (0.05 to 0.5) melts smoothly into the chain of parts before it (organic forms, a handle on a cup, a neck on a body); a part with "cut":1 carves its own shape out of that chain (holes, a cutaway window, a hollow, a recess). The chain starts at a part without k or cut. Cutaway recipe: solid or shell, then a big box with "cut":1 over one quarter (for example size [5,5,5] centred [2.5,2.5,2.5] removes the front right upper corner, which faces a camera at yaw 40), so the inside shows. A glowing or coloured thing inside that must show on the cut face is a separate chain of its own, followed by the same cut box moved 0.03 further out.\n'
    + 'Materials: matte, gloss (paint, plastic, enamel), metal, glass (clear, c tints it), liquid (water, solutions; clear and tinted by c, make it a little smaller than the inside of its vessel and as a solid lathe or cylinder), skin (soft tissue, wax, fruit, organs, subsurface glow), cloth, wood, stone (rough rock, plaster, concrete), glow (flames, lava, lamps, screens; drawn bright and flat, so give it a deeper, more saturated colour than you want to see). Liquid inside thin glass looks pale, so for a thin tube make the contents gloss. Choose believable colours for the subject (muted for stone and soil, saturated for labels and highlights).\n'
    + 'Sky and camera: studio for objects and apparatus, day for outdoors, dusk for drama, night for light and glow. "floor" is the ground colour, 0 for a floating object or when the subject has its own base. cam is [yaw, pitch, distance]: yaw 20 to 45 looks from the front slightly right, pitch 12 to 30 looks down, distance 0 fits everything, or a number about 0.7 times the fitted size to fill the picture. For a diagram that lies along x (a bench, a ray diagram) use a small yaw (10 to 20).\n'
    + 'Labels: up to 12, {"t":"short label","on":"part id"}, in the language of the request; name the parts a learner should know, and point at the part itself.\n'
    + 'Example: {"t":"Mug of tea","sky":"studio","floor":"#d9d3c8","cam":[30,28,0],"p":[{"id":"mug","s":"lathe","pts":[[0,0],[0.62,0],[0.66,0.06],[0.66,1.2],[0.7,1.26]],"th":0.08,"m":"gloss","c":"#c8452f"},{"id":"handle","s":"tube","at":[0.68,0.62,0],"pts":[[0,0.42,0],[0.2,0.46,0],[0.38,0.36,0],[0.46,0.12,0],[0.46,-0.12,0],[0.38,-0.36,0],[0.2,-0.4,0],[0,-0.38,0]],"r":0.07,"k":0.05,"m":"gloss","c":"#c8452f"},{"id":"tea","s":"lathe","pts":[[0,0.12],[0.56,0.12],[0.58,1.05],[0,1.05]],"m":"liquid","c":"#a8561a"}],"l":[{"t":"mug","on":"mug"},{"t":"handle","on":"handle"},{"t":"tea","on":"tea"}]}';
}

const RC_SAMPLES = [
  { id: 'lab', subj: 'เคมี', r: { t: 'อุปกรณ์แล็บกับสารละลาย', sky: 'studio', floor: '#d9d5cd', cam: [24, 20, 7.6], p: [
    { id: 'beaker', s: 'lathe', at: [-1.8, 0, -0.1], pts: [[0, 0.03], [0.88, 0.03], [0.93, 0.1], [0.93, 1.95], [1, 2.05]], th: 0.05, m: 'glass' },
    { id: 'cuso4', s: 'lathe', at: [-1.8, 0, -0.1], pts: [[0, 0.09], [0.86, 0.09], [0.88, 0.14], [0.88, 1.16], [0.8, 1.2], [0, 1.2]], m: 'liquid', c: '#1c5fe0' },
    { id: 'rod', s: 'cyl', at: [-1.52, 1.45, -0.1], r: 0.035, h: 2.75, rot: [0, 0, -13], m: 'glass' },
    { s: 'torus', at: [-1.8, 0.5, -0.1], R: 0.945, r: 0.008, m: 'matte', c: '#2b2f38' },
    { s: 'torus', at: [-1.8, 0.85, -0.1], R: 0.945, r: 0.008, m: 'matte', c: '#2b2f38' },
    { s: 'torus', at: [-1.8, 1.2, -0.1], R: 0.945, r: 0.008, m: 'matte', c: '#2b2f38' },
    { id: 'flask', s: 'lathe', at: [0.2, 0, -0.95], pts: [[0, 0.03], [0.82, 0.03], [0.9, 0.12], [0.34, 1.5], [0.3, 2.25], [0.36, 2.35]], th: 0.05, m: 'glass' },
    { id: 'green', s: 'lathe', at: [0.2, 0, -0.95], pts: [[0, 0.09], [0.76, 0.09], [0.8, 0.16], [0.56, 0.74], [0, 0.74]], m: 'liquid', c: '#22b24f' },
    { id: 'cork', s: 'cone', at: [0.2, 2.2, -0.95], r: 0.25, r2: 0.33, h: 0.3, m: 'matte', c: '#c58c52' },
    { id: 'rack', s: 'box', at: [2, 1, 0.95], size: [2, 0.09, 0.6], rd: 0.02, m: 'wood', c: '#b17a46' },
    { s: 'cyl', at: [1.45, 1, 0.95], r: 0.19, h: 0.3, cut: 1 },
    { s: 'cyl', at: [2, 1, 0.95], r: 0.19, h: 0.3, cut: 1 },
    { s: 'cyl', at: [2.55, 1, 0.95], r: 0.19, h: 0.3, cut: 1 },
    { s: 'box', at: [2, 0.32, 0.95], size: [2, 0.07, 0.6], rd: 0.02, m: 'wood', c: '#b17a46' },
    { s: 'box', at: [1.05, 0.55, 0.95], size: [0.09, 1.1, 0.6], rd: 0.02, m: 'wood', c: '#b17a46' },
    { s: 'box', at: [2.95, 0.55, 0.95], size: [0.09, 1.1, 0.6], rd: 0.02, m: 'wood', c: '#b17a46' },
    { id: 'tube', s: 'lathe', at: [1.45, 0.36, 0.95], pts: [[0, 0.04], [0.15, 0.04], [0.15, 1.55], [0.18, 1.62]], th: 0.03, m: 'glass' },
    { s: 'lathe', at: [1.45, 0.36, 0.95], pts: [[0, 0.07], [0.14, 0.07], [0.14, 1.2], [0, 1.2]], m: 'gloss', c: '#ff2a1a' },
    { s: 'lathe', at: [2, 0.36, 0.95], pts: [[0, 0.04], [0.15, 0.04], [0.15, 1.55], [0.18, 1.62]], th: 0.03, m: 'glass' },
    { s: 'lathe', at: [2, 0.36, 0.95], pts: [[0, 0.07], [0.14, 0.07], [0.14, 1], [0, 1]], m: 'gloss', c: '#ffcc00' },
    { s: 'lathe', at: [2.55, 0.36, 0.95], pts: [[0, 0.04], [0.15, 0.04], [0.15, 1.55], [0.18, 1.62]], th: 0.03, m: 'glass' },
    { s: 'lathe', at: [2.55, 0.36, 0.95], pts: [[0, 0.07], [0.14, 0.07], [0.14, 1.3], [0, 1.3]], m: 'gloss', c: '#9a2bff' },
    { id: 'burner', s: 'lathe', at: [0.75, 0, 1.75], pts: [[0, 0], [0.45, 0], [0.45, 0.06], [0.25, 0.14], [0.1, 0.22], [0.1, 1.1], [0.14, 1.18], [0, 1.18]], m: 'metal', c: '#8f98a3' },
    { s: 'cyl', at: [0.75, 0.66, 1.75], r: 0.135, h: 0.16, m: 'metal', c: '#3c424b' },
    { id: 'flame', s: 'ball', at: [0.75, 1.5, 1.75], r: [0.1, 0.34, 0.1], m: 'glow', c: '#3a7dff' },
    { id: 'dropper', s: 'lathe', at: [3.35, 0, 0.7], pts: [[0, 0], [0.3, 0], [0.32, 0.08], [0.32, 0.55], [0.22, 0.72], [0.16, 0.8], [0, 0.8]], m: 'gloss', c: '#8a4a14' },
    { s: 'cone', at: [3.35, 0.92, 0.7], r: 0.17, r2: 0.12, h: 0.25, m: 'matte', c: '#2b2b30' },
    { s: 'ball', at: [3.35, 1.2, 0.7], r: [0.13, 0.28, 0.13], m: 'matte', c: '#2b2b30' },
    { id: 'thermo', s: 'cyl', at: [-2, 0.05, 1.6], r: 0.04, h: 2.4, rot: [0, 0, 90], m: 'glass' },
    { s: 'cyl', at: [-2.3, 0.05, 1.6], r: 0.02, h: 1.2, rot: [0, 0, 90], m: 'liquid', c: '#e02a2a' }],
    l: [{ t: 'บีกเกอร์', on: 'beaker' }, { t: 'สารละลายคอปเปอร์(II)ซัลเฟต', on: 'cuso4' }, { t: 'แท่งแก้วคน', on: 'rod' }, { t: 'ขวดรูปชมพู่', on: 'flask' }, { t: 'จุกคอร์ก', on: 'cork' }, { t: 'หลอดทดลอง', on: 'tube' }, { t: 'ที่วางหลอดทดลอง', on: 'rack' }, { t: 'ตะเกียงบุนเซน', on: 'burner' }, { t: 'เปลวไฟ', on: 'flame' }, { t: 'ขวดหยดสาร', on: 'dropper' }, { t: 'เทอร์มอมิเตอร์', on: 'thermo' }] } },
  { id: 'cell', subj: 'ชีววิทยา', r: { t: 'เซลล์สัตว์', sky: 'studio', floor: 0, cam: [40, 30, 9], p: [
    { id: 'mem', s: 'ball', at: [0, 0, 0], r: 2.5, m: 'skin', c: '#ef9fb8' },
    { s: 'ball', at: [0, 0, 0], r: 2.4, cut: 1 },
    { s: 'box', at: [2.5, 2.5, 2.5], size: [5, 5, 5], cut: 1 },
    { id: 'cyto', s: 'ball', at: [0, 0, 0], r: 2.4, m: 'matte', c: '#f7cddb' },
    { s: 'box', at: [2.5, 2.5, 2.5], size: [5, 5, 5], cut: 1 },
    { id: 'nuc', s: 'ball', at: [0.8, 0.8, 0.8], r: 0.85, m: 'skin', c: '#8d62d2' },
    { s: 'box', at: [1.9, 1.9, 1.9], size: [2.2, 2.2, 2.2], cut: 1 },
    { id: 'nucl', s: 'ball', at: [1, 1, 1], r: 0.3, m: 'matte', c: '#4b2b8c' },
    { id: 'er', s: 'tube', pts: [[1.7, 0.25, 0.06], [2, 0.55, 0.06], [1.6, 0.85, 0.06], [2, 1.15, 0.06], [1.6, 1.45, 0.06], [2, 1.75, 0.06]], r: 0.07, m: 'skin', c: '#3a8fd8' },
    { s: 'tube', pts: [[0.06, 0.25, 1.7], [0.06, 0.55, 2], [0.06, 0.85, 1.6], [0.06, 1.15, 2], [0.06, 1.45, 1.6]], r: 0.07, m: 'skin', c: '#3a8fd8' },
    { id: 'rib', s: 'ball', at: [1.8, 0.4, 0.12], r: 0.05, m: 'matte', c: '#23232b' },
    { s: 'ball', at: [1.8, 1, 0.12], r: 0.05, m: 'matte', c: '#23232b' },
    { s: 'ball', at: [1.8, 1.6, 0.12], r: 0.05, m: 'matte', c: '#23232b' },
    { s: 'ball', at: [0.12, 0.7, 1.8], r: 0.05, m: 'matte', c: '#23232b' },
    { id: 'golgi', s: 'ball', at: [0.12, 1.45, 1.75], r: [0.07, 0.38, 0.32], m: 'skin', c: '#f0c24a' },
    { s: 'ball', at: [0.29, 1.45, 1.75], r: [0.07, 0.42, 0.36], m: 'skin', c: '#e8b32f' },
    { s: 'ball', at: [0.46, 1.45, 1.75], r: [0.07, 0.42, 0.36], m: 'skin', c: '#f0c24a' },
    { s: 'ball', at: [0.63, 1.45, 1.75], r: [0.07, 0.38, 0.32], m: 'skin', c: '#e8b32f' },
    { s: 'ball', at: [0.8, 1.45, 1.75], r: [0.07, 0.32, 0.27], m: 'skin', c: '#f0c24a' },
    { s: 'ball', at: [1, 1.7, 1.75], r: 0.1, m: 'gloss', c: '#e8b32f' },
    { id: 'mito', s: 'ball', at: [1.5, 0.3, 1.7], r: [0.7, 0.32, 0.34], m: 'skin', c: '#ee7a35' },
    { s: 'ball', at: [1.5, 0.3, 1.7], r: [0.62, 0.25, 0.27], cut: 1 },
    { s: 'box', at: [1.5, 0.5, 2.7], size: [1.8, 1.2, 2], cut: 1 },
    { s: 'box', at: [1.2, 0.3, 1.7], size: [0.04, 0.38, 0.4], m: 'matte', c: '#c9501a' },
    { s: 'box', at: [1.5, 0.3, 1.7], size: [0.04, 0.38, 0.4], m: 'matte', c: '#c9501a' },
    { s: 'box', at: [1.8, 0.3, 1.7], size: [0.04, 0.38, 0.4], m: 'matte', c: '#c9501a' },
    { s: 'ball', at: [2, 0.25, 0.75], r: [0.5, 0.24, 0.25], rot: [0, 35, 0], m: 'skin', c: '#ee7a35' },
    { id: 'lys', s: 'ball', at: [0.5, 0.12, 2], r: 0.2, m: 'gloss', c: '#4fb35a' },
    { s: 'ball', at: [0.95, 0.1, 1.15], r: 0.15, m: 'gloss', c: '#4fb35a' },
    { id: 'cent', s: 'cyl', at: [0.5, 0.1, 0.5], r: 0.07, h: 0.4, rot: [0, 0, 90], m: 'gloss', c: '#c44f7a' },
    { s: 'cyl', at: [0.5, 0.1, 0.6], r: 0.07, h: 0.4, rot: [90, 0, 0], m: 'gloss', c: '#c44f7a' }],
    l: [{ t: 'เยื่อหุ้มเซลล์', on: 'mem' }, { t: 'ไซโทพลาซึม', on: 'cyto' }, { t: 'นิวเคลียส', on: 'nuc' }, { t: 'นิวคลีโอลัส', on: 'nucl' }, { t: 'ร่างแหเอนโดพลาซึม', on: 'er' }, { t: 'ไรโบโซม', on: 'rib' }, { t: 'ไมโทคอนเดรีย', on: 'mito' }, { t: 'กอลจิคอมเพล็กซ์', on: 'golgi' }, { t: 'ไลโซโซม', on: 'lys' }, { t: 'เซนทริโอล', on: 'cent' }] } },
  { id: 'volcano', subj: 'โลกและอวกาศ', r: { t: 'ภูเขาไฟ', sky: 'day', floor: 0, cam: [40, 24, 12], p: [
    { id: 'soil', s: 'box', at: [0, -0.1, 0], size: [7.6, 0.2, 7.6], m: 'matte', c: '#6f8a47' },
    { id: 'rock', s: 'box', at: [0, -0.55, 0], size: [7.6, 0.7, 7.6], m: 'stone', c: '#c9b184', k: 0.002 },
    { s: 'box', at: [0, -1.2, 0], size: [7.6, 0.6, 7.6], m: 'stone', c: '#a2634a', k: 0.002 },
    { s: 'box', at: [0, -2, 0], size: [7.6, 1, 7.6], m: 'stone', c: '#6c6f78', k: 0.002 },
    { id: 'cone', s: 'lathe', pts: [[3.25, 0], [2.84, 0.17], [2.28, 0.57], [1.73, 1.13], [1.22, 1.74], [0.87, 2.24], [0.64, 2.59], [0.5, 2.76]], th: 0.2, m: 'stone', c: '#8d8782', k: 0.002 },
    { id: 'lay', s: 'lathe', pts: [[3.14, 0], [2.73, 0], [2.15, 0.42], [1.58, 1], [1.06, 1.62], [0.7, 2.13], [0.48, 2.47], [0.35, 2.63]], th: 0.2, m: 'stone', c: '#4b403b', k: 0.002 },
    { s: 'lathe', pts: [[3.04, 0], [2.62, 0], [2.02, 0.27], [1.43, 0.86], [0.9, 1.5], [0.54, 2.02], [0.32, 2.35], [0.19, 2.5]], th: 0.2, m: 'stone', c: '#a89c8e', k: 0.002 },
    { s: 'lathe', pts: [[2.98, -0.51], [2.56, -0.25], [1.96, 0.19], [1.36, 0.79], [0.82, 1.44], [0.45, 1.96], [0.24, 2.29], [0.12, 2.44]], m: 'stone', c: '#6b5a4f', k: 0.002 },
    { s: 'ball', at: [0, 3.05, 0], r: [0.62, 0.42, 0.62], cut: 1, k: 0.1 },
    { s: 'box', at: [3.5, 1.5, 3.5], size: [7, 9, 7], cut: 1 },
    { id: 'cham', s: 'ball', at: [0, -1.7, 0], r: [1.55, 0.68, 1.55], m: 'glow', c: '#e83e00' },
    { id: 'duct', s: 'cyl', at: [0, 0.55, 0], r: 0.2, h: 4.5, m: 'glow', c: '#ee4a00', k: 0.3 },
    { id: 'lake', s: 'ball', at: [0, 2.62, 0], r: [0.52, 0.13, 0.52], m: 'glow', c: '#e03a00', k: 0.12 },
    { s: 'tube', pts: [[0, 0.1, 0], [-0.5, 0.35, 0.2], [-1, 0.75, 0.35]], r: 0.12, r2: 0.07, m: 'glow', c: '#ee4a00', k: 0.15 },
    { s: 'box', at: [3.53, 1.5, 3.53], size: [7, 9, 7], cut: 1 },
    { id: 'flow', s: 'tube', pts: [[-0.53, 2.85, 0.44], [-0.75, 2.52, 0.62], [-1.02, 2.02, 0.84], [-1.33, 1.47, 1.1], [-1.67, 0.97, 1.38], [-2.02, 0.57, 1.67], [-2.37, 0.27, 1.96], [-2.64, 0.12, 2.18]], r: 0.06, r2: 0.12, m: 'glow', c: '#e83e00' },
    { s: 'tube', pts: [[0.56, 2.85, -0.41], [0.78, 2.52, -0.57], [1.07, 2.02, -0.78], [1.39, 1.47, -1.01], [1.76, 0.97, -1.28], [2.12, 0.57, -1.54], [2.48, 0.27, -1.8], [2.77, 0.12, -2.01]], r: 0.06, r2: 0.12, m: 'glow', c: '#e83e00' },
    { id: 'ash', s: 'ball', at: [0.05, 3.5, -0.05], r: 0.336, m: 'matte', c: '#7b7671', k: 0 },
    { s: 'ball', at: [0.25, 4.1, -0.15], r: 0.44000000000000006, m: 'matte', c: '#86817c', k: 0.4 },
    { s: 'ball', at: [-0.1, 4.8, 0.05], r: 0.5599999999999999, m: 'matte', c: '#938e89', k: 0.4 },
    { s: 'ball', at: [0.35, 5.45, -0.1], r: 0.68, m: 'matte', c: '#9f9a95', k: 0.4 },
    { s: 'ball', at: [-0.4, 5.9, -0.3], r: 0.52, m: 'matte', c: '#aaa5a0', k: 0.4 },
    { s: 'ball', at: [0.9, 6, -0.2], r: 0.44000000000000006, m: 'matte', c: '#aaa5a0', k: 0.4 },
    { id: 'bomb', s: 'ball', at: [-1.7, 4, 0.9], r: 0.13, m: 'glow', c: '#e83e00' },
    { s: 'ball', at: [1.2, 4.4, -1.6], r: 0.1, m: 'glow', c: '#e83e00' },
    { s: 'cone', at: [-3.2, 0.45, 1.6], r: 0.3, r2: 0.01, h: 0.9, m: 'matte', c: '#2f6b3a' },
    { s: 'cone', at: [-3.4, 0.45, 0.2], r: 0.3, r2: 0.01, h: 0.9, m: 'matte', c: '#2f6b3a' },
    { s: 'cone', at: [-2.4, 0.45, 3.2], r: 0.3, r2: 0.01, h: 0.9, m: 'matte', c: '#2f6b3a' },
    { s: 'cone', at: [2.8, 0.45, -3.2], r: 0.3, r2: 0.01, h: 0.9, m: 'matte', c: '#2f6b3a' },
    { s: 'ball', at: [3, 0.1, -1.5], r: [0.3, 0.2, 0.25], m: 'stone', c: '#5b5049' }],
    l: [{ t: 'ปล่องภูเขาไฟ', on: 'lake' }, { t: 'ลาวาไหล', on: 'flow' }, { t: 'เถ้าและแก๊ส', on: 'ash' }, { t: 'กรวยภูเขาไฟ', on: 'cone' }, { t: 'ชั้นลาวากับเถ้า', on: 'lay' }, { t: 'ท่อทางเดินแมกมา', on: 'duct' }, { t: 'ห้องแมกมา', on: 'cham' }, { t: 'ชั้นหินเบื้องล่าง', on: 'rock' }, { t: 'หินภูเขาไฟ', on: 'bomb' }] } },
  { id: 'chedi', subj: 'ประวัติศาสตร์และศิลปะ', r: { t: 'เจดีย์ทรงระฆัง', sky: 'day', floor: '#8f9c6c', cam: [32, 14, 13], p: [
    { id: 'yard', s: 'box', at: [0, 0.05, 0], size: [8, 0.1, 8], rd: 0.02, m: 'stone', c: '#b3a88f' },
    { id: 'base', s: 'box', at: [0, 0.3, 0], size: [5.6, 0.4, 5.6], rd: 0.03, m: 'stone', c: '#e4ddcc' },
    { s: 'box', at: [0, 0.67, 0], size: [4.6, 0.34, 4.6], rd: 0.03, m: 'stone', c: '#e4ddcc' },
    { s: 'box', at: [0, 0.99, 0], size: [3.9, 0.3, 3.9], rd: 0.03, m: 'stone', c: '#e4ddcc' },
    { id: 'steps', s: 'box', at: [0, 0.18, 3], size: [1.3, 0.16, 0.5], rd: 0.02, m: 'stone', c: '#d3cab5' },
    { s: 'box', at: [0, 0.26, 2.7], size: [1.3, 0.32, 0.5], rd: 0.02, m: 'stone', c: '#d3cab5' },
    { id: 'lotus', s: 'lathe', at: [0, 1.14, 0], pts: [[0, 0], [1.9, 0], [1.94, 0.07], [1.84, 0.15], [1.62, 0.2], [1.58, 0.3], [1.72, 0.4], [1.78, 0.5], [1.7, 0.58], [1.5, 0.64], [1.36, 0.66]], m: 'matte', c: '#f1ece0' },
    { id: 'bell', s: 'lathe', at: [0, 1.8, 0], pts: [[0, 0], [1.37, 0], [1.4, 0.1], [1.36, 0.4], [1.24, 0.8], [1.04, 1.2], [0.78, 1.55], [0.52, 1.82], [0.36, 2], [0.3, 2.1]], m: 'matte', c: '#f1ece0' },
    { s: 'torus', at: [0, 1.92, 0], R: 1.38, r: 0.05, m: 'metal', c: '#d9a62e' },
    { id: 'harm', s: 'box', at: [0, 4.12, 0], size: [0.9, 0.5, 0.9], rd: 0.03, m: 'matte', c: '#f1ece0' },
    { s: 'box', at: [0, 4.42, 0], size: [1.08, 0.1, 1.08], rd: 0.03, m: 'metal', c: '#d9a62e' },
    { s: 'box', at: [0, 3.9, 0], size: [1.08, 0.1, 1.08], rd: 0.03, m: 'metal', c: '#d9a62e' },
    { id: 'rings', s: 'lathe', at: [0, 4.5, 0], pts: [[0.45, 0], [0.42, 0.15], [0.41, 0.17], [0.37, 0.32], [0.36, 0.34], [0.32, 0.49], [0.32, 0.51], [0.28, 0.66], [0.27, 0.68], [0.24, 0.83], [0.23, 0.85], [0.19, 1]], m: 'metal', c: '#d9a62e' },
    { id: 'bud', s: 'lathe', at: [0, 5.52, 0], pts: [[0, 0], [0.17, 0], [0.2, 0.1], [0.17, 0.32], [0.11, 0.58], [0.06, 0.84], [0.02, 1.08], [0, 1.16]], m: 'metal', c: '#d9a62e' },
    { id: 'gem', s: 'ball', at: [0, 6.72, 0], r: 0.07, m: 'gloss', c: '#fff6dc' },
    { id: 'small', s: 'lathe', at: [-2.45, 0.5, -2.45], pts: [[0, 0], [0.3, 0], [0.32, 0.1], [0.27, 0.35], [0.2, 0.55], [0.12, 0.72], [0.07, 0.8], [0.05, 1], [0.03, 1.25], [0.005, 1.4]], m: 'matte', c: '#f1ece0' },
    { s: 'lathe', at: [2.45, 0.5, -2.45], pts: [[0, 0], [0.3, 0], [0.32, 0.1], [0.27, 0.35], [0.2, 0.55], [0.12, 0.72], [0.07, 0.8], [0.05, 1], [0.03, 1.25], [0.005, 1.4]], m: 'matte', c: '#f1ece0' },
    { s: 'lathe', at: [-2.45, 0.5, 2.45], pts: [[0, 0], [0.3, 0], [0.32, 0.1], [0.27, 0.35], [0.2, 0.55], [0.12, 0.72], [0.07, 0.8], [0.05, 1], [0.03, 1.25], [0.005, 1.4]], m: 'matte', c: '#f1ece0' },
    { s: 'lathe', at: [2.45, 0.5, 2.45], pts: [[0, 0], [0.3, 0], [0.32, 0.1], [0.27, 0.35], [0.2, 0.55], [0.12, 0.72], [0.07, 0.8], [0.05, 1], [0.03, 1.25], [0.005, 1.4]], m: 'matte', c: '#f1ece0' }],
    l: [{ t: 'ฐานเขียง', on: 'base' }, { t: 'บันได', on: 'steps' }, { t: 'ฐานบัว', on: 'lotus' }, { t: 'องค์ระฆัง', on: 'bell' }, { t: 'บัลลังก์', on: 'harm' }, { t: 'ปล้องไฉน', on: 'rings' }, { t: 'ปลียอด', on: 'bud' }, { t: 'เม็ดน้ำค้าง', on: 'gem' }, { t: 'เจดีย์ประจำมุม', on: 'small' }, { t: 'ลานประทักษิณ', on: 'yard' }] } },
  { id: 'shop', subj: 'ธุรกิจ', r: { t: 'ร้านค้าเล็ก', sky: 'studio', floor: '#cfc7ba', cam: [30, 20, 7.4], p: [
    { id: 'floor', s: 'box', at: [0, 0.05, 0], size: [5.6, 0.1, 4.4], rd: 0.02, m: 'stone', c: '#d8cdbb' },
    { s: 'box', at: [0, 1.7, -1.97], size: [5.6, 3.2, 0.14], m: 'matte', c: '#efe3cc' },
    { s: 'box', at: [-2.73, 1.7, 0.1], size: [0.14, 3.2, 4.2], m: 'matte', c: '#e6d8bd' },
    { id: 'shelf', s: 'box', at: [-0.3, 1.5, -1.65], size: [3.8, 2.8, 0.5], rd: 0.02, m: 'wood', c: '#9a6a3c' },
    { s: 'box', at: [-0.3, 0.6, -1.55], size: [3.5, 0.62, 0.6], cut: 1 },
    { s: 'box', at: [-0.3, 1.38, -1.55], size: [3.5, 0.62, 0.6], cut: 1 },
    { s: 'box', at: [-0.3, 2.16, -1.55], size: [3.5, 0.62, 0.6], cut: 1 },
    { s: 'box', at: [-1.2, 0.49, -1.6], size: [0.55, 0.4, 0.38], rd: 0.02, m: 'cloth', c: '#c9a46a' },
    { s: 'box', at: [-0.55, 0.49, -1.6], size: [0.55, 0.4, 0.38], rd: 0.02, m: 'cloth', c: '#b98e52' },
    { id: 'goods', s: 'lathe', at: [-1.3, 1.07, -1.6], pts: [[0, 0], [0.15, 0], [0.16, 0.36], [0.07, 0.5], [0.055, 0.62], [0, 0.62]], m: 'gloss', c: '#d8382f' },
    { s: 'lathe', at: [-0.9, 1.07, -1.6], pts: [[0, 0], [0.15, 0], [0.16, 0.36], [0.07, 0.5], [0.055, 0.62], [0, 0.62]], m: 'gloss', c: '#2f9a52' },
    { s: 'lathe', at: [-0.5, 1.07, -1.6], pts: [[0, 0], [0.15, 0], [0.16, 0.36], [0.07, 0.5], [0.055, 0.62], [0, 0.62]], m: 'gloss', c: '#2d6fd0' },
    { s: 'lathe', at: [0.5, 1.07, -1.6], pts: [[0, 0], [0.13, 0], [0.14, 0.3], [0.05, 0.42], [0.045, 0.52], [0, 0.52]], m: 'glass', c: '#c8f0d8' },
    { s: 'cyl', at: [-1.2, 2.1, -1.6], r: 0.17, h: 0.5, rd: 0.02, m: 'metal', c: '#f0b52b' },
    { s: 'cyl', at: [-0.75, 2.1, -1.6], r: 0.17, h: 0.5, rd: 0.02, m: 'metal', c: '#e8742c' },
    { s: 'cyl', at: [0.6, 2.1, -1.6], r: 0.17, h: 0.5, rd: 0.02, m: 'metal', c: '#7d52c9' },
    { id: 'counter', s: 'box', at: [0.3, 0.6, 0.55], size: [3.2, 1, 0.9], rd: 0.03, m: 'wood', c: '#8a5a32' },
    { s: 'box', at: [0.3, 1.14, 0.55], size: [3.5, 0.08, 1.15], rd: 0.02, m: 'gloss', c: '#f2efe9' },
    { id: 'till', s: 'box', at: [1.35, 1.34, 0.5], size: [0.8, 0.32, 0.6], rd: 0.04, m: 'gloss', c: '#343a46' },
    { s: 'box', at: [1.35, 1.7, 0.3], size: [0.6, 0.34, 0.04], rd: 0.01, rot: [-15, 0, 0], m: 'gloss', c: '#1b2a4a' },
    { id: 'coin', s: 'cyl', at: [0.1, 1.2, 0.95], r: 0.13, h: 0.04, rd: 0.01, m: 'metal', c: '#d9a93a' },
    { s: 'cyl', at: [0.11, 1.24, 0.95], r: 0.13, h: 0.04, rd: 0.01, m: 'metal', c: '#c8ccd2' },
    { s: 'cyl', at: [0.12, 1.28, 0.95], r: 0.13, h: 0.04, rd: 0.01, m: 'metal', c: '#d9a93a' },
    { id: 'cash', s: 'box', at: [0.55, 1.2, 0.9], size: [0.4, 0.03, 0.2], rot: [0, 12, 0], m: 'matte', c: '#5ea06f' },
    { s: 'box', at: [0.56, 1.23, 0.9], size: [0.4, 0.03, 0.2], rot: [0, -6, 0], m: 'matte', c: '#d6b44a' },
    { id: 'basket', s: 'cyl', at: [-0.85, 1.3, 0.5], r: 0.36, h: 0.24, rd: 0.03, m: 'wood', c: '#b98448' },
    { s: 'cyl', at: [-0.85, 1.4, 0.5], r: 0.31, h: 0.24, cut: 1 },
    { s: 'ball', at: [-0.98, 1.46, 0.42], r: 0.15, m: 'skin', c: '#d6342a' },
    { s: 'ball', at: [-0.74, 1.46, 0.58], r: 0.15, m: 'skin', c: '#f08a1c' },
    { s: 'ball', at: [-0.86, 1.46, 0.35], r: 0.15, m: 'skin', c: '#6aa84a' },
    { id: 'bag', s: 'box', at: [-1.45, 1.53, 0.6], size: [0.6, 0.7, 0.32], rd: 0.03, m: 'cloth', c: '#2f8f6b' },
    { s: 'torus', at: [-1.45, 1.9, 0.6], R: 0.2, r: 0.025, rot: [90, 0, 0], m: 'cloth', c: '#2f8f6b' },
    { id: 'sign', s: 'box', at: [0.3, 3.45, -1.97], size: [2.4, 0.6, 0.12], rd: 0.04, m: 'gloss', c: '#1f8a8a' },
    { s: 'box', at: [0.3, 3.45, -1.9], size: [2.1, 0.3, 0.12], rd: 0.03, m: 'gloss', c: '#f3e8c8' },
    { id: 'lamp', s: 'cone', at: [0.3, 3, 0.4], r: 0.45, r2: 0.12, h: 0.32, m: 'metal', c: '#d94a3a' },
    { s: 'ball', at: [0.3, 2.82, 0.4], r: 0.14, m: 'glow', c: '#ffe08a' },
    { s: 'cyl', at: [0.3, 3.4, 0.4], r: 0.012, h: 0.8, m: 'matte', c: '#333' }],
    l: [{ t: 'ป้ายร้าน', on: 'sign' }, { t: 'โคมไฟ', on: 'lamp' }, { t: 'ชั้นวางสินค้า', on: 'shelf' }, { t: 'สินค้า', on: 'goods' }, { t: 'เคาน์เตอร์ขาย', on: 'counter' }, { t: 'เครื่องคิดเงิน', on: 'till' }, { t: 'เงินสด', on: 'cash' }, { t: 'ตะกร้าผลไม้', on: 'basket' }, { t: 'ถุงสินค้า', on: 'bag' }] } },
  { id: 'lens', subj: 'ฟิสิกส์', r: { t: 'เลนส์นูนกับเทียนไข', sky: 'studio', floor: '#b8b3aa', cam: [16, 12, 6.2], p: [
    { id: 'rail', s: 'box', at: [0, 0.07, 0], size: [6.4, 0.14, 0.34], rd: 0.03, m: 'metal', c: '#8d949e' },
    { s: 'box', at: [2.4, 0.2, 0], size: [0.5, 0.12, 0.46], rd: 0.03, m: 'matte', c: '#2c3038' },
    { s: 'box', at: [0, 0.2, 0], size: [0.5, 0.12, 0.46], rd: 0.03, m: 'matte', c: '#2c3038' },
    { s: 'box', at: [-1.71, 0.2, 0], size: [0.5, 0.12, 0.46], rd: 0.03, m: 'matte', c: '#2c3038' },
    { id: 'candle', s: 'cyl', at: [2.4, 0.71, 0], r: 0.18, h: 0.9, rd: 0.03, m: 'skin', c: '#f3ead2' },
    { s: 'cyl', at: [2.4, 1.19, 0], r: 0.012, h: 0.1, m: 'matte', c: '#2a2420' },
    { id: 'flame', s: 'ball', at: [2.4, 1.34, 0], r: [0.07, 0.17, 0.07], m: 'glow', c: '#ffa63a' },
    { s: 'ball', at: [2.4, 1.3, 0], r: [0.035, 0.08, 0.035], m: 'glow', c: '#fff2b0' },
    { id: 'lens', s: 'ball', at: [0, 1.1, 0], r: [0.12, 0.72, 0.72], m: 'glass', c: '#e6f3ff' },
    { s: 'torus', at: [0, 1.1, 0], R: 0.74, r: 0.035, rot: [0, 0, 90], m: 'metal', c: '#3d434b' },
    { s: 'cyl', at: [0, 0.34, 0], r: 0.045, h: 0.16, m: 'metal', c: '#3d434b' },
    { id: 'screen', s: 'box', at: [-1.71, 1.15, 0], size: [0.04, 1.5, 1.1], rd: 0.01, m: 'matte', c: '#f4f4f1' },
    { s: 'cyl', at: [-1.71, 0.34, 0], r: 0.045, h: 0.16, m: 'metal', c: '#3d434b' },
    { id: 'image', s: 'box', at: [-1.68, 1.42, 0], size: [0.012, 0.56, 0.26], m: 'matte', c: '#cdb98a' },
    { id: 'iflame', s: 'ball', at: [-1.68, 0.98, 0], r: [0.012, 0.12, 0.05], m: 'glow', c: '#ff9a2e' },
    { id: 'axis', s: 'tube', pts: [[-2.7, 1.1, 0], [3.2, 1.1, 0]], r: 0.007, m: 'matte', c: '#9aa3ad' },
    { id: 'f', s: 'ball', at: [1, 1.1, 0], r: 0.05, m: 'gloss', c: '#3b82f6' },
    { s: 'ball', at: [-1, 1.1, 0], r: 0.05, m: 'gloss', c: '#3b82f6' },
    { s: 'ball', at: [2, 1.1, 0], r: 0.04, m: 'gloss', c: '#f5b72e' },
    { s: 'ball', at: [-2, 1.1, 0], r: 0.04, m: 'gloss', c: '#f5b72e' },
    { id: 'r1', s: 'tube', pts: [[2.4, 1.5, 0], [0, 1.5, 0], [-1.71, 0.81, 0]], r: 0.014, m: 'glow', c: '#ff5a4a' },
    { id: 'r2', s: 'tube', pts: [[2.4, 1.5, 0], [0, 1.1, 0], [-1.71, 0.81, 0]], r: 0.014, m: 'glow', c: '#ffd23a' },
    { id: 'r3', s: 'tube', pts: [[2.4, 1.5, 0], [0, 0.81, 0], [-1.71, 0.81, 0]], r: 0.014, m: 'glow', c: '#ff8a2e' }],
    l: [{ t: 'เทียนไข (วัตถุ)', on: 'candle' }, { t: 'เปลวไฟ', on: 'flame' }, { t: 'เลนส์นูน', on: 'lens' }, { t: 'ฉากรับภาพ', on: 'screen' }, { t: 'ภาพจริงหัวกลับ', on: 'image' }, { t: 'แกนหลัก', on: 'axis' }, { t: 'จุดโฟกัส', on: 'f' }, { t: 'รังสีขนานแกนหลัก', on: 'r1' }, { t: 'รังสีผ่านกึ่งกลางเลนส์', on: 'r2' }, { t: 'รังสีผ่านจุดโฟกัส', on: 'r3' }, { t: 'รางวางอุปกรณ์', on: 'rail' }] } }
];
const RCD = { cards: [], log: [] };
function rcSize(r) { return new Blob([JSON.stringify(r)]).size; }
function rcPh(t) { return String(t).split(/ (?!ๆ)/).map((w) => '<span class="nowrap">' + esc(w) + '</span>').join(' '); }
function rcStyle() {
  if ($('#rcStyle')) return;
  const s = document.createElement('style'); s.id = 'rcStyle';
  s.textContent = '#rcSheet .panel{max-width:1100px}.rcgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px;margin:10px 0}'
    + '.rccard{border:1px solid rgba(120,130,150,.35);border-radius:12px;padding:8px;min-width:0}.rccard h4{margin:2px 4px 6px;font-size:15px}.rccard .rcsub{font-weight:400;opacity:.7;font-size:13px}'
    + '.rchost{position:relative;border-radius:8px;overflow:hidden;background:#dfe3ea}.rccv{display:block;width:100%;cursor:grab}.rccv:active{cursor:grabbing}'
    + '.rcmeta{ min-height: 3.2em;font-size:12.5px;opacity:.85;margin:6px 4px;line-height:1.5}.rcrow{display:flex;flex-wrap:wrap;gap:6px;margin:4px}.rcsrc{width:100%;box-sizing:border-box;min-height:140px;font:12px/1.4 ui-monospace,monospace;margin-top:6px}'
    + '.rcask{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.rcask input{flex:1 1 220px;min-width:0;font-size:16px;padding:8px 10px;border-radius:8px;border:1px solid rgba(120,130,150,.5);background:transparent;color:inherit}'
    + '.rcwarn{color:#a5551b;font-size:12.5px;margin:4px}#rcText{width:100%;box-sizing:border-box;min-height:120px;font:12px/1.4 ui-monospace,monospace}'
    + '@media (max-width:600px){.rcgrid{grid-template-columns:1fr}}';
  document.head.appendChild(s);
}
function rcSheet() {
  let sh = $('#rcSheet'); if (sh) return sh;
  rcStyle();
  sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'rcSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel wide" role="dialog" aria-label="ภาพจากสูตร"><div class="histtop"><h2>ภาพจากสูตร (ทดลอง)</h2><button class="btn" id="bRcClose" type="button">ปิด</button></div>'
    + '<div class="note">' + rcPh('ทุกภาพวาดในเครื่องนี้จากสูตรสั้น ๆ ไม่ใช้ตัวสร้างภาพ ลากเพื่อหมุน แตะค้างที่ชิ้นส่วนแล้วลากเพื่อยกออก สองนิ้วหรือล้อเมาส์เพื่อย่อขยาย แตะสองครั้งทุกอย่างกลับที่เดิม') + '</div>'
    + '<div class="rcask"><input id="rcAsk" type="text" maxlength="300" placeholder="อยากเห็นอะไร เช่น หัวใจมนุษย์ ระบบสุริยะ ปราสาทขอม" aria-label="อยากเห็นอะไร"><button class="btn solid" id="bRcAsk" type="button">ให้ AI ประกอบภาพ</button></div>'
    + '<div id="rcAskMsg"></div><div class="rcgrid" id="rcGrid"></div>'
    + '<h3>ผลวัด</h3><div class="note">' + rcPh('กด ทดสอบความลื่น ภาพแรกจะหมุนเองสามวินาที แล้วกด คัดลอกผล ส่งให้ผู้พัฒนา') + '</div>'
    + '<div class="row2"><button class="btn" id="bRcBench" type="button">ทดสอบความลื่น</button><button class="btn" id="bRcCopy" type="button">คัดลอกผล</button></div><textarea id="rcText" readonly aria-label="ผลวัด"></textarea></div>';
  document.body.appendChild(sh);
  $('#bRcClose').onclick = () => { sh.hidden = true; };
  $('#bRcAsk').onclick = () => rcAsk();
  $('#rcAsk').addEventListener('keydown', (e) => { if (e.key === 'Enter') rcAsk(); });
  $('#bRcBench').onclick = () => rcBench();
  $('#bRcCopy').onclick = () => { const t = $('#rcText'); t.value = rcReport(); const done = () => toast('คัดลอกผลแล้ว'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done, () => { t.select(); try { document.execCommand('copy'); done(); } catch (x) { /* by hand */ } }); else { t.select(); try { document.execCommand('copy'); done(); } catch (x) { /* by hand */ } } };
  return sh;
}
function rcOpen() {
  const sh = rcSheet(); sh.hidden = false;
  if (!RCD.cards.length) RC_SAMPLES.forEach((s) => rcCard(s.r, s.subj)); else RCD.cards.forEach((c) => rcMeta(c));
  rcShowText();
}
/* one card: the picture, its numbers, and its recipe to read and change */
function rcCard(r0, subj, first) {
  const c = rcCheck(r0); if (c.err) return null;
  const r = c.r, card = document.createElement('div'); card.className = 'rccard';
  const h = document.createElement('h4'); h.textContent = r.t || 'ภาพ'; if (subj) { const sp = document.createElement('span'); sp.className = 'rcsub'; sp.textContent = ' ' + subj; h.appendChild(sp); }
  const host = document.createElement('div'); host.className = 'rchost';
  const meta = document.createElement('div'); meta.className = 'rcmeta';
  const row = document.createElement('div'); row.className = 'rcrow';
  const bSrc = document.createElement('button'); bSrc.className = 'btn'; bSrc.type = 'button'; bSrc.textContent = 'ดูสูตร';
  row.appendChild(bSrc); card.append(h, host, meta, row);
  const grid = $('#rcGrid'); if (first) grid.insertBefore(card, grid.firstChild); else grid.appendChild(card);
  const rec = { r, subj, card, host, meta, warn: c.warn, v: null };
  rec.v = rcView(host, r); rec.bar = rpBar(rec.v); card.insertBefore(rec.bar, meta);
  bSrc.onclick = () => rcSrc(rec, bSrc);
  if (c.warn.length) { const w = document.createElement('div'); w.className = 'rcwarn'; w.textContent = c.warn.join(' '); card.appendChild(w); }
  RCD.cards[first ? 'unshift' : 'push'](rec); rcMeta(rec);
  return rec;
}
/* the numbers of a picture, read from the view defensively: any of them may be missing (an older or a simpler renderer) or null */
function rcNum(x) { return typeof x === 'number' && isFinite(x) ? x : null; }
function rcMs(x) { x = rcNum(x); return x == null ? null : (x < 10 ? Math.round(x * 10) / 10 : Math.round(x)); }
function rcU(x, unit) { return x + '\u00a0' + unit; }
function rcTimes(v) {
  const w = v || {};
  return { queue: rcMs(w.queue), cms: rcMs(w.cms), first: rcMs(w.first), full: rcMs(w.full), mms: rcMs(w.mms), aoms: rcMs(w.aoms), tris: rcNum(w.tris), verts: rcNum(w.verts), cpu: !!w.cpu, gpu: typeof w.gpu === 'string' ? w.gpu : '', bench: w.bench && rcNum(w.bench.fps) != null ? w.bench : null };
}
function rcMeta(rec) {
  const T = rcTimes(rec.v), kb = (rcSize(rec.r) / 1024).toFixed(1);
  const t = ['สูตร ' + rcU(kb, 'KB'), 'ชิ้นส่วน ' + rcU(rec.r.p.length, 'ชิ้น')];
  if (T.queue != null) t.push('รอคิว ' + rcU(T.queue, 'ms'));
  if (T.cms != null) t.push('เตรียมตัววาด ' + rcU(T.cms, 'ms'));
  if (T.first != null && T.first > 0) t.push('ภาพแรก ' + rcU(T.first, 'ms'));
  if (T.full != null && T.full > 0) t.push('ภาพเต็ม ' + rcU(T.full, 'ms'));
  if (T.tris != null && T.tris > 0) t.push(rcU(Math.round(T.tris).toLocaleString('en-US'), 'สามเหลี่ยม'));
  if (T.cpu) t.push('วาดโดยไม่ใช้การ์ดจอ');
  if (T.bench) t.push('หมุน ' + rcU(T.bench.fps, 'ภาพต่อวินาที') + (T.bench.px ? ' ที่ ' + rcU(T.bench.px, 'จุด') : ''));
  rec.meta.innerHTML = rcPh(t.join(' · ')).replace(/ · /g, ' <span aria-hidden="true">·</span> ');
  const sh = $('#rcSheet'), open = sh && !sh.hidden;
  /* while the picture is still getting sharper the numbers are read again; a sheet that is closed stops (rcOpen starts them again) */
  if (open && !(T.full > 0)) setTimeout(() => { if (rec.card.isConnected) rcMeta(rec); }, 400);
  else if (open) rcShowText();
}
function rcSrc(rec, btn) {
  let box = rec.card.querySelector('.rcsrcbox');
  if (box) { box.remove(); btn.textContent = 'ดูสูตร'; return; }
  box = document.createElement('div'); box.className = 'rcsrcbox';
  const ta = document.createElement('textarea'); ta.className = 'rcsrc'; ta.value = JSON.stringify(rec.r); ta.setAttribute('aria-label', 'สูตรของภาพ');
  const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = 'วาดใหม่จากสูตรนี้';
  const msg = document.createElement('div'); msg.className = 'rcwarn';
  b.onclick = () => {
    const c = rcCheck(ta.value); if (c.err) { msg.textContent = c.err; return; }
    msg.textContent = c.warn.join(' ');
    rec.r = c.r; rec.v.cv.remove(); rec.bar.remove(); rec.v = rcView(rec.host, c.r); rec.bar = rpBar(rec.v); rec.card.insertBefore(rec.bar, rec.meta); rec.card.querySelector('h4').firstChild.textContent = c.r.t || 'ภาพ'; rcMeta(rec);
  };
  box.append(ta, b, msg); rec.card.appendChild(box); btn.textContent = 'ซ่อนสูตร';
}
/* words to a recipe: the AI writes it, the app checks every number before drawing */
async function rcAsk() {
  const q = String($('#rcAsk').value || '').trim(), out = $('#rcAskMsg');
  if (!q) { $('#rcAsk').focus(); return; }
  if (!needAI('gen')) return;
  waitLine(out, 'AI กำลังเขียนสูตรภาพ', true); $('#bRcAsk').disabled = true;
  const t0 = performance.now();
  try {
    const res = await AI.run('gen', rcPrompt(q), { maxTokens: 4000, noNotation: true });
    const c = rcCheck(typeof res === 'string' ? res : String((res && res.text) || ''));
    if (c.err) { out.innerHTML = '<div class="note err">' + rcPh(c.err + ' ลองบอกใหม่อีกครั้ง') + '</div>'; RCD.log.push({ q, err: c.err }); return; }
    const rec = rcCard(c.r, 'จาก AI', true); RCD.log.push({ q, ms: Math.round(performance.now() - t0), kb: rcSize(c.r), parts: c.r.p.length, warn: c.warn.length, rec });
    out.innerHTML = '<div class="note">' + rcPh('ได้สูตร ' + (rcSize(c.r) / 1024).toFixed(1) + ' KB ใน ' + ((performance.now() - t0) / 1000).toFixed(1) + ' วินาที') + '</div>';
    if (rec) rec.card.scrollIntoView({ block: 'nearest' });
  } catch (e) { out.innerHTML = e && e.code === 'cancelled' ? '' : '<div class="note err">' + rcPh('AI ประกอบภาพไม่สำเร็จ ' + aiErr(e)) + '</div>'; }
  finally { $('#bRcAsk').disabled = false; rcShowText(); }
}
/* turn by itself for a while and count the pictures that were really shown (each waited for the chip) */
function rcSpin(v, ms) {
  return new Promise((res) => {
    const t0 = performance.now(); v.spin = 1.5; v.st = t0; v.frames = 0; rcAgain(v);
    setTimeout(() => { v.spin = 0; rcAgain(v); res({ fps: Math.round(v.frames * 10000 / (performance.now() - t0)) / 10, frames: v.frames, px: (v.lw || 0) + 'x' + (v.lh || 0) }); }, ms || 3000);
  });
}
async function rcBench() {
  const rec = RCD.cards[0]; if (!rec) return;
  const b = $('#bRcBench'); b.disabled = true; b.textContent = 'กำลังหมุน';
  rec.card.scrollIntoView({ block: 'nearest' });
  rec.v.bench = await rcSpin(rec.v, 3000);
  b.disabled = false; b.textContent = 'ทดสอบความลื่น'; rcMeta(rec);
}
/* the name of the graphics card: from a picture that knows it, else asked from WebGL (the extension may be hidden, then it is said) */
function rcGpuName() {
  for (const c of RCD.cards) { const g = rcTimes(c.v).gpu; if (g) return g; }
  const probe = (gl) => { try { const d = gl && gl.getExtension('WEBGL_debug_renderer_info'); return d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { return ''; } };
  let n = '';
  try { if (RC.gl) n = probe(RC.gl); } catch (e) { /* fall through */ }
  return n;
}
/* what WebGL this browser gives, tried on small canvases that are let go at once */
function rcGlProbe() {
  const o = { gl1: false, gl2: false, name: '' };
  const one = (kind) => {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 8;
      const gl = cv.getContext(kind);
      if (!gl) return false;
      if (!o.name) { try { const d = gl.getExtension('WEBGL_debug_renderer_info'); if (d) o.name = String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)); } catch (e) { /* hidden */ } }
      try { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { /* kept */ }
      return true;
    } catch (e) { return false; }
  };
  o.gl1 = one('webgl') || one('experimental-webgl'); o.gl2 = one('webgl2');
  return o;
}
function rcReport() {
  const U = (x, unit) => (x == null ? '-' : rcU(x, unit));
  const ver = typeof VERSION !== 'undefined' ? VERSION : '';
  const o = ['BURIN ภาพจากสูตร รุ่น ' + ver, 'เบราว์เซอร์: ' + navigator.userAgent];
  o.push('จอ: ' + screen.width + '\u00a0x\u00a0' + screen.height + '\u00a0จุด อัตราส่วนพิกเซล ' + (window.devicePixelRatio || 1) + ' หน้าต่าง ' + window.innerWidth + '\u00a0x\u00a0' + window.innerHeight + '\u00a0จุด');
  let gl = null; try { gl = rcGlProbe(); } catch (e) { gl = null; }
  const gpu = rcGpuName() || (gl && gl.name) || '';
  o.push('WebGL: ' + (RC.noGL || (gl && !gl.gl1 && !gl.gl2) ? 'ไม่มี' : (RC.gl || (gl && gl.gl1)) ? 'มี' : 'ยังไม่ได้ลอง') + (gl ? ' (WebGL\u00a01 ' + (gl.gl1 ? 'มี' : 'ไม่มี') + ', WebGL\u00a02 ' + (gl.gl2 ? 'มี' : 'ไม่มี') + ')' : ''));
  o.push('การ์ดจอ: ' + (gpu || 'เบราว์เซอร์ไม่บอก'));
  /* how it is drawn, and why when not by the chip: every reason in the order it happened */
  o.push('ตัววาด: ' + (RC.noGL ? 'ไม่ใช้การ์ดจอ' : RC.gl ? (RC.g2 ? 'WebGL\u00a02' : 'WebGL\u00a01') + (RC.sf ? '' : ' ไม่มีเงาจากแผนที่เงา') : 'ยังไม่ได้เริ่ม') + (RC.lost ? ', การ์ดจอหลุด ' + rcU(RC.lost, 'ครั้ง') : '') + (RC.P && RC.P.ms != null ? ', เตรียมโปรแกรมวาด ' + rcU(RC.P.ms, 'ms') : '') + (RC.last != null ? ', ภาพล่าสุด ' + rcU(RC.last, 'ms') : '') + ', ภาพหมุนได้ถึง ' + rcU(Math.round(RC.px).toLocaleString('en-US'), 'จุด'));
  (RC.why || []).forEach((w, i) => o.push('เหตุ ' + (i + 1) + ': ' + w));
  if (RM.err) o.push('สร้างรูปทรงไม่สำเร็จ: ' + RM.err);
  RCD.cards.forEach((c) => {
    const T = rcTimes(c.v), b = T.bench;
    o.push((c.r.t || 'ภาพ') + ': สูตร ' + U(rcSize(c.r), 'ไบต์') + ', ' + U(c.r.p.length, 'ชิ้น') + ', รอคิว ' + U(T.queue, 'ms') + ', เตรียมตัววาด ' + U(T.cms, 'ms') + ', สร้างรูปทรง ' + U(T.mms, 'ms') + ', ' + U(T.tris, 'สามเหลี่ยม') + ', ' + U(T.verts, 'จุดยอด')
      + ', ภาพแรก ' + U(T.first > 0 ? T.first : null, 'ms') + ', แสงรอบตัว ' + U(T.aoms, 'ms') + ', ภาพเต็ม ' + U(T.full > 0 ? T.full : null, 'ms')
      + (T.cpu ? ', วาดโดยไม่ใช้การ์ดจอ' : '') + ', หมุน ' + (b ? rcU(b.fps, 'ภาพต่อวินาที') + (b.px ? ' ที่ ' + rcU(b.px, 'จุด') : '') : '-'));
  });
  RCD.log.forEach((x) => o.push('AI: ' + x.q + (x.err ? ' ผิด ' + x.err : ' ' + rcU(x.ms, 'ms') + ', ' + rcU(x.kb, 'ไบต์') + ', ' + rcU(x.parts, 'ชิ้น'))));
  return o.join('\n');
}
function rcShowText() { const t = $('#rcText'); if (t) t.value = rcReport(); }

