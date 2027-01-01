/* BURIN part: inkorder (loaded when first used) */
/* ---------- written over a thing that was made, to change it (switch "inkorder"; docs/ops.md, tests/t_inkmarks.js, tests/t_inkorder.js) ----------
   The pen on a made thing only writes, always: a ring, a tick, a note, a line under something changes nothing. The marks are looked at when
   the person taps the thing with a finger or the mouse, the tap that opens its strip anyway: when some of them can be an order, a card
   beside the thing shows it as it would become, with one line of what was understood. A tap on that picture does it, the marks go with
   the change, one undo brings both back. Two ways to take a mark: two pictures. Not certain: no picture. "แก้ตามที่เขียน" said to the companion
   is the same (palops.js).
   While the card is up the strip of the thing is not: "ปรับเอง" in the card, or a second tap on the thing, brings it. The card goes after
   eight seconds or with the next touch elsewhere, and marks that were passed over are not offered again by a tap.
   Only fresh marks count: written here since the app was opened, on the thing as it stands now. Turned, moved or changed since, its marks are
   notes again. Numbers and words are never guessed: what was read before is used, the rest is read by the AI after a tap on the button.
     inoMarks(strokes)     pure, no page: [{ id, p: [[x, y], ...], k, c, w }] -> [{ k, ids, ... }]
       ring { c, rx, ry, P }  cross { c, b }  shade { b, P, hl, c }  arrow { a, b }  dim { a, b }  line { a, b }
     O.look(it, x)         of a kind whose run gives no svg: a promise of the address of a picture of the thing as x makes it
     O.marks(it, marks, words) of a kind (solidops.js has it) -> [{ ids, alt: [{ ops, say }] }], in units of the picture of the box; a kind without it, or that answers { more: [...] },
                           gets inoPlain: a part crossed out, a value or an order that was written and read
     INO.offer(it)         { alt: [{ ops, ids, say, x }], text: [[ids]] not read yet, said: what was read and is no order }
   Runs in Node for the tests ---------- */

/* ----- the shapes ----- */
const inoD = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inoBox = (P) => P.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]);
/* points at equal steps, the tremble of the hand taken out */
function inoEven(P, n) {
  let L = 0; const s = [0]; for (let i = 1; i < P.length; i++) s.push(L += inoD(P[i], P[i - 1])); if (!(L > 0)) return { L: 0, P: [P[0], P[0]] }; const Q = []; let j = 0;
  for (let k = 0; k <= n; k++) { const t = L * k / n; while (j < P.length - 2 && s[j + 1] < t) j++; const d = s[j + 1] - s[j] || 1, f = Math.min(1, Math.max(0, (t - s[j]) / d)); Q.push([P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f]); } return { L, P: Q };
}
const inoCalm = (P) => P.map((p, i) => (i && i < P.length - 1 ? [(P[i - 1][0] + 2 * p[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * p[1] + P[i + 1][1]) / 4] : p));
const inoAng = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), inoTurn = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }, inoDeg = (a) => a * 180 / Math.PI;
/* how far apart two directions of lines are, 0 to 90 */
const inoLean = (a, b) => { const d = Math.abs(inoDeg(inoTurn(a - b))); return d > 90 ? 180 - d : d; };
/* the farthest a point of P is from the line between its ends */
function inoBow(P) { const a = P[0], b = P[P.length - 1], l = inoD(a, b) || 1; let m = 0; for (const p of P) m = Math.max(m, Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l); return m; }
/* corners: Douglas and Peucker */
function inoBend(P, e) { if (P.length < 3) return P.slice(); const a = P[0], b = P[P.length - 1], l = inoD(a, b); let m = 0, k = 0; for (let i = 1; i < P.length - 1; i++) { const p = P[i], d = l > 1e-6 ? (() => { const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l))); return inoD(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); })() : inoD(p, a); if (d > m) { m = d; k = i; } } return m <= e ? [a, b] : inoBend(P.slice(0, k + 1), e).slice(0, -1).concat(inoBend(P.slice(k), e)); }

