/* BURIN part: loupe (loaded when first used) */
/* ---------- the magnifier (owner 22 Dec 2026, switch "loupe"): a page written small, or a file full of fine detail, is seen
   whole while one spot of it is shown enlarged beside it. The page does not move or change its zoom.
   The form is the detail view of a map or a technical drawing: a small frame marks the spot on the page, a panel shows it,
   two thin lines join them. A lens lying on the spot hides just the surroundings one wants to keep in view, and the finger
   that drags it hides the spot itself; with the frame both stay in sight, and the panel steps aside when the frame comes to it.
   What the panel shows is drawn for its own size, never a blown-up copy of the screen: the paper and the ink from their
   strokes, a PDF page from the PDF, the boxes as real words and drawings (copies of the page's boxes, enlarged).
   The pen writes in the panel: its place there is turned into the place on the page and handed to the app's own pen code, so
   a line is saved, sent to the live room, undone and rubbed out as any other. A finger slides the picture, two fingers zoom.
   Other screens (the audience screen, the room display, participants who follow) get only the place and the size, and draw
   the same view from their own copy of the page ---------- */
const LP = { on: false, ro: false, id: 0, pid: '', x: 0, y: 0, q: 1, box: null, el: null, nb: new Map(), ver: 0, pv: 0, drawn: null, clones: new Map(), pdf: null, pgs: new Set(), pts: new Map(), wid: null, cost: 0, sent: 0, back: null, seen: 0, low: false, pace: 0, pn: 0 };
const LP_MIN = 2, LP_MAX = 8, LP_BAR = 46;
const lpT = (th, en) => (typeof tr === 'function' ? tr(th, en) : th);
const lpK0 = () => (S.base || 1) * (S.zoom || 1);
function lpStyle() {
  if (document.getElementById('lpStyle')) return;
  const s = document.createElement('style'); s.id = 'lpStyle';
  s.textContent = '.lpbox { position: absolute; left: 0; top: 0; z-index: 4; display: flex; flex-direction: column; box-sizing: border-box; background: var(--surface); border: 2px solid var(--lpc); border-radius: 14px; overflow: hidden; box-shadow: var(--shadow); touch-action: none; -webkit-user-select: none; user-select: none; --lpc: #2F4BB8; }\n'
    + '.lpbox.slide { transition: left 0.18s ease-out, top 0.18s ease-out; }\n.lpbox.dim { opacity: 0.2; }\n'
    + '.lpbar { flex: 0 0 ' + LP_BAR + 'px; display: flex; align-items: center; gap: 0; padding: 0 1px; background: var(--surface); color: var(--fg); font: 600 14px/1.2 var(--ui); cursor: grab; touch-action: none; }\n'
    + '.lpbar button { flex: 0 0 auto; height: 44px; min-width: 44px; padding: 0; border: 0; border-radius: 10px; background: none; color: inherit; font: inherit; display: flex; align-items: center; justify-content: center; cursor: pointer; }\n'
    + '.lpbar button svg { width: 20px; height: 20px; display: block; }\n.lpbar button:disabled { opacity: 0.35; }\n@media (hover: hover) { .lpbar button:hover { background: var(--surface-2); } }\n'
    + '.lpbar button:focus-visible, .lpframe:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; }\n'
    + '.lpbar .lpnum { min-width: 48px; text-align: center; white-space: nowrap; font-variant-numeric: tabular-nums; }\n.lpbar .lpgap { flex: 1 1 auto; align-self: stretch; display: flex; align-items: center; justify-content: center; color: var(--muted); }\n.lpbar .lpgap i { width: 34px; height: 4px; border-radius: 4px; background: var(--line); }\n'
    + '.lpbar .lpgo { padding: 0 12px; color: var(--accent); white-space: nowrap; }\n'
    + '.lppic { position: relative; flex: 1 1 auto; min-height: 0; overflow: hidden; background: var(--desk); touch-action: none; }\n.lppic canvas.lpl { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block; pointer-events: none; }\n.lppic canvas.lpl[hidden] { display: none; }\n'
    + '.lppic .lpitems { position: absolute; left: 0; top: 0; width: 1000px; height: 1414px; transform-origin: 0 0; pointer-events: none; }\n.lppic .lpitems .item, .lppic .lpitems .item * { pointer-events: none !important; animation: none !important; }\n.lppic .lpitems.dark .item:not(.teacher):not(.hand) { color: #EEF1F5; }\n'
    + '.lpsize { position: absolute; bottom: 0; right: 0; width: 44px; height: 44px; padding: 0; border: 0; background: none; cursor: nwse-resize; touch-action: none; color: var(--lpc); }\n.lpsize svg { position: absolute; right: 0; bottom: 0; width: 24px; height: 24px; padding: 2px; box-sizing: border-box; background: var(--surface); border-radius: 10px 0 0 0; }\n.lpbox.lh .lpsize { right: auto; left: 0; cursor: nesw-resize; }\n.lpbox.lh .lpsize svg { right: auto; left: 3px; transform: scaleX(-1); }\n'
    + '.lpframe { will-change: transform; position: absolute; left: 0; top: 0; z-index: 3; box-sizing: border-box; border: calc(2.5px * var(--lz, 1)) solid #2F4BB8; border-radius: calc(5px * var(--lz, 1)); box-shadow: 0 0 0 calc(1.5px * var(--lz, 1)) rgba(255,255,255,0.92), inset 0 0 0 calc(1px * var(--lz, 1)) rgba(255,255,255,0.7); cursor: move; touch-action: none; }\n.lpframe::before { content: ""; position: absolute; inset: calc(-11px * var(--lz, 1)); }\n'
    + '.lplines { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 3; pointer-events: none; overflow: visible; }\n.lplines path { fill: none; stroke: #2F4BB8; stroke-width: 1.4; opacity: 0.55; }\n.lplines path.w { stroke: #FFFFFF; stroke-width: 3.4; opacity: 0.5; }\n'
    + '.lpro .lpbar { cursor: default; flex-basis: 44px; }\n.lpro .lppic, .lpframe.ro { pointer-events: none; }\n.lpbox.bare .lpbar { display: none; }\nbody.present .lpbox.bare, body.showscr .lpbox.bare { border-width: 3px; }\n'
    + '.lpback { position: absolute; right: 12px; bottom: 66px; z-index: 5; min-height: 44px; padding: 0 16px 0 12px; display: flex; align-items: center; gap: 8px; border: 0; border-radius: 14px; background: var(--accent); color: var(--accent-fg); font: 700 14px/1 var(--ui); white-space: nowrap; box-shadow: var(--shadow); cursor: pointer; }\n.lpback svg { width: 20px; height: 20px; }\nbody:has(.pagenav.left) .lpback { right: auto; left: 12px; }\nbody.writing .lpback { opacity: 0.35; pointer-events: none; }\nbody.pfoc .lpback { opacity: 0; pointer-events: none; }\n'
    + '@media (prefers-reduced-motion: reduce) { .lpbox.slide { transition: none; } }';
  document.head.appendChild(s);
}
/* ----- the pages in view: this one and, in the continuous view, the ones above and below, placed in units of this page ----- */
function lpPages() {
  const out = [{ pid: S.pid, dy: 0, w: W, h: H, el: null }];
  if (flowWanted()) for (const [id, k] of [['peekPrev', 'prev'], ['peekNext', 'next']]) {
    const el = document.getElementById(id), d = FLOW.dims[k]; if (!el || el.hidden || !el.dataset.pid || !d) continue;
    out.push({ pid: el.dataset.pid, dy: (parseFloat(el.style.top) || 0) / S.base, w: d[0], h: d[1], el });
  }
  return out;
}
/* the spot stays on its page; that page gone from view (turned, scrolled far away): the same place of the page now open */
function lpAnchor(pages) {
  let a = pages.find((p) => p.pid === LP.pid);
  if (!a && !LP.ro) { a = pages[0]; LP.pid = a.pid; }
  if (!a) return null;
  const pic = lpPic(), hw = pic.w / 2 / LP.q, hh = pic.h / 2 / LP.q;
  if (!LP.ro) {
    let y = LP.y + a.dy; /* dragged onto the next page: the spot belongs to that one from there on */
    const at = pages.find((p) => y >= p.dy - FLOW.gap / 2 / S.base && y <= p.dy + p.h + FLOW.gap / 2 / S.base) || a;
    if (at !== a) { a = at; LP.pid = a.pid; LP.y = y - a.dy; }
    const top = Math.min(...pages.map((p) => p.dy)) - a.dy, bot = Math.max(...pages.map((p) => p.dy + p.h)) - a.dy;
    LP.x = hw * 2 >= a.w ? a.w / 2 : clamp(LP.x, hw, a.w - hw); LP.y = hh * 2 >= bot - top ? (top + bot) / 2 : clamp(LP.y, top + hh, bot - hh);
  }
  return a;
}
/* the room for the panel: under the tool bar, above the page number bar */
function lpRoom() { const w = vp.clientWidth, h = vp.clientHeight - (PF && PF.dy ? PF.dy : 0), phone = w < 600; if (LP.bare) return { x: 6, y: 6, w: w - 12, h: h - 12, phone }; const t = S.clean ? 10 : Math.max(phone ? 56 : 66, topY() - (PF && PF.dy ? PF.dy : 0) - 6); return { x: phone ? 6 : 12, y: t, w: w - (phone ? 12 : 24), h: h - t - (S.clean ? 10 : phone ? 52 : 62), phone }; }
function lpPic() { const b = LP.box; return { w: Math.max(40, b.w - 4), h: Math.max(40, b.h - 4 - (LP.bare ? 0 : LP_BAR)) }; }
function lpFit(b) { const r = lpRoom(); b.w = Math.round(clamp(b.w, Math.min(236, r.w), r.w)); b.h = Math.round(clamp(b.h, Math.min(170, r.h), Math.max(170, r.h * 0.8))); b.x = Math.round(clamp(b.x, r.x, r.x + r.w - b.w)); b.y = Math.round(clamp(b.y, r.y, Math.max(r.y, r.y + r.h - b.h))); return b; }
function lpFrameRect(a) { /* the frame in the coordinates of #viewport, without the shift of penfocus */
  const k = lpK0(), p = lpPic(), w = p.w / LP.q * k, h = p.h / LP.q * k, x = S.tx + LP.x * k, y = S.ty - (PF && PF.dy ? PF.dy : 0) + (LP.y + a.dy) * k; return { x: x - w / 2, y: y - h / 2, w, h };
}
const lpHit = (a, b, m) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
/* the panel steps aside for the frame: to the nearest corner that leaves the frame in sight */
function lpDodge(a, first) {
  const f = lpFrameRect(a), b = LP.box, r = lpRoom(); if (!first && !lpHit(f, b, 6)) return;
  /* the corners first, then close beside the frame, then wherever least of the frame is hidden */
  const x1 = r.x + r.w - b.w, y1 = r.y + r.h - b.h, cand = [], ov = (q) => Math.max(0, Math.min(f.x + f.w, q.x + q.w) - Math.max(f.x, q.x)) * Math.max(0, Math.min(f.y + f.h, q.y + q.h) - Math.max(f.y, q.y));
  const add = (x, y, late) => { const c = { x: clamp(x, r.x, Math.max(r.x, x1)), y: clamp(y, r.y, Math.max(r.y, y1)), w: b.w, h: b.h }, o = lpHit(f, c, late ? 6 : 10) ? 1 + ov(c) : 0; cand.push([c, o, late, first ? 0 : Math.hypot(c.x - b.x, c.y - b.y)]); };
  for (const x of [x1, r.x]) for (const y of [y1, r.y]) add(x, y, 0);
  for (const x of [x1, r.x]) { add(x, f.y - b.h - 14, 1); add(x, f.y + f.h + 14, 1); }
  for (const y of [y1, r.y]) { add(f.x - b.w - 14, y, 1); add(f.x + f.w + 14, y, 1); }
  cand.sort((m, n) => m[1] - n[1] || m[2] - n[2] || m[3] - n[3]); if (!first && cand[0][1] && cand[0][1] > (1 + ov(b)) * 0.85) return;
  const to = cand[0][0]; if (to.x === b.x && to.y === b.y) return;
  b.x = to.x; b.y = to.y;
  if (!first) { LP.el.classList.add('slide'); LP.slide = performance.now() + 240; clearTimeout(LP.slideT); LP.slideT = setTimeout(() => { if (LP.el) LP.el.classList.remove('slide'); }, 260); }
}
/* ----- what stands where: the panel, the frame on the page and the lines between them ----- */
function lpPlace() {
  if (!LP.on) return null;
  const pages = lpPages(), a = lpAnchor(pages); LP.pages = pages; LP.a = a;
  const gone = !a; LP.el.hidden = gone; LP.fr.hidden = gone; LP.ln.style.display = gone ? 'none' : ''; if (gone) return null;
  const k = lpK0(), b = LP.box, dy = PF && PF.dy ? PF.dy : 0, st = LP.el.style;
  if (LP.ro && LP.rect) lpFollowBox(a, k);
  const bk = [b.x, b.y + dy, b.w, b.h].join(); if (bk !== LP.bk) { LP.bk = bk; st.left = b.x + 'px'; st.top = b.y + dy + 'px'; st.width = b.w + 'px'; st.height = b.h + 'px'; LP.el.classList.toggle('lh', b.x + b.w / 2 > vp.clientWidth / 2); }
  const p = lpPic(), fw = p.w / LP.q * S.base, fh = p.h / LP.q * S.base, fs = LP.fr.style, fk = fw.toFixed(2) + '|' + fh.toFixed(2) + '|' + S.zoom; if (fk !== LP.fk) { LP.fk = fk; fs.setProperty('--lz', String(1 / (S.zoom || 1))); fs.width = fw + 'px'; fs.height = fh + 'px'; }
  fs.transform = 'translate(' + (LP.x * S.base - fw / 2) + 'px,' + ((LP.y + a.dy) * S.base - fh / 2) + 'px)';
  lpLines(); return a;
}
function lpLines() {
  if (!LP.on || LP.el.hidden) return;
  let F, B;
  if (LP.slide > performance.now() || (typeof GLIDE !== 'undefined' && GLIDE.raf)) { const v = vp.getBoundingClientRect(), f = LP.fr.getBoundingClientRect(), b = LP.el.getBoundingClientRect(); F = [f.left - v.left, f.top - v.top, f.right - v.left, f.bottom - v.top]; B = [b.left - v.left, b.top - v.top, b.right - v.left, b.bottom - v.top]; }
  else { const f = lpFrameRect(LP.a), b = LP.box, y = PF && PF.dy ? PF.dy : 0; F = [f.x, f.y + y, f.x + f.w, f.y + f.h + y]; B = [b.x, b.y + y, b.x + b.w, b.y + y + b.h]; }
  /* between the two sides that face each other: the lines never cross the spot or the panel */
  const gaps = [[B[1] - F[3], 3, 1, 0], [F[1] - B[3], 1, 3, 0], [B[0] - F[2], 2, 0, 1], [F[0] - B[2], 0, 2, 1]].sort((m, n) => n[0] - m[0])[0]; let d = '';
  if (gaps[0] > 4) for (const i of [0, 2]) { const [, e, o, side] = gaps, q = (x0, y0, x1, y1) => 'M' + x0.toFixed(1) + ' ' + y0.toFixed(1) + 'L' + x1.toFixed(1) + ' ' + y1.toFixed(1); d += side ? q(F[e], F[i + 1], B[o], B[i + 1]) : q(F[i], F[e], B[i], B[o]); }
  if (d !== LP.lnD) { LP.lnD = d; for (const q of LP.ln.children) q.setAttribute('d', d); }
}
/* ----- what is on a page: its lines with their extent, in the order they are drawn ----- */
function lpInk(list) {
  const f = (r) => { const s = r.s, b = sbox(s), m = Math.max((s.w || 3) * 0.9, inkReach(s)) + 1, dy = s.on && !s.qyo && QY.size ? QY.get(s.on) || 0 : 0; return { s, r, x0: b[0] - m, y0: b[1] - m + dy, x1: b[2] + m, y1: b[3] + m + dy }; };
  return list.filter((r) => r.s.k === 'h').concat(list.filter((r) => r.s.k !== 'h')).map(f);
}
function lpSig() {
  let a = 7, n = 0; const add = (v) => { a = (a * 31 + v) | 0; };
  const go = (arr) => { for (const s of arr) { const p = s.p, m = p.length; n++; add(m); add(p[0] | 0); add(p[1] | 0); add(p[m - 3] | 0); add(p[m - 2] | 0); add((s.w * 10) | 0); const c = s.c; if (c) add(c.charCodeAt(1) * 7 + c.charCodeAt(3) * 5 + c.charCodeAt(5)); } };
  go(S.mine); for (const k in S.others) go(S.others[k]);
  let u = ''; for (const it of (S.page && S.page.items) || []) if (it && (isUnderItem(it) || it.zk === 1)) { const im = isUnderItem(it) && underImgEl(it); u += it.id + ',' + it.x + ',' + it.y + ',' + it.w + ',' + it.ar + (im && im.complete && im.naturalWidth ? '+' : '-') + (it.bd ? it.bd.v : '') + ';'; }
  return [S.pid, n, a, u, zoSig(), (S.page && S.page.paper) || '', curBg(), W, H, tinkHid() ? 1 : 0, itemsEl.childElementCount].join('|');
}
function lpHere() {
  const items = (S.page && S.page.items) || [], [under, top] = inkSplit(shownStrokes());
  return { items, paper: (S.page && S.page.paper) || 'grid', under: lpInk(under), top: lpInk(top), uRaw: under, imgs: items.filter((it) => isUnderItem(it) && !zoHid(it)), img: underImgEl, ops: zoRegions(visibleItems(), zoRectLive) };
}
/* a page above or below: read once, and again when its picture in the continuous view was made anew */
function lpSrc(P) {
  if (!P.el) { if (!LP.src || LP.srcV !== LP.ver) { LP.src = lpHere(); LP.srcV = LP.ver; } return LP.src; }
  const key = P.pid + '|' + (P.el.firstChild ? 1 : 0), h = LP.nb.get(P.pid);
  if (h && h.key === key && h.node === P.el.firstChild) return h.src;
  const o = { key, node: P.el.firstChild, src: h ? h.src : null }; LP.nb.set(P.pid, o); while (LP.nb.size > 3) LP.nb.delete(LP.nb.keys().next().value);
  pageData(P.pid).then(({ page, strokes }) => {
    if (LP.nb.get(P.pid) !== o || !LP.on) return;
    const items = ((page && page.items) || []).filter((it) => it && !(it.teacher && isStudentSide()) && !zoHid(it)), [under, top] = inkSplitItems(page && page.items, strokes), el = P.el;
    o.src = { items, paper: (page && page.paper) || 'grid', under: lpInk(under), top: lpInk(top), uRaw: under, imgs: items.filter(isUnderItem), img: (it) => (it.type === 'svg' ? tpImg(it) : el.querySelector('[data-id="' + it.id + '"] img')), ops: zoRegions(items, (it) => zoRectEst(it, el)) };
    qyNote(S.page && S.page.items); LP.ver++; lpAsk();
  }).catch(() => {});
  return o.src;
}
/* ----- drawing ----- */
/* a device that cannot keep up while the picture slides (under 30 a second) slides it at half the sharpness; whole again at rest */
const lpLow = () => !!LP.low && performance.now() - LP.moved < 150;
function lpPace() { const t = performance.now(), d = t - (LP.ft || 0); LP.ft = t; if (t - LP.moved > 60) { LP.pn = 0; return; } if (d > 200) return; LP.pace = LP.pace ? LP.pace + (d - LP.pace) * 0.15 : d; if (++LP.pn > 8) { if (LP.pace > 33) LP.low = true; else if (LP.pace < 19) LP.low = false; } }
function lpGeom() {
  const p = lpPic(), d = Math.min(window.devicePixelRatio || 1, 3), dpr = Math.min(d, Math.sqrt(2.4e6 / (p.w * p.h))) * (lpLow() ? 0.5 : 1), k = LP.q * dpr;
  return { bw: Math.round(p.w * dpr), bh: Math.round(p.h * dpr), dpr, k, ox: Math.round(p.w * dpr / 2 - LP.x * k), oy: Math.round(p.h * dpr / 2 - LP.y * k) };
}
/* each page's place in the panel, in whole pixels, so a picture shifted by the finger still fits the part drawn beside it */
const lpOff = (P, g) => g.oy + Math.round((P.dy - LP.a.dy) * g.k);
function lpPaper(c, kind, quick) {
  /* the board and the drawing paper are thousands of specks: while the picture slides, the page's own paper stands in */
  if (quick && (kind === 'board' || kind === 'art') && cBg.width > 1) { c.drawImage(cBg, 0, 0, W, H); return true; }
  c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H); paper(c, kind); return false;
}
/* the layer under the boxes, only inside the rectangle given (pixels of the canvas) */
function lpUnder(c, g, x, y, w, h, quick) {
  let rough = false;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = LP.desk; c.fillRect(x, y, w, h);
  for (const P of LP.pages) {
    const oy = lpOff(P, g), X0 = (x - g.ox) / g.k, Y0 = (y - oy) / g.k, X1 = (x + w - g.ox) / g.k, Y1 = (y + h - oy) / g.k;
    if (X1 < 0 || Y1 < 0 || X0 > P.w || Y0 > P.h) continue;
    const s = lpSrc(P), keep = [W, H];
    c.save(); c.setTransform(g.k, 0, 0, g.k, g.ox, oy); c.beginPath(); c.rect(0, 0, P.w, P.h); c.clip();
    try {
      W = P.w; H = P.h;
      if (lpPaper(c, s ? s.paper : 'blank', quick && !P.el)) rough = true;
      if (s) {
        for (const it of s.imgs) {
          const im = s.img(it), iw = it.w || 600, ih = iw * (it.ar || 1.414); if (it.x > X1 || it.y > Y1 || it.x + iw < X0 || it.y + ih < Y0) continue;
          if (it.bd && it.bd.v === 'off') continue; if (it.bd && it.bd.v === 'faint') c.globalAlpha = 0.22;
          if (im && im.complete && im.naturalWidth) { try { c.drawImage(im, it.x, it.y, iw, ih); } catch (e) { /* skip */ } }
          c.globalAlpha = 1;
          const V = LP.pdf; if (V && V.pid === P.pid && V.id === it.id) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (V.k === g.k) c.drawImage(V.cv, g.ox - V.ox, oy - V.oy); else { const m = g.k / V.k; c.drawImage(V.cv, g.ox - V.ox * m, oy - V.oy * m, V.cv.width * m, V.cv.height * m); } c.restore(); }
        }
        for (const r of s.under) if (r.x1 >= X0 && r.x0 <= X1 && r.y1 >= Y0 && r.y0 <= Y1) drawStroke(c, r.s);
      }
    } finally { [W, H] = keep; }
    c.restore();
  }
  c.restore(); return rough;
}
function lpDraw() {
  if (!LP.on || !LP.a) return;
  const g = lpGeom(), L = LP.drawn, cv = LP.cv, c = cv.getContext('2d'), t0 = performance.now(), quick = performance.now() - LP.moved < 160;
  if (cv.width !== g.bw || cv.height !== g.bh) { cv.width = g.bw; cv.height = g.bh; LP.drawn = null; }
  const key = LP.ver + '.' + LP.pv + '|' + LP.a.pid + '|' + g.k + '|' + LP.pages.map((p) => p.pid).join(), same = LP.drawn && L.key === key;
  if (same && L.ox === g.ox && L.oy === g.oy && !(L.rough && !quick)) { /* nothing new */ }
  else {
    const dx = same ? g.ox - L.ox : 0, dy = same ? g.oy - L.oy : 0; let rough = false;
    if (same && (dx || dy) && Math.abs(dx) < g.bw * 0.8 && Math.abs(dy) < g.bh * 0.8) {
      /* slid: what is drawn moves over by whole pixels, only the strips that came into view are drawn */
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'copy'; c.drawImage(cv, dx, dy); c.globalCompositeOperation = 'source-over'; rough = !!L.rough;
      if (dx) rough = lpUnder(c, g, dx > 0 ? 0 : g.bw + dx, 0, Math.abs(dx), g.bh, true) || rough;
      if (dy) rough = lpUnder(c, g, 0, dy > 0 ? 0 : g.bh + dy, g.bw, Math.abs(dy), true) || rough;
    } else if (quick && LP.drawn && L.cost > 9 && L.k !== g.k && L.key.split('.')[0] === String(LP.ver) && L.pid === LP.a.pid && performance.now() - LP.full < 110) {
      /* zooming on a very full page: the picture stretched between whole drawings, sharp again at once when the fingers rest */
      const m = g.k / L.k, tmp = LP.tmp || (LP.tmp = document.createElement('canvas')); tmp.width = g.bw; tmp.height = g.bh; const ct = tmp.getContext('2d'); ct.fillStyle = LP.desk; ct.fillRect(0, 0, g.bw, g.bh); ct.drawImage(cv, g.ox - L.ox * m, g.oy - L.oy * m, g.bw * m, g.bh * m);
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(tmp, 0, 0); rough = true;
    } else { rough = lpUnder(c, g, 0, 0, g.bw, g.bh, quick) || lpLow(); LP.full = performance.now(); if (LP.tmp) { LP.tmp.width = LP.tmp.height = 0; LP.tmp = null; } }
    const ms = performance.now() - t0; LP.cost = ms;
    LP.drawn = { key, k: g.k, ox: g.ox, oy: g.oy, pid: LP.a.pid, rough, cost: same ? L.cost : ms };
    if (rough) lpRest();
    lpTop(g);
  }
  lpItems(g); lpLive(g); lpPdfLater();
}
const lpRest = () => { clearTimeout(LP.restT); LP.restT = setTimeout(lpAsk, 170); };
/* ink written on a box, and ink the boxes let through (task 2.31), over the boxes */
function lpTop(g) {
  const any = LP.pages.some((P) => { const s = lpSrc(P); return s && (s.top.length || s.ops); }), cv = LP.cvT;
  if (!any) { if (!cv.hidden) { cv.hidden = true; cv.width = cv.height = 1; } return; }
  cv.hidden = false; if (cv.width !== g.bw || cv.height !== g.bh) { cv.width = g.bw; cv.height = g.bh; }
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, g.bw, g.bh);
  for (const P of LP.pages) {
    const s = lpSrc(P), oy = lpOff(P, g), Y0 = -oy / g.k, Y1 = (g.bh - oy) / g.k, X0 = -g.ox / g.k, X1 = (g.bw - g.ox) / g.k; if (!s || Y1 < 0 || Y0 > P.h) continue;
    const inn = (r) => r.x1 >= X0 && r.x0 <= X1 && r.y1 >= Y0 && r.y0 <= Y1;
    c.save(); c.setTransform(g.k, 0, 0, g.k, g.ox, oy); c.beginPath(); c.rect(0, 0, P.w, P.h); c.clip();
    if (s.ops) zoPaint(c, s.ops, s.under.filter(inn).map((r) => r.r), g.bw, g.bh, [g.k, 0, 0, g.k, g.ox, oy]);
    for (const r of s.top) if (inn(r)) drawStroke(c, r.s);
    c.restore();
  }
}
/* ----- the boxes: copies of the page's own, enlarged as words and drawings (not as a picture) ----- */
function lpClone(el) {
  const n = el.cloneNode(true); n.classList.remove('cvt', 'picked', 'editing'); n.removeAttribute('contenteditable');
  n.querySelectorAll('.tgrab, .tsize, .x, .edgrab, .qkey, .lifedot, .lifepanel, .scnpill, .cleandot, .cleanpill, iframe, script').forEach((x) => x.remove());
  n.querySelectorAll('video').forEach((v) => { const cv = document.createElement('canvas'); cv.style.cssText = 'width:100%;display:block'; cv.dataset.lpv = '1'; v.replaceWith(cv); });
  [n, ...n.querySelectorAll('[id]')].forEach((x) => { if (x.id && !(x instanceof SVGElement)) x.removeAttribute('id'); });
  return n;
}
function lpCopyCanvas(el, n) {
  const a = [...el.querySelectorAll('canvas, video')].filter((x) => !x.closest('.lifepanel, .scnpill, .cleanpill')), b = [...n.querySelectorAll('canvas')];
  a.forEach((x, i) => { const y = b[i]; if (!y) return; const w = x.videoWidth || x.width, h = x.videoHeight || x.height; if (!w || !h) return; try { if (y.width !== w || y.height !== h) { y.width = w; y.height = h; } else y.getContext('2d').clearRect(0, 0, w, h); y.getContext('2d').drawImage(x, 0, 0, w, h); if (y.style.cssText !== x.style.cssText && x.tagName === 'CANVAS') y.style.cssText = x.style.cssText; } catch (e) { /* a picture from elsewhere */ } });
}
function lpItems(g) {
  const t = performance.now(), seen = new Set(); let live = false;
  for (const P of LP.pages) {
    const oy = lpOff(P, g), X0 = -g.ox / g.k - 20, Y0 = -oy / g.k - 20, X1 = (g.bw - g.ox) / g.k + 20, Y1 = (g.bh - oy) / g.k + 20, id = P.pid;
    let lay = LP.lays.get(id); if (Y1 < 0 || Y0 > P.h) { continue; }
    const host = P.el ? [...P.el.querySelectorAll('.fitems')].pop() : itemsEl; if (!host) continue;
    if (!lay) { lay = document.createElement('div'); lay.className = 'lpitems'; LP.pic.insertBefore(lay, LP.cvT); LP.lays.set(id, lay); }
    seen.add(id); lay.style.transform = 'translate(' + g.ox / g.dpr + 'px,' + oy / g.dpr + 'px) scale(' + LP.q + ')'; lay.style.setProperty('--hk', '1');
    lay.classList.toggle('dark', !P.el && pageEl.classList.contains('darkpaper'));
    if (lay._v !== LP.itv || lay._h !== host) { lay._list = [...host.children].filter((el) => el.dataset && el.dataset.id).map((el) => { const it = P.el ? null : findItem(el.dataset.id); return { el, skip: (it && isUnderItem(it)) || el.classList.contains('zhid') }; }); lay._v = LP.itv; lay._h = host; lay._at = 0; }
    const here = [];
    for (const o of lay._list) {
      if (o.skip) continue; const el = o.el, x = parseFloat(el.style.left) || 0, y = parseFloat(el.style.top) || 0; if (o.v !== LP.itv || o.w == null) { o.w = el.offsetWidth; o.h = el.offsetHeight; o.v = LP.itv; }
      const cl = el.classList.contains('live') || el.classList.contains('life'), m = cl ? o.w * 0.6 : 0; /* an animal is drawn past its box */
      if (!o.w || x - m > X1 || y - m > Y1 || x + o.w + m < X0 || y + o.h + m < Y0) continue;
      const mv = cl || !!el.querySelector('canvas, video'); if (mv) live = true;
      if (!o.n || (o.dirty && (!mv || t - o.at > 700))) { o.n = lpClone(el); o.at = t; o.dirty = false; if (mv) lpCopyCanvas(el, o.n); o.cp = t; }
      else if (mv && t - o.cp > 60) { o.cp = t; lpCopyCanvas(el, o.n); }
      if (mv) { o.n.style.left = el.style.left; o.n.style.top = el.style.top; }
      here.push(o.n);
    }
    if (here.length !== lay.childNodes.length || here.some((n, i) => lay.childNodes[i] !== n)) lay.replaceChildren(...here);
  }
  for (const [id, lay] of LP.lays) if (!seen.has(id)) { lay.remove(); LP.lays.delete(id); }
  LP.liveBox = live;
}
/* ----- what is being written, pointed at or rubbed out right now, on this device or coming in from another ----- */
function lpBusy() { for (const p of P.values()) if (p.mode === 'draw' || p.mode === 'laser' || p.mode === 'erase' || p.mode === 'shape') return true; return !!(Object.keys(PV.ink).length || PV.laser || (PV.lzKept && PV.lzKept.list.length) || LZK.list.length || (LZH && LZH.ghost)); }
function lpLive(g) {
  const cv = LP.cvL, busy = lpBusy(), here = LP.pages[0]; LP.el.classList.toggle('dim', busy && lpLaserUnder());
  if (!busy) { if (!cv.hidden) { cv.hidden = true; cv.width = cv.height = 1; } return; }
  cv.hidden = false; if (cv.width !== g.bw || cv.height !== g.bh) { cv.width = g.bw; cv.height = g.bh; }
  const c = cv.getContext('2d'), oy = lpOff(here, g), xf = () => c.setTransform(g.k, 0, 0, g.k, g.ox, oy); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, g.bw, g.bh); xf();
  for (const p of P.values()) if (p.mode === 'draw' && p.stroke && p.stroke.p.length) drawStroke(c, p.stroke);
  if (!tinkHid()) for (const s of Object.values(PV.ink)) if (s && s.p.length >= 3) drawStroke(c, s);
  /* the laser is as big in the panel as on the page, not enlarged with it */
  const m = lpK0() / LP.q, line = (pts, a) => { c.save(); c.scale(m, m); drawLzLine(c, pts.map((q) => [q[0] / m, q[1] / m]), a); c.restore(); }, dot = (x, y) => { c.save(); c.translate(x, y); c.scale(m, m); lzDot(c, 0, 0); c.restore(); };
  const ps = [...P.values()].filter((p) => p.mode === 'laser' && p.lz && p.lz.length);
  if (LZK.list.length) { const a = ps.length ? 1 : lzAlpha(LZK.at); for (const q of LZK.list) line(q, a); }
  if (LZH && LZH.ghost && !ps.length) dot(LZH.ghost.x, LZH.ghost.y);
  for (const p of ps) { if (S.laserMode === 'line' && p.lz.length > 1) line(p.lz, 1); const l = p.lz[p.lz.length - 1]; dot(l[0], l[1]); }
  if (PV.lzKept && PV.lzKept.list.length) { const a = PV.laser ? 1 : lzAlpha(PV.lzKept.at); for (const q of PV.lzKept.list) line(q, a); }
  const L = PV.laser; if (L && L.pts.length) { if (L.mode === 'line' && L.pts.length > 1) line(L.pts, 1); const l = L.pts[L.pts.length - 1]; dot(l[0], l[1]); }
  if (LP.wid != null && LP.cur) { c.beginPath(); c.arc(LP.cur[0], LP.cur[1], eraseR(), 0, 6.2832); c.fillStyle = 'rgba(83,94,108,0.10)'; c.fill(); c.lineWidth = 1.6 * m; c.strokeStyle = '#535E6C'; c.stroke(); }
}
/* another screen's laser pointing at what the panel covers here: the panel lets it through */
function lpLaserUnder() {
  const L = PV.laser; if (!L || !L.pts.length || !LP.a) return false; const l = L.pts[L.pts.length - 1], k = lpK0(), x = S.tx + l[0] * k, y = S.ty + l[1] * k, b = LP.box, dy = PF && PF.dy ? PF.dy : 0;
  if (!(x > b.x && x < b.x + b.w && y > b.y + dy && y < b.y + dy + b.h)) return false;
  const p = lpPic(), dx = Math.abs(l[0] - LP.x), d2 = Math.abs(l[1] - (LP.y + LP.a.dy)); return !(dx < p.w / 2 / LP.q && d2 < p.h / 2 / LP.q);
}
/* ----- a PDF page from the PDF itself, a little past the edges of the panel, once the picture rests ----- */
function lpPdfLater() { clearTimeout(LP.pdfT); if (LP.pages.some((P) => { const s = lpSrc(P); return s && s.imgs.some((it) => it.pdf && it.pdf.a); })) LP.pdfT = setTimeout(() => { lpPdf().catch(() => {}); }, 220); }
function lpPdfStop() { if (LP.task) { try { LP.task.cancel(); } catch (e) { /* done */ } LP.task = null; } }
async function lpPdf() {
  if (!LP.on || !LP.a || LP.pts.size || LP.wid != null) return;
  const g = lpGeom(), P = LP.a, s = lpSrc(P); if (!s) return;
  const oy = lpOff(P, g), X = (LP.x), Y = (LP.y), it = s.imgs.find((q) => q.pdf && q.pdf.a && X >= q.x && X <= q.x + (q.w || 1000) && Y >= q.y && Y <= q.y + (q.w || 1000) * (q.ar || 1.414)); if (!it) return;
  const im = s.img(it); if (im && im.naturalWidth && (it.w || 1000) * g.k <= im.naturalWidth * 1.05) return;
  const V = LP.pdf, near = V && V.pid === P.pid && V.id === it.id && V.k === g.k;
  /* still inside what was drawn from the PDF (or past the edge of the page): nothing to do */
  if (near) { const l = g.ox - V.ox, t = oy - V.oy, px = it.x * g.k + g.ox, py = it.y * g.k + oy, pw = (it.w || 1000) * g.k, ph = pw * (it.ar || 1.414); if (l <= Math.max(0, px) && t <= Math.max(0, py) && l + V.cv.width >= Math.min(g.bw, px + pw) - 1 && t + V.cv.height >= Math.min(g.bh, py + ph) - 1) return; }
  lpPdfStop(); const tok = LP.tok = (LP.tok || 0) + 1, m = Math.max(0, Math.min(0.3, (Math.sqrt(2.6e6 / (g.bw * g.bh)) - 1) / 2)), mx = Math.round(g.bw * m), my = Math.round(g.bh * m);
  const doc = await pdfVecDoc(it.pdf.a); if (!doc || tok !== LP.tok || !LP.on) return;
  const pg = await doc.getPage(it.pdf.p); if (tok !== LP.tok || !LP.on) return; pdfVecKeep(pg); LP.pgs.add(pg); LP.pdfDoc = it.pdf.a;
  const v1 = pg.getViewport({ scale: 1 }), iw = it.w || 1000, ih = iw * (it.ar || v1.height / v1.width), cv = document.createElement('canvas'); cv.width = g.bw + 2 * mx; cv.height = g.bh + 2 * my;
  const c = cv.getContext('2d'), ox = g.ox + mx, o2 = oy + my, px = it.x * g.k + ox, py = it.y * g.k + o2; let ok = false;
  c.fillStyle = '#FFFFFF'; c.fillRect(px, py, iw * g.k, ih * g.k);
  try { LP.task = pg.render({ canvasContext: c, viewport: pg.getViewport({ scale: iw / v1.width * g.k, offsetX: px, offsetY: py }), background: 'rgba(0,0,0,0)' }); await LP.task.promise; ok = tok === LP.tok && LP.on; } catch (e) { /* moved on: the stored picture stays */ }
  if (!ok) { cv.width = cv.height = 0; return; }
  LP.task = null; if (LP.pdf) LP.pdf.cv.width = LP.pdf.cv.height = 0;
  LP.pdf = { pid: P.pid, id: it.id, k: g.k, ox, oy: o2, cv }; LP.pv++; lpAsk();
}
/* ----- one drawing a frame, and only when something changed ----- */
function lpAsk() { if (!LP.raf && LP.on) LP.raf = requestAnimationFrame(lpFrame); }
function lpFrame() {
  LP.raf = 0; if (!LP.on) return;
  if (LP.ro) lpGlide();
  const n = [...P.values()].filter((p) => p.mode === 'draw').length + Object.keys(PV.ink).length;
  if (n !== LP.nLive || performance.now() - LP.seen > 90 || [...P.values()].some((p) => p.mode === 'erase')) lpLook();
  LP.nLive = n; lpPace();
  if (lpPlace()) lpDraw();
  if (lpBusy() || LP.slide > performance.now() || (LP.ro && LP.far) || LP.liveBox || (typeof GLIDE !== 'undefined' && GLIDE.raf)) lpAsk();
}
function lpLook() { LP.seen = performance.now(); const s = lpSig(); if (s !== LP.sig) { LP.sig = s; LP.ver++; LP.itv++; lpAsk(); } }
function lpPoll() {
  if (!LP.on) return;
  if (LP.ro && now() - LP.heard > 45000) { lpShut(); return; }
  LP.desk = getComputedStyle(LP.pic).backgroundColor; lpLook(); if (lpBusy() || (LP.ro && LP.el.hidden)) lpAsk();
  if (!LP.ro && now() - (LP.beat || 0) > 15000) lpSend(true);
}
/* ----- opening and closing ----- */
/* where to look first: the last line written if it is in view, else the part of the page in view with the most small writing */
function lpSpot() {
  const k = lpK0(), r = lpRoom(), dy = PF && PF.dy ? PF.dy : 0, vx0 = Math.max(0, (r.x - S.tx) / k), vx1 = Math.min(W, (r.x + r.w - S.tx) / k), vy0 = Math.max(0, (r.y + dy - S.ty) / k), vy1 = Math.min(H, (r.y + dy + r.h - S.ty) / k);
  const last = S.mine[S.mine.length - 1]; if (last && now() - (S.lastInk || 0) < 60000) { const b = sbox(last), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; if (x > vx0 && x < vx1 && y > vy0 && y < vy1) return [x, y]; }
  const cells = new Map(); let best = null, bn = 3;
  for (const q of shownStrokes()) { const b = sbox(q.s), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; if (x < vx0 || x > vx1 || y < vy0 || y > vy1 || b[3] - b[1] > 60) continue; const c = Math.floor(x / 120) + ',' + Math.floor(y / 90), o = cells.get(c) || { n: 0, x: 0, y: 0 }; o.n++; o.x += x; o.y += y; cells.set(c, o); if (o.n > bn) { bn = o.n; best = o; } }
  return best ? [best.x / best.n, best.y / best.n] : [(vx0 + vx1) / 2, vy0 + (vy1 - vy0) * 0.32];
}
const LP_I = {
  minus: '<path d="M5 10h10" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>', plus: '<path d="M10 5v10 M5 10h10" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  x: '<path d="M5.5 5.5l9 9 M14.5 5.5l-9 9" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>', size: '<path d="M17 9l-8 8 M17 14l-3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  back: '<path d="M3 7V3h4 M13 3h4v4 M17 13v4h-4 M7 17H3v-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
};
const lpSvg = (n) => '<svg viewBox="0 0 20 20" aria-hidden="true">' + LP_I[n] + '</svg>';
function lpMake(ro) {
  lpStyle(); LP.bare = !!(S.present || S.show);
  const el = document.createElement('div'); el.className = 'lpbox no-ink' + (ro ? ' lpro' : '') + (LP.bare ? ' bare' : ''); el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'แว่นขยาย');
  el.innerHTML = '<div class="lpbar">' + (ro ? '<span style="padding:0 12px">ผู้นำเสนอกำลังขยายจุดนี้</span><span class="lpgap"></span>' : '<button type="button" class="lpm" aria-label="ลดกำลังขยาย">' + lpSvg('minus') + '</button><span class="lpnum" role="status"></span><button type="button" class="lpp" aria-label="เพิ่มกำลังขยาย">' + lpSvg('plus') + '</button><span class="lpgap"><i></i></span><button type="button" class="lpgo" title="ขยายหน้าไปที่จุดนี้ แล้วกลับมาดูทั้งหน้าได้">ไปที่จุดนี้</button>')
    + '<button type="button" class="lpx" aria-label="ปิดแว่นขยาย" title="ปิดแว่นขยาย">' + lpSvg('x') + '</button></div><div class="lppic"><canvas class="lpl"></canvas><canvas class="lpl" width="1" height="1" hidden></canvas><canvas class="lpl" width="1" height="1" hidden></canvas></div>' + (ro ? '' : '<button type="button" class="lpsize" tabindex="-1" aria-label="ลากเพื่อปรับขนาดแว่นขยาย">' + lpSvg('size') + '</button>');
  const fr = document.createElement('div'); fr.className = 'lpframe' + (ro ? ' ro' : ''); if (!ro) { fr.tabIndex = 0; fr.setAttribute('role', 'group'); fr.setAttribute('aria-label', 'จุดที่ขยาย ลากไปจุดอื่นได้ หรือใช้แป้นขึ้น ลง ซ้าย ขวา'); }
  const ln = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ln.setAttribute('class', 'lplines'); ln.setAttribute('aria-hidden', 'true'); ln.innerHTML = '<path class="w"/><path/>';
  vp.append(ln, el); wrapEl.appendChild(fr);
  Object.assign(LP, { on: true, ro, el, fr, ln, lnD: '', bk: '', fk: '', pic: el.querySelector('.lppic'), lays: new Map(), itv: 1, drawn: null, src: null, srcV: -1, sig: '', moved: 0, full: 0, slide: 0, nLive: 0, beat: now() });
  [LP.cv, LP.cvT, LP.cvL] = el.querySelectorAll('canvas.lpl'); LP.desk = getComputedStyle(LP.pic).backgroundColor;
  LP.poll = setInterval(lpPoll, 120);
  /* the page moved or zoomed: the frame and the lines in the same frame */
  LP.mo = new MutationObserver(() => { if (!LP.on) return; const k = lpK0(); if (k !== LP.k0) { LP.k0 = k; if (!LP.ro) { LP.q = clamp(LP.q, k * 1.5, k * LP_MAX); lpNum(); } } lpPlace(); lpAsk(); if (!LP.ro) lpSend(); }); LP.mo.observe(wrapEl, { attributes: true, attributeFilter: ['style'] });
  LP.io = new MutationObserver((l) => { let all = false; for (const m of l) { let n = m.target; if (n === itemsEl) { if (m.type === 'childList') all = true; continue; } while (n && n.parentNode !== itemsEl) n = n.parentNode; const lay = n && LP.lays.get(S.pid), o = lay && lay._list && lay._list.find((q) => q.el === n); if (o) { o.dirty = true; if (m.type !== 'attributes' || m.target !== n) o.w = null; } else all = true; } if (all) LP.itv++; lpAsk(); });
  LP.io.observe(itemsEl, { childList: true, subtree: true, attributes: true, characterData: true, attributeFilter: ['style', 'class', 'src', 'd', 'transform', 'points', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy'] });
  if (window.ResizeObserver) { LP.rz = new ResizeObserver(() => { if (!LP.on) return; if (!LP.ro) { lpFit(LP.box); } lpPlace(); lpAsk(); }); LP.rz.observe(vp); }
}
function lpOpen(at) {
  if (!flagOn('loupe') || S.present || S.show || !S.pid || !S.nb) return;
  if (LP.on && !LP.ro) { lpClose(); return; }
  if (LP.on) lpShut(true); lpBackOff();
  let sv = null; try { sv = JSON.parse(store_ls.get('tp-loupe') || 'null'); } catch (e) { sv = null; }
  const k = lpK0(); LP.bare = false; const r = lpRoom(), z = sv && sv.z ? clamp(+sv.z || 3, LP_MIN, LP_MAX) : 3;
  LP.box = lpFit({ x: 0, y: 0, w: sv && sv.w ? +sv.w : r.phone ? r.w : Math.min(480, r.w * 0.46), h: sv && sv.h ? +sv.h : r.phone ? Math.min(330, r.h * 0.46) : Math.min(380, r.h * 0.52) });
  LP.q = k * z; LP.k0 = k; LP.id = now() % 1e9; const p = at || lpSpot(); LP.pid = S.pid; LP.x = p[0]; LP.y = p[1];
  lpMake(false); lpWire(); lpNum(); { const a = lpAnchor(lpPages()); lpDodge(a, true); lpFit(LP.box); }
  lpLook(); lpPlace(); lpAsk(); lpBtn(true); lpSend(true);
  try { LP.fr.focus({ preventScroll: true }); } catch (e) { /* fine */ }
}
function lpClose() { if (!LP.on || LP.ro) return; const o = { off: 1, i: LP.id }; lpEmit(o); lpShut(); lpBtn(false); }
function lpBtn(on) { const b = document.getElementById('bLoupe'); if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
/* everything the magnifier held goes back at once: its canvases, the decoded PDF page; the PDF too when it is not wanted again soon */
function lpShut(quiet) {
  if (!LP.on) return; LP.on = false; cancelAnimationFrame(LP.raf); LP.raf = 0; clearInterval(LP.poll); clearTimeout(LP.pdfT); clearTimeout(LP.restT); clearTimeout(LP.sendT); LP.sendT = 0; lpPdfStop(); LP.tok = (LP.tok || 0) + 1;
  LP.mo.disconnect(); LP.io.disconnect(); if (LP.rz) LP.rz.disconnect(); if (LP.off) { LP.off(); LP.off = null; }
  for (const cv of LP.el.querySelectorAll('canvas')) cv.width = cv.height = 0; if (LP.pdf) { LP.pdf.cv.width = LP.pdf.cv.height = 0; LP.pdf = null; } if (LP.tmp) { LP.tmp.width = LP.tmp.height = 0; LP.tmp = null; }
  LP.el.remove(); LP.fr.remove(); LP.ln.remove(); LP.src = null; LP.nb.clear(); LP.lays.clear(); LP.pts.clear(); LP.wid = null; LP.el = LP.fr = LP.ln = LP.cv = LP.cvT = LP.cvL = LP.pic = null; LP.pages = []; LP.rect = null; LP.a = null;
  if (cSharp && cSharp.hidden) for (const pg of LP.pgs) { const i = PDFV.pgs.indexOf(pg); if (i >= 0) PDFV.pgs.splice(i, 1); pdfPageDone(pg); }
  LP.pgs.clear(); const a = LP.pdfDoc; LP.pdfDoc = null;
  if (a) setTimeout(() => { if (LP.on || !cSharp || !cSharp.hidden || !PDFV.docs.has(a) || !pdfFreeOn()) return; const d = PDFV.docs.get(a); PDFV.docs.delete(a); Promise.resolve(d).then((x) => pdfDocEnd(x)).catch(() => {}); }, quiet ? 60000 : 20000);
}
function lpSave() { const b = LP.box; store_ls.set('tp-loupe', JSON.stringify({ w: b.w, h: b.h, z: Math.round(LP.q / lpK0() * 10) / 10 })); }
function lpNum() { if (!LP.on || LP.ro) return; const z = LP.q / lpK0(), t = String(Math.round(z * 10) / 10) + '\u00a0' + lpT('เท่า', 'x'), n = LP.el.querySelector('.lpnum'); if (n.textContent !== t) n.textContent = t; LP.el.querySelector('.lpm').disabled = z <= LP_MIN * 1.01; LP.el.querySelector('.lpp').disabled = z >= LP_MAX * 0.99; }
/* ----- moving and zooming ----- */
function lpMove(dx, dy) { LP.x += dx; LP.y += dy; LP.moved = performance.now(); const a = lpAnchor(lpPages()); if (a) lpDodge(a); lpAsk(); lpSend(); }
/* zoomed round a point of the picture (px from its middle), which stays where it is */
function lpZoom(q, mx, my) {
  const k = lpK0(); q = clamp(q, k * LP_MIN, k * LP_MAX); if (Math.abs(q - LP.q) < 1e-6) return; mx = mx || 0; my = my || 0;
  LP.x += mx / LP.q - mx / q; LP.y += my / LP.q - my / q; LP.q = q; LP.moved = performance.now(); lpNum(); const a = lpAnchor(lpPages()); if (a && !LP.pts.size) lpDodge(a); lpAsk(); lpSend(); clearTimeout(LP.saveT); LP.saveT = setTimeout(() => { if (LP.on && !LP.ro) lpSave(); }, 400);
}
/* a place in the panel: units of the page open now */
function lpAt(cx, cy) { const r = LP.pic.getBoundingClientRect(); return [LP.x + (cx - r.left - r.width / 2) / LP.q, LP.y + LP.a.dy + (cy - r.top - r.height / 2) / LP.q]; }
/* the pen (or the mouse) at work in the panel, as if it were at that place of the page */
function lpEv(e, type) {
  const pr = pageEl.getBoundingClientRect(), one = (q) => { const [x, y] = lpAt(q.clientX, q.clientY); return { clientX: pr.left + x / W * pr.width, clientY: pr.top + y / H * pr.height, pressure: q.pressure, pointerType: q.pointerType, pointerId: q.pointerId }; };
  const o = one(e), all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  return Object.assign(o, { type: type || e.type, button: e.button, buttons: e.buttons, width: e.width, height: e.height, timeStamp: e.timeStamp, target: vp, preventDefault() {}, stopPropagation() {}, getCoalescedEvents: () => (all.length ? all : [e]).map(one) });
}
function lpWrites(e) { return (S.tool === 'pen' || S.tool === 'hl' || S.tool === 'eraser' || S.tool === 'laser') && (e.pointerType === 'pen' || (e.pointerType === 'mouse' && e.button === 0 && !mouseHandOn())); }
function lpWrite(e) {
  LP.wid = e.pointerId; lpPlace(); const o = lpEv(e); LP.hold = [o.clientX, o.clientY];
  onDown(o); if (!P.get(e.pointerId)) { LP.wid = null; return; } LP.cur = P.get(e.pointerId).mode === 'erase' ? toLogical(o.clientX, o.clientY) : null; lpAsk();
}
function lpWriteMove(e) {
  /* the bars that slid away while the pen writes (penfocus) moved the page area: the panel is put back first */
  lpPlace(); const pt = P.get(e.pointerId), o = lpEv(e); if (!pt) return;
  const f = LP.q / lpK0(), d = Math.abs(o.clientX - pt.lx) + Math.abs(o.clientY - pt.ly);
  /* rests, taps and holds are judged by how far the pen moved on the glass */
  if (Math.hypot(o.clientX - LP.hold[0], o.clientY - LP.hold[1]) * f > 9) { LP.hold = [o.clientX, o.clientY]; pt.holdRef = null; clearTimeout(pt.holdT); }
  onMove(o); if (P.get(e.pointerId) === pt) pt.moved += d * (f - 1); if (pt.mode === 'erase') LP.cur = toLogical(o.clientX, o.clientY); lpAsk();
}
function lpWriteEnd(e) { lpPlace(); const o = lpEv(e); LP.wid = null; LP.cur = null; onUp(o); lpLook(); lpAsk(); }
function lpHand(e) { return e.pointerType === 'touch' && (S.penDown > 0 || now() - Math.max(S.lastPen || 0, S.penUpAt || 0) < 650 || Math.max(e.width || 0, e.height || 0) > 70); }
function lpWire() {
  const el = LP.el, pic = LP.pic, fr = LP.fr, bar = el.querySelector('.lpbar'), $q = (s) => el.querySelector(s), pts = LP.pts, stop = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'touchstart', 'click', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend']) el.addEventListener(t, stop);
  el.addEventListener('pointerdown', (e) => { PWTAP.delete(e.pointerId); });
  for (const n of [pic, fr]) n.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  $q('.lpx').onclick = lpClose; $q('.lpm').onclick = () => lpZoom(LP.q / 1.35); $q('.lpp').onclick = () => lpZoom(LP.q * 1.35); $q('.lpgo').onclick = () => lpGo();
  /* the picture: the pen writes, a finger slides it, two zoom it, a tap goes there */
  pic.addEventListener('pointerdown', (e) => {
    if (LP.wid != null) return; e.preventDefault(); closePops();
    if (lpHand(e)) return;
    if (lpWrites(e)) { pts.clear(); lpWrite(e); return; }
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    try { pic.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now(), far: 0, solo: pts.size === 0 }); if (pts.size > 1) for (const p of pts.values()) p.solo = false;
  });
  pic.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return; if (S.penDown > 0) { pts.clear(); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.far += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { p.x = e.clientX; p.y = e.clientY; if (p.far > 6) lpMove(-dx / LP.q, -dy / LP.q); return; }
    const o = [...pts.values()].find((q) => q !== p), d0 = Math.hypot(p.x - o.x, p.y - o.y) || 1, m0 = [(p.x + o.x) / 2, (p.y + o.y) / 2]; p.x = e.clientX; p.y = e.clientY;
    const d1 = Math.hypot(p.x - o.x, p.y - o.y) || 1, m1 = [(p.x + o.x) / 2, (p.y + o.y) / 2], r = pic.getBoundingClientRect(); LP.x -= (m1[0] - m0[0]) / LP.q; LP.y -= (m1[1] - m0[1]) / LP.q; LP.moved = performance.now(); lpAsk();
    lpZoom(LP.q * d1 / d0, m1[0] - r.left - r.width / 2, m1[1] - r.top - r.height / 2);
  });
  const end = (e) => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (p && e.type === 'pointerup' && p.solo && p.far < 8 && now() - p.t < 300 && !lpHand(e)) { const at = lpAt(e.clientX, e.clientY); lpGo(at); return; } if (p && !pts.size && LP.on) { const a = lpAnchor(lpPages()); if (a) lpDodge(a); lpRest(); } };
  pic.addEventListener('pointerup', end); pic.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (e) => { e.preventDefault(); const r = pic.getBoundingClientRect(); if (e.ctrlKey || e.metaKey) lpZoom(LP.q * Math.exp(-e.deltaY * 0.01), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); else lpMove(e.deltaX / LP.q, e.deltaY / LP.q); }, { passive: false });
  let gz = 0; el.addEventListener('gesturestart', (e) => { e.preventDefault(); gz = LP.q; }); el.addEventListener('gesturechange', (e) => { e.preventDefault(); if (gz && !pts.size) lpZoom(gz * (e.scale || 1)); });
  const drag = (n, down, move, up) => { let id = null, x = 0, y = 0; n.addEventListener('pointerdown', (e) => { if (id != null || lpHand(e) || down(e) === false) return; e.preventDefault(); e.stopPropagation(); id = e.pointerId; x = e.clientX; y = e.clientY; try { n.setPointerCapture(id); } catch (er) { /* fine */ } }); n.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; e.stopPropagation(); const dx = e.clientX - x, dy = e.clientY - y; x = e.clientX; y = e.clientY; if (dx || dy) move(dx, dy); }); const en = (e) => { if (e.pointerId !== id) return; e.stopPropagation(); id = null; if (up) up(e); }; n.addEventListener('pointerup', en); n.addEventListener('pointercancel', en); };
  /* the frame: dragged by a finger or the mouse anywhere, by the pen at its edge (inside it the pen writes on the page as ever); two taps close */
  let tapT = 0, far = 0;
  drag(fr, (e) => { far = 0; if (e.pointerType === 'pen' && drawTool()) { const r = fr.getBoundingClientRect(), m = Math.min(e.clientX - r.left, r.right - e.clientX, e.clientY - r.top, r.bottom - e.clientY); if (m > 13) return false; } PWTAP.delete(e.pointerId); return true; }, (dx, dy) => { far += Math.abs(dx) + Math.abs(dy); const k = lpK0(); lpMove(dx / k, dy / k); }, () => { lpRest(); if (far < 8) { if (now() - tapT < 350) { lpClose(); return; } tapT = now(); } else tapT = 0; });
  drag(bar, (e) => !e.target.closest('button'), (dx, dy) => { const b = LP.box; b.x += dx; b.y += dy; lpFit(b); lpPlace(); lpSend(); });
  drag($q('.lpsize'), () => true, (dx, dy) => { const b = LP.box, l = LP.el.classList.contains('lh'), x1 = b.x + b.w; b.w += l ? -dx : dx; b.h += dy; const h0 = b.h; lpFit(b); if (l) b.x = Math.max(lpRoom().x, x1 - b.w); if (h0 !== b.h) lpFit(b); LP.moved = performance.now(); lpPlace(); lpAsk(); lpSend(); }, () => { lpSave(); lpRest(); });
  const key = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const st = (e.shiftKey ? 60 : 16) / lpK0(), m = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
    if (m) lpMove(m[0], m[1]); else if (e.key === '+' || e.key === '=') lpZoom(LP.q * 1.2); else if (e.key === '-') lpZoom(LP.q / 1.2); else if (e.key === 'Enter' && e.target === fr) lpGo(); else if (e.key === 'Escape') lpClose(); else return;
    e.preventDefault(); e.stopPropagation();
  };
  el.addEventListener('keydown', key); fr.addEventListener('keydown', key);
  /* a line begun in the panel: its moves are taken before the page sees them (the page area holds the pointer) */
  const mv = (e) => { if (e.pointerId === LP.wid) { e.stopPropagation(); lpWriteMove(e); } }, up = (e) => { if (e.pointerId === LP.wid) { e.stopPropagation(); lpWriteEnd(e); } }, dn = () => { lpAsk(); };
  /* Escape with nothing else open closes it wherever the keys go */
  const esc = (e) => { if (e.key !== 'Escape' || e.defaultPrevented || editing || S.sel || keysTop() || keysCover() || document.querySelector('.dock .pop:not([hidden])')) return; e.preventDefault(); lpClose(); };
  document.addEventListener('pointermove', mv, true); document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true); document.addEventListener('pointerdown', dn, true); document.addEventListener('keydown', esc, true);
  LP.off = () => { document.removeEventListener('pointermove', mv, true); document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', up, true); document.removeEventListener('pointerdown', dn, true); document.removeEventListener('keydown', esc, true); };
}
/* ----- to the spot itself, and back to the page as it was ----- */
function lpGo(at) {
  if (!LP.on || LP.ro || !LP.a) return; const x = at ? at[0] : LP.x, y = at ? at[1] : LP.y + LP.a.dy, z = clamp(LP.q / S.base, 1, 6), back = { pid: S.pid, z: S.zoom, tx: S.tx, ty: S.ty, spot: [LP.x, LP.y + LP.a.dy] };
  lpSave(); lpClose(); glideStop(); const r = lpRoom(); S.zoom = z; S.pull = 0; S.tx = r.x + r.w / 2 - x * S.base * z; S.ty = r.y + r.h / 2 - y * S.base * z; clampT(); applyT(); resizeLater();
  const b = document.createElement('button'); b.type = 'button'; b.className = 'lpback no-ink'; b.innerHTML = lpSvg('back') + '<span>กลับไปดูทั้งหน้า</span>'; vp.appendChild(b); b.addEventListener('pointerdown', (e) => e.stopPropagation());
  LP.back = { b, t: setInterval(() => { if (!LP.back || S.zoom <= back.z * 1.08 || !b.isConnected) lpBackOff(); }, 400) };
  b.onclick = () => { const same = S.pid === back.pid; lpBackOff(); S.zoom = back.z; S.pull = 0; if (same) { S.tx = back.tx; S.ty = back.ty; } else { S.tx = (vp.clientWidth - W * S.base * back.z) / 2; S.ty = topY(); } clampT(); applyT(); resizeLater(); lpOpen(same ? back.spot : null); };
}
function lpBackOff() { if (!LP.back) return; clearInterval(LP.back.t); LP.back.b.remove(); LP.back = null; }
/* ----- the other screens ----- */
function lpEmit(o) {
  const t = now(); LP.beat = t;
  if (S.room && S.watchers && !audRoomHold()) S.room.emit('loupe', o).catch(() => {});
  if (liveOn() && (LIVE.peers || []).length + (LIVE.displays || 0) > 0) liveSend('loupe', o);
}
/* where, how big, how much: about 100 bytes, some 8 a second at most to the screens of this account and 4 to a class, fewer in a big class */
function lpSend(force) {
  if (!LP.on || LP.ro || !(S.watchers || liveOn())) return;
  const gap = liveOn() ? liveGap(250, 150) : 120, w = LP.sent + gap - now();
  if (!force && w > 0) { if (!LP.sendT) LP.sendT = setTimeout(() => { LP.sendT = 0; lpSend(true); }, w); return; }
  const a = LP.a || lpAnchor(lpPages()); if (!a) return; LP.sent = now(); const p = lpPic(), b = LP.box, k = lpK0(), px = (v) => Math.round((v - S.tx) / k), py = (v) => Math.round((v + (PF && PF.dy ? PF.dy : 0) - S.ty) / k - a.dy), n = (v) => Math.round(v * 10) / 10;
  const o = { pid: LP.pid, i: LP.id, x: n(LP.x), y: n(LP.y), w: n(p.w / LP.q), h: n(p.h / LP.q), r: [px(b.x), py(b.y), px(b.x + b.w), py(b.y + b.h)] }, s = JSON.stringify(o); if (s === LP.last && now() - (LP.beat || 0) < 12000) return; LP.last = s; lpEmit(o);
}
/* a view from the presenter. live: from a class, where the page has the learner's own id */
function lpGot(d, live) {
  if (!d || !flagOn('loupe') || (LP.on && !LP.ro)) return;
  if (d.off || (live && !S.show && !LIVE.follow)) { if (LP.on) lpShut(true); return; }
  const f = (v) => isFinite(v) && Math.abs(v) < 20000; if (typeof d.pid !== 'string' || ![d.x, d.y, d.w, d.h].every(f) || d.w < 5 || d.h < 5 || d.i === LP.shutId) return;
  const pid = live ? 'T' + d.pid.replace(/[^A-Za-z0-9]/g, '') : d.pid, fresh = !LP.on || LP.pid !== pid || LP.id !== d.i;
  LP.heard = now(); LP.to = { x: +d.x, y: +d.y, w: +d.w, h: +d.h }; LP.rect = Array.isArray(d.r) && d.r.length === 4 && d.r.every(f) && d.r[2] > d.r[0] && d.r[3] > d.r[1] ? d.r.map(Number) : null;
  if (!LP.on) { LP.bare = !!(S.present || S.show); LP.box = { x: 0, y: 0, w: 300, h: 240 }; LP.q = 1; lpMake(true); const x = LP.el.querySelector('.lpx'); x.onclick = () => { LP.shutId = LP.id; lpShut(); }; for (const t of ['pointerdown', 'pointerup', 'click']) LP.el.addEventListener(t, (e) => e.stopPropagation()); if (LP.bare) LP.el.style.pointerEvents = 'none'; }
  LP.pid = pid; LP.id = d.i; if (fresh) { LP.x = LP.to.x; LP.y = LP.to.y; LP.vw = LP.to.w; LP.vh = LP.to.h; LP.jump = true; }
  LP.far = true; lpAsk();
}
/* the place comes a few times a second: the view glides there */
function lpGlide() {
  const t = LP.to; if (!t) return; const u = 0.3; let far = 0;
  for (const [k, v] of [['x', t.x], ['y', t.y], ['vw', t.w], ['vh', t.h]]) { const d = v - LP[k]; if (Math.abs(d) < 0.15) LP[k] = v; else { LP[k] += d * u; far = 1; } }
  LP.far = !!far; if (far) LP.moved = performance.now(); else if (LP.drawn && LP.drawn.rough) lpRest();
}
/* the audience screen shows the panel over the same part of the page as the presenter; another screen's own shape gets its own place */
function lpFollowBox(a, k) {
  const b = LP.box, r = LP.rect;
  if (LP.bare) { b.w = (r[2] - r[0]) * k; b.h = b.w * LP.vh / LP.vw; const R = lpRoom(); const m = Math.min(1, R.w / b.w, R.h / b.h); b.w = Math.round(b.w * m); b.h = Math.round(b.h * m); b.x = Math.round(clamp(S.tx + r[0] * k, R.x, Math.max(R.x, R.x + R.w - b.w))); b.y = Math.round(clamp(S.ty + (r[1] + a.dy) * k, R.y, Math.max(R.y, R.y + R.h - b.h))); }
  else { const R = lpRoom(), w = Math.round(R.phone ? R.w : Math.min(460, R.w * 0.46)), h = Math.round(Math.min(R.h * 0.5, w * LP.vh / LP.vw)) + LP_BAR; if (b.w !== w || Math.abs(b.h - h) > 1 || LP.jump) { b.w = w; b.h = h; LP.q = (w - 4) / LP.vw; lpDodge(a, LP.jump); LP.jump = false; lpFit(b); } }
  LP.q = (b.w - 4) / LP.vw; if (!LP.bare) lpDodge(a);
}

