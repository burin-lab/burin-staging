/* BURIN part: moving (loaded when first used) */
/* ---------- the pictures of the part "moving" (task 8.14, app/moving.js): thirteen processes the app draws and works out itself.
   Each entry of MG_T is { th, en, par(m) the numbers with sliders, steps(m) the names and captions in order, draw(g, m, s), read(m, s) the
   numbers shown, still [step, how far] the moment of the still picture }. s is { i: step, u: 0 to 1 through it, k: seconds that never jump }.
   The same draw() makes the moving picture (canvas) and the still one kept in the box (SVG), through the pen g of mgPen.
   What a law decides is in the mgx functions, one per law, and nowhere else (t_moving checks them against known values) ---------- */
const MGW = 720, MGH = 500, MG_FONT = 'Sarabun, Thonburi, sans-serif';
const MC = { ink: '#2B3440', mut: '#66717F', line: '#D8DDE4', paper: '#FFFEFA', blue: '#2F6FB0', sky: '#E3EEF7', sea: '#8FBDDD', red: '#C8443A', rose: '#F3CFC8', green: '#4B8A57', leaf: '#CFE3C6', sun: '#F0B93A', orange: '#D07A2C', sand: '#EADBB8', earth: '#C9A97B', violet: '#7A5AA8', grey: '#A9B3BF' };
const MG_NB = '\u00a0', mgU = (v, u) => v + MG_NB + u;
const mgClamp = (v, a, b) => Math.max(a, Math.min(b, v)), mgMix = (a, b, t) => a + (b - a) * t;
const mgE = (u, a, b) => { const t = mgClamp((u - a) / ((b - a) || 1), 0, 1); return t * t * (3 - 2 * t); };
const mgN = (v, d) => { if (!isFinite(v)) return '0'; const s = Number(v.toPrecision(d || 3)); return (Math.abs(s) >= 1e6 || (s && Math.abs(s) < 1e-4) ? s.toExponential() : String(s)).replace('-', '\u2212'); };
/* a number from 0 to 1 that is always the same for the same j */
const mgR = (j, k) => { const x = Math.sin(j * 127.1 + (k || 0) * 311.7 + 1.3) * 43758.5453; return x - Math.floor(x); };

/* ----- the pen: the same calls draw on a canvas or write SVG. A path is a flat list of commands: M L (x y), Q (cx cy x y),
   C (six), O (x y rx ry turn) an oval, R (x y w h r) a box with round corners, Z ----- */
/* on a dark board the colours stay what they are (a yellow sun, red blood); only what is dark is made light: words, lines, arrowheads */
let MG_NIGHT = ''; const MG_LIT = new Map();
function mgLit(h, a) { if (!MG_NIGHT || !/^#[0-9a-f]{6}$/i.test(h || '')) return h; const k = h + a; let r = MG_LIT.get(k); if (r) return r; const v = [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)), y = (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11) / 255, t = y < a ? Math.min(0.86, (a + 0.1 - y) / (1 - y)) : 0; r = '#' + v.map((x) => Math.round(x + (255 - x) * t).toString(16).padStart(2, '0')).join(''); MG_LIT.set(k, r); return r; }
function mgPen(c, out) {
  const n = (v) => String(Math.round(v * 10) / 10), g = {}, esc1 = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  g.p = (d, o) => {
    if (o.o != null && o.o <= 0.01) return;
    if (c) {
      c.beginPath();
      for (let i = 0; i < d.length;) switch (d[i]) {
        case 'M': c.moveTo(d[i + 1], d[i + 2]); i += 3; break;
        case 'L': c.lineTo(d[i + 1], d[i + 2]); i += 3; break;
        case 'Q': c.quadraticCurveTo(d[i + 1], d[i + 2], d[i + 3], d[i + 4]); i += 5; break;
        case 'C': c.bezierCurveTo(d[i + 1], d[i + 2], d[i + 3], d[i + 4], d[i + 5], d[i + 6]); i += 7; break;
        case 'O': { const r = d[i + 5] || 0; c.moveTo(d[i + 1] + d[i + 3] * Math.cos(r), d[i + 2] + d[i + 3] * Math.sin(r)); c.ellipse(d[i + 1], d[i + 2], Math.max(0, d[i + 3]), Math.max(0, d[i + 4]), r, 0, 6.2832); i += 6; break; }
        case 'R': { const x = d[i + 1], y = d[i + 2], w = d[i + 3], h = d[i + 4], r = Math.max(0, Math.min(d[i + 5], w / 2, h / 2)); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); i += 6; break; }
        default: c.closePath(); i++;
      }
      c.globalAlpha = o.o == null ? 1 : o.o; if (o.f) { c.fillStyle = mgLit(o.f, 0.3); c.fill(); }
      if (o.s) { c.strokeStyle = mgLit(o.s, 0.5); c.lineWidth = o.w || 2; c.setLineDash(o.d || []); c.stroke(); } c.globalAlpha = 1; return;
    }
    let q = ''; for (let i = 0; i < d.length;) {
      const k = d[i]; if (k === 'M' || k === 'L') { q += k + n(d[i + 1]) + ' ' + n(d[i + 2]); i += 3; } else if (k === 'Q') { q += 'Q' + d.slice(i + 1, i + 5).map(n).join(' '); i += 5; } else if (k === 'C') { q += 'C' + d.slice(i + 1, i + 7).map(n).join(' '); i += 7; }
      else if (k === 'O') { const [x, y, rx, ry, r] = [d[i + 1], d[i + 2], Math.max(0, d[i + 3]), Math.max(0, d[i + 4]), d[i + 5] || 0], a = rx * Math.cos(r), b = rx * Math.sin(r), e = n(rx) + ' ' + n(ry) + ' ' + n(r * 180 / Math.PI) + ' 1 0 '; q += 'M' + n(x + a) + ' ' + n(y + b) + 'A' + e + n(x - a) + ' ' + n(y - b) + 'A' + e + n(x + a) + ' ' + n(y + b); i += 6; }
      else if (k === 'R') { const x = d[i + 1], y = d[i + 2], w = d[i + 3], h = d[i + 4], r = Math.max(0, Math.min(d[i + 5], w / 2, h / 2)), a = 'A' + n(r) + ' ' + n(r) + ' 0 0 1 '; q += 'M' + n(x + r) + ' ' + n(y) + 'L' + n(x + w - r) + ' ' + n(y) + a + n(x + w) + ' ' + n(y + r) + 'L' + n(x + w) + ' ' + n(y + h - r) + a + n(x + w - r) + ' ' + n(y + h) + 'L' + n(x + r) + ' ' + n(y + h) + a + n(x) + ' ' + n(y + h - r) + 'L' + n(x) + ' ' + n(y + r) + a + n(x + r) + ' ' + n(y) + 'Z'; i += 6; }
      else { q += 'Z'; i++; }
    }
    out.push('<path d="' + q + '" fill="' + (o.f || 'none') + '"' + (o.s ? ' stroke="' + o.s + '" stroke-width="' + (o.w || 2) + '" stroke-linecap="round" stroke-linejoin="round"' + (o.d ? ' stroke-dasharray="' + o.d.join(' ') + '"' : '') : '') + (o.o != null && o.o < 1 ? ' opacity="' + Math.round(o.o * 100) / 100 + '"' : '') + '/>');
  };
  /* words: c colour, a anchor (start middle end), b bold, i italic serif (a quantity), h a pale edge so a line behind does not cross them */
  g.t = (t, x, y, z, o) => {
    o = o || {}; if (o.o != null && o.o <= 0.01) return; const a = o.a || 'start', col = o.c || MC.ink, w = o.b ? 700 : 500, fam = o.i ? 'Times New Roman, serif' : MG_FONT;
    if (c) { c.font = (o.i ? 'italic ' : '') + w + ' ' + z + 'px ' + (o.i ? '"Times New Roman", serif' : MG_FONT); c.textAlign = a === 'middle' ? 'center' : a; c.globalAlpha = o.o == null ? 1 : o.o; if (o.h !== 0) { c.strokeStyle = MG_NIGHT || o.h || MC.paper; c.lineWidth = 4; c.setLineDash([]); c.strokeText(t, x, y); } c.fillStyle = o.h === 0 ? mgLit(col, 0.2) : mgLit(col, 0.68); c.fillText(t, x, y); c.globalAlpha = 1; return; }
    out.push('<text x="' + n(x) + '" y="' + n(y) + '" font-family="' + fam + '" font-size="' + n(z) + '" font-weight="' + w + '"' + (o.i ? ' font-style="italic"' : '') + ' text-anchor="' + a + '" fill="' + col + '"' + (o.h !== 0 ? ' stroke="' + (o.h || MC.paper) + '" stroke-width="4" stroke-linejoin="round" paint-order="stroke"' : '') + (o.o != null && o.o < 1 ? ' opacity="' + Math.round(o.o * 100) / 100 + '"' : '') + '>' + esc1(t) + '</text>');
  };
  g.dot = (x, y, r, f, o) => g.p(['O', x, y, r, r, 0], Object.assign({ f }, o || {}));
  g.ln = (P, o) => { const d = []; P.forEach((p, i) => d.push(i ? 'L' : 'M', p[0], p[1])); g.p(d, o); };
  g.cv = (P, o, close) => g.p(mgCurve(P, close), o);
  g.ar = (x1, y1, x2, y2, col, w, o) => { const L = Math.hypot(x2 - x1, y2 - y1); if (L < 3) return; const ux = (x2 - x1) / L, uy = (y2 - y1) / L, h = Math.min(6 + (w || 3) * 2.2, L * 0.6), bx = x2 - ux * h, by = y2 - uy * h; g.p(['M', x1, y1, 'L', bx + ux, by + uy], { s: col, w: w || 3, o }); g.p(['M', x2, y2, 'L', bx - uy * h * 0.5, by + ux * h * 0.5, 'L', bx + uy * h * 0.5, by - ux * h * 0.5, 'Z'], { f: col, o }); };
  /* a vector's letter with its half arrow above, as written by hand */
  g.vec = (t, x, y, z, col) => { g.t(t, x, y, z, { i: 1, b: 1, c: col, a: 'middle' }); const w = z * 0.62, yy = y - z * 0.72; g.p(['M', x - w / 2 + 2, yy, 'L', x + w / 2 + 2, yy, 'L', x + w / 2 - 4, yy - 5], { s: col, w: 2 }); };
  return g;
}
/* a soft line through points */
function mgCurve(P, close) {
  const d = [], n = P.length; if (n < 3) { P.forEach((p, i) => d.push(i ? 'L' : 'M', p[0], p[1])); return d; }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (close) { let m = mid(P[n - 1], P[0]); d.push('M', m[0], m[1]); for (let i = 0; i < n; i++) { m = mid(P[i], P[(i + 1) % n]); d.push('Q', P[i][0], P[i][1], m[0], m[1]); } d.push('Z'); return d; }
  d.push('M', P[0][0], P[0][1]); for (let i = 1; i < n - 1; i++) { const m = i === n - 2 ? P[n - 1] : mid(P[i], P[i + 1]); d.push('Q', P[i][0], P[i][1], m[0], m[1]); } return d;
}
/* a way that things travel along: at(0 to 1) gives [x, y, direction]; measured once */
const MG_WAY = new Map();
function mgWay(key, P) {
  let w = MG_WAY.get(key); if (w) return w; const Q = [], d = mgCurve(P); let x = 0, y = 0;
  for (let i = 0; i < d.length;) { if (d[i] === 'Q') { for (let k = 1; k <= 12; k++) { const t = k / 12, s = 1 - t; Q.push([s * s * x + 2 * s * t * d[i + 1] + t * t * d[i + 3], s * s * y + 2 * s * t * d[i + 2] + t * t * d[i + 4]]); } x = d[i + 3]; y = d[i + 4]; i += 5; } else { x = d[i + 1]; y = d[i + 2]; Q.push([x, y]); i += 3; } }
  const L = [0]; for (let i = 1; i < Q.length; i++) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const T = L[L.length - 1] || 1;
  w = { P, d, len: T, at(u) { const v = mgClamp(u, 0, 1) * T; let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= v) a = m; else b = m; } const k = (v - L[a]) / ((L[b] - L[a]) || 1); return [mgMix(Q[a][0], Q[b][0], k), mgMix(Q[a][1], Q[b][1], k), Math.atan2(Q[b][1] - Q[a][1], Q[b][0] - Q[a][0])]; } };
  MG_WAY.set(key, w); return w;
}
/* words set on lines: broken at spaces, a long run at its own words, never inside a word; smaller only when they do not fit */
let mgMc = null; const MG_FIT = new Map();
const mgWide = (t, z, b) => { if (!mgMc) mgMc = document.createElement('canvas').getContext('2d'); mgMc.font = (b ? 700 : 500) + ' ' + z + 'px ' + MG_FONT; return mgMc.measureText(t).width; };
function mgFit(text, w, lines, z, min, b) {
  const key = text + '|' + w + '|' + lines + '|' + z + (b ? 'b' : ''); let r = MG_FIT.get(key); if (r) return r;
  const wrap = (size) => { const o = []; let cur = ''; const put = (s, glue) => { const t = cur ? cur + glue + s : s; if (mgWide(t, size, b) <= w || !cur) cur = t; else { o.push(cur); cur = s; } };
    for (const p of String(text).split(' ')) { if (mgWide(p, size, b) <= w) { put(p, ' '); continue; } let first = 1; for (const q of mgWords(p)) { put(q, first ? ' ' : ''); first = 0; } } if (cur) o.push(cur); return o; };
  for (let size = z; ; size -= 1) { const L = wrap(size); if (L.length <= lines || size <= (min || 13)) { r = { z: size, L: L.slice(0, lines) }; if (L.length > lines) r.L[lines - 1] = r.L[lines - 1].replace(/.$/, '') + '\u2026'; break; } }
  if (MG_FIT.size > 400) MG_FIT.clear(); MG_FIT.set(key, r); return r;
}
function mgWords(p) { try { if (window.Intl && Intl.Segmenter) return [...new Intl.Segmenter('th', { granularity: 'word' }).segment(p)].map((x) => x.segment); } catch (e) { /* whole */ } return [p]; }

/* ---------- the laws ---------- */
/* the most water vapour air can hold over water at T °C, as a pressure in hPa (Magnus, WMO constants) */
const mgxVapour = (T) => 6.112 * Math.exp(17.62 * T / (243.12 + T));
/* the sun over the year: longitude L of the sun in degrees (0 = the March equinox); its height at noon and the length of the day at a latitude */
const MG_TILT = 23.44;
const mgxSunLat = (L) => Math.asin(Math.sin(MG_TILT * Math.PI / 180) * Math.sin(L * Math.PI / 180)) * 180 / Math.PI;
const mgxNoon = (lat, dec) => 90 - Math.abs(lat - dec);
const mgxDay = (lat, dec) => { const r = Math.PI / 180; return 24 / Math.PI * Math.acos(mgClamp(-Math.tan(lat * r) * Math.tan(dec * r), -1, 1)); };
/* the counts through a division of a cell with n2 chromosomes: [chromosomes in the picture, chromatids joined in pairs, cells, chromosomes in each cell] */
const mgxMitosis = (n2, i, u) => (i === 0 ? [n2, u > 0.55 ? 2 * n2 : 0, 1, n2] : i < 3 ? [n2, 2 * n2, 1, n2] : i === 3 ? [u > 0.15 ? 2 * n2 : n2, u > 0.15 ? 0 : 2 * n2, 1, u > 0.15 ? 2 * n2 : n2] : [2 * n2, 0, 2, n2]);
const mgxMeiosis = (n2, i, u) => (i === 0 ? [n2, u > 0.55 ? 2 * n2 : 0, 1, n2] : i < 4 ? [n2, 2 * n2, 1, n2] : i < 6 ? [n2, 2 * n2, 2, n2 / 2] : i === 6 ? [u > 0.15 ? 2 * n2 : n2, u > 0.15 ? 0 : 2 * n2, 2, u > 0.15 ? n2 : n2 / 2] : [2 * n2, 0, 4, n2 / 2]);
/* a cell of two metals: the one with the lower standard reduction potential gives electrons. E at 298 K by the Nernst equation */
const MG_METAL = { Mg: [-2.37, 2, /แมกนีเซียม/, 'magnesium', '#C9CED4', ''], Al: [-1.66, 3, /อะลูมิเนียม/, 'aluminium', '#D3D7DC', ''], Zn: [-0.76, 2, /สังกะสี/, 'zinc', '#AEB7C2', ''], Fe: [-0.44, 2, /เหล็ก/, 'iron', '#8D9199', '#D9E8C9'], Ni: [-0.26, 2, /นิกเกิล/, 'nickel', '#B9BDB2', '#BFE0C2'], Sn: [-0.14, 2, /ดีบุก/, 'tin', '#C6CACF', ''], Pb: [-0.13, 2, /ตะกั่ว/, 'lead', '#7F8792', ''], Cu: [0.34, 2, /ทองแดง/, 'copper', '#C77B4A', '#A9D2EE'], Ag: [0.80, 1, /เงิน/, 'silver', '#DDE1E6', ''] };
const mgGcd = (a, b) => (b ? mgGcd(b, a % b) : a);
function mgxCell(x, y, cx, cy) {
  const [a, c, ca, cc] = MG_METAL[x][0] <= MG_METAL[y][0] ? [x, y, cx, cy] : [y, x, cy, cx], za = MG_METAL[a][1], zc = MG_METAL[c][1], n = za * zc / mgGcd(za, zc), E0 = MG_METAL[c][0] - MG_METAL[a][0];
  return { a, c, za, zc, n, na: n / za, nc: n / zc, E0, E: E0 - 0.0592 / n * Math.log10(Math.pow(ca, n / za) / Math.pow(cc, n / zc)) };
}
/* a market with straight lines: Qd = a - bP + shift, Qs = c + dP */
const mgxMarket = (p, sh) => { const P = (p.a + (sh || 0) - p.c) / (p.b + p.d); return { P, Q: p.c + p.d * P }; };
/* from a DNA strand to mRNA to the amino acids (the standard code) */
const MG_CODE = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', MG_AA = { F: 'Phe', L: 'Leu', S: 'Ser', Y: 'Tyr', C: 'Cys', W: 'Trp', P: 'Pro', H: 'His', Q: 'Gln', R: 'Arg', I: 'Ile', M: 'Met', T: 'Thr', N: 'Asn', K: 'Lys', V: 'Val', A: 'Ala', D: 'Asp', E: 'Glu', G: 'Gly' };
const mgxCodon = (c) => MG_CODE['UCAG'.indexOf(c[0]) * 16 + 'UCAG'.indexOf(c[1]) * 4 + 'UCAG'.indexOf(c[2])];
const mgxRna = (tpl) => [...tpl].map((b) => ({ A: 'U', T: 'A', G: 'C', C: 'G' }[b])).join(''); /* the template read from 3' to 5' */
function mgxProtein(rna) { const at = rna.indexOf('AUG'), aa = []; let stop = false; if (at >= 0) for (let i = at; i + 3 <= rna.length; i += 3) { const k = mgxCodon(rna.slice(i, i + 3)); if (k === '*') { stop = true; break; } aa.push(MG_AA[k]); } return { at, aa, stop }; }

/* ---------- small things drawn more than once ---------- */
const mgCloud = (g, x, y, k, col, o) => { for (const [dx, dy, r] of [[-44, 6, 24], [-16, -10, 31], [20, -6, 28], [48, 8, 21], [4, 12, 28]]) g.dot(x + dx * k, y + dy * k, r * k + 1.6, MC.ink, { o: o * 0.55 }); for (const [dx, dy, r] of [[-44, 6, 24], [-16, -10, 31], [20, -6, 28], [48, 8, 21], [4, 12, 28]]) g.dot(x + dx * k, y + dy * k, r * k, col, { o }); };
const mgDrop = (g, x, y, r, col, o) => g.p(['M', x, y - r * 1.7, 'Q', x + r * 1.1, y - r * 0.2, x + r * 0.8, y + r * 0.35, 'Q', x, y + r * 1.4, x - r * 0.8, y + r * 0.35, 'Q', x - r * 1.1, y - r * 0.2, x, y - r * 1.7, 'Z'], { f: col, o });
/* two round cells joined or apart: one outline round both */
function mgCells(g, x, y, d, rx, ry, vert, f) { const P = d ? [[x - (vert ? 0 : d), y - (vert ? d : 0)], [x + (vert ? 0 : d), y + (vert ? d : 0)]] : [[x, y]]; for (const [a, b] of P) g.p(['O', a, b, rx, ry, 0], { s: '#7F9A6B', w: 5 }); for (const [a, b] of P) g.p(['O', a, b, rx, ry, 0], { f: f || '#F2F6E9' }); }

