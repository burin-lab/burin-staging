/* BURIN part: maker (loaded when first used) */
/* ---------- electric circuits, the working out (task 8.23, part "circuit", with cktdraw.js and circuit.js after it) ----------
   A circuit is a list of parts between points of a plane: { i, k, a: [x, y], b: [x, y], c, v, r, f, q, on, n }.
     k  wire bat res bulb sw cap ind amm volt gal dio led vr pot ac gnd fuse
     a, b its two ends (a battery is plus at b, a diode lets current from a to b); c the third end (the slider of a pot)
     v  its value in SI units (V, ohm, F, H; for ac the effective voltage; for a fuse the current it stands, A)
     r  the resistance inside a battery; f the frequency of an ac source; q where the slider of a pot stands (0 to 1)
     on whether a switch is closed
   Ends at the same point are joined; an end that lies on a wire is joined to it; wires that only cross are not.
   Wires, closed switches, ammeters and whole fuses are perfect conductors: the circuit is worked out with their ends as one
   node (modified nodal analysis), and the current in each of them follows from Kirchhoff's rule at every point (a perfect
   conductor shares by its length). One way for each kind of circuit:
     dc  no coil, capacitor or ac: one solution
     ac  ac sources, nothing but linear parts: one solution for each frequency with complex numbers, exact at every moment
     tr  the rest: steps in time (second order backward differences, a plain backward step after every change); diodes by
         Newton's method in each step
   Nothing here touches the page: the test runs this file alone against answers known from theory */
const CK_VT = 0.02585, CK_BIG = 1e9;
const CK_COND = { wire: 1, sw: 1, amm: 1, gal: 1, fuse: 1 };
/* the solution of A x = b, or null when A has none (partial pivoting; rows are arrays, changed here) */
function ckGauss(A, b) {
  const n = b.length; let big = 0;
  for (const r of A) for (const x of r) { const y = Math.abs(x); if (y > big) big = y; }
  if (!n) return []; if (!big) return null;
  const sc = A.map((r) => { let m = 0; for (const x of r) { const y = Math.abs(x); if (y > m) m = y; } return m || 1; });
  for (let i = 0; i < n; i++) {
    let p = i, best = Math.abs(A[i][i]) / sc[i]; for (let j = i + 1; j < n; j++) { const y = Math.abs(A[j][i]) / sc[j]; if (y > best) { best = y; p = j; } }
    if (!(best > 1e-14)) return null;
    if (p !== i) { let t = A[p]; A[p] = A[i]; A[i] = t; t = b[p]; b[p] = b[i]; b[i] = t; t = sc[p]; sc[p] = sc[i]; sc[i] = t; }
    const P = A[i], d = P[i];
    for (let j = i + 1; j < n; j++) { const Q = A[j], m = Q[i] / d; if (!m) continue; for (let k = i + 1; k < n; k++) Q[k] -= m * P[k]; Q[i] = 0; b[j] -= m * b[i]; }
  }
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; const P = A[i]; for (let k = i + 1; k < n; k++) s -= P[k] * b[k]; b[i] = s / P[i]; }
  return b.every(isFinite) ? b : null;
}
/* nodes nN (gnd[i] true: 0 V), stamps { t: 'G', a, b, g } a conductance, { t: 'J', a, b, i } a current from a to b through the
   part, { t: 'V', a, b, e, r } V(a) - V(b) = e - r I with I leaving at a. Answers { v: node voltages, i: current of each V } */
function ckMna(nN, gnd, st) {
  const ix = []; let n = 0; for (let i = 0; i < nN; i++) ix.push(gnd[i] ? -1 : n++);
  const n0 = n; for (const s of st) if (s.t === 'V') s.ix = n++;
  const A = []; for (let i = 0; i < n; i++) A.push(new Array(n).fill(0)); const z = new Array(n).fill(0);
  for (const s of st) {
    const a = ix[s.a], b = ix[s.b];
    if (s.t === 'G') { if (s.a === s.b) continue; if (a >= 0) A[a][a] += s.g; if (b >= 0) A[b][b] += s.g; if (a >= 0 && b >= 0) { A[a][b] -= s.g; A[b][a] -= s.g; } }
    else if (s.t === 'J') { if (a >= 0) z[a] -= s.i; if (b >= 0) z[b] += s.i; }
    else { if (a >= 0) { A[a][s.ix] -= 1; A[s.ix][a] += 1; } if (b >= 0) { A[b][s.ix] += 1; A[s.ix][b] -= 1; } A[s.ix][s.ix] += s.r || 0; z[s.ix] = s.e; }
  }
  const x = ckGauss(A, z); if (!x) return null;
  return { v: ix.map((i) => (i < 0 ? 0 : x[i])), i: st.filter((s) => s.t === 'V').map((s) => x[s.ix]), n0 };
}
/* the same with complex numbers (g, i and e are [re, im]), as real rows twice as many */
function ckMnaC(nN, gnd, st) {
  const ix = []; let n = 0; for (let i = 0; i < nN; i++) ix.push(gnd[i] ? -1 : n++);
  for (const s of st) if (s.t === 'V') s.ix = n++;
  const A = [], N = 2 * n; for (let i = 0; i < N; i++) A.push(new Array(N).fill(0)); const z = new Array(N).fill(0);
  const add = (r, c, g) => { A[r][c] += g[0]; A[r][c + n] -= g[1]; A[r + n][c] += g[1]; A[r + n][c + n] += g[0]; };
  for (const s of st) {
    const a = ix[s.a], b = ix[s.b];
    if (s.t === 'G') { if (s.a === s.b) continue; const m = [-s.g[0], -s.g[1]]; if (a >= 0) add(a, a, s.g); if (b >= 0) add(b, b, s.g); if (a >= 0 && b >= 0) { add(a, b, m); add(b, a, m); } }
    else if (s.t === 'V') { if (a >= 0) { add(a, s.ix, [-1, 0]); add(s.ix, a, [1, 0]); } if (b >= 0) { add(b, s.ix, [1, 0]); add(s.ix, b, [-1, 0]); } add(s.ix, s.ix, [s.r || 0, 0]); z[s.ix] += s.e[0]; z[s.ix + n] += s.e[1]; }
  }
  const x = ckGauss(A, z); if (!x) return null;
  return { v: ix.map((i) => (i < 0 ? [0, 0] : [x[i], x[i + n]])), i: st.filter((s) => s.t === 'V').map((s) => [x[s.ix], x[s.ix + n]]) };
}
const ckKey = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
/* the points, the pieces of conductor and the parts with their nodes. blown: ids of fuses that are gone */
function ckNet(parts, blown) {
  const at = new Map(), pts = [], P = (q) => { const k = ckKey(q); let i = at.get(k); if (i == null) { i = pts.length; at.set(k, i); pts.push([q[0], q[1]]); } return i; };
  for (const p of parts) { P(p.a); if (p.k !== 'gnd') P(p.b); if (p.c) P(p.c); }
  const cond = [], els = []; let hub = -1;
  for (const p of parts) {
    const a = P(p.a);
    if (p.k === 'gnd') { if (hub < 0) { hub = pts.length; pts.push([p.a[0], p.a[1] + 1e4]); } cond.push({ p, a, b: hub, len: 40, gnd: 1 }); continue; }
    const b = P(p.b), len = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
    if (a === b) continue;
    if (p.k === 'wire') {
      /* an end that lies on the wire joins it there */
      const on = []; for (let i = 0; i < pts.length; i++) { if (i === a || i === b || i === hub) continue; const q = pts[i], t = ((q[0] - p.a[0]) * (p.b[0] - p.a[0]) + (q[1] - p.a[1]) * (p.b[1] - p.a[1])) / (len * len); if (t <= 0 || t >= 1) continue; if (Math.hypot(p.a[0] + t * (p.b[0] - p.a[0]) - q[0], p.a[1] + t * (p.b[1] - p.a[1]) - q[1]) < 0.8) on.push([t, i]); }
      on.sort((x, y) => x[0] - y[0]); let prev = a, t0 = 0;
      for (const [t, i] of on.concat([[1, b]])) { if (i !== prev) cond.push({ p, a: prev, b: i, len: Math.max(1, (t - t0) * len) }); prev = i; t0 = t; }
    } else if (CK_COND[p.k]) { if ((p.k === 'sw' && !p.on) || (p.k === 'fuse' && blown && blown.has(p.i))) continue; cond.push({ p, a, b, len }); }
    else if (p.k === 'pot') {
      const q = Math.max(0, Math.min(1, p.q == null ? 0.5 : p.q)), c = p.c ? P(p.c) : -1;
      if (c < 0) els.push({ p, k: 'R', a, b, g: 1 / p.v, half: 0 });
      else { els.push({ p, k: 'R', a, b: c, g: 1 / Math.max(p.v * q, p.v * 1e-6), half: 1 }); els.push({ p, k: 'R', a: c, b, g: 1 / Math.max(p.v * (1 - q), p.v * 1e-6), half: 2 }); }
    }
    else if (p.k === 'bat') els.push({ p, k: 'V', a: b, b: a, e: p.v, r: p.r || 0, rev: 1 });
    else if (p.k === 'ac') els.push({ p, k: 'V', a: b, b: a, amp: p.v * Math.SQRT2, w: 2 * Math.PI * (p.f || 50), e: 0, r: p.r || 0, rev: 1 });
    else if (p.k === 'cap') els.push({ p, k: 'C', a, b, c: p.v });
    else if (p.k === 'ind') els.push({ p, k: 'L', a, b, l: p.v });
    else if (p.k === 'dio' || p.k === 'led') els.push({ p, k: 'D', a, b, is: p.k === 'dio' ? 1e-12 : 0.01 * Math.exp(-(p.v || 1.8) / 0.05), nv: p.k === 'dio' ? CK_VT : 0.05 });
    else if (p.k === 'volt') els.push({ p, k: 'R', a, b, g: 1 / CK_BIG });
    else els.push({ p, k: 'R', a, b, g: 1 / Math.max(p.v, 1e-9) });
  }
  /* nodes: points joined by conductors */
  const up = pts.map((_, i) => i), root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (const c of cond) up[root(c.a)] = root(c.b);
  const nm = new Map(), node = pts.map((_, i) => { const r = root(i); if (!nm.has(r)) nm.set(r, nm.size); return nm.get(r); }), nN = nm.size;
  for (const e of els) { e.na = node[e.a]; e.nb = node[e.b]; }
  /* pieces that hang together through any part: one point of each is 0 V (earth, or the minus of its first battery) */
  const u2 = Array.from({ length: nN }, (_, i) => i), r2 = (i) => { while (u2[i] !== i) { u2[i] = u2[u2[i]]; i = u2[i]; } return i; };
  for (const e of els) u2[r2(e.na)] = r2(e.nb);
  const gnd = new Array(nN).fill(false), done = new Set(), ref = (i) => { const r = r2(i); if (!done.has(r)) { done.add(r); gnd[i] = true; } };
  if (hub >= 0) ref(node[hub]); for (const e of els) if (e.k === 'V') ref(e.nb); for (let i = 0; i < nN; i++) ref(i);
  /* the sharing of current inside each joined group: the inverse of its (reduced) matrix, made once */
  const groups = []; const gm = new Map(); for (const c of cond) { const n = node[c.a]; if (!gm.has(n)) { gm.set(n, { pts: [], ix: new Map(), ed: [] }); groups.push(gm.get(n)); } const g = gm.get(n); for (const q of [c.a, c.b]) if (!g.ix.has(q)) { g.ix.set(q, g.pts.length); g.pts.push(q); } g.ed.push(c); }
  for (const g of groups) {
    const m = g.pts.length - 1; if (m < 1) { g.inv = null; continue; }
    const mk = () => { const A = Array.from({ length: m }, () => new Array(m).fill(0)); for (const c of g.ed) { const a = g.ix.get(c.a) - 1, b = g.ix.get(c.b) - 1, w = 1 / c.len; if (a >= 0) A[a][a] += w; if (b >= 0) A[b][b] += w; if (a >= 0 && b >= 0) { A[a][b] -= w; A[b][a] -= w; } } return A; };
    g.inv = []; for (let j = 0; j < m; j++) { const e = new Array(m).fill(0); e[j] = 1; g.inv.push(ckGauss(mk(), e) || new Array(m).fill(0)); }
  }
  return { pts, cond, els, node, nN, gnd, groups, hub };
}
/* the currents of the conductors from those of the parts */
function ckShare(net) {
  const inj = net.inj || (net.inj = new Float64Array(net.pts.length)); inj.fill(0);
  for (const e of net.els) { inj[e.a] -= e.i || 0; inj[e.b] += e.i || 0; }
  for (const g of net.groups) {
    const m = g.pts.length - 1, f = new Array(m + 1).fill(0);
    if (g.inv) for (let j = 0; j < m; j++) { const s = inj[g.pts[j + 1]]; if (s) for (let k = 0; k < m; k++) f[k + 1] += g.inv[j][k] * s; }
    for (const c of g.ed) c.i = (f[g.ix.get(c.a)] - f[g.ix.get(c.b)]) / c.len;
  }
}
/* a circuit that runs: ckSim(parts, old) carries the charge of capacitors and the current of coils over from old */
function ckSim(parts, old, blown) {
  const s = { parts, blown: blown || (old && old.blown) || new Set(), t: 0, st: new Map(), short: false, bad: false, rms: new Map(), V: [] };
  if (old) for (const [k, x] of old.st) s.st.set(k, { x: x.x, y: x.y, x1: null, y1: null, vd: x.vd });
  for (let guard = 0; guard < 8; guard++) { ckSimStart(s); if (!ckFuses(s)) break; }
  return s;
}
function ckSimStart(s) {
  const net = s.net = ckNet(s.parts, s.blown), els = net.els;
  const ac = els.some((e) => e.k === 'V' && e.amp), non = els.some((e) => e.k === 'D'), mem = els.some((e) => e.k === 'C' || e.k === 'L');
  s.mode = ac && !non ? 'ac' : ac || mem ? 'tr' : 'dc'; s.ac = ac; s.short = els.some((e) => e.k === 'V' && e.na === e.nb && (e.e || e.amp)); s.bad = false; s.still = false; s.fresh = true;
  for (const e of els) if (!s.st.has(e.p.i)) s.st.set(e.p.i, { x: 0, y: 0, x1: null, y1: null, vd: 0 });
  const T = els.filter((e) => e.amp).map((e) => 2 * Math.PI / e.w); s.T = T.length ? Math.max(...T) : 0;
  s.scale = ckScale(s);
  if (s.mode === 'dc') { ckPoint(s, 0); s.still = true; }
  else if (s.mode === 'ac') ckPhasors(s);
  else ckPoint(s, 1e-7 * (s.scale || 1)); /* the moment it starts */
  ckRead(s);
}
const ckNice = (x) => { const p = Math.pow(10, Math.floor(Math.log10(x))), m = x / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
/* how fast the time of the circuit runs beside the clock: a cycle in about two and a half seconds, a charge in a few */
function ckScale(s) {
  if (s.T) return s.T > 0.8 && s.T < 6 ? 1 : ckNice(s.T / 2.4);
  if (s.mode !== 'tr') return 1;
  const net = s.net, open = (x) => net.els.filter((e) => e !== x).map((e) => (e.k === 'V' ? { t: 'V', a: e.na, b: e.nb, e: 0, r: e.r || 1e-9 } : e.k === 'R' ? { t: 'G', a: e.na, b: e.nb, g: e.g } : e.k === 'L' ? { t: 'V', a: e.na, b: e.nb, e: 0, r: 1e-9 } : e.k === 'D' ? { t: 'G', a: e.na, b: e.nb, g: 0.1 } : { t: 'G', a: e.na, b: e.nb, g: 1e-12 }));
  let best = 0; const C = net.els.filter((e) => e.k === 'C'), L = net.els.filter((e) => e.k === 'L');
  for (const e of C.concat(L)) {
    if (e.na === e.nb) continue;
    const r = ckMna(net.nN, net.gnd, open(e).concat([{ t: 'J', a: e.nb, b: e.na, i: 1 }, { t: 'G', a: e.na, b: e.nb, g: 1e-12 }])); if (!r) continue;
    const R = Math.abs(r.v[e.na] - r.v[e.nb]), tau = e.k === 'C' ? R * e.c : e.l / Math.max(R, 1e-9); if (R > 1e8 && e.k === 'C') continue; if (e.k === 'L' && R < 1e-6) continue;
    if (tau > best) best = tau;
  }
  if (C.length && L.length) best = Math.max(best > 1e5 ? 0 : best, 2 * Math.PI * Math.sqrt(C[0].c * L[0].l) / 2.5);
  if (!best) return 1; const x = best / 1.2; return x > 0.2 && x < 4 ? 1 : ckNice(x);
}
/* the stamps of one moment. h 0: coils and capacitors do not count (dc). First step after a change: plain backward */
function ckStamps(s, h, soft) {
  const out = [];
  for (const e of s.net.els) {
    const m = s.st.get(e.p.i), a = e.na, b = e.nb;
    if (e.k === 'R') out.push({ t: 'G', a, b, g: e.g });
    else if (e.k === 'V') { const E = e.amp ? e.amp * Math.sin(e.w * (s.t + h)) : e.e; out.push({ t: 'V', a, b, e: E, r: e.r || (soft ? 0.01 : 0), el: e }); e.now = E; }
    else if (e.k === 'C') { const two = m.x1 != null; const g = (two ? 1.5 : 1) * e.c / h; out.push({ t: 'G', a, b, g }, { t: 'J', a, b, i: two ? -e.c * (4 * m.x - m.x1) / (2 * h) : -g * m.x }); }
    else if (e.k === 'L') { const two = m.x1 != null; const g = (two ? 2 / 3 : 1) * h / e.l; out.push({ t: 'G', a, b, g }, { t: 'J', a, b, i: two ? (4 * m.x - m.x1) / 3 : m.x }); }
    else { const v = m.vd || 0, x = Math.exp(Math.min(v / e.nv, 80)), g = e.is / e.nv * x + 1e-12, i = e.is * (x - 1); out.push({ t: 'G', a, b, g }, { t: 'J', a, b, i: i - g * v }); }
  }
  return out;
}
/* one moment worked out: h is how far on from s.t (nothing is kept until ckKeep) */
function ckPoint(s, h) {
  const net = s.net, D = net.els.filter((e) => e.k === 'D'); let r = null, soft = !!s.soft;
  for (let it = 0; it < 80; it++) {
    r = ckMna(net.nN, net.gnd, ckStamps(s, h, soft));
    if (!r && !soft) { soft = s.soft = true; r = ckMna(net.nN, net.gnd, ckStamps(s, h, true)); }
    if (!r) break; let off = 0;
    for (const e of D) { const m = s.st.get(e.p.i), v = r.v[e.na] - r.v[e.nb], v0 = m.vd || 0, vc = e.nv * Math.log(e.nv / (1.4142 * e.is)); let w = v;
      if (v > vc && Math.abs(v - v0) > 2 * e.nv) w = v0 > 0 ? (1 + (v - v0) / e.nv > 0 ? v0 + e.nv * Math.log(1 + (v - v0) / e.nv) : vc) : e.nv * Math.log(Math.max(v / e.nv, 1e-3));
      off = Math.max(off, Math.abs(w - v0), Math.abs(w - v)); m.vd = w; }
    if (!D.length || off < 1e-7) break;
  }
  if (!r) { s.bad = true; s.V = new Array(net.nN).fill(0); for (const e of net.els) { e.i = 0; e.v = 0; } return; }
  s.V = r.v; let k = 0;
  for (const e of net.els) {
    const m = s.st.get(e.p.i), v = r.v[e.na] - r.v[e.nb]; e.v = v;
    if (e.k === 'R') e.i = v * e.g; else if (e.k === 'V') e.i = -r.i[k++];
    else if (e.k === 'C') e.i = m.x1 != null ? e.c * (3 * v - 4 * m.x + m.x1) / (2 * h) : e.c * (v - m.x) / h;
    else if (e.k === 'L') e.i = m.x1 != null ? (2 * h / (3 * e.l)) * v + (4 * m.x - m.x1) / 3 : m.x + h * v / e.l;
    else e.i = e.is * (Math.exp(Math.min((m.vd || 0) / e.nv, 80)) - 1);
  }
  if (s.soft && net.els.some((e) => e.k === 'V' && Math.abs(e.i) > 60)) s.short = true;
}
function ckKeep(s) { for (const e of s.net.els) if (e.k === 'C' || e.k === 'L') { const m = s.st.get(e.p.i); m.x1 = m.x; m.x = e.k === 'C' ? e.v : e.i; } }
/* the frequencies of the sources, each with its complex answer; w 0 is the steady part (coils as wires, capacitors open) */
function ckPhasors(s) {
  const net = s.net, W = [...new Set(net.els.filter((e) => e.k === 'V').map((e) => (e.amp ? e.w : 0)))]; s.W = [];
  for (const w of W) {
    const mk = (soft) => net.els.map((e) => { const a = e.na, b = e.nb; return e.k === 'R' ? { t: 'G', a, b, g: [e.g, 0] } : e.k === 'V' ? { t: 'V', a, b, e: e.amp ? (e.w === w ? [0, -e.amp] : [0, 0]) : (w ? [0, 0] : [e.e, 0]), r: e.r || (soft ? 0.01 : 0) } : e.k === 'C' ? { t: 'G', a, b, g: [w ? 0 : 1e-12, w * e.c] } : w ? { t: 'G', a, b, g: [0, -1 / (w * e.l)] } : { t: 'V', a, b, e: [0, 0], r: 1e-9 }; });
    let r = ckMnaC(net.nN, net.gnd, mk(false)); if (!r) { r = ckMnaC(net.nN, net.gnd, mk(true)); if (r) { s.soft = true; } }
    if (!r) { s.bad = true; continue; }
    let k = 0; s.W.push({ w, v: r.v, el: net.els.map((e) => { const v = [r.v[e.na][0] - r.v[e.nb][0], r.v[e.na][1] - r.v[e.nb][1]]; let i; if (e.k === 'V' || (e.k === 'L' && !w)) { const x = r.i[k++]; i = [-x[0], -x[1]]; } else { const g = e.k === 'R' ? [e.g, 0] : e.k === 'C' ? [w ? 0 : 1e-12, w * e.c] : [0, -1 / (w * e.l)]; i = [g[0] * v[0] - g[1] * v[1], g[0] * v[1] + g[1] * v[0]]; } return { v, i }; }) });
  }
  if (s.soft && s.W.some((x) => x.el.some((q, j) => net.els[j].k === 'V' && Math.hypot(q.i[0], q.i[1]) > 60))) s.short = true;
  ckPhNow(s);
}
function ckPhNow(s) {
  const net = s.net; s.V = new Array(net.nN).fill(0); for (const e of net.els) { e.v = 0; e.i = 0; }
  for (const x of s.W) { const c = Math.cos(x.w * s.t), d = Math.sin(x.w * s.t), re = (z) => z[0] * c - z[1] * d; for (let n = 0; n < net.nN; n++) s.V[n] += re(x.v[n]); net.els.forEach((e, j) => { e.v += re(x.el[j].v); e.i += re(x.el[j].i); }); }
  for (const e of net.els) if (e.amp) e.now = e.amp * Math.sin(e.w * s.t);
}
/* on by dt seconds of the clock. Answers true when something moved */
function ckStep(s, dt) {
  if (s.mode === 'dc' || s.bad) return false;
  const d = dt * s.scale;
  if (s.mode === 'ac') { s.t += d; ckPhNow(s); ckRead(s); return true; }
  const n = Math.max(1, Math.min(48, Math.round(dt * (s.rate || (s.net.els.some((e) => e.k === 'D') ? 240 : 480))))), h = d / n; if (!(h > 0)) return false;
  if (s.h && Math.abs(h / s.h - 1) > 1e-6) for (const m of s.st.values()) m.x1 = null; /* steps of another length: start the pair again */
  s.h = h; let ch = 0;
  for (let k = 0; k < n; k++) { ckPoint(s, h); if (s.bad) break; for (const e of s.net.els) if (e.k === 'C' || e.k === 'L') ch = Math.max(ch, Math.abs((e.k === 'C' ? e.v : e.i) - s.st.get(e.p.i).x) / h * (s.scale || 1)); ckKeep(s); s.t += h; if (s.T) ckMean(s, h); }
  s.still = !s.ac && ch < 1e-5; ckRead(s);
  if (ckFuses(s)) ckSimStart(s);
  return true;
}
/* with ac through diodes a meter shows the mean and a lamp the mean power of the last cycle */
function ckMean(s, h) {
  const m = s.mean || (s.mean = { t: 0, x: null, out: null }), E = s.net.els.concat(s.net.cond);
  if (!m.x || m.x.length !== E.length) { m.x = E.map(() => [0, 0, 0, 0]); m.t = 0; if (m.out && m.out.length !== E.length) m.out = null; }
  E.forEach((e, j) => { const i = e.i || 0, v = e.v || 0, q = m.x[j]; q[0] += i * h; q[1] += v * h; q[2] += i * v * h; q[3] += i * i * h; }); m.t += h;
  if (m.t >= s.T * 0.9999) { m.out = m.x.map((q) => q.map((z) => z / m.t)); m.x = null; }
}
/* what each part shows: s.at[id] = { i, v, p } now (i from a to b, v = V(a) - V(b)), and the reading { ri, rv, rp }: the effective
   value for ac, the mean with diodes, the value itself for dc */
function ckRead(s) {
  const net = s.net, out = s.at = {}; ckShare(net);
  const V = (i) => s.V[net.node[i]] || 0;
  const add = (p, i, v, a, b) => { const o = out[p.i]; if (!o) out[p.i] = { i, v, p: Math.abs(i * v), ri: i, rv: v, rp: Math.abs(i * v), va: V(a), vb: V(b) }; else if (p.k === 'pot') { o.v += v; o.p += Math.abs(i * v); o.i2 = i; o.rv = o.v; o.rp = o.p; } };
  net.els.forEach((e) => { const g = e.rev ? -1 : 1; add(e.p, g * e.i, g * e.v, e.rev ? e.b : e.a, e.rev ? e.a : e.b); });
  for (const c of net.cond) { const o = out[c.p.i]; if (!o || Math.abs(c.i) > Math.abs(o.i)) out[c.p.i] = { i: c.i, v: 0, p: 0, ri: c.i, rv: 0, rp: 0, va: V(c.a), vb: V(c.a) }; }
  if (s.mode === 'ac') {
    if (s.fresh) { s.fresh = false; s.eff = {}; const keep = net.els.map((e) => e.i), acc = {};
      for (const x of s.W) for (const part of [0, 1]) { if (!x.w && part) continue; net.els.forEach((e, j) => { e.i = x.el[j].i[part]; }); ckShare(net); const w = x.w ? 0.5 : 1;
        net.els.forEach((e, j) => { const q = acc[e.p.i] || (acc[e.p.i] = [0, 0, 0]); if (e.half === 2) { q[1] = Math.pow(Math.sqrt(q[1]) + Math.abs(x.el[j].v[part]) * Math.sqrt(w), 2); return; } q[0] += w * e.i * e.i; q[1] += w * x.el[j].v[part] * x.el[j].v[part]; q[2] += w * e.i * x.el[j].v[part]; });
        const big = {}; for (const c of net.cond) big[c.p.i] = Math.max(big[c.p.i] || 0, Math.abs(c.i)); for (const id in big) { const q = acc[id] || (acc[id] = [0, 0, 0]); q[0] += w * big[id] * big[id]; } }
      net.els.forEach((e, j) => { e.i = keep[j]; }); ckShare(net);
      for (const id in acc) s.eff[id] = [Math.sqrt(acc[id][0]), Math.sqrt(acc[id][1]), Math.abs(acc[id][2])]; }
    for (const id in s.eff) if (out[id]) { out[id].ri = s.eff[id][0]; out[id].rv = s.eff[id][1]; out[id].rp = s.eff[id][2]; }
  } else if (s.T && s.mean && s.mean.out) { const E = net.els.concat(net.cond); E.forEach((e, j) => { const o = out[e.p.i], m = s.mean.out[j]; if (!o || !m || e.half === 2) return; const g = e.rev ? -1 : 1; o.ri = g * m[0]; o.rv = g * m[1]; o.rp = Math.abs(m[2]); }); }
}
/* fuses that carry more than they stand are gone; true when one went now */
function ckFuses(s) {
  let n = 0; for (const p of s.parts) if (p.k === 'fuse' && !s.blown.has(p.i)) { const o = s.at[p.i]; if (o && Math.max(Math.abs(o.ri), s.mode === 'ac' ? 0 : Math.abs(o.i)) > p.v * 1.0001) { s.blown.add(p.i); n++; } }
  return n > 0;
}
/* the effective current of a part against the frequency of the ac source: the curve of resonance */
function ckSweep(parts, id, f0, f1, n, blown) {
  const out = [], src = parts.find((p) => p.k === 'ac'); if (!src) return out;
  const net = ckNet(parts, blown); if (net.els.some((e) => e.k === 'D')) return out; const j = net.els.findIndex((e) => e.p.i === (id || src.i)); if (j < 0) return out;
  for (let k = 0; k <= n; k++) { const f = f0 * Math.pow(f1 / f0, k / n); for (const e of net.els) if (e.amp) e.w = 2 * Math.PI * f; const s = { net, t: 0 }; ckPhasors(s); const x = s.W.find((q) => q.w); if (x) out.push([f, Math.hypot(x.el[j].i[0], x.el[j].i[1]) / Math.SQRT2]); }
  return out;
}
/* the resistance the only source meets and what it gives: { R, i, p } for a dc circuit, else null */
function ckTotal(s) {
  const src = s.net.els.filter((e) => e.k === 'V'); if (src.length !== 1 || s.ac || s.bad || s.short || s.net.els.some((e) => e.k === 'D' || e.k === 'C' || e.k === 'L')) return null;
  const e = src[0], i = -e.i; if (!(Math.abs(i) > 1e-7 * Math.abs(e.e || 1))) return null;
  return { R: e.v / i, i, p: Math.abs(e.v * i), v: e.v };
}

/* ---------- drawing for circuits (task 8.23): one set of drawing commands for the screen (a canvas) and for the still picture kept
   with the page (an SVG), the symbols, the names and values, moving charge and small graphs. ckPen, ckPenSvg, ckNum, ckFlow
   and ckPlot know nothing of circuits: the magnetic models can use them as they are ---------- */
const ckF1 = (x) => (Math.round(x * 10) / 10).toString();
const ckEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* line(points, o)  o: c colour, w width, f fill, d dash [on, off], z closed, al opacity
   circ(x, y, r, o)   text(x, y, words, o)  o: c, s size, al 'start' 'middle' 'end', b bold, h halo colour */
function ckPen(c) {
  const put = (o) => { c.globalAlpha = o.al == null ? 1 : o.al; if (o.f) { c.fillStyle = o.f; c.fill(); } if (o.c) { c.strokeStyle = o.c; c.lineWidth = o.w || 2; c.lineCap = o.cap || 'round'; c.lineJoin = 'round'; c.setLineDash(o.d || []); c.stroke(); } c.globalAlpha = 1; };
  return {
    line(p, o) { c.beginPath(); for (let i = 0; i < p.length; i++) (i ? c.lineTo(p[i][0], p[i][1]) : c.moveTo(p[i][0], p[i][1])); if (o.z) c.closePath(); put(o); },
    circ(x, y, r, o) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); put(o); },
    text(x, y, s, o) { c.font = (o.b ? '700 ' : '400 ') + (o.s || 15) + 'px "IBM Plex Sans Thai", Sarabun, Thonburi, sans-serif'; c.textAlign = o.al === 'middle' ? 'center' : o.al || 'left'; c.textBaseline = 'alphabetic'; c.setLineDash([]); if (o.h) { c.strokeStyle = o.h; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeText(s, x, y); } c.fillStyle = o.c; c.fillText(s, x, y); }
  };
}
function ckPenSvg() {
  const out = [], put = (o) => ' fill="' + (o.f || 'none') + '"' + (o.c ? ' stroke="' + o.c + '" stroke-width="' + (o.w || 2) + '" stroke-linecap="' + (o.cap || 'round') + '" stroke-linejoin="round"' + (o.d ? ' stroke-dasharray="' + o.d.join(' ') + '"' : '') : '') + (o.al != null && o.al < 1 ? ' opacity="' + (+o.al).toFixed(2) + '"' : '');
  return { out,
    line(p, o) { out.push('<path d="M' + p.map((q) => ckF1(q[0]) + ' ' + ckF1(q[1])).join('L') + (o.z ? 'Z' : '') + '"' + put(o) + '/>'); },
    circ(x, y, r, o) { out.push('<circle cx="' + ckF1(x) + '" cy="' + ckF1(y) + '" r="' + ckF1(r) + '"' + put(o) + '/>'); },
    text(x, y, s, o) { out.push('<text x="' + ckF1(x) + '" y="' + ckF1(y) + '" font-family="IBM Plex Sans Thai, Sarabun, sans-serif" font-size="' + (o.s || 15) + '"' + (o.b ? ' font-weight="700"' : '') + (o.al && o.al !== 'start' ? ' text-anchor="' + o.al + '"' : '') + ' fill="' + o.c + '"' + (o.h ? ' paint-order="stroke" stroke="' + o.h + '" stroke-width="4" stroke-linejoin="round"' : '') + '>' + ckEsc(s).replace(/ {2}/g, ' \u00a0') /* a picture draws two spaces as one */ + '</text>'); }
  };
}
/* a number with its unit and an SI prefix, three figures, never parted from the unit */
function ckNum(v, u) {
  const a = Math.abs(v); if (!isFinite(v)) return '- ' + (u || ''); if (a < 1e-9 && !(u === 'F' && a > 1e-14)) return '0\u00a0' + u;
  const P = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  let q = P[P.length - 1]; for (const x of P) if (a >= x[0] * 0.9995) { q = x; break; }
  return String(Number((v / q[0]).toPrecision(3))).replace('-', '−') + '\u00a0' + q[1] + u;
}
/* 4.7k, 100 µF, 220u, 2 มิลลิ... back to a number; without a prefix it keeps the one shown before */
function ckParse(t, u, was) {
  t = String(t).replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d)).replace(/[−–]/g, '-').replace(/,/g, '').trim(); const m = /^(-?\d*\.?\d+(?:e[+-]?\d+)?)\s*(.*)$/i.exec(t); if (!m) return NaN;
  const K = { M: 1e6, k: 1e3, K: 1e3, m: 1e-3, µ: 1e-6, μ: 1e-6, u: 1e-6, n: 1e-9, p: 1e-12 }, r = m[2]; let k = 1;
  if (r) { if (r !== u && K[r[0]] && (r.length === 1 || r.slice(1).trim() === u || !u || r[1] !== r[0])) k = K[r[0]]; }
  else if (was) { const w = /\u00a0([MkmµnpK]?)/.exec(ckNum(was, u)); k = (w && K[w[1]]) || 1; }
  return +m[1] * k;
}
const CK_SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
const ckName = (n) => String(n || '').replace(/^([A-Za-zεΩ]+)(\d+)$/, (m, a, d) => a + d.replace(/\d/g, (x) => CK_SUB[x]));
const ckWide = (s, size) => { let n = 0; for (const ch of String(s)) n += /[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e₀-₉]/.test(ch) ? (/[₀-₉]/.test(ch) ? 0.4 : 0) : /[il.,\u00a0 ]/.test(ch) ? 0.3 : /[mMW%]/.test(ch) ? 0.85 : 0.58; return n * (size || 15); };
function ckTheme(dark) {
  return dark ? { dark: 1, ink: '#E9EDF3', soft: '#A9B4C4', halo: 'rgba(22,28,38,0.85)', plate: 'rgba(22,28,38,0.55)', chg: '#FF9A5C', ele: '#7FB2FF', v: '#8FB4FF', i: '#FFB27A', on: '#7BE0A8', bad: '#FF9C90', lit: '#FFD45A' }
    : { ink: '#1A2130', soft: '#5C6777', halo: 'rgba(255,255,255,0.9)', plate: 'rgba(255,255,255,0.75)', chg: '#DB5210', ele: '#2B62C9', v: '#2F4BB8', i: '#C2571A', on: '#1D7350', bad: '#B3261E', lit: '#FFC21F' };
}
const CK_HB = { res: 24, vr: 24, pot: 26, bulb: 16, sw: 18, cap: 5, ind: 26, amm: 16, volt: 16, gal: 16, ac: 16, dio: 11, led: 11, fuse: 20 };
const ckHalf = (p) => (p.k === 'bat' ? (p.v > 2 ? 14 : 4) : CK_HB[p.k] || 0);
function ckGeo(p) {
  const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1], L = Math.hypot(dx, dy) || 1, u = [dx / L, dy / L], n = [-u[1], u[0]], m = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2];
  return { L, u, n, m, P: (t, s) => [m[0] + u[0] * t + n[0] * (s || 0), m[1] + u[1] * t + n[1] * (s || 0)] };
}
/* the way from the slider of a pot to its third end */
function ckPotWay(p) { const G = ckGeo(p), q = p.q == null ? 0.5 : p.q, t = -24 + 48 * q, S = G.P(t, 0); if (!p.c) return [S]; const s = (p.c[0] - G.m[0]) * G.n[0] + (p.c[1] - G.m[1]) * G.n[1], sg = s < 0 ? -1 : 1, tc = (p.c[0] - G.m[0]) * G.u[0] + (p.c[1] - G.m[1]) * G.u[1], h = Math.max(24, Math.min(Math.abs(s), 40)); return Math.abs(tc - t) < 0.5 ? [G.P(t, sg * 9), p.c] : [G.P(t, sg * 9), G.P(t, sg * h), G.P(tc, sg * h), p.c]; }
/* one symbol. o: T theme, zig zigzag resistors, ca and cb colours of its two leads, at its reading, blown, vm the greatest voltage */
function ckSymbol(g, p, o) {
  const T = o.T, ink = T.ink, ca = o.ca || ink, cb = o.cb || ink, G = ckGeo(p), P = G.P, h = ckHalf(p), st = o.at || {}, W = 2.4;
  if (p.k === 'gnd') { const [x, y] = p.a; g.line([[x, y], [x, y + 14]], { c: ca, w: W }); g.line([[x - 14, y + 14], [x + 14, y + 14]], { c: ink, w: W }); g.line([[x - 9, y + 20], [x + 9, y + 20]], { c: ink, w: W }); g.line([[x - 4, y + 26], [x + 4, y + 26]], { c: ink, w: W }); return; }
  if (p.k === 'wire') { g.line([p.a, p.b], { c: ca, w: W }); return; }
  g.line([p.a, P(-h)], { c: ca, w: W }); g.line([P(h), p.b], { c: cb, w: W });
  const heat = (st.rp || 0) > 0 ? Math.min(1, Math.sqrt(st.rp / (p.w || 6))) : 0;
  switch (p.k) {
    case 'bat': {
      const pl = (t, big) => g.line([P(t, big ? -15 : -8), P(t, big ? 15 : 8)], { c: ink, w: big ? 2.6 : 5, cap: 'butt' });
      if (p.v > 2) { pl(-14, false); pl(-5, true); g.line([P(-5), P(5)], { c: ink, w: 2, d: [2, 4] }); pl(5, false); pl(14, true); } else { pl(-4, false); pl(4, true); }
      const q = P(h + 9, G.n[1] < 0 || (!G.n[1] && G.n[0] < 0) ? 12 : -12); g.line([[q[0] - 4, q[1]], [q[0] + 4, q[1]]], { c: T.bad, w: 1.8 }); g.line([[q[0], q[1] - 4], [q[0], q[1] + 4]], { c: T.bad, w: 1.8 }); break;
    }
    case 'res': case 'vr': case 'pot': {
      if (o.zig) { const z = [P(-h)]; for (let k = 0; k < 6; k++) z.push(P(-h + h / 6 + k * h / 3, k % 2 ? 9 : -9)); z.push(P(h)); g.line(z, { c: ink, w: W }); }
      else g.line([P(-h, -9), P(h, -9), P(h, 9), P(-h, 9)], { c: ink, w: W, z: 1, f: T.plate });
      if (p.k === 'vr') { const a = P(-15, 17), b = P(15, -17), q = Math.atan2(b[1] - a[1], b[0] - a[0]); g.line([a, b], { c: ink, w: 2 }); g.line([[b[0] - 9 * Math.cos(q - 0.45), b[1] - 9 * Math.sin(q - 0.45)], b, [b[0] - 9 * Math.cos(q + 0.45), b[1] - 9 * Math.sin(q + 0.45)]], { c: ink, w: 2 }); }
      if (p.k === 'pot') { const w = ckPotWay(p); if (w.length > 1) { g.line(w, { c: o.cc || ink, w: W }); const a = w[1], b = w[0], q = Math.atan2(b[1] - a[1], b[0] - a[0]); g.line([[b[0] - 9 * Math.cos(q - 0.45), b[1] - 9 * Math.sin(q - 0.45)], b, [b[0] - 9 * Math.cos(q + 0.45), b[1] - 9 * Math.sin(q + 0.45)]], { c: ink, w: 0.8, f: ink, z: 1 }); } }
      break;
    }
    case 'bulb': {
      const [x, y] = G.m; if (heat > 0.02) { for (const [r, a] of [[44, 0.09], [34, 0.13], [26, 0.18]]) g.circ(x, y, 16 + (r - 16) * (0.35 + 0.65 * heat), { f: T.lit, al: a * (0.25 + 0.75 * heat) }); for (let k = 0; k < 8 && heat > 0.3; k++) { const q = k * Math.PI / 4 + 0.39, r0 = 20, r1 = 20 + 9 * heat; g.line([[x + r0 * Math.cos(q), y + r0 * Math.sin(q)], [x + r1 * Math.cos(q), y + r1 * Math.sin(q)]], { c: T.lit, w: 2.4, al: heat }); } }
      g.circ(x, y, 16, { f: T.plate }); if (heat > 0.02) g.circ(x, y, 16, { f: T.lit, al: 0.15 + 0.85 * heat }); const d = 11.3, k = heat > 0.4 ? '#3A2A00' : ink; g.line([[x - d, y - d], [x + d, y + d]], { c: k, w: 2 }); g.line([[x + d, y - d], [x - d, y + d]], { c: k, w: 2 }); g.circ(x, y, 16, { c: ink, w: W }); break;
    }
    case 'sw': { const a = P(-15), b = P(15), e = p.on ? P(13, -2) : P(8, -20); g.line([a, e], { c: p.on ? T.on : ink, w: 3 }); g.circ(a[0], a[1], 3.2, { c: ink, w: 2, f: T.halo }); g.circ(b[0], b[1], 3.2, { c: ink, w: 2, f: T.halo }); break; }
    case 'cap': {
      const f = o.vm ? Math.max(-1, Math.min(1, (st.v || 0) / o.vm)) : 0, a = Math.abs(f);
      if (a > 0.01) { g.line([P(-4, -14), P(4, -14), P(4, 14), P(-4, 14)], { f: T.v, z: 1, al: 0.12 + 0.4 * a }); const n = Math.round(a * 4), hot = f > 0 ? -1 : 1; for (let k = 0; k < n; k++) { const s = (k - (n - 1) / 2) * 7, q = P(hot * 11, s), r = P(-hot * 11, s); g.line([[q[0] - 2.6, q[1]], [q[0] + 2.6, q[1]]], { c: T.bad, w: 1.5 }); g.line([[q[0], q[1] - 2.6], [q[0], q[1] + 2.6]], { c: T.bad, w: 1.5 }); g.line([[r[0] - 2.6, r[1]], [r[0] + 2.6, r[1]]], { c: T.ele, w: 1.5 }); } }
      g.line([P(-5, -15), P(-5, 15)], { c: ink, w: 3.2, cap: 'butt' }); g.line([P(5, -15), P(5, 15)], { c: ink, w: 3.2, cap: 'butt' }); break;
    }
    case 'ind': {
      const im = o.im ? Math.min(1, Math.abs(st.i || 0) / o.im) : 0; if (im > 0.02) for (const s of [15, 22]) { const q = []; for (let k = 0; k <= 16; k++) { const t = Math.PI * k / 16; q.push(P(-Math.cos(t) * (h + s - 12), -4 - Math.sin(t) * s)); } g.line(q, { c: T.ele, w: 1.6, al: 0.15 + 0.6 * im, d: [4, 4] }); }
      const z = []; for (let k = 0; k < 4; k++) for (let j = 0; j <= 8; j++) { const t = Math.PI * j / 8; z.push(P(-h + h / 4 + k * h / 2 - Math.cos(t) * h / 4, -Math.sin(t) * 10)); } g.line(z, { c: ink, w: W }); break;
    }
    case 'amm': case 'volt': case 'gal': { const [x, y] = G.m; g.circ(x, y, 16, { c: ink, w: W, f: T.plate }); g.text(x, y + 6.5, p.k === 'amm' ? 'A' : p.k === 'volt' ? 'V' : 'G', { c: p.k === 'volt' ? T.v : T.i, s: 19, b: 1, al: 'middle' }); break; }
    case 'ac': { const [x, y] = G.m, q = []; for (let k = 0; k <= 20; k++) q.push([x - 10 + k, y - 6.5 * Math.sin(k / 20 * 6.2832)]); g.circ(x, y, 16, { c: ink, w: W, f: T.plate }); g.line(q, { c: T.v, w: 2.2 }); break; }
    case 'dio': case 'led': {
      const on = p.k === 'led' ? Math.min(1, Math.sqrt(Math.max(0, st.ri || 0) / 0.02)) : 0, col = p.v > 2.8 ? '#4C8DF6' : p.v > 2 ? '#3FBF6B' : '#F0453A', [x, y] = G.m; if (on > 0.03) for (const [r, a] of [[34, 0.12], [26, 0.18], [19, 0.28]]) g.circ(x, y, r, { f: col, al: a * on });
      g.line([P(-10, -11), P(10, 0), P(-10, 11)], { c: ink, w: W, z: 1, f: on > 0.03 ? col : p.k === 'dio' ? ink : T.plate }); g.line([P(10, -11), P(10, 11)], { c: ink, w: 3, cap: 'butt' });
      if (p.k === 'led') for (const t of [-4, 5]) { const a = P(t, -15), b = P(t + 8, -26), q = Math.atan2(b[1] - a[1], b[0] - a[0]); g.line([a, b], { c: on > 0.03 ? col : ink, w: 1.8 }); g.line([[b[0] - 6 * Math.cos(q - 0.5), b[1] - 6 * Math.sin(q - 0.5)], b, [b[0] - 6 * Math.cos(q + 0.5), b[1] - 6 * Math.sin(q + 0.5)]], { c: on > 0.03 ? col : ink, w: 1.8 }); }
      break;
    }
    case 'fuse': { g.line([P(-h, -8), P(h, -8), P(h, 8), P(-h, 8)], { c: o.blown ? T.bad : ink, w: W, z: 1, f: T.plate }); if (o.blown) { g.line([P(-h), P(-6), P(-3, 5)], { c: ink, w: 2 }); g.line([P(h), P(6), P(4, -5)], { c: ink, w: 2 }); } else g.line([P(-h), P(h)], { c: ink, w: 2 }); break; }
  }
}
/* moving charge along a set of pieces { w: way (points), i: current from its start to its end, hide: [from, to] }: pieces that
   follow one another run as one line, so nothing jumps at a corner. ckFlow(pieces) once, F.go(dt, speed) each frame, F.draw */
