/* BURIN part: finder (loaded when first used) */
/* ---------- press to talk: what every microphone button of the app shares ----------
   Used by the companion (palvoice.js) and the finder (findtalk.js), each built with its own copy: whether this device can turn
   speech into text and who does it, what is said before the sound may leave the device (asked once a device, one answer for both),
   and the reasons it could not */
const PV2_OK = 'tp-pal-mic';
const pv2Err = (k) => { const L = { denied: tr('ยังไม่ได้อนุญาตให้แปลงเสียง เปิดได้ที่ การตั้งค่า ของเครื่อง', 'Turning speech into text is not allowed yet. Allow it in the Settings of this device'), mic: tr('ยังไม่ได้อนุญาตไมโครโฟน เปิดได้ที่ การตั้งค่า ของเครื่อง', 'The microphone is not allowed yet. Allow it in the Settings of this device'), busy: tr('ไมโครโฟนยังไม่ว่าง รอสักครู่แล้วลองใหม่นะ', 'The microphone is busy. Try again in a moment'), network: tr('ตอนนี้ฟังไม่ได้ ต้องมีอินเทอร์เน็ต', 'I cannot listen now. This needs the internet'), audio: tr('เปิดไมโครโฟนไม่ได้ ลองปิดแอปอื่นที่ใช้อยู่', 'The microphone would not open. Try closing other apps that use it') }; return L[k] || L.audio; };
const pv2Shell = () => { const B = window.BurinShell; return B && B.voiceInfo && B.voiceStart ? B : null; };
const pv2Web = () => (window.BurinShell ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);
/* who turns the sound into words, as far as a page can know */
function pv2Who() { const u = navigator.userAgent; return pv2Shell() || /iPad|iPhone|iPod/.test(u) || (/Macintosh/.test(u) && /Safari/.test(u) && !/Chrome|Edg|Firefox/.test(u)) ? 'Apple' : /Edg\//.test(u) ? 'Microsoft' : /OPR\/|SamsungBrowser|YaBrowser|Vivaldi/.test(u) ? '' : /Chrome\//.test(u) ? 'Google' : ''; }
async function pv2Way(sw) {
  if (!flagOn(sw || 'palmic')) return null; const B = pv2Shell(); if (!B) return pv2Web() && window.isSecureContext !== false ? { app: false, away: true } : null;
  let r = null; try { r = await B.voiceInfo(); } catch (e) { r = null; } return r && r.state === 'ready' ? { app: true, away: !r.onDevice } : null;
}
const pv2Tells = () => { const w = pv2Who(); return (w ? tr('เสียงช่วงที่กดพูด อาจถูกส่งไปให้ ' + w + ' แปลงเป็นข้อความ', 'What you say while the button is on may be sent to ' + w + ' to be turned into text.') : tr('เสียงช่วงที่กดพูด อาจถูกส่งไปให้ผู้ให้บริการ ของเบราว์เซอร์นี้ แปลงเป็นข้อความ', 'What you say while the button is on may be sent to the maker of this browser to be turned into text.')) + tr(' BURIN ไม่เก็บเสียง และไม่ฟังเองเมื่อไม่ได้กด', ' BURIN keeps no sound and never listens by itself'); };

/* ---------- pictures and models for what the page is about (task 3.8, step 1; the owner decided 23 Dec 2026; switch "finder") ----------
   While someone prepares or teaches, the words of the page name a topic the app knows (its curriculum tables, its animals). Then
   a small dot is lit on one button by the page number. That is all it does by itself: no window, no message, nothing sent anywhere.
   A tap opens a card at the side: what the user has used before in their own notebooks, what the app can draw itself, and, looked
   up only now, free pictures from Wikimedia Commons and Openverse with their makers and licences. A tap on one puts it where the
   page is empty; a plain background is taken away. One undo each.
   - No AI. Only the search words leave the device, and only after the tap.
   - The presenter's side only: never for participants, on the audience screen or the screen of the room, nor while a pen is down.
   - A topic looked at once is not offered again on that page. It can be turned off in the card, and opened from the settings.
   In the plan ผู้นำเสนอ and up (PLAN_NEED finder) */
const FD = { sig: '', at: 0, last: 0, list: [], pid: '', seen: {}, b: null, el: null, run: 0, cur: null, names: null };
const FD_AN = 'กบ|กวาง|กิ้งกือ|กิ้งก่า|กุ้ง|ควาย|คางคก|ค้างคาว|งูดิน|งูเห่า|จระเข้|จิงโจ้|จิ้งจก|ฉลาม|ช้าง|ดอกไม้ทะเล|ดาวทะเล|ด้วงกว่าง|ตะขาบ|ตั๊กแตน|ตุ๊กแก|นกฮูก|นกยูง|นกแก้ว|นกฟลามิงโก|ปลาหมึก|ปลาดุก|ปลาตีน|ปลิง|ผีเสื้อ|ผึ้ง|พลานาเรีย|ฟองน้ำ|มด|ม้า|ม้าน้ำ|ม้าลาย|ยีราฟ|ยุง|ลิง|ลูกอ๊อด|วัว|วาฬ|สิงโต|สุนัข|หมี|หมีแพนด้า|หมู|หอยทาก|อุรังอุตัง|อูฐ|ฮิปโปโปเตมัส|เขียด|เต่า|เป็ด|เพนกวิน|เม่นทะเล|เสือโคร่ง|แพะ|แมงกะพรุน|แมงป่อง|แมงมุม|แมลงปอ|แมลงวัน|แมลงสาบ|แมว|แมวน้ำ|แรด|โลมา|ไก่|ไส้เดือน|ไฮดรา'.split('|');
const fdOn = () => flagOn('finder') && !!S.store && !S.present && !S.show && !S.student && !isStudentSide();
const fdAuto = () => store_ls.get('tp-fd-off') !== '1';

/* ----- what the page is about: { th, en, sc } the surest first ----- */
function fdTokens(t) { try { if (window.Intl && Intl.Segmenter) { const o = new Set(); for (const x of new Intl.Segmenter('th', { granularity: 'word' }).segment(t)) o.add(x.segment); return o; } } catch (e) { /* no way to tell words apart: only long names count */ } return null; }
function fdTopics(text) {
  const t = String(text || '').replace(/\[[a-z][^\]]*\]/g, ' ').slice(0, 12000), out = []; if (t.replace(/[^ก-๙]/g, '').length < 3 && !/[A-Za-z]{4}/.test(t)) return out;
  if (!FD.names) { FD.names = new Map(); for (const lv of Object.values(CURRIC)) for (const [, subs] of lv[1]) for (const [th, en] of subs) if (th.length >= 4 && !FD.names.has(th)) FD.names.set(th, en); for (const [th, en] of TOPIC_EN) if (th.length >= 5 && !FD.names.has(th)) FD.names.set(th, en); }
  const add = (th, en, more) => { const n = t.split(th).length - 1; if (n) out.push({ th, en, sc: th.length + 3 * Math.min(4, n - 1) + (t.trim().indexOf(th) < 40 ? 4 : 0) + (more || 0) }); };
  FD.names.forEach((en, th) => add(th, en)); const W = fdTokens(t); for (const a of FD_AN) if (t.includes(a) && (W ? W.has(a) : a.length >= 4)) add(a, '', 6);
  out.sort((a, b) => b.sc - a.sc); return out.filter((x, i) => !out.slice(0, i).some((y) => y.th.includes(x.th) || (y.en && y.en === x.en))).slice(0, 4);
}
const fdSig = () => { const a = ((S.page && S.page.items) || []); return S.pid + '|' + a.length + '|' + a.reduce((h, i) => (h + (i.md ? i.md.length * 7 : 1) + (i.w || 0)) % 1e9, 0) + '|' + (S.mine.length >> 4) + '|' + ((S.page && S.page.title) || ''); };
/* now and then, once the page has been still for a while */
async function fdLook() {
  if (!FD.b) return; if (FD.pid !== S.pid) { FD.pid = S.pid; FD.list = []; FD.sig = ''; fdShow(); if (FD.el) fdOff(); }
  if (!fdOn() || !fdAuto() || !planOn('finder') || !S.pid || S.pageLoaded !== S.pid || P.size || editing || document.hidden) { fdShow(); return; }
  const g = fdSig(); if (g !== FD.last) { FD.last = g; FD.at = now(); return; } if (g === FD.sig || now() - FD.at < 3500) return; FD.sig = g; const pid = S.pid; let t = '';
  try { t = await dpText(dpPageNow()); } catch (e) { t = pageText(); } if (S.pid !== pid) return; if (!calmNow() && flagOn('calmboot')) { FD.sig = ''; FD.at = now(); return; } /* a hand came back meanwhile: looked at later */ const t0 = performance.now(); FD.list = fdTopics(((S.page && S.page.title) || '') + '\n' + t); if (LLH.topics) for (const x of LLH.topics(t, (S.page && S.page.title) || '')) if (!FD.list.some((y) => y.th === x.th || x.k.includes(y.th))) FD.list.push(x); /* task 9.19 */ jkMark('topics', performance.now() - t0); fdShow();
}
const fdKey = () => (FD.list.length ? S.pid + '|' + FD.list[0].th : '');
function fdShow() {
  const b = FD.b, on = fdOn() && fdAuto() && planOn('finder') && !!FD.list.length && FD.pid === S.pid; if (!b) return; if (!on) { b.hidden = true; return; }
  if (P.size && b.hidden) return; b.hidden = false; b.classList.toggle('fdnew', !FD.seen[fdKey()]); const t = 'มีสื่อเรื่อง ' + FD.list[0].th + ' แตะเพื่อเลือก'; if (b.title !== t) { b.title = t; b.setAttribute('aria-label', t); }
}

