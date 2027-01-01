/* BURIN part: circuit (loaded when first used) */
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

/* ---------- the working of a circuit of resistors (task 8.23): the network is reduced step by step, side by side and in a row, then
   gone through backwards for the current, voltage and power of each part. It reads the joints, not how the circuit was made, so
   typed, drawn and AI read circuits are all the same to it. null when there is nothing to show (a bridge, two sources, AC...) ---------- */
const ckHn = (x) => { const a = Math.abs(x); if (a < 1e-12) return '0'; if (a >= 1e-4 && a < 1e6) return String(Number(x.toPrecision(3))); let e = Math.floor(Math.log10(a)), m = Number((x / Math.pow(10, e)).toPrecision(3)); if (Math.abs(m) >= 10) { m /= 10; e++; } return m + ' × 10' + String(e).replace(/[-\d]/g, (c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c])); };
const ckHu = (x, u) => ckHn(x) + '\u00a0' + u;
/* { L: [[words, kind]] } kind 0 a step, 1 a heading, 2 a why, 3 a warning; names: what each part is called */
function ckHow(C, s) {
  s = s || ckSim(C.p); const els = s.net.els, src = els.filter((e) => e.k === 'V'); if (src.length !== 1 || src[0].amp || s.bad || !(Math.abs(src[0].e) > 0) || els.some((e) => (e.k !== 'V' && e.k !== 'R') || e.p.k === 'pot')) return null;
  const E = src[0], r = E.r || 0, P = E.na, N = E.nb, name = ckHowNames(C), T0 = tr('R\u00a0รวม', 'total\u00a0R'), L = [], add = (t, k) => L.push([t, k || 0]);
  let G = els.filter((e) => e.k === 'R' && e.p.k !== 'volt').map((e) => ({ u: e.na, v: e.nb, R: 1 / e.g, p: e.p, n: name[e.p.i] })); const all = G.slice(); if (!all.length || all.length > 14) return null;
  const guess = C.p.filter((p) => p.d && p.v != null); if (guess.some((p) => p.k === 'bat')) add(tr('โจทย์ไม่บอกแบตเตอรี่ จึงใส่ ', 'No battery was given, so ') + ckHu(E.e, 'V') + tr(' ให้ ค่า I, V และ P คิดจากค่านี้', ' is used. I, V and P follow from it'), 3);
  for (const p of guess) if (p.k !== 'bat' && name[p.i]) add(tr('ไม่ได้บอกค่าของ ', 'No value was given for ') + name[p.i] + tr(' จึงใส่ ', ', so ') + ckHu(p.v, 'Ω') + tr(' ให้', ' is used'), 3);
  /* a part whose ends are one point, and a branch that leads nowhere, carry nothing */
  const deg = (n) => G.reduce((z, e) => z + (e.u === n ? 1 : 0) + (e.v === n ? 1 : 0), 0); if (P === N) return null;
  for (let go = true; go;) { const k = G.length; G = G.filter((e) => e.u !== e.v && (e.u === P || e.u === N || deg(e.u) > 1) && (e.v === P || e.v === N || deg(e.v) > 1)); go = G.length < k; }
  const idle = all.filter((e) => !G.includes(e)); if (!G.length) { add(tr('วงจรเปิดอยู่ กระแสเป็นศูนย์ทุกตัว', 'The circuit is open: no current anywhere')); return { L }; }
  const steps = [], both = (l) => l.slice(0, -1).map((e) => e.n).join(', ') + (l.length > 1 ? tr(' และ ', ' and ') : '') + l[l.length - 1].n, nick = (l) => { const n = l.map((e) => e.n), d = n.map((x) => /^R([₀-₉]+)$/.exec(x)); return new Set(n).size === n.length && d.every(Boolean) && d.reduce((z, m) => z + m[1].length, 0) <= 6 ? 'R' + d.map((m) => m[1]).join('') : tr('R\u00a0ย่อย', 'part\u00a0R') + '\u00a0' + (steps.length + 1); };
  const join = (kind, l, u, v) => { const e = { u, v, kind, kids: l, R: kind === 's' ? l.reduce((z, x) => z + x.R, 0) : 1 / l.reduce((z, x) => z + 1 / x.R, 0) }; e.n = nick(l); G = G.filter((x) => !l.includes(x)); G.push(e); steps.push(e); };
  for (let go = true; go && G.length > 1;) {
    go = false; const pair = new Map(); for (const e of G) { const k = Math.min(e.u, e.v) + ':' + Math.max(e.u, e.v); if (!pair.has(k)) pair.set(k, []); pair.get(k).push(e); }
    for (const l of pair.values()) if (l.length > 1) { join('p', l, l[0].u, l[0].v); go = true; } if (go) continue;
    for (const e0 of G) { if (go) break; const far = (e, n) => (e.u === n ? e.v : e.u), walk = (e, n) => { const l = []; for (;;) { if (n === P || n === N || deg(n) !== 2) return [l, n]; const q = G.find((x) => x !== e && (x.u === n || x.v === n)); if (!q || q === e0) return [l, n]; l.push(q); n = far(q, n); e = q; } }; const [a, u] = walk(e0, e0.u), [b, v] = walk(e0, e0.v); if (a.length + b.length) { let l = a.reverse().concat([e0], b), x = u, y = v; if (x === N || y === P) { l = l.reverse(); x = v; y = u; } join('s', l, x, y); go = true; } }
  }
  if (G.length !== 1) return null; const top = G[0], Rt = top.R; top.n = T0;
  /* one: the total */
  if (steps.length || r) add(tr('หาความต้านทานรวม', 'The total resistance'), 1);
  for (const e of steps) add(e.kind === 's' ? both(e.kids) + tr(' ต่ออนุกรม  ', ' in series:  ') + e.n + ' = ' + e.kids.map((x) => ckHn(x.R)).join(' + ') + ' = ' + ckHu(e.R, 'Ω') : both(e.kids) + tr(' ต่อขนาน  1/', ' in parallel:  1/') + e.n + ' = ' + e.kids.map((x) => '1/' + ckHn(x.R)).join(' + ') + tr('  จึงได้ ', '  so ') + e.n + ' = ' + ckHu(e.R, 'Ω'));
  /* two: the current of the battery */
  const I = E.e / (Rt + r), V = I * Rt; add(tr('หากระแสจากแบตเตอรี่', 'The current of the battery'), 1);
  add(r ? 'I = E/(' + top.n + ' + r) = ' + ckHn(E.e) + '/(' + ckHn(Rt) + ' + ' + ckHn(r) + ') = ' + ckHu(I, 'A') : 'I = V/' + (steps.length ? top.n : 'R') + ' = ' + ckHn(E.e) + '/' + ckHn(Rt) + ' = ' + ckHu(I, 'A'));
  if (r) add(tr('ความต่างศักย์ที่ขั้ว  ', 'Terminal voltage:  ') + 'V = E − Ir = ' + ckHn(E.e) + ' − ' + ckHn(I) + ' × ' + ckHn(r) + ' = ' + ckHu(V, 'V'));
  add(tr('กำลังรวม  ', 'Total power:  ') + 'P = IV = ' + ckHn(I) + ' × ' + ckHn(V) + ' = ' + ckHu(I * V, 'W'));
  /* three: back out again */
  const each = (e, i, v) => {
    if (!e.kids) return; const ser = e.kind === 's';
    add(both(e.kids) + (ser ? tr(' ต่ออนุกรม กระแสเท่ากัน ', ' in series: the same current ') + ckHu(i, 'A') + tr(' ความต่างศักย์รวมกันได้ ', ', the voltages add up to ') + ckHu(v, 'V') : tr(' ต่อขนาน ความต่างศักย์เท่ากัน ', ' in parallel: the same voltage ') + ckHu(v, 'V') + tr(' กระแสรวมกันได้ ', ', the currents add up to ') + ckHu(i, 'A')), 2);
    const got = e.kids.map((k) => { const ki = ser ? i : v / k.R, kv = ser ? i * k.R : v; add(k.n + '  ' + (ser ? 'V = IR = ' + ckHn(i) + ' × ' + ckHn(k.R) + ' = ' + ckHu(kv, 'V') : 'I = V/R = ' + ckHn(v) + '/' + ckHn(k.R) + ' = ' + ckHu(ki, 'A')) + (k.kids ? '' : '  P = IV = ' + ckHu(ki * kv, 'W'))); return [k, ki, kv]; }); for (const g of got) each(...g);
  };
  if (top.kids) { add(tr('หาค่าของแต่ละตัว', 'Each part'), 1); each(top, I, V); }
  if (idle.length) add(both(idle) + tr(' ไม่มีกระแสผ่าน', ' carries no current')); return { L, I, R: Rt };
}
/* bulbs have no name of their own: in the working they are R with the next free numbers, and the picture shows the same */
function ckHowNames(C) { const out = {}, used = new Set(C.p.map((p) => p.n)); let j = 1; for (const p of C.p) if (['res', 'vr', 'bulb'].includes(p.k)) { let n = p.n; if (!n) { while (used.has('R' + j)) j++; n = 'R' + j; used.add(n); } out[p.i] = ckName(n); } return out; }
/* the lines broken to a width of the plane, at spaces only: [words, kind, first line of its step] */
function ckHowWrap(L, w) {
  const out = []; for (const [t, k] of L) {
    const room = w - (k === 1 ? 0 : 12), wide = (x) => ckWide(x, 14) * (k === 1 ? 1.08 : 1.02); let row = '', first = 1; const end = () => { if (row) { out.push([row, k, first]); first = 0; row = ''; } };
    for (const seg of t.split('  ')) { if (row && wide(row + '  ' + seg) <= room) { row += '  ' + seg; continue; } if (row && wide(seg) <= room) end(); seg.split(' ').forEach((x, j) => { const next = row ? row + (j ? ' ' : '  ') + x : x; if (row && wide(next) > room) { end(); row = x; } else row = next; }); }
    end();
  } return out;
}

/* ---------- electric circuits that run on the page (task 8.23, owner 24 Dec 2026, switch "circuit") ----------
   A circuit is one box of the page: { type: 'svg', svg: the still picture, circ: { v, p: parts, ... } }. Versions before this one,
   files sent out, thumbnails and the history of a page show the picture; here a canvas over it runs the circuit (cktcore.js
   works it out, cktdraw.js draws it). No button of its own: parts are drawn with the shape tool (ckPreview, ckCommit), ready
   circuits are in the sheet of models (ckPick), a text about a circuit becomes one with สร้างรูป (ckText).
   circ: { v: 1, p: parts (cktcore.js), b: [x, y, w, h] the part of the plane the box shows, ele 1 electrons, pot 1 wires coloured
     by potential, vals 1 current and voltage beside every part, zig 1 zigzag resistors, g '' none 't' graph of time 'f' of
     frequency, gi the part of the graph, t a title, sum 1 the total written below, tree series and parallel as it was written,
     how 1 the working can be opened below 2 it is open (ckthow.js), mv how far the box moved to have room for it. A part's d: 1 is a
     value nobody gave } */