function ckFlow(pieces) {
  const len = pieces.map((p) => { let L = 0; const s = [0]; for (let i = 1; i < p.w.length; i++) { L += Math.hypot(p.w[i][0] - p.w[i - 1][0], p.w[i][1] - p.w[i - 1][1]); s.push(L); } p.s = s; return L; });
  const ends = new Map(), key = (q) => ckKey(q), add = (q, j, e) => { const k = key(q); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([j, e]); };
  pieces.forEach((p, j) => { add(p.w[0], j, 0); add(p.w[p.w.length - 1], j, 1); });
  const ch = pieces.map(() => null), chains = []; const other = (j, e) => { const l = ends.get(key(e ? pieces[j].w[pieces[j].w.length - 1] : pieces[j].w[0])); if (l.length !== 2) return null; return l[0][0] === j && l[0][1] === e ? l[1] : l[0]; };
  pieces.forEach((p, j) => { if (ch[j]) return;
    /* back to where this line begins, then along it */
    let a = j, e = 0; for (let n = 0; n <= pieces.length; n++) { const o = other(a, e); if (!o || o[0] === j) break; a = o[0]; e = o[1] ? 0 : 1; }
    const c = { ph: 0, i: 0 }; chains.push(c); let at = 0, x = a, d = e === 0 ? 1 : -1;
    for (let n = 0; n <= pieces.length && !ch[x]; n++) { ch[x] = { c, at, d }; if (!c.j && c.j !== 0) c.j = x; at += len[x]; const o = other(x, d > 0 ? 1 : 0); if (!o) break; x = o[0]; d = o[1] === 0 ? 1 : -1; } });
  return { pieces, ch, len, chains,
    go(dt, sp) { for (const c of chains) { const i = pieces[c.j].i * ch[c.j].d; c.i = i; c.ph += Math.max(-240, Math.min(240, i * sp)) * dt; if (Math.abs(c.ph) > 1e6) c.ph %= 1e3; } },
    /* o: gap, ele electrons (they go against the current and are there even when nothing flows), min the least current shown */
    draw(g, T, o) {
      const S = o.gap || 26; pieces.forEach((p, j) => { const q = ch[j], c = q.c, i = c.i || p.i * q.d, live = Math.abs(i) > (o.min || 0); if (!live && !o.ele) return; const ph = o.ele ? -c.ph : c.ph, sg = i < 0 ? -1 : 1; let first = ((ph - q.at) % S + S) % S; if (first < 1e-6) first = 0;
        for (let x = first; x < len[j]; x += S) { const s = q.d > 0 ? x : len[j] - x; if (p.hide && s > p.hide[0] && s < p.hide[1]) continue; let k = 1; while (k < p.s.length - 1 && p.s[k] < s) k++; const L = p.s[k] - p.s[k - 1] || 1, f = (s - p.s[k - 1]) / L, A = p.w[k - 1], B = p.w[k], X = A[0] + (B[0] - A[0]) * f, Y = A[1] + (B[1] - A[1]) * f;
          if (o.ele) { g.circ(X, Y, 4.6, { f: T.ele }); g.line([[X - 2.3, Y], [X + 2.3, Y]], { c: T.dark ? '#10151D' : '#FFFFFF', w: 1.5 }); }
          else { const e = sg * q.d, ux = (B[0] - A[0]) / L * e, uy = (B[1] - A[1]) / L * e; g.line([[X - 4 * ux + 4.6 * uy, Y - 4 * uy - 4.6 * ux], [X + 5.5 * ux, Y + 5.5 * uy], [X - 4 * ux - 4.6 * uy, Y - 4 * uy + 4.6 * ux]], { f: T.chg, z: 1 }); } } });
    } };
}
/* a small graph in the box x y w h. L: [{ p: [[x, y], ...], c colour, n name, u unit }], each with a height of its own.
   o: x0 x1 ends of the axis, xl what the axis ends with, log, mark a vertical line with its words */
function ckPlot(g, x, y, w, h, L, T, o) {
  const x0 = o.x0, x1 = o.x1, X = (v) => x + 8 + (w - 16) * (o.log ? Math.log(v / x0) / Math.log(x1 / x0) : (v - x0) / (x1 - x0 || 1)), top = y + 24, bot = y + h - 18;
  let neg = false; for (const l of L) { l.m = o.top && o.top[l.u] || 0; for (const p of l.p) { if (Math.abs(p[1]) > l.m) l.m = Math.abs(p[1]); if (p[1] < -1e-9) neg = true; } } const zero = neg ? (top + bot) / 2 : bot, half = neg ? (bot - top) / 2 : bot - top;
  g.line([[x + 8, top - 4], [x + 8, bot], [x + 8, zero], [x + w - 4, zero]], { c: T.soft, w: 1.4 });
  if (o.mark) { g.line([[X(o.mark[0]), top - 2], [X(o.mark[0]), bot]], { c: T.soft, w: 1.4, d: [4, 4] }); }
  let lx = x + 14; for (const l of L) { const pts = l.p.filter((p) => p[0] >= x0 && p[0] <= x1).map((p) => [X(p[0]), zero - (l.m ? p[1] / l.m : 0) * half * 0.94 * (l.k || 1)]); if (pts.length > 1) g.line(pts, { c: l.c, w: 2.4 }); const s = l.n + ' ' + ckNum(l.m, l.u); g.line([[lx, y + 10], [lx + 14, y + 10]], { c: l.c, w: 3 }); g.text(lx + 19, y + 15, s, { c: l.c, s: 13, b: 1 }); lx += 34 + ckWide(s, 13); }
  g.text(x + w - 4, bot + 15, o.xl || '', { c: T.soft, s: 13, al: 'end' }); if (o.xs) g.text(x + 8, bot + 15, o.xs, { c: T.soft, s: 13 });
  if (o.mark && o.mark[1]) g.text(Math.max(x + 40, Math.min(x + w - 60, X(o.mark[0]))), bot + 15, o.mark[1], { c: T.ink, s: 13, b: 1, al: 'middle' });
}

/* ---------- a board that is programmed, the working out (task 9.15 step 1, part "maker", after cktcore.js; brdcode.js and brdbox.js follow) ----------
   A design is data, nothing else:
     { v: 1, b: board ('uno' 'mbit'), p: parts, code: the program as text, t: title, env: { l, c, x, y } light % and °C at the board, tilt }
     a part { i: id, k: kind (BV_PARTS), n: its name in the program, r: 0 above or 1 below the board, t: { terminal: where it goes }, q: what
       its sensor meets (%, °C, cm), c: colour, x: 1 when its resistor, driver or relay was taken away }
     a terminal goes to a pin of the board ('D13' 'A0' 'P1'), to a rail ('VCC' 'GND') or to a terminal of another part ('id.p')
   The circuit is worked out by the solver of task 8.23 (ckSim): board pins are sources behind the resistance of a real pin, inputs are
   the resistances the data sheets give. The program has one small language (bvParse reads it, bvPrint writes it, blocks show the same
   tree); it runs here as data, step by step on a clock of its own: no eval, nothing of the page within its reach, a loop without a wait
   costs time on that clock like any other step. bvIno and bvPy write the same program for the real boards.
   Nothing here touches the page: tests/t_makercore.js runs this file and cktcore.js alone.

   Where the numbers come from (read 25 Dec 2026):
     Uno: 20 mA a pin (Arduino pinout A000066 "MAXIMUM current per I/O pin is 20 mA"), 200 mA for all pins together (ATmega328P data sheet,
       absolute maximum of the VCC and GND pins), pull-up 20 to 50 kΩ (docs.arduino.cc digital pins), a high pin gives at least 4.2 V at
       20 mA (ATmega328P DC characteristics: at most 40 Ω, 30 taken), 500 mA fuse on USB (Arduino UNO R3 documentation), 10 bit ADC and
       about 100 µs a reading (Arduino reference, analogRead), PWM on 3 5 6 9 10 11 (Arduino UNO R3), tone() disturbs PWM on 3 and 11
       (Arduino reference, tone), the Servo library takes PWM from 9 and 10 (Arduino reference, Servo)
     micro:bit V2: 5 mA a pin at high drive with VDD - 0.4 V (tech.microbit.org edge connector, nRF52833), at most VDD + 0.3 V on a pin
       (nRF52833), 190 mA for everything on the 3V pad (tech.microbit.org V2; microbit.org's safety page asks for 100 mA), which pins read
       analog, share the screen or the buttons, 10 kΩ on 5 and 11, 10 MΩ on 0 1 2 (microbit-micropython v2-docs, pin)
     TMP36: 2.7 to 5.5 V, 0.5 V at 0 °C and 10 mV a degree (Analog Devices). HC-SR04: 5 V, 2 to 400 cm, 10 µs to start. SG90: 4.8 to 6 V */
const BV_BOARDS = {
  uno: { n: 'Arduino Uno', v: 5, io: 0.02, all: 0.2, sup: 0.45, supn: 500, rout: 30, pull: 35e3, adc: 1024, hi: 0.6, max: 5.5, step: 5e-5, adt: 1.12e-4,
    pwm: ['D3', 'D5', 'D6', 'D9', 'D10', 'D11'], ana: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'], top: ['SCL', 'SDA', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'], bot: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'],
    same: { SDA: 'A4', SCL: 'A5' }, i2c: ['A4', 'A5'], get: { led: ['D6', 'D5', 'D11', 'D3', 'D10', 'D9', 'D13', 'D8', 'D7', 'D4', 'D2'], pwm: ['D5', 'D6', 'D11', 'D3'], srv: ['D9', 'D10', 'D8', 'D7'], buz: ['D8', 'D7', 'D4'], dig: ['D2', 'D4', 'D7', 'D12', 'D8', 'D13', 'A3', 'A2'], ana: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'] }, own: {} },
  mbit: { n: 'micro:bit', v: 3.3, io: 0.005, all: 0.015, sup: 0.19, supn: 190, rout: 75, pull: 13e3, adc: 1024, hi: 0.7, max: 3.6, step: 1e-4, adt: 1e-4,
    pwm: null, ana: ['P0', 'P1', 'P2', 'P3', 'P4', 'P10'], top: ['P8', 'P9', 'P12', 'P13', 'P14', 'P15', 'P16'], bot: ['P0', 'P1', 'P2', 'P3', 'P4', 'P10', 'P19', 'P20'], scr: ['P3', 'P4', 'P10'],
    same: {}, i2c: ['P20', 'P19'], get: { led: ['P8', 'P16', 'P15', 'P14', 'P13', 'P9', 'P12', 'P2', 'P1'], pwm: ['P16', 'P15', 'P14', 'P13', 'P8', 'P9'], srv: ['P8', 'P9', 'P16', 'P15'], buz: ['P0', 'P9', 'P12', 'P16'], dig: ['P13', 'P14', 'P15', 'P16', 'P8', 'P9', 'P12', 'P2'], ana: ['P0', 'P1', 'P2', 'P3', 'P4', 'P10'] },
    own: { BTNA: 'bool', BTNB: 'bool', LIGHT: 'num', TEMP: 'num', TILTX: 'num', TILTY: 'num' } }
};
/* a part: its short name in programs, its terminals [key, mark], how it is spoken to (do), what it reads (rd: unit), its range */
const BV_PARTS = {
  led: { p: 'LED', t: [['s', '+'], ['g', '−']], do: 'on', row: 0, w: 62 }, btn: { p: 'BTN', t: [['s', '1'], ['g', '2']], rd: '', row: 1, w: 76 },
  pot: { p: 'POT', t: [['v', '+'], ['s', 'S'], ['g', '−']], rd: '%', lo: 0, hi: 100, q: 50, row: 1, w: 96 }, lgt: { p: 'LIGHT', t: [['v', '+'], ['s', 'S'], ['g', '−']], rd: '%', lo: 0, hi: 100, q: 70, row: 1, w: 96 },
  tmp: { p: 'TEMP', t: [['v', '+'], ['s', 'S'], ['g', '−']], rd: '°C', lo: 0, hi: 60, q: 27, row: 1, w: 96 }, soi: { p: 'SOIL', t: [['v', '+'], ['s', 'S'], ['g', '−']], rd: '%', lo: 0, hi: 100, q: 45, row: 1, w: 96 },
  dst: { p: 'DIST', t: [['v', '+'], ['tr', 'Trig'], ['ec', 'Echo'], ['g', '−']], rd: 'cm', lo: 2, hi: 200, q: 60, row: 0, w: 126 }, buz: { p: 'BUZ', t: [['s', '+'], ['g', '−']], do: 'tone', row: 0, w: 70 },
  srv: { p: 'SERVO', t: [['s', 'S'], ['v', '+'], ['g', '−']], do: 'turn', row: 0, w: 96 }, mot: { p: 'MOTOR', t: [['v', '+'], ['s', 'IN'], ['g', '−']], t1: [['s', '+'], ['g', '−']], do: 'on', row: 0, w: 104 },
  pmp: { p: 'PUMP', t: [['v', '+'], ['s', 'IN'], ['g', '−']], t1: [['s', '+'], ['g', '−']], do: 'on', row: 0, w: 112 }, lcd: { p: 'LCD', t: [['g', '−'], ['v', '+'], ['da', 'SDA'], ['cl', 'SCL']], do: 'show', row: 0, w: 190 },
  pak: { p: 'PACK', t: [['p', '+'], ['n', '−']], row: 0, w: 92 }
};
const BV_ORDER = ['led', 'btn', 'pot', 'lgt', 'tmp', 'dst', 'soi', 'buz', 'srv', 'mot', 'pmp', 'lcd', 'pak'], BV_COLS = { r: ['#F0453A', 1.8], y: ['#F2B705', 2], g: ['#2FA95A', 2.1], b: ['#3E82F0', 3], w: ['#F4F6FA', 3] }, BV_MAX = 12, BV_CODE = 6000, BV_PACK = 6;
const bvPartName = (k) => ({ led: tr('LED', 'LED'), btn: tr('ปุ่มกด', 'Button'), pot: tr('ตัวต้านทานปรับค่า', 'Knob'), lgt: tr('เซนเซอร์แสง', 'Light sensor'), tmp: tr('เซนเซอร์อุณหภูมิ', 'Temperature sensor'), dst: tr('เซนเซอร์ระยะทาง', 'Distance sensor'), soi: tr('เซนเซอร์ความชื้นดิน', 'Soil moisture sensor'), buz: tr('ลำโพงเปียโซ', 'Piezo buzzer'), srv: tr('เซอร์โว', 'Servo'), mot: tr('มอเตอร์', 'Motor'), pmp: tr('ปั๊มน้ำเล็ก', 'Small pump'), lcd: tr('จอตัวอักษร', 'Character display'), pak: tr('รางถ่าน', 'Battery pack') }[k] || k);
const bvTerms = (p) => (p.x && BV_PARTS[p.k].t1) || BV_PARTS[p.k].t;
const bvPins = (b) => BV_BOARDS[b].top.concat(BV_BOARDS[b].bot).filter((x, i, a) => a.indexOf(x) === i);
const bvReal = (b, pin) => BV_BOARDS[b].same[pin] || pin;
const bvPwm = (b, pin) => !BV_BOARDS[b].pwm || BV_BOARDS[b].pwm.includes(pin);
const bvU = (s) => s.replace(/ (?=(?:V|mA|A|cm|Ω|°C|kΩ)(?:[^A-Za-z]|$))/g, '\u00a0');

/* ---------- a design from a file, another device or AI: only known parts, terminals, numbers and names stay ---------- */
function bvClean(o) {
  o = o && typeof o === 'object' ? o : {}; const N = (x, a, b, d) => (typeof x === 'number' && isFinite(x) ? Math.max(a, Math.min(b, x)) : d), b = typeof o.b === 'string' && Object.prototype.hasOwnProperty.call(BV_BOARDS, o.b) ? o.b : 'uno', D = { v: 1, b, p: [] }, ids = new Set(), names = new Set();
  for (const r of (Array.isArray(o.p) ? o.p : []).slice(0, BV_MAX)) {
    if (!r || typeof r.k !== 'string' || !Object.prototype.hasOwnProperty.call(BV_PARTS, r.k)) continue; const P = BV_PARTS[r.k]; let i = typeof r.i === 'string' && /^[a-z]\w{0,11}$/.test(r.i) ? r.i : 'p1'; for (let j = 1; ids.has(i); j++) i = 'p' + j; ids.add(i);
    let n = typeof r.n === 'string' && new RegExp('^' + P.p + '[1-9]\\d?$').test(r.n) ? r.n : P.p + '1'; for (let j = 1; names.has(n); j++) n = P.p + j; names.add(n);
    const q = { i, k: r.k, n, r: r.r === 1 ? 1 : r.r === 0 ? 0 : P.row, t: {}, _t: r.t }; if (P.hi) q.q = Math.round(N(r.q, P.lo, P.hi, P.q) * 10) / 10; if (r.k === 'led') q.c = BV_COLS[r.c] && Object.prototype.hasOwnProperty.call(BV_COLS, r.c) ? r.c : 'r'; if (r.x && (r.k === 'led' || P.t1)) q.x = 1; D.p.push(q);
  }
  const pins = bvPins(b); for (const q of D.p) { const w = q._t && typeof q._t === 'object' ? q._t : {}; delete q._t; for (const [k] of bvTerms(q)) { const z = w[k]; if (typeof z !== 'string') continue; if (z === 'VCC' || z === 'GND' || pins.includes(z)) q.t[k] = z; else { const m = /^([a-z]\w{0,11})\.([a-z]{1,2})$/.exec(z), x = m && D.p.find((y) => y.i === m[1]); if (x && x !== q && bvTerms(x).some((y) => y[0] === m[2])) q.t[k] = z; } } }
  D.code = String(typeof o.code === 'string' ? o.code : '').replace(/\r\n?/g, '\n').replace(/\t/g, '  ').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').slice(0, BV_CODE); const e = o.env && typeof o.env === 'object' ? o.env : {}; D.env = { l: N(e.l, 0, 100, 60), c: N(e.c, -10, 60, 27), x: N(e.x, -90, 90, 0), y: N(e.y, -90, 90, 0) };
  if (o.t) D.t = String(o.t).replace(/[<>]/g, '').slice(0, 60); return D;
}

/* ---------- what is joined to what ---------- */
function bvNets(D) {
  const up = new Map(), root = (a) => { if (!up.has(a)) up.set(a, a); while (up.get(a) !== a) { up.set(a, up.get(up.get(a))); a = up.get(a); } return a; }, join = (a, b) => { a = root(a); b = root(b); if (a !== b) up.set(a, b); };
  for (const [a, b] of Object.entries(BV_BOARDS[D.b].same)) join(a, b); root('VCC'); root('GND');
  for (const p of D.p) for (const [k] of bvTerms(p)) { root(p.i + '.' + k); if (p.t[k]) join(p.i + '.' + k, p.t[k]); }
  const pins = new Map(); for (const x of bvPins(D.b)) { const y = bvReal(D.b, x); if (!up.has(y)) continue; const r = root(y); if (!pins.has(r)) pins.set(r, []); if (!pins.get(r).includes(y)) pins.get(r).push(y); }
  return { root, join, pins, of: (p, k) => root(p.i + '.' + k), pinsAt: (p, k) => pins.get(root(p.i + '.' + k)) || [], copy: () => bvNets(D) };
}
const bvPin = (N, p, k) => N.pinsAt(p, k)[0] || null;

/* ---------- the circuit at one moment ----------
   pins: { D13: { m: 'out' 'in' 'up', v: 0 1 } }, env: what sensors meet, down: buttons held, busy: servos turning. Answers voltages by
   net, currents of pins, parts and supplies in ampere */
function bvSolve(D, N, pins, o) {
  const B = BV_BOARDS[D.b], G = N.root('GND'), V = N.root('VCC'), ix = new Map(), at = (r) => { if (!ix.has(r)) ix.set(r, ix.size); return [ix.get(r) * 40, 0]; }, down = o.down || {}, busy = o.busy || {}, q = o.q || {};
  if (G === V) return { short: 1, v: () => 0, pin: {}, el: {}, sup: 0, pak: {}, on: {} };
  let on = {}, s, L; const powered = {};
  for (let go = 0; go < 5; go++) {
    L = [{ i: 'gnd', k: 'gnd', a: at(G) }, { i: 'sup', k: 'bat', a: at(G), b: at(V), v: B.v, r: 0.2 }]; const R = (i, a, b, v) => { if (a !== b) L.push({ i, k: 'res', a: at(a), b: at(b), v }); }, src = (i, g, a, v, r) => { if (a !== g) L.push({ i, k: 'bat', a: at(g), b: at(a), v, r }); };
    for (const x in pins) { const r = N.root(x), z = pins[x]; if (z.m === 'out') src('i' + x, G, r, z.v ? B.v : 0, B.rout); else { R('i' + x, r, G, 1e8); if (z.m === 'up') R('u' + x, r, V, B.pull); } }
    for (const p of D.p) {
      const n = (k) => N.of(p, k), e = q[p.i] == null ? p.q : q[p.i], w = powered[p.i] || 0, id = 'e' + p.i;
      if (p.k === 'led') { const m = p.x ? n('g') : 'm.' + p.i; if (!p.x) R('r' + p.i, m, n('g'), 330); if (n('s') !== m) L.push({ i: id, k: 'led', a: at(n('s')), b: at(m), v: BV_COLS[p.c][1] }); }
      else if (p.k === 'btn') { if (down[p.i]) R(id, n('s'), n('g'), 0.05); }
      else if (p.k === 'pot') { R(id, n('v'), n('s'), Math.max(1, 1e4 * (1 - e / 100))); R('f' + p.i, n('s'), n('g'), Math.max(1, 1e4 * e / 100)); }
      else if (p.k === 'lgt' || p.k === 'soi') { const f = Math.max(0.002, Math.min(0.998, e / 100)); R(id, n('v'), n('s'), 1e4 * (1 - f) / f); R('f' + p.i, n('s'), n('g'), 1e4); } /* a sensor whose resistance falls (more light, more water) over 10 kΩ: the scale is the share of the full reading */
      else if (p.k === 'tmp') { if (w > 2.6) src(id, n('g'), n('s'), Math.min(0.5 + 0.01 * e, w), 100); R('s' + p.i, n('v'), n('g'), 1e5); }
      else if (p.k === 'dst') { if (w > 2.8) src('x' + p.i, n('g'), n('ec'), (o.echo ? 1 : 0) * w, 300); R(id, n('v'), n('g'), 330); R('t' + p.i, n('tr'), n('g'), 1e5); }
      else if (p.k === 'buz') R(id, n('s'), n('g'), 1000);
      else if (p.k === 'srv') { R(id, n('v'), n('g'), busy[p.i] ? 25 : 1000); R('s' + p.i, n('s'), n('g'), 1e5); }
      else if (p.k === 'mot' || p.k === 'pmp') { const load = p.k === 'mot' ? 33 : 25; if (p.x) R(id, n('s'), n('g'), load); else { R('s' + p.i, n('s'), n('g'), 1e4); if (on[p.i]) { R(id, n('v'), n('g'), load); if (p.k === 'pmp') R('f' + p.i, n('v'), n('g'), 72); } } }
      else if (p.k === 'lcd') { R(id, n('v'), n('g'), 200); R('s' + p.i, n('da'), n('v'), 4700); R('f' + p.i, n('cl'), n('v'), 4700); }
      else if (p.k === 'pak') src(id, n('n'), n('p'), BV_PACK, 0.4);
    }
    s = ckSim(L); const v = bvVolt(s, ix); let same = true;
    for (const p of D.p) { const k = p.k === 'tmp' || p.k === 'dst' || p.k === 'srv' || p.k === 'lcd' || ((p.k === 'mot' || p.k === 'pmp') && !p.x); if (!k) continue; const w = v(N.of(p, 'v')) - v(N.of(p, 'g')); if (Math.abs(w - (powered[p.i] || 0)) > 0.02) { powered[p.i] = w; if (p.k === 'tmp' || p.k === 'dst') same = false; }
      if (p.k === 'mot' || p.k === 'pmp') { const y = w > 2 && v(N.of(p, 's')) - v(N.of(p, 'g')) > 1.8; if (y !== !!on[p.i]) { on = Object.assign({}, on, { [p.i]: y }); same = false; } } }
    if (same) break;
  }
  const v = bvVolt(s, ix), I = (i) => (s.at[i] ? s.at[i].i : 0), out = { short: 0, v, pin: {}, el: {}, sup: I('sup'), pak: {}, on, pw: powered };
  for (const x in pins) if (pins[x].m === 'out') out.pin[x] = I('i' + x); for (const p of D.p) { if (p.k === 'pak') out.pak[p.i] = I('e' + p.i); else out.el[p.i] = I('e' + p.i); }
  return out;
}
function bvVolt(s, ix) { const m = new Map(); s.net.pts.forEach((z, i) => { if (i !== s.net.hub) m.set(Math.round(z[0] / 40), s.net.node[i]); }); return (r) => { const k = ix.get(r); return k == null || !m.has(k) ? 0 : s.V[m.get(k)] || 0; }; }

/* ---------- wires that find their own way ---------- a part put on the board is joined to pins that suit it; a motor, a pump, and on the
   micro:bit a servo get a battery pack of their own with the grounds joined, as a teacher would wire them */
function bvWire(D, p) {
  const B = BV_BOARDS[D.b], used = new Set(); for (const q of D.p) if (q !== p) for (const k in q.t) used.add(bvReal(D.b, q.t[k])); const pick = (kind) => { const x = B.get[kind].concat(B.get.dig).find((y) => !used.has(y)) || null; if (x) used.add(x); return x; }, set = (k, x) => { if (x) p.t[k] = x; };
  p.t = {}; const T = bvTerms(p).map((x) => x[0]); if (T.includes('v')) p.t.v = 'VCC'; if (T.includes('g')) p.t.g = 'GND';
  if (p.k === 'led') set('s', pick('led')); else if (p.k === 'btn') set('s', pick('dig')); else if (['pot', 'lgt', 'tmp', 'soi'].includes(p.k)) { const x = B.get.ana.find((y) => !used.has(y)); set('s', x); } else if (p.k === 'buz') set('s', pick('buz')); else if (p.k === 'srv') set('s', pick('srv')); else if (p.k === 'mot') set('s', pick('pwm')); else if (p.k === 'pmp') set('s', pick('dig'));
  else if (p.k === 'dst') { set('tr', pick('dig')); set('ec', pick('dig')); } else if (p.k === 'lcd') { p.t.da = D.b === 'uno' ? 'SDA' : B.i2c[0]; p.t.cl = D.b === 'uno' ? 'SCL' : B.i2c[1]; } else if (p.k === 'pak') p.t = { n: 'GND' };
  if (bvHungry(D.b, p)) { let k = D.p.find((q) => q.k === 'pak'); if (!k && D.p.length < BV_MAX) { k = bvPart(D, 'pak'); k.t = { n: 'GND' }; k.r = p.r; } if (k) p.t.v = k.i + '.p'; }
  return p;
}
const bvHungry = (b, p) => !p.x && (p.k === 'mot' || p.k === 'pmp' || (p.k === 'srv' && b === 'mbit'));
function bvPart(D, k) { const P = BV_PARTS[k]; let j = 1; while (D.p.some((q) => q.n === P.p + j)) j++; let i = 1; while (D.p.some((q) => q.i === 'p' + i)) i++; /* a button is read by a digital pin: on the Uno those are above */
  const wide = (r) => D.p.reduce((z, q) => (q.r === r ? z + BV_PARTS[q.k].w + 14 : z), P.w + 28), r0 = k === 'btn' && D.b === 'uno' ? 0 : P.row, p = { i: 'p' + i, k, n: P.p + j, r: wide(r0) > 580 && wide(1 - r0) <= 580 ? 1 - r0 : r0, t: {} }; if (P.hi) p.q = P.q; if (k === 'led') p.c = 'r'; D.p.push(p); return p; }
const bvAdd = (D, k) => (D.p.length >= BV_MAX ? null : bvWire(D, bvPart(D, k)));
function bvDrop(D, i) { const p = D.p.find((q) => q.i === i); if (!p) return; D.p = D.p.filter((q) => q !== p); for (const q of D.p) for (const k in q.t) if (q.t[k].startsWith(i + '.')) delete q.t[k]; if (p.k !== 'pak') { const k = D.p.find((q) => q.k === 'pak'); if (k && bvHungry(D.b, p) && !D.p.some((q) => Object.values(q.t).includes(k.i + '.p'))) D.p = D.p.filter((q) => q !== k); } }
/* the resistor, driver or relay off or on again: the same two ends stay where they were */
function bvBare(D, p, on) { const s = p.t.s, g = p.t.g; if (on) { p.x = 1; if (p.k !== 'led') { p.t = {}; if (s) p.t.s = s; if (g) p.t.g = g; } } else { delete p.x; if (p.k !== 'led') { bvWire(D, p); if (s) p.t.s = s; } } }
function bvBoard(D, b) { if (b === D.b) return; D.b = b; D.p = D.p.filter((p) => p.k !== 'pak'); for (const p of D.p) p.t = {}; for (const p of D.p.slice()) bvWire(D, p); }
/* the board that suits what is there, with a short reason */
function bvAdvise(D, P) {
  const has = (k) => D.p.find((p) => p.k === k), own = P && P.own && P.own.size; if (own) return { b: 'mbit', why: tr('โค้ดใช้ปุ่ม จอ หรือเซนเซอร์ในตัวบอร์ด', 'the code uses the buttons, screen or sensors on the board') };
  const x = ['lcd', 'dst', 'pmp', 'mot', 'srv'].map(has).find(Boolean); if (x) return { b: 'uno', why: bvPartName(x.k) + tr('', ' ') + tr('ทำงานที่ 5 V', 'works at 5 V').replace(' V', '\u00a0V') };
  if (D.p.reduce((z, p) => z + (p.t.s ? 1 : 0), 0) > 5) return { b: 'uno', why: tr('ต่ออุปกรณ์หลายชิ้น บอร์ดนี้มีขามากกว่า', 'many parts, and this board has more pins') };
  return { b: 'mbit', why: tr('งานแรกที่มีไฟ ปุ่ม และเซนเซอร์ บอร์ดนี้มีมาในตัวแล้ว', 'a first project of lights, buttons and sensors: this board has them already') };
}

/* ---------- the language ---------- one statement on a line, what belongs to if, repeat, while and forever stands two spaces further in */
const BV_FN = { map: 5, random: 2, min: 2, max: 2, abs: 1, round: 1, int: 1, time: 0, read: 1, analog: 1 }, BV_KEY = new Set(['on', 'off', 'power', 'turn', 'tone', 'quiet', 'wait', 'show', 'icon', 'clear', 'print', 'if', 'else', 'repeat', 'while', 'forever', 'and', 'or', 'not', 'true', 'false']), BV_ICON = { /* pictures of the micro:bit (MicroPython, microbitconstimage) */ HEART: '0101011111111110111000100', HAPPY: '0000001010000001000101110', SAD: '0000001010000000111010001', YES: '0000000001000101010001000', NO: '1000101010001000101010001', DUCK: '0110011100011110111000000' };
/* the letters of its screen, 5 rows of 5 for each sign from the space on (pendolino3, microbit-dal, MIT licence) */
const BV_FONT = '0000088808aa000avavaepejepi49jcicid8800048884844480a4a004e400004800e00000801248gciiic4c44es2cguu24ic6aiv2vgu1u24ehev248geheheehe480808004048248420e0e084248eh604ehljcciuiisisisegggesiiisugsguugsggegjheiiuiis888sv22icikokigggguhrlhhhpljhciiicsisggciic6sisihegc2sv4444iiiichhha4hhlrhiiciiha444u48gue888eg8421e222e4a0000000v840000eiifggsis0egge22eiecisge68s88eie2cggsii808882022cgkoki888860rlhh0siii0ciic0sisg0eie20eggg0684o88e870iiif0hha40hhlr0icci0ha4o0u48u64c4688888o8c8o00c30';
class BvErr extends Error { constructor(m) { super(m); this.bv = 1; } }
const bvBad = (m) => { throw new BvErr(m); };
function bvTokens(s) {
  const out = []; let i = 0; s = s.replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d));
  while (i < s.length) {
    const c = s[i]; if (c === ' ' || c === '\u00a0') { i++; continue; } if (c === '#') break;
    if (/[0-9.]/.test(c)) { const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i)); if (!m) bvBad(tr('อ่านตัวเลขไม่ได้', 'This is not a number')); out.push({ k: 'n', v: +m[1] }); i += m[1].length; continue; }
    if (c === '"' || c === "'" || c === '“' || c === '”' || c === '‘' || c === '’') { const q = c === '"' || c === '“' || c === '”' ? /["“”]/ : /['‘’]/; let j = i + 1; while (j < s.length && !q.test(s[j])) j++; if (j >= s.length) bvBad(tr('ข้อความยังไม่ปิดเครื่องหมายคำพูด', 'The text has no closing quote')); out.push({ k: 's', v: s.slice(i + 1, j).slice(0, 80) }); i = j + 1; continue; }
    const w = /^[A-Za-z_\u0e01-\u0e3a\u0e40-\u0e4e][\w\u0e01-\u0e3a\u0e40-\u0e4e]*/.exec(s.slice(i)); if (w) { if (w[0].length > 24) bvBad(tr('ชื่อยาวเกินไป', 'The name is too long')); out.push({ k: 'w', v: w[0] }); i += w[0].length; continue; }
    const o = ['<=', '>=', '==', '!=', '<>'].find((x) => s.startsWith(x, i)) || c; if (!'<>=+-*/%(),:×÷−≤≥≠'.includes(o[0]) && o !== '!=') bvBad(tr('ไม่รู้จักเครื่องหมาย ', 'Unknown sign ') + c); out.push({ k: 'o', v: { '×': '*', '÷': '/', '−': '-', '≤': '<=', '≥': '>=', '≠': '!=', '<>': '!=' }[o] || o }); i += o.length;
  }
  return out;
}
/* names of a design: parts, what is on the board, pins; letters may be small or capital */
function bvNames(D) { const m = new Map(); for (const p of D.p) m.set(p.n, { p }); for (const k in BV_BOARDS[D.b].own) m.set(k, { own: k }); if (D.b === 'mbit') { m.set('SPEAKER', { own: 'SPEAKER' }); } for (const x of bvPins(D.b)) m.set(x, { pin: bvReal(D.b, x) }); return m; }
function bvExpr(T, X) {
  let i = 0, deep = 0; const pk = (v) => T[i] && (T[i].k === 'o' || T[i].k === 'w') && String(T[i].v).toLowerCase() === v, eat = (v) => (pk(v) ? (i++, true) : false), need = (v) => { if (!eat(v)) bvBad(tr('ขาด ', 'Missing ') + v); };
  const lv = [['or'], ['and'], null, ['<', '>', '<=', '>=', '==', '!=', '='], ['+', '-'], ['*', '/', '%']];
  const at = (n) => {
    if (n === 2) { if (eat('not')) { if (++deep > 24) bvBad(tr('ซ้อนกันลึกเกินไป', 'Nested too deep')); return { k: 'u', o: 'not', a: at(2) }; } return at(3); } if (n > 5) return un();
    let a = at(n + 1); for (;;) { const o = lv[n].find(pk); if (!o) return a; i++; if (++X.size > 2000) bvBad(tr('โค้ดยาวเกินไป', 'The program is too long')); a = { k: 'b', o: o === '=' ? '==' : o, a, b: at(n + 1) }; if (n === 3) return a; }
  };
  const un = () => { if (eat('-')) { if (++deep > 24) bvBad(tr('ซ้อนกันลึกเกินไป', 'Nested too deep')); const a = un(); return a.k === 'n' ? { k: 'n', v: -a.v } : { k: 'u', o: '-', a }; } return one(); };
  const one = () => {
    const t = T[i++]; if (!t) bvBad(tr('ยังไม่ครบ ขาดค่าท้ายบรรทัด', 'Something is missing at the end')); if (++deep > 60) bvBad(tr('ซ้อนกันลึกเกินไป', 'Nested too deep'));
    if (t.k === 'n') return { k: 'n', v: t.v }; if (t.k === 's') return { k: 's', v: t.v }; if (t.k === 'o') { if (t.v === '(') { const a = at(0); need(')'); return a; } bvBad(tr('ตรงนี้ต้องเป็นค่า ไม่ใช่ ', 'A value is needed here, not ') + t.v); }
    const l = t.v.toLowerCase(), U = t.v.toUpperCase(); if (l === 'true' || l === 'false') return { k: 'n', v: l === 'true' ? 1 : 0 };
    if (Object.prototype.hasOwnProperty.call(BV_FN, l) && (pk('(') || l === 'time')) { const a = []; if (eat('(')) { if (!eat(')')) { do a.push(at(0)); while (eat(',')); need(')'); } } if (a.length !== BV_FN[l]) bvBad(l + ' ' + tr('ต้องมีค่า ', 'needs ') + BV_FN[l] + tr(' ตัว', ' values')); if (l === 'read' || l === 'analog') { if (a[0].k !== 'pin') bvBad(l + ' ' + tr('ต้องบอกชื่อขา เช่น ', 'needs a pin, such as ') + (X.D.b === 'uno' ? l === 'read' ? 'D2' : 'A0' : 'P0')); if (l === 'analog' && !BV_BOARDS[X.D.b].ana.includes(a[0].n)) bvBad(a[0].n + ' ' + tr('อ่านค่าแอนะล็อกไม่ได้', 'cannot read analog')); } return { k: 'f', f: l, a }; }
    if (BV_KEY.has(l)) bvBad(tr('ตรงนี้ต้องเป็นค่า ไม่ใช่ ', 'A value is needed here, not ') + t.v); const r = X.names.get(U);
    if (r) { if (r.pin) return { k: 'pin', n: r.pin }; if (r.p && BV_PARTS[r.p.k].rd == null) bvBad(U + ' ' + tr('ไม่มีค่าให้อ่าน', 'has no reading')); if (r.own === 'SPEAKER') bvBad(U + ' ' + tr('ไม่มีค่าให้อ่าน', 'has no reading')); if (r.own) X.own.add(U); return { k: 'r', n: U }; }
    X.used.push([t.v, X.ln]); return { k: 'v', n: t.v };
  };
  const a = at(0); return { a, rest: T.slice(i) };
}
const bvHasPin = (e) => !!e && (e.k === 'pin' || (e.k === 'b' && (bvHasPin(e.a) || bvHasPin(e.b))) || (e.k === 'u' && bvHasPin(e.a)) || (e.k === 'f' && e.f !== 'read' && e.f !== 'analog' && e.a.some(bvHasPin)));
/* the program as a tree, or { err: { ln, m } }: the line (from 0) and what is wrong with it */
function bvParse(code, D) {
  const X = { D, names: bvNames(D), used: [], own: new Set(), size: 0, ln: 0 }, root = [], st = [{ ind: 0, body: root }], sets = new Set(), lines = String(code || '').replace(/\t/g, '  ').split('\n'), warn = []; let open = null;
  try {
    if (lines.length > 300) { X.ln = 300; bvBad(tr('โค้ดยาวเกิน 300 บรรทัด', 'More than 300 lines')); }
    lines.forEach((raw, ln) => {
      X.ln = ln; const line = raw.replace(/\u00a0/g, ' ').replace(/\s+$/, ''); if (!line.trim()) return; const ind = /^ */.exec(line)[0].length, txt = line.trim();
      if (open) { if (ind <= open.ind) bvBad(tr('บรรทัดนี้ต้องเยื้องเข้าไปสองช่อง เพราะอยู่ใน ', 'This line must stand two spaces further in: it belongs to ') + open.w); st.push({ ind, body: open.body }); open = null; }
      else if (ind > st[st.length - 1].ind) bvBad(tr('บรรทัดนี้เยื้องเข้าไปโดยไม่มีคำสั่งครอบ', 'This line stands further in without a reason'));
      while (st.length > 1 && ind < st[st.length - 1].ind) st.pop(); if (ind !== st[st.length - 1].ind) bvBad(tr('ระยะเยื้องไม่ตรงกับบรรทัดก่อนหน้า', 'The indent does not match the lines before')); const body = st[st.length - 1].body;
      if (txt[0] === '#') { body.push({ k: 'note', s: txt.slice(1).trim().slice(0, 80), ln }); return; }
      let T = bvTokens(txt); if (!T.length) return; if (T[T.length - 1].k === 'o' && T[T.length - 1].v === ':') T.pop(); const w0 = T[0]; if (!w0 || w0.k !== 'w') bvBad(tr('บรรทัดต้องขึ้นต้นด้วยคำสั่งหรือชื่อตัวแปร', 'A line begins with a command or a variable')); const w = w0.v.toLowerCase(); let R = T.slice(1); const s = { ln };
      const val = (more) => { if (!R.length) bvBad(w + ' ' + tr('ต้องมีค่าต่อท้าย', 'needs a value')); const e = bvExpr(R, X); if (bvHasPin(e.a)) bvBad(tr('อ่านค่าจากขาด้วย read หรือ analog', 'Read a pin with read or analog')); R = e.rest; if (R.length && more && R[0].k === 'o' && R[0].v === ',') R = R.slice(1); else if (R.length && !more) bvBad(tr('มีคำเกินท้ายบรรทัด ', 'Too much on this line: ') + R[0].v); return e.a; };
      const target = (kind, how) => { const t = R[0], U = t && t.k === 'w' ? t.v.toUpperCase() : '', r = X.names.get(U); if (!r) bvBad(t ? tr('ไม่มีอุปกรณ์ชื่อ ', 'There is no part called ') + t.v : w + ' ' + tr('ต้องบอกชื่ออุปกรณ์', 'needs the name of a part')); R = R.slice(1); if (r.pin) { if (kind !== 'on' && kind !== 'tone') bvBad(U + ' ' + tr('ใช้คำสั่งนี้ไม่ได้', 'cannot do this')); return r.pin; } if (r.own) { if (r.own === 'SPEAKER' && kind === 'tone') { X.own.add(U); return U; } bvBad(U + ' ' + tr('มีไว้อ่านค่าเท่านั้น', 'can only be read')); } const a = BV_PARTS[r.p.k].do; if (a !== kind) bvBad(U + ' ' + (a ? tr('ใช้คำสั่ง ', 'uses ') + { on: 'on off power', tone: 'tone quiet', turn: 'turn', show: 'show clear' }[a] : tr('มีไว้อ่านค่าเท่านั้น', 'can only be read'))); if (how === 'power' && r.p.k === 'pmp' && !r.p.x) bvBad(tr('รีเลย์ปรับกำลังไม่ได้ ใช้ on หรือ off', 'A relay has no power levels: use on or off')); return U; }, done = () => { if (R.length) bvBad(tr('มีคำเกินท้ายบรรทัด ', 'Too much on this line: ') + R[0].v); };
      const into = (x) => { if (st.length > 12) bvBad(tr('ซ้อนกันลึกเกินไป', 'Nested too deep')); open = { ind, w, body: x }; };
      if (R[0] && R[0].k === 'o' && R[0].v === '=' && !BV_KEY.has(w)) { if (X.names.has(w0.v.toUpperCase())) bvBad(w0.v + ' ' + tr('เป็นชื่ออุปกรณ์ ตั้งเป็นตัวแปรไม่ได้', 'is a part, not a variable')); R = R.slice(1); s.k = 'set'; s.n = w0.v; s.v = val(); sets.add(w0.v); if (sets.size > 40) bvBad(tr('ตัวแปรมากเกินไป', 'Too many variables')); body.push(s); return; }
      switch (w) {
        case 'on': case 'off': s.k = w; s.p = target('on'); done(); break;
        case 'power': s.k = w; s.p = target('on', 'power'); s.v = val(); break;
        case 'turn': s.k = w; s.p = target('turn'); s.v = val(); break;
        case 'tone': s.k = w; s.p = target('tone'); s.v = val(true); if (R.length) s.d = val(); break;
        case 'quiet': s.k = w; s.p = target('tone'); done(); break;
        case 'wait': case 'print': s.k = w; s.v = val(); break;
        case 'show': s.k = w; s.v = val(true); if (R.length) { const e = val(); if (e.k !== 'n' || (e.v !== 1 && e.v !== 2)) bvBad(tr('บรรทัดของจอคือ 1 หรือ 2', 'The display has rows 1 and 2')); if (e.v === 2) s.r = 2; } if (!D.p.some((p) => p.k === 'lcd') && D.b !== 'mbit') bvBad(tr('ยังไม่มีจอ เพิ่มจอตัวอักษรก่อน', 'There is no display yet: add one')); { const z = (e) => !!e && ((e.k === 's' && /[^\x20-\x7e]/.test(e.v)) || (e.k === 'b' && (z(e.a) || z(e.b)))); if (z(s.v)) bvBad(tr('จอนี้แสดงได้เฉพาะอักษรอังกฤษและตัวเลข', 'This display only has English letters and digits')); } break;
        case 'icon': { const t = R[0], U = t && t.k === 'w' ? t.v.toUpperCase() : ''; if (D.b !== 'mbit') bvBad(tr('รูปบนจอมีเฉพาะ micro:bit', 'Pictures need the micro:bit')); if (!Object.prototype.hasOwnProperty.call(BV_ICON, U)) bvBad(tr('รูปที่มีคือ ', 'The pictures are ') + Object.keys(BV_ICON).join(' ')); R = R.slice(1); done(); s.k = w; s.n = U; break; }
        case 'clear': s.k = w; done(); if (!D.p.some((p) => p.k === 'lcd') && D.b !== 'mbit') bvBad(tr('ยังไม่มีจอ เพิ่มจอตัวอักษรก่อน', 'There is no display yet: add one')); break;
        case 'if': case 'while': case 'repeat': s.k = w; s.v = val(); s.a = []; into(s.a); break;
        case 'forever': s.k = w; done(); s.a = []; into(s.a); break;
        case 'else': { let q = body[body.length - 1]; while (q && q.e && q.e.length === 1 && q.e[0].via) q = q.e[0]; if (!q || q.k !== 'if' || q.e) bvBad(tr('else ต้องอยู่ต่อจาก if ที่เยื้องเท่ากัน', 'else follows an if with the same indent')); q.e = []; q.eln = ln; if (R.length) { if (String(R[0].v).toLowerCase() !== 'if') bvBad(tr('มีคำเกินท้ายบรรทัด ', 'Too much on this line: ') + R[0].v); R = R.slice(1); const y = { k: 'if', ln, v: val(), a: [], via: 1 }; q.e.push(y); into(y.a); return; } into(q.e); return; }
        default: { const U = w0.v.toUpperCase(); bvBad(X.names.has(U) ? tr('ขึ้นต้นด้วยคำสั่งก่อน เช่น on ', 'Begin with a command, such as on ') + U : tr('ไม่รู้จักคำสั่ง ', 'Unknown command ') + w0.v); }
      }
      if (X.names.size && s.p) X.size++; body.push(s);
    });
    if (open) { X.ln = Math.max(0, lines.length - 1); while (X.ln > 0 && !lines[X.ln].trim()) X.ln--; bvBad(tr('ยังไม่มีคำสั่งข้างใน ', 'Nothing inside ') + open.w); }
    for (const [n, ln] of X.used) if (!sets.has(n)) { X.ln = ln; const near = [...X.names.keys(), ...sets].find((x) => x.toLowerCase() === n.toLowerCase()); bvBad(tr('ไม่รู้จัก ', 'Unknown name ') + n + (near ? tr(' หมายถึง ', ', did you mean ') + near : '')); }
  } catch (e) { if (!e.bv) throw e; return { err: { ln: X.ln, m: e.message }, own: X.own, body: null }; }
  return { body: root, own: X.own, vars: [...sets], warn };
}