/* ----- the card ----- */
function fdStyle() {
  if ($('#fdStyle')) return; const s = document.createElement('style'); s.id = 'fdStyle';
  s.textContent = '.pagenav #bFind{display:flex !important;position:relative;color:var(--muted)}.pagenav #bFind[hidden]{display:none !important}.pagenav.mini #bFind{height:34px}#bFind.fdnew{color:var(--fg)}#bFind.fdnew::after{content:"";position:absolute;right:7px;top:5px;width:9px;height:9px;border-radius:50%;background:#E07A1F;box-shadow:0 0 0 2px var(--surface)}.pagenav.mini #bFind.fdnew::after{top:1px}'
    + '#fdPanel{position:fixed;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));width:min(372px,calc(100 * var(--vw, 1vw) - 24px));max-height:min(620px,calc(100 * var(--vh, 1vh) - 276px));z-index:18;display:flex;flex-direction:column;background:var(--surface);color:var(--fg);border:1px solid var(--line);border-radius:20px;box-shadow:var(--shadow);overflow:hidden;font-family:var(--ui)}#fdPanel .fdh{display:flex;align-items:center;gap:8px;padding:10px 8px 6px 16px}#fdPanel h2{margin:0;flex:1;font-size:18px;line-height:1.4}#fdPanel .fdh .btn{min-height:44px}'
    + '#fdPanel .fdc{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 8px}#fdPanel .fdb{overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 14px 12px;overscroll-behavior:contain}#fdPanel h3{margin:10px 0 6px;font-size:15px;color:var(--muted);font-weight:600}#fdPanel .fdg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#fdPanel .fdi{position:relative;display:flex;flex-direction:column;min-width:0;padding:0;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--fg);font:inherit;font-size:13px;line-height:1.35;overflow:hidden;cursor:pointer;text-align:left}'
    + '#fdPanel .fdt{display:flex;align-items:center;justify-content:center;height:84px;background:#fff;color:#535E6C;overflow:hidden;font-size:13px;text-align:center}#fdPanel .fdt img,#fdPanel .fdt svg,#fdPanel .fdt canvas{width:100%;height:100%;object-fit:contain;display:block}#fdPanel .fdn{padding:5px 7px 6px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#fdPanel .fdn small{display:block;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis}#fdPanel .fdi.busy{opacity:.5}#fdPanel .fdi.put::after{content:"";position:absolute;inset:0;border-radius:11px;box-shadow:inset 0 0 0 3px #2F9E6B;pointer-events:none}'
    + '#fdPanel .fdf{display:flex;gap:6px;padding:8px 14px;border-top:1px solid var(--line)}#fdPanel .fdf input{flex:1;min-width:0;min-height:44px;box-sizing:border-box;padding:0 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--fg);font:inherit;font-size:16px}#fdPanel .fdk{display:flex;align-items:center;gap:8px;min-height:44px;margin-top:10px;font-size:14px;color:var(--muted)}#fdPanel .fdk input{width:20px;height:20px;accent-color:var(--accent)}#fdPanel .note{font-size:14px;line-height:1.5}'
    + '.penwriting #fdPanel{opacity:.35}@media (max-width:600px){#fdPanel{left:0;right:0;bottom:0;width:auto;max-height:46%;border-radius:20px 20px 0 0;padding-bottom:env(safe-area-inset-bottom)}}'; document.head.appendChild(s);
}
const fdE = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
/* the slides (findslide.js): topics and places of the slide on the screen, or of the next one, instead of the page's */
const fdTop = () => (fsOn() ? FS.list[FS.at] : FD.list);
function fdOff() { FD.run++; ftDrop(); if (FD.el) FD.el.remove(); FD.el = null; FD.cur = null; fsSide(false); window.removeEventListener('pointerdown', fdPen, true); }
/* back to writing with the pen: out of the way by itself */
function fdPen(e) { if (e.pointerType === 'pen' && FD.el && vp.contains(e.target) && !FD.el.contains(e.target)) fdOff(); }
function fdOpen(q) {
  if (FD.el && !q) { fdOff(); return; } const D = fsOn(); if (!fdOn() || (!S.page && !D)) return; fdStyle(); if (!planOn('finder')) { planGate('finder'); return; } if (D) fsSeen(); else if (FD.list.length) { FD.seen[fdKey()] = 1; fdShow(); }
  if (!FD.el) {
    const d = (FD.el = fdE('div', 'no-ink')); d.id = 'fdPanel'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', D ? 'สื่อของเรื่องในสไลด์' : 'สื่อของเรื่องในหน้านี้');
    const h = fdE('div', 'fdh'), x = fdE('button', 'btn', 'ปิด'); x.type = 'button'; x.onclick = fdOff; h.appendChild(fdE('h2')); h.appendChild(x); d.appendChild(h); if (D) fsWho(d); d.appendChild(fdE('div', 'fdc')); d.appendChild(fdE('div', 'fdb'));
    const f = fdE('form', 'fdf'), i = fdE('input'), b = fdE('button', 'btn', 'ค้นหา'); i.placeholder = 'หาเรื่องอื่น'; i.setAttribute('aria-label', 'หาเรื่องอื่น'); i.maxLength = 80; b.type = 'submit'; i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') fdOff(); }; f.onsubmit = (e) => { e.preventDefault(); const t = i.value.trim(); if (t) { i.blur(); fdGo({ th: t, en: /[ก-๙]/.test(t) ? '' : t, own: 1 }); } }; f.appendChild(i); f.appendChild(b); d.appendChild(f); ftMic(f, i, b);
    document.body.appendChild(d); window.addEventListener('pointerdown', fdPen, true); if (D) fsSide(true);
  }
  if (fdTop().length) fdGo(fdTop()[0]); else { FD.el.querySelector('h2').textContent = 'หาสื่อ'; FD.el.querySelector('.fdc').hidden = true; const B = FD.el.querySelector('.fdb'); B.textContent = ''; B.appendChild(fdE('div', 'note', D ? 'สไลด์นี้ยังไม่มีชื่อเรื่องที่รู้จัก พิมพ์เรื่องที่อยากได้ด้านล่าง' : 'หน้านี้ยังไม่มีชื่อเรื่องที่รู้จัก พิมพ์เรื่องที่อยากได้ด้านล่าง')); if (!D) fdKeep(B); }
}
function fdKeep(B) { const l = fdE('label', 'fdk'), c = fdE('input'); c.type = 'checkbox'; c.checked = fdAuto(); c.onchange = () => { if (c.checked) store_ls.del('tp-fd-off'); else store_ls.set('tp-fd-off', '1'); FD.sig = ''; fdShow(); }; l.appendChild(c); l.appendChild(fdE('span', '', 'มีจุดบอกเมื่อเจอสื่อของเรื่องในหน้า')); B.appendChild(l); }
/* loc: only what is on this device (the slide changed, nobody tapped): the web waits for a tap */
async function fdGo(T, loc) {
  const run = ++FD.run, el = FD.el, ok = () => FD.run === run && FD.el === el; FD.cur = T; el.querySelector('h2').textContent = 'สื่อเรื่อง ' + T.th;
  const C = el.querySelector('.fdc'), B = el.querySelector('.fdb'), D = fsOn(), L = fdTop().filter((x) => x.th !== T.th); C.textContent = ''; C.hidden = !L.length; for (const x of L.slice(0, 3)) { const b = fdE('button', 'chip', x.th); b.type = 'button'; b.onclick = () => fdGo(x); C.appendChild(b); }
  B.textContent = ''; B.scrollTop = 0; const wait = fdE('div'), sec = (name) => { const h = fdE('h3', '', name), g = fdE('div', 'fdg'), o = fdE('div'); o.hidden = true; o.appendChild(h); o.appendChild(g); B.insertBefore(o, wait); return { add: (c) => { g.appendChild(c); o.hidden = false; }, note: (t) => { o.appendChild(fdE('div', 'note', t)); o.hidden = false; }, n: () => g.children.length }; };
  B.appendChild(wait); const mine = sec('ที่คุณเคยใช้'), app = sec('แอปวาดให้'), web = sec('ภาพฟรีจากเว็บ'); waitLine(wait, 'กำลังหา'); if (!D) fdKeep(B);
  await Promise.all([fdMine(T, mine, ok).catch(() => {}), fdApp(T, app, ok).catch(() => {}), (loc ? fsLater(T, web) : fdWeb(T, web, ok)).catch(() => { if (ok()) web.note('ค้นภาพจากเว็บไม่ได้ตอนนี้ ลองอีกครั้งเมื่อมีอินเทอร์เน็ต'); })]); if (!ok()) return; wait.textContent = '';
  if (!mine.n() && !app.n() && !web.n() && !loc && !B.querySelector('.note')) B.insertBefore(fdE('div', 'note', 'ยังไม่เจอสื่อเรื่องนี้ ลองพิมพ์คำอื่นด้านล่าง'), wait);
}
function fdCard(pic, name, small, put) {
  const b = fdE('button', 'fdi'), t = fdE('span', 'fdt'), n = fdE('span', 'fdn', name); b.type = 'button'; b.setAttribute('aria-label', (fsOn() ? 'วางบนสไลด์ ' : 'วางลงหน้า ') + name); if (pic) t.appendChild(pic); else t.innerHTML = '<svg viewBox="0 0 84 60" aria-hidden="true" fill="none" stroke="#8A94A3" stroke-width="2.2" stroke-linecap="round"><path d="M14 46c10-34 40-38 54 0" stroke-dasharray="2 6"/><circle cx="47" cy="20" r="6" fill="#F0B27A" stroke="#B4551D"/><path d="M8 50h68"/></svg>'; if (small) { const s = fdE('small', '', small); s.setAttribute('data-notr', '1'); s.title = small; n.appendChild(s); } n.setAttribute('data-notr', '1'); b.appendChild(t); b.appendChild(n);
  b.onclick = async () => { if (b.classList.contains('busy') || (!S.page && !fsOn())) return; b.classList.add('busy'); let ok = false; try { ok = await put(); } catch (e) { ok = false; } b.classList.remove('busy'); if (ok === false) toast('วางไม่สำเร็จ ลองอีกครั้ง', 2600); else if (ok) b.classList.add('put'); }; return b;
}

