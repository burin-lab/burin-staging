/* BURIN part: whatsnew (loaded when first used) */
/* ---------- what is new, after an update (owner 24 Dec 2026, switch "whatsnew") ----------
   One source, app/whatsnew.json (build.py puts it here; help.html is made from the same file). No dates and no list of
   repairs: topics, what one gets, and where it is.
   - after an update nothing jumps up. A small card like the one of the look round (m/tour.js), only when the screen is
     quiet, gone by itself after WN_STAY or as soon as the person does something else. Once for each id
   - ดูสรุป and the button มีอะไรใหม่ in the settings: the topics, closed, each thing with where it is and ลองดู
   - พาดู: at most four real places, only those this person can use
   - later, one tip at the moment of use for the rest (the tips of m/tour.js), once for each thing
   tp-news: the last id told (or the device's first). tp-wn {f: the id before, id, at}: what counts as new here.
   A new device has nothing of this until its next update. Loaded only when there is something to tell */
const WN = {"id": 112, "v": "1.2", "also": "เลื่อนหน้าลื่นขึ้น และใช้หน่วยความจำน้อยลง", "groups": [{"t": "เครื่องมือบนหน้ากระดาษ", "items": [{"k": "geo", "n": 109, "t": "ไม้บรรทัด โปรแทรกเตอร์ วงเวียน", "s": "วางบนหน้า แล้ววัดหรือลากปากกาตามขอบได้", "where": "เครื่องมือ «รูปทรงเรขาคณิต» แท็บ «เรขาคณิต»", "plan": "", "sw": "geo", "go": ["#toolRow .tool[data-tool=\"shape\"]", "[data-geo]"], "tour": 1, "tip": "[data-geo]"}, {"k": "loupe", "n": 92, "t": "แว่นขยาย ดูเฉพาะจุด", "s": "ขยายจุดเดียว โดยยังเห็นทั้งหน้า และเขียนในแว่นได้", "where": "ปุ่ม «แว่นขยาย ดูเฉพาะจุด» ข้างเลขหน้า", "plan": "", "sw": "loupe", "go": ["#bLoupe"], "tip": "#bLoupe"}, {"k": "layers", "n": 80, "t": "เลเยอร์ของหน้า", "s": "เรียงลำดับ ซ่อน และล็อกกล่องบนหน้าได้", "where": "ลิ้นชักหน้า แล้ว «เลเยอร์ของหน้านี้»", "plan": "", "sw": "zorder", "go": ["#bPages", "#bLayers"], "done": "#zoPanel", "tip": "#sgbArr"}, {"k": "tpl", "n": 90, "t": "แม่แบบหน้าพร้อมเขียน", "s": "คอร์เนลล์ แผนการจัดการเรียนรู้ ใบงาน และแบบอื่น เป็นภาษาไทยหรืออังกฤษ", "where": "«แทรก» แล้ว «แม่แบบหน้า»", "plan": "", "sw": "tpl", "go": ["#bInsert", "#iTpl"], "done": "#tplSheet", "tour": 4, "tip": "#bInsert", "when": "empty"}]}, {"t": "ภาพ กราฟ และสื่อ", "items": [{"k": "gfit", "n": 97, "t": "กราฟจากเส้นที่วาดเอง", "s": "วาดกราฟด้วยมือ แล้วได้กราฟจริง พร้อมแถบเลื่อนค่า", "where": "วงเลือกกราฟ แล้วแตะ «กราฟปรับค่าได้»", "plan": "", "sw": "gfit", "go": ["#toolRow .tool[data-tool=\"lasso\"]", "#sGfit"], "late": 1, "tip": "#sGfit"}, {"k": "finder", "n": 103, "t": "ผู้ช่วยหาสื่อของเรื่อง", "s": "หาภาพและแบบจำลองให้ตรงเรื่องในหน้า หรือในสไลด์", "where": "ปุ่มรูปภาพข้างเลขหน้า หรือ «หาสื่อของเรื่องในหน้า» ในหัวข้อ «ช่วยเหลือ»", "plan": "finder", "sw": "finder", "go": ["#bMenu", "#menuTabs [data-m=\"set\"]", "#bFindMedia"], "late": 1, "side": "t"}, {"k": "imgen", "n": 84, "t": "รูป AI เหมือนจริงขึ้น", "s": "รูปอวัยวะ เซลล์ หรืออุปกรณ์ ทำเป็นภาพเหมือนจริง พร้อมป้ายไทย", "where": "หลัง «สร้างรูป» หรือ «วาดใหม่» แตะ «ทำเป็นภาพเหมือนจริง»", "plan": "", "sw": "imgen"}, {"k": "depth", "n": 94, "t": "สัตว์สามมิติเดินเข้าออกหน้า", "s": "สัตว์เดินลึกเข้าไป ลอดหลังกล่อง แล้วกลับออกมาหาเรา", "where": "เครื่องมือรูปทรง แท็บ «สัตว์»", "plan": "", "sw": "andepth"}]}, {"t": "ภาพที่เคลื่อนที่ได้", "items": [{"k": "moving", "n": 110, "t": "ภาพเคลื่อนไหวจากข้อความ", "s": "ได้ภาพกระบวนการหรือกฎที่เคลื่อนที่ได้ พร้อมคำบรรยายทีละขั้น", "where": "เลือกข้อความที่พิมพ์ แล้วแตะ «เคลื่อนที่ได้»", "plan": "", "sw": "moving", "go": ["#toolRow .tool[data-tool=\"lasso\"]", "#sAnim"], "late": 1, "tip": "#sAnim", "when": "words"}, {"k": "circuit", "n": 110, "t": "วงจรไฟฟ้าที่ทำงานได้", "s": "วาดหรือพิมพ์วงจร แล้วเห็นกระแสเดิน หลอดไฟสว่าง และค่าจากมิเตอร์", "where": "เครื่องมือ «รูปทรงเรขาคณิต» แท็บ «เฉพาะวิชา» แล้ว «วงจรไฟฟ้า»", "plan": "", "sw": "circuit"}, {"k": "magnet", "n": 110, "t": "แม่เหล็กและมอเตอร์ที่เคลื่อนที่ได้", "s": "ลากแม่เหล็กผ่านขดลวด แล้วเห็นกระแสเหนี่ยวนำทันที", "where": "«แทรก» แล้ว «แบบจำลองการทดลอง» หมวดฟิสิกส์", "plan": "", "sw": "magnet"}, {"k": "fluid", "n": 110, "t": "น้ำและลมที่ไหลได้จริง", "s": "วาดด้วยปากกาในกล่อง แล้วน้ำหรือลมไหลอ้อมสิ่งที่วาด", "where": "«แทรก» แล้ว «แบบจำลองการทดลอง» หมวดฟิสิกส์", "plan": "", "sw": "fluid"}]}, {"t": "สรุป ทบทวน และอ่านง่าย", "items": [{"k": "mindmap", "n": 110, "t": "สรุปและทำผังจากสมุด", "s": "ได้สรุป ผังความคิด หรือผังงาน จากหน้าที่เลือก", "where": "«ต่อยอดจากหน้า» แล้ว «สรุปและทำผัง»", "plan": "mindmap", "sw": "mindmap", "go": ["#gMake", "#bMind"], "done": "#mmSheet", "tour": 3, "tip": "#gMake", "when": "pages3"}, {"k": "recall", "n": 109, "t": "ทวนความจำจากสมุด", "s": "ปิดส่วนที่อยากจำ แล้วลองนึกก่อนเปิดดู", "where": "«ต่อยอดจากหน้า» แล้ว «ทวนความจำ»", "plan": "", "sw": "recall", "go": ["#gMake", "#bRecall"], "done": "#rlSheet", "tour": 2, "tip": "#sHide"}, {"k": "speak", "n": 109, "t": "อ่านออกเสียงและตัวอักษรใหญ่", "s": "ฟังหน้า ส่วนที่เลือก หรือโจทย์ และขยายตัวอักษรของเมนูได้", "where": "ลิ้นชักหน้า แถบ «หน้านี้» หรือการตั้งค่า หัวข้อ «อ่านออกเสียงและขนาดตัวอักษร»", "plan": "", "sw": "speak", "go": ["#bMenu", "#menuTabs [data-m=\"set\"]", "#rdSet"], "late": 1, "tip": "#sSay"}]}, {"t": "สอนและห้องเรียนสด", "items": [{"k": "hand", "n": 104, "t": "ยกมือในห้องเรียนสด", "s": "ผู้เข้าร่วมยกมือได้ในแตะเดียว", "where": "ปุ่ม «ยกมือ» ที่ป้ายห้อง", "plan": "", "sw": "raisehand"}, {"k": "ask", "n": 104, "t": "ถามด่วนและสุ่มชื่อ", "s": "ถามแล้วเห็นผลทันที และสุ่มคนตอบโดยไม่ซ้ำจนครบ", "where": "«สอนและนำเสนอ» แล้ว «ห้องเรียนสด» หัวข้อ «ถามด่วน» และ «สุ่มชื่อ»", "plan": "", "sw": "quickask", "go": ["#gTeach", "#bLive"], "done": "#liveSheet", "side": "t"}, {"k": "deck", "n": 110, "t": "สไลด์จากหน้าที่เลือก", "s": "เลือกหน้าจากสมุดเล่มยาว แล้วทำเป็นสไลด์ พร้อมหาสื่อประกอบ", "where": "«ส่งออก» แล้ว «สร้างสไลด์จากสมุดเล่มนี้»", "plan": "", "sw": "deckpages", "go": ["#bExport", "#bDeck"], "done": "#deckSheet", "side": "t", "tip": "#bExport", "when": "pages3"}]}, {"t": "เพื่อนในแอป", "items": [{"k": "pal", "n": 95, "t": "เพื่อนตัวเล็กในสมุด", "s": "เดินบนลายมือ คุยได้ เล่นด้วยได้ และหลบเมื่อคุณเขียน", "where": "การตั้งค่า หัวข้อ «เพื่อนในแอป» ปุ่ม «รับเพื่อน»", "plan": "", "sw": "pal", "go": ["#bMenu", "#menuTabs [data-m=\"set\"]", "#palBox"]}, {"k": "palhand", "n": 102, "t": "บอกเพื่อนให้จัดของบนหน้า", "s": "ย้าย จัดเรียง เปลี่ยนสี หรือลบบางส่วนของรูป เลิกทำได้", "where": "แตะที่เพื่อน แล้วแตะ «คุย»", "plan": "palhand", "sw": "palhand"}, {"k": "palvoice", "n": 96, "t": "เรียกชื่อเพื่อนแล้วสั่งสมุด", "s": "เช่น หน้าถัดไป หรือ ขอปากกาสีแดง โดยไม่ต้องวางปากกา", "where": "แตะที่เพื่อน แล้วแตะ «คุย» กดไมโครโฟน", "plan": "", "sw": "voicedo"}, {"k": "palshelf", "n": 111, "t": "บอกเพื่อนให้ดูแลสมุด", "s": "สร้าง ตั้งชื่อ เปิด จัดหน้า และเตรียมส่งออก ลบแล้วกู้คืนได้", "where": "แตะที่เพื่อน แล้วแตะ «คุย»", "plan": "", "sw": "palshelf"}]}, {"t": "AI ที่ไว้ใจได้ขึ้น", "items": [{"k": "aicheck", "n": 92, "t": "ตรวจสิ่งที่ AI สร้าง", "s": "แอปคิดเลขซ้ำให้ จุดที่ต้องดูมีป้าย และแก้ได้ในแตะเดียว", "where": "ขึ้นเองในโจทย์และเฉลยที่ AI สร้าง", "plan": "", "sw": "aicheck"}, {"k": "aiout", "n": 110, "t": "คีย์ AI ออกไปพร้อมบัญชี", "s": "ออกจากระบบแล้ว คีย์ของบัญชีไม่ค้างในเครื่องที่ใช้ร่วมกัน", "where": "ทำให้เองเมื่อออกจากระบบ", "plan": "", "sw": "aiout"}, {"k": "ailock", "n": 93, "t": "ล็อกโมเดล AI ได้", "s": "เลือกโมเดลของแต่ละงานไว้ แอปจะไม่เปลี่ยนให้เอง", "where": "การตั้งค่า หัวข้อ «ผู้ช่วย AI»", "plan": "", "sw": "ailock"}, {"k": "palsee", "n": 112, "t": "ถามเพื่อนเรื่องรูปและ PDF", "s": "เพื่อนเห็นลายมือ รูป และ PDF ในหน้า สรุปหรือเทียบหลายหน้าได้", "where": "แตะที่เพื่อน แล้วแตะ «คุย»", "plan": "", "sw": "palsee"}]}, {"t": "iPad คอมพิวเตอร์ และภาษา", "items": [{"k": "ipad", "n": 91, "t": "iPad แบ่งจอและแป้นพิมพ์", "s": "แบ่งจอแล้วเครื่องมือครบ แป้นบนจอไม่บังช่องพิมพ์ และมีปุ่มลัด", "where": "ดูปุ่มลัดได้ในหัวข้อ «ช่วยเหลือ»", "plan": "", "sw": "ipadkeys"}, {"k": "lang", "n": 110, "t": "ภาษาจีน ลาว และเวียดนาม", "s": "เลือกได้เลย โดยไม่ต้องมี AI", "where": "เมนู แท็บ «ภาษา การเขียน และจอ»", "plan": "", "sw": "langpack", "go": ["#bMenu", "#menuTabs [data-m=\"set\"]", "#langBox"]}, {"k": "desktop", "n": 93, "t": "ใช้บนคอมสะดวกขึ้น", "s": "คลิกขวาเพื่อคัดลอกและวาง ลากไฟล์มาวางในแอปได้", "where": "คลิกขวาที่หน้า หรือลากรูปและ PDF จากคอม", "plan": "", "sw": "desktop"}]}]};
const WN_STAY = 15000;
const wnItems = () => [].concat(...WN.groups.map((g) => g.items));
/* on this device and for this side; a thing whose switch is off is not spoken of */
const wnShown = (it) => flagOn(it.sw) && !(it.side === 't' && isStudentSide());
const wnMine = (it) => !it.plan || planOn(it.plan);
const wnGet = () => { try { return JSON.parse(store_ls.get('tp-wn') || 'null') || null; } catch (e) { return null; } };
const wnFresh = () => { const w = wnGet(); return w ? wnItems().filter((it) => it.n > w.f && wnShown(it)) : []; };
const wnPlain = (s) => String(s || '').replace(/[«»]/g, '');
/* can the way there be shown from here: it starts on something on the screen, and its end is not a button that is shut */
function wnReach(it) {
  if (!it.go || !wnShown(it) || !wnMine(it)) return false;
  const a = $(it.go[0]), z = $(it.go[it.go.length - 1]);
  if (!a || a.hidden || (!a.getClientRects().length && !a.classList.contains('ovf'))) return false;
  return !!it.late || (!!z && !z.hidden);
}
const wnStep = (it) => ({ k: it.k, t: it.t, s: it.s, go: it.go, done: it.done });
const wnTourList = () => wnFresh().filter(wnReach).sort((a, b) => (a.tour || 99) - (b.tour || 99)).slice(0, 4);
/* a thing that has been shown needs no tip later */
function wnSeen(list) {
  let o = null; try { o = JSON.parse(store_ls.get('tp-tr') || 'null'); } catch (e) { /* none */ } if (!o) return;
  o.seen = o.seen || {}; for (const it of list) o.seen['wn-' + it.k] = 1; store_ls.set('tp-tr', JSON.stringify(o));
}
function wnGuide(list) { if (!list.length) return; closeSheets(); $('#menu').hidden = true; need('tour').then(() => { wnSeen(list); uz('wn-tour'); trGuide(list.map(wnStep)); }).catch(() => {}); }
function wnTips() {
  const w = wnGet(); if (!w) return;
  trAddTips(wnItems().filter((it) => it.n > w.f && it.tip && wnShown(it) && wnMine(it)).map((it) => ({ id: 'wn-' + it.k, t: it.t, s: it.s, at: it.tip, when: it.when })));
}

