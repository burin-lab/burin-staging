/* BURIN part: finder (loaded when first used) */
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
  try { t = await dpText(dpPageNow()); } catch (e) { t = pageText(); } if (S.pid !== pid) return; FD.list = fdTopics(((S.page && S.page.title) || '') + '\n' + t); fdShow();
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
function fdOff() { FD.run++; if (FD.el) FD.el.remove(); FD.el = null; FD.cur = null; window.removeEventListener('pointerdown', fdPen, true); }
/* back to writing with the pen: out of the way by itself */
function fdPen(e) { if (e.pointerType === 'pen' && FD.el && vp.contains(e.target) && !FD.el.contains(e.target)) fdOff(); }
function fdOpen(q) {
  if (FD.el && !q) { fdOff(); return; } if (!fdOn() || !S.page) return; fdStyle(); if (!planOn('finder')) { planGate('finder'); return; } if (FD.list.length) { FD.seen[fdKey()] = 1; fdShow(); }
  if (!FD.el) {
    const d = (FD.el = fdE('div', 'no-ink')); d.id = 'fdPanel'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'สื่อของเรื่องในหน้านี้');
    const h = fdE('div', 'fdh'), x = fdE('button', 'btn', 'ปิด'); x.type = 'button'; x.onclick = fdOff; h.appendChild(fdE('h2')); h.appendChild(x); d.appendChild(h); d.appendChild(fdE('div', 'fdc')); d.appendChild(fdE('div', 'fdb'));
    const f = fdE('form', 'fdf'), i = fdE('input'), b = fdE('button', 'btn', 'ค้นหา'); i.placeholder = 'หาเรื่องอื่น'; i.setAttribute('aria-label', 'หาเรื่องอื่น'); i.maxLength = 80; b.type = 'submit'; i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') fdOff(); }; f.onsubmit = (e) => { e.preventDefault(); const t = i.value.trim(); if (t) { i.blur(); fdGo({ th: t, en: /[ก-๙]/.test(t) ? '' : t, own: 1 }); } }; f.appendChild(i); f.appendChild(b); d.appendChild(f);
    document.body.appendChild(d); window.addEventListener('pointerdown', fdPen, true);
  }
  if (FD.list.length) fdGo(FD.list[0]); else { FD.el.querySelector('h2').textContent = 'หาสื่อ'; FD.el.querySelector('.fdc').hidden = true; const B = FD.el.querySelector('.fdb'); B.textContent = ''; B.appendChild(fdE('div', 'note', 'หน้านี้ยังไม่มีชื่อเรื่องที่รู้จัก พิมพ์เรื่องที่อยากได้ด้านล่าง')); fdKeep(B); }
}
function fdKeep(B) { const l = fdE('label', 'fdk'), c = fdE('input'); c.type = 'checkbox'; c.checked = fdAuto(); c.onchange = () => { if (c.checked) store_ls.del('tp-fd-off'); else store_ls.set('tp-fd-off', '1'); FD.sig = ''; fdShow(); }; l.appendChild(c); l.appendChild(fdE('span', '', 'มีจุดบอกเมื่อเจอสื่อของเรื่องในหน้า')); B.appendChild(l); }
async function fdGo(T) {
  const run = ++FD.run, el = FD.el, ok = () => FD.run === run && FD.el === el; FD.cur = T; el.querySelector('h2').textContent = 'สื่อเรื่อง ' + T.th;
  const C = el.querySelector('.fdc'), B = el.querySelector('.fdb'), L = FD.list.filter((x) => x.th !== T.th); C.textContent = ''; C.hidden = !L.length; for (const x of L.slice(0, 3)) { const b = fdE('button', 'chip', x.th); b.type = 'button'; b.onclick = () => fdGo(x); C.appendChild(b); }
  B.textContent = ''; B.scrollTop = 0; const wait = fdE('div'), sec = (name) => { const h = fdE('h3', '', name), g = fdE('div', 'fdg'), o = fdE('div'); o.hidden = true; o.appendChild(h); o.appendChild(g); B.insertBefore(o, wait); return { add: (c) => { g.appendChild(c); o.hidden = false; }, note: (t) => { o.appendChild(fdE('div', 'note', t)); o.hidden = false; }, n: () => g.children.length }; };
  B.appendChild(wait); const mine = sec('ที่คุณเคยใช้'), app = sec('แอปวาดให้'), web = sec('ภาพฟรีจากเว็บ'); waitLine(wait, 'กำลังหา'); fdKeep(B);
  await Promise.all([fdMine(T, mine, ok).catch(() => {}), fdApp(T, app, ok).catch(() => {}), fdWeb(T, web, ok).catch(() => { if (ok()) web.note('ค้นภาพจากเว็บไม่ได้ตอนนี้ ลองอีกครั้งเมื่อมีอินเทอร์เน็ต'); })]); if (!ok()) return; wait.textContent = '';
  if (!mine.n() && !app.n() && !web.n() && !B.querySelector('.note')) B.insertBefore(fdE('div', 'note', 'ยังไม่เจอสื่อเรื่องนี้ ลองพิมพ์คำอื่นด้านล่าง'), wait);
}
function fdCard(pic, name, small, put) {
  const b = fdE('button', 'fdi'), t = fdE('span', 'fdt'), n = fdE('span', 'fdn', name); b.type = 'button'; b.setAttribute('aria-label', 'วางลงหน้า ' + name); if (pic) t.appendChild(pic); else t.innerHTML = '<svg viewBox="0 0 84 60" aria-hidden="true" fill="none" stroke="#8A94A3" stroke-width="2.2" stroke-linecap="round"><path d="M14 46c10-34 40-38 54 0" stroke-dasharray="2 6"/><circle cx="47" cy="20" r="6" fill="#F0B27A" stroke="#B4551D"/><path d="M8 50h68"/></svg>'; if (small) { const s = fdE('small', '', small); s.setAttribute('data-notr', '1'); s.title = small; n.appendChild(s); } n.setAttribute('data-notr', '1'); b.appendChild(t); b.appendChild(n);
  b.onclick = async () => { if (b.classList.contains('busy') || !S.page) return; b.classList.add('busy'); let ok = false; try { ok = await put(); } catch (e) { ok = false; } b.classList.remove('busy'); if (ok === false) toast('วางไม่สำเร็จ ลองอีกครั้ง', 2600); else if (ok) b.classList.add('put'); }; return b;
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
async function fdMine(T, S1, ok) {
  const q = T.th.toLowerCase(), seen = new Set(), nbs = (S.nbs || []).slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 60); let t0 = performance.now(), n = 0;
  for (const nb of nbs) {
    const all = String(nb.title || '').toLowerCase().includes(q); for (const pid of (nb.pages || []).slice(0, 300)) {
      if (performance.now() - t0 > 7) { await new Promise((r) => setTimeout(r, 0)); if (!ok()) return; t0 = performance.now(); }
      if (pid === S.pid) continue; let d = null; try { d = S.store.peek ? S.store.peek('pages/' + pid) : await S.store.get('pages/' + pid); } catch (e) { d = null; } if (!d || !d.items || !(all || fdText(d).includes(q))) continue;
      for (const it of d.items) {
        if (!it || it.lock || it.zhide || it.tp || it.ex || it.qref || !/^(img|svg|graph|scene|sim|video)$/.test(it.type || '')) continue; const k = it.asset || it.svg || JSON.stringify(it.spec || it.exprs || it.id); if (seen.has(k)) continue; seen.add(k); if (n >= 6) return; n++;
        let pic = null; if (it.type === 'img' && okAsset(it.asset)) { pic = fdE('img'); pic.alt = ''; setAssetSrc(pic, it.asset); } else if (it.type === 'svg') { pic = fdE('span', 'fdt'); pic.innerHTML = cleanSvg(it.svg || ''); }
        const nm = it.type === 'graph' ? 'กราฟ' : it.type === 'scene' || it.type === 'sim' ? (it.spec && it.spec.title) || 'แบบจำลอง' : it.type === 'video' ? 'วิดีโอ' : it.type === 'svg' ? 'รูปวาด' : 'รูป';
        S1.add(fdCard(pic, nm, nb.title || '', () => { if (it.type === 'scene' && !planSimOk(it.spec)) return null; const c = clone(it), w = Math.min(it.w || 400, 420, W - 20); for (const x of ['id', 'by', 'teacher', 'zk', 'story', 'proto', 'np', 'zlock']) delete c[x]; const p = it.type === 'graph' || it.type === 'sim' ? fdSpot(w, w * 0.8).concat(w) : fdFit(w, it.ar || 0.7); addItem(Object.assign(c, { x: p[0], y: p[1], w: p[2] })); return true; }));
      }
    }
  }
}

