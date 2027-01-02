/* BURIN part: cmds (loaded when first used) */
/* ---------- finding a command by name (task 2.5): the search box of the menu also lists the app's own commands, so a
   button that sits in a group or in a sheet is found by typing a word of it (for example PDF, สามมิติ, ห้องสด).
   The app does this itself, with no AI: the list is read from the buttons on screen (their names, as translated for the
   language in use, and the short line that explains each), plus a few other words people use for the same thing.
   A command found is run the way its button runs, so nothing new happens behind it ---------- */
/* other words for a command, by the id of its button (both Thai and English, whatever the language of the app) */
const CMD_WORDS = {
  palCall: 'เพื่อน มานี่ มาหา หาย อยู่ไหน companion pet friend call',
  bVxTry: 'เสียง พูด ฟัง ไมค์ ไมโครโฟน สั่ง voice speech microphone',
  bRcTry: 'สามมิติ 3d ภาพ วาด สูตร หมุน แบบจำลอง render picture',
  bExport: 'โปสเตอร์ poster สไลด์ slides pdf ไฟล์ พิมพ์ แบ่งปัน ส่ง export print share',
  bLive: 'สด ถ่ายทอด ห้องสด live class',
  bViewer: 'จอใหญ่ โปรเจกเตอร์ ทีวี จอที่สอง จอสะอาด ต่อสาย สายออกจอ hdmi present projector clean',
  bExam: 'คะแนน การบ้าน แบบฝึก สอบ ข้อสอบ คลัง grades homework exam',
  bConvert: 'ลายมือ ตัวอักษร ocr handwriting',
  bAI: 'ai โจทย์ แบบฝึกหัด quiz',
  bTray: 'โจทย์ quiz',
  bMind: 'สรุป ย่อความ ผังความคิด มายแมพ แผนผัง ผังงาน โฟลว์ชาร์ต ขั้นตอน summary mind map mindmap flowchart flow chart diagram outline',
  bRecall: 'ทบทวน ท่องจำ บัตรคำ การ์ดคำ จำ นึก ปิดคำ flashcard flash card recall remember review memory cover',
  bMove: 'ภาพเคลื่อนไหว แอนิเมชัน อนิเมชัน เคลื่อนไหว ขยับ กระบวนการ วัฏจักร ลำดับ เส้นเวลา ไทม์ไลน์ animation moving process cycle timeline',
  bFull: 'เต็มจอ fullscreen',
  bLoupe: 'แว่นขยาย ขยายเฉพาะจุด ซูม ขยาย ตัวเล็ก มองไม่เห็น magnifier zoom loupe detail',
  geoRul: 'ไม้บรรทัด ตีเส้น เส้นตรง วัดความยาว เรขาคณิต ruler straight line length',
  geoPro: 'ไม้โปรแทรกเตอร์ โปรแทรกเตอร์ โปรแทกเตอร์ ครึ่งวงกลม วัดมุม องศา มุม เรขาคณิต protractor angle degree',
  geoCom: 'วงเวียน วงกลม ส่วนโค้ง รัศมี เรขาคณิต compass circle arc radius',
  bReadPage: 'อ่าน อ่านให้ฟัง ออกเสียง ฟัง เสียงอ่าน สายตา มองไม่เห็น read aloud speak voice listen accessibility',
  rdSet: 'ตัวใหญ่ ตัวหนังสือใหญ่ ตัวเล็ก ขยายตัวอักษร ฟอนต์ เข้ม สายตา อ่านยาก ความเร็วเสียง font size larger text letters bold accessibility',
  bNewPage: 'หน้าใหม่ new page',
  bPages: 'สารบัญ ที่คั่นหน้า ภาพหน้า pages contents bookmark',
  bInsert: 'รูป วิดีโอ กราฟ insert',
  bScan: 'qr คิวอาร์ กล้อง',
  bJoin: 'รหัสห้อง join',
  bMyWorkTop: 'การบ้าน homework',
  iTpl: 'แม่แบบ แบบฟอร์ม คอร์เนลล์ แผนการสอน ใบงาน รายงาน ประชุม template cornell planner',
  flBox: 'ของไหล น้ำ ลม อากาศ กระแส ไหล วน ท่อ ปีก ความดัน แรงลอยตัว ลอย จม เบอร์นูลลี แบร์นูลลี เรย์โนลด์ อุโมงค์ลม fluid flow water wind air wing vortex pressure buoyancy bernoulli reynolds cfd',
  iSim: 'สามมิติ 3d แบบจำลอง simulation',
  iGraph: 'กราฟ graph สมการ',
  iPdf: 'pdf สไลด์',
  iImg: 'รูป ภาพ กล้อง photo image',
  iCalc: 'คำนวณ calculator',
  iStk: 'สติกเกอร์ sticker',
  iRec: 'การทดลอง lab',
  shape: 'สามมิติ 3d ออร์บิทัล วงกลม สี่เหลี่ยม เส้นตรง shape',
  laser: 'ชี้ pointer',
  lasso: 'เลือก select',
  text: 'พิมพ์ กล่องข้อความ text',
  keepSet: 'สำรอง นำคืน ไฟล์สำรอง backup restore',
  expSet: 'สำรอง ส่งออกทั้งบัญชี นำเข้า ย้ายเครื่อง backup export import',
  bReport: 'แจ้งปัญหา รายงานปัญหา บั๊ก ข้อผิดพลาด ผิดปกติ ติดต่อ ช่วยเหลือ ข้อเสนอแนะ แนะนำ bug report problem feedback help support contact',
  bKeys: 'ปุ่มลัด คีย์ลัด แป้นพิมพ์ คีย์บอร์ด shortcut keyboard keys',
  bHelpPage: 'คู่มือ วิธีใช้ ช่วยเหลือ คำถามที่พบบ่อย สอนใช้ ใช้ยังไง manual help guide faq how to',
  bMenuPlan: 'แผน ราคา สมัคร สมาชิก อัปเกรด ซื้อ จ่ายเงิน ยกเลิกการสมัคร กู้คืนการซื้อ plan price pricing subscribe subscription upgrade buy restore',
  bLayers: 'เลเยอร์ ชั้น ลำดับ ซ้อน บังกัน ซ่อนกล่อง ล็อกกล่อง ขึ้นหน้า ไปหลัง layer order arrange hide lock',
  bTour: 'แนะนำปุ่ม สอนใช้ ปุ่มอยู่ตรงไหน เริ่มต้น ผู้ใช้ใหม่ tour guide buttons',
  bSample: 'สมุดตัวอย่าง ตัวอย่าง สอนใช้ เริ่มต้น วิธีใช้ แนะนำ ช่วยเหลือ sample tour help start'
};
/* parts of the settings that are filled in only when the settings are opened: whether they will be there */
const CMD_LATER = {
  rdSet: () => rdCan(),
  keepSet: () => flagOn('keep') && !!S.store && (S.store.kind === 'local' || S.store.kind === 'cloud') && !(window.claude && window.claude.use),
  expSet: () => flagOn('export') && !!S.store && S.store.kind === 'cloud' && !S.student && !S.present && !S.show && !(window.claude && window.claude.use)
};
function cmdNorm(s) {
  let t = String(s || '');
  try { t = t.normalize('NFKC'); } catch (e) { /* old engine */ }
  return t.replace(/[​-‍﻿­]/g, '').replace(/\s+/g, '').toLowerCase();
}
function cmdSeen(b) { return !!b && !b.hidden && (b.classList.contains('ovf') || getComputedStyle(b).display !== 'none'); }
/* every command that can be used on this side now: what it is called, the line that explains it, where it is */
function cmdList() {
  const out = [], seen = new Set();
  const add = (key, label, desc, where, run, wk) => { label = String(label || '').trim(); if (!label || seen.has(key)) return; seen.add(key); out.push({ key, label, desc: String(desc || '').trim(), where, words: CMD_WORDS[wk || key] || '', run }); };
  /* the main bar and its groups */
  const skip = { bMenu: 1, bMore: 1, gMake: 1, gTeach: 1, bDiary: 1, bAllNb: 1, bAIChip: 1, bSide: 1, bAcct: 1 }; /* the last four stand on this bar when it is one row */
  const grp = (b) => { const p = b.parentNode; return p && p.classList && p.classList.contains('tgpop') ? p : null; };
  const bar = [...document.querySelectorAll('.top button[id]')].concat([...document.querySelectorAll('.tgpop > button[id]')]);
  for (const b of bar) {
    if (skip[b.id] || !cmdSeen(b)) continue;
    const p = grp(b), gb = p ? $('#' + p.id.replace(/Pop$/, '')) : null;
    const where = gb ? (gb.getAttribute('aria-label') || '') : 'แถบบน';
    add(b.id, grpLabel(b), b.title && b.title !== grpLabel(b) ? b.title : '', where, () => {
      if (!p) { b.click(); return; }
      const near = gb && !gb.hidden && !gb.classList.contains('ovf') && gb.getBoundingClientRect().width ? gb : $('#bMore');
      grpRun(b, near);
    });
  }
  /* what the insert sheet puts on the page */
  for (const b of document.querySelectorAll('#insSheet .insb')) {
    if (!cmdSeen(b)) continue;
    const t = b.querySelector('b'), d = b.querySelector('span');
    add((b.id || '') + '|' + (t ? t.textContent : ''), t ? t.textContent : b.textContent, d ? d.textContent : '', 'แทรก', () => b.click(), b.id);
  }
  /* the writing tools */
  for (const b of document.querySelectorAll('#dock .tool[data-tool]')) {
    if (!cmdSeen(b)) continue;
    add(b.dataset.tool, b.getAttribute('aria-label'), '', 'แถบเครื่องมือ', () => b.click());
  }
  /* the parts of the menu and the headings of its settings */
  for (const b of document.querySelectorAll('#menuTabs button[data-m]')) {
    if (b.dataset.m === 'nb' || !cmdSeen(b)) continue;
    const l = b.querySelector('.lfull');
    add('m-' + b.dataset.m, l ? l.textContent : b.textContent, '', 'เมนู', () => menuTab(b.dataset.m));
  }
  for (const h of document.querySelectorAll('#menu [data-mp] h3')) {
    const pane = h.closest('[data-mp]'); if (!pane || pane.dataset.mp === 'nb') continue;
    let off = false, part = '';
    for (let e = h.parentElement; e && e !== pane; e = e.parentElement) { if (CMD_LATER[e.id]) { part = e.id; if (!CMD_LATER[e.id]()) off = true; break; } if (e.hidden) { off = true; break; } }
    if (off) continue;
    add('h-' + (part || h.textContent), h.textContent, '', 'เมนู', () => { menuTab(pane.dataset.mp); setTimeout(() => { if (h.scrollIntoView) h.scrollIntoView({ block: 'start' }); }, 30); }, part);
  }
  /* step 5: reporting a problem and the sample notebook run straight away from the search */
  /* task 2.31: the layers of the page, when it has boxes */
  if (flagOn('moving') && !S.show && !S.present && S.pid) add('bMove', 'ภาพเคลื่อนไหวจากหน้านี้', 'ทำเรื่องที่เขียนในหน้านี้ให้เคลื่อนไหวพร้อมคำบรรยาย', 'หน้านี้', () => need('moving').then(() => mgFromPage()).catch(() => {}));
  { const b = $('#bLayers'); if (b && typeof zoOn === 'function' && zoOn() && !S.show && !S.present && S.page && (S.page.items || []).some(zoMine)) add('bLayers', b.textContent, 'ดูและจัดลำดับทุกกล่องของหน้านี้ ซ่อน และล็อก', 'หน้านี้', () => zoOpenPanel()); }
  if (rdCan() && S.pid) add('bReadPage', $('#bReadPage').textContent, 'อ่านข้อความและโจทย์ในหน้าให้ฟังทีละช่วง', 'หน้านี้', () => $('#bReadPage').click());
  if (flagOn('loupe') && !S.show && !S.present && S.pid) add('bLoupe', 'แว่นขยาย', 'ดูเฉพาะจุดโดยยังเห็นทั้งหน้า', 'หน้านี้', () => $('#bLoupe').click());
  if (geoToolOn() && S.pid) for (const [k, n, d] of [['rul', 'ไม้บรรทัด', 'วางบนหน้าแล้วขีดเส้นตามขอบ เห็นความยาว'], ['pro', 'ไม้โปรแทรกเตอร์', 'วางบนมุมแล้วอ่านองศา หรือวาดมุมที่ต้องการ'], ['com', 'วงเวียน', 'ตั้งรัศมีแล้ววาดวงกลมหรือส่วนโค้ง']]) add('geo' + k[0].toUpperCase() + k.slice(1), n, d, 'หน้านี้', () => geoTool(k));
  if (flagOn('fluid') && !S.show && !S.present && S.pid) add('flBox', 'ของไหล', 'น้ำและลมไหลผ่านสิ่งที่วาดหรือวาง ความดัน และแรงลอยตัว', 'แบบจำลอง', withMod('scene', () => { closeSheets(); renderScenePicker($('#scnPick'), 'phys', 'ของไหล'); $('#simSheet').hidden = false; }), 'flBox');
  /* task 9.1: solids and coordinates in space, straight onto the page */
  if (flagOn('solid') && S.pid && !S.show && !S.present) for (const [k, n, d, wd] of SOL_LIST) { add('sol-' + k, n, d, 'รูปทรงสามมิติ', withMod('solid', () => slAdd(k))); out[out.length - 1].words = wd + ' 3d'; }
  /* task 9.15: a board with its parts and program, straight onto the page */
  if (flagOn('maker') && S.pid && !S.show && !S.present) for (const [k, n, d, wd] of MAKER_LIST) { add('bv-' + k, n, d, 'แบบจำลอง', withMod('maker', () => bvNew(k))); out[out.length - 1].words = wd; }
  /* task 9.23: the human body in 3D, straight onto the page */
  if (flagOn('body') && S.pid && !S.show && !S.present) for (const [k, n, d, wd] of BODY_LIST) { add('body-' + k, n, d, 'แบบจำลอง', withMod('body', () => hbAdd(k))); out[out.length - 1].words = wd; }
  /* task 8.23: magnets, coils, motors, transformers, straight onto the page */
  if (flagOn('magnet') && S.pid && !S.show && !S.present) for (const [k, n, d, wd] of MAG_LIST) { add('mag-' + k, n, d, 'แบบจำลอง', withMod('magnet', () => mnAdd(k))); out[out.length - 1].words = wd; }
  if (flagOn('house') && S.pid && !S.show && !S.present) for (const [k, n, d, wd] of HOUSE_LIST) { add('hou-' + k, n, d, 'แบบจำลอง', withMod('house', () => HSH.add(k))); out[out.length - 1].words = wd; }
  /* task 1.4: machines that move, straight onto the page */
  if (ivOn()) { add('invlog', 'บันทึกการประดิษฐ์', 'ทุกรุ่นของชิ้นงานที่เก็บไว้ในสมุดนี้ เทียบ ย้อนกลับ และทำรายงาน', 'ชิ้นงาน', withMod('invlog', () => IV.open())); out[out.length - 1].words = 'รุ่น เวอร์ชัน ประดิษฐ์ โครงงาน ผลทดลอง invention log versions prototype'; }
  if (flagOn('mech') && S.pid && !S.show && !S.present) for (const [k, n, d, wd] of MECH_LIST) { add('mec-' + k, n, d, 'แบบจำลอง', withMod('mech', () => MCH.add(k))); out[out.length - 1].words = wd; }
  if (PALH.on && PALH.call) add('palCall', 'เรียกเพื่อน', 'เพื่อนมาหาทันที', 'เพื่อน', () => PALH.call());
  if (planEntry()) add('bMenuPlan', 'ดูแผนและราคา', '', 'เมนู', planGo);
  for (const id of ['bKeys', 'bTour', 'bHelpPage', 'bReport', 'bSample']) { const b = $('#' + id); if (b && !b.hidden && !$('#helpSet').hidden) add(id, b.textContent, b.title || '', 'เมนู', () => b.click()); }
  return out;
}
/* the commands that have every word typed, the ones whose name starts with it first */
function cmdFind(q, list) {
  const words = String(q || '').trim().split(/\s+/).map(cmdNorm).filter(Boolean);
  if (!words.length) return [];
  const hits = [];
  for (const c of list || cmdList()) {
    const name = cmdNorm(c.label), all = name + ' ' + cmdNorm(c.desc) + ' ' + cmdNorm(c.words);
    if (!words.every((w) => all.indexOf(w) >= 0)) continue;
    const r = name.indexOf(words[0]) === 0 ? 0 : words.every((w) => name.indexOf(w) >= 0) ? 1 : cmdNorm(c.words).indexOf(words[0]) >= 0 ? 2 : 3;
    hits.push([r, hits.length, c]);
  }
  return hits.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 8).map((x) => x[2]);
}
/* the commands found, at the top of the menu's search results; tapping one closes the menu and runs it */
function cmdShow(q, box) {
  box.innerHTML = '';
  const hits = cmdFind(q);
  if (!hits.length) { box.hidden = true; return; }
  box.hidden = false;
  const h = document.createElement('h3'); h.className = 'shelfh findh'; h.textContent = 'คำสั่ง'; box.appendChild(h);
  const list = document.createElement('div'); list.className = 'cmdlist'; list.setAttribute('role', 'list'); box.appendChild(list);
  for (const c of hits) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cmdhit'; b.setAttribute('role', 'listitem'); b.dataset.k = c.key;
    b.innerHTML = '<b></b><small></small>';
    b.querySelector('b').textContent = c.label;
    b.querySelector('small').textContent = c.where ? (c.desc ? c.where + ': ' + c.desc : c.where) : c.desc;
    b.onclick = () => cmdRun(c);
    list.appendChild(b);
  }
}
function cmdRun(c) {
  if (!c) return;
  const inMenu = /^(m-|h-)/.test(c.key);
  if (!inMenu) $('#menu').hidden = true;
  c.run();
}