function inoLook(s) {
  const e = inoEven(s.p, 72), P = inoCalm(inoCalm(e.P)), b = inoBox(P), x = { s, id: s.id, L: e.L, P, b, D: Math.hypot(b[2] - b[0], b[3] - b[1]) || 0.1, a: P[0], z: P[P.length - 1] }; x.ch = inoD(x.a, x.z); x.straight = x.L > 10 && x.ch / x.L > 0.93 && inoBow(P) < 0.055 * x.ch + 0.6; x.t = inoAng(x.a, x.z); return x;
}
/* one line round something, closed, as round as a hand makes it. Not a square, a D, a 6, a 9, a spiral or a loop with a tail */
function inoRing(x) {
  const b = x.b, w = b[2] - b[0], h = b[3] - b[1]; if (Math.min(w, h) < 16 || Math.max(w, h) > 3.2 * Math.min(w, h)) return null; const c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; if (x.ch > 0.36 * (w + h) / 2) return null; let sum = 0, abs = 0, turn = 0; const P = x.P, n = P.length, U = P.map((p) => [(p[0] - c[0]) / (w / 2), (p[1] - c[1]) / (h / 2)]);
  for (let i = 6; i < n; i += 3) { const d = inoTurn(inoAng(U[i - 3], U[i]) - inoAng(U[i - 6], U[i - 3])); turn += d; abs += Math.abs(d); } for (let i = 1; i < n; i++) sum += inoTurn(Math.atan2(U[i][1], U[i][0]) - Math.atan2(U[i - 1][1], U[i - 1][0]));
  const go = Math.abs(inoDeg(sum)); if (go < 315 || go > 505 || Math.abs(turn) < 0.86 * abs) return null; /* a corner: much of the turn in a twelfth of the way */ for (let i = 0; i + 10 < n; i++) if (Math.abs(inoDeg(inoTurn(inoAng(U[i + 7], U[i + 10]) - inoAng(U[i], U[i + 3])))) > 72) return null; const r = U.map((u) => Math.hypot(u[0], u[1])).sort((p, q) => p - q), q = (f) => r[Math.floor(f * (r.length - 1))]; if (q(0.04) < 0.76 || q(0.96) > 1.2 || q(1) > 1.29) return null;
  /* the corners of a square stand out on the slants, all four of them alike; a circle does not */
  const at = [45, 135, 225, 315].map((g) => { const a = U.filter((u) => Math.abs(inoDeg(inoTurn(Math.atan2(u[1], u[0]) - g * Math.PI / 180))) < 9).map((u) => Math.hypot(u[0], u[1])); return a.length ? a.reduce((m, v) => m + v, 0) / a.length : 1; }); if (at.filter((v) => v > 1.13).length > 1 || Math.min(...at) < 0.8) return null;
  return { k: 'ring', ids: [x.id], c, rx: w / 2, ry: h / 2, P: x.P };
}
/* back and forth over the same place: { n passes, gap between them, len of one } */
function inoPasses(x) {
  let best = null; const P = x.P.length < 200 ? inoCalm(inoEven(x.s.p, 260).P) : x.P;
  for (let g = 0; g < 180; g += 15) { const u = [Math.cos(g * Math.PI / 180), Math.sin(g * Math.PI / 180)], T = P.map((p) => p[0] * u[0] + p[1] * u[1]), lo = Math.min(...T), hi = Math.max(...T), w = hi - lo; if (w < 14) continue; const E = []; let ext = 0, dir = 0; for (let i = 1; i < T.length; i++) { const d = T[i] - T[ext]; if (!dir) { if (Math.abs(d) > 0.3 * w) { dir = Math.sign(d); E.push(ext); ext = i; } } else if (d * dir > 0) ext = i; else if (-d * dir > 0.3 * w) { E.push(ext); dir = -dir; ext = i; } } if (dir) E.push(ext); const S1 = []; for (let i = 1; i < E.length; i++) S1.push([P[E[i - 1]], P[E[i]]]); const len = S1.map((s) => inoD(s[0], s[1])).sort((a, b) => a - b); if (S1.length < 4) continue; const m = len[len.length >> 1]; if (len[0] < 0.3 * m) continue; if (!best || m * S1.length > best.len * best.n) best = { n: S1.length, len: m, S: S1 }; }
  if (!best) return null; /* a spiral or a spring goes round one way, a scribble turns back each time */ { const Q = inoEven(x.s.p, 40 + 8 * best.n).P; let one = 0, all = 0; for (let i = 6; i < Q.length; i += 3) { const d = inoTurn(inoAng(Q[i - 3], Q[i]) - inoAng(Q[i - 6], Q[i - 3])); if (Math.abs(d) > 2.6) continue; one += d; all += Math.abs(d); } if (Math.abs(one) > 0.7 * all && all > 6) return null; } const mid = best.S.map((s) => [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2]); let g = 0; for (let i = 1; i < mid.length; i++) g += inoD(mid[i], mid[i - 1]); best.gap = g / (mid.length - 1); return best;
}
/* does one of the straight legs of h run back from the point e of a shaft going in direction t? on which side */
function inoLeg(a, b, e, t, L) { const far = inoD(a, e) > inoD(b, e) ? a : b, near = far === a ? b : a, l = inoD(far, near); if (inoD(near, e) > Math.min(0.16 * L, 20) + 4 || l < Math.min(0.07 * L, 9) || l < 5 || l > 0.55 * L) return 0; const g = inoDeg(inoTurn(inoAng(near, far) - t - Math.PI)); return Math.abs(g) > 12 && Math.abs(g) < 72 ? Math.sign(g) : 0; }
/* a head at one end of a shaft: the lines that make it, or null. T: a bar across, as at the ends of a dimension */
function inoHead(x, e, t, X, used) {
  const L = x.L, side = {}, ids = []; let bar = null;
  for (const y of X) {
    if (y === x || used.has(y.id) || y.L > 1.15 * L || Math.min(inoD(y.a, e), inoD(y.z, e), ...y.P.map((p) => inoD(p, e))) > Math.min(0.16 * L, 20) + 5) continue;
    if (y.straight) { const m = [(y.a[0] + y.z[0]) / 2, (y.a[1] + y.z[1]) / 2]; if (inoD(m, e) < 0.3 * y.L + 2 && inoLean(y.t, t) > 68 && y.L > 7 && y.L < 0.6 * L) { bar = y; continue; } const s = inoLeg(y.a, y.z, e, t, L); if (s && !side[s]) { side[s] = 1; ids.push(y.id); } continue; }
    const B = inoBend(y.P, 0.1 * y.L); if (B.length === 3) { const p = inoLeg(B[0], B[1], e, t, L), q = inoLeg(B[2], B[1], e, t, L), l = [inoD(B[0], B[1]), inoD(B[1], B[2])]; if (inoD(B[1], e) < Math.min(0.16 * L, 20) + 5 && p && q && p !== q && Math.min(...l) > 0.4 * Math.max(...l)) return { ids: [y.id] }; }
  }
  return side[1] && side[-1] ? { ids } : bar ? { ids: [bar.id], bar: 1 } : null;
}
/* the whole arrow in one line: a long straight piece, then the head */
function inoOne(x) {
  const B = inoBend(x.P, 0.035 * x.L + 0.8); if (B.length < 4 || B.length > 6) return null;
  for (const Q of [B, B.slice().reverse()]) { const L = inoD(Q[0], Q[1]), t = inoAng(Q[0], Q[1]), R = Q.slice(1); if (L < 24 || L < 0.42 * x.L) continue; const e = Q[1], side = {}; let ok = true; for (let i = 0; i + 1 < R.length; i++) { const l = inoD(R[i], R[i + 1]); if (l > 0.6 * L) ok = false; const s = inoLeg(R[i], R[i + 1], e, t, L); if (s) side[s] = 1; else { /* across from the tip of one leg to the other */ if (inoLean(inoAng(R[i], R[i + 1]), t) < 60) ok = false; } } if (ok && side[1] && side[-1]) return { k: 'arrow', ids: [x.id], a: Q[0], b: e }; }
  return null;
}
/* a small line at the other end that is no head: then it is not sure to be an arrow */
const inoStray = (x, e, X, used, mine) => X.some((y) => y !== x && !used.has(y.id) && !mine.includes(y.id) && y.L < 0.55 * x.L && Math.min(...y.P.map((p) => inoD(p, e))) < Math.min(0.12 * x.L, 14) + 4);
function inoMarks(S1) {
  const X = (S1 || []).filter((s) => s && s.p && s.p.length > 1).map(inoLook).filter((x) => x.L > 4), used = new Set(), out = [], take = (m) => { m.ids.forEach((i) => used.add(i)); out.push(m); }, hl = (x) => x.s.k === 'h';
  /* shafts, the longest first: what stands at their ends belongs to them */
  for (const x of X.filter((y) => y.straight && y.L >= 26 && !hl(y)).sort((a, b) => b.L - a.L)) { if (used.has(x.id)) continue; const z = inoHead(x, x.z, x.t, X, used), a = inoHead(x, x.a, x.t + Math.PI, X, new Set([...used].concat(z ? z.ids : []))); if (a && z) take({ k: 'dim', ids: [x.id].concat(a.ids, z.ids), a: x.a, b: x.z }); else if (z && !z.bar && !inoStray(x, x.a, X, used, z.ids)) take({ k: 'arrow', ids: [x.id].concat(z.ids), a: x.a, b: x.z }); else if (a && !a.bar && !inoStray(x, x.z, X, used, a.ids)) take({ k: 'arrow', ids: [x.id].concat(a.ids), a: x.z, b: x.a }); }
  for (const x of X) if (!used.has(x.id) && !x.straight && !hl(x)) { const m = inoOne(x); if (m) take(m); }
  /* two lines that cross in their middles, both on the slant: a plus is no cross */
  const T = X.filter((x) => x.straight && x.L >= 18 && !hl(x) && !used.has(x.id)), slant = (x) => { const g = Math.abs(inoDeg(x.t)) % 180, d = g > 90 ? 180 - g : g; return d > 17 && d < 73; };
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const p = T[i], q = T[j]; if (used.has(p.id) || used.has(q.id) || !slant(p) || !slant(q) || Math.min(p.L, q.L) < 0.52 * Math.max(p.L, q.L) || inoLean(p.t, q.t) < 32) continue; const u = [p.z[0] - p.a[0], p.z[1] - p.a[1]], v = [q.z[0] - q.a[0], q.z[1] - q.a[1]], w = [q.a[0] - p.a[0], q.a[1] - p.a[1]], D = u[0] * v[1] - u[1] * v[0]; if (!D) continue; const s = (w[0] * v[1] - w[1] * v[0]) / D, t = (w[0] * u[1] - w[1] * u[0]) / D; if (s < 0.22 || s > 0.78 || t < 0.22 || t > 0.78) continue; const others = T.some((y) => y !== p && y !== q && !used.has(y.id) && y.P.some((o) => inoD(o, [p.a[0] + u[0] * s, p.a[1] + u[1] * s]) < 0.2 * p.L)); if (others) continue; /* a star */ take({ k: 'cross', ids: [p.id, q.id], c: [p.a[0] + u[0] * s, p.a[1] + u[1] * s], b: inoBox(p.P.concat(q.P)) }); }
  /* shaded with many lines side by side */
  const seen = new Set(); for (const x of T) { if (used.has(x.id) || seen.has(x.id)) continue; const G = T.concat(X.filter((y) => hl(y) && y.straight && y.L >= 18)).filter((y, i, A) => A.indexOf(y) === i && !used.has(y.id) && hl(y) === hl(x) && inoLean(y.t, x.t) < 13 && y.L > 0.35 * x.L && y.L < 2.8 * x.L), n = [-Math.sin(x.t), Math.cos(x.t)], at = (y) => ((y.a[0] + y.z[0]) * n[0] + (y.a[1] + y.z[1]) * n[1]) / 2; G.sort((a, b) => at(a) - at(b)); const i = G.indexOf(x); let lo = i, hi = i; const step = 0.24 * x.L; while (lo > 0 && at(G[lo]) - at(G[lo - 1]) < step) lo--; while (hi < G.length - 1 && at(G[hi + 1]) - at(G[hi]) < step) hi++; const R = G.slice(lo, hi + 1); R.forEach((y) => seen.add(y.id)); if (R.length >= 5) take({ k: 'shade', many: 1, ids: R.map((y) => y.id), b: inoBox([].concat(...R.map((y) => y.P))), P: [].concat(...R.map((y) => y.P)), c: x.s.c || '' }); }
  const W = X.filter((y) => hl(y) && !used.has(y.id)); if (W.length) { const b = inoBox([].concat(...W.map((y) => y.P))); take({ k: 'shade', hl: 1, ids: W.map((y) => y.id), b, P: [].concat(...W.map((y) => inoEven(y.s.p, 120).P)), c: W[W.length - 1].s.c || '', w: Math.max(...W.map((y) => y.s.w || 0)), mix: new Set(W.map((y) => y.s.c)).size > 1 ? 1 : 0 }); }
  for (const x of X) {
    if (used.has(x.id)) continue; if (x.straight) { if (x.L >= 24) take({ k: 'line', ids: [x.id], a: x.a, b: x.z }); continue; } const r = inoRing(x); if (r) { take(r); continue; }
    const p = x.D >= 20 ? inoPasses(x) : null; /* drawn close together: joined letters and springs are not */ if (p && p.n >= 5 && p.gap < 0.24 * p.len) take({ k: 'shade', ids: [x.id], b: x.b, P: inoEven(x.s.p, 200).P, c: x.s.c || '', n: p.n });
  }
  return out;
}

