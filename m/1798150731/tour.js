/* BURIN part: tour (loaded when first used) */
/* ---------- where things are, for somebody new (task 5.4, owner 23 Dec 2026; switch "tour") ----------
   The app has many buttons. Showing them all at once teaches nothing, so:
   1. on the first open on this device, five places (four for a participant), each tried for real on the page itself: a ring round
      the button and a small card beside it. Under a minute; "ข้าม" on every card. Closed halfway without skipping it is offered
      once more, from where it stopped, and never after that
   2. later, one thing at a time and only at the moment it is of use (TR_TIPS): each once, days apart (TR_GAP)
   3. again whenever wanted: ช่วยเหลือ in the settings, and the command search
   Never while the hand is down, in a live room, during homework, over a sheet that asks something, on an audience screen, or while
   others see this one. Only a device whose first notebook was made here gets 1 and 2 by itself (tp-tr); nobody is asked twice.
   Nothing is blocked: the ring and the card let everything beside them be used as always */
const TR = { wn: false, seenAt: null, on: false, i: 0, L: [], el: null, ring: null, tm: 0, ok: false, n0: 0, pid: '', tip: null, at: 0, by: false };
const trGet = () => { try { return JSON.parse(store_ls.get('tp-tr') || 'null') || null; } catch (e) { return null; } };
const trPut = (o) => store_ls.set('tp-tr', JSON.stringify(Object.assign(trGet() || { seen: {} }, o)));
const trVis = (e) => !!e && !e.hidden && e.getClientRects().length > 0 && e.getBoundingClientRect().width > 4;
/* the button itself, or the one it went into when the bar is narrow */
const trBtn = (id) => { const b = $(id); return trVis(b) && !b.classList.contains('ovf') ? b : trVis($('#bMore')) ? $('#bMore') : null; };
const trMore = (id) => trBtn(id) === $('#bMore');
/* the list of the button "more", on a narrow screen */
const trList2 = () => trOpen('#tabMenu') && trVis($('#bMore'));
function trShut() { grpClose(); $('#tabMenu').hidden = true; }
const trMine = () => S.mine.length;
const trOpen = (...ids) => ids.some((x) => trVis($(x)));

