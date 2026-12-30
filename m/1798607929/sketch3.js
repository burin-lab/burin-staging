/* BURIN part: sketch3 (loaded when first used) */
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

