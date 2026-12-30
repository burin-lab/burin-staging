/* BURIN part: body (loaded when first used) */
/* The human body in 3D (task 9.23): shapes and joints. Pure geometry, it also runs in Node (tests/t_bodygeo.js).
   Everything here is drawn by our own numbers: no model, picture or text is taken from anywhere.

   The figure: a standing adult 170 cm tall in the anatomical position (arms down, palms forward), plain like a school atlas.
   Units are centimetres. y is up from the floor, the figure faces +z, and its LEFT side is +x (so the heart's tip is at +x and
   the liver at -x; seen from the front the figure's left is on the viewer's right, as in every atlas).

   One primitive makes nearly everything: a tube along a path of points, each with two half widths (a to the side, b to the front)
   and the bone it belongs to. An ellipsoid is a short tube. Sheet muscles of the trunk are patches laid on the skin of the
   trunk, a little under it. Posing moves the points with their bones and builds the tube again, so nothing tears at a joint. */

/* ===== 1. small maths ===== */
const BG_D = Math.PI / 180;
const bgSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const bgCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const bgDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const bgNorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const bgClamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/* a rigid move as 12 numbers: p' = R p + t, R by rows */
const bgI = () => [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
function bgMul(A, B) {
  const o = new Array(12);
  for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; o[9 + r] = A[r * 3] * B[9] + A[r * 3 + 1] * B[10] + A[r * 3 + 2] * B[11] + A[9 + r]; }
  return o;
}
/* a turn about the x or the z axis through a point */
function bgRot(ax, deg, p) {
  const a = deg * BG_D, c = Math.cos(a), s = Math.sin(a), R = ax === 'x' ? [1, 0, 0, 0, c, -s, 0, s, c] : [c, -s, 0, s, c, 0, 0, 0, 1];
  return R.concat([p[0] - (R[0] * p[0] + R[1] * p[1] + R[2] * p[2]), p[1] - (R[3] * p[0] + R[4] * p[1] + R[5] * p[2]), p[2] - (R[6] * p[0] + R[7] * p[1] + R[8] * p[2])]);
}
const bgAt = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[9], M[3] * p[0] + M[4] * p[1] + M[5] * p[2] + M[10], M[6] * p[0] + M[7] * p[1] + M[8] * p[2] + M[11]];
const bgDir = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[3] * p[0] + M[4] * p[1] + M[5] * p[2], M[6] * p[0] + M[7] * p[1] + M[8] * p[2]];

/* ===== 2. joints and the pose ===== */
/* where the joints are when standing (left side; the right is the mirror) */
const BG_J = { lum: [0, 100, -4], che: [0, 116, -5], sh: [18.5, 141, -1], el: [21.4, 110.8, -1], hip: [9, 90, 0], kn: [7.5, 48, 0], an: [6.5, 8, -1] };
/* how far each joint goes, in degrees: el elbow bends, kn knee bends, sf arm forward (minus: back), sa arm out to the side,
   hf thigh forward (minus: back), ha thigh out, an foot down (minus: up), tr trunk forward (minus: back), tl trunk to its left */
const BG_RANGE = { el: [0, 145], kn: [0, 135], sf: [-50, 170], sa: [0, 170], hf: [-20, 120], ha: [0, 45], an: [-20, 45], tr: [-25, 60], tl: [-30, 30] };
const BG_POSE0 = { elL: 0, elR: 0, knL: 0, knR: 0, sfL: 0, sfR: 0, saL: 0, saR: 0, hfL: 0, hfR: 0, haL: 0, haR: 0, anL: 0, anR: 0, tr: 0, tl: 0, ry: 0 };
function bgPose(q) {
  const o = {}; q = q || {};
  for (const k in BG_POSE0) { let v = Number(q[k]); if (!isFinite(v)) v = 0; const r = BG_RANGE[k.replace(/[LR]$/, '')]; o[k] = r ? bgClamp(v, r[0], r[1]) : bgClamp(v, -40, 40); }
  return o;
}
/* every bone's move for a pose. Names: pel pelvis, lum loins, che chest, hed head, ua upper arm, fa forearm, ha hand, th thigh,
   sh shank, ft foot (with L or R); and the half way moves that keep skin and long muscles smooth over a joint:
   lmh chh (trunk), sd and se (shoulder), eh (elbow), hp (hip), kh (knee), ah (ankle) */
function bgBones(q) {
  const M = {}, J = BG_J; q = q || BG_POSE0;
  M.pel = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, q.ry || 0, 0];
  const lum = (k) => bgMul(M.pel, bgMul(bgRot('z', q.tl * 0.6 * k, J.lum), bgRot('x', q.tr * 0.6 * k, J.lum)));
  M.lmh = lum(0.5); M.lum = lum(1);
  const che = (k) => bgMul(M.lum, bgMul(bgRot('z', q.tl * 0.4 * k, J.che), bgRot('x', q.tr * 0.4 * k, J.che)));
  M.chh = che(0.5); M.che = che(1); M.hed = M.che;
  for (const S of ['L', 'R']) {
    const g = S === 'L' ? 1 : -1, m = (p) => [p[0] * g, p[1], p[2]];
    const sh = (k) => bgMul(M.che, bgMul(bgRot('z', g * q['sa' + S] * k, m(J.sh)), bgRot('x', -q['sf' + S] * k, m(J.sh))));
    M['sd' + S] = sh(0.5); M['se' + S] = sh(0.8); M['ua' + S] = sh(1);
    M['eh' + S] = bgMul(M['ua' + S], bgRot('x', -q['el' + S] / 2, m(J.el))); M['fa' + S] = bgMul(M['ua' + S], bgRot('x', -q['el' + S], m(J.el))); M['ha' + S] = M['fa' + S];
    const hp = (k) => bgMul(M.pel, bgMul(bgRot('z', g * q['ha' + S] * k, m(J.hip)), bgRot('x', -q['hf' + S] * k, m(J.hip))));
    M['hp' + S] = hp(0.5); M['th' + S] = hp(1);
    M['kh' + S] = bgMul(M['th' + S], bgRot('x', q['kn' + S] / 2, m(J.kn))); M['sh' + S] = bgMul(M['th' + S], bgRot('x', q['kn' + S], m(J.kn)));
    M['ah' + S] = bgMul(M['sh' + S], bgRot('x', q['an' + S] / 2, m(J.an))); M['ft' + S] = bgMul(M['sh' + S], bgRot('x', q['an' + S], m(J.an)));
  }
  return M;
}

/* ===== 3. tubes ===== */
/* how fine: [around, between two points] for turning (0) and for standing still (1) */
const BG_Q = { skin: [[14, 2], [22, 3]], bone: [[6, 1], [8, 2]], thin: [[5, 1], [6, 2]], mus: [[7, 2], [10, 3]], org: [[8, 2], [12, 3]], big: [[10, 2], [16, 3]], gut: [[6, 1], [7, 2]] };
const bgBone = (b, mir) => (mir && /[LR]$/.test(b) ? b.slice(0, -1) + (b.slice(-1) === 'L' ? 'R' : 'L') : b);
/* the rings of a tube in a pose. pr: { pts: [[x, y, z, a, b, bone]], f front, q fineness, e roundness (2 an ellipse, more is
   boxier), m 1 a muscle (keeps its volume) }. Each ring: [cx, cy, cz, sx, sy, sz, nx, ny, nz, a, b, v, y0] */
function bgRings(pr, C, lod, mir, act, vk) {
  const P = pr.pts, n = P.length, g = mir ? -1 : 1, f0 = pr.f || [0, 0, 1], Q = (BG_Q[pr.q || 'bone'] || BG_Q.bone)[lod ? 1 : 0], sub = pr.sub != null ? pr.sub : Q[1], X = [];
  for (let i = 0; i < n; i++) { const p = P[i], M = C.M[bgBone(p[5] || pr.bone || 'pel', mir)], c = bgAt(M, [p[0] * g, p[1], p[2]]), f = bgDir(M, [f0[0] * g, f0[1], f0[2]]); X.push([c[0], c[1], c[2], f[0], f[1], f[2], p[3], p[4] == null ? p[3] : p[4], p[1]]); }
  let k = 1;
  if (pr.m) { /* a muscle keeps its volume: shorter is thicker, longer is thinner; one that works swells a little more */
    let L = 0; for (let i = 1; i < n; i++) L += Math.hypot(X[i][0] - X[i - 1][0], X[i][1] - X[i - 1][1], X[i][2] - X[i - 1][2]);
    if (pr.L0 == null) { let L0 = 0; for (let i = 1; i < n; i++) L0 += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); pr.L0 = L0; }
    /* the tendons do not stretch: the belly, about half of the length, takes all of the change */
    k = bgClamp(1 + ((vk != null ? vk : Math.sqrt(pr.L0 / (L || 1))) - 1) * 2.2, 0.7, 1.5) * (1 + 0.12 * Math.max(0, act || 0));
  }
  const R = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < n - 1; i++) {
    const A = X[i ? i - 1 : 0], B = X[i], D = X[i + 1], E = X[i + 2 < n ? i + 2 : n - 1], m = i === n - 2 ? sub : sub - 1;
    for (let j = 0; j <= m; j++) { const t = j / sub, r = new Array(13); for (let q = 0; q < 6; q++) r[q] = cr(A[q], B[q], D[q], E[q], t); r[9] = Math.max(0.02, cr(A[6], B[6], D[6], E[6], t)); r[10] = Math.max(0.02, cr(A[7], B[7], D[7], E[7], t)); r[12] = B[8] + (D[8] - B[8]) * t; R.push(r); }
  }
  const N = R.length; let len = 0; const at = [0];
  for (let i = 1; i < N; i++) { len += Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1], R[i][2] - R[i - 1][2]); at.push(len); }
  for (let i = 0; i < N; i++) {
    const r = R[i], a = R[i ? i - 1 : 0], b = R[i < N - 1 ? i + 1 : N - 1]; let t = bgNorm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), f = [r[3], r[4], r[5]], s = bgCross(t, f);
    if (Math.hypot(s[0], s[1], s[2]) < 0.05) s = bgCross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    s = bgNorm(s); const nn = bgCross(s, t); r[3] = s[0]; r[4] = s[1]; r[5] = s[2]; r[6] = nn[0]; r[7] = nn[1]; r[8] = nn[2]; r[11] = len ? at[i] / len : 0;
    if (pr.m) { const w = pr.tend ? 1 : 1; r[9] *= k * w; r[10] *= k * w; }
    if (pr.wob) { const h = 1 + pr.wob * Math.sin(r[11] * pr.wobn * 6.2832); r[9] *= h; r[10] *= h; }
  }
  return R;
}
const bgPow = (c, e) => (e === 2 ? c : (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 2 / e));
/* a point of a ring at the angle u (0 to its left side, a quarter turn to its front) */
function bgOn(r, u, e, k) { const c = bgPow(Math.cos(u), e || 2) * r[9] * (k == null ? 1 : k), s = bgPow(Math.sin(u), e || 2) * r[10] * (k == null ? 1 : k); return [r[0] + r[3] * c + r[6] * s, r[1] + r[4] * c + r[7] * s, r[2] + r[5] * c + r[8] * s]; }
/* is a point inside a tube: less than 1 is inside (the smallest value over its stretches), 9 when beside all of them */
function bgInside(R, p, e) {
  let best = 9; e = e || 2; const side = (r) => (p[0] - r[0]) * (r[7] * r[5] - r[8] * r[4]) + (p[1] - r[1]) * (r[8] * r[3] - r[6] * r[5]) + (p[2] - r[2]) * (r[6] * r[4] - r[7] * r[3]);
  let da = side(R[0]);
  for (let i = 0; i < R.length - 1; i++) {
    const a = R[i], b = R[i + 1], db = side(b), d0 = da; da = db; if (d0 < -0.3 || db > 0.3) continue; const t = bgClamp(d0 / ((d0 - db) || 1e-9), 0, 1);
    const m = (q) => a[q] + (b[q] - a[q]) * t, v = [p[0] - m(0), p[1] - m(1), p[2] - m(2)], x = (v[0] * m(3) + v[1] * m(4) + v[2] * m(5)) / m(9), z = (v[0] * m(6) + v[1] * m(7) + v[2] * m(8)) / m(10), w = Math.pow(Math.pow(Math.abs(x), e) + Math.pow(Math.abs(z), e), 1 / e);
    if (w < best) best = w;
  }
  return best;
}
/* the colour of a point of a part: its own, with the marks that make it readable (fibres, tendon ends, rings, bands) */
function bgTone(pr, col, v, u, y) {
  let r = col[0], g = col[1], b = col[2], k = 1;
  const st = pr.st;
  if (st === 'fib') { k = 1 + 0.07 * Math.sin(u * 9 + v * 3); const e = pr.te == null ? 0.14 : pr.te, w = e ? bgClamp(Math.min(v, 1 - v) / e, 0, 1) : 1; if (w < 1) { const t = 1 - w * w; r += (232 - r) * t; g += (222 - g) * t; b += (206 - b) * t; } }
  else if (st === 'fold') k = 1 + 0.09 * Math.sin(v * 44 + 2.8 * Math.sin(u * 5)) + 0.04 * Math.sin(u * 11 + v * 9);
  else if (st === 'ring') k = 1 + 0.1 * Math.sin(v * (pr.stn || 16) * 6.2832);
  else if (st === 'band') { for (const yb of pr.bands || []) if (Math.abs(y - yb) < 0.7) { r = 226; g = 214; b = 198; } k = 1 + 0.05 * Math.sin(u * 14); }
  else if (st === 'zig') k = 1 + 0.1 * Math.sin(y * 1.6);
  else if (st === 'lobe') { for (const L of pr.lobes || []) if (u >= (L[2] == null ? -2 : L[2]) && y < L[0] + L[1] * u) k -= 0.1; }
  return [bgClamp(r * k, 0, 255), bgClamp(g * k, 0, 255), bgClamp(b * k, 0, 255)];
}
/* a growing mesh: p positions, n normals, c colours, i triangles */
function bgMeshNew() { return { p: [], c: [], i: [] }; }
function bgMeshTube(G, R, pr, col, lod) {
  const Q = (BG_Q[pr.q || 'bone'] || BG_Q.bone)[lod ? 1 : 0], S = pr.segs ? pr.segs[lod ? 1 : 0] : pr.seg || Q[0], N = R.length, base = G.p.length / 3, e = pr.e || 2, half = pr.half ? 0.5 : 1, lobe = pr.st === 'lobe';
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const u0 = j / S * 6.2832 * half + (pr.u0 || 0), u = pr.flipU ? Math.PI - u0 : u0, p = bgOn(R[i], u, e), t = bgTone(pr, col, R[i][11], lobe ? Math.sin(u) : u, lobe ? R[i][12] : p[1]); G.p.push(p[0], p[1], p[2]); G.c.push(t[0], t[1], t[2]); }
  const wrap = pr.half ? S - 1 : S;
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < wrap; j++) { const a = base + i * S + j, b = base + i * S + (j + 1) % S, c = a + S, d = b + S; G.i.push(a, b, c, b, d, c); }
  if (pr.open) return;
  for (const end of [0, N - 1]) { const r = R[end], k = G.p.length / 3, t = bgTone(pr, col, r[11], 0, r[1]); G.p.push(r[0], r[1], r[2]); G.c.push(t[0], t[1], t[2]); for (let j = 0; j < wrap; j++) G.i.push(k, base + end * S + j, base + end * S + (j + 1) % S); }
}
/* a patch on the skin of the trunk, a little under it. rows: [y, from, to]; an edge is an angle (0 the left flank, a quarter
   turn the front), or 100 + x for "x cm from the middle on the front", or -(100 + x) on the back */
function bgEdge(v, a, e) { if (Math.abs(v) < 50) return v; const x = Math.abs(v) - 100, c = Math.pow(bgClamp(x / a, 0, 1), (e || 2) / 2), u = Math.acos(c); return v > 0 ? u : -u; }
function bgRingAt(R, y) {
  let lo = 0, hi = R.length - 1; if (y <= R[0][12]) return R[0]; if (y >= R[hi][12]) return R[hi];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R[m][12] <= y) lo = m; else hi = m; }
  const a = R[lo], b = R[hi], t = (y - a[12]) / ((b[12] - a[12]) || 1), r = new Array(13); for (let q = 0; q < 13; q++) r[q] = a[q] + (b[q] - a[q]) * t; return r;
}
function bgPatchGrid(pr, C, lod, mir) {
  const T = C.torso, T0 = C.torso0 || T, e = C.te, rows = pr.rows, ny = Math.max(2, Math.round((pr.ny || 8) * (lod ? 1 : 0.6))), nu = Math.max(2, Math.round((pr.nu || 6) * (lod ? 1 : 0.6))), G = [];
  if (!pr.ur) pr.ur = rows.map((r) => { const a = bgRingAt(T0, r[0])[9]; return [r[0], bgEdge(r[1], a, e), bgEdge(r[2], a, e)]; });
  const U = pr.ur, y0 = U[0][0], y1 = U[U.length - 1][0];
  for (let i = 0; i <= ny; i++) {
    const y = y0 + (y1 - y0) * i / ny; let k = 0; while (k < U.length - 2 && (y1 > y0 ? U[k + 1][0] < y : U[k + 1][0] > y)) k++;
    const t = (y - U[k][0]) / ((U[k + 1][0] - U[k][0]) || 1), ua = U[k][1] + (U[k + 1][1] - U[k][1]) * t, ub = U[k][2] + (U[k + 1][2] - U[k][2]) * t, r = bgRingAt(T, y), row = [], g0 = pr.to ? bgClamp((y - pr.to.y[0]) / (pr.to.y[1] - pr.to.y[0]), 0, 1) : 0, go = g0 * g0 * (3 - 2 * g0);
    for (let j = 0; j <= nu; j++) {
      let u = ua + (ub - ua) * j / nu; const ed = Math.min(i, ny - i, j) === 0 ? 1 : j === nu ? 1 - go : 0, dep = (pr.d || 0.6) + ed * (pr.t || 0.5), m = Math.min(r[9], r[10]);
      if (mir) u = Math.PI - u; const p = bgOn(r, u, e, 1 - dep / m); row.push([p[0], p[1], p[2], y, j / nu]);
    }
    if (pr.to) { /* the sheet goes on over the shoulder to where it holds the arm: one skin from the chest to the bone, no step */
      const A = pr.to.p[0], B = pr.to.p[1], w = bgClamp((y - y0) / (y1 - y0), 0, 1), q = bgAt(C.M[bgBone(A[3], mir)], [0, 1, 2].map((c) => (A[c] + (B[c] - A[c]) * w) * (mir && !c ? -1 : 1))), a = row[nu], z = row[nu - 1], h = bgNorm([a[0] - z[0], a[1] - z[1], a[2] - z[2]]), l = go * Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]) * 0.36, e1 = [0, 1, 2].map((c) => a[c] + (q[c] - a[c]) * go), n = lod ? 6 : 4;
      for (let j = 1; j <= n; j++) { const v = j / n, o = 1 - v; row.push([0, 1, 2].map((c) => o * o * o * a[c] + 3 * o * o * v * (a[c] + h[c] * l) + 3 * o * v * v * (e1[c] - (q[c] - a[c]) * go * 0.3) + v * v * v * e1[c]).concat([y, 1 + v * 0.8])); }
    }
    G.push(row);
  }
  return G;
}
function bgMeshPatch(G, pr, C, col, lod, mir) {
  const g = bgPatchGrid(pr, C, lod, mir), ny = g.length - 1, nu = g[0].length - 1, base = G.p.length / 3;
  for (let i = 0; i <= ny; i++) for (let j = 0; j <= nu; j++) { const p = g[i][j], t = bgTone(pr, col, i / ny, p[4] * 3, p[3]); G.p.push(p[0], p[1], p[2]); G.c.push(t[0], t[1], t[2]); }
  for (let i = 0; i < ny; i++) for (let j = 0; j < nu; j++) { const a = base + i * (nu + 1) + j, b = a + 1, c = a + nu + 1, d = c + 1; G.i.push(a, b, c, b, d, c); }
}
/* smooth normals from the triangles */
function bgNormals(P, I) {
  const N = new Float32Array(P.length);
  for (let k = 0; k < I.length; k += 3) {
    const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  for (let k = 0; k < N.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
  return N;
}
/* what a pose needs before any part is built: the bones, and the skin of the trunk for the patches */
function bgCtx(pose, shape) {
  const C = { q: bgPose(pose), P: shape || {}, te: BG_TORSO.e }; C.M = bgBones(Object.assign({}, C.q, { ry: (pose && pose.ry) || 0 }));
  if (!BG_TORSO.r0) BG_TORSO.r0 = bgRings(BG_TORSO, { M: bgBones(BG_POSE0) }, 1, false);
  C.torso0 = BG_TORSO.r0; C.torso = bgRings(BG_TORSO, C, 1, false); return C;
}
/* one part as a mesh in a pose. act: how hard a muscle works (0 to 1) */
function bgBuild(part, C, lod, act) {
  const G = bgMeshNew(); let vk = null;
  if (part.line) { if (part.L0 == null) part.L0 = bgLen(part, BG_REST()); vk = Math.sqrt(part.L0 / (bgLen(part, C) || 1)); }
  if (part.weld) G.at = [];
  for (const pr of part.prims(C.P)) { const col = pr.col || part.col; if (pr.rows) bgMeshPatch(G, pr, C, col, lod, !!pr.mirU); else { const R = bgRings(pr, C, lod, false, act, vk), from = G.p.length / 3; bgMeshTube(G, R, pr, col, lod); if (G.at && pr.w) G.at.push({ from, to: G.p.length / 3, R, e: pr.e || 2, w: pr.w }); } }
  const p = new Float32Array(G.p), i = new Uint16Array(G.i), c = new Uint8Array(G.c.length); for (let k = 0; k < c.length; k++) c[k] = G.c[k];
  const n = part.weld ? bgWeld(p, i, G.at) : bgNormals(p, i); return part.weld ? { p, c, i, n, at: G.at.map((q) => [q.w, q.from, q.to]) } : { p, c, i, n };
}
/* how far a point is from the skin of a tube (minus: inside), the way straight out of it there and the place along the tube; null when it is beside the tube */
function bgFar(R, p, e) {
  let best = null, da = null;
  for (let i = 0; i < R.length; i++) {
    const r = R[i], db = (p[0] - r[0]) * (r[7] * r[5] - r[8] * r[4]) + (p[1] - r[1]) * (r[8] * r[3] - r[6] * r[5]) + (p[2] - r[2]) * (r[6] * r[4] - r[7] * r[3]), d0 = da; da = db; if (d0 == null || d0 < -0.3 || db > 0.3) continue;
    const a = R[i - 1], t = bgClamp(d0 / ((d0 - db) || 1e-9), 0, 1), m = (q) => a[q] + (r[q] - a[q]) * t, v = [p[0] - m(0), p[1] - m(1), p[2] - m(2)], x = v[0] * m(3) + v[1] * m(4) + v[2] * m(5), z = v[0] * m(6) + v[1] * m(7) + v[2] * m(8), A = m(9), B = m(10), w = Math.pow(Math.pow(Math.abs(x) / A, e) + Math.pow(Math.abs(z) / B, e), 1 / e) || 1e-6;
    if (!best || w < best.w - 1e-5) best = { w, x, z, A, B, i: i - 1 + t, a, r, m };
  }
  if (!best) return null; const { w, x, z, A, B, a, r, m } = best, l = Math.hypot(x, z) || 1e-6, ro = (q) => l / (Math.pow(Math.pow(Math.abs(x) / q[9], e) + Math.pow(Math.abs(z) / q[10], e), 1 / e) || 1e-6), h = [r[0] - a[0], r[1] - a[1], r[2] - a[2]], L = Math.hypot(h[0], h[1], h[2]) || 1e-6, k = bgClamp((ro(r) - ro(a)) / L, -3, 3);
  const gx = Math.sign(x) * Math.pow(Math.abs(x) / A, e - 1) / A, gz = Math.sign(z) * Math.pow(Math.abs(z) / B, e - 1) / B, g = Math.hypot(gx, gz) || 1e-6;
  return { d: (l - l / w) / Math.sqrt(1 + k * k) * Math.min(1, (x * gx + z * gz) / (g * l) + 0.02), i: best.i, n: bgNorm([0, 1, 2].map((q) => (m(3 + q) * gx + m(6 + q) * gz) / g - h[q] / L * k)) };
}
/* the skin of the arms grows out of the skin of the trunk: near the line where two tubes meet the points of both go to one rounded skin over
   them, and take its light, so there is no edge to be seen. at: [{ from, to (points), R, e, w: 1 the trunk or 2 an arm }] */
const BG_WELD = 5.2;
function bgWeld(P, I, at) {
  const T = at.find((q) => q.w === 1), N0 = [];
  for (const q of at) if (q.w === 2) {
    /* only the first part of an arm: it hangs free of the flank below the armpit, and its hidden end adds nothing */
    const Q = q.R, y0 = Q.map((r) => r[12]), top = Q.slice(0, y0.findIndex((y) => y < 122)), K = top.map((r, i) => BG_WELD * bgClamp(i / 3.5, 0, 1) * bgClamp((r[12] - 125.5) / 8, 0, 1)), bx = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const r of top) for (let k = 0; k < 3; k++) { bx[k] = Math.min(bx[k], r[k] - 11); bx[k + 3] = Math.max(bx[k + 3], r[k] + 11); }
    const Tr = T.R.filter((r) => r[12] > 112);
    for (const m of [T, q]) for (let v = m.from; v < m.to; v++) {
      const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; if (p[0] < bx[0] || p[1] < bx[1] || p[2] < bx[2] || p[0] > bx[3] || p[1] > bx[4] || p[2] > bx[5]) continue; let n = null, wt = 0;
      const s = p.slice(); for (let it = 0; it < 4; it++) {
        const a = bgFar(Tr, s, T.e), b = bgFar(top, s, q.e); if (!a || !b) { if (!it) break; continue; } const j = Math.floor(b.i), k = K[j] + ((K[j + 1] == null ? K[j] : K[j + 1]) - K[j]) * (b.i - j), o = m === T ? b.d : a.d; if (!it) { if (k < 0.05 || o > k || o < -3.4) break; wt = o > 0 ? 1 : bgClamp((o + 3.4) / 2, 0, 1); }
        const h = bgClamp(0.5 + 0.5 * (b.d - a.d) / k, 0, 1), f = b.d + (a.d - b.d) * h - k * h * (1 - h); n = bgNorm([0, 1, 2].map((c) => b.n[c] * (1 - h) + a.n[c] * h)); const go = bgClamp(f, -1.6, 1.6); for (let c = 0; c < 3; c++) s[c] -= n[c] * go;
      }
      if (n) { for (let c = 0; c < 3; c++) P[v * 3 + c] += (s[c] - p[c]) * wt; N0.push([v, n, wt]); }
    }
  }
  const N = bgNormals(P, I); for (const [v, n, wt] of N0) { const g = N[v * 3] * n[0] + N[v * 3 + 1] * n[1] + N[v * 3 + 2] * n[2] < 0 ? -1 : 1, u = bgNorm([0, 1, 2].map((c) => N[v * 3 + c] * (1 - wt) + n[c] * g * wt)); for (let c = 0; c < 3; c++) N[v * 3 + c] = u[c]; } return N;
}
/* the length of a muscle in a pose: along its line of action when it has one, else along its first tube */
function bgLen(part, C) {
  const L = part.line; let pts;
  if (L) pts = L.map((p) => bgAt(C.M[p[3]], p));
  else { const pr = part.prims(C.P)[0]; pts = pr.pts.map((p) => bgAt(C.M[p[5] || pr.bone || 'pel'], p)); }
  let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); return s;
}

