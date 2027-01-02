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
const WN = {"id": 185, "v": "1.4.1", "also": "เมนูแทรกเป็นระเบียบ เพื่อนมีท่าทางมากขึ้น และห้องสดเข้าได้แม้เน็ตปิดกั้น", "groups": [{"t": "ถ่ายรูปและห้องสด", "items": [{"k": "photoq", "n": 185, "t": "ถ่ายโจทย์แล้วให้ AI อ่านและเฉลย", "s": "ปรับภาพให้ตรงและชัดในเครื่อง แก้ผลที่อ่านได้ ใช้ได้ทุกแผน", "where": "«แทรก» แล้ว «ถ่ายโจทย์ เอกสาร กระดาน»", "plan": "", "sw": "photoq"}, {"k": "palcam", "n": 185, "t": "บอกเพื่อนให้ช่วยถ่ายรูป", "s": "แนะนำมุม ถ่ายให้เมื่อนิ่ง และถ่ายแบบขาวดำ นับถอยหลัง หรือหลายรูป", "where": "บอกเพื่อนว่า ช่วยเลือกมุมถ่ายให้หน่อย", "plan": "", "sw": "palcam"}, {"k": "partedit", "n": 185, "t": "ผู้เข้าร่วมแก้สำเนาของตัวเองได้", "s": "ย้าย ลบ หรือแก้สิ่งที่ผู้นำเสนอส่งมา หน้าของผู้นำเสนอไม่เปลี่ยน และปิดได้", "where": "เปิดห้องเรียนสด แล้วดูที่ ผู้เข้าร่วมแก้ได้", "plan": "", "sw": "partedit", "side": "t"}, {"k": "palvisit", "n": 185, "t": "เพื่อนไปหาผู้เข้าร่วมในห้องเรียนสด", "s": "ไปเฉพาะเมื่อผู้นำเสนอสั่ง ฝากบอกทั้งห้องได้ และเรียกกลับได้ทันที", "where": "บอกเพื่อนว่า ไปหาผู้เข้าร่วม", "plan": "", "sw": "palvisit", "side": "t"}]}, {"t": "แก้จากที่เขียนและที่บอก", "items": [{"k": "inkorder", "n": 184, "t": "เขียนทับชิ้นงานเพื่อแก้", "s": "วงแล้วเจาะรู ลากลูกศรแล้วยืด หรือเขียนตัวเลขแล้วเปลี่ยนขนาด", "where": "เขียนบนชิ้นงาน แล้วใช้นิ้วแตะที่ชิ้นงาน", "plan": "palhand", "sw": "inkorder"}, {"k": "ops", "n": 184, "t": "บอกเพื่อนให้แก้แบบจำลอง", "s": "เปลี่ยนค่าในวงจร แม่เหล็ก ลม และบอร์ด ด้วยการพูดหรือพิมพ์", "where": "แตะที่เพื่อน แล้วแตะ «คุย»", "plan": "palhand", "sw": "palmake"}, {"k": "liftmore", "n": 184, "t": "ต่อยอดชิ้นที่ถอดแบบจากรูป", "s": "เปลี่ยนสีหรือวัสดุ ดูลมไหลผ่าน ผ่าครึ่ง และเขียนแบบได้", "where": "บอกเพื่อนว่า เป่าลมใส่ชิ้นนี้", "plan": "palhand", "sw": "liftmore"}, {"k": "onerow", "n": 184, "t": "แถบบนเหลือแถวเดียว หน้ากระดาษสูงขึ้น", "s": "ปุ่มเรียงลำดับเดิม ชี้หรือแตะค้างที่ปุ่ม แล้วเห็นชื่อ", "where": "การตั้งค่า หัวข้อ การเขียนและจอ «แสดงชื่อปุ่ม»", "plan": "", "sw": "onerow"}]}, {"t": "นักประดิษฐ์และการพาชม", "items": [{"k": "house", "n": 185, "t": "ออกแบบบ้านแล้วเดินชมข้างใน", "s": "ลากผนังและเฟอร์นิเจอร์ขนาดจริง ดูแดดตามเวลา และได้ผังกับรูปด้าน", "where": "«แทรก» แล้ว «แบบจำลองการทดลอง»", "plan": "", "sw": "house", "go": ["#bInsert", "#iSim"], "done": "#simSheet"}, {"k": "mech", "n": 184, "t": "เฟือง สายพาน และกลไกที่หมุนจริง", "s": "เห็นความเร็ว ทิศ และแรงบิด ต่อกันเป็นเครื่อง และขับด้วยบอร์ดได้", "where": "«แทรก» แล้ว «แบบจำลองการทดลอง»", "plan": "", "sw": "mech", "go": ["#bInsert", "#iSim"], "done": "#simSheet", "tour": 1}, {"k": "paltour", "n": 184, "t": "เพื่อนพาชมสิ่งที่อยู่ในหน้า", "s": "พาดูทีละส่วนพร้อมเสียง และเดินนำในบ้านจำลองไปทีละห้อง", "where": "บอกเพื่อนว่า พาชมชิ้นนี้ หรือ พาเดินในบ้าน", "plan": "palhand", "sw": "paltour"}, {"k": "invlog", "n": 184, "t": "บันทึกการประดิษฐ์", "s": "เก็บทุกรุ่นของแบบ พร้อมเหตุที่แก้และผลทดสอบ เทียบและย้อนกลับได้", "where": "บอกเพื่อนว่า เก็บรุ่นนี้", "plan": "", "sw": "invlog"}]}, {"t": "วาดแล้วเคลื่อนที่ได้", "items": [{"k": "named", "n": 148, "t": "วาดแล้วทำงานเหมือนของจริง", "s": "วาดไฟ น้ำแข็ง หรือแม่เหล็ก เขียนชื่อไว้ข้าง ๆ แล้วดูผลตามฟิสิกส์", "where": "วงสิ่งที่วาด แล้วแตะ «เคลื่อนที่ได้»", "plan": "", "sw": "named", "go": ["#toolRow .tool[data-tool=\"lasso\"]", "#sAnim"], "late": 1, "tour": 2, "tip": "#sAnim"}, {"k": "flow", "n": 158, "t": "ลมและน้ำไหลรอบสิ่งที่วาด", "s": "ย้ายต้นลมได้ เลือกให้มีหัวลูกศรหรือไม่มีก็ได้", "where": "วงสิ่งที่วาด แล้วแตะ «เคลื่อนที่ได้»", "plan": "", "sw": "fluid"}, {"k": "lasso", "n": 126, "t": "วงจรและแม่เหล็กจากลายมือ", "s": "วาดวงจรหรือแม่เหล็ก แล้วใช้งานได้ตรงที่วาด", "where": "วงสิ่งที่วาด แล้วแตะ «เคลื่อนที่ได้»", "plan": "", "sw": "lassomodel"}, {"k": "livelay", "n": 121, "t": "ภาพเคลื่อนไหวใต้ลายมือ", "s": "เพื่อนเสนอภาพตามเรื่องในหน้า วางแล้วไม่บังลายมือ", "where": "บอกเพื่อนว่า เพิ่มภาพเคลื่อนไหวให้หน้านี้", "plan": "", "sw": "livelay"}]}, {"t": "สามมิติและห้องประดิษฐ์", "items": [{"k": "manylift", "n": 185, "t": "ประกอบหลายรูปเป็นชิ้นสามมิติ", "s": "ใช้รูปหลายมุมหรือรูปทีละชิ้นส่วน แยกรูปที่ไม่เกี่ยวให้เอง แล้วสั่งแก้ต่อได้", "where": "วงหลายรูป แล้วแตะ «เป็นสามมิติ»", "plan": "palhand", "sw": "manylift"}, {"k": "body", "n": 146, "t": "ร่างกายคนสามมิติ", "s": "ลอกดูทีละชั้น และดูหัวใจ การหายใจ และข้อต่อทำงาน", "where": "«แทรก» แล้ว «แบบจำลองการทดลอง» หมวดชีววิทยา", "plan": "", "sw": "body", "go": ["#bInsert", "#iSim"], "done": "#simSheet", "tour": 4, "tip": "#bInsert", "when": "empty"}, {"k": "solid", "n": 163, "t": "ชิ้นสามมิติจากที่วาดหรือจากรูป", "s": "หมุน ตัด วัด และทดสอบวัสดุได้ การถอดแบบจากรูปใช้ AI และอยู่ในแผนผู้สร้างสื่อ", "where": "วงสิ่งที่วาดหรือรูป แล้วแตะ «เป็นสามมิติ»", "plan": "", "sw": "sketch3", "go": ["#toolRow .tool[data-tool=\"lasso\"]", "#sSol3"], "late": 1, "tip": "#sSol3"}, {"k": "maker", "n": 116, "t": "บอร์ดและโค้ด", "s": "ต่อวงจร เขียนโปรแกรม แล้วเล่นในหน้าสมุดได้", "where": "«แทรก» แล้ว «แบบจำลองการทดลอง» หมวดฟิสิกส์", "plan": "", "sw": "maker"}]}, {"t": "นำเสนอและส่งออก", "items": [{"k": "poster", "n": 159, "t": "โปสเตอร์และสไลด์แบบ BURIN", "s": "หัวเรื่อง สี และของตกแต่งเข้ากับเรื่องในหน้า แก้ต่อได้", "where": "«ส่งออก» แล้ว «โปสเตอร์หรือสไลด์แบบ BURIN»", "plan": "", "sw": "poster", "go": ["#bExport", "#expFmt [data-v=\"poster\"]"], "late": 1, "tour": 3, "tip": "#bExport", "when": "pages3"}, {"k": "paldeck", "n": 129, "t": "บอกเพื่อนให้แก้สไลด์", "s": "เปลี่ยนข้อความ สี และแบบด้วยคำพูด ย้อนกลับได้ทุกขั้น", "where": "เปิดสไลด์ไว้ แล้วบอกเพื่อน", "plan": "", "sw": "paldeck"}, {"k": "palshow", "n": 149, "t": "เพื่อนช่วยนำเสนอ", "s": "ชี้ทีละจุดและพูดให้ฟัง แตะจอแล้วหยุดทันที", "where": "บอกเพื่อนว่า ช่วยนำเสนอหน้านี้", "plan": "palhand", "sw": "palshow", "side": "t"}, {"k": "proto", "n": 169, "t": "สร้างโปรแกรมจากที่เขียน", "s": "เขียนว่าอยากได้โปรแกรมอะไร หรือวาดหน้าจอ แล้วกดใช้ในหน้าได้ทันที", "where": "ใช้บ่วงเลือกวงไว้ แล้วแตะ «สร้างโปรแกรม»", "plan": "proto", "sw": "proto"}]}, {"t": "เพื่อนในแอป", "items": [{"k": "palhabit", "n": 185, "t": "เพื่อนรู้ว่าคุณชอบแบบไหน", "s": "ตอบสั้นหรือยาวตามที่ชอบ และเรียงสิ่งที่ใช้บ่อยไว้ก่อน ดู ลบ หรือปิดได้ทุกข้อ", "where": "แตะที่เพื่อน แล้วแตะ «สิ่งที่จำได้»", "plan": "", "sw": "palhabit", "side": "t"}, {"k": "palflow", "n": 140, "t": "คุยกับเพื่อนด้วยเสียงได้ต่อเนื่อง", "s": "ตอบเร็วขึ้น พูดแทรกได้ และไม่มีกล่องพิมพ์มาบัง", "where": "แตะที่เพื่อน แล้วแตะ «คุย» กดไมโครโฟน", "plan": "", "sw": "palflow"}, {"k": "palcan", "n": 147, "t": "บอกเพื่อนให้เปิดเครื่องมือ", "s": "เรียกแบบจำลอง แม่แบบ หรือเครื่องมือ ด้วยการพูดหรือพิมพ์", "where": "แตะที่เพื่อน แล้วแตะ «คุย»", "plan": "", "sw": "palcan"}, {"k": "paldraw", "n": 127, "t": "เพื่อนวาดรูปและทำให้เคลื่อนที่", "s": "วาดรูปจากโจทย์ หรือให้ภาพที่วาดเคลื่อนที่ตามที่บอก", "where": "แตะที่เพื่อน แล้วแตะ «คุย»", "plan": "", "sw": "paldraw"}]}, {"t": "โจทย์และ AI", "items": [{"k": "situ", "n": 150, "t": "โจทย์วิเคราะห์สถานการณ์", "s": "อ่านเรื่อง ตาราง หรือกราฟ แล้วตอบหลายข้อ แนว PISA", "where": "แผ่นห้องเรียนและโจทย์ หัวข้อ ความยาก", "plan": "", "sw": "situ"}, {"k": "hard", "n": 152, "t": "ข้อยากใหม่หลายวิชา", "s": "ติดระดับใหม่ตามความยากจริง และเลือกความยากได้", "where": "แผ่นห้องเรียนและโจทย์ หัวข้อ ความยาก", "plan": "", "sw": "posnlevel"}, {"k": "aieasy", "n": 182, "t": "เปิดใช้ AI ได้ในปุ่มเดียว", "s": "ไม่ต้องสมัครบริการอื่น บอกราคาก่อนซื้อ และเห็นว่าเหลือเท่าไร", "where": "การตั้งค่า หัวข้อ «ผู้ช่วย AI»", "plan": "", "sw": "aieasy"}, {"k": "palfix", "n": 163, "t": "บอกเพื่อนให้แก้ภาพและข้อความ", "s": "แก้ที่ของเดิม ส่วนอื่นเหมือนเดิม ย้อนกลับได้", "where": "แตะที่เพื่อน แล้วแตะ «คุย»", "plan": "palhand", "sw": "palfix"}]}, {"t": "ใช้สะดวกขึ้น", "items": [{"k": "pdfquick", "n": 178, "t": "นำเข้า PDF แล้วเปิดเร็วขึ้น", "s": "เขียนได้เลย ไฟล์ส่งขึ้นคลาวด์ให้เองระหว่างใช้", "where": "«แทรก» แล้ว «นำเข้า PDF»", "plan": "", "sw": "pdfquick"}, {"k": "inkfine", "n": 128, "t": "เส้นสั้นตรงกับที่เขียนมากขึ้น", "s": "เส้นเล็กและเส้นบางคงรูปหลังยกปากกา เห็นชัดเมื่อต่อจอใหญ่", "where": "ทำให้เองเมื่อเขียน", "plan": "", "sw": "inkfine"}, {"k": "phone", "n": 157, "t": "ปุ่มบนมือถือแตะง่ายขึ้น", "s": "แตะกราฟหรือแบบจำลอง แล้วปุ่มขึ้นใต้ภาพ ขนาดพอดีนิ้ว", "where": "แตะที่ภาพบนมือถือ", "plan": "", "sw": "mobile"}, {"k": "sharein", "n": 184, "t": "ส่งของจากแอปอื่นมาใช้ได้ทันที", "s": "รูป ไฟล์ ตาราง ข้อความ หรือลิงก์ เลือกหน้าปลายทาง หรือใช้กับฟังก์ชันได้เลย", "where": "ในแอปอื่น แตะแชร์ แล้วเลือก BURIN ของที่ยังไม่วางอยู่ใน «แทรก»", "plan": "", "sw": "sharein"}]}]};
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

