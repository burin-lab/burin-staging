/* BURIN part: magnet (loaded when first used) */
/* ---------- magnetism one can see and move (task 8.23, part "magnet", switch "magnet") ----------
   A box of the page is an ordinary drawing (type 'svg', so an older version, a live room, a thumbnail, an exported file and
   the history of a page show a proper picture) with one more field: mag { k: kind, p: { the numbers } }. This part draws the
   same picture on a canvas, moving, and answers the finger, the mouse and the pen on the things themselves.
   Everything is worked out on the device from the physics, in SI units:
     bar    one or two bar magnets: exact field of uniformly charged pole faces, B = μ0(H + M)
     shoe   a horseshoe magnet: magnetised along itself, so its only poles are its two end faces, and outside it the field is exactly
            that of the two faces
     sol    a loop or a solenoid: sum of circular loops (elliptic integrals), an iron core as a magnetised rod
     wire   F = IL x B on a wire hanging between two poles
     motor  a coil in a field with a commutator: torque, back emf, turning in time
     ind    a magnet through a coil: flux, emf = -N dΦ/dt from how the finger really moves, current, Lenz
     rail   a rod on rails: emf = BLv and the force that holds it back
     gen    a coil turned in a field, with slip rings (AC) or a split ring (DC)
     trans  a transformer: turns, voltages, currents
     mc     a magnetic circuit with an air gap and its electrical twin
   1. the physics, 2. drawing on a canvas or into an SVG, 3. the kinds, 4. the box on the page, 5. choosing one */

/* ===== 1. physics (no drawing, no page: also run by the test outside a browser) ===== */
const MG_U0 = 4e-7 * Math.PI;
const mnClamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* field of a rectangular face (half sides a along y, b along z) in the plane x = 0 charged with σ = Br/μ0: B at x, y, z
   in units of Br. Exact (integral of the point pole over the face) */
function mnFace(x, y, z, a, b) {
  let bx = 0, by = 0, bz = 0; const ax = Math.abs(x) + 1e-9;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const Y = y + (i ? -a : a), Z = z + (j ? -b : b), s = (i ^ j) ? -1 : 1, R = Math.sqrt(ax * ax + Y * Y + Z * Z);
    bx += s * Math.atan2(Y * Z, ax * R); by -= s * Math.log(Math.max(1e-12, Z + R)); bz -= s * Math.log(Math.max(1e-12, Y + R));
  }
  const k = 1 / (4 * Math.PI); return [(x < 0 ? -bx : bx) * k, by * k, bz * k];
}
/* a bar magnet { x, y (centre), a (degrees, towards N), l, w, t (sides), br }: B at a point, in the unit of br */
function mnBar(m, px, py, pz) {
  const c = Math.cos(m.a * Math.PI / 180), s = Math.sin(m.a * Math.PI / 180), dx = px - m.x, dy = py - m.y, X = dx * c + dy * s, Y = -dx * s + dy * c, Z = pz || 0;
  const n = mnFace(X - m.l / 2, Y, Z, m.w / 2, m.t / 2), q = mnFace(X + m.l / 2, Y, Z, m.w / 2, m.t / 2);
  let u = n[0] - q[0]; const v = n[1] - q[1], w = n[2] - q[2];
  if (Math.abs(X) < m.l / 2 && Math.abs(Y) < m.w / 2 && Math.abs(Z) < m.t / 2) u += 1;
  return [(u * c - v * s) * m.br, (u * s + v * c) * m.br, w * m.br];
}
function mnBars(L, x, y, z) { let a = 0, b = 0, c = 0; for (const m of L) { const q = mnBar(m, x, y, z); a += q[0]; b += q[1]; c += q[2]; } return [a, b, c]; }
/* force (N) on magnet m from the others: the pole faces of m, each with strength σm dA, in their field. Lengths in cm */
function mnForce(m, others) {
  const c = Math.cos(m.a * Math.PI / 180), s = Math.sin(m.a * Math.PI / 180), n = 6, k = m.br / MG_U0 * (m.w * m.t * 1e-4) / (n * n); let fx = 0, fy = 0;
  for (const e of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const Y = ((i + 0.5) / n - 0.5) * m.w, Z = ((j + 0.5) / n - 0.5) * m.t, X = e * m.l / 2, q = mnBars(others, m.x + X * c - Y * s, m.y + X * s + Y * c, Z);
    fx += e * k * q[0]; fy += e * k * q[1];
  }
  return [fx, fy];
}
/* complete elliptic integrals K and E for the complementary parameter m1 = 1 - k² (arithmetic-geometric mean) */
function mnKE(m1) {
  let a = 1, g = Math.sqrt(Math.max(m1, 1e-14)), c2 = (1 - m1) / 2, p = 0.5;
  for (let i = 0; i < 7; i++) { const an = (a + g) / 2, cn = (a - g) / 2; g = Math.sqrt(a * g); a = an; p *= 2; c2 += p * cn * cn; if (cn < 1e-9) break; }
  const K = Math.PI / (2 * a); return [K, K * (1 - c2)];
}
/* a circular loop of radius a with its axis along x: B / (μ0 I) at x on the axis and r from it (any unit of length: per that unit) */
function mnLoop(a, x, r) {
  const s = r < 0 ? -1 : 1; r = Math.abs(r);
  if (r < 1e-6 * a) return [a * a / (2 * Math.pow(a * a + x * x, 1.5)), 0];
  const q = a * a + r * r + x * x, al = Math.max(q - 2 * a * r, 1e-9), be = q + 2 * a * r, sb = Math.sqrt(be), ke = mnKE(al / be), k = 1 / (2 * Math.PI * al * sb);
  return [k * ((a * a - r * r - x * x) * ke[1] + al * ke[0]), s * k * x / r * (q * ke[1] - al * ke[0])];
}
/* where the turns are: at most 24 loops stand for all N of them */
/* the middles of the turns, each with its share of the length, so N / L is the N / L of the formula; many turns are drawn as fewer */
function mnTurns(N, L, a) { const n = Math.min(a ? mnClamp(Math.ceil(1.6 * L / a), 24, 90) : 24, Math.max(1, Math.round(N))), o = []; for (let i = 0; i < n; i++) o.push(L * ((i + 0.5) / n - 0.5)); return o; }
function mnCoil(T, a, x, r) { let u = 0, v = 0; for (const t of T) { const q = mnLoop(a, x - t, r); u += q[0]; v += q[1]; } return [u, v]; }
/* how many times an iron core (μr 1000, a rod as long as the coil) makes the field of the coil: its ends weaken it
   (demagnetising factor of an ellipsoid of that shape) and it is full at about 2.1 T */
function mnCore(H0, L, a, on) {
  if (!on || !H0) return 1; const m = L / (2 * a), nd = m > 1.05 ? (m / Math.sqrt(m * m - 1) * Math.log(m + Math.sqrt(m * m - 1)) - 1) / (m * m - 1) : 1 / (1 + 2 * m);
  const chi = 999; return 1 + Math.min(chi / (1 + nd * chi), 1.6e6 / Math.abs(H0));
}
/* one field line from x, y: steps of h along the field (or against it), until stop says so; a list of points */
function mnTrace(f, x, y, h0, stop, max) {
  const o = [[x, y]], far = typeof h0 === 'function';
  for (let i = 0; i < max; i++) {
    const h = far ? h0(x, y) : h0, a = f(x, y), m = Math.hypot(a[0], a[1]); if (!(m > 0)) break;
    const b = f(x + a[0] / m * h / 2, y + a[1] / m * h / 2), n = Math.hypot(b[0], b[1]); if (!(n > 0)) break;
    const X = x + b[0] / n * h, Y = y + b[1] / n * h, e = stop(X, Y, x, y, i); x = X; y = Y; o.push([x, y]); if (e) break;
  }
  return o;
}
/* the lines of one or two bar magnets: they start evenly spread over the middle of each magnet, where B is even, and are
   followed both ways, inside the magnet too, so each closes on itself (B has no beginning and no end) */
function mnBarLines(L, n, far, k) {
  const f = (x, y) => mnBars(L, x, y, 0), out = [], got = L.map(() => ({}));
  /* longer steps away from the magnets, where the lines are nearly straight */
  const step = (x, y) => { let d = 1e9; for (const m of L) d = Math.min(d, Math.hypot(x - m.x, y - m.y) - m.l / 2); return (k || 1) * mnClamp(0.3 + 0.13 * d, 0.3, 1.2); };
  const loc = L.map((m) => [Math.cos(m.a * Math.PI / 180), Math.sin(m.a * Math.PI / 180)]);
  const run = (j, i, dir) => {
    const m = L[j], o = ((i + 0.5) / n - 0.5) * m.w * 0.94, c = loc[j][0], s = loc[j][1]; let end = null;
    const pts = mnTrace((x, y) => { const q = f(x, y); return dir > 0 ? q : [-q[0], -q[1]]; }, m.x - o * s, m.y + o * c, step, (X, Y, x, y, k) => {
      if (Math.abs(X) > far || Math.abs(Y) > far) return true; if (k < 4) return false;
      for (let t = 0; t < L.length; t++) { const q = L[t], C = loc[t][0], S1 = loc[t][1], a = (x - q.x) * C + (y - q.y) * S1, b = (X - q.x) * C + (Y - q.y) * S1, w = -(X - q.x) * S1 + (Y - q.y) * C; if ((a < 0) !== (b < 0) && Math.abs(w) < q.w / 2) { end = [t, mnClamp(Math.floor((w / (q.w * 0.94) + 0.5) * n), 0, n - 1)]; return true; } }
      return false;
    }, 420);
    if (end && dir > 0) got[end[0]][end[1]] = 1; if (dir < 0) pts.reverse(); out.push({ p: pts, shut: !!end });
  };
  L.forEach((m, j) => { for (let i = 0; i < n; i++) run(j, i, 1); });
  L.forEach((m, j) => { for (let i = 0; i < n; i++) if (!got[j][i]) run(j, i, -1); });
  return out;
}
/* the lines of a coil in the plane of its axis: the right upper quarter is followed, the rest is its mirror. n lines, the
   same flux between one and the next where they cross the middle */
function mnCoilLines(T, a, n, far) {
  const f = (x, r) => mnCoil(T, a, x, r), out = [];
  for (let k = 0; k < n; k++) {
    const r0 = a * 0.94 * Math.sqrt((k + 0.35) / n);
    const p = mnTrace(f, 0, r0, Math.max(0.12, a * 0.09), (X, Y, x, y, i) => X > far || Y > far || (i > 3 && X <= 0), 700); out.push({ p, shut: p[p.length - 1][0] <= 0.2 });
  }
  return out;
}
/* flux (Wb) through one turn of radius a from a thin magnet (moment along x, br T, length l, area S) whose centre is x from it. Metres */
function mnFlux(x, a, l, br, S0) { const p = x + l / 2, q = x - l / 2; return br * S0 / 2 * (p / Math.hypot(p, a) - q / Math.hypot(q, a)); }
/* the magnetic circuit: reluctances, fluxes and fields. l the whole mean path (m), g gap (m), A area (m²); par: a middle leg, with a gap of its own as wide as the other */
function mnCircuit(o) {
  const R = (l) => l / (MG_U0 * o.mu * o.A), F = o.N * o.I, Rg = o.g / (MG_U0 * o.A);
  if (!o.par) { const Rc = R(o.l), f = F / (Rc + Rg); return { F, Rc, Rg, R: Rc + Rg, f, f2: f, f3: 0, B: f / o.A, Bg: f / o.A, Uc: f * Rc, Ug: f * Rg }; }
  const Ra = R(o.l / 2), Rm = R(o.l / 5) + Rg, Rb = R(o.l / 2) + Rg, p = Rm * Rb / (Rm + Rb), f = F / (Ra + p), U = f * p;
  return { F, Rc: Ra, Rm, Rb, Rg, R: Ra + p, f, f3: U / Rm, f2: U / Rb, B: f / o.A, Bg: U / Rb / o.A, Uc: f * Ra, Ug: U };
}
/* a number with its unit and a prefix: 0.0032 T is 3.2 mT; the space between them does not break */
function mnN(v, u, d) {
  if (!isFinite(v)) return '-'; const a = Math.abs(v); let s = v, p = '';
  if (a < 1e-15) return '0\u00A0' + u;
  if (!/%|รอบ|องศา|เท่า/.test(u)) for (const [k, t] of [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'μ'], [1e-9, 'n']]) if (a >= k * 0.9995 || k === 1e-9) { s = v / k; p = t; break; }
  const n = Math.abs(s) >= 99.95 ? 0 : Math.abs(s) >= 9.995 ? 1 : 2; return Number(s.toFixed(d == null ? n : d)).toString().replace('-', '−') + '\u00A0' + p + u;
}

/* ===== 2. drawing: the same calls go to a canvas or into an SVG ===== */
/* as much of a canvas context as this part uses, written down as SVG */
class MgSvg {
  constructor() { this.o = []; this.d = ''; this.m = [1, 0, 0, 1, 0, 0]; this.st = []; this.globalAlpha = 1; this.lineWidth = 1; this.dash = []; this.font = '16px Sarabun'; this.textAlign = 'left'; this.textBaseline = 'middle'; this.fillStyle = '#000'; this.strokeStyle = '#000'; }
  pt(x, y) { const m = this.m; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  f(v) { return String(Math.round(v * 10) / 10); }
  xy(x, y) { const q = this.pt(x, y); return this.f(q[0]) + ' ' + this.f(q[1]); }
  k() { return Math.hypot(this.m[0], this.m[1]); }
  save() { this.st.push([this.m, this.globalAlpha, this.lineWidth, this.dash, this.fillStyle, this.strokeStyle, this.font, this.textAlign]); }
  restore() { const s = this.st.pop(); if (s) [this.m, this.globalAlpha, this.lineWidth, this.dash, this.fillStyle, this.strokeStyle, this.font, this.textAlign] = s; }
  mul(a, b, c, d, e, f) { const m = this.m; this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; }
  translate(x, y) { this.mul(1, 0, 0, 1, x, y); }
  scale(x, y) { this.mul(x, 0, 0, y == null ? x : y, 0, 0); }
  rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.mul(c, s, -s, c, 0, 0); }
  beginPath() { this.d = ''; }
  moveTo(x, y) { this.d += 'M' + this.xy(x, y); }
  lineTo(x, y) { this.d += (this.d ? 'L' : 'M') + this.xy(x, y); }
  quadraticCurveTo(a, b, x, y) { this.d += 'Q' + this.xy(a, b) + ' ' + this.xy(x, y); }
  closePath() { this.d += 'Z'; }
  arc(x, y, r, a, b, cc) {
    const R = this.f(r * this.k()), at = (t) => this.xy(x + r * Math.cos(t), y + r * Math.sin(t)); let w = b - a; if (cc) w = -w;
    if (w >= 6.28) { this.d += 'M' + at(a) + 'A' + R + ' ' + R + ' 0 1 1 ' + at(a + Math.PI) + 'A' + R + ' ' + R + ' 0 1 1 ' + at(a) + 'Z'; return; }
    w = ((w % 6.283185) + 6.283185) % 6.283185; this.d += (this.d && !/Z$/.test(this.d) ? 'L' : 'M') + at(a) + 'A' + R + ' ' + R + ' 0 ' + (w > Math.PI ? 1 : 0) + ' ' + (cc ? 0 : 1) + ' ' + at(b);
  }
  col(v) { return v && v.stops ? (v.stops[1] || v.stops[0] || '#888') : String(v); }
  createRadialGradient() { const g = { stops: [], addColorStop(p, c) { this.stops.push(c); } }; return g; }
  setLineDash(a) { this.dash = a || []; }
  op() { return this.globalAlpha < 0.995 ? ' opacity="' + Math.round(this.globalAlpha * 100) / 100 + '"' : ''; }
  fill() { if (this.d) this.o.push('<path d="' + this.d + '" fill="' + this.col(this.fillStyle) + '"' + this.op() + '/>'); }
  stroke() { if (this.d) this.o.push('<path d="' + this.d + '" fill="none" stroke="' + this.col(this.strokeStyle) + '" stroke-width="' + this.f(Math.max(0.3, this.lineWidth * this.k())) + '" stroke-linecap="round" stroke-linejoin="round"' + (this.dash.length ? ' stroke-dasharray="' + this.dash.map((v) => this.f(v * this.k())).join(' ') + '"' : '') + this.op() + '/>'); }
  txt(t, x, y, more) {
    const m = /(italic )?(bold |600 |700 )?([\d.]+)px (.*)/.exec(this.font) || [0, '', '', 16, 'Sarabun'], q = this.pt(x, y), s = m[3] * this.k(), e = String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    this.o.push('<text x="' + this.f(q[0]) + '" y="' + this.f(q[1] + s * 0.34) + '" font-size="' + this.f(s) + '" font-family="' + m[4].replace(/"/g, "'") + '"' + (m[1] ? ' font-style="italic"' : '') + (m[2] ? ' font-weight="700"' : '') + (this.textAlign === 'center' ? ' text-anchor="middle"' : this.textAlign === 'right' ? ' text-anchor="end"' : '') + more + this.op() + '>' + e + '</text>');
  }
  fillText(t, x, y) { this.txt(t, x, y, ' fill="' + this.col(this.fillStyle) + '"'); }
  strokeText(t, x, y) { this.txt(t, x, y, ' fill="none" stroke-linejoin="round" stroke="' + this.col(this.strokeStyle) + '" stroke-width="' + this.f(this.lineWidth * this.k()) + '"'); }
  svg(w, h) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '">' + this.o.join('') + '</svg>'; }
}
/* the colours, for light and for dark paper: N red and S blue as in Thai textbooks, field lines blue, current orange, force green */
const mnCol = (dk, bg) => (dk ? { dk, card: bg || '#22303F', ink: '#EEF1F5', soft: '#A9B6C8', line: '#8FB4FF', N: '#E2564F', S: '#4C82E8', I: '#FFB066', F: '#63DDA0', wire: '#E0A060', iron: '#8794A6', iron2: '#64718A', fil: '#C6CEDA', grid: 'rgba(255,255,255,0.14)' }
  : { dk, card: bg || '#FFFFFF', ink: '#1B222C', soft: '#5A6678', line: '#2F56C6', N: '#D63A34', S: '#2B66C9', I: '#C2571A', F: '#14804A', wire: '#B8762E', iron: '#A9B4C2', iron2: '#7B8899', fil: '#39424F', grid: 'rgba(30,45,70,0.13)' });
function mnL(c, p, col, w, o) {
  if (p.length < 2) return; o = o || {}; if (o.a != null) c.globalAlpha = o.a; c.setLineDash(o.dash || []); c.beginPath(); c.moveTo(p[0][0], p[0][1]); if (o.soft && p.length > 2) { for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0], p[i][1], i === p.length - 2 ? p[i + 1][0] : (p[i][0] + p[i + 1][0]) / 2, i === p.length - 2 ? p[i + 1][1] : (p[i][1] + p[i + 1][1]) / 2); } else for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); if (o.shut) c.closePath();
  if (o.fill) { c.fillStyle = o.fill; c.fill(); } if (col) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); } c.setLineDash([]); c.globalAlpha = 1;
}
function mnO(c, x, y, r, fill, col, w) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); if (fill) { c.fillStyle = fill; c.fill(); } if (col) { c.strokeStyle = col; c.lineWidth = w || 1.5; c.stroke(); } }
function mnR(c, x, y, w, h, r, fill, col, lw) {
  r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arc(x + w - r, y + r, r, -Math.PI / 2, 0); c.lineTo(x + w, y + h - r); c.arc(x + w - r, y + h - r, r, 0, Math.PI / 2); c.lineTo(x + r, y + h); c.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI); c.lineTo(x, y + r); c.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); } if (col) { c.strokeStyle = col; c.lineWidth = lw || 1.5; c.stroke(); }
}
function mnT(c, t, x, y, size, col, o) { o = o || {}; c.font = (o.i ? 'italic ' : '') + (o.b ? 'bold ' : '') + (size || 17) + 'px ' + (o.i ? '"Times New Roman", serif' : 'Sarabun, "Noto Sans Thai", sans-serif'); c.textAlign = o.al || 'left'; c.textBaseline = 'middle'; if (o.halo) { c.strokeStyle = o.halo; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeText(t, x, y); } c.fillStyle = col; c.fillText(t, x, y); }
/* a vector's name: the letter with a harpoon over it, x the middle of the letter */
function mnV(c, t, x, y, col, size, halo) { size = size || 21; mnT(c, t, x, y, size, col, { i: 1, b: 1, al: 'center', halo }); const w = size * 0.42, Y = y - size * 0.62; mnL(c, [[x - w, Y], [x + w + 2, Y], [x + w - 4, Y - 4]], col, 1.8); }
function mnA(c, x, y, X, Y, col, w) { simArrow(c, x, y, X, Y, col, w || 3); }
/* an arrowhead on a line, pointing along a */
function mnHead(c, x, y, a, s, col) { const p = (d, r) => [x + r * Math.cos(a + d), y + r * Math.sin(a + d)]; mnL(c, [p(0, s), p(2.5, s), p(Math.PI, s * 0.35), p(-2.5, s)], null, 0, { shut: 1, fill: col }); }
/* current out of the page (a dot) or into it (a cross) */
function mnDot(c, x, y, r, dir, C) { mnO(c, x, y, r, C.card, C.I, 2.2); if (dir > 0) mnO(c, x, y, r * 0.34, C.I); else if (dir < 0) { const k = r * 0.52; mnL(c, [[x - k, y - k], [x + k, y + k]], C.I, 2.2); mnL(c, [[x - k, y + k], [x + k, y - k]], C.I, 2.2); } }
/* the point and direction a part t (0 to 1) of the way along a line */
function mnAt(p, t) { let L = 0; const n = p.length; for (let i = 1; i < n; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); let s = L * t; for (let i = 1; i < n; i++) { const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], d = Math.hypot(dx, dy); if (s <= d || i === n - 1) { const k = d ? mnClamp(s / d, 0, 1) : 0; return [p[i - 1][0] + dx * k, p[i - 1][1] + dy * k, Math.atan2(dy, dx), L]; } s -= d; } return [p[0][0], p[0][1], 0, 0]; }
/* on the paper without a card: the lines of the field end softly before the edge of their canvas */
function mnFade(c, w, h) { if (!c.createLinearGradient || c instanceof MgSvg) return; const d = 46; c.save(); c.globalCompositeOperation = 'destination-out'; for (const [x, y, X, Y, a, b, e, f] of [[0, 0, d, 0, 0, 0, d, h], [w, 0, w - d, 0, w - d, 0, d, h], [0, 0, 0, d, 0, 0, w, d], [0, h, 0, h - d, 0, h - d, w, d]]) { const g = c.createLinearGradient(x, y, X, Y); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(a, b, e, f); } c.restore(); }
/* a thick line with flat ends */
function mnShoeL(c, p, col, w) { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt'; c.lineJoin = 'round'; c.stroke(); }
/* a bar magnet drawn at x, y (its middle), turned a radians on the screen */
function mnMagnet(c, x, y, a, l, w, C) {
  c.save(); c.translate(x, y); c.rotate(a);
  mnL(c, [[0, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [0, w / 2]], null, 0, { shut: 1, fill: C.N }); mnL(c, [[0, -w / 2], [-l / 2, -w / 2], [-l / 2, w / 2], [0, w / 2]], null, 0, { shut: 1, fill: C.S });
  mnL(c, [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]], C.dk ? 'rgba(255,255,255,0.5)' : 'rgba(20,28,40,0.55)', 1.4, { shut: 1 }); c.restore();
  const s = Math.min(26, w * 0.72), k = l * 0.33; mnT(c, 'N', x + k * Math.cos(a), y + k * Math.sin(a), s, '#FFFFFF', { b: 1, al: 'center' }); mnT(c, 'S', x - k * Math.cos(a), y - k * Math.sin(a), s, '#FFFFFF', { b: 1, al: 'center' });
}
/* a compass: th is where its red end points on the screen */
function mnCompass(c, x, y, r, th, C) {
  mnO(c, x, y, r, C.dk ? '#2B3646' : '#FFFFFF', C.ink, 2); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; mnL(c, [[x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86], [x + Math.cos(a) * r * 0.96, y + Math.sin(a) * r * 0.96]], C.soft, 1.2); }
  const R = r * 0.78, p = (a, q) => [x + q * Math.cos(a), y + q * Math.sin(a)];
  mnL(c, [p(th, R), p(th + 1.57, r * 0.2), p(th - 1.57, r * 0.2)], null, 0, { shut: 1, fill: C.N }); mnL(c, [p(th + Math.PI, R), p(th + 1.57, r * 0.2), p(th - 1.57, r * 0.2)], null, 0, { shut: 1, fill: C.S }); mnO(c, x, y, 2.6, '#FFFFFF');
}
/* the right hand round a coil: the fingers go the way the current goes on the near side, the thumb points along B */
function mnHand(c, x, y, k, dir, C) {
  c.save(); c.translate(x, y); c.scale(k, k); if (dir < 0) c.rotate(Math.PI);
  const sk = '#F4CDAA', ed = '#8A5A3B', cap = (a, b, w) => { mnL(c, [a, b], ed, w + 2.6); mnL(c, [a, b], sk, w); };
  mnR(c, -50, -11, 100, 22, 4, C.dk ? '#4A586C' : '#E6EAF0', C.soft, 1.4); for (let i = -4; i <= 4; i++) mnL(c, [[i * 11 - 2, -13], [i * 11 + 2, 13]], C.wire, 3);
  mnL(c, [[-15, -70], [13, -70], [19, -44], [24, -14], [-22, -14], [-20, -44]], ed, 2, { shut: 1, fill: sk });
  cap([18, -40], [36, -28], 11); cap([36, -28], [56, -27], 9.5);
  [[-16.5, 9], [-5.5, 14], [5.5, 13], [16.5, 8]].forEach(([X, Y]) => cap([X, -16], [X, Y], 8.6)); mnL(c, [[-20, -17], [20, -17]], sk, 7);
  for (const X of [-11, 0, 11]) mnL(c, [[X, -20], [X, -13]], ed, 1.1, { a: 0.6 });
  mnA(c, -32, -20, -32, 24, C.I, 3); mnA(c, 60, -27, 84, -27, C.line, 3); c.restore();
  const p = (X, Y) => [x + X * k * (dir < 0 ? -1 : 1), y + Y * k * (dir < 0 ? -1 : 1)], a = p(-34, -34), b = p(74, -44); mnT(c, 'I', a[0], a[1], 17, C.I, { i: 1, b: 1, al: 'center' }); mnV(c, 'B', b[0], b[1] + 3, C.line, 17);
}
/* two quantities against time: S = [[letter, unit, colour, biggest]], H = [[t, a, b]] */
function mnScope(c, x, y, w, h, T, H, L, C, o) {
  o = o || {}; mnR(c, x, y, w, h, 8, C.dk ? 'rgba(255,255,255,0.05)' : 'rgba(40,70,130,0.045)'); const m = y + h / 2, t1 = o.t1 != null ? o.t1 : Math.max(T, H.length ? H[H.length - 1][0] : 0), t0 = t1 - T;
  for (let i = 1; i < 6; i++) mnL(c, [[x + w * i / 6, y + 4], [x + w * i / 6, y + h - 4]], C.grid, 1); mnL(c, [[x, m], [x + w, m]], C.soft, 1.4);
  L.forEach((q, j) => { const p = []; for (const r of H) { if (r[0] < t0) continue; p.push([x + (r[0] - t0) / T * w, m - mnClamp(r[j + 1] / (q[3] || 1), -1.05, 1.05) * (h / 2 - 8)]); } mnL(c, p, q[2], 2.6); if (p.length && o.end !== 0) mnO(c, p[p.length - 1][0], p[p.length - 1][1], 4.5, q[2]); });
  mnT(c, 't (s)', x + w - 4, m + 14, 15, C.soft, { al: 'right', i: 1 });
}
/* a block with flat faces for the small 3D views (G3 of the app, sorted by depth) */
function mnBox(g, a, b, col, n) {
  const F = [[0, 1, 2, a[2], 0.86], [0, 1, 2, b[2], 1.12], [1, 2, 0, a[0], 0.78], [1, 2, 0, b[0], 0.78], [2, 0, 1, a[1], 0.94], [2, 0, 1, b[1], 0.7]]; n = n || 2;
  for (const [u, v, w, k, s] of F) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const q = (e, f) => { const p = [0, 0, 0]; p[u] = a[u] + (b[u] - a[u]) * (i + e) / n; p[v] = a[v] + (b[v] - a[v]) * (j + f) / n; p[w] = k; return p; }, P4 = [q(0, 0), q(1, 0), q(1, 1), q(0, 1)], S4 = P4.map((p) => g.P(p[0], p[1], p[2]));
    const ar = (S4[1][0] - S4[0][0]) * (S4[2][1] - S4[0][1]) - (S4[2][0] - S4[0][0]) * (S4[1][1] - S4[0][1]); if (k === b[w] ? ar > 0 : ar < 0) continue; const cc = mnShade(col, s); g.poly(P4, cc, cc);
  }
}
function mnShade(hex, f) { const n = parseInt(hex.slice(1), 16), q = (v) => Math.round(mnClamp(v * f, 0, 255)).toString(16).padStart(2, '0'); return '#' + q(n >> 16) + q((n >> 8) & 255) + q(n & 255); }