const TR_STEPS = {
  write: { t: 'เขียนได้ทั้งหน้า', s: 'ลองเขียนอะไรก็ได้ บนหน้ากระดาษ ด้วยปากกาหรือนิ้ว', at: () => $('#toolRow .tool[data-tool="pen"]'), begin: () => { if (S.tool !== 'pen') setTool('pen'); TR.n0 = trMine(); }, done: () => trMine() > TR.n0, go: true },
  erase: { t: 'ลบโดยไม่ต้องเปลี่ยนเครื่องมือ', s: 'ถูไปมาบนเส้นที่เขียน สี่ห้ารอบ เส้นนั้นจะหายไป หรือแตะยางลบแล้วลบก็ได้', at: () => $('#toolRow .tool[data-tool="eraser"]'), when: () => S.scribble && trMine() > 0, begin: () => { TR.n0 = trMine(); }, done: () => { const n = trMine(); if (n > TR.n0) TR.n0 = n; return n < TR.n0; }, go: true, same: true },
  pages: { t: 'หน้าในสมุด', s: 'แตะปุ่มนี้ เพื่อดูทุกหน้า เพิ่มหน้า และย้ายหน้า', at: () => $('#bPages'), done: () => trOpen('#pages') || S.pid !== TR.pid, begin: () => { TR.pid = S.pid; }, end: () => { if (trOpen('#pages')) $('#bPages').click(); } },
  insert: { t: 'แทรกสิ่งต่าง ๆ ลงหน้า', s: 'รูป PDF แบบจำลองที่เคลื่อนที่ได้ และแม่แบบหน้า อยู่ในปุ่มนี้ ลองแตะดู', more: 'รูป PDF แบบจำลองที่เคลื่อนที่ได้ และแม่แบบหน้า อยู่ที่ แทรก ในปุ่มนี้ ลองแตะดู', id: '#bInsert', done: () => trOpen('#insSheet') || trList2(), end: () => { $('#insSheet').hidden = true; trShut(); } },
  make: { t: 'ต่อยอดจากสิ่งที่เขียน', s: 'แปลงลายมือเป็นตัวพิมพ์ สร้างโจทย์จากหน้านี้ และหยิบโจทย์มาวาง อยู่ในปุ่มนี้', more: 'แปลงลายมือเป็นตัวพิมพ์ และสร้างโจทย์จากหน้านี้ อยู่ที่ ต่อยอดจากหน้า ในปุ่มนี้', id: '#gMake', done: () => TGRP.open === 'gMake' || trList2(), end: trShut },
  teach: { t: 'สอนและนำเสนอ', s: 'เปิดห้องเรียนสด ต่อจอทีวี และดูชุดโจทย์กับการบ้าน อยู่ในปุ่มนี้', more: 'เปิดห้องเรียนสด ต่อจอทีวี และดูการบ้าน อยู่ที่ สอนและนำเสนอ ในปุ่มนี้', id: '#gTeach', done: () => TGRP.open === 'gTeach' || trList2(), end: trShut },
  room: { t: 'ห้องเรียน', s: 'เข้าห้องด้วยรหัสหรือ QR และดูงานที่ต้องส่ง อยู่ในปุ่มนี้', id: '#gTeach', done: () => TGRP.open === 'gTeach' || trList2(), end: trShut }
};
/* one at a time, when it is of use: [id, the moment, the button, the words] */
const TR_TIPS = [
  ['anim', () => trVis($('#selbar')) && trVis($('#sAnim')), () => $('#sAnim'), 'ทำให้ภาพที่วาดเคลื่อนไหว', 'แตะ เคลื่อนที่ได้ แล้วเลือกว่าอยากให้ภาพทำอะไร'],
  ['solve', () => trVis($('#selbar')) && trVis($('#sSolve')) && !!(trGet().seen || {}).anim, () => $('#sSolve'), 'แก้สมการพร้อมวิธีทำ', 'เลือกสมการที่เขียน แล้วแตะปุ่มนี้'],
  ['find', () => (trGet().days || 0) >= 2, () => $('#bMenu'), 'หาปุ่มไม่เจอ พิมพ์ถามได้', 'แตะปุ่มนี้ แล้วพิมพ์ชื่อสิ่งที่อยากทำ ในช่องค้นหา'],
  ['export', () => ((S.nb && S.nb.pages) || []).length >= 3 && !(S.nb && S.nb.sample) && (trGet().days || 0) >= 2, () => trBtn('#bExport'), 'ส่งสมุดให้คนอื่น', 'บันทึกเป็น PDF รูปภาพ หรือ PowerPoint ได้จากปุ่มนี้']
];