/* ----- where the page is empty: the free place nearest to the middle of what is on the screen ----- */
function fdSpot(w, h) {
  const r = vp.getBoundingClientRect(), a = toLogical(r.left, r.top), z = toLogical(r.right, r.bottom), V = [Math.max(10, a[0]), Math.max(10, a[1]), Math.min(W - 10, z[0]), Math.min(H - 10, z[1])], R = [], pr = FD.el && window.innerWidth > 600 && FD.el.getBoundingClientRect(), pl = pr ? toLogical(pr.left - 12, 0)[0] : 0; if (pr && pl - V[0] > w) V[2] = Math.min(V[2], pl); /* not under the card */ else if (FD.el && !pr) V[3] = Math.min(V[3], Math.max(V[1] + 80, toLogical(0, FD.el.getBoundingClientRect().top)[1]));
  const cx = (V[0] + V[2]) / 2, cy = (V[1] + V[3]) / 2;
  for (const it of visibleItems()) if (!isBgItem(it)) R.push(tightItemBox(it)); for (const q of shownStrokes()) R.push(sbox(q.s)); let best = null;
  for (let y = V[1]; y <= Math.max(V[1], V[3] - h); y += 24) for (let x = V[0]; x <= Math.max(V[0], V[2] - w); x += 24) { let c = 0; for (const b of R) { const ox = Math.min(x + w + 8, b[2]) - Math.max(x - 8, b[0]), oy = Math.min(y + h + 8, b[3]) - Math.max(y - 8, b[1]); if (ox > 0 && oy > 0) c += ox * oy; } const s = c * 10 + Math.hypot(x + w / 2 - cx, y + h / 2 - cy); if (!best || s < best[0]) best = [s, x, y]; }
  FD.over = best ? best[0] - 2000 > 0 : false; return best ? [Math.round(clamp(best[1], 0, Math.max(0, W - w))), Math.round(clamp(best[2], 0, Math.max(0, H - h)))] : viewSpot(w, h);
}

