/* BURIN part: aireport (loaded when first used) */
/* ---------- report what the AI made (task 6.2, Google Play AI-Generated Content policy; App Store 1.2) ----------
   Apps whose AI makes content must let people report offensive output inside the app, without leaving it. A sheet
   (#arpSheet) asks why (inappropriate, harmful, wrong or misleading, other), a short note, and only when the person
   ticks it, the first 120 characters of the box they chose. It goes as one row of client_errors in the project of the
   site's config.js (message 'ai report', the same table and limits as the error reports of task 0.3, so no new SQL),
   with the box kind and the AI provider. Never the notebook, names or e-mail addresses (errClean takes e-mail out).
   Offline: kept in tp-arp-q (at most 5) and sent the next time the app opens (arpFlush). At most 10 a day per device.
   A site without a cloud project says to write to the contact address instead. Switch: "aireport" in flags.json */
const ARP = { why: 'bad', ids: [] };
const ARP_WHY = [['bad', 'ไม่เหมาะสมหรือหยาบคาย'], ['harm', 'อาจเป็นอันตราย'], ['wrong', 'ผิดหรือทำให้เข้าใจผิด'], ['other', 'อื่น ๆ']];
function arpPh(t) { return String(t).split(/ (?!ๆ)/).map((w) => '<span class="nowrap">' + esc(w) + '</span>').join(' '); }
function arpTarget() {
  const cfg = window.BURIN_CONFIG || {}, url = String(cfg.supabaseUrl || '').replace(/\/+$/, ''), key = String(cfg.supabaseKey || '');
  return /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) && key ? { url, key } : null;
}
function arpStyle() {
  if ($('#arpStyle')) return;
  const s = document.createElement('style'); s.id = 'arpStyle';
  s.textContent = '#arpSheet .arpwhy { display: flex; flex-direction: column; gap: 6px; margin: 10px 0; }\n'
    + '#arpSheet .arpwhy label, #arpSheet label.arpchk { display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: 15px; }\n'
    + '#arpSheet input[type=radio], #arpSheet input[type=checkbox] { width: 22px; height: 22px; flex: none; }\n'
    + '#arpSheet textarea { width: 100%; box-sizing: border-box; min-height: 84px; font: inherit; font-size: 16px; padding: 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); resize: vertical; }\n'
    + '#arpSheet .arpex { font-size: 14px; color: var(--muted); padding: 8px 10px; border-radius: 10px; background: var(--surface-2); margin-top: 4px; overflow-wrap: anywhere; }\n'
    + '#arpSheet .note:empty { display: none; }\n#arpSheet .arprow { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; margin-top: 12px; }\n#arpSheet .arprow .btn { min-height: 44px; }';
  document.head.appendChild(s);
}
function arpSheet() {
  let sh = $('#arpSheet'); if (sh) return sh;
  arpStyle();
  sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'arpSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel" role="dialog" aria-label="แจ้งเนื้อหาที่ AI สร้าง"><div class="histtop"><h2>แจ้งเนื้อหาที่ AI สร้าง</h2><button class="btn" id="bArpClose" type="button">ปิด</button></div>'
    + '<div class="note" id="arpLead"></div>'
    + '<div class="arpwhy" id="arpWhy" role="radiogroup" aria-label="เหตุที่แจ้ง">' + ARP_WHY.map((w) => '<label><input type="radio" name="arpWhy" value="' + w[0] + '"> <span>' + arpPh(w[1]) + '</span></label>').join('') + '</div>'
    + '<label class="field"><span>' + arpPh('รายละเอียดเพิ่มเติม (ไม่ต้องใส่ชื่อหรือข้อมูลส่วนตัว)') + '</span><textarea id="arpNote" maxlength="160"></textarea></label>'
    + '<div id="arpExBox"><label class="arpchk"><input type="checkbox" id="arpEx"> <span>' + arpPh('แนบข้อความของกล่องที่เลือกไม่เกิน 120\u00a0ตัวอักษร') + '</span></label><div class="arpex" id="arpExText"></div></div>'
    + '<div class="note" id="arpKeep">' + arpPh('ผู้พัฒนาใช้เรื่องที่แจ้งเพื่อแก้ปัญหาและตอบกลับเท่านั้น ไม่ผูกกับบัญชี และลบเองเมื่อเก่าเกิน 90\u00a0วัน') + '</div>'
    + '<div class="note" id="arpMsg" role="status"></div>'
    + '<div class="arprow"><button class="btn" id="bArpCancel" type="button">ยกเลิก</button><button class="btn solid" id="bArpSend" type="button">ส่งรายงาน</button></div></div>';
  document.body.appendChild(sh);
  sh.addEventListener('click', (e) => { if (e.target === sh) arpClose(); });
  $('#bArpClose').onclick = arpClose; $('#bArpCancel').onclick = arpClose;
  sh.querySelectorAll('input[name=arpWhy]').forEach((r) => { r.onchange = () => { ARP.why = r.value; }; });
  $('#bArpSend').onclick = () => arpSend();
  return sh;
}
function arpClose() { const sh = $('#arpSheet'); if (sh) sh.hidden = true; }
/* the text of the chosen boxes, plain and short: typed text, the AI answer of the talking notebook, a caption */
function arpText(ids) {
  return ids.map((id) => findItem(id)).filter(Boolean).map((it) => String(it.md || it.alt || it.cap || '')
    .replace(/<[^>]*>/g, ' ').replace(/[#*_`$\\]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ').slice(0, 120);
}
function arpKinds(ids) {
  const ks = ids.map((id) => findItem(id)).filter(Boolean).map((it) => (it.diary ? 'diary' : it.type || 'text'));
  return Array.from(new Set(ks)).join(',').slice(0, 40);
}
/* opens with the boxes that are selected (from the selection bar) or none (from the AI part of the settings) */
function arpOpen(ids) {
  const sh = arpSheet(); closeSheets();
  ARP.ids = (ids || []).filter((id) => findItem(id)); ARP.why = 'bad';
  sh.querySelectorAll('input[name=arpWhy]').forEach((r) => { r.checked = r.value === 'bad'; });
  $('#arpNote').value = ''; $('#arpEx').checked = false; $('#arpMsg').textContent = ''; $('#bArpSend').disabled = false;
  const ex = arpText(ARP.ids); $('#arpExBox').hidden = !ex; $('#arpExText').textContent = ex;
  $('#arpLead').innerHTML = arpPh(ARP.ids.length ? 'บอกเราว่ากล่องที่เลือกซึ่ง AI สร้างมีปัญหาอะไร ผู้พัฒนาจะตรวจและปรับคำสั่งที่แอปส่งให้ AI' : 'ถ้าคำตอบหรือสิ่งที่ AI สร้างในแอปไม่เหมาะสม บอกเราได้ที่นี่ ถ้าจะชี้กล่องใด ให้เลือกกล่องนั้นแล้วกด แจ้งเนื้อหา AI ในแถบที่ขึ้น');
  sh.hidden = false;
  setTimeout(() => { try { const r = sh.querySelector('input[name=arpWhy]:checked'); if (r) r.focus(); } catch (e) { /* focus only */ } }, 0);
}
function arpDay() {
  const day = new Date().toISOString().slice(0, 10); let d = null; try { d = JSON.parse(store_ls.get('tp-arp') || 'null'); } catch (e) { d = null; }
  return d && d.d === day ? d : { d: day, n: 0 };
}
function arpQueue() { try { const q = JSON.parse(store_ls.get('tp-arp-q') || '[]'); return Array.isArray(q) ? q : []; } catch (e) { return []; } }
function arpPost(row) {
  const t = arpTarget(); if (!t) return Promise.resolve('none');
  return fetch(t.url + '/rest/v1/client_errors', { method: 'POST', headers: { apikey: t.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) })
    .then((r) => (r.ok ? 'ok' : 'refused'), () => 'offline');
}
function arpRow() {
  let src = ''; try { src = String(AI.src('gen') || ''); if (src === 'key') src += ':' + String((AI.cfg.key && AI.cfg.key.vendor) || ''); } catch (e) { src = ''; }
  const note = errClean($('#arpNote').value || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const ex = $('#arpEx').checked ? errClean(arpText(ARP.ids)) : '';
  const place = ['r=' + ARP.why, 'k=' + (arpKinds(ARP.ids) || 'none'), src ? 'ai=' + src.slice(0, 24) : '', isStudentSide() ? 'student' : '', note ? 'n=' + note : '', ex ? 't=' + ex : ''].filter(Boolean).join(' ').slice(0, 300);
  return { message: 'ai report', place, device: errDevice(), version: VERSION.slice(0, 40) };
}
async function arpSend() {
  const msg = $('#arpMsg'), btn = $('#bArpSend');
  if (!arpTarget()) { const c = (window.BURIN_CONFIG || {}).privacyContact; msg.innerHTML = arpPh(c ? 'เว็บนี้ไม่มีที่รับรายงานในแอป เขียนถึง ' + c : 'เว็บนี้ไม่มีที่รับรายงานในแอป แจ้งผู้ที่ให้คุณใช้ BURIN'); return; }
  const d = arpDay(); if (d.n >= 10) { msg.innerHTML = arpPh('วันนี้ส่งรายงานจากเครื่องนี้ครบ 10\u00a0ครั้งแล้ว ลองอีกครั้งพรุ่งนี้'); return; }
  const row = arpRow(); btn.disabled = true; msg.innerHTML = arpPh('กำลังส่ง');
  const r = await arpPost(row);
  if (r === 'ok' || r === 'offline') { d.n++; store_ls.set('tp-arp', JSON.stringify(d)); }
  if (r === 'ok') { arpClose(); toast('ส่งรายงานแล้ว ขอบคุณที่ช่วยบอก', 3500); return; }
  if (r === 'offline') { const q = arpQueue(); q.push(row); store_ls.set('tp-arp-q', JSON.stringify(q.slice(-5))); arpClose(); toast('ยังไม่มีอินเทอร์เน็ต แอปจะส่งรายงานเองเมื่อเปิดครั้งถัดไป', 4500); return; }
  btn.disabled = false; msg.innerHTML = arpPh('ส่งไม่สำเร็จ ลองอีกครั้งภายหลัง');
}
/* reports kept while offline: sent one by one at the next open; one that the server refuses is dropped */
async function arpFlush() {
  const q = arpQueue(); if (!q.length || !arpTarget()) return 0;
  let sent = 0;
  while (q.length) { const r = await arpPost(q[0]); if (r === 'offline') break; q.shift(); if (r === 'ok') sent++; }
  if (q.length) store_ls.set('tp-arp-q', JSON.stringify(q)); else store_ls.del('tp-arp-q');
  return sent;
}