/* ===== 3. the kinds: h the height of the picture (it is 640 wide), p the numbers [usual, least, most, step, name, unit] (a
   place has no name), tog the switches, main what is in the small strip, more what is folded away ===== */
const MG_W = 640, MG_LOW = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
/* the needle of a compass: it swings and settles along the field */
function mnNeedle(r, th, dt) { if (r.th == null) { r.th = th; r.tw = 0; } const e = Math.sin(th - r.th) || (Math.cos(th - r.th) < 0 ? 0.05 : 0); for (let i = 0; i < 4; i++) { r.tw += (120 * Math.sin(th - r.th) + (Math.cos(th - r.th) < -0.99 ? 6 : 0) - 11 * r.tw) * dt / 4; r.th += r.tw * dt / 4; } return Math.abs(e) > 0.01 || Math.abs(r.tw) > 0.03; }
function mnNote(c, t, x, y, C, o) { mnT(c, t, x, y, 17, C.ink, Object.assign({ halo: C.card }, o || {})); }
/* a value card of the picture: small name, big number */
let mnMute = false; /* the box being painted has a number nobody has read */
function mnVal(c, L, x, y, C, al) { if (mnMute) return y; for (const [n, v, col] of L) { const wd = Math.max(n.length * 7.4, String(v).length * 11.4) + 12; c.globalAlpha = 0.82; mnR(c, al === 'right' ? x - wd + 6 : x - 6, y - 12, wd, 47, 6, C.card); c.globalAlpha = 1; mnT(c, n, x, y, 15.5, C.soft, { al, halo: C.card }); mnT(c, v, x, y + 21, 21, col || C.ink, { b: 1, al, halo: C.card }); y += 49; } return y; }
const mnFar = (x, y, a, b) => Math.hypot(x - a, y - b);
/* fluxes and emfs against time, the same under two of the pictures */
function mnFluxScope(c, r, C, y, h, T) {
  mnScope(c, 24, y + 24, 592, h - 24, T, r.h, [['Φ', 'Wb', C.line, r.fm], ['ε', 'V', C.I, r.em]], C);
  mnT(c, 'Φ', 30, y + 10, 20, C.line, { b: 1, i: 1, halo: C.card }); mnT(c, 'ฟลักซ์ผ่านขดลวด', 48, y + 10, 15, C.line, { halo: C.card }); mnT(c, 'ε', 182, y + 10, 21, C.I, { b: 1, i: 1, halo: C.card }); mnT(c, 'อีเอ็มเอฟเหนี่ยวนำ', 198, y + 10, 15, C.I, { halo: C.card });
}
function mnMeter(c, x, y, R, v, C) {
  mnO(c, x, y, R, C.dk ? '#2B3646' : '#FFFFFF', C.ink, 2.4); const a0 = Math.PI * 1.22, a1 = Math.PI * 1.78, p = [];
  for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10; p.push([x + Math.cos(a) * R * 0.86, y + R * 0.42 + Math.sin(a) * R * 0.98]); } mnL(c, p, C.soft, 1.6);
  for (const i of [0, 5, 10]) { const a = a0 + (a1 - a0) * i / 10; mnL(c, [p[i], [x + Math.cos(a) * R * 0.72, y + R * 0.42 + Math.sin(a) * R * 0.82]], C.ink, 2); }
  const a = -Math.PI / 2 + mnClamp(v, -1, 1) * (a1 - a0) / 2; mnL(c, [[x, y + R * 0.42], [x + Math.cos(a) * R * 1.02, y + R * 0.42 + Math.sin(a) * R * 1.02 - 0]], C.N, 3); mnO(c, x, y + R * 0.42, 4, C.ink); mnT(c, 'G', x, y + R * 0.72, 17, C.ink, { b: 1, al: 'center' }); mnT(c, '−', x - R * 0.62, y + R * 0.2, 17, C.soft, { al: 'center' }); mnT(c, '+', x + R * 0.62, y + R * 0.2, 17, C.soft, { al: 'center' });
}
/* dots that go round a path with the current: s is how far they have gone */
function mnFlow(c, p, s, gap, C, r) { const L = mnAt(p, 1)[3]; if (!(L > 0)) return; for (let d = ((s % gap) + gap) % gap; d < L; d += gap) { const q = mnAt(p, d / L); mnO(c, q[0], q[1], r || 3.6, C.I, C.card, 1); } }
/* a zigzag resistor from a to b, both on a straight line */
function mnRes(c, x, y, X, Y, col) { const L = Math.hypot(X - x, Y - y), u = (X - x) / L, v = (Y - y) / L, p = [[x, y]]; for (let i = 0; i < 7; i++) { const t = L * (0.14 + 0.72 * (i + 0.5) / 7), s = i % 2 ? 9 : -9; p.push([x + u * t - v * s, y + v * t + u * s]); } p.push([X, Y]); p.splice(1, 0, [x + u * L * 0.14, y + v * L * 0.14]); p.splice(p.length - 1, 0, [x + u * L * 0.86, y + v * L * 0.86]); mnL(c, p, col, 2.6); }
const mnStep = (v) => (v < 0 ? -1 : 1);