/* ---------- a cell dividing: every chromatid has a place in each phase and goes from one to the next ---------- */
function mgChrom(N, mei, i) {
  const n = N / 2, L0 = [54, 44, 35, 27], sum = (mei ? 1 : 2) * L0.slice(0, n).reduce((a, b) => a + b + 8, 0), k = Math.min(1.25, 236 / sum), len = (p) => L0[p] * k, cx = 360, cy = 246, out = [];
  let y0 = cy - sum * k / 2; const plate = [];
  if (mei) for (let p = 0; p < n; p++) { const h = len(p); plate.push(y0 + h / 2 + 4 * k); y0 += h + 8 * k; } else for (let j = 0; j < N; j++) { const h = len(j >> 1); plate.push(y0 + h / 2 + 4 * k); y0 += h + 8 * k; }
  const w2 = L0.slice(0, n).reduce((a, b) => a + b * 0.8 + 6, 0);
  for (let j = 0; j < N; j++) for (let c = 0; c < 2; c++) {
    const p = j >> 1, q = j & 1, s = c ? 1 : -1, L = len(p), a0 = (mgR(j, 1) - 0.5) * 2.4, r = 62, sp = [cx + Math.cos(j * 2.4 + 0.6) * r * (0.55 + 0.45 * mgR(j, 2)) * 1.25, cy + Math.sin(j * 2.4 + 0.6) * r];
    let o;
    if (i === 0) o = [sp[0] + s * 4 * Math.cos(a0), sp[1] + s * 4 * Math.sin(a0), a0, 0, L];
    else if (!mei) o = i === 1 ? [sp[0] + s * 5 * Math.cos(a0), sp[1] + s * 5 * Math.sin(a0), a0, 0, L] : i === 2 ? [cx + s * 5, plate[j], 0, 0, L] : i === 3 ? [cx + s * 96, cy + (plate[j] - cy) * 0.86, 0, s * 13, L] : [cx + s * 158, cy + (plate[j] - cy) * 0.62, 0, s * 6, L * 0.85];
    else {
      const side = (q ^ (p & 1)) ? 1 : -1, tet = [cx + (p % 2 ? 46 : -46) * (n > 1 ? 1 : 0), cy + (p < 2 ? (n > 2 ? -46 : 0) : 46)], S = L * 0.8; let xr = 0; for (let v = 0; v < p; v++) xr += L0[v] * 0.8 + 6; const px = (side) * 158 - w2 / 2 + xr + L0[p] * 0.4;
      if (i === 1) o = [tet[0] + (q ? 11 : -11) + s * 5, tet[1], 0, 0, L];
      else if (i === 2) o = [cx + side * 15 + s * 5, plate[p], 0, 0, L];
      else if (i === 3) o = [cx + side * 100 + s * 5, cy + (plate[p] - cy) * 0.9, 0, side * 8, L];
      else if (i === 4) o = [cx + side * 158 + s * 5, cy + (plate[p] - cy) * 0.68, 0, 0, L * 0.85];
      else if (i === 5) o = [cx + px, cy + s * 5, Math.PI / 2, 0, L0[p] * 0.8];
      else if (i === 6) o = [cx + px, cy + s * 48, Math.PI / 2, -s * 9, L0[p] * 0.8];
      else { const S2 = L0[p] * 0.62; o = [cx + side * 158 + (px - side * 158) * 0.72, cy + s * 78, Math.PI / 2, -s * 5, S2]; }
    }
    out.push({ p, q, c, o, swap: mei && ((q === 0 && c === 1) || (q === 1 && c === 0)) });
  }
  return out;
}
function mgDivide(g, m, s, mei) {
  const N = Math.min(8, m.p.n), last = mei ? 7 : 4, cx = 360, cy = 246, i = s.i, u = s.u, e = mgE(u, 0.08, 0.72), A = mgChrom(N, mei, Math.max(0, i - 1)), B = mgChrom(N, mei, i), cond = i === 0 ? 0 : i === 1 ? mgE(u, 0, 0.55) : i === last ? 1 - 0.35 * mgE(u, 0.6, 1) : 1;
  /* the cell */
  const two = (d, rx, ry, v) => mgCells(g, cx, cy, d, rx, ry, v);
  if (!mei) { if (i < 3) two(0, 156, 142); else if (i === 3) two(mgMix(0, 64, e), mgMix(156, 132, e), mgMix(142, 136, e)); else two(mgMix(64, 158, e), mgMix(132, 116, e), mgMix(136, 122, e)); }
  else if (i < 3) two(0, 156, 142); else if (i === 3) two(mgMix(0, 64, e), mgMix(156, 132, e), mgMix(142, 136, e)); else if (i < 6) two(i === 4 ? mgMix(64, 158, e) : 158, i === 4 ? mgMix(132, 118, e) : 118, i === 4 ? mgMix(136, 124, e) : 124);
  else for (const sd of [-1, 1]) mgCells(g, cx + sd * 158, cy, i === 6 ? mgMix(0, 34, e) : mgMix(34, 78, e), i === 6 ? mgMix(118, 104, e) : mgMix(104, 92, e), i === 6 ? mgMix(124, 96, e) : mgMix(96, 72, e), 1);
  /* the nucleus is there before and after */
  const env = (x, y, r, o) => g.p(['O', x, y, r * 1.25, r, 0], { s: '#7A6FA0', w: 2.5, d: [9, 7], f: '#EFEAF6', o });
  if (i === 0) env(cx, cy, 92, 1); if (i === 1) env(cx, cy, 92, 1 - mgE(u, 0.45, 0.85)); if (!mei && i === 4) for (const sd of [-1, 1]) env(cx + sd * 158, cy, 74, mgE(u, 0.55, 0.95)); if (mei && i === 7) for (const sx of [-1, 1]) for (const sy of [-1, 1]) env(cx + sx * 158, cy + sy * 78, 46, mgE(u, 0.55, 0.95));
  /* the threads that pull */
  const pull = !mei ? (i === 2 || i === 3) : (i === 2 || i === 3 || i === 5 || i === 6), out = A.map((a, j) => { const b = B[j], f = i ? e : 1; return Object.assign({}, b, { o: a.o.map((v, k) => (k === 2 ? mgMix(v, b.o[2], f) : mgMix(v, b.o[k], f))) }); });
  if (pull) { const fo = i === 2 || (mei && i === 5) ? mgE(u, 0.2, 0.7) : 1 - 0.8 * mgE(u, 0.8, 1); for (const h of out) { const sd = h.o[0] < cx ? -1 : 1, up = h.c ? 1 : -1; const P = mei && i > 4 ? [cx + sd * 158, cy + up * 112] : [cx + (mei ? sd : (h.c ? 1 : -1)) * 142, cy]; g.p(['M', P[0], P[1], 'L', h.o[0], h.o[1]], { s: '#B7A05A', w: 1.3, o: 0.75 * fo }); g.dot(P[0], P[1], 4.5, '#B7A05A', { o: fo }); } }
  /* the chromosomes: one parent blue, the other red */
  const copy = i === 0 ? mgE(u, 0.25, 0.7) : 1, cross = mei ? (i === 1 ? mgE(u, 0.6, 0.85) : i > 1 ? 1 : 0) : 0, col = ['#3B6FB6', '#C8504A'];
  for (const h of out) {
    const [x, y, a, bend, L] = h.o, ca = Math.cos(a), sa = Math.sin(a), wig = (1 - cond) * 11, P = [], op = h.c ? copy : 1; if (op < 0.02) continue;
    for (let k = 0; k <= 8; k++) { const t = k / 8 * 2 - 1, lx = bend * (1 - t * t) + wig * Math.sin(k * 1.9 + h.p), ly = t * L / 2 * (1 + 0.5 * (1 - cond)); P.push([x + lx * ca - ly * sa, y + lx * sa + ly * ca]); }
    const w = mgMix(2.6, 8.5, cond); g.cv(P, { s: col[h.q], w, o: op }); if (h.swap && cross > 0.02) g.cv(P.slice(6), { s: col[1 - h.q], w: w + 0.6, o: cross }); if (cond > 0.5) g.dot(P[4][0], P[4][1], 3.1, '#FFFEFA', { o: 0.9 * op });
  }
  const sm = (t, x, y) => g.t(t, x, y, 16, { a: 'middle', c: MC.mut });
  if (i === 2) sm(tr('แนวกลางเซลล์', 'middle of the cell'), cx, 402); if (mei && i === 1 && cross > 0.5) sm(tr('แลกเปลี่ยนชิ้นส่วน', 'pieces exchanged'), cx, 402); if (m.p.n > 8) g.t(tr('วาดให้ดู 8 แท่ง', '8 are drawn'), 700, 396, 14, { a: 'end', c: MC.mut });
}
const mgDivRead = (m, s, mei) => { const [c, t, k, per] = (mei ? mgxMeiosis : mgxMitosis)(m.p.n, s.i, s.u), o = []; if (k > 1) o.push([tr('เซลล์', 'cells'), k], [tr('โครโมโซมต่อเซลล์', 'chromosomes per cell'), per]); else o.push([tr('โครโมโซม', 'chromosomes'), c]); if (t) o.push([k > 1 ? tr('โครมาทิดต่อเซลล์', 'chromatids per cell') : tr('โครมาทิด', 'chromatids'), t / k]); return o; };
const mgPar2n = (m) => [['n', tr('จำนวนโครโมโซม 2n', 'chromosomes 2n'), 2, Math.max(8, (m && m.p && m.p.n) || 0), 2, 4]];

