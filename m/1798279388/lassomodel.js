/* BURIN part: lassomodel (loaded when first used) */
/* ---------- a drawing read as a solid (task 9.2; switch "sketch3", part "sketch3") ----------
   Strokes in, shapes out; no page and no canvas, so it also runs in Node (tests/t_sketch3geo.js). Nothing leaves the device.

   srRead(strokes) looks for one of four things a hand draws:
     ext  a closed outline, holes inside it: pulled up          rev  a curve or outline beside a straight axis: turned round it
     swp  a small outline and a path: moved along it            vws  three views beside each other: put together
   and gives { list: what it can be, likeliest first, sure: is it surely such a drawing (then its button comes to the front), an: 1 or 3 the
   projection the places of the views tell, make(r, an): { part } for app/solidgeo.js, or { say } why not }. null: it is something else.
   Lengths on the page: 50 units are a centimetre. Points of an outline as in solidgeo.js: [x, y], [x, y, 1] where the line is bent ---------- */
const SR_U = 50, SR_MIN = 62, SR_SURE = 84, SR_MAXS = 40;
const srD = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), srLen = (P) => { let l = 0; for (let i = 1; i < P.length; i++) l += srD(P[i - 1], P[i]); return l; }, srBox = (P) => { const b = [1e9, 1e9, -1e9, -1e9]; for (const p of P) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; }, srSize = (P) => { const b = srBox(P); return Math.max(b[2] - b[0], b[3] - b[1]); };
const srArea = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; }, srIn = (P, x, y) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) k = !k; } return k; };
const srMod = (a, m) => { a %= m; return a > m / 2 ? a - m : a <= -m / 2 ? a + m : a; };
/* n points at equal steps; shut: the way back to the start belongs to it */
function srEven(P, n, shut) { const Q = shut ? P.concat([P[0]]) : P, L = srLen(Q), out = [Q[0].slice(0, 2)], st = L / (shut ? n : n - 1); let i = 1, a = Q[0], left = st; while (i < Q.length && out.length < n) { const d = srD(a, Q[i]); if (d >= left && d > 0) { const t = left / d; a = [a[0] + (Q[i][0] - a[0]) * t, a[1] + (Q[i][1] - a[1]) * t]; out.push(a); left = st; } else { left -= d; a = Q[i++]; } } if (!shut) { while (out.length < n) out.push(Q[Q.length - 1].slice(0, 2)); } return out; }
/* fewer points, none farther than e from the line that was there */
function srThin(P, e) { if (P.length < 3) return P.slice(); const keep = new Set([0, P.length - 1]), st = [[0, P.length - 1]]; while (st.length) { const [a, b] = st.pop(); let m = 0, k = -1; const A = P[a], B = P[b], l = srD(A, B); for (let i = a + 1; i < b; i++) { const d = l > 1e-6 ? srOff(P[i], A, B) : srD(P[i], A); if (d > m) { m = d; k = i; } } if (m > e) { keep.add(k); st.push([a, k], [k, b]); } } return [...keep].sort((a, b) => a - b).map((i) => P[i]); }
/* from a point to a piece of a line */
function srOff(p, a, b) { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, t = l ? Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0; return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y); }
const srCross = (a, b, c, d) => { const x = b[0] - a[0], y = b[1] - a[1], u = d[0] - c[0], v = d[1] - c[1], D = x * v - y * u; if (Math.abs(D) < 1e-9) return null; const s = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / D, t = ((c[0] - a[0]) * y - (c[1] - a[1]) * x) / D; return [s, t, [a[0] + s * x, a[1] + s * y]]; };
/* the straight line that lies best through points: its middle, its way, how far they are from it */
function srLine(P) { const n = P.length; let x = 0, y = 0; for (const p of P) { x += p[0] / n; y += p[1] / n; } let a = 0, b = 0, c = 0; for (const p of P) { const u = p[0] - x, v = p[1] - y; a += u * u; b += u * v; c += v * v; } const t = 0.5 * Math.atan2(2 * b, a - c); let d = [Math.cos(t), Math.sin(t)]; const s = P[n - 1]; if ((s[0] - P[0][0]) * d[0] + (s[1] - P[0][1]) * d[1] < 0) d = [-d[0], -d[1]]; let m = 0, q = 0; for (const p of P) { const e = Math.abs((p[1] - y) * d[0] - (p[0] - x) * d[1]); m = Math.max(m, e); q += e * e; } return { c: [x, y], d, max: m, rms: Math.sqrt(q / n) }; }
const srStraight = (P) => { const l = srD(P[0], P[P.length - 1]); if (l < 1 || srLen(P) > 1.12 * l + 8) return null; const f = srLine(P); return f.max < Math.max(3.4, 0.035 * l) ? Object.assign(f, { a: P[0], b: P[P.length - 1], l }) : null; };

/* ---------- strokes joined end to end ---------- */
/* two ends that ran past each other are cut back to where they cross */
function srTrim(A, B, reach) { /* the end of A meets the start of B */ const la = srLen(A), lb = srLen(B), ra = Math.min(reach, la * 0.3), rb = Math.min(reach, lb * 0.3); let s = 0, best = null; for (let i = A.length - 1; i > 0 && s < ra; i--) { let t = 0; for (let j = 0; j + 1 < B.length && t < rb; j++) { const x = srCross(A[i - 1], A[i], B[j], B[j + 1]); if (x && x[0] >= 0 && x[0] <= 1 && x[1] >= 0 && x[1] <= 1 && (!best || s + t < best[0])) best = [s + t, i, j, x[2]]; t += srD(B[j], B[j + 1]); } s += srD(A[i - 1], A[i]); } return best ? [A.slice(0, best[1]).concat([best[3]]), [best[3]].concat(B.slice(best[2] + 1))] : [A, B]; }
function srChains(L, tol) {
  const C = L.map((P, i) => ({ P, from: [i], shut: false })), near = (c) => Math.min(tol, 0.3 * srLen(c.P));
  const shut = (c) => { const n = c.P.length, l = srLen(c.P), s = srSize(c.P); if (l < 2.1 * s) return; const reach = Math.max(near(c) * 1.7, 0.1 * l), m = c.P.length >> 1, [b, a] = srTrim(c.P.slice(m), c.P.slice(0, m + 1), reach), cut = b.length < n - m || a.length < m + 1; if (cut || srD(c.P[0], c.P[n - 1]) < Math.min(tol * 1.35, (s < 60 ? 0.34 : 0.2) * s)) { c.P = cut ? a.concat(b.slice(1)) : c.P; c.shut = true; } };
  C.forEach(shut);
  for (;;) {
    let best = null; for (let i = 0; i < C.length; i++) if (!C[i].shut) for (let j = i + 1; j < C.length; j++) if (!C[j].shut) for (const e of [0, 1]) for (const f of [0, 1]) { const p = C[i].P, q = C[j].P, d = srD(e ? p[p.length - 1] : p[0], f ? q[q.length - 1] : q[0]); if (d < Math.min(near(C[i]), near(C[j])) && (!best || d < best[0])) best = [d, i, j, e, f]; }
    if (!best) break; const [, i, j, e, f] = best, A = e ? C[i].P : C[i].P.slice().reverse(), B = f ? C[j].P.slice().reverse() : C[j].P, [a, b] = srTrim(A, B, tol * 1.7), c = { P: a.concat(b), from: C[i].from.concat(C[j].from), shut: false }; C.splice(j, 1); C.splice(i, 1); C.push(c); shut(c);
  } return C;
}

/* ---------- one line of the drawing as straight sides, bends and corners ---------- */
/* an ellipse with the same middle and spread; how far the drawing is from it, as a part of its size */
function srOval(P) {
  const n = P.length; let A = 0, x = 0, y = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], c = a[0] * b[1] - a[1] * b[0]; A += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; } if (Math.abs(A) < 1) return null; x /= 3 * A; y /= 3 * A; let u = 0, v = 0, w = 0; for (let i = 0; i < n; i++) { const a = [P[i][0] - x, P[i][1] - y], b = [P[(i + 1) % n][0] - x, P[(i + 1) % n][1] - y], c = a[0] * b[1] - a[1] * b[0]; u += (a[0] * a[0] + a[0] * b[0] + b[0] * b[0]) * c; v += (a[1] * a[1] + a[1] * b[1] + b[1] * b[1]) * c; w += (2 * a[0] * a[1] + a[0] * b[1] + b[0] * a[1] + 2 * b[0] * b[1]) * c; }
  u /= 6 * A; v /= 6 * A; w /= 12 * A; const t = 0.5 * Math.atan2(2 * w, u - v), m = (u + v) / 2, q = Math.hypot((u - v) / 2, w); if (m - q <= 0) return null; let a = 2 * Math.sqrt(m + q), b = 2 * Math.sqrt(m - q), e = 0, r = t; const c = Math.cos(t), s = Math.sin(t);
  for (const p of P) { const X = ((p[0] - x) * c + (p[1] - y) * s) / a, Y = (-(p[0] - x) * s + (p[1] - y) * c) / b, k = Math.hypot(X, Y), g = Math.hypot(X / a, Y / b) || 1e-9, d = (k - 1) * k / g; e += d * d; } e = Math.sqrt(e / n) / Math.sqrt(a * b);
  if (b / a > 0.87 - 1.8 / a) a = b = Math.sqrt(a * b); else { const z = srMod(t, Math.PI / 2); if (Math.abs(z) < 0.2) r = t - z; } return { o: { c: [x, y], a, b, t: a === b ? 0 : r }, e };
}
/* the corners: places where the way turns within a short stretch; shut lines go round */
function srCorners(P, shut, st) {
  const n = P.length, k = Math.max(3, Math.min(Math.round(n * 0.055), Math.round(16 / st) + 3)), at = (i) => (shut ? P[(i + n) % n] : P[Math.min(n - 1, Math.max(0, i))]), turn = (i, k) => { const a = at(i - k), b = at(i), c = at(i + k); return Math.abs(srMod(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]), 2 * Math.PI)); }, A = P.map((_, i) => (!shut && (i < k || i > n - 1 - k) ? 0 : turn(i, k))), out = [];
  for (let i = 0; i < n; i++) { if (A[i] < 0.6) continue; let top = true; for (let j = -k; j <= k && top; j++) { if (!j) continue; const q = shut ? (i + j + n) % n : i + j; if (q < 0 || q >= n) continue; if (A[q] > A[i] || (A[q] === A[i] && j < 0)) top = false; } if (!top) continue; /* a bend turns half as much over half the way, a corner as much */ const h = Math.max(2, k >> 1); let s = 0; for (let j = -2; j <= 2; j++) s = Math.max(s, turn(i + j, h)); let w = 0; for (const j of [-2, 2]) w = Math.max(w, turn(i + j, 2 * k)); if (s < 0.6 * A[i] || (A[i] < 1 && w > 1.75 * A[i])) continue; out.push(i); } return out;
}
/* P a line of the drawing. { L: outline, k: 'round' 'poly' 'bent', e }. Straight sides are laid through the drawing, corners are where they
   meet; nearly level, upright, square and regular ones become so */
function srShape(P0, shut) {
  const len = srLen(P0) + (shut ? srD(P0[0], P0[P0.length - 1]) : 0), n = Math.max(48, Math.min(190, Math.round(len / 4))), P = srEven(P0, n, shut), st = len / n, size = srSize(P);
  let C = srCorners(P, shut, st); if (shut) { const o = srOval(P); const more = 1.3 / size; if (o && (o.e < 0.025 + more || (o.e < 0.04 + more && C.length < 3)) && !(o.e > 0.013 + more / 2 && srPolyBetter(P, C, o.e, size))) return { L: o.o, k: 'round', e: o.e }; }
  if (!shut) C = [0].concat(C.filter((i) => i > 2 && i < n - 3), n - 1); if (shut && !C.length) return { L: srBend(P.concat([P[0]]), size).slice(0, -1).map((p) => [p[0], p[1], 1]), k: 'bent', e: 0 };
  const at = (i) => P[(i + n) % n], span = (a, b) => { const S = []; for (let i = a; ; i = shut ? (i + 1) % n : i + 1) { S.push(P[i]); if (i === b) break; if (S.length > n + 1) break; } return S; };
  let S = []; const m = shut ? C.length : C.length - 1; for (let i = 0; i < m; i++) { const a = C[i], b = C[(i + 1) % C.length], Q = m === 1 && shut ? P.slice(a).concat(P.slice(0, a + 1)) : span(a, b); S.push(srSide(Q, size)); }
  /* a corner where the way hardly turns was none; between two long straight sides less is enough */
  const way = (s, e) => { if (s.f) return Math.atan2(s.f.d[1], s.f.d[0]); const n = s.Q.length, k = Math.max(2, Math.min(n - 1, Math.round(n * 0.2))), a = e ? s.Q[n - 1 - k] : s.Q[0], b = e ? s.Q[n - 1] : s.Q[k]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  for (let i = 0; i < S.length && S.length > 1; i++) { const j = (i + 1) % S.length; if (!shut && j === 0) break; const a = S[i], b = S[j]; const t = Math.abs(srMod(way(b, 0) - way(a, 1), 2 * Math.PI)), both = a.f && b.f && Math.min(srLen(a.Q), srLen(b.Q)) > 0.24 * size; if (t < (both ? 0.24 : 0.75)) { S[i] = srSide(a.Q.concat(b.Q.slice(1)), size); S.splice(j, 1); if (j < i) S.unshift(S.pop()); i = -1; } }
  /* level and upright */
  for (const s of S) if (s.f) { const t = Math.atan2(s.f.d[1], s.f.d[0]), z = srMod(t, Math.PI / 2); if (Math.abs(z) < 0.15) { const q = t - z; s.f.d = [Math.round(Math.cos(q)), Math.round(Math.sin(q))]; s.ax = 1; } }
  const K = S.length, V = []; for (let i = 0; i < (shut ? K : K + 1); i++) { const a = shut ? S[(i + K - 1) % K] : S[i - 1], b = S[i % K] && (shut || i < K) ? S[i % K] : null, raw = b ? b.Q[0] : a.Q[a.Q.length - 1]; let p = raw; const on = (s, q) => { const t = (q[0] - s.f.c[0]) * s.f.d[0] + (q[1] - s.f.c[1]) * s.f.d[1]; return [s.f.c[0] + t * s.f.d[0], s.f.c[1] + t * s.f.d[1]]; }; if (a && b && a.f && b.f && a !== b) { const x = srCross(a.f.c, [a.f.c[0] + a.f.d[0], a.f.c[1] + a.f.d[1]], b.f.c, [b.f.c[0] + b.f.d[0], b.f.c[1] + b.f.d[1]]); p = x && srD(x[2], raw) < 0.16 * size + 8 ? x[2] : raw; } else if (a && a.f) p = on(a, raw); else if (b && b.f) p = on(b, raw); V.push(p); }
  const L = []; for (let i = 0; i < K; i++) { L.push([V[i][0], V[i][1]]); if (!S[i].f) { const B = srBend(S[i].Q, size); for (let j = 1; j + 1 < B.length; j++) L.push([B[j][0], B[j][1], 1]); } } if (!shut) L.push([V[K][0], V[K][1]]);
  const poly = S.every((s) => s.f); return { L: shut && poly ? srNice(L) : L, k: poly ? 'poly' : 'bent', e: 0, axes: S.filter((s) => s.ax).length };
}
/* one side between two corners: a straight line, or else a bend */
function srSide(Q, size) { const c = Q.length > 7 ? Math.max(1, Math.round(Q.length * 0.1)) : 0, M = Q.slice(c, Q.length - c), f = srLine(M), l = srD(M[0], M[M.length - 1]), z = Q[Q.length >> 1], a = M[0], b = M[M.length - 1], bow = l ? Math.abs((z[1] - a[1]) * (b[0] - a[0]) - (z[0] - a[0]) * (b[1] - a[1])) / l : 0; return { Q, f: M.length < 3 || (srLen(M) < 1.12 * l + 5 && f.rms < Math.max(1.7, 0.02 * l) && bow < Math.max(3.4, 0.05 * l)) ? f : null }; }
/* a bent line made quiet and told by few points, the ends as they are */
function srBend(Q, size) { let P = srEven(Q, Math.max(12, Q.length)); const ring = srD(P[0], P[P.length - 1]) < 1e-6; for (let r = 0; r < 5; r++) P = P.map((p, i) => { const n = P.length - 1; if (!ring && (i === 0 || i === n)) return p; const a = P[i ? i - 1 : n - 1], b = P[i < n ? i + 1 : 1]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }); return srEven(P, Math.max(4, Math.min(ring ? 17 : 13, Math.round(srLen(P) / (size * 0.13)) + 1))); }
/* is it rather a figure of straight sides than a round one? e: how far the round one is off */
function srPolyBetter(P, C, e, size) { if (C.length < 3 || C.length > 8) return false; let q = 0, k = 0; const n = P.length; for (let i = 0; i < C.length; i++) { const a = C[i], m = (C[(i + 1) % C.length] - a + n) % n, S = []; for (let j = 0; j <= m; j++) S.push(P[(a + j) % n]); if (S.length < 5) return false; const c = Math.max(1, Math.round(S.length * 0.1)), M = S.slice(c, S.length - c), f = srLine(M); q += f.rms * f.rms * M.length; k += M.length; } return Math.sqrt(q / k) / size < 0.62 * e; }
/* corners [x, y] of straight sides: right angles, equal sides, regular figures */
function srNice(L) {
  const n = L.length, s = L.map((p, i) => srD(p, L[(i + 1) % n])), a = L.map((p, i) => { const u = L[(i + n - 1) % n], v = L[(i + 1) % n]; return Math.abs(srMod(Math.atan2(u[1] - p[1], u[0] - p[0]) - Math.atan2(v[1] - p[1], v[0] - p[0]), 2 * Math.PI)); }), m = s.reduce((x, y) => x + y, 0) / n, want = Math.PI * (n - 2) / n, c = L.reduce((x, p) => [x[0] + p[0] / n, x[1] + p[1] / n], [0, 0]);
  if (n === 4 && a.every((x) => Math.abs(x - want) < 0.17)) { const f = (i) => Math.atan2(L[(i + 1) % n][1] - L[i][1], L[(i + 1) % n][0] - L[i][0]), t0 = f(0), t = t0 + [0, 1, 2, 3].reduce((q, i) => q + srMod(f(i) - t0, Math.PI / 2) / 4, 0), z = srMod(t, Math.PI / 2), T = Math.abs(z) < 0.15 ? t - z : t; let w = (s[0] + s[2]) / 2, h = (s[1] + s[3]) / 2; if (Math.abs(w / h - 1) < 0.07) w = h = (w + h) / 2; const u = [Math.cos(T), Math.sin(T)], k = srArea(L) > 0 ? 1 : -1, v = [-u[1] * k, u[0] * k]; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [c[0] + (p * w * u[0] + q * h * v[0]) / 2, c[1] + (p * w * u[1] + q * h * v[1]) / 2]); }
  if ([3, 5, 6, 8].includes(n) && s.every((x) => Math.abs(x / m - 1) < 0.17) && a.every((x) => Math.abs(x - want) < 0.17)) { const k = srArea(L) > 0 ? 1 : -1, r = L.reduce((x, p) => x + srD(p, c) / n, 0), g = (p) => Math.atan2(p[1] - c[1], p[0] - c[0]), b0 = g(L[0]), b = b0 + L.reduce((x, p, i) => x + srMod(g(p) - b0 - k * i * 2 * Math.PI / n, 2 * Math.PI) / n, 0), lv = srMod(b + k * Math.PI / n - Math.PI / 2, Math.PI / n), B = Math.abs(lv) < 0.14 ? b - lv : b; return L.map((_, i) => [c[0] + r * Math.cos(B + k * i * 2 * Math.PI / n), c[1] + r * Math.sin(B + k * i * 2 * Math.PI / n)]); }
  return L;
}
/* the points of an outline, for asking what lies in it */
const srPts = (L) => (Array.isArray(L) ? L : Array.from({ length: 40 }, (_, i) => { const w = i * Math.PI / 20, x = L.a * Math.cos(w), y = L.b * Math.sin(w), c = Math.cos(L.t), s = Math.sin(L.t); return [L.c[0] + x * c - y * s, L.c[1] + x * s + y * c]; }));

/* ---------- from the page to centimetres ---------- f(x, y) gives the two numbers of the solid; tenths where the drawing is large enough */
const srTen = (v, big) => { const s = big >= 1.2 ? 0.1 : 0.05; return Math.round(v / s) * s; };
function srTo(L, f, nice) {
  if (!Array.isArray(L)) { const c = f(L.c[0], L.c[1]), u = f(L.c[0] + Math.cos(L.t), L.c[1] + Math.sin(L.t)), r = (v) => (nice ? srTen(v / SR_U, v / SR_U) : v / SR_U) || 0.05; return { c, a: r(L.a), b: L.a === L.b ? r(L.a) : r(L.b), t: L.a === L.b ? 0 : Math.atan2(u[1] - c[1], u[0] - c[0]) }; }
  const Q = L.map((p) => f(p[0], p[1]).concat(p[2] ? 1 : [])); if (!nice) return Q; const b = srBox(Q), big = Math.max(b[2] - b[0], b[3] - b[1]); return Q.map((p) => (p[2] ? p : [b[0] + srTen(p[0] - b[0], big), b[1] + srTen(p[1] - b[1], big)]));
}
const srFloor = (x, y) => [y / SR_U, x / SR_U]; /* the page laid on the floor: down the page is towards the reader, right is right */
const srFirst = (v) => Math.max(0.5, Math.round(v * 2) / 2);