/* ----- marks that belong to writing, and the writing ----- */
const inoGap = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0), inoDiag = (b) => Math.hypot(b[2] - b[0], b[3] - b[1]);
/* -> { M: marks that stand by themselves, W: [{ ids, b }] groups of writing }. A small ring, cross or line beside others of its size is a letter */
function inoSort(S1) {
  const B = new Map(S1.map((s) => [s.id, inoBox(s.p)])), of = (ids) => ids.map((i) => B.get(i)).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]), M0 = inoMarks(S1), M = [], out = new Set();
  for (const m of M0) { const b = of(m.ids), d = inoDiag(b), row = !m.hl && d < 62 && S1.some((s) => { if (m.ids.includes(s.id) || s.k === 'h') return false; const c = B.get(s.id), e = inoDiag(c), k = M0.find((x) => x.ids.includes(s.id)); if (k && k.k === m.k && Math.min(d, e) >= 34) return false; return inoGap(b, c) < 0.45 * Math.max(d, 24) && e > 0.35 * d && e < 2.3 * d; }); if (row) m.ids.forEach((i) => out.add(i)); else M.push(m); }
  const mine = new Set([].concat(...M.map((m) => m.ids))), L = S1.filter((s) => s.k !== 'h' && (out.has(s.id) || !mine.has(s.id))), up = L.map((_, i) => i), f = (i) => (up[i] === i ? i : (up[i] = f(up[i])));
  for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const a = B.get(L[i].id), b = B.get(L[j].id), h = Math.max(a[3] - a[1], b[3] - b[1], 14); if (inoGap(a, b) < Math.min(26, 0.7 * h) && inoDiag(a) < 260 && inoDiag(b) < 260) up[f(i)] = f(j); }
  const G = new Map(); L.forEach((s, i) => { const k = f(i); G.set(k, (G.get(k) || []).concat(s)); });
  /* a tick or one stray line is not writing */
  const W = [...G.values()].map((g) => ({ ids: g.map((s) => s.id), b: of(g.map((s) => s.id)), g })).filter((w) => { const d = inoDiag(w.b); return d > 9 && d < 420 && (w.g.length > 1 || (() => { let l = 0; const q = w.g[0].p; for (let i = 1; i < q.length; i++) l += inoD(q[i], q[i - 1]); return l > 1.7 * d; })()); }).map(({ ids, b }) => ({ ids, b })); return { M, W };
}

