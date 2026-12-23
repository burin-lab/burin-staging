/* BURIN part: recipe (loaded when first used) */
/* Pictures from a recipe (task 3.7, the part m/recipe.js, switched off with "recipe" in flags.json).
   A picture is a short recipe (JSON, a few KB at most): parts made of a few general shapes (ball, rounded box,
   cylinder, cone, ring, tube along points, a profile turned round an axis, an outline pushed into depth, joined
   smoothly or carved out of each other), each with a place, a turn, a material and a colour, the sky, the camera,
   and labels pinned to parts. A small ray marcher in WebGL 1 draws it on this device. ONE shader draws every recipe:
   the recipe goes to it as numbers (a small texture and two lists), so the program is compiled once a session, off
   the main thread where the browser can, and a new picture costs no compile. While it turns the picture is one ray
   a pixel, smaller when the device is slow. When it stops the sharp still comes in strips, then the same shader
   path-traces it sample by sample (a lamp with a size, light bouncing between things, glass and liquid that bend
   and tint the light, grain on wood, stone, cloth and skin) and the average goes through a film curve.
   A finger, pen or mouse turns it; the Thai labels follow their parts because the app knows where every part is.
   Only pictures on screen are drawn. No WebGL (or no highp in the fragment shader): a still in JavaScript (rcCpu).
   rcCheck(text or object) gives { r, warn } or { err }; rcView(host, recipe) makes a picture that turns;
   rcPrompt(words), what the AI is asked, is in rcdemo.js. */
const RC_V = 1;
const RC_SHAPES = { ball: 1, box: 1, cyl: 1, cone: 1, torus: 1, tube: 1, lathe: 1, slab: 1 };
const RC_MATS = ['matte', 'gloss', 'metal', 'glass', 'liquid', 'skin', 'cloth', 'wood', 'stone', 'glow'];
const RC_SEE = { glass: 1, liquid: 1 };
const RC_MAXP = 40, RC_MAXL = 12, RC_MAXB = 16000;
/* the sky: [top, horizon, ground, light colour, light direction, the light around, floor, the sky's light in the still, the lamp's size, how much the floor darkens away from the scene] */
const RC_SKY = {
  studio: ['#bcc4d0', '#e3e6ec', '#8d8f96', [1.55, 1.5, 1.42], [0.55, 0.8, 0.45], 0.62, '#e6e2dc', 0.72, 0.14, 0.4],
  day: ['#4f8fe0', '#cfe3f7', '#7d7a6e', [1.7, 1.6, 1.45], [0.5, 0.75, 0.35], 0.55, '#cbbf9e', 0.9, 0.05],
  dusk: ['#3c3d6e', '#f0a060', '#4a3a36', [1.7, 1.15, 0.8], [-0.6, 0.35, 0.55], 0.45, '#6e5a4a', 1, 0.07],
  night: ['#0d1424', '#2a3550', '#15161a', [0.75, 0.85, 1.15], [0.4, 0.7, 0.3], 0.35, '#2b2e36', 2.5, 0.12, 0.3]
};
const RC_SYMS = /[\u2190-\u21ff\u27f0-\u27ff\u2900-\u297f\u2b00-\u2bff\u2600-\u27bf\ufe0f\u200b]|[\ud83c-\ud83e][\udc00-\udfff]/g;
const RC = { gl: null, cv: null, lost: false, views: [], raf: 0, scale: 0.5, last: 0, io: null, ro: null, cache: new Map(), noGL: false, P: null, Q: null, acc: null, cur: null, own: null, ptpx: 50000, stpx: 60000, gpu: '', spp: 96, sec: 20 };

/* ----- the recipe ----- */
function rcN(x, lo, hi, d) { x = typeof x === 'string' ? parseFloat(x) : x; return typeof x === 'number' && isFinite(x) ? Math.round(Math.min(hi, Math.max(lo, x)) * 1000) / 1000 : d; }
function rcVec(a, n, lo, hi, d) { const o = []; for (let i = 0; i < n; i++) o.push(rcN(Array.isArray(a) ? a[i] : null, lo, hi, d[i])); return o; }
function rcCol(c) {
  if (typeof c !== 'string') return null; c = c.trim();
  let m = /^#?([0-9a-f]{6})$/i.exec(c); if (m) return '#' + m[1].toLowerCase();
  m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c); return m ? ('#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toLowerCase() : null;
}
function rcText(t, n) { return String(t == null ? '' : t).replace(/[\u0000-\u001f<>]/g, '').replace(RC_SYMS, '').replace(/\s+/g, ' ').trim().slice(0, n); }
function rcPts(a, n0, n1, dim, lo, hi) {
  if (!Array.isArray(a)) return null; const o = [];
  for (const q of a.slice(0, n1)) { if (!Array.isArray(q)) continue; o.push(rcVec(q, dim, lo, hi, dim === 3 ? [0, 0, 0] : [0, 0])); }
  return o.length >= n0 ? o : null;
}
function rcCheck(src) {
  let o = src; const warn = [];
  if (typeof o === 'string') {
    if (o.length > RC_MAXB) return { err: 'สูตรยาวเกินไป' };
    const a = o.indexOf('{'), b = o.lastIndexOf('}');
    if (a < 0 || b < a) return { err: 'ไม่พบสูตรภาพในคำตอบ' };
    try { o = JSON.parse(o.slice(a, b + 1)); } catch (e) { return { err: 'อ่านสูตรภาพไม่ได้' }; }
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { err: 'ไม่พบสูตรภาพในคำตอบ' };
  const r = { v: RC_V, t: rcText(o.t, 60), sky: RC_SKY[o.sky] ? o.sky : 'studio', p: [], l: [] };
  if (o.floor === 0 || o.floor === false || o.floor === 'none') r.floor = 0; else if (rcCol(o.floor)) r.floor = rcCol(o.floor);
  if (Array.isArray(o.cam)) r.cam = [rcN(o.cam[0], -360, 360, 30), rcN(o.cam[1], -10, 85, 18), rcN(o.cam[2], 0, 80, 0)];
  const ids = {}, list = Array.isArray(o.p) ? o.p : [];
  if (list.length > RC_MAXP) warn.push('ชิ้นส่วนเกิน ' + RC_MAXP + ' ชิ้น ใช้เฉพาะ ' + RC_MAXP + ' ชิ้นแรก');
  for (const q of list.slice(0, RC_MAXP)) {
    if (!q || !RC_SHAPES[q.s]) { warn.push('ข้ามรูปทรงที่ไม่รู้จัก ' + rcText(q && q.s, 12)); continue; }
    const p = { s: q.s };
    const id = typeof q.id === 'string' ? q.id.replace(/[^\w-]/g, '').slice(0, 24) : '';
    if (id && !ids[id]) { p.id = id; ids[id] = 1; }
    p.at = rcVec(q.at, 3, -20, 20, [0, 0, 0]);
    if (Array.isArray(q.rot) && q.rot.some((x) => rcN(x, -360, 360, 0))) p.rot = rcVec(q.rot, 3, -360, 360, [0, 0, 0]);
    p.m = RC_MATS.indexOf(q.m) >= 0 ? q.m : 'matte';
    const c = rcCol(q.c); if (c) p.c = c;
    let ok = true;
    if (q.s === 'ball') { p.r = Array.isArray(q.r) ? rcVec(q.r, 3, 0.01, 20, [0.5, 0.5, 0.5]) : rcN(q.r, 0.01, 20, 0.5); }
    else if (q.s === 'box') { p.size = rcVec(q.size, 3, 0.01, 40, [1, 1, 1]); const rd = rcN(q.rd, 0, 5, 0); if (rd) p.rd = Math.min(rd, Math.min.apply(null, p.size) / 2); }
    else if (q.s === 'cyl') { p.r = rcN(q.r, 0.005, 20, 0.5); p.h = rcN(q.h, 0.005, 40, 1); const rd = rcN(q.rd, 0, 5, 0); if (rd) p.rd = Math.min(rd, p.r, p.h / 2); }
    else if (q.s === 'cone') { p.r = rcN(q.r, 0, 20, 0.5); p.r2 = rcN(q.r2, 0, 20, 0); p.h = rcN(q.h, 0.005, 40, 1); if (!p.r && !p.r2) p.r = 0.01; }
    else if (q.s === 'torus') { p.R = rcN(q.R, 0.01, 20, 1); p.r = rcN(q.r, 0.003, 10, 0.2); }
    else if (q.s === 'tube') { p.pts = rcPts(q.pts, 2, 8, 3, -20, 20); p.r = rcN(q.r, 0.003, 10, 0.1); const r2 = rcN(q.r2, 0.003, 10, p.r); if (r2 !== p.r) p.r2 = r2; ok = !!p.pts; }
    else if (q.s === 'lathe') { p.pts = rcPts(q.pts, 2, 12, 2, -20, 20); if (p.pts) p.pts.forEach((v) => { v[0] = Math.max(0, v[0]); }); const th = rcN(q.th, 0, 2, 0); if (th) p.th = th; ok = !!p.pts; }
    else if (q.s === 'slab') { p.pts = rcPts(q.pts, 3, 12, 2, -20, 20); p.d = rcN(q.d, 0.005, 20, 0.2); const rd = rcN(q.rd, 0, 2, 0); if (rd) p.rd = Math.min(rd, p.d / 2); ok = !!p.pts; }
    if (!ok) { warn.push('ข้ามชิ้นที่จุดไม่ครบ ' + (p.id || q.s)); continue; }
    if (r.p.length) { if (q.cut) p.cut = 1; const k = rcN(q.k, 0, 2, 0); if (k) p.k = k; }
    r.p.push(p);
  }
  if (!r.p.length) return { err: 'สูตรไม่มีชิ้นส่วนที่วาดได้' };
  const ls = Array.isArray(o.l) ? o.l : [];
  for (const q of ls) {
    if (r.l.length >= RC_MAXL) { warn.push('ป้ายเกิน ' + RC_MAXL + ' ป้าย'); break; }
    const t = rcText(q && q.t, 40); if (!t) continue;
    const L = { t };
    if (q.on && ids[q.on]) L.on = String(q.on); else if (Array.isArray(q.at)) L.at = rcVec(q.at, 3, -20, 20, [0, 0, 0]); else { warn.push('ป้าย ' + t + ' ไม่บอกว่าชี้ที่ไหน'); continue; }
    if (q.side === 'l' || q.side === 'r') L.side = q.side;
    r.l.push(L);
  }
  return { r, warn };
}
function rcSize(r) { return new Blob([JSON.stringify(r)]).size; }
function rcKey(r) { const s = JSON.stringify(r); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + s.length; }


/* ----- geometry the shader and the JavaScript both use ----- */
function rcRot(rot) {
  if (!rot) return null;
  const [a, b, c] = rot.map((x) => x * Math.PI / 180), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  /* R = Rz * Ry * Rx; the part's own space is R^T (p - at) */
  const R = [[cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa], [sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa], [-sb, cb * sa, cb * ca]];
  return [[R[0][0], R[1][0], R[2][0]], [R[0][1], R[1][1], R[2][1]], [R[0][2], R[1][2], R[2][2]]];
}
function rcMul(M, v) { return [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]]; }
function rcTr(M) { return [[M[0][0], M[1][0], M[2][0]], [M[0][1], M[1][1], M[2][1]], [M[0][2], M[1][2], M[2][2]]]; }
/* how far a part reaches from its place, and the middle of what it shows (for its label) */
function rcReach(p) {
  const L = (a) => Math.hypot.apply(null, a);
  if (p.s === 'ball') return Array.isArray(p.r) ? Math.max.apply(null, p.r) : p.r;
  if (p.s === 'box') return L(p.size) / 2;
  if (p.s === 'cyl') return Math.hypot(p.r, p.h / 2);
  if (p.s === 'cone') return Math.hypot(Math.max(p.r, p.r2), p.h / 2);
  if (p.s === 'torus') return p.R + p.r;
  if (p.s === 'tube') return Math.max.apply(null, p.pts.map(L)) + Math.max(p.r, p.r2 || p.r);
  if (p.s === 'lathe') return Math.max.apply(null, p.pts.map(L)) + (p.th || 0);
  return Math.max.apply(null, p.pts.map(L)) + p.d / 2 + 0.01;
}
function rcMid(p) {
  let c = [0, 0, 0];
  if (p.s === 'lathe') { const ys = p.pts.map((v) => v[1]); c = [0, (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2, 0]; }
  else if (p.s === 'tube') c = p.pts[Math.floor((p.pts.length - 1) / 2)].slice();
  else if (p.s === 'slab') { const n = p.pts.length; c = [p.pts.reduce((s, v) => s + v[0], 0) / n, p.pts.reduce((s, v) => s + v[1], 0) / n, 0]; }
  const R = rcRot(p.rot); if (R) c = rcMul(rcTr(R), c);
  return [p.at[0] + c[0], p.at[1] + c[1], p.at[2] + c[2]];
}
/* the parts in groups: a part with k or cut joins the group of the part before it */
function rcGroups(r) {
  const G = [];
  r.p.forEach((p, i) => { if ((p.k || p.cut) && G.length) G[G.length - 1].push(i); else G.push([i]); });
  return G.map((g) => {
    const c = r.p[g[0]].at; let R = 0;
    g.forEach((i) => { const p = r.p[i]; if (!p.cut) R = Math.max(R, Math.hypot(p.at[0] - c[0], p.at[1] - c[1], p.at[2] - c[2]) + rcReach(p) + (p.k || 0)); });
    return { ids: g, c, R };
  });
}
/* the box a part fills in the scene (corners of its own box, turned) */
function rcAabb(p) {
  const P = p.pts, mm = (f, i) => f.apply(null, P.map((v) => v[i])), g = p.s === 'tube' ? Math.max(p.r, p.r2 || p.r) : p.th || 0, m = p.s === 'cone' ? Math.max(p.r, p.r2) : p.s === 'torus' ? p.R + p.r : p.r;
  let hi = p.s === 'ball' ? (Array.isArray(p.r) ? p.r : [m, m, m]) : p.s === 'box' ? p.size.map((x) => x / 2) : [m, p.s === 'torus' ? p.r : p.h / 2, m], lo = hi.map((x) => -x);
  if (p.s === 'lathe') { const w = mm(Math.max, 0) + g; lo = [-w, mm(Math.min, 1) - g, -w]; hi = [w, mm(Math.max, 1) + g, w]; }
  else if (P) { lo = [mm(Math.min, 0) - g, mm(Math.min, 1) - g, p.s === 'tube' ? mm(Math.min, 2) - g : -p.d / 2]; hi = [mm(Math.max, 0) + g, mm(Math.max, 1) + g, p.s === 'tube' ? mm(Math.max, 2) + g : p.d / 2]; }
  const R = rcRot(p.rot), T = R ? rcTr(R) : null, out = [];
  for (let i = 0; i < 8; i++) { let c = [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]; if (T) c = rcMul(T, c); out.push([c[0] + p.at[0], c[1] + p.at[1], c[2] + p.at[2]]); }
  return out;
}
function rcBounds(r) {
  /* the box of what shows: the camera aims at it and fits it, the rays are marched inside its sphere */
  const pts = []; let k = 0; r.p.forEach((p) => { if (!p.cut) pts.push.apply(pts, rcAabb(p)); k = Math.max(k, p.k || 0); });
  const a = [0, 1, 2].map((i) => Math.min.apply(null, pts.map((v) => v[i]))), b = [0, 1, 2].map((i) => Math.max.apply(null, pts.map((v) => v[i])));
  if (r.floor !== 0) a[1] = Math.max(a[1], 0);
  const corners = [], fc = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], fr = Math.max(0.3, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2);
  for (let i = 0; i < 8; i++) corners.push([i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]);
  return { c: fc, R: fr + k + 0.2, fc, corners, fr };
}
function rcLin(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.pow(x / 255, 2.2)); }
const RC_TINT = { matte: '#b9b2a6', gloss: '#e9e6e0', metal: '#c8ccd2', glass: '#eef6ff', liquid: '#7fb6f0', skin: '#e8a890', cloth: '#7d8fb0', wood: '#a0703f', stone: '#8f8a83', glow: '#ffb24a' };