/* ---------- which drawing is it ---------- */
/* short strokes one behind the other on one line: a dashed axis */
function srDashes(L) {
  const s = L.map((P, i) => ({ i, l: srLen(P), c: P[P.length >> 1], a: P[0], b: P[P.length - 1] })), D = srSize([].concat(...L)), T = s.filter((x) => x.l < 0.3 * D && x.l < 90 && (x.l < 7 || srLen(L[x.i]) < 1.15 * srD(x.a, x.b) + 4)); let best = null;
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const d = srD(T[i].c, T[j].c); if (d < 45) continue; const u = [(T[j].c[0] - T[i].c[0]) / d, (T[j].c[1] - T[i].c[1]) / d], off = (p) => Math.abs((p[0] - T[i].c[0]) * u[1] - (p[1] - T[i].c[1]) * u[0]), tol = Math.max(6, 0.035 * d), G = T.filter((x) => off(x.a) < 1.7 * tol && off(x.b) < 1.7 * tol); if (G.length < 3 || (best && G.length <= best.G.length)) continue; const t = G.map((x) => [x, [x.a, x.b].map((p) => (p[0] - T[i].c[0]) * u[0] + (p[1] - T[i].c[1]) * u[1]).sort((p, q) => p - q)]).sort((p, q) => p[1][0] - q[1][0]), on = t.reduce((q, x) => q + x[1][1] - x[1][0], 0), all = t[t.length - 1][1][1] - t[0][1][0]; let gap = 0; for (let k = 1; k < t.length; k++) gap = Math.max(gap, t[k][1][0] - t[k - 1][1][1]); if (all < 60 || on < 0.3 * all || gap > 0.34 * all || gap > 60) continue; const at = (z) => [T[i].c[0] + z * u[0], T[i].c[1] + z * u[1]]; best = { G, P: [at(t[0][1][0]), at(t[t.length - 1][1][1])] }; }
  return best && { from: best.G.map((x) => x.i), P: best.P };
}
function srRead(L0) {
  let L = (Array.isArray(L0) ? L0 : []).filter((P) => P && P.length).map((P) => P.map((p) => [p[0], p[1]])); if (!L.length || L.length > SR_MAXS) return null; const D = srSize([].concat(...L)); if (D < SR_MIN) return null;
  L = L.map((P) => (srLen(P) < 1 ? P.slice(0, 1) : srThin(P, 0.35))); const tol = Math.min(30, Math.max(9, 0.06 * D)), list = [], M = {}, say = {}; let sure = false, an = 3;
  const add = (r, f, s) => { if (M[r]) return; let v; try { v = f(3); } catch (e) { v = null; } if (!v) return; if (v.say) say[r] = v.say; M[r] = f; if (!list.length) sure = !!s && !v.say; list.push(r); };
  /* a dashed line is an axis, whatever else is there */
  const dash = srDashes(L), rest = dash ? L.filter((_, i) => !dash.from.includes(i)) : L; if (dash && rest.length) srAxis(rest, dash.P, tol, D, (f, s) => add('rev', f, s), 2);
  const real = L.filter((P) => P.length > 1 && srLen(P) > 4), dots = L.length - real.length; if (!real.length) return list.length ? srOut() : null;
  const C = srChains(real, tol).map((c) => Object.assign(c, { size: srSize(c.P), b: srBox(c.P) })), O = C.filter((c) => c.shut && c.size > 11), open = C.filter((c) => !O.includes(c)); for (const c of O) c.up = O.filter((o) => o !== c && Math.abs(srArea(o.P)) > Math.abs(srArea(c.P)) && c.P.every((p, i) => i % 3 || srIn(o.P, p[0], p[1]) || o.P.some((q) => srD(p, q) < 3))); const top = O.filter((c) => !c.up.length);
  const graph = srAxes(open) || srFree(real, tol, D);
  if (!list.length && !graph) {
    /* three views */
    const big = top.filter((c) => c.size > 34); if (big.length === 3 && top.length === 3) { const v = srViews(big, O, open); if (v) { an = v.an; add('vws', v.make, v.clean && !dots); } }
    /* a straight line and one other thing beside it */
    if (!list.length) real.map((P, i) => ({ i, s: srStraight(P) })).filter((x) => x.s && x.s.l > 55).sort((a, b) => b.s.l - a.s.l).slice(0, 6).some(({ i, s }) => { const R = real.filter((_, j) => j !== i); if (!R.length || dots) return false; let done = false; srAxis(R, [s.a, s.b], tol, D, (f, sr) => { add('rev', f, sr); done = true; }, 0); return done; });
    /* a small outline and a path */
    if (open.length === 1 && top.length === 1 && !dots && O.length < 3) srSweep(top[0], O.filter((c) => c !== top[0]), open[0], (f, s, first) => { if (first && list[0] === 'rev') { M.swp = f; list.unshift('swp'); sure = s; } else add('swp', f, s); });
    if (top.length === 1 && !open.length && !dots) {
      const c = top[0], sh = srShape(c.P, true), H = O.filter((x) => x !== c && x.up.length === 1).map((x) => srShape(x.P, true)), w = c.b[2] - c.b[0], h = c.b[3] - c.b[1], ring = sh.k === 'poly' && sh.L.length === 6 && (H.length ? H.length === 1 && H[0].k === 'round' : D < 170), ok = c.size >= SR_SURE && Math.min(w, h) > 26 && !ring && (sh.k !== 'bent' || srCalm(sh.L));
      if (sh.k === 'poly' && sh.L.length < 3) return srOut(); const f = () => srExt(sh, H); if (!H.length || H.length <= 8) add('ext', f, ok);
      if (!H.length && sh.k !== 'round') { const s = srFlatSide(sh.L); if (s) srAxis([srPts(sh.L).slice()], s, tol, D, (g) => add('rev', g, false), 1, sh); }
    }
    if (!list.length && open.length === 1 && !O.length && !dots) srHalf(open[0].P, tol, D, (f, s) => add('rev', f, s));
  }
  return srOut();
  function srOut() { return list.length ? { list, sure: sure && D >= SR_SURE, an, say: say[list[0]] || '', make: (r, a) => (M[r] ? M[r](a || an) : null) } : null; }
}
/* two long lines across each other, level and upright: the axes of a graph, not of a solid */
function srAxes(open) { const S = [].concat(...open.map((c) => { const s = srStraight(c.P); if (s) return [s]; const g = srShape(c.P, false); return g.k === 'poly' && g.L.length === 3 && g.axes === 2 ? g.L.slice(1).map((b, i) => ({ a: g.L[i], b, l: srD(g.L[i], b), d: [(b[0] - g.L[i][0]) / (srD(g.L[i], b) || 1), (b[1] - g.L[i][1]) / (srD(g.L[i], b) || 1)] })) : []; })), D = open.length ? srSize([].concat(...open.map((c) => c.P))) : 0, n = open.length; return n > 1 && S.some((h) => Math.abs(h.d[1]) < 0.2 && h.l > 0.4 * D && S.some((v) => { if (Math.abs(v.d[0]) > 0.2 || v.l < 0.4 * D) return false; const x = srCross(h.a, h.b, v.a, v.b); return x && x[0] > -0.1 && x[0] < 1.1 && x[1] > -0.1 && x[1] < 1.1; })); }
/* the same drawn as two strokes that something else touches: both run out free, where a half outline closes */
function srFree(L, tol, D) { const S = L.map((P, i) => Object.assign({ i }, srStraight(P))).filter((s) => s.d && s.l > 0.5 * D), ends = L.map((P, i) => [i, P[0], P[P.length - 1], srLen(P)]).filter((e) => e[3] > 0.15 * D), free = (p, h, v) => !ends.some((e) => e[0] !== h.i && e[0] !== v.i && Math.min(srD(e[1], p), srD(e[2], p)) < tol), far = (s, x) => (srD(s.a, x) > srD(s.b, x) ? s.a : s.b); return S.some((h) => Math.abs(h.d[1]) < 0.2 && S.some((v) => { if (Math.abs(v.d[0]) > 0.2) return false; const x = srCross(h.a, h.b, v.a, v.b); return x && x[0] > -0.1 && x[0] < 1.1 && x[1] > -0.1 && x[1] < 1.1 && free(far(h, x[2]), h, v) && free(far(v, x[2]), h, v); })); }
/* a bent outline that a hand drew on purpose does not wind about like writing */
function srCalm(L) { let t = 0; const n = L.length; for (let i = 0; i < n; i++) { const a = L[(i + n - 1) % n], b = L[i], c = L[(i + 1) % n]; t += Math.abs(srMod(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]), 2 * Math.PI)); } return t < 4.6 * Math.PI; }

/* an outline pulled up from the floor; a plain rectangle or circle is the solid with that name */
function srExt(sh, H) {
  const p = srTo(sh.L, srFloor, sh.k !== 'bent'), hs = H.map((h) => srTo(h.L, srFloor, h.k !== 'bent')), B = srBox(srPts(p)), w = B[3] - B[1], d = B[2] - B[0], h = srFirst(Math.min(w, d) * 0.45 + 0.35), c = (a, b) => Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) < 0.1 * a.a + 0.05;
  if (sh.k === 'round' && p.a === p.b) { if (!hs.length) return { part: { k: 'cyl', r: p.a, h: srFirst(p.a * 1.4) } }; if (hs.length === 1 && !Array.isArray(hs[0]) && c(p, hs[0])) { const o = hs[0]; if (o.a === o.b && o.a < p.a - 0.04) return { part: { k: 'tube', r: p.a, ri: o.a, h: srFirst(p.a * 1.4) } }; o.c = p.c; } }
  if (!hs.length && sh.k === 'poly' && p.length === 4 && p.every((a, i) => { const b = p[(i + 1) % 4]; return Math.abs(a[0] - b[0]) < 1e-6 || Math.abs(a[1] - b[1]) < 1e-6; })) return { part: { k: 'box', l: w, w: d, h } };
  /* a round hole near the middle of a figure is in the middle */
  if (sh.k !== 'bent') for (const o of hs) if (!Array.isArray(o)) for (const i of [0, 1]) { const m = (B[i] + B[i + 2]) / 2; if (Math.abs(o.c[i] - m) < 0.04 * Math.max(w, d) + 0.04) o.c[i] = m; else o.c[i] = B[i] + srTen(o.c[i] - B[i], 2); }
  return { part: Object.assign({ k: 'ext', p, h }, hs.length ? { hs } : {}) };
}
/* the longest straight side with the whole outline on one side of it, best an upright one */
function srFlatSide(L) { const n = L.length, D = srSize(L); let best = null; for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n], l = srD(a, b); if (a[2] || b[2] || l < 0.4 * D) continue; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], s = L.map((p) => (p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]); if (Math.min(...s) < -0.02 * D && Math.max(...s) > 0.02 * D) continue; const v = l * (Math.abs(u[1]) > 0.98 ? 1.5 : Math.abs(u[0]) > 0.98 ? 1.1 : 0.7); if (!best || v > best[0]) best = [v, a, b]; } return best && [best[1], best[2]]; }

/* R the other strokes, X the axis from end to end. how: 0 a line that was drawn, 1 a side of the outline sh, 2 dashes. put(make, sure) */
function srAxis(R, X, tol, D, put, how, sh) {
  let u = [X[1][0] - X[0][0], X[1][1] - X[0][1]]; const l = Math.hypot(u[0], u[1]); u = [u[0] / l, u[1] / l]; { const t = Math.atan2(u[1], u[0]), z = srMod(t, Math.PI / 2); if (Math.abs(z) < 0.21) u = [Math.round(Math.cos(t - z)), Math.round(Math.sin(t - z))]; } if (Math.abs(u[1]) >= Math.abs(u[0]) ? u[1] > 0 : u[0] < 0) u = [-u[0], -u[1]]; /* up, or to the right */
  const o = [(X[0][0] + X[1][0]) / 2, (X[0][1] + X[1][1]) / 2], C = how === 1 ? null : srChains(R.filter((P) => P.length > 1), tol); if (C && (C.length !== 1 || R.some((P) => P.length < 2 || srLen(P) < 4))) return; const c = C && C[0], P = c ? c.P : R[0], shut = how === 1 || c.shut, w = [-u[1], u[0]], f = (p) => [(p[0] - o[0]) * w[0] + (p[1] - o[1]) * w[1], (p[0] - o[0]) * u[0] + (p[1] - o[1]) * u[1]];
  const Q = P.map(f), side = Q.reduce((s, p) => s + p[0], 0) >= 0 ? 1 : -1, r = Q.map((p) => p[0] * side), rm = Math.max(...r), z0 = Math.min(...Q.map((p) => p[1])), z1 = Math.max(...Q.map((p) => p[1])), h = z1 - z0, slack = 0.07 * Math.max(rm, 40) + 4; if (rm < 12 || h < 16 || Math.max(rm, h) < SR_MIN * 0.8 || Math.min(...r) < -slack) return;
  const over = [z0 + l / 2, l / 2 - z1]; if (how !== 1 && (l < 0.6 * h || Math.max(...over) > 1.6 * h + 30)) return; const E = [Q[0], Q[Q.length - 1]].map((p) => p[0] * side), on = 0.13 * rm + 7, g = sh || srShape(P, shut);
  if (!shut && how === 0) { /* figures of straight sides only, closed by the line, are read as such unless the line runs past them */ const past = Math.max(...over) > 0.035 * l + 6; if (g.k === 'poly' && E.every((e) => e < on) && !past) { if (R.length > 1 || g.L.length > 2) return; } if (srStraight(P) && E.every((e) => e > on) && Math.abs(E[0] - E[1]) > 0.75 * rm) return; }
  const make = () => {
    const T = (Array.isArray(g.L) ? g.L : srPts(g.L).filter((_, i) => !(i % 3)).map((p) => [p[0], p[1], 1])).map((p) => { const q = f(p); return [Math.max(0, q[0] * side) / SR_U, q[1] / SR_U].concat(p[2] ? 1 : []); }); let p = T;
    if (!shut) {
      const n = T.length, flat = (e, k) => (e[0] < on / SR_U ? ((e[0] = 0), []) : [[0, e[1]]]); if (T[0][1] > T[n - 1][1]) T.reverse(); const a = T[0], b = T[n - 1]; delete a[2]; delete b[2]; a.length = b.length = 2; const A = flat(a), Z = flat(b); p = A.concat(T, Z.reverse());
      /* half a ring with its ends on the axis: a ball */
      if (!A.length && !Z.length && g.k === 'bent') { const m = (a[1] + b[1]) / 2, d = T.map((q) => Math.hypot(q[0], q[1] - m)), R = (b[1] - a[1]) / 2; if (d.every((x) => Math.abs(x - R) < 0.11 * R)) { const q = srTen(R, R), N = 14; p = Array.from({ length: N + 1 }, (_, i) => [i && i < N ? q * Math.sin(Math.PI * i / N) : 0, m - q * Math.cos(Math.PI * i / N)].concat(i && i < N ? 1 : [])); return { part: srUpright({ k: 'rev', p, a: 360 }, u, side) }; } }
    } else p = T.map((q) => (q[0] < (how === 1 ? 0.02 : 0.045) * rm / SR_U + (how === 1 ? 0 : 0.03) ? [0, q[1]] : q));
    const zs = p.map((q) => q[1]), lo = Math.min(...zs), big = Math.max(rm, h) / SR_U; p = p.map((q) => (q[2] ? q : [srTen(q[0], big), lo + srTen(q[1] - lo, big)]));
    p = p.filter((q, i) => { const a = p[(i + p.length - 1) % p.length]; return Math.hypot(a[0] - q[0], a[1] - q[1]) > 1e-3; }); return { part: srUpright({ k: 'rev', p, a: 360 }, u, side) };
  };
  put(make, how === 2 || (l >= 74 && Math.max(rm, h) >= 74 && rm > 20 && h > 40 && !(shut && (h > 0.6 * l || l < 100))));
}
/* the axis stands as it was drawn: up, level or aslant */
function srUpright(q, u, side) { const t = Math.atan2(u[0], -u[1]) * 180 / Math.PI; /* from up to the right */ if (side < 0) q.lf = 1; if (Math.abs(t) > 0.5) q.rot = [-Math.round(t * 10) / 10, 0, 0]; return q; }
/* half an outline without its axis: both ends on one upright or level line, all of it on one side */
function srHalf(P, tol, D, put) {
  const a = P[0], b = P[P.length - 1], l = srD(a, b), d = Math.hypot(b[0] - a[0], b[1] - a[1]), z = srMod(Math.atan2(b[1] - a[1], b[0] - a[0]), Math.PI / 2); if (l < 70 || d < 0.45 * D || Math.abs(z) > 0.17) return; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], s = P.map((p) => (p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]), m = Math.max(...s), n = Math.min(...s); if (Math.min(m, -n) > 0.05 * D || Math.max(m, -n) < 24) return; const g = srShape(P, false), T = g.L, k = T.length, run = (p, q) => !p[2] && !q[2] && Math.abs((q[0] - p[0]) * u[0] + (q[1] - p[1]) * u[1]) < 0.16 * srD(p, q) && srD(p, q) > 14;
  const out = run(T[0], T[1]) || run(T[k - 1], T[k - 2]); srAxis([P], [a, b], tol, D, (f) => put(f, out && Math.max(m, -n) > 34 && k > 3), 2, g);
}

/* c the outline that is moved, H its holes, o the path */
function srSweep(c, H, o, put) {
  const d = c.size, P = o.P, l = srLen(P), S = srSize(P), m = [(c.b[0] + c.b[2]) / 2, (c.b[1] + c.b[3]) / 2]; if (l < 2.2 * d || S < 1.5 * d || S < SR_MIN * 0.8 || d < 12 || P.some((p) => srIn(c.P, p[0], p[1]) && srD(p, m) > 0.6 * d && srD(p, P[0]) > d && srD(p, P[P.length - 1]) > d)) return; const e = Math.min(srD(m, P[0]), srD(m, P[P.length - 1])), end = e < 1.25 * d + 12, str = srStraight(P);
  const make = () => {
    const g = srShape(P, false); let w = srTo(g.L, srFloor, false); { const Q = w, turn = (i) => { const a = Q[i - 1], b = Q[i], z = Q[i + 1]; return Math.abs(srMod(Math.atan2(z[1] - b[1], z[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]), 2 * Math.PI)); }; w = Q.map((p, i) => (i && i < Q.length - 1 && !p[2] && turn(i) > 1.9 ? [p[0], p[1], 1] : p)); if (g.k === 'poly') { const b = srBox(w); w = w.map((p) => (p[2] ? p : [b[0] + srTen(p[0] - b[0], 2), b[1] + srTen(p[1] - b[1], 2)])); } }
    for (let i = 0; i + 1 < w.length; i++) for (let j = i + 2; j + 1 < w.length; j++) { const x = srCross(w[i], w[i + 1], w[j], w[j + 1]); if (x && x[0] >= 0 && x[0] <= 1 && x[1] >= 0 && x[1] <= 1) return { say: 'เส้นทางตัดกันเอง ลองวาดเส้นที่ไม่ผ่านรอยเดิม' }; }
    const plain = (P) => { const g = srShape(P, true), o = srSize(P) < 36 && g.k !== 'round' && !(g.k === 'poly' && g.L.length < 5) ? srOval(srEven(P, 60, true)) : null; return o ? { L: o.o, k: 'round' } : g; }, s = plain(c.P), f = (x, y) => [x / SR_U, -y / SR_U], fine = (L) => { const q = srTo(L.L, f, false); if (!Array.isArray(q)) { q.a = Math.max(0.05, Math.round(q.a * 20) / 20); q.b = L.L.a === L.L.b ? q.a : Math.max(0.05, Math.round(q.b * 20) / 20); } return q; }, p = fine(s), hs = H.map((h) => fine(plain(h.P))); if (!Array.isArray(p) && hs.length === 1 && !Array.isArray(hs[0]) && Math.hypot(p.c[0] - hs[0].c[0], p.c[1] - hs[0].c[1]) < 0.15 * p.a) hs[0].c = p.c.slice(); return { part: Object.assign({ k: 'swp', p, w, rot: [0, 90, 0] }, hs.length ? { hs } : {}) };
  };
  if (!str && !end) return; put(make, end && l > 140 && d >= 16 && d < 0.5 * S && (!str || d < 0.34 * S), end);
}

/* T three outlines. The one with a neighbour beside it and one over or under it is the front; where the others stand tells the projection */
function srViews(T, O, open) {
  const lap = (a, b, i) => Math.min(a[i + 2], b[i + 2]) - Math.max(a[i], b[i]), w = (b, i) => b[i + 2] - b[i]; let best = null;
  for (let i = 0; i < 3; i++) for (const [j, k] of [[(i + 1) % 3, (i + 2) % 3], [(i + 2) % 3, (i + 1) % 3]]) { const F = T[i].b, V = T[j].b, S = T[k].b; if (lap(F, V, 1) > 0.05 * w(F, 1) || lap(F, S, 0) > 0.05 * w(F, 0)) continue; const a = lap(F, V, 0) / Math.min(w(F, 0), w(V, 0)), b = lap(F, S, 1) / Math.min(w(F, 1), w(S, 1)); if (a < 0.7 || b < 0.7 || lap(V, S, 0) > 0.2 * w(V, 0) || lap(V, S, 1) > 0.2 * w(V, 1)) continue; if (!best || a + b > best.s) best = { s: a + b, f: T[i], v: T[j], d: T[k] }; } if (!best) return null;
  const { f, v, d } = best, over = v.b[1] < f.b[1], right = d.b[0] > f.b[0], an = over ? 3 : 1, off = (a, b) => Math.abs(a - b) / Math.max(a, b), A = [w(f.b, 0), w(v.b, 0)], B = [w(f.b, 1), w(d.b, 1)], E = [w(v.b, 1), w(d.b, 0)], lim = 0.13;
  const say = off(...A) > lim ? (over ? 'ภาพด้านหน้ากับภาพด้านบนกว้างไม่เท่ากัน ลองวาดให้ขอบตรงกัน' : 'ภาพด้านหน้ากับภาพข้างใต้กว้างไม่เท่ากัน ลองวาดให้ขอบตรงกัน') : off(...B) > lim ? 'ภาพด้านหน้ากับภาพด้านข้างสูงไม่เท่ากัน ลองวาดให้ขอบตรงกัน' : off(...E) > lim ? 'ความลึกในภาพด้านข้างกับอีกภาพไม่เท่ากัน ลองวาดให้เท่ากัน' : '';
  /* lines inside an outline show edges, and are left alone; anything else on the page is not part of three views */
  const inside = (P) => T.some((t) => P.every((p) => srIn(t.P, p[0], p[1]) || t.P.some((q, i) => srOff(p, q, t.P[(i + 1) % t.P.length]) < 12))), clean = open.every((c) => inside(c.P)), W1 = srTen((A[0] + A[1]) / 2 / SR_U, 9), H1 = srTen((B[0] + B[1]) / 2 / SR_U, 9), D1 = srTen((E[0] + E[1]) / 2 / SR_U, 9);
  const sh = (c) => ({ s: srShape(c.P, true), H: O.filter((x) => x.up.includes(c) && x.up.length === 1).map((x) => srShape(x.P, true)) });
  /* one view stretched to the common sizes, round its own middle, turned to the axes of the solid */
  const fit = (g, b, W, H, sx, sy, f) => { const kx = W / (b[2] - b[0]), ky = H / (b[3] - b[1]), one = (q) => { const L = q.L; if (!Array.isArray(L)) { const c = [(L.c[0] - (b[0] + b[2]) / 2) * kx, -(L.c[1] - (b[1] + b[3]) / 2) * ky], full = L.a > 0.44 * Math.min(b[2] - b[0], b[3] - b[1]); return f({ c: [c[0] * sx, c[1] * sy], a: full && L.a === L.b && Math.abs(W - H) < 0.12 * W ? (W + H) / 4 : L.a * (kx + ky) / 2, b: full && L.a === L.b && Math.abs(W - H) < 0.12 * W ? (W + H) / 4 : L.b * (kx + ky) / 2, t: L.a === L.b ? 0 : -L.t * sx * sy }); } const q2 = srBox(srPts(L)), X = W / (q2[2] - q2[0]), Y = H / (q2[3] - q2[1]), z = q === g.s; return f(L.map((p) => [sx * (z ? (p[0] - (q2[0] + q2[2]) / 2) * X : (p[0] - (b[0] + b[2]) / 2) * kx), sy * -(z ? (p[1] - (q2[1] + q2[3]) / 2) * Y : (p[1] - (b[1] + b[3]) / 2) * ky)].concat(p[2] ? 1 : []))); }; const o = { p: one(g.s) }; if (g.H.length) o.hs = g.H.map(one); return o; };
  const same = (L) => L, flip = (L) => (Array.isArray(L) ? L.map((p) => [p[1], p[0]].concat(p[2] ? 1 : [])) : { c: [L.c[1], L.c[0]], a: L.a, b: L.b, t: Math.PI / 2 - L.t });
  const make = (n) => {
    if (say) return { say }; const F = fit(sh(f), f.b, W1, H1, 1, 1, same); /* (y, z) */
    /* from above when it stands over the front in the third angle, under it in the first; then up the page is away from the reader. From the
       right likewise: then right on the page is away from the reader */
    const above = over === (n === 3), fromR = right === (n === 3), V = fit(sh(v), v.b, W1, D1, 1, above ? -1 : 1, flip), R = fit(sh(d), d.b, D1, H1, fromR ? -1 : 1, 1, same); srAlign(F, R, V); return { views: [F, R, V] };
  }; return { an, make, clean: clean && !say };
}
/* the same step or edge in two views is drawn at nearly the same height: made the same */
function srAlign(F, R, T) { for (const [A, i, B, j] of [[F, 1, R, 1], [F, 0, T, 1], [R, 0, T, 0]]) { const P = [].concat(...[A.p].concat(A.hs || []).filter(Array.isArray)).filter((p) => !p[2]), Q = [].concat(...[B.p].concat(B.hs || []).filter(Array.isArray)).filter((p) => !p[2]), all = P.map((p) => [p, i]).concat(Q.map((p) => [p, j])).sort((a, b) => a[0][a[1]] - b[0][b[1]]); if (!all.length) continue; const lo = all[0][0][all[0][1]], hi = all[all.length - 1][0][all[all.length - 1][1]], tol = 0.05 * (hi - lo) + 0.02; let G = []; const flush = () => { if (!G.length) return; const v = G.map((x) => x[0][x[1]]); let m = v.reduce((a, b) => a + b, 0) / v.length; if (Math.min(...v) - lo < 1e-6) m = lo; else if (hi - Math.max(...v) < 1e-6) m = hi; else m = lo + srTen(m - lo, 2); for (const x of G) x[0][x[1]] = m; G = []; }; for (const x of all) { if (G.length && x[0][x[1]] - G[0][0][G[0][1]] > tol) flush(); G.push(x); } flush(); } }

