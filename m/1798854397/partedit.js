/* BURIN part: partedit (loaded when first used) */
/* the part "partedit" (task 1.4-ก, switch "partedit"; docs/partedit.md): what is tapped or said now and then about participants
   changing what the presenter sent. The page itself keeps the differences (the block PE in physics-notebook.html).
   A participant: back to the presenter's own, the whole page, what is picked, or only what was taken away; one undo each.
   The presenter: may the room, this page, or the picked pieces be changed. Orders are read here, on the device, without AI */

/* back to the presenter's own. want: { items: Set, inks: Set } the boxes and the lines (ids of the presenter), null for all */
function peBack(want, gone) {
  if (!S.page || PE.pid !== S.pid) return 0;
  peRelease(); const items = S.page.items || [], have = new Set(items.map((x) => x.id)), before = clone(items), shift = new Map(), out = [], cp = new Set();
  const wi = (id) => !want || want.items.has(id), ws = (id) => !want || want.inks.has(id); let n = 0;
  const theirs = (id, qy) => { const b = tcopyApply([clone(PE.base.get(id))])[0]; b.by = peCan(b, PE.per) ? 'tfree' : 'teacher'; if (qy) { b.y += qy; b.qy = qy; } return b; };
  for (const it of items) {
    if (gone || !wi(it.id)) { out.push(it); continue; }
    if (it.pe === 3) { n++; continue; }
    if (!peChg(it, PE.base, PE.chg)) { out.push(it); continue; }
    const b = theirs(it.id, it.qy); if (b.x !== it.x || b.y !== it.y) shift.set(it.id, [b.x - it.x, b.y - it.y]); out.push(b); n++;
  }
  if (!want) { const back = [...PE.base.keys()].filter((id) => !have.has(id)).map((id) => theirs(id)); n += back.length; let at = 0; out.forEach((x, i) => { if (peFrom(x)) at = i + 1; }); out.splice(at, 0, ...back); }
  /* the lines: copies go away and the lines they came from are seen again; one's own writing stays, and goes with the box it was written on */
  const was = {}, now0 = {}, lays = [DEV, ...Object.keys(S.others).filter((l) => l !== 'teacher')];
  for (const lid of lays) for (const s of layerArr(lid)) if (s.pe) cp.add(s.pe);
  const hid = [...PE.hid].filter((id) => (gone ? !cp.has(id) : ws(id))), hset = new Set(hid);
  for (const lid of lays) {
    const arr = layerArr(lid), nx = []; let ch = false;
    for (const s of arr) {
      if (!gone && s.pe && ws(s.pe)) { ch = true; hset.add(s.pe); continue; }
      const d = s.on && !s.pe && shift.get(s.on); if (!d) { nx.push(s); continue; }
      const q = clone(s); for (let i = 0; i < q.p.length; i += 3) { q.p[i] += Math.round(d[0] * 10); q.p[i + 1] += Math.round(d[1] * 10); } nx.push(q); ch = true;
    }
    if (ch) { was[lid] = clone(arr); now0[lid] = nx; }
  }
  const T = new Set((S.others.teacher || []).map((s) => s.id)); for (const id of hset) if (T.has(id) || cp.has(id)) n++;
  if (!n) return 0;
  const hb = [...PE.hid], ops = [], lids = Object.keys(was);
  if (lids.length) { for (const lid of lids) { if (lid === DEV) S.mine = now0[lid]; else S.others[lid] = now0[lid]; } ops.push({ t: 'layers', before: was, after: clone(now0) }); }
  PE.hid = new Set(hb.filter((id) => !hset.has(id))); PE.pend = PE.pend.filter((q) => !hset.has(q.id)); ops.push({ t: 'peh', before: hb, after: [...PE.hid] });
  S.page = Object.assign({}, S.page, { items: out }); ops.push({ t: 'items', before, after: clone(out) });
  clearSel(); savePage(); if (lids.length) saveLayers(new Set(lids)); renderItems(); drawInk(); pushUndo({ t: 'combo', ops }); peSync(true);
  return n;
}
const peBackPage = () => peBack(null), peBackGone = () => peBack(null, true); /* seen on the page at once: nothing is said */
function peBackSel() { if (!S.sel) return 0; const inks = new Set(S.sel.strokes.map(findStroke).filter((s) => s && s.pe).map((s) => s.pe)), its = new Set(S.sel.items); S.sel = null; /* lines picked along with a box and left as they were are let go first */ return peBack({ items: its, inks }); }