const MGK = {
  /* ---- bar magnets ---- */
  bar: {
    h: 430, u: 22, p: { x1: [-6.4, -14, 14], y1: [0, -9, 9], a1: [0, -360, 360], x2: [6.4, -14, 14], y2: [0, -9, 9], a2: [0, -360, 360], cx: [0, -14, 14], cy: [6, -9, 9], two: [1, 0, 1], fil: [0, 0, 1], br: [0.4, 0.1, 1.3, 0.05, 'ความแรงของแม่เหล็ก', 'T'] },
    tog: { two: 'สองแท่ง', fil: 'ผงตะไบเหล็ก' }, main: ['two', 'fil'], more: ['br'],
    mags(p) { const L = [{ x: p.x1, y: p.y1, a: p.a1, l: 6, w: 1.7, t: 1, br: p.br }]; if (p.two) L.push({ x: p.x2, y: p.y2, a: p.a2, l: 6, w: 1.7, t: 1, br: p.br }); return L; },
    /* y goes up in the physics and down on the screen */
    X: (x) => 320 + 22 * x, Y: (y) => 215 - 22 * y,
    lines(r) { const p = r.p, k = [p.x1, p.y1, p.a1, p.two, p.two ? [p.x2, p.y2, p.a2] : '', r.held ? 1 : 0].join(); /* longer steps while a hand moves them */ if (r.lk !== k) { r.lk = k; r.L = mnBarLines(this.mags(p), p.two ? 7 : 9, 26, r.held ? 1.5 : 1); } return r.L; },
    step(r, dt) { const p = r.p, b = mnBars(this.mags(p), p.cx, p.cy, 0); r.b = b; return mnNeedle(r, Math.atan2(-b[1], b[0]), dt); },
    draw(c, w, h, r, C) {
      const p = r.p, M = this.mags(p), X = this.X, Y = this.Y, b = mnBars(M, p.cx, p.cy, 0);
      const inM = (x, y) => M.some((m) => { const a = m.a * Math.PI / 180, dx = x - m.x, dy = y - m.y; return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) < m.l / 2 && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) < m.w / 2; });
      if (p.fil) {
        const G3L = [[], [], []]; let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
        for (let i = 0; i < 900; i++) { const x = (rnd() - 0.5) * 28.6, y = (rnd() - 0.5) * 19, z = rnd(), e = rnd() - 0.5; if (inM(x, y)) continue; const q = mnBars(M, x, y, 0), m = Math.hypot(q[0], q[1]) / p.br, s = mnClamp((Math.log10(m) + 4.1) / 2.7, 0, 1); if (z > 0.25 + s) continue; const a = Math.atan2(q[1], q[0]) + e * 0.5 * (1.1 - s), l = 4 + 4.5 * s, dx = Math.cos(a) * l, dy = -Math.sin(a) * l; G3L[s > 0.75 ? 2 : s > 0.4 ? 1 : 0].push([X(x) - dx, Y(y) - dy, X(x) + dx, Y(y) + dy]); }
        G3L.forEach((L, i) => { c.globalAlpha = [0.38, 0.62, 0.92][i]; c.strokeStyle = C.fil; c.lineWidth = [1.5, 1.8, 2.3][i]; c.lineCap = 'round'; c.beginPath(); for (const q of L) { c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); } c.stroke(); }); c.globalAlpha = 1;
      }
      const L = this.lines(r), ins = [];
      if (!p.fil) for (const l of L) {
        /* the parts outside the magnets (they begin and end under a magnet) and the parts inside; an arrowhead where it is seen */
        let out = []; const put = () => { if (out.length > 1) { mnL(c, out, C.line, 1.9, { soft: 1 }); const q = mnAt(out, 0.5), see = (z) => z[0] > 12 && z[0] < w - 12 && z[1] > 12 && z[1] < h - 12; if (q[3] > 40) { if (q[3] < 700 && see(q)) mnHead(c, q[0], q[1], q[2], 8, C.line); if (q[3] > 330) for (const t of [110 / q[3], 1 - 110 / q[3]]) { const z = mnAt(out, t); if (see(z)) mnHead(c, z[0], z[1], z[2], 8, C.line); } } } out = []; };
        let was = null; for (const q of l.p) { const i = inM(q[0], q[1]), z = [X(q[0]), Y(q[1])]; if (i) { if (was === false) { out.push(z); put(); } if (was !== true) ins.push([]); ins[ins.length - 1].push(z); } else { if (was === true) { const e = ins[ins.length - 1]; out.push(e[e.length - 1]); e.push(z); } out.push(z); } was = i; } put();
      }
      if (r.bare) mnFade(c, w, h);
      M.forEach((m) => mnMagnet(c, X(m.x), Y(m.y), -m.a * Math.PI / 180, 132, 37.4, C)); for (const q of ins) mnL(c, q, '#FFFFFF', 1.2, { a: 0.35 });
      if (p.two) {
        const f = mnForce(M[1], [M[0]]), F = Math.hypot(f[0], f[1]), dx = M[1].x - M[0].x, dy = M[1].y - M[0].y, d = Math.hypot(dx, dy) || 1, rad = (f[0] * dx + f[1] * dy) / d; r.F = f;
        const len = mnClamp(26 + 26 * Math.log10(1 + F * 60), 0, 92);
        if (F > 2e-4) [[M[1], 1], [M[0], -1]].forEach(([m, s]) => { const ux = f[0] / F * s, uy = -f[1] / F * s, an = m.a * Math.PI / 180, e = Math.abs(ux * Math.sin(an) + uy * Math.cos(an)) > 0.08 ? mnStep(ux * Math.sin(an) + uy * Math.cos(an)) : mnStep(Math.cos(an)), x = X(m.x) + e * 38 * Math.sin(an), y = Y(m.y) + e * 38 * Math.cos(an); mnA(c, x, y, x + ux * len, y + uy * len, C.card, 9); mnA(c, x, y, x + ux * len, y + uy * len, C.F, 5); mnV(c, 'F', mnClamp(x + ux * (len + 18), 16, w - 16), mnClamp(y + uy * (len + 18), 24, h - 14), C.F, 22, C.card); });
        mnVal(c, [[rad < -F * 0.3 ? 'แรงดึงดูด' : rad > F * 0.3 ? 'แรงผลัก' : 'แรงระหว่างแท่ง', mnN(F, 'N'), C.F]], 18, 24, C);
      }
      mnCompass(c, X(p.cx), Y(p.cy), 25, r.th == null ? Math.atan2(-b[1], b[0]) : r.th, C); mnVal(c, [['สนามที่เข็มทิศ', mnN(Math.hypot(b[0], b[1]), 'T'), C.line]], w - 18, 24, C, 'right');
    },
    hot(r, x, y) {
      const p = r.p; if (mnFar(x, y, this.X(p.cx), this.Y(p.cy)) < 36) return { k: 'c', dx: this.X(p.cx) - x, dy: this.Y(p.cy) - y };
      for (const i of p.two ? [2, 1] : [1]) { const a = -p['a' + i] * Math.PI / 180, dx = x - this.X(p['x' + i]), dy = y - this.Y(p['y' + i]), u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(u) < 80 && Math.abs(v) < 32) return Math.abs(u) > 42 ? { k: 't', i, o: Math.atan2(dy, dx) - a } : { k: 'm', i, dx: -dx, dy: -dy }; } return null;
    },
    drag(r, q, x, y) {
      const p = r.p, ux = (v) => mnClamp((v - 320) / 22, -13.6, 13.6), uy = (v) => mnClamp((215 - v) / 22, -8.8, 8.8);
      if (q.k === 'c') { p.cx = ux(x + q.dx); p.cy = uy(y + q.dy); return; } const i = q.i, was = { x: p['x' + i], y: p['y' + i], a: p['a' + i] };
      const hit = () => { if (!p.two) return false; const [A, B] = this.mags(p), box = (m) => { const a = m.a * Math.PI / 180, C1 = Math.cos(a), S1 = Math.sin(a); return { a: [[C1, S1], [-S1, C1]], q: [[3.1, 0.95], [3.1, -0.95], [-3.1, 0.95], [-3.1, -0.95]].map(([e, f]) => [m.x + e * C1 - f * S1, m.y + e * S1 + f * C1]) }; }, a = box(A), b = box(B); return !a.a.concat(b.a).some((n) => { const s = (z) => z.q.map((t) => t[0] * n[0] + t[1] * n[1]), f = s(a), g = s(b); return Math.max(...f) < Math.min(...g) || Math.max(...g) < Math.min(...f); }); };
      if (q.k === 't') { let a = -(Math.atan2(y - this.Y(was.y), x - this.X(was.x)) - q.o) * 180 / Math.PI; a = ((a + 540) % 360) - 180; const n = Math.round(a / 90) * 90; if (Math.abs(a - n) < 4) a = n; p['a' + i] = a; if (hit()) p['a' + i] = was.a; return; }
      const nx = ux(x + q.dx), ny = uy(y + q.dy); p['x' + i] = nx; p['y' + i] = ny; if (hit()) { p['y' + i] = was.y; if (hit()) { p['x' + i] = was.x; p['y' + i] = ny; if (hit()) p['y' + i] = was.y; } }
    }
  },
  /* ---- a horseshoe magnet ---- g from the middle of one leg to the middle of the other, l how long the straight legs are, w how thick
     (cm); a1 the way it opens */
  shoe: {
    h: 430, u: 22, p: { x1: [-3, -14, 14], y1: [0, -9, 9], a1: [0, -360, 360], g: [4, 2.6, 9], l: [4, 1.5, 9], cx: [5.5, -14, 14], cy: [4, -9, 9], flip: [0, 0, 1], br: [0.4, 0.1, 1.3, 0.05, 'ความแรงของแม่เหล็ก', 'T'] }, W: 1.6,
    tog: { flip: 'กลับขั้ว' }, main: ['flip'], more: ['br'], X: (x) => 320 + 22 * x, Y: (y) => 215 - 22 * y,
    /* to the page of the magnet: along the legs, across them. The middle of the whole magnet is x1, y1 */
    mid: (p) => (p.l - p.g / 2 - 0.8) / 2, to(p, u, v) { const a = p.a1 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), m = this.mid(p); return [p.x1 + (u - m) * c - v * s, p.y1 + (u - m) * s + v * c]; }, back(p, x, y) { const a = p.a1 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), X = x - p.x1, Y = y - p.y1; return [X * c + Y * s + this.mid(p), -X * s + Y * c]; },
    in(p, u, v) { const w = this.W / 2; if (u > p.l) return false; if (u >= 0) return Math.abs(Math.abs(v) - p.g / 2) < w; return Math.abs(Math.hypot(u, v) - p.g / 2) < w; },
    /* B outside (T); the upper leg (v above 0) ends in N unless flipped */
    B(p, x, y, z) { const [u, v] = this.back(p, x, y), k = (p.flip ? -1 : 1) * p.br, n = mnFace(u - p.l, v - p.g / 2, z || 0, this.W / 2, 0.5), q = mnFace(u - p.l, v + p.g / 2, z || 0, this.W / 2, 0.5), a = p.a1 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), U = (n[0] - q[0]) * k, V = (n[1] - q[1]) * k; return [U * c - V * s, U * s + V * c, (n[2] - q[2]) * k]; },
    /* from the N face, and from the inner side of the N leg to the S leg */
    lines(r) {
      const p = r.p, k = [p.x1, p.y1, p.a1, p.g, p.l, p.flip, r.held ? 1 : 0].join(); if (r.lk === k) return r.L; r.lk = k; r.L = []; const sg = p.flip ? -1 : 1, S0 = []; for (let i = 0; i < 8; i++) S0.push([p.l + 0.02, sg * p.g / 2 + ((i + 0.5) / 8 - 0.5) * this.W * 0.94]); for (let i = 0; i < 2; i++) S0.push([p.l - 0.35 - i * 0.8, sg * (p.g / 2 - this.W / 2 - 0.02)]);
      /* at the face of S it goes straight in: the field turns round just behind it */ const at = (q) => q[0] > p.l - 0.05 && q[0] < p.l + (r.held ? 0.5 : 0.32) && Math.abs(q[1] + sg * p.g / 2) < this.W / 2; for (const [u, v] of S0) { if (u < 0.2) continue; const a = this.to(p, u, v), L = mnTrace((x, y) => this.B(p, x, y), a[0], a[1], r.held ? 0.5 : 0.3, (X, Y, x, y, i) => { if (Math.abs(X) > 26 || Math.abs(Y) > 26) return true; const q = this.back(p, X, Y); return i > 1 && (this.in(p, q[0], q[1]) || at(q)); }, 420), q = this.back(p, ...L[L.length - 1]); if (at(q)) L.push(this.to(p, p.l, q[1])); r.L.push(L); } return r.L;
    },
    step(r, dt) { const p = r.p, b = this.B(p, p.cx, p.cy); return mnNeedle(r, Math.atan2(-b[1], b[0]), dt); },
    draw(c, w, h, r, C) {
      const p = r.p, pt = (u, v) => { const q = this.to(p, u, v); return [this.X(q[0]), this.Y(q[1])]; }, R = p.g / 2, sg = p.flip ? -1 : 1, way = (half) => { const o = [pt(p.l, half * R), pt(0, half * R)]; for (let i = 1; i <= 12; i++) { const t = Math.PI / 2 * i / 12; o.push(pt(-R * Math.sin(t), half * R * Math.cos(t))); } return o; }, lw = this.W * 22;
      for (const l of this.lines(r)) { const o = l.map((q) => [this.X(q[0]), this.Y(q[1])]); mnL(c, o, C.line, 1.9, { soft: 1 }); const z = mnAt(o, 0.5); if (z[3] > 30 && z[3] < 900 && z[0] > 12 && z[0] < w - 12 && z[1] > 12 && z[1] < h - 12) mnHead(c, z[0], z[1], z[2], 8, C.line); }
      if (r.bare) mnFade(c, w, h);
      const edge = C.dk ? 'rgba(255,255,255,0.5)' : 'rgba(20,28,40,0.55)', all = way(1).concat(way(-1).reverse()); mnShoeL(c, all, edge, lw + 2.8); mnShoeL(c, all, C.S, lw); mnShoeL(c, way(sg), C.N, lw);
      const n = pt(p.l - 0.9, sg * R), s = pt(p.l - 0.9, -sg * R); mnT(c, 'N', n[0], n[1], 26, '#FFFFFF', { b: 1, al: 'center' }); mnT(c, 'S', s[0], s[1], 26, '#FFFFFF', { b: 1, al: 'center' });
      const b = this.B(p, p.cx, p.cy), g0 = this.to(p, p.l + 0.6, 0), bg = this.B(p, g0[0], g0[1]); mnCompass(c, this.X(p.cx), this.Y(p.cy), 25, r.th == null ? Math.atan2(-b[1], b[0]) : r.th, C); mnVal(c, [['สนามหน้าปากแม่เหล็ก', mnN(Math.hypot(bg[0], bg[1]), 'T'), C.line]], 18, 24, C); mnVal(c, [['สนามที่เข็มทิศ', mnN(Math.hypot(b[0], b[1]), 'T'), C.line]], w - 18, 24, C, 'right');
    },
    hot(r, x, y) { const p = r.p, X = (x - 320) / 22, Y = (215 - y) / 22; if (mnFar(x, y, this.X(p.cx), this.Y(p.cy)) < 36) return { k: 'c', dx: p.cx - X, dy: p.cy - Y }; const q = this.back(p, X, Y); if (q[0] < -p.g / 2 - 1.2 || q[0] > p.l + 0.5 || Math.abs(q[1]) > p.g / 2 + 1.2) return null; return q[0] > p.l * 0.55 && p.l > 2 ? { k: 't', o: Math.atan2(Y - p.y1, X - p.x1) * 180 / Math.PI - p.a1 } : { k: 'm', dx: p.x1 - X, dy: p.y1 - Y }; },
    drag(r, q, x, y) { const p = r.p, X = (x - 320) / 22, Y = (215 - y) / 22; if (q.k === 't') { let a = Math.atan2(Y - p.y1, X - p.x1) * 180 / Math.PI - q.o; a = ((a + 900) % 360) - 180; const n = Math.round(a / 90) * 90; p.a1 = Math.abs(a - n) < 4 ? n : a; return; } const nx = mnClamp(X + q.dx, -13.6, 13.6), ny = mnClamp(Y + q.dy, -8.8, 8.8); if (q.k === 'c') { p.cx = nx; p.cy = ny; } else { p.x1 = nx; p.y1 = ny; } }
  },
  /* ---- a loop and a solenoid ---- */
  sol: {
    h: 400, p: { I: [2, -5, 5, 0.1, 'กระแส I', 'A'], N: [10, 1, 20, 1, 'จำนวนรอบ N', 'รอบ', 'รอบ N'], L: [9, 2, 14, 0.5, 'ความยาว', 'cm'], a: [2, 1, 3, 0.1, 'รัศมี', 'cm'], core: [0, 0, 1], hand: [1, 0, 1], cx: [8.6, -30, 30], cy: [3.4, -20, 20] }, tog: { core: 'แกนเหล็ก', hand: 'กฎมือขวา' }, main: ['I', 'N', 'core'], more: ['L', 'a', 'hand'], runs: 1,
    sc(p) { return Math.min(24, 340 / Math.max(p.N > 1 ? p.L : 1, 1), 74 / p.a); },
    /* B in tesla at x along the axis, y across it (cm) */
    B(p, x, y) { const T = mnTurns(p.N, p.N > 1 ? p.L : 0, p.a), b = mnCoil(T, p.a, x, y), H0 = Math.abs(mnCoil(T, p.a, 0, 0)[0]) * p.N / T.length * Math.abs(p.I) * 100, k = MG_U0 * p.I * p.N / T.length * 100 * mnCore(H0, p.N > 1 ? p.L : 1, p.a, p.core && p.N > 1); return [b[0] * k, b[1] * k]; },
    step(r, dt) { const p = r.p, b = this.B(p, p.cx, p.cy); if (r.run) r.s = (r.s || 0) + dt * p.I * 16; return (p.I ? mnNeedle(r, Math.atan2(-b[1], b[0]), dt) : false) || (r.run && !!p.I); },
    draw(c, w, h, r, C) {
      const p = r.p, u = this.sc(p), one = Math.round(p.N) === 1, len = one ? 0 : p.L, T = mnTurns(p.N, len, p.a), X = (x) => 320 + u * x, Y = (y) => 196 - u * y, B0 = this.B(p, 0, 0)[0], A = Math.abs(B0), dir = p.I < 0 ? -1 : 1, ry = p.a * u, rx = Math.max(8, ry * 0.24), heads = [], hx = one ? 0 : rx + (T.length % 2 ? u * len / T.length / 2 : 0), lw = mnClamp(u * len / T.length * 0.42, 3, 6);
      const arc = (t, s) => { const o = []; for (let i = 0; i <= 14; i++) { const q = -Math.PI / 2 + Math.PI * i / 14; o.push([X(t) + s * rx * Math.cos(q), 196 + ry * Math.sin(q)]); } return o; }; /* from the top to the bottom, s 1 the near side, -1 the far side */
      for (const t of T) mnL(c, arc(t, -1), C.wire, lw, { a: 0.55 });
      if (p.core && !one) { mnR(c, X(-len / 2) - 12, 196 - ry * 0.72, u * len + 24, ry * 1.44, 6, C.iron, C.iron2, 1.6); }
      if (A > 0) {
        const n = Math.round(3 + 4 * mnClamp((Math.log10(A) + 4.4) / 3, 0, 1)), k = [p.N, len, p.a, n].join(); if (r.lk !== k) { r.lk = k; r.L = mnCoilLines(T, p.a, n, Math.max(520 / u, 20)); } const wd = 1.5 + 0.9 * mnClamp((Math.log10(A) + 4) / 3, 0, 1);
        mnL(c, [[4, 196], [w - 4, 196]], C.line, wd); for (const x of [30, w - 30]) mnHead(c, x, 196, dir > 0 ? 0 : Math.PI, 9, C.line);
        for (const l of r.L) for (const sy of [1, -1]) {
          const half = l.p, all = half.slice().reverse().map((q) => [X(-q[0]), Y(sy * q[1])]).concat(half.slice(1).map((q) => [X(q[0]), Y(sy * q[1])])); mnL(c, all, C.line, wd, { shut: l.shut });
          /* arrowheads: inside at the middle, outside where the line comes back over the coil */
          heads.push([X(0) + hx, Y(sy * half[0][1])]); if (l.shut) { const q = half[half.length - 1]; if (q[1] * u < 182) mnHead(c, X(0), Y(sy * q[1]), dir > 0 ? Math.PI : 0, 8, C.line); } else { const q = half[Math.round(half.length * 0.45)], q2 = half[Math.round(half.length * 0.45) + 1]; const z = Math.atan2(-(q2[1] - q[1]) * sy, q2[0] - q[0]); mnHead(c, X(q[0]), Y(sy * q[1]), dir > 0 ? z : z + Math.PI, 8, C.line); mnHead(c, X(-q[0]), Y(sy * q[1]), dir > 0 ? -z : Math.PI - z, 8, C.line); }
        }
      }
      if (r.bare) mnFade(c, w, h);
      for (const t of T) { mnL(c, arc(t, 1), C.wire, lw, { a: 0.95 }); if (p.I) mnFlow(c, arc(t, 1), r.s || 6, 30, C, lw * 0.62); }
      for (const q of heads) mnHead(c, q[0], q[1], dir > 0 ? 0 : Math.PI, 8, C.line);
      for (const t of T) { mnDot(c, X(t), 196 - ry, Math.max(6.5, lw + 2.5), Math.sign(p.I), C); mnDot(c, X(t), 196 + ry, Math.max(6.5, lw + 2.5), -Math.sign(p.I), C); }
      if (A > 0) { const e = u * len / 2 + (one ? 44 : 34) + rx; mnT(c, 'N', 320 + dir * e, 196 - 22, 27, C.N, { b: 1, al: 'center', halo: C.card }); mnT(c, 'S', 320 - dir * e, 196 - 22, 27, C.S, { b: 1, al: 'center', halo: C.card }); mnV(c, 'B', 320 + dir * (e + 30), 196 - 20, C.line, 22, C.card); }
      if (p.hand && p.I) mnHand(c, dir > 0 ? 74 : 90, dir > 0 ? 344 : 312, 0.88, dir, C);
      if (p.I) { const b = this.B(p, p.cx, p.cy); mnCompass(c, X(p.cx), Y(p.cy), 24, r.th == null ? Math.atan2(-b[1], b[0]) : r.th, C); mnVal(c, [['สนามที่เข็มทิศ', mnN(Math.hypot(b[0], b[1]), 'T'), C.line]], w - 18, 24, C, 'right'); }
      mnVal(c, [['สนามกลางขดลวด' + (p.core && !one ? ' (โดยประมาณ)' : ''), mnN(A, 'T'), C.line]], 18, 24, C);
    },
    hot(r, x, y) { const p = r.p, u = this.sc(p); if (p.I && mnFar(x, y, 320 + u * p.cx, 196 - u * p.cy) < 36) return { k: 'c', dx: 320 + u * p.cx - x, dy: 196 - u * p.cy - y }; if (p.N > 1.5) for (const s of [1, -1]) if (Math.abs(x - 320 - s * u * p.L / 2) < 24 && Math.abs(y - 196) < p.a * u + 16) return { k: 'l', s, u, o: x - s * u * p.L / 2 }; return null; },
    drag(r, q, x, y) { const p = r.p; if (q.k === 'c') { const u = this.sc(p); p.cx = (mnClamp(x + q.dx, 26, 614) - 320) / u; p.cy = (196 - mnClamp(y + q.dy, 26, 372)) / u; } else p.L = mnClamp(Math.round((x - q.o) * q.s / q.u * 2 * 2) / 2, 2, 14); }
  },
  /* ---- a magnet and a coil ---- */
  ind: {
    h: 420, u: 25, p: { x: [-8.4, -11, 11], N: [200, 20, 600, 10, 'จำนวนรอบ N', 'รอบ', 'รอบ N'], flip: [0, 0, 1], br: [1, 0.2, 1.3, 0.05, 'ความแรงของแม่เหล็ก', 'T'], R: [10, 1, 50, 1, 'ความต้านทาน R', 'Ω'], T: [2.6, 1.2, 6, 0.1, 'เวลาต่อรอบ', 's'] }, tog: { flip: 'กลับขั้ว' }, main: ['N', 'flip'], more: ['br', 'R', 'T'], runs: 1, fresh: ['N', 'flip', 'br', 'R'],
    /* flux through one turn, the mean of the turns of the coil (2.4 cm long, radius 2 cm, the magnet 1.6 cm across) */
    phi(p, x) { let s = 0; for (let i = 0; i < 5; i++) s += mnFlux((x - (i - 2) * 0.5) / 100, 0.02, 0.06, p.br, Math.PI * 64e-6); return s / 5 * (p.flip ? -1 : 1); },
    init(r) { r.x = r.p.x; r.h = []; r.t = 0; r.f = this.phi(r.p, r.x); r.e = 0; r.i = 0; r.v = 0; r.g = 0; r.fm = this.phi(Object.assign({}, r.p, { flip: 0 }), 0) * 1.25; r.em = 0.25 * r.p.N / 200 * r.p.br; r.ph = 0; r.idle = 0; },
    step(r, dt) {
      const p = r.p, x0 = r.x; if (r.f == null) this.init(r);
      if (r.held || r.soft) { r.x += (r.tx - r.x) * (1 - Math.exp(-dt / 0.04)); if (!r.held && Math.abs(r.tx - r.x) < 0.01) r.soft = 0; } else if (r.run) { r.soft = 0; const w = 2 * Math.PI / p.T; if (!r.ph) r.ph = Math.acos(mnClamp(-r.x / 8.4, -1, 1)) * (r.v < 0 ? -1 : 1) || 1e-6; r.ph += w * dt; const X = -8.4 * Math.cos(r.ph); r.x += (X - r.x) * (1 - Math.exp(-dt / 0.05)); } else if (r.go != null) { const d = r.go - r.x, m = 32 * dt; r.x += mnClamp(d, -m, m); if (Math.abs(d) <= m) r.go = null; }
      const f = this.phi(p, r.x), e = dt > 0 ? -p.N * (f - r.f) / dt : 0; r.v = dt > 0 ? (r.x - x0) / dt / 100 : 0; r.f = f; r.e = e; r.i = e / p.R; r.t += dt; r.em = Math.max(r.em, Math.abs(e) * 1.12); r.h.push([r.t, f, e]); if (r.h.length > 520) r.h.shift();
      r.g += (r.e / r.em - r.g) * (1 - Math.exp(-dt / 0.05)); r.s = (r.s || 0) + mnClamp(r.i / (r.em / p.R), -1, 1) * dt * 90;
      r.idle = Math.abs(r.v) < 1e-4 && Math.abs(r.g) < 0.01 ? r.idle + dt : 0; return r.idle < 0.8;
    },
    draw(c, w, h, r, C) {
      const p = r.p, X = (x) => 320 + 25 * x, y = 128, on = Math.abs(r.i) > 0.035 * r.em / p.R, sg = Math.sign(r.i), arc = (t, s) => { const o = []; for (let i = 0; i <= 14; i++) { const q = -Math.PI / 2 + Math.PI * i / 14; o.push([X(t) + s * 15 * Math.cos(q), y + 50 * Math.sin(q)]); } return o; }, T = [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25];
      if (!r.L) r.L = mnBarLines([{ x: 0, y: 0, a: 0, l: 6, w: 1.6, t: 1.6, br: 1 }], 7, 9);
      const mx = X(r.x), sd = p.flip ? -1 : 1;
      /* leads: from the two ends of the coil down and across to the meter */
      mnL(c, [[X(-1.25), y + 50], [X(-1.25), 214], [566, 214], [566, 162]], C.wire, 3); mnL(c, [[X(1.25), y + 50], [X(1.25), 198], [538, 198], [538, 158]], C.wire, 3);
      for (const t of T) mnL(c, arc(t, -1), C.wire, 5, { a: 0.55 });
      for (const l of r.L) { const q = l.p.map((z) => [mx + sd * 25 * z[0], y - 25 * z[1]]); let o = []; const put = () => { if (o.length > 2) { mnL(c, o, C.line, 1.4, { a: 0.6 }); const z = mnAt(o, 0.5); if (z[3] > 60) mnHead(c, z[0], z[1], z[2], 6.5, C.line); } o = []; }; for (const z of q) { if (z[0] < 6 || z[0] > w - 6 || z[1] < 8 || z[1] > 238) put(); else o.push(z); } put(); }
      mnMagnet(c, mx, y, p.flip ? Math.PI : 0, 150, 40, C);
      for (const t of T) { mnL(c, arc(t, 1), C.wire, 5); if (on) mnFlow(c, arc(t, 1), r.s || 0, 34, C, 3.2); }
      if (on) {
        /* positive current goes down the near side: its field points to the right, so the right face is N */
        mnT(c, sg > 0 ? 'S' : 'N', X(-1.25) - 30, y - 62, 25, sg > 0 ? C.S : C.N, { b: 1, al: 'center', halo: C.card }); mnT(c, sg > 0 ? 'N' : 'S', X(1.25) + 30, y - 62, 25, sg > 0 ? C.N : C.S, { b: 1, al: 'center', halo: C.card });
        const X1 = X(1.25) + 27, d1 = sg * 30; mnA(c, X1, y - d1, X1, y + d1, C.card, 8); mnA(c, X1, y - d1, X1, y + d1, C.I, 4.4); mnT(c, 'I', X1 + 15, y + d1 * 0.7, 20, C.I, { b: 1, i: 1, halo: C.card });
        /* the two arrows of the magnet, beside the coil while the magnet is in it */
        const z = mnStep(r.v), ax = Math.abs(mx - 320) < 122 ? 320 + (r.x > 0 ? 122 : -122) : mnClamp(mx, 60, 580), kf = mnClamp(Math.abs(r.e) / r.em, 0, 1) * 44 + 30, kv = mnClamp(Math.abs(r.v) * 200, 26, 76), ar = (Y, u, k, col, t) => { const p0 = ax - u * k / 2, p1 = ax + u * k / 2; mnA(c, p0, Y, p1, Y, C.card, 9); mnA(c, p0, Y, p1, Y, col, 5); mnV(c, t, p1 + u * 15, Y, col, 21, C.card); };
        ar(y - 42, -z, kf, C.F, 'F'); ar(y + 46, z, kv, C.ink, 'v');
      }
      mnMeter(c, 552, 108, 54, r.g || 0, C); mnT(c, mnN(on ? r.i : 0, 'A'), 552, 36, 21, C.I, { b: 1, al: 'center', halo: C.card });
      mnT(c, !on ? (Math.abs(r.v) > 1e-3 ? 'ฟลักซ์แทบไม่เปลี่ยน' : 'ฟลักซ์ไม่เปลี่ยน ไม่มีกระแส') : r.v * r.x < 0 ? 'ฟลักซ์เพิ่ม ขดลวดผลักแม่เหล็ก' : 'ฟลักซ์ลด ขดลวดดึงแม่เหล็ก', 18, 24, 18, C.ink, { b: 1, halo: C.card });
      mnFluxScope(c, r, C, 234, 176, 5);
    },
    hot(r, x, y) { return Math.abs(x - 320 - 25 * r.x) < 88 && Math.abs(y - 128) < 38 ? { k: 'm', dx: 320 + 25 * r.x - x } : null; },
    drag(r, q, x) { r.tx = mnClamp((x + q.dx - 320) / 25, -11, 11); r.p.x = r.tx; r.run = false; r.ph = 0; r.soft = 0; },
    drop(r) { r.soft = 1; } /* the hand let go: it comes to where the finger was */
  },
  /* ---- a rod on rails ---- */
  rail: {
    h: 420, p: { x: [0.12, 0.05, 0.62], B: [0.5, 0.05, 2, 0.05, 'สนามแม่เหล็ก B', 'T', 'สนาม B'], v: [0.3, 0.05, 1, 0.05, 'ความเร็ว v', 'm/s'], out: [0, 0, 1], L: [0.2, 0.05, 0.5, 0.01, 'ระยะห่างราง L', 'm'], R: [0.5, 0.1, 10, 0.1, 'ความต้านทาน R', 'Ω'], m: [0.02, 0.005, 0.1, 0.005, 'มวลของแท่ง', 'kg'] }, tog: { out: 'B พุ่งออก' }, main: ['v', 'B', 'out'], more: ['L', 'R', 'm'], runs: 1, fresh: ['B', 'out', 'L', 'R'],
    /* the area is taken with its normal into the page; a positive emf goes clockwise */
    phi(p, x) { return p.B * p.L * x * (p.out ? -1 : 1); },
    init(r) { r.x = r.p.x; r.h = []; r.t = 0; r.f = this.phi(r.p, r.x); r.e = 0; r.i = 0; r.v = 0; r.dir = 1; r.fm = Math.abs(this.phi(r.p, 0.64)) * 1.1; r.em = r.p.B * r.p.L * r.p.v * 1.7; r.idle = 0; },
    step(r, dt) {
      const p = r.p, x0 = r.x; if (r.f == null) this.init(r);
      if (r.held) r.x += (r.tx - r.x) * (1 - Math.exp(-dt / 0.04));
      else if (r.run) { r.x += r.dir * p.v * dt; if (r.x > 0.62) { r.x = 0.62; r.dir = -1; } if (r.x < 0.06) { r.x = 0.06; r.dir = 1; } }
      else if (r.go != null) { const d = r.go - r.x, m = 0.8 * dt; r.x += mnClamp(d, -m, m); if (Math.abs(d) <= m) { r.go = null; r.glide = 0; } }
      /* let go: only the magnetic force acts, m dv/dt = -(BL)² v / R */
      else if (r.glide) { const k = p.B * p.B * p.L * p.L / (p.R * p.m); r.x = mnClamp(r.x + r.glide * (1 - Math.exp(-k * dt)) / Math.max(k, 1e-9), 0.05, 0.64); r.glide *= Math.exp(-k * dt); if (Math.abs(r.glide) < 2e-3 || r.x <= 0.05 || r.x >= 0.64) r.glide = 0; if (!r.glide) r.p.x = r.x; }
      const f = this.phi(p, r.x), e = dt > 0 ? -(f - r.f) / dt : 0; r.v = dt > 0 ? (r.x - x0) / dt : 0; r.f = f; r.e = e; r.i = e / p.R; r.t += dt; r.em = Math.max(r.em, Math.abs(e) * 1.12); r.h.push([r.t, f, e]); if (r.h.length > 520) r.h.shift();
      r.s = (r.s || 0) + mnClamp(e / r.em, -1, 1) * dt * 120; r.idle = Math.abs(r.v) < 1e-4 ? r.idle + dt : 0; return r.idle < 0.8;
    },
    draw(c, w, h, r, C) {
      const p = r.p, k = 800, x0 = 88, x = x0 + k * r.x, H2 = mnClamp(p.L * 700, 70, 150), y0 = 126 - H2 / 2, y1 = 126 + H2 / 2, on = Math.abs(r.e) > 0.02 * r.em && Math.abs(r.e) > 1e-9, cw = r.e > 0;
      for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const X = 112 + i * 46, Y = 26 + j * 80; if (p.out) { mnO(c, X, Y, 7, null, C.line, 1.5); mnO(c, X, Y, 2.2, C.line); } else { mnL(c, [[X - 5.5, Y - 5.5], [X + 5.5, Y + 5.5]], C.line, 1.8); mnL(c, [[X - 5.5, Y + 5.5], [X + 5.5, Y - 5.5]], C.line, 1.8); } }
      mnL(c, [[x0, y0], [x, y0], [x, y1], [x0, y1]], null, 0, { shut: 1, fill: C.dk ? 'rgba(143,180,255,0.13)' : 'rgba(47,86,198,0.09)' });
      mnL(c, [[x0, y0], [626, y0]], C.iron2, 6); mnL(c, [[x0, y1], [626, y1]], C.iron2, 6); mnRes(c, x0, y0, x0, y1, C.ink); mnT(c, 'R', 62, 126, 21, C.ink, { i: 1, b: 1, al: 'center', halo: C.card });
      if (on) { const q = [[x0, y1], [x0, y0], [x, y0], [x, y1], [x0, y1]]; mnFlow(c, q, r.s || 0, 34, C, 4); }
      mnR(c, x - 8, y0 - 14, 16, H2 + 28, 7, C.dk ? '#D9A15E' : '#C98A45', C.dk ? '#F3D3A7' : '#7A4E1E', 1.6);
      if (on) {
        const s = cw ? 1 : -1; mnA(c, x + 22, 126 - s * 32, x + 22, 126 + s * 32, C.card, 8); mnA(c, x + 22, 126 - s * 32, x + 22, 126 + s * 32, C.I, 4.4); mnT(c, 'I', x + 38, 126 + s * 24, 21, C.I, { i: 1, b: 1, al: 'center', halo: C.card });
        const d = mnStep(r.v), lv = mnClamp(Math.abs(r.v) * 110, 26, 80), lf = mnClamp(Math.abs(r.e) / r.em * 80, 24, 80), Y = 126; mnA(c, x + d * 8, y0 - 4, x + d * (8 + lv), y0 - 4, C.ink, 4); mnV(c, 'v', x + d * (22 + lv), y0 - 4, C.ink, 21, C.card); mnA(c, x - d * 8, Y, x - d * (8 + lf), Y, C.card, 9); mnA(c, x - d * 8, Y, x - d * (8 + lf), Y, C.F, 5); mnV(c, 'F', x - d * (24 + lf), Y, C.F, 22, C.card);
      }
      mnV(c, 'B', 30, 40, C.line, 22, C.card); mnT(c, p.out ? 'พุ่งออก' : 'พุ่งเข้า', 14, 66, 15, C.line, { halo: C.card });
      const e = Math.abs(r.e) < 1e-12 ? 0 : Math.abs(r.e); [['ε = BLv', mnN(e, 'V'), C.I], ['I = ε/R', mnN(e / p.R, 'A'), C.I], ['F = BIL', mnN(p.B * e / p.R * p.L, 'N'), C.F]].forEach(([a, b, q], i) => { const X = 120 + i * 176; mnT(c, a, X, 224, 16, C.soft, { i: 1, halo: C.card }); mnT(c, b, X + 70, 224, 20, q, { b: 1, halo: C.card }); });
      mnFluxScope(c, r, C, 246, 164, 5);
    },
    hot(r, x, y) { return Math.abs(x - 88 - 800 * r.x) < 30 && y < 235 ? { k: 'r', dx: 88 + 800 * r.x - x } : null; },
    drag(r, q, x) { r.tx = mnClamp((x + q.dx - 88) / 800, 0.05, 0.64); r.p.x = r.tx; r.run = false; r.glide = 0; },
    drop(r) { r.glide = mnClamp(r.v, -1.5, 1.5); r.p.x = r.x; }
  }
};
/* the 3D views share one camera; a drag beside the coil turns it. x to the right, y away, z up */
const mnCam = (p, w, h, R, tz, zoom) => cam3({ cam: { yaw: p.yaw, pitch: p.pitch, zoom: zoom || 1 } }, w, h, R, tz || 0);
const MG_CAMP = { yaw: [-0.5, -6.3, 6.3], pitch: [0.36, -1.5, 1.5] };
const mnTurnView = (r, q, x, y) => { r.p.yaw = q.a - (x - q.x) * 0.009; r.p.pitch = mnClamp(q.b + (y - q.y) * 0.009, -0.2, 1.5); };
/* a coil on a shaft along y between two poles: used by the motor and the generators. th is the angle between its normal and B */
function mnCoil3(g, r, C, w, o) {
  const th = r.th, s = [-Math.sin(th), Math.cos(th)], b = 1.05, l = 1.15, at = (e, y) => [e * b * s[0], y, e * b * s[1]], ry = -1.75, R0 = 0.3;
  mnBox(g, [-2.7, -1.15, -1], [-1.62, 1.15, 1], C.N, 3); mnBox(g, [1.62, -1.15, -1], [2.7, 1.15, 1], C.S, 3);
  for (const y of [-0.75, 0, 0.75]) for (const z of [-0.7, 0, 0.7]) g.arrow([-1.55, y, z], [1.52, y, z], C.dk ? '#5F7FBF' : '#A9BCEB', 1.5);
  g.line([[0, -2.35, 0], [0, 1.75, 0]], C.iron2, 5);
  const P = [at(1, -l), at(1, l), at(-1, l), at(-1, -l)], sg = (a, c2) => { const q = []; for (let i = 0; i <= 8; i++) q.push([0, 1, 2].map((k) => a[k] + (c2[k] - a[k]) * i / 8)); return q; };
  const lead = (e, y) => [at(e, -l), [e * 0.2 * s[0], -l, e * 0.2 * s[1]], [e * R0 * s[0], y, e * R0 * s[1]]], ya = ry + 0.02, yb = o.slip ? ry - 0.42 : ry + 0.02;
  for (const [a, d] of [[P[0], P[1]], [P[1], P[2]], [P[2], P[3]]]) g.line(sg(a, d), C.wire, 7); for (const q of [lead(1, ya), lead(-1, yb)]) for (let i = 1; i < q.length; i++) g.line(sg(q[i - 1], q[i]), C.wire, 4);
  /* rings: two whole ones (AC) or one cut in two (commutator) */
  const ring = (a0, a1, y, col) => { const n = Math.max(3, Math.round((a1 - a0) / 0.35)); for (let i = 0; i < n; i++) { const u = a0 + (a1 - a0) * i / n, v = a0 + (a1 - a0) * (i + 1) / n; g.poly([[R0 * Math.cos(u), y, R0 * Math.sin(u)], [R0 * Math.cos(v), y, R0 * Math.sin(v)], [R0 * Math.cos(v), y - 0.3, R0 * Math.sin(v)], [R0 * Math.cos(u), y - 0.3, R0 * Math.sin(u)]], mnShade(col, 0.75 + 0.3 * Math.abs(Math.sin((u + v) / 2))), 'rgba(40,30,10,0.35)'); } }, g0 = '#D9A441', g1 = '#C98A45', a = Math.atan2(s[1], s[0]);
  if (o.slip) { ring(0, 6.2832, ry + 0.15, g0); ring(0, 6.2832, ry - 0.27, g1); } else { ring(a - 1.42, a + 1.42, ry + 0.15, g0); ring(a + Math.PI - 1.42, a + Math.PI + 1.42, ry + 0.15, g1); }
  const br = (x, y) => mnBox(g, [Math.min(x, x + 0.22 * mnStep(x)), y - 0.24, -0.13], [Math.max(x, x + 0.22 * mnStep(x)), y - 0.06, 0.13], C.dk ? '#9AA6B6' : '#4A5464', 1); br(-0.32, ry + 0.15); br(0.32, o.slip ? ry - 0.27 : ry + 0.15);
  return { P, at, L: g.P(-0.45, ry, 0), Rr: g.P(0.45, o.slip ? ry - 0.42 : ry, 0), l, b, s };
}
/* arrows and dots of the current in the coil: positive current goes towards us on the side +s (see step) */
function mnCoilNow(c, r, C, P3, q, I, moved) {
  const e = Math.sign(I) || 0; if (!e) return; const f = (a) => { const z = P3(a[0], a[1], a[2]); return [z[0], z[1]]; }, path = [q.P[3], q.P[2], q.P[1], q.P[0]].map(f); mnFlow(c, path, moved, 34, C, 3.6);
  for (const [n, z] of [[1, 1], [-1, -1]]) { const a = f(q.at(n, 0.55 * z * e)), d = f(q.at(n, -0.55 * z * e)); mnA(c, a[0], a[1], d[0], d[1], C.card, 7); mnA(c, a[0], a[1], d[0], d[1], C.I, 4); }
}
/* the drag of a coil by the finger: the angle that brings the side nearest to the finger under it */
function mnCoilGrab(r, P3, x, y, near) {
  let best = null; const lim = near == null ? 1e9 : near; for (let i = -40; i <= 40; i++) { const th = r.th + i * Math.PI / 40, e = r.gs || 1, q = P3(-e * Math.sin(th) * 1.05, r.gy || 0, e * Math.cos(th) * 1.05), d = Math.hypot(q[0] - x, q[1] - y) + Math.abs(i) * 0.25; if (d < lim && (!best || d < best[0])) best = [d, th]; } return best ? best[1] : r.th;
}
const mnCoilHot = (r, P3, x, y) => { for (const e of [1, -1]) for (const Y of [-0.9, -0.45, 0, 0.45, 0.9]) { const q = P3(-e * Math.sin(r.th) * 1.05, Y, e * Math.cos(r.th) * 1.05); if (Math.hypot(q[0] - x, q[1] - y) < 24) { r.gs = e; r.gy = Y; return true; } } return false; };
const mnBatt = (c, x, y, C, V) => { const s = V < 0 ? -1 : 1; mnL(c, [[x - 7 * s, y - 17], [x - 7 * s, y + 17]], C.ink, 3); mnL(c, [[x + 7 * s, y - 9], [x + 7 * s, y + 9]], C.ink, 6); mnT(c, '+', x - 20 * s, y - 15, 19, C.N, { b: 1, al: 'center' }); mnT(c, '−', x + 21 * s, y - 15, 19, C.S, { b: 1, al: 'center' }); };

