/* BURIN part: geo (loaded when first used) */
/* ---------- ruler, protractor and compass on the page (task 8.5, switch "geo") ----------
   One see-through tool at a time lies on the page and stays at its place while the page slides and zooms. It is a layer of
   its own, never saved: what is drawn with it is ordinary ink in the colour and width of the pen.
   Fingers hold the tool (one moves it, two turn it, as a hand on a real ruler) while the pen draws: a pen put down by an edge
   runs along that edge, by the rim of the protractor along the line of that whole degree, by the circle of the compass round
   its point. Everything measured comes from the numbers of the tool, not from the picture: 50 units of the page are 1 cm,
   the same as the squares of the grid and graph papers. Near corners, ends, crossings and lines already drawn the tool goes
   exactly onto them, so the angle read is the angle of the lines themselves.
   Local axes of a tool: u along it, v down; its place (x, y) is the 0 of the ruler, the middle of the protractor, the needle
   of the compass; a is its turn (radians, clockwise on the screen) ---------- */
const GT = { on: false, ro: false, k: 'rul', x: 0, y: 0, a: 0, th: 40, sd: 0, r: 150, T: 62, pid: '', nid: '', i: 0, el: null, bar: null, pts: new Map(), cen: [], at: {} };
const GT_CM = 50, GT_L = 750, GT_R = 250, GT_IN = 14, GT_D = Math.PI / 180;
const GT_NAME = { rul: 'ไม้บรรทัด', pro: 'ไม้โปรแทรกเตอร์', com: 'วงเวียน' };
const gtT = (th, en) => (typeof tr === 'function' ? tr(th, en) : th);
const gtK = () => (S.base || 1) * (S.zoom || 1);
const gtPx = (n) => n / gtK(); /* n points of the screen in units of the page */
const gtWrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const gtPt = (u, v) => { const c = Math.cos(GT.a), s = Math.sin(GT.a); return [GT.x + u * c - v * s, GT.y + u * s + v * c]; };
const gtLoc = (x, y) => { const c = Math.cos(GT.a), s = Math.sin(GT.a), p = x - GT.x, q = y - GT.y; return [p * c + q * s, -p * s + q * c]; };
const gtDeg = (v) => { const r = Math.round(v * 10) / 10; return Math.abs(r - Math.round(r)) < 0.05 ? String(Math.round(r)) : r.toFixed(1); };
/* a length in cm: tenths, or hundredths when it lies between two marks because it ends on a point already drawn */
const gtCm = (u) => { const c = u / GT_CM, r = Math.round(c * 10) / 10; return Math.abs(c - r) < 0.004 ? r.toFixed(1) : c.toFixed(2); };
const gtLen = (u) => gtCm(u) + '\u00A0' + gtT('ซม.', 'cm');
const gtVal = () => (GT.sd ? 180 - GT.th : GT.th); /* the angle read, from the side the base ray is on */
const gtTilt = () => { const t = ((-GT.a / GT_D) % 180 + 180) % 180; return t > 179.95 ? 0 : t; };
const gtDark = () => darkBg(curBg()) || ((S.page && S.page.paper) === 'board');
/* the needle leg, the hinge and the pencil leg: the legs are as long as the opening needs */
const gtHinge = () => { const L = Math.max(190, GT.r * 0.62); return [GT.r / 2, -Math.sqrt(Math.max(400, L * L - GT.r * GT.r / 4))]; };

function gtStyle() {
  if (document.getElementById('gtStyle')) return;
  const s = document.createElement('style'); s.id = 'gtStyle';
  s.textContent = '.gtool { position: absolute; left: 0; top: 0; width: 0; height: 0; z-index: 3; transform-origin: 0 0; will-change: transform; -webkit-user-select: none; user-select: none; outline: none; --gc: #2F4BB8; --gs: #FFFFFF; }\n.gtool.dk { --gc: #A9BAFF; --gs: #1B212A; }\n'
    + '.gtool canvas { position: absolute; pointer-events: none; }\n.gtool svg { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none; }\n'
    + '.gtool .h { fill: transparent; stroke: transparent; stroke-linecap: round; stroke-linejoin: round; cursor: grab; touch-action: none; }\n.gtool .h.f { pointer-events: fill; }\n.gtool .h.s { fill: none; pointer-events: stroke; }\n.gtool.hold .h { cursor: grabbing; }\n.gtool.edge .h { cursor: crosshair; }\n.gtool.ro .h { pointer-events: none; }\n.gtool.ro .kn { display: none; }\n'
    + '.gtool .kn circle.b { fill: var(--gs); stroke: var(--gc); }\n.gtool .kn path { fill: none; stroke: var(--gc); stroke-linecap: round; stroke-linejoin: round; }\n.gtool .arm { stroke: var(--gc); stroke-linecap: round; fill: none; }\n.gtool .sec { fill: var(--gc); fill-opacity: 0.16; stroke: var(--gc); }\n.gtool .ring { fill: none; stroke: var(--gc); opacity: 0.75; }\n.gtool:focus-visible .foc { stroke: var(--gc); }\n.gtool .foc { fill: none; stroke: none; }\n'
    + '.gtmk { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; z-index: 3; pointer-events: none; }\n.gtmk circle { fill: none; stroke: #D9480F; }\n'
    + '.gtbub { position: absolute; left: 0; top: 0; z-index: 4; pointer-events: none; transform-origin: 0 0; }\n.gtbub b { display: block; transform: translate(-50%, -50%); padding: 3px 9px; border-radius: 10px; background: #1F2A44; color: #FFFFFF; font: 700 17px/1.3 var(--ui); font-variant-numeric: tabular-nums; white-space: nowrap; box-shadow: 0 1px 5px rgba(10, 18, 40, 0.28); }\n.gtbub.dk b { background: #F2F5FF; color: #1F2A44; }\nbody.present .gtbub b, body.showscr .gtbub b { font-size: 24px; }\n'
    + '.gtbar { position: absolute; left: 50%; bottom: 12px; z-index: 6; transform: translateX(-50%); display: flex; align-items: center; gap: 2px; padding: 4px; border-radius: 16px; background: var(--surface); color: var(--fg); box-shadow: var(--shadow); max-width: calc(100% - 12px); box-sizing: border-box; transition: opacity 0.2s; }\n'
    + '.gtbar button { flex: 0 0 auto; min-width: 44px; height: 44px; padding: 0; border: 0; border-radius: 12px; background: none; color: inherit; font: 600 15px/1 var(--ui); display: flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; cursor: pointer; }\n.gtbar button svg { width: 26px; height: 26px; display: block; }\n.gtbar button[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent); }\n.gtbar button.do { padding: 0 12px; color: var(--accent); }\n@media (hover: hover) { .gtbar button:hover { background: var(--surface-2); } .gtbar button[aria-pressed="true"]:hover { background: var(--accent-soft); } }\n.gtbar button:focus-visible, .gtbar input:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; }\n'
    + '.gtbar .sp { flex: 0 0 1px; height: 26px; margin: 0 4px; background: var(--line); }\n.gtbar label { display: flex; align-items: center; gap: 5px; padding: 0 6px; font: 500 15px/1 var(--ui); color: var(--muted); white-space: nowrap; }\n.gtbar input { width: 58px; height: 40px; box-sizing: border-box; padding: 0 4px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface-2); color: var(--fg); font: 700 17px/1 var(--ui); font-variant-numeric: tabular-nums; text-align: center; }\n'
    + 'html.kbup .gtbar { bottom: calc(12px + var(--kb, 0px)) !important; }\nbody.pfoc .gtbar { opacity: 0; pointer-events: none; }\n'
    + '@media (max-width: 640px) { .gtbar .w { display: none; } .gtbar { padding: 3px; gap: 0; } .gtbar button { min-width: 42px; } .gtbar button.do { padding: 0; } .gtbar .sp { display: none; } .gtbar label { padding: 0 1px 0 3px; gap: 3px; } .gtbar input { width: 50px; font-size: 16px; } }\n@media (min-width: 641px) { .gtbar button.do svg { display: none; } }\n@media (prefers-reduced-motion: reduce) { .gtbar { transition: none; } }';
  document.head.appendChild(s);
}
const gtSvg = (d) => '<svg viewBox="0 0 26 26" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + d + '</g></svg>';
const GT_ICO = {
  rul: '<path d="M2.5 17.5L17.5 2.5l6 6-15 15z M6 14l2.4 2.4 M9 11l3.4 3.4 M12 8l2.4 2.4 M15 5l3.4 3.4"/>', pro: '<path d="M2.5 19.5a10.5 10.5 0 0 1 21 0z M13 19.5l4.6-6.6 M13 9v2.6 M5.6 12.1l1.9 1.8 M8.5 19.5a4.5 4.5 0 0 1 9 0"/>',
  com: '<path d="M13 6.4L6.5 22 M13 6.4L19.5 22 M13 2v1 M9.4 15.2h7.2"/><circle cx="13" cy="5" r="2"/>', x: '<path d="M6.5 6.5l13 13 M19.5 6.5l-13 13"/>', ang: '<path d="M22.5 20.5h-19L16 5 M12.5 20.5a9 9 0 0 0-3.3-7"/>', ring: '<circle cx="13" cy="13" r="9.5"/><path d="M13 13h9.5"/><circle cx="13" cy="13" r="0.8" fill="currentColor"/>', side: '<path d="M4 20.5h18 M13 20.5V6 M9 9.5a11 11 0 0 0-5.6 6.6 M17 9.5a11 11 0 0 1 5.6 6.6"/>'
};