const CKT = {
  wire: { th: 'สายไฟ', en: 'Wire' }, bat: { th: 'แบตเตอรี่', en: 'Battery', u: 'V', v: 6 }, res: { th: 'ตัวต้านทาน', en: 'Resistor', u: 'Ω', v: 10, n: 'R' }, bulb: { th: 'หลอดไฟ', en: 'Bulb', u: 'Ω', v: 6 },
  sw: { th: 'สวิตช์', en: 'Switch' }, amm: { th: 'แอมมิเตอร์', en: 'Ammeter' }, volt: { th: 'โวลต์มิเตอร์', en: 'Voltmeter' }, vr: { th: 'ตัวต้านทานปรับค่าได้', en: 'Variable resistor', u: 'Ω', v: 20, n: 'R' },
  pot: { th: 'ตัวแบ่งศักย์', en: 'Potential divider', u: 'Ω', v: 100, n: 'R' }, cap: { th: 'ตัวเก็บประจุ', en: 'Capacitor', u: 'F', v: 1e-3, n: 'C' }, ind: { th: 'ตัวเหนี่ยวนำ', en: 'Inductor', u: 'H', v: 1, n: 'L' },
  dio: { th: 'ไดโอด', en: 'Diode' }, led: { th: 'หลอด LED', en: 'LED', u: 'V', v: 1.8 }, ac: { th: 'ไฟฟ้ากระแสสลับ', en: 'AC source', u: 'V', v: 10 }, fuse: { th: 'ฟิวส์', en: 'Fuse', u: 'A', v: 5 }, gal: { th: 'แกลแวนอมิเตอร์', en: 'Galvanometer' }, gnd: { th: 'สายดิน', en: 'Earth' }
};
const CK_ORDER = ['wire', 'bat', 'res', 'bulb', 'sw', 'amm', 'volt', 'vr', 'cap', 'ind', 'dio', 'led', 'ac', 'fuse', 'pot', 'gal', 'gnd'];
const CK_LIM = { bat: [0, 1e5], res: [1e-3, 1e9], vr: [1e-3, 1e9], pot: [1e-3, 1e9], bulb: [1e-3, 1e6], cap: [1e-12, 100], ind: [1e-9, 1e4], led: [1.2, 4], ac: [1e-3, 1e5], fuse: [1e-3, 1e4] };
const CKG = 20, CKRT = new Map(), CKR = { raf: 0, last: 0, io: null, iv: 0, bar: null, hold: 0 };
const ckId = () => 'k' + Math.random().toString(36).slice(2, 8);
const ckThin = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const ckMine = (it) => !(it.by === 'teacher' && isStudentSide());
/* what came from a file, another device or AI: only known parts with sound numbers are kept */
function ckClean(o) {
  const N = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d), Q = (q) => (Array.isArray(q) && isFinite(q[0]) && isFinite(q[1]) ? [Math.max(-4000, Math.min(4000, +q[0])), Math.max(-4000, Math.min(4000, +q[1]))] : null), S = (t, n) => String(t == null ? '' : t).replace(/[<>]/g, '').slice(0, n), seen = new Set();
  const C = { v: 1, p: [] }; o = o && typeof o === 'object' ? o : {};
  for (const r of (Array.isArray(o.p) ? o.p : []).slice(0, 80)) {
    if (!r || !CKT[r.k]) continue; const a = Q(r.a), b = r.k === 'gnd' ? a : Q(r.b); if (!a || !b || (r.k !== 'gnd' && Math.hypot(a[0] - b[0], a[1] - b[1]) < 2)) continue;
    let i = /^[\w-]{1,24}$/.test(r.i || '') ? r.i : ckId(); while (seen.has(i)) i = ckId(); seen.add(i);
    const p = { i, k: r.k, a, b }, L = CK_LIM[r.k]; if (L) p.v = Math.max(L[0], Math.min(L[1], N(r.v, CKT[r.k].v)));
    if (r.k === 'bat' || r.k === 'ac') { const x = Math.max(0, Math.min(1e4, N(r.r, 0))); if (x) p.r = x; } if (r.k === 'ac') p.f = Math.max(0.01, Math.min(1e7, N(r.f, 50)));
    if (r.k === 'pot') { p.q = Math.max(0, Math.min(1, N(r.q, 0.5))); const c = Q(r.c); if (c) p.c = c; } if (r.k === 'sw' && r.on) p.on = 1; if (r.k === 'bulb' && r.w) p.w = Math.max(1e-6, Math.min(1e6, N(r.w, 6))); if (r.k === 'fuse' && r.nf) p.nf = N(r.nf, 0) | 0; if (r.d) p.d = 1; if (r.h) p.h = S(r.h, 30); if (r.n) p.n = S(r.n, 24); if (r.u && L) p.u = 1;
    C.p.push(p);
  }
  for (const k of ['ele', 'pot', 'vals', 'zig', 'sum']) if (o[k]) C[k] = 1; if (o.g === 't' || o.g === 'f') C.g = o.g; if (o.gi) C.gi = S(o.gi, 24); if (o.t) C.t = S(o.t, 60); if (Array.isArray(o.b) && o.b.length === 4 && o.b.every((x) => typeof x === 'number' && isFinite(x)) && o.b[2] > 0 && o.b[3] > 0) C.b = o.b.slice(); if (Array.isArray(o.tree)) C.tree = o.tree; if (o.how === 1 || o.how === 2) C.how = o.how; if (Array.isArray(o.mv) && isFinite(o.mv[0]) && isFinite(o.mv[1])) C.mv = [+o.mv[0], +o.mv[1]];
 /* task 9.20: a number is written by a part and nobody has read it (or it is not sure whose it is): the part has u and shows none, and so does
     all that would follow from it. wl: the lines of that writing and the parts it may be about; av: where it stands, in this plane */
  if (C.p.some((p) => p.u)) { for (const k of ['vals', 'sum', 'g', 'how']) delete C[k]; const I = (a, n) => (Array.isArray(a) ? a : []).filter((x) => /^[\w-]{1,40}$/.test(x)).slice(0, n), U = new Set(C.p.filter((p) => p.u).map((p) => p.i)), W = (Array.isArray(o.wl) ? o.wl : []).slice(0, 24).map((w) => ({ s: I(w && w.s, 60), p: I(w && w.p, 6).filter((i) => U.has(i)) })).filter((w) => w.s.length && w.p.length); if (W.length) C.wl = W; }
  if (Array.isArray(o.av)) { const A = o.av.slice(0, 40).filter((b) => Array.isArray(b) && b.length === 4 && b.every((x) => typeof x === 'number' && Math.abs(x) < 9000)); if (A.length) C.av = A.map((b) => b.map((x) => Math.round(x))); }
  return C;
}
/* the words of a part: its name and value, or what a meter reads; with vals also its current and voltage */
const ckUnk = (C) => C.p.some((p) => p.u);
function ckWords(p, at, C) {
  const o = at || {}, out = [], nn = p.n ? ckName(p.n) : C.how && p.k === 'bulb' ? ckHowNames(C)[p.i] : '', nm = nn ? nn + '\u00a0' : '';
  if (ckUnk(C) && ['amm', 'volt', 'gal'].includes(p.k)) out.push('?'); else if (p.u) { if (nm) out.push(nm.trim()); } else if (p.k === 'amm') out.push(ckNum(Math.abs(o.ri || 0) < 1e-8 ? 0 : Math.abs(o.ri), 'A')); else if (p.k === 'volt') out.push(ckNum(Math.abs(o.rv || 0) < 1e-6 ? 0 : Math.abs(o.rv), 'V')); else if (p.k === 'gal') out.push(ckNum(Math.abs(o.ri || 0) < 1e-8 ? 0 : o.ri, 'A'));
  else if (p.h) out.push(p.h); else if (p.k === 'sw' || p.k === 'dio' || p.k === 'led') { if (p.n) out.push(nm.trim()); } else if (p.k === 'ac') out.push(ckNum(p.v, 'V') + '  ' + ckNum(p.f, 'Hz')); else if (p.k === 'bat') out.push(nm + ckNum(p.v, 'V') + (p.r ? '  r\u00a0' + ckNum(p.r, 'Ω') : '')); else if (CKT[p.k].u) out.push(nm + ckNum(p.v, CKT[p.k].u));
  if (C.vals && !['wire', 'gnd', 'amm', 'volt', 'gal', 'sw', 'fuse'].includes(p.k)) out.push(ckNum(Math.abs(o.ri || 0) < 1e-8 ? 0 : Math.abs(o.ri), 'A') + '  ' + ckNum(Math.abs(o.rv || 0) < 1e-6 ? 0 : Math.abs(o.rv), 'V'));
  return out;
}
/* where the words go (the side with the most room) and how much of the plane the box shows */
function ckView(C, blown) {
  const seg = C.p.filter((p) => p.k !== 'gnd').map((p) => [p, ckGeo(p)]); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const grow = (a, b, c, d) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); };
  for (const p of C.p) { grow(p.a[0] - 6, p.a[1] - 6, p.a[0] + 6, p.a[1] + 6); grow(p.b[0] - 6, p.b[1] - 6, p.b[0] + 6, p.b[1] + 6); if (p.c) grow(p.c[0] - 6, p.c[1] - 6, p.c[0] + 6, p.c[1] + 6); if (p.k === 'gnd') grow(p.a[0] - 16, p.a[1], p.a[0] + 16, p.a[1] + 30); else if (p.k !== 'wire') { const G = ckGeo(p), h = p.k === 'bulb' ? 30 : 20; grow(G.m[0] - h, G.m[1] - h, G.m[0] + h, G.m[1] + h); } }
  if (x0 > x1) { x0 = y0 = 0; x1 = y1 = 100; } const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, lab = [], used = (C.av || []).slice();
  const hit = (r) => { let s = 0; for (const u of used) { const w = Math.min(r[2], u[2]) - Math.max(r[0], u[0]), h = Math.min(r[3], u[3]) - Math.max(r[1], u[1]); if (w > 0 && h > 0) s += w * h; }
    for (const [q, G] of seg) { const hw = q.k === 'wire' ? 2 : 0; for (let t = -G.L / 2; t <= G.L / 2; t += 6) { const z = G.P(t); if (z[0] > r[0] - hw && z[0] < r[2] + hw && z[1] > r[1] && z[1] < r[3]) s += 14; } if (q.k !== 'wire') { const m = G.m, w = Math.min(r[2], m[0] + 17) - Math.max(r[0], m[0] - 17), h = Math.min(r[3], m[1] + 17) - Math.max(r[1], m[1] - 17); if (w > 0 && h > 0) s += w * h * 2; } } return s; };
  const met = (p) => (['amm', 'volt', 'gal'].includes(p.k) ? 0 : 1); for (const [p, G] of seg.slice().sort((x, y) => met(x[0]) - met(y[0]))) {
    const words = ckWords(p, { ri: 0.888, rv: 88.8 }, C); if (!words.length) continue; const S = p.k === 'amm' || p.k === 'volt' || p.k === 'gal' ? 17 : 15, w = Math.max(...words.map((t, j) => ckWide(t, j ? 13 : S))) + 4, h = 19 + (words.length - 1) * 16, [mx, my] = G.m, flat = Math.abs(G.u[0]) >= Math.abs(G.u[1]), d = Math.abs(G.u[0] * G.u[1]) * 20 + (p.k === 'bulb' ? 30 : ['amm', 'volt', 'gal', 'ac'].includes(p.k) ? 21 : p.k === 'sw' ? 24 : p.k === 'led' || p.k === 'vr' ? 25 : p.k === 'ind' ? 27 : p.k === 'bat' || p.k === 'cap' ? 20 : 15);
    const out = flat ? my < cy ? 0 : 1 : mx > cx + 1 ? 2 : 3, L = [];
    const up = [mx - w / 2, my - d - h, mx + w / 2, my - d], dn = [mx - w / 2, my + d, mx + w / 2, my + d + h], rt = [mx + d, my - h / 2, mx + d + w, my + h / 2], lf = [mx - d - w, my - h / 2, mx - d, my + h / 2];
    [up, dn, rt, lf].forEach((r, k) => { L.push([hit(r) + (k === out ? 0 : 6) + ((k < 2) === flat ? 0 : 900), k, r]); }); L.sort((a, b) => a[0] - b[0]); const [, k, r] = L[0]; used.push(r); grow(r[0], r[1], r[2], r[3]);
    lab.push({ i: p.i, s: S, x: k < 2 ? mx : k === 2 ? r[0] : r[2], y: r[1] + S - 1, al: k < 2 ? 'middle' : k === 2 ? 'start' : 'end' });
  }
  const T = C.t ? 26 : 0; let bx = x0 - 8, w = Math.max(x1 - x0 + 16, C.g ? 260 : 60, C.sum ? ckWide(ckSumLine(C, ckSim(C.p)), 15.5) + 20 : 0); const W = C.how ? ckHow(C, ckSim(C.p, null, new Set(blown || []))) : null; if (W && C.how === 2) w = Math.max(w, 380); bx = (x0 + x1) / 2 - w / 2; const by = y0 - 8 - T; let h = y1 - y0 + 16 + T; const cap = C.p.some((p) => p.k === 'bat' || p.k === 'ac'); let foot = by + h; if (C.sum) { foot += 24; } if (cap) foot += 22; let g = null; if (C.g) { g = [bx + 4, foot + 4, w - 8, 116]; foot += 124; }
  let how = null; if (W) { how = { x: bx + 6, y: foot + 4, w: w - 12, h: 30, open: C.how === 2 }; if (how.open) { how.rows = ckHowWrap(W.L, how.w - 24); how.h = 34 + how.rows.reduce((z, q) => z + 19 + (q[2] ? (q[1] === 1 ? 7 : 2) : 0), 0) + 8; } foot += how.h + 8; }
  const R = (v) => Math.round(v * 2) / 2; return { b: [R(bx), R(by), R(w), R(foot - by)], lab, g, how, sum: C.sum ? by + h + 17 : 0, cap: cap ? by + h + (C.sum ? 24 : 0) + 15 : 0, t: T ? by + 21 : 0 };
}
const ckMix = (a, b, f) => { const h = (s, i) => parseInt(s.slice(i, i + 2), 16); return '#' + [1, 3, 5].map((i) => Math.round(h(a, i) + (h(b, i) - h(a, i)) * f).toString(16).padStart(2, '0')).join(''); };
function ckVcol(s, v, T) { const a = s.lo || 0, b = s.hi || 0, f = b - a > 1e-9 ? Math.max(0, Math.min(1, (v - a) / (b - a))) : 0; return f < 0.5 ? ckMix(T.dark ? '#5C9BFF' : '#1F5FD6', T.dark ? '#C9A7FF' : '#8A4FBF', f * 2) : ckMix(T.dark ? '#C9A7FF' : '#8A4FBF', T.dark ? '#FF7A6B' : '#D3261A', f * 2 - 1); }
/* the least and greatest potential, voltage and current seen: what colours and fillings are measured against */
function ckRange(s) { for (const e of s.net.els) for (const n of [e.na, e.nb]) { const v = s.V[n] || 0; if (!(v >= s.lo)) s.lo = v; if (!(v <= s.hi)) s.hi = v; } for (const k in s.at) { const o = s.at[k]; s.im = Math.max(s.im || 0, Math.abs(o.i)); } let vm = 0; for (const e of s.net.els) if (e.k === 'V') vm = Math.max(vm, Math.abs(e.amp || e.e)); s.vm = Math.max(s.vm || 0, vm); if (s.mode !== 'dc') for (const e of s.net.els) if (e.k === 'C') s.vm = Math.max(s.vm, Math.abs(e.v)); }
/* everything that does not move by itself: wires, symbols, words */
function ckBase(g, C, s, V, T, o) {
  o = o || {}; ckRange(s); const col = (v) => (C.pot ? ckVcol(s, v, T) : T.ink);
  for (const p of C.p) if (p.k === 'wire') { const q = s.at[p.i]; ckSymbol(g, p, { T, ca: col(q ? q.va : 0) }); }
  if (o.pick) { const p = C.p.find((x) => x.i === o.pick); if (p) { if (p.k === 'wire') g.line([p.a, p.b], { c: T.v, w: 12, al: 0.25 }); else { const G = p.k === 'gnd' ? { m: [p.a[0], p.a[1] + 14] } : ckGeo(p); g.circ(G.m[0], G.m[1], Math.max(28, ckHalf(p) + 8), { f: T.v, al: 0.16 }); g.circ(G.m[0], G.m[1], Math.max(28, ckHalf(p) + 8), { c: T.v, w: 1.8 }); } } }
  for (const p of C.p) if (p.k !== 'wire') { const q = s.at[p.i] || {}, off = !s.at[p.i]; let va = q.va, vb = q.vb; if (off || p.k === 'pot') { const net = s.net, V1 = (z) => { for (let i = 0; i < net.pts.length; i++) if (ckKey(net.pts[i]) === ckKey(z)) return s.V[net.node[i]] || 0; return 0; }; va = V1(p.a); vb = V1(p.b); q.vc = p.c ? V1(p.c) : 0; } ckSymbol(g, p, { T, zig: C.zig, ca: col(va), cb: col(vb), cc: col(q.vc), at: q, blown: s.blown.has(p.i), vm: s.vm, im: s.im }); }
  /* joints of three or more, and ends that are joined to nothing yet */
  const n = new Array(s.net.pts.length).fill(0); for (const c of s.net.cond) { n[c.a]++; n[c.b]++; } const seen = new Set(); for (const e of s.net.els) { const a = e.half === 2 ? -1 : e.a, b = e.b; if (a >= 0) n[a]++; if (!(e.half === 1)) n[b]++; else n[b] += 1; seen.add(e.p.i); } for (const p of C.p) if (!seen.has(p.i) && !s.at[p.i] && p.k !== 'wire' && p.k !== 'gnd') for (const z of [p.a, p.b]) for (let i = 0; i < s.net.pts.length; i++) if (ckKey(s.net.pts[i]) === ckKey(z)) { n[i]++; break; }
  s.net.pts.forEach((z, i) => { if (i === s.net.hub) return; if (n[i] > 2) g.circ(z[0], z[1], 4, { f: C.pot ? col(s.V[s.net.node[i]] || 0) : T.ink }); else if (n[i] === 1) g.circ(z[0], z[1], 4, { c: T.soft, w: 1.8, f: T.halo }); });
  for (const L of V.lab) { const p = C.p.find((x) => x.i === L.i); if (!p) continue; const m = p.k === 'amm' || p.k === 'gal' ? T.i : p.k === 'volt' ? T.v : null; ckWords(p, s.at[p.i], C).forEach((t, k) => g.text(L.x, L.y + k * 16, t, { c: k ? T.soft : m || T.ink, s: k ? 13 : L.s, b: m ? 1 : 0, al: L.al, h: T.halo })); }
  if (V.t) g.text(V.b[0] + 8, V.t, C.t, { c: T.ink, s: 17, b: 1, h: T.halo });
  if (V.sum) { const t = ckSumLine(C, s); if (t) g.text(V.b[0] + 8, V.sum, t, { c: T.on, s: 15, b: 1, h: T.halo }); }
  if (V.how) ckHowDraw(g, V.how, T, o.still);
  if (V.cap) { const w = ckSay(C, s); if (w) g.text(V.b[0] + 8, V.cap, w[0], { c: w[1] ? T.bad : T.soft, s: 13, b: w[1], h: T.halo }); }
}
/* one short line: what is wrong, or what the moving signs are and how slow the time runs. [words, 1 when something is wrong] */
function ckSay(C, s) {
  if (s.bad) return [tr('วงจรนี้คำนวณไม่ได้ ดูจุดต่ออีกครั้ง', 'This circuit cannot be worked out. Check its joints'), 1];
  if (s.short) return [tr('ลัดวงจร กระแสสูงมาก', 'Short circuit: a very large current'), 1];
  if (C.p.some((p) => p.k === 'fuse' && s.blown.has(p.i))) return [tr('ฟิวส์ขาด แตะที่ฟิวส์เพื่อเปลี่ยน', 'The fuse is blown. Tap it to replace it'), 1];
  if (ckUnk(C)) return [C.wl ? tr('ยังไม่ได้อ่านค่าที่เขียนไว้ แตะชิ้นนั้นเพื่ออ่านหรือพิมพ์ค่า', 'Written values are not read yet. Tap that part to read or type them') : tr('บางชิ้นยังไม่รู้ค่า แตะชิ้นนั้นเพื่อพิมพ์ค่า', 'Some values are not known. Tap that part to type one'), 0];
  if (!ckFlows(s)) return null;
  return [(C.ele ? tr('จุดคืออิเล็กตรอน สวนทิศกระแส', 'Dots are electrons, against the current') : tr('หัวลูกศรคือทิศของกระแส', 'Arrowheads show the direction of the current')) + (s.scale < 0.999 ? '  ' + tr('ช้าลง', 'slowed') + '\u00a0' + ckCount(1 / s.scale) + '\u00a0' + tr('เท่า', 'times') : s.scale > 1.001 ? '  ' + tr('เร็วขึ้น', 'sped up') + '\u00a0' + ckCount(s.scale) + '\u00a0' + tr('เท่า', 'times') : ''), 0];
}
/* the heading that opens the working, and its lines on a card of their own; the still picture has it only when it is open */
function ckHowDraw(g, H, T, still) {
  if (!H.open && still) return; const { x, y, w, h } = H, W = H.open ? w : 98, R = (a, b, c, d, q) => { const p = []; for (const [cx, cy, t] of [[c - q, d - q, 0], [a + q, d - q, 1], [a + q, b + q, 2], [c - q, b + q, 3]]) for (let k = 0; k <= 4; k++) { const f = (t + k / 4) * Math.PI / 2; p.push([cx + q * Math.cos(f), cy + q * Math.sin(f)]); } return p; };
  g.line(R(x, y, x + W, y + h, 12), { f: T.dark ? '#1A222D' : '#F5F8FD', c: T.dark ? '#46546A' : '#C9D3E3', w: 1.2, z: 1 });
  g.text(x + 12, y + 20, tr('วิธีคิด', 'Working'), { c: T.v, s: 15, b: 1 }); if (!still) { const cx = x + W - 18, cy = y + 15, d = H.open ? -3 : 3; g.line([[cx - 6, cy - d], [cx, cy + d], [cx + 6, cy - d]], { c: T.v, w: 2.2 }); }
  let Y = y + 32; for (const [t, k, first] of H.rows || []) { Y += 19 + (first ? (k === 1 ? 7 : 2) : 0); g.text(x + (k === 1 ? 12 : 24), Y - 5, t, { c: k === 3 ? T.bad : k === 2 ? T.soft : T.ink, s: 14, b: k === 1 }); }
}
const ckCount = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, ',');
const ckFlows = (s) => { for (const k in s.at) if (Math.abs(s.at[k].ri) > 1e-7 || Math.abs(s.at[k].i) > 1e-7) return true; return false; };
/* the ways charge goes along: pieces of wire and the parts themselves */
function ckWays(C, s) {
  const out = []; for (const c of s.net.cond) if (!c.gnd) out.push({ w: [s.net.pts[c.a], s.net.pts[c.b]], e: c, i: 0, hide: ['amm', 'gal'].includes(c.p.k) ? ckHide(c.p) : null });
  for (const e of s.net.els) { if (e.p.k === 'volt') continue; const w = [s.net.pts[e.a], s.net.pts[e.b]]; if (e.half) { const G = ckGeo(e.p), S = G.P(-24 + 48 * (e.p.q == null ? 0.5 : e.p.q)); if (e.half === 1) { out.push({ w: [e.p.a, S], e, i: 0 }, { w: [S].concat(ckPotWay(e.p)), e, less: s.net.els.find((x) => x.p === e.p && x.half === 2), i: 0 }); } else out.push({ w: [S, e.p.b], e, i: 0 }); continue; } out.push({ w, e, i: 0, hide: ['bat', 'ac', 'cap'].includes(e.p.k) ? ckHide(e.p) : null }); }
  return ckFlow(out.filter((p) => ckKey(p.w[0]) !== ckKey(p.w[p.w.length - 1])));
}
const ckNow = (q) => (q.e.i || 0) - (q.less ? q.less.i || 0 : 0);
function ckHide(p) { const L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) / 2, h = ckHalf(p) + 5; return [L - h, L + h]; }
/* the part a graph is about: the one chosen, else a capacitor, a coil, the load, the source */
function ckAbout(C) { return C.p.find((p) => p.i === C.gi) || C.p.find((p) => p.k === 'cap') || C.p.find((p) => p.k === 'ind') || C.p.find((p) => p.k === 'res' || p.k === 'bulb') || C.p.find((p) => p.k === 'ac' || p.k === 'bat'); }
const CK_WIN = 6;
function ckGraph(g, C, s, V, T, H) {
  if (!V.g) return; const [x, y, w, h] = V.g, p = ckAbout(C); if (!p) return;
  if (C.g === 'f') {
    const src = C.p.find((q) => q.k === 'ac'); if (!src) return; const l = C.p.find((q) => q.k === 'ind'), c = C.p.find((q) => q.k === 'cap'), f0 = l && c ? 1 / (2 * Math.PI * Math.sqrt(l.v * c.v)) : src.f, k = JSON.stringify([C.p, s.blown.size]);
    if (s.swk !== k) { s.swk = k; const keep = s.W; s.sw = ckSweep(C.p.map((q) => Object.assign({}, q)), null, f0 / 8, f0 * 8, 160, s.blown); s.W = keep; }
    ckPlot(g, x, y, w, h, [{ p: s.sw, c: T.i, n: 'I', u: 'A' }], T, { x0: f0 / 8, x1: f0 * 8, log: 1, xl: 'f', mark: [Math.max(f0 / 8, Math.min(f0 * 8, src.f)), ckNum(src.f, 'Hz') + (l && c ? '   f₀\u00a0' + ckNum(f0, 'Hz') : '')] }); return;
  }
  const t1 = Math.max(CK_WIN, H.length ? H[H.length - 1][0] : 0), t0 = t1 - CK_WIN, top = {}; let mv = 0, mi = 0; for (const q of H) { mv = Math.max(mv, Math.abs(q[1])); mi = Math.max(mi, Math.abs(q[2])); } const up = (m) => { if (!(m > 1e-9)) return 0; const e = Math.pow(10, Math.floor(Math.log10(m) + 1e-9)), f = m / e; return (f <= 1.001 ? 1 : f <= 2.001 ? 2 : f <= 5.001 ? 5 : 10) * e; }; top.V = up(mv); top.A = up(mi);
  ckPlot(g, x, y, w, h, [{ p: H.map((q) => [q[0], q[1]]), c: T.v, n: 'V ' + tr('ของ', 'of') + ' ' + ckShort(p), u: 'V' }, { p: H.map((q) => [q[0], q[2]]), c: T.i, n: 'I', u: 'A', k: 0.7 }], T, { x0: t0, x1: t1, top, xs: ckNum(t0 * s.scale, 's'), xl: ckNum(t1 * s.scale, 's') });
}
const ckShort = (p) => (p.n ? ckName(p.n) : tr(CKT[p.k].th, CKT[p.k].en));
/* the picture that stands for the circuit everywhere else: the circuit after a while of running, the current shown by marks */
function ckStill(C, dark, blown) {
  const T = ckTheme(dark), s = Object.assign(ckSim(C.p, null, new Set(blown || [])), { rate: 120 }), V = ckView(C, blown), g = ckPenSvg(), H = [], p = ckAbout(C), n = s.mode === 'dc' ? 0 : s.mode === 'ac' ? 150 : 180, note = () => { const q = p && s.at[p.i]; if (q) H.push([H.length * (CK_WIN / Math.max(n, 1)), -0 + q.v, q.i]); };
  if (n) { note(); for (let k = 0; k < n; k++) { ckStep(s, CK_WIN / n); if (s.mode !== 'ac') ckRange(s); note(); } } else { note(); if (H.length) H.push([CK_WIN, H[0][1], H[0][2]]); }
  ckBase(g, C, s, V, T, { still: 1 }); const F = ckWays(C, s), m = ckBig(s); for (const q of F.pieces) q.i = ckNow(q); for (const c of F.chains) c.ph = 16; F.draw(g, T, { gap: 64, ele: C.ele, min: Math.max(1e-7, m * 1e-3) }); ckGraph(g, C, s, V, T, H);
  return { b: V.b, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + V.b.join(' ') + '">' + g.out.join('') + '</svg>', s };
}
const ckBig = (s) => { let m = 0; for (const e of s.net.els) m = Math.max(m, Math.abs(e.i || 0)); for (const c of s.net.cond) m = Math.max(m, Math.abs(c.i || 0)); return m; };
/* the words of the box for AI and the search */
const ckAlt = (C) => tr('วงจรไฟฟ้า', 'Electric circuit') + ' ' + C.p.filter((p) => p.k !== 'wire').map((p) => ckShort(p) + (CKT[p.k].u && !p.u ? ' ' + ckNum(p.v, CKT[p.k].u) : '')).join(', ');

