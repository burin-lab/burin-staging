/* BURIN part: recall (loaded when first used) */
/* ---------- what every kind of card in the app shares (task 8.6): the companion's review before an exam (palreview.js) and the cards
   made from the pages (recall.js) are both built with this file, so there is one way of spacing, one way of finding a term on a
   page, and one rule about homework. The two parts live apart (either may be loaded without the other), so the file goes into both.

   How the days are worked out, in full: a card remembered goes one step up PQ2_LAD and stays away for that many days; almost
   remembered stays on its step and comes back a little sooner; not remembered goes back to the start. Where there is a day it is
   needed by, no wait is longer than a quarter of the days left, so it is met a few times more before then ---------- */
const PQ2_LAD = [1, 1, 3, 6, 12, 25, 50, 100];
const pq2I = (v, a, b, d) => { const n = Math.round(+v); return isFinite(n) ? clamp(n, a, b) : d; };
const pq2T = (s, n) => (typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n) : '');
/* how long to leave a thing before it comes back: longer each time it held, shorter where it is shaky, never past a quarter of what is left, so it is met a few times more */
function pq2Gap(b, s, left) { const g = PQ2_LAD[clamp(b, 0, PQ2_LAD.length - 1)] * (s != null && s < 0.5 ? 0.6 : s != null && s > 0.85 ? 1.3 : 1); return Math.max(1, Math.round(Math.min(g, Math.max(1, left * 0.25)))); }
/* one card after it was tried. v: 0 not remembered, 1 almost, 2 remembered; left: days to the day it is needed by; top: the last step */
function pq2Step(c, v, td, left, top) { c.x = v === 2 ? Math.min(top, c.x + 1) : v === 1 ? Math.max(1, c.x) : 0; c.du = v ? td + pq2Gap(c.x, v === 1 ? 0.4 : null, left) : td; }
/* the questions of the work a teacher has set that is still open are not shown with their answers here. null: there is such work
   and it cannot be read now */