/* the presenter: the room (kept with the class, without a class with the notebook), a page, the picked pieces */
function peRoomSet(on) {
  const c = LIVE.clsId && CLS.list.find((x) => x.id === LIVE.clsId), v = on ? 1 : 0;
  if (c) { c.pe = v; Promise.resolve(S.store.update('classes/' + c.id, { pe: v, at: now() })).catch(onStoreError); } else { const nid = LIVE.nbId || S.nid; if (nid) nbPatch(nid, { pe: v, updatedAt: now() }); }
  peSend(); liveRender(); if (S.sel) showSelbar();
}
function pePageSet(v) {
  if (!S.page || !S.pid) return; const p = Object.assign({}, S.page); if (v === 1 || v === 0) p.ped = v; else delete p.ped; S.page = p; savePage(); peSend(); peSync(true); if (S.sel) showSelbar();
}
/* one tap makes the picked pieces the same; back to what the page or the room says, the mark goes away */
function pePiece(v) {
  const L = peSelAll(); if (!L.length) return 0; const on = v == null ? !L.every(peMay) : !!v, ids = new Set(S.sel.items), before = clone(S.page.items || []), refs = S.sel.strokes, lays = [...new Set(refs.map((r) => r.layer))], was = {}, ops = [];
  const mark = (q) => { if (on === peDef()) delete q.ed; else q.ed = on ? 1 : 0; };
  for (const l of lays) was[l] = clone(layerArr(l)); for (const r of refs) { const s = findStroke(r); if (s) mark(s); }
  if (lays.length) { const after = {}; for (const l of lays) after[l] = clone(layerArr(l)); ops.push({ t: 'layers', before: was, after }); saveLayers(new Set(lays)); }
  if (ids.size) { const items = before.map((it) => { if (!ids.has(it.id) || it.lock || it.zlock) return it; const o = clone(it); mark(o); return o; }), keep = S.sel; S.page = Object.assign({}, S.page, { items }); savePage(); renderItems(); S.sel = keep; ops.push({ t: 'items', before, after: clone(items) }); }
  if (ops.length) pushUndo({ t: 'combo', ops }); peSend(); showSelbar(); return L.length;
}
function peSend() { if (LIVE.role === 'teacher' && LIVE.ready) liveSendPage(); }

