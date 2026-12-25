/* BURIN part: aicheck (loaded when first used) */
/* ---------- checking what AI made (switch "aicheck") ----------
   Two layers. Layer 1 is worked out here on the device, with no AI and no internet, in slices of a few milliseconds that
   wait while a pen or a finger is on the page: every step made of numbers is worked again, units, the marked choice against
   the working, choices worth the same, equations put back in, chemical equations counted, parts missing, text cut off,
   broken LaTeX, Thai typing. Layer 2 is one short AI request in the background for what the device cannot decide: another
   reading that answers without seeing the key. Nothing here ever delays what is shown.
   The arithmetic follows tools/bank_arith.py and the values of choices chNum2 (tools/bank_num.py); both are kept as they are. */

/* ===== 1. numbers, units and steps ===== */
/* a unit as [factor to SI, m, kg, s, A, K, mol, cd] */
const AC_U0 = { m: [1, 1], g: [1e-3, 0, 1], s: [1, 0, 0, 1], A: [1, 0, 0, 0, 1], K: [1, 0, 0, 0, 0, 1], mol: [1, 0, 0, 0, 0, 0, 1], cd: [1, 0, 0, 0, 0, 0, 0, 1],
  N: [1, 1, 1, -2], J: [1, 2, 1, -2], W: [1, 2, 1, -3], Pa: [1, -1, 1, -2], V: [1, 2, 1, -3, -1], 'Ω': [1, 2, 1, -3, -2], C: [1, 0, 0, 1, 1], F: [1, -2, -1, 4, 2],
  T: [1, 0, 1, -2, -1], Wb: [1, 2, 1, -2, -1], H: [1, 2, 1, -2, -2], Hz: [1, 0, 0, -1], L: [1e-3, 3], eV: [1.602e-19, 2, 1, -2], bar: [1e5, -1, 1, -2], cal: [4.184, 2, 1, -2] };
const AC_U1 = { min: [60, 0, 0, 1], h: [3600, 0, 0, 1], hr: [3600, 0, 0, 1], atm: [101325, -1, 1, -2], rad: [1], Wh: [3600, 2, 1, -2], kWh: [3.6e6, 2, 1, -2], ohm: [1, 2, 1, -3, -2], l: [1e-3, 3], degC: [1, 0, 0, 0, 0, 1], M: [1e3, -3, 0, 0, 0, 0, 1], 'mL': [1e-6, 3], ml: [1e-6, 3] };
const AC_PRE = { k: 1e3, M: 1e6, G: 1e9, c: 1e-2, m: 1e-3, 'μ': 1e-6, u: 1e-6, n: 1e-9, p: 1e-12, d: 1e-1, f: 1e-15, T: 1e12 };
const acU1 = {};
function acUnit1(w) {
  if (Object.prototype.hasOwnProperty.call(acU1, w)) return acU1[w];
  let r = null; const full = (a, k) => [a[0] * k].concat([1, 2, 3, 4, 5, 6, 7].map((i) => a[i] || 0));
  if (Object.prototype.hasOwnProperty.call(AC_U1, w)) r = full(AC_U1[w], 1);
  else if (Object.prototype.hasOwnProperty.call(AC_U0, w)) r = full(AC_U0[w], 1);
  else if (w.length > 1 && Object.prototype.hasOwnProperty.call(AC_PRE, w[0]) && Object.prototype.hasOwnProperty.call(AC_U0, w.slice(1))) r = full(AC_U0[w.slice(1)], AC_PRE[w[0]]);
  return (acU1[w] = r);
}
/* "kg m/s^2", "J/(mol K)", "J g^{-1}" ; null when any part is not a unit known here */
function acUnit(s) {
  let t = String(s).replace(/\\(?:mathrm|text|textrm|rm)\b/g, ' ').replace(/\\[,;:! ]|~/g, ' ').replace(/\\(?:cdot|times)|·|⋅/g, ' ').replace(/\\(?:Omega|varOmega)|Ω/g, 'Ω').replace(/\\mu\s*|µ|μ/g, 'μ').replace(/\^?\s*\{?\s*(?:\^\s*)?(?:\\circ|°)\s*\}?\s*C/g, 'degC').replace(/−/g, '-')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => '^' + acSup(m)).trim();
  if (!t) return null;
  const out = [1, 0, 0, 0, 0, 0, 0, 0]; let i = 0, sign = 1, n = 0; const st = [];
  while (i < t.length) {
    const ch = t[i];
    if (ch === ' ' || ch === '{' || ch === '}') { i++; continue; }
    if (ch === '/') { sign = st.length ? st[st.length - 1] * -1 : -1; i++; let k = i; while (t[k] === ' ' || t[k] === '{') k++; if (t[k] === '(') { st.push(sign); i = k + 1; } continue; }
    if (ch === '(') { st.push(sign); i++; continue; }
    if (ch === ')') { st.pop(); sign = st.length ? st[st.length - 1] : 1; i++; continue; }
    const m = /^([A-Za-zΩμ]+)\s*(?:\^\s*\{?\s*(-?\d)\s*\}?|(-?\d))?/.exec(t.slice(i)); if (!m) return null;
    const u = acUnit1(m[1]); if (!u) return null;
    const p = sign * (m[2] != null ? +m[2] : m[3] != null ? +m[3] : 1);
    out[0] *= Math.pow(u[0], p); for (let k = 1; k < 8; k++) out[k] += u[k] * p;
    n++; i += m[0].length;
  }
  return n ? out : null;
}
const AC_SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };
const acSup = (m) => '{' + m.split('').map((c) => AC_SUP[c]).join('') + '}';
const acSameDim = (a, b) => { for (let k = 1; k < 8; k++) if (Math.abs(a[k] - b[k]) > 1e-9) return false; return true; };

/* LaTeX, and the signs people type, in the few forms the reader below knows */
function acNorm(s) {
  let t = String(s);
  if (/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/.test(t)) t = t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (m) => '^' + acSup(m));
  t = t.replace(/[−–]/g, '-').replace(/[   ]/g, ' ').replace(/\{,\}/g, '').replace(/\\(?:left|right|displaystyle|bigl|bigr|Bigl|Bigr|big|Big)\b\s*/g, '').replace(/\\[dt]frac/g, '\\frac');
  t = t.replace(/(\d)\\[, ](?=\d{3}(?!\d))/g, '$1');
  t = t.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  return t.replace(/\{\s*\}(?=\s*\^)/g, '');
}
/* one expression of numbers (and letters given a value in env): { v, e, u, mix, deg } ; e is how far the rounding of the
   figures written can move it. null: something in it is not a number, so nothing is said about it */