/* ----- the recipe as numbers: a row of a small texture for each part, the groups in two short lists ----- */
const RC_TW = 20, RC_TY = ['ball', 'box', 'cyl', 'cone', 'torus', 'tube', 'lathe', 'slab'];
/* the turn R^T of rcRot as a quaternion: q' = q + 2 u x (u x q + w q) */
function rcQuat(rot) {
  const [a, b, c] = rot.map((x) => x * Math.PI / 360), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [-(cc * cb * sa - sc * sb * ca), -(cc * sb * ca + sc * cb * sa), -(sc * cb * ca - cc * sb * sa), cc * cb * ca + sc * sb * sa];
}
/* a tube's radius at each of its points: from r to r2 along its length */
function rcTubeR(p) {
  const r2 = p.r2 == null ? p.r : p.r2, P = p.pts, acc = [0]; let L = 0;
  for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); acc.push(L); }
  return acc.map((x) => p.r + (r2 - p.r) * (L ? x / L : 0));
}
function rcLathePts(p) { const a = p.pts; return p.th ? a : [[0, a[0][1]]].concat(a, [[0, a[a.length - 1][1]]]); }
/* row i: 0 place and a number for kind, turned, cut, points and blend, 1 turn, 2 sizes, 3 colour and material, 5.. its points */
function rcData(r) {
  const D = new Float32Array(RC_TW * RC_MAXP * 4), G = rcGroups(r), g = new Float32Array(160), h = new Float32Array(120);
  const put = (x, y, a) => { for (let i = 0; i < a.length; i++) D[(y * RC_TW + x) * 4 + i] = a[i]; };
  r.p.forEach((p, i) => {
    let B = [0, 0, 0, 0], pts = [];
    if (p.s === 'ball') B = Array.isArray(p.r) ? p.r : [p.r, p.r, p.r];
    else if (p.s === 'box') B = p.size.map((x) => x / 2).concat(p.rd || 0);
    else if (p.s === 'cyl') B = [p.r, p.h / 2, p.rd || 0];
    else if (p.s === 'cone') B = [p.h / 2, p.r, p.r2];
    else if (p.s === 'torus') B = [p.R, p.r];
    else if (p.s === 'tube') {
      const rr = rcTubeR(p); pts = p.pts.map((q, n) => q.concat(rr[n]));
    } else if (p.s === 'lathe') { B = [p.th || 0]; pts = rcLathePts(p); }
    else { B = [p.d / 2, p.rd || 0]; pts = p.pts; }
    put(0, i, p.at.concat(RC_TY.indexOf(p.s) + (p.rot ? 8 : 0) + (p.cut ? 16 : 0) + 32 * pts.length + 0.125 + (p.k || 0) / 4));
    if (p.rot) put(1, i, rcQuat(p.rot));
    put(2, i, B); put(3, i, rcLin(p.c || RC_TINT[p.m]).concat(RC_MATS.indexOf(p.m)));
    pts.forEach((q, n) => put(5 + n, i, q));
  });
  G.forEach((q, n) => { g.set(q.c.concat(q.R), n * 4); h.set([q.ids[0], q.ids.length, RC_SEE[r.p[q.ids[0]].m] ? 1 : 0], n * 3); });
  return { D, g, h, n: G.length };
}

/* ----- the one shader for every recipe (GLSL ES 1.00, highp) -----
   map() walks the groups (spheres in uniforms, read by the loop index) and reads the parts of a near group from the
   texture; it gives the nearest solid and the nearest see-through part apart, so a shadow passes through glass and
   takes its colour. uPT 0: the quick picture (one ray, a soft shadow, light around from the sky). uPT 1: one sample
   of the path tracer (a random point of the lamp, the next ray by the surface). */
const RC_TONE = `uniform float uEx;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 tone(vec3 c,vec2 q){q-=.5;c*=uEx*(1.-.4*dot(q,q));c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);return pow(c,vec3(.4545))+(h1(gl_FragCoord.xy)-.5)/255.;}
`;
const RC_FS = `uniform sampler2D uD;uniform mat3 uCam;uniform int uNG;
uniform vec4 uG[40],uB,uFc;uniform vec3 uH[40],uRo,uTop,uHor,uGrd,uLC,uLD,uLB;
uniform vec2 uDs,uRes,uOff;uniform float uFl,uPT,uSd,uAmb,uSk,uFar,uFog,uTn,uLs,uPl;
float sd;
float rn(){sd+=1.;return fract(h1(gl_FragCoord.xy+sd*vec2(3.7,9.1))+uSd*(mod(sd,2.)<.5?.569840291:.7548776662));}
vec3 rs(){float z=rn()*2.-1.,a=rn()*6.2832,r=sqrt(1.-z*z);return vec3(r*cos(a),r*sin(a),z);}
#ifdef PK
#define P(c) (dot(TX(uD,(vec2(x*4.+c,y)+.5)*uDs).rgb,vec3(1020.,3.984375,.015564))-512.)
vec4 F(float x,float y){return vec4(P(0.),P(1.),P(2.),P(3.));}
#else
vec4 F(float x,float y){return TX(uD,(vec2(x,y)+.5)*uDs);}
#endif
float poly(vec2 w,float y,float n,float op){
 float d=1e9,s=1.;vec2 vj=F(op>.5?5.:4.+n,y).xy;
 for(int i=0;i<14;i++){float fi=float(i)+op;if(fi>=n)break;vec2 vi=F(5.+fi,y).xy,e=vj-vi,u=w-vi,b=u-e*clamp(dot(u,e)/max(dot(e,e),1e-6),0.,1.);d=min(d,dot(b,b));
  bvec3 c=bvec3(w.y>=vi.y,w.y<vj.y,e.x*u.y>e.y*u.x);if(all(c)||all(not(c)))s=-s;vj=vi;}
 return sqrt(d)*(op>.5?1.:s);}
vec4 map(vec3 p){
 vec4 res=vec4(1e5,0.,1e5,0.);
 for(int gi=0;gi<40;gi++){
  if(gi>=uNG)break;
  vec4 G=uG[gi];vec3 H=uH[gi];float bd=length(p-G.xyz)-G.w,cur=H.z>.5?res.z:res.x,g=bd,gm=H.z>.5?res.w:res.y;
  if(bd>=cur)continue;
  if(bd<.3){
   for(int j=0;j<40;j++){
    if(float(j)>=H.y)break;
    float y=H.x+float(j),d;vec4 A=F(0.,y),B=F(2.,y);
    float k=fract(A.w)*4.-.5,ty=floor(A.w),np=floor(ty/32.);ty-=np*32.;float ct=floor(ty/16.);ty-=ct*16.;float rt=floor(ty/8.);ty-=rt*8.;
    vec3 q=p-A.xyz;
    if(rt>.5){vec4 Q=F(1.,y);q+=2.*cross(Q.xyz,cross(Q.xyz,q)+Q.w*q);}
    if(ty<.5){float k0=length(q/B.xyz),k1=length(q/(B.xyz*B.xyz));d=k0*(k0-1.)/max(k1,1e-5);}
    else if(ty<1.5){vec3 w=abs(q)-B.xyz+B.w;d=length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-B.w;}
    else if(ty<2.5){vec2 w=vec2(length(q.xz)-B.x+B.z,abs(q.y)-B.y+B.z);d=min(max(w.x,w.y),0.)+length(max(w,0.))-B.z;}
    else if(ty<3.5){vec2 w=vec2(length(q.xz),q.y),k1=vec2(B.z,B.x),k2=vec2(B.z-B.y,2.*B.x),ca=vec2(w.x-min(w.x,w.y<0.?B.y:B.z),abs(w.y)-B.x),cb=w-k1+k2*clamp(dot(k1-w,k2)/dot(k2,k2),0.,1.);d=(cb.x<0.&&ca.y<0.?-1.:1.)*sqrt(min(dot(ca,ca),dot(cb,cb)));}
    else if(ty<4.5)d=length(vec2(length(q.xz)-B.x,q.y))-B.y;
    else if(ty<5.5){d=1e5;vec4 a=F(5.,y);for(int i=1;i<8;i++){if(float(i)>=np)break;vec4 b=F(5.+float(i),y);vec3 pa=q-a.xyz,ba=b.xyz-a.xyz;float t=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.);d=min(d,length(pa-ba*t)-mix(a.w,b.w,t));a=b;}}
    else{bool la=ty<6.5;float pd=poly(la?vec2(length(q.xz),q.y):q.xy,y,np,la&&B.x>0.?1.:0.);
     if(la)d=pd-B.x*.5;else{vec2 w=vec2(pd+B.y,abs(q.z)-B.x+B.y);d=min(max(w.x,w.y),0.)+length(max(w,0.))-B.y;}}
    if(j==0){g=d;gm=y+1.;}
    else{float t;
     if(ct>.5){if(k>0.){t=clamp(.5-.5*(g+d)/k,0.,1.);g=mix(g,-d,t)+k*t*(1.-t);}else g=max(g,-d);}
     else if(k>0.){t=clamp(.5+.5*(d-g)/k,0.,1.);if(d<g)gm=y+1.;g=mix(d,g,t)-k*t*(1.-t);}
     else if(d<g){g=d;gm=y+1.;}}
   }
  }
  if(g<cur){if(H.z>.5)res.zw=vec2(g,gm);else res.xy=vec2(g,gm);}
 }
 return res;}
float hit(vec3 ro,vec3 rd,float sg,out float m){
 float tf=1e5;m=-1.;
 if(uFc.w>.5&&sg>0.&&rd.y<-1e-4&&ro.y>0.){float q=-ro.y/rd.y;if(q<uFar){tf=q;m=0.;}}
 vec3 oc=ro-uB.xyz;float b=dot(oc,rd),h=b*b-dot(oc,oc)+uB.w*uB.w;
 if(h>0.){h=sqrt(h);float t=max(-b-h,0.),te=min(-b+h,tf);
  for(int i=0;i<90;i++){if(t>te)break;vec4 r=map(ro+rd*t);float d=sg*min(r.x,r.z);if(d<.0004+.0004*t){m=r.x<r.z?r.y:r.w;tf=t;break;}t+=d*.9;}}
 return tf;}
vec3 nor(vec3 p,float m,float wa,out float ao){
 vec3 n=vec3(0.,m>.5?0.:1.,0.);float o=0.,s=1.;
 for(int i=0;i<8;i++){
  if(i<4&&m<.5)continue;
  if(i==4){if(m>.5)n=normalize(n);if(wa<.5)break;}
  vec3 e=i==0?vec3(1.,-1.,-1.):i==1?vec3(-1.,-1.,1.):i==2?vec3(-1.,1.,-1.):vec3(1.);float hh=.02+.12*float(i-4);
  vec4 r=map(i<4?p+e*.0009:p+n*hh);float d=min(r.x,r.z);
  if(i<4)n+=e*d;else{o+=(hh-d)*s;s*=.7;}}
 ao=clamp(1.-2.4*o,0.,1.);return n;}
vec3 shadow(vec3 ro,vec3 rd){
 vec3 oc=ro-uB.xyz;float b=dot(oc,rd),h=b*b-dot(oc,oc)+uB.w*uB.w,r=1.,th=0.,id=0.;
 if(h>0.){float te=-b+sqrt(h),t=.02;
  for(int i=0;i<32;i++){if(t>te||r<.004)break;vec4 q=map(ro+rd*t);
   if(uPT>.5){if(q.x<.002)r=0.;}else r=min(r,9.*q.x/t);
   float s=clamp(min(q.x,abs(q.z)+.03),.015,.5);if(q.z<0.){th+=s;id=q.w;}t+=s;}}
 vec3 c=vec3(clamp(r,0.,1.));
 if(id>.5){vec4 M=F(3.,id-1.);c*=.8*exp(-(1.1-M.rgb)*(M.w<3.5?1.5:2.2)*th);}
 return c;}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec3 n3(vec3 x){vec3 i=floor(x),f=fract(x),r=vec3(0.);f=f*f*(3.-2.*f);
 for(int k=0;k<8;k++){vec3 o=vec3(mod(float(k),2.),mod(floor(float(k)/2.),2.),floor(float(k)/4.)),w=mix(1.-f,f,o);r+=h3(i+o)*w.x*w.y*w.z;}return r;}
vec3 env(vec3 d,float sp){
 vec3 c=mix(uHor,uTop,pow(uFc.w<.5?abs(d.y):max(d.y,0.),.6));
 if(sp>.5)c+=uLC*(.35*pow(clamp(dot(d,uLD),0.,1.),48.)+.55*smoothstep(.9,.97,dot(d,uLB)));
 return c;}
void main(){
 sd=0.;vec2 fc=gl_FragCoord.xy-uOff,jt=fc;if(uPT>.5)jt+=vec2(rn(),rn())-.5;
 vec3 rd=normalize(uCam*vec3((2.*jt-uRes)/uRes.y,uFl)),ro=uRo,col=vec3(0.),thr=vec3(1.),ab=vec3(0.);
 vec3 lu=normalize(cross(uLD,vec3(0.,1.,0.))),lv=cross(lu,uLD);float sg=1.,sp=1.,nd=0.;
 for(int b=0;b<10;b++){
  if(b==9||(uPT<.5&&b==7)){col+=thr*env(rd,0.)*.6;break;}
  float m,ao,t=hit(ro,rd,sg,m);
  if(m<0.){col+=thr*env(rd,sp)*(sp>.5?1.:uSk);break;}
  vec3 p=ro+rd*t;if(sg<0.)thr*=exp(-ab*t);
  vec3 a=uFc.rgb;float k=10.;
  if(m>.5){vec4 M=F(3.,m-1.);a=M.rgb;k=M.w;}
  vec3 n=nor(p,m,uPT>.5||(k>2.5&&k<4.5)||(k>8.5&&k<9.5)?0.:1.,ao);
  if(m<.5){vec2 w=p.xz-uB.xz;a*=1.-uPl*(1.-exp(-dot(w,w)/(uB.w*uB.w*5.)));float fg=1.-exp(-uFog*t*t);col+=thr*fg*uHor*(sp>.5?1.:uSk);thr*=1.-fg;}
  if(k>8.5&&k<9.5){col+=thr*a*(sp>.5?1.8:4.5);break;}
  if(k>2.5&&k<4.5){
   vec3 nn=sg>0.?n:-n;float io=k<3.5?1.5:1.33,fz=.04+.96*pow(1.-clamp(dot(-rd,nn),0.,1.),5.);
   vec3 rr=refract(rd,nn,sg>0.?1./io:io);bool ti=dot(rr,rr)<.001;
   if(sg>0.)col+=thr*(fz*env(reflect(rd,nn),1.)+uLC*pow(clamp(dot(nn,normalize(uLD-rd)),0.,1.),90.)*.8);
   if(ti){rd=reflect(rd,nn);ro=p+nn*.012;}
   else{thr*=1.-fz;rd=rr;ro=p-nn*.012;sg=-sg;ab=(1.-a)*(k<3.5?.5:1.3);}
   sp=1.;continue;}
  /* the grain of the surface: matte, skin, cloth, wood, stone */
  if(k<.5||(k>4.5&&k<8.5)){
   vec3 z=vec3(0.),pp=p*(k>6.5&&k<7.5?vec3(2.5,19.,2.5):vec3(k<.5?50.:k<5.5?24.:k<6.5?70.:4.5));float w=.65;
   for(int o=0;o<2;o++){z+=w*n3(pp);pp=pp*3.1+z*3.;w=.35;}
   a*=1.+(k<.5?.03:k<5.5?.12:k<6.5?.16:k<7.5?.75:.8)*(z.x-.5);
   n=normalize(n+(k<.5?.025:k<5.5?.09:k<6.5?.16:k<7.5?.14:.26)*(z-.5));}
  float mt=k>1.5&&k<2.5?1.:0.,gl=(k>.5&&k<1.5)||k>9.5?1.:0.,fl=k>9.5?1.:0.,wr=k>4.5&&k<5.5?.45:0.;
  vec3 L=uLD;if(uPT>.5){float an=rn()*6.2832,q=sqrt(rn())*uLs;L=normalize(uLD+q*(cos(an)*lu+sin(an)*lv));}
  float df=clamp((dot(n,L)+wr)/(1.+wr),0.,1.),nh=clamp(dot(n,normalize(L-rd)),0.,1.),fr=pow(clamp(1.+dot(n,rd),0.,1.),5.);
  vec3 lit=df>.001?uLC*shadow(p+n*.012,L):vec3(0.);
  vec3 c=lit*(mt>.5?a*(pow(nh,45.)*1.6+df*.2):a*df+vec3(gl>.5?pow(nh,70.)*(.8-.7*fl):pow(nh,16.)*.035));
  if(wr>0.)c+=a*vec3(1.,.4,.3)*.2*(1.-df)*uLC*(uPT>.5?1.:ao);
  col+=thr*c;
  if(uPT<.5){
   vec3 e=env(reflect(rd,n),1.)*ao;
   col+=thr*(a*mix(uGrd*.9,uTop*.6+uHor*.5,.5+.5*n.y)*uAmb*ao*(1.-.85*mt)+(mt>.5?a*e*.85:gl>.5?e*(.04+.5*fr)*(1.-.7*fl):k>5.5&&k<6.5?a*fr*.7*ao:vec3(0.)));
   break;}
  float ps=mt>.5?1.:gl>.5?(.04+.96*fr)*(1.-.5*fl):0.;
  if(gl>fl&&ps<.25){col+=thr*ps*env(reflect(rd,n),1.);thr*=1.-ps;ps=0.;}
  if(rn()<ps){rd=normalize(reflect(rd,n)+(mt>.5?.16:fl>.5?.2:.05)*rs());if(dot(rd,n)<0.)rd=reflect(rd,n);if(mt>.5)thr*=a;sp=1.;}
  else{if(nd>1.5)break;nd+=1.;rd=normalize(n+rs()*.999);thr*=a*(k>5.5&&k<6.5?1.+.7*fr:1.);sp=0.;}
  ro=p+n*.006;
 }
 col=clamp(col,0.,16.);gl_FragColor=vec4(uTn>.5?tone(col,fc/uRes):col,1.);}
`;