/* ---------- the box on the page ---------- */
/* the parts that count for the working out: when only a choice of looks changed, time goes on */
const ckElec = (C) => JSON.stringify(C.p.map((p) => [p.i, p.k, p.a, p.b, p.c, p.v, p.r, p.f, p.q, p.on, p.nf]));
function ckSet(rt, C) {
  const e = ckElec(C); if (!rt.s || rt.e !== e) {
    const old = rt.s, nf = {}; for (const p of C.p) if (p.k === 'fuse') { nf[p.i] = p.nf || 0; if (old && rt.nf && rt.nf[p.i] !== nf[p.i]) old.blown.delete(p.i); } rt.nf = nf; rt.e = e;
    const t = old ? old.clock || 0 : 0; rt.s = ckSim(C.p, old); rt.s.clock = t; if (!old || rt.s.mode === 'dc' || old.mode === 'dc' || old.scale !== rt.s.scale) { rt.H = []; rt.s.clock = 0; } if (old && old.mode === rt.s.mode && rt.s.mode === 'ac') rt.s.t = old.t;
    const m = ckBig(rt.s); if (!rt.ref || m > rt.ref * 5 || (m > 1e-9 && m < rt.ref * 0.04)) rt.ref = m > 1e-9 ? Math.pow(10, Math.round(Math.log10(m))) : 0;
  }
  rt.C = C; rt.V = ckView(C); if (C.b) rt.V.b = C.b; rt.F = ckWays(C, rt.s); rt.dirty = true;
}
function ckBuild(d, it) {
  const id = it.id; let rt = CKRT.get(id); if (!rt) { rt = { id, vis: true, H: [], last: 0 }; CKRT.set(id, rt); }
  rt.d = d; rt.it = it; rt.how0 = it.circ.how; try { ckSet(rt, ckClean(it.circ)); } catch (e) { CKRT.delete(id); return; }
  d.classList.add('live', 'no-ink', 'cktbox'); const sv = d.querySelector('svg'); if (!sv) { CKRT.delete(id); return; }
  ckCss(); const host = document.createElement('div'); host.className = 'ckhost'; sv.parentNode.insertBefore(host, sv); host.appendChild(sv);
  rt.cb = document.createElement('canvas'); rt.ct = document.createElement('canvas'); rt.cb.className = rt.ct.className = 'ckcv'; host.append(rt.cb, rt.ct); rt.sv = sv; rt.k = 0; rt.host = host;
  if (!S.present && !S.show) d.addEventListener('pointerdown', (e) => ckDown(rt, e), true);
  if (!CKR.io && window.IntersectionObserver) CKR.io = new IntersectionObserver((l) => { for (const x of l) for (const q of CKRT.values()) if (q.d === x.target) { q.vis = x.isIntersecting; if (q.vis) ckKick(); } });
  if (CKR.io) CKR.io.observe(d);
  if (!CKR.iv) CKR.iv = setInterval(() => { for (const [k, q] of CKRT) { if (!q.d.isConnected) { if (!findItem(k)) CKRT.delete(k); continue; } if (Math.abs(ckRes(q) - q.k) > q.k * 0.12) { q.dirty = true; ckKick(); } } if (CKR.bar && !CKR.bar.d.isConnected) CKR.bar = null; }, 700);
  ckKick();
}
function ckCss() { if (document.getElementById('ckCss')) return; const s = document.createElement('style'); s.id = 'ckCss'; s.textContent = '.item.cktbox{touch-action:none}.ckhost{position:relative}.ckcv{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}'
  + '#ckBar{position:fixed;z-index:18;box-sizing:border-box;width:max-content;min-width:min(330px,calc(100 * var(--vw, 1vw) - 16px));max-width:min(560px,calc(100 * var(--vw, 1vw) - 16px));padding:8px 10px;border-radius:16px;background:var(--surface);color:var(--fg);border:1px solid var(--line);box-shadow:var(--shadow);display:flex;flex-direction:column;gap:6px}#ckBar .ckr{display:flex;flex-wrap:wrap;align-items:center;gap:6px}#ckBar b{font-size:15px;white-space:nowrap}#ckBar .ckrd{font-size:14px;color:var(--muted);white-space:pre;margin-left:auto;font-variant-numeric:tabular-nums}#ckBar .cknote{font-size:14.5px;color:var(--muted)}#ckBar .chip,#ckBar .btn{min-height:44px;min-width:44px;font-size:15px;white-space:nowrap}#ckBar input[type=range]{flex:1 1 180px;min-width:120px;height:44px;margin:0}#ckBar input[type=text]{box-sizing:border-box;width:96px;min-height:44px;font-size:16px;text-align:center;border-radius:12px;border:1.5px solid var(--accent);background:var(--surface);color:var(--fg)}'; document.head.appendChild(s); }
const ckDark = () => darkBg(curBg());
/* pixels for one unit of the plane, by the size on the screen now */
function ckRes(rt) { const w = rt.V.b[2], h = rt.V.b[3], r = rt.host.getBoundingClientRect(), k = (r.width / w) * Math.min(window.devicePixelRatio || 1, 2); return Math.min(k, Math.sqrt(1.4e6 / (w * h))) || 1; }
function ckPaint(rt, base) {
  const [bx, by, bw, bh] = rt.V.b, T = rt.T = ckTheme(ckDark()), W = Math.max(1, Math.round(bw * rt.k)), H = Math.max(1, Math.round(bh * rt.k)), open = (cv) => { if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.setTransform(rt.k, 0, 0, rt.k, -bx * rt.k, -by * rt.k); return ckPen(c); };
  if (base) { ckBase(open(rt.cb), rt.C, rt.s, rt.V, T, { pick: CKR.bar && CKR.bar.id === rt.id ? CKR.bar.p : null }); if (rt.sv.style.visibility !== 'hidden') rt.sv.style.visibility = 'hidden'; }
  const g = open(rt.ct); rt.F.draw(g, T, { gap: rt.slow ? 64 : 32, ele: rt.C.ele, min: Math.max(1e-7, rt.ref * 1e-3) }); if (rt.V.g) ckGraph(g, rt.C, rt.s, rt.V, T, rt.H);
}
/* one frame of every circuit in sight, thirty a second at most; it stops by itself when nothing on the page moves */
function ckTick(ts) {
  CKR.raf = 0; if (!CKRT.size) return; const el = ts - CKR.last; let more = false;
  if (el < 30) { CKR.raf = requestAnimationFrame(ckTick); return; } CKR.last = ts; const dt = Math.min(0.05, el / 1000), run = animOn() && !document.hidden, hold = panMoving(), thin = ckThin();
  for (const rt of CKRT.values()) {
    if (!rt.vis || !rt.d.isConnected) continue; const s = rt.s; let base = rt.dirty; if (!rt.k || rt.dirty) { const k = ckRes(rt); if (Math.abs(k - rt.k) > rt.k * 0.1) { rt.k = k; base = true; } }
    if (hold && !base) { more = true; continue; } let moves = false; rt.slow = thin;
    if (run && !hold) {
      if (s.mode !== 'dc' && !(s.still && !rt.C.g)) { const was = s.blown.size; ckStep(s, dt); if (s.blown.size !== was) { rt.F = ckWays(rt.C, s); base = true; } s.clock = (s.clock || 0) + dt; moves = !s.bad; if (rt.C.g === 't') { const p = ckAbout(rt.C), q = p && s.at[p.i]; if (q) { rt.H.push([s.clock, q.v, q.i]); while (rt.H.length && rt.H[0][0] < s.clock - CK_WIN - 0.1) rt.H.shift(); } } }
      else if (rt.C.g === 't' && !rt.H.length) { const p = ckAbout(rt.C), q = p && s.at[p.i]; if (q) rt.H = [[0, q.v, q.i], [CK_WIN, q.v, q.i]]; }
      for (const p of rt.F.pieces) p.i = ckNow(p); const m = ckBig(s); if (m > rt.ref * 6) rt.ref = Math.pow(10, Math.round(Math.log10(m)));
      if (!thin && rt.ref && m > rt.ref * 1e-3) { rt.F.go(dt, 55 / rt.ref); moves = true; } else if (thin) rt.F.go(1e-9, 1);
    } else for (const p of rt.F.pieces) p.i = ckNow(p);
    if (moves && s.mode !== 'dc' && !s.still && ts - rt.last > 90) base = true;
    if (moves || base) { if (base) { rt.last = ts; rt.dirty = false; } ckPaint(rt, base); if (base && CKR.bar && CKR.bar.id === rt.id) ckBarRead(); } if (moves) more = true;
  }
  if (more && !document.hidden) CKR.raf = requestAnimationFrame(ckTick);
}
function ckKick() { if (!CKR.raf) { CKR.last = performance.now() - 40; CKR.raf = requestAnimationFrame(ckTick); } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) ckKick(); });
/* put a changed circuit back into its box: the drawing stays where it is on the page, one step of undo */
function ckBoxOf(it, C0, C) { const st = ckStill(C, ckDark(), ckGone(it && it.id)), b0 = (C0 && C0.b) || st.b, k = it ? it.w / b0[2] : 1, o = { svg: st.svg, circ: Object.assign({}, C, { b: st.b }), alt: ckAlt(C), tfit: 1 }; if (it) { o.x = Math.round(it.x + (st.b[0] - b0[0]) * k); o.y = Math.round(it.y + (st.b[1] - b0[1]) * k); o.w = Math.round(st.b[2] * k * 10) / 10;
  const was = C0 && C0.how === 2, now = C.how === 2; if (!was && now) { const h = o.w * st.b[3] / st.b[2], dx = Math.round(Math.max(8 - o.x, 0) || Math.min(W - 8 - o.w - o.x, 0)), dy = Math.round(Math.max(Math.min(H - 8 - h - o.y, 0), 8 - o.y)); if (dx || (dy < 0)) { o.x += dx; o.y += Math.min(dy, 0); o.circ.mv = [dx, Math.min(dy, 0)]; } } else if (was && !now && C.mv) { o.x -= C.mv[0]; o.y -= C.mv[1]; delete o.circ.mv; } } return o; }
const ckGone = (id) => { const rt = id && CKRT.get(id); return rt ? [...rt.s.blown].filter((i) => !(rt.fix && rt.fix.has(i))) : []; };
/* a box that is only seen here opens its working without changing the page: the picture under the canvas takes the new shape */
function ckLocal(rt, b0) { delete rt.C.b; rt.V = ckView(rt.C); const b = rt.V.b, it = rt.it, k = it.w / it.circ.b[2]; rt.sv.setAttribute('viewBox', b.join(' ')); rt.d.style.left = Math.max(0, Math.min(W - b[2] * k, it.x + (b[0] - it.circ.b[0]) * k)) + 'px'; rt.d.style.width = b[2] * k + 'px'; }
function ckSave(id, C, drop) {
  const it = findItem(id); if (!it) return; if (!ckMine(it) || S.present || S.show) { const rt = CKRT.get(id); if (rt) { const b = rt.V.b; ckSet(rt, C); if (rt.C.how !== rt.how0) ckLocal(rt, b); else rt.V.b = b; rt.how0 = rt.C.how; ckKick(); } return; } /* a presenter's box on another device: only seen here */
  const was = clone(S.page.items || []), items = clone(S.page.items || []).filter((x) => !(drop && drop.includes(x.id))), i = items.findIndex((x) => x.id === id); if (i < 0) return;
  if (!C.p.length) items.splice(i, 1); else items[i] = Object.assign({}, items[i], ckBoxOf(it, ckClean(it.circ), C)); const rt = CKRT.get(id); if (rt) rt.fix = null; setItems(items, was);
}
/* a new box with this circuit; at: [x, y, w] on the page, else in sight */
function ckNew(C, at) { if (!S.page || !planSimOk({ circ: 1 })) return null; const o = ckBoxOf(null, null, C), b = o.circ.b, w = Math.round(at && at[2] ? at[2] : Math.min(W - 60, b[2] * (window.innerWidth < 600 ? 2.4 : 1.45))), h = w * b[3] / b[2], [x, y] = at ? at : viewSpot(w, h), id = 'i' + uid(); addItem(Object.assign({ id, type: 'svg', x: Math.round(x), y: Math.round(y), w }, o)); return id; }