/* ----- 2. what the app draws itself ----- */
async function fdApp(T, A, ok) {
  let n = 0; const q = T.th.replace(/^(การเคลื่อนที่แบบ|การเคลื่อนที่ของ|การเคลื่อนที่|กฎของ|กฎการ|การ|แบบ|เรื่อง)/, '').trim() || T.th, put = (spec, w, h) => () => { if (!S.page || !planSimOk(spec)) return null; const sp = scClean(JSON.parse(JSON.stringify(spec))), ww = w || 440, p = h ? fdFit(ww, h / ww) : fdSpot(ww, ww * 0.9).concat(ww); addItem(Object.assign({ type: 'scene', spec: sp, x: p[0], y: p[1], w: p[2] }, MODEV.scene('scNoFrame')(sp) ? { fr: 0 } : {})); return true; };
  if (flagOn('animals')) try { await need('scene'); await need('animals'); if (!ok()) return; for (const a of AN_LIST) if (n < 3 && (a[1] === T.th || (T.own && q.length > 1 && (a[1] + ' ' + a[3]).split(/\s+/).includes(q)))) { let c = null; try { const u = anThumb(a[0]); if (u) { c = fdE('img'); c.alt = ''; c.src = u; } } catch (e) { c = null; } n++; A.add(fdCard(c, a[1], 'สามมิติ เคลื่อนที่ได้', put(anSpec(a[0]), 340, 255))); } } catch (e) { /* that part is off */ }
  if (q.length < 3) return; try { await need('scene'); if (!ok()) return; for (const k of Object.keys(SCENE_TPL)) for (const t of SCENE_TPL[k] || []) { if (n >= 6 || !t[2] || t[2].animal) continue; if (String(t[0] + ' ' + (t[3] || '')).includes(q) || q.includes(t[0])) { n++; A.add(fdCard(null, t[0], 'แบบจำลอง', put(t[2]))); } } } catch (e) { /* that part is off */ }
}

