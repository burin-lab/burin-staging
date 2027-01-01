/* BURIN part: mindmap (loaded when first used) */
/* ---------- a summary, a mind map or a flow chart from pages of the notebook (task 8.11, switch "mindmap") ----------
   ต่อยอดจากหน้า > สรุปและทำผัง: pick what to make (three small pictures) and the pages (the picker of m/aipages.js), one button.

   Where the content comes from, in this order:
   - without AI: headings (##, a line in bold, a line that ends with a colon), lists and numbered steps that are typed, the
     words of a PDF page, and handwriting an AI has read before (kept by aipages.js). The app builds the tree itself
   - with AI, only when its button is pressed: the AI answers with structure in a small strict text (mmAnswer), never with a
     drawing. What it says is limited and cleaned here, an answer that cannot be used is asked for once more

   One tree serves all three: { t, c: [node] } and a node { id, t, c: [node] }. In a flow chart the first level is the steps in
   order; a step with q is a question whose children are the ways out (their words stand on the line, their children are the
   steps of that way), a way with go leads back to the step with that id. Any other child of a step is a line under it. So
   changing between a mind map and a flow chart loses nothing.

   The app lays the tree out itself: nothing overlaps, Thai is broken between words only, letters are never smaller than
   MM_FS on a page 1,000 wide (15 px on an iPad held upright); a tree too big for one page goes on to the next.
   On the page it is a picture box (type svg, plain shapes and real text) with the tree in the new field `mind`, so older
   versions, the live room, thumbnails and files simply show the picture. A summary is ordinary text boxes ---------- */