/* read from a drawing (lasso.js): the item at its place on the page, s times the usual size */
function ckDrawn(o, s) { const C = ckClean(o); if (!C.p.length) return null; const q = ckBoxOf(null, null, C), b = q.circ.b; return Object.assign({ type: 'svg', x: Math.round(b[0] * s), y: Math.round(b[1] * s), w: Math.round(b[2] * s) }, q); }
/* ---------- touching a circuit: a switch opens and closes, a gone fuse is replaced, any other part shows its strip ---------- */
function ckPlane(rt, x, y) { const r = rt.host.getBoundingClientRect(), k = rt.V.b[2] / (r.width || 1); return [rt.V.b[0] + (x - r.left) * k, rt.V.b[1] + (y - r.top) * k, k]; }
function ckHit(C, x, y, tol) { let best = null, bd = 1e9; for (const p of C.p) { let d; if (p.k === 'gnd') d = Math.hypot(x - p.a[0], y - p.a[1] - 14) - 14; else if (p.k === 'wire') d = ipSegD([x, y], p.a, p.b) + 8; else { const G = ckGeo(p), h = ckHalf(p), t = Math.max(-h, Math.min(h, (x - G.m[0]) * G.u[0] + (y - G.m[1]) * G.u[1])), q = G.P(t); d = Math.hypot(x - q[0], y - q[1]) - 14; } if (d < bd) { bd = d; best = p; } } return bd <= tol ? best : null; }
const ckDraws = () => S.tool === 'shape' && /^ck:/.test(S.shapeKind || '');
function ckDown(rt, e) {
  if (e.target.closest('button,input,select')) return; if (S.sel && S.sel.items.includes(rt.id)) return;
  if (ckDraws() && (e.pointerType !== 'touch' || S.finger)) { if (e.pointerType === 'touch') return; e.stopPropagation(); e.__boxInk = rt.id; onDown(e); return; } /* the shape tool goes on drawing here; a finger gets there by itself */
  if (S.tool === 'lasso' || S.tool === 'laser' || (e.pointerType === 'pen' && S.tool !== 'text') || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const [x, y, k] = ckPlane(rt, e.clientX, e.clientY), p = ckHit(rt.C, x, y, (e.pointerType === 'touch' ? 16 : 8) * k), how = !p && ckHowHit(rt, x, y, k) ? { i: '#how' } : null; if (!p && !how) return;
  if (S.finger && e.pointerType === 'touch' && S.tool !== 'text') { e.stopPropagation(); e.preventDefault(); }
  const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, t0 = performance.now(); let held = false;
  const end = () => { clearTimeout(hold); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', end, true); window.removeEventListener('pointermove', mv, true); window.removeEventListener('pointerdown', two, true); };
  const mv = (q) => { if (q.pointerId === id && Math.hypot(q.clientX - x0, q.clientY - y0) > 10) end(); }, two = (q) => { if (q.pointerId !== id) end(); };
  const up = (q) => { if (q.pointerId !== id) return; end(); const pt = P.get(id); if (pt && !held && performance.now() - t0 < 450) pt.mode = 'ignore'; /* the tap was for the part: the box is not picked */ if (!held && performance.now() - t0 < 450) ckTap(rt.id, (p || how).i); }, hold = setTimeout(() => { if (how) return; held = true; end(); const pt = P.get(id); if (pt) pt.mode = 'ignore'; ckStrip(rt.id, p.i); }, 480);
  window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', end, true); window.addEventListener('pointermove', mv, true); setTimeout(() => window.addEventListener('pointerdown', two, true), 0);
}
/* the heading, at least 44 high on the screen */
const ckHowHit = (rt, x, y, k) => { const H = rt.V.how; if (!H) return false; const m = Math.max(0, (44 * k - 30) / 2); return x > H.x - 4 && x < H.x + (H.open ? H.w : 98) + 8 && y > H.y - m && y < H.y + 30 + m; };
const ckEdit = (rt, f) => { const C = ckClean(JSON.parse(JSON.stringify(rt.C))); f(C); return C; };
function ckTap(id, pi) {
  const rt = CKRT.get(id); if (!rt) return; if (pi === '#how') { ckShut(); ckSave(id, ckEdit(rt, (C) => { C.how = C.how === 2 ? 1 : 2; })); return; } const p = rt.C.p.find((x) => x.i === pi); if (!p) return;
  if (p.k === 'sw') { ckShut(); ckSave(id, ckEdit(rt, (C) => { const q = C.p.find((x) => x.i === pi); if (q.on) delete q.on; else q.on = 1; })); return; }
  if (p.k === 'fuse' && rt.s.blown.has(pi)) { ckShut(); rt.fix = new Set([pi]); ckSave(id, ckEdit(rt, (C) => { const q = C.p.find((x) => x.i === pi); q.nf = (q.nf || 0) + 1; })); return; }
  if (CKR.bar && CKR.bar.id === id && CKR.bar.p === pi) { ckShut(); return; } ckStrip(id, pi);
}
/* the values of a part that can be changed: [key, name, unit, least, greatest, log] */
function ckVals(p) {
  const around = (v, L) => [Math.max(L[0], v / 10), Math.min(L[1], v * 10)], u = CKT[p.k].u, out = [];
  if (p.k === 'pot') out.push(['q', tr('ตำแหน่ง', 'Position'), '%', 0, 1, 0]);
  if (p.k === 'bat') out.push(['v', 'E', 'V', 0, Math.max(12, ckNice(p.v * 2)), 0], ['r', 'r', 'Ω', 0, Math.max(5, ckNice((p.r || 0) * 2)), 0]);
  else if (p.k === 'led') out.push(['v', 'V', 'V', 1.6, 3.4, 0]); else if (p.k === 'ac') { const a = around(p.f, [0.01, 1e7]); out.push(['f', 'f', 'Hz', a[0], a[1], 1]); const b = around(p.v, CK_LIM.ac); out.push(['v', 'V', 'V', b[0], b[1], 1]); }
  else if (u) { const a = around(p.v, CK_LIM[p.k]); out.push(['v', p.k === 'fuse' ? tr('ทนได้', 'Stands') : { cap: 'C', ind: 'L' }[p.k] || 'R', u, a[0], a[1], 1]); }
  return out;
}
const ckShow = (v, u) => (u === '%' ? Math.round((v || 0) * 100) + '%' : ckNum(v || 0, u));
/* two figures while sliding, and the numbers resistors come in feel natural that way */
const ckRound = (v, log) => { if (!log) return Math.round(v * 20) / 20; const e = Math.pow(10, Math.floor(Math.log10(v)) - 1); return +(Math.round(v / e) * e).toPrecision(3); };
function ckShut() { const B = CKR.bar; if (!B) return; CKR.bar = null; B.off(); B.d.remove(); const rt = CKRT.get(B.id); if (rt) { rt.dirty = true; ckKick(); } }
function ckStrip(id, pi, keep) {
  const o = keep || {}; ckShut(); const rt = CKRT.get(id), it = findItem(id), p = rt && rt.C.p.find((x) => x.i === pi); if (!p || !it) return; ckCss();
  const d = document.createElement('div'), B = CKR.bar = { id, p: pi, d, off() {} }, mine = ckMine(it) && !it.lock && !zoPin(it), mk = (t, f, on, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls || 'chip'; b.textContent = t; if (on != null) b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.onclick = f; return b; };
  d.id = 'ckBar'; d.className = 'no-ink'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', tr(CKT[p.k].th, CKT[p.k].en));
  const row = () => { const r = document.createElement('div'); r.className = 'ckr'; d.appendChild(r); return r; }, r1 = row(), h = document.createElement('b'), rd = document.createElement('span'); h.textContent = tr(CKT[p.k].th, CKT[p.k].en) + (p.n ? ' ' + ckName(p.n) : ''); rd.className = 'ckrd'; r1.append(h, rd); B.rd = rd;
  const set = (key, v, save) => { const C = ckEdit(rt, (c) => { const q = c.p.find((x) => x.i === pi); q[key] = v; if (key === 'v') { delete q.d; delete q.u; } delete q.h; if (key === 'v' && q.k === 'bulb') delete q.w; }); if (save) { const o2 = { key, all: B.all }; ckSave(id, ckClean(C)); setTimeout(() => { if (CKR.bar === B) ckStrip(id, pi, o2); }, 0); } else { const b = rt.V.b; ckSet(rt, C); rt.V.b = b; ckKick(); } };
  const L = ckVals(p), cur = L.find((x) => x[0] === o.key) || L[0];
  if (cur) {
    const r = row(), sl = document.createElement('input'); let was = p[cur[0]] || 0; const lo = cur[3], hi = cur[4], lg = cur[5] && lo > 0, to = (v) => (lg ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo)) * 1000, back = (x) => ckRound(lg ? lo * Math.pow(hi / lo, x / 1000) : lo + (hi - lo) * x / 1000, lg);
    for (const x of L) { const b = mk((x[1] ? x[1] + ' ' : '') + (p.u && x[0] === 'v' ? '?' : ckShow(p[x[0]], x[2])), () => { if (x !== cur) { ckStrip(id, pi, { key: x[0], all: B.all }); return; } type(); }, L.length > 1 ? x === cur : null); b.title = tr('แตะเพื่อพิมพ์ค่า', 'Tap to type a value'); r.appendChild(b); if (x === cur) B.vb = b; }
    const type = () => { const f = document.createElement('input'); f.type = 'text'; f.setAttribute('inputmode', 'text'); f.value = cur[2] === '%' ? Math.round(was * 100) : ckNum(was, cur[2]).replace('\u00a0', ' '); f.setAttribute('aria-label', cur[1]); B.vb.replaceWith(f); f.focus(); f.select(); let done = false; const ok = () => { if (done) return; done = true; let v = ckParse(f.value.replace('%', ''), cur[2], was); if (cur[2] === '%') v /= 100; if (isFinite(v) && v >= 0) set(cur[0], v, true); else ckStrip(id, pi, { key: cur[0], all: B.all }); }; f.onblur = ok; f.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') f.blur(); if (e.key === 'Escape') { done = true; ckStrip(id, pi, { key: cur[0], all: B.all }); } }; };
    sl.type = 'range'; sl.min = 0; sl.max = 1000; sl.value = Math.round(to(was)); sl.setAttribute('aria-label', cur[1]); sl.oninput = () => { was = back(+sl.value); B.vb.textContent = (cur[1] ? cur[1] + ' ' : '') + ckShow(was, cur[2]); set(cur[0], was, false); }; sl.onchange = () => { was = back(+sl.value); set(cur[0], was, true); }; r.appendChild(sl);
  }
  if (p.u && mine) ckAskRow(id, pi, rt, row());
  const r3 = row();
  if (mine && p.k !== 'wire' && p.k !== 'gnd') { const free = !ckJoined(rt, p), pole = ['bat', 'dio', 'led'].includes(p.k); if (pole) r3.appendChild(mk(tr('กลับขั้ว', 'Reverse'), () => { ckSave(id, ckEdit(rt, (C) => { const q = C.p.find((x) => x.i === pi), z = q.a; q.a = q.b; q.b = z; })); setTimeout(() => ckStrip(id, pi, { all: B.all }), 0); })); if (free) r3.appendChild(mk(tr('หมุน', 'Turn'), () => { ckSave(id, ckEdit(rt, (C) => { const q = C.p.find((x) => x.i === pi), G = ckGeo(q), t = (z) => [G.m[0] - (z[1] - G.m[1]), G.m[1] + (z[0] - G.m[0])]; q.a = t(q.a); q.b = t(q.b); if (q.c) q.c = t(q.c); })); setTimeout(() => ckStrip(id, pi, { all: B.all }), 0); })); }
  if (mine) r3.appendChild(mk(tr('ลบ', 'Delete'), () => { ckShut(); ckSave(id, ckEdit(rt, (C) => { C.p = C.p.filter((x) => x.i !== pi); delete C.tree; })); }));
  B.all = !!o.all || p.k === 'wire'; const flag = (k, v) => { const C = ckEdit(rt, (c) => { if (v) c[k] = v; else delete c[k]; if (k === 'g') c.gi = p.k === 'wire' ? c.gi : pi; }); if (k === 'zig') store_ls.set('tp-ck-zig', v ? '1' : ''); if (k === 'ele') store_ls.set('tp-ck-ele', v ? '1' : ''); ckSave(id, C); setTimeout(() => ckStrip(id, pi, { all: true, key: cur && cur[0] }), 0); };
  if (ckUnk(rt.C) && p.k !== 'wire') { /* nothing more to show until the values are known */ } else if (!B.all) r3.appendChild(mk(tr('การแสดงผล', 'Display'), () => ckStrip(id, pi, { all: true, key: cur && cur[0] })));
  else { const r4 = r3, C = rt.C, hasF = C.p.some((q) => q.k === 'ac') && !C.p.some((q) => q.k === 'dio' || q.k === 'led'); r4.append(mk(tr('อิเล็กตรอน', 'Electrons'), () => flag('ele', !C.ele && 1), !!C.ele), mk(tr('สีตามศักย์', 'Colour by potential'), () => flag('pot', !C.pot && 1), !!C.pot), mk(tr('ค่าทุกชิ้น', 'Every value'), () => flag('vals', !C.vals && 1), !!C.vals), mk(tr('กราฟเวลา', 'Graph of time'), () => flag('g', C.g === 't' && (p.k === 'wire' || C.gi === pi) ? '' : 't'), C.g === 't')); if (hasF) r4.appendChild(mk(tr('กราฟความถี่', 'Graph of frequency'), () => flag('g', C.g === 'f' ? '' : 'f'), C.g === 'f')); if (ckHow(C, rt.s)) r4.appendChild(mk(tr('วิธีคิด', 'Working'), () => flag('how', C.how ? 0 : 2), !!C.how)); if (C.p.some((q) => ['res', 'vr', 'pot'].includes(q.k))) r4.appendChild(mk(tr('ตัวต้านทานแบบหยัก', 'Zigzag resistors'), () => flag('zig', !C.zig && 1), !!C.zig)); }
  if (mine && B.all && ivOn()) r3.appendChild(mk(tr('รุ่น', 'Versions'), () => { ckShut(); ivOpen(id); }));
  if (!r3.children.length) r3.remove(); document.body.appendChild(d); ckBarRead(); ckBarPlace();
  /* it goes when anything else is touched, the page moves, or the pen comes down */
  const away = (e) => { if (!d.contains(e.target)) { const q = e.target.closest && e.target.closest('.cktbox'); if (q && q.dataset.id === id && e.pointerType !== 'pen') { setTimeout(() => { if (CKR.bar === B && performance.now() - B.t > 700) ckShut(); }, 520); return; } ckShut(); } }, key = (e) => { if (e.key === 'Escape') ckShut(); }, z0 = [S.zoom, S.tx, S.ty, S.pid].join(), iv = setInterval(() => { if (CKR.bar !== B) return; if ([S.zoom, S.tx, S.ty, S.pid].join() !== z0 && !d.contains(document.activeElement)) ckShut(); else if (!findItem(id)) ckShut(); }, 200);
  B.t = performance.now(); setTimeout(() => { if (CKR.bar === B) window.addEventListener('pointerdown', away, true); }, 0); window.addEventListener('keydown', key, true); B.off = () => { clearInterval(iv); window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key, true); }; rt.dirty = true; ckKick();
}
/* the writing by this part: said once, with the way to have it read (AI, by this tap only); typing and sliding are above */
function ckAskRow(id, pi, rt, r) {
  const L = (rt.C.wl || []).filter((w) => w.p.includes(pi)), t = document.createElement('span'); t.className = 'cknote'; t.textContent = L.length ? tr('มีค่าเขียนไว้แต่ยังไม่ได้อ่าน', 'A written value is not read yet') : tr('ยังไม่แน่ใจค่าของชิ้นนี้ พิมพ์ค่าได้', 'This value is not certain. Type it'); r.appendChild(t); if (!L.length || !flagOn('inkvals')) return;
  const told = (T, W) => { const now = CKRT.get(id); if (!T || !now) return false; const C = ckEdit(now, (c) => ckTell(c, W, T)); if (JSON.stringify(C) === JSON.stringify(now.C)) return false; const mineOpen = CKR.bar && CKR.bar.id === id; ckSave(id, ckClean(C)); if (mineOpen) setTimeout(() => ckStrip(id, pi), 0); return true; };
  const W = rt.C.wl.slice(), b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.a = 'read'; b.textContent = tr('ให้ AI อ่าน', 'Read it with AI'); b.onclick = async () => { b.disabled = true; try { await need('naming'); const it = findItem(id), T = await NM.read(W.map((w) => w.s), it && itemBox(it)); if (T && !told(T, W)) toast(tr('อ่านไม่ออก พิมพ์ค่าได้', 'It could not be read. Type the value'), 3000); } catch (e) { toast(tr('อ่านไม่สำเร็จ', 'Reading failed'), 2500); } b.disabled = false; }; r.appendChild(b);
  /* read meanwhile for some other reason: used at once, without asking */
  need('naming').then(() => NM.peek(W.map((w) => w.s))).then((T) => { if (T.some((x) => x != null)) told(T, W); }).catch(() => {});
}
/* the words of those labels into the parts. A label that may be about two parts gives its number only when one of them takes it */
function ckTell(c, W, T) {
  const by = new Map(c.p.map((p) => [p.i, p])), done = new Set(), R = NM.tell(W.map((w, j) => ({ t: T[j], p: w.p.map((i) => by.get(i)).filter((p) => p && p.u).map((p) => ({ i: p.i, k: p.k, n: p.n })) }))); for (const [i, x] of R) { const p = by.get(i); if (x.n) p.n = x.n; if (x.clear) { delete p.u; delete p.h; } for (const k of ['v', 'r', 'w', 'f']) if (x[k] != null) { p[k] = x[k]; if (k === 'v') { delete p.u; delete p.d; delete p.h; } } }
  W.forEach((w, j) => { if (T[j]) done.add(w.s.join()); }); c.wl = (c.wl || []).filter((w) => !done.has(w.s.join()));
}
function ckBarRead() { const B = CKR.bar, rt = B && CKRT.get(B.id); if (!rt) return; const o = rt.s.at[B.p], p = rt.C.p.find((x) => x.i === B.p); if (!o || !p || ckUnk(rt.C)) { B.rd.textContent = ''; return; } const z = (x, m) => (Math.abs(x) < m ? 0 : Math.abs(x)); const t = p.k === 'gnd' ? '' : ckNum(z(o.ri, 1e-8), 'A') + (CK_COND[p.k] ? '' : '  ' + ckNum(z(o.rv, 1e-6), 'V') + (['cap', 'ind'].includes(p.k) ? '' : '  ' + ckNum(z(o.rp, 1e-9), 'W'))); if (B.rd.textContent !== t) B.rd.textContent = t; }
function ckBarPlace() {
  const B = CKR.bar, rt = CKRT.get(B.id), p = rt.C.p.find((x) => x.i === B.p), m = p.k === 'gnd' ? p.a : ckGeo(p).m, r = rt.host.getBoundingClientRect(), k = r.width / rt.V.b[2], x = r.left + (m[0] - rt.V.b[0]) * k, y = r.top + (m[1] - rt.V.b[1]) * k, w = B.d.offsetWidth, h = B.d.offsetHeight, vw = window.innerWidth, T = document.getElementById('palTalk'), ty = T && T.offsetHeight ? T.getBoundingClientRect().top : 0, vh = ty > window.innerHeight * 0.6 ? ty : window.innerHeight /* over the strip one talks to the companion in */, gap = 34 * k + 12, top = 60;
  /* beside the whole circuit when there is room (nothing of it covered), else over or under the part */
  const side = r.right + 10 + w < vw - 8 ? r.right + 10 : r.left - 10 - w > 8 ? r.left - 10 - w : 0; if (side && r.bottom + 8 + h >= vh - 8) { B.d.style.left = Math.round(side) + 'px'; B.d.style.top = Math.round(Math.max(130, Math.min(vh - h - 8, y - h / 2))) + 'px'; return; }
  let Y = r.bottom + 8 + h < vh - 8 ? r.bottom + 8 : r.top - h - 8 > top ? r.top - h - 8 : y - gap - h > top ? y - gap - h : Math.min(vh - h - 8, y + gap); B.d.style.left = Math.round(Math.max(8, Math.min(vw - w - 8, x - w / 2))) + 'px'; B.d.style.top = Math.round(Math.max(8, Y)) + 'px';
}
document.addEventListener('burin-talk', () => { if (CKR.bar && CKR.bar.d.isConnected && CKRT.get(CKR.bar.id)) ckBarPlace(); });
const ckJoined = (rt, p) => { const k = [ckKey(p.a), ckKey(p.b)]; return rt.C.p.some((q) => q !== p && ((q.k === 'wire' && (ipSegD(p.a, q.a, q.b) < 1 || ipSegD(p.b, q.a, q.b) < 1)) || k.includes(ckKey(q.a)) || k.includes(ckKey(q.b)))); };

/* ---------- making circuits (task 8.23): drawn part by part with the shape tool, ready ones for the sheet of models, and from words
   ---------- */

/* ----- drawing: every circuit of the page has a plane of its own; ends join by themselves ----- */
function ckFrames() {
  const out = []; for (const it of (S.page && S.page.items) || []) { if (!it || !it.circ || it.type !== 'svg' || !ckMine(it) || it.lock || zoPin(it) || zoHid(it)) continue; const rt = CKRT.get(it.id), C = rt ? rt.C : ckClean(it.circ), b = rt ? rt.V.b : C.b; if (!b) continue; let x = it.x, y = it.y, k = it.w / b[2];
    if (rt && rt.host && rt.host.isConnected) { const r = rt.host.getBoundingClientRect(), p = toLogical(r.left, r.top), q = toLogical(r.right, r.bottom); x = p[0]; y = p[1]; k = (q[0] - p[0]) / b[2]; } out.push({ it, C, k, ox: x - b[0] * k, oy: y - b[1] * k, box: [x, y, x + b[2] * k, y + b[3] * k] }); }
  return out;
}
const ckTo = (F, p) => [(p[0] - F.ox) / F.k, (p[1] - F.oy) / F.k], ckFrom = (F, u) => [F.ox + u[0] * F.k, F.oy + u[1] * F.k], ckGrid = (u) => [Math.round(u[0] / CKG) * CKG, Math.round(u[1] / CKG) * CKG];
/* the end of a part, or a place on a wire, within reach of this point of the page */
function ckNear(Fs, p, R) {
  let best = null; for (const F of Fs) { const u = ckTo(F, p); for (const q of F.C.p) for (const z of q.k === 'gnd' ? [q.a] : q.c ? [q.a, q.b, q.c] : [q.a, q.b]) { const d = Math.hypot(u[0] - z[0], u[1] - z[1]) * F.k; if (d < R && (!best || d < best.d)) best = { F, u: z.slice(), d, end: 1 }; } }
  if (best) return best;
  for (const F of Fs) { const u = ckTo(F, p); for (const q of F.C.p) if (q.k === 'wire') { const d = ipSegD(u, q.a, q.b) * F.k; if (d < R * 0.8 && (!best || d < best.d)) { const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), ux = (q.b[0] - q.a[0]) / L, uy = (q.b[1] - q.a[1]) / L; let t = (u[0] - q.a[0]) * ux + (u[1] - q.a[1]) * uy; t = Math.max(0, Math.min(L, Math.round(t / CKG) * CKG)); best = { F, u: [q.a[0] + ux * t, q.a[1] + uy * t], d, wire: q }; } } }
  return best;
}
/* do two straight pieces lie on each other over some length */
function ckOver(a, b, c, d) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, f = (q) => [(q[0] - a[0]) * ux + (q[1] - a[1]) * uy, Math.abs((q[1] - a[1]) * ux - (q[0] - a[0]) * uy)], p = f(c), q = f(d); if (p[1] > 6 || q[1] > 6) return 0; return Math.max(0, Math.min(L, Math.max(p[0], q[0])) - Math.max(0, Math.min(p[0], q[0]))); }
const ckPart = (k, a, b, o) => Object.assign({ i: ckId(), k, a, b }, CKT[k].v != null ? { v: CKT[k].v } : {}, k === 'ac' ? { f: 50 } : {}, k === 'pot' ? { q: 0.5 } : {}, k === 'sw' ? { on: 1 } : {}, o || {});
/* what a drag from A to B (points of the page) makes: { F the circuit it goes to, add new parts, cut a wire that is replaced, join
   other circuits it brings together, rings where it joins, hit a part that was only tapped } */