/* ---------- the thirteen ---------- */
const MG_T = {
  water: {
    ti: () => tr('วัฏจักรของน้ำ', 'The water cycle'), en: 'The water cycle', still: [2, 0.7],
    par: () => [['T', tr('อุณหภูมิ (°C)', 'temperature (°C)'), 5, 40, 1, 28]],
    steps: () => [[tr('ระเหยและคายน้ำ', 'evaporation'), tr('ความร้อนจากดวงอาทิตย์ทำให้น้ำระเหยเป็นไอ พืชก็คายน้ำออกทางใบ', 'Heat from the sun turns water into vapour. Plants give off vapour through their leaves too.')], [tr('ควบแน่น', 'condensation'), tr('ไอน้ำลอยขึ้นไปเจออากาศเย็น จึงควบแน่นเป็นละอองน้ำ รวมกันเป็นเมฆ', 'Rising vapour meets cold air and condenses into tiny drops that gather as cloud.')], [tr('หยาดน้ำฟ้า', 'precipitation'), tr('ละอองน้ำรวมกันจนหนัก ตกลงมาเป็นฝน หิมะ หรือลูกเห็บ', 'Drops join until they are heavy and fall as rain, snow or hail.')], [tr('ไหลกลับ', 'return'), tr('น้ำไหลตามผิวดินลงแม่น้ำและทะเล บางส่วนซึมเป็นน้ำใต้ดิน แล้ววัฏจักรเริ่มใหม่', 'Water runs over the land to rivers and the sea, some seeps underground, and the cycle starts again.')]],
    read: (m) => [[tr('ไอน้ำที่อากาศรับได้มากที่สุด', 'most vapour the air can hold'), mgU(mgN(mgxVapour(m.p.T)), 'hPa')]],
    draw(g, m, s) {
      const { i, u, k } = s, wet = mgxVapour(m.p.T) / mgxVapour(40), rain = i === 2 ? mgE(u, 0.2, 0.4) * (1 - 0.6 * mgE(u, 0.92, 1)) : 0, flow = i === 3 ? 1 : i === 2 ? mgE(u, 0.6, 1) * 0.7 : 0.25;
      if (!MG_BARE) g.p(['R', 14, 78, 692, 324, 10], { f: MC.sky });
      /* sun */ for (let j = 0; j < 12; j++) { const a = j / 12 * 6.2832 + k * 0.12; g.p(['M', 82 + Math.cos(a) * 36, 134 + Math.sin(a) * 36, 'L', 82 + Math.cos(a) * 46, 134 + Math.sin(a) * 46], { s: MC.sun, w: 3.5 }); } g.dot(82, 134, 28, MC.sun, { s: '#C98E1E', w: 2 });
      /* the land over its water-holding layer */
      g.p(['M', 300, 402, 'L', 330, 326, 'Q', 430, 306, 500, 254, 'Q', 566, 196, 612, 192, 'Q', 652, 196, 706, 246, 'L', 706, 402, 'Z'], { f: '#BFD0A2' }); g.p(['M', 330, 326, 'Q', 430, 306, 500, 254, 'Q', 566, 196, 612, 192, 'Q', 652, 196, 706, 246], { s: '#5E7B4A', w: 3 });
      g.p(['M', 306, 402, 'L', 322, 356, 'Q', 470, 346, 706, 320, 'L', 706, 402, 'Z'], { f: MC.earth }); g.p(['M', 314, 378, 'Q', 480, 372, 706, 348, 'L', 706, 380, 'Q', 480, 398, 308, 398, 'Z'], { f: '#7FA9C6', o: 0.45 + 0.4 * flow });
      const riv = mgWay('wRiver', [[596, 196], [560, 226], [540, 262], [470, 290], [410, 318], [326, 330]]), gnd = mgWay('wGround', [[640, 222], [650, 300], [600, 366], [460, 384], [318, 390]]);
      g.p(riv.d, { s: '#5E9CC6', w: 9 }); g.p(riv.d, { s: '#A8D0E8', w: 4, d: [10, 12] });
      /* sea */ const W0 = []; for (let x = 14; x <= 332; x += 26.5) W0.push([x, 322 + 3 * Math.sin(x * 0.07 + k * 1.6)]); g.p(mgCurve(W0).concat(['L', 332, 402, 'L', 14, 402, 'Z']), { f: MC.sea }); g.cv(W0, { s: '#3E7FAE', w: 2.5 });
      for (let j = 0; j < 3; j++) { const x = 40 + j * 92, y = 350 + (j % 2) * 16; g.p(['M', x, y, 'Q', x + 14, y - 6, x + 28, y, 'Q', x + 42, y + 6, x + 56, y], { s: '#5E9CC6', w: 2 }); }
      /* trees */ for (const [x, y, r] of [[448, 294, 17], [482, 274, 20], [668, 212, 18]]) { g.p(['M', x, y, 'L', x, y - r * 1.2], { s: '#7A5A3A', w: 5 }); g.dot(x, y - r * 1.9, r, '#7FAE6E', { s: '#4B7A46', w: 2 }); }
      /* vapour: how much follows how much the air can hold at this temperature */
      const nv = Math.max(3, Math.round(26 * wet)), vo = i === 0 ? 0.95 : i === 1 ? 0.6 : 0.28;
      for (let j = 0; j < nv; j++) { const f = (k * 0.14 + mgR(j, 1)) % 1, x = 34 + mgR(j, 2) * 270 + 9 * Math.sin(f * 9 + j), y = 316 - f * 178; g.dot(x, y, 3.6, '#4F93C4', { o: vo * Math.min(1, f * 6) * (1 - mgE(f, 0.7, 1)) }); }
      for (let j = 0; j < Math.round(8 * wet) + 1; j++) { const f = (k * 0.16 + mgR(j, 5)) % 1; g.dot(468 + (mgR(j, 6) - 0.5) * 60, 236 - f * 74, 3, '#4F93C4', { o: vo * 0.9 * Math.min(1, f * 6) * (1 - f) }); }
      /* cloud */
      const cs = i === 0 ? 0 : i === 1 ? mgE(u, 0.05, 0.75) : i === 2 ? 1 : 1 - 0.45 * mgE(u, 0, 0.8), cx = i <= 1 ? mgMix(214, 300, mgE(u, 0.4, 1) * (i === 1 ? 1 : 0)) : i === 2 ? mgMix(300, 540, mgE(u, 0, 0.3)) : mgMix(540, 590, mgE(u, 0, 1)), dark = i === 2 ? mgE(u, 0.05, 0.4) : i === 3 ? 0.6 - 0.6 * mgE(u, 0, 0.6) : 0, sh = (a, b) => Math.round(mgMix(a, b, dark)).toString(16).padStart(2, '0');
      if (rain) for (let j = 0; j < Math.round(14 + 30 * wet); j++) { const f = (k * 0.95 + mgR(j, 3)) % 1, x = cx - 62 + mgR(j, 4) * 124, y0 = 142, y1 = 196 + Math.max(0, (612 - x)) * 0.42; g.p(['M', x, y0 + f * (y1 - y0), 'L', x - 3, y0 + f * (y1 - y0) + 11], { s: '#3E7FAE', w: 2.6, o: rain * 0.9 }); }
      if (cs > 0.02) mgCloud(g, cx, 122, 0.3 + 0.85 * cs, '#' + sh(255, 178) + sh(255, 190) + sh(255, 204), Math.min(1, cs * 1.6));
      /* running back */
      for (let j = 0; j < 7; j++) { const p = riv.at((k * 0.13 + j / 7) % 1); mgDrop(g, p[0], p[1] - 2, 4.6, '#2F6FB0', flow); const q = gnd.at((k * 0.06 + j / 7) % 1); mgDrop(g, q[0], q[1], 4, '#2F6FB0', flow * 0.9); }
      const lab = (t, x, y, on) => g.t(t, x, y, on ? 20 : 16, { b: on, c: on ? '#1F5688' : MC.mut, a: 'middle', o: on ? 1 : 0.85 });
      if (i === 0) { g.ar(170, 300, 170, 216, '#2F6FB0', 4); g.ar(468, 214, 468, 160, '#2F6FB0', 4); lab(tr('การระเหย', 'evaporation'), 176, 198, 1); lab(tr('การคายน้ำ', 'transpiration'), 468, 144, 1); }
      if (i === 1) lab(tr('การควบแน่น', 'condensation'), 252, 202, 1); if (i === 2) lab(tr('ฝน', 'rain'), 408, 196, 1);
      if (i === 3) { lab(tr('น้ำผิวดิน', 'surface water'), 420, 268, 1); lab(tr('น้ำใต้ดิน', 'groundwater'), 520, 392, 1); }
    }
  },
  mitosis: {
    ti: () => tr('การแบ่งเซลล์แบบไมโทซิส', 'Mitosis'), en: 'Mitosis', still: [3, 0.8], par: mgPar2n,
    steps: (m) => [[tr('อินเตอร์เฟส', 'interphase'), tr('ก่อนแบ่ง เซลล์จำลอง DNA แต่ละโครโมโซมจึงมีสองโครมาทิดที่เหมือนกัน', 'Before dividing, the cell copies its DNA, so each chromosome has two identical chromatids.')], [tr('โพรเฟส', 'prophase'), tr('โครโมโซมขดสั้นและหนาจนเห็นเป็นแท่ง เยื่อหุ้มนิวเคลียสสลายไป', 'Chromosomes coil short and thick, and the nuclear envelope breaks down.')], [tr('เมทาเฟส', 'metaphase'), tr('โครโมโซมเรียงแถวเดียวที่แนวกลางเซลล์ เส้นใยสปินเดิลจับที่เซนโทรเมียร์', 'Chromosomes line up in one row, with spindle fibres on their centromeres.')], [tr('แอนาเฟส', 'anaphase'), tr('โครมาทิดแยกจากกันไปคนละขั้วเซลล์ จำนวนโครโมโซมจึงเป็น ' + 2 * m.p.n + ' ชั่วขณะ', 'Chromatids part to opposite poles, so for a moment there are ' + 2 * m.p.n + ' chromosomes.')], [tr('เทโลเฟสและแบ่งไซโทพลาซึม', 'telophase and cytokinesis'), tr('ได้สองเซลล์ แต่ละเซลล์มี 2n = ' + m.p.n + ' เท่าเซลล์เดิมและเหมือนกัน', 'Two identical cells, each with 2n = ' + m.p.n + ' as before.')]],
    read: (m, s) => mgDivRead(m, s, false), draw: (g, m, s) => mgDivide(g, m, s, false)
  },
  meiosis: {
    ti: () => tr('การแบ่งเซลล์แบบไมโอซิส', 'Meiosis'), en: 'Meiosis', still: [3, 0.9], par: mgPar2n,
    steps: (m) => [[tr('อินเตอร์เฟส', 'interphase'), tr('เซลล์จำลอง DNA หนึ่งครั้ง สีน้ำเงินมาจากพ่อ สีแดงมาจากแม่', 'DNA is copied once. Blue comes from the father, red from the mother.')], [tr('โพรเฟส I', 'prophase I'), tr('โครโมโซมคู่เหมือนมาแนบกันเป็นคู่ และแลกเปลี่ยนชิ้นส่วนกัน (ครอสซิงโอเวอร์)', 'Homologous chromosomes pair and exchange pieces (crossing over).')], [tr('เมทาเฟส I', 'metaphase I'), tr('คู่เหมือนเรียงเป็นคู่ที่แนวกลางเซลล์ แต่ละคู่หันข้างใดก็ได้', 'The pairs line up in the middle, each facing either way.')], [tr('แอนาเฟส I', 'anaphase I'), tr('คู่เหมือนแยกจากกัน โครมาทิดของแต่ละแท่งยังติดกันอยู่', 'The pairs part. The chromatids of each chromosome stay together.')], [tr('เทโลเฟส I', 'telophase I'), tr('ได้สองเซลล์ จำนวนโครโมโซมลดครึ่งหนึ่ง เหลือ n = ' + m.p.n / 2, 'Two cells with half the number, n = ' + m.p.n / 2 + '.')], [tr('เมทาเฟส II', 'metaphase II'), tr('แบ่งครั้งที่สองโดยไม่จำลอง DNA อีก โครโมโซมเรียงที่แนวกลางของแต่ละเซลล์', 'The second division starts with no new copying.')], [tr('แอนาเฟส II', 'anaphase II'), tr('โครมาทิดแยกจากกันไปคนละขั้ว คล้ายไมโทซิส', 'Chromatids part to opposite poles, as in mitosis.')], [tr('เทโลเฟส II', 'telophase II'), tr('ได้สี่เซลล์ แต่ละเซลล์มี n = ' + m.p.n / 2 + ' และมียีนต่างกัน', 'Four cells, each with n = ' + m.p.n / 2 + ' and different genes.')]],
    read: (m, s) => mgDivRead(m, s, true), draw: (g, m, s) => mgDivide(g, m, s, true)
  },
  blood: {
    ti: () => tr('การไหลเวียนเลือด', 'Blood circulation'), en: 'Blood circulation', still: [3, 0.6],
    par: () => [['hr', tr('อัตราการเต้นของหัวใจ (ครั้งต่อนาที)', 'heart rate (beats per minute)'), 50, 180, 5, 75]],
    steps: () => [[tr('กลับเข้าหัวใจ', 'back to the heart'), tr('เลือดที่มีออกซิเจนต่ำจากร่างกายไหลเข้าหัวใจห้องบนขวา (วาดสีน้ำเงิน เลือดจริงสีแดงคล้ำ)', 'Blood low in oxygen returns to the right atrium (drawn blue, really dark red).')], [tr('ไปปอด', 'to the lungs'), tr('ลงสู่ห้องล่างขวา แล้วถูกบีบออกทางหลอดเลือดพัลโมนารีอาร์เตอรีไปปอด', 'The right ventricle pumps it through the pulmonary artery to the lungs.')], [tr('แลกเปลี่ยนแก๊ส', 'gas exchange'), tr('ที่ปอด เลือดรับออกซิเจนและคายคาร์บอนไดออกไซด์', 'In the lungs blood takes in oxygen and gives off carbon dioxide.')], [tr('เข้าหัวใจซีกซ้าย', 'to the left side'), tr('เลือดที่มีออกซิเจนสูงกลับเข้าห้องบนซ้าย แล้วลงห้องล่างซ้ายซึ่งมีผนังหนาที่สุด', 'Blood rich in oxygen enters the left atrium, then the left ventricle, whose wall is thickest.')], [tr('ไปเลี้ยงร่างกาย', 'to the body'), tr('ห้องล่างซ้ายบีบเลือดออกทางเอออร์ตาไปทั่วร่างกาย เซลล์รับออกซิเจนไปใช้', 'The left ventricle pumps it through the aorta to the body, whose cells use the oxygen.')]],
    read: (m) => [[tr('เลือดที่หัวใจบีบออก', 'heart output'), mgU(mgN(m.p.hr * 0.07), tr('ลิตรต่อนาที', 'L/min'))], [tr('คิดที่ครั้งละ', 'at each beat'), mgU(70, 'mL')]],
    draw(g, m, s) {
      const { i, u, k } = s, B = '#4F78B5', R = '#CC4B43', f = (k * m.p.hr / 60) % 1, at = 1 - 0.1 * Math.sin(Math.PI * mgClamp(f / 0.18, 0, 1)), ve = 1 - 0.13 * Math.sin(Math.PI * mgClamp((f - 0.16) / 0.36, 0, 1));
      const W = [mgWay('b0', [[356, 374], [250, 376], [176, 366], [166, 300], [168, 226], [230, 210], [318, 212]]), mgWay('b1', [[318, 212], [326, 244], [322, 270], [270, 282], [234, 262], [230, 200], [236, 142], [300, 116]]), mgWay('b2', [[300, 116], [330, 100], [390, 100], [420, 116]]), mgWay('b3', [[420, 116], [486, 142], [492, 196], [452, 212], [402, 212]]), mgWay('b4', [[402, 212], [396, 244], [400, 270], [470, 284], [548, 296], [556, 348], [530, 374], [440, 376], [356, 374]])], col = [B, B, null, R, R];
      /* lungs, body */
      const lung = (x, d) => g.p(['M', x, 84, 'C', x + d * 40, 78, x + d * 66, 120, x + d * 62, 152, 'C', x + d * 40, 166, x + d * 8, 158, x, 146, 'Z'], { f: '#F3D3CF', s: '#B9736C', w: 2.5 }); lung(354, -1); lung(366, 1); g.t(tr('ปอด', 'lungs'), 360, 178, 17, { a: 'middle', c: MC.mut });
      g.p(['R', 262, 352, 196, 44, 20], { f: '#F4E3CC', s: '#B59468', w: 2.5 });
      [0, 1, 3, 4].forEach((j) => { const on = j === i, d = W[j].d; g.p(d, { s: MC.paper, w: 20 }); g.p(d, { s: col[j], w: 15, o: on ? 0.55 : 0.2 }); if (j === 1) g.p(['M', 168, 226, 'L', 168, 226], { s: B, w: 1, o: 0 }); });
      g.p(['M', 300, 116, 'Q', 360, 84, 420, 116], { s: '#A65A86', w: 12, o: i === 2 ? 0.6 : 0.25 });
      /* the heart: its right side is on the left of the picture */
      g.p(['M', 360, 190, 'C', 312, 168, 268, 192, 276, 240, 'C', 282, 284, 336, 316, 366, 330, 'C', 402, 314, 446, 280, 446, 236, 'C', 448, 190, 404, 170, 360, 190, 'Z'], { f: '#EBB5AC', s: '#8E3F39', w: 3.5 });
      const ch = (x, y, rx, ry, z, c, on) => g.p(['O', x, y, rx * z, ry * z, 0], { f: c, s: on ? MC.ink : '#8E3F39', w: on ? 3.2 : 1.8 });
      ch(318, 212, 27, 21, at, '#A9C1E2', i === 0); ch(322, 268, 25, 32, ve, '#A9C1E2', i === 1); ch(402, 212, 27, 21, at, '#F2A9A2', i === 3); ch(398, 268, 23, 32, ve, '#F2A9A2', i === 3 || i === 4); g.p(['M', 361, 192, 'L', 363, 318], { s: '#8E3F39', w: 5 });
      g.p(['M', 421, 246, 'Q', 440, 280, 398, 306], { s: '#8E3F39', w: 6, o: 0.55 });
      /* the blood, faster when the heart puts out more */
      const N = 8, sp = 0.17 * m.p.hr / 75; W.forEach((w, j) => { const n = Math.round(N * w.len / 330); for (let q = 0; q < n; q++) { const t = (k * sp * 330 / w.len + q / n) % 1, p = w.at(t), c = j === 2 ? (t < 0.5 ? B : R) : j === 4 && t > 0.94 ? B : col[j]; g.dot(p[0], p[1], j === i ? 5.4 : 3.8, c, { o: j === i ? 1 : 0.55 }); } });
      if (i === 2) for (let j = 0; j < 6; j++) { const t = (k * 0.45 + j / 6) % 1, o2 = j % 2, y = o2 ? mgMix(50, 100, t) : mgMix(100, 50, t), x = 318 + j * 17; g.t(o2 ? 'O\u2082' : 'CO\u2082', x, y + 20, 14, { a: 'middle', b: 1, c: o2 ? R : '#5C6B7C', o: Math.sin(Math.PI * t) }); }
      if (i === 4) for (let j = 0; j < 4; j++) { const t = (k * 0.4 + j / 4) % 1; g.t('O\u2082', 296 + j * 42, 386 + t * 18, 14, { a: 'middle', b: 1, c: R, o: Math.sin(Math.PI * t) }); }
      g.t(tr('ร่างกาย', 'body'), 360, 380, 17, { a: 'middle', c: MC.ink, h: '#F4E3CC' });
      const L = (t, x, y, a, on) => g.t(t, x, y, on ? 17 : 14.5, { a, b: on, c: on ? MC.ink : MC.mut });
      L(tr('ห้องบนขวา', 'right atrium'), 150, 246, 'end', i === 0); L(tr('ห้องล่างขวา', 'right ventricle'), 212, 302, 'end', i === 1); L(tr('ห้องบนซ้าย', 'left atrium'), 508, 218, 'start', i === 3); L(tr('ห้องล่างซ้าย', 'left ventricle'), 512, 262, 'start', i >= 3);
      for (const [x1, y1, x2, y2] of [[154, 241, 292, 216], [216, 297, 299, 276], [504, 213, 430, 212], [508, 257, 422, 268]]) g.p(['M', x1, y1, 'L', x2, y2], { s: '#8A94A3', w: 1.1 });
      L(tr('พัลโมนารีอาร์เตอรี', 'pulmonary artery'), 222, 136, 'end', i === 1); L(tr('พัลโมนารีเวน', 'pulmonary vein'), 500, 146, 'start', i === 3); L(tr('เวนาคาวา', 'vena cava'), 152, 340, 'end', i === 0); L(tr('เอออร์ตา', 'aorta'), 570, 336, 'start', i === 4); void u;
    }
  },
  digest: {
    ti: () => tr('การย่อยอาหาร', 'Digestion'), en: 'Digestion', still: [3, 0.6], par: () => [],
    steps: () => [[tr('ปาก', 'mouth'), tr('ฟันบดอาหารให้เล็กลง อะไมเลสในน้ำลายเริ่มย่อยแป้งเป็นมอลโทส', 'Teeth grind food. Amylase in saliva starts turning starch into maltose.')], [tr('หลอดอาหาร', 'oesophagus'), tr('กล้ามเนื้อหดตัวเป็นช่วง ๆ (เพอริสทัลซิส) ดันอาหารลง ไม่มีการย่อยทางเคมี', 'Muscle squeezes food down in waves (peristalsis). No chemical digestion happens here.')], [tr('กระเพาะอาหาร', 'stomach'), tr('กรดไฮโดรคลอริกทำให้ pH ราว 2 เพปซินจึงย่อยโปรตีนเป็นเพปไทด์สั้นลง', 'Hydrochloric acid brings the pH to about 2, and pepsin cuts protein into peptides.')], [tr('ลำไส้เล็ก', 'small intestine'), tr('น้ำดีช่วยให้ไขมันแตกตัว เอนไซม์จากตับอ่อนและลำไส้ย่อยจนเป็นโมเลกุลเล็ก แล้วดูดซึมผ่านวิลไล', 'Bile breaks up fat. Enzymes finish digestion, and small molecules are absorbed through the villi.')], [tr('ลำไส้ใหญ่', 'large intestine'), tr('ดูดน้ำและแร่ธาตุกลับ กากอาหารจึงข้นขึ้น', 'Water and minerals are taken back, so what is left thickens.')], [tr('ไส้ตรงและทวารหนัก', 'rectum and anus'), tr('กากอาหารรวมกันที่ไส้ตรง แล้วถ่ายออกทางทวารหนัก', 'Waste gathers in the rectum and leaves through the anus.')]],
    read: () => [],
    draw(g, m, s) {
      const { i, u, k } = s, on = (j) => ({ f: j === i ? '#F0A58F' : '#F6DDD3', s: j === i ? '#A33E2A' : '#B98F81', w: j === i ? 3.2 : 2 });
      /* the body */
      g.p(['M', 176, 402, 'C', 158, 330, 150, 260, 158, 214, 'C', 166, 180, 196, 172, 218, 166, 'L', 218, 146, 'C', 188, 128, 186, 78, 226, 70, 'C', 268, 62, 292, 88, 288, 112, 'L', 296, 126, 'L', 284, 132, 'C', 284, 148, 272, 154, 258, 154, 'L', 260, 166, 'C', 300, 172, 334, 182, 342, 214, 'C', 352, 262, 344, 332, 328, 402, 'Z'], { f: '#FBF1E6', s: '#C9B299', w: 2.5 });
      const way = mgWay('dig', [[288, 122], [262, 124], [246, 134], [246, 170], [248, 206], [270, 226], [282, 246], [262, 262], [236, 262], [222, 284], [262, 292], [286, 302], [252, 312], [222, 320], [262, 330], [280, 338], [240, 344], [206, 344], [198, 316], [198, 284], [210, 274], [250, 276], [298, 274], [308, 288], [308, 330], [298, 358], [262, 362], [250, 376], [250, 398]]);
      const small = [[236, 262], [222, 284], [262, 292], [286, 302], [252, 312], [222, 320], [262, 330], [280, 338], [240, 344], [208, 344]], large = [[204, 346], [198, 316], [198, 284], [210, 274], [250, 276], [298, 274], [308, 288], [308, 330], [298, 356], [262, 360]];
      g.cv([[250, 158], [246, 170], [248, 206], [256, 216]], { s: on(1).s, w: 15 }); g.cv([[250, 158], [246, 170], [248, 206], [256, 216]], { s: on(1).f, w: 10 });
      g.p(['M', 288, 122, 'C', 270, 112, 246, 114, 240, 132, 'C', 238, 148, 252, 150, 260, 142, 'C', 268, 134, 280, 134, 288, 126, 'Z'], on(0));
      g.cv(large, { s: on(4).s, w: 23 }); g.cv(large, { s: on(4).f, w: 18 }); g.cv(small, { s: on(3).s, w: 14 }); g.cv(small, { s: on(3).f, w: 10 });
      g.p(['M', 252, 212, 'C', 266, 196, 304, 204, 304, 232, 'C', 304, 258, 272, 272, 240, 268, 'C', 230, 264, 232, 254, 242, 254, 'C', 258, 254, 264, 244, 262, 234, 'C', 260, 226, 252, 224, 252, 212, 'Z'], on(2));
      g.p(['M', 176, 222, 'C', 190, 200, 236, 206, 244, 226, 'C', 236, 244, 196, 252, 180, 250, 'Z'], { f: i === 3 ? '#D9A187' : '#EBD3C4', s: '#A57F6B', w: 2 }); g.p(['M', 250, 360, 'L', 250, 398], { s: on(5).s, w: 21 }); g.p(['M', 250, 360, 'L', 250, 398], { s: on(5).f, w: 16 });
      const A = [0, 0.09, 0.2, 0.3, 0.62, 0.95], Z = [0.09, 0.2, 0.29, 0.62, 0.95, 1], p0 = mgMix(A[i], Z[i], mgE(u, 0.05, 0.95)), size = [8, 8, 7, 5, 5, 6][i];
      for (let j = 0; j < (i === 2 || i === 3 ? 5 : 1); j++) { const p = way.at(p0 - j * 0.018); g.dot(p[0], p[1], size * (i === 2 || i === 3 ? 0.62 : 1), i > 3 ? '#8A6240' : '#D99A3C', { s: '#7A4E1E', w: 1.6 }); }
      const lab = [[298, 122], [262, 190], [308, 232], [290, 300], [320, 316], [264, 384]][i];
      /* what happens there, seen close */
      g.p(['M', lab[0], lab[1], 'L', 408, 236], { s: '#A33E2A', w: 1.6, d: [5, 5] }); g.p(['R', 404, 78, 298, 322, 22], { f: '#FFFFFF', s: '#A33E2A', w: 2.5 });
      const X = 553, bead = (x, y, r, c) => g.dot(x, y, r, c, { s: 'rgba(43,52,64,0.55)', w: 1.4 }), t2 = (t, y, o) => g.t(t, X, y, 17, Object.assign({ a: 'middle', c: MC.ink, h: '#FFFFFF' }, o || {})), cut = mgE(u, 0.25, 0.8);
      const chain = (y, n, c, per, tag) => { for (let j = 0; j < n; j++) { const gr = Math.floor(j / per), G = Math.ceil(n / per), x = X + (j - (n - 1) / 2) * 21 + (gr - (G - 1) / 2) * 12 * cut, yy = y + Math.sin(gr * 2 + k * 2) * 5 * cut; if (j % per && 1) g.p(['M', x - 21, yy, 'L', x, yy], { s: '#8A94A3', w: 3 }); else if (j && cut < 0.5) g.p(['M', x - 21 - 12 * cut, yy, 'L', x, yy], { s: '#8A94A3', w: 3, o: 1 - 2 * cut }); bead(x, yy, 9, c); } if (tag) t2(tag, y - 24, { c: MC.mut, }); };
      if (i === 0) { t2(tr('แป้ง', 'starch'), 126, { b: 1 }); chain(170, 10, '#F2CF78', 2); chain(218, 8, '#F2CF78', 2); chain(262, 10, '#F2CF78', 2); const x = 440 + (k * 60) % 230; g.p(['O', x, 306, 21, 16, 0], { f: '#8CC0A0', s: '#3F7A56', w: 2 }); t2(tr('อะไมเลส', 'amylase'), 342, { c: '#2F6B48', b: 1 }); t2(cut > 0.6 ? tr('ได้มอลโทส', 'maltose') : tr('แป้งเป็นสายยาว', 'starch is a long chain'), 376, { c: MC.mut }); }
      else if (i === 1) { const L = [], R = [], b = mgE(u, 0, 1) * 270 + 96; for (let y = 90; y <= 390; y += 15) { const w = 34 + 14 * Math.exp(-Math.pow((y - b) / 24, 2)) - 20 * Math.exp(-Math.pow((y - b + 46) / 24, 2)); L.push([X - w, y]); R.push([X + w, y]); } g.cv(L, { s: '#C26B57', w: 12 }); g.cv(R, { s: '#C26B57', w: 12 }); g.p(['O', X, b, 30, 22, 0], { f: '#D99A3C', s: '#7A4E1E', w: 2.5 }); g.ar(X + 76, 170, X + 76, 270, '#A33E2A', 4); g.t(tr('บีบตัว', 'squeeze'), X - 62, b - 40, 16, { a: 'end', c: '#A33E2A', h: '#FFFFFF' }); }
      else if (i === 2) { t2(tr('โปรตีน', 'protein'), 126, { b: 1 }); chain(170, 12, '#D98FA6', 4); chain(222, 9, '#D98FA6', 3); const x = 440 + (k * 60) % 230; g.p(['O', x, 270, 21, 16, 0], { f: '#C9B6E4', s: '#6B4E9C', w: 2 }); t2(tr('เพปซิน', 'pepsin'), 308, { c: '#6B4E9C', b: 1 }); t2(tr('กรดทำให้ pH ราว 2', 'acid: pH about 2'), 342, { c: MC.mut }); for (let j = 0; j < 7; j++) g.t('H\u207a', 439 + j * 38, 372 + Math.sin(k * 2 + j * 2.1) * 8, 14, { c: MC.red, a: 'middle', h: '#FFFFFF' }); }
      else if (i === 3) { const d = ['M', 416, 392, 'L', 416, 330]; for (let j = 0; j < 4; j++) { const x = 416 + j * 69; d.push('L', x + 10, 330, 'C', x + 10, 226, x + 52, 226, x + 52, 330, 'L', x + 69, 330); } d.push('L', 692, 392, 'Z'); g.p(d, { f: '#F4C4B6', s: '#A5523F', w: 2.5 }); for (let j = 0; j < 4; j++) { const x = 447 + j * 69; g.p(['M', x - 7, 388, 'C', x - 7, 260, x + 7, 260, x + 7, 388], { s: '#CC4B43', w: 3.5 }); }
        const C = ['#F2CF78', '#D98FA6', '#9CC7A0']; for (let j = 0; j < 15; j++) { const c = j % 3, t = mgClamp(mgE(u, 0.12 + mgR(j, 1) * 0.5, 0.42 + mgR(j, 1) * 0.55), 0, 1), v = Math.floor(mgR(j, 2) * 4), x0 = 432 + mgR(j, 3) * 244, y0 = 176 + mgR(j, 4) * 50, x1 = 447 + v * 69, y1 = 286 + mgR(j, 5) * 60; bead(mgMix(x0, x1, t), mgMix(y0 + Math.sin(k * 2 + j) * 5, y1, t), 7.5, C[c]); }
        [[tr('กลูโคส', 'glucose'), 454], [tr('กรดอะมิโน', 'amino acids'), 548], [tr('กรดไขมัน', 'fatty acids'), 644]].forEach(([t, x], c) => { bead(x, 104, 8, C[c]); g.t(t, x, 132, 15, { a: 'middle', h: '#FFFFFF' }); }); t2(tr('วิลไล มีหลอดเลือดฝอย', 'villi with capillaries'), 376, { b: 1, h: '#F4C4B6' }); }
      else if (i === 4) { g.p(['R', 424, 170, 258, 110, 40], { f: '#F6DDD3', s: '#A33E2A', w: 3 }); const dry = mgE(u, 0, 1); g.p(['O', X, 226, mgMix(104, 74, dry), mgMix(38, 26, dry), 0], { f: '#A97E52', s: '#6E4A28', w: 2.5 }); for (let j = 0; j < 10; j++) { const t = (k * 0.32 + mgR(j, 1)) % 1, x = 446 + mgR(j, 2) * 214, up = j % 2; mgDrop(g, x, up ? mgMix(200, 118, t) : mgMix(250, 336, t), 6, '#3E8FC4', Math.sin(Math.PI * t)); } t2(tr('น้ำกลับเข้าหลอดเลือด', 'water returns to the blood'), 372, { b: 1, c: '#1F5688' }); }
      else { g.p(['M', X - 46, 100, 'L', X - 46, 300, 'Q', X - 46, 330, X - 16, 340, 'M', X + 46, 100, 'L', X + 46, 300, 'Q', X + 46, 330, X + 16, 340], { s: '#C26B57', w: 12 }); const y = mgMix(150, 316, mgE(u, 0.1, 0.95)); g.p(['O', X, y, mgMix(34, 15, mgE(u, 0.75, 0.95)), 34, 0], { f: '#8A6240', s: '#5B3D20', w: 2.5 }); t2(tr('ไส้ตรง', 'rectum'), 384, { b: 1 }); }
    }
  },
  circle: {
    ti: () => tr('การเคลื่อนที่แบบวงกลม', 'Uniform circular motion'), en: 'Uniform circular motion', still: [1, 0.35],
    par: (m) => [['v', tr('อัตราเร็ว (m/s)', 'speed (m/s)'), 0, 0, 0, 4], ['r', tr('รัศมี (m)', 'radius (m)'), 0, 0, 0, 2]].map((p) => { const b = +(m && m.b && m.b[p[0]]) || p[5], s = Math.pow(10, Math.floor(Math.log10(b)) - 1); p[2] = +(b / 2).toPrecision(2); p[3] = +(b * 2).toPrecision(2); p[4] = s; p[5] = b; return p; }),
    steps: (m) => { const { v, r } = m.p, a = v * v / r, T = 2 * Math.PI * r / v; return [[tr('ความเร็ว', 'velocity'), tr('อัตราเร็วคงที่ แต่ทิศของความเร็วเปลี่ยนตลอด ความเร็วอยู่ในแนวเส้นสัมผัสวงกลมเสมอ', 'The speed is constant but its direction keeps changing, always along the tangent.')], [tr('ความเร่งสู่ศูนย์กลาง', 'centripetal acceleration'), tr('ทิศเปลี่ยนจึงมีความเร่ง ชี้เข้าหาศูนย์กลาง ขนาด v²/r = ' + mgU(mgN(a), 'm/s²'), 'A changing direction is an acceleration, towards the centre, of size v²/r = ' + mgU(mgN(a), 'm/s²') + '.')], [tr('คาบ', 'period'), tr('ครบหนึ่งรอบใช้เวลา 2πr/v = ' + mgU(mgN(T), 's') + ' ความถี่ ' + mgU(mgN(1 / T), 'Hz'), 'One turn takes 2πr/v = ' + mgU(mgN(T), 's') + ', a frequency of ' + mgU(mgN(1 / T), 'Hz') + '.')], [tr('ถ้าเชือกขาด', 'if the string breaks'), tr('ไม่มีแรงดึงเข้าหาศูนย์กลางแล้ว วัตถุไปต่อเป็นเส้นตรงตามแนวเส้นสัมผัส', 'With no force towards the centre, the object goes on straight along the tangent.')]]; },
    read: (m) => { const { v, r } = m.p, o = [['v', mgU(mgN(v), 'm/s')], ['r', mgU(mgN(r), 'm')], [tr('ความเร่งสู่ศูนย์กลาง', 'centripetal acceleration'), mgU(mgN(v * v / r), 'm/s²')]]; if (m.p.m) o.push([tr('แรงสู่ศูนย์กลาง', 'centripetal force'), mgU(mgN(m.p.m * v * v / r), 'N')]); return o; },
    /* the pace on the screen: as it is when a turn takes one to eight seconds, else slower or faster, and said so */
    pace: (m) => { const b = m.b || m.p, T = 2 * Math.PI * (b.r || 2) / (b.v || 4); return T < 1 ? T / 3 : T > 8 ? T / 5 : 1; },
    draw(g, m, s) {
      /* the loose object stops at the edge of the picture, it does not leave it */ const reach = (x, y, dx, dy) => Math.max(0, Math.min(dx > 0.001 ? (676 - x) / dx : dx < -0.001 ? (44 - x) / dx : 1e9, dy > 0.001 ? (372 - y) / dy : dy < -0.001 ? (98 - y) / dy : 1e9));
      const { v, r } = m.p, b = m.b || m.p, K = this.pace(m), i = s.i, cx = 330, cy = 246, R = mgClamp(100 * r / b.r, 48, 142), w = v / r * K, cutAt = 0.45, dur = s.d || 6, a = -(i === 3 ? 0.6 + w * Math.min(s.u, cutAt) * dur : s.k * w), px = cx + R * Math.cos(a), py = cy + R * Math.sin(a), tx = Math.sin(a), ty = -Math.cos(a), off = i === 3 && s.u > cutAt ? Math.min((s.u - cutAt) * dur * w * R, reach(px, py, tx, ty)) : 0, x = px + tx * off, y = py + ty * off;
      g.p(['O', cx, cy, R, R, 0], { s: '#9AA6B5', w: 2.5, d: [7, 7] }); if (!off) g.p(['M', cx, cy, 'L', x, y], { s: '#8B6B4A', w: 3 }); else { g.p(['M', cx, cy, 'Q', cx + (px - cx) * 0.3, cy + (py - cy) * 0.5 + 10, cx + (px - cx) * 0.55, cy + (py - cy) * 0.55], { s: '#8B6B4A', w: 3 }); g.p(['M', px, py, 'L', x, y], { s: MC.blue, w: 1.6, d: [4, 6], o: 0.7 }); }
      g.dot(cx, cy, 6, MC.ink); g.t('r', (cx + px) / 2 - 14 * Math.sin(a), (cy + py) / 2 + 14 * Math.cos(a) + 6, 22, { i: 1, a: 'middle', o: off ? 0 : 1 });
      for (let j = 1; j < 10 && !off; j++) { const q = a + j * 0.13; g.dot(cx + R * Math.cos(q), cy + R * Math.sin(q), 6 - j * 0.5, '#E3A24A', { o: 0.32 - j * 0.03 }); }
      if (x > 24 && x < 696 && y > 84 && y < 398) {
        const lv = mgClamp(78 * v / b.v, 30, 130), la = mgClamp(62 * (v * v / r) / (b.v * b.v / b.r), 22, 118);
        if (lv && i !== 9) { const fit = Math.min(1, Math.abs(tx) > 0.01 ? (tx > 0 ? (690 - x) : (x - 30)) / (Math.abs(tx) * lv) : 1, Math.abs(ty) > 0.01 ? (ty > 0 ? (392 - y) : (y - 92)) / (Math.abs(ty) * lv) : 1); if (fit > 0.35 || !off) { g.ar(x, y, x + tx * lv, y + ty * lv, MC.blue, 4.5); if (!off) g.vec('v', x + tx * (lv + 16) + (px - cx) / R * 6, y + ty * (lv + 16) + 8, 25, MC.blue); } }
        if (i > 0 && !off) { g.ar(x, y, x - (px - cx) / R * la, y - (py - cy) / R * la, MC.red, 4.5); g.vec('a', x - (px - cx) / R * la * 0.62 + tx * 22, y - (py - cy) / R * la * 0.62 + ty * 22 + 8, 25, MC.red); }
        g.dot(x, y, 13, '#E3A24A', { s: '#8A5A1E', w: 2.5 });
      }
      if (i === 2) { const f = s.u, A = []; for (let j = 0; j <= 40; j++) { const q = -j / 40 * f * 6.2832 - Math.PI / 2; A.push([590 + 46 * Math.cos(-q - Math.PI), 200 + 46 * Math.sin(-q - Math.PI)]); } g.dot(590, 200, 46, '#F1F4F8', { s: '#8A94A3', w: 2 }); g.p(['M', 590, 200].concat(...A.map((q) => ['L', q[0], q[1]]), ['Z']), { f: '#F0C98C' }); g.t(mgU(mgN(f * 2 * Math.PI * r / v, 2), 's'), 590, 272, 19, { a: 'middle', b: 1 }); }
      g.t(tr('มองจากด้านบน', 'seen from above'), 26, 394, 15, { c: MC.mut }); if (K !== 1) g.t(K < 1 ? tr('ภาพช้าลง ' + mgN(1 / K, 2) + ' เท่า', 'shown ' + mgN(1 / K, 2) + ' times slower') : tr('ภาพเร็วขึ้น ' + mgN(K, 2) + ' เท่า', 'shown ' + mgN(K, 2) + ' times faster'), 700, 394, 15, { a: 'end', c: MC.mut });
    }
  },
  wave: { ti: () => tr('คลื่นตามขวาง', 'A transverse wave'), en: 'A transverse wave', still: [2, 0.6], par: (m) => mgWavePar(m, 4, 2), steps: (m) => [[tr('ตัวกลางสั่นขึ้นลง', 'the medium moves up and down'), tr('ดูจุดสีแดง แต่ละส่วนของตัวกลางสั่นขึ้นลงอยู่กับที่ ตั้งฉากกับทิศที่คลื่นไป', 'Watch the red point. Each part moves up and down in its place, across the way the wave goes.')], [tr('รูปคลื่นเคลื่อนที่', 'the shape travels'), tr('สิ่งที่เคลื่อนที่ไปคือรูปคลื่นและพลังงาน ไม่ใช่เนื้อของตัวกลาง', 'What travels is the shape and its energy, not the medium itself.')], [tr('ความยาวคลื่น', 'wavelength'), tr('ระยะจากสันถึงสันที่ติดกันคือความยาวคลื่น λ = v/f = ' + mgU(mgN(m.p.v / m.p.f), 'm'), 'From crest to next crest is one wavelength, λ = v/f = ' + mgU(mgN(m.p.v / m.p.f), 'm') + '.')], [tr('อัตราเร็ว', 'speed'), tr('ในหนึ่งคาบ คลื่นไปได้หนึ่งความยาวคลื่นพอดี จึงได้ v = fλ', 'In one period the wave goes exactly one wavelength, so v = fλ.')]], read: (m) => mgWaveRead(m), draw: (g, m, s) => mgWaveDraw(g, m, s, 0) },
  sound: { ti: () => tr('คลื่นเสียง (คลื่นตามยาว)', 'A sound wave (longitudinal)'), en: 'A sound wave (longitudinal)', still: [2, 0.6], par: (m) => mgWavePar(m, 340, 440), steps: (m) => [[tr('อนุภาคสั่นไปมา', 'particles move to and fro'), tr('ดูจุดสีแดง อนุภาคอากาศสั่นกลับไปมาอยู่กับที่ ในแนวเดียวกับทิศที่คลื่นไป', 'Watch the red point. Air particles move to and fro in place, along the way the wave goes.')], [tr('ส่วนอัดและส่วนขยาย', 'compressions and rarefactions'), tr('ที่ที่อนุภาคชิดกันคือส่วนอัด ความดันสูง ที่ที่ห่างกันคือส่วนขยาย ความดันต่ำ', 'Where particles crowd is a compression, at high pressure. Where they spread is a rarefaction, at low pressure.')], [tr('ความยาวคลื่น', 'wavelength'), tr('ระยะจากส่วนอัดถึงส่วนอัดที่ติดกันคือความยาวคลื่น λ = v/f = ' + mgU(mgN(m.p.v / m.p.f), 'm'), 'From one compression to the next is one wavelength, λ = v/f = ' + mgU(mgN(m.p.v / m.p.f), 'm') + '.')], [tr('ความถี่กับเสียงสูงต่ำ', 'frequency and pitch'), tr('ความถี่สูงขึ้น เสียงสูงขึ้น และความยาวคลื่นสั้นลงเมื่ออัตราเร็วเท่าเดิม', 'A higher frequency sounds higher, and at the same speed its wavelength is shorter.')]], read: (m) => mgWaveRead(m), draw: (g, m, s) => mgWaveDraw(g, m, s, 1) },
  season: {
    ti: () => tr('การเกิดฤดูกาล', 'Why there are seasons'), en: 'Why there are seasons', still: [1, 1],
    par: () => [['lat', tr('ละติจูด (องศา เหนือเป็นบวก)', 'latitude (degrees, north positive)'), -60, 60, 1, 15]],
    steps: (m) => { const D = [0, MG_TILT, 0, -MG_TILT], at = (d) => tr('ที่ละติจูด ' + Math.abs(m.p.lat) + '°' + (m.p.lat ? (m.p.lat > 0 ? ' เหนือ' : ' ใต้') : '') + ' กลางวันยาว ' + mgU(mgN(mgxDay(m.p.lat, d)), 'ชั่วโมง'), 'At latitude ' + Math.abs(m.p.lat) + '°' + (m.p.lat ? (m.p.lat > 0 ? ' N' : ' S') : '') + ' the day lasts ' + mgU(mgN(mgxDay(m.p.lat, d)), 'hours')); return [[tr('มีนาคม', 'March'), tr('ราว 21' + MG_NB + 'มีนาคม แกนโลกไม่เอียงเข้าหรือออกจากดวงอาทิตย์ กลางวันกลางคืนเท่ากันทั่วโลก', 'About 21 March the axis leans neither to nor from the sun. Day and night are equal everywhere.')], [tr('มิถุนายน', 'June'), tr('ราว 21' + MG_NB + 'มิถุนายน ซีกโลกเหนือเอียงเข้าหาดวงอาทิตย์ ' + at(D[1]), 'About 21 June the northern half leans towards the sun. ' + at(D[1]) + '.')], [tr('กันยายน', 'September'), tr('ราว 23' + MG_NB + 'กันยายน กลางวันกลางคืนเท่ากันอีกครั้ง แกนโลกชี้ทิศเดิมตลอดปี', 'About 23 September day and night are equal again. The axis points the same way all year.')], [tr('ธันวาคม', 'December'), tr('ราว 22' + MG_NB + 'ธันวาคม ซีกโลกเหนือเอียงออกจากดวงอาทิตย์ ' + at(D[3]), 'About 22 December the northern half leans away. ' + at(D[3]) + '.')]]; },
    lon: (s) => (s.i ? s.i * 90 - 90 * (1 - mgE(s.u, 0, 0.5)) : mgMix(-90, 0, mgE(s.u, 0, 0.5))),
    read(m, s) { const d = mgxSunLat(this.lon(s)); return [[tr('ดวงอาทิตย์ตอนเที่ยงสูง', 'noon sun height'), mgN(mgxNoon(m.p.lat, d)) + '°'], [tr('กลางวันยาว', 'daylight'), mgU(mgN(mgxDay(m.p.lat, d)), tr('ชั่วโมง', 'hours'))]]; },
    draw(g, m, s) {
      const L = this.lon(s), dec = mgxSunLat(L), th = (90 + L) * Math.PI / 180, cx = 226, cy = 244, rx = 164, ry = 92, rad = Math.PI / 180, pos = (a) => [cx + rx * Math.cos(a), cy - ry * Math.sin(a)];
      if (!MG_BARE) g.p(['R', 14, 78, 430, 324, 12], { f: '#EEF2F8' }); g.p(['O', cx, cy, rx, ry, 0], { s: '#9AA6B5', w: 2, d: [6, 7] });
      const globe = (x, y, r, o) => { const to = Math.atan2(cy - y, cx - x); g.dot(x, y, r, '#8FBDDD', { o }); const P = []; for (let j = 0; j <= 14; j++) { const q = to + Math.PI / 2 + j / 14 * Math.PI; P.push([x + r * Math.cos(q), y + r * Math.sin(q)]); } g.p(['M', P[0][0], P[0][1]].concat(...P.slice(1).map((q) => ['L', q[0], q[1]]), ['Z']), { f: '#37506E', o: 0.8 * o }); const ax = Math.sin(MG_TILT * rad), ay = -Math.cos(MG_TILT * rad); g.p(['M', x - ax * r * 1.55, y - ay * r * 1.55, 'L', x + ax * r * 1.55, y + ay * r * 1.55], { s: MC.red, w: 2.6, o }); g.dot(x, y, r, null, { s: MC.ink, w: 1.8, o }); };
      const names = [tr('มี.ค.', 'Mar'), tr('มิ.ย.', 'Jun'), tr('ก.ย.', 'Sep'), tr('ธ.ค.', 'Dec')], E = pos(th), far = Math.sin(th) > 0;
      const sun = () => { for (let j = 0; j < 12; j++) { const a = j / 12 * 6.2832 + s.k * 0.15; g.p(['M', cx + 29 * Math.cos(a), cy + 29 * Math.sin(a), 'L', cx + 38 * Math.cos(a), cy + 38 * Math.sin(a)], { s: MC.sun, w: 3 }); } g.dot(cx, cy, 23, MC.sun, { s: '#C98E1E', w: 2 }); };
      if (!far) sun(); for (let j = 0; j < 4; j++) { const p = pos((90 + j * 90) * rad); if (Math.hypot(p[0] - E[0], p[1] - E[1]) > 30) globe(p[0], p[1], 12, 0.4); g.t(names[j], p[0] + (j === 1 ? -4 : j === 3 ? 4 : 0), p[1] + (j === 0 ? -28 : 42), 16, { a: 'middle', b: j === s.i, c: j === s.i ? MC.ink : MC.mut, h: '#EEF2F8' }); } if (far) sun(); globe(E[0], E[1], 20, 1);
      g.t(tr('ภาพไม่ได้ย่อตามสัดส่วนจริง', 'not to scale'), 26, 394, 14, { c: MC.mut, h: '#EEF2F8' });
      /* close: light from the left, the axis leaning to it by the sun's own latitude */
      const X = 588, Y = 232, R = 86, a = -dec * rad, ux = Math.sin(a), uy = -Math.cos(a), N = [ux, uy], Q = [-uy, ux], lat = m.p.lat * rad;
      for (let j = -2; j <= 2; j++) g.ar(452, Y + j * 34, 492 - (j === 0 ? 4 : 0) + Math.abs(j) * 6, Y + j * 34, '#DDA02B', 3);
      g.dot(X, Y, R, '#A9CDE6'); const P = ['M', X, Y - R]; for (let j = 1; j <= 16; j++) { const q = -Math.PI / 2 + j / 16 * Math.PI; P.push('L', X + R * Math.cos(q), Y + R * Math.sin(q)); } P.push('Z'); g.p(P, { f: '#37506E', o: 0.82 });
      const chord = (la, c, w, d) => { const o = [X + N[0] * R * Math.sin(la), Y + N[1] * R * Math.sin(la)], h = R * Math.cos(la); g.p(['M', o[0] - Q[0] * h, o[1] - Q[1] * h, 'L', o[0] + Q[0] * h, o[1] + Q[1] * h], { s: c, w, d }); return [o, h]; };
      chord(0, '#5E7B96', 1.6, [5, 5]); g.p(['M', X - N[0] * R * 1.25, Y - N[1] * R * 1.25, 'L', X + N[0] * R * 1.25, Y + N[1] * R * 1.25], { s: MC.red, w: 3 }); g.dot(X, Y, R, null, { s: MC.ink, w: 2.2 });
      const [o, h] = chord(lat, '#E9EDF2', 5), H = mgxDay(m.p.lat, dec) / 24 * Math.PI, xq = -Math.cos(H) * h; g.p(['M', o[0] - Q[0] * h, o[1] - Q[1] * h, 'L', o[0] - Q[0] * (-xq), o[1] - Q[1] * (-xq)], { s: '#F0A93A', w: 6 });
      g.t('N', X + N[0] * R * 1.42, Y + N[1] * R * 1.42 + 6, 17, { a: 'middle', b: 1, c: MC.red }); g.t(tr('ช่วงกลางวันของละติจูดนี้', 'daylight at this latitude'), X - 14, 366, 15.5, { a: 'middle' }); g.p(['M', X - 32, 380, 'L', X + 4, 380], { s: '#F0A93A', w: 6 });
    }
  },
  protein: {
    ti: () => tr('จาก DNA เป็นโปรตีน', 'From DNA to protein'), en: 'From DNA to protein', still: [2, 0.8], par: () => [],
    steps: (m) => { const r = m.rna || mgxRna(m.dna), P = mgxProtein(r), st = r.substr(P.at + P.aa.length * 3, 3); return [[tr('ถอดรหัส', 'transcription'), m.rna ? tr('RNA พอลิเมอเรสสร้าง mRNA จากสายแม่แบบของ DNA โดย A คู่กับ U และ G คู่กับ C', 'RNA polymerase builds mRNA from the DNA template: A with U, G with C.') : tr('ในนิวเคลียส RNA พอลิเมอเรสสร้าง mRNA จากสายแม่แบบ โดย A คู่กับ U และ G คู่กับ C', 'In the nucleus RNA polymerase builds mRNA from the template: A with U, G with C.')], [tr('ออกจากนิวเคลียส', 'out of the nucleus'), tr('mRNA ออกทางรูของเยื่อหุ้มนิวเคลียส ไปจับกับไรโบโซมในไซโทพลาซึม', 'mRNA leaves through a nuclear pore and joins a ribosome in the cytoplasm.')], [tr('แปลรหัส', 'translation'), tr('เริ่มที่รหัส AUG ไรโบโซมอ่านทีละสามเบส tRNA พากรดอะมิโนมาต่อเป็นสาย', 'From AUG the ribosome reads three bases at a time, and tRNA brings the amino acids.')], [tr('ได้สายพอลิเพปไทด์', 'a polypeptide'), P.stop ? tr('ถึงรหัสหยุด ' + st + ' การแปลสิ้นสุด ได้กรดอะมิโน ' + P.aa.length + ' ตัว', 'At the stop codon ' + st + ' translation ends with ' + P.aa.length + ' amino acids.') : tr('อ่านจนจบช่วงที่ให้มา ได้กรดอะมิโน ' + P.aa.length + ' ตัว ช่วงนี้ยังไม่มีรหัสหยุด', 'The given stretch codes for ' + P.aa.length + ' amino acids and has no stop codon yet.')]]; },
    read: (m, s) => { const P = mgxProtein(m.rna || mgxRna(m.dna)); return s.i < 2 ? [] : [[tr('กรดอะมิโน', 'amino acids'), P.aa.slice(0, 9).join(' ') + (P.aa.length > 9 ? ' \u2026' : '')]]; },
    draw(g, m, s) {
      const { i, u, k } = s, rna = (m.rna || mgxRna(m.dna)), P = mgxProtein(rna), n = Math.min(24, rna.length), bw = Math.min(27, 640 / n), x0 = 360 - n * bw / 2 + bw / 2, C = { A: '#7DB36B', T: '#E08A6B', U: '#D9A441', G: '#6F9BD1', C: '#B78AC9' }, tpl = m.dna || [...rna].map((b) => ({ A: 'T', U: 'A', G: 'C', C: 'G' }[b])).join('');
      const base = (b, x, y, up, o) => { g.p(['R', x - bw * 0.42, up ? y - 30 : y, bw * 0.84, 30, 4], { f: C[b], s: 'rgba(43,52,64,0.45)', w: 1.2, o }); g.t(b, x, up ? y - 9 : y + 21, Math.min(17, bw * 0.72), { a: 'middle', b: 1, h: 0, c: '#1F2933', o }); }, bar = (y, a, b, c, o) => g.p(['M', a, y, 'L', b, y], { s: c, w: 7, o });
      const strand = (sq, y, up, cnt, c, o) => { bar(y, x0 - bw * 0.6, x0 + (cnt - 0.4) * bw, c, o); for (let j = 0; j < Math.ceil(cnt) && j < n; j++) base(sq[j], x0 + j * bw, y, up, (o == null ? 1 : o) * Math.min(1, cnt - j)); }, five = (y, a, b, o) => { g.t(a, x0 - bw * 0.6 - 10, y + 6, 17, { a: 'end', b: 1, c: MC.mut, o }); g.t(b, x0 + (n - 0.4) * bw + 10, y + 6, 17, { b: 1, c: MC.mut, o }); };
      const nuc = i === 0 ? 1 : i === 1 ? 1 - mgE(u, 0.55, 0.95) : 0;
      if (nuc > 0.02) { g.p(['R', 16, 82, 688, i === 1 ? 170 : 312, 40], { f: '#F1ECF8', s: '#7A6FA0', w: 3, d: [26, 10], o: nuc }); g.t(tr('นิวเคลียส', 'nucleus'), 690, 108, 16, { a: 'end', c: '#7A6FA0', h: '#F1ECF8', o: nuc }); }
      if (i === 0) {
        const cnt = mgE(u, 0.12, 0.92) * n, px = x0 + (cnt - 0.5) * bw, coding = [...tpl].map((b) => ({ A: 'T', T: 'A', G: 'C', C: 'G' }[b])).join('');
        if (cnt < n + 1) g.p(['O', mgClamp(px, 60, 660), 246, 74, 104, 0], { f: '#BFE0D0', s: '#4B8A6B', w: 2.5, o: 0.6 }); strand(coding, 132, false, n, '#8C97A6', 0.5); strand(tpl, 330, true, n, '#8C97A6'); strand(rna, 236, false, cnt, '#C9772E'); five(132, '5\u2032', '3\u2032', 0.6); five(330, '3\u2032', '5\u2032');
        g.t(tr('สายแม่แบบของ DNA', 'DNA template strand'), 360, 360, 17, { a: 'middle', c: MC.mut, h: '#F1ECF8' }); g.t('mRNA', x0 - bw * 0.4, 224, 18, { b: 1, c: '#A55A18', h: '#F1ECF8' }); g.t(tr('RNA พอลิเมอเรส', 'RNA polymerase'), mgClamp(px, 100, 620), 390, 15.5, { a: 'middle', c: '#2F6B48' }); return;
      }
      const big = (x, y, o) => { g.p(['O', x, y - 44, 82, 48, 0], { f: '#D8C4A6', s: '#8A6A3E', w: 2.5, o: 0.75 * o }); g.p(['O', x, y + 40, 66, 24, 0], { f: '#C9B08B', s: '#8A6A3E', w: 2.5, o: 0.9 * o }); };
      if (i === 1) { const y = mgMix(168, 300, mgE(u, 0.1, 0.7)); big(x0 + (P.at < 0 ? 1 : P.at + 1) * bw, 300, mgE(u, 0.6, 0.95)); strand(rna, y, false, n, '#C9772E'); five(y, '5\u2032', '3\u2032'); g.t('mRNA', 360, y - 14, 18, { a: 'middle', b: 1, c: '#A55A18' }); g.t(tr('ไซโทพลาซึม', 'cytoplasm'), 690, 390, 16, { a: 'end', c: MC.mut }); g.t(tr('ไรโบโซม', 'ribosome'), mgClamp(x0 + (Math.max(0, P.at) + 1) * bw, 70, 650), 384, 16, { a: 'middle', c: '#8A6A3E', o: mgE(u, 0.6, 0.95) }); return; }
      const shown = Math.min(P.aa.length, Math.floor((n - Math.max(0, P.at)) / 3)), f = i === 2 ? mgE(u, 0.02, 0.98) * shown : shown, now1 = Math.min(shown - 1, Math.floor(f)), y = 300, rx = x0 + (Math.max(0, P.at) + (i === 2 ? Math.min(shown - 1, now1 + mgE(f - now1, 0.6, 1)) : shown) * 3 + 1) * bw;
      if (P.at < 0) { strand(rna, y, false, n, '#C9772E'); g.t(tr('ช่วงนี้ไม่มีรหัสเริ่มต้น AUG', 'no start codon AUG in this stretch'), 360, 200, 20, { a: 'middle', b: 1 }); return; }
      big(rx, y, i === 3 ? 1 - mgE(u, 0.1, 0.5) : 1); strand(rna, y, false, n, '#C9772E'); five(y, '5\u2032', '3\u2032'); for (let j = 0; j <= (n - P.at) / 3 - 1; j++) g.p(['M', x0 + (P.at + j * 3) * bw - bw * 0.4, y + 37, 'L', x0 + (P.at + j * 3 + 2) * bw + bw * 0.4, y + 37], { s: j < f ? '#A55A18' : '#C3CAD3', w: 3 });
      /* the chain hangs from the ribosome, and in the end floats free */
      const cN = i === 2 ? Math.min(shown, now1 + 1) : P.aa.length, vis = Math.min(cN, 10), free = i === 3 ? mgE(u, 0.15, 0.7) : 0, pts = []; for (let j = 0; j < vis; j++) { const q = vis - 1 - j; const hx = rx - q * 52 - 0, hy = y - 84 - 26 * Math.sin(Math.min(q, 6) * 0.42) - Math.max(0, q - 3) * 3; const wx = 360 + (j - (vis - 1) / 2) * 56, wy = 160 + 14 * Math.sin(j * 1.1 + k * 1.2); let xx = hx; if (xx < 46) xx = 46 + ((46 - xx) % 90) * 0.2; pts.push([mgMix(xx, wx, free), mgMix(hy, wy, free)]); }
      /* a long chain before it is free is set in a row that fits */
      if (pts.length && pts[0][0] < 60 && !free) { const a = 48, b = Math.max(rx, a + 40 * (vis - 1)); for (let j = 0; j < vis; j++) pts[j] = [mgMix(a, Math.min(b, 672), vis > 1 ? j / (vis - 1) : 0), y - 88 - 40 * Math.sin((vis - 1 - j) / Math.max(1, vis - 1) * Math.PI)]; }
      if (pts.length > 1) g.ln(pts, { s: '#8A94A3', w: 4 }); pts.forEach((q, j) => { const new1 = i === 2 && j === vis - 1 ? mgE(f - now1, 0, 0.45) : 1, yy = q[1] - (1 - new1) * 60; g.dot(q[0], yy, 20, ['#F2CF78', '#A9CDB4', '#D9B8E0', '#F0B7A4', '#AFC9E8'][P.aa[j].charCodeAt(1) % 5], { s: MC.ink, w: 1.8, o: new1 }); g.t(P.aa[j], q[0], yy + 5, 14, { a: 'middle', b: 1, h: 0, o: new1 }); });
      if (i === 2 && now1 >= 0) { const cd = rna.substr(P.at + now1 * 3, 3); g.t(cd + ' = ' + P.aa[now1], mgClamp(rx, 90, 630), 366, 20, { a: 'middle', b: 1, c: '#A55A18' }); }
    }
  },
  galvanic: {
    ti: () => tr('เซลล์กัลวานิก', 'A galvanic cell'), en: 'A galvanic cell', still: [1, 0.6],
    par: () => { return [['ca', tr('ความเข้มข้นที่แอโนด (M)', 'concentration at the anode (M)'), 0.1, 2, 0.1, 1], ['cc', tr('ความเข้มข้นที่แคโทด (M)', 'concentration at the cathode (M)'), 0.1, 2, 0.1, 1]]; },
    of: (m) => { const c = mgxCell(m.x || 'Zn', m.y || 'Cu', 1, 1); return mgxCell(c.a, c.c, m.p.ca, m.p.cc); },
    steps(m) { const c = this.of(m), A = MG_METAL[c.a], K = MG_METAL[c.c], th = (x) => tr(x[2].source, x[3]), v = (x) => mgN(x[0]) + MG_NB + 'V'; return [[tr('ออกซิเดชันที่แอโนด', 'oxidation at the anode'), tr(th(A) + 'มีค่า E° ต่ำกว่า จึงให้อิเล็กตรอนแล้วละลายเป็นไอออน ขั้วนี้คือแอโนด', 'The ' + th(A) + ' has the lower E°, so it gives up electrons and dissolves as ions. This is the anode.')], [tr('อิเล็กตรอนไหล', 'electrons flow'), tr('อิเล็กตรอนไหลผ่านสายไฟ จากแอโนดไปแคโทด ไม่ได้ผ่านในสารละลาย', 'Electrons run through the wire from anode to cathode, not through the solution.')], [tr('รีดักชันที่แคโทด', 'reduction at the cathode'), tr('ไอออนของ' + th(K) + 'รับอิเล็กตรอน แล้วเกาะเป็นโลหะที่ขั้ว ขั้วนี้คือแคโทด', 'Ions of ' + th(K) + ' take electrons and settle on the electrode as metal. This is the cathode.')], [tr('สะพานเกลือ', 'the salt bridge'), tr('ไอออนลบเคลื่อนไปทางแอโนด ไอออนบวกไปทางแคโทด สารละลายจึงเป็นกลางและกระแสไหลต่อได้', 'Negative ions move to the anode side and positive ones to the cathode side, keeping both neutral.')], [tr('ศักย์ไฟฟ้าของเซลล์', 'the cell voltage'), tr('E° ของเซลล์ = ' + v(K) + ' ลบ ' + v(A).replace(/^\u2212(.*?)\u00a0V$/, '(\u2212$1\u00a0V)') + ' = ' + c.E0.toFixed(2) + MG_NB + 'V', 'E° of the cell = ' + v(K) + ' minus ' + v(A).replace(/^\u2212(.*?)\u00a0V$/, '(\u2212$1\u00a0V)') + ' = ' + c.E0.toFixed(2) + MG_NB + 'V')]]; },
    read(m) { const c = this.of(m); return [['E°', mgU(c.E0.toFixed(2), 'V')], [tr('E ที่ความเข้มข้นนี้ (298 K)', 'E at these concentrations (298 K)'), mgU(c.E.toFixed(2), 'V')]]; },
    draw(g, m, s) {
      const { i, u, k } = s, c = this.of(m), A = MG_METAL[c.a], K = MG_METAL[c.c], prog = (i + u) / 5, ion = (x, z) => x + (z > 1 ? ['', '', '\u00b2', '\u00b3'][z] : '') + '\u207a', sol = (x) => x[5] || '#DCEBF3';
      const beaker = (x, f, dens) => { g.p(['M', x - 104, 246, 'L', x - 104, 380, 'Q', x - 104, 396, x - 88, 396, 'L', x + 88, 396, 'Q', x + 104, 396, x + 104, 380, 'L', x + 104, 246, 'Z'], { f, o: 0.45 + 0.4 * Math.min(1, dens / 1.5) }); g.p(['M', x - 110, 214, 'L', x - 104, 222, 'L', x - 104, 380, 'Q', x - 104, 396, x - 88, 396, 'L', x + 88, 396, 'Q', x + 104, 396, x + 104, 380, 'L', x + 104, 222, 'L', x + 110, 214], { s: '#7C8CA0', w: 3 }); g.p(['M', x - 104, 246, 'L', x + 104, 246], { s: '#7C8CA0', w: 1.6 }); };
      beaker(190, sol(A), m.p.ca); beaker(530, sol(K), m.p.cc);
      /* the bridge and the wire */
      const br = ['M', 262, 318, 'L', 262, 232, 'Q', 262, 196, 298, 196, 'L', 422, 196, 'Q', 458, 196, 458, 232, 'L', 458, 318]; g.p(br, { s: '#7C8CA0', w: 34 }); g.p(br, { s: '#F4ECD6', w: 28 }); g.t(tr('สะพานเกลือ', 'salt bridge') + ' KNO\u2083', 360, 240, 16, { a: 'middle', c: MC.mut });
      const wire = mgWay('gW', [[150, 196], [150, 122], [170, 106], [260, 104], [360, 104], [460, 104], [550, 106], [570, 122], [570, 196]]); g.p(wire.d, { s: '#4A5563', w: 4 });
      /* the electrodes: one gets thinner, the other thicker */
      const wa = 34 - 10 * prog, wc = 26 + 12 * prog; g.p(['R', 150 - wa / 2, 190, wa, 178, 4], { f: A[4], s: MC.ink, w: 2.4 }); g.p(['R', 570 - wc / 2, 190, wc, 178, 4], { f: K[4], s: MC.ink, w: 2.4 });
      g.t(c.a, 150, 220, 19, { a: 'middle', b: 1, h: A[4] }); g.t(c.c, 570, 220, 19, { a: 'middle', b: 1, h: K[4] }); g.t(tr('แอโนด (ขั้วลบ)', 'anode (negative)'), 130, 180, 17, { a: 'end', b: i === 0, c: i === 0 ? MC.red : MC.mut }); g.t(tr('แคโทด (ขั้วบวก)', 'cathode (positive)'), 590, 180, 17, { a: 'start', b: i === 2, c: i === 2 ? MC.red : MC.mut });
      /* the meter */
      g.dot(360, 118, 37, '#FFFFFF', { s: MC.ink, w: 3 }); g.t(c.E.toFixed(2), 360, 120, 20, { a: 'middle', b: 1, h: 0 }); g.t('V', 360, 138, 15, { a: 'middle', h: 0, c: MC.mut });
      const eo = i === 1 ? 1 : 0.55; for (let j = 0; j < 9; j++) { const p = wire.at((k * 0.12 + j / 9) % 1); if (Math.abs(p[0] - 360) < 46) continue; g.dot(p[0], p[1], i === 1 ? 10 : 8, '#F6D65B', { s: '#8A6A12', w: 1.6, o: eo }); g.p(['M', p[0] - 4, p[1], 'L', p[0] + 4, p[1]], { s: '#5C4608', w: 2, o: eo }); }
      if (i === 1) g.ar(214, 78, 306, 78, '#8A6A12', 4), g.ar(414, 78, 506, 78, '#8A6A12', 4);
      const dot = (x, y, t, col, o) => { g.dot(x, y, 14, col, { s: 'rgba(43,52,64,0.5)', w: 1.3, o }); g.t(t, x, y + 5, 13, { a: 'middle', b: 1, h: 0, o }); }, la = ion(c.a, c.za), lc = ion(c.c, c.zc);
      for (let j = 0; j < 4; j++) { const t = (k * 0.16 + j / 4) % 1, o = Math.sin(Math.PI * t) * (i === 0 ? 1 : 0.45), y = 276 + j * 26; dot(mgMix(136, 104, t), y, la, '#FFFFFF', o); dot(mgMix(617, 586, t), y, lc, K[5] || '#FFFFFF', Math.sin(Math.PI * t) * (i === 2 ? 1 : 0.45)); }
      const b1 = mgWay('gL', [[390, 196], [298, 196], [270, 200], [262, 232], [262, 320], [250, 352]]), b2 = mgWay('gR', [[330, 196], [422, 196], [450, 200], [458, 232], [458, 320], [470, 352]]); for (let j = 0; j < 4; j++) { const t = (k * 0.1 + j / 4) % 1, o = Math.min(1, Math.sin(Math.PI * t) * 1.8) * (i === 3 ? 1 : 0.35), p = b1.at(t), q = b2.at(t); dot(p[0], p[1], 'NO\u2083\u207b', '#CFE0F2', o); dot(q[0], q[1], 'K\u207a', '#F5CFC4', o); }
      /* each half reaction with its arrow drawn */
      const co = (n) => (n > 1 ? n : ''), eq = (x, l, r, on) => { const c1 = on ? MC.red : MC.ink, wl = mgWide(l, 15.5, on), wr = mgWide(r, 15.5, on), x1 = x - (wl + wr + 38) / 2; g.t(l, x1, 386, 15.5, { b: on, c: c1 }); g.ar(x1 + wl + 6, 381, x1 + wl + 32, 381, c1, 2); g.t(r, x1 + wl + 38, 386, 15.5, { b: on, c: c1 }); }; eq(190, c.a, la + ' + ' + co(c.za) + 'e\u207b', i === 0); eq(530, lc + ' + ' + co(c.zc) + 'e\u207b', c.c, i === 2);
    }
  },
  market: {
    ti: () => tr('อุปสงค์ อุปทาน และดุลยภาพตลาด', 'Demand, supply and equilibrium'), en: 'Demand, supply and equilibrium', still: [2, 1],
    par: (m) => { const a = (m && m.p && m.p.a) || 100, t = +(a * 0.4).toPrecision(1), st = Math.max(1, Math.round(t / 20)); return [['sh', tr('อุปสงค์เปลี่ยนไป (หน่วย)', 'demand changes by (units)'), -t, t, st, +(a * 0.2).toPrecision(1)]]; },
    steps: (m) => { const p = m.p, e = mgxMarket(p), f = mgxMarket(p, p.sh); return [[tr('อุปสงค์', 'demand'), tr('ราคาสูงขึ้น ผู้ซื้อซื้อน้อยลง เส้นอุปสงค์จึงลาดลง', 'At a higher price buyers buy less, so demand slopes down.')], [tr('อุปทาน', 'supply'), tr('ราคาสูงขึ้น ผู้ขายเสนอขายมากขึ้น เส้นอุปทานจึงลาดขึ้น', 'At a higher price sellers offer more, so supply slopes up.')], [tr('ดุลยภาพ', 'equilibrium'), tr('จุดตัดคือราคาที่ปริมาณซื้อเท่ากับปริมาณขายพอดี ราคา ' + mgN(e.P) + ' ปริมาณ ' + mgN(e.Q), 'They cross where the amount bought equals the amount sold: price ' + mgN(e.P) + ', quantity ' + mgN(e.Q) + '.')], [tr('สินค้าล้นตลาด', 'a surplus'), tr('ราคาสูงกว่าดุลยภาพ ของที่เสนอขายเหลือ ผู้ขายจึงลดราคากลับมาที่ดุลยภาพ', 'Above equilibrium goods are left over, so sellers bring the price back down.')], [tr('สินค้าขาดตลาด', 'a shortage'), tr('ราคาต่ำกว่าดุลยภาพ ของไม่พอขาย ราคาจึงถูกดันขึ้นกลับมาที่ดุลยภาพ', 'Below equilibrium there is not enough, so the price is pushed back up.')], [tr('อุปสงค์เปลี่ยน', 'demand shifts'), p.sh ? tr('อุปสงค์' + (p.sh > 0 ? 'เพิ่มขึ้น' : 'ลดลง') + ' ' + mgN(Math.abs(p.sh)) + ' หน่วยทุกราคา ดุลยภาพใหม่อยู่ที่ราคา ' + mgN(f.P) + ' ปริมาณ ' + mgN(f.Q), 'Demand ' + (p.sh > 0 ? 'rises' : 'falls') + ' by ' + mgN(Math.abs(p.sh)) + ' at every price. The new equilibrium is price ' + mgN(f.P) + ', quantity ' + mgN(f.Q) + '.') : tr('เลื่อนแถบเพื่อให้อุปสงค์เพิ่มหรือลด แล้วดูดุลยภาพใหม่', 'Move the slider to change demand and see the new equilibrium.')]]; },
    price: (m, s) => { const e = mgxMarket(m.p), top = m.p.a / m.p.b; if (s.i === 3) return e.P + (top - e.P) * 0.55 * Math.exp(-4.2 * mgClamp((s.u - 0.35) / 0.65, 0, 1)); if (s.i === 4) return e.P - (e.P - Math.max(0, -m.p.c / m.p.d)) * 0.55 * Math.exp(-4.2 * mgClamp((s.u - 0.35) / 0.65, 0, 1)); return e.P; },
    read(m, s) { const p = m.p, e = mgxMarket(p, s.i === 5 ? p.sh * mgE(s.u, 0.05, 0.6) : 0); if (s.i < 2) return []; if (s.i === 3 || s.i === 4) { const P = this.price(m, s), d = p.a - p.b * P, q = p.c + p.d * P; return [[tr('ราคา', 'price'), mgN(P)], [s.i === 3 ? tr('ของเหลือ', 'surplus') : tr('ของขาด', 'shortage'), mgN(Math.abs(q - d))]]; } return [[tr('ราคาดุลยภาพ', 'equilibrium price'), mgN(e.P)], [tr('ปริมาณดุลยภาพ', 'equilibrium quantity'), mgN(e.Q)]]; },
    draw(g, m, s) {
      const { i, u } = s, p = m.p, top = p.a / p.b * 1.12, Q1 = (p.a + Math.max(0, p.sh)) * 1.06, X = (q) => 96 + q / Q1 * 560, Y = (v) => 366 - v / top * 264, cl = (f, col, w, o, d) => { const P = []; for (let j = 0; j <= 60; j++) { const v = top * 0.985 * j / 60, q = f(v); if (q >= 0 && q <= Q1) P.push([X(q), Y(v)]); } if (P.length > 1) g.ln(P, { s: col, w, o, d }); return P; };
      g.ar(96, 366, 676, 366, MC.ink, 2.5); g.ar(96, 366, 96, 84, MC.ink, 2.5); g.t(tr('ปริมาณ', 'quantity'), 676, 394, 17, { a: 'end' }); g.t(tr('ราคา', 'price'), 84, 100, 17, { a: 'end' }); g.t('0', 84, 384, 15, { a: 'end', c: MC.mut });
      const D = (sh) => (v) => p.a + sh - p.b * v, Sf = (v) => p.c + p.d * v, sh = i === 5 ? p.sh * mgE(u, 0.05, 0.6) : 0, od = i === 0 ? mgE(u, 0, 0.3) : 1, os = i === 0 ? 0 : i === 1 ? mgE(u, 0, 0.3) : 1;
      if (i === 5 && p.sh) cl(D(0), MC.blue, 3, 0.35, [8, 8]); const dl = cl(D(sh), MC.blue, 4.5, od), sl = cl(Sf, MC.red, 4.5, os); if (dl.length) g.t(tr('อุปสงค์', 'demand'), Math.min(640, dl[0][0] + 4), dl[0][1] - 16, 18, { b: 1, c: MC.blue, o: od, a: 'middle' }); if (sl.length) { const q = sl[sl.length - 1]; g.t(tr('อุปทาน', 'supply'), q[0] + 10, q[1] + (q[0] > 600 ? -12 : 20), 18, { b: 1, c: MC.red, o: os, a: q[0] > 600 ? 'end' : 'start' }); }
      const drop = (q, v, c, o) => { g.p(['M', X(q), 366, 'L', X(q), Y(v), 'L', 96, Y(v)], { s: c, w: 1.8, d: [5, 6], o }); g.t(mgN(v), 88, Y(v) + 6, 17, { a: 'end', b: 1, c, o }); g.t(mgN(q), X(q), 386, 17, { a: 'middle', b: 1, c, o }); }, e = mgxMarket(p);
      if (i < 2) { const v = top * (0.18 + 0.62 * mgE(u, 0.25, 0.95)) * (i ? 1 : 1), f = i ? Sf : D(0), vv = Math.min(v, i ? (Q1 * 0.97 - p.c) / p.d : p.a / p.b * 0.97), q = Math.max(0, f(vv)); drop(q, vv, i ? MC.red : MC.blue, i ? os : od); g.dot(X(q), Y(vv), 8, i ? MC.red : MC.blue, { s: '#FFFFFF', w: 2 }); return; }
      if (i === 3 || i === 4) { const v = this.price(m, s), qd = D(0)(v), qs = Sf(v); g.p(['M', 96, Y(v), 'L', 660, Y(v)], { s: MC.orange, w: 2.6 }); g.t(mgN(v), 88, Y(v) + 6, 17, { a: 'end', b: 1, c: MC.orange }); g.p(['M', X(qd), Y(v), 'L', X(qs), Y(v)], { s: '#EDB458', w: 11, o: 0.85 }); if (Math.abs(X(qs) - X(qd)) > 60) g.t(i === 3 ? tr('ของเหลือ', 'surplus') : tr('ของขาด', 'shortage'), (X(qd) + X(qs)) / 2, Y(v) + (i === 3 ? -14 : 28), 17, { a: 'middle', b: 1, c: '#9A5B0E' }); g.dot(X(qd), Y(v), 6.5, MC.blue); g.dot(X(qs), Y(v), 6.5, MC.red); g.dot(X(e.Q), Y(e.P), 7, '#FFFFFF', { s: MC.ink, w: 3 }); return; }
      if (i === 5 && p.sh) g.dot(X(e.Q), Y(e.P), 6, '#C3CAD3', { s: '#8A94A3', w: 2 }); const n = mgxMarket(p, sh); drop(n.Q, n.P, MC.ink, i === 2 ? mgE(u, 0.1, 0.5) : 1); g.dot(X(n.Q), Y(n.P), 9, MC.sun, { s: MC.ink, w: 3 });
    }
  },
  timeline: {
    ti: () => tr('ลำดับเหตุการณ์', 'A timeline'), en: 'A timeline', still: [0, 1], par: () => [],
    yr: (m, y) => (m.be ? tr('พ.ศ.', 'BE') + MG_NB + (y + 543) : y < 0 ? -y + 1 + MG_NB + tr('ก่อน ค.ศ.', 'BC') : (m.ce ? tr('ค.ศ.', 'AD') + MG_NB : '') + y),
    steps: (m) => m.e.map((e) => [e.n, e.c || e.n]), read(m, s) { const e = m.e, i = s.i; return i ? [[tr('ห่างจากเหตุการณ์ก่อน', 'since the one before'), mgU(e[i].y - e[i - 1].y, tr('ปี', 'years'))]] : [[tr('รวมช่วงเวลา', 'in all'), mgU(e[e.length - 1].y - e[0].y, tr('ปี', 'years'))]]; },
    draw(g, m, s) {
      const e = m.e, a = e[0].y, b = e[e.length - 1].y, X = (y) => 66 + (b > a ? (y - a) / (b - a) : 0.5) * 588, i = s.i, w = i ? mgE(s.u, 0, 0.3) : 1, x = i ? mgMix(X(e[i - 1].y), X(e[i].y), w) : X(a), Y = 316;
      g.p(['M', 40, Y, 'L', 680, Y], { s: '#C3CAD3', w: 7 }); g.p(['M', X(a), Y, 'L', Math.max(X(a) + 0.1, x), Y], { s: MC.orange, w: 7 });
      let last = [-99, -99]; e.forEach((q, j) => { const px = X(q.y), seen = j <= i; g.dot(px, Y, j === i ? 0.1 : 8, seen ? MC.orange : '#FFFFFF', { s: seen ? '#8A4A12' : '#8A94A3', w: 2.5 }); const lab = String(m.be ? q.y + 543 : Math.abs(q.y)), ww = mgWide(lab, 16) + 10, row = px - ww / 2 > last[0] ? 0 : px - ww / 2 > last[1] ? 1 : -1; if (row >= 0) { last[row] = px + ww / 2; g.t(lab, px, Y + 34 + row * 22, 16, { a: 'middle', c: j === i ? MC.ink : MC.mut, b: j === i }); } });
      g.dot(x, Y, 13, MC.red, { s: '#FFFFFF', w: 3 }); const cw = 520, cx = mgClamp(x, 40 + cw / 2 - 20, 680 - cw / 2 + 20), o = i ? mgE(s.u, 0.2, 0.42) : mgE(s.u, 0, 0.15); g.p(['M', x, Y - 16, 'L', x, 268], { s: '#8A4A12', w: 2, o }); g.p(['R', cx - cw / 2, 104, cw, 164, 18], { f: '#FBF1DF', s: '#C99A55', w: 2.5, o });
      g.t(this.yr(m, e[i].y), cx, 158, 34, { a: 'middle', b: 1, c: '#8A4A12', h: '#FBF1DF', o }); const F = mgFit(e[i].n, cw - 50, 2, 25, 15, 1); F.L.forEach((t, j) => g.t(t, cx, 206 + j * F.z * 1.4 - (F.L.length - 1) * 8, F.z, { a: 'middle', b: 1, h: '#FBF1DF', o }));
    }
  },
  steps: {
    ti: () => tr('ลำดับขั้นตอน', 'Steps in order'), en: 'Steps in order', still: [0, 1], par: () => [], steps: (m) => m.e.map((e) => [e.n, e.c || e.n]), read: () => [],
    at(m) { const n = m.e.length; if (m.cyc) return m.e.map((_, j) => { const a = -Math.PI / 2 + j / n * 6.2832; return [360 + 236 * Math.cos(a), 240 + 116 * Math.sin(a)]; }); const per = n <= 4 ? n : Math.ceil(n / 2), rows = Math.ceil(n / per); return m.e.map((_, j) => { const r = Math.floor(j / per), q = j % per, c = r % 2 ? per - 1 - q : q; return [per > 1 ? 104 + c * 512 / (per - 1) : 360, rows > 1 ? 160 + r * 158 : 238]; }); },
    draw(g, m, s) {
      const P = this.at(m), n = P.length, i = s.i, wd = n > 6 && !m.cyc ? 134 : n > 4 ? 148 : 158, H = 62, col = ['#F6DFA6', '#CFE3C6', '#CADDF0', '#F3CFC8', '#DCCFEA', '#D7E6E3', '#F1D9BF', '#DDE1E8'];
      const edge = (a, b) => { if (m.cyc) { const t0 = Math.atan2((a[1] - 240) / 116, (a[0] - 360) / 236); let t1 = Math.atan2((b[1] - 240) / 116, (b[0] - 360) / 236); if (t1 <= t0) t1 += 6.2832; const Q = []; for (let j = 0; j <= 12; j++) { const t = mgMix(t0, t1, j / 12); Q.push([360 + 236 * Math.cos(t), 240 + 116 * Math.sin(t)]); } return Q; } return Array.from({ length: 13 }, (_, j) => [mgMix(a[0], b[0], j / 12), mgMix(a[1], b[1], j / 12)]); }, inBox = (q, b) => Math.abs(q[0] - b[0]) < wd / 2 + 7 && Math.abs(q[1] - b[1]) < H / 2 + 7;
      for (let j = 0; j < (m.cyc ? n : n - 1); j++) { const a = P[j], b = P[(j + 1) % n], E = edge(a, b), Q = []; for (let q = 0; q < E.length - 1; q++) for (let z = 0; z < 6; z++) { const t = z / 6, pt = [mgMix(E[q][0], E[q + 1][0], t), mgMix(E[q][1], E[q + 1][1], t)]; if (!inBox(pt, a) && !inBox(pt, b)) Q.push(pt); } if (Q.length < 3) continue; const hot = j === i - 1 || (m.cyc && i === 0 && j === n - 1), c = hot ? MC.orange : '#A9B3BF'; g.ln(Q.slice(0, -2), { s: c, w: hot ? 5 : 3.5 }); const z = Q[Q.length - 1], y = Q.slice().reverse().find((p) => Math.hypot(p[0] - z[0], p[1] - z[1]) > 26) || Q[0]; g.ar(y[0], y[1], z[0], z[1], c, hot ? 5 : 3.5); }
      P.forEach((p, j) => { const on = j === i, gr = on ? 5 * mgE(s.u, 0, 0.12) : 0, seen = j <= i || m.cyc; g.p(['R', p[0] - wd / 2 - gr, p[1] - H / 2 - gr, wd + 2 * gr, H + 2 * gr, 16], { f: col[j % 8], s: on ? '#A33E2A' : '#8A94A3', w: on ? 4 : 2, o: seen ? 1 : 0.5 }); const F = mgFit(m.e[j].n, wd - 18, 2, 19, 12, on); F.L.forEach((t, q) => g.t(t, p[0], p[1] + F.z * 0.34 + (q - (F.L.length - 1) / 2) * F.z * 1.28, F.z, { a: 'middle', b: on, h: 0, o: seen ? 1 : 0.6 })); });
      /* what goes round */ const a = P[(i - 1 + n) % n], b = P[i]; if ((i > 0 || m.cyc) && s.u < 0.3) { const E = edge(a, b), t = mgE(s.u, 0, 0.28) * 12, q = Math.min(11, Math.floor(t)), z = [mgMix(E[q][0], E[q + 1][0], t - q), mgMix(E[q][1], E[q + 1][1], t - q)]; if (!inBox(z, a) && !inBox(z, b)) g.dot(z[0], z[1], 11, MC.red, { s: '#FFFFFF', w: 3 }); }
      if (m.cyc) g.t(String(i + 1), 360, 262, 62, { a: 'middle', b: 1, c: '#D9DEE6', h: 0 });
    }
  }
};
/* a wave: the frequency and the speed have sliders, the length follows (λ = v/f). The picture is as wide as three of the first waves */
function mgWavePar(m, v0, f0) { return [['f', tr('ความถี่ (Hz)', 'frequency (Hz)'), f0], ['v', tr('อัตราเร็ว (m/s)', 'speed (m/s)'), v0]].map((p) => { const b = +(m && m.b && m.b[p[0]]) || p[2], s = Math.pow(10, Math.floor(Math.log10(b)) - 1); return [p[0], p[1], +(b / 2).toPrecision(2), +(b * 2).toPrecision(2), s, b]; }); }
const mgWaveRead = (m) => [['f', mgU(mgN(m.p.f), 'Hz')], ['v', mgU(mgN(m.p.v), 'm/s')], ['λ', mgU(mgN(m.p.v / m.p.f), 'm')]];
function mgWaveDraw(g, m, s, lon) {
  const b = m.b || m.p, f = m.p.f, v = m.p.v, lam = v / f, X0 = 60, WD = 600, span = 3 * b.v / b.f, px = WD / span, L = lam * px, om = 2 * Math.PI * 0.42 * f / b.f, K = 2 * Math.PI / L, t = s.k, i = s.i, cy = lon ? 206 : 232, slow = f / (0.42 * f / b.f), A = lon ? Math.min(16, L / 9) : 62;
  g.ar(560, 100, 664, 100, MC.green, 4); g.t(tr('คลื่นไปทางนี้', 'the wave goes this way'), 548, 106, 17, { a: 'end', c: MC.green });
  if (!lon) {
    g.p(['M', X0 - 10, cy, 'L', X0 + WD + 10, cy], { s: '#C3CAD3', w: 1.6, d: [6, 7] }); const y = (x) => cy - A * Math.sin(om * t - K * (x - X0)), P = []; for (let x = 0; x <= WD; x += 6) P.push([X0 + x, y(X0 + x)]); g.ln(P, { s: MC.blue, w: 4 });
    for (let j = 0; j <= 24; j++) { const x = X0 + j * WD / 24; if (j !== 9) g.dot(x, y(x), 5.4, '#A9CDE6', { s: '#2F6FB0', w: 1.8 }); } const xr = X0 + 9 * WD / 24; g.p(['M', xr, cy - A, 'L', xr, cy + A], { s: MC.red, w: 2, d: [3, 5], o: i === 0 ? 1 : 0.4 }); g.dot(xr, y(xr), 9, MC.red, { s: '#FFFFFF', w: 2.5 });
    /* one crest, followed */ const ph = ((om * t - Math.PI / 2) / K % L + L) % L; let c1 = X0 + ph; if (i === 1) { g.ar(c1, cy - A - 34, c1, cy - A - 8, MC.green, 4); g.t(tr('สันคลื่น', 'crest'), mgClamp(c1, 90, 630), cy - A - 40, 17, { a: 'middle', b: 1, c: MC.green }); }
    if (i >= 2) { while (c1 + L > X0 + WD + 2 && c1 - L >= X0 - 2) c1 -= L; if (c1 + L <= X0 + WD + 20) mgSpan(g, c1, c1 + L, cy - A - 18, 'λ = ' + mgU(mgN(lam), 'm')); g.p(['M', X0 - 24, cy, 'L', X0 - 24, cy - A], { s: MC.violet, w: 2.5 }); g.t(tr('แอมพลิจูด', 'amplitude'), 24, cy + 24, 15, { c: MC.violet }); }
  } else {
    const xs = [], dis = (x) => A * Math.sin(om * t - K * (x - X0)), rows = 7; for (let c = 0; c <= 46; c++) xs.push(X0 + c * WD / 46);
    /* close together where the displacement falls with x: a compression */
    for (let c = 0; c < 46; c++) { const x = (xs[c] + xs[c + 1]) / 2, den = Math.cos(om * t - K * (x - X0)); g.p(['R', X0 + c * WD / 46, 140, WD / 46 + 0.8, 134, 0], { f: den > 0 ? '#E9A58F' : '#BCD6EA', o: Math.abs(den) * 0.5 }); }
    for (let r = 0; r < rows; r++) for (let c = 0; c <= 46; c++) { const x0 = xs[c] + (mgR(c, r) - 0.5) * 8, x = x0 + dis(x0); if (!(r === 3 && c === 18)) g.dot(x, 150 + r * 19 + (mgR(r, c) - 0.5) * 6, 3.3, '#41607E'); }
    const xr = xs[18]; g.p(['M', xr - A, 207, 'L', xr + A, 207], { s: MC.red, w: 2.5 }); g.dot(xr + dis(xr), 207, 9, MC.red, { s: '#FFFFFF', w: 2.5 }); g.p(['R', X0 - 34, 146, 16, 122, 5], { f: '#8A94A3', s: MC.ink, w: 2 }); const cone = X0 - 10 + dis(X0); g.p(['M', cone, 140, 'L', cone, 274], { s: MC.ink, w: 5 });
    /* pressure, highest in the compressions */ const P = []; for (let x = 0; x <= WD; x += 8) P.push([X0 + x, 336 - 30 * Math.cos(om * t - K * x)]); g.p(['M', X0, 336, 'L', X0 + WD, 336], { s: '#C3CAD3', w: 1.6, d: [6, 7] }); g.ln(P, { s: MC.orange, w: 3.5 }); g.t(tr('ความดันของอากาศ', 'air pressure'), 26, 394, 15.5, { c: '#9A5B0E' });
    let c1 = X0 + ((om * t / K) % L + L) % L; if (i === 1) { g.t(tr('ส่วนอัด', 'compression'), mgClamp(c1, 100, 620), 296, 17, { a: 'middle', b: 1, c: '#A33E2A' }); let c2 = c1 + L / 2; if (c2 > X0 + WD) c2 = c1 - L / 2; g.t(tr('ส่วนขยาย', 'rarefaction'), mgClamp(c2, 100, 620), 296, 17, { a: 'middle', b: 1, c: '#1F5688' }); }
    if (i >= 2) { while (c1 + L > X0 + WD + 2 && c1 - L >= X0 - 2) c1 -= L; if (c1 + L <= X0 + WD + 20) mgSpan(g, c1, c1 + L, 130, 'λ = ' + mgU(mgN(lam), 'm')); }
  }
  if (slow > 1.5) g.t(tr('ภาพช้าลง ' + mgN(slow, 2) + ' เท่า', 'shown ' + mgN(slow, 2) + ' times slower'), 700, 394, 15, { a: 'end', c: MC.mut });
}
function mgSpan(g, a, b, y, t) { g.p(['M', a, y - 8, 'L', a, y + 8, 'M', b, y - 8, 'L', b, y + 8, 'M', a, y, 'L', b, y], { s: MC.violet, w: 2.5 }); g.t(t, (a + b) / 2, y - 9, 18, { a: 'middle', b: 1, c: MC.violet }); }