Object.assign(MGK, {
  /* ---- the force on a wire ---- */
  wire: {
    h: 400, three: 1, p: Object.assign({ I: [4, -10, 10, 0.5, 'กระแส I', 'A'], B: [0.2, 0.02, 0.5, 0.02, 'สนามแม่เหล็ก B', 'T', 'สนาม B'], flip: [0, 0, 1], L: [0.05, 0.01, 0.1, 0.01, 'ความยาวลวดในสนาม L', 'm'], m: [10, 2, 50, 1, 'มวลของลวด', 'g'] }, MG_CAMP, { yaw: [-0.62, -6.3, 6.3], pitch: [0.2, -1.5, 1.5] }), tog: { flip: 'กลับขั้ว' }, main: ['I', 'B', 'flip'], more: ['L', 'm'], runs: 1,
    F: (p) => p.I * p.B * p.L * (p.flip ? -1 : 1),
    /* the wire hangs from two leads 1.9 long: a pendulum pushed sideways by F */
    step(r, dt) { const p = r.p, F = this.F(p), M = p.m / 1000, l = 0.12; if (r.a == null) { r.a = Math.atan2(F, M * 9.8); r.w = 0; } for (let i = 0; i < 4; i++) { r.w += ((F * Math.cos(r.a) - M * 9.8 * Math.sin(r.a)) / (M * l) - 2.2 * r.w) * dt / 4; r.a = mnClamp(r.a + r.w * dt / 4, -1.35, 1.35); } if (r.run) r.s = (r.s || 0) + dt * p.I * 9; return Math.abs(r.w) > 0.01 || (r.run && !!p.I); },
    P3: (r) => mnCam(r.p, 640, 412, 2.45, 0.3),
    draw(c, w, h, r, C) {
      const p = r.p, F = this.F(p), P = this.P3(r), g = new G3(P), a = r.a == null ? Math.atan2(F, p.m / 1000 * 9.8) : r.a, l = 1.95, zt = 2.05, x = l * Math.sin(a), z = zt - l * Math.cos(a), up = p.flip ? -1 : 1;
      mnBox(g, [-0.95, -0.95, -1.55], [0.95, 0.95, -0.85], up > 0 ? C.N : C.S, 3); mnBox(g, [-0.95, -0.95, 0.95], [0.95, 0.95, 1.65], up > 0 ? C.S : C.N, 3);
      for (const X of [-0.6, 0, 0.6]) for (const Y of [-0.6, 0.6]) g.arrow([X, Y, up > 0 ? -0.82 : 0.92], [X, Y, up > 0 ? 0.9 : -0.8], C.dk ? '#7FA2EE' : '#7D98E0', 1.8);
      const W0 = [], N = 14; for (let i = 0; i <= N; i++) W0.push([x, -1.7 + 3.4 * i / N, z]);
      g.line([[-0.5, -1.7, zt], [0.5, -1.7, zt]], C.iron2, 6); g.line([[-0.5, 1.7, zt], [0.5, 1.7, zt]], C.iron2, 6); g.line([[0, -1.7, zt], W0[0]], C.wire, 3); g.line([[0, 1.7, zt], W0[N]], C.wire, 3); g.line(W0, C.wire, 8); g.draw(c);
      const f = (q) => { const t = P(q[0], q[1], q[2]); return [t[0], t[1]]; }, lab = (t, q, col, s) => { const o = f(q); mnT(c, t, o[0], o[1], s, col, { b: 1, al: 'center' }); }; if (p.pitch < 1.1) { lab(up > 0 ? 'N' : 'S', [0, -0.95, -1.2], '#FFFFFF', 28); lab(up > 0 ? 'S' : 'N', [0, -0.95, 1.3], '#FFFFFF', 28); }
      { const o = f([-0.6, -0.6, 0.35]); mnV(c, 'B', o[0] - 18, o[1], C.line, 22, C.card); }
      if (p.I) {
        const e = Math.sign(p.I), li = [[x, -1.7, z], [x, 1.7, z]].map(f); mnFlow(c, li, r.s || 0, 30, C, 3.6); const A1 = f([x, e > 0 ? -1.66 : -1.02, z]), B = f([x, e > 0 ? -1.02 : -1.66, z]); mnA(c, A1[0], A1[1], B[0], B[1], C.card, 8); mnA(c, A1[0], A1[1], B[0], B[1], C.I, 4.6); mnT(c, 'I', (A1[0] + B[0]) / 2 + 4, (A1[1] + B[1]) / 2 + 24, 23, C.I, { i: 1, b: 1, al: 'center', halo: C.card });
        const o = f([x, 0, z]), d = mnClamp(0.75 + Math.abs(F) * 5, 0.75, 1.7) * Math.sign(F), t = f([x + d, 0, z]); mnA(c, o[0], o[1], t[0], t[1], C.card, 10); mnA(c, o[0], o[1], t[0], t[1], C.F, 6); const k = f([x + d + 0.26 * Math.sign(F), 0, z]); mnV(c, 'F', k[0], k[1], C.F, 25, C.card);
      }
      mnVal(c, [['F = BIL', mnN(Math.abs(F), 'N'), C.F]], 18, 24, C);
    }
  },
  /* ---- the DC motor ---- */
  motor: {
    h: 420, three: 1, p: Object.assign({ V: [6, -12, 12, 0.5, 'ความต่างศักย์ V', 'V', 'V ของแบตเตอรี่'], B: [0.3, 0.05, 0.6, 0.05, 'สนามแม่เหล็ก B', 'T', 'สนาม B'], N: [50, 10, 200, 10, 'จำนวนรอบ N', 'รอบ', 'รอบ N'], R: [4, 1, 20, 0.5, 'ความต้านทาน R', 'Ω'], ld: [0.005, 0, 0.1, 0.005, 'ทอร์กของโหลด', 'N·m'] }, MG_CAMP), tog: {}, main: ['V', 'B'], more: ['N', 'R', 'ld'], runs: 1, A: 25e-4, slow: 0.05,
    init(r) { r.th = 1.05; r.w = 0; r.i = 0; r.tq = 0; r.wa = 0; r.ia = 0; r.ta = 0; },
    /* positive along the turning (n from +x to +z). The commutator turns the current round when the normal passes B, so
       the torque N B A I |sin θ| always has the sign of the voltage; the coil itself makes a back emf N B A ω |sin θ| */
    step(r, dt) {
      const p = r.p, k = p.N * p.B * this.A, J = 6e-5; if (r.th == null) this.init(r); if (r.held) { const t0 = r.th; r.th = mnCoilGrab(r, this.P3(r), r.mx, r.my); r.w = dt > 0 ? (r.th - t0) / dt / this.slow * 0.4 : 0; r.i = p.V / p.R; return true; } if (!r.run) return false;
      const n = 40, h = dt * this.slow / n; let q = 0; for (let i = 0; i < n; i++) { const s = Math.abs(Math.sin(r.th)); r.i = (p.V - k * r.w * s) / p.R; r.tq = k * r.i * s; const fl = p.ld + 1e-3, fr = fl * Math.tanh(r.w * 2) + 1e-5 * r.w; r.w += (r.tq - fr) / J * h; /* stopped where the brushes change over: a real one has more coils, so it is helped past */ if (Math.abs(r.w) < 1.5 && Math.abs(r.tq) < fl * 1.1 && k * Math.abs(p.V) / p.R > fl * 1.4) r.th += 0.002 * mnStep(p.V); r.th += r.w * h; q += r.w; } { const z = 1 - Math.exp(-dt / 0.5); r.wa += (r.w - r.wa) * z; r.ia += (Math.abs(r.i) - r.ia) * z; r.ta += (Math.abs(r.tq) - r.ta) * z; } r.s = (r.s || 0) + mnClamp(r.i * p.R / 6, -2, 2) * dt * 60; return true;
    },
    P3: (r) => mnCam(r.p, 640, 372, 2.75, -0.05),
    draw(c, w, h, r, C) {
      const p = r.p; if (r.th == null) this.init(r); const P = this.P3(r), g = new G3(P), q = mnCoil3(g, r, C, w, {}); g.draw(c); const f = (a) => { const z = P(a[0], a[1], a[2]); return [z[0], z[1]]; };
      const y = 394, L = f([-0.5, -1.7, 0]), R = f([0.5, -1.7, 0]), bx = (L[0] + R[0]) / 2; mnL(c, [L, [L[0] - 26, L[1] + 14], [L[0] - 26, y], [bx - 8, y]], C.wire, 3); mnL(c, [R, [R[0] + 26, R[1] + 14], [R[0] + 26, y], [bx + 8, y]], C.wire, 3); mnBatt(c, bx, y, C, p.V || 1);
      { const n = f([-2.15, -1.15, 0]), s = f([2.15, -1.15, 0]); mnT(c, 'N', n[0], n[1], 30, '#FFFFFF', { b: 1, al: 'center' }); mnT(c, 'S', s[0], s[1], 30, '#FFFFFF', { b: 1, al: 'center' }); const b = f([-1.3, 0.75, 0.95]); mnV(c, 'B', b[0], b[1], C.line, 21, C.card); }
      /* the current of the coil about its normal: the commutator makes it minus the sign of sin θ, so that it pushes on */
      const sg = -mnStep(Math.sin(r.th)), I = (r.run || r.i ? r.i : p.V / p.R) * sg; if (p.V) mnCoilNow(c, r, C, P, q, I, (r.s || 0) * sg);
      const F = Math.abs(I) * p.B * 0.05 * p.N, fl = mnClamp(0.55 + F * 0.35, 0.55, 1.25); if (Math.abs(I) > 1e-3) for (const e of [1, -1]) { const o = q.at(e, 0.1), d = Math.sign(I) * e * fl, a = f(o), b = f([o[0], o[1], o[2] + d]), t = f([o[0], o[1], o[2] + d + 0.2 * Math.sign(d)]); mnA(c, a[0], a[1], b[0], b[1], C.card, 10); mnA(c, a[0], a[1], b[0], b[1], C.F, 5.6); mnV(c, 'F', t[0], t[1], C.F, 23, C.card); }
      mnVal(c, [['ทอร์กเฉลี่ย', mnN(r.ta || 0, 'N·m'), C.F], ['อัตราเร็ว', Math.round(Math.abs(r.wa || 0) * 60 / 6.2832) + '\u00A0รอบต่อนาที']], 18, 24, C); mnVal(c, [['กระแสเฉลี่ย', mnN(r.ia || 0, 'A'), C.I]], w - 18, 24, C, 'right'); mnT(c, 'ภาพช้าลง 20 เท่า', w - 18, h - 18, 14.5, C.soft, { al: 'right', halo: C.card });
    },
    hot(r, x, y) { return r.th != null && mnCoilHot(r, this.P3(r), x, y) ? { k: 'c' } : null; }, drag(r, q, x, y) { r.mx = x; r.my = y; }
  },
  /* ---- generators ---- */
  gen: {
    h: 440, three: 1, p: Object.assign({ n: [0.5, 0.1, 2, 0.1, 'หมุน', 'รอบต่อวินาที'], dc: [0, 0, 1], B: [0.2, 0.05, 1, 0.05, 'สนามแม่เหล็ก B', 'T', 'สนาม B'], N: [100, 10, 500, 10, 'จำนวนรอบ N', 'รอบ', 'รอบ N'], A: [100, 10, 400, 10, 'พื้นที่ขดลวด', 'cm²'] }, MG_CAMP), tog: { dc: 'กระแสตรง' }, main: ['n', 'dc'], more: ['B', 'N', 'A'], runs: 1, fresh: ['dc', 'B', 'N', 'A'],
    k: (p) => p.N * p.B * p.A * 1e-4,
    init(r) { r.th = 0.7; r.t = 0; r.h = []; r.e = 0; r.w = 0; r.fm = r.p.B * r.p.A * 1e-4 * 1.25; r.em = Math.max(this.k(r.p) * 6.2832 * r.p.n * 1.2, 1e-6); },
    step(r, dt) {
      const p = r.p; if (r.th == null) this.init(r); const t0 = r.th;
      if (r.held) { const to = mnCoilGrab(r, this.P3(r), r.mx, r.my); r.th += (to - r.th) * (1 - Math.exp(-dt / 0.05)); } else if (r.run) r.th += 2 * Math.PI * p.n * dt;
      /* Φ = B A cos θ, ε = -N dΦ/dt; the split ring turns the other half over */
      const f0 = p.B * p.A * 1e-4 * Math.cos(t0), f = p.B * p.A * 1e-4 * Math.cos(r.th); let e = dt > 0 ? -p.N * (f - f0) / dt : 0; r.w = dt > 0 ? (r.th - t0) / dt : 0; r.ec = e; if (p.dc) e *= mnStep(Math.sin((t0 + r.th) / 2)); r.e = e;
      r.em = Math.max(r.em, Math.abs(e) * 1.1); r.t += dt; r.h.push([r.t, f, e]); if (r.h.length > 520) r.h.shift(); r.s = (r.s || 0) + mnClamp(r.ec / r.em, -1, 1) * dt * 80; r.idle = Math.abs(r.w) < 1e-3 ? (r.idle || 0) + dt : 0; return r.idle < 0.6 || r.held;
    },
    P3: (r) => mnCam(r.p, 640, 300, 2.7, -0.05),
    draw(c, w, h, r, C) {
      const p = r.p; if (r.th == null) this.init(r); const P = this.P3(r), g = new G3(P), q = mnCoil3(g, r, C, w, { slip: !p.dc }); g.draw(c); const f = (a) => { const z = P(a[0], a[1], a[2]); return [z[0], z[1]]; };
      { const n = f([-2.15, -1.15, 0]), s = f([2.15, -1.15, 0]); mnT(c, 'N', n[0], n[1], 27, '#FFFFFF', { b: 1, al: 'center' }); mnT(c, 'S', s[0], s[1], 27, '#FFFFFF', { b: 1, al: 'center' }); const b = f([-1.3, 0.75, 0.95]); mnV(c, 'B', b[0], b[1], C.line, 20, C.card); }
      const k = mnClamp((r.e || 0) / r.em, -1, 1), L = f([-0.5, -1.7, 0]), R = f([0.5, p.dc ? -1.7 : -2.1, 0]), lx = 566, ly = 236; mnL(c, [L, [L[0] - 18, L[1] + 12], [L[0] - 18, 284], [lx, 284], [lx, ly + 20]], C.wire, 3); mnL(c, [R, [R[0] + 14, R[1] + 10], [R[0] + 14, 268], [lx - 14, 268], [lx - 14, ly + 14]], C.wire, 3);
      if (Math.abs(k) > 0.03) mnCoilNow(c, r, C, P, q, r.ec, r.s || 0);
      /* the lamp: as bright as the power */
      { const b = k * k; if (b > 0.02) mnO(c, lx - 7, ly - 10, 22 + 20 * b, C.dk ? 'rgba(255,210,90,' + (0.16 + 0.34 * b).toFixed(2) + ')' : 'rgba(255,190,40,' + (0.16 + 0.4 * b).toFixed(2) + ')'); mnO(c, lx - 7, ly - 10, 21, b > 0.02 ? 'rgba(255,' + Math.round(236 - 20 * b) + ',' + Math.round(200 - 140 * b) + ',0.95)' : C.dk ? '#33404F' : '#F1F4F8', C.ink, 2); mnL(c, [[lx - 14, ly + 12], [lx - 13, ly - 6], [lx - 9, ly - 12], [lx - 5, ly - 6], [lx - 1, ly - 12], [lx, ly + 12]], C.ink, 1.8); }
      mnVal(c, [[p.dc ? 'กระแสตรง วงแหวนผ่าซีก' : 'กระแสสลับ วงแหวนลื่น', mnN(Math.abs(r.e) < 1e-12 ? 0 : r.e || 0, 'V'), C.I]], 18, 22, C); mnVal(c, [['ค่าสูงสุด NBAω', mnN(this.k(p) * 6.2832 * p.n, 'V')]], w - 18, 22, C, 'right'); mnFluxScope(c, r, C, 296, 136, 4);
    },
    hot(r, x, y) { return r.th != null && mnCoilHot(r, this.P3(r), x, y) ? { k: 'c' } : null; }, drag(r, q, x, y) { r.mx = x; r.my = y; }
  },
  /* ---- the transformer ---- */
  trans: {
    h: 440, p: { N1: [400, 50, 1000, 10, 'ขดปฐมภูมิ N₁', 'รอบ', 'N₁'], N2: [100, 50, 1000, 10, 'ขดทุติยภูมิ N₂', 'รอบ', 'N₂'], V: [220, 10, 400, 10, 'ความต่างศักย์ V₁', 'V'], R: [22, 1, 200, 1, 'ความต้านทานโหลด', 'Ω'], eff: [100, 50, 100, 1, 'ประสิทธิภาพ', '%'] }, tog: {}, main: ['N1', 'N2'], more: ['V', 'R', 'eff'], runs: 1,
    calc(p) { const V2 = p.V * p.N2 / p.N1, I2 = V2 / p.R; return { V2, I2, P2: V2 * I2, I1: V2 * I2 / (p.eff / 100) / p.V }; },
    step(r, dt) { if (r.run) r.t = (r.t || 0) + dt; return r.run; }, init(r) { r.t = 0.28; },
    draw(c, w, h, r, C) {
      const p = r.p, k = this.calc(p), om = 2 * Math.PI * 0.5, t = r.t == null ? 0.28 : r.t, ph = Math.sin(om * t), x0 = 190, x1 = 450, y0 = 56, y1 = 268, t0 = 44;
      mnR(c, x0, y0, x1 - x0, y1 - y0, 8, C.iron, C.iron2, 1.8); mnR(c, x0 + t0, y0 + t0, x1 - x0 - 2 * t0, y1 - y0 - 2 * t0, 5, C.card, C.iron2, 1.8);
      /* the flux in the core: arrows that grow, shrink and turn round with it (the length is the flux) */
      { const m = t0 / 2, X = (x0 + x1) / 2, Y = (y0 + y1) / 2, l = 34 * ph, col = C.dk ? '#1D3F9E' : '#1F46B4'; if (Math.abs(l) > 3) for (const [a, b, u, z] of [[X, y0 + m, 1, 0], [x1 - m, Y, 0, 1], [X, y1 - m, -1, 0], [x0 + m, Y, 0, -1]]) mnA(c, a - u * l, b - z * l, a + u * l, b + z * l, col, 4.6); mnT(c, 'Φ', X + 52, y0 + m, 22, col, { b: 1, i: 1, al: 'center' }); }
      /* turns drawn in the same proportion as N1 and N2 */
      const mx = Math.max(p.N1, p.N2), nt = (N) => Math.max(1, Math.round(13 * N / mx)), wind = (X, N, col) => { const n = nt(N), s = Math.min(13, 150 / n), a = (y0 + y1) / 2 - s * n / 2, q = []; for (let i = 0; i < n; i++) { const Y = a + s * (i + 0.5); mnL(c, [[X - 6, Y - 3], [X + t0 + 6, Y + 3]], col, 6); q.push(Y); } return [q[0] - 3, q[n - 1] + 3]; };
      const a = wind(x0, p.N1, C.dk ? '#7FA8FF' : '#3E63D0'), b = wind(x1 - t0, p.N2, C.I);
      mnL(c, [[x0 - 6, a[0]], [84, a[0]], [84, 138]], C.ink, 2.6); mnL(c, [[x0 - 6, a[1]], [84, a[1]], [84, 186]], C.ink, 2.6); mnO(c, 84, 162, 24, C.card, C.ink, 2.4); { const q = []; for (let i = 0; i <= 20; i++) q.push([70 + 28 * i / 20, 162 - 8 * Math.sin(i / 20 * 6.283)]); mnL(c, q, C.ink, 2.4); }
      mnL(c, [[x1 + 6, b[0]], [506, b[0]], [506, 104], [556, 104], [556, 120]], C.ink, 2.6); mnL(c, [[x1 + 6, b[1]], [506, b[1]], [506, 220], [556, 220], [556, 204]], C.ink, 2.6); mnRes(c, 556, 118, 556, 206, C.ink);
      mnFlow(c, [[x0 - 6, a[0]], [84, a[0]]], 200 - 20 * ph, 26, C, 3.4); mnFlow(c, [[506, 104], [556, 104]], 200 + 20 * ph, 26, C, 3.4);
      mnT(c, 'N₁ = ' + Math.round(p.N1) + ' รอบ', x0 + 8, 34, 18, C.dk ? '#7FA8FF' : '#3E63D0', { b: 1, al: 'right', halo: C.card }); mnT(c, 'N₂ = ' + Math.round(p.N2) + ' รอบ', x1 - 8, 34, 18, C.I, { b: 1, halo: C.card });
      const bl = C.dk ? '#7FA8FF' : '#3E63D0'; mnT(c, 'V₁ = ' + mnN(p.V, 'V'), 14, 264, 20, bl, { b: 1, halo: C.card }); mnT(c, 'I₁ = ' + mnN(k.I1, 'A'), 14, 288, 20, bl, { b: 1, halo: C.card }); mnT(c, 'V₂ = ' + mnN(k.V2, 'V'), w - 14, 264, 20, C.I, { b: 1, al: 'right', halo: C.card }); mnT(c, 'I₂ = ' + mnN(k.I2, 'A'), w - 14, 288, 20, C.I, { b: 1, al: 'right', halo: C.card });
      mnT(c, p.N2 > p.N1 ? 'หม้อแปลงขึ้น' : p.N2 < p.N1 ? 'หม้อแปลงลง' : 'ความต่างศักย์เท่าเดิม', 320, 148, 18, C.ink, { b: 1, al: 'center', halo: C.card }); mnT(c, 'กำลังออก ' + mnN(k.P2, 'W'), 320, 176, 16.5, C.soft, { al: 'center', halo: C.card });
      const H = [], T = 4; for (let i = 0; i <= 90; i++) { const q = t - T + T * i / 90; H.push([q, p.V * Math.cos(om * q), k.V2 * Math.cos(om * q)]); } const M = Math.max(p.V, k.V2); mnScope(c, 24, 306, 592, 124, T, H, [['V₁', 'V', bl, M], ['V₂', 'V', C.I, M]], C, { t1: t }); mnT(c, 'V₁', 34, 320, 18, bl, { b: 1, halo: C.card }); mnT(c, 'V₂', 64, 320, 18, C.I, { b: 1, halo: C.card }); mnT(c, 'ภาพช้ากว่าไฟบ้านจริง', 320, 288, 14.5, C.soft, { al: 'center', halo: C.card });
    },
    hot(r, x, y) { if (y < 60 || y > 262) return null; return Math.abs(x - 212) < 40 ? { k: 'N1', y, v: r.p.N1 } : Math.abs(x - 428) < 40 ? { k: 'N2', y, v: r.p.N2 } : null; },
    drag(r, q, x, y) { r.p[q.k] = mnClamp(Math.round((q.v + (q.y - y) * 4) / 10) * 10, 50, 1000); }
  },
  /* ---- the magnetic circuit ---- */
  mc: {
    h: 430, p: { I: [1, 0, 5, 0.1, 'กระแส I', 'A'], g: [1, 0, 5, 0.1, 'ช่องอากาศ', 'mm'], par: [0, 0, 1], N: [500, 50, 1000, 10, 'จำนวนรอบ N', 'รอบ', 'รอบ N'], mu: [2000, 200, 8000, 100, 'สภาพให้ซึมผ่านได้สัมพัทธ์', 'เท่า'], l: [40, 10, 100, 1, 'ความยาวเฉลี่ยของแกน', 'cm'], A: [4, 1, 20, 0.5, 'พื้นที่หน้าตัด', 'cm²'] }, tog: { par: 'ทางขนาน' }, main: ['I', 'g', 'par'], more: ['N', 'mu', 'l', 'A'],
    calc: (p) => mnCircuit({ N: p.N, I: p.I, l: p.l / 100, g: p.g / 1000, A: p.A * 1e-4, mu: p.mu, par: !!p.par }), step: () => false,
    gy: (p) => mnClamp(p.g * 9, 0, 60),
    draw(c, w, h, r, C) {
      const p = r.p, k = this.calc(p), t0 = 44, x0 = 74, x1 = p.par ? 356 : 336, y0 = 48, y1 = 258, G = p.g > 0 ? Math.max(4, this.gy(p)) : 0, my = (y0 + y1) / 2, xm = (x0 + x1) / 2;
      mnR(c, x0, y0, x1 - x0, y1 - y0, 8, C.iron, C.iron2, 1.8); if (p.par) { const a = xm - t0 / 2; mnR(c, x0 + t0, y0 + t0, a - x0 - t0, y1 - y0 - 2 * t0, 4, C.card, C.iron2, 1.8); mnR(c, a + t0, y0 + t0, x1 - a - 2 * t0, y1 - y0 - 2 * t0, 4, C.card, C.iron2, 1.8); } else mnR(c, x0 + t0, y0 + t0, x1 - x0 - 2 * t0, y1 - y0 - 2 * t0, 4, C.card, C.iron2, 1.8);
      if (G) for (const e of p.par ? [x1, xm + t0 / 2] : [x1]) { mnR(c, e - t0 - 1.5, my - G / 2, t0 + 3, G, 0, C.card); mnL(c, [[e - t0, my - G / 2], [e, my - G / 2]], C.iron2, 1.8); mnL(c, [[e - t0, my + G / 2], [e, my + G / 2]], C.iron2, 1.8); }
      /* flux lines: as many as the flux, closed, wider in the gap; with two ways the shares follow the fluxes */
      const col = C.dk ? '#1D3F9E' : '#1F46B4', n = k.f > 0 ? mnClamp(Math.round(1 + 5 * Math.pow(k.B / 1.5, 0.6)), 1, 6) : 0, n3 = p.par ? Math.round(n * k.f3 / k.f) : 0;
      for (let i = 0; i < n; i++) {
        const o = t0 * (i + 0.5) / n, mid = i >= n - n3, X = mid ? xm - t0 / 2 + t0 * (n - i - 0.5) / Math.max(n3, 1) : x1 - t0 * (i + 0.5) / Math.max(n - n3, 1), L = [[x0 + o, y1 - o], [x0 + o, y0 + o], [X, y0 + o]]; if (G) { const b = (X - (mid ? xm : x1 - t0 / 2)) * 0.45; L.push([X, my - G / 2], [X + b * 0.8, my - G / 5], [X + b, my], [X + b * 0.8, my + G / 5], [X, my + G / 2]); } L.push([X, y1 - o]); mnL(c, L, col, 2, { shut: 1 });
        mnHead(c, (x0 + t0 + (mid ? xm - t0 / 2 : p.par ? xm - t0 / 2 : x1 - t0)) / 2, y0 + o, 0, 6.5, col); mnHead(c, X, y1 - t0 - 12, Math.PI / 2, 6.5, col);
      }
      /* the coil: with the current up the near side the flux goes up in it (right hand) */
      const nt = 9, cy = my - 52; for (let i = 0; i < nt; i++) { const Y = cy + i * 13; mnL(c, [[x0 - 7, Y + 3], [x0 + t0 + 7, Y - 3]], C.wire, 6); if (p.I && i % 2 === 0) mnHead(c, x0 + t0 / 2 + 3, Y, -0.1, 7.5, C.card); } mnL(c, [[x0 - 7, cy + 3], [30, cy + 3]], C.wire, 3); mnL(c, [[x0 - 7, cy + 107], [30, cy + 107]], C.wire, 3); if (p.I) { mnA(c, 30, cy + 3, 58, cy + 3, C.I, 3.4); mnT(c, 'I', 40, cy - 16, 20, C.I, { b: 1, i: 1, halo: C.card }); }
      mnT(c, 'NI = ' + mnN(k.F, 'A'), 18, 24, 19, C.I, { b: 1, halo: C.card }); if (G) mnT(c, mnN(p.g / 1000, 'm'), x1 - t0 - 10, my, 16.5, C.ink, { al: 'right', halo: C.card });
      /* the electrical twin: NI drives Φ through reluctances as a cell drives a current through resistors */
      const a0 = 440, a1 = 596, b0 = 74, b1 = 232, am = 518, bm = (b0 + b1) / 2; mnL(c, [[a0, bm - 7], [a0, b0], [a0 + (p.par ? 8 : 34), b0]], C.ink, 2.4); mnL(c, [[a0, bm + 7], [a0, b1], [a1, b1], [a1, p.g > 0 && !p.par ? bm + 62 : b0]], C.ink, 2.4);
      mnL(c, [[a0 - 17, bm - 7], [a0 + 17, bm - 7]], C.ink, 2.6); mnL(c, [[a0 - 9, bm + 7], [a0 + 9, bm + 7]], C.ink, 5); mnT(c, 'NI', a0 - 30, bm, 19, C.I, { b: 1, al: 'center', halo: C.card }); const RR = (t, x, y, al) => mnT(c, t, x, y, 16.5, C.ink, { b: 1, al: al || 'center', halo: C.card });
      if (p.par) { mnRes(c, a0 + 8, b0, am - 4, b0, C.ink); RR('ℛ₁', (a0 + am) / 2 + 2, b0 - 20); mnL(c, [[am - 4, b0], [am + 6, b0]], C.ink, 2.4); mnRes(c, am, b0, am, b1, C.ink); RR('ℛ₃', am - 24, bm + 28); mnRes(c, am + 6, b0, a1, b0, C.ink); RR('ℛ₂', (am + a1) / 2 + 3, b0 - 20); mnO(c, am, b0, 4, C.ink); mnO(c, am, b1, 4, C.ink); } else { mnRes(c, a0 + 34, b0, a1 - 30, b0, C.ink); mnL(c, [[a1 - 30, b0], [a1, b0]], C.ink, 2.4); RR('ℛ เหล็ก', am, b0 - 20); }
      if (p.g > 0 && !p.par) { mnL(c, [[a1, b0], [a1, bm - 40]], C.ink, 2.4); mnRes(c, a1, bm - 44, a1, bm + 62, C.ink); RR('ℛ อากาศ', a1 - 16, bm - 22, 'right'); } if (k.f > 0) { mnA(c, a1 - 24, b1 + 15, a0 + 40, b1 + 15, C.line, 3); mnT(c, 'Φ', a0 + 22, b1 + 15, 22, C.line, { b: 1, i: 1, al: 'center', halo: C.card }); }
      const u = 'A/Wb', V = p.par ? [['ฟลักซ์ผ่านขดลวด Φ', mnN(k.f, 'Wb'), C.line], ['B ขากลาง', mnN(k.f3 / (p.A * 1e-4), 'T'), C.line], ['B ขาขวา', mnN(k.Bg, 'T'), C.line]] : [['ฟลักซ์ Φ', mnN(k.f, 'Wb'), C.line], ['B ในเหล็กและช่องอากาศ', mnN(k.B, 'T'), C.line], ['NI ที่ตกในช่องอากาศ', Math.round(k.F ? 100 * k.Ug / k.F : 0) + '%']]; V.forEach((q, i) => mnVal(c, [q], 18 + i * 212, 292, C));
      const R = p.par ? [['ℛ₁ ขาซ้าย', mnN(k.Rc, u)], ['ℛ₃ ขากลาง', mnN(k.Rm, u)], ['ℛ₂ ขาขวา', mnN(k.Rb, u)]] : [['ℛ เหล็ก = l/μA', mnN(k.Rc, u)], ['ℛ อากาศ = g/μ₀A', mnN(k.Rg, u)], ['ℛ รวม', mnN(k.R, u)]]; R.forEach((q, i) => mnVal(c, [q], 18 + i * 212, 344, C)); if (Math.max(k.B, k.f3 / (p.A * 1e-4)) > 1.6) mnT(c, 'เกิน 1.6 T เหล็กจริงเริ่มอิ่มตัว ฟลักซ์จริงน้อยกว่านี้', 18, 412, 16.5, C.N, { b: 1, halo: C.card }); else mnT(c, 'ไม่คิดฟลักซ์รั่วและการบานที่ช่องอากาศ', 18, 412, 14.5, C.soft, { halo: C.card });
    },
    hot(r, x, y) { const p = r.p, x1 = p.par ? 356 : 336, d = y - 153; return x > x1 - 60 && x < x1 + 40 && Math.abs(d) < this.gy(p) / 2 + 30 ? { k: 'g', y, v: p.g, s: d < 0 ? -1 : 1 } : null; }, drag(r, q, x, y) { r.p.g = mnClamp(Math.round((q.v + (y - q.y) * q.s / 9) * 10) / 10, 0, 5); }
  }
});