/* ---------- after an update ---------- */
/* seen: the last id told on this device, lower than the one of this release */
function wnCheck(seen) {
  let w = wnGet(); if (!w || w.id !== WN.id) { w = { f: w && seen < w.id ? w.f : seen, id: WN.id, at: now() }; store_ls.set('tp-wn', JSON.stringify(w)); }
  const fresh = wnFresh(), told = () => store_ls.set('tp-news', String(WN.id));
  if (!fresh.length) { told(); return; } /* nothing here is new to this person */
  if (!trOn()) return;
  return need('tour').then(() => {
    /* the tips of somebody who had the app before: the beginner's ones stay away, and the first of the new ones waits */
    let o = null; try { o = JSON.parse(store_ls.get('tp-tr') || 'null'); } catch (e) { /* none */ }
    if (!o) o = { st: 'done', seen: { anim: 1, solve: 1, find: 1, export: 1 } };
    if (o.st !== 'done') return; /* in the middle of the first look round: next time */
    o.tip = now(); store_ls.set('tp-tr', JSON.stringify(o));
    if (isStudentSide()) return; /* the card waits for the presenter's side; the tips and the button are there for both */
    let tries = 0; const wait = () => {
      if (+store_ls.get('tp-news') >= WN.id) return;
      if (trOn() && !P.size && !PF.on && !$('#trCard') && Date.now() - (S.penUpAt || 0) > 1500 && trFree(false)) { told(); wnCard(fresh.length); return; }
      if (++tries < 45) setTimeout(wait, 2000);
    }; wait();
  });
}
function wnCard(n) {
  let el = null, tm = 0;
  const off = (e) => {
    if (e && e.type === 'pointerdown' && el && el.contains(e.target)) return;
    clearTimeout(tm); document.removeEventListener('pointerdown', off, true); document.removeEventListener('keydown', off, true); document.removeEventListener('wheel', off, true);
    if (el && $('#trCard') === el) trHide(); el = null;
  };
  const acts = [['ดูสรุป', () => { off(); wnSheet(true); }, false, 'wnSum']];
  if (wnTourList().length) acts.push(['พาดู', () => { off(); wnGuide(wnTourList()); }, true, 'wnTour']); else acts[0][2] = true;
  trShow({ t: 'แอปใหม่กว่าเดิม', s: 'มีของใหม่ ' + n + '\u00a0เรื่อง', at: null, acts }); el = $('#trCard'); if (!el) return; el.dataset.wn = WN.id; uz('wn-card');
  document.addEventListener('pointerdown', off, true); document.addEventListener('keydown', off, true); document.addEventListener('wheel', off, true);
  const pid = S.pid, t0 = Date.now(), watch = () => {
    if (!el) return; if ($('#trCard') !== el || Date.now() - t0 > WN_STAY || P.size || PF.on || S.pid !== pid || !trFree(false)) { off(); return; }
    tm = setTimeout(watch, 250);
  }; watch();
}

