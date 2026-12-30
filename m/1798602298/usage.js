/* BURIN part: usage (loaded when first used) */
/* ---------- how BURIN is really used (task 5.2, owner 25 Nov and 10 Dec 2026) ----------
   The counting itself is in the main file (uz, UZ): names of things and numbers, kept per account and day in this device
   (tp-uz-<account>). This part is loaded about 12 seconds after the app opens, only when counting is on (uzOn: a signed-in
   account of the site's cloud, not a learner, not a screen that only shows, switch "usage", not turned off by the person):
   - uzFlush: sends the days before today to usage_put (sql/018_usage.sql), one row per day, then forgets them here.
   - uzAsk: after 30 days of the account, once (a "later" asks again in 7 days, twice at most), how likely the person is
     to recommend BURIN to a colleague, 0 to 10, and why if they want to say (#uzSheet, usage_nps_put).
   - uzBox: the row in the About part of the settings tab (#uzBox): what is counted, and a switch to stop it; stopping
     deletes what was sent (usage_off) and what waits here.
   Never notebook content, titles, names, codes or text, except the words a person writes in the answer to the question. */
function uzPh(t) { if (UI_LANG !== 'th') return esc(t); return String(t).replace(/(\d[\d,.]*) (?=\S)/g, '$1 ').split(/ (?!ๆ)/).map((w) => '<span class="nowrap">' + esc(w) + '</span>').join(' '); }
function uzRpc(fn, args) {
  if (!CLOUD.client) return Promise.reject(new Error('offline'));
  return CLOUD.client.rpc(fn, args || {}).then((r) => { if (r.error) throw r.error; return r.data; });
}
function uzMeta(day) {
  let home = 'browser'; try { home = window.BurinShell ? 'app' : navigator.standalone === true || matchMedia('(display-mode: standalone)').matches ? 'home' : 'browser'; } catch (e) { home = 'browser'; }
  const os = errDevice().split(' ').slice(0, 2).join(' ');
  return { v: VERSION.slice(0, 40), os, plan: plansOn() ? planNow() : 'free', home, boot: day && day.boot ? String(day.boot) : '' };
}
/* the days before today, oldest first; a day the server refuses (too old) is dropped too */
async function uzFlush() {
  if (!uzOn() || !navigator.onLine) return 0;
  const st = uzLoad(), today = uzDay(); let sent = 0;
  for (const d of Object.keys(st.days).sort()) {
    if (d >= today) continue;
    const day = st.days[d] || {}, ev = day.ev || {};
    const labels = {}; Object.keys(ev).forEach((k) => { const id = k.slice(0, 2) === 'b:' ? k.slice(2) : ''; if (id && st.labels[id]) labels[id] = st.labels[id]; });
    try {
      await uzRpc('usage_put', { p_day: d, p_ev: ev, p_meta: uzMeta(day), p_labels: labels });
    } catch (e) {
      if (/function|PGRST202|404/i.test(String(e && (e.message || e.code)))) { UZ.none = true; return sent; } /* no 018 on this project yet */
      return sent; /* offline or refused now: next time */
    }
    const cur = uzLoad(); delete cur.days[d]; uzStore(cur); sent++;
  }
  return sent;
}
/* ----- the one question ----- */
function uzSheet() {
  let sh = $('#uzSheet'); if (sh) return sh;
  if (!$('#uzStyle')) {
    const s = document.createElement('style'); s.id = 'uzStyle';
    s.textContent = '#uzSheet .uzn { display: grid; grid-template-columns: repeat(11, 1fr); gap: 4px; margin: 12px 0 4px; }\n'
      + '#uzSheet .uzn button { min-height: 44px; padding: 0; font-size: 16px; font-variant-numeric: tabular-nums; }\n'
      + '#uzSheet .uzn button[aria-pressed="true"] { background: var(--acc, #2F4BB8); color: #FFFFFF; border-color: var(--acc, #2F4BB8); }\n'
      + '#uzSheet .uzends { display: flex; justify-content: space-between; font-size: 13px; opacity: .75; margin-bottom: 10px; }\n'
      + '#uzSheet textarea { width: 100%; box-sizing: border-box; font: inherit; font-size: 16px; padding: 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--card, transparent); color: inherit; min-height: 84px; resize: vertical; }\n'
      + '#uzSheet .note:empty { display: none; }\n'
      + '#uzSheet .uzrow { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; margin-top: 12px; }\n'
      + '@media (max-width: 420px) { #uzSheet .uzn { grid-template-columns: repeat(6, 1fr); } }';
    document.head.appendChild(s);
  }
  sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'uzSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel" role="dialog" aria-label="คำถามหนึ่งข้อ"><div class="histtop"><h2>' + uzPh('คำถามหนึ่งข้อ') + '</h2><button class="btn" id="bUzClose" type="button">ปิด</button></div>'
    + '<div>' + uzPh('คุณจะแนะนำ BURIN ให้เพื่อนครูหรือคนรู้จักมากน้อยแค่ไหน') + '</div>'
    + '<div class="uzn" id="uzN" role="radiogroup" aria-label="คะแนน 0 ถึง 10">' + Array.from({ length: 11 }, (_, i) => '<button class="btn" type="button" data-n="' + i + '" aria-pressed="false">' + i + '</button>').join('') + '</div>'
    + '<div class="uzends"><span>' + uzPh('ไม่แนะนำเลย') + '</span><span>' + uzPh('แนะนำแน่นอน') + '</span></div>'
    + '<label class="field"><span>' + uzPh('เหตุผล หรืออะไรที่อยากให้ดีขึ้น (ไม่ใส่ก็ได้)') + '</span><textarea id="uzWhy" maxlength="500"></textarea></label>'
    + '<div class="note" id="uzMsg" role="status"></div>'
    + '<div class="uzrow"><button class="btn" id="bUzLater" type="button">' + uzPh('ถามภายหลัง') + '</button><button class="btn solid" id="bUzSend" type="button" disabled>ส่ง</button></div></div>';
  document.body.appendChild(sh);
  let score = -1;
  sh.querySelectorAll('#uzN button').forEach((b) => { b.onclick = () => { score = Number(b.dataset.n); sh.querySelectorAll('#uzN button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); $('#bUzSend').disabled = false; }; });
  const later = () => { uzAskLater(); sh.hidden = true; };
  $('#bUzClose').onclick = later; $('#bUzLater').onclick = later;
  $('#bUzSend').onclick = () => {
    if (score < 0) return;
    $('#bUzSend').disabled = true; $('#uzMsg').textContent = 'กำลังส่ง';
    uzRpc('usage_nps_put', { p_score: score, p_why: $('#uzWhy').value.trim().slice(0, 500) }).then(() => {
      store_ls.set(uzKey('nps'), JSON.stringify({ done: Date.now() }));
      sh.hidden = true; toast('ขอบคุณครับ คำตอบนี้ช่วยให้ BURIN ดีขึ้น', 3500);
    }, () => { $('#bUzSend').disabled = false; $('#uzMsg').textContent = 'ส่งไม่สำเร็จ ลองอีกครั้งเมื่อมีอินเทอร์เน็ต'; });
  };
  return sh;
}
function uzAskState() { try { return JSON.parse(store_ls.get(uzKey('nps')) || '{}') || {}; } catch (e) { return {}; } }
function uzAskLater() { const s = uzAskState(); s.later = (s.later || 0) + 1; s.at = Date.now(); store_ls.set(uzKey('nps'), JSON.stringify(s)); }
/* after 30 days of the account, when nothing else is going on */
async function uzAsk() {
  if (!uzOn() || UZ.asked || UZ.none) return false;
  const s = uzAskState();
  if (s.done || (s.later || 0) >= 2 || (s.at && Date.now() - s.at < 7 * 864e5)) return false;
  let me = null; try { me = await uzRpc('usage_me'); } catch (e) { return false; }
  if (!me || me.nps) { if (me && me.nps) store_ls.set(uzKey('nps'), JSON.stringify({ done: Date.parse(me.nps) || 1 })); return false; }
  if (!(me.age >= 30)) return false;
  /* never over another sheet, while writing, or in a live room */
  if (document.querySelector('.sheet:not([hidden])') || S.penDown || LIVE.role || Date.now() - (UZ.touch || 0) < 8000) return false;
  UZ.asked = true; uzSheet().hidden = false;
  return true;
}
/* ----- the row in the settings ----- */
function uzBox() {
  const box = $('#uzBox'); if (!box) return;
  const can = flagOn('usage') && planCloud() && !isStudentSide() && !S.show && !S.present;
  box.hidden = !can; if (!can) return;
  const off = uzOff();
  box.innerHTML = '<label style="display: flex; gap: 10px; align-items: center; min-height: 44px"><input type="checkbox" id="uzTg" style="width: 22px; height: 22px; flex: none"' + (off ? '' : ' checked') + '> <span>' + uzPh('ส่งสถิติการใช้งานเพื่อช่วยปรับปรุง BURIN') + '</span></label>'
    + '<div class="note">' + uzPh('นับเฉพาะชื่อของปุ่มและงานที่ใช้ จำนวนครั้ง แผน ชนิดเครื่อง และเวลาที่แอปใช้เปิด ไม่มีเนื้อหาในสมุด ชื่อ หรือข้อความ ส่งวันละครั้ง ปิดแล้วสิ่งที่ส่งไปถูกลบ') + '</div>';
  $('#uzTg').onchange = () => {
    if ($('#uzTg').checked) { store_ls.del(uzKey('off')); toast('เปิดการส่งสถิติแล้ว ขอบคุณครับ', 2500); return; }
    uzForget(); store_ls.set(uzKey('off'), '1');
    uzRpc('usage_off').then(() => toast('ปิดการส่งสถิติแล้ว และลบสิ่งที่ส่งไปแล้ว', 3000), () => { store_ls.set(uzKey('offq'), '1'); toast('ปิดการส่งสถิติแล้ว สิ่งที่ส่งไปแล้วจะถูกลบเมื่อมีอินเทอร์เน็ต', 3500); });
  };
}
/* turned off while offline: delete on the server the next time */
function uzOffPending() { if (store_ls.get(uzKey('offq')) && navigator.onLine) uzRpc('usage_off').then(() => store_ls.del(uzKey('offq')), () => {}); }
async function uzRun() {
  uzOffPending();
  if (!uzOn()) return;
  await uzFlush();
  setTimeout(() => { uzAsk().catch(() => {}); }, 8000);
}