/* ---------- a passage becomes a moving picture (task 8.14, switch "moving"; the pictures and the laws are in app/movart.js).
   The gap it fills: someone has written or typed what they teach (a process, a law, a cycle, dates) and wants to see it move, without
   knowing which sheet holds it. เคลื่อนที่ได้ on what is selected, or the page as a whole (the end of this file says where):
     1. on the device, no AI: the words name something the app knows. First a model that exists already (a typed problem through
        stScene of scenetext.js, or one of SCENE_TPL by MG_MODEL), then one of the thirteen processes of MG_T, with the numbers in the text.
        Dates in the text become a time line to scale; steps written in order become a ring or a chain
     2. nothing known, and an AI is ready: the press is the request. The AI answers with a short form (which picture, its numbers, one
        caption for each step), never with drawing code. mgFromAI checks it: only names on the list, numbers inside their range, a
        caption for each step, no year or number that is not in the passage. Handwriting is read at the same time, and what was read goes through step 1 again
     3. nothing fits: one sentence, with the storyboard as the way on. Nothing wrong is placed
   The box is an ordinary picture (type 'svg', its still in svg) with the new field mov, so older versions, thumbnails and exports show it:
     mov { v: 1, k: which, p: { numbers }, b: { the first numbers }, c: [captions written by hand or the AI, null for the app's own],
           t: title, e: [{ y, n, c }] dates or steps, cyc, be, ce, dna, rna, x, y (two metals), hold: a step, hu: how far through it }
   hold is what the presenter stopped at or stepped to: it goes with the page, so the audience screen and participants show the same step.
   Counted with the models of the free plan (planIsSim). Not played with prefers-reduced-motion: the steps are then looked at one by one ---------- */
