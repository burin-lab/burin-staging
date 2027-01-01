/* BURIN part: adopt (loaded when first used) */
/* ---------- Task 1.8 (switch "adopt"): what was written on this device before signing in goes into the account, and a
   learner's work handed in without an account goes with them.
   Notebooks: every notebook kept on this device that has something in it goes up to the account with its pages, lines,
   pictures and bin, in this order: pictures and videos, pages and lines, and the notebook itself last, so a notebook
   never shows in the account without its pages. A notebook already in the account (moved before) is joined with the one
   here (cfMerge of the main file, the newer one first), never doubled. Stopped or cut off half way, it carries on from
   where it stopped: what is already in the account the same is skipped, and the files sent are remembered
   (tp-adopt-<account>). Notebooks with nothing in them and a sample notebook when the account has one stay here.
   Nothing here is removed. After signing in the app offers it on top of the list of notebooks (a card, until moved or
   put off) and once in the bar (both again when the notebooks change, or after 7 days).
   A learner's work: the classes this device confirmed the learner in (tp-ident-<class>) are kept in the account
   (settings/learner) once the learner types the student ID the teacher gave, checked against the class list of the
   teacher's work (hashes only, as when handing in). On another device signed in to the same account, those classes,
   the work seen and handed in come back by themselves, so "my work" shows what was handed in before. An identity
   confirmed by student ID while signed in goes into the account by itself. Limits: the submissions themselves stay as
   they were (by student ID in the teacher's class), the account only knows who the learner is in each class. ---------- */