const AC_FN = { sin: 1, cos: 1, tan: 1, cot: 1, sec: 1, csc: 1, ln: 1, log: 1, exp: 1, arcsin: 1, arccos: 1, arctan: 1 };
function acEval(src, env, opt) {
  const t = src, n = t.length, soft = /\d\.\d/.test(t); /* 443 beside 2.355 was rounded before */ let i = 0, bad = false, ops = 0, mixed = false, loose = false, xp = false; opt = opt || {};
  const fail = () => { bad = true; return { v: NaN, e: 0, u: null }; };
  const ws = () => { for (;;) { if (t[i] === ' ') i++; else if (t[i] === '\\' && /[,;:! ]/.test(t[i + 1] || '')) i += 2; else return; } };
  const group = () => { ws(); if (t[i] !== '{') return null; let d = 0, k = i; for (; k < n; k++) { if (t[k] === '\\') { k++; continue; } if (t[k] === '{') d++; else if (t[k] === '}') { d--; if (!d) break; } } if (d) return null; const s = t.slice(i + 1, k); i = k + 1; return s; };
  const sub = (s) => { const r = acEval(s, env, opt); if (!r) return fail(); ops += r.ops; if (r.mixed) mixed = true; if (r.tight) loose = true; if (r.xp) xp = true; return r; };
  const mulU = (a, b, k) => { if (!a && !b) return null; const x = a || [1, 0, 0, 0, 0, 0, 0, 0], y = b || [1, 0, 0, 0, 0, 0, 0, 0]; return x.map((q, j) => (j ? q + k * y[j] : q * Math.pow(y[0], k))); };
  const mul = (a, b, k) => { const v = k > 0 ? a.v * b.v : a.v / b.v; const ra = a.v ? Math.abs(a.e / a.v) : 0, rb = b.v ? Math.abs(b.e / b.v) : 0; return { v, e: Math.abs(v) * (ra + rb) + (a.v ? 0 : a.e * Math.abs(k > 0 ? b.v : 1 / b.v)) + (b.v || k < 0 ? 0 : b.e * Math.abs(a.v)), u: mulU(a.u, b.u, k), mix: a.mix || b.mix, deg: a.deg || b.deg }; };
  function number() {
    const m = /^(?:\d+\.?\d*|\.\d+)/.exec(t.slice(i, i + 40)); if (!m) return fail();
    let v = parseFloat(m[0]), dot = m[0].indexOf('.'), e = dot >= 0 ? 0.5 * Math.pow(10, -(m[0].length - dot - 1)) : soft && m[0].length > 2 && !/0$/.test(m[0]) ? 0.5 : 0; i += m[0].length;
    const x = /^[eE]([-+]?\d+)(?![A-Za-z\d])/.exec(t.slice(i, i + 8)); if (x) { const k = Math.pow(10, +x[1]); v *= k; e *= k; i += x[0].length; }
    const p10 = /^\s*(?:\\times|×|\\cdot(?![a-z])|·|x)\s*10\s*\^\s*(?:\{\s*([-+]?\s*\d+)\s*\}|([-+]?\d))/.exec(t.slice(i, i + 40)); /* 3.2 \times 10^{-11} is one number, also after a / */
    if (p10) { const k = Math.pow(10, +(p10[1] || p10[2]).replace(/\s/g, '')); v *= k; e *= k; i += p10[0].length; }
    if (t[i] === '_') return fail(); /* a base: 1011_2 */
    if (t[i] === '.' && t[i + 1] === '.') return fail();
    return { v, e, u: null };
  }
  function atom() {
    ws(); const ch = t[i]; if (ch == null) return fail();
    if (/[\d.]/.test(ch)) return number();
    if (ch === '(' || ch === '[') { const cl = ch === '(' ? ')' : ']'; if (cl === ']' && /^\[\s*-?\d+\s*\]/.test(t.slice(i, i + 12))) return fail(); i++; const r = sum(); ws(); if (t[i] !== cl) return fail(); i++; ops += 0; return r; }
    if (ch === '{') { const s = group(); return s == null ? fail() : sub(s); }
    if (ch === '|') { i++; const r = sum('|'); ws(); if (t[i] !== '|') return fail(); i++; r.v = Math.abs(r.v); ops++; return r; }
    if (ch === 'π') { i++; return { v: Math.PI, e: 0, u: null }; }
    if (ch === '√') { i++; const r = atom(); if (!(r.v >= 0)) return fail(); ops++; return root(r, 2); }
    if (ch === '\\') {
      const m = /^\\([A-Za-z]+)/.exec(t.slice(i, i + 24)); if (!m) return fail(); const w = m[1]; i += m[0].length;
      if (w === 'frac') { ws(); let a, b; if (t[i] === '{') a = group(); else a = t[i++]; ws(); if (t[i] === '{') b = group(); else b = t[i++]; if (a == null || b == null) return fail(); ops++; const x = sub(a), y = sub(b); return bad || !y.v ? fail() : mul(x, y, -1); }
      if (w === 'sqrt') { ws(); let k = 2; if (t[i] === '[') { const q = t.indexOf(']', i); if (q < 0) return fail(); k = parseFloat(t.slice(i + 1, q)); i = q + 1; ws(); } let r; if (t[i] === '{') r = sub(group() || ''); else if (/\d/.test(t[i] || '')) r = { v: +t[i++], e: 0, u: null }; else return fail(); if (!(r.v >= 0) || !(k > 0)) return fail(); ops++; return root(r, k); }
      if (w === 'pi') return { v: Math.PI, e: 0, u: null };
      if (w === 'binom') { const a = group(), b = group(); if (a == null || b == null) return fail(); const x = sub(a).v, y = sub(b).v; if (!(x >= y && y >= 0 && x <= 170 && x % 1 === 0 && y % 1 === 0)) return fail(); let v = 1; for (let k = 1; k <= y; k++) v = v * (x - y + k) / k; ops++; return { v: Math.round(v), e: 0, u: null }; }
      if (w === 'operatorname' || w === 'mathrm' || w === 'text') { const g = (group() || '').trim(); if (AC_FN[g]) return fn(g); return fail(); }
      if (AC_FN[w]) return fn(w);
      if (env && env['\\' + w] != null) return { v: env['\\' + w], e: 0, u: null };
      return fail();
    }
    if (ch === 'e' && t[i + 1] === '^' && !(env && env.e != null)) { i++; return { v: Math.E, e: 0, u: null }; }
    const nm = /^(sin|cos|tan|ln|log|sqrt)(?![a-z])/.exec(t.slice(i, i + 5)); if (nm) { i += nm[0].length; if (nm[1] === 'sqrt') { const r = atom(); if (!(r.v >= 0)) return fail(); ops++; return root(r, 2); } return fn(nm[1]); }
    if (env && env[ch] != null && !/[A-Za-z_]/.test(t[i + 1] === '_' ? '_' : '')) { i++; return { v: env[ch], e: 0, u: null }; }
    return fail();
  }
  function root(r, k) { const v = Math.pow(r.v, 1 / k); return { v, e: r.v ? v * Math.abs(r.e / r.v) / k : Math.pow(r.e, 1 / k), u: r.u ? r.u.map((q, j) => (j ? q / k : Math.pow(q, 1 / k))) : null, mix: r.mix }; }
  function fn(w) {
    ws(); let inv = false, pw = 1, base = null;
    if (t[i] === '_') { i++; if (t[i] === '{') base = sub(group() || '').v; else base = +t[i++]; ws(); }
    if (t[i] === '^') { i++; let s; if (t[i] === '{') s = group(); else s = t[i++]; s = String(s).trim(); if (s === '-1') inv = true; else pw = parseFloat(s); if (!isFinite(pw)) return fail(); ws(); }
    /* the argument: a bracket, or the factors that follow up to the next + or - */
    let r; if (t[i] === '(' || t[i] === '{' || t[i] === '[') { r = power(); } else { r = power(); for (;;) { ws(); if (/[\dπ]/.test(t[i] || '') || t.startsWith('\\pi', i) || t.startsWith('\\frac', i)) { r = mul(r, power(), 1); } else break; } }
    if (bad) return fail(); ops++;
    const x = r.v, d = (f) => Math.abs(f) * r.e; let v, e;
    if (inv || w.slice(0, 3) === 'arc') { const q = w.replace('arc', ''); v = q === 'sin' ? Math.asin(x) : q === 'cos' ? Math.acos(x) : q === 'tan' ? Math.atan(x) : NaN; e = q === 'tan' ? d(1 / (1 + x * x)) : d(1 / Math.sqrt(Math.max(1e-6, 1 - x * x))); if (!isFinite(v)) return fail(); return { v, e, u: null, ang: true }; }
    if (w === 'ln' || w === 'log') { if (!(x > 0)) return fail(); const b = w === 'ln' ? Math.E : base == null ? 10 : base; v = Math.log(x) / Math.log(b); e = d(1 / (x * Math.log(b))); }
    else if (w === 'exp') { v = Math.exp(x); e = d(v); }
    else { const s = Math.sin(x), c = Math.cos(x); v = w === 'sin' ? s : w === 'cos' ? c : w === 'tan' ? s / c : w === 'cot' ? c / s : w === 'sec' ? 1 / c : 1 / s; if (Math.abs(v) < 1e-12) v = 0; if (Math.abs(v) > 1e12) return fail(); e = d(w === 'sin' ? c : w === 'cos' ? s : 1 + v * v); }
    if (pw !== 1) { const v2 = Math.pow(v, pw); e = v ? Math.abs(v2 * pw * e / v) : 0; v = v2; }
    return { v, e, u: null };
  }
  function power() {
    let r = atom(); if (bad) return r;
    for (;;) {
      ws();
      if (t[i] === '!') { if (r.v % 1 || r.v < 0 || r.v > 170) return fail(); i++; let v = 1; for (let k = 2; k <= r.v; k++) v *= k; r = { v, e: 0, u: null }; ops++; continue; }
      if (t[i] === '°') { i++; r = { v: r.v * Math.PI / 180, e: r.e * Math.PI / 180, u: null, deg: true }; continue; }
      if (t[i] === '%' || (t[i] === '\\' && t[i + 1] === '%')) { i += t[i] === '%' ? 1 : 2; r = { v: r.v, e: r.e, u: r.u, pct: true }; continue; }
      if (t[i] !== '^') return r;
      let k = i + 1; while (t[k] === ' ') k++;
      const dg = /^(?:\{\s*\\circ\s*\}|\\circ)\s*/.exec(t.slice(k, k + 14));
      if (dg) { const aft = t.slice(k + dg[0].length); if (/^(?:\\[,; ])*\s*(?:\\(?:text|mathrm)\s*\{\s*)?C/.test(aft)) return r; i = k + dg[0].length; r = { v: r.v * Math.PI / 180, e: r.e * Math.PI / 180, u: null, deg: true }; continue; }
      i = k; let p; if (t[i] === '{') p = sub(group() || ''); else if (/\d/.test(t[i] || '')) p = { v: +t[i++], e: 0 }; else if (t[i] === '-' && /\d/.test(t[i + 1] || '')) { const m = /^-\d+(\.\d+)?/.exec(t.slice(i)); p = { v: +m[0], e: 0 }; i += m[0].length; } else if (env) p = atom(); else return fail();
      if (bad) return r; ops++;
      if (p.e) xp = true; let v = Math.pow(r.v, p.v); if (isNaN(v) && r.v < 0) return fail();
      r = { v, e: (r.v ? Math.abs(v * p.v * r.e / r.v) : 0) + (r.v > 0 && p.e ? Math.abs(v * Math.log(r.v) * p.e) : 0) + (Math.abs(r.v - Math.E) < 1e-9 && Math.abs(p.v) > 4 ? Math.abs(v * p.v) * 0.0015 : 0), u: r.u ? r.u.map((q, j) => (j ? q * p.v : Math.pow(q, p.v))) : null, mix: r.mix };
    }
  }
  /* the unit written after a number: \mathrm{m/s^2}, \text{ J}, \Omega, in this product */
  function unit() {
    ws(); const s = t.slice(i); let m = /^(?:\\(?:mathrm|text|textrm|rm)\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}(?:\s*\^\s*(\{-?\d\}|\d))?|(\\Omega|Ω))/.exec(s), txt, len;
    if (m) { txt = m[1] != null ? m[1] + (m[2] ? '^' + m[2] : '') : 'Ω'; len = m[0].length; } else { m = /^(?:\{\s*\}\s*)?\^?\s*\{?\s*(?:\\circ|°)\s*\}?\s*(?:\\[,; ])*\s*(?:\\(?:text|mathrm)\s*\{\s*C\s*\}|C(?![A-Za-z]))/.exec(s); if (!m) return null; txt = 'degC'; len = m[0].length; }
    if (AC_FN[txt.trim()]) return null;
    if (txt.trim() === '' ) { i += len; return [1, 0, 0, 0, 0, 0, 0, 0]; }
    const u = acUnit(txt); if (!u) return null; i += len;
    /* pieces that belong to the same unit: \text{J g}^{-1}, \mathrm{J}/\mathrm{kg} */
    return u;
  }
  function prod(stop) {
    let r = power(), side = 1, tight = null; if (bad) return r;
    for (;;) {
      ws(); const c = t[i]; if (c == null || c === ')' || c === ']' || c === '}' || (stop && c === stop) || c === '+' || c === '-') return r;
      let u = unit(); if (u) { r = Object.assign({}, r, { u: mulU(r.u, u, side) }); continue; } /* 300 km / 0.5 h: the h belongs below */
      let k = 0;
      const op = /^(?:\\times|\\cdot|\\ast|×|·|⋅|\*)/.exec(t.slice(i, i + 7)), dv = op ? null : /^(?:\\div|÷|\/)/.exec(t.slice(i, i + 5));
      if (op) { i += op[0].length; k = 1; } else if (dv) { i += dv[0].length; k = -1; }
      if (k) { ws(); if (k < 0) { const j = i; u = unit(); if (u) { r = Object.assign({}, r, { u: mulU(r.u, u, -1) }); continue; } i = j; } ops++; let sg = 1; if (t[i] === '-') { sg = -1; i++; } const b = power(); if (bad) return b; if (k < 0 && !b.v) return fail(); b.v *= sg; r = mul(r, b, k); side = k; tight = k < 0; continue; }
      /* side by side: 2(3), 3\pi, 2\sqrt3; a number before \frac may be a mixed number */
      if (/[(\[{\\π√|e]/.test(c) || (env && env[c] != null)) {
        if (c === '|' && stop === '|') return r;
        const wasNum = /\d\s*$/.test(t.slice(Math.max(0, i - 3), i)); const isFr = t.startsWith('\\frac', i);
        const b = power(); if (bad) return b; ops++;
        if (isFr && wasNum && r.v % 1 === 0 && b.v > 0 && b.v < 1) { mixed = true; if (opt.mixed) { r = { v: r.v + (r.v < 0 ? -1 : 1) * b.v, e: 0, u: null }; continue; } }
        if (tight) loose = true;
        r = mul(r, b, tight && opt.tight ? -1 : 1); continue; /* 1/2\pi is written for 1/(2\pi) as often as for \pi/2 */
      }
      return fail();
    }
  }
  function sum(stop) {
    ws(); let sg = 1; if (t[i] === '-') { sg = -1; i++; } else if (t[i] === '+') i++;
    let r = prod(stop); if (bad) return r; if (sg < 0) r = Object.assign({}, r, { v: -r.v });
    for (;;) {
      ws(); const c = t[i]; if (c !== '+' && c !== '-') return r;
      i++; ws(); let s2 = c === '+' ? 1 : -1; if (t[i] === '-') { s2 = -s2; i++; }
      const b = prod(stop); if (bad) return b; ops++;
      let u = r.u || b.u, mix = r.mix || b.mix, bv = b.v, be = b.e;
      if (!!r.u !== !!b.u && (r.u ? b.v : r.v)) mix = true; else if (r.u && b.u) { if (!acSameDim(r.u, b.u)) mix = true; else { const f = b.u[0] / r.u[0]; bv *= f; be *= f; u = r.u; } }
      r = { v: r.v + s2 * bv, e: r.e + be, u, mix, deg: r.deg || b.deg, m: Math.max(r.m || Math.abs(r.v), Math.abs(bv)) };
    }
  }
  const r = sum(); ws();
  if (bad || i < n || !isFinite(r.v)) return null;
  const only = /^[-+\d.\s]+$/.test(t) && r.e ? Math.min.apply(null, t.match(/\d+(?:\.\d+)?/g).map((x) => 0.5 * Math.pow(10, -((x.split('.')[1] || '').length)))) : 0;
  return { v: r.v, e: r.e, m: r.m, add: only, u: r.u && r.u.some((q, j) => (j ? q : q !== 1)) ? r.u : null, tight: loose, xp, un: !!r.u, mix: !!r.mix, deg: !!r.deg, ang: !!r.ang, pct: !!r.pct, ops, mixed };
}
/* half a unit in the last place written of a result (zeros at the end of a whole number may be rounding) */
function acUlp(s, approx) {
  s = s.replace(/\\(?:mathrm|text|textrm|rm)\b[\s\S]*$/, '').replace(/(\d)\s*[A-Za-zΩμµ°]+[^\d]*(?:\/[\s\S]*)?$/, '$1');
  if (/\\frac|\\sqrt|√|\/|\\pi|π/.test(s)) return 0; /* an exact form */
  const m = /(\d+)(?:\.(\d+))?/.exec(s); if (!m) return 0;
  let p = m[2] != null ? Math.pow(10, -m[2].length) : Math.pow(10, /[1-9]/.test(m[1]) && (approx || m[1].length > 2) ? m[1].length - m[1].replace(/0+$/, '').length : 0);
  const x = /10\s*\^\s*\{?\s*([-+]?\d+)/.exec(s.slice(m.index + m[0].length)); if (x) p *= Math.pow(10, +x[1]);
  return p / 2 * 1.02;
}
/* a text into runs that can hold a chain of equal signs: the maths between $ signs, and the plain text around it */
function acRuns(text) {
  let t = String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/\$\$/g, '$');
  t = t.replace(/([A-Za-z\d])\$\s*\^\s*\{?(-?\d+)\}?\s*\$/g, '$1^{$2}');
  t = t.replace(/(\d\s*[×x]\s*)\$\s*(10\s*\^\s*(?:\{[^{}]*\}|\d))\s*\$/g, '$1$2');
  const out = [], parts = t.split('$'); let at = 0;
  /* the sign and the result written after the maths: $2 \\times 3$ = 6 */
  if (parts.length % 2) for (let k = 1; k < parts.length; k += 2) { const m = /^\s*(?:=|≈)\s*[-−]?\d[\d.,]*(?:\s*(?:×|\\times)\s*10\s*\^\s*(?:\{[^{}]*\}|\d))?(?![\d.,]*\d|\s*[(+\-*\/×÷·^:])/.exec(parts[k + 1]); if (m && /[\d})]\s*$/.test(parts[k]) && /\\times|×|\\frac|\\cdot|\\sqrt|[+\/]|\d\s*-|\)\s*\(|\d\(/.test(parts[k]) && !/[+\-*×÷\/·^)\d(:]\s*$|[+\-×]\s*[A-Za-z]+\s*$/.test(parts[k - 1])) { const e = m[0].replace(/[.,]$/, ''); parts[k] += e; parts[k + 1] = parts[k + 1].slice(e.length); } }
  for (let k = 0; k < parts.length; k++) { const s = parts[k]; if (s) out.push({ s, math: k % 2 === 1, at, next: parts[k + 1] || '', prev: k ? parts[k - 1] : '' }); at += s.length + 1; }
  return out;
}
/* one run into chains: [{ rel, s }] with rel '=' or '~' before each piece; anything else at the top level ends a chain */
const AC_CUT = /^(?:\\(?:Rightarrow|Longrightarrow|rightarrow|to|implies|iff|Leftrightarrow|quad|qquad|text\s*\{\s*(?:และ|หรือ|ดังนั้น|จะได้|ได้)[^{}]*\}|ne|neq|leq?|geq?|leqslant|geqslant|lt|gt|ll|gg|propto|sim|equiv|cong|Leftarrow|because|therefore|in|mid|parallel|perp|begin|end|\\)(?![A-Za-z])|\\\\|&|;|,(?=\s|\\)|<|>|≤|≥|≠|→|⇒|\n)/;
function acChains(s, math) {
  const out = []; let cur = [], rel = '', d = 0, a = 0, i = 0;
  const push = (e) => { cur.push({ rel, s: s.slice(a, e).trim(), at: a }); };
  const end = (e) => { push(e); if (cur.length > 1) out.push(cur); cur = []; rel = ''; };
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') {
      const r = /^\\(?:approx|simeq|fallingdotseq|doteq)(?![A-Za-z])/.exec(s.slice(i, i + 18)); if (r && !d) { push(i); rel = '~'; i += r[0].length; a = i; continue; }
      if (!d) { const m = AC_CUT.exec(s.slice(i, i + 60)); if (m) { end(i); i += m[0].length; a = i; continue; } }
      const w = /^\\[A-Za-z]+/.exec(s.slice(i, i + 24)); i += w ? w[0].length : 2; continue;
    }
    if (c === '{' || c === '(' || c === '[') d++; else if (c === '}' || c === ')' || c === ']') { d--; if (d < 0) { d = 0; end(i); i++; a = i; continue; } }
    else if (!d) {
      if (c === '=') { push(i); rel = '='; i++; a = i; continue; }
      if (c === '≈' || c === '≃') { push(i); rel = '~'; i++; a = i; continue; }
      if (/[;,<>≤≥≠→⇒&\n]/.test(c)) { const m = AC_CUT.exec(s.slice(i, i + 4)); if (m) { end(i); i += m[0].length; a = i; continue; } }
      if (!math && /[฀-๿"“”]/.test(c)) { end(i); i++; a = i; continue; }
    }
    i++;
  }
  end(s.length); return out;
}
/* plain text: keep only the last run of figures before the sign, and the unit after a result */
function acTrim(p, first) {
  let s = p;
  if (first) { const m = /(?:^|[\s(])((?:[-+]?[\d.√(](?:[\d.,\s+\-*/×÷·⋅^()√π{}]|x(?=\s*[\d(]))*))$/.exec(s); return m && !/[:×x*/·]\s*$/.test(s.slice(0, m.index + 1)) ? m[1].replace(/x/g, '×') : ''; }
  return s.replace(/([\d)])\s*x\s*(?=[\d(])/g, '$1 × ');
}
const AC_UTXT = /^\s*((?:[A-Za-zΩμµ°]+(?:\^?\{?-?\d\}?|[²³⁻¹]+)?)(?:\s*[\/·⋅]\s*\(?[A-Za-zΩμµ]+(?:\^\{?-?\d\}?|[²³⁻¹]+)?\)?)*)(?![A-Za-z\d])/;
const AC_UTX3 = /^\s*((?:[A-Za-zΩμ]+(?:\^?\{?-?\d\}?|[²³⁻¹]+)?)(?:\s+[A-Za-zΩμ]+(?:\^?\{?-?\d\}?|[²³⁻¹]+)){1,3})(?![A-Za-z\d])/;
function acTail(s) { const g = AC_UTX3.exec(s || ''), gu = g ? acUnit(g[1]) : null; if (gu && !/^\s*[\/(]/.test(s.slice(g[0].length))) return { u: gu, txt: g[1], len: g[0].length }; /* mol dm^{-3} */
  const m = AC_UTXT.exec(s || ''); if (!m || /^\s*\/|^\s+(?:[A-Za-zΩ]{1,3}(?![A-Za-z])|\\ce)/.test(s.slice(m[0].length)) || /^\s*\/?\s*\([A-Za-z]/.test(s.slice(m[0].length))) return null; const u = acUnit(m[1]); return u ? { u, txt: m[1], len: m[0].length } : null; }
const AC_ONE = [1, 0, 0, 0, 0, 0, 0, 0];
/* every amount of a product has its unit written (then the units can be compared) */
function acAllUnits(s) {
  const t = s.replace(/\\times\s*10\s*\^\s*(?:\{[^{}]*\}|\d)/g, '').replace(/\^\s*(?:\{[^{}]*\}|\d)/g, '').replace(/\\(?:mathrm|text|textrm|rm)\s*\{[^{}]*\}|\\Omega|Ω/g, 'U');
  return (t.match(/\d+(?:\.\d+)?/g) || []).length <= (t.match(/U/g) || []).length;
}
/* does w say the same as v: { ok, why } */
function acSame(L, R, approx, plain) {
  if (!approx && !L.e && !L.xp && !(L.v % 1) && Math.abs(L.v) < 1e6 && R.ulp > 0.6 && !R.sci) R = Object.assign({}, R, { ulp: 0.51 }); /* 15 + 85 is 100, not about 400 */
  else if (R.ulp > 0.6 && !R.sci) R = Object.assign({}, R, { ulp: Math.min(R.ulp, Math.max(0.51, 0.05 * Math.abs(R.v))) });
  const v = L.v, w = R.v, cap = (x) => Math.min(x.e, (x.xp ? 0.12 : approx ? 0.025 : 0.006) * Math.max(x.m || 0, Math.abs(x.v)));
  let tol = cap(L) + (R.ops ? cap(R) : 0) + (R.ulp || 0) * (L.e && R.ulp < 0.5 ? 1.35 : 1) + 1e-9 * Math.max(Math.abs(v), Math.abs(w), L.m || 0);
  if (L.add && (R.ulp || 0) >= L.add * 0.99 && !approx) tol = Math.min(R.ulp || 0, 0.51) * 2.02 + 1e-9 * Math.max(Math.abs(v), Math.abs(w), L.m || 0); /* whole tenths take away whole tenths: exact */
  if (approx) { tol = Math.max(tol, (L.ops && R.ops && !R.lone ? 0.03 : 0.008) * Math.abs(v)); if (R.lone && v * w > 0 && Math.abs(Math.log10(v / w)) < 0.5) return { ok: true }; }
  if (Math.abs(v) < 1e-12 * (L.m || 0) && Math.abs(w) < 1e-9) return { ok: true };
  if (Math.abs(v - w) <= tol) return { ok: true, plain: true };
  { const z = (x) => x.u && !x.mix && acSameDim(x.u, AC_ONE); if (z(L) && !R.u && Math.abs(v * L.u[0] - w) <= tol * L.u[0]) return { ok: true }; }
  if (R.u && !L.u && !R.mix && !plain && R.u[0] !== 1 && Math.abs(v - w * R.u[0]) <= (R.ulp || 0) * R.u[0] + 0.008 * Math.abs(v)) return { ok: true, plain: false };
  if (L.u && R.u && !L.mix && !R.mix) {
    if (acSameDim(L.u, R.u)) { const k = L.u[0] / R.u[0]; if (Math.abs(v * k - w) <= tol * k + 1e-9 * Math.abs(w)) return { ok: true }; }
  }
  return { ok: false, tol };
}
/* do two sides agree, allowing for the ways a page writes them: mixed numbers, 1/2π, per cent, degrees, a change of unit in the same step */
function acMatch(prev, r, approx, run) {
  let c = acSame(prev, r, approx);
  if (!c.ok && (prev.mixed || r.mixed)) { const a = prev.mixed ? acEval(prev.s, null, { mixed: true }) : prev, b = r.mixed ? Object.assign(acEval(r.s, null, { mixed: true }) || r, { ulp: r.ulp }) : r; if (a && acSame(a, b, approx).ok) c = { ok: true }; else if (a && b) c = [[a, r], [prev, b]].some((q) => acSame(q[0], q[1], approx).ok) ? { ok: true } : c; }
  if (!c.ok && (prev.tight || r.tight)) { const a = acEval(prev.s, null, { tight: true }) || prev, b = r.tight ? Object.assign(acEval(r.s, null, { tight: true }) || r, { ulp: r.ulp }) : r; if (acSame(a, r, approx).ok || acSame(a, b, approx).ok || acSame(prev, b, approx).ok) c = { ok: true }; }
  if (!c.ok && prev.pct !== r.pct) { const f = r.pct ? 100 : 0.01; if (acSame(Object.assign({}, prev, { v: prev.v * f, e: prev.e * f }), r, approx).ok) c = { ok: true }; }
  if (!c.ok && (prev.ang || r.ang || prev.deg !== r.deg)) { const f = 180 / Math.PI; if (acSame(Object.assign({}, prev, { v: prev.v * f, e: prev.e * f }), r, approx).ok || acSame(prev, Object.assign({}, r, { v: r.v * f, e: r.e * f, ulp: r.ulp }), approx).ok) c = { ok: true }; else if (r.deg && prev.ang) { if (acSame(Object.assign({}, prev, { v: prev.v * f, e: prev.e * f }), Object.assign({}, r, { v: r.v * f, e: 0 }), approx).ok) c = { ok: true }; } }
  let scale = false;
  if (!c.ok && prev.v * r.v > 0) { /* a change of unit made in the same step (m to km) */
    const n = Math.round(Math.log10(Math.abs(prev.v / r.v))), said = r.u || r.loose || prev.u || /[฀-๿]/.test(run.next.slice(0, 12)), by = (f) => acSame(Object.assign({}, prev, { v: prev.v * f, e: prev.e * f, u: null }), r, approx, true).ok && Math.abs(prev.v * f / r.v - 1) < 0.06, tight = (f) => by(f) && Math.abs(prev.v * f / r.v - 1) < 0.012;
    if (said && n && (n % 3 === 0 || Math.abs(n) === 2) && by(Math.pow(10, -n))) scale = true;
    if (said && !scale && !(prev.u && r.u)) for (const f of [60, 3600, 3.6]) if (tight(f) || tight(1 / f)) scale = true;
    if (scale) c = { ok: true };
  }
  return { c, scale };
}
/* every step <numbers> = <number> of a text, worked again. A generator: it can stop after any step.
   yields { ok, l, r, v, w, why, at, sure } */
function* acStepsG(text) {
  const runs = acRuns(text); yield null;
  for (const run of runs) {
    if (!/[=≈]|\\approx|\\simeq/.test(run.s) || !/\d/.test(run.s)) continue;
    /* a statement said to be false on purpose */
    const after = run.next.slice(0, 24), falseSaid = run.math && /^\s*(?:ซึ่ง|จึง|ก็|นี้)?\s*(?:เป็นเท็จ|ไม่จริง|ผิด|ไม่ถูก|ไม่ได้|ไม่เท่ากัน|ขัดแย้ง)/.test(after);
    const s = acNorm(run.s), chs = acChains(s, run.math); yield null;
    for (const ch of chs) {
      let prev = null, prevAt = -1;
      for (let k = 0; k < ch.length; k++) {
        let p = ch[k].s; if (!p) { prev = null; continue; }
        if (!run.math) p = acTrim(p, k === 0); if (!p || !/\d/.test(p)) { if (k === 0) prev = null; continue; }
        let r = null, tail = null, lastPiece = k === ch.length - 1;
        r = acEval(p, null);
        if (!r) { /* a bare unit after the result, inside or outside the maths: 6 N, 1020$ m */
          const m = /^([-+]?\s*[\d.]+(?:\s*(?:\\times|×)\s*10\s*\^\s*\{?[-+]?\d+\}?)?)\s*(.*)$/.exec(p); if (m && m[2]) { tail = acTail(m[2].replace(/^(?:\\[,; ]|\s)+/, '')); const rest = m[2].replace(/^(?:\\[,; ]|\s)+/, ''); if (tail && tail.len < rest.length) tail = null; if (!tail && !run.math && /^[-+*/×÷·^x(]/.test(rest)) { prev = null; continue; } const q = tail || !run.math ? acEval(m[1], null) : null; if (q && (tail || !run.math)) { r = q; if (tail && !run.math) { r.u = tail.u; r.bare = true; } else r.loose = true; } }
        } else if (lastPiece && run.math && !r.u) { tail = acTail(run.next.replace(/^\s*/, '')); if (tail && /^\s*[A-Za-zΩμµ°]/.test(run.next)) { r.u = tail.u; r.bare = true; } }
        yield null;
        if (!r) { if (!/[A-Za-z\\]/.test(p)) prev = null; continue; }
        r.ulp = r.ops && !/^[-+]?\s*[\d.]+\s*(?:\\times|×|\\cdot|\*)\s*10\s*\^\s*\{?\s*[-+]?\d+\s*\}?\s*(?:\\|$)/.test(p) ? 0 : acUlp(p, ch[k].rel === '~'); r.lone = /^10\s*\^/.test(p); r.sci = /10\s*\^/.test(p); r.s = p; r.rel = ch[k].rel;
        if (k > 0 && !falseSaid && (!r.ops || r.tight || Math.abs(r.v) > 0)) yield { res: true, ok: true, w: r.v, u: r.u, ulp: r.ulp, s: r.s, loose: r.loose, comp: !!(prev && prevAt === k - 1 && prev.ops), deg: r.deg, pct: r.pct, at: run.at + ch[k].at };
        if (prev && prevAt === k - 1 && prev.ops > 0) {
          const approx = r.rel === '~';
          const m0 = acMatch(prev, r, approx, run); yield null; let c = m0.c; const scale = m0.scale;
          if (/^\s*\d+(\.\d+)?\s*[:]/.test(ch[k].s)) c = { ok: true };
          const step = { ok: c.ok, l: prev.s, r: r.s, v: prev.v, w: r.v, ulp: r.ulp, u: r.u, lu: prev.u, ang: !!(prev.ang || r.ang || prev.deg || r.deg), why: 'sum', at: run.at + ch[k].at, scale, bare: r.bare, approx };
          /* the numbers agree; the units written on both sides have to be of one kind, and of one size */
          if (c.ok && prev.u && r.u && !prev.mix && !r.mix && !scale && !(r.bare && run.math && !tail) && acAllUnits(prev.s)) { if (!acSameDim(prev.u, r.u)) { step.ok = false; step.why = 'unit'; } else if (c.plain && r.v && Math.abs(Math.log10(prev.u[0] / r.u[0])) > 0.01) { step.ok = false; step.why = 'unit'; } }
          if (!step.ok && /°|circ/.test(prev.s + r.s)) { const n1 = parseFloat(prev.s), n2 = parseFloat(r.s); if (Math.abs(Math.abs(n1 - n2) - 273.15) < 0.6) step.ok = true; } /* 50 °C = 323.15 K */
          if (falseSaid) { yield null; } else yield step;
        } else if (prev && prev.u && r.u && !prev.ops) { /* two amounts said to be the same: 4180 J = 4.18 kJ */
          if (prevAt === k - 1 && !prev.mix && !r.mix) {
            const f = prev.u[0] / r.u[0], same = acSameDim(prev.u, r.u), d = same && Math.abs(prev.v * f - r.v) <= Math.max(Math.min(prev.e, 0.006 * Math.abs(prev.v)) * f, r.ulp, 0.0061 * Math.abs(r.v));
            if (same && !falseSaid && r.v) yield { ok: d || (/°|circ/.test(prev.s + r.s) && Math.abs(Math.abs(prev.v - r.v) - 273.15) < 0.6), l: prev.s, r: r.s, v: prev.v * f, w: r.v, ulp: r.ulp, u: r.u, lu: prev.u, why: 'change', at: run.at + ch[k].at };
          }
        }
        if (r.s.indexOf('=') < 0) { prev = r; prevAt = k; }
      }
    }
  }
}
function acSteps(text) { const out = []; for (const x of acStepsG(text)) if (x && !x.res) out.push(x); return out; }

/* ===== 2. one question ===== */
/* the value of a choice or an answer that is one number, with its unit when it has one: { v, u, ulp } or null */
function acVal(c) {
  let t = acNorm(String(c == null ? '' : c).replace(/\*\*/g, '').replace(/([A-Za-z\d])\$\s*\^\s*\{?(-?\d+)\}?\s*\$/g, '$1^{$2}')).split('$').join(' ').trim().replace(/[.]$/, '');
  if (!/\d|\\pi|π/.test(t) || t.length > 90) return null;
  let r = acEval(t, null);
  if (!r) {
    const m = /^((?:ประมาณ|ราว)\s*)?([-+]?\s*(?:\d[\d.]*|\\frac\s*\{[^{}]*\}\s*\{[^{}]*\}|\\sqrt\s*\{[^{}]*\})(?:\s*(?:\\times|×|\\cdot)\s*10\s*\^\s*\{?\s*[-+]?\d+\s*\}?|\s*\\sqrt\s*(?:\{[^{}]*\}|\d)|\s*\\pi)*)\s*(.*)$/.exec(t); if (!m || !m[3]) return null;
    const rest = m[3].replace(/^(?:\\[,; ]|\s)+/, ''), u = acUnit(rest);
    if (!u && !/^[฀-๿ ]{1,24}$/.test(rest)) return null;
    r = acEval(m[2], null); if (!r) return null; r.u = u; if (!u) r.word = rest;
  }
  return { v: r.v, u: r.u, ulp: r.ops && !/^[-+\d.\s]*(?:\\times|×|\\cdot)\s*10\s*\^/.test(t) ? 0 : acUlp(t.replace(/^[^\d]*?([-\d.].*)$/, '$1').replace(/\\(?:mathrm|text).*$/, '').replace(/\/.*[A-Za-z].*$/, ''), false), word: r.word || '', deg: r.deg, pct: r.pct, ops: r.ops };
}
/* two amounts are the same one: as written, or after a change of unit */
function acEq(a, b, loose) {
  if (!a || !b) return false;
  const near = (x, y, k) => Math.abs(x - y) <= Math.max(Math.min(Math.max((a.ulp || 0) * 1.05, (b.ulp || 0) * k * 1.05), 0.06 * Math.max(Math.abs(x), Math.abs(y))), 1e-9 * Math.max(Math.abs(x), Math.abs(y))) || (loose && !(x % 1 === 0 && y % 1 === 0 && Math.abs(x) < 1e4) && Math.abs(x - y) <= 0.012 * Math.max(Math.abs(x), Math.abs(y)));
  if (a.u && b.u) return acSameDim(a.u, b.u) && near(a.v, b.v * b.u[0] / a.u[0], b.u[0] / a.u[0]);
  if (near(a.v, b.v, 1)) return true;
  if (a.pct !== b.pct && (near(a.v, b.v * 100, 100) || near(a.v, b.v / 100, 0.01))) return true;
  if (a.deg !== b.deg && (near(a.v, b.v * 180 / Math.PI, 57.3) || near(a.v, b.v * Math.PI / 180, 0.01745))) return true;
  return false;
}
/* every number written in a text, with the unit after it: the values a working ends up with or passes through */
function acNums(text) {
  let t = String(text || '').replace(/([A-Za-z\d])\$\s*\^\s*\{?(-?\d+)\}?\s*\$/g, '$1^{$2}');
  t = acNorm(t).split('$').join(' '); const out = [];
  const re = /(-\s*)?(?:(\d[\d.]*|\\frac\s*\{[^{}]*\}\s*\{[^{}]*\}|\\frac\s*\d\s*\d|\\sqrt\s*\{[^{}]*\}|\\sqrt\s*\d|\\pi|π)(?:\s*(?:\\times|×|\\cdot)\s*10\s*\^\s*(?:\{\s*[-+]?\d+\s*\}|\d)|\s*\/\s*\d[\d.]*|\s*\\sqrt\s*(?:\{[^{}]*\}|\d)|\s*\\pi|\s*π|\s*\\frac\s*\{[^{}]*\}\s*\{[^{}]*\})*|10\s*\^\s*(?:\{\s*[-+]?[\d.]+\s*\}|\d))(\s*(?:\\?%|\^?\s*\{?\s*(?:\\circ|°)\s*\}?(?!\s*C)))?/g;
  let m;
  while ((m = re.exec(t))) {
    const raw = m[0].trim().replace(/\.$/, ''), r = acEval(raw, null); if (!r) continue;
    const rest = t.slice(m.index + m[0].length, m.index + m[0].length + 40); let u = null;
    const b = /^(?:\\[,; ]|\s)*\\(?:mathrm|text)\s*\{([^{}]*)\}(\s*\^\s*\{?-?\d\}?)?/.exec(rest); if (b) u = acUnit(b[1] + (b[2] || '')); else { const q = acTail(rest.replace(/^(?:\\[,; ]|\s)+/, '')); if (q) u = q.u; }
    out.push({ v: r.v, u, ulp: acUlp(raw, false), deg: r.deg, pct: r.pct, at: m.index, s: raw });
  }
  return out;
}
/* the value of the choice is somewhere in the working (also as a percent, in another power of ten, or worked out
   there without being written the same way) */
function acSaid(V, list) {
  for (const r of list) {
    if (acEq(V, r, true)) return true;
    const a = Math.abs(V.v), b = Math.abs(r.v); if (!a || !b) { if (a === b) return true; continue; }
    for (const f of [1, 2, 0.5, 60, 1 / 60, 3600, 1 / 3600, 3.6, 1 / 3.6]) { const q = a / b * f, n = Math.round(Math.log10(q)); if (Math.abs(q / Math.pow(10, n) - 1) < 0.013) return true; }
    if (Math.abs(a - 273.15 - b) < 0.6 || Math.abs(a + 273.15 - b) < 0.6 || Math.abs(a - (1 - b)) < 0.002 || Math.abs(a - (100 - b)) < 0.05 || Math.abs(1 / a / b - 1) < 0.012) return true;
  }
  return false;
}
/* the marked choice against the working. k: the index of the choice the working ends on, or -1. Only said when every choice
   is one amount, the working ends on another choice, and the marked amount is nowhere in it */
function acKeyOf(q, res, V) {
  const c = q.c || [], a = q.a || 0; if (c.length < 2 || !V.every(Boolean) || !V[a] || !res.length) return null;
  const L = res[res.length - 1];
  if (V[a].v === 0 || /\(\s*-?\d+\s*,/.test(String(q.e).slice(String(q.e).lastIndexOf('=')))) return null;
  if (c.some((x) => /[\d}a-z)]\s*[+-]\s*[\d\\]/.test(acNorm(x).replace(/\^\s*\{[^}]*\}/g, '')))) return null;
  if (/กี่|จำนวน/.test(q.q) && V.every((v) => !v.u && v.v % 1 === 0 && Math.abs(v.v) <= 12)) return null;
  const o = V.findIndex((v, k) => k !== a && acEq(v, L, true)); if (o < 0) return null;
  if (acEq(V[a], L, true)) return null;
  const all = acNums(q.e).concat(res);
  if (!all.some((r) => acEq(V[a], r, true))) return { k: o, sure: true };
  if (res.some((r) => acEq(V[a], r, true))) return null;
  /* the marked amount is only something put into the working, and the working itself was worked out to the other choice at its very end */
  if (acNums(String(q.e).replace(/\$[^$]*\$/g, ' ; ')).some((r) => acEq(V[a], r, true))) return { k: o, sure: false };
  const nums = acNums(q.e), Z = nums[nums.length - 1];
  return { k: o, sure: !!L.comp && acEq(V[o], Z, true) && acEq(V[o], nums[nums.length - 2] || Z, true) === false && !/ไม่|เกิน|กว่า|หรือ|ส่วน|ตรวจ/.test(String(q.e).slice(-60)) };
}
/* a question that is one expression of numbers: its value */
function acStem(q) {
  const t = String(q.q || '').replace(/\*\*[^*]*\*\*/g, '').trim(), p = t.split('$'); if (p.length !== 3) return null;
  if (!/^\s*(?:จงหา|จงคำนวณ|หา)?\s*(?:ค่าของ|ค่า|ผลลัพธ์ของ|ผลลัพธ์|ผลบวก|ผลคูณ|ผลหาร|ผลลบ)?\s*$/.test(p[0]) || !/^\s*(?:มีค่า)?\s*(?:เท่ากับ|เท่า|คือ|เป็น|$|\?)/.test(p[2]) || /ประมาณ|หน่วย|รูป|เขียน|จัด/.test(p[0] + p[2])) return null;
  const r = acEval(acNorm(p[1]).trim(), null); return r && r.ops ? r : null;
}
/* a question that asks for the root of one equation in one letter */
const AC_LET = /\\[A-Za-z]+|([A-Za-z])/g;
function acEquation(s) {
  const p = acNorm(s).split('='); if (p.length !== 2 || /[<>≤≥≠]|\\(?:le|ge|ne|int|lim|sum|frac\s*\{?d|to|vec|overset|ce)\b|'|_|,/.test(s)) return null;
  const vs = new Set(); let m; const re = new RegExp(AC_LET.source, 'g'); while ((m = re.exec(p[0] + '=' + p[1]))) if (m[1]) vs.add(m[1]);
  const v = [...vs]; if (v.length !== 1 || /[ie]/.test(v[0]) || new RegExp(v[0] + '\\s*\\(').test(s) && !/\d\s*[a-z]\s*\(|[a-z]\s*\(\s*[a-z]/.test(s)) return null;
  return { x: v[0], L: p[0].trim(), R: p[1].trim(), miss(z) { const e = { [v[0]]: z }, a = acEval(this.L, e), b = acEval(this.R, e); if (!a || !b) return NaN; return Math.abs(a.v - b.v) / Math.max(1, Math.abs(a.v), Math.abs(b.v)); } };
}
/* the values listed in a choice: $x=2$ หรือ $x=-3$, $\{-2,5\}$, 2 และ 3, $2\pm\sqrt3$ */
function acRoots(c, x) {
  let t = acNorm(c).replace(/\*\*/g, '').split('$').join(' ').replace(/\\left|\\right/g, '').replace(/\\[{}]/g, ' ').replace(new RegExp('\\b' + x + '\\s*=', 'g'), ' ').replace(/(?:หรือ|และ|หรือไม่ก็)/g, ',').trim();
  if (/[฀-๿A-Za-df-z](?![a-z]*\s*[{(\d])/.test(t.replace(/\\[A-Za-z]+/g, ''))) return null;
  const out = []; let d = 0, a = 0; const ps = []; for (let i = 0; i <= t.length; i++) { const ch = t[i]; if (ch === '{' || ch === '(') d++; else if (ch === '}' || ch === ')') d--; if (i === t.length || (ch === ',' && !d)) { ps.push(t.slice(a, i).trim()); a = i + 1; } }
  for (const s of ps) { if (!s) continue; for (const g of /\\pm/.test(s) ? [s.replace(/^\s*\\pm/, '').replace(/\\pm/g, '+'), s.replace(/\\pm/g, '-')] : [s]) { const r = acEval(g.trim(), null); if (!r || r.u) return null; out.push(r); } }
  return out.length ? out : null;
}
function acSolve(q) {
  const t = String(q.q || ''), p = t.split('$'), a = q.a || 0;
  if (!/(?:แก้สมการ|คำตอบ(?:ของ)?(?:สมการ)?|รากของ|เซตคำตอบ)/.test(t) || /กี่|ผลบวก|ผลคูณ|ถ้า|แล้ว|ค่าของ|นักเรียน|เหตุใด|เพราะ|จำนวน|เมื่อ|ผิด/.test(t)) return null;
  const eqs = p.filter((s, i) => i % 2 === 1 && /=/.test(s)); if (eqs.length !== 1) return null;
  const E = acEquation(eqs[0]); if (!E) return null;
  const R = (q.c || []).map((c) => acRoots(c, E.x)); if (!R[a]) return null;
  const fits = R.map((r) => !!r && r.every((z) => { const m = E.miss(z.v); return m < 1e-6 || (z.e > 0 && m < 0.02); }));
  if (R.some((r) => r && r.some((z) => z.e > 0))) return fits[a] ? { ok: true, sure: false } : null;
  if (fits[a]) { const more = R.some((r, k) => k !== a && fits[k] && r.length > R[a].length); return { ok: !more, sure: !more, more, k: more ? R.findIndex((r, k) => fits[k] && r.length > R[a].length) : -1 }; }
  let k = -1; R.forEach((r, i) => { if (fits[i] && (k < 0 || r.length > R[k].length)) k = i; });
  return { ok: false, sure: true, k };
}
/* \ce{...}: atoms and charges the same on both sides; nuclear equations by their mass and charge numbers */
function acCe(text) {
  const out = [], re = /\\ce\{((?:[^{}]|\{[^{}]*\})*)\}/g; let m;
  while ((m = re.exec(String(text || '')))) {
    const s = m[1]; if (!/->|<=>|\\rightarrow|→|⇌/.test(s)) continue;
    if (/\^\s*\{?\d+\}?\s*_\s*\{?-?\d/.test(s)) {
      const sd = s.split(/\s*(?:->|→)\s*/); if (sd.length !== 2) continue; let bad = false;
      const add = (h) => { let A = 0, Z = 0; for (const x of h.split(/\s+\+\s+/)) { const g = /^(\d*)\s*\^\s*\{?(-?\d+)\}?\s*_\s*\{?([-+]?\d+)\}?/.exec(x.trim()); if (!g) { if (!/gamma|γ/.test(x)) bad = true; continue; } const n = g[1] ? +g[1] : 1; A += n * +g[2]; Z += n * +g[3]; } return [A, Z]; };
      const L = add(sd[0]), R = add(sd[1]); if (!bad) out.push({ s: m[0], nuc: true, ok: L[0] === R[0] && L[1] === R[1] }); continue;
    }
    if (typeof chemEquation !== 'function') continue;
    /* a word over the arrow and the state of a substance do not count */
    let eq = null; try { eq = chemEquation(s.replace(/(^|\s)(\d*)\.(5|25|75)(?=\s*[A-Z(\[])/g, (w, p, n, d) => p + ((+(n || 0) + +('0.' + d)) * 4) + '/4').replace(/(->|<=>)\s*(?:\[[^\]]*\]\s*)+/g, '$1 ').replace(/\s*(?:v|\^)(?=\s|$)/g, '').replace(/\((?:s|l|g|aq)\)/g, '')); } catch (e) { eq = null; } if (!eq) continue;
    const co = eq.L.concat(eq.R).map((x) => (x.co == null ? 1 : x.co)), c = chemCounts(eq, co), ok = c.els.every((e) => Math.abs(c.L[e] - c.R[e]) < 1e-9) && Math.abs(c.L._q - c.R._q) < 1e-9;
    let fix = null; if (!ok) { const b = chemBalance(eq); if (b.ok) { let i = 0; fix = '\\ce{' + s.replace(/(^|\s\+\s|->\s*|<=>\s*)(\s*)(\d+(?:\/\d+)?\s*)?(?=[A-Za-z(\[])/g, (w, p, sp) => { const k = b.co[i++]; return p + sp + (k === 1 ? '' : k); }) + '}'; if (i !== b.co.length) fix = null; } }
    /* a scheme that leaves a substance out is not an equation */
    if (!ok && c.els.some((e) => !c.L[e] !== !c.R[e])) continue;
    if (!ok && eq.L.length === 1 && eq.R.length === 1 && !/(?:^|>\s*)\s*\d/.test(s)) continue; /* HCO3- -> H2CO3 names the change only */
    out.push({ s: m[0], ok, fix });
  }
  return out;
}
/* what is wrong with a text as a text: '' or the reason in Thai */
function acTex(t) {
  const s = String(t || ''); if (((s.replace(/\\\$/g, '')).match(/\$/g) || []).length % 2) return 'เครื่องหมาย $ ของสมการไม่ครบคู่ สมการอาจแสดงไม่ถูก';
  const p = s.split('$');
  for (let i = 1; i < p.length; i += 2) { let d = 0; const x = p[i].replace(/\\[{}\\]/g, ''); for (const ch of x) { if (ch === '{') d++; else if (ch === '}') { d--; if (d < 0) break; } } if (d) return 'วงเล็บปีกกาในสมการไม่ครบคู่ สมการอาจแสดงไม่ถูก'; if ((x.match(/\\left(?![a-z])/g) || []).length !== (x.match(/\\right(?![a-z])/g) || []).length) return 'วงเล็บในสมการไม่ครบคู่ สมการอาจแสดงไม่ถูก'; }
  return '';
}
function acCut(t) {
  const s = String(t || '').trim(); if (!s) return false;
  if (/(?:[=×÷(,]|\s\+|\\(?:times|frac|cdot|approx|sqrt)|\\)\s*\$?$/.test(s) && !/\)\s*,$/.test(s)) return true;
  return /(?:^|[\s\d$)])(?:และ|หรือ|เพราะ|ดังนั้น|จะได้|ซึ่ง|โดย|เมื่อ|ของ|เท่ากับ|จาก|คือ|เป็น|ให้)$/.test(s) && s.length > 60;
}
const AC_THAI2 = /เเ|ํา|[ก-ฮ][่-๋]{2}/;
/* typing slips that have one right form */
function acTidy(t) {
  let s = String(t == null ? '' : t); const s0 = s;
  s = s.replace(/เเ/g, 'แ').replace(/ํ([่-๋]?)า/g, '$1ำ').replace(/([่-๋])\1+/g, '$1').replace(/\u0009(?=imes|ext\{|heta|frac)/g, '\\t').replace(/\u000c(?=rac)/g, '\\f');
  s = s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?/gu, (m) => (/[♀-♯☉☽✓✗]/.test(m) ? m : '')).replace(/\uFFFD/g, '');
  /* one brace left open at the end of an equation, only where its end can be nowhere else: a unit, or the number of a power */
  if (/\$/.test(s)) { const p = s.split('$'); if (p.length % 2) for (let i = 1; i < p.length; i += 2) { let d = 0, low = 0; for (const ch of p[i].replace(/\\[{}\\]/g, '')) { if (ch === '{') d++; else if (ch === '}') d--; low = Math.min(low, d); } if (d === 1 && !low && /(?:\\(?:mathrm|text)\{[A-Za-z\/%\s฀-๿]+|[\^_]\{-?\d+)$/.test(p[i])) p[i] += '}'; } s = p.join('$'); }
  return s === s0 ? null : s;
}
/* the same brace where it could close earlier: offered, never done */
function acBrace(t) { const p = String(t || '').split('$'); let n = 0; if (p.length % 2) for (let i = 1; i < p.length; i += 2) { let d = 0, low = 0; for (const ch of p[i].replace(/\\[{}\\]/g, '')) { if (ch === '{') d++; else if (ch === '}') d--; low = Math.min(low, d); } if (d === 1 && !low) { p[i] += '}'; n++; } } return n === 1 ? p.join('$') : null; }
const AC_FOREIGN = /[぀-ヿ㐀-鿿가-힯Ѐ-ӿऀ-ॿ؀-ۿ]/;
const AC_PIC = /(?:จาก|ดัง|ตาม)(?:รูป|ภาพ)(?:ต่อไปนี้|ที่กำหนด|ด้านล่าง|ข้างล่าง|ด้านบน|ข้างบน|\s|$)|(?:รูป|ภาพ|กราฟ|แผนภาพ|แผนภูมิ)(?:ต่อไปนี้|ด้านล่าง|ข้างล่าง|ด้านบน|ข้างบน|ที่กำหนดให้)/;
const acFlat = (c) => acNorm(c).replace(/\*\*|\\[,;:! ]|\\(?:mathrm|text)\b|[\s${}]/g, '').toLowerCase();
/* a number written the way another one was (same places after the point, same power of ten) */
function acLike(v, s) {
  const p = /10\s*\^\s*\{?\s*([-+]?\d+)/.exec(s), m = /[-+]?\s*(\d+)(?:\.(\d+))?/.exec(s); if (!m) return null;
  const k = p ? +p[1] : 0, x = v / Math.pow(10, k), dp = m[2] ? m[2].length : 0; let t = x.toFixed(dp);
  if (!dp && Math.abs(x - Math.round(x)) > 1e-6) t = Math.abs(x) >= 1000 ? x.toFixed(0) : String(+x.toPrecision(3));
  if (Math.abs(x) >= 1e7 || (p && (Math.abs(x) >= 100 || Math.abs(x) < 0.1)) || +t === 0) { const e = v.toExponential(Math.max(1, Math.min(4, dp + (m[1].length > 1 ? 1 : 0)))).split('e'); return e[0] + ' \\times 10^{' + +e[1] + '}'; }
  return s.replace(m[0], t);
}
const acDp = (s) => { const g = /\.(\d+)/.exec(s); return g ? g[1].length : 0; };
const acEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* are the numbers put into this step the ones the problem gives? If not, the slip may be in them and not in the result */
function acGiven(x, q) {
  const nums = (t) => (acNorm(t).match(/\d+(?:\.\d+)?/g) || []).map(Number), given = nums(String(q || '')), own = nums(x.l);
  return own.length > 1 && own.every((v) => given.indexOf(v) >= 0);
}
/* the number as it will be written is the recomputed one within its own last place */
/* nothing is worked out or said with a number after it: a result in the middle may be a different amount from the answer */
function acEnds(e, from) { const s = String(e), i = s.lastIndexOf(from); return i >= 0 && !/\d/.test(s.slice(i + from.length).replace(/\\(?:mathrm|text)\{[^{}]*\}|[A-Za-zΩ]\s*(?:\}\s*)?\^\s*\{?-?\d\}?|\\ce\{[^{}]*\}/g, '')); }
function acSolid(w, v) { const g = /^[-+]?\d+(?:\.(\d+))?$/.exec(String(w).trim()); return !!g && Math.abs(+w - v) <= 0.5001 * Math.pow(10, -(g[1] || '').length); }
/* the text with a wrong result written right, or null when the place is not the only one of its kind */
function acMend(text, st, like) {
  if (st.why !== 'sum' || st.ang || st.bare === undefined && !/\d/.test(st.r)) return null; const num = /^[-+]?\s*\d[\d.]*(?:\s*(?:\\times|×|\\cdot)\s*10\s*\^\s*\{?\s*[-+]?\d+\s*\}?)?/.exec(st.r); if (!num) return null;
  if (/^\s*(?:\\(?:times|cdot|div|sqrt|pi|frac|d?frac|log|ln|sin|cos|tan)|[×·÷*\/+^(!√π-])/.test(st.r.slice(num[0].length))) return null; /* the first number of a longer piece is not the result */
  /* the number as the marked choice writes it, when that is the same amount */
  let w = null, sure = true; if (!like) { const n = (acNorm(text).match(/\d+\.\d+/g) || []).filter((x) => Math.abs(+x - Math.abs(st.v)) <= Math.max(0.51 * Math.pow(10, -(x.length - x.indexOf('.') - 1)), 1e-12)); if (n.length) like = (st.v < 0 ? '-' : '') + n[0]; }
  if (like) { const g = /[-+]?\d[\d.]*/.exec(acNorm(like)); if (g && !/10\s*\^/.test(like + num[0]) && g[0][0] !== '+' && Math.abs(parseFloat(g[0]) - st.v) <= 0.03 * Math.abs(st.v) && acDp(g[0]) >= acDp(num[0])) w = g[0]; }
  if (Math.abs(st.v) < 1e-12 && !/\^/.test(num[0])) w = '0'; else if (!(st.v / st.w > 0.08 && st.v / st.w < 12)) sure = false;
  w = w || acLike(st.v, num[0].trim()); if (w && num[0].trim()[0] === '+' && /^\d/.test(w)) w = '+' + w; if (!w || w === num[0].trim()) return null;
  const re = new RegExp('((?:=|≈|\\\\approx|\\\\simeq)\\s*\\$?\\s*)' + acEsc(num[0].trim()).replace(/\s+/g, '\\s*').replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1(?:,|\\{,\\})?') + '(?![\\d.]*\\d)', 'g');
  const all = String(text).match(re); if (!all || all.length !== 1) return null;
  return { text: String(text).replace(re, (m, a) => a + w), to: w, from: num[0].trim(), sure };
}
const AC_L = 'กขคงจฉ';
const acMd = (s) => (/[\\^_{]/.test(s) ? '$' + s + '$' : s);
/* one question (the shape the app keeps: q, c, a, ans, e). A generator: it may stop between steps.
   { bad: [{ k, msg, fix }], did: [msg], q: the fields to change, steps, settled, ask } */
function* acQG(q0, opt) {
  opt = opt || {}; const q = Object.assign({}, q0, { c: (q0.c || []).slice() }), out = { bad: [], did: [], q: {}, steps: 0, settled: false, ask: true, doubt: false };
  const say = (k, msg, fix) => { if (!out.bad.some((x) => x.k === k && x.msg === msg)) out.bad.push({ k, msg, fix: fix || null }); };
  for (const f of ['q', 'e', 'ans']) { if (!q[f]) continue; const t = acTidy(q[f]); if (t != null) { q[f] = out.q[f] = t; if (out.did.indexOf('tidy') < 0) out.did.push('tidy'); } }
  { let ch = false; const c = q.c.map((x) => { const t = acTidy(x); if (t != null) { ch = true; return t; } return x; }); if (ch) { q.c = out.q.c = c; if (out.did.indexOf('tidy') < 0) out.did.push('tidy'); } }
  const C = { q, opt, out, say, V: [], res: [], wrong: [], mc: q.c.length >= 2, a: q.a || 0 };
  yield* acQForm(C); yield* acQSteps(C); yield* acQKey(C); yield* acQChem(C);
  if (out.settled || out.bad.some((x) => x.k === 'part' || x.k === 'cut' || x.k === 'pic')) out.ask = false;
  return out;
}
function* acQForm(C) {
  const { q, opt, out, say, V, res, wrong, mc, a } = C;
  yield 1;
  /* what is there at all */
  if (!String(q.q || '').trim()) say('part', 'ไม่มีตัวโจทย์');
  if (mc && q.c.some((x) => !String(x).trim())) say('part', 'มีตัวเลือกว่าง');
  if (opt.n && mc && q.c.length < opt.n) say('part', 'ตัวเลือกมาไม่ครบ มีเพียง ' + q.c.length + ' ตัว');
  if (opt.nokey) say('part', 'ยังไม่มีเฉลยว่าข้อใดถูก เลือกเองก่อนใช้');
  if (!mc && !String(q.ans || q.e || '').trim()) say('part', 'ไม่มีคำตอบ');
  yield 1;
  if (!opt.lite) { if (acCut(q.q)) say('cut', 'โจทย์ขาดตอนท้าย'); else if (acCut(q.e)) say('cut', 'คำอธิบายขาดตอนท้าย'); }
  yield 1;
  if (AC_PIC.test(q.q) && !q.fig && !q.pic && !q.img && !q.crop && !/\|.*\|/.test(q.q)) say('pic', 'โจทย์อ้างถึงรูปหรือกราฟ แต่ไม่มีรูปมาด้วย');
  for (const [f, n] of [['q', 'โจทย์'], ['e', 'คำอธิบาย'], ['ans', 'คำตอบ']]) { const w = q[f] && acTex(q[f]), z = w && acBrace(q[f]); if (w) say('tex', 'ใน' + n + ' ' + w, z && !acTex(z) ? { label: 'เติมวงเล็บปิดท้าย', q: { [f]: z } } : null); }
  yield 1;
  { const w = q.c.map(acTex).find(Boolean); if (w) say('tex', 'ในตัวเลือก ' + w); }
  if (AC_FOREIGN.test(q.q + q.c.join('') + (q.e || '')) && !opt.lang) say('lang', 'มีตัวอักษรภาษาอื่นปนอยู่');
  yield 1;
  /* choices written the same, or worth the same */
  for (const c of q.c) { V.push(acVal(c)); yield 1; }
  if (mc) {
    const fl = q.c.map(acFlat); yield 1;
    for (let i = 0; i < fl.length; i++) for (let j = i + 1; j < fl.length; j++) {
      if (fl[i] && fl[i] === fl[j] && String(q.c[i]).replace(/\s/g, '') === String(q.c[j]).replace(/\s/g, '')) say('twin', 'ตัวเลือก ' + AC_L[i] + ' กับ ' + AC_L[j] + ' เหมือนกัน', q.c.length > 3 ? { label: 'ตัดตัวที่ซ้ำออก', q: { c: q.c.filter((x, k) => k !== (j === a ? i : j)), a: (j === a ? j : a) - ((j === a ? i : j) < (j === a ? j : a) ? 1 : 0), w: [] } } : null);
      else if (V[i] && V[j] && (i === a || j === a) && V[i].word === V[j].word && !V[i].ops && !V[j].ops && acEq(Object.assign({}, V[i], { ulp: 0 }), Object.assign({}, V[j], { ulp: 0 })) && !/นัยสำคัญ|ทศนิยม|ละเอียด|ปัด|แม่นยำ|เที่ยง|วัด|บันทึก|รายงาน|มากที่สุด|น้อยที่สุด|ยาวที่สุด|แฟกเตอร์|รูปอย่างง่าย|หน่วย/.test(q.q + (q.e || ''))) say('twin', 'ตัวเลือก ' + AC_L[i] + ' กับ ' + AC_L[j] + ' มีค่าเท่ากัน จึงถูกทั้งคู่');
    }
  }
  yield 1;
}
function* acQSteps(C) {
  const { q, opt, out, say, V, res, wrong, mc, a } = C;
  /* every step of the working */
  let e = q.e || '';
  for (const x of acStepsG(e)) { yield 1; if (!x) continue; if (x.res) { res.push({ comp: x.comp, at: x.at, v: x.w, u: x.u, ulp: x.ulp, deg: x.deg, pct: x.pct }); continue; } out.steps++; if (!x.ok) wrong.push(x); }
  const K = mc ? V[a] : q.ans ? acVal(q.ans) : null;
  for (const x of wrong.slice(0, 3)) {
    yield 1;
    if (x.why !== 'sum') { say('unit', 'ในวิธีทำ หน่วยสองข้างของ ' + acMd(x.l + ' = ' + x.r) + ' ไม่ตรงกัน'); continue; }
    const m = acMend(e, x, mc && V[a] && acEq(V[a], { v: x.v, u: x.lu, ulp: x.ulp }, true) ? q.c[a] : null), right = { v: x.v, u: x.lu, ulp: x.ulp }, usedW = acNums(e).filter((n) => acEq(n, { v: x.w, ulp: 0 }, false)).length;
    /* by itself only when the value was found twice on its own: worked out again from numbers the problem itself gives, and the
       marked answer is that very amount. Everything else is a mark with one tap */
    if (m && m.sure && wrong.length === 1 && usedW <= 1 && acEnds(e, m.from) && acGiven(x, q.q) && K && !K.word && acEq(K, right, false) && acSolid(m.to, x.v) && !acEq(K, { v: x.w, u: x.u, ulp: 0 }, true)) { e = q.e = out.q.e = m.text; out.did.push('แก้ผลคำนวณในคำอธิบายจาก ' + acMd(m.from) + ' เป็น ' + acMd(m.to)); const i = res.findIndex((r) => Math.abs(r.v - x.w) < 1e-12 * Math.abs(x.w)); if (i >= 0) res[i].v = x.v; }
    else say('step', 'ในวิธีทำ ' + acMd(x.l + ' = ' + x.r) + ' คิดซ้ำได้ ' + acMd(acLike(x.v, x.r.replace(/^([-+]?\s*[\d.]+(?:\s*(?:\\times|×)\s*10\s*\^\s*(?:\{[^{}]*\}|\d))?).*$/, '$1')) || String(+x.v.toPrecision(4))), m ? { label: 'แก้ตัวเลขนี้', q: { e: m.text } } : null);
  }
  yield 1;
}
/* the key goes to choice k by itself only when the explanation says the same; otherwise it is offered */
function acRekey(C, k, msg, both) {
  const { q, out, say } = C; if (both) { out.settled = true; out.q.a = q.a = k; out.did.push('แก้เฉลยเป็นข้อ ' + AC_L[k] + ' ซึ่งตรงกับคำอธิบาย'); return; }
  out.ask = false; say('key', msg, { label: 'ใช้ข้อ ' + AC_L[k] + ' เป็นเฉลย', q: { a: k } });
}
/* the explanation ends on the amount of choice k and never on the marked one */
function acAgrees(C, k) { const l = acNums(C.q.e || ''), z = l[l.length - 1]; return !!z && acEq(C.V[k], z, false) && !acEq(C.V[C.a], z, true) && !l.some((r) => acEq(C.V[C.a], r, false)); }
function* acQKey(C) {
  const { q, opt, out, say, V, res, wrong, mc, a } = C;
  const e = q.e || '';
  /* the marked answer */
  if (mc) {
    const st = acStem(q); let done = false;
    if (st) {
      const T = { v: st.v, u: null, ulp: 0, deg: st.deg || st.ang }, hit = V.map((v) => v && v.deg !== T.deg && acEq(v, T, false) && !!(v.deg || T.deg) || !!v && Math.abs(v.v - st.v) <= Math.max(v.v % 1 ? v.ulp : 0, 1e-9 * Math.max(1, Math.abs(st.v))));
      if (V.every(Boolean)) { done = true; if (hit[a]) out.settled = true; else { const k = hit.indexOf(true); if (k >= 0) acRekey(C, k, 'เฉลยเป็นข้อ ' + AC_L[a] + ' แต่คิดค่าในโจทย์ได้ ' + acMd(String(q.c[k]).replace(/\$/g, '')) + ' ซึ่งคือข้อ ' + AC_L[k], hit.filter(Boolean).length === 1 && acAgrees(C, k));  else say('key', 'คิดค่าในโจทย์แล้วไม่ตรงกับตัวเลือกใด'); } }
    }
    yield 1;
    if (!done) {
      const s = acSolve(q);
      if (s) { done = true; if (s.ok) out.settled = s.sure; else if (s.k >= 0) acRekey(C, s.k, 'เฉลยเป็นข้อ ' + AC_L[a] + ' แต่ข้อ ' + AC_L[s.k] + ' แทนค่าในสมการแล้วเป็นจริง', false); else say('key', 'แทนคำตอบกลับในสมการแล้วไม่เป็นจริง'); }
    }
    yield 1;
    if (!done) {
      const k = acKeyOf(q, res, V);
      if (k && k.sure) { say('key', 'วิธีทำได้คำตอบตรงกับข้อ ' + AC_L[k.k] + ' แต่เฉลยเป็นข้อ ' + AC_L[a], { label: 'ใช้ข้อ ' + AC_L[k.k] + ' เป็นเฉลย', q: { a: k.k } }); }
      else if (k) out.doubt = true;
      else if (V[a] && V[a].u && !V[a].ops && res.length) { const L = res[res.length - 1]; const top = acUnit(String(q.c[a]).replace(/^[^A-Za-zΩ\\μµ]*/, '').split('$').join('').split('/')[0]) || V[a].u; const at = res.concat(acNums(e)).filter((r) => r.u && Math.abs(r.v - V[a].v) <= Math.max(r.ulp || 0, V[a].ulp) && Math.abs(r.v - V[a].v) <= 0.02 * Math.abs(V[a].v)); if (at.length && L && !/แต่ละ|ต่อ|ทุก|โมล|mol|หนึ่ง/.test(q.q) && !/\^\{?-/.test(q.c[a]) && at.every((r) => !acSameDim(r.u, V[a].u) && !acSameDim(r.u, top))) say('unit', 'หน่วยของเฉลยไม่ตรงกับหน่วยที่ได้ในวิธีทำ'); }
    }
  } else if (q.ans && res.length) {
    const A = acVal(q.ans), L = res[res.length - 1];
    if (A && !A.word && A.v && !acSaid(A, acNums(e).concat(res)) && (A.u ? L.u && acSameDim(A.u, L.u) : !L.u)) say('key', 'คำตอบท้ายข้อไม่ตรงกับผลในวิธีทำ');
  }
}
function* acQChem(C) {
  const { q, opt, out, say, V, res, wrong, mc, a } = C;
  yield 1;
  /* chemical and nuclear equations: in the working and in the marked choice, where they have to be right */
  if (/\\ce\{/.test(q.q + q.c.join('') + (q.e || ''))) {
    const about = /ไม่ดุล|ไม่ครบ|ยังไม่|นักเรียน|ก่อนดุล/.test(q.q + (q.e || '')), said = (s) => /ไม่ดุล|ไม่เท่ากัน|ผิด|ไม่ใช่/.test(s);
    for (const x of acCe(q.e)) if (!x.ok && !about && !said(q.e)) {
      const kn = x.fix && !x.nuc && acCe(q.q + ' ' + (mc ? q.c[a] : '')).some((y) => y.ok && acFlat(y.s) === acFlat(x.fix));
      if (kn) { q.e = out.q.e = String(q.e).split(x.s).join(x.fix); out.did.push('ดุลสมการเคมีในคำอธิบายให้แล้ว'); } else say('chem', x.nuc ? 'เลขมวลหรือเลขอะตอมสองข้างของสมการนิวเคลียร์ไม่เท่ากัน' : 'จำนวนอะตอมหรือประจุสองข้างของสมการเคมีไม่เท่ากัน', x.fix && !x.nuc ? { label: 'ดุลสมการนี้', q: { e: String(q.e).split(x.s).join(x.fix) } } : null);
    }
    if (mc && /ดุล/.test(q.q) && !/ไม่ดุล|ยังไม่ดุล/.test(q.q)) { const B = q.c.map((c) => { const l = acCe(c); return l.length === 1 ? l[0].ok : null; }); if (B.every((b) => b !== null)) { const n = B.filter(Boolean).length; if (!B[a] && n === 1) { const k = B.indexOf(true), f = acFlat(acCe(q.c[k])[0].s); acRekey(C, k, 'เฉลยเป็นข้อ ' + AC_L[a] + ' แต่ข้อ ' + AC_L[k] + ' เป็นสมการเดียวที่ดุล', acFlat(q.e).indexOf(f) >= 0 && acFlat(q.e).indexOf(acFlat(acCe(q.c[a])[0].s)) < 0); } else if (!B[a]) say('chem', 'สมการในข้อที่เฉลยไม่ดุล'); else if (n === 1) out.settled = true; } }
    else if (mc) { const l = acCe(q.c[a]); if (l.some((x) => !x.ok) && !about && !said(q.q + q.c[a])) say('chem', 'สมการในข้อที่เฉลย จำนวนอะตอมหรือประจุสองข้างไม่เท่ากัน'); }
  }
  /* "ตอบข้อ ค" in the working, when the letters are the ones on the screen */
  if (mc && opt.letters) { const m = /(?:ตอบ|คำตอบ(?:ที่ถูก)?(?:คือ)?|เฉลย)\s*(?:คือ)?\s*(?:ข้อ)?\s*([กขคงจ])(?=[.\s)]|$)/.exec(q.e || ''); if (m && AC_L.indexOf(m[1]) !== (q.a || 0)) { const k = AC_L.indexOf(m[1]); if (k < q.c.length) say('key', 'วิธีทำบอกว่าตอบข้อ ' + m[1] + ' แต่เฉลยเป็นข้อ ' + AC_L[q.a || 0], { label: 'ใช้ข้อ ' + m[1] + ' เป็นเฉลย', q: { a: k } }); } }
}
function acNow(q, opt) { const g = acQG(q, opt); for (;;) { const r = g.next(); if (r.done) return r.value; } }

/* ---------- text that is not a question: a worked solution, steps, a proof, slides ---------- */
/* there is no marked answer to hold a sum against here, so nothing but typing slips is put right by itself */
function* acTG(text, opt) {
  opt = opt || {}; const out = { bad: [], did: [], text: String(text || ''), steps: 0, res: [] };
  const say = (k, msg) => { if (!out.bad.some((x) => x.msg === msg)) out.bad.push({ k, msg }); };
  { const t = acTidy(out.text); if (t != null) { out.text = t; out.did.push('tidy'); } }
  yield 1;
  const parts = out.text.split(/\n+/);
  for (const p of parts) { const w = p && acTex(p); if (w) { say('tex', w); break; } if (p.length > 200) yield 1; }
  if (AC_FOREIGN.test(out.text) && !opt.lang) say('lang', 'มีตัวอักษรภาษาอื่นปนอยู่');
  if (opt.cut !== false && acCut(out.text)) say('cut', 'ข้อความขาดตอนท้าย');
  const wrong = [];
  for (const p of parts) for (const x of acStepsG(p)) { yield 1; if (!x) continue; if (x.res) { out.res.push({ v: x.w, u: x.u, ulp: x.ulp, deg: x.deg, pct: x.pct }); continue; } out.steps++; if (!x.ok) wrong.push(x); }
  for (const x of wrong.slice(0, 3)) {
    if (x.why !== 'sum') { say('unit', 'หน่วยสองข้างของ ' + x.l + ' = ' + x.r + ' ไม่ตรงกัน'); continue; }
    say('step', x.l + ' = ' + x.r + ' คิดซ้ำได้ ' + (acLike(x.v, x.r.replace(/^([-+]?\s*[\d.]+(?:\s*(?:\\times|×)\s*10\s*\^\s*(?:\{[^{}]*\}|\d))?).*$/, '$1')) || String(+x.v.toPrecision(4))));
    yield 1;
  }
  if (/\\ce\{/.test(out.text) && !/ดุล|ไม่ครบ|ยังไม่/.test(out.text)) { for (const x of acCe(out.text)) if (!x.ok) say('chem', x.nuc ? 'เลขมวลหรือเลขอะตอมสองข้างของสมการนิวเคลียร์ไม่เท่ากัน' : 'จำนวนอะตอมหรือประจุสองข้างของสมการเคมีไม่เท่ากัน'); }
  return out;
}
function acTextNow(t, opt) { const g = acTG(t, opt); for (;;) { const r = g.next(); if (r.done) return r.value; } }

/* a solution written with A to D for choices that the screen shows as ก to ง */
function acThaiLetters(text) { return String(text || '').replace(/((?:ข้อ|ตัวเลือก|คำตอบคือ|ตอบ)\s*\**\s*)([A-F])(?![A-Za-z\d_^])/g, (w, p, l) => p + AC_L['ABCDEF'.indexOf(l)]); }

/* a 5-step solution (solMake): missing steps, the steps of the working, and the last answer against the key */
function* acSolG(q, raw) {
  const st = []; String(raw || '').replace(/^@@(STEP|NOTE)([^\n]*)\n([\s\S]*?)(?=^@@|$(?![\s\S]))/gm, (w, k, a, t) => { st.push({ n: k === 'NOTE' ? 0 : parseInt(a, 10) || 0, t: t.replace(/<svg[\s\S]*?(?:<\/svg>|$)/gi, '').trim() }); return w; });
  const five = st.find((x) => x.n === 5), note = st.find((x) => x.n === 0 && x.t), body = st.map((x) => x.t).join('\n');
  const g = acTG(body, { keep: true, cut: false }); let o; for (;;) { const r = g.next(); if (r.done) { o = r.value; break; } yield 1; }
  if (!five || !five.t) o.bad.unshift({ k: 'part', msg: 'เฉลยขาดขั้นที่ 5 สรุปคำตอบ' }); else if (!note && acCut(five.t)) o.bad.unshift({ k: 'cut', msg: 'เฉลยขาดตอนท้าย' });
  o.note = !!note; o.said = null;
  const mc = (q.c || []).length >= 2, a = q.a || 0;
  if (five && mc) {
    const m = /(?:ตอบ|คำตอบ(?:ที่ถูก(?:ต้อง)?)?(?:คือ)?)[\s*:]*(?:คือ)?\s*(?:ข้อ|ตัวเลือก)?\s*\**\s*([กขคงจA-E])(?![A-Za-z฀-๿])/.exec(five.t);
    if (m) { const k = AC_L.indexOf(m[1]) >= 0 ? AC_L.indexOf(m[1]) : 'ABCDE'.indexOf(m[1]); if (k < q.c.length) { o.said = k; if (k !== a && !note) o.bad.push({ k: 'key', msg: 'เฉลยละเอียดสรุปว่าตอบข้อ ' + AC_L[k] + ' แต่เฉลยของข้อนี้คือข้อ ' + AC_L[a] }); } }
  } else if (five && q.ans) {
    const A = acVal(q.ans); if (A && !A.word && A.v) { const l = acNums(five.t).concat(o.res); if (l.length && !acSaid(A, l) && !note) o.bad.push({ k: 'key', msg: 'คำตอบในเฉลยละเอียดไม่ตรงกับคำตอบของข้อ' }); else if (l.length) o.said = -1; }
  }
  return o;
}

/* worked steps for an equation the app solved itself: every equation in the unknown has to hold for an answer */
function* acWhyG(text, roots, vars) {
  const g = acTG(text, { keep: true }); let o; for (;;) { const r = g.next(); if (r.done) { o = r.value; break; } yield 1; }
  if (!vars || vars.length !== 1 || !roots.length) return o;
  const x = vars[0]; let last = false;
  for (const run of acRuns(text)) {
    if (!run.math || /\\(?:ce|vec|int|lim|frac\s*\{\s*d|Delta|pm)|[<>≤≥≠±]|\\(?:le|ge|ne|lt|gt)\b/.test(run.s)) continue; yield 1;
    const P = run.s.split(/=/); if (P.length !== 2) continue;
    const at = (t, v) => { const env = {}; env[x] = v; return acEval(t, env, {}); };
    let any = false, seen = false;
    for (const v of roots) { const l = at(P[0], v), r = at(P[1], v); if (!l || !r) { seen = false; break; } seen = true; if (Math.abs(l.v - r.v) <= 1e-6 + 0.006 * Math.max(Math.abs(l.v), Math.abs(r.v), l.m || 0, r.m || 0)) any = true; }
    if (seen && P.join('').indexOf(x) >= 0) { if (!any) { o.bad.push({ k: 'step', msg: 'บรรทัด ' + run.s.trim() + ' ไม่เป็นจริงเมื่อแทนคำตอบที่แอปแก้ได้' }); break; } last = true; o.steps++; }
  }
  o.sub = last; return o;
}

/* a two-column proof: reasons missing, a step that leans on a later one, and the end that has to be what was asked */
function acProof(p) {
  const bad = [], st = p.steps || []; const flat = (t) => String(t || '').replace(/ดังนั้น|จะได้(?:ว่า)?|นั่นคือ|ซึ่งเป็นสิ่งที่ต้องการพิสูจน์|[\s$.,]|\\(?:[,;:! ]|quad|text\{[^}]*\})/g, '');
  const no = st.map((s, i) => (s.r ? 0 : i + 1)).filter(Boolean); if (no.length) bad.push({ k: 'part', msg: 'ขั้นที่ ' + no.slice(0, 4).join(', ') + ' ไม่มีเหตุผล' });
  st.forEach((s, i) => { const m = String(s.r || '').match(/(?:จาก)?ข้อ\s*((?:\d+)(?:\s*(?:,|และ|กับ|ถึง)\s*(?:ข้อ\s*)?\d+)*)/); if (m && m[1].match(/\d+/g).some((n) => +n >= i + 1)) bad.push({ k: 'step', msg: 'ขั้นที่ ' + (i + 1) + ' อ้างข้อที่ยังไม่ได้พิสูจน์' }); });
  const want = (String(p.prove || '').match(/\$[^$]+\$/g) || []).map(flat).filter((x) => x.length > 2);
  if (st.length && want.length === 1) { const end = flat((st[st.length - 1].s || '') + (p.end || '') + (st.length > 1 ? st[st.length - 2].s : '')), W = want[0].split(/=|\\cong|\\parallel|\\perp|\\sim/), turn = W.length === 2 && end.indexOf(want[0].slice(W[0].length, want[0].length - W[1].length)) >= 0 && W.every((w) => end.indexOf(w) >= 0); if (end.indexOf(want[0]) < 0 && !turn) bad.push({ k: 'key', msg: 'ขั้นสุดท้ายยังไม่ถึงสิ่งที่ต้องการพิสูจน์' }); }
  const w = acTex([p.given, p.prove, p.end].concat(st.map((s) => s.s + ' ' + s.r)).join('\n')); if (w) bad.push({ k: 'tex', msg: w });
  return bad;
}

/* slides made from notes: a number that is nowhere in the notes, and sums on a slide that do not add up */
function* acDeckG(deck, src) {
  const out = []; const num = (t) => (acPlain(t).replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) || []);
  const have = new Set(num(src).map((x) => String(+x))); yield 1;
  for (let i = 0; i < (deck.slides || []).length; i++) {
    const s = deck.slides[i], t = [s.title].concat(s.points || [], s.stat ? [s.stat.value + ' ' + s.stat.label] : [], [s.notes || '']).join('\n');
    const g = acTG(t, { keep: true, cut: false }); let o; for (;;) { const r = g.next(); if (r.done) { o = r.value; break; } yield 1; }
    const did = new Set(); for (const r of o.res) did.add(String(+(+r.v).toPrecision(6)));
    const miss = [...new Set(num(t).filter((x) => { const v = +x; return !(v <= 12 && v % 1 === 0) && !have.has(String(v)) && !have.has(String(+(v / 100).toPrecision(12))) && !have.has(String(+(v * 100).toPrecision(12))) && !did.has(String(v)); }))];
    if (miss.length) out.push({ i, k: 'src', msg: 'ตัวเลข ' + miss.slice(0, 4).join(', ') + ' ไม่มีในบันทึกที่ใช้ทำสไลด์' });
    for (const b of o.bad) if (b.k !== 'cut') out.push({ i, k: b.k, msg: b.msg });
    yield 1;
  }
  return out;
}

/* paper homework read by AI: a chosen letter and the key decide the mark, not the mark the reading wrote beside it */
function acHwMark(mode, choices, key, r) {
  if (mode === 'work' || !choices || choices < 2 || key == null || !(r.choice >= 0) || r.choice >= choices) return r;
  const s = r.choice === key ? 1 : 0; if (s === r.score) return r;
  return Object.assign({}, r, { score: s, note: /ถูก|ผิด|เก่ง|ดีมาก/.test(r.note || '') || !r.note ? (s ? 'เลือกข้อ ' + AC_L[r.choice] + ' ตรงกับเฉลย' : 'เลือกข้อ ' + AC_L[r.choice] + ' เฉลยคือข้อ ' + AC_L[key]) : r.note });
}
function acHwMissing(ids, q) { const no = ids.map((id, i) => (q[id] ? 0 : i + 1)).filter(Boolean); return no.length ? 'อ่านไม่พบคำตอบข้อ ' + no.join(', ') + ' ตรวจเองก่อนให้คะแนน' : ''; }
/* a learner's own working: the last answer against the choices, and sums that do not add up */
function acWork(q, res) {
  const V = (q.c || []).map(acVal), a = q.a || 0, F = acNums(String(res.finalText || '')), L = F[F.length - 1]; let final = res.final;
  if (L && V[a] && !V[a].word) { const hit = V.map((v) => !!v && acEq(v, L, false)); if (hit[a]) final = 'correct'; else if (hit.some(Boolean) || Math.abs(L.v - V[a].v) > 0.08 * Math.abs(V[a].v) && !L.u && !V[a].u) final = 'wrong'; }
  const slip = acSteps(String(res.read || '')).filter((x) => !x.ok && x.why === 'sum').slice(0, 2).map((x) => 'ลองคิดซ้ำที่ ' + acPlain(x.l + ' = ' + x.r));
  return { final, slip };
}

/* ---------- running it: a few milliseconds of a frame, and nothing at all while a pen or a finger is down ---------- */
const AC = { warm: false, q: [], on: false, max: 0, n: 0, ctl: new Set(), mem: null, budget: 0.6, over: 0 };
const acBusy = () => (S.penDown || 0) > 0 || (typeof P !== 'undefined' && P.size > 0) || (typeof flowMoving === 'function' && flowMoving());
function acNext(f, wait) { if (wait) setTimeout(f, wait); else if (document.hidden) setTimeout(f, 30); else requestAnimationFrame(() => setTimeout(f, 0)); }
/* the first use of a function costs the most (the browser compiles it then): done here in small bites, before there is anything to check */
function* acWarmG() {
  const K = String.fromCharCode(3585); /* one Thai letter, so the Thai patterns are compiled too */
  for (const t of ['1', '1+2', '2 \\times 3', '\\frac{1}{2}', '\\sqrt{9.0}', '3^{2}', '2.0 \\times 10^{3}', '5\\ \\mathrm{m/s}', '\\sin 30^\\circ', '(1.5)(2)', 'x']) { acEval(t, null); yield 1; }
  for (const f of [() => acUnit('m'), () => acUnit('kg'), () => acUnit('m/s^2'), () => acNorm('$1$'), () => acRuns(K + ' $1 = 1$ ' + K), () => acChains('1 = 1', true), () => acVal('$2.0$ m'), () => acVal(K), () => acFlat('$1$'), () => acTidy(K), () => acTex('$1$'), () => acCut(K), () => AC_PIC.test(K), () => AC_FOREIGN.test(K), () => acTail(' m'), () => acNums('$2 = 2$'), () => acStem({ q: K + ' $1+1$', c: ['1', '2'] }), () => acSolve({ q: K + ' $x+1=2$', c: ['1', '2'], a: 0 }), () => acPlain('$1$'), () => acSum(1, 0, 0)]) { f(); yield 1; }
  yield* acStepsG('$2 \\times 3 = 6$ m'); yield* acStepsG(K + ' 2 × 3 = 6 N'); yield* acQG({ q: K + ' $F$', c: ['$6.0$ N', '$5.0$ N'], a: 0, e: '$F = 2.0 \\times 3.0 = 6.0$ N' }, {}); return null;
}
function acRun(gen) { return new Promise((ok, no) => { if (!AC.warm) { AC.warm = true; AC.q.push({ gen: acWarmG(), ok: () => {}, no: () => {} }); } AC.q.push({ gen, ok, no }); if (!AC.on) { AC.on = true; acNext(acTick); } }); }
function acTick() {
  if (!AC.q.length) { AC.on = false; return; }
  if (acBusy()) { acNext(acTick, 120); return; }
  const t0 = performance.now(); let t = t0;
  while (AC.q.length && t - t0 < AC.budget) { const j = AC.q[0]; let r; try { r = j.gen.next(); } catch (e) { AC.q.shift(); j.no(e); t = performance.now(); continue; } if (r.done) { AC.q.shift(); j.ok(r.value); } t = performance.now(); }
  AC.max = Math.max(AC.max, t - t0); AC.n++; if (t - t0 > 4) AC.over++; acNext(acTick);
}
/* the screen changes only when nobody is writing */
function acQuiet() { return new Promise((ok) => { const f = () => (acBusy() ? setTimeout(f, 120) : ok()); f(); }); }

/* ---------- the second reading: only for what the device cannot settle, in the background, once per content ---------- */
const acViewer = () => !!(S.present || S.show);
const acLearner = () => typeof isStudentSide === 'function' && isStudentSide();
function acMay() {
  if (acViewer() || acLearner() || navigator.onLine === false || !AI.ready('gen')) return false;
  const s = AI.src('gen'); if (s === 'burin') return !!(BAI.st && BAI.st.ok && BAI.st.paid && !(BAI.st.left != null && BAI.st.left < 10)); /* the last tenth of the month is left for what the person asks */
  return s === 'key' || s === 'claude' || s === 'local';
}
function acHash(s) { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
const acHashQ = (q) => acHash(acFlat(q.q) + '|' + (q.c || []).map(acFlat).sort().join('|'));
function acMem() { if (!AC.mem) { try { AC.mem = JSON.parse(store_ls.get('tp-ack') || '{}') || {}; } catch (e) { AC.mem = {}; } } return AC.mem; }
function acKeepMem(h, v) { const m = acMem(); m[h] = v; const k = Object.keys(m); if (k.length > 400) for (const x of k.slice(0, k.length - 360)) delete m[x]; try { store_ls.set('tp-ack', JSON.stringify(m)); } catch (e) { /* asked again another day */ } }
/* can the second reading say anything about this one: choices, or a last answer that is an amount */
function acAsks(q) { if (q.img || (q.pic && q.pic.length) || q.crop || q.fig) return false; if ((q.c || []).length >= 2) return true; const A = q.ans && acVal(q.ans); return !!(A && !A.word); }
const AC_ABC = 'ABCDEF';
function acPrompt(list, ords) {
  return 'Solve each problem below on your own, from scratch, the way a careful examiner checks a paper. No answer is given and you must not guess one.\n'
    + 'Reply with one line for each problem and nothing else, in this form:\nnumber | the key step in at most 20 words | ANSWER\n'
    + 'ANSWER is the letter of the one correct choice, or X when no choice is correct or more than one is. For a problem without choices ANSWER is the final value with its unit.\n\n'
    + list.map((q, i) => (i + 1) + ') ' + String(q.q).replace(/^\*\*[^*]+\*\*\s*/, '') + (ords[i] ? '\n' + ords[i].map((o, j) => AC_ABC[j] + ') ' + q.c[o]).join('\n') : '')).join('\n\n');
}
/* one request for all of them (at most 12 in one). Answers { h: { p: text of the choice } | { x: 1 } | { v: value } }; anything that goes wrong is silent */
async function acSecond(qs, ctl) {
  const m = acMem(), todo = [], seen = new Set();
  for (const q of qs) { const h = acHashQ(q); if (!m[h] && !seen.has(h) && acAsks(q)) { seen.add(h); todo.push(q); } }
  for (let i = 0; i < todo.length; i += 12) {
    if (ctl.signal.aborted || !acMay()) break;
    const part = todo.slice(i, i + 12), ords = part.map((q) => ((q.c || []).length >= 2 ? q.c.map((c, k) => k).sort(() => Math.random() - 0.5) : null));
    let t = ''; try { const r = await AI.run('gen', acPrompt(part, ords), { cache: false, noCtx: true, noNotation: true, lang: 'th', maxTokens: Math.min(2000, 300 + part.length * 140), signal: ctl.signal }); t = String(r.text || ''); } catch (e) { break; }
    if (ctl.signal.aborted) break;
    for (const l of t.split('\n')) {
      const g = /^\W*(\d+)\W[\s\S]*\|\s*([^|]+?)\s*$/.exec(l); if (!g) continue; const q = part[+g[1] - 1], o = ords[+g[1] - 1]; if (!q) continue;
      const a = g[2].replace(/[*`]/g, '').trim(); let v = null;
      if (o) { const w = /^(?:ข้อ\s*)?([A-FX])(?![A-Za-z])/.exec(a); if (w) v = w[1] === 'X' ? { x: 1 } : o[AC_ABC.indexOf(w[1])] != null ? { p: acFlat(q.c[o[AC_ABC.indexOf(w[1])]]) } : null; }
      else { const A = acVal(a) || acNums(a).pop(); if (A) v = { v: a.slice(0, 60) }; }
      if (v) acKeepMem(acHashQ(q), v);
    }
  }
  const out = new Map(); for (const q of qs) { const v = m[acHashQ(q)]; if (v) out.set(q, v); } return out;
}
/* what the second reading says about one question: null when it agrees, otherwise a sentence and a way to put it right */
function acJudge(q, v, out) {
  if (v.x) return { k: 'ai', msg: 'AI อีกรอบลองทำแล้วไม่พบตัวเลือกที่ถูกเพียงข้อเดียว' };
  if (v.p != null) {
    const k = q.c.map(acFlat).indexOf(v.p), a = q.a || 0; if (k < 0 || k === a) return null;
    const two = out && out.doubt === true && out.dk === k;
    return { k: 'ai', msg: 'AI อีกรอบลองทำโดยไม่เห็นเฉลย ได้ข้อ ' + AC_L[k] + (two ? ' ตรงกับวิธีทำ' : '') + ' แต่เฉลยเป็นข้อ ' + AC_L[a], fix: { label: 'ใช้ข้อ ' + AC_L[k] + ' เป็นเฉลย', q: { a: k } } };
  }
  const A = acVal(q.ans), B = acVal(v.v) || acNums(v.v).pop(); if (!A || !B) return null;
  const same = acEq(A, B, true) || Math.abs(A.v - B.v) <= 0.02 * Math.abs(A.v) || (A.u && B.u && acSameDim(A.u, B.u) && Math.abs(A.v * A.u[0] - B.v * B.u[0]) <= 0.02 * Math.abs(A.v * A.u[0]));
  return same ? null : { k: 'ai', msg: 'AI อีกรอบลองทำโดยไม่เห็นเฉลย ได้ ' + acPlain(v.v) + ' ไม่ตรงกับคำตอบของข้อนี้' };
}

/* ---------- what the person sees ---------- */
/* maths as plain characters, so a mark never waits for the maths renderer */
function acPlain(t) {
  t = String(t == null ? '' : t).replace(/\$/g, ''); let p = '';
  const up = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻' };
  t = t.replace(/\\(?:mathrm|text|textrm|rm|ce|mathbf|left|right|displaystyle|operatorname)\b\s*/g, '').replace(/\\[,;:! ]/g, ' ').replace(/\\times/g, '×').replace(/\\cdot/g, '·').replace(/\\div/g, '÷').replace(/\\pi\b/g, 'π').replace(/\\approx/g, '≈').replace(/\^\{?\\circ\}?|\\degree/g, '°').replace(/\\%/g, '%');
  for (let i = 0; i < 6 && p !== t; i++) { p = t; t = t.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (w, a, b) => (/[+\-×·\s]/.test(a.trim()) ? '(' + a + ')' : a) + '/' + (/[+\-×·\s\/]/.test(b.trim()) ? '(' + b + ')' : b)).replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)').replace(/\^\s*\{?(-?\d+)\}?/g, (w, d) => d.split('').map((c) => up[c]).join('')).replace(/_\s*\{([^{}]*)\}/g, '$1'); }
  return t.replace(/\\[A-Za-z]+/g, '').replace(/[{}\\_]/g, '').replace(/\s+/g, ' ').trim();
}
function acNote(host, msg, fix) {
  let n = host.querySelector(':scope > .acnote'); if (!n) { n = document.createElement('div'); n.className = 'note small err acnote'; n.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0;grid-column:1 / -1;flex:1 1 100%'; host.appendChild(n); }
  if (host.hidden) host.hidden = false; n.className = 'note small err acnote'; n.textContent = ''; const s = document.createElement('span'); s.style.cssText = 'flex:1 1 200px'; s.textContent = acPlain(msg); n.appendChild(s);
  if (fix) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = fix.label; b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); fix.run(b); }; n.appendChild(b); }
  return n;
}
/* the answer is hidden on a card while the screen may be on a projector: a mark that would give it away opens in one tap */
const acOpen = (b) => /^(?:part|cut|tex|lang|pic)$/.test(b.k);
function acVeil(host, b, veil, show) { if (!veil || acOpen(b)) { show(); return; } acNote(host, 'ข้อนี้มีจุดในเฉลยที่ต้องดูก่อนใช้', { label: 'ดูจุดที่ต้องแก้', run: show }); }
function acSaidOk(host, msg) { const n = acNote(host, msg, null); n.className = 'note small acnote'; }
function acClear(host) { const n = host.querySelector(':scope > .acnote'); if (n) n.remove(); }
/* the one quiet line: what was checked, never "correct" */
function acLine(el, text, stop) {
  if (!el) return; el.textContent = ''; el.classList.add('acline'); if (!el.className.includes('note')) el.className += ' note small';
  const s = document.createElement('span'); s.textContent = text; el.appendChild(s);
  if (stop) { el.appendChild(document.createTextNode(' ')); const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = 'หยุด'; b.onclick = stop; el.appendChild(b); }
}
function acSum(steps, fixed, marked, many) {
  let t = steps ? 'แอปคิดเลขซ้ำแล้ว ' + steps + ' จุด' : many ? 'แอปตรวจรูปแบบแล้ว ไม่มีตัวเลขให้คิดซ้ำ' : 'แอปตรวจรูปแบบแล้ว';
  if (fixed) t += ' แก้ให้แล้ว ' + fixed + (many ? ' ข้อ' : ' จุด'); if (marked) t += ' มี ' + marked + (many ? ' ข้อ' : ' จุด') + 'ที่ต้องดู'; else if (steps && !fixed) t += ' ตรงกันทุกจุด';
  return t;
}

/* questions on the screen. it = { q, el (the mark goes at its end), draw() after q changed, placed() true when it is on a page or
   given out, drop: { label, run } offered when the device knows no repair }. opt = { line, letters, n, second: false to leave the second reading out } */
async function acCards(items, opt) {
  opt = opt || {}; if (acViewer()) return null; const R = { steps: 0, fixed: 0, marked: 0, asked: 0, agree: 0, items: [] }, live = (it) => it.el && it.el.isConnected;
  const put = (it, q) => { const b4 = it.q.c; Object.assign(it.q, q); for (const k in q) if (q[k] === undefined) delete it.q[k]; if (q.c && b4 && q.c.length === b4.length && it.q.e && !q.e) it.q.e = chRelabel(it.q.e, b4, q.c); };
  const mark = (it, b) => {
    const fx = b.fix ? { label: b.fix.label, run: () => { const was = it.placed && it.placed(); put(it, b.fix.q); if (it.draw) it.draw(); if (it.save) it.save(); acSaidOk(it.el, was ? 'แก้ในรายการนี้แล้ว ข้อที่วางหรือส่งไปก่อนหน้ายังเป็นแบบเดิม' : 'แก้แล้ว'); it.bad = null; } } : it.drop ? { label: it.drop.label, run: it.drop.run } : null;
    it.bad = b; acVeil(it.el, b, it.veil && it.veil(), () => acNote(it.el, b.msg, fx));
  };
  for (const it of items) {
    const o = await acRun(acQG(it.q, { n: opt.n, letters: opt.letters, nokey: it.nokey })); it.out = o; R.steps += o.steps;
    if (o.doubt) { const k = acDoubt(it.q); o.dk = k; }
    await acQuiet();
    const ch = Object.keys(o.q).length > 0;
    if (ch && !(it.placed && it.placed())) { put(it, o.q); if (it.draw) it.draw(); if (it.save) it.save(); const d = o.did.filter((x) => x !== 'tidy'); if (d.length) { R.fixed++; if (live(it)) acSaidOk(it.el, it.veil && it.veil() ? 'แอปแก้เฉลยของข้อนี้ให้แล้ว 1 จุด' : 'แอป' + d[0]); } }
    else if (ch && o.did.some((x) => x !== 'tidy') && !o.bad.length) o.bad.push({ k: 'step', msg: 'แอปคิดซ้ำแล้วพบจุดที่ต้องแก้ในข้อที่วางไปแล้ว', fix: { label: 'แก้ในรายการนี้', q: o.q } });
    if (o.bad.length) { R.marked++; if (live(it)) mark(it, o.bad[0]); }
    if (it.done) it.done(o);
  }
  const base = acSum(R.steps, R.fixed, R.marked, true);
  const ask = opt.second === false || !acMay() ? [] : items.filter((it) => it.out.ask && !it.out.bad.length && acAsks(it.q));
  acLine(opt.line, base + (ask.length ? '' : ' วิธีคิดและเนื้อหายังต้องอ่านเอง'));
  if (!ask.length) return R;
  const ctl = new AbortController(); AC.ctl.add(ctl);
  acLine(opt.line, base + ' กำลังให้ AI อีกรอบลองทำโดยไม่เห็นเฉลย', () => { ctl.abort(); acLine(opt.line, base + ' วิธีคิดและเนื้อหายังต้องอ่านเอง'); });
  const got = await acSecond(ask.map((it) => it.q), ctl); AC.ctl.delete(ctl); if (ctl.signal.aborted) return R;
  await acQuiet();
  for (const it of ask) {
    const v = got.get(it.q); if (!v) continue; R.asked++; const j = acJudge(it.q, v, it.out); if (!j) { R.agree++; if (it.agreed) it.agreed(); continue; }
    R.marked++; if (live(it)) mark(it, j); else it.bad = j; if (it.done) it.done(it.out, j);
  }
  acLine(opt.line, R.asked ? base + ' AI อีกรอบลองทำโดยไม่เห็นเฉลย ตอบตรงกัน ' + R.agree + ' จาก ' + R.asked + ' ข้อ' : base + ' วิธีคิดและเนื้อหายังต้องอ่านเอง');
  return R;
}
function acDoubt(q) { const V = q.c.map(acVal), res = []; for (const x of acStepsG(q.e || '')) if (x && x.res) res.push({ comp: x.comp, at: x.at, v: x.w, u: x.u, ulp: x.ulp, deg: x.deg, pct: x.pct }); const k = acKeyOf(q, res, V); return k ? k.k : -1; }

/* questions written into the teacher's own bank (aiBankChapter, exAIDraft): repaired before they are kept, the outcome kept with
   the question as q.ack { s: ok | bad, m: sentence, f: { label, q }, n: sums, r: 1 the second reading agreed } */
/* the choice is also kept by its words: the letters change when a set is mixed */
function acFixKept(q, f) { const k = JSON.parse(JSON.stringify(f)); if (k.q.a != null && !k.q.c) k.t = acFlat(q.c[k.q.a]); return k; }
async function acKeep(qs) {
  for (const q of qs) {
    const o = await acRun(acQG(q, { n: 4 })); if (Object.keys(o.q).length) Object.assign(q, o.q);
    const b = o.bad[0]; q.ack = { s: b ? 'bad' : 'ok', n: o.steps, at: Date.now() }; { const g = o.did.filter((x) => x !== 'tidy').length; if (g) q.ack.g = g; } if (b) { q.ack.m = acPlain(b.msg); q.ack.t0 = b.k; if (b.fix) q.ack.f = acFixKept(q, b.fix); } if (o.settled) q.ack.d = 1; if (!o.ask) q.ack.x = 1;
    if (o.doubt) q.ack.k = acDoubt(q);
  }
  return qs;
}
/* then, with the questions already on the screen, the second reading. opt.save(q, change) keeps a change (the bank when left out),
   opt.line the quiet line (the one above the bank when left out) */
async function acLater(qs, opt) {
  opt = opt || {}; const list = qs.filter((q) => q.ack && q.ack.s === 'ok' && !q.ack.d && !q.ack.x && !q.ack.r && acAsks(q)), save = opt.save || acSaveOwn;
  const b = { steps: qs.reduce((n, q) => n + ((q.ack && q.ack.n) || 0), 0), bad: qs.filter((q) => q.ack && q.ack.s === 'bad').length, fixed: qs.filter((q) => q.ack && q.ack.g).length, run: false, asked: 0, agree: 0, line: opt.line || null }; if (!opt.line) AC.bank = b;
  const draw = () => acBankLine(b); draw();
  if (!list.length || !acMay()) return b; const ctl = new AbortController(); AC.ctl.add(ctl); b.run = true; b.stop = () => { ctl.abort(); b.run = false; draw(); }; draw();
  const got = await acSecond(list, ctl); AC.ctl.delete(ctl); if (ctl.signal.aborted) return b; await acQuiet(); b.run = false;
  for (const q of list) {
    const v = got.get(q); if (!v) continue; b.asked++; const j = acJudge(q, v, { doubt: q.ack.k != null, dk: q.ack.k });
    if (!j) { b.agree++; q.ack = Object.assign({}, q.ack, { r: 1 }); save(q, { ack: q.ack }); continue; }
    b.bad++; q.ack = { s: 'bad', n: q.ack.n, at: Date.now(), m: acPlain(j.msg), t0: j.k }; if (j.fix) q.ack.f = acFixKept(q, j.fix); save(q, { ack: q.ack });
  }
  draw(); return b;
}
function acSaveOwn(q, ch) {
  const o = EX.own.find((x) => x.id === q.id); if (o && o !== q) Object.assign(o, ch);
  Promise.resolve(S.store.update('exq/' + q.id, ch)).catch(() => {}); acRemark(o || q);
  /* a question found wrong is not left ticked for use */
  if (ch.ack && ch.ack.s === 'bad') for (const r of document.querySelectorAll('[data-ac="' + q.id + '"] input[type=checkbox]')) if (r.checked) r.click();
}
function acRemark(q) { for (const r of document.querySelectorAll('[data-ac="' + q.id + '"]')) acRow(q, r, r.__ac); }
/* the mark in a row of the bank (brsRow) or of a set being built. opt = { veil() true while the answer is hidden, save(q, change), redo() } */
function acRow(q, row, opt) {
  opt = opt || {}; const id = q.oid || q.id, k = q.ack; row.dataset.ac = id; row.__ac = opt; if (!k || k.s !== 'bad') { acClear(row); return; }
  const src = () => (opt.save ? q : EX.own.find((x) => x.id === id) || q), keep = opt.save || ((o, ch) => { Promise.resolve(S.store.update('exq/' + id, ch)).catch(() => {}); });
  const set = (ch) => { const o = src(); ch.ack = { s: 'ok', n: k.n, t: 1, at: Date.now() }; Object.assign(o, ch); q.ack = ch.ack; keep(o, ch); acClear(row); if (opt.redo) opt.redo(); else exRender(); };
  acVeil(row, { k: k.t0 || 'key' }, opt.veil ? opt.veil() : true, () => acNote(row, k.m || 'ต้องดูก่อนใช้', k.f ? { label: k.f.label, run: () => { const f = JSON.parse(JSON.stringify(k.f.q)); if (k.f.t && f.a != null && !f.c) { const i = (src().c || []).map(acFlat).indexOf(k.f.t); if (i >= 0) f.a = i; } set(f); } } : { label: 'ตรวจแล้ว ใช้ได้', run: () => set({}) }));
}
/* the quiet line above the bank: acBankLine() puts it in host (exRenderBrowse), acBankLine(state) draws it */
function acBankHost(host) { const d = document.createElement('div'); d.style.flex = '1 1 100%'; d.hidden = true; host.appendChild(d); AC.line = d; if (AC.bank) acBankLine(AC.bank); }
function acBankLine(b) {
  if (b === AC.bank) b.line = AC.line; if (!b.line || !b.line.isConnected) return; b.line.hidden = false; const base = acSum(b.steps, b.fixed || 0, b.bad, true);
  acLine(b.line, b.run ? base + ' กำลังให้ AI อีกรอบลองทำโดยไม่เห็นเฉลย' : b.asked ? base + ' AI อีกรอบลองทำโดยไม่เห็นเฉลย ตอบตรงกัน ' + b.agree + ' จาก ' + b.asked + ' ข้อ' : base + ' วิธีคิดและเนื้อหายังต้องอ่านเอง', b.run ? b.stop : null);
}
/* questions that go straight into a set and on the page (qmMake): the ones the device finds wrong are left out before
   anything is placed; the second reading comes after and only says so, because the page is not changed behind anyone's back */
async function acSift(qs) { await acKeep(qs); const good = qs.filter((q) => q.ack.s === 'ok'); return good.length ? good : qs; }
async function acSetLater(qs, set) {
  const ai = qs.filter((q) => q.src === 'ai' && q.ack && q.ack.s === 'ok' && !q.ack.d && !q.ack.x && acAsks(q)); if (!ai.length || !acMay()) return;
  const ctl = new AbortController(); AC.ctl.add(ctl); const got = await acSecond(ai, ctl); AC.ctl.delete(ctl); await acQuiet(); const no = [];
  for (const q of ai) {
    const v = got.get(q), j = v && acJudge(q, v, { doubt: q.ack.k != null, dk: q.ack.k }); if (!j) continue; no.push(qs.indexOf(q) + 1);
    const k = { s: 'bad', n: q.ack.n, at: Date.now(), m: acPlain(j.msg), t0: j.k }; if (j.fix) k.f = acFixKept(q, j.fix); q.ack = k;
    const s = set && acSetKeep(set.id, q.id, { ack: k }); if (s) acRemark(s);
  }
  if (no.length) toast('ข้อ ' + no.join(', ') + ' ในชุดนี้ AI อีกรอบได้คำตอบไม่ตรงกับเฉลย ทำเครื่องหมายไว้ในชุดโจทย์แล้ว', 7000);
}
/* a change to one question of a saved set, also when that set is open for editing (its own save then writes it) */
function acSetKeep(id, qid, ch) {
  const on = (st) => { const x = st && st.id === id && st.qs.find((y) => y.id === qid); if (x) { Object.assign(x, ch); for (const f in ch) if (ch[f] === undefined) delete x[f]; } return x || null; };
  const st = setById(id), a = on(st), e = on(EX.editSet); if (e) setSaveLater(EX.editSet); else if (a) Promise.resolve(S.store.update('exs/' + id, { qs: JSON.parse(JSON.stringify(setData(st))).qs })).catch(() => {}); return a || e;
}
/* the mark on a question of a set: in the tray and in the set editor, there until someone puts it right or says it is fine */
function acSetRow(st, q, row, open) {
  acRow(q, row, { veil: () => !open, save: (o, ch) => { acSetKeep(st.id, q.id, ch); if (ch.a != null && TRAY.placed[st.id] && TRAY.placed[st.id][q.id]) toast('แก้ในชุดนี้แล้ว ข้อที่วางไปก่อนหน้ายังเป็นแบบเดิม', 3200); }, redo: () => { if (!$('#qtray').hidden) renderTray(); if (EX.editSet && !$('#examSheet').hidden) exRender(); } });
}

/* a text on a card: gen is the check to run, line the quiet line, fix { label, run } the one button when something is wrong */
async function acText(gen, line, host, fix, more) {
  if (acViewer()) return null; const o = await acRun(gen), bad = Array.isArray(o) ? o : o.bad; await acQuiet(); if (!line || !line.isConnected) return o;
  acLine(line, acSum(o.steps || 0, 0, bad.length, false) + (bad.length ? '' : more || ' วิธีคิดและเนื้อหายังต้องอ่านเอง'));
  if (bad.length) acNote(host, bad[0].msg + (bad.length > 1 ? ' และมีอีก ' + (bad.length - 1) + ' จุด' : ''), fix); else acClear(host);
  return o;
}
/* the 5-step solution on its card. The key of a question written by AI is also worked out once more by the second reading */
async function acSol(q, raw, line, host, again) {
  const o = await acText(acSolG(q, raw), line, host, again ? { label: 'เขียนใหม่', run: again } : null); if (!o || o.bad.length || !line.isConnected) return o;
  const made = /^(?:ai|assist)$/.test(q.src || ''); if (!(made || o.note) || !acMay() || !acAsks(q) || acNow(q).settled) return o;
  const ctl = new AbortController(), base = line.textContent; AC.ctl.add(ctl); const got = await acSecond([q], ctl); AC.ctl.delete(ctl); await acQuiet(); const v = got.get(q); if (!v || !line.isConnected) return o;
  const j = acJudge(q, v, null); if (j) acNote(host, j.msg, again ? { label: 'เขียนใหม่', run: again } : null); else acLine(line, base.replace(' วิธีคิดและเนื้อหายังต้องอ่านเอง', '') + ' AI อีกรอบลองทำโดยไม่เห็นเฉลยได้คำตอบตรงกัน');
  return o;
}
/* a proof cannot be worked out by the device: its form is checked here, and the second reading looks for the first step that does not follow */
async function acProofCard(p, line, host, again) {
  const g = (function* () { yield 1; const t = [p.given].concat(p.steps.map((s) => s.s)).join('\n'); const i = acTG(t, { keep: true, cut: false }); let o; for (;;) { const r = i.next(); if (r.done) { o = r.value; break; } yield 1; } o.bad = acProof(p).concat(o.bad.filter((b) => b.k !== 'tex')); return o; })();
  const o = await acText(g, line, host, again ? { label: 'พิสูจน์ใหม่', run: again } : null, ' เหตุผลแต่ละขั้นยังต้องอ่านเอง'); if (!o || o.bad.length || !acMay()) return o;
  const txt = 'Given: ' + p.given + '\nTo prove: ' + p.prove + '\n' + p.steps.map((s, i) => (i + 1) + ') ' + s.s + ' || ' + s.r).join('\n'), h = 'p' + acHash(txt), m = acMem();
  if (!m[h]) {
    const ctl = new AbortController(); AC.ctl.add(ctl); const base = line.textContent; acLine(line, base + ' กำลังให้ AI อีกรอบอ่านทีละขั้น', () => { ctl.abort(); acLine(line, base); });
    try { const r = await AI.run('gen', 'Check this two-column geometry proof step by step as a strict examiner. A step is wrong when its statement does not follow from the given facts and the earlier steps by the reason written beside it.\n' + txt + '\nReply with one line only: OK when every step follows, otherwise the number of the first wrong step | one short Thai sentence saying why.', { cache: false, noCtx: true, noNotation: true, lang: 'th', maxTokens: 500, signal: ctl.signal }); const l = String(r.text || '').trim(), g2 = /^\W*(\d+)\s*\|\s*(.+)/m.exec(l); if (g2 && +g2[1] >= 1 && +g2[1] <= p.steps.length) acKeepMem(h, { s: +g2[1], m: g2[2].slice(0, 160) }); else if (/^\W*OK\b/i.test(l)) acKeepMem(h, { ok: 1 }); } catch (e) { /* silent */ }
    AC.ctl.delete(ctl); if (ctl.signal.aborted) return o; if (line.isConnected) acLine(line, base);
  }
  await acQuiet(); const v = m[h]; if (!v || !line.isConnected) return o;
  if (v.ok) acLine(line, 'แอปตรวจรูปแบบแล้ว AI อีกรอบอ่านทีละขั้นแล้วไม่พบขั้นที่ผิด'); else acNote(host, 'AI อีกรอบเห็นว่าขั้นที่ ' + v.s + ' ยังไม่ถูก ' + v.m, again ? { label: 'พิสูจน์ใหม่', run: again } : null);
  return o;
}
/* the slides: marks kept on the deck, shown above the slide they belong to (showDeck calls acDeckMark) */
async function acDeck(deck, src) { if (acViewer()) return; const l = await acRun(acDeckG(deck, src)); await acQuiet(); deck.ack = l; acDeckMark(deck); }
function acDeckMark(deck) {
  const w = document.getElementById('dkWrap'); if (!w || !w.parentNode) return; let d = document.getElementById('acDeck'); if (!d) { d = document.createElement('div'); d.id = 'acDeck'; w.parentNode.insertBefore(d, w); }
  acClear(d); if (acViewer() || acLearner() || document.fullscreenElement) return; const l = (deck.ack || []).filter((x) => x.i === DK.i); if (!l.length) return;
  acNote(d, l[0].msg + (l.length > 1 ? ' และมีอีก ' + (l.length - 1) + ' จุด' : ''), { label: 'แก้ข้อความ', run: () => { if (!DK.edit) document.getElementById('dkEdit').click(); } });
}
function acStop() { for (const c of AC.ctl) c.abort(); AC.ctl.clear(); }
if (typeof requestAnimationFrame === 'function') setTimeout(() => acRun((function* () { return null; })()), 0);