const MG = { rt: new Map(), raf: 0, last: 0, hand: 0, busy: false };
const mgOn = () => flagOn('moving');
const mgStill = () => { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
/* whoever may change it: not a participant on the presenter's page, not a screen that only shows */
const mgMay = (it) => !!it && !it.lock && !S.present && !S.show && !(it.by === 'teacher' && isStudentSide());
const mgBare = () => S.present || S.show;

/* ---------- what is kept, made safe: from another device, a file or the AI ---------- */
const mgStr = (t, n) => String(t == null ? '' : t).replace(/[\u2190-\u21FF\u2794\u27A1\u2B05-\u2B07]/g, ' ').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').replace(/[<>]/g, '').replace(/[ \t\n\r]+/g, ' ').trim().slice(0, n);
function mgClean(q) {
  if (!q || typeof q !== 'object' || typeof q.k !== 'string' || !Object.prototype.hasOwnProperty.call(MG_T, q.k)) return null;
  const T = MG_T[q.k], m = { v: 1, k: q.k, p: {} }, num = (v, d) => { const x = Number(v); return v != null && v !== '' && isFinite(x) ? x : d; };
  if (q.k === 'timeline' || q.k === 'steps') {
    m.e = (Array.isArray(q.e) ? q.e : []).slice(0, 8).map((e) => ({ y: Math.round(mgClamp(num(e && e.y, 0), -9999, 3000)), n: mgStr(e && e.n, 70), c: mgStr(e && e.c, 220) })).filter((e) => e.n); if (q.k === 'steps') { m.e.forEach((e) => { delete e.y; }); if (m.e.length < 3) return null; if (q.cyc) m.cyc = 1; }
    else { m.e.sort((a, b) => a.y - b.y); m.e = m.e.filter((e, i) => !i || e.y !== m.e[i - 1].y || e.n !== m.e[i - 1].n); if (m.e.length < 2 || m.e[m.e.length - 1].y === m.e[0].y) return null; if (q.be) m.be = 1; else if (q.ce) m.ce = 1; }
  }
  if (q.k === 'protein') { const sq = (t, r) => { const x = String(t || '').toUpperCase().replace(/[^ACGTU]/g, '').slice(0, 24); return x.length >= 9 && !r.test(x) ? x : ''; }, r = sq(q.rna, /T/), d = r ? '' : sq(q.dna, /U/); if (r) m.rna = r; else m.dna = d || 'TACGGACTTACT'; }
  if (q.k === 'galvanic') { m.x = MG_METAL[q.x] ? q.x : 'Zn'; m.y = MG_METAL[q.y] ? q.y : 'Cu'; if (MG_METAL[m.x][0] === MG_METAL[m.y][0]) { m.x = 'Zn'; m.y = 'Cu'; } }
  const src = q.p && typeof q.p === 'object' ? q.p : {}, b0 = q.b && typeof q.b === 'object' ? q.b : {};
  if (q.k === 'market') { const a = num(src.a, 100), b = num(src.b, 2), c = num(src.c, 20), d = num(src.d, 2), e = mgxMarket({ a, b, c, d }), ok = a > 0 && a < 1e9 && b > 0 && d > 0 && b < 1e9 && d < 1e9 && Math.abs(c) < 1e9 && e.P > 0 && e.Q > 0; Object.assign(m.p, ok ? { a, b, c, d } : { a: 100, b: 2, c: 20, d: 2 }); }
  /* a quantity whose range follows the number in the text keeps that first number */
  if (/^(circle|wave|sound)$/.test(q.k)) { m.b = {}; for (const [k, , , , , d] of T.par(null)) { const v = num(b0[k], num(src[k], d)); m.b[k] = v > 1e-6 && v < 1e9 ? v : d; } if (num(src.m, 0) > 0 && q.k === 'circle') m.p.m = Math.min(1e6, num(src.m, 0)); }
  if (/^(mitosis|meiosis)$/.test(q.k)) { let n = Math.round(num(src.n, 4) / 2) * 2; if (!(n >= 2 && n <= 200)) n = 4; m.p.n = n; }
  for (const [k, , lo, hi, , d] of T.par(m)) { const v = num(src[k], d); m.p[k] = k === 'n' ? m.p.n : mgClamp(v, lo, hi); }
  /* a shift that would leave no market */ if (q.k === 'market') { const f = mgxMarket(m.p, m.p.sh); if (!(f.P > 0 && f.Q > 0)) m.p.sh = 0; }
  m.t = mgStr(q.t, 70); const n = T.steps(m).length; if (Array.isArray(q.c) && !m.e) { const c = Array.from({ length: n }, (_, i) => mgStr(q.c[i], 220) || null); if (c.some(Boolean)) m.c = c; }
  if (q.hold != null && isFinite(+q.hold)) { m.hold = mgClamp(Math.round(+q.hold), 0, n - 1); m.hu = Math.round(mgClamp(num(q.hu, 1), 0, 1) * 100) / 100; }
  return m;
}
const mgTitle = (m) => m.t || MG_T[m.k].ti();
/* the steps with the captions and how long each stays: long enough to read */
function mgSteps(m) { return MG_T[m.k].steps(m).map(([n, c], i) => { const cap = (m.c && m.c[i]) || c; return { n, c: cap, d: mgClamp(3.4 + cap.length * 0.05, 5, 10.5) }; }); }

/* ---------- one frame: the same for the canvas and the still ---------- */
let MG_BARE = false; /* no card and no sky behind it: the paper of the notebook shows through (owner, 26 Dec 2026) */
function mgDraw(g, m, i, u, k, bare) {
  MG_BARE = !!bare;
  const T = MG_T[m.k], St = mgSteps(m), n = St.length, s = { i, u, k, d: St[i].d };
  if (!bare) g.p(['R', 1, 1, MGW - 2, MGH - 2, 18], { f: MC.paper, s: MC.line, w: 2 });
  /* the numbers, then the picture under the words */
  T.draw(g, m, s);
  const F = mgFit(mgTitle(m), 500, 1, 23, 15, 1); g.t(F.L[0], 22, 34, F.z, { b: 1 });
  let x = 22; for (const [a, b] of T.read(m, s)) { const wa = mgWide(a, 15.5), wb = mgWide(String(b), 17, 1); if (x + wa + wb > 704) break; g.t(a, x, 62, 15.5, { c: MC.mut }); g.t(String(b), x + wa + 7, 62, 17, { b: 1, c: '#1F5688' }); x += wa + wb + 28; }
  const w = Math.min(22, 170 / n); for (let j = 0; j < n; j++) { const a = MGW - 20 - (n - j) * w; g.p(['R', a, 24, w - 5, 7, 3.5], { f: '#DCE2EA' }); if (j < i || (j === i && u > 0.02)) g.p(['R', a, 24, (w - 5) * (j < i ? 1 : Math.max(0.35, u)), 7, 3.5], { f: MC.orange }); }
  /* the caption, in time with the picture */
  if (!bare) g.p(['R', 12, 408, MGW - 24, 80, 14], { f: '#F3EFE6' }); g.dot(42, 448, 17, MC.orange); g.t(String(i + 1), 42, 455, 20, { a: 'middle', b: 1, c: '#FFFFFF', h: 0 });
  const C = mgFit(St[i].c, 622, 2, 22, 14), lh = C.z * 1.45, y0 = 448 + C.z * 0.34 - (C.L.length - 1) * lh / 2; C.L.forEach((t, j) => g.t(t, 72, y0 + j * lh, C.z, bare ? {} : { h: 0 }));
}
/* the clock at a moment of the timeline, so a still is always the same picture */
const mgClock = (m, i, u) => { const St = mgSteps(m); let t = 0; for (let j = 0; j < i; j++) t += St[j].d; return t + u * St[i].d; };
function mgSvg(m, bare) {
  const T = MG_T[m.k], at = m.hold != null ? [m.hold, m.hu == null ? 1 : m.hu] : T.still, out = []; mgDraw(mgPen(null, out), m, at[0], at[1], mgClock(m, at[0], at[1]), bare);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + MGW + ' ' + MGH + '" role="img">' + out.join('') + '</svg>';
}

/* ---------- playing ---------- */
function mgRt(it) {
  let r = MG.rt.get(it.id); const m = it.mov, key = m.hold == null ? '' : m.hold + ':' + m.hu;
  if (!r) { if (MG.rt.size > 60) for (const [id, q] of MG.rt) if (!q.cv || !q.cv.isConnected) MG.rt.delete(id); r = { i: 0, u: 0, k: 0, stop: null, playing: false, key }; MG.rt.set(it.id, r); if (m.hold != null) { r.i = m.hold; r.u = m.hu == null ? 1 : m.hu; } else if (mgStill() || !animOn()) { [r.i, r.u] = MG_T[m.k].still; } else r.playing = true; r.k = mgClock(m, r.i, r.u); }
  else if (r.key !== key) { /* the presenter stepped, stopped or played it on another screen */ r.key = key; if (m.hold == null) { r.stop = null; r.playing = !mgStill(); } else mgTo(it, r, m.hold, m.hu == null ? 1 : m.hu); }
  const n = MG_T[m.k].steps(m).length; if (r.i >= n) { r.i = 0; r.u = 0; } return r;
}
/* to a step: played through once and left at its end; or shown at that moment */
function mgTo(it, r, i, u) { r.i = i; if (u === 1 && !mgStill()) { r.u = 0; r.stop = i; r.playing = true; } else { r.u = u; r.stop = null; r.playing = false; } r.k = mgClock(it.mov, i, r.u); }
/* dt seconds further; true while there is more */
function mgStep(it, r, dt) {
  const St = mgSteps(it.mov); r.k += dt; r.u += dt / St[r.i].d;
  while (r.u >= 1) { if (r.stop === r.i) { r.u = 1; r.stop = null; r.playing = false; return false; } r.u = (r.u - 1) * St[r.i].d; r.i = (r.i + 1) % St.length; r.u /= St[r.i].d; } return true;
}
function mgPaint(it, r) {
  const cv = r.cv; if (!cv) return; const w = cv.clientWidth || it.w || 560; if (!w) return;
  /* as sharp as the screen, at most 1.5 million points */
  const k = Math.min(w / MGW * (window.devicePixelRatio || 1) * Math.max(0.3, (S.base || 1) * (S.zoom || 1)), 2.05), W2 = Math.round(MGW * k), H2 = Math.round(MGH * k); if (cv.width !== W2 || cv.height !== H2) { cv.width = W2; cv.height = H2; }
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W2, H2); c.setTransform(W2 / MGW, 0, 0, H2 / MGH, 0, 0); c.lineCap = c.lineJoin = 'round'; const pl = plainIt(it); MG_NIGHT = pl && !plainBare(it) ? ((S.page && S.page.paper) === 'board' && !darkBg(curBg()) ? '#22382F' : bgHex(curBg())) : ''; try { mgDraw(mgPen(c), it.mov, r.i, r.u, r.k, pl); } finally { MG_NIGHT = ''; } /* the still picture keeps its card on dark paper */
}
function mgTick(ts) {
  MG.raf = 0; const dt = MG.last ? Math.min(0.1, (ts - MG.last) / 1000) : 0.016; if (MG.last && dt < 0.0135) { MG.raf = requestAnimationFrame(mgTick); return; } MG.last = ts; let any = false;
  for (const [id, r] of MG.rt) { if (!r.playing || !r.cv || !r.cv.isConnected || MG.hand) continue; const it = findItem(id); if (!it || !it.mov || it.still) { r.playing = false; continue; } any = true; if (offView(r.cv)) continue; if (!mgStep(it, r, dt)) mgBtn(r); mgPaint(it, r); }
  if (any) MG.raf = requestAnimationFrame(mgTick); else MG.last = 0;
}
const mgKick = () => { if (!MG.raf && !MG.hand) { MG.last = 0; MG.raf = requestAnimationFrame(mgTick); } };
function mgBtn(r) { const b = r.pb; if (!b) return; const t = r.playing ? tr('หยุด', 'Pause') : tr('เล่น', 'Play'); if (b.textContent !== t) b.textContent = t; b.setAttribute('aria-pressed', r.playing ? 'true' : 'false'); if (typeof animSync === 'function') animSync(); }
/* the button of the page that plays or stops everything */
const mgIs = (id) => { const r = MG.rt.get(id); return !!(r && r.playing); };
function mgSet(id, on) { const r = MG.rt.get(id), it = findItem(id); if (!r || !it) return; if (on && mgStill()) return; r.playing = on; r.stop = null; if (on) mgKick(); mgBtn(r); }
const mgRe = (it) => { it.svg = mgSvg(it.mov, plainBare(it)); };
/* what the presenter does goes with the page, quietly: the same element stays, nothing is drawn anew here */
function mgKeep(it, f) {
  if (!mgMay(it)) return; f(it.mov); mgRe(it); const r = MG.rt.get(it.id); if (r) r.key = it.mov.hold == null ? '' : it.mov.hold + ':' + it.mov.hu;
  const el = itemElOf(it.id); if (el) { el._sig = JSON.stringify(Object.assign({}, it, { x: 0, y: 0, w: 0 })); const o = el.querySelector('svg.mgstill'); if (o) mgStillIn(o.parentNode, it); } savePage();
}
function mgStillIn(d, it) { const o = d.querySelector('svg.mgstill'), t = document.createElement('div'); t.innerHTML = cleanSvg(it.svg) || ''; const s = t.querySelector('svg'); if (!s) return; s.setAttribute('class', 'mgstill'); if (o) o.replaceWith(s); else d.insertBefore(s, d.firstChild); }
function mgGo(it, d) {
  const r = mgRt(it), n = MG_T[it.mov.k].steps(it.mov).length, i = d > 0 && r.u < 0.02 && !r.playing && r.i === 0 && r.stop == null ? 0 : (r.i + d + n) % n;
  mgTo(it, r, i, 1); if (mgMay(it)) mgKeep(it, (m) => { m.hold = i; m.hu = 1; }); if (r.playing) mgKick(); mgPaint(it, r); mgBtn(r);
}
function mgPlay(it) {
  const r = mgRt(it); if (r.playing) { r.playing = false; r.stop = null; if (mgMay(it)) mgKeep(it, (m) => { m.hold = r.i; m.hu = Math.round(r.u * 100) / 100; if (m.hu === 1) m.hu = 0.99; }); mgBtn(r); return; }
  if (mgStill()) { mgGo(it, 1); return; } if (r.u >= 0.985) { r.i = (r.i + 1) % mgSteps(it.mov).length; r.u = 0; } r.stop = null; r.playing = true; if (mgMay(it)) mgKeep(it, (m) => { delete m.hold; delete m.hu; }); mgBtn(r); mgKick();
}