/* ----- the pictures: drawn once into a canvas as sharp as the screen shows it; moving and turning only carry it along ----- */
function gtBox() { /* what the picture covers: left, top, width, height in local units */
  if (GT.k === 'rul') return [-GT_IN - 6, -6, GT_L + GT_IN * 2 + 12, GT.T + 16];
  if (GT.k === 'pro') return [-GT_R - 6, -GT_R - 6, GT_R * 2 + 12, GT_R + 34];
  const h = gtHinge(); return [-24, h[1] - 60, GT.r + 58, -h[1] + 84];
}
function gtPaint() {
  if (!GT.el) return; const c = GT.cv, b = gtBox(), B = S.base || 1, q = Math.min(gtK() * Math.min(window.devicePixelRatio || 1, 3), Math.sqrt(5e6 / (b[2] * b[3])));
  const w = Math.ceil(b[2] * q), h = Math.ceil(b[3] * q); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else { const z = c.getContext('2d'); z.setTransform(1, 0, 0, 1, 0, 0); z.clearRect(0, 0, w, h); }
  c.style.left = b[0] * B + 'px'; c.style.top = b[1] * B + 'px'; c.style.width = w / q * B + 'px'; c.style.height = h / q * B + 'px';
  const g = c.getContext('2d'); g.setTransform(q, 0, 0, q, -b[0] * q, -b[1] * q); g.save();
  const k = gtK(), pal = gtDark() ? { f: 'rgba(150,178,255,0.15)', f2: 'rgba(150,178,255,0.06)', e: 'rgba(196,211,255,0.85)', m: '#E6ECFF', mu: 'rgba(214,224,255,0.62)', a: '#A9BAFF', sh: 'rgba(0,0,0,0.5)', hi: 'rgba(255,255,255,0.16)' }
    : { f: 'rgba(206,222,246,0.46)', f2: 'rgba(224,235,250,0.24)', e: 'rgba(52,78,150,0.72)', m: '#1F2A44', mu: 'rgba(48,62,98,0.66)', a: '#2F4BB8', sh: 'rgba(20,30,60,0.28)', hi: 'rgba(255,255,255,0.75)' };
  (GT.k === 'rul' ? gtRuler : GT.k === 'pro' ? gtProt : gtComp)(g, k, pal); g.restore();
  GT.pk = gtPk();
}
const gtPk = () => [GT.k, gtDark() ? 1 : 0, S.base, GT.k === 'com' ? S.color : '', GT.sd].join();
/* the see-through body: its shadow falls only outside it, so the page under it keeps its colours */
function gtBody(g, k, pal, path, fill) {
  g.save(); g.beginPath(); g.rect(-3000, -3000, 6000, 6000); path(); g.clip('evenodd'); g.shadowColor = pal.sh; g.shadowBlur = 7 * (g.getTransform ? g.getTransform().a : 1); g.shadowOffsetY = 2; g.fillStyle = '#000000'; g.beginPath(); path(); g.fill(); g.restore();
  g.beginPath(); path(); g.fillStyle = fill; g.fill(); g.lineWidth = Math.max(1.1 / k, 1.2); g.strokeStyle = pal.e; g.stroke();
}
const gtFont = (g, n, w) => { g.font = (w || 600) + ' ' + n + "px 'IBM Plex Sans Thai', 'Thonburi', system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; };
function gtRR(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function gtRuler(g, k, pal) {
  const T = GT.T, mm = k * 5 >= 2.6;
  gtBody(g, k, pal, () => gtRR(g, -GT_IN, 0, GT_L + GT_IN * 2, T, 5), pal.f);
  g.fillStyle = pal.hi; g.fillRect(-GT_IN + 5, T * 0.5 - 0.8, GT_L + GT_IN * 2 - 10, 1.6);
  const row = (st, len, lw, skip) => { g.beginPath(); for (let u = 0; u <= GT_L; u += st) { if (skip && u % skip === 0) continue; g.moveTo(u, 0); g.lineTo(u, len); g.moveTo(u, T); g.lineTo(u, T - len * 0.8); } g.lineWidth = Math.max(lw, 0.85 / k); g.stroke(); };
  g.lineCap = 'butt'; g.strokeStyle = pal.mu; if (mm) row(5, T * 0.13, 0.8, 25); g.strokeStyle = pal.m; row(25, T * 0.2, 1, 50); row(50, T * 0.28, 1.4);
  const fs = clamp(11.5 / k, 16, 25); gtFont(g, fs); g.fillStyle = pal.m;
  for (let i = 0; i <= GT_L / 50; i++) if (k * 50 > 17 || i % 5 === 0) g.fillText(String(i), i * 50 + (i === 0 ? 3 : 0), T * 0.28 + fs * 0.56);
}
function gtProt(g, k, pal) {
  const R = GT_R, r0 = 112, body = () => { g.moveTo(-R, 0); g.arc(0, 0, R, Math.PI, 0); g.lineTo(R, 16); g.arcTo(R, 22, R - 6, 22, 6); g.lineTo(-R + 6, 22); g.arcTo(-R, 22, -R, 16, 6); g.closePath(); };
  gtBody(g, k, pal, body, pal.f2);
  g.beginPath(); g.moveTo(-R, 0); g.arc(0, 0, R, Math.PI, 0); g.lineTo(r0, 0); g.arc(0, 0, r0, 0, Math.PI, true); g.closePath(); g.fillStyle = pal.f; g.fill();
  const ray = (d, a, b) => { const c = Math.cos(d * GT_D), s = -Math.sin(d * GT_D); g.moveTo(a * c, a * s); g.lineTo(b * c, b * s); }, set = (st, a, b, lw, col, skip) => { g.beginPath(); for (let d = 0; d <= 180; d += st) if (!skip || d % skip) ray(d, a, b); g.lineWidth = Math.max(lw, 0.85 / k); g.strokeStyle = col; g.stroke(); };
  if (k * R * GT_D >= 2.3) set(1, R - 9, R - 1, 0.75, pal.mu, 5);
  set(5, R - 14, R - 1, 1, pal.m, 10); set(10, R - 20, R - 1, 1.4, pal.m); set(10, r0, r0 + 9, 0.9, pal.mu); set(30, 16, r0, 0.7, pal.mu);
  g.beginPath(); g.arc(0, 0, r0, Math.PI, 0); g.lineWidth = Math.max(0.9, 0.8 / k); g.strokeStyle = pal.mu; g.stroke();
  /* two rows of numbers, as on the plastic one; the row being read is the strong one */
  const fs = clamp(11 / k, 14.5, 23), step = k * R * 10 * GT_D > 15 ? 10 : 30;
  for (let d = 0; d <= 180; d += step) for (const o of [0, 1]) {
    const rr = R - 21 - fs * (o ? 1.72 : 0.66), mine = (o === 0) === (GT.sd === 0), n = o === 0 ? d : 180 - d, e0 = n ? 3.1 : 2.6, dd = d === 0 ? e0 : d === 180 ? 180 - e0 : d;
    gtFont(g, (mine ? fs : fs * 0.86) * (n === 180 ? 0.86 : 1), mine ? 700 : 500); g.fillStyle = mine ? pal.a : pal.mu;
    g.save(); g.translate(rr * Math.cos(dd * GT_D), -rr * Math.sin(dd * GT_D)); g.rotate((90 - dd) * GT_D); g.fillText(String(n), 0, 0); g.restore();
  }
  g.beginPath(); g.moveTo(-R + 2, 0); g.lineTo(R - 2, 0); g.lineWidth = Math.max(1.3, 1 / k); g.strokeStyle = pal.m; g.stroke();
  g.beginPath(); g.moveTo(0, -11); g.lineTo(0, 11); g.stroke(); g.beginPath(); g.arc(0, 0, 5, 0, 7); g.lineWidth = Math.max(1, 0.9 / k); g.stroke();
}
function gtComp(g, k, pal) {
  const r = GT.r, h = gtHinge(), ink = okHex(S.color) ? S.color : '#2F4BB8', L = Math.hypot(h[0], h[1]), n = [h[0] / L, h[1] / L], q = [(r - h[0]) / L, -h[1] / L];
  const dk = gtDark(), steel = (x0, y0, x1, y1) => { const m = g.createLinearGradient(x0, y0, x1, y1); m.addColorStop(0, dk ? '#7E8AA6' : '#8D99B3'); m.addColorStop(0.45, dk ? '#E9EEFA' : '#F4F7FD'); m.addColorStop(1, dk ? '#6A7692' : '#74819E'); return m; };
  const bar = (A, d, a, b, wa, wb) => { const nx = -d[1], ny = d[0], P = (t, w) => [A[0] + d[0] * t + nx * w, A[1] + d[1] * t + ny * w], p = [P(a, wa), P(b, wb), P(b, -wb), P(a, -wa)]; g.beginPath(); p.forEach((z, i) => (i ? g.lineTo(z[0], z[1]) : g.moveTo(z[0], z[1]))); g.closePath(); g.fillStyle = steel(p[0][0], p[0][1], p[3][0], p[3][1]); g.fill(); g.lineWidth = Math.max(0.9, 0.8 / k); g.strokeStyle = 'rgba(38,48,78,0.75)'; g.lineJoin = 'round'; g.stroke(); };
  g.globalAlpha = 0.94;
  g.lineCap = 'round'; g.strokeStyle = 'rgba(70,82,115,0.85)'; g.lineWidth = 3.4; { const y = 0.56, a = [n[0] * L * y, n[1] * L * y], b = [r + (h[0] - r) * y, h[1] * y]; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, a[1] - 9, b[0], b[1]); g.stroke(); }
  /* the needle leg: from the needle's point up to the hinge */
  g.strokeStyle = dk ? '#E9EEFA' : '#38435F'; g.lineWidth = Math.max(1.8, 1.5 / k); g.beginPath(); g.moveTo(0, 0); g.lineTo(n[0] * 22, n[1] * 22); g.stroke();
  bar([0, 0], n, 20, L, 3.2, 7);
  /* the pencil leg: a real pencil in a ring; its lead has the colour of the pen */
  const up = [-q[0], -q[1]]; bar([r, 0], up, 78, L, 4.6, 7);
  { const px = (t, w) => [r + up[0] * t - up[1] * w, up[1] * t + up[0] * w], quad = (a, wa, b, wb, col) => { const p = [px(a, wa), px(b, wb), px(b, -wb), px(a, -wa)]; g.beginPath(); p.forEach((z, i) => (i ? g.lineTo(z[0], z[1]) : g.moveTo(z[0], z[1]))); g.closePath(); g.fillStyle = col; g.fill(); };
    quad(24, 7, 98, 7, '#F2B63C'); quad(24, 2.4, 98, 2.4, '#FFD16E'); quad(8, 2.4, 24, 7, '#F3DDBA'); quad(0, 0.4, 8.4, 2.5, ink); quad(94, 7, 99, 7, '#C98C1E');
    g.beginPath(); for (const [t, w] of [[0, 0], [24, 7], [98, 7], [98, -7], [24, -7]]) { const z = px(t, w); g.lineTo(z[0], z[1]); } g.closePath(); g.lineWidth = Math.max(0.9, 0.8 / k); g.strokeStyle = 'rgba(70,52,20,0.8)'; g.stroke();
    quad(64, 9.5, 80, 9.5, '#5E6B8A'); quad(66, 9.5, 69, 9.5, '#A9B5CF'); }
  /* the hinge and its grip */
  g.beginPath(); gtRR(g, h[0] - 5.5, h[1] - 46, 11, 34, 4); g.fillStyle = steel(h[0] - 6, 0, h[0] + 6, 0); g.fill(); g.strokeStyle = 'rgba(38,48,78,0.75)'; g.stroke();
  g.beginPath(); for (let i = 0; i < 6; i++) { g.moveTo(h[0] - 5, h[1] - 41 + i * 5); g.lineTo(h[0] + 5, h[1] - 41 + i * 5); } g.lineWidth = 0.9; g.strokeStyle = 'rgba(38,48,78,0.4)'; g.stroke();
  g.beginPath(); g.arc(h[0], h[1], 14, 0, 7); g.fillStyle = steel(h[0] - 14, h[1] - 14, h[0] + 14, h[1] + 14); g.fill(); g.lineWidth = Math.max(1, 0.8 / k); g.strokeStyle = 'rgba(38,48,78,0.8)'; g.stroke();
  g.beginPath(); g.arc(h[0], h[1], 4.5, 0, 7); g.fillStyle = '#5E6B8A'; g.fill();
}

/* ----- what is held and what is seen of the state: areas for the fingers, the handles, the arm, the circle ----- */
function gtKnob(u, v, part, icon) { /* a round handle of 30 points with 44 to touch, whatever the zoom */
  const q = gtPx(1); return '<g class="kn" transform="translate(' + u + ' ' + v + ')"><circle class="b" r="' + 14 * q + '" stroke-width="' + 1.8 * q + '"/><g transform="scale(' + q + ')"><path stroke-width="1.9" d="' + (icon === 'turn' ? 'M-6 2.5a6.4 6.4 0 1 1 3 3.2 M-9 -0.5l3 3.4 3.4-2.8' : 'M-3 -5v10 M3 -5v10') + '"/></g></g><circle class="h f" data-part="' + part + '" cx="' + u + '" cy="' + v + '" r="' + 23 * q + '"/>';
}
function gtLook() {
  if (!GT.el) return; const q = gtPx(1); let h = '';
  if (GT.k === 'rul') {
    h = '<rect class="h f" data-part="body" x="' + -GT_IN + '" y="0" width="' + (GT_L + GT_IN * 2) + '" height="' + GT.T + '"/><rect class="foc" x="' + (-GT_IN - 4) + '" y="-4" width="' + (GT_L + GT_IN * 2 + 8) + '" height="' + (GT.T + 8) + '" stroke-width="' + 2 * q + '"/>' + gtKnob(GT_L / 2, GT.T / 2, 'grip') + gtKnob(GT_L + GT_IN + 19 * q, GT.T / 2, 'turn', 'turn');
  } else if (GT.k === 'pro') {
    h = '<path class="h f" data-part="body" d="M' + -GT_R + ' 0A' + GT_R + ' ' + GT_R + ' 0 0 1 ' + GT_R + ' 0V22H' + -GT_R + 'z"/><path class="foc" stroke-width="' + 2 * q + '" d="M' + (-GT_R - 4) + ' 0A' + (GT_R + 4) + ' ' + (GT_R + 4) + ' 0 0 1 ' + (GT_R + 4) + ' 0V26H' + (-GT_R - 4) + 'z"/><path class="sec"/><path class="arm"/><g class="ag"></g>' + gtKnob(0, -GT_R * 0.62, 'grip') + gtKnob((GT.sd ? 1 : -1) * (GT_R + 19 * q), 11, 'turn', 'turn');
  } else {
    h = '<circle class="ring"/><path class="h s" data-part="body" stroke-width="' + Math.max(30, 40 * q) + '"/><path class="h s" data-part="leg" stroke-width="' + Math.max(30, 40 * q) + '"/><circle class="h f" data-part="body"/><path class="foc" stroke-width="' + 2 * q + '"/>';
  }
  GT.g.innerHTML = h; GT.g.setAttribute('transform', 'scale(' + (S.base || 1) + ')'); for (const n of GT.mk.childNodes) n.setAttribute('transform', 'scale(' + (S.base || 1) + ')'); GT.lk = gtK(); gtShape();
}
/* the parts that change while the tool is set: the arm of the protractor, the opening of the compass */
function gtShape() {
  const q = gtPx(1), $g = (s) => GT.g.querySelector(s);
  if (GT.k === 'pro') {
    const t = GT.th * GT_D, c = Math.cos(t), s = -Math.sin(t), e = GT_R + 21 * q, rr = 60, x0 = GT.sd ? -rr : rr;
    $g('.arm').setAttribute('d', 'M0 0L' + c * (e - 14 * q) + ' ' + s * (e - 14 * q)); $g('.arm').setAttribute('stroke-width', 2.4 * q);
    $g('.sec').setAttribute('d', 'M0 0L' + x0 + ' 0A' + rr + ' ' + rr + ' 0 0 ' + (GT.sd ? 1 : 0) + ' ' + rr * c + ' ' + rr * s + 'z'); $g('.sec').setAttribute('stroke-width', 1.4 * q);
    $g('.ag').innerHTML = '<g transform="rotate(' + (90 - GT.th) + ' ' + c * e + ' ' + s * e + ')">' + gtKnob(c * e, s * e, 'arm') + '</g>';
  } else if (GT.k === 'com') {
    const h = gtHinge(), R = $g('.ring'), b = GT.g.querySelectorAll('[data-part="body"]');
    R.setAttribute('r', GT.r); R.setAttribute('stroke-width', 1.5 * q); R.setAttribute('stroke-dasharray', 5 * q + ' ' + 5 * q);
    b[0].setAttribute('d', 'M0 0L' + h[0] + ' ' + h[1] + 'V' + (h[1] - 40)); $g('[data-part="leg"]').setAttribute('d', 'M' + GT.r + ' 0L' + (GT.r + (h[0] - GT.r) * 0.86) + ' ' + h[1] * 0.86);
    b[1].setAttribute('cx', h[0]); b[1].setAttribute('cy', h[1]); b[1].setAttribute('r', 24 * q); $g('.foc').setAttribute('d', 'M0 0L' + h[0] + ' ' + h[1] + 'L' + GT.r + ' 0');
  }
}
/* where the tool stands, its number beside it, the points it holds on to */
function gtPlace() {
  if (!GT.el) return; const B = S.base || 1; GT.el.style.transform = 'translate(' + (GT.x * B).toFixed(2) + 'px,' + (GT.y * B).toFixed(2) + 'px) rotate(' + GT.a.toFixed(5) + 'rad)';
  let t = '', p = null; const d = GT.draw, q = gtPx(1);
  if (d) { t = d.txt; p = d.at; }
  else if (GT.k === 'pro') { t = gtDeg(gtVal()) + '°'; const m = (GT.sd ? (180 + GT.th) / 2 : GT.th / 2) * GT_D, rr = Math.max(100, 50 * q); p = gtPt(rr * Math.cos(m), -rr * Math.sin(m)); }
  else if (GT.k === 'com') { t = gtLen(GT.r); p = gtPt(GT.r / 2, 20 * q); }
  else if (GT.show > performance.now()) { t = gtDeg(gtTilt()) + '°'; p = gtPt(GT_L / 2 + 62 * q, -22 * q); }
  GT.bub.hidden = !t; if (t) { if (GT.bt !== t) { GT.bt = t; GT.bub.firstChild.textContent = t; } GT.bub.style.transform = 'translate(' + (p[0] * B).toFixed(1) + 'px,' + (p[1] * B).toFixed(1) + 'px) scale(' + 1 / (S.zoom || 1) + ')'; }
  const mk = GT.pts.size && GT.moved ? GT.marks || [] : [], ms = mk.map((m) => '<circle cx="' + m[0].toFixed(1) + '" cy="' + m[1].toFixed(1) + '" r="' + (8 * q).toFixed(2) + '" stroke-width="' + (2.2 * q).toFixed(2) + '"/>').join('');
  if (ms !== GT.ms) { GT.ms = ms; GT.mk.firstChild.innerHTML = ms; }
  gtNums(); gtSend();
}

/* ----- what is drawn on the page that a tool can hold on to ----- */
const gtSig = () => { let n = 0, z = ''; for (const r of shownStrokes()) { n++; z = r.s.id; } return S.pid + '|' + n + '|' + z + '|' + (S.undo ? S.undo.length : 0); };
/* straight pieces with their fitted direction, corners, ends and crossings; letters are too small to count */
function gtFind() {
  const sig = gtSig(); if (GT.fs === sig) return GT.found; GT.fs = sig;
  const segs = [], pts = [], ls = [];
  let all = shownStrokes().filter((r) => { const s = r.s; if (!s || !s.p || s.p.length < 6 || s.k === 'h' || s.k === 'n' || s.k === 'e' || s.gm) return false; const b = sbox(s); return Math.hypot(b[2] - b[0], b[3] - b[1]) >= 45; });
  if (all.length > 400) all = all.slice(-400);
  for (const { s } of all) {
    const p = strokePts(s.p), v = rdp(p, 2.6), n = p.length, closed = Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) < 3, mine = []; let from = 0;
    for (let i = 0; i < v.length - 1; i++) {
      const A = v[i], B = v[i + 1], len = Math.hypot(B[0] - A[0], B[1] - A[1]); let i0 = from; while (i0 < n && p[i0] !== A) i0++; let i1 = i0 + 1; while (i1 < n - 1 && p[i1] !== B) i1++; from = i1;
      let dev = 0; for (let j = i0; j <= i1; j++) dev = Math.max(dev, Math.abs((B[1] - A[1]) * (p[j][0] - A[0]) - (B[0] - A[0]) * (p[j][1] - A[1])) / (len || 1));
      if (len < 26 || dev > len * 0.035) { mine.push(null); continue; }
      /* a line drawn by hand: its direction is that of all its points, not of its two ends */
      let a = Math.atan2(B[1] - A[1], B[0] - A[0]), m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], b0 = A, b1 = B;
      if (dev > 0.25 && i1 - i0 > 3) { let x = 0, y = 0, xx = 0, yy = 0, xy = 0; const c = i1 - i0 + 1; for (let j = i0; j <= i1; j++) { x += p[j][0]; y += p[j][1]; } x /= c; y /= c; for (let j = i0; j <= i1; j++) { const e = p[j][0] - x, f = p[j][1] - y; xx += e * e; yy += f * f; xy += e * f; } const t = Math.atan2(2 * xy, xx - yy) / 2; a = Math.abs(gtWrap(t - a)) > 1.5 ? t + Math.PI : t; m = [x, y]; const pr = (z) => { const w = (z[0] - x) * Math.cos(a) + (z[1] - y) * Math.sin(a); return [x + w * Math.cos(a), y + w * Math.sin(a)]; }; b0 = pr(A); b1 = pr(B); }
      const g = { a, m, p: b0, q: b1, l: len }; segs.push(g); mine.push(g);
    }
    for (let i = 1; i < v.length - 1; i++) if (mine[i - 1] && mine[i]) pts.push([v[i][0], v[i][1], 0]);
    if (closed && mine[0] && mine[mine.length - 1]) pts.push([p[0][0], p[0][1], 0]); else if (!closed) pts.push([p[0][0], p[0][1], 1], [p[n - 1][0], p[n - 1][1], 1]);
    ls.push({ b: sbox(s), v: rdp(p, 0.5) });
  }
  /* two lines whose ends meet: the corner is where they would cross */
  const cut = (s, t) => { const d = Math.sin(t.a - s.a); if (Math.abs(d) < 0.12) return null; const w = ((t.m[0] - s.m[0]) * Math.sin(t.a) - (t.m[1] - s.m[1]) * Math.cos(t.a)) / d; return [s.m[0] + w * Math.cos(s.a), s.m[1] + w * Math.sin(s.a)]; };
  for (let i = 0; i < segs.length && i < 300; i++) for (let j = i + 1; j < segs.length && j < 300; j++) { const s = segs[i], t = segs[j]; for (const e of [s.p, s.q]) for (const f of [t.p, t.q]) if (Math.hypot(e[0] - f[0], e[1] - f[1]) < 14) { const c = cut(s, t); if (c && Math.hypot(c[0] - e[0], c[1] - e[1]) < 16 && Math.hypot(c[0] - f[0], c[1] - f[1]) < 16) pts.push([c[0], c[1], 0]); } }
  /* lines and arcs that cross */
  for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length && pts.length < 2000; j++) {
    const A = ls[i], B = ls[j]; if (A.b[2] < B.b[0] || B.b[2] < A.b[0] || A.b[3] < B.b[1] || B.b[3] < A.b[1]) continue;
    for (let m = 1; m < A.v.length; m++) { const a = A.v[m - 1], b = A.v[m], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]); if (x1 < B.b[0] || x0 > B.b[2] || y1 < B.b[1] || y0 > B.b[3]) continue;
      for (let n = 1; n < B.v.length; n++) { const c = B.v[n - 1], d = B.v[n]; if (Math.max(c[0], d[0]) < x0 || Math.min(c[0], d[0]) > x1 || Math.max(c[1], d[1]) < y0 || Math.min(c[1], d[1]) > y1) continue; const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], e = r[0] * s[1] - r[1] * s[0]; if (Math.abs(e) < 1e-6) continue; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / e, w = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / e; if (t >= 0 && t <= 1 && w >= 0 && w <= 1) pts.push([a[0] + r[0] * t, a[1] + r[1] * t, 0]); } }
  }
  return (GT.found = { segs, pts });
}
function gtPick(x, y, tol) { /* the point to hold on to: a corner or a crossing before an end, then where the needle stood before */
  let best = null, bd = 1e9; for (const p of gtFind().pts.concat(GT.cen.filter((c) => c[3] === S.pid))) { const d = Math.hypot(p[0] - x, p[1] - y); if (d > tol) continue; const s = d + p[2] * tol * 0.5; if (s < bd) { bd = s; best = p; } } return best;
}
/* the directions of the lines that leave a point */
function gtRays(c) {
  const out = []; for (const s of gtFind().segs) {
    const u = [Math.cos(s.a), Math.sin(s.a)], off = Math.abs((c[0] - s.m[0]) * u[1] - (c[1] - s.m[1]) * u[0]); if (off > 5) continue;
    for (const [e, a] of [[s.p, s.a + Math.PI], [s.q, s.a]]) { const w = (e[0] - c[0]) * Math.cos(a) + (e[1] - c[1]) * Math.sin(a); if (w > 18) { const o = e === s.p ? s.q : s.p, b = (o[0] - c[0]) * Math.cos(a) + (o[1] - c[1]) * Math.sin(a); if (b < 16 && !out.some((z) => Math.abs(gtWrap(z - a)) < 0.02)) out.push(a); } }
  } return out;
}
const gtTh = (a) => { const t = ((GT.a - a) / GT_D % 360 + 360) % 360; return t > 359.9 ? 0 : t; }; /* a direction of the page on the scale of the protractor */

