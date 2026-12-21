/* BURIN part: recipe (loaded when first used) */
/* Pictures from a recipe (task 3.7, the part m/recipe.js, switched off with "recipe" in flags.json).
   A picture is a short recipe (JSON, well under a few KB): parts made of a few general shapes that can build anything
   (ball, rounded box, cylinder, cone, ring, tube along points, a profile turned round an axis, an outline pushed into
   depth, joined smoothly or carved out of each other), each with a place, a turn, a material and a colour, the sky,
   the camera, and labels pinned to parts. The app draws it on this device with a small ray marcher in WebGL 1: the
   shader is written for each recipe, so a picture costs only the shapes it has. Glass and liquid bend the light by
   their index of refraction, metal and gloss reflect the sky, shadows are soft. A finger, pen or mouse turns it; the
   Thai labels follow their parts because the app knows where every part is. Only pictures on screen are drawn;
   while turning a smaller picture is drawn and scaled to keep the frames coming, the full one comes in strips once
   it stops, and the still stays as a picture. A device without WebGL gets a still drawn from the same shapes in
   JavaScript (rcCpu).
   rcCheck(text or object) gives { r, warn } or { err }: every number clamped, unknown shapes and fields dropped,
   labels cleaned. rcView(host, recipe) makes a picture that turns. rcPrompt(words) is what the AI is asked. */
const RC_V = 1;
const RC_SHAPES = { ball: 1, box: 1, cyl: 1, cone: 1, torus: 1, tube: 1, lathe: 1, slab: 1 };
const RC_MATS = ['matte', 'gloss', 'metal', 'glass', 'liquid', 'skin', 'cloth', 'wood', 'stone', 'glow'];
const RC_SEE = { glass: 1, liquid: 1 };
const RC_MAXP = 40, RC_MAXL = 12, RC_MAXB = 16000;
/* the sky: [top, horizon, ground, light colour, light direction, the light around, floor] */
const RC_SKY = {
  studio: ['#dfe5ee', '#f1f3f7', '#8d8f96', [1.55, 1.5, 1.42], [0.55, 0.8, 0.45], 0.62, '#e6e2dc'],
  day: ['#4f8fe0', '#cfe3f7', '#7d7a6e', [1.7, 1.6, 1.45], [0.5, 0.75, 0.35], 0.55, '#cbbf9e'],
  dusk: ['#3c3d6e', '#f0a060', '#4a3a36', [1.7, 1.15, 0.8], [-0.6, 0.35, 0.55], 0.45, '#6e5a4a'],
  night: ['#0d1424', '#2a3550', '#15161a', [0.75, 0.85, 1.15], [0.4, 0.7, 0.3], 0.35, '#2b2e36']
};
const RC_SYMS = /[\u2190-\u21ff\u27f0-\u27ff\u2900-\u297f\u2b00-\u2bff\u2600-\u27bf\ufe0f\u200b]|[\ud83c-\ud83e][\udc00-\udfff]/g;
const RC = { gl: null, cv: null, lost: false, progs: new Map(), views: [], raf: 0, scale: 0.5, last: 0, io: null, ro: null, cache: new Map(), noGL: false };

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

/* what the AI is asked: the recipe and nothing else (the AI's language is added by AI.run) */
function rcPrompt(words) {
  return 'Compose a 3D picture of: ' + String(words).slice(0, 600) + '\n'
    + 'It is drawn by an app from simple shapes, so build the thing from parts the way a sculptor would, recognisable and true to the subject, with a few parts for the details that matter for learning. No text, letters or numbers inside the picture.\n'
    + 'Answer with ONE JSON object only, no other words:\n'
    + '{"t":"short title","sky":"studio|day|dusk|night","floor":"#rrggbb" or 0 for no floor,"cam":[yaw degrees,pitch degrees,0],"p":[parts],"l":[labels]}\n'
    + 'A part: {"id":"name","s":"shape","at":[x,y,z],"rot":[x,y,z degrees],"m":"material","c":"#rrggbb", sizes}\n'
    + 'Units: the main object is 2 to 5 tall, y is up, the floor is y=0 and things stand on it.\n'
    + 'Shapes and their sizes:\n'
    + ' ball  "r": radius, or [rx,ry,rz] for an egg or a lens\n'
    + ' box   "size":[w,h,d], "rd": edge rounding\n'
    + ' cyl   "r", "h" (upright along y, centred on at), "rd"\n'
    + ' cone  "r" bottom radius, "r2" top radius, "h"\n'
    + ' torus "R" ring radius, "r" thickness (the ring lies flat, around y)\n'
    + ' tube  "pts":[[x,y,z],...] 2 to 8 points from at, "r", "r2" radius at the end (pipes, veins, legs, lava flows)\n'
    + ' lathe "pts":[[radius,y],...] 2 to 12 points of a profile turned around y from at; "th": wall thickness for a hollow vessel, leave it out for a solid (vases, flasks, domes, bells, bottles)\n'
    + ' slab  "pts":[[x,y],...] 3 to 12 corners of an outline in the xy plane, "d": depth along z, "rd" (roofs, leaves, signs, prisms)\n'
    + '"k":0.05 to 0.5 blends this part smoothly into the part just before it (organic forms); "cut":1 carves this part out of the part just before it.\n'
    + 'Materials: matte gloss metal glass liquid skin (soft tissue, wax, fruit) cloth wood stone glow (flame, lava, light).\n'
    + 'Liquid in a vessel: make the liquid a little smaller than the inside of the vessel. At most 40 parts.\n'
    + 'Labels: up to 12, {"t":"short label","on":"part id"}, in the language of the request; name the parts a learner should know.\n'
    + 'Example: {"t":"Beaker of water","sky":"studio","p":[{"id":"beaker","s":"lathe","pts":[[0,0.02],[0.9,0.02],[0.92,0.1],[0.92,2],[1,2.08]],"th":0.05,"m":"glass"},{"id":"water","s":"cyl","r":0.85,"h":1.1,"at":[0,0.62,0],"m":"liquid","c":"#5aa8ff"}],"l":[{"t":"beaker","on":"beaker"},{"t":"water","on":"water"}]}';
}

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
  let lo, hi;
  const e = (a) => [a.map((x) => -x), a];
  if (p.s === 'ball') [lo, hi] = e(Array.isArray(p.r) ? p.r : [p.r, p.r, p.r]);
  else if (p.s === 'box') [lo, hi] = e(p.size.map((x) => x / 2));
  else if (p.s === 'cyl') [lo, hi] = e([p.r, p.h / 2, p.r]);
  else if (p.s === 'cone') { const m = Math.max(p.r, p.r2); [lo, hi] = e([m, p.h / 2, m]); }
  else if (p.s === 'torus') [lo, hi] = e([p.R + p.r, p.r, p.R + p.r]);
  else if (p.s === 'tube') { const m = Math.max(p.r, p.r2 || p.r); lo = [0, 1, 2].map((a) => Math.min.apply(null, p.pts.map((v) => v[a])) - m); hi = [0, 1, 2].map((a) => Math.max.apply(null, p.pts.map((v) => v[a])) + m); }
  else if (p.s === 'lathe') { const m = Math.max.apply(null, p.pts.map((v) => v[0])) + (p.th || 0), ys = p.pts.map((v) => v[1]); lo = [-m, Math.min.apply(null, ys) - (p.th || 0), -m]; hi = [m, Math.max.apply(null, ys) + (p.th || 0), m]; }
  else { lo = [Math.min.apply(null, p.pts.map((v) => v[0])), Math.min.apply(null, p.pts.map((v) => v[1])), -p.d / 2]; hi = [Math.max.apply(null, p.pts.map((v) => v[0])), Math.max.apply(null, p.pts.map((v) => v[1])), p.d / 2]; }
  const R = rcRot(p.rot), T = R ? rcTr(R) : null, out = [];
  for (let i = 0; i < 8; i++) { let c = [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]; if (T) c = rcMul(T, c); out.push([c[0] + p.at[0], c[1] + p.at[1], c[2] + p.at[2]]); }
  return out;
}
function rcBounds(r) {
  const G = rcGroups(r); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  G.forEach((g) => { for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], g.c[a] - g.R); hi[a] = Math.max(hi[a], g.c[a] + g.R); } });
  if (r.floor !== 0) lo[1] = Math.max(lo[1], 0);
  const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  /* the tighter box of what shows, to aim and fit the camera */
  const pts = []; r.p.forEach((p) => { if (!p.cut) pts.push.apply(pts, rcAabb(p)); });
  const a = [0, 1, 2].map((k) => Math.min.apply(null, pts.map((v) => v[k]))), b = [0, 1, 2].map((k) => Math.max.apply(null, pts.map((v) => v[k])));
  if (r.floor !== 0) a[1] = Math.max(a[1], 0);
  const corners = []; for (let i = 0; i < 8; i++) corners.push([i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]);
  return { c, R: Math.max(0.5, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2), fc: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], corners, fr: Math.max(0.3, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2) };
}
function rcLin(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.pow(x / 255, 2.2)); }
const RC_TINT = { matte: '#b9b2a6', gloss: '#e9e6e0', metal: '#c8ccd2', glass: '#eef6ff', liquid: '#7fb6f0', skin: '#e8a890', cloth: '#7d8fb0', wood: '#a0703f', stone: '#8f8a83', glow: '#ffb24a' };