/* ---------- the box ---------- */
function mgStyle() {
  if ($('#mgStyle')) return; const s = document.createElement('style'); s.id = 'mgStyle';
  s.textContent = '.item.mgbox .mgpic,.item.mgbox .mgbar{pointer-events:auto}/* else no finger reaches the buttons nor the picture; the pen still writes on it, a finger still moves the page */.item.mgbox .mgpic{position:relative}.item.mgbox .mgpic svg{border-radius:18px}.item.mgbox .mgpic canvas{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:18px;pointer-events:none}.item.mgbox .mgpic.on svg{visibility:hidden}'
    + '.item.mgbox .mgbar{display:flex;flex-wrap:wrap;align-items:center;gap:calc(6px*var(--mk,1)) calc(8px*var(--mk,1));margin-top:calc(6px*var(--mk,1));padding:calc(5px*var(--mk,1)) calc(8px*var(--mk,1));border-radius:calc(14px*var(--mk,1));background:#FFFEFA;border:1.5px solid #D8DDE4;color:#2B3440;font:600 calc(15px*var(--mk,1))/1.3 var(--ui)}'
    + '.item.mgbox .mgbar button{min-width:calc(44px*var(--mk,1));min-height:calc(44px*var(--mk,1));padding:0 calc(12px*var(--mk,1));border-radius:calc(12px*var(--mk,1));border:1px solid #D6DCE4;background:#FFFFFF;color:#2B3440;font:inherit;cursor:pointer;touch-action:manipulation;display:inline-flex;align-items:center;justify-content:center}'
    + '.item.mgbox .mgbar .mgmain{background:#EAF1F9;border-color:#A9C3DF;color:#1F5688;min-width:calc(76px*var(--mk,1))}.item.mgbox .mgbar button svg{width:calc(20px*var(--mk,1));height:calc(20px*var(--mk,1));display:block}.item.mgbox .mgbar button:focus-visible{outline:3px solid #2F6FB0;outline-offset:1px}'
    + '.item.mgbox .mgbar label{display:flex;align-items:center;gap:calc(8px*var(--mk,1));flex:1 1 calc(230px*var(--mk,1));min-width:0;max-width:100%;font-weight:500}.item.mgbox .mgbar label span{flex:0 1 auto;font-size:calc(14px*var(--mk,1));line-height:1.35}.item.mgbox .mgbar input{flex:1 1 60px;min-width:calc(80px*var(--mk,1));height:calc(44px*var(--mk,1));accent-color:#2F6FB0;touch-action:none;margin:0}.item.mgbox .mgbar output{min-width:calc(34px*var(--mk,1));text-align:right;font-weight:700;font-variant-numeric:tabular-nums}'
    + '#mgSheet .mgt{width:100%;box-sizing:border-box;font:700 18px/1.3 var(--ui);min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);margin:0 0 12px}#mgSheet .mgr{display:flex;gap:10px;align-items:flex-start;margin-bottom:10px}#mgSheet .mgr b{flex:0 0 30px;height:30px;line-height:30px;margin-top:7px;border-radius:15px;background:#D07A2C;color:#FFFFFF;text-align:center;font-size:15px}#mgSheet .mgr div{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}'
    + '#mgSheet .mgr input,#mgSheet .mgr textarea{width:100%;box-sizing:border-box;font:16px/1.5 var(--ui);padding:8px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);resize:vertical;min-height:44px}#mgSheet .mgr input{font-weight:700}#mgSheet .mgf{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}#mgSheet .mgf .btn{min-height:44px}';
  document.head.appendChild(s);
}
function mgBuild(d, it, forExport) {
  const m = mgClean(it.mov); if (!m) return; if (JSON.stringify(m) !== JSON.stringify(it.mov)) it.mov = m; if (forExport || it.still) return; mgStyle(); d.classList.add('mgbox');
  const pic = document.createElement('div'); pic.className = 'mgpic'; const sv = d.querySelector('svg'); if (sv) { sv.setAttribute('class', 'mgstill'); sv.before(pic); pic.appendChild(sv); } else d.appendChild(pic);
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); pic.appendChild(cv); const r = mgRt(it); r.cv = cv;
  const see = () => { const x = findItem(it.id) || it; if (!cv.isConnected || !x.mov) return; mgPaint(x, r); pic.classList.add('on'); if (r.playing) mgKick(); }; requestAnimationFrame(see); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { MG_FIT.clear(); if (cv.isConnected) see(); });
  if (mgBare()) return;
  const bar = document.createElement('div'); bar.className = 'mgbar no-ink'; bar.style.setProperty('--mk', String(Math.round(mgClamp(1 / (S.base || 1), 1, 3) * 100) / 100)); bar.addEventListener('pointerdown', (e) => e.stopPropagation()); bar.addEventListener('pointerup', (e) => e.stopPropagation()); bar.addEventListener('click', (e) => e.stopPropagation());
  const live = () => findItem(it.id) || it, mk = (name, html, f, c) => { const b = document.createElement('button'); b.type = 'button'; if (html) b.innerHTML = html; else b.textContent = name; if (c) b.className = c; b.title = name; b.setAttribute('aria-label', name); b.onclick = f; bar.appendChild(b); return b; }, ic = (p) => '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="' + p + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  mk('ขั้นก่อนหน้า', ic('M12.5 4.5L7 10l5.5 5.5'), () => mgGo(live(), -1)); const pb = (r.pb = mk('เล่น', '', () => mgPlay(live()), 'mgmain')); pb.removeAttribute('aria-label'); pb.removeAttribute('title'); pb.dataset.s = 'play'; pb.textContent = ''; mgBtn(r); mk('ขั้นถัดไป', ic('M7.5 4.5L13 10l-5.5 5.5'), () => mgGo(live(), 1));
  if (mgMay(it)) mk('แก้คำบรรยาย', ic('M4 16l1-4L13.5 3.5l3 3L8 15z'), () => mgEdit(it.id));
  for (const [k, label, lo, hi, st] of MG_T[m.k].par(m)) {
    const L = document.createElement('label'), sp = document.createElement('span'), rg = document.createElement('input'), o = document.createElement('output'); sp.textContent = label; rg.type = 'range'; rg.min = lo; rg.max = hi; rg.step = st; rg.value = m.p[k]; o.textContent = mgN(m.p[k]); rg.setAttribute('aria-label', label);
    rg.addEventListener('input', () => { const x = live(); x.mov.p[k] = +rg.value; o.textContent = mgN(+rg.value); mgPaint(x, mgRt(x)); }); rg.addEventListener('change', () => { const x = live(); mgKeep(x, (q) => { q.p[k] = +rg.value; }); }); L.append(sp, rg, o); bar.appendChild(L);
  }
  d.appendChild(bar);
}
/* how tall the box is with its controls, before it is on the page */
const mgTall = (w, m) => { const k = mgClamp(1 / (S.base || 1), 1, 3), n = MG_T[m.k].par(m).length, one = 254 * k + n * 238 * k <= w; return w * MGH / MGW + (one ? 62 : 62 + 50 * Math.ceil(n * 238 * k / w)) * k; };
function mgPut(q, box, opt) {
  const m = mgClean(q); if (!m || !S.page || !planSimOk({})) return null; opt = opt || {}; /* wider on a small screen, where the whole page is small */ const w0 = Math.min(600 * mgClamp(0.66 / (S.base || 1), 1, 1.7), W - 40), h0 = mgTall(w0, m), ps = picSpot(box, w0, h0), w = Math.round(Math.max(360, ps ? ps.w : w0)), h = mgTall(w, m), at = ps && ps.w >= 360 ? ps.at : [box[0], box[3] + 10];
  const it = { type: 'svg', tfit: 1, x: Math.round(mgClamp(at[0], 6, Math.max(6, W - w - 6))), y: Math.round(mgClamp(at[1], 6, Math.max(6, H - h - 6))), w, svg: mgSvg(m), alt: 'ภาพเคลื่อนไหว ' + mgTitle(m), mov: m, id: 'i' + uid() };
  if (S.sel) clearSel(); addItem(it); mgShow(it.id); return it.id;
}
/* seen whole: the page moves only when the new box is off the screen */
function mgShow(id) { requestAnimationFrame(() => { const el = itemElOf(id); if (!el || !vp || P.size) return; const r = el.getBoundingClientRect(), v = vp.getBoundingClientRect(), dy = r.top < v.top + 8 ? v.top + 70 - r.top : r.bottom > v.bottom - 70 ? Math.max(v.bottom - 76 - r.bottom, v.top + 70 - r.top) : 0; if (dy) { S.ty += dy; clampT(); applyT(); } }); }

