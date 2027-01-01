/* BURIN part: naming (loaded when first used) */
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

/* ---------- the numbers written beside what is drawn (task 9.20, switch "inkvals") ----------
   A model that says 10 beside a resistor marked 5 ohms contradicts itself. Here, with nothing from outside and no AI:
   ivFind(text)            the quantities in a text: [{ k, v, n }]  k: R V C L A f W m v F T B l n (turns), v in SI (null: written as not
                           known), n the name before the equals sign or a name alone (then k by its letter and v undefined)
   ivPair(parts, labels)   which number belongs to which part. parts [{ i, k, a, b, r }] (a, b its ends, r half its breadth), labels
                           [{ t, b: [x0, y0, x1, y1], many }]; t null: writing nobody has read. many: one reading of several labels
                           -> { set: Map part -> { v, r, w, f, n }, open: [{ l: index of the label, p: [parts it may be about] }], doubt: Set }
   What is not certain is never given to a part: such a part is open, and a model shows no number for it ---------- */
const IV_NUM = '[-−–]?(?:\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)(?:\\s*[x×*]\\s*10\\s*\\^?\\s*[-−–]?\\d+|e[-−–]?\\d+)?';
/* unit, kind, how many SI; the longest first. A capital matters: m is milli, M is mega */
const IV_U = (() => {
  const L = [], P = [['', 1, ''], ['k', 1e3, 'กิโล'], ['K', 1e3, ''], ['M', 1e6, 'เมกะ'], ['m', 1e-3, 'มิลลิ'], ['µ', 1e-6, 'ไมโคร'], ['u', 1e-6, ''], ['n', 1e-9, 'นาโน'], ['p', 1e-12, 'พิโก']];
  const add = (k, S, T, W) => { for (const [p, m, t] of P) { if (W && !W.includes(p || '1')) continue; for (const s of S) L.push([p + s, k, m]); if (t || !p) for (const s of T) L.push([t + s, k, m]); } };
  add('R', ['Ω', 'ohms', 'ohm', 'Ohm'], ['โอห์ม', 'โอมห์']); add('V', ['V', 'volts', 'volt', 'Volt'], ['โวลต์', 'โวลท์', 'โวลต'], '1kKMmµu'); add('C', ['F', 'farad'], ['ฟารัด']); add('L', ['H', 'henry'], ['เฮนรี']); add('A', ['A', 'amp', 'ampere'], ['แอมแปร์', 'แอมป์'], '1kKmµu');
  add('f', ['Hz'], ['เฮิรตซ์', 'เฮิร์ตซ์'], '1kKM'); add('W', ['W', 'watt'], ['วัตต์'], '1kKMm'); add('F', ['N'], ['นิวตัน'], '1kK'); add('B', ['T'], ['เทสลา'], '1mµu'); add('E', ['J'], ['จูล'], '1kKM');
  L.push(['kg', 'm', 1], ['กิโลกรัม', 'm', 1], ['กก.', 'm', 1], ['กก', 'm', 1], ['g', 'm', 1e-3], ['กรัม', 'm', 1e-3], ['mg', 'm', 1e-6], ['มิลลิกรัม', 'm', 1e-6], ['m/s', 'v', 1], ['เมตรต่อวินาที', 'v', 1], ['เมตร/วินาที', 'v', 1], ['ม./วินาที', 'v', 1], ['ม./วิ', 'v', 1], ['cm/s', 'v', 0.01], ['ซม./วินาที', 'v', 0.01], ['เซนติเมตรต่อวินาที', 'v', 0.01], ['km/h', 'v', 1 / 3.6], ['km/hr', 'v', 1 / 3.6], ['กม./ชม.', 'v', 1 / 3.6], ['กม./ชม', 'v', 1 / 3.6], ['กิโลเมตรต่อชั่วโมง', 'v', 1 / 3.6],
    ['m/s2', 'a', 1], ['m/s²', 'a', 1], ['m/s^2', 'a', 1], ['Ωm', 'x', 1], ['kg/m3', 'd', 1], ['kg/m³', 'd', 1], ['kg/m^3', 'd', 1], ['g/cm3', 'd', 1e3], ['g/cm³', 'd', 1e3], ['g/cm^3', 'd', 1e3], ['m', 'l', 1], ['เมตร', 'l', 1], ['cm', 'l', 0.01], ['ซม.', 'l', 0.01], ['ซม', 'l', 0.01], ['เซนติเมตร', 'l', 0.01], ['mm', 'l', 1e-3], ['มม.', 'l', 1e-3], ['มม', 'l', 1e-3], ['km', 'l', 1e3], ['กม.', 'l', 1e3], ['s', 's', 1], ['วินาที', 's', 1], ['min', 's', 60], ['นาที', 's', 60], ['°C', 'T', 1], ['องศาเซลเซียส', 'T', 1], ['รอบ', 'n', 1], ['turns', 'n', 1], ['turn', 'n', 1], ['%', '%', 1], ['°', 'g', 1], ['องศา', 'g', 1], ['Wh', 'x', 1], ['kWh', 'x', 1], ['Ah', 'x', 1], ['mAh', 'x', 1], ['C', 'q', 1], ['cm²', 'x', 1], ['cm2', 'x', 1], ['cm³', 'x', 1], ['cm3', 'x', 1], ['m²', 'x', 1], ['m³', 'x', 1], ['ml', 'x', 1], ['A/m', 'x', 1], ['V/m', 'x', 1], ['N/m', 'x', 1], ['N/C', 'x', 1], ['Nm', 'x', 1], ['Pa', 'x', 1], ['kPa', 'x', 1]);
  L.sort((a, b) => b[0].length - a[0].length); return L;
})();
/* the letter a quantity is called by: only for a number without its unit, and for a name alone */
const IV_N = { R: 'R', r: 'R', V: 'V', E: 'V', ε: 'V', ℰ: 'V', U: 'V', C: 'C', L: 'L', I: 'A', i: 'A', N: 'n', n: 'n', m: 'm', M: 'm', v: 'v', u: 'v', f: 'f', P: 'W', F: 'F', T: 'T', B: 'B' };
const IV_TH = [['ความต้านทานภายใน', 'R', 'r'], ['ความต้านทาน', 'R'], ['ความต่างศักย์', 'V'], ['แรงดันไฟฟ้า', 'V'], ['แรงดัน', 'V'], ['แรงเคลื่อนไฟฟ้า', 'V'], ['ความจุ', 'C'], ['ความเหนี่ยวนำ', 'L'], ['กระแสไฟฟ้า', 'A'], ['กระแส', 'A'], ['ความถี่', 'f'], ['กำลังไฟฟ้า', 'W'], ['กำลัง', 'W'], ['จำนวนรอบ', 'n'], ['มวล', 'm'], ['ความเร็วลม', 'v'], ['ความเร็ว', 'v'], ['น้ำหนัก', 'F'], ['แรง', 'F'], ['อุณหภูมิ', 'T']];
/* what one writes, what is typed as LaTeX and what the readers answer: one way of writing */
function ivPlain(t) {
  const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹', sub = '₀₁₂₃₄₅₆₇₈₉';
  return String(t == null ? '' : t).slice(0, 4000).replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d)).replace(/×\s*10\s*([⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (m, e) => '×10^' + e.replace('⁻', '-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => sup.indexOf(c))).replace(/[₀-₉]/g, (c) => sub.indexOf(c))
    .replace(/\\(?:mathrm|text|textrm|mathit|mathbf|operatorname|mathcal|bf|rm)\s*\{([^{}]*)\}/g, '$1').replace(/\\(?:Omega|ohm)\b/g, 'Ω').replace(/Ω|Ω/g, 'Ω').replace(/\\(?:varepsilon|epsilon|mathcal E|xi)\b/g, 'ε').replace(/\\mu(?![a-z])\s*/g, 'µ').replace(/μ/g, 'µ').replace(/\\(?:times|cdot)\b/g, '×').replace(/\\(?:approx|simeq|sim)\b/g, '=').replace(/\^\s*\{?\s*\\circ\s*\}?\s*/g, '°').replace(/\\degree\b/g, '°').replace(/°\s*C/g, '°C')
    .replace(/\\[,;:! ]|~|\\quad|\\qquad|[\u00a0\u2009\u202f]/g, ' ').replace(/\\\\/g, '\n').replace(/_\s*\{\s*([^{}]{1,6})\s*\}/g, '$1').replace(/_\s*(\w)/g, '$1').replace(/\^\s*\{\s*([-−]?\d+)\s*\}/g, '^$1').replace(/[$*`#\u2060\u200b]/g, (c) => (c === '*' ? ' ' : '')).replace(/[−–]/g, '-').replace(/[≈≃]/g, '=');
}
function ivVal(s) { const m = /^(-?)([\d,]*\.?\d*)(?:\s*[x×*]\s*10\s*\^?\s*(-?\d+)|e(-?\d+))?$/.exec(s.replace(/[−–]/g, '-').trim()); if (!m || !m[2]) return NaN; const c = m[2], n = /,/.test(c) && !/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(c) ? NaN : +c.replace(/,/g, ''); return (m[1] ? -1 : 1) * n * Math.pow(10, +(m[3] || m[4] || 0)); }
function ivFind(text) {
  const t = ivPlain(text), out = [], th = '\\u0E00-\\u0E7F'; let pos = 0;
  const nm = '((?:' + IV_TH.map((x) => x[0]).join('|') + ')|[A-Za-zεℰ]\\d{0,2}|[RCLVIEN][A-Za-z]{1,3}\\d?)', re = new RegExp('(?:' + nm + '\\s*(=|:|คือ|เท่ากับ|\\s)\\s*)?(\\?|' + IV_NUM + ')', 'g');
  const unit = (s) => { const g = /^\s*/.exec(s)[0].length, r = s.slice(g); if (g > 3) return null; for (const u of IV_U) if (r.startsWith(u[0])) { const n = r[u[0].length] || ' '; if (/[A-Za-zµΩ]/.test(u[0][u[0].length - 1]) ? /[A-Za-zµΩ²³^/0-9]/.test(n) : u[0] === '°' && /[A-Za-z]/.test(n)) continue; return { k: u[1], m: u[2], n: g + u[0].length }; } return null; };
  for (let m; (m = re.exec(t));) {
    /* a digit inside a word or a name (R1, CO2, x2) is no number */
    const at = m.index, num = m[3], from = m.index + m[0].length - num.length, before = t[from - 1] || ' ', head = t[at - 1] || ' '; let name = m[1] || '', eq = (m[2] || '').trim();
    if (!name && /[A-Za-zεΩµ\d.]/.test(before)) continue; if (name && /^[A-Za-zεℰ]/.test(name) && new RegExp('[A-Za-zΩµ\\d]').test(head)) { name = ''; if (!eq) { /* the last letter of a word */ } }
    const TH = IV_TH.find((x) => x[0] === name); if (name && !TH && !eq) { /* "R 5 Ω" is a name and its number; "a 5 Ω" is not */ if (!/^[RCLVEIN]\d{0,2}$/.test(name)) name = ''; }
    if (num === '?') { if (name && eq) out.push({ k: TH ? TH[1] : IV_N[name[0]] || '', v: null, n: TH ? TH[2] || '' : name, at }); continue; }
    let u = unit(t.slice(re.lastIndex)); const v = ivVal(num); if (u) re.lastIndex += u.n; if (!isFinite(v)) continue;
    let k = u ? u.k : '', x = v * (u ? u.m : 1); const nk = TH ? TH[1] : name ? IV_N[name[0]] || '' : '';
    if (!u) { /* 4.7k is how resistors are written; a number alone means something only after a name */ const p = /^\s?([kKM])(?![A-Za-zΩ])/.exec(t.slice(re.lastIndex)); if (p && (!nk || nk === 'R')) { k = 'R'; x = v * (p[1] === 'M' ? 1e6 : 1e3); re.lastIndex += p[0].length; } else if (nk && !/^\s*[/A-Za-zµ^+*(\\-]/.test(t.slice(re.lastIndex)) && !['C', 'L', 'm', 'T', 'B', 'f'].includes(nk)) k = nk; else if (nk) { out.push({ k: nk, v: undefined, n: TH ? TH[2] || '' : name, at, odd: 1 }); continue; } else continue; }
    /* 5 V called R: one of the two was misread */
    const clash = u && nk && nk !== k && !(nk === 'V' && k === 'v') && !(name && /^[TFNMmuBUiPE]/.test(name)); out.push({ k, v: clash ? undefined : +x.toPrecision(12), n: TH ? TH[2] || '' : name, at, odd: clash ? 1 : 0 });
  }
  /* names that stand alone: R1, C2, S, E */
  const N = new RegExp('(^|[\\s,;(])([RCLVEIrε]\\d{1,2}|[RCLErε])(?=$|[\\s,;)])', 'g'); for (let m; (m = N.exec(t));) { const a = m.index + m[1].length; if (!out.some((q) => q.at <= a && a < q.at + 24 && q.n === m[2])) out.push({ k: IV_N[m[2][0]] || '', v: undefined, n: m[2], at: a, bare: 1 }); N.lastIndex = a + m[2].length; }
  out.sort((a, b) => a.at - b.at); return out;
}
/* which quantities a part of a circuit takes. A lamp marked 6 V 3 W tells its resistance; a voltage by a resistor is what is across it */
const IV_TAKES = { res: 'R', vr: 'R', pot: 'R', bulb: 'RW', bat: 'V', ac: 'Vf', cap: 'C', ind: 'L', fuse: 'A', led: '', coil: 'An', stream: 'v', thing: 'm', test: 'V' };
/* from a label to a part: 0 when it touches it */
function ivGap(b, p) { let d = 1e9; for (let i = 0; i <= 8; i++) { const x = p.a[0] + (p.b[0] - p.a[0]) * i / 8, y = p.a[1] + (p.b[1] - p.a[1]) * i / 8; d = Math.min(d, Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]))); } return Math.max(0, d - (p.r || 0)); }
function ivPair(P, L, far) {
  far = far || 70; const set = new Map(), open = [], doubt = new Set(), G = P.map((p) => L.map((l) => (l.many ? Math.min(...l.many.map((b) => ivGap(b, p))) : ivGap(l.b, p)))), near = (l) => P.map((p, i) => i).filter((i) => G[i][l] <= far).sort((a, b) => G[a][l] - G[b][l]);
  const put = (i, o) => { const was = set.get(P[i].i) || {}; for (const k in o) if (was[k] != null && o[k] != null && was[k] !== o[k] && k !== 'n') doubt.add(P[i].i); set.set(P[i].i, Object.assign(was, o)); };
  /* one label and the parts it may be about: certain when one stands clearly nearer, or when every other one has its own nearer label */
  const Q = []; L.forEach((l, j) => { if (l.t == null) return; for (const q of ivFind(l.t)) { const inner = q.k === 'R' && /^r/.test(q.n) && P.some((p) => p.k === 'bat' || p.k === 'ac'); Q.push({ j, q, inner, fit: near(j).filter((i) => (inner ? ['bat', 'ac'].includes(P[i].k) : (IV_TAKES[P[i].k] || '').includes(q.k))), all: (i) => (inner ? ['bat', 'ac'].includes(P[i].k) : (IV_TAKES[P[i].k] || '').includes(q.k)) }); } });
  /* 6 V 3 W by a lamp */
  for (const o of Q) if (o.q.k === 'W' && o.q.v > 0) { const v = Q.find((x) => x.j === o.j && x.q.k === 'V' && x.q.v > 0); if (v) { o.volt = v.q.v; v.used = 1; } } for (const o of Q) if (o.q.k === 'V' && o.q.v > 0 && !o.used) { const n = near(o.j)[0]; if (n != null && P[n].k === 'bulb' && (!o.fit.length || G[n][o.j] < 0.6 * G[o.fit[0]][o.j])) o.drop = 1; }
  const free = Q.filter((o) => !o.used && o.fit.length), taken = new Map(), key = (o, i) => P[i].i + (o.inner ? 'r' : o.q.k); let go = true; const sure = [];
  while (go) {
    go = false; for (const o of free) {
      if (o.to != null) continue; const c = o.fit.filter((i) => !taken.has(key(o, i))); if (!c.length) continue; const a = c[0], b = c[1], da = G[a][o.j], db = b == null ? 1e9 : G[b][o.j];
      /* a voltage nearer to something that is no source is the voltage across that; written once more it is the same thing for a source far away */
      const other = near(o.j)[0]; if (!L[o.j].many && o.q.k === 'V' && other !== a && !['bat', 'ac'].includes(P[other].k) && G[other][o.j] < 0.62 * da) { o.drop = 1; continue; }
      if (L[o.j].many ? c.length === 1 && free.filter((x) => x.j === o.j && x.q.k === o.q.k && !x.inner === !o.inner).length === 1 : db > 2 * da + 14 && !free.some((x) => x !== o && x.to == null && !x.inner === !o.inner && x.q.k === o.q.k && x.fit[0] === a && x.q.v != null && G[a][x.j] < da - 3)) { o.to = a; taken.set(key(o, a), o); sure.push(o); go = true; }
    }
  }
  for (const o of sure) { const p = P[o.to], v = o.q.v, x = {}; if (o.q.n && !o.inner && !(p.k === 'bat' && /^[VvU]$/.test(o.q.n)) && p.k !== 'coil') x.n = o.q.n; if (v === null || (v === undefined && o.q.odd)) { x.open = 1; } else if (v !== undefined) { if (o.inner) x.r = v; else if (o.q.k === 'W') { if (o.volt) { x.v = +(o.volt * o.volt / v).toPrecision(4); x.w = v; } else x.open = 1; } else if (o.q.k === 'f') x.f = v; else if (o.q.k === 'n' || (p.k === 'coil' && o.q.k === 'A')) x[o.q.k] = v; else x.v = v; } put(o.to, x); if (x.open) doubt.add(p.i); }
  /* a list written elsewhere (R1 = 5, R2 = 10): by the names the parts have */
  const byName = (n) => P.filter((p) => { const s = set.get(p.i); return s && s.n === n; }); for (const o of Q) if (o.to == null && !o.used && o.q.n && o.q.v !== undefined && !o.q.bare) { const c = byName(o.q.n).filter((p) => (IV_TAKES[p.k] || '').includes(o.q.k)); if (c.length === 1) { put(P.indexOf(c[0]), o.q.v === null ? { open: 1 } : { v: o.q.v }); if (o.q.v === null) doubt.add(c[0].i); o.to = P.indexOf(c[0]); } }
  /* numbers that belong to one of several, and voltages across something while the source has no number of its own */
  for (const o of Q) if (o.to == null && !o.used && !o.q.bare) { const c = o.fit.filter((i) => o.drop || !(set.get(P[i].i) || {}).v).filter((i, z, A) => o.drop || G[i][o.j] <= 2 * G[A[0]][o.j] + 14); for (const i of o.drop ? P.map((p, i) => i).filter(o.all) : c) if ((set.get(P[i].i) || {}).v == null) doubt.add(P[i].i); if (!o.fit.length && !o.drop && o.q.v !== undefined) { const e = P.map((p, i) => i).filter(o.all); if (o.q.k === 'V' && e.length === 1 && /^[Eεℰ]/.test(o.q.n || '') && o.q.v !== null) put(e[0], { v: o.q.v }); else if (o.q.k !== 'A') for (const i of e) if ((set.get(P[i].i) || {}).v == null) doubt.add(P[i].i); }
    /* a second number just as near to the same part, and another one: which of them is not known */
    const h = o.fit[0]; if (h != null && !o.drop && !o.inner && o.q.v != null && ['R', 'C', 'L', 'V'].includes(o.q.k) && !c.length) { const s = sure.find((x) => x.to === h && x.q.k === o.q.k); if (s && s.q.v != null && s.q.v !== o.q.v && G[h][o.j] < 0.5 * far) doubt.add(P[h].i); } }
  /* it was read, there is a number in it, and nobody knows what of */
  L.forEach((l, j) => { if (l.t == null || Q.some((o) => o.j === j) || !/\d/.test(ivPlain(l.t))) return; const c = near(j).filter((i) => IV_TAKES[P[i].k]); if (c.length && G[c[0]][j] < 0.6 * far && (set.get(P[c[0]].i) || {}).v == null) doubt.add(P[c[0]].i); });
  /* writing nobody has read, beside a part that could have a number */
  L.forEach((l, j) => { if (l.t != null) return; const c = near(j).filter((i) => IV_TAKES[P[i].k]), k = c.filter((i) => G[i][j] <= 2 * G[c[0]][j] + 14); if (k.length) { open.push({ l: j, p: k.map((i) => P[i].i) }); for (const i of k) if ((set.get(P[i].i) || {}).v == null) doubt.add(P[i].i); } });
  for (const [i, x] of set) { delete x.open; if (doubt.has(i)) { delete x.v; delete x.r; delete x.w; delete x.f; } } return { set, open, doubt };
}
/* labels that were read later. Q: [{ t: words or null, p: [{ i, k, n }] the parts it may be about }] -> Map part -> { v, r, w, f, n, clear: nothing
   but names was written there }. Two numbers for one part, or one number for two parts, are nobody's */
function ivTell(Q) {
  const got = new Map(), wait = new Set(), bad = new Set(), of = (i) => { if (!got.has(i)) got.set(i, {}); return got.get(i); };
  for (const l of Q) {
    if (!l.t) { for (const p of l.p) wait.add(p.i); continue; } const F = ivFind(l.t), W = F.find((q) => q.k === 'W' && q.v > 0), V = F.find((q) => q.k === 'V' && q.v > 0), lamp = W && V && l.p.filter((p) => p.k === 'bulb'); if (lamp && lamp.length === 1) { Object.assign(of(lamp[0].i), { v: +(V.v * V.v / W.v).toPrecision(4), w: W.v }); continue; }
    for (const q of F) { const inner = q.k === 'R' && /^r/.test(q.n || ''), S = (k) => k === 'bat' || k === 'ac'; let c = l.p.filter((p) => (inner && S(p.k) ? true : (IV_TAKES[p.k] || '').includes(q.k) && q.k !== 'W')); const nm = c.filter((p) => p.n && p.n === q.n); if (nm.length === 1) c = nm; if (c.length !== 1) { if (!q.bare) for (const p of c) bad.add(p.i); continue; } const o = of(c[0].i); if (q.n && !inner && !S(c[0].k)) o.n = q.n; if (q.bare) continue; if (q.v == null) { bad.add(c[0].i); continue; } const key = inner && S(c[0].k) ? 'r' : q.k === 'f' ? 'f' : 'v'; if (o[key] != null && o[key] !== q.v) bad.add(c[0].i); o[key] = q.v; }
    if (!F.length && /\d/.test(ivPlain(l.t))) for (const p of l.p) bad.add(p.i); if (F.length || !/\d/.test(ivPlain(l.t))) for (const p of l.p) of(p.i);
  }
  for (const [i, o] of got) { if (bad.has(i)) { for (const k of ['v', 'r', 'w', 'f']) delete o[k]; } else if (o.v == null && !wait.has(i)) o.clear = 1; } return got;
}
/* the one quantity of a kind in several texts; two different ones are none */
function ivOne(T, k) { let v = null, odd = false; for (const t of T) for (const q of ivFind(t)) if (q.k === k && (q.v != null || q.v === null || q.odd)) { if (q.v == null || (v != null && v !== q.v)) odd = true; else v = q.v; } return { v: odd ? null : v, odd }; }
if (typeof module === 'object' && module && module.exports) module.exports = Object.assign(module.exports, { ivFind, ivPair, ivOne, ivTell, ivPlain, ivGap });

/* ---------- one name for one drawn thing (task 9.20, switch "names") ----------
   Nothing here asks, shows or guesses: from words to a thing of the table, or to nothing.
   NMT: what the app knows, by its key: { th: [names, the first is shown], en: [names], m: what it is made of (keys of matcore.js), mat: 1
   the name of a material, amb: 1 a name that stands beside something as often as for it: taken only when somebody says so }
   nmWord(text)  a short label -> { k, m } or null. All of the label has to be the name; a thing with a material before or after it is both
   nmTold(text)  "this is a lamp", "it is called Lek" -> { k, m } or { n: a name of its own } or null ---------- */
const NMT = {
  fire: { th: ['ไฟ', 'กองไฟ', 'เปลวไฟ', 'เตาไฟ', 'คบไฟ'], en: ['fire', 'flame', 'campfire'] }, candle: { th: ['เทียน', 'เทียนไข'], en: ['candle'], m: 'wax' }, lamp: { th: ['หลอดไฟ', 'โคมไฟ'], en: ['lamp', 'light bulb', 'bulb'] }, stove: { th: ['เตา', 'เตาแก๊ส', 'ฮีตเตอร์', 'เครื่องทำความร้อน'], en: ['stove', 'heater', 'burner', 'bunsen burner'] },
  spirit: { th: ['ตะเกียง', 'ตะเกียงแอลกอฮอล์'], en: ['spirit lamp', 'alcohol lamp', 'oil lamp'] }, sun: { th: ['ดวงอาทิตย์', 'พระอาทิตย์'], en: ['sun'] }, moon: { th: ['ดวงจันทร์', 'พระจันทร์'], en: ['moon'] }, earth: { th: ['โลก'], en: ['earth'] }, cloud: { th: ['เมฆ', 'ก้อนเมฆ'], en: ['cloud'] },
  icecube: { th: ['ก้อนน้ำแข็ง', 'น้ำแข็งก้อน'], en: ['ice cube'], m: 'ice' }, boat: { th: ['เรือ', 'เรือใบ', 'แพ'], en: ['boat', 'ship', 'raft', 'sailboat'] }, leaf: { th: ['ใบไม้'], en: ['leaf'] }, feather: { th: ['ขนนก'], en: ['feather'] }, flag: { th: ['ธง'], en: ['flag'] }, plane: { th: ['เครื่องบิน'], en: ['airplane', 'plane', 'aeroplane'] }, kite: { th: ['ว่าว'], en: ['kite'] }, balloon: { th: ['ลูกโป่ง', 'บอลลูน'], en: ['balloon'] },
  turbine: { th: ['กังหันลม', 'กังหัน', 'ใบพัด'], en: ['turbine', 'windmill', 'wind turbine', 'propeller'] }, waterwheel: { th: ['กังหันน้ำ'], en: ['water wheel', 'waterwheel'] }, fan: { th: ['พัดลม'], en: ['fan'] }, magnet: { th: ['แม่เหล็ก', 'แท่งแม่เหล็ก'], en: ['magnet', 'bar magnet'] }, nail: { th: ['ตะปู', 'ตะปูเหล็ก'], en: ['nail'], m: 'steel' }, spring: { th: ['สปริง'], en: ['spring'] }, pendulum: { th: ['ลูกตุ้ม'], en: ['pendulum'] },
  ball: { th: ['ลูกบอล', 'บอล', 'ลูกกลม', 'ทรงกลม'], en: ['ball', 'sphere'] }, box: { th: ['กล่อง', 'ลัง', 'บล็อก'], en: ['box', 'block', 'crate'] }, car: { th: ['รถ', 'รถยนต์'], en: ['car'] }, person: { th: ['คน', 'เด็ก'], en: ['person', 'man', 'woman', 'child'] }, house: { th: ['บ้าน'], en: ['house'] }, tree: { th: ['ต้นไม้'], en: ['tree'] }, rocket: { th: ['จรวด'], en: ['rocket'] }, bridge: { th: ['สะพาน'], en: ['bridge'] },
  cat: { th: ['แมว'], en: ['cat'] }, dog: { th: ['หมา', 'สุนัข'], en: ['dog'] }, bird: { th: ['นก'], en: ['bird'] }, fish: { th: ['ปลา'], en: ['fish'] },
  battery: { th: ['แบตเตอรี่', 'ถ่านไฟฉาย'], en: ['battery', 'cell'] }, resistor: { th: ['ตัวต้านทาน'], en: ['resistor'] }, switch: { th: ['สวิตช์'], en: ['switch'] }, capacitor: { th: ['ตัวเก็บประจุ'], en: ['capacitor'] }, coil: { th: ['ขดลวด'], en: ['coil'] }, wire: { th: ['สายไฟ'], en: ['wire'] }, motor: { th: ['มอเตอร์'], en: ['motor'] },
  iron: { th: ['เหล็ก', 'แท่งเหล็ก', 'ก้อนเหล็ก'], en: ['iron', 'steel'], m: 'steel', mat: 1 }, nickel: { th: ['นิกเกิล', 'แท่งนิกเกิล'], en: ['nickel'], m: 'nickel', mat: 1 }, copper: { th: ['ทองแดง', 'แท่งทองแดง'], en: ['copper'], m: 'copper', mat: 1 }, alu: { th: ['อะลูมิเนียม', 'อลูมิเนียม'], en: ['aluminium', 'aluminum'], m: 'alu', mat: 1 }, brass: { th: ['ทองเหลือง'], en: ['brass'], m: 'brass', mat: 1 }, gold: { th: ['ทองคำ', 'ทอง'], en: ['gold'], m: 'gold', mat: 1 }, wood: { th: ['ไม้', 'ไม้สน', 'ท่อนไม้'], en: ['wood', 'pine'], m: 'pine', mat: 1 }, teak: { th: ['ไม้สัก'], en: ['teak'], m: 'teak', mat: 1 }, cork: { th: ['ไม้ก๊อก', 'จุกคอร์ก'], en: ['cork'], m: 'cork', mat: 1 }, glass: { th: ['แก้ว', 'กระจก'], en: ['glass'], m: 'glass', mat: 1 }, rubber: { th: ['ยาง'], en: ['rubber'], m: 'rubber', mat: 1 }, plastic: { th: ['พลาสติก'], en: ['plastic'], m: 'plastic', mat: 1 }, stone: { th: ['หิน', 'ก้อนหิน', 'หินแกรนิต'], en: ['stone', 'rock', 'granite'], m: 'stone', mat: 1 }, brick: { th: ['อิฐ', 'ก้อนอิฐ'], en: ['brick'], m: 'brick', mat: 1 }, foam: { th: ['โฟม'], en: ['foam'], m: 'foam', mat: 1 }, ice: { th: ['น้ำแข็ง'], en: ['ice'], m: 'ice', mat: 1 }, wax: { th: ['ขี้ผึ้ง'], en: ['wax'], m: 'wax', mat: 1 }, paper: { th: ['กระดาษ'], en: ['paper'], m: 'paper', mat: 1 },
  water: { th: ['น้ำ'], en: ['water'], amb: 1 }, wind: { th: ['ลม'], en: ['wind'], amb: 1 }, air: { th: ['อากาศ'], en: ['air'], amb: 1 }, ground: { th: ['พื้น', 'พื้นดิน'], en: ['ground', 'floor'], amb: 1 }
};
const NM_IX = (() => { const M = new Map(); for (const k in NMT) for (const w of NMT[k].th.concat(NMT[k].en)) M.set(w.toLowerCase(), k); return M; })(), nmHas = (k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(NMT, k);
const nmTidy = (t) => String(t == null ? '' : t).replace(/[*_`#$\u2060\u200b]/g, '').replace(/[\u00a0\s]+/g, ' ').replace(/^[\s"'“”(:=.-]+|[\s"'“”):=.-]+$/g, '').trim().toLowerCase().replace(/^(?:the|a|an) (?=\S)/, '');
/* never made of anything: นกแก้ว is a parrot and ปลาทอง a goldfish */ const NM_LIVE = new Set(['person', 'cat', 'dog', 'bird', 'fish', 'tree', 'leaf', 'sun', 'moon', 'earth', 'cloud', 'fire']);
function nmWord(text, told) {
  let t = nmTidy(text); if (!t || t.length > 40) return null; const known = (w) => NM_IX.get(w) || (/s$/.test(w) && NM_IX.get(w.slice(0, -1))) || '', ok = (k, m) => (NMT[k].amb && !told ? null : { k, m: m || NMT[k].m || '' }); let k = known(t); if (k) return ok(k);
  /* a number with it is a quantity (inkvals.js), not part of the name */
  t = t.replace(/(?:^|\s)[a-z]?\s*=?\s*\d[\d.,]*\s*(?:kg|g|cm|mm|m|n|°c|กก\.?|กรัม|กิโลกรัม|ซม\.?|เซนติเมตร|เมตร|นิวตัน)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim(); k = known(t); if (k) return ok(k);
  /* a steel boat, เรือเหล็ก, ลูกบอลยาง: the two of them and nothing else */
  for (const [w, a] of NM_IX) { if (NMT[a].mat || NMT[a].amb || NM_LIVE.has(a)) continue; const th = /[\u0E00-\u0E7F]/.test(w); if (th && t.startsWith(w)) { const r = t.slice(w.length).replace(/^\s*(?:ทำ(?:ด้วย|จาก))?\s*/, ''), b = known(r); if (b && NMT[b].mat) return ok(a, NMT[b].m); } else if (!th && (t.endsWith(' ' + w) || t.startsWith(w + ' '))) { const r = t.endsWith(' ' + w) ? t.slice(0, -w.length - 1).replace(/^(?:a|an|the)\s+/, '').replace(/en$/, 'en') : t.slice(w.length + 1).replace(/^(?:of|made of)\s+/, ''), b = known(r === 'wooden' ? 'wood' : r); if (b && NMT[b].mat) return ok(a, NMT[b].m); } }
  return null;
}
const NM_THIS = '(?:อันนี้|อันนั้น|สิ่งนี้|สิ่งนั้น|นี่|ตัวนี้|ตัวนั้น|รูปนี้|รูปที่วง(?:ไว้)?|ภาพนี้|ที่วง(?:ไว้)?|ชิ้นนี้|this one|this thing|this|that one|that|it)';
function nmTold(text) {
  const t = String(text == null ? '' : text).replace(/[\u00a0\s]+/g, ' ').trim(); if (!t || t.length > 60 || /[?？]|อะไร|ไหม|มั้ย|หรือ|ไหน|ใคร|ทำไม|ยังไง|อย่างไร|ไม่ใช่|ไม่|เท่าไ|what|why|who|\bnot\b|\bor\b/i.test(t)) return null;
  let m = new RegExp('^(?:ช่วย|ลอง)?(?:จำ(?:ไว้)?(?:ว่า)?\\s*|บอกว่า\\s*)?' + NM_THIS + '\\s*(คือ|เป็น|ทำ(?:ด้วย|จาก)|ชื่อ(?:ว่า)?|เรียกว่า|is called|is named|is made of|is made from|is|s)\\s*(?:an? |the |รูป|ภาพ)?(.+?)\\s*(?:นะ|ครับ|ค่ะ|คะ|จ้ะ|จ้า|แล้วกัน)*[.!]?$', 'i').exec(t.replace(/^(it|this|that)['’]s\b/i, '$1 is')); if (!m) return null; const how = m[1].toLowerCase(), w = nmWord(m[2], true);
  if (/^(ทำ|is made)/.test(how)) return w && NMT[w.k].mat ? { k: '', m: w.m } : null; if (w) return w; if (!/ชื่อ|เรียก|called|named/.test(how)) return null; const n = m[2].replace(/[<>\u2190-\u21ff\u{1F000}-\u{1FFFF}]/gu, '').trim(); return n && n.length <= 20 && n.split(' ').length <= 3 ? { k: '', m: '', n } : null;
}
/* names written beside things. T: [[x0, y0, x1, y1]] where the drawn things are, L: [{ w: { k, m }, b }] the labels that are names
   -> Map index -> { k, m }. A label belongs to the thing it stands by, when no other stands nearly as near; two names for one are none */
function nmGive(T, L, far) {
  far = far || 70; const gap = (a, b) => Math.hypot(Math.max(a[0] - b[2], b[0] - a[2], 0), Math.max(a[1] - b[3], b[1] - a[3], 0)), out = new Map(), odd = new Set();
  for (const l of L) { const D = T.map((b, i) => [gap(b, l.b), i]).filter((d) => d[0] <= 2 * far + 14).sort((a, b) => a[0] - b[0]); if (!D.length || D[0][0] > far) continue; let i = D[0][1]; const near = D.filter((d) => d[0] <= 2 * D[0][0] + 14); if (near.length > 1) { /* inside one of them, and that one alone */ const c = [(l.b[0] + l.b[2]) / 2, (l.b[1] + l.b[3]) / 2], In = near.filter((d) => { const b = T[d[1]]; return c[0] > b[0] && c[0] < b[2] && c[1] > b[1] && c[1] < b[3]; }); if (In.length === 1) i = In[0][1]; else { /* straight under or over the nearest, and under no other: things side by side with a word to each */ const over = (d) => c[0] > T[d[1]][0] && c[0] < T[d[1]][2]; if (near.filter(over).length !== 1 || !over(near[0]) || near[1][0] < 1.5 * near[0][0] + 8) continue; } }
    const was = out.get(i), w = l.w; if (!was) out.set(i, { k: w.k, m: w.m || '' }); else if (was.k !== w.k || (was.m || '') !== (w.m || '')) { /* a boat, and beside it: steel */ const A = nmHas(was.k) && NMT[was.k].mat, B = nmHas(w.k) && NMT[w.k].mat; if (A && !B) out.set(i, { k: w.k, m: was.m }); else if (B && !A && (!was.m || was.m === w.m)) out.set(i, { k: was.k, m: w.m }); else odd.add(i); } }
  for (const i of odd) out.delete(i); return out;
}
const nmShown = (v) => (v ? v.n || (nmHas(v.k) ? NMT[v.k].th[0] : '') : '');
if (typeof module === 'object' && module && module.exports) module.exports = Object.assign(module.exports, { NMT, nmWord, nmTold, nmGive, nmShown });

/* ---------- what is written on the page beside a drawing (task 9.20, switch "inkvals") ----------
   The words come from typed boxes, and from handwriting that was read before for some other reason. Nothing is read by itself: writing
   nobody has read is given back as such, and only a tap on the button in the panel of a part sends it to the AI, one sheet of numbered
   squares with nothing else of the page on it (nmRead). NM is what the other parts of the app use ---------- */
const nmBox = (ids, by) => ids.map((i) => by.get(i)).filter(Boolean).map(sbox).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [1e9, 1e9, -1e9, -1e9]);
const nmGap = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0);
/* the readings of this page that still hold: [{ t, ids }] */
async function nmSaid(pid) {
  if (!inkOn()) return []; try { await need('aipages'); const out = []; for (const k of ((await ikIndex()).get(pid) || []).filter((x) => x[0] === 'i').slice(0, 60)) { const m = await ikAt(pid, k); if (m && m.ids.length) out.push({ t: String(m.t), ids: m.ids }); } return out; } catch (e) { return []; }
}
/* writing beside what was drawn. body: the refs of the drawing, notes: refs known to be writing, box: where the drawing is
   -> [{ t: the words or null, b, ids: strokes, many: the boxes when one reading covers several }] */
async function nmLabels(body, notes, box, pad) {
  pad = pad || 70; const near = (b) => nmGap(b, box) <= pad, out = [], B = new Set(body.map((r) => r.id)), Nt = new Set(notes.map((r) => r.id)), st = shownStrokes().map((x) => x.s).filter((s) => s && s.p && s.p.length >= 3 && s.k !== 'h'), by = new Map(st.map((s) => [s.id, s]));
  for (const it of visibleItems()) { if ((it.type && it.type !== 'text') || !it.md || it.diary) continue; const b = tightItemBox(it); if (!near(b)) continue; const L = String(it.md).split('\n').filter((l) => l.trim()).slice(0, 12), h = (b[3] - b[1]) / Math.max(1, L.length); if (L.length > 1 && b[2] - b[0] < 260) L.forEach((l, i) => out.push({ t: l.slice(0, 200), b: [b[0], b[1] + h * i, b[2], b[1] + h * (i + 1)] })); else out.push({ t: String(it.md).slice(0, 600), b }); }
  const S1 = st.filter((s) => Nt.has(s.id) || (!s.on && !B.has(s.id) && near(sbox(s)))); if (!S1.length) return out;
  const W = inkWords(S1.concat(body.map((r) => by.get(r.id)).filter(Boolean)), { mark: { w: [...Nt], d: [...B] } }), G = W.groups.filter((g) => g.k === 'w' && !g.lead && g.ids.some((i) => !B.has(i))).map((g) => ({ ids: g.ids.filter((i) => !B.has(i)), b: g.b, t: null })); const said = await nmSaid(S.pid);
  for (const g of G) { const own = said.filter((r) => r.ids.every((i) => g.ids.includes(i))), has = new Set([].concat(...own.map((r) => r.ids))), one = own.find((r) => r.ids.length === g.ids.length); if (one) g.t = one.t; else if (own.length && g.ids.every((i) => has.has(i))) g.t = own.map((r) => r.t).join('\n'); }
  /* one reading of several labels, or of the drawing with them */
  for (const r of said) { const R = new Set(r.ids), in1 = G.filter((g) => g.t == null && g.ids.every((i) => R.has(i))); if (!in1.length) continue; const rest = r.ids.filter((i) => !B.has(i) && !in1.some((g) => g.ids.includes(i))); if (in1.length === 1 && !rest.length) { in1[0].t = r.t; continue; } for (const g of in1) g.t = ''; out.push({ t: r.t, b: nmBox([].concat(...in1.map((g) => g.ids)), by), many: in1.map((g) => g.b), ids: [] }); }
  return out.concat(G.slice(0, 40));
}
/* what one group of strokes was read as since */
async function nmPeek(L) { const said = await nmSaid(S.pid); return L.map((ids) => { const r = said.find((x) => x.ids.length === ids.length && x.ids.every((i) => ids.includes(i))); return r ? r.t : null; }); }
/* each label in a square of its own with its number: nothing else of the page is sent */
async function nmSheet(L) {
  const C = 5, w = 190, h = 130, c = document.createElement('canvas'), n = L.length; c.width = w * Math.min(C, n); c.height = h * Math.ceil(n / C); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.lineJoin = x.lineCap = 'round';
  L.forEach((P, i) => { const X = (i % C) * w, Y = Math.floor(i / C) * h, b = P.reduce((a, l) => l.reduce((q, p) => [Math.min(q[0], p[0]), Math.min(q[1], p[1]), Math.max(q[2], p[0]), Math.max(q[3], p[1])], a), [1e9, 1e9, -1e9, -1e9]), k = Math.min((w - 40) / Math.max(8, b[2] - b[0]), (h - 46) / Math.max(8, b[3] - b[1]), 5), dx = X + w / 2 - k * (b[0] + b[2]) / 2, dy = Y + h / 2 + 12 - k * (b[1] + b[3]) / 2; x.strokeStyle = '#C8CED8'; x.lineWidth = 1; x.strokeRect(X + 0.5, Y + 0.5, w - 1, h - 1); x.fillStyle = '#B42318'; x.font = 'bold 16px sans-serif'; x.fillText('#' + (i + 1), X + 6, Y + 18); x.strokeStyle = '#14181F'; x.lineWidth = 4; for (const p of P) { x.beginPath(); p.forEach((q, j) => (j ? x.lineTo(q[0] * k + dx, q[1] * k + dy) : x.moveTo(q[0] * k + dx, q[1] * k + dy))); if (p.length === 1) x.lineTo(p[0][0] * k + dx + 0.1, p[0][1] * k + dy); x.stroke(); } });
  return new Promise((r) => c.toBlob(r, 'image/png'));
}
/* asked for by a tap only. L: lists of stroke ids -> their words in the same order ('' when they could not be read), null when stopped or failed */
async function nmRead(L, box) {
  const by = new Map(shownStrokes().map((x) => [x.s.id, x])), pid = S.pid, was = await nmPeek(L), Q = L.map((ids, i) => ({ i, refs: ids.map((d) => by.get(d)).filter(Boolean).map((x) => ({ layer: x.layer || DEV, id: x.s.id })), P: ids.map((d) => by.get(d)).filter(Boolean).map((x) => strokePts(x.s.p)) })).filter((q) => was[q.i] == null && q.P.length).slice(0, 25), out = was.map((t) => t); if (!Q.length) return out.map((t) => t || '');
  if (!needAI('read')) return null; const ctl = new AbortController(), W = floatWait('กำลังอ่านค่าที่เขียนข้างรูป', ['อ่านลายมือ', 'ใส่ค่าให้แต่ละชิ้น'], () => ctl.abort(), box);
  try {
    const blob = await nmSheet(Q.map((q) => q.P)), res = await AI.run('read', 'The picture is a sheet of ' + Q.length + ' numbered squares. Each holds one piece of handwriting from beside a drawing a teacher made: a name such as R1, a quantity with its unit such as 5 Ω, 12 V, 100 µF, 2 kg or 5 m/s, or a Thai word.\nReply with one line for each square and nothing else:\n#1 | what is written\nKeep the unit and its prefix exactly as written, write numbers in digits, and leave the part after | empty when it cannot be read with certainty.', { images: [blob], signal: ctl.signal, ink: true, maxTokens: 600 });
    for (const l of String((res && res.text) || '').split('\n')) { const m = /^\s*#?\s*(\d+)\s*[|:]\s*(.*)$/.exec(l); if (m && +m[1] >= 1 && +m[1] <= Q.length) out[Q[+m[1] - 1].i] = m[2].replace(/\|/g, ' ').trim().slice(0, 200); } W.close();
    if (S.pid === pid) for (const q of Q) if (out[q.i]) inkPut(await inkGet('text', q.refs), { text: out[q.i] }); return out.map((t) => t || '');
  } catch (e) { W.close(); if (!(e && e.code === 'cancelled') && !ctl.signal.aborted) toast(aiErr(e), 4000); return null; }
}
/* the one quantity of a kind beside a drawing: its number, null when it is written and not known, undefined when nothing is written. refs may hold
   the writing as well */
async function nmBeside(refs, box, k, notes) {
  const st = refs.map((r) => ({ r, s: findStroke(r) })).filter((x) => x.s && x.s.p), W = notes ? null : inkWords(st.map((x) => x.s), {}), nt = notes || st.filter((x) => W.words.has(x.s.id)).map((x) => x.r), N = new Set(nt.map((r) => r.id)), body = refs.filter((r) => !N.has(r.id)); if (!body.length) return undefined;
  const L = await nmLabels(body, nt, box), o = ivOne(L.map((l) => l.t).filter((t) => t), k); return o.odd ? null : o.v != null ? o.v : L.some((l) => l.t == null) ? null : undefined;
}
/* ---------- the names on the page (task 9.20, switch "names") ----------
   A name that was told or chosen is kept with the lines of the thing, in fields older versions pass over: nm what is shown, nk the key of
   NMT, mt what it is made of. So it moves, is copied, undone and deleted with them. A name
   that is only written beside the thing is not kept: it is looked up each time, so rubbing the word out takes the name away ---------- */
const NMP = { pid: '', said: [] }, nmOn = () => flagOn('names'), nmId = (v) => (typeof v === 'string' && /^[\w-]{1,24}$/.test(v) ? v : '');
/* the name the lines carry: all of the thing named so, or most of it with nothing else said (a line was added) */
function nmKept(refs) {
  const S1 = refs.map(findStroke).filter((s) => s && s.p && s.k !== 'h'), C = new Map(); let n = 0; for (const s of S1) { const l = s.p.length; n += l; const v = nmClean(s); if (!v) continue; const k = JSON.stringify(v), q = C.get(k) || { v, l: 0 }; q.l += l; C.set(k, q); }
  if (C.size !== 1) return null; const q = [...C.values()][0]; return q.l > 0.5 * n ? q.v : null;
}
function nmClean(s) { const k = nmHas(s.nk) ? s.nk : '', m = typeof s.mt === 'string' && /^[a-z]{1,12}$/.test(s.mt) ? s.mt : '', n = !k && typeof s.nm === 'string' ? s.nm.replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 20) : ''; return k || m || n ? Object.assign({ k, m }, n ? { n } : {}) : null; }
/* v { k, m, n } or null to take the name away. One step of undo */
function nmSet(refs, v) {
  const L = refs.filter((r) => r.layer !== 'teacher' && findStroke(r)); if (!L.length || (typeof pageLock === 'function' && pageLock())) return false; const lay = [...new Set(L.map((r) => r.layer))], snap = () => Object.fromEntries(lay.map((l) => [l, clone(layerArr(l))])), was = snap();
  for (const r of L) { const s = findStroke(r); for (const k of ['nm', 'nk', 'mt']) delete s[k]; if (v && (v.k || v.m || v.n)) { s.nm = nmShown(v) || nmMade(v.m); if (v.k) s.nk = v.k; if (v.m) s.mt = v.m; } } saveLayers(new Set(lay)); pushUndo({ t: 'layers', before: was, after: snap() }); return true;
}
const nmMade = (m) => { const k = m && Object.keys(NMT).find((x) => NMT[x].mat && NMT[x].m === m); return k ? nmHere({ k }) : ''; };
/* as it is said in the language of the app */ const nmHere = (v) => (v ? v.n || (nmHas(v.k) ? (UI_LANG === 'th' ? NMT[v.k].th[0] : NMT[v.k].en[0]) : '') : '');
/* the labels of the page that are names: typed, and handwriting that was read (as it was when the page was looked at last) */
function nmTags(skip) {
  const out = [], by = new Map(shownStrokes().map((x) => [x.s.id, x.s])); for (const it of visibleItems()) { if ((it.type && it.type !== 'text') || !it.md || it.diary || String(it.md).length > 60) continue; const w = nmWord(it.md); if (w) out.push({ w, b: tightItemBox(it) }); }
  if (NMP.pid === S.pid) for (const r of NMP.said) { if (r.t.length > 60 || (skip && r.ids.some((i) => skip.has(i))) || !r.ids.every((i) => by.has(i))) continue; const w = nmWord(r.t); if (w) out.push({ w, b: nmBox(r.ids, by) }); } return out;
}
async function nmLook() { const pid = S.pid, L = await nmSaid(pid); if (S.pid === pid) { NMP.pid = pid; NMP.said = L; } }
/* the name of each of these things: [{ refs, box }] -> [{ k, m, n } | null]. All the drawn things of the page together: the more is known of
   what stands near, the less is mistaken */
function nmNames(T) { const K = T.map((t) => (t.refs && t.refs.length ? nmKept(t.refs) : null)), G = nmGive(T.map((t) => t.box), nmTags()); return T.map((t, i) => K[i] || G.get(i) || null); }
/* the name of one drawing (refs), with the other drawings of the page as they lie: strokes that touch are one */
async function nmOf(refs, box) {
  const k = nmKept(refs); if (k) return k; await nmLook(); const own = new Set(refs.map((r) => r.id)), rest = shownStrokes().map((x) => x.s).filter((s) => s && s.p && s.k !== 'h' && !own.has(s.id) && !s.on), W = rest.length ? inkWords(rest.slice(-600), {}) : { groups: [] }, others = W.groups.filter((g) => g.k === 'd').map((g) => g.b), pics = visibleItems().filter((it) => it.type && it.type !== 'text' && !isBgItem(it)).map(itemBox);
  return nmGive([box].concat(others, pics), nmTags()).get(0) || null;
}
/* everything drawn among these lines as separate things, each with its name or none (the models of named things, app/nmplay.js). Lines that touch are
   one; a piece without a name beside one named thing, or inside it, is part of it. notes: refs known to be writing -> [{ v, refs, b }] */
async function nmParts(refs, notes) {
  const by = new Map(refs.map((r) => [r.id, r])), st = refs.map(findStroke).filter((s) => s && s.p && s.p.length >= 3 && s.k !== 'h' && s.k !== 'n'), kept = st.filter((s) => nmClean(s)).map((s) => s.id); if (!st.length || st.length > 700) return []; await nmLook();
  const W = inkWords(st, { mark: { w: (notes || []).map((r) => r.id).filter((i) => !kept.includes(i)), d: kept } }), un = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], gap = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0), mk = (g) => ({ refs: g.ids.map((i) => by.get(i)).filter(Boolean), b: nmBox(g.ids, new Map(st.map((s) => [s.id, s]))) }), T = W.groups.filter((g) => g.k === 'd' && !g.lead).map(mk); if (!T.length) return [];
  const N = nmNames(T.map((t) => ({ refs: t.refs, box: t.b }))); T.forEach((t, i) => { t.v = N[i]; t.kept = !!nmKept(t.refs); }); const whole = nmKept([].concat(...T.map((t) => t.refs)));
  /* one name chosen for all that was circled, its pieces near one another: one thing */
  for (let go = whole && T.length > 1; go;) { go = false; for (let i = 0; i < T.length && !go; i++) for (let j = i + 1; j < T.length; j++) if (gap(T[i].b, T[j].b) <= 30) { T[i].refs.push(...T[j].refs); T[i].b = un(T[i].b, T[j].b); T.splice(j, 1); go = true; break; } }
  if (!T.some((t) => t.v)) { const b = T.map((t) => t.b).reduce(un), v = await nmOf([].concat(...T.map((t) => t.refs)), b); return v ? [{ v, refs: [].concat(...T.map((t) => t.refs)), b }] : T; }
  for (let go = true; go;) { go = false; for (const t of T.filter((x) => !x.v)) { const L = T.filter((x) => x.v && gap(x.b, t.b) <= 14); if (L.length !== 1) continue; L[0].refs.push(...t.refs); L[0].b = un(L[0].b, t.b); T.splice(T.indexOf(t), 1); go = true; break; } }
  return T;
}
/* said to the companion: "this is a lamp". What is circled; or the only drawing there is; else it says how */
async function nmSay(t) {
  if (!nmOn()) return null; const v = nmTold(t); if (!v || !S.page) return null; let refs = S.sel && S.sel.strokes.length ? S.sel.strokes.slice() : null;
  if (!refs && S.sel && S.sel.items.length) return null; if (!refs) { const W = inkWords(shownStrokes().filter((x) => x.layer !== 'teacher').map((x) => x.s).filter((s) => s && s.p && s.k !== 'h' && !s.on), {}), G = W.groups.filter((g) => g.k === 'd' && !g.lead); if (!G.length) return null; if (G.length > 1) return { say: 'วงสิ่งนั้นก่อน แล้วบอกอีกที', act: 'think' }; const ids = new Set(G[0].ids); refs = shownStrokes().filter((x) => ids.has(x.s.id)).map((x) => ({ layer: x.layer, id: x.s.id })); }
  if (!v.k && v.m) { const was = nmKept(refs); if (was) Object.assign(v, { k: was.k, m: v.m }, was.n ? { n: was.n } : {}); } if (!nmSet(refs, v)) return { say: 'ตั้งชื่อให้อันนี้ไม่ได้', act: 'no' }; const n = nmHere(v), of = v.m && !(nmHas(v.k) && NMT[v.k].mat) && !(nmHas(v.k) && NMT[v.k].m === v.m) ? nmMade(v.m) : ''; return { say: !n ? 'จำแล้วว่าทำจาก' + of : of ? 'จำแล้วว่าเป็น' + n + ' ทำจาก' + of : 'จำแล้วว่าเป็น' + n, act: 'happy' };
}
/* a line of the sheet after circling: what this is. Typed or picked from the list; the AI only by its button. now: called with the name */
function nmField(host, all, box, now) {
  const W0 = inkWords(all.map(findStroke).filter((s) => s && s.p), {}), body = all.filter((r) => !W0.words.has(r.id)), refs = body.length ? body : all;
  const r = document.createElement('div'); r.className = 'nmrow'; const l = document.createElement('label'), i = document.createElement('input'), d = document.createElement('datalist'); l.htmlFor = i.id = 'nmName'; l.textContent = 'รูปนี้คือ'; i.type = 'text'; i.maxLength = 24; i.autocomplete = 'off'; i.placeholder = 'เช่น ไฟ เรือ เหล็ก'; d.id = 'nmList'; i.setAttribute('list', 'nmList'); for (const k in NMT) if (!NMT[k].amb) { const o = document.createElement('option'); o.value = nmHere({ k }); d.appendChild(o); }
  r.append(l, i, d); let cur = null; const show = (v) => { cur = v; i.value = v ? nmHere(v) || nmMade(v.m) : ''; };
  i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); i.blur(); } }; i.onchange = () => { const t = i.value.trim(), w = t ? nmWord(t, true) || { k: '', m: '', n: t.replace(/[<>]/g, '').slice(0, 20) } : null; if (JSON.stringify(w) === JSON.stringify(cur)) return; if (nmSet(refs, w)) { show(w); if (now) now(w); } };
  if (AI.ready('read')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.a = 'who'; b.textContent = 'ให้ AI ดู'; b.onclick = async () => { b.disabled = true; b.textContent = 'กำลังดู'; let w = null, bad = false; try { const im = await strokesBlob(refs.map(findStroke).filter(Boolean).map((s) => ({ s })), 12); const res = await AI.run('read', 'What single thing is drawn here? Answer with exactly one of these words, or the word none when it is not clear: ' + Object.keys(NMT).filter((k) => !NMT[k].amb).map((k) => NMT[k].en[0]).join(', ') + '.', { images: [im && im.blob ? im.blob : im], maxTokens: 200 }); w = nmWord(String((res && res.text) || '').split('\n')[0]); } catch (e) { bad = true; toast(aiErr(e), 3500); } b.disabled = false; b.textContent = 'ให้ AI ดู'; if (!i.isConnected) return; if (!w) { if (!bad) toast('ดูไม่ออก พิมพ์ชื่อได้', 2500); return; } if (nmSet(refs, w)) { show(w); if (now) now(w); } }; r.appendChild(b); }
  host.appendChild(r); nmOf(refs, box).then((v) => { if (r.isConnected && !cur && !i.value && document.activeElement !== i) { show(v); } }).catch(() => {}); return r;
}
/* the things the companion can be told of (palmove.js): the drawings and pictures get the names they have on the page */
const NM_CLS = { fire: 'fire', candle: 'fire', boat: 'boat', leaf: 'plant', tree: 'plant', plane: 'air', rocket: 'air', ball: 'ball', car: 'car', person: 'person', house: 'misc', cat: 'quad', dog: 'quad', bird: 'bird', fish: 'fish' };
function nmThings(O) { const T = O.filter((o) => (o.k === 'ink' || o.k === 'pic') && !o.nm), N = nmNames(T); T.forEach((o, i) => { const v = N[i], n = v && nmShown(v); if (!n) return; o.nm = n; o.sure = true; if (nmHas(v.k)) { o.kw = ' ' + NMT[v.k].th.concat(NMT[v.k].en).join(' ').toLowerCase() + ' '; if (!o.cls && NM_CLS[v.k]) o.cls = NM_CLS[v.k]; } }); return O; }
const NM = { parts: nmParts, beside: nmBeside, labels: nmLabels, read: nmRead, peek: nmPeek, find: ivFind, pair: ivPair, one: ivOne, tell: ivTell, of: nmOf, set: nmSet, kept: nmKept, look: nmLook, things: nmThings, say: nmSay, field: nmField, told: nmTold, word: nmWord, shown: nmShown };