/* ----- the shader, written for each recipe ----- */
function rcF(x) { x = Math.round(x * 10000) / 10000; let s = String(x); if (!/[.e]/.test(s)) s += '.0'; return s; }
function rcV3(v) { return 'vec3(' + v.map(rcF).join(',') + ')'; }
function rcV2(v) { return 'vec2(' + v.map(rcF).join(',') + ')'; }
/* the signed distance of a polygon (iq), written out for its own corners; w is the point, the result goes in pd */
function rcPolyGL(pts) {
  let s = 'float dd=dot(w-' + rcV2(pts[0]) + ',w-' + rcV2(pts[0]) + ');float sg=1.;vec2 u,b;';
  const n = pts.length;
  for (let i = 0, j = n - 1; i < n; j = i, i++) {
    const vi = pts[i], vj = pts[j], e = [vj[0] - vi[0], vj[1] - vi[1]], ee = e[0] * e[0] + e[1] * e[1] || 1e-6;
    s += 'u=w-' + rcV2(vi) + ';b=u-' + rcV2(e) + '*clamp(dot(u,' + rcV2(e) + ')/' + rcF(ee) + ',0.,1.);dd=min(dd,dot(b,b));'
      + 'if((w.y>=' + rcF(vi[1]) + '&&w.y<' + rcF(vj[1]) + '&&' + rcF(e[0]) + '*u.y>' + rcF(e[1]) + '*u.x)||(w.y<' + rcF(vi[1]) + '&&w.y>=' + rcF(vj[1]) + '&&' + rcF(e[0]) + '*u.y<=' + rcF(e[1]) + '*u.x))sg=-sg;';
  }
  return s + 'pd=sg*sqrt(dd);';
}
function rcLathePts(p) { const a = p.pts; return p.th ? a : [[0, a[0][1]]].concat(a, [[0, a[a.length - 1][1]]]); }
/* one part: statements that leave its distance in d */
function rcPartGL(p) {
  const R = rcRot(p.rot);
  let s = 'q=p-' + rcV3(p.at) + ';';
  if (R) s += 'q=mat3(' + [0, 1, 2].map((c) => [0, 1, 2].map((r) => rcF(R[r][c])).join(',')).join(',') + ')*q;';
  if (p.s === 'ball') s += Array.isArray(p.r) && !(p.r[0] === p.r[1] && p.r[1] === p.r[2]) ? 'd=sdEll(q,' + rcV3(p.r) + ');' : 'd=length(q)-' + rcF(Array.isArray(p.r) ? p.r[0] : p.r) + ';';
  else if (p.s === 'box') s += 'd=sdBox(q,' + rcV3(p.size.map((x) => x / 2)) + ',' + rcF(p.rd || 0) + ');';
  else if (p.s === 'cyl') s += 'd=sdCyl(q,' + rcF(p.r) + ',' + rcF(p.h / 2) + ',' + rcF(p.rd || 0) + ');';
  else if (p.s === 'cone') s += 'd=sdCone(q,' + rcF(p.h / 2) + ',' + rcF(p.r) + ',' + rcF(p.r2) + ');';
  else if (p.s === 'torus') s += 'd=length(vec2(length(q.xz)-' + rcF(p.R) + ',q.y))-' + rcF(p.r) + ';';
  else if (p.s === 'tube') {
    const r2 = p.r2 == null ? p.r : p.r2, n = p.pts.length - 1; let L = 0; const acc = [0];
    for (let i = 1; i <= n; i++) { L += Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1], p.pts[i][2] - p.pts[i - 1][2]); acc.push(L); }
    const rr = (i) => p.r + (r2 - p.r) * (L ? acc[i] / L : 0);
    s += 'd=1e5;'; for (let i = 0; i < n; i++) s += 'd=min(d,sdSeg(q,' + rcV3(p.pts[i]) + ',' + rcV3(p.pts[i + 1]) + ',' + rcF(rr(i)) + ',' + rcF(rr(i + 1)) + '));';
  } else if (p.s === 'lathe') {
    s += 'w=vec2(length(q.xz),q.y);';
    if (p.th) { s += 'd=1e5;'; for (let i = 0; i + 1 < p.pts.length; i++) s += 'd=min(d,sg2(w,' + rcV2(p.pts[i]) + ',' + rcV2(p.pts[i + 1]) + '));'; s += 'd-=' + rcF(p.th / 2) + ';'; }
    else s += '{' + rcPolyGL(rcLathePts(p)) + '}d=pd;';
  } else if (p.s === 'slab') {
    const rd = p.rd || 0;
    s += 'w=q.xy;{' + rcPolyGL(p.pts) + '}w=vec2(pd+' + rcF(rd) + ',abs(q.z)-' + rcF(p.d / 2 - rd) + ');d=min(max(w.x,w.y),0.)+length(max(w,0.))-' + rcF(rd) + ';';
  }
  return s;
}
/* map(p): distance and the part (0 is the floor); with only=true the parts light cannot pass (for shadows) */
function rcMapGL(r, solid) {
  const G = rcGroups(r);
  let s = solid ? 'float mapO(vec3 p){float res=1e5;' : 'vec2 map(vec3 p){vec2 res=vec2(' + (r.floor === 0 ? '1e5' : 'p.y') + ',0.);';
  s += 'float d,g,gm,h,bd,pd;vec3 q;vec2 w;';
  G.forEach((grp) => {
    const ids = grp.ids.filter((i) => !solid || !RC_SEE[r.p[i].m]);
    if (!ids.length || r.p[ids[0]].cut) return;
    const resx = solid ? 'res' : 'res.x';
    s += 'bd=length(p-' + rcV3(grp.c) + ')-' + rcF(grp.R) + ';if(bd<' + resx + '){if(bd>.3)' + resx + '=bd;else{';
    ids.forEach((i, n) => {
      const p = r.p[i];
      s += '{' + rcPartGL(p) + '}';
      if (!n) { s += 'g=d;gm=' + rcF(i + 1) + ';'; return; }
      const k = p.k || 0;
      if (p.cut) s += k ? 'h=clamp(.5-.5*(g+d)/' + rcF(k) + ',0.,1.);g=mix(g,-d,h)+' + rcF(k) + '*h*(1.-h);' : 'g=max(g,-d);';
      else if (k) s += 'h=clamp(.5+.5*(d-g)/' + rcF(k) + ',0.,1.);if(d<g)gm=' + rcF(i + 1) + ';g=mix(d,g,h)-' + rcF(k) + '*h*(1.-h);';
      else s += 'if(d<g){g=d;gm=' + rcF(i + 1) + ';}';
    });
    s += solid ? 'res=min(res,g);}}' : 'if(g<res.x)res=vec2(g,gm);}}';
  });
  return s + 'return res;}\n';
}
function rcMtlGL(r) {
  const sky = RC_SKY[r.sky];
  let s = 'void mtl(float id,out vec3 c,out float k){c=' + rcV3(rcLin(r.floor || sky[6])) + ';k=0.;';
  r.p.forEach((p, i) => { s += (i ? 'else ' : '') + 'if(id<' + rcF(i + 1.5) + '&&id>.5){c=' + rcV3(rcLin(p.c || RC_TINT[p.m])) + ';k=' + rcF(RC_MATS.indexOf(p.m)) + ';}'; });
  return s + '}\n';
}
const RC_LIB = `
float sdBox(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float sdEll(vec3 p,vec3 r){float k0=length(p/r);float k1=length(p/(r*r));return k0*(k0-1.)/max(k1,1e-5);}
float sdCyl(vec3 p,float r,float h,float rd){vec2 d=vec2(length(p.xz)-r+rd,abs(p.y)-h+rd);return min(max(d.x,d.y),0.)+length(max(d,0.))-rd;}
float sdCone(vec3 p,float h,float r1,float r2){vec2 q=vec2(length(p.xz),p.y);vec2 k1=vec2(r2,h);vec2 k2=vec2(r2-r1,2.*h);vec2 ca=vec2(q.x-min(q.x,(q.y<0.)?r1:r2),abs(q.y)-h);vec2 cb=q-k1+k2*clamp(dot(k1-q,k2)/dot(k2,k2),0.,1.);float s=(cb.x<0.&&ca.y<0.)?-1.:1.;return s*sqrt(min(dot(ca,ca),dot(cb,cb)));}
float sdSeg(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(r1,r2,h);}
float sg2(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h);}
float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
const RC_MAIN = `
vec3 env(vec3 d){
#ifdef NOFLOOR
vec3 c=mix(HOR,TOP,pow(abs(d.y),.7));
#else
vec3 c=mix(GRD,mix(HOR,TOP,pow(clamp(d.y,0.,1.),.55)),smoothstep(-.06,.04,d.y));
#endif
float l=dot(d,LD);return c+LC*(.35*pow(clamp(l,0.,1.),48.)+.55*smoothstep(.9,.97,dot(d,LB)));}
vec3 nor(vec3 p){vec2 e=vec2(1.,-1.)*.0009;return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
float march(vec3 ro,vec3 rd,float sg,out float m){float t=0.;for(int i=0;i<STEPS;i++){vec2 h=map(ro+rd*t);float d=sg*h.x;if(d<.0004+.0003*t){m=h.y;return t;}t+=d*.9;if(t>TMAX)break;}m=-1.;return -1.;}
float shd(vec3 ro,vec3 rd){float r=1.,t=.03;for(int i=0;i<SSTEPS;i++){float h=mapO(ro+rd*t);r=min(r,9.*h/t);t+=clamp(h,.02,.4);if(r<.004||t>SMAX)break;}return clamp(r,0.,1.);}
float occ(vec3 p,vec3 n){float o=0.,s=1.;for(int i=0;i<4;i++){float h=.02+.12*float(i);o+=(h-map(p+n*h).x)*s;s*=.7;}return clamp(1.-2.4*o,0.,1.);}
vec3 shade(vec3 p,vec3 n,vec3 rd,vec3 a,float k,float id,float t){
 if(k>8.5)return a*1.7+LC*.06;
 if(k>6.5&&k<7.5)a*=.72+.45*ns(p*vec3(2.,16.,2.)+ns(p*3.)*2.);
 if(k>7.5)a*=.62+.55*ns(p*5.)*(.6+.4*ns(p*17.));
 float wr=(k>4.5&&k<5.5)?.45:0.;float dif=clamp((dot(n,LD)+wr)/(1.+wr),0.,1.);
 float sh=dif>.001?shd(p+n*.012,LD):0.;float oc=occ(p,n);
 vec3 hv=normalize(LD-rd);float nh=clamp(dot(n,hv),0.,1.);float fr=pow(clamp(1.+dot(n,rd),0.,1.),5.);
 vec3 amb=mix(GRD*.9,TOP*.6+HOR*.5,.5+.5*n.y)*AMB;
 vec3 c=a*(LC*dif*sh+amb*oc);
 if(k>.5&&k<1.5)c+=LC*sh*pow(nh,70.)*.8+env(reflect(rd,n))*(.04+.5*fr)*oc;
 else if(k>1.5&&k<2.5)c=a*(LC*sh*(pow(nh,45.)*1.6+dif*.2)+env(reflect(rd,n))*.85*oc)+a*amb*.15;
 else if(k>4.5&&k<5.5)c+=a*vec3(1.,.4,.3)*.22*oc*(1.-dif)+LC*sh*pow(nh,24.)*.12;
 else if(k>5.5&&k<6.5)c+=a*fr*oc*.7;
 else c+=LC*sh*pow(nh,16.)*.035;
 if(id<.5)c=mix(c,env(rd),1.-exp(-FOG*t*t));
 return c;}
void main(){
 vec2 fc=gl_FragCoord.xy-uOff;vec2 uv=(2.*fc-uRes)/uRes.y;vec3 rd=normalize(uCam*vec3(uv,uFl));vec3 ro=uRo;
 vec3 col=vec3(0.),thr=vec3(1.),ic=vec3(1.);float sg=1.,den=0.;
 for(int b=0;b<BOUNCES;b++){
  float m;float t=march(ro,rd,sg,m);
  if(t<0.){col+=thr*env(rd);break;}
  vec3 p=ro+rd*t;if(sg<0.)thr*=exp(-(1.-ic)*den*t);
  vec3 n=nor(p);vec3 a;float k;mtl(m,a,k);
  if(k<2.5||k>4.5){col+=thr*shade(p,n,rd,a,k,m,t);break;}
  vec3 nn=sg>0.?n:-n;float ior=k<3.5?1.5:1.33;float F=.04+.96*pow(1.-clamp(dot(-rd,nn),0.,1.),5.);
  if(sg>0.){col+=thr*F*env(reflect(rd,nn));col+=thr*LC*pow(clamp(dot(nn,normalize(LD-rd)),0.,1.),90.)*.8;}
  vec3 rr=refract(rd,nn,sg>0.?1./ior:ior);
  if(dot(rr,rr)<.001){rr=reflect(rd,nn);ro=p+nn*.012;}else{thr*=1.-F;sg=-sg;if(sg<0.){ic=a;den=k<3.5?.8:2.4;}ro=p-nn*.012;}
  rd=rr;
  if(b==BOUNCES-1)col+=thr*env(rd);
 }
 col=1.-exp(-col*1.15);gl_FragColor=vec4(pow(col,vec3(.4545)),1.);}
`;
function rcFS(r) {
  const sky = RC_SKY[r.sky], see = r.p.some((p) => RC_SEE[p.m]), B = rcBounds(r), far = Math.max(30, B.R * 14);
  const ld = sky[4], ln = Math.hypot(ld[0], ld[1], ld[2]), LD = ld.map((x) => x / ln), LB = [-LD[2] * 0.6 + LD[0] * 0.4, 0.85, LD[0] * 0.6 + LD[2] * 0.4], lb = Math.hypot(LB[0], LB[1], LB[2]);
  let s = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n'
    + 'uniform vec2 uRes,uOff;uniform vec3 uRo;uniform mat3 uCam;uniform float uFl;\n'
    + '#define STEPS ' + (see ? 80 : 96) + '\n#define SSTEPS 26\n#define BOUNCES ' + (see ? 6 : 1) + '\n#define TMAX ' + rcF(far) + '\n#define SMAX ' + rcF(B.R * 3) + '\n#define FOG ' + rcF(0.6 / (far * far / 4)) + '\n'
    + '#define TOP ' + rcV3(rcLin(sky[0])) + '\n#define HOR ' + rcV3(rcLin(sky[1])) + '\n#define GRD ' + rcV3(rcLin(sky[2])) + '\n#define LC ' + rcV3(sky[3]) + '\n#define LD ' + rcV3(LD) + '\n#define LB ' + rcV3(LB.map((x) => x / lb)) + '\n#define AMB ' + rcF(sky[5]) + '\n' + (r.floor === 0 ? '#define NOFLOOR\n' : '')
    + RC_LIB + rcMapGL(r, false) + (r.p.some((p) => !RC_SEE[p.m]) ? rcMapGL(r, true) : 'float mapO(vec3 p){return 1e5;}\n') + rcMtlGL(r) + RC_MAIN;
  return s;
}

/* ----- the one WebGL canvas every picture is drawn through ----- */
function rcGL() {
  if (RC.gl || RC.noGL) return RC.gl;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  let gl = null; try { gl = cv.getContext('webgl', { antialias: false, depth: false, stencil: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }) || cv.getContext('experimental-webgl'); } catch (e) { gl = null; }
  if (!gl || window.__rcNoGL) { RC.noGL = true; return null; }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); RC.gl = null; RC.progs.clear(); RC.lost = true; });
  cv.addEventListener('webglcontextrestored', () => { RC.lost = false; RC.views.forEach((v) => { v.prog = null; v.need = 'full'; }); rcKick(); });
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  RC.cv = cv; RC.gl = gl; return gl;
}
function rcProg(r) {
  const gl = rcGL(); if (!gl) return null;
  const key = rcKey(r); let P = RC.progs.get(key);
  if (P) { RC.progs.delete(key); RC.progs.set(key, P); return P; }
  const t0 = performance.now();
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const vs = sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'), fs = sh(gl.FRAGMENT_SHADER, rcFS(r));
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { RC.err = String(gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(pr) || '').slice(0, 300); gl.deleteProgram(pr); return null; }
  gl.deleteShader(vs); gl.deleteShader(fs);
  P = { pr, ms: 0, u: {} }; ['uRes', 'uOff', 'uRo', 'uCam', 'uFl'].forEach((n) => { P.u[n] = gl.getUniformLocation(pr, n); });
  P.ms = Math.round(performance.now() - t0);
  RC.progs.set(key, P);
  while (RC.progs.size > 6) { const k0 = RC.progs.keys().next().value; gl.deleteProgram(RC.progs.get(k0).pr); RC.progs.delete(k0); }
  return P;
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
    const r2 = p.r2 == null ? p.r : p.r2, P = p.pts; let L = 0; const acc = [0];
    for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); acc.push(L); }
    f = (x, y, z) => { let d = 1e5; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], ax = x - a[0], ay = y - a[1], az = z - a[2], h = Math.max(0, Math.min(1, (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz || 1e-6))), ra = p.r + (r2 - p.r) * (L ? acc[i] / L : 0), rb = p.r + (r2 - p.r) * (L ? acc[i + 1] / L : 0); d = Math.min(d, Math.hypot(ax - bx * h, ay - by * h, az - bz * h) - (ra + (rb - ra) * h)); } return d; };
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

/* ----- a picture ----- */
function rcView(host, r, o) {
  o = o || {};
  const B = rcBounds(r), cam = r.cam || [30, 18, 0];
  const v = { r, host, o, B, tgt: B.fc.slice(), yaw0: cam[0], pitch0: cam[1], dist0: cam[2] || 0, need: 'low', vis: false, w: 0, h: 0, strip: 0, t0: performance.now(), first: 0, frames: 0, fms: [], sides: {}, js: rcJS(r), still: false };
  v.yaw = v.yaw0; v.pitch = v.pitch0; if (!v.dist0) v.dist0 = rcFit(v, 1 / (o.ar || 0.75)); v.dist = v.dist0;
  const cv = document.createElement('canvas'); cv.className = 'rccv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', r.t || 'ภาพสามมิติ');
  host.appendChild(cv); v.cv = cv; v.ctx = cv.getContext('2d'); v.base = document.createElement('canvas'); v.bctx = v.base.getContext('2d');
  rcSize2(v); rcPointer(v);
  if (!RC.io && window.IntersectionObserver) RC.io = new IntersectionObserver((es) => { es.forEach((e) => { const w = RC.views.find((x) => x.cv === e.target); if (w) { w.vis = e.isIntersecting; if (w.vis) { if (!w.first && !w.seen) w.t0 = performance.now(); w.seen = true; rcKick(); } } }); });
  if (RC.io) RC.io.observe(cv); else v.vis = true;
  if (!RC.ro && window.ResizeObserver) RC.ro = new ResizeObserver((es) => { es.forEach((e) => { const w = RC.views.find((x) => x.cv === e.target); if (w && rcSize2(w)) { w.need = 'low'; rcKick(); } }); });
  if (RC.ro) RC.ro.observe(cv);
  const ck = RC.cache.get(rcKey(r) + '|' + v.base.width + 'x' + v.base.height);
  if (ck) { v.bctx.drawImage(ck, 0, 0); rcLabels(v); v.first = 1; v.need = 'full'; }
  RC.views.push(v); rcKick();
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
  RC.views = RC.views.filter((v) => { if (v.cv.isConnected) return true; if (RC.io) RC.io.unobserve(v.cv); if (RC.ro) RC.ro.unobserve(v.cv); return false; });
  const dt = RC.last ? ts - RC.last : 0; RC.last = ts;
  let more = false, drew = false;
  let calm = 0;
  for (const v of RC.views) {
    if (v.spin) { v.yaw += v.spin * (dt || 16) / 16; v.need = 'low'; }
    if (!v.vis || !v.w || v.need !== 'low') continue;
    /* a picture being turned is drawn every frame; the others one a frame, so opening a page of them never stalls */
    if (!v.act && !v.spin && calm++) { more = true; continue; }
    rcDraw(v, 'low'); drew = true; more = true;
    if (v.act || v.spin) { v.frames++; if (dt) v.fms.push(dt); if (v.fms.length > 120) v.fms.shift(); }
  }
  /* keep the frames coming: a smaller picture while turning when the device is slow, a larger one when it keeps up */
  if (drew && dt && RC.views.some((v) => v.act || v.spin)) { if (dt > 38) RC.scale = Math.max(0.18, RC.scale * 0.88); else if (dt < 26) RC.scale = Math.min(1, RC.scale * 1.05); }
  if (!drew) { const v = RC.views.find((x) => x.vis && x.need === 'full' && !x.act); if (v) { rcDraw(v, 'strip'); more = true; } }
  if (!drew && !more) RC.last = 0;
  if (more || RC.views.some((v) => v.vis && (v.need || v.spin))) rcKick();
}
/* low: the whole picture smaller; strip: a band of the full picture, then the next band on the next frame */
function rcDraw(v, how) {
  const P = v.fail ? null : (v.prog || (v.prog = rcProg(v.r)));
  if (!P) { if (!v.fail) { v.fail = 1; rcCpu(v); } v.need = null; return; }
  const gl = RC.gl, C = rcCam(v), W = v.base.width, H = v.base.height;
  let rw, rh, y0 = 0, sh;
  if (how === 'low') { const s = v.first ? Math.min(1, RC.scale * (v.act || v.spin ? 1 : 1.3)) : 0.3; rw = Math.max(32, Math.round(W * s)); rh = Math.max(24, Math.round(H * s)); sh = rh; }
  else { rw = W; rh = H; sh = Math.max(16, Math.min(H, Math.floor(RC_STRIP / W))); y0 = v.strip; sh = Math.min(sh, H - y0); }
  const need = [Math.max(rw, 64), Math.max(how === 'low' ? rh : sh, 64)];
  if (RC.cv.width < need[0] || RC.cv.height < need[1]) { RC.cv.width = Math.min(2048, Math.max(RC.cv.width, need[0])); RC.cv.height = Math.min(2048, Math.max(RC.cv.height, need[1])); }
  gl.useProgram(P.pr); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.viewport(0, 0, rw, how === 'low' ? rh : sh);
  gl.uniform2f(P.u.uRes, rw, rh); gl.uniform2f(P.u.uOff, 0, how === 'low' ? 0 : -y0);
  gl.uniform3f(P.u.uRo, C.ro[0], C.ro[1], C.ro[2]); gl.uniformMatrix3fv(P.u.uCam, false, C.uu.concat(C.vv, C.ww)); gl.uniform1f(P.u.uFl, C.fl);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const GH = RC.cv.height;
  if (how === 'low') {
    v.bctx.imageSmoothingEnabled = true; v.bctx.drawImage(RC.cv, 0, GH - rh, rw, rh, 0, 0, W, H);
    v.strip = 0; v.need = v.act || v.spin ? 'low' : 'full'; v.still = false;
    if (!v.act && !v.spin) v.need = 'full';
    if (!v.first) { v.first = Math.round(performance.now() - v.t0); v.cms = P.ms; }
    rcLabels(v);
  } else {
    v.bctx.drawImage(RC.cv, 0, GH - sh, rw, sh, 0, H - y0 - sh, rw, sh);
    v.strip += sh;
    if (v.strip >= H) { v.strip = 0; v.need = null; v.still = true; rcLabels(v); rcKeep(v); if (!v.full) v.full = Math.round(performance.now() - v.t0); }
  }
}
const RC_STRIP = 160000;
function rcKeep(v) {
  if (v.yaw !== v.yaw0 || v.pitch !== v.pitch0 || v.dist !== v.dist0) return;
  const c = document.createElement('canvas'); c.width = v.base.width; c.height = v.base.height; c.getContext('2d').drawImage(v.base, 0, 0);
  RC.cache.set(rcKey(v.r) + '|' + c.width + 'x' + c.height, c);
  while (RC.cache.size > 16) RC.cache.delete(RC.cache.keys().next().value);
}
/* the still where there is no WebGL: the same shapes, lit simply, a few rows at a time */
function rcCpu(v) {
  const W0 = v.base.width, H0 = v.base.height, s = Math.min(1, 200 / W0), W = Math.max(40, Math.round(W0 * s)), H = Math.max(30, Math.round(H0 * s));
  const img = new ImageData(W, H), C = rcCam(v), sky = RC_SKY[v.r.sky], L = sky[4], ll = Math.hypot(L[0], L[1], L[2]), LD = L.map((x) => x / ll), far = Math.max(30, v.B.R * 14);
  const cols = [rcLin(v.r.floor || sky[6])].concat(v.r.p.map((p) => rcLin(p.c || RC_TINT[p.m]))), bg = [rcLin(sky[0]), rcLin(sky[1])];
  let y = 0; v.cpu = 1;
  const rows = () => {
    if (!v.cv.isConnected) return;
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
      const o = (y * W + x) * 4; for (let i = 0; i < 3; i++) img.data[o + i] = Math.round(255 * Math.pow(1 - Math.exp(-c[i] * 1.15), 0.4545)); img.data[o + 3] = 255;
    }
    const t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d').putImageData(img, 0, 0);
    v.bctx.imageSmoothingEnabled = true; v.bctx.drawImage(t, 0, 0, W0, H0);
    if (y < H) setTimeout(rows, 0); else { v.still = true; if (!v.first) v.first = Math.round(performance.now() - v.t0); rcLabels(v); }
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
      const moved = Math.hypot(e.clientX - q[2], e.clientY - q[3]) > 10, t = performance.now();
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
const RC_SAMPLES = [
  { id: 'lab', subj: 'เคมี', r: { t: 'อุปกรณ์แล็บกับสารละลาย', sky: 'studio', floor: '#eceae6', cam: [28, 20, 0], p: [
    { id: 'beaker', s: 'lathe', at: [-1.3, 0, 0.2], pts: [[0, 0.03], [0.9, 0.03], [0.93, 0.1], [0.93, 2], [1.02, 2.08]], th: 0.05, m: 'glass' },
    { id: 'cuso4', s: 'cyl', at: [-1.3, 0.64, 0.2], r: 0.86, h: 1.12, m: 'liquid', c: '#1f6fe0' },
    { id: 'rod', s: 'cyl', at: [-1.05, 1.42, 0.2], r: 0.035, h: 2.7, rot: [0, 0, -16], m: 'glass' },
    { id: 'flask', s: 'lathe', at: [1.25, 0, -0.1], pts: [[0, 0.03], [0.85, 0.03], [0.9, 0.12], [0.34, 1.5], [0.3, 2.2], [0.36, 2.28]], th: 0.05, m: 'glass' },
    { id: 'green', s: 'lathe', at: [1.25, 0, -0.1], pts: [[0, 0.07], [0.8, 0.07], [0.83, 0.13], [0.55, 0.75], [0, 0.75]], m: 'liquid', c: '#2fbf5f' },
    { id: 'rack', s: 'box', at: [0.1, 0.25, -1.5], size: [0.7, 0.5, 0.7], rd: 0.04, m: 'wood', c: '#b07a45' },
    { id: 'tube', s: 'lathe', at: [0.1, 0, -1.5], pts: [[0, 0.12], [0.09, 0.14], [0.14, 0.24], [0.14, 1.75], [0.17, 1.8]], th: 0.03, m: 'glass' },
    { id: 'red', s: 'cyl', at: [0.1, 0.62, -1.5], r: 0.11, h: 0.66, m: 'liquid', c: '#e0402f' }],
    l: [{ t: 'บีกเกอร์', on: 'beaker' }, { t: 'สารละลายคอปเปอร์(II)ซัลเฟต', on: 'cuso4' }, { t: 'แท่งแก้วคน', on: 'rod' }, { t: 'ขวดรูปชมพู่', on: 'flask' }, { t: 'หลอดทดลอง', on: 'tube' }, { t: 'ที่วางหลอดทดลอง', on: 'rack' }] } },
  { id: 'cell', subj: 'ชีววิทยา', r: { t: 'เซลล์สัตว์', sky: 'studio', floor: 0, cam: [25, 22, 0], p: [
    { id: 'mem', s: 'ball', at: [0, 0, 0], r: [2.4, 1.7, 2], m: 'skin', c: '#f4b6c8' },
    { s: 'ball', at: [0, 0, 0], r: [2.3, 1.6, 1.9], cut: 1 },
    { s: 'box', at: [1.3, 1.1, 1.15], size: [2.6, 2.2, 2.3], cut: 1, k: 0.06 },
    { id: 'cyto', s: 'ball', at: [0, -0.05, 0], r: [2.28, 1.0, 1.88], m: 'gloss', c: '#fbe3ea' },
    { s: 'box', at: [0, 1.2, 0], size: [5, 2.4, 4], cut: 1 },
    { id: 'nuc', s: 'ball', at: [0.2, 0.1, 0], r: 0.72, m: 'skin', c: '#7d4fc4' },
    { id: 'er', s: 'torus', at: [0.2, 0.1, 0], R: 1, r: 0.07, rot: [75, 20, 0], m: 'skin', c: '#3f97d6' },
    { s: 'torus', at: [0.2, 0.1, 0], R: 1.18, r: 0.06, rot: [60, -30, 0], m: 'skin', c: '#3f97d6', k: 0.08 },
    { id: 'mito', s: 'ball', at: [-1.3, 0.04, 0.6], r: [0.5, 0.2, 0.22], rot: [0, 30, 20], m: 'skin', c: '#e66a32' },
    { s: 'ball', at: [1.4, 0.02, -0.5], r: [0.45, 0.18, 0.2], rot: [0, -40, -15], m: 'skin', c: '#e66a32' },
    { s: 'ball', at: [1.05, 0.06, 0.5], r: [0.42, 0.18, 0.2], rot: [10, 60, 25], m: 'skin', c: '#e66a32' },
    { id: 'golgi', s: 'ball', at: [-1.25, 0.06, -0.5], r: [0.6, 0.07, 0.28], rot: [0, 20, 10], m: 'skin', c: '#e9b52f' },
    { s: 'ball', at: [-1.27, 0.2, -0.5], r: [0.55, 0.07, 0.25], rot: [0, 20, 10], m: 'skin', c: '#e9b52f' },
    { s: 'ball', at: [-1.29, 0.34, -0.5], r: [0.48, 0.07, 0.22], rot: [0, 20, 10], m: 'skin', c: '#e9b52f' },
    { id: 'lyso', s: 'ball', at: [0.7, 0.08, 0.95], r: 0.22, m: 'gloss', c: '#4fb35a' },
    { s: 'ball', at: [-0.3, 0.06, -1.1], r: 0.18, m: 'gloss', c: '#4fb35a' },
    { id: 'ribo', s: 'ball', at: [1.2, 0.04, 0.2], r: 0.06, m: 'matte', c: '#2b2b33' },
    { s: 'ball', at: [1.32, 0.04, 0.42], r: 0.06, m: 'matte', c: '#2b2b33' },
    { s: 'ball', at: [1.12, 0.04, 0.6], r: 0.06, m: 'matte', c: '#2b2b33' },
    { s: 'ball', at: [-0.6, 0.04, 0.95], r: 0.06, m: 'matte', c: '#2b2b33' },
    { id: 'cent', s: 'cyl', at: [-0.6, 0.12, 1.3], r: 0.07, h: 0.35, rot: [0, 0, 90], m: 'gloss', c: '#c44f7a' },
    { s: 'cyl', at: [-0.6, 0.12, 1.3], r: 0.07, h: 0.35, rot: [90, 0, 0], m: 'gloss', c: '#c44f7a' }],
    l: [{ t: 'เยื่อหุ้มเซลล์', on: 'mem' }, { t: 'ไซโทพลาซึม', on: 'cyto' }, { t: 'นิวเคลียส', on: 'nuc' }, { t: 'ร่างแหเอนโดพลาซึม', on: 'er' }, { t: 'ไมโทคอนเดรีย', on: 'mito' }, { t: 'กอลจิคอมเพล็กซ์', on: 'golgi' }, { t: 'ไลโซโซม', on: 'lyso' }, { t: 'ไรโบโซม', on: 'ribo' }, { t: 'เซนทริโอล', on: 'cent' }] } },
  { id: 'volcano', subj: 'โลกและอวกาศ', r: { t: 'ภูเขาไฟ', sky: 'dusk', floor: '#5c4a3c', cam: [35, 26, 0], p: [
    { id: 'cone', s: 'lathe', pts: [[0, 0], [3.4, 0], [2.6, 0.45], [1.7, 1.4], [1, 2.3], [0.72, 2.7], [0, 2.7]], m: 'stone', c: '#77685b' },
    { s: 'ball', at: [0, 2.85, 0], r: [0.62, 0.42, 0.62], cut: 1, k: 0.12 },
    { id: 'lava', s: 'ball', at: [0, 2.42, 0], r: [0.55, 0.14, 0.55], m: 'glow', c: '#ff5a14' },
    { id: 'flow', s: 'tube', pts: [[0.5, 2.6, 0.26], [0.8, 2.5, 0.36], [1.27, 1.85, 0.4], [1.75, 1.05, 0.96], [2.2, 0.3, 1.74], [2.2, 0.05, 2.4]], r: 0.11, r2: 0.2, m: 'glow', c: '#ff6a1a' },
    { id: 'ash', s: 'ball', at: [0, 3.35, 0], r: 0.42, m: 'matte', c: '#8e8985' },
    { s: 'ball', at: [0.25, 3.85, -0.1], r: 0.55, m: 'matte', c: '#8e8985', k: 0.35 },
    { s: 'ball', at: [-0.1, 4.45, 0.12], r: 0.7, m: 'matte', c: '#9a9590', k: 0.35 },
    { s: 'ball', at: [0.35, 5.1, 0], r: 0.82, m: 'matte', c: '#a5a09b', k: 0.35 },
    { s: 'ball', at: [-0.45, 5.45, -0.3], r: 0.6, m: 'matte', c: '#a5a09b', k: 0.35 },
    { id: 'rock', s: 'ball', at: [2.9, 0.15, 1.5], r: [0.35, 0.22, 0.3], m: 'stone', c: '#5b5049' },
    { s: 'ball', at: [-2.6, 0.12, 2.1], r: [0.28, 0.18, 0.25], m: 'stone', c: '#5b5049' },
    { s: 'ball', at: [1.9, 0.1, -2.7], r: [0.3, 0.2, 0.26], m: 'stone', c: '#5b5049' }],
    l: [{ t: 'ปล่องภูเขาไฟ', at: [0, 2.72, 0.3] }, { t: 'ลาวา', on: 'flow' }, { t: 'เถ้าและแก๊สภูเขาไฟ', on: 'ash' }, { t: 'กรวยภูเขาไฟ', on: 'cone' }, { t: 'หินภูเขาไฟ', on: 'rock' }] } },
  { id: 'chedi', subj: 'ประวัติศาสตร์และศิลปะ', r: { t: 'เจดีย์ทรงระฆัง', sky: 'day', floor: '#cdbf98', cam: [32, 14, 0], p: [
    { id: 'base', s: 'box', at: [0, 0.18, 0], size: [4.4, 0.36, 4.4], rd: 0.03, m: 'stone', c: '#e8e2d4' },
    { s: 'box', at: [0, 0.5, 0], size: [3.7, 0.3, 3.7], rd: 0.03, m: 'stone', c: '#e8e2d4' },
    { s: 'box', at: [0, 0.78, 0], size: [3.1, 0.26, 3.1], rd: 0.03, m: 'stone', c: '#e8e2d4' },
    { id: 'lotus', s: 'cyl', at: [0, 1.02, 0], r: 1.42, h: 0.22, rd: 0.05, m: 'matte', c: '#f1ece1' },
    { s: 'torus', at: [0, 1.2, 0], R: 1.32, r: 0.12, m: 'matte', c: '#f1ece1' },
    { s: 'torus', at: [0, 1.38, 0], R: 1.22, r: 0.1, m: 'matte', c: '#f1ece1' },
    { id: 'bell', s: 'lathe', at: [0, 1.42, 0], pts: [[0, 0], [1.18, 0], [1.2, 0.12], [1.15, 0.55], [1.02, 0.95], [0.82, 1.3], [0.55, 1.55], [0.25, 1.68], [0, 1.7]], m: 'matte', c: '#f4efe4' },
    { id: 'harmika', s: 'box', at: [0, 3.28, 0], size: [0.78, 0.38, 0.78], rd: 0.02, m: 'matte', c: '#f1ece1' },
    { s: 'box', at: [0, 3.5, 0], size: [0.92, 0.08, 0.92], rd: 0.02, m: 'matte', c: '#f1ece1' },
    { id: 'rings', s: 'cone', at: [0, 4.3, 0], r: 0.36, r2: 0.09, h: 1.5, m: 'metal', c: '#d4a032' },
    { s: 'torus', at: [0, 3.7, 0], R: 0.333, r: 0.05, m: 'metal', c: '#d4a032' },
    { s: 'torus', at: [0, 3.95, 0], R: 0.288, r: 0.05, m: 'metal', c: '#d4a032' },
    { s: 'torus', at: [0, 4.2, 0], R: 0.243, r: 0.045, m: 'metal', c: '#d4a032' },
    { s: 'torus', at: [0, 4.45, 0], R: 0.198, r: 0.04, m: 'metal', c: '#d4a032' },
    { s: 'torus', at: [0, 4.7, 0], R: 0.153, r: 0.035, m: 'metal', c: '#d4a032' },
    { id: 'spire', s: 'cone', at: [0, 5.4, 0], r: 0.09, r2: 0.012, h: 0.7, m: 'metal', c: '#d4a032' },
    { id: 'drop', s: 'ball', at: [0, 5.8, 0], r: 0.06, m: 'glass', c: '#fff6d8' }],
    l: [{ t: 'ฐานเขียง', on: 'base' }, { t: 'ฐานบัว', on: 'lotus' }, { t: 'องค์ระฆัง', on: 'bell' }, { t: 'บัลลังก์', on: 'harmika' }, { t: 'ปล้องไฉน', on: 'rings' }, { t: 'ปลียอด', on: 'spire' }, { t: 'ลูกแก้ว', on: 'drop' }] } },
  { id: 'shop', subj: 'ธุรกิจ', r: { t: 'ร้านค้าเล็ก', sky: 'studio', floor: '#d8cfc4', cam: [24, 16, 0], p: [
    { id: 'counter', s: 'box', at: [0, 0.55, 0.9], size: [3.4, 1.1, 1.1], rd: 0.03, m: 'wood', c: '#8a5a32' },
    { s: 'box', at: [0, 1.14, 0.9], size: [3.6, 0.08, 1.3], rd: 0.02, m: 'gloss', c: '#f2efe9' },
    { id: 'shelf', s: 'box', at: [0, 1.45, -1.27], size: [3.6, 2.9, 0.06], m: 'matte', c: '#d9cbb8' },
    { s: 'box', at: [-1.77, 1.45, -1], size: [0.07, 2.9, 0.55], m: 'wood', c: '#9c6b3f' },
    { s: 'box', at: [1.77, 1.45, -1], size: [0.07, 2.9, 0.55], m: 'wood', c: '#9c6b3f' },
    { s: 'box', at: [0, 0.95, -1], size: [3.5, 0.07, 0.55], m: 'wood', c: '#9c6b3f' },
    { s: 'box', at: [0, 1.85, -1], size: [3.5, 0.07, 0.55], m: 'wood', c: '#9c6b3f' },
    { s: 'box', at: [0, 2.75, -1], size: [3.5, 0.07, 0.55], m: 'wood', c: '#9c6b3f' },
    { id: 'bottle', s: 'lathe', at: [-1.3, 0.985, -0.95], pts: [[0, 0], [0.15, 0], [0.16, 0.36], [0.07, 0.5], [0.055, 0.62], [0, 0.62]], m: 'gloss', c: '#d8382f' },
    { s: 'lathe', at: [-0.9, 0.985, -0.95], pts: [[0, 0], [0.15, 0], [0.16, 0.36], [0.07, 0.5], [0.055, 0.62], [0, 0.62]], m: 'gloss', c: '#2f9a52' },
    { s: 'lathe', at: [-0.5, 0.985, -0.95], pts: [[0, 0], [0.15, 0], [0.16, 0.36], [0.07, 0.5], [0.055, 0.62], [0, 0.62]], m: 'gloss', c: '#2d6fd0' },
    { s: 'lathe', at: [0.6, 0.985, -0.95], pts: [[0, 0], [0.13, 0], [0.14, 0.3], [0.05, 0.42], [0.045, 0.52], [0, 0.52]], m: 'glass', c: '#c8f0d8' },
    { s: 'lathe', at: [0.95, 0.985, -0.95], pts: [[0, 0], [0.13, 0], [0.14, 0.3], [0.05, 0.42], [0.045, 0.52], [0, 0.52]], m: 'glass', c: '#c8f0d8' },
    { id: 'snack', s: 'box', at: [-1.2, 2.13, -0.98], size: [0.32, 0.48, 0.18], rd: 0.01, m: 'gloss', c: '#f0b52b' },
    { s: 'box', at: [-0.8, 2.13, -0.98], size: [0.32, 0.48, 0.18], rd: 0.01, m: 'gloss', c: '#e8742c' },
    { s: 'box', at: [-0.4, 2.13, -0.98], size: [0.32, 0.48, 0.18], rd: 0.01, m: 'gloss', c: '#6c4bc4' },
    { s: 'box', at: [0.4, 2.05, -0.98], size: [0.5, 0.32, 0.3], rd: 0.02, m: 'cloth', c: '#c9a46a' },
    { s: 'box', at: [1.05, 2.05, -0.98], size: [0.5, 0.32, 0.3], rd: 0.02, m: 'cloth', c: '#c9a46a' },
    { s: 'cyl', at: [-1.2, 2.955, -0.98], r: 0.16, h: 0.34, rd: 0.02, m: 'gloss', c: '#f4f4f0' },
    { s: 'cyl', at: [-0.75, 2.955, -0.98], r: 0.16, h: 0.34, rd: 0.02, m: 'gloss', c: '#f4f4f0' },
    { s: 'cyl', at: [0.9, 2.955, -0.98], r: 0.2, h: 0.34, rd: 0.02, m: 'metal', c: '#b8bec6' },
    { id: 'till', s: 'box', at: [1, 1.36, 0.85], size: [0.75, 0.36, 0.55], rd: 0.04, m: 'gloss', c: '#3a3f4a' },
    { s: 'slab', at: [1, 1.56, 0.68], pts: [[-0.3, 0], [0.3, 0], [0.3, 0.32], [-0.3, 0.32]], d: 0.05, rot: [-20, 0, 0], m: 'gloss', c: '#1d2230' },
    { id: 'coin', s: 'cyl', at: [0.15, 1.2, 1.1], r: 0.13, h: 0.04, rd: 0.01, m: 'metal', c: '#d9a93a' },
    { s: 'cyl', at: [0.17, 1.24, 1.1], r: 0.13, h: 0.04, rd: 0.01, m: 'metal', c: '#d9a93a' },
    { s: 'cyl', at: [0.14, 1.28, 1.1], r: 0.13, h: 0.04, rd: 0.01, m: 'metal', c: '#d9a93a' },
    { s: 'cyl', at: [0.47, 1.2, 1.25], r: 0.13, h: 0.04, rd: 0.01, m: 'metal', c: '#c0c4c9' },
    { id: 'bag', s: 'box', at: [-1.1, 1.53, 0.9], size: [0.62, 0.7, 0.32], rd: 0.03, m: 'cloth', c: '#2f8f6b' },
    { s: 'torus', at: [-1.1, 1.88, 0.9], R: 0.2, r: 0.025, rot: [90, 0, 0], m: 'cloth', c: '#2f8f6b' }],
    l: [{ t: 'ชั้นวางสินค้า', on: 'shelf' }, { t: 'สินค้า', on: 'bottle' }, { t: 'เคาน์เตอร์ขาย', on: 'counter' }, { t: 'เครื่องคิดเงิน', on: 'till' }, { t: 'เงินสดจากการขาย', on: 'coin' }, { t: 'ถุงใส่สินค้า', on: 'bag' }] } },
  { id: 'lens', subj: 'ฟิสิกส์', r: { t: 'เลนส์นูนกับเทียนไข', sky: 'studio', floor: '#cfcac2', cam: [38, 13, 0], p: [
    { id: 'rail', s: 'box', at: [0, 0.06, 0], size: [6.6, 0.12, 0.36], rd: 0.02, m: 'metal', c: '#6f7680' },
    { id: 'candle', s: 'cyl', at: [2.4, 0.62, 0], r: 0.2, h: 1, rd: 0.03, m: 'skin', c: '#f3ead2' },
    { s: 'cyl', at: [2.4, 1.2, 0], r: 0.012, h: 0.16, m: 'matte', c: '#2a2420' },
    { id: 'flame', s: 'ball', at: [2.4, 1.42, 0], r: [0.08, 0.2, 0.08], m: 'glow', c: '#ffb040' },
    { s: 'ball', at: [2.4, 1.36, 0], r: [0.04, 0.09, 0.04], m: 'glow', c: '#fff0b0' },
    { id: 'lens', s: 'ball', at: [0, 1.4, 0], r: [0.13, 0.85, 0.85], m: 'glass', c: '#eaf6ff' },
    { s: 'torus', at: [0, 1.4, 0], R: 0.86, r: 0.04, rot: [0, 0, 90], m: 'metal', c: '#444a52' },
    { s: 'cyl', at: [0, 0.4, 0], r: 0.04, h: 0.7, m: 'metal', c: '#444a52' },
    { id: 'screen', s: 'box', at: [-2.5, 1.4, 0], size: [0.05, 1.5, 1.3], rd: 0.01, m: 'matte', c: '#f5f5f2' },
    { s: 'cyl', at: [-2.5, 0.4, 0], r: 0.04, h: 0.7, m: 'metal', c: '#444a52' },
    { id: 'image', s: 'ball', at: [-2.47, 1.12, 0], r: [0.01, 0.22, 0.09], m: 'glow', c: '#ffb040' }],
    l: [{ t: 'เทียนไข (วัตถุ)', on: 'candle' }, { t: 'เปลวไฟ', on: 'flame' }, { t: 'เลนส์นูน', on: 'lens' }, { t: 'ฉากรับภาพ', on: 'screen' }, { t: 'ภาพจริงหัวกลับ', on: 'image' }, { t: 'รางวางอุปกรณ์', on: 'rail' }] } }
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
  if (!RCD.cards.length) RC_SAMPLES.forEach((s) => rcCard(s.r, s.subj));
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
function rcMeta(rec) {
  const v = rec.v, kb = (rcSize(rec.r) / 1024).toFixed(1);
  const t = ['สูตร ' + kb + '\u00a0KB', 'ชิ้นส่วน ' + rec.r.p.length + '\u00a0ชิ้น'];
  if (v.first) t.push('ภาพแรก ' + v.first + '\u00a0ms' + (v.cms != null ? ' (เตรียมตัววาด ' + v.cms + '\u00a0ms)' : ''));
  if (v.full) t.push('ภาพคมเต็มที่ ' + v.full + '\u00a0ms');
  if (v.cpu) t.push('เครื่องนี้ไม่มี WebGL ได้ภาพนิ่ง');
  if (v.bench) t.push('หมุน ' + v.bench.fps + '\u00a0ภาพต่อวินาที ที่ ' + v.bench.px + '\u00a0จุด');
  rec.meta.innerHTML = rcPh(t.join(' · ')).replace(/ · /g, ' <span aria-hidden="true">·</span> ');
  if (!v.full && !v.cpu) setTimeout(() => { if (rec.card.isConnected) rcMeta(rec); }, 400);
  else rcShowText();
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
function rcReport() {
  const o = ['BURIN ภาพจากสูตร รุ่น ' + (typeof VERSION !== 'undefined' ? VERSION : ''), navigator.userAgent, 'WebGL ' + (RC.noGL ? 'ไม่มี' : RC.gl ? 'มี' : 'ยังไม่ได้ใช้') + ', จอ ' + screen.width + 'x' + screen.height + ' x' + (window.devicePixelRatio || 1)];
  if (RC.gl) { try { const d = RC.gl.getExtension('WEBGL_debug_renderer_info'); if (d) o.push(String(RC.gl.getParameter(d.UNMASKED_RENDERER_WEBGL))); } catch (e) { /* not told */ } }
  RCD.cards.forEach((c) => { const v = c.v; o.push((c.r.t || '') + ': สูตร ' + rcSize(c.r) + ' ไบต์, ' + c.r.p.length + ' ชิ้น, ภาพแรก ' + (v.first || '-') + ' ms, เตรียม ' + (v.cms != null ? v.cms : '-') + ' ms, คมเต็มที่ ' + (v.full || '-') + ' ms' + (v.cpu ? ', ภาพนิ่งไม่มี WebGL' : '') + (v.bench ? ', หมุน ' + v.bench.fps + ' fps ที่ ' + v.bench.px : '')); });
  RCD.log.forEach((x) => o.push('AI: ' + x.q + (x.err ? ' ผิด ' + x.err : ' ' + x.ms + ' ms, ' + x.kb + ' ไบต์, ' + x.parts + ' ชิ้น')));
  return o.join('\n');
}
function rcShowText() { const t = $('#rcText'); if (t) t.value = rcReport(); }