var AD = { run: false, stop: false, plan: null, stopAfter: 0 }; /* stopAfter: stop after that many steps (for the tests) */
const AD_SKIP = /^(live|devices|settings\/migrated)(\/|$)/;
const AD_NB = /^notebooks\/[^/]+$/;
function adUser() { return CLOUD.user && CLOUD.user.id; }
async function adLocal() {
  let docs = [];
  try { docs = (await IDB.all('docs')).filter(([k]) => typeof k === 'string' && !k.startsWith('cloud:')); } catch (e) { docs = []; }
  if (!docs.length) { try { docs = Object.entries(JSON.parse(store_ls.get('tp-local') || '{}') || {}); } catch (e) { docs = []; } }
  return docs.filter(([k, v]) => v != null && !AD_SKIP.test(k));
}
/* a notebook with nothing written in it: no item on any page and no line */
function adEmpty(map, id, nb) {
  for (const pid of nb.pages || []) {
    const pg = map.get('pages/' + pid); if (pg && (pg.items || []).length) return false;
    for (const [k, v] of map) if (k.startsWith('pages/' + pid + '/layers/') && v && (v.strokes || []).length) return false;
  }
  return true;
}
/* what goes: the notebooks to move, and every row with them; the rows of notebooks that stay here are left out */
async function adPlan() {
  const docs = await adLocal(), map = new Map(docs);
  let cloudNbs = []; try { cloudNbs = (await S.store.list('notebooks')) || []; } catch (e) { cloudNbs = []; }
  const cloudSample = cloudNbs.some((n) => n && n.sample), stay = new Set(), nbs = [];
  for (const [k, v] of docs) if (AD_NB.test(k)) {
    const id = k.slice(10);
    if ((v.sample && cloudSample) || adEmpty(map, id, v)) { stay.add(id); continue; }
    const there = S.store.peek(k);
    nbs.push({ id, at: +v.updatedAt || 0, title: String(v.title || 'สมุด'), pages: (v.pages || []).length, in: !!there, same: !!there && cfSame(there, v), up: (+v.updatedAt || 0) > (there ? +there.updatedAt || 0 : -1) });
  }
  const pageNb = (k) => { const m = /^pages\/([^/]+)/.exec(k); if (!m) return null; const pg = map.get('pages/' + m[1]); return pg && pg.nb; };
  const rows = docs.filter(([k]) => { if (AD_NB.test(k)) return !stay.has(k.slice(10)); const n = pageNb(k); return !(n && stay.has(n)); });
  const assets = new Set();
  for (const [k, v] of rows) if (/^pages\/[^/]+$/.test(k) && v) {
    for (const it of v.items || []) { if (it && typeof it.asset === 'string' && it.asset[0] === 'L') assets.add(it.asset); if (it && it.pch && typeof it.pch.o === 'string' && it.pch.o[0] === 'L') assets.add(it.pch.o); if (it && it.rel && typeof it.rel.a === 'string' && it.rel.a[0] === 'L') assets.add(it.rel.a); if (it && it.rel && it.rel.lm && typeof it.rel.lm.a === 'string' && it.rel.lm.a[0] === 'L') assets.add(it.rel.lm.a); if (it && it.rel && Array.isArray(it.rel.x)) for (const p of it.rel.x) if (p && typeof p.a === 'string' && p.a[0] === 'L') assets.add(p.a); if (it && typeof it.lo === 'string' && it.lo[0] === 'L') assets.add(it.lo); /* the picture as it was before a part of it was changed */ }
    if (typeof v.bg === 'string' && v.bg[0] === 'L') assets.add(v.bg);
  } else if (/^invs\//.test(k)) for (const m of JSON.stringify(v).match(/"L[a-z0-9]{6,40}"/gi) || []) assets.add(m.slice(1, -1)); /* pictures only an earlier version of a thing uses */
  /* notebooks still to move: not in the account, or changed here since */
  nbs.sort((x, y) => y.at - x.at || x.title.localeCompare(y.title, 'th'));
  const todo = nbs.filter((n) => !n.in || (!n.same && n.up));
  return { rows, assets: [...assets], nbs, todo, sig: todo.map((n) => n.id).sort().join(',') };
}
function adProg() { const u = adUser(); try { return JSON.parse(store_ls.get('tp-adopt-' + u) || 'null') || { a: [] }; } catch (e) { return { a: [] }; } }
function adProgSet(p) { store_ls.set('tp-adopt-' + adUser(), JSON.stringify(p)); }
/* lines of one layer: the one that has all the other's lines, or both together */
function adLayer(here, there) {
  const a = (here && here.strokes) || [], b = (there && there.strokes) || [], ia = new Set(a.map((s) => s && s.id)), ib = new Set(b.map((s) => s && s.id));
  if ([...ib].every((x) => ia.has(x))) return here;
  if ([...ia].every((x) => ib.has(x))) return null;
  return Object.assign({}, there, here, { strokes: b.concat(a.filter((s) => !ib.has(s && s.id))), rev: Math.max(+here.rev || 0, +there.rev || 0) });
}
/* one row into the account: skipped when the same is there, joined when both changed it, the account's kept for settings */
async function adPut(k, v) {
  const there = S.store.peek(k);
  if (there == null) { await S.store.set(k, v); return 'new'; }
  if (cfSame(there, v)) return 'same';
  if (/^(notebooks|pages)\/[^/]+$/.test(k)) {
    const tv = +(v.updatedAt || v.rev || 0), tt = +(there.updatedAt || there.rev || 0);
    await S.store.set(k, tv >= tt ? cfMerge(k, null, v, there) : cfMerge(k, null, there, v)); return 'join';
  }
  if (/^pages\/[^/]+\/layers\//.test(k)) { const j = adLayer(v, there); if (!j) return 'same'; await S.store.set(k, j); return 'join'; }
  return 'kept';
}
async function adMove(say) {
  const u = adUser(); if (!u || AD.run || S.store.kind !== 'cloud') return null;
  AD.run = true; AD.stop = false;
  const res = { nbs: 0, files: 0, failed: 0, joined: 0, stopped: false };
  try {
    const plan = await adPlan(), prog = adProg(), done = new Set(prog.a || []);
    const files = plan.assets.filter((id) => !done.has(id)), others = plan.rows.filter(([k]) => !AD_NB.test(k)), nbs = plan.rows.filter(([k]) => AD_NB.test(k));
    const total = files.length + others.length + nbs.length || 1; let n = 0;
    const step = async () => { n++; if (AD.stopAfter && n >= AD.stopAfter) { AD.stop = true; AD.stopAfter = 0; } if (n % 10 === 0 || n === total) { say(n / total); await new Promise((r) => setTimeout(r, 0)); } };
    for (const id of files) {
      if (AD.stop) { res.stopped = true; break; }
      try {
        const bl = await IDB.get('blobs', id);
        if (bl) { const r = await CLOUD.client.storage.from('burin').upload(u + '/' + id, bl, { contentType: bl.type || 'application/octet-stream', upsert: true }); if (r && r.error && !/exists|Duplicate/i.test(String(r.error.message || ''))) throw r.error; }
        done.add(id); res.files++; prog.a = [...done]; adProgSet(prog);
      } catch (e) { res.failed++; if (quotaErr(e) || /security policy|403/.test(String((e && e.message) || e))) { res.full = true; break; } }
      await step();
    }
    if (!res.stopped && !res.full) for (const list of [others, nbs]) {
      for (const [k, v] of list) {
        if (AD.stop) { res.stopped = true; break; }
        const r = await adPut(k, v);
        if (r === 'join') res.joined++;
        if (AD_NB.test(k) && r !== 'same' && r !== 'kept') res.nbs++;
        await step();
      }
      if (res.stopped) break;
    }
    if (!res.stopped && !res.full && !res.failed) { const sg = await adPlan().then((p) => p.sig).catch(() => ''); adProgSet({ a: [...done], ok: now(), sig: sg }); }
  } finally { AD.run = false; }
  return res;
}
/* ---------- the sheet ---------- */
function adEl(t, c, h) { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
function adPh(s) { return String(s).split(' ').map((w) => '<span class="nw">' + esc(w) + '</span>').join(' '); }
function adSheet() {
  let sh = $('#adSheet'); if (sh) return sh;
  sh = adEl('div', 'sheet'); sh.id = 'adSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel adpanel"><div class="row adhd"><h3>ย้ายขึ้นบัญชี</h3><button class="btn" id="bAdClose" type="button">ปิด</button></div><div id="adBody"></div></div>';
  document.body.appendChild(sh);
  const st = adEl('style'); st.textContent = '#adSheet .adpanel{max-width:560px}#adSheet .adhd{display:flex;justify-content:space-between;align-items:center;gap:8px}#adSheet .nw{white-space:nowrap}#adSheet .adlist{margin:8px 0;max-height:220px;overflow:auto;border:1px solid var(--line,#ddd);border-radius:10px}#adSheet .adnb{display:flex;justify-content:space-between;gap:8px;padding:8px 10px;border-bottom:1px solid var(--line,#eee)}#adSheet .adnb:last-child{border-bottom:0}#adSheet .adnb small{opacity:.7;white-space:nowrap}#adSheet .adbar{height:8px;border-radius:4px;background:rgba(127,127,127,.2);overflow:hidden;margin:10px 0}#adSheet .adbar i{display:block;height:100%;width:0;background:var(--accent,#2b6cb0)}#adSheet .adrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}#adSheet .adrow input{flex:1 1 160px;min-height:40px}#adSheet h4{margin:18px 0 4px}#adSheet .note:empty{display:none}';
  document.head.appendChild(st);
  $('#bAdClose').onclick = () => { if (AD.run) AD.stop = true; sh.hidden = true; };
  return sh;
}
async function adOpen() {
  const sh = adSheet(); closeSheets(); sh.hidden = false;
  const body = $('#adBody'); body.innerHTML = '<div class="note">กำลังดูสมุดในเครื่องนี้</div>';
  const plan = await adPlan().catch(() => null); AD.plan = plan;
  body.innerHTML = '';
  const who = (CLOUD.user && CLOUD.user.email) || 'บัญชีนี้';
  body.appendChild(adEl('p', 'note', adPh('สมุดที่เขียนไว้ในเครื่องนี้ขึ้นไปอยู่ในบัญชี') + ' <b class="nw">' + esc(who) + '</b> ' + adPh('ใช้ได้ทุกเครื่องที่เข้าระบบด้วยบัญชีนี้ สมุดในเครื่องยังอยู่ ไม่ถูกลบ')));
  const todo = plan ? plan.todo : [];
  if (todo.length) {
    const ls = adEl('div', 'adlist');
    for (const nb of todo) ls.appendChild(adEl('div', 'adnb', '<span>' + esc(nb.title) + '</span><small>' + nb.pages + ' หน้า' + (nb.in ? ' แก้ในเครื่องนี้หลังย้าย' : '') + '</small>'));
    body.appendChild(ls);
    const bar = adEl('div', 'adbar', '<i></i>'), msg = adEl('div', 'note'), go = adEl('button', 'btn solid', 'ย้าย ' + todo.length + ' เล่มขึ้นบัญชี'), stop = adEl('button', 'btn', 'หยุด');
    go.type = stop.type = 'button'; go.id = 'bAdGo'; stop.id = 'bAdStop'; stop.hidden = true; bar.hidden = true; msg.id = 'adMsg';
    const prev = adProg(); if (prev.a && prev.a.length && !prev.ok) msg.textContent = 'เคยเริ่มย้ายไว้แล้ว แตะอีกครั้งเพื่อทำต่อจากที่ค้าง';
    const row = adEl('div', 'adrow'); row.append(go, stop); body.append(bar, msg, row);
    stop.onclick = () => { AD.stop = true; };
    go.onclick = async () => {
      go.disabled = true; stop.hidden = false; bar.hidden = false; msg.textContent = 'กำลังย้าย';
      const r = await adMove((f) => { bar.firstChild.style.width = Math.round(f * 100) + '%'; msg.textContent = 'กำลังย้าย ' + Math.round(f * 100) + '%'; });
      stop.hidden = true; go.disabled = false;
      if (!r) return;
      if (r.stopped) { msg.textContent = 'หยุดแล้ว สิ่งที่ย้ายไปแล้วอยู่ในบัญชี แตะอีกครั้งเพื่อทำต่อ'; go.textContent = 'ทำต่อ'; return; }
      if (r.full) { msg.textContent = QUOTA_MSG; return; }
      if (r.failed) { msg.textContent = 'ส่งรูปหรือวิดีโอไม่สำเร็จ ' + r.failed + ' ไฟล์ ตรวจอินเทอร์เน็ตแล้วแตะอีกครั้ง สมุดยังอยู่ในเครื่อง'; go.textContent = 'ลองอีกครั้ง'; return; }
      bar.firstChild.style.width = '100%';
      const left = S.store.pending ? S.store.pending() : 0;
      msg.textContent = 'ย้ายสมุด ' + r.nbs + ' เล่มเข้าบัญชีแล้ว' + (r.joined ? ' สมุดที่มีในบัญชีอยู่แล้วรวมกับของเครื่องนี้' : '') + (left ? ' กำลังส่งขึ้นคลาวด์ ระบบจะส่งต่อเองแม้ปิดแผ่นนี้' : '');
      go.hidden = true; adCardSet(null); toast('ย้ายสมุด ' + r.nbs + ' เล่มเข้าบัญชีแล้ว', 3000);
    };
  } else { if (ADC && /สมุด/.test(ADC.msg)) adCardSet(null); body.appendChild(adEl('div', 'note ok', plan && plan.nbs.length ? 'สมุดในเครื่องนี้อยู่ในบัญชีครบแล้ว' : 'ไม่มีสมุดในเครื่องที่ต้องย้าย')); }
  await adLearnBox(body);
}
/* ---------- a learner's work ---------- */
function adIdents() { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('tp-ident-') === 0) { const v = JSON.parse(localStorage.getItem(k) || 'null'); if (v && v.sid) out.push({ cls: k.slice(9), who: v }); } } } catch (e) { /* storage blocked */ } return out; }
async function adLearnGet() { try { return (await S.store.get('settings/learner')) || { ids: {} }; } catch (e) { return { ids: {} }; } }
async function adLearnSave(d) { d.at = now(); await S.store.set('settings/learner', d); }
/* the class list of a class, from its work in the cloud (hashes of IDs only) and its name */
async function adRoster(cls) {
  try {
    const sb = await cloudClient(); let r = await sb.rpc('hw_class', { p_cls: cls });
    if (r.error) r = await sb.from('assignments').select('id,title,data,due,open,created_at').eq('data->>clsId', cls);
    for (const a of r.data || []) if (a && a.data && a.data.cls && a.data.cls.map) return a.data.cls;
  } catch (e) { /* offline */ }
  return null;
}
/* the student ID typed matches the one this device confirmed, and the teacher's class list when the cloud has it */
async function adCheck(cls, who, typed) {
  const v = String(typed || '').trim();
  if (!v || v.toLowerCase() !== String(who.sid).toLowerCase()) return { ok: false, why: 'id' };
  const R = await adRoster(cls);
  if (R) { const hit = R.map[await hashKey(cls + '|id|' + v.toLowerCase())]; if (!hit || String(hit.sid) !== String(who.sid)) return { ok: false, why: 'list' }; return { ok: true, label: R.label || '' }; }
  return { ok: true, label: '' };
}
async function adBind(cls, who, label) {
  const d = await adLearnGet(); d.ids = d.ids || {};
  d.ids[cls] = { sid: who.sid, no: who.no, name: who.name, label: label || (d.ids[cls] && d.ids[cls].label) || '', at: now() };
  const lsj = (k) => { try { return JSON.parse(store_ls.get(k) || '[]') || []; } catch (e) { return []; } };
  const hw = (d.hw || []).concat(lsj('tp-myhw').filter((x) => x && x.cls === cls));
  d.hw = hw.filter((x, i) => x && x.id && hw.findIndex((y) => y && y.id === x.id) === i).slice(-200);
  const sent = (d.sent || []).concat(lsj('tp-sent')); d.sent = [...new Set(sent)].slice(-300);
  await adLearnSave(d);
}
/* an identity confirmed by student ID while signed in goes into the account by itself */
async function adIdentKept(cls, who, byId, label) { if (!byId || !who || !who.sid) return; const d = await adLearnGet(); if (d.ids && d.ids[cls] && String(d.ids[cls].sid) === String(who.sid)) return; await adBind(cls, who, label); }
/* on a device signed in to the account: the classes and the work come back here */
async function adLearnPull() {
  const d = await adLearnGet(); let n = 0;
  for (const [cls, w] of Object.entries(d.ids || {})) {
    if (!w || !w.sid) continue;
    if (!store_ls.get('tp-ident-' + cls)) { store_ls.set('tp-ident-' + cls, JSON.stringify({ sid: w.sid, no: w.no, name: w.name })); n++; }
    hwClassKeep(cls);
  }
  if (d.hw && d.hw.length) hwKeep(d.hw);
  if (d.sent && d.sent.length) { let s = []; try { s = JSON.parse(store_ls.get('tp-sent') || '[]') || []; } catch (e) { s = []; } store_ls.set('tp-sent', JSON.stringify([...new Set(s.concat(d.sent))].slice(-300))); }
  if (n) { try { hwEntryShow(); hwPoll(true); } catch (e) { /* not ready */ } }
  return n;
}
async function adLearnBox(body) {
  const local = adIdents(), d = await adLearnGet(), ids = d.ids || {};
  if (!local.length && !Object.keys(ids).length) return;
  body.appendChild(adEl('h4', '', 'งานที่ส่งจากเครื่องนี้'));
  body.appendChild(adEl('p', 'note small', adPh('ผูกห้องเรียนเข้าบัญชีเพื่อดูงานที่ส่งแล้วจากทุกเครื่องที่เข้าระบบ พิมพ์รหัสประจำตัวที่ครูให้เพื่อยืนยันว่าเป็นคุณ')));
  const all = new Map(local.map((x) => [x.cls, x.who])); for (const [c, w] of Object.entries(ids)) if (!all.has(c)) all.set(c, w);
  for (const [cls, who] of all) {
    const bound = ids[cls] && String(ids[cls].sid) === String(who.sid), lbl = (ids[cls] && ids[cls].label) || 'ห้องเรียน';
    const row = adEl('div', 'adrow adcls'); row.dataset.cls = cls;
    row.appendChild(adEl('span', '', '<b>' + esc(lbl) + '</b> ' + adPh('เลขที่ ' + who.no) + ' <span class="nw">' + esc(who.name || '') + '</span>'));
    if (!(ids[cls] && ids[cls].label)) adRoster(cls).then((R) => { const bEl = row.querySelector('b'); if (R && R.label && bEl) bEl.textContent = R.label; }).catch(() => {});
    if (bound) {
      row.appendChild(adEl('span', 'ok', 'ผูกกับบัญชีแล้ว'));
      const x = adEl('button', 'btn', 'เอาออกจากบัญชี'); x.type = 'button'; x.onclick = async () => { const d2 = await adLearnGet(); if (d2.ids) delete d2.ids[cls]; await adLearnSave(d2); adOpen(); }; row.appendChild(x);
    } else {
      const inp = adEl('input'); inp.type = 'text'; inp.placeholder = 'รหัสประจำตัวที่ครูให้'; inp.setAttribute('aria-label', 'รหัสประจำตัวที่ครูให้'); inp.autocomplete = 'off';
      const go = adEl('button', 'btn solid', 'ผูกเข้าบัญชี'); go.type = 'button';
      const m = adEl('div', 'note small'); m.style.flexBasis = '100%';
      go.onclick = async () => {
        go.disabled = true; m.className = 'note small'; m.textContent = 'กำลังตรวจกับรายชื่อของครู';
        const r = await adCheck(cls, who, inp.value); go.disabled = false;
        if (!r.ok) { m.className = 'note small err'; m.textContent = r.why === 'list' ? 'รหัสนี้ไม่ตรงกับรายชื่อของครู ถามครูอีกครั้ง' : 'รหัสประจำตัวไม่ตรงกับที่ยืนยันไว้ในเครื่องนี้ ใช้รหัสที่ครูให้ ไม่ใช่เลขที่'; return; }
        await adBind(cls, who, r.label); m.className = 'note small ok'; m.textContent = 'ผูกเข้าบัญชีแล้ว'; setTimeout(adOpen, 700);
      };
      inp.onkeydown = (e) => { if (e.key === 'Enter') go.click(); };
      row.append(inp, go, m);
    }
    body.appendChild(row);
  }
}
/* ---------- the offer after signing in ---------- */
async function adOffer() {
  const u = adUser(); if (!u || S.store.kind !== 'cloud') return false;
  const plan = await adPlan().catch(() => null); if (!plan) return false;
  const local = adIdents(), d = await adLearnGet(), unbound = local.filter((x) => !(d.ids && d.ids[x.cls]));
  if (!plan.todo.length && !unbound.length) return false;
  const sig = plan.sig + '|' + unbound.map((x) => x.cls).sort().join(','), js = (k) => { try { return JSON.parse(store_ls.get(k) || 'null'); } catch (e) { return null; } };
  const fresh = (x) => x && x.sig === sig && now() - x.at < 7 * 864e5, put = (k) => store_ls.set(k, JSON.stringify({ sig, at: now() }));
  const n = plan.todo.length, msg = n ? 'มีสมุดในเครื่องนี้ ' + n + '\u00a0เล่มที่ยังไม่อยู่ในบัญชี' : 'งานที่ส่งจากเครื่องนี้ยังไม่ได้ผูกกับบัญชี', act = n ? 'ย้ายขึ้นบัญชี' : 'ผูกเข้าบัญชี';
  /* on top of the list of notebooks until moved or put off (tp-adopt-no-), and in the bar once (tp-adopt-seen-); both
     again when the notebooks change or after 7 days */
  if (!fresh(js('tp-adopt-no-' + u))) adCardSet(msg, act, () => put('tp-adopt-no-' + u));
  if (fresh(js('tp-adopt-seen-' + u)) || ($('#menu') && !$('#menu').hidden) || !$('#laBar') || !$('#laBar').hidden) return !!ADC;
  put('tp-adopt-seen-' + u);
  laBar(msg, act, () => adOpen());
  return true;
}