/* ---------- strokes kept with the solid, so that it can be read another way later ---------- */
const srKeep = (L) => { const b = srBox([].concat(...L)); return L.slice(0, SR_MAXS).map((P) => { let e = 0.5, Q = srThin(P, e); while (Q.length > 150) Q = srThin(P, e *= 1.6); return [].concat(...Q.map((p) => [Math.round((p[0] - b[0]) * 2) / 2, Math.round((p[1] - b[1]) * 2) / 2])); }); };
const srBackL = (K) => K.map((f) => { const P = []; for (let i = 0; i + 1 < f.length; i += 2) P.push([f[i], f[i + 1]]); return P; });
if (typeof module !== 'undefined' && module.exports) module.exports = { srRead, srShape, srChains, srKeep, srBackL, srViews };

/* ---------- what was drawn by hand and circled, read on the device (switch "lassomodel", part "lassomodel") ----------
   Strokes in, meaning out: no page, no canvas, no AI, so it also runs in Node (tests/t_lasso.js). Uses the line work of solidraw.js.
   Every reader says how sure it is. What it is not sure of comes with the other things it may be, for a person to choose from;
   when it is nothing of the kind it answers null or { say } why, in Thai.

   laCircuit(L)  battery, resistor (zigzag or box), bulb, switch, meters, capacitor and the wires between them
                 { P: parts [{ k, a, b, alt, sure, at }], W: wires [[p, q]], sure, notes }  or { say }
   laMagnet(L)   { k: 'bar' 'bars' 'shoe' 'sol', ... , sure, ask }
   laBody(L)     the closed outline of a thing: { P: [[x, y]], A }  or { say }
   laThing(P)    what an outline is for the stream in three dimensions: ball, box, house
   laMask(M, w, h) the outline of what is set in a mask (a picture without its background)
   Lengths are units of the page ---------- */
const laC = (v, a, b) => Math.max(a, Math.min(b, v)), laMid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], laAng = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const laTurn = (t) => { while (t > Math.PI) t -= 2 * Math.PI; while (t < -Math.PI) t += 2 * Math.PI; return t; };
const laMed = (A) => { const q = A.slice().sort((x, y) => x - y); return q.length ? q[q.length >> 1] : 0; };
const laClean = (L) => (Array.isArray(L) ? L : []).filter((P) => P && P.length).slice(0, 80).map((P) => srThin(P.map((p) => [p[0], p[1]]), 0.6));
const laEnds = (P) => [P[0], P[P.length - 1]];
/* a point against a line of points: how far, where on it (length from the start), which piece */
function laNear(P, q) { let b = null, s = 0; for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i], l = srD(A, B), t = l ? laC(((q[0] - A[0]) * (B[0] - A[0]) + (q[1] - A[1]) * (B[1] - A[1])) / (l * l), 0, 1) : 0, p = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], d = srD(p, q); if (!b || d < b.d) b = { d, p, s: s + t * l, i }; s += l; } if (!b) b = { d: srD(P[0], q), p: P[0], s: 0, i: 0 }; b.L = s; return b; }
/* one closed round line: its middle and radius, or null */
function laRing(P) {
  const s = srSize(P), l = srLen(P); if (s < 9 || l < 2.3 * s || srD(P[0], P[P.length - 1]) > 0.42 * s) return null; const c = srChains([P], Math.max(6, 0.3 * s))[0]; let Q = c.P; if (!c.shut) Q = P;
  const o = srOval(srEven(Q, 56, true)); if (!o || o.e > 0.085) return null; const a = o.o.a, b = o.o.b; if (b / a < 0.62) return null; return { c: o.o.c, r: (a + b) / 2, e: o.e };
}

/* ---------- what is written beside a drawing ----------
   Letters, numbers, units and the lines that lead from them to a part have no effect in any model: they are found here, in this one place
   (to be replaced by inkWords of app/inkwords.js when that is there), left out of the reading and left on the page. L lines of points;
   answers a list of the same length, true for a line that is writing. What stands inside a closed outline belongs to it */
function laNotes(L0) {
  const L = L0.map((P) => (P.length > 3 ? srThin(P, 0.6) : P)), n = L.length, out = new Array(n).fill(false); if (!n) return out; const z = L.map(srSize), M = Math.max(...z), t = laC(0.028 * srSize([].concat(...L)), 5, 12), gap = (A, B) => { let d = 1e9; for (const p of A) d = Math.min(d, laNear(B, p).d); for (const p of B) d = Math.min(d, laNear(A, p).d); return d; }, E = (P) => [P[0], P[P.length - 1]];
  if (n >= 4 && M < 70 && M < 2.6 * laMed(z) && L.filter((P, i) => L.some((Q, j) => j !== i && E(P).some((q) => laNear(Q, q).d < 8))).length < 0.4 * n) return out.fill(true); /* nothing but writing */
  const mid = (P, q) => laNear(P, q).d < t && E(P).every((e) => srD(e, q) > 1.2 * t), plate = L.map((P, i) => L.some((Q, j) => j !== i && E(Q).some((q) => mid(P, q)))); /* something ends at its middle: a plate or a crossing */
  const lead = new Set(), kept = new Set(), closed = L.map((P, i) => srD(P[0], P[P.length - 1]) < 0.3 * z[i] && srLen(P) > 2.3 * z[i]); let body = new Set();
  /* something small at the loose end of a straight line: it may be what the line leads from, so it does not come along with it */
  const hangs = (i, j) => { if (z[i] >= 30 || (plate[i] && srStraight(L[i])) || plate[j] || closed[j] || z[j] > 0.7 * M || z[j] < 20 || srLen(L[j]) > 1.25 * srD(L[j][0], L[j][L[j].length - 1])) return false; const e = E(L[j]).find((q) => laNear(L[i], q).d < 1.2 * t || E(L[i]).some((x) => srD(x, q) < 1.2 * t)); return !!e && !L.some((Q, x) => x !== i && x !== j && z[x] >= 30 && laNear(Q, e).d < 1.4 * t); };
  const grow = () => {
    body = new Set(); L.forEach((P, i) => { if (!lead.has(i) && (z[i] >= 0.33 * M || kept.has(i))) body.add(i); });
    for (let go = true; go;) { go = false; for (let i = 0; i < n; i++) { if (body.has(i) || lead.has(i)) continue; const P = L[i], st = srStraight(P); for (const j of body) { const Q = L[j]; let on = false; if (hangs(i, j)) continue;
      if (!closed[j] && E(Q).some((q) => laNear(P, q).d < t)) on = true; /* an end of the drawing goes to it */
      else if (E(P).some((q) => (z[i] >= 30 || closed[j] || E(Q).some((e) => srD(e, q) < 1.5 * t)) && laNear(Q, q).d < (z[i] > 40 ? 1 : 0.45) * t) && (st || closed[j] || z[i] > 40 || z[i] > 0.2 * M)) on = true; /* it goes on from the drawing */
      else if (closed[j] && P.every((q) => srIn(Q, q[0], q[1]) || laNear(Q, q).d < 0.2 * z[j])) on = true; /* inside an outline */
      else if (st && z[j] < 0.33 * M) { const s2 = srStraight(Q); if (s2) { const a = laMid(st.a, st.b), b = laMid(s2.a, s2.b), k = st.l > s2.l ? st : s2, along = Math.abs((a[0] - b[0]) * k.d[0] + (a[1] - b[1]) * k.d[1]), tn = Math.abs(st.d[0] * s2.d[1] - st.d[1] * s2.d[0]); on = tn < 0.3 && along < 0.25 * k.l && srD(a, b) < 0.75 * k.l; } } /* the next plate of a battery */
      if (on) { body.add(i); go = true; break; } } } }
  }; grow();
  /* a line that leads: one end at writing, away from every other line; the other end not at the loose end of one (that is an arm of a
     switch), nothing else going to the same writing (that is a meter) */
  for (let r = 0; r < 6; r++) { const words = L.map((_, i) => i).filter((i) => !body.has(i) && !lead.has(i)); if (!words.length) break; let hit = -1; for (const i of body) { const P = L[i]; if (closed[i] || plate[i] || srLen(P) > 1.25 * srD(P[0], P[P.length - 1]) || z[i] > 0.7 * M) continue; const big = [...body].filter((j) => j !== i && z[j] > 0.3 * z[i]); for (const e of [0, 1]) { const q = E(P)[e], o = E(P)[1 - e]; if (big.some((j) => laNear(L[j], q).d < 1.4 * t)) continue; const at = big.filter((j) => !closed[j] && E(L[j]).some((x) => srD(x, o) < 1.5 * t)); if (at.length === 1 && !plate[at[0]]) continue; const w = words.filter((j) => laNear(L[j], q).d < 36); if (w.length && ![...body].some((j) => j !== i && w.some((x) => E(L[j]).some((y) => laNear(L[x], y).d < t)))) { hit = i; break; } } if (hit >= 0) break; } if (hit < 0) break; lead.add(hit); grow(); }
  /* what two lines of the drawing go to is a part of it */
  for (let i = 0; i < n; i++) if (!body.has(i) && !lead.has(i) && [...body].filter((j) => E(L[j]).some((q) => laNear(L[i], q).d < t)).length > 1) { kept.add(i); grow(); }
  for (let i = 0; i < n; i++) out[i] = !body.has(i); return out;
}
/* the lines of a solid without what is written inside its outline (a small open line, and what stands in a row with it): a small ring alone is a hole */
function laNoInner(L) { const z = L.map(srSize), M = Math.max(0, ...z), out = L.map((P, i) => z[i] < 0.3 * M && srD(P[0], P[P.length - 1]) > 0.3 * z[i] && L.some((Q, j) => z[j] === M && srD(Q[0], Q[Q.length - 1]) < 0.3 * M && P.every((p) => srIn(Q, p[0], p[1])))); const c = L.map((P) => { const b = srBox(P); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }); L.forEach((P, i) => { if (!out[i] && z[i] < 0.3 * M && L.some((Q, j) => out[j] && Math.abs(c[i][1] - c[j][1]) < 0.7 * Math.max(z[i], z[j]) && Math.abs(c[i][0] - c[j][0]) < 1.8 * Math.max(z[i], z[j]))) out[i] = true; }); return L.filter((P, i) => !out[i]); }