/* ===== 4. looking at it ===== */
/* v: { yaw, pitch (degrees), zoom, cx, cy, w, h }. Gives [x on the picture, y on the picture, nearness] */
function bgView(v) {
  const a = (v.yaw || 0) * BG_D, b = (v.pitch || 0) * BG_D, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), k = (v.zoom || 1) * v.h / 186, cx = v.cx || 0, cy = v.cy == null ? 86 : v.cy, ox = v.w / 2 + (v.ox || 0), oy = v.h / 2 + (v.oy || 0);
  const R = [ca, 0, sa, sa * sb, cb, -ca * sb, -sa * cb, sb, ca * cb];
  const f = (p) => { const x = p[0] - cx, y = p[1] - cy, z = p[2]; return [ox + (R[0] * x + R[2] * z) * k, oy - (R[3] * x + R[4] * y + R[5] * z) * k, R[6] * x + R[7] * y + R[8] * z]; };
  f.R = R; f.k = k; f.dir = (p) => [R[0] * p[0] + R[2] * p[2], -(R[3] * p[0] + R[4] * p[1] + R[5] * p[2]), R[6] * p[0] + R[7] * p[1] + R[8] * p[2]]; return f;
}
/* a plain picture worked out here, for where WebGL is missing and for looking at the shapes in Node.
   list: [{ m mesh, a how solid (1), off [x, y, z], tint [r, g, b, k], half -1 or 1 (only that side of the body) }] */
function bgRaster(list, v, bg) {
  const W = v.w, H = v.h, px = new Uint8ClampedArray(W * H * 4), zb = new Float32Array(W * H).fill(-1e9), f = bgView(v), R = f.R;
  if (bg) for (let i = 0; i < W * H; i++) { px[i * 4] = bg[0]; px[i * 4 + 1] = bg[1]; px[i * 4 + 2] = bg[2]; px[i * 4 + 3] = 255; }
  const L = bgNorm([-0.35, 0.55, 0.75]);
  const pass = (it, solid) => {
    const m = it.m, P = m.p, Nn = m.n, Cc = m.c, I = m.i, off = it.off || [0, 0, 0], al = it.a == null ? 1 : it.a, n = P.length / 3, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), sh = new Float32Array(n);
    for (let i = 0; i < n; i++) { const q = f([P[i * 3] + off[0], P[i * 3 + 1] + off[1], P[i * 3 + 2] + off[2]]); sx[i] = q[0]; sy[i] = q[1]; sz[i] = q[2]; const d = f.dir([Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2]]); let l = d[0] * L[0] - d[1] * L[1] + d[2] * L[2]; if (d[2] < 0) l = -l; sh[i] = 0.42 + 0.62 * (l * 0.5 + 0.5) - 0.16 * (1 - Math.abs(d[2])); }
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k], b = I[k + 1], c = I[k + 2]; if (it.half && (P[a * 3] + P[b * 3] + P[c * 3]) * it.half < 0) continue;
      const x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c], ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(ar) < 1e-6) continue;
      const xa = Math.max(0, Math.floor(Math.min(x0, x1, x2))), xb = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2))), ya = Math.max(0, Math.floor(Math.min(y0, y1, y2))), yb = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        const w0 = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / ar, w1 = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / ar, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * sz[a] + w1 * sz[b] + w2 * sz[c], o = y * W + x; if (z <= zb[o]) continue; const s = w0 * sh[a] + w1 * sh[b] + w2 * sh[c];
        let r = (w0 * Cc[a * 3] + w1 * Cc[b * 3] + w2 * Cc[c * 3]) * s, g = (w0 * Cc[a * 3 + 1] + w1 * Cc[b * 3 + 1] + w2 * Cc[c * 3 + 1]) * s, bl = (w0 * Cc[a * 3 + 2] + w1 * Cc[b * 3 + 2] + w2 * Cc[c * 3 + 2]) * s;
        if (it.tint) { const t = it.tint[3]; r += (it.tint[0] - r) * t; g += (it.tint[1] - g) * t; bl += (it.tint[2] - bl) * t; }
        if (solid) { zb[o] = z; px[o * 4] = r; px[o * 4 + 1] = g; px[o * 4 + 2] = bl; px[o * 4 + 3] = 255; }
        else { const A = px[o * 4 + 3] / 255; px[o * 4] = px[o * 4] * (1 - al) + r * al; px[o * 4 + 1] = px[o * 4 + 1] * (1 - al) + g * al; px[o * 4 + 2] = px[o * 4 + 2] * (1 - al) + bl * al; px[o * 4 + 3] = 255 * (al + A * (1 - al)); zb[o] = z; }
      }
    }
  };
  for (const it of list) if (it.a == null || it.a >= 0.99) pass(it, true);
  for (const it of list) if (it.a != null && it.a < 0.99 && it.a > 0.01) pass(it, false);
  return px;
}
/* the outline of a tube on the picture, for the drawing kept with the item (plain shapes, no shading: small and safe) */
function bgOutline(R, f, e) {
  const n = R.length, A = [], B = [], P = R.map((r) => f(r)); let len = 0, wmax = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const a = P[i ? i - 1 : 0], b = P[i < n - 1 ? i + 1 : n - 1]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy); if (i) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    if (l < 1e-6) { dx = 1; dy = 0; } else { dx /= l; dy /= l; } const px = -dy, py = dx, s = f.dir([R[i][3], R[i][4], R[i][5]]), nn = f.dir([R[i][6], R[i][7], R[i][8]]), w = Math.hypot(R[i][9] * (s[0] * px + s[1] * py), R[i][10] * (nn[0] * px + nn[1] * py)) * f.k;
    A.push([P[i][0] + px * w, P[i][1] + py * w]); B.push([P[i][0] - px * w, P[i][1] - py * w]); if (w > wmax) wmax = w; z += P[i][2];
  }
  if (len < wmax * 1.2) { /* seen from its end: the hull of its rings */
    const pts = []; for (const r of R) for (let j = 0; j < 8; j++) { const q = f(bgOn(r, j / 8 * 6.2832, e)); pts.push([q[0], q[1]]); } return { pts: bgHull(pts), z: z / n };
  }
  return { pts: A.concat(B.reverse()), z: z / n };
}
function bgHull(p) {
  p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop(); return lo.concat(up);
}
/* the still drawing: flat shapes from the back to the front. o: { w, h, yaw, pitch, zoom, layers [skin, muscles, bones, organs]
   each 0 or 1, pose, shape, ink } */
function bgStill(o) {
  const C = bgCtx(o.pose, o.shape), f = bgView(o), S = [], lay = o.layers || [1, 0, 0, 0], hex = (c, k) => '#' + c.map((x) => ('0' + Math.round(bgClamp(x * k, 0, 255)).toString(16)).slice(-2)).join('');
  for (const part of bgParts()) {
    if (!lay[part.L] || (o.hide && o.hide[part.id])) continue;
    for (const pr of part.prims(C.P)) {
      const col = pr.col || part.col; let g;
      if (pr.rows) { const G = bgPatchGrid(pr, C, 0, !!pr.mirU), ny = G.length - 1, nu = G[0].length - 1, pts = []; let z = 0; const add = (p) => { const q = f(p); pts.push([q[0], q[1]]); z += q[2]; }; for (let j = 0; j <= nu; j++) add(G[0][j]); for (let i = 1; i <= ny; i++) add(G[i][nu]); for (let j = nu - 1; j >= 0; j--) add(G[ny][j]); for (let i = ny - 1; i > 0; i--) add(G[i][0]); g = { pts, z: z / pts.length + 0.5 }; }
      else g = bgOutline(bgRings(pr, C, 0, false, 0), f, pr.e);
      if (g.pts.length > 2) S.push([g.z, '<path d="M' + g.pts.map((p) => Math.round(p[0] * 10) / 10 + ' ' + Math.round(p[1] * 10) / 10).join('L') + 'Z" fill="' + hex(col, 1) + '" stroke="' + hex(col, 0.62) + '"/>']);
    }
  }
  S.sort((a, b) => a[0] - b[0]);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + o.w + ' ' + o.h + '"><g stroke-width="0.7" stroke-linejoin="round">' + S.map((s) => s[1]).join('') + '</g></svg>';
}