function ckPlan(kind, A, B, type) {
  const Fs = ckFrames(), sc = (S.base || 1) * (S.zoom || 1), R = Math.min(44, (type === 'pen' ? 28 : type === 'touch' ? 34 : 22) / sc) /* an end sits on the grid, so up to 17 from where the pen was lifted */, tap = Math.hypot(B[0] - A[0], B[1] - A[1]) * sc < 14, gnd = kind === 'gnd', wire = kind === 'wire';
  if (tap && !gnd) for (const F of Fs) { const u = ckTo(F, A), p = ckHit(F.C, u[0], u[1], 2 / F.k); if (p && p.k !== 'wire') { const e = Math.min(Math.hypot(u[0] - p.a[0], u[1] - p.a[1]), Math.hypot(u[0] - p.b[0], u[1] - p.b[1])); if (e * F.k > R * 0.6) return { F, hit: p.i, add: [], rings: [] }; } }
  const na = ckNear(Fs, A, R), nb = tap || gnd ? null : ckNear(Fs, B, R); let F = (na && na.F) || (nb && nb.F) || Fs.find((f) => A[0] > f.box[0] - 70 && A[0] < f.box[2] + 70 && A[1] > f.box[1] - 70 && A[1] < f.box[3] + 70) || { it: null, C: { v: 1, p: [] }, k: 1.2, ox: A[0], oy: A[1], box: null };
  const join = nb && nb.F !== F ? [nb.F] : [], more = []; for (const f of join) for (const p of f.C.p) { const t = (u) => ckTo(F, ckFrom(f, u)).map((x) => Math.round(x * 2) / 2), q = Object.assign({}, p, { a: t(p.a), b: t(p.b) }); if (p.c) q.c = t(p.c); if (F.C.p.some((x) => x.i === q.i)) q.i = ckId(); more.push(q); }
  const old = F.C.p.concat(more), rings = [], ring = (n) => { if (n) rings.push(ckFrom(n.F, n.u)); }; ring(na); ring(nb);
  let a = na ? na.u : ckGrid(ckTo(F, A)), b = nb ? (nb.F === F ? nb.u : ckTo(F, ckFrom(nb.F, nb.u)).map((x) => Math.round(x * 2) / 2)) : ckGrid(ckTo(F, B)); const add = [], cut = [], done = () => ({ F, add, cut, join, more, rings });
  if (gnd) { add.push(ckPart('gnd', a, a)); return done(); }
  if (tap) {
    if (wire) return null; const h = Math.max(30, ckHalf({ k: kind, v: 6 }) + 8);
    if (na && na.wire) { ckInsert(kind, na.wire, na.u, h, add, cut); return done(); }
    if (na) { /* goes on from this end, straight ahead of what is there, where nothing lies yet */
      const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], out = []; for (const p of old) for (const [x, y] of [[p.a, p.b], [p.b, p.a]]) if (ckKey(x) === ckKey(a) && ckKey(x) !== ckKey(y)) { const L = Math.hypot(y[0] - x[0], y[1] - x[1]); out.push([(y[0] - x[0]) / L, (y[1] - x[1]) / L]); }
      const sco = (d) => { let s = 0; for (const o of out) { const q = o[0] * d[0] + o[1] * d[1]; if (q > 0.7) s += 9; if (q < -0.9) s -= 1; } const e = [a[0] + d[0] * 80, a[1] + d[1] * 80]; for (const p of old) if (p.k !== 'gnd' && ckOver(a, e, p.a, p.b) > 6) s += 5; return s; }; D.sort((x, y) => sco(x) - sco(y)); b = [a[0] + D[0][0] * 80, a[1] + D[0][1] * 80];
    } else { a = [a[0] - 40, a[1]]; b = [a[0] + 80, a[1]]; }
    add.push(ckPart(kind, a, b)); return done();
  }
  const flat = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
  if (!nb && !(na && wire && Math.min(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) > 0.3 * Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])))) { if (flat) b[1] = a[1]; else b[0] = a[0]; } else if (nb && !na && !wire) { a = a.slice(); if (flat) a[1] = b[1]; else a[0] = b[0]; }
  if (!nb && !wire) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), min = Math.max(60, 2 * ckHalf({ k: kind, v: 6 }) + 12); if (L < min) { const s = flat ? Math.sign(B[0] - A[0]) || 1 : Math.sign(B[1] - A[1]) || 1; b = flat ? [a[0] + s * min, a[1]] : [a[0], a[1] + s * min]; } }
  if (ckKey(a) === ckKey(b)) return null;
  /* along one wire: the part takes that place in it */
  if (!wire) { const w = old.find((p) => p.k === 'wire' && ipSegD(a, p.a, p.b) < 1.5 && ipSegD(b, p.a, p.b) < 1.5); if (w) { ckInsert(kind, w, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, add, cut, a, b); return done(); } }
  const lies = (p, q) => old.reduce((s, x) => s + (x.k !== 'gnd' && ckOver(p, q, x.a, x.b) > 6 ? 1 : 0), 0), W = (p, q) => { if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1) add.push(ckPart('wire', p, q)); }, bent = Math.abs(a[0] - b[0]) > 1 && Math.abs(a[1] - b[1]) > 1;
  if (wire) { if (!bent) { W(a, b); return done(); } const c1 = [b[0], a[1]], c2 = [a[0], b[1]], s1 = lies(a, c1) + lies(c1, b), s2 = lies(a, c2) + lies(c2, b), c = s1 < s2 || (s1 === s2 && flat) ? c1 : c2; W(a, c); W(c, b); return done(); }
  if (bent) { const c = flat ? [b[0], a[1]] : [a[0], b[1]]; if (Math.hypot(c[0] - a[0], c[1] - a[1]) >= 2 * ckHalf({ k: kind, v: 6 }) + 4 && !lies(a, c)) { add.push(ckPart(kind, a, c)); W(c, b); return done(); } }
  /* where another part lies already: beside it, joined to the same two ends */
  if (!bent && lies(a, b)) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], bad = (s) => { const p = [a[0] + n[0] * s, a[1] + n[1] * s], q = [b[0] + n[0] * s, b[1] + n[1] * s]; return lies(p, q) * 10 + old.reduce((z, x) => z + (x.k !== 'gnd' && ipSegD(ckGeo(x).m, p, q) < 40 ? 1 : 0), 0); }; const s = [-80, 80, -160, 160].map((x) => [bad(x), Math.abs(x), x]).sort((x, y) => x[0] - y[0] || x[1] - y[1])[0][2], p = [a[0] + n[0] * s, a[1] + n[1] * s], q = [b[0] + n[0] * s, b[1] + n[1] * s]; W(a, p); add.push(ckPart(kind, p, q)); W(q, b); return done(); }
  add.push(ckPart(kind, a, b)); return done();
}
function ckInsert(kind, w, m, h, add, cut, a, b) {
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; let t = (m[0] - w.a[0]) * u[0] + (m[1] - w.a[1]) * u[1]; h = Math.min(h, L / 2); t = Math.max(h, Math.min(L - h, t)); const at = (x) => [w.a[0] + u[0] * x, w.a[1] + u[1] * x]; let p = at(t - h), q = at(t + h);
  cut.push(w.i); if (t - h > 1) add.push(ckPart('wire', w.a, p)); if (L - t - h > 1) add.push(ckPart('wire', q, w.b)); if (a && (b[0] - a[0]) * u[0] + (b[1] - a[1]) * u[1] < 0) { const z = p; p = q; q = z; } add.push(ckPart(kind, p, q));
}
/* straight wires that follow one another become one, doubled ones go, and new parts get their names */
function ckTidy(C) {
  C.p = C.p.filter((p, i) => p.k !== 'wire' || (ckKey(p.a) !== ckKey(p.b) && !C.p.some((q, j) => j < i && q.k === 'wire' && ((ckKey(q.a) === ckKey(p.a) && ckKey(q.b) === ckKey(p.b)) || (ckKey(q.a) === ckKey(p.b) && ckKey(q.b) === ckKey(p.a))))));
  for (let go = true; go;) { go = false; const ends = new Map(), put = (z, p) => { const k = ckKey(z); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(p); }; for (const p of C.p) { put(p.a, p); if (p.k !== 'gnd') put(p.b, p); if (p.c) put(p.c, p); }
    for (const [k, l] of ends) { if (l.length !== 2 || l[0].k !== 'wire' || l[1].k !== 'wire' || l[0] === l[1]) continue; const [p, q] = l, o = (x) => (ckKey(x.a) === k ? x.b : x.a), m = ckKey(p.a) === k ? p.a : p.b, x = o(p), y = o(q), c = (x[0] - m[0]) * (y[1] - m[1]) - (x[1] - m[1]) * (y[0] - m[0]), d = (x[0] - m[0]) * (y[0] - m[0]) + (x[1] - m[1]) * (y[1] - m[1]); if (Math.abs(c) > 1 || d > 0) continue; p.a = x; p.b = y; C.p.splice(C.p.indexOf(q), 1); go = true; break; } }
  for (const p of C.p) { const n = CKT[p.k].n; if (!n || p.n || p.h) continue; let j = 1; while (C.p.some((q) => q.n === n + j)) j++; p.n = n + j; }
  return C;
}
function ckMakePlan(P) {
  const C = ckClean(JSON.parse(JSON.stringify(P.F.C))); C.p = C.p.filter((p) => !P.cut.includes(p.i)).concat(JSON.parse(JSON.stringify(P.more.filter((p) => !P.cut.includes(p.i)))), JSON.parse(JSON.stringify(P.add))); for (const f of P.join) for (const k of ['g', 'gi', 't']) if (f.C[k] && !C[k]) C[k] = f.C[k]; delete C.tree; if (!P.F.it) { if (store_ls.get('tp-ck-zig')) C.zig = 1; if (store_ls.get('tp-ck-ele')) C.ele = 1; }
  for (const p of C.p) if (p.k === 'pot' && !p.c) { const G = ckGeo(p), s = G.n[1] < 0 || (!G.n[1] && G.n[0] < 0) ? -1 : 1; p.c = G.P(0, 60 * s).map((x) => Math.round(x)); }
  return ckTidy(C);
}
/* while dragging: the part as it will be, and a ring round every end it joins */
function ckPreview(c, pt) {
  const P = ckPlan(S.shapeKind.slice(3), pt.a, pt.b, pt.type), T = ckTheme(ckDark()), sc = (S.base || 1) * (S.zoom || 1); if (!P) return; c.save();
  for (const z of P.rings) { c.beginPath(); c.arc(z[0], z[1], 10 / sc, 0, 6.2832); c.strokeStyle = T.dark ? 'rgba(143,180,255,0.9)' : 'rgba(37,99,235,0.8)'; c.lineWidth = 2.5 / sc; c.stroke(); }
  c.translate(P.F.ox, P.F.oy); c.scale(P.F.k, P.F.k); const g = ckPen(c), zig = P.F.it ? P.F.C.zig : store_ls.get('tp-ck-zig'); for (const p of P.add) ckSymbol(g, p, { T, zig }); c.restore();
}
function ckCommit(kind, pt) {
  clearLive(); if (!S.page) return; const P = ckPlan(kind.slice(3), pt.a, pt.b, pt.type); if (!P) return; if (P.hit) { ckStrip(P.F.it.id, P.hit); return; } if (!P.add.length) return; const C = ckMakePlan(P);
  if (P.F.it) ckSave(P.F.it.id, C, P.join.map((f) => f.it.id));
  else { if (!planSimOk({ circ: 1 })) return; const o = ckBoxOf(null, null, C), b = o.circ.b, k = P.F.k; addItem(Object.assign({ type: 'svg', x: Math.round(P.F.ox + b[0] * k), y: Math.round(P.F.oy + b[1] * k), w: Math.round(b[2] * k * 10) / 10 }, o)); }
  if (!store_ls.get('tp-cktip')) { store_ls.set('tp-cktip', '1'); toast(tr('ลากต่อจากปลายเดิมได้เลย ครบวงจรแล้วไฟเดินเอง แตะชิ้นส่วนเพื่อเปลี่ยนค่า', 'Go on from any end. The current flows once the loop is closed. Tap a part to change it'), 4500); }
}
/* the parts in the sheet of the shape tool (tab เฉพาะวิชา) */
const CK_SHORT = { vr: 'ปรับค่าได้', ac: 'กระแสสลับ', gal: 'มิเตอร์ G' };
function ckShapes(g) {
  const T = Object.assign(ckTheme(false), { ink: 'currentColor', plate: 'none', halo: 'none', v: '#5C80E8', i: '#DF7432' }), box = document.createDocumentFragment(), h = document.createElement('span'); h.className = 'label shpsec'; h.textContent = tr('วงจรไฟฟ้า ลากต่อกันให้ครบวงจรแล้วไฟเดิน', 'Electric circuit: draw a closed loop and the current flows'); box.appendChild(h);
  for (const k of CK_ORDER) { const b = document.createElement('button'), s = ckPenSvg(), p = ckPart(k, k === 'gnd' ? [0, -14] : [-34, 0], [34, 0], k === 'bat' ? { v: 6 } : k === 'sw' ? { on: 0 } : {}); if (k === 'pot') p.c = [0, 26]; ckSymbol(s, p, { T, zig: store_ls.get('tp-ck-zig') }); b.type = 'button'; b.className = 'shp'; b.dataset.ck = k; b.setAttribute('aria-pressed', S.shapeKind === 'ck:' + k ? 'true' : 'false'); b.innerHTML = '<svg viewBox="-35 -26 70 52" style="width:48px;height:32px" aria-hidden="true">' + s.out.join('') + '</svg><span></span>'; b.querySelector('span').textContent = CK_SHORT[k] ? tr(CK_SHORT[k], CKT[k].en) : tr(CKT[k].th, CKT[k].en); b.title = tr(CKT[k].th, CKT[k].en);
    b.onclick = () => { S.shapeKind = 'ck:' + k; store_ls.set('tp-shapekind', S.shapeKind); renderShapes.tab = null; renderShapes(); closePops(); }; box.appendChild(b); }
  if (((S.nb && S.nb.subject) || 'phys') === 'bio') g.appendChild(box); else g.insertBefore(box, g.firstChild);
}