/* ----- the page ----- */
const INO_KINDS = ['solid', 'maker', 'mag', 'circ', 'fluid', 'rel'], INO_MOD = { solid: ['solid', 'slOps'], maker: ['maker', 'bvPalOps', 'opmaker'], mag: ['magnet', 'mnOps', 'opmagnet'], circ: ['circuit', 'ckOps', 'opcircuit'], fluid: ['fluid', 'flOps', 'opfluid'], rel: ['relief', 'rfOps', 'oprelief'] };
const inoKind = (it) => INO_KINDS.find((k) => it && it[k]), inoOn = () => flagOn('inkorder') && !!S.page && !S.present && !S.show;
const inoOps = (it) => { const K = INO_MOD[inoKind(it)]; try { return K && MODOK[K[0]] && (!K[2] || flagOn(K[2])) ? MODEV[K[0]]('typeof ' + K[1] + '==="undefined"?null:' + K[1]) : null; } catch (e) { return null; } };
const inoMay = (it) => !it.lock && !pageLock() && !(it.by === 'teacher' && isStudentSide()) && !zoPin(it) && planOn('palhand');
/* the thing as it stands: turned, moved or changed, it is another one, and what was written on it before is a note */
const inoSig = (it) => { const k = inoKind(it); return JSON.stringify([it.id, it.x, it.y, it.w, it[k]]); };
const inoH = (it) => { const e = itemsEl.querySelector('.item[data-id="' + it.id + '"]'); return (it.w || 400) * (it.solid ? it.solid.as || 0.86 : e && e.offsetWidth ? e.offsetHeight / e.offsetWidth : 0.7); };
/* id of the stroke -> { it, sig }: what it was written on, kept in memory only */
const INO_MK = new Map(), INO_T = new Map(), INO_OLD = new Set(); let inoWas = null, inoPid = '';
/* new lines of the pen are looked for when it is lifted, not while it writes */
function inoSeen() {
  if (!inoOn()) return; if (inoPid !== S.pid || !inoWas) { inoPid = S.pid; inoWas = new Set(S.mine.map((s) => s.id)); INO_MK.clear(); INO_OLD.clear(); INO_C.k = ''; /* written on this page before this part was there, on the things as they still are */ for (let i = S.undo.length - 1; i >= 0 && S.undo[i].t === 'add' && S.undo[i].stroke; i--) inoWas.delete(S.undo[i].stroke.id); } const N = []; for (let i = S.mine.length - 1; i >= 0 && !inoWas.has(S.mine[i].id); i--) N.push(S.mine[i]); if (!N.length) return; for (const s of N) inoWas.add(s.id);
  const L = (S.page.items || []).filter((it) => inoKind(it) && !zoHid(it)); if (!L.length) return; for (const s of N) { if (!s.p || s.p.length < 6 || s.k === 'n') continue; const b = sbox(s), near = L.map((it) => [it, inoGap(b, [it.x, it.y, it.x + (it.w || 400), it.y + inoH(it)])]).filter((x) => x[1] < 60).sort((p, q) => p[1] - q[1]), on = near.filter((x) => x[1] <= 0), t = on.length ? on[on.length - 1][0] : near.length ? near[0][0] : null; if (t && (!s.on || s.on === t.id || !L.some((x) => x.id === s.on))) INO_MK.set(s.id, { it: t.id, sig: inoSig(t) }); }
  if (INO_MK.size > 400) for (const k of [...INO_MK.keys()].slice(0, 100)) { INO_MK.delete(k); INO_OLD.delete(k); }
}
/* tap: without those that were passed over */
const inoFresh = (it, tap) => { if (!INO_MK.size || inoPid !== S.pid) return []; const g = inoSig(it), out = []; for (const s of S.mine) { const m = INO_MK.get(s.id); if (m && m.it === it.id && m.sig === g && !(tap && INO_OLD.has(s.id))) out.push(s); } return out; };