/* ===== 5. the body itself ===== */
const BG_COL = { skin: [224, 190, 166], bone: [234, 226, 206], cart: [190, 212, 222], mus: [178, 60, 54], tend: [232, 222, 206], brain: [228, 182, 178], lung: [228, 152, 150], heart: [168, 44, 50], liver: [134, 62, 46], stom: [224, 164, 142], sint: [230, 176, 152], colon: [196, 138, 118], kid: [150, 72, 60], blad: [232, 204, 124], panc: [230, 198, 122], spleen: [124, 62, 94], gall: [92, 140, 84], art: [204, 44, 44], vein: [56, 86, 176], nerve: [238, 208, 84], dia: [196, 98, 86], air: [200, 216, 228], eso: [208, 152, 132], dark: [74, 62, 58], tooth: [246, 242, 230] };
/* an ellipsoid as a short tube. r: half sizes [to the side, along the axis, to the front]; o.A the axis (up), o.f the front */
function bgE(c, r, bone, o) {
  o = o || {}; const A = bgNorm(o.A || [0, 1, 0]), pts = [];
  for (let k = 0; k <= 6; k++) { const t = (-90 + k * 30) * BG_D, s = Math.sin(t), w = Math.max(0.06, Math.cos(t)); pts.push([c[0] + A[0] * r[1] * s, c[1] + A[1] * r[1] * s, c[2] + A[2] * r[1] * s, r[0] * w, r[2] * w, bone]); }
  return Object.assign({ pts, sub: 1 }, o);
}
/* the same thing on the other side of the body */
function bgFlip(pr) {
  const o = Object.assign({}, pr); delete o.L0; delete o.ur;
  if (pr.rows) { o.mirU = !pr.mirU; return o; }
  o.pts = pr.pts.map((p) => { const q = p.slice(); q[0] = -q[0]; if (q[5]) q[5] = bgBone(q[5], true); return q; }); if (pr.bone) o.bone = bgBone(pr.bone, true);
  if (pr.f) o.f = [-pr.f[0], pr.f[1], pr.f[2]]; o.flipU = !pr.flipU; return o;
}
const bgBoth = (pr) => [pr, bgFlip(pr)];
/* the middle of the spine's bodies at a height */
const BG_SP = [[85, -5.6], [88, -7.2], [92, -8], [96, -7], [100.5, -4.4], [104, -3.2], [108, -3], [112, -3.8], [116, -5], [122, -6.2], [130, -6.6], [137, -5.6], [142, -4], [145, -3], [149, -1.4], [153.5, -1.6]];
function bgSpineZ(y) { const T = BG_SP; if (y <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (y <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (y - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[T.length - 1][1]; }
const BG_ST = [[119.8, 7.8], [122.4, 8], [124, 7.9], [130, 7.2], [136, 6.3], [138, 5.8], [140.6, 5.1]];
function bgSternZ(y) { const T = BG_ST; if (y <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (y <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (y - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[T.length - 1][1]; }
/* the skin of the trunk: the patches of the sheet muscles lie on it */
const BG_TORSO = { q: 'skin', w: 1, segs: [18, 36], e: 2.2, f: [0, 0, 1], pts: [[0, 76.8, 0, 2, 3.4, 'pel'], [0, 79.5, 0, 8, 7.8, 'pel'], [0, 82.5, -0.2, 13.6, 9.7, 'pel'], [0, 86, -0.7, 15.7, 10.7, 'pel'], [0, 89.5, -1, 16.2, 11, 'pel'], [0, 95, -0.6, 15.6, 10.6, 'pel'], [0, 101, 0.2, 14, 9.9, 'lmh'], [0, 106, 0.6, 13.2, 9.6, 'lum'], [0, 111, 0.6, 13.2, 9.8, 'lum'], [0, 116, 0.4, 13.9, 10.4, 'chh'], [0, 122, 0.2, 14.9, 11.2, 'che'], [0, 129, -0.2, 15.8, 11.6, 'che'], [0, 136, -0.6, 16.4, 11, 'che'], [0, 140, -0.9, 16.5, 9.9, 'che'], [0, 142.8, -1.1, 16, 8.6, 'che'], [0, 144.4, -1.2, 13.6, 7.5, 'che'], [0, 145.8, -1.2, 9.4, 6.7, 'che'], [0, 147.5, -0.8, 5.9, 6, 'che'], [0, 151.5, -0.3, 5.6, 5.9, 'hed']] };
const BG_REST = () => { if (!BG_REST.c) BG_REST.c = bgCtx(BG_POSE0, {}); return BG_REST.c; };

function bgSkin() {
  const S = { q: 'skin' }, t = (pts, o) => Object.assign({ pts }, S, o);
  const arm = t([[9.5, 138.6, -1, 2.4, 3, 'che'], [14.4, 139.6, -1, 3.7, 4.6, 'che'], [18.1, 139.4, -1, 4.6, 5.3, 'sdL'], [20.2, 136.4, -1, 4.8, 5.4, 'seL'], [20.5, 132.5, -1, 4.8, 5.2, 'uaL'], [20.6, 127, -1, 4.4, 4.7, 'uaL'], [21.2, 116, -1, 3.9, 3.9, 'uaL'], [21.4, 110.8, -1, 3.9, 3.7, 'ehL'], [21.9, 105, -0.9, 4.2, 3.6, 'faL'], [22.7, 95, -0.5, 3.4, 2.9, 'faL'], [23.4, 86.5, -0.1, 2.8, 2, 'faL'], [23.8, 81, 0, 4.1, 1.6, 'haL'], [24.1, 77, 0.2, 4, 1.4, 'haL'], [24.2, 75.2, 0.3, 3.6, 1.1, 'haL'], [24.2, 74.6, 0.3, 2.4, 0.7, 'haL']], { w: 2, segs: [14, 26] });
  const fing = [[21.4, 69.5, 0.86], [22.75, 67.3, 0.92], [24.1, 66.6, 0.94], [25.45, 67.7, 0.9]].map((q) => t([[q[0] + 0.05, 76.5, 0.15, q[2], q[2], 'haL'], [q[0] + 0.02, 73, 0.2, q[2], q[2] * 0.95, 'haL'], [q[0], q[1] + 1.2, 0.3, q[2] * 0.9, q[2] * 0.85, 'haL'], [q[0], q[1], 0.3, 0.3, 0.3, 'haL']], { seg: 6, sub: 1 }));
  const toes = [[4.6, 2.2, 18.6, 1.35], [6.6, 1.9, 19, 1], [8.2, 1.8, 18.5, 0.95], [9.6, 1.7, 17.6, 0.9], [10.8, 1.6, 16.3, 0.85]].map((q) => bgE([q[0], q[1], q[2]], [q[3], 1.7, q[3] * 0.85], 'ftL', { q: 'thin', seg: 6, A: [0, 0, 1], f: [0, 1, 0] }));
  const ankle = [bgE([8.75, 8.6, -1.6], [0.95, 1.5, 1.3], 'shL', { q: 'thin', seg: 6 }), bgE([4.3, 9.4, -1], [0.9, 1.4, 1.2], 'shL', { q: 'thin', seg: 6 })];
  const thumb = t([[25.8, 83.5, 0.6, 1.3, 1.2, 'haL'], [27.6, 79.5, 1.2, 1.25, 1.1, 'haL'], [28.8, 75.5, 1.8, 1, 0.9, 'haL'], [29.2, 73.6, 2, 0.5, 0.5, 'haL']], { seg: 8, sub: 1 });
  const leg = t([[9.2, 95, 0, 5, 6.2, 'pel'], [8.6, 88.5, -1, 6, 7, 'hpL'], [8.8, 84, -1.1, 7.3, 7.4, 'thL'], [8.9, 80, -0.6, 8.1, 8.5, 'thL'], [9, 73, 0, 8.2, 8.4, 'thL'], [8.4, 62, 0.2, 6.9, 7.2, 'thL'], [7.8, 53, 0.2, 5.5, 5.8, 'thL'], [7.5, 48, 0.3, 5.2, 5.6, 'khL'], [7.4, 43, -0.6, 4.9, 5.2, 'shL'], [7.2, 36, -1.4, 5.2, 5.9, 'shL'], [6.9, 25, -0.9, 4, 4.4, 'shL'], [6.6, 14, -0.9, 3, 3.4, 'shL'], [6.5, 8, -1, 2.9, 3.5, 'ahL'], [6.5, 4.6, -1.4, 2.7, 3.2, 'ftL'], [6.5, 3, -1.6, 1.2, 1.5, 'ftL']]);
  const foot = t([[6.5, 3.6, -7.4, 0.8, 1.2, 'ftL'], [6.5, 3.7, -6, 2.6, 3.2, 'ftL'], [6.6, 4, -1, 2.9, 3.8, 'ftL'], [6.8, 3.5, 5, 3.6, 3.2, 'ftL'], [7.2, 2.4, 11, 4.3, 2.1, 'ftL'], [7.5, 1.5, 16, 4, 1.3, 'ftL'], [7.6, 1.2, 18.4, 2.4, 0.9, 'ftL']], { f: [0, 1, 0], seg: 14 });
  const head = t([[0, 147.6, 2, 3, 3.6, 'hed'], [0, 149.6, 2.6, 5.7, 7.5, 'hed'], [0, 153, 1.8, 6.7, 8.7, 'hed'], [0, 158, 1, 7.4, 9.5, 'hed'], [0, 163, 0.5, 7.5, 9.6, 'hed'], [0, 167.4, 0.3, 6.2, 8, 'hed'], [0, 169.5, 0.2, 3.2, 4.2, 'hed'], [0, 170, 0.2, 0.4, 0.5, 'hed']]);
  return [BG_TORSO, head, bgE([0, 156, 10], [1.3, 2.2, 1.5], 'hed', { q: 'thin', seg: 8 })].concat(bgBoth(bgE([7.6, 158, 0.2], [0.6, 2.8, 1.5], 'hed', { q: 'thin', seg: 8 })), bgBoth(arm), bgBoth(thumb), bgBoth(leg), bgBoth(foot), ...fing.concat(toes, ankle).map(bgBoth));
}
function bgRibs(P) {
  const br = (P && P.br) || 0, out = [], W = [5.6, 8, 9.8, 10.8, 11.5, 12, 12.3, 12.4, 12.2, 11.6, 10.2, 8.4], D = [3, 5, 6, 7, 7.5, 8, 8.5, 9, 9, 8.5, 6, 4], YS = [139.6, 136, 133, 130, 127, 124.8, 123.2], FE = [0.8, 0.82, 0.83, 0.83, 0.82, 0.8, 0.78, 0.76, 0.73, 0.69, 0.56, 0.44];
  for (let i = 1; i <= 12; i++) {
    const yv = 144.2 - (i - 0.5) * 2.35, w = W[i - 1] * (1 + 0.035 * br), drop = D[i - 1] * (1 - 0.14 * br), zb = bgSpineZ(yv) - 2.4, zf = (i <= 7 ? bgSternZ(YS[i - 1]) : 7.4) + 0.7 * br - 0.5, zc = (zf + zb) / 2, dd = (zf - zb) / 2, f0 = Math.asin(2 / w), f1 = FE[i - 1] * Math.PI, pts = [];
    for (let k = 0; k <= 7; k++) { const t = k / 7, f = f0 + (f1 - f0) * t; pts.push([w * Math.sin(f), yv - drop * Math.pow(t, 1.15), zc - dd * Math.cos(f), 0.34, 0.62, 'che']); }
    out.push({ pts, f: [0, 1, 0], q: 'thin', seg: 5 });
    if (i <= 10) { const e = pts[7], to = i <= 7 ? [1.9, YS[i - 1] + 0.5 * br, bgSternZ(YS[i - 1]) + 0.7 * br - 0.3] : [2.6 + (i - 7) * 2.3, YS[6] - (i - 7) * 2.7 + 0.4 * br, 7.6 - (i - 7) * 0.6 + 0.7 * br]; out.push({ pts: [[e[0], e[1], e[2], 0.34, 0.6, 'che'], [(e[0] + to[0]) / 2, Math.min(e[1], to[1]) - (i > 4 ? 0.9 : 0), (e[2] + to[2]) / 2 + 0.4, 0.36, 0.6, 'che'], [to[0], to[1], to[2], 0.36, 0.55, 'che']], f: [0, 1, 0], q: 'thin', seg: 5, col: BG_COL.cart }); }
  }
  return out;
}
function bgSpine(from, n, y0, y1, r0, r1) {
  const out = [], h = (y0 - y1) / n;
  for (let i = 0; i < n; i++) {
    const y = y0 - (i + 0.5) * h, z = bgSpineZ(y), r = r0 + (r1 - r0) * i / Math.max(1, n - 1), k = from + i, bone = k <= 17 ? 'che' : k <= 19 ? 'chh' : k <= 22 ? 'lum' : 'lmh';
    out.push(bgE([0, y, z], [r, h * 0.46, r * 0.8], bone, { seg: 8 })); out.push({ pts: [[0, y, z - r * 0.7, 0.5, 0.5, bone], [0, y - h * 0.25, z - r * 0.8 - 1.9, 0.42, 0.42, bone]], q: 'thin', sub: 1, seg: 5 });
    if (k > 7) out.push({ pts: [[-r - 1.6, y, z - r * 0.9, 0.4, 0.4, bone], [0, y, z - r * 0.7, 0.5, 0.5, bone], [r + 1.6, y, z - r * 0.9, 0.4, 0.4, bone]], q: 'thin', sub: 1, seg: 4, f: [0, 1, 0] });
  }
  return out;
}
function bgGutCoil() {
  const pts = [[3, 106.4, 1.4, 1.1, 1.1, 'lum']], rows = [103.2, 100.8, 98.4, 96, 93.8, 91.6]; let dir = 1;
  rows.forEach((y, i) => { const w = 7.4 - i * 0.45; for (let k = 0; k <= 4; k++) { const x = dir * (-w + 2 * w * k / 4), z = 4.4 + 1.5 * Math.sin(i * 2.1 + k * 1.7) - Math.abs(x) * 0.12; pts.push([x, y + (k % 2 ? 0.7 : -0.5), z, 1.2, 1.2, i < 3 ? 'lmh' : 'pel']); } dir = -dir; });
  pts.push([-7.8, 92.6, 3, 1.1, 1.1, 'pel']); return pts;
}
/* every part of the body. id; g the group whose name and facts it has; L its layer (0 skin, 1 muscles, 2 bones, 3 organs);
   pr its shapes, or a function of the moment (br breath in, at ve the heart's squeeze); line a muscle's line of action */
function bgParts() {
  if (bgParts.c) return bgParts.c;
  const K = BG_COL, out = [], add = (o) => { const fn = typeof o.pr === 'function'; o.prims = fn ? o.pr : () => o.pr; o.g = o.g || o.id; out.push(o); },
    pair = (o) => { const fn = typeof o.pr === 'function'; add(Object.assign({}, o, { id: o.id + 'L', g: o.g || o.id, side: 'L' })); add(Object.assign({}, o, { id: o.id + 'R', g: o.g || o.id, side: 'R', pr: fn ? (P) => o.pr(P).map(bgFlip) : o.pr.map(bgFlip), line: o.line ? o.line.map((p) => [-p[0], p[1], p[2], bgBone(p[3], true)]) : undefined })); },
    B = (pts, o) => Object.assign({ pts, q: 'bone' }, o), M = (pts, o) => Object.assign({ pts, q: 'mus', m: 1, st: 'fib' }, o), PT = (rows, o) => Object.assign({ rows, st: 'fib', te: 0 }, o), O = (pts, o) => Object.assign({ pts, q: 'org' }, o), V = (pts, o) => Object.assign({ pts: pts.map((p) => [p[0], p[1], p[2], p[3], p[3], p[4]]), q: 'thin' }, o);
  add({ id: 'skin', L: 0, weld: 1, col: K.skin, pr: bgSkin() });
  /* ---- bones ---- */
  add({ id: 'skull', L: 2, col: K.bone, pr: [bgE([0, 161.4, -0.8], [6.8, 6.5, 8.5], 'hed', { q: 'big' }), bgE([0, 155.2, 3.2], [5.5, 5.4, 4.9], 'hed', { q: 'org' }), bgE([0, 159.6, 6.6], [5.2, 1, 1.5], 'hed'), bgE([5, 155.9, 4.6], [1.5, 1.2, 2.4], 'hed'), bgE([-5, 155.9, 4.6], [1.5, 1.2, 2.4], 'hed'),
    bgE([2.7, 157.7, 7.3], [1.55, 1.35, 0.8], 'hed', { col: K.dark }), bgE([-2.7, 157.7, 7.3], [1.55, 1.35, 0.8], 'hed', { col: K.dark }), bgE([0, 155, 7.9], [0.85, 1.35, 0.5], 'hed', { col: K.dark }), bgE([0, 152.2, 5.4], [3.3, 0.8, 3.1], 'hed', { col: K.tooth })] });
  add({ id: 'mandible', L: 2, col: K.bone, pr: [B([[5.3, 155.6, -1.2, 1.7, 0.7, 'hed'], [5.1, 151.6, 0.2, 1.7, 0.8, 'hed'], [4, 149.8, 4.4, 1.5, 0.9, 'hed'], [0, 149.4, 7, 1.6, 1.1, 'hed'], [-4, 149.8, 4.4, 1.5, 0.9, 'hed'], [-5.1, 151.6, 0.2, 1.7, 0.8, 'hed'], [-5.3, 155.6, -1.2, 1.7, 0.7, 'hed']], { f: [1, 0, 0] }), bgE([0, 150.9, 5.2], [3.1, 0.6, 2.9], 'hed', { col: K.tooth })] });
  add({ id: 'cerv', L: 2, col: K.bone, pr: bgSpine(1, 7, 153.4, 144.2, 1.45, 1.7) });
  add({ id: 'thor', L: 2, col: K.bone, pr: bgSpine(8, 12, 144.2, 116, 1.7, 2.3) });
  add({ id: 'lumb', L: 2, col: K.bone, pr: bgSpine(20, 5, 116, 100.6, 2.4, 2.7) });
  add({ id: 'sacrum', L: 2, col: K.bone, pr: [B([[0, 100.4, -4.6, 3.9, 1.9, 'pel'], [0, 96, -7, 3.6, 1.5, 'pel'], [0, 91.5, -8, 2.4, 1.1, 'pel'], [0, 88, -7.2, 1.1, 0.8, 'pel'], [0, 85.8, -5.6, 0.5, 0.4, 'pel']])] });
  pair({ id: 'ribs', L: 2, col: K.bone, pr: bgRibs, dyn: 'br' });
  add({ id: 'sternum', L: 2, col: K.bone, dyn: 'br', pr: (P) => { const b = (P && P.br) || 0; return [B([[0, 140.6, 5.2, 2.9, 0.8], [0, 138, 5.9, 2.6, 0.8], [0, 136, 6.4, 1.7, 0.75], [0, 130, 7.3, 2, 0.7], [0, 124, 8, 1.9, 0.65], [0, 122.4, 8.1, 1, 0.5], [0, 119.8, 8, 0.5, 0.35]].map((p) => [p[0], p[1] + 0.5 * b, p[2] + 0.7 * b, p[3], p[4], 'che']))]; } });
  pair({ id: 'clavicle', L: 2, col: K.bone, pr: [B([[1.9, 140.2, 5.3, 0.9, 0.9, 'che'], [7.5, 141.6, 5.6, 0.75, 0.75, 'che'], [13, 142, 2, 0.75, 0.75, 'che'], [16.4, 142.3, -1.2, 0.9, 0.8, 'che']])] });
  pair({ id: 'scapula', L: 2, col: K.bone, pr: [bgE([10.2, 134.5, -7.2], [4.4, 6.2, 0.6], 'che', { f: [-0.53, 0, 0.85], q: 'org' }), B([[6.8, 138.6, -8.2, 0.6, 0.9, 'che'], [12.5, 140.4, -6, 0.7, 1, 'che'], [16.4, 142.2, -2.2, 1.1, 0.8, 'che']])] });
  pair({ id: 'humerus', L: 2, col: K.bone, pr: [bgE([17.9, 141.2, -1], [2.2, 2.2, 2.2], 'uaL'), B([[18.8, 139, -1, 1.3, 1.3, 'uaL'], [20.3, 125, -1, 1.1, 1.1, 'uaL'], [21.2, 114, -1, 1.2, 1.1, 'uaL'], [21.4, 111.6, -1, 2.6, 1.2, 'uaL']]), bgE([21.4, 110.9, -0.9], [3, 1.2, 1.3], 'uaL')] });
  pair({ id: 'ulna', L: 2, col: K.bone, pr: [B([[20.3, 112.3, -2.6, 0.9, 1, 'faL'], [20.4, 109.5, -1.7, 1, 1.1, 'faL'], [21.3, 98, -1, 0.65, 0.65, 'faL'], [22.3, 87, -0.4, 0.55, 0.55, 'faL']])] });
  pair({ id: 'radius', L: 2, col: K.bone, pr: [B([[22.6, 109.8, -0.8, 0.75, 0.75, 'faL'], [23.6, 98, -0.4, 0.65, 0.65, 'faL'], [24.4, 87.4, 0, 1, 0.8, 'faL']])] });
  const hand = [bgE([23.5, 84.6, 0], [2.3, 1.4, 0.9], 'haL')], tip = [70.4, 68.2, 67.5, 68.6];
  for (let i = 0; i < 4; i++) hand.push(B([[22 + i * 1.05, 83, 0, 0.5, 0.5, 'haL'], [21.5 + i * 1.3, 76.5, 0.1, 0.5, 0.5, 'haL'], [21.4 + i * 1.35, tip[i], 0.3, 0.4, 0.4, 'haL']], { q: 'thin', sub: 1 }));
  hand.push(B([[25.2, 83.6, 0.5, 0.55, 0.55, 'haL'], [27.4, 79.6, 1.1, 0.55, 0.55, 'haL'], [28.7, 75.2, 1.8, 0.45, 0.45, 'haL']], { q: 'thin', sub: 1 }));
  pair({ id: 'hand', L: 2, col: K.bone, pr: hand });
  pair({ id: 'hipbone', L: 2, col: K.bone, pr: [B([[4.2, 98.5, -8, 1, 1, 'pel'], [9.5, 103, -5.5, 1, 1, 'pel'], [12.8, 102, -0.5, 1, 1, 'pel'], [12.3, 97.5, 5, 0.9, 0.9, 'pel']]), bgE([8.6, 98, -1.5], [6.6, 5, 0.8], 'pel', { f: [-0.85, 0, 0.52], q: 'org' }), B([[10, 94, -1, 2, 1.6, 'pel'], [9.6, 91.6, -0.8, 2.3, 1.9, 'pel']], { sub: 1 }), B([[9.5, 91, 1.5, 1.2, 1.2, 'pel'], [5, 89.8, 5.2, 1, 1, 'pel'], [1.1, 88.4, 6.3, 1.1, 1.2, 'pel']]), B([[8.5, 89, -1.5, 1.4, 1.4, 'pel'], [6, 82.6, -3.4, 1.6, 1.6, 'pel'], [3.6, 82.8, 1.6, 0.8, 0.9, 'pel'], [1.2, 84.8, 5.4, 0.8, 1, 'pel']]), bgE([0.7, 86.6, 6], [0.9, 2.3, 1], 'pel')] });
  pair({ id: 'femur', L: 2, col: K.bone, pr: [bgE([9, 90, 0], [2.3, 2.3, 2.3], 'thL'), B([[9.6, 90, 0, 1.5, 1.5, 'thL'], [13, 88.6, -0.3, 1.6, 1.6, 'thL']], { sub: 1 }), bgE([14, 87.6, -0.5], [1.5, 2.4, 1.8], 'thL'), B([[13.4, 86, -0.4, 1.5, 1.5, 'thL'], [11.5, 70, 0.6, 1.35, 1.35, 'thL'], [8.6, 54, 0.3, 1.5, 1.5, 'thL'], [7.6, 50.5, 0, 2.4, 2, 'thL']]), bgE([7.5, 49.4, -0.3], [4.1, 2.2, 3.1], 'thL')] });
  pair({ id: 'patella', L: 2, col: K.bone, pr: [bgE([7.5, 48.9, 4.2], [2, 2.2, 0.9], 'khL')] });
  pair({ id: 'tibia', L: 2, col: K.bone, pr: [bgE([7.4, 46.4, 0], [3.9, 1.5, 2.9], 'shL'), B([[7.3, 45, 0.4, 1.9, 1.9, 'shL'], [7, 36, 0.6, 1.4, 1.5, 'shL'], [6.6, 20, 0.1, 1.2, 1.3, 'shL'], [6.3, 10, -0.6, 1.4, 1.5, 'shL'], [6.2, 7.6, -0.8, 1.6, 1.7, 'shL']]), bgE([4.9, 7.6, -0.8], [0.9, 1.2, 1.1], 'shL')] });
  pair({ id: 'fibula', L: 2, col: K.bone, pr: [B([[10.2, 45, -1.6, 0.7, 0.7, 'shL'], [9.8, 30, -1.7, 0.5, 0.5, 'shL'], [8.8, 12, -1.8, 0.55, 0.55, 'shL'], [8.3, 6.6, -1.7, 0.9, 1, 'shL']])] });
  const ft = [bgE([6.5, 3.4, -3.8], [1.7, 2, 3.2], 'ftL'), bgE([6.5, 6, -0.4], [1.8, 1.5, 2.4], 'ftL'), bgE([6.8, 4.6, 4], [2.6, 1.5, 2.7], 'ftL')];
  for (let i = 0; i < 5; i++) ft.push(B([[5.2 + i * 0.95, 4.2, 6.5, i ? 0.7 : 0.9, i ? 0.7 : 0.9, 'ftL'], [4.6 + i * 1.3, 1.8, 12.5, i ? 0.6 : 0.8, i ? 0.6 : 0.8, 'ftL'], [4.7 + i * 1.3, 1.15, 17.4 - i * 0.75, 0.42, 0.42, 'ftL']], { q: 'thin', sub: 1, f: [0, 1, 0] }));
  pair({ id: 'foot', L: 2, col: K.bone, pr: ft });
  /* ---- muscles ---- */
  const mus = (o) => pair(Object.assign({ L: 1, col: K.mus }, o));
  mus({ id: 'scm', pr: [M([[5, 153.6, -2.2, 0.6, 0.5, 'hed'], [3.6, 148.5, 1.6, 0.9, 0.6, 'che'], [1.6, 141.6, 4.9, 0.6, 0.4, 'che']], { f: [0.6, 0, 0.8] })] });
  mus({ id: 'trap', pr: [PT([[150.6, -100, -103], [147, -100, -105.2], [145, -100, -108.2], [143, -100, -113.6], [140.6, -100, -114.6], [137, -100, -109], [131, -100, -105.6], [124, -100, -102.8], [117.5, -100, -100.7]], { d: 0.45, t: 0.4, ny: 14, nu: 6 })] });
  const dl = (pts, f) => M(pts, { f, te: 0.1 });
  mus({ id: 'delt', pr: [dl([[16.8, 143, -1, 2.1, 0.6, 'che'], [20.7, 141.2, -1, 2.7, 1.3, 'sdL'], [22.9, 137, -1, 2.9, 1.6, 'seL'], [22.8, 132, -1, 2.2, 1.4, 'uaL'], [21.5, 126.4, -1, 0.8, 0.6, 'uaL']], [1, 0, 0]), dl([[12.8, 142, 2.2, 1.9, 0.6, 'che'], [17.2, 140.2, 2.8, 2.5, 1.2, 'sdL'], [20.8, 136.4, 2, 2.5, 1.5, 'seL'], [22, 131.6, 0.6, 1.8, 1.2, 'uaL'], [21.5, 126.8, -0.7, 0.6, 0.5, 'uaL']], [0.5, 0.2, 0.84]), dl([[12.4, 140.8, -5.6, 1.9, 0.6, 'che'], [17, 139.6, -5, 2.6, 1.2, 'sdL'], [20.8, 136, -4, 2.5, 1.5, 'seL'], [22, 131.4, -2.6, 1.8, 1.2, 'uaL'], [21.5, 126.8, -1.3, 0.6, 0.5, 'uaL']], [0.5, 0.2, -0.84])] });
  mus({ id: 'pec', line: [[2.5, 131, 8.4, 'che'], [19.6, 132.4, 1.6, 'uaL']], pr: [PT([[141.2, 102.4, 112], [138, 101.6, 114.8], [134, 101.6, 115], [130, 101.8, 113], [126.6, 102.6, 108.4], [124.6, 104, 106]], { d: 0.6, t: 0.5, ny: 9, nu: 7, to: { y: [125.4, 129.5], p: [[20.6, 129.6, 0.8, 'uaL'], [20.4, 134.6, 1.2, 'uaL']] } }), M([[12, 133.4, 4, 1.6, 0.7, 'che'], [16.4, 133, 1.9, 2.2, 1, 'sdL'], [19.8, 131.8, 0.2, 1.7, 0.7, 'uaL']], { m: 0, te: 0 })] });
  mus({ id: 'lat', line: [[2, 110, -8, 'lum'], [15, 134, -5.6, 'che'], [19.2, 134, 0.2, 'uaL']], pr: [PT([[101.5, -100, -105], [106, -100, -110.5], [112, -100, -0.18], [120, -100, -0.12], [128, -103, -0.22], [133, -107, -0.28], [136.4, -111, -0.38]], { d: 0.85, t: 0.4, ny: 16, nu: 7, to: { y: [117, 131], p: [[20, 128, -1.6, 'uaL'], [19.6, 134.6, -1.4, 'uaL']] } }), M([[11.4, 130, -4.6, 1.4, 0.7, 'che'], [15.8, 132.4, -2.8, 2.2, 1, 'sdL'], [19.6, 131.4, -1, 1.7, 0.7, 'uaL']], { m: 0, te: 0, f: [0, 0, -1] })] });
  mus({ id: 'infra', pr: [PT([[139, -108.5, -114.6], [135, -106.4, -115.2], [131, -107, -113.6]], { d: 0.75, t: 0.4, ny: 4, nu: 4 }), M([[8.4, 134, -7.9, 0.9, 0.4, 'che'], [11.4, 135.4, -7.6, 2.9, 1, 'che'], [14.6, 137.4, -6.2, 2.9, 1.1, 'che'], [18.4, 139.2, -3.6, 1.8, 0.9, 'seL']], { m: 0, te: 0, f: [0, 0, -1] })] });
  mus({ id: 'serr', pr: [PT([[133, -0.2, 0.42], [127, -0.24, 0.55], [121, -0.14, 0.5]], { d: 0.95, t: 0.3, ny: 6, nu: 5, st: 'zig' })] });
  mus({ id: 'rectus', line: [[3, 121, 8.5, 'che'], [2.5, 88, 6.6, 'pel']], pr: [PT([[124.4, 100.6, 106.6], [120, 100.5, 107.5], [112, 100.4, 107.5], [100, 100.4, 106.5], [91, 100.4, 104.5], [87.6, 100.3, 102.5]], { d: 0.6, t: 0.5, ny: 16, nu: 4, st: 'band', bands: [116.4, 110, 103.6] })] });
  mus({ id: 'oblique', pr: [PT([[121, 107.8, -0.05], [112, 107.8, -0.25], [104, 107, -0.3], [98, 106.2, 0.2], [93.4, 104.8, 0.75]], { d: 0.75, t: 0.35, ny: 9, nu: 6 })] });
  mus({ id: 'erector', pr: [M([[3.4, 97, -8, 1.6, 0.9, 'pel'], [3.4, 104, -6.4, 2.3, 1.2, 'lmh'], [3.3, 112, -6.9, 2.3, 1.2, 'lum'], [3.2, 122, -8.7, 2, 1.1, 'che'], [3, 134, -9.3, 1.5, 0.9, 'che'], [2.4, 143, -5.6, 1, 0.7, 'che']], { f: [0, 0, -1], te: 0.05 })] });
  mus({ id: 'glmax', line: [[5, 97, -8, 'pel'], [12.6, 79, -2.4, 'thL']], pr: [PT([[100.6, -103, -108], [97, -101.5, -113.4], [90, -101, -115], [84.4, -101.5, -114.2], [81.6, -104, -111.6]], { d: 0.5, t: 0.5, ny: 8, nu: 7 })] });
  mus({ id: 'glmed', line: [[11, 101, -2, 'pel'], [14.4, 88.5, -0.5, 'thL']], pr: [PT([[102, -0.9, -0.1], [97, -0.75, 0.1], [92, -0.4, 0.15]], { d: 0.7, t: 0.4, ny: 5, nu: 5 })] });
  mus({ id: 'iliopsoas', pr: [M([[2.6, 111, -2.6, 1.2, 1.1, 'lum'], [5.6, 100, 0.6, 1.8, 1.5, 'pel'], [8.8, 91.5, 3.6, 1.7, 1.3, 'pel'], [10.6, 84.5, 0.6, 0.8, 0.7, 'thL']])] });
  mus({ id: 'biceps', pr: [M([[16.6, 141.2, 1.4, 0.5, 0.5, 'che'], [19.4, 136, 1.4, 1, 0.9, 'sdL'], [20.6, 126, 1.3, 2.1, 1.7, 'uaL'], [21.2, 117, 1.3, 1.7, 1.4, 'uaL'], [21.9, 111, 0.9, 0.7, 0.6, 'ehL'], [22.4, 106.5, -0.2, 0.45, 0.4, 'faL']])] });
  mus({ id: 'brachialis', pr: [M([[20.9, 123, 0.2, 1.4, 0.8, 'uaL'], [21.2, 115, 0.6, 1.8, 1, 'uaL'], [21.2, 110.8, 0.6, 1.2, 0.8, 'ehL'], [20.9, 107.6, -0.6, 0.6, 0.5, 'faL']])] });
  mus({ id: 'triceps', pr: [M([[17.6, 138.5, -3.4, 0.8, 0.7, 'che'], [19.8, 131, -3.4, 1.9, 1.5, 'uaL'], [20.7, 121, -3.3, 2.2, 1.6, 'uaL'], [21, 114.5, -2.9, 1.2, 0.8, 'uaL'], [20.4, 112.4, -3.3, 0.7, 0.5, 'faL']], { f: [0, 0, -1] })] });
  mus({ id: 'fflex', pr: [M([[19.5, 111.4, -0.4, 0.8, 0.7, 'uaL'], [20.8, 103, 0.8, 1.8, 1.3, 'faL'], [22, 93, 0.9, 1.2, 0.9, 'faL'], [23.2, 85.5, 0.8, 0.9, 0.4, 'faL']], { te: 0.3 })] });
  mus({ id: 'fext', pr: [M([[23.2, 113.5, -1.2, 0.8, 0.7, 'uaL'], [23.9, 104, -1.6, 1.7, 1.4, 'faL'], [24.2, 93, -1.2, 1.1, 0.9, 'faL'], [24.2, 86, -0.9, 0.9, 0.4, 'faL']], { f: [0, 0, -1], te: 0.3 })] });
  mus({ id: 'quad', pr: [M([[10.4, 94.5, 3.6, 0.7, 0.6, 'pel'], [10.2, 84, 5.4, 1.8, 1.4, 'thL'], [9.4, 70, 5.8, 2.3, 1.7, 'thL'], [8.2, 57, 5.2, 1.6, 1.1, 'thL'], [7.6, 51.6, 4.6, 1.2, 0.5, 'khL']]), M([[13.6, 85, 0.8, 1.2, 1, 'thL'], [13.6, 72, 2.6, 2.6, 2.2, 'thL'], [11.6, 58, 3.3, 2, 1.7, 'thL'], [9.2, 51.6, 4.2, 1.1, 0.5, 'khL']], { f: [0.7, 0, 0.7] }), M([[7.6, 74, 3.6, 1.3, 1.1, 'thL'], [5.6, 62, 3.6, 2.1, 1.8, 'thL'], [5.2, 55, 3.2, 2, 1.6, 'thL'], [6.4, 51.4, 4.2, 1, 0.5, 'khL']], { f: [-0.5, 0, 0.85] })] });
  pair({ id: 'patlig', L: 1, col: K.tend, pr: [{ pts: [[7.5, 47.4, 4.6, 1.1, 0.35, 'khL'], [7.4, 43.6, 3.4, 0.9, 0.35, 'shL']], q: 'thin', sub: 2 }] });
  mus({ id: 'adduct', pr: [M([[2.6, 86.6, 2.6, 1.2, 1.2, 'pel'], [4.4, 76, 0.8, 2.6, 3, 'thL'], [5.6, 64, 0, 2, 2.2, 'thL'], [6.6, 54, -0.6, 0.6, 0.6, 'thL']], { f: [-1, 0, 0] })] });
  mus({ id: 'hams', pr: [M([[6.6, 82.5, -3.6, 0.8, 0.7, 'pel'], [9.8, 70, -5.4, 1.9, 1.7, 'thL'], [9.9, 58, -4.5, 1.6, 1.3, 'thL'], [10.4, 46, -2, 0.5, 0.45, 'shL']], { f: [0, 0, -1] }), M([[5.6, 82.5, -3.4, 0.8, 0.7, 'pel'], [6.4, 70, -5.2, 2.1, 1.8, 'thL'], [6, 58, -4.2, 1.7, 1.3, 'thL'], [4.8, 45.4, -1.4, 0.5, 0.45, 'shL']], { f: [0, 0, -1] })] });
  mus({ id: 'gastro', line: [[5.8, 51, -2.4, 'thL'], [6.6, 26, -3.2, 'shL'], [6.5, 5.4, -5, 'ftL']], pr: [M([[5.8, 51, -2.4, 0.9, 0.8, 'thL'], [5.4, 41, -3.7, 2, 1.7, 'shL'], [5.9, 32, -3.7, 1.6, 1.3, 'shL'], [6.6, 26, -3.2, 0.7, 0.5, 'shL']], { f: [0, 0, -1] }), M([[9.2, 51, -2.4, 0.9, 0.8, 'thL'], [9.2, 42, -3.6, 1.8, 1.6, 'shL'], [8.6, 33.5, -3.6, 1.4, 1.2, 'shL'], [7.2, 27, -3.2, 0.7, 0.5, 'shL']], { f: [0, 0, -1] })] });
  mus({ id: 'soleus', line: [[7.8, 44, -2, 'shL'], [6.7, 17, -2.8, 'shL'], [6.5, 5.4, -5, 'ftL']], pr: [M([[7.8, 44, -2, 1.6, 0.9, 'shL'], [7.4, 34, -2.6, 3, 1.3, 'shL'], [6.9, 24, -2.6, 2.2, 1, 'shL'], [6.7, 17, -2.8, 0.9, 0.5, 'shL']], { f: [0, 0, -1] })] });
  pair({ id: 'achilles', L: 1, col: K.tend, pr: [{ pts: [[6.9, 27, -3.3, 1, 0.5, 'shL'], [6.6, 15, -3.2, 0.7, 0.45, 'shL'], [6.5, 5.4, -5, 0.8, 0.5, 'ftL']], q: 'thin', f: [0, 0, -1] }] });
  mus({ id: 'tibant', line: [[8.4, 42, 2, 'shL'], [6.9, 14, 2.2, 'shL'], [5.6, 5.6, 3.6, 'ftL']], pr: [M([[8.8, 43.5, 1.6, 0.7, 0.6, 'shL'], [8.8, 34, 2.4, 1.4, 1.2, 'shL'], [7.8, 20, 2, 0.8, 0.7, 'shL'], [6.6, 10, 1.7, 0.5, 0.4, 'shL'], [5.6, 5.8, 2.8, 0.5, 0.35, 'ftL']], { f: [0.5, 0, 0.85], te: 0.3 })] });
  mus({ id: 'fibul', pr: [M([[10.4, 43, -0.8, 0.6, 0.6, 'shL'], [10.4, 31, -0.8, 1.1, 1, 'shL'], [9, 16, -1.6, 0.6, 0.5, 'shL'], [8.3, 8, -2.4, 0.4, 0.35, 'shL']], { f: [1, 0, 0], te: 0.3 })] });
  /* ---- organs ---- */
  const org = (o) => add(Object.assign({ L: 3 }, o));
  org({ id: 'cerebrum', col: K.brain, pr: bgBoth({ pts: [[-7, 0.3, 0.3, 0.5], [-6.3, 0.64, 0.6, 0.7], [-4.6, 0.9, 0.8, 0.7], [-2, 1, 0.97, 0.3], [0.8, 1, 0.98, 0.1], [3.1, 0.9, 0.86, -0.3], [4.8, 0.66, 0.64, -0.8], [5.5, 0.3, 0.3, -1.1]].map((q) => [-0.55 + 2.95 * q[1], 161.7 + q[3], q[0], 2.95 * q[1], 4 * q[2], 'hed']), q: 'big', sub: 2, st: 'fold', e: 2.5, f: [0, 1, 0] }) });
  org({ id: 'cerebellum', col: [214, 160, 150], pr: [bgE([0, 157.6, -4.5], [4.2, 1.6, 2.3], 'hed', { q: 'org', st: 'ring', stn: 9 })] });
  org({ id: 'brainstem', col: [236, 206, 170], pr: [O([[0, 159, -1.6, 1.4, 1.4, 'hed'], [0, 156, -2, 1.2, 1.2, 'hed'], [0, 153.4, -1.9, 0.9, 0.9, 'hed']], { q: 'thin' })] });
  org({ id: 'cord', col: K.nerve, pr: [V([153.4, 149, 145, 138, 130, 122, 116.5, 113.5].map((y, i) => [0, y, bgSpineZ(y) - 1.9, i > 5 ? 0.45 : 0.6, i > 5 ? 'chh' : 'che']))] });
  org({ id: 'nerves', col: K.nerve, pr: bgBoth(V([[1.4, 146, -2.6, 0.32, 'che'], [9, 142, -0.6, 0.32, 'che'], [15.6, 138.6, 0, 0.3, 'sdL'], [19.8, 128, -0.2, 0.28, 'uaL'], [21, 112, 0.4, 0.26, 'ehL'], [22.6, 98, 0.2, 0.24, 'faL'], [23.6, 87, 0.4, 0.2, 'faL']])).concat(bgBoth(V([[2.4, 96, -6, 0.5, 'pel'], [8, 86, -5, 0.5, 'pel'], [8.6, 70, -3.4, 0.45, 'thL'], [8, 53, -3.2, 0.4, 'thL'], [7.2, 46, -3, 0.36, 'khL'], [7, 30, -2.2, 0.3, 'shL'], [6, 9, -2.6, 0.24, 'shL']])), bgBoth(V([[2.4, 107, -3.4, 0.36, 'lum'], [7.4, 93, 4, 0.36, 'pel'], [8.6, 80, 4.4, 0.32, 'thL'], [8.4, 62, 4.6, 0.26, 'thL']]))) });
  const lung = (g, P) => { const b = (P && P.br) || 0, k = 1 + 0.07 * b, pts = (g > 0 ? [[5, 141.6, -1.6, 1.2, 1.6], [6.2, 139, -1.6, 3, 3.6], [7.4, 134, -1.6, 3.7, 5.2], [8.2, 128, -2, 3.3, 5.2], [8.6, 123.4, -2.2, 2.9, 4.8], [8.4, 121, -2.2, 2.3, 3.8]] : [[-5, 141.6, -1.6, 1.2, 1.6], [-6.2, 139, -1.6, 3, 3.6], [-7.4, 134, -1.2, 3.9, 5.4], [-7.9, 128, -0.9, 3.9, 6], [-8, 123, -0.8, 3.8, 6], [-7.8, 120.6, -0.8, 3, 4.8]]).map((p, i) => [p[0] * (1 + 0.02 * b), p[1] - (i > 3 ? 1.5 * b : i > 2 ? 0.8 * b : 0), p[2], p[3] * k, p[4] * k, 'che']); return O(pts, { q: 'big', st: 'lobe', lobes: g > 0 ? [[129.6, -7.6]] : [[129.6, -7.6], [130.6, 0, 0.25]] }); };
  org({ id: 'lungR', g: 'lung', side: 'R', col: K.lung, dyn: 'br', pr: (P) => [lung(-1, P)] }); org({ id: 'lungL', g: 'lung', side: 'L', col: K.lung, dyn: 'br', pr: (P) => [lung(1, P)] });
  org({ id: 'trachea', col: K.air, pr: [bgE([0, 150.6, 1.8], [1.5, 1.6, 1.5], 'che', { col: K.cart }), O([[0, 151.6, 1.4, 1.05, 1.05, 'che'], [0, 145, 0.8, 0.95, 0.95, 'che'], [0, 137, -0.6, 0.95, 0.95, 'che']], { st: 'ring', stn: 14, q: 'thin', seg: 8 }), O([[0, 137.2, -0.6, 0.7, 0.7, 'che'], [-4.2, 134, -1, 0.65, 0.65, 'che']], { q: 'thin' }), O([[0, 137.2, -0.6, 0.7, 0.7, 'che'], [4.6, 133.4, -1.2, 0.6, 0.6, 'che']], { q: 'thin' })] });
  org({ id: 'eso', col: K.eso, pr: [O([[0, 152, -1, 0.8, 0.7, 'che'], [0.2, 140, -2.2, 0.8, 0.7, 'che'], [0.6, 128, -2.8, 0.8, 0.7, 'che'], [1.6, 121, -1.4, 0.8, 0.7, 'che'], [3, 118.8, -0.2, 0.9, 0.8, 'chh']], { q: 'thin', seg: 7 })] });
  org({ id: 'heart', col: K.heart, dyn: 'hb', pr: (P) => { const v = 1 - 0.15 * ((P && P.ve) || 0), a = 1 - 0.18 * ((P && P.at) || 0), s = (p, k) => [p[0], p[1], p[2], p[3] * k, p[4] * k, 'che']; return [O([[1.6, 131, 0.4, 2.6, 2.4], [3.6, 128, 1.4, 3.2, 2.9], [6, 124.6, 2.8, 2.2, 2], [7.6, 122.8, 3.8, 0.7, 0.7]].map((p) => s(p, v))), O([[-1.2, 131, 3.2, 2.4, 2], [0.8, 127.6, 4, 3, 2.2], [3.8, 124.6, 4.6, 2, 1.6], [6.4, 123, 4.7, 0.6, 0.6]].map((p) => s(p, v)), { col: [182, 56, 58] }), bgE([-3.2, 130.6, 2.2], [2 * a, 2.8 * a, 2.2 * a], 'che', { q: 'org', col: [150, 52, 70] }), bgE([1.8, 133.2, -1.4], [2.6 * a, 1.9 * a, 1.7 * a], 'che', { q: 'org', col: [186, 70, 66] })]; } });
  org({ id: 'aorta', col: K.art, pr: [O([[0.8, 132.2, 0.8, 1.4, 1.4, 'che'], [-0.6, 136, 1.2, 1.4, 1.4, 'che'], [0.8, 139, 0, 1.3, 1.3, 'che'], [2, 138, -2.4, 1.25, 1.25, 'che'], [2, 133, -3.6, 1.2, 1.2, 'che'], [1.6, 120, -3, 1.1, 1.1, 'che'], [1, 110, -1.4, 1, 1, 'lum'], [0.4, 102.5, -0.6, 0.9, 0.9, 'lmh']], { q: 'gut', seg: 8 })] });
  const artL = [V([[0.4, 102.5, -0.6, 0.6, 'pel'], [5, 95, 1.5, 0.55, 'pel'], [8.6, 89, 3.8, 0.5, 'pel'], [8.4, 76, 3.6, 0.45, 'thL'], [6.6, 60, 1, 0.4, 'thL'], [7.2, 49, -2.6, 0.38, 'khL'], [7, 36, -1.2, 0.3, 'shL'], [6.6, 12, -1.6, 0.25, 'shL']]), V([[1.4, 139, 0.6, 0.45, 'che'], [2.6, 146, 0.8, 0.4, 'che'], [3, 152, 0.6, 0.35, 'hed'], [3.2, 156, 0, 0.3, 'hed']]), V([[1.6, 139.2, 0.2, 0.5, 'che'], [8, 141.4, 1.4, 0.45, 'che'], [15.4, 139.4, 0.6, 0.42, 'sdL'], [19.6, 128, 0.4, 0.38, 'uaL'], [21, 112, 1.4, 0.34, 'ehL'], [22.6, 98, 0.6, 0.28, 'faL'], [23.6, 87, 0.7, 0.22, 'faL']])];
  org({ id: 'arteries', col: K.art, pr: artL.concat(artL.map(bgFlip), [V([[1, 110.4, -1.4, 0.4, 'lum'], [4.6, 111, -3.6, 0.35, 'lum']]), V([[1, 109.6, -1.4, 0.4, 'lum'], [-4.6, 109.8, -3.6, 0.35, 'lum']])]) });
  org({ id: 'vcava', col: K.vein, pr: [O([[-3, 140.4, 1.2, 1.1, 1.1, 'che'], [-3.2, 133.2, 1.6, 1.1, 1.1, 'che']], { q: 'gut', seg: 8 }), O([[-2.9, 128.2, 0.8, 1.2, 1.2, 'che'], [-2.6, 118, -1.8, 1.2, 1.2, 'che'], [-2.2, 110, -1.6, 1.1, 1.1, 'lum'], [-1.2, 101.5, -1, 1, 1, 'lmh']], { q: 'gut', seg: 8 })] });
  const veinL = [V([[1.2, 101.5, -1.2, 0.7, 'pel'], [5.6, 95, 0.8, 0.6, 'pel'], [9.4, 89, 3.2, 0.55, 'pel'], [9.2, 76, 3, 0.5, 'thL'], [7.4, 60, 0.4, 0.45, 'thL'], [7.9, 49, -3.2, 0.4, 'khL'], [7.6, 36, -1.8, 0.32, 'shL'], [7.2, 12, -2.2, 0.26, 'shL']]), V([[15.4, 140, 1.8, 0.48, 'sdL'], [19, 128, -0.6, 0.42, 'uaL'], [20.4, 112, 0.4, 0.36, 'ehL'], [21.4, 98, 1.2, 0.3, 'faL'], [22.6, 87, 1, 0.24, 'faL']])];
  org({ id: 'veins', col: K.vein, pr: veinL.concat(veinL.map(bgFlip), [V([[-1.2, 101.5, -1, 0.7, 'pel'], [1.2, 101.5, -1.2, 0.7, 'pel']]), V([[3.6, 152, 1, 0.5, 'hed'], [3.4, 146, 1.4, 0.5, 'che'], [3, 142, 1.6, 0.55, 'che'], [-2.6, 140.4, 1.6, 0.6, 'che']]), V([[-3.6, 152, 1, 0.5, 'hed'], [-3.4, 146, 1.4, 0.5, 'che'], [-3, 141, 1.4, 0.55, 'che']]), V([[15.4, 140, 1.8, 0.48, 'sdL'], [8, 142.6, 2.4, 0.5, 'che'], [3, 142, 1.6, 0.55, 'che']]), V([[-15.4, 140, 1.8, 0.48, 'sdR'], [-8, 142.6, 2.4, 0.5, 'che'], [-3, 141, 1.4, 0.55, 'che']]), V([[-2.2, 110.2, -1.6, 0.4, 'lum'], [-4.6, 110.2, -3.4, 0.36, 'lum']]), V([[-2.2, 111, -1.6, 0.4, 'lum'], [4.6, 111.6, -3.4, 0.36, 'lum']])]) });
  org({ id: 'pulm', col: [70, 100, 190], pr: [O([[0.4, 132, 2.4, 1.3, 1.3, 'che'], [1.2, 135, 1.8, 1.3, 1.3, 'che'], [1.2, 136.4, 0.2, 1.1, 1.1, 'che']], { q: 'gut', seg: 8 }), V([[1.2, 136.2, 0.2, 0.9, 'che'], [5.4, 134.4, -1, 0.8, 'che']]), V([[1.2, 136.2, 0.2, 0.9, 'che'], [-5.4, 134.4, -1, 0.8, 'che']])] });
  org({ id: 'pveins', col: [214, 70, 70], pr: [V([[5, 132.2, -1.6, 0.6, 'che'], [2.6, 133, -1.4, 0.6, 'che']]), V([[-5, 132.2, -1.4, 0.6, 'che'], [0.6, 133.2, -1.6, 0.6, 'che']])] });
  org({ id: 'diaphragm', col: K.dia, soft: 0.6, dyn: 'br', pr: (P) => { const b = (P && P.br) || 0; return [O([[0, 117.6, 0.1, 11.3, 8.8], [0, 119.6, 0.2, 10.8, 8.4], [0, 121.3, 0.4, 8.6, 6.6], [0, 122.3, 0.5, 4.6, 3.6], [0, 122.6, 0.5, 0.3, 0.25]].map((p) => [p[0], 110.5 + (p[1] - 110.5) * (1 - 0.13 * b), p[2], p[3] * (1 + 0.02 * b), p[4] * (1 + 0.02 * b), 'che']), { q: 'big', open: 1 })]; } });
  org({ id: 'liver', col: K.liver, pr: [O([[-11.2, 115.6, -0.6, 1.4, 2.2, 'chh'], [-9, 115.2, 0.8, 5.6, 4.4, 'chh'], [-5.4, 116, 1.6, 5.8, 4.8, 'chh'], [-1.6, 117.4, 2.2, 4.3, 4.4, 'chh'], [2, 118.6, 3.2, 2.5, 2.5, 'chh'], [5, 119.4, 3.6, 0.8, 0.8, 'chh']], { q: 'big' })] });
  org({ id: 'gall', col: K.gall, pr: [bgE([-4.6, 110.4, 4.4], [1.1, 2, 1.1], 'chh')] });
  org({ id: 'stomach', col: K.stom, pr: [O([[2.8, 119.2, -0.2, 1, 1, 'chh'], [6.4, 118.6, 0.6, 2.8, 2.7, 'chh'], [7.4, 115, 2, 3.4, 3, 'chh'], [5.4, 110.8, 3.6, 2.8, 2.5, 'lum'], [1.4, 109.4, 4, 1.8, 1.7, 'lum'], [-2.2, 110.2, 3.4, 1.1, 1.1, 'lum']], { q: 'big' })] });
  org({ id: 'duo', col: [222, 172, 132], pr: [O([[-2.2, 110.2, 3.4, 1.1, 1.1, 'lum'], [-5, 109.4, 2.4, 1.2, 1.2, 'lum'], [-5.6, 105.6, 1.4, 1.2, 1.2, 'lum'], [-3.6, 102.8, 0.8, 1.2, 1.2, 'lum'], [0.6, 103.6, 1, 1.2, 1.2, 'lum'], [3, 106.4, 1.4, 1.1, 1.1, 'lum']], { q: 'gut' })] });
  org({ id: 'pancreas', col: K.panc, pr: [O([[-4, 106.6, 1.2, 1.5, 1.1, 'lum'], [0, 107.6, 0.4, 1.3, 1, 'lum'], [4.6, 109.6, -0.4, 1.1, 0.9, 'lum'], [8.2, 111.2, -1.4, 0.7, 0.6, 'lum']], { q: 'gut' })] });
  org({ id: 'spleen', col: K.spleen, pr: [bgE([9.4, 114.6, -3.6], [2, 4.4, 2.8], 'chh', { q: 'org' })] });
  org({ id: 'kidneyL', g: 'kidney', side: 'L', col: K.kid, pr: [bgE([6.2, 111.6, -4.6], [2.6, 5.2, 1.7], 'lum', { q: 'org' })] }); org({ id: 'kidneyR', g: 'kidney', side: 'R', col: K.kid, pr: [bgE([-6.2, 109.6, -4.8], [2.6, 5.2, 1.6], 'lum', { q: 'org' })] });
  org({ id: 'ureters', g: 'ureter', col: [236, 214, 150], pr: [V([[5, 110.6, -4, 0.3, 'lum'], [4.2, 100, -2.4, 0.3, 'pel'], [3.4, 91, -1.6, 0.3, 'pel'], [1.8, 88.2, 1.4, 0.3, 'pel']]), V([[-5, 109.2, -4, 0.3, 'lum'], [-4.2, 100, -2.4, 0.3, 'pel'], [-3.4, 91, -1.6, 0.3, 'pel'], [-1.8, 88.2, 1.4, 0.3, 'pel']])] });
  org({ id: 'bladder', col: K.blad, pr: [bgE([0, 87.6, 2.4], [3.2, 2.6, 2.7], 'pel', { q: 'org' }), V([[0, 85.4, 2.6, 0.4, 'pel'], [0, 82.6, 3, 0.35, 'pel']])] });
  org({ id: 'sint', col: K.sint, pr: [O(bgGutCoil(), { q: 'gut' })] });
  org({ id: 'colon', col: K.colon, pr: [O([[-9.2, 89.6, 3.6, 1.3, 1.3, 'pel'], [-9.6, 92.5, 3.8, 2.4, 2.4, 'pel'], [-10.2, 100, 3.6, 2.2, 2.2, 'lmh'], [-10, 107.4, 2, 2.1, 2.1, 'lum'], [-7.4, 108.6, 4, 2, 2, 'lum'], [-2.6, 106, 5.8, 2, 2, 'lum'], [2.6, 105.6, 6, 2, 2, 'lum'], [7.6, 108.4, 4.4, 2, 2, 'lum'], [10.2, 111.2, 1.2, 1.9, 1.9, 'lum'], [10.6, 105, 2.2, 1.8, 1.8, 'lum'], [10.6, 97, 3.4, 1.7, 1.7, 'lmh'], [9, 91.6, 3.4, 1.6, 1.6, 'pel'], [5, 89.8, 1.6, 1.5, 1.5, 'pel'], [1.6, 91.4, -1.6, 1.5, 1.5, 'pel']], { q: 'gut', seg: 8, wob: 0.1, wobn: 24 }), V([[-9, 89.6, 3.6, 0.4, 'pel'], [-8, 87.4, 3.6, 0.3, 'pel']])] });
  org({ id: 'rectum', col: [186, 124, 112], pr: [O([[1.6, 91.4, -1.6, 1.5, 1.5, 'pel'], [0, 88.4, -3.6, 1.8, 1.7, 'pel'], [0, 84.6, -3.6, 1.5, 1.5, 'pel'], [0, 81.8, -2.6, 0.7, 0.7, 'pel']], { q: 'gut', seg: 8 })] });
  for (const p of out) { p.dyn = p.dyn || ''; }
  bgParts.c = out; return out;
}
const bgTris = (m) => m.i.length / 3;


/* ===== 6. the body at work ===== */
/* which muscle moves a joint each way and which one lets go meanwhile: [joint, the angle of the pose, from, to, the movers
   while the angle grows, the movers while it comes back, what else is held] */
const BG_JOINTS = {
  elbow: { k: 'el', a: 0, b: 130, up: ['biceps', 'brachialis'], down: ['triceps'], T: 4, both: 1 },
  knee: { k: 'kn', a: 0, b: 110, up: ['hams'], down: ['quad'], T: 4, side: 'L' },
  shoulder: { k: 'sa', a: 0, b: 90, up: ['delt'], down: ['lat', 'pec'], T: 4.4, both: 1 },
  hip: { k: 'hf', a: -15, b: 70, up: ['iliopsoas'], down: ['glmax'], T: 4.4, side: 'L', hold: { knL: 25 } },
  ankle: { k: 'an', a: -15, b: 35, up: ['gastro', 'soleus'], down: ['tibant'], T: 3.6, side: 'L', hold: { hfL: 25, knL: 35 } },
  trunk: { k: 'tr', a: -12, b: 40, up: ['rectus'], down: ['erector'], T: 5 }
};
/* walking, made simple: the angles of one leg over one stride (0 the heel lands, 60 the toes leave), in degrees */
const BG_GAIT = { hf: [[0, 30], [10, 25], [30, 5], [50, -10], [60, 0], [75, 25], [87, 32], [100, 30]], kn: [[0, 5], [12, 18], [30, 8], [40, 5], [50, 12], [60, 35], [73, 62], [87, 25], [100, 5]], an: [[0, 0], [8, 7], [20, 0], [45, -10], [55, -2], [62, 18], [75, 5], [87, 0], [100, 0]] };
/* when each muscle group of that leg works, in parts of the stride */
const BG_GAITM = { tibant: [[0, 12], [60, 100]], quad: [[0, 18], [90, 100]], glmax: [[0, 25]], hams: [[0, 10], [85, 100]], glmed: [[0, 50]], gastro: [[20, 58]], soleus: [[20, 58]], iliopsoas: [[50, 75]] };
function bgKey(K, u) {
  u = ((u % 100) + 100) % 100; const n = K.length - 1; let i = 0; while (i < n - 1 && K[i + 1][0] <= u) i++;
  const v = (j) => K[((j % n) + n) % n][1], t = (u - K[i][0]) / (K[i + 1][0] - K[i][0]), a = v(i - 1), b = K[i][1], c = K[i + 1][1], d = v(i + 2), s = t * t * (3 - 2 * t);
  return b + (c - b) * s + 0 * (a + d);
}
const bgWin = (W, u) => { let m = 0; u = ((u % 100) + 100) % 100; for (const w of W) { const k = Math.min((u - w[0]) / 4, (w[1] - u) / 4); if (w[0] === 0 && u > 96) m = Math.max(m, (u - 96) / 4); if (k > 0) m = Math.max(m, Math.min(1, k)); if (w[1] === 100 && u < 4 && W[0][0] === 0) m = 1; } return m; };
/* the lowest point of the soles in a pose: the body is lifted by that much so it stands on the floor */
function bgFloor(q) {
  const M = bgBones(Object.assign({}, q, { ry: 0 })); let lo = 1e9;
  for (const S of ['L', 'R']) { const g = S === 'L' ? 1 : -1; for (const p of [[6.5, 0.45, -6], [6.6, 0.2, -1], [7.2, 0.3, 11], [7.6, 0.3, 18.4]]) lo = Math.min(lo, bgAt(M['ft' + S], [p[0] * g, p[1], p[2]])[1]); }
  return 0.3 - lo;
}
/* a kind of work at a moment (seconds): the pose q, the moment's shape P, and act: how each muscle group is doing
   (1 pulls and shortens, -1 lets go and lengthens), by group name, with L or R for one side */
function bgWork(id, t) {
  const o = { q: Object.assign({}, BG_POSE0), P: {}, act: {}, ph: 0 }, J = BG_JOINTS[id], tau = 2 * Math.PI;
  if (J) {
    const w = 0.5 - 0.5 * Math.cos(tau * t / J.T), v = Math.sin(tau * t / J.T), ang = J.a + (J.b - J.a) * w, sides = J.both ? ['L', 'R'] : J.side ? [J.side] : [''], a = bgClamp(v * 1.6, -1, 1); o.ph = (t / J.T) % 1; o.ang = ang; o.dir = v >= 0 ? 1 : -1;
    for (const S of sides) { o.q[J.k + S] = ang; for (const m of J.up) o.act[m + S] = a; for (const m of J.down) o.act[m + S] = -a; }
    if (!sides[0]) for (const m of J.up.concat(J.down)) { o.act[m + 'L'] = o.act[m]; o.act[m + 'R'] = o.act[m]; }
    Object.assign(o.q, J.hold || {}); o.q.ry = bgFloor(o.q); return o;
  }
  if (id === 'walk') {
    const T = 2.4, u = (t / T) * 100; o.ph = (t / T) % 1;
    for (const S of ['L', 'R']) { const us = u + (S === 'R' ? 50 : 0); o.q['hf' + S] = bgKey(BG_GAIT.hf, us); o.q['kn' + S] = bgKey(BG_GAIT.kn, us); o.q['an' + S] = bgKey(BG_GAIT.an, us); for (const m in BG_GAITM) o.act[m + S] = bgWin(BG_GAITM[m], us); }
    o.q.sfL = (o.q.hfR - 10) * 0.5; o.q.sfR = (o.q.hfL - 10) * 0.5; o.q.elL = 12 + Math.max(0, o.q.sfL) * 0.5; o.q.elR = 12 + Math.max(0, o.q.sfR) * 0.5; o.q.ry = bgFloor(o.q); return o;
  }
  if (id === 'heart') { const T = 1.6, u = (t / T) % 1, bump = (a, b) => (u < a || u > b ? 0 : Math.sin(Math.PI * (u - a) / (b - a))); o.ph = u; o.P.at = bump(0, 0.18); o.P.ve = bump(0.16, 0.56); return o; }
  if (id === 'breath') { const T = 5, u = (t / T) % 1; o.ph = u; o.P.br = 0.5 - 0.5 * Math.cos(tau * u); o.act.diaphragm = u < 0.5 ? 1 : 0; return o; }
  if (id === 'reflex') { /* sitting; every 4 seconds a tap under the kneecap, and the left leg kicks */
    const T = 4, u = (t / T) % 1, k = u < 0.34 || u > 0.7 ? 0 : Math.sin(Math.PI * (u - 0.34) / 0.36); o.ph = u; o.q.hfL = 85; o.q.hfR = 85; o.q.knL = 85 - 30 * k; o.q.knR = 85; o.act.quadL = k; o.act.hamsL = -k; return o;
  }
  o.ph = (t / 12) % 1; return o;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { BG_J, BG_RANGE, BG_POSE0, BG_COL, BG_TORSO, bgPose, bgBones, bgCtx, bgParts, bgBuild, bgLen, bgRings, bgInside, bgView, bgRaster, bgStill, bgAt, bgOn, bgRingAt, bgSpineZ, bgTris, bgRot, bgMul, BG_JOINTS, BG_GAIT, BG_GAITM, bgWork, bgFloor, bgKey, bgWin, bgNormals, bgHull };

/* The human body in 3D (task 9.23): the names and the facts. One place for every word a part is called by and every sentence
   said about it: the box (body.js), the companion (BODY.words) and docs/body_facts.md all read from here.
   Only what a Thai secondary school or first year university book says, written short. Nothing here is medical advice.
   A teacher or a physician must check the list in docs/body_facts.md before sale.

   BF[group] = [Thai name, English name, Latin or anatomical name, what it does (Thai), the same in English, the work that shows it] */
const BF = {
  skin: ['ผิวหนัง', 'Skin', 'cutis', 'อวัยวะที่ใหญ่ที่สุดของร่างกาย ห่อหุ้มและป้องกันร่างกาย ช่วยคุมอุณหภูมิ และรับความรู้สึก', 'The largest organ of the body. It covers and protects the body, helps to keep its temperature and feels touch.', ''],
  /* bones */
  skull: ['กะโหลกศีรษะ', 'Skull', 'cranium', 'ป้องกันสมอง และเป็นโครงของใบหน้า มีกระดูก 22 ชิ้น เกือบทั้งหมดยึดกันแน่น มีเพียงขากรรไกรล่างที่เคลื่อนไหวได้', 'It protects the brain and shapes the face. It has 22 bones, nearly all held tightly together; only the lower jaw moves.', ''],
  mandible: ['ขากรรไกรล่าง', 'Lower jaw', 'mandibula', 'กระดูกของกะโหลกที่เคลื่อนไหวได้ ใช้เคี้ยวอาหารและพูด', 'The bone of the skull that moves, for chewing and speaking.', ''],
  cerv: ['กระดูกสันหลังส่วนคอ', 'Neck vertebrae', 'vertebrae cervicales', 'มี 7 ชิ้น รับน้ำหนักศีรษะ และทำให้หันกับก้มเงยได้', 'Seven bones. They carry the head and let it turn and nod.', ''],
  thor: ['กระดูกสันหลังส่วนอก', 'Chest vertebrae', 'vertebrae thoracicae', 'มี 12 ชิ้น แต่ละชิ้นต่อกับกระดูกซี่โครงหนึ่งคู่', 'Twelve bones. Each one joins a pair of ribs.', ''],
  lumb: ['กระดูกสันหลังส่วนเอว', 'Loin vertebrae', 'vertebrae lumbales', 'มี 5 ชิ้น ใหญ่ที่สุดในกระดูกสันหลัง เพราะรับน้ำหนักมากที่สุด', 'Five bones, the largest of the spine, because they carry the most weight.', ''],
  sacrum: ['กระดูกกระเบนเหน็บและก้นกบ', 'Sacrum and tailbone', 'os sacrum, os coccygis', 'กระดูกกระเบนเหน็บ 5 ชิ้นเชื่อมเป็นชิ้นเดียว ต่อกระดูกสันหลังเข้ากับเชิงกราน', 'Five sacral bones grown into one. It joins the spine to the pelvis.', ''],
  ribs: ['กระดูกซี่โครง', 'Ribs', 'costae', 'มี 12 คู่ ป้องกันหัวใจและปอด เจ็ดคู่บนต่อกับกระดูกอกโดยตรง สองคู่ล่างสุดปลายลอย', 'Twelve pairs that protect the heart and the lungs. The upper seven join the breastbone directly; the lowest two end free.', 'breath'],
  sternum: ['กระดูกอก', 'Breastbone', 'sternum', 'กระดูกแบนกลางอก กระดูกซี่โครงมาต่อด้วยกระดูกอ่อน ช่วยป้องกันหัวใจ', 'The flat bone in the middle of the chest. The ribs join it by cartilage. It helps to protect the heart.', 'breath'],
  clavicle: ['กระดูกไหปลาร้า', 'Collarbone', 'clavicula', 'ต่อกระดูกอกกับกระดูกสะบัก ค้ำไหล่ให้อยู่ห่างจากลำตัว', 'It joins the breastbone to the shoulder blade and holds the shoulder out from the trunk.', ''],
  scapula: ['กระดูกสะบัก', 'Shoulder blade', 'scapula', 'กระดูกแบนรูปสามเหลี่ยมด้านหลังอก เป็นเบ้าของข้อไหล่ และเป็นที่เกาะของกล้ามเนื้อหลายมัด', 'A flat three-cornered bone behind the chest. It holds the socket of the shoulder and many muscles are fixed to it.', ''],
  humerus: ['กระดูกต้นแขน', 'Upper arm bone', 'humerus', 'กระดูกชิ้นเดียวของต้นแขน หัวกลมสวมในเบ้าของกระดูกสะบัก ปลายล่างเป็นข้อศอก', 'The one bone of the upper arm. Its round head sits in the socket of the shoulder blade; its lower end makes the elbow.', ''],
  ulna: ['กระดูกปลายแขนท่อนใน', 'Ulna', 'ulna', 'อยู่ด้านนิ้วก้อย ปลายบนเป็นปุ่มข้อศอก ทำให้ข้อศอกงอและเหยียดแบบบานพับ', 'On the side of the little finger. Its upper end is the point of the elbow, which bends like a hinge.', ''],
  radius: ['กระดูกปลายแขนท่อนนอก', 'Radius', 'radius', 'อยู่ด้านนิ้วหัวแม่มือ หมุนรอบกระดูกท่อนในได้ ทำให้คว่ำและหงายมือได้', 'On the side of the thumb. It turns around the ulna, so the hand can be turned palm up or down.', ''],
  hand: ['กระดูกมือ', 'Bones of the hand', 'ossa manus', 'มือข้างหนึ่งมีกระดูก 27 ชิ้น คือกระดูกข้อมือ 8 ฝ่ามือ 5 และนิ้ว 14 ชิ้น ภาพนี้วาดให้ง่ายลง', 'One hand has 27 bones: 8 of the wrist, 5 of the palm and 14 of the fingers. This picture is simplified.', ''],
  hipbone: ['กระดูกสะโพก', 'Hip bone', 'os coxae', 'สองข้างรวมกับกระดูกกระเบนเหน็บเป็นเชิงกราน รับน้ำหนักลำตัว และมีเบ้าของข้อสะโพก', 'The two of them with the sacrum make the pelvis. It carries the trunk and holds the socket of the hip.', ''],
  femur: ['กระดูกต้นขา', 'Thigh bone', 'femur', 'กระดูกที่ยาวและแข็งแรงที่สุดของร่างกาย หัวกลมสวมในเบ้าสะโพก', 'The longest and strongest bone of the body. Its round head sits in the socket of the hip.', ''],
  patella: ['กระดูกสะบ้า', 'Kneecap', 'patella', 'กระดูกชิ้นเล็กที่อยู่ในเอ็นของกล้ามเนื้อต้นขาด้านหน้า ช่วยให้เหยียดเข่าได้แรงขึ้น', 'A small bone inside the tendon of the front thigh muscle. It helps the knee to straighten with more force.', 'knee'],
  tibia: ['กระดูกหน้าแข้ง', 'Shin bone', 'tibia', 'กระดูกท่อนใหญ่ของขาท่อนล่าง รับน้ำหนักตัวจากเข่าลงสู่ข้อเท้า', 'The large bone of the lower leg. It carries the weight from the knee to the ankle.', ''],
  fibula: ['กระดูกน่อง', 'Calf bone', 'fibula', 'กระดูกท่อนเล็กด้านนอกของขาท่อนล่าง เป็นที่เกาะของกล้ามเนื้อ ปลายล่างคือตาตุ่มด้านนอก', 'The thin bone on the outer side of the lower leg. Muscles are fixed to it; its lower end is the outer ankle bump.', ''],
  foot: ['กระดูกเท้า', 'Bones of the foot', 'ossa pedis', 'เท้าข้างหนึ่งมีกระดูก 26 ชิ้น เรียงเป็นส่วนโค้งที่รับน้ำหนักและช่วยการเดิน ภาพนี้วาดให้ง่ายลง', 'One foot has 26 bones. They make arches that carry weight and help in walking. This picture is simplified.', ''],
  /* muscles */
  scm: ['กล้ามเนื้อคอด้านข้าง', 'Sternocleidomastoid', 'm. sternocleidomastoideus', 'หดตัวข้างเดียวจะหันหน้าไปด้านตรงข้าม หดพร้อมกันสองข้างจะก้มคอ', 'One side alone turns the face to the other side. Both sides together bend the neck forward.', ''],
  trap: ['กล้ามเนื้อบ่าและหลังส่วนบน', 'Trapezius', 'm. trapezius', 'ยกไหล่ ดึงกระดูกสะบักเข้าหากัน และช่วยพยุงคอ', 'It lifts the shoulders, pulls the shoulder blades together and helps to hold the neck.', ''],
  delt: ['กล้ามเนื้อหัวไหล่', 'Deltoid', 'm. deltoideus', 'กางแขนออกจากลำตัว ส่วนหน้าช่วยยกแขนไปข้างหน้า ส่วนหลังช่วยดึงแขนไปข้างหลัง', 'It lifts the arm out to the side. Its front part helps to raise the arm forward and its back part to pull it back.', 'shoulder'],
  pec: ['กล้ามเนื้อหน้าอก', 'Pectoralis major', 'm. pectoralis major', 'หุบแขนเข้าหาลำตัว และดึงแขนมาข้างหน้า เช่น ตอนดันพื้น', 'It pulls the arm to the trunk and forward, as in a push-up.', 'shoulder'],
  lat: ['กล้ามเนื้อปีกหลัง', 'Latissimus dorsi', 'm. latissimus dorsi', 'ดึงแขนลงและไปข้างหลัง เช่น ตอนดึงข้อหรือว่ายน้ำ', 'It pulls the arm down and back, as in a pull-up or in swimming.', 'shoulder'],
  infra: ['กล้ามเนื้อหลังสะบัก', 'Infraspinatus and teres minor', 'm. infraspinatus, m. teres minor', 'หมุนต้นแขนออกด้านนอก และช่วยยึดหัวกระดูกต้นแขนไว้ในเบ้า', 'They turn the upper arm outward and help to keep its head in the socket.', ''],
  serr: ['กล้ามเนื้อข้างซี่โครง', 'Serratus anterior', 'm. serratus anterior', 'ดึงกระดูกสะบักไปข้างหน้าแนบกับซี่โครง เช่น ตอนชกหรือดัน', 'It pulls the shoulder blade forward against the ribs, as in a punch or a push.', ''],
  rectus: ['กล้ามเนื้อหน้าท้อง', 'Rectus abdominis', 'm. rectus abdominis', 'งอลำตัวมาข้างหน้า เช่น ตอนลุกนั่ง มีแถบเอ็นคั่นจึงเห็นเป็นลอน', 'It bends the trunk forward, as in a sit-up. Bands of tendon cross it, which is why it shows as blocks.', 'trunk'],
  oblique: ['กล้ามเนื้อท้องด้านข้าง', 'External oblique', 'm. obliquus externus abdominis', 'บิดและเอียงลำตัว และช่วยเกร็งหน้าท้อง', 'It twists and bends the trunk to the side and helps to tighten the belly.', ''],
  erector: ['กล้ามเนื้อเหยียดหลัง', 'Erector spinae', 'm. erector spinae', 'เหยียดหลังให้ตรง และพยุงลำตัวขณะยืนหรือก้ม', 'It straightens the back and holds the trunk while standing or bending.', 'trunk'],
  glmax: ['กล้ามเนื้อก้น', 'Gluteus maximus', 'm. gluteus maximus', 'เหยียดสะโพก เช่น ตอนลุกจากเก้าอี้ ขึ้นบันได หรือวิ่ง', 'It straightens the hip, as when rising from a chair, climbing stairs or running.', 'hip'],
  glmed: ['กล้ามเนื้อสะโพกด้านข้าง', 'Gluteus medius', 'm. gluteus medius', 'กางขาออกด้านข้าง และพยุงเชิงกรานให้อยู่ระดับเดิมขณะยืนขาเดียวตอนเดิน', 'It lifts the leg out to the side and keeps the pelvis level while one leg stands in walking.', 'walk'],
  iliopsoas: ['กล้ามเนื้องอสะโพก', 'Iliopsoas', 'm. iliopsoas', 'กล้ามเนื้อหลักที่งอสะโพก ยกต้นขามาข้างหน้า เช่น ตอนก้าวเดิน', 'The main muscle that bends the hip. It lifts the thigh forward, as in a step.', 'hip'],
  biceps: ['กล้ามเนื้อไบเซพ', 'Biceps', 'm. biceps brachii', 'งอข้อศอก และหงายมือ ทำงานคู่กับกล้ามเนื้อไตรเซพ', 'It bends the elbow and turns the palm up. It works as a pair with the triceps.', 'elbow'],
  brachialis: ['กล้ามเนื้อต้นแขนชั้นลึก', 'Brachialis', 'm. brachialis', 'อยู่ใต้กล้ามเนื้อไบเซพ เป็นกล้ามเนื้อสำคัญที่งอข้อศอก', 'It lies under the biceps and is an important muscle for bending the elbow.', 'elbow'],
  triceps: ['กล้ามเนื้อไตรเซพ', 'Triceps', 'm. triceps brachii', 'เหยียดข้อศอก ทำงานคู่กับกล้ามเนื้อไบเซพ เมื่อมัดหนึ่งหด อีกมัดหนึ่งคลาย', 'It straightens the elbow. It works as a pair with the biceps: when one shortens the other lets go.', 'elbow'],
  fflex: ['กล้ามเนื้องอข้อมือและนิ้ว', 'Forearm flexors', 'mm. flexores antebrachii', 'กลุ่มกล้ามเนื้อด้านหน้าของปลายแขน งอข้อมือและกำมือ', 'The group on the front of the forearm. It bends the wrist and closes the hand.', ''],
  fext: ['กล้ามเนื้อเหยียดข้อมือและนิ้ว', 'Forearm extensors', 'mm. extensores antebrachii', 'กลุ่มกล้ามเนื้อด้านหลังของปลายแขน กระดกข้อมือและแบมือ', 'The group on the back of the forearm. It lifts the wrist and opens the hand.', ''],
  quad: ['กล้ามเนื้อต้นขาด้านหน้า', 'Quadriceps', 'm. quadriceps femoris', 'มีสี่มัด เหยียดเข่า เช่น ตอนลุกยืนหรือเตะ ภาพนี้เห็นสามมัด อีกมัดอยู่ลึกลงไป', 'Four muscles that straighten the knee, as in standing up or kicking. Three are seen here; the fourth lies deeper.', 'knee'],
  patlig: ['เอ็นสะบ้า', 'Patellar ligament', 'ligamentum patellae', 'ยึดกระดูกสะบ้ากับกระดูกหน้าแข้ง เมื่อเคาะเบา ๆ ตรงนี้ ขาจะเตะออกเอง เรียกว่ารีเฟล็กซ์เข่า', 'It joins the kneecap to the shin bone. A light tap here makes the leg kick by itself: the knee reflex.', 'reflex'],
  adduct: ['กล้ามเนื้อต้นขาด้านใน', 'Adductors', 'mm. adductores', 'หุบขาเข้าหากัน และช่วยทรงตัวขณะเดิน', 'They pull the legs together and help to keep balance in walking.', ''],
  hams: ['กล้ามเนื้อต้นขาด้านหลัง', 'Hamstrings', 'mm. ischiocrurales', 'มีสามมัด งอเข่าและช่วยเหยียดสะโพก ทำงานคู่กับกล้ามเนื้อต้นขาด้านหน้า', 'Three muscles that bend the knee and help to straighten the hip. They work as a pair with the quadriceps.', 'knee'],
  gastro: ['กล้ามเนื้อน่อง', 'Gastrocnemius', 'm. gastrocnemius', 'เหยียดข้อเท้าให้ปลายเท้าชี้ลง เช่น ตอนเขย่งหรือถีบตัวขณะเดิน และช่วยงอเข่า', 'It points the foot down, as in standing on the toes or pushing off in a step, and helps to bend the knee.', 'ankle'],
  soleus: ['กล้ามเนื้อน่องชั้นลึก', 'Soleus', 'm. soleus', 'อยู่ใต้กล้ามเนื้อน่อง เหยียดข้อเท้า และทำงานมากขณะยืน', 'It lies under the gastrocnemius, points the foot down and works much while standing.', 'ankle'],
  achilles: ['เอ็นร้อยหวาย', 'Achilles tendon', 'tendo calcaneus', 'เอ็นที่หนาและแข็งแรงที่สุดของร่างกาย ยึดกล้ามเนื้อน่องกับกระดูกส้นเท้า', 'The thickest and strongest tendon of the body. It joins the calf muscles to the heel bone.', 'ankle'],
  tibant: ['กล้ามเนื้อหน้าแข้ง', 'Tibialis anterior', 'm. tibialis anterior', 'กระดกปลายเท้าขึ้น ทำให้ปลายเท้าไม่ลากพื้นขณะก้าวขา', 'It lifts the foot up, so the toes do not drag while the leg swings.', 'ankle'],
  fibul: ['กล้ามเนื้อข้างแข้ง', 'Fibularis', 'mm. fibulares', 'บิดฝ่าเท้าออกด้านนอก และช่วยให้ข้อเท้ามั่นคง', 'They turn the sole outward and help to steady the ankle.', ''],
  /* organs */
  cerebrum: ['สมองใหญ่', 'Cerebrum', 'cerebrum', 'ส่วนที่ใหญ่ที่สุดของสมอง มีสองซีก ทำหน้าที่คิด จำ รับความรู้สึก และสั่งการเคลื่อนไหวที่ตั้งใจ', 'The largest part of the brain, in two halves. It thinks, remembers, feels and orders the movements we intend.', ''],
  cerebellum: ['สมองน้อย', 'Cerebellum', 'cerebellum', 'ประสานการเคลื่อนไหวให้ราบรื่น และช่วยการทรงตัว', 'It makes movements smooth and helps to keep balance.', ''],
  brainstem: ['ก้านสมอง', 'Brainstem', 'truncus encephali', 'ต่อสมองกับไขสันหลัง ควบคุมการหายใจและการเต้นของหัวใจ', 'It joins the brain to the spinal cord and controls breathing and the heartbeat.', ''],
  cord: ['ไขสันหลัง', 'Spinal cord', 'medulla spinalis', 'อยู่ในช่องของกระดูกสันหลัง ส่งกระแสประสาทระหว่างสมองกับร่างกาย และเป็นศูนย์กลางของรีเฟล็กซ์', 'It lies in the canal of the spine, carries signals between the brain and the body and is the centre of reflexes.', 'reflex'],
  nerves: ['เส้นประสาท', 'Nerves', 'nervi', 'นำกระแสประสาทระหว่างไขสันหลังกับกล้ามเนื้อและผิวหนัง ภาพนี้แสดงเฉพาะเส้นหลักของแขนและขา', 'They carry signals between the spinal cord and the muscles and skin. Only the main ones of the arm and leg are shown.', 'reflex'],
  lung: ['ปอด', 'Lung', 'pulmo', 'แลกเปลี่ยนแก๊สที่ถุงลม ออกซิเจนเข้าสู่เลือด คาร์บอนไดออกไซด์ออกจากเลือด ปอดขวามีสามพู ปอดซ้ายมีสองพู', 'Gases are exchanged in its air sacs: oxygen enters the blood and carbon dioxide leaves it. The right lung has three lobes, the left two.', 'breath'],
  trachea: ['ท่อลม', 'Windpipe', 'trachea', 'ทางเดินของอากาศจากกล่องเสียงสู่ปอด มีกระดูกอ่อนรูปตัวซีค้ำไว้ ปลายล่างแยกเป็นหลอดลมสองข้าง', 'The way of the air from the voice box to the lungs. C-shaped rings of cartilage hold it open; below it divides in two.', 'breath'],
  eso: ['หลอดอาหาร', 'Gullet', 'oesophagus', 'ท่อกล้ามเนื้อยาวราว 25 เซนติเมตร บีบตัวเป็นคลื่นส่งอาหารลงสู่กระเพาะอาหาร', 'A tube of muscle about 25 cm long. Waves of squeezing push food down to the stomach.', 'gut'],
  heart: ['หัวใจ', 'Heart', 'cor', 'ปั๊มกล้ามเนื้อขนาดราวกำปั้น มีสี่ห้อง ซีกขวาส่งเลือดไปปอด ซีกซ้ายส่งเลือดไปทั่วร่างกาย', 'A pump of muscle about the size of a fist, with four chambers. The right side sends blood to the lungs, the left side to the whole body.', 'heart'],
  aorta: ['เอออร์ตา', 'Aorta', 'aorta', 'หลอดเลือดแดงที่ใหญ่ที่สุด ออกจากหัวใจห้องล่างซ้าย นำเลือดที่มีออกซิเจนมากไปทั่วร่างกาย', 'The largest artery. It leaves the left ventricle and carries blood rich in oxygen to the whole body.', 'heart'],
  arteries: ['หลอดเลือดแดง', 'Arteries', 'arteriae', 'นำเลือดออกจากหัวใจไปสู่ส่วนต่าง ๆ ผนังหนาและยืดหยุ่น ภาพนี้แสดงเฉพาะเส้นหลัก', 'They carry blood away from the heart. Their walls are thick and elastic. Only the main ones are shown.', 'heart'],
  vcava: ['เวนาคาวา', 'Venae cavae', 'vena cava superior, inferior', 'หลอดเลือดดำใหญ่สองเส้น นำเลือดที่มีออกซิเจนน้อยจากร่างกายกลับสู่หัวใจห้องบนขวา', 'The two great veins. They bring blood poor in oxygen from the body back to the right atrium.', 'heart'],
  veins: ['หลอดเลือดดำ', 'Veins', 'venae', 'นำเลือดกลับสู่หัวใจ ผนังบางกว่าหลอดเลือดแดง และมีลิ้นกั้นไม่ให้เลือดไหลย้อน', 'They bring blood back to the heart. Their walls are thinner than those of arteries and they have valves against flowing back.', 'heart'],
  pulm: ['หลอดเลือดแดงพัลโมนารี', 'Pulmonary artery', 'truncus pulmonalis', 'นำเลือดที่มีออกซิเจนน้อยจากหัวใจห้องล่างขวาไปปอด', 'It carries blood poor in oxygen from the right ventricle to the lungs.', 'heart'],
  pveins: ['หลอดเลือดดำพัลโมนารี', 'Pulmonary veins', 'venae pulmonales', 'นำเลือดที่รับออกซิเจนแล้วจากปอดกลับสู่หัวใจห้องบนซ้าย', 'They bring blood that has taken up oxygen from the lungs back to the left atrium.', 'heart'],
  diaphragm: ['กะบังลม', 'Diaphragm', 'diaphragma', 'กล้ามเนื้อรูปโดมกั้นช่องอกกับช่องท้อง เป็นกล้ามเนื้อหลักของการหายใจ หดตัวแล้วแบนลง อากาศจึงเข้าปอด', 'A dome of muscle between the chest and the belly, the main muscle of breathing. When it shortens it flattens and air enters the lungs.', 'breath'],
  liver: ['ตับ', 'Liver', 'hepar', 'อวัยวะภายในที่ใหญ่ที่สุด สร้างน้ำดี เก็บไกลโคเจน และกำจัดสารพิษในเลือด', 'The largest organ inside the body. It makes bile, stores glycogen and clears poisons from the blood.', 'gut'],
  gall: ['ถุงน้ำดี', 'Gallbladder', 'vesica biliaris', 'เก็บน้ำดีจากตับและทำให้เข้มข้น แล้วปล่อยลงลำไส้เล็กเพื่อช่วยย่อยไขมัน', 'It stores the bile from the liver and makes it stronger, then lets it into the small intestine to help digest fat.', 'gut'],
  stomach: ['กระเพาะอาหาร', 'Stomach', 'gaster', 'บีบคลุกอาหารกับน้ำย่อย กรดไฮโดรคลอริกและเอนไซม์เพปซินเริ่มย่อยโปรตีน', 'It churns food with its juice. Hydrochloric acid and the enzyme pepsin begin to digest protein.', 'gut'],
  duo: ['ดูโอดีนัม', 'Duodenum', 'duodenum', 'ลำไส้เล็กส่วนต้น รับน้ำดีจากตับและน้ำย่อยจากตับอ่อน', 'The first part of the small intestine. It receives bile from the liver and juice from the pancreas.', 'gut'],
  pancreas: ['ตับอ่อน', 'Pancreas', 'pancreas', 'สร้างน้ำย่อยส่งลงลำไส้เล็ก และสร้างฮอร์โมนอินซูลินกับกลูคากอนที่คุมระดับน้ำตาลในเลือด', 'It makes digestive juice for the small intestine, and the hormones insulin and glucagon that control the sugar of the blood.', 'gut'],
  spleen: ['ม้าม', 'Spleen', 'splen', 'กรองเลือด ทำลายเม็ดเลือดแดงที่หมดอายุ และเป็นส่วนหนึ่งของระบบภูมิคุ้มกัน', 'It filters the blood, removes worn-out red cells and is part of the immune system.', ''],
  kidney: ['ไต', 'Kidney', 'ren', 'กรองของเสียออกจากเลือดเป็นปัสสาวะ และรักษาสมดุลของน้ำกับเกลือแร่ ไตข้างหนึ่งมีหน่วยไตราวหนึ่งล้านหน่วย', 'It filters wastes out of the blood as urine and keeps the balance of water and salts. One kidney has about a million nephrons.', 'kidney'],
  ureter: ['ท่อไต', 'Ureter', 'ureter', 'ท่อที่นำปัสสาวะจากไตลงสู่กระเพาะปัสสาวะ', 'The tube that carries urine from a kidney down to the bladder.', 'kidney'],
  bladder: ['กระเพาะปัสสาวะ', 'Bladder', 'vesica urinaria', 'ถุงกล้ามเนื้อที่เก็บปัสสาวะไว้จนกว่าจะขับออก', 'A bag of muscle that holds urine until it is passed.', 'kidney'],
  sint: ['ลำไส้เล็ก', 'Small intestine', 'intestinum tenue', 'ยาวราว 6 เมตร การย่อยและการดูดซึมสารอาหารส่วนใหญ่เกิดที่นี่ ผนังด้านในมีวิลลัสเพิ่มพื้นที่ดูดซึม', 'About 6 m long. Most digestion and most uptake of nutrients happen here. Villi on its inner wall add surface for uptake.', 'gut'],
  colon: ['ลำไส้ใหญ่', 'Large intestine', 'intestinum crassum', 'ยาวราว 1.5 เมตร ดูดน้ำและเกลือแร่กลับ กากอาหารจึงกลายเป็นอุจจาระ', 'About 1.5 m long. It takes back water and salts, so what is left becomes faeces.', 'gut'],
  rectum: ['ไส้ตรง', 'Rectum', 'rectum', 'ส่วนปลายของลำไส้ใหญ่ เก็บอุจจาระไว้ก่อนขับออก', 'The last part of the large intestine. It holds faeces before they leave.', 'gut']
};
/* the kinds of work: [Thai name, English name, what the view should be (peel 0 skin to 3 organs, yaw, zoom, the middle height),
   the note shown while it runs (Thai, English)] */
const BF_WORK = {
  elbow: ['ข้อศอก', 'Elbow', [1, 55, 1.25, 118], 'งอศอก: ไบเซพหดสั้น ไตรเซพคลายยาว เหยียดศอกต้านแรง: ไตรเซพหดสั้น ไบเซพคลายยาว', 'Bending: the biceps shortens and the triceps lets go. Straightening against a load: the triceps shortens and the biceps lets go.'],
  knee: ['เข่า', 'Knee', [1, 90, 1.15, 70], 'งอเข่า: กล้ามเนื้อต้นขาด้านหลังหดสั้น ด้านหน้าคลายยาว เหยียดเข่า: ด้านหน้าหดสั้น ด้านหลังคลายยาว', 'Bending: the hamstrings shorten and the quadriceps lets go. Straightening: the quadriceps shortens and the hamstrings let go.'],
  shoulder: ['ไหล่', 'Shoulder', [1, 8, 0.72, 95], 'กางแขน: กล้ามเนื้อหัวไหล่หดสั้น หุบแขนต้านแรง: กล้ามเนื้อปีกหลังและหน้าอกหดสั้น', 'Lifting the arm out: the deltoid shortens. Pulling it down against a load: the latissimus and the pectoralis shorten.'],
  hip: ['สะโพก', 'Hip', [1, 90, 1.12, 78], 'งอสะโพก: กล้ามเนื้องอสะโพกหดสั้น เหยียดสะโพก: กล้ามเนื้อก้นหดสั้น', 'Bending the hip: the iliopsoas shortens. Straightening it: the gluteus maximus shortens.'],
  ankle: ['ข้อเท้า', 'Ankle', [1, 90, 1.5, 44], 'ปลายเท้าชี้ลง: กล้ามเนื้อน่องหดสั้น กระดกปลายเท้า: กล้ามเนื้อหน้าแข้งหดสั้น', 'Foot down: the calf muscles shorten. Foot up: the tibialis anterior shortens.'],
  trunk: ['ลำตัว', 'Trunk', [1, 90, 1.08, 96], 'งอลำตัวต้านแรง: กล้ามเนื้อหน้าท้องหดสั้น เหยียดหลัง: กล้ามเนื้อเหยียดหลังหดสั้น', 'Bending forward against a load: the rectus abdominis shortens. Straightening: the erector spinae shortens.'],
  walk: ['เดิน', 'Walking', [1, 70, 1, 86], 'เดินช้า ทำให้ง่ายลง สีส้มคือกล้ามเนื้อที่กำลังทำงานในช่วงนั้นของก้าว', 'Slow walking, simplified. Orange marks the muscles at work in that part of the step.'],
  heart: ['หัวใจเต้น', 'Heartbeat', [3, 0, 3.4, 129], 'สีน้ำเงินคือเลือดที่มีออกซิเจนน้อย สีแดงคือเลือดที่มีออกซิเจนมาก ภาพช้ากว่าจริง', 'Blue is blood poor in oxygen, red is blood rich in oxygen. Slower than in life.'],
  breath: ['หายใจ', 'Breathing', [2, 25, 1.9, 124], 'หายใจเข้า: กะบังลมหดตัวแบนลง ซี่โครงยกขึ้น ช่องอกกว้างขึ้น อากาศจึงเข้าปอด หายใจออกขณะพัก: กล้ามเนื้อคลายตัว', 'Breathing in: the diaphragm shortens and flattens, the ribs rise, the chest widens and air enters. Breathing out at rest: the muscles let go.'],
  gut: ['ทางเดินอาหาร', 'Digestion', [3, 0, 2.2, 116], '', ''],
  kidney: ['ไตและปัสสาวะ', 'Kidneys and urine', [3, 180, 2.6, 100], '', ''],
  reflex: ['รีเฟล็กซ์เข่า', 'Knee reflex', [2, 70, 1.12, 92], '', '']
};
/* what is said at each stretch of a way: [from, to (parts of the whole time of one round), Thai, English] */
const BF_STEPS = {
  gut: [[0, 0.07, 'ปาก: ฟันบดอาหาร น้ำลายเริ่มย่อยแป้ง', 'Mouth: the teeth grind the food and saliva begins to digest starch.'], [0.07, 0.18, 'หลอดอาหาร: บีบตัวเป็นคลื่น ส่งอาหารลงกระเพาะในไม่กี่วินาที', 'Gullet: waves of squeezing bring the food to the stomach in a few seconds.'], [0.18, 0.36, 'กระเพาะอาหาร: คลุกอาหารกับกรดและเพปซิน เริ่มย่อยโปรตีน', 'Stomach: food is churned with acid and pepsin; protein begins to be digested.'], [0.36, 0.48, 'ดูโอดีนัม: น้ำดีจากตับช่วยย่อยไขมัน น้ำย่อยจากตับอ่อนย่อยแป้ง โปรตีน และไขมัน', 'Duodenum: bile from the liver helps with fat; juice from the pancreas digests starch, protein and fat.'], [0.48, 0.74, 'ลำไส้เล็ก: ย่อยต่อจนเสร็จ และดูดซึมสารอาหารเข้าสู่เลือด ส่วนไขมันส่วนใหญ่เข้าสู่หลอดน้ำเหลืองก่อน', 'Small intestine: digestion is finished and nutrients pass into the blood; most fat goes into the lymph first.'], [0.74, 0.95, 'ลำไส้ใหญ่: ดูดน้ำและเกลือแร่กลับ กากอาหารกลายเป็นอุจจาระ', 'Large intestine: water and salts are taken back; what is left becomes faeces.'], [0.95, 1, 'ไส้ตรง: เก็บอุจจาระไว้ก่อนขับออก', 'Rectum: faeces are held before they leave.']],
  kidney: [[0, 0.22, 'เลือดจากเอออร์ตาเข้าสู่ไตทางหลอดเลือดแดงของไต', 'Blood from the aorta enters the kidney by the renal artery.'], [0.22, 0.45, 'หน่วยไตกรองเลือด ดูดสารที่มีประโยชน์และน้ำส่วนใหญ่กลับ ที่เหลือเป็นปัสสาวะ', 'The nephrons filter the blood and take back what is useful and most of the water; the rest is urine.'], [0.45, 0.85, 'ปัสสาวะไหลลงตามท่อไต', 'Urine flows down the ureter.'], [0.85, 1, 'กระเพาะปัสสาวะเก็บปัสสาวะไว้ แล้วขับออกทางท่อปัสสาวะ', 'The bladder holds the urine, then passes it out by the urethra.']],
  reflex: [[0, 0.08, 'เคาะเอ็นสะบ้า กล้ามเนื้อต้นขาด้านหน้าถูกยืดเล็กน้อย', 'A tap on the patellar ligament stretches the quadriceps a little.'], [0.08, 0.2, 'ตัวรับในกล้ามเนื้อส่งกระแสประสาทรับความรู้สึกไปไขสันหลัง', 'Sensors in the muscle send a signal along a sensory nerve to the spinal cord.'], [0.2, 0.33, 'ในไขสันหลัง เซลล์ประสาทรับความรู้สึกส่งต่อให้เซลล์ประสาทสั่งการโดยตรง ไม่ต้องรอสมอง', 'In the spinal cord the sensory nerve cell passes it straight to a motor nerve cell, without waiting for the brain.'], [0.33, 0.7, 'กล้ามเนื้อต้นขาด้านหน้าหดตัว ขาเตะออก กล้ามเนื้อด้านหลังคลาย ภาพช้ากว่าจริงมาก', 'The quadriceps shortens and the leg kicks, while the hamstrings let go. Much slower than in life.'], [0.7, 1, 'ขากลับที่เดิม', 'The leg comes back.']],
  heart: [[0, 0.18, 'หัวใจห้องบนบีบตัว ส่งเลือดลงห้องล่าง', 'The atria squeeze and send blood down to the ventricles.'], [0.18, 0.56, 'หัวใจห้องล่างบีบตัว ห้องขวาส่งเลือดไปปอด ห้องซ้ายส่งเลือดไปทั่วร่างกาย', 'The ventricles squeeze: the right sends blood to the lungs, the left to the whole body.'], [0.56, 1, 'หัวใจคลายตัว เลือดไหลกลับเข้ามาเติม', 'The heart lets go and blood flows back in to fill it.']]
};
/* the ways things go, as points in the standing body [x, y, z, bone, 1 when the blood is rich in oxygen from here on] */
const BF_FLOW = {
  heart: [[-3, 146, 1.4, 'che'], [-3, 140.4, 1.2, 'che'], [-3.2, 133.2, 1.6, 'che'], [-3.2, 130.4, 2.2, 'che'], [0.2, 128.6, 3.8, 'che'], [1.6, 126.6, 4.2, 'che'], [0.8, 130.6, 3.4, 'che'], [1.2, 135, 1.8, 'che'], [1.2, 136.3, 0.2, 'che'], [5.4, 134.4, -1, 'che'], [7.4, 132.6, -1.6, 'che', 1], [5, 132.2, -1.6, 'che', 1], [2.2, 133.2, -1.4, 'che', 1], [2.4, 130.6, 0, 'che', 1], [4.4, 126.6, 1.8, 'che', 1], [2.2, 130.4, 0.8, 'che', 1], [0.8, 132.2, 0.8, 'che', 1], [-0.6, 136, 1.2, 'che', 1], [0.8, 139, 0, 'che', 1], [2, 138, -2.4, 'che', 1], [2, 133, -3.6, 'che', 1], [1.6, 122, -3.1, 'che', 1]],
  kidney: [[1, 114, -2, 'lum'], [1, 110.4, -1.4, 'lum'], [4.6, 111, -3.6, 'lum'], [6.4, 112, -4.6, 'lum'], [5, 110.6, -4, 'lum', 1], [4.2, 100, -2.4, 'pel', 1], [3.4, 91, -1.6, 'pel', 1], [1.8, 88.2, 1.4, 'pel', 1], [0, 87, 2.4, 'pel', 1], [0, 85.4, 2.6, 'pel', 1], [0, 82.6, 3, 'pel', 1]],
  reflex: [[7.5, 45.5, 4.8, 'khL'], [9.4, 66, 6, 'thL'], [8.4, 62, 4.6, 'thL'], [8.6, 80, 4.4, 'thL'], [7.4, 93, 4, 'pel'], [2.4, 107, -3.4, 'lum'], [0, 116.5, -6.9, 'chh'], [2.4, 107, -3.4, 'lum', 1], [7.4, 93, 4, 'pel', 1], [8.6, 80, 4.4, 'thL', 1], [9.4, 70, 5.4, 'thL', 1]]
};
/* the four chambers, for their names in the picture of the heartbeat: [x, y, z, Thai, English] */
const BF_ROOMS = [[-3.2, 130.6, 2.2, 'ห้องบนขวา', 'Right atrium'], [1.8, 133.2, -1.4, 'ห้องบนซ้าย', 'Left atrium'], [1.6, 126.4, 4.4, 'ห้องล่างขวา', 'Right ventricle'], [5.2, 125.6, 2, 'ห้องล่างซ้าย', 'Left ventricle']];
/* other words a part is called by (Thai and English), for the companion and the search */
const BF_ALSO = { heart: 'หัวใจ cardiac', lung: 'ปอด lungs', sint: 'ไส้ ลำไส้ intestine gut', colon: 'ลำไส้ใหญ่ colon', stomach: 'กระเพาะ ท้อง', liver: 'ตับ', kidney: 'ไต kidneys', cerebrum: 'สมอง brain', skull: 'หัวกะโหลก กะโหลก', biceps: 'ไบเซ็ปส์ กล้ามแขน bicep', triceps: 'ไตรเซ็ปส์ tricep', quad: 'ควอดริเซพ ต้นขา quads', hams: 'แฮมสตริง hamstring', gastro: 'น่อง calf', rectus: 'ซิกแพ็ก หน้าท้อง abs', delt: 'ไหล่ เดลทอยด์ shoulder', pec: 'หน้าอก อก chest', glmax: 'ก้น สะโพก glutes', femur: 'ต้นขา', ribs: 'ซี่โครง rib', cord: 'ไขสันหลัง', diaphragm: 'กะบังลม', bladder: 'กระเพาะปัสสาวะ', trachea: 'หลอดลม windpipe', thor: 'กระดูกสันหลัง สันหลัง spine backbone', hipbone: 'เชิงกราน pelvis', patella: 'สะบ้า ลูกสะบ้า', achilles: 'ร้อยหวาย', nerves: 'ประสาท nerve', arteries: 'เส้นเลือดแดง artery', veins: 'เส้นเลือดดำ vein' };
/* the layers and the systems, by the words they are asked for with */
const BF_LAYER = { skin: ['ผิวหนัง', 'Skin', 0], muscle: ['กล้ามเนื้อ', 'Muscles', 1], bone: ['โครงกระดูก', 'Skeleton', 2], organ: ['อวัยวะภายใน', 'Organs', 3] };
/* every word: [{ id, th, en, la, also, work }] */
function bfWords() { return Object.keys(BF).map((k) => ({ id: k, th: BF[k][0], en: BF[k][1], la: BF[k][2], also: BF_ALSO[k] || '', work: BF[k][5] })); }

if (typeof module !== 'undefined' && module.exports) module.exports = { BF, BF_WORK, BF_STEPS, BF_FLOW, BF_ROOMS, BF_ALSO, BF_LAYER, bfWords };

/* The human body in 3D (task 9.23): the box on the page, the drawing and the touch. Part and switch "body".
   bodygeo.js (shapes and joints) and bodyfact.js (names and facts) come before this file in the same part.

   An item is { type: 'svg', svg: a still drawing, body: what is shown }. Older versions, thumbnails, files and other screens
   without this part show the drawing. body = { v: 1, yaw, pitch, zoom, cy (the height looked at), peel (0 skin, 1 muscles,
   2 skeleton, 3 organs; between two the outer one fades), half (the outer layer only on the figure's right), sp (spread 0..1),
   off { part: [x, y, z] } (parts dragged out), sel (a group), selp (the part touched), work (a kind of work), run (0 stopped) }.

   Light enough for an iPad Air 3: meshes drawn in one pass with one small shader (no loops), fewer triangles while it turns or
   moves, nothing drawn when nothing changes, nothing while the pen writes or the page moves, nothing off the screen. */
const HB = { gl: null, cv: null, no: false, lost: 0, gen: 1, rest: [{}, {}], ctr: {}, raf: 0, last: 0, left: 0, stat: { ms: 0, tris: 0, parts: 0, frames: 0, soft: 0 } };
const HBR = new Map(), HB_W = 420, HB_H = 600;
const HBP = bgParts(), HBI = {}; for (const p of HBP) HBI[p.id] = p;
const HB_M0 = bgBones(BG_POSE0);
/* what each kind of work shows: org the organs kept (null all, [] none), mus the muscles kept (null all), hide the groups put away */
const HB_SHOW = {
  elbow: { org: [] }, knee: { org: [] }, shoulder: { org: [] }, ankle: { org: [] }, walk: { org: [] },
  hip: { org: [], hide: ['rectus', 'oblique', 'serr', 'adduct', 'quad'] }, trunk: { org: [], hide: ['lat', 'trap', 'infra'] },
  reflex: { org: ['cord', 'nerves'], mus: ['quad', 'hams', 'patlig'], keep: 1 },
  heart: { org: ['heart', 'aorta', 'vcava', 'pulm', 'pveins', 'arteries', 'veins', 'lung'], soft: { lung: 0.28 } },
  breath: { org: ['lung', 'trachea', 'diaphragm'] },
  gut: { org: ['eso', 'stomach', 'duo', 'sint', 'colon', 'rectum', 'liver', 'gall', 'pancreas'], soft: { liver: 0.45 } },
  kidney: { org: ['kidney', 'ureter', 'bladder', 'aorta', 'vcava', 'arteries'] }
};
const HB_LAYN = [['ผิวหนัง', 'Skin'], ['กล้ามเนื้อ', 'Muscles'], ['โครงกระดูก', 'Skeleton'], ['อวัยวะภายใน', 'Organs']];
const hbT = (a) => tr(a[0], a[1]);

/* ===== 1. what is kept with the item ===== */
function hbClean(b) {
  b = b && typeof b === 'object' ? b : {}; const n = (v, d, a, z) => { v = Number(v); return isFinite(v) ? Math.round(bgClamp(v, a, z) * 100) / 100 : d; }, o = { v: 1 };
  o.yaw = ((n(b.yaw, 0, -1e6, 1e6) % 360) + 360) % 360; o.pitch = n(b.pitch, 0, -70, 70); o.zoom = n(b.zoom, 1, 0.7, 6); o.cy = n(b.cy, 86, 0, 172);
  o.peel = n(b.peel, 0, 0, 3); if (b.half) o.half = 1; o.sp = n(b.sp, 0, 0, 1);
  if (b.off && typeof b.off === 'object') { const f = {}; let k = 0; for (const id in b.off) { const v = b.off[id]; if (!Object.prototype.hasOwnProperty.call(HBI, id) || !Array.isArray(v) || k >= 60) continue; f[id] = [n(v[0], 0, -90, 90), n(v[1], 0, -90, 90), n(v[2], 0, -90, 90)]; k++; } if (k) o.off = f; }
  if (typeof b.sel === 'string' && Object.prototype.hasOwnProperty.call(BF, b.sel)) { o.sel = b.sel; if (typeof b.selp === 'string' && HBI[b.selp] && HBI[b.selp].g === b.sel) o.selp = b.selp; }
  if (typeof b.work === 'string' && Object.prototype.hasOwnProperty.call(BF_WORK, b.work)) { o.work = b.work; if (b.run === 0) o.run = 0; }
  return o;
}
const hbMine = (it) => !S.present && !S.show && !(typeof pageLock === 'function' && pageLock()) && !(it.by === 'teacher' && isStudentSide()) && !(typeof zoPin === 'function' && zoPin(it));
const hbAlpha = (b) => [bgClamp(1 - b.peel, 0, 1), bgClamp(2 - b.peel, 0, 1), bgClamp(3 - b.peel, 0, 1), 1];
/* the moment shown: the pose, the shapes and how each muscle is doing */
function hbNow(b, t) { return b.work ? bgWork(b.work, t) : { q: BG_POSE0, P: {}, act: {}, ph: 0 }; }
/* the still drawing: what older versions, thumbnails, files and other screens show */
function hbStill(b) {
  const a = hbAlpha(b), w = b.work ? bgWork(b.work, BG_JOINTS[b.work] ? BG_JOINTS[b.work].T * 0.3 : 0.6) : null, sh = b.work && HB_SHOW[b.work], hide = {};
  if (sh) for (const p of HBP) { if (p.L === 3 && sh.org && !sh.org.includes(p.g)) hide[p.id] = 1; if (p.L === 1 && ((sh.mus && !sh.mus.includes(p.g)) || (sh.hide && sh.hide.includes(p.g)))) hide[p.id] = 1; }
  if (a[0] > 0.5 && !b.half) for (const p of HBP) if (p.L) hide[p.id] = 1;
  return cleanSvg(bgStill({ w: HB_W, h: HB_H, yaw: b.yaw, pitch: b.pitch, zoom: b.zoom / (1 + 0.45 * b.sp), cy: b.cy, layers: [a[0] > 0.5 || (sh && sh.keep && 0) ? 1 : 0, a[1] > 0.5 || (sh && sh.keep) ? 1 : 0, a[2] > 0.5 ? 1 : 0, 1], pose: w ? w.q : null, shape: w ? w.P : null, hide }));
}
function hbAlt(b) { const L = HB_LAYN[Math.round(b.peel)][0], w = b.work ? BF_WORK[b.work][0] : '', s = b.sel ? BF[b.sel][0] : ''; return 'ร่างกายมนุษย์สามมิติ: ' + L + (w ? ', ' + w : '') + (s ? ', ' + s : ''); }
function hbItem(b) { return { body: b, svg: hbStill(b), ar: Math.round(HB_H / HB_W * 1000) / 1000, tfit: 1, alt: hbAlt(b) }; }
function hbSig(it) { const d = itemsEl.querySelector('.item[data-id="' + it.id + '"]'); if (d) d._sig = JSON.stringify(Object.assign({}, it, { x: 0, y: 0, w: 0 })); }
/* a change is kept: the look around (quiet) is only saved, anything else is one step of undo */
function hbKeep(r, quiet) {
  const it = findItem(r.id); if (!it || !hbMine(it)) return; const b = hbClean(r.b), js = JSON.stringify(b); if (js === r.saved) return;
  if (quiet) { it.body = b; r.saved = js; hbSig(it); savePage(); return; }
  const before = clone(S.page.items || []), items = clone(before), x = items.find((t) => t.id === r.id); if (!x) return; Object.assign(x, hbItem(b)); r.saved = js; hbSig(x); setItems(items, before);
}

/* ===== 2. the meshes ===== */
function hbBonesOf(p) { if (p.bones) return p.bones; const s = {}; for (const pr of p.prims({})) { if (pr.rows) for (const k of ['pel', 'lmh', 'lum', 'chh', 'che']) s[k] = 1; else for (const q of pr.pts) s[q[5] || pr.bone || 'pel'] = 1; } if (p.line) for (const q of p.line) s[q[3]] = 1; return (p.bones = Object.keys(s)); }
function hbCentre(id, m) { if (HB.ctr[id]) return; let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.p.length; i += 3) for (let k = 0; k < 3; k++) { if (m.p[i + k] < a[k]) a[k] = m.p[i + k]; if (m.p[i + k] > b[k]) b[k] = m.p[i + k]; } HB.ctr[id] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; }
/* a part standing still, built once for each fineness; a few each frame, so the first picture does not hold the page up */
function hbRest(id, lod) {
  const R = HB.rest[lod]; if (R[id]) return R[id]; if (HB.left <= 0) return HB.rest[1 - lod][id] || null;
  const m = bgBuild(HBI[id], bgCtx(BG_POSE0, {}), lod, 0); HB.left -= m.i.length / 3 + 400; hbCentre(id, m); return (R[id] = { m, lod });
}
function hbPack(m) { const n = m.p.length / 3, A = new Float32Array(n * 9); for (let i = 0; i < n; i++) { A[i * 9] = m.p[i * 3]; A[i * 9 + 1] = m.p[i * 3 + 1]; A[i * 9 + 2] = m.p[i * 3 + 2]; A[i * 9 + 3] = m.n[i * 3]; A[i * 9 + 4] = m.n[i * 3 + 1]; A[i * 9 + 5] = m.n[i * 3 + 2]; A[i * 9 + 6] = m.c[i * 3] / 255; A[i * 9 + 7] = m.c[i * 3 + 1] / 255; A[i * 9 + 8] = m.c[i * 3 + 2] / 255; } return A; }

/* ===== 3. drawing ===== */
const HB_VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat3 uR;uniform vec3 uO;uniform vec3 uT;uniform vec4 uS;varying vec3 vN;varying vec3 vC;varying float vX;void main(){vX=aP.x;vec3 p=uR*(aP+uO-uT);vN=uR*aN;vC=aC;gl_Position=vec4(p.x*uS.x+uS.z,p.y*uS.y+uS.w,-p.z*0.0035,1.0);}';
const HB_FS = 'uniform vec4 uC;uniform vec2 uA;varying vec3 vN;varying vec3 vC;varying float vX;void main(){if(uA.y*vX>0.0)discard;vec3 n=normalize(vN);if(n.z<0.0)n=-n;float l=dot(n,vec3(-0.345,0.542,0.74))*0.5+0.5;float s=0.42+0.62*l-0.16*(1.0-n.z);vec3 c=mix(vC*s,uC.rgb,uC.a);gl_FragColor=vec4(c*uA.x,uA.x);}';
function hbGL() {
  if (HB.gl || HB.no) return HB.gl; const cv = document.createElement('canvas'), o = { antialias: true, depth: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }; cv.width = cv.height = 16; let gl = null;
  try { if (!window.__hbNoGL && HB.lost < 3) gl = cv.getContext('webgl', o) || cv.getContext('experimental-webgl', o); } catch (e) { gl = null; }
  if (!gl) { HB.no = true; return null; } if (gl.isContextLost()) { HB.lost++; return null; }
  try {
    const pre = 'precision ' + (glHigh(gl) ? 'highp' : 'mediump') + ' float;\n', p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, HB_VS], [gl.FRAGMENT_SHADER, pre + HB_FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) || 'shader'); gl.attachShader(p, h); }
    ['aP', 'aN', 'aC'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    HB.p = p; HB.u = {}; for (const n of ['uR', 'uO', 'uT', 'uS', 'uC', 'uA']) HB.u[n] = gl.getUniformLocation(p, n);
  } catch (e) { if (gl.isContextLost()) { HB.lost++; return null; } HB.no = true; HB.why = String(e && e.message).slice(0, 160); return null; }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (HB.cv !== cv) return; HB.gl = HB.cv = null; HB.lost++; HB.gen++; for (const r of HBR.values()) r.dirty = 1; hbWake(); });
  HB.cv = cv; HB.gen++; return (HB.gl = gl);
}
/* the buffers of a mesh on the card; again when the mesh is another one */
function hbUp(gl, e, live) {
  if (e.gen !== HB.gen) { e.vb = gl.createBuffer(); e.ib = gl.createBuffer(); e.gen = HB.gen; e.up = null; }
  if (e.up !== e.m) { gl.bindBuffer(gl.ARRAY_BUFFER, e.vb); gl.bufferData(gl.ARRAY_BUFFER, hbPack(e.m), live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, e.m.i, live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); e.up = e.m; e.n = e.m.i.length; }
}
/* what is drawn now: [{ id, e the mesh, a how solid, half, tint, off }], and the view */
function hbScene(r) {
  const b = r.b, W = r.now, al = hbAlpha(b), sh = b.work ? HB_SHOW[b.work] : null, lod = r.fast ? 0 : 1, list = [], offs = b.off || {}, apart = b.sp > 0.001 || !!b.off;
  const onlySkin = al[0] >= 0.99 && !b.half && !apart, C = r.ctx, moved = r.moved; let L0 = 3; for (let k = 0; k < 4; k++) if (al[k] > 0.02) { L0 = k; break; }
  for (const p of HBP) {
    let a = al[p.L]; if (sh) { if (p.L === 3) a = !sh.org || sh.org.includes(p.g) ? 1 : 0; else if (p.L === 1) { if (sh.keep && sh.mus.includes(p.g)) a = Math.max(a, al[2]); else if ((sh.mus && !sh.mus.includes(p.g)) || (sh.hide && sh.hide.includes(p.g))) a = 0; } if (sh.soft && sh.soft[p.g] && a > 0) a = sh.soft[p.g]; }
    if (p.soft && a > 0 && !(sh && sh.org && sh.org.includes(p.g))) a *= p.soft; if (a < 0.02 || (onlySkin && p.L)) continue;
    const act = W.act[p.id] != null ? W.act[p.id] : W.act[p.g] || 0; let dyn = (p.dyn === 'br' && W.P.br != null) || (p.dyn === 'hb' && (W.P.at != null || W.P.ve != null)) || act > 0.02; if (!dyn && moved) for (const k of hbBonesOf(p)) if (moved[k]) { dyn = true; break; }
    let e;
    if (dyn) { e = r.dyn[p.id] || (r.dyn[p.id] = {}); if (e.key !== r.key || e.lod !== lod || !e.m) { e.m = bgBuild(p, C, lod, act); e.key = r.key; e.lod = lod; e.live = 1; } }
    else { e = hbRest(p.id, lod); if (!e) { r.more = 1; continue; } if (e.lod !== lod) r.more = 1; }
    const c = HB.ctr[p.id] || [0, 100, 0], k = b.sp * (p.L === 3 ? 1 : p.L === 2 ? 0.9 : 1.1), sx = p.L === 3 ? 2.2 : p.L === 2 ? 0.75 : 0.95, sz = p.L === 3 ? 2.6 : p.L === 2 ? 1.1 : 1.7, u = offs[p.id];
    const off = p.L === 0 ? [0, 0, 0] : [c[0] * sx * k + (u ? u[0] : 0), (c[1] - 100) * 0.3 * k + (u ? u[1] : 0), c[2] * sz * k + (u ? u[2] : 0)];
    const tint = act > 0.02 ? [1, 0.55, 0.12, 0.5 * Math.min(1, act)] : act < -0.02 ? [0.32, 0.55, 0.92, 0.42 * Math.min(1, -act)] : b.sel === p.g && (!b.selp || b.selp === p.id || p.L === 0) && p.L ? [1, 0.93, 0.6, 0.34] : null;
    list.push({ id: p.id, L: p.L, e, a, half: b.half && p.L === L0 ? 1 : 0, tint, off });
  }
  return list;
}
function hbViewOf(r, w, h) { const b = r.b; return { w, h, yaw: b.yaw, pitch: b.pitch, zoom: b.zoom / (1 + 0.45 * b.sp), cy: b.cy }; }
function hbPaintGL(r, list, w, h) {
  const gl = hbGL(); if (!gl) return false; const cv = HB.cv; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const f = bgView(hbViewOf(r, w, h)), R = f.R, u = HB.u; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(HB.p); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniformMatrix3fv(u.uR, false, [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]); gl.uniform3f(u.uT, 0, r.b.cy, 0); gl.uniform4f(u.uS, 2 * f.k / w, 2 * f.k / h, 0, 0);
  for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i); let tris = 0;
  const draw = (o, a) => { const e = o.e; hbUp(gl, e, e.live); gl.bindBuffer(gl.ARRAY_BUFFER, e.vb); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e.ib); gl.uniform3f(u.uO, o.off[0], o.off[1], o.off[2]); const t = o.tint || [0, 0, 0, 0]; gl.uniform4f(u.uC, t[0], t[1], t[2], t[3]); gl.uniform2f(u.uA, a, o.half); gl.drawElements(gl.TRIANGLES, e.n, gl.UNSIGNED_SHORT, 0); tris += e.n / 3; };
  gl.disable(gl.BLEND); gl.depthFunc(gl.LESS); for (const o of list) if (o.a >= 0.99) draw(o, 1);
  /* what is half seen: first only its depth, then its colour once, so a layer never shows through itself */
  const soft = list.filter((o) => o.a < 0.99).sort((p, q) => q.L - p.L); let i = 0;
  while (i < soft.length) { let j = i; while (j < soft.length && soft[j].L === soft[i].L && Math.abs(soft[j].a - soft[i].a) < 0.01) j++; gl.disable(gl.BLEND); gl.colorMask(false, false, false, false); gl.depthFunc(gl.LESS); for (let k = i; k < j; k++) draw(soft[k], 1); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.depthFunc(gl.LEQUAL); for (let k = i; k < j; k++) draw(soft[k], soft[k].a); i = j; }
  gl.disable(gl.BLEND); gl.depthFunc(gl.LESS); HB.stat.tris = tris; HB.stat.parts = list.length; return true;
}
/* without WebGL: a plain picture worked out here, small, and only when something changed */
function hbPaintSoft(r, list, c, w, h) {
  const k = Math.min(1, 300 / w), W2 = Math.max(60, Math.round(w * k)), H2 = Math.max(80, Math.round(h * k)), px = bgRaster(list.map((o) => ({ m: o.e.m, a: o.a, off: o.off, half: o.half ? -1 : 0, tint: o.tint ? [o.tint[0] * 255, o.tint[1] * 255, o.tint[2] * 255, o.tint[3]] : null })), hbViewOf(r, W2, H2));
  const t = HB.soft || (HB.soft = document.createElement('canvas')); t.width = W2; t.height = H2; t.getContext('2d').putImageData(new ImageData(px, W2, H2), 0, 0); c.imageSmoothingEnabled = true; c.drawImage(t, 0, 0, w, h); HB.stat.soft++;
}
const hbPaper = () => { const pg = S.page && S.page.paper; return pg === 'board' || darkBg(curBg()); };
/* a way things go, as points on the picture */
function hbWay(r, key, f, mir) { const P = key === 'gut' ? hbGut() : BF_FLOW[key], M = r.ctx.M, g = mir ? -1 : 1; return P.map((p) => { const q = f(bgAt(M[mir ? bgBone(p[3], true) : p[3]], [p[0] * g, p[1], p[2]])); return [q[0], q[1], p[4] ? 1 : 0]; }); }
function hbGut() {
  if (HB.gut) return HB.gut; const P = [[0, 152.6, 5.6, 'hed'], [0, 152.4, 1, 'hed']], cut = [2];
  for (const id of ['eso', 'stomach', 'duo', 'sint', 'colon', 'rectum']) { const pts = HBI[id].prims({})[0].pts; for (const p of pts) P.push([p[0], p[1], p[2], p[5] || 'pel']); cut.push(P.length); }
  let L = 0; const at = [0]; for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); at.push(L); }
  /* each stretch of the way has its share of the time (BF_STEPS.gut), however long it is on the picture */
  HB.gutAt = [0].concat(cut.map((i) => at[Math.min(i, P.length) - 1] / L)); HB.gutAt[7] = 1; return (HB.gut = P);
}
function hbGutS(u) { hbGut(); const T = BF_STEPS.gut, A = HB.gutAt; for (let i = 0; i < T.length; i++) if (u < T[i][1] || i === T.length - 1) return A[i] + (A[i + 1] - A[i]) * bgClamp((u - T[i][0]) / (T[i][1] - T[i][0]), 0, 1); return 1; }
function hbAlong(P, s) { let L = 0; const at = [0]; for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); at.push(L); } const d = bgClamp(s, 0, 1) * L; let i = 1; while (i < P.length - 1 && at[i] < d) i++; const t = (d - at[i - 1]) / ((at[i] - at[i - 1]) || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t, P[i - 1][2]]; }
/* the steps of the kind of work that are told one after another: which one now */
function hbStep(r) { const w = r.b.work; if (!w) return null; const S2 = BF_STEPS[w]; if (!S2) return null; const u = w === 'gut' ? ((r.t / 26) % 1) : w === 'kidney' ? ((r.t / 9) % 1) : r.now.ph; for (const s of S2) if (u >= s[0] && u < s[1]) return s; return S2[S2.length - 1]; }
/* on top of the picture: blood, food, urine and nerve signals on their way; the name of what was touched, beside it */
function hbOver(r, c, w, h, list) {
  const f = bgView(hbViewOf(r, w, h)), b = r.b, k = w / HB_W * Math.min(2.2, +r.mk || 1), dk = hbPaper(), dot = (p, col, rad) => { c.beginPath(); c.arc(p[0], p[1], rad * k, 0, 6.2832); c.fillStyle = col; c.fill(); c.lineWidth = 1.2 * k; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.stroke(); };
  if (b.work === 'heart') {
    const P = hbWay(r, 'heart', f), u = r.now.ph, n = Math.floor(r.t / 1.6), e = bgClamp((u - 0.16) / 0.4, 0, 1), go = e * e * (3 - 2 * e);
    for (let i = 0; i < 9; i++) { const s = ((i + go) / 9) % 1, p = hbAlong(P, s); dot(p, p[2] ? '#E0282E' : '#2F62D8', 4.2); }
    c.font = '600 ' + Math.round(12.5 * k) + 'px ' + (getComputedStyle(document.body).getPropertyValue('--ui') || 'sans-serif'); c.textBaseline = 'middle';
    BF_ROOMS.forEach((m, i) => { const p = f(bgAt(r.ctx.M.che, m)), t = hbT([m[3], m[4]]), tw = c.measureText(t).width, left = i % 2 === 0, x = left ? Math.max(4 * k, p[0] - 74 * k - tw) : Math.min(w - tw - 4 * k, p[0] + 74 * k), y = p[1] + (i < 2 ? -30 : 34) * k; hbTag(c, t, x, y, tw, k, dk, [p[0], p[1]], left); });
    void n;
  } else if (b.work === 'gut') { const P = hbWay(r, 'gut', f); dot(hbAlong(P, hbGutS((r.t / 26) % 1)), '#8A5A2B', 5.2); }
  else if (b.work === 'kidney') { for (const mir of [false, true]) { const P = hbWay(r, 'kidney', f, mir); for (let i = 0; i < 4; i++) { const s = ((r.t / 9) + i / 4) % 1, p = hbAlong(P, s); dot(p, p[2] ? '#E2B21C' : '#E0282E', 3.6); } } }
  else if (b.work === 'reflex') {
    const P = hbWay(r, 'reflex', f), u = r.now.ph, up = P.slice(1, 7), down = P.slice(6);
    if (u < 0.1) { const p = P[0], d = (1 - u / 0.08) * 16 * k; c.strokeStyle = dk ? '#EEF1F5' : '#3B4350'; c.lineWidth = 3 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(p[0] + 6 * k + d, p[1]); c.lineTo(p[0] + 30 * k + d, p[1] - 12 * k); c.stroke(); dot([p[0] + 6 * k + Math.max(0, d), p[1]], '#6B7686', 5); }
    else if (u < 0.2) dot(hbAlong(up, (u - 0.08) / 0.12), '#2F62D8', 4.6); else if (u < 0.33) dot(hbAlong(down, (u - 0.2) / 0.13), '#F07A12', 4.6);
  }
  /* the name, beside the part and never on it */
  if (b.sel && !r.held) {
    const o = list.find((x) => x.id === b.selp) || list.find((x) => HBI[x.id].g === b.sel); if (!o) return; const m = o.e.m; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < m.p.length; i += 3) { const q = f([m.p[i] + o.off[0], m.p[i + 1] + o.off[1], m.p[i + 2] + o.off[2]]); if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    c.font = '700 ' + Math.round(14.5 * k) + 'px ' + (getComputedStyle(document.body).getPropertyValue('--ui') || 'sans-serif'); c.textBaseline = 'middle'; const t = hbT(BF[b.sel]), tw = c.measureText(t).width, pad = 16 * k, cy = bgClamp((y0 + y1) / 2, 14 * k, h - 14 * k);
    let x, left; if (x1 + pad + tw + 8 * k <= w) { x = x1 + pad; left = false; } else if (x0 - pad - tw - 8 * k >= 0) { x = x0 - pad - tw; left = true; } else { /* no room at either side: above it, or under it */ const yy = y0 - 16 * k > 12 * k ? y0 - 16 * k : Math.min(h - 12 * k, y1 + 16 * k); hbTag(c, t, bgClamp((x0 + x1) / 2 - tw / 2, 4 * k, w - tw - 4 * k), yy, tw, k, dk, null, false); r.tag = [bgClamp((x0 + x1) / 2 - tw / 2, 4 * k, w - tw - 4 * k), yy, tw, [x0, y0, x1, y1], w]; return; }
    hbTag(c, t, x, cy, tw, k, dk, [left ? x0 : x1, cy], left); r.tag = [x, cy, tw, [x0, y0, x1, y1], w];
  } else r.tag = null;
}
function hbTag(c, t, x, y, tw, k, dk, to, left) {
  if (to) { c.strokeStyle = dk ? 'rgba(20,26,34,0.9)' : 'rgba(255,255,255,0.95)'; c.lineWidth = 3.4 * k; c.beginPath(); c.moveTo(left ? x + tw + 4 * k : x - 4 * k, y); c.lineTo(to[0], to[1]); c.stroke(); c.strokeStyle = dk ? '#EEF1F5' : '#2B3440'; c.lineWidth = 1.3 * k; c.stroke(); }
  c.lineJoin = 'round'; c.lineWidth = 4 * k; c.strokeStyle = dk ? 'rgba(20,26,34,0.92)' : 'rgba(255,255,255,0.96)'; c.strokeText(t, x, y); c.fillStyle = dk ? '#F2F4F7' : '#1B222C'; c.fillText(t, x, y);
}
function hbDraw(r) {
  const cv = r.cv; if (!cv || !cv.isConnected) return; const t0 = performance.now(), w0 = cv.clientWidth || r.bw || HB_W, sc = Math.max(0.1, (S.base || 1) * (S.zoom || 1)), dpr = Math.min(3, (window.devicePixelRatio || 1) * Math.max(1, sc), Math.sqrt(1.7e6 / (w0 * w0 * HB_H / HB_W))) * (r.fast && !HB.no ? 0.8 : 1), w = Math.max(40, Math.round(w0 * dpr)), h = Math.round(w * HB_H / HB_W);
  /* the moment: the pose, which bones moved, and a key that says when a moving part has to be built again */
  const W = hbNow(r.b, r.t); r.now = W; const key = r.b.work ? JSON.stringify([W.q, W.P, W.act]) : ''; if (key !== r.key || !r.ctx) { r.key = key; r.ctx = bgCtx(W.q, W.P); r.moved = null; if (r.b.work) { const mv = {}; let any = false; for (const k in r.ctx.M) { const A = r.ctx.M[k], B = HB_M0[k]; for (let i = 0; i < 12; i++) if (Math.abs(A[i] - B[i]) > 1e-6) { mv[k] = 1; any = true; break; } } r.moved = any ? mv : null; } }
  const mk = String(Math.round(bgClamp(1 / sc, 1, 3) * 20) / 20); if (r.mk !== mk && r.el) { r.mk = mk; r.el.style.setProperty('--hk', mk); hbPlace(r); }
  r.more = 0; HB.left = r.fast ? 5000 : 9000; const list = hbScene(r); r.list = list;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
  if (hbPaintGL(r, list, w, h)) c.drawImage(HB.cv, 0, 0); else hbPaintSoft(r, list, c, w, h);
  hbOver(r, c, w, h, list); if (r.still) { r.still.remove(); r.still = null; }
  
  const st = hbStep(r); if (st !== r.step) { r.step = st; hbInfo(r); }
  r.dirty = r.more ? 1 : 0; const ms = performance.now() - t0; HB.stat.ms = HB.stat.frames ? HB.stat.ms * 0.9 + ms * 0.1 : ms; HB.stat.frames++; HB.stat.last = ms; if (ms > (HB.stat.max || 0)) HB.stat.max = ms;
}
/* where the page is small on the screen (a phone) the controls and the words are as wide as they need, inside the page */
function hbPlace(r) { const it = findItem(r.id); if (!it) return; const z = Math.max(0.1, (S.base || 1) * (S.zoom || 1)); if (hbDock(r, z < 0.62)) return; const k = bgClamp(1 / z, 1, 3), w = Math.max(it.w, Math.min((window.innerWidth - 24) / z, 380 * k, W - 8)), left = bgClamp(it.x + (it.w - w) / 2, 4, Math.max(4, W - w - 4)) - it.x; for (const el of [r.strip, r.info]) if (el) { el.style.width = Math.round(w) + 'px'; el.style.marginLeft = Math.round(left) + 'px'; }
  /* under the picture when the page has room there, else above it, else over its lower end */
  const u = r.under; if (u && r.el) { const h = u.offsetHeight, bh = r.el.offsetHeight, low = it.y + bh + h > H - 4; u.classList.toggle('up', low && it.y - h > 4); } }