/* ----- setting the tool: from where the fingers would put it to where it lies ----- */
function gtSnap(mode) {
  const R = GT.raw, tol = gtPx(12); GT.marks = []; GT.x = R.x; GT.y = R.y; GT.a = R.a;
  const near = (list, w) => { let b = null, d = w; for (const a of list) { const e = Math.abs(gtWrap(a - R.a)); if (e < d) { d = e; b = a; } } return b; };
  if (GT.k === 'com') { const p = gtPick(R.x, R.y, tol); if (p) { GT.x = p[0]; GT.y = p[1]; GT.marks = [p]; } return; }
  const F = gtFind();
  if (GT.k === 'pro') {
    const p = mode === 'turn' ? (GT.held && [GT.x, GT.y]) : gtPick(R.x, R.y, tol), ang = 12 * GT_D;
    if (p) {
      if (mode !== 'turn') { GT.x = p[0]; GT.y = p[1]; GT.marks = [p]; }
      const rays = gtRays([GT.x, GT.y]); let b = null, bd = 1e9;
      for (const a of rays) for (const sd of [0, 1]) { const na = sd ? a - Math.PI : a, d = Math.abs(gtWrap(na - R.a)); if (d > ang) continue; const up = rays.some((z) => { const t = ((na - z) / GT_D % 360 + 360) % 360; return t > 1 && t < 179; }); const s = d + (up || rays.length < 2 ? 0 : 0.5) + (sd === GT.sd ? 0 : 0.02); if (s < bd) { bd = s; b = [na, sd]; } }
      if (b) { GT.a = b[0]; const key = Math.round(GT.x) + ',' + Math.round(GT.y) + ',' + b[0].toFixed(3); if (GT.held !== key) { const sd0 = GT.sd; if (!rays.some((z) => { const t = gtTh(z); return GT.sd ? Math.abs(t - 180) < 1 : t < 1 || t > 359; })) GT.sd = b[1]; let bt = null; for (const z of rays) { const t = gtTh(z); if (t > 1 && t < 179 && (bt == null || Math.abs(t - GT.th) < Math.abs(bt - GT.th))) bt = t; } if (bt != null) GT.th = bt; GT.held = key; if (sd0 !== GT.sd) gtFlip(); else gtShape(); } }
      else GT.held = mode === 'turn' ? GT.held : 'c';
      return;
    }
    if (mode !== 'turn') GT.held = '';
    const c = [R.x, R.y]; let b = null, bd = tol;
    if (mode !== 'turn') for (const s of F.segs) { const u = [Math.cos(s.a), Math.sin(s.a)], w = (c[0] - s.m[0]) * u[0] + (c[1] - s.m[1]) * u[1], off = Math.abs((c[0] - s.m[0]) * u[1] - (c[1] - s.m[1]) * u[0]), e = near([s.a, s.a + Math.PI], 6 * GT_D); if (e != null && Math.abs(w) < s.l / 2 + 10 && off < bd) { bd = off; b = [s.m[0] + w * u[0], s.m[1] + w * u[1], e]; } }
    if (b) { GT.x = b[0]; GT.y = b[1]; GT.a = b[2]; return; }
    const e = near([0, 1, 2, 3].map((i) => i * Math.PI / 2), 2 * GT_D); if (e != null) GT.a = e; return;
  }
  /* the ruler: laid through two points when it nearly passes them (the two ends of a line, two crossings), or through one */
  const c = Math.cos(R.a), s = Math.sin(R.a); let P2 = [], best = null;
  for (const top of [0, GT.T]) { /* either edge */
    const l = []; for (const p of F.pts.concat(GT.cen.filter((z) => z[3] === S.pid))) { const dx = p[0] - R.x, dy = p[1] - R.y, u = dx * c + dy * s, v = -dx * s + dy * c - top; if (u > -10 && u < GT_L + 10 && Math.abs(v) < tol) l.push([u, v, p]); }
    l.sort((m, n) => m[0] - n[0]); if (!l.length) continue;
    const lim = 3 * GT_D; for (let i = 0; i < l.length; i++) for (let j = l.length - 1; j > i; j--) { const w = l[j][0] - l[i][0]; if (w < 36) break; if (Math.abs(Math.atan2(l[j][1] - l[i][1], w)) > lim) continue; const sc = Math.abs(l[i][1]) + Math.abs(l[j][1]) + (l[i][2][2] + l[j][2][2]) * tol * 0.3 - w * 0.01; if (!best || sc < best[0]) best = [sc, l[i][2], l[j][2], top]; }
    if (l.length && !P2.length) { l.sort((m, n) => Math.abs(m[1]) + m[2][2] * 3 - Math.abs(n[1]) - n[2][2] * 3); P2 = [l[0][2], top]; }
  }
  const lay = (p, top) => { const n = [-Math.sin(GT.a), Math.cos(GT.a)], v = (p[0] - GT.x) * n[0] + (p[1] - GT.y) * n[1] - top; if (mode !== 'turn') { GT.x += v * n[0]; GT.y += v * n[1]; } };
  if (best && (mode !== 'turn' || Math.hypot(best[1][0] - R.x, best[1][1] - R.y) < 6)) { GT.a = Math.atan2(best[2][1] - best[1][1], best[2][0] - best[1][0]); lay(best[1], best[3]); GT.marks = [best[1], best[2]]; }
  else {
    /* square to the page, every 15 degrees, or parallel or at a right angle to a line close by */
    const l = []; for (let i = 0; i < 24; i++) l.push(i * Math.PI / 12); let e = near(l, 1.6 * GT_D); const l2 = []; for (const g of F.segs) if (g.l > 60) for (let i = 0; i < 4; i++) l2.push(g.a + i * Math.PI / 2); const e2 = near(l2, 1.6 * GT_D); if (e2 != null && (e == null || Math.abs(gtWrap(e2 - R.a)) <= Math.abs(gtWrap(e - R.a)))) e = e2; if (e != null) GT.a = e;
    if (P2.length && mode !== 'turn') { lay(P2[0], P2[1]); GT.marks = [P2[0]]; }
  }
  /* the 0 of the scale goes onto a point it nearly touches */
  if (mode !== 'turn' && GT.marks.length) { const u = [Math.cos(GT.a), Math.sin(GT.a)]; let b = null, bd = tol; for (const p of GT.marks) { const w = (p[0] - GT.x) * u[0] + (p[1] - GT.y) * u[1]; if (Math.abs(w) < Math.abs(bd)) { bd = w; b = p; } } if (b) { GT.x += bd * u[0]; GT.y += bd * u[1]; } }
}
function gtFlip() { gtLook(); gtPaint(); }
function gtSetArm(x, y) { /* the arm: whole degrees, or exactly onto a line that leaves the middle */
  const a = Math.atan2(y - GT.y, x - GT.x); let t = gtTh(a); if (t > 270) t = 0; else if (t > 180) t = 180;
  let b = null, bd = Math.max(1.6, gtPx(9) / GT_R / GT_D); for (const z of gtRays([GT.x, GT.y])) { const w = gtTh(z); if (w <= 180.05 && Math.abs(w - t) < bd) { bd = Math.abs(w - t); b = Math.min(w, 180); } }
  GT.th = b != null ? b : Math.round(t); gtShape();
}
function gtSetLeg(x, y) {
  const p = gtPick(x, y, gtPx(10)), q = p && Math.hypot(p[0] - GT.x, p[1] - GT.y) > 12 ? p : null, d = q ? Math.hypot(q[0] - GT.x, q[1] - GT.y) : Math.round(Math.hypot(x - GT.x, y - GT.y) / 5) * 5;
  GT.marks = q ? [q] : []; GT.r = clamp(d, 10, 900); GT.a = q ? Math.atan2(q[1] - GT.y, q[0] - GT.x) : Math.atan2(y - GT.y, x - GT.x); gtShape(); gtPaint();
}