/* ----- a circuit laid out from series and parallel: ['s', ...], ['p', ...] or a part { k, v, ... } ----- */
const CK_UP = 80;
function ckTree(tree, src, o) {
  const C = Object.assign({ v: 1, p: [] }, o || {}), W = (a, b) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.5) C.p.push(ckPart('wire', a, b)); }, leaf = (n) => !Array.isArray(n);
  const wd = (n) => (leaf(n) ? n.wd || 100 : n[0] === 's' ? n.slice(1).reduce((s, x) => s + wd(x), 0) : Math.max(...n.slice(1).map(wd)) + 40), ht = (n) => (leaf(n) ? 0 : n[0] === 's' ? Math.max(...n.slice(1).map(ht)) : n.slice(1).reduce((s, x) => s + ht(x), 0) + CK_UP * (n.length - 2));
  const lay = (n, x, y, w, top) => {
    if (leaf(n)) { const m = x + w / 2, q = Object.assign(ckPart(n.k, [m - 30, y], [m + 30, y]), n); delete q.wd; W([x, y], q.a); C.p.push(q); W(q.b, [x + w, y]); return q.i; }
    if (n[0] === 's') { const all = n.slice(1), ex = (w - wd(n)) / all.length; return ['s'].concat(all.map((c) => { const u = wd(c) + ex, r = lay(c, x, y, u); x += u; return r; })); }
    const e = top ? 0 : 20; W([x, y], [x + e, y]); W([x + w - e, y], [x + w, y]); let z = y; return ['p'].concat(n.slice(1).map((c, j) => { if (j) { W([x + e, z], [x + e, y]); W([x + w - e, z], [x + w - e, y]); } z = y; const r = lay(c, x + e, y, w - 2 * e); y += ht(c) + CK_UP; return r; }));
  };
  const w = Math.max(wd(tree), 200), ids = lay(tree, 0, 0, w, !leaf(tree) && tree[0] === 'p'), y = ht(tree) + (ht(tree) ? CK_UP : 110), b = Object.assign(ckPart(src.k, [w / 2 + 30, y], [w / 2 - 30, y]), src); C.p.push(b); W([0, 0], [0, y]); W([0, y], b.b); W(b.a, [w, y]); W([w, y], [w, 0]);
  if (C.sum) C.tree = ids; return ckTidy(C);
}
/* R1 + (R2 ขนาน R3) written with the values as they are now */
function ckForm(n, C, in1) { if (typeof n === 'string') { const p = C.p.find((q) => q.i === n); if (!p || !['res', 'vr', 'bulb', 'pot'].includes(p.k)) throw 0; return ckNum(p.v, 'Ω').replace('\u00a0Ω', ''); } const t = n.slice(1).map((x) => ckForm(x, C, 1)).join(n[0] === 's' ? ' + ' : ' ' + tr('ขนาน', 'parallel') + ' '); return in1 ? '(' + t + ')' : t; }
function ckSumLine(C, s) { const t = ckTotal(s); if (!t) return ''; let f = ''; try { if (Array.isArray(C.tree) && C.tree.length > 1) f = ' = ' + ckForm(C.tree, C); } catch (e) { f = ''; } if (f.length > 60) f = ''; return tr('R\u00a0รวม', 'Total\u00a0R') + f + ' = ' + ckNum(t.R, 'Ω') + '   I = ' + ckNum(t.i, 'A') + '   P = ' + ckNum(t.p, 'W'); }

/* ----- ready circuits for the sheet of models: [name, what to see, words to find it by, circuit] ----- */
const ckP = (k, v, o) => Object.assign({ k }, v != null ? { v } : {}, o || {});
const ckLoop = (p, o) => ckTidy(Object.assign({ v: 1, p: p.map((x) => ckPart(x[0], x[1], x[2], x[3])) }, o || {}));
const CK_READY = [
  ['กฎของโอห์ม', 'เลื่อนความต่างศักย์หรือความต้านทาน แล้วอ่านกระแส', 'ohm law แอมมิเตอร์ โวลต์มิเตอร์', () => ckTree(['s', ckP('sw'), ckP('amm'), ['p', ckP('res', 10), ckP('volt')]], ckP('bat', 6))],
  ['หลอดไฟต่ออนุกรม', 'กระแสเท่ากันทุกหลอด หลอดเดียวขาดดับหมด', 'series bulbs', () => ckTree(['s', ckP('sw'), ckP('bulb', 6), ckP('bulb', 6), ckP('amm')], ckP('bat', 6), { vals: 1 })],
  ['หลอดไฟต่อขนาน', 'ความต่างศักย์เท่ากัน ปิดเปิดแยกกันได้', 'parallel bulbs', () => ckTree(['p', ['s', ckP('sw'), ckP('bulb', 6)], ['s', ckP('sw'), ckP('bulb', 6)]], ckP('bat', 6), { vals: 1 })],
  ['วงจรผสม', 'กระแสแยกแล้วรวมที่จุดต่อ', 'mixed series parallel อนุกรม ขนาน kirchhoff เคอร์ชอฟฟ์', () => ckTree(['s', ckP('res', 2), ['p', ckP('res', 3), ckP('res', 6)]], ckP('bat', 12), { vals: 1, sum: 1 })],
  ['ความต้านทานภายในแบตเตอรี่', 'ดึงกระแสมาก ความต่างศักย์ที่ขั้วลดลง', 'internal resistance emf แรงเคลื่อนไฟฟ้า', () => ckTree(['p', ckP('volt'), ['s', ckP('sw'), ckP('amm'), ckP('vr', 5)]], ckP('bat', 6, { r: 1 }))],
  ['ตัวแบ่งศักย์', 'เลื่อนตำแหน่ง ความต่างศักย์ที่แบ่งได้เปลี่ยนตาม', 'potentiometer divider โพเทนชิออมิเตอร์', () => ckLoop([['bat', [0, 140], [0, 80], { v: 12 }], ['wire', [0, 80], [0, 0]], ['wire', [0, 140], [0, 220]], ['wire', [0, 0], [140, 0]], ['wire', [0, 220], [140, 220]], ['wire', [140, 0], [140, 80]], ['wire', [140, 140], [140, 220]], ['pot', [140, 140], [140, 80], { v: 100, c: [200, 110], q: 0.5 }], ['wire', [200, 110], [260, 110]], ['volt', [260, 110], [260, 220]], ['wire', [140, 220], [260, 220]]])],
  ['บริดจ์วีตสโตน', 'ปรับตัวต้านทานจนกระแสตรงกลางเป็นศูนย์ บริดจ์สมดุล', 'wheatstone bridge', () => ckLoop([['bat', [250, 180], [190, 180], { v: 6 }], ['wire', [190, 180], [20, 180]], ['wire', [250, 180], [420, 180]], ['wire', [20, 180], [20, 0]], ['wire', [420, 180], [420, 0]], ['res', [20, 0], [220, -110], { v: 10 }], ['res', [220, -110], [420, 0], { v: 20 }], ['res', [20, 0], [220, 110], { v: 15 }], ['vr', [220, 110], [420, 0], { v: 22 }], ['gal', [220, -110], [220, 110]]])],
  ['RC ชาร์จและคายประจุ', 'แตะสวิตช์เปิดปิด ดูตัวเก็บประจุเติมและคายผ่านหลอด', 'capacitor charge discharge time constant ค่าคงที่เวลา', () => ckTree(['s', ckP('sw'), ckP('res', 100), ['p', ckP('cap', 5e-3), ckP('bulb', 400, { w: 0.05 })]], ckP('bat', 6), { g: 't' })],
  ['RL กระแสค่อย ๆ เพิ่ม', 'ตัวเหนี่ยวนำต้านการเปลี่ยนกระแส เปิดสวิตช์แล้วหลอดวาบ', 'inductor time constant', () => { const C = ckTree(['s', ckP('sw'), ['p', ['s', ckP('res', 5), ckP('ind', 5)], ckP('bulb', 20, { w: 4 })]], ckP('bat', 6), { g: 't' }); C.gi = C.p.find((p) => p.k === 'ind').i; return C; }],
  ['ไฟฟ้ากระแสสลับกับ R', 'กระแสและความต่างศักย์ขึ้นลงพร้อมกัน', 'ac resistor', () => ckTree(['s', ckP('amm'), ckP('res', 10)], ckP('ac', 10, { f: 50 }), { g: 't' })],
  ['ไฟฟ้ากระแสสลับกับ L', 'กระแสช้ากว่าความต่างศักย์ 90 องศา', 'ac inductor phase เฟส', () => ckTree(['s', ckP('amm'), ckP('ind', 0.03)], ckP('ac', 10, { f: 50 }), { g: 't' })],
  ['ไฟฟ้ากระแสสลับกับ C', 'กระแสนำความต่างศักย์ 90 องศา', 'ac capacitor phase เฟส', () => ckTree(['s', ckP('amm'), ckP('cap', 3e-4)], ckP('ac', 10, { f: 50 }), { g: 't' })],
  ['RLC และเรโซแนนซ์', 'เลื่อนความถี่ของแหล่งจ่าย กระแสสูงสุดที่ความถี่เรโซแนนซ์', 'resonance impedance อิมพีแดนซ์ สั่นพ้อง', () => ckTree(['s', ckP('bulb', 10, { w: 10 }), ckP('ind', 0.1), ckP('cap', 1e-4), ckP('amm')], ckP('ac', 10, { f: 20 }), { g: 'f' })],
  ['ไดโอดเรียงกระแสครึ่งคลื่น', 'กระแสไหลทางเดียว ตัวเก็บประจุทำให้เรียบขึ้น', 'half wave rectifier', () => { const C = ckTree(['s', ckP('dio'), ['p', ckP('res', 100), ['s', ckP('sw', null, { on: 0 }), ckP('cap', 1e-3)]]], ckP('ac', 6, { f: 50 }), { g: 't' }); C.gi = C.p.find((p) => p.k === 'res').i; return C; }],
  ['ไดโอดบริดจ์เต็มคลื่น', 'ไดโอดสี่ตัว กระแสผ่านโหลดทางเดียวทั้งสองครึ่ง', 'full wave bridge rectifier', () => { const C = ckLoop([['ac', [0, 110], [0, 50], { v: 6, f: 50 }], ['wire', [0, 50], [0, -100]], ['wire', [0, -100], [180, -100]], ['wire', [180, -100], [180, -80]], ['wire', [0, 110], [0, 260]], ['wire', [0, 260], [180, 260]], ['wire', [180, 260], [180, 240]], ['dio', [80, 80], [180, -80]], ['dio', [80, 80], [180, 240]], ['dio', [180, -80], [280, 80]], ['dio', [180, 240], [280, 80]], ['wire', [280, 80], [380, 80]], ['wire', [380, 80], [380, 140]], ['res', [380, 140], [380, 200], { v: 100 }], ['wire', [380, 200], [380, 320]], ['wire', [380, 320], [40, 320]], ['wire', [40, 320], [40, 80]], ['wire', [40, 80], [80, 80]]], { g: 't' }); C.gi = C.p.find((p) => p.k === 'res').i; return C; }],
  ['วงจรไฟฟ้าในบ้าน', 'เปิดเครื่องใช้หลายชิ้นพร้อมกันจนฟิวส์ขาด', 'home wiring fuse ฟิวส์ เบรกเกอร์ 220', () => ckTree(['s', ckP('fuse', 10), ckP('amm'), ['p', ['s', ckP('sw'), ckP('bulb', 807, { w: 60, h: tr('หลอด 60\u00a0W', 'Lamp 60\u00a0W') })], ['s', ckP('sw', null, { on: 0 }), ckP('res', 32.3, { h: tr('กาน้ำร้อน 1,500\u00a0W', 'Kettle 1,500\u00a0W'), wd: 140 })], ['s', ckP('sw', null, { on: 0 }), ckP('res', 48.4, { h: tr('เตารีด 1,000\u00a0W', 'Iron 1,000\u00a0W'), wd: 140 })]]], ckP('ac', 220, { f: 50 }))]
];
/* the ready circuits as cards in the sheet; answers how many */
function ckPick(box, q) {
  let n = 0; for (const [name, hint, kw, make] of CK_READY) { const nm = ckTr(name), ht = ckTr(hint); if (q && !('วงจรไฟฟ้า circuit ' + name + ' ' + hint + ' ' + kw).toLowerCase().includes(q)) continue; n++; const b = document.createElement('button'); b.type = 'button'; b.className = 'simpick'; b.dataset.ck = name; b.innerHTML = '<canvas class="scnprev"></canvas><b></b><span></span>'; b.querySelector('b').textContent = nm; b.querySelector('span').textContent = ht;
    b.onclick = () => { $('#simSheet').hidden = true; const C = make(); if (store_ls.get('tp-ck-zig')) C.zig = 1; if (store_ls.get('tp-ck-ele')) C.ele = 1; ckNew(C); }; box.appendChild(b);
    const cv = b.querySelector('canvas'); cv.style.cssText = 'width:100%;height:150px;background:#FFFFFF'; requestAnimationFrame(() => { const C = make(); delete C.g; delete C.vals; delete C.sum; const s = ckSim(C.p), V = ckView(C), w = cv.clientWidth || 280, h = 150, k = Math.min(w / V.b[2], h / V.b[3], 0.9), r = Math.min(2, window.devicePixelRatio || 1); cv.width = w * r; cv.height = h * r; const c = cv.getContext('2d'); c.setTransform(k * r, 0, 0, k * r, ((w - V.b[2] * k) / 2 - V.b[0] * k) * r, ((h - V.b[3] * k) / 2 - V.b[1] * k) * r); V.cap = 0; for (let j = 0; j < (s.mode === 'tr' ? 40 : 6); j++) ckStep(s, 0.04); ckBase(ckPen(c), C, s, V, ckTheme(false)); }); }
  return n;
}
const ckTr = (t) => (typeof i18nText === 'function' && UI_LANG !== 'th' ? i18nText(t) || t : t);

