/* BURIN part: liveask (loaded when first used) */
/* ---------- a live room: raise a hand, a quick question, a name at random (task 8.8; switches raisehand, quickask, pickname) ----------
   Messages. From the presenter one message, laq: the whole state, small, so a lost or repeated one does no harm:
     { q: the open question { id, k, t } or null, r: the result to show on the audience screens or null,
       p: the picked name to show there or null, d: [[device, n]] hands the presenter lowered }
   sent when something changes, again to those who join late, and a few times while a question is open.
   From a participant the event ans, which is signed with the key of the device and checked by rkAnswer, so nobody answers
   or raises a hand for another: { id: 'lq:h', sid, up, n, at } and { id: 'lq:a', sid, q, v, n }. n only grows, so an old
   message sent again counts for nothing. An app before this task has no laq and drops an ans with an id it does not know.
   Every message in a room is counted once for each device in it, so a class answering at once costs n x n: the answers
   of a big class are spread over some seconds (lqSpread), and a changed mind within that time sends only the last one.
   Nothing about a participant is asked or kept here: the names are those the room already shows the presenter ---------- */
const LQ_KINDS = {
  u: { b: 'เข้าใจไหม', t: 'เข้าใจไหม', o: ['เข้าใจ', 'เข้าใจบางส่วน', 'ยังไม่เข้าใจ'] },
  t: { b: 'ถูกหรือผิด', t: 'ถูกหรือผิด', o: ['ถูก', 'ผิด'] },
  c: { b: 'ก ข ค ง', t: 'เลือกคำตอบ', o: ['ก', 'ข', 'ค', 'ง'] },
  w: { b: 'ตอบสั้น ๆ', t: 'พิมพ์คำตอบของคุณ', p: 'ตอบสั้น ๆ', o: null }
};
const LQ_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 12V6.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V5.5a1.5 1.5 0 0 1 3 0V12V8a1.5 1.5 0 0 1 3 0v6.5c0 4-2.6 6.5-6.3 6.5-2.9 0-4.5-1.3-5.8-3.6L4.3 13.2a1.5 1.5 0 0 1 2.6-1.5z"/></svg>';
const LQ = {
  code: null, role: null, n: 0,
  /* presenter */
  hands: new Map(), seen: new Map(), q: null, ans: new Map(), pk: null, showR: false, showP: false, used: false, draft: '', hold: false, drawT: 0, joinT: 0, resT: 0, resAt: 0, beat: 0, big: false,
  /* participant */
  up: null, ask: null, mine: null, told: '', bar: null, waitT: 0, sendT: {}, teachers: '',
  /* a screen */
  heard: 0, watch: 0, gone: 0
};
const lqIsTeacher = () => LIVE.role === 'teacher' && !!LIVE.ch;
const lqIsStudent = () => LIVE.role === 'student' && !S.show && !S.present;
const lqEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
/* what a person wrote: shown as it is, never translated */
const lqOwn = (tag, cls, text) => { const e = lqEl(tag, cls, text); e.setAttribute('data-notr', ''); return e; };
const lqBtn = (text, f, cls) => { const b = lqEl('button', 'btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; b.onclick = f; return b; };
const lqLoad = () => { try { const o = JSON.parse(store_ls.get('tp-lq') || 'null'); return o && typeof o === 'object' && now() - (+o.at || 0) < 2 * 3600e3 ? o : null; } catch (e) { return null; } };
function lqSave() {
  const o = lqIsTeacher() ? (LQ.q && LQ.q.open ? { t: 1, c: LQ.code, q: { id: LQ.q.id, k: LQ.q.k, t: LQ.q.t } } : null)
    : LQ.up || LQ.mine ? { c: LQ.code, h: LQ.up, a: LQ.mine } : null;
  if (o) store_ls.set('tp-lq', JSON.stringify(Object.assign(o, { at: now() }))); else store_ls.del('tp-lq');
}
const lqNum = () => (LQ.n = Math.max(Date.now(), LQ.n + 1));

/* ---------- the room opens, someone joins, the room closes ---------- */
function lqRoom(what) {
  if (what === 'peers') {
    lqDraw();
    const a = document.activeElement, sec = $('#lqSec'); return !!(a && sec && lqIsTeacher() && !$('#liveSheet').hidden && sec.contains(a) && a.tagName === 'INPUT');
  }
  if (what === 'join') { if (lqIsTeacher() && (LQ.q && LQ.q.open || LQ.showR || LQ.showP) && !LQ.joinT) LQ.joinT = setTimeout(() => { LQ.joinT = 0; lqSend(); }, 1200); return; }
  if (what === 'on') {
    const o = lqLoad(); if (LQ.code !== LIVE.code || LQ.role !== LIVE.role) lqReset();
    LQ.code = LIVE.code; LQ.role = LIVE.role; const mine = o && o.c === LQ.code && !!o.t === lqIsTeacher() ? o : null;
    if (lqIsTeacher()) {
      if (mine && mine.q && LQ_KINDS[mine.q.k] && !LQ.q && lqOn('quickask')) { LQ.q = { id: String(mine.q.id), k: mine.q.k, t: String(mine.q.t || ''), open: true, at: now() }; LQ.used = true; lqRepeat(); }
      if (LQ.q || LQ.showR || LQ.showP) lqSend();
      lqDraw();
    } else if (lqIsStudent()) {
      if (mine) { if (!LQ.up && mine.h && isFinite(mine.h.n)) LQ.up = mine.h; if (!LQ.mine && mine.a && isFinite(mine.a.n)) LQ.mine = mine.a; if (!LQ.up && mine.dn) { LQ.downN = +mine.dn; lqLater('h', lqSendHand, 600); } }
      lqSave();
      lqTellAgain(); lqPill();
    }
    return;
  }
  if (what === 'sync') { lqSync(); return; }
  if (what === 'end') { lqClearMine(); lqScreen(null); return; }
  if (what === 'off') { const t = LQ.role === 'teacher', c = LQ.code, up = LQ.up; lqReset(); store_ls.del('tp-lq');
    if (!t && up) store_ls.set('tp-lq', JSON.stringify({ c, dn: up.n + 1, at: now() })); /* left with the hand up: it is down when this device comes back */ if (t && S.room && S.watchers) S.room.emit('laq', {}).catch(() => {}); lqDraw(); lqPill(); }
}
function lqReset() {
  clearInterval(LQ.beat); clearTimeout(LQ.joinT); clearTimeout(LQ.resT); LQ.joinT = LQ.resT = LQ.beat = 0;
  LQ.hands.clear(); LQ.seen.clear(); LQ.ans.clear(); LQ.q = null; LQ.pk = null; LQ.showR = LQ.showP = LQ.used = LQ.big = false; LQ.draft = ''; LQ.teachers = '';
  lqClearMine(); lqScreen(null); lqCard(false);
}
function lqClearMine() { LQ.up = LQ.ask = LQ.mine = null; for (const k in LQ.sendT) { clearTimeout(LQ.sendT[k]); delete LQ.sendT[k]; } lqBarShow(false); if (!lqIsTeacher()) store_ls.del('tp-lq'); lqPill(); }

/* ---------- participant ---------- */
function lqCount() { try { return Object.keys(LIVE.ch.presenceState()).length; } catch (e) { return 1; } }
/* answers of a class at the same moment: at most about 400 deliveries a second (n answers to n devices), at most 12 s */
function lqSpread() { const n = lqCount(); return n < 9 ? 0 : Math.random() * Math.min(12000, n * n * 2.5); }
function lqLater(key, f, ms) { clearTimeout(LQ.sendT[key]); LQ.sendT[key] = setTimeout(() => { delete LQ.sendT[key]; if (lqIsStudent() && LIVE.ready) f(); }, ms); }
const lqSendHand = () => { const h = LQ.up || { n: LQ.downN, at: 0 }; if (h.n) liveSend('ans', LQ.up ? { id: 'lq:h', sid: LIVE.sid, up: 1, n: h.n, at: h.at } : { id: 'lq:h', sid: LIVE.sid, up: 0, n: h.n }); };
const lqSendAns = () => { const m = LQ.mine; if (m && LQ.ask && m.q === LQ.ask.id) liveSend('ans', { id: 'lq:a', sid: LIVE.sid, q: m.q, v: m.v, n: m.n }); };
/* one tap raises, one tap lowers. A hand going up and down again within a moment sends only where it ended */
function lqHand() {
  if (!lqIsStudent() || !lqOn('raisehand')) return;
  if (LQ.code !== LIVE.code) { LQ.code = LIVE.code; LQ.role = LIVE.role; }
  const n = lqNum();
  /* at: the presenter's clock as near as this device knows it, so the order is who raised first and not whose message came first */
  if (LQ.up) { LQ.up = null; LQ.downN = n; } else LQ.up = { n, at: n - (LIVE.skew || 0) };
  lqSave(); lqPill(); lqLater('h', lqSendHand, 350 + lqSpread() / 2);
}
/* the presenter came back (reopened the app, the network returned) or this device did: what still stands is said again */
function lqTellAgain() { if (LQ.up) lqLater('h', lqSendHand, 600 + lqSpread() / 2); if (LQ.mine && LQ.ask) lqLater('a', lqSendAns, 600 + lqSpread()); }
function lqSync() {
  let t = []; try { t = Object.keys(LIVE.ch.presenceState()).filter((k) => k.indexOf('teacher-') === 0).sort(); } catch (e) { t = []; }
  const was = LQ.teachers ? LQ.teachers.split(' ') : []; LQ.teachers = t.join(' ');
  if (S.show) { clearTimeout(LQ.gone); if (!t.length) LQ.gone = setTimeout(() => lqScreen(null), 30000); return; }
  if (lqIsStudent() && t.some((k) => !was.includes(k))) lqTellAgain();
}
/* the presenter's message: on a participant's device, or on a screen that only shows */
function lqHear(m, live) {
  if (!m || typeof m !== 'object') return;
  if (S.show || S.present) { lqScreen(m); return; }
  if (!live || !lqIsStudent()) return;
  if (LQ.code !== LIVE.code || LQ.role !== LIVE.role) lqRoom('on');
  if (Array.isArray(m.d) && LQ.up && m.d.some((x) => Array.isArray(x) && x[0] === LIVE.sid && +x[1] >= LQ.up.n)) { LQ.up = null; LQ.downN = 0; clearTimeout(LQ.sendT.h); delete LQ.sendT.h; lqSave(); }
  const q = lqOn('quickask') && m.q && typeof m.q.id === 'string' && LQ_KINDS[m.q.k] ? { id: m.q.id.slice(0, 40), k: m.q.k, t: String(m.q.t || '').slice(0, 160) } : null;
  if (!q) { if (LQ.ask) { LQ.ask = null; LQ.mine = null; clearTimeout(LQ.sendT.a); lqBarShow(false); lqSave(); } }
  else if (!LQ.ask || LQ.ask.id !== q.id) {
    lqBarShow(false); LQ.ask = q;
    if (LQ.mine && LQ.mine.q !== q.id) { LQ.mine = null; lqSave(); } else if (LQ.mine) lqLater('a', lqSendAns, 600 + lqSpread());
    if (!LQ.mine && LQ.told !== q.id) lqWait();
  }
  lqPill();
}
/* the question comes up once, when the pen is up and nothing else is being done; till then its button waits in the room pill */
function lqWait() {
  clearTimeout(LQ.waitT); const q = LQ.ask; if (!q) return;
  const busy = penBusy() || now() - (S.lastPen || 0) < 1500 || editing || (S.sel && ((S.sel.strokes || []).length || (S.sel.items || []).length)) || document.hidden
    || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') || [...document.querySelectorAll('.sheet')].some((s) => !s.hidden);
  if (busy) { LQ.waitT = setTimeout(() => { if (LQ.ask === q && !LQ.mine && !LQ.bar) lqWait(); }, 400); return; }
  LQ.told = q.id; lqBarShow(true);
}
function lqAsk() { if (LQ.ask) { LQ.told = LQ.ask.id; clearTimeout(LQ.waitT); lqBarShow(!LQ.bar); } }
function lqAnswer(v) {
  if (!LQ.ask) return;
  LQ.mine = { q: LQ.ask.id, v, n: lqNum() }; lqSave(); lqPill();
  lqLater('a', lqSendAns, 250 + lqSpread());
  if (LQ.bar) { [...LQ.bar.querySelectorAll('.lqo')].forEach((b, i) => b.setAttribute('aria-pressed', i === v ? 'true' : 'false')); setTimeout(() => { if (LQ.mine && LQ.mine.v === v) lqBarShow(false); }, 700); }
}
function lqBarShow(on) {
  if (LQ.bar) { const b = LQ.bar; LQ.bar = null; clearInterval(b._t); if (b.contains(document.activeElement)) document.activeElement.blur(); b.remove(); }
  if (!on || !LQ.ask || !lqIsStudent()) return;
  lqStyle(); const q = LQ.ask, K = LQ_KINDS[q.k], b = lqEl('div', 'lqbar no-ink'); b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'คำถามจากผู้นำเสนอ');
  const h = lqEl('div', 'lqh'); h.appendChild(q.t ? lqOwn('b', '', q.t) : lqEl('b', '', K.t)); h.appendChild(lqBtn('ไว้ก่อน', () => lqBarShow(false), 'lqx')); b.appendChild(h);
  const row = lqEl('div', 'lqrow'); b.appendChild(row);
  if (K.o) K.o.forEach((o, i) => { const x = lqBtn(o, () => lqAnswer(i), 'lqo'); x.setAttribute('aria-pressed', LQ.mine && LQ.mine.v === i ? 'true' : 'false'); row.appendChild(x); });
  else {
    const f = lqEl('form', 'lqform'), i = lqEl('input'); i.type = 'text'; i.maxLength = 80; i.autocomplete = 'off'; i.setAttribute('aria-label', 'คำตอบของคุณ'); i.placeholder = 'คำตอบของคุณ'; i.value = LQ.mine ? String(LQ.mine.v) : '';
    const s = lqEl('button', 'btn solid', 'ส่ง'); s.type = 'submit'; f.append(i, s); f.onsubmit = (e) => { e.preventDefault(); const v = i.value.trim().slice(0, 80); if (v) lqAnswer(v); }; row.appendChild(f);
  }
  const host = $('#laBar').parentNode; host.appendChild(b); LQ.bar = b; lqPlace(b);
  for (const t of ['pointerdown', 'pointerup', 'click']) b.addEventListener(t, (e) => e.stopPropagation());
  /* going on with writing puts it away at once; its button stays in the pill */
  b._t = setInterval(() => { if (penBusy() && !b.contains(document.activeElement)) lqBarShow(false); else lqPlace(b); }, 200);
}
/* where the last line was written is where the eyes are: the bar takes the other end of the page */
function lqPlace(b) {
  const H = b.parentNode.getBoundingClientRect(), pg = $('#page').getBoundingClientRect(), L = S.mine && S.mine[S.mine.length - 1];
  const y = L && L.p && L.p.length > 2 ? pg.top + L.p[L.p.length - 2] / 10 * pg.width / W : 0;
  const top = y > H.top + H.height / 2 && y < H.bottom; let off = 12;
  const under = top ? [$('#dock') || document.querySelector('.dock')] : [$('#livePill'), $('#laBar'), document.querySelector('.pagenav')];
  for (const e of under) if (e && e.offsetParent) { const r = e.getBoundingClientRect(); if (r.height) off = Math.max(off, (top ? r.bottom - H.top : H.bottom - r.top) + 8); }
  if (off > H.height - 160) off = 12;
  b.style.top = top ? off + 'px' : 'auto'; b.style.bottom = top ? 'auto' : off + 'px';
}
/* the two buttons in the participant's room pill, and the presenter's own small pill */
function lqPill() {
  const h = $('#lpHand'), a = $('#lpAsk'), up = !!LQ.up;
  if (h) { h.setAttribute('aria-pressed', up ? 'true' : 'false'); const w = h.querySelector('span'), t = up ? 'ยกมืออยู่' : 'ยกมือ'; if (w.dataset.t !== t) { w.dataset.t = t; w.textContent = t; } h.setAttribute('aria-label', up ? 'เอามือลง' : 'ยกมือ'); }
  if (a) { const q = lqIsStudent() && LIVE.ready ? LQ.ask : null, done = !!(q && LQ.mine); a.hidden = !q; a.classList.toggle('due', !!q && !done); $('#livePill').classList.toggle('asking', !!q && !done); const t = done ? 'แก้คำตอบ' : 'ตอบคำถาม'; if (a.dataset.t !== t) { a.dataset.t = t; a.textContent = t; } }
}

/* ---------- presenter: what comes in ---------- */
const lqPeer = (sid) => (LIVE.peers || []).find((p) => p.sid === sid);
const lqName = (p) => (p.no ? p.no + '. ' : '') + p.name;
function lqGot(d) {
  if (!lqIsTeacher() || typeof d.sid !== 'string' || !isFinite(d.n)) return;
  if (LQ.code !== LIVE.code || LQ.role !== 'teacher') lqRoom('on');
  const key = d.id + d.sid, last = LQ.seen.get(key) || 0, n = +d.n; if (n <= last || LQ.seen.size > 4000) return;
  if (d.id === 'lq:h') {
    if (!lqOn('raisehand')) return; LQ.seen.set(key, n);
    if (d.up) { const t = now(), at = isFinite(d.at) && +d.at <= t && +d.at > t - 3600e3 ? +d.at : t, was = LQ.hands.get(d.sid); LQ.hands.set(d.sid, { n, at: was ? was.at : at }); } else LQ.hands.delete(d.sid);
  } else {
    const q = LQ.q; if (!q || !q.open || d.q !== q.id) return;
    const o = LQ_KINDS[q.k].o, v = o ? (Number.isInteger(d.v) && d.v >= 0 && d.v < o.length ? d.v : null) : typeof d.v === 'string' && d.v.trim() ? d.v.trim().slice(0, 80) : null;
    if (v == null) return; LQ.seen.set(key, n); LQ.ans.set(d.sid, v); if (LQ.showR) lqResultSoon();
  }
  lqDraw();
}
/* hands of those in the room now, first raised first; one who lost the network comes back in the same place */
const lqHands = () => [...LQ.hands.entries()].map(([sid, h]) => ({ sid, n: h.n, at: h.at, p: lqPeer(sid) })).filter((x) => x.p).sort((a, b) => a.at - b.at);
function lqLower(list) { const d = list.map((h) => [h.sid, h.n]); if (!d.length) return; for (const h of list) LQ.hands.delete(h.sid); lqSend(d); lqDraw(true); }
/* ---------- presenter: what goes out ---------- */
function lqResult() {
  const q = LQ.q; if (!q) return null; const o = LQ_KINDS[q.k].o, vs = [...LQ.ans.values()], r = { k: q.k, t: q.t, n: vs.length };
  if (o) r.c = o.map((_, i) => vs.filter((v) => v === i).length);
  else { const m = new Map(); for (const v of vs) { const k = v.toLowerCase().replace(/\s+/g, ' '), e = m.get(k); if (e) e[1]++; else m.set(k, [v, 1]); } r.w = [...m.values()].sort((a, b) => b[1] - a[1]).slice(0, 12); }
  return r;
}
function lqSend(d) {
  if (!lqIsTeacher()) return; const q = LQ.q && LQ.q.open ? { id: LQ.q.id, k: LQ.q.k, t: LQ.q.t } : null;
  const m = { q, r: LQ.showR ? lqResult() : null, p: LQ.showP && LQ.pk ? { n: LQ.pk.name } : null }; if (d) m.d = d; LQ.resAt = now();
  if ((LIVE.peers || []).length + (LIVE.displays || 0) > 0) liveSend('laq', m);
  if (!d && S.room && S.watchers) S.room.emit('laq', { r: m.r, p: m.p }).catch(() => {});
}
/* the totals on the big screen follow the answers, but not one message for every answer */
function lqResultSoon() { if (LQ.resT) return; LQ.resT = setTimeout(() => { LQ.resT = 0; if (LQ.showR) lqSend(); if (LQ.big) lqScreen({ r: lqResult() }, true); }, Math.max(150, LQ.resAt + liveGap(2000, 30) - now())); }
/* the open question again now and then for a device that missed it (stops when all have answered, and after five minutes);
   and to the audience screen of this device while something is shown there, so one opened later shows it too */
function lqRepeat() {
  clearInterval(LQ.beat); let k = 0;
  LQ.beat = setInterval(() => {
    k++; const q = LQ.q && LQ.q.open, need = lqCan();
    if (q && now() - LQ.q.at < 3e5 && LQ.ans.size < need && (k === 1 || k % 4 === 0)) lqSend();
    else if ((LQ.showR || LQ.showP) && S.room && S.watchers) S.room.emit('laq', { r: LQ.showR ? lqResult() : null, p: LQ.showP && LQ.pk ? { n: LQ.pk.name } : null }).catch(() => {});
    else if (!q && !LQ.showR && !LQ.showP) { clearInterval(LQ.beat); LQ.beat = 0; }
  }, 5000);
}
const lqCan = () => (LIVE.peers || []).filter((p) => p.qa).length;
function lqAskNow(k) {
  if (!lqIsTeacher() || !lqOn('quickask')) return;
  const t = LQ.draft.trim().slice(0, 120); LQ.draft = ''; LQ.ans.clear(); LQ.q = { id: 'q' + uid(), k, t, open: true, at: now() }; LQ.showR = false; LQ.used = true;
  lqBig(false); lqSave(); lqSend(); lqRepeat(); lqCard(false);
  if (!$('#liveSheet').hidden) $('#liveSheet').hidden = true; /* back to the page; the count is in the small pill */
  lqDraw(true);
}
function lqCloseQ() { if (!LQ.q) return; LQ.q.open = false; lqSave(); lqSend(); lqDraw(true); }
/* ---------- presenter: a name at random; nobody twice until everyone was picked ---------- */
const lqPicks = () => { try { const o = JSON.parse(store_ls.get('tp-lqpick') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
const lqDone = () => { const e = lqPicks()[LIVE.code]; return e && Array.isArray(e.d) ? e.d : []; };
function lqDoneSet(d) { const o = lqPicks(); o[LIVE.code] = { d: d.slice(-600), at: now() }; const ks = Object.keys(o).sort((a, b) => o[b].at - o[a].at); for (const k of ks.slice(20)) delete o[k]; store_ls.set('tp-lqpick', JSON.stringify(o)); }
const lqClass = () => (LIVE.clsId && CLS.list.find((c) => c.id === LIVE.clsId)) || null;
/* the same person has the same id in the room and in the class list, so one round covers both */
function lqNames(src) {
  if (src === 'cls') { const c = lqClass(), here = new Set((LIVE.peers || []).map((p) => p.stu).filter(Boolean)); return ((c && c.roster) || []).map((r) => ({ id: r.sid, name: (r.no ? r.no + '. ' : '') + r.name, away: !here.has(r.sid) })); }
  return (LIVE.peers || []).map((p) => ({ id: p.stu || p.sid, name: lqName(p) }));
}
function lqPick(src) {
  const all = lqNames(src); if (!all.length) return; let done = lqDone(), left = all.filter((x) => !done.includes(x.id));
  if (!left.length) { const ids = new Set(all.map((x) => x.id)), last = done[done.length - 1]; done = done.filter((x) => !ids.has(x)); left = all.length > 1 ? all.filter((x) => x.id !== last) : all; }
  const one = left[Math.floor(Math.random() * left.length)]; lqDoneSet(done.concat([one.id])); const was = LQ.showP;
  LQ.pk = { name: one.name, away: !!one.away, src }; LQ.showP = false; LQ.used = true; if (was) lqSend(); lqBig(false); lqDraw(true);
}
function lqShow(what, on) { LQ['show' + what] = on; if (on) LQ['show' + (what === 'R' ? 'P' : 'R')] = false; lqSend(); if (on && !LQ.beat) lqRepeat(); lqDraw(true); }
/* no audience screen (the device itself is mirrored to the TV): the same view over this screen, until it is closed */
function lqBig(what) { LQ.big = what === 'R'; lqScreen(what === 'R' ? { r: lqResult() } : what === 'P' ? { p: { n: LQ.pk.name } } : null, true); if (what) lqCard(false); }

/* ---------- presenter: the section in the room panel and in the card over the page ---------- */
function lqPanel(box) { lqStyle(); if (LQ.code !== LIVE.code || LQ.role !== 'teacher') lqRoom('on'); lqFill(box); }
function lqFill(box) {
  box.textContent = ''; if (!lqIsTeacher()) return;
  if (!box._lq) { box._lq = 1; box.addEventListener('pointerdown', () => { LQ.hold = true; }); }
  if (!LQ.free) { LQ.free = () => setTimeout(() => { LQ.hold = false; }, 300); window.addEventListener('pointerup', LQ.free, true); window.addEventListener('pointercancel', LQ.free, true); }
  const screens = !!(S.watchers || LIVE.displays), add = (...a) => { for (const x of a) box.appendChild(x); }, row = (...a) => { const r = lqEl('div', 'lqrow'); for (const x of a) if (x) r.appendChild(x); return r; };
  const toScreen = (what) => (screens ? lqBtn(LQ['show' + what] ? 'เอาออกจากจอผู้ชม' : 'แสดงบนจอผู้ชม', () => lqShow(what, !LQ['show' + what])) : lqBtn('แสดงตัวใหญ่บนจอนี้', () => { if (!$('#liveSheet').hidden) $('#liveSheet').hidden = true; lqBig(what); }));
  const hands = lqOn('raisehand') ? lqHands() : [];
  if (hands.length) {
    const h = lqEl('div', 'lqhd'); h.append(lqEl('h3', '', 'ยกมือ ' + hands.length + ' คน'), hands.length > 1 ? lqBtn('เอามือลงทุกคน', () => lqLower(lqHands())) : ''); add(h);
    const l = lqEl('ol', 'lqhands'); hands.forEach((x) => { const li = lqEl('li'), b = lqBtn('เอามือลง', () => lqLower([x])); li.append(lqOwn('span', '', lqName(x.p)), b); l.appendChild(li); }); add(l);
  }
  if (lqOn('quickask')) {
    const q = LQ.q, can = lqCan(), all = (LIVE.peers || []).length;
    add(lqEl('h3', '', 'ถามด่วน'));
    if (q) {
      const r = lqResult(), K = LQ_KINDS[q.k], c = lqEl('div', 'lqres'); c.append(q.t ? lqOwn('b', '', q.t) : lqEl('b', '', K.p || K.t), lqEl('span', 'lqn', (q.open ? 'ตอบแล้ว ' : 'ปิดคำถามแล้ว ตอบ ') + r.n + ' จาก ' + Math.max(can, r.n) + ' คน')); lqBars(c, r); add(c);
      add(row(r.n ? toScreen('R') : null, q.open ? lqBtn('ปิดคำถาม', lqCloseQ) : null));
    }
    const i = lqEl('input', 'lqt'); i.type = 'text'; i.id = box.id + 'T'; i.maxLength = 120; i.autocomplete = 'off'; i.placeholder = 'พิมพ์คำถาม ไม่ใส่ก็ได้'; i.setAttribute('aria-label', 'คำถาม'); i.value = LQ.draft;
    i.oninput = () => { LQ.draft = i.value; }; i.onblur = () => setTimeout(() => lqDraw(), 500);
    add(i, row(...Object.keys(LQ_KINDS).map((k) => { const b = lqBtn(LQ_KINDS[k].b, () => lqAskNow(k)); b.dataset.k = k; return b; })));
    if (all > can) add(lqEl('p', 'lqnote', (all - can) + ' คนใช้แอปรุ่นก่อน จึงไม่เห็นคำถาม'));
  }
  if (lqOn('pickname')) {
    const c = lqClass(), room = lqNames('room'), roster = c ? lqNames('cls') : [], src = roster.length ? (LQ.pk && LQ.pk.src) || 'cls' : 'room', base = src === 'cls' ? roster : room, done = lqDone(), k = base.filter((x) => done.includes(x.id)).length;
    add(lqEl('h3', '', 'สุ่มชื่อ'));
    if (LQ.pk) { const p = lqEl('div', 'lqpk'); p.appendChild(lqOwn('b', '', LQ.pk.name)); if (LQ.pk.away) p.appendChild(lqEl('span', 'lqn', 'ยังไม่เข้าห้องสด')); add(p); }
    const b1 = lqBtn('สุ่มจากคนในห้อง', () => lqPick('room')); b1.disabled = !room.length; b1.dataset.p = 'room';
    const b2 = roster.length ? lqBtn('สุ่มจากรายชื่อห้องเรียน', () => lqPick('cls')) : null; if (b2) b2.dataset.p = 'cls';
    add(row(b1, b2, LQ.pk ? toScreen('P') : null));
    if (k) add(row(lqEl('span', 'lqnote', 'เรียกแล้ว ' + k + ' จาก ' + base.length + ' คน'), lqBtn('เริ่มรอบใหม่', () => { const ids = new Set(base.map((x) => x.id)); lqDoneSet(lqDone().filter((x) => !ids.has(x))); if (LQ.showP) lqShow('P', false); LQ.pk = null; lqDraw(true); })));
  }
}
function lqBars(c, r) {
  if (r.c) { const o = LQ_KINDS[r.k].o, mx = Math.max(1, r.n); r.c.forEach((n, i) => { const l = lqEl('div', 'lqb'); const f = lqEl('i'); f.style.width = Math.round(n / mx * 100) + '%'; const t = lqEl('span', 'lqtr'); t.appendChild(f); l.append(lqEl('span', 'lqbl', o[i]), t, lqEl('b', '', String(n))); c.appendChild(l); }); return; }
  const l = lqEl('div', 'lqws'); for (const [t, n] of r.w || []) { const x = lqEl('span', 'lqw'); x.appendChild(lqOwn('span', '', t)); if (n > 1) x.appendChild(lqEl('b', '', String(n))); l.appendChild(x); } if (l.firstChild) c.appendChild(l);
}
/* redrawn a few times a second at most, never under a finger or a keyboard */
function lqDraw(at) {
  if (at) { clearTimeout(LQ.drawT); LQ.drawT = 0; lqDrawNow(true); return; }
  if (!LQ.drawT) LQ.drawT = setTimeout(() => { LQ.drawT = 0; lqDrawNow(); }, 250);
}
function lqDrawNow(force) {
  lqOwnPill();
  for (const box of [$('#lqSec'), $('#lqCard .lqin')]) {
    if (!box || !box.offsetParent) continue; const a = document.activeElement;
    if (!force && (LQ.hold || (a && a.tagName === 'INPUT' && box.contains(a)))) { if (LQ.hold) lqDraw(); continue; }
    lqFill(box);
  }
}
/* the small pill at the corner of the presenter's page: how many hands and how many have answered, no names (the screen may
   be mirrored for all to see). There only while there is something to tell, or after this room used the tools once */
function lqOwnPill() {
  let p = $('#lqPill'); const hn = lqIsTeacher() && lqOn('raisehand') ? lqHands().length : 0, q = lqIsTeacher() && LQ.q && LQ.q.open ? LQ.q : null;
  const on = lqIsTeacher() && !S.present && !S.show && (hn || q || LQ.used);
  if (!on) { if (p) { p.remove(); lqCard(false); } return; }
  if (!p) {
    if (penBusy()) { lqDraw(); return; } /* not under a writing hand */
    lqStyle(); p = lqEl('button', 'lqpill no-ink'); p.id = 'lqPill'; p.type = 'button'; p.innerHTML = LQ_ICON + '<span></span>'; p.setAttribute('aria-expanded', 'false'); p.onclick = () => lqCard(!$('#lqCard')); $('#laBar').parentNode.appendChild(p);
    for (const t of ['pointerdown', 'pointerup']) p.addEventListener(t, (e) => e.stopPropagation());
  }
  p.classList.toggle('on', !!hn); const s = (hn ? 'ยกมือ ' + hn : '') + (hn && q ? '  ' : '') + (q ? 'ตอบแล้ว ' + LQ.ans.size + ' จาก ' + Math.max(lqCan(), LQ.ans.size) : ''), t = p.querySelector('span'), txt = s || 'ถามด่วน'; if (t.dataset.t !== txt) { t.dataset.t = txt; t.textContent = txt; }
}
function lqCard(on) {
  let c = $('#lqCard'); if (c) { c.remove(); document.removeEventListener('pointerdown', lqAway, true); } const p = $('#lqPill'); if (p) p.setAttribute('aria-expanded', on ? 'true' : 'false');
  if (!on || !p || !lqIsTeacher()) return;
  c = lqEl('div', 'lqcard no-ink'); c.id = 'lqCard'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'ยกมือ ถามด่วน และสุ่มชื่อ'); const b = lqEl('div', 'lqin'); b.id = 'lqIn'; c.appendChild(b);
  p.parentNode.appendChild(c); lqFill(b);
  if (!lqHands().length && !(LQ.q && LQ.q.open) && !LQ.showR && !LQ.showP) { const f = lqEl('div', 'lqrow lqend'); f.appendChild(lqBtn('เก็บปุ่มนี้', () => { LQ.used = false; LQ.q = null; LQ.pk = null; LQ.ans.clear(); lqCard(false); lqDraw(true); })); c.appendChild(f); }
  const H = p.parentNode.getBoundingClientRect(), r = p.getBoundingClientRect(); c.style.bottom = (H.bottom - r.top + 8) + 'px'; c.style.maxHeight = Math.max(160, Math.min(r.top - H.top - 16, H.height * 0.74)) + 'px'; if (r.left - H.left < H.width / 2) c.style.left = (r.left - H.left) + 'px'; else c.style.right = (H.right - r.right) + 'px';
  for (const t of ['pointerdown', 'pointerup', 'wheel', 'touchstart', 'touchmove']) c.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  document.addEventListener('pointerdown', lqAway, true);
}
function lqAway(e) { const c = $('#lqCard'), p = $('#lqPill'); if (c && !c.contains(e.target) && !(p && p.contains(e.target))) lqCard(false); }

/* ---------- what the big screens show: the totals or the name, nothing to press ---------- */
function lqScreen(m, own) {
  const r = m && m.r && LQ_KINDS[m.r.k] && isFinite(m.r.n) ? m.r : null, p = m && m.p && typeof m.p.n === 'string' ? m.p.n.slice(0, 80) : ''; let el = $('#lqShow');
  clearTimeout(LQ.watch); LQ.watch = 0;
  if (!r && !p) { if (el) el.remove(); return; }
  /* the audience screen hears it again every five seconds; the app closed without a word: it goes by itself */
  if (S.present && !own) LQ.watch = setTimeout(() => lqScreen(null), 20000);
  lqStyle(); if (!el) { el = lqEl('div', 'lqshow no-ink'); el.id = 'lqShow'; document.body.appendChild(el); for (const t of ['pointerdown', 'pointerup', 'click']) el.addEventListener(t, (e) => e.stopPropagation()); }
  const sig = JSON.stringify([r, p]); if (el.dataset.s === sig) return; el.dataset.s = sig; el.textContent = '';
  const c = lqEl('div', 'lqcardbig'); el.appendChild(c);
  if (p) { c.classList.add('name'); c.appendChild(lqOwn('b', '', p)); }
  else {
    const o = LQ_KINDS[r.k].o, q = { k: r.k, n: Math.max(0, +r.n), c: o ? o.map((_, i) => Math.max(0, +(r.c || [])[i] || 0)) : null, w: (Array.isArray(r.w) ? r.w : []).filter((x) => Array.isArray(x)).slice(0, 12).map((x) => [String(x[0]).slice(0, 80), +x[1] || 1]) };
    c.append(r.t ? lqOwn('h2', '', String(r.t).slice(0, 160)) : lqEl('h2', '', LQ_KINDS[r.k].p || LQ_KINDS[r.k].t)); lqBars(c, q); c.appendChild(lqEl('p', 'lqn', 'ตอบแล้ว ' + q.n + ' คน'));
  }
  if (own) c.appendChild(lqBtn('ปิด', () => { LQ.big = false; lqScreen(null); }));
}
function lqStyle() {
  if ($('#lqStyle')) return; const s = document.createElement('style'); s.id = 'lqStyle';
  s.textContent = `
.lqbar{position:absolute;left:50%;transform:translateX(-50%);z-index:9;box-sizing:border-box;width:max-content;min-width:min(320px,calc(100% - 20px));max-width:min(560px,calc(100% - 20px));padding:6px 8px 10px 16px;border-radius:18px;background:var(--surface);color:var(--fg);border:1px solid var(--line);box-shadow:var(--shadow);animation:lqin .18s ease-out}
@keyframes lqin{from{opacity:0}to{opacity:1}}
.lqh{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:4px}.lqh b{font-size:16px;line-height:1.5;font-weight:600;overflow-wrap:anywhere}.lqh .lqx{flex:none;border-color:transparent;background:none;color:var(--muted)}
.lqrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.lqbar .lqrow{padding-right:8px}.lqbar .lqo{flex:1 1 auto;min-height:48px;font-size:16px}
.lqo[aria-pressed=true]{background:var(--ok);border-color:var(--ok);color:var(--surface)}
.lqform{display:flex;gap:8px;width:100%}.lqform input,.lqt{flex:1 1 auto;min-width:0;box-sizing:border-box;min-height:44px;padding:0 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);font-size:16px;-webkit-user-select:text;user-select:text}
.lqform input::placeholder,.lqt::placeholder{color:var(--muted);opacity:1}
.lqpill{position:absolute;left:10px;bottom:10px;z-index:8;display:flex;align-items:center;gap:6px;min-height:40px;padding:0 14px 0 10px;border:0;border-radius:999px;background:var(--chrome);color:var(--chrome-fg);font:600 14px/1.2 var(--ui);font-variant-numeric:tabular-nums;white-space:pre;cursor:pointer;touch-action:manipulation;transition:opacity .2s}
.lqpill::after{content:'';position:absolute;left:0;right:0;top:-2px;bottom:-2px}.lqpill svg{width:20px;height:20px}.lqpill.on{background:var(--accent);color:var(--accent-fg)}
body.pfoc .lqpill{opacity:0;pointer-events:none}body:has(.pagenav.left) .lqpill{left:auto;right:10px}body.tv .lqpill{bottom:14px}
@media (max-width:600px){.lqpill{bottom:58px}}
.lqcard{position:absolute;z-index:9;display:flex;flex-direction:column;box-sizing:border-box;width:min(424px,calc(100% - 20px));padding:4px 16px 14px;overflow-y:auto;-webkit-overflow-scrolling:touch;border-radius:18px;background:var(--surface);color:var(--fg);border:1px solid var(--line);box-shadow:var(--shadow)}
.lqcard .lqin,.lqsec{display:flex;flex-direction:column;gap:8px}.lqsec{padding-bottom:14px;margin-bottom:6px;border-bottom:1px solid var(--line)}.lqcard .lqend{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}
.lqcard h3,.lqsec h3{margin:10px 0 0;font-size:15px;font-weight:600}.lqhd{display:flex;align-items:flex-end;justify-content:space-between;gap:8px}
.lqhands{margin:0;padding:0;list-style:none;counter-reset:h}.lqhands li{counter-increment:h;display:flex;align-items:center;gap:10px;min-height:48px;border-bottom:1px solid var(--line);font-size:15px}.lqhands li::before{content:counter(h);flex:none;min-width:18px;color:var(--muted);font-variant-numeric:tabular-nums}.lqhands li span{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}.lqhands .btn{flex:none}
.lqsec .btn,.lqcard .btn{white-space:nowrap}.lqres{display:flex;flex-direction:column;gap:6px;font-size:15px}.lqn,.lqnote{margin:0;color:var(--muted);font-size:14px}
.lqb{display:flex;align-items:center;gap:10px}.lqbl{flex:0 0 6.5em;white-space:nowrap}.lqtr{flex:1 1 auto;height:12px;border-radius:6px;background:var(--surface-2);overflow:hidden}.lqtr i{display:block;height:100%;border-radius:6px;background:var(--accent)}.lqb>b{flex:none;min-width:2ch;text-align:right;font-variant-numeric:tabular-nums}
.lqws{display:flex;flex-wrap:wrap;gap:6px}.lqw{display:inline-flex;align-items:baseline;gap:6px;padding:4px 10px;border-radius:10px;background:var(--surface-2);overflow-wrap:anywhere}.lqw b{color:var(--accent)}
.lqpk{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.lqpk b{font-size:22px;line-height:1.5}
.lqshow{position:fixed;left:0;right:0;top:0;bottom:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:24px;pointer-events:none}
.lqcardbig{pointer-events:auto;box-sizing:border-box;width:min(900px,100%);max-height:100%;overflow:auto;display:flex;flex-direction:column;gap:18px;padding:28px 36px;border-radius:26px;background:var(--surface);color:var(--fg);box-shadow:var(--shadow);font-size:26px;line-height:1.5}
.lqcardbig h2{margin:0;font-size:32px;line-height:1.4;overflow-wrap:anywhere}.lqcardbig .lqtr{height:26px;border-radius:13px}.lqcardbig .lqtr i{border-radius:13px}.lqcardbig .lqbl{flex-basis:7.5em}.lqcardbig .lqn{font-size:20px}.lqcardbig .btn{align-self:center}
.lqcardbig.name{width:auto;max-width:100%;text-align:center}.lqcardbig.name b{font-size:56px;line-height:1.35;overflow-wrap:anywhere}
@media (max-width:600px){.lqcardbig{padding:18px 18px;font-size:18px;gap:12px}.lqcardbig h2{font-size:22px}.lqcardbig.name b{font-size:34px}}
@media (prefers-reduced-motion:reduce){.lqbar{animation:none}.lqpill{transition:none}}`;
  document.head.appendChild(s);
}