/* where the page is shown small (a phone), what comes under the picture lies at the foot of the screen instead: above the bar of the page number, at most two fifths of the screen, rolling inside. It comes at a touch of the box and goes after a while, at a touch elsewhere and when the pen comes down */
function hbDock(r, on) {
  const u = r.under; if (!u) return false;
  if (!on) { if (r.dock) { r.el.appendChild(u); r.dock.remove(); r.dock = null; } return false; }
  if (!r.dock) { const k = document.createElement('div'); k.className = 'hbbox hbdock no-ink'; k.hidden = !(r.strip && !r.strip.hidden); k.appendChild(u); document.body.appendChild(k); r.dock = k; for (const el of [r.strip, r.info]) if (el) { el.style.width = ''; el.style.marginLeft = ''; } u.classList.remove('up'); hbDockEars(); }
  const nav = document.querySelector('.pagenav'), n = nav && nav.offsetParent ? nav.getBoundingClientRect() : null, tk = document.getElementById('palTalk'), k = tk && tk.offsetHeight ? tk.getBoundingClientRect() : null, q = k && k.top > window.innerHeight * 0.6 && (!n || k.top < n.top) ? k : n; r.dock.style.bottom = Math.round(q ? Math.max(8, window.innerHeight - q.top + 6) : 8) + 'px';
  return true;
}
document.addEventListener('burin-talk', () => { for (const r of HBR.values()) if (r.dock && !r.dock.hidden && r.el && r.el.isConnected) hbPlace(r); });
/* the picture stays in sight above the controls */
function hbSee(r) { requestAnimationFrame(() => { if (r.dock && !r.dock.hidden && r.cv && r.cv.isConnected && !offView(r.cv)) dockSee(r.cv, r.dock); }); }
function hbDockOff(r, pen) { if (r.dock) { if (!r.dock.hidden) dockGone(pen); r.dock.hidden = true; } if (r.strip) r.strip.hidden = true; clearTimeout(r.sleep); }
function hbDockEars() {
  if (HB.ears) return; HB.ears = 1;
  document.addEventListener('pointerdown', (e) => { for (const r of HBR.values()) { if (!r.dock) continue; if (!r.el || !r.el.isConnected) { r.dock.remove(); r.dock = null; continue; } if (r.dock.hidden) continue; const t = e.target; if (r.dock.contains(t)) continue; if (e.pointerType === 'pen' || !r.el.contains(t)) hbDockOff(r, e.pointerType === 'pen'); } }, true);
}
function hbRedraw() { for (const r of HBR.values()) if (r.cv && r.cv.isConnected) { r.dirty = 1; } hbWake(); }
function hbWake() { if (!HB.raf) { HB.last = 0; HB.raf = requestAnimationFrame(hbTick); } }
function hbTick(ts) {
  HB.raf = 0; const dt = HB.last ? Math.min(0.05, (ts - HB.last) / 1000) : 1 / 60; HB.last = ts; let any = false;
  /* writing or moving the page comes first: nothing here is worked out meanwhile */
  const wait = S.penDown > 0 || (typeof flowMoving === 'function' && flowMoving());
  for (const [id, r] of HBR) {
    if (!r.cv || !r.cv.isConnected) { if (!findItem(id)) HBR.delete(id); continue; }
    const runs = !!r.b.work && r.b.run !== 0 && !r.frozen && !(HB.no && !window.__hbSoftRun), moving = runs || !!r.ease || !!r.held; if (!moving && !r.dirty) continue;
    if ((wait && !r.held) || offView(r.cv)) { any = true; continue; }
    if (runs) r.t += dt * (r.slow || 1);
    if (r.ease) { const e = r.ease; e.t = Math.min(1, e.t + dt / 0.45); const q = e.t * e.t * (3 - 2 * e.t); for (const k in e.to) r.b[k] = e.t === 1 ? e.to[k] : e.from[k] + (e.to[k] - e.from[k]) * q; if (e.t === 1) { r.ease = null; hbOut(r); } }
    const fast = runs || !!r.held || !!r.ease; if (fast !== r.fast) { r.fast = fast; r.dirty = 1; }
    hbDraw(r); if (runs || r.ease || r.held || r.dirty) any = true;
  }
  if (any) HB.raf = requestAnimationFrame(hbTick); else HB.last = 0;
}
function hbGo(r) { r.dirty = 1; hbWake(); }