const pq2Norm = (s) => String(s || '').replace(/[\s*$]/g, '').slice(0, 300);
async function pq2Hw() {
  let known = [], kept = {}; try { known = JSON.parse(store_ls.get('tp-myhw') || '[]') || []; kept = JSON.parse(store_ls.get('tp-pq2-hw') || '{}') || {}; } catch (e) { known = []; kept = {}; }
  const cls = hwMyClasses(), out = new Set(), t = now(), open = known.filter((x) => x && x.id && (!x.due || Date.parse(x.due) > t)); if (!cls.length && !open.length) return out;
  /* by class, and work of no class one by one; what the cloud no longer has, or has shut, is not in the way */
  const ask = async () => {
    const sb = await cloudClient(), n = {}, put = (a) => { if (a && a.id) n[a.id] = a.open === false ? [] : ((a.data && a.data.qs) || []).map((q) => pq2Hash(pq2Norm(q.q))).slice(0, 80); };
    for (const c of cls) { const r = await sb.rpc('hw_class', { p_cls: c }); if (r.error) throw r.error; (r.data || []).forEach(put); }
    for (const x of open.filter((x) => !n[x.id]).slice(-12)) { const r = await sb.rpc('hw_get', { p_id: x.id }); if (r.error) throw r.error; const a = Array.isArray(r.data) ? r.data[0] : r.data; if (a) put(a); else n[x.id] = []; } return n;
  };
  const got = await Promise.race([ask().catch(() => null), new Promise((r) => setTimeout(() => r(null), 3500))]); if (got) { kept = got; try { store_ls.set('tp-pq2-hw', JSON.stringify(got)); } catch (e) { /* full */ } } else if (open.some((x) => !kept[x.id])) return null;
  for (const k of Object.keys(kept)) (kept[k] || []).forEach((h) => out.add(h)); return out;
}
function pq2Hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
/* "คำ = ความหมาย", "คำ คือ ความหมาย", **a word** with what follows, and formulas; sums and problems are left alone */
function pq2Find(text) {
  const out = [], add = (f, b) => { f = pq2T(f.replace(/\*\*/g, '').replace(/^[-*#>\d.)\s]+(?=\D)/, ''), 160); b = pq2T(b.replace(/\*\*/g, '').replace(/^[\s:=]+/, ''), 300); if (f.length > 1 && b.length > 1 && !out.some((x) => x.f === f)) out.push({ f, b }); };
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trim(); if (l.length < 5 || l.length > 460 || /^\||^\[|^```|[?？]\s*$|^\d+\s*[.)]\s.*(เท่าใด|เท่าไร|ข้อใด|จงหา)/.test(l) || /^[กขคงจ][.)]\s/.test(l)) continue;
    const fm = l.match(/\$\$?([^$]+)\$\$?/); let m;
    if (fm && /=/.test(fm[1])) { const L = fm[1].split('=')[0].trim(), rest = fm[1].slice(fm[1].indexOf('=') + 1), pre = l.slice(0, fm.index).replace(/\*\*/g, '').replace(/^[-*#>\s]+|[\s:=]+$/g, ''); if (/[a-z\\]/i.test(rest.replace(/\\(?:mathrm|text|times|cdot|circ|,)(\{[^}]*\})?/g, ''))) add(pre.length > 1 && pre.length < 80 ? L10('สูตรของ') + ' ' + pre.replace(/^สูตร(?:ของ)?\s*/, '') : '$' + L + '$ ' + L10('หาได้จากสูตรไหน'), '$' + fm[1].trim() + '$'); continue; }
    if ((m = l.match(/^(?:[-*•]\s*)?\*\*([^*]{2,80})\*\*\s*(?:[:=]|คือ|หมายถึง|is|means)?\s*(.{3,})$/))) { add(m[1], m[2]); continue; }
    if ((m = l.match(/^([a-zA-Zα-ω][\w²³]{0,3})\s*=\s*(.+)$/))) { if (/[a-zα-ω]/i.test(m[2].replace(/\d[\d.,]*\s*[a-z/²³^\d-]*/gi, ''))) add(m[1] + ' ' + L10('หาได้จากสูตรไหน'), m[1] + ' = ' + m[2]); continue; }
    if ((m = l.match(/^([^=:]{2,60}?)\s+=\s+(.{3,})$/)) || (m = l.match(/^([^=:]{2,40}?)\s*:\s+(.{3,})$/)) || (m = l.match(/^(.{2,40}?)\s*(?:คือ|หมายถึง)\s*(.{4,})$/))) { if (/[ก-๛a-z]/i.test(m[1]) && !/^(ตอบ|วิธีทำ|โจทย์|วันที่|ชื่อ|ข้อ|http)/.test(m[1]) && !/^[\d.,\s×x+*/-]+[^\s]{0,6}$/.test(m[2])) add(m[1], m[2]); }
  }
  return out;
}

/* ---------- remembering from the notebook (task 8.6, switch "recall"): cards that come from the pages one has written.
   The way in that fits a notebook written by hand is to cover: the pen is drawn over a word, a formula or a part of a picture and
   a strip of tape lies on it, hugging what is written. Each strip is a card. Its question is the page itself with the strip on, its
   answer is what lies under it, so nothing is typed, no AI is asked, and no picture is kept: a card holds the page, the place and
   the lines under it (about 150 letters), and is drawn from the page each time. Lines or a box that were moved take the strip with
   them; a card whose lines are gone, or whose page is not in the notebook now, is left aside without a word and comes back with it.
   Words with a meaning beside them and one's own questions make cards of text. An AI makes some only when its button is tapped,
   from what the pages say and nothing else, checked here (aicheck.js) and against the page before one keeps them.

   With the companion's review before an exam (palreview.js): one way of spacing (pq2Step in cardkit.js), the same three answers, and
   one home for each card. The cards of the pages live here, in settings/recall; the few typed inside an exam plan stay in that plan,
   which ends with its exam. A sitting of the exam review takes due cards of the same subject from here and gives the answer back
   here; and a card here never waits past a quarter of the days left to such an exam.

   settings/recall is { v, at, c: [cards], z: { id: day it was thrown away } }. Two devices: a card has the time it last changed, the newer
   one stays, thrown away stays thrown away; the row is read again before each write, and a cloud account keeps a copy on the device,
   so what was made offline here is not lost when the other device's row comes in first.
   Nothing counts days missed, asks to come back or is sent to anyone. ---------- */
const RL_KEY = 'settings/recall', RL_MAX = 600, RL_SIT = 20, RL_TOP = PQ2_LAD.length - 1, RL_FAR = 1e6;
const RL = { d: null, ld: null, sv: 0, ex: [], day: 0, m: null, sit: null, fit: 0, view: 'home', pick: 'cur', pids: [], cand: null, ai: null, seq: 0 };
const rlToday = () => { if (RL.day) return RL.day; const t = new Date(); return Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5); };
const rlCan = () => flagOn('recall') && !S.present && !S.show;
const rlSpan = (n) => (n <= 1 ? tr('พรุ่งนี้', 'tomorrow') : tr('อีก ' + n + '\u00a0วัน', 'in ' + n + '\u00a0days'));
const rlS = (n, w) => n + '\u00a0' + w + (n === 1 ? '' : 's'); /* English only */

/* ---------- what is kept ---------- */
const rlId = (v) => typeof v === 'string' && /^[\w~.-]{1,60}$/.test(v);
function rlCard(c) {
  if (!c || typeof c !== 'object' || !rlId(c.id) || !/^[ctq]$/.test(c.k)) return null;
  const o = { id: c.id, k: c.k, n: rlId(c.n) ? c.n : '', p: rlId(c.p) ? c.p : '', x: pq2I(c.x, 0, RL_TOP, 0), du: pq2I(c.du, 0, 90000, 0), at: +c.at || 0 };
  if (c.k === 'c') {
    o.r = (Array.isArray(c.r) ? c.r : []).filter((r) => Array.isArray(r) && r.length === 4 && r.every((v) => isFinite(+v)) && r[2] > 0 && r[3] > 0).slice(0, 8).map((r) => r.map((v) => Math.round(+v))); if (!o.r.length || !o.p) return null;
    const s = (Array.isArray(c.s) ? c.s : []).filter(rlId).slice(0, 6); if (s.length) o.s = s; if (rlId(c.t)) o.t = c.t;
    if ((s.length || o.t) && Array.isArray(c.m) && c.m.length === 2 && c.m.every((v) => isFinite(+v))) o.m = c.m.map((v) => Math.round(+v)); if (c.g) o.g = 1;
  } else { o.f = pq2T(c.f, 700); o.b = pq2T(c.b, 700); if (!o.f || !o.b) return null; if (rlId(c.q)) o.q = c.q; }
  return o;
}
function rlRow(d) {
  const z = {}, old = rlToday() - 60, src = (d && d.z) || {}; for (const k of Object.keys(src)) if (rlId(k) && src[k] > old) z[k] = src[k];
  const by = new Map(); for (const x of (d && Array.isArray(d.c) ? d.c : [])) { const c = rlCard(x); if (c && !z[c.id]) by.set(c.id, c); }
  return { v: 1, at: +(d && d.at) || 0, c: [...by.values()].slice(-RL_MAX), z };
}
function rlMerge(a, b) {
  const z = Object.assign({}, a.z, b.z), by = new Map(); for (const c of a.c.concat(b.c)) { const o = by.get(c.id); if (!z[c.id] && (!o || c.at > o.at)) by.set(c.id, c); }
  return { v: 1, at: Math.max(a.at, b.at), c: [...by.values()].slice(-RL_MAX), z };
}
/* under the prefix the account's other working copies have, so it goes with them when the account is taken off the device */
const rlMine = () => (S.store && S.store.kind === 'cloud' && CLOUD.user ? 'cloud:cfb:' + CLOUD.user.id + ':' + RL_KEY + '+' : '');
async function rlRead() { let d = rlRow(null); try { d = rlRow(await S.store.get(RL_KEY)); } catch (e) { /* offline, nothing here yet */ } return d; }
async function rlLoad(fresh) {
  if (RL.d && !fresh) return RL.d; if (RL.ld) return RL.ld;
  RL.ld = (async () => {
    if (RL.sv) await rlSaveNow(); let d = await rlRead(); const k = rlMine(); if (k) { let m = null; try { m = await IDB.get('docs', k); } catch (e) { m = null; } if (m) { const n = rlMerge(rlRow(m), d); if (n.c.length !== d.c.length || n.c.some((c) => !d.c.some((o) => o.id === c.id && o.at >= c.at))) { RL.d = n; rlSave(1500); } d = n; } }
    if (RL.d) d = rlMerge(d, RL.d); RL.d = d; rlSweep(); await rlExams(); return RL.d;
  })().finally(() => { RL.ld = null; }); return RL.ld;
}
async function rlSaveNow() {
  clearTimeout(RL.sv); RL.sv = 0; if (!RL.d) return; RL.d = rlMerge(await rlRead(), RL.d); RL.d.at = now(); const o = clone(RL.d);
  try { await S.store.set(RL_KEY, o); } catch (e) { /* with the next change */ } const k = rlMine(); if (k) try { await IDB.put('docs', k, o); } catch (e) { /* the row is enough */ }
}
function rlSave(ms) { clearTimeout(RL.sv); RL.sv = setTimeout(rlSaveNow, ms || 1200); }
document.addEventListener('visibilitychange', () => { if (document.hidden && RL.sv) rlSaveNow(); });
window.addEventListener('pagehide', () => { if (RL.sv) rlSaveNow(); });
const rlGet = (id) => RL.d.c.find((c) => c.id === id) || null;
function rlPut(c) { c.at = now(); const o = rlCard(c); if (!o) return null; const i = RL.d.c.findIndex((x) => x.id === o.id); if (i < 0) RL.d.c.push(o); else RL.d.c[i] = o; rlSave(); return o; }
function rlDrop(id) { RL.d.c = RL.d.c.filter((c) => c.id !== id); RL.d.z[id] = rlToday(); rlSave(); }
const rlFull = () => RL.d.c.length >= RL_MAX;
/* a page taken out of its notebook takes its covered cards out of sight; put back, they are there again. After two months they go */
const rlHas = (c) => { const nb = nbOf(c.n); return !!(nb && (nb.pages || []).includes(c.p)); };
const rlLive = (c) => (c.k === 'c' ? !c.g && rlHas(c) : true);
function rlSweep() { const old = now() - 60 * 864e5, all = S.nbsAll || []; /* both sides' notebooks */ if (all.length) RL.d.c = RL.d.c.filter((c) => { if (c.k !== 'c' || c.at > old) return true; const nb = all.find((n) => n.id === c.n); return !!nb && (nb.pages || []).includes(c.p); }); }
/* the days of the exams the companion was told of: subject and day only */
async function rlExams() { RL.ex = []; try { const d = await S.store.get('settings/pal-review'), td = rlToday(); for (const e of (d && d.ex) || []) if (e && e.t && CURRIC[e.t] && e.day >= td) RL.ex.push([trackSubj(e.t), e.day]); } catch (e) { /* none */ } }
function rlLeft(c) { const nb = nbOf(c.n), sj = nb && subjOf(nb)[0]; let n = RL_FAR; if (sj) for (const e of RL.ex) if (e[0] === sj) n = Math.min(n, Math.max(1, e[1] - rlToday())); return n; }
/* what an answer does to a card; ahead of its day, knowing it again tells little, so it stays where it was */
function rlNext(c, v, left) { const td = rlToday(), o = { x: c.x, du: c.du }; if (v === 2 && c.x && c.du > td) return o; pq2Step(o, v, td, Math.min(left == null ? RL_FAR : left, rlLeft(c)), RL_TOP); if (!v) o.du = td + 1; return o; }
function rlRate(id, v, left) { const c = rlGet(id); if (!c) return; Object.assign(c, rlNext(c, v, left)); rlPut(c); }
/* due now, of every notebook or one subject; two of the same page are kept apart where there are others to put between */
function rlDue(f) {
  const td = rlToday(), L = RL.d.c.filter((c) => c.du <= td && rlLive(c) && (!f || f(c))).sort((a, b) => a.du - b.du || a.x - b.x || a.at - b.at); return rlMix(L);
}
function rlMix(L) { L = L.slice(); const out = []; while (L.length) { const last = out[out.length - 1]; let i = last ? L.slice(0, 8).findIndex((c) => c.p !== last.p) : 0; if (i < 0) i = 0; out.push(L.splice(i, 1)[0]); } return out; }

/* ---------- small things for the screen ---------- */
function rlE(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
/* a line that breaks only between its phrases */
function rlP(L, cls) { const p = rlE('p', cls); L.filter(Boolean).forEach((t, i) => { if (i) p.appendChild(document.createTextNode(' ')); p.appendChild(rlE('span', t.length <= 26 ? 'rlnw' : '', t)); }); return p; }
function rlB(t, f, cls, id) { const b = rlE('button', 'btn' + (cls ? ' ' + cls : ''), t); b.type = 'button'; b.onclick = () => f(b); if (id) b.id = id; return b; }
function rlMd(cls, md) { const e = rlE('div', cls); e.setAttribute('data-notr', '1'); e.innerHTML = mdToHtml(md); typeset(e); return e; }
const RL_TAPE = 'background-color:#F3C64F;background-image:repeating-linear-gradient(115deg,rgba(255,255,255,.26) 0 7px,rgba(255,255,255,0) 7px 15px)';
function rlCss() {
  if (document.getElementById('rlCss')) return; const s = rlE('style'); s.id = 'rlCss';
  s.textContent = '.rlnw{white-space:nowrap}.rltape{position:absolute;box-sizing:border-box;border-radius:3px;' + RL_TAPE + ';box-shadow:0 1px 2px rgba(60,40,0,.28),inset 0 0 0 1px rgba(120,84,0,.16);pointer-events:none}'
    + '#rlLay{position:absolute;inset:0;z-index:6;pointer-events:none}#rlLay .rltape.up{background:none;box-shadow:inset 0 0 0 2px #C48A00}#rlLay .rltape.live{box-shadow:0 2px 7px rgba(60,40,0,.3)}body.rlcov #viewport,body.rlcov #viewport *{cursor:crosshair!important}body.rlcov #selbar{display:none!important}'
    + '#rlBar{position:fixed;z-index:19;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;padding:7px;border-radius:18px;background:var(--surface);color:var(--fg);border:1px solid var(--line);box-shadow:var(--shadow);max-width:calc(100 * var(--vw,1vw) - 16px);box-sizing:border-box}#rlBar .btn{min-height:44px;font-size:16px;white-space:nowrap}#rlBar .rlsay{padding:0 8px;font-size:16px;line-height:1.35;min-width:0}#rlBar i{display:inline-block;width:26px;height:15px;border-radius:3px;margin-right:8px;vertical-align:-2px;' + RL_TAPE + '}'
    + '#rlSheet .panel{width:min(640px,100%);gap:0}#rlSheet .btn,#rlSheet .chip{min-height:44px;font-size:16px}#rlSheet p{margin:0;line-height:1.6}#rlSheet .rlsm{font-size:15px;color:var(--muted);line-height:1.55}#rlSheet h3{margin:22px 0 8px;font-size:15px;color:var(--fg);font-weight:600}'
    + '#rlSheet .rltop{display:flex;align-items:center;gap:12px 16px;flex-wrap:wrap;margin-top:12px;padding:16px;border-radius:18px;background:var(--surface-2)}#rlSheet .rltop p{flex:1 1 220px;font-size:18px;min-width:0}#rlSheet .rltop .btn{flex:0 0 auto}'
    + '#rlSheet .rlpg{display:flex;flex-wrap:wrap;gap:6px}#rlSheet .rlnums{margin-top:8px;max-height:156px;overflow-y:auto;-webkit-overflow-scrolling:touch}#rlSheet .rlnums .chip{min-width:46px;padding:0 8px;justify-content:center;text-align:center;font-variant-numeric:tabular-nums}#rlSheet .chip[aria-pressed="true"]{background:var(--accent);color:var(--accent-fg);border-color:transparent}'
    + '#rlSheet .rlway{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;min-height:64px;margin-top:8px;padding:10px 14px;border:1px solid var(--line);border-radius:16px;background:var(--surface);color:var(--fg);font:inherit;text-align:left;cursor:pointer}#rlSheet .rlway b{display:block;font-size:17px;font-weight:600;line-height:1.5}#rlSheet .rlway small{display:block;font-size:15px;color:var(--muted);line-height:1.5}#rlSheet .rlway svg{flex:none;width:54px;height:36px}#rlSheet .rlway.main{border-color:#D9A62B;background:rgba(243,198,79,.14)}@media (hover:hover){#rlSheet .rlway:hover{border-color:var(--accent)}}#rlSheet .rlway:focus-visible{outline:3px solid var(--accent);outline-offset:1px}'
    + '#rlSheet .rlrow{display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid var(--line)}#rlSheet .rlrow>div{flex:1 1 auto;min-width:0;overflow-wrap:break-word;line-height:1.55}#rlSheet .rlrow>div *{max-width:100%}#rlSheet .rlrow p{margin:0}#rlSheet .rlrow .btn{flex:none}'
    + '#rlSheet .rlcd{display:grid;grid-template-columns:44px 1fr;gap:6px 8px;padding:10px 0;border-top:1px solid var(--line)}#rlSheet .rlcd input[type=checkbox]{width:24px;height:24px;margin:10px;accent-color:var(--accent)}#rlSheet .rlcd textarea{width:100%;box-sizing:border-box;min-height:46px;padding:9px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);font:inherit;font-size:17px;line-height:1.5;resize:none;overflow:hidden}#rlSheet .rlcd textarea+textarea,#rlSheet .rlcd .rlsm{grid-column:2}#rlSheet .rlcd.no textarea{opacity:.6}#rlSheet .rlfoot{position:sticky;bottom:-18px;display:flex;flex-wrap:wrap;gap:8px;margin:12px -18px -18px;padding:12px 18px;background:var(--surface);border-top:1px solid var(--line)}#rlSheet .rlfoot .btn{flex:1 1 auto}'
    + '#rlSit{position:fixed;inset:0;z-index:21;display:flex;flex-direction:column;background:var(--desk);color:var(--fg);padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);touch-action:none;-webkit-user-select:none;user-select:none}#rlSit:focus{outline:none}#rlSit[hidden]{display:none}#rlSit .btn{min-height:48px;font-size:17px}'
    + '#rlSit .rlh{display:flex;align-items:center;gap:8px;padding:10px 14px 8px;flex:none}#rlSit .rlh b{flex:1 1 auto;min-width:0;font-size:19px;font-weight:600;line-height:1.35}#rlSit .rlh .btn{min-height:44px;font-size:16px;flex:none}#rlSit .rlbar{height:4px;margin:0 14px;border-radius:2px;background:var(--line);flex:none;overflow:hidden}#rlSit .rlbar i{display:block;height:100%;background:#D9A62B;border-radius:2px;transition:width .3s}'
    + '#rlSit .rlm{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:10px;padding:12px 14px;width:100%;max-width:1040px;margin:0 auto;box-sizing:border-box}#rlSit .rlf{display:flex;gap:8px;justify-content:center;padding:4px 14px 14px;flex:none}#rlSit .rlf .btn{flex:0 1 240px;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.3;padding:6px 10px}#rlSit .rlf small{font-size:15px;font-weight:400;opacity:.8;white-space:nowrap}'
    + '.rlface{position:relative;overflow:hidden;border-radius:14px;background:#fff;box-shadow:0 0 0 1px rgba(20,26,34,.12),0 3px 14px rgba(20,26,34,.12)}.rlbox{flex:1 1 auto;min-height:0;min-width:0}.rlface canvas{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}.rlface .rlit{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none}.rlface .rlit .item,.rlface .rlit .item *{pointer-events:none!important;animation:none!important}.rlface .rlit.dk .item:not(.teacher):not(.hand){color:#EEF1F5}'
    + '.rlface .rltape{pointer-events:auto;cursor:pointer;transform-origin:100% 50%}.rlface .rltape.sib{background:#E9E2CF;box-shadow:inset 0 0 0 1px rgba(120,84,0,.22);cursor:default}.rlface.on .rltape.me{pointer-events:none;opacity:0;transform:translateY(-14px) rotate(-3deg) scaleX(.12)}.rlface .rlun{position:absolute;box-sizing:border-box;border-bottom:3px solid #D9A62B;pointer-events:none;opacity:0}.rlface.on .rlun{opacity:1}'
    + '.rltx{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;display:flex;flex-direction:column;gap:10px}.rltx>div{flex:none;margin:auto 0;padding:22px;border-radius:18px;background:var(--surface);font-size:24px;line-height:1.65;text-align:center;overflow-wrap:break-word;box-shadow:0 0 0 1px var(--line)}.rltx>div p{margin:0 0 6px}.rltx>div+div{margin-top:0;box-shadow:0 0 0 2px #D9A62B}.rltx.long>div{font-size:18px;text-align:left}.rltx svg,.rltx img{max-width:100%}'
    + '#rlSit .rlpad{position:relative;flex:0 0 clamp(96px,calc(18 * var(--vh,1vh)),170px);border-radius:14px;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line);overflow:hidden}#rlSit .rlpad canvas{position:absolute;inset:0;width:100%;height:100%}#rlSit .rlpad span{position:absolute;left:14px;top:9px;font-size:15px;color:var(--muted);pointer-events:none}#rlSit .rlpad .btn{position:absolute;right:6px;top:6px;min-height:44px;font-size:15px;box-shadow:none}'
    + '@media (max-height:480px){#rlSit .rlm{flex-direction:row}#rlSit .rlpad{flex:0 0 32%;height:auto}#rlSit .rlh{padding:6px 12px 5px}#rlSit .rlf{padding:0 12px 8px}#rlSit .rlm{padding:8px 12px}}@media (max-width:480px){#rlSit .rlf .btn{font-size:16px;padding:6px 4px}#rlBar .rlsay{font-size:15px;padding:0 4px}#rlBar i{display:none}#rlBar .btn{padding:0 11px}}'
    + '@media (prefers-reduced-motion:no-preference){.rlface .rltape.me{transition:transform .3s cubic-bezier(.4,0,.7,.4),opacity .3s ease-in}.rlface .rlun{transition:opacity .25s .18s}#rlLay .rltape{transition:left .09s,top .09s,width .09s,height .09s}#rlLay .rltape.off{transition:opacity .35s,transform .35s;opacity:0;transform:translateY(-10px) rotate(-2deg)}}@media (prefers-reduced-motion:reduce){#rlSit .rlbar i{transition:none}}';
  document.head.appendChild(s);
}

/* ---------- covering: what lies under the pen ---------- */
const rlU = (L) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const r of L) { a = Math.min(a, r[0]); b = Math.min(b, r[1]); c = Math.max(c, r[2]); d = Math.max(d, r[3]); } return [a, b, c, d]; };
const rlPad = (b, n) => { const x = Math.max(0, b[0] - n), y = Math.max(0, b[1] - n); return [x, y, Math.min(W, b[2] + n) - x, Math.min(H, b[3] + n) - y].map(Math.round); };
/* lines under a stroke of the pen: those it runs through and is not dwarfed by, then the small marks above and below them (Thai vowels
   and tones are lines of their own). A tap takes the whole word round it */
function rlInk(q, b, tap) {
  const pw = b[2] - b[0], ph = b[3] - b[1], all = []; for (const r of shownStrokes()) if (r.s.k !== 'n' && r.s.k !== 'h' && r.s.p && r.s.p.length) all.push([r.s, sbox(r.s)]);
  const L = all.filter(([s, k]) => { const w = k[2] - k[0], h = k[3] - k[1]; if (w > pw * 1.6 + (tap ? 90 : 46) || h > ph * 1.6 + 120 || k[3] < b[1] - 7 || k[1] > b[3] + 7) return false; const o = Math.min(k[2], b[2] + 5) - Math.max(k[0], b[0] - 5); return tap ? o >= 0 : o >= w * 0.45 || (w < 4 && o >= 0); });
  if (!L.length) return null; let U = rlU(L.map((x) => x[1])); const has = new Set(L.map((x) => x[0])), add = (x) => { has.add(x[0]); L.push(x); U = rlU([U, x[1]]); };
  if (tap) for (let g = 0, more = true; more && g < 30; g++) { more = false; for (const x of all) if (!has.has(x[0]) && x[1][0] - U[2] < 13 && U[0] - x[1][2] < 13 && Math.min(x[1][3], U[3]) - Math.max(x[1][1], U[1]) > 0 && x[1][3] - x[1][1] < 130 && x[1][2] - x[1][0] < 240) { add(x); more = true; } }
  const V = U.slice(), vh = Math.max(16, V[3] - V[1]); for (const x of all) { const k = x[1], cx = (k[0] + k[2]) / 2; if (has.has(x[0]) || cx < V[0] - 2 || cx > V[2] + 2 || k[3] - k[1] > vh * 0.8 || k[2] - k[0] > (V[2] - V[0]) + 12) continue; if (Math.max(k[1] - V[3], V[1] - k[3]) < Math.min(16, 4 + vh * 0.45)) add(x); }
  return { r: [rlPad(U, 5)], L: L.map((x) => x[0]) };
}
/* typed words, a line at a time: a word counts when the pen ran over a third of it */
function rlWords(b, tap) {
  const out = []; let best = null; const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null, rg = document.createRange();
  for (const it of visibleItems()) {
    if ((it.type && it.type !== 'text') || zoHid(it)) continue; const el = itemsEl.querySelector('.item[data-id="' + it.id + '"]'); if (!el || el.classList.contains('editing')) continue; const k = itemBox(it); if (k[2] < b[0] || k[0] > b[2] || k[3] < b[1] || k[1] > b[3]) continue;
    const got = [], put = (q, t) => { if (q.width < 1 || q.height < 1) return; const a = toLogical(q.left, q.top), c = toLogical(q.right, q.bottom), m = (c[1] - a[1]) * 0.16; if (a[1] + m > b[3] || c[1] - m < b[1]) return; const o = Math.min(c[0], b[2]) - Math.max(a[0], b[0]); if (tap ? o >= 0 : o >= (c[0] - a[0]) * 0.34) got.push([a[0], a[1], c[0], c[1], t]); };
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : /^(BUTTON|STYLE|MJX-ASSISTIVE-MML)$/i.test(n.tagName) ? NodeFilter.FILTER_REJECT : /^MJX-CONTAINER$/i.test(n.tagName) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
    for (let n = tw.nextNode(); n;) {
      if (n.nodeType === 1) { put(n.getBoundingClientRect(), ''); let m = n; while (m && !m.nextSibling) m = m.parentNode === el ? null : m.parentNode; if (!m) break; tw.currentNode = n; let nx = tw.nextNode(); while (nx && n.contains(nx)) nx = tw.nextNode(); n = nx; continue; }
      const t = n.nodeValue; if (t.trim() && t.length < 6000) { rg.selectNodeContents(n); const z = rg.getBoundingClientRect(), a = toLogical(z.left, z.top), c = toLogical(z.right, z.bottom); if (a[1] <= b[3] && c[1] >= b[1]) { let at = 0; for (const w of seg ? Array.from(seg.segment(t), (x) => x.segment) : t.split(/(\s+)/)) { if (w.trim()) { rg.setStart(n, at); rg.setEnd(n, at + w.length); for (const q of rg.getClientRects()) put(q, w); } at += w.length; } } }
      n = tw.nextNode();
    }
    if (got.length && (!best || got.length > best.got.length)) best = { it, got };
  }
  if (!best) return null; best.got.sort((x, y) => (x[1] + x[3]) - (y[1] + y[3])); let line = null, hot = null;
  for (const g of best.got) { const cy = (g[1] + g[3]) / 2; if (!line || cy - line.cy > (g[3] - g[1]) * 0.6) { line = { cy, L: [] }; out.push(line); } line.L.push(g); }
  if (tap) { hot = out[0]; hot.L = hot.L.slice(0, 1); out.length = 0; out.push(hot); }
  return { r: out.slice(0, 8).map((l) => { const u = rlU(l.L), h = u[3] - u[1]; return rlPad([u[0], u[1] - h * 0.2, u[2], u[3] + h * 0.06], 1); }) /* room for the marks over Thai letters */, t: best.it.id, m: [best.it.x || 0, best.it.y || 0] };
}
/* print in the picture of a page (an imported PDF, a photo): the row of dark points the pen ran along, from blank row to blank row */
function rlPrint(b) {
  try {
    const it = visibleItems().find((x) => isUnderItem(x) && !llIs(x) && (x.x || 0) <= b[0] + 5 && (x.x || 0) + (x.w || W) >= b[2] - 5 && (x.y || 0) <= b[1] && (x.y || 0) + (x.w || W) * (x.ar || 1.4) >= b[3]), im = it && underImgEl(it); if (!im || !im.complete || !im.naturalWidth) return null;
    const k = im.naturalWidth / (it.w || W), up = 44, y0 = b[1] - up, w = Math.max(8, Math.round((b[2] - b[0]) * 1)), h = Math.round(b[3] - b[1] + up * 2), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.drawImage(im, (b[0] - (it.x || 0)) * k, (y0 - (it.y || 0)) * k, (b[2] - b[0]) * k, h * k, 0, 0, w, h);
    const d = c.getImageData(0, 0, w, h).data, row = []; let mean = 0; for (let y = 0; y < h; y++) { let lo = 255, hi = 0; for (let x = 0; x < w; x++) { const g = d[(y * w + x) * 4 + 1]; if (g < lo) lo = g; if (g > hi) hi = g; } row.push(hi - lo); mean += hi; }
    const ink = row.map((v) => v > 70), lo0 = up, hi0 = h - up; let a = -1; for (let y = lo0; y <= hi0 && a < 0; y++) if (ink[y]) a = y; if (a < 0) return null; let z = a; for (let y = a; y <= hi0; y++) if (ink[y]) z = y;
    while (a > 2 && (ink[a - 1] || ink[a - 2])) a--; while (z < h - 3 && (ink[z + 1] || ink[z + 2])) z++; if (z - a > (b[3] - b[1]) + 62) return null; return { r: [rlPad([b[0] - 1, y0 + a, b[2] + 1, y0 + z + 1], 3)] };
  } catch (e) { return null; }
}
function rlSnap(q, end) {
  const b = rlU(q.map((p) => [p[0], p[1], p[0], p[1]])), pw = b[2] - b[0], ph = b[3] - b[1], tap = pw < 9 && ph < 9, a = q[0], z = q[q.length - 1];
  /* a ring round a thing covers what is in the ring */
  if (end && pw > 34 && ph > 24 && Math.hypot(a[0] - z[0], a[1] - z[1]) < 0.4 * Math.max(pw, ph)) {
    let ar = 0; for (let i = 0, j = q.length - 1; i < q.length; j = i++) ar += q[j][0] * q[i][1] - q[i][0] * q[j][1];
    if (Math.abs(ar) / 2 > 0.45 * pw * ph) { const L = shownStrokes().map((r) => r.s).filter((s) => { if (!s.p || s.k === 'n') return false; const p = sparseInk(s.p); let n = 0, m = 0; for (let i = 0; i < p.length; i += 3) { m++; if (inPoly(q, p[i] / 10, p[i + 1] / 10)) n++; } return m && n / m > 0.6; }); return L.length ? { r: [rlPad(rlU(L.map(sbox)), 6)], L } : { r: [rlPad(b, 0)] }; }
  }
  const k = rlInk(q, b, tap); if (k) return k; if (!end) return tap ? null : { r: [rlPad([b[0], b[1] - 15 + Math.min(15, ph / 2), b[2], b[3] + 15 - Math.min(15, ph / 2)], 0)] };
  const w = rlWords(b, tap); if (w) return w; if (tap) return null; if (ph < 26) { const p = rlPrint(b); if (p) return p; }
  if (pw < 14 && ph < 14) return null; const gy = Math.max(0, 15 - ph / 2), gx = Math.max(0, 12 - pw / 2); return { r: [rlPad([b[0] - gx, b[1] - gy, b[2] + gx, b[3] + gy], 0)] };
}
function rlFrom(s) {
  const c = { id: 'r' + uid(), k: 'c', n: S.nid, p: S.pid, r: s.r, x: 0, du: rlToday() };
  if (s.L && s.L.length) { const L = s.L.slice().sort((x, y) => (y.p.length - x.p.length)).slice(0, 6), u = rlU(L.map(sbox)); c.s = L.map((x) => x.id); c.m = [u[0], u[1]]; } else if (s.t) { c.t = s.t; c.m = s.m; } return c;
}
/* where a card's strip lies now: with its lines or its box if they were moved, null when they are not on the page any more */
function rlAt(c, page, strokes) {
  let dx = 0, dy = 0; if (c.t) { const it = ((page && page.items) || []).find((x) => x.id === c.t); if (!it) return null; if (c.m) { dx = (it.x || 0) - c.m[0]; dy = (it.y || 0) - c.m[1]; } }
  else if (c.s) { const L = strokes.filter((r) => c.s.includes(r.s.id)); if (!L.length) return null; if (c.m && L.length === c.s.length) { const u = rlU(L.map((r) => sbox(r.s))); dx = u[0] - c.m[0]; dy = u[1] - c.m[1]; } }
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) dx = dy = 0; return c.r.map((r) => [r[0] + dx, r[1] + dy, r[2], r[3]]);
}

/* ---------- covering: the pen on the page ---------- */
const rlPct = (el, r) => { el.style.left = r[0] / W * 100 + '%'; el.style.top = r[1] / H * 100 + '%'; el.style.width = r[2] / W * 100 + '%'; el.style.height = r[3] / H * 100 + '%'; };
function rlHere() { return RL.d.c.filter((c) => c.k === 'c' && c.p === S.pid); }
function rlLayDraw() {
  const M = RL.m; if (!M) return; if (M.lay.parentNode !== pageEl) pageEl.appendChild(M.lay); M.pid = S.pid; M.lay.textContent = ''; const st = shownStrokes(); let ch = false;
  if (S.pageLoaded === S.pid) for (const c of rlHere()) { const L = rlAt(c, S.page, st); if (!L) { if (!c.g && S.ownLoaded) { c.g = 1; ch = true; } continue; } if (c.g) { delete c.g; ch = true; } for (const r of L) { const e = rlE('div', 'rltape' + (M.up === c.id ? ' up' : '')); e.dataset.id = c.id; rlPct(e, r); M.lay.appendChild(e); } }
  if (ch) rlSave(); rlBarDraw();
}
function rlBarDraw() {
  const M = RL.m, n = new Set([...M.lay.querySelectorAll('.rltape:not(.live)')].map((e) => e.dataset.id)).size, B = M.bar, key = n + '|' + (M.up || '') + '|' + M.un.length; if (B.dataset.k === key) return; B.dataset.k = key; B.textContent = '';
  const s = rlE('span', 'rlsay'); if (!M.up) s.appendChild(rlE('i')); s.appendChild(rlE('span', 'rlnw', M.up ? 'เปิดดูอยู่' : n ? tr('ปิดไว้ ' + n + '\u00a0จุด', rlS(n, 'strip')) : 'ลากทับส่วนที่อยากจำ')); B.appendChild(s);
  if (M.up) { B.appendChild(rlB('เอาแผ่นนี้ออก', () => { const c = rlGet(M.up); M.up = null; if (c) { M.un.push({ del: c }); rlDrop(c.id); } rlLayDraw(); }, '', 'rlOff')); B.appendChild(rlB('ปิดกลับ', () => { M.up = null; rlLayDraw(); }, 'solid')); return; }
  if (M.un.length) B.appendChild(rlB('ย้อนกลับ', rlUndo, '', 'rlUn')); if (n) B.appendChild(rlB('ลองนึก', () => { const L = rlHere().filter((c) => !c.g); rlCoverEnd(); rlSitStart(L, true); }, '', 'rlTry')); B.appendChild(rlB('เสร็จ', rlCoverEnd, 'solid', 'rlDone'));
}
function rlUndo() { const M = RL.m, u = M && M.un.pop(); if (!u) return; if (u.add) rlDrop(u.add); else if (u.del) rlPut(Object.assign({}, u.del, { id: 'r' + uid() })); M.up = null; if (u.p && u.p !== S.pid) openPage(u.p); rlLayDraw(); }
function rlBarSeat() {
  const M = RL.m; if (!M) return; const b = M.bar, v = vp.getBoundingClientRect(), dk = $('#dock').getBoundingClientRect(), h = b.offsetHeight || 60; const low = Math.min(v.bottom, innerHeight); let y = low - h - 14; const pn = document.querySelector('.pagenav'), pr = pn && pn.getBoundingClientRect();
  for (const r of [dk, pr]) if (r && r.width && r.top < y + h + 6 && r.bottom > y - 6 && r.left < innerWidth / 2 + b.offsetWidth / 2 + 6 && r.right > innerWidth / 2 - b.offsetWidth / 2 - 6) y = Math.min(y, r.top - h - 8); b.style.top = Math.max(8, y) + 'px';
}
async function rlCover() {
  if (!rlCan() || !S.pid) return; rlCss(); await rlLoad(); if (RL.m) { rlCoverEnd(); return; } closeSheets(); if ($('#rlSheet')) $('#rlSheet').hidden = true; closePops(); clearSel(); if (editing) commitEdit(); if (S.pageLoaded === S.pid) saveMine.flush();
  const M = (RL.m = { lay: rlE('div'), bar: rlE('div', 'no-ink'), un: [], up: null, pid: '', t: null, penAt: 0, keep: [S.pid, S.undo, S.redo] }); S.undo = []; S.redo = []; updUndo(); M.lay.id = 'rlLay'; M.bar.id = 'rlBar'; M.bar.setAttribute('role', 'toolbar'); M.bar.setAttribute('aria-label', 'ปิดส่วนที่อยากจำ'); document.body.appendChild(M.bar); document.body.classList.add('rlcov');
  vp.addEventListener('pointerdown', rlDown, true); window.addEventListener('pointermove', rlMove, true); window.addEventListener('pointerup', rlUp, true); window.addEventListener('pointercancel', rlUp, true); window.addEventListener('keydown', rlKey, true);
  M.tick = setInterval(() => { if (!rlCan() || !S.pid) { rlCoverEnd(); return; } if (M.pid !== S.pid || (M.seen !== S.pageLoaded) || M.own !== S.ownLoaded) { M.seen = S.pageLoaded; M.own = S.ownLoaded; M.up = null; rlLayDraw(); } rlBarSeat(); }, 200); rlLayDraw(); rlBarSeat();
}
function rlCoverEnd() {
  const M = RL.m; if (!M) return; RL.m = null; clearInterval(M.tick); M.lay.remove(); M.bar.remove(); document.body.classList.remove('rlcov'); vp.removeEventListener('pointerdown', rlDown, true); for (const [e, f] of [['pointermove', rlMove], ['pointerup', rlUp], ['pointercancel', rlUp], ['keydown', rlKey]]) window.removeEventListener(e, f, true);
  if (M.keep[0] === S.pid && !S.undo.length) { S.undo = M.keep[1]; S.redo = M.keep[2]; } updUndo(); if (RL.sv) rlSaveNow();
}
function rlKey(e) {
  if (!RL.m || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return; const z = (e.ctrlKey || e.metaKey) && (e.code === 'KeyZ' || e.key === 'z'); if (e.key !== 'Escape' && !z) return; e.preventDefault(); e.stopImmediatePropagation(); if (z) rlUndo(); else rlCoverEnd();
}
const rlTapeAt = (x, y) => { const L = [...RL.m.lay.querySelectorAll('.rltape')].reverse(); for (const e of L) { const r = e.getBoundingClientRect(); if (x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 3 && y <= r.bottom + 3) return e.dataset.id; } return ''; };
/* the pen and the mouse cover; a finger does too where fingers write, else it moves the page, and two fingers always do. A hand
   resting while the pen covers is nothing. A finger taken for covering is given back to the page when a second one comes */
function rlDown(e) {
  const M = RL.m; if (!M || e.target.closest('.no-ink, button, input, select, textarea, a')) return; const touch = e.pointerType === 'touch', hush = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (touch && ((M.t && M.t.pen) || now() - M.penAt < 650)) { hush(); return; } if (M.t) { if (touch && M.t.touch) { const f = M.t; M.t = null; if (f.el) f.el.remove(); onDown(f.e); } else hush(); return; }
  if (e.pointerType === 'mouse' && e.button) return; let [x, y] = toLogical(e.clientX, e.clientY); const on = rlTapeAt(e.clientX, e.clientY); if (touch && !S.finger && !on) return; hush();
  /* the pen on the page shown above or below goes over to that page, as writing does */
  if (FLOW.on && (y < -6 || y > H + 6) && flowGo(y < 0 ? -1 : 1)) { M.up = null; rlLayDraw(); [x, y] = toLogical(e.clientX, e.clientY); if (S.pageLoaded !== S.pid || !S.ownLoaded) return; } if (x < -6 || y < -6 || x > W + 6 || y > H + 6) return;
  closePops(); if (e.pointerType === 'pen') { if (palmOn()) palmFreeze(e); } else glideStop(); try { vp.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } M.t = { id: e.pointerId, e, touch, pen: e.pointerType === 'pen', on, q: [[x, y]], sx: e.clientX, sy: e.clientY, el: null, far: 0 };
}
function rlMove(e) {
  const M = RL.m, t = M && M.t; if (!t || t.id !== e.pointerId) return; e.stopImmediatePropagation(); t.far = Math.max(t.far, Math.hypot(e.clientX - t.sx, e.clientY - t.sy));
  if (t.touch && !S.finger && t.far > 10) { M.t = null; onDown(t.e); return; } const a = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const z of a.length ? a : [e]) { const p = toLogical(z.clientX, z.clientY), l = t.q[t.q.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 2) t.q.push(p); }
  if (t.far > 7 && !t.raf) t.raf = requestAnimationFrame(() => { t.raf = 0; if (M.t !== t) return; if (M.up) { M.up = null; rlLayDraw(); } const s = rlSnap(t.q, false); if (!s) return; if (!t.el) { t.el = rlE('div', 'rltape live'); M.lay.appendChild(t.el); } rlPct(t.el, s.r[0]); });
}
function rlUp(e) {
  const M = RL.m, t = M && M.t; if (!t || t.id !== e.pointerId) return; e.stopImmediatePropagation(); M.t = null; if (t.pen) { M.penAt = now(); S.lastPen = now(); } if (t.raf) cancelAnimationFrame(t.raf); if (t.el) t.el.remove(); if (e.type === 'pointercancel') return;
  if (t.far <= 7 && t.on) { M.up = M.up === t.on ? null : t.on; rlLayDraw(); return; } if (t.far <= 7 && M.up) { M.up = null; rlLayDraw(); return; }
  if (rlFull()) { toast('บัตรเต็มแล้ว ลบใบที่จำได้แล้วออกก่อน', 3200); return; } const s = rlSnap(t.q, true); if (!s) return; const c = rlPut(rlFrom(s)); if (!c) return; M.un.push({ add: c.id, p: S.pid }); if (M.un.length > 60) M.un.shift(); rlLayDraw();
}
/* from what was picked with the lasso: one strip over it, seen for a moment, and the page is as it was */
async function rlFromSel() {
  if (!rlCan() || !S.sel) return; rlCss(); const sel = S.sel, st = shownStrokes().filter((r) => sel.strokes.some((x) => x.id === r.s.id)).map((r) => r.s), its = sel.items.map(findItem).filter(Boolean); if (!st.length && !its.length) return;
  const boxes = st.map(sbox).concat(its.map((it) => (!it.type || it.type === 'text' ? tightItemBox(it) : itemBox(it)))), s = { r: [rlPad(rlU(boxes), 6)] }; if (st.length) s.L = st; else { s.t = its[0].id; s.m = [its[0].x || 0, its[0].y || 0]; } const pid = S.pid; await rlLoad(); if (S.pid !== pid) return; if (rlFull()) { toast('บัตรเต็มแล้ว ลบใบที่จำได้แล้วออกก่อน', 3200); return; }
  const c = rlPut(rlFrom(s)); if (!c) return; clearSel(); const lay = rlE('div'), e = rlE('div', 'rltape'); lay.id = 'rlLay'; rlPct(e, c.r[0]); lay.appendChild(e); pageEl.appendChild(lay); setTimeout(() => e.classList.add('off'), 900); setTimeout(() => lay.remove(), 1350); toast('เก็บเป็นบัตรแล้ว', 4200, 'ปิดเพิ่ม', () => rlCover());
}

/* ---------- a card on the screen ---------- */
/* the part of the page round the strip, drawn from the page: paper, pictures under the ink, the ink, the boxes as real words */
async function rlFace(host, c, o) {
  o = o || {}; const { page, strokes } = await pageData(c.p); if (!page) return null; const at = rlAt(c, page, strokes); if (!at) return null; const [pw, ph] = pageDims(page), vw = o.w || host.clientWidth || 600, vh = o.h || host.clientHeight || 400, u = rlU(at.map((r) => [r[0], r[1], r[0] + r[2], r[1] + r[3]]));
  /* the start of the line the strip is on is what one remembers from: it is kept in sight where it fits */
  let lo = u[0]; for (const r of strokes) { if (!r.s.p || r.s.k === 'n') continue; const b = sbox(r.s); if (b[0] < lo && b[1] < u[3] && b[3] > u[1] && b[3] - b[1] < 200) lo = b[0]; } for (const it of page.items || []) if (it && !isUnderItem(it) && it.id === c.t) lo = Math.min(lo, it.x || 0); lo = Math.max(0, lo - 24);
  const cw = Math.min(pw, Math.max((u[2] - u[0]) * 1.7, (u[3] - u[1]) * 1.6 * vw / vh, vw < 520 ? clamp(u[2] + 40 - lo, 420, 580) : clamp(u[2] + 40 - lo, 660, 900))), k = Math.min(vw / cw, 2.2), lw = vw / k, lh = vh / k, sit = (a, len, all, f) => (len >= all ? (all - len) / 2 : clamp(a - len * f, 0, all - len)), ox = clamp(Math.max(Math.min(sit((u[0] + u[2]) / 2, lw, pw, 0.5), lo), u[2] + 24 - lw), Math.min(0, (pw - lw) / 2), Math.max(0, pw - lw)), oy = lh >= ph ? 0 : sit((u[1] + u[3]) / 2, lh, ph, 0.5), dpr = Math.min(window.devicePixelRatio || 1, 2);
  const f = rlE('div', 'rlface'); f.style.height = vh + 'px'; const nb = nbOf(c.n), bg = (nb && nb.paperBg) || 'white', items = (page.items || []).filter((it) => it && !zoHid(it));
  const set = [], layer = (draw) => { const cv = rlE('canvas'); cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); const x = cv.getContext('2d'); x.setTransform(k * dpr, 0, 0, k * dpr, -ox * k * dpr, -oy * k * dpr); draw(x); f.appendChild(cv); return cv; }, boxes = (L) => { if (!L.length) return; const d = rlE('div', 'rlit' + (darkBg(bg) ? ' dk' : '')); d.style.cssText = 'width:' + pw + 'px;height:' + ph + 'px;transform:translate(' + -ox * k + 'px,' + -oy * k + 'px) scale(' + k + ')'; for (const it of L) { try { d.appendChild(buildItemEl(it, true)); } catch (e) { /* left out */ } } f.appendChild(d); set.push(d); };
  layer((x) => { const keep = [W, H]; W = pw; H = ph; try { x.save(); x.beginPath(); x.rect(0, 0, pw, ph); x.clip(); paper(x, page.paper || 'grid', bg); x.restore(); } finally { [W, H] = keep; } });
  const near = strokes.filter((r) => { if (!r.s.p) return false; const b = sbox(r.s); return b[2] > ox - 30 && b[0] < ox + lw + 30 && b[3] > oy - 30 && b[1] < oy + lh + 30; }), [un, top] = inkSplitItems(items, near);
  boxes(items.filter(isUnderItem)); layer((x) => drawInto(x, un, null)); boxes(items.filter((it) => !isUnderItem(it))); if (top.length) layer((x) => drawInto(x, top, null));
  const tape = (r, cls) => { const e = rlE('div', cls); e.style.left = (r[0] - ox) * k + 'px'; e.style.top = (r[1] - oy) * k + 'px'; e.style.width = r[2] * k + 'px'; e.style.height = r[3] * k + 'px'; f.appendChild(e); return e; };
  for (const s of o.sib || []) for (const r of rlAt(s, page, strokes) || []) if (!at.some((a) => r[0] < a[0] + a[2] && r[0] + r[2] > a[0] && r[1] < a[1] + a[3] && r[1] + r[3] > a[1])) tape(r, 'rltape sib'); for (const r of at) { tape(r, 'rlun'); const e = tape(r, 'rltape me'); e.onclick = () => { if (o.open) o.open(); }; }
  if (o.shown) f.classList.add('on'); host.textContent = ''; host.appendChild(f); set.forEach((x) => typeset(x)); /* formulas are measured, so only once it is on the screen */ return f;
}
function rlText(c, shown) {
  const q = c.q && (EX.sets || []).reduce((g, s) => g || (s.qs || []).find((x) => x.id === c.q), null), d = rlE('div', 'rltx' + ((c.f + c.b).length > 170 || /\n/.test(c.f) ? ' long' : '')), a = rlMd('', c.f); if (q) { const g = figHtml(q, 340); if (g) { const e = rlE('div'); e.innerHTML = g; a.appendChild(e); } } d.appendChild(a); if (shown) d.appendChild(rlMd('', c.b)); return d;
}

/* ---------- a sitting: one card at a time ---------- */
async function rlSitStart(L, all) {
  if (!rlCan()) return; rlCss(); await rlLoad(); const T = (RL.sit = { L: [], i: 0, n: 0, on: false, busy: false, back: [], done: 0, more: 0, all: !!all, ink: [] }), seq = ++RL.seq; let left = 0; const miss = [];
  /* a card whose lines were rubbed out has nothing to ask */
  for (const c of L) { if (T.L.length >= RL_SIT) { left++; continue; } if (c.k === 'c') { const d = await pageData(c.p).catch(() => ({})); if (seq !== RL.seq) return; if (!d.page || !rlAt(c, d.page, d.strokes || [])) { if (d.page) miss.push(c.id); continue; } } T.L.push(c.id); } for (const id of miss) { const c = rlGet(id); if (c && !c.g) { c.g = 1; rlSave(); } }
  if (T.L.some((id) => (rlGet(id) || {}).q) && !EX.loaded) await exLoad(); T.more = left; T.n = T.L.length; if (!T.n) { RL.sit = null; toast('ยังไม่มีบัตรให้ทวน', 2600); return; }
  closeSheets(); $('#toast').hidden = true; if ($('#rlSheet')) $('#rlSheet').hidden = true; let d = $('#rlSit'); if (!d) { d = rlE('div', 'no-ink'); d.id = 'rlSit'; d.hidden = true; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'ทวนความจำ'); d.tabIndex = -1; d.onkeydown = rlSitKey; document.body.appendChild(d); window.addEventListener('resize', () => { clearTimeout(RL.fit); RL.fit = setTimeout(() => { if (RL.sit && !d.hidden) rlSitDraw(); }, 180); }); }
  if (typeof BK_NAME !== 'undefined') BK_NAME.rlSit = 'กลับไปทวนต่อ'; d.hidden = false; rlSitDraw(); d.focus({ preventScroll: true });
}
function rlSitKey(e) {
  const T = RL.sit; if (!T) return; e.stopPropagation(); if (e.key === 'Escape') { rlSitEnd(); return; } const b = (q) => { const x = $('#rlSit ' + q); if (x) { e.preventDefault(); x.click(); } };
  if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return; if (!T.on && (e.key === ' ' || e.key === 'Enter')) b('#rlSee'); else if (T.on && /^[123]$/.test(e.key)) b('[data-v="' + (e.key - 1) + '"]');
}
function rlSitEnd() { RL.seq++; RL.sit = null; const d = $('#rlSit'); if (d) { if (typeof BK !== 'undefined') BK.put = false; d.hidden = true; d.textContent = ''; } if (RL.sv) rlSaveNow(); }
async function rlSitDraw() {
  const T = RL.sit, d = $('#rlSit'); if (!T || !d) return; const seq = ++RL.seq; d.textContent = ''; const h = rlE('div', 'rlh'), ti = rlE('b'), bar = rlE('div', 'rlbar'), fill = rlE('i'), m = rlE('div', 'rlm'), f = rlE('div', 'rlf'); h.appendChild(ti); bar.appendChild(fill); for (const x of [h, bar, m, f]) d.appendChild(x);
  const id = T.L[T.i], c = id && rlGet(id); fill.style.width = Math.round(T.i / Math.max(1, T.L.length) * 100) + '%'; if (id && !c) { T.i++; rlSitDraw(); return; }
  if (!c) { rlSitOver(ti, m, f, h); return; } ti.textContent = T.on ? 'ตรงกับที่นึกไหม' : 'นึกก่อน'; const nb = nbOf(c.n), no = nb ? (nb.pages || []).indexOf(c.p) + 1 : 0;
  if (no) { const b = rlB(tr('ไปหน้า\u00a0' + no, 'Go to page\u00a0' + no), () => { if (typeof BK !== 'undefined') BK.put = true; d.hidden = true; if (S.nid === c.n) openPage(c.p); else openNotebook(c.n, c.p); }, '', 'rlGo'); b.title = nb.title || ''; h.appendChild(b); } h.appendChild(rlB('ปิด', rlSitEnd, '', 'rlX'));
  const open = () => { if (T.on || RL.sit !== T || T.i >= T.L.length) return; T.on = true; if (c.k === 'c') { const g = m.querySelector('.rlface'); if (g) g.classList.add('on'); } else { const g = m.querySelector('.rltx'); if (g) g.replaceWith(rlText(c, true)); } ti.textContent = 'ตรงกับที่นึกไหม'; foot(); };
  const foot = () => { f.textContent = ''; if (!T.on) { f.appendChild(rlB('เปิดดู', open, 'solid', 'rlSee')); return; } const ds = [0, 1, 2].map((v) => rlNext(c, v).du - rlToday()), same = ds.every((n) => n === ds[0]); [['ยังไม่ได้', 0], ['เกือบได้', 1], ['จำได้', 2]].forEach(([t, v]) => { const b = rlB(t, () => rlSitRate(c, v)); /* none of the three stands out: the honest one is the right one */ b.dataset.v = v; if (!same) b.appendChild(rlE('small', '', rlSpan(ds[v]))); f.appendChild(b); }); };
  const box = rlE('div', 'rlbox'); if (c.k === 'c') m.appendChild(box); else m.appendChild(rlText(c, T.on)); m.appendChild(rlPadEl(T)); foot();
  if (c.k === 'c') { const sib = T.L.slice(T.i + 1).map(rlGet).filter((x) => x && x.k === 'c' && x.p === c.p && x.id !== c.id), r = box.getBoundingClientRect(), g = await rlFace(box, c, { w: r.width, h: r.height, sib, open, shown: T.on }); if (seq !== RL.seq) return; if (!g) { T.L.splice(T.i, 1); rlSitDraw(); return; } if (T.on) g.classList.add('on'); }
}
function rlSitRate(c, v) {
  const T = RL.sit; if (!T || !T.on) return; const again = T.back.includes(c.id); if (!again || !v) rlRate(c.id, v); /* once missed, it stays with tomorrow even when the second try goes well: that only shows it was seen a minute ago */
  if (!v && !again) { T.back.push(c.id); T.L.splice(Math.min(T.L.length, T.i + 4), 0, c.id); } T.done++; T.i++; T.on = false; T.ink = []; rlSitDraw();
}
function rlSitOver(ti, m, f, h) {
  const T = RL.sit, L = RL.d.c.filter((c) => rlLive(c) && c.du > rlToday()).sort((a, b) => a.du - b.du)[0]; ti.textContent = ''; h.appendChild(rlB('ปิด', rlSitEnd, '', 'rlX')); const w = rlE('div', 'rltx'), x = rlE('div'), p = rlP([T.more ? 'พักตรงนี้ก่อนก็ได้' : 'ครบแล้ว']); p.style.fontWeight = '600'; x.appendChild(p); if (!T.more && L) { const q = rlP(['ใบถัดไปจะกลับมา', rlSpan(L.du - rlToday())]); q.style.cssText = 'font-size:18px;color:var(--muted)'; x.appendChild(q); } w.appendChild(x); m.appendChild(w);
  if (T.more) f.appendChild(rlB('ทวนต่ออีกชุด', () => rlSitStart(rlDue()), '', 'rlMore')); f.appendChild(rlB('เสร็จ', rlSitEnd, 'solid', 'rlFin')); rlSaveNow();
}
/* a place to write the answer before looking; it stays beside the answer and is not kept */
function rlPadEl(T) {
  const d = rlE('div', 'rlpad'), cv = rlE('canvas'), s = rlE('span', '', 'ลองเขียนคำตอบตรงนี้'), x = rlB('ล้าง', () => { T.ink = []; draw(); }); d.appendChild(cv); d.appendChild(s); d.appendChild(x); const dpr = Math.min(window.devicePixelRatio || 1, 2), col = getComputedStyle(document.documentElement).getPropertyValue('--fg').trim() || '#14181F'; let P0 = null, penAt = 0;
  const seg = (c, a, b) => { c.lineWidth = 1.6 + b[2] * 2.6; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }, ctx = () => { const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineCap = 'round'; c.strokeStyle = col; return c; };
  const draw = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); const c = ctx(); for (const l of T.ink) for (let i = 1; i < l.length; i++) seg(c, l[i - 1], l[i]); s.hidden = !!T.ink.length; x.hidden = !T.ink.length; };
  const pt = (e, r) => [e.clientX - r.left, e.clientY - r.top, e.pointerType === 'pen' && e.pressure ? e.pressure : 0.45];
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (P0 || (e.pointerType === 'mouse' && e.button) || (e.pointerType === 'touch' && (now() - penAt < 1500 || Math.max(e.width || 0, e.height || 0) > 70))) return; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } const p = pt(e, cv.getBoundingClientRect()); P0 = { id: e.pointerId, l: [p, [p[0] + 0.1, p[1], p[2]]] }; T.ink.push(P0.l); s.hidden = true; x.hidden = false; seg(ctx(), P0.l[0], P0.l[1]); });
  cv.addEventListener('pointermove', (e) => { if (!P0 || P0.id !== e.pointerId) return; const r = cv.getBoundingClientRect(), c = ctx(), a = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const z of a.length ? a : [e]) { const p = pt(z, r); seg(c, P0.l[P0.l.length - 1], p); P0.l.push(p); } });
  for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, (e) => { if (P0 && P0.id === e.pointerId) { P0 = null; if (e.pointerType === 'pen') penAt = now(); } }); requestAnimationFrame(draw); return d;
}

/* ---------- the sheet: what is due, new cards, the cards of this notebook ---------- */
async function rlOpen() {
  if (!rlCan()) return; rlCss(); if (RL.m) rlCoverEnd(); let d = $('#rlSheet'); if (!d) { d = rlE('div', 'sheet no-ink'); d.id = 'rlSheet'; d.hidden = true; const p = rlE('div', 'panel'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'ทวนความจำ'); d.appendChild(p); document.body.appendChild(d); let dn = false; d.addEventListener('pointerdown', (e) => { dn = e.target === d; }); d.addEventListener('click', (e) => { if (dn && e.target === d && RL.view === 'home') rlShut(); }); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); rlShut(); } }); }
  await rlLoad(true); closeSheets(); RL.view = 'home'; RL.cand = null; if (!EX.loaded) exLoad().then(() => { if (!d.hidden && RL.view === 'home') rlDraw(true); }, () => {}); rlDraw(); d.hidden = false;
}
function rlShut() { if (RL.ai) { RL.ai.abort(); RL.ai = null; } const d = $('#rlSheet'); if (d) d.hidden = true; if (RL.sv) rlSaveNow(); }
function rlHead(p, t, back) { const h = rlE('div', 'mhead'); h.appendChild(rlE('h2', '', t)); if (back) h.appendChild(rlB('กลับ', back, '', 'rlBack')); h.appendChild(rlB('ปิด', rlShut, '', 'rlClose')); p.appendChild(h); }
const rlPages = () => (S.nb && S.nb.pages) || [];
function rlPids() { const L = rlPages(); return RL.pick === 'all' ? L.slice() : RL.pick === 'cur' ? [S.pid] : L.filter((p) => RL.pids.includes(p)); }
const RL_ICO = {
  tape: '<rect x="1" y="3" width="52" height="30" rx="4" fill="#fff" stroke="#C9D2DE"/><path d="M7 11h13 M41 11h6 M7 25h30" stroke="#5B6675" stroke-width="2.4" stroke-linecap="round"/><rect x="22" y="5.5" width="17" height="11" rx="1.5" fill="#F3C64F" stroke="#C48A00" stroke-width=".8"/><path d="M39 16l7 9 2.8-1.4z" fill="#2F4BB8"/>',
  word: '<rect x="1" y="3" width="52" height="30" rx="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 13h12 M8 23h9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M25 13h20 M25 23h15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>',
  quiz: '<rect x="1" y="3" width="52" height="30" rx="4" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="11" cy="13" r="3" fill="currentColor"/><circle cx="11" cy="23" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M19 13h26 M19 23h19" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  ai: '<rect x="1" y="3" width="52" height="30" rx="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M27 8l2.6 7.4L37 18l-7.4 2.6L27 28l-2.6-7.4L17 18l7.4-2.6z" fill="currentColor"/>'
};
function rlWay(id, ico, t, s, f, cls) { const b = rlE('button', 'rlway' + (cls ? ' ' + cls : '')); b.type = 'button'; b.id = id; b.innerHTML = '<svg viewBox="0 0 54 36" aria-hidden="true">' + RL_ICO[ico] + '</svg><span><b></b><small></small></span>'; b.querySelector('b').textContent = t; b.querySelector('small').textContent = s; b.onclick = f; return b; }
const rlAiOk = () => AI.ready('gen') && !nbFromTeacher(S.nb);
const rlSets = () => (EX.sets || []).filter((s) => (s.qs || []).length);
function rlDraw(keep) {
  const p = $('#rlSheet .panel'), top = keep ? p.scrollTop : 0; p.textContent = ''; if (RL.view === 'cand') { rlVCand(p); p.scrollTop = top; return; } if (RL.view === 'sets') { rlVSets(p); return; } rlHead(p, 'ทวนความจำ');
  const due = rlDue(), mine = RL.d.c.filter((c) => c.n === S.nid && rlLive(c)), any = RL.d.c.filter(rlLive), a = rlE('div', 'rltop'), nx = any.filter((c) => c.du > rlToday()).sort((x, y) => x.du - y.du)[0];
  if (due.length) { a.appendChild(rlP([tr('มี ' + due.length + '\u00a0ใบที่ถึงเวลานึก', rlS(due.length, 'card') + ' to remember')])); a.appendChild(rlB('เริ่มเลย', () => rlSitStart(rlDue()), 'solid', 'rlStart')); } else if (any.length) { a.appendChild(rlP(['วันนี้ไม่มีใบที่ต้องทวน', nx ? 'ใบถัดไป' : '', nx ? rlSpan(nx.du - rlToday()) : ''])); if (mine.length) a.appendChild(rlB('ทวนสมุดนี้เลย', () => rlSitStart(rlMix(mine), true), '', 'rlAll')); } else a.appendChild(rlP(['ปิดส่วนที่อยากจำไว้', 'ลองนึกก่อน', 'แล้วค่อยเปิดดู'])); p.appendChild(a);
  if (S.nb && S.pid) {
    p.appendChild(rlE('h3', '', 'ทำบัตรจากหน้าในสมุด')); const L = rlPages(), g = rlE('div', 'rlpg'); for (const [k, t] of [['cur', 'หน้านี้'], ['some', tr('เลือกหน้า', 'Choose pages')], ['all', 'ทั้งเล่ม']]) { const b = rlE('button', 'chip', t); b.type = 'button'; b.dataset.p = k; b.setAttribute('aria-pressed', RL.pick === k ? 'true' : 'false'); b.onclick = () => { RL.pick = k; if (k === 'some' && !RL.pids.some((x) => L.includes(x))) RL.pids = [S.pid]; rlDraw(true); }; g.appendChild(b); } if (L.length > 1) p.appendChild(g); else RL.pick = 'cur';
    if (RL.pick === 'some') { const n = rlE('div', 'rlpg rlnums'); L.forEach((pid, i) => { const b = rlE('button', 'chip', String(i + 1)); b.type = 'button'; b.setAttribute('aria-label', tr('หน้า ' + (i + 1), 'Page ' + (i + 1))); const on = () => b.setAttribute('aria-pressed', RL.pids.includes(pid) ? 'true' : 'false'); on(); b.onclick = () => { RL.pids = RL.pids.includes(pid) ? RL.pids.filter((x) => x !== pid) : RL.pids.concat(pid); on(); }; n.appendChild(b); }); p.appendChild(n); const cur = n.children[L.indexOf(S.pid)]; if (cur && L.length > 60) requestAnimationFrame(() => { n.scrollTop = cur.offsetTop - n.offsetTop - 50; }); }
    const none = () => { if (rlPids().length) return false; toast('เลือกหน้าก่อน', 2200); return true; };
    p.appendChild(rlWay('rlCov', 'tape', 'ปิดส่วนที่อยากจำ', 'ลากปากกาทับคำ สูตร หรือส่วนของรูป', () => { if (none()) return; const pid = rlPids()[0]; rlShut(); if (pid !== S.pid && RL.pick === 'some') openPage(pid); rlCover(); }, 'main'));
    p.appendChild(rlWay('rlFind', 'word', 'หาคำกับความหมายให้', 'แอปหาจากข้อความในหน้า ไม่ใช้ AI', (e) => { if (none()) return; const s = e.currentTarget.querySelector('small'); s.textContent = 'กำลังอ่านหน้า'; rlFind(rlPids()); })); if (rlSets().length) p.appendChild(rlWay('rlQz', 'quiz', 'จากชุดโจทย์ของฉัน', 'โจทย์เป็นหน้าบัตร คำตอบอยู่ข้างหลัง', () => { RL.view = 'sets'; rlDraw(); }));
    if (rlAiOk()) p.appendChild(rlWay('rlAi', 'ai', 'ให้ AI ทำบัตร', 'ส่งเนื้อหาของหน้าที่เลือกให้ AI', () => { if (!none()) rlAI(rlPids()); }));
  }
  if (mine.length) {
    const h = rlE('h3', '', tr('บัตรในสมุดนี้ ' + mine.length + '\u00a0ใบ', rlS(mine.length, 'card') + ' in this notebook')); p.appendChild(h); const by = new Map(); for (const c of mine) if (c.k === 'c') by.set(c.p, (by.get(c.p) || 0) + 1);
    rlPages().forEach((pid, i) => { const n = by.get(pid); if (!n) return; const r = rlE('div', 'rlrow'); r.appendChild(rlE('div', '', tr('หน้า\u00a0' + (i + 1) + ' ปิดไว้ ' + n + '\u00a0จุด', 'Page\u00a0' + (i + 1) + ', ' + rlS(n, 'strip')))); r.appendChild(rlB('ดูในหน้า', () => { rlShut(); if (pid !== S.pid) openPage(pid); rlCover(); })); p.appendChild(r); });
    for (const c of mine.filter((c) => c.k !== 'c')) { const r = rlE('div', 'rlrow'); r.appendChild(rlMd('', c.f.length > 140 ? c.f.slice(0, 140) + '…' : c.f)); r.appendChild(rlB('แก้', () => { RL.cand = { L: [{ f: c.f, b: c.b, on: true, id: c.id }], edit: true }; RL.view = 'cand'; rlDraw(); })); const x = rlB('ลบ', () => { if (!x.dataset.a) { x.dataset.a = 1; x.textContent = 'ลบเลย'; setTimeout(() => { delete x.dataset.a; x.textContent = 'ลบ'; }, 3500); return; } rlDrop(c.id); rlDraw(true); }); r.appendChild(x); p.appendChild(r); }
  } p.scrollTop = top;
}

/* ---------- cards of words ---------- */
/* what the app can read of a page without asking anyone: typed boxes, the words of a PDF page, handwriting an AI read before.
   Questions set on the page and the notebook's own answers are not taken */
async function rlReads(pid) {
  const pg = pid === S.pid ? S.page : await S.store.get('pages/' + pid).catch(() => null), out = []; if (!pg) return out; const its = (pg.items || []).filter((it) => it && !it.ex && !it.qref && !it.diary && !it.zhide).sort((a, b) => (a.y || 0) - (b.y || 0));
  for (const it of its) { if ((!it.type || it.type === 'text') && it.md) out.push(String(it.md)); else if (it.pdf && it.pdf.a && isBgItem(it)) { const t = await dpPdfText(it).catch(() => ''); if (t) out.push(t); } }
  try { if (inkOn()) { await need('aipages'); const t = await apReading(pid); if (t) out.push(t); const ks = (await ikIndex()).get(pid); if (ks) out.push(...await ikTexts(pid, ks)); } } catch (e) { /* only what is typed */ } return out;
}
/* a heading with a short text of its own under it: the heading asks, the text answers */
function rlHeads(t) { const out = [], L = String(t).split('\n'); for (let i = 0; i < L.length; i++) { const m = /^#{1,4}\s+(.{2,80})$/.exec(L[i].trim()); if (!m) continue; const b = []; for (let j = i + 1; j < L.length && !/^#{1,4}\s/.test(L[j].trim()); j++) if (L[j].trim()) b.push(L[j].trim()); const s = b.join('\n'); if (s.length > 11 && s.length <= 420) out.push({ f: m[1].replace(/\*\*/g, '') + ' ' + L10('มีอะไรบ้าง'), b: s }); } return out; }
const rlKnown = (f) => { const k = pq2Norm(f); return RL.d.c.some((c) => c.f && pq2Norm(c.f) === k); };
async function rlFind(pids) {
  const L = [], seq = ++RL.seq; let t0 = performance.now(); for (const pid of pids) { if (performance.now() - t0 > 10) { await new Promise((r) => setTimeout(r, 10)); t0 = performance.now(); } for (const t of await rlReads(pid)) for (const c of pq2Find(t).concat(rlHeads(t))) if (!rlKnown(c.f) && !L.some((x) => x.f === c.f)) L.push({ f: c.f, b: c.b, p: pid, on: L.length < 12 }); if (seq !== RL.seq || $('#rlSheet').hidden) return; if (L.length >= 60) break; }
  RL.cand = { L }; RL.view = 'cand'; rlDraw();
}
function rlVCand(p) {
  const C = RL.cand, home = () => { if (RL.ai) { RL.ai.abort(); RL.ai = null; } RL.seq++; RL.view = 'home'; rlDraw(); }; rlHead(p, C.edit ? 'แก้บัตร' : 'เลือกใบที่อยากเก็บ', home);
  if (C.wait) { const w = rlE('div', 'rlw'); w.style.padding = '18px 0'; p.appendChild(w); C.host = w; return; }
  if (!C.L.length) { const e = rlP(C.ai ? ['AI ไม่พบเรื่องที่ทำเป็นบัตรได้', 'ในหน้าที่เลือก'] : ['ยังไม่พบคำกับความหมาย', 'ในหน้าที่เลือก', 'แอปหาบรรทัดแบบ', 'คำ = ความหมาย', 'หัวข้อ และสูตรที่พิมพ์ไว้']); e.style.margin = '16px 0'; p.appendChild(e); const f = rlE('div', 'rlfoot'); if (!C.ai) f.appendChild(rlB('ปิดบนหน้าแทน', () => { rlShut(); rlCover(); }, 'solid')); else f.appendChild(rlB('กลับ', home)); p.appendChild(f); return; }
  if (!C.edit) p.appendChild(rlP(['แก้คำได้', 'เอาเครื่องหมายออก', 'ถ้าไม่อยากเก็บ'], 'rlsm')).style.margin = '8px 0 10px'; const f = rlE('div', 'rlfoot'), go = rlB('', () => { let n = 0; for (const x of C.L) if (x.on && x.f.trim() && x.b.trim()) { if (!x.id && rlFull()) { toast('บัตรเต็มแล้ว ลบใบที่จำได้แล้วออกก่อน', 3200); break; } const o = x.id && rlGet(x.id); rlPut(Object.assign(o ? clone(o) : { id: 'r' + uid(), k: x.q ? 'q' : 't', n: S.nid, p: x.p || '', x: 0, du: rlToday() }, { f: x.f, b: x.b }, x.q ? { q: x.q } : {})); n++; } if (n) home(); }, 'solid', 'rlKeep'); const say = () => { const n = C.L.filter((x) => x.on).length; go.textContent = C.edit ? 'บันทึก' : tr('เก็บ ' + n + '\u00a0ใบ', 'Keep ' + rlS(n, 'card')); go.disabled = !n; };
  C.L.forEach((x) => { const d = rlE('div', 'rlcd' + (x.on ? '' : ' no')), c = rlE('input'); c.type = 'checkbox'; c.checked = x.on; c.setAttribute('aria-label', 'เก็บใบนี้'); c.onchange = () => { x.on = c.checked; d.classList.toggle('no', !x.on); say(); }; if (C.edit) d.appendChild(rlE('span')); else d.appendChild(c); for (const [k, t] of [['f', 'คำถาม'], ['b', 'คำตอบ']]) { const a = rlE('textarea'); a.rows = 1; a.maxLength = 700; a.value = x[k]; a.setAttribute('aria-label', t); const fit = () => { a.style.height = 'auto'; a.style.height = a.scrollHeight + 2 + 'px'; }; a.oninput = () => { x[k] = a.value; fit(); }; d.appendChild(a); requestAnimationFrame(fit); } if (x.why) d.appendChild(/\$/.test(x.why.join('')) ? rlMd('rlsm', x.why.join(' ')) : rlP(x.why, 'rlsm')); p.appendChild(d); }); f.appendChild(go); p.appendChild(f); say();
}
/* one's own sets. A question of work a teacher has set that is still open is not made into a card with its answer */
function rlVSets(p) { rlHead(p, 'เลือกชุดโจทย์', () => { RL.view = 'home'; rlDraw(); }); for (const s of rlSets().sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 40)) { const r = rlE('div', 'rlrow'), t = rlE('div', '', s.title || 'ชุดโจทย์'); t.setAttribute('data-notr', '1'); r.appendChild(t); r.appendChild(rlB(tr(s.qs.length + '\u00a0ข้อ', rlS(s.qs.length, 'question')), (b) => { b.disabled = true; rlQs(s); })); p.appendChild(r); } }
async function rlQs(s) {
  const seq = ++RL.seq, hw = await pq2Hw(); if (seq !== RL.seq) return; if (!hw) { toast('ตอนนี้ยังดูงานที่ครูให้ไว้ไม่ได้ จึงยังทำบัตรจากโจทย์ไม่ได้ ลองใหม่เมื่อมีเน็ต', 4200); rlDraw(); return; } const L = []; let out = 0;
  for (const q of s.qs) { if (!q.q) continue; if (hw.has(pq2Hash(pq2Norm(q.q)))) { out++; continue; } const mc = q.c && q.c.length > 1 && q.c[q.a] != null, ans = [mc ? q.c[q.a] : q.ans || '', q.e || ''].filter(Boolean).join('\n\n'); if (!ans || rlKnown(q.q)) continue; L.push({ f: q.q.slice(0, 700), b: ans.slice(0, 700), q: q.id, on: L.length < 12 }); }
  if (!L.length) { toast(out ? 'โจทย์ชุดนี้อยู่ในงานที่ครูให้ไว้ ทำบัตรได้หลังหมดเวลาส่ง' : 'ชุดนี้ไม่มีข้อใหม่ที่ทำเป็นบัตรได้', 4000); rlDraw(); return; } RL.cand = { L }; RL.view = 'cand'; rlDraw();
}
/* asked for by its own button. It sees what the pages say (read once, aipages.js), not the subject of the notebook. A card comes with
   the words of the page it rests on; one whose words are not on the page, or whose sums do not come out, is shown unticked with why */
const RL_PROMPT = 'You make a few recall cards from what a learner wrote in a notebook. Below is what the chosen pages say. Use ONLY that: never add a fact, number, name or example that is not there, and never guess a topic from anything else. Choose the ideas most worth remembering (what a thing is, why, how, a formula and what its letters mean, a step that is easy to miss), each on its own card. Ask so that the learner has to bring the idea back from memory: a short question, not yes or no, not a blank to fill, not "which of these". The answer is short, as the page has it. Leave out exercises, homework questions and anything unclear. Write in the language of the page. LaTeX between $...$, vectors as \\vec{}. No emoji, no arrows, no headings.\nReply in exactly this form and nothing else, at most NN cards, fewer when the pages hold little:\n@@CARD (page number)\nQ: (question)\nA: (answer)\nFROM: (the exact words of the page the answer rests on, copied, at most 12 words)\n';
async function rlAI(pids) {
  const seq = ++RL.seq, ctl = (RL.ai = new AbortController()), my = () => seq === RL.seq && RL.ai === ctl && !$('#rlSheet').hidden; RL.cand = { L: [], ai: true, wait: true }; RL.view = 'cand'; rlDraw(); const d = rlE('div'); RL.cand.host.appendChild(d);
  const B = { ctl, d, status: (t) => { d.textContent = ''; const m = rlE('div'); d.appendChild(m); waitLine(m, t, true); } }, retry = (msg) => { d.textContent = ''; const m = rlE('p', '', msg); d.appendChild(m); const b = rlB('ลองอีกครั้ง', () => rlAI(pids), 'solid'); b.style.marginTop = '12px'; d.appendChild(b); };
  try {
    B.status('กำลังอ่านหน้าที่เลือก'); await need('aipages'); const src = await apSource(pids, B); if (!my()) return; if (!src) { if (!d.isConnected) { RL.view = 'home'; rlDraw(); return; } d.querySelectorAll('button').forEach((b) => { if (b.dataset.a === 'again') b.onclick = () => rlAI(pids); else b.remove(); }); RL.ai = null; return; }
    B.status('AI กำลังทำบัตร'); const n = Math.min(14, 6 + Math.floor(pids.length / 2)), r = await AI.run('gen', RL_PROMPT.replace('NN', n) + '\nTHE PAGES (' + src.label + '):\n' + src.text, { signal: ctl.signal, maxTokens: 2000, noCtx: true, cache: false }); if (!my()) return;
    const L = rlParse(r && r.text, src.text, rlPages()), hw = await pq2Hw().catch(() => null), ok = await acWarm(); if (!my()) return; const T = L.filter((c) => !rlKnown(c.f) && !(hw && hw.has(pq2Hash(pq2Norm(c.f)))));
    if (ok) for (const c of T) { try { const k = acNow({ q: c.f, c: [], ans: c.b, e: c.b }); if (k.q && k.q.q) c.f = k.q.q; if (k.q && k.q.ans) c.b = k.q.ans; const w = k.bad.filter((x) => x.k !== 'pic')[0]; if (w) { c.on = false; c.why = ['ตรวจแล้วพบว่า', w.msg]; } } catch (e) { /* not checked, not marked */ } await new Promise((r2) => setTimeout(r2, 0)); }
    if (!my()) return; RL.ai = null; RL.cand = { L: T, ai: true }; rlDraw();
  } catch (e) { if (!my()) return; RL.ai = null; if (e && e.code === 'cancelled') { RL.view = 'home'; rlDraw(); return; } retry(aiErr(e)); }
}
function rlParse(text, src, pages) {
  const out = [], flat = (s) => String(s || '').toLowerCase().replace(/[\s*$\\{}"'“”().,:;-]/g, ''), all = flat(src);
  for (const s of sections(String(text || ''))) { if (s.key !== 'CARD') continue; const m = /(?:^|\n)\s*Q:\s*([\s\S]*?)\n\s*A:\s*([\s\S]*?)(?:\n\s*FROM:\s*([\s\S]*))?$/.exec('\n' + s.text.trim()); if (!m) continue; const f = pq2T(m[1], 700), b = pq2T(m[2], 700), q = flat(m[3]); if (!f || !b || out.some((x) => x.f === f) || out.length >= 14) continue; const c = { f, b, p: pages[(parseInt(s.arg, 10) || 0) - 1] || '', on: true }; if (q.length < 4 || all.indexOf(q) < 0) { c.on = false; c.why = ['ไม่พบข้อความนี้ในหน้า', 'ดูก่อนเก็บ']; } out.push(c); } return out;
}

/* ---------- for the companion's review before an exam ---------- */
/* due cards of the exam's subject, n at most, as that review holds a card: rl is its id here */
async function rlForExam(sj, nm, n) { await rlLoad(); const L = rlDue((c) => { const nb = nbOf(c.n); return !!nb && (sj ? subjOf(nb)[0] === sj : !!nm && String(nb.title || '').indexOf(nm) >= 0); }), out = []; for (const c of L) { if (out.length >= n) break; if (c.k === 'c') { const d = await pageData(c.p).catch(() => ({})); if (!d.page || !rlAt(c, d.page, d.strokes || [])) continue; } out.push({ rl: c.id, k: c.k, f: c.f || '', b: c.b || '', x: c.x, du: c.du }); } return out; }
/* the page with its strip, in a card of that review */
function rlShow(el, id, on, open) { rlCss(); const c = rlGet(id); if (!c) return; const w = Math.max(240, Math.min(el.clientWidth || 380, 560)); el.style.minHeight = Math.round(w * 0.62) + 'px'; rlFace(el, c, { w, h: Math.round(w * 0.62), shown: on, open }).then((f) => { if (f) f.style.width = w + 'px'; }); }