/* ----- the fingers (and the mouse, and a pen on a handle) ----- */
function gtHands() {
  const el = GT.el, P2 = GT.pts;
  const claim = (e, part) => {
    e.preventDefault(); e.stopImmediatePropagation(); closePops(); try { glideStop(); } catch (er) { /* none */ }
    try { vp.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    if (!P2.size) { GT.mode = part; GT.moved = false; GT.raw = { x: GT.x, y: GT.y, a: GT.a }; }
    P2.set(e.pointerId, { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, sx: e.clientX, sy: e.clientY, t: now() });
    if (P2.size === 2) { GT.mode = GT.mode === 'arm' || GT.mode === 'leg' ? GT.mode : 'two'; GT.moved = true; GT.raw = { x: GT.x, y: GT.y, a: GT.a }; for (const p of P2.values()) { p.lx = p.x; p.ly = p.y; } }
    el.classList.add('hold');
  };
  const resting = (e) => e.pointerType === 'touch' && (S.penDown > 0 || now() - (S.lastPen || 0) < 650 || Math.max(e.width || 0, e.height || 0) > 90);
  const busy = () => { for (const q of P.values()) if (q.mode !== 'ignore') return true; return false; };
  const down = (e) => {
    if (!GT.on || GT.ro) return; gtSync();
    /* the pen comes down: the tool lies still where it is, as under a hand that holds it */
    if (e.pointerType === 'pen' && P2.size) gtDrop();
    const h = e.target && e.target.closest ? e.target.closest('.gtool .h') : null;
    if (!h) { /* the second finger may land beside the tool */
      if (P2.size === 1 && e.pointerType === 'touch' && !resting(e) && !(e.target.closest && e.target.closest('.no-ink,button,input'))) claim(e); return;
    }
    if (e.button > 0 || resting(e) || P2.size > 1 || (!P2.size && busy())) return;
    const part = h.dataset.part, kn = part === 'arm' || part === 'turn', draws = S.tool === 'pen' || S.tool === 'hl', [x, y] = toLogical(e.clientX, e.clientY);
    if (e.pointerType === 'pen') { if (!draws || !(kn || (part === 'leg' && !gtNear(x, y, 'pen')))) return; }
    else if (draws && !kn && (e.pointerType === 'mouse' ? !mouseHandOn() : S.finger) && gtNear(x, y, e.pointerType)) return;
    claim(e, part === 'grip' ? 'body' : part);
  };
  const run = () => {
    GT.raf = 0; if (!P2.size || !GT.on) return; const L = [...P2.values()], A = L[0];
    if (!GT.moved) { if (Math.hypot(A.x - A.sx, A.y - A.sy) < 4) return; GT.moved = true; }
    const [x, y] = toLogical(A.x, A.y), [px, py] = toLogical(A.lx, A.ly), R = GT.raw;
    if (GT.mode === 'arm') gtSetArm(x, y);
    else if (GT.mode === 'leg') gtSetLeg(x, y);
    else if (GT.mode === 'turn') { R.a += gtWrap(Math.atan2(y - GT.y, x - GT.x) - Math.atan2(py - GT.y, px - GT.x)); gtSnap('turn'); GT.show = performance.now() + 1500; }
    else {
      if (L.length > 1) { const B = L[1], [bx, by] = toLogical(B.x, B.y), [qx, qy] = toLogical(B.lx, B.ly), m0 = [(px + qx) / 2, (py + qy) / 2], m1 = [(x + bx) / 2, (y + by) / 2], d = gtWrap(Math.atan2(by - y, bx - x) - Math.atan2(qy - py, qx - px)), c = Math.cos(d), s = Math.sin(d), ux = R.x - m0[0], uy = R.y - m0[1]; R.x = m1[0] + ux * c - uy * s; R.y = m1[1] + ux * s + uy * c; R.a += d; GT.show = performance.now() + 1500; }
      else { R.x += x - px; R.y += y - py; }
      gtSnap(L.length > 1 ? 'two' : 'move');
    }
    for (const p of L) { p.lx = p.x; p.ly = p.y; } gtPlace();
  };
  const move = (e) => {
    const p = P2.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse' && !e.buttons && GT.on && !GT.ro) { const h = e.target && e.target.closest && e.target.closest('.gtool .h'); if (h) { const k = h.dataset.part, [x, y] = toLogical(e.clientX, e.clientY); el.classList.toggle('edge', (k === 'body' || k === 'leg') && (S.tool === 'pen' || S.tool === 'hl') && !mouseHandOn() && !!gtNear(x, y, 'mouse')); } } return; }
    e.stopImmediatePropagation(); p.x = e.clientX; p.y = e.clientY; if (!GT.raf) GT.raf = requestAnimationFrame(run);
  };
  const up = (e) => { if (!P2.has(e.pointerId)) return; e.stopImmediatePropagation(); if (GT.raf) { cancelAnimationFrame(GT.raf); run(); } P2.delete(e.pointerId); if (P2.size) { GT.mode = 'body'; GT.raw = { x: GT.x, y: GT.y, a: GT.a }; for (const p of P2.values()) { p.lx = p.x; p.ly = p.y; } } else gtDrop(); };
  const key = (e) => {
    if (!GT.on || GT.ro) return; const t = e.target, typing = t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]');
    if (e.key === 'Escape' && !typing && !S.sel && !document.querySelector('.sheet:not([hidden])') && ![...document.querySelectorAll('.pop')].some((p) => !p.hidden)) { e.preventDefault(); e.stopImmediatePropagation(); gtClose(); return; }
    if (t !== el) return; const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!m) return; e.preventDefault(); e.stopImmediatePropagation();
    if (e.shiftKey) { GT.a += (m[0] || m[1]) * GT_D; GT.show = performance.now() + 1500; } else { GT.x += m[0] * 5; GT.y += m[1] * 5; } GT.held = ''; gtPlace();
  };
  const w = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]; for (const [n, f] of w) vp.addEventListener(n, f, true); document.addEventListener('keydown', key, true);
  GT.off = () => { for (const [n, f] of w) vp.removeEventListener(n, f, true); document.removeEventListener('keydown', key, true); };
}
function gtDrop() { GT.pts.clear(); if (GT.raf) cancelAnimationFrame(GT.raf); GT.raf = 0; GT.raw = null; GT.mode = ''; GT.moved = false; if (GT.el) GT.el.classList.remove('hold'); gtPlace(); gtSend(true); clearTimeout(GT.bubT); GT.bubT = setTimeout(gtPlace, 1550); }