/* ---------- circuits ---------- */
/* runs of a line that go to and fro: [first corner, last corner, how many turns] */
function laZig(P, D) {
  const Q = srThin(P, Math.max(1.6, 0.009 * D)), n = Q.length; if (n < 5) return null; const T = []; for (let i = 1; i + 1 < n; i++) T.push(laTurn(laAng(Q[i], Q[i + 1]) - laAng(Q[i - 1], Q[i])));
  /* turns the same way one after the other are one bend */
  const G = []; T.forEach((t, k) => { const g = G[G.length - 1], i = k + 1; if (g && Math.sign(g.t) === Math.sign(t) && srD(Q[g.b], Q[i]) < 0.35 * g.reach) { g.t += t; g.b = i; } else G.push({ t, a: i, b: i, reach: Math.max(8, Math.min(srD(Q[i - 1], Q[i]), srD(Q[i], Q[i + 1]))) }); });
  let best = null; for (let i = 0; i < G.length; i++) { if (Math.abs(G[i].t) < 0.85) continue; let j = i; while (j + 1 < G.length && Math.abs(G[j + 1].t) > 0.85 && Math.sign(G[j + 1].t) !== Math.sign(G[j].t)) { const l = srLen(Q.slice(G[j].b, G[j + 1].a + 1)); if (l > 0.3 * D || l < 3) break; j++; } const c = j - i + 1; if (c >= 3 && (!best || c > best.c)) best = { i, j, c }; i = Math.max(i, j - 1); }
  if (!best) return null; const g0 = G[best.i], g1 = G[best.j], S = []; for (let k = best.i; k < best.j; k++) S.push(srLen(Q.slice(G[k].b, G[k + 1].a + 1))); const m = laMed(S); if (Math.max(...S) > 3.2 * m || Math.min(...S) < 0.25 * m) return null;
  /* the first and the last leg belong to it when they are short: half a stroke of the zigzag */
  let a = g0.a, b = g1.b; const la = srLen(Q.slice(0, a + 1)), lb = srLen(Q.slice(b)); let A = Q[a], B = Q[b], ra = Q.slice(0, a + 1), rb = Q.slice(b);
  const leg = (R, l) => { const p = R[R.length - 2]; if (!p) return 0; const h = Math.min(srD(p, R[R.length - 1]), 0.62 * m); return l < 0.9 * m ? l : h; };
  /* where the axis of the zigzag is met: the middle line of the to and fro */
  const Z = Q.slice(a, b + 1), f = srLine(srEven(Z, 60)), on = (p) => { const t = (p[0] - f.c[0]) * f.d[0] + (p[1] - f.c[1]) * f.d[1]; return [f.c[0] + t * f.d[0], f.c[1] + t * f.d[1]]; }, amp = Math.max(...Z.map((p) => srD(p, on(p))));
  const span = srD(on(A), on(B)); if (span < 1.1 * amp) return null; const cutA = leg(ra, la) >= la - 0.5 ? null : ra, cutB = leg(rb.slice().reverse(), lb) >= lb - 0.5 ? null : rb;
  const pa = cutA ? on(A) : on(Q[0]), pb = cutB ? on(B) : on(Q[n - 1]); return { a: pa, b: pb, c: best.c, amp, before: cutA, after: cutB, A, B, len: srD(pa, pb) };
}
/* what stands inside a ring */
function laSign(I, c, r) {
  if (!I.length) return { alt: ['bulb', 'amm', 'volt'], sure: false }; const st = I.map((P) => srStraight(P)), line = st.filter(Boolean), all = [].concat(...I), box = srBox(all);
  const V = (up) => { /* two straight lines that meet at the foot (V) or at the top (A) */
    const two = (a, b, j) => { const y = up ? -1 : 1, foot = (j[1] - c[1]) * y, ha = (j[1] - a[1]) * y, hb = (j[1] - b[1]) * y; return foot > 0.05 * r && ha > 0.45 * r && hb > 0.45 * r && Math.abs(a[0] - b[0]) > 0.35 * r && Math.abs(a[1] - b[1]) < 0.5 * r; };
    for (const P of I) { const Q = srThin(P, 0.13 * r); if (Q.length === 3 && two(Q[0], Q[2], Q[1])) return [P]; }
    for (let i = 0; i < I.length; i++) for (let j = i + 1; j < I.length; j++) if (st[i] && st[j]) { const E = [st[i].a, st[i].b], F = [st[j].a, st[j].b]; for (const p of [0, 1]) for (const q of [0, 1]) if (srD(E[p], F[q]) < 0.3 * r && two(E[1 - p], F[1 - q], laMid(E[p], F[q]))) return [I[i], I[j]]; } return null; };
  if (I.length === 2 && st[0] && st[1] && st[0].l > 0.9 * r && st[1].l > 0.9 * r) { const x = srCross(st[0].a, st[0].b, st[1].a, st[1].b), t = Math.abs(srMod(Math.atan2(st[0].d[1], st[0].d[0]) - Math.atan2(st[1].d[1], st[1].d[0]), Math.PI)); if (x && x[0] > 0.25 && x[0] < 0.75 && x[1] > 0.25 && x[1] < 0.75 && srD(x[2], c) < 0.45 * r && t > 0.6) return { alt: ['bulb', 'amm', 'volt'], sure: true }; }
  const v = V(false); if (v && v.length === I.length) return { alt: ['volt', 'amm', 'bulb'], sure: true };
  const a = V(true); if (a && I.length === a.length + 1) { const bar = I.find((P) => !a.includes(P)), s = srStraight(bar); if (s && Math.abs(s.d[1]) < 0.45 && s.l > 0.25 * r && s.l < 1.6 * r) return { alt: ['amm', 'volt', 'bulb'], sure: true }; }
  if (I.length === 1 && !st[0]) { const Q = srThin(I[0], 0.12 * r), w = box[2] - box[0], h = box[3] - box[1], back = I[0].some((p, i) => i && (p[0] - I[0][i - 1][0]) * Math.sign(I[0][I[0].length - 1][0] - I[0][0][0]) < -0.12 * r); if (!back && w > 0.8 * r && h < 1.1 * w && Q.length >= 4) return { alt: ['ac', 'bulb', 'amm', 'volt'], sure: false }; }
  return { alt: line.length === I.length && I.length <= 3 ? ['amm', 'volt', 'bulb'] : ['bulb', 'amm', 'volt'], sure: false };
}
const LA_NO = 'ยังอ่านรูปนี้เป็นวงจรไม่ได้';
function laCircuit(L0) {
  const L = laClean(L0), all = [].concat(...L); if (L.length < 2 || L.length > 70) return null; const D = srSize(all); if (D < 90) return null; const tol = laC(0.05 * D, 9, 24), P = [], notes = [];
  let S = L.map((p, i) => ({ i, p, l: srLen(p), s: srSize(p) })); const drop = new Set();
  /* small dots and small rings are contacts */
  const dots = S.filter((s) => s.s < 5).map((s) => { drop.add(s); return { c: s.p[0], r: 2 }; }); for (const s of S) if (!drop.has(s) && s.s < 0.062 * D && s.s < 17) { const g = laRing(s.p); if (g) { drop.add(s); dots.push(g); } }
  /* rings, with what is written in them */
  for (const s of S) { if (drop.has(s) || s.s > 0.42 * D) continue; const g = laRing(s.p); if (g) { s.g = g; } }
  const rings = S.filter((s) => s.g).sort((a, b) => b.g.r - a.g.r).filter((s, i, A) => !A.slice(0, i).some((t) => srD(t.g.c, s.g.c) < t.g.r)); for (const s of rings) { drop.add(s); s.in = S.filter((t) => t !== s && !drop.has(t) && t.p.every((q) => srD(q, s.g.c) < 1.22 * s.g.r)); for (const t of s.in) drop.add(t); } for (const s of S) if (s.g && !drop.has(s)) { if (rings.some((t) => srD(t.g.c, s.g.c) < t.g.r)) drop.add(s); }
  /* a small box with nothing in it: a resistor drawn the other way */
  const left = () => S.filter((s) => !drop.has(s)); const boxes = [];
  { const C = srChains(left().map((s) => s.p), Math.min(tol, 12)), now = left(); for (const c of C) { if (!c.shut) continue; const z = srSize(c.P); if (z > 0.42 * D || z < 0.07 * D) continue; const h = srShape(c.P, true); if (h.k !== 'poly' || h.L.length !== 4) { if (c.from.length === 1) notes.push('loop'); continue; } const e = h.L.map((q, i) => srD(q, h.L[(i + 1) % 4])), w = (e[0] + e[2]) / 2, v = (e[1] + e[3]) / 2, long = Math.max(w, v), thin = Math.min(w, v); if (long / thin < 1.45 || long / thin > 7) continue; /* every side is drawn: two plates side by side are not a box */ if (h.L.some((q, i) => { const m = laMid(q, h.L[(i + 1) % 4]); return !c.from.some((f) => laNear(now[f].p, m).d < 0.24 * thin); })) continue; const k = w > v ? 1 : 0, a = laMid(h.L[k], h.L[(k + 1) % 4]), b = laMid(h.L[(k + 2) % 4], h.L[(k + 3) % 4]); boxes.push({ a, b, w: thin, L: h.L }); for (const f of c.from) drop.add(now[f]); } }
  for (const b of boxes) for (const s of left()) if (s.p.every((q) => srIn(b.L, q[0], q[1]))) { b.in = 1; drop.add(s); }
  /* zigzags, cut out of the line they were drawn in */
  let W = []; const zigs = []; for (const s of left()) { const z = laZig(s.p, D); if (!z) { W.push({ p: s.p, i: s.i }); continue; } if (z.len > 0.55 * D || z.len < 0.06 * D) { W.push({ p: s.p, i: s.i }); continue; } zigs.push(z); for (const r of [z.before, z.after]) if (r && r.length > 1 && srLen(r) > 4) { const q = r.map((p) => p.slice()); if (r === z.before) q[q.length - 1] = z.a; else q[0] = z.b; W.push({ p: q, i: s.i }); } }
  /* plates: two or more short straight lines side by side, a wire at the middle of the first and of the last */
  const ends = () => { const E = []; for (const w of W) { const [a, b] = laEnds(w.p); E.push({ w, e: 0, q: a }, { w, e: 1, q: b }); } return E; };
  const flat = W.map((w) => ({ w, s: srStraight(w.p) })).filter((x) => x.s && x.s.l < 0.32 * D && x.s.l > Math.max(6, 0.028 * D)), used = new Set(), cells = [];
  const pair = (x, y) => { const a = x.s, b = y.s, t = Math.abs(srMod(Math.atan2(a.d[1], a.d[0]) - Math.atan2(b.d[1], b.d[0]), Math.PI)); if (t > 0.36) return null; const m = laMid(a.a, a.b), n = laMid(b.a, b.b), big = a.l > b.l ? a : b, along = Math.abs((n[0] - m[0]) * big.d[0] + (n[1] - m[1]) * big.d[1]), off = Math.abs((n[0] - m[0]) * -big.d[1] + (n[1] - m[1]) * big.d[0]); return off > 2.5 && off < Math.min(0.115 * D, 1.15 * big.l) && along < 0.36 * big.l ? { off, m, n } : null; };
  for (const x of flat) { if (used.has(x)) continue; const G = [x]; for (let k = 0; k < 6; k++) { let b = null; for (const y of flat) if (!used.has(y) && !G.includes(y)) for (const z of [G[0], G[G.length - 1]]) { const q = pair(z, y); if (q && (!b || q.off < b.off)) b = { off: q.off, y, z }; } if (!b) break; if (b.z === G[0] && G.length > 1) G.unshift(b.y); else G.push(b.y); }
    if (G.length < 2) continue; const d = G.reduce((q, z) => (z.s.l > q.s.l ? z : q)).s.d, nrm = [-d[1], d[0]], mid = (z) => laMid(z.s.a, z.s.b), pos = (z) => mid(z)[0] * nrm[0] + mid(z)[1] * nrm[1]; G.sort((p, q) => pos(p) - pos(q)); const first = G[0], last = G[G.length - 1], mine = new Set(G.map((z) => z.w));
    const meet = (z, side) => { let b = null; for (const E of ends()) { if (mine.has(E.w)) continue; const n = laNear([z.s.a, z.s.b], E.q), t = n.s / z.s.l, o = ((E.q[0] - mid(z)[0]) * nrm[0] + (E.q[1] - mid(z)[1]) * nrm[1]) * side; if (n.d < Math.max(tol, 0.35 * z.s.l) && t > 0.12 && t < 0.88 && o > -0.6 * tol && (!b || n.d < b.d)) b = { d: n.d, E }; } return b; };
    const a = meet(first, -1), b = meet(last, 1); if (!a || !b || a.E === b.E) continue; const len = G.map((z) => z.s.l), odd = laMed(len.filter((_, i) => i % 2)), even = laMed(len.filter((_, i) => !(i % 2))), r = Math.min(odd, even) / Math.max(odd, even), n = G.length; for (const z of G) used.add(z);
    const c = { a: mid(first), b: mid(last), w: Math.max(...len), n, plus: len[0] > len[n - 1] ? 'a' : 'b' }; if (n % 2 === 0 && r < 0.68) { c.k = 'bat'; c.alt = ['bat', 'cap']; c.sure = true; } else if (n === 2) { c.k = r > 0.9 ? 'cap' : 'bat'; c.alt = r > 0.9 ? ['cap', 'bat'] : ['bat', 'cap']; c.sure = false; } else { c.k = 'bat'; c.alt = ['bat', 'cap']; c.sure = false; } if (n % 2) c.plus = 'a'; cells.push(c); a.E.w.p[a.E.e ? a.E.w.p.length - 1 : 0] = c.a; b.E.w.p[b.E.e ? b.E.w.p.length - 1 : 0] = c.b;
  }
  W = W.filter((w) => ![...used].some((z) => z.w === w));
  /* wires drawn through a ring, a box or the plates are cut there */
  const T = []; const add = (o) => { o.id = P.length; P.push(o); T.push({ p: o, e: 0, q: o.a }, { p: o, e: 1, q: o.b }); };
  const cutBy = (inside) => { const O = []; for (const w of W) { const Q = srEven(w.p, Math.max(2, Math.ceil(srLen(w.p) / 2.5))); let run = []; const put = () => { if (run.length > 1) O.push({ p: srThin(run, 0.5), i: w.i }); run = []; }; let any = false; for (const q of Q) { if (inside(q)) { any = true; put(); } else run.push(q); } if (any) put(); else O.push(w); } W = O; };
  for (const c of cells) add({ k: c.k, a: c.a, b: c.b, alt: c.alt, sure: c.sure, n: c.n, plus: c.plus, at: laMid(c.a, c.b), w: c.w });
  for (const z of zigs) add({ k: 'res', a: z.a, b: z.b, alt: ['res', 'ind'], sure: z.c >= 4, at: laMid(z.a, z.b), w: 2 * z.amp });
  for (const b of boxes) { cutBy((q) => srIn(b.L, q[0], q[1])); add({ k: 'res', a: b.a, b: b.b, alt: ['res', 'bulb'], sure: !b.in, at: laMid(b.a, b.b), w: b.w }); }
  for (const s of rings) { const { c, r } = s.g; cutBy((q) => srD(q, c) < 0.9 * r); const E = ends().filter((x) => Math.abs(srD(x.q, c) - r) < Math.max(tol, 0.35 * r)); if (E.length < 2) { if (r < 0.07 * D && !E.length) continue; notes.push('end'); }
    /* the two sides where the wires come in */
    let a = null, b = null, far = 0; for (const x of E) for (const y of E) { const t = Math.abs(laTurn(laAng(c, x.q) - laAng(c, y.q))); if (t > far) { far = t; a = laAng(c, x.q); b = laAng(c, y.q); } } if (far < 1.2) { if (!E.length) continue; a = laAng(c, E[0].q); b = a + Math.PI; }
    const g = laSign(s.in.map((t) => t.p), c, r); add({ k: g.alt[0], a: [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)], b: [c[0] + r * Math.cos(b), c[1] + r * Math.sin(b)], alt: g.alt, sure: g.sure, at: c, w: 2 * r }); }
  /* writing beside the parts is small and touches nothing: left alone */
  const isEnd = (q, w) => W.some((v) => v !== w && laNear(v.p, q).d < tol) || T.some((t) => srD(t.q, q) < tol) || dots.some((g) => srD(g.c, q) < tol + g.r); let words = 0;
  W = W.filter((w) => { const l = srLen(w.p), [a, b] = laEnds(w.p); if (l < 0.03 * D && l < 7) return false; if (srSize(w.p) < 0.2 * D && !isEnd(a, w) && !isEnd(b, w)) { words++; return false; } return true; });
  /* a switch: the arm leaves the end of one wire at a slant and its other end is free, the next wire begins further on */
  const joinDots = (q) => { for (const g of dots) if (srD(g.c, q) < g.r + tol * 0.4) return g.c; return q; };
  for (const w of W) for (const e of [0, w.p.length - 1]) w.p[e] = joinDots(w.p[e]).slice();
  const touch = (q, not, but) => { const far = (p) => !but || srD(p, but) > 0.6 * tol; return ends().some((x) => !not.includes(x.w) && srD(x.q, q) < tol && far(x.q)) || W.some((v) => { if (not.includes(v)) return false; const n = laNear(v.p, q); return n.d < (but ? tol : 0.7 * tol) && far(n.p); }) || T.some((t) => srD(t.q, q) < tol && far(t.q)); };
  for (const w of W.slice()) { if (!W.includes(w)) continue; for (const e of [1, 0]) {
    const Q = e ? srThin(w.p, Math.max(3, 0.02 * D)) : srThin(w.p, Math.max(3, 0.02 * D)).reverse(), n = Q.length, free = Q[n - 1], hinge = Q[n - 2], l = srD(hinge, free); if (l < 0.05 * D || l > 0.4 * D) continue; const whole = n === 2; if (whole && !touch(hinge, [w])) continue;
    let b = null; for (const x of ends().concat(T.map((t) => ({ w: null, q: t.q })))) { if (x.w === w || (whole && srD(x.q, hinge) < tol)) continue; const d = srD(hinge, x.q), t = Math.abs(laTurn(laAng(hinge, free) - laAng(hinge, x.q))); if (d > 0.55 * l && d < 1.85 * l && t > 0.12 && t < 1.32 && (!b || d < b.d)) b = { d, q: x.q, t, w: x.w }; } if (!b || srD(free, b.q) < 0.22 * l || touch(free, [w], b.q)) continue;
    if (!whole) { const t = Math.abs(laTurn(laAng(hinge, free) - laAng(Q[n - 3], hinge))); if (t < 0.12) continue; }
    add({ k: 'sw', a: hinge.slice(), b: b.q.slice(), alt: ['sw', 'wire'], sure: b.t > 0.17 && srD(free, b.q) > 0.16 * l, at: laMid(laMid(hinge, b.q), free), w: 0.4 * l }); if (whole) W.splice(W.indexOf(w), 1); else { const k = Q.slice(0, n - 1); w.p = e ? k : k.reverse(); } break; } }
  if (!P.length || !W.length) return P.length || rings.length || zigs.length ? { say: LA_NO + ' ลากสายไฟให้ถึงทุกชิ้น' } : null;
  /* ----- joints ----- */
  const N = []; const node = (q) => { N.push({ q: q.slice(), up: N.length }); return N.length - 1; }, find = (i) => { while (N[i].up !== i) i = N[i].up = N[N[i].up].up; return i; }, join = (i, j) => { i = find(i); j = find(j); if (i !== j) N[j].up = i; };
  for (const t of T) t.n = node(t.q); const wires = []; for (const w of W) { const Q = srThin(w.p, Math.max(3.4, 0.021 * D)); wires.push({ V: Q.map((q, i) => node(q)), i: w.i }); }
  const tip = []; for (const w of wires) tip.push([w, w.V[0]], [w, w.V[w.V.length - 1]]); const deg = new Set();
  for (const [w, v] of tip) { const q = N[v].q; let hit = false; /* the nearest terminal, else other ends, else the side of a wire */
    let b = null; for (const t of T) { const d = srD(t.q, q); if (d < tol * 1.15 && (!b || d < b.d)) b = { d, n: t.n, t }; } if (b) { join(b.n, v); b.t.on = 1; hit = true; } if (!hit) for (const [x, u] of tip) if (u !== v && !T.some((t) => srD(t.q, N[u].q) < tol * 1.15) && !(x === w && w.V.length < 3) && srD(N[u].q, q) < tol * (x === w ? 1.5 : 1)) { join(v, u); hit = true; if (x !== w && srD(N[u].q, q) > Math.max(8, 0.033 * D)) notes.push('slant'); }
    if (!hit) { let c = null; for (const x of wires) for (let i = 1; i < x.V.length; i++) { if (x === w && (x.V[i] === v || x.V[i - 1] === v)) continue; const n = laNear([N[x.V[i - 1]].q, N[x.V[i]].q], q); if (n.d < tol && (!c || n.d < c.d)) c = { d: n.d, x, i, p: n.p }; } if (c) { const m = node(c.p); c.x.V.splice(c.i, 0, m); join(m, v); hit = true; } }
    if (!hit) deg.add(v); }
  /* terminals no wire end came to: the side of a wire or another terminal */
  for (const t of T) if (!t.on) { let c = null; for (const o of T) if (o.p !== t.p && srD(o.q, t.q) < tol && (!c || srD(o.q, t.q) < c.d)) c = { d: srD(o.q, t.q), n: o.n }; if (c) { join(c.n, t.n); t.on = 1; continue; } for (const x of wires) for (let i = 1; i < x.V.length; i++) { const n = laNear([N[x.V[i - 1]].q, N[x.V[i]].q], t.q); if (n.d < tol && (!c || n.d < c.d)) c = { d: n.d, x, i, p: n.p }; } if (c) { const m = node(c.p); c.x.V.splice(c.i, 0, m); join(m, t.n); t.on = 1; } }
  /* two loose ends that look at each other over a small gap: is it joined? */
  const loose = [...deg]; for (let i = 0; i < loose.length; i++) for (let j = i + 1; j < loose.length; j++) { const a = N[loose[i]].q, b = N[loose[j]].q, d = srD(a, b); if (d < 0.17 * D && deg.has(loose[i]) && deg.has(loose[j])) { deg.delete(loose[i]); deg.delete(loose[j]); const o = { id: P.length, k: 'wire', a, b, alt: ['wire', 'sw', 'bat'], sure: false, at: laMid(a, b), w: 12, gap: 1 }; P.push(o); T.push({ p: o, e: 0, q: a, n: loose[i], on: 1 }, { p: o, e: 1, q: b, n: loose[j], on: 1 }); } }
  if (deg.size) notes.push('loose'); if (T.some((t) => !t.on)) notes.push('end');
  /* wires that cross without an end there */
  for (let i = 0; i < wires.length; i++) for (let j = i; j < wires.length; j++) for (let a = 1; a < wires[i].V.length; a++) for (let b = i === j ? a + 2 : 1; b < wires[j].V.length; b++) { const A = N[wires[i].V[a - 1]].q, B = N[wires[i].V[a]].q, C = N[wires[j].V[b - 1]].q, E = N[wires[j].V[b]].q; if ([wires[j].V[b - 1], wires[j].V[b]].some((v) => [wires[i].V[a - 1], wires[i].V[a]].some((u) => find(u) === find(v)))) continue; const x = srCross(A, B, C, E); if (x && x[0] > 0.04 && x[0] < 0.96 && x[1] > 0.04 && x[1] < 0.96) { if (dots.some((g) => srD(g.c, x[2]) < tol)) { const m = node(x[2]), k = node(x[2]); wires[i].V.splice(a, 0, m); wires[j].V.splice(b, 0, k); join(m, k); } else notes.push('cross'); } }
  /* a piece at a slant may be an arm of a switch that touches, or a wire: said, not decided */
  for (const w of W) { const Q = srThin(w.p, Math.max(3.4, 0.014 * D)); for (let i = 1; i < Q.length; i++) { const t = Math.abs(srMod(laAng(Q[i - 1], Q[i]), Math.PI / 2)); const e = i === 1 ? Q[0] : i === Q.length - 1 ? Q[i] : null, arm = e && !T.some((x) => srD(x.q, e) < tol) && srD(Q[i - 1], Q[i]) < 0.3 * D; if (t > (arm ? 0.16 : 0.4) && srD(Q[i - 1], Q[i]) > 0.055 * D) notes.push('slant'); } }
  /* ----- set straight: nearly level and nearly upright ways become so ----- */
  const E = []; for (const t of P) { const [x, y] = T.filter((q) => q.p === t); E.push({ a: x.n, b: y.n, p: t }); } for (const w of wires) for (let i = 1; i < w.V.length; i++) E.push({ a: w.V[i - 1], b: w.V[i], w });
  const sum = new Map(); N.forEach((n, i) => { const f = find(i), s = sum.get(f) || [0, 0, 0]; s[0] += n.q[0]; s[1] += n.q[1]; s[2]++; sum.set(f, s); }); for (const [f, s] of sum) N[f].q = [s[0] / s[2], s[1] / s[2]];
  const ux = N.map((_, i) => i), uy = ux.slice(), fi = (u, i) => { while (u[i] !== i) i = u[i] = u[u[i]]; return i; }, un = (u, i, j) => { u[fi(u, j)] = fi(u, i); }; for (const e of E) { e.a = find(e.a); e.b = find(e.b); const a = N[e.a].q, b = N[e.b].q, dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]); if (e.a === e.b) continue; if (dy < 0.36 * dx || (dy < 0.5 * dx && dy < tol)) un(uy, e.a, e.b); else if (dx < 0.36 * dy || (dx < 0.5 * dy && dx < tol)) un(ux, e.a, e.b); }
  /* lines of the same height, close together, are one height */
  for (const [u, k] of [[ux, 0], [uy, 1]]) { const g = new Map(); for (const f of sum.keys()) { const r = fi(u, f), s = g.get(r) || [0, 0]; s[0] += N[f].q[k]; s[1]++; g.set(r, s); } const V = [...g].map(([r, s]) => ({ r, v: s[0] / s[1], n: s[1] })).sort((a, b) => a.v - b.v), M = new Map(); let run = []; const put = () => { if (!run.length) return; const n = run.reduce((q, x) => q + x.n, 0), v = run.reduce((q, x) => q + x.v * x.n, 0) / n; for (const x of run) M.set(x.r, v); run = []; }; for (const x of V) { if (run.length && (x.v - run[0].v > 0.55 * tol || E.some((e) => { if (!e.p) return false; const a = fi(u, e.a), b = fi(u, e.b); return a !== b && ((a === x.r && run.some((y) => y.r === b)) || (b === x.r && run.some((y) => y.r === a))); }))) put(); run.push(x); } put(); for (const f of sum.keys()) N[f].v = Object.assign(N[f].v || [], { [k]: M.get(fi(u, f)) }); }
  const at = (i) => { const v = N[find(i)].v; return [v[0], v[1]]; }, Wo = [], seen = new Set();
  /* wires alone that go round in a ring: a sign that was not read */
  { const up = N.map((_, i) => i), f = (i) => { while (up[i] !== i) i = up[i]; return i; }, S2 = new Set(); for (const e of E) { if (!e.w || e.a === e.b) continue; const k = Math.min(e.a, e.b) + '|' + Math.max(e.a, e.b); if (S2.has(k)) continue; S2.add(k); const a = f(e.a), b = f(e.b); if (a === b) notes.push('loop'); else up[b] = a; } }
  /* a wire that overshoots a corner or a sign and comes back is only as long as it has to be, unless something joins there */
  for (const w of wires) for (let i = 1; i + 1 < w.V.length; i++) { const [a, b, c] = [i - 1, i, i + 1].map((k) => at(w.V[k])), u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], l = Math.hypot(...u) * Math.hypot(...v); if (l < 1 || (u[0] * v[0] + u[1] * v[1]) > -0.98 * l || E.some((e) => e.w !== w && (e.a === find(w.V[i]) || e.b === find(w.V[i])))) continue; E.forEach((e) => { if (e.w === w && e.a === find(w.V[i - 1]) && e.b === find(w.V[i])) e.b = find(w.V[i + 1]); else if (e.w === w && e.a === find(w.V[i]) && e.b === find(w.V[i + 1])) e.gone = 1; }); w.V.splice(i, 1); i--; }
  for (const e of E.filter((x) => x.p).concat(E.filter((x) => !x.p))) { if (e.gone) continue; const a = at(e.a), b = at(e.b); if (e.p) { if (srD(a, b) < 4) { notes.push('tight'); e.p.sure = false; continue; } e.p.na = e.a; e.p.nb = e.b; e.p.a = a; e.p.b = b; } else { if (srD(a, b) < 1) continue; /* never along a sign itself */ if (P.some((p) => p.na != null && laNear([p.a, p.b], a).d < 0.8 && laNear([p.a, p.b], b).d < 0.8)) continue; const k = [a, b].map((q) => q.map((v) => Math.round(v)).join()).sort().join('|'); if (!seen.has(k)) { seen.add(k); Wo.push([a, b]); } } }
  const parts = P.filter((p) => p.na != null); if (!parts.length) return { say: LA_NO }; laRoom(parts, Wo, D);
  const src = parts.some((p) => p.k === 'bat' || p.k === 'ac'), one = laWhole(parts, Wo); if (!one) notes.push('apart'); if (one === 2) notes.push('short'); /* a part no current could ever go round through is likely something else */ if (one && parts.some((p, i) => !laRound(parts, Wo, i))) notes.push('out'); const bad = ['out', 'end', 'loose', 'cross', 'apart', 'tight', 'slant', 'short', 'loop'].filter((n) => notes.includes(n));
  return { P: parts.map((p) => ({ k: p.k, /* a battery goes from its short plate (minus) to its long one (plus), as in cktdraw.js */ a: p.k === 'bat' && p.plus === 'a' ? p.b : p.a, b: p.k === 'bat' && p.plus === 'a' ? p.a : p.b, alt: p.alt, sure: p.sure, at: p.at, w: p.w, n: p.n })), W: Wo, D, sure: parts.every((p) => p.sure) && !bad.length && src, likely: one > 0 && parts.length > 1 && deg.size < 2 && (src || parts.filter((p) => p.sure).length > 1), src, notes: bad, words };
}
/* a part needs room for its sign: it takes half of the straight wire that goes on from it */
function laRoom(P, W, D) {
  const need = Math.max(62, 0.13 * D), eq = (a, b) => Math.abs(a[0] - b[0]) < 0.6 && Math.abs(a[1] - b[1]) < 0.6;
  for (const p of P) for (const e of ['a', 'b']) { const o = e === 'a' ? 'b' : 'a', l = srD(p.a, p.b); if (l >= need) break; const q = p[e], u = [(q[0] - p[o][0]) / l, (q[1] - p[o][1]) / l], on = W.filter((w) => eq(w[0], q) || eq(w[1], q)); if (on.length !== 1 || P.some((x) => x !== p && (eq(x.a, q) || eq(x.b, q)))) continue; const w = on[0], z = eq(w[0], q) ? w[1] : w[0], m = srD(q, z), t = (z[0] - q[0]) * u[0] + (z[1] - q[1]) * u[1]; if (t < 0.97 * m) continue;
    const other = P.some((x) => x !== p && (eq(x.a, z) || eq(x.b, z))), go = Math.min((need - l) / (e === 'a' ? 2 : 1), m * (other ? 0.45 : 0.85)), n = [q[0] + u[0] * go, q[1] + u[1] * go]; if (eq(w[0], q)) w[0] = n; else w[1] = n; p[e] = n; }
}
/* is every part joined to the others? 0 no, 1 yes, 2 yes, but a wire goes from one end of a part to its other end */
function laWhole(P, W) {
  const K = [], up = [], f = (i) => { while (up[i] !== i) i = up[i]; return i; }, id = (q) => { let i = K.findIndex((k) => Math.abs(k[0] - q[0]) < 0.8 && Math.abs(k[1] - q[1]) < 0.8); if (i < 0) { i = K.length; K.push([q[0], q[1]]); up.push(i); } return i; };
  const T = P.map((p) => [id(p.a), id(p.b)]); for (const w of W) { const a = id(w[0]), b = id(w[1]); up[f(b)] = f(a); } for (const w of W) K.forEach((q, i) => { if (laNear(w, q).d < 0.8) up[f(i)] = f(id(w[0])); });
  const short = T.some(([a, b]) => f(a) === f(b)); for (const [a, b] of T) up[f(b)] = f(a); return new Set(up.map((_, i) => f(i))).size === 1 ? (short ? 2 : 1) : 0;
}
/* do the ends of part n meet by way of the others? */
function laRound(P, W, n) {
  const R = [], hit = (e, g) => laNear(e, g[0]).d < 0.8 || laNear(e, g[1]).d < 0.8 || laNear(g, e[0]).d < 0.8 || laNear(g, e[1]).d < 0.8; for (const w of W) { const G = [w]; for (let i = R.length - 1; i >= 0; i--) if (R[i].some((e) => hit(e, w))) G.push(...R.splice(i, 1)[0]); R.push(G); }
  const at = (q) => { let i = R.findIndex((g) => g.some((e) => laNear(e, q).d < 0.8)); if (i < 0) { i = R.length; R.push([[q, q]]); } return R[i]; };
  P.forEach((p, i) => { if (i === n) return; const a = at(p.a), b = at(p.b); if (a !== b) { a.push(...b); R.splice(R.indexOf(b), 1); } }); return at(P[n].a) === at(P[n].b);
}