/* ----- 3. free pictures ----- */
/* English words for a Thai topic, from the encyclopedia's own link between its languages */
async function fdEn(th) { const j = await (await fetch('https://th.wikipedia.org/w/api.php?format=json&origin=*&action=query&redirects=1&prop=langlinks&lllang=en&generator=search&gsrlimit=1&gsrsearch=' + encodeURIComponent(th))).json(), p = Object.values((j.query && j.query.pages) || {})[0], l = p && p.langlinks && p.langlinks[0]; return l ? String(l['*'] || l.title || '').replace(/\s*\(.*\)$/, '') : ''; }
async function fdWeb(T, Q, ok) {
  if (webBlocked()) return; if (navigator.onLine === false) { Q.note('ยังไม่มีอินเทอร์เน็ต ภาพจากเว็บจะมาเมื่อต่อแล้ว'); return; }
  let en = T.en || ''; if (!en) { try { en = await fdEn(T.th); } catch (e) { en = ''; } if (!ok()) return; T.en = en; } const q = en || T.th;
  const [d, b, o] = await Promise.all([commonsSearch(q, 'drawing', 6), commonsSearch(q, 'bitmap', 8), openverseSearch(q, 8)]); if (!ok()) return; const L = [], seen = new Set(); for (let i = 0; i < 8; i++) for (const s of [d, b, o]) if (s[i] && !seen.has(s[i].url)) { seen.add(s[i].url); L.push(s[i]); }
  for (const m of L.slice(0, 12)) { const im = fdE('img'); im.alt = ''; im.loading = 'lazy'; im.src = m.thumb; const c = fdCard(im, m.name, m.credit || '', () => fdPut(m)); im.onerror = () => c.remove(); Q.add(c); }
}
/* kept in the notebook, its plain background gone, its maker written under it */
async function fdPut(m) {
  const pid = S.pid, A = await getAssets(); let ar = m.w && m.h ? m.h / m.w : 0.7, asset = null, cut = 0;
  if (A) try { const r = await fetch(m.thumb); if (!r.ok) throw new Error('fetch'); let blob = await r.blob(); const c = await fdCut(blob).catch(() => null); if (c) { blob = c.blob; ar = c.ar; cut = 1; } else { const p = await prepImage(new File([blob], 'web', { type: blob.type || 'image/jpeg' })); blob = p.blob; if (p.ar) ar = p.ar; } asset = (await A.upload(blob, { type: blob.type || 'image/png' })).id; } catch (e) { asset = null; }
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