/* ----- the pen by an edge (called by the app's own pen code: beginTool, onMove, onUp) ----- */
/* what a pen put down here would follow; null: it writes as always */
function gtNear(x, y, type) {
  if (!GT.on || GT.ro) return null; const [u, v] = gtLoc(x, y), tol = gtPx(type === 'touch' ? 20 : type === 'mouse' ? 9 : 12), D = [Math.cos(GT.a), Math.sin(GT.a)];
  if (GT.k === 'rul') {
    const T = GT.T, inb = type === 'pen' ? T / 2 : Math.min(T * 0.3, tol); if (u < -GT_IN - tol || u > GT_L + GT_IN + tol || v < -tol || v > T + tol || (v > inb && v < T - inb)) return null;
    const lo = v < T / 2; return { t: 'line', o: gtPt(0, lo ? 0 : T), d: D, a: -GT_IN, b: GT_L + GT_IN, n: lo ? -1 : 1 };
  }
  const d = Math.hypot(u, v);
  if (GT.k === 'pro') {
    if (Math.abs(u) <= GT_R + tol && v > -Math.min(tol, 14) && v < 22 + tol) return { t: 'line', o: [GT.x, GT.y], d: D, a: -GT_R, b: GT_R, n: 1 };
    if (v < 0 && Math.abs(d - GT_R) < tol * 0.85) { let t = Math.atan2(-v, u) / GT_D; t = Math.abs(t - GT.th) < 0.6 ? GT.th : Math.round(t); const w = GT.a - t * GT_D; return { t: 'ray', o: [GT.x, GT.y], d: [Math.cos(w), Math.sin(w)], deg: t }; }
    return null;
  }
  if (Math.abs(d - GT.r) < tol) return { t: 'arc', c: [GT.x, GT.y], r: GT.r, last: Math.atan2(y - GT.y, x - GT.x), sw: 0 };
  return null;
}
/* along the edge: ends go to a point already drawn on that line, or to the next millimetre */
function gtAlong(g, x, y) {
  const w = clamp((x - g.o[0]) * g.d[0] + (y - g.o[1]) * g.d[1], g.a, g.b), tol = gtPx(9); let b = null, bd = tol;
  for (const p of gtFind().pts) { const s = (p[0] - g.o[0]) * g.d[0] + (p[1] - g.o[1]) * g.d[1], off = Math.abs((p[0] - g.o[0]) * g.d[1] - (p[1] - g.o[1]) * g.d[0]); if (off < 2 && Math.abs(s - w) < bd) { bd = Math.abs(s - w); b = s; } }
  return b != null ? b : Math.round(w / 5) * 5;
}
const gtOn = (g, s) => [g.o[0] + g.d[0] * s, g.o[1] + g.d[1] * s];
function gtArc(c, r, a, sw) { const n = clamp(Math.ceil(Math.abs(sw) * r / 4), 8, 300), out = []; for (let i = 0; i <= n; i++) { const t = a + sw * i / n; out.push(Math.round((c[0] + r * Math.cos(t)) * 10), Math.round((c[1] + r * Math.sin(t)) * 10), 55); } return out; }
function gtStart(pt, x, y) {
  gtSync(); const g = gtNear(x, y, pt.type); if (!g) return false; pt.geo = g; pt.snapped = { type: 'geo' }; pt.stroke.p = [];
  if (g.t === 'line') g.s0 = g.s1 = gtAlong(g, x, y); else if (g.t === 'ray') g.s0 = g.s1 = GT_R; else { g.a0 = g.last; GT.a = g.last; }
  gtInk(pt); return true;
}
function gtMove(pt, e) {
  const g = pt.geo, ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [], l = ev.length && g.t === 'arc' ? ev : [e];
  for (const c of l) {
    const [x, y] = toLogical(c.clientX, c.clientY); g.at = [x, y];
    if (g.t === 'line') g.s1 = gtAlong(g, x, y);
    else if (g.t === 'ray') { const s = Math.max(0, (x - g.o[0]) * g.d[0] + (y - g.o[1]) * g.d[1]); g.s1 = s < gtPx(12) ? 0 : s; }
    else if (Math.hypot(x - g.c[0], y - g.c[1]) > 4) { const a = Math.atan2(y - g.c[1], x - g.c[0]); g.sw = clamp(g.sw + gtWrap(a - g.last), -2 * Math.PI, 2 * Math.PI); g.last = a; }
  }
  gtInk(pt);
}
function gtInk(pt) {
  const g = pt.geo, q = gtPx(1); let p, txt = '', at = null;
  if (g.t === 'arc') { p = Math.abs(g.sw) * g.r < 1.5 ? [Math.round((g.c[0] + g.r * Math.cos(g.a0)) * 10), Math.round((g.c[1] + g.r * Math.sin(g.a0)) * 10), 55] : gtArc(g.c, g.r, g.a0, g.sw); if (GT.on && GT.k === 'com') GT.a = g.a0 + g.sw; }
  else { const A = gtOn(g, g.s0), B = gtOn(g, g.s1), L = Math.abs(g.s1 - g.s0); p = L < 0.5 ? [Math.round(A[0] * 10), Math.round(A[1] * 10), 55] : shapePts({ type: 'line', a: A, b: B }, 55);
    if (g.t === 'line') { txt = L < 0.5 ? '' : gtLen(L); const m = 30 * q * g.n; at = [B[0] - g.d[1] * m, B[1] + g.d[0] * m]; } else { txt = gtDeg(GT.sd ? 180 - g.deg : g.deg) + '°'; const o = gtOn(g, GT_R + 34 * q); at = o; } }
  pt.stroke.p = p; redrawLiveStroke(pt); GT.draw = txt ? { txt, at } : null; GT.pv = g.t === 'arc' ? { q: [g.c[0], g.c[1], g.r, g.a0, g.sw].map((v) => Math.round(v * 1000) / 1000), c: pt.stroke.c, w: pt.stroke.w } : { l: p.length > 3 ? [p[0], p[1], p[p.length - 3], p[p.length - 2]].map((v) => v / 10) : null, c: pt.stroke.c, w: pt.stroke.w };
  if (GT.on) gtPlace();
}
function gtEnd(pt, e) {
  const g = pt.geo; if (e.type === 'pointerup' && isFinite(e.clientX) && Math.hypot(e.clientX - pt.lx, e.clientY - pt.ly) < 80 && pt.moved >= 3) gtMove(pt, e);
  if (g.t === 'ray' && Math.abs(g.s1 - g.s0) < Math.max(7, gtPx(6))) { g.s0 = GT_R + 1; g.s1 = GT_R + 13; gtInk(pt); } /* a tap at the rim: a short mark at that degree */
  if (g.t === 'arc') { if (2 * Math.PI - Math.abs(g.sw) < Math.max(6 * GT_D, 10 / g.r)) { g.sw = Math.sign(g.sw) * 2 * Math.PI; gtInk(pt); } gtCen(g.c); }
  pt.geo = null; GT.pv = null; clearTimeout(GT.drawT); GT.drawT = setTimeout(() => { GT.draw = null; if (GT.on) gtPlace(); }, 1600); if (GT.on) gtPlace();
}
function gtCen(c) { if (!GT.cen.some((z) => z[3] === S.pid && Math.hypot(z[0] - c[0], z[1] - c[1]) < 1)) { GT.cen.push([c[0], c[1], 0.4, S.pid]); if (GT.cen.length > 40) GT.cen.shift(); } }