/* ===== 4. the box on the page ===== */
function hbCss() {
  if ($('#hbCss')) return; const s = document.createElement('style'); s.id = 'hbCss';
  s.textContent = '.item.hbbox{padding:0;font-family:var(--ui);line-height:1.35;background:transparent;border-color:transparent;box-shadow:none}.hbbox .hbw{position:relative}.hbbox .hbu{position:absolute;left:0;top:100%;z-index:2}.hbbox .hbu.up{top:auto;bottom:100%}.hbbox canvas{display:block;width:100%;height:auto;touch-action:none}.hbbox .hbst{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}.hbbox .hbst svg{width:100%;height:100%;display:block}'
    + '.hbbox .hbs,.hbbox .hbi{--k:var(--hk,1);box-sizing:border-box;margin-top:calc(4px*var(--k));padding:calc(6px*var(--k)) calc(10px*var(--k));border-radius:calc(14px*var(--k));background:rgba(246,248,251,0.96);color:#1B222C;font-size:calc(15.5px*var(--k))}.darkpaper .hbbox .hbs,.darkpaper .hbbox .hbi{background:rgba(24,33,45,0.94);color:#EEF1F5}'
    + '.hbbox .hbs{display:flex;flex-wrap:wrap;align-items:center;gap:calc(4px*var(--k)) calc(10px*var(--k))}.hbbox .hbs[hidden],.hbbox .hbi[hidden]{display:none}.hbbox .hbs button,.hbbox .hbi button{font:600 calc(15px*var(--k))/1.2 var(--ui);min-height:calc(44px*var(--k));min-width:calc(44px*var(--k));padding:0 calc(12px*var(--k));border-radius:calc(12px*var(--k));border:1.5px solid rgba(90,105,130,0.4);background:transparent;color:inherit;cursor:pointer;touch-action:manipulation;white-space:nowrap}'
    + '.hbbox .hbs button[aria-pressed="true"],.hbbox .hbi .hbgo{background:#2F4BB8;border-color:#2F4BB8;color:#FFFFFF}.hbbox .hbs label{display:flex;align-items:center;gap:calc(8px*var(--k));flex:1 1 calc(170px*var(--k));min-width:0;white-space:nowrap}.hbbox .hbs input{flex:1 1 calc(70px*var(--k));min-width:calc(56px*var(--k));height:calc(44px*var(--k));margin:0;accent-color:#2F4BB8;touch-action:none}.hbbox .hbs output{font-weight:700;min-width:calc(88px*var(--k))}'
    + '.hbbox .hbs select{font:600 calc(15px*var(--k))/1.2 var(--ui);min-height:calc(44px*var(--k));flex:1 1 calc(150px*var(--k));min-width:0;border-radius:calc(12px*var(--k));border:1.5px solid rgba(90,105,130,0.4);background:transparent;color:inherit;padding:0 calc(8px*var(--k))}.hbbox .hbs select option{color:#1B222C}.hbbox .hbs .hbpl{padding:0}.hbbox .hbs .hbpl svg{width:calc(26px*var(--k));height:calc(26px*var(--k));display:block;margin:auto}'
    + '.hbbox .hbi b{font-size:calc(17px*var(--k))}.hbbox .hbi i{opacity:0.75;margin-left:calc(8px*var(--k));font-size:calc(14px*var(--k))}.hbbox .hbi p{margin:calc(3px*var(--k)) 0}.hbbox .hbi .nw{white-space:nowrap}.hbbox .hbi .hbk{display:inline-block;width:calc(12px*var(--k));height:calc(12px*var(--k));border-radius:50%;margin:0 calc(5px*var(--k)) 0 calc(10px*var(--k));vertical-align:baseline}.hbbox .hbi .hbgo{margin-top:calc(4px*var(--k))}.hbbox .hbi small{opacity:0.8;font-size:calc(13.5px*var(--k))}'
    + '.hbdock{--hk:1;position:fixed;left:8px;right:8px;z-index:6;max-height:calc(40*var(--vh,1vh));overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;font-family:var(--ui);line-height:1.35;border-radius:16px;box-shadow:0 6px 24px rgba(10,14,20,0.28);background:var(--surface);color:var(--fg)}.hbdock[hidden]{display:none}.hbdock .hbu{position:static}.hbdock .hbs,.hbdock .hbi{margin-top:0;background:transparent;border-radius:0;color:var(--fg)}body.present .hbdock,body.showscr .hbdock{display:none}'
    + 'body.present .hbbox .hbs,body.showscr .hbbox .hbs{display:none}#bodyPick .simpick canvas{aspect-ratio:7/5;object-fit:contain}'; document.head.appendChild(s);
}
/* words in a line that breaks only at its spaces; a number stays with the word after it */
function hbWords(el, s) { el.textContent = ''; String(s).replace(/(\d) (?=\S)/g, '$1\u00A0').split(' ').forEach((w, i) => { if (i) el.appendChild(document.createTextNode(' ')); const n = document.createElement('span'); if (w.length <= 26) n.className = 'nw'; n.textContent = w; el.appendChild(n); }); }
/* under the picture: the name of what was touched with what it does, and what the work shown is doing now */
function hbInfo(r) {
  const el = r.info; if (!el) return; const b = r.b; el.textContent = ''; if (!b.sel && !b.work) { el.hidden = true; return; } el.hidden = false;
  if (b.sel) {
    const F = BF[b.sel], h = document.createElement('div'), n = document.createElement('b'), la = document.createElement('i'), p = document.createElement('p'); n.textContent = hbT(F); la.textContent = F[2] + (UI_LANG === 'th' && F[1].toLowerCase() !== F[2].toLowerCase() ? ', ' + F[1] : ''); h.append(n, la); hbWords(p, tr(F[3], F[4])); el.append(h, p);
    if (F[5] && F[5] !== b.work && !r.ro) { const g = document.createElement('button'); g.type = 'button'; g.className = 'hbgo'; g.textContent = 'ให้ดูการทำงาน'; g.onclick = () => hbSet(r, { work: F[5] }); el.appendChild(g); }
  }
  if (b.work) {
    const Wk = BF_WORK[b.work], p = document.createElement('p'), st = r.step; if (b.sel) p.style.borderTop = '1px solid rgba(120,130,150,0.35)', p.style.paddingTop = '4px';
    const n = document.createElement('b'); n.textContent = hbT(Wk) + ' '; p.appendChild(n); const sp = document.createElement('span'); hbWords(sp, st ? tr(st[2], st[3]) : tr(Wk[3], Wk[4])); p.appendChild(sp); el.appendChild(p);
    if (BG_JOINTS[b.work] || b.work === 'walk') { const q = document.createElement('small'); for (const [col, t] of [['#F58A1F', 'กำลังหดสั้น'], ['#5C8CEB', 'กำลังคลายยาว']]) { if (b.work === 'walk' && col === '#5C8CEB') continue; const d = document.createElement('span'); d.className = 'hbk'; d.style.background = col; const x = document.createElement('span'); x.className = 'nw'; x.textContent = b.work === 'walk' ? 'กำลังทำงาน' : t; q.append(d, x); } el.appendChild(q); }
    if (HB.no) { const q = document.createElement('small'); q.style.display = 'block'; q.textContent = 'เครื่องนี้แสดงเป็นภาพนิ่ง'; el.appendChild(q); }
  }
  hbPlace(r); hbSee(r);
}
/* the sliders and buttons show what the box has now */
function hbOut(r) {
  const o = r.out; if (!o) return; const b = r.b; if (o.peel && document.activeElement !== o.peel) o.peel.value = b.peel; if (o.name) o.name.textContent = hbT(HB_LAYN[Math.round(b.peel)]); if (o.half) o.half.setAttribute('aria-pressed', b.half ? 'true' : 'false');
  if (o.sp && document.activeElement !== o.sp) o.sp.value = b.sp; if (o.join) o.join.hidden = !(b.sp > 0.001 || b.off); if (o.work) o.work.value = b.work || ''; if (o.play) { const on = !!b.work && b.run !== 0; o.play.hidden = !b.work; o.play.setAttribute('aria-label', on ? 'หยุด' : 'เล่น'); o.play.title = on ? 'หยุด' : 'เล่น'; o.play.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true">' + (on ? '<rect x="5" y="4" width="3.6" height="12" rx="1" fill="currentColor"/><rect x="11.4" y="4" width="3.6" height="12" rx="1" fill="currentColor"/>' : '<path d="M6 3.6l10.4 6.4L6 16.4z" fill="currentColor"/>') + '</svg>'; }
}
/* a change asked for by a button, the companion or a tap: the view glides there, and it is one step of undo */
function hbSet(r, ch, quiet) {
  const b = r.b, to = {};
  if (ch.work !== undefined && ch.work !== (b.work || '')) { if (ch.work) { b.work = ch.work; delete b.run; r.t = 0; const v = BF_WORK[ch.work][2]; to.peel = v[0]; to.yaw = v[1]; to.zoom = v[2]; to.cy = v[3]; to.pitch = 0; to.sp = 0; delete b.off; delete b.half; if (b.sel && ch.sel === undefined && !hbSeen(ch.work, b.sel, v[0])) { delete b.sel; delete b.selp; } } else { delete b.work; delete b.run; to.zoom = 1; to.cy = 86; } r.key = null; r.step = undefined; }
  if (ch.run !== undefined) { if (ch.run) delete b.run; else b.run = 0; }
  for (const k of ['peel', 'yaw', 'pitch', 'zoom', 'cy', 'sp']) if (ch[k] !== undefined) to[k] = ch[k];
  if (ch.half !== undefined) { if (ch.half) b.half = 1; else delete b.half; } if (ch.off === null) delete b.off;
  if (ch.sel !== undefined) { if (ch.sel) { b.sel = ch.sel; if (ch.selp) b.selp = ch.selp; else delete b.selp; } else { delete b.sel; delete b.selp; } }
  if (to.yaw != null) { let d = ((to.yaw - b.yaw) % 360 + 540) % 360 - 180; to.yaw = b.yaw + d; }
  const from = {}; let any = false; for (const k in to) { from[k] = b[k]; if (Math.abs(to[k] - b[k]) > 1e-4) any = true; }
  if (any && ch.now) { Object.assign(b, to); r.ease = null; } else if (any) { r.ease = { t: 0, from, to }; }
  /* what is kept is where it will come to rest */
  const keep = r.b; r.b = Object.assign({}, b, to); hbKeep(r, quiet); r.b = keep; hbOut(r); hbInfo(r); hbGo(r);
}
/* is a group in the picture of a work, at the layer the work shows */
function hbSeen(work, g, peel) {
  const sh = HB_SHOW[work], al = hbAlpha({ peel });
  for (const p of HBP) { if (p.g !== g) continue; let a = al[p.L]; if (sh) { if (p.L === 3) a = !sh.org || sh.org.includes(p.g) ? 1 : 0; else if (p.L === 1) { if (sh.keep && sh.mus.includes(p.g)) a = Math.max(a, al[2]); else if ((sh.mus && !sh.mus.includes(p.g)) || (sh.hide && sh.hide.includes(p.g))) a = 0; } } if (a > 0.3) return true; }
  return false;
}
function hbStrip(d, it, r) {
  const s = document.createElement('div'); s.className = 'hbs no-ink'; s.hidden = true; for (const e of ['pointerdown', 'pointerup']) s.addEventListener(e, (x) => { x.stopPropagation(); hbAwake(r); }); r.out = {}; r.strip = s;
  const range = (name, min, max, step, val, on, done) => { const l = document.createElement('label'), n = document.createElement('span'), g = document.createElement('input'); n.textContent = name; g.type = 'range'; g.min = min; g.max = max; g.step = step; g.value = val; g.setAttribute('aria-label', name); g.oninput = () => { r.ease = null; on(+g.value); r.held2 = 1; hbOut(r); hbGo(r); hbAwake(r); }; g.onchange = () => { r.held2 = 0; done(); }; l.append(n, g); s.appendChild(l); return [l, g]; };
  const [l1, g1] = range('ลอกชั้น', 0, 3, 0.01, r.b.peel, (v) => { r.b.peel = v; }, () => hbKeep(r)); r.out.peel = g1; const o = document.createElement('output'); l1.appendChild(o); r.out.name = o;
  const hb = document.createElement('button'); hb.type = 'button'; hb.textContent = 'ครึ่งซีก'; hb.onclick = () => hbSet(r, { half: !r.b.half }); s.appendChild(hb); r.out.half = hb;
  const [, g2] = range('แยกชิ้น', 0, 1, 0.01, r.b.sp, (v) => { r.b.sp = v; }, () => hbKeep(r)); r.out.sp = g2;
  const jb = document.createElement('button'); jb.type = 'button'; jb.textContent = 'ประกอบ'; jb.onclick = () => hbSet(r, { sp: 0, off: null }); s.appendChild(jb); r.out.join = jb;
  const sel = document.createElement('select'); sel.setAttribute('aria-label', 'การทำงาน'); const o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'เลือกการทำงาน'; sel.appendChild(o0); for (const k in BF_WORK) { const x = document.createElement('option'); x.value = k; x.textContent = hbT(BF_WORK[k]); sel.appendChild(x); } sel.onchange = () => hbSet(r, { work: sel.value }); s.appendChild(sel); r.out.work = sel;
  const pb = document.createElement('button'); pb.type = 'button'; pb.className = 'hbpl'; pb.onclick = () => hbSet(r, { run: r.b.run === 0 }, true); s.appendChild(pb); r.out.play = pb;
  d.appendChild(s);
}
/* the controls come at a touch and go a while after the last one */
function hbAwake(r) { if (!r.strip && !r.dock) return; let ch = false; if (r.strip && r.strip.hidden) { r.strip.hidden = false; ch = true; } if (r.dock && r.dock.hidden) { r.dock.hidden = false; ch = true; } if (ch) hbPlace(r); if (r.dock) hbSee(r); clearTimeout(r.sleep); r.sleep = setTimeout(() => { if (r.dock && (!r.el || !r.el.isConnected)) { r.dock.remove(); r.dock = null; return; } if (r.strip && r.strip.contains(document.activeElement) && r.strip.offsetParent) { hbAwake(r); return; } hbDockOff(r); }, 7000); }
/* what of the body is under a point of the picture (in the picture's own 420 by 600): the nearest part there, or null */
function hbHit(r, x, y) {
  const list = r.list || [], f = bgView(hbViewOf(r, HB_W, HB_H)); let best = null;
  for (const o of list) {
    if (o.a < 0.25) continue; const m = o.e.m, n = m.p.length / 3, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) { const q = f([m.p[i * 3] + o.off[0], m.p[i * 3 + 1] + o.off[1], m.p[i * 3 + 2] + o.off[2]]); sx[i] = q[0]; sy[i] = q[1]; sz[i] = q[2]; if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    if (x < x0 - 3 || x > x1 + 3 || y < y0 - 3 || y > y1 + 3) continue; const I = m.i, pad = HBI[o.id].L === 3 && n < 200 ? 2.5 : 0;
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k], b = I[k + 1], c = I[k + 2]; if (o.half && m.p[a * 3] + m.p[b * 3] + m.p[c * 3] > 0) continue; const ar = (sx[b] - sx[a]) * (sy[c] - sy[a]) - (sx[c] - sx[a]) * (sy[b] - sy[a]); if (Math.abs(ar) < 1e-6) continue;
      const w0 = ((sx[b] - x) * (sy[c] - y) - (sx[c] - x) * (sy[b] - y)) / ar, w1 = ((sx[c] - x) * (sy[a] - y) - (sx[a] - x) * (sy[c] - y)) / ar, w2 = 1 - w0 - w1, e = -pad / Math.sqrt(Math.abs(ar) + 1); if (w0 < e || w1 < e || w2 < e) continue;
      const z = w0 * sz[a] + w1 * sz[b] + w2 * sz[c] + (o.a < 0.99 ? -0.01 : 0); if (!best || z > best.z) best = { id: o.id, z, L: HBI[o.id].L };
    }
  }
  return best;
}
/* fingers and the mouse turn it, lift a part out and tap for a name; the pen always writes */
function hbBind(d, cv, it, r) {
  const at = (e) => { const q = cv.getBoundingClientRect(); return [(e.clientX - q.left) * HB_W / (q.width || 1), (e.clientY - q.top) * HB_H / (q.height || 1)]; };
  const can = (e) => !(S.present || S.show || it.still || e.pointerType === 'pen' || S.tool === 'lasso' || (S.sel && S.sel.items.includes(it.id)) || (e.pointerType === 'touch' && S.penDown > 0) || e.button);
  d._hot = () => false; const P = new Map();
  cv.addEventListener('pointerdown', (e) => {
    if (!can(e)) return; const [x, y] = at(e);
    if (P.size === 1 && e.pointerType === 'touch') { /* a second finger: closer and farther, up and down */ e.stopPropagation(); e.preventDefault(); P.set(e.pointerId, [x, y]); const h = r.held; if (h) { h.k = 'pinch'; clearTimeout(h.tm); const A = [...P.values()]; h.d0 = Math.hypot(A[0][0] - A[1][0], A[0][1] - A[1][1]) || 1; h.z0 = r.b.zoom; h.my = (A[0][1] + A[1][1]) / 2; h.cy0 = r.b.cy; h.moved = 1; } try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* fine */ } return; }
    if (P.size) return; const hit = hbHit(r, x, y); if (!hit) { if (r.b.sel && hbMine(it)) hbSet(r, { sel: '' }, true); return; }
    e.stopPropagation(); e.preventDefault(); P.set(e.pointerId, [x, y]); r.ease = null; hbAwake(r); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* fine */ }
    const h = { k: 'turn', id: hit.id, x, y, yaw: r.b.yaw, pitch: r.b.pitch, t: performance.now(), moved: 0 }; r.held = h;
    if (hit.L && hbMine(it)) h.tm = setTimeout(() => { if (r.held === h && !h.moved) { h.k = 'lift'; h.o0 = ((r.b.off || {})[h.id] || [0, 0, 0]).slice(); /* the name shown is the lifted part's, never an earlier one's */ const p = HBI[h.id]; r.b.sel = p.g; r.b.selp = h.id; hbInfo(r); hbGo(r); } }, 350);
    hbGo(r);
  });
  cv.addEventListener('pointermove', (e) => {
    const h = r.held; if (!h || !P.has(e.pointerId)) return; e.stopPropagation(); const [x, y] = at(e); P.set(e.pointerId, [x, y]);
    if (h.k === 'pinch') { const A = [...P.values()]; if (A.length < 2) return; const dd = Math.hypot(A[0][0] - A[1][0], A[0][1] - A[1][1]) || 1, f = bgView(hbViewOf(r, HB_W, HB_H)); r.b.zoom = bgClamp(h.z0 * dd / h.d0, 0.7, 6); r.b.cy = bgClamp(h.cy0 + ((A[0][1] + A[1][1]) / 2 - h.my) / f.k, 0, 172); hbGo(r); return; }
    const dx = x - h.x, dy = y - h.y; if (!h.moved && Math.hypot(dx, dy) < 5) return; if (!h.moved) { h.moved = 1; if (h.k === 'turn') clearTimeout(h.tm); }
    if (h.k === 'turn') { r.b.yaw = h.yaw + dx * 0.6; r.b.pitch = bgClamp(h.pitch + dy * 0.35, -70, 70); }
    else { const f = bgView(hbViewOf(r, HB_W, HB_H)), R = f.R, u = dx / f.k, v = -dy / f.k, o = r.b.off || (r.b.off = {}); o[h.id] = [bgClamp(h.o0[0] + R[0] * u + R[3] * v, -90, 90), bgClamp(h.o0[1] + R[4] * v, -90, 90), bgClamp(h.o0[2] + R[2] * u + R[5] * v, -90, 90)]; }
    hbGo(r);
  });
  const up = (e) => {
    if (!P.has(e.pointerId)) return; e.stopPropagation(); P.delete(e.pointerId); const h = r.held; if (!h || P.size) return; clearTimeout(h.tm); r.held = null;
    if (h.k === 'lift') { hbOut(r); hbKeep(r); } else if (!h.moved && e.type === 'pointerup' && performance.now() - h.t < 600) { const p = HBI[h.id]; hbSet(r, r.b.sel === p.g && (r.b.selp === h.id || !p.L) ? { sel: '' } : { sel: p.g, selp: h.id }, true); } else { r.b.yaw = ((r.b.yaw % 360) + 360) % 360; hbKeep(r, true); }
    hbGo(r);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('dblclick', (e) => { if (!can(e) || !hbHit(r, ...at(e))) return; e.stopPropagation(); hbSet(r, { yaw: 0, pitch: 0, zoom: r.b.work ? BF_WORK[r.b.work][2][2] : 1, cy: r.b.work ? BF_WORK[r.b.work][2][3] : 86 }, true); });
  cv.addEventListener('wheel', (e) => { if (!r.strip || r.strip.hidden || S.present || S.show || it.still) return; e.preventDefault(); e.stopPropagation(); r.b.zoom = bgClamp(r.b.zoom * Math.exp(-e.deltaY * 0.0015), 0.7, 6); hbAwake(r); hbGo(r); clearTimeout(r.wk); r.wk = setTimeout(() => hbKeep(r, true), 500); }, { passive: false });
}
/* the live box: called for an item that has body, in place of its still drawing */
function hbBuild(d, it) {
  const b = hbClean(it.body); hbCss(); d.innerHTML = ''; d.classList.add('hbbox', 'live', 'no-ink'); d.classList.remove('modwait'); d.style.minHeight = '';
  const js = JSON.stringify(b); let r = HBR.get(it.id);
  if (r && r.dock) { r.dock.remove(); r.dock = null; }
  if (!r) { r = { id: it.id, b, saved: js, t: 0, dyn: {} }; HBR.set(it.id, r); }
  else if (r.saved !== js) { /* undone, or changed on the presenter's device: it glides there */ const from = {}, to = {}; for (const k of ['peel', 'yaw', 'pitch', 'zoom', 'cy', 'sp']) if (Math.abs(b[k] - r.b[k]) > 1e-4) { from[k] = r.b[k]; to[k] = b[k]; } if (to.yaw != null) to.yaw = from.yaw + (((to.yaw - from.yaw) % 360 + 540) % 360 - 180); if ((b.work || '') !== (r.b.work || '')) { r.t = 0; r.key = null; r.step = undefined; } r.b = Object.assign({}, b, from); r.ease = Object.keys(to).length ? { t: 0, from, to } : null; r.saved = js; }
  r.el = d; r.bw = it.w || HB_W; r.ro = !hbMine(it); r.frozen = !!it.still || !animOn(); r.held = null; r.mk = null; r.ctx = null; r.key = null;
  const wrap = document.createElement('div'); wrap.className = 'hbw'; const cv = document.createElement('canvas'); cv.width = HB_W; cv.height = HB_H; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', it.alt || hbAlt(b)); wrap.appendChild(cv); r.cv = cv;
  /* the still drawing stays under it until the first picture is there */
  const st = document.createElement('div'); st.className = 'hbst'; st.innerHTML = cleanSvg(it.svg) || ''; wrap.appendChild(st); r.still = st; d.appendChild(wrap);
  /* what comes under the picture is laid over the page, so the box is as tall as the picture alone (a box that counted its controls was made smaller by the page on a phone) */
  const un = document.createElement('div'); un.className = 'hbu'; d.appendChild(un); r.under = un;
  r.strip = null; r.out = null; if (!S.present && !S.show && !r.ro && !it.still) hbStrip(un, it, r);
  const info = document.createElement('div'); info.className = 'hbi no-ink'; info.hidden = true; for (const e of ['pointerdown', 'pointerup']) info.addEventListener(e, (x) => x.stopPropagation()); un.appendChild(info); r.info = info;
  hbBind(d, cv, it, r); r.step = undefined; hbOut(r); hbInfo(r); hbPlace(r); hbGo(r);
}