/* ----- the one WebGL canvas and the one program every picture is drawn through ----- */
function rcGL() {
  if (RC.gl || RC.noGL) return RC.gl;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  let gl = null; try { gl = !window.__rcNoGL && (cv.getContext('webgl', { antialias: false, depth: false, stencil: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }) || cv.getContext('experimental-webgl')); } catch (e) { gl = null; }
  /* the ray marcher needs highp in the fragment shader and room for the two lists of groups */
  if (!gl || !gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision || gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) < 128) { RC.noGL = true; return null; }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); RC.gl = RC.P = RC.acc = RC.cur = RC.own = null; RC.lost = true; });
  cv.addEventListener('webglcontextrestored', () => { RC.lost = false; RC.views.forEach((v) => { v.need = 'low'; }); rcKick(); });
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  RC.fl = !window.__rcPack && gl.getExtension('OES_texture_float'); RC.par = gl.getExtension('KHR_parallel_shader_compile');
  try { const d = gl.getExtension('WEBGL_debug_renderer_info'); RC.gpu = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { RC.gpu = ''; }
  const tex = (t) => { gl.bindTexture(gl.TEXTURE_2D, t); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((f) => gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((f) => gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE)); return t; };
  RC.dt = tex(gl.createTexture()); gl.activeTexture(gl.TEXTURE1); RC.at = tex(gl.createTexture()); gl.activeTexture(gl.TEXTURE0);
  /* both programs start to compile now; with KHR_parallel_shader_compile nothing waits (rcReady asks each frame) */
  const lod = gl.getExtension('EXT_shader_texture_lod'), hp = 'precision highp float;\n';
  const mk = (src) => {
    const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram(), fs = sh(gl.FRAGMENT_SHADER, src); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, fs); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    return { pr, fs, u: {} };
  };
  RC.P = mk((lod ? '#extension GL_EXT_shader_texture_lod : enable\n#define TX(s,c) texture2DLodEXT(s,c,0.)\n' : '#define TX(s,c) texture2D(s,c)\n') + (RC.fl ? '' : '#define PK\n') + hp + RC_TONE + RC_FS);
  RC.Q = mk(hp + RC_TONE + 'uniform sampler2D uT;uniform vec2 uRs;uniform float uTn;void main(){vec2 q=gl_FragCoord.xy*uRs;vec3 c=texture2D(uT,q).rgb,lo=c+9.,hi=c-c;for(int i=0;i<9;i++){if(i==4)continue;vec3 s=texture2D(uT,q+(vec2(mod(float(i),3.),floor(float(i)/3.))-1.)*uRs).rgb;lo=min(lo,s);hi=max(hi,s);}c=clamp(c,lo,hi);gl_FragColor=vec4(uTn>.5?tone(c,q):c,1.);}');
  RC.P.t0 = performance.now(); RC.cv = cv; RC.gl = gl; return gl;
}
/* is the program there yet? false while it compiles; a program that does not link leaves every picture to rcCpu */
function rcReady() {
  const gl = RC.gl, P = RC.P; if (!gl || !P) return false; if (P.ok) return true;
  const now = performance.now();
  /* without the extension the first question waits for the compiler: give it a moment in its own process first */
  if (RC.par ? !gl.getProgramParameter(P.pr, RC.par.COMPLETION_STATUS_KHR) || !gl.getProgramParameter(RC.Q.pr, RC.par.COMPLETION_STATUS_KHR) : now - P.t0 < 60) return false;
  for (const X of [P, RC.Q]) {
    if (!gl.getProgramParameter(X.pr, gl.LINK_STATUS)) { RC.err = String(gl.getShaderInfoLog(X.fs) || gl.getProgramInfoLog(X.pr) || '').slice(0, 300); RC.noGL = true; RC.gl = null; return false; }
    for (let i = gl.getProgramParameter(X.pr, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(X.pr, i).name.replace('[0]', ''); X.u[n] = gl.getUniformLocation(X.pr, n); }
  }
  P.at = performance.now(); P.ms = Math.round(P.at - P.t0); return P.ok = true;
}
/* the program with this picture's recipe, camera and way of drawing (pt 0 quick, 1 a sample of the path tracer) */
function rcUse(v, pt, rw, rh, oy, tn) {
  const gl = RC.gl, u = RC.P.u, C = rcCam(v);
  gl.useProgram(RC.P.pr);
  if (RC.cur !== v) {
    RC.cur = v; const d = v.data || (v.data = rcData(v.r)), r = v.r, sky = RC_SKY[r.sky], B = v.B, far = Math.max(30, B.R * 14);
    const ld = sky[4], ln = Math.hypot(ld[0], ld[1], ld[2]), LD = ld.map((x) => x / ln), LB = [-LD[2] * 0.6 + LD[0] * 0.4, 0.85, LD[0] * 0.6 + LD[2] * 0.4], lb = Math.hypot(LB[0], LB[1], LB[2]);
    gl.bindTexture(gl.TEXTURE_2D, RC.dt);
    if (RC.fl) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, RC_TW, RC_MAXP, 0, gl.RGBA, gl.FLOAT, d.D);
    else {
      /* no float textures: every number as three bytes of its own texel, -512 to 512 */
      const b = new Uint8Array(d.D.length * 4);
      d.D.forEach((x, i) => { const q = Math.max(0, Math.min(16777215, Math.round((x + 512) * 16384))); b[i * 4] = q >> 16; b[i * 4 + 1] = (q >> 8) & 255; b[i * 4 + 2] = q & 255; });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, RC_TW * 4, RC_MAXP, 0, gl.RGBA, gl.UNSIGNED_BYTE, b);
    }
    gl.uniform1i(u.uD, 0); gl.uniform2f(u.uDs, 1 / (RC_TW * (RC.fl ? 1 : 4)), 1 / RC_MAXP); gl.uniform1i(u.uNG, d.n); gl.uniform4fv(u.uG, d.g); gl.uniform3fv(u.uH, d.h);
    gl.uniform4f(u.uB, B.c[0], B.c[1], B.c[2], B.R + 0.05); gl.uniform4fv(u.uFc, rcLin(r.floor || sky[6]).concat(r.floor === 0 ? 0 : 1));
    gl.uniform3fv(u.uTop, rcLin(sky[0])); gl.uniform3fv(u.uHor, rcLin(sky[1])); gl.uniform3fv(u.uGrd, rcLin(sky[2])); gl.uniform3fv(u.uLC, sky[3]); gl.uniform3fv(u.uLD, LD); gl.uniform3fv(u.uLB, LB.map((x) => x / lb));
    gl.uniform1f(u.uAmb, sky[5]); gl.uniform1f(u.uSk, sky[7]); gl.uniform1f(u.uLs, sky[8]); gl.uniform1f(u.uPl, sky[9] || 0); gl.uniform1f(u.uFar, far); gl.uniform1f(u.uFog, 4 / (far * far)); gl.uniform1f(u.uEx, RC_EX);
  }
  gl.uniform2f(u.uRes, rw, rh); gl.uniform2f(u.uOff, 0, oy); gl.uniform1f(u.uPT, pt); gl.uniform1f(u.uTn, tn); gl.uniform1f(u.uSd, v.spp || 0);
  gl.uniform3f(u.uRo, C.ro[0], C.ro[1], C.ro[2]); gl.uniformMatrix3fv(u.uCam, false, C.uu.concat(C.vv, C.ww)); gl.uniform1f(u.uFl, C.fl);
}
function rcRoom(w, h) { const c = RC.cv; if (c.width < w || c.height < h) { c.width = Math.min(2048, Math.max(c.width, w, 64)); c.height = Math.min(2048, Math.max(c.height, h, 64)); } }
/* where the samples of the still are averaged: half float, float, or bytes when the device can draw into neither */
function rcAcc(W, H) {
  const gl = RC.gl; let A = RC.acc;
  if (A && A.w === W && A.h === H) return A;
  if (!A) {
    A = RC.acc = { fb: gl.createFramebuffer(), ty: [] };
    const hf = gl.getExtension('OES_texture_half_float');
    if (!window.__rcLDR) { if (hf && gl.getExtension('EXT_color_buffer_half_float')) A.ty.push(hf.HALF_FLOAT_OES); if (gl.getExtension('OES_texture_float') && gl.getExtension('WEBGL_color_buffer_float')) { gl.getExtension('EXT_float_blend'); A.ty.push(gl.FLOAT); } }
    A.ty.push(gl.UNSIGNED_BYTE);
  }
  gl.activeTexture(gl.TEXTURE1); gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb);
  while (A.ty.length) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, A.ty[0], null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, RC.at, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) break; A.ty.shift();
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0);
  A.w = W; A.h = H; A.hdr = A.ty[0] !== gl.UNSIGNED_BYTE; RC.own = null; return A.ty.length ? A : null;
}

/* ----- the camera ----- */
function rcCam(v) {
  const y = v.yaw * Math.PI / 180, x = v.pitch * Math.PI / 180, T = v.tgt;
  const ro = [T[0] + v.dist * Math.cos(x) * Math.sin(y), T[1] + v.dist * Math.sin(x), T[2] + v.dist * Math.cos(x) * Math.cos(y)];
  const ww = [T[0] - ro[0], T[1] - ro[1], T[2] - ro[2]], wl = Math.hypot(ww[0], ww[1], ww[2]); ww[0] /= wl; ww[1] /= wl; ww[2] /= wl;
  const uu = [-ww[2], 0, ww[0]], ul = Math.hypot(uu[0], uu[2]) || 1; uu[0] /= ul; uu[2] /= ul;
  const vv = [uu[1] * ww[2] - uu[2] * ww[1], uu[2] * ww[0] - uu[0] * ww[2], uu[0] * ww[1] - uu[1] * ww[0]];
  return { ro, uu, vv, ww, fl: 2.2 };
}
/* a point of the scene on the picture, in the picture's pixels (top left 0,0); null behind the camera */
function rcProject(C, P, W, H) {
  const d = [P[0] - C.ro[0], P[1] - C.ro[1], P[2] - C.ro[2]], z = d[0] * C.ww[0] + d[1] * C.ww[1] + d[2] * C.ww[2];
  if (z < 0.05) return null;
  const x = (d[0] * C.uu[0] + d[1] * C.uu[1] + d[2] * C.uu[2]) / z * C.fl, y = (d[0] * C.vv[0] + d[1] * C.vv[1] + d[2] * C.vv[2]) / z * C.fl;
  return [(x * H + W) / 2, H - (y * H + H) / 2, z];
}

/* ----- the same shapes in JavaScript: where labels point, and a still where there is no WebGL ----- */
function rcPoly(px, py, pts) {
  let dd = (px - pts[0][0]) ** 2 + (py - pts[0][1]) ** 2, sg = 1; const n = pts.length;
  for (let i = 0, j = n - 1; i < n; j = i, i++) {
    const ex = pts[j][0] - pts[i][0], ey = pts[j][1] - pts[i][1], ux = px - pts[i][0], uy = py - pts[i][1], h = Math.max(0, Math.min(1, (ux * ex + uy * ey) / (ex * ex + ey * ey || 1e-6)));
    dd = Math.min(dd, (ux - ex * h) ** 2 + (uy - ey * h) ** 2);
    const c1 = py >= pts[i][1], c2 = py < pts[j][1], c3 = ex * uy > ey * ux;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) sg = -sg;
  }
  return sg * Math.sqrt(dd);
}
function rcSeg2(px, py, a, b) { const bx = b[0] - a[0], by = b[1] - a[1], ax = px - a[0], ay = py - a[1], h = Math.max(0, Math.min(1, (ax * bx + ay * by) / (bx * bx + by * by || 1e-6))); return Math.hypot(ax - bx * h, ay - by * h); }
function rcPartJS(p) {
  const R = rcRot(p.rot), at = p.at;
  let f;
  if (p.s === 'ball') { const r = Array.isArray(p.r) ? p.r : [p.r, p.r, p.r]; f = (x, y, z) => { const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]), k1 = Math.hypot(x / r[0] / r[0], y / r[1] / r[1], z / r[2] / r[2]); return k0 * (k0 - 1) / Math.max(k1, 1e-5); }; }
  else if (p.s === 'box') { const b = p.size.map((s) => s / 2), rd = p.rd || 0; f = (x, y, z) => { const qx = Math.abs(x) - b[0] + rd, qy = Math.abs(y) - b[1] + rd, qz = Math.abs(z) - b[2] + rd; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - rd; }; }
  else if (p.s === 'cyl') { const rd = p.rd || 0; f = (x, y, z) => { const dx = Math.hypot(x, z) - p.r + rd, dy = Math.abs(y) - p.h / 2 + rd; return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - rd; }; }
  else if (p.s === 'cone') {
    const h = p.h / 2, r1 = p.r, r2 = p.r2;
    f = (x, y, z) => { const qx = Math.hypot(x, z), qy = y, k2x = r2 - r1, k2y = 2 * h, cax = qx - Math.min(qx, qy < 0 ? r1 : r2), cay = Math.abs(qy) - h, t = Math.max(0, Math.min(1, ((r2 - qx) * k2x + (h - qy) * k2y) / (k2x * k2x + k2y * k2y))), cbx = qx - r2 + k2x * t, cby = qy - h + k2y * t; return (cbx < 0 && cay < 0 ? -1 : 1) * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby)); };
  } else if (p.s === 'torus') f = (x, y, z) => Math.hypot(Math.hypot(x, z) - p.R, y) - p.r;
  else if (p.s === 'tube') {
    const P = p.pts, rr = rcTubeR(p);
    f = (x, y, z) => { let d = 1e5; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], ax = x - a[0], ay = y - a[1], az = z - a[2], h = Math.max(0, Math.min(1, (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz || 1e-6))); d = Math.min(d, Math.hypot(ax - bx * h, ay - by * h, az - bz * h) - (rr[i] + (rr[i + 1] - rr[i]) * h)); } return d; };
  } else if (p.s === 'lathe') {
    const pts = rcLathePts(p);
    f = p.th ? (x, y, z) => { const w = Math.hypot(x, z); let d = 1e5; for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, rcSeg2(w, y, pts[i], pts[i + 1])); return d - p.th / 2; } : (x, y, z) => rcPoly(Math.hypot(x, z), y, pts);
  } else { const rd = p.rd || 0; f = (x, y, z) => { const wx = rcPoly(x, y, p.pts) + rd, wy = Math.abs(z) - p.d / 2 + rd; return Math.min(Math.max(wx, wy), 0) + Math.hypot(Math.max(wx, 0), Math.max(wy, 0)) - rd; }; }
  return R ? (x, y, z) => { x -= at[0]; y -= at[1]; z -= at[2]; return f(R[0][0] * x + R[0][1] * y + R[0][2] * z, R[1][0] * x + R[1][1] * y + R[1][2] * z, R[2][0] * x + R[2][1] * y + R[2][2] * z); } : (x, y, z) => f(x - at[0], y - at[1], z - at[2]);
}
/* map in JavaScript: [distance, part + 1]; skip(i) leaves parts out (labels look through glass) */
function rcJS(r) {
  const fs = r.p.map(rcPartJS), G = rcGroups(r), fl = r.floor !== 0;
  return (x, y, z, skip, noFloor) => {
    let rd = fl && !noFloor ? y : 1e5, rm = 0;
    for (const grp of G) {
      if (Math.hypot(x - grp.c[0], y - grp.c[1], z - grp.c[2]) - grp.R > rd) continue;
      let g = null, gm = 0;
      for (const i of grp.ids) {
        const p = r.p[i]; if (skip && skip(i)) continue;
        const d = fs[i](x, y, z);
        if (g == null) { if (p.cut) continue; g = d; gm = i + 1; continue; }
        const k = p.k || 0;
        if (p.cut) { if (k) { const h = Math.max(0, Math.min(1, 0.5 - 0.5 * (g + d) / k)); g = g + (-d - g) * h + k * h * (1 - h); } else g = Math.max(g, -d); }
        else if (k) { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (d - g) / k)); if (d < g) gm = i + 1; g = d + (g - d) * h - k * h * (1 - h); }
        else if (d < g) { g = d; gm = i + 1; }
      }
      if (g != null && g < rd) { rd = g; rm = gm; }
    }
    return [rd, rm];
  };
}
function rcMarchJS(map, ro, rd, tmax, skip) {
  let t = 0;
  for (let i = 0; i < 90; i++) { const h = map(ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t, skip); if (h[0] < 0.001 + 0.001 * t) return [t, h[1]]; t += h[0] * 0.9; if (t > tmax) break; }
  return null;
}

