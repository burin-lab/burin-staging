/* BURIN part: zorder (loaded when first used) */
/* ---------- the layers of a page (task 2.31, owner 19 ธ.ค. 2569): the part m/zorder.js, switched off with "zorder" in
   flags.json. A panel beside the page lists every box of the page, the top one first, with a small picture and a name.
   A row is dragged by its handle (finger, pen or mouse) to a new place in the order; a tap picks the box on the page;
   the buttons of a row put the page's ink over the box or under it, hide the box and lock it. Everything goes through
   the main file (zoSet zoField zoInkSet zoFix), so it is undone a step at a time and sent to the room the usual way.
   The panel does not cover the page: it sits at the side (at the bottom on a phone) and stays open while the page is used ---------- */
const ZOD = { el: null, drag: null };
const zoT = (th, en) => (typeof tr === 'function' ? tr(th, en) : th);
/* Thai lines break only at the spaces: every word stays whole */
function zoPh(t) { const f = document.createDocumentFragment(); String(t).split(' ').forEach((w, i) => { if (i) f.appendChild(document.createTextNode(' ')); const s = document.createElement('span'); s.className = 'zonw'; s.textContent = w; f.appendChild(s); }); return f; }
function zoStyle() {
  if (document.getElementById('zoStyle')) return;
  const s = document.createElement('style'); s.id = 'zoStyle';
  s.textContent = '#zoPanel { position: fixed; right: 12px; top: 190px; width: min(360px, calc(100 * var(--vw, 1vw) - 24px)); max-height: calc(100 * var(--vh, 1vh) - 210px); z-index: 18; background: var(--surface); color: var(--fg); border: 1px solid var(--line); border-radius: 18px; box-shadow: var(--shadow); display: flex; flex-direction: column; overflow: hidden; font-family: var(--ui); }\n'
    + '#zoPanel .zohd { display: flex; align-items: center; gap: 8px; padding: 12px 12px 8px 16px; border-bottom: 1px solid var(--line); }\n'
    + '#zoPanel .zohd h2 { margin: 0; font-size: 17px; flex: 1; }\n#zoPanel .zohd .btn { min-height: 40px; }\n'
    + '#zoPanel .zonote { margin: 0; padding: 6px 16px 8px; font-size: 13px; color: var(--muted); line-height: 1.5; }\n'
    + '#zoPanel .zonw { white-space: nowrap; }\n'
    + '#zoPanel .zolist { overflow-y: auto; padding: 4px 8px 8px; overscroll-behavior: contain; position: relative; }\n'
    + '#zoPanel .zorow { display: flex; align-items: center; gap: 6px; min-height: 52px; padding: 2px 4px; border-radius: 12px; background: var(--surface); position: relative; touch-action: pan-y; cursor: pointer; }\n'
    + '#zoPanel .zorow + .zorow { margin-top: 2px; }\n#zoPanel .zorow.on { background: var(--accent-soft, rgba(47,75,184,0.12)); box-shadow: inset 0 0 0 2px var(--accent); }\n'
    + '#zoPanel .zorow.hid .zothumb, #zoPanel .zorow.hid .zoname { opacity: 0.45; }\n'
    + '#zoPanel .zorow.drag { z-index: 2; box-shadow: var(--shadow); transition: none; }\n#zoPanel .zorow.shift { transition: transform 0.12s ease; }\n'
    + '#zoPanel .zogrip { flex: 0 0 auto; width: 36px; height: 44px; border: 0; background: none; color: var(--muted); touch-action: none; cursor: grab; display: flex; align-items: center; justify-content: center; border-radius: 10px; padding: 0; }\n'
    + '#zoPanel .zogrip:focus-visible, #zoPanel .zob:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }\n'
    + '#zoPanel .zothumb { flex: 0 0 auto; width: 46px; height: 38px; border-radius: 8px; border: 1px solid var(--line); background: #FFFFFF; overflow: hidden; display: flex; align-items: center; justify-content: center; color: #535E6C; font-size: 11px; }\n'
    + '#zoPanel .zothumb img, #zoPanel .zothumb svg { max-width: 100%; max-height: 100%; display: block; }\n'
    + '#zoPanel .zoname { flex: 1 1 auto; min-width: 0; font-size: 14px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n'
    + '#zoPanel .zoname small { display: block; color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; }\n'
    + '#zoPanel .zob { flex: 0 0 auto; width: 40px; height: 44px; border: 0; border-radius: 10px; background: none; color: var(--muted); display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; }\n'
    + '#zoPanel .zob[aria-pressed="true"] { color: var(--accent); background: var(--accent-soft, rgba(47,75,184,0.12)); }\n'
    + '#zoPanel .zob svg, #zoPanel .zogrip svg { width: 22px; height: 22px; }\n'
    + '#zoPanel .zoink-row { display: flex; align-items: center; gap: 10px; margin: 6px 4px 2px; padding: 8px 10px; border-radius: 12px; border: 1px dashed var(--line); font-size: 13px; color: var(--muted); line-height: 1.5; }\n'
    + '#zoPanel .zoink-row svg { flex: 0 0 auto; width: 24px; height: 24px; color: var(--fg); }\n'
    + '#zoPanel .zoempty { padding: 14px 10px; font-size: 14px; color: var(--muted); }\n'
    + '@media (max-width: 600px) { #zoPanel { left: 8px; right: 8px; width: auto; top: auto; bottom: 8px; max-height: calc(46 * var(--vh, 1vh)); } }\n'
    + '@media (max-height: 500px) { #zoPanel { top: 56px; max-height: calc(100 * var(--vh, 1vh) - 70px); } }';
  document.head.appendChild(s);
}
const ZO_IC = {
  grip: '<svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="8" cy="6" r="1.6" fill="currentColor"/><circle cx="14" cy="6" r="1.6" fill="currentColor"/><circle cx="8" cy="11" r="1.6" fill="currentColor"/><circle cx="14" cy="11" r="1.6" fill="currentColor"/><circle cx="8" cy="16" r="1.6" fill="currentColor"/><circle cx="14" cy="16" r="1.6" fill="currentColor"/></svg>',
  ink: '<svg viewBox="0 0 22 22" aria-hidden="true"><rect x="3" y="7" width="12" height="11" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 13c2-4 4 1 6-3s3 0 6-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  eye: '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M2.5 11s3-6 8.5-6 8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="11" cy="11" r="2.6" fill="currentColor"/></svg>',
  eyeOff: '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M2.5 11s3-6 8.5-6 8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 18L18 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 22 22" aria-hidden="true"><rect x="5" y="10" width="12" height="8.5" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7.5 10V7.5a3.5 3.5 0 0 1 7 0V10" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  open: '<svg viewBox="0 0 22 22" aria-hidden="true"><rect x="5" y="10" width="12" height="8.5" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7.5 10V7.5a3.5 3.5 0 0 1 6.6-1.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  pen: '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M3 16c2.5-1 3.5-9 6-9 1.6 0 .4 6 2.4 6 1.8 0 2.4-4 4.1-4 1.2 0 1 3 2.5 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
/* what a box is called in the list */
function zoKind(it) {
  if (it.ex || it.qref) return zoT('โจทย์', 'Question');
  if (it.diary) return zoT('คำตอบของสมุด', 'Notebook reply');
  switch (it.type) {
    case 'img': return it.bd ? zoT('ภาพกระดาน', 'Board photo') : zoT('รูป', 'Picture');
    case 'svg': return it.story ? zoT('สตอรี่บอร์ด', 'Storyboard') : it.proto ? zoT('ต้นแบบโปรแกรม', 'Program prototype') : it.vec3 ? zoT('รูปเวกเตอร์', 'Vector figure') : zoT('รูปวาด', 'Drawing');
    case 'graph': return zoT('กราฟ', 'Graph');
    case 'video': return zoT('วิดีโอ', 'Video');
    case 'sim': return zoT('แบบจำลอง', 'Model');
    case 'scene': return it.spec && it.spec.animal ? zoT('สัตว์', 'Animal') : zoT('แบบจำลอง', 'Model');
    case 'lab': return zoT('ห้องทดลอง', 'Lab');
    default: return zoT('ข้อความ', 'Text');
  }
}
function zoWords(it) {
  let t = '';
  if (!it.type || it.type === 'text') t = String(it.md || '');
  else if (it.cap && typeof it.cap === 'object' && it.cap.t) t = String(it.cap.t); else if (typeof it.cap === 'string') t = it.cap;
  else if (it.alt) t = String(it.alt);
  t = t.replace(/\$+[^$]*\$+/g, ' สมการ ').replace(/[#*_`>|\\{}[\]]/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > 60 ? t.slice(0, 60) : t;
}
function zoThumb(it) {
  const b = document.createElement('span'); b.className = 'zothumb'; b.setAttribute('aria-hidden', 'true');
  if (it.type === 'img') {
    const im = document.createElement('img'); im.alt = ''; im.draggable = false;
    const on = itemsEl.querySelector('[data-id="' + it.id + '"] img'), src = on && (on.currentSrc || on.getAttribute('src'));
    if (src) im.src = src; else if (typeof okAsset === 'function' && okAsset(it.asset)) setAssetSrc(im, it.asset); else if (typeof okRemote === 'function' && okRemote(it.url)) im.src = it.url;
    b.appendChild(im);
  } else if (it.type === 'svg' && !it.vec3 && it.svg) {
    const svg = typeof cleanSvg === 'function' ? cleanSvg(it.svg) : '';
    if (svg) { b.innerHTML = svg; const s = b.querySelector('svg'); if (s) { s.removeAttribute('width'); s.removeAttribute('height'); s.setAttribute('preserveAspectRatio', 'xMidYMid meet'); } } else b.innerHTML = ZO_IC.pen;
  } else if (!it.type || it.type === 'text') b.textContent = zoT('ก ข', 'Aa');
  else b.innerHTML = ZO_IC.pen;
  return b;
}
function zoPanel() {
  if (ZOD.el && document.body.contains(ZOD.el)) return ZOD.el;
  zoStyle();
  const p = document.createElement('div'); p.id = 'zoPanel'; p.className = 'no-ink'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', zoT('เลเยอร์ของหน้านี้', 'Layers of this page'));
  const hd = document.createElement('div'); hd.className = 'zohd';
  const h = document.createElement('h2'); h.textContent = zoT('เลเยอร์ของหน้านี้', 'Layers of this page');
  const x = document.createElement('button'); x.type = 'button'; x.className = 'btn'; x.id = 'bZoClose'; x.textContent = zoT('ปิด', 'Close'); x.onclick = () => zoClose();
  hd.append(h, x);
  const note = document.createElement('p'); note.className = 'zonote'; note.appendChild(zoPh(zoT('กล่องบนสุดอยู่บนสุดของหน้า ลากที่จับเพื่อเปลี่ยนลำดับ แตะชื่อเพื่อเลือกบนหน้า', 'The top box is in front. Drag a handle to change the order, tap a name to pick the box')));
  const list = document.createElement('div'); list.className = 'zolist'; list.setAttribute('role', 'list');
  p.append(hd, note, list);
  /* nothing done on the panel reaches the page under it */
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'wheel']) p.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  p.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); zoClose(); } });
  list.addEventListener('click', zoClick);
  list.addEventListener('pointerdown', zoGripDown);
  list.addEventListener('keydown', zoGripKey);
  document.body.appendChild(p); ZOD.el = p;
  return p;
}
/* the boxes in the list, the top one first */
function zoList() { return ((S.page && S.page.items) || []).filter(zoMine).slice().reverse(); }
function zoBtn(cls, on, label, icon) { const b = document.createElement('button'); b.type = 'button'; b.className = 'zob ' + cls; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', label); b.title = label; b.innerHTML = icon; return b; }
function zoRow(it) {
  const r = document.createElement('div'); r.className = 'zorow' + (it.zhide ? ' hid' : ''); r.dataset.id = it.id; r.setAttribute('role', 'listitem');
  const g = document.createElement('button'); g.type = 'button'; g.className = 'zogrip'; g.innerHTML = ZO_IC.grip; g.setAttribute('aria-label', zoT('ลากเพื่อเปลี่ยนลำดับ หรือกดลูกศรขึ้นลง', 'Drag to change the order, or press the up and down keys'));
  const nm = document.createElement('span'); nm.className = 'zoname'; nm.textContent = zoKind(it);
  const w = zoWords(it); if (w && w !== nm.textContent) { const sm = document.createElement('small'); sm.textContent = w; nm.appendChild(sm); }
  const up = zoInkUp(it), pic = it.type === 'img';
  const ink = zoBtn('zoink', up, up ? zoT(pic ? 'ลายมืออยู่บนรูปนี้ แตะเพื่อให้รูปบังลายมือ' : 'ลายมืออยู่บนกล่องนี้ แตะเพื่อให้กล่องบังลายมือ', 'The ink is over this box. Tap to put the box over the ink') : zoT(pic ? 'รูปนี้บังลายมือ แตะเพื่อให้ลายมืออยู่บน' : 'กล่องนี้บังลายมือ แตะเพื่อให้ลายมืออยู่บน', 'This box covers the ink. Tap to put the ink over it'), ZO_IC.ink);
  const eye = zoBtn('zoeye', !it.zhide, it.zhide ? zoT('ซ่อนอยู่ แตะเพื่อแสดง', 'Hidden. Tap to show') : zoT('แสดงอยู่ แตะเพื่อซ่อน', 'Shown. Tap to hide'), it.zhide ? ZO_IC.eyeOff : ZO_IC.eye);
  const lk = zoBtn('zolock', !!it.zlock, it.zlock ? zoT('ล็อกอยู่ แตะเพื่อปลดล็อก', 'Locked. Tap to unlock') : zoT('ไม่ได้ล็อก แตะเพื่อล็อก', 'Not locked. Tap to lock'), it.zlock ? ZO_IC.lock : ZO_IC.open);
  r.append(g, zoThumb(it), nm, ink, eye, lk);
  return r;
}
function zoRefresh() {
  if (!ZOP.open || ZOD.drag) return;
  if (!zoOn() || S.show || S.present || !S.page) { zoClose(); return; }
  const p = zoPanel(), list = p.querySelector('.zolist'), keep = list.scrollTop;
  const its = zoList(), sig = JSON.stringify(its.map((it) => [it.id, it.zhide ? 1 : 0, it.zlock ? 1 : 0, it.zk, it.type, it.md, it.asset, it.url, it.svg ? it.svg.length : 0]));
  if (sig === ZOD.sig && list.children.length) { zoMark(); return; }
  ZOD.sig = sig; list.textContent = '';
  if (!its.length) { const e = document.createElement('div'); e.className = 'zoempty'; e.appendChild(zoPh(zoT('หน้านี้ยังไม่มีกล่อง รูป หรือกราฟ', 'This page has no boxes yet'))); list.appendChild(e); }
  for (const it of its) list.appendChild(zoRow(it));
  const ink = document.createElement('div'); ink.className = 'zoink-row'; ink.innerHTML = ZO_IC.pen;
  const t = document.createElement('span'); t.appendChild(zoPh(zoT('ลายมือบนหน้า อยู่บนรูปและอยู่ใต้กล่องอื่น เปลี่ยนทีละกล่องได้ด้วยปุ่มลายมือของแถวนั้น', 'The ink of the page is over pictures and under other boxes; change it box by box with the ink button of a row')));
  ink.appendChild(t); list.appendChild(ink);
  list.scrollTop = keep; zoMark();
}
function zoMark() {
  if (!ZOD.el) return; const ids = new Set((S.sel && S.sel.items) || []);
  for (const r of ZOD.el.querySelectorAll('.zorow')) r.classList.toggle('on', ids.has(r.dataset.id));
}
function zoOpen() {
  if (!zoOn() || S.show || S.present || !S.page) return;
  ZOP.open = true; ZOD.sig = null; zoPanel().hidden = false; zoRefresh();
  const on = ZOD.el.querySelector('.zorow.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
}
function zoClose() { ZOP.open = false; ZOD.drag = null; if (ZOD.el) { ZOD.el.hidden = true; ZOD.el.remove(); ZOD.el = null; } }
function zoClick(e) {
  if (ZOD.moved) { ZOD.moved = false; return; }
  const r = e.target.closest('.zorow'); if (!r) return; const it = findItem(r.dataset.id); if (!it) return;
  if (e.target.closest('.zogrip')) return;
  if (e.target.closest('.zoeye')) { zoField(it.id, 'zhide', !it.zhide); return; }
  if (e.target.closest('.zolock')) { zoField(it.id, 'zlock', !it.zlock); return; }
  if (e.target.closest('.zoink')) { zoInkSet([it.id], !zoInkUp(it)); return; }
  if (it.zhide) { toast(zoT('กล่องนี้ซ่อนอยู่ แตะรูปตาเพื่อแสดงก่อน', 'This box is hidden. Tap the eye to show it first'), 2200); return; }
  if (it.zlock) { toast(zoT('กล่องนี้ล็อกอยู่ แตะรูปกุญแจเพื่อปลดล็อกก่อน', 'This box is locked. Tap the lock to unlock it first'), 2200); return; }
  selectItem(it);
}
/* a new order from the list (the top first), with the box that moved */
function zoApply(ids, moved) {
  if (!S.page) return;
  const before = clone(S.page.items || []), P = ids.slice().reverse(), set = new Set(P), byId = new Map(before.map((it) => [it.id, it]));
  let k = 0; let out = before.map((it) => (set.has(it.id) ? byId.get(P[k++]) : it));
  if (out.every((it, i) => it === before[i])) return;
  out = zoFix(out, new Set([moved]));
  zoSet(out, before, zoT('เปลี่ยนลำดับแล้ว', 'Order changed'));
}
function zoGripKey(e) {
  const g = e.target.closest('.zogrip'); if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  e.preventDefault(); const id = g.closest('.zorow').dataset.id, ids = zoList().map((it) => it.id), i = ids.indexOf(id), j = i + (e.key === 'ArrowUp' ? -1 : 1);
  if (i < 0 || j < 0 || j >= ids.length) return;
  ids.splice(i, 1); ids.splice(j, 0, id); zoApply(ids, id);
  requestAnimationFrame(() => { const r = ZOD.el && ZOD.el.querySelector('.zorow[data-id="' + id + '"] .zogrip'); if (r) r.focus(); });
}
function zoGripDown(e) {
  const g = e.target.closest('.zogrip'); if (!g || (e.button != null && e.button > 0)) return;
  const row = g.closest('.zorow'), list = row.parentNode, rows = [...list.querySelectorAll('.zorow')], i = rows.indexOf(row);
  if (i < 0) return;
  e.preventDefault();
  try { g.setPointerCapture(e.pointerId); } catch (err) { /* moves come to the list anyway */ }
  const tops = rows.map((r) => r.offsetTop), h = rows.length > 1 ? tops[1] - tops[0] : row.offsetHeight + 2;
  ZOD.drag = { id: row.dataset.id, pid: e.pointerId, y0: e.clientY, i, to: i, rows, row, h, s0: list.scrollTop, list };
  row.classList.add('drag');
  const move = (ev) => {
    const d = ZOD.drag; if (!d || ev.pointerId !== d.pid) return;
    /* near the top or the bottom of the list, it scrolls by itself */
    const lb = d.list.getBoundingClientRect(); if (ev.clientY < lb.top + 24) d.list.scrollTop -= 8; else if (ev.clientY > lb.bottom - 24) d.list.scrollTop += 8;
    const dy = ev.clientY - d.y0 + (d.list.scrollTop - d.s0);
    d.row.style.transform = 'translateY(' + dy + 'px)';
    const to = Math.max(0, Math.min(d.rows.length - 1, d.i + Math.round(dy / d.h)));
    if (to !== d.to) {
      d.to = to;
      d.rows.forEach((r, k) => { if (r === d.row) return; r.classList.add('shift'); const sh = d.i < to ? (k > d.i && k <= to ? -d.h : 0) : (k < d.i && k >= to ? d.h : 0); r.style.transform = sh ? 'translateY(' + sh + 'px)' : ''; });
    }
    if (Math.abs(ev.clientY - d.y0) > 6) ZOD.moved = true;
  };
  const up = (ev) => {
    const d = ZOD.drag; if (!d || ev.pointerId !== d.pid) return;
    g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
    ZOD.drag = null;
    for (const r of d.rows) { r.style.transform = ''; r.classList.remove('shift', 'drag'); }
    setTimeout(() => { ZOD.moved = false; }, 0);
    if (ev.type === 'pointercancel' || d.to === d.i) { ZOD.sig = null; zoRefresh(); return; }
    const ids = d.rows.map((r) => r.dataset.id); ids.splice(d.i, 1); ids.splice(d.to, 0, d.id);
    ZOD.sig = null; zoApply(ids, d.id); zoRefresh();
  };
  g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
}