/* ===== 5. choosing one: the sheet of models, the search for commands, the companion ===== */
function hbAdd(key, more) {
  const L = BODY_LIST.find((x) => x[0] === key) || BODY_LIST[0]; if (!S.page || !planSimOk({})) return null; let o = Object.assign({}, L[4], more || {});
  if (o.work && BF_WORK[o.work]) { const v = BF_WORK[o.work][2]; o = Object.assign({ peel: v[0], yaw: v[1], zoom: v[2], cy: v[3] }, o); }
  const b = hbClean(o), w = Math.min(W - 40, Math.min(window.innerWidth, window.innerHeight * 2) < 700 ? 620 : 400), [x, y] = viewSpot(w, w * HB_H / HB_W + 40); addItem(Object.assign({ type: 'svg', x, y, w, fr: 0 }, hbItem(b))); const n = (S.page.items || []).filter((t) => t.body).pop(); return n ? n.id : null;
}
function hbPick(host, q) {
  const L = BODY_LIST.filter((x) => !q || (x[1] + ' ' + x[2] + ' ' + x[3]).toLowerCase().includes(q)); host.innerHTML = ''; if (!L.length) return 0; hbCss(); host.id = 'bodyPick';
  const h = document.createElement('h3'); h.textContent = 'ร่างกายมนุษย์'; host.appendChild(h); const g = document.createElement('div'); g.className = 'simgrid'; host.appendChild(g);
  L.forEach((x, n) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'simpick'; b.dataset.body = x[0]; b.innerHTML = '<canvas></canvas><b></b><span></span>'; b.querySelector('b').textContent = x[1]; b.querySelector('span').textContent = x[2]; b.onclick = () => { $('#simSheet').hidden = true; hbAdd(x[0]); }; g.appendChild(b);
    const cv = b.querySelector('canvas'); cv.width = 280; cv.height = 200;
    setTimeout(() => { if (!cv.isConnected) return; let o = Object.assign({}, x[4]); if (o.work) { const v = BF_WORK[o.work][2]; o = Object.assign({ peel: v[0], yaw: v[1], zoom: v[2], cy: v[3] }, o); } const bb = hbClean(o), rr = { b: bb, t: 0.9, dyn: {}, key: null, fast: true }, W2 = hbNow(bb, rr.t); rr.now = W2; rr.ctx = bgCtx(W2.q, W2.P); rr.key = 'p'; rr.moved = {}; for (const k in rr.ctx.M) rr.moved[k] = 1; HB.left = 1e9; const list = hbScene(rr), c = cv.getContext('2d'); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, 280, 200); const px = bgRaster(list.map((e) => ({ m: e.e.m, a: e.a >= 0.5 ? 1 : 0, off: e.off, half: e.half ? -1 : 0 })).filter((e) => e.a), { w: 140, h: 200, yaw: bb.yaw, pitch: bb.pitch, zoom: bb.zoom, cy: bb.cy }), t = document.createElement('canvas'); t.width = 140; t.height = 200; t.getContext('2d').putImageData(new ImageData(px, 140, 200), 0, 0); c.drawImage(t, 70, 0); }, 60 + n * 40);
  });
  return L.length;
}
/* the companion and other parts: BODY.open({ layer, system, part, move }) shows it (in the box on this page, or a new one);
   BODY.words is every part with its Thai and English names */