const MM = { k: 'map', sel: [], loc: null, seq: 0, ai: null, ed: null, busy: false, cx: null, sg: null };
const MM_FS = 19, MM_MAX = 90, MM_LONG = 120, MM_PAGES = 8;
const MM_FB = "'IBM Plex Sans Thai', Sarabun, Thonburi, sans-serif", MM_FH = "BurinHand, Sriracha, 'IBM Plex Sans Thai', Thonburi, sans-serif";
const MM_NAME = { sum: 'สรุป', map: 'ผังความคิด', flow: 'ผังงาน' }, MM_DO = { sum: 'สร้างสรุป', map: 'สร้างผังความคิด', flow: 'สร้างผังงาน' }, MM_DOAI = { sum: 'ให้ AI สร้างสรุป', map: 'ให้ AI สร้างผังความคิด', flow: 'ให้ AI สร้างผังงาน' };
const mmN = (v) => Math.round(v * 10) / 10;
const mmId = () => 'n' + uid();
const mmEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const mmBtn = (text, fn, cls, id) => { const b = mmEl('button', 'btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; if (id) b.id = id; b.onclick = () => fn(b); return b; };
/* Thai text of the sheets that breaks only at its spaces */
function mmP(text, cls) { const p = mmEl('p', cls || 'note'); String(text).split(' ').forEach((w, i) => { if (i) p.append(' '); p.append(UI_LANG === 'th' ? mmEl('span', 'nw', w) : w); }); return p; }

/* ===== the tree ===== */
function mmWalk(tree, f) { const go = (list, up, d) => list.forEach((n, i) => { f(n, up, d, i); go(n.c, n, d + 1); }); go(tree.c, tree, 1); }
function mmCount(tree) { let n = 0; mmWalk(tree, () => n++); return n; }
function mmFind(tree, id) { let r = null; mmWalk(tree, (n, up, d, i) => { if (n.id === id) r = { n, up, d, i }; }); return r; }
/* what a node is in a flow chart: a step, a way out of a question, or a line under a step */
function mmRole(tree, id) {
  let r = ''; const go = (list, role) => list.forEach((n) => { if (n.id === id) r = role; go(n.c, role === 'step' ? (n.q ? 'way' : 'det') : role === 'way' ? 'step' : 'det'); });
  go(tree.c, 'step'); return r;
}
/* words of a node: no emoji, no arrows outside maths, one line, not longer than max (cut at a space) */
function mmClean(s, max) {
  let t = String(s == null ? '' : s).split('$').map((x, i) => (i % 2 ? x : x.replace(/\*\*|__|`/g, '').replace(/[\u2190-\u21FF\u2794\u27A1\u2B05-\u2B07]/g, ' ').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\uE000-\uE0FF]/gu, ''))).join('$').replace(/\s+/g, ' ').trim();
  max = max || MM_LONG; if (t.length <= max) return t;
  let cut = t.slice(0, max); const sp = cut.lastIndexOf(' '); if (sp > max * 0.45) cut = cut.slice(0, sp); else { const w = mmWords(t); cut = ''; for (const x of w) { if ((cut + x).length > max) break; cut += x; } }
  if ((cut.match(/\$/g) || []).length % 2) cut = cut.slice(0, cut.lastIndexOf('$'));
  return cut.trim() + ' ...';
}
/* a tree from a page, another version of the app or an AI: only what is known is kept, within limits */
function mmTidy(tree, long) {
  let left = 400; const seen = new Set();
  const one = (n, d) => {
    if (!n || typeof n !== 'object' || left <= 0) return null; const t = mmClean(n.t, long); if (!t) return null; left--;
    const o = { id: /^[\w-]{1,24}$/.test(n.id || '') && !seen.has(n.id) ? n.id : mmId(), t, c: d < 7 ? (Array.isArray(n.c) ? n.c : []).map((x) => one(x, d + 1)).filter(Boolean) : [] }; seen.add(o.id);
    if (n.q && d < 6) o.q = 1; if (typeof n.go === 'string') o.go = n.go; if (n.w) o.w = mmClean(n.w === 1 ? '' : n.w, 160) || 1; return o;
  };
  const r = { t: mmClean(tree && tree.t, 100) || 'ผังจากสมุด', c: ((tree && Array.isArray(tree.c) && tree.c) || []).map((n) => one(n, 1)).filter(Boolean) };
  if (tree && tree.s0 > 0) r.s0 = Math.min(999, tree.s0 | 0); if (tree && Array.isArray(tree.p)) r.p = [tree.p[0] | 0, tree.p[1] | 0];
  mmGoFix(r); return r;
}
/* a way back only to a step of the first level that comes before it, or to its own question */
function mmGoFix(r) {
  r.c.forEach((s, i) => { const go = (list) => list.forEach((n) => { if (n.go && !r.c.slice(0, i + 1).some((x) => x.id === n.go)) delete n.go; go(n.c); }); go([s]); });
}

/* ===== without AI: the tree out of what is written ===== */
const MM_LIST = /^(\s*)(?:([-*\u2022\u2013\u00b7])|(\(?\d{1,2}(?:\.\d{1,2})*[.)]|\d{1,2}(?:\.\d{1,2})+)|([\u0e01-\u0e2e]|[a-zA-Z])[.)])\s+(\S.*)$/;
function mmRead(texts, long) {
  const root = { t: '', c: [] }; let head = [{ lv: 0, n: root }], list = [], para = null;
  const add = (up, t, o) => { const n = Object.assign({ t, c: [] }, o || {}); up.c.push(n); return n; }, top = () => head[head.length - 1].n;
  const setHead = (lv, t) => { while (head.length > 1 && head[head.length - 1].lv >= lv) head.pop(); const up = top(), had = up.c.find((x) => x.h && mmClean(x.t) === mmClean(t)); head.push({ lv, n: had || add(up, t, { h: 1 }) }); list = []; para = null; };
  for (const text of texts) {
    list = []; para = null; if (head[head.length - 1].lv >= 7) head.pop();
    for (const raw of String(text).split('\n')) {
      const line = raw.replace(/\t/g, '    ').replace(/\u00a0/g, ' '), s = line.trim(); let m;
      if (!s) { para = null; continue; }
      if (/^\[(?:page|printed)/.test(s) || /^\|/.test(s) || /^[-=_*]{3,}$/.test(s) || /^@@/.test(s) || /^\[[^\]]*\]$/.test(s)) continue;
      if ((m = /^(#{1,6})\s+(\S.*)$/.exec(s))) { setHead(m[1].length, m[2]); continue; }
      if ((m = /^\*\*([^*]{2,80})\*\*\s*:?$/.exec(s)) || (m = /^([^$]{2,60}):$/.exec(s.replace(MM_LIST, '$5'))) && !MM_LIST.test(line)) { setHead(7, m[1]); continue; }
      if ((m = MM_LIST.exec(line))) {
        const num = m[3] && m[3].replace(/[().]+$/, ''), deep = Math.floor(m[1].length / 2) + (num ? num.split('.').length - 1 : 0) + (m[4] && list.length && !list[list.length - 1].al ? 1 : 0);
        while (list.length && list[list.length - 1].d >= deep) list.pop();
        const n = add(list.length ? list[list.length - 1].n : top(), m[5], num || m[4] ? { o: 1 } : null); list.push({ d: deep, n, al: !!m[4] }); para = null; continue;
      }
      const eq = /^\$\$?[^$]+\$\$?$/.test(s) ? '$' + s.replace(/^\$+|\$+$/g, '') + '$' : '';
      if (/^\s{2,}/.test(line) && list.length && !eq) { add(list[list.length - 1].n, s, { p: 1 }); continue; }
      list = []; if (para && !eq && para.t.length < 400) para.t += ' ' + s; else { const n = add(top(), eq || s, { p: 1 }); para = eq ? null : n; }
    }
  }
  /* running text under a heading: the lines that say what something is come first; in a map a few of them, short */
  const prune = (n) => {
    const kids = n.c.filter((x) => !x.p), prose = n.c.filter((x) => x.p), key = (x) => /(?:\sคือ\s|หมายถึง|=|ดังนั้น|สรุป|\$)/.test(x.t), most = long ? 4 : 3;
    let keep = prose; if (kids.length && !long) keep = prose.filter((x) => x.t.length <= 60 || /^\$/.test(x.t)).slice(0, 2);
    if (keep.length > most) { const k = keep.filter(key); keep = keep.filter((x) => (k.length >= most ? k.slice(0, most) : k.concat(keep.filter((y) => !key(y)).slice(0, most - k.length))).includes(x)); }
    n.c = n.c.filter((x) => !x.p || keep.includes(x)); n.c.forEach(prune);
  };
  prune(root);
  return root;
}
/* what the app can read of a page without asking anyone (as m/recall.js reads it) */
async function mmPage(pid) {
  const pg = pid === S.pid ? S.page : await S.store.get('pages/' + pid).catch(() => null), out = []; if (!pg) return out;
  const its = (pg.items || []).filter((it) => it && !it.ex && !it.qref && !it.diary && !it.zhide && !it.teacher && !it.sm).sort((a, b) => (a.y || 0) - (b.y || 0) || (a.x || 0) - (b.x || 0));
  for (const it of its) { if ((!it.type || it.type === 'text') && it.md && !it.tp) out.push(String(it.md)); else if (it.pdf && it.pdf.a && isBgItem(it)) { const t = await dpPdfText(it).catch(() => ''); if (t) out.push(t); } }
  try { if (inkOn()) { await need('aipages'); const t = await apReading(pid); if (t) out.push(t); else { const ks = (await ikIndex()).get(pid); if (ks) out.push(...await ikTexts(pid, ks)); } } } catch (e) { /* only what is typed */ }
  return out;
}
/* { map, sum, flow (trees), n (things found), steps } of the pages picked; null when something else was picked meanwhile */
async function mmLocal(pids) {
  const seq = ++MM.seq, texts = []; let t0 = performance.now();
  if (MM.given) texts.push(MM.given); else for (const pid of pids) { if (performance.now() - t0 > 10) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); } texts.push(...await mmPage(pid)); if (seq !== MM.seq) return null; }
  const title = (S.nb && S.nb.title) || 'ผังจากสมุด';
  const make = (long) => { const r = mmRead(texts, long); while (r.c.length === 1 && r.c[0].c.length > 1) { r.t = r.c[0].t; r.c = r.c[0].c; } r.t = r.t || title; return r; };
  const map = make(false), sum = make(true);
  /* a flow chart wants the numbered steps: the longest run of them, named by what they are under */
  let run = null; const look = (n, t) => { const o = n.c.filter((x) => x.o); if (o.length > 1 && (!run || o.length > run.c.length)) run = { t: t || title, c: o }; n.c.forEach((x) => look(x, x.t)); }; look(map, map.t);
  const n = mmCount(map); return { map, sum, flow: run || map, n, steps: run ? run.c.length : 0, rich: n >= 3 && map.c.length >= 2, size: texts.join('').length };
}

/* ===== with AI: structure only ===== */
const MM_ASK = {
  map: 'Make the structure of ONE mind map of it: a short title, then 3 to 7 main branches, each with 2 to 5 points, and a point may have up to 3 details. A branch is 1 to 5 words, a point at most 10 words, never a sentence.\n@@TITLE (the title)\n@@TREE\n1 | a main branch\n2 | a point of it\n3 | a detail of that point\n2 | another point\n1 | the next main branch',
  flow: 'Make the structure of ONE flow chart of the procedure, the method of solving, or the chain of cause and effect in it: a short title, then 3 to 9 steps in order. A step is at most 12 words and may have up to 2 short lines under it. Only where there is a real decision, write a question (with ?) and its 2 or 3 ways out (with =); the steps of a way stand under it. A way that goes back to an earlier step of level 1 ends with > and the number of that step.\n@@TITLE (the title)\n@@STEPS\n1 | the first step\n2 | a line under it\n1 ? a question to decide\n2 = the answer yes\n3 | a step of that way\n2 = the answer no > 1\n1 | the step after both ways meet again',
  sum: 'Write a summary of it to learn from: a short title, then 2 to 7 parts in the order of the pages, each with 2 to 5 points. A part is a heading of 1 to 7 words; a point is one short complete statement (at most 25 words) with its formula, value or condition.\n@@TITLE (the title)\n@@PARTS\n1 | the heading of a part\n2 | a point\n2 | another point'
};
function mmPrompt(k, src, again) {
  return 'Below is what some pages of a notebook say. ' + MM_ASK[k] + '\n\nRules: use ONLY what is on the pages; never add a fact, number, name or example, and never guess a topic from anything else. Write in the language of the pages (Thai pages: natural, correctly spelled Thai). Mathematics in LaTeX between $...$, a vector as \\vec{F}. No emoji, no arrows, no markdown.\n'
    + 'Answer in exactly the format shown and nothing else: the @@ lines, then one item a line, each a level number, one of the signs | ? = and the words.' + (again ? '\nYour last answer could not be used: ' + again + '. Follow the format exactly.' : '') + '\n\nTHE PAGES' + (src.label ? ' (' + src.label + ')' : '') + ':\n' + (src.text || '(see the pictures)');
}
/* the answer as a tree, or why it cannot be used */
function mmAnswer(text, k) {
  const parts = sections(text), title = sec(parts, 'TITLE'), body = parts.find((p) => /^(TREE|STEPS|PARTS)$/.test(p.key));
  if (!body) return { why: 'the @@ line before the items is missing' };
  const root = { t: mmClean(title, 100), c: [] }, st = [root], gos = []; let n = 0;
  for (const line of body.text.split('\n')) {
    const m = /^\s*(\d)\s*([|?=])\s*(\S.*?)\s*$/.exec(line); if (!m || n >= MM_MAX) continue;
    const lv = clamp(+m[1], 1, Math.min(6, st.length)), up = st[lv - 1]; let t = m[3], go = 0;
    if (m[2] === '=') { const g = /^(.*?)\s*>\s*(\d{1,2})$/.exec(t); if (g) { t = g[1]; go = +g[2]; } }
    t = mmClean(t); if (!t) continue; const o = { id: mmId(), t, c: [] }; if (k === 'flow' && m[2] === '?') o.q = 1; if (go && up.q) gos.push([o, go]);
    up.c.push(o); st.length = lv; st.push(o); n++;
  }
  const loose = (l) => l.forEach((x) => { if (x.q && x.c.length < 2) delete x.q; loose(x.c); }); loose(root.c);
  for (const [o, g] of gos) if (root.c[g - 1]) o.go = root.c[g - 1].id;
  if (n < 3 || root.c.length < 2) return { why: 'fewer than two items of level 1, or no item could be read' };
  return { tree: mmTidy(root) };
}
/* numbers that are not on the pages, and sums that do not come out: marked, never changed (aicheck.js has the sums) */
async function mmCheck(tree, src) {
  let ok = false; try { ok = await acWarm(); } catch (e) { ok = false; } if (!ok) return 0;
  const flat = (s) => String(s || '').replace(/(\d),(?=\d{3})/g, '$1'), have = new Set(flat(src).match(/\d+(?:\.\d+)?/g) || []); let bad = 0;
  const L = []; mmWalk(tree, (n) => L.push(n));
  for (const n of L) {
    const x = (flat(n.t).match(/\d+(?:\.\d+)?/g) || []).filter((v) => !have.has(v) && !(/^\d+$/.test(v) && +v <= 10)); let w = x.length ? tr('ตัวเลข ' + x[0] + ' ไม่มีในหน้าที่เลือก', 'The number ' + x[0] + ' is not on the pages chosen') : '';
    if (!w && /=/.test(n.t)) { try { const b = acNow({ q: n.t, c: [], ans: n.t, e: n.t }).bad.filter((y) => /^(step|unit|chem)$/.test(y.k))[0]; if (b) w = b.msg; } catch (e) { /* not checked, not marked */ } await new Promise((r) => setTimeout(r, 0)); }
    if (w) { n.w = w; bad++; }
  }
  return bad;
}

/* ===== letters ===== */
const MM_GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', propto: '∝', infty: '∞', sum: 'Σ', int: '∫', partial: '∂', nabla: '∇', degree: '°', circ: '°', to: '→', rightarrow: '→', rightleftharpoons: '⇌', perp: '⊥', parallel: '∥', angle: '∠', in: '∈', ldots: '...', dots: '...' };
/* maths of a node as letters: E000 E001 stand around the name of a vector, E002 E003 around an index, E004 E005 around a power */
function mmTex(x) {
  x = x.replace(/\\(?:left|right|displaystyle|,|;|!|:)/g, (m) => (/[,;:]$/.test(m) ? ' ' : '')).replace(/\\overset\{\\rightharpoonup\}\{([^{}]*)\}|\\(?:vec|overrightarrow)\{([^{}]*)\}|\\vec\s*([A-Za-z])/g, (m, a, b, c) => '\uE000' + (a || b || c) + '\uE001');
  x = x.replace(/\\ce\{([^{}]*)\}/g, (m, a) => a.replace(/([A-Za-z)])(\d+)/g, '$1_{$2}').replace(/<?->/g, '→')).replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\s*\{([^{}]*)\}/g, '$1');
  for (let i = 0; i < 4 && /\\(?:frac|dfrac|tfrac|sqrt)/.test(x); i++) {
    const w = (s) => (/^[^\s+\-=/]+$/.test(s.trim()) ? s.trim() : '(' + s.trim() + ')');
    x = x.replace(/\\[dt]?frac\{((?:[^{}]|\{[^{}]*\})*)\}\{((?:[^{}]|\{[^{}]*\})*)\}/g, (m, a, b, at, all) => { const q = w(a) + '/' + w(b); return /^\s*[A-Za-z\\(\uE000]/.test(all.slice(at + m.length)) ? '(' + q + ')' : q; }).replace(/\\sqrt\{((?:[^{}]|\{[^{}]*\})*)\}/g, (m, a) => '√' + w(a));
  }
  x = x.replace(/\^\s*\{?\\circ\}?/g, '°').replace(/\\([A-Za-z]+)/g, (m, a) => (MM_GREEK[a] || (/^(sin|cos|tan|log|ln|lim|max|min)$/.test(a) ? a + ' ' : '')));
  return x.replace(/_(?:\{([^{}]*)\}|(\S))/g, (m, a, b) => '\uE002' + (a || b) + '\uE003').replace(/\^(?:\{([^{}]*)\}|(\S))/g, (m, a, b) => '\uE004' + (a || b) + '\uE005').replace(/[{}\\]/g, '').replace(/\s+/g, ' ').trim();
}
/* the words as they are drawn. A number stays with its unit, a formula stays whole */
function mmShow(t) {
  return String(t).split('$').map((x, i) => (i % 2 ? mmTex(x).replace(/ /g, '\u00a0') : x)).join('')
    .replace(/(\d) (?=[A-Za-zμΩ°%]{1,4}(?:[\s/^²³.,)\uE004]|$)|เมตร|วินาที|นาที|ชั่วโมง|วัน|เดือน|ปี|องศา|กิโล|กรัม|มิลลิ|เซนติ|ลิตร|นิวตัน|จูล|วัตต์|โวลต์|แอมแปร์|โอห์ม|ปาสคาล|ครั้ง|ข้อ|คน|หน้า|บาท|เท่า|ขั้น|แบบ|ส่วน)/g, '$1\u00a0').replace(/(บทที่|ข้อที่|ขั้นที่|หน้าที่|หน้า|บท|ข้อ|ขั้น|ข้อที่) (?=\d)/g, '$1\u00a0').replace(/ (?=ๆ)/g, '\u00a0');
}
/* terms the browser's word list cuts in two: kept whole */
const MM_WHOLE = /เสียดทาน|หลอดเลือด|เม็ดเลือด|แม่เหล็กไฟฟ้า|ดุลยภาพ|สมดุล|กระแสไฟฟ้า|ความต้านทาน|ความต่างศักย์|สนามไฟฟ้า|สนามแม่เหล็ก|พลังงานจลน์|พลังงานศักย์|โมเมนตัม|โมเมนต์|โพรเจกไทล์|ปฏิกิริยา|สังเคราะห์|อิเล็กตรอน|โปรตอน|นิวตรอน|นิวเคลียส|ไอโซโทป|โมเลกุล|ไฮโดรเจน|คาร์บอนไดออกไซด์|ไนโตรเจน|คลอโรพลาสต์|คลอโรฟิลล์|ไมโทคอนเดรีย|โครโมโซม|ไซโทพลาซึม|เอนไซม์|ฮอร์โมน|สารละลาย|ตัวเร่งปฏิกิริยา|อัลกอริทึม|ซอฟต์แวร์|ฮาร์ดแวร์|อินเทอร์เน็ต|เวกเตอร์|สเกลาร์|เมทริกซ์|อนุพันธ์|ปริพันธ์|สมมติฐาน|เศรษฐศาสตร์|อุปสงค์|อุปทาน|วัฏจักร|ระบบนิเวศ|ไทย|ซิงก์|คลาวด์/g;
function mmWords(t) {
  const L = mmCuts(t); if (L.length < 2) return L; const no = new Set(); let m; MM_WHOLE.lastIndex = 0; while ((m = MM_WHOLE.exec(t))) for (let i = 1; i < m[0].length; i++) no.add(m.index + i);
  const out = []; let at = 0; for (const w of L) { if (out.length && no.has(at)) out[out.length - 1] += w; else out.push(w); at += w.length; } return out;
}
function mmCuts(t) { let l = MM_C.get(t); if (!l) { if (MM_C.size > 2000) MM_C.clear(); l = mmCut0(t); MM_C.set(t, l); } return l; }
function mmCut0(t) { if (MM.sg === null) { try { MM.sg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : false; } catch (e) { MM.sg = false; } } return MM.sg ? Array.from(MM.sg.segment(t), (x) => x.segment) : [t]; }
/* pieces of a line: [words, '' v (a vector) _ (an index) ^ (a power)] */
function mmRuns(s) { const out = []; let k = '', b = ''; const end = () => { if (b) out.push([b, k]); b = ''; }; for (const ch of s) { const c = ch.charCodeAt(0) - 0xE000; if (c >= 0 && c < 6) { end(); k = c % 2 ? '' : 'v_^'[c / 2]; } else b += ch; } end(); return out; }
const MM_FACE = { b: ['400', MM_FB], m: ['600', MM_FB], h: ['400', MM_FH] };
/* measured once: a tree is laid out many times over while it is fitted (forgotten when the letters may have changed, mmFonts) */
const MM_W = new Map(), MM_C = new Map();
function mmWide(s, px, face) { const k = face + px + '|' + s; let w = MM_W.get(k); if (w == null) { if (MM_W.size > 6000) MM_W.clear(); w = mmWide0(s, px, face); MM_W.set(k, w); } return w; }
function mmWide0(s, px, face) {
  if (!MM.cx) MM.cx = document.createElement('canvas').getContext('2d'); let w = 0;
  for (const [t, k] of mmRuns(s)) { MM.cx.font = MM_FACE[face][0] + ' ' + (k === '_' || k === '^' ? px * 0.7 : px) + 'px ' + MM_FACE[face][1]; w += MM.cx.measureText(t).width; } return w;
}
function mmLines(text, px, face, maxW) {
  const tok = []; for (const ph of text.split(/ +/)) { if (!ph) continue; if (mmWide(ph, px, face) <= maxW || /[\uE000-\uE005]/.test(ph)) { tok.push([ph, 1]); continue; } const w = mmWords(ph); w.forEach((x, i) => { if (/^[ๆฯ,.;:!?)\]”’%]/.test(x) && tok.length && i) tok[tok.length - 1][0] += x; else tok.push([x, 0]); }); tok[tok.length - 1][1] = 1; }
  const out = []; let line = ''; tok.forEach(([w], i) => { const nx = line ? line + (tok[i - 1][1] ? ' ' : '') + w : w; if (line && mmWide(nx, px, face) > maxW) { out.push(line); line = w; } else line = nx; }); if (line) out.push(line); return out.length ? out : [' '];
}
/* words in a column at most maxW wide, its lines made even */
function mmBlock(t, px, face, maxW) {
  const s = mmShow(t); let L = mmLines(s, px, face, maxW); const n = L.length;
  if (n > 1) { let lo = maxW * 0.45, hi = maxW; for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2, q = mmLines(s, px, face, mid); if (q.length === n && Math.max(...q.map((l) => mmWide(l, px, face))) <= mid + 0.5) { hi = mid; L = q; } else lo = mid; } }
  const ws = L.map((l) => mmWide(l, px, face)), lh = px * (face === 'h' ? 1.46 : 1.5); return { L, ws, w: Math.max(...ws), lh, h: lh * n, px, face };
}

/* ===== colours: the hue of the notebook's cover, calmed, and its neighbours round the wheel ===== */
function mmHex(h, s, l) { h = ((h % 360) + 360) % 360; const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); }
const MM_TURN = [0, 158, 38, 262, 100, 318, 205];
function mmInk() {
  const m = /^#?([0-9a-f]{6})$/i.exec((S.nb && S.nb.color) || '#2F4BB8'), v = parseInt(m ? m[1] : '2F4BB8', 16), r = (v >> 16) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255, a = Math.max(r, g, b), d = a - Math.min(r, g, b);
  const h = d < 0.03 ? 222 : 60 * (a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4), dk = darkBg(curBg());
  return { dk, text: dk ? mmHex(h, 0.2, 0.94) : mmHex(h, 0.28, 0.16), soft: dk ? mmHex(h, 0.16, 0.76) : mmHex(h, 0.16, 0.36), paper: bgHex(curBg()),
    c: (i) => { const q = h + MM_TURN[i % MM_TURN.length], y = q % 360 > 40 && q % 360 < 190 ? 1 : 0; return dk ? { line: mmHex(q, 0.5, 0.7), ink: mmHex(q, 0.55, 0.87), wash: mmHex(q, 0.6, 0.6), o: 0.24 } : { line: mmHex(q, 0.42, y ? 0.36 : 0.47), ink: mmHex(q, 0.55, y ? 0.2 : 0.27), wash: mmHex(q, 0.62, y ? 0.58 : 0.68), o: 0.32 }; } };
}

/* ===== the pen: the same node is always drawn by the same hand ===== */
function mmHand(seed) { let h = 2166136261; for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619); return (a) => { h = Math.imul(h ^ (h >>> 15), 2246822519) ^ Math.imul(h ^ (h >>> 13), 3266489917); h ^= h >>> 16; return ((h >>> 0) / 4294967296 * 2 - 1) * a; }; }
function mmBoard() {
  const g = { a: [], tx: [], x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, hit: {},
    see(x, y, w, h) { g.x0 = Math.min(g.x0, x); g.y0 = Math.min(g.y0, y); g.x1 = Math.max(g.x1, x + (w || 0)); g.y1 = Math.max(g.y1, y + (h || 0)); },
    pen(d, c, w, more) { g.a.push('<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + mmN(w) + '"' + (more || '') + '/>'); },
    fill(d, c, o) { g.a.push('<path d="' + d + '" fill="' + c + '"' + (o ? ' opacity="' + o + '"' : '') + '/>'); },
    /* a column of words with its top left at x, y (mid: every line in the middle) */
    text(b, x, y, c, mid) {
      g.see(x, y - (b.face === 'h' ? b.px * 0.16 : 0), b.w, b.h);
      b.L.forEach((l, i) => {
        const lx = mid ? x + (b.w - b.ws[i]) / 2 : x, by = y + i * b.lh + b.lh * 0.5 + b.px * (b.face === 'h' ? 0.28 : 0.34), R = mmRuns(l), plain = R.length === 1 && !R[0][1];
        const at = '<text x="' + mmN(lx) + '" y="' + mmN(by) + '" font-size="' + mmN(b.px) + '" fill="' + c + '"' + (b.face === 'h' ? ' font-family="' + MM_FH + '"' : b.face === 'm' ? ' font-weight="600"' : '');
        /* the width is written down, so a device that has other letters keeps the words where they belong */
        if (plain) { g.tx.push(at + (l.length > 5 ? ' textLength="' + mmN(b.ws[i]) + '" lengthAdjust="spacingAndGlyphs"' : '') + '>' + esc(l) + '</text>'); return; }
        let cx = lx; let s = ''; for (const [t, k] of R) { const w = mmWide(k === '_' ? '\uE002' + t + '\uE003' : k === '^' ? '\uE004' + t + '\uE005' : t, b.px, b.face); s += '<tspan x="' + mmN(cx) + '"' + (t.trim().length > 1 ? ' textLength="' + mmN(w) + '" lengthAdjust="spacingAndGlyphs"' : '') + (k === '_' || k === '^' ? ' y="' + mmN(by + (k === '_' ? 0.2 : -0.38) * b.px) + '" font-size="' + mmN(b.px * 0.7) + '"' : ' y="' + mmN(by) + '"') + '>' + esc(t) + '</tspan>';
          if (k === 'v') { const q = b.px, a = cx + w * 0.5 - Math.max(w, q * 0.62) / 2, z = a + Math.max(w, q * 0.62), hy = by - q * 0.86; g.tx.push('<path d="M' + mmN(a) + ' ' + mmN(hy) + 'H' + mmN(z) + 'L' + mmN(z - q * 0.24) + ' ' + mmN(hy - q * 0.17) + '" fill="none" stroke="' + c + '" stroke-width="' + mmN(q * 0.065) + '"/>'); }
          cx += w; }
        g.tx.push(at + '>' + s + '</text>');
      });
    },
    /* one stroke of a highlighter */
    swipe(x, y, w, h, c, o, r) { g.see(x, y, w, h); const q = Math.min(7, h * 0.18), v = () => mmN(r(h * 0.05)); g.fill('M' + mmN(x + q) + ' ' + mmN(y + h * 0.04) + 'Q' + mmN(x + w * 0.5) + ' ' + mmN(y + +v()) + ' ' + mmN(x + w) + ' ' + mmN(y + h * 0.02 + +v()) + 'Q' + mmN(x + w - q + r(3)) + ' ' + mmN(y + h * 0.5) + ' ' + mmN(x + w - q * 0.8) + ' ' + mmN(y + h + +v()) + 'Q' + mmN(x + w * 0.45) + ' ' + mmN(y + h + +v()) + ' ' + mmN(x + +v()) + ' ' + mmN(y + h * 0.97) + 'Q' + mmN(x + q + r(3)) + ' ' + mmN(y + h * 0.45) + ' ' + mmN(x + q) + ' ' + mmN(y + h * 0.04) + 'Z', c, o); },
    /* a branch: a curve that gets thinner as it grows */
    branch(p, q, r, s, w0, w1, c) {
      const L = [], R = [], n = 18; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, x = u * u * u * p[0] + 3 * u * u * t * q[0] + 3 * u * t * t * r[0] + t * t * t * s[0], y = u * u * u * p[1] + 3 * u * u * t * q[1] + 3 * u * t * t * r[1] + t * t * t * s[1];
        let dx = u * u * (q[0] - p[0]) + 2 * u * t * (r[0] - q[0]) + t * t * (s[0] - r[0]), dy = u * u * (q[1] - p[1]) + 2 * u * t * (r[1] - q[1]) + t * t * (s[1] - r[1]); const l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * Math.sqrt(t)) / 2; dx *= w / l; dy *= w / l; L.push(mmN(x - dy) + ' ' + mmN(y + dx)); R.push(mmN(x + dy) + ' ' + mmN(y - dx)); }
      g.fill('M' + L.join('L') + 'L' + R.reverse().join('L') + 'Z', c);
    },
    done(fs) { const p = 10, x = Math.floor(g.x0 - p), y = Math.floor(g.y0 - p), w = Math.ceil(g.x1 + p) - x, h = Math.ceil(g.y1 + p) - y; for (const k in g.hit) { g.hit[k][0] -= x; g.hit[k][1] -= y; }
      return { w, h, fs, hit: g.hit, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + x + ' ' + y + ' ' + w + ' ' + h + '"><g stroke-linecap="round" stroke-linejoin="round" font-family="' + MM_FB + '">' + g.a.join('') + g.tx.join('') + '</g></svg>' }; } };
  return g;
}
/* everything under a node as a plain list, each with how deep it is */
function mmFlat(list, d) { let o = []; for (const n of list) { o.push([n, d || 0]); o = o.concat(mmFlat(n.c, (d || 0) + 1)); } return o; }

/* ===== the mind map: the title in a loop of ink, branches to both sides, their names under a highlighter, points on a pen line ===== */
function mmMapLay(tree, pw, fs) {
  const K = mmInk(), g = mmBoard(), e = fs, half = pw / 2 - 26, root = mmBlock(tree.t, e * 1.75, 'h', Math.min(e * 12, pw * 0.26)), part = tree.p ? mmBlock(tr('หน้า\u00a0' + tree.p[0] + ' จาก\u00a0' + tree.p[1], 'Page\u00a0' + tree.p[0] + ' of\u00a0' + tree.p[1]), e * 0.95, 'b', e * 12) : null;
  const rw = Math.max(root.w, part ? part.w : 0) + e * 2.7, rh = root.h + (part ? part.h : 0) + e * 1.5, far = rw / 2 + e * 2.2, near = rw * 0.17 + e * 2.3;
  const B = tree.c.map((n, i) => ({ n, i, col: K.c(i), nm: mmBlock(n.t, e * 1.06, 'm', e * 7.6), xs: far }));
  const size = (b) => {
    const room = Math.min(e * 14, half - b.xs - b.nm.w - e * 1.5 - e * 1.9); b.room = room;
    b.lf = b.n.c.map((n) => { const k = { n, b: mmBlock(n.t, e, 'b', Math.max(room, e * 3)) }; k.d = mmFlat(n.c).map(([m, d]) => ({ m, in: e * (0.95 + Math.min(d, 2) * 0.8), b: mmBlock(m.t, Math.max(MM_FS, e * 0.94), 'b', Math.max(room - e * (0.95 + Math.min(d, 2) * 0.8), e * 3)) })); k.w = Math.max(k.b.w, ...k.d.map((x) => x.in + x.b.w)); k.h = k.b.h + e * 0.25 + k.d.reduce((s, x) => s + x.b.h, 0) + (k.d.length ? e * 0.15 : 0); return k; });
    b.lh = b.lf.reduce((s, k) => s + k.h, 0) + Math.max(0, b.lf.length - 1) * e * 0.55; b.h = Math.max(b.nm.h + e * 0.6, b.lh);
  };
  B.forEach(size); const GAP = e * 1.35, tall = (l) => l.reduce((s, b) => s + b.h, 0) + Math.max(0, l.length - 1) * GAP;
  /* the first branches on the right from the top, the rest on the left from the top: the split that keeps both even */
  let cut = B.length; { let best = 1e9; for (let i = Math.ceil(B.length / 3); i <= B.length; i++) { if (B.length > 1 && i === B.length) break; const m = Math.max(tall(B.slice(0, i)), tall(B.slice(i))); if (m < best) { best = m; cut = i; } } }
  const sides = [[B.slice(0, cut), 1], [B.slice(cut), -1]];
  const place = () => sides.forEach(([l]) => { let y = -tall(l) / 2; l.forEach((b) => { b.y = y; b.c = y + b.h / 2; y += b.h + GAP; }); });
  place();
  /* above and below the title a branch starts nearer the middle, which leaves its points more room */
  for (let k = 0; k < 4; k++) { let ch = false; B.forEach((b) => { const clear = Math.abs(b.c) - b.nm.h / 2 > rh / 2 + e * 0.7 && (near + b.nm.w + e * 3.2 > rw / 2 + e * 0.6 || b.y > rh / 2 + e * 0.4 || b.y + b.h < -rh / 2 - e * 0.4), xs = clear && !b.out ? near : far; if (!clear) b.out = 1; if (xs !== b.xs) { b.xs = xs; size(b); ch = true; } }); if (!ch) break; place(); }
  /* the title's loop never touches a side made of one tall branch */
  for (const [l, sg] of sides) {
    const up = l.filter((b) => b.c < 0 && b.xs === near), dn = l.filter((b) => b.c >= 0 && b.xs === near).reverse();
    for (const b of l) {
      const r = mmHand(b.n.id || b.n.t), x1 = sg * b.xs, nw = b.nm.w + e * 1.3, nh = b.nm.h + e * 0.34, xe = x1 + sg * nw, c = b.col, order = Math.max(up.indexOf(b), dn.indexOf(b));
      if (b.xs === near) { const a = sg * rw * (0.03 + 0.05 * order), y0 = Math.sign(b.c) * rh * 0.4; g.branch([a, y0], [a, y0 + (b.c - y0) * 0.72], [x1 - sg * e * 1.7, b.c + r(3)], [x1 + sg * 5, b.c], e * 0.52, e * 0.2, c.line); }
      else { const y0 = clamp(b.c * 0.25, -rh * 0.28, rh * 0.28), a = sg * rw * 0.42; g.branch([a, y0], [a + sg * (Math.abs(x1 - a) * 0.6), y0], [x1 - sg * e * 1.5, b.c + r(3)], [x1 + sg * 5, b.c], e * 0.52, e * 0.2, c.line); }
      const nx = sg > 0 ? x1 : x1 - nw; g.swipe(nx, b.c - nh / 2, nw, nh, c.wash, c.o, r); g.text(b.nm, nx + e * 0.65, b.c - b.nm.h / 2, c.ink); if (b.n.id) g.hit[b.n.id] = [nx, b.c - nh / 2, nw, nh];
      let y = b.c - b.lh / 2; const xl = xe + sg * e * 1.9;
      for (const k of b.lf) {
        const yu = y + k.b.h + e * 0.06, tx = sg > 0 ? xl : xl - k.w, r2 = mmHand(k.n.id || k.n.t), x9 = sg > 0 ? xl + k.b.w : xl - k.w, w9 = r2(1.6);
        g.pen('M' + mmN(xe - sg * 3) + ' ' + mmN(b.c) + 'C' + mmN(xe + sg * e * 1.05) + ' ' + mmN(b.c) + ' ' + mmN(xl - sg * e * 1.25) + ' ' + mmN(yu + r2(1)) + ' ' + mmN(xl) + ' ' + mmN(yu) + 'Q' + mmN((xl + x9) / 2) + ' ' + mmN(yu + w9) + ' ' + mmN(x9) + ' ' + mmN(yu + r2(1.4)), c.line, e * 0.105);
        g.text(k.b, tx, y, K.text); if (k.n.id) g.hit[k.n.id] = [tx, y, k.b.w, k.b.h]; let yd = yu + e * 0.24;
        for (const x of k.d) { g.pen('M' + mmN(tx + x.in - e * 0.72) + ' ' + mmN(yd + x.b.lh * 0.52) + 'l' + mmN(e * 0.36) + ' ' + mmN(r2(1)), c.line, e * 0.09); g.text(x.b, tx + x.in, yd, K.soft); if (x.m.id) g.hit[x.m.id] = [tx + x.in, yd, x.b.w, x.b.h]; yd += x.b.h; }
        y += k.h + e * 0.55;
      }
    }
  }
  /* the loop: drawn as a pen goes round, a little past where it began */
  { const r = mmHand(tree.t), P = [], a0 = 3.9 + r(0.3), c = K.c(0), n = 46; for (let i = 0; i <= n * 1.09; i++) { const t = a0 + i / n * 6.2832, k = 1 + 0.035 * (i / n) + r(0.004), cs = Math.cos(t), sn = Math.sin(t), f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.72); P.push([f(cs) * rw / 2 * k, f(sn) * rh / 2 * k]); }
    let d = 'M' + mmN(P[0][0]) + ' ' + mmN(P[0][1]); for (let i = 1; i < P.length - 1; i++) d += 'Q' + mmN(P[i][0]) + ' ' + mmN(P[i][1]) + ' ' + mmN((P[i][0] + P[i + 1][0]) / 2) + ' ' + mmN((P[i][1] + P[i + 1][1]) / 2);
    g.fill(d + 'Z', K.paper); g.fill(d + 'Z', c.wash, K.dk ? 0.2 : 0.24); g.pen(d, c.line, e * 0.14); g.see(-rw * 0.53, -rh * 0.53, rw * 1.06, rh * 1.06); g.text(root, -root.w / 2, -rh / 2 + e * 0.75, K.text, true); if (part) g.text(part, -part.w / 2, -rh / 2 + e * 0.75 + root.h, K.soft, true); g.hit.root = [-rw / 2, -rh / 2, rw, rh]; }
  const o = g.done(fs); o.ok = B.every((b) => !b.lf.length || b.room >= e * 5.5); o.wrap = Math.max(1, ...B.map((b) => Math.max(1, ...b.lf.map((k) => k.b.L.length)))); return o;
}

/* ===== the flow chart: steps as cards one under another, a question as a pointed card, its ways side by side ===== */
function mmFlowLay(tree, pw, fs) {
  const K = mmInk(), g = mmBoard(), e = fs, main = K.c(0), ask = K.c(2), top = new Map(); let loops = 0, ok = true;
  mmWalk(tree, (n) => { if (n.go) loops++; }); const W0 = pw - 60 - (loops ? e * 5 : 0);
  /* a line of the pen through points, its corners rounded, with or without a head */
  const wire = (P, head, c) => { P = P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 0.6); if (P.length < 2) return; let d = 'M' + mmN(P[0][0]) + ' ' + mmN(P[0][1]); for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], z = P[i + 1], q = Math.min(e * 0.7, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, Math.hypot(z[0] - b[0], z[1] - b[1]) / 2), to = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [u[0] + (v[0] - u[0]) * q / l, u[1] + (v[1] - u[1]) * q / l]; }, s = to(b, a), t = to(b, z); d += 'L' + mmN(s[0]) + ' ' + mmN(s[1]) + 'Q' + mmN(b[0]) + ' ' + mmN(b[1]) + ' ' + mmN(t[0]) + ' ' + mmN(t[1]); }
    const b = P[P.length - 1], a = P[P.length - 2]; d += 'L' + mmN(b[0]) + ' ' + mmN(b[1]); if (head) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, h = e * 0.5; d += 'M' + mmN(b[0] - ux * h - uy * h * 0.62) + ' ' + mmN(b[1] - uy * h + ux * h * 0.62) + 'L' + mmN(b[0]) + ' ' + mmN(b[1]) + 'L' + mmN(b[0] - ux * h + uy * h * 0.62) + ' ' + mmN(b[1] - uy * h - ux * h * 0.62); }
    P.forEach((p) => g.see(p[0] - 4, p[1] - 1, 8, 2)); g.pen(d, c || K.soft, e * 0.1); };
  const card = (x, y, w, h, r, pts) => { /* the outline of a card by hand; pts: pointed at both ends */
    const j = () => r(1.5), q = e * 0.55; g.see(x, y, w, h);
    return pts ? 'M' + mmN(x) + ' ' + mmN(y + h / 2) + 'L' + mmN(x + pts) + ' ' + mmN(y + j()) + 'Q' + mmN(x + w / 2) + ' ' + mmN(y + j()) + ' ' + mmN(x + w - pts) + ' ' + mmN(y + j()) + 'L' + mmN(x + w) + ' ' + mmN(y + h / 2 + j()) + 'L' + mmN(x + w - pts) + ' ' + mmN(y + h + j()) + 'Q' + mmN(x + w / 2) + ' ' + mmN(y + h + j()) + ' ' + mmN(x + pts) + ' ' + mmN(y + h + j()) + 'Z'
      : 'M' + mmN(x + q) + ' ' + mmN(y) + 'Q' + mmN(x + w / 2) + ' ' + mmN(y + j()) + ' ' + mmN(x + w - q) + ' ' + mmN(y + j()) + 'Q' + mmN(x + w) + ' ' + mmN(y) + ' ' + mmN(x + w + j()) + ' ' + mmN(y + q) + 'L' + mmN(x + w + j()) + ' ' + mmN(y + h - q) + 'Q' + mmN(x + w) + ' ' + mmN(y + h) + ' ' + mmN(x + w - q) + ' ' + mmN(y + h + j()) + 'Q' + mmN(x + w / 2) + ' ' + mmN(y + h + j()) + ' ' + mmN(x + q) + ' ' + mmN(y + h + j()) + 'Q' + mmN(x) + ' ' + mmN(y + h) + ' ' + mmN(x + j()) + ' ' + mmN(y + h - q) + 'L' + mmN(x + j()) + ' ' + mmN(y + q) + 'Q' + mmN(x) + ' ' + mmN(y) + ' ' + mmN(x + q) + ' ' + mmN(y) + 'Z'; };
  const back = [], share = (list) => Math.max(1, ...list.map((n) => (n.q && n.c.length ? n.c.reduce((s, v) => s + share(v.c), 0) : 1)));
  const step = (n, w, num) => { const nb = num ? mmBlock(String(num), e * 1.7, 'h', e * 4) : null, l = nb ? Math.max(e * 1.7, nb.w + e * 0.8) : 0, m = Math.min(w, e * 23) - e * 1.7 - l; if (m < e * 4) ok = false; const b = mmBlock(n.t, e, 'b', Math.max(m, e * 3)), d = mmFlat(n.c).map(([x, k]) => ({ x, in: Math.min(k, 2) * e * 0.8, b: mmBlock(x.t, Math.max(MM_FS, e * 0.94), 'b', Math.max(m - Math.min(k, 2) * e * 0.8, e * 3)) })); return { nb, l, b, d, w: Math.max(b.w, ...d.map((x) => x.in + x.b.w)) + e * 1.7 + l, h: Math.max(b.h + d.reduce((s, x) => s + x.b.h, 0) + (d.length ? e * 0.2 : 0), nb ? nb.h : 0) + e * 0.95 }; };
  /* the steps of one list down the line x, from y; from: where the line in comes from. Answers where the list ends */
  const seq = (list, x, w, y, from, deep, more) => {
    const made = list.map((n, i) => (n.q && n.c.length ? null : step(n, w, deep ? 0 : (tree.s0 || 0) + i + 1))), wide = Math.max(0, ...made.filter(Boolean).map((s) => s.w));
    list.forEach((n, i) => {
      const s = made[i], r = mmHand(n.id || n.t), last = i === list.length - 1;
      if (s) {
        const bx = x - wide / 2, d = card(bx, y, wide, s.h, r); wire(from.concat([[x, y - 3]]), true); g.fill(d, K.paper); g.fill(d, main.wash, K.dk ? 0.12 : 0.1); g.pen(d, main.line, e * 0.1);
        const tx = bx + e * 0.85 + s.l, th = s.b.h + s.d.reduce((v, q) => v + q.b.h, 0) + (s.d.length ? e * 0.2 : 0); let ty = y + (s.h - th) / 2; if (s.nb) g.text(s.nb, bx + e * 0.75, y + Math.min((s.h - s.nb.h) / 2, e * 0.5), main.line);
        g.text(s.b, tx, ty, K.text); if (n.id) { g.hit[n.id] = [bx, y, wide, s.d.length ? ty - y + s.b.h : s.h]; if (!deep) top.set(n.id, [bx, bx + wide, y + s.h / 2]); } ty += s.b.h + e * 0.2; for (const q of s.d) { g.text(q.b, tx + q.in, ty, K.soft); if (q.x.id) g.hit[q.x.id] = [tx + q.in, ty, q.b.w, q.b.h]; ty += q.b.h; }
        y += s.h; from = [[x, y + 3]]; if (!last || more) y += e * 1.85; return;
      }
      const m = n.c.length, sh = n.c.map((v) => share(v.c)), all = sh.reduce((a, b) => a + b, 0), cws = sh.map((v) => w * v / all), xs = cws.map((v, j) => x - w / 2 + cws.slice(0, j).reduce((a, b) => a + b, 0) + v / 2), cw = Math.min(...cws), dist = Math.min(Math.abs(xs[0] - x), Math.abs(xs[m - 1] - x)), qn = deep ? null : mmBlock(String((tree.s0 || 0) + i + 1), e * 1.6, 'h', e * 4), ql = qn ? qn.w + e * 0.6 : 0, q0 = mmBlock(n.t, e, 'm', Math.max(e * 4, Math.min(e * 19, (m > 1 ? 2 * dist : w) - e * 4.4 - ql))), qw = q0.w + ql + e * 3, qh = q0.h + e * 1.35, d = card(x - qw / 2, y, qw, qh, r, e * 1.05), yc = y + qh / 2; if (cw < e * 7.5) ok = false;
      wire(from.concat([[x, y - 3]]), true); g.fill(d, K.paper); g.fill(d, ask.wash, K.dk ? 0.22 : 0.3); g.pen(d, ask.line, e * 0.11); if (qn) g.text(qn, x - (q0.w + ql) / 2, yc - qn.h / 2, ask.line); g.text(q0, x - (q0.w + ql) / 2 + ql, y + (qh - q0.h) / 2, ask.ink, true); if (n.id) { g.hit[n.id] = [x - qw / 2, y, qw, qh]; if (!deep) top.set(n.id, [x - qw / 2, x + qw / 2, yc]); }
      const names = n.c.map((v) => mmBlock(v.t, e, 'm', Math.max(e * 3, cws[n.c.indexOf(v)] / 2 - e * 1.1))), yb = y + qh + Math.max(...names.map((v) => v.h)) + e * 1.25, ends = [];
      n.c.forEach((v, j) => {
        const xi = xs[j], off = xi - x, side = Math.abs(off) > 1 ? Math.sign(off) : 0, flat = qw / 2 - e * 1.6, st = Math.abs(off) > qw / 2 + e * 0.6 ? [[x + side * qw / 2, yc], [xi, yc]] : Math.abs(off) <= flat ? [[xi, y + qh + 2]] : [[x + side * flat, y + qh + 2], [x + side * flat, y + qh + e * 0.4], [xi, y + qh + e * 0.4]], nm = names[j], ny = y + qh + e * 0.45; g.swipe(xi + e * 0.42, ny, nm.w + e * 0.7, nm.h, ask.wash, K.dk ? 0.2 : 0.26, mmHand((v.id || v.t) + 'w')); g.text(nm, xi + e * 0.77, ny, ask.ink); if (v.id) g.hit[v.id] = [xi + e * 0.42, ny, nm.w + e * 0.7, nm.h];
        const goOn = !v.go && (!last || more); let end; if (v.c.length) end = seq(v.c, xi, cws[j] - e * 1.2, yb, st, deep + 1, goOn); else end = { y: yb - e * 0.7, from: st };
        if (v.go) back.push({ v, x: xi, side: side || 1, edge: side && (j === 0 || j === m - 1), end }); ends.push({ end, x: xi, go: !!v.go, side });
      });
      const low = Math.max(...ends.map((q) => q.end.y)), goBack = ends.some((q) => q.go); y = low; from = null;
      if (!last || more) { const open = ends.filter((q) => !q.go), ym = low + e * (goBack ? 1.5 : 0.75); open.forEach((q) => wire(q.end.from.concat(q.side ? [[q.x, ym], [x, ym]] : [[x, ym]]), false)); y = ym; from = [[x, ym]]; y += e * 1.85; }
      else ends.forEach((q) => { if (!q.go && q.end.from.length > 1) wire(q.end.from.concat([[q.x, low]]), true); });
      back.filter((b) => b.low == null).forEach((b) => { b.low = low; });
    });
    return { y: more ? y - e * 1.85 : y, from: from || [[x, y]] };
  };
  const t0 = mmBlock(tree.t, e * 1.75, 'h', Math.min(W0 * 0.8, e * 26)), part = tree.p ? mmBlock(tr('หน้า\u00a0' + tree.p[0] + ' จาก\u00a0' + tree.p[1], 'Page\u00a0' + tree.p[0] + ' of\u00a0' + tree.p[1]), e * 0.95, 'b', e * 12) : null;
  g.swipe(-t0.w / 2 - e * 0.9, 0, t0.w + e * 1.8, t0.h + e * 0.3, main.wash, main.o, mmHand(tree.t)); g.text(t0, -t0.w / 2, e * 0.15, K.text, true); g.hit.root = [-t0.w / 2 - e * 0.9, 0, t0.w + e * 1.8, t0.h + e * 0.3]; let y = t0.h + e * 0.3; if (part) { g.text(part, -part.w / 2, y, K.soft, true); y += part.h; }
  if (tree.c.length) seq(tree.c, 0, W0, y + e * 1.7, [[0, y + 4]], 0, false);
  /* the ways back run outside everything else, each in a lane of its own */
  const L = [0, 0], x0 = g.x0, x1 = g.x1;
  for (const b of back) { const t = top.get(b.v.go); if (!t) continue; const s = b.side, i = s > 0 ? 1 : 0, lane = (s > 0 ? x1 : x0) + s * e * (1 + 0.8 * L[i]++), lv = (b.edge ? b.end.y : b.low) + e * 0.75; wire(b.end.from.concat([[b.x, lv], [lane, lv], [lane, t[2]], [t[s > 0 ? 1 : 0] + s * 4, t[2]]]), true, ask.line); }
  const o = g.done(fs); o.ok = ok; o.wrap = 1; return o;
}

/* ===== fitting it on paper ===== */
function mmLay(tree, k, pw, ph) {
  const lay = k === 'flow' ? mmFlowLay : mmMapLay, sizes = pw > 1200 ? [26, 24, 22, 21] : [24, 22, 21, 20, MM_FS]; let o = null;
  for (const fs of sizes) { o = lay(tree, pw, fs); o.fit = o.ok && o.h <= ph - 56 && o.w <= pw - 16; if (o.fit && (fs <= 21 || (o.h <= ph * 0.72 && o.wrap <= 3))) return o; }
  return o;
}
/* a tree on as many pages as it needs: { orient, tree, lay } each. The shape of the page it came from first, then the other one */
function mmPages(tree, k, orient) {
  const sh = { port: [1000, 1414], land: [1414, 1000] }, other = orient === 'land' ? 'port' : 'land';
  for (const o of [orient, other]) { if (o === 'land' && k === 'flow' && orient !== 'land') continue; const l = mmLay(tree, k, sh[o][0], sh[o][1]); if (l.fit) return [{ orient: o, tree, lay: l }]; }
  const or = 'port', fits = (c) => { const l = (k === 'flow' ? mmFlowLay : mmMapLay)({ t: tree.t, c, p: [9, 9] }, 1000, MM_FS); return l.ok && l.h <= 1414 - 56 && l.w <= 984; }, parts = []; let cur = [];
  const all = tree.c.slice(), nums = new Map(all.map((n, i) => [n.id, i + 1]));
  for (let i = 0; i < all.length; i++) {
    const n = all[i]; if (fits(cur.concat([n]))) { cur.push(n); continue; } if (cur.length) { parts.push(cur); cur = []; i--; continue; }
    /* one branch bigger than a page: its points go on under the same name */
    if (n.c.length > 1 && !n.q) { let a = n.c.length - 1; while (a > 1 && !fits([Object.assign({}, n, { c: n.c.slice(0, a) })])) a--; const more = mmTidy({ t: 'x', c: [{ t: n.t.replace(/ \(ต่อ\)$/, '') + ' (ต่อ)', c: n.c.slice(a) }] }).c[0]; all.splice(i, 1, Object.assign({}, n, { c: n.c.slice(0, a) }), more); parts.push([all[i]]); } else parts.push([n]);
  }
  if (cur.length) parts.push(cur);
  let s0 = 0; const total = Math.min(parts.length, MM_PAGES);
  return parts.slice(0, MM_PAGES).map((c, i) => {
    /* a way back to a step on another page is said in words */
    const has = new Set(c.map((n) => n.id)), say = (l) => l.forEach((n) => { if (n.go && !has.has(n.go)) { n.c.push({ id: mmId(), t: tr('กลับไปขั้นที่ ' + nums.get(n.go), 'Back to step ' + nums.get(n.go)), c: [] }); delete n.go; } say(n.c); }); say(c);
    const t = { t: tree.t, c }; if (total > 1) t.p = [i + 1, total]; if (k === 'flow' && s0) t.s0 = s0; s0 += c.length; return { orient: or, tree: t, lay: mmLay(t, k, 1000, 1414) };
  });
}
/* too much for a map to be read: the deepest level goes first. Says how many levels are left (0: nothing was left out) */
function mmTrim(tree) { let cut = 0; for (let d = 3; d >= 1 && mmCount(tree) > MM_MAX; d--) { mmWalk(tree, (n, up, k) => { if (k === d) n.c = []; }); cut = d; } if (tree.c.length > MM_MAX) { tree.c.length = MM_MAX; cut = 1; } return cut; }
const mmAlt = (tree) => { const L = []; mmWalk(tree, (n, up, d) => L.push(' '.repeat(d) + n.t)); return (tree.t + '\n' + L.join('\n')).slice(0, 1500); };
/* the field on the page: the tree and which kind */
function mmMind(tree, k) { const strip = (n) => { const o = { id: n.id, t: n.t }; if (n.c.length) o.c = n.c.map(strip); for (const q of ['q', 'go', 'w']) if (n[q]) o[q] = n[q]; return o; }, m = { v: 1, k, t: tree.t, c: tree.c.map(strip) }; if (tree.p) m.p = tree.p; if (tree.s0) m.s0 = tree.s0; return m; }
function mmBox(tree, k, l, pw, ph) { const z = Math.min(1, (pw - 16) / l.w, (ph - 40) / l.h), w = Math.round(l.w * z); return { id: 'i' + uid(), by: DEV, type: 'svg', x: Math.round((pw - w) / 2), y: 34, w, ar: Math.round(l.h / l.w * 1e4) / 1e4, svg: cleanSvg(l.svg), tfit: 1, alt: mmAlt(tree), mind: mmMind(tree, k) }; }
/* letters come from the web or the app's own file: they are there before anything is measured (not longer than a moment) */
function mmFonts() { MM_W.clear(); return mmFont0().then(() => { MM_W.clear(); }); }
function mmFont0() { if (!document.fonts || !document.fonts.load) return Promise.resolve(); return Promise.race([Promise.all(["400 20px 'IBM Plex Sans Thai'", "600 20px 'IBM Plex Sans Thai'", '20px BurinHand', '20px Sriracha'].map((f) => document.fonts.load(f, String.fromCharCode(0xE01) + 'a').catch(() => 0))), new Promise((r) => setTimeout(r, 1500))]); }

/* ===== the summary: a heading in colour and its points, ordinary text boxes ===== */
async function mmSum(tree) {
  const K = mmInk(), x = 70, w = 860, pages = [], T = 52, B = 1414 - 60; let items = [], y = T;
  const next = () => { pages.push({ orient: 'port', items }); items = []; y = T; }, box = (md, fs, clr, h, dx) => { items.push(Object.assign({ id: 'i' + uid(), by: DEV, type: 'text', x: x + (dx || 0), y: Math.round(y), w: w - (dx || 0), md, fs }, clr ? { clr } : {})); y += h; };
  { const md = '**' + tree.t + '**', h = await measureMd(md, w, 32); box(md, 32, '', h + 14); }
  for (let i = 0; i < tree.c.length; i++) {
    const n = tree.c[i], hd = '**' + n.t + '**', hh = await measureMd(hd, w, 24), L = mmFlat(n.c).map(([m, d]) => (d ? '\u2003'.repeat(Math.min(d, 2)) : '') + '\u2022\u00a0' + m.t);
    if (!L.length) { const md = '\u2022\u00a0' + n.t, h = await measureMd(md, w, 21); if (y + h > B) next(); box(md, 21, '', h + 4); continue; }
    let k = 0, first = true;
    while (k < L.length) {
      let a = L.length, h = 0; for (; a > k; a = k + Math.max(a - k > 1 ? 1 : 0, Math.floor((a - k) * 0.7))) { h = await measureMd(L.slice(k, a).join('\n'), w - 14, 21); if (y + (first ? hh : 0) + h <= B) break; }
      if (a <= k) { if (y > T) { next(); continue; } a = k + 1; h = await measureMd(L[k], w - 14, 21); }
      if (first) { box(hd, 24, K.c(i).line, hh); first = false; } box(L.slice(k, a).join('\n'), 21, '', h + 16, 14); k = a; if (k < L.length) next();
    }
  }
  if (items.length) next(); return pages;
}

/* ===== new pages after the ones picked, as one step back and forward (the way of tplPut and tplUndo) ===== */
async function mmOrder(pages) { await S.store.update('notebooks/' + S.nid, { pages, updatedAt: now() }); S.nb = Object.assign({}, S.nb, { pages }); }
const mmWrite = (pid, p) => S.store.set('pages/' + pid, Object.assign({ nb: S.nid, paper: p.paper, items: clone(p.items), rev: now() }, p.orient === 'land' ? { orient: 'land' } : {}));
async function mmPut(list, after) {
  if (MM.busy || !S.nb || !list.length || !planPageOk(null, list.length)) return false; MM.busy = true;
  try {
    saveMine.flush(); savePage.flush(); const paper = (S.page && S.page.paper) || 'grid', from = S.pid, pids = list.map(() => 'p' + uid()), rest = list.map((p) => ({ orient: p.orient, items: p.items, paper }));
    for (let i = 0; i < pids.length; i++) await mmWrite(pids[i], rest[i]);
    const pages = (S.nb.pages || []).slice(), at = pages.indexOf(after); pages.splice(at < 0 ? pages.length : at + 1, 0, ...pids); await mmOrder(pages);
    openPage(pids[0]); pushUndo({ t: 'mind', from, after, pids, rest }); renderPageList(); renderTitle(); tpOrderSent(); if (typeof uz === 'function') uz('page'); return true;
  } catch (e) { onStoreError(e); return false; } finally { MM.busy = false; }
}
async function mmUndo(op, dir) {
  if (MM.busy) return; MM.busy = true;
  try {
    const all = (S.nb.pages || []).slice();
    if (dir < 0) {
      for (const pid of op.pids) { const ls = pid === S.pid ? [{ strokes: allStrokes() }] : await S.store.list('pages/' + pid + '/layers').catch(() => []); if (ls.some((l) => (l.strokes || []).length)) { toast('มีลายมือในหน้าใหม่แล้ว ลบหน้าได้ที่ลิ้นชักหน้า', 3000); S.redo = []; updUndo(); return; } }
      await mmOrder(all.filter((p) => !op.pids.includes(p))); openPage(S.nb.pages.includes(op.from) ? op.from : S.nb.pages[0]); for (const pid of op.pids) Promise.resolve(S.store.del('pages/' + pid)).catch(() => {});
    } else { for (let i = 0; i < op.pids.length; i++) await mmWrite(op.pids[i], op.rest[i]); const at = all.indexOf(op.after); all.splice(at < 0 ? all.length : at + 1, 0, ...op.pids); await mmOrder(all); openPage(op.pids[0]); }
    op.pid = S.pid; S.undo = dir < 0 ? [] : [op]; S.redo = dir < 0 ? [op] : []; updUndo(); renderPageList(); renderTitle(); tpOrderSent();
  } catch (e) { onStoreError(e); } finally { MM.busy = false; }
}
/* the tree made into pages and put down. src: what an AI worked from, to check its numbers against */
async function mmMake(tree, k, src) {
  await mmFonts(); const L = S.nb.pages || [], after = MM.sel.slice().sort((a, b) => L.indexOf(a) - L.indexOf(b)).pop() || S.pid, orient = S.page && S.page.orient === 'land' ? 'land' : 'port';
  tree = mmTidy(tree, k === 'sum' ? 400 : MM_LONG); const cut = k === 'sum' ? 0 : mmTrim(tree), bad = src ? await mmCheck(tree, src) : 0; if ($('#mmSheet').hidden) return false; let said = ''; mmWalk(tree, (n) => { if (n.w && !said) said = n.w === 1 ? '' : n.w; });
  let list; if (k === 'sum') { mmWalk(tree, (n) => { delete n.w; }); list = await mmSum(tree); } else list = mmPages(tree, k, orient).map((p) => { const [w, h] = pageDims(p.orient === 'land' ? { orient: 'land' } : null); return { orient: p.orient, items: [mmBox(p.tree, k, p.lay, w, h)] }; });
  if ($('#mmSheet').hidden || !(await mmPut(list, after))) return false; shUsed(MM.file); mmShut();
  if (bad) { const it = list[0].items[0]; if (k === 'sum') toast(said + ' ' + tr('ตรวจก่อนใช้', '(check it before use)'), 6000); else toast(said + (bad > 1 ? tr(' และมีอีก ' + (bad - 1) + '\u00a0จุด', ' and ' + (bad - 1) + ' more') : ''), 8000, 'ดูและแก้', () => { if (findItem(it.id)) mmEdit(it.id); }); }
  else if (cut) toast(cut > 1 ? tr('เนื้อหามีมาก ผังนี้แสดงถึงชั้นที่ ' + cut, 'There is a lot here: this map shows down to level ' + cut) : 'เนื้อหามีมาก ผังนี้แสดงเฉพาะหัวข้อใหญ่', 4000);
  return true;
}

/* ===== the sheet ===== */
const MM_PIC = {
  sum: '<path d="M14 13h34" stroke="var(--mm)" stroke-width="5"/><path d="M14 25h60 M14 33h52 M14 41h56" stroke="currentColor" opacity=".45"/><path d="M14 53h26" stroke="var(--mm)" stroke-width="4"/><path d="M14 62h58" stroke="currentColor" opacity=".45"/>',
  map: '<path d="M33 31C22 30 24 16 12 15 M33 39C22 40 24 55 12 56 M55 31C66 30 63 14 76 13 M56 35h20 M55 39C66 40 63 56 76 57" stroke="var(--mm)" stroke-width="2.6"/><ellipse cx="44" cy="35" rx="12.5" ry="9" fill="var(--surface)" stroke="currentColor" stroke-width="2.2"/><path d="M4 15h9 M4 56h9 M76 13h9 M76 35h9 M76 57h9" stroke="currentColor" opacity=".55"/>',
  flow: '<rect x="29" y="5" width="30" height="13" rx="3.5" stroke="currentColor"/><path d="M44 18v7" stroke="currentColor"/><path d="M44 25l15 9-15 9-15-9z" stroke="var(--mm)" stroke-width="2.6"/><path d="M29 34H16v14 M59 34h13v14" stroke="currentColor"/><rect x="4" y="49" width="25" height="13" rx="3.5" stroke="currentColor"/><rect x="59" y="49" width="25" height="13" rx="3.5" stroke="currentColor"/>'
};
function mmCss() {
  if ($('#mmStyle')) return; const s = document.createElement('style'); s.id = 'mmStyle';
  s.textContent = '#mmSheet .panel { width: min(620px, 100%); }\n#mmSheet .btn, #mmEd .btn, #mmEd .seg button { min-height: 44px; }\n#mmSheet .nw, #mmEd .nw { white-space: nowrap; }\n.mmhd { display: flex; justify-content: space-between; align-items: center; gap: 8px; }\n'
    + '#mmKinds { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }\n#mmKinds button { border: 1.5px solid var(--line); border-radius: 14px; background: var(--surface); color: var(--fg); padding: 10px 6px 9px; font: inherit; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 6px; --mm: var(--muted); touch-action: manipulation; }\n#mmKinds svg { width: min(100%, 104px); height: auto; fill: none; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }\n#mmKinds b { font-size: 16px; font-weight: 600; }\n#mmKinds [aria-pressed="true"] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); background: var(--accent-soft); --mm: var(--accent); }\n#mmKinds [aria-pressed="true"] ellipse { fill: var(--accent-soft); }\n'
    + '#mmPages { display: flex; flex-direction: column; gap: 10px; max-height: min(300px, calc(38 * var(--vh, 1vh))); overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 1px; }\n#mmPages[hidden] { display: none; }\n#mmPages > * { flex: none; }\n#mmPages .chip { min-height: 44px; }\n.mmfoot { position: sticky; bottom: calc(-1 * 18px); margin: 0 -18px -18px; padding: 12px 18px 18px; background: var(--surface); border-top: 1px solid var(--line); display: flex; flex-direction: column; gap: 10px; }\n.mmfoot .note { margin: 0; font-size: 15px; }\n.mmfoot .mmgo { display: flex; flex-wrap: wrap; gap: 10px; }\n.mmfoot .mmgo .btn { flex: 1 1 200px; justify-content: center; font-size: 16px; min-height: 50px; }\n#mmWait:empty { display: none; }\n'
    + '#mmEd .panel { width: min(1120px, 100%); height: calc(100% - 20px); overflow: hidden; gap: 10px; }\n#mmEd .mmhd { flex-wrap: wrap; }\n#mmEd .mmhd > div { display: flex; gap: 8px; }\n#mmStage { flex: 1 1 0; min-height: 90px; overflow: auto; -webkit-overflow-scrolling: touch; border: 1px solid var(--line); border-radius: 14px; }\n#mmIn { position: relative; margin: 0 auto; }\n#mmIn svg { display: block; width: 100%; height: auto; }\n#mmIn button { position: absolute; border: 0; padding: 0; margin: 0; background: transparent; border-radius: 8px; cursor: pointer; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; touch-action: pan-x pan-y; }\n'
    + '#mmIn button.warn { box-shadow: 0 0 0 2px #C48A00; }\n#mmIn button.on { box-shadow: 0 0 0 2.5px var(--accent); background: rgba(47, 75, 184, 0.08); }\n#mmIn button.to { box-shadow: 0 0 0 3px #1D7350; background: rgba(29, 115, 80, 0.14); }\n#mmIn button:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }\n.mmghost { position: fixed; z-index: 90; pointer-events: none; max-width: 240px; padding: 8px 14px; border-radius: 12px; background: var(--surface); color: var(--fg); box-shadow: var(--shadow); font-size: 15px; opacity: 0.94; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n'
    + '#mmBar { display: flex; flex-direction: column; gap: 8px; }\n#mmBar textarea { width: 100%; box-sizing: border-box; min-height: 46px; max-height: 92px; resize: none; border: 1.5px solid var(--line); border-radius: 12px; padding: 10px 12px; font: inherit; font-size: 17px; line-height: 1.45; background: var(--surface); color: var(--fg); -webkit-user-select: text; user-select: text; }\n#mmBar textarea:focus { border-color: var(--accent); outline: none; }\n#mmActs { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }\n#mmActs select { min-height: 44px; border-radius: 12px; border: 1px solid var(--line); background: var(--surface); color: var(--fg); font: inherit; font-size: 15px; padding: 0 10px; max-width: 100%; }\n#mmBar .note { margin: 0; font-size: 15px; }\n#mmBar .note:empty { display: none; }\n'
    + '@media (max-width: 600px) { #mmEd .panel { padding: 12px; } #mmActs { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 2px; } #mmActs .btn, #mmActs select { flex: none; } #mmKinds b { font-size: 15px; } }\n@media (max-height: 500px) { #mmKinds button { flex-direction: row; justify-content: center; } #mmKinds svg { width: 50px; } .mmfoot { position: static; } #mmPages { max-height: none; } #mmEd .panel { gap: 6px; padding: 8px 12px; height: 100%; max-height: 100%; } #mmEd h2 { display: none; } #mmActs { flex-wrap: nowrap; overflow-x: auto; } #mmActs .btn { flex: none; } }';
  document.head.appendChild(s);
}
function mmShut() { if (MM.ai) { MM.ai.abort(); MM.ai = null; } MM.seq++; const d = $('#mmSheet'); if (d && !d.hidden) { d.hidden = true; if (MODOK.aipages) apHost(null); } }
/* given: words to work from instead of pages (sent in from another app, file says which) */
async function mmOpen(given, file) {
  MM.given = typeof given === 'string' && given.trim() ? given : ''; MM.file = MM.given ? file : null;
  if (!S.nb || !S.page || S.present || S.show) return;
  if (isStudentSide() && (nbFromTeacher(S.nb) || /^T/.test(S.pid))) { toast('ทำได้ในสมุดของคุณเอง สมุดนี้เป็นของผู้นำเสนอ', 3000); return; }
  mmCss(); let d = $('#mmSheet');
  if (!d) {
    d = mmEl('div', 'sheet no-ink'); d.id = 'mmSheet'; d.hidden = true; const p = mmEl('div', 'panel'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'สรุปและทำผัง'); d.appendChild(p);
    const h = mmEl('div', 'mmhd'); h.append(mmEl('h2', '', 'สรุปและทำผัง'), mmBtn('ปิด', mmShut, '', 'mmClose')); p.appendChild(h);
    const ks = mmEl('div'); ks.id = 'mmKinds'; ks.setAttribute('role', 'group'); ks.setAttribute('aria-label', 'จะทำอะไร'); for (const k of ['sum', 'map', 'flow']) { const b = mmEl('button'); b.type = 'button'; b.dataset.k = k; b.innerHTML = '<svg viewBox="0 0 88 70" aria-hidden="true">' + MM_PIC[k] + '</svg>'; b.appendChild(mmEl('b', '', MM_NAME[k])); b.onclick = () => { MM.k = k; MM.own = true; mmFoot(); }; ks.appendChild(b); } p.appendChild(ks);
    p.appendChild(mmEl('h3', '', 'จากหน้า')); const pg = mmEl('div', 'aipages'); pg.id = 'mmPages'; p.appendChild(pg); const f = mmEl('div', 'mmfoot'); f.id = 'mmFoot'; p.appendChild(f); document.body.appendChild(d);
    let dn = false; d.addEventListener('pointerdown', (e) => { dn = e.target === d; }); d.addEventListener('click', (e) => { if (dn && e.target === d && !MM.ai) mmShut(); });
  }
  closeSheets(); { const k = store_ls.get('tp-mm'); MM.k = MM_NAME[k] ? k : 'map'; } MM.own = false; MM.loc = null; MM.sel = [S.pid]; d.hidden = false; d.firstElementChild.scrollTop = 0; mmFoot(); mmFonts();
  let picker = false; try { await flagsReady(); if (flagOn('aipages')) { await need('aipages'); picker = true; } } catch (e) { picker = false; } if (d.hidden) return;
  $('#mmPages').hidden = $('#mmPages').previousElementSibling.hidden = !picker || !!MM.given || (S.nb.pages || []).length < 2;
  if (picker && !MM.given) apHost({ el: $('#mmPages'), need: AI.ready('gen'), after: (sel) => { MM.sel = sel.slice(); mmLook(); } }); else mmLook();
}
async function mmLook() { const l = await mmLocal(MM.sel); if (!l || $('#mmSheet').hidden || MM.ai) return; MM.loc = l; if (!MM.own && l.steps > 2 && l.steps * 2 > l.n) MM.k = 'flow'; mmFoot(); }
function mmFoot() {
  document.querySelectorAll('#mmKinds button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === MM.k ? 'true' : 'false')); if (MM.ai) return;
  const f = $('#mmFoot'), l = MM.loc, ai = !MM.given && AI.ready('gen'), row = mmEl('div', 'mmgo'); f.textContent = '';
  const wait = mmEl('div'); wait.id = 'mmWait'; const own = (cls) => mmBtn(MM_DO[MM.k], () => mmGoLocal(), cls, 'mmLocal'), ask = (t, cls) => mmBtn(t, () => mmGoAI(), cls, 'mmAI');
  if (!l) { const b = own('solid'); b.disabled = true; row.appendChild(b); }
  else if (l.rich) { f.appendChild(mmP(tr('พบหัวข้อและรายการ ' + l.n + '\u00a0ข้อ ทำได้ทันที ไม่ใช้\u00a0AI', l.n + ' headings and points found: made at once, without AI'))); row.appendChild(own('solid')); if (ai) row.appendChild(ask('ให้ AI เรียบเรียงใหม่')); }
  else if (ai) { f.appendChild(mmP('AI จะอ่านหน้าที่เลือก แล้วจัดโครงให้ แก้ต่อเองได้')); row.appendChild(ask(MM_DOAI[MM.k], 'solid')); }
  else { f.appendChild(mmP('ยังไม่พบหัวข้อหรือรายการ ในหน้าที่เลือก พิมพ์หัวข้อโดยขึ้นต้นด้วย\u00a0## และรายการด้วย\u00a0- หรือเชื่อมต่อ\u00a0AI ให้อ่านลายมือ')); row.appendChild(mmBtn('เชื่อมต่อ AI', () => { mmShut(); needAIInk('gen', true); }, 'solid', 'mmSet')); }
  f.append(wait, row);
}
async function mmGoLocal() { const l = MM.loc; if (!l || MM.busy) return; const b = $('#mmLocal'); if (b) b.disabled = true; store_ls.set('tp-mm', MM.k); try { await mmMake(MM.k === 'sum' ? l.sum : MM.k === 'flow' ? l.flow : l.map, MM.k); } finally { if (b) b.disabled = false; } }
async function mmGoAI() {
  if (MM.ai || !needAI('gen')) return; const k = MM.k, pids = MM.sel.slice(), ctl = (MM.ai = new AbortController()), my = () => MM.ai === ctl && !$('#mmSheet').hidden; store_ls.set('tp-mm', k);
  const f = $('#mmFoot'); f.textContent = ''; const d = mmEl('div'), row = mmEl('div', 'mmgo'); row.appendChild(mmBtn('หยุด', () => { ctl.abort(); MM.ai = null; mmFoot(); }, '', 'mmStop')); f.append(d, row);
  const B = { ctl, d, status: (t) => { let m = d.querySelector('.mmst'); if (!m) { d.textContent = ''; m = mmEl('div', 'mmst'); d.appendChild(m); waitLine(m, t, true); } else { const b = m.querySelector('b'); if (b) b.textContent = t; } } };
  const fail = (msg) => { MM.ai = null; mmFoot(); const w = $('#mmWait'); if (w) w.appendChild(mmP(msg, 'note err')); }; acWarm();
  try {
    B.status('AI กำลังอ่านหน้าที่เลือก'); const src = MODOK.aipages ? await apSource(pids, B) : await gaSource(false); if (!my()) return;
    if (!src) { const said = d.isConnected && d.querySelector('.err'); fail(said ? said.textContent : 'หน้าที่เลือกยังไม่มีเนื้อหา'); return; } if (!src.text && !(src.images || []).length) { fail('หน้าที่เลือกยังไม่มีเนื้อหา'); return; }
    let a = null; for (let t = 0; t < 2; t++) { B.status(t ? 'AI กำลังจัดโครงอีกครั้ง' : 'AI กำลังจัดโครง'); const o = { signal: ctl.signal, maxTokens: 2000, noCtx: true, cache: false }; if ((src.images || []).length) o.images = src.images.slice(0, 4); const r = await AI.run('gen', mmPrompt(k, src, a && a.why), o); if (!my()) return; a = mmAnswer(r && r.text, k); if (a.tree) break; }
    if (!a.tree) { fail('AI ตอบมาไม่เป็นโครงที่ใช้ได้ ลองอีกครั้ง หรือเลือกหน้าให้น้อยลง'); return; }
    if (!(await mmMake(a.tree, k, (src.images || []).length ? '' : src.text)) && my()) { MM.ai = null; mmFoot(); }
  } catch (e) { if (MM.ai !== ctl) return; if (e && e.code === 'cancelled') { MM.ai = null; mmFoot(); return; } fail(aiErr(e)); }
}

/* ===== changing it: tap a word in the picture, change it below; the app lays everything out again ===== */
function mmEdit(id) {
  const it = findItem(id); if (!it || !it.mind || it.by === 'teacher' || S.present || S.show) return; if (isLockedRef(id)) { toast('หน้านี้ล็อกเป็นบันทึกถาวรแล้ว', 2600); return; }
  mmCss(); let d = $('#mmEd');
  if (!d) {
    d = mmEl('div', 'sheet no-ink'); d.id = 'mmEd'; d.hidden = true; const p = mmEl('div', 'panel'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'แก้ผัง'); d.appendChild(p);
    const h = mmEl('div', 'mmhd'), seg = mmEl('div', 'seg'), r = mmEl('div'); seg.id = 'mmSeg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'แบบของผัง'); for (const k of ['map', 'flow']) { const b = mmEl('button', '', MM_NAME[k]); b.type = 'button'; b.dataset.k = k; b.onclick = () => { if (MM.ed.k === k) return; mmStep(); MM.ed.k = k; mmDraw(true); }; seg.appendChild(b); }
    r.append(mmBtn('ย้อนกลับ', mmBack, '', 'mmUndoB'), mmBtn('ยกเลิก', () => { d.hidden = true; MM.ed = null; }, '', 'mmNo'), mmBtn('บันทึก', mmSave, 'solid', 'mmSave')); h.append(mmEl('h2', '', 'แก้ผัง'), seg, r);
    const st = mmEl('div'); st.id = 'mmStage'; const inn = mmEl('div'); inn.id = 'mmIn'; st.appendChild(inn); const bar = mmEl('div'); bar.id = 'mmBar'; const say = mmP('', 'note'); say.id = 'mmSay'; const ta = mmEl('textarea'); ta.id = 'mmText'; ta.rows = 1; ta.maxLength = 200; ta.setAttribute('aria-label', 'คำที่เลือก'); ta.placeholder = 'พิมพ์คำ'; const acts = mmEl('div'); acts.id = 'mmActs'; bar.append(say, ta, acts); p.append(h, st, bar); document.body.appendChild(d);
    ta.oninput = () => { const E = MM.ed; if (!E) return; if (!E.typing) { mmStep(); E.typing = true; } const n = E.sel === 'root' ? E.tree : (mmFind(E.tree, E.sel) || {}).n; if (!n) return; n.t = ta.value.replace(/\n/g, ' '); delete n.w; clearTimeout(E.tm); E.tm = setTimeout(() => mmDraw(), 160); };
    ta.onkeydown = (e) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); if (MM.ed.sel === 'root') mmAdd('in'); else mmAdd(mmRole(MM.ed.tree, MM.ed.sel) === 'way' && MM.ed.k === 'flow' ? 'in' : 'next'); };
    inn.addEventListener('pointerdown', mmDrag); inn.addEventListener('touchmove', (e) => { if (MM.ed && MM.ed.drag) e.preventDefault(); }, { passive: false }); inn.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', () => { if (!d.hidden) mmDraw(); });
  }
  const m = it.mind, tree = mmTidy({ t: m.t, c: m.c, p: m.p, s0: m.s0 }, 200); let first = null; mmWalk(tree, (n) => { if (n.w && !first) first = n.id; });
  MM.ed = { id, tree, k: m.k === 'flow' ? 'flow' : 'map', hist: [], sel: first || 'root', typing: false }; closeSheets(); d.hidden = false; mmFonts().then(() => { if (MM.ed && MM.ed.id === id) mmDraw(true); });
}
function mmStep() { const E = MM.ed; E.hist.push(JSON.stringify([E.tree, E.k, E.sel])); if (E.hist.length > 80) E.hist.shift(); E.typing = false; }
function mmBack() { const E = MM.ed; if (!E.hist.length) return; const [t, k, s] = JSON.parse(E.hist.pop()); E.tree = t; E.k = k; E.sel = s; E.typing = false; mmDraw(true); }
function mmPick(id, focus) { MM.ed.sel = id; MM.ed.typing = false; mmBarDraw(); mmMark(true); if (focus) { const t = $('#mmText'); t.focus(); t.select(); } }
function mmMark(show) { document.querySelectorAll('#mmIn button').forEach((b) => { const on = b.dataset.n === MM.ed.sel; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); if (on && show) { const st = $('#mmStage'), r = b.getBoundingClientRect(), q = st.getBoundingClientRect(); if (r.left < q.left + 8 || r.right > q.right - 8) st.scrollLeft += (r.left + r.right) / 2 - (q.left + q.right) / 2; if (r.top < q.top + 8 || r.bottom > q.bottom - 8) st.scrollTop += (r.top + r.bottom) / 2 - (q.top + q.bottom) / 2; } }); }
function mmDraw(all) {
  const E = MM.ed; if (!E) return; clearTimeout(E.tm); if (E.sel !== 'root' && !mmFind(E.tree, E.sel)) E.sel = 'root'; const l = (E.lay = mmLay(E.tree, E.k, W, H)), inn = $('#mmIn'), st = $('#mmStage'), pg = curBg();
  st.style.background = bgHex(pg); const room = st.clientWidth - 2; inn.style.width = Math.round(l.w * Math.max(15 / l.fs, Math.min(1.1, room / l.w, (st.clientHeight - 2) / l.h))) + 'px'; inn.innerHTML = cleanSvg(l.svg) || '';
  const px = (id, t, w) => { const h = l.hit[id]; if (!h) return; const b = mmEl('button', w ? 'warn' : ''); b.type = 'button'; b.dataset.n = id; b.setAttribute('aria-label', mmShow(t).replace(/[\uE000-\uE005]/g, '') || '-'); const g = 4; b.style.cssText = 'left:' + (h[0] - g) / l.w * 100 + '%;top:' + (h[1] - g) / l.h * 100 + '%;width:' + (h[2] + 2 * g) / l.w * 100 + '%;height:' + (h[3] + 2 * g) / l.h * 100 + '%'; b.onclick = (e) => { if (e.detail === 0 || !E.moved) mmPick(id); }; inn.appendChild(b); };
  px('root', E.tree.t); mmWalk(E.tree, (n) => px(n.id, n.t, n.w)); document.querySelectorAll('#mmSeg button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === E.k ? 'true' : 'false')); $('#mmUndoB').disabled = !E.hist.length;
  if (all) { mmBarDraw(); mmMark(true); } else { mmMark(false); mmSayDraw(); }
}
function mmSayDraw() { const E = MM.ed, f = E.sel === 'root' ? null : mmFind(E.tree, E.sel), s = $('#mmSay'), t = f && f.n.w ? (f.n.w === 1 ? 'ตรวจข้อนี้ก่อนใช้' : f.n.w) : E.lay && !E.lay.fit ? 'ผังเต็มหน้าแล้ว ตัวหนังสือบนหน้าจะเล็กลง' : ''; const p = mmP(t, 'note'); s.textContent = ''; s.hidden = !t; s.append(...p.childNodes); }
function mmBarDraw() {
  const E = MM.ed, f = E.sel === 'root' ? null : mmFind(E.tree, E.sel), a = $('#mmActs'), role = f ? mmRole(E.tree, E.sel) : 'root', flow = E.k === 'flow'; $('#mmText').value = f ? f.n.t : E.tree.t; a.textContent = ''; const b = (t, fn, id) => { const x = mmBtn(t, fn, '', id); a.appendChild(x); return x; };
  if (!f) b(flow ? 'เพิ่มขั้น' : 'เพิ่มกิ่ง', () => mmAdd('in'), 'mmIn1');
  else {
    const way = flow && role === 'way', det = flow ? role === 'det' : f.d > 2, q = flow && f.n.q;
    b(flow && role === 'step' ? 'เพิ่มขั้นถัดไป' : way ? 'เพิ่มทางเลือก' : !flow && f.d === 1 ? 'เพิ่มกิ่งถัดไป' : 'เพิ่มข้อถัดไป', () => mmAdd('next'), 'mmNext'); if (!det) b(q ? 'เพิ่มทางเลือก' : way ? 'เพิ่มขั้นในทางนี้' : flow ? 'เพิ่มรายละเอียด' : 'เพิ่มข้อย่อย', () => mmAdd('in'), 'mmIn1');
    if (flow && role === 'step' && f.d < 5) { const x = b('เป็นคำถาม', mmAskIt, 'mmQ'); x.setAttribute('aria-pressed', q ? 'true' : 'false'); if (q) x.classList.add('on'); }
    if (way) { const s = mmEl('select'); s.id = 'mmGo'; s.setAttribute('aria-label', 'ทางนี้ไปที่ไหน'); const L = [['', 'ไปขั้นถัดไป']]; let at = E.tree.c.findIndex((n) => n.id === E.sel || !!mmFind({ c: [n] }, E.sel)); for (let i = 0; i <= at; i++) L.push([E.tree.c[i].id, tr('กลับไปขั้นที่ ' + ((E.tree.s0 || 0) + i + 1), 'Back to step ' + ((E.tree.s0 || 0) + i + 1))]); for (const [v, t] of L) { const o = mmEl('option', '', t); o.value = v; s.appendChild(o); } s.value = f.n.go || ''; s.onchange = () => { mmStep(); if (s.value) f.n.go = s.value; else delete f.n.go; mmDraw(true); }; a.appendChild(s); }
    b('เลื่อนขึ้น', () => mmMove(-1), 'mmUp').disabled = !mmCanMove(-1); b('เลื่อนลง', () => mmMove(1), 'mmDn').disabled = !mmCanMove(1); b('ลบ', mmDel, 'mmDel');
  }
  mmSayDraw();
}
function mmAdd(how) { const E = MM.ed, f = E.sel === 'root' ? null : mmFind(E.tree, E.sel); if (mmCount(E.tree) >= 200) return; mmStep(); const n = { id: mmId(), t: '', c: [] }; if (how === 'in' || !f) (f ? f.n : E.tree).c.push(n); else f.up.c.splice(f.i + 1, 0, n); E.sel = n.id; mmDraw(true); $('#mmText').focus(); }
function mmAskIt() { const E = MM.ed, n = mmFind(E.tree, E.sel).n; mmStep(); if (n.q) { delete n.q; if (n.c.every((x, i) => !x.c.length && x.t === [L10('ใช่'), L10('ไม่ใช่')][i])) n.c = []; mmFlat(n.c).forEach(([x]) => { delete x.go; }); } else { n.q = 1; if (!n.c.length) for (const t of [L10('ใช่'), L10('ไม่ใช่')]) n.c.push({ id: mmId(), t, c: [] }); } mmDraw(true); }
/* up and down among its own; at the end of the row into the neighbour beside its parent */
function mmMoveTo(dir) { const E = MM.ed, f = mmFind(E.tree, E.sel); if (!f) return null; if (f.up.c[f.i + dir]) return { up: f.up, at: f.i + dir }; const p = f.up === E.tree ? null : mmFind(E.tree, f.up.id), nb = p && p.up.c[p.i + dir]; return nb && !(E.k === 'flow' && !!nb.q !== !!f.up.q) ? { up: nb, at: dir < 0 ? nb.c.length : 0 } : null; }
const mmCanMove = (dir) => !!mmMoveTo(dir);
function mmMove(dir) { const E = MM.ed, to = mmMoveTo(dir); if (!to) return; mmStep(); const f = mmFind(E.tree, E.sel); f.up.c.splice(f.i, 1); to.up.c.splice(to.at, 0, f.n); mmGoFix(E.tree); mmDraw(true); }
function mmDel() { const E = MM.ed, f = mmFind(E.tree, E.sel); if (!f) return; mmStep(); f.up.c.splice(f.i, 1); mmWalk(E.tree, (n) => { if (n.go === f.n.id) delete n.go; }); E.sel = (f.up.c[f.i] || f.up.c[f.i - 1] || f.up).id || 'root'; mmDraw(true); }
/* a branch dragged onto another one goes under it; a step dragged onto a step goes after it. A finger holds first, so the picture still scrolls */
function mmDrag(e) {
  const b = e.target.closest && e.target.closest('button'), E = MM.ed; if (!b || !E || E.drag || b.dataset.n === 'root' || (e.pointerType === 'mouse' && e.button)) return; const id = b.dataset.n, x0 = e.clientX, y0 = e.clientY, touch = e.pointerType === 'touch'; let on = false, gh = null, to = null, hold = null; E.moved = false;
  const own = mmFind(E.tree, id).n, start = () => { on = true; E.drag = true; E.moved = true; gh = mmEl('div', 'mmghost', mmShow(own.t).replace(/[\uE000-\uE005]/g, '')); document.body.appendChild(gh); put(x0, y0); }, put = (x, y) => { gh.style.left = x + 14 + 'px'; gh.style.top = y - 46 + 'px'; };
  const over = (x, y) => { const t = document.elementsFromPoint(x, y).find((q) => q.dataset && q.dataset.n && q.parentNode && q.parentNode.id === 'mmIn'), n = t && t.dataset.n, good = n && n !== id && !mmFind({ c: own.c }, n) && !(E.k === 'flow' && n === 'root'); if (to) to.classList.remove('to'); to = good ? t : null; if (to) to.classList.add('to'); };
  const move = (q) => { if (q.pointerId !== e.pointerId) return; const far = Math.hypot(q.clientX - x0, q.clientY - y0); if (!on) { if (touch) { if (far > 10) end(); return; } if (far < 8) return; start(); } q.preventDefault(); put(q.clientX, q.clientY); over(q.clientX, q.clientY); };
  const end = (q) => { clearTimeout(hold); window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', end, true); if (gh) gh.remove(); if (to) to.classList.remove('to'); E.drag = false; if (q && q.type === 'pointercancel') to = null; setTimeout(() => { E.moved = false; }, 60); };
  const up = (q) => { if (q.pointerId !== e.pointerId) return; const t = on && to ? to.dataset.n : null; end(); if (!t || MM.ed !== E) return; mmStep(); const f = mmFind(E.tree, id); f.up.c.splice(f.i, 1); const g = t === 'root' ? null : mmFind(E.tree, t), role = g && mmRole(E.tree, t); if (!g) E.tree.c.push(f.n); else if (E.k === 'flow' && role !== 'way') g.up.c.splice(g.i + 1, 0, f.n); else g.n.c.push(f.n); E.sel = id; mmGoFix(E.tree); mmDraw(true); };
  if (touch) hold = setTimeout(start, 280); window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', end, true);
}
function mmSave() {
  const E = MM.ed; if (!E) return; const it0 = findItem(E.id); if (!it0) { toast('ไม่พบผังนี้ในหน้าแล้ว', 3000); $('#mmEd').hidden = true; MM.ed = null; return; }
  const tree = mmTidy(E.tree, 200), l = mmLay(tree, E.k, W, H), nb = mmBox(tree, E.k, l, W, H), before = clone(S.page.items), items = clone(S.page.items), t = items.find((x) => x.id === E.id);
  /* a map made bigger or smaller by hand keeps its size of letters, and stays where it is */
  const vb = /viewBox="\s*\S+\s+\S+\s+([\d.]+)/.exec(it0.svg || ''), z = vb ? Math.min(1.6, (it0.w || nb.w) / +vb[1]) : 1, w = Math.round(Math.min(W - 16, l.w * z, (H - 20) / l.h * l.w)); t.x = Math.round(clamp((it0.x || 0) + ((it0.w || w) - w) / 2, 8, W - w - 8)); t.w = w; t.y = Math.round(clamp(it0.y || 0, 4, Math.max(4, H - w * nb.ar - 8)));
  for (const k of ['svg', 'ar', 'alt', 'mind']) t[k] = nb[k]; t.tfit = 1; setItems(items, before); $('#mmEd').hidden = true; MM.ed = null;
}