/* ---------- magnets and coils ---------- */
/* the letter beside a pole: 'N', 'S' or '' */
function laPole(G) {
  const all = [].concat(...G); if (!all.length) return ''; const b = srBox(all), w = b[2] - b[0], h = b[3] - b[1]; if (h < 5 || w < 0.2 * h || w > 2.2 * h) return ''; const N = (p) => [(p[0] - b[0]) / w, (p[1] - b[1]) / h];
  const seg = []; for (const P of G) { const Q = srThin(P, 0.15 * h).map(N); for (let i = 1; i < Q.length; i++) if (Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]) > 0.3) seg.push([Q[i - 1], Q[i]]); }
  const up = seg.filter(([a, c]) => Math.abs(a[0] - c[0]) < 0.36 && Math.abs(a[1] - c[1]) > 0.6), dg = seg.filter(([a, c]) => { const [t, l] = a[1] < c[1] ? [a, c] : [c, a]; return l[0] - t[0] > 0.45 && l[1] - t[1] > 0.5; }), L = up.some(([a, c]) => (a[0] + c[0]) / 2 < 0.34), R = up.some(([a, c]) => (a[0] + c[0]) / 2 > 0.66);
  if (G.length <= 3 && L && R && dg.length === 1 && seg.length === 3) return 'N';
  if (G.length === 1) { const Q = srEven(G[0], 21).map(N); if (Q[0][1] > Q[20][1]) Q.reverse(); /* from the top: to the left, across to the right, back to the left */ const l = Math.min(...Q.slice(1, 10).map((p) => p[0])), r = Math.max(...Q.slice(10, 20).map((p) => p[0])), down = Q.every((p, i) => i < 3 || p[1] > Q[i - 3][1] - 0.2); if (down && Q[0][0] > 0.55 && l < 0.3 && r > 0.7 && Q[20][0] < 0.45 && Q[0][1] < 0.32 && Q[20][1] > 0.68 && !srStraight(G[0])) return 'S'; }
  return '';
}
function laGroups(L, gap) { const G = L.map((P) => [P]); for (let go = true; go;) { go = false; out: for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const a = srBox([].concat(...G[i])), b = srBox([].concat(...G[j])); if (a[0] - gap < b[2] && b[0] - gap < a[2] && a[1] - gap < b[3] && b[1] - gap < a[3]) { G[i] = G[i].concat(G[j]); G.splice(j, 1); go = true; break out; } } } return G; }
/* turns of a coil: loops one after the other along a line, drawn in one stroke, or many leaning strokes or rings side by side */
function laCoil(L, D) {
  const big = L.slice().sort((a, b) => srLen(b) - srLen(a))[0], one = (P) => { const n = Math.max(40, Math.round(srLen(P) / 4)), E = srEven(P, n); let t = 0; for (let i = 2; i < n; i++) t += laTurn(laAng(E[i - 1], E[i]) - laAng(E[i - 2], E[i - 1])); const N = Math.abs(t) / (2 * Math.PI); if (N < 2.4) return null; const f = srLine(E), u = E.map((p) => (p[0] - f.c[0]) * f.d[0] + (p[1] - f.c[1]) * f.d[1]), v = E.map((p) => -(p[0] - f.c[0]) * f.d[1] + (p[1] - f.c[1]) * f.d[0]), len = Math.max(...u) - Math.min(...u), h = Math.max(...v) - Math.min(...v); return len > 0.9 * h ? { N: Math.round(N), len, h, d: f.d, c: laMid([Math.min(...E.map((p) => p[0])), Math.min(...E.map((p) => p[1]))], [Math.max(...E.map((p) => p[0])), Math.max(...E.map((p) => p[1]))]) } : null; };
  const a = one(big); if (a && srLen(big) > 0.55 * L.reduce((s, P) => s + srLen(P), 0)) return Object.assign(a, { sure: a.N >= 3 });
  /* rings or bows side by side */
  const O = L.map((P) => ({ P, b: srBox(P) })).filter((o) => { const w = o.b[2] - o.b[0], h = o.b[3] - o.b[1]; return h > 0.2 * D && w < 0.75 * h && !srStraight(o.P); }); if (O.length < 3) return null; O.sort((p, q) => p.b[0] - q.b[0]); const h = laMed(O.map((o) => o.b[3] - o.b[1])), same = O.filter((o) => Math.abs(o.b[3] - o.b[1] - h) < 0.3 * h && Math.abs((o.b[1] + o.b[3]) / 2 - laMed(O.map((q) => (q.b[1] + q.b[3]) / 2))) < 0.25 * h); if (same.length < 3) return null; const X = same.map((o) => (o.b[0] + o.b[2]) / 2), st = X.slice(1).map((x, i) => x - X[i]), m = laMed(st); if (st.some((s) => s < 0.3 * m || s > 2 * m) || m > 1.3 * h) return null; const all = [].concat(...same.map((o) => o.P)), b = srBox(all); return { N: same.length, len: b[2] - b[0], h, d: [1, 0], c: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], sure: false };
}
function laMagnet(L0) {
  const L = laClean(L0).filter((P) => srLen(P) > 3); if (!L.length || L.length > 30) return null; const D = srSize([].concat(...L)); if (D < 60) return null; const tol = laC(0.06 * D, 6, 18), coil = laCoil(L, D); if (coil) { const lv = Math.abs(srMod(Math.atan2(coil.d[1], coil.d[0]), Math.PI)); return { k: 'sol', at: coil.c, len: coil.len, h: coil.h, N: laC(coil.N, 2, 20), up: lv > 0.6, sure: coil.sure, ask: '' }; }
  const C = srChains(L, tol).map((c) => Object.assign(c, { z: srSize(c.P) })), O = C.filter((c) => c.shut && c.z > 0.22 * D); if (!O.length) return null;
  const letters = (area, body) => { /* small writing in it or beside it, as groups with their middles */ const R = L.filter((P, i) => !body.includes(i) && srSize(P) < 0.95 * Math.max(area.t, 20)); return laGroups(R, Math.max(3, 0.1 * area.t)).map((G) => { const b = srBox([].concat(...G)); return { c: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], s: laPole(G) }; }); };
  const body = [].concat(...O.map((c) => c.from)), bars = [];
  for (const c of O) { if (O.some((o) => o !== c && Math.abs(srArea(o.P)) > Math.abs(srArea(c.P)) && srIn(o.P, c.P[0][0], c.P[0][1]))) continue; const h = srShape(c.P, true); if (h.k === 'poly' && h.L.length === 4) { const e = h.L.map((q, i) => srD(q, h.L[(i + 1) % 4])), w = (e[0] + e[2]) / 2, v = (e[1] + e[3]) / 2, l = Math.max(w, v), t = Math.min(w, v); if (l / t < 1.7 || l / t > 9 || Math.abs(e[0] - e[2]) > 0.25 * w + 4 || Math.abs(e[1] - e[3]) > 0.3 * v + 4) return null; const k = w > v ? 1 : 0, a = laMid(h.L[k], h.L[(k + 1) % 4]), b = laMid(h.L[(k + 2) % 4], h.L[(k + 3) % 4]); bars.push({ a, b, l, t, c: laMid(a, b) }); } else bars.push({ x: c, h }); }
  if (bars.length === 1 && bars[0].x) { const u = laShoe(bars[0].x.P); if (!u) return null; const w = letters({ t: u.w }, body), near = (p) => w.filter((g) => srD(g.c, p) < 2.6 * u.w + 10).sort((a, b) => srD(a.c, p) - srD(b.c, p))[0]; const A = near(u.p1), B = near(u.p2), q = laWho(A, B); if (!q.mark && L.some((P, i) => !body.includes(i))) q.sure = false; return Object.assign({ k: 'shoe', sure: q.sure && u.sure, ask: q.sure ? '' : 'pole', n: q.n, mark: q.mark }, u); }
  if (!bars.length || bars.length > 2 || bars.some((b) => b.x)) return null; const w = letters(bars[0], body); let sure = true, mark = false; for (const b of bars) { const near = (p, o) => w.filter((g) => srD(g.c, p) < 0.42 * b.l && srD(g.c, p) < srD(g.c, o)).sort((x, y) => srD(x.c, p) - srD(y.c, p))[0], q = laWho(near(b.a, b.b), near(b.b, b.a)); b.n = q.n; b.mark = q.mark; if (!q.sure) sure = false; if (q.mark) mark = true; }
  /* a line across the middle, or letters, say it is a magnet; an empty oblong may be anything */
  const half = bars.every((b) => L.some((P, i) => { const s = !body.includes(i) && srStraight(P); return s && srD(laMid(s.a, s.b), b.c) < 0.2 * b.l && s.l > 0.5 * b.t && s.l < 1.7 * b.t; }));
  if (!mark && L.some((P, i) => { if (body.includes(i)) return false; const s = srStraight(P); return !s || !bars.some((b) => srD(laMid(s.a, s.b), b.c) < 0.2 * b.l); })) sure = false;
  return { k: bars.length === 2 ? 'bars' : 'bar', B: bars, sure: sure && (mark || half), maybe: !mark && !half, ask: sure ? '' : 'pole', mark };
}
/* which end is N, from the letters at the two ends (a and b). Letters that say nothing sure are asked about; no letters: any way is right */
function laWho(A, B) { const a = A ? A.s : '', b = B ? B.s : '', mark = !!(A || B); if (a === 'N' && b !== 'N') return { n: 'a', sure: true, mark }; if (b === 'N' && a !== 'N') return { n: 'b', sure: true, mark }; if (a === 'S' && b !== 'S') return { n: 'b', sure: true, mark }; if (b === 'S' && a !== 'S') return { n: 'a', sure: true, mark }; return { n: 'b', sure: !mark, mark }; }
/* a thick U: two legs side by side, open at one end. p1 and p2 the middles of its ends */
function laShoe(P) {
  const b = srBox(P), A = Math.abs(srArea(P)), Q = srEven(P, 140, true), n = 140, hull = laHull(Q), fill = A / Math.abs(srArea(hull)); if (fill > 0.86 || fill < 0.25) return null;
  /* the mouth: the longest straight side of the hull that the outline does not follow */
  let m = null; for (let i = 0; i < hull.length; i++) { const p = hull[i], q = hull[(i + 1) % hull.length], l = srD(p, q); if (!m || l > m.l) { let deep = 0; const c = laMid(p, q); for (const z of Q) if (srIn(hull, z[0], z[1])) deep = Math.max(deep, 0); const away = Math.min(...Q.map((z) => srD(z, c))); if (away > 0.09 * l + 3) m = { l, p, q, away, c }; } } if (!m) return null;
  const u0 = [(m.q[0] - m.p[0]) / m.l, (m.q[1] - m.p[1]) / m.l]; let o = [-u0[1], u0[0]]; const g = Q.reduce((s, z) => [s[0] + z[0] / n, s[1] + z[1] / n], [0, 0]); if ((m.c[0] - g[0]) * o[0] + (m.c[1] - g[1]) * o[1] < 0) o = [-o[0], -o[1]]; const v0 = [-o[1], o[0]];
  /* a cut across both legs a little inside the mouth gives four crossings */
  const cut = (t) => { const c = [m.c[0] - o[0] * t, m.c[1] - o[1] * t], X = []; for (let i = 0; i < n; i++) { const p = Q[i], q = Q[(i + 1) % n], a = (p[0] - c[0]) * o[0] + (p[1] - c[1]) * o[1], e = (q[0] - c[0]) * o[0] + (q[1] - c[1]) * o[1]; if ((a > 0) !== (e > 0)) { const f = a / (a - e), z = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; X.push((z[0] - m.c[0]) * v0[0] + (z[1] - m.c[1]) * v0[1]); } } return X.sort((x, y) => x - y); };
  const deepest = Math.max(...Q.map((z) => -((z[0] - m.c[0]) * o[0] + (z[1] - m.c[1]) * o[1]))), C = [0.12, 0.2, 0.3].map((f) => cut(f * deepest)); if (!C.every((x) => x.length === 4)) return null; const x = C[1], w1 = x[1] - x[0], w2 = x[3] - x[2], w = (w1 + w2) / 2, gap = (x[2] + x[3] - x[0] - x[1]) / 2; if (Math.min(w1, w2) / Math.max(w1, w2) < 0.55 || gap < 1.35 * w || deepest < 0.8 * gap || deepest > 3.4 * gap) return null;
  const at = (s, t) => [m.c[0] + v0[0] * s - o[0] * t, m.c[1] + v0[1] * s - o[1] * t], c1 = (x[0] + x[1]) / 2, c2 = (x[2] + x[3]) / 2; return { p1: at(c1, 0), p2: at(c2, 0), w, gap, deep: deepest, o, at: at((c1 + c2) / 2, deepest / 2), sure: fill < 0.8, b };
}
function laHull(P) { const Q = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = (L) => { const o = []; for (const p of L) { while (o.length > 1 && x(o[o.length - 2], o[o.length - 1], p) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return h(Q).concat(h(Q.reverse())); }

/* ---------- the outline of a thing ---------- */
const LA_G = 220;
/* the largest piece that is set in a mask of w by h, as an outline in cells; share: how much of all that is set belongs to it */
function laMask(M, w, h) {
  const lab = new Int32Array(w * h); let best = 0, id = 0, big = 0, all = 0; const q = new Int32Array(w * h); for (let s = 0; s < w * h; s++) { if (!M[s] || lab[s]) continue; id++; let a = 0, b = 0; q[b++] = s; lab[s] = id; while (a < b) { const i = q[a++], x = i % w; if (x > 0 && M[i - 1] && !lab[i - 1]) { lab[i - 1] = id; q[b++] = i - 1; } if (x < w - 1 && M[i + 1] && !lab[i + 1]) { lab[i + 1] = id; q[b++] = i + 1; } if (i >= w && M[i - w] && !lab[i - w]) { lab[i - w] = id; q[b++] = i - w; } if (i < w * (h - 1) && M[i + w] && !lab[i + w]) { lab[i + w] = id; q[b++] = i + w; } } all += b; if (b > big) { big = b; best = id; } } if (!big) return null;
  /* round it along the edges of the cells, the piece on the right hand */
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && lab[y * w + x] === best; let sx = -1, sy = -1; out: for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) { sx = x; sy = y; break out; }
  const P = []; let x = sx, y = sy, d = 0; const go = [[1, 0], [0, 1], [-1, 0], [0, -1]]; do { P.push([x, y]); const L = [[on(x, y - 1), on(x, y)], [on(x, y), on(x - 1, y)], [on(x - 1, y), on(x - 1, y - 1)], [on(x - 1, y - 1), on(x, y - 1)]][d]; if (L[0]) d = (d + 3) % 4; else if (!L[1]) d = (d + 1) % 4; x += go[d][0]; y += go[d][1]; } while ((x !== sx || y !== sy) && P.length < 8 * (w + h) * 4);
  return { P, n: big, share: big / all };
}
/* steps of the cells taken out: every point becomes the mean of its neighbours, then as few as keep the shape */
function laSmooth(P, e) { const n = P.length; let Q = srEven(P, Math.max(24, Math.min(260, n)), true); for (let r = 0; r < 3; r++) Q = Q.map((p, i) => { const m = Q.length, a = Q[(i + m - 1) % m], b = Q[(i + 1) % m]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }); const k = Q.length >> 1, A = srThin(Q.slice(0, k + 1), e), B = srThin(Q.slice(k).concat([Q[0]]), e); return A.concat(B.slice(1, -1)); }
function laBody(L0) {
  const L = laClean(L0); if (!L.length) return null; const all = [].concat(...L), b = srBox(all), D = Math.max(b[2] - b[0], b[3] - b[1]); if (D < 24) return { say: 'รูปเล็กเกินไป วาดให้ใหญ่ขึ้นอีกนิด' };
  /* drawn on a grid; what the paper around it cannot reach is the thing */
  const C = srChains(L, laC(0.07 * D, 6, 22)), k = (LA_G - 8) / D, w = Math.ceil((b[2] - b[0]) * k) + 8, h = Math.ceil((b[3] - b[1]) * k) + 8, M = new Uint8Array(w * h), X = (p) => [(p[0] - b[0]) * k + 4, (p[1] - b[1]) * k + 4], line = (p, q) => { const n = Math.ceil(Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) * 1.5) + 1; for (let i = 0; i <= n; i++) { const x = Math.round(p[0] + (q[0] - p[0]) * i / n), y = Math.round(p[1] + (q[1] - p[1]) * i / n); M[y * w + x] = 1; if (x + 1 < w) M[y * w + x + 1] = 1; } };
  for (const c of C) { const Q = (c.shut ? c.P.concat([c.P[0]]) : c.P).map(X); for (let i = 1; i < Q.length; i++) line(Q[i - 1], Q[i]); }
  const out = new Uint8Array(w * h), q = [0]; out[0] = 1; while (q.length) { const i = q.pop(), x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !out[j] && !M[j]) { out[j] = 1; q.push(j); } }
  /* only what is closed counts, not single lines that stand out of it: a cell belongs to it when it is near a closed one */
  const I = new Uint8Array(w * h); let n = 0; for (let i = 0; i < w * h; i++) if (!out[i] && !M[i]) { I[i] = 1; n++; } if (n < 0.06 * w * h) return { say: 'รูปนี้ยังไม่ปิด ลากเส้นให้บรรจบกันก่อน' }; const F = new Uint8Array(w * h); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (I[i]) { F[i] = 1; continue; } if (M[i] && (I[i - 1] || I[i + 1] || I[i - w] || I[i + w] || I[i - 2] || I[i + 2] || I[i - 2 * w] || I[i + 2 * w])) F[i] = 1; }
  const m = laMask(F, w, h); if (!m) return { say: 'รูปนี้ยังไม่ปิด ลากเส้นให้บรรจบกันก่อน' }; const P = laSmooth(m.P, 0.7).map((p) => [(p[0] - 4) / k + b[0], (p[1] - 4) / k + b[1]]); if (m.share < 0.45 || srSize(P) < 0.42 * D) return { say: 'รูปนี้มีหลายชิ้น วงเฉพาะชิ้นที่จะใช้' }; return { P, A: Math.abs(srArea(P)), more: m.share < 0.9 };
}
/* a round, a square cornered or a gabled outline: what the stream in three dimensions knows. b the box of it */
function laThing(P) {
  const E = srEven(P, 90, true), b = srBox(E), w = b[2] - b[0], h = b[3] - b[1], o = srOval(E); if (o && o.e < 0.035 && o.o.b / o.o.a > 0.86) return { k: 'ball', w: 2 * o.o.a, h: 2 * o.o.b }; const s = srShape(E, true); if (s.k !== 'poly') return null; const L = s.L, n = L.length;
  if (n === 4) { const t = Math.atan2(L[1][1] - L[0][1], L[1][0] - L[0][0]), z = Math.abs(srMod(t, Math.PI / 2)), a = L.every((p, i) => { const u = L[(i + 3) % 4], v = L[(i + 1) % 4]; return Math.abs(Math.abs(srMod(Math.atan2(u[1] - p[1], u[0] - p[0]) - Math.atan2(v[1] - p[1], v[0] - p[0]), 2 * Math.PI)) - Math.PI / 2) < 0.2; }); return a && z < 0.12 ? { k: 'box', w, h } : null; }
  if (n === 5) { const top = L.slice().sort((p, q) => p[1] - q[1]), T = top[0], low = top.slice(3), mid = top.slice(1, 3); if (Math.abs(T[0] - (b[0] + b[2]) / 2) < 0.16 * w && Math.abs(low[0][1] - low[1][1]) < 0.1 * h && Math.abs(mid[0][1] - mid[1][1]) < 0.14 * h && Math.abs(Math.abs(mid[0][0] - mid[1][0]) - Math.abs(low[0][0] - low[1][0])) < 0.18 * w) return { k: 'house', w, h }; } return null;
}
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { laCircuit, laMagnet, laBody, laThing, laMask, laSmooth, laPole, laZig, laRing, laNotes, laNoInner });

/* ---------- a drawing that is circled becomes a working model where it is (switch "lassomodel") ----------
   Reading is in lassoread.js. Here: the choices that fit the drawing, first in the sheet เคลื่อนที่ได้ (laOffer), the words of that sheet
   (laWords), what is not sure shown for a tap before anything is made (laAskCircuit, laAskPole), and the box of a thing that floats or
   sinks (lf...). The drawn lines that turn into a model are kept in it (field dr) and come back when it is taken away (drBack in the page).
   Nothing here uses AI ---------- */
const laStrokes = (refs) => refs.map((r) => ({ r, s: findStroke(r) })).filter((q) => q.s && q.s.p && q.s.k !== 'n'), laLines = (refs) => laStrokes(refs).filter((q) => q.s.k !== 'h').map((q) => strokePts(q.s.p));
/* everything circled, not only what spriteFromSel takes for the picture (it leaves out a "background") */
const laRefs = (sp) => (sp.all && sp.all.length ? sp.all : sp.refs);
/* the drawing, and what is written beside it: that has no part in any model and stays where it is */
function laSplit(refs) { const q = laStrokes(refs).filter((x) => x.s.k !== 'h'), N = laNotes(q.map((x) => strokePts(x.s.p))), out = new Set(q.filter((x, i) => N[i]).map((x) => x.r.layer + ':' + x.r.id)); return { body: refs.filter((r) => !out.has(r.layer + ':' + r.id)), notes: refs.filter((r) => out.has(r.layer + ':' + r.id)) }; }
/* the model in place of the drawing, one step of undo. it: the item with its place; refs and ids: the lines and pictures it came from */
function laPut(it, refs, ids) {
  if (!S.page) return null; it = Object.assign({ id: 'i' + uid(), by: DEV }, it); const st = laStrokes(refs || []), pics = (ids || []).map(findItem).filter(Boolean), own = !st.some((q) => q.r.layer === 'teacher') && !pics.some((p) => p.by === 'teacher' && isStudentSide()), dr = { x: it.x, y: it.y, w: it.w, s: st.map((q) => clone(q.s)), i: pics.map((p) => { const b = laInner(p); return Object.assign(clone(p), { bx: [b[0], b[1], b[2] - b[0], b[3] - b[1]] }); }) };
  const keep = own && (st.length || pics.length) && JSON.stringify(dr).length < 160000; const before = clone(S.page.items || []), removed = [], touched = new Set();
  if (keep || it.flo) it.dr = dr; if (keep) for (const q of st) { const a = layerArr(q.r.layer), i = a.findIndex((s) => s.id === q.r.id); if (i >= 0) { removed.push({ layer: q.r.layer, stroke: a[i] }); a.splice(i, 1); touched.add(q.r.layer); } }
  clearSel(); const gone = keep ? new Set(pics.map((p) => p.id)) : new Set(), n0 = S.undo.length; if (removed.length) { pushUndo({ t: 'erase', removed }); saveLayers(touched); drawInk(); }
  setItems(before.filter((x) => !gone.has(x.id)).concat([it]), before); laJoin(n0); if (S.tool === 'lasso') setTool('pen'); if (plainIt(it)) plainShow(it.id, true); laSee(it); return it.id;
}
/* the whole of it on the screen, when there is room */
function laSee(it) { const z = S.base * S.zoom, d = itemsEl.querySelector('.item[data-id="' + it.id + '"]'), pb = PLB.get(it.id), h0 = (d ? d.offsetHeight : (it.w || 300) * (it.ar || 0.7)) * z, more = pb && pb.pan ? pb.pan.offsetHeight * (pb.pk || 1) * z : 0, h = h0 + (h0 + more < vp.clientHeight - 170 ? more : 0), y0 = S.ty + it.y * z, room = vp.clientHeight, go = y0 + h > room - 70 ? Math.max(room - 70 - y0 - h, 100 - y0) : 0; if (go < 0) { S.ty += go; clampT(); applyT(); } }
/* the steps made since n0 are one */
function laJoin(n0) { const L = S.undo.slice(n0); if (L.length < 2) return; S.undo.length = n0; pushUndo({ t: 'combo', ops: [].concat(...L.map((o) => (o.t === 'combo' ? o.ops : [o]))) }); }

/* ---------- a picture: its outline, when it stands on nothing or on one even colour ---------- */
/* where the picture itself is: inside the margins of its box */
const laInner = (it) => { const b = itemBox(it); return [b[0] + 10, b[1] + 6, b[2] - 10, b[3] - 6]; };
async function laPic(id) {
  const it = findItem(id); if (!it || !okAsset(it.asset)) return null; let b = null; try { b = await getAssetBlob(it.asset); } catch (e) { b = null; } if (!b) return null; const u = URL.createObjectURL(b); let im = null;
  try { im = await new Promise((res, rej) => { const x = new Image(); x.onload = () => res(x); x.onerror = rej; x.src = u; }); } catch (e) { return null; } finally { setTimeout(() => URL.revokeObjectURL(u), 3000); }
  const nw = im.naturalWidth || 300, nh = im.naturalHeight || 300, k = LA_G / Math.max(nw, nh), w = Math.max(8, Math.round(nw * k)), h = Math.max(8, Math.round(nh * k)), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0, w, h); let D = null; try { D = c.getImageData(0, 0, w, h).data; } catch (e) { return null; } cv.width = cv.height = 0;
  const M = laPicMask(D, w, h); if (!M) return { say: 'แยกรูปนี้จากพื้นหลังไม่ได้ ใช้รูปที่พื้นหลังสีเดียวหรือโปร่งใส' }; const m = laMask(M, w, h); if (!m || m.n < 0.02 * w * h) return { say: 'อ่านขอบของรูปนี้ไม่ได้' }; if (m.share < 0.45) return { say: 'รูปนี้มีหลายชิ้นแยกกัน' }; const B = laInner(it), P = laSmooth(m.P, 0.7).map((p) => [B[0] + p[0] / w * (B[2] - B[0]), B[1] + p[1] / h * (B[3] - B[1])]); return { P, A: Math.abs(srArea(P)), more: m.share < 0.9, pic: 1 };
}
function laPicMask(D, w, h) {
  const n = w * h, E = [], M = new Uint8Array(n); for (let x = 0; x < w; x++) E.push(x, (h - 1) * w + x); for (let y = 1; y < h - 1; y++) E.push(y * w, y * w + w - 1); const clear = E.filter((i) => D[i * 4 + 3] < 24).length / E.length; if (clear > 0.55) { for (let i = 0; i < n; i++) M[i] = D[i * 4 + 3] > 90 ? 1 : 0; return M; }
  const md = [0, 1, 2].map((q) => laMed(E.map((i) => D[i * 4 + q]))), far = (i) => D[i * 4 + 3] > 40 && Math.abs(D[i * 4] - md[0]) * 0.3 + Math.abs(D[i * 4 + 1] - md[1]) * 0.59 + Math.abs(D[i * 4 + 2] - md[2]) * 0.11 > 13; if (E.filter((i) => !far(i)).length < 0.88 * E.length) return null;
  const out = new Uint8Array(n), q = []; for (const i of E) if (!far(i) && !out[i]) { out[i] = 1; q.push(i); } while (q.length) { const i = q.pop(), x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !out[j] && !far(j)) { out[j] = 1; q.push(j); } } for (let i = 0; i < n; i++) M[i] = out[i] ? 0 : 1; return M;
}