/* ----- drawn by the button: a whole circle, or the angle with its arc and number ----- */
function gtPut(list) {
  if (!list.length || !S.page) return; const before = { [DEV]: clone(S.mine) }, g = 'g' + uid();
  for (const s of list) { s.id = 's' + uid(); s.k = 'p'; s.c = S.color; if (list.length > 1) s.g = g; S.mine.push(s); }
  pushUndo({ t: 'layers', before, after: { [DEV]: clone(S.mine) } }); saveMine(); emitInk(null); drawInk();
}
function gtCircle() { gtPut([{ w: curW(), p: gtArc([GT.x, GT.y], GT.r, GT.a, 2 * Math.PI) }]); gtCen([GT.x, GT.y]); }
/* digits as lines of ink, in a box one unit high with the line of writing at 0 */
const gtE = (cx, cy, rx, ry, a, b) => { const o = []; for (let i = 0; i <= 18; i++) { const t = a + (b - a) * i / 18; o.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); } return o; };
const GT_SIX = [[0.4, -0.77], [0.3, -0.7], [0.19, -0.58], [0.1, -0.44], [0.04, -0.3]].concat(gtE(0.25, -0.23, 0.22, 0.23, Math.PI, -Math.PI));
const GT_DIG = { 0: [gtE(0.24, -0.39, 0.23, 0.39, -1.57, 4.71)], 1: [[[0.06, -0.62], [0.26, -0.78], [0.26, 0]]], 2: [gtE(0.24, -0.56, 0.22, 0.22, -2.9, 0.55).concat([[0.02, 0], [0.5, 0]])], 3: [gtE(0.22, -0.585, 0.2, 0.195, -2.5, 1.45), gtE(0.22, -0.2, 0.25, 0.2, -1.45, 2.6)], 4: [[[0.37, 0], [0.37, -0.78], [0, -0.23], [0.52, -0.23]]], 5: [[[0.45, -0.78], [0.1, -0.78], [0.06, -0.42]].concat(gtE(0.23, -0.25, 0.24, 0.25, -2.2, 2.5))], 6: [GT_SIX], 7: [[[0, -0.78], [0.47, -0.78], [0.17, 0]]], 8: [gtE(0.24, -0.585, 0.19, 0.195, 1.57, 7.85), gtE(0.24, -0.2, 0.23, 0.2, -1.57, 4.71)], 9: [GT_SIX.map((q) => [0.5 - q[0], -0.78 - q[1]])], '.': [gtE(0.06, -0.04, 0.03, 0.03, 0, 6.28)], '°': [gtE(0.12, -0.66, 0.1, 0.1, 0, 6.28)] };
function gtWord(t, at, sz) { let x = 0; const adv = (c) => (c === '.' ? 0.22 : c === '°' ? 0.26 : 0.66), w = [...t].reduce((s, c) => s + adv(c), 0) - 0.12, out = []; for (const c of t) { for (const l of GT_DIG[c] || []) out.push({ w: Math.max(1.5, curW() * 0.7), gm: 1, p: shapePts({ type: 'poly', pts: l.map((q) => [at[0] + (x + q[0] - w / 2) * sz, at[1] + (q[1] + 0.39) * sz]) }, 55) }); x += adv(c); } return out; }
function gtAngle() {
  const v = gtVal(); if (v < 1) return; const b = GT.sd ? GT.a - Math.PI : GT.a, m = GT.a - GT.th * GT_D, C = [GT.x, GT.y], rays = gtRays(C), out = [], has = (a) => rays.some((z) => Math.abs(gtWrap(z - a)) < 0.6 * GT_D), dir = (a, r) => [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)];
  for (const a of [b, m]) if (!has(a)) out.push({ w: curW(), p: shapePts({ type: 'line', a: C, b: dir(a, GT_R) }, 55) }); /* a side not drawn yet */
  const r = v < 16 ? 92 : v < 32 ? 64 : 44, sw = gtWrap(m - b) || Math.PI, thin = Math.max(1.5, curW() * 0.8), txt = gtDeg(v) + '°', sz = 27;
  if (Math.abs(v - 90) < 0.05) { const s = 24, p = dir(b, s), q = dir(m, s); out.push({ w: thin, gm: 1, p: shapePts({ type: 'poly', pts: [p, [p[0] + q[0] - C[0], p[1] + q[1] - C[1]], q] }, 55) }); }
  else out.push({ w: thin, gm: 1, p: gtArc(C, r, b, Math.abs(v - 180) < 0.05 ? (GT.sd ? Math.PI : -Math.PI) : sw) });
  const mid = b + (Math.abs(v - 180) < 0.05 ? (GT.sd ? Math.PI : -Math.PI) : sw) / 2, half = Math.hypot((txt.length * 0.6 * sz / 2) * Math.cos(mid), (sz / 2) * Math.sin(mid));
  gtPut(out.concat(gtWord(txt, dir(mid, r + half + 12), sz)));
}