/* ===== 4. the box on the page ===== */
const MGR = new Map(); let mnRaf = 0, mnLast = 0;
/* the numbers of a kind, complete and sensible, whatever came with the item (a problem may give more than a slider offers) */
function mnClean(m) {
  const k = m && MGK[m.k] ? m.k : null; if (!k) return null; const K = MGK[k], p = {}, q = (m && m.p) || {};
  for (const i in K.p) { const d = K.p[i]; let v = Number(q[i]); if (q[i] == null || !isFinite(v)) v = d[0]; if (K.tog[i] || (d[1] === 0 && d[2] === 1 && !d[4])) v = v ? 1 : 0; else if (d[4]) v = mnClamp(v, d[1] < 0 ? -1e4 * d[2] : d[1] === 0 ? 0 : d[1] / 1e4, d[2] * 1e4); else v = mnClamp(v, d[1], d[2]); p[i] = Number(v.toPrecision(6)); }
  if (k === 'sol') p.N = Math.round(p.N); const o = { v: 1, k, p }; if (m.run === 0 || m.run === 1) o.run = m.run;
  /* u: written by the drawing and read by nobody (task 9.20): no number for it, nor any that follows from it */
  const u = (Array.isArray(m.u) ? m.u : []).filter((i, z, A) => typeof i === 'string' && Object.prototype.hasOwnProperty.call(K.p, i) && K.p[i][4] && A.indexOf(i) === z).slice(0, 6); if (u.length) o.u = u; return o;
}
const mnPaper = () => { const pg = S.page && S.page.paper, dk = pg === 'board' || darkBg(curBg()); return mnCol(!!dk, pg === 'board' ? '#24352E' : pg === 'art' ? '#FBF8F1' : (PAPER_BG.find((x) => x[0] === curBg()) || PAPER_BG[0])[1]); };
function mnPaint(c, r, C, card) { const K = MGK[r.k]; if (card) { c.globalAlpha = 0.93; mnR(c, 0, 0, MG_W, K.h, 14, C.card); c.globalAlpha = 1; } mnMute = !!(r.u && r.u.length); try { K.draw(c, MG_W, K.h, r, C); } finally { mnMute = false; } }
/* the still picture kept with the item: what older versions, other screens, thumbnails and files show */
function mnStill(m, C, r0, card) {
  const r = Object.assign({ k: m.k, p: Object.assign({}, m.p), u: m.u, run: false }, r0 ? { th: r0.th, x: r0.x, a: r0.a, t: r0.t } : {}), K = MGK[m.k];
  if (!r0 || !r0.still) mnPose(r, m); const c = new MgSvg(); mnPaint(c, r, C, card !== false); return cleanSvg(c.svg(MG_W, K.h));
}
/* a telling moment of a kind that moves, for a picture that does not */
function mnPose(r) {
  const K = MGK[r.k], p = r.p; if (r.k === 'ind') { K.init(r); r.x = -8; r.f = K.phi(p, -8); r.run = true; for (let i = 0; i < 82; i++) K.step(r, 0.02); r.run = false; } else if (r.k === 'rail') { K.init(r); r.x = 0.1; r.f = K.phi(p, 0.1); r.run = true; for (let i = 0; i < 46; i++) K.step(r, 0.02); r.run = false; }
  else if (r.k === 'gen') { K.init(r); r.th = 0; r.run = true; const n = 130; for (let i = 0; i < n; i++) K.step(r, 1.2 / p.n / n); r.run = false; } else if (r.k === 'motor') { K.init(r); r.run = true; for (let i = 0; i < 60; i++) K.step(r, 0.05); r.th = 1.05; K.step(r, 1e-6); r.th = 1.05; r.run = false; } else if (K.init) K.init(r);
}
const mnMine = (it) => !S.present && !S.show && !(typeof pageLock === 'function' && pageLock()) && !(it.by === 'teacher' && isStudentSide()) && !(typeof zoPin === 'function' && zoPin(it));
const mnRe = (it) => { it.svg = mnStill(mnClean(it.mag), mnPaper(), null, it.fr !== 0); };
function mnItem(m, C, r, card) { const K = MGK[m.k], t = MG_LIST_NAME(m), L = []; for (const i of K.main.concat(K.more)) if (K.p[i][4] && !(m.u && m.u.includes(i))) L.push(K.p[i][4] + ' ' + fmtNum(m.p[i]) + ' ' + K.p[i][5]); return { mag: m, svg: mnStill(m, C, r, card), ar: Math.round(K.h / MG_W * 1000) / 1000, tfit: 1, alt: t + ': ' + L.join(', ') }; }
function MG_LIST_NAME(m) { const L = MAG_LIST.filter((x) => (x[4] ? x[4].k : x[0]) === m.k), one = m.k === 'sol' && Math.round(m.p.N) === 1; return ((L.length > 1 ? L.find((x) => !!x[4] === one) : L[0]) || ['', 'แม่เหล็ก'])[1]; }
/* a change is kept as one step of undo; the element on the page stays (its slider keeps the focus) */
function mnKeep(r, quiet) {
  const it = findItem(r.id); if (!it || !mnMine(it)) return; const m = mnClean({ k: r.k, p: r.p, u: r.u, run: r.run ? 1 : MGK[r.k].runs ? 0 : undefined });
  if (quiet) { it.mag = m; r.saved = JSON.stringify(m.p); mnSig(it); savePage(); return; }
  if (JSON.stringify(m.p) === r.saved && JSON.stringify(m.u) === JSON.stringify(mnClean(it.mag).u)) return; const before = clone(S.page.items || []), items = clone(before), x = items.find((t) => t.id === r.id); Object.assign(x, mnItem(m, mnPaper(), null, x.fr !== 0)); r.saved = JSON.stringify(m.p); mnSig(x); setItems(items, before);
}
function mnSig(it) { const d = itemsEl.querySelector('.item[data-id="' + it.id + '"]'); if (d) d._sig = JSON.stringify(Object.assign({}, it, { x: 0, y: 0, w: 0 })); }
function mnDraw(r) {
  const cv = r.cv; if (!cv) return; const K = MGK[r.k], w = cv.clientWidth || r.bw || MG_W, sc = Math.max(0.1, (S.base || 1) * (S.zoom || 1)), dpr = Math.min(4, (window.devicePixelRatio || 1) * Math.max(1, sc), Math.sqrt(2.2e6 / (w * w * K.h / MG_W))), W2 = Math.round(w * dpr), H2 = Math.round(w * dpr * K.h / MG_W);
  if (cv.width !== W2 || cv.height !== H2) { cv.width = W2; cv.height = H2; } const c = cv.getContext('2d'), k = W2 / MG_W; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W2, H2); c.setTransform(k, 0, 0, k, 0, 0); mnPaint(c, r, mnPaper(), r.card);
  const mk = String(Math.round(mnClamp(1 / sc, 1, 3) * 20) / 20); if (r.mk !== mk && r.el) { r.mk = mk; r.el.style.setProperty('--mk', mk); r.el.classList.toggle('mgsm', mk > 1.8); }
}
/* all of them again: the page was zoomed, or its paper changed */
function mnRedraw() { for (const r of MGR.values()) if (r.cv && r.cv.isConnected) mnDraw(r); }
function mnWake() { if (!mnRaf) { mnLast = 0; mnRaf = requestAnimationFrame(mnTick); } }
/* one step of time for one box; true while there is more to come */
function mnOne(r, dt) {
  const K = MGK[r.k]; let on = false;
  if (r.ease) { const e = r.ease; e.t = Math.min(1, e.t + dt / 0.32); const q = e.t * e.t * (3 - 2 * e.t); for (const i in e.to) r.p[i] = e.t === 1 ? e.to[i] : e.from[i] + (e.to[i] - e.from[i]) * q; if (e.t === 1) r.ease = null; on = true; }
  return K.step(r, dt) || on || !!r.held;
}
function mnTick(ts) {
  mnRaf = 0; const dt = mnLast ? Math.min(0.05, (ts - mnLast) / 1000) : 1 / 60; mnLast = ts; let any = false;
  /* writing or moving the page comes first: nothing here is worked out meanwhile */
  const wait = S.penDown > 0 || (typeof flowMoving === 'function' && flowMoving());
  for (const [id, r] of MGR) {
    if (!r.cv || !r.cv.isConnected) { if (!findItem(id)) MGR.delete(id); continue; } if (!r.on) continue; if ((wait && !r.held) || offView(r.cv)) { any = true; continue; }
    r.on = mnOne(r, dt); mnDraw(r); if (r.on) any = true;
  }
  if (any) mnRaf = requestAnimationFrame(mnTick); else mnLast = 0;
}
function mnGo(r) { r.on = true; r.idle = 0; mnWake(); }
function mnPlay(r, on) { r.run = !!on; if (r.pb) { r.pb.setAttribute('aria-label', on ? 'หยุด' : 'เล่น'); r.pb.title = on ? 'หยุด' : 'เล่น'; r.pb.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true">' + (on ? '<rect x="5" y="4" width="3.6" height="12" rx="1" fill="currentColor"/><rect x="11.4" y="4" width="3.6" height="12" rx="1" fill="currentColor"/>' : '<path d="M6 3.6l10.4 6.4L6 16.4z" fill="currentColor"/>') + '</svg>'; } mnGo(r); }
function mnCss() {
  if ($('#mnCss')) return; const s = document.createElement('style'); s.id = 'mnCss';
  s.textContent = '.item.magbox{padding:0;font-family:var(--ui);line-height:1.3}.magbox canvas{display:block;width:100%;height:auto;touch-action:none}.magbox .mgs{--k:var(--mk,1);display:flex;flex-wrap:wrap;align-items:center;gap:calc(4px*var(--k)) calc(12px*var(--k));margin-top:calc(4px*var(--k));padding:calc(4px*var(--k)) calc(8px*var(--k));border-radius:calc(14px*var(--k));background:rgba(246,248,251,0.95);color:#1B222C;font-size:calc(15.5px*var(--k))}'
    + '.darkpaper .magbox .mgs{background:rgba(24,33,45,0.92);color:#EEF1F5}.magbox .mgs button{font:600 calc(15px*var(--k))/1.2 var(--ui);min-height:calc(44px*var(--k));min-width:calc(44px*var(--k));padding:0 calc(12px*var(--k));border-radius:calc(12px*var(--k));border:1.5px solid rgba(90,105,130,0.4);background:transparent;color:inherit;cursor:pointer;touch-action:manipulation;white-space:nowrap}.magbox .mgs button[aria-pressed="true"]{background:#2F4BB8;border-color:#2F4BB8;color:#FFFFFF}'
    + '.magbox .mgs .mgp{padding:0;border-color:transparent;color:#2F4BB8}.darkpaper .magbox .mgs .mgp{color:#9DB8FF}.magbox .mgs .mgm{padding:0}.magbox .mgs .mgp svg,.magbox .mgs .mgm svg{width:calc(26px*var(--k));height:calc(26px*var(--k));display:block;margin:auto}.magbox .mgs label{display:flex;align-items:center;gap:calc(8px*var(--k));flex:1 1 calc(176px*var(--k));min-width:0;white-space:nowrap}.magbox .mgs input{flex:1 1 calc(70px*var(--k));min-width:calc(56px*var(--k));height:calc(44px*var(--k));margin:0;accent-color:#2F4BB8;touch-action:none}'
    + '.magbox .mgs output{font-weight:700;font-variant-numeric:tabular-nums;min-width:calc(52px*var(--k));text-align:right}.magbox .mgs .mgm{margin-left:auto}.magbox .mgx{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:inherit}.magbox .mgx[hidden]{display:none}.magbox .mgx label{flex-basis:calc(270px*var(--k))}'
    + '.magbox.mgsm .mgs{column-gap:calc(5px*var(--k))}.magbox.mgsm .mgs>label,.magbox.mgsm .mgx{order:2}.magbox.mgsm .mgs>label{flex-basis:100%}.magbox.mgsm .mgs:not(.mgo)>label~label{display:none}'
    + 'body.present .magbox .mgs,body.showscr .magbox .mgs{display:none}.item.magbox.froff .mgs{background:transparent}#magPick .simpick canvas{aspect-ratio:640/420}'; document.head.appendChild(s);
}
/* the live box: called for an item that has mag, in place of its still picture */
function mnBuild(d, it) {
  const m = mnClean(it.mag); if (!m) { d.innerHTML = cleanSvg(it.svg) || ''; return; } mnCss(); const K = MGK[m.k]; d.innerHTML = ''; d.classList.add('magbox', 'live', 'no-ink'); d.classList.remove('modwait'); d.style.minHeight = '';
  const js = JSON.stringify(m.p); let r = MGR.get(it.id);
  if (!r || r.k !== m.k) { r = { id: it.id, k: m.k, p: Object.assign({}, m.p), saved: js }; if (K.init) K.init(r); MGR.set(it.id, r); r.run = !!K.runs && (m.run != null ? !!m.run : true) && animOn() && !MG_LOW(); r.first = 1; }
  else if (r.saved !== js) { /* undone, or changed on the presenter's device: it moves there, it does not jump */
    const from = Object.assign({}, r.p), to = {}; let again = false; for (const i in m.p) { if (from[i] === m.p[i]) continue; if ((K.fresh || []).includes(i)) again = true; if (i === 'x') { r.go = m.p.x; r.p.x = m.p.x; } else if (K.tog[i] || !K.p[i][2] || (K.fresh || []).includes(i)) r.p[i] = m.p[i]; else to[i] = m.p[i]; } if (Object.keys(to).length) r.ease = { t: 0, from, to }; if (again) mnAgain(r); r.saved = js; if (K.runs && m.run != null && !MG_LOW()) r.run = !!m.run;
  }
  r.u = m.u; r.el = d; r.bw = it.w || 600; r.card = it.fr !== 0; r.bare = !r.card; r.mk = null; r.held = null; const cv = document.createElement('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', it.alt || MG_LIST_NAME(m)); d.appendChild(cv); r.cv = cv;
  if (!S.present && !S.show) mnStrip(d, it, r, K); mnBind(d, cv, it, r, K); if (it.still) r.run = false; mnDraw(r); if (r.first && r.run && r.pb) mnPlay(r, true); r.first = 0; if (!it.still) mnGo(r);
}
function mnAgain(r) { const K = MGK[r.k]; if (!K.init) return; const x = r.x, th = r.th, s = r.s; K.init(r); if (x != null) { r.x = x; if (K.phi) r.f = K.phi(r.p, x); } if (th != null) r.th = th; r.s = s; }
function mnStrip(d, it, r, K) {
  const s = document.createElement('div'); s.className = 'mgs no-ink' + (r.open ? ' mgo' : ''); for (const e of ['pointerdown', 'pointerup']) s.addEventListener(e, (x) => x.stopPropagation()); r.out = {};
  if (K.runs) { const b = document.createElement('button'); b.type = 'button'; b.className = 'mgp'; r.pb = b; b.onclick = () => { mnPlay(r, !r.run); mnKeep(r, true); }; s.appendChild(b); const go = r.on; mnPlay(r, r.run); r.on = go; } else r.pb = null;
  const put = (host, i) => {
    const D = K.p[i]; if (K.tog[i]) { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = i; b.textContent = K.tog[i]; b.setAttribute('aria-pressed', r.p[i] ? 'true' : 'false'); b.onclick = () => { r.p[i] = r.p[i] ? 0 : 1; b.setAttribute('aria-pressed', r.p[i] ? 'true' : 'false'); if ((K.fresh || []).includes(i)) mnAgain(r); mnGo(r); mnDraw(r); mnKeep(r); }; host.appendChild(b); return; }
    const l = document.createElement('label'), n = document.createElement('span'), g = document.createElement('input'), o = document.createElement('output'), v = r.ease && r.ease.to[i] != null ? r.ease.to[i] : r.p[i], num = (z) => fmtNum(Number(Number(z).toPrecision(4))) + '\u00A0' + D[5]; n.textContent = host === s && D[6] ? D[6] : D[4]; g.type = 'range'; g.dataset.k = i; g.min = v < D[1] ? v : D[1]; g.max = v > D[2] ? Number((v * 1.5).toPrecision(2)) : D[2]; g.step = v !== Math.round(v / D[3]) * D[3] && Math.abs(v / D[3] - Math.round(v / D[3])) > 1e-6 ? 'any' : D[3]; g.value = v; g.setAttribute('aria-label', D[4]); const no = () => !!(r.u && r.u.includes(i)); o.textContent = no() ? '?' : num(v); r.out[i] = () => { g.value = r.p[i]; o.textContent = no() ? '?' : num(r.p[i]); };
    g.oninput = () => { r.ease = null; if (no()) { r.u = r.u.filter((x) => x !== i); if (!r.u.length) { r.u = undefined; const q = s.querySelector('.mgn'); if (q) q.remove(); } } r.p[i] = +g.value; o.textContent = num(r.p[i]); if ((K.fresh || []).includes(i)) mnAgain(r); mnGo(r); }; g.onchange = () => mnKeep(r); l.append(n, g, o); host.appendChild(l);
  };
  K.main.forEach((i) => put(s, i)); const x = document.createElement('div'); x.className = 'mgx'; x.hidden = !r.open; const mb = document.createElement('button'); mb.type = 'button'; mb.className = 'mgm'; mb.setAttribute('aria-expanded', r.open ? 'true' : 'false'); mb.setAttribute('aria-label', 'ปรับค่าอื่น'); mb.title = 'ปรับค่าอื่น'; mb.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="4.5" cy="10" r="1.7" fill="currentColor"/><circle cx="10" cy="10" r="1.7" fill="currentColor"/><circle cx="15.5" cy="10" r="1.7" fill="currentColor"/></svg>'; mb.onclick = () => { r.open = !r.open; x.hidden = !r.open; s.classList.toggle('mgo', !!r.open); mb.setAttribute('aria-expanded', r.open ? 'true' : 'false'); }; s.appendChild(mb); K.more.forEach((i) => put(x, i)); if (ivOn() && mnMine(it)) { const vb = document.createElement('button'); vb.type = 'button'; vb.textContent = tr('รุ่น', 'Versions'); vb.onclick = () => ivOpen(it.id); x.appendChild(vb); } if (r.u && r.u.length) { const q = document.createElement('small'); q.className = 'mgn'; q.style.cssText = 'flex:1 1 100%'; q.textContent = 'มีค่าเขียนไว้แต่ยังไม่ได้อ่าน เลื่อนตั้งเองได้'; s.appendChild(q); } s.appendChild(x); d.appendChild(s);
}
/* the things in the picture are moved by touching them; beside them the page does what it always does */
function mnBind(d, cv, it, r, K) {
  const at = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * MG_W / (b.width || 1), (e.clientY - b.top) * K.h / (b.height || 1)]; };
  const what = (e) => { if (S.present || S.show || it.still || r.held || S.tool === 'lasso' || (S.sel && S.sel.items.includes(it.id)) || (e.pointerType === 'touch' && S.penDown > 0)) return null; const [x, y] = at(e); return (K.hot && K.hot(r, x, y)) || (K.three && e.pointerType !== 'pen' ? { k: 'view', x, y, a: r.p.yaw, b: r.p.pitch } : null); };
  /* asked by the page before a pen writes on the box: is the pen on something that can be moved */
  d._hot = (e) => e.target === cv && S.tool !== 'eraser' && !!what(e);
  cv.addEventListener('pointerdown', (e) => {
    if (e.button) return; const q = what(e); if (!q) return; e.stopPropagation(); e.preventDefault(); r.ease = null; r.held = q; const id = e.pointerId; try { cv.setPointerCapture(id); } catch (x) { /* fine */ }
    const go = (v) => { const [x, y] = at(v); if (q.k === 'view') mnTurnView(r, q, x, y); else { K.drag(r, q, x, y); for (const i in r.out || {}) if (K.p[i] && i === q.k || (q.k === 'l' && i === 'L')) r.out[i](); } }; if (q.k !== 'view') { const [x, y] = at(e); K.drag(r, q, x, y); if (K.runs && r.pb && !r.run) mnPlay(r, false); } mnGo(r);
    const move = (v) => { if (v.pointerId !== id) return; v.stopPropagation(); go(v); if (!mnRaf) mnWake(); }, up = (v) => { if (v.pointerId !== id) return; v.stopPropagation(); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); r.held = null; if (K.drop && q.k !== 'view') K.drop(r); mnGo(r); mnKeep(r); };
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  });
  cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !r.held && !e.buttons) { const q = what(e); cv.style.cursor = q ? (q.k === 'view' ? 'move' : 'grab') : ''; } });
}
/* the button that plays or stops everything on the page */
function mnAll(on) { let n = false; for (const [id, r] of MGR) { const it = findItem(id); if (!it || !r.cv || !r.cv.isConnected || !MGK[r.k].runs) continue; if (on != null) mnPlay(r, on && !it.still); if (r.run) n = true; } return n; }