/* as big as fits there, down to a little under half */
function fdFit(w, ar, more) { let p = null; for (const k of [1, 0.8, 0.62, 0.48]) { const q = Math.round(w * k); p = fdSpot(q, q * ar + (more || 0)); if (!FD.over) return [p[0], p[1], q]; } const q = Math.round(w * 0.7); p = fdSpot(q, q * ar + (more || 0)); return [p[0], p[1], q]; }

/* ----- 1. one's own ----- */
const fdText = (d) => ((d.title || '') + ' ' + (d.items || []).map((i) => (i ? (i.md || '') + ' ' + (i.alt || '') + ' ' + (i.caption || '') + ' ' + (i.title || '') : '')).join(' ')).toLowerCase();
/* each(box, name of its notebook) for what is found, six at most; read from this device only */
async function fdOwn(T, ok, each) {
  const D = fsOn(), q = T.th.toLowerCase(), seen = new Set(), nbs = (S.nbs || []).slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 60); let t0 = performance.now(), n = 0;
  for (const nb of nbs) {
    const all = String(nb.title || '').toLowerCase().includes(q); for (const pid of (nb.pages || []).slice(0, 300)) {
      if (performance.now() - t0 > 7) { await new Promise((r) => setTimeout(r, 0)); if (!ok()) return; t0 = performance.now(); }
      if (pid === S.pid && !D) continue; let d = null; try { d = S.store.peek ? S.store.peek('pages/' + pid) : await S.store.get('pages/' + pid); } catch (e) { d = null; } if (!d || !d.items || !(all || fdText(d).includes(q))) continue;
      for (const it of d.items) {
        if (!it || it.lock || it.zhide || it.tp || it.ex || it.qref || !(D ? /^(img|svg)$/ : /^(img|svg|graph|scene|sim|video)$/).test(it.type || '')) continue; const k = it.asset || it.svg || JSON.stringify(it.spec || it.exprs || it.id); if (seen.has(k)) continue; seen.add(k); if (n >= 6) return; n++; each(it, nb.title || '');
      }
    }
  }
}
async function fdMine(T, S1, ok) {
  const card = (it, book) => {
        let pic = null; if (it.type === 'img' && okAsset(it.asset)) { pic = fdE('img'); pic.alt = ''; setAssetSrc(pic, it.asset); } else if (it.type === 'svg') { pic = fdE('span', 'fdt'); pic.innerHTML = cleanSvg(it.svg || ''); }
        const nm = it.type === 'graph' ? 'กราฟ' : it.type === 'scene' || it.type === 'sim' ? (it.spec && it.spec.title) || 'แบบจำลอง' : it.type === 'video' ? 'วิดีโอ' : it.type === 'svg' ? 'รูปวาด' : 'รูป';
        S1.add(fdCard(pic, nm, book, () => { if (fsOn()) return fsPutOwn(it, nm); if (it.type === 'scene' && !planSimOk(it.spec)) return null; const c = clone(it), w = Math.min(it.w || 400, 420, W - 20); for (const x of ['id', 'by', 'teacher', 'zk', 'story', 'proto', 'np', 'zlock']) delete c[x]; const p = it.type === 'graph' || it.type === 'sim' ? fdSpot(w, w * 0.8).concat(w) : fdFit(w, it.ar || 0.7); addItem(Object.assign(c, { x: p[0], y: p[1], w: p[2] })); return true; }));
  };
  const had = fsOn() && FS.pre.get(T.th); if (had) { const L = await had; if (ok()) for (const x of L) card(x[0], x[1]); return; } await fdOwn(T, ok, card);
}

/* ----- 2. what the app draws itself ----- */
async function fdApp(T, A, ok) {
  let n = 0; const q = T.th.replace(/^(การเคลื่อนที่แบบ|การเคลื่อนที่ของ|การเคลื่อนที่|กฎของ|กฎการ|การ|แบบ|เรื่อง)/, '').trim() || T.th, put = (spec, w, h) => () => { if (!S.page || !planSimOk(spec)) return null; const sp = scClean(JSON.parse(JSON.stringify(spec))), ww = w || 440, p = h ? fdFit(ww, h / ww) : fdSpot(ww, ww * 0.9).concat(ww); addItem(Object.assign({ type: 'scene', spec: sp, x: p[0], y: p[1], w: p[2] }, MODEV.scene('scNoFrame')(sp) ? { fr: 0 } : {})); return true; };
  if (flagOn('animals')) try { await need('scene'); await need('animals'); if (!ok()) return; for (const a of AN_LIST) if (n < 3 && (a[1] === T.th || (T.own && q.length > 1 && (a[1] + ' ' + a[3]).split(/\s+/).includes(q)))) { let c = null; try { const u = anThumb(a[0]); if (u) { c = fdE('img'); c.alt = ''; c.src = u; } } catch (e) { c = null; } n++; A.add(fdCard(c, a[1], fsOn() ? 'ภาพนิ่ง' : 'สามมิติ เคลื่อนที่ได้', fsOn() ? () => fsPutAnimal(a[0], a[1]) : put(anSpec(a[0]), 340, 255))); } } catch (e) { /* that part is off */ }
  let sim = false; /* a model of just this name, whose numbers can be changed, is offered alone */ if (!fsOn() && flagOn('scene')) try { await need('scene'); if (!ok()) return; sim = Object.keys(SCENE_TPL).some((k) => (SCENE_TPL[k] || []).some((t) => t[0] === T.th)); } catch (e) { /* that part is off */ }
  if (!sim && !fsOn() && flagOn('livelay')) try { await need('livelay'); if (!ok()) return; for (const x of LLH.cards(T.th)) { const p = fdE('span', 'fdt'); p.innerHTML = x.svg || ''; n++; A.add(fdCard(x.svg ? p : null, x.name, tr('เคลื่อนที่ได้ อยู่ใต้ลายมือ', 'moving, under your writing'), async () => { fdOff(); return x.put(); })); } } catch (e) { /* that part is off */ }
  if (q.length < 3 || fsOn()) return; try { await need('scene'); if (!ok()) return; for (const k of Object.keys(SCENE_TPL)) for (const t of SCENE_TPL[k] || []) { if (n >= 6 || !t[2] || t[2].animal) continue; if (String(t[0] + ' ' + (t[3] || '')).includes(q) || q.includes(t[0])) { n++; A.add(fdCard(null, t[0], 'แบบจำลอง', put(t[2]))); } } } catch (e) { /* that part is off */ }
}