/* ---------- the words, changed by hand ---------- */
function mgEdit(id) {
  const it = findItem(id); if (!it || !it.mov || !mgMay(it)) return; mgStyle(); let sh = $('#mgSheet'); if (!sh) { sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'mgSheet'; sh.hidden = true; sh.innerHTML = '<div class="panel" role="dialog" aria-label="แก้คำบรรยาย"><div class="histtop"><h2>แก้คำบรรยาย</h2><button class="btn" type="button" data-x="off">ปิด</button></div><div class="mgw"></div><div class="mgf"><button class="btn" type="button" data-x="own">ใช้คำของแอป</button><button class="btn solid" type="button" data-x="ok">บันทึก</button></div></div>'; document.body.appendChild(sh); sh.addEventListener('click', (e) => { if (e.target === sh) sh.hidden = true; }); }
  const m = it.mov, w = sh.querySelector('.mgw'), St = mgSteps(m), own = !m.e; w.textContent = ''; const t = document.createElement('input'); t.className = 'mgt'; t.maxLength = 70; t.value = mgTitle(m); t.setAttribute('aria-label', 'ชื่อเรื่อง'); w.appendChild(t);
  const rows = St.map((s, i) => { const r = document.createElement('div'), b = document.createElement('b'), c = document.createElement('div'), a = document.createElement('textarea'); r.className = 'mgr'; b.textContent = i + 1; a.rows = 2; a.maxLength = 220; a.value = s.c; a.setAttribute('aria-label', 'คำบรรยายขั้นที่ ' + (i + 1)); let n = null; if (m.e) { n = document.createElement('input'); n.maxLength = 70; n.value = s.n; n.setAttribute('aria-label', 'ชื่อขั้นที่ ' + (i + 1)); c.appendChild(n); } c.appendChild(a); r.append(b, c); w.appendChild(r); return { a, n, was: s.c }; });
  sh.querySelector('[data-x="own"]').hidden = !own || !(m.c || m.t); const save = (reset) => { const items = clone(S.page.items || []), x = items.find((q) => q.id === id); if (!x) { sh.hidden = true; return; } const q = x.mov; if (reset) { delete q.c; delete q.t; } else { q.t = t.value.trim() === MG_T[q.k].ti() ? '' : t.value; if (q.e) rows.forEach((r, i) => { q.e[i].n = r.n.value.trim() || q.e[i].n; q.e[i].c = r.a.value; }); else { const base = MG_T[q.k].steps(q); q.c = rows.map((r, i) => (r.a.value.trim() && r.a.value.trim() !== base[i][1] ? r.a.value : null)); } } x.mov = mgClean(q); mgRe(x); x.alt = 'ภาพเคลื่อนไหว ' + mgTitle(x.mov); setItems(items, clone(S.page.items || [])); sh.hidden = true; };
  sh.querySelector('[data-x="ok"]').onclick = () => save(false); sh.querySelector('[data-x="own"]').onclick = () => save(true); sh.querySelector('[data-x="off"]').onclick = () => { sh.hidden = true; }; closeSheets(); sh.hidden = false;
}

/* ---------- 1. what the words say, on the device ---------- */
const mgPlain = (t) => String(t || '').replace(/\\(?:text|mathrm)\{([^}]*)\}/g, '$1').replace(/\$/g, ' ').replace(/\\(?:rightarrow|to|longrightarrow|xrightarrow)\b/g, '\u2192').replace(/\\(?:,|;| |circ|cdot)/g, ' ').replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d)).replace(/[*_#`]{1,3}/g, '').replace(/ํา/g, 'ำ');
const mgNum = (t, re) => { const m = t.match(re); if (!m) return null; const v = parseFloat(String(m[1]).replace(/,(?=\d{3})/g, '').replace(/[\u2212–]/g, '-')); return isFinite(v) ? v : null; };
const MG_D = '(-?\\d[\\d,]*(?:\\.\\d+)?)', mgEq = (n, u) => new RegExp('(?:^|[^A-Za-zก-๙])' + n + '\\s*(?:=|เท่ากับ|:|คือ)?\\s*' + MG_D + (u ? '\\s*(?:' + u + ')' : ''), 'i');
/* how often, and how early, the words of a topic come: { n, at } */
function mgHits(t, re) { let n = 0, at = -1; const r = new RegExp(re.source, 'gi'); let m; while ((m = r.exec(t)) && n < 40) { if (at < 0) at = m.index; n++; if (!m[0]) r.lastIndex++; } return { n, at }; }
/* models made before this part: [words, not with these, the name in SCENE_TPL]. A name is checked when it is used */
const MG_MODEL = [
  [/ตัวเร่งปฏิกิริยา|catalyst/, null, 'ตัวเร่งปฏิกิริยา'], [/อัตราการเกิดปฏิกิริยา|ทฤษฎีการชน|reaction rate|rate of (?:a )?reaction/, /ตัวเร่ง/, 'อัตราการเกิดปฏิกิริยา', 'T'], [/สมดุลเคมี|chemical equilibrium|ปฏิกิริยาผันกลับ/, null, 'สมดุลเคมี'],
  [/ทฤษฎีจลน์ของแก๊ส|กฎของบอยล์|กฎของชาร์ล|แก๊สอุดมคติ|แก๊สในอุดมคติ|kinetic theory|ideal gas/, null, 'แก๊สในกล่อง', 'T'], [/การแพร่ของแก๊ส|diffusion of (?:a )?gas/, null, 'การแพร่ของแก๊ส'], [/ออสโมซิส|osmosis/, null, 'ออสโมซิส'], [/แพร่ผ่านเยื่อ|เยื่อหุ้มเซลล์.{0,30}การแพร่|การแพร่.{0,30}เยื่อหุ้มเซลล์/, /ออสโมซิส/, 'การแพร่ผ่านเยื่อหุ้มเซลล์'],
  [/การทำงานของเอนไซม์|เอนไซม์กับสารตั้งต้น|บริเวณเร่ง|enzyme.{0,20}substrate/, /ย่อยอาหาร/, 'เอนไซม์กับสารตั้งต้น'], [/ผู้ล่า(?:และ|กับ)เหยื่อ|predator.{0,8}prey/, null, 'ผู้ล่าและเหยื่อ'], [/การเติบโตของประชากร|การเพิ่ม(?:จำนวน)?(?:ของ)?ประชากร|population growth/, null, 'การเติบโตของประชากร'],
  [/ภูมิคุ้มกันหมู่|herd immunity/, null, 'วัคซีนกับภูมิคุ้มกันหมู่'], [/การระบาดของโรค|การแพร่ระบาด|epidemic/, /ภูมิคุ้มกันหมู่/, 'การระบาดของโรค (SIR)'], [/ระดับยาในเลือด|ความเข้มข้นของยาในเลือด/, null, 'ระดับยาในเลือด'],
  [/กัมมันตรังสี|ครึ่งชีวิต|radioactive decay|half-?life/, null, 'การสลายตัวของสารกัมมันตรังสี'], [/ข้างขึ้นข้างแรม|phases? of the moon|moon phases?/, null, 'ข้างขึ้นข้างแรม'], [/ความเร็วหลุดพ้น|escape velocity/, null, 'ความเร็วหลุดพ้น'], [/กฎ(?:ข้อที่สอง)?ของเคปเลอร์|kepler/, null, 'กฎข้อที่สองของเคปเลอร์'], [/ดาวเทียม|satellite/, /หลุดพ้น/, 'ดาวเทียมโคจร'],
  [/การอนุรักษ์โมเมนตัม|การชนแบบ(?:ไม่)?ยืดหยุ่น|conservation of momentum|elastic collision/, null, 'การชนในแนวเส้นตรง'], [/เครื่องแอตวูด|atwood/, null, 'เครื่องแอตวูด'], [/(?:ประจุ|อิเล็กตรอน|โปรตอน|อนุภาค)[^\n]{0,60}สนามแม่เหล็ก|charged? particle.{0,30}magnetic field/, null, 'ประจุในสนามแม่เหล็ก'], [/(?:ประจุ|อิเล็กตรอน|โปรตอน|อนุภาค)[^\n]{0,60}สนามไฟฟ้า|charged? particle.{0,30}electric field/, /สนามแม่เหล็ก/, 'ประจุในสนามไฟฟ้า'],
  [/โพรเจกไทล์|projectile/, null, 'โพรเจกไทล์'], [/ฮาร์มอนิกอย่างง่าย|simple harmonic/, /ลูกตุ้ม|pendulum/, 'มวลติดสปริง'], [/ลูกตุ้มอย่างง่าย|simple pendulum/, null, 'ลูกตุ้มอย่างง่าย'], [/วงกลมหนึ่งหน่วย|unit circle/, null, 'วงกลมหนึ่งหน่วยกับกราฟไซน์'], [/เส้นสัมผัสกราฟ|ความชันของเส้นสัมผัส|tangent line/, null, 'เส้นสัมผัสและอนุพันธ์'], [/ผลรวมรีมันน์|riemann sum/, null, 'ผลรวมรีมันน์'], [/การแจกแจงปกติ|normal distribution/, null, 'การแจกแจงปกติ']
];
/* one of the thirteen from its words, with the numbers of the text; null when the words do not say so */
const MG_SAY = [
  ['water', /วัฏจักร(?:ของ)?น้ำ|water cycle|hydrologic(?:al)? cycle/, (t) => { const T = mgNum(t, new RegExp(MG_D + '\\s*(?:°\\s*C|องศาเซลเซียส)', 'i')); return { p: T == null ? {} : { T } }; }, (t) => /ระเหย|evaporat/i.test(t) && /ควบแน่น|condens/i.test(t) && /หยาดน้ำฟ้า|เป็นฝน|ฝนตก|rain|precipitat/i.test(t) && !/กลั่น|ทำความเย็น|distil/i.test(t)],
  ['meiosis', /ไมโอซิส|meiosis/, (t) => ({ p: mg2n(t) }), (t) => /การแบ่งเซลล์|cell division/i.test(t) && /เซลล์สืบพันธุ์|gamete/i.test(t) && !/ไมโทซิส|mitosis/i.test(t)],
  ['mitosis', /ไมโทซิส|mitosis/, (t) => ({ p: mg2n(t) }), (t) => /การแบ่งเซลล์|cell division|วัฏจักร(?:ของ)?เซลล์|cell cycle/i.test(t) && !/ไมโอซิส|meiosis|เซลล์สืบพันธุ์|gamete/i.test(t)],
  ['blood', /ไหลเวียน(?:ของ)?(?:เลือด|โลหิต)|หมุนเวียน(?:ของ)?(?:เลือด|โลหิต)|blood circulation|circulatory system/, (t) => { const h = mgNum(t, new RegExp(MG_D + '\\s*ครั้ง\\s*(?:ต่อ|/)\\s*นาที|' + MG_D + '\\s*bpm', 'i')); return { p: h == null ? {} : { hr: h } }; }, (t) => /หัวใจห้องบน|ห้องบนขวา|atrium/i.test(t) && /ห้องล่าง|ventricle/i.test(t)],
  ['digest', /(?:การ|ระบบ)ย่อยอาหาร|digesti(?:on|ve)/, () => ({})],
  ['circle', /เคลื่อนที่(?:แบบ|เป็น|ใน)?(?:แนว)?วงกลม|สู่ศูนย์กลาง|circular motion|centripetal/, (t) => { const v = mgNum(t, new RegExp(MG_D + '\\s*(?:m/s(?!\\^?2|²)|เมตร(?:ต่อ|/)วินาที(?!\\s*กำลัง))', 'i')), r = mgNum(t, mgEq(/(?:r|R|รัศมี(?:ของวงกลม)?)/.source, 'm\\b|เมตร')), rc = mgNum(t, mgEq('(?:r|R|รัศมี)', /cm|เซนติเมตร|ซม/.source)), m = mgNum(t, new RegExp(MG_D + '\\s*(?:kg|กิโลกรัม|กก)', 'i')), T = mgNum(t, mgEq('(?:T|คาบ)', /s\b|วินาที/.source)), R = r != null ? r : rc != null ? rc / 100 : null, p = {}; if (R > 0) p.r = R; if (v > 0) p.v = v; else if (T > 0 && R > 0) p.v = +(2 * Math.PI * R / T).toPrecision(3); if (m > 0) p.m = m; return { p }; }, null, /แนวดิ่ง|vertical circle|ดาวเทียม|สนามแม่เหล็ก/],
  ['sound', /คลื่นเสียง|คลื่นตามยาว|ส่วนอัด|sound waves?|longitudinal wave/, (t) => ({ p: mgFV(t, 1) }), null, /ปรากฏการณ์ดอปเพลอร์|doppler|บีตส์/],
  ['wave', /คลื่นตามขวาง|transverse wave|(?:ความยาวคลื่น|wavelength)[^\n]{0,80}(?:ความถี่|frequency)|(?:ความถี่|frequency)[^\n]{0,80}(?:ความยาวคลื่น|wavelength)|v\s*=\s*f\s*(?:λ|\\lambda)/, (t) => ({ p: mgFV(t, 0) }), null, /คลื่นเสียง|คลื่นตามยาว|คลื่นนิ่ง|เลี้ยวเบน|แทรกสอด|โฟตอน|แสง|แม่เหล็กไฟฟ้า|standing wave|diffraction|interference|photon|light/],
  ['season', /(?:การเกิด|เกิด)ฤดู(?:กาล)?|ฤดูกาล|แกนโลก(?:ที่)?เอียง|แกนของโลกเอียง|วิษุวัต|อายัน|the seasons|solstice|equinox/, (t) => { const a = mgNum(t, new RegExp('ละติจูด(?:ที่)?\\s*' + MG_D, 'i')), b = a == null ? mgNum(t, new RegExp('latitude\\s*(?:of)?\\s*' + MG_D, 'i')) : a; return { p: b == null ? {} : { lat: /ละติจูด[^\n]{0,20}(?:ใต้|S\b)/.test(t) ? -Math.abs(b) : b } }; }],
  ['protein', /สังเคราะห์โปรตีน|(?:ถอดรหัส|แปลรหัส|transcription|translation)[^\n]{0,80}(?:DNA|RNA|ดีเอ็นเอ|อาร์เอ็นเอ|โปรตีน|ยีน|protein)|(?:DNA|RNA|ดีเอ็นเอ|อาร์เอ็นเอ|โปรตีน|ยีน)[^\n]{0,80}(?:ถอดรหัส|แปลรหัส|transcription|translation)|protein synthesis/, (t) => mgSeq(t)],
  ['galvanic', /เซลล์กัลวานิก|เซลล์แกลแวนิก|เซลล์แกลวานิก|เซลล์แดเนียล|galvanic cell|voltaic cell|daniell cell/, (t) => { const o = []; for (const k of Object.keys(MG_METAL)) { const a = t.search(new RegExp('(?:^|[^A-Za-z])' + k + '(?![a-z])')), b = k === 'Ag' ? t.search(/โลหะเงิน|ขั้วเงิน|แผ่นเงิน/) : t.search(MG_METAL[k][2]), at = Math.min(a < 0 ? 1e9 : a, b < 0 ? 1e9 : b); if (at < 1e9) o.push([at, k]); } o.sort((a, b) => a[0] - b[0]); return o.length === 2 ? { x: o[0][1], y: o[1][1] } : {}; }],
  ['market', /ดุลยภาพ(?:ของ)?ตลาด|ราคาดุลยภาพ|อุปสงค์(?:และ|กับ|\s*)อุปทาน|กฎ(?:ของ)?อุป(?:สงค์|ทาน)|supply and demand|demand and supply|market equilibrium/, (t) => { const L = (n) => { const m = t.match(new RegExp('Q\\s*_?\\{?\\s*' + n + '\\}?\\s*=\\s*([^\\n,;ก-๙A-OR-Za-or-z]*P?[^\\n,;ก-๙A-OQ-Za-oq-z]*)', 'i')); if (!m) return null; let k = 0, q = 0, ok = 0; m[1].replace(/\s+/g, '').replace(/[\u2212–]/g, '-').replace(/([+-]?)(\d+(?:\.\d+)?)?(P)?/gi, (_, s, v, P) => { if (!v && !P) return ''; ok = 1; const x = (s === '-' ? -1 : 1) * (v ? +v : 1); if (P) k += x; else q += x; return ''; }); return ok && k ? [q, k] : null; }, D = L('d'), Q = L('s'); return D && Q && D[1] < 0 && Q[1] > 0 ? { p: { a: D[0], b: -D[1], c: Q[0], d: Q[1] } } : {}; }]
];
const mg2n = (t) => { const n = mgNum(t, /2\s*n\s*=\s*(\d+)/i) || mgNum(t, /โครโมโซม\s*(\d+)\s*(?:แท่ง|เส้น)/); return n >= 2 && n % 2 === 0 ? { n } : {}; };
function mgFV(t, sound) {
  const f0 = mgNum(t, new RegExp(MG_D + '\\s*(?:Hz|เฮิรตซ์|เฮิร์ตซ์)', 'i')), fk = mgNum(t, new RegExp(MG_D + '\\s*(?:kHz|กิโลเฮิรตซ์)', 'i')), v = mgNum(t, new RegExp(MG_D + '\\s*(?:m/s(?!\\^?2|²)|เมตร(?:ต่อ|/)วินาที)', 'i')), l = mgNum(t, new RegExp('(?:λ|\\\\lambda|ความยาวคลื่น|wavelength)\\s*(?:=|เท่ากับ|:|of|is)?\\s*' + MG_D + '\\s*(?:m\\b|เมตร)', 'i')), Tc = sound ? mgNum(t, new RegExp(MG_D + '\\s*(?:°\\s*C|องศาเซลเซียส)', 'i')) : null, f = fk != null ? fk * 1000 : f0, p = {};
  /* two of the three give the third; the speed of sound in air from its temperature, v = 331 + 0.6 t */
  if (f > 0) p.f = f; if (v > 0) p.v = v; else if (f > 0 && l > 0) p.v = +(f * l).toPrecision(4); else if (Tc != null && Tc > -60 && Tc < 60) p.v = +(331 + 0.6 * Tc).toPrecision(4); if (!p.f && v > 0 && l > 0) p.f = +(v / l).toPrecision(4); return p;
}
/* the bases in the text: mRNA as it is; DNA as the template read from 3' to 5' */
function mgSeq(t) {
  const m = t.match(/([53])?\s*(?:'|′|’|\\prime)?\s*-?\s*((?:[ACGTU][ \-]?){9,})\s*-?\s*([53])?\s*(?:'|′|’)?/); if (!m) return {}; const s = m[2].replace(/[^ACGTU]/g, ''); if (/U/.test(s)) return /T/.test(s) ? {} : { rna: m[1] === '3' ? [...s].reverse().join('') : s };
  const five = m[1] === '5' || (!m[1] && m[3] === '3'), three = m[1] === '3' || (!m[1] && m[3] === '5'), near = t.slice(Math.max(0, m.index - 60), m.index + m[0].length + 40), tpl = /แม่แบบ|template/i.test(near), code = /สายเข้ารหัส|coding strand|sense strand/i.test(near) || (!tpl && (five || (!three && /^ATG/.test(s)))), rev = [...s].reverse().join('');
  /* a coding strand from 5' reads like the mRNA: its template from 3' is each base's partner */
  if (code) { const c = three ? rev : s; return { dna: [...c].map((b) => ({ A: 'T', T: 'A', G: 'C', C: 'G' }[b])).join('') }; } return { dna: five ? rev : s };
}
/* dates: a line, or a part of one, that has a year and says what happened */
function mgDates(t) {
  const e = [], parts = t.replace(/([^\n])\s*(?=(?:พ\.\s*ศ\.|ค\.\s*ศ\.)\s*\d)/g, '$1\n').split(/\n+/); let be = 0, ce = 0;
  for (let q of parts) {
    q = q.replace(/^\s*(?:[-•·]|\d{1,2}[.)])\s+/, '').trim(); const m = q.match(/(?:(พ\.\s*ศ\.|พศ\.?|B\.?E\.?)|(ค\.\s*ศ\.|คศ\.?|A\.?D\.?|C\.?E\.?))?\s*(\d{3,4})(?!\s*(?:[\d.,]*\s*(?:บาท|คน|เมตร|กิโล|กรัม|m\b|km|kg|Hz|°|%|ปี|วัน|หน้า|ข้อ)))(?:\s*(?:ถึง|-|–)\s*(?:พ\.\s*ศ\.|ค\.\s*ศ\.)?\s*\d{2,4})?/); if (!m) continue;
    const y = +m[3], era = m[1] ? 'be' : m[2] ? 'ce' : y >= 2300 && y <= 2700 ? 'be' : y >= 1000 && y <= 2100 && /^\s*(?:ปี\s*)?\d{4}/.test(q) ? 'ce' : ''; if (!era || (era === 'be' && y < 700 && !m[1])) continue; let n = (q.slice(0, m.index) + ' ' + q.slice(m.index + m[0].length)).replace(/^\s*(?:ใน)?(?:ปี)?\s*|^[\s:,\-–—]+|[\s:,;\-–—]+$/g, '').replace(/\s+/g, ' ').replace(/^[:,\-–—]\s*/, '').trim(); if (n.length < 3) continue; if (era === 'be') be++; else ce++;
    e.push({ y: era === 'be' ? y - 543 : y, n: mgShort(n), c: n.length > mgShort(n).length ? n : '' });
  }
  if (e.length < 3 || new Set(e.map((x) => x.y)).size < 3) return null; return { k: 'timeline', e, be: be >= ce ? 1 : 0, ce: be >= ce ? 0 : 1 };
}
/* the first words of a long line, cut at a space */
function mgShort(t) { t = t.trim(); if (t.length <= 46) return t; const a = t.slice(0, 46), i = a.lastIndexOf(' '); return i > 12 ? a.slice(0, i) : mgWords(t).reduce((o, w) => (o[1] || o[0].length + w.length > 46 ? [o[0], 1] : [o[0] + w, 0]), ['', 0])[0]; }
/* steps in order: numbered lines with a word that says so, or names joined with arrows */
function mgOrder(t) {
  const cyc = /วัฏจักร|วงจรชีวิต|cycle/i.test(t), lines = t.split(/\n+/).map((x) => x.trim()).filter(Boolean), split = (x) => { const m = x.match(/^(.{2,48}?)(?:\s*[:：]\s*|\s+[-–—]\s+|\s+(?=\())(.+)$/); return m ? { n: m[1].trim(), c: x.replace(/\s*[:：]\s*/, ' ') } : { n: mgShort(x), c: x.length > mgShort(x).length ? x : '' }; };
  for (const l of lines) { const a = l.split(/\s*(?:→|⟶|⇒|=>|->|-->|>)\s*/).map((x) => x.replace(/^[^:]{0,40}:\s*/, (q, i) => (i ? q : '')).trim()).filter(Boolean); if (a.length >= 3 && a.length <= 9 && a.every((x) => x.length <= 60) && !/[=\d]\s*$/.test(a[0])) { const back = a.length > 3 && a[a.length - 1] === a[0]; if (back) a.pop(); if (a.length <= 8 && !/[+\u207a\u207b]|\\ce/.test(l)) return { k: 'steps', cyc: back || cyc ? 1 : 0, e: a.map((x) => split(x)) }; } }
  if (!cyc && !/ขั้นตอน|ขั้นที่|ลำดับ|กระบวนการ|ระยะที่|process|stages?|steps?/i.test(t) || /วัตถุประสงค์|จุดประสงค์|ตัวชี้วัด|จงหา|จงตอบ|objectives/i.test(t)) return null; const e = [];
  for (const l of lines) { const m = l.match(/^(?:ขั้น(?:ตอน)?(?:ที่)?|ระยะ(?:ที่)?|step|stage)?\s*(\d{1,2})\s*[.):\-]?\s+(.{2,})$/i); if (m && +m[1] === e.length + 1) e.push(split(m[2])); else if (m && +m[1] === 1 && e.length >= 3) break; } if (e.length < 3 || e.length > 8 || e.some((x) => /[?？]|^ก[.)]/.test(x.n))) return null; return { k: 'steps', cyc: cyc ? 1 : 0, e };
}
/* the title of the passage when its first line is short and is not itself a step or a date */
function mgHead(t, q) { const l = (t.split(/\n/).map((x) => x.trim()).filter(Boolean)[0] || '').replace(/[:：]\s*$/, ''); return l.length >= 4 && l.length <= 60 && !/^\d|→|->|[?=]/.test(l) && !(q.e || []).some((e) => l.includes(e.n)) ? l : ''; }
/* everything the words say, the surest first. skip: what is on the page already */
function mgPick(text, skip) {
  const t = mgPlain(text), out = [], add = (sc, at, o) => { if (!(skip || []).includes(o.model || o.k)) out.push([sc - Math.min(4, at / 400), o]); }; if (t.replace(/\s/g, '').length < 4) return null;
  for (const [k, re, val, also, not] of MG_SAY) { const h = mgHits(t, re); if (not && not.test(t)) continue; if (h.n) add(10 + Math.min(6, h.n * 2), h.at, Object.assign({ k }, val(t))); else if (also && also(t)) add(8, 0, Object.assign({ k }, val(t))); }
  for (const [re, not, name, T] of MG_MODEL) { const h = mgHits(t, re); if (h.n && !(not && not.test(t))) add(9.5 + Math.min(6, h.n * 2), h.at, { model: name, T }); }
  if (out.length) { out.sort((a, b) => b[0] - a[0]); return out[0][1]; } const d = mgDates(t); if (d && !(skip || []).includes('timeline')) { d.t = mgHead(t, d); return d; } const o = mgOrder(t); if (o && !(skip || []).includes('steps')) { o.t = mgHead(t, o); return o; } return null;
}
/* a problem with numbers goes to the reader of problems made before (scenetext.js), a paragraph at a time */
async function mgProblem(text) {
  const P = mgPlain(text).split(/\n{1,}/).map((x) => x.trim()).filter((x) => x.length > 8 && x.length <= 400 && /\d/.test(x) && /ตกอิสระ|โพรเจกไทล์|พื้นเอียง|ทางลาด|สปริง|ลูกตุ้ม|ขว้าง|โยน|ปล่อย(?:วัตถุ|ลูก|ก้อน|หิน|กล่อง|ให้ตก)|ยิง|projectile|free fall|incline|spring|pendulum|thrown?|dropped/i.test(x)).slice(0, 6); if (!P.length) return null;
  try { await need('scene'); } catch (e) { return null; } for (const x of P) { let sp = null; try { sp = MODEV.scene('stScene')(x); } catch (e) { sp = null; } if (sp) return sp; } return null;
}
async function mgModel(name, T, text) {
  try { await need('scene'); } catch (e) { return null; } if (!SCENE_TPL) return null; for (const k of Object.keys(SCENE_TPL)) for (const t of SCENE_TPL[k] || []) if (t[0] === name && t[2] && !t[2].animal) { const sp = scClean(JSON.parse(JSON.stringify(t[2]))); if (T && sp.T != null) { const x = mgPlain(text || ''), K = mgNum(x, new RegExp(MG_D + '\\s*(?:K\\b|เคลวิน)')), C = mgNum(x, new RegExp(MG_D + '\\s*(?:°\\s*C|องศาเซลเซียส)', 'i')), v = K != null ? K : C != null ? C + 273 : null; if (v > 50 && v < 2000) sp.T = v; } return sp; } return null;
}
function mgPutModel(sp, box) {
  if (!S.page || !planSimOk(sp)) return null; const w0 = Math.min(520, W - 40), ps = picSpot(box, w0, Math.round(w0 * 0.95)), free = MODEV.scene('scNoFrame')(sp), w = Math.round(Math.max(340, ps ? ps.w : w0)), id = 'i' + uid(), at = ps ? ps.at : [box[0], box[3] + 10]; addItem(Object.assign({ type: 'scene', spec: sp, x: Math.round(mgClamp(at[0], 6, Math.max(6, W - w - 6))), y: Math.round(mgClamp(at[1], 6, Math.max(6, H - w * 0.95 - 6))), w, id }, free ? { fr: 0 } : {})); if (S.sel) clearSel(); mgShow(id); return id;
}