/* may anything be shown now. mine: a sheet the tour itself asked for is open */
function trFree(mine) {
  if (S.present || S.show || S.clean || document.hidden || !S.nb || !S.page || !S.pid || S.watchers > 0 || SHD.shown) return false;
  if ((LIVE.role && LIVE.ch) || editing || trOpen('#hwStudent', '#palTalk', '#laBar')) return false;
  return !!mine || !(keysTop() || keysCover() || trOpen('#menu'));
}
function trStyle() {
  if ($('#trCss')) return; const s = document.createElement('style'); s.id = 'trCss';
  s.textContent = '#trCard{position:fixed;z-index:42;box-sizing:border-box;width:min(336px,calc(100 * var(--vw, 1vw) - 24px));padding:14px 16px;border-radius:16px;background:var(--surface);color:var(--fg);border:1px solid var(--line);box-shadow:var(--shadow);transition:opacity .15s}#trCard[hidden],#trRing[hidden]{display:none}#trCard b{display:block;font-size:17px;line-height:1.4}#trCard p{margin:4px 0 0;font-size:16px;line-height:1.55}#trCard .nw{white-space:nowrap}#trCard .trb{display:flex;align-items:center;gap:8px;margin-top:10px}#trCard .trn{margin-right:auto;font-size:14px;color:var(--muted);white-space:nowrap}#trCard .btn{min-height:44px}#trCard.hush,#trRing.hush{opacity:0;pointer-events:none}'
    + '#trRing{position:fixed;z-index:42;pointer-events:none;box-sizing:border-box;border:3px solid var(--accent);border-radius:16px;box-shadow:0 0 0 5px rgba(47,75,184,.22);animation:trp 1.6s ease-in-out infinite}@keyframes trp{50%{box-shadow:0 0 0 10px rgba(47,75,184,.1)}}@media (prefers-reduced-motion:reduce){#trRing{animation:none}}';
  document.head.appendChild(s);
}
/* Thai breaks only at the spaces written here */
function trWords(el, t) { el.textContent = ''; if (UI_LANG !== 'th') { el.textContent = t; return; } t.split(' ').forEach((w, i) => { if (i) el.append(' '); const q = document.createElement('span'); q.className = 'nw'; q.textContent = w; el.append(q); }); }
function trShow(o) {
  trStyle(); trHide();
  const c = document.createElement('div'); c.id = 'trCard'; c.className = 'no-ink'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', o.t);
  const b = document.createElement('b'), p = document.createElement('p'), r = document.createElement('div'); r.className = 'trb'; trWords(b, o.t); trWords(p, o.s); c.append(b, p, r);
  const n = document.createElement('span'); n.className = 'trn'; n.textContent = o.n || ''; r.append(n);
  for (const [w, f, solid, id] of o.acts) { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn' + (solid ? ' solid' : ''); x.id = id; x.textContent = w; x.onclick = f; r.append(x); }
  const g = document.createElement('div'); g.id = 'trRing'; g.setAttribute('aria-hidden', 'true'); document.body.append(g, c); TR.el = c; TR.ring = g; TR.at = Date.now(); trPlace(o.at);
}
function trHide() { if (TR.el) TR.el.remove(); if (TR.ring) TR.ring.remove(); TR.el = TR.ring = null; }
/* beside its button, over nothing that is being looked at: the button, an open list, the bar of what is selected */
function trPlace(at) {
  const c = TR.el, g = TR.ring; if (!c) return; const t = at && at(), a = t && trVis(t) ? t.getBoundingClientRect() : null, vw = innerWidth, vh = innerHeight, w = c.offsetWidth, h = c.offsetHeight;
  g.hidden = !a; if (a) { const q = [a.left - 5, a.top - 5, a.width + 10, a.height + 10].map((x) => Math.round(x) + 'px'); [g.style.left, g.style.top, g.style.width, g.style.height] = q; }
  const no = [a].concat([...document.querySelectorAll('.pop:not([hidden]),.tgpop:not([hidden]),#tabMenu:not([hidden]),#selbar:not([hidden]),#pages:not([hidden]),.sheet:not([hidden]) .panel')].filter(trVis).map((e) => e.getBoundingClientRect())).filter(Boolean);
  /* near what is looked at: the list that is open, or the button. The tools may be covered unless one of them is the button */
  const pop = [...document.querySelectorAll('.tgpop:not([hidden]),#tabMenu:not([hidden]),#pages:not([hidden])')].find(trVis), dk = $('#dock').getBoundingClientRect(), tool = !!t && $('#dock').contains(t); if (tool) no.push(dk);
  const cx = a ? a.left + a.width / 2 - w / 2 : vw - w - 12, L = a ? [[cx, a.bottom + 14], [cx, a.top - h - 14], [a.right + 14, a.top], [a.left - w - 14, a.top]] : []; if (pop) { const q = pop.getBoundingClientRect(); L.unshift([q.left - w - 12, q.top], [q.right + 12, q.top], [q.left + q.width / 2 - w / 2, q.bottom + 12]); } if (tool) L.push([cx, dk.bottom + 8]); L.push([vw - w - 12, vh - h - 84], [12, vh - h - 84], [(vw - w) / 2, vh - h - 12], [vw - w - 12, 120]);
  let best = null; L.forEach(([x, y], i) => { x = Math.max(12, Math.min(vw - w - 12, x)); y = Math.max(12, Math.min(vh - h - 12, y)); let s = i * 40; /* far from it counts */ const f = pop ? pop.getBoundingClientRect() : a; if (f) s += Math.hypot(Math.max(0, f.left - x - w, x - f.right), Math.max(0, f.top - y - h, y - f.bottom)); no.forEach((r, k) => { const ox = Math.min(x + w, r.right) - Math.max(x, r.left), oy = Math.min(y + h, r.bottom) - Math.max(y, r.top); if (ox > 0 && oy > 0) s += ox * oy * (k ? 1 : 6); }); if (!best || s < best[0]) best = [s, x, y]; });
  c.style.left = Math.round(best[1]) + 'px'; c.style.top = Math.round(best[2]) + 'px';
}

/* ---------- the first look round ---------- */
function trList() { const L = (isStudentSide() ? ['write', 'erase', 'pages', 'insert', 'room'] : ['write', 'erase', 'pages', 'insert', 'make', 'teach']).filter((k) => { const s = TR_STEPS[k]; return k === 'erase' ? S.scribble : !!(s.id ? trBtn(s.id) : trVis(s.at())); }); return L; }
/* the whole of it. by: asked for by hand */
function trStart(by) {
  if (TR.on) return; closeSheets(); $('#menu').hidden = true; if (!trFree(false)) { if (by) toast('เปิดสมุดก่อน แล้วแตะ แนะนำปุ่ม อีกครั้ง', 3000); return; }
  trTipOff(); const o = trGet() || {}; TR.on = true; TR.by = !!by; TR.L = trList(); TR.i = by ? 0 : Math.max(0, Math.min(TR.L.length - 1, o.i || 0)); if (!by) trPut({ n: (o.n || 0) + 1 }); uz('tour'); trStep();
}
function trStep() {
  const k = TR.L[TR.i], s = TR_STEPS[k]; if (!s) { trEnd(true); return; } if (s.when && !s.when()) { TR.i++; trStep(); return; }
  if (!TR.by) trPut({ i: TR.i }); TR.ok = false; if (s.begin) s.begin();
  const nums = TR.L.filter((x) => !TR_STEPS[x].same), at = TR.L.slice(0, TR.i + 1).filter((x) => !TR_STEPS[x].same).length, last = TR.i === TR.L.length - 1;
  TR.seenAt = null;
  TR.cur = { t: s.t, s: s.more && trMore(s.id) ? s.more : s.s, at: s.at || (() => trBtn(s.id)), n: at + ' / ' + nums.length, acts: (last && !TR.wn ? [] : [['ข้าม', () => trEnd(false), false, 'trSkip']]).concat([[last ? 'เสร็จแล้ว' : 'ถัดไป', trNext, true, 'trNext']]) };
  trShow(TR.cur); clearTimeout(TR.tm); trTick();
}
function trNext() { const s = TR_STEPS[TR.L[TR.i]]; clearTimeout(TR.adv); TR.adv = 0; if (s && s.end) s.end(); TR.i++; trStep(); }
/* follows the page: hidden while the hand is down or something else has the screen, and on by itself once a thing on the page was done */
function trTick() {
  clearTimeout(TR.tm); if (!TR.on) return; const s = TR_STEPS[TR.L[TR.i]]; if (!s || !TR.el) return;
  if ((LIVE.role && LIVE.ch) || S.clean) { trEnd(null); return; }
  if (!TR.ok && !P.size && s.done()) { TR.ok = true; const n = TR.el.querySelector('.trn'); n.textContent = 'ทำได้แล้ว'; if (s.go) TR.adv = setTimeout(() => { if (TR.on && TR.ok) trNext(); }, 900); }
  /* a way through sheets (what is new): the card stays over them, and its button is scrolled into sight */
  if (TR.wn) { const a = TR.cur.at(); if (a && a !== TR.seenAt) { TR.seenAt = a; a.scrollIntoView({ block: 'nearest' }); } }
  const hush = P.size > 0 || PF.on || !trFree(TR.ok || !!(s.inside && s.inside())); TR.el.classList.toggle('hush', hush); TR.ring.classList.toggle('hush', hush || (TR.ok && !s.go)); if (!hush) trPlace(TR.cur.at);
  TR.tm = setTimeout(trTick, 160);
}
/* over: to the end, skipped (both for good), or broken off by something else (null: may come once more) */
function trEnd(all) {
  const was = TR.on; TR.on = false; clearTimeout(TR.tm); clearTimeout(TR.adv); trHide(); if (!was) return;
  const wn = TR.wn; TR.wn = false; if (wn) return; /* the way through what is new says nothing at its end */
  if (all !== null && trGet()) trPut({ st: 'done', day: trDay() });
  if (all !== null) toast(all ? 'พร้อมใช้แล้ว ดูอีกครั้งได้ที่เมนู หัวข้อ ช่วยเหลือ' : 'ดูทีหลังได้ที่เมนู หัวข้อ ช่วยเหลือ', 4200);
}

/* ---------- the way through what is new (m/whatsnew.js) ----------
   each step is data: go is a chain of selectors from the button on the screen to the thing itself. The ring is on the
   last of them that shows, so it follows the person in. done: what appears when the thing was really tried */
function trAt(go) { for (let i = go.length - 1; i >= 0; i--) { const e = $(go[i]); if (trVis(e) && !e.classList.contains('ovf')) return e; } return trVis($('#bMore')) ? $('#bMore') : null; }
/* what the step opened is closed again before the next one */
function trAway() {
  for (const x of ['#bInsClose', '#liveClose', '#dkClose', '#mmClose', '#rlClose', '#bTplX', '#zoPanel .zohd .btn']) { const b = $(x); if (trVis(b)) b.click(); }
  trShut(); if (trOpen('#pages')) $('#bPages').click(); $('#popShape').hidden = true; closeSheets(); $('#menu').hidden = true;
}
function trGuide(list) {
  if (TR.on) return; trTipOff(); TR.L = list.map((o, i) => {
    const k = 'wn' + i; TR_STEPS[k] = { t: o.t, s: o.s, at: () => trAt(o.go), done: () => (o.done ? trOpen(o.done) : o.go.length > 1 && trVis($(o.go[o.go.length - 1]))), inside: () => o.go.slice(1).some((x) => trVis($(x))), end: trAway };
    return k;
  });
  TR.i = 0; TR.on = true; TR.by = true; TR.wn = true; trStep();
}
/* the new things of an update join the tips: each once, at the moment its button is there */
function trAddTips(list) {
  const moment = { empty: () => !S.mine.length && !((S.page && S.page.items) || []).length, pages3: () => ((S.nb && S.nb.pages) || []).length >= 3, words: () => !!S.sel && movText() && movWords() };
  for (const o of list) if (!TR_TIPS.some((x) => x[0] === o.id)) TR_TIPS.push([o.id, () => trVis($(o.at)) && (!o.when || moment[o.when]()), () => $(o.at), o.t, o.s]);
}

/* ---------- one thing at a time, later ---------- */
const trDay = () => { const d = new Date(now()); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const TR_GAP = 3 * 864e5;
function trTipOff() { if (!TR.tip) return; TR.tip = null; clearTimeout(TR.tm); trHide(); }
function trTip() {
  const o = trGet(); if (!o || o.st !== 'done' || TR.on || TR.tip || now() - (+o.tip || 0) < TR_GAP || P.size || PF.on || !trFree(false) || Date.now() - (S.penUpAt ? S.penUpAt : 0) < 600) return;
  const seen = o.seen || {}, T = TR_TIPS.find((x) => !seen[x[0]] && x[1]() && trVis(x[2]())); if (!T) return;
  seen[T[0]] = 1; trPut({ seen, tip: now() }); TR.tip = T; const t0 = Date.now(), moment = T[1];
  trShow({ t: T[3], s: T[4], at: T[2], acts: [['เข้าใจแล้ว', trTipOff, true, 'trNext']] });
  const tick = () => { if (TR.tip !== T) return; if (P.size || PF.on || !trFree(false) || !moment() || Date.now() - t0 > 14000) { trTipOff(); return; } trPlace(T[2]); TR.tm = setTimeout(tick, 200); }; tick();
}
const trLeft = () => { const o = trGet(); return !!o && TR_TIPS.some((x) => !(o.seen || {})[x[0]]); };
/* on every open of a device that began with this: the look round when the screen is quiet, then the watch for the moments */
function trBoot() {
  const o = trGet(); if (!o) return; if (o.last !== trDay()) trPut({ last: trDay(), days: (o.days || 0) + 1 });
  let quiet = 0; const look = () => {
    const q = trGet(); if (!q) return;
    if (q.st !== 'done') { if (!TR.on) { if ((q.n || 0) >= 2) trPut({ st: 'done', day: trDay() }); else if (!TR.gave) { quiet = trFree(false) && !P.size ? quiet + 1 : 0; if (quiet >= 2) { TR.gave = true; trStart(false); } } else return; } }
    else if (trLeft()) trTip(); else return;
    setTimeout(look, 900);
  }; setTimeout(look, 900);
}

