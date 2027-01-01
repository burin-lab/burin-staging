/* BURIN part: fluid (loaded when first used) */
/* ---------- which lines are writing and which are a drawing (switch "inkwords"): for every model that takes what was drawn on the page.
   A small helper with nothing from outside it, so more than one part can hold it. No AI, no waiting: shapes and places only.

   inkWords(strokes, o): strokes [{ id, p: [x, y, pressure, ...] }] in tenths of the units of the page, as the page keeps them.
     o.mark { w: [ids], d: [ids] } what somebody said it is: goes before everything; o.read: a Set of ids that were already read as text
     -> { words: Set of ids, sure: false when something was a guess, groups: [{ k: 'w' | 'd', ids, b: [x0, y0, x1, y1], sure, lead: an arrow, a leader or an underline }], plain: Set of
        ids that are a drawing whatever comes beside them (large, or a closed shape) }
   Lines that touch are one piece. Writing is: several small pieces in a row with their marks above and below; one line that goes up and
   down like joined letters; a small open mark beside a drawing; the arrow, the leader line and the underline that belong to it.
   When in doubt it is a drawing: a closed shape alone, equal closed shapes or straight lines in a row, a long line, what is as large as
   the drawing, and all of it when nothing else is there ---------- */
function inkWords(strokes, o) {
  o = o || {}; const words = new Set(), plain = new Set(), groups = [], M = new Map(), T = 5; for (const i of (o.mark && o.mark.w) || []) M.set(i, 'w'); for (const i of (o.mark && o.mark.d) || []) M.set(i, 'd');
  const X = []; for (const s of strokes || []) { if (!s || !s.p || s.p.length < 3) continue; X.push(iwLine(s)); } const res = { words, plain, groups, sure: true }; if (!X.length) return res;
  const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], gapX = (a, b) => Math.max(a[0], b[0]) - Math.min(a[2], b[2]), gapY = (a, b) => Math.max(a[1], b[1]) - Math.min(a[3], b[3]);
  /* a leader or an arrow is one straight open line: looked at by itself, after the rest is known */
  const N = X.length, up = X.map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, near = (a, b, m) => gapX(a.b, b.b) <= m && gapY(a.b, b.b) <= m && iwDist(a.P, b.P, m) <= m;
  const lone = X.map((x) => x.straight && x.len > 24), lock = X.map(() => false);
  /* arrows first: they often touch what they point at, and are no part of it */
  for (let i = 0; i < N; i++) { const x = X[i]; if (x.len < 24 || x.ring || lock[i]) continue; if (iwArrow({ m: [x], size: x.size })) { lock[i] = true; continue; } if (x.bow > 0.3) continue; for (const e of [x.P[0], x.P[x.P.length - 1]]) { const J = []; X.forEach((y, j) => { if (j !== i && !lock[j] && !y.ring && y.size < 0.5 * x.len && iwDist([e], y.P, 7) <= 0.12 * x.len + 5) J.push(j); }); if (J.length && J.length < 4 && iwArrow({ m: [x].concat(J.map((j) => X[j])), size: x.size })) { lock[i] = true; for (const j of J) { lock[j] = true; up[find(j)] = find(i); } break; } } }
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (!lone[i] && !lone[j] && !lock[i] && !lock[j] && find(i) !== find(j) && near(X[i], X[j], T)) up[find(i)] = find(j);
  /* straight lines that meet at their ends make a drawing (a house, a box) or a letter (A, H): together, unless one end is free */
  const free = X.map((x, i) => { if (!lone[i]) return null; const E = [x.P[0], x.P[x.P.length - 1]]; return E.map((e) => !X.some((y, j) => j !== i && iwDist([e], y.P, 7) <= 7)); });
  for (let i = 0; i < N; i++) if (lone[i] && !lock[i]) for (let j = 0; j < N; j++) if (i !== j && !lock[j] && find(i) !== find(j) && near(X[i], X[j], T) && ((X[i].len < 48 && X[j].size < 48) || (!free[i][0] && !free[i][1] && (!lone[j] || (!free[j][0] && !free[j][1]))))) up[find(i)] = find(j);
  const by = new Map(); X.forEach((x, i) => { const g = find(i); if (!by.has(g)) by.set(g, []); by.get(g).push(x); });
  const C = [...by.values()].map((m) => { const b = m.reduce((a, x) => join(a, x.b), [1e9, 1e9, -1e9, -1e9]), w = b[2] - b[0], h = b[3] - b[1], c = { m, b, w, h, size: Math.max(w, h), k: '', part: Math.max(...m.map((x) => Math.hypot(x.w, x.h))) / Math.max(1, Math.hypot(w, h)) }; c.line = m.every((x) => x.straight); c.ring = m.length === 1 ? m[0].ring : c.size > 24 && (m.some((x) => x.ring && x.size > 0.7 * c.size) || (m.length < 9 && iwSolid(m, b) > (c.size > 60 ? 0.4 : 0.55))); c.arrow = iwArrow(c); c.hand = m.length === 1 && iwHand(m[0]); return c; });
  /* what holds something inside it is a drawing, and small things inside are part of it (windows, an eye) */
  for (const c of C) if (c.ring || c.size > 60) for (const d of C) if (d !== c && d.size < 0.62 * c.size && d.b[0] >= c.b[0] - 1 && d.b[2] <= c.b[2] + 1 && d.b[1] >= c.b[1] - 1 && d.b[3] <= c.b[3] + 1 && !(c.hand && c.h < 80)) { if (!d.into || d.into.size > c.size) d.into = c; }
  const lined = (c) => c.w > 1.4 * c.h && c.h < 84 && ((c.m.length > 2 && c.part < 0.62) || c.hand) && !c.ring; /* joined-up writing, one piece */
  for (const c of C) c.big = !c.into && !c.arrow && !lined(c) && (c.size > 112 || (c.ring && c.size >= 45)); let D = Math.max(0, ...C.filter((c) => c.big).map((c) => c.size));
  /* a line that touches the drawing is a part of it or leads to it, no letter */
  for (const c of C) c.on = c.line && c.m.length === 1 && c.size > 24 && C.some((q) => q.big && q !== c && iwMin(c.m, q.m) < 9);
  /* two straight lines alike side by side (legs, a trunk, the walls of a tube) are a drawing, not a leader or an underline */
  for (const c of C) c.twin = c.line && c.m.length === 1 && c.size > 24 && C.some((q) => { if (q === c || !q.line || q.m.length > 1 || q.size < 0.72 * c.size || c.size < 0.72 * q.size || q.arrow || c.arrow) return false; const a = Math.min(Math.max(Math.abs(c.b[0] - q.b[0]), Math.abs(c.b[2] - q.b[2])), 1e9), b = Math.max(Math.abs(c.b[1] - q.b[1]), Math.abs(c.b[3] - q.b[3])); return Math.min(a, b) < 0.25 * c.size && Math.max(a, b) > 12 && Math.max(a, b) < 1.6 * c.size; });
  /* ----- rows ----- */
  const G = C.filter((c) => !c.big && !c.arrow && !c.on && !(c.twin && c.size > 48) && c.h < 100 && c.size <= (lined(c) ? 900 : 112)), main = G.filter((c) => c.h > 11 || c.w > 8), hs = main.map((c) => c.h).sort((a, b) => a - b), H = hs.length ? hs[Math.floor(hs.length * 0.6)] : 0, R = [];
  for (const c of main.slice().sort((a, b) => a.b[0] - b.b[0])) {
    let best = null, d = 1e9; for (const r of R) { if (r.into !== c.into || (r.h > 44 && c.h < 0.45 * r.h)) continue; const t = r.tail, g = c.b[0] - r.b[2], hh = Math.max(16, r.h), over = Math.min(c.b[3], Math.max(t.b[3], r.y1)) - Math.max(c.b[1], Math.min(t.b[1], r.y0)); if (g > 1.25 * hh || c.h > 2.6 * r.h || (over < 0.3 * Math.min(c.h, r.h) && !(c.h < 0.5 * r.h && over > -0.25 * r.h))) continue; const q = Math.max(0, g) + Math.max(0, -over); if (q < d) { d = q; best = r; } }
    if (!best) { R.push({ into: c.into, c: [c], b: c.b.slice(), tail: c, h: c.h, y0: c.b[1], y1: c.b[3] }); continue; } best.c.push(c); best.b = join(best.b, c.b); if (c.h > 0.6 * best.h) { best.tail = c; const n = best.c.map((q) => q.h).sort((a, b) => a - b); best.h = n[Math.floor(n.length * 0.6)]; best.y0 = c.b[1]; best.y1 = c.b[3]; }
  }
  /* what stands under and over: small rows close to a longer one belong to it (vowels, tone marks, the parts of a fraction) */
  const put = (c, k, sure) => { c.k = k; if (!sure) c.guess = true; };
  for (const r of R) {
    const n = r.c.length, open = r.c.filter((c) => !c.ring && !c.line), rings = r.c.filter((c) => c.ring), lines = r.c.filter((c) => c.line), big = D && r.h > 0.8 * D; r.open = open.length;
    if (r.into && !lined(r.into) && !(n > 2 && open.length > 1) && !open.some(lined)) continue;
    if (open.some(lined)) { r.k = 'w'; r.sure = true; continue; }
    if (n > 1 && open.length && (n > 2 || open.length > 1 || !big)) { /* a ring much larger than the letters beside it is no letter */ const h0 = open.map((c) => c.h).sort((a, b) => a - b)[open.length >> 1]; for (const c of rings) if (c.h > 1.5 * h0 && c.h > 26) c.out = true; r.k = 'w'; r.sure = n > 2; if (n === 2 && rings.length === 1 && !D && !(rings[0].h < 1.35 * open[0].h && gapX(rings[0].b, open[0].b) < 0.9 * open[0].h) && !C.some((c) => c !== rings[0] && c.ring && !c.into)) rings[0].out = true; continue; }
    if (n > 1 && rings.length && lines.length && (r.h < 60 && (D || n > 2) || (r.h < 50 && r.c.every((c) => c.h > 0.7 * r.h) && r.b[2] - r.b[0] < 1.4 * n * r.h))) { r.k = 'w'; r.sure = false; continue; } /* 10, 100 */
    if (n > 1 && !rings.length && lines.length === n && D && r.b[2] - r.b[0] < 0.3 * D && r.h < 40) { r.k = 'w'; r.sure = false; }
  }
  const W = () => R.filter((r) => r.k === 'w'); for (const r of W()) for (const c of r.c) if (!c.out) put(c, 'w', r.sure);
  const marks = (c) => W().some((r) => { const h = Math.max(14, r.h); return c.size < 0.95 * h && c.b[0] > r.b[0] - 0.6 * h && c.b[2] < r.b[2] + 0.7 * h && gapY(c.b, r.b) < 1.15 * h; });
  for (const c of C) if (!c.k && !c.big && !(c.ring && c.size > 26) && marks(c)) put(c, 'w', true);
  /* ----- one mark by itself ----- */
  const word = () => C.filter((c) => c.k === 'w'); const thing = () => C.filter((c) => c.k !== 'w' && !c.arrow && !c.into && (c.big || c.ring || c.size > 60)); let things = thing(); D = Math.max(D, ...things.map((c) => c.size), 0);
  for (const c of C) if (!c.k && !c.into && !c.big && !c.arrow && !c.line && c.size < 75) {
    const t = things.filter((q) => q !== c); if (!t.length) continue; const d = Math.min(...t.map((q) => Math.max(gapX(c.b, q.b), gapY(c.b, q.b), iwMin(c.m, q.m)))); const simple = c.ring; if (simple || c.size > 0.42 * D) continue; if (d < Math.max(11, Math.min(20, 0.08 * D)) && c.size > 0.13 * D) continue; /* a wheel, a fin, a handle a little apart from the rest */ put(c, 'w', false); }
  for (const c of C) if (!c.k && !c.big && c.size < 26 && !c.into && (marks(c) || (c.size < 9 && word().some((q) => Math.max(gapX(c.b, q.b), gapY(c.b, q.b)) < 24)))) put(c, 'w', true);
  /* ----- arrows, leader lines, underlines, the line of a fraction ----- */
  things = thing(); for (const c of C) {
    if (c.k || c.into) continue; if (c.arrow) { put(c, 'w', c.m.length < 4); continue; } if (c.twin || c.m.length > 1 || (!c.m[0].straight && c.m[0].bow > 0.3) || c.m[0].ring || c.size < 14) continue; const x = c.m[0], E = [x.P[0], x.P[x.P.length - 1]], Ws = W().map((r) => ({ b: r.b, h: r.h, w: r.b[2] - r.b[0] })).concat(word().map((q) => ({ b: q.b, h: Math.min(60, q.h), w: q.w })));
    const at = (e, b) => Math.hypot(Math.max(0, b[0] - e[0], e[0] - b[2]), Math.max(0, b[1] - e[1], e[1] - b[3]));
    if (x.h < 0.22 * x.w && Ws.some((r) => { const o2 = Math.min(r.b[2], x.b[2]) - Math.max(r.b[0], x.b[0]), g = Math.min(Math.abs(x.b[1] - r.b[3]), Math.abs(r.b[1] - x.b[3]), x.b[1] > r.b[1] && x.b[3] < r.b[3] ? 0 : 1e9); return o2 > 0.6 * Math.min(r.w, x.w) && x.w < 1.6 * r.w + 14 && g < Math.max(14, 0.7 * r.h); })) { put(c, 'w', x.w < 1.3 * (D || 1e9)); continue; }
    if (things.length && x.len < 1.3 * D + 60) for (const [a, z] of [[0, 1], [1, 0]]) { const r = Ws.filter((r) => at(E[a], r.b) < Math.max(20, 0.75 * r.h)), hit = things.some((q) => q !== c && iwDist([E[z]], [].concat(...q.m.map((m) => m.P)), 22) <= 22 || (q !== c && !q.line && E[z][0] > q.b[0] && E[z][0] < q.b[2] && E[z][1] > q.b[1] && E[z][1] < q.b[3])); if (r.length && hit && !C.some((q) => q !== c && q.k !== 'w' && iwDist([E[a]], [].concat(...q.m.map((m) => m.P)), 8) <= 8)) { put(c, 'w', false); break; } }
    if (!c.k && c.size < 0.16 * D && c.size < 34 && Math.min(...things.filter((q) => q !== c).map((q) => iwMin(c.m, q.m))) > 11) put(c, 'w', false);
  }
  /* read as text once: good evidence for what is not plainly a shape */
  if (o.read) for (const c of C) if (!c.k && !c.big && !c.ring && !c.line && c.m.every((x) => o.read.has(x.id))) put(c, 'w', true);
  /* nothing left to be the drawing, and only a weak case: it is what was drawn */
  if (!C.some((c) => c.k !== 'w') && !C.some(lined) && !o.read && (C.length < 2 || (C.length === 2 && (C.every((c) => c.ring) || Math.max(...C.map((c) => c.h)) > 62)))) for (const c of C) { c.k = ''; c.guess = true; }
  for (const c of C) if (c.into) { const t = c.into; if (c.k !== 'w') c.k = t.k; }
  const row = new Set(); for (const r of W()) if (r.c.length > 1) for (const c of r.c) if (!c.arrow) row.add(c);
  /* groups: a row with all that belongs to it; each drawing */
  for (const c of C) { for (const x of c.m) { const k = M.get(x.id) || (c.k === 'w' ? 'w' : 'd'); x.k = k; if (k === 'w') words.add(x.id); else if (!M.has(x.id) && (c.big || c.into || c.size >= 60)) plain.add(x.id); if (M.get(x.id) === 'd') plain.add(x.id); } if (c.guess && !c.m.every((x) => M.has(x.id))) res.sure = false; }
  for (const c of C) for (const k of ['w', 'd']) { const ids = c.m.filter((x) => x.k === k).map((x) => x.id); if (!ids.length) continue; const g = Math.max(12, 0.9 * Math.min(60, c.h)); const n = { k, ids, b: c.b.slice(), g, sure: !c.guess, lead: k === 'w' && (c.arrow || c.line) && c.size > 24 && c.m.every((x) => x.k === 'w') && !row.has(c) }; const t = n.lead ? [] : groups.filter((q) => q.k === k && !q.lead && (k === 'w' ? gapX(q.b, c.b) < Math.max(g, q.g) && gapY(q.b, c.b) < 0.6 * Math.max(g, q.g) : gapX(q.b, c.b) < 6 && gapY(q.b, c.b) < 6)); for (const q of t) { n.ids = q.ids.concat(n.ids); n.b = join(n.b, q.b); n.g = Math.max(n.g, q.g); n.sure = n.sure && q.sure; groups.splice(groups.indexOf(q), 1); } groups.push(n); }
  return res;
}
/* one line: its points without the pressure, thinned; box, length, straight, bow (how far from the line of its ends), and ring: a plain closed shape,
   which comes back to its start, goes round once and holds most of its box */
function iwLine(s) {
  const P = []; let len = 0, b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i + 1 < s.p.length; i += 3) { const x = s.p[i] / 10, y = s.p[i + 1] / 10, q = P[P.length - 1]; if (q && Math.hypot(x - q[0], y - q[1]) < 1.6 && i + 3 < s.p.length) continue; if (q) len += Math.hypot(x - q[0], y - q[1]); P.push([x, y]); b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; }
  const a = P[0], z = P[P.length - 1], w = b[2] - b[0], h = b[3] - b[1], size = Math.max(w, h), end = Math.hypot(a[0] - z[0], a[1] - z[1]); let off = 0; for (const q of P) off = Math.max(off, end > 1 ? Math.abs((q[0] - a[0]) * (z[1] - a[1]) - (q[1] - a[1]) * (z[0] - a[0])) / end : Math.hypot(q[0] - a[0], q[1] - a[1]));
  const straight = end > 5 && len < 1.13 * end + 3 && off < 0.09 * end + 1.5; let ring = false;
  if (!straight && size > 9 && end < 0.3 * size + 2 && len > 1.7 * size) { let A = 0, turn = 0, L = null; const Q = iwEven(P, Math.max(2.5, len / 28)); for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; A += p[0] * q[1] - q[0] * p[1]; if (i === Q.length - 1) break; const d = Math.atan2(q[1] - p[1], q[0] - p[0]); if (L != null) { let t = d - L; while (t > Math.PI) t -= 2 * Math.PI; while (t < -Math.PI) t += 2 * Math.PI; turn += t; } L = d; } const T = Math.abs(turn); ring = Math.abs(A) / 2 > 0.3 * w * h && T > 3.7 && T < 8.4; }
  return { id: s.id, P, b, w, h, len, size, straight, bow: off / Math.max(1, end), ring };
}
/* the least distance between the ends of two lines */
const iwEnds = (x, y) => { let d = 1e9; for (const a of [x.P[0], x.P[x.P.length - 1]]) for (const b of [y.P[0], y.P[y.P.length - 1]]) d = Math.min(d, Math.hypot(a[0] - b[0], a[1] - b[1])); return d; };
/* points at even steps */
function iwEven(P, d) { const Q = [P[0]]; let r = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = d - r; while (t <= L) { Q.push([a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L]); t += d; } r = (r + L) % d; } return Q; }
/* the least distance from the points of A to the line B; stops as soon as it is m or less */
function iwDist(A, B, m) {
  let d = 1e9; for (const p of A) for (let i = B.length > 1 ? 1 : 0; i < B.length; i++) { const a = B[Math.max(0, i - 1)], b = B[i], x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))), e = Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); if (e < d) { d = e; if (d <= (m || 0) * 0.5) return d; } } return d;
}
const iwMin = (M, N) => { let d = 1e9; for (const a of M) for (const b of N) d = Math.min(d, iwDist(a.P, b.P, 2), iwDist(b.P, a.P, 2)); return d; };
/* the share of its box that lines put together shut in: painted on a small grid, filled from outside */
function iwSolid(m, b) {
  const n = 26, g = new Uint8Array(n * n), k = (n - 5) / Math.max(1, b[2] - b[0], b[3] - b[1]), put = (x, y) => { const i = Math.round((x - b[0]) * k) + 2, j = Math.round((y - b[1]) * k) + 2; for (const [u, v] of [[0, 0], [1, 0], [0, 1]]) g[(j + v) * n + i + u] = 1; }; for (const x of m) for (const q of iwEven(x.P, 0.6 / k)) put(q[0], q[1]);
  const q = [0]; g[0] = 2; while (q.length) { const o = q.pop(), x = o % n; for (const v of [x ? o - 1 : -1, x < n - 1 ? o + 1 : -1, o - n, o + n]) if (v >= 0 && v < n * n && !g[v]) { g[v] = 2; q.push(v); } } let c = 0; for (const v of g) if (!v) c++; return c / Math.max(1, (b[2] - b[0]) * k * (b[3] - b[1]) * k);
}
/* a line that goes up and down again and again and back a little each time: joined letters */
function iwHand(x) {
  if (x.ring || x.straight || x.w < 1.3 * x.h || x.h > 80 || x.h < 8 || x.len < 2.6 * x.w) return false; const Q = iwEven(x.P, Math.max(1.5, x.h / 9)); let ups = 0, back = 0, dir = 0, y0 = Q[0][1], bx = 0; for (let i = 1; i < Q.length; i++) { const y = Q[i][1]; if (!dir) dir = Math.sign(y - y0); if ((y - y0) * dir > 0) y0 = y; else if (Math.abs(y - y0) > 0.3 * x.h) { ups++; dir = -dir; y0 = y; } const d = Q[i][0] - Q[i - 1][0]; if (d < -0.3) bx -= d; else { if (bx > 0.1 * x.h) back++; bx = 0; } } return ups >= 4 && back >= 2;
}
/* a straight or gently bent line with a small head at one end: drawn in one go or in up to four lines */
function iwArrow(c) {
  if (c.m.length > 4 || c.ring || c.size < 22) return false; const x = c.m.reduce((a, q) => (q.len > a.len ? q : a), c.m[0]);
  if (c.m.length > 1) { const r = c.m.filter((q) => q !== x); if (x.bow > 0.3 || !r.every((q) => q.len < 0.75 * x.len && q.len > 0.08 * x.len)) return false; const E = [x.P[0], x.P[x.P.length - 1]]; for (const [e, o] of [[E[0], E[1]], [E[1], E[0]]]) { const L = Math.hypot(e[0] - o[0], e[1] - o[1]) || 1, u = [(e[0] - o[0]) / L, (e[1] - o[1]) / L]; let l = 0, t = 0; const ok = r.every((q) => { if (iwDist([e], q.P, 0) > 0.12 * x.len + 5) return false; let any = false; for (const p of [q.P[0], q.P[q.P.length - 1]]) { const a = (p[0] - e[0]) * u[0] + (p[1] - e[1]) * u[1], s = (p[0] - e[0]) * -u[1] + (p[1] - e[1]) * u[0]; if (a < -0.05 * L && Math.abs(s) > 0.3 * Math.abs(a)) { any = true; if (s > 0) l++; else t++; } } return any; }); if (ok && l && t) return true; } return false; }
  /* in one go: along, back a little, forward, and to the other side */
  const Q = iwEven(x.P, Math.max(1.5, x.len / 60)), n = Q.length; if (n < 20) return false; let tip = 0, far = 0; for (let i = 0; i < n; i++) { const d = Math.hypot(Q[i][0] - Q[0][0], Q[i][1] - Q[0][1]); if (d > far) { far = d; tip = i; } } const rest = n - 1 - tip; let first = -1; for (let i = 8; i < n; i++) if (Math.hypot(Q[i][0] - Q[0][0], Q[i][1] - Q[0][1]) > 0.94 * far) { first = i; break; } if (first < 0) return false; let L = 0; for (let i = 1; i <= first; i++) L += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); if (L > 1.12 * far || n - first < 0.18 * n || n - first > 0.62 * n) return false;
  const u = [(Q[first][0] - Q[0][0]) / far, (Q[first][1] - Q[0][1]) / far]; let lo = 0, hi = 0, low = 1e9; for (let i = first; i < n; i++) { const a = (Q[i][0] - Q[0][0]) * u[0] + (Q[i][1] - Q[0][1]) * u[1], s = -(Q[i][0] - Q[0][0]) * u[1] + (Q[i][1] - Q[0][1]) * u[0]; lo = Math.min(lo, s); hi = Math.max(hi, s); low = Math.min(low, a); } return rest >= 0 && low > 0.45 * far && lo < -0.05 * far && hi > 0.05 * far;
}
if (typeof module === 'object' && module && module.exports) module.exports = { inkWords };

/* ---------- moving fluids, the computation (task 9.11): time-dependent flow in two dimensions on a grid. flCore() is one
   self-contained function on purpose: fluid.js starts it in a worker of its own (from its text), so the page never waits for it;
   without workers it runs a slice at a time in the page, and tests/t_fluid.js runs it alone, stepping the time itself.

   Method: lattice Boltzmann, D2Q9. Central moments are relaxed (De Rosis 2016): shear moments with the viscosity, all others at
   once to equilibrium, which stays stable at low viscosity; a small eddy viscosity (Smagorinsky, Cs = 0.12) stands for eddies
   smaller than a cell. Curved surfaces: the wall is met where it really is between two nodes (Bouzidi, Firdaouss, Lallemand 2001).
   Forces: momentum exchange at the surface. Why the processor and typed arrays, not WebGL: see the head of fluid.js.

   Grid: nx by ny nodes with one ghost node all round; row 1 is the top. Lattice units: dx = dt = 1, cs2 = 1/3, density about 1 ---------- */
function flCore() {
  'use strict';
  const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1], CY = [0, 0, 1, 0, -1, 1, 1, -1, -1], OP = [0, 3, 4, 1, 2, 7, 8, 5, 6];
  const WT = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
  const SUB = 4, CS2 = 0.12 * 0.12, UMAX = 0.36;
  const feq = (i, r, u, v) => { const cu = 3 * (CX[i] * u + CY[i] * v); return WT[i] * r * (1 + cu + 0.5 * cu * cu - 1.5 * (u * u + v * v)); };

  /* the inner loops as WebAssembly (tools/fluidk.c, written here by tools/fluidk.py); null: the JavaScript ones below run */
  const K_SIMD = 'AGFzbQEAAAABJgNgDH9/f39/f39/f399fQBgC39/f39/f39/f399AGAFf39/f38AAg8BA2VudgZtZW1vcnkCAAEDBAMAAQIEBQFwAQEBBgcBfwFBgCgLBxsDB2NvbGxpZGUAAAVjYXJyeQABBXNoYXJwAAIKrykDwgsDA3sSfxF7AkAgB0EBSA0AIAZBAUgNACAL/RMhDCAK/RMhDSAKjP0TIQ4gACAJQQV0Ig8gCEEDdCIQamohESAJQRhsIhIgCEECdCITaiABakEEaiEIIA8gE2ogAWpBBGohDyAJQRxsIhQgE2ogAWpBBGohFSAJQRRsIhYgE2ogAWpBBGohFyAJQQR0IhggE2ogAWpBBGohGSAJQQxsIBNqIhogAWpBBGohGyAUIBBqIABqQQhqIRQgGCAQaiAAakEEaiEQIBogAGpBCGohGCAFQQRqIRwgACAWaiEFIAlBA3QiHSAAakEEaiEWIAAgE2ohGiABIBNBBGoiHmohHyAEIB5qIQQgAyAeaiEDIAIgHmohHiASIABqQQhqIQIgACAJQQJ0IBNqIiBqIQkgHSATaiABakEEaiESICAgAWpBBGohHUEBISADQEEAIQFBASEAA0AgHyABaiAWIAFq/QAAACIhIBogAWpBBGr9AAAA/eQBIBAgAWr9AAAAIiL95AEgBSABav0AAAAiIyAJIAFq/QAAAP3kASARIAFq/QAAACIk/eQBIiUgAiABav0AAAAiJiAYIAFq/QAAAP3kASAUIAFq/QAAACIn/eQBIij95AEiKf3kAf0MzczMP83MzD/NzMw/zczMP/3qAf0MAAAAPwAAAD8AAAA/AAAAPyIq/esBIisgK/0Mq6qqPquqqj6rqqo+q6qqPv3mASIsICkgK/0MAACAPwAAgD8AAIA/AACAPyItICv95wEiLiAjICH95AEgJv3kASIvICcgIv3kASAk/eQBIjD95QH95gEgDf3qASAO/esBIiEgIf3mASIxIC4gJSAo/eUB/eYBIA396gEgDv3rASIiICL95gEiJf3lAf3mASAvIDD95AH95QH95AEiKCAq/eYBIC39DAAAAEAAAABAAAAAQAAAAEAgLiAM/eYBICggKP3mASAq/eYBICMgJ/3kASAmICT95AEgKyAiICH95gEiJv3mASIo/eQB/eUBIiMgI/3mASIkICT95AH95AH94wH95gEgHCABav0AAAAiJCAk/eYB/eQB/eMBICT95AH95wH95QEiLv3mASIk/eUBIikgMSAr/eYB/eQBIicgJSAr/eYBICz95AEgJP3kASIk/eQB/eUBICb9DAAAgEAAAIBAAACAQAAAgED95gEgLiAj/eYBIib95gEgK/0MOY7jPTmO4z05juM9OY7jPf3mAf3kASApICX95gH95AEgJCAx/eYB/eQBIiP95AH9CwAAIB0gAWogJCAj/eUBICr95gEiMSAiICv95gEgJyAi/eYBICYgJv3kASIlICH95gH95AEiLv3lASAq/eYBIin95AH9CwAAIBsgAWogMSAp/eUB/QsAACASIAFqICcgI/3lASAq/eYBIicgISAr/eYBICQgIf3mASAlICL95gH95AEiJP3lASAq/eYBIir95AH9CwAAIBkgAWogJyAq/eUB/QsAACAXIAFqICMgJiAo/eQBIib95AH9DAAAgD4AAIA+AACAPgAAgD4iKv3mASInIC4gJP3kASAq/eYBIjH95AH9CwAAIBUgAWogJyAx/eUB/QsAACAPIAFqICMgJv3lASAq/eYBIiMgLiAk/eUBICr95gEiKv3kAf0LAAAgHiABaiAr/QsAACADIAFqICL9CwAAIAQgAWogIf0LAAAgCCABaiAjICr95QH9CwAAIAFBEGohASAAQQRqIgAgBkwNAAsgCCATaiEIIA8gE2ohDyAVIBNqIRUgFyATaiEXIBkgE2ohGSASIBNqIRIgGyATaiEbIB0gE2ohHSAfIBNqIR8gBCATaiEEIAMgE2ohAyAeIBNqIR4gESATaiERIBQgE2ohFCACIBNqIQIgBSATaiEFIBAgE2ohECAYIBNqIRggFiATaiEWIAkgE2ohCSAaIBNqIRogICAHRiEBICBBAWohICABRQ0ACwsLsRYLEn8BfQN7AX0BewF9AXsSfwJ9CXsCfQJAIAZBAUgNACAEQQRqIgsgBUECdCIMaiENIAdBBEkgBUH8////A3FFciEOIAlBAnQhDyADQQRqIRAgAkEEaiERIAVB/P///wdxIRIgCEF/aiETIAdB/P///wdxIhRBAXIhFSAEIAxqIhYgB0ECdCIXaiEYIBYgB0EBaiIZQQJ0IhpqIRsgBCAaaiEcIApDAABAP5QiHf0TIR4gCkMAAIA+lCIK/RMhHyAF/REhICAGskOuR4G/kiIh/RMhIiAFskOuR4G/kiIj/RMhJEEAISUgB0EQSSAEIAVBDGwiJmoiJyAHQX9qIihBA3QiKWogJ0kgBCAFQQN0IipqIisgKWogK0kgCyAqaiIaIClqIBpJICdBBGoiLCApaiAsSXIgKEH/////AUtycnJyIBogJyAHQQN0IihqIilJICwgBCAoaiAqaiIoSXEgGiAEIBdqIi1JICggBEtxciAaIC1BBGoiLkkgCyAoSXFyIBogLUEIaiIvSSAEQQhqIjAgKElxciAaIAQgFyAMamoiMUkgFiAoSXFyIBogMUEEaiIySSAWQQRqIjMgKElxciAaIC8gDGoiNEkgFkEIaiI1IChJcXIgGiAoQXxqIhdJICsgKElxciAaIClBfGoiNkkgJyAoSXFyICwgLUkgKSAES3FyICcgLUkiGiALIClJcXIgLCAvSSAwIClJcXIgLCAxSSAWIClJcXIgJyAxSSIoIDMgKUlxciAsIDRJIDUgKUlxciAsIBdJICsgKUlxciAsIDZJICcgKUlxciAXIARLICsgLUlxciA2IARLIBpxciALIBdJICsgLklxciALIDZJICcgLklxciAwIBdJICsgL0lxciAwIDZJICcgL0lxciAWIBdJICsgMUlxciAWIDZJIChxciAzIBdJICsgMklxciAzIDZJICcgMklxciA1IBdJICsgNElxciA1IDZJICcgNElxciArIDZJICcgF0lxcnJBAXEhLgNAICUiMEEBaiElAkAgB0EBSCIzDQAgJUEBdkEBIDAbIhogEyAaIAhIIhobIS9DAACAP0MAAIA+QwAAQD8gMEEBcRtDAAAAACAwG0MAAIA/IBobIjeTIThBASEaAkAgDg0AIBAgDyAvbCIaaiEoIBEgGmohLCARIAkgL0ECdEEEamwiGmohFyAQIBpqITYgN/0TITkgOP0TITpBACEaIBQhKQNAIAsgGmogFyAaav0AAgAgOf3mASAsIBpq/QACACA6/eYB/eQB/QsCACANIBpqIDYgGmr9AAIAIDn95gEgKCAaav0AAgAgOv3mAf3kAf0LAgAgGkEQaiEaIClBfGoiKQ0ACyAVIRogFCAHRg0BCyACIA8gL2wiKSAaQQJ0IjFqIixqISggAyAsaiEsIAIgKSAJIBpqQQJ0aiIpaiEXIAMgKWohNiAZIBprISkgBCAxaiEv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', K_PLAIN = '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';
  let KM = null, kind = 'js';
  if (typeof WebAssembly === 'object' && typeof atob === 'function') for (const [k, b] of [['simd', K_SIMD], ['wasm', K_PLAIN]]) {
    if (KM || !b) continue;
    try { const by = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)); if (WebAssembly.validate(by)) { KM = new WebAssembly.Module(by); kind = k; } } catch (e) { KM = null; }
  }
  const use = (k) => { if (k === 'js') { KM = null; kind = 'js'; } return kind; };

  /* o: nx, ny, wall ('open' above and below, 'ground' a floor, 'pipe' walls on both sides, 'slip' the smooth walls of a wind tunnel), par (the pipe is fed with a developed profile) */
  function make(o) {
    const nx = o.nx, ny = o.ny, S = ((nx + 2 + 3) >> 2) << 2, N = S * (ny + 2);
    /* all arrays in one piece of memory, so the WebAssembly loops see them: 18 of the flow, density and speed, the relaxation time by
       column, and three of dye at twice the grid */
    const dn = nx * ny * 4, bytes = 4 * (N * 21 + S + dn * 3 + nx * 8 + 16) + 8192; let mem = null, ex = null;
    if (KM) try { mem = new WebAssembly.Memory({ initial: Math.ceil(bytes / 65536) }); ex = new WebAssembly.Instance(KM, { env: { memory: mem } }).exports; } catch (e) { mem = ex = null; }
    const buf = mem ? mem.buffer : new ArrayBuffer(bytes); let off = 8192; const arr = (n) => { const a = new Float32Array(buf, off, n); off += n * 4; return a; };
    const f = [], g = []; for (let i = 0; i < 9; i++) f.push(arr(N).fill(WT[i])); for (let i = 0; i < 9; i++) g.push(arr(N).fill(WT[i]));
    const s = { nx, ny, S, N, wall: o.wall || 'open', par: !!o.par, u: o.u || 0.08, nu: o.nu || 0.01, t: 0, ramp: 0, ri: 1, uo: 0,
      F: f, G: g, ex, solid: new Uint8Array(N), rho: arr(N).fill(1), ux: arr(N), uy: arr(N), tau: arr(S), dye: null, dy: [arr(dn), arr(dn), arr(dn)], rows: arr(nx * 8 + 16), dead: new Int32Array(0),
      mask: null, links: null, fx: 0, fy: 0, uin: new Float32Array(ny + 2), hist: [], open: 1, bad: 0, cf: null };
    setMask(s, null); return s;
  }
  /* shapes in units of the box width: { p: [[x, y], ...] } filled, { p, w } a line of that width. Painted at 4 x 4 a cell */
  function paint(nx, ny, shapes) {
    const w = nx * SUB, h = ny * SUB, m = new Uint8Array(w * h), k = w;
    for (const sh of shapes || []) {
      const P = sh.p; if (!P || !P.length) continue;
      if (sh.w == null) {
        let y0 = 1e9, y1 = -1e9; for (const q of P) { y0 = Math.min(y0, q[1] * k); y1 = Math.max(y1, q[1] * k); }
        for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.ceil(y1)); y++) {
          const yc = y + 0.5, X = [];
          for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const ya = P[a][1] * k, yb = P[b][1] * k; if ((ya <= yc) !== (yb <= yc)) X.push([(P[a][0] + (P[b][0] - P[a][0]) * (yc - ya) / (yb - ya)) * k, ya < yb ? 1 : -1]); }
          X.sort((a, b) => a[0] - b[0]); let wn = 0;
          for (let i = 0; i + 1 < X.length; i++) { wn += X[i][1]; if (!wn) continue; const a = Math.max(0, Math.ceil(X[i][0] - 0.5)), b = Math.min(w - 1, Math.ceil(X[i + 1][0] - 0.5) - 1); for (let x = a; x <= b; x++) m[y * w + x] = 1; }
        }
      } else {
        /* at least a cell and a half thick: thinner, and the flow would slip through between two nodes */
        const r = Math.max(sh.w * k / 2, 0.78 * SUB), r2 = r * r;
        for (let i = 0; i < P.length; i++) {
          const a = P[Math.max(0, i - 1)], b = P[i], ax = a[0] * k, ay = a[1] * k, dx = b[0] * k - ax, dy = b[1] * k - ay, L2 = dx * dx + dy * dy;
          const xa = Math.max(0, Math.floor(Math.min(ax, ax + dx) - r)), xb = Math.min(w - 1, Math.ceil(Math.max(ax, ax + dx) + r)), ya = Math.max(0, Math.floor(Math.min(ay, ay + dy) - r)), yb = Math.min(h - 1, Math.ceil(Math.max(ay, ay + dy) + r));
          for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const qx = x + 0.5 - ax, qy = y + 0.5 - ay, t = L2 ? Math.max(0, Math.min(1, (qx * dx + qy * dy) / L2)) : 0, ex = qx - dx * t, ey = qy - dy * t; if (ex * ex + ey * ey <= r2) m[y * w + x] = 1; }
        }
      }
    }
    return m;
  }
  /* a new shape, also while it flows: nodes that come free start with the density round them and the speed of the wall
     (vel: how fast the shape is being dragged, in cells a step) */
  function setMask(s, mask, vel) {
    const { nx, ny, S } = s, w = nx * SUB, was = s.solid, now = new Uint8Array(s.N); s.mask = mask;
    const at = (x, y) => { const X = Math.floor(x * SUB), Y = Math.floor(y * SUB); return X >= 0 && Y >= 0 && X < w && Y < ny * SUB && mask[Y * w + X]; };
    if (mask) for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++) if (at(x - 0.5, y - 0.5)) now[y * S + x] = 1;
    const L = [], Q = [], uw = vel || [0, 0];
    if (mask) for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++) {
      const n = y * S + x; if (now[n]) continue;
      for (let i = 1; i < 9; i++) {
        const sx = x - CX[i], sy = y - CY[i]; if (sx < 1 || sx > nx || sy < 1 || sy > ny || !now[sy * S + sx]) continue;
        let q = 0.5; for (let k = 1; k <= 16; k++) if (at(x - 0.5 - CX[i] * k / 16, y - 0.5 - CY[i] * k / 16)) { q = (k - 0.5) / 16; break; }
        const f = n + CX[i] + CY[i] * S; if (q < 0.5 && (now[f] || x + CX[i] < 1 || x + CX[i] > nx || y + CY[i] < 1 || y + CY[i] > ny)) q = 0.5;
        L.push(n, i); Q.push(q);
      }
    }
    for (let n = 0; n < s.N; n++) if (was[n] && !now[n]) {
      let r = 0, c = 0; for (let i = 1; i < 9; i++) { const m = n + CX[i] + CY[i] * S; if (m >= 0 && m < s.N && !was[m] && s.rho[m] > 0.5) { r += s.rho[m]; c++; } }
      r = c ? r / c : 1; for (let i = 0; i < 9; i++) s.F[i][n] = feq(i, r, uw[0], uw[1]); s.rho[n] = r; s.ux[n] = uw[0]; s.uy[n] = uw[1];
    } else if (now[n]) { if (!was[n]) for (let i = 0; i < 9; i++) s.F[i][n] = s.G[i][n] = WT[i]; s.rho[n] = 1; s.ux[n] = s.uy[n] = 0; }
    const D = []; for (let n = 0; n < s.N; n++) if (now[n]) D.push(n); s.dead = Int32Array.from(D);
    s.solid = now; s.links = Int32Array.from(L); s.q = Float32Array.from(Q); s.uw = uw;
    /* the least open share of the height: how much faster the fluid must go there (keeps the grid speed low enough) */
    let op = 1; if (mask) for (let x = 1; x <= nx; x++) { let c = 0; for (let y = 1; y <= ny; y++) c += now[y * S + x] ? 0 : 1; op = Math.min(op, c / ny); }
    s.open = op; inlet(s); if (s.cf) prof(s);
  }
  /* the inlet: even, or the profile of a developed pipe flow. Where a wall reaches the inlet it lets nothing in */
  function inlet(s) {
    const { ny, S } = s; let sum = 0, a = 0, b = 0;
    for (let y = 1; y <= ny; y++) if (!s.solid[y * S + 1]) { if (!a) a = y; b = y; }
    for (let y = 1; y <= ny; y++) { let v = 0; if (a && !s.solid[y * S + 1]) { const h = b - a + 1, e = (y - a + 0.5) / h; v = s.par ? 6 * e * (1 - e) : 1; } s.uin[y] = v; sum += v; }
    if (s.par && sum > 0) { const k = (b - a + 1) / sum; for (let y = 1; y <= ny; y++) s.uin[y] *= k; }
  }
  /* ---------- sources and outlets put anywhere (switch flowsrc). s.cf null: the ordinary wind from the left, all as in step() below ----------
     cf: { e: [left, right, above, below] winds that come in over a whole edge, s: [[x, y, cos, sin, strength, width], ...] nozzles,
     d: [[x, y, strength, width], ...] outlets }; places in shares of the box width, strengths in shares of the speed s.u.
     A nozzle lets fluid in through its mouth, a strip about two cells thick: each step the mass U w and the momentum U U w, and nothing
     else, so mass is kept to the rounding of the numbers and no wall is needed behind it. An outlet takes the same share out of every
     population in its disc: fluid leaves with the speed it has, nothing is pushed. What is no wall and no wind is open to a still
     surrounding: its pressure, and what it takes to come in from there (Bernoulli) */
  const SIDE = [[1, 0, 1, 5, 8], [-1, 0, 3, 6, 7], [0, 1, 2, 5, 6], [0, -1, 4, 7, 8]];
  /* parts of the picture that hang together, on the fine grid of the shapes: which, and which sides they touch */
  function rooms(m, nx, ny) {
    const w = nx * SUB, h = ny * SUB, L = new Uint8Array(w * h), q = new Int32Array(w * h), T = [0]; let c = 0;
    for (let i = 0; i < m.length; i++) if (!m[i] && !L[i]) {
      if (c > 250) { m[i] = 1; continue; } c++; let a = 0, b = 0, t = 0; L[i] = c; q[b++] = i;
      while (a < b) { const o = q[a++], x = o % w; if (x > 0) { if (!m[o - 1] && !L[o - 1]) { L[o - 1] = c; q[b++] = o - 1; } } else t |= 1; if (x < w - 1) { if (!m[o + 1] && !L[o + 1]) { L[o + 1] = c; q[b++] = o + 1; } } else t |= 2; if (o >= w) { if (!m[o - w] && !L[o - w]) { L[o - w] = c; q[b++] = o - w; } } else t |= 4; if (o < w * (h - 1)) { if (!m[o + w] && !L[o + w]) { L[o + w] = c; q[b++] = o + w; } } else t |= 8; }
      T.push(t);
    }
    return { L, T, w, nx, ny };
  }
  /* what each side is with these sources: 'in' a wind, 'wall', 'slip', 'open'. In a pipe the outlets put in it are the only way out */
  function sides(wall, cf) {
    const p = wall === 'pipe', end = p && cf.d.length ? 'wall' : 'open';
    return [cf.e[0] ? 'in' : end, cf.e[1] ? 'in' : end, p ? 'wall' : wall === 'slip' ? 'slip' : cf.e[2] ? 'in' : 'open', p || wall === 'ground' ? 'wall' : wall === 'slip' ? 'slip' : cf.e[3] ? 'in' : 'open'];
  }
  /* the cells of one nozzle or outlet, each with its share; only those in one room (the one most of it is in) */
  function cells(s, o, R, strip) {
    const { nx, ny, S } = s, x0 = o[0] * nx, y0 = o[1] * nx, n = [], w = [], room = {}; const hw = o[strip ? 5 : 3] * nx / 2, r = hw + 2;
    const at = (x, y) => (R ? R.L[Math.min(ny * SUB - 1, Math.floor((y - 0.5) * SUB)) * R.w + Math.min(nx * SUB - 1, Math.floor((x - 0.5) * SUB))] : 1);
    for (let y = Math.max(1, Math.floor(y0 - r)); y <= Math.min(ny, Math.ceil(y0 + r + 1)); y++) for (let x = Math.max(1, Math.floor(x0 - r)); x <= Math.min(nx, Math.ceil(x0 + r + 1)); x++) {
      const a = x - 0.5 - x0, b = y - 0.5 - y0, g = strip ? Math.max(0, 1 - Math.abs(a * o[2] + b * o[3])) * Math.max(0, Math.min(1, hw + 0.5 - Math.abs(b * o[2] - a * o[3]))) : Math.max(0, Math.min(1, hw + 0.5 - Math.hypot(a, b)));
      if (g < 0.01) continue; const c = at(x, y); if (!c) continue; n.push(y * S + x); w.push(g); room[c] = (room[c] || 0) + g; }
    let c = 0, m = 0; for (const k in room) if (room[k] > m) { m = room[k]; c = +k; } const N = [], G = []; let sum = 0; n.forEach((v, i) => { if (at(v % S, (v / S) | 0) === c) { N.push(v); G.push(w[i]); sum += w[i]; } });
    return { n: Int32Array.from(N), w: Float32Array.from(G), sum, c, a: 0, on: N.length > 0 };
  }
  /* sets them. R: the rooms (null: nothing stands in the stream). What has no way out is shut off and told: cf.no, a bit for each
     nozzle, 16 for a wind. Gives the rooms that stay open */
  function source(s, cf, R) {
    const old = s.cf; if (!cf) { if (old) { s.ramp = old.e[0] ? old.a[0] : 0; s.cf = null; } return null; }
    const { nx, ny, S } = s, K = sides(s.wall, cf), z = [0, 0, 0, 0], T = R ? R.T : [0, 15], live = T.map(() => false), C = { e: cf.e, K, no: 0, a: old ? old.a : [s.ramp || 0, 0, 0, 0], ad: old ? old.ad : [s.ramp || 0, 0, 0, 0], as: old ? old.as : [1, 1, 1, 1], p: z.map(() => null), room: [], fl: 0 };
    C.s = cf.s.map((o, i) => { const q = cells(s, o, R, true); q.o = o; if (old && old.s[i]) q.a = old.s[i].a; return q; }); C.d = cf.d.map((o, i) => { const q = cells(s, o, R, false); q.o = o; if (old && old.d[i]) q.a = old.d[i].a; return q; });
    let ways = 0; K.forEach((k, j) => { if (k === 'open') ways |= 1 << j; });
    for (let c = 1; c < T.length; c++) {
      const S2 = C.s.filter((q) => q.c === c), D2 = C.d.filter((q) => q.c === c), win = [0, 1, 2, 3].filter((j) => K[j] === 'in' && (T[c] & (1 << j)));
      if (T[c] & ways) { live[c] = true; continue; } if (D2.length && (S2.length || win.length)) { live[c] = true; const n = []; for (let y = 1; y <= ny; y += 3) for (let x = 1 + (y % 5); x <= nx; x += 5) if (!R || R.L[((y - 1) * SUB + 2) * R.w + (x - 1) * SUB + 2] === c) n.push(y * S + x); C.room.push({ s: S2, d: D2, win, c, n: Int32Array.from(n), m: 1, N: n.length * 15 }); }
      else { S2.forEach((q) => { q.on = false; C.no |= 1 << C.s.indexOf(q); }); D2.forEach((q) => { q.on = false; }); }
    }
    for (let j = 0; j < 4; j++) if (K[j] === 'in' && !T.some((t, c) => live[c] && (t & (1 << j)))) C.no |= 16;
    s.cf = C; prof(s); return live;
  }
  /* the winds over an edge: even, or as in a long pipe; where a wall reaches the edge nothing comes in */
  function prof(s) {
    const { nx, ny, S, solid } = s, C = s.cf; for (let j = 0; j < 4; j++) { if (C.K[j] !== 'in') { C.p[j] = null; continue; } const n = j < 2 ? ny : nx, P = new Float32Array(n + 2), at = (t) => (j < 2 ? t * S + (j ? nx : 1) : (j === 2 ? S : ny * S) + t); let a = 0, b = 0, sum = 0; for (let t = 1; t <= n; t++) if (!solid[at(t)]) { if (!a) a = t; b = t; }
      for (let t = 1; t <= n; t++) { if (!a || solid[at(t)]) continue; const h = b - a + 1, e = (t - a + 0.5) / h; P[t] = s.par ? 6 * e * (1 - e) : 1; sum += P[t]; } if (s.par && sum > 0) for (let t = 1; t <= n; t++) P[t] *= (b - a + 1) / sum; C.p[j] = P; C.sum = C.sum || []; C.sum[j] = P.reduce((x, y) => x + y, 0); }
  }
  const FE = new Float64Array(9);
  function around(s) {
    const { nx, ny, S, F, solid } = s, R = s.rho, U = s.ux, V = s.uy, C = s.cf, u0 = s.u, g = 1 / (0.4 * nx); s.ramp = 1;
    /* every source speeds up over a moment, also when it is added or its strength changes: no bang of sound */
    for (let j = 0; j < 4; j++) { C.ad[j] += (C.e[j] - C.ad[j]) * g * 2; C.a[j] += (C.ad[j] - C.a[j]) * g * 2; } for (const q of C.s) q.a += (q.o[4] - q.a) * g; for (const q of C.d) q.a += (q.o[2] - q.a) * g;
    const kick = s.wall !== 'pipe' && s.t < 3 * nx ? 0.25 * Math.sin(Math.PI * s.t / (3 * nx)) : 0, bx = (C.a[0] - C.a[1]) * u0, by = (C.a[2] - C.a[3]) * u0;
    for (let j = 0; j < 4; j++) {
      const [ax, ay, i0, i1, i2] = SIDE[j], D = [i0, i1, i2], k = C.K[j], up = j < 2, n = up ? ny : nx, dm = up ? S : 1, m0 = up ? (j ? nx : 1) : (j === 2 ? S : ny * S), go = -(ax + ay * S), t0 = up ? 1 : 0, t1 = up ? ny : nx + 1;
      if (k === 'wall') { for (const i of D) { const f = F[i], o = F[OP[i]], d = CX[i] + CY[i] * S; for (let t = t0; t <= t1; t++) { const x = up ? 1 : t + CX[i]; if (x < 0 || x > nx + 1) continue; const e = m0 + t * dm + go; f[e] = o[e + d]; } } continue; }
      if (k === 'slip') { for (const i of D) { const f = F[i], o = F[[0, 0, 4, 0, 2, 8, 7, 6, 5][i]]; for (let t = t0; t <= t1; t++) f[m0 + t * dm + go] = o[m0 + t * dm]; } continue; }
      if (k === 'in') {
        let r = 0, c = 0; for (let t = 1; t <= n; t++) { const m = m0 + t * dm; if (!solid[m]) { r += R[m]; c++; } } r = c ? r / c : 1; C.as[j] += (r - C.as[j]) / (2 * nx); const v0 = C.a[j] * u0 - 0.577 * (r - C.as[j]);
        for (let t = t0; t <= t1; t++) { const q = Math.min(n, Math.max(1, t)), m = m0 + q * dm, e = m0 + t * dm + go, v = C.p[j][q] * v0 * (1 + kick * (q / n - 0.5)), a = ax * v, b = ay * v; for (const i of D) F[i][e] = feq(i, R[m], a, b); } continue;
      }
      /* open: out, at the pressure outside, the rest carried along; in, from a surrounding that rests or goes with the wind */
      const amb = up ? by : bx;
      for (let t = t0; t <= t1; t++) {
        const q = Math.min(n, Math.max(1, t)), m = m0 + q * dm, e = m0 + t * dm + go; if (solid[m]) continue; const a = U[m], b = V[m]; let vn = a * ax + b * ay, vt = up ? b : a; const h = Math.min(1, Math.max(0, vn * 200)); if (vn > 0.2) vn = 0.2; vt += (amb - vt) * h;
        const r = 1 - 1.5 * vn * vn * h, x = up ? vn * ax : vt, y = up ? vt : vn * ay, z = 0.9 * (1 - h); for (const i of D) F[i][e] = feq(i, r, x, y) + (z ? z * (F[i][m] - feq(i, R[m], a, b)) : 0);
      }
    }
    /* a room without an open side: the outlets take what the sources give, and a little more or less until the mean density is right */
    for (const Q of C.room) {
      if (s.t % 8 === 0) { let r = 0, c = 0; for (const n of Q.n) if (!solid[n]) { r += R[n]; c++; } Q.m = c ? r / c : 1; }
      let inn = 0, out = 0, cap = 0; for (const j of Q.win) inn += C.a[j] * u0 * C.sum[j]; for (const q of Q.s) inn += q.sum * q.a * u0; for (const q of Q.d) { out += q.o[2] * q.o[3]; cap += 0.2 * q.sum; }
      const want = Math.max(0, inn + (Q.m - 1) * Q.N * 0.5 * g); Q.k = want > cap && want > 0 ? cap / want : 1; for (const q of Q.d) q.want = want * Q.k * q.o[2] * q.o[3] / out; for (const q of Q.s) q.k = Q.k;
    }
    for (const q of C.s) { if (!q.on) continue; const v = q.a * u0, w = kick * 0.12, a = v * (q.o[2] - w * q.o[3]), b = v * (q.o[3] + w * q.o[2]), M = v * (q.k == null ? 1 : q.k); if (M < 1e-9) continue; for (let i = 0; i < 9; i++) FE[i] = M * feq(i, 1, a, b); for (let i = 0; i < 9; i++) { const f = F[i], e = FE[i]; for (let k = 0; k < q.n.length; k++) f[q.n[k]] += e * q.w[k]; } }
    for (const q of C.d) { if (!q.on) { q.q = 0; continue; } let r = 0; for (let k = 0; k < q.n.length; k++) r += R[q.n[k]] * q.w[k]; const Q = q.want == null ? 2 * q.a * u0 * q.o[3] * nx : q.want, c = r > 0 ? Math.min(0.25, Q / r) : 0; q.q = c * r; for (let i = 0; i < 9; i++) { const f = F[i]; for (let k = 0; k < q.n.length; k++) f[q.n[k]] *= 1 - c * q.w[k]; }
      /* the whirl over a drain of thin fluid grows without end in two dimensions: the grating holds it back, well above any speed asked for */
      for (const n of q.n) { const a = U[n], b = V[n], v = Math.hypot(a, b); if (v < 0.16) continue; const k = 1 - Math.min(0.5, (v - 0.16) * 3); for (let i = 0; i < 9; i++) F[i][n] += feq(i, R[n], a * k, b * k) - feq(i, R[n], a, b); }
    }
  }
  function collide(s) {
    const { nx, ny, S, F, G, solid } = s, R = s.rho, U = s.ux, V = s.uy, tq = s.tau;
    const f0 = F[0], f1 = F[1], f2 = F[2], f3 = F[3], f4 = F[4], f5 = F[5], f6 = F[6], f7 = F[7], f8 = F[8];
    const g0 = G[0], g1 = G[1], g2 = G[2], g3 = G[3], g4 = G[4], g5 = G[5], g6 = G[6], g7 = G[7], g8 = G[8];
    for (let y = 1; y <= ny; y++) {
      const r0 = y * S;
      for (let x = 1; x <= nx; x++) {
        const n = r0 + x; if (solid[n]) continue;
        const a0 = f0[n], a1 = f1[n - 1], a2 = f2[n - S], a3 = f3[n + 1], a4 = f4[n + S], a5 = f5[n - 1 - S], a6 = f6[n + 1 - S], a7 = f7[n + 1 + S], a8 = f8[n - 1 + S];
        const p = a1 + a5 + a8, m = a3 + a6 + a7, up = a2 + a5 + a6, dn = a4 + a7 + a8;
        let r = a0 + p + m + a2 + a4, u = (p - m) / r, v = (up - dn) / r;
        /* a guard that a flow within its limits never meets */
        if (u > UMAX) u = UMAX; else if (u < -UMAX) u = -UMAX; if (v > UMAX) v = UMAX; else if (v < -UMAX) v = -UMAX; if (r > 1.6) r = 1.6; else if (r < 0.5) r = 0.5;
        R[n] = r; U[n] = u; V[n] = v;
        const uu = u * u, vv = v * v, uv = u * v;
        /* the shear moments of the part out of balance */
        const nn = (p + m) - (up + dn) - r * (uu - vv), kk = (a5 + a7) - (a6 + a8) - r * uv;
        let tau = tq[x]; tau = 0.5 * (tau + Math.sqrt(tau * tau + 25.4558 * CS2 * Math.sqrt(0.5 * nn * nn + 2 * kk * kk) / r));
        const c = 1 - 1 / tau, d = 0.5 * c * nn, k11 = c * kk, r3 = r / 3, k20 = r3 + d, k02 = r3 - d;
        const m20 = k20 + r * uu, m02 = k02 + r * vv, m11 = k11 + r * uv, m21 = 2 * u * k11 + v * k20 + r * uu * v, m12 = 2 * v * k11 + u * k02 + r * u * vv;
        const m22 = r / 9 + uu * k02 + vv * k20 + 4 * uv * k11 + r * uu * vv, ru = r * u, rv = r * v;
        g0[n] = r - m20 - m02 + m22;
        const e1 = 0.5 * (m20 - m22), o1 = 0.5 * (ru - m12), e2 = 0.5 * (m02 - m22), o2 = 0.5 * (rv - m21), h1 = 0.25 * (m22 + m11), h2 = 0.25 * (m22 - m11), j1 = 0.25 * (m12 + m21), j2 = 0.25 * (m12 - m21);
        g1[n] = e1 + o1; g3[n] = e1 - o1; g2[n] = e2 + o2; g4[n] = e2 - o2; g5[n] = h1 + j1; g7[n] = h1 - j1; g8[n] = h2 + j2; g6[n] = h2 - j2;
      }
    }
  }
  function step(s) {
    const { nx, ny, S, F, G, solid, links, q, uw, uin } = s;
    const f0 = F[0], f1 = F[1], f2 = F[2], f3 = F[3], f4 = F[4], f5 = F[5], f6 = F[6], f7 = F[7], f8 = F[8];
    const g0 = G[0], R = s.rho, U = s.ux, V = s.uy;
    if (s.cf) around(s); else {
    /* from rest: the inlet speeds up over the first moments, without a bang of sound */
    if (s.ramp < 1) s.ramp = Math.min(1, s.ramp + 1 / (1.2 * nx)); const rp = s.ramp * s.ramp * (3 - 2 * s.ramp) * s.u;
    /* left: the wanted speed, the density from inside. right: the pressure let go to the outside, the rest carried out */
    /* sound must leave by both ends, or the box rings like an organ pipe: a plane wave that comes to an end is let through (its
       speed and density go together, du = -+ cs d rho), only the slow mean is held to what was asked */
    let ri = 0, ci = 0, uo = 0, co = 0; for (let y = 1; y <= ny; y++) { const a = y * S + 1, b = y * S + nx; if (!solid[a]) { ri += R[a]; ci++; } if (!solid[b]) { uo += U[b]; co++; } }
    ri = ci ? ri / ci : 1; uo = co ? uo / co : 0; const lp = 1 / (2 * nx); s.ri += (ri - s.ri) * lp; s.uo += (uo - s.uo) * lp;
    const du = -0.577 * (ri - s.ri), ro1 = s.wall === 'pipe' || s.wall === 'slip' ? 1 + (uo - s.uo) / 0.577 : 1;
    /* at the start the stream is a little uneven, as in life: a perfectly even one would take minutes to begin to swing */
    const kick = s.wall !== 'pipe' && s.t < 3 * nx ? 0.25 * Math.sin(Math.PI * s.t / (3 * nx)) : 0;
    for (let y = 1; y <= ny; y++) {
      const a = y * S, n = a + 1, r = R[n], u = uin[y] * (rp + du) * (1 + kick * (y / ny - 0.5)), u2 = 1 - 1.5 * u * u, e = a + nx + 1, m = a + nx;
      f1[a] = r / 9 * (u2 + 3 * u + 4.5 * u * u); f5[a] = f8[a] = r / 36 * (u2 + 3 * u + 4.5 * u * u);
      if (solid[m]) continue;
      let ue = U[m], ve = V[m]; const ro = R[m]; if (ue < 0) { ue = 0; ve *= 0.5; }
      f3[e] = feq(3, ro1, ue, ve) + 0.9 * (f3[m] - feq(3, ro, U[m], V[m])); f6[e] = feq(6, ro1, ue, ve) + 0.9 * (f6[m] - feq(6, ro, U[m], V[m])); f7[e] = feq(7, ro1, ue, ve) + 0.9 * (f7[m] - feq(7, ro, U[m], V[m]));
    }
    /* above and below: a wall the fluid sticks to, one it slides along, or an open side: the pressure of the outside, so the
       stream can give way and a shape does not feel the box round it */
    const T = S, B = ny * S, T0 = 0, B0 = (ny + 1) * S;
    if (s.wall === 'pipe') for (let x = 0; x <= nx + 1; x++) { f2[T0 + x] = f4[T + x]; if (x <= nx) f5[T0 + x] = f7[T + x + 1]; if (x) f6[T0 + x] = f8[T + x - 1]; }
    else if (s.wall === 'slip') for (let x = 0; x <= nx + 1; x++) { f2[T0 + x] = f4[T + x]; f5[T0 + x] = f8[T + x]; f6[T0 + x] = f7[T + x]; }
    else for (let x = 0; x <= nx + 1; x++) { const n = T + Math.min(nx, Math.max(1, x)), v = V[n], m = Math.min(1, Math.max(0, v * 200)), u = U[n] + (rp - U[n]) * m, r = 1 - 1.5 * v * v * m; f2[T0 + x] = feq(2, r, u, v); f5[T0 + x] = feq(5, r, u, v); f6[T0 + x] = feq(6, r, u, v); }
    if (s.wall === 'pipe' || s.wall === 'ground') for (let x = 0; x <= nx + 1; x++) { f4[B0 + x] = f2[B + x]; if (x <= nx) f8[B0 + x] = f6[B + x + 1]; if (x) f7[B0 + x] = f5[B + x - 1]; }
    else if (s.wall === 'slip') for (let x = 0; x <= nx + 1; x++) { f4[B0 + x] = f2[B + x]; f8[B0 + x] = f5[B + x]; f7[B0 + x] = f6[B + x]; }
    else for (let x = 0; x <= nx + 1; x++) { const n = B + Math.min(nx, Math.max(1, x)), v = V[n], m = Math.min(1, Math.max(0, -v * 200)), u = U[n] + (rp - U[n]) * m, r = 1 - 1.5 * v * v * m; f4[B0 + x] = feq(4, r, u, v); f8[B0 + x] = feq(8, r, u, v); f7[B0 + x] = feq(7, r, u, v); }
    }
    /* the surface of the shape: what hits it comes back, from where the surface is; the push on it is added up */
    let fx = 0, fy = 0;
    for (let k = 0, j = 0; k < links.length; k += 2, j++) {
      const n = links[k], i = links[k + 1], o = OP[i], d = CX[i] + CY[i] * S, qq = q[j], out = F[o][n]; let v = 6 * WT[i] * R[n] * (CX[i] * uw[0] + CY[i] * uw[1]);
      if (qq < 0.5) v += 2 * qq * out + (1 - 2 * qq) * F[o][n + d]; else v = (out + (2 * qq - 1) * F[i][n] + v) / (2 * qq);
      F[i][n - d] = v; const m = out + v - 2 * WT[i]; fx -= CX[i] * m; fy -= CY[i] * m;
    }
    s.fx = fx; s.fy = fy;
    const tau0 = 3 * s.nu + 0.5, sponge = Math.floor(nx * 0.92), tq = s.tau, wR = !s.cf || s.cf.K[1] === 'open', wL = s.cf && s.cf.K[0] === 'open'; for (let x = 0; x < S; x++) { const y = wR && x > sponge ? x : wL && nx + 1 - x > sponge ? Math.min(nx, nx + 1 - x) : 0; tq[x] = tau0 + (y ? 0.25 * (y - sponge) / (nx - sponge) : 0); }
    if (s.ex) { s.ex.collide(f0.byteOffset, g0.byteOffset, R.byteOffset, U.byteOffset, V.byteOffset, tq.byteOffset, nx, ny, S, s.N, UMAX, 25.4558 * CS2); for (const n of s.dead) { R[n] = 1; U[n] = V[n] = 0; } }
    else collide(s);
    s.F = G; s.G = F; s.t++;
  }
  /* a checked run: a flow that broke anyway starts again thicker, never a picture of nonsense */
  function run(s, n, every) {
    for (let i = 0; i < n; i++) { step(s); if (!every || s.t % every === 0) { s.hist.push([s.t, s.fx, s.fy]); if (s.hist.length > 900) s.hist.splice(0, 300); } }
    let q = 0; for (let k = s.S + 1; k < s.N; k += 97) q += s.ux[k] + s.rho[k];
    if (!isFinite(q)) { s.bad++; s.nu *= 2; rest(s); }
  }
  function rest(s) { for (let i = 0; i < 9; i++) { s.F[i].fill(WT[i]); s.G[i].fill(WT[i]); } s.rho.fill(1); s.ux.fill(0); s.uy.fill(0); s.ramp = 0; if (s.cf) { s.cf.a = [0, 0, 0, 0]; s.cf.ad = [0, 0, 0, 0]; s.cf.as = [1, 1, 1, 1]; for (const q of s.cf.s.concat(s.cf.d)) q.a = 0; } s.t = 0; s.ri = 1; s.uo = 0; s.hist = []; }
  /* the speed or the thickness changed. Within the grid's limits the flow simply meets a new inlet; past them the step of time
     changes instead, and the flow now in the box is carried over in the new units (k: old speed in new units) */
  function speed(s, u, nu, k) {
    s.u = u; s.nu = nu; if (!k || Math.abs(k - 1) < 1e-6) return;
    for (let n = 0; n < s.N; n++) if (!s.solid[n]) { const r = 1 + Math.max(-0.3, Math.min(0.3, (s.rho[n] - 1) * k * k)), a = s.ux[n] * k, b = s.uy[n] * k; s.rho[n] = r; s.ux[n] = a; s.uy[n] = b; for (let i = 0; i < 9; i++) s.F[i][n] = feq(i, r, a, b); }
    s.ri = 1 + (s.ri - 1) * k * k; s.uo *= k; s.hist = [];
  }
  /* the same flow on a finer or coarser grid */
  function regrid(s, nx, ny, mask, nu) {
    const o = make({ nx, ny, wall: s.wall, par: s.par, u: s.u, nu }); setMask(o, mask); const kx = s.nx / nx, ky = s.ny / ny;
    for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++) { const n = y * o.S + x; if (o.solid[n]) continue; const X = Math.max(1, Math.min(s.nx, Math.round((x - 0.5) * kx + 0.5))), Y = Math.max(1, Math.min(s.ny, Math.round((y - 0.5) * ky + 0.5))), m = Y * s.S + X, r = s.rho[m], a = sample(s.ux, s, (x - 0.5) * kx, (y - 0.5) * ky), b = sample(s.uy, s, (x - 0.5) * kx, (y - 0.5) * ky); o.rho[n] = r; o.ux[n] = a; o.uy[n] = b; for (let i = 0; i < 9; i++) o.F[i][n] = feq(i, r, a, b); }
    o.ramp = s.ramp; o.t = s.t; o.ri = s.ri; o.uo = s.uo; o.cf = s.cf; return o;
  }
  function sample(A, s, x, y) { const fx = Math.max(1, Math.min(s.nx - 0.001, x + 0.5)), fy = Math.max(1, Math.min(s.ny - 0.001, y + 0.5)), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, n = j * s.S + i; return (A[n] * (1 - a) + A[n + 1] * a) * (1 - b) + (A[n + s.S] * (1 - a) + A[n + s.S + 1] * a) * b; }

  /* dye let in at the inlet in bands, carried on a grid twice as fine, forward and back again (MacCormack), so its edges stay sharp */
  function dyeMake(s) { const w = s.nx * 2, h = s.ny * 2; for (const a of s.dy) a.fill(0); return { w, h, a: s.dy[0], b: s.dy[1], c: s.dy[2] }; }
  function dyeStep(s, D, n, bands) {
    const { w, h } = D, { S, ux, uy } = s, k = 2 * n;
    const { a, b, c } = D, rows = s.rows, nx = s.nx, ny = s.ny, cl = (v, m) => (v < 0 ? 0 : v > m ? m : v);
    const pass = (src, dst, q) => {
      if (s.ex) { s.ex.carry(src.byteOffset, dst.byteOffset, ux.byteOffset, uy.byteOffset, rows.byteOffset, w, h, nx, ny, S, q); return; }
      const ub = rows, vb = rows.subarray(nx + 2), xm = w - 1.01, ym = h - 1.01;
      for (let y = 0; y < h; y++) {
        let j = (y + 1) >> 1, f = y & 1 ? 0.25 : 0.75; if (j < 1) { j = 1; f = 0; } if (j >= ny) { j = ny - 1; f = 1; } const m = j * S;
        for (let i = 1; i <= nx; i++) { ub[i] = ux[m + i] * (1 - f) + ux[m + i + S] * f; vb[i] = uy[m + i] * (1 - f) + uy[m + i + S] * f; }
        ub[0] = ub[1]; vb[0] = vb[1]; ub[nx + 1] = ub[nx]; vb[nx + 1] = vb[nx];
        for (let x = 0; x < w; x++) {
          const i = (x + 1) >> 1, e = x & 1 ? 0.25 : 0.75, X = cl(x - q * (ub[i] * (1 - e) + ub[i + 1] * e), xm), Y = cl(y - q * (vb[i] * (1 - e) + vb[i + 1] * e), ym);
          const C = X | 0, d = Y | 0, o = d * w + C, g = X - C, t = src[o] + (src[o + 1] - src[o]) * g, z = src[o + w] + (src[o + w + 1] - src[o + w]) * g; dst[y * w + x] = t + (z - t) * (Y - d);
        }
      }
    };
    pass(a, b, k); pass(b, c, -k);
    /* there and back again, and half of what was lost on the way added; kept between what is round it, so nothing darker than the dye appears */
    if (s.ex) s.ex.sharp(a.byteOffset, b.byteOffset, c.byteOffset, w, h);
    else for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = y * w + x, m = b[o]; if (!x || !y || x === w - 1 || y === h - 1) { c[o] = m; continue; }
      const v = m + 0.5 * (a[o] - c[o]), l = b[o - 1], r = b[o + 1], t = b[o - w], d = b[o + w]; let lo = l < r ? l : r, hi = l < r ? r : l; if (t < lo) lo = t; if (t > hi) hi = t; if (d < lo) lo = d; if (d > hi) hi = d; if (m < lo) lo = m; if (m > hi) hi = m;
      c[o] = v < lo ? lo : v > hi ? hi : v;
    }
    if (s.cf) smoke(s, c, w, h, bands); else for (let y = 0; y < h; y++) { const z = ((y + 0.5) / h * bands) % 1, on = Math.max(0, Math.min(1, (0.25 - Math.abs(z - 0.5)) * h / bands + 0.5)); for (let x = 0; x < 3; x++) c[y * w + x] = on; }
    for (const n of s.dead) { const o = (((n / S) | 0) - 1) * 2 * w + (n % S - 1) * 2; c[o] = c[o + 1] = c[o + w] = c[o + w + 1] = 0; }
    D.a = c; D.c = a;
  }

  /* dye with sources put anywhere: in bands with a wind, the whole mouth of a nozzle; what comes in from outside is clean, what is in an outlet is gone */
  function smoke(s, c, w, h, bands) {
    const C = s.cf, { nx, ny, S, ux, uy } = s, on = (t, n, b) => { const z = ((t + 0.5) / n * b) % 1; return Math.max(0, Math.min(1, (0.25 - Math.abs(z - 0.5)) * n / b + 0.5)); };
    for (let j = 0; j < 4; j++) { const up = j < 2, n = up ? h : w, k = C.K[j]; if (k !== 'in' && k !== 'open') continue; for (let t = 0; t < n; t++) { const e = Math.min(up ? ny : nx, (t >> 1) + 1), m = up ? e * S + (j ? nx : 1) : (j === 2 ? S : ny * S) + e; let v; if (k === 'in') v = C.e[j] && !(C.no & 16) ? on(t, n, up ? bands : bands * 2) : 0; else { if (ux[m] * SIDE[j][0] + uy[m] * SIDE[j][1] <= 0) continue; v = 0; } for (let d = 0; d < 3; d++) c[up ? t * w + (j ? w - 1 - d : d) : (j === 2 ? d : h - 1 - d) * w + t] = v; } }
    const put = (q, v) => { for (let k = 0; k < q.n.length; k++) { const m = q.n[k], o = (((m / S) | 0) - 1) * 2 * w + (m % S - 1) * 2, g = Math.min(1, q.w[k] * 1.5); for (const i of [o, o + 1, o + w, o + w + 1]) c[i] = v ? Math.max(c[i], g) : c[i] * (1 - g); } }; for (const q of C.s) if (q.on) put(q, 1); for (const q of C.d) put(q, 0);
  }

  /* ---------- numbers ---------- */
  const flux = (s, x) => { let q = 0; for (let y = 1; y <= s.ny; y++) { const n = y * s.S + x; if (!s.solid[n]) q += s.ux[n] * s.rho[n]; } return q; };
  function press(s, x) { let p = 0, c = 0; for (let y = 1; y <= s.ny; y++) { const n = y * s.S + x; if (!s.solid[n]) { p += (s.rho[n] - 1) / 3; c++; } } return c ? p / c : 0; }
  /* the beat of the side force: times between its crossings of the middle, upward; 0 until it beats evenly */
  function beat(s) {
    const H = s.hist; if (H.length < 60) return { f: 0, amp: 0 };
    const A = H.slice(Math.floor(H.length * 0.35)); let m = 0, d = 0; for (const r of A) { m += r[2]; d += r[1]; } m /= A.length; d = Math.abs(d / A.length) || 1e-9;
    let am = 0; for (const r of A) am = Math.max(am, Math.abs(r[2] - m)); if (am < 0.02 * d) return { f: 0, amp: am };
    const T = []; let low = false; for (let i = 1; i < A.length; i++) { const a = A[i - 1][2] - m, b = A[i][2] - m; if (b < -0.2 * am) low = true; if (low && a < 0 && b >= 0) { T.push(A[i - 1][0] + (A[i][0] - A[i - 1][0]) * (-a) / (b - a)); low = false; } }
    if (T.length < 3) return { f: 0, amp: am }; const per = (T[T.length - 1] - T[0]) / (T.length - 1); let e = 0; for (let i = 1; i < T.length; i++) e = Math.max(e, Math.abs(T[i] - T[i - 1] - per) / per);
    return { f: e < 0.35 ? 1 / per : 0, amp: am, n: T.length };
  }

  /* what is closed all round (a ring drawn by hand) holds still fluid: filled. Tells whether anything can get through at all */
  function fill(m, nx, ny) {
    const w = nx * SUB, h = ny * SUB, q = new Int32Array(w * h); let a = 0, b = 0, through = false; const put = (o) => { if (!m[o]) { m[o] = 2; q[b++] = o; } };
    for (let y = 0; y < h; y++) put(y * w);
    while (a < b) { const o = q[a++], x = o % w; if (x === w - 1) through = true; if (x > 0) put(o - 1); if (x < w - 1) put(o + 1); if (o >= w) put(o - w); if (o < w * (h - 1)) put(o + w); }
    for (let y = 0; y < h; y++) put(y * w + w - 1);
    while (a < b) { const o = q[a++], x = o % w; if (x > 0) put(o - 1); if (x < w - 1) put(o + 1); if (o >= w) put(o - w); if (o < w * (h - 1)) put(o + w); }
    for (let i = 0; i < m.length; i++) m[i] = m[i] === 2 ? 0 : 1; return through;
  }

  /* ---------- the same answers in a worker or in the page: one message in, one out ---------- */
  const ALL = new Map();
  /* sources and outlets put anywhere: the shapes painted when they change, the rooms found once for them; rooms that nothing can leave are filled */
  function place(r, s, m, fresh) {
    if (fresh || !r.cf) { r.k = paint(m.nx, m.ny, r.sh); r.R = r.k.indexOf(1) < 0 ? null : rooms(r.k, m.nx, m.ny); r.lv = ''; }
    const live = source(s, m.cf, r.R), v = live.join(), R = r.R; if (r.lv !== v) { r.lv = v; const k = r.k.slice(); if (R) { for (let i = 0; i < k.length; i++) if (!live[R.L[i]]) k[i] = 1; } setMask(s, k, m.vel); r.sent = false; } r.cf = 1; r.through = true;
  }
  function serve(m) {
    let r = ALL.get(m.id);
    if (m.op === 'free') { ALL.delete(m.id); return null; }
    if (m.op === 'set') {
      const old = r && r.s; let s = old;
      if (!old || m.fresh || old.wall !== m.wall || old.par !== !!m.par) s = null; else if (old.nx !== m.nx) s = regrid(old, m.nx, m.ny, null, m.nu);
      const made = !s; if (!s) s = make({ nx: m.nx, ny: m.ny, wall: m.wall, par: m.par, u: m.u, nu: m.nu });
      if (!r) ALL.set(m.id, r = {}); if (s !== old) { r.dye = null; r.sent = false; } r.s = s;
      if (m.sh) { r.sh = m.sh; }
      if (m.cf) place(r, s, m, m.sh || s !== old); else { if (m.sh || s !== old || r.cf) { const k = paint(m.nx, m.ny, r.sh); r.through = fill(k, m.nx, m.ny); if (r.cf) source(s, null); setMask(s, k, m.vel); r.sent = false; } r.cf = 0; }
      if (m.vel) s.uw = m.vel;
      speed(s, r.through ? m.u : 0, m.nu, made ? 1 : m.k); s.L = m.L || 12; r.ev = Math.max(1, Math.round(s.L / (24 * Math.max(m.u, 0.005)))); r.bands = m.bands || 7; return null;
    }
    if (!r) return { id: m.id, lost: 1 };
    const s = r.s, t0 = performance.now(); let ax = 0, ay = 0, c = 0;
    const T = m.ms ? t0 + m.ms : 0; let n = 0; while (n < m.n) { const k = Math.min(4, m.n - n); run(s, k, r.ev); n += k; ax += s.fx; ay += s.fy; c++; if (T && performance.now() > T) break; }
    const { nx, ny, S } = s, N = nx * ny; let D = null;
    if (m.dye) { if (!r.dye) r.dye = dyeMake(s); dyeStep(s, r.dye, n, r.bands); const a = r.dye.a; D = m.b2 && m.b2.byteLength === a.length ? new Uint8Array(m.b2) : new Uint8Array(a.length); for (let i = 0; i < a.length; i++) D[i] = a[i] * 255; }
    const f = m.b1 && m.b1.byteLength === N * 12 ? new Float32Array(m.b1) : new Float32Array(N * 3);
    for (let y = 0; y < ny; y++) { const a = (y + 1) * S + 1; f.set(s.ux.subarray(a, a + nx), y * nx); f.set(s.uy.subarray(a, a + nx), N + y * nx); f.set(s.rho.subarray(a, a + nx), 2 * N + y * nx); }
    const x1 = Math.round(nx * 0.08), x2 = Math.round(nx * 0.88), out = { id: m.id, nx, ny, n, t: s.t, u: s.u, nu: s.nu, f: f.buffer, d: D && D.buffer, fx: ax / c, fy: ay / c, beat: beat(s), q: flux(s, Math.round(nx * 0.5)), p1: press(s, x1), p2: press(s, x2), pm: press(s, Math.round(nx * 0.5)), px: (x2 - x1) / nx, open: s.open, through: r.through, bad: s.bad, kind, no: s.cf ? s.cf.no : 0, inn: s.cf ? s.cf.s.reduce((a, q) => a + (q.on ? q.sum * q.a * s.u * (q.k == null ? 1 : q.k) : 0), 0) : 0, out: s.cf ? s.cf.d.reduce((a, q) => a + (q.q || 0), 0) : 0 };
    if (!r.sent) { r.sent = true; out.mask = s.mask ? s.mask.slice().buffer : null; out.hasMask = 1; }
    out.ms = performance.now() - t0; return out;
  }
  return { SUB, serve, fill, use, kind: () => kind, make, paint, setMask, rooms, source, step, run, rest, speed, regrid, dyeMake, dyeStep, flux, press, beat, sample };
}
if (typeof module === 'object' && module && module.exports) module.exports = { flCore };

/* ---------- moving fluids in a box on the page (task 9.11, session 1: two dimensions). Part "fluid", switch "fluid".
   A box is ordinary data: { type: 'svg', svg: a still picture, fluid: { k, o, fl, U, w, ... } }, so a version of the app without this
   part, a thumbnail, an exported file and history show the still. What is written with the pen in the box (lines that keep the id of the
   box, s.on, switch boxink) stands in the stream.

   Where it is computed. The grid (fluidcore.js) runs in a worker of its own, in typed arrays and WebAssembly (SIMD where the
   browser has it), and the page only paints the last answer with the plain 2D canvas. WebGL was weighed and left out: on the owner's
   iPad Air 3 (A12) a heavy pass stopped the app for seconds and the clock says nothing about work the chip has not done yet; the
   particles, forces and graphs need the numbers back on the processor each frame, which is a wait for the chip every frame; and the
   worker already gives more nodes a second than the picture needs (measured: see flLog and tests/t_fluid.js). One message is under
   way at a time; nothing is asked for while the box is out of sight, stopped, or the page is being moved ---------- */
const FL_FL = { water: ['น้ำ', 998, 1.004e-6], sea: ['น้ำทะเล', 1025, 1.05e-6], air: ['อากาศ', 1.204, 1.51e-5], oil: ['น้ำมันพืช', 920, 6.5e-5], glyc: ['กลีเซอรีน', 1261, 1.12e-3], honey: ['น้ำผึ้ง', 1420, 7e-3], own: ['กำหนดเอง', 1000, 1e-6] };
const FL_G = 9.8, FL_LV = [128, 160, 200, 256, 320], FL_NB = '\u00a0';
const FLR = new Map();
const FLS = { w: null, dead: false, raf: 0, last: '', core: null, sync: false, log: [], late: 0 };
const flNum = (v, d, a, b) => { v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };

/* ---------- the data of a box, made safe (it may come from another device) ---------- */
function flClean(f) {
  f = f && typeof f === 'object' ? f : {}; const k = ['flow', 'depth', 'buoy', 'bern', 'jets'].includes(f.k) ? f.k : 'flow', o = { v: 1, k };
  o.fl = FL_FL[f.fl] ? f.fl : 'water'; if (o.fl === 'own') { o.rho = flNum(f.rho, 1000, 0.05, 2e4); o.nu = flNum(f.nu, 1e-6, 1e-8, 1); }
  if (k === 'flow') {
    o.sc = ['ven', 'step', 'pipe'].includes(f.sc) ? f.sc : ''; o.wall = o.sc ? 'pipe' : ['ground', 'pipe'].includes(f.wall) ? f.wall : 'open';
    o.o = (Array.isArray(f.o) ? f.o : []).slice(0, 5).filter((q) => Array.isArray(q) && ['cyl', 'sq', 'wing', 'bld', 'car'].includes(q[0])).map((q) => [q[0], flNum(q[1], 0.3, 0, 1), flNum(q[2], 0.25, 0, 0.5), flNum(q[3], 0.08, 0.02, 0.5), flNum(q[4], 0, -180, 180)]);
    o.U = flNum(f.U, 0.01, 1e-6, 300); o.Um = flNum(f.Um, o.U, 1e-5, 100); o.w = flNum(f.w, 0.4, 1e-3, 1e4);
    o.c = ['v', 'p', 'w'].includes(f.c) ? f.c : ''; o.par = f.par ? 1 : 0; o.str = f.str ? 1 : 0; o.dye = f.dye ? 1 : 0; o.mesh = f.mesh ? 1 : 0; if (f.hd) o.hd = 1; /* arrowheads on what runs (owner, 26 Dec 2026) */ if (f.nl) o.nl = 1; /* a side view of a whole aircraft and the like: its lift is not in this section, so no arrow of it is shown */ if (f.un) o.un = 1; /* a speed is written by the drawing and nobody has read it: none is shown (task 9.20) */
    o.g = ['lift', 'drag', 'dp'].includes(f.g) ? f.g : ''; o.cut = f.cut == null ? null : flNum(f.cut, 0.5, 0.05, 0.9); fsClean(f, o); fiClean(f, o); /* flowsrc.js */
  } else if (k === 'depth') { o.h = flNum(f.h, 1.2, 0, 10); o.air = f.air ? 1 : 0; }
  else if (k === 'buoy') { o.rb = flNum(f.rb, 700, 1, 2e4); o.s = flNum(f.s, 0.3, 0.05, 0.4); }
  else if (k === 'bern') { o.v = flNum(f.v, 1, 0.05, 6); o.r = flNum(f.r, 0.5, 0.35, 1); }
  else { o.H = flNum(f.H, 1, 0.2, 5); o.keep = f.keep === 0 ? 0 : 1; }
  if (Array.isArray(f.rf) && k === 'flow' && f.rf.length >= 2 && isFinite(f.rf[0]) && isFinite(f.rf[1])) o.rf = [f.rf[0] | 0, +f.rf[1], f.rf[2] ? 1 : 0];
  return o;
}
const flRho = (f) => (f.fl === 'own' ? f.rho : FL_FL[f.fl][1]), flNu = (f) => (f.fl === 'own' ? f.nu : FL_FL[f.fl][2]);
/* a number with its unit: three digits, the unit with it on the line */
function flU(v, u, d) {
  if (!isFinite(v)) return '-'; const a = Math.abs(v); if (a < 1e-12) return '0' + FL_NB + u;
  let p = '', k = 1; if (u && !d) { for (const [q, m] of [['M', 1e6], ['k', 1e3], ['', 1], ['m', 1e-3], ['μ', 1e-6], ['n', 1e-9]]) if (a >= m * 0.9995) { p = q; k = m; break; } if (a < 1e-9) { p = 'n'; k = 1e-9; } }
  const x = v / k, b = Math.abs(x), t = b >= 1000 ? Math.round(+x.toPrecision(3)).toLocaleString('en-US') : String(+x.toPrecision(3)); return t + (u ? FL_NB + p + u : '');
}
const flSpeed = (v) => (v >= 1 ? flU(v, 'm/s', 1) : v >= 0.01 ? flU(v * 100, 'cm/s', 1) : flU(v * 1000, 'mm/s', 1));
const flLen = (v) => (v >= 1 ? flU(v, 'm', 1) : v >= 0.01 ? flU(v * 100, 'cm', 1) : flU(v * 1000, 'mm', 1));

/* ---------- shapes, in shares of the width of the box, y down ---------- */
function flPoly(o) {
  const [k, x, y, s, a] = o, P = [];
  if (k === 'cyl') { for (let i = 0; i < 72; i++) P.push([x + s / 2 * Math.cos(i * Math.PI / 36), y + s / 2 * Math.sin(i * Math.PI / 36)]); return P; }
  if (k === 'wing') { const up = [], dn = []; for (let i = 0; i <= 36; i++) { const u = (1 - Math.cos(i * Math.PI / 36)) / 2, t = 0.6 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1036 * u * u * u * u); up.push([u, -t]); dn.unshift([u, t]); } for (const q of up.concat(dn)) P.push([(q[0] - 0.4) * s, q[1] * s]); }
  else if (k === 'sq') P.push([-s / 2, -s / 2], [s / 2, -s / 2], [s / 2, s / 2], [-s / 2, s / 2]);
  else if (k === 'bld') P.push([-s * 0.22, -s], [s * 0.22, -s], [s * 0.22, 0.02], [-s * 0.22, 0.02]);
  else for (const q of [[-0.5, -0.06], [-0.495, -0.14], [-0.44, -0.175], [-0.26, -0.2], [-0.13, -0.305], [-0.06, -0.325], [0.12, -0.325], [0.22, -0.3], [0.34, -0.21], [0.47, -0.19], [0.5, -0.15], [0.5, -0.06], [0.39, -0.045], [0.36, 0.01], [0.24, 0.01], [0.21, -0.045], [-0.2, -0.045], [-0.23, 0.01], [-0.35, 0.01], [-0.38, -0.045]]) P.push([q[0] * s, q[1] * s]);
  const c = Math.cos(a * Math.PI / 180), n = Math.sin(a * Math.PI / 180); return P.map(([u, v]) => [x + u * c - v * n, y + u * n + v * c]);
}
const FL_THR = 0.5; /* the throat of the Venturi pipe, a share of the wide part */
function flWalls(sc) {
  const R = [];
  if (sc === 'pipe') return [[[-0.01, -0.01], [1.01, -0.01], [1.01, 0.12], [-0.01, 0.12]], [[-0.01, 0.38], [1.01, 0.38], [1.01, 0.51], [-0.01, 0.51]]];
  if (sc === 'step') return [[[-0.01, 0.25], [0.24, 0.25], [0.24, 0.51], [-0.01, 0.51]]];
  if (sc === 'ven') { const h = (x) => { const t = Math.max(0, Math.min(1, x < 0.5 ? (x - 0.22) / 0.2 : (0.86 - x) / 0.28)); return 0.17 * FL_THR * (3 * t * t - 2 * t * t * t); }; const a = [[-0.01, -0.01]], b = [[-0.01, 0.51]]; for (let i = 0; i <= 60; i++) { const x = -0.01 + 1.02 * i / 60, d = 0.08 + h(x); a.push([x, d]); b.push([x, 0.5 - d]); } a.push([1.01, -0.01]); b.push([1.01, 0.51]); R.push(a, b); }
  return R;
}
/* the lines written in the box (never the highlighter), in shares of its width: [{ p, w }], a line that comes back to its start is filled */
function flInk(it, r) {
  const g = flBox(it, r), out = []; if (!g) return out; const no = fiOut(it); /* writing: flowink.js */
  for (const q of allStrokes()) {
    const s = q.s; if (s.on !== it.id || s.k === 'h' || !s.p || s.p.length < 6 || (no && no.has(s.id))) continue; const P = [], n = s.p.length; let L = 0;
    for (let i = 0; i < n; i += 3) { const a = [(s.p[i] / 10 - g.x) / g.w, (s.p[i + 1] / 10 - g.y) / g.w], b = P[P.length - 1]; if (b) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 0.0025) continue; L += d; } P.push(a); }
    if (P.length < 2) continue; const gap = Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]);
    if (P.length > 4 && L > 0.06 && gap < Math.max(0.03, L * 0.12)) out.push({ p: P }); out.push({ p: P, w: Math.min(0.03, (s.w || 3) / g.w) });
  }
  return out;
}
/* where the picture is on the page */
function flBox(it, r) { const cv = r.cv, d = r.el; if (!cv || !d || !d.isConnected || !cv.clientWidth) return r.gb || null; return (r.gb = { x: (it.x || 0) + d.clientLeft + cv.offsetLeft, y: (it.y || 0) + d.clientTop + cv.offsetTop, w: cv.clientWidth }); }

/* ---------- the worker, or the page itself where there is none ---------- */
function flAsk(m, tr) {
  if (!FLS.sync && !FLS.dead) {
    if (!FLS.w) try {
      const u = URL.createObjectURL(new Blob(['const C = (' + flCore.toString() + ')(); onmessage = (e) => { const r = C.serve(e.data); if (r) { const t = [r.f, r.d, r.mask].filter(Boolean); postMessage(r, t); } };'], { type: 'text/javascript' }));
      FLS.w = new Worker(u); FLS.w.onmessage = (e) => flGot(e.data); FLS.w.onerror = () => flLost(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    } catch (e) { FLS.w = null; FLS.dead = true; }
    if (FLS.w) { try { FLS.w.postMessage(m, tr || []); return; } catch (e) { FLS.dead = true; } }
  }
  if (!FLS.core) FLS.core = flCore(); const r = FLS.core.serve(m); if (r) flGot(r);
}
/* a browser that does not start the worker: everything again in the page, coarser, a few milliseconds a frame */
function flLost() { if (FLS.dead) return; FLS.dead = true; try { FLS.w.terminate(); } catch (e) { /* never ran */ } FLS.w = null; for (const r of FLR.values()) { r.busy = false; r.key = ''; r.lv = 0; r.nx = 0; } flKick(); }

/* ---------- one box ---------- */
function flRt(it) {
  let r = FLR.get(it.id);
  if (!r) { r = { id: it.id, f: flClean(it.fluid), lv: 2, key: '', nx: 0, playing: animOn() && !matchMedia('(prefers-reduced-motion: reduce)').matches, seen: 0, P: null, hist: [], bufs: [], ms: 0, cnt: 0, acc: 0, st: null, t: 0 }; if (FLS.dead) r.lv = 0; FLR.set(it.id, r); }
  return r;
}
/* tells the computation what stands in the stream and how fast it is; only what changed. All lengths in cells here */
function flSend(it, r) {
  const f = r.f, nx = FL_LV[r.lv], ny = nx / 2, ink = flInk(it, r), drag = r.dragV; r.inkN = ink.length;
  const cf = fsCf(f), ck = cf ? JSON.stringify(cf) : '', pk = fsPeak(f), sh = flWalls(f.sc).map((p) => ({ p })).concat(f.o.map((o) => ({ p: flPoly(o) })), ink), key = JSON.stringify([f.wall, f.sc, nx, f.o]) + ink.map((s) => s.p.length + ':' + s.p[0].map((v) => v.toFixed(4)) + s.p[s.p.length - 1].map((v) => v.toFixed(4)) + (s.w || 0)).join();
  /* the height of what stands in the stream, for the Reynolds number, the coefficients and the beat */
  if (key !== r.key || !r.L || ck !== r.ck) {
    let y0 = 9, y1 = -9, open = 1; const B = new Uint8Array(200 * 100);
    for (const s of f.o.map(flPoly).concat(ink.map((q) => q.p))) for (const q of s) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    r.Lp = f.sc === 'pipe' ? 0.26 : f.sc === 'ven' ? 0.34 : f.sc === 'step' ? 0.25 : y1 > y0 ? Math.min(0.5, Math.max(0.01, y1 - Math.max(0, y0))) : 0; r.has = f.o.length + ink.length;
    r.L = f.o.length === 1 && !ink.length && f.o[0][0] === 'wing' ? f.o[0][3] : r.Lp || 0.1; r.lab = f.sc ? 'ความสูงของท่อ' : f.o.length === 1 && !ink.length && f.o[0][0] === 'wing' ? 'ความยาวปีก' : r.has ? 'ความสูงของสิ่งกีดขวาง' : 'หนึ่งในสิบของกล่อง'; if (cf && !r.has && !f.sc && cf.s.length && !cf.e.some((v) => v)) r.L = cf.s[0][5];
    open = f.sc === 'ven' ? 0.5 : f.sc === 'pipe' ? 1 : f.sc === 'step' ? 1 : Math.max(0.3, 1 - 2 * r.Lp); r.u0 = Math.min(0.085, Math.max(0.03, 0.1 * open)) / pk; void B;
  }
  /* a wing alone is seen as in a wind tunnel with smooth walls: with open sides the stream bends away from it and half the lift is gone */
  const wall = f.wall === 'open' && f.o.length && !ink.length && f.o.every((o) => o[0] === 'wing') && fsPlain(f) ? 'slip' : f.wall, dx = f.w / nx, nu = flNu(f), fresh = !r.nx || r.wallK !== wall + f.sc; let u = r.u || r.u0, k = 1;
  if (fresh) u = r.u0; else if ((r.pk || 1) !== pk) { k = r.u0 / u; u = r.u0; if (r.Uw) k *= r.Uw / f.U; } else if (r.Uw && r.Uw !== f.U) { const want = u * f.U / r.Uw; u = Math.min(1.35 * r.u0, Math.max(0.4 * r.u0, want)); k = u / want; } else if (u > 1.35 * r.u0) { k = 1.35 * r.u0 / u; u = 1.35 * r.u0; }
  const cap = 0.6 * f.U * dx / nu; if (u > cap) { const v = Math.max(0.0015, cap); k *= v / u; u = v; }
  const nl = Math.min(0.9, nu * u / (f.U * dx)), S = [key, u.toFixed(6), nl.toExponential(4), drag ? 1 : 0, ck].join('|');
  if (S === r.sentK && !drag && !fresh) return;
  r.sentK = S; r.dt = dx * u / f.U; r.dx = dx; r.u = u; r.Uw = f.U; r.wallK = wall + f.sc; r.ck = ck; r.pk = pk;
  flAsk({ op: 'set', id: r.id, nx, ny, wall, par: f.sc === 'pipe' || f.sc === 'ven', u, nu: nl, k, L: r.L * nx, fresh, bands: f.sc ? 9 : 7, vel: drag ? drag.map((v) => Math.max(-0.045, Math.min(0.045, v * nx)) /* faster than this and the wall sends out sound */) : r.hadV ? [0, 0] : null, sh: key !== r.key ? sh : null, cf });
  r.hadV = !!drag; if (fresh) { r.P = null; r.hist = []; r.avg = null; r.t = 0; r.live = null;} r.key = key; r.nx = nx;
}
const flOne = () => { let a = null; for (const r of FLR.values()) if (r.el && r.el.isConnected && r.playing && (!a || r.touch > a.touch)) a = r; return a; };
const flFree = (id) => { flAsk({ op: 'free', id }); FLR.delete(id); };

/* every frame: the box last touched runs at the full rate, the others at a sixth; while a pen writes elsewhere the picture
   changes a quarter as often, and while the page moves not at all */
function flKick() { if (!FLS.raf && !FLS.sync) FLS.raf = requestAnimationFrame(flTick); }
function flTick(ts) {
  FLS.raf = 0; if (FLS.sync) return; let any = false; const top = flOne(), pen = S.penDown > 0 || (P.size > 0 && !FLS.drag), gap = Math.min(0.05, (ts - (FLS.ts || ts)) / 1000); FLS.ts = ts; FLS.fr = (FLS.fr || 0) + 1;
  for (const [id, r] of FLR) {
    const it = findItem(id); if (!it || !it.fluid || !r.el || !r.el.isConnected) { r.gone = (r.gone || 0) + 1; if (r.gone > 600) flFree(id); else any = true; continue; } r.gone = 0;
    if (!r.playing && !r.once) continue; if (r.lost > 6) continue; any = true;
    if (FLS.fr % 8 === 0) r.off = offView(r.cv); if (r.off || (!FLS.drag && flowMoving() && !pen) || (pen && FLS.fr % 4)) continue;
    if (r !== top && !r.once && FLS.fr % 6) continue;
    if (r.f.k !== 'flow') { flStat(it, r, gap); flPaint(it, r); continue; }
    if (r.new && !r.rush) { r.new = false; flPaint(it, r); }
    if (!r.busy) flGo(it, r);
  }
  if (any) FLS.raf = requestAnimationFrame(flTick);
}
/* the next slice. A crossing of the box takes about three seconds at the usual speed, on any grid */
function flGo(it, r, n) {
  if (FLS.fr % 8 === 0 || !r.nx || r.dirty || r.dragV || r.hadV) { flSend(it, r); r.dirty = false; }
  r.busy = true; r.askT = performance.now(); if (!n) n = Math.min(26, Math.max(2, Math.round(r.nx / (r.u0 * 185) * (r.u0 < 0.05 ? 0.7 : 1)))); if (r.rush) { n = 60; }
  const b = r.bufs.pop() || {}; flAsk({ op: 'step', id: r.id, n, dye: r.f.dye, b1: b.f, b2: b.d, ms: FLS.w || FLS.sync ? 0 : 4 }, [b.f, b.d].filter(Boolean));
}
function flGot(m) {
  const r = FLR.get(m.id); if (!r) return; r.busy = false; if (m.lost) { r.key = ''; r.nx = 0; r.sentK = ''; r.lost = (r.lost || 0) + 1; return; } r.lost = 0;
  if (r.live && r.live.f && r.live.f.byteLength) r.bufs.push({ f: r.live.f, d: r.live.d }); if (r.bufs.length > 2) r.bufs.shift();
  if (m.hasMask) { r.mask = m.mask ? new Uint8Array(m.mask) : null; r.maskN = [m.nx, m.ny]; r.maskNew = true; } m.F = new Float32Array(m.f); r.live = m; r.new = true; r.bad = m.bad; r.no = m.no; r.nsum = (r.nsum || 0) + m.n; r.tot = (r.tot || 0) + m.n;
  const dt = r.dt; r.t += m.n * dt; flMeasure(r, m);
  /* the grid follows what this device can do: the time of a slice, over half a second */
  r.ms += m.ms; r.cnt++; if (r.cnt >= 30) { const a = r.ms / r.cnt; r.msA = a; r.ms = r.cnt = 0; const top = FLS.dead ? 1 : 4, hi = FLS.dead ? 5 : 12, lo = FLS.dead ? 1.2 : 4.5; if (!FLS.sync && !r.rush) { if (a > hi && r.lv > 0) { r.lv--; r.up = 9; r.dirty = true; } else if (a < lo && r.lv < top && !(r.up > 0 && r.up--)) { r.lv++; r.up = 2; r.dirty = true; } } }
  if (r.once) { r.once -= m.n; if (r.once <= 0) { r.once = 0; r.rush = false; const it = findItem(r.id); if (it) flPaint(it, r); } }
}
/* the numbers of the box in units, smoothed over a few passes of the stream */
/* Which numbers may be shown. The app never shows a number that can be wrong by a factor, so units and coefficients appear only
   where the computation has been held against known answers (tests/t_fluidphys.js):
   'lab'   one circle or square in the middle of an open stream, laminar, Re 10 to 190: drag, C_D, swing of the lift, St. The box is small
           and the inlet near, which makes the drag 12% too high all over this range; divided out (FL_BOX), it agrees with published
           values to about 10%
   'pipe'  the straight pipe while it is laminar: the exact law of Poiseuille
   'ven'   the narrowing pipe from Re 2000: pressure lost at the throat, within a fifth of Bernoulli
   'free'  nothing in the way
   ''      all the rest (cars, buildings, wings, what is drawn, high Re). A turbulent wake is three-dimensional and finer than this grid, and
           the drag of a building came out twice too high even in a box three times as high: only how many times more than before */
const FL_BOX = 1.12;
function flSure(r) {
  if (fsOwn(r.f)) return ''; /* sources moved: no published values to hold it against */
  const f = r.f, n = f.o.length, Re = f.U * r.L * f.w / flNu(f); if (r.inkN) return ''; if (f.sc) return n ? '' : f.sc === 'pipe' && Re <= 1400 ? 'pipe' : f.sc === 'ven' && Re >= 2000 ? 'ven' : ''; if (!n) return f.wall === 'open' ? 'free' : '';
  const [k, x, y, s, a] = f.o[0]; return n === 1 && f.wall === 'open' && (k === 'cyl' || (k === 'sq' && !a)) && s >= 0.045 && s <= 0.105 && x >= 0.235 && x <= 0.365 && y >= 0.2 && y <= 0.3 && Re >= 10 && Re <= 190 ? 'lab' : '';
}
/* The drag of all else is only compared, by the law that holds for a turbulent wake: it goes with density, size and the square of the speed. The
   computed drag of a building follows that to a few parts in a hundred, but its value is twice too high, the wake of a drawn plate
   changes between two states, and from one angle to another a wing stalls too late: no such numbers are shown. The law asks for a
   coefficient that stays the same: Re from 1000, and for what is round or drawn below 2 x 10^5, where it drops; not for a wing, nor from one shape or
   place to another (that starts a new comparison). Compared with the state the box was placed in, or one the person has chosen; it goes
   into the data of the box with the first change, the same after opening again and on other screens */
function flRange(r) { const f = r.f, Re = f.U * r.L * f.w / flNu(f), round = r.inkN || f.o.some((q) => q[0] === 'cyl'); return r.has && !fsOwn(f) && !f.sc && !f.o.some((q) => q[0] === 'wing') && Re >= 1000 && !(round && Re > 2e5); }
const flRefKey = (r) => { let h = 7; const t = [r.f.wall].join() + JSON.stringify(r.f.o) + (r.inkN ? String(r.key).split(']]').pop() : ''); for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; };
const flPush = (f) => flRho(f) * f.U * f.U * f.w;
function flCompare(r) {
  if (r.dragV) return; const k = flRefKey(r), R = r.f.rf, B = r.refs || (r.refs = {}); r.refK = k; if (R && R[0] === k && r.refS !== R.join()) { r.refS = R.join(); B[k] = { q: R[1], own: !!R[2] }; }
  if (!B[k] && flRange(r)) B[k] = { q: flPush(r.f) }; r.ref = B[k] || null;
}
const flTimes = (r) => (r.ref && r.ref.q > 0 && flRange(r) ? flPush(r.f) / r.ref.q : null);
/* the lift of a wing alone: the law of a thin wing, C_L = 2 pi sin(angle), while a real one follows it (to about a sixth): no more than
   8 degrees, Re from 50 000, well below the speed of sound */
function flThin(r) { const f = r.f, o = f.o[0]; return f.o.length === 1 && o[0] === 'wing' && !fsOwn(f) && !r.inkN && !f.sc && Math.abs(o[4]) <= 8 && f.U <= 100 && f.U * o[3] * f.w / flNu(f) >= 5e4 ? 0.5 * flRho(f) * f.U * f.U * o[3] * f.w * 2 * Math.PI * Math.sin(o[4] * Math.PI / 180) : null; }
const flX = (v) => { const a = Math.abs(v); return String(+v.toPrecision(a >= 0.095 ? 2 : 1)) + FL_NB + 'เท่า'; };
function flMeasure(r, m) {
  const f = r.f, ro = flRho(f), dx = r.dx, dt = r.dt, kF = ro * dx * dx * dx / (dt * dt), kP = ro * dx * dx / (dt * dt), D = r.L, q = 0.5 * ro * f.U * f.U * D * f.w || 1;
  const [ex, ey] = fsDir(f), v = { fx: m.fx * kF, fy: m.fy * kF, drag: (m.fx * ex + m.fy * ey) * kF, lift: (m.fx * ey - m.fy * ex) * kF, dp: (m.p1 - (f.sc === 'ven' ? m.pm : m.p2)) * kP, Q: m.q * dx * dx / dt }, a = r.avg || (r.avg = Object.assign({}, v)), c = Math.min(1, m.n * m.u / (3 * D * r.nx + 1)); for (const k in v) a[k] += (v[k] - a[k]) * c;
  r.num = { Re: f.U * D * f.w / flNu(f), Cd: a.drag / q, Cl: a.lift / q, f: m.beat.f / dt, amp: m.beat.f ? m.beat.amp * kF / FL_BOX : 0, kP }; r.sure = flSure(r); flCompare(r);
  if (r.dragV || performance.now() - (r.dragT || -1e9) < 700) return; /* pushed by hand: that is not the stream */
  if (!r.hl || r.t < r.hl || r.t - r.hl > D * f.w / f.U / 16) { r.hl = r.t; r.hist.push([r.t, v.drag, v.lift, v.dp]); if (r.hist.length > 420) r.hist.shift(); }
}

/* ---------- painting ---------- */
const flLut = (st) => { const L = new Uint32Array(256); for (let i = 0; i < 256; i++) { const x = i / 255 * (st.length - 1), j = Math.min(st.length - 2, x | 0), t = x - j, c = [0, 1, 2].map((k) => Math.round(st[j][k] + (st[j + 1][k] - st[j][k]) * t)); L[i] = (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]; } return L; };
const FL_LUT = { v: flLut([[250, 250, 240], [214, 238, 214], [142, 211, 201], [78, 172, 201], [42, 118, 186], [35, 72, 148]]), p: flLut([[33, 82, 164], [96, 156, 214], [190, 219, 240], [250, 250, 248], [248, 205, 180], [224, 122, 92], [176, 42, 48]]), w: flLut([[104, 58, 160], [172, 140, 210], [226, 216, 240], [251, 251, 249], [250, 222, 178], [234, 160, 72], [190, 100, 20]]) };
const flCanvas = (r, k, w, h) => { let c = r['c' + k]; if (!c || c.width !== w || c.height !== h) { c = r['c' + k] = document.createElement('canvas'); c.width = w; c.height = h; r['i' + k] = c.getContext('2d').createImageData(w, h); r['u' + k] = new Uint32Array(r['i' + k].data.buffer); } return c; };
const FL_IN = '#14213D', FL_SO = '#5B6675', FL_W = '#C2571A', FL_B = '#2F4BB8';
/* a vector's name: the letter in italics with the half-headed arrow over it, as written by hand, and what goes under it */
function flVecName(c, t, sub, x, y, col, z) {
  z = z || 18; c.save(); c.font = 'italic bold ' + z + 'px "Times New Roman", serif'; c.textAlign = 'left'; const w = c.measureText(t).width; c.font = 'bold ' + Math.round(z * 0.62) + 'px "Times New Roman", serif'; const ws = sub ? c.measureText(sub).width : 0;
  for (const p of [1, 0]) { c.lineWidth = p ? 4 : 1.7; c.strokeStyle = p ? 'rgba(255,255,255,0.92)' : col; c.fillStyle = col; c.lineJoin = c.lineCap = 'round'; c.font = 'italic bold ' + z + 'px "Times New Roman", serif'; p ? c.strokeText(t, x, y) : c.fillText(t, x, y); if (sub) { c.font = 'bold ' + Math.round(z * 0.62) + 'px "Times New Roman", serif'; p ? c.strokeText(sub, x + w + 1, y + z * 0.22) : c.fillText(sub, x + w + 1, y + z * 0.22); } const a = y - z * 0.86, b = x + w + 3; c.beginPath(); c.moveTo(x - 1, a); c.lineTo(b, a); c.lineTo(b - 6, a - 4.5); c.stroke(); }
  c.restore(); return w + ws;
}
function flArrow(c, x1, y1, x2, y2, col, w) { const L = Math.hypot(x2 - x1, y2 - y1); if (L < 3) return; const u = (x2 - x1) / L, v = (y2 - y1) / L, h = Math.min(13, L * 0.55); c.lineCap = 'round'; c.lineJoin = 'round'; for (const p of [1, 0]) { c.strokeStyle = p ? 'rgba(255,255,255,0.85)' : col; c.fillStyle = col; c.lineWidth = (w || 3.5) + (p ? 3 : 0); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - u * h * 0.8, y2 - v * h * 0.8); c.stroke(); } c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - u * h - v * h * 0.48, y2 - v * h + u * h * 0.48); c.lineTo(x2 - u * h + v * h * 0.48, y2 - v * h - u * h * 0.48); c.closePath(); c.fill(); }
function flText(c, t, x, y, o) { o = o || {}; c.font = (o.b ? '600 ' : '') + (o.z || 14) + 'px Sarabun, "Noto Sans Thai", sans-serif'; c.textAlign = o.a || 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.strokeText(t, x, y); c.fillStyle = o.c || FL_IN; c.fillText(t, x, y); c.textAlign = 'left'; }
/* the size of the canvas: sharp when the page is enlarged, at most a million points (it is painted sixty times a second) */
function flFit(r) {
  const cv = r.cv, w = cv.clientWidth || 600, h = cv.clientHeight || 300, k = Math.min((window.devicePixelRatio || 1) * Math.max(1, (S.base || 1) * (S.zoom || 1)), Math.sqrt(1.0e6 / (w * h)));
  const a = Math.round(w * k), b = Math.round(h * k); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } const c = cv.getContext('2d'); c.setTransform(a / w, 0, 0, a / w, 0, 0); return [c, w, h];
}
const flAt = (F, nx, ny, x, y, o) => { x = Math.max(0, Math.min(nx - 1.001, x * nx - 0.5)); y = Math.max(0, Math.min(ny - 1.001, y * nx - 0.5)); const i = x | 0, j = y | 0, a = x - i, b = y - j, n = o + j * nx + i; return (F[n] * (1 - a) + F[n + 1] * a) * (1 - b) + (F[n + nx] * (1 - a) + F[n + nx + 1] * a) * b; };
const flSolid = (r, x, y) => { if (!r.mask) return 0; const w = r.maskN[0] * 4, i = Math.floor(x * w), j = Math.floor(y * w); return i >= 0 && j >= 0 && i < w && j < r.maskN[1] * 4 ? r.mask[j * w + i] : 0; };

function flPaint(it, r) {
  if (!r.cv || !r.cv.isConnected) return; const t0 = performance.now(), [c, w, H] = flFit(r), f = r.f; c.clearRect(0, 0, w, H); r.paper = it.fr === 0; if (!r.paper) { c.fillStyle = '#FDFDFB'; c.fillRect(0, 0, w, H); }
  if (f.k !== 'flow') { flStatDraw(c, w, H, it, r); flRead(r); return; }
  const h = w / 2; if (r.live) flFlow(c, w, h, r); else flStand(c, w, h, r);
  if (r.paper) { flFade(c, w, h, f.sc || f.wall === 'pipe', f.wall === 'ground'); if (r.on && f.c && r.live) flKey(c, w, h, r); } fsDraw(c, w, h, r); fiDraw(c, w, r); if (f.g) flGraph(c, w, h, H - h, r); flRead(r); r.draw = (r.draw || 0) * 0.9 + (performance.now() - t0) * 0.1;
}
/* on the paper itself (no frame, it.fr 0): the picture runs out into the page on its sides; a wall or a ground keeps its edge */
function flFade(c, w, h, wall, ground) {
  const side = (x0, y0, x1, y1, a, b, d, e) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.35, 'rgba(0,0,0,0.72)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(a, b, d, e); }, m = w * 0.13, n = h * 0.24;
  c.save(); c.globalCompositeOperation = 'destination-out'; side(0, 0, m, 0, 0, 0, m, h); side(w, 0, w - m, 0, w - m, 0, m, h); if (!wall) { side(0, 0, 0, n, 0, 0, w, n); if (!ground) side(0, h, 0, h - n, 0, h - n, w, n); } c.restore();
}
/* the scale of the colours: near the largest value there is, changing slowly so the picture does not flicker */
function flScale(r, m, kind) {
  const F = m.F, N = m.nx * m.ny, nx = m.nx, A = []; for (let n = nx + 3; n < N - nx; n += 23) { const x = n % nx; if (x < 2 || x > nx * 0.9) continue; A.push(kind === 'v' ? Math.hypot(F[n], F[N + n]) : kind === 'p' ? Math.abs(F[2 * N + n] - 1 - r.pm) : Math.abs(F[N + n + 1] - F[N + n - 1] - F[n + nx] + F[n - nx])); }
  A.sort((a, b) => a - b); const v = Math.max(1e-7, A[Math.floor(A.length * (kind === 'w' ? 0.94 : 0.985))] || 0), o = r.sk === kind && r.sv ? r.sv : v; r.sk = kind; return (r.sv = o + (v - o) * 0.15);
}
function flFlow(c, w, h, r) {
  const f = r.f, m = r.live, { nx, ny, F } = m, N = nx * ny, k = f.c;
  if (k) {
    if (k === 'p') { let a = 0, b = 0; for (let y = 0; y < ny; y += 3) { a += F[2 * N + y * nx + Math.round(nx * 0.88)]; b++; } r.pm = f.sc || fsOwn(f) ? 0 : a / b - 1; }
    if (!(r.sn = (r.sn || 0) + 1) || r.sn % 6 === 1 || r.sk !== k) flScale(r, m, k); const L = FL_LUT[k], cc = flCanvas(r, 'C', nx, ny), u = r.uC, z = r.sv;
    if (k === 'v') { const q = 255 / z; for (let n = 0; n < N; n++) { const v = Math.sqrt(F[n] * F[n] + F[N + n] * F[N + n]) * q; u[n] = L[v > 255 ? 255 : v | 0]; } }
    else if (k === 'p') { const q = 127 / z, p0 = 1 + r.pm; for (let n = 0; n < N; n++) { const v = 128 + (F[2 * N + n] - p0) * q; u[n] = L[v > 255 ? 255 : v < 0 ? 0 : v | 0]; } }
    else { const q = 127 / z; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const n = y * nx + x, v = x && y && x < nx - 1 && y < ny - 1 ? 128 + (F[N + n + 1] - F[N + n - 1] - F[n + nx] + F[n - nx]) * q : 128; u[n] = L[v > 255 ? 255 : v < 0 ? 0 : v | 0]; } }
    if (r.paper) { /* colour only where the stream differs from the one far away, so the page shows through the rest */
      const full = f.sc || f.wall === 'pipe', far = fsOwn(f) ? fsFar(f) : 1, q1 = m.u || r.u || r.u0 || 0.08, q0 = far ? q1 * far : q1 * 1.8, off = far ? q0 : 0, z1 = 127 / z; for (let n = 0; n < N; n++) { let a = 0.6; if (!full) { a = k === 'v' ? Math.abs(Math.sqrt(F[n] * F[n] + F[N + n] * F[N + n]) - off) / q0 * 2.2 : k === 'p' ? Math.abs(F[2 * N + n] - 1 - r.pm) * z1 / 60 : Math.abs((n % nx) && (n % nx) < nx - 1 && n >= nx && n < N - nx ? F[N + n + 1] - F[N + n - 1] - F[n + nx] + F[n - nx] : 0) * z1 / 60; a = a > 1 ? 0.6 : a * a * (3 - 2 * a) * 0.6; /* the lines of the paper are seen through it */ } u[n] = (u[n] & 0xFFFFFF) | ((a * 255) << 24); }
    }
    cc.getContext('2d').putImageData(r.iC, 0, 0); c.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in c) c.imageSmoothingQuality = 'medium'; c.drawImage(cc, 0, 0, w, h);
  }
  if (f.dye && m.d) { const D = new Uint8Array(m.d), cc = flCanvas(r, 'D', nx * 2, ny * 2), u = r.uD, col = f.fl === 'air' ? 0x5A4636 : 0xB0481E; for (let n = 0; n < D.length; n++) u[n] = ((D[n] * (k ? 0.55 : 0.86)) << 24) | col; cc.getContext('2d').putImageData(r.iD, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(cc, 0, 0, w, h); }
  if (f.mesh) { c.strokeStyle = 'rgba(20,33,61,0.16)'; c.lineWidth = 0.5; c.beginPath(); const s = nx > 200 ? 2 : 1; for (let x = 0; x <= nx; x += s) { c.moveTo(x / nx * w, 0); c.lineTo(x / nx * w, h); } for (let y = 0; y <= ny; y += s) { c.moveTo(0, y / nx * w); c.lineTo(w, y / nx * w); } c.stroke(); }
  if (f.str) flLines(c, w, r, m);
  if (f.par) flDots(c, w, r, m);
  flStand(c, w, h, r);
  if (f.cut != null) flCut(c, w, h, r, m);
  if (r.has && !f.sc) flForces(c, w, h, r);
  if (k && !r.paper) flKey(c, w, h, r);
  if (!m.through) flText(c, 'ทางไหลถูกปิดหมด เว้นช่องให้ของไหลผ่าน', w / 2, h / 2, { a: 'center', z: 17, b: 1, c: FL_W });
}
/* lines along the flow of this moment, from the inlet and from behind the shape */
function flLines(c, w, r, m) {
  const { nx, ny, F } = m, N = nx * ny, hh = ny / nx, own = fsOwn(r.f) ? fsStarts(r.f) : null; c.strokeStyle = r.f.c ? 'rgba(20,33,61,0.55)' : 'rgba(47,107,184,0.85)'; c.lineWidth = 1.4; c.lineJoin = 'round'; c.beginPath();
  for (let i = 0; i < (own ? own.length : 21); i++) { let x = own ? own[i][0] : 0.004, y = own ? own[i][1] : (i + 0.5) / 21 * hh, st = 0; const T = []; const g = own ? 0.006 * own[i][2] : 0.006; c.moveTo(x * w, y * w); while (x < 1 && x >= 0 && y > 0 && y < hh && st++ < 260) { const a = flAt(F, nx, ny, x, y, 0), b = flAt(F, nx, ny, x, y, N), s = Math.hypot(a, b); if (s < (own ? 0.004 * (r.u || r.u0 || 0.08) : 1e-5) || flSolid(r, x, y) || (own && g > 0 && fsGone(r.f, x, y))) break; const d = g / s, u = flAt(F, nx, ny, x + a * d / 2, y + b * d / 2, 0), v = flAt(F, nx, ny, x + a * d / 2, y + b * d / 2, N), z = Math.hypot(u, v) || 1; x += u / z * g; y += v / z * g; c.lineTo(x * w, y * w); if (r.f.hd && st % 34 === 17) T.push([x * w, y * w, u, v]); } for (const q of T) flTip(c, q[0], q[1], q[2], q[3], 9, 7); } c.stroke();
}
/* particles carried along: a short streak each, longer where it is faster */
function flTip(c, x, y, a, b, l, z) { if (l < 5) return; const s = Math.hypot(a, b), u = a / s * z, v = b / s * z; c.moveTo(x - u + v * 0.6, y - v - u * 0.6); c.lineTo(x, y); c.lineTo(x - u - v * 0.6, y - v + u * 0.6); }
function flDots(c, w, r, m) {
  const { nx, ny, F } = m, N = nx * ny, hh = ny / nx, K = 420; let Q = r.P; const rn = () => { r.sd = ((r.sd || 7) * 16807) % 2147483647; return r.sd / 2147483647; };
  if (!Q) { Q = r.P = new Float32Array(K * 3); for (let i = 0; i < K; i++) { Q[3 * i] = rn(); Q[3 * i + 1] = rn() * hh; Q[3 * i + 2] = rn() * 400; } }
  const own = fsOwn(r.f), far = own && r.nsum > 150, st = far ? 0 : r.nsum || 0, q = st / nx, L = 5.5 / nx / (r.u0 || 0.08); r.nsum = 0; if (far) fsScatter(r, Q, K, rn, F, nx, ny); c.strokeStyle = r.f.c ? 'rgba(14,24,48,0.62)' : 'rgba(30,78,160,0.75)'; c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath();
  for (let i = 0; i < K; i++) {
    let x = Q[3 * i], y = Q[3 * i + 1], a = flAt(F, nx, ny, x, y, 0), b = flAt(F, nx, ny, x, y, N); const xa = x + a * q / 2, ya = y + b * q / 2; if (q) { a = flAt(F, nx, ny, xa, ya, 0); b = flAt(F, nx, ny, xa, ya, N); x += a * q; y += b * q; Q[3 * i + 2] -= 1; }
    if (x > 1 || x < 0 || y < 0 || y > hh || Q[3 * i + 2] < 0 || flSolid(r, x, y) || (own && fsGone(r.f, x, y))) { if (own) { const p = fsSeed(r, rn); Q[3 * i] = p[0]; Q[3 * i + 1] = p[1]; Q[3 * i + 2] = 120 + rn() * 300; continue; } const back = x > 1 || rn() < 0.5; x = back ? rn() * 0.02 : rn(); y = rn() * hh; Q[3 * i + 2] = 200 + rn() * 500; Q[3 * i] = x; Q[3 * i + 1] = y; continue; }
    Q[3 * i] = x; Q[3 * i + 1] = y; c.moveTo(x * w, y * w); c.lineTo((x - a * L) * w + 0.01, (y - b * L) * w); if (r.f.hd && i % 2 === 0) flTip(c, x * w, y * w, a, b, Math.hypot(a, b) * L * w, 5.5);
  }
  c.stroke();
}
/* what stands in the stream */
function flPath(c, P, w) { c.beginPath(); P.forEach((q, i) => (i ? c.lineTo(q[0] * w, q[1] * w) : c.moveTo(q[0] * w, q[1] * w))); c.closePath(); }
function flStand(c, w, h, r) {
  const f = r.f; if (r.mask && r.inkN) { const W4 = r.maskN[0] * 4, H4 = r.maskN[1] * 4, cc = flCanvas(r, 'M', W4, H4); if (r.maskNew) { r.maskNew = false; const u = r.uM; for (let n = 0; n < u.length; n++) u[n] = r.mask[n] ? 0xFF8C7D6E : 0; cc.getContext('2d').putImageData(r.iM, 0, 0); } c.drawImage(cc, 0, 0, w, h); }
  for (const p of flWalls(f.sc)) { flPath(c, p, w); c.fillStyle = '#DDE2E9'; c.fill(); c.save(); c.clip(); c.strokeStyle = '#A9B2BF'; c.lineWidth = 1; c.beginPath(); for (let x = -h; x < w; x += 11) { c.moveTo(x, h); c.lineTo(x + h, 0); } c.stroke(); c.restore(); flPath(c, p, w); c.strokeStyle = '#39424F'; c.lineWidth = 2; c.stroke(); }
  if (f.wall === 'ground') { c.fillStyle = '#39424F'; c.fillRect(0, h - 3, w, 3); } else if (f.wall === 'pipe' && !f.sc) { c.fillStyle = '#39424F'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3); }
  if (f.sc === 'step') { c.fillStyle = '#39424F'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3); }
  f.o.forEach((o, i) => { const P = flPoly(o); flPath(c, P, w); const g = c.createLinearGradient(0, (o[2] - o[3] * 0.5) * w, 0, (o[2] + o[3] * 0.5) * w); g.addColorStop(0, '#8592A3'); g.addColorStop(1, '#4C5766'); c.fillStyle = g; c.fill(); c.strokeStyle = r.pick === i ? FL_B : '#2B3340'; c.lineWidth = r.pick === i ? 3 : 1.6; c.stroke(); if (o[0] === 'car') { c.save(); c.translate(o[1] * w, o[2] * w); c.rotate(o[4] * Math.PI / 180); const s = o[3] * w; c.fillStyle = '#DCE8F4'; c.beginPath(); c.moveTo(-0.19 * s, -0.205 * s); c.lineTo(-0.11 * s, -0.295 * s); c.lineTo(0.12 * s, -0.3 * s); c.lineTo(0.27 * s, -0.215 * s); c.closePath(); c.fill(); c.fillStyle = '#20262F'; for (const x of [-0.29, 0.3]) { c.beginPath(); c.arc(x * s, -0.052 * s, 0.06 * s, 0, 6.3); c.fill(); } c.restore(); } if (o[0] === 'bld') { c.fillStyle = 'rgba(255,255,255,0.55)'; const s = o[3] * w; for (let y = 0.1; y < 0.9; y += 0.16) for (const x of [-0.12, 0.03]) c.fillRect(o[1] * w + x * s, (o[2]) * w - s + y * s, s * 0.09, s * 0.08); } });
}
/* lift up and drag along the stream, from the middle of the shape */
function flForces(c, w, h, r) {
  const a = r.avg; if (!a || r.t < 0.6 * r.f.w / r.f.U || r.hist.length < 5) return; const n = r.num, f = r.f; let x = 0, y = 0, q = 0; for (const o of f.o) { x += o[1]; y += o[0] === 'bld' || o[0] === 'car' ? o[2] - o[3] * (o[0] === 'car' ? 0.17 : 0.55) : o[2]; q++; }
  if (!q || r.inkN) { if (r.maskC !== r.key) { let sx = 0, sy = 0, m = 0; const W4 = r.maskN ? r.maskN[0] * 4 : 1; if (r.mask) for (let i = 0; i < r.mask.length; i += 7) if (r.mask[i]) { sx += i % W4; sy += (i / W4) | 0; m++; } r.mc = m ? [sx / m / W4, sy / m / W4] : [0.5, 0.25]; r.maskC = r.key; } [x, y] = r.mc; q = 1; } x = x / q * w; y = y / q * w; if (fsOwn(f)) { if (!f.nl) fsForce(c, x, y, w, h, r); return; }
  const h1 = r.hist[r.hist.length - 1], s = 0.17 * w, len = (v) => Math.sign(v) * Math.min(1.35, Math.sqrt(Math.abs(v)) * 0.85) * s, L = len((h1[2] * 0.6 + a.lift * 0.4) / (a.lift / (n.Cl || 1e-9) || 1)), D = len(n.Cd); r.lx = (r.lx || 0) + (L - (r.lx || 0)) * 0.15;
  if (Math.abs(D) > 8) { flArrow(c, x, y, x + D, y, FL_W, 4); flVecName(c, 'F', 'D', Math.min(w - 40, x + D + 8), y + 7, FL_W, 20); } if (Math.abs(r.lx) > 10 && !f.nl) { flArrow(c, x, y, x, y - r.lx, FL_B, 4); const yy = y - r.lx; flVecName(c, 'F', 'L', x + 9, Math.max(26, Math.min(h - 8, r.lx > 0 ? yy + 4 : yy + 6)), FL_B, 20); }
}
/* the speed across the stream at one place, as arrows */
function flCut(c, w, h, r, m) {
  const { nx, ny, F } = m, x0 = r.f.cut * w, i = Math.min(nx - 1, Math.round(r.f.cut * nx)), A = []; let mx = 1e-9; for (let y = 0; y < ny; y++) { const v = r.live && F[y * nx + i]; A.push(v); mx = Math.max(mx, Math.abs(v)); } const s = r.cs = (r.cs || mx) + (mx - (r.cs || mx)) * 0.1, k = 0.16 * w / s;
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.moveTo(x0, 0); A.forEach((v, y) => c.lineTo(x0 + v * k, (y + 0.5) / nx * w)); c.lineTo(x0, h); c.closePath(); c.fill(); c.strokeStyle = '#B3261E'; c.lineWidth = 2.6; c.beginPath(); A.forEach((v, y) => c[y ? 'lineTo' : 'moveTo'](x0 + v * k, (y + 0.5) / nx * w)); c.stroke();
  c.lineWidth = 1.3; c.beginPath(); for (let j = 0; j < 17; j++) { const y = (j + 0.5) / 17 * h, v = A[Math.min(ny - 1, Math.floor(y / w * nx))] * k; if (Math.abs(v) < 6) continue; const g = Math.sign(v); c.moveTo(x0, y); c.lineTo(x0 + v, y); c.moveTo(x0 + v - 5 * g, y - 3); c.lineTo(x0 + v, y); c.lineTo(x0 + v - 5 * g, y + 3); } c.stroke();
  c.strokeStyle = '#7A1712'; c.lineWidth = 1.6; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0, h); c.stroke(); c.setLineDash([]); c.fillStyle = '#B3261E'; c.beginPath(); c.arc(x0, h - 14, 8, 0, 6.3); c.fill(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 2; c.stroke(); if (r.sure) flText(c, 'เร็วสุด ' + flSpeed(mx * r.dx / r.dt), Math.min(w - 120, x0 + 12), h - 9, { c: '#7A1712', b: 1 });
}
function flKey(c, w, h, r) {
  const k = r.f.c, L = Math.min(150, w * 0.26), x = 10, y = 9, l = FL_LUT[k], z = r.sv, V = r.dx / r.dt; c.fillStyle = 'rgba(255,255,255,0.86)'; c.fillRect(x - 5, y - 4, L + 10, 34); for (let i = 0; i < L; i++) { const q = l[Math.floor(i / L * 255)]; c.fillStyle = 'rgb(' + (q & 255) + ',' + ((q >> 8) & 255) + ',' + ((q >> 16) & 255) + ')'; c.fillRect(x + i, y, 1.5, 9); }
  const nm = { v: 'ความเร็ว', p: 'ความดัน', w: 'หมุนวน' }[k], hi = k === 'v' ? (r.sure ? flSpeed(z * V) : 'เร็ว') : k === 'p' ? (r.sure ? '±' + flU(z / 3 * r.num.kP, 'Pa') : 'สูง') : ''; flText(c, nm, x, y + 25, { z: 13 }); flText(c, hi, x + L, y + 25, { z: 13, a: 'right' });
}
const FL_GN = { lift: ['แรงยก', 2, FL_B], drag: ['แรงต้าน', 1, FL_W], dp: ['ความดันที่ลดลง', 3, '#7B4FC9'] };
function flGraph(c, w, y0, h, r) {
  const [nm, i, col] = FL_GN[r.f.g], A = r.hist, x0 = 12, x1 = w - 12, a = y0 + 22, b = y0 + h - 8; c.fillStyle = '#FFFFFF'; c.fillRect(0, y0, w, h); c.strokeStyle = '#D6DCE4'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y0 + 0.5); c.lineTo(w, y0 + 0.5); c.stroke();
  const g = r.f.g, x = !r.sure && g === 'drag' ? flTimes(r) : null, v = !r.num ? '' : r.sure === 'lab' ? (g === 'drag' ? (r.num.amp || r.num.Re < 47 ? flU(r.avg.drag / FL_BOX, 'N/m') : '') : g === 'lift' && r.num.amp ? '±' + flU(r.num.amp, 'N/m') : '') : g === 'dp' && r.sure === 'pipe' ? flU(flPois(r.f), 'Pa') : g === 'dp' && r.sure === 'ven' ? flU(r.avg.dp, 'Pa') : x != null ? flX(x) : ''; flText(c, nm + (v ? ' ' + v : ''), x0, y0 + 17, { z: 13, b: 1, c: col });
  const B = A.filter((q) => q[0] > 0.7 * r.f.w / r.f.U); if (B.length < 3) return; let lo = 0, hi = 0; for (const q of B) { lo = Math.min(lo, q[i]); hi = Math.max(hi, q[i]); } r.gl = r.gl == null ? lo : r.gl + (lo - r.gl) * 0.1; r.gh = r.gh == null ? hi : r.gh + (hi - r.gh) * 0.1; const d = r.gh - r.gl || 1, t0 = B[0][0], t1 = B[B.length - 1][0], Y = (q) => b - (q - r.gl) / d * (b - a);
  c.save(); c.beginPath(); c.rect(0, y0 + 18, w, h - 20); c.clip(); c.strokeStyle = '#C5CDD8'; c.beginPath(); c.moveTo(x0, Y(0)); c.lineTo(x1, Y(0)); c.stroke(); c.strokeStyle = col; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath(); B.forEach((q, j) => c[j ? 'lineTo' : 'moveTo'](x0 + (q[0] - t0) / (t1 - t0) * (x1 - x0), Y(q[i]))); c.stroke(); c.restore(); flText(c, 'เวลา ' + flTime(t1 - t0), x1, y0 + 17, { z: 13, a: 'right', c: '#5A6472' });
}
const flTime = (t) => (t >= 120 ? flU(t / 60, 'นาที', 1) : t >= 0.1 ? flU(t, 'วินาที', 1) : flU(t, 's'));

/* ---------- numbers under the picture ---------- */
const flPois = (f) => 12 * flRho(f) * flNu(f) * f.U * f.w / (0.26 * f.w * 0.26 * f.w); /* 12 mu U L / h^2, over the whole pipe */
function flRead(r) {
  if (!r.ro || (r.roT && performance.now() - r.roT < 180 && !FLS.sync)) return; r.roT = performance.now(); let L = [];
  if (r.f.k !== 'flow') L = r.read || []; else if (r.num) {
    const f = r.f, n = r.num, a = r.avg; L.push(['Re', n.Re >= 1e4 ? flSci(n.Re) : String(+n.Re.toPrecision(3))]); const warm = r.t > 0.8 * f.w / f.U;
const S = r.sure, open = !r.live || r.live.through;
    if (S === 'pipe') L.push(['ความดันลดลงตลอดท่อ', open ? flU(flPois(f), 'Pa') : '-']); else if (S === 'ven') L.push(['ความดันที่คอลดลง', warm && open ? flU(a.dp, 'Pa') : '-'], ['แบร์นูลลีทำนาย', flU(0.5 * flRho(f) * f.U * f.U * (1 / (FL_THR * FL_THR) - 1), 'Pa')]);
    if (fsOwn(f)) { L.push(['ไหลเข้ารวม', r.no ? '-' : flQ(fsIn(f) * f.U * f.w)]); if (f.ou && r.live) L.push(['ออกทางช่องออก', r.no ? '-' : flQ(r.live.out * r.dx * r.dx / r.dt)]); } else if (f.sc) L.push(['อัตราการไหล', open ? flQ(f.U * r.Lp * f.w) : '0']); /* continuity: what comes in goes through */
    if (r.has && S === 'lab') { /* settled: the vortices leave in rhythm, or below Re 47, where there are none, after three passes */ const ok = n.f > 0 || (n.Re < 47 && r.t > 3 * f.w / f.U); L.push(['แรงต้าน', ok ? flU(a.drag / FL_BOX, 'N/m') : '-'], ['C_D', ok ? (n.Cd / FL_BOX).toFixed(1) : '-']); if (n.f > 0) L.push(['แรงยกแกว่ง', '±' + flU(n.amp, 'N/m')], ['กระแสวน', n.f >= 1 ? flU(n.f, 'Hz', 1) : 'ทุก ' + flTime(1 / n.f)], ['St', (n.f * r.L * f.w / f.U).toFixed(2)]); }
    else if (r.has && !S) { const of = r.ref && r.ref.own ? 'ของค่าที่ตั้งไว้' : 'ของตอนแรก', d = flTimes(r), l = flThin(r); if (d != null) L.push(['แรงต้าน', flX(d) + of]); if (l != null) L.push(['แรงยกตามทฤษฎีปีกบาง', flU(l, 'N/m')]); }
  }
  if (r.f.un) L = [['ความเร็วที่เขียนไว้ยังไม่ได้อ่าน', 'เลื่อนตั้งเองได้']];
  const s = L.map(([k, v]) => '<span><i>' + (k === 'C_D' ? 'C<sub>D</sub>' : esc(k)) + '</i> <b>' + esc(v) + '</b></span>').join(''); if (r.roS !== s) { r.roS = s; r.ro.innerHTML = s; }
  if (r.why && (r.why.dataset.s !== String(r.sure) + (fsOwn(r.f) ? 'x' : '') || r.why.dataset.w !== (r.f.o.some((o) => o[0] === 'wing') ? '1' : '0'))) { r.why.dataset.s = String(r.sure) + (fsOwn(r.f) ? 'x' : ''); r.why.textContent = fsOwn(r.f) ? 'ย้ายต้นทางหรือช่องออกแล้ว จึงไม่บอกแรงเป็นตัวเลข เพราะยังไม่มีค่าจริงให้เทียบ' : { lab: 'แรง C_D และ St เทียบกับค่าที่ตีพิมพ์แล้ว คลาดเคลื่อนราว 10%', pipe: 'ความดันคิดจากกฎของปัวซอยซึ่งใช้ได้เมื่อไหลราบเรียบ', ven: 'ความดันที่คอเทียบกับสมการแบร์นูลลีแล้ว ต่างกันไม่เกินหนึ่งในห้า', free: '' }[r.sure] || (r.f.sc ? 'ไม่บอกความดันเป็นตัวเลข เพราะการไหลแบบนี้ยังเทียบกับค่าจริงไม่ได้' : r.f.o.some((o) => o[0] === 'wing') ? 'แรงยกคิดจากทฤษฎีปีกบาง ใช้ได้เมื่อมุมปะทะไม่เกิน 8 องศา มุมมากกว่านั้นปีกเริ่มสูญเสียแรงยก จึงไม่บอกตัวเลข' : 'กระแสปั่นป่วนจริงเป็นสามมิติและละเอียดกว่าตารางนี้ จึงบอกแรงต้านเป็นเท่าตามกฎกำลังสองของความเร็ว'); if (r.refB) r.why.dataset.w = r.f.o.some((o) => o[0] === 'wing') ? 1 : 0; } if (r.refB) r.refB.hidden = flTimes(r) == null;
  if (r.inf && r.inf.offsetParent) { const m = r.live; r.inf.textContent = m ? 'ตาราง ' + m.nx + ' x ' + m.ny + ' จุด คำนวณ ' + (r.msA ? r.msA.toFixed(1) : '-') + ' ms ต่อภาพ วาด ' + (r.draw || 0).toFixed(1) + ' ms' + ' 1 วินาทีบนจอเท่ากับ ' + flTime(m.n * r.dt * 60) + ' จริง' : ''; }
}
const flSci = (v) => { const e = Math.floor(Math.log10(v)), sup = '⁰¹²³⁴⁵⁶⁷⁸⁹'; return (v / Math.pow(10, e)).toFixed(1) + ' × 10' + String(e).split('').map((d) => sup[+d]).join(''); };
const flQ = (q) => (q >= 0.1 ? flU(q, 'm³/s', 1) : flU(q * 1000, 'L/s', 1)) + ' ต่อ 1' + FL_NB + 'm';
/* one line that says what runs and how fast, for the log the owner copies */
function flLog() { const L = ['fluid ' + (FLS.dead ? 'page' : FLS.w ? 'worker' : 'none')]; for (const r of FLR.values()) if (r.live) L.push(r.live.kind + ' ' + r.live.nx + 'x' + r.live.ny + ' steps ' + r.live.n + ' compute ' + (r.msA || r.live.ms).toFixed(1) + ' ms draw ' + (r.draw || 0).toFixed(1) + ' ms broke ' + (r.bad || 0) + ' Re ' + (r.num ? r.num.Re.toPrecision(3) : '-')); return L.join('; '); }

/* ---------- moving fluids, second half of the part "fluid": the four boxes that need no grid (exact formulas, moving pictures), the
   box on the page with its few controls, the still picture other versions of the app show, and what a finger does in it ---------- */
/* ----- time of the exact ones ----- */
function flStat(it, r, dt) {
  const f = r.f, s = r.st || (r.st = {}), ro = flRho(f); if (r.stK !== f.k) { r.stK = f.k; for (const k in s) delete s[k]; s.t = 0; } s.t += dt;
  if (f.k === 'depth') { s.h = s.h == null ? f.h : s.h + (f.h - s.h) * Math.min(1, dt * 9); s.b = (s.b == null ? 0 : s.b) + dt * 0.28; if (s.b > 1) s.b = 0; }
  else if (f.k === 'buoy') {
    /* Newton's law for the block: weight, buoyant force on the part under water, drag, and the water that must move with it */
    const a = f.s, m = f.rb * a * a * a, H = 1; if (s.y == null) { s.y = -a * 0.75; s.v = 0; } if (s.hold) { s.v = 0; return; }
    for (let i = 0; i < 8; i++) { const q = dt / 8, u = Math.max(0, Math.min(1, (s.y + a / 2) / a)), B = ro * FL_G * a * a * a * u, D = u * (0.5 * ro * 1.05 * a * a * Math.abs(s.v) + 1.1 * ro * a * a * Math.sqrt(FL_G * a) * 0.35), M = m + 0.5 * ro * a * a * a * u; s.v = (s.v + q * (m * FL_G - B) / M) / (1 + q * D / M); s.y += q * s.v; if (s.y > H - a / 2) { s.y = H - a / 2; if (s.v > 0) s.v = 0; } }
    s.u = Math.max(0, Math.min(1, (s.y + a / 2) / a)); s.B = ro * FL_G * a * a * a * s.u; s.W = m * FL_G; s.floor = s.y >= H - a / 2 - 1e-6;
  } else if (f.k === 'bern') { s.k = Math.min(1, 0.6 / f.v); s.x = (s.x || 0) + dt * f.v * s.k; }
  else { if (s.H == null || s.H0 !== f.H) { s.H = s.H0 = f.H; } if (!f.keep) { for (const y of [0.25, 0.5, 0.75]) { const h = s.H - y * f.H; if (h > 0) s.H -= dt * 0.012 * Math.sqrt(2 * FL_G * h); } if (s.H < f.H * 0.3) { s.wait = (s.wait || 0) + dt; if (s.wait > 1.5) { s.H = f.H; s.wait = 0; } } } else s.H += (f.H - s.H) * Math.min(1, dt * 4); s.k = Math.min(1, 0.45 * Math.sqrt(f.H)); s.d = ((s.d || 0) + dt * s.k); }
}
/* ----- their pictures ----- */
function flWater(c, x, y, w, h) { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#D6E9FA'); g.addColorStop(1, '#8FBDE8'); c.fillStyle = g; c.fillRect(x, y, w, h); }
function flTank(c, x, y, w, h) { c.strokeStyle = '#39424F'; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.lineTo(x + w, y + h); c.lineTo(x + w, y); c.stroke(); }
function flFormula(c, t, x, y, z) { flText(c, t, x, y, { z: z || 17, b: 1 }); }
function flStatDraw(c, w, h, it, r) {
  if (!r.st || r.stK !== r.f.k) flStat(it, r, 0); const f = r.f, s = r.st, ro = flRho(f), F = (v) => String(+v.toPrecision(3));
  if (f.k === 'depth') {
    const x = w * 0.05, y = h * 0.1, W2 = w * 0.5, H2 = h * 0.8, Hm = f.h > 2 ? 10 : 2, top = y + H2 * 0.06, k = (H2 * 0.94) / (Hm * 1.04), p = ro * FL_G * s.h, pm = ro * FL_G * Hm, px = x + W2 * 0.5, py = top + s.h * k;
    flWater(c, x, top, W2, y + H2 - top); flTank(c, x, y - 6, W2, H2 + 6);
    for (let i = 0; i <= 4; i++) { const q = top + Hm * i / 4 * k; c.strokeStyle = 'rgba(57,66,79,0.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x + 2, q); c.lineTo(x + 12, q); c.stroke(); flText(c, F(Hm * i / 4) + (i ? '' : FL_NB + 'm'), x + 16, q + 5, { z: 13 }); }
    /* a bubble let go at the bottom grows on the way up as the pressure falls (Boyle's law) */
    { const d = Hm * 0.98 * (1 - s.b), R0 = 11, P0 = 101325, R = R0 * Math.cbrt(P0 / (P0 + ro * FL_G * d)); if (s.b > 0 && ro > 500) { c.strokeStyle = '#FFFFFF'; c.fillStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.6; c.beginPath(); c.arc(x + W2 * 0.86 + Math.sin(s.t * 5) * 3, top + d * k, R, 0, 6.3); c.fill(); c.stroke(); } }
    c.strokeStyle = 'rgba(194,87,26,0.8)'; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(px - W2 * 0.3, top); c.lineTo(px - W2 * 0.3, py); c.moveTo(px - W2 * 0.33, py); c.lineTo(px - 18, py); c.stroke(); c.setLineDash([]); if (s.h * k > 26) flText(c, 'h', px - W2 * 0.3 + 7, (top + py) / 2 + 5, { z: 17, b: 1, c: FL_W });
    const L = 8 + 34 * p / pm + Math.sin(s.t * 4) * 1.2; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, u = Math.cos(a), v = Math.sin(a); if (p > pm * 0.01) flArrow(c, px + u * (15 + L), py + v * (15 + L), px + u * 14, py + v * 14, FL_W, 2.6); }
    c.fillStyle = '#4C5766'; c.beginPath(); c.arc(px, py, 13, 0, 6.3); c.fill(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 2.5; c.stroke();
    /* pressure against depth */
    const gx = w * 0.66, gy = h * 0.2, gw = w * 0.28, gh = h * 0.5; c.strokeStyle = '#39424F'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(gx, gy - 6); c.lineTo(gx, gy + gh); c.lineTo(gx + gw + 6, gy + gh); c.stroke(); c.strokeStyle = FL_B; c.lineWidth = 3; c.beginPath(); c.moveTo(gx, gy + gh); c.lineTo(gx + gw, gy); c.stroke(); { const a = gx + gw * s.h / Hm, b = gy + gh - gh * s.h / Hm; c.strokeStyle = 'rgba(194,87,26,0.7)'; c.lineWidth = 1.4; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(a, gy + gh); c.lineTo(a, b); c.lineTo(gx, b); c.stroke(); c.setLineDash([]); c.fillStyle = FL_W; c.beginPath(); c.arc(a, b, 6.5, 0, 6.3); c.fill(); }
    flText(c, 'ความดัน', gx - 4, gy - 14, { z: 14, b: 1 }); flText(c, 'ความลึก', gx + gw + 6, gy + gh + 19, { z: 14, b: 1, a: 'right' }); flFormula(c, 'p = ρgh = ' + flU(p, 'Pa'), gx - 14, h * 0.93, 18);
    r.read = [['ความลึก', flLen(s.h)], ['ความดันของเหลว', flU(p, 'Pa')], ['รวมบรรยากาศ', flU(p + 101325, 'Pa')]];
  } else if (f.k === 'buoy') {
    const x = w * 0.06, W2 = w * 0.52, top = h * 0.36, k = (h * 0.92 - top) / 1, a = f.s * k, cx = x + W2 * 0.5, cy = top + s.y * k, big = Math.max(s.W || 1, ro * FL_G * f.s * f.s * f.s), len = (v) => v / big * h * 0.3;
    const wv = Math.min(5, Math.abs(s.v || 0) * 14); const g = c.createLinearGradient(0, top, 0, h); g.addColorStop(0, '#D6E9FA'); g.addColorStop(1, '#8FBDE8'); c.fillStyle = g; c.beginPath(); c.moveTo(x, h * 0.92); for (let i = 0; i <= 40; i++) c.lineTo(x + W2 * i / 40, top + Math.sin(i * 0.7 + s.t * 6) * wv * 0.5); c.lineTo(x + W2, h * 0.92); c.closePath(); c.fill(); flTank(c, x, h * 0.08, W2, h * 0.84);
    const den = f.rb, col = den < 400 ? ['#EFD9A7', '#C9A55C'] : den < 1000 ? ['#D9A55B', '#9A6A2B'] : den < 4000 ? ['#A9B2BF', '#6B7686'] : ['#7E8796', '#3E4652']; c.fillStyle = col[0]; c.strokeStyle = col[1]; c.lineWidth = 2.5; c.fillRect(cx - a / 2, cy - a / 2, a, a); c.beginPath(); c.moveTo(cx - a / 2, cy - a / 2); c.lineTo(cx + a / 2, cy - a / 2); c.lineTo(cx + a / 2, cy + a / 2); c.lineTo(cx - a / 2, cy + a / 2); c.closePath(); c.stroke();
    if (s.u > 0) { c.fillStyle = 'rgba(80,140,205,0.28)'; const y0 = Math.max(cy - a / 2, top); c.fillRect(cx - a / 2, y0, a, cy + a / 2 - y0); }
    const N = s.floor ? Math.max(0, s.W - s.B) : 0; if (s.W) { flArrow(c, cx - 7, cy, cx - 7, cy + len(s.W), FL_W, 4); flVecName(c, 'W', '', cx - 34, Math.min(h - 6, cy + len(s.W) - 2), FL_W, 19); } if (s.B > big * 0.02) { flArrow(c, cx + 7, cy, cx + 7, cy - len(s.B), FL_B, 4); flVecName(c, 'F', 'B', cx + 18, Math.max(24, cy - len(s.B) + 12), FL_B, 19); } if (N > big * 0.02) { flArrow(c, cx + a / 2 + 8, cy + a / 2, cx + a / 2 + 8, cy + a / 2 - len(N), '#2E8B57', 4); flVecName(c, 'N', '', cx + a / 2 + 18, cy + a / 2 - len(N) + 14, '#2E8B57', 19); }
    const q = w * 0.62, e = f.rb / ro, st = Math.abs(e - 1) < 0.004 ? 'ลอยปริ่มในของเหลว' : e < 1 ? 'ลอย จมอยู่ ' + Math.round(e * 100) + '%' : 'จม'; flText(c, st, q, h * 0.2, { z: 21, b: 1 }); flText(c, 'ความหนาแน่นวัตถุ', q, h * 0.35, { z: 14, c: '#5A6472' }); flText(c, F(f.rb) + FL_NB + 'kg/m³', q, h * 0.35 + 21, { z: 17, b: 1, c: FL_W }); flText(c, 'ความหนาแน่นของเหลว', q, h * 0.56, { z: 14, c: '#5A6472' }); flText(c, F(ro) + FL_NB + 'kg/m³', q, h * 0.56 + 21, { z: 17, b: 1, c: FL_B });
    flVecName(c, 'F', 'B', q, h * 0.88, FL_IN, 18); flFormula(c, '= ρ g V ส่วนที่จม', q + 26, h * 0.88, 16);
    r.read = [['น้ำหนัก', flU(s.W || 0, 'N')], ['แรงลอยตัว', flU(s.B || 0, 'N')], ['แรงลัพธ์', flU(Math.abs((s.W || 0) - (s.B || 0) - N), 'N')]]; if (N > 0) r.read.push(['แรงจากก้นถัง', flU(N, 'N')]);
  } else if (f.k === 'bern') {
    const v1 = f.v, v2 = f.v / f.r, dp = 0.5 * ro * (v2 * v2 - v1 * v1), dh = dp / (ro * FL_G), my = h * 0.72, R1 = h * 0.17, R2 = R1 * Math.sqrt(f.r), e = (x) => { const t = Math.max(0, Math.min(1, (x / w - 0.44) / 0.14)); return R1 + (R2 - R1) * (3 * t * t - 2 * t * t * t); };
    c.beginPath(); for (let x = 0; x <= w; x += 6) c[x ? 'lineTo' : 'moveTo'](x, my - e(x)); for (let x = Math.ceil(w / 6) * 6; x >= 0; x -= 6) c.lineTo(x, my + e(x)); c.closePath(); c.fillStyle = '#CFE4F7'; c.fill();
    /* slugs of the same volume: in the narrow part they are longer and pass at the same rate (continuity) */
    const px = w * 0.34, V = w * 0.075, off = s.x * px; let q = -off, open = false; c.fillStyle = 'rgba(47,107,184,0.34)'; let A = []; const flush = () => { if (A.length > 1) { c.beginPath(); A.forEach((x, i) => c[i ? 'lineTo' : 'moveTo'](x, my - e(x))); for (let i = A.length - 1; i >= 0; i--) c.lineTo(A[i], my + e(A[i])); c.closePath(); c.fill(); } A = []; }; for (let x = 0; x <= w; x += 2) { const on = ((Math.floor(q / V) % 2) + 2) % 2 === 0; if (on) A.push(x); else if (open) flush(); open = on; q += 2 * Math.pow(e(x) / R1, 2); } flush();
    c.strokeStyle = '#39424F'; c.lineWidth = 3.5; for (const g of [-1, 1]) { c.beginPath(); for (let x = 0; x <= w; x += 6) c[x ? 'lineTo' : 'moveTo'](x, my + g * e(x)); c.stroke(); }
    const xa = w * 0.25, xb = w * 0.78, room = h * 0.4, sc = Math.min(room * 0.72 / Math.max(dh, 1e-9), room / 0.12), ha = room * 0.86, hb = Math.max(4, ha - dh * sc), base = my - R1, tw = 11;
    for (const [x, H2] of [[xa, ha], [xb, hb]]) { const b = my - e(x) + 2, t = base - H2; c.fillStyle = '#7DB4E6'; c.fillRect(x - tw, t, tw * 2, b - t); c.strokeStyle = '#39424F'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - tw, base - room - 4); c.lineTo(x - tw, b - 1); c.moveTo(x + tw, base - room - 4); c.lineTo(x + tw, b - 1); c.stroke(); }
    if (dh * sc > 5) { c.strokeStyle = FL_W; c.lineWidth = 1.6; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(xa + tw, base - ha); c.lineTo(xb - tw - 12, base - ha); c.moveTo(xb - tw - 46, base - hb); c.lineTo(xb - tw, base - hb); c.stroke(); c.setLineDash([]); if (dh * sc > 26) flArrow(c, xb - tw - 26, base - ha, xb - tw - 26, base - hb, FL_W, 2.6); flText(c, 'Δh = ' + flLen(dh), xb - tw - 36, base - ha + Math.max(20, dh * sc / 2 + 5), { a: 'right', z: 16, b: 1, c: FL_W }); }
    const u = 0.1 * w * Math.min(1, Math.max(0.35, v1 / 1.2)), u2 = Math.min(0.28 * w, u / f.r); flArrow(c, xa - u / 2, my, xa + u / 2, my, FL_B, 4); flVecName(c, 'v', '1', xa - 8, my + 26, FL_B, 19); flArrow(c, xb - u2 / 2, my, xb + u2 / 2, my, FL_B, 4); flVecName(c, 'v', '2', xb - 8, my + Math.min(26, R2 - 3 < 24 ? R2 + 24 : 26), FL_B, 19);
    r.read = [['v₁', flSpeed(v1)], ['v₂ = v₁A₁/A₂', flSpeed(v2)], ['p₁ − p₂', flU(dp, 'Pa')], ['A₂/A₁', F(f.r)]]; if (s.k < 0.95) r.read.push(['ภาพช้าลง', F(1 / s.k) + FL_NB + 'เท่า']);
  } else {
    const gy = h * 0.93, k = Math.min(h * 0.84 / f.H, w * 0.72 / f.H), tx = w * 0.05, tw = w * 0.16, xr = tx + tw, lv = s.H, cols = ['#2E8B57', FL_W, FL_B];
    c.fillStyle = '#E9ECF1'; c.fillRect(0, gy, w, h - gy); c.strokeStyle = '#39424F'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(w, gy); c.stroke(); flWater(c, tx, gy - lv * k, tw, lv * k); r.read = [];
    [0.75, 0.5, 0.25].forEach((q, i) => { const y = q * f.H, d = lv - y, oy = gy - y * k; if (d <= 0.004 * f.H) return; const v = Math.sqrt(2 * FL_G * d), T = Math.sqrt(2 * y / FL_G), X = v * T; c.strokeStyle = 'rgba(94,160,222,0.55)'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); for (let j = 0; j <= 30; j++) { const t = T * j / 30; c[j ? 'lineTo' : 'moveTo'](xr + v * t * k, oy + 0.5 * FL_G * t * t * k); } c.stroke();
      /* drops at equal times: further apart where the water is faster */
      c.fillStyle = '#2F6BB8'; const n = 9; for (let j = 0; j < n; j++) { const t = ((j / n + s.d / T) % 1) * T; c.beginPath(); c.arc(xr + v * t * k, oy + 0.5 * FL_G * t * t * k, 3.4, 0, 6.3); c.fill(); } c.fillStyle = cols[i]; c.beginPath(); c.arc(xr + X * k, gy, 5, 0, 6.3); c.fill();
      flArrow(c, xr + 2, oy, xr + 2 + Math.min(0.17 * w, v / Math.sqrt(2 * FL_G * f.H) * 0.17 * w), oy, cols[i], 3); r.read.push(['รูที่ ' + (i + 1), flSpeed(v) + ' ไกล ' + flLen(X)]); flText(c, String(i + 1), xr - 16, oy + 5, { z: 15, b: 1, c: cols[i] }); });
    flTank(c, tx, gy - f.H * k - 14, tw, f.H * k + 14); c.fillStyle = '#FDFDFB'; for (const q of [0.25, 0.5, 0.75]) c.fillRect(xr - 3, gy - q * f.H * k - 4, 6, 8); flText(c, '2gh', w - 12, h * 0.13, { z: 18, b: 1, a: 'right' }); { const q = w - 12 - c.measureText('2gh').width, y = h * 0.13; flText(c, 'v = ', q - 14, y, { z: 18, b: 1, a: 'right' }); c.strokeStyle = FL_IN; c.lineWidth = 1.8; c.beginPath(); c.moveTo(q - 13, y - 6); c.lineTo(q - 10, y - 8); c.lineTo(q - 6, y + 2); c.lineTo(q - 2, y - 16); c.lineTo(w - 10, y - 16); c.stroke(); }
    flText(c, 'h วัดจากผิวน้ำลงมาถึงรู', w - 12, h * 0.13 + 22, { a: 'right', z: 14, c: '#5A6472' }); r.read.push(['ระดับน้ำ', flLen(lv)]);
  }
}

/* ---------- the still picture: the same drawing, written down as SVG ---------- */
function flSvgCtx() {
  const out = [], st = []; let d = '', tf = [1, 0, 0, 1, 0, 0], clip = 0; const n = (v) => (Math.round(v * 10) / 10).toString(), col = (v) => (typeof v === 'string' ? v : v && v.mid) || '#888888', X = (x, y) => n(tf[0] * x + tf[2] * y + tf[4]) + ' ' + n(tf[1] * x + tf[3] * y + tf[5]);
  const paint = (v) => { const m = /^rgba?\(([^)]+)\)/.exec(v); if (!m) return [v, 1]; const p = m[1].split(',').map(Number); return ['#' + p.slice(0, 3).map((q) => ('0' + Math.round(q).toString(16)).slice(-2)).join(''), p[3] == null ? 1 : p[3]]; };
  const at = (k, v) => { const [a, b] = paint(col(v)); return ' ' + k + '="' + a + '"' + (b < 1 ? ' ' + k + '-opacity="' + b + '"' : ''); }, xs = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const text = (c, t, x, y, k) => { if (clip) return; const m = /([\d.]+)px/.exec(c.font), an = { right: 'end', center: 'middle' }[c.textAlign]; const [a, b] = X(x, y).split(' '); out.push('<text x="' + a + '" y="' + b + '" font-size="' + (m ? m[1] : 14) + '" font-family="' + (/Times/.test(c.font) ? 'Times New Roman, serif' : 'Sarabun, sans-serif') + '"' + (/bold|600/.test(c.font) ? ' font-weight="bold"' : '') + (/italic/.test(c.font) ? ' font-style="italic"' : '') + (an ? ' text-anchor="' + an + '"' : '') + (k ? ' fill="none" stroke="#FFFFFF" stroke-width="' + c.lineWidth + '" stroke-linejoin="round"' : at('fill', c.fillStyle)) + '>' + xs(t) + '</text>'); };
  const c = { font: '14px', textAlign: 'left', lineWidth: 1, strokeStyle: '#000000', fillStyle: '#000000', lineCap: 'butt', out,
    beginPath() { d = ''; }, moveTo(x, y) { d += 'M' + X(x, y); }, lineTo(x, y) { d += (d ? 'L' : 'M') + X(x, y); }, closePath() { d += 'Z'; }, rect() {}, arc(x, y, r) { d += 'M' + X(x - r, y) + 'A' + n(r) + ' ' + n(r) + ' 0 1 0 ' + X(x + r, y) + 'A' + n(r) + ' ' + n(r) + ' 0 1 0 ' + X(x - r, y); },
    fill() { if (d && !clip) out.push('<path d="' + d + '"' + at('fill', c.fillStyle) + '/>'); }, stroke() { if (d && !clip) out.push('<path d="' + d + '" fill="none"' + at('stroke', c.strokeStyle) + ' stroke-width="' + n(c.lineWidth) + '" stroke-linecap="round" stroke-linejoin="round"' + (c.dash ? ' stroke-dasharray="' + c.dash + '"' : '') + '/>'); },
    fillRect(x, y, w, h) { const p = d; d = 'M' + X(x, y) + 'L' + X(x + w, y) + 'L' + X(x + w, y + h) + 'L' + X(x, y + h) + 'Z'; c.fill(); d = p; }, clearRect() {}, setLineDash(a) { c.dash = a.length ? a.join(' ') : ''; }, fillText(t, x, y) { text(c, t, x, y, 0); }, strokeText(t, x, y) { text(c, t, x, y, 1); },
    measureText(t) { const m = /([\d.]+)px/.exec(c.font); return { width: String(t).length * (m ? +m[1] : 14) * 0.62 }; }, drawImage() {}, clip() {},
    save() { st.push([tf.slice(), c.font, c.lineWidth, c.strokeStyle, c.fillStyle, c.textAlign, c.dash, clip]); }, restore() { [tf, c.font, c.lineWidth, c.strokeStyle, c.fillStyle, c.textAlign, c.dash, clip] = st.pop(); },
    translate(x, y) { tf[4] += tf[0] * x + tf[2] * y; tf[5] += tf[1] * x + tf[3] * y; }, rotate(a) { const o = Math.cos(a), s = Math.sin(a), [A, B, C, D] = tf; tf[0] = A * o + C * s; tf[1] = B * o + D * s; tf[2] = C * o - A * s; tf[3] = D * o - B * s; },
    createLinearGradient() { const g = { s: [], addColorStop(a, b) { g.s.push(b); g.mid = g.s[Math.floor(g.s.length / 2)]; } }; return g; } };
  return c;
}
/* a small quick run (64 by 32) for the picture of a box that has not run yet */
function flQuick(f, r) {
  const C = FLS.core || (FLS.core = flCore()), nx = 64, u = f.sc ? 0.05 : 0.08; r.L = r.L || 0.1; r.u0 = u; r.dx = f.w / nx; r.dt = r.dx * u / f.U; const m = { id: '__q', nx, ny: 32, wall: f.wall, par: f.sc === 'pipe' || f.sc === 'ven', u, nu: Math.min(0.6, Math.max(0.002, flNu(f) * u / (f.U * r.dx))), L: 8, sh: flWalls(f.sc).map((p) => ({ p })).concat(f.o.map((o) => ({ p: flPoly(o) }))), op: 'set', fresh: true, cf: fsCf(f) }; if (m.cf) { const k = fsPeak(f); m.u /= k; m.nu = Math.max(0.002, m.nu / k); r.u0 = r.u = m.u; r.dt /= k; }
  C.serve(m); let g = null; C.serve({ op: 'step', id: '__q', n: 700 }); g = C.serve({ op: 'step', id: '__q', n: 60 }); C.serve({ op: 'free', id: '__q' }); g.F = new Float32Array(g.f); return g;
}
const FL_HEAD = 53, FL_SIDE = 13;
const flTall = (f) => 0.5 + (f.g && f.k === 'flow' ? 0.13 : 0);
function flStill(it) {
  const f = flClean(it.fluid), w0 = Math.max(240, it.w || 620), w = w0 - 2 * FL_SIDE, h = w * flTall(f), c = flSvgCtx(), live = FLR.get(it.id); let r = { f, st: null, hist: [], inkN: 0 };
  if (live) r = Object.assign({}, live, { f, ro: null, inf: null, mask: live.mask, maskNew: false, inkN: 0, st: live.st && Object.assign({}, live.st) });
  try { if (f.k === 'flow') { if (!r.live || !r.live.F) { r.live = flQuick(f, r); r.num = null; } f.str = 1; flLines(c, w, r, r.live); flStand(c, w, w / 2, r); if (r.num) { if (f.cut != null) flCut(c, w, w / 2, r, r.live); if (r.has && !f.sc) flForces(c, w, w / 2, r); if (f.g) flGraph(c, w, w / 2, h - w / 2, r); } fsDraw(c, w, w / 2, r, true); } else flStatDraw(c, w, h, it, r); } catch (e) { /* the frame and what stands in it are enough */ }
  const L = []; if (r.num && !f.un) L.push('Re ' + (r.num.Re >= 1e4 ? flSci(r.num.Re) : +r.num.Re.toPrecision(3))); L.push(FL_FL[f.fl][0]); if (f.un) { /* not read yet */ } else if (f.k === 'flow') L.push('ความเร็ว ' + flSpeed(f.U)); else if (r.read) L.push(...r.read.map(([a, b]) => a + ' ' + b)); const H = Math.round(FL_HEAD + h + 40), xs = (s) => esc(String(s));
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w0 + ' ' + H + '"><rect x="0.5" y="0.5" width="' + (w0 - 1) + '" height="' + (H - 1) + '" rx="12" fill="' + (it.fr === 0 ? 'none' : '#FFFFFF" stroke="#D6DCE4') + '"/><text x="' + FL_SIDE + '" y="33" font-size="16" font-weight="bold" font-family="Sarabun, sans-serif" fill="#14181F">' + xs(flTitle(it.fluid)) + '</text><g transform="translate(' + FL_SIDE + ' ' + FL_HEAD + ')"><rect x="0" y="0" width="' + w + '" height="' + Math.round(h) + '" fill="' + (it.fr === 0 ? 'none' : '#FDFDFB') + '"/>' + c.out.join('') + '</g><text x="' + FL_SIDE + '" y="' + (H - 14) + '" font-size="14" font-family="Sarabun, sans-serif" fill="#39424F">' + xs(L.join('   ')) + '</text></svg>';
}
const flTitle = (f) => String((f && f.t) || { depth: 'ความดันกับความลึก', buoy: 'แรงลอยตัว', bern: 'สมการความต่อเนื่องและแบร์นูลลี', jets: 'น้ำพุ่งจากรูถัง' }[f && f.k] || 'การไหลของของไหล').replace(/[<>]/g, '').slice(0, 60);

/* ---------- the box ---------- */
const flEl = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
function flCss() {
  if ($('#flCss')) return; const s = document.createElement('style'); s.id = 'flCss';
  s.textContent = '.item.flbox .flcv{display:block;width:100%;border-radius:8px;border:0;background:#FDFDFB;touch-action:none}'
    + '.item.flbox .flrow{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin-top:8px}.item.flbox .chip{min-height:calc(44px*var(--k,1));padding:0 calc(13px*var(--k,1));font-size:calc(14px*var(--k,1));background:#FFFFFF;color:#14181F;border:1px solid #D6DCE4;white-space:nowrap}.item.flbox .chip[aria-pressed="true"]{background:#2F4BB8;color:#FFFFFF;border-color:transparent}'
    + '.item.flbox .flrow .sbtns{display:flex;flex:1 0 100%;gap:calc(6px*var(--k,1))}.item.flbox .flrow .sbtns button{min-height:calc(44px*var(--k,1));padding:0 calc(13px*var(--k,1));font:600 calc(14px*var(--k,1))/1.2 var(--ui);border-radius:calc(12px*var(--k,1));border:1px solid #D6DCE4;background:#FFFFFF;color:#14181F;white-space:nowrap}.item.flbox .flrow .sbtns button[aria-expanded="true"]{background:#EEF2FF;border-color:#2F4BB8;color:#2F4BB8}'
    + '.item.flbox .gh{height:44px;font-size:calc(16px*min(var(--k,1),1.6));white-space:nowrap}.item.flbox .gh button{height:44px;font-size:calc(14px*min(var(--k,1),1.7));white-space:nowrap}.item.flbox .gh button[aria-expanded="true"]{background:#EEF2FF;border-color:#2F4BB8;color:#2F4BB8}'
    + '.item.flbox .flsl{display:flex;align-items:center;gap:8px;flex:1 1 calc(220px*var(--k,1));min-width:0;font-size:calc(14px*var(--k,1))}.item.flbox .flsl span{white-space:nowrap}.item.flbox .flsl input{flex:1 1 90px;min-width:70px;height:calc(44px*var(--k,1));margin:0;accent-color:#2F4BB8;touch-action:none}.item.flbox .flsl output{min-width:calc(66px*var(--k,1));text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}'
    + '.item.flbox .sro{display:flex;flex-wrap:wrap;gap:2px 16px;min-height:calc(23px*var(--k,1));margin:7px 2px 0;font-size:calc(15px*var(--k,1));font-variant-numeric:tabular-nums}.item.flbox .sro span{white-space:nowrap}.item.flbox .sro i{font-style:normal;color:#5A6472}'
    + '.item.flbox .flmore{border-top:1px solid #E1E6EC;margin-top:8px;padding-top:2px}.item.flbox .flmore[hidden],.item.flbox .flrow [hidden],.item.flbox .flrow[hidden]{display:none}.item.flbox .flcap{font-size:calc(13px*var(--k,1));color:#5A6472;flex:0 0 auto;white-space:nowrap}.item.flbox select{max-width:100%;min-height:calc(44px*var(--k,1));border-radius:10px;border:1px solid #D6DCE4;background:#FFFFFF;color:#14181F;font:inherit;font-size:calc(14px*var(--k,1));padding:0 8px;width:auto}'
    + '.item.flbox .flnote{font-size:calc(13px*var(--k,1));line-height:1.5;color:#5A6472;margin-top:8px}.item.flbox .flinf{display:block;width:100%;text-align:left;border:0;background:none;padding:4px 0 0;font:inherit;font-size:calc(12px*var(--k,1));color:#7A8699;cursor:pointer;min-height:30px}'
    + 'body.present .item.flbox .flrow,body.present .item.flbox .flmore,body.present .item.flbox .gh .sbtns,.item.flbox.look .flrow,.item.flbox.look .flmore,.item.flbox.look .gh .sbtns{display:none}'
    /* on the paper itself: no card, no title, no buttons until the picture is tapped; what comes then floats and takes no room */
    + '.item.flbox.froff{background:transparent!important;border-color:transparent!important;box-shadow:none!important}.item.flbox.froff .flcv{background:transparent;border-radius:0}#page.darkpaper .item.flbox.froff .flcv{filter:invert(1) hue-rotate(180deg)}.item.flbox.froff .gh{opacity:0;visibility:hidden;transition:opacity .25s}.item.flbox.froff .gh span:first-child{visibility:hidden}'
    + '.item.flbox .flpan{color:#14181F}.item.flbox.froff .flpan{position:absolute;left:0;right:0;top:100%;padding:2px 12px 12px;border-radius:16px;background:rgba(255,255,255,0.94);box-shadow:0 8px 30px rgba(20,33,61,0.14);opacity:0;visibility:hidden;transition:opacity .25s;z-index:3;overscroll-behavior:contain;touch-action:pan-y}.item.flbox.froff .flpan.up{top:auto}.item.flbox.froff.flon{z-index:4}.item.flbox.froff.flon .gh,.item.flbox.froff.flon .flpan{opacity:1;visibility:visible}.item.flbox.froff.flon .gh button{background:rgba(255,255,255,0.94)}'
    + '.item.flbox.froff.look .flpan{display:none}@media (prefers-reduced-motion:reduce){.item.flbox.froff .gh,.item.flbox.froff .flpan{transition:none}}';
  document.head.appendChild(s);
}
/* one change, one step of undo; the box takes a new still picture with it */
function flSave(r, fn, own) {
  if (r.save) { r.save(fn); return; } /* a box in three dimensions (fluid3.js) */
  const it0 = findItem(r.id); if (!it0) return; const before = clone(S.page.items || []), items = clone(before), it = items.find((x) => x.id === r.id), t = it.fluid && it.fluid.t; if (fn) fn(r.f); it.fluid = Object.assign(flClean(r.f), t ? { t } : {}); r.f = flClean(it.fluid);
  if (r.f.k === 'flow') { const bare = (q) => { q = Object.assign({}, flClean(q)); delete q.rf; return JSON.stringify(q); }; if (own) r.ref = r.refs[r.refK] = own; if (r.ref && (own || bare(it.fluid) !== bare(it0.fluid))) { r.f.rf = it.fluid.rf = [r.refK, +r.ref.q.toPrecision(5), r.ref.own ? 1 : 0]; r.refS = r.f.rf.join(); } }
  try { it.svg = flStill(it); } catch (e) { /* the picture before stays */ } if (JSON.stringify(it.fluid) === JSON.stringify(it0.fluid)) return; setItems(items, before);
}
const flChip = (r, t, get, set) => { const b = flEl('button', 'chip', t); b.onclick = () => { r.touch = performance.now(); flSave(r, set); }; r.sync.push(() => { b.setAttribute('aria-pressed', get(r.f) ? 'true' : 'false'); }); return b; };
/* a slider on a scale of powers (or even steps); moves the running flow at once, saved when let go */
function flSlide(r, name, o) {
  const l = flEl('label', 'flsl'), i = flEl('input'), v = flEl('output'), n = flEl('span', '', name); i.type = 'range'; i.min = 0; i.max = 1000; i.step = o.st || 1; i.setAttribute('aria-label', name); l.append(n, i, v);
  const lo = () => (typeof o.lo === 'function' ? o.lo(r.f) : o.lo), hi = () => (typeof o.hi === 'function' ? o.hi(r.f) : o.hi), val = (x) => (o.log ? lo() * Math.pow(hi() / lo(), x / 1000) : lo() + (hi() - lo()) * x / 1000), pos = (y) => (o.log ? 1000 * Math.log(y / lo()) / Math.log(hi() / lo()) : 1000 * (y - lo()) / (hi() - lo()));
  i.oninput = () => { r.touch = performance.now(); let y = val(+i.value); y = o.log ? +y.toPrecision(2) : Math.round(y / o.d) * o.d; o.set(r.f, y); v.textContent = o.show(o.get(r.f), r.f); r.dirty = true; flWake(r); }; i.onchange = () => flSave(r);
  i.addEventListener('pointerdown', (e) => e.stopPropagation()); r.sync.push(() => { l.hidden = !!(o.no && o.no(r.f)); if (document.activeElement !== i || !i.matches(':active')) i.value = Math.max(0, Math.min(1000, pos(o.get(r.f)))); v.textContent = o.show(o.get(r.f), r.f); if (o.name) n.textContent = o.name(r.f); }); return l;
}
const flPickSel = (r, cap, L, get, set) => { const l = flEl('label', 'flsl'), s = flEl('select'); l.style.flex = '0 1 auto'; l.append(flEl('span', '', cap), s); for (const [k, n] of L) { const o = flEl('option', '', n); o.value = k; s.appendChild(o); } s.onchange = () => { r.touch = performance.now(); flSave(r, (f) => set(f, s.value)); }; r.sync.push(() => { s.value = get(r.f); }); return l; };
/* a stopped box works out its new picture out of sight, then shows it */
function flWake(r) { if (r.wake) { r.wake(); return; } if (r.playing) { flKick(); return; } if (r.f.k === 'flow') { r.once = Math.round(1.6 * FL_LV[r.lv] / (r.u0 || 0.08)); r.rush = true; } else { r.st = null; } r.dirty = true; const it = findItem(r.id); if (it && r.f.k !== 'flow') { if (r.f.k === 'buoy') for (let i = 0; i < 400; i++) flStat(it, r, 0.03); requestAnimationFrame(() => flPaint(it, r)); } flKick(); }

function flBuild(d, it) {
  flCss(); const r = flRt(it), kind = r.f.k; r.f = flClean(it.fluid); if (r.host && kind !== r.f.k) r.host = null;
  d.classList.remove('svg'); d.classList.add('graph', 'sim', 'live', 'no-ink', 'flbox'); if (S.present || S.show) d.classList.add('look'); if (!r.host) flMake(r); r.host[0].firstChild.textContent = flTitle(it.fluid);
  d.textContent = ''; for (const e of r.host) d.appendChild(e); r.el = d; if (!r.touch) r.touch = performance.now(); r.cv.style.aspectRatio = '1000 / ' + Math.round(1000 * flTall(r.f)); if (!('aspectRatio' in r.cv.style)) r.cv.style.height = Math.round(((it.w || 620) - 2 * FL_SIDE) * flTall(r.f)) + 'px';
  /* a page shown small (a phone): what is under the picture is made larger; the head and the picture keep their size so that what is
     written on the picture lies at the same place on every device */
  { const pg = $('#page'), z = pg ? pg.getBoundingClientRect().width / W : 1; d.style.setProperty('--k', String(z > 0.05 ? Math.max(1, Math.min(3.1, 0.98 / z)) : 1)); flBtns(d, z); }
  for (const f of r.sync) f(); d.classList.toggle('flon', !!r.on); r.dirty = true; r.off = false;
  requestAnimationFrame(() => { const x = findItem(it.id); if (!x || !r.el || !r.el.isConnected) return; if (r.on && r.pan && r.el.classList.contains('froff')) plainSpot(r.el, r.pan, 1); if (r.playing) { flPaint(x, r); flKick(); } else flWake(r); });
}
/* the buttons of the head stand first in the row under the picture on a phone: in the head they would be too small for a finger */
function flBtns(d, z) { const b = d.querySelector('.sbtns'), h = d.querySelector('.gh'), w = d.querySelector('.flrow'); if (!b || !h || !w) return; const to = z < 0.62 ? w : h; if (b.parentNode !== to) { if (to === w) w.insertBefore(b, w.firstChild); else h.appendChild(b); } }
function flPlay(r, on) { r.playing = on; r.touch = performance.now(); if (on) { r.once = 0; r.rush = false; } if (r.pb) r.pb.textContent = on ? 'หยุด' : 'เล่น'; if (on) flKick(); }
function flMake(r) {
  r.sync = []; const f = r.f, head = flEl('div', 'gh'), ti = flEl('span'), sb = flEl('span', 'sbtns'), pb = r.pb = flEl('button', '', r.playing ? 'หยุด' : 'เล่น'), rb = flEl('button', '', 'เริ่มใหม่'), mb = flEl('button', '', 'ปรับ'); pb.dataset.s = 'play'; head.append(ti, sb); sb.append(pb, rb, mb);
  const cv = r.cv = flEl('canvas', 'flcv'), row = flEl('div', 'flrow'), ro = r.ro = flEl('div', 'sro'), more = flEl('div', 'flmore'); more.hidden = true; mb.setAttribute('aria-expanded', 'false'); cv.setAttribute('role', 'img'); r.sync.push(() => cv.setAttribute('aria-label', head.firstChild.textContent));
  pb.onclick = () => flPlay(r, !r.playing); rb.onclick = () => { r.nx = 0; r.key = ''; r.sentK = ''; r.st = null; r.gl = r.gh = null; r.lx = 0; if (r.playing) flKick(); else flWake(r); }; mb.onclick = () => { more.hidden = !more.hidden; mb.setAttribute('aria-expanded', more.hidden ? 'false' : 'true'); r.touch = performance.now(); r.roT = 0; if (!more.hidden) flRead(r); };
  const fluids = Object.keys(FL_FL).filter((k) => k !== 'own').map((k) => [k, FL_FL[k][0]]), liquids = fluids.filter((k) => k[0] !== 'air'), setFl = (g, v) => { g.fl = v; if (v !== 'own') { delete g.rho; delete g.nu; } else { g.rho = g.rho || 1000; g.nu = g.nu || 1e-6; } }, line = (...a) => { const l = flEl('div', 'flrow'); l.append(...a); more.appendChild(l); return l; }, cap = (t) => flEl('span', 'flcap', t);
  if (f.k === 'flow') {
    const col = (k, n) => flChip(r, n, (g) => g.c === k, (g) => { g.c = g.c === k ? '' : k; }), dye = flChip(r, 'หมึก', (g) => g.dye, (g) => { g.dye = g.dye ? 0 : 1; }); r.sync.push(() => { dye.textContent = r.f.fl === 'air' ? 'ควัน' : 'หมึก'; });
    const spd = flSlide(r, 'ความเร็วเข้า', { log: 1, lo: (g) => g.Um / 25, hi: (g) => g.Um * 25, get: (g) => g.U, set: (g, v) => { g.U = v; delete g.un; }, show: (v, g) => (g && g.un ? '?' : flSpeed(v)) }), wing = (g) => g.o.find((o) => o[0] === 'wing'), ang = flSlide(r, 'มุมปะทะ', { lo: -20, hi: 30, d: 1, get: (g) => (wing(g) ? wing(g)[4] : 0), set: (g, v) => { if (wing(g)) wing(g)[4] = v; }, show: (v) => v + '°', no: (g) => !wing(g) });
    const out = flEl('button', 'chip', 'เอาออก'); out.onclick = () => { if (!findItem(r.id)) return; const s = { strokes: [], items: [r.id], box: null }; selAddRide(s); S.sel = s; deleteSel(); }; r.sync.push(() => { const it = findItem(r.id); out.hidden = !(it && it.fr === 0); });
    row.append(fiChip(r), col('v', 'สีความเร็ว'), col('p', 'สีความดัน'), dye, spd, ang, out);
    fsRows(r, line, cap);
    line(flPickSel(r, 'ของไหล', fluids.concat([['own', FL_FL.own[0]]]), (g) => g.fl, (g, v) => { if (v === 'own') { g.rho = flRho(g); g.nu = flNu(g); } setFl(g, v); }), flSlide(r, 'ความหนืด', { log: 1, lo: 1e-7, hi: 0.02, get: (g) => flNu(g), set: (g, v) => { g.rho = flRho(g); g.nu = v; g.fl = 'own'; }, show: (v, g) => flU(v * flRho(g), 'Pa·s') }));
    line(flSlide(r, 'ความกว้างกล่อง', { log: 1, lo: 0.01, hi: 200, get: (g) => g.w, set: (g, v) => { g.w = v; }, show: (v) => flLen(v) }), ...(f.sc ? [] : [flPickSel(r, 'ขอบบนล่าง', [['open', 'เปิดโล่ง'], ['ground', 'มีพื้น'], ['pipe', 'ผนังสองด้าน']], (g) => g.wall, (g, v) => { g.wall = v; })]));
    line(cap('แสดง'), flChip(r, 'อนุภาค', (g) => g.par, (g) => { g.par = g.par ? 0 : 1; }), flChip(r, 'เส้นกระแส', (g) => g.str, (g) => { g.str = g.str ? 0 : 1; }), flChip(r, 'หัวลูกศร', (g) => g.hd, (g) => { if (g.hd) delete g.hd; else { g.hd = 1; if (!g.par && !g.str) g.par = 1; } }), col('w', 'สีการหมุนวน'), flChip(r, 'ความเร็วที่หน้าตัด', (g) => g.cut != null, (g) => { g.cut = g.cut == null ? 0.6 : null; }), flChip(r, 'ตารางคำนวณ', (g) => g.mesh, (g) => { g.mesh = g.mesh ? 0 : 1; }));
    line(flPickSel(r, 'กราฟตามเวลา', [['', 'ไม่แสดง'], ['lift', 'แรงยก'], ['drag', 'แรงต้าน'], ['dp', 'ความดันที่ลดลง']], (g) => g.g, (g, v) => { g.g = v; }));
    if (!f.sc) { const put = (k, n, s) => { const b = flEl('button', 'chip', n); b.onclick = () => { r.touch = performance.now(); flSave(r, (g) => { if (g.o.length >= 5) g.o.shift(); if ((k === 'bld' || k === 'car') && g.wall === 'open') g.wall = 'ground'; const near = (x) => g.o.some((o) => Math.abs(o[1] - x) < 0.14); let x = 0.28; while (near(x) && x < 0.8) x += 0.16; g.o.push([k, x, k === 'bld' || k === 'car' ? 0.5 : 0.25, s, k === 'wing' ? 8 : 0]); }); }; return b; }, off = flEl('button', 'chip', 'เอารูปทรงออก'); off.onclick = () => flSave(r, (g) => { g.o = []; }); r.sync.push(() => { off.hidden = !r.f.o.length; }); line(cap('วางในกระแส'), put('cyl', 'วงกลม', 0.08), put('sq', 'สี่เหลี่ยม', 0.08), put('wing', 'ปีก', 0.26), put('bld', 'อาคาร', 0.18), put('car', 'รถ', 0.3), off); }
    more.append(flEl('div', 'flnote', f.sc ? 'ลากเส้นประเพื่อดูความเร็วที่หน้าตัดอื่น วาดในท่อด้วยปากกาเพื่อขวางกระแสได้' : 'วาดในกล่องด้วยปากกาแล้วกลายเป็นสิ่งกีดขวาง ลบด้วยยางลบ ลากรูปทรงด้วยนิ้วเพื่อย้าย'), flEl('div', 'flnote', 'ผลเป็นการคำนวณโดยประมาณบนตารางหยาบเพื่อการเรียนรู้ ไม่ใช่ผลรับรองทางวิศวกรรม แรงคิดต่อความยาว 1' + FL_NB + 'm'));
    { const w = r.why = flEl('div', 'flnote'), b = r.refB = flEl('button', 'chip', 'ตั้งเป็นค่าเทียบ'); w.dataset.s = '?'; b.hidden = true; b.onclick = () => { if (r.refs) { flSave(r, null, { q: flPush(r.f), own: 1 }); r.roT = 0; flRead(r); } }; line(b).style.marginTop = '0'; more.appendChild(w); }
    if (ivOn()) { const vb = flEl('button', 'chip', tr('รุ่น', 'Versions')); vb.onclick = () => ivOpen(r.id); more.appendChild(vb); } r.inf = flEl('button', 'flinf'); r.inf.title = 'คัดลอกบันทึก'; r.inf.onclick = () => logOut('fluid log ' + VERSION + ' ' + navigator.userAgent + '\n' + flLog()); more.appendChild(r.inf);
  } else {
    if (f.k === 'depth') row.append(flSlide(r, 'ความลึก', { lo: 0, hi: (g) => (g.h > 2 ? 10 : 2), d: 0.05, get: (g) => g.h, set: (g, v) => { g.h = +v.toFixed(2); }, show: (v) => flLen(v) }), flPickSel(r, 'ของเหลว', liquids, (g) => g.fl, setFl));
    else if (f.k === 'buoy') row.append(flSlide(r, 'ความหนาแน่นวัตถุ', { log: 1, lo: 50, hi: 12000, get: (g) => g.rb, set: (g, v) => { g.rb = v; }, show: (v) => flU(v, 'kg/m³', 1) }), flPickSel(r, 'ของเหลว', liquids, (g) => g.fl, setFl)), line(cap('วัตถุ'), ...[['โฟม', 60], ['ไม้', 650], ['น้ำแข็ง', 917], ['คน', 985], ['อะลูมิเนียม', 2700], ['เหล็ก', 7870]].map(([n, v]) => flChip(r, n, (g) => g.rb === v, (g) => { g.rb = v; r.st = null; })), flSlide(r, 'ความยาวด้าน', { lo: 0.05, hi: 0.4, d: 0.01, get: (g) => g.s, set: (g, v) => { g.s = +v.toFixed(2); }, show: (v) => flLen(v) }));
    else if (f.k === 'bern') row.append(flSlide(r, 'ความเร็วในท่อกว้าง', { lo: 0.1, hi: 6, d: 0.1, get: (g) => g.v, set: (g, v) => { g.v = +v.toFixed(2); }, show: (v) => flSpeed(v) }), flSlide(r, 'พื้นที่ท่อแคบ', { lo: 0.35, hi: 1, d: 0.05, get: (g) => g.r, set: (g, v) => { g.r = +v.toFixed(2); }, show: (v) => Math.round(v * 100) + '%' })), line(flPickSel(r, 'ของไหล', fluids, (g) => g.fl, setFl));
    else row.append(flSlide(r, 'ความสูงน้ำ', { lo: 0.2, hi: 5, d: 0.1, get: (g) => g.H, set: (g, v) => { g.H = +v.toFixed(1); }, show: (v) => flLen(v) }), flChip(r, 'เติมน้ำให้เต็มตลอด', (g) => g.keep, (g) => { g.keep = g.keep ? 0 : 1; }));
    more.append(flEl('div', 'flnote', { depth: 'ความดันขึ้นกับความลึกและความหนาแน่น ไม่ขึ้นกับทิศและรูปร่างของภาชนะ ฟองอากาศโตขึ้นเมื่อลอยขึ้นตามกฎของบอยล์', buoy: 'ลากวัตถุแล้วปล่อยได้ แรงลอยตัวเท่ากับน้ำหนักของของเหลวส่วนที่ถูกแทนที่', bern: 'แถบสีแต่ละแถบมีปริมาตรเท่ากัน ในท่อแคบแถบยาวขึ้นและเคลื่อนที่เร็วขึ้น คิดว่าของไหลไม่มีความหนืด', jets: 'คิดว่ารูเล็กมากและไม่มีแรงต้านอากาศ น้ำจริงพุ่งช้ากว่านี้เล็กน้อย' }[f.k]));
  }
  r.pan = flEl('div', 'flpan'); r.pan.append(row, ro, more); r.host = [head, cv, r.pan]; flHands(cv, r); flTaps(cv, r);
  if (window.ResizeObserver) new ResizeObserver(() => { const it = findItem(r.id); if (it && !r.playing && !r.once && r.el && r.el.isConnected && (r.live || r.st)) flPaint(it, r); }).observe(cv);
}
/* on the paper: the buttons come with a tap of a finger or the mouse on the picture and go by themselves, at a tap elsewhere or when the pen writes */
function flShow(r, on) { clearTimeout(r.onT); if (!on && r.inkP) fiPick(r, null); if (r.on !== !!on) { r.on = !!on; r.dirty = true; if (r.el) { r.el.classList.toggle('flon', r.on); if (r.on && r.pan && r.el.classList.contains('froff')) document.dispatchEvent(new Event('burin-model')), plainSpot(r.el, r.pan, 1); } const it = findItem(r.id); if (it && !r.playing && r.cv && r.cv.isConnected) flPaint(it, r); } if (r.on) { const wait = () => { r.onT = setTimeout(() => { if (performance.now() - (r.touch || 0) < 5500 || (r.pan && r.pan.contains(document.activeElement) && document.activeElement.matches('select'))) return wait(); flShow(r, false); }, 1500); }; r.touch = performance.now(); wait(); } }
function flTaps(cv, r) {
  let d = null; cv.addEventListener('pointerdown', (e) => { d = e.pointerType === 'pen' ? null : [e.pointerId, e.clientX, e.clientY, e.timeStamp]; }, true);
  window.addEventListener('pointerup', (e) => { const q = d; if (!q || e.pointerId !== q[0]) return; d = null; const it = findItem(r.id); if (it && it.fr === 0 && !S.present && !S.show && e.timeStamp - q[3] < 350 && Math.hypot(e.clientX - q[1], e.clientY - q[2]) < 10) { const src = r.srcTap, g = src ? null : fiHit(r, e), was = r.inkP; r.srcTap = false; if (g && !(was && was.ids.some((i) => g.ids.includes(i)))) { flShow(r, true); fiPick(r, g); } else flShow(r, src ? true : !r.on); if (!src) setTimeout(() => { /* a finger that writes: the tap was for the buttons, not a dot in the stream */ const o = S.undo[S.undo.length - 1], k = o && o.t === 'add' && o.stroke; if (k && k.on === r.id && k.p.length <= 9 && S.mine.length && S.mine[S.mine.length - 1].id === k.id) { undo(); S.redo.pop(); updUndo(); } }, 0); } }, true);
}
window.addEventListener('pointerdown', (e) => { for (const r of FLR.values()) if (r.on) { if (r.el && r.el.contains(e.target) && e.target !== r.cv) r.touch = performance.now(); else if (e.target !== r.cv || e.pointerType === 'pen') flShow(r, false); } }, true);
/* a finger or the mouse on the picture: the shape, the cut line, the gauge or the block goes with it; elsewhere the page moves as
   always, and a mouse or finger that writes draws an obstacle (the pen comes in by the app's own way, boxink) */
function flHands(cv, r) {
  cv.addEventListener('pointerdown', (e) => {
    r.srcTap = false; if (r.grab && e.pointerType === 'touch') { fsTwist(cv, r, e); return; }
    const it = findItem(r.id); if (!it || S.present || S.show || e.button > 0 || S.tool === 'lasso' || S.tool === 'laser') return; const rc = cv.getBoundingClientRect(), at = (v) => [(v.clientX - rc.left) / rc.width, (v.clientY - rc.top) / rc.width], [x, y] = at(e), f = r.f, big = e.pointerType === 'touch' ? 0.025 : 0.008; r.touch = performance.now(); let mv = null, end = null;
    const sh = S.tool === 'eraser' ? null : fsHit(r, x, y, e.pointerType === 'touch');
    if (sh) { const g = fsGrab(r, sh, x, y); mv = g.mv; end = g.end; }
    else if (f.k === 'flow') {
      const i = f.o.map((o, j) => [j, flHit(flPoly(o), x, y, big)]).filter((q) => q[1]).map((q) => q[0]).pop();
      if (S.tool === 'eraser' && i == null) { /* the eraser rubs out what is written */ }
      else if (i != null) { const o = f.o[i], dx = x - o[1], dy = y - o[2]; let px = x, py = y, t = performance.now(), out = false; r.pick = i; mv = (u, v) => { const T = performance.now(); o[1] = Math.max(-0.1, Math.min(1.1, u - dx)); o[2] = o[0] === 'bld' || (o[0] === 'car' && f.wall === 'ground') ? 0.5 : Math.max(-0.05, Math.min(0.55, v - dy)); out = u < 0 || u > 1 || v < 0 || v > 0.5; const g = Math.max(8, T - t), n = r.playing ? 1000 / 60 / Math.max(1, (r.live ? r.live.n : 12)) : 0; { const o = r.dragV || [0, 0]; r.dragV = [o[0] * 0.7 + (u - px) / g * n * 0.3, o[1] * 0.7 + (v - py) / g * n * 0.3]; } px = u; py = v; t = T; r.dragT = T; r.dirty = true; }; end = () => { r.pick = null; r.dragV = null; if (out) f.o.splice(i, 1); flSave(r); }; }
      else if (f.cut != null && Math.abs(x - f.cut) < (e.pointerType === 'touch' ? 0.035 : 0.015)) { mv = (u) => { f.cut = Math.max(0.05, Math.min(0.9, u)); }; end = () => flSave(r); }
      else if (e.pointerType === 'touch' && !S.finger && r.inkN && flSolid(r, x, y)) { /* what was drawn: moved like any other lines, by the app's own way */
        const L = allStrokes().filter((q) => q.s.on === r.id && q.s.k !== 'h' && q.layer !== 'teacher').map((q) => ({ layer: q.layer, id: q.s.id })); if (!L.length) return; e.preventDefault(); e.stopPropagation(); try { vp.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } const p = toLogical(e.clientX, e.clientY); S.sel = { strokes: L, items: [], box: null }; S.sel.box = selBox(S.sel); drawInk(); drawSelBox(); P.set(e.pointerId, { id: e.pointerId, type: e.pointerType, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, t0: now(), moved: 0, mode: 'move', last: p, dx: 0, dy: 0 }); FLS.drag = true; const up = () => { FLS.drag = false; window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); setTimeout(() => { if (typeof showSelbar === 'function' && S.sel) showSelbar(); }, 60); }; window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true); return; }
      if (!mv && (e.pointerType === 'mouse' ? !mouseHandOn() : e.pointerType === 'touch' && S.finger) && ['pen', 'hl', 'eraser'].includes(S.tool) && boxInkOn()) { e.stopPropagation(); e.__boxInk = r.id; onDown(e); return; }
    } else if (f.k === 'depth' && x > 0.05 && x < 0.55 && y > 0.05) { const Hm = f.h > 2 ? 10 : 2, k = (0.4 * 0.94) / (Hm * 1.04); mv = (u, v) => { f.h = Math.round(Math.max(0, Math.min(Hm, (v - 0.05 - 0.4 * 0.06) / k)) * 20) / 20; }; mv(x, y); end = () => flSave(r); }
    else if (f.k === 'buoy' && r.st && Math.abs(x - 0.32) < f.s * 0.28 / 2 + big) { const k = 0.28, y0 = y - (0.18 + r.st.y * k); if (Math.abs(y0) > f.s * k / 2 + big) return; mv = (u, v) => { r.st.hold = true; r.st.y = Math.max(-0.45, Math.min(1 - f.s / 2, (v - y0 - 0.18) / k)); r.st.v = 0; flStat(it, Object.assign(r, {}), 0); }; end = () => { if (r.st) r.st.hold = false; if (!r.playing) flPlay(r, true); }; }
    if (!mv) return; e.preventDefault(); e.stopPropagation(); FLS.drag = true; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } const id = e.pointerId;
    const go = (v) => { if (v.pointerId !== id) return; v.stopPropagation(); mv(...at(v)); if (!r.playing) { const q = findItem(r.id); if (q) flPaint(q, r); } }, up = (v) => { if (v.pointerId !== id) return; v.stopPropagation(); cv.removeEventListener('pointermove', go); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); FLS.drag = false; if (end) end(); flKick(); };
    cv.addEventListener('pointermove', go); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); flKick();
  });
}
/* inside a shape, or within m of it */
function flHit(A, x, y, m) { let c = false, d = 9; for (let i = 0, j = A.length - 1; i < A.length; j = i++) { const a = A[i], b = A[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); d = Math.min(d, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)); } return c || d < m; }

/* lines written or rubbed out in a stopped box; a running one looks by itself */
setInterval(() => { if (document.hidden || FLS.sync) return; for (const [id, r] of FLR) { if (r.playing || r.once || r.f.k !== 'flow' || !r.el || !r.el.isConnected) continue; const it = findItem(id); if (!it) continue; const s = flInk(it, r).map((q) => q.p.length + ':' + q.p[0][0].toFixed(3)).join(); if (r.inkS != null && r.inkS !== s) flWake(r); r.inkS = s; } }, 700);

Object.assign(FLU, {
  build: flBuild, still: flStill, log: flLog, read: (id) => FLR.get(id),
  /* the drawing sent out in a file or shown beside another page: the still, with the picture of this moment over it when it is running here */
  out(d, it) { d.innerHTML = cleanSvg(flStill(it)) || ''; const r = FLR.get(it.id); if (r && r.cv && r.cv.width > 2 && r.cv.isConnected) { const c = document.createElement('canvas'); c.width = r.cv.width; c.height = r.cv.height; try { c.getContext('2d').drawImage(r.cv, 0, 0); } catch (e) { return; } c.style.cssText = 'position:absolute;left:' + FL_SIDE + 'px;top:' + FL_HEAD + 'px;width:' + ((it.w || 620) - 2 * FL_SIDE) + 'px;height:auto'; d.appendChild(c); } },
  step(id, dt, n) { const r = FLR.get(id), it = findItem(id); if (r && it && r.f.k !== 'flow') { for (let i = 0; i < (n || 1); i++) flStat(it, r, dt); flPaint(it, r); } }, /* the exact ones, by hand (tests) */
  noWorker: () => flLost(),
  playing: (id) => { const r = FLR.get(id); return !!(r && r.playing); }, play(id, on) { const r = FLR.get(id); if (r) flPlay(r, on); },
  /* what was drawn anywhere on the page and circled: the stream comes to it where it is (it.inp; taking the stream away leaves the
     drawing). A drawing too large or too near an edge for that: a copy of its lines in a stream beside it. One undo either way */
  /* U: a speed written beside it (m/s), null: written and not read, nothing: none is written */
  around(refs, box, fl, U, nl) {
    const st = refs.map(findStroke).filter((q) => q && q.p && q.p.length >= 6 && q.k !== 'h'); if (!S.page || !st.length) return null;
    const sp = fiSplit(st); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of sp ? sp.d : st) for (let i = 0; i < q.p.length; i += 3) { a = Math.min(a, q.p[i]); c = Math.max(c, q.p[i]); b = Math.min(b, q.p[i + 1]); d = Math.max(d, q.p[i + 1]); }
    const base = fl === 'water' ? { k: 'flow', o: [], fl: 'water', U: 0.01, w: 0.4, c: 'v', par: 1 } : { k: 'flow', o: [], fl: 'air', U: 6, w: 0.8, c: 'v', par: 1 }; if (U > 0) base.U = U; else if (U === null) base.un = 1; if (nl) base.nl = 1; if (FLU.heads) base.hd = 1; const g = flClean(Object.assign({ Um: base.U }, base)), pg = $('#page'), small = pg && pg.getBoundingClientRect().width / W < 0.6, room = 12; g.t = flTitle(base);
    { const mx = (a + c) / 20, my = (b + d) / 20, dw = (c - a) / 10, dh = (d - b) / 10;
      for (const e of [1, 0.85, 0.72]) {
        const cw = Math.round(clamp(Math.max(dw / 0.34, dh / 0.17, 420) * e, 300, W - 2 * FL_SIDE)); if (dw > 0.5 * cw || dh > 0.26 * cw) continue; const x = Math.round(clamp(mx - 0.33 * cw - FL_SIDE, 0, W - cw - 2 * FL_SIDE)), y = Math.round(clamp(my - 0.25 * cw - FL_HEAD, 0, H - FL_HEAD - cw * flTall(g) - 4)), fx = (mx - x - FL_SIDE) / cw, fy = (my - y - FL_HEAD) / cw, hx = dw / cw / 2, hy = dh / cw / 2;
        if (fx - hx < 0.1 || fx + hx > 0.72 || fy - hy < 0.09 || fy + hy > 0.41 || refs.some((q) => q.layer === 'teacher')) continue;
        const it = { id: 'i' + uid(), type: 'svg', tfit: 1, fr: 0, inp: 1, w: cw + 2 * FL_SIDE, fluid: g, x, y, by: DEV }, lay = [...new Set(refs.map((q) => q.layer))], snap = () => Object.fromEntries(lay.map((l) => [l, clone(layerArr(l))])), was = snap(), items = clone(S.page.items || []); it.svg = flStill(it);
        if (sp) g.iw = { w: sp.w.map((q) => q.id).slice(-FI_MAX), d: sp.d.map((q) => q.id).slice(-FI_MAX) }; for (const q of st) q.on = it.id; const after = items.concat([it]), box2 = it.id; clearSel(); saveLayers(new Set(lay)); S.page = Object.assign({}, S.page, { items: after }); savePage(); renderItems(); drawInk(); pushUndo({ t: 'combo', ops: [{ t: 'items', before: items, after: clone(after) }, { t: 'layers', before: was, after: snap() }] }); if (S.tool === 'lasso') setTool('pen');
        const r = FLR.get(box2); if (r) flShow(r, true); return box2;
      } }
    let w = small ? W - 24 : Math.min(640, W - 24), at = null; if (!small) for (const x of [w, 560, 480]) { const q = placeNear(box, x, x * flTall(g) + room, { side: true }); if (q && (q[0] >= box[2] - 4 || q[0] + x <= box[0] + 4 || q[1] >= box[3] - 4 || q[1] + x * flTall(g) + room <= box[1] + 4)) { at = q; w = x; break; } }
    const h = w * flTall(g) + room; if (!at) at = freeSpot(w, h, [box[0], box[3] + 8], true) || [clamp(box[0], 12, Math.max(12, W - w - 12)), H - box[3] >= box[1] ? clamp(box[3] + 16, 0, Math.max(0, H - h)) : 0]; /* no room for all of it: the larger side of the drawing */
    const it = { id: 'i' + uid(), type: 'svg', tfit: 1, fr: 0, w, fluid: g, x: Math.round(at[0]), y: Math.round(at[1]), by: DEV }; it.svg = flStill(it);
    /* a third of the stream at most, so it can go round; the middle a little before the middle, so the wake has room */
    const cw = w - 2 * FL_SIDE, k = Math.min(0.34 * cw * 10 / Math.max(1, c - a), 0.17 * cw * 10 / Math.max(1, d - b)), ox = (it.x + FL_SIDE + 0.33 * cw) * 10, oy = (it.y + FL_HEAD + 0.25 * cw) * 10, before = clone(S.page.items || []), after = before.concat([it]), ops = [{ t: 'items', before, after: null }], at2 = sp ? fiPlaces(sp, k, [(a + c) / 20, (b + d) / 20], [ox / 10, oy / 10], [it.x + FL_SIDE + 4, it.y + FL_HEAD + 4, it.x + FL_SIDE + cw - 4, it.y + FL_HEAD + cw * flTall(g) - 4]) : new Map(); if (sp) g.iw = { w: [], d: [] };
    for (const q of st) { const n = clone(q); n.id = 's' + uid(); n.on = it.id; const wp = at2.get(q.id); if (sp) g.iw[wp ? 'w' : 'd'].push(n.id); delete n.g; delete n.ca; delete n.qyo; n.w = clamp((q.w || 3) * k, 2.4, 6); if (wp) { n.w = clamp((q.w || 3) * wp(0, 0)[2], 1.6, 5); for (let i = 0; i < n.p.length; i += 3) { const u = wp(q.p[i] / 10, q.p[i + 1] / 10); n.p[i] = Math.round(u[0] * 10); n.p[i + 1] = Math.round(u[1] * 10); } } else for (let i = 0; i < n.p.length; i += 3) { n.p[i] = Math.round(ox + (q.p[i] - (a + c) / 2) * k); n.p[i + 1] = Math.round(oy + (q.p[i + 1] - (b + d) / 2) * k); } S.mine.push(n); ops.push({ t: 'add', stroke: clone(n) }); }
    ops[0].after = clone(after); clearSel(); saveMine(); S.page = Object.assign({}, S.page, { items: after }); savePage(); renderItems(); drawInk(); pushUndo({ t: 'combo', ops }); if (S.tool === 'lasso') setTool('pen');
    const z = S.base * S.zoom, vh = vp.clientHeight, y0 = S.ty + it.y * z, y1 = y0 + (FL_HEAD + cw * 0.5) * z, go = y0 < 80 ? 80 - y0 : y1 > vh - 60 ? -Math.min(y1 - vh + 60, y0 - 80) : 0; if (go) { S.ty += go; clampT(); applyT(); }
    { const r = FLR.get(it.id); if (r) flShow(r, true); } return it.id;
  },
  insert(f, at) {
    if (!S.page) return; const pg = $('#page'), small = pg && pg.getBoundingClientRect().width / W < 0.6, w = small ? W - 24 : Math.min(640, W - 24), /* on a phone as wide as the page */ t = flTitle(f), g = Object.assign(flClean(Object.assign({ Um: f.U }, f)), { t }), it = Object.assign({ type: 'svg', tfit: 1, w, fluid: g }, f.framed ? {} : { fr: 0 }), [x, y] = at || viewSpot(w, w * flTall(g) + (small ? 560 : 190)); it.x = x; it.y = y; it.svg = flStill(it); addItem(it);
  }
});

/* ---------- moving fluids: sources and outlets anywhere in the picture (part "fluid", switch "flowsrc"). it.fluid gets two lists
   more; without them, and in a version of the app that does not know them, it is the ordinary wind from the left:
     so  up to 4 sources [x, y, angle, strength, width, edge]: places and width in shares of the box width (y down), the angle in degrees
         (0 to the right, 90 down), the strength in shares of the speed U; edge 1 left 2 right 3 above 4 below: a wind over that whole
         edge, 0 a nozzle at x, y. An empty list, with an outlet: nothing blows, the outlet draws
     ou  up to 4 outlets [x, y, strength, width]
   What they do to the stream: source() in fluidcore.js. Here: the data, the symbols, what a finger does with them, their controls ---------- */
const FS_MAX = 4, FS_AT = [null, [0.035, 0.25, 0], [0.965, 0.25, 180], [0.5, 0.035, 90], [0.5, 0.465, -90]];
const fsOn = () => flagOn('flowsrc');
/* a wind can come over an edge that is no wall */
const fsFree = (wall, e) => e < 3 ? true : e === 3 ? wall !== 'pipe' : wall !== 'pipe' && wall !== 'ground';
const fsWrap = (a) => { a = a % 360; return a > 180 ? a - 360 : a <= -180 ? a + 360 : a; };
function fsClean(f, o) {
  if (!fsOn() || (!Array.isArray(f.so) && !Array.isArray(f.ou))) return; const R = (v, d) => +v.toFixed(d), L = (A, n) => (Array.isArray(A) ? A.slice(0, 40) : []).filter((q) => Array.isArray(q) && q.length >= n && q.slice(0, n).every((v) => typeof v === 'number' && isFinite(v))).slice(0, FS_MAX), used = [];
  const ou = L(f.ou, 4).map((q) => [R(flNum(q[0], 0.7, 0, 1), 4), R(flNum(q[1], 0.25, 0, 0.5), 4), R(flNum(q[2], 1, 0.2, 2.5), 2), R(flNum(q[3], 0.07, 0.03, 0.3), 3)]);
  const so = Array.isArray(f.so) ? L(f.so, 6).map((q) => { let e = [1, 2, 3, 4].includes(q[5]) ? q[5] : 0; const k = R(flNum(q[3], 1, 0.2, 2.5), 2), w = R(flNum(q[4], 0.1, 0.04, 0.4), 3), was = e; if (e && (used[e] || !fsFree(o.wall, e))) e = 0; if (e) { used[e] = 1; return FS_AT[e].concat([k, 0.1, e]); } const p = was ? FS_AT[was] : q; return [R(flNum(p[0], 0.2, 0, 1), 4), R(flNum(p[1], 0.25, 0, 0.5), 4), R(fsWrap(flNum(p[2], 0, -3600, 3600)), 1), k, w, 0]; }) : [FS_AT[1].concat([1, 0.1, 1])];
  if (!ou.length && (!so.length || (so.length === 1 && so[0][5] === 1 && so[0][3] === 1))) return; o.so = so; if (ou.length) o.ou = ou;
}
const fsOwn = (f) => !!(f.so || f.ou), fsSrc = (f) => f.so || [FS_AT[1].concat([1, 0.1, 1])], fsOut = (f) => f.ou || [];
/* a wind from the left or the right and nothing else: seen as in a wind tunnel, like the ordinary one */
const fsPlain = (f) => !fsOwn(f) || (!fsOut(f).length && f.so.length === 1 && (f.so[0][5] === 1 || f.so[0][5] === 2));
function fsCf(f) {
  if (!fsOwn(f)) return null; const e = [0, 0, 0, 0], s = []; for (const q of fsSrc(f)) { if (q[5]) e[q[5] - 1] = q[3]; else s.push([q[0], q[1], Math.cos(q[2] * Math.PI / 180), Math.sin(q[2] * Math.PI / 180), q[3], q[4]]); } return { e, s, d: fsOut(f).map((q) => q.slice()) };
}
/* all that comes in, in speeds U times widths of the box */
const fsIn = (f) => fsSrc(f).reduce((a, q) => a + q[3] * (q[5] ? (q[5] < 3 ? { pipe: 0.26, ven: 0.34, step: q[5] === 1 ? 0.25 : 0.5 }[f.sc] || 0.5 : 1) : q[4]), 0);
/* how much faster than U it gets somewhere: the grid speed is kept that much lower */
function fsPeak(f) {
  if (!fsOwn(f)) return 1; const S = fsSrc(f), D = fsOut(f), q = fsIn(f); let m = 1; for (const o of S) m = Math.max(m, o[3]); if (f.wall === 'pipe' && D.length) return Math.max(m, q / (Math.PI * D.reduce((a, o) => a + o[3], 0)) / 1.2); for (const o of D) m = Math.max(m, 0.7 * o[2]);
  if (S.length > 1) { const E = [1, 2, 3, 4].filter((e) => fsFree(f.wall, e) && !S.some((o) => o[5] === e)); m = Math.max(m, q / Math.max(0.3, E.reduce((a, e) => a + (e < 3 ? 0.5 : 1), 0)) / 1.2); } return m;
}
/* the way the first source blows: the drag is counted along it, the lift across */
function fsDir(f) { const o = fsOwn(f) && fsSrc(f)[0]; return o ? [Math.cos(o[2] * Math.PI / 180), Math.sin(o[2] * Math.PI / 180)] : [1, 0]; }
const fsWord = (f) => (f.fl === 'air' ? 0 : f.fl === 'water' || f.fl === 'sea' ? 1 : 2);
const FS_W = { src: ['ต้นลม', 'ต้นน้ำ', 'ต้นกระแส'], nth: ['ต้นลมที่', 'ต้นน้ำที่', 'ต้นกระแสที่'], add: ['เพิ่มต้นลม', 'เพิ่มต้นน้ำ', 'เพิ่มต้นกระแส'], back: ['กลับเป็นลมปกติ', 'กลับเป็นน้ำปกติ', 'กลับเป็นกระแสปกติ'] };

/* ---------- in the picture ---------- */
/* the speed of the stream far away, for the colours on paper: 0 where the surrounding rests */
function fsFar(f) { const S = fsSrc(f), e = S.filter((q) => q[5]); return e.length === 1 ? e[0][3] : 0; }
/* where a particle starts: mostly in a source, some anywhere, so what is drawn along is seen too */
function fsSeed(r, rn) {
  const S = fsSrc(r.f).filter((q, i) => !((r.no || 0) & (q[5] ? 16 : 1 << fsIdx(r.f, i)))), W = S.map((q) => q[3] * (q[5] ? (q[5] < 3 ? 0.5 : 1) : q[4] * 2)), sum = W.reduce((a, b) => a + b, 0); if (!sum || rn() < 0.22) return [rn(), rn() * 0.5];
  let z = rn() * sum, i = 0; while (i < S.length - 1 && z > W[i]) z -= W[i++]; const o = S[i], a = rn(), b = rn() * 0.02; if (o[5]) return o[5] === 1 ? [b, a * 0.5] : o[5] === 2 ? [0.999 - b, a * 0.5] : o[5] === 3 ? [a, b] : [a, 0.499 - b];
  const t = o[2] * Math.PI / 180, q = (a - 0.5) * o[4] * 0.94; return [o[0] + Math.cos(t) * (0.012 + b) - Math.sin(t) * q, o[1] + Math.sin(t) * (0.012 + b) + Math.cos(t) * q];
}
/* a picture that stands still, or one after a long pause: every particle somewhere on its way from its source */
function fsScatter(r, Q, K, rn, F, nx, ny) {
  const N = nx * ny, d = 0.012 / (r.u0 || 0.08); for (let i = 0; i < K; i++) { let [x, y] = fsSeed(r, rn); for (let j = Math.floor(rn() * 60); j > 0; j--) { const a = x + flAt(F, nx, ny, x, y, 0) * d, b = y + flAt(F, nx, ny, x, y, N) * d; if (a < 0 || a > 1 || b < 0 || b > 0.5 || flSolid(r, a, b) || fsGone(r.f, a, b)) break; x = a; y = b; } Q[3 * i] = x; Q[3 * i + 1] = y; Q[3 * i + 2] = 60 + rn() * 300; }
}
/* the number of a nozzle among the nozzles, as the computation counts them */
const fsIdx = (f, i) => fsSrc(f).slice(0, i).filter((q) => !q[5]).length;
const fsGone = (f, x, y) => fsOut(f).some((o) => { const a = x - o[0], b = y - o[1], q = Math.max(0.008, o[3] * 0.36); return a * a + b * b < q * q; });
/* where lines along the flow begin; [x, y, way], way -1: followed back, into an outlet */
function fsStarts(f) {
  const L = [], n = fsSrc(f).length; for (const o of fsSrc(f)) { if (o[5]) { const k = n > 1 ? 13 : 21; for (let i = 0; i < k; i++) { const a = (i + 0.5) / k; L.push(o[5] === 1 ? [0.004, a * 0.5, 1] : o[5] === 2 ? [0.996, a * 0.5, 1] : o[5] === 3 ? [a, 0.004, 1] : [a, 0.496, 1]); } } else { const t = o[2] * Math.PI / 180, k = Math.max(5, Math.min(11, Math.round(o[4] * 60))); for (let i = 0; i < k; i++) { const q = ((i + 0.5) / k - 0.5) * o[4] * 0.96; L.push([o[0] + Math.cos(t) * 0.014 - Math.sin(t) * q, o[1] + Math.sin(t) * 0.014 + Math.cos(t) * q, 1]); } } }
  for (const o of fsOut(f)) for (let i = 0; i < 10; i++) { const t = i * Math.PI / 5; L.push([o[0] + Math.cos(t) * (o[3] / 2 + 0.008), o[1] + Math.sin(t) * (o[3] / 2 + 0.008), -1]); } return L;
}
/* the push on what stands there, as one arrow: with sources all round there is no "along" and "across" */
function fsForce(c, x, y, w, h, r) {
  const a = r.avg, n = r.num, q = Math.abs(a.drag / (n.Cd || 1e-9)) || 1, F = Math.hypot(a.fx, a.fy) / q, L = Math.min(1.35, Math.sqrt(F) * 0.85) * 0.17 * w; if (L < 8) return; const u = a.fx / q / F, v = a.fy / q / F, X = Math.max(8, Math.min(w - 8, x + u * L)), Y = Math.max(8, Math.min(h - 8, y + v * L)); flArrow(c, x, y, X, Y, FL_W, 4); flVecName(c, 'F', '', Math.max(6, Math.min(w - 26, X + (u < -0.3 ? -26 : 9))), Math.max(24, Math.min(h - 8, Y + (Math.abs(u) < 0.5 ? (v < 0 ? 4 : 10) : 7))), FL_W, 20);
}
/* one share of the box width for each point on the glass */
const fsPx = (r) => 1 / Math.max(40, (r.cv && r.cv.clientWidth || 600) * (S.base || 1) * (S.zoom || 1));
const fsShown = (r) => r.on || !r.paper;
const fsPick = (r) => { const f = r.f, p = r.sp || ['s', 0], A = p[0] === 's' ? fsSrc(f) : fsOut(f); if (A[p[1]]) return p; return fsSrc(f).length ? ['s', 0] : ['d', 0]; };
/* the outlet of the ordinary wind: the open side it blows to. Drawn into the picture it becomes one of our own */
function fsAway(f) { const S = fsSrc(f); return f.ou || S.length !== 1 || !S[0][5] ? null : S[0][5] === 1 ? [0.965, 0.25] : S[0][5] === 2 ? [0.035, 0.25] : S[0][5] === 3 ? [0.5, f.wall === 'ground' ? -1 : 0.465] : [0.5, 0.035]; }
/* handles of the one last touched: [x, y] shares: t turns it and says how strong, w how wide */
function fsKnob(r) {
  const f = r.f, p = fsPick(r), z = fsPx(r); if (p[0] === 'd') { const o = fsOut(f)[p[1]]; if (!o) return []; const q = Math.max(o[3] / 2, 20 * z) * 0.7071; return [['w', o[0] + q, o[1] - q]]; }
  const o = fsSrc(f)[p[1]]; if (!o) return []; const t = o[2] * Math.PI / 180, d = 26 * z + 0.02 + 0.05 * o[3], c = Math.cos(t), s = Math.sin(t), q = Math.max(o[4] / 2, 20 * z), K = [['t', o[0] + c * d, o[1] + s * d]]; if (!o[5]) K.push(['w', o[0] - s * q, o[1] + c * q]); return K;
}
/* the symbols: thin quiet ink over a light edge, as drawn by hand. For the still too, so colours carry their own strength */
function fsInk(c, a, col, w, path) { for (const p of [1, 0]) { c.strokeStyle = p ? 'rgba(255,255,255,' + (0.75 * a).toFixed(2) + ')' : 'rgba(' + col + ',' + a.toFixed(2) + ')'; c.lineWidth = p ? w + 2.4 : w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); path(); c.stroke(); } }
function fsCurve(c, P) { P.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); }
const fsBend = (x0, y0, x1, y1, b) => { const L = Math.hypot(x1 - x0, y1 - y0) || 1, A = []; for (let i = 0; i <= 8; i++) { const t = i / 8, q = Math.sin(t * Math.PI) * b; A.push([x0 + (x1 - x0) * t - (y1 - y0) / L * q, y0 + (y1 - y0) * t + (x1 - x0) / L * q]); } return A; };
function fsNozzle(c, w, o, air, spin, a, col, k) {
  c.save(); c.translate(o[0] * w, o[1] * w); c.rotate(o[2] * Math.PI / 180); const m = Math.max(o[4] * w / 2, 7 * k), B = Math.max(15 * k, Math.min(m * 1.25, 30 * k)), l = 1.9 * k;
  if (air) { /* a fan seen half from the side: its ring, the blades that turn in it, the motor behind */
    const e = 0.3, ring = (q, dx) => { const A = []; for (let i = 0; i <= 36; i++) { const t = i * 0.1775, z = q * (1 + 0.012 * Math.sin(3 * t + 0.6)); A.push([dx + z * e * Math.cos(t), z * Math.sin(t)]); } return A; }, d = -m * e - 0.5 * k, hb = Math.min(m * 0.34, 8 * k);
    fsInk(c, a, col, l * 0.9, () => fsCurve(c, fsBend(d - 1 * k, -hb, d - 9 * k, -hb * 0.62, -1.2 * k).concat(fsBend(d - 9 * k, hb * 0.62, d - 1 * k, hb, -1.2 * k))));
    fsInk(c, a * 0.78, col, l * 0.75, () => { for (let i = 0; i < 3; i++) { const b = spin + i * 2.0944, A = []; for (let j = 0; j <= 10; j++) { const t = j / 10, q = m * 0.86 * Math.sin(t * Math.PI * 0.94 + 0.03), z = b + (t - 0.5) * 1.05; A.push([q * Math.cos(z) * e, q * Math.sin(z)]); } fsCurve(c, A); } });
    fsInk(c, a, col, l, () => fsCurve(c, ring(m, 0))); c.fillStyle = 'rgba(' + col + ',' + a.toFixed(2) + ')'; c.beginPath(); c.arc(0, 0, 2.2 * k, 0, 6.3); c.fill();
  } else { /* a spout: a pipe that opens to the mouth, with its lip */
    const n = m * 0.62, T = o[5] ? Math.min(B, 0.026 * w) : B, f = -T * 0.42; fsInk(c, a, col, l, () => { for (const g of [-1, 1]) { fsCurve(c, [[-T, g * n], [f, g * n * 1.02]].concat(fsBend(f, g * n * 1.02, 0, g * m, -g * 0.8 * k))); fsCurve(c, [[0, g * m], [3.6 * k, g * (m + 0.8 * k)]]); } fsCurve(c, fsBend(-T, -n, -T, n, 1.6 * k)); fsCurve(c, fsBend(f, -n, f, n, 1.6 * k)); });
    fsInk(c, a * 0.7, col, l * 0.7, () => { for (const y of [-0.42, 0, 0.42]) fsCurve(c, [[2 * k, y * m], [(6 + 2 * Math.cos(spin * 2 + y * 3)) * k, y * m]]); });
  }
  c.restore();
}
function fsDrain(c, w, o, spin, a, col, k) {
  const x = o[0] * w, y = o[1] * w, m = Math.max(o[3] * w / 2, 8 * k); fsInk(c, a, col, 1.9 * k, () => { const A = []; for (let i = 0; i <= 40; i++) { const t = i * 0.1615, q = m * (1 + 0.018 * Math.sin(3 * t + 1)); A.push([x + q * Math.cos(t), y + q * Math.sin(t)]); } fsCurve(c, A); });
  fsInk(c, a * 0.75, col, 1.4 * k, () => { for (let j = 0; j < 3; j++) { const A = []; for (let i = 0; i <= 12; i++) { const t = i / 12, q = m * (0.8 - 0.62 * t), b = spin + j * 2.094 + t * 1.9; A.push([x + q * Math.cos(b), y + q * Math.sin(b)]); } fsCurve(c, A); } }); c.fillStyle = 'rgba(' + col + ',' + a.toFixed(2) + ')'; c.beginPath(); c.arc(x, y, 1.9 * k, 0, 6.3); c.fill();
}
const FS_C = '74,86,104', FS_P = '47,75,184';
/* still: in the picture other versions show; k: larger where the page is shown small */
function fsDraw(c, w, h, r, still) {
  if (!fsOn() || r.f.k !== 'flow') return; const f = r.f, own = fsOwn(f), look = still || S.present || S.show, on = !look && fsShown(r), k = still ? 1 : Math.min(2.2, Math.max(1, 0.72 * fsPx(r) * w)), spin = still ? 0.6 : (r.tot || 0) * 0.012, p = fsPick(r), air = f.fl === 'air'; if (look && !own) return;
  const a0 = still ? 0.7 : on ? (r.paper ? 0.95 : 0.7) : own ? 0.5 : 0.26; if (r.kf !== fsWord(f)) r.kf = fsWord(f);
  fsSrc(f).forEach((o, i) => { if (r.srcOut && p[0] === 's' && p[1] === i) return; const pick = on && own && p[0] === 's' && p[1] === i; fsNozzle(c, w, o[5] ? [o[0], o[1], o[2], o[3], 0.09, o[5]] : o, air, spin * (1 + 1.5 * o[3]), a0, pick ? FS_P : FS_C, k); });
  fsOut(f).forEach((o, i) => { if (r.srcOut && p[0] === 'd' && p[1] === i) return; fsDrain(c, w, o, spin * o[2], a0, on && p[0] === 'd' && p[1] === i ? FS_P : FS_C, k); });
  { const q = still ? null : fsAway(f); if (q && q[1] > 0 && !look) fsDrain(c, w, [q[0], q[1], 1, 0.034], 0.4, a0 * 0.8, FS_C, k); }
  if (on && r.on && !r.srcOut) for (const [n, x, y] of fsKnob(r)) { const o = p[0] === 's' ? fsSrc(f)[p[1]] : fsOut(f)[p[1]]; if (n === 't') { c.setLineDash([4 * k, 4 * k]); fsInk(c, 0.7, FS_P, 1.4 * k, () => fsCurve(c, [[o[0] * w, o[1] * w], [x * w, y * w]])); c.setLineDash([]); } for (const [z, col] of [[7.5, '#FFFFFF'], [5.6, '#2F4BB8']]) { c.fillStyle = col; c.beginPath(); c.arc(x * w, y * w, z * k * (n === 'w' ? 0.8 : 1), 0, 6.3); c.fill(); } }
  /* shut in: said where it is */
  if (r.no && !still) { let i = 0, at = null; for (const o of fsSrc(f)) { if (o[5] ? r.no & 16 : r.no & (1 << i)) at = o; if (!o[5]) i++; } if (at) flText(c, 'ไม่มีทางออก เว้นช่องหรือเพิ่มช่องออก', Math.max(150 * k, Math.min(w - 150 * k, at[0] * w)), Math.max(24, Math.min(h - 12, at[1] * w + (at[1] < 0.35 ? 44 : -34) * k)), { a: 'center', z: 16 * Math.min(1.5, k), b: 1, c: FL_W }); }
}

/* ---------- a finger or the mouse on them ---------- */
/* what is there: ['t' | 'w'] a handle, ['s' | 'd', number] a source or outlet, ['a'] the outlet of the ordinary wind */
function fsHit(r, x, y, touch) {
  if (!fsOn() || r.f.k !== 'flow') return null; const f = r.f, z = fsPx(r), m = (touch ? 22 : 11) * z; if (r.on) for (const [n, a, b] of fsKnob(r)) if (Math.hypot(x - a, y - b) < m) return [n]; let best = null, d = 1; const near = (q, a, b, s) => { const e = Math.hypot(x - a, y - b) - s; if (e < d) { d = e; best = q; } };
  fsOut(f).forEach((o, i) => near(['d', i], o[0], o[1], Math.max(o[3] / 2, m * 0.8))); fsSrc(f).forEach((o, i) => { const t = o[2] * Math.PI / 180, q = Math.min(0.022, 18 * z); near(['s', i], o[0] - Math.cos(t) * q, o[1] - Math.sin(t) * q, Math.max(o[5] ? 0.03 : Math.min(o[4] / 2, 0.06), m * 0.9)); });
  { const q = fsAway(f); if (q && q[1] > 0) near(['a'], q[0], q[1], m * 0.9); } return best && d < 0 ? best : null;
}
/* starts the drag: { mv, end } for flHands, one step of undo when let go */
function fsGrab(r, hit, x, y) {
  const f = r.f, z = fsPx(r); r.dirty = true; let out = false; const live = () => { r.dirty = true; r.dragT = performance.now(); if (r.fsSay) r.fsSay(); };
  const end = () => { const p = r.sp; r.srcOut = false; r.grab = null; if (out && p) { const A = p[0] === 's' ? f.so : f.ou; if (A) { A.splice(p[1], 1); if (p[0] === 'd' && !A.length) delete f.ou; r.sp = null; } } r.srcTap = true; flSave(r); live(); flShow(r, true); };
  if (hit[0] === 't') { const p = fsPick(r); r.sp = p; f.so = f.so || fsSrc(f); const o = f.so[p[1]]; return { mv(u, v) { const a = u - o[0], b = v - o[1], d = Math.hypot(a, b), t = o[2] * Math.PI / 180; if (!o[5] && d > 6 * z) { let q = Math.atan2(b, a) * 180 / Math.PI; const n = Math.round(q / 45) * 45; if (Math.abs(q - n) < 4) q = n; o[2] = fsWrap(+q.toFixed(1)); } const L = o[5] ? a * Math.cos(t) + b * Math.sin(t) : d; o[3] = +Math.max(0.2, Math.min(2.5, (L - 26 * z - 0.02) / 0.05)).toFixed(2); if (Math.abs(o[3] - 1) < 0.07) o[3] = 1; live(); }, end }; }
  if (hit[0] === 'w') { const p = fsPick(r); r.sp = p; if (p[0] === 'd') { const o = f.ou[p[1]]; return { mv(u, v) { o[3] = +Math.max(0.03, Math.min(0.3, 2 * Math.hypot(u - o[0], v - o[1]))).toFixed(3); live(); }, end }; } f.so = f.so || fsSrc(f); const o = f.so[p[1]]; return { mv(u, v) { const t = o[2] * Math.PI / 180; o[4] = +Math.max(0.04, Math.min(0.4, 2 * Math.abs((v - o[1]) * Math.cos(t) - (u - o[0]) * Math.sin(t)))).toFixed(3); live(); }, end }; }
  /* the outlet of the ordinary wind is ours once it is well inside; let go near the side it is as before */
  if (hit[0] === 'a') { const q = fsAway(f), dx = x - q[0], dy = y - q[1], w = f.wall === 'pipe' ? 0.12 : 0.07; return { mv(u, v) { const a = u - dx, b = v - dy; if (Math.hypot(a - q[0], b - q[1]) < 0.035) { delete f.ou; r.sp = null; } else { f.ou = [[+Math.max(0, Math.min(1, a)).toFixed(4), +Math.max(0, Math.min(0.5, b)).toFixed(4), 1, w]]; r.sp = ['d', 0]; } out = a < -0.03 || a > 1.03 || b < -0.03 || b > 0.53; r.srcOut = out && !!f.ou; live(); }, end }; }
  r.sp = hit.slice(); const A = hit[0] === 's' ? (f.so = f.so || fsSrc(f)) : f.ou, o = A[hit[1]], dx = x - o[0], dy = y - o[1]; let gone = false; r.grab = hit[0] === 's' ? { o, x, y } : null;
  return { mv(u, v) {
    if (r.grab) { r.grab.x = u; r.grab.y = v; if (r.grab.turn) r.grab.turn(); } if (!gone && Math.hypot(u - x, v - y) < 5 * z) return; gone = true; const a = u - dx, b = v - dy; out = a < -0.045 || a > 1.045 || b < -0.045 || b > 0.545; r.srcOut = out;
    if (hit[0] === 's') {
      /* brought to an edge the wind comes over all of it; it takes a little more to pull it off again */
      const D = [9, a, 1 - a, b, 0.5 - b], ok = (e) => fsFree(f.wall, e) && !A.some((q) => q !== o && q[5] === e), e = [1, 2, 3, 4].filter((e) => ok(e) && D[e] < (o[5] === e ? 0.075 : 0.045)).sort((p, q) => D[p] - D[q])[0] || 0;
      if (e) { o[5] = e; [o[0], o[1], o[2]] = FS_AT[e]; live(); return; } if (o[5]) { o[5] = 0; o[4] = 0.1; }
    }
    o[0] = +Math.max(0, Math.min(1, a)).toFixed(4); o[1] = +Math.max(0, Math.min(0.5, b)).toFixed(4); live();
  }, end };
}
/* a second finger while a source is held: it turns with the two */
function fsTwist(cv, r, e) {
  const g = r.grab, rc = cv.getBoundingClientRect(), at = (v) => [(v.clientX - rc.left) / rc.width, (v.clientY - rc.top) / rc.width]; let p = at(e), a0 = Math.atan2(p[1] - g.y, p[0] - g.x) * 180 / Math.PI; const t0 = g.o[2], id = e.pointerId; e.preventDefault(); e.stopPropagation(); try { cv.setPointerCapture(id); } catch (err) { /* fine */ }
  g.turn = () => { if (g.o[5]) return; g.o[2] = fsWrap(+(t0 + Math.atan2(p[1] - g.y, p[0] - g.x) * 180 / Math.PI - a0).toFixed(1)); r.dirty = true; if (r.fsSay) r.fsSay(); };
  const go = (v) => { if (v.pointerId !== id) return; v.stopPropagation(); p = at(v); g.turn(); if (!r.playing) { const q = findItem(r.id); if (q) flPaint(q, r); } }, up = (v) => { if (v.pointerId !== id) return; v.stopPropagation(); g.turn = null; cv.removeEventListener('pointermove', go); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); }; cv.addEventListener('pointermove', go); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}

/* ---------- their controls, in the panel of the box ---------- */
/* a place that is free, turned to the middle or to what stands there */
function fsSpot(r, L) {
  const f = r.f, B = f.o.map((o) => [o[1], o[2] - (o[0] === 'bld' || o[0] === 'car' ? o[3] * 0.4 : 0), o[3] * 0.6]).concat(fsSrc(f).filter((q) => !q[5]).map((q) => [q[0], q[1], 0.08]), fsOut(f).map((q) => [q[0], q[1], 0.08])); if (r.inkN && r.mc) B.push([r.mc[0], r.mc[1], 0.16]);
  const free = (p) => Math.min(1, ...B.map((b) => Math.hypot(p[0] - b[0], p[1] - b[1]) - b[2])); return L.find((p) => free(p) > 0.06 && !(r.mask && flSolid(r, p[0], p[1]))) || L.slice().sort((p, q) => free(q) - free(p))[0];
}
function fsAdd(r, k) {
  flSave(r, (g) => {
    if (k === 's') { g.so = g.so || fsSrc(g); if (g.so.length >= FS_MAX) return; const p = fsSpot(r, [[0.62, 0.42], [0.62, 0.08], [0.85, 0.25], [0.36, 0.42], [0.36, 0.08], [0.85, 0.42], [0.15, 0.1]]), m = g.o[0] ? [g.o[0][1], g.o[0][2] - (g.o[0][0] === 'bld' ? g.o[0][3] * 0.5 : 0)] : r.inkN && r.mc ? r.mc : [0.5, 0.25]; g.so.push([p[0], p[1], Math.round(Math.atan2(m[1] - p[1], m[0] - p[0]) * 36 / Math.PI) * 5, 1, 0.1, 0]); r.sp = ['s', g.so.length - 1]; }
    else { g.ou = g.ou || []; if (g.ou.length >= FS_MAX) return; const p = fsSpot(r, [[0.72, 0.25], [0.72, 0.4], [0.72, 0.1], [0.5, 0.4], [0.5, 0.1], [0.88, 0.25]]); g.ou.push([p[0], p[1], 1, g.wall === 'pipe' ? 0.12 : 0.07]); r.sp = ['d', g.ou.length - 1]; }
  });
}
function fsRows(r, line, cap) {
  if (!fsOn()) return; const word = (k) => FS_W[k][fsWord(r.f)], n1 = cap(''), n2 = cap(''), a1 = flEl('button', 'chip'), a2 = flEl('button', 'chip', 'เพิ่มช่องออก'), nm = cap(''), rm = flEl('button', 'chip', 'เอาอันนี้ออก'), bk = flEl('button', 'chip'), P = (g) => { const p = fsPick(r); return p[0] === 's' ? fsSrc(g)[p[1]] : fsOut(g)[p[1]]; }, S1 = () => fsPick(r)[0] === 's', edit = (g, fn) => { if (S1()) g.so = g.so || fsSrc(g); const o = P(g); if (o) fn(o); };
  a1.dataset.fs = 'src'; a2.dataset.fs = 'out'; bk.dataset.fs = 'back'; const go = (b, fn) => { b.onclick = () => { r.touch = performance.now(); fn(); r.dirty = true; flKick(); }; }; go(a1, () => fsAdd(r, 's')); go(a2, () => fsAdd(r, 'd')); go(bk, () => { r.sp = null; flSave(r, (g) => { delete g.so; delete g.ou; }); });
  go(rm, () => { const p = fsPick(r); flSave(r, (g) => { if (p[0] === 's') { g.so = g.so || fsSrc(g); g.so.splice(p[1], 1); } else { g.ou.splice(p[1], 1); if (!g.ou.length) delete g.ou; } }); r.sp = null; });
  const st = flSlide(r, 'ความแรง', { lo: 0.2, hi: 2.5, d: 0.1, get: (g) => { const o = P(g); return o ? o[S1() ? 3 : 2] : 1; }, set: (g, v) => edit(g, (o) => { o[S1() ? 3 : 2] = +v.toFixed(2); }), show: (v, g) => (S1() ? flSpeed(v * g.U) : flX(v)) });
  const wd = flSlide(r, 'กว้าง', { lo: 0.03, hi: 0.4, d: 0.01, get: (g) => { const o = P(g); return o ? o[S1() ? 4 : 3] : 0.1; }, set: (g, v) => edit(g, (o) => { o[S1() ? 4 : 3] = S1() ? Math.max(0.04, +v.toFixed(3)) : Math.min(0.3, +v.toFixed(3)); }), show: (v, g) => flLen(v * g.w), no: (g) => { const o = P(g); return !o || (S1() && o[5] > 0); } });
  const an = flSlide(r, 'ทิศทาง', { lo: -180, hi: 180, d: 5, get: (g) => { const o = P(g); return o && S1() ? -o[2] : 0; }, set: (g, v) => edit(g, (o) => { if (!o[5]) o[2] = fsWrap(-v); }), show: (v) => Math.round(v) + '°', no: (g) => { const o = P(g); return !o || !S1() || o[5] > 0; } });
  line(n1, a1, n2, a2); const l2 = line(nm, st, wd, an, rm, bk);
  r.fsSay = () => { const f = r.f, s = fsSrc(f).length, d = fsOut(f).length, p = fsPick(r); n1.textContent = word('src') + FL_NB + s; n2.textContent = 'ช่องออก' + FL_NB + d; a1.textContent = word('add'); a1.disabled = s >= FS_MAX; a2.disabled = d >= FS_MAX; bk.textContent = word('back'); l2.hidden = !fsOwn(f); nm.textContent = (p[0] === 's' ? word('nth') : 'ช่องออกที่') + FL_NB + (p[1] + 1); };
  r.sync.push(r.fsSay);
}

/* ---------- writing in a stream is not in its way (inkwords.js decides, switch "inkwords") ----------
   it.fluid.iw = { w: [ids], d: [ids] } what somebody said a line is; versions before this drop it and take every line for an obstacle.
   A line that has just come: a plain drawing (large, or closed) stands in the stream at once, as before. A small one waits until no
   other line has come for 1.2 s and the pen is up, then it is judged together with what it belongs to: a letter never disturbs the stream */
const FI_REST = 1200, FI_MAX = 400, fiOn = () => flagOn('inkwords');
function fiClean(f, o) { const q = f.iw; if (!q || typeof q !== 'object') return; const ids = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string' && /^[\w-]{1,48}$/.test(x)))].slice(-FI_MAX) : []), d = ids(q.d), w = ids(q.w).filter((x) => !d.includes(x)); if (w.length || d.length) o.iw = { w, d }; }
const fiLines = (it) => allStrokes().map((q) => q.s).filter((s) => s.on === it.id && s.k !== 'h' && s.p && s.p.length >= 3);
const FI = new Map(), FIR = { pid: '', set: null, t: -1e9 };
/* the lines of this box that are not in the stream */
function fiOut(it) {
  if (!fiOn()) return null; const L = fiLines(it), mk = it.fluid && it.fluid.iw, rd = FIR.pid === S.pid ? FIR.set : null, sig = L.map((s) => s.id + s.p.length + '.' + s.p[0] + '.' + s.p[1]).join() + (mk ? JSON.stringify(mk) : '') + (rd ? rd.size : ''), c = FI.get(it.id), t = Date.now();
  if (c && c.sig === sig && !c.wait) return c.out; const known = c && c.known, fresh = known ? L.filter((s) => !known.has(s.id)) : [];
  if (c && c.sig !== sig && fresh.some((s) => !c.seen.has(s.id))) c.t = t;
  const busy = c && fresh.length && S.tool !== 'eraser' && (S.penDown > 0 || t - c.t < FI_REST); if (busy && c.sig === sig) return c.out;
  const W = inkWords(L, { mark: mk, read: rd }); let out = W.words; if (!W.sure) fiRead();
  if (busy) { out = new Set(L.filter((s) => (known.has(s.id) ? c.out.has(s.id) : !W.plain.has(s.id))).map((s) => s.id)); FI.set(it.id, { sig, out, wait: true, t: c.t, known, seen: new Set(L.map((s) => s.id)) }); return out; }
  const all = new Set(L.map((s) => s.id)); if (FI.size > 60) FI.clear(); FI.set(it.id, { sig, out, wait: false, t: c ? c.t : 0, known: all, seen: all }); return out;
}
/* handwriting of this page that was read before (inkcache): evidence at hand, nothing is sent and nothing waits for it */
async function fiRead() {
  if (Date.now() - FIR.t < 15000 && FIR.pid === S.pid) return; FIR.t = Date.now(); if (FIR.pid !== S.pid) FIR.set = null; const pid = FIR.pid = S.pid;
  try { if (!inkOn() || typeof ikIndex !== 'function') return; const set = new Set(); for (const k of ((await ikIndex()).get(pid) || []).filter((x) => x[0] === 'i').slice(0, 30)) { const m = await ikAt(pid, k); if (m) for (const i of m.ids) set.add(i); } if (set.size && FIR.pid === pid) { FIR.set = set; flKick(); } } catch (e) { /* nothing read */ }
}
/* ----- a wrong guess, put right: a tap on a line while the buttons are out ----- */
function fiHit(r, e) {
  const it = findItem(r.id); if (!it || r.f.k !== 'flow' || !fiOn()) return null; const p = toLogical(e.clientX, e.clientY), m = (e.pointerType === 'touch' ? 16 : 9) / Math.max(0.05, S.base * S.zoom); let b = null, d = m;
  const L = fiLines(it); for (const s of L) { const P = []; for (let i = 0; i < s.p.length; i += 3) P.push([s.p[i] / 10, s.p[i + 1] / 10]); const q = iwDist([p], P, 0); if (q <= d) { d = q; b = s.id; } } if (!b) return null;
  const g = inkWords(L, { mark: it.fluid.iw, read: FIR.pid === S.pid ? FIR.set : null }).groups.find((q) => q.ids.includes(b)); return g ? { ids: g.ids, k: g.k } : null;
}
function fiPick(r, g) { r.inkP = g; r.dirty = true; if (r.inkC) r.inkC(); const it = findItem(r.id); if (it && !r.playing && r.cv && r.cv.isConnected) flPaint(it, r); }
function fiChip(r) {
  const b = flEl('button', 'chip'); b.dataset.s = 'ink'; r.inkC = () => { const g = r.inkP; b.hidden = !g; if (g) b.textContent = g.k === 'w' ? 'ให้เส้นนี้กั้นกระแส' : 'เป็นตัวหนังสือ ไม่กั้นกระแส'; }; r.sync.push(r.inkC); r.inkC();
  b.onclick = () => { const g = r.inkP; if (!g) return; r.touch = performance.now(); const to = g.k === 'w' ? 'd' : 'w'; flSave(r, (f) => { const q = f.iw || { w: [], d: [] }, no = (a) => a.filter((x) => !g.ids.includes(x)); f.iw = { w: no(q.w), d: no(q.d) }; f.iw[to] = f.iw[to].concat(g.ids); }); fiPick(r, { ids: g.ids, k: to }); flWake(r); }; return b;
}
/* the line the button speaks of */
function fiDraw(c, w, r) {
  const g = r.inkP, it = r.on && g && findItem(r.id), b = it && flBox(it, r); if (!b) return; const L = fiLines(it).filter((s) => g.ids.includes(s.id)); if (!L.length) return; let B = [1e9, 1e9, -1e9, -1e9]; for (const s of L) { const q = sbox(s); B = [Math.min(B[0], q[0]), Math.min(B[1], q[1]), Math.max(B[2], q[2]), Math.max(B[3], q[3])]; }
  const k = w / b.w, x = (B[0] - b.x - 6) * k, y = (B[1] - b.y - 6) * k, u = (B[2] - B[0] + 12) * k, v = (B[3] - B[1] + 12) * k; c.save(); c.setLineDash([6 * k, 5 * k]); for (const [z, col] of [[4, 'rgba(255,255,255,0.9)'], [2, '#2F4BB8']]) { c.lineWidth = z * k; c.strokeStyle = col; c.strokeRect(x, y, u, v); } c.restore();
}
/* what was circled together: the drawing makes the size, the words come along beside it, never smaller than can be read */
function fiSplit(st) { if (!fiOn()) return null; const W = inkWords(st, { read: FIR.pid === S.pid ? FIR.set : null }), d = st.filter((s) => !W.words.has(s.id)); return d.length && d.length < st.length ? { d, w: st.filter((s) => W.words.has(s.id)), groups: W.groups.filter((g) => g.k === 'w') } : null; }
/* where each word goes when the drawing grows by k about its middle m to the middle o (all in page units): larger or smaller by its own
   measure about the point of it nearest to the drawing, so it stays on its side; kept inside the picture B. A leader goes with the drawing */
function fiPlaces(sp, k, m, o, B) {
  const R = new Map(); for (const g of sp.groups) {
    const [a, b, c, d] = g.b, hs = g.ids.map((i) => { const q = sbox(sp.w.find((s) => s.id === i)); return q[3] - q[1]; }).sort((x, y) => x - y), h = Math.max(6, hs[Math.floor(hs.length * 0.6)] || 6); let z = g.lead ? k : Math.max(Math.min(17 / h, 1.4), Math.min(k, Math.max(1, 34 / h))); z = Math.min(z, 0.5 * (B[2] - B[0]) / Math.max(1, c - a)); const n = [clamp(m[0], a, c), clamp(m[1], b, d)], t = [o[0] + (n[0] - m[0]) * k, o[1] + (n[1] - m[1]) * k]; let x = 0, y = 0;
    if (!g.lead) { const l = t[0] + (a - n[0]) * z, r = t[0] + (c - n[0]) * z, u = t[1] + (b - n[1]) * z, v = t[1] + (d - n[1]) * z; x = l < B[0] ? B[0] - l : r > B[2] ? B[2] - r : 0; y = u < B[1] ? B[1] - u : v > B[3] ? B[3] - v : 0; } for (const i of g.ids) R.set(i, (px, py) => [t[0] + (px - n[0]) * z + x, t[1] + (py - n[1]) * z + y, z]);
  } return R;
}

/* ---------- moving fluids in three dimensions, the computation (task 9.11, session 2). fl3Core() is one self-contained function on
   purpose, like flCore() of fluidcore.js: the view starts it in a worker of its own (from its text); without workers it runs a slice
   at a time in the page, and tests/t_fluid3phys.js runs it alone, stepping the time itself.

   Method: lattice Boltzmann, D3Q19. Central moments (De Rosis 2017): the shear moments are relaxed with the viscosity, all others at
   once to equilibrium, which stays stable at low viscosity on coarse grids. A small eddy viscosity (Smagorinsky, Cs up to 0.12)
   stands for eddies smaller than a cell; it fades out where the grid itself carries the viscosity (cell Reynolds number under 8),
   so laminar flow is not made thicker. Curved surfaces: the wall is met where it really is between two nodes (Bouzidi, Firdaouss,
   Lallemand 2001), also a sheet thinner than a cell (the edge of a wing). Force: momentum exchange at the surface.
   One copy of the flow is kept: each step writes it two layers up or down in the same memory (Pohl et al. 2003).

   Box: x downstream, y up, z sideways; 2 : 1 : 1. Node i lies at (i + 0.5) / nx of the length; walls lie half a cell outside the first
   and last node. Inlet at x = 0, soft outlet, smooth sides; floor: a ground the fluid sticks to. Lattice units: dx = dt = 1,
   cs2 = 1/3, density about 1.

   What the numbers are worth. Speeds, pressures and the shape of the wake are those of the grid: good for seeing how a fluid moves
   round a thing. A force as a number is another matter. Only a sphere was compared with published values (Re 20 to 150, diameter a
   tenth to a fifth of the box, 64 to 96 cells long, at most 16 for the Reynolds number of a cell): its drag divided by fl3Free(), which takes out the
   walls near it, is within a tenth of them (tests/t_fluid3phys.js; fifty more
   places and sizes at random: within 7 percent, the unluckiest place found 8). fl3Free is one constant fitted to those runs, not a law. A
   cylinder across the box came out 25 to 65 percent high, unevenly, because the box is too narrow for it; wings have the right sign
   and order of lift, no more; at higher speeds the thin layer at the surface is finer than the grid. There fl3Sure() says no, and
   nothing but arrows and "more" or "less" may be shown ---------- */
function fl3Core() {
  'use strict';
  const CX = [0, 1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0], CY = [0, 0, 0, 1, -1, 0, 0, 1, -1, -1, 1, 0, 0, 0, 0, 1, -1, 1, -1], CZ = [0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, 1, -1, -1, 1, 1, -1, -1, 1];
  const Q = 19, OP = CX.map((c, i) => (i ? (i & 1 ? i + 1 : i - 1) : 0)), WT = CX.map((c, i) => (i ? (i < 7 ? 1 / 18 : 1 / 36) : 1 / 3));
  const find = (x, y, z) => CX.findIndex((c, i) => c === x && CY[i] === y && CZ[i] === z), MY = CX.map((c, i) => find(c, -CY[i], CZ[i])), MZ = CX.map((c, i) => find(c, CY[i], -CZ[i]));
  const CS2 = 0.12 * 0.12, UMAX = 0.36, HEAD = 65536;
  const feq = (i, r, u, v, w) => { const c = 3 * (CX[i] * u + CY[i] * v + CZ[i] * w); return WT[i] * r * (1 + c + 0.5 * c * c - 1.5 * (u * u + v * v + w * w)); };

  /* the inner loops as WebAssembly (tools/fluid3k.c, written here by tools/fluid3k.py); null: the JavaScript ones below run */
  const K_SIMD = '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DQAgASB6SSB7IAZJcQ0AIAEgfEkgfSAGSXENACABIH5JIH8gBklxDQAgASAISSACIAZJcQ0AIAEggAFJIIEBIAZJcQ0AIFNBAEgiAA0AIAEgcEkgcSAGSXENACAADQAgASBgSSBhIAZJcQ0AIAANACACIHZJIHcgCElxDQAgAA0AIAIgZkkgZyAISXENACAADQAgAiBXaiEAIAEgWGohCCBWIQsglQEhBgNAIAIgBv0AAgAgBiAJaiINIAlqIg8gCWoiESAJaiITIAlqIhUgCWoiFyAJaiIZIAlqIhsgCWoiHSAJaiIfIAlqIiEgCWoiIyAJaiIlIAlqIicgCWoiKSAJaiKWASAJaiKXASAJav0AAgAimAEglwH9AAIAIpkBIJYB/QACACKaASAp/QACACKbASAn/QACACKcASAl/QACACKdASAj/QACACKeASAh/QACACKfASAf/QACACKgASAd/QACACKhASAb/QACACKiASAZ/QACACKjASAX/QACACKkASAV/QACACKlASAT/QACACKmASAR/QACACKnASAP/QACACKoASAN/QACACKpAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kAf3kASKqAf0Mq6qqPquqqj6rqqo+q6qqPv3mAf0Mq6qqvquqqr6rqqq+q6qqvv3kAf0LAgAgAUEgaiClASCfASCeAf3lASKeASCbASCaAf3lASKbAf3kAf3kASCkASCdASCcAf3lASKaASCZASCYAf3lASKcAf3kAf3kAf3lAf0MAACAPwAAgD8AAIA/AACAPyCqAf3nASKYAf3mASKZASCpASChASCgAf3lASKdASCjASCiAf3lASKfAf3kASCeAf3kASCaAf3kAf3kASCoAf3lASCYAf3mASKaAf0NCAkKCxwdHh8AAQIDDA0ODyCnASCfASCdAf3lASCbAf3kASCcAf3kAf3kASCmAf3lASCYAf3mASKYAf0NAAECAwQFBgccHR4fDA0OD/0LAgAgAUEQaiCYASCZAf0NBAUGBxQVFhcAAQIDCAkKCyCaAf0NAAECAwQFBgcYGRobDA0OD/0LAgAgASCaASCYAf0NAAECAxAREhMAAQIDBAUGByCZAf0NAAECAwQFBgcQERITDA0OD/0LAgAgAUEwaiEBIAJBEGohAiAGQRBqIQYgC0F8aiILDQALIFYhBiAIIQEgACECIFYgA0YNAgwBCyABIQggAiEAQQAhBgsgAyAGayEBIIMBIAZBAnQilgFqIQYghAEglgFqIQIghQEglgFqIQsghgEglgFqIQ0ghwEglgFqIQ8giAEglgFqIREgiQEglgFqIRMgigEglgFqIRUgiwEglgFqIRcgjAEglgFqIRkgjQEglgFqIRsgjgEglgFqIR0gjwEglgFqIR8gkAEglgFqISEgkQEglgFqISMgkgEglgFqISUgkwEglgFqIScglAEglgFqISkglQEglgFqIZYBA0AgCEEIaiAbIAdqKgIAIqsBIB0gB2oqAgAirAGTIq0BICMgB2oqAgAirgEgJSAHaioCACKvAZMisAGSIA8gB2oqAgAisQGSIB8gB2oqAgAisgEgISAHaioCACKzAZMitAEgJyAHaioCACK1ASApIAdqKgIAIrYBkyK3AZIgESAHaioCACK4AZKTQwAAgD8glgEgB2oqAgAgtgEgtQEgrwEgrgEgswEgsgEgrAEgqwEgGSAHaioCACK5ASAXIAdqKgIAIroBIBUgB2oqAgAiuwEgEyAHaioCACK8ASC4ASCxASANIAdqKgIAIr0BIAsgB2oqAgAivgEgAiAHaioCACK/ASAGIAdqKgIAIsABkpKSkpKSkpKSkpKSkpKSkpKSIqwBlSKrAZQ4AgAgCEEEaiC+ASC8ASC7AZMirgEgugEguQGTIq8BkyCwAZIgtwGSkiC9AZMgqwGUOAIAIAggwAEgrwEgrgGSIK0BkiC0AZKSIL8BkyCrAZQ4AgAgACAHaiCsAUOrqqo+lEOrqqq+kjgCACAHQQRqIQcgCEEMaiEIIAFBf2oiAQ0ACyAAIAdqIQIgCCEBCyCDASBTaiGDASCEASBTaiGEASCFASBTaiGFASCGASBTaiGGASCHASBTaiGHASCIASBTaiGIASCJASBTaiGJASCKASBTaiGKASCLASBTaiGLASCMASBTaiGMASCNASBTaiGNASCOASBTaiGOASCPASBTaiGPASCQASBTaiGQASCRASBTaiGRASCSASBTaiGSASCTASBTaiGTASCUASBTaiGUASCVASBTaiGVASCCASAERyEHIIIBQQFqIYIBIAcNAAsgCiBVaiEKIAwgVWohDCAOIFVqIQ4gECBVaiEQIBIgVWohEiAUIFVqIRQgFiBVaiEWIBggVWohGCAaIFVqIRogHCBVaiEcIB4gVWohHiAgIFVqISAgIiBVaiEiICQgVWohJCAmIFVqISYgKCBVaiEoICogVWohKiArIFVqISsgWSBVaiFZIFpBAWohWiBbIAVHIQcgW0EBaiFbIAcNAAsLCw==';
  const K_PLAIN = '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';
  let KM = null, kind = 'js';
  const load = (k) => { try { const b = k === 'simd' ? K_SIMD : K_PLAIN, by = b ? Uint8Array.from(atob(b), (c) => c.charCodeAt(0)) : null; if (by && WebAssembly.validate(by)) { KM = new WebAssembly.Module(by); kind = k; return true; } } catch (e) { /* the next one */ } return false; };
  const use = (k) => { KM = null; kind = 'js'; if (typeof WebAssembly === 'object' && typeof atob === 'function') for (const n of ['simd', 'wasm']) if ((!k || k === n) && load(n)) break; return kind; };
  use();

  /* ---------- shapes. All lengths in shares of the length of the box ---------- */
  /* the outline of a wing (NACA 0012 with a closed edge) or of a gabled house, sizes 1 by 1 round the middle, y up, counterclockwise */
  const OUT = { house: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.1], [0, 0.5], [-0.5, 0.1]], wing: [] };
  { const a = [], b = []; for (let i = 0; i <= 28; i++) { const u = (1 - Math.cos(i * Math.PI / 28)) / 2, t = 0.6 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1036 * u * u * u * u); if (i) a.push([u - 0.5, -t]); if (i < 28) b.unshift([u - 0.5, t]); } OUT.wing = a.concat(b); }
  function poly(P, x, y, sx, sy) {
    let d = 1e18, s = 1;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const ax = P[i][0] * sx, ay = P[i][1] * sy, ex = P[j][0] * sx - ax, ey = P[j][1] * sy - ay, wx = x - ax, wy = y - ay, L = ex * ex + ey * ey, t = L ? Math.max(0, Math.min(1, (wx * ex + wy * ey) / L)) : 0, bx = wx - ex * t, by = wy - ey * t;
      d = Math.min(d, bx * bx + by * by); const p = y >= ay, q = y < ay + ey, c = ex * wy > ey * wx; if ((p && q && c) || (!p && !q && !c)) s = -s;
    }
    return s * Math.sqrt(d);
  }
  const both = (a, b) => Math.min(Math.max(a, b), 0) + Math.sqrt(Math.max(a, 0) * Math.max(a, 0) + Math.max(b, 0) * Math.max(b, 0));
  /* the distance to the surface, negative inside: exact for every shape, turned about z through its middle, nose (the side the stream meets) up */
  function sdf(o, x, y, z) {
    let X = x - o.x, Y = y - o.y; const Z = z - o.z;
    if (o.k === 'ball') return Math.sqrt(X * X + Y * Y + Z * Z) - o.a / 2;
    if (o.r) { const a = o.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), t = X * c - Y * s; Y = X * s + Y * c; X = t; }
    if (o.k === 'cyl') return both(Math.sqrt(X * X + Y * Y) - o.a / 2, Math.abs(Z) - o.c / 2);
    if (o.k === 'post') return both(Math.sqrt(X * X + Z * Z) - o.a / 2, Math.abs(Y) - o.b / 2);
    if (o.k === 'wing') return both(poly(OUT.wing, X, Y, o.a, o.a), Math.abs(Z) - o.c / 2);
    if (o.k === 'house') return both(poly(OUT.house, X, Y, o.a, o.b), Math.abs(Z) - o.c / 2);
    return both(both(Math.abs(X) - o.a / 2, Math.abs(Y) - o.b / 2), Math.abs(Z) - o.c / 2);
  }
  const round = (o) => (o.k === 'ball' ? o.a / 2 : Math.sqrt((o.k === 'cyl' ? 2 : 1) * o.a * o.a + (o.k === 'post' ? o.a * o.a : 0) + (o.k === 'cyl' || o.k === 'wing' ? 0 : (o.b || 0) * (o.b || 0)) + (o.k === 'post' ? 0 : (o.c || 0) * (o.c || 0))) / 2 + (o.k === 'wing' ? 0.01 * o.a : 0));

  /* ---------- a box of fluid ---------- */
  function make(o, old) {
    const nx = Math.max(16, Math.round(o.nx / 8) * 8), ny = o.ny || nx / 2, nz = o.nz || nx / 2, S = nx + 4, P = S * (ny + 2), N = P * (nz + 2), M = N + 2 * P, C = nx * ny * nz;
    const bytes = HEAD + 4 * (S + 4 * C + Q * M); let mem = null, ex = null, buf = null;
    if (old && old.bytes === bytes && old.kind === kind) { mem = old.mem; ex = old.ex; buf = old.buf; }
    else if (KM) try { mem = new WebAssembly.Memory({ initial: Math.ceil(bytes / 65536) }); ex = new WebAssembly.Instance(KM, { env: { memory: mem } }).exports; buf = mem.buffer; } catch (e) { mem = ex = buf = null; }
    if (!buf) buf = new ArrayBuffer(bytes);
    let off = HEAD; const arr = (n) => { const a = new Float32Array(buf, off, n); off += 4 * n; return a; };
    const s = { nx, ny, nz, S, P, N, M, C, bytes, kind, mem, ex, buf, u: o.u >= 0 ? o.u : 0.05, nu: o.nu || 0.01, floor: !!o.floor, tau: arr(S), v: arr(3 * C), p: arr(C), F: arr(Q * M), at: 0, solid: new Uint8Array(N), face: new Float64Array(4 * ny * nz), o: [],
      t: 0, ramp: 0, uc: 0, ri: 1, uo: 0, bad: 0, fx: 0, fy: 0, fz: 0 };
    shape(s, []); rest(s); if (!o.mask || !pour(s, o.mask)) shape(s, o.o || []); return s;
  }
  function rest(s) { for (let i = 0; i < Q; i++) s.F.fill(WT[i], i * s.M, (i + 1) * s.M); s.t = 0; s.ramp = 0; s.uc = s.u; s.ri = 1; s.uo = 0; }
  /* new shapes, also while it flows: nodes that come free start at rest with the density round them */
  function shape(s, list) {
    const { nx, ny, nz, S, P, N, M, F } = s, was = s.solid, now = new Uint8Array(N), h = 1 / nx, near = new Float32Array(N).fill(9), A = list.filter((o) => o && o.a > 0).map((o) => ({ o, R: round(o) })), W = ny * h, D = nz * h; s.o = list;
    /* the smooth sides are mirrors: a shape that touches one goes on behind it */
    const dist = (x, y, z) => { if (y < 0 && !s.floor) y = -y; else if (y > W) y = 2 * W - y; if (z < 0) z = -z; else if (z > D) z = 2 * D - z; let d = 9; for (const a of A) d = Math.min(d, sdf(a.o, x, y, z)); return d; };
    for (const { o, R } of A) {
      const cut = (c, n) => [Math.max(1, Math.floor((c - R) * nx - 1)), Math.min(n, Math.ceil((c + R) * nx + 2))], [x0, x1] = cut(o.x, nx), [y0, y1] = cut(o.y, ny), [z0, z1] = cut(o.z, nz);
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const n = z * P + y * S + x, d = sdf(o, (x - 0.5) * h, (y - 0.5) * h, (z - 0.5) * h); if (d < near[n]) near[n] = d; if (d <= 0.005 * h) now[n] = 1; }
    }
    /* behind a mirror: is the node solid there? */
    const mirror = (x, y, z) => { if (y < 1) { if (s.floor) return 0; y = 1; } return now[Math.max(1, Math.min(nz, z)) * P + Math.min(ny, y) * S + x]; };
    /* how far along its link i a node meets a surface, in shares of the link (9: not at all). Between two nodes of the fluid a sheet
       counts, seen from both sides, or the push would not add up; a surface only grazed there does not (steep), or it would hold back
       what slides along it */
    const len = CX.map((c, i) => Math.sqrt(c * c + CY[i] * CY[i] + CZ[i] * CZ[i]) * h);
    const trace = (x, y, z, i, steep) => {
      const l = len[i], d0 = dist((x - 0.5) * h, (y - 0.5) * h, (z - 0.5) * h); let t = d0;
      for (let k = 0; k < 40 && t <= l; k++) { const q = t / l, d = dist((x - 0.5 + CX[i] * q) * h, (y - 0.5 + CY[i] * q) * h, (z - 0.5 + CZ[i] * q) * h); if (d < 0.003 * h) return d0 < steep * t ? 9 : Math.max(0.001, q); t += Math.max(d, 0.002 * h); }
      return 9;
    };
    const L = [], Qs = [], hit = new Float32Array(Q), dead = [], skin = [];
    if (A.length) for (let z = 1; z <= nz; z++) for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++) {
      const n = z * P + y * S + x; if (now[n]) { dead.push(n); continue; } if (near[n] > 1.5 * h) continue;
      let any = false;
      for (let i = 1; i < Q; i++) {
        hit[i] = 9; if (near[n] > len[i]) continue; const X = x + CX[i], Y = y + CY[i], Z = z + CZ[i];
        if (mirror(X, Y, Z)) { const q = trace(x, y, z, i, 0); hit[i] = q > 1 ? 1 : q; } else { const q = trace(x, y, z, i, 0.35); hit[i] = q <= 1 && trace(X, Y, Z, OP[i], 0.35) <= 1 ? q : 9; }
        if (hit[i] <= 1) any = true;
      }
      if (!any) continue;
      for (let i = 1; i < Q; i++) {
        const o = OP[i], X = x - CX[i], Y = y - CY[i]; let q = hit[o]; if (q > 1 || X < 1 || X > nx || (s.floor && Y < 1)) continue;
        const X2 = x + CX[i], Y2 = y + CY[i], Z2 = z + CZ[i]; if (q < 0.5 && (hit[i] <= 1 || X2 < 1 || X2 > nx || Y2 < 1 || Y2 > ny || Z2 < 1 || Z2 > nz)) q = 0.5;
        L.push(n, i); Qs.push(q); const m = n - CX[i] - CY[i] * S - CZ[i] * P; if (now[m]) skin.push(m, n);
      }
    }
    const read = s.at, rho = (n) => { let r = 0; for (let i = 0; i < Q; i++) r += F[read + i * M + n]; return r; };
    for (let z = 1; z <= nz; z++) for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++) { const n = z * P + y * S + x; if (!was[n] || now[n]) continue;
      let r = 0, c = 0; for (let i = 1; i < Q; i++) { const X = x + CX[i], Y = y + CY[i], Z = z + CZ[i], m = Z * P + Y * S + X; if (X >= 1 && X <= nx && Y >= 1 && Y <= ny && Z >= 1 && Z <= nz && !was[m]) { r += rho(m); c++; } }
      r = c ? r / c : 1; for (let i = 0; i < Q; i++) F[read + i * M + n] = WT[i] * r; }
    s.solid = now; s.links = Int32Array.from(L); s.q = Float32Array.from(Qs); s.back = new Float32Array(Qs.length); s.dead = Int32Array.from(dead); s.skin = Int32Array.from(skin); still(s);
  }
  /* any thing at all, worked out beforehand (mtMask of matcore.js): { nx, ny, nz, solid, links, q, dead, skin }. It stays when a broken
     flow starts again; shapes given later take its place. Nodes that come free start at rest */
  function pour(s, m) {
    if (!m || m.nx !== s.nx || m.ny !== s.ny || m.nz !== s.nz || !m.solid || m.solid.length !== s.N || m.links.length !== 2 * m.q.length) return false;
    for (const n of s.dead || []) if (!m.solid[n]) for (let i = 0; i < Q; i++) s.F[s.at + i * s.M + n] = WT[i];
    s.o = []; s.solid = m.solid; s.links = m.links; s.q = m.q; s.back = new Float32Array(m.q.length); s.dead = m.dead; s.skin = m.skin; still(s); return true;
  }
  /* inside a shape nothing moves */
  function still(s) { for (const n of s.dead) for (let i = 0; i < Q; i++) s.F[s.at + i * s.M + n] = WT[i]; }

  /* the loops of tools/fluid3k.c in JavaScript */
  function collide(s, from, to, back, smag, keep) {
    const { nx, ny, nz, S, P, M, F, tau } = s, sh = to - from, w3 = 1 / 3, w9 = 1 / 9;
    const lim = (v) => (v > UMAX ? UMAX : v < -UMAX ? -UMAX : v);
    for (let l = 0; l < nz; l++) { const z = back ? nz - l : l + 1; for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++) {
      const n = from + z * P + y * S + x;
      const f0 = F[n], f1 = F[n + M - 1], f2 = F[n + 2 * M + 1], f3 = F[n + 3 * M - S], f4 = F[n + 4 * M + S], f5 = F[n + 5 * M - P], f6 = F[n + 6 * M + P];
      const f7 = F[n + 7 * M - 1 - S], f8 = F[n + 8 * M + 1 + S], f9 = F[n + 9 * M - 1 + S], f10 = F[n + 10 * M + 1 - S], f11 = F[n + 11 * M - 1 - P], f12 = F[n + 12 * M + 1 + P], f13 = F[n + 13 * M - 1 + P], f14 = F[n + 14 * M + 1 - P];
      const f15 = F[n + 15 * M - S - P], f16 = F[n + 16 * M + S + P], f17 = F[n + 17 * M - S + P], f18 = F[n + 18 * M + S - P];
      const a = f7 + f8, b = f9 + f10, c = f11 + f12, d = f13 + f14, e = f15 + f16, h = f17 + f18, da = f7 - f8, db = f9 - f10, dc = f11 - f12, dd = f13 - f14, de = f15 - f16, dh = f17 - f18;
      const ab = a + b, cd = c + d, eh = e + h, ax = f1 + f2, ay = f3 + f4, az = f5 + f6;
      let r = f0 + ax + ay + az + ab + cd + eh; if (r > 1.6) r = 1.6; else if (r < 0.5) r = 0.5;
      const u = lim((f1 - f2 + da + db + dc + dd) / r), v = lim((f3 - f4 + da - db + de + dh) / r), w = lim((f5 - f6 + dc - dd + de - dh) / r);
      const uu = u * u, vv = v * v, ww = w * w, ru = r * u, rv = r * v, rw = r * w;
      const w1 = ax + ab + cd, w2 = ay + ab + eh, wz = az + cd + eh, za = ru * v, zb = ru * w, zc = rv * w, n1 = w1 - r * uu, n2 = w2 - r * vv, n3 = wz - r * ww, tr = w3 * (n1 + n2 + n3), d1 = n1 - tr, d2 = n2 - tr, d3 = n3 - tr, e1 = a - b - za, e2 = c - d - zb, e3 = e - h - zc;
      const tt = tau[x], k = 1 - 2 / (tt + Math.sqrt(tt * tt + smag * Math.sqrt(d1 * d1 + d2 * d2 + d3 * d3 + 2 * (e1 * e1 + e2 * e2 + e3 * e3)) / r));
      const r3 = r * w3, r9 = r * w9, k2 = r3 + k * d2, k3 = r3 + k * d3, kxy = k * e1, kxz = k * e2, kyz = k * e3, m1 = r3 + k * d1 + r * uu, m2 = k2 + r * vv, m3 = k3 + r * ww;
      /* third moments: what they have over those of a smooth flow is kept by the share keep. The fourth is that of a flow in balance */
      const xA = keep * (da - db - 2 * u * ((a - b) - za) - v * w1), yA = keep * (da + db - 2 * v * ((a - b) - za) - u * w2), tA = xA + 2 * u * kxy + v * m1, sA = yA + 2 * v * kxy + u * m2, hA = r9 + uu * k2 + vv * m1 + 4 * u * v * kxy + 2 * (v * xA + u * yA), qA = kxy + za;
      const xB = keep * (dc - dd - 2 * u * ((c - d) - zb) - w * w1), yB = keep * (dc + dd - 2 * w * ((c - d) - zb) - u * wz), tB = xB + 2 * u * kxz + w * m1, sB = yB + 2 * w * kxz + u * m3, hB = r9 + uu * k3 + ww * m1 + 4 * u * w * kxz + 2 * (w * xB + u * yB), qB = kxz + zb;
      const xC = keep * (de - dh - 2 * v * ((e - h) - zc) - w * w2), yC = keep * (de + dh - 2 * w * ((e - h) - zc) - v * wz), tC = xC + 2 * v * kyz + w * m2, sC = yC + 2 * w * kyz + v * m3, hC = r9 + vv * k3 + ww * m2 + 4 * v * w * kyz + 2 * (w * xC + v * yC), qC = kyz + zc;
      const g = n + sh;
      F[g] = r - m1 - m2 - m3 + hA + hB + hC;
      const p1 = 0.5 * (m1 - hA - hB), j1 = 0.5 * (ru - sA - sB), p2 = 0.5 * (m2 - hA - hC), j2 = 0.5 * (rv - tA - sC), p3 = 0.5 * (m3 - hB - hC), j3 = 0.5 * (rw - tB - tC);
      F[g + M] = p1 + j1; F[g + 2 * M] = p1 - j1; F[g + 3 * M] = p2 + j2; F[g + 4 * M] = p2 - j2; F[g + 5 * M] = p3 + j3; F[g + 6 * M] = p3 - j3;
      const a1 = 0.25 * (hA + qA), a2 = 0.25 * (sA + tA), a3 = 0.25 * (hA - qA), a4 = 0.25 * (sA - tA); F[g + 7 * M] = a1 + a2; F[g + 8 * M] = a1 - a2; F[g + 9 * M] = a3 + a4; F[g + 10 * M] = a3 - a4;
      const b1 = 0.25 * (hB + qB), b2 = 0.25 * (sB + tB), b3 = 0.25 * (hB - qB), b4 = 0.25 * (sB - tB); F[g + 11 * M] = b1 + b2; F[g + 12 * M] = b1 - b2; F[g + 13 * M] = b3 + b4; F[g + 14 * M] = b3 - b4;
      const c1 = 0.25 * (hC + qC), c2 = 0.25 * (sC + tC), c3 = 0.25 * (hC - qC), c4 = 0.25 * (sC - tC); F[g + 15 * M] = c1 + c2; F[g + 16 * M] = c1 - c2; F[g + 17 * M] = c3 + c4; F[g + 18 * M] = c3 - c4;
    } }
  }
  const ip = [1, 7, 9, 11, 13], im = [2, 8, 10, 12, 14];
  /* density and speed of one node, in A */
  const A4 = new Float64Array(4);
  function node(F, n, M) {
    let r = 0, u = 0, v = 0, w = 0; for (let i = 0, k = n; i < Q; i++, k += M) { const a = F[k]; r += a; u += CX[i] * a; v += CY[i] * a; w += CZ[i] * a; }
    A4[0] = r; A4[1] = u / r; A4[2] = v / r; A4[3] = w / r;
  }
  function step(s) {
    const { nx, ny, nz, S, P, M, F, links, q, back } = s, B = s.at, m1 = nx - 1;
    /* from rest: the inlet speeds up over the first moments, without a bang of sound; a new speed is met just as softly */
    if (s.ramp < 1) s.ramp = Math.min(1, s.ramp + 1 / (1.2 * nx)); s.uc += (s.u - s.uc) * Math.min(1, 6 / nx); const rp = s.ramp * s.ramp * (3 - 2 * s.ramp) * s.uc;
    /* sound must leave by both ends, or the box rings like an organ pipe: a plane wave that comes to an end is let through (its
       speed and density go together, du = -+ cs d rho), only the slow mean is held to what was asked */
    let ri = 0, uo = 0, j = 0; const T = ny * nz, E = s.face;
    for (let z = 1; z <= nz; z++) for (let y = 1; y <= ny; y++) { const a = B + z * P + y * S + 1; let r = 0; for (let i = 0, k = a; i < Q; i++, k += M) r += F[k]; node(F, a + m1, M); E[j++] = A4[0]; E[j++] = A4[1]; E[j++] = A4[2]; E[j++] = A4[3]; ri += r; uo += A4[1]; }
    ri /= T; uo /= T; j = 0; const lp = 1 / (2 * nx); s.ri += (ri - s.ri) * lp; s.uo += (uo - s.uo) * lp;
    const ue = rp - 0.577 * (ri - s.ri), ro = 1 + (uo - s.uo) / 0.577;
    /* at the start the stream is a little uneven, as in life: a perfectly even one would take minutes to begin to swing */
    const kick = !s.even && s.t < 3 * nx ? 0.2 * Math.sin(Math.PI * s.t / (3 * nx)) : 0;
    for (let z = 1; z <= nz; z++) for (let y = 1; y <= ny; y++) {
      const n = B + z * P + y * S, u = ue * (1 + kick * (y / ny - 0.5 + 0.4 * (z / nz - 0.5))), e = n + nx; for (const i of ip) F[n + i * M] = feq(i, 1, u, 0, 0);
      const r = E[j++], a = E[j++], b = E[j++], c = E[j++], a1 = a < 0 ? 0 : a, k = a < 0 ? 0.5 : 1;
      for (const i of im) F[e + 1 + i * M] = feq(i, ro, a1, b * k, c * k) + 0.9 * (F[e + i * M] - feq(i, r, a, b, c));
    }
    /* the smooth sides send back what comes, mirrored; the ground sends it back where it came from */
    const lo = B + S, hi = B + ny * S;
    for (const i of [3, 7, 10, 15, 17]) { const a = i * M, b = MY[i] * M; for (let z = 1; z <= nz; z++) { const l = lo + z * P, h = hi + z * P; if (!s.floor) for (let x = 0; x <= nx + 1; x++) F[l - S + a + x] = F[l + b + x]; for (let x = 0; x <= nx + 1; x++) F[h + S + b + x] = F[h + a + x]; } }
    for (const i of [5, 11, 14, 15, 18]) { const a = i * M, b = MZ[i] * M; for (let y = 0; y <= ny + 1; y++) { const l = B + P + y * S, h = B + nz * P + y * S; for (let x = 0; x <= nx + 1; x++) { F[l - P + a + x] = F[l + b + x]; F[h + P + b + x] = F[h + a + x]; } } }
    if (s.floor) for (const i of [3, 7, 10, 15, 17]) { const a = i * M - CX[i] - S - CZ[i] * P, b = OP[i] * M; for (let z = 1; z <= nz; z++) { const l = lo + z * P; for (let x = 1; x <= nx; x++) F[l + a + x] = F[l + b + x]; } }
    /* the surface of the shapes: what hits it comes back, from where the surface is; the push on it is added up */
    let fx = 0, fy = 0, fz = 0; const nl = q.length;
    for (j = 0; j < nl; j++) {
      const n = B + links[2 * j], i = links[2 * j + 1], o = OP[i], qq = q[j], out = F[o * M + n];
      const v = qq < 0.5 ? 2 * qq * out + (1 - 2 * qq) * F[o * M + n + CX[i] + CY[i] * S + CZ[i] * P] : (out + (2 * qq - 1) * F[i * M + n]) / (2 * qq);
      back[j] = v; const m = out + v - 2 * WT[i]; fx -= CX[i] * m; fy -= CY[i] * m; fz -= CZ[i] * m;
    }
    for (j = 0; j < nl; j++) { const i = links[2 * j + 1]; F[B + i * M + links[2 * j] - CX[i] - CY[i] * S - CZ[i] * P] = back[j]; }
    s.fx = fx; s.fy = fy; s.fz = fz;
    /* keep: where the grid carries the flow, the third moments are relaxed slowly (1/12, the 'magic' number of two-time relaxation), or
       a sphere ten cells wide drags six percent too much; at high speed at once, which never breaks */
    const t0 = 3 * s.nu + 0.5, sp = Math.floor(nx * 0.9), tq = s.tau; for (let x = 0; x < S; x++) tq[x] = t0 + (x > sp ? 0.2 * (x - sp) / (nx - sp) : 0);
    const cell = s.u / s.nu, smag = 25.4558 * CS2 * Math.max(0, Math.min(1, (cell - 8) / 32)), keep = Math.max(0, Math.min(1, (32 - cell) / 16)) * (1 - 1 / (0.5 + 1 / (36 * s.nu))), to = B ? 0 : 2 * P, bk = to ? 1 : 0;
    if (s.ex) s.ex.collide(F.byteOffset + 4 * B, F.byteOffset + 4 * to, tq.byteOffset, nx, ny, nz, S, M, bk, UMAX, smag, keep); else collide(s, B, to, bk, smag, keep);
    s.at = to; s.t++;
  }
  /* speed and pressure into s.v and s.p. Inside a shape the speed is nought; the nodes just under its surface take the pressure of
     the fluid that touches them, so a picture can read the pressure on the surface itself */
  function read(s) {
    const { nx, ny, nz, S, P, M, F, v, p } = s;
    if (s.ex) s.ex.read(F.byteOffset + 4 * s.at, v.byteOffset, p.byteOffset, nx, ny, nz, S, M);
    else { let c = 0; for (let z = 1; z <= nz; z++) for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++, c++) { node(F, s.at + z * P + y * S + x, M); p[c] = (A4[0] - 1) / 3; v[3 * c] = A4[1]; v[3 * c + 1] = A4[2]; v[3 * c + 2] = A4[3]; } }
    const at = (n) => { const z = (n / P) | 0, y = ((n - z * P) / S) | 0; return ((z - 1) * ny + y - 1) * nx + n - z * P - y * S - 1; };
    for (const n of s.dead) { const c = at(n); v[3 * c] = v[3 * c + 1] = v[3 * c + 2] = p[c] = 0; }
    const K = s.skin; for (let i = 0; i < K.length;) { const n = K[i]; let a = 0, k = 0; for (; i < K.length && K[i] === n; i += 2) { a += p[at(K[i + 1])]; k++; } p[at(n)] = a / k; }
  }
  /* a flow that broke anyway starts again thicker, never a picture of nonsense */
  function check(s) {
    let bad = 0, c = 0; const F = s.F, n1 = s.at + s.P * s.nz; for (let k = s.at + s.P + s.S + 1; k < n1; k += 61) { const n = k - s.at, x = n % s.S; if (x < 1 || x > s.nx || s.solid[n]) continue; node(F, k, s.M); c++; const a = Math.abs(A4[1]) + Math.abs(A4[2]) + Math.abs(A4[3]); if (!(a < 1)) { if (!isFinite(a)) { bad = 1e9; break; } bad++; } else if (A4[0] < 0.55 || A4[0] > 1.55) bad++; }
    if (bad <= c * 0.02) return false; s.bad++; s.nu *= 2; rest(s); return true;
  }
  function run(s, n) { let x = 0, y = 0, z = 0, bad = 0; for (let i = 1; i <= n; i++) { step(s); x += s.fx; y += s.fy; z += s.fz; if (i % 50 === 0 || i === n) { still(s); if (check(s)) bad = 1; } } return { f: [x / n, y / n, z / n], bad }; }

  /* ---------- the same answers in a worker or in the page: one message in, one out ---------- */
  const ALL = new Map(), clock = typeof performance === 'object' ? () => performance.now() : () => Date.now();
  function serve(m) {
    if (m.op === 'free') { ALL.delete(m.id); return null; }
    if (m.op === 'make') { const old = ALL.get(m.id); ALL.set(m.id, make(m, old)); return null; }
    const s = ALL.get(m.id); if (!s) return m.op === 'run' ? { id: m.id, lost: 1 } : null;
    if (m.op === 'set') { if (m.u > 0) s.u = m.u; else if (m.u === 0) s.u = 0; if (m.nu > 0) s.nu = m.nu; if (m.mask) pour(s, m.mask); else if (m.o) shape(s, m.o); return null; }
    /* in slices of one step for the clock: a step is a few milliseconds */
    const a = clock(), top = m.max > 0 ? m.max : m.ms > 0 ? 1e9 : 0; let n = 0, x = 0, y = 0, z = 0, bad = 0, t = 0;
    while (n < top) { step(s); n++; x += s.fx; y += s.fy; z += s.fz; if (n % 50 === 0) { still(s); if (check(s)) bad = 1; } t = clock() - a; if (m.ms > 0 && t + 0.5 * t / n >= m.ms) break; }
    if (n) { still(s); if (check(s)) { bad = 1; x = y = z = 0; } } const w = m.want || {}, out = { id: m.id, t: s.t, steps: n, ms: 0, nx: s.nx, ny: s.ny, nz: s.nz, v: null, p: null, f: n ? [x / n, y / n, z / n] : [s.fx, s.fy, s.fz], bad, nu: s.nu, kind: s.kind };
    if (w.v || w.p) { read(s); if (w.v) out.v = s.v.slice(); if (w.p) out.p = s.p.slice(); }
    out.ms = clock() - a; return out;
  }
  return { get kind() { return kind; }, serve, sdf, OUT, use, make, pour, shape, step, run, rest, read, check };
}
/* the drag of a shape in this box over its drag in an endless stream: the walls near it speed the stream up. a: the diameter in shares of the length */
function fl3Free(k, a) { return k === 'ball' ? 1 + 9 * a * a : 1; }
/* may the force be shown as a number? Only in what t_fluid3phys.js compared with published values: one sphere by itself in the middle
   of a box without a floor. o: the shape (size and place are looked at too; without it a sphere of 0.15 in the middle is meant) */
function fl3Sure(k, Re, nx, o) {
  const a = o && o.a ? o.a : 0.15; if (k !== 'ball' || !(Re >= 20 && Re <= 150) || !(nx >= 64 && nx <= 96) || a < 0.0999 || a > 0.2001 || Re / (a * nx) > 16) return false;
  return !o || o.x == null || (o.x >= 0.25 && o.x <= 0.4 && Math.abs(o.y - 0.25) <= 0.05 && Math.abs(o.z - 0.25) <= 0.05);
}
if (typeof module === 'object' && module && module.exports) module.exports = { fl3Core, fl3Free, fl3Sure };

/* ---------- moving fluids in three dimensions (task 9.11, session 2): the box on the page. Switch "fluid3", in the part "fluid".
   The same kind of box as in two dimensions (fluid.js, fluidbox.js): { type: 'svg', svg: a still picture, fluid: { d: 3, ... } }.

   The flow is computed by fluid3core.js in a worker of its own, one message under way for all boxes together, with a rest between
   two of them so that the tablet stays cool. The page keeps the last answer (speed at every node) and lets small particles go
   along with it. A finer grid is started beside the one that is shown and takes its place when its stream has settled.

   The picture is ordinary light WebGL: a few hundred triangles for the things, ribbons for the particles, one flat plane with a small
   texture. No shader has a loop and nothing is read back. One WebGL canvas serves all boxes; a finished picture is copied to the canvas
   of its box. Finished is what a fence says, never the clock after a drawing call (see rcPoll in recipe.js): the next picture is only
   sent when the one before is done, and they become smaller when that takes too long. Without WebGL the same scene is drawn with
   the plain 2D canvas (fl3Soft), which also writes the still picture ---------- */
const FL3_FL = ['air', 'water', 'sea', 'oil', 'glyc', 'honey'], FL3_LV = [64, 96, 128], FL3_H = 0.52, FL3_CAM = { yaw: -0.42, pitch: 0.3, zoom: 1 };
const FL3R = new Map(), FL3 = { w: null, dead: false, core: null, busy: null, raf: 0, ts: 0, fr: 0, drag: false, n: 0 };
const fl3On = () => flagOn('fluid3'), fl3Clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- the data of a box, made safe (it may come from another device) ---------- */
function fl3Clean(f) {
  f = f && typeof f === 'object' ? f : {}; const o = { d: 3, v: 1 }, fl = f.fl && typeof f.fl === 'object' ? f.fl.k : f.fl, one = (v, L, d) => (L.includes(v) ? v : d);
  o.fl = one(fl, FL3_FL, 'air'); o.floor = f.floor ? 1 : 0;
  o.o = (Array.isArray(f.o) ? f.o : []).slice(0, 8).filter((q) => q && ['ball', 'box', 'cyl', 'post', 'wing', 'house'].includes(q.k)).map((q) => { const a = flNum(q.a, 0.15, 0.03, 0.5); return { k: q.k, x: flNum(q.x, 0.3, 0.05, 0.95), y: flNum(q.y, 0.25, 0, 0.5), z: flNum(q.z, 0.25, 0, 0.5), a, b: flNum(q.b, a, 0.02, 0.5), c: flNum(q.c, a, 0.02, 0.5), r: flNum(q.r, 0, -30, 30) }; });
  if (!o.o.length) o.o.push({ k: 'ball', x: 0.3, y: 0.25, z: 0.25, a: 0.15, b: 0.15, c: 0.15, r: 0 });
  o.U = flNum(f.U, 5, 1e-6, 300); o.Um = flNum(f.Um, o.U, 1e-5, 100); o.w = flNum(f.w, 1, 1e-3, 1e4); if (f.un) o.un = 1;
  o.cut = one(f.cut, ['len', 'cross', 'lev'], ''); o.at = flNum(f.at, 0.5, 0, 1); o.c = f.c === 'p' ? 'p' : 'v'; o.sp = f.sp ? 1 : 0;
  o.rk = one(f.rk, ['h', 'v', 'all', 'no'], 'h'); o.rp = flNum(f.rp, 0.5, 0.02, 0.98); o.frc = f.frc ? 1 : 0;
  return o;
}
/* A version of the app that knows only the boxes in two dimensions would read this as an empty stream and write that over it. The name of
   the fluid is therefore something it cannot read: it stops there and shows the still picture (flHold) */
function fl3Pack(f, t) { const g = fl3Clean(f); g.fl = { k: g.fl, toString: 0, valueOf: 0 }; if (t) g.t = String(t); return g; }
/* the length that counts (Reynolds number, the slider of the size), as a share of the box, and its name */
const fl3L = (f) => { const o = f.o[0]; return o.k === 'house' || (o.k === 'box' && f.floor) ? Math.max(...f.o.map((q) => q.b)) : o.a; };
const fl3Lname = (f) => { const k = f.o[0].k; return k === 'wing' ? 'ความยาวคอร์ด' : k === 'house' || (k === 'box' && f.floor) ? 'ความสูงอาคาร' : k === 'box' ? 'ความยาวด้าน' : 'เส้นผ่านศูนย์กลาง'; };
const fl3Lrange = (f) => { const k = f.o[0].k; return k === 'house' || (k === 'box' && f.floor) ? [2, 200] : k === 'wing' ? [0.05, 10] : [0.005, 5]; };
const fl3Re = (f) => f.U * fl3L(f) * f.w / FL_FL[f.fl][2];
const fl3Wing = (f) => f.o.find((o) => o.k === 'wing');

/* ---------- the things in the stream as triangles, the same shapes as sdf() of fluid3core.js ----------
   fine: for the chip; else for the plain canvas, with whole sides in one piece unless many (each piece has its own colour).
   p points, n directions of the surface, u where the windows of a building are (0 0: none), q triangles */
function fl3Mesh(o, fine, many) {
  const p = [], n = [], u = [], q = [], c = Math.cos((o.r || 0) * Math.PI / 180), s = Math.sin((o.r || 0) * Math.PI / 180);
  const add = (x, y, z, a, b, d, U, V) => { p.push(o.x + x * c + y * s, o.y - x * s + y * c, o.z + z); n.push(a * c + b * s, -a * s + b * c, d); u.push(U || 0, V || 0); return p.length / 3 - 1; };
  const tri = (a, b, d) => { const P = (i, k) => p[3 * i + k], e = [0, 1, 2].map((k) => P(b, k) - P(a, k)), g = [0, 1, 2].map((k) => P(d, k) - P(a, k)), m = (e[1] * g[2] - e[2] * g[1]) * (n[3 * a] + n[3 * b] + n[3 * d]) + (e[2] * g[0] - e[0] * g[2]) * (n[3 * a + 1] + n[3 * b + 1] + n[3 * d + 1]) + (e[0] * g[1] - e[1] * g[0]) * (n[3 * a + 2] + n[3 * b + 2] + n[3 * d + 2]); if (Math.abs(m) > 1e-14) m > 0 ? q.push(a, b, d) : q.push(a, d, b); };
  /* a sheet of i by j pieces; at(s, t) gives a point, its direction and its place among the windows */
  const sheet = (I, J, at) => { const b = p.length / 3; for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) add(...at(i / I, j / J)); for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const k = b + j * (I + 1) + i; tri(k, k + 1, k + I + 2); tri(k, k + I + 2, k + I + 1); } };
  const flat = (A, B, C, D, N, I, J, wu, wv) => sheet(I, J, (s, t) => { const m = (k) => (A[k] * (1 - s) + B[k] * s) * (1 - t) + (D[k] * (1 - s) + C[k] * s) * t; return [m(0), m(1), m(2), ...N, wu ? s * wu + 1 : 0, wv ? t * wv + 1 : 0]; });
  const T = 2 * Math.PI, a = o.a / 2, b = o.b / 2, d = o.c / 2, g = fine ? 1 : 0.5;
  if (o.k === 'ball') sheet(40 * g, 26 * g, (s, t) => { const v = Math.PI * t, h = Math.sin(v), x = h * Math.cos(T * s), z = h * Math.sin(T * s), y = -Math.cos(v); return [a * x, a * y, a * z, x, y, z]; });
  else if (o.k === 'post' || o.k === 'cyl') {
    const up = o.k === 'post', L = up ? b : d, pc = fine ? 14 : many ? 7 : 1, put = (x, y, h, nx, ny, nh) => (up ? [x, h, y, nx, nh, ny] : [x, y, h, nx, ny, nh]);
    sheet(40 * g, pc, (s, t) => put(a * Math.cos(T * s), a * Math.sin(T * s), L * (2 * t - 1), Math.cos(T * s), Math.sin(T * s), 0)); for (const e of [-1, 1]) sheet(40 * g, fine ? 3 : 1, (s, t) => put(a * t * Math.cos(T * s), a * t * Math.sin(T * s), L * e, 0, 0, e));
  } else if (o.k === 'wing') {
    const N = fine ? 28 : 14, th = (x) => 0.6 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x), X = (i) => (1 - Math.cos(i * Math.PI / N)) / 2;
    for (const e of [1, -1]) sheet(N, fine ? 16 : many ? 6 : 1, (s, t) => { const i = Math.round(s * N), x = X(i), h = th(x), x0 = X(Math.max(0, i - 1)), x1 = X(Math.min(N, i + 1)), dx = x1 - x0, dy = i ? th(x1) - th(x0) : 1, l = Math.hypot(dx, dy); return [(x - 0.5) * o.a, e * h * o.a, d * (2 * t - 1), i ? -dy / l : -1, i ? e * dx / l : 0, 0]; });
    for (const e of [1, -1]) sheet(N, 2, (s, t) => { const x = X(Math.round(s * N)); return [(x - 0.5) * o.a, th(x) * o.a * (2 * t - 1), d * e, 0, 0, e]; });
  } else {
    const h = o.k === 'house', top = h ? b * 0.2 : b, M = fine ? 8 : many ? 3 : 1, wn = o.b > 0.14 && !h ? Math.round(o.b / 0.028) : 0, wx = wn ? Math.max(2, Math.round(o.a / 0.028)) : 0, wz = wn ? Math.max(2, Math.round(o.c / 0.028)) : 0;
    for (const e of [1, -1]) { flat([-a, -b, d * e], [a, -b, d * e], [a, top, d * e], [-a, top, d * e], [0, 0, e], M, M, wx, wn); flat([a * e, -b, -d], [a * e, -b, d], [a * e, top, d], [a * e, top, -d], [e, 0, 0], M, M, wz, wn); if (h) { const l = Math.hypot(b - top, a); flat([a * e, top, -d], [a * e, top, d], [0, b, d], [0, b, -d], [e * (b - top) / l, a / l, 0], M, M); flat([-a, top, d * e], [a, top, d * e], [0, b, d * e], [0, b, d * e], [0, 0, e], M, M); } }
    if (!h) flat([-a, b, -d], [a, b, -d], [a, b, d], [-a, b, d], [0, 1, 0], M, M); flat([-a, -b, -d], [a, -b, -d], [a, -b, d], [-a, -b, d], [0, -1, 0], 2, 2);
  }
  return { p, n, u, q };
}

/* ---------- the worker, or the page itself where there is none ---------- */
function fl3Ask(m) {
  if (!FL3.dead) {
    if (!FL3.w) try {
      const u = URL.createObjectURL(new Blob(['const C = (' + fl3Core.toString() + ')(); onmessage = (e) => { const r = C.serve(e.data); if (r) postMessage(r, [r.v && r.v.buffer, r.p && r.p.buffer].filter(Boolean)); };'], { type: 'text/javascript' }));
      FL3.w = new Worker(u); FL3.w.onmessage = (e) => fl3Got(e.data); FL3.w.onerror = () => fl3Lost(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    } catch (e) { FL3.w = null; FL3.dead = true; }
    if (FL3.w) { try { FL3.w.postMessage(m); return; } catch (e) { FL3.dead = true; } }
  }
  const r = fl3Here().serve(m); if (r) fl3Got(r);
}
const fl3Here = () => FL3.core || (FL3.core = fl3Core());
/* a browser that does not start the worker: everything again in the page, a few milliseconds a frame */
function fl3Lost() { if (FL3.dead) return; FL3.dead = true; try { FL3.w.terminate(); } catch (e) { /* never ran */ } FL3.w = null; FL3.busy = null; for (const r of FL3R.values()) { r.run = r.up = null; } fl3Kick(); }

/* what the grid is told. The speed on the grid is the same for all streams (a cell in twelve steps); what makes honey different from
   air is the Reynolds number, set by the viscosity. A very thick one goes slower, or its viscosity would be too much for the method */
function fl3Set(f, nx) { const L = fl3L(f) * nx, Re = fl3Re(f); let u = 0.08; if (u * L / Re > 0.3) u = Math.max(0.004, 0.3 * Re / L); return { u, nu: Math.min(0.8, u * L / Re) }; }
const fl3Shapes = (f) => f.o.map((o) => Object.assign({}, o));
function fl3New(r, nx) { const s = { sid: r.id + '#' + (++FL3.n), nx, t: 0, sm: 0, key: '' }, c = fl3Set(r.f, nx); s.u = c.u; s.key = fl3Key(r.f, c); s.ok = JSON.stringify(r.f.o) + r.f.floor; fl3Ask({ op: 'make', id: s.sid, nx, u: c.u, nu: c.nu, o: fl3Shapes(r.f), floor: !!r.f.floor }); return s; }
const fl3Key = (f, c) => c.u.toFixed(6) + '|' + c.nu.toExponential(4) + '|' + JSON.stringify(f.o) + f.floor;
const fl3Quit = (s) => { if (s) fl3Ask({ op: 'free', id: s.sid }); };
const fl3Cross = (s) => s.t * s.u / s.nx; /* how many times the stream has gone through the box */
function fl3Go(r) {
  if (!r.run) r.run = fl3New(r, FL3_LV[0]);
  /* something was changed: that is shown at once, on the grid that runs; the finer one waits */
  const press = r.f.sp || (r.f.cut && r.f.c === 'p'); if (r.up && ((press && !r.Pr) || (r.dirty && fl3Key(r.f, fl3Set(r.f, r.up.nx)) !== r.up.key))) { fl3Quit(r.up); r.up = null; r.late = performance.now() + 9000; }
  /* a new shape is a longer piece of work than a step: it waits until the slider rests a moment */
  const shp = JSON.stringify(r.f.o); if (r.shp !== shp) { r.shp = shp; r.shpT = performance.now(); }
  if (r.dirty && (performance.now() - r.shpT > 160 || r.run.ok === shp + r.f.floor)) { const s = r.run, c = fl3Set(r.f, s.nx), k = fl3Key(r.f, c), ok = JSON.stringify(r.f.o) + r.f.floor; if (k !== s.key) { const m = { op: 'set', id: s.sid, u: c.u, nu: c.nu }; if (ok !== s.ok) m.o = fl3Shapes(r.f); s.key = k; s.ok = ok; s.u = c.u; s.chg = s.t; r.avg = null; fl3Ask(m); } r.dirty = false; }
  const s = r.up || r.run, see = r.up ? fl3Cross(s) > 1.5 : FL3.dead ? (r.asks = (r.asks || 0) + 1) % 6 === 1 : true; FL3.busy = r.id; FL3.at = performance.now();
  fl3Ask({ op: 'run', id: s.sid, ms: FL3.dead ? 5 : 40, max: 0, want: { v: see ? 1 : 0, p: see && press ? 1 : 0 } });
}
function fl3Got(m) {
  FL3.busy = null; const r = [...FL3R.values()].find((x) => (x.run && x.run.sid === m.id) || (x.up && x.up.sid === m.id)); if (!r) return; const up = r.up && r.up.sid === m.id, s = up ? r.up : r.run, now = performance.now();
  if (m.lost) { if (up) r.up = null; else r.run = null; r.lost = (r.lost || 0) + 1; return; } r.lost = 0; s.t = m.t; if (m.bad) r.bad = (r.bad || 0) + 1; if (m.steps) s.sm = s.sm ? s.sm * 0.9 + m.ms / m.steps * 0.1 : m.ms / m.steps; r.tot = (r.tot || 0) + (m.steps || 0);
  const x = fl3Cross(s); r.next = now + (FL3.dead ? 0 : (x < 1.5 ? 0.15 : x < 8 ? 0.7 : 2.5) * m.ms);
  if (up && m.v) { fl3Quit(r.run); r.run = s; r.up = null; r.avg = null; }
  if (m.v && !(up && r.up)) {
    r.F = m.v; r.Pr = m.p || null; if (m.p) fl3Zero(r, m); r.gx = m.nx; r.gy = m.ny; r.gz = m.nz; r.fu = s.u; r.fresh = true; r.age = x; r.kind = m.kind || ''; if (r.once && (m.t - (r.since || 0)) * s.u / s.nx >= 1.4) r.once = false; if (r.playing || !r.once || !r.shown1) { r.need = 1; r.shown1 = 1; }
    if (!r.say1 || now - r.say1 > 900) { r.say1 = now; r.back = fl3Back(r); fl3Read(r); }
  }
  if (!up && m.f && m.steps) { const o = r.f.o, A = o.reduce((a, q) => a + fl3Area(q), 0) * m.nx * m.nx, q = 0.5 * s.u * s.u * A || 1, k = Math.min(1, 1.2 * m.steps * s.u / (fl3L(r.f) * m.nx) / 8), v = [m.f[0] / q, m.f[1] / q]; if (!r.avg) r.avg = v; else for (const i of [0, 1]) r.avg[i] += (v[i] - r.avg[i]) * k; }
  /* a finer grid when this device can bring it to a settled stream in some twenty seconds, for one box at a time;
     not while a number is shown, which would have to settle again */
  if (!r.up && r.playing && !FL3.dead && now > (r.late || 0) && x > 1.6 && s.sm) { const i = FL3_LV.indexOf(s.nx), n2 = FL3_LV[i + 1]; if (n2 && !fl3Known(r, s.nx) && [...FL3R.values()].filter((q) => q.playing && q.el && q.el.isConnected).length === 1 && s.sm * Math.pow(n2 / s.nx, 3.1) * 1.6 * n2 / s.u < 18000) r.up = fl3New(r, n2); }
  fl3Kick();
}
/* the area a thing turns to the stream (a wing: seen from above), as a share of the length squared */
const fl3Area = (o) => (o.k === 'ball' ? Math.PI * o.a * o.a / 4 : o.k === 'wing' || o.k === 'cyl' ? o.a * o.c : o.k === 'post' ? o.a * o.b : o.k === 'house' ? o.b * o.c : o.b * o.c);
/* pressure is told against that of the free stream: the mean far from the things, before the outlet */
function fl3Zero(r, m) { let a = 0, c = 0; const x = Math.round(m.nx * 0.88); for (let z = 1; z < m.nz; z += 3) for (let y = 1; y < m.ny; y += 3) { a += m.p[(z * m.ny + y) * m.nx + x]; c++; } r.p0 = a / c; }
/* does the stream run backwards behind the first thing? A ball has a small eddy there already from Re of about 24 */
function fl3Back(r) { let b = 0; const F = r.F, t = -0.01 * r.fu, nx = r.gx, x0 = Math.ceil(r.f.o[0].x * nx); for (let n = 0; n < F.length / 3; n += nx) for (let x = x0; x < nx - 4; x++) if (F[3 * (n + x)] < t) b++; return b * Math.pow(64 / nx, 3) >= 8; }

/* speed at a place, between the nodes, into fl3V (shares of the speed at the inlet) */
const fl3V = new Float64Array(3);
function fl3At(r, x, y, z) {
  const nx = r.gx, ny = r.gy, F = r.F; x = fl3Clamp(x * nx - 0.5, 0, nx - 1.001); y = fl3Clamp(y * nx - 0.5, 0, ny - 1.001); z = fl3Clamp(z * nx - 0.5, 0, r.gz - 1.001);
  const i = x | 0, j = y | 0, k = z | 0, a = x - i, b = y - j, c = z - k, n = 3 * ((k * ny + j) * nx + i), Y = 3 * nx, Z = Y * ny, w0 = (1 - b) * (1 - c), w1 = b * (1 - c), w2 = (1 - b) * c, w3 = b * c, e = 1 - a, q = 1 / r.fu;
  for (let d = 0; d < 3; d++) { const m = n + d; fl3V[d] = q * (e * (F[m] * w0 + F[m + Y] * w1 + F[m + Z] * w2 + F[m + Y + Z] * w3) + a * (F[m + 3] * w0 + F[m + 3 + Y] * w1 + F[m + 3 + Z] * w2 + F[m + 3 + Y + Z] * w3)); }
}
/* one value between the nodes, as a share of the push of the stream (0.5 u u) */
function fl3P(r, x, y, z) { const nx = r.gx, ny = r.gy, F = r.Pr; x = fl3Clamp(x * nx - 0.5, 0, nx - 1.001); y = fl3Clamp(y * nx - 0.5, 0, ny - 1.001); z = fl3Clamp(z * nx - 0.5, 0, r.gz - 1.001); const i = x | 0, j = y | 0, k = z | 0, a = x - i, b = y - j, c = z - k, n = (k * ny + j) * nx + i, Z = nx * ny, L = (m) => (F[m] * (1 - a) + F[m + 1] * a) * (1 - b) + (F[m + nx] * (1 - a) + F[m + nx + 1] * a) * b; return ((L(n) * (1 - c) + L(n + Z) * c) - r.p0) / (0.5 * r.fu * r.fu); }

/* ---------- the particles: they start at the rake near the inlet and leave a short tail that fades ---------- */
const FL3_N = 260, FL3_K = 11, FL3_DT = 0.042;
const fl3Rnd = (r) => { r.sd = ((r.sd || 11) * 16807) % 2147483647; return r.sd / 2147483647; };
function fl3Start(r, i) {
  const f = r.f, T = r.T, a = fl3Rnd(r), b = fl3Rnd(r), j = (fl3Rnd(r) - 0.5) * 0.007, k = (fl3Rnd(r) - 0.5) * 0.007; let y, z;
  if (f.rk === 'v') { const n = 12; y = (Math.floor(a * n) + 0.5) / n * 0.46 + 0.02 + j; z = f.rp * 0.5 + k; } else if (f.rk === 'all') { y = 0.01 + 0.48 * a; z = 0.01 + 0.48 * b; } else { const n = 14; z = (Math.floor(a * n) + 0.5) / n * 0.46 + 0.02 + j; y = Math.max(0.006, f.rp * 0.5 + k); }
  T.w[i] = 0; T.n[i] = 0; const q = 3 * i * FL3_K; T.p[q] = 0.035; T.p[q + 1] = y; T.p[q + 2] = z; T.v[i * FL3_K] = 1;
}
function fl3Move(r, dt) {
  if (!r.F || r.age < 0.3 || r.f.rk === 'no') { r.T = null; return; } let T = r.T, key = r.f.rk;
  if (!T || T.key !== key) { T = r.T = { key, p: new Float32Array(FL3_N * FL3_K * 3), v: new Float32Array(FL3_N * FL3_K), w: new Float32Array(FL3_N).fill(1), n: new Uint8Array(FL3_N), a: 0, c: 0 }; for (let k = 0; k < 110; k++) fl3Move1(r, FL3_DT); }
  while (dt > 0) { fl3Move1(r, Math.min(FL3_DT, dt)); dt -= FL3_DT; }
}
/* the speed on the screen: through the box in 3.2 seconds, a little faster or slower with the slider */
const fl3Rate = (f) => fl3Clamp(Math.sqrt(f.U / f.Um), 0.45, 2.2) / 3.2;
function fl3Move1(r, dt) {
  const T = r.T, { p, v, w, n } = T, s = dt * fl3Rate(r.f), K = FL3_K; T.a += dt; T.c = Math.min(9, T.c + s * FL3_N * 0.92); /* they leave the rake one after the other, evenly */ const shift = T.a >= FL3_DT - 1e-9; if (shift) T.a = 0;
  for (let i = 0; i < FL3_N; i++) {
    if (w[i] > 0) { if (T.c < 1) continue; T.c--; fl3Start(r, i); } w[i] -= dt; const q = 3 * i * K, m = i * K; if (shift) { p.copyWithin(q + 3, q, q + 3 * K - 3); v.copyWithin(m + 1, m, m + K - 1); if (n[i] < K - 1) n[i]++; }
    let x = p[q], y = p[q + 1], z = p[q + 2]; fl3At(r, x, y, z); fl3At(r, x + fl3V[0] * s / 2, y + fl3V[1] * s / 2, z + fl3V[2] * s / 2); x += fl3V[0] * s; y += fl3V[1] * s; z += fl3V[2] * s; const a = Math.hypot(fl3V[0], fl3V[1], fl3V[2]);
    if (x > 0.992 || x < 0 || y < 0 || y > 0.5 || z < 0 || z > 0.5 || w[i] < -9) { w[i] = 1; n[i] = 0; continue; }
    p[q] = x; p[q + 1] = y; p[q + 2] = z; v[m] = a;
  }
}

/* ---------- the camera: goes round the middle of the box, always so far that the whole box is seen ---------- */
function fl3Cam(cam, w, h) {
  const { yaw, pitch, zoom } = cam, sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), d = [sy * cp, sp, cy * cp], R = [cy, 0, -sy], U = [-sy * sp, cp, -cy * sp], F = 5.2, as = w / h, C = [0.5, 0.25, 0.25], dot = (a, p) => a[0] * p[0] + a[1] * p[1] + a[2] * p[2];
  const Q = []; for (const x of [-0.5, 0.5]) for (const y of [-0.25, 0.25]) for (const z of [-0.25, 0.25]) Q.push([dot(R, [x, y, z]), dot(U, [x, y, z]), dot(d, [x, y, z])]);
  let D = 0, mx = 0, my = 0; for (let k = 0; k < 3; k++) { let e = 0; const lx = 0.93, ly = 0.9; if (k) { let a = 9, b = -9, c = 9, g = -9; for (const q of Q) { const s = F / (D - q[2]), X = q[0] * s / as, Y = q[1] * s; a = Math.min(a, X); b = Math.max(b, X); c = Math.min(c, Y); g = Math.max(g, Y); } mx = (a + b) / 2; my = (c + g) / 2; D *= Math.max((b - a) / 2 / lx, (g - c) / 2 / ly); } else { for (const q of Q) e = Math.max(e, q[2] + F * Math.abs(q[0]) / as / lx, q[2] + F * Math.abs(q[1]) / ly); D = e; } }
  const S = F * zoom, n = D - 0.75, f = D + 0.75, A = (f + n) / (f - n), B = -2 * f * n / (f - n), row = [[0, 1, 2].map((i) => S * R[i] / as + mx * zoom * d[i]), [0, 1, 2].map((i) => S * U[i] + my * zoom * d[i]), [0, 1, 2].map((i) => -A * d[i]), [0, 1, 2].map((i) => -d[i])], off = [-mx * zoom * D, -my * zoom * D, A * D + B, D], M = new Float32Array(16);
  row.forEach((a, i) => { for (let j = 0; j < 3; j++) M[4 * j + i] = a[j]; M[12 + i] = off[i] - dot(a, C); });
  /* a place in the box on the canvas: x, y, and how far away */
  const to = (x, y, z) => { const q = M[3] * x + M[7] * y + M[11] * z + M[15]; return [(0.5 + 0.5 * (M[0] * x + M[4] * y + M[8] * z + M[12]) / q) * w, (0.5 - 0.5 * (M[1] * x + M[5] * y + M[9] * z + M[13]) / q) * h, q]; };
  return { M, to, d, eye: C.map((c, i) => c + D * d[i]) };
}

/* ---------- colours ---------- slow to fast: amber to deep blue, all of it seen on white; the plane and the pressure as in two dimensions */
const FL3_LUT = flLut([[236, 160, 52], [150, 178, 96], [58, 164, 160], [38, 118, 190], [30, 66, 150], [36, 36, 104]]), FL3_VM = 1.4;
const fl3Css = (l, i) => { const q = l[fl3Clamp(Math.round(i), 0, 255)]; return 'rgb(' + (q & 255) + ',' + ((q >> 8) & 255) + ',' + ((q >> 16) & 255) + ')'; };
const fl3Bar = (l) => 'linear-gradient(90deg,' + [0, 51, 102, 153, 204, 255].map((i) => fl3Css(l, i)).join(',') + ')';
/* the plane that cuts the box: its corners, and its colours as a small picture */
function fl3Plane(f) { const s = f.at, c = f.cut; if (c === 'len') { const z = 0.5 * s; return [[0, 0, z], [1, 0, z], [1, 0.5, z], [0, 0.5, z]]; } if (c === 'cross') return [[s, 0, 0.5], [s, 0, 0], [s, 0.5, 0], [s, 0.5, 0.5]]; const y = 0.5 * s; return [[0, y, 0.5], [1, y, 0.5], [1, y, 0], [0, y, 0]]; }
function fl3Slice(r, k) {
  const f = r.f, c = f.cut, nx = r.gx, W = c === 'cross' ? r.gz : nx, H = c === 'lev' ? r.gz : r.gy, q = r.cutU && r.cutU.length === W * H ? r.cutU : (r.cutU = new Uint32Array(W * H)), p = f.c === 'p', L = p ? FL_LUT.p : FL_LUT.v; if (p && !r.Pr) return null; k = k || 1;
  for (let j = 0; j < H; j += k) for (let i = 0; i < W; i += k) { const a = (i + 0.5) / nx, b = (j + 0.5) / nx, x = c === 'cross' ? f.at : a, y = c === 'lev' ? 0.5 * f.at : b, z = c === 'len' ? 0.5 * f.at : 0.5 - (c === 'cross' ? a : b); let v; if (p) v = 128 + 127 * fl3P(r, x, y, z) / 1.1; else { fl3At(r, x, y, z); v = 255 * Math.hypot(fl3V[0], fl3V[1], fl3V[2]) / FL3_VM; } q[j * W + i] = L[v > 255 ? 255 : v < 0 ? 0 : v | 0]; }
  return { W, H, q };
}
/* the lines of the scene: the edges of the box, squares on the ground, the frame of the plane and the rake: [from, to, kind, half width, alpha] */
function fl3Edges(f) {
  const L = [], e = 0.5; for (let i = 1; i < 10; i++) L.push([[i / 10, 0, 0], [i / 10, 0, e], -2, 0.5, 0.5]); for (let i = 1; i < 5; i++) L.push([[0, 0, i / 10], [1, 0, i / 10], -2, 0.5, 0.5]);
  for (const y of [0, e]) for (const z of [0, e]) L.push([[0, y, z], [1, y, z], -2, 0.7, 1]); for (const x of [0, 1]) for (const z of [0, e]) L.push([[x, 0, z], [x, e, z], -2, 0.7, 1]); for (const x of [0, 1]) for (const y of [0, e]) L.push([[x, y, 0], [x, y, e], -2, 0.7, 1]); return L;
}
function fl3Tools(f) {
  const L = []; if (f.cut) { const P = fl3Plane(f); P.forEach((a, i) => L.push([a, P[(i + 1) % 4], -1, 0.9, 0.75])); } const y = 0.5 * f.rp;
  if (f.rk === 'h') L.push([[0.03, y, 0.03], [0.03, y, 0.47], -1, 1.8, 0.9]); else if (f.rk === 'v') L.push([[0.03, 0.02, y], [0.03, 0.48, y], -1, 1.8, 0.9]); return L;
}

/* ---------- WebGL, shared by all boxes ---------- */
const FL3G = { gl: null, cv: null, no: false, lost: 0, gen: 0, job: null, px: 5e5, slow: 0, quick: 0 };
const FL3_MV = `attribute vec3 aP,aN;attribute vec2 aU;attribute float aV;uniform mat4 uM;uniform float uSh;varying vec3 vN,vP;varying vec2 vU;varying float vV;
void main(){vec3 p=aP;if(uSh>.5)p=vec3(p.x+.12*p.y,.0012,p.z-.1*p.y);vN=aN;vP=aP;vU=aU;vV=aV;gl_Position=uM*vec4(p,1.);}`;
const FL3_MF = `varying vec3 vN,vP;varying vec2 vU;varying float vV;uniform vec4 uC;uniform vec3 uE;uniform float uK;uniform sampler2D uT,uS;
void main(){if(uK>2.5){gl_FragColor=uC;return;}if(uK>1.5){gl_FragColor=vec4(texture2D(uS,vU).rgb*uC.a,uC.a);return;}
vec3 n=normalize(vN),c=uC.rgb;vec2 g=abs(fract(vU)-.5);c=mix(c,vec3(.36,.45,.57),step(.5,vU.x)*step(.5,vU.y)*(1.-smoothstep(.24,.3,g.x))*(1.-smoothstep(.26,.32,g.y))*.62);
if(uK>.5)c=texture2D(uT,vec2(vV,.75)).rgb;
float d=max(0.,dot(n,vec3(-.42,.78,.46)));vec3 h=normalize(normalize(uE-vP)+vec3(-.42,.78,.46));
c*=.6+.12*n.y+.42*d;c+=.16*pow(max(0.,dot(n,h)),40.);gl_FragColor=vec4(min(c,1.),1.);}`;
const FL3_RV = `attribute vec3 aP,aT;attribute vec3 aA;uniform mat4 uM;uniform vec3 uR;varying vec2 vA;
void main(){vec4 a=uM*vec4(aP,1.),b=uM*vec4(aP+aT,1.);vec2 d=(b.xy/b.w-a.xy/a.w)*uR.xy;float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);
a.xy+=vec2(-d.y,d.x)*aA.x*uR.z*2./uR.xy*a.w;vA=aA.yz;gl_Position=a;}`;
const FL3_RF = `varying vec2 vA;uniform sampler2D uT;uniform float uD,uI;
void main(){vec3 c=vA.x<-1.5?vec3(.68,.73,.8):(vA.x<-.5||uI>.5)?vec3(.1,.15,.27):texture2D(uT,vec2(vA.x,.25)).rgb;float a=vA.y*uD;gl_FragColor=vec4(c*a,a);}`;
function fl3GL() {
  if (FL3G.gl || FL3G.no) return FL3G.gl; const G = FL3G, cv = document.createElement('canvas'), o = { antialias: true, depth: true, stencil: true, alpha: true, preserveDrawingBuffer: true }; cv.width = cv.height = 16; let gl = null, g2 = false;
  try { if (!window.__fl3NoGL && G.lost < 3) { gl = cv.getContext('webgl2', o); g2 = !!gl; gl = gl || cv.getContext('webgl', o); } } catch (e) { gl = null; } if (!gl) { G.no = true; return null; } if (gl.isContextLost()) { G.lost++; return null; } /* taken back at once: drawn without it this time, asked for again next time */
  const pre = 'precision ' + (glHigh(gl) ? 'highp' : 'mediump') + ' float;\n';
  const mk = (v, f, at) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, pre + f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link'); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  try {
    G.m = mk(FL3_MV, FL3_MF, ['aP', 'aN', 'aU', 'aV']); G.r = mk(FL3_RV, FL3_RF, ['aP', 'aT', 'aA']); G.lut = fl3Tex(gl); const b = new Uint32Array(512); b.set(FL3_LUT); b.set(FL_LUT.p, 256); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(b.buffer)); G.none = fl3Tex(gl); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    G.quad = gl.createBuffer(); G.lines = gl.createBuffer(); G.tr = gl.createBuffer(); const I = []; for (let i = 0; i < 80; i++) I.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 2, 4 * i + 1, 4 * i + 3); G.li = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.li); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
  } catch (e) { if (gl.isContextLost()) { G.lost++; return null; } G.no = true; G.why = String(e && e.message).slice(0, 200); return null; }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (G.cv !== cv) return; G.gl = G.cv = G.job = null; G.lost++; for (const r of FL3R.values()) { r.g = null; r.need = 1; } fl3Kick(); });
  G.g2 = g2; G.cv = cv; G.gen++; return (G.gl = gl);
}
function fl3Tex(gl) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; }
/* the triangles of a box on the chip, made again when a shape changes */
function fl3Parts(r) {
  const k = JSON.stringify(r.f.o) + r.f.floor; if (r.mk === k && r.ms) return r.ms; const P = [], N = [], U = [], Q = []; for (const o of r.f.o) { const m = fl3Mesh(o, true), b = P.length / 3; P.push(...m.p); N.push(...m.n); U.push(...(r.f.floor ? m.u : m.u.map(() => 0))); for (const i of m.q) Q.push(b + i); }
  r.mk = k; r.g = null; r.pvN = 0; return (r.ms = { p: P, n: N, u: U, q: Q, v: new Float32Array(P.length / 3) });
}
function fl3Bufs(gl, r) {
  const m = fl3Parts(r); if (r.g && r.g.gen === FL3G.gen) return r.g; const n = m.p.length / 3, a = new Float32Array(8 * n); for (let i = 0; i < n; i++) { a.set([m.p[3 * i], m.p[3 * i + 1], m.p[3 * i + 2], m.n[3 * i], m.n[3 * i + 1], m.n[3 * i + 2], m.u[2 * i], m.u[2 * i + 1]], 8 * i); }
  const g = { gen: FL3G.gen, n: m.q.length, v: gl.createBuffer(), i: gl.createBuffer(), s: gl.createBuffer(), t: fl3Tex(gl) }; gl.bindBuffer(gl.ARRAY_BUFFER, g.v); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, g.s); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.q), gl.STATIC_DRAW);
  r.cutK = ''; r.pvN = 0; return (r.g = g);
}
/* the pressure on the surface, half a cell off it */
function fl3Skin(r) { const m = fl3Parts(r), h = 0.5 / r.gx, v = m.v; for (let i = 0; i < v.length; i++) { const k = 3 * i, a = 0.5 + 0.5 * fl3P(r, m.p[k] + m.n[k] * h, m.p[k + 1] + m.n[k + 1] * h, m.p[k + 2] + m.n[k + 2] * h) / 1.1, w = r.pvN && r.playing ? 0.35 : 1; v[i] += (fl3Clamp(a, 0.002, 0.998) - v[i]) * w; } r.pvN = 1; }
/* the ribbons of the particles: two points across for each point of a tail, thinner and fainter towards its end */
const FL3B = { t: null, i: null, l: new Float32Array(80 * 4 * 9) };
function fl3Ribbons(r) {
  const T = r.T, K = FL3_K, A = FL3B.t || (FL3B.t = new Float32Array(FL3_N * K * 2 * 9)); let o = 0; if (!T) return 0;
  for (let i = 0; i < FL3_N; i++) for (let k = 0, m = T.n[i], on = T.w[i] <= 0; k < K; k++) {
    const j = Math.min(k, m), q = 3 * (i * K + j), a = 3 * (i * K + Math.max(0, j - 1)), b = 3 * (i * K + Math.min(m, j + 1)), p = T.p, t = 1 - k / (K - 1), al = on && m ? t * (0.95 - 0.15 * t) * Math.min(1, -T.w[i] * 5) : 0, v = fl3Clamp(T.v[i * K + j] / FL3_VM, 0.002, 0.998), wd = 0.45 + 0.95 * t;
    for (const s of [1, -1]) { A[o++] = p[q]; A[o++] = p[q + 1]; A[o++] = p[q + 2]; A[o++] = p[a] - p[b] || 1e-4; A[o++] = p[a + 1] - p[b + 1]; A[o++] = p[a + 2] - p[b + 2]; A[o++] = s * wd; A[o++] = v; A[o++] = al; }
  }
  return o;
}
function fl3Lines(L, A) { let o = 0; for (const [a, b, k, w, al] of L) { const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; for (const p of [a, b]) for (const s of [w, -w]) { A[o++] = p[0]; A[o++] = p[1]; A[o++] = p[2]; A[o++] = t[0] * 0.1; A[o++] = t[1] * 0.1; A[o++] = t[2] * 0.1; A[o++] = s; A[o++] = k; A[o++] = al; } } return o; }

/* sends one picture to the chip; it is copied to its box when it is done (fl3Done) */
function fl3Send(gl, r, w, h, full) {
  const G = FL3G, f = r.f, z = Math.min((window.devicePixelRatio || 1) * Math.max(1, (S.base || 1) * (S.zoom || 1)), Math.sqrt((full ? Math.max(G.px, 9e5) : G.px) / (w * h))), pw = Math.max(16, Math.round(w * z)), ph = Math.max(16, Math.round(h * z)), g = fl3Bufs(gl, r), cam = fl3Cam(r.cam, w, h);
  if (G.cv.width < pw || G.cv.height < ph) { G.cv.width = Math.max(G.cv.width, pw); G.cv.height = Math.max(G.cv.height, ph); }
  gl.viewport(0, 0, pw, ph); gl.disable(gl.SCISSOR_TEST); gl.depthMask(true); if (r.bare) gl.clearColor(0, 0, 0, 0); else gl.clearColor(0.992, 0.992, 0.984, 1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.frontFace(gl.CCW);
  const at = (L, st) => { let o = 0; for (let i = 0; i < 4; i++) { if (i < L.length) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, L[i], gl.FLOAT, false, st * 4, o * 4); o += L[i]; } else gl.disableVertexAttribArray(i); } };
  const m = G.m, q = G.r, mesh = () => { gl.useProgram(m.p); gl.uniformMatrix4fv(m.u.uM, false, cam.M); gl.uniform3fv(m.u.uE, cam.eye); gl.uniform1f(m.u.uSh, 0); gl.uniform1i(m.u.uT, 0); gl.uniform1i(m.u.uS, 1); }, body = () => { gl.bindBuffer(gl.ARRAY_BUFFER, g.v); at([3, 3, 2], 8); gl.bindBuffer(gl.ARRAY_BUFFER, g.s); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.i); };
  const quad = (P, uv) => { const a = []; P.forEach((p, i) => a.push(...p, 0, 1, 0, uv ? [0, 1, 1, 0][i] : 0, uv ? [0, 0, 1, 1][i] : 0)); gl.bindBuffer(gl.ARRAY_BUFFER, G.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STREAM_DRAW); at([3, 3, 2], 8); gl.vertexAttrib1f(3, 0); gl.drawArrays(gl.TRIANGLE_FAN, 0, 4); };
  const rib = (dim, ink) => { gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uM, false, cam.M); gl.uniform3f(q.u.uR, pw, ph, pw / w); gl.uniform1i(q.u.uT, 0); gl.uniform1f(q.u.uD, dim); gl.uniform1f(q.u.uI, ink); };
  const lines = (L) => { if (!L.length) return; const n = fl3Lines(L, FL3B.l); rib(1, 0); gl.bindBuffer(gl.ARRAY_BUFFER, G.lines); gl.bufferData(gl.ARRAY_BUFFER, FL3B.l.subarray(0, n), gl.STREAM_DRAW); at([3, 3, 3], 9); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.li); gl.drawElements(gl.TRIANGLES, 6 * L.length, gl.UNSIGNED_SHORT, 0); };
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.none); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.lut);
  /* the ground, only from above; the shadow of the things on it, each point once (stencil) */
  mesh(); gl.uniform1f(m.u.uK, 3); if (cam.eye[1] > 0) { if (f.floor) gl.uniform4f(m.u.uC, 0.9, 0.918, 0.938, 1); else gl.uniform4f(m.u.uC, 0.965, 0.973, 0.98, 1); if (f.floor || !r.bare) quad([[0, 0, 0.5], [1, 0, 0.5], [1, 0, 0], [0, 0, 0]]);
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); const a = f.floor ? 0.17 : 0.08; gl.uniform4f(m.u.uC, 0.08 * a, 0.13 * a, 0.24 * a, a); gl.uniform1f(m.u.uSh, 1); body(); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); gl.disable(gl.STENCIL_TEST); }
  lines(fl3Edges(f));
  if (f.sp && r.Pr && (r.fresh || !r.pvN)) { fl3Skin(r); gl.bindBuffer(gl.ARRAY_BUFFER, g.s); gl.bufferData(gl.ARRAY_BUFFER, r.ms.v, gl.DYNAMIC_DRAW); }
  mesh(); gl.uniform1f(m.u.uK, f.sp && r.Pr ? 1 : 0); if (f.floor) gl.uniform4f(m.u.uC, 0.87, 0.885, 0.91, 1); else gl.uniform4f(m.u.uC, 0.62, 0.69, 0.79, 1); body(); gl.enable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE);
  /* the particles; with a plane also faintly those behind it */
  const nT = fl3Ribbons(r), trace = (dim) => { rib(dim, f.cut ? 1 : 0); gl.bindBuffer(gl.ARRAY_BUFFER, G.tr); at([3, 3, 3], 9); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ti); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, FL3_N * (FL3_K - 1) * 6, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); };
  if (nT) { gl.bindBuffer(gl.ARRAY_BUFFER, G.tr); gl.bufferData(gl.ARRAY_BUFFER, FL3B.t, gl.STREAM_DRAW); if (G.tg !== G.gen) { const I = new Uint16Array(FL3_N * (FL3_K - 1) * 6); let o = 0; for (let i = 0; i < FL3_N; i++) for (let k = 0; k < FL3_K - 1; k++) { const a = 2 * (i * FL3_K + k); I[o++] = a; I[o++] = a + 1; I[o++] = a + 2; I[o++] = a + 2; I[o++] = a + 1; I[o++] = a + 3; } G.ti = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ti); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); G.tg = G.gen; } if (f.cut) trace(0.6); }
  if (f.cut && r.F) { const k = f.cut + f.at + f.c, s = r.cutK !== k || r.fresh ? fl3Slice(r) : null; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.t); if (s) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s.W, s.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(s.q.buffer)); r.cutK = k; } gl.activeTexture(gl.TEXTURE0); if (r.cutK === k) { mesh(); gl.uniform1f(m.u.uK, 2); gl.uniform4f(m.u.uC, 1, 1, 1, 0.86); quad(fl3Plane(f), true); } }
  lines(fl3Tools(f)); if (nT) trace(f.cut ? 0.5 : 1); r.fresh = false;
  G.job = { r, pw, ph, w, h, cam, full, fr: FL3.fr, t: performance.now(), s: G.g2 ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null }; gl.flush();
}
/* is the picture that was sent there? then it goes to its box. false: still under way. Without fences (WebGL 1) one frame is left free */
function fl3Done() {
  const G = FL3G, J = G.job, gl = G.gl; if (!J) return true; if (!gl || gl.isContextLost()) { G.job = null; return true; } const n = FL3.fr - J.fr, late = performance.now() - J.t > 4000;
  if (J.s ? !late && gl.clientWaitSync(J.s, 0, 0) === gl.TIMEOUT_EXPIRED : n < 2) return false; if (J.s) gl.deleteSync(J.s); G.job = null; if (late) { G.no = true; G.gl = null; for (const r of FL3R.values()) r.need = 1; return true; }
  /* the size of the moving pictures follows how many frames the chip took */
  if (!J.full) { if (n > 2) { G.quick = 0; if (++G.slow >= 4) { G.slow = 0; G.px = Math.max(9e4, G.px * 0.75); } } else { G.slow = 0; if (n < 2 && ++G.quick > 90) { G.quick = 0; G.px = Math.min(9e5, G.px * 1.2); } } J.r.wait = J.r.wait ? J.r.wait * 0.95 + n * 0.05 : n; }
  const r = J.r, cv = r.cv; if (!cv || !cv.isConnected) return true; if (cv.width !== J.pw || cv.height !== J.ph) { cv.width = J.pw; cv.height = J.ph; } const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); if (r.bare) c.clearRect(0, 0, J.pw, J.ph); c.drawImage(G.cv, 0, G.cv.height - J.ph, J.pw, J.ph, 0, 0, J.pw, J.ph); c.setTransform(J.pw / J.w, 0, 0, J.pw / J.w, 0, 0); fl3Over(c, J.w, J.h, r, J.cam); r.shown = (r.shown || 0) + 1; return true;
}

/* ---------- the same scene with the plain 2D canvas: far things first. Also writes the still picture (flSvgCtx) ---------- */
function fl3Soft(c, w, h, r, o) {
  o = o || {}; const f = r.f, cam = fl3Cam(o.cam || r.cam, w, h), to = (p) => cam.to(p[0], p[1], p[2]), line = (P, close) => { c.beginPath(); P.forEach((p, i) => { const a = to(p); i ? c.lineTo(a[0], a[1]) : c.moveTo(a[0], a[1]); }); if (close) c.closePath(); };
  c.lineJoin = c.lineCap = 'round'; if (!o.svg) { if (r.bare) c.clearRect(0, 0, w, h); else { c.fillStyle = '#FDFDFB'; c.fillRect(0, 0, w, h); } } if (f.floor || !r.bare) { line([[0, 0, 0], [1, 0, 0], [1, 0, 0.5], [0, 0, 0.5]], true); c.fillStyle = f.floor ? '#E6EAEF' : '#F6F8FA'; c.fill(); }
  c.strokeStyle = '#C3CCD8'; for (const [a, b, , t] of fl3Edges(f)) { c.lineWidth = 1.6 * t; line([a, b]); c.stroke(); }
  /* the lines of the stream, in short pieces: behind the things, or before them */
  const L = r.F ? (o.svg || !r.T ? fl3Stream(r) : fl3Tails(r)) : [], C = f.o.reduce((a, q) => [a[0] + q.x / f.o.length, a[1] + q.y / f.o.length, a[2] + q.z / f.o.length], [0, 0, 0]), dc = to(C)[2], cutF = f.cut ? { len: C[2] - 0.5 * f.at, cross: C[0] - f.at, lev: C[1] - 0.5 * f.at }[f.cut] * cam.d[{ len: 2, cross: 0, lev: 1 }[f.cut]] : 0;
  const run = (front) => { for (const q of L) { const m = q.p[q.p.length >> 1]; if ((to(m)[2] < dc) !== front) continue; c.strokeStyle = f.cut ? '#1A2745' : fl3Css(FL3_LUT, 255 * q.v / FL3_VM); c.lineWidth = q.w || 1.8; line(q.p); c.stroke(); } };
  const plane = () => { const s = fl3Slice(r); if (!s) return; const P = fl3Plane(f), J = o.svg ? 14 : 28, I = f.cut === 'cross' ? J : 2 * J, g = (a, b) => [0, 1, 2].map((k) => P[0][k] + (P[1][k] - P[0][k]) * a + (P[3][k] - P[0][k]) * b); for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const x = Math.min(s.W - 1, Math.floor((i + 0.5) / I * s.W)), y = Math.min(s.H - 1, Math.floor((j + 0.5) / J * s.H)), v = s.q[y * s.W + x]; const e = 0.02; line([g(i / I, j / J), g((i + 1 + e) / I, j / J), g((i + 1 + e) / I, (j + 1 + e) / J), g(i / I, (j + 1 + e) / J)], true); c.fillStyle = 'rgba(' + (v & 255) + ',' + ((v >> 8) & 255) + ',' + ((v >> 16) & 255) + ',' + (o.svg ? 1 : 0.9) + ')'; c.fill(); } line(P, true); c.lineWidth = 1.6; c.strokeStyle = '#3B4660'; c.stroke(); };
  const things = () => { for (const q of f.o.slice().sort((a, b) => to([b.x, b.y, b.z])[2] - to([a.x, a.y, a.z])[2])) { const m = fl3Mesh(q, false, !!(f.sp && r.Pr)), T = []; for (let i = 0; i < m.q.length; i += 3) { const [a, b, d] = [m.q[i], m.q[i + 1], m.q[i + 2]], g = (k) => [m.p[3 * k], m.p[3 * k + 1], m.p[3 * k + 2]], n = [0, 1, 2].map((k) => (m.n[3 * a + k] + m.n[3 * b + k] + m.n[3 * d + k]) / 3), A = g(a), v = [0, 1, 2].map((k) => cam.eye[k] - A[k]); if (n[0] * v[0] + n[1] * v[1] + n[2] * v[2] < 0) continue; T.push([to(A)[2], A, g(b), g(d), n]); }
    T.sort((a, b) => b[0] - a[0]); for (const [, a, b, d, n] of T) { const s = 0.6 + 0.12 * n[1] + 0.42 * Math.max(0, -0.42 * n[0] + 0.78 * n[1] + 0.46 * n[2]); let k = f.floor ? [222, 226, 232] : [158, 176, 201]; if (f.sp && r.Pr) { const u = fl3Css(FL_LUT.p, 128 + 127 * fl3P(r, a[0] + n[0] * 0.01, a[1] + n[1] * 0.01, a[2] + n[2] * 0.01) / 1.1).match(/\d+/g); k = u.map(Number); } c.fillStyle = '#' + k.map((v) => ('0' + Math.min(255, Math.round(v * s)).toString(16)).slice(-2)).join(''); c.strokeStyle = c.fillStyle; c.lineWidth = 0.8; line([a, b, d], true); c.fill(); if (!o.svg || T.length < 520) c.stroke(); } } };
  if (f.cut && r.F && cutF >= 0) plane(); run(false); things(); if (f.cut && r.F && cutF < 0) plane(); run(true);
  c.strokeStyle = '#3B4660'; for (const [a, b, , t] of fl3Tools(f)) { if (t < 1 || o.svg) continue; c.lineWidth = 3; line([a, b]); c.stroke(); } fl3Over(c, w, h, r, cam, o.svg);
}
function fl3Tails(r) { const T = r.T, out = []; for (let i = 0; i < FL3_N; i += 2) { if (T.w[i] > 0 || T.n[i] < 2) continue; const P = []; for (let k = 0; k <= T.n[i]; k += 2) { const q = 3 * (i * FL3_K + k); P.push([T.p[q], T.p[q + 1], T.p[q + 2]]); } if (P.length > 1) out.push({ p: P, v: T.v[i * FL3_K] }); } return out; }
/* lines along the stream of this moment, from the rake */
function fl3Stream(r) {
  const f = r.f, out = [], S0 = []; if (f.rk === 'no') return out; if (f.rk === 'v') for (let i = 0; i < 12; i++) S0.push([(i + 0.5) / 12 * 0.46 + 0.02, f.rp * 0.5]); else if (f.rk === 'all') for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) S0.push([0.05 + j * 0.13, 0.04 + i * 0.084]); else for (let i = 0; i < 14; i++) S0.push([Math.max(0.006, f.rp * 0.5), (i + 0.5) / 14 * 0.46 + 0.02]);
  for (const [y0, z0] of S0) { let x = 0.03, y = y0, z = z0, P = [[x, y, z]], v = 0, n = 0; for (let k = 0; k < 170; k++) { fl3At(r, x, y, z); const a = Math.hypot(fl3V[0], fl3V[1], fl3V[2]); if (a < 0.03) break; const s = 0.01 / a; x += fl3V[0] * s; y += fl3V[1] * s; z += fl3V[2] * s; if (x > 1 || x < 0 || y < 0 || y > 0.5 || z < 0 || z > 0.5) break; v += a; n++; if (k % 3 === 2) P.push([x, y, z]); if (P.length === 6) { out.push({ p: P, v: v / n }); P = [[x, y, z]]; v = n = 0; } } if (P.length > 1) out.push({ p: P, v: v / Math.max(1, n) }); }
  return out;
}
/* over the picture: which way the stream goes, the forces, and the two knobs that are moved by hand */
function fl3Over(c, w, h, r, cam, svg) {
  const f = r.f, to = cam.to, k = cam.d[2] < 0 ? 0 : 0.5, y = (p) => p[1] + (cam.d[1] >= 0 ? 15 : -15), A = to(0.02, 0, k), B = to(0.2, 0, k);
  if (Math.hypot(B[0] - A[0], B[1] - A[1]) > 24) { flArrow(c, A[0], y(A), B[0], y(B), '#2676BE', 3); flVecName(c, 'v', '', B[0] + (B[0] > A[0] ? 9 : -20), y(B) + 6, '#2676BE', 18); }
  if (f.frc && r.avg && r.age > 1.2) { const q = f.o[0], v = r.avg, L = (x) => Math.sign(x) * Math.min(0.24, Math.sqrt(Math.abs(x)) * 0.17), D = L(v[0]), U = L(v[1]), p = to(q.x, q.y, q.z), d = to(q.x + D, q.y, q.z), u = to(q.x, q.y + U, q.z); if (Math.abs(D) > 0.02) { flArrow(c, p[0], p[1], d[0], d[1], FL_W, 4); flVecName(c, 'F', 'D', d[0] + 8, d[1] + 7, FL_W, 20); } if (Math.abs(U) > 0.06) { flArrow(c, p[0], p[1], u[0], u[1], FL_B, 4); flVecName(c, 'F', 'L', u[0] + 9, u[1] + (U > 0 ? 4 : 8), FL_B, 20); } }
  r.hd = {}; const P = f.cut && fl3Plane(f), K = P && to(...(f.cut === 'len' ? P[2] : f.cut === 'cross' ? P[k ? 3 : 2] : P[k ? 1 : 2])), y0 = 0.5 * f.rp, R = f.rk === 'h' ? to(0.03, y0, k ? 0.47 : 0.03) : f.rk === 'v' ? to(0.03, 0.48, y0) : null;
  const knob = (p, col) => { c.beginPath(); c.arc(p[0], p[1], 8, 0, 6.3); c.fillStyle = col; c.fill(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 2; c.stroke(); }; if (K) { r.hd.cut = K; if (!svg) knob(K, '#B3261E'); } if (R) { r.hd.rk = R; if (!svg) knob(R, '#2F4BB8'); } r.camN = cam;
}

/* ---------- every frame ---------- the box last touched at the full rate, the others at a sixth; nothing while the pen writes, while the page moves
   under a finger, or while a box is out of sight */
function fl3Kick() { if (!FL3.raf) FL3.raf = requestAnimationFrame(fl3Tick); }
function fl3Tick(ts) {
  FL3.raf = 0; FL3.fr++; let any = false, top = null; const pen = S.penDown > 0, hold = pen || (!FL3.drag && flowMoving()), gap = Math.min(0.06, (ts - (FL3.ts || ts)) / 1000); FL3.ts = ts; const now = performance.now();
  for (const [id, r] of FL3R) { const it = findItem(id); if (!it || !it.fluid || !r.el || !r.el.isConnected) { if ((r.gone = (r.gone || 0) + 1) > 600) { fl3Quit(r.run); fl3Quit(r.up); if (r.g && FL3G.gl && r.g.gen === FL3G.gen) { for (const k of ['v', 'i', 's']) FL3G.gl.deleteBuffer(r.g[k]); FL3G.gl.deleteTexture(r.g.t); } FL3R.delete(id); } else any = true; continue; } r.gone = 0; if (r.playing || r.once || r.need) { any = true; if (FL3.fr % 8 === 0 || r.off == null) r.off = offView(r.cv); if (!r.off && (!top || r.touch > top.touch)) top = r; } }
  if (FL3.busy && now - FL3.at > 20000) FL3.busy = null; /* an answer that never came */
  if (!hold) {
    if (!FL3.busy) { const L = [...FL3R.values()].filter((r) => r.el && r.el.isConnected && !r.off && (r.playing || r.once) && (r.lost || 0) < 6 && now >= (r.next || 0)).sort((a, b) => (a.asked || 0) - (b.asked || 0)); if (L[0]) { L[0].asked = now; fl3Go(L[0]); } }
    for (const r of FL3R.values()) if (r.playing) r.gap = Math.min(0.12, (r.gap || 0) + gap);
    if (fl3Done()) { const L = [...FL3R.values()].filter((r) => r.el && r.el.isConnected && !r.off && (r.need || (r.playing && (r === top || FL3.fr - (r.pf || 0) >= 6)))).sort((a, b) => (a.pf || 0) - (b.pf || 0)); if (L[0]) fl3Paint(L[0]); }
  }
  if (any || FL3G.job) fl3Kick();
}
function fl3Paint(r) {
  if (!r.cv || !r.cv.isConnected) return; const t0 = performance.now(), w = r.cv.clientWidth || 600, h = r.cv.clientHeight || 312; r.pf = FL3.fr; r.need = 0; if (r.playing || !r.T || r.T.key !== r.f.rk) fl3Move(r, r.gap || 0); r.gap = 0;
  const gl = fl3GL(); if (gl) { fl3Send(gl, r, w, h, !r.playing); r.how = 'webgl'; } else { const k = Math.min(window.devicePixelRatio || 1, Math.sqrt(4e5 / (w * h))), a = Math.round(w * k), b = Math.round(h * k), cv = r.cv; if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } const c = cv.getContext('2d'); c.setTransform(a / w, 0, 0, a / w, 0, 0); fl3Soft(c, w, h, r); r.how = 'canvas'; r.shown = (r.shown || 0) + 1; }
  r.draw = (r.draw || 0) * 0.93 + (performance.now() - t0) * 0.07; /* what the page did, not the chip */
}

/* ---------- words and numbers under the picture ---------- */
/* A number of the computed flow is only shown for what the computation has been held against published values (fl3Sure of fluid3core.js): one
   ball by itself in a slow or thick stream, and only once the stream has settled after the last change. Everything else is told in words */
const fl3Known = (r, nx) => { const f = r.f, o = f.o[0]; return f.o.length === 1 && !f.floor && fl3Sure(o.k, fl3Re(f), nx, o) ? 1 / fl3Free(o.k, o.a) : 0; };
function fl3Words(r) {
  const f = r.f, k = f.o[0].k, back = r.back || (k === 'ball' && fl3Re(f) > 24) /* measured: from there a ball has a ring eddy, at first smaller than the cells of this grid */, w = fl3Wing(f); if (!r.F || r.age < 0.9) return 'กระแสกำลังเริ่มไหลผ่านกล่อง';
  if (w) return Math.abs(w.r) < 1 ? 'ปีกสมมาตรวางตรงกับกระแส ด้านบนและด้านล่างไหลเหมือนกัน' : w.r > 0 ? 'ด้านล่างปีกความดันสูงกว่าด้านบน กระแสจึงม้วนขึ้นอ้อมปลายปีกทั้งสองข้าง' : 'มุมติดลบ ด้านบนปีกความดันสูงกว่า กระแสจึงม้วนลงอ้อมปลายปีกทั้งสองข้าง';
  if (f.floor && f.o.length > 1) return 'เทียบกระแสที่ลอดช่องระหว่างอาคารกับกระแสด้านหลังอาคาร';
  if (k === 'house' || (k === 'box' && f.floor)) return back ? 'กระแสอ้อมสองข้างและข้ามหลังคา แล้ววนย้อนด้านหลังอาคาร' : 'กระแสอ้อมสองข้างและข้ามหลังคา';
  if (k === 'post') return back ? 'กระแสแยกอ้อมเสาสองข้าง แล้ววนย้อนด้านหลังเสา' : 'กระแสแยกอ้อมเสาสองข้าง แล้วบรรจบกันด้านหลัง';
  if (k === 'box') return back ? 'กระแสปะทะผิวหน้า หลุดออกที่ขอบ แล้ววนย้อนด้านหลังกล่อง' : 'กระแสอ้อมกล่องแล้วบรรจบกันด้านหลัง';
  return back ? 'กระแสไหลเร็วขึ้นข้างทรงกลม หลุดออกจากผิว แล้ววนย้อนด้านหลัง' : 'กระแสไหลแนบผิวทรงกลม แล้วบรรจบกันด้านหลัง';
}
/* Thai lines break only at the spaces */
function fl3Say(e, t) { if (e.dataset.t === t) return; e.dataset.t = t; e.textContent = ''; if (UI_LANG !== 'th') { e.textContent = t; return; } t.split(' ').forEach((x, i) => { if (i) e.appendChild(document.createTextNode(' ')); const s = flEl('span', '', x); s.style.whiteSpace = 'nowrap'; e.appendChild(s); }); }
function fl3Read(r) {
  if (!r.ro) return; const f = r.f, Re = fl3Re(f), K = r.run ? fl3Known(r, r.run.nx) : 0; let L = [['Re', Re >= 1e4 ? flSci(Re) : String(+Re.toPrecision(3))]];
  if (K && r.avg && (r.run.t - (r.run.chg || 0)) * r.run.u / r.run.nx > 3) { const c = r.avg[0] * K; L.push(['C_D', c.toFixed(c < 1 ? 2 : 1)], ['แรงต้าน', flU(c * 0.5 * FL_FL[f.fl][1] * f.U * f.U * fl3Area(f.o[0]) * f.w * f.w, 'N')]); }
  if (f.un) L = [['ความเร็วที่เขียนไว้ยังไม่ได้อ่าน', 'เลื่อนตั้งเองได้']];
  const s = L.map(([k, v]) => '<span><i>' + (k === 'C_D' ? 'C<sub>D</sub>' : esc(k)) + '</i> <b>' + esc(v) + '</b></span>').join(''); if (r.roS !== s) { r.roS = s; r.ro.innerHTML = s; }
  fl3Say(r.say, fl3Words(r)); fl3Say(r.apx, K ? 'ผลคำนวณโดยประมาณ แรงต้านต่างจากค่าที่ตีพิมพ์ไม่เกินราว 10%' : 'ผลคำนวณโดยประมาณเพื่อการเรียนรู้');
  if (r.inf && r.inf.offsetParent) r.inf.textContent = r.F ? 'ตาราง ' + r.gx + ' x ' + r.gy + ' x ' + r.gz + ' จุด 1 วินาทีบนจอเท่ากับ ' + flTime(f.w / f.U * fl3Rate(f)) + ' จริง' : '';
}
/* what the colours mean, under the picture */
function fl3Key2(r) {
  const f = r.f, k = r.key, L = []; if (f.cut) L.push(f.c === 'p' ? ['ความดัน', 'ต่ำ', 'สูง', FL_LUT.p] : ['ความเร็ว', 'ช้า', 'เร็ว', FL_LUT.v]); else if (f.rk !== 'no') L.push(['ความเร็ว', 'ช้า', 'เร็ว', FL3_LUT]); if (f.sp && !(f.cut && f.c === 'p')) L.push(['ความดันบนผิว', 'ต่ำ', 'สูง', FL_LUT.p]);
  k.textContent = ''; for (const [n, a, b, l] of L) { const s = flEl('span', 'fl3k'), g = flEl('i'); g.style.background = fl3Bar(l); s.append(flEl('b', '', n), flEl('span', '', a), g, flEl('span', '', b)); k.appendChild(s); }
}

/* ---------- the still picture ---------- */
/* a small quick run (32 by 16 by 16) for a box that has not run yet */
function fl3Quick(f) { const C = fl3Here(), c = fl3Set(f, 32); C.serve({ op: 'make', id: '__q3', nx: 32, u: c.u, nu: c.nu, o: fl3Shapes(f), floor: !!f.floor }); const m = C.serve({ op: 'run', id: '__q3', ms: 0, max: 260, want: { v: 1, p: 1 } }); C.serve({ op: 'free', id: '__q3' }); return { F: m.v, Pr: m.p, gx: m.nx, gy: m.ny, gz: m.nz, fu: c.u }; }
const fl3Title = (f) => String((f && f.t) || 'การไหลสามมิติ').replace(/[<>]/g, '').slice(0, 60);
function fl3Still(it) {
  const f = fl3Clean(it.fluid), w0 = Math.max(240, it.w || 620), w = w0 - 2 * FL_SIDE, h = Math.round(w * FL3_H), c = flSvgCtx(), live = FL3R.get(it.id), p = f.sp || (f.cut && f.c === 'p'); const bare = plainIt(it); let r = { f, cam: FL3_CAM, avg: null, bare };
  try { if (live && live.F && (live.age || 0) > 1 && (!p || live.Pr)) Object.assign(r, { F: live.F, Pr: live.Pr, p0: live.p0, gx: live.gx, gy: live.gy, gz: live.gz, fu: live.fu, avg: live.avg, age: live.age }); else { Object.assign(r, fl3Quick(f)); fl3Zero(r, { p: r.Pr, nx: r.gx, ny: r.gy, nz: r.gz }); } } catch (e) { r = { f, cam: FL3_CAM, bare }; }
  try { fl3Soft(c, w, h, r, { svg: 1, cam: FL3_CAM }); } catch (e) { /* the frame is enough */ }
  const Re = fl3Re(f), L = f.un ? [FL_FL[f.fl][0]] : ['Re ' + (Re >= 1e4 ? flSci(Re) : +Re.toPrecision(3)), FL_FL[f.fl][0], 'ความเร็ว ' + flSpeed(f.U)], H = FL_HEAD + h + 40;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w0 + ' ' + H + '"><rect x="0.5" y="0.5" width="' + (w0 - 1) + '" height="' + (H - 1) + '" rx="12" ' + (bare ? 'fill="none"' : 'fill="#FFFFFF" stroke="#D6DCE4"') + '/><text x="' + FL_SIDE + '" y="33" font-size="16" font-weight="bold" font-family="Sarabun, sans-serif" fill="#14181F">' + esc(fl3Title(it.fluid)) + '</text><g transform="translate(' + FL_SIDE + ' ' + FL_HEAD + ')"><rect x="0" y="0" width="' + w + '" height="' + h + '" fill="' + (bare ? 'none' : '#FDFDFB') + '"/>' + c.out.join('') + '</g><text x="' + FL_SIDE + '" y="' + (H - 14) + '" font-size="14" font-family="Sarabun, sans-serif" fill="#39424F">' + esc(L.join('   ')) + '</text></svg>';
}

/* ---------- the box ---------- */
const fl3FlowKey = (f) => JSON.stringify([f.o, f.floor, f.fl, f.U, f.w]);
function fl3Save(r, fn) {
  const it0 = findItem(r.id), k0 = fl3FlowKey(r.f); if (!it0) return; if (fn) { fn(r.f); if (fl3FlowKey(r.f) !== k0) fl3Wake(r, true); } const before = clone(S.page.items || []), items = clone(before), it = items.find((x) => x.id === r.id); it.fluid = fl3Pack(r.f, it0.fluid && it0.fluid.t); r.f = fl3Clean(it.fluid); r.dirty = true;
  if (JSON.stringify(it.fluid) === JSON.stringify(fl3Pack(it0.fluid, it0.fluid && it0.fluid.t))) { fl3Wake(r); return; } try { it.svg = fl3Still(it); } catch (e) { /* the picture before stays */ } setItems(items, before);
}
/* a stopped box works out its new picture out of sight, then shows it */
function fl3Wake(r, flow) { r.need = 1; if (!r.playing && flow) { r.once = true; r.next = 0; r.since = r.run ? r.run.t : 0; } fl3Kick(); }
function fl3Css1() {
  if ($('#fl3Css')) return; const s = document.createElement('style'); s.id = 'fl3Css';
  s.textContent = '.item.flbox .fl3key{display:flex;flex-wrap:wrap;gap:4px 22px;margin:8px 2px 0;font-size:calc(13px*var(--k,1));color:#5A6472}.item.flbox .fl3k{display:inline-flex;align-items:center;gap:7px;white-space:nowrap}.item.flbox .fl3k b{color:#14181F;font-weight:600}.item.flbox .fl3k i{display:block;width:calc(92px*var(--k,1));height:calc(9px*var(--k,1));border-radius:3px}'
    + '.item.flbox .fl3say{margin:7px 2px 0;font-size:calc(14.5px*var(--k,1));line-height:1.5;color:#14181F}.item.flbox .fl3say.s{margin-top:1px;font-size:calc(13px*var(--k,1));color:#5A6472}.item.flbox .fl3row .flsl{min-width:min(100%,calc(150px*var(--k,1)))}.item.flbox .fl3row .fl3sl{min-width:min(100%,calc(235px*var(--k,1)))}.item.flbox .fl3cv{cursor:grab}.item.flbox .fl3cv:active{cursor:grabbing}';
  document.head.appendChild(s);
}
function fl3Build(d, it) {
  flCss(); fl3Css1(); let r = FL3R.get(it.id); const f = fl3Clean(it.fluid);
  if (!r) { r = { id: it.id, f, cam: Object.assign({}, FL3_CAM), playing: animOn() && !matchMedia('(prefers-reduced-motion: reduce)').matches, touch: 0 }; r.once = !r.playing; r.save = (fn) => fl3Save(r, fn); r.wake = () => { const k = r.keep; r.keep = 0; fl3Wake(r, !k); }; FL3R.set(it.id, r); }
  const anew = fl3FlowKey(f) !== fl3FlowKey(r.f) || (!r.Pr && r.F && (f.sp || (f.cut && f.c === 'p'))); r.f = f; r.bare = plainIt(it); if (anew) fl3Wake(r, true);
  d.classList.remove('svg'); d.classList.add('graph', 'sim', 'live', 'no-ink', 'flbox'); if (S.present || S.show) d.classList.add('look'); if (!r.host) fl3Make(r); r.host[0].firstChild.textContent = fl3Title(it.fluid);
  d.textContent = ''; for (const e of r.host) d.appendChild(e); r.el = d; if (!r.touch) r.touch = performance.now(); r.cv.style.aspectRatio = '1000 / ' + 1000 * FL3_H; if (!('aspectRatio' in r.cv.style)) r.cv.style.height = Math.round(((it.w || 620) - 2 * FL_SIDE) * FL3_H) + 'px';
  { const pg = $('#page'), z = pg ? pg.getBoundingClientRect().width / W : 1; d.style.setProperty('--k', String(z > 0.05 ? Math.max(1, Math.min(3.1, 0.98 / z)) : 1)); flBtns(d, z); }
  for (const g of r.sync) g(); r.dirty = true; r.off = null; r.need = 1; fl3Key2(r); fl3Read(r); fl3Kick();
}
function fl3Play(r, on) { r.playing = on; r.touch = performance.now(); if (on) r.once = false; if (r.pb) r.pb.textContent = on ? 'หยุด' : 'เล่น'; r.need = 1; fl3Kick(); }
function fl3Make(r) {
  r.sync = []; const f = r.f, head = flEl('div', 'gh'), ti = flEl('span'), sb = flEl('span', 'sbtns'), pb = r.pb = flEl('button', '', r.playing ? 'หยุด' : 'เล่น'), rb = flEl('button', '', 'เริ่มใหม่'), mb = flEl('button', '', 'ปรับ'); pb.dataset.s = 'play'; head.append(ti, sb); sb.append(pb, rb, mb);
  const cv = r.cv = flEl('canvas', 'flcv fl3cv'), row = flEl('div', 'flrow'), more = flEl('div', 'flmore'); r.key = flEl('div', 'fl3key'); r.ro = flEl('div', 'sro'); r.say = flEl('div', 'fl3say'); r.apx = flEl('div', 'fl3say s'); more.hidden = true; mb.setAttribute('aria-expanded', 'false'); cv.setAttribute('role', 'img'); r.sync.push(() => cv.setAttribute('aria-label', head.firstChild.textContent));
  pb.onclick = () => fl3Play(r, !r.playing); rb.onclick = () => { r.touch = performance.now(); fl3Quit(r.run); fl3Quit(r.up); r.run = r.up = r.F = r.Pr = r.T = r.avg = null; r.age = 0; r.shown1 = 0; r.pvN = 0; r.cam = Object.assign({}, FL3_CAM); fl3Wake(r, true); fl3Read(r); }; mb.onclick = () => { more.hidden = !more.hidden; mb.setAttribute('aria-expanded', more.hidden ? 'false' : 'true'); r.touch = performance.now(); fl3Read(r); };
  const line = (...a) => { const l = flEl('div', 'flrow'); l.append(...a); more.appendChild(l); };
  const spd = flSlide(r, 'ความเร็วเข้า', { log: 1, lo: (g) => g.Um / 25, hi: (g) => g.Um * 25, get: (g) => g.U, set: (g, v) => { g.U = v; delete g.un; }, show: (v, g) => (g && g.un ? '?' : flSpeed(v)) }), ang = flSlide(r, 'มุมปะทะ', { lo: -20, hi: 30, d: 1, get: (g) => (fl3Wing(g) ? fl3Wing(g).r : 0), set: (g, v) => { if (fl3Wing(g)) fl3Wing(g).r = v; }, show: (v) => v + '°', no: (g) => !fl3Wing(g) });
  const size = flSlide(r, fl3Lname(f), { log: 1, lo: (g) => fl3Lrange(g)[0], hi: (g) => fl3Lrange(g)[1], get: (g) => g.w * fl3L(g), set: (g, v) => { g.w = v / fl3L(g); }, show: (v) => flLen(v) });
  const cut = flPickSel(r, 'แผ่นตัด', [['', 'ไม่แสดง'], ['len', 'ตามยาว'], ['cross', 'ตามขวาง'], ['lev', 'แนวราบ']], (g) => g.cut, (g, v) => { g.cut = v; if (v === 'cross') g.at = Math.min(0.95, g.o[0].x + g.o[0].a / 2 + 0.08); else if (v) g.at = 2 * (v === 'len' ? g.o[0].z : g.o[0].y); }), cc = flPickSel(r, 'สีบนแผ่นตัด', [['v', 'ความเร็ว'], ['p', 'ความดัน']], (g) => g.c, (g, v) => { g.c = v; });
  /* moving the plane changes the picture, not the flow */
  const pos = flSlide(r, 'ตำแหน่ง', { lo: 0, hi: 1, d: 0.01, get: (g) => g.at, set: (g, v) => { g.at = v; r.keep = 1; }, show: (v) => Math.round(v * 100) + '%', no: (g) => !g.cut }); r.sync.push(() => { cc.hidden = !r.f.cut; });
  row.classList.add('fl3row'); for (const e of [spd, ang, pos]) e.classList.add('fl3sl'); row.append(spd, ang, cut, flChip(r, 'สีความดันบนผิว', (g) => g.sp, (g) => { g.sp = g.sp ? 0 : 1; }), pos);
  line(flPickSel(r, 'ของไหล', FL3_FL.map((k) => [k, FL_FL[k][0]]), (g) => g.fl, (g, v) => { g.fl = v; }), size); line(flPickSel(r, 'ปล่อยอนุภาคจาก', [['h', 'ราวแนวนอน'], ['v', 'ราวแนวตั้ง'], ['all', 'ทั่วทั้งกล่อง'], ['no', 'ไม่แสดง']], (g) => g.rk, (g, v) => { g.rk = v; }), flChip(r, 'ลูกศรแรง', (g) => g.frc, (g) => { g.frc = g.frc ? 0 : 1; }), cc);
  const n1 = flEl('div', 'flnote'), n2 = flEl('div', 'flnote'); fl3Say(n1, 'ลากด้วยนิ้วเดียวเพื่อหมุน กางสองนิ้วเพื่อขยาย แตะสองครั้งเพื่อกลับมุมเริ่ม จุดสีน้ำเงินเลื่อนราวปล่อยอนุภาค จุดสีแดงเลื่อนแผ่นตัด'); fl3Say(n2, 'คำนวณในเครื่องนี้บนตารางหยาบ จึงใช้ดูลักษณะการไหล ไม่ใช่ผลรับรองทางวิศวกรรม'); more.append(n1, n2);
  if (ivOn()) { const vb = flEl('button', 'chip', tr('รุ่น', 'Versions')); vb.onclick = () => ivOpen(r.id); more.appendChild(vb); } r.inf = flEl('button', 'flinf'); r.inf.title = 'คัดลอกบันทึก'; r.inf.onclick = () => logOut('fluid log ' + VERSION + ' ' + navigator.userAgent + '\n' + FLU.log()); more.appendChild(r.inf);
  r.host = [head, cv, r.key, row, r.ro, r.say, r.apx, more]; fl3Hands(cv, r);
  if (window.ResizeObserver) new ResizeObserver(() => { r.need = 1; fl3Kick(); }).observe(cv);
}
/* one finger (or the mouse) turns, two make it larger, a double tap goes back; the two knobs are taken first. The pen writes on the box
   by the app's own way (boxink) */
function fl3Hands(cv, r) {
  const pts = new Map(); let d0 = 0, z0 = 1, tap = 0, knob = null, moved = 0; const see = () => { r.need = 1; fl3Kick(); };
  const at = (e) => { const b = cv.getBoundingClientRect(), k = cv.clientWidth / (b.width || 1); return [(e.clientX - b.left) * k, (e.clientY - b.top) * k]; };
  cv.addEventListener('pointerdown', (e) => {
    if (S.present || S.show || e.button > 0 || S.tool === 'lasso' || S.tool === 'laser') return; e.stopPropagation(); e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } if (e.isPrimary) pts.clear(); pts.set(e.pointerId, [e.clientX, e.clientY]); r.touch = performance.now(); FL3.drag = true; const p = at(e);
    if (pts.size === 1) { moved = 0; knob = null; for (const k of ['cut', 'rk']) { const h = r.hd && r.hd[k]; if (h && Math.hypot(h[0] - p[0], h[1] - p[1]) < (e.pointerType === 'mouse' ? 13 : 26) * cv.clientWidth / (cv.getBoundingClientRect().width || 1)) knob = k; } } else { knob = null; const [a, b] = [...pts.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = r.cam.zoom; }
  });
  cv.addEventListener('pointermove', (e) => {
    const o = pts.get(e.pointerId); if (!o) return; e.stopPropagation(); const dx = e.clientX - o[0], dy = e.clientY - o[1], k = cv.clientWidth / (cv.getBoundingClientRect().width || 1); pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.hypot(dx, dy); const f = r.f, c = r.cam;
    if (pts.size >= 2) { const [a, b] = [...pts.values()]; if (d0 > 8) c.zoom = fl3Clamp(z0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / d0, 0.6, 4); }
    else if (knob && r.camN) { /* along the way the thing can go, as it is seen */ const ax = knob === 'rk' ? (f.rk === 'h' ? 1 : 2) : { len: 2, cross: 0, lev: 1 }[f.cut], q = [0.5, 0.25, 0.25], A = r.camN.to(...q); q[ax] += 0.1; const B = r.camN.to(...q), u = B[0] - A[0], v = B[1] - A[1], s = u * u + v * v > 30 ? (dx * k * u + dy * k * v) / (u * u + v * v) * 0.1 : 0, g = ax ? 2 * s : s; if (knob === 'rk') { f.rp = fl3Clamp(f.rp + g, 0.02, 0.98); r.T = null; } else f.at = fl3Clamp(f.at + g, 0, 1); for (const h of r.sync) h(); }
    else { c.yaw -= dx * 0.009; c.pitch = fl3Clamp(c.pitch + dy * 0.009, -0.5, 1.5); } see();
  });
  const up = (e) => { if (!pts.delete(e.pointerId)) return; e.stopPropagation(); if (pts.size) { d0 = 0; return; } FL3.drag = false; if (knob) { knob = null; fl3Save(r); return; } const t = performance.now(); if (e.type === 'pointerup' && moved < 8) { if (t - tap < 340) { r.cam = Object.assign({}, FL3_CAM); tap = 0; } else tap = t; } else tap = 0; see(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { if (S.present || S.show) return; e.preventDefault(); e.stopPropagation(); r.cam.zoom = fl3Clamp(r.cam.zoom * Math.exp(-e.deltaY * 0.0015), 0.6, 4); see(); }, { passive: false });
}

/* ---------- into the part: a box with d: 3 goes here, all others where they went before ---------- */
{ const two = Object.assign({}, FLU), is = (it) => !!(it && it.fluid && it.fluid.d === 3), rt = (id) => FL3R.get(id);
  Object.assign(FLU, {
    build(d, it) { if (!is(it)) return two.build(d, it); if (!fl3On()) { d.innerHTML = cleanSvg(it.svg) || ''; return; } fl3Build(d, it); },
    still: (it) => (is(it) ? fl3Still(it) : two.still(it)), read: (id) => rt(id) || two.read(id),
    out(d, it) { if (!is(it)) return two.out(d, it); d.innerHTML = cleanSvg(it.svg) || ''; const r = rt(it.id); if (r && r.shown && r.cv.isConnected) { const c = document.createElement('canvas'); c.width = r.cv.width; c.height = r.cv.height; try { c.getContext('2d').drawImage(r.cv, 0, 0); } catch (e) { return; } c.style.cssText = 'position:absolute;left:' + FL_SIDE + 'px;top:' + FL_HEAD + 'px;width:' + ((it.w || 620) - 2 * FL_SIDE) + 'px;height:auto'; d.appendChild(c); } },
    noWorker: () => { two.noWorker(); fl3Lost(); }, playing: (id) => { const r = rt(id); return r ? r.playing : two.playing(id); }, play(id, on) { const r = rt(id); if (r) fl3Play(r, on); else two.play(id, on); },
    log() { const L = []; for (const r of FL3R.values()) if (r.run) L.push('fluid3 ' + (FL3.dead ? 'page' : 'worker') + ' ' + (r.kind || '') + ' ' + r.run.nx + (r.up ? '>' + r.up.nx : '') + ' step ' + (r.run.sm || 0).toFixed(2) + ' ms passes ' + fl3Cross(r.run).toFixed(1) + ' draw ' + (r.how || '') + ' ' + (r.draw || 0).toFixed(1) + ' ms wait ' + (r.wait || 0).toFixed(1) + ' frames size ' + r.cv.width + 'x' + r.cv.height + ' lost ' + FL3G.lost + ' broke ' + (r.bad || 0) + (FL3G.why ? ' ' + FL3G.why : '')); return two.log() + (L.length ? '; ' + L.join('; ') : ''); },
    insert(f, at) { if (!f || f.d !== 3) return two.insert(f, at); if (!S.page || !fl3On()) return; const pg = $('#page'), small = pg && pg.getBoundingClientRect().width / W < 0.6, w = small ? W - 24 : Math.min(640, W - 24), g = fl3Pack(Object.assign({ Um: f.U }, f), fl3Title(f)), it = Object.assign({ type: 'svg', tfit: 1, w, fluid: g }, plainOn() ? { fr: 0 } : {}), [x, y] = at || viewSpot(w, w * FL3_H + (small ? 790 : 230)); it.x = x; it.y = y; it.svg = fl3Still(it); addItem(it); }
  });
}

/* ---------- orders for a model whose things to change are values with names (task 1.4, docs/ops.md; in the parts magnet, circuit, fluid) ----------
   "เพิ่มกระแสเป็น 3 แอมป์", "แรงขึ้นอีกหน่อย", "ลดความต้านทานลงครึ่งหนึ่ง", "ใส่แกนเหล็ก แล้วกลับขั้ว": which value, more or less, and by how much, read on
   this device. The kind gives its values (qvRead's K), each { k, id, n: name, w: words as a pattern, v now, lo, hi of its scale, min,
   max it can have, u: unit, lin, int, st, up, dn, me, must, sv, no, rel };
   up and dn: what is said without naming the value ("แรงขึ้น"), me: whose it is (must: only with that), sv: said like that it may be a remark, so only
   for a box in hand; no: why it cannot be set, rel: why not to a number; lin: more is a step on its scale and not a share of it (an angle, a value
   that goes through zero); and its switches { k, id, w, on, say: [pattern for on, pattern for off] }, choices { k, w, opts: [[id, pattern]] }.
   The whole sentence has to be the order: a word left over and it is talk, for the others to answer ---------- */
/* a unit as it is said: [its base unit, how many of that, the words]. The longest that fits is taken */
const QV_U = [['A', 1e-3, 'มิลลิ(?:แอมแปร์|แอมป์|แอม)|ma'], ['A', 1e-6, 'ไมโคร(?:แอมแปร์|แอมป์)|[uµμ]a'], ['A', 1, 'แอมแปร์|แอมป์|แอม|amperes?|amps?|a'], ['V', 1e3, 'กิโลโวล(?:ต์|ท์)?|kv'], ['V', 1e-3, 'มิลลิโวล(?:ต์|ท์)?|mv'], ['V', 1, 'โวล(?:ต์|ท์|ต)?|volts?|v'],
  ['Ω', 1e6, 'เมก(?:ะ|กะ)?โอ(?:ห์ม|หม์|ม)|mω|megaohms?'], ['Ω', 1e3, 'กิโลโอ(?:ห์ม|หม์|ม)|kω|kiloohms?|k'], ['Ω', 1, 'โอ(?:ห์ม|หม์|ม)|ohms?|ω'], ['T', 1e-3, 'มิลลิเทสลา?|mt'], ['T', 1, 'เทสล่?า|teslas?|t'], ['F', 1e-3, 'มิลลิฟารัด|mf'], ['F', 1e-6, 'ไมโคร(?:ฟารัด)?|[uµμ]f'], ['F', 1e-9, 'นาโนฟารัด|nf'], ['F', 1e-12, 'พิโคฟารัด|pf'], ['F', 1, 'ฟารัด|f'], ['H', 1e-3, 'มิลลิเฮนรี่?|mh'], ['H', 1, 'เฮนรี่?|h'],
  ['m/s', 1 / 3.6, 'กิโล(?:เมตร)?(?:ต่อ|/)ชั่วโมง|กม\\.?(?:ต่อ|/)ชม\\.?|km/?h'], ['m/s', 0.01, 'เซน(?:ติเมตร|ต์)?(?:ต่อ|/)วินาที|ซม\\.?/วินาที|cm/s'], ['m/s', 1e-3, 'มิล(?:ลิเมตร)?(?:ต่อ|/)วินาที|mm/s'], ['m/s', 1, 'เมตร(?:ต่อ|/)วินาที|m/s'], ['/s', 1 / 60, 'รอบ(?:ต่อ|/)นาที|rpm'], ['/s', 1, 'รอบ(?:ต่อ|/)วินาที'], ['Hz', 1e6, 'เมกะเฮิร์?(?:ตซ์|ซ)|mhz'], ['Hz', 1e3, 'กิโลเฮิร์?(?:ตซ์|ซ)|khz'], ['Hz', 1, 'เฮิร์?(?:ตซ์|ซ)|hz'],
  ['kg/m³', 1000, 'กรัมต่อ(?:ลูกบาศก์เซนติเมตร|มิลลิลิตร|ซีซี)|g/cm[³3]'], ['kg/m³', 1, 'กิโลกรัมต่อ(?:ลูกบาศก์เมตร|คิว)|kg/m[³3]'], ['N·m', 1, 'นิวตันเมตร|n·?m'], ['cm²', 1, 'ตาราง(?:เซนติเมตร|เซน)|cm[²2]'], ['m', 1e-3, 'มิลลิเมตร|มิลลิ|มิล|มม\\.?|mm'], ['m', 0.01, 'เซนติเมตร|เซนต์|เซน|ซม\\.?|cm'], ['m', 1, 'เมตร|m'], ['g', 1000, 'กิโลกรัม|กิโล|กก\\.?|kg'], ['g', 1, 'กรัม|g'],
  ['s', 1, 'วินาที|วิ|seconds?|s'], ['N', 1, 'รอบ|ขด|turns?'], ['°', 1, 'องศา|degrees?|°'], ['%', 1, 'เปอร์เซ็นต์|เปอร์เซนต์|percent|%'], ['x', 1, 'เท่า(?:ตัว)?|times']].map(([d, f, w]) => [d, f, w, new RegExp('^(?:' + w + ')(?![a-z])')]);
/* the unit a kind writes its value in, as a base unit and a factor: mm of a gap is m times 0.001 */
const QV_IS = { A: ['A', 1], V: ['V', 1], 'Ω': ['Ω', 1], T: ['T', 1], F: ['F', 1], H: ['H', 1], Hz: ['Hz', 1], 'm/s': ['m/s', 1], 'รอบต่อวินาที': ['/s', 1], 'รอบ': ['N', 1], cm: ['m', 0.01], mm: ['m', 1e-3], m: ['m', 1], kg: ['g', 1000], g: ['g', 1], s: ['s', 1], 'N·m': ['N·m', 1], 'cm²': ['cm²', 1], '%': ['%', 1], '°': ['°', 1], 'kg/m³': ['kg/m³', 1], 'เท่า': ['x', 1] };
const QV_TH = { A: 'แอมแปร์', V: 'โวลต์', 'Ω': 'โอห์ม', T: 'เทสลา', F: 'ฟารัด', H: 'เฮนรี', Hz: 'เฮิรตซ์', 'm/s': 'เมตรต่อวินาที', cm: 'เซนติเมตร', mm: 'มิลลิเมตร', m: 'เมตร', kg: 'กิโลกรัม', g: 'กรัม', s: 'วินาที', '°': 'องศา', '%': 'เปอร์เซ็นต์' };
const QV_D = { 'ศูนย์': 0, 'หนึ่ง': 1, 'เอ็ด': 1, 'สอง': 2, 'ยี่': 2, 'สาม': 3, 'สี่': 4, 'ห้า': 5, 'หก': 6, 'เจ็ด': 7, 'แปด': 8, 'เก้า': 9 }, QV_M = { 'สิบ': 10, 'ร้อย': 100, 'พัน': 1000, 'หมื่น': 10000, 'แสน': 100000 };
const QV_DW = Object.keys(QV_D).concat(Object.keys(QV_M)).join('|'), QV_UW = QV_U.map((x) => x[2]).filter((x) => /[ก-๙]/.test(x)).join('|');
function qvWord(w) { /* สองร้อยห้าสิบ, สามจุดห้า */
  const [a, b] = w.split('จุด'), part = (s) => { let n = 0, d = null; for (const m of s.match(new RegExp(QV_DW, 'g')) || []) { if (m in QV_D) d = QV_D[m]; else { n += (d == null ? 1 : d) * QV_M[m]; d = null; } } return n + (d || 0); };
  return b ? part(a) + '.' + (b.match(new RegExp(QV_DW, 'g')) || []).map((x) => QV_D[x]).join('') : String(part(a));
}
/* what is said in one way: small letters, no spaces but between two numbers, spoken numbers as digits, politeness off */
function qvNorm(t) {
  let s = String(t == null ? '' : t).toLowerCase().replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d)).replace(/[−–]/g, '-').replace(/(\d),(?=\d{3})/g, '$1').replace(/[“”"'!]/g, '').replace(/×/g, 'x').replace(/[₀-₉]/g, (d) => '₀₁₂₃₄₅₆₇₈₉'.indexOf(d)).replace(/ํา/g, 'ำ').replace(/เเ/g, 'แ').trim();
  s = s.replace(/(ครึ่ง|นิด)หนึ่ง/g, (a, b) => (b === 'นิด' ? 'นิดนึง' : b)).replace(/(\d)\s+(?=\d)/g, '$1|').replace(/([a-z])\s+(?=[a-z])/g, '$1_').replace(/\s+/g, '').replace(/ๆ/g, '');
  s = s.replace(new RegExp('((?:' + QV_DW + ')+(?:จุด(?:' + QV_DW + ')+)?)(?=ครึ่ง|' + QV_UW + '|$)', 'g'), (m, w, i, all) => (w === 'พัน' && !i ? w : /^(?:สอง|สาม|ห้า|พัน|หก)$/.test(w) && i && !/(?:เป็น|เหลือ|อีก|ที่|ละ|เท่ากับ|ประมาณ|สัก|ไป|\D)$/.test(all.slice(0, i)) ? w : qvWord(w))).replace(/(\d)ครึ่ง/g, '$1.5');
  for (let i = 0; i < 5; i++) s = s.replace(/^(?:ช่วย|ขอ(?!ง|ดู)|ลอง(?!จิ)|รบกวน|เอ้า|โอเค|งั้น|คราวนี้|ทีนี้|ต่อไป|อยากให้|อยากได้|please_?|can_you_?)/, '').replace(/(?:ให้หน่อย|ให้ที|ได้ไหม|ได้มั้ย|ทีสิ|นะ|ครับ|คับ|ค่ะ|คะ|จ้า|จ้ะ|ซิ|สิ|เลย|ด้วย|ดู|_?please)$/, '').replace(/(นา)?ที$/, (a, b) => (b ? a : '')); return s;
}
/* never an order: questions, what has happened, what would happen, reasons, what is not to be done */
const QV_TALK = /ไหม|มั้ย|หรือ|ทำไม|อะไร|ยังไง|อย่างไร|เท่าไ|เท่าใด|กี่|\?|ถ้า|หาก(?!ัน)|เมื่อ|เพราะ|เนื่อง|ดังนั้น|แสดงว่า|หมายความ|เกิด(?!เป็น)|จะ(?!ให้)|เคย|แล้ว(?:นะ|ล่ะ|จ้า|ค่ะ|ครับ)*$|อย่า(?!ง)|ไม่ต้อง|ห้าม|กำลัง|สมมติ|สังเกต|เห็น|คือ|เรียกว่า|สูตร|นิยาม|ข้อ\d|หน้า(?:ที่|\d|นี้)|โจทย์|นักเรียน|เด็ก|คาบ|สอบ|การบ้าน|(?:^|_)(?:why|how|what|when|if|should|because|is|does|will)(?:_|$)/;
const QV_DO = '(?:ปรับ|ตั้ง(?:ค่า)?|เปลี่ยน|แก้|ทำ|ให้|ใส่|กำหนด|เอา|set_?|change_?|make_?|turn_?)', QV_UP = '(?:เพิ่ม|เร่ง|ขยาย|increase_?|raise_?|turn_up_?)', QV_DN = '(?:ลด|หรี่|ผ่อน|เบา|decrease_?|reduce_?|lower_?|turn_down_?)';
const QV_BIT = '(?:อีก)?(?:สัก|ซัก)?(?:หน่อย|นิดนึง|นิดหนึ่ง|นิดหน่อย|นิดเดียว|เล็กน้อย|นิด|a_bit|a_little)', QV_LOT = '(?:อีก)?(?:เยอะ|มาก|เต็มที่|a_lot|much)+';
const QV_REST = /^(?:ให้|เป็น|ของ|ที่|มัน|ค่า|ตัว|อันนี้|ตัวนี้|นี้|หน่อย|อีก|ขึ้น|ลง|ไป|มา|กว่า(?:นี้|เดิม)?|สัก|ซัก|ประมาณ|ได้|นิด|ใน|วงจร|รูปนี้|ภาพนี้|กล่องนี้|แบบจำลอง|_|the|it|its|of|to|by|up|down|more|less|than|now|\.)*$/;
const qvRx = (p) => new RegExp(p), qvEsc = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* one clause with one order: { o, soft, ask } or null. K the values, W the switches and choices, X more of the kind's own (s) => o */
function qvOne(s0, M, sel) {
  let s = s0.replace(/หน่อย$/, ''), best = null; for (const f of M.own || []) { const r = f(s, sel); if (r) return r; }
  for (const c of M.pick || []) for (const [id, p] of c.opts) { const m = qvRx('^' + (c.pre || QV_DO) + (c.w ? '(?:' + c.w + ')?' : '') + '(?:' + (c.mid || 'เป็น|ไปเป็น|to_') + ')?(?:' + p + ')$').exec(s); if (m && (!c.need || qvRx(c.need).test(s))) return { o: { do: c.do || 'set', k: c.k, to: id }, soft: !!c.soft && !(c.w && qvRx('^' + (c.pre || QV_DO) + '(?:' + c.w + ')(?!$)').test(s)) }; }
  for (const w of M.flip || []) { const only = Object.assign({ do: w.do }, w.x), h = (x) => x && qvRx('^(?:' + x + ')$').test(s); if (h(w.say[0])) return { o: w.plain ? only : { do: w.do || 'show', k: w.k, on: 1 }, soft: !!w.soft }; if (h(w.say[1])) return { o: w.plain ? only : { do: w.do || 'show', k: w.k, on: 0 }, soft: !!w.soft }; if (h(w.say[2])) return { o: w.plain ? only : { do: w.do || 'show', k: w.k, on: w.on ? 0 : 1 }, soft: !!w.soft }; }
  /* a value by its name: the longest name wins; the same name for several parts is asked about */
  s = s0; const L = []; for (const q of M.K) { const m = qvRx('(?:' + q.w + ')').exec(s); if (m && m[0]) L.push([q, m[0].length, m.index, m[0]]); } L.sort((a, b) => b[1] - a[1]);
  if (L.length) {
    const len = L[0][1], at = L[0][2], T = L.filter((x) => x[1] === len && x[2] === at).map((x) => x[0]); s = s.slice(0, at) + '#' + s.slice(at + len); let a = T; if (T.length > 1) { const w = (M.who || (() => null))(s, T); if (w) { a = w.L; s = w.s; } if (a.length > 1 && sel && a.some((q) => q.id === sel)) a = a.filter((q) => q.id === sel); } if (!a.length) return null;
    const r = qvHow(s, a[0]); if (r) { if (a[0].loose && !qvRx(a[0].me).test(s0)) r.soft = true; const o = Object.assign({ do: 'set', k: a[0].k }, a[0].id ? { id: a[0].id } : {}, r.o); if (a.length > 1) { o.id = '?'; return { o, ask: a.map((q) => q.id), soft: r.soft }; } return { o, soft: r.soft }; }
  }
  s = s0; /* no name: "แรงขึ้น", "หมุนช้าลงหน่อย", "แรงไป" */
  for (const q of M.K) for (const [p, d] of [[q.up, 1], [q.dn, -1]]) if (p) {
    const m = qvRx('^(?:' + (q.me ? '(?:' + q.me + ')?' : '') + '(?:ทำ|ปรับ|เร่ง|ให้|มัน|อันนี้|อยาก|เอา|make_it_?)*)(?:' + (q.me ? '(' + q.me + ')?' : '()') + ')(?:ให้|มัน)*(?:' + p + ')(.*)$').exec(s); if (!m) continue; let r = m[2], g = d, own = !!(q.me && qvRx(q.me).test(s)); if (q.must && !own) continue; if (/^(?:เกิน)?ไป(?:หน่อย|นิด|นิดนึง|มาก|เยอะ)?$/.test(r)) { g = -d; r = 'ขึ้น' + (/มาก|เยอะ/.test(r) ? 'มาก' : ''); } else if (!/^(?:ขึ้น|ลง|กว่า|กว่านี้|อีก|_|er)/.test(r) && !/(?:ขึ้น|ลง|er)$/.test(s0)) continue;
    const n = qvAmt(r.replace(/^(?:ขึ้น|ลง|กว่า(?:นี้|เดิม)?)/, ''), q, g); if (n) { best = { o: Object.assign({ do: 'set', k: q.k }, q.id ? { id: q.id } : {}, n), soft: !own || !!q.sv }; if (own) return best; } }
  if (best) return best; { let m; for (const q of M.K) if (q.me && (q.up || q.dn) && (m = qvRx('^เร่ง(?:' + q.me + ')(.*)$').exec(s0))) { const n = qvAmt(m[1].replace(/^ขึ้น/, ''), q, /เร็ว|แรง/.test(q.up) ? 1 : -1); if (n) return { o: Object.assign({ do: 'set', k: q.k }, q.id ? { id: q.id } : {}, n) }; }
    /* "เพิ่มอีก 10 รอบ": by its unit, when only one value here has that */
    if ((m = /^(เพิ่ม|ลด)(?:ขึ้น|ลง)?(?:อีก)?(\d+(?:\.\d+)?)(\D.*)$/.exec(s0))) { const L2 = M.K.filter((q) => !q.no && q.u && QV_IS[q.u] && ((v) => v && !v.u && !QV_REST.test(m[3]))(qvUnit(+m[2], m[3], q))); if (L2.length === 1) return { o: Object.assign({ do: 'set', k: L2[0].k }, L2[0].id ? { id: L2[0].id } : {}, { by: +((m[1] === 'ลด' ? -1 : 1) * qvUnit(+m[2], m[3], L2[0]).to).toPrecision(9) }), soft: true }; } }
  return null;
}
/* how much more or less, said after it: a number with its unit, เท่า, ครึ่งหนึ่ง, เปอร์เซ็นต์, a bit, a lot; null when something else is said */
function qvAmt(r, q, d) {
  let m; if ((m = /^(?:อีก|เป็น|ไป|by_)?(\d+(?:\.\d+)?)(?:เท่า(?:ตัว)?|x|times)(?:ของเดิม|จากเดิม)?(.*)$/.exec(r)) && QV_REST.test(m[2])) return +m[1] > 0 ? { times: d > 0 ? +m[1] : +(1 / m[1]).toPrecision(4) } : null; if ((m = /^(?:อีก)?เท่าตัว(.*)$/.exec(r)) && QV_REST.test(m[1])) return { times: d > 0 ? 2 : 0.5 };
  if ((m = /^(?:เหลือ|ไป|ลง|อีก|เป็น)*ครึ่ง(?:หนึ่ง|นึง|เดียว)?(?:ของเดิม)?(.*)$/.exec(r)) && QV_REST.test(m[1])) return { times: d > 0 ? 1.5 : 0.5 };
  if ((m = /^(?:อีก|by_)?(\d+(?:\.\d+)?)(?:%|เปอร์เซ็?นต์|percent)(.*)$/.exec(r)) && q.u !== '%' && QV_REST.test(m[2])) return { times: +(1 + d * m[1] / 100).toFixed(4) };
  if ((m = /^(เป็น|เหลือ|ไปที่|ถึง|_?to_?)?(?:แค่|เพียง|สัก|ประมาณ)?(?:อีก|by_)?(-?\d+(?:\.\d+)?)(.*)$/.exec(r))) { const v = qvUnit(+m[2], m[3], q); if (!v) return null; return m[1] ? v : Object.assign({ by: +(d * v.to).toPrecision(9) }, v.u ? { u: v.u } : {}); }
  const lot = new RegExp('^' + QV_LOT + '(.*)$').exec(r), bit = new RegExp('^' + QV_BIT + '(.*)$').exec(r); if (lot && QV_REST.test(lot[1])) return qvStep(q, d, 2); if (bit && QV_REST.test(bit[1])) return qvStep(q, d, 0.5); return QV_REST.test(r) ? qvStep(q, d, 1) : null;
}
/* one step that is seen: a share of the value, or of its scale when that goes through zero */
function qvStep(q, d, n) { if (q.lin) return { by: +(d * n * (q.st || (q.hi - q.lo) / 8)).toPrecision(4) }; const f = [0, 1.5, 2.5][n === 2 ? 2 : 1], k = n === 0.5 ? 1.25 : f; return { times: +(d > 0 ? k : 1 / k).toFixed(4) }; }
/* a number and what follows it: { to } in the unit of the value, { u } when that is a unit of something else */
function qvUnit(n, r, q) { let u = null; for (const x of QV_U) { const m = x[3].exec(r); if (m && (!u || m[0].length > u[1].length)) u = [x, m[0]]; } const own = QV_IS[q.u]; if (u && own && u[0][0] !== own[0] && !(u[1] === 'k' && own[0] !== 'Ω')) { const alt = QV_U.find((x) => x[0] === own[0] && x[3].test(r)); if (alt) u = [alt, alt[3].exec(r)[0]]; } const left = u ? r.slice(u[1].length) : r; if (!QV_REST.test(left)) return null; if (!u) return { to: n }; if (own && u[0][0] === own[0]) return { to: +(n * u[0][1] / own[1]).toPrecision(9) }; return { to: n, u: u[1] }; }
/* the clause without the name of the value, which is # now */
function qvHow(s, q) {
  let m; const DO = '(?:' + QV_DO + ')*', FILL = '(?:ให้|ค่า|ของ|the_?|มี)*'; if ((m = qvRx('^' + DO + FILL + QV_UP + FILL + '#(.*)$').exec(s))) { const o = qvAmt(m[1].replace(/^(?:ขึ้น|_)/, ''), q, 1); return o && { o }; } if ((m = qvRx('^' + DO + FILL + QV_DN + FILL + '#(.*)$').exec(s))) { const o = qvAmt(m[1].replace(/^(?:ลง|_)/, ''), q, -1); return o && { o }; }
  if ((m = qvRx('^(' + DO + ')' + FILL + '#(?:ให้|นี้|_)*(?:เพิ่มขึ้น|มากขึ้น|เยอะขึ้น|สูงขึ้น|แรงขึ้น|โตขึ้น|ใหญ่ขึ้น|ยาวขึ้น|เร็วขึ้น|กว้างขึ้น|ลึกขึ้น|เพิ่ม|ขึ้น|มากกว่านี้|สูงกว่านี้|higher|bigger|up)(.*)$').exec(s))) { const o = qvAmt(m[2], q, 1); return o && { o }; }
  if ((m = qvRx('^(' + DO + ')' + FILL + '#(?:ให้|นี้|_)*(?:ลดลง|น้อยลง|ต่ำลง|เบาลง|เล็กลง|สั้นลง|ช้าลง|แคบลง|ตื้นลง|ลด|ลง|น้อยกว่านี้|ต่ำกว่านี้|lower|smaller|down)(.*)$').exec(s))) { const o = qvAmt(m[2], q, -1); return o && { o }; }
  if ((m = /^(?:มัน|นี้)?#(?:มาก|เยอะ|สูง|แรง|เร็ว)(?:เกิน)?ไป(?:หน่อย|นิด|นิดนึง)?$/.exec(s))) return { o: qvStep(q, -1, 1) }; if ((m = /^(?:มัน|นี้)?#(?:น้อย|ต่ำ|เบา|ช้า)(?:เกิน)?ไป(?:หน่อย|นิด|นิดนึง)?$/.exec(s))) return { o: qvStep(q, 1, 1) };
  if ((m = qvRx('^(' + DO + ')' + FILL + '#(?:ให้|นี้|_)*(?:มีค่า|เท่ากับ|เป็น|ไปที่|ไปเป็น|เหลือ|=|ที่|_?to_?|_?at_?)?(?:แค่|สัก|ประมาณ)?(-?\\d+(?:\\.\\d+)?)(.*)$').exec(s))) { if (/^(?:เท่า|x|times)/.test(m[3]) && q.u !== 'เท่า') { return QV_REST.test(m[3].replace(/^(?:เท่า(?:ตัว)?|x|times)(?:ของเดิม)?/, '')) && +m[2] > 0 ? { o: { times: +m[2] }, soft: !m[1] } : null; } const v = qvUnit(+m[2], m[3], q); return v && { o: v, soft: !m[1] && !/#(?:เป็น|=|เท่ากับ|เหลือ|ไปที่)/.test(s) }; }
  if (qvRx('^' + DO + FILL + '#(?:เป็น|เหลือ|ลง)*ครึ่ง(?:หนึ่ง|นึง|เดียว)?(?:ของเดิม)?$').test(s)) return { o: { times: 0.5 } }; if (q.z && qvRx('^(?:ปิด|หยุด|ตัด|เอา)#(?:ออก|ไป)?$').test(s)) return { o: { to: 0 } }; return null;
}
/* the whole sentence. M: { K values, flip switches, pick choices, own readers, who, }. A switch that is plain gives only { do } and its x */
function qvRead(text, M, sel) {
  const raw = String(text || ''); if (!raw.trim() || raw.length > 120) return null; const s = qvNorm(raw); if (!s || QV_TALK.test(s.replace(/^จะให้/, ''))) return null;
  const P = (M.fix ? M.fix(s) : s).split(/แล้วก็|จากนั้นก็|จากนั้น|พร้อมกับ|แล้ว(?=[ก-๙])|และ|_and_|,/).filter(Boolean); if (P.length > 4) return null; const out = { ops: [], sure: true }; let soft = P.length > 0;
  for (const p of P) { const r = qvOne(p.replace(/^(?:ก็|ให้มัน)/, ''), M, sel); if (!r) return null; if (r.ask) { if (out.ask) return null; out.ask = r.ask; } out.ops.push(r.o); if (!r.soft) soft = false; } if (!out.ops.length) return null; if (soft) out.soft = true; return out;
}
/* the values as an AI reads them, and the checking and doing of { do: 'set', k, id?, to | by | times } */
const qvNum = (v) => (typeof v === 'number' && isFinite(v) ? v : null), qvFmt = (v, u) => String(+(+v).toPrecision(4)) + '\u00a0' + (QV_TH[u] || u || '');
function qvCheck(o, K) { /* { c } or { no } */
  const L = K.filter((q) => q.k === o.k && (o.id == null || o.id === 'all' || (Array.isArray(o.id) ? o.id.includes(q.id) : q.id === o.id))); if (!L.length) return { no: K.some((q) => q.k === o.k) ? 'ไม่พบชิ้นนั้น' : 'รูปนี้ไม่มีค่านั้นให้ปรับ' }; if (o.id == null && L.length > 1 && L[0].id) return { no: 'มีหลายชิ้น ต้องบอกว่าชิ้นไหน' };
  const q = L[0]; if (q.no) return { no: q.no }; if (q.rel && o.to != null) return { no: q.rel }; if (o.u) return { no: q.n + 'ใช้หน่วย' + (QV_TH[q.u] || q.u) }; const n = ['to', 'by', 'times'].filter((k) => o[k] != null); if (n.length !== 1 || qvNum(o[n[0]]) == null) return { no: 'ต้องบอกค่าเป็นตัวเลขหนึ่งค่า' }; if (o.to != null && (o.to < q.min || o.to > q.max)) return { no: q.n + 'ตั้งได้ตั้งแต่ ' + qvFmt(q.min, q.u) + ' ถึง ' + qvFmt(q.max, q.u) }; if (o.times != null && !(o.times > 0 && o.times <= 1000)) return { no: 'จำนวนเท่าต้องมากกว่าศูนย์' };
  const c = { do: 'set', k: q.k }; if (o.id != null) c.id = o.id; c[n[0]] = o[n[0]]; return { c };
}
/* the new value: kept inside what it can be; at: it stands at the end of its scale already */
function qvNew(q, o) { /* in the unit it is said in */ let v = o.to != null ? o.to : o.times != null ? q.v * o.times : q.v + o.by; if (o.times != null && q.v === 0) v = o.times > 1 ? (q.st || (q.hi - Math.max(0, q.lo)) / 10) : 0; if (o.to == null) { const a = Math.min(q.min, q.v), b = Math.max(q.max, q.v); v = Math.min(b, Math.max(a, v)); if (q.int && Math.round(v) === q.v && (o.by || o.times !== 1)) v = q.v + ((o.by != null ? o.by > 0 : o.times > 1) ? 1 : -1); v = Math.min(b, Math.max(a, v)); } if (q.int) v = Math.round(v); return +v.toPrecision(o.to != null ? 6 : 3); }

/* ---------- orders for moving fluids (task 1.4, docs/ops.md; part "fluid", switch "opfluid") ----------
   "ลมแรงขึ้น", "เปลี่ยนเป็นน้ำผึ้ง", "เพิ่มมุมปะทะเป็น 15 องศา". The box is changed in its own way (flSave, one step of undo): the stream goes on running and
   the measured comparisons of the box stay what they are. The scales are those of its sliders */
const FO_ME = '(?:สาย|กระแส)?(?:ลม|น้ำ|อากาศ)|กระแส(?:น้ำ|ลม)?|ของไหล|ของเหลว|การไหล', FO_F = { water: 'น้ำ(?:เปล่า|จืด)?|water', sea: 'น้ำทะเล|น้ำเค็ม|sea_?water', air: 'อากาศ|ลม|air', oil: 'น้ำมัน(?:พืช)?|oil', glyc: 'กลีเซอ(?:รีน|รอล)|glycerin', honey: 'น้ำผึ้ง|honey' };
const FO_B = { 60: 'โฟม', 650: 'ไม้', 917: 'น้ำแข็ง', 985: 'คน', 2700: 'อะลูมิเนียม|อลูมิเนียม', 7870: 'เหล็ก|โลหะ' }, FO_OBJ = { car: 'รถ(?:ยนต์)?|car', bld: 'อาคาร|ตึก|building', wing: 'ปีก(?:เครื่องบิน)?|wing', cyl: 'วงกลม|ทรงกระบอก|เสา(?:กลม)?', sq: '(?:กล่อง)?สี่เหลี่ยม' };
const FO_SHOW = '(?:แสดง|เปิด|โชว์|ขอดู|ใส่|show_)', FO_HIDE = '(?:ซ่อน|ปิด|เลิกแสดง|เอา|ลบ|hide_)', foBox = (it) => (it && it.fluid && it.fluid.d === 3 ? fl3Clean(it.fluid) : flClean(it && it.fluid)), foRound = (v) => +(+v).toPrecision(4);
const foU = (o) => Object.assign({ k: 'U', n: 'ความเร็ว', u: 'm/s', up: '(?:พัด|ไหล|วิ่ง)?(?:แรง|เร็ว)', dn: '(?:พัด|ไหล|วิ่ง)?(?:เบา|ช้า|อ่อน)', me: FO_ME, w: '(?:ความ|อัตรา)เร็ว(?:ของ|ใน)?(?:การ)?(?:' + FO_ME + '|เข้า|ไหล)?|(?:ลม|น้ำ)(?=\\d|เป็น\\d)|ลม(?=$|อีก|ขึ้น|ลง)|(?:wind_|flow_)?speed' }, o);
function foKnobs(f) {
  const out = [], len = (k, n, w, v, lo, hi, o) => Object.assign({ k, n, w, v: foRound(v), lo, hi, min: lo, max: hi, u: 'm' }, o);
  if (f.d === 3) { out.push(foU({ v: f.U, lo: f.Um / 25, hi: f.Um * 25, min: f.Um / 25, max: Math.min(300, f.Um * 25) })); const R = fl3Lrange(f), n = fl3Lname(f); out.push(len('L', n, n + '|ขนาด(?:วัตถุ|ลูกบอล|ของจริง)?', f.w * fl3L(f), R[0], R[1], { loose: 1, me: n + '|วัตถุ|ลูกบอล|ของจริง' })); const w = fl3Wing(f); if (w) out.push({ k: 'ang', n: 'มุมปะทะ', w: 'มุม(?:ปะทะ|เอียง|ปีก)?(?:ของ)?(?:ปีก)?|angle', v: w.r, lo: -20, hi: 30, min: -20, max: 30, u: '°', lin: 1, st: 5, up: 'เงย|เชิด|เอียง', dn: 'ก้ม|กด', me: 'ปีก|หัวปีก', must: 1 }); return out; }
  if (f.k === 'flow') {
    out.push(foU({ v: f.U, lo: f.Um / 25, hi: f.Um * 25, min: f.Um / 25, max: Math.min(300, f.Um * 25) })); const w = f.o.find((o) => o[0] === 'wing'); if (w) out.push({ k: 'ang', n: 'มุมปะทะ', w: 'มุม(?:ปะทะ|เอียง|ปีก)?(?:ของ)?(?:ปีก)?|angle', v: w[4], lo: -20, hi: 30, min: -20, max: 30, u: '°', lin: 1, st: 5, up: 'เงย|เชิด|เอียง', dn: 'ก้ม|กด', me: 'ปีก|หัวปีก', must: 1 });
    out.push({ k: 'nu', n: 'ความหนืด', w: 'ความหนืด(?:ของ)?(?:ของไหล|ของเหลว|น้ำ)?|viscosity', v: flNu(f), lo: 1e-7, hi: 0.02, min: 1e-7, max: 0.02, u: '', up: 'หนืด|ข้น', dn: 'เหลว|ใส', me: FO_ME, rel: 'ความหนืดบอกเป็นหนืดขึ้นหรือหนืดน้อยลง หรือเลือกชนิดของไหลแทนได้' }); out.push(len('w', 'ความกว้างกล่อง', '(?:ความกว้าง|ขนาด)(?:ของ)?(?:กล่อง|อุโมงค์(?:ลม)?|ท่อ|ภาพจริง)', f.w, 0.01, 200));
  } else if (f.k === 'depth') out.push(len('h', 'ความลึก', '(?:ระดับ)?ความลึก|(?:ดำ)?ลงไป(?=ที่\\d|\\d)|depth', f.h, 0, 10, { hi: f.h > 2 ? 10 : 2, lin: 1, st: f.h > 2 ? 1 : 0.25, up: '(?:ดำ)?(?:ลงไป)?(?:ให้)?ลึก', dn: 'ตื้น' }));
  else if (f.k === 'buoy') out.push({ k: 'rb', n: 'ความหนาแน่นวัตถุ', w: '(?:ความ)?หนาแน่น(?:ของ)?(?:วัตถุ|ก้อน|กล่อง|มัน)?|density', v: f.rb, lo: 50, hi: 12000, min: 1, max: 2e4, u: 'kg/m³', up: 'หนัก', dn: 'เบา', me: 'วัตถุ|ก้อน(?:นี้)?|กล่อง|ของ' }, len('s', 'ความยาวด้าน', 'ความยาวด้าน|ขนาด(?:ของ)?(?:วัตถุ|ก้อน|กล่อง)?', f.s, 0.05, 0.4, { up: 'ใหญ่|โต', dn: 'เล็ก', loose: 1, me: 'วัตถุ|ก้อน', must: 1 }));
  else if (f.k === 'bern') out.push(foU({ k: 'v', n: 'ความเร็วในท่อกว้าง', v: f.v, lo: 0.1, hi: 6, min: 0.05, max: 6 }), { k: 'r', n: 'พื้นที่ท่อแคบ', w: '(?:พื้นที่|ขนาด)(?:หน้าตัด)?(?:ของ)?(?:ท่อ|ช่วง|ส่วน)?(?:แคบ|คอด)|(?:ท่อแคบ|คอคอด)(?=เป็น|เหลือ|\\d)', v: Math.round(f.r * 100), lo: 35, hi: 100, min: 35, max: 100, u: '%', lin: 1, st: 10, up: 'กว้าง|ใหญ่', dn: 'แคบ|เล็ก|คอด', me: 'ท่อ(?:แคบ|ตรงกลาง)?|คอคอด|ช่วง(?:แคบ|กลาง)', must: 1 });
  else out.push(len('H', 'ความสูงน้ำ', '(?:ความสูง|ระดับ)(?:ของ)?(?:น้ำ)?(?:ในถัง)?|น้ำ(?=สูง\\d)', f.H, 0.2, 5, { up: '(?:สูง|เต็ม)', dn: '(?:ต่ำ|น้อย)', loose: 1, me: 'น้ำ|ระดับน้ำ|ถัง', must: 1 }));
  return out;
}
const foLiq = (f) => (f.k === 'depth' || f.k === 'buoy'), foPut = (f) => f.d !== 3 && f.k === 'flow' && !f.sc;
function foModel(f) {
  const D3 = f.d === 3, FL = D3 ? FL3_FL : Object.keys(FO_F).filter((k) => !(foLiq(f) && k === 'air')), pick = [], flip = [{ k: 'run', do: 'play', soft: 1, say: ['เล่น(?:ต่อ|ใหม่)?|เริ่ม(?:เล่น|ไหล|ใหม่)?|(?:ให้)?(?:มัน|น้ำ|ลม)?ไหล(?:ต่อ)?|เปิดลม|play|start|run', 'หยุด(?:เล่น|ไหล|ก่อน|ไว้|น้ำ|ลม|ภาพ|การไหล)*|พัก(?:ไว้)?(?:ก่อน)?|ปิดลม|stop|pause'] }];
  if (f.k !== 'jets') pick.push({ do: 'fluid', k: 'fl', soft: 1, pre: '(?:เปลี่ยน|ทำ|ใช้|ให้|ปรับ|เอา|ลองใช้|change_?|use_?)', w: '(?:ของไหล|ของเหลว|น้ำ|อากาศ|ลม)(?:นี้)?|จาก(?:น้ำ|อากาศ|ลม)|it_|the_fluid_', mid: '(?:มา|ไป)?(?:เป็น|ใช้)|to_|with_', opts: FL.map((k) => [k, FO_F[k]]) });
  if (f.k === 'buoy') pick.push({ do: 'set', k: 'rb', soft: 1, pre: '(?:เปลี่ยน|ทำ|ใช้|ให้|เอา|ใส่)', w: '(?:วัตถุ|ก้อน|กล่อง|ของ|มัน)(?:นี้)?', mid: '(?:ไป)?(?:เป็น|ทำจาก|ทำด้วย)', opts: Object.keys(FO_B).map((k) => [+k, FO_B[k]]) });
  if (f.k === 'jets') flip.push({ k: 'keep', say: ['(?:ให้)?เติมน้ำ(?:ให้เต็ม)?(?:ตลอด)?(?:เวลา)?', '(?:หยุด|เลิก|ไม่)เติมน้ำ|ปล่อยให้น้ำ(?:ลด|หมด)(?:ลง)?'] });
  if (D3) { flip.push({ k: 'sp', say: [FO_SHOW + 'สีความดัน(?:บนผิว)?', FO_HIDE + 'สีความดัน(?:บนผิว)?(?:ออก)?'] }, { k: 'frc', say: [FO_SHOW + '(?:ลูกศร)?แรง(?:ยก|ต้าน)?', FO_HIDE + '(?:ลูกศร)?แรง(?:ออก)?'] }); pick.push({ do: 'cut', k: 'cut', soft: 1, pre: '(?:ผ่า|ตัด|แสดง|ดู)', w: 'แผ่นตัด|ภาพตัด|กระแส', mid: '', opts: [['len', '(?:ตาม)?ยาว'], ['cross', '(?:ตาม)?ขวาง'], ['lev', '(?:แนว)?ราบ|แนวนอน'], ['', '__']] }); flip.push({ k: 'cut', do: 'cut', plain: 1, say: ['', '(?:ซ่อน|ปิด|เอา)(?:แผ่น|ภาพ)ตัด(?:ออก)?'], x: { to: '' } }); }
  else if (f.k === 'flow') {
    for (const [k, w] of [['cv', '(?:สี)(?:ตาม)?ความเร็ว'], ['cp', '(?:สี)(?:ตาม)?ความดัน'], ['cw', '(?:สี)(?:ตาม)?(?:การ)?หมุนวน'], ['dye', '(?:หมึก|ควัน|สีย้อม)'], ['str', 'เส้น(?:กระแส|การไหล|ลม|น้ำ)'], ['hd', '(?:หัว)?ลูกศร(?:ทิศทาง|ทิศ)?(?:การไหล|ลม|น้ำ)?'], ['par', '(?:อนุภาค|จุด)(?:ที่ไหล)?'], ['cut', 'ความเร็วที่หน้าตัด']]) flip.push({ k, say: ['(?:' + FO_SHOW + (k === 'dye' ? '|ปล่อย|หยด|พ่น' : '') + (/^c.$/.test(k) ? '|ระบาย|ลง|ลงสี|ระบายสี|เปลี่ยน' : '') + ')(?:' + w + ')', FO_HIDE + '(?:' + w + ')(?:ออก)?'] });
    pick.push({ do: 'graph', k: 'g', pre: '(?:แสดง|เปิด|ขอดู|วาด|ทำ|โชว์)', w: 'กราฟ', mid: '(?:ของ)?(?:ค่า)?', need: 'กราฟ', opts: [['lift', 'แรงยก'], ['drag', 'แรงต้าน(?:อากาศ)?'], ['dp', 'ความดัน(?:ที่ลดลง)?']] }); flip.push({ k: 'g', do: 'graph', plain: 1, say: ['', '(?:ซ่อน|ปิด|เอา)กราฟ(?:ออก)?'], x: { to: '' } });
    if (foPut(f)) { pick.push({ do: 'put', k: 'o', soft: 1, pre: '(?:ใส่|วาง|เพิ่ม|เอา|ลองใส่)', w: 'รูป', mid: '', opts: Object.keys(FO_OBJ).map((k) => [k, '(?:' + FO_OBJ[k] + ')(?:เข้าไป|ลงไป|มาวาง|มาใส่|(?:อีก)?(?:หนึ่ง|1)?(?:คัน|หลัง|อัน))?(?:ใน(?:กระแส|ลม|น้ำ))?']) }); flip.push({ k: 'o', do: 'bare', plain: 1, soft: 1, say: ['(?:เอา|ลบ)(?:รูปทรง|วัตถุ|' + Object.values(FO_OBJ).map((x) => x.split('|').slice(0, 2).join('|')).join('|') + ')(?:ทั้งหมด)?ออก(?:จากกระแส)?'] }); pick.push({ do: 'wall', k: 'wall', soft: 1, pre: '(?:ให้มี|ให้|ทำ|เปลี่ยน|ใส่|มี|เพิ่ม|เปิด)', w: 'ขอบ|ผนัง', mid: '(?:ให้)?(?:เป็น)?', opts: [['ground', 'พื้น(?:ด้านล่าง|ข้างล่าง|ถนน)?'], ['pipe', '(?:ใน)?ท่อ|ผนัง(?:สองด้าน|2ด้าน|บนล่าง)|อุโมงค์(?:ลม)?'], ['open', '(?:ที่)?(?:เปิด)?โล่ง']] }); }
  }
  return { K: foKnobs(f), pick, flip };
}
const FO_KEYS = (f) => (f.d === 3 ? ['sp', 'frc'] : f.k === 'jets' ? ['keep'] : f.k === 'flow' ? ['cv', 'cp', 'cw', 'dye', 'str', 'hd', 'par', 'cut'] : []);
const flOps = {
  field: 'fluid', name: (it) => flTitle(it.fluid), known: (it) => !!(it.fluid && (it.fluid.d !== 3 || fl3On())), touched() { const r = [...FLR.values()].concat([...FL3R.values()]).find((x) => x.on && findItem(x.id)); return r ? { id: r.id, part: '' } : null; },
  things(it) { const f = foBox(it); return foKnobs(f).map((q) => ({ id: q.k, k: q.k, name: q.n, unit: q.u, now: f.un && q.k === 'U' ? 'written, not read' : foRound(q.v), from: foRound(q.min), to: foRound(q.max) })).concat([{ id: 'fl', k: 'fl', name: 'ของไหล', now: f.fl }]); },
  read: (t, it) => (it && it.fluid ? qvRead(t, foModel(foBox(it)), '') : null),
  clean(ops, it) {
    const f = foBox(it), out = [], why = [], K = foKnobs(f), one = (v, L) => L.includes(v); if (!Array.isArray(ops)) return { ops: [], why: ['ไม่ใช่รายการคำสั่ง'] };
    ops.slice(0, 30).forEach((o, i) => { const no = (t) => why.push((i + 1) + ': ' + t); if (!o || typeof o !== 'object') return no('ไม่รู้จักคำสั่ง'); const on = o.on === 0 || o.on === false ? 0 : 1, flow = f.d !== 3 && f.k === 'flow';
      switch (o.do) { case 'set': { const r = qvCheck(o, K); return r.no ? no(r.no) : out.push(r.c); }
        case 'fluid': return f.k === 'jets' ? no('รูปนี้เปลี่ยนของไหลไม่ได้') : one(o.to, f.d === 3 ? FL3_FL : Object.keys(FO_F)) && !(foLiq(f) && o.to === 'air') ? out.push({ do: 'fluid', to: o.to }) : no('ไม่มีของไหลชนิดนั้น'); case 'show': return one(o.k, FO_KEYS(f)) ? out.push({ do: 'show', k: o.k, on }) : no('รูปนี้ไม่มีส่วนนั้นให้แสดง');
        case 'graph': return flow && one(o.to, ['', 'lift', 'drag', 'dp']) ? out.push({ do: 'graph', to: o.to }) : no('รูปนี้ไม่มีกราฟนั้น'); case 'cut': return f.d === 3 && one(o.to, ['', 'len', 'cross', 'lev']) ? out.push({ do: 'cut', to: o.to }) : no('รูปนี้ผ่าดูแบบนั้นไม่ได้');
        case 'put': return foPut(f) && one(o.to, Object.keys(FO_OBJ)) ? out.push({ do: 'put', to: o.to }) : no('ใส่สิ่งนั้นในรูปนี้ไม่ได้'); case 'bare': return foPut(f) ? out.push({ do: 'bare' }) : no('รูปนี้ไม่มีรูปทรงให้เอาออก'); case 'wall': return foPut(f) && one(o.to, ['open', 'ground', 'pipe']) ? out.push({ do: 'wall', to: o.to }) : no('เปลี่ยนขอบของรูปนี้ไม่ได้');
        case 'play': return out.push({ do: 'play', on }); default: return no('ไม่รู้จักคำสั่ง'); } }); return { ops: out, why };
  },
  run(it, ops) {
    const f0 = foBox(it), f = foBox(it), D3 = f.d === 3, why = []; let act = ''; for (const o of flOps.clean(ops, it).ops) switch (o.do) {
      case 'set': { const q = foKnobs(f).find((x) => x.k === o.k); if (!q) break; const v = qvNew(q, o); if (Math.abs(v - q.v) <= 1e-9 * Math.abs(v) && o.to == null) why.push(q.n + 'สุดที่ปรับได้แล้ว'); if (o.k === 'U') { f.U = v; delete f.un; } else if (o.k === 'L') f.w = v / fl3L(f); else if (o.k === 'ang') { if (D3) fl3Wing(f).r = v; else f.o.find((x) => x[0] === 'wing')[4] = v; } else if (o.k === 'nu') { f.rho = flRho(f); f.nu = v; f.fl = 'own'; } else if (o.k === 'r') f.r = v / 100; else f[o.k] = v; break; }
      case 'fluid': f.fl = o.to; delete f.rho; delete f.nu; break; case 'show': if (/^c[vpw]$/.test(o.k)) f.c = o.on ? o.k[1] : f.c === o.k[1] ? '' : f.c; else if (o.k === 'cut') f.cut = o.on ? 0.6 : null; else if (o.k === 'hd') { if (o.on) { f.hd = 1; if (!f.par && !f.str) f.par = 1; } else delete f.hd; } else f[o.k] = o.on; break;
      case 'graph': f.g = o.to; break; case 'cut': f.cut = o.to; if (o.to === 'cross') f.at = Math.min(0.95, f.o[0].x + f.o[0].a / 2 + 0.08); else if (o.to) f.at = 2 * (o.to === 'len' ? f.o[0].z : f.o[0].y); break; case 'bare': f.o = []; break; case 'wall': f.wall = o.to; break; case 'play': act = o.on ? 'play' : 'stop'; break;
      case 'put': { if (f.o.length >= 5) { why.push('ใส่รูปทรงได้ไม่เกิน 5 ชิ้น'); break; } const low = o.to === 'bld' || o.to === 'car'; if (low && f.wall === 'open') f.wall = 'ground'; let x = 0.28; while (f.o.some((q) => Math.abs(q[1] - x) < 0.14) && x < 0.8) x += 0.16; f.o.push([o.to, x, low ? 0.5 : 0.25, { cyl: 0.08, sq: 0.08, wing: 0.26, bld: 0.18, car: 0.3 }[o.to], o.to === 'wing' ? 8 : 0]); } }
    const data = D3 ? fl3Clean(f) : flClean(f), same = JSON.stringify(data) === JSON.stringify(D3 ? fl3Clean(f0) : flClean(f0)); return { data, said: '', why: [...new Set(why)], same, last: '', act };
  },
  write(it, x) { const D3 = x.data.d === 3, r = D3 ? FL3R.get(it.id) : FLR.get(it.id) || flRt(it), put = (f) => { for (const k of Object.keys(f)) delete f[k]; Object.assign(f, JSON.parse(JSON.stringify(x.data))); }; if (r) (D3 ? r.save : (fn) => flSave(r, fn))(put); },
  act(it, what) { const r = it.fluid.d === 3 ? FL3R.get(it.id) : FLR.get(it.id); if (!r) return; if (it.fluid.d === 3 && r.pb) { if (!!r.playing !== (what === 'play')) r.pb.click(); } else flPlay(r, what === 'play'); },
  schema: (it) => { const f = foBox(it), F = f.d !== 3 && f.k === 'flow'; return 'A picture of a moving or resting fluid that is worked out by physics. Commands, a JSON list in order: {"do":"set","k":value,"to":number in the unit shown | "by":number | "times":number}' + (f.k !== 'jets' ? '; {"do":"fluid","to":"' + (f.d === 3 ? FL3_FL : Object.keys(FO_F).filter((k) => !(foLiq(f) && k === 'air'))).join('|') + '"}' : '') + (FO_KEYS(f).length ? '; {"do":"show","k":"' + FO_KEYS(f).join('|') + '","on":1 or 0}' : '') + (F ? ' (cv cp cw: colour by speed, pressure, swirl; str streamlines, hd arrowheads, par particles, cut the speed across); {"do":"graph","to":"lift|drag|dp"} or "" for none' : '') + (foPut(f) ? '; {"do":"put","to":"cyl|sq|wing|bld|car"}; {"do":"bare"} takes the shapes out; {"do":"wall","to":"open|ground|pipe"}' : '') + (f.d === 3 ? '; {"do":"cut","to":"len|cross|lev"} or ""' : '') + '; {"do":"play","on":1 or 0}. Forces are results and cannot be set.'; }
};