/* a kind that says nothing about marks: what is crossed out, and what was written beside a part and read */
function inoPlain(O, it, M, T) {
  const w = it.w || 400, h = inoH(it), sp = O.spots ? O.spots(it) : {}, th = O.things(it) || [], out = [], near = (p, r) => { const L = th.filter((q) => sp[q.id]).map((q) => [q, inoD(p, [sp[q.id][0] * w, sp[q.id][1] * h])]).sort((a, b) => a[1] - b[1]); return L.length && L[0][1] < r && (L.length < 2 || L[1][1] > 1.7 * L[0][1] + 6) ? L[0][0] : null; };
  for (const m of M) if (m.k === 'cross' || (m.k === 'shade' && !m.hl)) { const b = m.b, c = m.c || [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], q = near(m.k === 'cross' ? m.c : [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], 0.6 * inoDiag(b)); if (q && c) out.push({ ids: m.ids, alt: [{ ops: [{ do: it.maker ? 'remove' : 'del', id: q.id }], say: 'ลบ ' + q.name }] }); }
  for (const t of T) { const q = near([(t.b[0] + t.b[2]) / 2, (t.b[1] + t.b[3]) / 2], 110); let r = null; for (const x of q ? ['ปรับ' + q.name + 'เป็น ' + t.t, t.t] : [t.t]) { try { r = O.read(x, it, q ? q.id : ''); } catch (e) { r = null; } if (r && r.ops && r.ops.length && !r.ask && !r.neu) break; r = null; } if (r) out.push({ ids: t.ids, alt: [{ ops: r.ops, say: (q ? q.name + '\u00a0' : '') + t.t }] }); }
  return out;
}
const INO_C = { k: '', v: null };
/* what the fresh marks on this thing may be an order for. Kept until a line or the thing changes */
function inoOffer(it, tap) {
  const O = inoOn() && inoKind(it) && inoOps(it), none = { alt: [], text: [], said: '' }; if (!O || !O.run || !O.clean) return none; const F = inoFresh(it, tap); if (!F.length || F.length > 160) return none; const said = (ids) => INO_T.get(ids.slice().sort().join()), key = inoSig(it) + F.map((s) => s.id + s.p.length).join() + INO_T.size; if (INO_C.k === key) return INO_C.v;
  const S1 = F.map((s) => ({ id: s.id, k: s.k, c: s.c, w: s.w, p: strokePts(s.p).map((q) => [q[0] - it.x, q[1] - it.y]) })), { M, W: G } = inoSort(S1), T = [], text = [], res = { alt: [], text, said: '' }; for (const g of G) { const t = said(g.ids); if (t) T.push({ t, ids: g.ids, b: g.b }); else if (t == null) text.push(g.ids); }
  M.words = G; let L = []; try { const own = O.marks ? O.marks(it, M, T) : null; L = Array.isArray(own) ? own : inoPlain(O, it, M, T).concat((own && own.more) || []); } catch (e) { L = []; }
  /* each way tried by itself: only what can be done, and changes something */
  const run = (ops) => { try { const c = O.clean(ops, it); if (!c.ops.length || c.why.length) return null; const x = O.run(it, c.ops); const w = (x && x.why || []).length; /* a part of a board goes though the program names it: done, and said */ return x && !x.same && (!w || it.maker) ? { ops: c.ops, x, note: w ? 1 : 0 } : null; } catch (e) { return null; } };
  L = L.map((g) => { const seen = new Set(), alt = []; for (const a of g.alt) { const r = run(a.ops), j = r && JSON.stringify(r.x.data); if (r && !seen.has(j)) { seen.add(j); alt.push({ ops: r.ops, say: a.say, x: r.x, note: r.note }); } } return { ids: g.ids, alt }; }).filter((g) => g.alt.length);
  /* marks that can be taken in one way only go together; of those with more than one way, the last that was written */
  const one = L.filter((g) => g.alt.length === 1), two = L.filter((g) => g.alt.length > 1).pop(), base = { ops: [].concat(...one.map((g) => g.alt[0].ops)), ids: [].concat(...one.map((g) => g.ids)), say: [...new Set(one.map((g) => g.alt[0].say))].join(' และ ') };
  for (const a of (two ? two.alt.slice(0, 3) : base.ops.length ? [null] : [])) { const ops = base.ops.concat(a ? a.ops : []), r = L.length === 1 ? { ops: L[0].alt[a ? two.alt.indexOf(a) : 0].ops, x: L[0].alt[a ? two.alt.indexOf(a) : 0].x, note: L[0].alt[a ? two.alt.indexOf(a) : 0].note } : run(ops); if (r) res.alt.push({ ops: r.ops, x: r.x, note: r.note, ids: base.ids.concat(a ? two.ids : []), say: base.say + (a ? (base.say ? ' และ ' : '') + a.say : '') }); }
  const did = new Set([].concat(...res.alt.map((a) => a.ids))); res.said = T.filter((t) => !t.ids.some((i) => did.has(i))).map((t) => t.t).join(' ').slice(0, 60); INO_C.k = key; INO_C.v = res; return res;
}
/* handwriting that was read before, for whatever reason: no AI */
async function inoPeek(L) { if (!L.length) return false; try { await need('naming'); const T = await NM.peek(L); let n = false; T.forEach((t, i) => { if (t) { INO_T.set(L[i].slice().sort().join(), t); n = true; } }); return n; } catch (e) { return false; } }
/* asked for by a tap only. false: nothing was read */
async function inoAsk(it, tap) { const L = inoOffer(it, tap).text; if (!L.length) return false; try { await need('naming'); const T = await NM.read(L, itemBox(it)); if (!T) return false; T.forEach((t, i) => INO_T.set(L[i].slice().sort().join(), t || '')); return T.some((t) => t); } catch (e) { return false; } }
/* done as every order is (pmkDo of palops.js): the same checks, one step of undo with the marks in it */
async function inoDo(id, a) { await need('pal'); const it = findItem(id); if (!it || !inoFresh(it).some((s) => a.ids.includes(s.id))) return null; const r = await MODEV.pal('opcInk')(it, a.ops, a.ids, a.note); return r; }