/* ----- a picture -----
   in ms from when it came on screen: v.first the shader's first picture, v.queue the part of it spent waiting,
   v.cms the compile it waited for (0: none), v.ph the stand-in drawn in JavaScript, v.full the sharp still,
   v.conv the converged one; v.spp samples so far, v.done all of them, v.gpu the graphics chip, v.cpu no WebGL */
function rcView(host, r, o) {
  o = o || {};
  const B = rcBounds(r), cam = r.cam || [30, 18, 0];
  const v = { r, host, o, B, tgt: B.fc.slice(), yaw0: cam[0], pitch0: cam[1], dist0: cam[2] || 0, need: 'low', vis: false, w: 0, h: 0, strip: 0, t0: performance.now(), first: 0, frames: 0, fms: [], sides: {}, js: rcJS(r), still: false, spp: 0, sppMax: o.spp || RC.spp, cms: null };
  v.yaw = v.yaw0; v.pitch = v.pitch0; if (!v.dist0) v.dist0 = rcFit(v, 1 / (o.ar || 0.75)); v.dist = v.dist0;
  const cv = document.createElement('canvas'); cv.className = 'rccv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', r.t || 'ภาพสามมิติ');
  host.appendChild(cv); v.cv = cv; v.ctx = cv.getContext('2d'); v.base = document.createElement('canvas'); v.bctx = v.base.getContext('2d');
  rcSize2(v); rcPointer(v);
  if (!RC.io && window.IntersectionObserver) RC.io = new IntersectionObserver((es) => { es.forEach((e) => { const w = RC.views.find((x) => x.cv === e.target); if (w) { w.vis = e.isIntersecting; if (w.vis) { if (!w.first && !w.seen) w.t0 = performance.now(); w.seen = true; rcKick(); } } }); });
  if (RC.io) RC.io.observe(cv); else v.vis = true;
  if (!RC.ro && window.ResizeObserver) RC.ro = new ResizeObserver((es) => { es.forEach((e) => { const w = RC.views.find((x) => x.cv === e.target); if (w && rcSize2(w)) { w.need = 'low'; rcKick(); } }); });
  if (RC.ro) RC.ro.observe(cv);
  const ck = RC.cache.get(rcKey(r) + '|' + v.base.width + 'x' + v.base.height);
  if (ck) { v.bctx.drawImage(ck, 0, 0); rcLabels(v); v.first = 1; v.cms = 0; v.still = true; v.spp = ck.spp || 0; v.done = !!v.spp; v.need = v.done ? null : 'full'; }
  /* move part i (later: drag a part out, show how things work): only numbers change, never the shader; the spheres
     for culling, the labels' shapes in JavaScript and the samples of the still follow */
  v.move = (i, at, rot) => {
    const p = r.p[i]; if (!p) return;
    if (at) p.at = at; if (rot) p.rot = rot;
    v.B = Object.assign(rcBounds(r), { fc: v.B.fc, fr: v.B.fr }); v.data = v.grp = null; v.js = rcJS(r); if (RC.cur === v) RC.cur = null; v.need = 'low'; rcKick();
  };
  rcGL(); v.gpu = RC.gpu || ''; RC.views.push(v); rcKick();
  return v;
}
/* the distance at which the whole picture fits, with a margin (the labels sit at the sides) */
function rcFit(v, asp) {
  let lo = v.B.fr * 0.5, hi = v.B.fr * 12;
  for (let i = 0; i < 28; i++) {
    const d = (lo + hi) / 2; v.dist = d; const C = rcCam(v); let ok = true;
    for (const P of v.B.corners) { const s = rcProject(C, P, 2 * asp, 2); if (!s || Math.abs(s[0] - asp) > asp * 0.8 || Math.abs(s[1] - 1) > 0.86) { ok = false; break; } }
    if (ok) hi = d; else lo = d;
  }
  return hi;
}
function rcSize2(v) {
  const w = Math.round(v.cv.clientWidth || v.host.clientWidth || 320), h = Math.round(w * (v.o.ar || 0.75)), k = Math.min(window.devicePixelRatio || 1, 2);
  if (w === v.w && h === v.h && v.cv.width) return false;
  v.w = w; v.h = h; v.cv.style.height = h + 'px';
  let W = Math.round(w * k), H = Math.round(h * k); const big = W * H / 1.3e6; if (big > 1) { W = Math.round(W / Math.sqrt(big)); H = Math.round(H / Math.sqrt(big)); }
  v.cv.width = W; v.cv.height = H; v.base.width = W; v.base.height = H; v.k = W / w;
  return true;
}
function rcKick() { if (!RC.raf) RC.raf = requestAnimationFrame(rcFrame); }
function rcFrame(ts) {
  RC.raf = 0;
  RC.views = RC.views.filter((v) => { if (v.cv.isConnected) return true; if (RC.io) RC.io.unobserve(v.cv); if (RC.ro) RC.ro.unobserve(v.cv); if (RC.own === v) RC.own = null; if (RC.cur === v) RC.cur = null; return false; });
  const dt = RC.last ? ts - RC.last : 0, on = RC.views.filter((v) => v.vis && v.w); RC.last = ts;
  if (!rcGL() || !rcReady()) {
    RC.last = 0;
    /* no WebGL: the still in JavaScript; still compiling: a small one as a stand-in, a picture at a time */
    if (RC.noGL) on.forEach((v) => { if (v.need && !v.fail) { v.fail = 1; v.need = null; rcCpu(v); } });
    else {
      const v = on.find((x) => !x.ph && !x.first);
      if (v && !RC.phb && performance.now() - RC.P.t0 > 120) { v.ph = RC.phb = 1; rcCpu(v, 1); }
      if (on.length) rcKick();
    }
    return;
  }
  let more = false, drew = false, calm = 0;
  for (const v of RC.views) {
    if (v.spin) { v.yaw += v.spin * (dt || 16) / 16; v.need = 'low'; }
    if (!v.vis || !v.w || v.need !== 'low') continue;
    /* a picture being turned is drawn every frame; the others one a frame, so opening a page of them never stalls */
    if (!v.act && !v.spin && calm++) { more = true; continue; }
    rcDraw(v, 'low'); drew = true; more = true;
    if (v.act || v.spin) { v.frames++; if (dt) v.fms.push(dt); if (v.fms.length > 120) v.fms.shift(); }
  }
  /* keep the frames coming: a smaller picture while turning when the device is slow, a larger one when it keeps up */
  if (drew && dt && RC.views.some((v) => v.act || v.spin)) { if (dt > 38) RC.scale = Math.max(0.13, RC.scale * 0.88); else if (dt < 26) RC.scale = Math.min(1, RC.scale * 1.05); }
  if (!drew) {
    let v = on.find((x) => x.need === 'full' && !x.act);
    if (v) rcDraw(v, 'strip');
    else {
      /* nothing moves: the samples of one still at a time, as many pixels a frame as keep the page answering */
      v = RC.own && RC.own.vis && RC.own.need === 'pt' ? RC.own : on.find((x) => x.need === 'pt' && !x.act);
      if (v) rcTrace(v);
    }
    more = !!v;
  }
  if (!drew && !more) RC.last = 0;
  if (more || RC.views.some((v) => v.vis && (v.need || v.spin))) rcKick();
}
/* low: the whole picture smaller; strip: a band of the full picture, then the next band on the next frame */
function rcDraw(v, how) {
  const gl = RC.gl, W = v.base.width, H = v.base.height, t1 = performance.now();
  let rw, rh, y0 = 0, sh;
  if (how === 'low') { const s = v.first ? Math.min(1, RC.scale * (v.act || v.spin ? 1 : 1.3)) : 0.34; rw = Math.max(32, Math.round(W * s)); rh = Math.max(24, Math.round(H * s)); sh = rh; }
  else { rw = W; rh = H; sh = Math.max(8, Math.min(H, Math.floor(RC.stpx / W))); y0 = v.strip; sh = Math.min(sh, H - y0); }
  rcRoom(rw, sh); v.spp = 0; v.done = false; if (RC.own === v) RC.own = null;
  rcUse(v, 0, rw, rh, how === 'low' ? 0 : -y0, 1);
  gl.viewport(0, 0, rw, sh); gl.drawArrays(gl.TRIANGLES, 0, 3);
  const GH = RC.cv.height;
  if (how === 'low') {
    v.bctx.imageSmoothingEnabled = true; v.bctx.drawImage(RC.cv, 0, GH - rh, rw, rh, 0, 0, W, H);
    v.strip = 0; v.need = v.act || v.spin ? 'low' : 'full'; v.still = false;
    if (!v.first) { v.first = Math.round(performance.now() - v.t0); v.queue = Math.max(0, Math.round(t1 - v.t0)); v.cms = RC.P.at > v.t0 ? RC.P.ms : 0; }
    rcLabels(v);
  } else {
    v.bctx.drawImage(RC.cv, 0, GH - sh, rw, sh, 0, H - y0 - sh, rw, sh); v.ctx.drawImage(v.base, 0, 0, 1, 1, 0, 0, 1, 1);
    /* the band for the next frame: what the device draws in about 14 ms */
    RC.stpx = Math.max(4000, Math.min(4e5, RC.stpx * Math.max(0.6, Math.min(1.4, 14 / (performance.now() - t1 + 0.1)))));
    v.strip += sh;
    if (v.strip >= H) { v.strip = 0; v.need = v.sppMax > 1 ? 'pt' : null; v.done = !v.need; v.still = true; rcLabels(v); rcKeep(v); if (!v.full) v.full = Math.round(performance.now() - v.t0); }
  }
}
/* the still gets better while nothing moves: each sample of the path tracer is averaged into RC.acc, band by band */
function rcTrace(v) {
  const gl = RC.gl, W = v.base.width, H = v.base.height, A = rcAcc(W, H), t1 = performance.now();
  if (!A) { v.need = null; v.done = true; return; }
  if (RC.own !== v) { RC.own = v; v.spp = 0; v.row = 0; v.lim = 0; v.pt0 = performance.now(); }
  /* the samples asked for (bytes average 32 at most), fewer on a device that would need longer than RC.sec */
  v.sppMax = v.o.spp || RC.spp; const max = Math.min(v.sppMax, A.hdr ? 1e3 : 32, v.lim || 1e3); let px = RC.ptpx, show = false;
  gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb); gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
  while (px > 0 && v.spp < max && !show) {
    const sh = Math.min(H - v.row, Math.max(4, Math.ceil(px / W)));
    rcUse(v, 1, W, H, 0, A.hdr ? 0 : 1); gl.blendColor(0, 0, 0, 1 / (v.spp + 1)); gl.scissor(0, v.row, W, sh); gl.drawArrays(gl.TRIANGLES, 0, 3);
    v.row += sh; px -= sh * W;
    if (v.row >= H) { v.row = 0; v.spp++; show = v.spp >= max || (v.spp >= RC_SHOW && v.spp % 8 === 0); if (v.spp === 8 && RC.sec) v.lim = Math.max(24, 8 * Math.floor(RC.sec * 1000 / (performance.now() - v.pt0))); }
  }
  gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  /* wait for the graphics chip (reading one pixel does) and take as many pixels next frame as fit in about 14 ms */
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, RC.px || (RC.px = new Uint8Array(4)));
  RC.ptpx = Math.max(4000, Math.min(3e6, RC.ptpx * Math.max(0.6, Math.min(1.4, 14 / (performance.now() - t1 + 0.1)))));
  if (!show && v.spp < max) return;
  /* onto the page: the average through the film curve */
  rcRoom(W, H); gl.useProgram(RC.Q.pr); gl.viewport(0, 0, W, H);
  gl.uniform1i(RC.Q.u.uT, 1); gl.uniform2f(RC.Q.u.uRs, 1 / W, 1 / H); gl.uniform1f(RC.Q.u.uTn, A.hdr ? 1 : 0); gl.uniform1f(RC.Q.u.uEx, RC_EX);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  v.bctx.drawImage(RC.cv, 0, RC.cv.height - H, W, H, 0, 0, W, H); rcLabels(v);
  if (v.spp >= max) { v.need = null; v.done = true; v.conv = Math.round(performance.now() - v.t0); rcKeep(v); }
}
const RC_SHOW = 16, RC_EX = 0.56;
function rcKeep(v) {
  if (v.yaw !== v.yaw0 || v.pitch !== v.pitch0 || v.dist !== v.dist0) return;
  const c = document.createElement('canvas'); c.width = v.base.width; c.height = v.base.height; c.getContext('2d').drawImage(v.base, 0, 0); c.spp = v.done ? v.spp || 1 : 0;
  RC.cache.set(rcKey(v.r) + '|' + c.width + 'x' + c.height, c);
  while (RC.cache.size > 16) RC.cache.delete(RC.cache.keys().next().value);
}
/* the still without WebGL: the same shapes, lit simply, a few rows at a time; ph: the small stand-in */
function rcCpu(v, ph) {
  const W0 = v.base.width, H0 = v.base.height, s = Math.min(1, (ph ? 110 : 200) / W0), W = Math.max(40, Math.round(W0 * s)), H = Math.max(30, Math.round(H0 * s));
  const img = new ImageData(W, H), C = rcCam(v), sky = RC_SKY[v.r.sky], L = sky[4], ll = Math.hypot(L[0], L[1], L[2]), LD = L.map((x) => x / ll), far = Math.max(30, v.B.R * 14);
  const cols = [rcLin(v.r.floor || sky[6])].concat(v.r.p.map((p) => rcLin(p.c || RC_TINT[p.m]))), bg = [rcLin(sky[0]), rcLin(sky[1])];
  let y = 0; if (!ph) v.cpu = true;
  const rows = () => {
    if (!v.cv.isConnected || (ph && v.first)) { if (ph) RC.phb = 0; return; }
    const t0 = performance.now();
    for (; y < H && performance.now() - t0 < 12; y++) for (let x = 0; x < W; x++) {
      const u = (2 * x - W) / H, w = -(2 * y - H) / H, rd = [C.uu[0] * u + C.vv[0] * w + C.ww[0] * C.fl, C.uu[1] * u + C.vv[1] * w + C.ww[1] * C.fl, C.uu[2] * u + C.vv[2] * w + C.ww[2] * C.fl], rl = Math.hypot(rd[0], rd[1], rd[2]);
      rd[0] /= rl; rd[1] /= rl; rd[2] /= rl;
      const hit = rcMarchJS(v.js, C.ro, rd, far); let c;
      if (!hit) { const k = Math.max(0, rd[1]); c = bg[1].map((b, i) => b + (bg[0][i] - b) * k); }
      else {
        const p = [C.ro[0] + rd[0] * hit[0], C.ro[1] + rd[1] * hit[0], C.ro[2] + rd[2] * hit[0]], e = 0.002, d0 = v.js(p[0], p[1], p[2])[0];
        const n = [v.js(p[0] + e, p[1], p[2])[0] - d0, v.js(p[0], p[1] + e, p[2])[0] - d0, v.js(p[0], p[1], p[2] + e)[0] - d0], nl = Math.hypot(n[0], n[1], n[2]) || 1;
        const dif = Math.max(0, (n[0] * LD[0] + n[1] * LD[1] + n[2] * LD[2]) / nl), a = cols[hit[1]] || cols[0], m = hit[1] ? v.r.p[hit[1] - 1].m : '';
        c = a.map((x, i) => (m === 'glow' ? x * 1.6 : x * (sky[3][i] * dif * 0.85 + sky[5] * 0.75)));
        if (RC_SEE[m]) c = c.map((x, i) => x * 0.45 + bg[1][i] * 0.55);
      }
      const o = (y * W + x) * 4; for (let i = 0; i < 3; i++) { const q = c[i] * RC_EX; img.data[o + i] = Math.round(255 * Math.pow(Math.min(1, q * (2.51 * q + 0.03) / (q * (2.43 * q + 0.59) + 0.14)), 0.4545)); } img.data[o + 3] = 255;
    }
    if (y < H) { setTimeout(rows, 0); if (ph) return; }
    const t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d').putImageData(img, 0, 0);
    v.bctx.imageSmoothingEnabled = true; v.bctx.drawImage(t, 0, 0, W0, H0);
    if (y < H) return;
    if (ph) { RC.phb = 0; v.ph = Math.round(performance.now() - v.t0); rcLabels(v); rcKick(); } else { v.still = true; if (!v.first) v.first = Math.round(performance.now() - v.t0); rcLabels(v); }
  };
  rows();
}