/* ===== 5. choosing one: in the sheet of models, by a typed problem, by the search for commands ===== */
function mnAdd(key, p) {
  const L = MAG_LIST.find((x) => x[0] === key); if (!L || !S.page || !planSimOk({})) return null; const m = mnClean(L[4] ? { k: L[4].k, p: Object.assign({}, L[4].p, p) } : { k: key, p }), w = W < 700 ? W - 40 : Math.min(window.innerWidth, window.innerHeight * 2) < 700 ? Math.min(W - 80, 900) : 640, K = MGK[m.k], [x, y] = viewSpot(w, w * K.h / MG_W + 60);
  addItem(Object.assign({ type: 'svg', x, y, w }, mnItem(m, mnPaper()))); return m;
}
/* a drawn magnet or coil becomes the working one at its place and in its size (lasso.js). o: k the kind, p its numbers, at [x, y] the middle
   on the page, u how many units of the page are one unit of the picture */
function mnFrom(o) {
  const K = MGK[o.k]; if (!K || !S.page) return null; const w = Math.round(mnClamp(MG_W * o.u, 300, W)), k = w / MG_W, h = K.h * k, y0 = o.k === 'sol' ? 196 : 215, x = Math.round(mnClamp(o.at[0] - w / 2, 0, W - w)), y = Math.round(mnClamp(o.at[1] - y0 * k, 0, Math.max(0, H - h))), p = Object.assign({}, o.p);
  if (o.k !== 'sol') { /* near an edge the box stays on the page and the magnet moves in it. The compass goes to where there is room */
    const dx = (o.at[0] - x) / k, dy = (o.at[1] - y) / k, mx = (dx - 320) / 22, my = (215 - dy) / 22, sc = 1 / 22 / k; p.x1 = mnClamp(mx + (o.d1 ? o.d1[0] * sc : 0), -13, 13); p.y1 = mnClamp(my - (o.d1 ? o.d1[1] * sc : 0), -8.6, 8.6); if (p.two) { p.x2 = mnClamp(mx + o.d2[0] * sc, -13, 13); p.y2 = mnClamp(my - o.d2[1] * sc, -8.6, 8.6); }
    p.cx = mnClamp(mx + (mx > 4 ? -7 : 7), -12.4, 12.4); p.cy = mnClamp(my + (my > 2 ? -6 : 6), -7.8, 7.8);
  }
  const m = mnClean({ k: o.k, p, u: o.u }); return Object.assign({ type: 'svg', x, y, w, fr: 0 }, mnItem(m, mnPaper(), null, false));
}
/* its part of the sheet of models; found by its name, its line and other words. The number shown */
function mnPick(host, q) {
  const L = MAG_LIST.filter((x) => !q || (x[1] + ' ' + x[2] + ' ' + x[3]).toLowerCase().includes(q)); host.innerHTML = ''; if (!L.length) return 0; mnCss(); host.id = 'magPick';
  const h = document.createElement('h3'); h.textContent = 'แม่เหล็กและแม่เหล็กไฟฟ้า'; host.appendChild(h); const g = document.createElement('div'); g.className = 'simgrid'; host.appendChild(g);
  for (const x of L) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'simpick'; b.dataset.mag = x[0]; b.innerHTML = '<canvas></canvas><b></b><span></span>'; b.querySelector('b').textContent = x[1]; b.querySelector('span').textContent = x[2]; b.onclick = () => { $('#simSheet').hidden = true; mnAdd(x[0]); }; g.appendChild(b);
    const m = mnClean(x[4] || { k: x[0] }), r = { k: m.k, p: m.p }, cv = b.querySelector('canvas'); cv.width = 560; cv.height = Math.round(560 * 420 / 640); requestAnimationFrame(() => { mnPose(r); const c = cv.getContext('2d'), k = 560 / 640; c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, cv.width, cv.height); c.setTransform(k, 0, 0, k, 0, 0); mnPaint(c, r, mnCol(false), false); });
  }
  return L.length;
}
/* a typed problem: which picture and its numbers, or null (then the other models, or the AI, as before) */
function mnText(t) {
  const s = String(t || '').replace(/\$|\\text|\\mathrm|[{}\\]/g, ' ').replace(/,(?=\d{3})/g, '').replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d)).replace(/[−–]/g, '-').replace(/\s*(?:x|×)\s*10\s*\^?\s*(-?\d+)/g, 'e$1').replace(/\s+/g, ' ');
  if (/ประจุ|อิเล็กตรอน|โปรตอน|อนุภาค|electron|proton|charged/i.test(s)) return null;
  const num = '(-?\\d+(?:\\.\\d+)?(?:e-?\\d+)?)', all = (u) => { const o = [], r = new RegExp(num + ' ?(?:' + u + ')(?![A-Za-zก-ฮ²³/])', 'g'); let m; while ((m = r.exec(s))) o.push(+m[1]); return o; }, sc = (L) => { const o = []; for (const [u, k] of L) { const r = new RegExp(num + ' ?(?:' + u + ')(?![A-Za-z²³/^])', 'g'); let m; while ((m = r.exec(s))) o.push([m.index, m[1] * k]); } return o.sort((a, b) => a[0] - b[0]).map((x) => x[1]); };
  const after = (names, L) => { for (const n of names) { const r = new RegExp('(?:' + n + ')[^\\d-]{0,18}?' + num + ' ?(' + L.map((x) => x[0]).join('|') + ')(?![A-Za-z²³/^])').exec(s); if (r) { const f = L.find((x) => new RegExp('^(?:' + x[0] + ')$').test(r[2])); return r[1] * (f ? f[1] : 1); } } return null; };
  const amp = sc([[/mA|มิลลิแอมแปร์/.source, 1e-3], [/A|แอมแปร์/.source, 1]]), tes = sc([[/mT|มิลลิเทสลา/.source, 1e-3], [/T|เทสลา/.source, 1]]), vol = sc([[/kV|กิโลโวลต์/.source, 1e3], ['mV', 1e-3], [/V|โวลต์/.source, 1]]), ohm = sc([[/kΩ|กิโลโอห์ม/.source, 1e3], [/Ω|โอห์ม|ohms?/.source, 1]]), len = [[/mm|มิลลิเมตร/.source, 1e-3], [/cm|เซนติเมตร|ซม\.?/.source, 1e-2], [/m|เมตร/.source, 1]], m = sc(len), turn = all(/รอบ|turns?/.source).concat([]), spd = all(/m\/s|เมตรต่อวินาที/.source), area = /(\d+(?:\.\d+)?) ?(?:cm²|cm\^2|ตารางเซนติเมตร|ตร\.? ?ซม\.?)/.exec(s), P = {}, set = (k, v) => { if (v != null && isFinite(v)) P[k] = v; }, ans = (key, note) => ({ key, p: P, note });
  if (/หม้อแปลง|transformer/i.test(s)) {
    const n1 = after([/ปฐมภูมิ/.source, 'primary', 'N_?1', 'N₁'], [[/รอบ|turns?/.source, 1]]), n2 = after([/ทุติยภูมิ/.source, 'secondary', 'N_?2', 'N₂'], [[/รอบ|turns?/.source, 1]]); set('N1', n1 != null ? n1 : turn[0]); set('N2', n2 != null ? n2 : turn[1]); const v2 = after([/ทุติยภูมิ/.source, 'secondary', 'V_?2', 'V₂'], [[/V|โวลต์/.source, 1]]); set('V', vol.find((v) => v !== v2) != null ? vol.find((v) => v !== v2) : vol[0]); set('R', ohm[0]);
    if (P.N2 == null && P.N1 && P.V && vol.length > 1) P.N2 = P.N1 * vol.filter((v) => v !== P.V)[0] / P.V; const q = MGK.trans.calc(mnClean({ k: 'trans', p: P }).p); return ans('trans', 'V₂ = ' + mnN(q.V2, 'V'));
  }
  if (/วงจรแม่เหล็ก|ช่องอากาศ|ช่องว่างอากาศ|รีลักแตนซ์|magnetic circuit|air ?gap|reluctance/i.test(s)) { set('N', turn[0]); set('I', amp[0]); const g = after([/ช่องอากาศ/.source, /ช่องว่างอากาศ/.source, 'gap'], len) || sc([len[0]])[0]; if (g != null) P.g = g * 1000; else P.g = 0; const l = m.find((v) => v !== g); if (l != null) P.l = l * 100; if (area) P.A = +area[1]; const mu = new RegExp('(?:μ_?r|µ_?r|mu_?r|สัมพัทธ์)[^\\d]{0,12}' + num).exec(s); if (mu) P.mu = +mu[1]; if (/ขนาน|parallel|สามขา/i.test(s)) P.par = 1; const q = MGK.mc.calc(mnClean({ k: 'mc', p: P }).p); return ans('mc', 'Φ = ' + mnN(q.f, 'Wb')); }
  if (/(?:บน|ไปตาม)?ราง|\brails?\b/i.test(s) && (tes.length || /สนามแม่เหล็ก|magnetic/i.test(s))) { set('B', tes[0]); set('v', spd[0]); set('L', m[0]); set('R', ohm[0]); if (/พุ่งออก|out of/i.test(s)) P.out = 1; const p = mnClean({ k: 'rail', p: P }).p; return ans('rail', 'ε = ' + mnN(p.B * p.L * p.v, 'V')); }
  if (/โซเลนอยด์|โซลินอยด์|solenoid/i.test(s) || (/ขดลวดวงกลม|circular (?:loop|coil)/i.test(s) && /สนาม|field/i.test(s) && !/เหนี่ยวนำ|หมุน|induc|rotat/i.test(s))) { const one = !/โซเลนอยด์|โซลินอยด์|solenoid/i.test(s); set('I', amp[0]); set('N', turn[0] != null ? turn[0] : one ? 1 : null); const a = after(['รัศมี', 'radius'], len), l = after(['ยาว', 'length', 'long'], len); if (a != null) P.a = a * 100; const L2 = l != null ? l : m.find((v) => v !== a); if (L2 != null && !one) P.L = L2 * 100; if (one && P.N > 1) P.L = 0.5; if (/แกนเหล็ก|iron core/i.test(s)) P.core = 1; const p = mnClean({ k: 'sol', p: P }).p; return ans('sol', 'B กลางขดลวด = ' + mnN(Math.abs(MGK.sol.B(p, 0, 0)[0]), 'T')); }
  if (/มอเตอร์|motor/i.test(s)) { set('V', vol[0]); set('B', tes[0]); set('N', turn[0]); set('R', ohm[0]); return ans('motor', ''); }
  if (/เครื่องกำเนิดไฟฟ้า|ไดนาโม|generator|dynamo|alternator/i.test(s)) { set('B', tes[0]); set('N', turn[0]); if (area) P.A = +area[1]; const f = /(\d+(?:\.\d+)?) ?(?:รอบต่อวินาที|รอบ\/วินาที|Hz|เฮิรตซ์|rev\/s)/.exec(s); if (f) { P.n = +f[1]; if (P.N === P.n) delete P.N; } if (/กระแสตรง|\bdc\b|direct current/i.test(s)) P.dc = 1; const p = mnClean({ k: 'gen', p: P }).p; return ans('gen', 'ε สูงสุด = ' + mnN(MGK.gen.k(p) * 2 * Math.PI * p.n, 'V')); }
  if (/ลวด|ตัวนำ|wire|conductor/i.test(s) && /แรง|force/i.test(s) && tes.length && amp.length && !/สองเส้น|ขนานกัน|parallel wires/i.test(s)) { set('B', tes[0]); set('I', amp[0]); set('L', m[0]); const p = mnClean({ k: 'wire', p: P }).p; return /\d ?(?:°|องศา)/.test(s) && !/90 ?(?:°|องศา)/.test(s) ? null : ans('wire', 'F = ' + mnN(Math.abs(p.B * p.I * p.L), 'N')); }
  if (/แม่เหล็ก|magnet/i.test(s) && /ขดลวด|coil/i.test(s) && /เข้า|ออก|ผ่าน|เหนี่ยวนำ|เลนซ์|ฟาราเดย์|through|into|induc|lenz|faraday/i.test(s)) { set('N', turn[0]); set('R', ohm[0]); return ans('ind', ''); }
  if (/แท่งแม่เหล็ก|แม่เหล็กแท่ง|bar magnet|ผงตะไบ|iron filings/i.test(s)) { if (/แท่งเดียว|1 แท่ง|หนึ่งแท่ง|one bar|single/i.test(s)) { P.two = 0; P.x1 = 0; } if (/ขั้วเหมือน|ผลักกัน|like poles|repel/i.test(s)) P.a2 = 180; if (/ผงตะไบ|filings/i.test(s)) P.fil = 1; return ans('bar', ''); }
  return null;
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