/* ---------- what the drawing can be ---------- */
async function laLook(sp) {
  const all = laRefs(sp), say = laSplit(all), refs = say.body, L = laLines(refs), o = { refs, ids: sp.items.filter((i) => { const x = (S.page.items || []).find((y) => y.id === i); return !(x && x.type === 'text'); }), notes: say.notes, c: null, m: null, b: null, t: null }; if (L.length && !o.ids.length) { o.c = laCircuit(L); o.m = laMagnet(L); o.b = laBody(L); } else if (!L.length && o.ids.length === 1) o.b = await laPic(o.ids[0]); else if (L.length) o.b = laBody(L); if (o.b && o.b.P) o.t = laThing(o.b.P);
  /* a solid the shape reader is sure of, for the tests of materials */
  if (L.length && !o.ids.length && flagOn('solid') && flagOn('sketch3') && flagOn('mattest')) { const N = laNoInner(L), R = srRead(srBackL(srKeep(N))); o.solid = R && R.sure ? laStrokes(refs).filter((x) => x.s.k !== 'h').filter((x, i) => N.includes(L[i])).map((x) => x.r) : null; }
  /* loading that part is not waited for long: written words bring it as well */
  if (!(o.c && o.c.sure) && !(o.m && o.m.sure)) o.live = await Promise.race([laLive(L, refs, ''), new Promise((r) => setTimeout(() => r(null), 700))]); return o;
}
/* the living picture that belongs in what was circled: its topic from words in it or beside it, or the words given */
async function laLive(L, refs, words) { if (!flagOn('livelay') || !refs.length) return null; try { await need('livelay'); if (!LLH.inside) return null; const all = [].concat(...L); return all.length ? await LLH.inside(L, srBox(all), words) : null; } catch (e) { return null; } }
function laGoLive(v, api) { api.done(); clearSel(); LLH.preview(v); }
/* what the drawing is called on the page or was told to be (names.js): { k, m, n } or null */
async function laNamed(o) { if (!flagOn('names') || !o.refs.length) return null; try { await need('naming'); return await NM.of(o.refs, srBox([].concat(...laLines(o.refs)))); } catch (e) { return null; } }
/* the choice a name speaks for comes first; nothing else changes */
const LA_FOR = { boat: 'ลอยหรือจม', icecube: 'ลอยหรือจม', ice: 'ลอยหรือจม', cork: 'ลอยหรือจม', leaf: 'ให้ลมพัดผ่าน', kite: 'ให้ลมพัดผ่าน', plane: 'ให้ลมพัดผ่าน', car: 'ให้ลมพัดผ่าน', turbine: 'ให้ลมพัดผ่าน', copper: 'ทดสอบวัสดุ', iron: 'ทดสอบวัสดุ', alu: 'ทดสอบวัสดุ', wire: 'ทดสอบวัสดุ' };
/* what the named things of the circle do to one another (app/nmplay.js, switch "named"): { card, T, modes } or null */
async function laAct(o) { if (!flagOn('named') || !flagOn('names') || !o || !o.refs.length || o.ids.length || (o.c && o.c.sure && !o.c.say)) return null; try { await need('naming'); const T = await NM.parts(o.refs, o.notes); if (!T.some((t) => t.v)) return null; await need('named'); return NWH.plan(T); } catch (e) { return null; } }
const laGoAct = (P, o, api) => { api.done(); Promise.all([laNum(o, 'v'), laNum(o, 'm')]).then(([v, kg]) => NWH.make(P, { v, kg })).catch(() => toast('โหลดส่วนนี้ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่', 3000)); };
async function laFirst(sp, api) {
  await laFirst0(sp, api); const o = sp.la, P = await laAct(o), g = api.body.isConnected && api.body.querySelector('.lafit .mvgrid'); if (!g) return; const was = g.querySelector('[data-nw]'); if (was) was.remove(); if (!P) return; const c = api.card(P.card[0], P.card[1], () => laGoAct(P, o, api)); c.dataset.nw = '1'; g.prepend(c);
  /* named, and not a magnet: its shape says nothing of one */ const mag = P.T.some((t) => t.v && t.v.k === 'magnet') ? [] : [...g.children].filter((x) => x !== c && /แม่เหล็ก/.test(x.querySelector('b').textContent)), more = mag.concat([...g.children].filter((x) => !mag.includes(x)).slice(4)), at = api.panes.sim.querySelector('.mvgrid'); if (at) at.prepend(...more);
}
async function laFirst0(sp, api) { const o = sp.la, v = o && await laNamed(o), t = v && LA_FOR[v.k]; if (!t || !api.body.isConnected || (o.c && o.c.sure && !o.c.say)) return; const g = api.body.querySelector('.lafit .mvgrid'), c = [...api.body.querySelectorAll('.mvopt')].find((x) => { const b = x.querySelector('b'); return b && b.textContent === t; }); if (g && c && g.firstChild !== c) g.prepend(c); }
const laFlow = () => flagOn('fluid');
/* the choices that fit, at most four; the others fold up under one button. api: what the sheet lends (scene.js) */
async function laOffer(sp, api) {
  const o = await laLook(sp); sp.la = o; if (!api.body.isConnected) return; const L = [], closed = !!(o.b && o.b.P), drawn = o.refs.length > 0, C = o.c && !o.c.say && (o.c.sure || o.c.likely) && flagOn('circuit') ? o.c : null, Mg = o.m && flagOn('magnet') ? o.m : null;
  if (o.live) L.push(api.card(o.live.th, 'ภาพมีชีวิตตรงที่วง เห็นก่อนแล้วค่อยวาง', () => laGoLive(o.live, api)));
  if (C) L.push(api.card('ต่อเป็นวงจร', C.sure ? laCount(C) + ' กระแสเดินได้ทันที' : 'มีส่วนที่ไม่แน่ใจ ดูก่อนแล้วจึงต่อ', () => laGoCircuit(o, api)));
  if (Mg && !Mg.maybe) L.push(laMagCard(Mg, o, api));
  if (!C && (!Mg || Mg.maybe)) {
    const auto = api.panes.life.querySelector('.mvopt'); if (closed && auto && !o.t && !o.solid) L.push(api.card('เลือกให้อัตโนมัติ', auto.querySelector('span').textContent, () => auto.click())); if (closed) L.push(api.card('ลอยหรือจม', 'เลือกวัสดุและของเหลว ดูแรงพยุงตามหลักอาร์คิมิดีส', () => laGoFloat(o, api)));
    if (o.solid) L.push(api.card('ทดสอบวัสดุ', 'เป็นชิ้นสามมิติ แล้วดูไฟฟ้า ความร้อน การไหล และแรงกด', () => laGoTest(o, api)));
    if (Mg && Mg.maybe) L.push(laMagCard(Mg, o, api)); const wind = api.wind, water = api.water;
    if (closed && wind) L.push(wind); else if (closed && !drawn && laFlow()) L.push(api.card('ให้ลมพัดผ่าน', 'ดูลมอ้อมสิ่งในรูปและวนด้านหลัง', () => laPicFlow(o, api, 'air'))); if (closed && o.t && laFlow() && flagOn('fluid3')) L.push(api.card('กระแสลมสามมิติ', la3Name(o) + 'ในลมที่หมุนดูได้', () => laGo3(o, api)));
    if (closed && water) L.push(water); else if (closed && !drawn && laFlow()) L.push(api.card('ให้น้ำไหลผ่าน', 'ดูน้ำอ้อมสิ่งในรูปและวนด้านหลัง', () => laPicFlow(o, api, 'water')));
  }
  /* several things together fit nothing else: what they do to one another is a choice all the same */ const act = L.length ? null : await laAct(o); if (!L.length && !act || !api.body.isConnected) return; laCss(); const box = document.createElement('div'); box.className = 'lafit'; const h = document.createElement('p'); h.className = 'lah'; h.textContent = 'เหมาะกับรูปนี้'; const g = document.createElement('div'); g.className = 'mvgrid'; g.append(...L.slice(0, 4)); { const rest = L.slice(4).filter((x) => !x.parentNode), at = api.panes.sim.querySelector('.mvgrid'); if (at) at.prepend(...rest); } const b = document.createElement('button'); b.type = 'button'; b.className = 'btn lamore'; const fold = (on) => { api.tabs.classList.toggle('lafold', on); for (const p of Object.values(api.panes)) p.classList.toggle('lafold', on); b.setAttribute('aria-expanded', on ? 'false' : 'true'); b.textContent = on ? 'แบบอื่นทั้งหมด' : 'ย่อแบบอื่น'; }; b.onclick = () => fold(b.getAttribute('aria-expanded') === 'true'); fold(true); box.append(h, g, b); api.body.insertBefore(box, api.tabs);
  await laFirst(sp, api);
}
const laNames = { bat: 'แบตเตอรี่', res: 'ตัวต้านทาน', bulb: 'หลอดไฟ', sw: 'สวิตช์', amm: 'แอมมิเตอร์', volt: 'โวลต์มิเตอร์', cap: 'ตัวเก็บประจุ', ind: 'ตัวเหนี่ยวนำ', ac: 'แหล่งไฟสลับ', wire: 'สายไฟต่อกัน' };
const laCount = (C) => { const N = {}; for (const p of C.P) N[p.k] = (N[p.k] || 0) + 1; return Object.keys(N).map((k) => laNames[k] + (N[k] > 1 ? ' ' + N[k] : '')).join(' '); };
/* made solid beside the drawing with its tests open: the choosing goes on in the strip of the solid */
function laGoTest(o, api) { const sel = { strokes: o.solid.slice(), items: [], box: srBox([].concat(...laLines(o.solid))) }; api.done(); Promise.all([need('solid').then(() => need('sketch3')), laNum(o, 'V'), laNamed(o)]).then(([, V, nm]) => { S.sel = sel; const t = V === null ? { un: 1 } : V > 0 ? { V } : null; slFromSel('test', t, nm && nm.m); }).catch(() => toast('โหลดส่วนนี้ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่', 3000)); }
/* words written for the picture: true when they were meant for one of these */
const LA_SAY = [['float', /(ลอย|จม).{0,8}(น้ำ|ของเหลว|ทะเล|น้ำมัน)|ลอยหรือจม|แรงลอยตัว|แรงพยุง|อาร์คิมีดิส|อาร์คิมิดีส|^\s*(ให้)?\s*จม(ลง)?\s*$/], ['circuit', /(ต่อ|เป็น|ทำ).{0,8}วงจร|^\s*วงจร(ไฟฟ้า)?\s*$|ต่อไฟ/], ['test', /ทดสอบ.{0,6}(วัสดุ|ชิ้น|ความแข็งแรง|ความร้อน|ไฟฟ้า|แรง)|^\s*ทดสอบ\s*$/], ['magnet', /แม่เหล็ก|ขดลวด|โซเลนอยด์/], ['three', /สามมิติ|3\s?มิติ|3D/i]];
async function laWords(t, sp, api) {
  const o = sp.la || (sp.la = await laLook(sp)); { const m = flagOn('named') ? await need('named').then(() => NWH.read(t)) : ''; if (m) { const P = NWH.only(await laAct(o), m); if (P) { laGoAct(P, o, api); return true; } } } const no = (s) => { api.tell(s); return true; }, hit = LA_SAY.find(([, re]) => re.test(t)); if (!hit || (hit[0] === 'three' && !/ลม|น้ำ|อากาศ|ไหล|กระแส/.test(t))) { /* the name of a topic: its living picture, where it was circled */ const v = await laLive(laLines(o.refs), o.refs, t); if (!v) return false; laGoLive(v, api); return true; }
  if (hit[0] === 'test') { if (!o.solid) return no('ทดสอบวัสดุใช้กับรูปที่อ่านเป็นชิ้นสามมิติได้ชัด เช่น สี่เหลี่ยม วงกลม หรือท่อ'); laGoTest(o, api); return true; }
  if (hit[0] === 'float') return o.b && o.b.P ? (laGoFloat(o, api), true) : no((o.b && o.b.say) || 'ลอยน้ำใช้กับรูปที่เส้นปิดรอบ');
  if (hit[0] === 'circuit') { if (!flagOn('circuit')) return false; return o.c && !o.c.say ? (laGoCircuit(o, api), true) : no(o.ids.length ? 'รูปภาพยังอ่านเป็นวงจรไม่ได้ วาดด้วยปากกาแล้ววงอีกครั้ง' : (o.c && o.c.say) || 'ยังไม่พบแบตเตอรี่ ตัวต้านทาน หรือหลอดไฟในรูปนี้'); }
  if (hit[0] === 'magnet') { if (!flagOn('magnet')) return false; return o.m ? (laGoMagnet(o, api), true) : no(o.ids.length ? 'รูปภาพยังอ่านเป็นแม่เหล็กไม่ได้ วาดด้วยปากกาแล้ววงอีกครั้ง' : 'อ่านได้เฉพาะแท่งแม่เหล็ก แม่เหล็กเกือกม้า และขดลวด'); }
  if (!laFlow() || !flagOn('fluid3')) return false; return o.t ? (laGo3(o, api, /น้ำ/.test(t) ? 'water' : 'air'), true) : no('สามมิติอ่านได้เฉพาะวงกลม สี่เหลี่ยม และบ้าน รูปนี้ใช้ ให้ลมพัดผ่าน แบบสองมิติได้');
}

/* ---------- circuits ---------- */
function laGoCircuit(o, api) { if (!o.c || o.c.say) return; if (o.c.sure) { api.done(); laMakeCircuit(o); } else laAskCircuit(o, api); }
function laMakeCircuit(o) {
  if (!planSimOk({ circ: 1 })) return; const c = o.c; Promise.all([need('circuit'), laValues(o, c.P)]).then(([, T]) => {
    /* a little larger than the usual size when it was drawn large; the lines of the drawing onto the lattice of the circuits, none of them merged */
    const s = clamp(c.D / 380, 1, 1.5), G = 20, snap = (k) => { const V = [...new Set([].concat(...c.P.map((p) => [p.a[k], p.b[k]]), ...c.W.map((w) => [w[0][k], w[1][k]])).map((v) => Math.round(v * 100) / 100))].sort((a, b) => a - b), M = new Map(); let last = -1e9; for (const v of V) { let g = Math.round(v / s / G) * G; if (g <= last) g = last + G; M.set(v, g); last = g; } return (v) => M.get(Math.round(v * 100) / 100); }, fx = snap(0), fy = snap(1), q = (p) => [fx(p[0]), fy(p[1])];
    const P = c.P.map((p) => { const r = { k: p.k, a: q(p.a), b: q(p.b), d: 1 }; if (p.k === 'bat') r.v = 1.5 * Math.max(1, Math.round((p.n || 2) / 2)); return T ? laGive(r, T, c.P.indexOf(p)) : r; }).concat(c.W.map((w) => ({ k: 'wire', a: q(w[0]), b: q(w[1]) }))), it = ckDrawn(Object.assign({ p: P }, T ? { wl: T.R.open.map((w) => ({ s: T.L[w.l].ids || [], p: w.p.map((i) => 'n' + i) })), av: T.L.filter((l) => l.b[0] <= l.b[2] && !l.many).map((l) => l.b.map((v) => v / s)) } : {}), s); if (!it) { toast('ต่อเป็นวงจรไม่ได้', 2500); return; } laPut(it, o.refs, []);
  }).catch(() => toast('โหลดส่วนนี้ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่', 3000));
}
/* one quantity written beside what was circled: a number, null when it is not known which or not read, undefined when nothing is written */
async function laNum(o, k) { if (!flagOn('inkvals') || !o.refs.length && !(o.b && o.b.P)) return undefined; try { await need('naming'); return o.refs.length ? await NM.beside(o.refs, srBox([].concat(...laLines(o.refs))), k, o.notes || []) : undefined; } catch (e) { return undefined; } }
/* the labels beside what was circled, or null */
async function laSaid(o) { if (!flagOn('inkvals') || !o.refs.length) return null; try { await need('naming'); return await NM.labels(o.refs, o.notes || [], srBox([].concat(...laLines(o.refs)))); } catch (e) { return null; } }
/* what is written beside the parts (inkvals.js, naming.js): { L: the labels, R: which number belongs to which part }; null with the switch off */
async function laValues(o, P) {
  if (!flagOn('inkvals')) return null; try { await need('naming'); const L = await NM.labels(o.refs, o.notes || [], srBox([].concat(...laLines(o.refs)))); if (!L.length) return null; return { L, R: NM.pair(P.map((p, i) => { const d = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1, h = Math.min(p.w || 40, d) / 2, u = [(p.b[0] - p.a[0]) / d * h, (p.b[1] - p.a[1]) / d * h]; return { i, k: p.k, a: [p.at[0] - u[0], p.at[1] - u[1]], b: [p.at[0] + u[0], p.at[1] + u[1]], r: p.k === 'bulb' ? h : 12 }; }), L) }; } catch (e) { return null; }
}
/* the number of a part, or none at all when it is written and not known ('?' is what older versions show) */
function laGive(r, T, i) { r.i = 'n' + i; const x = T.R.set.get(i); if (x) { if (x.n) r.n = x.n; for (const k of ['v', 'r', 'w', 'f']) if (x[k] != null) r[k] = x[k]; if (x.v != null) delete r.d; } if (T.R.doubt.has(i)) { r.u = 1; r.h = '?'; } return r; }
const LA_NOTE = { end: 'บางชิ้นยังไม่มีสายไฟครบสองข้าง', loose: 'มีปลายสายที่ยังไม่ต่อกับอะไร', cross: 'สายไฟตัดกัน ถ้าต่อกันให้จุดที่จุดตัด', apart: 'บางส่วนไม่ได้ต่อถึงกัน', tight: 'สองชิ้นอยู่ชิดกันเกินไป', slant: 'มีสายที่เอียงหรือปลายสายที่เกือบชนกัน อาจเป็นสวิตช์', short: 'มีสายไฟต่อคร่อมชิ้นหนึ่งอยู่', loop: 'มีรูปปิดเล็ก ๆ ที่อ่านไม่ออก' };
/* what was read, over the drawing: every part numbered, a tap on it asks what it is */
function laAskCircuit(o, api) {
  laCss(); const c = o.c, all = [].concat(...laLines(o.refs)), b = srBox(all), m = 26, vb = [b[0] - m, b[1] - m, b[2] - b[0] + 2 * m, b[3] - b[1] + 2 * m], F = Math.max(vb[2] / 420, vb[3] / 300, 0.6), el = document.createElement('div'); el.className = 'laask'; let sel = Math.max(0, c.P.findIndex((p) => !p.sure));
  const paint = () => {
    const d = (P) => 'M' + P.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'), odd = c.P.filter((p) => !p.sure);
    el.innerHTML = '<div class="lahd"><button type="button" class="btn" data-a="back">กลับ</button><b>' + (odd.length ? 'แตะชิ้นที่มีเครื่องหมายคำถาม แล้วเลือกว่าเป็นอะไร' : 'ตรวจว่าต่อถูกแล้ว') + '</b></div><div class="lafig"><svg viewBox="' + vb.map((v) => v.toFixed(1)).join(' ') + '" role="img" aria-label="วงจรที่วาด">' + laLines(o.refs).map((P) => '<path d="' + d(P) + '" fill="none" stroke="#8A94A3" stroke-width="' + (2 * F).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round"/>').join('') + c.W.map((w) => '<path d="' + d(w) + '" fill="none" stroke="#2F4BB8" stroke-width="' + (2.4 * F).toFixed(1) + '" stroke-opacity="0.55"/>').join('') + c.P.map((p, i) => '<g data-i="' + i + '" tabindex="0" role="button" aria-label="' + esc(laNames[p.k]) + '" style="cursor:pointer"><circle cx="' + p.at[0].toFixed(1) + '" cy="' + p.at[1].toFixed(1) + '" r="' + (Math.max(24 * F, (p.w || 0) / 2 + 6)).toFixed(1) + '" fill="' + (p.sure ? '#1F8A5B' : '#D97706') + '" fill-opacity="' + (i === sel ? 0.28 : 0.12) + '" stroke="' + (p.sure ? '#1F8A5B' : '#D97706') + '" stroke-width="' + ((i === sel ? 3 : 1.4) * F).toFixed(1) + '"/>' + (p.sure ? '' : '<text x="' + p.at[0].toFixed(1) + '" y="' + (p.at[1] + 8 * F).toFixed(1) + '" text-anchor="middle" font-size="' + (24 * F).toFixed(1) + '" font-weight="bold" fill="#9A4B00">?</text>') + '</g>').join('') + '</svg></div><div class="lapick"></div><p class="lanote"></p><div class="mvrow"><button type="button" class="btn solid" data-a="go">ต่อเป็นวงจรแบบนี้</button></div>';
    const p = c.P[sel], pk = el.querySelector('.lapick'); if (p) { const s = document.createElement('span'); s.textContent = 'ชิ้นที่เลือกเป็น'; pk.appendChild(s); const alts = p.gap ? p.alt : p.alt.concat(['res', 'bulb', 'bat', 'sw'].filter((k) => !p.alt.includes(k))); for (const k of alts) { const q = document.createElement('button'); q.type = 'button'; q.className = 'chip'; q.textContent = laNames[k]; q.dataset.k = k; q.setAttribute('aria-pressed', p.sure && p.k === k ? 'true' : 'false'); q.onclick = () => { p.k = k; p.sure = true; const n = c.P.findIndex((x) => !x.sure); if (n >= 0) sel = n; paint(); }; pk.appendChild(q); } }
    el.querySelector('.lanote').textContent = c.notes.map((n) => LA_NOTE[n]).filter(Boolean).concat(c.src || c.P.some((x) => x.k === 'bat' || x.k === 'ac') ? [] : ['ยังไม่มีแบตเตอรี่ กระแสจึงเป็นศูนย์']).join(' ');
    for (const g of el.querySelectorAll('g[data-i]')) { g.onclick = () => { sel = +g.dataset.i; paint(); }; g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = +g.dataset.i; paint(); } }; }
    const go = el.querySelector('[data-a="go"]'); go.disabled = odd.length > 0; go.onclick = () => { api.done(); laMakeCircuit(o); }; el.querySelector('[data-a="back"]').onclick = () => { el.remove(); api.body.classList.remove('laon'); };
  }; paint(); laSwap(api, el);
}
function laSwap(api, el) { const old = api.body.querySelector('.laask'); if (old) old.remove(); api.body.classList.add('laon'); api.body.appendChild(el); api.body.scrollTop = 0; }