/* ----- the card ----- beside the thing, in the size of the screen whatever the page is shown at. ids: the marks it is about */
const INO_S = { el: null, id: '', ids: [], strip: null, tm: 0 }, INO_WAIT = 8000;
function inoCss() {
  if ($('#inoCss')) return; const s = document.createElement('style'); s.id = 'inoCss';
  s.textContent = 'body.inoup .slbar,body.inoup #ckBar,body.inoup .item>.plpan,body.inoup .item>.flpan,body.inoup .item.plb>.gh,body.inoup #selbar,body.inoup #sel{visibility:hidden!important;opacity:0!important;pointer-events:none!important;transition:none!important}'
    + '#inoCard{position:fixed;z-index:17;box-sizing:border-box;max-width:min(600px,calc(100 * var(--vw, 1vw) - 16px));padding:4px 10px 10px;border-radius:14px;background:#fff;border:1px solid #D6DCE4;box-shadow:0 3px 14px rgba(20,26,34,.18)}.inol{display:flex;flex-wrap:wrap;gap:6px 8px}.inorow{font-family:var(--ui);font-size:16px;line-height:1.35;color:#14181F}.inotop{display:flex;align-items:center;gap:8px}.inotop b{flex:1 1 auto;min-width:0;font-weight:600;font-size:15px}.inotop button{flex:none;min-height:44px;padding:0 6px;border:0;background:none;color:#2F6FDE;font:inherit;font-size:15px;white-space:nowrap;cursor:pointer}.inorow button.inoc{display:flex;align-items:center;gap:8px;flex:0 1 auto;min-width:0;min-height:44px;box-sizing:border-box;padding:4px 12px 4px 4px;border:1.5px solid #2F6FDE;border-radius:12px;background:#F3F7FF;color:#14181F;font:inherit;text-align:left;cursor:pointer}'
    + '.inorow .inoc img{display:block;flex:none;height:62px;width:auto;max-width:92px;object-fit:contain;border-radius:8px;background:#fff}.inorow .inoc img[data-w]{width:92px;visibility:hidden}.inorow .inoc span{max-width:172px}.inorow .inoc:only-of-type span{max-width:260px}.inorow i{font-style:normal;white-space:nowrap}.inorow .inoa{min-height:44px;padding:0 14px;border:1px solid #C9D1DC;border-radius:22px;background:#fff;color:#14181F;font:inherit;cursor:pointer}.inorow .inon{align-self:center;color:#4A5463}.inorow button:focus-visible{outline:3px solid #2F6FDE;outline-offset:2px}.inorow[data-go] .inoc{opacity:.55}#inoCard.inonar .inoc,#inoCard.inonar .inoa{flex:1 1 100%!important}#inoCard.inonar .inoc span{max-width:none;min-width:0;flex:1 1 0}@media(max-width:560px){.inorow .inoc{flex:1 1 100%!important}.inorow .inoc span{max-width:none}}';
  document.head.appendChild(s);
}
const inoWrap = (host, t) => t.split(' ').forEach((w, i) => { if (i) host.appendChild(document.createTextNode(' ')); const e = document.createElement('i'); e.textContent = w; host.appendChild(e); });
/* the strip of the kind, as it is now: { on() is it there, show(), off() }, or null when a tap here brings none */
function inoStrip(it) {
  try {
    const k = inoKind(it), id = it.id, F = (n) => MODEV[INO_MOD[k][0]](n);
    if (k === 'solid') { const r = F('SLR').get(id); if (!r || !r.mine) return null; const s = r.sel; return { on: () => r.open && !!r.bar, show: () => F('slOpen')(r, s === -1 || s == null ? 0 : s), off: () => F('slShut')(r) }; }
    if (k === 'circ') { const B = F('CKR').bar; if (!B || B.id !== id) return null; const p = B.p; return { on: () => !!F('CKR').bar, show: () => F('ckStrip')(id, p), off: () => F('ckShut')() }; }
    if (k === 'maker') { const d = F('BVK').dock, r = d && d._r; if (!r || r.id !== id) return null; F('bvUndock')(r); return { on: () => !!F('BVK').dock, show: () => F('bvDock')(r), off: () => { const e = F('BVK').dock; if (e) F('bvUndock')(e._r); } }; }
    if (k === 'fluid') { const r = F('FLR').get(id); return r && r.pan && r.el && r.el.classList.contains('froff') ? { on: () => !!r.on, show: () => F('flShow')(r, true), off: () => F('flShow')(r, false) } : null; }
    /* a lifted piece is chosen by a tap: the bar over what is chosen is its strip */ if (k === 'rel') return { on: () => !!S.sel, show: () => { const x = findItem(id); if (x) selectItem(x); }, off: () => {} };
    const r = PLB.get(id); return r && (r.pan || r.ph) ? { on: () => !!r.on, show: () => plainShow(id, true), off: () => plainShow(id, false) } : null;
  } catch (e) { return null; }
}
function inoShut() { const e = INO_S.el; INO_S.el = null; clearTimeout(INO_S.tm); if (e) e.parentNode.remove(); }
/* the end of it. how: 'strip' for the strip, 'off' without it (its time is over, or it is done), '' for a touch elsewhere, which the strip minds itself.
   keep: still being read by the AI, not passed over */