/* ----- turning it ----- */
function rcPointer(v) {
  const cv = v.cv, P = new Map(); let last = 0, tap = 0, pinch = 0;
  cv.style.touchAction = 'none';
  const change = () => { v.need = 'low'; rcKick(); };
  cv.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine without it */ }
    P.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY]); v.act = true; e.preventDefault(); e.stopPropagation();
    if (P.size === 2) { const a = [...P.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); }
  });
  cv.addEventListener('pointermove', (e) => {
    const q = P.get(e.pointerId); if (!q) return; e.preventDefault();
    if (P.size === 1) { v.yaw -= (e.clientX - q[0]) * 0.45; v.pitch = Math.max(-8, Math.min(85, v.pitch + (e.clientY - q[1]) * 0.35)); }
    q[0] = e.clientX; q[1] = e.clientY;
    if (P.size === 2) { const a = [...P.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch > 10) v.dist = Math.max(v.B.R * 0.9, Math.min(v.B.R * 8, v.dist * pinch / d)); pinch = d; }
    change();
  });
  const up = (e) => {
    const q = P.get(e.pointerId); if (!q) return; P.delete(e.pointerId);
    if (!P.size) {
      v.act = false; v.need = 'low'; rcKick();
      const moved = Math.hypot(e.clientX - q[2], e.clientY - q[3]) > 10, t = e.timeStamp;
      if (!moved && t - tap < 330) { v.yaw = v.yaw0; v.pitch = v.pitch0; v.dist = v.dist0; v.sides = {}; tap = 0; change(); } else if (!moved) tap = t;
    }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const t = performance.now(); v.dist = Math.max(v.B.R * 0.9, Math.min(v.B.R * 8, v.dist * Math.exp(e.deltaY * 0.0015))); v.act = t - last < 200; last = t; change(); clearTimeout(v.wt); v.wt = setTimeout(() => { v.act = false; change(); }, 220); }, { passive: false });
}

/* ----- labels: the app knows where every part is, so each label points at what it names ----- */
function rcAnchor(v, L, C) {
  const r = v.r; let P, idx = -1;
  if (L.on) { idx = r.p.findIndex((p) => p.id === L.on); P = rcMid(r.p[idx]); } else P = L.at;
  if (idx < 0) return { P, seen: true };
  /* look from the camera at the part: glass in front is seen through, the part's own nearest point is the anchor */
  const d = [P[0] - C.ro[0], P[1] - C.ro[1], P[2] - C.ro[2]], dl = Math.hypot(d[0], d[1], d[2]); d[0] /= dl; d[1] /= dl; d[2] /= dl;
  const hit = rcMarchJS(v.js, C.ro, d, dl + v.B.R, (i) => i !== idx && !!RC_SEE[r.p[i].m]);
  if (!v.grp) { v.grp = {}; rcGroups(r).forEach((g, n) => g.ids.forEach((i) => { v.grp[i] = n; })); }
  if (hit && hit[1] && v.grp[hit[1] - 1] === v.grp[idx]) return { P: [C.ro[0] + d[0] * hit[0], C.ro[1] + d[1] * hit[0], C.ro[2] + d[2] * hit[0]], seen: true };
  return { P, seen: false };
}
function rcLabels(v) {
  const ctx = v.ctx, W = v.cv.width, H = v.cv.height, k = v.k || 1;
  ctx.drawImage(v.base, 0, 0);
  if (!v.r.l.length || v.o.noLabels) return;
  const C = rcCam(v), fs = Math.round(Math.max(11, Math.min(15, v.w / 34)) * k), pad = 5 * k, m = 6 * k;
  if (!RC.font) RC.font = (getComputedStyle(document.body).getPropertyValue('--ui') || '').trim() || 'sans-serif';
  ctx.font = '600 ' + fs + 'px ' + RC.font;
  const items = [];
  v.r.l.forEach((L, i) => {
    const A = rcAnchor(v, L, C), s = rcProject(C, A.P, W, H); if (!s) return;
    let side = L.side || v.sides[i] || (s[0] < W / 2 ? 'l' : 'r');
    if (!L.side) { if (side === 'l' && s[0] > W * 0.62) side = 'r'; else if (side === 'r' && s[0] < W * 0.38) side = 'l'; v.sides[i] = side; }
    /* a long label wraps only at its spaces (Thai words are never cut); the column is at most 40% of the picture */
    const maxw = W * 0.4 - m - 2 * pad, words = L.t.split(' '), lines = []; let cur = '';
    words.forEach((w) => { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > maxw) { lines.push(cur); cur = w; } else cur = t; }); lines.push(cur);
    const tw = Math.min(maxw, Math.max.apply(null, lines.map((t) => ctx.measureText(t).width)));
    items.push({ s, side, lines, w: tw + 2 * pad, h: lines.length * fs * 1.3 + pad * 1.2, seen: A.seen, y: 0 });
  });
  ['l', 'r'].forEach((side) => {
    const col = items.filter((x) => x.side === side).sort((a, b) => a.s[1] - b.s[1]);
    let y = m; col.forEach((x) => { x.y = Math.max(y, Math.min(H - m - x.h, x.s[1] - x.h / 2)); y = x.y + x.h + 4 * k; });
    let bot = H - m; for (let i = col.length - 1; i >= 0; i--) { col[i].y = Math.min(col[i].y, bot - col[i].h); bot = col[i].y - 4 * k; }
  });
  const dark = '#1f2633';
  /* every line and point first, then every label over them, so no line hides under another label */
  items.forEach((x) => {
    x.bx = x.side === 'l' ? m : W - m - x.w; const ex = x.side === 'l' ? x.bx + x.w : x.bx, ey = x.y + x.h / 2;
    /* a light edge under the dark line, so it shows on dark rock as well as on white paper */
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(x.s[0], x.s[1]); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3.6 * k; ctx.stroke(); ctx.strokeStyle = 'rgba(31,38,51,0.85)'; ctx.lineWidth = 1.4 * k; ctx.stroke();
    ctx.beginPath(); ctx.arc(x.s[0], x.s[1], 3.2 * k, 0, Math.PI * 2);
    if (x.seen) { ctx.fillStyle = dark; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2 * k; ctx.stroke(); } else { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.4 * k; ctx.stroke(); }
  });
  items.forEach((x) => {
    const bx = x.bx;
    ctx.fillStyle = 'rgba(255,255,255,0.93)'; ctx.strokeStyle = 'rgba(31,38,51,0.25)'; ctx.lineWidth = k;
    const rr = 7 * k; ctx.beginPath(); ctx.moveTo(bx + rr, x.y); ctx.arcTo(bx + x.w, x.y, bx + x.w, x.y + x.h, rr); ctx.arcTo(bx + x.w, x.y + x.h, bx, x.y + x.h, rr); ctx.arcTo(bx, x.y + x.h, bx, x.y, rr); ctx.arcTo(bx, x.y, bx + x.w, x.y, rr); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = dark; ctx.textBaseline = 'middle';
    x.lines.forEach((t, i) => ctx.fillText(t, bx + pad, x.y + pad * 0.6 + fs * 1.3 * (i + 0.5), x.w - 2 * pad));
  });
}
/* turn by itself for a while and count the frames (the sheet's smoothness check) */
function rcSpin(v, ms) {
  return new Promise((res) => {
    v.spin = 1.5; v.frames = 0; v.fms = []; const s0 = RC.scale; rcKick();
    setTimeout(() => { v.spin = 0; v.need = 'low'; rcKick(); const f = v.fms.slice(5), avg = f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0; res({ fps: avg ? Math.round(10000 / avg) / 10 : 0, frames: v.frames, scale: Math.round(RC.scale * 100) / 100, scale0: s0, px: Math.round(v.base.width * RC.scale) + 'x' + Math.round(v.base.height * RC.scale) }); }, ms || 3000);
  });
}

/* The sheet to try pictures from a recipe (task 3.7, proof of the idea; in the part m/recipe.js after recipe.js).
   Six recipes from different subjects, written the way the AI is asked to write them (rcPrompt), each a picture that
   turns; a box to have the AI compose a new one from words; the recipe of each picture to read and change; and the
   numbers the owner asked for (recipe size, first picture, frames a second while turning), to copy and send. */
/* rcPrompt: what the AI is asked (moved here from recipe.js so the renderer stays under 60 KB) (same signature: words in, instruction out; AI.run adds the language).
   Richer pictures under the same limits: scale, proportion, how k / cut / lathe / tube are used, materials, the camera,
   the sky, and one compact example (a mug of tea) that uses a lathe, a tube joined smoothly and a liquid. The example passes
   rcCheck as it stands. */
function rcPrompt(words) {
  return 'Compose a 3D picture of: ' + String(words).slice(0, 600) + '\n'
    + 'An app draws it from simple shapes with soft light, shadows, glass and liquid that bends light. Build it the way a sculptor or a good diagram maker would: recognisable, in true proportion, with the parts a learner needs to see clearly, and with real detail where it teaches (a lip on a vessel, a bevel on a block, a taper on a limb), not a pile of plain balls and boxes. No text, letters or numbers inside the picture.\n'
    + 'Answer with ONE JSON object only, no other words:\n'
    + '{"t":"short title","sky":"studio|day|dusk|night","floor":"#rrggbb" or 0,"cam":[yaw,pitch,distance],"p":[parts],"l":[labels]}\n'
    + 'A part: {"id":"name","s":"shape","at":[x,y,z],"rot":[x,y,z degrees],"m":"material","c":"#rrggbb", sizes}. Use "id" only on parts a label points to. Round numbers to 2 decimals. Keep the whole answer under 3,800 characters and at most 40 parts: a few parts of well chosen shapes beat many tiny ones.\n'
    + 'Scale and place: y is up, the floor is the plane y=0 and things stand on it (a part sitting on the floor has its lowest point at y=0, so a cylinder of height h stands at y=h/2). Make the whole subject about 3 to 6 units wide or tall, centred near x=0 z=0. Compare sizes honestly (a door is about 2.2, a person 1.7, a cup 0.4). Do not put two surfaces in exactly the same plane (nudge by 0.01 to 0.03).\n'
    + 'Shapes (every part is centred on "at" unless said):\n'
    + ' ball  "r": radius, or [rx,ry,rz] for an egg, a lens, a flat dish or a bean\n'
    + ' box   "size":[w,h,d], "rd": rounded edges (0.02 to 0.1 makes a block look made, not computed)\n'
    + ' cyl   "r","h" upright along y, "rd" (rolled edge)\n'
    + ' cone  "r" bottom radius, "r2" top radius (a cut cone), "h"\n'
    + ' torus "R" ring radius, "r" thickness; it lies flat around y, use "rot":[90,0,0] or [0,0,90] to stand it up (rims, rings, wheels, handles)\n'
    + ' tube  "pts":[[x,y,z],...] 2 to 8 points relative to "at", "r" at the start, "r2" at the end (pipes, vessels, legs, stems, roots, lava, rays). More points make a curve: put a point at every bend\n'
    + ' lathe "pts":[[radius,y],...] 2 to 12 points of a profile turned around y, y measured from "at" (so "at" is the base); with "th" it is a hollow wall of that thickness (bottles, beakers, flasks, cups, bowls), without it a solid (vases, bells, domes, columns, a liquid that fills a vessel). Use all 12 points for mouldings, a lip, a shoulder, a taper\n'
    + ' slab  "pts":[[x,y],...] 3 to 12 corners of an outline in the xy plane pushed along z for depth "d", "rd" (roofs, leaves, wings, signs, a cross section)\n'
    + 'Joining: a part with "k" (0.05 to 0.5) melts smoothly into the chain of parts before it (organic forms, a handle on a cup, a neck on a body); a part with "cut":1 carves its own shape out of that chain (holes, a cutaway window, a hollow, a recess). The chain starts at a part without k or cut. Cutaway recipe: solid or shell, then a big box with "cut":1 over one quarter (for example size [5,5,5] centred [2.5,2.5,2.5] removes the front right upper corner, which faces a camera at yaw 40), so the inside shows. A glowing or coloured thing inside that must show on the cut face is a separate chain of its own, followed by the same cut box moved 0.03 further out.\n'
    + 'Materials: matte, gloss (paint, plastic, enamel), metal, glass (clear, c tints it), liquid (water, solutions; clear and tinted by c, make it a little smaller than the inside of its vessel and as a solid lathe or cylinder), skin (soft tissue, wax, fruit, organs, subsurface glow), cloth, wood, stone (rough rock, plaster, concrete), glow (flames, lava, lamps, screens; drawn bright and flat, so give it a deeper, more saturated colour than you want to see). Liquid inside thin glass looks pale, so for a thin tube make the contents gloss. Choose believable colours for the subject (muted for stone and soil, saturated for labels and highlights).\n'
    + 'Sky and camera: studio for objects and apparatus, day for outdoors, dusk for drama, night for light and glow. "floor" is the ground colour, 0 for a floating object or when the subject has its own base. cam is [yaw, pitch, distance]: yaw 20 to 45 looks from the front slightly right, pitch 12 to 30 looks down, distance 0 fits everything, or a number about 0.7 times the fitted size to fill the picture. For a diagram that lies along x (a bench, a ray diagram) use a small yaw (10 to 20).\n'
    + 'Labels: up to 12, {"t":"short label","on":"part id"}, in the language of the request; name the parts a learner should know, and point at the part itself.\n'
    + 'Example: {"t":"Mug of tea","sky":"studio","floor":"#d9d3c8","cam":[30,28,0],"p":[{"id":"mug","s":"lathe","pts":[[0,0],[0.62,0],[0.66,0.06],[0.66,1.2],[0.7,1.26]],"th":0.08,"m":"gloss","c":"#c8452f"},{"id":"handle","s":"tube","at":[0.68,0.62,0],"pts":[[0,0.42,0],[0.2,0.46,0],[0.38,0.36,0],[0.46,0.12,0],[0.46,-0.12,0],[0.38,-0.36,0],[0.2,-0.4,0],[0,-0.38,0]],"r":0.07,"k":0.05,"m":"gloss","c":"#c8452f"},{"id":"tea","s":"lathe","pts":[[0,0.12],[0.56,0.12],[0.58,1.05],[0,1.05]],"m":"liquid","c":"#a8561a"}],"l":[{"t":"mug","on":"mug"},{"t":"handle","on":"handle"},{"t":"tea","on":"tea"}]}';
}