/* ---------- magnets and coils ---------- */
const laMagName = (m) => (m.k === 'sol' ? 'เป็นขดลวดที่มีกระแส' : m.k === 'shoe' ? 'เป็นแม่เหล็กเกือกม้า' : m.k === 'bars' ? 'เป็นแม่เหล็กสองแท่ง' : 'เป็นแท่งแม่เหล็ก');
const laMagCard = (m, o, api) => api.card(laMagName(m), m.k === 'sol' ? 'อ่านได้ ' + m.N + ' รอบ ดูเส้นสนามและปรับกระแส' + (m.up ? ' วางเป็นแนวนอน' : '') : 'เห็นเส้นสนามออกจากขั้ว N เข้าขั้ว S ลากและหมุนได้', () => laGoMagnet(o, api));
function laGoMagnet(o, api) { if (o.m.ask === 'pole') laAskPole(o, api); else { api.done(); laMakeMagnet(o); } }
/* the letters could not be read: which end is N */
function laAskPole(o, api) {
  laCss(); const m = o.m, el = document.createElement('div'); el.className = 'laask'; el.innerHTML = '<div class="lahd"><button type="button" class="btn">กลับ</button><b>อ่านตัวอักษรที่ขั้วไม่ออก ขั้ว N อยู่ด้านไหน</b></div>'; el.querySelector('.btn').onclick = () => { el.remove(); api.body.classList.remove('laon'); }; const Q = m.k === 'shoe' ? [{ a: m.p1, b: m.p2, t: m }] : m.B.map((b) => ({ a: b.a, b: b.b, t: b })), left = new Set(Q);
  Q.forEach((q, i) => { const r = document.createElement('div'); r.className = 'lapick'; const s = document.createElement('span'); s.textContent = Q.length > 1 ? 'แท่งที่ ' + (i + 1) : 'ขั้ว N'; r.appendChild(s); const flat = Math.abs(q.a[0] - q.b[0]) >= Math.abs(q.a[1] - q.b[1]), k = flat ? 0 : 1, first = q.a[k] < q.b[k] ? 'a' : 'b'; for (const e of [first, first === 'a' ? 'b' : 'a']) { const c = document.createElement('button'); c.type = 'button'; c.className = 'chip'; c.textContent = e === first ? (flat ? 'ด้านซ้าย' : 'ด้านบน') : flat ? 'ด้านขวา' : 'ด้านล่าง'; c.onclick = () => { q.t.n = e; left.delete(q); if (left.size) { r.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', x === c ? 'true' : 'false')); return; } api.done(); laMakeMagnet(o); }; r.appendChild(c); } el.appendChild(r); }); laSwap(api, el);
}
function laMakeMagnet(o) {
  if (!planSimOk({ mag: 1 })) return; const m = o.m, deg = (x, y) => Math.round(Math.atan2(-y, x) * 180 / Math.PI * 10) / 10, sq = (a) => { const n = Math.round(a / 90) * 90; return Math.abs(a - n) < 6 ? n : a; };
  Promise.all([need('magnet'), laNum(o, 'A'), laNum(o, 'n'), laNum(o, 'B')]).then(([, ...T]) => {
    let q = null; if (m.k === 'sol') { const L = 12, a = clamp(m.h / m.len * L / 2, 1, 3), u = Math.min(24, 340 / L, 74 / a); q = { k: 'sol', at: m.at, u: m.len / (L * u), p: { N: m.N, L, a, I: 2 } }; }
    else if (m.k === 'shoe') { const g = 4, u = m.gap / 88, v = [m.p1[0] - m.at[0], m.p1[1] - m.at[1]], up = v[0] * m.o[1] - v[1] * m.o[0] > 0, top = up ? 'a' : 'b'; q = { k: 'shoe', at: m.at, u, p: { a1: sq(deg(m.o[0], m.o[1])), g, l: clamp((m.deep - m.gap / 2 - m.w / 2) / m.gap * g, 1.5, 9), flip: m.n === top ? 0 : 1 } }; }
    else { const A = m.B.map((b) => { const n = b.n === 'a' ? b.a : b.b, s = b.n === 'a' ? b.b : b.a; return { c: b.c, a: sq(deg(n[0] - s[0], n[1] - s[1])) }; }), at = A.length > 1 ? laMid(A[0].c, A[1].c) : A[0].c, off = (c) => [c[0] - at[0], c[1] - at[1]]; q = { k: 'bar', at, u: Math.min(...m.B.map((b) => b.l)) / 132, d1: off(A[0].c), p: { a1: A[0].a, two: A.length > 1 ? 1 : 0 } }; if (A.length > 1) { q.p.a2 = A[1].a; q.d2 = off(A[1].c); } }
    if (q.k === 'sol') { if (T[0] > 0) q.p.I = T[0]; if (T[1] > 0) q.p.N = T[1]; const u = ['I', 'N'].filter((k, i) => T[i] === null); if (u.length) q.u = u; } else if (T[2] !== undefined) q.u = ['br']; const it = mnFrom(q); if (it) laPut(it, o.refs, []);
  }).catch(() => toast('โหลดส่วนนี้ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่', 3000));
}

/* ---------- the streams ---------- */
/* a picture in the stream in two dimensions: a line is drawn round it, and that line is what the stream goes round */
function laPicFlow(o, api, fl) {
  api.done(); if (!planSimOk(null) || !o.b || !o.b.P) return; Promise.all([need('fluid'), laNum(o, 'v')]).then(([, U]) => { const n0 = S.undo.length, p = []; for (const q of o.b.P.concat([o.b.P[0]])) p.push(Math.round(q[0] * 10), Math.round(q[1] * 10), 50); const st = { id: 's' + uid(), c: '#5A6472', w: 1.6, p }; S.mine.push(st); saveMine(); pushUndo({ t: 'add', stroke: clone(st) }); drawInk(); FLU.around([{ layer: DEV, id: st.id }], srBox(o.b.P), fl, U); laJoin(n0); }).catch((e) => { if (!e || !e.off) toast('โหลดส่วนนี้ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่', 3000); });
}
const la3Name = (o) => ({ ball: 'ลูกกลม', box: 'กล่อง', house: 'อาคารหลังคาจั่ว' })[o.t.k];
function laGo3(o, api, fl) {
  api.done(); if (!planSimOk(null)) return; const t = o.t, water = fl === 'water', big = Math.max(t.w, t.h), U = water ? 0.05 : 5; let f = null;
  if (t.k === 'ball') f = { o: [{ k: 'ball', x: 0.3, y: 0.25, z: 0.25, a: 0.15, b: 0.15, c: 0.15, r: 0 }], w: water ? 0.3 : 0.5 };
  else { /* what stands on the ground: as wide, high and deep as drawn, as deep as wide */ const e = 0.2 / big, a = clamp(t.w * e, 0.05, 0.24), b = clamp(t.h * e, 0.05, 0.24); f = { floor: 1, o: [{ k: t.k, x: 0.3, y: 0, z: 0.25, a, b, c: a, r: 0 }], w: water ? 1 : 60 }; }
  f = Object.assign({ d: 3, fl: water ? 'water' : 'air', U }, f); Promise.all([need('fluid'), laNum(o, 'v')]).then(([, u]) => { if (u > 0) f.U = u; else if (u === null) f.un = 1; const b = srBox(o.b.P), w = Math.min(640, W - 24); clearSel(); FLU.insert(f, freeSpot(w, w * 0.62 + 90, [b[0], b[3] + 10], true) || null); if (S.tool === 'lasso') setTool('pen'); const L = S.page.items, it = L[L.length - 1]; if (it && it.fluid) laSee(it); }).catch((e) => { if (!e || !e.off) toast('โหลดส่วนนี้ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่', 3000); });
}

/* ---------- floats or sinks ----------
   it.flo { v: 1, o: the outline round its centre of area [x, y, ...] in page units, c: that centre from the corner of the box, w, h: the size of the
   box when it was made, y: the surface of the liquid in it, m the material, f the liquid, s how much of the inside is the material (percent, the
   rest air), n: 1 without the arrows }. The lines and the picture themselves are in it.dr.
   A long bar with this section, 10 cm of it, in its real size (50 units of the page are 1 cm), its mass even over the section. Weight at the centre
   of the section, buoyancy = density of the liquid x g x the section under the surface, at the centre of that part (Archimedes). The surface stays
   where it is: the vessel is wide. How fast it settles is only made to look right (added mass and drag are rough); where it comes to rest is not */
const LF_M = { foam: ['โฟม', 30, '#F1F3F6'], cork: ['ไม้ก๊อก', 200, '#D9AE78'], pine: ['ไม้สน', 510, '#E2B878'], teak: ['ไม้สัก', 655, '#B98249'], wax: ['เทียนไข', 900, '#F6E7B8'], ice: ['น้ำแข็ง', 917, '#CFE8F7'], rubber: ['ยาง', 920, '#7E8794'], abs: ['พลาสติก ABS', 1050, '#F0A35E'], brick: ['อิฐ', 1920, '#C46A4A'], glass: ['แก้ว', 2500, '#BFE3DF'], stone: ['หิน', 2600, '#A7ABB3'], alu: ['อะลูมิเนียม', 2700, '#C9D0D8'], steel: ['เหล็กกล้า', 7850, '#8E99A8'], copper: ['ทองแดง', 8890, '#C77B45'], gold: ['ทองคำ', 19300, '#F0C73E'] };
const LF_F = { water: ['น้ำ', 998, '74,144,217'], sea: ['น้ำทะเล', 1025, '38,120,170'], oil: ['น้ำมันพืช', 920, '222,176,60'], eth: ['เอทานอล', 791, '120,170,220'], glyc: ['กลีเซอรีน', 1261, '150,190,200'], honey: ['น้ำผึ้ง', 1420, '224,150,40'], hg: ['ปรอท', 13550, '130,138,150'] };
const LF_B = 74 /* under the bottom: room for the weight of what lies on it */, LF_G = 9.8, LF_U = 5000, LF_L = 0.1, LFR = new Map(), LF_ID = (v, T, d) => (Object.prototype.hasOwnProperty.call(T, v) ? v : d);
function lfClean(f) {
  if (!f || !Array.isArray(f.o) || f.o.length < 6 || f.o.length > 700) return null; const N = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d), P = []; for (let i = 0; i + 1 < f.o.length; i += 2) P.push([N(f.o[i], -2000, 2000, 0), N(f.o[i + 1], -2000, 2000, 0)]); if (Math.abs(srArea(P)) < 60) return null;
  return { v: 1, o: [].concat(...P), c: [N(f.c && f.c[0], -3000, 3000, 0), N(f.c && f.c[1], -3000, 3000, 0)], w: N(f.w, 60, 3000, 400), h: N(f.h, 60, 3000, 300), y: N(f.y, 10, 3000, 120), z: N(f.z, 0.1, 1, 1), m: LF_ID(f.m, LF_M, 'pine'), f: LF_ID(f.f, LF_F, 'water'), s: Math.round(N(f.s, 1, 100, 100)), n: f.n ? 1 : 0, q: f.q ? 1 : 0, u: f.u === 1 || f.u === 2 ? f.u : 0, ...(f.cu != null ? { cu: N(f.cu, -0.05, 0.05, 0) } : {}) };
}
/* area and centre of a closed way */
function lfArea(P) { let a = 0, x = 0, y = 0; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; } return Math.abs(a) < 1e-9 ? { a: 0, x: 0, y: 0 } : { a: Math.abs(a / 2), x: x / (3 * a), y: y / (3 * a) }; }
/* the part under the level y */
function lfUnder(P, y) { const o = []; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n], a = p[1] >= y, b = q[1] >= y; if (a) o.push(p); if (a !== b) { const t = (y - p[1]) / (q[1] - p[1]); o.push([p[0] + (q[0] - p[0]) * t, y]); } } return o; }
/* second moment of area about its own centre */
function lfSpin(P) { let s = 0; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; s += (p[0] * q[1] - q[0] * p[1]) * (p[0] * p[0] + p[0] * q[0] + q[0] * q[0] + p[1] * p[1] + p[1] * q[1] + q[1] * q[1]); } return Math.abs(s / 12); }
function lfNew(f) { const z = f.z, P = []; for (let i = 0; i < f.o.length; i += 2) P.push([f.o[i] * z / LF_U, f.o[i + 1] * z / LF_U]); const A = lfArea(P), r = { f, P, A: A.a, J: lfSpin(P), x: f.c[0] / LF_U, y: f.c[1] / LF_U, th: 0.05 /* never quite upright: what would tip over does */, vx: 0, vy: 0, om: 0, yw: f.y / LF_U, yf: (f.h - LF_B) / LF_U, wide: Math.max(...P.map((p) => p[0])) - Math.min(...P.map((p) => p[0])), still: 0 }; lfSet(r); return r; }
function lfSet(r) { r.rb = LF_M[r.f.m][1] * r.f.s / 100 + 1.2 * (1 - r.f.s / 100); r.rf = LF_F[r.f.f][1]; r.m = r.rb * r.A * LF_L; r.W = r.m * LF_G; }
const lfWorld = (r) => { const c = Math.cos(r.th), s = Math.sin(r.th); return r.P.map((p) => [r.x + p[0] * c - p[1] * s, r.y + p[0] * s + p[1] * c]); };
function lfStep(r, dt) {
  const Q = lfWorld(r), U = lfArea(lfUnder(Q, r.yw)), B = r.rf * LF_G * U.a * LF_L, wet = r.A ? U.a / r.A : 0, M = r.m + 0.7 * r.rf * U.a * LF_L, I = (r.rb * r.J + 0.35 * r.rf * r.J * wet) * LF_L; let fy = r.W - B, tq = -(U.x - r.x) * B, fx = 0; if (U.a < 1e-12) tq = 0;
  const k = r.rf * LF_G * r.wide * LF_L, c = (0.9 * Math.sqrt(k * M) + 0.5 * r.rf * r.wide * LF_L * Math.abs(r.vy)) * wet, cr = 0.55 * Math.sqrt(k * r.wide * r.wide / 12 * I) * wet; let N = 0;
  /* the bottom holds it up where it touches */
  const kn = Math.max(r.W, 1e-4) * 60 / Math.max(r.wide, 1e-3), cn = 1.1 * Math.sqrt(kn * M), low = Q.filter((p) => p[1] > r.yf); for (const p of low) { const rx = p[0] - r.x, ry = p[1] - r.y, v = r.vy + r.om * rx, u = r.vx - r.om * ry, n = Math.max(0, kn * (p[1] - r.yf) + cn * v / low.length), t = clamp(-u * cn / low.length, -0.5 * n, 0.5 * n); N += n; fy -= n; fx += t; tq += rx * -n - ry * t; }
  r.B = B; r.N = N; r.U = U; r.wet = wet; r.vy += (fy - c * r.vy) / M * dt; r.vx += (fx - c * r.vx) / M * dt; const cu = r.calm ? 0 : r.f.cu || 0; if (cu && wet) r.vx += (cu - r.vx) * Math.min(1, 40 * dt * wet); /* a boat goes with the water */ else r.vx *= 1 - Math.min(0.5, 1.2 * dt); r.om += (tq - cr * r.om) / Math.max(I, 1e-12) * dt; if (low.length) r.om *= 1 - Math.min(0.5, 14 * dt); r.y += r.vy * dt; r.x += r.vx * dt; r.th += r.om * dt; if (r.th > Math.PI) r.th -= 2 * Math.PI; if (r.th < -Math.PI) r.th += 2 * Math.PI;
  const w = r.f.w / LF_U, half = r.wide / 2; if (cu) { if (r.x > w + half) r.x = -half; if (r.x < -half) r.x = w + half; r.still = 0; r.level = Math.abs(r.vy) < 0.0012 && Math.abs(fy) < 0.02 * Math.max(r.W, 1e-6); return; } r.level = false; if (r.x < half) { r.x = Math.min(half, w / 2); r.vx = 0; } if (r.x > w - half) { r.x = Math.max(w - half, w / 2); r.vx = 0; }
  const calm = Math.abs(r.vy) < 0.0012 && Math.abs(r.om) < 0.04 && Math.abs(r.vx) < 0.0012 && (r.N > 0 || (Math.abs(fy) < 0.02 * Math.max(r.W, 1e-6) && Math.abs(tq) < 0.0012 * r.W * r.wide)); r.still = calm ? r.still + dt : 0;
}
/* runs it to its rest, out of sight */
function lfRest(r, top) { r.calm = true; for (let i = 0; i < (top || 9000) && r.still < 0.4; i++) lfStep(r, 0.001); r.calm = false; return r; }
/* the state in words, and the share under the surface as the law gives it */
function lfState(r) { const q = r.rb / r.rf; return Math.abs(q - 1) < 0.004 ? { k: 'hang', s: 1 } : q < 1 ? { k: 'float', s: q } : { k: 'sink', s: 1 }; }
const lfNum = (v, u) => fmtNum(Number(v.toPrecision(3))) + '\u00A0' + u;
function lfSay(r) { const s = lfState(r); return s.k === 'float' ? 'ลอย จมอยู่ ' + Math.round(s.s * 100) + '% ของรูป' : s.k === 'sink' ? 'จม แรงพยุงน้อยกว่าน้ำหนัก' : 'ลอยอยู่ใต้ผิวตรงไหนก็ได้ ความหนาแน่นเท่ากับของเหลว'; }
/* everything is drawn through one small set of moves, on a canvas or as the still picture. k: page units to the unit of the drawing is 1 */
function lfPaint(c, r, ink, o) {
  const f = r.f, w = f.w, h = f.h, rgb = LF_F[f.f][2], U = LF_U, Q = lfWorld(r).map((p) => [p[0] * U, p[1] * U]), way = () => { c.beginPath(); Q.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
  const g = c.createLinearGradient(0, f.y, 0, h); g.addColorStop(0, 'rgba(' + rgb + ',0.2)'); g.addColorStop(1, 'rgba(' + rgb + ',0.38)'); c.fillStyle = g; c.fillRect(0, f.y, w, h - LF_B - f.y); c.strokeStyle = 'rgba(' + rgb + ',0.9)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, f.y); if (f.cu) { r.go = ((r.go || 0) + f.cu * LF_U * 0.012) % 60; for (let x = 0; x <= w; x += 5) c.lineTo(x, f.y + 1.6 * Math.sin((x - r.go) * Math.PI / 30)); } else c.lineTo(w, f.y); c.stroke(); c.strokeStyle = 'rgba(110,100,80,0.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, h - LF_B + 1); c.lineTo(w, h - LF_B + 1); c.stroke();
  /* the liquid ends softly on the paper */
  c.save(); c.globalCompositeOperation = 'destination-out'; const e = Math.min(70, w * 0.16); for (const [a, b, x] of [[0, e, 0], [w, w - e, w - e]]) { const q = c.createLinearGradient(a, 0, b, 0); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x, 0, e, h); } c.restore();
  way(); c.fillStyle = LF_M[f.m][2]; c.globalAlpha = o.img ? 0.25 : 0.82; c.fill(); c.globalAlpha = 1; if (f.s < 60) { c.save(); way(); c.clip(); c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); Q.forEach((p, i) => { const x = r.x * U + (p[0] - r.x * U) * 0.86, y = r.y * U + (p[1] - r.y * U) * 0.86; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); c.fill(); c.restore(); }
  c.save(); c.translate(r.x * U, r.y * U); c.rotate(r.th); c.scale(f.z, f.z); if (o.C) c.translate(-o.C[0], -o.C[1]); if (o.img) { /* the thing without its background */ c.save(); c.beginPath(); for (let i = 0; i < f.o.length; i += 2) c[i ? 'lineTo' : 'moveTo'](o.C[0] + f.o[i], o.C[1] + f.o[i + 1]); c.closePath(); c.clip(); for (const q of o.img) { try { c.drawImage(q.im, q.b[0], q.b[1], q.b[2], q.b[3]); } catch (x) { /* the outline is enough */ } } c.restore(); } for (const s of o.st || []) drawStroke(c, s); c.restore(); if (!(o.st || []).length && !o.img) { way(); c.strokeStyle = '#39424F'; c.lineWidth = 2; c.stroke(); }
  /* what is under the surface, seen through the liquid */
  c.save(); way(); c.clip(); c.fillStyle = 'rgba(' + rgb + ',0.3)'; c.fillRect(0, f.y, w, h - f.y); c.restore();
  { const X = Q.map((p) => p[0]), Y = Q.map((p) => p[1]); r.bb = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; } const k = o.k || 1, WD = (o.words || []).slice(), t = lfSay(r); const font = (z) => { c.font = 'bold ' + z + 'px Sarabun, "Noto Sans Thai", sans-serif'; return c.measureText(t).width; }, tw = font(19 * k), zt = tw > w - 26 ? font(19 * k * (w - 26) / tw) : tw, [hx, hy] = lfHead(r, zt, k, WD); c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = ink.halo; c.strokeText(t, hx, hy); c.fillStyle = ink.ink; c.fillText(t, hx, hy); if (!f.n) lfArrows(r).forEach((a) => lfArrow(c, a, ink, k, r, WD)); r.tags = WD.slice((o.words || []).length);
}
/* the forces, longest 84: weight down from the middle, buoyancy up from the middle of the wet part, the push of the bottom where it stands */
function lfArrows(r) {
  const rest = r.still > 0.3 || r.level, B = rest && lfState(r).k === 'float' && !r.N ? r.W : r.B || 0, N = rest && r.N ? Math.max(0, r.W - B) : r.N || 0, top = Math.max(r.W, B, N, 1e-9), l = (v) => 84 * v / top, U = LF_U, L = [{ x: r.x * U, y: r.y * U, d: l(r.W), s: 1, c: '#C93A32', n: 'W', v: r.W, dx: -1 }]; if (B > 0.004 * top) L.push({ x: r.U.x * U, y: r.U.y * U, d: l(B), s: -1, c: '#1F62C4', n: 'B', v: B, dx: 1 }); if (N > 0.004 * top) L.push({ x: r.x * U - 26, y: r.yf * U, d: l(N), s: -1, c: '#14804A', n: 'N', v: N, dx: -1 }); return L.map((a) => Object.assign(a, { t: r.f.u ? '' : lfNum(a.v, 'N') }));
}
/* the words on the page over a box, as places in it: the name of the boat, written or typed, stays to be read and no number is put on it */
function lfWords(it) {
  const o = [], put = (b) => { const q = [b[0] - it.x - 3, b[1] - it.y - 2, b[2] - it.x + 3, b[3] - it.y + 2]; if (q[2] > 0 && q[0] < it.w && q[3] > 0 && q[1] < it.w * (it.ar || 1) && o.length < 80) o.push(q); }; if (!S.page) return o;
  for (const x of S.page.items || []) if ((!x.type || x.type === 'text') && x.id !== it.id && !x.zhide) put(tightItemBox(x)); const own = new Set(((it.dr && it.dr.s) || []).map((q) => q.id)); for (const x of shownStrokes()) if (x.s && x.s.on !== it.id && !own.has(x.s.id)) put(sbox(x.s)); return o;
}
const lfOver = (q, L) => { let n = 0; for (const o of L) { const w = Math.min(q[2], o[2]) - Math.max(q[0], o[0]), h = Math.min(q[3], o[3]) - Math.max(q[1], o[1]); if (w > 0 && h > 0) n += w * h; } return n; };
/* where the letter and the number of an arrow go, [left, middle]: beside its head; on the other side, further along or back along the arrow where words are
   in the way. While the thing bobs it stays where it was as long as that is as good, so nothing jumps */
