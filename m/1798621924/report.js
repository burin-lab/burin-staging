/* BURIN part: report (loaded when first used) */
/* ---------- report a problem (step 5, 3 Dec 2026) ----------
   The button แจ้งปัญหา (#bReport in the About part of the settings tab, and the command search) opens #rpSheet: what
   kind (something wrong, an idea, other), what happened, an e-mail to answer only when the person types one, and a
   picture of the page that is open, ticked by default on the teacher's side and not on the learner's side (learners are
   mostly children). The picture is the page itself drawn here the same way the answering notebook draws it (dpShot:
   paper, page pictures, boxes, ink), not the buttons around it, so nothing outside the notebook is in it. What else goes
   is shown in the sheet before it is sent: the device, the app version and a line of counts (page 3 of 12, lines, boxes,
   which sheet was open, the last errors of this page, switches turned off). Never notebook titles, names or ids.
   It goes to the table problem_reports of the project in the site's config.js (sql/problem_reports.sql). Until the owner
   has run that file, the words alone go to client_errors (message 'problem report') so nothing is lost.
   Offline: the words are kept in tp-rp-q (at most 3, no picture) and sent the next time the app opens (rpFlush).
   At most 5 a day per device (tp-rp). A site without a cloud project says where to write instead.
   Switch: "report" in flags.json */