/* ---------- the tree written as text ---------- */
const BV_PREC = { or: 1, and: 2, '<': 4, '>': 4, '<=': 4, '>=': 4, '==': 4, '!=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
const bvNum = (v) => { const t = String(+v.toPrecision(10)); return /e/.test(t) ? v.toFixed(8).replace(/\.?0+$/, '') : t; };
function bvSay(e, up) {
  up = up || 0; if (!e) return '0'; if (e.k === 'n') return bvNum(e.v); if (e.k === 's') return '"' + e.v.replace(/["“”\n#]/g, "'") + '"'; if (e.k === 'v' || e.k === 'r' || e.k === 'pin') return e.n; if (e.k === 'f') return e.f + '(' + e.a.map((x) => bvSay(x)).join(', ') + ')';
  if (e.k === 'u') { const t = e.o === '-' ? '-' + bvSay(e.a, 8) : 'not ' + bvSay(e.a, 3); return up > (e.o === '-' ? 7 : 3) ? '(' + t + ')' : t; }
  const p = BV_PREC[e.o], t = bvSay(e.a, p === 4 ? 5 : p) + ' ' + e.o + ' ' + bvSay(e.b, p + 1); return p < up ? '(' + t + ')' : t;
}
function bvLine(s) {
  switch (s.k) { case 'note': return s.s ? '# ' + s.s : '#'; case 'on': case 'off': case 'quiet': return s.k + ' ' + s.p; case 'power': case 'turn': return s.k + ' ' + s.p + ' ' + bvSay(s.v); case 'tone': return 'tone ' + s.p + ' ' + bvSay(s.v) + (s.d ? ', ' + bvSay(s.d) : ''); case 'wait': case 'print': case 'if': case 'while': case 'repeat': return s.k + ' ' + bvSay(s.v); case 'show': return 'show ' + bvSay(s.v) + (s.r === 2 ? ', 2' : ''); case 'icon': return 'icon ' + s.n; case 'set': return s.n + ' = ' + bvSay(s.v); default: return s.k; }
}
/* text of the whole tree; ln of every statement is set to its line. An empty body is kept with a remark, so text and tree stay the same thing */
function bvPrint(body) {
  const out = [], go = (L, d) => { const pad = '  '.repeat(d); if (!L.length) { out.push(pad + '#'); return; } for (const s of L) one(s, d, pad); }, one = (s, d, pad, pre) => { s.ln = out.length; out.push(pad + (pre || '') + bvLine(s)); if (s.a) go(s.a, d + 1); if (!s.e) return; s.eln = out.length; if (s.e.length === 1 && s.e[0].k === 'if' && s.e[0].via) { one(s.e[0], d, pad, 'else '); return; } out.push(pad + 'else'); go(s.e, d + 1); };
  if (body.length) go(body, 0); return out.join('\n');
}

/* ---------- running ---------- the tree becomes a list of steps with jumps, so a program can stop anywhere and go on */
function bvCompile(body) {
  const I = [], put = (o) => (I.push(o), I.length - 1), go = (L) => { for (const s of L) {
    if (s.k === 'note') continue; if (s.k === 'if') { const j = put({ o: 'jz', v: s.v, ln: s.ln }); go(s.a); if (s.e) { const z = put({ o: 'jmp', ln: -1 }); I[j].to = I.length; go(s.e); I[z].to = I.length; } else I[j].to = I.length; }
    else if (s.k === 'while') { const j = put({ o: 'jz', v: s.v, ln: s.ln }); go(s.a); put({ o: 'jmp', to: j, ln: -1 }); I[j].to = I.length; }
    else if (s.k === 'forever') { const j = put({ o: 'top', ln: s.ln }); go(s.a); put({ o: 'jmp', to: j, ln: -1 }); }
    else if (s.k === 'repeat') { const c = put({ o: 'cnt', v: s.v, ln: s.ln }), j = put({ o: 'dec', c, ln: -1 }); go(s.a); put({ o: 'jmp', to: j, ln: -1 }); I[j].to = I.length; }
    else put({ o: 'do', s, ln: s.ln }); } };
  go(body); return I;
}
const bvTxt = (v) => (typeof v === 'string' ? v : v === Math.trunc(v) && Math.abs(v) < 1e9 ? String(v) : (Math.round(v * 10) / 10).toFixed(1));
/* seed: chance that is the same every time (tests) */
function bvRun(D, seed) {
  const P = bvParse(D.code, D), B = BV_BOARDS[D.b], N = bvNets(D), w = { D, B, N, P, t: 0, at: 0, wake: 0, pc: 0, I: P.body ? bvCompile(P.body) : [], cnt: {}, vars: {}, pins: {}, cache: new Map(), down: {}, busy: {}, own: { a: 0, b: 0 }, q: {}, env: Object.assign({}, D.env), led: {}, pk: {}, spin: {}, ang: {}, want: {}, lcd: ['', ''], scr: '0'.repeat(25), roll: null, tone: {}, log: [], nlog: 0, ln: -1, err: P.err ? { ln: P.err.ln, m: P.err.m } : null, end: false, steps: 0, acc: {}, seed: seed == null ? (Math.random() * 1e9) | 0 : seed };
  for (const p of D.p) { if (p.q != null) w.q[p.i] = p.q; if (p.k === 'srv') { w.ang[p.i] = 90; w.want[p.i] = null; } } w.gone = N.root('VCC') === N.root('GND');
  /* pins as the exported program sets them up */
  const act = new Set(), rd = new Set(); if (P.body) bvWalk(P.body, (s) => { if (s.p) act.add(s.p); }, (e) => { if (e.k === 'r') rd.add(e.n); if (e.k === 'f' && (e.f === 'read' || e.f === 'analog')) w.pins[e.a[0].n] = { m: 'in' }; });
  for (const p of D.p) { const out = (k) => { for (const x of N.pinsAt(p, k)) w.pins[x] = { m: 'out', v: 0 }; }, inn = (k, m) => { for (const x of N.pinsAt(p, k)) if (!w.pins[x]) w.pins[x] = { m }; }; if (p.k === 'btn') inn('s', rd.has(p.n) ? 'up' : 'in'); else if (['pot', 'lgt', 'tmp', 'soi'].includes(p.k)) inn('s', 'in'); else if (p.k === 'dst') { if (rd.has(p.n)) out('tr'); inn('ec', 'in'); } else if (act.has(p.n)) out('s'); }
  for (const x of act) if (/^[DAP]\d+$/.test(x)) w.pins[x] = { m: 'out', v: 0 };
  return w;
}
function bvWalk(L, fs, fe) { const E = (e) => { if (!e) return; if (fe) fe(e); if (e.k === 'b') { E(e.a); E(e.b); } else if (e.k === 'u') E(e.a); else if (e.k === 'f') e.a.forEach(E); }; for (const s of L) { if (fs) fs(s); E(s.v); E(s.d); if (s.a) bvWalk(s.a, fs, fe); if (s.e) bvWalk(s.e, fs, fe); } }
/* the circuit now. Pins that switch fast (PWM, a tone) are seen as the parts of their period: [share, solution] */
function bvNow(w) {
  const du = [], key = [w.pinKey || (w.pinKey = JSON.stringify(w.pins)), JSON.stringify(w.q), JSON.stringify(w.down), JSON.stringify(w.busy)].join(), c = w.cache.get(key); if (c) return c;
  for (const x in w.pins) { const z = w.pins[x]; if (z.m === 'pwm') du.push(z.v); } const cut = [0].concat(du.sort((a, b) => a - b), [1]).filter((x, i, a) => !i || x > a[i - 1] + 1e-9), out = [];
  for (let i = 0; i + 1 < cut.length; i++) { const m = (cut[i] + cut[i + 1]) / 2, pins = {}; for (const x in w.pins) { const z = w.pins[x]; pins[x] = z.m === 'pwm' ? { m: 'out', v: m < z.v ? 1 : 0 } : z.m === 'srv' ? { m: 'out', v: 0 } : z; } out.push([cut[i + 1] - cut[i], bvSolve(w.D, w.N, pins, { q: w.q, down: w.down, busy: w.busy })]); }
  if (w.cache.size > 160) w.cache.clear(); w.cache.set(key, out); return out;
}
const bvSetPin = (w, x, z) => { const o = w.pins[x]; if (o && o.m === z.m && o.v === z.v && o.f === z.f) return; bvUpTo(w, w.t); w.pins[x] = z; w.pinKey = null; };
/* the world goes on to the time t with the pins as they are: means of currents, motors gather speed, servos turn */
function bvUpTo(w, t) {
  const dt = t - w.at; if (dt <= 0) return; w.at = t; if (w.gone) return; const S = bvNow(w);
  for (const p of w.D.p) {
    let m = 0; for (const [f, s] of S) m += f * Math.max(0, s.el[p.i] || 0); w.acc[p.i] = (w.acc[p.i] || 0) + m * dt;
    if (p.k === 'mot' || p.k === 'pmp') { const go = Math.min(1.2, m / (p.k === 'mot' ? 0.15 : 0.2)), x = w.spin[p.i] || { v: 0, a: 0 }; const k = 1 - Math.exp(-dt / 0.18); x.v += (go - x.v) * k; x.a = (x.a + x.v * dt * (p.k === 'mot' ? 14 : 9)) % 6.2832; w.spin[p.i] = x; }
    if (p.k === 'srv' && w.want[p.i] != null) { const s = S[0][1], ok = s.v(w.N.of(p, 'v')) - s.v(w.N.of(p, 'g')) > 3, sig = bvPin(w.N, p, 's') && w.N.of(p, 'g') === w.N.root('GND'); if (ok && sig) { const d = w.want[p.i] - w.ang[p.i], mv = Math.min(Math.abs(d), 500 * dt); w.ang[p.i] += Math.sign(d) * mv; } }
  }
}
function bvAnalog(w, x) { let v = 0; for (const [f, s] of bvNow(w)) v += f * s.v(w.N.root(x)); return Math.max(0, Math.min(w.B.adc - 1, Math.floor(v / w.B.v * w.B.adc))); }
function bvDigital(w, x) { const s = bvNow(w); return s[0][1].v(w.N.root(x)) > w.B.hi * w.B.v ? 1 : 0; }
/* what a part tells the program: the same formulas as in the exported code */
function bvRead(w, n) {
  const e = w.env; if (n === 'BTNA') return w.own.a ? 1 : 0; if (n === 'BTNB') return w.own.b ? 1 : 0; if (n === 'LIGHT') return Math.round(e.l); if (n === 'TEMP') return Math.round(e.c); if (n === 'TILTX') return Math.round(e.x); if (n === 'TILTY') return Math.round(e.y);
  const p = w.D.p.find((q) => q.n === n), x = p && bvPin(w.N, p, p.k === 'dst' ? 'ec' : 's'); if (!p) return 0; if (w.gone) return 0; if (p.k === 'btn') return x ? 1 - bvDigital(w, x) : 0;
  if (p.k === 'dst') { const tr0 = bvPin(w.N, p, 'tr'), s = bvNow(w)[0][1], ok = x && tr0 && x !== tr0 && w.N.of(p, 'g') === w.N.root('GND') && s.v(w.N.of(p, 'v')) - s.v(w.N.of(p, 'g')) > 2.8; if (!ok) { w.t += 0.03; return 400; } const d = w.q[p.i]; w.t += d * 58e-6 + 5e-4; return Math.round(d); }
  if (!x) return 0; w.t += w.B.adt; const a = w.B.ana.includes(x) ? bvAnalog(w, x) : bvDigital(w, x) ? (w.D.b === 'uno' ? 1023 : 0) : 0; if (p.k === 'tmp') return Math.round(((a + 0.5) * w.B.v / 1024 - 0.5) * 1000) / 10; return Math.round(a * 100 / 1023);
}
const bvRand = (w) => { w.seed = (Math.imul(w.seed, 1103515245) + 12345) & 0x7fffffff; return (w.seed >>> 8) / 0x800000; };
function bvVal(w, e) {
  if (e.k === 'n' || e.k === 's') return e.v; if (e.k === 'v') return Object.prototype.hasOwnProperty.call(w.vars, e.n) ? w.vars[e.n] : 0; if (e.k === 'r') return bvRead(w, e.n);
  const num = (x) => { const v = bvVal(w, x); if (typeof v !== 'number') bvBad(tr('ใช้ข้อความคำนวณไม่ได้', 'A text cannot be calculated with')); return v; }, fin = (v) => { if (!isFinite(v)) bvBad(tr('ผลคำนวณใหญ่เกินไป', 'The result is too large')); return v; };
  if (e.k === 'u') return e.o === '-' ? -num(e.a) : bvVal(w, e.a) ? 0 : 1;
  if (e.k === 'b') {
    if (e.o === 'and') return bvVal(w, e.a) && bvVal(w, e.b) ? 1 : 0; if (e.o === 'or') return bvVal(w, e.a) || bvVal(w, e.b) ? 1 : 0; const a = bvVal(w, e.a), b = bvVal(w, e.b), s = typeof a === 'string' || typeof b === 'string';
    if (e.o === '+' && s) return (bvTxt(a) + bvTxt(b)).slice(0, 120); if (s && e.o !== '==' && e.o !== '!=') bvBad(tr('ใช้ข้อความคำนวณไม่ได้', 'A text cannot be calculated with'));
    switch (e.o) { case '+': return fin(a + b); case '-': return fin(a - b); case '*': return fin(a * b); case '/': if (!b) bvBad(tr('หารด้วยศูนย์', 'Division by zero')); return fin(a / b); case '%': if (!b) bvBad(tr('หารด้วยศูนย์', 'Division by zero')); return a % b; case '<': return a < b ? 1 : 0; case '>': return a > b ? 1 : 0; case '<=': return a <= b ? 1 : 0; case '>=': return a >= b ? 1 : 0; case '==': return (s ? bvTxt(a) === bvTxt(b) : a === b) ? 1 : 0; default: return (s ? bvTxt(a) !== bvTxt(b) : a !== b) ? 1 : 0; }
  }
  if (e.k !== 'f') return 0; if (e.f === 'time') return Math.floor(w.t * 1000) / 1000; if (e.f === 'read') return w.gone ? 0 : bvDigital(w, e.a[0].n); if (e.f === 'analog') { w.t += w.B.adt; return w.gone ? 0 : bvAnalog(w, e.a[0].n); } const v = e.a.map(num);
  switch (e.f) { case 'map': if (v[2] === v[1]) bvBad(tr('ช่วงแรกของ map ต้องไม่เท่ากัน', 'The first range of map is empty')); return fin(v[3] + (v[0] - v[1]) * (v[4] - v[3]) / (v[2] - v[1])); case 'random': { const a = Math.ceil(Math.min(v[0], v[1])), b = Math.floor(Math.max(v[0], v[1])); return b < a ? a : a + Math.floor(bvRand(w) * (b - a + 1)); } case 'min': return Math.min(v[0], v[1]); case 'max': return Math.max(v[0], v[1]); case 'abs': return Math.abs(v[0]); case 'round': return v[0] < 0 ? -Math.round(-v[0]) : Math.round(v[0]); default: return Math.trunc(v[0]); }
}
function bvDo(w, s) {
  const D = w.D, num = (e) => { const v = bvVal(w, e); if (typeof v !== 'number') bvBad(tr('ตรงนี้ต้องเป็นตัวเลข', 'A number is needed here')); return v; }, at = () => { const p = D.p.find((q) => q.n === s.p); return p ? bvPin(w.N, p, 's') : /^[DAP]\d+$/.test(s.p) ? s.p : null; };
  const set = (z) => { const x = at(); if (x) bvSetPin(w, x, z); };
  switch (s.k) {
    case 'on': set({ m: 'out', v: 1 }); break; case 'off': set({ m: 'out', v: 0 }); break;
    case 'power': { const v = Math.max(0, Math.min(100, num(s.v))) / 100, x = at(); if (!x) break; const q = D.p.some((p) => p.k === 'srv' && w.want[p.i] != null) && D.b === 'uno' && (x === 'D9' || x === 'D10'); set(v <= 0.002 ? { m: 'out', v: 0 } : v >= 0.998 ? { m: 'out', v: 1 } : bvPwm(D.b, x) && !q ? { m: 'pwm', v: Math.round(v * 255) / 255 } : { m: 'out', v: v >= 0.5 ? 1 : 0 }); break; }
    case 'turn': { const p = D.p.find((q) => q.n === s.p), v = Math.max(0, Math.min(180, num(s.v))); if (p && bvPin(w.N, p, 's')) { bvUpTo(w, w.t); w.want[p.i] = v; bvSetPin(w, bvPin(w.N, p, 's'), { m: 'srv', v }); } break; }
    case 'tone': { const f = num(s.v), d = s.d ? num(s.d) : 0; if (!(f >= 20 && f <= 20000)) bvBad(tr('ความถี่เสียงอยู่ในช่วง 20 ถึง 20,000 Hz', 'A tone lies between 20 and 20,000 Hz')); if (s.p === 'SPEAKER') { bvUpTo(w, w.t); w.tone.SPEAKER = f; } else { const x = at(); if (x) { bvSetPin(w, x, { m: 'pwm', v: 0.5, f }); w.tone[s.p] = f; } } if (d > 0) { w.wake = w.t + Math.min(d, 3600); w.hush = s; } break; }
    case 'quiet': bvHush(w, s); break;
    case 'wait': { const v = num(s.v); w.wake = w.t + Math.max(0, Math.min(86400, v)); break; }
    case 'print': w.log.push(bvTxt(bvVal(w, s.v)).slice(0, 60)); w.nlog++; if (w.log.length > 40) w.log.shift(); w.t += 1e-3; break;
    case 'show': { const v = bvTxt(bvVal(w, s.v)), L = D.p.find((p) => p.k === 'lcd'); if (L) { if (bvLcdOk(w, L)) w.lcd[s.r === 2 ? 1 : 0] = v.slice(0, 16); w.t += 5e-3; } else if (v.length < 2) { w.scr = bvGlyph(v || ' '); w.roll = null; } else { w.roll = { c: bvCols(v), t0: w.t }; w.wake = w.t + (w.roll.c.length + 5) * 0.15; } break; }
    case 'icon': w.scr = BV_ICON[s.n]; w.roll = null; break; case 'clear': w.lcd = ['', '']; w.scr = '0'.repeat(25); w.roll = null; w.t += 2e-3; break;
    case 'set': { const v = bvVal(w, s.v); w.vars[s.n] = v; break; }
  }
}
function bvHush(w, s) { bvUpTo(w, w.t); delete w.tone[s.p]; if (s.p !== 'SPEAKER') { const p = w.D.p.find((q) => q.n === s.p), x = p ? bvPin(w.N, p, 's') : /^[DAP]\d+$/.test(s.p) ? s.p : null; if (x) bvSetPin(w, x, { m: 'out', v: 0 }); } }
/* the display is there: supply, ground and both lines of the bus */
function bvLcdOk(w, L) { const N = w.N, i = w.B.i2c, s = bvNow(w)[0][1]; return !w.gone && N.of(L, 'g') === N.root('GND') && s.v(N.of(L, 'v')) > 2.8 && N.pinsAt(L, 'da').includes(i[0]) && N.pinsAt(L, 'cl').includes(i[1]); }
const bvGlyph = (c) => { let k = c.charCodeAt(0) - 32; if (!(k >= 0 && k < 95)) k = 31; let o = ''; for (let r = 0; r < 5; r++) o += parseInt(BV_FONT[k * 5 + r], 32).toString(2).padStart(5, '0'); return o; };
/* the columns of a text that rolls by: letters as wide as they are, one empty column between */
function bvCols(t) { const out = []; for (const c of t.slice(0, 60)) { const g = bvGlyph(c), L = []; for (let x = 0; x < 5; x++) L.push([0, 1, 2, 3, 4].map((y) => g[y * 5 + x]).join('')); if (c === ' ') { out.push('00000', '00000', '00000'); continue; } while (L.length > 1 && L[L.length - 1] === '00000') L.pop(); while (L.length > 1 && L[0] === '00000') L.shift(); out.push(...L, '00000'); } return out; }
function bvScreen(w) { if (!w.roll) return w.scr; const k = Math.floor((w.t0 != null ? w.t0 : w.t) / 0.15 - w.roll.t0 / 0.15) - 4; let o = ''; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { const c = w.roll.c[k + x]; o += c ? c[y] : '0'; } return o; }
/* on by dt seconds. At most a few thousand steps a call; when they run out the clock of the program waits, nothing else does */
function bvStep(w, dt) {
  const end = (w.t0 == null ? 0 : w.t0) + dt; w.t0 = end; if (w.t < w.at) w.t = w.at; let n = 0; const cap = 3000;
  if (!w.err && !w.gone) while (!w.end && n < cap) {
    if (w.wake > w.t) { if (w.wake > end) break; w.t = w.wake; } w.wake = 0; if (w.hush) { const s = w.hush; w.hush = null; bvHush(w, s); } if (w.roll && w.t >= w.roll.t0 + (w.roll.c.length + 5) * 0.15 - 1e-9) { w.roll = null; w.scr = '0'.repeat(25); } if (w.t >= end) break; const x = w.I[w.pc]; if (!x) { w.end = true; w.ln = -1; break; }
    n++; w.steps++; w.t += w.B.step; if (x.ln >= 0) w.ln = x.ln;
    try {
      if (x.o === 'jmp') w.pc = x.to; else if (x.o === 'top') w.pc++; else if (x.o === 'jz') w.pc = bvVal(w, x.v) ? w.pc + 1 : x.to; else if (x.o === 'cnt') { const v = bvVal(w, x.v); w.cnt[w.pc] = typeof v === 'number' ? Math.max(0, Math.floor(v)) : 0; w.pc++; } else if (x.o === 'dec') { if (w.cnt[x.c]-- > 0) w.pc++; else w.pc = x.to; } else { bvDo(w, x.s); w.pc++; }
    } catch (e) { if (!e.bv) throw e; w.err = { ln: x.ln, m: e.message, run: 1 }; }
    if (w.err) break;
  }
  if (n >= cap) w.t0 = Math.max(w.t, w.at); /* too much to do for one picture: time is slower for a moment */
  if (w.err || w.end || w.gone) w.t = Math.max(w.t, end); bvUpTo(w, Math.max(w.at, w.t0)); let ch = false; const b = {};
  for (const p of w.D.p) { const m = (w.acc[p.i] || 0) / Math.max(dt, 1e-6); w.acc[p.i] = 0; if (p.k === 'led' || p.k === 'buz') { if (Math.abs(m - (w.led[p.i] || 0)) > 2e-4) ch = true; w.led[p.i] = m; } if (p.k === 'srv' && w.want[p.i] != null && Math.abs(w.want[p.i] - w.ang[p.i]) > 0.5) b[p.i] = 1; } if (JSON.stringify(b) !== JSON.stringify(w.busy)) { w.busy = b; ch = true; }
  return ch;
}
/* the light of an LED, 0 to 1, as the eye takes it */
const bvGlow = (i) => (i > 5e-5 ? Math.min(1, Math.pow(i / 0.012, 0.45)) : 0);
/* tones heard now: only those whose part gets its current */
const bvTones = (w) => Object.keys(w.tone).filter((n) => { if (n === 'SPEAKER') return true; const p = w.D.p.find((q) => q.n === n); return !p || (w.led[p.i] || 0) > 2e-4 || w.fresh; }).map((n) => w.tone[n]);

/* ---------- what a teacher would point at ---------- each { i: part, k: which, s: one sentence, w: the reason }, worst first */
function bvCheck(D, P) {
  P = P || bvParse(D.code, D); const B = BV_BOARDS[D.b], N = bvNets(D), out = [], G = N.root('GND'), V = N.root('VCC'), say = (p, k, s, w) => { if (!out.some((x) => x.i === (p ? p.i : '') && x.k === k)) out.push({ i: p ? p.i : '', k, s: bvU(s), w: bvU(w || '') }); }, mA = (x) => String(Math.round(x * 1000)) + ' mA', act = new Map(), rd = new Set(); let screen = false, print = false;
  if (P.body) bvWalk(P.body, (s) => { if (s.p) { if (!act.has(s.p)) act.set(s.p, new Set()); act.get(s.p).add(s.k); } if ((s.k === 'show' && !D.p.some((p) => p.k === 'lcd')) || s.k === 'icon') screen = true; if (s.k === 'print') print = true; }, (e) => { if (e.k === 'r') rd.add(e.n); });
  const U = String(B.v);
  /* one: shorts, and what is joined that must not be */
  const M = bvNets(D); for (const p of D.p) if (p.k === 'btn') M.join(p.i + '.s', p.i + '.g');
  const who = (a) => D.p.find((p) => bvTerms(p).some(([k]) => N.of(p, k) === a && (p.t[k] === 'VCC' || p.t[k] === 'GND')) && new Set(bvTerms(p).map(([k]) => N.of(p, k))).size < bvTerms(p).length) || D.p[0];
  if (V === G) say(who(V), 'short', tr('ขั้วบวกต่อถึง GND ลัดวงจร', 'Plus meets GND: a short circuit'), tr('บอร์ดจะดับทันที แยกสายไฟบวกออกจาก GND', 'The board goes dead. Keep plus and GND apart')); else if (M.root('VCC') === M.root('GND')) { const p = D.p.find((q) => q.k === 'btn' && [N.of(q, 's'), N.of(q, 'g')].includes(V)); say(p, 'short', tr('กดปุ่มนี้แล้วไฟบวกถึง GND ลัดวงจร', 'Pressing this joins plus to GND: a short circuit'), tr('ต่อขาหนึ่งของปุ่มเข้าขาสัญญาณของบอร์ด อีกขาเข้า GND', 'One leg goes to a signal pin, the other to GND')); }
  for (const p of D.p) if (p.k === 'pak') { const a = N.of(p, 'p'), b = N.of(p, 'n'); if (a === b) say(p, 'short', tr('ขั้วบวกและลบของถ่านต่อถึงกัน ลัดวงจร', 'Plus and minus of the pack are joined: a short circuit'), tr('สายและถ่านจะร้อนจัด', 'The wires and cells get very hot')); else if (a === V) say(p, 'two', tr('ถ่าน 6 V ต่อชนกับไฟ ', 'The 6 V pack meets the ') + U + tr(' V ของบอร์ด', ' V of the board'), tr('ไฟสองแหล่งต่อขั้วบวกถึงกันไม่ได้ ให้ต่อเฉพาะ GND ร่วมกัน', 'Two supplies share only GND, never plus')); else if (a === G) say(p, 'short', tr('ขั้วบวกของถ่านต่อเข้า GND', 'The plus of the pack goes to GND'), tr('สลับขั้วถ่าน', 'Turn the pack round')); }
  if (out.some((x) => x.k === 'short' && V === G)) return out;
  /* two: pins and their parts */
  const drive = {}; for (const p of D.p) { const o = BV_PARTS[p.k].do; if (o && o !== 'show') for (const x of N.pinsAt(p, 's')) (drive[x] = drive[x] || []).push(p); if (p.k === 'dst') for (const x of N.pinsAt(p, 'tr')) (drive[x] = drive[x] || []).push(p); }
  for (const x of act.keys()) if (/^[DAP]\d+$/.test(x) && !drive[x]) drive[x] = [];
  const outs = new Map(), addO = (r, p, n) => { if (!outs.has(r)) outs.set(r, []); outs.get(r).push([p, n]); }; for (const x in drive) addO(N.root(x), null, x); for (const p of D.p) if (p.k === 'tmp') addO(N.of(p, 's'), p, p.n); else if (p.k === 'dst') addO(N.of(p, 'ec'), p, p.n);
  for (const [r, L] of outs) { const p = L.find((x) => x[0]); if (L.length > 1 && r !== G && r !== V && p) say(p[0], 'outs', tr('ขาออกสองขาต่อถึงกัน ', 'Two outputs are joined: ') + L.map((x) => x[1]).join(tr(' กับ ', ' and ')), tr('ขาหนึ่งส่งไฟสูง อีกขาส่งไฟต่ำ จะลัดวงจรผ่านขาทั้งสอง ให้แยกคนละขา', 'When one is high and the other low, current rushes through both. Give each its own pin')); }
  const pins = {}; for (const x in drive) pins[x] = { m: 'out', v: 1 }; const q = {}; for (const p of D.p) if (BV_PARTS[p.k].hi) q[p.i] = p.k === 'dst' ? p.q : BV_PARTS[p.k].hi; const busy = {}; for (const p of D.p) if (p.k === 'srv') busy[p.i] = 1; const S = bvSolve(D, N, pins, { q, busy });
  let total = 0; for (const x in drive) { const i = Math.abs(S.pin[x] || 0), L = drive[x]; total += Math.max(0, S.pin[x] || 0); const r = N.root(x);
    if (r === G || r === V) { say(L[0], 'short', x + ' ' + tr('ต่อตรงเข้า ', 'goes straight to ') + (r === G ? 'GND' : U + ' V'), tr('เมื่อขาส่งไฟตรงข้ามจะลัดวงจรผ่านขา', 'When the pin has the other level it is a short circuit')); continue; }
    if (i <= B.io) continue; const p = L.slice().sort((a, b) => Math.abs(S.el[b.i] || 0) - Math.abs(S.el[a.i] || 0))[0]; if (!p) continue; const lim = tr(' ขานี้จ่ายได้ไม่เกิน ', ' and this pin gives at most ') + mA(B.io);
    if (p.x && p.k === 'mot') say(p, 'direct', tr('มอเตอร์ต่อตรงกับขา ต้องมีตัวขับ', 'A motor straight on a pin needs a driver'), tr('มอเตอร์ขอกระแสราว 150 mA', 'The motor asks for about 150 mA') + lim); else if (p.x && p.k === 'pmp') say(p, 'direct', tr('ปั๊มต่อตรงกับขา ต้องผ่านรีเลย์', 'A pump straight on a pin needs a relay'), tr('ปั๊มขอกระแสราว 200 mA', 'The pump asks for about 200 mA') + lim);
    else if (p.k === 'led' && p.x) say(p, 'nores', tr('LED ไม่มีตัวต้านทาน กระแสเกิน ', 'No resistor: the LED takes more than ') + mA(B.io), tr('กระแสราว ', 'About ') + mA(i) + tr(' ต่อตัวต้านทาน 330 Ω อนุกรมกับ LED', ' flow. Put 330 Ω in series with the LED')); else say(p, 'over', x + ' ' + tr('จ่ายกระแส ', 'gives ') + mA(i) + tr(' เกินที่ขารับได้', ', more than it can'), tr('แยกอุปกรณ์ไปคนละขา', 'Spread the parts over more pins') + ' ' + tr('ขาละไม่เกิน ', 'At most ') + mA(B.io)); }
  if (total > B.all) { const p = D.p.find((y) => BV_PARTS[y.k].do === 'on'); if (p && !out.some((x) => ['direct', 'nores', 'over'].includes(x.k))) say(p, 'all', tr('ทุกขารวมกันจ่าย ', 'All pins together give ') + mA(total) + tr(' เกินที่บอร์ดรับได้', ', more than the board can'), tr('รวมทุกขาไม่เกิน ', 'At most ') + mA(B.all)); }
  /* three: too high a voltage on a pin (seen with the pin as an input and every sensor at its greatest) */
  const inn = {}; for (const x of bvPins(D.b)) inn[bvReal(D.b, x)] = { m: 'in' }; const Z = bvSolve(D, N, inn, { q, echo: 1 }), dn = {}; for (const p of D.p) if (p.k === 'btn') dn[p.i] = 1; const Y = Object.keys(dn).length ? bvSolve(D, N, inn, { q, echo: 1, down: dn }) : Z; /* and with every button pressed */
  for (const x in inn) { const v = Math.max(Z.v(N.root(x)), Y.v(N.root(x))); if (v > B.max && N.pins.get(N.root(x))) { const p = D.p.find((y) => y.k !== 'pak' && bvTerms(y).some(([k]) => k !== 'v' && N.of(y, k) === N.root(x))) || D.p.find((y) => bvTerms(y).some(([k]) => N.of(y, k) === N.root(x))); if (p) say(p, 'volt', x + ' ' + tr('ได้ไฟ ', 'gets ') + (Math.round(v * 10) / 10) + tr(' V เกินที่รับได้ ', ' V, more than its ') + B.max + ' V', tr('ใช้ไฟ ', 'Feed this part from the ') + U + tr(' V ของบอร์ดเลี้ยงอุปกรณ์นี้ หรือลดแรงดันก่อนเข้าขา', ' V of the board, or bring the voltage down first')); } }
  /* four: each part has what it needs */
  for (const p of D.p) {
    if (p.k === 'pak') { if (!p.t.n && D.p.some((y) => y !== p && Object.values(y.t).includes(p.i + '.p')) && N.of(p, 'n') !== G) say(p, 'gnd', tr('ถ่านยังไม่ต่อ GND ร่วมกับบอร์ด', 'The pack does not share GND with the board'), tr('ไม่มี GND ร่วม สัญญาณจากบอร์ดไปไม่ถึงอุปกรณ์', 'Without a common GND the signal of the board means nothing to the part')); continue; }
    const T = bvTerms(p).map((x) => x[0]), nm = bvPartName(p.k), sig = p.k === 'dst' ? ['tr', 'ec'] : p.k === 'lcd' ? ['da', 'cl'] : ['s'], used = rd.has(p.n) || act.has(p.n) || p.k === 'lcd' || !P.body; if (!used && !Object.keys(p.t).length) continue;
    if (T.includes('g') && p.k !== 'btn' && N.of(p, 'g') !== G) say(p, 'gnd', p.t.g ? tr('ขา − ยังไม่ถึง GND ของบอร์ด', 'Its − does not reach the GND of the board') : tr('ขา − ยังไม่ได้ต่อ GND', 'Its − is not joined to GND'), tr('วงจรต้องครบรอบ กระแสออกจากขาบวกแล้วกลับที่ GND', 'Current leaves at plus and must come back at GND'));
    if (T.includes('v')) { const w = Z.v(N.of(p, 'v')); if (!p.t.v || w < 1) say(p, 'pow', tr('ขา + ยังไม่ได้ต่อไฟเลี้ยง', 'Its + has no supply'), nm + ' ' + tr('ต้องมีไฟเลี้ยงจึงทำงาน', 'needs a supply to work')); }
    for (const k of sig) if (!N.pinsAt(p, k).length) say(p, 'sig', tr('ขา ', 'Terminal ') + bvTerms(p).find((x) => x[0] === k)[1] + tr(' ยังไม่ได้ต่อกับขาของบอร์ด', ' is not joined to a pin'), tr('โค้ดจึงสั่งหรืออ่านอุปกรณ์นี้ไม่ได้', 'so the code cannot reach this part'));
    const x = bvPin(N, p, sig[0]); if (!x) continue;
    if (p.k === 'btn') { if (N.of(p, 'g') !== G && N.of(p, 'g') !== V) say(p, 'gnd', tr('อีกขาของปุ่มยังไม่ได้ต่อ GND', 'The other leg of the button is not joined to GND'), tr('กดแล้วขาต้องลงไปที่ GND โค้ดจึงรู้ว่ากด', 'Pressing must pull the pin down to GND')); else if (N.of(p, 'g') === V) say(p, 'pull', tr('ปุ่มนี้ต่อเข้าไฟบวก กดแล้วค่าไม่เปลี่ยน', 'This button goes to plus: pressing changes nothing'), tr('โค้ดใช้ตัวต้านทานดึงขึ้นในบอร์ด อีกขาจึงต้องลง GND', 'The code uses the pull-up inside the board, so the other leg goes to GND')); }
    if (['pot', 'lgt', 'tmp', 'soi'].includes(p.k) && !B.ana.includes(x)) say(p, 'ana', x + ' ' + tr('อ่านค่าแอนะล็อกไม่ได้', 'cannot read analog'), tr('ย้ายสายไปขา ', 'Move the wire to ') + B.ana.slice(0, D.b === 'uno' ? 6 : 3).join(' '));
    if (act.has(p.n) && act.get(p.n).has('power')) { if (!bvPwm(D.b, x)) say(p, 'pwm', x + ' ' + tr('ปรับกำลังไม่ได้ เพราะไม่ใช่ขา PWM', 'is not a PWM pin and has no power levels'), tr('ย้ายไปขา ', 'Move it to ') + B.pwm.map((y) => y.slice(1)).join(' ')); else if (D.b === 'uno' && (x === 'D9' || x === 'D10') && D.p.some((y) => y.k === 'srv' && act.has(y.n))) say(p, 'pwm', x + ' ' + tr('ปรับกำลังไม่ได้เมื่อใช้เซอร์โว', 'has no power levels while a servo is used'), tr('ไลบรารี Servo ใช้ตัวจับเวลาเดียวกับขา 9 และ 10 ย้ายไปขา 5 หรือ 6', 'The Servo library takes the timer of pins 9 and 10. Move it to 5 or 6')); else if (D.b === 'uno' && (x === 'D3' || x === 'D11') && D.p.some((y) => y.k === 'buz' && act.has(y.n))) say(p, 'pwm', x + ' ' + tr('ปรับกำลังเพี้ยนขณะเล่นเสียง', 'loses its power levels while a tone plays'), tr('คำสั่ง tone ใช้ตัวจับเวลาเดียวกับขา 3 และ 11 ย้ายไปขา 5 หรือ 6', 'tone takes the timer of pins 3 and 11. Move it to 5 or 6')); }
    if (p.k === 'lcd' && (!N.pinsAt(p, 'da').includes(B.i2c[0]) || (N.pinsAt(p, 'cl').length && !N.pinsAt(p, 'cl').includes(B.i2c[1])))) say(p, 'i2c', tr('จอนี้ต้องต่อ SDA และ SCL ให้ตรงขา', 'SDA and SCL of the display must meet their own pins'), 'SDA ' + B.i2c[0] + '  SCL ' + B.i2c[1]);
    if (D.b === 'uno' && print && (x === 'D0' || x === 'D1')) say(p, 'ser', x + ' ' + tr('ใช้ส่งข้อความ print อยู่', 'is busy with print'), tr('ย้ายไปขา 2 ขึ้นไป', 'Use pin 2 or higher'));
    if (B.scr && screen && B.scr.includes(x)) say(p, 'scr', x + ' ' + tr('ใช้กับจอไฟของบอร์ดอยู่', 'is shared with the screen of the board'), tr('ใช้จอไฟพร้อมกับขานี้ไม่ได้ ย้ายไป P0 P1 P2 หรือปิดจอ', 'The screen and this pin cannot work together. Use P0 P1 P2'));
  }
  /* five: more than the board can feed */
  if (S.sup > B.sup) { const eat = D.p.filter((p) => ['srv', 'mot', 'pmp'].includes(p.k) && N.root(p.i + '.v') === V && !p.x); if (eat.length) say(eat[0], 'feed', tr('กินกระแสจากบอร์ด ', 'Takes ') + mA(S.sup) + tr(' ควรใช้ถ่านแยก', ' from the board: give it a pack'), tr('บอร์ดจ่ายอุปกรณ์ได้ราว ', 'The board can feed about ') + B.supn + ' mA ' + tr('ต่อถ่านแยกและต่อ GND ร่วมกัน', 'Use a battery pack and join the grounds')); }
  const rank = ['short', 'two', 'direct', 'nores', 'volt', 'outs', 'over', 'all', 'feed', 'gnd', 'pow', 'sig', 'ana', 'pwm', 'pull', 'i2c', 'scr', 'ser']; return out.sort((a, b) => rank.indexOf(a.k) - rank.indexOf(b.k));
}

/* ---------- the ready projects and the code for the real boards (task 9.15 step 1, part "maker", after brdcore.js) ---------- */
/* name in the sheet (MAKER_LIST of the page has the words), how it is built. w: [part, changes] */
const BV_TPL = {
  blink: { b: 'uno', p: [['led', { t: { s: 'D13' } }]], c: 'forever\n  on LED1\n  wait 0.5\n  off LED1\n  wait 0.5' },
  button: { b: 'uno', p: [['btn'], ['led', { c: 'g' }]], c: 'forever\n  if BTN1\n    on LED1\n  else\n    off LED1' },
  night: { b: 'uno', p: [['lgt', { q: 70 }], ['led', { c: 'w' }]], c: 'forever\n  if LIGHT1 < 30\n    on LED1\n  else\n    off LED1\n  print LIGHT1\n  wait 0.2' },
  fan: { b: 'uno', p: [['tmp', { q: 27 }], ['mot']], c: 'forever\n  t = TEMP1\n  if t < 28\n    off MOTOR1\n  else\n    power MOTOR1 map(t, 28, 40, 40, 100)\n  print t\n  wait 0.3' },
  park: { b: 'uno', p: [['dst', { q: 90 }], ['buz'], ['led']], c: 'forever\n  d = DIST1\n  if d < 100\n    on LED1\n    tone BUZ1 880, 0.08\n    off LED1\n    wait d / 150\n  else\n    wait 0.2' },
  water: { b: 'uno', p: [['soi', { q: 45 }], ['pmp'], ['led', { c: 'b' }]], c: 'forever\n  if SOIL1 < 35\n    on PUMP1\n    on LED1\n    wait 2\n    off PUMP1\n    off LED1\n  print SOIL1\n  wait 1' },
  door: { b: 'uno', p: [['btn'], ['srv'], ['buz']], c: 'turn SERVO1 0\nforever\n  if BTN1\n    tone BUZ1 660, 0.1\n    turn SERVO1 90\n    wait 3\n    turn SERVO1 0\n  wait 0.05' },
  name: { b: 'mbit', p: [], c: 'icon HEART\nwait 1\nforever\n  show "BURIN"\n  if BTNA\n    icon HAPPY\n    wait 1' },
  thermo: { b: 'uno', p: [['tmp', { q: 29 }], ['lcd']], c: 'show "Temperature"\nforever\n  show TEMP1 + " C", 2\n  wait 0.5' }
};
function bvTpl(k) { const m = BV_TPL[k]; if (!m) return null; const D = { v: 1, b: m.b, p: [], code: m.c, env: {} }; for (const [x, o] of m.p) { const p = bvAdd(D, x), t = (o || {}).t; Object.assign(p, o || {}, { t: Object.assign({}, p.t, t || {}) }); } return bvClean(D); }

/* ---------- code for the real board ---------- the names of functions were checked with the documents: Arduino language reference (pinMode,
   digitalWrite, analogWrite, analogRead, pulseIn, tone, noTone, random, millis), Servo.h of arduino-libraries (attach, write),
   LiquidCrystal_I2C.h (init, backlight, setCursor, print, clear); microbit-micropython v2-docs (pin, display, music, accelerometer, i2c,
   machine.time_pulse_us, utime.sleep_us, random.randint) */
const BV_TAKEN = new Set('int float double char bool boolean byte long short void if else for while do switch case break continue return true false const static class struct new delete this setup loop delay tone min max abs round random map pow sqrt sin cos tan time read analog print String word unsigned signed and or not in is def from import as pass global lambda None True False try except with yield del raise assert finally nonlocal elif math music machine pin display sleep i2c spi uart txt dist lcd servo Servo Wire Serial Image accelerometer compass button_a button_b temperature remap show temp len str list dict set sum range input open type object id bin hex oct ord chr any all next iter eval exec'.split(' '));
/* names both compilers take: a Thai name, or one the language itself uses, becomes var1, var2 with a remark */
function bvVars(L) { const m = {}, note = [], low = new Set(); let j = 1; for (const n of L) { let x = n; if (!/^[a-z][a-z0-9_]*$/i.test(n) || !/[a-z]/.test(n) || BV_TAKEN.has(n) || low.has(n)) { do x = 'var' + j++; while (L.includes(x)); note.push([x, n]); } m[n] = x; low.add(x); } return { m, note }; }
/* which variables hold text */
function bvStrs(body) { const S = new Set(), is = (e) => e.k === 's' || (e.k === 'v' && S.has(e.n)) || (e.k === 'b' && e.o === '+' && (is(e.a) || is(e.b))); for (let go = true; go;) { go = false; bvWalk(body, (s) => { if (s.k === 'set' && !S.has(s.n) && is(s.v)) { S.add(s.n); go = true; } }); } return { S, is }; }
/* parts, pins and libraries in words: the head of the file, and what to buy */
function bvParts(D) {
  const N = bvNets(D), B = BV_BOARDS[D.b], out = [], go = (p, k) => { const x = p.t[k]; if (!x) return '-'; if (x === 'VCC') return D.b === 'uno' ? '5V' : '3V'; if (x === 'GND') return 'GND'; const m = /^(\w+)\.(\w+)$/.exec(x), q = m && D.p.find((y) => y.i === m[1]); return q ? q.n + ' ' + bvTerms(q).find((y) => y[0] === m[2])[1] : bvReal(D.b, x).replace(/^D(?=\d)/, ''); };
  for (const p of D.p) { const ex = p.k === 'led' && !p.x ? ' + 330 Ω' : p.k === 'mot' && !p.x ? tr(' + ตัวขับ MOSFET', ' + MOSFET driver') : p.k === 'pmp' && !p.x ? tr(' + รีเลย์', ' + relay') : p.k === 'tmp' ? ' TMP36' : p.k === 'dst' ? (D.b === 'uno' ? ' HC-SR04' : tr(' HC-SR04P รุ่นที่ใช้ไฟ 3.3 V ได้', ' HC-SR04P, the kind that works at 3.3 V')) : p.k === 'srv' ? ' SG90' : p.k === 'lcd' ? ' 16x2 I2C (PCF8574)' : p.k === 'pak' ? ' 4 x 1.5 V' : ''; out.push([p.n, bvPartName(p.k) + ex, bvTerms(p).map(([k, m]) => m.replace('−', '-') + ' = ' + go(p, k)).join('   ')]); }
  return { out, N, B };
}
function bvHead(D, V, libs) { const L = bvParts(D).out, o = [(D.t ? D.t + ' ' : '') + tr('สร้างจากวงจรจำลองใน BURIN', 'Made from a simulated circuit in BURIN'), tr('บอร์ด ', 'Board: ') + BV_BOARDS[D.b].n + (D.b === 'mbit' ? ' V2 (MicroPython)' : ''), tr('ไลบรารี ', 'Libraries: ') + (libs.length ? libs.join(', ') : tr('ไม่ต้องเพิ่ม', 'none to add')), '']; if (L.length) o.push(tr('ต่อสาย', 'Wiring')); for (const [n, w, t] of L) o.push(n + '  ' + w, '    ' + t); if (V.note.length) { o.push('', tr('ชื่อตัวแปร', 'Names of variables')); for (const [x, n] of V.note) o.push(x + ' = ' + n); } o.push('', tr('ตรวจการต่อสายก่อนจ่ายไฟทุกครั้ง โปรแกรมจำลองไม่รับรองความปลอดภัยของวงจรจริง', 'Check the wiring before giving it power. A simulation does not warrant that a real circuit is safe')); return o; }
/* a program for a real board, or { err } */
function bvExport(D) { const P = bvParse(D.code, D); if (P.err) return { err: P.err }; return D.b === 'uno' ? { ext: 'ino', text: bvIno(D, P) } : { ext: 'py', text: bvPy(D, P) }; }
const bvUses = (P) => { const u = { r: new Set(), f: new Set(), k: new Set(), p: new Map() }; bvWalk(P.body, (s) => { u.k.add(s.k); if (s.p) { if (!u.p.has(s.p)) u.p.set(s.p, new Set()); u.p.get(s.p).add(s.k); } }, (e) => { if (e.k === 'r') u.r.add(e.n); if (e.k === 'f') u.f.add(e.f); }); return u; };
/* what comes before the first forever is done once; that forever is the loop of the board when it stands last on its own */
function bvSplit(body) { const L = body.filter((s) => s.k !== 'note' || s.s), j = L.findIndex((s) => s.k === 'forever'); return j < 0 ? [L, null] : [L.slice(0, j), L[j].a]; }

function bvIno(D, P) {
  const V = bvVars(P.vars), T = bvStrs(P.body), u = bvUses(P), N = bvNets(D), parts = D.p, get = (n) => parts.find((p) => p.n === n), H = new Set(), libs = [], cst = [], set = [], obj = [], pin = (x) => (x ? x.replace(/^D/, '') : '-1');
  const ck = (e, t) => (T.is(e) ? t : 'txt(' + t + ')'), str = (e) => { H.add('txt'); return e.k === 's' ? JSON.stringify(e.v) : ck(e, E(e)); };
  const E = (e, up) => {
    up = up || 0; if (e.k === 'n') { const t = bvNum(e.v); return up > 4 && !/\./.test(t) ? t + '.0' : t; } if (e.k === 's') return 'String(' + JSON.stringify(e.v) + ')'; if (e.k === 'v') return V.m[e.n]; if (e.k === 'pin') return pin(e.n);
    if (e.k === 'r') { const p = get(e.n); if (p.k === 'btn') return (up ? '(' : '') + 'digitalRead(' + p.n + ') == LOW' + (up ? ')' : ''); if (p.k === 'dst') { H.add('dist'); return 'readDistance(' + p.n + '_TRIG, ' + p.n + '_ECHO)'; } if (p.k === 'tmp') { H.add('temp'); return 'readTemperature(' + p.n + ')'; } H.add('pct'); return 'readPercent(' + p.n + ')'; }
    if (e.k === 'u') return e.o === '-' ? '-' + E(e.a, 8) : '!(' + E(e.a) + ')';
    if (e.k === 'f') { const a = e.a.map((x) => E(x, 5)); switch (e.f) { case 'map': H.add('map'); return 'mapFloat(' + a.join(', ') + ')'; case 'random': return 'random(' + E(e.a[0]) + ', ' + E(e.a[1], 5).replace(/\.0$/, '') + ' + 1)'; case 'min': return 'fmin(' + a.join(', ') + ')'; case 'max': return 'fmax(' + a.join(', ') + ')'; case 'abs': return 'fabs(' + a[0] + ')'; case 'round': return 'round(' + a[0] + ')'; case 'int': return '(long)(' + a[0] + ')'; case 'time': return '(millis() / 1000.0)'; case 'read': return 'digitalRead(' + a[0] + ')'; default: return 'analogRead(' + a[0] + ')'; } }
    const p = BV_PREC[e.o]; let t; if (e.o === 'and' || e.o === 'or') t = E(e.a, p) + (e.o === 'and' ? ' && ' : ' || ') + E(e.b, p + 1); else if (T.is(e.a) || T.is(e.b)) return '(' + str2(e.a) + ' ' + e.o + ' ' + str2(e.b) + ')'; else if (e.o === '%') return 'fmod(' + E(e.a, 5) + ', ' + E(e.b, 5) + ')'; else if (e.o === '/') t = '(float)' + E(e.a, 7) + ' / ' + E(e.b, 7); else t = E(e.a, p === 4 ? 4 : p) + ' ' + e.o + ' ' + E(e.b, p === 4 ? 4 : p + 1);
    return p < up || (p === 4 && up === 4) ? '(' + t + ')' : t;
  }, str2 = (e) => { H.add('txt'); return e.k === 's' ? 'String(' + JSON.stringify(e.v) + ')' : ck(e, E(e)); };
  for (const p of parts) { const n = p.n; if (p.k === 'pak') continue; if (p.k === 'dst') { cst.push('const int ' + n + '_TRIG = ' + pin(bvPin(N, p, 'tr')) + ';', 'const int ' + n + '_ECHO = ' + pin(bvPin(N, p, 'ec')) + ';'); set.push('pinMode(' + n + '_TRIG, OUTPUT);', 'pinMode(' + n + '_ECHO, INPUT);'); continue; } if (p.k === 'lcd') continue; cst.push('const int ' + n + ' = ' + pin(bvPin(N, p, 's')) + ';'); if (p.k === 'btn') set.push('pinMode(' + n + ', INPUT_PULLUP);'); else if (p.k === 'srv') { if (!libs.includes('Servo')) libs.push('Servo'); obj.push('Servo ' + n.toLowerCase() + ';'); set.push(n.toLowerCase() + '.attach(' + n + ');'); } else if (BV_PARTS[p.k].do) set.push('pinMode(' + n + ', OUTPUT);'); }
  for (const x of u.p.keys()) if (/^[DA]\d+$/.test(x)) set.push('pinMode(' + pin(x) + ', OUTPUT);'); if (parts.some((p) => p.k === 'lcd')) { libs.push('LiquidCrystal I2C'); set.push('lcd.init();', 'lcd.backlight();'); obj.push('LiquidCrystal_I2C lcd(0x27, 16, 2); // ' + tr('บางรุ่นใช้ที่อยู่ 0x3F', 'some displays use the address 0x3F')); } if (u.k.has('print')) set.unshift('Serial.begin(9600);'); if (u.f.has('random')) set.push('randomSeed(analogRead(A3));');
  const to = (n) => (/^[DA]\d+$/.test(n) ? pin(n) : n), ms = (e) => (e.k === 'n' ? String(Math.round(e.v * 1000)) : '(unsigned long)(fmax(0, ' + E(e) + ') * 1000)'); let loopN = 0;
  const B = (L, d) => { const pad = '  '.repeat(d), o = []; for (const s of L) { switch (s.k) {
    case 'note': if (s.s) o.push(pad + '// ' + s.s); break; case 'on': o.push(pad + 'digitalWrite(' + to(s.p) + ', HIGH);'); break; case 'off': o.push(pad + 'digitalWrite(' + to(s.p) + ', LOW);'); break; case 'power': o.push(pad + 'analogWrite(' + to(s.p) + ', constrain(' + E(s.v, 6) + ' * 2.55, 0, 255));'); break; case 'turn': o.push(pad + s.p.toLowerCase() + '.write(constrain(' + E(s.v) + ', 0, 180));'); break;
    case 'tone': o.push(pad + 'tone(' + to(s.p) + ', ' + E(s.v) + ');'); if (s.d) o.push(pad + 'delay(' + ms(s.d) + ');', pad + 'noTone(' + to(s.p) + ');'); break; case 'quiet': o.push(pad + 'noTone(' + to(s.p) + ');'); break; case 'wait': o.push(pad + 'delay(' + ms(s.v) + ');'); break; case 'print': o.push(pad + 'Serial.println(' + str(s.v) + ');'); break;
    case 'show': H.add('show'); o.push(pad + 'showLine(' + (s.r === 2 ? 1 : 0) + ', ' + str(s.v) + ');'); break; case 'clear': o.push(pad + 'lcd.clear();'); break; case 'set': o.push(pad + V.m[s.n] + ' = ' + (T.S.has(s.n) ? str(s.v) : E(s.v)) + ';'); break;
    case 'if': { o.push(pad + 'if (' + E(s.v) + ') {', ...B(s.a, d + 1)); if (s.e) o.push(pad + '} else {', ...B(s.e, d + 1)); o.push(pad + '}'); break; } case 'while': o.push(pad + 'while (' + E(s.v) + ') {', ...B(s.a, d + 1), pad + '}'); break; case 'forever': o.push(pad + 'while (true) {', ...B(s.a, d + 1), pad + '}'); break;
    case 'repeat': { const i = 'i' + ++loopN; o.push(pad + 'for (long ' + i + ' = 0; ' + i + ' < (long)(' + E(s.v) + '); ' + i + '++) {', ...B(s.a, d + 1), pad + '}'); break; } } } return o; };
  const [one, ever] = bvSplit(P.body), A = B(one, 1), L = ever ? B(ever, 1) : [], fn = [];
  if (H.has('txt')) fn.push('// ' + tr('ตัวเลขเป็นข้อความ เลขเต็มไม่มีจุด เลขอื่นหนึ่งตำแหน่ง', 'a number as text: whole numbers without a point, others with one digit after it'), 'String txt(float v) { return v == (long)v ? String((long)v) : String(v, 1); }', 'String txt(String v) { return v; }', '');
  if (H.has('pct')) fn.push('// ' + tr('ค่าแอนะล็อก 0 ถึง 1023 เป็นร้อยละ', 'the analog reading 0 to 1023 as percent'), 'int readPercent(int pin) { return round(analogRead(pin) * 100.0 / 1023); }', '');
  if (H.has('temp')) fn.push('// ' + tr('TMP36 ให้ 0.5 V ที่ 0 °C และเพิ่ม 0.01 V ต่อองศา', 'TMP36: 0.5 V at 0 °C and 0.01 V more for each degree'), 'float readTemperature(int pin) { return round(((analogRead(pin) + 0.5) * 5.0 / 1024 - 0.5) * 1000) / 10.0; }', '');
  if (H.has('dist')) fn.push('// ' + tr('HC-SR04 เสียงไปและกลับ 58 ไมโครวินาทีต่อเซนติเมตร ไม่มีเสียงกลับมาตอบ 400', 'HC-SR04: 58 microseconds there and back for each cm; no echo answers 400'), 'float readDistance(int trig, int echo) {', '  digitalWrite(trig, LOW);', '  delayMicroseconds(2);', '  digitalWrite(trig, HIGH);', '  delayMicroseconds(10);', '  digitalWrite(trig, LOW);', '  unsigned long us = pulseIn(echo, HIGH, 30000);', '  return us == 0 ? 400 : round(us / 58.0);', '}', '');
  if (H.has('map')) fn.push('float mapFloat(float x, float a, float b, float c, float d) { return c + (x - a) * (d - c) / (b - a); }', ''); if (H.has('show')) fn.push('void showLine(int row, String s) {', '  while (s.length() < 16) s += \' \';', '  lcd.setCursor(0, row);', '  lcd.print(s.substring(0, 16));', '}', '');
  const vars = P.vars.map((n) => (T.S.has(n) ? 'String ' + V.m[n] + ' = "";' : 'float ' + V.m[n] + ' = 0;')), inc = (libs.includes('Servo') ? ['#include <Servo.h>'] : []).concat(libs.includes('LiquidCrystal I2C') ? ['#include <Wire.h>', '#include <LiquidCrystal_I2C.h>'] : []), j = (...x) => x.filter((y) => y.length).map((y) => y.join('\n')).join('\n\n');
  return j(['/*'].concat(bvHead(D, V, libs).map((x) => (x ? '  ' + x.replace(/\*\//g, '* /') : '')), ['*/']), inc, cst, obj, vars, fn.slice(0, -1), ['void setup() {'].concat(set.map((x) => '  ' + x), A, ['}']), ['void loop() {'].concat(L, ['}'])) + '\n';
}

function bvPy(D, P) {
  const V = bvVars(P.vars), T = bvStrs(P.body), u = bvUses(P), N = bvNets(D), parts = D.p, get = (n) => parts.find((p) => p.n === n), H = new Set(), M = new Set(), cst = [], set = [], pin = (x) => (x ? x.replace(/^P/, 'pin') : 'pin0'), B0 = BV_BOARDS.mbit;
  const str = (e) => { if (e.k === 's') return JSON.stringify(e.v); if (T.is(e)) return E(e); H.add('txt'); return 'txt(' + E(e) + ')'; };
  const E = (e, up) => {
    up = up || 0; if (e.k === 'n') return bvNum(e.v); if (e.k === 's') return JSON.stringify(e.v); if (e.k === 'v') return V.m[e.n]; if (e.k === 'pin') return pin(e.n);
    if (e.k === 'r') { const own = { BTNA: 'button_a.is_pressed()', BTNB: 'button_b.is_pressed()', TEMP: 'temperature()' }[e.n]; if (own) return own; if (e.n === 'LIGHT') return 'int(display.read_light_level() / 2.55 + 0.5)'; if (e.n === 'TILTX' || e.n === 'TILTY') { H.add('tilt'); M.add('math'); return 'tilt(accelerometer.get_' + (e.n === 'TILTX' ? 'x' : 'y') + '())'; }
      const p = get(e.n); if (p.k === 'btn') return (up ? '(' : '') + p.n + '.read_digital() == 0' + (up ? ')' : ''); if (p.k === 'dst') { H.add('dist'); M.add('machine'); M.add('utime'); return 'read_distance(' + p.n + '_TRIG, ' + p.n + '_ECHO)'; } if (p.k === 'tmp') { H.add('temp'); return 'read_temperature(' + p.n + ')'; } H.add('pct'); return 'read_percent(' + p.n + ')'; }
    if (e.k === 'u') { const t = e.o === '-' ? '-' + E(e.a, 8) : 'not ' + E(e.a, 3); return up > (e.o === '-' ? 7 : 3) ? '(' + t + ')' : t; }
    if (e.k === 'f') { const a = e.a.map((x) => E(x)); switch (e.f) { case 'map': H.add('map'); return 'remap(' + a.join(', ') + ')'; case 'random': M.add('random'); return 'random.randint(int(' + a[0] + '), int(' + a[1] + '))'; case 'round': H.add('rnd'); M.add('math'); return 'whole(' + a[0] + ')'; case 'time': return '(running_time() / 1000)'; case 'read': return a[0] + '.read_digital()'; case 'analog': return a[0] + '.read_analog()'; default: return e.f + '(' + a.join(', ') + ')'; } }
    if (e.o === '%') { M.add('math'); return 'math.fmod(' + E(e.a) + ', ' + E(e.b) + ')'; } if (T.is(e.a) || T.is(e.b)) return '(' + str(e.a) + ' ' + e.o + ' ' + str(e.b) + ')'; const p = BV_PREC[e.o], t = E(e.a, p === 4 ? 5 : p) + ' ' + e.o + ' ' + E(e.b, p + 1); return p < up ? '(' + t + ')' : t;
  };
  for (const p of parts) { const n = p.n; if (p.k === 'pak' || p.k === 'lcd') continue; if (p.k === 'dst') { cst.push(n + '_TRIG = ' + pin(bvPin(N, p, 'tr')), n + '_ECHO = ' + pin(bvPin(N, p, 'ec'))); continue; } cst.push(n + ' = ' + pin(bvPin(N, p, 's'))); if (p.k === 'btn') set.push(n + '.set_pull(' + n + '.PULL_UP)'); if (p.k === 'srv') set.push(n + '.set_analog_period(20)'); }
  const lcd = parts.some((p) => p.k === 'lcd'), used = parts.reduce((z, p) => z.concat(bvTerms(p).map(([k]) => p.t[k])), [...u.p.keys()]), scr = !lcd && (u.k.has('show') || u.k.has('icon')); if (!scr && used.some((x) => B0.scr.includes(x))) set.unshift('display.off()  # ' + tr('ขานี้ใช้ร่วมกับจอไฟ', 'this pin is shared with the screen'));
  const to = (n) => (n === 'SPEAKER' ? 'None' : /^P\d+$/.test(n) ? pin(n) : n), ms = (e) => (e.k === 'n' ? String(Math.round(e.v * 1000)) : 'int(max(0, ' + E(e) + ') * 1000)');
  const B = (L, d) => { const pad = '    '.repeat(d), o = []; for (const s of L) { switch (s.k) {
    case 'note': if (s.s) o.push(pad + '# ' + s.s); break; case 'on': o.push(pad + to(s.p) + '.write_digital(1)'); break; case 'off': o.push(pad + to(s.p) + '.write_digital(0)'); break; case 'power': o.push(pad + to(s.p) + '.write_analog(max(0, min(1023, int(' + E(s.v, 6) + ' * 10.23))))'); break; case 'turn': H.add('turn'); o.push(pad + 'turn(' + s.p + ', ' + E(s.v) + ')'); break;
    case 'tone': M.add('music'); o.push(pad + 'music.pitch(int(' + E(s.v) + '), ' + (s.d ? ms(s.d) + ', ' + to(s.p) : '-1, ' + to(s.p) + ', False') + ')'); break; case 'quiet': M.add('music'); o.push(pad + (s.p === 'SPEAKER' ? 'music.stop()' : 'music.stop(' + to(s.p) + ')')); break; case 'wait': o.push(pad + 'sleep(' + ms(s.v) + ')'); break; case 'print': o.push(pad + 'print(' + str(s.v) + ')'); break;
    case 'show': if (lcd) { H.add('lcd'); o.push(pad + 'lcd_line(' + (s.r === 2 ? 1 : 0) + ', ' + str(s.v) + ')'); } else { H.add('show'); o.push(pad + 'show(' + str(s.v) + ')'); } break; case 'icon': o.push(pad + 'display.show(Image.' + s.n + ')'); break; case 'clear': if (lcd) { H.add('lcd'); o.push(pad + 'lcd_byte(1, 0)', pad + 'sleep(5)'); } else o.push(pad + 'display.clear()'); break; case 'set': o.push(pad + V.m[s.n] + ' = ' + (T.S.has(s.n) ? str(s.v) : E(s.v))); break;
    case 'if': { o.push(pad + 'if ' + E(s.v) + ':', ...B(s.a, d + 1)); if (s.e) o.push(pad + 'else:', ...B(s.e, d + 1)); break; } case 'while': o.push(pad + 'while ' + E(s.v) + ':', ...B(s.a, d + 1)); break; case 'forever': o.push(pad + 'while True:', ...B(s.a, d + 1)); break; case 'repeat': o.push(pad + 'for _ in range(int(' + E(s.v) + ')):', ...B(s.a, d + 1)); break; } } if (d && !o.some((x) => !/^\s*#/.test(x))) o.push(pad + 'pass'); return o; };
  const main = B(P.body.filter((s, i, a) => { const j = a.findIndex((x) => x.k === 'forever'); return j < 0 || i <= j; }), 0), fn = [], F = (...L) => fn.push(L.join('\n'));
  if (H.has('show')) { H.add('txt'); F('# ' + tr('หนึ่งตัวอักษรแสดงนิ่ง ยาวกว่านั้นวิ่งผ่านจอ', 'one letter stands still, longer text rolls by'), 'def show(v):', '    if len(v) < 2:', '        display.show(v)', '    else:', '        display.scroll(v)'); }
  if (H.has('txt')) F('# ' + tr('ตัวเลขเป็นข้อความ เลขเต็มไม่มีจุด เลขอื่นหนึ่งตำแหน่ง', 'a number as text: whole numbers without a point, others with one digit after it'), 'def txt(v):', '    if isinstance(v, str):', '        return v', '    return str(int(v)) if v == int(v) else \'%.1f\' % v'); if (H.has('pct')) F('def read_percent(p):', '    return int(p.read_analog() * 100 / 1023 + 0.5)'); if (H.has('temp')) F('# ' + tr('TMP36 ให้ 0.5 V ที่ 0 °C และเพิ่ม 0.01 V ต่อองศา', 'TMP36: 0.5 V at 0 °C and 0.01 V more for each degree'), 'def read_temperature(p):', '    return int(((p.read_analog() + 0.5) * 3.3 / 1024 - 0.5) * 1000 + 0.5) / 10');
  if (H.has('dist')) F('# ' + tr('เสียงไปและกลับ 58 ไมโครวินาทีต่อเซนติเมตร ไม่มีเสียงกลับมาตอบ 400', '58 microseconds there and back for each cm; no echo answers 400'), 'def read_distance(trig, echo):', '    echo.read_digital()', '    trig.write_digital(0)', '    utime.sleep_us(2)', '    trig.write_digital(1)', '    utime.sleep_us(10)', '    trig.write_digital(0)', '    us = machine.time_pulse_us(echo, 1, 30000)', '    return 400 if us < 0 else int(us / 58 + 0.5)');
  if (H.has('map')) F('def remap(x, a, b, c, d):', '    return c + (x - a) * (d - c) / (b - a)'); if (H.has('rnd')) F('def whole(v):', '    return int(math.floor(abs(v) + 0.5)) * (1 if v >= 0 else -1)'); if (H.has('tilt')) F('# ' + tr('ความเร่งโน้มถ่วง 1000 คือเอียง 90 องศา', '1000 is the whole of gravity: a tilt of 90 degrees'), 'def tilt(g):', '    return int(math.degrees(math.asin(max(-1, min(1, g / 1000)))))'); if (H.has('turn')) F('# ' + tr('พัลส์ 0.544 ถึง 2.4 มิลลิวินาทีทุก 20 มิลลิวินาที เท่าไลบรารี Servo ของ Arduino', 'a pulse of 0.544 to 2.4 ms every 20 ms, as the Servo library of Arduino has it'), 'def turn(p, a):', '    a = max(0, min(180, a))', '    p.write_analog(int((0.544 + 1.856 * a / 180) / 20 * 1023))');
  if (lcd) { F('# ' + tr('จอ 16x2 ผ่านชิป PCF8574 บางรุ่นใช้ที่อยู่ 0x3F', 'a 16x2 display behind a PCF8574; some use the address 0x3F'), 'LCD = 0x27', 'def lcd_half(v):', '    i2c.write(LCD, bytes([v | 12]))', '    i2c.write(LCD, bytes([v | 8]))'); F('def lcd_byte(b, rs):', '    lcd_half((b & 0xF0) | rs)', '    lcd_half(((b << 4) & 0xF0) | rs)'); F('def lcd_line(row, s):', '    lcd_byte(0xC0 if row else 0x80, 0)', '    for c in (s + \' \' * 16)[:16]:', '        lcd_byte(ord(c), 1)'); set.unshift('sleep(50)', 'for v in (0x30, 0x30, 0x30, 0x20):', '    lcd_half(v)', '    sleep(5)', 'for v in (0x28, 0x0C, 0x06, 0x01):', '    lcd_byte(v, 0)', '    sleep(5)'); }
  const j = (...x) => x.filter((y) => y.length).map((y) => y.join('\n')).join('\n\n'); return j(bvHead(D, V, []).map((x) => (x ? '# ' + x : '#')), ['from microbit import *'].concat([...M].sort().map((x) => 'import ' + x)), cst, P.vars.map((n) => V.m[n] + ' = ' + (T.S.has(n) ? '""' : '0')), fn.length ? [fn.join('\n\n')] : [], set, main) + '\n';
}

/* ---------- a board that is programmed: how it looks (task 9.15 step 1, part "maker", after brdmake.js) ----------
   bvLay says where everything stands on a plane; bvBase draws what stays the same between two changes, bvLive what moves while the program
   runs. Both draw with the pens of cktdraw.js, so the canvas and the still picture kept with the page are one drawing. Terminals and pins
   have their places here (bvLay), ready for a view in three dimensions later */
const BV_W = 960, BV_SW = 600, BV_TOP = 54, BV_FOOT = 118, BV_PW = 580, BV_TY = 134, BV_WCOL = ['#E8912D', '#2F7FD6', '#8E57C9', '#1E9E7A', '#D14B8F', '#6E7F2F', '#B4552A', '#2AA7B8'];
function bvLay(D) {
  const B = BV_BOARDS[D.b], bh = D.b === 'uno' ? 98 : 136, row = [[], []], L = { parts: {}, pins: {}, h: 0 }; for (const p of D.p) row[p.r].push(p);
  const wide = (R) => R.reduce((z, p) => z + BV_PARTS[p.k].w, 0) + (R.length + 1) * 14, w = L.w = Math.max(BV_PW, wide(row[0]), wide(row[1])); L.by = 190; L.bh = bh; L.r0 = [152, 164]; L.r1 = [L.by + bh + 26, L.by + bh + 38]; const y1 = L.by + bh + 56; L.h = y1 + 136;
  row.forEach((R, r) => { const gap = (w - R.reduce((z, p) => z + BV_PARTS[p.k].w, 0)) / (R.length + 1); let x = 0; for (const p of R) { x += gap; const pw = BV_PARTS[p.k].w, T = bvTerms(p), t = {}; T.forEach(([k], j) => { t[k] = [x + pw * (j + 1) / (T.length + 1), r ? y1 : BV_TY]; }); L.parts[p.i] = { x, y: r ? y1 + 6 : BV_TY - 86, w: pw, h: 80, cx: x + pw / 2, r, t, cap: r ? y1 + 104 : 16 }; x += pw; } });
  const bw = D.b === 'uno' ? 474 : 440, bx = L.bx = Math.round((w - bw) / 2) - 14; L.bw = bw; const put = (A, y, x0, s) => A.forEach((n, j) => { L.pins[n] = [x0 + j * s, y]; }); if (D.b === 'uno') { put(B.top, L.by + 9, bx + 33, 27.2); put(B.bot, L.by + bh - 9, bx + 244, 34); } else { put(B.top, L.by + 9, bx + 60, 53); put(B.bot, L.by + bh - 9, bx + 40, 51); }
  L.pad = { VCC: [bx + bw - 9, L.by + bh / 2 - (D.b === 'uno' ? 5 : 13)], GND: [bx + bw - 9, L.by + bh / 2 + 14] }; L.sx = bx + bw + 16;
  /* what of the plane is used: a board without parts is shown larger */
  const u0 = row[0].length ? 0 : L.by - 26, u1 = row[1].length ? L.h : L.by + bh + 26, x0 = D.p.length ? 0 : bx - 16, x1 = D.p.length ? w : bx + bw + 24; L.k = Math.min(1.25, (BV_SW - 20) / (x1 - x0), L.h / (u1 - u0)); L.ox = (BV_SW - (x0 + x1) * L.k) / 2; L.oy = 4 + (L.h - (u0 + u1) * L.k) / 2; return L;
}
const bvKey = (D, x) => { const m = /^(\w+)\.(\w+)$/.exec(x); return m ? [D.p.find((p) => p.i === m[1]), m[2]] : null; };
/* a rounded rectangle, an ellipse */
const bvBox = (x, y, w, h, q) => { const p = []; q = Math.min(q, w / 2, h / 2); for (const [cx, cy, t] of [[x + w - q, y + h - q, 0], [x + q, y + h - q, 1], [x + q, y + q, 2], [x + w - q, y + q, 3]]) for (let k = 0; k <= 4; k++) { const f = (t + k / 4) * Math.PI / 2; p.push([cx + q * Math.cos(f), cy + q * Math.sin(f)]); } return p; };
const bvOval = (x, y, a, b) => { const p = []; for (let k = 0; k < 24; k++) p.push([x + a * Math.cos(k * 0.2618), y + b * Math.sin(k * 0.2618)]); return p; };
const bvCubic = (a, b, c, d) => { const p = []; for (let k = 0; k <= 16; k++) { const t = k / 16, u = 1 - t; p.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]); } return p; };
const bvTheme = (dark) => Object.assign(ckTheme(dark), dark ? { card: '#161C26', mat: '#1C2532', line: '#334155', red: '#FF7A70', gnd: '#93A3B8', body: '#D8DEE8', dim: '#5A6880', hot: '#FFB02E' } : { card: '#FFFFFF', mat: '#F2F5FA', line: '#D5DDE8', red: '#D93A30', gnd: '#3B4758', body: '#DCE2EB', dim: '#9AA7B8', hot: '#E08600' });
/* the ways of the wires: [points, colour, part, terminal] */
function bvWires(D, L, T) {
  const out = []; let c = 0, lane = 0; for (const p of D.p) { const Q = L.parts[p.i], rail = Q.r ? L.r1 : L.r0; for (const [k] of bvTerms(p)) {
    const x = p.t[k], a = Q.t[k]; if (!x) continue; const s = Q.r ? -1 : 1; if (x === 'VCC' || x === 'GND') { out.push([[a, [a[0], rail[x === 'VCC' ? 0 : 1]]], x === 'VCC' ? T.red : T.gnd, p, k, 1]); continue; }
    const z = bvKey(D, x); if (z) { const R = z[0] && L.parts[z[0].i], b = R && R.t[z[1]]; if (!b) continue; const col = z[0].k === 'pak' && z[1] === 'p' ? T.red : BV_WCOL[c++ % 8]; if (R.r === Q.r) { const y = a[1] + s * (7 + (lane++ % 2) * 4); out.push([[a, [a[0], y], [b[0], y], b], col, p, k]); } else out.push([bvCubic(a, [a[0], a[1] + s * 90], [b[0], b[1] - s * 90], b), col, p, k]); continue; }
    const b = L.pins[x]; if (!b) continue; const d = (b[1] - a[1]) * 0.55, up = b[1] < L.by + L.bh / 2 ? 0 : 1; out.push([up === Q.r ? bvCubic(a, [a[0], a[1] + d], [b[0], b[1] - d], b) : bvCubic(a, [a[0], a[1] + s * 60], [b[0], b[1] + (up ? 1 : -1) * 40 - s * 60], b), BV_WCOL[c++ % 8], p, k]);
  } } return out;
}
/* words on lines no wider than w, parted at spaces only */
function bvWrap(t, w, size) { const out = []; let l = ''; for (const q of String(t).split(' ')) { const n = l ? l + ' ' + q : q; if (l && ckWide(n, size) > w) { out.push(l); l = q; } else l = n; } if (l) out.push(l); return out; }
const bvShown = (p) => { const P = BV_PARTS[p.k]; return P.hi ? (P.rd === '%' ? Math.round(p.q) + '%' : Math.round(p.q) + '\u00a0' + P.rd) : ''; };
const bvSlide = (p, Q) => { const P = BV_PARTS[p.k], a = Q.x + 16, b = Q.x + Q.w - 16; return { a, b, y: Q.y + 70, x: a + (b - a) * (p.q - P.lo) / (P.hi - P.lo) }; };

function bvPartBase(g, p, Q, T) {
  const x = Q.cx, y = Q.y, ink = T.ink, legs = (to) => { for (const k in Q.t) { const t = Q.t[k]; g.line([[t[0], t[1]], [t[0], Q.r ? y : to]], { c: '#8D99AA', w: 3 }); } }, slab = (w, h, f, o) => g.line(bvBox(x - w / 2, y + (o || 0), w, h, 7), { f, z: 1, c: 'rgba(0,0,0,0.18)', w: 1 });
  switch (p.k) {
    case 'led': { const c = BV_COLS[p.c][0], s = Q.t.s, gg = Q.t.g; g.line([[s[0], y + 44], s], { c: '#8D99AA', w: 3 }); g.line([[gg[0], y + 44], gg], { c: '#8D99AA', w: 3 }); if (!p.x) { g.line(bvBox(gg[0] - 5, y + 52, 10, 26, 4), { f: '#E3C48C', z: 1, c: '#A98848', w: 1 }); [['#E8751A', 57], ['#E8751A', 63], ['#7A4A1E', 69]].forEach(([q, d]) => g.line([[gg[0] - 5, y + d], [gg[0] + 5, y + d]], { c: q, w: 2.6, cap: 'butt' })); }
      const d = []; for (let k = 0; k <= 12; k++) d.push([x - 17 * Math.cos(Math.PI * k / 12), y + 20 - 17 * Math.sin(Math.PI * k / 12)]); g.line(d.concat([[x + 17, y + 38], [x - 17, y + 38]]), { f: c, z: 1, al: p.c === 'w' ? 1 : 0.55 }); g.line(d.concat([[x + 17, y + 38], [x - 17, y + 38]]), { c: p.c === 'w' ? '#9AA7B8' : c, z: 1, w: 1.6 }); g.line(bvBox(x - 21, y + 37, 42, 8, 3), { f: c, z: 1, c: 'rgba(0,0,0,0.25)', w: 1 }); g.line([[x - 9, y + 12], [x - 10, y + 24]], { c: '#FFFFFF', w: 3, al: 0.7 }); break; }
    case 'btn': legs(y + 60); slab(52, 52, '#39424F', 12); for (const [a, b] of [[-20, 18], [20, 18], [-20, 58], [20, 58]]) g.circ(x + a, y + b, 2.4, { f: '#8D99AA' }); break;
    case 'pot': legs(y + 60); slab(62, 56, '#2E6FC2', 2); g.circ(x, y + 28, 22, { f: '#1E4E8C' }); break;
    case 'lgt': legs(y + 60); slab(50, 50, '#27384F', 4); g.circ(x, y + 28, 18, { f: '#F1D9A8', c: '#B98B3A', w: 1.6 }); g.line([[x - 11, y + 21], [x + 9, y + 21], [x + 9, y + 28], [x - 9, y + 28], [x - 9, y + 35], [x + 11, y + 35]], { c: '#B4462C', w: 2.6 }); break;
    case 'tmp': legs(y + 60); { const d = []; for (let k = 0; k <= 12; k++) d.push([x - 8 - 21 * Math.cos(Math.PI * k / 12), y + 28 - 22 * Math.sin(Math.PI * k / 12)]); g.line(d.concat([[x + 13, y + 52], [x - 29, y + 52]]), { f: '#2B313B', z: 1 }); g.text(x - 8, y + 42, 'TMP36', { c: '#DDE3EC', s: 10.5, al: 'middle' }); g.line(bvBox(x + 21, y + 4, 11, 44, 5.5), { f: '#FFFFFF', c: '#9AA7B8', w: 1.4, z: 1 }); g.circ(x + 26.5, y + 50, 7.5, { f: '#E2483D' }); } break;
    case 'soi': legs(y + 60); g.line([[x - 29, y + 24], [x + 29, y + 24], [x + 23, y + 58], [x - 23, y + 58]], { f: '#B4683C', z: 1 }); g.line(bvOval(x, y + 24, 29, 7), { f: '#6B4A32', z: 1 }); g.line([[x - 14, y + 26], [x - 18, y + 8]], { c: '#3E9E54', w: 3 }); g.line(bvOval(x - 23, y + 5, 7, 4), { f: '#3E9E54', z: 1 }); g.line(bvOval(x - 13, y + 3, 7, 4), { f: '#57B86A', z: 1 }); g.line(bvBox(x + 6, y - 2, 13, 16, 3), { f: '#2F4BB8', z: 1 }); g.line([[x + 9, y + 12], [x + 9, y + 26]], { c: '#C8D0DC', w: 3 }); g.line([[x + 16, y + 12], [x + 16, y + 26]], { c: '#C8D0DC', w: 3 }); break;
    case 'dst': legs(y + 60); slab(116, 55, '#1F6FB5', 4); for (const [k, m] of bvTerms(p)) if (Q.t[k]) g.text(Q.t[k][0], y + 56, m, { c: '#FFFFFF', s: 10, b: 1, al: 'middle' }); for (const s of [-30, 30]) { g.circ(x + s, y + 26, 18, { f: '#C5CDD8', c: '#8794A6', w: 1.6 }); g.circ(x + s, y + 26, 12, { f: '#4A5464' }); g.circ(x + s, y + 26, 5, { f: '#77839A' }); } break;
    case 'buz': legs(y + 56); g.circ(x, y + 32, 27, { f: '#222833' }); g.circ(x, y + 32, 27, { c: '#4A5464', w: 1.6 }); g.circ(x, y + 32, 5, { f: '#77839A' }); g.text(x - 15, y + 24, '+', { c: '#DDE3EC', s: 14, b: 1, al: 'middle' }); break;
    case 'srv': legs(y + 62); slab(70, 40, '#2F6FC4', 26); g.line(bvBox(x - 43, y + 34, 86, 9, 3), { f: '#255AA0', z: 1 }); g.circ(x - 14, y + 28, 15, { f: '#255AA0' }); break;
    case 'mot': legs(y + 62); if (!p.x) { slab(88, 22, '#1E7A56', 58); g.line(bvBox(x - 9, y + 62, 18, 14, 2), { f: '#20262F', z: 1 }); } g.line(bvBox(x - 14, y + 14, 46, 32, 6), { f: '#B9C2CE', c: '#8794A6', w: 1.2, z: 1 }); g.line([[x - 14, y + 30], [x - 26, y + 30]], { c: '#77839A', w: 4 }); g.line([[x + 6, y + 14], [x + 6, y + 46]], { c: '#9DA8B7', w: 1.4 }); if (!p.x) for (const s of [2, 20]) g.line([[x + s, y + 46], [x + s, y + 58]], { c: s === 2 ? T.red : T.gnd, w: 2.4 }); break;
    case 'pmp': legs(y + 62); if (!p.x) { slab(92, 24, '#20558F', 56); g.line(bvBox(x - 38, y + 59, 34, 17, 2), { f: '#5B9BE0', z: 1 }); } g.line([[x + 16, y + 24], [x + 34, y + 24], [x + 34, y + 10]], { c: '#A9C7E8', w: 8, cap: 'butt' }); g.line(bvBox(x - 34, y + 10, 52, 36, 9), { f: '#EEF2F7', c: '#8794A6', w: 1.4, z: 1 }); g.circ(x - 8, y + 28, 12, { f: '#D5E3F4', c: '#8794A6', w: 1.2 }); break;
    case 'lcd': legs(y + 70); slab(186, 74, '#1C6A4B', 2); g.line(bvBox(x - 86, y + 12, 172, 50, 4), { f: '#10271E', z: 1 }); g.line(bvBox(x - 82, y + 16, 164, 42, 3), { f: '#B7D94C', z: 1 }); for (let r = 0; r < 2; r++) for (let c = 0; c < 16; c++) g.line([[x - 79 + c * 9.9, y + 19 + r * 19], [x - 70.4 + c * 9.9, y + 19 + r * 19], [x - 70.4 + c * 9.9, y + 35.5 + r * 19], [x - 79 + c * 9.9, y + 35.5 + r * 19]], { f: '#A6C93F', z: 1 }); break;
    case 'pak': legs(y + 60); slab(84, 54, '#2B313B', 6); for (let k = 0; k < 4; k++) { const Y = y + 11 + k * 11.4, r = k % 2; g.line(bvBox(x - 36, Y, 72, 9.6, 3), { f: '#E9B63A', z: 1 }); g.line(bvBox(r ? x - 36 : x + 14, Y, 22, 9.6, 3), { f: '#4A3B12', z: 1 }); } g.text(x, y + 74, '6\u00a0V', { c: ink, s: 13, b: 1, al: 'middle', h: T.mat }); break;
  }
  for (const [k, m] of bvTerms(p)) { const t = Q.t[k]; g.circ(t[0], t[1], 6.5, { f: T.card, c: p.t[k] ? '#8D99AA' : T.red, w: 2 }); if (!p.t[k]) g.circ(t[0], t[1], 2.4, { f: T.red }); if (p.k === 'dst') continue; if (m.length < 3 && Object.keys(Q.t).length > 2 && p.k !== 'lcd') g.text(t[0] + 8.5, t[1] + 4, m, { c: T.soft, s: 11, b: 1, h: T.mat }); else if (m.length > 2 && p.k !== 'lcd') g.text(t[0], t[1] + (Q.r ? 20 : -11), m, { c: T.soft, s: 10, b: 1, al: 'middle', h: T.mat }); }
}
/* o: sel the chosen part or '#board', warn what is wrong (bvCheck), pick a terminal being joined [part, terminal] */
function bvBase(g, D, L, T, o) {
  o = o || {}; const B = BV_BOARDS[D.b], uno = D.b === 'uno', warn = {}; for (const x of o.warn || []) if (!warn[x.i]) warn[x.i] = x; const used = new Set(); for (const p of D.p) for (const k in p.t) used.add(bvReal(D.b, p.t[k]));
  /* rails, only where something is joined to them */
  const need = [0, 1].map((r) => ['VCC', 'GND'].map((x) => D.p.some((p) => p.r === r && Object.values(p.t).includes(x)))); [L.r0, L.r1].forEach((R, r) => R.forEach((y, j) => { if (!need[r][j]) return; const c = j ? T.gnd : T.red, X = L.sx + (j ? 11 : 0), pad = L.pad[j ? 'GND' : 'VCC']; g.line([[20, y], [X, y], [X, pad[1]], pad], { c, w: 3 }); g.text(12, y + 5, j ? '−' : '+', { c, s: 15, b: 1, al: 'middle' }); }));
  const bd = o.sel === '#board'; if (bd) g.line(bvBox(L.bx - 5, L.by - 5, L.bw + 10, L.bh + 10, 15), { c: T.v, w: 3, z: 1 });
  g.line(bvBox(L.bx, L.by, L.bw, L.bh, 11), { f: uno ? '#0B7C86' : '#2A3340', z: 1 }); const strip = (y, a, b) => g.line(bvBox(a, y, b - a, 17, 3), { f: '#171C24', z: 1 }), xs = (A) => A.map((n) => L.pins[n][0]); for (const A of [B.top, B.bot]) { const X = xs(A), y = L.pins[A[0]][1]; strip(y - 8.5, X[0] - 13, X[X.length - 1] + 13); const up = y < L.by + L.bh / 2; for (const n of A) { const q = L.pins[n], on = used.has(bvReal(D.b, n)), pw = uno && B.pwm.includes(n); g.circ(q[0], q[1], 4.4, { f: on ? '#F3C64E' : '#4C5768' }); g.text(q[0], q[1] + (up ? 21 : -13), (pw ? '~' : '') + n.replace(/^D/, ''), { c: '#FFFFFF', s: 11, al: 'middle', b: on ? 1 : 0 }); } }
  for (const k of ['VCC', 'GND']) { const q = L.pad[k]; g.circ(q[0], q[1], 5.4, { f: k === 'VCC' ? '#F0544A' : '#10151D', c: '#FFFFFF', w: 1.4 }); g.text(q[0] - 10, q[1] + 4.5, k === 'VCC' ? (uno ? '5V' : '3V') : 'GND', { c: '#FFFFFF', s: 11.5, b: 1, al: 'end' }); }
  if (uno) { const y = L.by + 40, x = L.bx; g.line(bvBox(x - 12, y - 7, 52, 34, 3), { f: '#C3CBD6', c: '#8794A6', w: 1.2, z: 1 }); g.line(bvBox(x + 262, y + 2, 118, 20, 2), { f: '#1B2028', z: 1 }); g.text(x + 52, y + 17, 'Arduino Uno', { c: '#FFFFFF', s: 17, b: 1 }); g.circ(L.pins.D13[0] + 62, L.by + 45, 0.1, { f: '#0B7C86' }); g.text(x + 184, y + 5, 'ON', { c: '#CDEFF2', s: 10, al: 'middle' }); g.text(x + 212, y + 5, 'L', { c: '#CDEFF2', s: 10, al: 'middle' }); }
  else { const x = L.bx + L.bw / 2 - 26, y = L.by + 32; g.line(bvBox(x - 104, y, 208, 72, 12), { f: '#10141B', c: '#E2483D', w: 1.6, z: 1 }); g.text(L.bx + 12, L.by + L.bh / 2 + 5, 'micro:bit', { c: '#FFFFFF', s: 13.5, b: 1 }); for (const [s, t] of [[-1, 'A'], [1, 'B']]) { g.line(bvBox(x + s * 72 - 17, y + 19, 34, 34, 6), { f: '#C3CBD6', z: 1 }); g.text(x + s * 97, y + 41, t, { c: '#FFFFFF', s: 13, b: 1, al: 'middle' }); } }
  for (const [w, c, p, k, rail] of bvWires(D, L, T)) { const on = o.pick && o.pick[0] === p.i && o.pick[1] === k; g.line(w, { c: T.mat, w: 7, cap: 'butt' }); g.line(w, { c, w: on ? 5 : 3.4 }); const e = w[w.length - 1]; g.circ(e[0], e[1], rail ? 4.4 : 3.6, { f: c }); }
  for (const p of D.p) { const Q = L.parts[p.i], x = warn[p.i]; if (o.sel === p.i || x) g.line(bvBox(Q.x + 1, Q.y - 6, Q.w - 2, Q.h + 10, 13), { f: x ? T.bad : T.v, al: 0.1, z: 1 }); if (o.sel === p.i) g.line(bvBox(Q.x + 1, Q.y - 6, Q.w - 2, Q.h + 10, 13), { c: x ? T.bad : T.v, w: 2.2, z: 1 }); bvPartBase(g, p, Q, T); }
  /* names, and at a part that is wired wrongly the sentence that says so */
  for (const p of D.p) { const Q = L.parts[p.i], x = warn[p.i], v = bvShown(p); if (!x) { const y = Q.r ? Q.cap : Q.y - 13; g.text(Q.cx, y, p.n + (v ? '  ' + v : ''), { c: T.ink, s: 14.5, b: 1, al: 'middle', h: T.mat }); continue; } const near = D.p.filter((q) => q.r === p.r && q !== p).map((q) => L.parts[q.i]), room = Math.min(260, 2 * Math.min(Q.cx - 6, L.w - 6 - Q.cx, ...near.map((q) => Math.abs(q.cx - Q.cx) - (warn[D.p.find((z) => L.parts[z.i] === q).i] ? Math.abs(q.cx - Q.cx) / 2 : q.w / 2 + 2))) - 4), W = bvWrap(x.s, Math.max(84, room), 13).slice(0, 3), y0 = Q.r ? Q.cap - 1 : Q.y - 12 - (W.length - 1) * 15; W.forEach((t, j) => g.text(Math.max(ckWide(t, 13) / 2 + 4, Math.min(L.w - 4 - ckWide(t, 13) / 2, Q.cx)), y0 + j * 15, t, { c: T.bad, s: 13, b: 1, al: 'middle', h: T.mat })); }
  if (warn[''] && !D.p.length) g.text(L.w / 2, 60, warn[''].s, { c: T.bad, s: 15, b: 1, al: 'middle' });
}
/* w: the run (bvRun) or null for a circuit at rest; down: what is held */
function bvLive(g, D, L, T, w, o) {
  o = o || {}; const down = o.down || {}, own = o.own || {}, uno = D.b === 'uno', B = BV_BOARDS[D.b];
  if (w) for (const x of bvPins(D.b)) { const z = w.pins[bvReal(D.b, x)], q = L.pins[x]; if (z && !w.gone && ((z.m === 'out' && z.v) || z.m === 'pwm' || z.m === 'srv')) { g.circ(q[0], q[1], 7.5, { f: T.hot, al: 0.35 }); g.circ(q[0], q[1], 4.4, { f: '#FFE27A' }); } }
  if (uno) { const on = w && !w.gone, l = w && !w.gone && w.pins.D13 && w.pins.D13.v && w.pins.D13.m !== 'in' && w.pins.D13.m !== 'up'; g.circ(L.bx + 184, L.by + 55, 4, { f: on ? '#6CF08C' : '#0A5A62' }); if (l) g.circ(L.bx + 212, L.by + 55, 9, { f: '#FFD23F', al: 0.35 }); g.circ(L.bx + 212, L.by + 55, 4, { f: l ? '#FFE27A' : '#0A5A62' }); }
  else { const s = w ? bvScreen(w) : o.still || '', x = L.bx + L.bw / 2 - 26, y = L.by + 38; for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) { const X = x - 28 + c * 14, Y = y + 2 + r * 14, on = s[r * 5 + c] === '1' && !(w && w.gone); if (on) g.circ(X, Y, 8.5, { f: '#FF4B3A', al: 0.3 }); g.line([[X - 2.6, Y - 4.4], [X + 2.6, Y - 4.4], [X + 2.6, Y + 4.4], [X - 2.6, Y + 4.4]], { f: on ? '#FF6A55' : '#39424F', z: 1 }); } for (const [k, sg] of [['a', -1], ['b', 1]]) g.circ(x + sg * 72, L.by + 68, own[k] ? 9.5 : 11.5, { f: own[k] ? T.hot : '#20262F' }); }
  for (const p of D.p) {
    const Q = L.parts[p.i], x = Q.cx, y = Q.y, i = w && !w.gone ? w.led[p.i] || 0 : 0;
    if (BV_PARTS[p.k].hi) { const s = bvSlide(p, Q); g.line([[s.a, s.y], [s.b, s.y]], { c: T.line, w: 6 }); g.line([[s.a, s.y], [s.x, s.y]], { c: T.v, w: 6 }); g.circ(s.x, s.y, 9, { f: T.card, c: T.v, w: 2.6 }); }
    switch (p.k) {
      case 'led': { const b = bvGlow(i), c = BV_COLS[p.c][0], C = p.c === 'w' ? '#FFF3C4' : c; if (b < 0.02) break; for (const [r, a] of [[46, 0.1], [35, 0.16], [26, 0.26]]) g.circ(x, y + 22, 17 + (r - 17) * (0.4 + 0.6 * b), { f: p.c === 'w' ? '#FFD65A' : c, al: a * (0.35 + 0.65 * b) }); const d = []; for (let k = 0; k <= 12; k++) d.push([x - 17 * Math.cos(Math.PI * k / 12), y + 20 - 17 * Math.sin(Math.PI * k / 12)]); g.line(d.concat([[x + 17, y + 38], [x - 17, y + 38]]), { f: C, z: 1, al: 0.3 + 0.7 * b }); g.circ(x, y + 20, 8, { f: '#FFFFFF', al: 0.75 * b }); break; }
      case 'btn': g.circ(x, y + 38, down[p.i] ? 13 : 16, { f: down[p.i] ? '#B3261E' : '#E2483D', c: 'rgba(0,0,0,0.3)', w: 1.4 }); if (!down[p.i]) g.circ(x - 4, y + 33, 4.5, { f: '#FFFFFF', al: 0.35 }); break;
      case 'pot': { const a = (-225 + 270 * p.q / 100) * Math.PI / 180; g.circ(x, y + 28, 15, { f: '#E9EEF5', c: '#8794A6', w: 1.4 }); g.line([[x + 3 * Math.cos(a), y + 28 + 3 * Math.sin(a)], [x + 14 * Math.cos(a), y + 28 + 14 * Math.sin(a)]], { c: '#E2483D', w: 3.4 }); break; }
      case 'lgt': { const f = p.q / 100; g.circ(x, y + 28, 18, { f: '#1B2330', al: 0.62 * (1 - f) }); for (let k = 0; k < 8 && f > 0.15; k++) { const a = k * 0.7854; g.line([[x + 23 * Math.cos(a), y + 28 + 23 * Math.sin(a)], [x + (23 + 9 * f) * Math.cos(a), y + 28 + (23 + 9 * f) * Math.sin(a)]], { c: '#F2B01E', w: 2.6, al: f }); } break; }
      case 'tmp': { const f = Math.max(0, Math.min(1, p.q / 60)); g.line([[x + 26.5, y + 47], [x + 26.5, y + 44 - 34 * f]], { c: '#E2483D', w: 5 }); break; }
      case 'soi': g.line(bvOval(x, y + 24, 27, 6), { f: '#2F6FC4', z: 1, al: 0.75 * Math.pow(p.q / 100, 1.3) }); break;
      case 'buz': { const f = w && !w.gone && w.tone[p.n]; if (!f && !(i > 2e-4)) break; for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const q = []; for (let j = -3; j <= 3; j++) q.push([x + s * (30 + k * 7) * Math.cos(j * 0.14), y + 32 + (30 + k * 7) * Math.sin(j * 0.14)]); g.line(q, { c: T.v, w: 2.4, al: 0.9 - 0.25 * k }); } break; }
      case 'srv': { const a = ((w ? w.ang[p.i] : 90) - 180) * Math.PI / 180, X = x - 14, Y = y + 28, n = [-Math.sin(a), Math.cos(a)], e = [X + 34 * Math.cos(a), Y + 34 * Math.sin(a)]; g.line([[X + 7 * n[0], Y + 7 * n[1]], [e[0] + 3.5 * n[0], e[1] + 3.5 * n[1]], [e[0] - 3.5 * n[0], e[1] - 3.5 * n[1]], [X - 7 * n[0], Y - 7 * n[1]]], { f: '#FFFFFF', c: '#5C6777', w: 1.4, z: 1 }); g.circ(X, Y, 8, { f: '#FFFFFF', c: '#5C6777', w: 1.4 }); g.circ(X, Y, 2.4, { f: '#5C6777' }); if (w && w.want[p.i] != null) g.text(x + 24, y + 58, Math.round(w.ang[p.i]) + '°', { c: '#FFFFFF', s: 13, b: 1, al: 'middle' }); break; }
      case 'mot': { const s = (w && w.spin[p.i]) || { v: 0, a: 0.5 }, X = x - 28, Y = y + 30, fast = Math.min(1, s.v); if (fast > 0.35) g.line(bvOval(X, Y, 9, 29), { f: '#5B9BE0', al: 0.22 * fast, z: 1 }); for (let k = 0; k < 3; k++) { const a = s.a + k * 2.0944, c = Math.cos(a), h = Math.sin(a); g.line([[X, Y], [X + 6 * c - 5, Y + 28 * h - 3], [X + 6 * c + 5, Y + 28 * h + 3]], { f: k ? '#5B9BE0' : '#2F6FC4', z: 1, al: 1 - 0.45 * fast }); } g.circ(X, Y, 5, { f: '#1E4E8C' }); break; }
      case 'pmp': { const s = (w && w.spin[p.i]) || { v: 0, a: 0 }, a = s.a; g.line([[x - 8 - 9 * Math.cos(a), y + 28 - 9 * Math.sin(a)], [x - 8 + 9 * Math.cos(a), y + 28 + 9 * Math.sin(a)]], { c: '#2F6FC4', w: 4 }); if (s.v > 0.1) for (let k = 0; k < 4; k++) { const f = ((s.a / 6.2832 * 3 + k / 4) % 1); g.circ(x + 34 + 11 * f, y + 8 - 12 * f + 34 * f * f, 3.6, { f: '#3E82F0', al: 0.95 - 0.5 * f }); } if (!p.x) g.circ(x + 34, y + 68, 4, { f: w && !w.gone && bvNow(w)[0][1].on[p.i] ? '#FF5B4A' : '#12365E' }); break; }
      case 'lcd': { const R = w ? w.lcd : o.lcd || ['', '']; for (let r = 0; r < 2; r++) for (let c = 0; c < R[r].length && c < 16; c++) if (R[r][c] !== ' ') g.text(x - 74.7 + c * 9.9, y + 32.5 + r * 19, /[\x20-\x7e]/.test(R[r][c]) ? R[r][c] : '?', { c: '#17240C', s: 14.5, b: 1, al: 'middle' }); break; }
    }
  }
}
/* the same pen moved and made smaller: for the still picture */
const bvMoved = (g, dx, dy, k) => { const M = (p) => [p[0] * k + dx, p[1] * k + dy], O = (o) => Object.assign({}, o, o.w ? { w: Math.round(o.w * k * 100) / 100 } : {}, o.s ? { s: Math.round(o.s * k * 10) / 10 } : {}); return { line: (p, o) => g.line(p.map(M), O(o)), circ: (x, y, r, o) => { const q = M([x, y]); g.circ(q[0], q[1], r * k, O(o)); }, text: (x, y, s, o) => { const q = M([x, y]); g.text(q[0], q[1], s, O(o)); } }; };
const bvHeight = (D) => { const L = bvLay(D); return Math.round(BV_TOP + L.h + 8) + BV_FOOT; };
/* the picture that stands for the box everywhere else: the board, the wiring and the program */
function bvStill(D, dark) {
  const T = Object.assign(bvTheme(dark), typeof curBg === 'function' ? { mat: bgHex(curBg()) } : {}), g = ckPenSvg(), L = bvLay(D), H = bvHeight(D), P = bvParse(D.code, D); let w = null; try { if (!P.err) { w = bvRun(D, 1); for (let i = 0; i < 12; i++) bvStep(w, 1 / 30); } } catch (e) { w = null; }
  g.text(20, 35, D.t || BV_BOARDS[D.b].n, { c: T.ink, s: 19, b: 1 });
  const m = bvMoved(g, 10 + L.ox, BV_TOP + L.oy, L.k); bvBase(m, D, L, T, { warn: bvCheck(D, P) }); bvLive(m, D, L, T, w, {});
  const lines = D.code.split('\n'), X = BV_SW + 28, n = Math.floor((H - BV_TOP - 24) / 22); lines.slice(0, n).forEach((t, j) => { const ind = /^ */.exec(t)[0].length, s = t.trim(), wd = /^\S*/.exec(s)[0], key = BV_KEY.has(wd.toLowerCase()), fit = (x) => (ckWide(x, 15) > BV_W - X - ind * 9 - 14 ? x.slice(0, Math.floor((BV_W - X - ind * 9 - 20) / 8.6)) + '...' : x), z = j === n - 1 && lines.length > n ? '...' : fit(s); if (z) g.text(X + ind * 9, BV_TOP + 22 + j * 22, z, { c: s[0] === '#' ? T.soft : key ? T.v : T.ink, s: 15, b: key ? 1 : 0 }); });
  return { b: [0, 0, BV_W, H], svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + BV_W + ' ' + H + '">' + g.out.join('') + '</svg>' };
}

/* ---------- a board that is programmed: one list of small commands (task 9.15, owner 25 Dec 2026, part "maker", after brddraw.js) ----------
   A finger, the pen, a spoken order, the companion and AI all end in the same commands on the design. mkrOps is what the others see:
   things (what can be meant), read (a plain order in Thai or English, on the device; talk gives null), clean (strict), run (pure).
   A place is [x, y] on the still picture of the box, 960 wide: a part has a slot above or below the board, so a place chooses the nearest slot */
const BV_SAY = {
  led: 'หลอดไฟ แอลอีดี ไฟ led light', btn: 'ปุ่มกด ปุ่ม สวิตช์ button switch', pot: 'ตัวต้านทานปรับค่า ลูกบิด potentiometer knob', lgt: 'เซนเซอร์แสง แอลดีอาร์ light sensor|ldr', tmp: 'เซนเซอร์อุณหภูมิ เทอร์โมมิเตอร์ temperature sensor|tmp36|thermometer', dst: 'เซนเซอร์ระยะทาง เซนเซอร์ระยะ อัลตราโซนิก distance sensor|ultrasonic sensor|ultrasonic', soi: 'เซนเซอร์ความชื้นดิน เซนเซอร์ความชื้น soil sensor|moisture sensor', buz: 'ลำโพงเปียโซ ลำโพง บัซเซอร์ buzzer speaker', srv: 'เซอร์โวมอเตอร์ เซอร์โว servo', mot: 'มอเตอร์ พัดลม motor fan', pmp: 'ปั๊มน้ำเล็ก ปั๊มน้ำ ปั๊ม water pump|pump', lcd: 'จอตัวอักษร จอแสดงผล จอ lcd display', pak: 'รางถ่าน แบตเตอรี่ ถ่าน battery pack|battery'
};
/* names of two English words are kept together by | : the list is split at a space only before a Thai word or a single one */
const bvSayWords = (k) => { const out = []; for (const t of BV_SAY[k].split('|')) { if (/[ก-๙]/.test(t)) { const L = t.split(' '), j = L.findIndex((w) => !/[ก-๙]/.test(w)); if (j < 0) out.push(...L); else { out.push(...L.slice(0, j)); if (BV_SAY[k].includes('|') && L.length - j > 1) out.push(L.slice(j).join(' ')); else out.push(...L.slice(j)); } } else out.push(t); } return out; };
const BV_HUE = { r: 'แดง red', y: 'เหลือง yellow', g: 'เขียว green', b: 'น้ำเงิน ฟ้า blue', w: 'ขาว white' };
const bvFindPart = (D, x) => { x = String(x == null ? '' : x).slice(0, 20); return D.p.find((p) => p.i === x) || D.p.find((p) => p.n === x.toUpperCase()); };
/* a pin as it is said or written: '13', 'D13', 'A0', 'P1', 'GND', '5V'; null when this board has none such */
function bvPinOf(D, x) { x = String(x == null ? '' : x).trim().toUpperCase().slice(0, 12); if (/^(GND|G)$/.test(x)) return 'GND'; if (/^(VCC|5V|3V|3\.3V|\+)$/.test(x)) return 'VCC'; if (/^\d{1,2}$/.test(x)) x = (D.b === 'uno' ? 'D' : 'P') + +x; return bvPins(D.b).includes(x) ? x : null; }
/* a part put where a point is: above or below the board, before the first part that stands further right */
function bvPlace(D, p, x, y) { const L = bvLay(D), px = (x - 10 - L.ox) / L.k, py = (y - BV_TOP - L.oy) / L.k, r = py > L.by + L.bh / 2 ? 1 : 0; D.p = D.p.filter((q) => q !== p); p.r = r; const at = D.p.findIndex((q) => q.r === r && L.parts[q.i] && L.parts[q.i].cx > px); if (at < 0) D.p.push(p); else D.p.splice(at, 0, p); }
const bvPt = (a) => Array.isArray(a) && a.length === 2 && a.every((v) => typeof v === 'number' && isFinite(v) && Math.abs(v) < 5000);
/* one command on D; what is wrong with it, or '' when it is done */
function bvOne(D, o) {
  const p = o.id == null ? null : bvFindPart(D, o.id), need = tr('ไม่มีอุปกรณ์นี้ในวงจร', 'No such part in the circuit'), L = D.code ? D.code.split('\n') : [], ln = Number.isInteger(o.at) && o.at >= 1 ? o.at : 0, txt = (v) => typeof v === 'string' && v.length <= BV_CODE;
  switch (o.op) {
    case 'board': if (!Object.prototype.hasOwnProperty.call(BV_BOARDS, o.b)) return tr('ไม่มีบอร์ดนี้', 'No such board'); bvBoard(D, o.b); return '';
    case 'add': {
      if (typeof o.k !== 'string' || !Object.prototype.hasOwnProperty.call(BV_PARTS, o.k)) return tr('ไม่มีอุปกรณ์ชนิดนี้', 'No such kind of part'); let to = null; if (o.pin != null) { to = bvPinOf(D, o.pin); if (!to || to === 'GND' || to === 'VCC') return tr('บอร์ดนี้ไม่มีขานี้', 'This board has no such pin'); } if (o.at != null && !bvPt(o.at)) return tr('ตำแหน่งใช้ไม่ได้', 'Not a place');
      const q = bvAdd(D, o.k); if (!q) return tr('อุปกรณ์เต็มบอร์ดแล้ว', 'The board is full'); if (to && bvSig(q)) q.t[bvSig(q)] = to; if (o.c != null && q.k === 'led' && Object.prototype.hasOwnProperty.call(BV_COLS, o.c)) q.c = o.c; if (o.at) bvPlace(D, q, o.at[0], o.at[1]); return '';
    }
    case 'remove': if (!p) return need; bvDrop(D, p.i); return ''; case 'rewire': if (!p) return need; bvWire(D, p); return ''; case 'move': if (!p) return need; if (!bvPt(o.at)) return tr('ตำแหน่งใช้ไม่ได้', 'Not a place'); bvPlace(D, p, o.at[0], o.at[1]); return '';
    case 'wire': {
      if (!p) return need; const T = bvTerms(p).map((x) => x[0]), t = o.t == null ? bvSig(p) : o.t; if (!T.includes(t)) return tr('อุปกรณ์นี้ไม่มีขานี้', 'The part has no such terminal'); if (o.to === '') { delete p.t[t]; return ''; }
      const m = /^(\w{1,12})\.(\w{1,3})$/.exec(typeof o.to === 'string' ? o.to : ''), q = m && bvFindPart(D, m[1]), to = q && q !== p && bvTerms(q).some((x) => x[0] === m[2]) ? q.i + '.' + m[2] : bvPinOf(D, o.to); if (!to) return tr('บอร์ดนี้ไม่มีขานี้', 'This board has no such pin'); p.t[t] = to; return '';
    }
    case 'set': { if (!p) return need; let n = 0; const P = BV_PARTS[p.k]; if (typeof o.q === 'number' && isFinite(o.q) && P.hi && o.q >= P.lo && o.q <= P.hi) { p.q = o.q; n++; } if (o.c != null && p.k === 'led' && Object.prototype.hasOwnProperty.call(BV_COLS, o.c)) { p.c = o.c; n++; } if ((o.bare === true || o.bare === false) && (p.k === 'led' || P.t1)) { bvBare(D, p, o.bare); n++; } return n ? '' : tr('ค่านี้ตั้งกับอุปกรณ์นี้ไม่ได้', 'This cannot be set on the part'); }
    case 'env': { const R = { l: [0, 100], c: [-10, 60], x: [-90, 90], y: [-90, 90] }; let n = 0; for (const k in R) if (typeof o[k] === 'number' && o[k] >= R[k][0] && o[k] <= R[k][1]) { D.env[k] = o[k]; n++; } return n ? '' : tr('ค่านี้ตั้งไม่ได้', 'This cannot be set'); }
    case 'title': if (!txt(o.t)) return tr('ชื่อใช้ไม่ได้', 'Not a name'); D.t = o.t; return '';
    case 'code': if (!txt(o.text)) return tr('โปรแกรมใช้ไม่ได้', 'Not a program'); D.code = o.text; return '';
    case 'insert': if (!txt(o.text) || !ln || ln > L.length + 1) return tr('ไม่มีบรรทัดนี้', 'No such line'); L.splice(ln - 1, 0, ...o.text.split('\n')); D.code = L.join('\n'); return '';
    case 'change': if (!txt(o.text) || !ln || ln > L.length) return tr('ไม่มีบรรทัดนี้', 'No such line'); L.splice(ln - 1, 1, ...o.text.split('\n')); D.code = L.join('\n'); return '';
    case 'cut': { const n = o.n == null ? 1 : o.n; if (!ln || ln > L.length || !Number.isInteger(n) || n < 1) return tr('ไม่มีบรรทัดนี้', 'No such line'); L.splice(ln - 1, n); D.code = L.join('\n'); return ''; }
    case 'play': case 'stop': return ''; default: return tr('ไม่รู้จักคำสั่งนี้', 'Unknown command');
  }
}
/* the terminal that a signal pin belongs to */
const bvSig = (p) => (p.k === 'dst' ? 'tr' : p.k === 'lcd' ? 'da' : p.k === 'pak' ? null : 's');
const BV_OPK = { board: ['b'], add: ['k', 'pin', 'c', 'at'], remove: ['id'], rewire: ['id'], move: ['id', 'at'], wire: ['id', 't', 'to'], set: ['id', 'q', 'c', 'bare'], env: ['l', 'c', 'x', 'y'], title: ['t'], code: ['text'], insert: ['at', 'text'], change: ['at', 'text'], cut: ['at', 'n'], play: [], stop: [] }, BV_CODY = ['code', 'insert', 'change', 'cut'];
function bvOpsClean(ops, it) {
  const D = bvClean(it && it.maker), out = [], why = [], was = !bvParse(D.code, D).err, go = (L, skip) => { const E = bvClean(JSON.parse(JSON.stringify(D))); out.length = 0; for (const o of L) { if (skip && BV_CODY.includes(o.op)) continue; const keep = JSON.stringify(E), e = bvOne(E, o); if (e) { if (!skip) why.push(e); const B = JSON.parse(keep); for (const k of Object.keys(E)) delete E[k]; Object.assign(E, B); } else out.push(o); } return E; };
  const L = []; for (const o of (Array.isArray(ops) ? ops : []).slice(0, 40)) { if (!o || typeof o !== 'object' || typeof o.op !== 'string' || !Object.prototype.hasOwnProperty.call(BV_OPK, o.op)) { why.push(tr('ไม่รู้จักคำสั่งนี้', 'Unknown command')); continue; } const q = { op: o.op }; for (const k of BV_OPK[o.op]) if (o[k] !== undefined) q[k] = Array.isArray(o[k]) ? o[k].slice(0, 2) : o[k]; L.push(q); }
  const E = go(L); /* lines that leave a program that cannot be read are not put in */
  if (was && out.some((o) => BV_CODY.includes(o.op))) { const e = bvParse(E.code, E).err; if (e || E.code.length > BV_CODE) { why.push(e ? tr('โปรแกรมบรรทัด ', 'Program, line ') + (e.ln + 1) + ' ' + e.m : tr('โปรแกรมยาวเกินไป', 'The program is too long')); go(L, true); } } return { ops: out.slice(), why };
}
function bvOpsRun(it, ops) { const D = bvClean(it && it.maker), was = bvParse(D.code, D).err; let act = ''; for (const o of bvOpsClean(ops, it).ops) { bvOne(D, o); if (o.op === 'play' || o.op === 'stop') act = o.op; } const data = bvClean(D), e = !was && bvParse(data.code, data).err; /* a part is gone that the program still names */ return { data, svg: bvStill(data, typeof darkBg === 'function' ? darkBg(curBg()) : false).svg, said: e ? tr('โปรแกรมบรรทัด ', 'Program, line ') + (e.ln + 1) + ' ' + e.m : '', act }; }
function bvThings(it) {
  const D = bvClean(it && it.maker), L = bvLay(D), at = (x, y) => [Math.round(10 + L.ox + x * L.k), Math.round(BV_TOP + L.oy + y * L.k)], B = BV_BOARDS[D.b]; const out = [{ id: 'board', name: B.n, words: ['บอร์ด', 'board', B.n], at: at(L.bx + L.bw / 2, L.by + L.bh / 2), w: Math.round(L.bw * L.k), h: Math.round(L.bh * L.k), note: 'board ' + D.b + ', pins ' + bvPins(D.b).join(' ') }];
  for (const p of D.p) { const Q = L.parts[p.i]; out.push({ id: p.i, name: bvPartName(p.k) + ' ' + p.n, words: [p.n].concat(bvSayWords(p.k)), kind: p.k, at: at(Q.cx, Q.y + 40), w: Math.round(Q.w * L.k), h: Math.round(Q.h * L.k), note: p.n + ' wires ' + bvTerms(p).map(([k]) => k + '=' + (p.t[k] || '-')).join(' ') + (p.q != null ? ' value ' + p.q + ' ' + BV_PARTS[p.k].rd : '') + (p.k === 'led' ? ' colour ' + p.c : '') + (p.x ? ' bare' : '') }); }
  out.push({ id: 'code', name: tr('โปรแกรม', 'Program'), words: ['โปรแกรม', 'โค้ด', 'program', 'code'], at: [BV_SW + 180, 200], w: 320, h: 400, note: D.code.split('\n').map((l, i) => i + 1 + ': ' + l).join('\n') }); return out;
}

/* ---------- a plain order ---------- the whole sentence has to be the order; everything else is talk */
const BV_NUM = { 'ศูนย์': 0, 'หนึ่ง': 1, 'สอง': 2, 'สาม': 3, 'สี่': 4, 'ห้า': 5, 'หก': 6, 'เจ็ด': 7, 'แปด': 8, 'เก้า': 9, 'สิบเอ็ด': 11, 'สิบสอง': 12, 'สิบสาม': 13, 'สิบสี่': 14, 'สิบห้า': 15, 'สิบหก': 16, 'สิบ': 10 };
const bvEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), bvOr = (L) => L.slice().sort((a, b) => b.length - a.length).map(bvEsc).join('|');
function bvSayRe() {
  if (bvSayRe.r) return bvSayRe.r; const all = []; for (const k of BV_ORDER) for (const w of bvSayWords(k)) all.push([w, k]); const hue = []; for (const c in BV_HUE) for (const w of BV_HUE[c].split(' ')) hue.push([w, c]); const kind = new Map(all), hues = new Map(hue), pre = new Map(BV_ORDER.map((k) => [BV_PARTS[k].p.toLowerCase(), k]));
  /* a part: its name (LED1), or a word for it, a colour and a number; one or two ways to say the same thing stand in a row (ไฟ LED) */
  const W = '(?:the |an? )?(?:(' + bvOr(hue.map((x) => x[0]).filter((w) => /^[a-z]/.test(w))) + ') )?(?:(' + bvOr([...pre.keys()]) + ')(\\d{1,2})|(?:ไฟ ?(?=led))?(' + bvOr(all.map((x) => x[0])) + '))(?: ?สี ?(' + bvOr(hue.map((x) => x[0]).filter((w) => /[ก-๙]/.test(w))) + '))?(?: ?(?:ดวงที่|ตัวที่|อันที่|หมายเลข)? ?(\\d{1,2}))?(?: ?(?:ตัวนี้|ดวงนี้|อันนี้|นี้))?', PIN = '((?:d|a|p) ?\\d{1,2}|\\d{1,2}|gnd|กราวด์|5 ?v|3 ?v)', PRE = ' ?(?:ไปที่|ไป|เข้ากับ|เข้าที่|เข้า|กับ|ที่|ลงที่| to | on | at | into )? ?(?:ขา|พิน|pin)? ?';
  const S = (x) => new RegExp('^' + x + '$'), DUR = '(?:(ครึ่งวินาที|half a second|half second)|(\\d+(?:\\.\\d+)?) ?(วินาที|มิลลิวินาที|seconds?|ms|milliseconds?))';
  return (bvSayRe.r = { kind, hues, pre, play: S('(?:เล่น|รัน|เริ่ม|เริ่มเล่น|เริ่มทำงาน|play|run|start)(?: ?(?:โปรแกรม|วงจร|โค้ด|it|the program|the circuit))?'), stop: S('(?:หยุด|หยุดเล่น|หยุดทำงาน|หยุดรัน|stop)(?: ?(?:โปรแกรม|วงจร|it|the program|the circuit))?'),
    board: S('(?:เปลี่ยนบอร์ดเป็น|เปลี่ยนไปใช้|เปลี่ยนเป็น|ใช้บอร์ด|ใช้|สลับเป็น|change the board to|change to|switch to|use)(?: the| an?)? ?(?:บอร์ด ?)?(?:(micro ?:? ?bit|ไมโครบิต|ไมโคร ?บิต)|(arduino uno|arduino|uno|อาร์ดูโน อูโน|อาร์ดูโน|อาดูโน่|อูโน))'),
    add: S('(?:เพิ่ม|ใส่|วาง|ขอ|add|put) ?' + W + '(?: ?(?:อีก)?(?:หนึ่ง|1)? ?(?:ดวง|ตัว|อัน|ชิ้น|จอ)?)(?:' + PRE + PIN + ')?'), wire: S('(?:ต่อสาย|ต่อ|ย้าย|เสียบ|connect|wire|move) ?' + W + PRE + PIN), gone: S('(?:(?:ลบ|ถอด|remove|delete|take away) ?' + W + '(?: ?ออก| ?ทิ้ง)?|เอา ?' + W + ' ?ออก)'),
    res: S('(?:(ใส่|ต่อ|เพิ่ม|add|put)|(ถอด|เอา|ลบ|remove)) ?(?:the |a )?(?:ตัวต้านทาน|resistor)(?: ?ออก)?(?:(?: ?ให้ ?(?:กับ ?)?| ?ของ ?| to | from )' + W + ')?(?: ?ออก)?'), hue: S('(?:เปลี่ยน|ทำให้|ทำ|ให้|make|turn|change) ?' + W + ' ?(?:เป็น|to )? ?(?:สี ?)?(' + bvOr(hue.map((x) => x[0])) + ')'), blink: S('(?:ทำให้|ให้|สั่งให้|make)? ?' + W + ' ?(?:กะพริบ|กระพริบ|blink)(?: ?(?:ทุก ๆ|ทุกๆ|ทุก|ครั้งละ|every)? ?' + DUR + ')?'),
    press: S('(?:ให้ ?)?(?:' + W + ' ?(?:ติด|สว่าง) ?(?:เมื่อ|ตอน) ?กดปุ่ม|กดปุ่มแล้ว(?:ให้)? ?' + W + ' ?(?:ติด|สว่าง))'), val: S('(?:ตั้ง|ปรับ|ให้|ตั้งค่า|set) ?' + W + ' ?(?:เป็น|ไปที่|to )? ?(-?\\d+(?:\\.\\d+)?) ?(?:%|เปอร์เซ็นต์|องศา|เซนติเมตร|cm|°c)?') });
}
function bvOpsRead(text, it, sel) {
  let t = String(text == null ? '' : text).toLowerCase().replace(/[๐-๙]/g, (c) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(c)).replace(/[“”"'!.,](?!\d)/g, ' ').replace(/กระพริบ/g, 'กะพริบ').replace(/\s+/g, ' ').trim(); if (!t || t.length > 90) return null;
  t = t.replace(/^(?:ช่วย|รบกวน|please )\s*/, ''); for (let i = 0; i < 4; i++) t = t.replace(/\s*(?:หน่อยได้ไหม|หน่อยได้มั้ย|ให้หน่อย|หน่อย|นะ|ครับ|ค่ะ|คะ|จ้า|ด้วย|ให้ที|เลย| please)$/, '').replace(/([^า])ที$/, '$1'); for (const w of Object.keys(BV_NUM).sort((a, b) => b.length - a.length)) t = t.replace(new RegExp('(ขา|พิน|ที่|ทุก|เป็น) ?' + w + '(?=$| |วินาที)'), (_, a) => a + ' ' + BV_NUM[w]); t = t.replace(/ทุกวินาที$/, 'ทุก 1 วินาที').trim();
  const R = bvSayRe(), D = bvClean(it && it.maker), ok = (ops, sure) => ({ ops, sure: sure !== false }); let m; if (R.play.test(t)) return ok([{ op: 'play' }]); if (R.stop.test(t)) return ok([{ op: 'stop' }]);
  if ((m = R.board.exec(t))) return ok([{ op: 'board', b: m[1] ? 'mbit' : 'uno' }]);
  /* g: where the six groups of a part begin. { k, c, l } with l the parts that fit */
  const part = (m, g) => { const k = m[g + 1] ? R.pre.get(m[g + 1]) : R.kind.get(m[g + 3]), c = R.hues.get(m[g] || m[g + 4]) || null, n = m[g + 2] || m[g + 5]; if (!k) return null; let l = D.p.filter((p) => p.k === k); if (n) l = l.filter((p) => p.n === BV_PARTS[k].p + +n); else { const s = l.find((p) => p.i === sel || p.n === sel); if (c && l.some((p) => p.c === c)) l = l.filter((p) => p.c === c); if (s && l.includes(s)) l = [s]; } return { k, c, n, l }; };
  const ask = (P) => ({ ops: [], sure: false, ask: P.l.map((p) => p.i) }), pin = (x) => (/กราวด์/.test(x) ? 'GND' : x.replace(/ /g, '').toUpperCase());
  if ((m = R.res.exec(t))) { const P = m[6] || m[3] || m[4] ? part(m, 3) : { k: 'led', l: D.p.filter((p) => p.k === 'led') }; if (!P || P.k !== 'led' || !P.l.length) return null; const on = !!m[1], l = P.l.filter((p) => !!p.x === on), s = l.find((p) => p.i === sel); if (l.length > 1 && !s) return ask({ l }); return l.length ? ok([{ op: 'set', id: (s || l[0]).i, bare: !on }]) : null; }
  if ((m = R.add.exec(t))) { const P = part(m, 1); if (!P) return null; const o = { op: 'add', k: P.k }; if (P.c && P.k === 'led') o.c = P.c; const x = m[7] || (!m[2] && m[6]); if (m[7]) o.pin = pin(x); return ok([o]); }
  if ((m = R.wire.exec(t))) { const P = part(m, 1); if (!P) return null; if (!P.l.length) return P.n ? null : ok([{ op: 'add', k: P.k, pin: pin(m[7]) }]); return P.l.length > 1 ? ask(P) : ok([{ op: 'wire', id: P.l[0].i, to: pin(m[7]) }]); }
  if ((m = R.gone.exec(t))) { const P = part(m, m[2] || m[4] ? 1 : 7); if (!P || !P.l.length) return null; return P.l.length > 1 ? ask(P) : ok([{ op: 'remove', id: P.l[0].i }]); }
  /* a light that blinks, a light by a button: the program for it. One that is there already is only replaced after a question */
  const mine = (f) => { const P = bvParse(D.code, D); return !D.code.trim() || (!P.err && !P.body.filter((s) => s.k !== 'note').length) || f; }, lit = (P) => { const pre = [], n = P.l.length ? P.l[0].n : BV_PARTS.led.p + bvFreeNo(D, 'led'); if (!P.l.length) pre.push(Object.assign({ op: 'add', k: 'led' }, P.c ? { c: P.c } : {})); return [pre, n]; };
  if ((m = R.blink.exec(t))) { const P = part(m, 1); if (!P || P.k !== 'led' || (P.n && !P.l.length)) return null; if (P.l.length > 1) return ask(P); const s = m[7] ? 0.5 : m[8] ? +m[8] * (/^(ม|ms|milli)/.test(m[9]) ? 0.001 : 1) : 0.5; if (!(s >= 0.02 && s <= 60)) return null; const [pre, n] = lit(P); return ok(pre.concat([{ op: 'code', text: 'forever\n  on ' + n + '\n  wait ' + bvNum(s) + '\n  off ' + n + '\n  wait ' + bvNum(s) }]), mine(/^forever\n  on (\w+)\n  wait [\d.]+\n  off \1\n  wait [\d.]+$/.test(D.code))); }
  if ((m = R.press.exec(t))) { const P = part(m, m[2] || m[4] ? 1 : 7); if (!P || P.k !== 'led') return null; if (P.l.length > 1) return ask(P); const [pre, n] = lit(P), b = D.p.filter((p) => p.k === 'btn'); if (!b.length) pre.push({ op: 'add', k: 'btn' }); const bn = b.length ? b[0].n : BV_PARTS.btn.p + 1; return ok(pre.concat([{ op: 'code', text: 'forever\n  if ' + bn + '\n    on ' + n + '\n  else\n    off ' + n }]), mine(false)); }
  if ((m = R.hue.exec(t))) { const P = part(m, 1); if (!P || P.k !== 'led' || !P.l.length) return null; return P.l.length > 1 ? ask(P) : ok([{ op: 'set', id: P.l[0].i, c: R.hues.get(m[7]) }]); }
  if ((m = R.val.exec(t))) { const P = part(m, 1); if (!P || !BV_PARTS[P.k].hi || !P.l.length) return null; return P.l.length > 1 ? ask(P) : ok([{ op: 'set', id: P.l[0].i, q: +m[7] }]); }
  return null;
}
const bvFreeNo = (D, k) => { let j = 1; while (D.p.some((q) => q.n === BV_PARTS[k].p + j)) j++; return j; };
const mkrOps = {
  field: 'maker', name: (it) => { const D = bvClean(it && it.maker); return D.t || BV_BOARDS[D.b].n; }, things: bvThings, read: bvOpsRead, clean: bvOpsClean, run: bvOpsRun,
  /* what is not data: the program starts or stops on the box itself. run says it in act */
  act: (it, what) => { const r = it && typeof BVR !== 'undefined' && BVR.get(it.id); if (!r || !r.d || !r.d.isConnected) return false; if ((what === 'play') !== !!r.w) bvPlay(r); return true; },
  schema: 'An Arduino Uno ("uno") or micro:bit ("mbit") with parts and a program. Commands, a JSON list in order: '
    + '{"op":"board","b":"uno|mbit"}; {"op":"add","k":"led|btn|pot|lgt|tmp|dst|soi|buz|srv|mot|pmp|lcd|pak","pin":"13","c":"r|y|g|b|w","at":[x,y]} (pin, c, at optional; wires itself; is named LED1, BTN1, POT1, LIGHT1, TEMP1, DIST1, SOIL1, BUZ1, SERVO1, MOTOR1, PUMP1, LCD1, PACK1, then 2, 3); {"op":"remove","id":"LED1"}; {"op":"wire","id":"BTN1","t":"s","to":"2"} (t: s signal, g minus, v plus, tr and ec of dst, da and cl of lcd; to: pin, GND, VCC or "" for loose); {"op":"rewire","id"}; {"op":"move","id","at":[x,y]}; {"op":"set","id","q":sensor value,"c":colour,"bare":true without resistor, driver or relay}; {"op":"env","l":light %,"c":°C,"x":tilt,"y":tilt} (micro:bit); {"op":"title","t"}; '
    + '{"op":"code","text":whole program}; {"op":"insert","at":line,"text"}; {"op":"change","at":line,"text"}; {"op":"cut","at":line,"n":lines}; {"op":"play"}; {"op":"stop"}. at is a place on the picture, 960 wide; lines count from 1. '
    + 'The program: one statement a line, two spaces deeper inside. on P, off P, power P 0-100, turn SERVO1 0-180, tone BUZ1 Hz, seconds, quiet BUZ1, wait seconds, show value (LCD: , 2 for row 2), icon HEART|HAPPY|SAD|YES|NO|DUCK, clear, print value, name = value, if C, else if C, else, repeat N, while C, forever; values: numbers, "text", names of sensors and buttons (LIGHT1 %, TEMP1 °C, DIST1 cm, SOIL1 %, POT1 %, BTN1; micro:bit BTNA BTNB LIGHT TEMP TILTX TILTY), + - * / %, < > <= >= == !=, and or not, map(x,a,b,c,d) random(a,b) min max abs round int time(). '
    + 'Example: [{"op":"add","k":"led","pin":"9"},{"op":"code","text":"forever\\n  on LED1\\n  wait 0.5\\n  off LED1\\n  wait 0.5"}]'
};
/* the same for the core of the companion (palops.js; task 1.4, switch "opmaker"): its commands are { do }, a question comes back as
   whom it may be, and "เล่น" "หยุด" or a part without its number only count for a board that is in hand */
const bvToDo = (o) => { const q = Object.assign({ do: o.op }, o); delete q.op; return q; }, bvToOp = (o) => { if (!o || typeof o !== 'object') return o; const q = Object.assign({}, o, { op: o.do || o.op }); delete q.do; return q; };
const bvPalOps = {
  field: 'maker', name: mkrOps.name, things: mkrOps.things, schema: mkrOps.schema.replace(/"op":/g, '"do":'), act: (it, what) => mkrOps.act(it, what), touched: () => { const r = typeof BVR !== 'undefined' && [...BVR.values()].find((x) => x.w && x.d && x.d.isConnected && findItem(x.id)); return r && (S.page.items || []).filter((i) => i.maker).length === 1 ? { id: r.id, part: '' } : null; },
  spots(it) { const D = bvClean(it.maker), h = bvLay(D).h || 540, out = {}, V = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(it.svg || '') || [0, 960, h]; for (const q of bvThings(it)) out[q.id] = [q.at[0] / +V[1], q.at[1] / +V[2]]; return out; },
  read(t, it, sel) { if (!it || !it.maker) return null; const r = bvOpsRead(t, it, sel); if (!r) return null; if (r.ask) return { ops: [{ do: 'set', id: '?' }], sure: true, ask: r.ask, pick: (id) => ((x) => (x && !x.ask ? x.ops.map(bvToDo) : []))(bvOpsRead(t, it, id)) }; const soft = r.ops.some((o) => o.op === 'play' || o.op === 'stop' || (o.op === 'add' && r.ops.length === 1 && !/[a-z0-9]|เซนเซอร์|แอลอีดี|เซอร์โว|บัซเซอร์|เปียโซ/i.test(t))); return { ops: r.ops.map(bvToDo), sure: r.sure, soft }; },
  clean(ops, it) { const c = bvOpsClean((Array.isArray(ops) ? ops : []).map(bvToOp), it); return { ops: c.ops.map(bvToDo), why: c.why }; },
  run(it, ops) { const x = bvOpsRun(it, ops.map(bvToOp)), same = JSON.stringify(x.data) === JSON.stringify(bvClean(it.maker)); return { data: x.data, svg: x.svg, box: typeof bvAlt === 'function' ? { alt: bvAlt(x.data) } : {}, said: x.said, why: x.said ? [x.said] : [], same, act: x.act, last: ops.length === 1 && typeof ops[0].id === 'string' ? ops[0].id : '' }; }
};

/* ---------- a board that is programmed: its program as blocks and as text (task 9.15 step 1, part "maker", after brddraw.js) ----------
   Blocks and text are two faces of one tree: a block that is changed is written back as text (bvPrint) and the text is what is kept.
   Blocks are made for a finger: a tap on a word or a value opens its choices under the list, the grip on the left drags a block. Every
   name and text of the user goes in as textContent. r is the box (brdbox.js): r.D the design, r.w the run, r.code the column */
const bvEl = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const bvBtn = (t, fn, c, on) => { const b = bvEl('button', c || 'bvb', t); b.type = 'button'; if (on != null) b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.onclick = fn; return b; };
const BV_KIND = { on: 'out', off: 'out', power: 'out', turn: 'out', tone: 'out', quiet: 'out', show: 'out', icon: 'out', clear: 'out', print: 'out', wait: 'time', repeat: 'loop', while: 'loop', forever: 'loop', if: 'if', set: 'var', note: 'note' };
/* a block in words: strings, and [what, holder, key] for what can be tapped */
function bvWords(s) {
  const p = ['p', s, 'p'], v = ['e', s, 'v']; switch (s.k) {
    case 'on': return [tr('เปิด', 'Turn on'), p]; case 'off': return [tr('ปิด', 'Turn off'), p]; case 'power': return [tr('ปรับกำลัง', 'Power of'), p, tr('เป็น', 'to'), v, '%']; case 'turn': return [tr('หมุน', 'Turn'), p, tr('ไปที่', 'to'), v, tr('องศา', 'degrees')];
    case 'tone': return [tr('เล่นเสียง', 'Tone on'), p, v, 'Hz'].concat(s.d ? [tr('นาน', 'for'), ['e', s, 'd'], tr('วินาที', 'seconds')] : []); case 'quiet': return [tr('หยุดเสียง', 'Stop the tone of'), p]; case 'wait': return [tr('รอ', 'Wait'), v, tr('วินาที', 'seconds')];
    case 'show': return [tr('แสดง', 'Show'), v].concat(s.lcd ? [tr('บรรทัด', 'on row'), ['row', s, 'r']] : []); case 'icon': return [tr('แสดงรูป', 'Show the picture'), ['icon', s, 'n']]; case 'clear': return [tr('ล้างจอ', 'Clear the display')]; case 'print': return [tr('พิมพ์', 'Print'), v];
    case 'set': return [tr('ตั้ง', 'Set'), ['var', s, 'n'], tr('เป็น', 'to'), v]; case 'if': return [tr('ถ้า', 'If'), v]; case 'while': return [tr('ทำซ้ำขณะที่', 'Repeat while'), v]; case 'repeat': return [tr('ทำซ้ำ', 'Repeat'), v, tr('ครั้ง', 'times')]; case 'forever': return [tr('ทำซ้ำตลอด', 'Repeat forever')]; default: return ['#', ['note', s, 's']];
  }
}
const BV_OPS = [['+', '-', '*', '/', '%'], ['<', '>', '<=', '>=', '==', '!='], ['and', 'or']], bvOp = (o) => ({ '*': '×', '/': '÷', '-': '−', '<=': '≤', '>=': '≥', '==': '=', '!=': '≠', and: tr('และ', 'and'), or: tr('หรือ', 'or'), '%': tr('เศษหาร', 'remainder of') }[o] || o);
const bvN = (v) => ({ k: 'n', v });
/* what a new block starts with: names of parts that are there */
function bvFresh(D, k) {
  const f = (d, x) => { const p = D.p.find((q) => BV_PARTS[q.k].do === d && !(x && x(q))); return p && p.n; }, rd = () => { const p = D.p.find((q) => BV_PARTS[q.k].rd != null); return p ? { k: 'r', n: p.n, bt: p.k === 'btn' } : D.b === 'mbit' ? { k: 'r', n: 'BTNA', bt: 1 } : null; }, own = D.b === 'mbit';
  const c = () => { const r = rd(); return !r ? { k: 'b', o: '<', a: bvN(1), b: bvN(2) } : r.bt ? { k: 'r', n: r.n } : { k: 'b', o: '<', a: { k: 'r', n: r.n }, b: bvN(30) }; };
  switch (k) {
    case 'on': case 'off': { const p = f('on') || (own ? null : 'D13'); return p && { k, p }; } case 'power': { const p = f('on', (q) => q.k === 'pmp' && !q.x); return p && { k, p, v: bvN(50) }; } case 'turn': { const p = f('turn'); return p && { k, p, v: bvN(90) }; } case 'tone': { const p = f('tone') || (own ? 'SPEAKER' : null); return p && { k, p, v: bvN(440), d: bvN(0.2) }; } case 'quiet': { const p = f('tone') || (own ? 'SPEAKER' : null); return p && { k, p }; }
    case 'wait': return { k, v: bvN(1) }; case 'show': return f('show') || own ? { k, v: { k: 's', v: 'Hello' } } : null; case 'icon': return own ? { k, n: 'HEART' } : null; case 'clear': return f('show') || own ? { k } : null; case 'print': { const r = rd(); return { k, v: r ? { k: 'r', n: r.n } : { k: 's', v: 'Hello' } }; }
    case 'set': return { k, n: 'x', v: bvN(0) }; case 'if': case 'while': return { k, v: c(), a: [] }; case 'repeat': return { k, v: bvN(3), a: [] }; case 'forever': return { k, a: [] }; case 'note': return { k, s: tr('บันทึก', 'remark') }; default: return null;
  }
}
/* every block with the list it stands in and how deep: also the else lines */
function bvRows(body) { const out = [], go = (L, d, up) => { L.forEach((s, j) => { if (s.k === 'note' && !s.s) return; one(s, L, j, d, up); }); }, one = (s, L, j, d, up, via) => { out.push({ s, L, j, d, up, ln: s.ln, via }); if (s.a) go(s.a, d + 1, s); if (s.e) { if (s.e.length === 1 && s.e[0].via) one(s.e[0], s.e, 0, d, up, 1); else { out.push({ s, els: 1, d, up, ln: s.eln, L, j }); go(s.e, d + 1, s); } } }; go(body, 0, null); return out; }
const bvHolds = (s, x) => s === x || [s.a, s.e].some((L) => L && L.some((y) => bvHolds(y, x)));
const bvReal1 = (L) => { for (let i = L.length - 1; i >= 0; i--) if (L[i].k === 'note' && !L[i].s) L.splice(i, 1); return L; };

function bvCodeUI(r) {
  const c = r.code; c.textContent = ''; const head = bvEl('div', 'bvch'), seg = bvEl('div', 'bvseg'); for (const [f, t] of [['b', tr('บล็อก', 'Blocks')], ['t', tr('ข้อความ', 'Text')]]) seg.appendChild(bvBtn(t, () => { if (r.face === f) return; bvTextDone(r); r.face = f; store_ls.set('tp-bv-face', f); r.pick = null; bvCodeUI(r); }, '', r.face === f)); head.appendChild(seg);
  if (r.face === 'b' && r.mine) head.appendChild(bvBtn(tr('เพิ่มบล็อก', 'Add a block'), () => { r.pick = r.pick && r.pick.k === 'add' ? null : { k: 'add', s: r.pick && r.pick.s }; bvPane(r); }, 'bvb', null)); if (r.docked) head.appendChild(bvBtn(tr('เสร็จ', 'Done'), () => bvUndock(r), 'bvb bvx'));
  r.list = bvEl('div', r.face === 'b' ? 'bvl' : 'bvt'); r.pane = bvEl('div', 'bvp'); r.pane.hidden = true; r.msg = bvEl('div', 'bvm'); r.msg.hidden = true; r.logEl = bvEl('div', 'bvlog'); c.append(head, r.list, r.msg, r.pane, r.logEl); r.onRow = null; r.logSig = '';
  if (r.face === 'b') bvBlocks(r); else bvText(r); bvLog(r, true); bvMark(r, true);
}
/* the program read again after a change from outside, or kept as the blocks have it */
function bvTree(r) { if (!r.tree || r.treeOf !== r.D.code) { const P = bvParse(r.D.code, r.D); r.P = P; r.tree = P.body; r.treeOf = r.D.code; } return r.tree; }
function bvBlocks(r) {
  const T = bvTree(r), l = r.list, y = l.scrollTop; l.textContent = ''; if (!T) { bvMsg(r, r.P.err); l.appendChild(bvEl('div', 'bvnone', tr('แก้บรรทัดที่ผิดในแบบข้อความก่อน แล้วบล็อกจะกลับมา', 'Mend the line that is wrong in the text first, then the blocks come back'))); l.appendChild(bvBtn(tr('ไปแก้ข้อความ', 'Mend the text'), () => { r.face = 't'; bvCodeUI(r); })); return; }
  bvMsg(r, null); r.rows = bvRows(T); const lcd = r.D.p.some((p) => p.k === 'lcd'); if (!r.rows.length) l.appendChild(bvEl('div', 'bvnone', tr('ยังไม่มีคำสั่ง แตะ เพิ่มบล็อก', 'No commands yet: tap Add a block')));
  r.rows.forEach((R, n) => {
    const s = R.s, d = bvEl('div', 'bvr k-' + (R.els ? 'if' : BV_KIND[s.k])); d.dataset.n = n; d.dataset.ln = R.ln; d.style.marginLeft = Math.min(R.d, 6) * 18 + 'px'; if (r.pick && r.pick.s === s && !R.els && r.pick.k !== 'add') d.classList.add('sel');
    if (!R.els && r.mine && !R.via) { const g = bvEl('button', 'bvg'); g.type = 'button'; g.setAttribute('aria-label', tr('ลากเพื่อย้าย', 'Drag to move')); g.appendChild(bvEl('i')); d.appendChild(g); } const void1 = (L, d2) => { if (!r.mine || !L || bvReal1(L.slice()).length || (L[0] && L[0].via)) return; const b = bvBtn(tr('เพิ่มบล็อกในนี้', 'Add blocks in here'), () => { r.pick = { k: 'add', s, into: L }; bvPane(r); }, 'bvin1'); b.style.marginLeft = Math.min(d2, 6) * 18 + 'px'; l.appendChild(b); };
    if (R.els) { d.appendChild(bvEl('span', '', tr('ไม่อย่างนั้น', 'Otherwise'))); l.appendChild(d); void1(s.e, R.d + 1); return; }
    s.lcd = lcd ? 1 : 0; if (R.via) d.appendChild(bvEl('span', '', tr('ไม่อย่างนั้น', 'Otherwise'))); for (const w of bvWords(s)) { if (typeof w === 'string') { d.appendChild(bvEl('span', '', w)); continue; } bvChip(r, d, s, w[0], w[1], w[2], 0); } delete s.lcd; l.appendChild(d); void1(s.a, R.d + 1);
  }); l.scrollTop = y; r.onRow = null; bvMark(r, true);
}
/* something in a block that can be tapped: o[k] is what it stands for */
function bvChip(r, d, s, kind, o, k, deep) {
  const x = o[k], me = r.pick && r.pick.o === o && r.pick.key === k, chip = (t, c, kd) => { const b = bvBtn(t, () => { if (!r.mine) return; r.pick = me && r.pick.k === (kd || kind) ? null : { k: kd || kind, s, o, key: k }; bvBlocks(r); bvPane(r); }, 'bvc ' + (c || ''), null); if (me && r.pick.k === (kd || kind)) b.classList.add('on'); d.appendChild(b); return b; };
  if (kind !== 'e') { chip(kind === 'row' ? String(x || 1) : kind === 'note' ? x : String(x), kind === 'p' || kind === 'icon' ? 'part' : kind === 'var' ? 'var' : ''); return; }
  if (x.k === 'n') chip(bvNum(x.v).replace('-', '−')); else if (x.k === 's') chip('“' + (x.v || ' ') + '”', 'txt'); else if (x.k === 'v') chip(x.n, 'var'); else if (x.k === 'r' || x.k === 'pin') chip(x.n, 'part');
  else if (x.k === 'b') { const w = deep ? bvEl('span', 'bvgrp') : d; bvChip(r, w, s, 'e', x, 'a', deep + 1); chip(bvOp(x.o), 'op', 'op'); if (w !== d) w.appendChild(d.lastChild); bvChip(r, w, s, 'e', x, 'b', deep + 1); if (w !== d) d.appendChild(w); }
  else if (x.k === 'u') { if (x.o === '-') { chip('−', 'op', 'e'); bvChip(r, d, s, 'e', x, 'a', deep + 1); } else { chip(tr('ไม่ใช่', 'not'), 'op', 'e'); bvChip(r, d, s, 'e', x, 'a', deep + 1); } }
  else if (x.k === 'f') { const w = bvEl('span', 'bvgrp'); chip({ map: tr('แปลงช่วง', 'map'), random: tr('สุ่ม', 'random'), min: tr('ค่าน้อยสุดของ', 'smaller of'), max: tr('ค่ามากสุดของ', 'larger of'), abs: tr('ขนาดของ', 'size of'), round: tr('ปัดเศษ', 'round'), int: tr('ตัดเศษ', 'whole part of'), time: tr('เวลาตั้งแต่เริ่ม', 'seconds so far'), read: tr('อ่านขา', 'read pin'), analog: tr('ค่าแอนะล็อกขา', 'analog of pin') }[x.f], 'op', 'e'); w.appendChild(d.lastChild); x.a.forEach((_, i) => { if (x.f === 'map' && (i === 1 || i === 3)) w.appendChild(bvEl('span', '', i === 1 ? tr('จาก', 'from') : tr('เป็น', 'to'))); if (x.f === 'map' && (i === 2 || i === 4)) w.appendChild(bvEl('span', '', tr('ถึง', 'to'))); if (x.f === 'random' && i) w.appendChild(bvEl('span', '', tr('ถึง', 'to'))); bvChip(r, w, s, x.a[i].k === 'pin' ? 'pinx' : 'e', x.f === 'read' || x.f === 'analog' ? x.a[i] : x.a, x.f === 'read' || x.f === 'analog' ? 'n' : i, deep + 1); }); d.appendChild(w); }
}
/* a change made with blocks: written as text, kept as one step of undo */
function bvKept(r, keep) { const T = r.tree; const fix = (L) => { for (const s of L) for (const k of ['a', 'e']) if (s[k]) { if (s[k].length > 1) bvReal1(s[k]); if (!s[k].length && k === 'e') { delete s.e; continue; } fix(s[k]); } }; bvReal1(T); fix(T); r.D.code = bvPrint(T); if (r.D.code.length > BV_CODE) { r.D.code = r.treeOf; r.tree = null; toast(tr('โปรแกรมยาวเต็มที่แล้ว', 'The program is as long as it can be')); bvBlocks(r); return; } r.treeOf = r.D.code; r.P = bvParse(r.D.code, r.D); bvHalt(r, true); bvSave(r); if (r.P.err) bvMsg(r, r.P.err); bvBlocks(r); if (!keep) bvPane(r); bvLook(r); }
/* the choices for what is picked, in a space of its own under the list */
function bvPane(r) {
  if (r.docked) setTimeout(() => { const l = r.list, e = l && l.isConnected && l.querySelector('.bvr.sel'); if (e && (e.offsetTop < l.scrollTop || e.offsetTop + e.offsetHeight > l.scrollTop + l.clientHeight)) l.scrollTop = Math.max(0, e.offsetTop - (l.clientHeight - e.offsetHeight) / 2); }, 0); /* what is being changed stays in sight over its keys */
  const h = r.pane, p = r.pick; h.textContent = ''; h.hidden = !p; if (!p || r.face !== 'b' || !r.mine) { h.hidden = true; return; } const D = r.D, row = (...L) => { const e = bvEl('div', 'bvw'); e.append(...L.filter(Boolean)); h.appendChild(e); return e; }, put = (v) => { p.o[p.key] = v; bvKept(r); }, x = p.o && p.o[p.key];
  if (p.k === 'add') {
    const T = r.tree; if (!T) { h.hidden = true; return; } const go = (k) => { const s = bvFresh(D, k); if (!s) return; const at = p.s && r.rows.find((q) => q.s === p.s && !q.els); if (p.into) { p.into.length = 0; p.into.push(s); } else if (at && p.s.a && !bvReal1(p.s.a.slice()).length) { p.s.a.length = 0; p.s.a.push(s); } else if (at) at.L.splice(at.L.indexOf(p.s) + 1, 0, s); else { const f = T[T.length - 1]; if (f && f.k === 'forever') { bvReal1(f.a); f.a.push(s); } else T.push(s); } r.pick = { k: 'stmt', s }; bvKept(r); const e = r.list.querySelector('.bvr.sel'); if (e && e.scrollIntoView) r.list.scrollTop = Math.max(0, e.offsetTop - r.list.clientHeight + e.offsetHeight + 40); };
    const G = [[tr('ทำ', 'Do'), ['on', 'off', 'power', 'turn', 'tone', 'quiet', 'show', 'icon', 'clear', 'print']], [tr('จังหวะ', 'Pace'), ['wait', 'forever', 'repeat', 'while']], [tr('คิด', 'Think'), ['if', 'set', 'note']]], nm = { on: tr('เปิด', 'Turn on'), off: tr('ปิด', 'Turn off'), power: tr('ปรับกำลัง', 'Power'), turn: tr('หมุนเซอร์โว', 'Turn a servo'), tone: tr('เล่นเสียง', 'Tone'), quiet: tr('หยุดเสียง', 'Stop a tone'), show: tr('แสดงบนจอ', 'Show'), icon: tr('แสดงรูป', 'Picture'), clear: tr('ล้างจอ', 'Clear'), print: tr('พิมพ์ค่า', 'Print'), wait: tr('รอ', 'Wait'), forever: tr('ทำซ้ำตลอด', 'Forever'), repeat: tr('ทำซ้ำ', 'Repeat'), while: tr('ทำซ้ำขณะที่', 'While'), if: tr('ถ้า', 'If'), set: tr('ตั้งตัวแปร', 'Variable'), note: tr('บันทึก', 'Remark') };
    for (const [t, L] of G) row(bvEl('b', '', t), ...L.map((k) => (bvFresh(D, k) ? bvBtn(nm[k], () => go(k), 'bvb k-' + BV_KIND[k]) : null))); return;
  }
  const s = p.s, R = r.rows.find((q) => q.s === s && !q.els), tools = () => { if (!R) return; const mv = (d) => { const j = R.L.indexOf(s) + d; if (j < 0 || j >= R.L.length) return; R.L.splice(R.L.indexOf(s), 1); R.L.splice(j, 0, s); bvKept(r); }; row(R.via ? null : bvBtn(tr('ขึ้น', 'Up'), () => mv(-1)), R.via ? null : bvBtn(tr('ลง', 'Down'), () => mv(1)), s.k === 'if' ? bvBtn(tr('ไม่อย่างนั้น', 'Otherwise'), () => { if (s.e) { if (bvReal1(s.e.slice()).length) { toast(tr('ย้ายหรือลบบล็อกข้างในก่อน', 'Move or delete the blocks inside first')); return; } delete s.e; } else s.e = []; if (s.e) { r.tree = r.tree; s.e.push({ k: 'note', s: '' }); } bvKept(r); }, 'bvb', !!s.e) : null, s.k === 'tone' ? bvBtn(tr('จำกัดเวลา', 'For a time'), () => { if (s.d) delete s.d; else s.d = bvN(0.2); bvKept(r); }, 'bvb', !!s.d) : null, R.via ? null : bvBtn(tr('ทำสำเนา', 'Copy'), () => { const q = JSON.parse(JSON.stringify(s)); R.L.splice(R.L.indexOf(s) + 1, 0, q); r.pick = { k: 'stmt', s: q }; bvKept(r); }), bvBtn(tr('ลบ', 'Delete'), () => { R.L.splice(R.L.indexOf(s), 1); r.pick = null; bvKept(r); }, 'bvb bad')); };
  if (p.k === 'stmt') { tools(); return; }
  const ask = (v, set, mode, name) => { const i = bvEl('input', mode === 'num' ? 'bvn' : 'bvs'); i.type = 'text'; i.value = v; i.autocomplete = 'off'; i.setAttribute('autocapitalize', 'off'); i.inputMode = mode === 'num' ? 'decimal' : 'text'; i.setAttribute('aria-label', name); i.maxLength = mode === 'num' ? 12 : 60; i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }; i.onchange = () => set(i.value); return i; };
  if (p.k === 'p' || p.k === 'pinx') {
    if (p.k === 'pinx') { const L = p.o.k === 'pin' && x ? (r.rows, bvPins(D.b).map((q) => bvReal(D.b, q)).filter((q, i, a) => a.indexOf(q) === i)) : []; const f = bvFind(s, p.o); row(...L.filter((q) => f !== 'analog' || BV_BOARDS[D.b].ana.includes(q)).map((q) => bvBtn(q, () => put(q), 'bvb', q === x))); return; }
    const kd = { on: 'on', off: 'on', power: 'on', turn: 'turn', tone: 'tone', quiet: 'tone' }[s.k], L = D.p.filter((q) => BV_PARTS[q.k].do === kd && !(s.k === 'power' && q.k === 'pmp' && !q.x)).map((q) => q.n).concat(kd === 'tone' && D.b === 'mbit' ? ['SPEAKER'] : []); row(...L.map((n) => bvBtn(n, () => put(n), 'bvb', n === x)), kd === 'on' ? bvBtn(tr('ขาของบอร์ด', 'A pin'), () => { p.pins = !p.pins; bvPane(r); }, 'bvb', !!p.pins || /^[DAP]\d+$/.test(x)) : null); if (p.pins || /^[DAP]\d+$/.test(x)) row(...bvPins(D.b).map((q) => bvReal(D.b, q)).filter((q, i, a) => a.indexOf(q) === i).map((q) => bvBtn(q, () => put(q), 'bvb', q === x))); tools(); return;
  }
  if (p.k === 'icon') { row(...Object.keys(BV_ICON).map((n) => { const b = bvBtn('', () => put(n), 'bvb bvi', n === x); b.setAttribute('aria-label', n); for (const c of BV_ICON[n]) b.appendChild(bvEl('i', c === '1' ? 'on' : '')); return b; })); return; }
  if (p.k === 'row') { row(bvBtn('1', () => { delete p.o.r; bvKept(r); }, 'bvb', x !== 2), bvBtn('2', () => { p.o.r = 2; bvKept(r); }, 'bvb', x === 2)); return; }
  if (p.k === 'note') { row(ask(x, (v) => put(v.replace(/[\n\r]/g, ' ').slice(0, 80) || '-'), 'text', tr('บันทึก', 'Remark'))); tools(); return; }
  if (p.k === 'var') { row(ask(x, (v) => { v = v.trim().replace(/\s+/g, '_'); let ok = false; try { const T = bvTokens(v); ok = T.length === 1 && T[0].k === 'w' && !BV_KEY.has(v.toLowerCase()) && !bvNames(D).has(v.toUpperCase()) && !Object.prototype.hasOwnProperty.call(BV_FN, v.toLowerCase()); } catch (e) { ok = false; } if (!ok) { toast(tr('ใช้ชื่อนี้ไม่ได้ ใช้ตัวอักษรไม่เว้นวรรค และไม่ซ้ำชื่ออุปกรณ์', 'This name cannot be used: letters without spaces, not the name of a part')); bvPane(r); return; } put(v); }, 'text', tr('ชื่อตัวแปร', 'Name')), ...(r.P.vars || []).filter((n) => n !== x).map((n) => bvBtn(n, () => put(n), 'bvb var'))); tools(); return; }
  if (p.k === 'op') { const F = BV_OPS.find((q) => q.includes(x.o)); row(...F.map((o) => bvBtn(bvOp(o), () => { x.o = o; bvKept(r); }, 'bvb', o === x.o))); row(bvBtn(tr('เหลือค่าซ้าย', 'Keep the left'), () => put(x.a)), bvBtn(tr('เหลือค่าขวา', 'Keep the right'), () => put(x.b)), F[0] !== '+' ? bvBtn(tr('และ', 'and'), () => put({ k: 'b', o: 'and', a: x, b: bvN(1) })) : null, F[0] !== '+' ? bvBtn(tr('หรือ', 'or'), () => put({ k: 'b', o: 'or', a: x, b: bvN(1) })) : null, F[0] !== '+' ? bvBtn(tr('ไม่ใช่', 'not'), () => put({ k: 'u', o: 'not', a: x })) : null); return; }
  /* a value: typed, one step up or down, or read from a part */
  if (x.k === 'n') { const st = Math.abs(x.v) >= 100 ? 10 : Math.abs(x.v) >= 10 ? 5 : Math.abs(x.v) > 2 ? 1 : 0.1, up = (d) => put(bvN(Math.round((x.v + d * st) * 1000) / 1000)); row(bvBtn('−', () => up(-1), 'bvb bvq'), ask(bvNum(x.v), (v) => { const n = parseFloat(v.replace(',', '.').replace('−', '-').replace(/[๐-๙]/g, (c) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(c))); if (isFinite(n)) put(bvN(Math.max(-1e9, Math.min(1e9, n)))); else bvPane(r); }, 'num', tr('ตัวเลข', 'Number')), bvBtn('+', () => up(1), 'bvb bvq')); }
  if (x.k === 's') row(ask(x.v, (v) => put({ k: 's', v: (s.k === 'show' ? v.replace(/[^\x20-\x7e]/g, '') : v).slice(0, 60) }), 'text', tr('ข้อความ', 'Text')), s.k === 'show' ? bvEl('small', '', tr('จอนี้แสดงอักษรอังกฤษและตัวเลข', 'English letters and digits')) : null);
  const own = Object.keys(BV_BOARDS[D.b].own), rd = D.p.filter((q) => BV_PARTS[q.k].rd != null).map((q) => q.n).concat(own), V = r.P.vars || []; row(bvEl('b', '', tr('ค่าจาก', 'From')), ...rd.map((n) => bvBtn(n, () => put({ k: 'r', n }), 'bvb part', x.k === 'r' && x.n === n)), ...V.map((n) => bvBtn(n, () => put({ k: 'v', n }), 'bvb var', x.k === 'v' && x.n === n)), x.k === 'n' ? null : bvBtn(tr('ตัวเลข', 'Number'), () => put(bvN(1))), x.k === 's' ? null : bvBtn(tr('ข้อความ', 'Text'), () => put({ k: 's', v: 'Hello' })));
  const w = (o) => bvBtn(bvOp(o), () => { const n = { k: 'b', o, a: x, b: bvN(o === '*' || o === '/' ? 2 : 1) }; p.o[p.key] = n; r.pick = { k: 'e', s, o: n, key: 'b' }; bvKept(r); }, 'bvb bvq'); row(bvEl('b', '', tr('คำนวณ', 'Work out')), ...['+', '-', '*', '/', '<', '>', '=='].map(w), p.more ? null : bvBtn(tr('เพิ่มเติม', 'More'), () => { p.more = 1; bvPane(r); }));
  if (p.more) row(bvBtn(tr('แปลงช่วง', 'map'), () => put({ k: 'f', f: 'map', a: [x, bvN(0), bvN(100), bvN(0), bvN(180)] })), bvBtn(tr('สุ่ม', 'random'), () => put({ k: 'f', f: 'random', a: [bvN(1), bvN(6)] })), bvBtn(tr('ปัดเศษ', 'round'), () => put({ k: 'f', f: 'round', a: [x] })), bvBtn(tr('เวลาตั้งแต่เริ่ม', 'seconds so far'), () => put({ k: 'f', f: 'time', a: [] })), bvBtn(tr('ไม่ใช่', 'not'), () => put({ k: 'u', o: 'not', a: x })), bvBtn(tr('อ่านขา', 'read pin'), () => put({ k: 'f', f: 'read', a: [{ k: 'pin', n: D.b === 'uno' ? 'D2' : 'P1' }] })), bvBtn(tr('ค่าแอนะล็อกขา', 'analog of pin'), () => put({ k: 'f', f: 'analog', a: [{ k: 'pin', n: D.b === 'uno' ? 'A0' : 'P1' }] })));
  if (p.o !== s) { const up = bvUp(s, p.o); if (up) row(bvBtn(tr('ใช้ค่านี้แทนทั้งกลุ่ม', 'Only this value'), () => { const [o, k] = up; o[k] = x; r.pick = { k: 'e', s, o, key: k }; bvKept(r); })); }
}
/* who holds the node (or list of values) n of a statement; which function a pin belongs to */
function bvUp(s, n) { let f = null; const go = (o, k) => { const x = o[k]; if (!x || f) return; if (x === n || x.a === n) { f = [o, k]; return; } if (x.k === 'b') { go(x, 'a'); go(x, 'b'); } else if (x.k === 'u') go(x, 'a'); else if (x.k === 'f') x.a.forEach((_, i) => go(x.a, i)); }; go(s, 'v'); go(s, 'd'); return f; }
function bvFind(s, pin) { let f = ''; bvWalk([{ k: 'x', v: s.v, d: s.d }], null, (e) => { if (e.k === 'f' && e.a[0] === pin) f = e.f; }); return f; }

/* ---------- the hand on the list ---------- a finger scrolls it, a tap picks a block, the grip drags it */
function bvListHands(r, c) {
  c.addEventListener('pointerdown', (e) => {
    const l = r.list; if (!l || !l.contains(e.target) || r.face !== 'b' || e.button > 0) return; const g = e.target.closest('.bvg'), d = e.target.closest('.bvr'), id = e.pointerId, x0 = e.clientX, y0 = e.clientY, s0 = l.scrollTop, z = (l.getBoundingClientRect().height / l.offsetHeight) || 1; let mv = false, D = null; r.slid = 0;
    const move = (q) => { if (q.pointerId !== id) return; if (!mv && Math.hypot(q.clientX - x0, q.clientY - y0) < 7) return; q.preventDefault(); if (!mv) { mv = true; r.slid = 1; if (g && d && r.mine) D = bvDrag(r, d, z); } if (D) D.to(q.clientX, q.clientY); else if (!g) l.scrollTop = s0 - (q.clientY - y0) / z; };
    const end = (q) => { if (q.pointerId !== id) return; window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', end, true); window.removeEventListener('pointercancel', end, true); if (D) D.end(q.type === 'pointerup'); else if (!mv && q.type === 'pointerup' && d && r.mine && !e.target.closest('.bvc')) { const R = r.rows[+d.dataset.n]; if (R && (r.docked || !bvNeedDock(r))) { r.pick = r.pick && r.pick.s === R.s && r.pick.k === 'stmt' ? null : { k: 'stmt', s: R.s }; bvBlocks(r); bvPane(r); } } setTimeout(() => { r.slid = 0; }, 0); };
    window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true);
  });
  c.addEventListener('click', (e) => { if (r.slid && r.list && r.list.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } }, true);
}
function bvDrag(r, d, z) {
  const R = r.rows[+d.dataset.n], l = r.list, bar = bvEl('div', 'bvdrop'); let at = null; d.classList.add('lift'); l.appendChild(bar);
  return {
    to(x, y) {
      const box = l.getBoundingClientRect(); if (y < box.top + 24) l.scrollTop -= 8; else if (y > box.bottom - 24) l.scrollTop += 8; const E = [...l.querySelectorAll('.bvr')]; let b = null, low = false; for (const e of E) { const q = e.getBoundingClientRect(); if (y >= q.top) { b = e; low = y > (q.top + q.bottom) / 2; } } if (!b) { b = E[0]; low = false; } const T = r.rows[+b.dataset.n], deep = Math.max(0, Math.round((x - box.left) / z / 18) - 1); at = null; let top = b.offsetTop + (low ? b.offsetHeight + 1 : -3), dep = T.d;
      if (!low && !T.els && !T.via) at = [T.L, T.s, 0]; else { const s = T.s; if (T.els || (low && s.a && T !== R)) { at = [T.els ? s.e : s.a, null, 0]; dep = T.d + 1; } else if (low) { let q = T; while (q.up && deep < q.d) { const u = r.rows.find((w) => w.s === q.up && !w.els); if (!u) break; const L = q.up.e && q.L === q.up.e ? q.up.e : q.L; if (L[L.length - 1] !== q.s) break; if (q.up.e && q.L === q.up.a) break; q = u; } at = [q.L, q.s, 1]; dep = q.d; } }
      if (at && (at[1] === R.s || bvHolds(R.s, at[1] || {}) || [R.s.a, R.s.e].includes(at[0]) || r.rows.some((q) => q.L === at[0] && q.up && bvHolds(R.s, q.up)))) at = null; bar.hidden = !at; bar.style.top = top + 'px'; bar.style.left = dep * 18 + 'px';
    },
    end(ok) { bar.remove(); d.classList.remove('lift'); if (!ok || !at) return; R.L.splice(R.L.indexOf(R.s), 1); const [L, s, a] = at; bvReal1(L); L.splice(s ? L.indexOf(s) + a : 0, 0, R.s); r.pick = null; bvKept(r); }
  };
}

/* ---------- the same program as text ---------- */
const BV_LH = 23;
function bvText(r) {
  const h = r.list, t = bvEl('textarea'), m = r.bar = bvEl('i', 'bvhl'); m.hidden = true; t.value = r.D.code; t.spellcheck = false; t.setAttribute('autocapitalize', 'off'); t.setAttribute('autocorrect', 'off'); t.setAttribute('wrap', 'off'); t.maxLength = BV_CODE; t.readOnly = !r.mine; t.setAttribute('aria-label', tr('โปรแกรมเป็นข้อความ', 'The program as text')); h.append(m, t); r.ta = t; let tm = 0;
  t.addEventListener('scroll', () => bvMark(r, true)); t.onfocus = () => { r.was = r.D.code; };
  t.oninput = () => { r.D.code = t.value; bvHalt(r, true); clearTimeout(tm); tm = setTimeout(() => { if (r.ta === t) { r.P = bvParse(r.D.code, r.D); bvMsg(r, r.P.err); bvLook(r); } }, 450); };
  t.onkeydown = (e) => {
    e.stopPropagation(); if (e.isComposing) return; const a = t.selectionStart, b = t.selectionEnd, v = t.value, s = v.lastIndexOf('\n', a - 1) + 1, l = v.slice(s, a), put = (x, from) => { t.setRangeText(x, from == null ? a : from, b, 'end'); e.preventDefault(); t.oninput(); };
    if (e.key === 'Enter') { const ind = /^ */.exec(l)[0], w = l.trim().toLowerCase(); put('\n' + ind + (/^(if|else|repeat|while|forever)\b/.test(w) ? '  ' : '')); } else if (e.key === 'Tab') put('  '); else if (e.key === 'Backspace' && a === b && l.length > 1 && !l.trim()) put('', a - 2);
  };
  t.onblur = () => bvTextDone(r); r.P = bvParse(r.D.code, r.D); bvMsg(r, r.P.err);
}
/* the text is left: kept as one step, tidied when it can be read */
function bvTextDone(r) { const t = r.ta; if (!t || r.was == null || r.face !== 't') return; const was = r.was; r.was = null; r.D.code = bvClean(Object.assign({}, r.D, { code: t.value })).code; if (r.D.code === was) return; r.P = bvParse(r.D.code, r.D); bvMsg(r, r.P.err); bvSave(r); bvLook(r); }
function bvMsg(r, e) { if (!r.msg) return; r.msg.hidden = !e; r.msg.textContent = e ? tr('บรรทัด ', 'Line ') + (e.ln + 1) + '  ' + e.m : ''; r.errLn = e ? e.ln : -1; if (r.face === 't') bvMark(r, true); }
/* the line that runs now, or the one that is wrong */
function bvMark(r, force) {
  const w = r.w, ln = r.errLn >= 0 ? r.errLn : w && !w.end ? w.ln : -1; if (!force && ln === r.onRow) return; r.onRow = ln; if (r.face === 't') { const m = r.bar, t = r.ta; if (!m) return; m.hidden = ln < 0; m.classList.toggle('bad', r.errLn >= 0); m.style.top = 8 + ln * BV_LH - t.scrollTop + 'px'; return; }
  for (const e of r.list.querySelectorAll('.bvr.run')) e.classList.remove('run'); if (ln < 0) return; const e = r.list.querySelector('.bvr[data-ln="' + ln + '"]'); if (!e) return; e.classList.add('run'); if (!r.slid && !r.pick) { const y = e.offsetTop, a = r.list.scrollTop, h = r.list.clientHeight; if (y < a || y + e.offsetHeight > a + h) r.list.scrollTop = Math.max(0, y - h / 2); }
}
/* values of the variables and what the program printed */
function bvLog(r, force) { const w = r.w, h = r.logEl; if (!h) return; const v = w ? Object.keys(w.vars).slice(0, 8).map((k) => k + ' = ' + bvTxt(w.vars[k]).slice(0, 14)) : [], L = w ? w.log.slice(-3) : [], sig = v.join() + '|' + (w ? w.nlog : '') + L.join(); if (!force && sig === r.logSig) return; r.logSig = sig; h.textContent = ''; const a = bvEl('div', 'bvv'); if (v.length) for (const t of v) a.appendChild(bvEl('span', '', t)); else a.appendChild(bvEl('small', '', w ? tr('ค่าของตัวแปรและข้อความที่พิมพ์', 'Variables and what is printed') : tr('เล่นแล้วเห็นค่าของตัวแปรที่นี่', 'Play to see the variables here'))); const b = bvEl('div', 'bvo'); for (const t of L) b.appendChild(bvEl('div', '', t)); h.append(a, b); }

/* ---------- a board that is programmed: the box on the page (task 9.15 step 1, owner 24 Dec 2026, switch "maker", after brdcode.js) ----------
   One box of the page: { type: 'svg', svg: the still picture, maker: the design (brdcore.js) }. Versions before this one, files sent out,
   thumbnails and the history of a page show the picture. Here the box is a small workshop: the board and its parts on the left, the program
   on the right, a strip below for what is chosen. No button on any bar of the app: ready projects are in the sheet of models and in the
   search for commands. A finger or the mouse presses a button of the circuit, slides a sensor, pulls a wire from a terminal to a pin; the pen
   writes, as on every box. Nothing is drawn while nothing changes, and the program rests off screen, while the page moves and while the pen is down */
const BVR = new Map(), BVK = { raf: 0, last: 0, io: null, ac: null, osc: null, gain: null, dock: null };
const bvMine = (it) => !!it && !S.present && !S.show && !it.lock && !(typeof pageLock === 'function' && pageLock()) && !(it.by === 'teacher' && isStudentSide()) && !(typeof zoPin === 'function' && zoPin(it));
const bvDark = () => darkBg(curBg()), bvAppDark = () => { const t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && !!window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); };
function bvCss() {
  if (document.getElementById('bvCss')) return; const s = document.createElement('style'); s.id = 'bvCss'; const mono = 'ui-monospace,Menlo,Consolas,"IBM Plex Sans Thai",monospace';
  s.textContent = '.item.bvbox{padding:0;font-family:var(--ui);line-height:1.35;touch-action:none}.bvhost{position:relative;width:100%}.bvin,#bvDock{--c:#FFFFFF;--m:#F2F5FA;--f:#14181F;--s:#566274;--l:#D0D9E5;--v:#2F4BB8;--b:#B3261E;--o:#1D7350}.bvin{position:absolute;left:0;top:0;width:960px;transform-origin:0 0;box-sizing:border-box;color:var(--f);font-size:15px;user-select:none;-webkit-user-select:none}.bvin.bvdark,#bvDock.bvdark{--c:#161C26;--m:#1C2532;--f:#E9EDF3;--s:#A9B4C4;--l:#3A475B;--v:#9DB6FF;--b:#FF9C90;--o:#7BE0A8}'
    + '.bvtop{position:absolute;left:10px;top:6px;width:600px;height:44px;display:flex;gap:8px;align-items:center}.bvstage{position:absolute;left:10px;top:54px;width:600px;overflow:hidden}.bvstage canvas{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}'
    + '.bvb,.bvseg button,.bvc{font:500 15px/1.2 var(--ui);color:var(--f);background:var(--c);border:1px solid var(--l);border-radius:11px;min-height:42px;min-width:42px;padding:0 12px;white-space:nowrap;cursor:pointer;touch-action:manipulation}.bvb[aria-pressed="true"],.bvseg button[aria-pressed="true"]{background:var(--v);border-color:var(--v);color:var(--c)}.bvb.go{background:var(--v);border-color:var(--v);color:var(--c);font-weight:600;min-width:84px}.bvb.go.stop{background:var(--c);color:var(--b);border-color:var(--b)}.bvb.bad{color:var(--b)}.bvb.bvq{padding:0;width:44px;font-size:18px}.bvx{margin-left:auto}'
    + '.bvstrip{position:absolute;left:10px;bottom:10px;width:600px;min-height:98px;max-height:260px;overflow-y:auto;box-sizing:border-box;padding:8px 10px;display:flex;flex-direction:column;gap:7px;touch-action:pan-y}.bvstrip.up{background:var(--c);border:1px solid var(--l);border-radius:14px;box-shadow:0 -4px 14px rgba(20,26,34,0.12)}.bvw{display:flex;flex-wrap:wrap;align-items:center;gap:7px}.bvw b{font-weight:600}.bvw small,.bvstrip small{font-size:14px;color:var(--s)}.bvstrip p{margin:0;font-size:15px}.bvstrip p span,.bvstrip small span{display:inline-block}.bvstrip p.bad{color:var(--b);font-weight:600}'
    + '.bvstrip input[type=range]{flex:1 1 110px;min-width:0;height:42px;margin:0;accent-color:var(--v);touch-action:none}.bvstrip output{min-width:56px;text-align:right;font-weight:600;font-variant-numeric:tabular-nums}.bvdot{width:42px;padding:0;border-radius:50%;border:2px solid var(--l)}.bvdot[aria-pressed="true"]{border:4px solid var(--v)}'
    + '.bvcode{position:absolute;right:10px;top:6px;width:324px;bottom:10px;display:flex;flex-direction:column;gap:6px;touch-action:none}.bvch{display:flex;gap:8px;align-items:center;min-height:44px}.bvseg{display:flex}.bvseg button{border-radius:0;margin-left:-1px}.bvseg button:first-child{border-radius:11px 0 0 11px;margin:0}.bvseg button:last-child{border-radius:0 11px 11px 0}'
    + '.bvl{position:relative;flex:1 1 60px;min-height:60px;overflow:hidden;padding:2px 2px 16px;border-top:1px solid var(--l)}.bvr{display:flex;flex-wrap:wrap;align-items:center;gap:3px 5px;box-sizing:border-box;margin:3px 0;padding:3px 7px 3px 0;border-radius:10px;border:1.5px solid transparent;border-left:5px solid var(--k);background:var(--m);min-height:40px;width:fit-content;max-width:100%;font-size:15px}.bvr>span{padding:3px 0}.bvr>span:first-child{padding-left:8px}.k-out{--k:#2F7FD6}.k-time{--k:#E8912D}.k-loop{--k:#1E9E7A}.k-if{--k:#D14B8F}.k-var{--k:#8E57C9}.k-note{--k:#9AA7B8;color:var(--s)}button.bvb[class*=" k-"]{border-left:5px solid var(--k)}.bvr.sel{border-color:var(--v)}.bvr.run{border-color:#E08600;background:rgba(255,176,46,.22)}.bvr.lift{opacity:.45}'
    + '.bvg{align-self:stretch;width:22px;min-height:32px;padding:0;border:0;background:none;cursor:grab;touch-action:none}.bvg i{display:block;width:10px;height:14px;margin:auto;background:radial-gradient(circle,var(--s) 1.4px,transparent 1.8px) 0 0/5px 5px}.bvc{min-height:32px;min-width:32px;padding:0 8px;border-radius:9px;font-variant-numeric:tabular-nums}.bvr.k-note .bvc{white-space:normal;text-align:left;flex:0 1 auto;max-width:250px;overflow:hidden}.bvc.part{color:var(--v);font-weight:600}.bvc.var{color:#8E57C9;font-weight:600}.bvc.op{border-color:transparent;background:none;padding:0 4px;min-width:24px}.bvc.on{border-color:var(--v);box-shadow:0 0 0 1.5px var(--v)}.bvgrp{display:inline-flex;flex-wrap:wrap;align-items:center;gap:3px;padding:1px 3px;border-radius:11px;background:rgba(47,75,184,.10)}.bvin1{display:block;font:500 14px/1.2 var(--ui);min-height:36px;margin-top:3px;padding:0 12px;border:1.5px dashed var(--l);border-radius:10px;background:none;color:var(--s);cursor:pointer}.bvdrop{position:absolute;right:0;height:4px;border-radius:2px;background:var(--v)}.bvnone{padding:14px 6px;color:var(--s)}'
    + '.bvt{position:relative;flex:1 1 60px;min-height:60px;overflow:hidden;border:1px solid var(--l);border-radius:12px}.bvt textarea{position:absolute;left:0;top:0;width:100%;height:100%;box-sizing:border-box;margin:0;border:0;outline:0;resize:none;padding:8px 10px;background:none;color:var(--f);font:15px/23px ' + mono + ';white-space:pre;overflow:auto;touch-action:pan-x pan-y;user-select:text;-webkit-user-select:text}.bvhl{position:absolute;left:0;right:0;height:23px;background:rgba(255,176,46,.32)}.bvhl.bad{background:rgba(226,72,61,.26)}'
    + '.bvm{color:var(--b);font-size:14.5px;font-weight:600}.bvp{max-height:236px;overflow-y:auto;display:flex;flex-direction:column;gap:7px;padding:8px 0;border-top:1px solid var(--l);touch-action:pan-y}.bvp>*{flex:none}.bvp .bvb{min-height:40px;padding:0 10px}.bvp input,.bvstrip input[type=text]{box-sizing:border-box;min-height:42px;border-radius:11px;border:1.5px solid var(--v);background:var(--c);color:var(--f);font-size:16px;padding:0 8px;user-select:text;-webkit-user-select:text}.bvn{width:86px;text-align:center}.bvs{flex:1 1 150px;min-width:0}.bvb.part{color:var(--v)}.bvb.var{color:#8E57C9}.bvb.part[aria-pressed="true"],.bvb.var[aria-pressed="true"]{color:var(--c)}.bvi{display:grid;grid-template-columns:repeat(5,6px);gap:2px;padding:5px 9px}.bvi i{width:6px;height:6px;border-radius:1.5px;background:var(--l)}.bvi i.on{background:#E2483D}'
    + '.bvlog{flex:none;height:84px;overflow:hidden;border-top:1px solid var(--l);padding-top:5px;font-size:14px}.bvv{display:flex;flex-wrap:wrap;gap:3px 12px;max-height:40px;overflow:hidden;font-variant-numeric:tabular-nums;font-weight:600}.bvv span{white-space:nowrap}.bvv small{font-weight:400;font-size:14px;color:var(--s)}.bvo{font:13.5px/19px ' + mono + ';color:var(--s);margin-top:2px}.bvo div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '#bvDock{position:fixed;z-index:18;left:0;right:0;top:calc(12 * var(--vh, 1vh));bottom:var(--kb,0px);box-sizing:border-box;padding:8px 10px;background:var(--c);color:var(--f);border-top:1px solid var(--l);border-radius:16px 16px 0 0;box-shadow:0 -6px 22px rgba(20,26,34,.22);font:15px/1.35 var(--ui);display:grid;gap:8px;grid-template:"s" auto "t" auto "c" minmax(0,1fr)/minmax(0,1fr)}.bvsh{grid-area:s;position:relative;overflow:hidden;justify-self:center}#bvDock .bvstage{background:var(--m);border-radius:14px;left:0;top:0;transform-origin:0 0}#bvDock .bvtop{grid-area:t;position:static;width:100%;height:auto;gap:5px;overflow-x:auto;touch-action:pan-x}#bvDock .bvcode,#bvDock .bvstrip{grid-area:c;position:static;width:100%;height:100%;max-height:none;min-height:0}#bvDock .bvstrip{padding:0;border:0;box-shadow:none}#bvDock:not(.bvpart) .bvstrip,#bvDock.bvpart .bvcode{display:none}.kbup #bvDock .bvsh{display:none}'
    + '#bvDock .bvb,#bvDock .bvseg button{min-height:44px;min-width:44px}#bvDock .bvtop .bvb{padding:0 7px;flex:none}#bvDock .bvtop .bvb.go{min-width:64px}#bvDock .bvr{min-height:48px}#bvDock .bvg{width:32px;height:44px}#bvDock .bvc,#bvDock .bvin1{min-height:44px;min-width:40px}#bvDock .bvc.op{min-width:32px}#bvDock .bvn,#bvDock .bvstrip input{min-height:44px}#bvDock .bvlog{height:66px}@media (max-height:520px) and (orientation:landscape){#bvDock{grid-template:"s c" auto "t c" auto ". c" 1fr/auto minmax(0,1fr);column-gap:14px}}'
    + '.bvstillb{position:absolute;inset:0}.bvstillb svg{display:block;width:100%;height:100%}.bvview .bvtop,.bvview .bvstrip,.bvview .bvch{display:none}'; document.head.appendChild(s);
}

/* ---------- building ---------- */
function bvBuild(d, it) {
  bvCss(); const id = it.id, js = JSON.stringify(it.maker); let r = BVR.get(id); if (!r) { r = { id, face: store_ls.get('tp-bv-face') === 't' ? 't' : 'b', sel: '', vis: true, down: {}, own: {}, k: 0 }; BVR.set(id, r); }
  for (const [k, q] of BVR) if (q !== r && q.d && !q.d.isConnected && !findItem(k)) bvGone(q); const D = r.js === js ? r.D : bvClean(it.maker), fresh = r.js !== js; r.d = d; r.it = it; r.mine = bvMine(it) && !it.still; r.js = js; if (fresh) { if (r.w) bvHalt(r); r.D = D; r.P = bvParse(D.code, D); r.tree = null; r.pick = null; if (r.sel !== '#board' && !D.p.some((p) => p.i === r.sel)) r.sel = ''; }
  d.textContent = ''; d.classList.remove('svg'); d.classList.add('live', 'no-ink', 'bvbox'); const host = r.host = bvEl('div', 'bvhost'), inn = r.inn = bvEl('div', 'bvin'); d.appendChild(host); host.appendChild(inn);
  r.top = bvEl('div', 'bvtop'); r.stage = bvEl('div', 'bvstage'); r.cb = bvEl('canvas'); r.cl = bvEl('canvas'); r.stage.append(r.cb, r.cl); r.stage.setAttribute('role', 'img'); r.strip = bvEl('div', 'bvstrip'); const keep = r.code; if (!keep) { r.code = bvEl('div', 'bvcode'); bvListHands(r, r.code); }
  if (r.docked) bvFill(r); else inn.append(r.top, r.stage, r.strip, r.code);
  for (const t of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'dblclick']) for (const e of [r.top, r.strip, r.code]) if (!e._bv || !e._bv[t]) { (e._bv = e._bv || {})[t] = 1; e.addEventListener(t, (q) => { if (q.type !== 'pointerdown' || q.pointerType !== 'pen' || q.target.closest('button,input,textarea')) q.stopPropagation(); }, { passive: true }); }
  inn.classList.toggle('bvview', !!(S.present || S.show)); r.L = bvLay(D); r.warn = r.warn || []; if (!S.present && !S.show) bvHands(r); bvSize(r); if (!keep || fresh || !r.mine) bvCodeUI(r); bvTop(r); bvLook(r);
  if (!BVK.io && window.IntersectionObserver) BVK.io = new IntersectionObserver((l) => { for (const x of l) for (const q of BVR.values()) if (q.host === x.target) { q.vis = x.isIntersecting || !!q.docked; if (q.vis) { q.need = 2; bvKick(); } else bvHush1(); } }); if (BVK.io) BVK.io.observe(host);
  if (window.ResizeObserver) { if (r.ro) r.ro.disconnect(); r.ro = new ResizeObserver(() => { bvSize(r); r.need = 2; bvKick(); }); r.ro.observe(host); }
}
function bvGone(r) { bvHalt(r); if (r.docked) bvUndock(r); if (r.ro) r.ro.disconnect(); for (const c of [r.cb, r.cl]) if (c) c.width = c.height = 1; BVR.delete(r.id); }
/* the inside has a fixed size of its own and is made to fit the box */
function bvSize(r) { const H = r.H = bvHeight(r.D), w = r.host.clientWidth || r.it.w || BV_W, k = w / BV_W; r.zoom = k; r.inn.style.height = H + 'px'; r.inn.style.transform = Math.abs(k - 1) < 0.001 ? '' : 'scale(' + k + ')'; r.host.style.height = H * k + 'px'; r.stage.style.height = H - BV_TOP - BV_FOOT + 'px'; r.inn.classList.toggle('bvdark', bvDark()); if (r.docked) bvFit(r); }
/* everything that hangs on the design is looked at again */
function bvLook(r) { r.L = bvLay(r.D); r.warn = bvCheck(r.D, r.P); r.need = 2; r.stage.setAttribute('aria-label', bvAlt(r.D)); bvStrip(r); bvKick(); }
const bvAlt = (D) => tr('บอร์ด ', 'Board ') + BV_BOARDS[D.b].n + ' ' + D.p.map((p) => bvPartName(p.k) + ' ' + p.n).join(', ') + (D.code ? ' ' + tr('โปรแกรม ', 'program: ') + D.code.slice(0, 400).replace(/\s+/g, ' ') : '');
/* kept with the page: one step of undo; quiet for what a sensor was left at. In a box that is not one's own the change stays here */
function bvSave(r, quiet) {
  const it = findItem(r.id); if (!it || !bvMine(it)) return; const D = bvClean(r.D), js = JSON.stringify(D); if (js === r.js) return; let st = null; try { st = bvStill(D, bvDark()); } catch (e) { st = null; } r.js = js; r.D.p.forEach((p) => p); 
  const put = (x) => { x.maker = JSON.parse(js); if (st) x.svg = st.svg; x.alt = bvAlt(D); }, sig = (x) => { if (r.d) r.d._sig = JSON.stringify(Object.assign({}, x, { x: 0, y: 0, w: 0 })); }; if (quiet) { put(it); sig(it); savePage(); return; }
  const was = clone(S.page.items || []), items = clone(was), x = items.find((t) => t.id === r.id); if (!x) return; put(x); sig(x); setItems(items, was); if (r.d && r.d.isConnected) bvSize(r);
}
const bvAct = (r, f) => { bvHalt(r, true); f(r.D); r.P = bvParse(r.D.code, r.D); r.tree = null; bvSave(r); if (r.face === 'b') { bvBlocks(r); bvPane(r); } else bvMsg(r, r.P.err); bvTop(r); bvLook(r); };

/* ---------- playing ---------- */
function bvPlay(r) {
  if (r.w) { bvHalt(r); return; } bvTextDone(r); for (const q of BVR.values()) if (q !== r && q.w) bvHalt(q); r.P = bvParse(r.D.code, r.D); bvMsg(r, r.P.err); if (r.P.err) { if (!r.docked && bvNeedDock(r)) bvDock(r); return; }
  r.said = 0; r.w = bvRun(r.D); r.w.own = r.own; r.w.down = r.down; r.pick = null; if (r.pane) r.pane.hidden = true; if (r.face === 'b') bvBlocks(r); if (bvLoud(r)) bvAudio(); bvTop(r); r.need = 2; bvLog(r, true); BVK.last = 0; bvKick(); if (r.w.gone) { r.sel = r.sel || (r.warn[0] && r.warn[0].i) || ''; bvStrip(r); }
}
function bvHalt(r, quiet) { if (!r.w) return; r.w = null; r.down = {}; r.own = {}; bvHush1(); r.need = 2; if (r.host) { bvTop(r); if (!quiet || r.face === 'b') bvMark(r, true); bvLog(r, true); } bvKick(); }
const bvLoud = (r) => /(^|\n)\s*tone\b/i.test(r.D.code);
function bvAudio() { try { const K = window.AudioContext || window.webkitAudioContext; if (!K || store_ls.get('tp-bv-mute')) return; if (!BVK.ac) { BVK.ac = new K(); BVK.osc = BVK.ac.createOscillator(); BVK.osc.type = 'square'; const f = BVK.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600; BVK.gain = BVK.ac.createGain(); BVK.gain.gain.value = 0; BVK.osc.connect(f); f.connect(BVK.gain); BVK.gain.connect(BVK.ac.destination); BVK.osc.start(); } if (BVK.ac.state !== 'running') BVK.ac.resume(); } catch (e) { BVK.ac = null; } }
function bvHear(f) { if (!BVK.ac) return; const t = BVK.ac.currentTime; if (f) BVK.osc.frequency.setValueAtTime(f, t); BVK.gain.gain.setTargetAtTime(f && !store_ls.get('tp-bv-mute') ? 0.035 : 0, t, 0.008); BVK.f = f; }
const bvHush1 = () => { if (BVK.f) bvHear(0); };
function bvKick() { if (!BVK.raf) BVK.raf = requestAnimationFrame(bvTick); }
function bvTick(ts) {
  BVK.raf = 0; let more = false; const el = BVK.last ? ts - BVK.last : 33; if (el < 30) { BVK.raf = requestAnimationFrame(bvTick); return; } BVK.last = ts; const rest = document.hidden || panMoving() || S.penDown > 0 || !animOn();
  for (const r of [...BVR.values()]) {
    if (!r.d || !r.d.isConnected) { if (!findItem(r.id)) bvGone(r); else if (r.w) bvHalt(r, true); continue; } if (!r.vis && !r.need) { if (r.w) more = more || false; continue; }
    let live = r.need > 0; if (r.w && r.vis && !rest) { bvGo(r, Math.min(0.05, el / 1000)); live = live || bvSeen(r); more = true; } else if (r.w && r.vis) more = true; if (r.w && rest) bvHush1(); if (live && r.vis) bvPaint(r, r.need > 1); if (live) r.need = 0;
  } if (more && !document.hidden) BVK.raf = requestAnimationFrame(bvTick); else BVK.last = 0;
}
/* the run goes on; tests call this themselves */
function bvGo(r, dt) { const w = r.w; bvStep(w, dt); const f = w.err || w.end && !Object.keys(w.tone).length ? 0 : bvTones(w)[0] || 0; if (f !== BVK.f) bvHear(f); bvMark(r); if (w.err && !r.said) { r.said = 1; bvMsg(r, w.err); } if (!w.err) r.said = 0; const n = Math.floor(w.t0 * 6); if (n !== r.logAt) { r.logAt = n; bvLog(r); } }
/* does anything look different from the last picture */
function bvSeen(r) { const w = r.w, k = JSON.stringify([Object.values(w.led).map((i) => Math.round(bvGlow(i) * 40)), Object.values(w.spin).map((s) => (s.v > 0.02 ? Math.round(s.a * 40) : 0)), Object.values(w.ang).map(Math.round), w.lcd, bvScreen(w), Object.keys(w.tone), w.pinKey || (w.pinKey = JSON.stringify(w.pins)), w.gone]); if (k === r.seen) return false; r.seen = k; return true; }
function bvPaint(r, base) {
  const st = r.stage, box = st.getBoundingClientRect(); if (!box.width) return; const w = BV_SW, h = st.offsetHeight, k0 = r.L.k, res = Math.min((box.width / w) * Math.min(window.devicePixelRatio || 1, 2), Math.sqrt(1.6e6 / (w * h))), T = bvTheme(bvDark()); if (!r.docked) T.mat = bgHex(curBg()); /* nothing behind the board: the words are cut out of the wires with the colour of the paper */ if (Math.abs(res - r.k) > r.k * 0.08 || r.cb.width < 2 || r.cb._h !== h) { r.k = res; for (const c of [r.cb, r.cl]) { c.width = Math.round(w * res); c.height = Math.round(h * res); c._h = h; } base = true; } r.ox = r.L.ox; r.oy = r.L.oy; r.pk = k0;
  const open = (c) => { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(r.k * k0, 0, 0, r.k * k0, r.ox * r.k, r.oy * r.k); return ckPen(x); }; if (base) bvBase(open(r.cb), r.D, r.L, T, { sel: r.mine || r.sel ? r.sel : '', warn: r.warn, pick: r.term ? [r.sel, r.term] : null });
  const g = open(r.cl); bvLive(g, r.D, r.L, T, r.w, { down: r.down, own: r.own }); if (r.pull) { const p = r.pull, a = r.L.parts[p.i].t[p.k]; g.line(bvCubic(a, [a[0], (a[1] + p.y) / 2], [p.x, (a[1] + p.y) / 2], [p.x, p.y]), { c: T.v, w: 4, d: p.to ? null : [7, 6] }); g.circ(p.x, p.y, p.to ? 11 : 6, { c: T.v, w: 3 }); } if (r.lift) { const Q = r.L.parts[r.lift.i], x = r.lift.x - Q.cx, y = r.lift.y - Q.y - 40; const G = bvMoved(g, x, y, 1), q = r.D.p.find((p) => p.i === r.lift.i); g.line(bvBox(Q.x + x, Q.y + y - 6, Q.w, Q.h + 10, 13), { f: T.card, c: T.v, w: 2, z: 1, al: 0.92 }); bvPartBase(G, q, Q, T); }
}
/* the page was enlarged */
function bvRedraw() { for (const r of BVR.values()) if (r.d && r.d.isConnected) { bvSize(r); r.need = 2; } bvKick(); }

/* ---------- the row on top and the strip below ---------- */
/* its versions (invlog.js): on the bar, or under the name of the board where the bar has no room */
const bvThin = (r) => r.docked && innerWidth < 600, bvVers = (r, h) => { if (r.mine && ivOn()) h.appendChild(bvBtn(tr('รุ่น', 'Versions'), () => { bvTextDone(r); ivOpen(r.id); }, 'bvb')); };
function bvTop(r) {
  const h = r.top; if (!h) return; h.textContent = ''; const go = bvBtn(r.w ? tr('หยุด', 'Stop') : tr('เล่น', 'Play'), () => bvPlay(r), 'bvb go' + (r.w ? ' stop' : '')); h.appendChild(go); const dock = (s) => () => { bvPickPart(r, r.sel === s ? '' : s); };
  h.appendChild(bvBtn(BV_BOARDS[r.D.b].n, dock('#board'), 'bvb', r.sel === '#board')); if (r.mine) h.appendChild(bvBtn(tr('เพิ่มอุปกรณ์', 'Add a part'), dock('#add'), 'bvb', r.sel === '#add'));
  if (bvLoud(r)) h.appendChild(bvBtn(tr('เสียง', 'Sound'), () => { const on = !store_ls.get('tp-bv-mute'); store_ls.set('tp-bv-mute', on ? '1' : ''); if (!on) bvAudio(); bvHear(0); BVK.f = -1; bvTop(r); }, 'bvb', !store_ls.get('tp-bv-mute')));
  const b = bvBtn(tr('ส่งออกโค้ด', 'Export the code'), () => bvOut(r), 'bvb bvx'); h.appendChild(b); if (!bvThin(r)) bvVers(r, h);
}
/* Thai on lines that part at spaces only */
const bvLines = (tag, cls, t) => { const e = bvEl(tag, cls); String(t).split(' ').filter(Boolean).forEach((w, i) => { if (i) e.appendChild(document.createTextNode(' ')); e.appendChild(bvEl('span', '', w)); }); return e; };
function bvPickPart(r, i) { r.sel = i; r.term = null; if (i && !r.docked && bvNeedDock(r)) bvDock(r); r.need = 2; bvStrip(r); bvTop(r); bvKick(); }
function bvStrip(r) {
  const h = r.strip; if (!h) return; bvStrip1(r); if (!r.docked) return; BVK.dock.classList.toggle('bvpart', !!r.sel); const f = h.querySelector('.bvw'), b = bvBtn(tr('เสร็จ', 'Done'), () => bvUndock(r), 'bvb bvx');
  if (f && !f.querySelector('input,.bvb')) f.appendChild(b); else { const e = bvEl('div', 'bvw'); e.appendChild(b); h.insertBefore(e, h.firstChild); }
}
function bvStrip1(r) {
  const h = r.strip; const D = r.D, B = BV_BOARDS[D.b]; h.textContent = ''; const row = (...L) => { const e = bvEl('div', 'bvw'); e.append(...L.filter(Boolean)); h.appendChild(e); return e; }, say = (x) => { h.appendChild(bvLines('p', 'bad', x.s)); if (x.w) h.appendChild(bvLines('small', '', x.w)); }, act = (f) => () => bvAct(r, f); h.classList.toggle('up', !!r.sel);
  const slide = (n, lo, hi, get, set, unit) => { const i = bvEl('input'), o = bvEl('output'); i.type = 'range'; i.min = lo; i.max = hi; i.step = 1; i.value = get(); i.setAttribute('aria-label', n); const up = () => { o.textContent = Math.round(get()) + (unit === '%' || unit === '°' ? '' : '\u00a0') + unit; }; up(); i.oninput = () => { set(+i.value); up(); }; i.onchange = () => bvSave(r, true); r.sync = () => { i.value = get(); up(); }; return row(n ? bvEl('b', '', n) : null, i, o); }; r.sync = null;
  if (r.sel === '#add') { row(...BV_ORDER.map((k) => bvBtn(bvPartName(k), () => { let p = null; bvAct(r, (d) => { p = bvAdd(d, k); }); if (!p) { toast(tr('บอร์ดหนึ่งใส่อุปกรณ์ได้ไม่เกิน ', 'A board takes at most ') + BV_MAX + tr('\u00a0ชิ้น', ' parts')); return; } bvPickPart(r, p.i); }))); return; }
  if (r.sel === '#board') {
    const a = bvAdvise(D, r.P); if (r.mine) row(...Object.keys(BV_BOARDS).map((b) => bvBtn(BV_BOARDS[b].n, () => { if (b !== D.b) bvAct(r, (d) => bvBoard(d, b)); }, 'bvb', b === D.b))); h.appendChild(bvLines('p', '', tr('แนะนำ ', 'Suggested: ') + BV_BOARDS[a.b].n.replace(' ', '\u00a0') + tr(' เพราะ', ' because ') + a.why)); if (bvThin(r)) bvVers(r, h); const e = D.env, set = (k) => (v) => { e[k] = v; if (r.w) r.w.env[k] = v; };
    if (D.b === 'mbit') { slide(tr('แสงรอบบอร์ด', 'Light round the board'), 0, 100, () => e.l, set('l'), '%'); slide(tr('อุณหภูมิ', 'Temperature'), -10, 60, () => e.c, set('c'), '°C'); slide(tr('เอียงซ้ายขวา', 'Tilt left and right'), -90, 90, () => e.x, set('x'), '°'); slide(tr('เอียงหน้าหลัง', 'Tilt to and fro'), -90, 90, () => e.y, set('y'), '°'); }
    h.appendChild(bvLines('small', '', tr('ไฟ ', 'Works at ') + B.v + '\u00a0V ' + tr('ขาละไม่เกิน ', 'at most ') + B.io * 1000 + '\u00a0mA' + tr(' ', ' a pin. ') + tr('จำลองพฤติกรรมของบอร์ดและอุปกรณ์ ไม่ใช่ชิปทุกบิต และไม่รับรองความปลอดภัยของวงจรจริง', 'This imitates how the board and parts behave, not every bit of the chip, and does not warrant that a real circuit is safe'))); return;
  }
  const p = D.p.find((q) => q.i === r.sel); if (!p) { if (r.warn[0]) { say(r.warn[0]); return; } h.appendChild(bvLines('small', '', D.p.length ? tr('เล่นแล้วแตะปุ่ม หรือลากค่าบนเซนเซอร์ แตะอุปกรณ์เพื่อดูการต่อสาย', 'Play, then press a button or slide a sensor. Tap a part to see its wires') : D.b === 'mbit' ? tr('เล่นแล้วแตะปุ่ม A หรือ B บนบอร์ด', 'Play, then press A or B on the board') : tr('แตะ เพิ่มอุปกรณ์ สายต่อให้เอง', 'Tap Add a part: the wires find their pins'))); return; }
  const P = BV_PARTS[p.k], W = r.warn.filter((x) => x.i === p.i); if (P.hi) slide(bvPartName(p.k) + ' ' + p.n, P.lo, P.hi, () => p.q, (v) => bvSense(r, p, v), P.rd); else row(bvEl('b', '', p.k === 'led' ? p.n : bvPartName(p.k) + ' ' + p.n), ...(p.k === 'led' && r.mine ? Object.keys(BV_COLS).map((c) => { const b = bvBtn('', act(() => { p.c = c; }), 'bvb bvdot', p.c === c); b.style.background = BV_COLS[c][0]; b.setAttribute('aria-label', { r: tr('แดง', 'Red'), y: tr('เหลือง', 'Yellow'), g: tr('เขียว', 'Green'), b: tr('น้ำเงิน', 'Blue'), w: tr('ขาว', 'White') }[c]); return b; }) : [])); if (W[0]) say(W[0]);
  if (!r.mine) return; const go = (x) => { if (!x) return tr('ว่าง', 'free'); if (x === 'VCC') return D.b === 'uno' ? '5V' : '3V'; const z = bvKey(D, x); return z ? (z[0] ? z[0].n + ' ' + bvTerms(z[0]).find((t) => t[0] === z[1])[1] : '') : x.replace(/^D/, ''); };
  const wr = row(bvEl('small', '', tr('สาย', 'Wires')), ...bvTerms(p).map(([k, m]) => bvBtn(m + '  ' + go(p.t[k]), () => { r.term = r.term === k ? null : k; r.need = 2; bvStrip(r); bvKick(); }, 'bvb', r.term === k)));
  if (r.term && bvTerms(p).some((x) => x[0] === r.term)) { const set = (x) => bvBtn(go(x), act(() => { if (x) p.t[r.term] = x; else delete p.t[r.term]; }), 'bvb', (p.t[r.term] || '') === (x || '')); row(...['GND', 'VCC'].concat(D.p.filter((q) => q.k === 'pak' && q !== p).map((q) => q.i + '.p'), bvPins(D.b), ['']).map(set)); return; }
  wr.append(...[p.k === 'led' ? bvBtn(tr('ตัวต้านทาน 330\u00a0Ω', 'Resistor 330\u00a0Ω'), act((d) => bvBare(d, p, !p.x)), 'bvb', !p.x) : p.k === 'mot' ? bvBtn(tr('ตัวขับ', 'Driver'), act((d) => bvBare(d, p, !p.x)), 'bvb', !p.x) : p.k === 'pmp' ? bvBtn(tr('รีเลย์', 'Relay'), act((d) => bvBare(d, p, !p.x)), 'bvb', !p.x) : null, bvBtn(tr('ต่อสายให้ใหม่', 'Wire it for me'), act((d) => { bvWire(d, p); })), bvBtn(tr('ลบ', 'Delete'), () => { const n = p.n; r.sel = ''; bvAct(r, (d) => bvDrop(d, p.i)); if (r.P.err && r.D.code.toUpperCase().includes(n)) bvMsg(r, r.P.err); }, 'bvb bad')].filter(Boolean));
}
/* what a sensor meets now */
function bvSense(r, p, v) { const P = BV_PARTS[p.k]; p.q = Math.max(P.lo, Math.min(P.hi, Math.round(v))); if (r.w) r.w.q[p.i] = p.q; r.need = 2; bvKick(); }
function bvOut(r) { bvTextDone(r); const o = bvExport(bvClean(r.D)); if (o.err) { bvMsg(r, o.err); toast(tr('แก้บรรทัดที่ผิดก่อน แล้วส่งออกอีกครั้ง', 'Mend the wrong line first, then export')); return; } const f = { name: expBase(r.D.t || BV_BOARDS[r.D.b].n.replace(/[^\w ]/g, ''), 'BURIN board').replace(/\s+/g, '_') + '.' + o.ext, blob: new Blob([o.text], { type: 'text/plain;charset=utf-8' }) }; if (expToOn()) expToSheet([f], o.ext === 'ino' ? tr('โค้ด Arduino', 'Arduino code') : tr('โค้ด MicroPython', 'MicroPython code')); else saveFile(f.name, f.blob); ivMade(r.id); }

/* where the box is shown small (a phone, a page in half a screen, an iPad upright) nothing in it could be read or tapped: a tap on it brings the
   whole workshop up in a sheet at the size of a finger, the circuit on top and always in sight, its row, and under it the program or what is
   chosen on the circuit. In the box stays the still picture. "เสร็จ", or a tap on the page, puts it back; what runs goes on running */
const bvNeedDock = (r) => r.host.getBoundingClientRect().width / BV_W < 0.9;
function bvDock(r) { bvUndock(null, true); const d = BVK.dock = bvEl('div', 'no-ink' + (bvAppDark() ? ' bvdark' : '')); d.id = 'bvDock'; d._r = r; r.docked = true; r.vis = true; document.body.appendChild(d); bvFill(r); bvCodeUI(r); bvStrip(r); bvTop(r); r.need = 2; bvKick(); }
function bvFill(r) { const d = BVK.dock, h = bvEl('div', 'bvsh'), b = bvEl('div', 'bvstillb'); d.textContent = ''; h.appendChild(r.stage); r.sh = h; d.append(h, r.top, r.strip, r.code); r.inn.textContent = ''; try { b.innerHTML = cleanSvg(bvStill(r.D, bvDark()).svg); } catch (e) { b.textContent = ''; } r.inn.appendChild(b); bvFit(r); }
/* the circuit as large as the sheet has room for: its whole width, at most two fifths of the height */
function bvFit(r) { const h = r.stage.offsetHeight || r.H - BV_TOP - BV_FOOT, wide = window.innerHeight <= 520 && window.innerWidth > window.innerHeight, k = Math.min(((wide ? 0.5 : 1) * window.innerWidth - 20) / BV_SW, window.innerHeight * (wide ? 0.55 : 0.34) / h, 1.2); r.stage.style.transform = 'scale(' + k.toFixed(4) + ')'; r.sh.style.width = Math.round(BV_SW * k) + 'px'; r.sh.style.height = Math.round(h * k) + 'px'; }
function bvUndock(r, all) { const d = BVK.dock, q = d && d._r; if (!d || (!all && q !== r)) return; bvTextDone(q); q.pick = null; q.sel = ''; q.term = null; delete q.docked; d.remove(); BVK.dock = null; q.stage.style.transform = ''; if (!q.d || !q.d.isConnected) return; q.inn.textContent = ''; q.inn.append(q.top, q.stage, q.strip, q.code); bvCodeUI(q); bvStrip(q); bvTop(q); q.need = 2; if (BVK.io) { BVK.io.unobserve(q.host); BVK.io.observe(q.host); } bvKick(); }
window.addEventListener('resize', () => { const q = BVK.dock && BVK.dock._r; if (q) { bvFit(q); q.need = 2; bvKick(); } });
/* a tap on the small box, wherever it lands: not the pen, not a tool that means something else */
function bvTapUp(r) {
  let q = null; r.inn.addEventListener('pointerdown', (e) => {
    q = r.docked || !bvNeedDock(r) || S.present || S.show || e.pointerType === 'pen' || e.button > 0 || S.tool === 'lasso' || S.tool === 'laser' || (S.sel && S.sel.items.includes(r.id)) || e.target.closest('.bvtop .bvb') ? null : [e.pointerId, e.clientX, e.clientY, e.timeStamp]; if (!q) return;
    const up = (v) => { if (!q || v.pointerId !== q[0]) return; window.removeEventListener('pointerup', up, true); const o = q; q = null; if (v.timeStamp - o[3] > 400 || Math.hypot(v.clientX - o[1], v.clientY - o[2]) > 10) return; setTimeout(() => { if (!r.docked && r.inn.isConnected && findItem(r.id)) bvDock(r); }, 30); }; window.addEventListener('pointerup', up, true);
  }, true);
}
document.addEventListener('pointerdown', (e) => { const d = BVK.dock; if (!d || d.contains(e.target) || !e.target.closest('#tabRow,.top,#stage')) return; bvUndock(d._r); }, true);

/* ---------- the hand on the circuit ---------- */
function bvAt(r, e) { const b = r.stage.getBoundingClientRect(), z = b.width / BV_SW; return [((e.clientX - b.left) / z - r.ox) / r.pk, ((e.clientY - b.top) / z - r.oy) / r.pk, 1 / (z * r.pk)]; }
/* what is under a point: a terminal, a part, a button of the board, the board */
function bvHit(r, x, y, k, touch) {
  const L = r.L, D = r.D, m = (touch ? 15 : 9) * Math.min(k, 2.4); let best = null, bd = Math.min(24, 9 + m); if (r.mine) for (const p of D.p) for (const [t] of bvTerms(p)) { const q = L.parts[p.i].t[t], out = L.parts[p.i].r ? y < q[1] + 7 : y > q[1] - 7, d = Math.hypot(x - q[0], y - q[1]); if (out && d < bd) { bd = d; best = { k: 'term', p, t }; } } if (best) return best;
  for (const p of D.p) { const Q = L.parts[p.i]; if (x > Q.x - 2 && x < Q.x + Q.w + 2 && y > Q.y - 26 && y < Q.y + Q.h + 6 + (Q.r ? 34 : 0)) return { k: 'part', p }; }
  if (x > L.bx && x < L.bx + L.bw && y > L.by && y < L.by + L.bh) { if (D.b === 'mbit') for (const [n, s] of [['a', -1], ['b', 1]]) if (Math.abs(x - (L.bx + L.bw / 2 - 26 + s * 72)) < 24 && Math.abs(y - L.by - 68) < 26) return { k: 'own', n }; return { k: 'board' }; } return null;
}
/* where a pulled wire would be joined */
function bvEnd(r, p, x, y, k) { const L = r.L; let best = '', bd = Math.max(20, 22 * Math.min(k, 2)); const t = (n, q, w) => { const d = Math.hypot(x - q[0], y - q[1]) * (w || 1); if (d < bd) { bd = d; best = n; } }; for (const n in L.pins) t(n, L.pins[n]); t('VCC', L.pad.VCC); t('GND', L.pad.GND); for (const R of [L.r0, L.r1]) if (x > 14 && x < L.sx + 12) { t('VCC', [x, R[0]], 2.2); t('GND', [x, R[1]], 2.2); } for (const q of r.D.p) if (q !== p) for (const [e] of bvTerms(q)) t(q.i + '.' + e, L.parts[q.i].t[e]); return best; }
function bvHands(r) {
  const st = r.stage; st.addEventListener('pointerdown', (e) => {
    if (r.act || (!r.docked && bvNeedDock(r)) /* too small to be used: the tap brings the sheet */ || (S.sel && S.sel.items.includes(r.id)) || S.tool === 'lasso' || S.tool === 'laser' || e.pointerType === 'pen' && S.tool !== 'text' || (e.pointerType === 'mouse' && e.button !== 0) || (e.pointerType === 'touch' && S.penDown > 0)) return; if (S.tool === 'eraser' && e.pointerType === 'mouse') return;
    const [x, y, k] = bvAt(r, e), h = bvHit(r, x, y, k, e.pointerType === 'touch'); if (!h) { if (r.sel) bvPickPart(r, ''); return; } e.stopPropagation(); e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); const id = e.pointerId, A = r.act = { h, x0: e.clientX, y0: e.clientY, moved: false, t: performance.now() }, sens = h.k === 'part' && BV_PARTS[h.p.k].hi;
    const onSlide = sens && (() => { const s = bvSlide(h.p, r.L.parts[h.p.i]); return y > s.y - 16; })(), q0 = sens ? h.p.q : 0, span = sens ? bvSlide(h.p, r.L.parts[h.p.i]) : null, val = (X) => { const P = BV_PARTS[h.p.k]; return P.lo + (X - span.a) / (span.b - span.a) * (P.hi - P.lo); }; if (onSlide) { bvSense(r, h.p, val(x)); if (r.sync && r.sel === h.p.i) r.sync(); }
    if (h.k === 'part' && h.p.k === 'btn' && r.w) { r.down = Object.assign({}, r.down, { [h.p.i]: 1 }); r.w.down = r.down; r.need = 1; bvKick(); } if (h.k === 'own') { r.own[h.n] = 1; r.need = 1; bvKick(); }
    const hold = r.mine && h.k === 'part' && !r.w ? setTimeout(() => { if (!A.moved) { A.lift = true; r.lift = { i: h.p.i, x, y }; r.need = 1; bvKick(); } }, 380) : 0;
    const mv = (q) => { if (q.pointerId !== id) return; if (!A.moved && Math.hypot(q.clientX - A.x0, q.clientY - A.y0) < 6) return; q.preventDefault(); A.moved = true; const [X, Y, K] = bvAt(r, q); if (A.lift) { r.lift.x = X; r.lift.y = Y; } else { clearTimeout(hold); if (h.k === 'term') { const to = bvEnd(r, h.p, X, Y, K), L = r.L, z = to && (L.pins[to] || (L.pad[to] && (Math.hypot(X - L.pad[to][0], Y - L.pad[to][1]) < 24 ? L.pad[to] : [X, (Math.abs(Y - L.r0[0]) < 40 ? L.r0 : L.r1)[to === 'VCC' ? 0 : 1]])) || (() => { const w = bvKey(r.D, to); return w && L.parts[w[0].i].t[w[1]]; })()); r.pull = { i: h.p.i, k: h.t, x: z ? z[0] : X, y: z ? z[1] : Y, to }; } else if (sens) { bvSense(r, h.p, onSlide ? val(X) : q0 + (X - x) / (span.b - span.a) * (BV_PARTS[h.p.k].hi - BV_PARTS[h.p.k].lo)); if (r.sync && r.sel === h.p.i) r.sync(); } } r.need = Math.max(r.need || 0, 1); bvKick(); };
    const up = (q) => {
      if (q.pointerId !== id) return; clearTimeout(hold); window.removeEventListener('pointermove', mv, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); r.act = null; const ok = q.type === 'pointerup'; if (r.w && Object.keys(r.down).length) { const d = Object.assign({}, r.down), i = h.k === 'part' && h.p.i; delete d[i]; r.down = d; r.w.down = d; } if (h.k === 'own') delete r.own[h.n]; r.need = 2; bvKick();
      if (A.lift) { const z = r.lift; r.lift = null; if (ok && A.moved) bvAct(r, (D) => bvPlace(D, h.p, 10 + r.L.ox + z.x * r.L.k, BV_TOP + r.L.oy + z.y * r.L.k)); return; }
      if (h.k === 'term') { const w = r.pull; r.pull = null; if (!ok) return; if (w) { if ((h.p.t[h.t] || '') !== w.to) bvAct(r, () => { if (w.to) h.p.t[h.t] = w.to; else delete h.p.t[h.t]; }); r.sel = h.p.i; r.term = null; bvStrip(r); bvTop(r); } else { r.sel = h.p.i; r.term = null; bvPickPart(r, h.p.i); r.term = h.t; bvStrip(r); } return; }
      if (sens && (A.moved || onSlide)) { bvSave(r, true); return; } if (!ok || A.moved || performance.now() - A.t > 600) return; if (h.k === 'part' && !(h.p.k === 'btn' && r.w)) bvPickPart(r, r.sel === h.p.i ? '' : h.p.i); else if (h.k === 'board') bvPickPart(r, r.sel === '#board' ? '' : '#board');
    };
    window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
  });
  bvTapUp(r);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) bvHush1(); else bvKick(); });

/* ---------- where it comes from ---------- the sheet of models and the search for commands */
function bvNew(k) {
  const D = bvTpl(k); if (!D || !S.page || !planSimOk({ maker: 1 })) return null; const x = MAKER_LIST.find((q) => q[0] === k); if (x) D.t = UI_LANG === 'th' ? x[1] : i18nText(x[1]) || x[1]; const st = bvStill(D, bvDark()), w = Math.min(W - 40, BV_W), h = w * st.b[3] / st.b[2], [, y] = viewSpot(w, h), id = 'i' + uid(); addItem({ id, type: 'svg', x: Math.round((W - w) / 2), y: Math.round(y), w, svg: st.svg, maker: bvClean(D), alt: bvAlt(D), tfit: 1 }); return id;
}
function bvPick(box, q) {
  let n = 0; const g = bvEl('div', 'simgrid'); g.id = 'bvPick'; for (const [k, name, hint, kw] of MAKER_LIST) {
    if (q && !('บอร์ด โค้ด arduino micro:bit ' + name + ' ' + hint + ' ' + kw).toLowerCase().includes(q)) continue; n++; const b = document.createElement('button'); b.type = 'button'; b.className = 'simpick'; b.dataset.bv = k; b.innerHTML = '<canvas class="scnprev"></canvas><b></b><span></span>'; b.querySelector('b').textContent = name; b.querySelector('span').textContent = hint; b.onclick = () => { $('#simSheet').hidden = true; bvNew(k); }; g.appendChild(b); const cv = b.querySelector('canvas'); cv.style.cssText = 'width:100%;height:150px;background:#F2F5FA';
    requestAnimationFrame(() => { if (!cv.isConnected) return; const D = bvTpl(k), L = bvLay(D), T = bvTheme(false), w = cv.clientWidth || 280, h = 150, u = D.p.some((p) => p.r), y0 = D.p.some((p) => !p.r) ? 20 : L.by - 14, y1 = u ? L.h - 10 : L.by + L.bh + 14, z = Math.min(w / (L.w - 40), h / (y1 - y0)), d = Math.min(2, window.devicePixelRatio || 1), v = bvRun(D, 1); for (const p of D.p) if (p.k === 'led') v.led[p.i] = 0.009; if (D.b === 'mbit') v.scr = BV_ICON.HEART; if (k === 'thermo') v.lcd = ['Temperature', '29.4 C']; cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'); c.setTransform(z * d, 0, 0, z * d, ((w - L.w * z) / 2) * d, ((h - (y1 - y0) * z) / 2 - y0 * z) * d); const p = ckPen(c); bvBase(p, D, L, T, {}); bvLive(p, D, L, T, v, {}); });
  } if (n) { const h = document.createElement('h3'); h.textContent = 'บอร์ดและโค้ด'; box.append(h, g); } return n;
}