/* ----- the bar: the three tools, the number that can be typed, what the tool can draw, put away ----- */
function gtMakeBar() {
  const b = document.createElement('div'); b.className = 'gtbar no-ink'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'เครื่องมือเรขาคณิต'); vp.appendChild(b); GT.bar = b;
  for (const n of ['pointerdown', 'touchstart']) b.addEventListener(n, (e) => { e.stopPropagation(); }, { passive: true });
}
function gtBarFill() {
  const b = GT.bar; if (!b) return; const btn = (c, ico, label, word) => '<button type="button" data-g="' + c + '" title="' + label + '" aria-label="' + label + '"' + (word ? ' class="do"' : '') + '>' + gtSvg(GT_ICO[ico]) + (word ? '<span class="w">' + word + '</span>' : '') + '</button>';
  const f = { rul: ['มุมเอียง', '°', 'พิมพ์มุมเอียงของไม้บรรทัดเป็นองศา'], pro: ['มุม', '°', 'พิมพ์มุมเป็นองศา'], com: ['รัศมี', 'ซม.', 'พิมพ์รัศมีเป็นเซนติเมตร'] }[GT.k];
  b.innerHTML = btn('rul', 'rul', GT_NAME.rul) + btn('pro', 'pro', GT_NAME.pro) + btn('com', 'com', GT_NAME.com) + '<span class="sp"></span><label><span class="w">' + f[0] + '</span><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="' + f[2] + '"><span>' + f[1] + '</span></label>'
    + (GT.k === 'pro' ? btn('side', 'side', 'วัดจากอีกด้าน', 'อีกด้าน') + btn('ang', 'ang', 'วาดมุมนี้ลงหน้า', 'วาดมุม') : GT.k === 'com' ? btn('ring', 'ring', 'วาดวงกลมเต็มวง', 'วาดวงกลม') : '') + '<span class="sp"></span>' + btn('x', 'x', 'เก็บเครื่องมือ');
  b.querySelector('[data-g="' + GT.k + '"]').setAttribute('aria-pressed', 'true');
  b.querySelectorAll('button').forEach((q) => { q.onclick = () => { const a = q.dataset.g; if (GT_NAME[a]) gtOpen(a); else if (a === 'x') gtClose(); else if (a === 'ang') gtAngle(); else if (a === 'ring') gtCircle(); else if (a === 'side') { GT.sd = GT.sd ? 0 : 1; gtFlip(); gtPlace(); } }; });
  const i = b.querySelector('input'); GT.inp = i; i.onfocus = () => setTimeout(() => { try { i.select(); } catch (e) { /* fine */ } }, 0);
  i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); else if (e.key === 'Escape') { i.value = GT.iv || ''; i.blur(); } };
  i.onblur = () => { const v = parseFloat(i.value.replace(',', '.')); if (i.value !== GT.iv && isFinite(v)) { if (GT.k === 'com') { GT.r = clamp(v * GT_CM, 10, 900); gtShape(); gtPaint(); } else if (GT.k === 'pro') { const t = clamp(v, 0, 180); GT.th = GT.sd ? 180 - t : t; gtShape(); } else GT.a = -clamp(v, -360, 360) * GT_D; } GT.iv = null; gtPlace(); };
  GT.iv = null; gtBarPos();
}
function gtNums() { const i = GT.inp; if (!i || document.activeElement === i) return; const t = GT.k === 'com' ? gtCm(GT.r) : gtDeg(GT.k === 'pro' ? gtVal() : gtTilt()); if (t !== GT.iv) { GT.iv = t; i.value = t; } }
/* above the page numbers when the two would touch */
function gtBarPos() { const b = GT.bar; if (!b) return; const r = b.getBoundingClientRect(), v = vp.getBoundingClientRect(); let up = 12; for (const n of [document.querySelector('.pagenav'), $('#dock')]) { if (!n || !n.offsetWidth) continue; const q = n.getBoundingClientRect(); if (q.top > v.top + v.height / 2 && q.left < r.right + 8 && q.right > r.left - 8) up = Math.max(up, v.bottom - q.top + 8); } up = Math.round(up) + 'px'; if (b.style.bottom !== up) b.style.bottom = up; }