/* ----- from words: "2 โอห์ม อนุกรมกับ (3 ขนาน 6) แบตเตอรี่ 12 V" ----- */
const CK_WORD = [/สอง(?=\s*(?:ตัว|หลอด))/g, /สาม(?=\s*(?:ตัว|หลอด))/g, /สี่(?=\s*(?:ตัว|หลอด))/g, /ห้า(?=\s*(?:ตัว|หลอด))/g, /หก(?=\s*(?:ตัว|หลอด))/g];
function ckRead1(text) {
  let t = String(text || ''); if (t.length > 700) return null;
  t = t.replace(/\$/g, ' ').replace(/\\(?:text|mathrm)\s*\{([^}]*)\}/g, '$1').replace(/\\Omega/g, 'Ω').replace(/\\parallel|∥|\/\/|\|\|/g, ' ขนาน ').replace(/\\left|\\right/g, '').replace(/\\(?:,|;|!|quad| )/g, ' ').replace(/_\s*\{?(\d+)\}?/g, '$1').replace(/[{}]/g, ' ').replace(/[[]/g, '(').replace(/]/g, ')').replace(/[−–]/g, '-').replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d)).replace(/[₀-₉]/g, (d) => '₀₁₂₃₄₅₆₇₈₉'.indexOf(d)).replace(/\s+/g, ' ');
  if (!/Ω|โอห์ม|ohm/i.test(t)) return null; if (/กราฟ|ตัวเก็บประจุ|เหนี่ยวนำ|กระแสสลับ|capacitor|inductor/i.test(t)) return null;
  const N = '(\\d+(?:\\.\\d+)?)', take = (re) => { let v = null; t = t.replace(re, (m, a, b) => { v = [a, b]; return ' ; '; }); return v; };
  const ri = take(new RegExp('(?:(?:มี)?ความต้านทานภายใน(?:เซลล์|แบตเตอรี่)?|internal resistance|\\br)\\s*(?:=|เท่ากับ)?\\s*' + N + '\\s*(?:Ω|โอห์ม|ohms?)'));
  const V = take(new RegExp('(?:(?:ต่อ(?:กับ|เข้ากับ)?)?\\s*(?:แบตเตอรี่|เซลล์ไฟฟ้า|ถ่านไฟฉาย|แหล่งจ่าย(?:ไฟ(?:ฟ้า)?)?|ความต่างศักย์|แรงดัน(?:ไฟฟ้า)?|แรงเคลื่อนไฟฟ้า|อีเอ็มเอฟ|battery|source)\\s*(?:ขนาด|=|เท่ากับ)?\\s*|\\b(?:V|E|ε|emf)\\s*=\\s*)*' + N + '\\s*(?:V\\b|โวลต์|volts?)', 'i'));
  const I = V ? null : take(new RegExp('(?:กระแส(?:ไฟฟ้า)?(?:รวม)?|\\bI)\\s*(?:=|เท่ากับ)?\\s*' + N + '\\s*(m?)\\s*(?:A\\b|แอมแปร์|amps?)', 'i'));
  if (new RegExp(N + '\\s*(?:V\\b|โวลต์|A\\b|แอมแปร์)').test(t)) return null; /* a second voltage or current: more than a list of resistors */
  t = t.replace(/ขนานกันแล้ว|อนุกรมกันแล้ว/g, (m) => m.slice(0, -4) + ' '); CK_WORD.forEach((w, j) => { t = t.replace(w, String(j + 2)); }); const bulb = /หลอด/.test(t), val = (a, k) => +a * (k ? 1000 : 1), defs = {};
  const re = new RegExp('\\bR\\s*(\\d*)\\s*=\\s*' + N + '\\s*(k)?\\s*(?:Ω|โอห์ม|ohms?)?', 'g'); let m; while ((m = re.exec(t))) defs['R' + (m[1] || '')] = val(m[2], m[3]);
  const rest = t.replace(re, ' , '), used = (rest.match(/\bR\s*\d*/g) || []).length; if (Object.keys(defs).length && used) t = rest;
  const tok = [], rx = new RegExp('\\bR\\s*(\\d*)\\s*(?:=\\s*' + N + '\\s*(k)?\\s*(?:Ω|โอห์ม|ohms?)?)?|' + N + '\\s*(k)?\\s*(Ω|โอห์ม|ohms?)?(?:\\s*(?:จำนวน\\s*)?(\\d+)\\s*(?:ตัว|หลอด))?|(อนุกรม|series)|(ขนาน|parallel)|([(])|([)])|(\\+)|(,|;|และ|กับ|and)', 'gi');
  while ((m = rx.exec(t))) {
    if (!m[0]) { rx.lastIndex++; continue; } if (m[4] != null) { const after = t.slice(rx.lastIndex, rx.lastIndex + 8); if (!m[6] && /^\s*(ตัว|หลอด|ชนิด)/.test(after)) return null; for (let k = 0; k < Math.min(8, +(m[7] || 1)); k++) { tok.push({ v: val(m[4], m[5]) }); if (k + 1 < +(m[7] || 1)) tok.push(','); } }
    else if (/^R/i.test(m[0]) && m[8] == null) { const n = 'R' + (m[1] || ''), v = m[2] != null ? val(m[2], m[3]) : defs[n]; if (v == null) return null; tok.push({ v, n: m[1] ? n : undefined }); }
    else tok.push(m[8] ? 'S' : m[9] ? 'P' : m[10] ? '(' : m[11] ? ')' : m[12] ? 'S' : ',');
  }
  let at = 0, deep = 0; const leafs = tok.filter((x) => typeof x === 'object'); if (!leafs.length || leafs.length > 12 || leafs.some((x) => !(x.v > 0))) return null; const join = (k, l) => { l = l.reduce((s, x) => s.concat(Array.isArray(x) && x[0] === k ? x.slice(1) : [x]), []); return l.length === 1 ? l[0] : [k].concat(l); };
  const group = () => { const l = []; if (++deep > 8) throw 0; while (at < tok.length && tok[at] !== ')') { const x = tok[at++]; if (x === '(') { l.push(group()); if (tok[at] !== ')') throw 0; at++; } else l.push(x); } deep--; return solve(l); }, isV = (x) => typeof x === 'object';
  const solve = (l) => {
    l = l.reduce((z, x) => { if (isV(x) && z.length && isV(z[z.length - 1])) z.push(','); z.push(x); return z; }, []);
    l = l.filter((x, j) => !(x === ',' && (j === 0 || !isV(l[j - 1])))); while (l.length && l[l.length - 1] === ',') l.pop(); l = l.filter((x, j) => !(x === ',' && !isV(l[j + 1]) && l[j + 1] !== ','));
    if (l[0] === 'S' || l[0] === 'P') { const v = l.filter(isV); if (l.slice(1).some((x) => x === 'S' || x === 'P') || !v.length) throw 0; return join(l[0].toLowerCase(), v); }
    /* 3 และ 6 ต่อขนานกัน แล้ว...: the word after its list */
    for (let j = 1; j < l.length; j++) if ((l[j] === 'S' || l[j] === 'P') && !isV(l[j + 1])) { let a = j - 1; while (a >= 2 && l[a - 1] === ',' && isV(l[a - 2])) a -= 2; const v = l.slice(a, j).filter(isV); if (v.length < 2) { if (Array.isArray(l[j - 1]) && l[j - 1][0] === l[j].toLowerCase()) { l.splice(j, 1); j--; continue; } throw 0; } l.splice(a, j - a + 1, join(l[j].toLowerCase(), v)); j = 0; }
    const s = [[[]]]; let need = true; for (const x of l) { if (isV(x)) { if (!need) throw 0; s[s.length - 1].slice(-1)[0].push(x); need = false; } else if (x === 'S') { if (need) throw 0; s.push([[]]); need = true; } else if (x === 'P') { if (need) throw 0; s[s.length - 1].push([]); need = true; } else throw 0; }
    if (need) throw 0; return join('s', s.map((g) => join('p', g.map((x) => x[0]))));
  };
  let tree; try { tree = group(); if (at < tok.length) return null; } catch (e) { return null; }
  if (!Array.isArray(tree) && !V) return null; const R = (n) => (Array.isArray(n) ? (n[0] === 's' ? n.slice(1).reduce((s, x) => s + R(x), 0) : 1 / n.slice(1).reduce((s, x) => s + 1 / R(x), 0)) : n.v), r = ri ? +ri[0] : 0, E = V ? +V[0] : I ? +I[0] * (I[1] ? 1e-3 : 1) * (R(tree) + r) : 12;
  const dress = (n) => (Array.isArray(n) ? [n[0]].concat(n.slice(1).map(dress)) : ckP(bulb ? 'bulb' : 'res', n.v, n.n && !bulb ? { n: n.n } : {})); if (!(E > 0)) return null;
  return { tree: dress(tree), src: ckP('bat', E, Object.assign(r ? { r } : {}, V || I ? {} : { d: 1 })), given: !!(V || I) };
}
/* the text as a running circuit beside what was picked; false when it is no such text */
function ckText(text, box, note) {
  const P = ckRead1(text); if (!P || !S.page || !(planOn('sims') || planSimCount() < PLAN_FREE_SIMS)) return false; /* the plan has no more models: the picture of figs.js as before */ const C = ckTree(P.tree, P.src, { vals: 1, sum: 1, how: 1 }); if (store_ls.get('tp-ck-zig')) C.zig = 1; if (store_ls.get('tp-ck-ele')) C.ele = 1; if (!Array.isArray(C.tree)) delete C.tree;
  return ckBeside(C, box, P.given ? tr('สร้างวงจรจากค่าในข้อความแล้ว', 'The circuit is made from the values in the text') + (note || '') : tr('ยังไม่บอกแบตเตอรี่ จึงใส่ 12\u00a0V ให้ แตะที่แบตเตอรี่เพื่อเปลี่ยน', 'No battery was given, so 12\u00a0V is used. Tap the battery to change it'));
}
function ckBeside(C, box, note) { if (!planSimOk({ circ: 1 })) return true; const o = ckBoxOf(null, null, C); clearSel(); figPlace(o.svg, box, Math.min(560, Math.round(o.circ.b[2] * 1.3)), note, { circ: o.circ, alt: o.alt, tfit: 1 }); return true; }

/* ----- a drawing read by AI: it answers only with parts on a grid, checked here ----- */
const CK_ASK = '- circuit: a drawn circuit diagram of cells, resistors, bulbs, switches, capacitors, coils, meters and wires: the app draws and works it out itself.\n';
const CK_ASK2 = 'For circuit only: put the drawing on a grid of whole numbers (x to the right 0 to 8, y down 0 to 6, every joint and corner on a grid point, straight parts horizontal or vertical, each part at least 1 long) and write one line for every part and every straight piece of wire, in the same places as drawn:\n@@PART kind | x1 y1 | x2 y2 | value with unit or empty | name or empty\nkind is one of wire, battery, resistor, bulb, switch, open_switch, capacitor, inductor, ammeter, voltmeter, galvanometer, diode, led, variable_resistor, ac, fuse. For a battery the second point is the plus end (the long plate); for a diode current goes from the first point to the second. Ends that touch must have the same numbers. Copy the values as written, never work anything out.\n';
const CK_AI = { wire: 'wire', battery: 'bat', cell: 'bat', resistor: 'res', bulb: 'bulb', lamp: 'bulb', switch: 'sw', open_switch: 'sw', capacitor: 'cap', inductor: 'ind', coil: 'ind', ammeter: 'amm', voltmeter: 'volt', galvanometer: 'gal', diode: 'dio', led: 'led', variable_resistor: 'vr', ac: 'ac', fuse: 'fuse' };
function ckFromAI(text) {
  const p = []; for (const l of String(text || '').split('\n')) { const m = /^\s*@@\s*PART\s+(.*)$/i.exec(l); if (!m) continue; const f = m[1].split('|').map((x) => x.trim()), raw = f[0].toLowerCase().replace(/[\s-]+/g, '_'), k = CK_AI[raw], q = (s) => { const z = String(s || '').match(/-?\d+(?:\.\d+)?/g); return z && z.length >= 2 ? [Math.round(Math.max(-2, Math.min(14, +z[0])) * 2) * 40, Math.round(Math.max(-2, Math.min(14, +z[1])) * 2) * 40] : null; }, a = q(f[1]), b = q(f[2]); if (!k || !a || !b || ckKey(a) === ckKey(b)) continue;
    const o = {}, u = CKT[k].u; if (raw === 'open_switch') o.on = 0; if (f[3] && u) { const v = ckParse(f[3].replace(/โอห์ม|ohms?/i, 'Ω').replace(/โวลต์|volts?/i, 'V').replace(/ฟารัด/, 'F').replace(/เฮนรี/, 'H'), u); if (isFinite(v) && v > 0) o.v = v; } if (u && o.v == null) o.d = 1; if (/^[A-Za-z]\d{0,2}$/.test(f[4] || '')) o.n = f[4]; p.push(ckPart(k, a, b, o)); }
  if (p.length > 60) return null; const C = ckTidy(ckClean({ p })); if (!C.p.some((x) => x.k === 'bat' || x.k === 'ac') || C.p.filter((x) => x.k !== 'wire').length < 2) return null;
  /* a drawing whose parts hang loose was not read well: two loose ends (an open wire drawn on purpose) at most */
  const s = ckSim(C.p), n = new Array(s.net.pts.length).fill(0), at = (z) => { for (let i = 0; i < n.length; i++) if (ckKey(s.net.pts[i]) === ckKey(z)) return i; return -1; }; for (const x of C.p) { n[at(x.a)]++; n[at(x.b)]++; } for (const c of s.net.cond) if (c.p.k === 'wire') { n[c.a] += 0.01; n[c.b] += 0.01; } if (s.bad || n.filter((x) => x < 1.5 && x >= 1 && x < 1.015).length > 2) return null; if (store_ls.get('tp-ck-zig')) C.zig = 1; if (ckHow(C, s)) C.how = 1; return C;
}
const CK_COUNT = CK_READY.length;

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

/* ---------- orders for a circuit (task 1.4, docs/ops.md; part "circuit", switch "opcircuit") ----------
   The parts are named as they are on the page (R1, หลอดไฟ, แบตเตอรี่), two of a kind as ตัวแรก, ตัวที่สอง from left to right. Only what a tap on a
   part offers is done here: its value, a switch, the poles, taking it away, and what is shown; ckBoxOf makes the picture, ckSim the numbers.
   "เปิดสวิตช์" is said as at home: the light goes on. "วงจรเปิด" is said as in physics: it is broken */