/* ---------- orders for the magnets (task 1.4, docs/ops.md; part "magnet", switch "opmagnet") ----------
   Each picture has its values with names in MGK (magnet.js): that table gives what there is, its scale and its unit; here are only the
   words a teacher uses for them. Nothing is worked out here: the new numbers go through mnClean and mnItem like those of a slider */
const MO_COIL = '(?:ของ)?(?:ขดลวด|โซเลนอยด์|โซลินอยด์|คอยล์)', MO_MAG = '(?:แท่ง)?แม่เหล็ก(?:ไฟฟ้า)?', MO_B = { w: '(?:ความแรง|ความเข้ม)?(?:ของ)?สนาม(?:แม่เหล็ก)?(?:b(?!\\d))?|ความแรง(?:ของ)?แม่เหล็ก|ค่าb|(?:magnetic_)?field', up: 'แรง|เข้ม', dn: 'อ่อน|เบา|จาง', me: 'สนาม(?:แม่เหล็ก)?|' + MO_MAG, must: 1 };
const MO_BR = { w: '(?:ความแรง|กำลัง|ความเข้ม)(?:ของ)?(?:' + MO_MAG + '|สนาม(?:แม่เหล็ก)?|ขั้ว)?|แรงแม่เหล็ก|สนาม(?:แม่เหล็ก)?|magnet_strength|strength', up: 'แรง|เข้ม', dn: 'อ่อน|เบา', me: MO_MAG + '|สนาม(?:แม่เหล็ก)?|แรงดูด|แรงผลัก|ขั้ว' };
const MO_I = { w: 'กระแส(?:ไฟฟ้า|ไฟ)?(?:ใน(?:ขดลวด|ลวด))?(?:i(?!\\d))?|แอมป์|current', lin: 1, st: 1, up: 'แรง|เข้ม', dn: 'อ่อน|เบา', me: 'สนาม(?:แม่เหล็ก)?|' + MO_MAG + '|แรงดูด|แรงผลัก|แรงบนลวด|แรง(?:ที่)?(?:กระทำ)?(?:ต่อ|กับ|บน)(?:ลวด|ตัวนำ)|แรง(?=แรง)' };
const MO_N = { w: 'จำนวน(?:รอบ|ขด)' + MO_COIL + '?(?:n(?!\\d))?|รอบ(?:' + MO_COIL + '|n)|(?:number_of_)?turns', int: 1 }, MO_R = { w: '(?:ค่า)?(?:ความ|ตัว)ต้านทาน(?:ไฟฟ้า)?(?:ของ)?(?:ขดลวด|โหลด|วงจร|ราง|มอเตอร์)?(?:r(?!\\d))?|resistance' };
const MO_SPIN = { up: '(?:หมุน|วิ่ง|ปั่น)?เร็ว|แรง', dn: '(?:หมุน|วิ่ง|ปั่น)?ช้า|เบา', me: 'มอเตอร์|ขดลวด|โรเตอร์|เครื่องกำเนิด(?:ไฟฟ้า)?|ไดนาโม|แกน|หมุน|ปั่น' };
const MO_W = {
  bar: { br: MO_BR }, shoe: { br: MO_BR }, sol: { I: MO_I, N: MO_N, L: { w: 'ความยาว' + MO_COIL + '?|length', up: 'ยาว|ยืด', dn: 'สั้น', me: 'ขดลวด|โซเลนอยด์|โซลินอยด์', must: 1 }, a: { w: 'รัศมี' + MO_COIL + '?|radius', up: 'กว้าง|ใหญ่|อ้วน', dn: 'แคบ|เล็ก|ผอม', me: 'ขดลวด|โซเลนอยด์|โซลินอยด์|วง', must: 1 } },
  ind: { N: MO_N, br: MO_BR, R: MO_R, T: { loose: 1, w: 'เวลา(?:ต่อรอบ)?|คาบ', up: '(?:เลื่อน|ขยับ|เคลื่อนที่|เข้าออก|วิ่ง)?ช้า', dn: '(?:เลื่อน|ขยับ|เคลื่อนที่|เข้าออก|วิ่ง)?เร็ว', me: MO_MAG + '|(?:เลื่อน|ขยับ|ดัน|เสียบ)' + MO_MAG + '(?:เข้าออก)?' } },
  rail: { v: { w: '(?:ความ|อัตรา)เร็ว(?:ของ)?(?:แท่ง(?:โลหะ|ตัวนำ)?|ราง|ตัวนำ)?v?|speed', up: '(?:วิ่ง|เลื่อน|เคลื่อนที่)?เร็ว', dn: '(?:วิ่ง|เลื่อน|เคลื่อนที่)?ช้า', me: '(?:ลาก|ดึง|ดัน|เลื่อน)?(?:แท่ง(?:โลหะ|ตัวนำ)?|ตัวนำ|ลวด)|ลาก|ดึง' }, B: MO_B, L: { w: '(?:ระยะห่าง|ความกว้าง)(?:ของ|ระหว่าง)?ราง(?:l)?|ความยาว(?:แท่ง|ตัวนำ)|ราง(?=กว้าง|ห่าง)', up: 'กว้าง|ห่าง', dn: 'แคบ|ชิด', me: 'ราง', must: 1 }, R: MO_R, m: { w: 'มวล(?:ของ)?(?:แท่ง(?:โลหะ|ตัวนำ)?)?|น้ำหนัก(?:แท่ง)?|mass', up: 'หนัก', dn: 'เบา', me: 'แท่ง(?:โลหะ|ตัวนำ)?', must: 1 } },
  wire: { I: MO_I, B: MO_B, L: { w: 'ความยาว(?:ของ)?(?:ลวด)?(?:ในสนาม)?l?|length', up: 'ยาว', dn: 'สั้น', me: 'ลวด', must: 1 }, m: { w: 'มวล(?:ของ)?(?:ลวด)?|น้ำหนัก(?:ลวด)?|mass', up: 'หนัก', dn: 'เบา', me: 'ลวด', must: 1 } },
  motor: { V: Object.assign({ w: 'ความต่างศักย์(?:v(?!\\d))?|แรงดัน(?:ไฟฟ้า|ไฟ)?|แรงเคลื่อน(?:ไฟฟ้า)?|โวล(?:ต์|ท์|เตจ)?|แบต(?:เตอรี่|เตอรี)?|ไฟ(?=\\d|เป็น|เข้า|ให้)|voltage|ความเร็ว(?:ใน)?(?:การ)?(?:หมุน)?(?:มอเตอร์)?', lin: 1, st: 2 }, MO_SPIN), B: MO_B, N: MO_N, R: MO_R, ld: { w: '(?:ทอร์ก|แรงบิด)(?:ของ)?(?:โหลด)?|โหลด|ภาระ|load', lin: 1, st: 0.02, up: 'หนัก', dn: 'เบา', me: 'โหลด|ภาระ|งาน', must: 1, z: 1 } },
  gen: { n: Object.assign({ w: '(?:ความ|อัตรา)เร็ว(?:ใน)?(?:การ)?(?:หมุน|รอบ)?(?:ขดลวด)?|อัตรา(?:การ)?หมุน|ความถี่(?:การหมุน)?|หมุน(?=\\d|ที่\\d|ด้วย)|speed' }, MO_SPIN), B: MO_B, N: MO_N, A: { w: 'พื้นที่' + MO_COIL + '?|area', up: 'ใหญ่|กว้าง', dn: 'เล็ก|แคบ', me: 'ขดลวด', must: 1 } },
  trans: { N1: { w: '(?:จำนวน)?(?:รอบ|ขด)?(?:ของ)?(?:ขด(?:ลวด)?)?(?:ปฐมภูมิ|ด้านเข้า|ฝั่งเข้า|ขาเข้า)(?:n1(?!\\d))?|n1|primary', int: 1 }, N2: { w: '(?:จำนวน)?(?:รอบ|ขด)?(?:ของ)?(?:ขด(?:ลวด)?)?(?:ทุติยภูมิ|ด้านออก|ฝั่งออก|ขาออก)(?:n2(?!\\d))?|n2|secondary', int: 1 }, V: { w: '(?:ความต่างศักย์|แรงดัน(?:ไฟฟ้า|ไฟ)?|ไฟ(?=ขาเข้า|ด้านเข้า|เข้า))(?:v1|ขาเข้า|ด้านเข้า|เข้า|ที่ป้อน)?|v1|voltage', up: 'ไฟแรง', dn: 'ไฟอ่อน' }, R: MO_R, eff: { w: 'ประสิทธิภาพ|efficiency', lin: 1, st: 10 } },
  mc: { I: { w: 'กระแส(?:ไฟฟ้า|ไฟ)?(?:ในขดลวด)?i?|current', up: 'ฟลักซ์(?:มาก|เยอะ|สูง)', dn: 'ฟลักซ์(?:น้อย|ต่ำ)' }, N: MO_N, g: { w: 'ช่อง(?:อากาศ|ว่าง(?:อากาศ)?)|แกป|(?:air_)?gap', up: 'กว้าง|ห่าง', dn: 'แคบ|ชิด', me: 'ช่อง(?:อากาศ|ว่าง)?|แกป', must: 1, lin: 1, st: 0.5, z: 1 }, mu: { w: '(?:ค่า)?(?:สภาพให้ซึมผ่าน(?:ได้)?(?:สัมพัทธ์)?|มิว(?:อาร์)?|μr?|ความซึมผ่าน)(?:ของแกน|ของเหล็ก)?|permeability' }, l: { w: 'ความยาว(?:เฉลี่ย)?(?:ของ)?(?:แกน(?:เหล็ก)?)?|length' }, A: { w: '(?:พื้นที่)?หน้าตัด(?:ของ)?(?:แกน(?:เหล็ก)?)?|พื้นที่(?:แกน)?|area' } }
};
/* its switches: [on, off, the other way], and what is turned round */
const MO_SHOW = '(?:แสดง|เปิด|โชว์|ขอดู|show_)', MO_HIDE = '(?:ซ่อน|ปิด|เอา|เลิกแสดง|hide_)', MO_TURN = '(?:กลับ|สลับ|พลิก|เปลี่ยน)', MO_FLIP = MO_TURN + '(?:ขั้ว|ด้าน)(?:ของ)?(?:' + MO_MAG + ')?|หัน' + MO_MAG + 'อีก(?:ด้าน|ทาง)|flip_the_magnet|flip_it|เอาขั้ว(?:เหนือ|ใต้)(?:เข้า|ลง|ไว้ข้างหน้า)';
const MO_FL = {
  two: ['(?:เพิ่ม|ใส่|เอา)?(?:' + MO_MAG + ')?(?:มา)?อีก(?:หนึ่ง|1|สัก)?แท่ง(?:หนึ่ง)?|(?:ใช้|เป็น|ทำเป็น|ให้มี|มี)(?:' + MO_MAG + ')?(?:สอง|2)แท่ง', '(?:เหลือ|ใช้|เอา|ให้มี)(?:' + MO_MAG + ')?(?:แค่|เพียง)?(?:แท่งเดียว|1แท่ง|หนึ่งแท่ง)|เอา(?:' + MO_MAG + ')?(?:แท่ง)?(?:อีกแท่ง|ออกแท่งหนึ่ง|แท่งที่(?:สอง|2))(?:ออก)?'], fil: ['(?:โรย|ใส่|แสดง|เปิด|เพิ่ม|เอา|โชว์)ผง(?:ตะไบ)?(?:เหล็ก)?(?:มาโรย)?', '(?:ซ่อน|ปิด|เอา|เก็บ|ลบ)ผง(?:ตะไบ)?(?:เหล็ก)?(?:ออก)?'],
  core: ['(?:ใส่|เพิ่ม|เสียบ|สอด|เอา)แกน(?:เหล็ก)?(?:เข้าไป|เข้า|ใส่|ลงไป)?(?:ใน' + MO_COIL + ')?|มีแกนเหล็ก|(?:add|put_in)_(?:an_|the_)?iron_core', '(?:ถอด|ดึง|เอา|ลบ)แกน(?:เหล็ก)?ออก(?:จาก' + MO_COIL + ')?|ไม่(?:มี|ใส่|ใช้|เอา)แกน(?:เหล็ก)?|แกนอากาศ|remove_the_(?:iron_)?core'], hand: [MO_SHOW + '(?:กฎ)?มือขวา', MO_HIDE + '(?:กฎ)?มือขวา(?:ออก)?'],
  flip: ['', '', MO_FLIP], out: ['(?:ให้)?(?:สนาม|b)พุ่งออก', '(?:ให้)?(?:สนาม|b)พุ่งเข้า', MO_TURN + '(?:ทิศ)?(?:ทาง)?(?:ของ)?สนาม(?:แม่เหล็ก)?(?:b)?'], dc: ['(?:เปลี่ยน|ทำ|ให้|ใช้|เอา)?(?:ไฟ)?(?:ออกมา)?(?:เป็น|ไปเป็น)?(?:ไฟฟ้า|ไฟ)?กระแสตรง|(?:ใช้|ใส่)คอมมิวเตเตอร์|dc', '(?:เปลี่ยน|ทำ|ให้|ใช้|เอา)?(?:ไฟ)?(?:ออกมา)?(?:เป็น|กลับเป็น|ไปเป็น)?(?:ไฟฟ้า|ไฟ)?กระแสสลับ|(?:ใช้|ใส่)(?:วงแหวน(?:ลื่น)?|สลิปริง)|ac'], par: ['(?:เพิ่ม|ใส่|มี|ทำ)?(?:ให้)?(?:เป็น)?(?:ทาง(?:เดิน)?|ขา|แบบ|วงจร)ขนาน', '(?:เอา|ถอด|ลบ)(?:ทาง|ขา)ขนานออก|ไม่(?:เอา|มี)(?:ทาง|ขา)ขนาน|(?:เป็น|กลับเป็น)(?:แบบ|วงจร|ทาง)?อนุกรม']
};
const MO_PLAY = [['เล่น(?:ต่อ|ใหม่)?|เริ่ม(?:เล่น|หมุน|เดิน|ทำงาน|ใหม่)?|(?:ให้)?(?:มัน)?(?:หมุน|เดิน|ทำงาน)(?:ต่อ|ได้)?|เดินเครื่อง|play|start|run'], ['หยุด(?:เล่น|หมุน|เดิน|ทำงาน|ก่อน|ไว้|ไว้ก่อน|ตรงนี้|มอเตอร์|เครื่อง|การหมุน|ภาพ)*|พัก(?:ไว้)?(?:ก่อน)?|stop|pause']].map((x) => x[0]);
/* what can be turned the other way by a sign */
const MO_REV = { sol: ['I', MO_TURN + '(?:ทิศ|ทาง|ขั้ว|ด้าน)*(?:ของ)?(?:กระแส|แบตเตอรี่|แบต|ไฟ)?(?:ไฟฟ้า)?|(?:ให้)?กระแสไหล(?:กลับ|อีกทาง|กลับทาง|ย้อนกลับ)'], wire: ['I', MO_TURN + '(?:ทิศ|ทาง)*(?:ของ)?กระแส(?:ไฟฟ้า)?|(?:ให้)?กระแสไหล(?:กลับ|อีกทาง|กลับทาง|ย้อนกลับ)'], motor: ['V', MO_TURN + '(?:ทิศ|ทาง|ขั้ว|ด้าน)*(?:ของ|การ)?(?:หมุน|กระแส|แบตเตอรี่|แบต|ไฟ)?|(?:ให้)?(?:มัน)?หมุน(?:กลับ(?:ทาง|ทิศ|ด้าน)?|อีกทาง|ย้อนกลับ|ทวนเข็ม(?:นาฬิกา)?)'], bar: ['a2', MO_TURN + '(?:ขั้ว|ด้าน|ทิศ)(?:ของ)?(?:' + MO_MAG + ')?(?:แท่งขวา|แท่งที่(?:สอง|2)|แท่งหนึ่ง)?'], shoe: null };
const moTidy = (n) => String(n).replace(/ [A-Zμ][₀-₉]?$/, ''), MO_MIN = { eff: 1, N: 1, N1: 1, N2: 1 }, MO_MAX = { eff: 100 };
function moKnobs(m) {
  const P = MGK[m.k].p, W = MO_W[m.k] || {}, out = []; for (const k in P) { const d = P[k], w = W[k]; if (!d[4] || !w) continue; out.push(Object.assign({ k, n: k === 'n' && m.k === 'gen' ? 'ความเร็วการหมุน' : moTidy(d[4]), v: m.p[k], lo: d[1], hi: d[2], min: MO_MIN[k] != null ? MO_MIN[k] : d[1] < 0 ? -10 * d[2] : d[1] / 10, max: MO_MAX[k] || d[2] * 10, u: d[5] }, w)); } return out;
}
function moModel(m) {
  const T = MGK[m.k].tog || {}, r = MO_REV[m.k], F = Object.keys(T).filter((k) => MO_FL[k]).map((k) => ({ k, say: MO_FL[k], on: m.p[k], soft: k === 'flip' || k === 'dc' || k === 'par' })); if (m.k === 'gen') F.find((f) => f.k === 'dc').soft = false; if (r) F.push({ k: r[0], do: 'rev', plain: 1, say: ['', '', r[1]], soft: 1 }); if (MGK[m.k].runs) F.push({ k: 'run', do: 'play', say: MO_PLAY, soft: 1 });
  if (m.k === 'bar') F.push({ k: 'face', do: 'face', say: ['(?:หัน|เอา)ขั้วเหมือนกัน(?:เข้าหากัน|ชนกัน|หันเข้าหากัน)?|(?:ให้|ทำให้)?(?:มัน|' + MO_MAG + ')?(?:สองแท่ง)?ผลักกัน', '(?:หัน|เอา)ขั้วต่างกัน(?:เข้าหากัน|ชนกัน)?|(?:ให้|ทำให้)?(?:มัน|' + MO_MAG + ')?(?:สองแท่ง)?ดูดกัน'] });
  return { K: moKnobs(m), flip: F, fix: (s) => s.replace(/(^|เพิ่ม|ลด|ปรับ|พัน|ให้|แล้ว)(?:รอบ|ขดลวด)(?=เป็น\d|อีก\d|\d|เพิ่ม|ขึ้น|ลง|อีก$|หน่อย|$|แล้ว)/g, (a, b) => (b === 'พัน' ? 'เพิ่ม' : b) + 'จำนวนรอบ').replace(/^(เพิ่มจำนวนรอบ)เพิ่ม/, '$1') };
}
const mnOps = {
  field: 'mag', name: (it) => MG_LIST_NAME(mnClean(it.mag)), known: (it) => !!mnClean(it.mag),
  things(it) { const m = mnClean(it.mag), T = MGK[m.k].tog || {}; return moKnobs(m).map((q) => ({ id: q.k, k: q.k, name: q.n, unit: q.u, now: m.u && m.u.includes(q.k) ? 'written, not read' : q.v, from: q.min, to: q.max })).concat(Object.keys(T).map((k) => ({ id: k, k, name: T[k], now: m.p[k] }))); },
  read: (t, it) => { const m = mnClean(it && it.mag); return m ? qvRead(t, moModel(m), '') : null; },
  clean(ops, it) {
    const m = mnClean(it && it.mag), out = [], why = []; if (!m || !Array.isArray(ops)) return { ops: [], why: ['ไม่ใช่รายการคำสั่ง'] }; const K = moKnobs(m), T = MGK[m.k].tog || {};
    ops.slice(0, 30).forEach((o, i) => { const no = (t) => why.push((i + 1) + ': ' + t); if (!o || typeof o !== 'object') return no('ไม่รู้จักคำสั่ง'); const on = o.on === 0 || o.on === false ? 0 : 1;
      if (o.do === 'set') { const r = qvCheck(o, K); return r.no ? no(r.no) : out.push(r.c); } if (o.do === 'show') return Object.prototype.hasOwnProperty.call(T, o.k) ? out.push({ do: 'show', k: o.k, on }) : no('รูปนี้ไม่มีส่วนนั้น'); if (o.do === 'play') return MGK[m.k].runs ? out.push({ do: 'play', on }) : no('รูปนี้ไม่ได้เล่นเป็นภาพเคลื่อนไหว');
      if (o.do === 'rev') return MO_REV[m.k] ? out.push({ do: 'rev' }) : no('รูปนี้กลับทิศไม่ได้'); if (o.do === 'face') return m.k === 'bar' ? out.push({ do: 'face', on }) : no('รูปนี้หันขั้วแบบนั้นไม่ได้'); return no('ไม่รู้จักคำสั่ง'); }); return { ops: out, why };
  },
  run(it, ops) {
    const m0 = mnClean(it.mag), m = mnClean(it.mag), why = []; let act = ''; for (const o of mnOps.clean(ops, it).ops) {
      if (o.do === 'set') { const q = moKnobs(m).find((x) => x.k === o.k), v = qvNew(q, o); if (v === q.v && o.to == null) why.push(q.n + 'สุดที่ปรับได้แล้ว'); m.p[o.k] = v; if (m.u) m.u = m.u.filter((x) => x !== o.k); } else if (o.do === 'show') m.p[o.k] = o.on; else if (o.do === 'play') act = o.on ? 'play' : 'stop';
      else if (o.do === 'rev') { const k = MO_REV[m.k][0]; if (m.k === 'bar') { m.p.a2 = ((m.p.a2 + 180) % 360 + 360) % 360; m.p.two = 1; } else m.p[k] = -m.p[k]; } else if (o.do === 'face') Object.assign(m.p, { two: 1, x1: -6.4, y1: 0, a1: 0, x2: 6.4, y2: 0, a2: o.on ? 180 : 0 }); }
    const data = mnClean(m), x = mnItem(data, mnPaper(), null, it.fr !== 0), same = JSON.stringify(data) === JSON.stringify(m0); return { data, svg: x.svg, box: { ar: x.ar, tfit: 1, alt: x.alt }, said: '', why: [...new Set(why)], same, last: '', act };
  },
  act(it, what) { const r = MGR.get(it.id); if (r && MGK[r.k].runs) { mnPlay(r, what === 'play'); mnKeep(r, true); } },
  schema: (it) => { const m = mnClean(it.mag); return 'A picture of magnets that is worked out by physics. Commands, a JSON list in order: {"do":"set","k":value,"to":number in the unit shown | "by":number | "times":number}' + (Object.keys(MGK[m.k].tog || {}).length ? '; {"do":"show","k":"' + Object.keys(MGK[m.k].tog).join('|') + '","on":1 or 0}' : '') + (MO_REV[m.k] ? '; {"do":"rev"} turns the ' + { sol: 'current', wire: 'current', motor: 'battery', bar: 'second magnet' }[m.k] + ' round' : '') + (m.k === 'bar' ? '; {"do":"face","on":1} two bars that repel, 0 that attract' : '') + (MGK[m.k].runs ? '; {"do":"play","on":1 or 0}' : '') + '.'; }
};