const RC_SAMPLES = [
  { id: 'lab', subj: 'เคมี', r: { t: 'อุปกรณ์แล็บกับสารละลาย', sky: 'studio', floor: '#d9d5cd', cam: [24, 20, 7.6], p: [
    { id: 'beaker', s: 'lathe', at: [-1.8, 0, -0.1], pts: [[0, 0.03], [0.88, 0.03], [0.93, 0.1], [0.93, 1.95], [1, 2.05]], th: 0.05, m: 'glass' },
    { id: 'cuso4', s: 'lathe', at: [-1.8, 0, -0.1], pts: [[0, 0.09], [0.86, 0.09], [0.88, 0.14], [0.88, 1.16], [0.8, 1.2], [0, 1.2]], m: 'liquid', c: '#1c5fe0' },
    { id: 'rod', s: 'cyl', at: [-1.52, 1.45, -0.1], r: 0.035, h: 2.75, rot: [0, 0, -13], m: 'glass' },
    { s: 'torus', at: [-1.8, 0.5, -0.1], R: 0.945, r: 0.008, m: 'matte', c: '#2b2f38' },
    { s: 'torus', at: [-1.8, 0.85, -0.1], R: 0.945, r: 0.008, m: 'matte', c: '#2b2f38' },
    { s: 'torus', at: [-1.8, 1.2, -0.1], R: 0.945, r: 0.008, m: 'matte', c: '#2b2f38' },
    { id: 'flask', s: 'lathe', at: [0.2, 0, -0.95], pts: [[0, 0.03], [0.82, 0.03], [0.9, 0.12], [0.34, 1.5], [0.3, 2.25], [0.36, 2.35]], th: 0.05, m: 'glass' },
    { id: 'green', s: 'lathe', at: [0.2, 0, -0.95], pts: [[0, 0.09], [0.76, 0.09], [0.8, 0.16], [0.56, 0.74], [0, 0.74]], m: 'liquid', c: '#22b24f' },
    { id: 'cork', s: 'cone', at: [0.2, 2.2, -0.95], r: 0.25, r2: 0.33, h: 0.3, m: 'matte', c: '#c58c52' },
    { id: 'rack', s: 'box', at: [2, 1, 0.95], size: [2, 0.09, 0.6], rd: 0.02, m: 'wood', c: '#b17a46' },
    { s: 'cyl', at: [1.45, 1, 0.95], r: 0.19, h: 0.3, cut: 1 },
    { s: 'cyl', at: [2, 1, 0.95], r: 0.19, h: 0.3, cut: 1 },
    { s: 'cyl', at: [2.55, 1, 0.95], r: 0.19, h: 0.3, cut: 1 },
    { s: 'box', at: [2, 0.32, 0.95], size: [2, 0.07, 0.6], rd: 0.02, m: 'wood', c: '#b17a46' },
    { s: 'box', at: [1.05, 0.55, 0.95], size: [0.09, 1.1, 0.6], rd: 0.02, m: 'wood', c: '#b17a46' },
    { s: 'box', at: [2.95, 0.55, 0.95], size: [0.09, 1.1, 0.6], rd: 0.02, m: 'wood', c: '#b17a46' },
    { id: 'tube', s: 'lathe', at: [1.45, 0.36, 0.95], pts: [[0, 0.04], [0.15, 0.04], [0.15, 1.55], [0.18, 1.62]], th: 0.03, m: 'glass' },
    { s: 'lathe', at: [1.45, 0.36, 0.95], pts: [[0, 0.07], [0.14, 0.07], [0.14, 1.2], [0, 1.2]], m: 'gloss', c: '#ff2a1a' },
    { s: 'lathe', at: [2, 0.36, 0.95], pts: [[0, 0.04], [0.15, 0.04], [0.15, 1.55], [0.18, 1.62]], th: 0.03, m: 'glass' },
    { s: 'lathe', at: [2, 0.36, 0.95], pts: [[0, 0.07], [0.14, 0.07], [0.14, 1], [0, 1]], m: 'gloss', c: '#ffcc00' },
    { s: 'lathe', at: [2.55, 0.36, 0.95], pts: [[0, 0.04], [0.15, 0.04], [0.15, 1.55], [0.18, 1.62]], th: 0.03, m: 'glass' },
    { s: 'lathe', at: [2.55, 0.36, 0.95], pts: [[0, 0.07], [0.14, 0.07], [0.14, 1.3], [0, 1.3]], m: 'gloss', c: '#9a2bff' },
    { id: 'burner', s: 'lathe', at: [0.75, 0, 1.75], pts: [[0, 0], [0.45, 0], [0.45, 0.06], [0.25, 0.14], [0.1, 0.22], [0.1, 1.1], [0.14, 1.18], [0, 1.18]], m: 'metal', c: '#8f98a3' },
    { s: 'cyl', at: [0.75, 0.66, 1.75], r: 0.135, h: 0.16, m: 'metal', c: '#3c424b' },
    { id: 'flame', s: 'ball', at: [0.75, 1.5, 1.75], r: [0.1, 0.34, 0.1], m: 'glow', c: '#3a7dff' },
    { id: 'dropper', s: 'lathe', at: [3.35, 0, 0.7], pts: [[0, 0], [0.3, 0], [0.32, 0.08], [0.32, 0.55], [0.22, 0.72], [0.16, 0.8], [0, 0.8]], m: 'gloss', c: '#8a4a14' },
    { s: 'cone', at: [3.35, 0.92, 0.7], r: 0.17, r2: 0.12, h: 0.25, m: 'matte', c: '#2b2b30' },
    { s: 'ball', at: [3.35, 1.2, 0.7], r: [0.13, 0.28, 0.13], m: 'matte', c: '#2b2b30' },
    { id: 'thermo', s: 'cyl', at: [-2, 0.05, 1.6], r: 0.04, h: 2.4, rot: [0, 0, 90], m: 'glass' },
    { s: 'cyl', at: [-2.3, 0.05, 1.6], r: 0.02, h: 1.2, rot: [0, 0, 90], m: 'liquid', c: '#e02a2a' }],
    l: [{ t: 'บีกเกอร์', on: 'beaker' }, { t: 'สารละลายคอปเปอร์(II)ซัลเฟต', on: 'cuso4' }, { t: 'แท่งแก้วคน', on: 'rod' }, { t: 'ขวดรูปชมพู่', on: 'flask' }, { t: 'จุกคอร์ก', on: 'cork' }, { t: 'หลอดทดลอง', on: 'tube' }, { t: 'ที่วางหลอดทดลอง', on: 'rack' }, { t: 'ตะเกียงบุนเซน', on: 'burner' }, { t: 'เปลวไฟ', on: 'flame' }, { t: 'ขวดหยดสาร', on: 'dropper' }, { t: 'เทอร์มอมิเตอร์', on: 'thermo' }] } },
  { id: 'cell', subj: 'ชีววิทยา', r: { t: 'เซลล์สัตว์', sky: 'studio', floor: 0, cam: [40, 30, 9], p: [
    { id: 'mem', s: 'ball', at: [0, 0, 0], r: 2.5, m: 'skin', c: '#ef9fb8' },
    { s: 'ball', at: [0, 0, 0], r: 2.4, cut: 1 },
    { s: 'box', at: [2.5, 2.5, 2.5], size: [5, 5, 5], cut: 1 },
    { id: 'cyto', s: 'ball', at: [0, 0, 0], r: 2.4, m: 'matte', c: '#f7cddb' },
    { s: 'box', at: [2.5, 2.5, 2.5], size: [5, 5, 5], cut: 1 },
    { id: 'nuc', s: 'ball', at: [0.8, 0.8, 0.8], r: 0.85, m: 'skin', c: '#8d62d2' },
    { s: 'box', at: [1.9, 1.9, 1.9], size: [2.2, 2.2, 2.2], cut: 1 },
    { id: 'nucl', s: 'ball', at: [1, 1, 1], r: 0.3, m: 'matte', c: '#4b2b8c' },
    { id: 'er', s: 'tube', pts: [[1.7, 0.25, 0.06], [2, 0.55, 0.06], [1.6, 0.85, 0.06], [2, 1.15, 0.06], [1.6, 1.45, 0.06], [2, 1.75, 0.06]], r: 0.07, m: 'skin', c: '#3a8fd8' },
    { s: 'tube', pts: [[0.06, 0.25, 1.7], [0.06, 0.55, 2], [0.06, 0.85, 1.6], [0.06, 1.15, 2], [0.06, 1.45, 1.6]], r: 0.07, m: 'skin', c: '#3a8fd8' },
    { id: 'rib', s: 'ball', at: [1.8, 0.4, 0.12], r: 0.05, m: 'matte', c: '#23232b' },
    { s: 'ball', at: [1.8, 1, 0.12], r: 0.05, m: 'matte', c: '#23232b' },
    { s: 'ball', at: [1.8, 1.6, 0.12], r: 0.05, m: 'matte', c: '#23232b' },
    { s: 'ball', at: [0.12, 0.7, 1.8], r: 0.05, m: 'matte', c: '#23232b' },
    { id: 'golgi', s: 'ball', at: [0.12, 1.45, 1.75], r: [0.07, 0.38, 0.32], m: 'skin', c: '#f0c24a' },
    { s: 'ball', at: [0.29, 1.45, 1.75], r: [0.07, 0.42, 0.36], m: 'skin', c: '#e8b32f' },
    { s: 'ball', at: [0.46, 1.45, 1.75], r: [0.07, 0.42, 0.36], m: 'skin', c: '#f0c24a' },
    { s: 'ball', at: [0.63, 1.45, 1.75], r: [0.07, 0.38, 0.32], m: 'skin', c: '#e8b32f' },
    { s: 'ball', at: [0.8, 1.45, 1.75], r: [0.07, 0.32, 0.27], m: 'skin', c: '#f0c24a' },
    { s: 'ball', at: [1, 1.7, 1.75], r: 0.1, m: 'gloss', c: '#e8b32f' },
    { id: 'mito', s: 'ball', at: [1.5, 0.3, 1.7], r: [0.7, 0.32, 0.34], m: 'skin', c: '#ee7a35' },
    { s: 'ball', at: [1.5, 0.3, 1.7], r: [0.62, 0.25, 0.27], cut: 1 },
    { s: 'box', at: [1.5, 0.5, 2.7], size: [1.8, 1.2, 2], cut: 1 },
    { s: 'box', at: [1.2, 0.3, 1.7], size: [0.04, 0.38, 0.4], m: 'matte', c: '#c9501a' },
    { s: 'box', at: [1.5, 0.3, 1.7], size: [0.04, 0.38, 0.4], m: 'matte', c: '#c9501a' },
    { s: 'box', at: [1.8, 0.3, 1.7], size: [0.04, 0.38, 0.4], m: 'matte', c: '#c9501a' },
    { s: 'ball', at: [2, 0.25, 0.75], r: [0.5, 0.24, 0.25], rot: [0, 35, 0], m: 'skin', c: '#ee7a35' },
    { id: 'lys', s: 'ball', at: [0.5, 0.12, 2], r: 0.2, m: 'gloss', c: '#4fb35a' },
    { s: 'ball', at: [0.95, 0.1, 1.15], r: 0.15, m: 'gloss', c: '#4fb35a' },
    { id: 'cent', s: 'cyl', at: [0.5, 0.1, 0.5], r: 0.07, h: 0.4, rot: [0, 0, 90], m: 'gloss', c: '#c44f7a' },
    { s: 'cyl', at: [0.5, 0.1, 0.6], r: 0.07, h: 0.4, rot: [90, 0, 0], m: 'gloss', c: '#c44f7a' }],
    l: [{ t: 'เยื่อหุ้มเซลล์', on: 'mem' }, { t: 'ไซโทพลาซึม', on: 'cyto' }, { t: 'นิวเคลียส', on: 'nuc' }, { t: 'นิวคลีโอลัส', on: 'nucl' }, { t: 'ร่างแหเอนโดพลาซึม', on: 'er' }, { t: 'ไรโบโซม', on: 'rib' }, { t: 'ไมโทคอนเดรีย', on: 'mito' }, { t: 'กอลจิคอมเพล็กซ์', on: 'golgi' }, { t: 'ไลโซโซม', on: 'lys' }, { t: 'เซนทริโอล', on: 'cent' }] } },
  { id: 'volcano', subj: 'โลกและอวกาศ', r: { t: 'ภูเขาไฟ', sky: 'day', floor: 0, cam: [40, 24, 12], p: [
    { id: 'soil', s: 'box', at: [0, -0.1, 0], size: [7.6, 0.2, 7.6], m: 'matte', c: '#6f8a47' },
    { id: 'rock', s: 'box', at: [0, -0.55, 0], size: [7.6, 0.7, 7.6], m: 'stone', c: '#c9b184', k: 0.002 },
    { s: 'box', at: [0, -1.2, 0], size: [7.6, 0.6, 7.6], m: 'stone', c: '#a2634a', k: 0.002 },
    { s: 'box', at: [0, -2, 0], size: [7.6, 1, 7.6], m: 'stone', c: '#6c6f78', k: 0.002 },
    { id: 'cone', s: 'lathe', pts: [[3.25, 0], [2.84, 0.17], [2.28, 0.57], [1.73, 1.13], [1.22, 1.74], [0.87, 2.24], [0.64, 2.59], [0.5, 2.76]], th: 0.2, m: 'stone', c: '#8d8782', k: 0.002 },
    { id: 'lay', s: 'lathe', pts: [[3.14, 0], [2.73, 0], [2.15, 0.42], [1.58, 1], [1.06, 1.62], [0.7, 2.13], [0.48, 2.47], [0.35, 2.63]], th: 0.2, m: 'stone', c: '#4b403b', k: 0.002 },
    { s: 'lathe', pts: [[3.04, 0], [2.62, 0], [2.02, 0.27], [1.43, 0.86], [0.9, 1.5], [0.54, 2.02], [0.32, 2.35], [0.19, 2.5]], th: 0.2, m: 'stone', c: '#a89c8e', k: 0.002 },
    { s: 'lathe', pts: [[2.98, -0.51], [2.56, -0.25], [1.96, 0.19], [1.36, 0.79], [0.82, 1.44], [0.45, 1.96], [0.24, 2.29], [0.12, 2.44]], m: 'stone', c: '#6b5a4f', k: 0.002 },
    { s: 'ball', at: [0, 3.05, 0], r: [0.62, 0.42, 0.62], cut: 1, k: 0.1 },
    { s: 'box', at: [3.5, 1.5, 3.5], size: [7, 9, 7], cut: 1 },
    { id: 'cham', s: 'ball', at: [0, -1.7, 0], r: [1.55, 0.68, 1.55], m: 'glow', c: '#e83e00' },
    { id: 'duct', s: 'cyl', at: [0, 0.55, 0], r: 0.2, h: 4.5, m: 'glow', c: '#ee4a00', k: 0.3 },
    { id: 'lake', s: 'ball', at: [0, 2.62, 0], r: [0.52, 0.13, 0.52], m: 'glow', c: '#e03a00', k: 0.12 },
    { s: 'tube', pts: [[0, 0.1, 0], [-0.5, 0.35, 0.2], [-1, 0.75, 0.35]], r: 0.12, r2: 0.07, m: 'glow', c: '#ee4a00', k: 0.15 },
    { s: 'box', at: [3.53, 1.5, 3.53], size: [7, 9, 7], cut: 1 },
    { id: 'flow', s: 'tube', pts: [[-0.53, 2.85, 0.44], [-0.75, 2.52, 0.62], [-1.02, 2.02, 0.84], [-1.33, 1.47, 1.1], [-1.67, 0.97, 1.38], [-2.02, 0.57, 1.67], [-2.37, 0.27, 1.96], [-2.64, 0.12, 2.18]], r: 0.06, r2: 0.12, m: 'glow', c: '#e83e00' },
    { s: 'tube', pts: [[0.56, 2.85, -0.41], [0.78, 2.52, -0.57], [1.07, 2.02, -0.78], [1.39, 1.47, -1.01], [1.76, 0.97, -1.28], [2.12, 0.57, -1.54], [2.48, 0.27, -1.8], [2.77, 0.12, -2.01]], r: 0.06, r2: 0.12, m: 'glow', c: '#e83e00' },
    { id: 'ash', s: 'ball', at: [0.05, 3.5, -0.05], r: 0.336, m: 'matte', c: '#7b7671', k: 0 },
    { s: 'ball', at: [0.25, 4.1, -0.15], r: 0.44000000000000006, m: 'matte', c: '#86817c', k: 0.4 },
    { s: 'ball', at: [-0.1, 4.8, 0.05], r: 0.5599999999999999, m: 'matte', c: '#938e89', k: 0.4 },
    { s: 'ball', at: [0.35, 5.45, -0.1], r: 0.68, m: 'matte', c: '#9f9a95', k: 0.4 },
    { s: 'ball', at: [-0.4, 5.9, -0.3], r: 0.52, m: 'matte', c: '#aaa5a0', k: 0.4 },
    { s: 'ball', at: [0.9, 6, -0.2], r: 0.44000000000000006, m: 'matte', c: '#aaa5a0', k: 0.4 },
    { id: 'bomb', s: 'ball', at: [-1.7, 4, 0.9], r: 0.13, m: 'glow', c: '#e83e00' },
    { s: 'ball', at: [1.2, 4.4, -1.6], r: 0.1, m: 'glow', c: '#e83e00' },
    { s: 'cone', at: [-3.2, 0.45, 1.6], r: 0.3, r2: 0.01, h: 0.9, m: 'matte', c: '#2f6b3a' },
    { s: 'cone', at: [-3.4, 0.45, 0.2], r: 0.3, r2: 0.01, h: 0.9, m: 'matte', c: '#2f6b3a' },
    { s: 'cone', at: [-2.4, 0.45, 3.2], r: 0.3, r2: 0.01, h: 0.9, m: 'matte', c: '#2f6b3a' },
    { s: 'cone', at: [2.8, 0.45, -3.2], r: 0.3, r2: 0.01, h: 0.9, m: 'matte', c: '#2f6b3a' },
    { s: 'ball', at: [3, 0.1, -1.5], r: [0.3, 0.2, 0.25], m: 'stone', c: '#5b5049' }],
    l: [{ t: 'ปล่องภูเขาไฟ', on: 'lake' }, { t: 'ลาวาไหล', on: 'flow' }, { t: 'เถ้าและแก๊ส', on: 'ash' }, { t: 'กรวยภูเขาไฟ', on: 'cone' }, { t: 'ชั้นลาวากับเถ้า', on: 'lay' }, { t: 'ท่อทางเดินแมกมา', on: 'duct' }, { t: 'ห้องแมกมา', on: 'cham' }, { t: 'ชั้นหินเบื้องล่าง', on: 'rock' }, { t: 'หินภูเขาไฟ', on: 'bomb' }] } },
  { id: 'chedi', subj: 'ประวัติศาสตร์และศิลปะ', r: { t: 'เจดีย์ทรงระฆัง', sky: 'day', floor: '#8f9c6c', cam: [32, 14, 13], p: [
    { id: 'yard', s: 'box', at: [0, 0.05, 0], size: [8, 0.1, 8], rd: 0.02, m: 'stone', c: '#b3a88f' },
    { id: 'base', s: 'box', at: [0, 0.3, 0], size: [5.6, 0.4, 5.6], rd: 0.03, m: 'stone', c: '#e4ddcc' },
    { s: 'box', at: [0, 0.67, 0], size: [4.6, 0.34, 4.6], rd: 0.03, m: 'stone', c: '#e4ddcc' },
    { s: 'box', at: [0, 0.99, 0], size: [3.9, 0.3, 3.9], rd: 0.03, m: 'stone', c: '#e4ddcc' },
    { id: 'steps', s: 'box', at: [0, 0.18, 3], size: [1.3, 0.16, 0.5], rd: 0.02, m: 'stone', c: '#d3cab5' },
    { s: 'box', at: [0, 0.26, 2.7], size: [1.3, 0.32, 0.5], rd: 0.02, m: 'stone', c: '#d3cab5' },
    { id: 'lotus', s: 'lathe', at: [0, 1.14, 0], pts: [[0, 0], [1.9, 0], [1.94, 0.07], [1.84, 0.15], [1.62, 0.2], [1.58, 0.3], [1.72, 0.4], [1.78, 0.5], [1.7, 0.58], [1.5, 0.64], [1.36, 0.66]], m: 'matte', c: '#f1ece0' },
    { id: 'bell', s: 'lathe', at: [0, 1.8, 0], pts: [[0, 0], [1.37, 0], [1.4, 0.1], [1.36, 0.4], [1.24, 0.8], [1.04, 1.2], [0.78, 1.55], [0.52, 1.82], [0.36, 2], [0.3, 2.1]], m: 'matte', c: '#f1ece0' },
    { s: 'torus', at: [0, 1.92, 0], R: 1.38, r: 0.05, m: 'metal', c: '#d9a62e' },
    { id: 'harm', s: 'box', at: [0, 4.12, 0], size: [0.9, 0.5, 0.9], rd: 0.03, m: 'matte', c: '#f1ece0' },
    { s: 'box', at: [0, 4.42, 0], size: [1.08, 0.1, 1.08], rd: 0.03, m: 'metal', c: '#d9a62e' },
    { s: 'box', at: [0, 3.9, 0], size: [1.08, 0.1, 1.08], rd: 0.03, m: 'metal', c: '#d9a62e' },
    { id: 'rings', s: 'lathe', at: [0, 4.5, 0], pts: [[0.45, 0], [0.42, 0.15], [0.41, 0.17], [0.37, 0.32], [0.36, 0.34], [0.32, 0.49], [0.32, 0.51], [0.28, 0.66], [0.27, 0.68], [0.24, 0.83], [0.23, 0.85], [0.19, 1]], m: 'metal', c: '#d9a62e' },
    { id: 'bud', s: 'lathe', at: [0, 5.52, 0], pts: [[0, 0], [0.17, 0], [0.2, 0.1], [0.17, 0.32], [0.11, 0.58], [0.06, 0.84], [0.02, 1.08], [0, 1.16]], m: 'metal', c: '#d9a62e' },
    { id: 'gem', s: 'ball', at: [0, 6.72, 0], r: 0.07, m: 'gloss', c: '#fff6dc' },
    { id: 'small', s: 'lathe', at: [-2.45, 0.5, -2.45], pts: [[0, 0], [0.3, 0], [0.32, 0.1], [0.27, 0.35], [0.2, 0.55], [0.12, 0.72], [0.07, 0.8], [0.05, 1], [0.03, 1.25], [0.005, 1.4]], m: 'matte', c: '#f1ece0' },
    { s: 'lathe', at: [2.45, 0.5, -2.45], pts: [[0, 0], [0.3, 0], [0.32, 0.1], [0.27, 0.35], [0.2, 0.55], [0.12, 0.72], [0.07, 0.8], [0.05, 1], [0.03, 1.25], [0.005, 1.4]], m: 'matte', c: '#f1ece0' },
    { s: 'lathe', at: [-2.45, 0.5, 2.45], pts: [[0, 0], [0.3, 0], [0.32, 0.1], [0.27, 0.35], [0.2, 0.55], [0.12, 0.72], [0.07, 0.8], [0.05, 1], [0.03, 1.25], [0.005, 1.4]], m: 'matte', c: '#f1ece0' },
    { s: 'lathe', at: [2.45, 0.5, 2.45], pts: [[0, 0], [0.3, 0], [0.32, 0.1], [0.27, 0.35], [0.2, 0.55], [0.12, 0.72], [0.07, 0.8], [0.05, 1], [0.03, 1.25], [0.005, 1.4]], m: 'matte', c: '#f1ece0' }],
    l: [{ t: 'ฐานเขียง', on: 'base' }, { t: 'บันได', on: 'steps' }, { t: 'ฐานบัว', on: 'lotus' }, { t: 'องค์ระฆัง', on: 'bell' }, { t: 'บัลลังก์', on: 'harm' }, { t: 'ปล้องไฉน', on: 'rings' }, { t: 'ปลียอด', on: 'bud' }, { t: 'เม็ดน้ำค้าง', on: 'gem' }, { t: 'เจดีย์ประจำมุม', on: 'small' }, { t: 'ลานประทักษิณ', on: 'yard' }] } },
  { id: 'shop', subj: 'ธุรกิจ', r: { t: 'ร้านค้าเล็ก', sky: 'studio', floor: '#cfc7ba', cam: [30, 20, 7.4], p: [
    { id: 'floor', s: 'box', at: [0, 0.05, 0], size: [5.6, 0.1, 4.4], rd: 0.02, m: 'stone', c: '#d8cdbb' },
    { s: 'box', at: [0, 1.7, -1.97], size: [5.6, 3.2, 0.14], m: 'matte', c: '#efe3cc' },
    { s: 'box', at: [-2.73, 1.7, 0.1], size: [0.14, 3.2, 4.2], m: 'matte', c: '#e6d8bd' },
    { id: 'shelf', s: 'box', at: [-0.3, 1.5, -1.65], size: [3.8, 2.8, 0.5], rd: 0.02, m: 'wood', c: '#9a6a3c' },
    { s: 'box', at: [-0.3, 0.6, -1.55], size: [3.5, 0.62, 0.6], cut: 1 },
    { s: 'box', at: [-0.3, 1.38, -1.55], size: [3.5, 0.62, 0.6], cut: 1 },
    { s: 'box', at: [-0.3, 2.16, -1.55], size: [3.5, 0.62, 0.6], cut: 1 },
    { s: 'box', at: [-1.2, 0.49, -1.6], size: [0.55, 0.4, 0.38], rd: 0.02, m: 'cloth', c: '#c9a46a' },
    { s: 'box', at: [-0.55, 0.49, -1.6], size: [0.55, 0.4, 0.38], rd: 0.02, m: 'cloth', c: '#b98e52' },
    { id: 'goods', s: 'lathe', at: [-1.3, 1.07, -1.6], pts: [[0, 0], [0.15, 0], [0.16, 0.36], [0.07, 0.5], [0.055, 0.62], [0, 0.62]], m: 'gloss', c: '#d8382f' },
    { s: 'lathe', at: [-0.9, 1.07, -1.6], pts: [[0, 0], [0.15, 0], [0.16, 0.36], [0.07, 0.5], [0.055, 0.62], [0, 0.62]], m: 'gloss', c: '#2f9a52' },
    { s: 'lathe', at: [-0.5, 1.07, -1.6], pts: [[0, 0], [0.15, 0], [0.16, 0.36], [0.07, 0.5], [0.055, 0.62], [0, 0.62]], m: 'gloss', c: '#2d6fd0' },
    { s: 'lathe', at: [0.5, 1.07, -1.6], pts: [[0, 0], [0.13, 0], [0.14, 0.3], [0.05, 0.42], [0.045, 0.52], [0, 0.52]], m: 'glass', c: '#c8f0d8' },
    { s: 'cyl', at: [-1.2, 2.1, -1.6], r: 0.17, h: 0.5, rd: 0.02, m: 'metal', c: '#f0b52b' },
    { s: 'cyl', at: [-0.75, 2.1, -1.6], r: 0.17, h: 0.5, rd: 0.02, m: 'metal', c: '#e8742c' },
    { s: 'cyl', at: [0.6, 2.1, -1.6], r: 0.17, h: 0.5, rd: 0.02, m: 'metal', c: '#7d52c9' },
    { id: 'counter', s: 'box', at: [0.3, 0.6, 0.55], size: [3.2, 1, 0.9], rd: 0.03, m: 'wood', c: '#8a5a32' },
    { s: 'box', at: [0.3, 1.14, 0.55], size: [3.5, 0.08, 1.15], rd: 0.02, m: 'gloss', c: '#f2efe9' },
    { id: 'till', s: 'box', at: [1.35, 1.34, 0.5], size: [0.8, 0.32, 0.6], rd: 0.04, m: 'gloss', c: '#343a46' },
    { s: 'box', at: [1.35, 1.7, 0.3], size: [0.6, 0.34, 0.04], rd: 0.01, rot: [-15, 0, 0], m: 'gloss', c: '#1b2a4a' },
    { id: 'coin', s: 'cyl', at: [0.1, 1.2, 0.95], r: 0.13, h: 0.04, rd: 0.01, m: 'metal', c: '#d9a93a' },
    { s: 'cyl', at: [0.11, 1.24, 0.95], r: 0.13, h: 0.04, rd: 0.01, m: 'metal', c: '#c8ccd2' },
    { s: 'cyl', at: [0.12, 1.28, 0.95], r: 0.13, h: 0.04, rd: 0.01, m: 'metal', c: '#d9a93a' },
    { id: 'cash', s: 'box', at: [0.55, 1.2, 0.9], size: [0.4, 0.03, 0.2], rot: [0, 12, 0], m: 'matte', c: '#5ea06f' },
    { s: 'box', at: [0.56, 1.23, 0.9], size: [0.4, 0.03, 0.2], rot: [0, -6, 0], m: 'matte', c: '#d6b44a' },
    { id: 'basket', s: 'cyl', at: [-0.85, 1.3, 0.5], r: 0.36, h: 0.24, rd: 0.03, m: 'wood', c: '#b98448' },
    { s: 'cyl', at: [-0.85, 1.4, 0.5], r: 0.31, h: 0.24, cut: 1 },
    { s: 'ball', at: [-0.98, 1.46, 0.42], r: 0.15, m: 'skin', c: '#d6342a' },
    { s: 'ball', at: [-0.74, 1.46, 0.58], r: 0.15, m: 'skin', c: '#f08a1c' },
    { s: 'ball', at: [-0.86, 1.46, 0.35], r: 0.15, m: 'skin', c: '#6aa84a' },
    { id: 'bag', s: 'box', at: [-1.45, 1.53, 0.6], size: [0.6, 0.7, 0.32], rd: 0.03, m: 'cloth', c: '#2f8f6b' },
    { s: 'torus', at: [-1.45, 1.9, 0.6], R: 0.2, r: 0.025, rot: [90, 0, 0], m: 'cloth', c: '#2f8f6b' },
    { id: 'sign', s: 'box', at: [0.3, 3.45, -1.97], size: [2.4, 0.6, 0.12], rd: 0.04, m: 'gloss', c: '#1f8a8a' },
    { s: 'box', at: [0.3, 3.45, -1.9], size: [2.1, 0.3, 0.12], rd: 0.03, m: 'gloss', c: '#f3e8c8' },
    { id: 'lamp', s: 'cone', at: [0.3, 3, 0.4], r: 0.45, r2: 0.12, h: 0.32, m: 'metal', c: '#d94a3a' },
    { s: 'ball', at: [0.3, 2.82, 0.4], r: 0.14, m: 'glow', c: '#ffe08a' },
    { s: 'cyl', at: [0.3, 3.4, 0.4], r: 0.012, h: 0.8, m: 'matte', c: '#333' }],
    l: [{ t: 'ป้ายร้าน', on: 'sign' }, { t: 'โคมไฟ', on: 'lamp' }, { t: 'ชั้นวางสินค้า', on: 'shelf' }, { t: 'สินค้า', on: 'goods' }, { t: 'เคาน์เตอร์ขาย', on: 'counter' }, { t: 'เครื่องคิดเงิน', on: 'till' }, { t: 'เงินสด', on: 'cash' }, { t: 'ตะกร้าผลไม้', on: 'basket' }, { t: 'ถุงสินค้า', on: 'bag' }] } },
  { id: 'lens', subj: 'ฟิสิกส์', r: { t: 'เลนส์นูนกับเทียนไข', sky: 'studio', floor: '#b8b3aa', cam: [16, 12, 6.2], p: [
    { id: 'rail', s: 'box', at: [0, 0.07, 0], size: [6.4, 0.14, 0.34], rd: 0.03, m: 'metal', c: '#8d949e' },
    { s: 'box', at: [2.4, 0.2, 0], size: [0.5, 0.12, 0.46], rd: 0.03, m: 'matte', c: '#2c3038' },
    { s: 'box', at: [0, 0.2, 0], size: [0.5, 0.12, 0.46], rd: 0.03, m: 'matte', c: '#2c3038' },
    { s: 'box', at: [-1.71, 0.2, 0], size: [0.5, 0.12, 0.46], rd: 0.03, m: 'matte', c: '#2c3038' },
    { id: 'candle', s: 'cyl', at: [2.4, 0.71, 0], r: 0.18, h: 0.9, rd: 0.03, m: 'skin', c: '#f3ead2' },
    { s: 'cyl', at: [2.4, 1.19, 0], r: 0.012, h: 0.1, m: 'matte', c: '#2a2420' },
    { id: 'flame', s: 'ball', at: [2.4, 1.34, 0], r: [0.07, 0.17, 0.07], m: 'glow', c: '#ffa63a' },
    { s: 'ball', at: [2.4, 1.3, 0], r: [0.035, 0.08, 0.035], m: 'glow', c: '#fff2b0' },
    { id: 'lens', s: 'ball', at: [0, 1.1, 0], r: [0.12, 0.72, 0.72], m: 'glass', c: '#e6f3ff' },
    { s: 'torus', at: [0, 1.1, 0], R: 0.74, r: 0.035, rot: [0, 0, 90], m: 'metal', c: '#3d434b' },
    { s: 'cyl', at: [0, 0.34, 0], r: 0.045, h: 0.16, m: 'metal', c: '#3d434b' },
    { id: 'screen', s: 'box', at: [-1.71, 1.15, 0], size: [0.04, 1.5, 1.1], rd: 0.01, m: 'matte', c: '#f4f4f1' },
    { s: 'cyl', at: [-1.71, 0.34, 0], r: 0.045, h: 0.16, m: 'metal', c: '#3d434b' },
    { id: 'image', s: 'box', at: [-1.68, 1.42, 0], size: [0.012, 0.56, 0.26], m: 'matte', c: '#cdb98a' },
    { id: 'iflame', s: 'ball', at: [-1.68, 0.98, 0], r: [0.012, 0.12, 0.05], m: 'glow', c: '#ff9a2e' },
    { id: 'axis', s: 'tube', pts: [[-2.7, 1.1, 0], [3.2, 1.1, 0]], r: 0.007, m: 'matte', c: '#9aa3ad' },
    { id: 'f', s: 'ball', at: [1, 1.1, 0], r: 0.05, m: 'gloss', c: '#3b82f6' },
    { s: 'ball', at: [-1, 1.1, 0], r: 0.05, m: 'gloss', c: '#3b82f6' },
    { s: 'ball', at: [2, 1.1, 0], r: 0.04, m: 'gloss', c: '#f5b72e' },
    { s: 'ball', at: [-2, 1.1, 0], r: 0.04, m: 'gloss', c: '#f5b72e' },
    { id: 'r1', s: 'tube', pts: [[2.4, 1.5, 0], [0, 1.5, 0], [-1.71, 0.81, 0]], r: 0.014, m: 'glow', c: '#ff5a4a' },
    { id: 'r2', s: 'tube', pts: [[2.4, 1.5, 0], [0, 1.1, 0], [-1.71, 0.81, 0]], r: 0.014, m: 'glow', c: '#ffd23a' },
    { id: 'r3', s: 'tube', pts: [[2.4, 1.5, 0], [0, 0.81, 0], [-1.71, 0.81, 0]], r: 0.014, m: 'glow', c: '#ff8a2e' }],
    l: [{ t: 'เทียนไข (วัตถุ)', on: 'candle' }, { t: 'เปลวไฟ', on: 'flame' }, { t: 'เลนส์นูน', on: 'lens' }, { t: 'ฉากรับภาพ', on: 'screen' }, { t: 'ภาพจริงหัวกลับ', on: 'image' }, { t: 'แกนหลัก', on: 'axis' }, { t: 'จุดโฟกัส', on: 'f' }, { t: 'รังสีขนานแกนหลัก', on: 'r1' }, { t: 'รังสีผ่านกึ่งกลางเลนส์', on: 'r2' }, { t: 'รังสีผ่านจุดโฟกัส', on: 'r3' }, { t: 'รางวางอุปกรณ์', on: 'rail' }] } }
];
const RCD = { cards: [], log: [] };
function rcPh(t) { return String(t).split(/ (?!ๆ)/).map((w) => '<span class="nowrap">' + esc(w) + '</span>').join(' '); }
function rcStyle() {
  if ($('#rcStyle')) return;
  const s = document.createElement('style'); s.id = 'rcStyle';
  s.textContent = '#rcSheet .panel{max-width:1100px}.rcgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px;margin:10px 0}'
    + '.rccard{border:1px solid rgba(120,130,150,.35);border-radius:12px;padding:8px;min-width:0}.rccard h4{margin:2px 4px 6px;font-size:15px}.rccard .rcsub{font-weight:400;opacity:.7;font-size:13px}'
    + '.rchost{position:relative;border-radius:8px;overflow:hidden;background:#dfe3ea}.rccv{display:block;width:100%;cursor:grab}.rccv:active{cursor:grabbing}'
    + '.rcmeta{font-size:12.5px;opacity:.85;margin:6px 4px;line-height:1.5}.rcrow{display:flex;flex-wrap:wrap;gap:6px;margin:4px}.rcsrc{width:100%;box-sizing:border-box;min-height:140px;font:12px/1.4 ui-monospace,monospace;margin-top:6px}'
    + '.rcask{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.rcask input{flex:1 1 220px;min-width:0;font-size:16px;padding:8px 10px;border-radius:8px;border:1px solid rgba(120,130,150,.5);background:transparent;color:inherit}'
    + '.rcwarn{color:#a5551b;font-size:12.5px;margin:4px}#rcText{width:100%;box-sizing:border-box;min-height:120px;font:12px/1.4 ui-monospace,monospace}'
    + '@media (max-width:600px){.rcgrid{grid-template-columns:1fr}}';
  document.head.appendChild(s);
}
function rcSheet() {
  let sh = $('#rcSheet'); if (sh) return sh;
  rcStyle();
  sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'rcSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel wide" role="dialog" aria-label="ภาพจากสูตร"><div class="histtop"><h2>ภาพจากสูตร (ทดลอง)</h2><button class="btn" id="bRcClose" type="button">ปิด</button></div>'
    + '<div class="note">' + rcPh('ทุกภาพวาดในเครื่องนี้จากสูตรสั้น ๆ ไม่ใช้ตัวสร้างภาพ ลากเพื่อหมุน สองนิ้วหรือล้อเมาส์เพื่อย่อขยาย แตะสองครั้งกลับมุมเดิม') + '</div>'
    + '<div class="rcask"><input id="rcAsk" type="text" maxlength="300" placeholder="อยากเห็นอะไร เช่น หัวใจมนุษย์ ระบบสุริยะ ปราสาทขอม" aria-label="อยากเห็นอะไร"><button class="btn solid" id="bRcAsk" type="button">ให้ AI ประกอบภาพ</button></div>'
    + '<div id="rcAskMsg"></div><div class="rcgrid" id="rcGrid"></div>'
    + '<h3>ผลวัด</h3><div class="note">' + rcPh('กด ทดสอบความลื่น ภาพแรกจะหมุนเองสามวินาที แล้วกด คัดลอกผล ส่งให้ผู้พัฒนา') + '</div>'
    + '<div class="row2"><button class="btn" id="bRcBench" type="button">ทดสอบความลื่น</button><button class="btn" id="bRcCopy" type="button">คัดลอกผล</button></div><textarea id="rcText" readonly aria-label="ผลวัด"></textarea></div>';
  document.body.appendChild(sh);
  $('#bRcClose').onclick = () => { sh.hidden = true; };
  $('#bRcAsk').onclick = () => rcAsk();
  $('#rcAsk').addEventListener('keydown', (e) => { if (e.key === 'Enter') rcAsk(); });
  $('#bRcBench').onclick = () => rcBench();
  $('#bRcCopy').onclick = () => { const t = $('#rcText'); t.value = rcReport(); const done = () => toast('คัดลอกผลแล้ว'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done, () => { t.select(); try { document.execCommand('copy'); done(); } catch (x) { /* by hand */ } }); else { t.select(); try { document.execCommand('copy'); done(); } catch (x) { /* by hand */ } } };
  return sh;
}
function rcOpen() {
  const sh = rcSheet(); sh.hidden = false;
  if (!RCD.cards.length) RC_SAMPLES.forEach((s) => rcCard(s.r, s.subj)); else RCD.cards.forEach((c) => rcMeta(c));
  rcShowText();
}
/* one card: the picture, its numbers, and its recipe to read and change */
function rcCard(r0, subj, first) {
  const c = rcCheck(r0); if (c.err) return null;
  const r = c.r, card = document.createElement('div'); card.className = 'rccard';
  const h = document.createElement('h4'); h.textContent = r.t || 'ภาพ'; if (subj) { const sp = document.createElement('span'); sp.className = 'rcsub'; sp.textContent = ' ' + subj; h.appendChild(sp); }
  const host = document.createElement('div'); host.className = 'rchost';
  const meta = document.createElement('div'); meta.className = 'rcmeta';
  const row = document.createElement('div'); row.className = 'rcrow';
  const bSrc = document.createElement('button'); bSrc.className = 'btn'; bSrc.type = 'button'; bSrc.textContent = 'ดูสูตร';
  row.appendChild(bSrc); card.append(h, host, meta, row);
  const grid = $('#rcGrid'); if (first) grid.insertBefore(card, grid.firstChild); else grid.appendChild(card);
  const rec = { r, subj, card, host, meta, warn: c.warn, v: null };
  rec.v = rcView(host, r);
  bSrc.onclick = () => rcSrc(rec, bSrc);
  if (c.warn.length) { const w = document.createElement('div'); w.className = 'rcwarn'; w.textContent = c.warn.join(' '); card.appendChild(w); }
  RCD.cards[first ? 'unshift' : 'push'](rec); rcMeta(rec);
  return rec;
}
/* the numbers of a picture, read from the view defensively: any of them may be missing (an older or a simpler renderer) or null */
function rcNum(x) { return typeof x === 'number' && isFinite(x) ? x : null; }
function rcMs(x) { x = rcNum(x); return x == null ? null : (x < 10 ? Math.round(x * 10) / 10 : Math.round(x)); }
function rcU(x, unit) { return x + '\u00a0' + unit; }
function rcTimes(v) {
  const w = v || {};
  return { queue: rcMs(w.queue), cms: rcMs(w.cms), first: rcMs(w.first), full: rcMs(w.full), spp: rcNum(w.spp), cpu: !!w.cpu, gpu: typeof w.gpu === 'string' ? w.gpu : '', bench: w.bench && rcNum(w.bench.fps) != null ? w.bench : null };
}
function rcMeta(rec) {
  const T = rcTimes(rec.v), kb = (rcSize(rec.r) / 1024).toFixed(1);
  const t = ['สูตร ' + rcU(kb, 'KB'), 'ชิ้นส่วน ' + rcU(rec.r.p.length, 'ชิ้น')];
  if (T.queue != null) t.push('รอคิว ' + rcU(T.queue, 'ms'));
  if (T.cms != null) t.push('เตรียมตัววาด ' + rcU(T.cms, 'ms'));
  if (T.first != null && T.first > 0) t.push('ภาพแรก ' + rcU(T.first, 'ms'));
  if (T.full != null && T.full > 0) t.push('ภาพคมเต็มที่ ' + rcU(T.full, 'ms'));
  if (T.spp != null && T.spp > 0) t.push(rcU(Math.round(T.spp), 'ตัวอย่างต่อจุด'));
  if (T.cpu) t.push('เครื่องนี้ไม่มี WebGL ได้ภาพนิ่ง');
  if (T.bench) t.push('หมุน ' + rcU(T.bench.fps, 'ภาพต่อวินาที') + (T.bench.px ? ' ที่ ' + rcU(T.bench.px, 'จุด') : ''));
  rec.meta.innerHTML = rcPh(t.join(' · ')).replace(/ · /g, ' <span aria-hidden="true">·</span> ');
  const sh = $('#rcSheet'), open = sh && !sh.hidden;
  /* while the picture is still getting sharper the numbers are read again; a sheet that is closed stops (rcOpen starts them again) */
  if (open && !(T.full > 0) && !T.cpu) setTimeout(() => { if (rec.card.isConnected) rcMeta(rec); }, 400);
  else if (open) rcShowText();
}
function rcSrc(rec, btn) {
  let box = rec.card.querySelector('.rcsrcbox');
  if (box) { box.remove(); btn.textContent = 'ดูสูตร'; return; }
  box = document.createElement('div'); box.className = 'rcsrcbox';
  const ta = document.createElement('textarea'); ta.className = 'rcsrc'; ta.value = JSON.stringify(rec.r); ta.setAttribute('aria-label', 'สูตรของภาพ');
  const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = 'วาดใหม่จากสูตรนี้';
  const msg = document.createElement('div'); msg.className = 'rcwarn';
  b.onclick = () => {
    const c = rcCheck(ta.value); if (c.err) { msg.textContent = c.err; return; }
    msg.textContent = c.warn.join(' ');
    rec.r = c.r; rec.v.cv.remove(); rec.v = rcView(rec.host, c.r); rec.card.querySelector('h4').firstChild.textContent = c.r.t || 'ภาพ'; rcMeta(rec);
  };
  box.append(ta, b, msg); rec.card.appendChild(box); btn.textContent = 'ซ่อนสูตร';
}
/* words to a recipe: the AI writes it, the app checks every number before drawing */
async function rcAsk() {
  const q = String($('#rcAsk').value || '').trim(), out = $('#rcAskMsg');
  if (!q) { $('#rcAsk').focus(); return; }
  if (!needAI('gen')) return;
  waitLine(out, 'AI กำลังเขียนสูตรภาพ', true); $('#bRcAsk').disabled = true;
  const t0 = performance.now();
  try {
    const res = await AI.run('gen', rcPrompt(q), { maxTokens: 4000, noNotation: true });
    const c = rcCheck(typeof res === 'string' ? res : String((res && res.text) || ''));
    if (c.err) { out.innerHTML = '<div class="note err">' + rcPh(c.err + ' ลองบอกใหม่อีกครั้ง') + '</div>'; RCD.log.push({ q, err: c.err }); return; }
    const rec = rcCard(c.r, 'จาก AI', true); RCD.log.push({ q, ms: Math.round(performance.now() - t0), kb: rcSize(c.r), parts: c.r.p.length, warn: c.warn.length, rec });
    out.innerHTML = '<div class="note">' + rcPh('ได้สูตร ' + (rcSize(c.r) / 1024).toFixed(1) + ' KB ใน ' + ((performance.now() - t0) / 1000).toFixed(1) + ' วินาที') + '</div>';
    if (rec) rec.card.scrollIntoView({ block: 'nearest' });
  } catch (e) { out.innerHTML = e && e.code === 'cancelled' ? '' : '<div class="note err">' + rcPh('AI ประกอบภาพไม่สำเร็จ ' + aiErr(e)) + '</div>'; }
  finally { $('#bRcAsk').disabled = false; rcShowText(); }
}
async function rcBench() {
  const rec = RCD.cards[0]; if (!rec) return;
  const b = $('#bRcBench'); b.disabled = true; b.textContent = 'กำลังหมุน';
  rec.card.scrollIntoView({ block: 'nearest' });
  rec.v.bench = await rcSpin(rec.v, 3000);
  b.disabled = false; b.textContent = 'ทดสอบความลื่น'; rcMeta(rec);
}
/* the name of the graphics card: from a picture that knows it, else asked from WebGL (the extension may be hidden, then it is said) */
function rcGpuName() {
  for (const c of RCD.cards) { const g = rcTimes(c.v).gpu; if (g) return g; }
  const probe = (gl) => { try { const d = gl && gl.getExtension('WEBGL_debug_renderer_info'); return d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { return ''; } };
  let n = '';
  try { if (RC.gl) n = probe(RC.gl); } catch (e) { /* fall through */ }
  return n;
}
/* what WebGL this browser gives, tried on small canvases that are let go at once */
function rcGlProbe() {
  const o = { gl1: false, gl2: false, name: '' };
  const one = (kind) => {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 8;
      const gl = cv.getContext(kind);
      if (!gl) return false;
      if (!o.name) { try { const d = gl.getExtension('WEBGL_debug_renderer_info'); if (d) o.name = String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)); } catch (e) { /* hidden */ } }
      try { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { /* kept */ }
      return true;
    } catch (e) { return false; }
  };
  o.gl1 = one('webgl') || one('experimental-webgl'); o.gl2 = one('webgl2');
  return o;
}
function rcReport() {
  const U = (x, unit) => (x == null ? '-' : rcU(x, unit));
  const ver = typeof VERSION !== 'undefined' ? VERSION : '';
  const o = ['BURIN ภาพจากสูตร รุ่น ' + ver, 'เบราว์เซอร์: ' + navigator.userAgent];
  o.push('จอ: ' + screen.width + '\u00a0x\u00a0' + screen.height + '\u00a0จุด อัตราส่วนพิกเซล ' + (window.devicePixelRatio || 1) + ' หน้าต่าง ' + window.innerWidth + '\u00a0x\u00a0' + window.innerHeight + '\u00a0จุด');
  let gl = null; try { gl = rcGlProbe(); } catch (e) { gl = null; }
  const gpu = rcGpuName() || (gl && gl.name) || '';
  o.push('WebGL: ' + (RC.noGL || (gl && !gl.gl1 && !gl.gl2) ? 'ไม่มี' : (RC.gl || (gl && gl.gl1)) ? 'มี' : 'ยังไม่ได้ลอง') + (gl ? ' (WebGL\u00a01 ' + (gl.gl1 ? 'มี' : 'ไม่มี') + ', WebGL\u00a02 ' + (gl.gl2 ? 'มี' : 'ไม่มี') + ')' : ''));
  o.push('การ์ดจอ: ' + (gpu || 'เบราว์เซอร์ไม่บอก'));
  RCD.cards.forEach((c) => {
    const T = rcTimes(c.v), b = T.bench;
    o.push((c.r.t || 'ภาพ') + ': สูตร ' + U(rcSize(c.r), 'ไบต์') + ', ' + U(c.r.p.length, 'ชิ้น') + ', รอคิว ' + U(T.queue, 'ms') + ', เตรียมตัววาด ' + U(T.cms, 'ms')
      + ', ภาพแรก ' + U(T.first > 0 ? T.first : null, 'ms') + ', คมเต็มที่ ' + U(T.full > 0 ? T.full : null, 'ms') + ', ตัวอย่างต่อจุด ' + (T.spp != null ? Math.round(T.spp) : '-')
      + (T.cpu ? ', ภาพนิ่งไม่มี WebGL' : '') + ', หมุน ' + (b ? rcU(b.fps, 'ภาพต่อวินาที') + (b.px ? ' ที่ ' + rcU(b.px, 'จุด') : '') : '-'));
  });
  RCD.log.forEach((x) => o.push('AI: ' + x.q + (x.err ? ' ผิด ' + x.err : ' ' + rcU(x.ms, 'ms') + ', ' + rcU(x.kb, 'ไบต์') + ', ' + rcU(x.parts, 'ชิ้น'))));
  return o.join('\n');
}
function rcShowText() { const t = $('#rcText'); if (t) t.value = rcReport(); }