function hbFind(word) {
  const s = String(word || '').trim().toLowerCase(); if (!s) return ''; if (Object.prototype.hasOwnProperty.call(BF, s)) return s; let best = '', bl = 0;
  for (const k in BF) for (const n of [BF[k][0], BF[k][1], BF[k][2]].concat((BF_ALSO[k] || '').split(' '))) { const t = n.toLowerCase(); if (!t) continue; if (t === s) return k; if ((s.includes(t) || t.includes(s)) && Math.min(t.length, s.length) > bl && Math.min(t.length, s.length) >= 3) { best = k; bl = Math.min(t.length, s.length); } }
  return best;
}
const HB_SYS = { skin: { peel: 0 }, muscle: { peel: 1 }, muscles: { peel: 1 }, bone: { peel: 2 }, skeleton: { peel: 2 }, organ: { peel: 3 }, organs: { peel: 3 }, heart: { work: 'heart' }, blood: { work: 'heart' }, circulation: { work: 'heart' }, breath: { work: 'breath' }, breathing: { work: 'breath' }, digest: { work: 'gut' }, digestion: { work: 'gut' }, gut: { work: 'gut' }, kidney: { work: 'kidney' }, urine: { work: 'kidney' }, nerve: { work: 'reflex' }, reflex: { work: 'reflex' }, walk: { work: 'walk' } };
function hbOpen(o) {
  o = o || {}; const ch = {}, lay = o.layer != null ? o.layer : null;
  if (lay != null) { const n = typeof lay === 'number' ? lay : (HB_SYS[String(lay).toLowerCase()] || {}).peel; if (n != null) ch.peel = bgClamp(Math.round(n), 0, 3); else { const i = HB_LAYN.findIndex((x) => x[0] === lay || x[1].toLowerCase() === String(lay).toLowerCase()); if (i >= 0) ch.peel = i; } }
  if (o.system) Object.assign(ch, HB_SYS[String(o.system).toLowerCase()] || {});
  if (o.move) { const m = String(o.move).toLowerCase(), k = Object.keys(BF_WORK).find((x) => x === m || BF_WORK[x][0] === o.move || BF_WORK[x][1].toLowerCase() === m); if (k) { ch.work = k; delete ch.peel; } }
  if (o.part) { const g = hbFind(o.part); if (g) { ch.sel = g; const L = (HBP.find((p) => p.g === g) || {}).L; if (ch.peel == null && !ch.work && L != null) ch.peel = L; if (ch.work === undefined && o.move === true && BF[g][5]) ch.work = BF[g][5]; } }
  if (!flagOn('body') || !S.page || S.present || S.show) return false;
  const it = (S.page.items || []).find((x) => x.type === 'svg' && x.body && hbMine(x)), r = it && HBR.get(it.id);
  if (r && r.cv && r.cv.isConnected) { hbSet(r, ch); hbAwake(r); return it.id; }
  const more = {}; if (ch.peel != null) more.peel = ch.peel; if (ch.work) more.work = ch.work; if (ch.sel) more.sel = ch.sel; return hbAdd('whole', more) || false;
}
const BODY = { open: hbOpen, words: bfWords(), works: Object.keys(BF_WORK).map((k) => ({ id: k, th: BF_WORK[k][0], en: BF_WORK[k][1] })), layers: HB_LAYN.map((x, i) => ({ id: ['skin', 'muscle', 'bone', 'organ'][i], th: x[0], en: x[1] })), find: hbFind, stat: () => Object.assign({ gl: !!HB.gl, no: HB.no, why: HB.why || '' }, HB.stat), _r: HBR, _hit: hbHit, _clean: hbClean, _still: hbStill };