const RP = { kind: 'bug', shot: null, info: '', open: '' };
const RP_KINDS = [['bug', 'มีอะไรผิดปกติ'], ['idea', 'อยากให้มีหรืออยากให้เปลี่ยน'], ['other', 'อื่น ๆ']];
function rpPh(t) { return String(t).split(/ (?!ๆ)/).map((w) => '<span class="nowrap">' + esc(w) + '</span>').join(' '); }
function rpTarget() {
  const cfg = window.BURIN_CONFIG || {}, url = String(cfg.supabaseUrl || '').replace(/\/+$/, ''), key = String(cfg.supabaseKey || '');
  return /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) && key ? { url, key } : null;
}
function rpStyle() {
  if ($('#rpStyle')) return;
  const s = document.createElement('style'); s.id = 'rpStyle';
  s.textContent = '#rpSheet .rpkind { display: flex; flex-direction: column; gap: 4px; margin: 10px 0; }\n'
    + '#rpSheet .rpkind label, #rpSheet label.rpchk { display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: 15px; }\n'
    + '#rpSheet input[type=radio], #rpSheet input[type=checkbox] { width: 22px; height: 22px; flex: none; }\n'
    + '#rpSheet textarea, #rpSheet input[type=email] { width: 100%; box-sizing: border-box; font: inherit; font-size: 16px; padding: 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); }\n'
    + '#rpSheet textarea { min-height: 100px; resize: vertical; }\n'
    + '#rpSheet .rpshot { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }\n'
    + '#rpSheet .rpshot img { width: 96px; max-height: 136px; object-fit: contain; border: 1px solid var(--line); border-radius: 8px; background: #FFFFFF; }\n'
    + '#rpSheet .rpshot img[hidden] { display: none; }\n'
    + '#rpSheet details { margin-top: 8px; font-size: 14px; color: var(--muted); }\n#rpSheet details summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; }\n'
    + '#rpSheet .rpinfo { font-size: 13px; padding: 8px 10px; border-radius: 10px; background: var(--surface-2); overflow-wrap: anywhere; white-space: pre-wrap; }\n'
    + '#rpSheet .note:empty { display: none; }\n#rpSheet .rprow { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; margin-top: 12px; }\n#rpSheet .rprow .btn { min-height: 44px; }';
  s.textContent += '\n' + s.textContent.replace(/#rpSheet/g, '#ugSheet'); /* the same look for the room report (ugSheet) */
  document.head.appendChild(s);
}
function rpSheet() {
  let sh = $('#rpSheet'); if (sh) return sh;
  rpStyle();
  sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'rpSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel" role="dialog" aria-label="แจ้งปัญหา"><div class="histtop"><h2>แจ้งปัญหา</h2><button class="btn" id="bRpClose" type="button">ปิด</button></div>'
    + '<div class="note">' + rpPh('บอกผู้พัฒนาได้ทุกเรื่อง ทั้งสิ่งที่ทำงานผิด และสิ่งที่อยากให้มี') + '</div>'
    + '<div class="rpkind" id="rpKind" role="radiogroup" aria-label="เรื่องที่แจ้ง">' + RP_KINDS.map((k) => '<label><input type="radio" name="rpKind" value="' + k[0] + '"> <span>' + rpPh(k[1]) + '</span></label>').join('') + '</div>'
    + '<label class="field"><span>' + rpPh('เกิดอะไรขึ้น ตอนนั้นทำอะไรอยู่') + '</span><textarea id="rpText" maxlength="1000"></textarea></label>'
    + '<label class="field"><span>' + rpPh('อีเมลสำหรับตอบกลับ (ไม่ใส่ก็ได้)') + '</span><input id="rpMail" type="email" maxlength="120" autocomplete="email" inputmode="email" spellcheck="false" autocapitalize="off"></label>'
    + '<div class="rpshot" id="rpShotBox"><label class="rpchk"><input type="checkbox" id="rpShot"> <span>' + rpPh('แนบภาพหน้าที่เปิดอยู่') + '</span></label><img id="rpShotImg" alt="ภาพหน้าที่จะแนบ" hidden></div>'
    + '<div class="note" id="rpShotNote"></div>'
    + '<details><summary>' + rpPh('ข้อมูลเครื่องที่แนบให้') + '</summary><div class="rpinfo" id="rpInfo"></div></details>'
    + '<div class="note" id="rpKeep">' + rpPh('ผู้พัฒนาใช้เรื่องที่แจ้งเพื่อแก้ปัญหาและตอบกลับเท่านั้น ไม่ผูกกับบัญชี และลบเองเมื่อเก่าเกิน 90\u00a0วัน') + '</div>'
    + '<div class="note" id="rpMsg" role="status"></div>'
    + '<div class="rprow"><button class="btn" id="bRpCancel" type="button">ยกเลิก</button><button class="btn solid" id="bRpSend" type="button">ส่ง</button></div></div>';
  document.body.appendChild(sh);
  sh.addEventListener('click', (e) => { if (e.target === sh) rpClose(); });
  $('#bRpClose').onclick = rpClose; $('#bRpCancel').onclick = rpClose;
  sh.querySelectorAll('input[name=rpKind]').forEach((r) => { r.onchange = () => { RP.kind = r.value; }; });
  $('#rpShot').onchange = () => rpShotShow();
  $('#bRpSend').onclick = () => rpSend();
  return sh;
}
function rpClose() { const sh = $('#rpSheet'); if (sh) sh.hidden = true; const im = $('#rpShotImg'); if (im) { im.removeAttribute('src'); im.hidden = true; } RP.shot = null; }
function rpShotShow() {
  const on = $('#rpShot').checked, im = $('#rpShotImg');
  im.hidden = !(on && RP.shot); if (on && RP.shot) im.src = RP.shot;
  $('#rpShotNote').innerHTML = on ? rpPh('ภาพมีเฉพาะหน้ากระดาษ ไม่มีปุ่มรอบ ๆ ถ้าหน้ามีชื่อหรือข้อมูลส่วนตัว ไม่ต้องแนบภาพก็ได้') : '';
}
/* a line of counts that helps to find the problem: never titles, names, codes or ids */
function rpInfoLine() {
  const out = [];
  try { out.push(exitNote().s); } catch (e) { /* none */ }
  out.push('side=' + (isStudentSide() ? 'student' : 'teacher'));
  out.push('store=' + ((S.store && S.store.kind) || 'none'));
  try { if (CLOUD.state) out.push('cloud=' + CLOUD.state); } catch (e) { /* none */ }
  out.push('lang=' + UI_LANG);
  out.push('w=' + innerWidth + 'x' + innerHeight);
  out.push(navigator.onLine === false ? 'offline' : 'online');
  try { if (window.BurinShell && window.BurinShell.platform) out.push('app=' + String(window.BurinShell.platform).slice(0, 12)); } catch (e) { /* none */ }
  if (RP.open) out.push('open=' + RP.open);
  const off = Object.keys(FLAGS.off || {}); if (off.length) out.push('off=' + off.slice(0, 8).join(','));
  const er = (ERRS.recent || []).slice(-3); if (er.length) out.push('err=' + er.join(' | '));
  const base = errClean(out.join(' ')).slice(0, 800);
  /* the latest lines of the writing log (owner 17 Dec 2026: a report says what the hand and the pen did, without the user
     copying the log): no page code or words are in it; as many of the newest lines as the 800 letters of the table leave */
  let log = [];
  try { log = (typeof PALM !== 'undefined' && Array.isArray(PALM.log)) ? PALM.log.slice(-12).map((x) => String(x).replace(/\s+/g, ' ').slice(0, 120)) : []; } catch (e) { log = []; }
  let tail = '';
  for (let i = log.length - 1; i >= 0; i--) { const t = log[i] + (tail ? ' | ' + tail : ''); if (base.length + 6 + t.length > 800) break; tail = t; }
  return tail ? (base + ' log=' + errClean(tail)).slice(0, 800) : base;
}
/* the page drawn small: about 1000 points on its long side, a JPEG data URL under the limit of the table */
async function rpMakeShot() {
  let shot = null;
  try { if (S.page && S.pid) shot = await dpShot(dpPageNow(), shownStrokes()); } catch (e) { shot = null; }
  if (!shot || !shot.blob) return null;
  try {
    const bm = await createImageBitmap(shot.blob), k = Math.min(1, 1000 / Math.max(bm.width, bm.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(bm.width * k); cv.height = Math.round(bm.height * k);
    const c = cv.getContext('2d'); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(bm, 0, 0, cv.width, cv.height);
    let u = cv.toDataURL('image/jpeg', 0.72); if (u.length > 400000) u = cv.toDataURL('image/jpeg', 0.45);
    cv.width = cv.height = 1;
    return u.length <= 400000 && u.indexOf('data:image/jpeg;base64,') === 0 ? u : null;
  } catch (e) { return null; }
}
/* opens from the menu or the command search: notes which sheet was open first, then makes the picture while the person writes */
function rpOpen() {
  const was = Array.from(document.querySelectorAll('.sheet:not([hidden])')).map((s) => s.id).filter((x) => x && x !== 'menu' && x !== 'rpSheet').slice(0, 4).join(',');
  const sh = rpSheet(); closeSheets();
  RP.open = was; RP.kind = 'bug'; RP.shot = null;
  sh.querySelectorAll('input[name=rpKind]').forEach((r) => { r.checked = r.value === 'bug'; });
  $('#rpText').value = ''; $('#rpMail').value = ''; $('#rpMsg').textContent = ''; $('#bRpSend').disabled = false;
  RP.info = rpInfoLine(); $('#rpInfo').textContent = errDevice() + '\n' + VERSION + '\n' + RP.info;
  const hasPage = !!(S.page && S.pid && ((S.page.items || []).length || (S.mine || []).length || Object.keys(S.others || {}).length));
  $('#rpShotBox').hidden = !hasPage; $('#rpShot').checked = hasPage && !isStudentSide(); $('#rpShotImg').hidden = true; rpShotShow();
  sh.hidden = false;
  if (hasPage) rpMakeShot().then((u) => { if (sh.hidden) return; RP.shot = u; if (!u) { $('#rpShotBox').hidden = true; $('#rpShot').checked = false; } rpShotShow(); });
  setTimeout(() => { try { $('#rpText').focus({ preventScroll: true }); } catch (e) { /* focus only */ } }, 0);
}
function rpDay() {
  const day = new Date().toISOString().slice(0, 10); let d = null; try { d = JSON.parse(store_ls.get('tp-rp') || 'null'); } catch (e) { d = null; }
  return d && d.d === day ? d : { d: day, n: 0 };
}
function rpQueue() { try { const q = JSON.parse(store_ls.get('tp-rp-q') || '[]'); return Array.isArray(q) ? q : []; } catch (e) { return []; } }
function rpFetch(t, table, row) {
  return fetch(t.url + '/rest/v1/' + table, { method: 'POST', headers: { apikey: t.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) })
    .then(async (r) => {
      if (r.ok) return 'ok';
      let b = ''; try { b = await r.text(); } catch (e) { b = ''; }
      /* the table is not there yet: the owner has not run sql/problem_reports.sql */
      return r.status === 404 || /PGRST205|42P01|problem_reports/.test(b) ? 'missing' : 'refused';
    }, () => 'offline');
}
/* to problem_reports; while that table is missing, the words alone to client_errors so the report is not lost */
async function rpPost(row) {
  const t = rpTarget(); if (!t) return 'none';
  const r = await rpFetch(t, 'problem_reports', row);
  if (r !== 'missing') return r;
  const place = ('k=' + row.kind + (row.contact ? ' c=' + row.contact : '') + ' m=' + row.message).slice(0, 300);
  const r2 = await rpFetch(t, 'client_errors', { message: 'problem report', place, device: row.device, version: row.version });
  return r2 === 'ok' ? 'short' : r2;
}
function rpRow() {
  const msg = String($('#rpText').value || '').replace(/\r/g, '').trim().slice(0, 1000);
  const mail = String($('#rpMail').value || '').trim().slice(0, 120);
  const row = { kind: RP.kind, message: msg, contact: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) ? mail : '', info: RP.info, device: errDevice(), version: VERSION.slice(0, 40) };
  if ($('#rpShot').checked && RP.shot && !$('#rpShotBox').hidden) row.shot = RP.shot;
  return row;
}
async function rpSend() {
  const msg = $('#rpMsg'), btn = $('#bRpSend');
  if (!String($('#rpText').value || '').trim()) { msg.innerHTML = rpPh('เขียนสักหน่อยว่าเกิดอะไรขึ้น หรืออยากให้มีอะไร'); $('#rpText').focus(); return; }
  const mail = String($('#rpMail').value || '').trim();
  if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { msg.innerHTML = rpPh('อีเมลยังไม่ถูกต้อง แก้หรือเว้นว่างไว้'); $('#rpMail').focus(); return; }
  if (!rpTarget()) { const c = (window.BURIN_CONFIG || {}).privacyContact; msg.innerHTML = rpPh(c ? 'เว็บนี้ไม่มีที่รับรายงานในแอป เขียนถึง ' + c : 'เว็บนี้ไม่มีที่รับรายงานในแอป แจ้งผู้ที่ให้คุณใช้ BURIN'); return; }
  const d = rpDay(); if (d.n >= 5) { msg.innerHTML = rpPh('วันนี้แจ้งจากเครื่องนี้ครบ 5 ครั้งแล้ว ลองอีกครั้งพรุ่งนี้'); return; }
  const row = rpRow(); btn.disabled = true; msg.innerHTML = rpPh('กำลังส่ง');
  const r = await rpPost(row);
  if (r === 'ok' || r === 'short' || r === 'offline') { d.n++; store_ls.set('tp-rp', JSON.stringify(d)); }
  if (r === 'ok') { rpClose(); toast('ส่งแล้ว ขอบคุณที่ช่วยบอก', 3500); return; }
  if (r === 'short') { rpClose(); toast(row.shot ? 'ส่งข้อความแล้ว แต่ภาพหน้ายังส่งไม่ได้ ขอบคุณที่ช่วยบอก' : 'ส่งแล้ว ขอบคุณที่ช่วยบอก', 4000); return; }
  if (r === 'offline') { const q = rpQueue(); const k = Object.assign({}, row); delete k.shot; q.push(k); store_ls.set('tp-rp-q', JSON.stringify(q.slice(-3))); rpClose(); toast('ยังไม่มีอินเทอร์เน็ต แอปจะส่งข้อความเองเมื่อเปิดครั้งถัดไป ภาพหน้าไม่ถูกเก็บไว้', 5000); return; }
  btn.disabled = false; msg.innerHTML = rpPh('ส่งไม่สำเร็จ ลองอีกครั้งภายหลัง');
}
/* reports kept while offline: sent one by one at the next open; one that the server refuses is dropped */
async function rpFlush() {
  const q = rpQueue(); if (!q.length || !rpTarget()) return 0;
  let sent = 0;
  while (q.length) { const r = await rpPost(q[0]); if (r === 'offline') break; q.shift(); if (r === 'ok' || r === 'short') sent++; }
  if (q.length) store_ls.set('tp-rp-q', JSON.stringify(q)); else store_ls.del('tp-rp-q');
  return sent;
}
/* ---------- report or block a teacher's room (Guideline 1.2 of App Review, 6 Dec 2026, switch "ugcblock") ----------
   The button แจ้งหรือบล็อก in the learner's room pill (#lpReport) and in Rooms joined opens #ugSheet: why (four reasons),
   a few words if the learner wants, a picture of the page that is open (ticked when it is one of the teacher's pages, the
   picture is shown before it goes) and "block this room on this device" (ticked). The report is one row of
   problem_reports (kind other, the reason in the words, the room code in info so the owner finds the teacher's account
   through shares 'room-<code>'), or of client_errors while that table is missing, the same way as แจ้งปัญหา. At most 10 a
   day per device (tp-ug); offline the words wait in tp-rp-q. Blocking alone sends nothing (ugBlock in the main file). */
const UG = { code: '', reason: '', shot: null };
/* lines break at spaces; a run longer than 22 letters may break between Thai words (a phone is narrower than it) */
function ugPh(t) { return String(t).split(/ (?!ๆ)/).map((w) => (w.length <= 22 ? '<span class="nowrap">' + esc(w) + '</span>' : esc(w))).join(' '); }
const UG_WHY = [['bad', 'ไม่เหมาะสม ลามก หรือรุนแรง'], ['abuse', 'คุกคาม ข่มขู่ หรือกลั่นแกล้ง'], ['spam', 'สแปมหรือหลอกลวง'], ['other', 'อื่น ๆ']];
function ugSheet() {
  let sh = $('#ugSheet'); if (sh) return sh;
  rpStyle();
  sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'ugSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel" role="dialog" aria-labelledby="ugTitle"><div class="histtop"><h2 id="ugTitle"></h2><button class="btn" id="bUgClose" type="button">ปิด</button></div>'
    + '<div class="note">' + ugPh('แจ้งผู้พัฒนาเมื่อเนื้อหาจากห้องนี้ไม่เหมาะสม ผู้พัฒนาจะตรวจภายใน 24\u00a0ชั่วโมง และระงับบัญชีของผู้นำเสนอที่ทำผิดข้อตกลง ผู้นำเสนอไม่เห็นว่าใครแจ้ง') + '</div>'
    + '<div class="rpkind" id="ugWhy" role="radiogroup" aria-label="เหตุที่แจ้ง">' + UG_WHY.map((k) => '<label><input type="radio" name="ugWhy" value="' + k[0] + '"> <span>' + ugPh(k[1]) + '</span></label>').join('') + '</div>'
    + '<label class="field"><span>' + ugPh('รายละเอียด (ไม่ใส่ก็ได้)') + '</span><textarea id="ugText" maxlength="500"></textarea></label>'
    + '<div class="rpshot" id="ugShotBox"><label class="rpchk"><input type="checkbox" id="ugShot"> <span>' + ugPh('แนบภาพหน้าที่เปิดอยู่') + '</span></label><img id="ugShotImg" alt="ภาพหน้าที่จะแนบ" hidden></div>'
    + '<label class="rpchk"><input type="checkbox" id="ugBlockChk"> <span>' + ugPh('บล็อกห้องนี้ในเครื่องนี้ ออกจากห้องและไม่รับอะไรจากห้องนี้อีก') + '</span></label>'
    + '<div class="note">' + ugPh('สิ่งที่ส่ง: เหตุ รายละเอียด รหัสห้อง ภาพเมื่อเลือกแนบ ชนิดเครื่อง และรุ่นของแอป ไม่ผูกกับบัญชีของคุณ และลบเองเมื่อเก่าเกิน 90 วัน') + '</div>'
    + '<div class="note" id="ugMsg" role="status"></div>'
    + '<div class="rprow"><button class="btn" id="bUgOnly" type="button">บล็อกอย่างเดียว</button><button class="btn" id="bUgCancel" type="button">ยกเลิก</button><button class="btn solid" id="bUgSend" type="button">ส่งรายงาน</button></div></div>';
  document.body.appendChild(sh);
  sh.addEventListener('click', (e) => { if (e.target === sh) ugClose(); });
  $('#bUgClose').onclick = ugClose; $('#bUgCancel').onclick = ugClose;
  sh.querySelectorAll('input[name=ugWhy]').forEach((r) => { r.onchange = () => { UG.reason = r.value; }; });
  $('#ugShot').onchange = ugShotShow;
  $('#bUgOnly').onclick = () => { const c = UG.code; ugClose(); ugBlock(c); toast('บล็อกห้อง ' + c + ' แล้ว สมุดที่จดยังอยู่ ลบได้ที่ เข้าห้องเรียน ห้องที่เคยเข้า', 4000); };
  $('#bUgSend').onclick = ugSend;
  return sh;
}
function ugClose() { const sh = $('#ugSheet'); if (sh) sh.hidden = true; const im = $('#ugShotImg'); if (im) { im.removeAttribute('src'); im.hidden = true; } UG.shot = null; }
function ugShotShow() { const on = $('#ugShot').checked, im = $('#ugShotImg'); im.hidden = !(on && UG.shot); if (on && UG.shot) im.src = UG.shot; }
function ugOpen(code) {
  code = String(code || '').toUpperCase(); if (!/^[A-Z2-9]{6}$/.test(code)) return;
  const sh = ugSheet(); closeSheets();
  UG.code = code; UG.reason = ''; UG.shot = null;
  $('#ugTitle').textContent = 'แจ้งหรือบล็อกห้อง ' + code;
  sh.querySelectorAll('input[name=ugWhy]').forEach((r) => { r.checked = false; });
  $('#ugText').value = ''; $('#ugMsg').textContent = ''; $('#bUgSend').disabled = false; $('#ugBlockChk').checked = true;
  /* the page open is this room's: one of the teacher's pages in the room's notebook */
  const inRoom = !!(S.page && S.pid && S.nb && String(S.nb.from || '').indexOf('class-' + code) === 0);
  const teach = inRoom && /^T/.test(S.pid);
  $('#ugShotBox').hidden = !inRoom; $('#ugShot').checked = teach; $('#ugShotImg').hidden = true;
  sh.hidden = false;
  if (inRoom) rpMakeShot().then((u) => { if (sh.hidden || UG.code !== code) return; UG.shot = u; if (!u) { $('#ugShotBox').hidden = true; $('#ugShot').checked = false; } ugShotShow(); });
}
function ugDay() {
  const day = new Date().toISOString().slice(0, 10); let d = null; try { d = JSON.parse(store_ls.get('tp-ug') || 'null'); } catch (e) { d = null; }
  return d && d.d === day ? d : { d: day, n: 0 };
}
function ugRow() {
  const why = (UG_WHY.find((k) => k[0] === UG.reason) || UG_WHY[3])[1];
  const more = String($('#ugText').value || '').replace(/\r/g, '').trim().slice(0, 500);
  const info = errClean('report=content room=' + UG.code + ' why=' + UG.reason + ' page=' + (/^T/.test(S.pid || '') ? 'teacher' : 'own') + ' side=' + (isStudentSide() ? 'student' : 'teacher') + ' lang=' + UI_LANG).slice(0, 800);
  const row = { kind: 'other', message: ('เนื้อหาในห้อง ' + UG.code + ': ' + why + (more ? '\n' + more : '')).slice(0, 1000), contact: '', info, device: errDevice(), version: VERSION.slice(0, 40) };
  if ($('#ugShot').checked && UG.shot && !$('#ugShotBox').hidden) row.shot = UG.shot;
  return row;
}
async function ugSend() {
  const msg = $('#ugMsg'), btn = $('#bUgSend');
  if (!UG.reason) { msg.innerHTML = ugPh('เลือกเหตุที่แจ้งก่อน'); return; }
  const block = $('#ugBlockChk').checked, code = UG.code;
  const done = (t, ms) => { ugClose(); if (block) ugBlock(code); toast(t + (block ? ' และบล็อกห้อง ' + code + ' ในเครื่องนี้แล้ว' : ''), ms || 4000); };
  if (!rpTarget()) { const c = (window.BURIN_CONFIG || {}).privacyContact; if (block) { done('เว็บนี้ไม่มีที่รับรายงานในแอป' + (c ? ' เขียนถึง ' + c : '')); return; } msg.innerHTML = ugPh(c ? 'เว็บนี้ไม่มีที่รับรายงานในแอป เขียนถึง ' + c : 'เว็บนี้ไม่มีที่รับรายงานในแอป แจ้งผู้ที่ให้คุณใช้ BURIN'); return; }
  const d = ugDay(); if (d.n >= 10) { if (block) { done('วันนี้แจ้งจากเครื่องนี้ครบ 10 ครั้งแล้ว'); return; } msg.innerHTML = ugPh('วันนี้แจ้งจากเครื่องนี้ครบ 10 ครั้งแล้ว ลองอีกครั้งพรุ่งนี้'); return; }
  const row = ugRow(); btn.disabled = true; msg.innerHTML = ugPh('กำลังส่ง');
  const r = await rpPost(row);
  if (r === 'ok' || r === 'short' || r === 'offline') { d.n++; store_ls.set('tp-ug', JSON.stringify(d)); }
  if (r === 'ok' || r === 'short') { done('ส่งรายงานแล้ว ขอบคุณที่ช่วยบอก'); return; }
  if (r === 'offline') { const q = rpQueue(); const k = Object.assign({}, row); delete k.shot; q.push(k); store_ls.set('tp-rp-q', JSON.stringify(q.slice(-3))); done('ยังไม่มีอินเทอร์เน็ต แอปจะส่งรายงานเองเมื่อเปิดครั้งถัดไป', 5000); return; }
  btn.disabled = false; msg.innerHTML = ugPh('ส่งไม่สำเร็จ ลองอีกครั้งภายหลัง');
}