/* ---------- 2. the AI, only when asked by the press ---------- */
function mgPrompt(text, pic) {
  const L = Object.keys(MG_T).filter((k) => k !== 'timeline' && k !== 'steps').map((k) => { const m = mgClean({ k }), T = MG_T[k]; return '- ' + k + ': ' + T.en + '. values: ' + (T.par(m).map((p) => p[0] + ' (' + (/^(circle|wave|sound)$/.test(k) ? 'any positive number, SI' : p[2] + ' to ' + p[3]) + ')').join(', ') || 'none') + (k === 'market' ? ', a b c d of Qd = a - bP and Qs = c + dP' : k === 'galvanic' ? ', x and y: two metals of ' + Object.keys(MG_METAL).join(' ') : k === 'protein' ? ', dna: template bases read from 3\' to 5\', or rna' : '') + '. steps: ' + T.steps(m).map((s) => s[0]).join(' | '); }).join('\n');
  return 'Someone has a passage in a Thai teaching notebook and wants it as a moving picture. You do not draw. You choose which ready-made picture of the app shows exactly what the passage is about, or say that none does.\n'
    + 'Pictures:\n' + L + '\n- timeline: events with years, all of them in the passage. events: [{"year": 1932, "era": "CE" or "BE", "name": "at most 40 letters", "text": "one sentence"}]\n- steps: a process or cycle told in order in the passage and not in the list above, 3 to 8 steps. "cycle": true when the last leads to the first. steps: [{"name": "at most 24 letters", "text": "one sentence"}]\n- model: a simulation of the app, name exactly one of: ' + MG_MODEL.map((x) => x[2]).join(' | ') + '\n- none: nothing above shows it correctly, or it does not move or change. Choosing none is right whenever you are not sure.\n\n'
    + 'Answer with one JSON object and nothing else:\n{"use": "water", "values": {}, "title": "short title in the language of the passage", "captions": ["one short sentence for each step, in the order of the steps, in the language of the passage"]' + (pic ? ', "read": "the writing in the picture, transcribed"' : '') + '}\nRules: values only when the passage gives the number. Captions at most 110 letters, plain words, scientifically correct, no arrows, no emoji, no numbers that are not in the passage. Never invent a year, a number or a name.' + (pic ? '\nThe picture is the handwriting of the passage.' : '') + (text ? '\n\nThe passage:\n"""\n' + String(text).slice(0, 5000) + '\n"""' : '');
}
/* { q what to place, read } from the answer; q null when it says none or does not pass */
function mgFromAI(ans, text) {
  let j = null; const t = String(ans || ''), a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a >= 0 && b > a) try { j = JSON.parse(t.slice(a, b + 1)); } catch (e) { j = null; } if (!j || typeof j !== 'object') return { q: null, bad: 1 };
  const read = typeof j.read === 'string' ? j.read.trim().slice(0, 6000) : '', src = mgPlain(text + '\n' + read), nums = new Set((src.replace(/,(?=\d{3})/g, '').match(/\d+(?:\.\d+)?/g) || []).map(Number)), sane = (c) => { const x = mgStr(c, 170); return x && (x.match(/\d+(?:\.\d+)?/g) || []).every((n) => nums.has(+n)) ? x : null; }, use = String(j.use || '');
  if (use === 'model') { const n = MG_MODEL.find((x) => x[2] === j.name); return { q: n ? { model: n[2], T: n[3] } : null, read }; }
  if (use === 'timeline') { const E = (Array.isArray(j.events) ? j.events : []).filter((e) => e && isFinite(+e.year) && nums.has(+e.year)).map((e) => ({ y: e.era === 'BE' ? +e.year - 543 : +e.year, n: sane(e.name), c: sane(e.text) || '', be: e.era === 'BE' })).filter((e) => e.n); const be = E.filter((e) => e.be).length * 2 >= E.length; return { q: E.length >= 2 ? mgClean({ k: 'timeline', e: E, be, ce: !be, t: sane(j.title) }) : null, read }; }
  if (use === 'steps') { const E = (Array.isArray(j.steps) ? j.steps : []).map((e) => ({ n: sane(e && e.name), c: sane(e && e.text) || '' })); return { q: E.length >= 3 && E.length <= 8 && E.every((e) => e.n) ? mgClean({ k: 'steps', e: E, cyc: j.cycle === true, t: sane(j.title) }) : null, read }; }
  if (!Object.prototype.hasOwnProperty.call(MG_T, use)) return { q: null, read }; const v = j.values && typeof j.values === 'object' ? j.values : {}, p = {}; for (const k of Object.keys(v)) if (typeof v[k] === 'number' && nums.has(Math.abs(v[k]))) p[k] = v[k];
  const seq = (x) => (typeof x === 'string' && src.toUpperCase().replace(/[^ACGTU]/g, '').includes(x.toUpperCase().replace(/[^ACGTU]/g, '')) ? x : ''), n = MG_T[use].steps(mgClean({ k: use })).length, C = Array.isArray(j.captions) && j.captions.length === n ? j.captions.map(sane) : null; return { q: mgClean({ k: use, p, c: C, t: sane(j.title), x: v.x, y: v.y, dna: seq(v.dna), rna: seq(v.rna) }), read };
}

/* ---------- the command ---------- */
function mgNone(sel, why) {
  const t = why || 'ยังไม่มีภาพเคลื่อนไหวที่ตรงกับเรื่องนี้'; if (!sel || !flagOn('story')) { toast(t, 4500); return; }
  toast(t, 9000, 'ทำสตอรี่บอร์ด', () => { need('story').then(() => { if (!planGate('story')) return; S.sel = { strokes: sel.strokes.slice(), items: sel.items.slice(), box: sel.box.slice() }; sbFromSel(); }).catch(() => {}); });
}
async function mgDo(q, box, text) { if (!q) return null; if (q.model) { const sp = await mgModel(q.model, q.T, text); return sp ? mgPutModel(sp, box) : null; } return mgPut(q, box); }
/* text: what is known of the passage; sel: what a storyboard would start from; ink: the lines nobody has read yet; skip: on the page already */
async function mgRun(text, box, sel, ink, skip) {
  if (MG.busy) return; if (!planSimOk({})) return; MG.busy = true; const pid = S.pid; let FW = null;
  try {
    if (text) { const sp = await mgProblem(text); if (S.pid !== pid) return; if (sp && !(skip || []).includes(sp.title)) { mgPutModel(sp, box); return; } const q = mgPick(text, skip); if (q && (await mgDo(q, box, text) || S.pid !== pid)) return; if (S.pid !== pid) return; if (q) return mgNone(sel);
      /* a topic with living things for the page (task 9.19): shown first, placed by a second tap */ if (flagOn('livelay')) { try { await need('livelay'); if (S.pid !== pid || (LLH.take && await LLH.take(text))) return; } catch (e) { /* that part is off */ } } }
    const task = ink.length ? 'read' : 'gen', lim = AI.limits ? AI.limits(task) : null, can = AI.ready(task) && !(ink.length && lim && !lim.images);
    if (!can) { if (ink.length && !text) { needAIInk('read', true); return; } mgNone(sel); return; }
    const ctl = new AbortController(); FW = floatWait('กำลังหาภาพเคลื่อนไหวที่ตรงกับเรื่อง', ['อ่านเรื่อง', 'เลือกแบบที่ถูกต้อง'], () => ctl.abort(), box); const im = ink.length ? await inkBlob(ink, 14) : null; if (ink.length && !im && !text) { mgNone(sel); return; }
    const res = await AI.run(task, mgPrompt(text, !!im), Object.assign({ signal: ctl.signal, maxTokens: 1800, noNotation: true }, im ? { images: [im.blob], ink: true } : {})); if (S.pid !== pid || ctl.signal.aborted) return; const o = mgFromAI(res && res.text, text);
    if (im && o.read) { const m = await inkGet('text', ink); if (m) inkPut(m, { text: o.read }); }
    /* what was just read may be something the app knows by itself, with the numbers as they were written */
    const all = [text, o.read].filter(Boolean).join('\n'); let done = null; if (o.read) { const sp = await mgProblem(all); if (sp) done = mgPutModel(sp, box); else { const q = mgPick(all, skip); if (q && (!o.q || (q.k || q.model) === (o.q.k || o.q.model) || !/^(timeline|steps)$/.test(q.k || ''))) done = await mgDo(o.q && q.k === o.q.k && q.k !== 'timeline' ? Object.assign({}, q, { c: o.q.c, t: o.q.t || q.t }) : q, box, all); } }
    if (!done && S.pid === pid) done = await mgDo(o.q, box, all); if (!done && S.pid === pid) mgNone(sel, o.bad ? 'AI ตอบกลับมาใช้ไม่ได้ ลองอีกครั้ง' : '');
  } catch (e) { if (!(e && e.code === 'cancelled')) mgNone(sel, aiErr(e)); } finally { if (FW) FW.close(); MG.busy = false; }
}
/* what is selected: the lines that are not only riding on a box, the typed words */
function mgWhat() { const refs = S.sel.strokes.filter((r) => !(S.sel.ride && S.sel.ride.has && S.sel.ride.has(r.id))); return { refs, typed: S.sel.items.map(findItem).filter((it) => it && (!it.type || it.type === 'text')).map((it) => it.md || '').join('\n').trim().slice(0, 6000) }; }
async function mgFromSel() {
  if (!S.sel || !mgOn()) return; const { refs, typed } = mgWhat(), sel = { strokes: refs.slice(), items: S.sel.items.slice(), box: S.sel.box.slice() };
  const m = refs.length ? await inkGet('text', refs) : null, rd = m ? m.text || '' : ''; await mgRun([typed, rd].filter(Boolean).join('\n'), sel.box, sel, rd ? [] : refs, []);
}
async function mgFromPage() {
  if (!S.page || !S.pid || !mgOn()) return; const its = visibleItems().filter((it) => (!it.type || it.type === 'text') && it.md && !it.diary), mine = S.mine.filter((s) => !s.on).map((s) => ({ layer: DEV, id: s.id })), V = [mgClamp(toLogical(vp.getBoundingClientRect().left, 0)[0], 0, W), 0, W, 0];
  let t = ''; try { t = await dpText(dpPageNow()); } catch (e) { t = its.map((i) => i.md).join('\n'); } const head = (S.page && S.page.title) || '', seen = visibleItems().map((i) => (i.mov ? i.mov.k : i.type === 'scene' && i.spec ? i.spec.title : '')).filter(Boolean), names = []; if (SCENE_TPL) for (const k of Object.keys(SCENE_TPL)) for (const x of SCENE_TPL[k] || []) if (x[2] && seen.includes(x[2].title)) names.push(x[0]);
  const read = /\[(?:what was read from the page before|handwriting on the page, as read before)\]/.test(t); t = (head + '\n' + t).split('\n').filter((l) => !/^\[[a-z][^\]]*\]$/.test(l.trim())).join('\n').trim(); const ink = read ? [] : mine;
  if (!t && !ink.length) { toast('เขียนหรือพิมพ์เรื่องที่อยากเห็นก่อน เช่น วัฏจักรของน้ำ', 4000); return; }
  /* beside what the page says, near what is on the screen */ const box = its.length ? itemBox(its[its.length - 1]) : ink.length ? selBox({ strokes: ink, items: [] }) : [V[0] + 20, viewSpot(500, 400)[1], V[0] + 60, viewSpot(500, 400)[1] + 10], sel = its.length || mine.length ? { strokes: ink, items: its.map((i) => i.id), box } : null; await mgRun(t, box, sel, ink, seen.concat(names));
}

/* ---------- where it is found: no button of its own (the owner, 24 Dec 2026: too many buttons). เคลื่อนที่ได้ on typed words comes straight here
   (movText in the main file); on writing or a drawing its sheet gets one more choice on top; the model sheet lists the pictures and its
   box for a description knows them, and left empty it takes the page; the command search has the page too ---------- */
async function mgOffer(top, done) {
  if (!S.sel || !mgOn()) return; const o = mgWhat(), refs = o.refs, m = refs.length ? await inkGet('text', refs) : null, text = [o.typed, (m && m.text) || ''].filter(Boolean).join('\n'), q = text ? mgPick(text, []) : null; if (!top.isConnected || top.parentNode.querySelector('.mgoffer')) return;
  const can = !text || !m ? AI.ready('read') : AI.ready('gen'); if (!q && !can) return; const b = document.createElement('button'), s = q ? mgClean(q) : null; b.type = 'button'; b.className = 'mvopt mgoffer'; b.style.cssText = 'width:100%;margin:0 0 12px;min-height:56px'; b.innerHTML = '<b></b><span></span>';
  b.firstChild.textContent = q ? 'ภาพเคลื่อนไหวจากเรื่องที่เขียน' : 'เป็นเรื่องที่เขียน ไม่ใช่ภาพวาด'; b.lastChild.textContent = s ? mgTitle(s) : q ? q.model : 'ให้ AI อ่าน แล้วทำเป็นภาพเคลื่อนไหวพร้อมคำบรรยาย';
  const keep = S.sel; b.onclick = () => { done(); if (!S.sel || S.sel.quiet) S.sel = Object.assign({}, keep, { quiet: false }); mgFromSel(); }; top.before(b);
}
const MG_DOM = { phys: ['circle', 'wave', 'sound'], chem: ['galvanic'], bio: ['mitosis', 'meiosis', 'protein', 'blood', 'digest'], earth: ['water', 'season'], stat: ['market'] };
/* a place on the part of the page that is seen */
const mgSpot = () => { const v = viewSpot(500, 400); return [v[0], v[1], v[0] + 40, v[1] + 10]; };
function mgList(box, doms, q, none) {
  for (const c of box.querySelectorAll('.chip[data-d]')) { const n = (MG_DOM[c.dataset.d] || []).length; if (n) c.textContent = c.textContent.replace(/\d+$/, (x) => +x + n); }
  const tip = document.createElement('div'); tip.className = 'note small'; tip.textContent = 'เว้นช่องว่างไว้แล้วกดปุ่มนี้ จะใช้เรื่องที่เขียนในหน้านี้'; box.querySelector('.scnai').appendChild(tip);
  const L = []; for (const d of doms) for (const k of MG_DOM[d] || []) { const T = MG_T[k], m = mgClean({ k }); if (!q || (T.ti() + ' ' + T.en + ' ' + mgSteps(m).map((s) => s.n + ' ' + s.c).join(' ')).toLowerCase().includes(q)) L.push(m); } if (!L.length) return;
  const h = document.createElement('h3'), g = document.createElement('div'); h.textContent = 'กระบวนการทีละขั้น พร้อมคำบรรยาย'; g.className = 'simgrid mggrid';
  for (const m of L) { const b = document.createElement('button'); b.type = 'button'; b.className = 'simpick'; b.innerHTML = '<div style="border-radius:10px;overflow:hidden"></div><b></b><span></span>'; b.firstChild.innerHTML = cleanSvg(mgSvg(m)) || ''; b.querySelector('b').textContent = mgTitle(m); for (const x of mgSteps(m)) { const n = document.createElement('i'); n.textContent = x.n; n.style.cssText = 'font-style:normal;display:inline-block;margin-right:8px'; b.querySelector('span').appendChild(n); } b.onclick = () => { $('#simSheet').hidden = true; mgPut(m, mgSpot()); }; g.appendChild(b); }
  const at = box.querySelector('.scnai'); if (none) for (const n of box.querySelectorAll(':scope > .note')) n.remove(); box.insertBefore(h, at); box.insertBefore(g, at);
}
/* the box for a description: a picture of this part from its name or its passage. A model by its name only when no AI can make the one described */
async function mgSay(t) { const q = mgPick(t, []); if (!q || (q.model && AI.ready('gen'))) return false; return !!(await mgDo(q, mgSpot(), t)); }