/* ---------- the summary ---------- */
function wnStyle() {
  if ($('#wnCss')) return; const s = document.createElement('style'); s.id = 'wnCss';
  s.textContent = '#newsSheet .wng{border:1px solid var(--line);border-radius:14px;margin:0 0 8px;background:var(--surface)}#newsSheet .wng summary{display:flex;align-items:center;gap:10px;min-height:48px;padding:6px 14px;cursor:pointer;font-weight:600;font-size:17px;line-height:1.45;list-style:none}#newsSheet .wng summary::-webkit-details-marker{display:none}'
    + '#newsSheet .wng summary .wnc{margin-left:auto;font-weight:400;font-size:14px;color:var(--muted);white-space:nowrap}#newsSheet .wng summary::after{content:"";flex:none;width:8px;height:8px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg)}#newsSheet .wng[open] summary::after{transform:rotate(-135deg)}'
    + '#newsSheet .wni{display:flex;align-items:center;gap:10px;padding:10px 14px;border-top:1px solid var(--line)}#newsSheet .wnx{flex:1;min-width:0}#newsSheet .wni b{display:block;font-size:16px;line-height:1.45}#newsSheet .wni p{margin:2px 0 0;font-size:15px;line-height:1.55}#newsSheet .wni small{display:block;margin-top:2px;font-size:14px;line-height:1.55;color:var(--muted)}#newsSheet .wni .btn{flex:none;min-height:44px;white-space:nowrap}#newsSheet .nw{white-space:nowrap}#newsSheet .wnalso{margin:10px 2px 4px;font-size:15px;line-height:1.55}';
  document.head.appendChild(s);
}
/* Thai breaks only at its spaces; another language is one text, translated as a whole */
function wnWords(tag, cls, t) {
  const el = document.createElement(tag); if (cls) el.className = cls;
  if (UI_LANG !== 'th') { el.textContent = t; return el; }
  String(t).split(/ (?!ๆ)/).forEach((w, i) => { if (i) el.append(' '); const q = document.createElement('span'); q.className = 'nw'; q.textContent = w; el.append(q); }); return el;
}
/* fresh: only what is new to this device (from the card). Without it: the whole of this release */
function wnSheet(fresh) {
  wnStyle(); const body = $('#newsBody'); body.textContent = ''; const had = $('#bNewsHelp'); if (had) had.remove(); const only = fresh ? wnFresh() : null;
  for (const g of WN.groups) {
    const L = g.items.filter((it) => wnShown(it) && (!only || only.includes(it))); if (!L.length) continue;
    const d = document.createElement('details'); d.className = 'wng'; const h = document.createElement('summary'); h.append(wnWords('span', '', g.t), wnWords('span', 'wnc', L.length + '\u00a0เรื่อง')); d.append(h);
    for (const it of L) {
      const row = document.createElement('div'), x = document.createElement('div'); row.className = 'wni'; row.dataset.k = it.k; x.className = 'wnx';
      x.append(wnWords('b', '', it.t), wnWords('p', '', it.s), wnWords('small', 'wnw', wnPlain(it.where)));
      if (!wnMine(it)) x.append(wnWords('small', 'wnp', 'ใช้ได้ในแผน ' + planWhere(it.plan)));
      row.append(x);
      if (trOn() && wnReach(it)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'ลองดู'; b.onclick = () => wnGuide([it]); row.append(b); }
      d.append(row);
    }
    body.append(d);
  }
  if (!body.firstChild) body.append(wnWords('div', 'note', 'ยังไม่มีรายการ'));
  else body.append(wnWords('p', 'wnalso', WN.also));
  if (flagOn('helppage')) {
    const a = document.createElement('button'); a.type = 'button'; a.className = 'btn'; a.id = 'bNewsHelp'; a.textContent = 'ดูวิธีใช้';
    a.onclick = () => { try { window.open(siteBase().replace(/[^/]*$/, '') + 'help.html#new', '_blank', 'noopener'); } catch (e) { /* none */ } }; $('#bNewsOk').parentNode.append(a);
  }
  closeSheets(); $('#menu').hidden = true; $('#newsSheet').hidden = false;
}