/* ----- orders, said or typed. peHear(words) gives { do, on } , { ask } when it is not certain, or null when it is not about this ----- */
const PE_WHO = /(?:ทุกคน|ทั้งห้อง|ทุก ?ๆ ?คน|ผู้เข้าร่วม|ผู้ร่วม|นักเรียน|นักศึกษา|นิสิต|ผู้เรียน|เด็ก ?ๆ|เด็ก|คนในห้อง|คนอื่น|พวกเขา|เขา)(?:ทุกคน|ทั้งห้อง|ในห้อง)?/.source;
const PE_POL = /(?: ?(?:ครับ|ค่ะ|คะ|นะ|หน่อย|ที|เลย|ด้วย|แล้ว|ได้เลย|จ้า|จ๊ะ|please|now))*/.source;
const PE_PAGE = /หน้านี้|\b(?:this|the) page\b/, PE_HERE = /ตรงนี้|ชิ้นนี้|อันนี้|ส่วนนี้|ที่วง(?:ไว้)?|ที่เลือก(?:ไว้)?|กล่องนี้|รูปนี้|ข้อความนี้|\b(?:this (?:one|part|box|piece|picture)|here|these|the selection)\b/;
const PE_PLACE = /(?: ?(?:เฉพาะ|แค่)? ?(?:หน้านี้|ตรงนี้|ชิ้นนี้|อันนี้|ส่วนนี้|ที่วงไว้|ที่วง|ที่เลือกไว้|ที่เลือก|กล่องนี้|รูปนี้|ข้อความนี้))?/.source;
const PE_EDIT = /(?:แก้ไข|แก้|ปรับแก้|ปรับ)/.source;
const PE_RX = [
  [1, new RegExp('^(?:ช่วย)? ?(?:อนุญาต|เปิด|ยอม)?(?:ให้|สิทธิ์ให้) ?(?:' + PE_WHO + ')? ?(?:สามารถ)? ?' + PE_EDIT + PE_PLACE + ' ?ได้' + PE_PLACE + PE_POL + '$')],
  [1, new RegExp('^(?:ช่วย)? ?(?:อนุญาต|เปิด)ให้ ?(?:' + PE_WHO + ')? ?' + PE_EDIT + PE_PLACE + PE_POL + '$')],
  [1, new RegExp('^(?:ช่วย)? ?(?:เปิด|ปลดล็อก|ปลดล็อค|อนุญาต)(?:สิทธิ์)?(?:การ)?(?:' + PE_EDIT + ')' + '(?: ?ของ ?' + PE_WHO + ')?' + PE_PLACE + PE_POL + '$')],
  [0, new RegExp('^(?:ช่วย)? ?(?:ปิด|ล็อก|ล็อค|หยุด|ระงับ)(?:สิทธิ์)?(?:การ)?(?:' + PE_EDIT + ')(?: ?ของ ?' + PE_WHO + ')?' + PE_PLACE + PE_POL + '$')],
  [0, new RegExp('^(?:ช่วย)? ?(?:ไม่ให้|ห้าม|อย่าให้|ไม่อนุญาตให้|ห้ามให้) ?' + PE_WHO + ' ?' + PE_EDIT + PE_PLACE + '(?: ?ได้)?' + PE_PLACE + PE_POL + '$')],
  [0, new RegExp('^(?:ห้าม|อย่าให้|ไม่ให้|ไม่อนุญาตให้) ?' + PE_EDIT + ' ?(?:เฉพาะ|แค่)? ?(?:หน้านี้|ตรงนี้|ชิ้นนี้|อันนี้|ส่วนนี้|ที่วงไว้|ที่เลือก)' + PE_POL + '$')],
  [1, /^(?:please )?(?:let|allow) (?:everyone|everybody|them|the participants|participants|the students|students|the room|the class)(?: to)? (?:edit|change)(?: (?:it|this page|this one|this part|this box|here|the page|these))?(?: please)?$/],
  [0, /^(?:please )?(?:do not|don't|dont) (?:let|allow) (?:everyone|everybody|them|the participants|participants|the students|students|the room|the class)(?: to)? (?:edit|change)(?: (?:it|this page|this one|this part|this box|here|the page|these))?(?: please)?$/],
  [1, /^(?:please )?(?:turn on|open) editing(?: (?:for|on) (?:everyone|this page|this part|here))?(?: please)?$/],
  [0, /^(?:please )?(?:turn off|stop|close) editing(?: (?:for|on) (?:everyone|this page|this part|here))?(?: please)?$/]
];
/* the word lock alone also means keeping a page as a record, or a box that cannot be moved: certain only while the room is open */
const PE_LOCK = new RegExp('^(?:ช่วย)? ?(ล็อก|ล็อค|ปลดล็อก|ปลดล็อค|เปิดให้แก้) ?(หน้านี้|ตรงนี้|ชิ้นนี้|อันนี้|ส่วนนี้|ที่วงไว้|ที่วง|ที่เลือกไว้|ที่เลือก)' + PE_POL + '$'), PE_LOCK_EN = /^(?:please )?(lock|unlock) (this page|the page|this part|this one|here|the selection)(?: please)?$/;
const PE_ASREC = /ตามห้อง|same as the room/;
const PE_BACK = new RegExp('^(?:ช่วย|ขอ|เอา|ทำให้)? ?(?:หน้านี้|ตรงนี้|ชิ้นนี้|อันนี้|ที่เลือก|ทั้งหน้า)? ?(?:กลับคืน|กลับไปเป็น|กลับเป็น|คืนเป็น|คืนค่า|กลับ|คืน) ?(?:หน้านี้|ตรงนี้|ชิ้นนี้|อันนี้|ที่เลือก|ทั้งหน้า)? ?(?:ให้)? ?(?:เป็น|ตาม|เหมือน|แบบ|ไปตาม|ฉบับ)? ?(?:ของ|ฉบับ|แบบ|ฉบับของ|แบบของ)? ?(?:ผู้นำเสนอ|ครู|อาจารย์)(?:ส่งมา|ทำไว้)?' + PE_POL + '$'), PE_BACK_EN = /^(?:please )?(?:go back to|back to|restore|put back) (?:the )?presenter'?s(?: (?:page|version|copy|own|one))?(?: please)?$/;
const PE_GONE = new RegExp('^(?:ช่วย|ขอ|เอา)? ?(?:คืน|กู้คืน|กู้|เอา)? ?(?:ชิ้น|สิ่ง|กล่อง|ของ|ลายมือ|รูป)?(?:ของผู้นำเสนอ)?ที่(?:ผม|ฉัน|หนู|เรา)?ลบ(?:ไป|ไว้)? ?(?:ของผู้นำเสนอ)? ?(?:กลับมา|คืนมา|คืน)' + PE_POL + '$');
function peHear(words) {
  let t = String(words || '').toLowerCase().replace(/[.,!?？！"“”]/g, (c) => (c === '?' || c === '？' ? '?' : ' ')).replace(/\s+/g, ' ').trim(); if (!t || t.length > 90 || !peFlag()) return null;
  if (/\?|ไหม|มั้ย|มั๊ย|หรือเปล่า|หรือยัง|ยังไง|อย่างไร|ทำไม|อะไร|\bhow\b|\bwhy\b|\bcan\b/.test(t)) return null; /* asked about, not ordered */
  const where = PE_PAGE.test(t) ? 'page' : PE_HERE.test(t) ? 'piece' : 'room';
  if (isStudentSide()) {
    if (PE_GONE.test(t)) return { do: 'gone' };
    if (PE_BACK.test(t) || PE_BACK_EN.test(t)) return { do: 'back', at: where === 'piece' ? 'piece' : 'page' };
    return null;
  }
  for (const [on, rx] of PE_RX) if (rx.test(t)) { const who = new RegExp(PE_WHO).test(t); return { do: where, on, sure: where !== 'room' || who || on === 0 || /การ|สิทธิ์|editing|everyone|them|participants|students/.test(t) }; }
  const L = PE_LOCK.exec(t) || PE_LOCK_EN.exec(t); if (L && (liveOn() || PE_PAGE.test(t))) /* outside a room a locked piece is one that cannot be moved (palhand.js) */ return { do: PE_PAGE.test(t) ? 'page' : 'piece', on: /^(?:ปลด|เปิด|un)/.test(L[1]) ? 1 : 0, sure: liveOn() };
  return null;
}
const PE_DID = { room: ['ผู้เข้าร่วมแก้ไม่ได้แล้ว', 'ผู้เข้าร่วมแก้สำเนาของตัวเองได้แล้ว'], page: ['ผู้เข้าร่วมแก้หน้านี้ไม่ได้แล้ว', 'ผู้เข้าร่วมแก้หน้านี้ได้แล้ว'], piece: ['ผู้เข้าร่วมแก้ชิ้นที่เลือกไม่ได้แล้ว', 'ผู้เข้าร่วมแก้ชิ้นที่เลือกได้แล้ว'] };
/* does it: { say, act, acts: [[label, fn]] } as the companion's own replies are, or null */
function peOrder(words) {
  const q = peHear(words); if (!q) return null; const no = (say) => ({ say, act: 'no' });
  if (q.do === 'gone') return peBack(null, true) ? { say: 'คืนชิ้นที่ลบไปแล้ว', act: 'happy' } : no('หน้านี้ไม่มีของผู้นำเสนอที่คุณลบไว้');
  if (q.do === 'back') { const n = q.at === 'piece' && S.sel ? peBackSel() : q.at === 'piece' ? -1 : peBack(null); return n < 0 ? no('วงชิ้นที่จะคืนก่อน แล้วบอกอีกครั้ง') : n ? { say: 'กลับเป็นของผู้นำเสนอแล้ว ลายมือของคุณยังอยู่', act: 'happy' } : no('ตรงนี้ยังเป็นของผู้นำเสนออยู่ คุณยังไม่ได้แก้'); }
  if (q.do === 'piece' && !peSelAll().length) return no('วงชิ้นที่หมายถึงด้วยบ่วงก่อน แล้วบอกอีกครั้ง');
  const run = () => { if (q.do === 'room') peRoomSet(!!q.on); else if (q.do === 'page') pePageSet(q.on); else pePiece(q.on);
    return { say: PE_DID[q.do][q.on ? 1 : 0], act: 'happy' }; };
  if (q.sure) return run();
  return { say: q.on ? 'หมายถึงให้ผู้เข้าร่วมแก้ได้ใช่ไหม' : 'หมายถึงไม่ให้ผู้เข้าร่วมแก้ใช่ไหม', act: 'ask', acts: [['ใช่', run]] };
}
const PEX_X = { hear: peHear, order: peOrder, back: peBack, backPage: peBackPage, backGone: peBackGone, backSel: peBackSel, room: peRoomSet, page: pePageSet, piece: () => pePiece() };