/* ----- taken out, changed, put away ----- */
function gtHome() { /* in the middle of what is seen */
  const k = gtK(), cx = clamp((vp.clientWidth / 2 - S.tx) / k, 40, W - 40), dk = $('#dock'), v = vp.getBoundingClientRect(), q = dk && dk.offsetWidth ? dk.getBoundingClientRect() : null, top = q && q.top < v.top + v.height / 3 && q.width > q.height ? q.bottom - v.top : 0, end = vp.clientHeight - 76; /* between the tool bar and the bar of the tool */
  const cy = clamp(((top + end) / 2 - S.ty) / k, 40, H - 40), low = (end - 34 - S.ty) / k;
  GT.a = 0; if (GT.k === 'rul') { GT.x = Math.round(cx - GT_L / 2); GT.y = Math.round(cy - GT.T / 2); } else if (GT.k === 'pro') { GT.x = Math.round(cx); GT.y = Math.round(Math.min(cy + GT_R / 2, Math.max(low, cy))); } else { GT.x = Math.round(cx - GT.r / 2); GT.y = Math.round(Math.min(cy + 80, Math.max(low, cy))); } GT.held = '';
}
function gtSeen() { const k = gtK(), p = GT.k === 'rul' ? gtPt(GT_L / 2, GT.T / 2) : GT.k === 'pro' ? gtPt(0, -GT_R / 2) : gtPt(GT.r / 2, -80), x = S.tx + p[0] * k, y = S.ty + p[1] * k; return x > 10 && y > 10 && x < vp.clientWidth - 10 && y < vp.clientHeight - 10; }
function gtMake() {
  gtStyle(); const el = document.createElement('div'); el.className = 'gtool' + (GT.ro ? ' ro' : ''); el.innerHTML = '<canvas></canvas><svg><g></g></svg>';
  if (!GT.ro) { el.tabIndex = 0; el.setAttribute('role', 'group'); }
  const mk = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); mk.setAttribute('class', 'gtmk'); mk.setAttribute('aria-hidden', 'true'); mk.innerHTML = '<g></g><g></g>'; const bub = document.createElement('div'); bub.className = 'gtbub'; bub.innerHTML = '<b></b>'; bub.setAttribute('aria-hidden', 'true');
  wrapEl.append(el, mk, bub); Object.assign(GT, { el, mk, bub, cv: el.firstChild, g: el.querySelector('g'), bt: '', ms: '', pid: S.pid, nid: S.nid, fs: '', on: true, beat: now(), k1: gtK() });
  GT.mo = new MutationObserver(gtSync); GT.mo.observe(wrapEl, { attributes: true, attributeFilter: ['style'] }); GT.poll = setInterval(gtTick, 300);
}
function gtDress() { GT.el.setAttribute('aria-label', GT_NAME[GT.k] + ' ใช้แป้นลูกศรเลื่อน กดชิฟต์ค้างเพื่อหมุน'); for (const n of [GT.el, GT.bub]) n.classList.toggle('dk', gtDark()); gtLook(); gtPaint(); gtPlace(); }
function gtOpen(kind) {
  if (!flagOn('geo') || S.present || S.show || !S.pid || !S.nb || !GT_NAME[kind]) return;
  if (GT.on && GT.ro) gtShut(); const again = GT.on && GT.k === kind;
  closePops(); if (S.sel) clearSel(); if (S.tool !== 'pen' && S.tool !== 'hl') setTool('pen');
  if (GT.on && !again) GT.at[GT.k] = [GT.x, GT.y, GT.a, S.pid, GT.held];
  if (!GT.on) { GT.ro = false; GT.i = now() % 1e9; GT.T = Math.round(clamp(46 / (S.base || 1), 62, 100)); GT.k = kind; gtMake(); gtHands(); gtMakeBar(); GT.at = {}; gtHome(); }
  else if (!again) { gtDrop(); GT.k = kind; GT.draw = null; const p = GT.at[kind]; if (p && p[3] === S.pid) { [GT.x, GT.y, GT.a] = p; GT.held = p[4]; } else gtHome(); }
  if (!gtSeen()) gtHome();
  GEOT.on = true; Object.assign(GEOT, { start: gtStart, move: gtMove, end: gtEnd, near: gtNear }); gtBarFill(); gtDress(); gtSend(true); gtBarPos();
}
function gtClose() { if (!GT.on || GT.ro) return; gtEmit({ off: 1, i: GT.i }); gtShut(); }
function gtShut() {
  if (!GT.on) return; GT.on = false; GEOT.on = false; GT.pts.clear(); cancelAnimationFrame(GT.raf); GT.raf = 0; clearInterval(GT.poll); for (const t of [GT.bubT, GT.drawT, GT.sendT, GT.rest, GT.pvT]) clearTimeout(t); GT.sendT = 0; GT.mo.disconnect(); if (GT.off) { GT.off(); GT.off = null; }
  GT.cv.width = GT.cv.height = 0; for (const n of [GT.el, GT.mk, GT.bub, GT.bar]) if (n) n.remove(); GT.el = GT.mk = GT.bub = GT.bar = GT.inp = GT.g = GT.cv = null; GT.draw = GT.pv = GT.raw = GT.found = null; GT.fs = ''; GT.last = '';
}
/* the page slid, zoomed or changed: called in the same frame. Crossing onto the next page in the continuous view the tool stays
   where it lies on the desk (its place is written anew in the units of that page); on a page turned to, at the same place */
function gtSync() {
  if (!GT.on) return;
  if (S.pid !== GT.pid && S.pid) {
    if (!GT.ro) { if (FLOW.on && FLOW.busy) { const nb = flowNb(), d = nb.prev === GT.pid ? FLOW.dims.prev : nb.next === GT.pid ? FLOW.dims.next : null, gap = FLOW.gap / (S.base || 1); if (d) { const dy = nb.prev === GT.pid ? -(d[1] + gap) : H + gap; GT.y += dy; for (const p of Object.values(GT.at)) p[1] += dy, p[3] = S.pid; if (GT.raw) GT.raw.y += dy; } } GT.pid = S.pid; GT.held = ''; }
    gtPlace();
  }
  const k = gtK(); if (Math.abs(k - (GT.k1 || 0)) > 1e-6) { GT.k1 = k; gtPlace(); clearTimeout(GT.rest); GT.rest = setTimeout(gtRest, 140); }
}
/* the zoom rests: drawn again as sharp as the screen, once no finger holds the tool */
function gtRest() { if (!GT.on) return; if (GT.pts.size) { GT.rest = setTimeout(gtRest, 200); return; } gtLook(); gtPaint(); gtPlace(); gtBarPos(); }
function gtTick() {
  if (!GT.on) return; if (GT.ro) { if (now() - GT.heard > 40000 || S.pid !== GT.want) GT.el.style.visibility = GT.bub.style.visibility = 'hidden'; if (now() - GT.heard > 60000) gtShut(); return; }
  if (!S.pid || S.nid !== GT.nid || S.present || S.show) { gtClose(); return; }
  gtSync(); if (gtPk() !== GT.pk && !GT.pts.size) gtDress(); gtBarPos(); if (now() - (GT.beat || 0) > 12000) gtSend(true);
}

/* ----- the other screens: the audience sees the tool lie on the page and turn, about 150 bytes a time. The ink itself goes the
   usual way when the pen lifts; until then the line grows on their screens from the two numbers it is made of ----- */
function gtEmit(o) {
  GT.beat = now(); if (S.room && S.watchers && !audRoomHold()) S.room.emit('geo', o).catch(() => {});
  if (liveOn() && LIVE.role === 'teacher' && (LIVE.peers || []).length + (LIVE.displays || 0) > 0) liveSend('geo', o);
}
function gtSend(force) {
  if (!GT.on || GT.ro || !(S.watchers || (liveOn() && LIVE.role === 'teacher'))) return;
  const gap = liveOn() ? liveGap(250, 150) : 100, w = (GT.sent || 0) + gap - now(); if (w > 0) { if (!GT.sendT) GT.sendT = setTimeout(() => { GT.sendT = 0; gtSend(force); }, w); return; }
  const n = (v) => Math.round(v * 10) / 10, o = { pid: S.pid, i: GT.i, k: GT.k, x: n(GT.x), y: n(GT.y), a: Math.round(GT.a * 1e4) / 1e4 }; if (GT.k === 'pro') { o.h = Math.round(GT.th * 1e4) / 1e4; o.d = GT.sd; } else if (GT.k === 'com') { o.r = Math.round(GT.r * 100) / 100; o.c = S.color; } else o.t = GT.T; if (GT.pv) o.s = GT.pv; if (GT.draw) o.b = [GT.draw.txt, n(GT.draw.at[0]), n(GT.draw.at[1])];
  const s = JSON.stringify(o); if (s === GT.last && now() - (GT.beat || 0) < 11000) return; GT.last = s; GT.sent = now(); gtEmit(o);
}
function gtGot(d, live) {
  if (!d || !flagOn('geo') || (GT.on && !GT.ro)) return; if (d.off || (live && !S.show && !LIVE.follow)) { gtShut(); return; }
  const f = (v) => typeof v === 'number' && isFinite(v) && Math.abs(v) < 20000; if (typeof d.pid !== 'string' || !GT_NAME[d.k] || ![d.x, d.y, d.a].every(f)) return;
  const pid = live ? 'T' + d.pid.replace(/[^A-Za-z0-9]/g, '') : d.pid, fresh = !GT.on; GT.heard = now(); GT.want = pid; if (S.pid !== pid && fresh) return;
  if (fresh) { GT.ro = true; GT.k = d.k; gtMake(); GT.el.style.transition = GT.bub.style.transition = 'transform 0.12s linear'; }
  const was = [GT.k, GT.sd, GT.r, GT.T].join(); GT.k = d.k; GT.x = d.x; GT.y = d.y; GT.a = GT.a0 == null || fresh ? d.a : GT.a + gtWrap(d.a - GT.a); GT.a0 = d.a; if (f(d.h)) GT.th = clamp(d.h, 0, 180); GT.sd = d.d ? 1 : 0; if (f(d.r)) GT.r = clamp(d.r, 10, 900); if (f(d.t)) GT.T = clamp(d.t, 40, 140);
  GT.draw = Array.isArray(d.b) && typeof d.b[0] === 'string' && f(d.b[1]) && f(d.b[2]) ? { txt: d.b[0].slice(0, 14), at: [d.b[1], d.b[2]] } : null;
  GT.el.style.visibility = GT.bub.style.visibility = S.pid === pid ? '' : 'hidden'; if (fresh || was !== [GT.k, GT.sd, GT.r, GT.T].join()) gtDress(); else { if (GT.k === 'pro') gtShape(); gtPlace(); }
  gtGrow(d.s);
}
/* the line being drawn there, until the stroke itself arrives */
function gtGrow(s) {
  let p = GT.mk.querySelector('path'); const f = (l, n) => Array.isArray(l) && l.length === n && l.every((v) => typeof v === 'number' && isFinite(v)); clearTimeout(GT.pvT);
  if (!s || !okHex(s.c) || !(f(s.l, 4) || f(s.q, 5))) { if (p) GT.pvT = setTimeout(() => { if (p.isConnected) p.remove(); }, 350); return; }
  if (!p) { p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('fill', 'none'); p.setAttribute('stroke-linecap', 'round'); GT.mk.lastChild.appendChild(p); }
  let d; if (s.l) d = 'M' + s.l[0] + ' ' + s.l[1] + 'L' + s.l[2] + ' ' + s.l[3]; else { const a = gtArc([s.q[0], s.q[1]], s.q[2], s.q[3], clamp(s.q[4], -6.3, 6.3)); d = 'M'; for (let i = 0; i < a.length; i += 3) d += (i ? 'L' : '') + a[i] / 10 + ' ' + a[i + 1] / 10; }
  p.setAttribute('d', d); p.setAttribute('stroke', s.c); p.setAttribute('stroke-width', clamp(+s.w || 3, 0.5, 40) * 0.8);
}