/* ----- 3. free pictures ----- */
/* English words for a Thai topic, from the encyclopedia's own link between its languages */
async function fdEn(th) { const j = await (await fetch('https://th.wikipedia.org/w/api.php?format=json&origin=*&action=query&redirects=1&prop=langlinks&lllang=en&generator=search&gsrlimit=1&gsrsearch=' + encodeURIComponent(th))).json(), p = Object.values((j.query && j.query.pages) || {})[0], l = p && p.langlinks && p.langlinks[0]; return l ? String(l['*'] || l.title || '').replace(/\s*\(.*\)$/, '') : ''; }
async function fdWeb(T, Q, ok) {
  if (webBlocked()) return; if (navigator.onLine === false) { Q.note('ยังไม่มีอินเทอร์เน็ต ภาพจากเว็บจะมาเมื่อต่อแล้ว'); return; }
  let en = T.en || ''; if (!en) { try { en = await fdEn(T.th); } catch (e) { en = ''; } if (!ok()) return; T.en = en; } const q = en || T.th;
  const [d, b, o] = await Promise.all([commonsSearch(q, 'drawing', 6), commonsSearch(q, 'bitmap', 8), openverseSearch(q, 8)]); if (!ok()) return; const L = [], seen = new Set(); for (let i = 0; i < 8; i++) for (const s of [d, b, o]) if (s[i] && !seen.has(s[i].url)) { seen.add(s[i].url); L.push(s[i]); }
  for (const m of L.slice(0, 12)) { const im = fdE('img'); im.alt = ''; im.loading = 'lazy'; im.src = m.thumb; const c = fdCard(im, m.name, m.credit || '', () => (fsOn() ? fsPutWeb(m) : fdPut(m))); im.onerror = () => c.remove(); Q.add(c); }
}
/* kept in the notebook, its plain background gone, its maker written under it */
async function fdGet(m) {
  const A = await getAssets(); let ar = m.w && m.h ? m.h / m.w : 0.7, asset = null, cut = 0;
  if (A) try { const r = await fetch(m.thumb); if (!r.ok) throw new Error('fetch'); let blob = await r.blob(); const c = await fdCut(blob).catch(() => null); if (c) { blob = c.blob; ar = c.ar; cut = 1; } else { const p = await prepImage(new File([blob], 'web', { type: blob.type || 'image/jpeg' })); blob = p.blob; if (p.ar) ar = p.ar; } asset = (await A.upload(blob, { type: blob.type || 'image/png' })).id; } catch (e) { asset = null; }
  return { ar, asset, cut };
}
async function fdPut(m) {
  const pid = S.pid, { ar, asset, cut } = await fdGet(m);
  if (S.pid !== pid) return null; const w = Math.round(Math.min(340, W - 20, 300 / ar)), p = fdFit(w, ar, 30); addItem(Object.assign({ type: 'img', x: p[0], y: p[1], w: p[2], ar: Math.round(ar * 1000) / 1000, credit: m.credit, src: m.page, alt: m.name }, cut ? { cut: 1 } : {}, asset ? { asset } : { url: m.thumb })); return true;
}
/* only a background of one even colour, and only when a fair part of the picture stays (bgcut.js) */
async function fdCut(blob) {
  if (!flagOn('sketch') || /svg|gif/.test(blob.type)) return null; await need('sketch'); const u = URL.createObjectURL(blob); let im = null; try { im = await new Promise((a, b) => { const x = new Image(); x.onload = () => a(x); x.onerror = b; x.src = u; }); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
  const k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k)), cv = fdE('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.drawImage(im, 0, 0, w, h); const D = c.getImageData(0, 0, w, h);
  const done = MODEV.sketch('(D,w,h)=>{const o={it:CUT.it,w:CUT.w,h:CUT.h,orig:CUT.orig,cur:CUT.cur,tol:CUT.tol,holes:CUT.holes};try{CUT.w=w;CUT.h=h;CUT.orig=D;CUT.cur=new ImageData(new Uint8ClampedArray(D.data),w,h);CUT.tol=12;CUT.holes=false;const B=cutBorderRefs();if(B.clear>0.6||B.cover<0.96||B.refs.length!==1)return null;cutFlat(B);return CUT.cur}finally{Object.assign(CUT,o)}}')(D, w, h); if (!done) { cv.width = 1; return null; }
  let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (done.data[(y * w + x) * 4 + 3] > 8) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (n < w * h * 0.04 || x1 - x0 < 20 || y1 - y0 < 20) { cv.width = 1; return null; }
  c.putImageData(done, 0, 0); const o = fdE('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(cv, x0, y0, o.width, o.height, 0, 0, o.width, o.height); const b = await new Promise((r) => o.toBlob(r, 'image/png')), ar = o.height / o.width; cv.width = o.width = 1; return b ? { blob: b, ar } : null;
}

/* ----- its button by the page number, and one in the settings ----- */
function fdBoot() {
  if (FD.b || !fdOn()) return; fdStyle(); const nav = document.querySelector('.pagenav'), n = $('#pgNum'); if (!nav || !n) return; const b = (FD.b = fdE('button')); b.id = 'bFind'; b.type = 'button'; b.hidden = true;
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17l5-4.5 3.5 3 3-2.5 4 3.5"/></svg>'; b.onclick = () => fdOpen(); nav.insertBefore(b, n); setInterval(() => { fdLook().catch(() => {}); }, 1500);
  const r = document.querySelector('#helpSet .row2'); if (r && !$('#bFindMedia')) { const s = fdE('button', 'btn', 'หาสื่อของเรื่องในหน้า'); s.type = 'button'; s.id = 'bFindMedia'; s.onclick = () => { closeSheets(); $('#menu').hidden = true; if (!FD.el) fdOpen(); }; r.appendChild(s); }
}

/* ---------- pictures for the slides (task 3.8, step 3; switch "deckmedia"; goes with finder.js) ----------
   While a deck is open the same finder works for the slide on the screen, or for the next one: a button with the same small dot in
   the bar over the slides, the same card beside them.
   - Ahead of time, and only on this device: what this slide and the next one are about, and what the user has of it in their own
     notebooks (fsLook). No word leaves the device before a tap; when the slide changes with the card open, the web waits for a tap.
   - A tap on a picture puts it on the slide: the deck's own picture of a slide (img and imgs), so it is saved, exported to HTML and
     PowerPoint and shown by older versions like any other. A slide has one picture: another one takes its place. One undo each.
   - med keeps the layout the slide had, and lets the layouts that show no picture show this one (slideHtml).
   - Never while the slides fill the screen: that is what the audience is looking at (fsOn). Nor for participants (fdOn) */
const FS = { list: [[], []], at: 0, undo: [], pre: new Map(), deck: null, i: -1, b: null, u: null, seen: {}, tm: 0 };
const fsView = () => document.getElementById('deckView');
function fsOn() { const v = fsView(); return !!(v && !v.hidden && !v.classList.contains('full') && DK.deck && flagOn('deckmedia')); }
const fsAt = () => clamp(DK.i + FS.at, 0, DK.deck.slides.length - 1), fsNext = () => DK.i + 1 < DK.deck.slides.length;
const fsWords = (s) => (s ? [s.title].concat(s.points || [], s.stat ? [s.stat.label] : [], [s.notes]).filter(Boolean).join('\n').replace(/\$[^$]*\$/g, ' ') : '');
const fsKey = () => (FS.list[0].length ? DK.i + '|' + FS.list[0][0].th : '');

/* showDeck calls this each time a slide is shown */
function fdDeck() {
  if (!fdOn() || !flagOn('deckmedia')) return; const v = fsView(), d = DK.deck; if (!v || !d) return;
  if (!FS.b) fsBar(v); if (FS.deck !== d) { FS.deck = d; FS.undo = []; FS.pre.clear(); FS.seen = {}; FS.i = -1; }
  if (FD.el && (!FD.el.classList.contains('fddk') || !fsOn())) fdOff(); if (!fsOn()) return;
  const turned = FS.i !== DK.i; FS.i = DK.i; fsBtns(); clearTimeout(FS.tm); FS.tm = setTimeout(() => fsLook(turned), 40);
}
function fsLook(turned) {
  if (!fsOn()) return; const S2 = DK.deck.slides, all = fdTopics(DK.deck.title || ''), of = (s) => { const L = fdTopics(fsWords(s)); L.own = L.length; for (const x of all) if (L.length < 4 && !L.some((y) => y.th === x.th)) L.push(x); return L; };
  FS.list = [of(S2[DK.i]), fsNext() ? of(S2[DK.i + 1]) : []]; fsBtns();
  if (turned && FD.el) { FS.at = 0; const T = FD.cur, L = FS.list[0]; if (!(T && (T.own || (L[0] && L[0].th === T.th)))) { if (L.length) fdGo(L[0], 1); else { const w = FD.el; FD.el = null; w.remove(); window.removeEventListener('pointerdown', fdPen, true); fdOpen(); } } }
  if (FD.el) { fsWhoShow(); if (FD.cur && !FD.cur.own) FS.seen[fsKey()] = 1; fsBtns(); }
  clearTimeout(FS.tm); FS.tm = setTimeout(fsAhead, 1200);
}
/* what the user's own notebooks have of this slide and the next, ready before the card is opened */
async function fsAhead() {
  const d = DK.deck; if (!planOn('finder')) return;
  for (const L of FS.list.slice()) { const T = L[0]; if (!T || FS.pre.has(T.th)) continue; const out = [], ok = () => fsOn() && DK.deck === d; const p = fdOwn(T, ok, (it, book) => out.push([it, book])).then(() => out, () => out); FS.pre.set(T.th, p); await p; if (!ok()) { FS.pre.delete(T.th); return; } }
}

/* ----- the bar over the slides, and the line of the card that says which slide ----- */
function fsBar(v) {
  const s = fdE('style'); s.textContent = '#dkFind{position:relative}#dkFind.fdnew::after{content:"";position:absolute;right:5px;top:5px;width:9px;height:9px;border-radius:50%;background:#E07A1F;box-shadow:0 0 0 2px var(--surface)}#dkFind[hidden],#dkUndo[hidden]{display:none}#fdPanel.fddk{z-index:36;bottom:calc(64px + env(safe-area-inset-bottom));max-height:calc(100 * var(--vh, 1vh) - 150px)}#fdPanel .fdw{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:0 14px 8px}#fdPanel .fdw .chip,#fdPanel .fdw .btn{min-height:44px}#fdPanel .fdw .btn{font-size:14px;padding:0 12px;margin-left:auto}#fdPanel .fdw .note{width:100%}#fdPanel .fdw .note:empty{display:none}'
    + '@media (min-width:601px){.deckview.fdside .dkwrap{margin-right:396px}}@media (max-width:600px){#fdPanel.fddk{bottom:0;max-height:calc(46 * var(--vh, 1vh))}.deckview.fdside{padding-bottom:calc(46 * var(--vh, 1vh))}}@media (max-width:900px){.dkbar .btn{padding-left:9px;padding-right:9px}.dkbar #dkTheme{max-width:120px}}@media (min-width:601px) and (max-height:500px){.deckview.fdside .dknav{margin-right:396px}}@media (max-height:500px){#fdPanel.fddk{bottom:8px;max-height:calc(100 * var(--vh, 1vh) - 72px)}}@media (min-width:601px) and (max-aspect-ratio:1/1){.deckview.fdside .dkwrap{margin-right:12px}.deckview.fdside{padding-bottom:calc(46 * var(--vh, 1vh))}#fdPanel.fddk{left:12px;width:auto;bottom:12px;max-height:calc(46 * var(--vh, 1vh) - 24px)}#fdPanel.fddk .fdg{grid-template-columns:repeat(6,1fr)}}'; document.head.appendChild(s); fdStyle();
  const b = (FS.b = fdE('button', 'btn', 'หาสื่อ')), u = (FS.u = fdE('button', 'btn', 'ย้อนกลับ')); b.id = 'dkFind'; u.id = 'dkUndo'; b.type = u.type = 'button'; u.hidden = true; b.onclick = () => { if (!FD.el) { FS.at = 0; clearTimeout(FS.tm); fsLook(false); } fdOpen(); }; u.onclick = fsUndo; const e = $('#dkEdit'); e.before(u); e.before(b);
  document.addEventListener('keydown', (e2) => { if (!fsOn() || DK.edit || !(e2.metaKey || e2.ctrlKey) || e2.shiftKey || e2.altKey || (e2.code || '') !== 'KeyZ' || !FS.undo.length || /^(INPUT|TEXTAREA)$/.test((e2.target || {}).tagName || '')) return; e2.preventDefault(); fsUndo(); });
  /* closed or filling the screen: nothing of the finder stays */
  if (window.MutationObserver) new MutationObserver(() => { if (FD.el && FD.el.classList.contains('fddk') && !fsOn()) fdOff(); }).observe(v, { attributes: true, attributeFilter: ['hidden', 'class'] });
}
function fsBtns() {
  if (!FS.b) return; const on = fdOn() && planOn('finder'), L = FS.list[0]; FS.b.hidden = !on; FS.u.hidden = !on || !FS.undo.length;
  const dot = on && fdAuto() && !!L.own && !FS.seen[fsKey()]; FS.b.classList.toggle('fdnew', dot); FS.b.title = dot ? 'มีสื่อเรื่อง ' + L[0].th + ' แตะเพื่อเลือก' : 'หาสื่อของสไลด์นี้';
}
function fsSeen() { FS.seen[fsKey()] = 1; fsBtns(); }
/* the slides stay whole beside the card */
function fsSide(on) { const v = fsView(); if (!v || v.classList.contains('fdside') === !!on) return; v.classList.toggle('fdside', !!on); if (!v.hidden) fitDeck(); }
function fsWho(d) { d.classList.add('fddk'); d.appendChild(fdE('div', 'fdw')); d.addEventListener('keydown', (e) => e.stopPropagation()); setTimeout(fsWhoShow, 0); fsWhoShow(d); }
function fsWhoShow(d) {
  const w = (d || FD.el) && (d || FD.el).querySelector('.fdw'); if (!w) return; const say = w.querySelector('.note'), t = say && FS.said === fsAt() ? say.textContent : ''; w.textContent = '';
  const go = (k) => { FS.at = k; fsWhoShow(); const L = FS.list[k], T = FD.cur; if (T && T.own) return; if (L.length) fdGo(L[0]); };
  ['สไลด์นี้'].concat(fsNext() ? ['สไลด์ถัดไป'] : []).forEach((n, k) => { const b = fdE('button', 'chip', n); b.type = 'button'; b.setAttribute('aria-pressed', FS.at === k ? 'true' : 'false'); b.onclick = () => go(k); w.appendChild(b); });
  const s = DK.deck.slides[fsAt()]; if (s && s.img != null) { const b = fdE('button', 'btn', 'เอารูปออก'); b.type = 'button'; b.onclick = () => { fsPut(fsAt(), null); }; w.appendChild(b); } w.appendChild(fdE('div', 'note', t));
}
/* the card follows the slide by itself: free pictures are looked up when this is tapped */
async function fsLater(T, Q) { if (webBlocked()) return; Q.note(''); const n = FD.el.querySelector('.fdb .note'), b = fdE('button', 'btn', 'หาภาพฟรีจากเว็บ'); b.type = 'button'; b.style.minHeight = '44px'; b.onclick = () => fdGo(T); if (n) { n.classList.remove('note'); n.appendChild(b); } }

/* ----- on the slide ----- */
function fsPut(i, im) {
  const d = DK.deck, s = d && d.slides[i]; if (!s) return null; FS.undo.push({ d, s, was: { img: s.img, layout: s.layout, med: s.med }, n: (d.imgs || []).length }); if (FS.undo.length > 40) FS.undo.shift();
  if (im) { if (!s.med) s.med = s.layout || 'bullets'; if (/^(bullets|summary)$/.test(s.layout || 'bullets')) s.layout = 'split'; d.imgs = d.imgs || []; s.img = d.imgs.push(im) - 1; } else { s.img = null; if (s.med) { s.layout = s.med; delete s.med; } }
  fsSave(); if (im) for (const x of document.querySelectorAll('#fdPanel .fdi.put')) x.classList.remove('put'); showDeck(DK.i); fsWhoShow(); FS.said = i;
  if (im && i !== DK.i && FD.el) { const n = FD.el.querySelector('.fdw .note'); if (n) n.textContent = tr('วางบนสไลด์ที่ ' + (i + 1) + ' แล้ว', 'Put on slide ' + (i + 1)); } return true;
}
function fsUndo() {
  const u = FS.undo.pop(); if (!u || u.d !== DK.deck) { fsBtns(); return; } for (const k of ['img', 'layout', 'med']) if (u.was[k] === undefined) delete u.s[k]; else u.s[k] = u.was[k];
  if (u.d.imgs && u.d.imgs.length > u.n) u.d.imgs.length = u.n; fsSave(); const i = u.d.slides.indexOf(u.s); if (i >= 0 && i !== DK.i && i !== DK.i + 1) showDeck(i); else showDeck(DK.i); for (const x of document.querySelectorAll('#fdPanel .fdi.put')) x.classList.remove('put'); if (FD.el) fsWhoShow();
}
function fsSave() { deckSaveLater(); deckSaveLater.flush(); }
/* the place is the one of the moment of the tap, however long the picture takes; the deck may have been closed since */
async function fsWith(make) { const d = DK.deck, i = fsAt(), im = await make(); if (!im || !im.asset) return false; if (DK.deck !== d) return null; return fsPut(i, im); }
const fsPutWeb = (m) => fsWith(async () => { const g = await fdGet(m); return { asset: g.asset, what: m.name, credit: m.credit || '', src: m.page || '' }; });
const fsPutOwn = (it, name) => fsWith(async () => { const o = { what: it.alt || name }; if (it.credit) { o.credit = it.credit; if (it.src) o.src = it.src; } o.asset = it.type === 'img' ? it.asset : await fsKeep(await fsSvg(it)); return o; });
async function fsKeep(cv) { const b = cv && (await new Promise((r) => cv.toBlob(r, 'image/png'))); if (cv) cv.width = cv.height = 1; const A = b && (await getAssets()); return A ? (await A.upload(b, { type: 'image/png' })).id : null; }
async function fsSvg(it) {
  const ar = it.ar || 0.7, w = 1100, h = Math.max(20, Math.round(w * ar)), e = fdE('div'); e.innerHTML = cleanSvg(it.svg || ''); const g = e.querySelector('svg'); if (!g) return null; g.setAttribute('width', w); g.setAttribute('height', h); g.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const im = new Image(); await new Promise((a, b) => { im.onload = a; im.onerror = b; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(g)); }); const cv = fdE('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(im, 0, 0, w, h); return cv;
}
/* an animal stands still on a slide: seen as in the list of animals, large */
const fsPutAnimal = (id, name) => fsWith(async () => {
  const X = MODEV.animals, D = X('AN')[id], an = X('anNew')(D), w = 1100, h = 825, cv = fdE('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); anDraw(c, w, h, { animal: id, pen: true, clean: true, thumb: true }, { st: { t: 0, an }, cam: { yaw: an.h + Math.PI - 0.5, pitch: 0.28, zoom: 1.2 } });
  const p = c.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (p[(y * w + x) * 4 + 3] > 30) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) { cv.width = 1; return null; } x0 = Math.max(0, x0 - 10); y0 = Math.max(0, y0 - 10); const o = fdE('canvas'); o.width = Math.min(w, x1 + 10) - x0; o.height = Math.min(h, y1 + 10) - y0; o.getContext('2d').drawImage(cv, -x0, -y0); cv.width = 1; return { asset: await fsKeep(o), what: name };
});

/* ---------- the finder by voice (task 3.8, step 4; switch "findtalk"; goes with finder.js and mickit.js) ----------
   A microphone by the search box of the card: press, say one sentence, and what it is about is looked up. The way of the
   companion's microphone (palvoice.js): the same question before the first time, the same two ways to listen, only while pressed on.
   - It never listens by itself and has nothing to do with the listening for a name (palear.js), which gives the microphone up
     meanwhile (RD.mic). The sound is not kept, nor are the words: they are the search words of this once, as if typed.
   - It ends by itself when the sentence is over, by a second press, and at once when the card closes, the app goes away, or
     anything outside the card is touched. Nowhere to listen: no button */
const FT = { on: false, busy: false, way: null, rec: null, b: null, i: null, bar: null, done: '', cur: '', ping: 0, max: 0, quiet: 0, gen: 0 };
async function ftMic(f, i, go) {
  const w = await pv2Way('findtalk'); if (!w || !f.isConnected || !FD.el || !FD.el.contains(f)) return; FT.way = w; FT.i = i; const b = (FT.b = fdE('button', 'btn')), bar = (FT.bar = fdE('div', 'fdm'));
  if (!$('#ftStyle')) { const s = fdE('style'); s.id = 'ftStyle'; s.textContent = '#fdMic{flex:none;width:44px;min-width:44px;height:44px;padding:0;display:inline-flex;align-items:center;justify-content:center}#fdMic[aria-pressed="true"]{background:var(--accent);color:var(--accent-fg);border-color:transparent}#fdPanel .fdm{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;padding:10px 16px 2px;font-size:15px;line-height:1.55;border-top:1px solid var(--line)}#fdPanel .fdm[hidden]{display:none}#fdPanel .fdm div{flex:1 1 100%}#fdPanel .fdm .btn{min-height:44px}#fdPanel .fdm:not([hidden])+.fdf{border-top:0}'; document.head.appendChild(s); }
  b.id = 'fdMic'; b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.title = 'พูดเรื่องที่อยากได้'; b.setAttribute('aria-label', b.title); b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';
  bar.hidden = true; bar.setAttribute('role', 'status'); f.before(bar); go.before(b); b.onclick = ftPress; i.addEventListener('input', ftDrop); f.addEventListener('submit', ftDrop);
}
function ftSay(t, acts) { const b = FT.bar; if (!b) return; b.textContent = ''; b.hidden = !t; if (!t) return; const d = fdE('div'); d.innerHTML = String(t).split(' ').map((w) => '<span class="nowrap">' + esc(w) + '</span>').join(' '); b.appendChild(d); for (const a of acts || []) { const k = fdE('button', 'btn' + (a[2] ? ' solid' : ''), a[0]); k.type = 'button'; k.id = a[3]; k.onclick = a[1]; b.appendChild(k); } }
function ftPress() {
  if (FT.on) { ftStop(); return; } if (FT.busy) return;
  if (FT.way.away && store_ls.get(PV2_OK) !== '1') { ftSay(pv2Tells(), [[tr('ไม่ใช้', 'No thanks'), () => ftSay(''), false, 'ftNo'], [tr('ตกลง', 'OK'), () => { store_ls.set(PV2_OK, '1'); ftBegin(); }, true, 'ftYes']]); return; } ftBegin();
}
/* the microphone is one: whoever listened or read aloud stops, and the one that listens for a name goes on afterwards */
function ftHold(on) { if (!!RD.mic === on) return; RD.mic = on; window.dispatchEvent(new CustomEvent('burin-read', { detail: on ? 'mic' : false })); }
async function ftBegin() {
  if (FT.on || FT.busy || !FD.el || document.hidden) return; rdHush(); ftHold(true); const g = ++FT.gen; Object.assign(FT, { busy: true, done: '', cur: '' }); FT.i.blur(); ftSay(tr('กำลังเปิดไมโครโฟน', 'Opening the microphone')); let err = '';
  try { if (FT.way.app) { const r = await pv2Shell().voiceStart({ mode: 'push', names: [] }); if (g !== FT.gen) { try { pv2Shell().voiceStop(); } catch (e) { /* over */ } return; } if (!r || !r.ok) err = (r && r.error) || 'audio'; } else ftWeb(); } catch (e) { err = 'audio'; FT.rec = null; }
  FT.busy = false; if (g !== FT.gen) return; if (err) { ftHold(false); ftSay(pv2Err(err)); return; }
  FT.on = true; FT.b.setAttribute('aria-pressed', 'true'); ftSay(tr('กำลังฟัง พูดเรื่องที่อยากได้', 'Listening. Say what you want')); if (FT.way.app) FT.ping = setInterval(() => { const B = pv2Shell(); if (B && FT.on && B.voicePing) B.voicePing(); }, 4000); FT.max = setTimeout(ftStop, 15000);
}
function ftWeb() {
  const rec = new (pv2Web())(); let err = ''; rec.lang = 'th-TH'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1; FT.rec = rec;
  rec.onresult = (e) => { if (FT.rec !== rec) return; let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; ftHear(t, false); }; rec.onerror = (e) => { err = e.error || 'audio'; };
  rec.onend = () => { if (FT.rec !== rec) return; FT.rec = null; ftEnd(err === 'not-allowed' ? 'mic' : err === 'service-not-allowed' ? 'denied' : err === 'network' ? 'network' : err && err !== 'no-speech' && err !== 'aborted' ? 'audio' : ''); }; rec.start();
}
window.addEventListener('burin-voice', (e) => { const d = e.detail || {}; if (!FT.on || !FT.way.app) return; if (d.k === 'text') ftHear(String(d.text || ''), !!d.final); else if (d.k === 'state' && !d.on) { if (/^(away|interrupted|ping)$/.test(d.why)) ftDrop(); else ftEnd(d.why === 'error' ? 'audio' : ''); } });
const ftAll = () => (FT.done + ' ' + FT.cur).trim();
/* a pause after some words is the end of the sentence */
function ftHear(t, final) { if (!FT.on) return; if (final) { FT.done = (FT.done + ' ' + t).trim(); FT.cur = ''; } else FT.cur = t; clearTimeout(FT.quiet); if (ftAll()) FT.quiet = setTimeout(ftStop, 1800); }
function ftStop() { if (!FT.on) return; clearTimeout(FT.quiet); clearTimeout(FT.max); try { if (FT.rec) FT.rec.stop(); else if (FT.way.app) pv2Shell().voiceStop(); } catch (e) { /* the timer below */ } FT.max = setTimeout(() => { if (FT.on) { const r = FT.rec; FT.rec = null; if (r) try { r.abort(); } catch (e) { /* over */ } ftEnd(''); } }, 2500); }
function ftClear() { clearInterval(FT.ping); clearTimeout(FT.max); clearTimeout(FT.quiet); FT.on = FT.busy = false; if (FT.b) FT.b.setAttribute('aria-pressed', 'false'); ftHold(false); }
/* at once, and nothing that was said is used */
function ftDrop() { if (!FT.on && !FT.busy) return; FT.gen++; const r = FT.rec; FT.rec = null; try { if (r) r.abort(); else if (FT.way.app) pv2Shell().voiceStop(); } catch (e) { /* over */ } FT.done = FT.cur = ''; ftClear(); ftSay(''); }
function ftEnd(err) {
  if (!FT.on) return; const t = ftAll(); FT.done = FT.cur = ''; ftClear(); if (!FD.el) return; const T = ftTopic(t); if (!T) { ftSay(err ? pv2Err(err) : tr('ไม่ได้ยินชื่อเรื่อง ลองพูดอีกครั้ง หรือพิมพ์ก็ได้', 'I did not catch it. Say it once more, or type it')); return; }
  ftSay(''); FT.i.value = T.th; fdGo(T);
}
/* what is asked for: a topic the app knows, or the sentence without the words that only ask */
const FT_ASK = new Set('ช่วย ขอ หา อยาก ได้ อยากได้ เห็น ดู เอา ค้นหา ค้น รูป ภาพ รูปภาพ สื่อ เรื่อง เกี่ยวกับ ของ ให้ หน่อย ที ด้วย นะ ครับ ค่ะ คะ จ้ะ จ๊ะ สิ ซิ ผม ฉัน หนู find show me a an the picture pictures image images of please about'.split(' '));
function ftTopic(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 200); if (!t) return null; const L = fdTopics(t)[0]; if (L) return { th: L.th, en: L.en, own: 1 };
  let w = null; try { if (window.Intl && Intl.Segmenter) w = Array.from(new Intl.Segmenter('th', { granularity: 'word' }).segment(t)).map((x) => x.segment); } catch (e) { w = null; } if (!w) w = t.split(/( )/);
  const no = (x) => !x.trim() || FT_ASK.has(x.toLowerCase()); while (w.length && no(w[0])) w.shift(); while (w.length && no(w[w.length - 1])) w.pop(); t = w.join('').trim().slice(0, 80); return t ? { th: t, en: /[ก-๙]/.test(t) ? '' : t, own: 1 } : null;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) ftDrop(); }); window.addEventListener('pagehide', ftDrop);
window.addEventListener('pointerdown', (e) => { if ((FT.on || FT.busy) && FD.el && !FD.el.contains(e.target)) ftDrop(); }, true);