const CO_W = { bat: 'แบต(?:เตอรี่|เตอรี|เตอร์รี่)?|ถ่าน(?:ไฟฉาย)?|เซลล์(?:ไฟฟ้า)?|แหล่งจ่าย(?:ไฟ)?|battery', res: 'ตัวต้านทาน|รีซิสเตอร์|รีซิสเตอ|resistor', bulb: 'หลอด(?:ไฟฟ้า|ไฟ)?|ดวงไฟ|bulb|lamp', sw: 'สวิตช์|สวิทช์|สวิตซ์|สวิทซ์|สวิช|สะพานไฟ|คัตเอาต์|switch', amm: 'แอมมิเตอร์|แอมป์มิเตอร์', volt: 'โวลต์มิเตอร์|โวลท์มิเตอร์|โวลมิเตอร์', vr: 'ตัวต้านทานปรับค่า(?:ได้)?|รีโอสแตต|ตัวต้านทานแบบปรับได้|ตัวต้านทาน|วอลลุ่ม', pot: 'ตัวแบ่งศักย์|โพเทนชิออมิเตอร์|ตัวต้านทาน|ลูกบิด', cap: 'ตัวเก็บประจุ|คาปาซิเตอร์|คาปา|แคป|ซี(?=เป็น)|capacitor', ind: 'ตัวเหนี่ยวนำ|ขดลวด(?:เหนี่ยวนำ)?|อินดักเตอร์|inductor|coil', dio: 'ไดโอด|diode', led: '(?:หลอด|ไฟ)?(?:led|แอลอีดี)', ac: 'แหล่งจ่าย(?:ไฟ)?(?:กระแสสลับ)?|ไฟ(?:ฟ้า)?กระแสสลับ|ไฟสลับ|ac', fuse: 'ฟิวส์|fuse', gal: 'แกลแวนอ?มิเตอร์', wire: 'สายไฟ', gnd: 'สายดิน|กราวด์' };
const CO_Q = { bat: '(?:ความต่างศักย์|แรงดัน(?:ไฟฟ้า|ไฟ)?|แรงเคลื่อน(?:ไฟฟ้า)?|โวลเตจ|จำนวนโวลต์|voltage)', ac: '(?:ความต่างศักย์|แรงดัน(?:ไฟฟ้า|ไฟ)?|แรงเคลื่อน(?:ไฟฟ้า)?|voltage)', res: '(?:ค่า)?(?:ความต้านทาน|resistance)', cap: '(?:ความจุ(?:ไฟฟ้า)?|capacitance)', ind: '(?:(?:ค่า)?ความเหนี่ยวนำ|inductance)', fuse: '(?:ขนาด|พิกัด)' };
CO_Q.vr = CO_Q.pot = CO_Q.res; CO_Q.bulb = '(?:ค่า)?ความต้านทาน';
const coNo = (n) => String(n || '').toLowerCase().replace(/\s+/g, ''), coSort = (L) => L.slice().sort((a, b) => { const m = (p) => [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2], A = m(a), B = m(b); return Math.abs(A[0] - B[0]) > 8 ? A[0] - B[0] : A[1] - B[1]; });
/* the parts as they are called: { p, n: what it is called on the page, i: which of its kind } */
function coParts(C) { const by = {}; for (const p of C.p) (by[p.k] = by[p.k] || []).push(p); const out = []; for (const k in by) coSort(by[k]).forEach((p, i, L) => out.push({ p, i, n: p.n && k !== 'wire' ? ckName(p.n) : CKT[k].th + (L.length > 1 ? '\u00a0' + (i + 1) : ''), of: L.length })); return out; }
function coKnobs(C) {
  const out = []; for (const { p, n } of coParts(C)) {
    const L = CK_LIM[p.k], me = '(?:ของ|ที่)?(?:' + (p.n ? qvEsc(coNo(p.n)) + '(?!\\d)|' : '') + '(?:' + CO_W[p.k] + ')' + (p.n ? '(?:' + qvEsc(coNo(p.n)) + '(?!\\d))?' : '') + ')'; if (!L || p.k === 'led') continue; const u = CKT[p.k].u, q = { k: 'v', id: p.i, n: { bat: 'แรงดัน', ac: 'แรงดัน', cap: 'ความจุ', ind: 'ความเหนี่ยวนำ', fuse: 'กระแสที่ฟิวส์ทนได้' }[p.k] || 'ความต้านทาน', of: n, v: p.v, lo: L[0], hi: L[1], min: L[0], max: L[1], u, kind: p.k, w: (p.k === 'bulb' || p.k === 'fuse' ? CO_Q[p.k] + me + '|' + me : '(?:' + CO_Q[p.k] + ')' + me + '?|' + me) };
    if (p.k === 'bat') { Object.assign(q, { st: 1.5, up: 'สว่าง|ไฟแรง', dn: '(?:หรี่|มืด|สว่างน้อย)', me: CO_W.bulb + '|ไฟ', sv: 1 }); out.push({ k: 'r', id: p.i, n: 'ความต้านทานภายใน', of: n, v: p.r || 0, lo: 0, hi: 5, min: 0, max: 1e4, st: 0.5, u: 'Ω', kind: 'bat', w: '(?:ค่า)?ความต้านทานภายใน' + me + '?|r(?:ภายใน|เล็ก)' }); }
    if (p.k === 'ac') out.push({ k: 'f', id: p.i, n: 'ความถี่', of: n, v: p.f, lo: 1, hi: 1e4, min: 0.01, max: 1e7, u: 'Hz', kind: 'ac', w: 'ความถี่' + me + '?|frequency' }); if (p.k === 'pot') out.push({ k: 'q', id: p.i, n: 'ตำแหน่งตัวเลื่อน', of: n, v: Math.round((p.q == null ? 0.5 : p.q) * 100), lo: 0, hi: 100, min: 0, max: 100, lin: 1, st: 10, u: '%', kind: 'pot', w: '(?:ตำแหน่ง)?(?:ตัวเลื่อน|หน้าสัมผัส)|ตำแหน่ง' });
    out.push(q);
  } if (out.length) out.push({ k: 'I', n: 'กระแส', w: 'กระแส(?:ไฟฟ้า|ไฟ|รวม|ในวงจร)*', u: 'A', v: 0, lo: 0, hi: 1, no: 'กระแสเป็นผลของแรงดันและความต้านทาน ปรับแบตเตอรี่หรือตัวต้านทานแทนได้' }); return out;
}
/* ตัวแรก, ตัวที่สอง, ทุกตัว, ทั้งหมด, ซ้าย, ขวา: which of L; what was said for it is taken out of s */
function coWho(s, L) {
  let m; s = s.replace(/ที่(หนึ่ง|สอง|สาม|สี่|ห้า)/, (a, w) => 'ที่' + QV_D[w]); if ((m = /(?:ทุก(?:ตัว|ดวง|อัน|ชิ้น|ก้อน)|ทั้งหมด|ทั้ง(?:สอง|สาม|2|3|4)(?:ตัว|ดวง|อัน|ก้อน)?)/.exec(s))) return { L, all: 1, s: s.replace(m[0], '') };
  if ((m = /(?:ตัว|ดวง|อัน|ชิ้น|ก้อน)?(?:ที่(\d+)(?!\d|\.|[a-zก-ฮ])|(?:ตัว|ดวง|อัน|ก้อน)(แรก|สุดท้าย|ซ้าย|ขวา)(?:มือ)?|(ซ้ายสุด|ขวาสุด|ซ้ายมือ|ขวามือ))/.exec(s))) { const w = m[2] || m[3] || '', q = m[1] ? L[+m[1] - 1] : /แรก|ซ้าย/.test(w) ? L[0] : L[L.length - 1]; return { L: q ? [q] : [], s: s.replace(m[0], '') }; } return null;
}
const CO_SHOW = '(?:แสดง|เปิด|โชว์|ขอดู|เปิดดู|show_)', CO_HIDE = '(?:ซ่อน|ปิด|เลิกแสดง|เอา|hide_)', CO_FL = { vals: '(?:การแสดง)?(?:ค่า|ตัวเลข)(?:ทุกชิ้น|ทุกตัว|ทั้งหมด|กระแส(?:และ|กับ)?(?:แรงดัน|ความต่างศักย์)|กระแสทุกตัว|ทุกค่า)?|กระแส(?:และ|กับ)(?:แรงดัน|ความต่างศักย์)(?:ทุกตัว|ทุกชิ้น)?', ele: '(?:การไหลของ|การเคลื่อนที่ของ)?อิเล็ก(?:ตรอน|ตอน)(?:วิ่ง|ไหล|เคลื่อนที่)?', pot: 'สี(?:ตาม)?(?:ศักย์|ความต่างศักย์|แรงดัน)(?:ไฟฟ้า)?', g: 'กราฟ(?:ตาม)?(?:เวลา)?', how: 'วิธี(?:คิด|ทำ|คำนวณ)(?:ทีละขั้น)?', zig: 'ตัวต้านทาน(?:แบบ)?(?:หยัก|ฟันปลา)' };
const CO_ON = '(?:เปิด|สับ|โยก|กดเปิด|ต่อ|close_the_|turn_on_the_)', CO_OFF = '(?:ปิด|ยก|ปลด|กดปิด|ตัด|open_the_|turn_off_the_)', CO_CLOSE = '(?:ปิด|ต่อ)วงจร(?:ให้ครบ)?|(?:ให้|ทำให้)?(?:เป็น)?(?:วงจรปิด|ครบวงจร)|เปิดไฟ|จ่ายไฟ(?:เข้าวงจร)?|ให้ไฟ(?:เข้า|ไหล)|turn_on_the_light', CO_OPEN = '(?:เปิด|ตัด)วงจร|(?:ให้|ทำให้)?(?:เป็น)?วงจรเปิด|ปิดไฟ|ดับไฟ|ตัดไฟ|หยุดจ่ายไฟ|turn_off_the_light';
function coOwn(C) {
  const P = coParts(C), of = (k) => P.filter((x) => x.p.k === k), pick = (L, s, sel) => { const w = coWho(s, L); let a = w ? w.L : L, r = w ? w.s : s; const nm = a.filter((x) => x.p.n && r.includes(coNo(x.p.n))); if (nm.length === 1) { a = nm; r = r.replace(coNo(nm[0].p.n), ''); } if (!w && a.length > 1 && a.some((x) => x.p.i === sel)) a = a.filter((x) => x.p.i === sel); return { a, r, all: !!(w && w.all) }; };
  const act = (o, L, all) => (all && L.length > 1 ? { o: Object.assign(o, { id: L.map((x) => x.p.i) }) } : L.length > 1 ? { o: Object.assign(o, { id: '?' }), ask: L.map((x) => x.p.i) } : { o: Object.assign(o, { id: L[0].p.i }) });
  return [(s, sel) => { const S0 = of('sw'); if (!S0.length) return null; if (qvRx('^(?:' + CO_CLOSE + ')$').test(s)) return Object.assign(act({ do: 'sw', on: 1 }, S0, true), { soft: true }); if (qvRx('^(?:' + CO_OPEN + ')$').test(s)) return Object.assign(act({ do: 'sw', on: 0 }, S0, true), { soft: true });
      const m = qvRx('^(' + CO_ON + '|' + CO_OFF + '|กด|สลับ|แตะ)(?:ที่)?(?:' + CO_W.sw + ')(.*)$').exec(s) || (sel && S0.some((x) => x.p.i === sel) ? /^(เปิด|ปิด)()$/.exec(s) : null); if (!m) return null; const { a, r, all } = pick(S0, m[2], sel); if (!a.length || !/^(?:ลง|ขึ้น|ไฟ|ตัว|_)*$/.test(r)) return null; const o = { do: 'sw' }; if (/^(?:กด|สลับ|แตะ)$/.test(m[1])) o.on = 'flip'; else o.on = qvRx('^' + CO_ON + '$').test(m[1]) ? 1 : 0; return act(o, a, all); },
    (s, sel) => { const m = qvRx('^(กลับ|สลับ|พลิก)(?:ขั้ว|ด้าน|ทิศ)(?:ของ)?(.*)$').exec(s); if (!m) return null; let r = m[2], L = ['bat', 'dio', 'led'].reduce((a, k) => a.concat(of(k)), []); if (!L.length) return null; const k = ['led', 'dio', 'bat'].find((x) => qvRx(CO_W[x]).test(r)); if (k) { L = of(k); r = r.replace(qvRx(CO_W[k]), ''); } else if (of('bat').length && !L.some((x) => x.p.i === sel)) L = of('bat'); if (!L.length) return null; const q = pick(L, r, sel); if (!q.a.length || !/^(?:_|กระแส)*$/.test(q.r)) return null; return Object.assign(act({ do: 'rev' }, q.a, q.all), { soft: !k }); },
    (s, sel) => { const m = /^(?:(?:ถอด|ลบ|ปลด|remove_(?:the_)?)(.+?)(?:ออก|ทิ้ง)?|เอา(.+?)ออก)$/.exec(s); if (!m) return null; let r = m[1] || m[2]; const k = ['vr', 'pot', 'led', 'bulb', 'bat', 'res', 'sw', 'amm', 'volt', 'cap', 'ind', 'dio', 'ac', 'fuse', 'gal'].find((x) => of(x).length && (qvRx('^(?:' + CO_W[x] + ')').test(r) || of(x).some((y) => y.p.n && r === coNo(y.p.n)))); if (!k) return null; r = r.replace(qvRx('^(?:' + CO_W[k] + ')'), ''); const q = pick(of(k), r, sel); return q.a.length && !q.r ? act({ do: 'del' }, q.a, q.all) : null; }];
}
function coModel(C) {
  return { K: coKnobs(C), own: coOwn(C), fix: (s) => s.replace(/^(เพิ่ม|ลด)โวลต์/, '$1แรงดัน'), flip: Object.keys(CO_FL).map((k) => ({ k, say: [CO_SHOW + '(?:' + CO_FL[k] + ')(?:ในวงจร|ของวงจร)?', CO_HIDE + '(?:' + CO_FL[k] + ')(?:ออก)?'], soft: k === 'g' || k === 'how' || k === 'vals' })),
    who: (s, T) => { const w = coWho(s.replace('#', '\u0001'), T); if (w) w.s = w.s.replace('\u0001', '#'); if (w && w.all) return null; return w; } };
}
const CO_OFFS = { ele: 1, pot: 1, vals: 1, zig: 1, g: 't', how: 2 };
/* a line drawn from one end to another (app/inkorder.js) is a wire: from a loose end of one part to an end of another, both met closely. A line
   under a part, or between its own two ends, is none */
const coEnds = (C) => { const L = []; for (const p of C.p) for (const q of [p.a, p.b]) L.push({ i: p.i, q }); return L.map((x) => Object.assign(x, { free: !L.some((y) => y !== x && y.i !== x.i && Math.hypot(y.q[0] - x.q[0], y.q[1] - x.q[1]) < 1.5) })); };
function coMarks(it, M) {
  const C = ckClean(it.circ), b = C.b || ckView(C).b, k = it.w / b[2], E = coEnds(C), at = (p) => { const x = [b[0] + p[0] / k, b[1] + p[1] / k], L = E.map((e) => [e, Math.hypot(e.q[0] - x[0], e.q[1] - x[1]) * k]).sort((m, n) => m[1] - n[1]); return L.length && L[0][1] < 15 ? L.filter((m) => Math.hypot(m[0].q[0] - L[0][0].q[0], m[0].q[1] - L[0][0].q[1]) < 1.5).map((m) => m[0]) : null; }, more = [];
  for (const m of M.filter((x) => x.k === 'line')) { const A = at(m.a), B = at(m.b); if (!A || !B || A.some((x) => B.some((y) => x.i === y.i)) || !(A[0].free || B[0].free)) continue; more.push({ ids: m.ids, alt: [{ ops: [{ do: 'wire', a: A[0].q, b: B[0].q }], say: 'ต่อสายตามเส้นที่ขีด' }] }); } return { more };
}
const ckOps = {
  marks: coMarks, off: ['wire'], field: 'circ', name: () => 'วงจรไฟฟ้า', known: (it) => !!(it.circ && ckClean(it.circ).p.length), touched: () => (CKR.bar ? { id: CKR.bar.id, part: CKR.bar.p } : null),
  things(it) { return coParts(ckClean(it.circ)).filter((x) => x.p.k !== 'wire' && x.p.k !== 'gnd').map(({ p, n }) => { const o = { id: p.i, name: n, words: (p.n ? [p.n] : []).concat(CKT[p.k].th), kind: p.k }; if (CK_LIM[p.k]) { o.v = p.u ? 'written, not read' : p.v; o.unit = CKT[p.k].u; } if (p.k === 'sw') o.on = p.on ? 1 : 0; if (p.k === 'ac') o.f = p.f; if (p.k === 'bat' && p.r) o.r = p.r; if (p.k === 'pot') o.q = Math.round((p.q == null ? 0.5 : p.q) * 100); return o; }); },
  spots(it) { const C = ckClean(it.circ), b = C.b || ckView(C).b, out = {}; for (const p of C.p) out[p.i] = [((p.a[0] + p.b[0]) / 2 - b[0]) / b[2], ((p.a[1] + p.b[1]) / 2 - b[1]) / b[3]]; return out; },
  read: (t, it, sel) => { const C = ckClean(it && it.circ); return C.p.length ? qvRead(t, coModel(C), sel || '') : null; },
  clean(ops, it) {
    const C = ckClean(it && it.circ), out = [], why = [], K = coKnobs(C), gone = new Set(); if (!Array.isArray(ops)) return { ops: [], why: ['ไม่ใช่รายการคำสั่ง'] }; const ids = (o, f) => { const A = (o.id === 'all' ? C.p.filter(f).map((p) => p.i) : [].concat(o.id == null ? (C.p.filter(f).length === 1 ? C.p.find(f).i : []) : o.id)).filter((i) => typeof i === 'string' && !gone.has(i) && C.p.some((p) => p.i === i && f(p))); return A.length ? (A.length === 1 ? A[0] : A) : null; };
    ops.slice(0, 30).forEach((o, i) => { const no = (t) => why.push((i + 1) + ': ' + t); if (!o || typeof o !== 'object') return no('ไม่รู้จักคำสั่ง');
      if (o.do === 'set') { if ([].concat(o.id || []).some((x) => gone.has(x))) return no('ไม่พบชิ้นนั้น'); const r = qvCheck(o, K); return r.no ? no(r.no) : out.push(r.c); }
      if (o.do === 'sw') { const id = ids(o, (p) => p.k === 'sw'); return id ? out.push({ do: 'sw', id, on: o.on === 'flip' ? 'flip' : o.on === 0 || o.on === false ? 0 : 1 }) : no('วงจรนี้ไม่มีสวิตช์นั้น'); } if (o.do === 'rev') { const id = ids(o, (p) => ['bat', 'dio', 'led'].includes(p.k)); return id ? out.push({ do: 'rev', id }) : no('ชิ้นนั้นไม่มีขั้วให้กลับ'); }
      if (o.do === 'del') { const id = ids(o, (p) => p.k !== 'wire'), n = [].concat(id || []); if (!id) return no('ไม่พบชิ้นนั้น'); if (C.p.filter((p) => p.k !== 'wire').every((p) => n.includes(p.i) || gone.has(p.i))) return no('เอาออกหมดทั้งวงจรไม่ได้'); n.forEach((x) => gone.add(x)); return out.push({ do: 'del', id }); }
      if (o.do === 'wire') { const E = coEnds(C), at = (p) => Array.isArray(p) && E.find((e) => Math.hypot(e.q[0] - p[0], e.q[1] - p[1]) < 1.5), a = at(o.a), b = at(o.b); return a && b && Math.hypot(a.q[0] - b.q[0], a.q[1] - b.q[1]) > 2 && C.p.length < 80 ? out.push({ do: 'wire', a: a.q.slice(), b: b.q.slice() }) : no('ต่อสายตรงนั้นไม่ได้'); }
      if (o.do === 'show') return Object.prototype.hasOwnProperty.call(CO_OFFS, o.k) ? out.push({ do: 'show', k: o.k, on: o.on === 0 || o.on === false ? 0 : 1 }) : no('วงจรไม่มีส่วนนั้นให้แสดง'); return no('ไม่รู้จักคำสั่ง'); }); return { ops: out, why };
  },
  run(it, ops) {
    const C0 = ckClean(it.circ), C = ckClean(it.circ), why = [], each = (o, f) => { for (const i of [].concat(o.id)) { const p = C.p.find((q) => q.i === i); if (p) f(p); } };
    for (const o of ckOps.clean(ops, it).ops) {
      if (o.do === 'set') { const A = o.id === 'all' ? coKnobs(C).filter((q) => q.k === o.k).map((q) => q.id) : [].concat(o.id == null ? coKnobs(C).find((q) => q.k === o.k).id : o.id); for (const i of A) { const q = coKnobs(C).find((x) => x.k === o.k && x.id === i), p = q && C.p.find((x) => x.i === i); if (!p) continue; const v = qvNew(q, o); if (v === q.v && o.to == null) why.push(q.n + q.of + 'สุดที่ปรับได้แล้ว'); if (o.k === 'q') p.q = v / 100; else p[o.k] = v; if (o.k === 'v') { delete p.d; delete p.u; if (p.k === 'bulb') delete p.w; } delete p.h; } }
      else if (o.do === 'sw') each(o, (p) => { const on = o.on === 'flip' ? !p.on : !!o.on; if (on) p.on = 1; else delete p.on; }); else if (o.do === 'rev') each(o, (p) => { const z = p.a; p.a = p.b; p.b = z; }); else if (o.do === 'del') { C.p = C.p.filter((p) => ![].concat(o.id).includes(p.i)); delete C.tree; } else if (o.do === 'wire') { C.p.push({ i: ckId(), k: 'wire', a: o.a, b: o.b }); delete C.tree; } else if (o.do === 'show') { if (o.on) { C[o.k] = CO_OFFS[o.k]; if (o.k === 'g' && !C.gi) { const p = ckAbout(C); if (p) C.gi = p.i; } } else delete C[o.k]; }
    }
    const D = ckClean(C), same = JSON.stringify(D) === JSON.stringify(C0), b = ckBoxOf(it, C0, D), { svg, circ } = b; delete b.svg; delete b.circ; return { data: circ, svg, box: b, said: '', why: [...new Set(why)], same, last: ops.length === 1 && typeof ops[0].id === 'string' && ops[0].id !== 'all' ? ops[0].id : '' };
  },
  schema: 'An electric circuit that is worked out by physics. Commands, a JSON list in order: {"do":"set","k":"v","id":part,"to":number|"by":number|"times":number} (v: volts of a battery, ohms of a resistor or bulb, farads, henries, amperes a fuse stands; k "r" is the inner resistance of a battery, "f" the frequency of an ac source, "q" the slider of a potential divider in %); {"do":"sw","id":switch,"on":1 closed, 0 open}; {"do":"rev","id":battery, diode or LED} turns its poles; {"do":"del","id":part}; {"do":"show","k":"vals|ele|pot|g|how|zig","on":1 or 0} (every value, moving electrons, colour by potential, graph of time, working, zigzag resistors). A current is a result and cannot be set. No part can be added.'
};