function lfSpot(r, a, w, k, L) {
  const y = a.y + a.s * (a.d - 9), R = a.x + 15, Z = a.x - 15 - w, C = [], B = [r.bb || [0, 0, 0, 0]], one = a.dx > 0 ? [R, Z] : [Z, R]; for (const dy of [0, a.s * 24 * k, -a.s * 24 * k, a.s * 48 * k, -a.s * 48 * k]) for (const x of one) C.push([x, y + dy]);
  const cost = (q) => { const b = [q[0], q[1] - 18 * k, q[0] + w, q[1] + 10 * k]; return lfOver(b, L) + 0.2 * lfOver(b, B) + 30 * (Math.max(0, 4 - b[0]) + Math.max(0, b[2] - r.f.w + 4) + Math.max(0, 2 - b[1]) + Math.max(0, b[3] - r.f.h + 2)); }, M = r.at || (r.at = {}), was = M[a.n], old = was == null ? 1e9 : cost(C[was]); let best = 0, bc = 1e9; C.forEach((q, i) => { const v = cost(q) + i * 3; if (v < bc - 1e-6) { bc = v; best = i; } });
  const i = was != null && old <= bc + 40 && !(r.still > 0.3 || r.level) ? was : best; M[a.n] = i; const q = C[i]; L.push([q[0], q[1] - 18 * k, q[0] + w, q[1] + 10 * k]); return q;
}
/* the line that says floats or sinks: over the picture at the left, else at the right, else under the bottom */
function lfHead(r, w, k, L) { const f = r.f, C = [[20, 17 * k], [f.w - w - 12, 17 * k], [20, f.h - 14 * k], [20, 41 * k]], c = C.map((q, i) => lfOver([q[0], q[1] - 12 * k, q[0] + w, q[1] + 12 * k], L) + i * 0.5); let i = c.indexOf(Math.min(...c)); if (r.hd != null && c[r.hd] <= c[i] + 40 && !(r.still > 0.3 || r.level)) i = r.hd; r.hd = i; L.push([C[i][0], C[i][1] - 12 * k, C[i][0] + w, C[i][1] + 12 * k]); return C[i]; }
/* a whole head on the arrow, a harpoon over the letter */
function lfArrow(c, a, ink, k, r, W) {
  if (a.d < 3) return; if (ink.dk) a.c = ink.dk[a.c] || a.c; const y1 = a.y + a.s * a.d, q = Math.min(11, a.d * 0.6); c.strokeStyle = a.c; c.fillStyle = a.c; c.lineWidth = 3.6; c.lineCap = 'butt'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x, y1 - a.s * q); c.stroke(); c.beginPath(); c.moveTo(a.x, y1); c.lineTo(a.x - q * 0.62, y1 - a.s * q * 1.25); c.lineTo(a.x + q * 0.62, y1 - a.s * q * 1.25); c.closePath(); c.fill(); c.beginPath(); c.arc(a.x, a.y, 3.6, 0, 6.2832); c.fill();
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = 15 * k + 'px Sarabun, sans-serif'; const [L, y] = lfSpot(r, a, 20 * k + c.measureText(a.t).width, k, W), put = (font, t, X) => { c.font = font; c.lineWidth = 4.5; c.strokeStyle = ink.halo; c.strokeText(t, X, y); c.fillText(t, X, y); }; put('italic bold ' + 19 * k + 'px "Times New Roman", serif', a.n, L); put(15 * k + 'px Sarabun, sans-serif', a.t, L + 20 * k); c.strokeStyle = a.c; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(L, y - 13 * k); c.lineTo(L + 13 * k, y - 13 * k); c.lineTo(L + 8 * k, y - 17 * k); c.stroke();
}
/* the still picture: how it lies when it has come to rest */
function lfStill(it) {
  const f = lfClean(it.flo); if (!f) return ''; const r = lfRest(lfNew(f)), n = (v) => Math.round(v * 10) / 10, w = f.w, h = f.h, U = LF_U, Q = lfWorld(r).map((p) => n(p[0] * U) + ' ' + n(p[1] * U)).join('L'), rgb = 'rgb(' + LF_F[f.f][2] + ')', C = f.a || lfC(it, f), o = ['<rect x="0" y="' + n(f.y) + '" width="' + n(w) + '" height="' + n(h - LF_B - f.y) + '" fill="' + rgb + '" fill-opacity="0.26"/>', '<path d="M0 ' + n(f.y) + 'H' + n(w) + '" stroke="' + rgb + '" stroke-width="2.4" fill="none"/>', '<path d="M' + Q + 'Z" fill="' + LF_M[f.m][2] + '" fill-opacity="0.82" stroke="#39424F" stroke-width="' + ((it.dr && it.dr.s || []).length ? 0 : 2) + '"/>'];
  const c = Math.cos(r.th) * f.z, s = Math.sin(r.th) * f.z; let size = 0; for (const q of (it.dr && it.dr.s) || []) { const P = srThin(strokePts(q.p || []), 0.8).map((p) => { const x = p[0] - C[0], y = p[1] - C[1]; return n(r.x * U + x * c - y * s) + ' ' + n(r.y * U + x * s + y * c); }); if (P.length < 2 || size > 60000) continue; const d = 'M' + P.join('L'); size += d.length; o.push('<path d="' + d + '" fill="none" stroke="' + (/^#[0-9a-f]{3,8}$/i.test(q.c) ? q.c : '#1B222C') + '" stroke-width="' + n(clamp((q.w || 3) * f.z, 0.6, 30)) + '" stroke-linecap="round" stroke-linejoin="round"' + (q.k === 'h' ? ' stroke-opacity="0.36"' : '') + '/>'); }
  const WD = lfWords(it), hd = lfHead(r, lfSay(r).length * 8.6, 1, WD); if (!f.n) for (const a of lfArrows(r)) { const y1 = a.y + a.s * a.d, [L, ly] = lfSpot(r, a, 66, 1, WD); o.push('<path d="M' + n(a.x) + ' ' + n(a.y) + 'V' + n(y1 - a.s * 11) + '" stroke="' + a.c + '" stroke-width="3.6" fill="none"/><path d="M' + n(a.x) + ' ' + n(y1) + 'l-7 ' + -a.s * 14 + 'h14z" fill="' + a.c + '"/><text x="' + n(L) + '" y="' + n(ly + 6) + '" font-size="19" font-style="italic" font-weight="bold" font-family="Times New Roman, serif" fill="' + a.c + '">' + a.n + '</text><path d="M' + n(L) + ' ' + n(ly - 13) + 'h13l-5 -4" stroke="' + a.c + '" stroke-width="1.6" fill="none"/><text x="' + n(L + 20) + '" y="' + n(ly + 5) + '" font-size="15" font-family="Sarabun, sans-serif" fill="' + a.c + '">' + a.t + '</text>'); }
  o.push('<text x="' + n(hd[0]) + '" y="' + n(hd[1] + 6) + '" font-size="19" font-weight="bold" font-family="Sarabun, sans-serif" fill="#1B222C">' + lfSay(r) + '</text>'); return cleanSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n(w) + ' ' + n(h) + '">' + o.join('') + '</svg>');
}
/* the centre of the outline on the page as it was drawn: the lines in dr are from there */
const lfC = (it, f) => { const d = it.dr || { x: it.x, y: it.y }, a = Array.isArray(it.flo.a) ? it.flo.a : null; return a && isFinite(a[0]) && isFinite(a[1]) ? [+a[0], +a[1]] : [(+d.x || 0) + f.c[0], (+d.y || 0) + f.c[1]]; };
const lfAlt = (f) => 'ลอยหรือจม: ' + LF_M[f.m][0] + ' ใน' + LF_F[f.f][0];
async function laGoFloat(o, api) {
  api.done(); const L = await laSaid(o), nm = await laNamed(o); if (!planSimOk({ flo: 1 }) || !o.b || !o.b.P) return; let P = o.b.P; if (P.length > 160) P = srThin(P, 1.2).slice(0, 340); const A = lfArea(P), b = srBox(P), bw = b[2] - b[0], bh = b[3] - b[1], reach = Math.max(...P.map((p) => srD(p, [A.x, A.y]))), top = Math.max(bh * 1.1, 40, o.b.pic ? 0 : A.y - srBox([].concat(...laLines(o.refs)))[1] + bh * 0.4) + 60;
  const h0 = top + Math.max(bh * 1.45 + 70, reach + bh / 2 + 60, 150) + LF_B, w0 = Math.max(bw * 1.55, bw + 170, 340), z = Math.min(1, (H - 16) / h0, (W - 16) / w0), w = Math.round(w0 * z), h = Math.round(h0 * z), y = Math.round(top * z), x0 = Math.round(clamp(A.x - w / 2, 4, W - 4 - w)), y0 = Math.round(clamp(A.y - y, 4, H - 4 - h)), n = (v) => Math.round(v * 10) / 10;
  const flo = { v: 1, o: [].concat(...P.map((p) => [n(p[0] - A.x), n(p[1] - A.y)])), c: [n(clamp(A.x - x0, bw * z / 2, w - bw * z / 2)), n(clamp(A.y - y0, bh * z / 2 + 4, h - bh * z / 2 - LF_B - 4))], w, h, y, z: Math.round(z * 1000) / 1000, m: 'pine', f: 'water', s: 100, a: [n(A.x), n(A.y)] }; if (o.b.more) flo.q = 1; if (L) { const t = L.map((l) => l.t || '').join('\n'), m = lfNamed(t, LF_M), q = NM.one([t], 'm'), w = NM.one([t], 'F'); if (m) flo.m = m; const g = lfNamed(t, LF_F); if (g) flo.f = g; if (q.v != null || q.odd || w.v != null || w.odd) flo.u = 1; else if (L.some((l) => l.t == null)) flo.u = 2; } { const m = nm && nm.m === 'plastic' ? 'abs' : nm && nm.m; if (m && Object.prototype.hasOwnProperty.call(LF_M, m)) flo.m = m; if (nm && nm.k === 'boat' && flagOn('named')) { /* a boat is hollow: a third of the weight of the water it could push away */ flo.s = clamp(Math.round(100 * 330 / LF_M[flo.m][1]), 3, 100); flo.cu = 0.02; } } const it = { type: 'svg', tfit: 1, fr: 0, x: x0, y: y0, w, ar: Math.round(h / w * 1000) / 1000, flo, alt: lfAlt(flo) }; it.dr = { x: x0, y: y0, w, s: laStrokes(o.refs).map((q) => q.s), i: [] }; it.svg = lfStill(it); laPut(it, o.refs, o.ids);
}
/* a material or a liquid named by the drawing: the one name of the table that is there as a word of its own; two are none */
function lfNamed(t, T) { const A = String(t).split(/[\s,;:=()]+/).filter(Boolean), H = Object.keys(T).filter((k) => A.includes(T[k][0]) || (LF_AS[k] || []).some((n) => A.includes(n))); return H.length === 1 ? H[0] : ''; }
const LF_AS = { foam: ['foam'], cork: ['cork', 'จุกคอร์ก'], ice: ['ice'], steel: ['เหล็ก', 'steel', 'iron'], alu: ['อลูมิเนียม', 'aluminium'], glass: ['glass', 'กระจก'], gold: ['ทอง', 'gold'], rubber: ['rubber'], brick: ['brick'], stone: ['stone', 'ก้อนหิน'], water: ['water'], sea: ['ทะเล'], oil: ['น้ำมัน', 'oil'] };
const lfInk = () => { const dk = (S.page && S.page.paper === 'board') || darkBg(curBg()); return dk ? { dk: { '#C93A32': '#FF8A80', '#1F62C4': '#8FBEFF', '#14804A': '#63DDA0' }, ink: '#EEF1F5', halo: 'rgba(24,33,45,0.85)' } : { ink: '#1B222C', halo: 'rgba(255,255,255,0.88)' }; };
let lfRaf = 0, lfLast = 0;
function lfDraw(r) { const cv = r.cv, f = r.f; if (!cv) return; const w = cv.clientWidth || f.w, sc = Math.max(0.1, (S.base || 1) * (S.zoom || 1)), dpr = Math.min(3, (window.devicePixelRatio || 1) * Math.max(1, sc), Math.sqrt(1.8e6 / (w * w * f.h / f.w))), X = Math.round(w * dpr), Y = Math.round(w * dpr * f.h / f.w); if (cv.width !== X || cv.height !== Y) { cv.width = X; cv.height = Y; } const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, X, Y); c.setTransform(X / f.w, 0, 0, X / f.w, 0, 0); r.o.k = clamp(0.78 * f.w / w / sc, 1, 1.9); { const n = performance.now(); if (!r.wdT || n - r.wdT > 700) { r.wdT = n; const it = findItem(r.id); r.o.words = it ? lfWords(it) : []; } } lfPaint(c, r, lfInk(), r.o); if (r.out) r.out(); }
function lfRedraw() { for (const r of LFR.values()) if (r.cv && r.cv.isConnected) lfDraw(r); }
function lfTick(ts) {
  lfRaf = 0; const dt = lfLast ? Math.min(0.04, (ts - lfLast) / 1000) : 1 / 60; lfLast = ts; let any = false; const wait = S.penDown > 0 || (typeof flowMoving === 'function' && flowMoving());
  for (const [id, r] of LFR) { if (!r.cv || !r.cv.isConnected) { if (!findItem(id)) LFR.delete(id); continue; } if (!r.on) continue; if ((wait && !r.held) || offView(r.cv)) { any = true; continue; } if (r.held) { r.x += (r.held.x - r.x) * 0.5; r.y += (r.held.y - r.y) * 0.5; r.vx = r.vy = r.om = 0; const U = lfArea(lfUnder(lfWorld(r), r.yw)); r.U = U; r.B = r.rf * LF_G * U.a * LF_L; r.N = 0; r.still = 0; } else for (let i = 0; i < 24; i++) lfStep(r, dt * 0.55 / 24); if (r.still > 0.35) r.on = false; else any = true; lfDraw(r); }
  if (any) lfRaf = requestAnimationFrame(lfTick); else lfLast = 0;
}
const lfAt = (id) => LFR.get(id), lfSayOf = (id) => lfSay(LFR.get(id));
function lfGo(r) { r.on = true; r.still = 0; if (!lfRaf) { lfLast = 0; lfRaf = requestAnimationFrame(lfTick); } }
const lfMine = (it) => !S.present && !S.show && !(typeof pageLock === 'function' && pageLock()) && !(it.by === 'teacher' && isStudentSide()) && !(typeof zoPin === 'function' && zoPin(it));
function lfKeep(r) { const it = findItem(r.id); if (!it || !lfMine(it)) return; const before = clone(S.page.items || []), items = clone(before), x = items.find((t) => t.id === r.id), f = Object.assign({}, r.f, Array.isArray(it.flo.a) ? { a: it.flo.a } : {}); if (JSON.stringify(f) === JSON.stringify(it.flo)) return; x.flo = f; x.alt = lfAlt(f); x.svg = lfStill(x); r.saved = JSON.stringify(lfClean(f)); const d = itemsEl.querySelector('.item[data-id="' + r.id + '"]'); if (d) d._sig = JSON.stringify(Object.assign({}, x, { x: 0, y: 0, w: 0 })); setItems(items, before); }
/* the live box, in place of the still picture */
function lfBuild(d, it) {
  const f = lfClean(it.flo); if (!f) { d.innerHTML = cleanSvg(it.svg) || ''; return; } laCss(); d.innerHTML = ''; d.classList.add('flobox', 'live', 'no-ink'); d.classList.remove('modwait'); d.style.minHeight = ''; const js = JSON.stringify(f); let r = LFR.get(it.id);
  if (!r) { r = lfNew(f); r.id = it.id; r.saved = js; LFR.set(it.id, r); if (matchMedia('(prefers-reduced-motion: reduce)').matches || S.present === undefined) lfRest(r); } else if (r.saved !== js) { r.f = f; lfSet(r); r.saved = js; }
  const C = lfC(it, f), dr = it.dr || {}, st = (Array.isArray(dr.s) ? dr.s : []).slice(0, 80).filter((s) => s && Array.isArray(s.p) && s.p.length < 30000 && s.k !== 'n'); r.o = { C, st, img: null }; const cv = document.createElement('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', it.alt || 'ลอยหรือจม'); d.appendChild(cv); r.cv = cv; r.d = d;
  for (const q of (Array.isArray(dr.i) ? dr.i : []).slice(0, 2)) if (q && okAsset(q.asset) && isFinite(q.x) && isFinite(q.y)) getAssetBlob(q.asset).then((b) => { if (!b) return; const u = URL.createObjectURL(b), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); const bx = lfImgBox(q, im); r.o.img = (r.o.img || []).concat([{ im, b: bx }]); lfDraw(r); }; im.src = u; }).catch(() => {});
  r.out = null; if (!S.present && !S.show) lfStrip(d, r); lfBind(d, cv, it, r); if (it.still) { lfRest(r); lfDraw(r); return; } lfDraw(r); lfGo(r);
}
/* where the picture was: the same room round it as on the page (itemBox of an img) */
const lfImgBox = (q, im) => { const w = +q.w || 200, ar = im.naturalWidth ? im.naturalHeight / im.naturalWidth : 1; return Array.isArray(q.bx) && q.bx.length === 4 && q.bx.every((v) => typeof v === 'number' && isFinite(v)) ? q.bx : [+q.x, +q.y, w, w * ar]; };
function lfStrip(d, r) {
  const s = document.createElement('div'); s.className = 'lfs no-ink'; for (const e of ['pointerdown', 'pointerup']) s.addEventListener(e, (x) => x.stopPropagation()); const set = (k, v) => { r.f[k] = v; lfSet(r); lfGo(r); lfDraw(r); };
  const pick = (k, name, T) => { const l = document.createElement('label'), t = document.createElement('span'), q = document.createElement('select'); t.textContent = name; q.dataset.k = k; for (const i in T) { const o = document.createElement('option'); o.value = i; o.textContent = T[i][0] + ' ' + fmtNum(T[i][1]) + ' kg/m³'; q.appendChild(o); } q.value = r.f[k]; q.onchange = () => { set(k, q.value); lfKeep(r); }; l.append(t, q); s.appendChild(l); }; pick('m', 'วัสดุ', LF_M); pick('f', 'ของเหลว', LF_F);
  { const l = document.createElement('label'), t = document.createElement('span'), g = document.createElement('input'), o = document.createElement('output'); l.className = 'lfw'; t.textContent = 'เนื้อวัสดุในรูป'; g.type = 'range'; g.min = 2; g.max = 100; g.step = 1; g.dataset.k = 's'; g.value = r.f.s; const say = () => { o.textContent = r.f.s >= 100 ? 'ตันทั้งชิ้น' : r.f.s + '% ที่เหลือเป็นอากาศ'; }; say(); g.oninput = () => { set('s', +g.value); say(); }; g.onchange = () => lfKeep(r); l.append(t, g, o); s.appendChild(l); }
  if (r.f.cu != null) { const l = document.createElement('label'), t = document.createElement('span'), g = document.createElement('input'), o = document.createElement('output'); l.className = 'lfw'; t.textContent = 'กระแสน้ำ'; g.type = 'range'; g.min = -5; g.max = 5; g.step = 0.5; g.dataset.k = 'cu'; g.value = r.f.cu * 100; const say = () => { o.textContent = r.f.cu ? fmtNum(Math.abs(r.f.cu * 100)) + '\u00A0cm/s' + (r.f.cu > 0 ? ' ไปทางขวา' : ' ไปทางซ้าย') : 'นิ่ง'; }; say(); g.oninput = () => { set('cu', +g.value / 100); say(); }; g.onchange = () => lfKeep(r); l.append(t, g, o); s.appendChild(l); }
  { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'แสดงแรง'; b.dataset.k = 'n'; b.setAttribute('aria-pressed', r.f.n ? 'false' : 'true'); b.onclick = () => { r.f.n = r.f.n ? 0 : 1; b.setAttribute('aria-pressed', r.f.n ? 'false' : 'true'); lfDraw(r); lfKeep(r); }; s.appendChild(b); }
  const p = document.createElement('p'); s.appendChild(p); let was = ''; r.out = () => { const t = 'ความหนาแน่นเฉลี่ย ' + lfNum(r.rb, 'kg/m³') + ' ของเหลว ' + lfNum(r.rf, 'kg/m³'); if (t !== was) { was = t; p.innerHTML = '<b></b><small></small>'; p.firstChild.textContent = t; p.lastChild.textContent = (r.f.u ? (r.f.u === 1 ? 'น้ำหนักที่เขียนไว้ไม่ได้ใช้ ' : 'มีสิ่งที่เขียนไว้แต่ยังไม่ได้อ่าน ') + 'จึงไม่บอกแรงเป็นตัวเลข ' : '') + (r.f.q ? 'คิดเฉพาะชิ้นที่ใหญ่ที่สุด ชิ้นอื่นไม่มีน้ำหนัก ' : '') + 'คิดเป็นแท่งยาว 10\u00A0cm หน้าตัดเท่ารูปที่วาด เนื้อสม่ำเสมอ ภาพช้ากว่าจริงเพื่อให้ดูทัน'; } }; d.appendChild(s);
}
/* pushed down or lifted with a finger or the mouse, then let go */
function lfBind(d, cv, it, r) {
  const at = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * r.f.w / (b.width || 1) / LF_U, (e.clientY - b.top) * r.f.h / (b.height || 1) / LF_U]; }, hot = (e) => { if (S.present || S.show || it.still || r.held || e.pointerType === 'pen' || S.tool === 'lasso' || S.tool === 'eraser' || S.tool === 'laser' || (S.sel && S.sel.items.includes(it.id)) || (e.pointerType === 'touch' && S.penDown > 0)) return null; const p = at(e), Q = lfWorld(r); return srIn(Q, p[0], p[1]) || Q.some((q) => srD(q, p) < 12 / LF_U) ? p : null; };
  cv.addEventListener('pointerdown', (e) => { if (e.button) return; const p = hot(e); if (!p) return; e.stopPropagation(); e.preventDefault(); const id = e.pointerId, dx = r.x - p[0], dy = r.y - p[1], w = r.f.w / LF_U, h = r.f.h / LF_U; let far = 0; try { cv.setPointerCapture(id); } catch (x) { /* fine */ } const go = (v) => { const q = at(v); far = Math.max(far, srD(q, p) * LF_U); if (far > 6 && !r.held) r.held = {}; if (r.held) { r.held.x = clamp(q[0] + dx, r.wide / 2, w - r.wide / 2); r.held.y = clamp(q[1] + dy, 0.004, h - 0.006); lfGo(r); } };
    const move = (v) => { if (v.pointerId === id) { v.stopPropagation(); go(v); } }, up = (v) => { if (v.pointerId !== id) return; for (const [n, fn] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) cv.removeEventListener(n, fn); if (r.held) { r.held = null; lfGo(r); } }; cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); });
  cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) cv.style.cursor = hot(e) ? 'grab' : ''; });
}
function laCss() {
  if ($('#laCss')) return; const s = document.createElement('style'); s.id = 'laCss';
  s.textContent = '.mvbody .lafold{display:none!important}.mvbody.laon>*:not(.laask){display:none!important}.lafit{margin:2px 0 10px}.lafit .lah{margin:0 0 8px;font-weight:700}.lafit .lamore{margin-top:10px;width:100%}.laask .lahd{display:flex;gap:12px;align-items:center;margin-bottom:10px}.laask .lafig{display:flex;justify-content:center;background:#FFFFFF;border-radius:14px;padding:6px}.laask .lafig svg{width:100%;max-height:calc(46 * var(--vh,1vh));display:block}.laask .lapick{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0}.laask .lapick .chip{min-height:44px}.laask .lanote{margin:0 0 10px;opacity:.8}.laask .lanote:empty{display:none}.laask g:focus{outline:none}'
    + '.item.flobox{padding:0;font-family:var(--ui);line-height:1.35}.flobox canvas{display:block;width:100%;height:auto;touch-action:none}.flobox .lfs{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:15.5px}.flobox .lfs label{display:flex;align-items:center;gap:8px;white-space:nowrap}.flobox .lfs select{min-height:44px;font:inherit;border-radius:10px;border:1.5px solid rgba(90,105,130,0.4);background:#FFFFFF;color:#14181F;padding:0 8px;max-width:250px}.flobox .lfs .lfw{flex:1 1 270px;min-width:0}.flobox .lfs input{flex:1 1 90px;min-width:56px;height:44px;margin:0;accent-color:#2F4BB8;touch-action:none}.flobox .lfs button{min-height:44px;font:600 15px/1.2 var(--ui);padding:0 14px;border-radius:12px;border:1.5px solid rgba(90,105,130,0.4);background:transparent;color:inherit}.flobox .lfs button[aria-pressed="true"]{background:#2F4BB8;border-color:#2F4BB8;color:#FFFFFF}.flobox .lfs p{flex:1 1 100%;margin:0}.flobox .lfs p b{font-weight:600}.flobox .lfs small{display:block;color:#5A6472}'; document.head.appendChild(s);
}
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { lfClean, lfNew, lfSet, lfStep, lfRest, lfState, lfArea, lfUnder, lfSpin, laPicMask, LF_M, LF_F });