function inoEnd(how, keep) {
  const q = INO_S.strip; if (INO_S.el && !keep) for (const i of INO_S.ids) INO_OLD.add(i); inoShut(); INO_S.strip = null; if (how === 'off') { try { if (q) q.off(); if (S.sel && S.sel.items.length === 1 && S.sel.items[0] === INO_S.id && !S.sel.strokes.length) clearSel(); } catch (e) { /* gone */ } } document.body.classList.remove('inoup'); if (q && how === 'strip') { try { if (!q.on()) q.show(); } catch (e) { /* gone */ } }
}
const inoClock = () => { clearTimeout(INO_S.tm); INO_S.tm = setTimeout(() => { const e = INO_S.el; if (!e) return; if (e.dataset.go || e.dataset.ask) inoClock(); else inoEnd('off'); }, INO_WAIT); };
function inoRow(id, busy) {
  const it = findItem(id); inoShut(); if (!it || !inoOn() || !inoMay(it)) return null; const Q = inoOffer(it, true), ask = Q.text.length && AI.ready('read'); if (!Q.alt.length && !ask && !(busy && Q.said)) return null;
  inoCss(); const r = document.createElement('div'), O = inoOps(it); r.className = 'inorow no-ink'; r.dataset.ino = id; INO_S.ids = [...new Set([].concat(...Q.alt.map((a) => a.ids), ...(ask ? Q.text : [])))]; if (!INO_S.ids.length) INO_S.ids = inoFresh(it, true).map((s) => s.id);
  { const t = document.createElement('div'), h = document.createElement('b'); t.className = 'inotop'; h.textContent = Q.alt.length > 1 ? 'แก้ตามที่เขียน แบบไหน' : 'แก้ตามที่เขียน'; t.appendChild(h); if (INO_S.strip) { const b = document.createElement('button'); b.type = 'button'; b.className = 'inow'; b.textContent = 'ปรับเอง'; b.onclick = (e) => { e.stopPropagation(); inoEnd('strip'); }; t.appendChild(b); } r.appendChild(t); } const L = document.createElement('div'); L.className = 'inol'; r.appendChild(L);
  for (const a of Q.alt) {
    const b = document.createElement('button'), m = document.createElement('img'); b.type = 'button'; b.className = 'inoc'; m.alt = ''; if (a.x.svg) { m.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(/xmlns=/.test(a.x.svg.slice(0, 300)) ? a.x.svg : a.x.svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')); b.appendChild(m); }
    else if (O && O.look) { m.dataset.w = 1; b.appendChild(m); (a.pic || (a.pic = O.look(it, a.x))).then((u) => { if (u) { m.addEventListener('load', () => { URL.revokeObjectURL(u); a.pic = null; }); delete m.dataset.w; m.src = u; } else m.remove(); }).catch(() => m.remove()); }
    const t = document.createElement('span'); inoWrap(t, a.say); b.appendChild(t); b.setAttribute('aria-label', 'แก้ตามที่เขียน ' + a.say); b.onclick = async (e) => { e.stopPropagation(); if (r.dataset.go) return; r.dataset.go = 1; let o = null; try { o = await inoDo(id, a); } catch (x) { o = { say: 'แก้ตอนนี้ไม่ได้' }; } if (INO_S.el === r) inoEnd('off'); if (o && o.say) toast(o.say, 3000); }; L.appendChild(b);
  }
  if (busy && Q.said && !Q.alt.length) { const n = document.createElement('span'); n.className = 'inon'; inoWrap(n, 'อ่านว่า ' + Q.said + ' แต่ยังไม่รู้ว่าให้แก้อะไร'); L.appendChild(n); }
  if (ask) { const b = document.createElement('button'); b.type = 'button'; b.className = 'inoa'; b.textContent = 'ให้ AI อ่านที่เขียน'; b.onclick = async (e) => { e.stopPropagation(); if (b.disabled) return; b.disabled = true; r.dataset.ask = 1; b.textContent = 'กำลังอ่าน'; const ok = await inoAsk(it, true); delete r.dataset.ask; if (INO_S.el === r || !INO_S.el) inoPut(id, ok); else if (ok) inoPut(id, true); }; L.appendChild(b); }
  return r;
}
function inoPut(id, busy) {
  const r = inoRow(id, busy); if (!r) { inoEnd(''); return false; } const c = document.createElement('div'); c.id = 'inoCard'; c.className = 'no-ink'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'แก้ตามที่เขียน'); c.appendChild(r); document.body.appendChild(c); document.body.classList.add('inoup'); INO_S.el = r; INO_S.id = id; INO_S.fig = null; inoClock(); inoPlace(); r.querySelectorAll('img').forEach((m) => { m.onload = inoPlace; }); return true;
}
/* what is seen of the thing in its box, and the marks, on the screen */
function inoFig(d) {
  if (INO_S.fig) return INO_S.fig; let q = d.getBoundingClientRect(); const cv = d.querySelector('canvas'); q = [q.left, q.top, q.right, q.bottom];
  if (cv && cv.width > 8 && cv.offsetWidth > 60) { try { const c = document.createElement('canvas'), n = 64; c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0, n, n); const D = g.getImageData(0, 0, n, n).data, r = cv.getBoundingClientRect(); let a = n, b = n, x = -1, y = -1; for (let i = 0; i < n * n; i++) if (D[4 * i + 3] > 60) { const u = i % n, v = i / n | 0; a = Math.min(a, u); x = Math.max(x, u); b = Math.min(b, v); y = Math.max(y, v); } if (x >= 0) q = [r.left + a / n * r.width, r.top + b / n * r.height, r.left + (x + 1) / n * r.width, r.top + (y + 1) / n * r.height]; } catch (e) { /* a picture of another site: the whole box */ } }
  const pg = pageEl.getBoundingClientRect(), k = pg.width / W, I = new Set(INO_S.ids); for (const s of S.mine) if (I.has(s.id)) { const b = sbox(s); q = [Math.min(q[0], pg.left + b[0] * k), Math.min(q[1], pg.top + b[1] * k), Math.max(q[2], pg.left + b[2] * k), Math.max(q[3], pg.top + b[3] * k)]; } return (INO_S.fig = q);
}
function inoPlace() {
  const c = $('#inoCard'), d = c && itemsEl.querySelector('.item[data-id="' + INO_S.id + '"]'); if (!d) return; const F = inoFig(d), v = vp.getBoundingClientRect(), g = 8, bars = [...document.querySelectorAll('#dock,.pagenav,#selbar,#palTalk')].filter((e) => e.offsetHeight > 0 && getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect()).filter((o) => o.height < v.height * 0.6), R = Math.min(v.right, innerWidth) - g, B = Math.min(v.bottom, innerHeight) - g;
  /* under it, over it, beside it, there also as a narrow one; with no room anywhere, where it hides least of the thing and the marks */
  const over = (x, y, w, h, o, m) => Math.max(0, Math.min(x + w, o[2] + m) - Math.max(x, o[0] - m)) * Math.max(0, Math.min(y + h, o[3] + m) - Math.max(y, o[1] - m)), T = [];
  for (const nar of innerWidth > 560 ? [0, 300, 236] : [0]) {
    c.classList.toggle('inonar', !!nar); c.style.width = nar ? nar + 'px' : ''; const w = c.offsetWidth, h = c.offsetHeight, lo = w + 2 * g <= v.width ? v.left + g : g, hi = w + 2 * g <= v.width ? R : innerWidth - g, cx = clamp((F[0] + F[2]) / 2 - w / 2, lo, Math.max(lo, hi - w)), cy = (F[1] + F[3]) / 2 - h / 2, lim = (x) => { let t = Math.max(v.top, 0) + g, b = B; for (const o of bars) if (o.right > x && o.left < x + w) { if ((o.top + o.bottom) / 2 < (v.top + v.bottom) / 2) t = Math.max(t, o.bottom + g); else b = Math.min(b, o.top - g); } return [t, Math.max(t, b - h)]; };
    const L = [[cx, F[3] + g], [cx, F[1] - h - g], [F[2] + g, cy], [F[0] - w - g, cy]]; for (const x of [cx, lo, hi - w]) { const m = lim(x); L.push([x, m[0]], [x, m[1]]); }
    L.forEach(([x, y], i) => { if (x < lo - 2 || x + w > hi + 2) { if (i > 1 && i < 4) return; x = clamp(x, lo, Math.max(lo, hi - w)); } const m = lim(x); y = clamp(y, m[0], m[1]); T.push({ x, y, nar, c: over(x, y, w, h, F, 4) + (nar ? 0.01 : 0) + i * 0.001 }); });
  }
  const p = T.sort((a, b) => a.c - b.c)[0]; c.classList.toggle('inonar', !!p.nar); c.style.width = p.nar ? p.nar + 'px' : ''; c.style.left = Math.round(p.x) + 'px'; c.style.top = Math.round(p.y) + 'px';
}
/* the thing was tapped. True: a card is up */
function inoTap(id) {
  const it = findItem(id); if (!it || !inoOn() || !inoMay(it) || !inoFresh(it, true).length) return false; const Q = inoOffer(it, true), L = Q.text; if (Q.alt.length || (L.length && AI.ready('read'))) INO_S.strip = inoStrip(it); const up = inoPut(id);
  if (L.length) inoPeek(L).then((n) => { if (n && findItem(id) && !P.size && (INO_S.id === id || !INO_S.el) && !L.every((g) => g.every((i) => INO_OLD.has(i)))) { if (!INO_S.el) INO_S.strip = inoStrip(it); inoPut(id); } }); if (Q.alt.length) whenCalm(() => need('pal').catch(() => {}), 'load for the marks'); return up;
}
const INO = { offer: inoOffer, tap: inoTap, ask: inoAsk, peek: inoPeek, fresh: (it) => inoFresh(it).length, may: inoMay, shut: () => inoEnd(''), show: (id) => inoPut(id),
  /* "แก้ตามที่เขียน": these words, and nothing of the notebook they could be about */
  words: (t) => { const s = String(t || '').trim(); return s.length < 60 && (/^(?:ช่วย|รบกวน|ลอง|ขอ)*(?:แก้|แก้ไข|ปรับ|ทำ|เปลี่ยน|จัดการ|เอา)(?:ชิ้นงาน|ชิ้นนี้|รูปนี้|อันนี้|มัน|ให้)*ตาม(?:รอย|เส้น)?(?:ที่)?(?:ฉัน|ผม|หนู|เรา|พี่|ครู)?(?:เขียน|วง|ขีด|วาด|มาร์ก|ลาก)(?:ไว้|ทับ|บน(?:ชิ้นงาน|ชิ้นนี้|รูป|รูปนี้|นี้)|ให้|หน่อย|ที|เลย|ด้วย|นะ|ครับ|คับ|ค่ะ|คะ|จ้ะ|\s)*$/.test(s) || /^(?:please\s+)?(?:change|fix|edit|do|adjust)\s+(?:it\s+|this\s+)?(?:as|what|like)\s+i\s+(?:wrote|drew|marked)(?:\s+(?:on it|there|here))?[.!]?$/i.test(s)); } };
if (typeof window !== 'undefined' && typeof S !== 'undefined') {
  let t0 = null, back = null; inoSeen();
  window.addEventListener('pointerdown', (e) => {
    const el = INO_S.el, c = el && el.parentNode; back = null;
    /* in the card: nothing behind it has to know */ if (c && c.contains(e.target)) { t0 = null; e.stopImmediatePropagation(); if (!el.dataset.go) inoClock(); return; }
    if (e.pointerType === 'pen' || S.tool === 'pen' || S.tool === 'hl') inoSeen(); t0 = e.pointerType === 'pen' || !e.isPrimary ? null : [e.clientX, e.clientY, performance.now()];
    if (el) { const q = INO_S.strip, d = e.target.closest && e.target.closest('.item'); if (q && d && d.dataset.id === INO_S.id && e.pointerType !== 'pen') back = { q, id: INO_S.id, g: inoSig(findItem(INO_S.id) || {}) }; inoEnd('', !!el.dataset.ask); }
  }, true);
  window.addEventListener('pointerup', (e) => {
    setTimeout(inoSeen, 0); const q = t0, b0 = back; t0 = back = null; if (!q || e.pointerType === 'pen' || !INO_MK.size || performance.now() - q[2] > 500 || Math.hypot(e.clientX - q[0], e.clientY - q[1]) > 9 || !e.target.closest) return; const d = e.target.closest('.item'); if (!d || !d.dataset.id || e.target.closest('button,input,select,textarea,label,.slbar,.plpan,.flpan')) return; const it = findItem(d.dataset.id); if (!inoKind(it)) return;
    /* the strip that comes with this tap is not shown when the card will be */ if (!b0 && inoOn() && inoFresh(it, true).length && inoMay(it)) { inoCss(); document.body.classList.add('inoup'); }
    /* after the strip is up */ setTimeout(() => {
      if (b0) { /* tapped once more: the strip, also where a second tap would have closed it */ const x = findItem(b0.id); try { if (x && b0.id === it.id && inoSig(x) === b0.g && !b0.q.on()) b0.q.show(); } catch (x) { /* gone */ } return; }
      if (P.size || !inoTap(it.id)) { if (!INO_S.el) document.body.classList.remove('inoup'); } }, 60);
  }, true);
}
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { inoMarks });

