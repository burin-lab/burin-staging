/* BURIN part: invlog (loaded when first used) */
/* ---------- the log of an invention: what a version is, what changed, and the words said to it (task 1.4-ญ step 3, part and switch "invlog") ----------
   A made thing (a solid, a machine, a board with its program, a circuit, a magnet, a stream, a lifted piece, a program) has versions that
   were kept by saying so. This file only counts: nothing of the page, no DOM, so tests/t_invlogcore.js runs it in Node. The sheet, the
   store and the report are app/invlog.js. Names begin iv.

   Rows of their own in the store (never a growing field of the page row, so two devices can each add one):
     invs/<log>          { v: 1, nid, pid, box: the box it is about, f: field of the box, t: title, prob: the problem, at, cur: version it stands on,
                           from: { l, n } the log and the number it was branched from }
     invs/<log>/v/<id>   { v: 1, no, at, why, pa: the version before it, d: the box without its place and picture, w: width, sim: [{ q, set, out }], auto }
     invs/<log>/t/<id>   { v: 1, vid, n, x, u, at }   a value measured for real, for one version
     invs/<log>/b/<hash> { s }                        a long text many versions share (heights of a lifted piece, a drawn picture)
   The box itself only gets iv: the id of its log. An older app keeps the field and the rows and shows nothing */
const IV_FIELDS = ['solid', 'rel', 'maker', 'mec', 'circ', 'mag', 'fluid', 'proto'], IV_NB = '\u00a0';
const IV_MAX = { n: 150, row: 170000, all: 4e6, long: 3000, why: 300, prob: 1500 };
const ivField = (it) => (it && typeof it === 'object' && IV_FIELDS.find((f) => it[f] && typeof it[f] === 'object')) || '';
const ivCopy = (o) => JSON.parse(JSON.stringify(o));
const ivWords = (s, n) => String(s == null ? '' : s).replace(/[<>\u0000-\u001f\u2190-\u21ff]/g, ' ').replace(/ +/g, ' ').trim().slice(0, n);

/* ---------- what is kept of a box ---------- */
/* everything but where it lies, who wrote it and the picture (drawn again from the data). A program's picture cannot be drawn again: it stays */
function ivStrip(it) {
  const o = ivCopy(it), f = ivField(it); for (const k of ['id', 'x', 'y', 'by', 'iv', 'zhide', 'zlock', 'zk', 'np', 'lock', 'still', 'g', 'on']) delete o[k]; if (f !== 'proto') delete o.svg; if (f === 'proto' && o.proto) { delete o.proto.k; delete o.proto.b; } return o;
}
/* what makes it another design: the way it is looked at, the size on the page and what is only shown do not count */
const IV_LOOKS = { solid: ['v', 'view', 'cw', 'as', 'marks', 'cut', 'net', 'lf', 'dwg', 'mark', 'sk', 'ink'], maker: ['v', 'env'], mec: ['v', 's', 'run', 'vals'], circ: ['v', 'b', 'ele', 'pot', 'vals', 'zig', 'g', 'gi', 'how', 'mv', 'sum', 'wl', 'tree'], mag: ['v'], fluid: ['v', 'c', 'par', 'iw', 'hd', 'nl', 'in'], rel: ['v', 'view', 'e'], proto: ['v', 's', 'k', 'b', 'c', 'w'] };
function ivSorted(o) { if (Array.isArray(o)) return o.map(ivSorted); if (o && typeof o === 'object') { const r = {}; for (const k of Object.keys(o).sort()) if (o[k] !== undefined) r[k] = ivSorted(o[k]); return r; } return o; }
function ivKey(it) {
  const f = ivField(it); if (!f) return ''; const d = ivCopy(it[f]); for (const k of IV_LOOKS[f]) delete d[k];
  if (f === 'maker') for (const p of d.p || []) delete p.q; /* what a sensor was left at */ if (f === 'mag' && d.p) for (const k of ['cx', 'cy']) delete d.p[k]; if (f === 'solid' && d.test) for (const k of ['pt', 'j', 'run', 't']) delete d.test[k]; if (d.ax && f === 'solid') { delete d.ax.tick; }
  return ivHash(f + JSON.stringify(ivSorted(d)));
}
/* 53 bits, plenty for the versions of one thing */
function ivHash(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
/* long texts go to rows of their own, once: { d, B: { hash: text } } */
function ivPack(o) { const B = {}, go = (x) => { if (typeof x === 'string') { if (x.length <= IV_MAX.long) return x; const h = ivHash(x); B[h] = x; return { $iv: h }; } if (Array.isArray(x)) return x.map(go); if (x && typeof x === 'object') { const r = {}; for (const k of Object.keys(x)) r[k] = go(x[k]); return r; } return x; }; return { d: go(o), B }; }
/* the box again; null when a long text is not here (another device has not sent it yet) */
function ivUnpack(d, get) { let miss = false; const go = (x) => { if (Array.isArray(x)) return x.map(go); if (x && typeof x === 'object') { if (typeof x.$iv === 'string') { const s = get(x.$iv); if (typeof s !== 'string') { miss = true; return ''; } return s; } const r = {}; for (const k of Object.keys(x)) r[k] = go(x[k]); return r; } return x; }, o = go(d); return miss ? null : o; }

/* ---------- numbers ---------- */
/* in order, each with the number it is called by. Two devices that both kept "3" while apart get 3 and 4, the earlier first, on every device */
function ivOrder(L) { const V = L.filter((v) => v && v.d).slice().sort((a, b) => (a.no || 0) - (b.no || 0) || (a.at || 0) - (b.at || 0) || (a.id < b.id ? -1 : 1)); let n = 0; for (const v of V) { n = Math.max(v.no || 1, n + 1); v.lab = n; } return V; }
const ivNextNo = (V) => (V.length ? V[V.length - 1].lab : 0) + 1;
/* the one it was made from: the kept link, or the one before it */
function ivParent(V, v) { const i = V.indexOf(v), p = v.pa && V.find((x) => x.id === v.pa); return p && p !== v && p.lab < v.lab ? p : i > 0 ? V[i - 1] : null; }

/* ---------- what a box is made of, as names and values ----------
   [{ id, k: kind, n: name, v: [[key, label, value, unit]], z: a sign of everything else }], .code the program. X(part, name) gives a function or a
   table of the part that made the thing, so the names are the ones on its own strip */
const ivRd = (x) => (typeof x === 'number' && isFinite(x) ? (Math.abs(x) >= 1e4 ? +x.toPrecision(6) : Math.round(x * 1000) / 1000 || (x ? +x.toPrecision(3) : 0)) : x);
function ivFacts(it, X) {
  const f = ivField(it), L = []; L.code = ''; const add = (id, k, n, v, z, zl) => { L.push({ id, k, n, zl: zl || '', v: v.filter((x) => x && x[2] !== undefined && x[2] !== null && x[2] !== ''), z: z ? JSON.stringify(z) : '' }); };
  try {
    if (f === 'solid') {
      const d = X('solid', 'sgClean')(it.solid), K = X('solid', 'SGK'), nm = X('solid', 'sgName'), mats = X('solid', 'SMAT'), fin = X('solid', 'SO_FIN'), seen = {}; for (const q of d.parts) seen[nm(q)] = (seen[nm(q)] || 0) + 1; const no = {}, u = d.unit;
      for (const q of d.parts) {
        let n = nm(q); if (seen[n] > 1) { no[n] = (no[n] || 0) + 1; n += IV_NB + no[n]; } const S = K[q.k].s(q), get = X('solid', 'sgGet'), rest = ivCopy(q), v = S.map(([k, t]) => { delete rest[k]; return [k, t, ivRd(get(q, k)), k === 'n' ? '' : u]; }); const m = String(q.m || '').split('/');
        if (q.a != null && !S.some((x) => x[0] === 'a')) v.push(['a', 'หมุนรอบแกน', ivRd(q.a), '°']); if (q.t) v.push(['t', 'ผนังหนา', ivRd(q.t), u]);
        v.push(['m', 'วัสดุ', q.m ? ivMat(m[0], mats) : '', ''], ['f', 'ผิว', m[1] ? ivFin(m[1], fin) : '', ''], ['c', 'สี', q.c || '', ''], ['op', 'โปร่งใส', q.op ? 'ใช่' : '', ''], ['at', 'ตำแหน่ง', q.at.map(ivRd).join(', '), ''], ['rot', 'เอียง', q.rot.some(Boolean) ? q.rot.map(ivRd).join(', ') + '°' : '', '']);
        for (const k of ['id', 'k', 'm', 'c', 'op', 'at', 'rot', 'a', 't', 'n']) delete rest[k]; /* its size has changed the outline with it: that is one change, not two */ const z = {}; for (const k in rest) if (typeof rest[k] === 'object') z[k] = ivShape(rest[k]); add(q.id, q.k, n, v, z);
      }
      if (d.test) add('~test', '~', 'การทดสอบ', ivTestSet(d, X).map((x) => [x[0], x[0], x[1], '']).concat([['q', 'เรื่อง', (X('solid', 'SX_Q') || {})[d.test.q] || d.test.q, '']]));
    } else if (f === 'maker') {
      const d = X('maker', 'bvClean')(it.maker), nm = X('maker', 'bvPartName'), T = X('maker', 'bvTerms'), COL = { r: 'แดง', y: 'เหลือง', g: 'เขียว', b: 'น้ำเงิน', w: 'ขาว' };
      add('~b', '~', 'บอร์ด', [['b', 'รุ่นของบอร์ด', X('maker', 'BV_BOARDS')[d.b].n, '']]); for (const p of d.p) add(p.i, p.k, (nm(p.k) === p.n.replace(/\d+$/, '') ? '' : nm(p.k) + ' ') + p.n, T(p).map(([k, t]) => ['t.' + k, 'ขา' + IV_NB + t, p.t[k] || 'ยังไม่ต่อ', '']).concat([['c', 'สี', p.c ? COL[p.c] || p.c : '', '']])); L.code = d.code || '';
    } else if (f === 'mec') {
      const d = X('mech', 'mcClean')(it.mec), K = X('mech', 'MCK'), SET = X('mech', 'MC_SET'), kn = X('mech', 'mcKn'), get = X('mech', 'mcGet'), nm = (i) => { const p = d.p.find((q) => q.i === i); return p ? tr(K[p.k].th, K[p.k].en) + IV_NB + p.n : ''; };
      for (const p of d.p) add(p.i, p.k, nm(p.i), SET[p.k].map((k) => { const q = kn(p.k, k); return [k, tr(q[1], q[2]), ivRd(get(p, k)), q[3] || '']; }));
      add('~d', '~', tr('ตัวขับ', 'Driver'), [['w', tr('ความเร็ว', 'Speed'), ivRd(d.d.w), tr('รอบ/นาที', 'rpm')], ['T', tr('แรงบิด', 'Torque'), ivRd(d.d.T), 'N·m'], ['i', tr('ขับที่', 'Drives'), nm(d.d.i), ''], ['r', tr('หมุนกลับทาง', 'Turns the other way'), d.d.r ? tr('ใช่', 'yes') : tr('ไม่', 'no'), ''], ['j', tr('ขับด้วยบอร์ด', 'Driven by a board'), d.j ? tr('ใช่', 'yes') : tr('ไม่', 'no'), ''], ['e', tr('ประสิทธิภาพ', 'Efficiency'), d.e || '', '%']]);
      for (const b of d.b) add('b:' + [b.a, b.b].sort().join(), 'belt', (d.p.find((q) => q.i === b.a) || {}).k === 'spk' ? tr('โซ่', 'Chain') : tr('สายพาน', 'Belt'), [['x', tr('แบบ', 'Kind'), b.x ? tr('ไขว้', 'crossed') : tr('ตรง', 'open'), '']]);
    } else if (f === 'circ') {
      const d = X('circuit', 'ckClean')(it.circ), K = X('circuit', 'CKT'), num = X('circuit', 'ckNum'), LIM = X('circuit', 'CK_LIM'), cnt = {}, all = {}, W = []; for (const p of d.p) all[p.k] = (all[p.k] || 0) + 1;
      for (const p of d.p) { if (p.k === 'wire') { W.push(p.a.concat(p.b)); continue; } cnt[p.k] = (cnt[p.k] || 0) + 1; add(p.i, p.k, tr(K[p.k].th, K[p.k].en) + (p.n ? ' ' + p.n : all[p.k] > 1 ? IV_NB + cnt[p.k] : ''), [['v', tr('ค่า', 'Value'), LIM[p.k] ? (p.u ? '?' : num(p.v, K[p.k].u)) : '', ''], ['on', tr('สถานะ', 'State'), p.k === 'sw' ? (p.on ? tr('ปิดวงจร', 'closed') : tr('เปิดวงจร', 'open')) : '', ''], ['f', tr('ความถี่', 'Frequency'), p.f || '', 'Hz'], ['r', tr('ความต้านทานภายใน', 'Internal resistance'), p.r || '', 'Ω'], ['q', tr('ตำแหน่งปุ่มปรับ', 'Slider'), p.q != null ? Math.round(p.q * 100) : '', '%']]); }
      const N = ivNet(d.p); add('~w', '~', tr('การต่อวงจร', 'Wiring'), [], N, tr('ต่อสายใหม่', 'wired anew'));
    } else if (f === 'mag' || f === 'fluid') {
      const O = f === 'mag' ? X('magnet', 'mnOps') : X('fluid', 'flOps'), nm = O.name ? O.name(it) : f, v = O.things(it).map((q) => [q.k || q.id, q.name, typeof q.now === 'number' && !q.unit && (q.now === 0 || q.now === 1) && q.from === undefined ? (q.now ? 'เปิด' : 'ปิด') : ivRd(q.now), q.unit || '']);
      add('~', String(it[f].k || f), nm, v, f === 'fluid' ? { o: it.fluid.o, sc: it.fluid.sc, so: it.fluid.so, ou: it.fluid.ou } : null, 'สิ่งกีดขวางหรือทางไหลเปลี่ยน');
    } else if (f === 'rel') {
      const P = X('relief', 'rfOps').things(it), D = (it.rel && it.rel.ds) || {}, of = (L0, id) => (L0 || []).find((x) => x[0] === id), one = (id, n) => { const c = of(D.c, id), m = of(D.m, id), s = (D.s || []).filter((x) => x[0] === id), AX = { l: 'ยาว', w: 'สูงหรือกว้าง', t: 'หนา' }; return add(id, 'r', n, [['c', 'สี', c ? c[1] : '', ''], ['m', 'วัสดุ', m ? ivMat(m[1], X('solid', 'SMAT')) : '', '']].concat(s.map((x) => ['s' + x[1], AX[x[1]], ivRd(x[2]), 'เท่า']))); };
      one('all', 'ทั้งชิ้น'); for (const p of P) one(p.id, p.name); add('~p', '~', 'รูปที่ใช้ถอดแบบ', [], { a: it.rel.a, x: (it.rel.x || []).length, lm: it.rel.lm ? 1 : 0 }, 'ถอดแบบใหม่หรือเติมส่วน');
    } else if (f === 'proto') {
      const r = (it.proto && it.proto.r) || {}, T = Array.isArray(r.screens) ? r.screens : [], data = r.data && typeof r.data === 'object' ? r.data : {}; add('~', '~', 'โปรแกรม', [['t', 'ชื่อ', r.t || '', ''], ['color', 'สีหลัก', r.color || '', ''], ['look', 'หน้าตา', r.look || '', ''], ['size', 'ขนาดตัวอักษร', r.size || '', '']]);
      T.forEach((p, i) => add('p:' + (p.id || i), 'page', 'หน้า' + ' ' + ivWords(p.t || p.n || i + 1, 40).replace(/^หน้า\s*/, ''), [['n', 'จำนวนส่วน', (p.parts || []).length || '', '']], p, 'เนื้อหาเปลี่ยน')); for (const k of Object.keys(data)) add('d:' + k, 'data', 'ตาราง' + ' ' + ivWords(k, 30), [['c', 'จำนวนช่อง', (data[k].cols || []).length || '', ''], ['r', 'จำนวนแถว', (data[k].rows || []).length || '', '']], data[k], 'ข้อมูลเปลี่ยน');
    }
  } catch (e) { L.bad = 1; }
  return L;
}
const ivMat = (m, T) => { const q = T && Object.prototype.hasOwnProperty.call(T, m) ? T[m] : null; return q ? q.th || q.n || (Array.isArray(q) ? q[0] : '') || m : m; };
const ivFin = (m, T) => { const q = Array.isArray(T) ? T.find((x) => x[0] === m) : T && T[m]; return Array.isArray(q) ? (q[1] || m).split('|')[0].replace(/\(\?:[^)]*\)\??/g, '') : (q && (q.th || q.n)) || m; };
/* the outline without its scale, so a thing that was only made larger is not "another shape" as well */
function ivShape(o) { const s = JSON.stringify(o), P = (s.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g) || []).map(Number); let m = 0; for (const x of P) m = Math.max(m, Math.abs(x)); if (!m) return s.replace(/[\d.]+/g, '#'); let i = 0; return ivHash(s.replace(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g, () => String(Math.round(P[i++] / m * 200)))); }
/* which ends stand together: the same whatever way the wires are drawn */
function ivNet(P) { const key = (q) => Math.round(q[0]) + ',' + Math.round(q[1]), up = {}, find = (k) => { if (up[k] === undefined) up[k] = k; while (up[k] !== k) k = up[k]; return k; }; for (const p of P) if (p.k === 'wire') up[find(key(p.a))] = find(key(p.b)); const G = {}; for (const p of P) if (p.k !== 'wire') for (const e of p.k === 'gnd' ? ['a'] : ['a', 'b', 'c']) if (p[e]) { const k = find(key(p[e])); (G[k] = G[k] || []).push(p.i + e); } return Object.values(G).filter((g) => g.length > 1).map((g) => g.sort().join()).sort(); }
/* what was set for a test: [[label, value]] */
function ivTestSet(d, X) {
  const t = d.test, out = [], n = (v) => ivRd(v), F = (k) => { try { return X('solid', k); } catch (e) { return null; } }, fl = () => { try { return F('mtFlu')(F('sxFl')(t)).th; } catch (e) { return t.fl || ''; } }; if (!t) return out;
  const call = (k, alt) => { try { return n(F(k)(t)); } catch (e) { return alt; } };
  if (t.q === 'el') out.push(['ความต่างศักย์', call('sxV', t.V) + IV_NB + 'V']); if (t.q === 'ht') out.push(['ด้านแรก', call('sxT1', t.T1) + IV_NB + '°C'], [t.air ? 'อากาศ' : 'อีกด้าน', call('sxT2', t.T2) + IV_NB + '°C']);
  if (t.q === 'dw') out.push(['ของไหล', fl()], ['ระดับหรือความดันต่าง', String(call('sxDp', t.dp))]); if (t.q === 'bu') out.push(['ลอยใน', fl()]); if (t.q === 'fl') out.push(['ของไหล', fl()], ['ความเร็ว', call('sxU0', t.U) + IV_NB + 'm/s']);
  if (t.q === 'ld') out.push(['วางน้ำหนัก', t.F ? n(t.F) + IV_NB + 'kg' : 'ค่าเริ่มต้น'], ['การรองรับ', /^arm/.test(t.how || '') ? 'ยึดปลายเดียว' : 'รองรับสองปลาย']); if (t.cmp) out.push(['เทียบกับ', ivMat(t.cmp.m, F('SMAT'))]); return out;
}

/* ---------- what changed from one to the other ---------- */
const ivEq = (a, b) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)));
/* [{ t: 'new' | 'gone' | 'set' | 'shape' | 'code', id, n: name, l: label, k: key, a, b, u }] A, B from ivFacts */
function ivDiff(A, B) {
  const out = [], of = (L, p) => L.find((q) => q.id === p.id && q.k === p.k);
  for (const q of B) if (!of(A, q)) out.push(q.id === '~test' ? { t: 'test', id: q.id, n: q.n, b: (q.v.find((x) => x[0] === 'q') || [])[2] || '' } : { t: 'new', id: q.id, n: q.n, v: q.v.filter((x) => typeof x[2] === 'number' && x[0] !== 'n').slice(0, 3) });
  for (const p of A) { const q = of(B, p); if (!q) { if (p.id !== '~test') out.push({ t: 'gone', id: p.id, n: p.n }); continue; }
    let moved = null; const L0 = out.length; for (const y of q.v) { const x = p.v.find((z) => z[0] === y[0]); if (x && ivEq(x[2], y[2])) continue; const c = { t: 'set', id: q.id, n: q.n, k: y[0], l: y[1], a: x ? x[2] : null, b: y[2], u: y[3] || (x && x[3]) || '' }; if (y[0] === 'at' || y[0] === 'rot') { moved = moved || c; if (y[0] === 'rot') out.push(c); } else out.push(c); }
    for (const x of p.v) if (!q.v.some((y) => y[0] === x[0])) out.push({ t: 'set', id: q.id, n: q.n, k: x[0], l: x[1], a: x[2], b: null, u: x[3] });
    if (p.z !== q.z) out.push({ t: 'shape', id: q.id, n: q.n, l: q.zl }); if (moved && moved.k === 'at') out.push(Object.assign(moved, { small: out.length > L0 ? 1 : 0 })); }
  /* another test altogether: its own settings say nothing beside those of the other */
  if (out.some((c) => c.id === '~test' && c.k === 'q')) { const keep = out.filter((c) => c.id !== '~test' || c.k === 'q'); out.length = 0; out.push(...keep); }
  /* everything only shifted because one thing below it grew: said once, last */
  const mv = out.filter((c) => c.k === 'at'); if (mv.length > 2 && mv.length === B.filter((q) => q.v.some((x) => x[0] === 'at')).length) { const keep = out.filter((c) => c.k !== 'at'); keep.push({ t: 'moved', id: '~', n: '' }); out.length = 0; out.push(...keep); }
  if ((A.code || '') !== (B.code || '')) { const R = ivCode(A.code || '', B.code || ''); out.push({ t: 'code', id: '~code', n: '', rows: R, plus: R.filter((r) => r[0] === '+').length, minus: R.filter((r) => r[0] === '-').length }); }
  return out;
}
/* lines of a program: [sign ' ' '+' '-', text], the longest part they share kept in order */
function ivCode(a, b) {
  const L = (s) => (s === '' ? [] : s.split('\n')), A = L(a), B = L(b); let i = 0, e = 0; while (i < A.length && i < B.length && A[i] === B[i]) i++; while (e < A.length - i && e < B.length - i && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const P = A.slice(i, A.length - e), Q = B.slice(i, B.length - e), n = P.length, m = Q.length, mid = []; if (n * m > 4e5) { for (const x of P) mid.push(['-', x]); for (const x of Q) mid.push(['+', x]); }
  else { const T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let r = n - 1; r >= 0; r--) for (let c = m - 1; c >= 0; c--) T[r][c] = P[r] === Q[c] ? T[r + 1][c + 1] + 1 : Math.max(T[r + 1][c], T[r][c + 1]); let r = 0, c = 0; while (r < n || c < m) { if (r < n && c < m && P[r] === Q[c]) { mid.push([' ', P[r]]); r++; c++; } else if (r < n && (c >= m || T[r + 1][c] >= T[r][c + 1])) mid.push(['-', P[r++]]); else mid.push(['+', Q[c++]]); } }
  return A.slice(0, i).map((x) => [' ', x]).concat(mid, A.slice(A.length - e).map((x) => [' ', x]));
}
/* a program for showing: the changed lines with one line round them, null where lines are left out */
function ivCodeShort(R) { const out = []; let gap = false; R.forEach((r, i) => { const near = [i - 1, i, i + 1].some((j) => R[j] && R[j][0] !== ' '); if (near) { if (gap && out.length) out.push(null); gap = false; out.push(r); } else gap = true; }); return out; }
/* a colour by name, near enough to be known in a list */
const IV_COL = [['ดำ', 'black', 20, 20, 24], ['ขาว', 'white', 250, 250, 250], ['เทา', 'grey', 150, 155, 162], ['แดง', 'red', 214, 48, 44], ['ส้ม', 'orange', 240, 138, 40], ['เหลือง', 'yellow', 246, 208, 70], ['เขียว', 'green', 60, 160, 84], ['ฟ้า', 'light blue', 130, 195, 235], ['น้ำเงิน', 'blue', 46, 84, 190], ['ม่วง', 'purple', 130, 80, 180], ['ชมพู', 'pink', 244, 160, 190], ['น้ำตาล', 'brown', 134, 88, 52], ['ครีม', 'cream', 240, 226, 196]];
const ivCol = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); let b = IV_COL[0], d = 1e9; for (const x of IV_COL) { const e = (c[0] - x[2]) ** 2 * 0.3 + (c[1] - x[3]) ** 2 * 0.59 + (c[2] - x[4]) ** 2 * 0.2; if (e < d) { d = e; b = x; } } return tr(b[0], b[1]); };
const ivVal = (v, u) => { if (v == null || v === '') return tr('ไม่มี', 'none'); if (/^#[0-9a-f]{6}$/i.test(v)) return ivCol(v); const s = typeof v === 'number' ? (Math.abs(v) >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 3 }) : String(v)).replace('-', '−') : String(v); return s + (u ? (u === '°' || u === '%' ? '' : IV_NB) + u : ''); };
/* one change in words, for the report and for what is said */
function ivSay(c) {
  const n = c.n; if (c.t === 'new') return tr('เพิ่ม ', 'Added ') + n; if (c.t === 'gone') return tr('เอา ', 'Removed ') + n + tr(' ออก', ''); if (c.t === 'shape') return n + ' ' + (c.l || tr('เปลี่ยนรูปร่าง', 'has another shape')); if (c.t === 'moved') return tr('จัดตำแหน่งใหม่', 'Arranged anew'); if (c.t === 'test') return tr('เพิ่มการทดสอบ ', 'Added a test: ') + c.b;
  if (c.t === 'code') return tr('โปรแกรม เพิ่ม ', 'Program: ') + c.plus + tr(' บรรทัด ลบ ', ' lines added, ') + c.minus + tr(' บรรทัด', ' removed'); if (c.k === 'at') return n + ' ' + tr('ย้ายที่', 'was moved');
  return n + ' ' + c.l + ' ' + ivVal(c.a, typeof c.a === 'number' && c.b != null ? '' : c.u) + ' ' + tr('เป็น', 'to') + ' ' + ivVal(c.b, c.u);
}
/* values of the tests, simulated and real, of versions side by side: [{ q, l, c: [{ sim, real }] }] */
const ivLab = (s) => String(s || '').toLowerCase().replace(/[\s\u00a0]+/g, '');
function ivTable(V, trials) {
  const R = [], row = (q, l) => { let r = R.find((x) => x.q === q && ivLab(x.l) === ivLab(l)); if (!r) { r = { q, l, c: V.map(() => ({ sim: '', real: [] })) }; R.push(r); } return r; };
  V.forEach((v, i) => { for (const s of v.sim || []) for (const [l, x] of s.out || []) row(s.q, l).c[i].sim = x; });
  V.forEach((v, i) => { for (const t of trials.filter((x) => x.vid === v.id).sort((a, b) => (a.at || 0) - (b.at || 0))) { const w = ivWords(t.x, 60) + (t.u ? IV_NB + ivWords(t.u, 24) : ''), l = t.n || tr('ผลทดลอง', 'Trial'), same = R.find((r) => ivLab(r.l) === ivLab(l)); (same || row('', l)).c[i].real.push(w); } }); return R;
}

/* ---------- the words said about versions ----------
   -> { do: 'keep', why } | { do: 'show' } | { do: 'count' } | { do: 'cmp', a, b } | { do: 'back', n } | { do: 'fork', n } | { do: 'real', n, l, x, u } |
      { do: 'why', n, why } | { do: 'report' } | null. A number n is a version, 'last', 'prev' (the one before the last) or 'now' (as it is on the page).
   Read whole or not at all: words that are left over make it talk, which goes on to the companion as before */
const IV_NUM = { หนึ่ง: 1, แรก: 1, สอง: 2, สาม: 3, สี่: 4, ห้า: 5, หก: 6, เจ็ด: 7, แปด: 8, เก้า: 9, สิบ: 10, one: 1, first: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const IV_V = '(?:รุ่น|เวอร์ชั่?น|เวอชั่?น|versions?|ver\\.?)', IV_NW = Object.keys(IV_NUM).filter((k) => /[ก-๙]/.test(k)).join('|'), IV_NE = Object.keys(IV_NUM).filter((k) => /[a-z]/.test(k)).join('|');
/* a version that is named: number, first, last, the one before, the one now */
const IV_ONE = '(?:(?:ของ|จาก|the ?)?' + IV_V + ' ?(?:ที่|หมายเลข|เบอร์|number|no\\.?)? ?(?:\\d{1,3}|' + IV_NW + '|' + IV_NE + ')|(?:the ?)?first ?version|' + IV_V + ' ?(?:ล่าสุด|สุดท้าย)|(?:the ?)?(?:last|latest) ?version|' + IV_V + ' ?(?:ก่อนหน้านี้|ก่อนหน้า|ก่อน|ที่แล้ว|เดิม|เก่า)|(?:the ?)?(?:previous|earlier|old) ?version|' + IV_V + ' ?(?:นี้|ตอนนี้|ปัจจุบัน)|(?:this|the current) ?version)';
function ivWhich(t) {
  const s = String(t || ''); let m; if (!s) return ''; if ((m = /(\d{1,3})/.exec(s))) return +m[1]; if (/ล่าสุด|สุดท้าย|last|latest/.test(s)) return 'last'; if (/ก่อน|ที่แล้ว|เดิม|เก่า|previous|earlier|old/.test(s)) return 'prev'; if (/นี้|ปัจจุบัน|this|current|now/.test(s)) return 'now';
  m = new RegExp('(' + IV_NW + '|\\b(?:' + IV_NE + ')\\b)').exec(s.replace(new RegExp(IV_V), ' ')); return m ? IV_NUM[m[1]] : '';
}
const IV_TAIL = /(?:\s*(?:ให้หน่อย|ให้ที|ให้ด้วย|หน่อยได้ไหม|หน่อย|ด้วยนะ|ด้วย|ที|นะครับ|นะคะ|นะ|ครับ|คับ|ค่ะ|คะ|จ้า|จ้ะ|สิ|ซิ|เลย|ได้ไหม|ได้มั้ย|please|for me|now))+$/;
/* the same without ที, which also ends นาที and วินาที */
const IV_END = /(?:\s*(?:ให้หน่อย|ให้ด้วย|หน่อย|ด้วยนะ|นะครับ|นะคะ|นะ|ครับ|คับ|ค่ะ|คะ|จ้า|จ้ะ|please))+$/;
const IV_WHYW = '(?:เพราะว่า|เพราะ|เนื่องจาก|เหตุผลคือ|เหตุที่แก้คือ|เหตุคือ|because|since(?! (?:version|the (?:first|last|previous)))|reason:?)';
/* asked, supposed, told about something else: never an order */
const IV_ASKS = /ไหม(?!้)|มั้ย|หรือเปล่า|หรือยัง|ทำไม|เท่าไ|เท่าใด|ยังไงดี|อย่างไรดี|ดีกว่า|ถ้า|หาก|น่าจะ|ควร|อย่า|ไม่ต้อง|\?|\b(?:should|why|if|how much|which is better|don't|do not)\b/;
function ivRead(text) {
  let t = String(text == null ? '' : text).replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d)).replace(/[“”"]/g, '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').replace(/ํา/g, 'ำ').trim(); if (!t || t.length > 260) return null; let low = t.toLowerCase(), m;
  low = low.replace(/^(?:ช่วย|ขอให้|ขอ(?!ง)|รบกวน|โอเค|งั้น|อยาก|please |can you |could you |let's )+\s*/, ''); t = t.slice(t.length - low.length); const R = (s) => new RegExp('^' + s + '$');
  /* kept, with the reason as it was said. The reason may ask or suppose: only the order before it is looked at */
  const w = new RegExp('\\s*' + IV_WHYW + '\\s*(.+)$').exec(low), why = w ? ivWords(t.slice(w.index + w[0].length - w[1].length), IV_MAX.why).replace(IV_END, '') : '', cut = low.slice(0, w ? w.index : undefined), polite = /(?:ได้ไหม|ได้มั้ย|หน่อย)\s*(?:ครับ|คับ|ค่ะ|คะ)?$/.test(cut), head = cut.replace(IV_TAIL, '').trim();
  const asks = IV_ASKS.test(polite ? head : cut), K = '(?:เก็บ|บันทึก|เซฟ|จด|save|keep|record|store)', THIS = '(?:แบบ|ชิ้นงาน|ชิ้น|งาน|อัน|ตัว|วงจร|กลไก|บอร์ด|โปรแกรม|the design|design|it|this)?(?:นี้|ตอนนี้|ปัจจุบัน)?';
  if (!asks && (R(K + ' ?(?:' + THIS + ' ?)?(?:ไว้)? ?(?:เป็น|ไว้เป็น|as|as a|as the|the|a)? ?(?:new )?' + IV_V + '(?: ?(?:ที่ ?)?(?:\\d{1,3}|' + IV_NW + '))? ?(?:ใหม่|ล่าสุด|นี้|ตอนนี้|ปัจจุบัน|ของชิ้นนี้|ของแบบนี้)? ?(?:ไว้ก่อน|ไว้|เอาไว้|of this|of it)?').test(head) || R(K + ' ?(?:this|the current|a new|another) ?version(?: of (?:this|it))?').test(head) || R('(?:ทำ|เพิ่ม|ตั้ง|สร้าง)เป็น ?' + IV_V + ' ?(?:ใหม่)(?:ไว้)?').test(head)) && !new RegExp(IV_V + ' ?(?:พี่|น้อง|ปู่)').test(head)) return { do: 'keep', why };
  /* the reason of a version that is kept already */
  if (w && !asks && (m = R('(' + IV_ONE + ') ?(?:ที่)?(?:แก้|เปลี่ยน|ปรับ|ทำ|was made|was changed|changed)(?:ใหม่|แบบ)?').exec(head))) return { do: 'why', n: ivWhich(m[1]), why };
  if ((m = R('(?:ใส่|เพิ่ม|จด|เขียน|set |add )?(?:เหตุที่แก้|เหตุผลที่แก้|เหตุผลของการแก้|the reason)(?: ?(?:ของ|for|of)? ?(' + IV_ONE + '))? ?(?:คือ|ว่า|is|:) ?(.+)').exec(low))) return { do: 'why', n: ivWhich(m[1]) || 'last', why: ivWords(t.slice(t.length - m[2].length), IV_MAX.why) };
  /* measured for real: "ทดลองจริงได้ 3.2 เมตร", "รุ่นที่ 2 ลองจริงได้ระยะ 3 เมตร" */
  m = R('(?:(' + IV_ONE + ') ?)?(?:ผล(?:การ)?)?(?:ทดลอง|ทดสอบ|ลอง|วัด|เทส|ของ)(?:ใช้|ทำ|ปล่อย|บิน|วิ่ง|ค่า|ดู|กับของ)*จริง(?! ?ๆ)(?:แล้ว|มา|มาแล้ว)?(?: ?(' + IV_ONE + '))? ?(?:ได้ว่า|ได้ผล|ผลคือ|พบว่า|ออกมา|เป็น|ได้|คือ|:)? ?(.*)').exec(low) || R('(?:in )?(?:the |a )?(?:real|actual) (?:test|trial|measurement)s?(?: of (' + IV_ONE + '))?(?: (' + IV_ONE + '))?(?: ?(?:gave|showed|got|is|was|it went|it held|it reached|:|,))? ?(.*)').exec(low) || R('(?:i |we )?(?:really )?measured (?:(' + IV_ONE + ') )?()(?:at )?(.*)').exec(low);
  if (m && !IV_ASKS.test(low)) { const r = ivReal(t.slice(t.length - m[3].length)); if (r) return Object.assign({ do: 'real', n: ivWhich(m[1] || m[2]) || 'last' }, r); return null; }
  low = polite ? head : cut.trim().replace(IV_TAIL, '').trim(); if (w) return null;
  /* two beside each other */
  if ((m = R('(?:(?:เปรียบ)?เทียบ|ดูความต่าง(?:ของ|ระหว่าง)?|compare|diff) ?(' + IV_ONE + ') ?(?:กับ|และ|แล้วก็|with|and|to|against) ?((?:' + IV_ONE + ')|\\d{1,3}|(?:แบบ|ชิ้น|อัน)?(?:ตอนนี้|ปัจจุบัน|นี้)|(?:how )?(?:it is|this is)? ?now|this(?: one)?)').exec(low))) return ivTwo(ivWhich(m[1]), ivWhich(m[2]));
  if ((m = R('(?:(?:เปรียบ)?เทียบ(?:แบบนี้|ชิ้นนี้|ตอนนี้)?|compare(?: this| it)?) ?(?:กับ|with|to) ?(' + IV_ONE + ')').exec(low))) return ivTwo(ivWhich(m[1]), 'now');
  if ((m = R('(?:(' + IV_ONE + ')|แบบนี้|ชิ้นนี้|ตอนนี้)? ?(?:ต่าง|เปลี่ยน|แตกต่าง|differ(?:s|ent)?|changed?)(?:ไป)? ?(?:จาก|กับ|from|since) ?(' + IV_ONE + ') ?(?:ยังไงบ้าง|ยังไง|อย่างไรบ้าง|อย่างไร|ตรงไหนบ้าง|ตรงไหน|อะไรบ้าง|อะไร)?').exec(low)) || (m = R('(?:แก้|เปลี่ยน)อะไรไป(?:บ้าง)?(?:แล้ว)? ?()(?:จาก|นับจาก|ตั้งแต่) ?(' + IV_ONE + ')(?:บ้าง)?').exec(low)) || (m = R('what (?:has )?changed ()(?:since|from) (' + IV_ONE + ')').exec(low))) return ivTwo(ivWhich(m[2]), m[1] ? ivWhich(m[1]) : 'now');
  if (IV_ASKS.test(low)) return null;
  /* one taken back */
  if ((m = R('(?:ย้อน|กลับ|ถอย|เปลี่ยน|go back|get back|revert|return|roll back)(?:กลับ)?(?:ไป|มา)?(?:ใช้|เป็น|ที่|เอา)*(?: to)? ?(' + IV_ONE + ')(?:ใหม่|แทน)?').exec(low)) || (m = R('(?:เอา|นำ|คืน|เรียก|ใช้|bring back|restore|use) ?(' + IV_ONE + ') ?(?:กลับมา(?:ใช้)?|คืนมา|คืน|แทน(?:แบบนี้|อันนี้)?|again)').exec(low)) || (m = R('(?:คืน|กู้|กู้คืน|restore|bring back) ?(' + IV_ONE + ')').exec(low))) { const n = ivWhich(m[1]); return n && n !== 'now' ? { do: 'back', n } : null; }
  /* another thing from one */
  if ((m = R('(?:แยก|แตก|ก็อป|คัดลอก|branch|fork|copy)(?: from| off)? ?(' + IV_ONE + ') ?(?:ออก)?(?:มา)? ?(?:เป็น|ไปเป็น|ทำเป็น|as|into)? ?(?:ชิ้นใหม่|แบบใหม่|งานใหม่|อีกชิ้น|อีกแบบ|a new (?:one|thing|design))?').exec(low)) || (m = R('(?:ทำ|สร้าง|เริ่ม|แตก|แยก|start|make)(?: a)? ?(?:ชิ้นใหม่|แบบใหม่|งานใหม่|อีกชิ้น|อีกแบบ|new (?:one|thing|design)) ?(?:ต่อ)?(?:จาก|from) ?(' + IV_ONE + ')').exec(low))) return ivWhich(m[1]) ? { do: 'fork', n: ivWhich(m[1]) } : null;
  /* the log, how many, the report */
  const LOG = '(?:บันทึก(?:การ|งาน)?ประดิษฐ์|บันทึก' + IV_V + '|สมุดบันทึกการประดิษฐ์|(?:the |my )?inventi?on log|(?:the )?version log)', OF = '(?: ?(?:ของ)?(?:ชิ้นนี้|แบบนี้|งานนี้|อันนี้|ชิ้นงานนี้|of this(?: thing)?))?';
  if (R('(?:มี|เก็บไว้|ทำมา|ตอนนี้มี|how many)(?:แล้ว)? ?(?:ทั้งหมด)?(?:กี่ ?)?' + IV_V + '(?:แล้ว)?(?: are there| do i have)?').test(low) && /กี่|how many/.test(low)) return { do: 'count' };
  if (R('(?:ดู|เปิด|แสดง|ขอดู|โชว์|show|open|see|list)(?: me)? ?(?:' + LOG + '|(?:all )?(?:the )?(?:รายการ|ประวัติ)?' + IV_V + ' ?(?:ทั้งหมด|ทุกรุ่น|ก่อนๆ|ก่อน ๆ|ต่างๆ|ต่าง ๆ|ที่เก็บไว้|ที่ผ่านมา)?|ทุก' + IV_V + '|(?:all )?(?:the |its )?(?:earlier |kept |old )?versions)' + OF).test(low) && !new RegExp(IV_V + ' ?(?:พี่|น้อง)').test(low) && !R('(?:ดู|เปิด|แสดง|โชว์|ขอดู) ?' + IV_V).test(low)) return { do: 'show' };
  if (R('(?:ทำ|สร้าง|จัด|เขียน|ออก|ส่งออก|make|create|export|write)(?: me)?(?: a| the| my)? ?(?:เป็น)? ?(?:รายงาน|เล่มรายงาน|เล่มโครงงาน|เล่ม|หน้ารายงาน|report|pages?) ?(?:ของ|จาก|เรื่อง|of|from)? ?(?:การประดิษฐ์|งานประดิษฐ์|ทุก' + IV_V + '|' + IV_V + 'ทั้งหมด|' + LOG + '|(?:the |all )?(?:the )?(?:versions|invention))' + OF).test(low) || R('(?:ทำ|เอา|ส่งออก|export|turn) ?' + LOG + OF + ' ?(?:เป็น|ออกมาเป็น|ลง|into|as|to)? ?(?:รายงาน|หน้า(?:ใน)?สมุด|หน้ารายงาน|เล่ม|ไฟล์|a report|pages|a file)?').test(low) || R('(?:make |write )?(?:an |the |my )?invention report').test(low)) return { do: 'report' };
  return null;
}
const ivTwo = (a, b) => (a && b && a !== b ? { do: 'cmp', a, b } : null);
/* "ระยะ 3.2 เมตร", "3.2 เมตร", "รับน้ำหนักได้ 2 กิโลกรัม", "it held 2 kg" -> { l, x, u }; words without a number only when they say what happened */
function ivReal(s) {
  s = String(s || '').replace(/^(?:ได้|คือ|ว่า|:|=)\s*/, '').replace(IV_END, '').trim(); const m = /^(.{0,40}?)\s*(?:(?:ได้|คือ|เท่ากับ|เป็น|อยู่ที่|ราว|ประมาณ|=|:|of|was|is|about)\s*)*([-−]?\d+(?:[.,]\d+)?(?:\s?(?:x|×)\s?10\^?[-−]?\d+)?)\s*([^\d]{0,24})$/i.exec(s); if (!m) return null;
  const l = ivWords(m[1], 40).replace(/(?:ได้|คือ|เท่ากับ|เป็น|=|:)+$/, '').trim(), u = ivWords(m[3], 24).replace(IV_END, '').replace(/[.,]$/, '').trim(); if (/^(?:คน|ครั้งแล้ว|วันแล้ว|โมง|ทุ่ม)/.test(u) || /(?:เมื่อ|ตอน|ราคา)/.test(l)) return null; if (!l && !u) return null; return { l, x: m[2].replace('−', '-').replace(/(\d),(\d{3})\b/, '$1$2'), u };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { ivField, ivStrip, ivKey, ivHash, ivPack, ivUnpack, ivOrder, ivNextNo, ivParent, ivFacts, ivDiff, ivCode, ivCodeShort, ivSay, ivVal, ivTable, ivRead, ivReal, IV_MAX };

/* ---------- the log of an invention: its sheet, its rows, its report (task 1.4-ญ step 3, part and switch "invlog") ----------
   Owner, 28 Dec 2026: "บันทึกการประดิษฐ์: ทุกรุ่นของแบบพร้อมวันที่ เหตุที่แก้ ผลทดสอบ เทียบและย้อนรุ่นได้". For a pupil with a project folder
   and for somebody who makes things. What a version is and what changed is app/invcore.js; here is what touches the page and the store.
   Kept only when somebody says so (the word รุ่น on the strip of the thing, or told to the companion). Offered at most once for one state
   of a thing, one quiet line, after a drawing or a file was made of it (IV.made). Nothing goes to participants, lectures or the AI.
   Every write is a row of its own through S.store; setItems is called once for one act with all boxes of the page */
const IVS = { log: null, it: null, V: [], T: [], H: null, open: '', cmp: null, pic: new Map(), q: [], busy: 0, now: '', form: '', offer: new Set(), io: null, say: '' };
const ivEl = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
/* Thai parts only at its spaces: every run of words in a span that does not break when it is short */
const ivTxt = (t, c, s) => { if (UI_LANG !== 'th') return ivEl(t, c, s); const e = ivEl(t, c); String(s).split(' ').forEach((w, i) => { if (i) e.append(' '); if (w.length > 34) e.append(w); else e.append(ivEl('span', 'nw', w)); }); return e; };
/* what somebody wrote is never translated */
const ivOwn = (e) => { e.dataset.notr = '1'; return e; };
/* for what is written on the page, which the translator of the app never touches */
const ivT = (s) => (UI_LANG === 'th' ? String(s) : i18nText(String(s)) || String(s));
const ivBtn1 = (x, f, c, id) => { const b = ivEl('button', 'btn' + (c ? ' ' + c : ''), x); b.type = 'button'; if (id) b.dataset.iv = id; b.onclick = f; return b; };
const ivIn = (part) => { if (MODEV[part]) return Promise.resolve(); return need(part).catch(() => {}); };
const ivX = (part, name) => MODEV[part]('typeof ' + name + '==="undefined"?undefined:' + name);
const IV_PART = { solid: 'solid', rel: 'relief', maker: 'maker', mec: 'mech', circ: 'circuit', mag: 'magnet', fluid: 'fluid', proto: 'proto' };
/* the part that made it, and the materials of a lifted piece */
async function ivPart(f) { if (f === 'rel') await ivIn('solid'); if (IV_PART[f] && f !== 'proto') await ivIn(IV_PART[f]); return f === 'proto' || !!MODEV[IV_PART[f]]; }
const ivMine = (it) => !!it && !!ivField(it) && !it.isBg && !zoHid(it) && !(it.by === 'teacher' && isStudentSide()) && !(it.solid && it.solid.ax && !(it.solid.parts || []).length);
const ivThings = () => ((S.page && S.page.items) || []).filter(ivMine);
const ivRows = async (p) => { try { return (S.store.look ? S.store.look(p) : await S.store.list(p)) || []; } catch (e) { return []; } };
const ivWhen = (t) => { try { return new Date(t).toLocaleString(typeof LOC === 'string' ? LOC : 'th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/ (?=\d{2}:|น)/g, IV_NB); } catch (e) { return new Date(t).toISOString().slice(0, 16); } };
const ivCalls = (it) => { const a = it && it.alt ? String(it.alt).split(/[:,.]/)[0].trim() : ''; const f = ivField(it), d = it[f]; return ivWords((f === 'maker' && d.t) || (f === 'mec' && d.t) || (f === 'solid' && d.dwg && d.dwg.n) || (f === 'proto' && d.r && d.r.t) || (f === 'rel' && d.n) || a || (f === 'fluid' && 'การไหลของของไหล'), 60) || tr('ชิ้นงาน', 'Made thing'); };

/* ---------- which log belongs to a box ---------- */
/* { log } its own; { of: log } it is a copy of a thing that has one (its own begins when it is kept); {} none */
async function ivFind(it) {
  const L = await ivRows('invs'), own = L.find((l) => l.box === it.id); if (own) return { log: own }; const l = it.iv && L.find((x) => x.id === it.iv); if (!l) return {};
  const pg = l.pid === S.pid ? S.page : await Promise.resolve(S.store.get('pages/' + l.pid)).catch(() => null); if (pg && (pg.items || []).some((x) => x.id === l.box)) return { of: l };
  /* cut from one page and put on another: the log goes along */
  await S.store.update('invs/' + l.id, { box: it.id, pid: S.pid, nid: S.nid }); return { log: Object.assign(l, { box: it.id, pid: S.pid, nid: S.nid }) };
}
async function ivLoad(id) { const l = await S.store.get('invs/' + id); if (!l) return null; return { log: l, V: ivOrder(await ivRows('invs/' + id + '/v')), T: await ivRows('invs/' + id + '/t') }; }
/* the box as it was in a version, or null while a piece of it has not come from the other device */
async function ivBoxOf(log, v) { const B = {}; if (/"\$iv"/.test(JSON.stringify(v.d))) for (const r of await ivRows('invs/' + log.id + '/b')) B[r.id] = r.s; return ivUnpack(v.d, (h) => B[h]); }
/* the field on the box, without a step of undo: it is no change of the thing */
function ivTie(it, id) {
  if (it.iv === id || pageLock() || !S.page || !findItem(it.id)) return; const items = S.page.items.map((x) => (x.id === it.id ? Object.assign({}, x, { iv: id }) : x)); S.page = Object.assign({}, S.page, { items }); savePage();
  const d = itemElOf(it.id), y = findItem(it.id); if (d && d._sig) d._sig = JSON.stringify(Object.assign({}, y, { x: 0, y: 0, w: 0 })); /* the box is not built again for it */
}

/* ---------- what the app worked out for it, as it stood ---------- [{ q: test, set: [[l, v]], out: [[l, v]] }] */
const IV_SYM = { M: 'โมเมนต์ดัดสูงสุด', σ: 'ความเค้นสูงสุด', δ: 'แอ่นตัว', R: 'ความต้านทาน', Rth: 'ความต้านทานความร้อน', I: 'กระแส', Q: 'ความร้อนไหล', FB: 'แรงลอยตัว', Re: 'Re', Fcr: 'น้ำหนักที่เริ่มโก่ง', Pcr: 'น้ำหนักที่เริ่มโก่ง' };
function ivSims(it) {
  const f = ivField(it), out = [], live = (m, k) => { try { return ivX(m, k).get(it.id); } catch (e) { return null; } };
  try {
    if (f === 'solid' && it.solid.test && flagOn('mattest')) {
      const d = ivX('solid', 'sgClean')(it.solid), box = document.createElement('div'); ivX('solid', 'sxTell')(box, { f: d, sxinf: 0, id: it.id }, 0); const R = [];
      for (const row of box.children) { if (row.classList.contains('sxa')) continue; const F = row.querySelector(':scope > .sxf'), T = [...row.children].filter((e) => !e.classList.contains('sxf')).map((e) => e.textContent); if (row.textContent.indexOf('กำลัง') === 0 || /กำลังเริ่มไหล/.test(row.textContent)) continue;
        if (F) { const s = F.textContent, sy = s.split('=')[0].replace(/[\s\u00a0]/g, ''), v = s.slice(s.lastIndexOf('=') + 1).replace(/^[\s\u00a0]+/, ''); R.push([IV_SYM[sy] || sy, v]); } else for (const t of T) { const m = /^(.*?)[\s\u00a0]+(≈?[\s\u00a0]*[-−]?[\d.,]+(?:[\s\u00a0]×[\s\u00a0]10\S+)?[\s\u00a0]?.*)$/.exec(t); if (m && m[1].length < 40) R.push([m[1], m[2]]); else if (/^(?:รับได้|เกินกำลังของวัสดุ|แทบไม่|และทรงตัวได้|แต่ตั้งแบบนี้)/.test(t)) R.push([tr('สรุป', 'Verdict'), t.replace(/^(?:และ|แต่)/, '')]); } }
      if (R.length) out.push({ q: ivX('solid', 'SX_Q')[d.test.q], set: ivTestSet(d, ivX), out: R.slice(0, 10) });
    } else if (f === 'mec') {
      const M = ivX('mech', 'mcClean')(it.mec), S0 = ivX('mech', 'mcSolve')(M), q = ivX('mech', 'mcAt')(S0, 0), bad = S0.bad.find((b) => b.stop), num = ivX('mech', 'mcNum'), rpm = ivX('mech', 'mcRpm')(), R = []; if (bad) R.push([tr('ติดขัด', 'Jammed'), ivX('mech', 'mcWhy')(S0, bad).join(' ')]);
      else for (const p of M.p) { if (p.i === M.d.i) continue; const t = q && ivX('mech', 'mcTell')(S0, p.i, q); if (!t) continue; if (t.line) { R.push([p.n + ' ' + tr('แรง', 'force'), num(t.F) + IV_NB + 'N']); continue; } if (ivX('mech', 'mcEven')(S0, p.i) && isFinite(t.T)) R.push([p.n + ' ' + tr('ความเร็ว', 'speed'), num(Math.abs(t.w)) + IV_NB + rpm], [p.n + ' ' + tr('แรงบิด', 'torque'), num(t.T) + IV_NB + 'N·m']); }
      if (R.length) out.push({ q: tr('การทำงาน', 'Working'), set: [], out: R.slice(0, 12) });
    } else if (f === 'circ') {
      const C = ivX('circuit', 'ckClean')(it.circ), s = ivX('circuit', 'ckSim')(C.p); ivX('circuit', 'ckStep')(s, 0.05); const t = ivX('circuit', 'ckTotal')(s), n = ivX('circuit', 'ckNum'), R = []; if (s.short) R.push([tr('ลัดวงจร', 'Short circuit'), tr('กระแสสูงมาก', 'a very large current')]); else if (t) { if (t.v) R.push([tr('แรงดันแหล่งจ่าย', 'Source'), n(Math.abs(t.v), 'V')]); R.push([tr('กระแสรวม', 'Total current'), n(Math.abs(t.i), 'A')], [tr('กำลังรวม', 'Total power'), n(Math.abs(t.p), 'W')]); if (t.R > 0 && isFinite(t.R)) R.push([tr('ความต้านทานรวม', 'Total resistance'), n(t.R, 'Ω')]); }
      if (R.length) out.push({ q: tr('การทำงาน', 'Working'), set: [], out: R });
    } else if (f === 'fluid') {
      const r = live('fluid', 'FLR'), R = r && r.ro ? [...r.ro.querySelectorAll('span')].map((s) => [s.querySelector('i'), s.querySelector('b')]).filter((x) => x[0] && x[1] && /\d/.test(x[1].textContent)).map((x) => [x[0].textContent, x[1].textContent]) : []; if (R.length) out.push({ q: 'ของไหล', set: [], out: R.slice(0, 8) });
    }
  } catch (e) { /* a version without results is still a version */ }
  for (const s of out) { s.q = ivWords(s.q, 40); for (const k of ['set', 'out']) s[k] = s[k].map((x) => [ivWords(x[0], 60), ivWords(x[1], 120)]); } return out;
}

/* ---------- a picture, drawn from the data ---------- */
/* on light paper whatever the page is: the page is lent a white sheet while the part draws (it all happens in one go) */
function ivStill(b) {
  const f = ivField(b); if (f === 'rel') return { asset: b.asset, ar: b.ar || 1 }; if (f === 'proto') return { svg: b.svg, ar: b.ar || 0.7 }; const keep = S.page, o = ivCopy(b); let r = null; S.page = Object.assign({}, keep, { paper: 'blank', bg: 'white', color: undefined });
  try {
    if (f === 'solid') r = ivX('solid', 'slItem')(o.solid, Math.min(640, o.w || 400)); else if (f === 'mec') r = ivX('mech', 'mcItem')(ivX('mech', 'mcClean')(o.mec)); else if (f === 'circ') r = ivX('circuit', 'ckBoxOf')(null, null, ivX('circuit', 'ckClean')(o.circ)); else if (f === 'maker') { const s = ivX('maker', 'bvStill')(ivX('maker', 'bvClean')(o.maker), false); r = { svg: s.svg, ar: s.b[3] / s.b[2] }; }
    else if (f === 'mag') { ivX('magnet', 'mnRe')(o); r = o; } else if (f === 'fluid') { o.id = 'iv'; r = { svg: FLU.still(o), ar: o.ar || 0.6 }; }
  } catch (e) { r = null; } finally { S.page = keep; }
  return r && r.svg ? { svg: r.svg, ar: r.ar || o.ar || 0.75, d: r } : null;
}
/* the same picture without the empty room round it, for a small card and for the report */
function ivShow(b) {
  if (b.solid && b.solid.test) { b = ivCopy(b); delete b.solid.test; } /* the thing itself: what the test gave is in the table */ const p = ivStill(b); if (!p || !p.svg) return p; const d = ivEl('div'); d.style.cssText = 'position:fixed;left:-9000px;top:0;width:800px;opacity:0;pointer-events:none'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = cleanSvg(p.svg) || ''; document.body.append(d);
  try { const s = d.querySelector('svg'), V = s.viewBox.baseVal, q = s.getBBox(); if (b.maker) { const t = ivX('maker', 'BV_TOP') - 4, w = ivX('maker', 'BV_SW') + 20; q.x = 0; q.y = t; q.width = w; q.height = V.height - t; } /* the board, large; its program is told line by line */ let x0 = Math.max(V.x, q.x), y0 = Math.max(V.y, q.y), x1 = Math.min(V.x + V.width, q.x + q.width), y1 = Math.min(V.y + V.height, q.y + q.height); if (x1 - x0 < 5 || y1 - y0 < 1) return p; const m = b.maker ? 0 : 0.05 * Math.max(x1 - x0, y1 - y0); x0 -= m; y0 -= m; x1 += m; y1 += m; const h = Math.max(y1 - y0, 0.3 * (x1 - x0)); y0 -= (h - (y1 - y0)) / 2; const vb = [x0, y0, x1 - x0, h].map((v) => Math.round(v * 100) / 100).join(' '); return { svg: p.svg.replace(/(<svg\b[^>]*?\bviewBox=")[^"]*"/, '$1' + vb + '"').replace(/^(<svg\b[^>]*?) width="[^"]*"/, '$1').replace(/^(<svg\b[^>]*?) height="[^"]*"/, '$1'), ar: Math.round(h / (x1 - x0) * 1e4) / 1e4 }; } catch (e) { return p; } finally { d.remove(); }
}
/* only what the picture is meant to show: a card wider than it would show what lies beside */
function ivFit(host, p) { host.innerHTML = cleanSvg(p.svg) || ''; const s = host.querySelector('svg'); if (!s) return; s.removeAttribute('width'); s.removeAttribute('height'); s.setAttribute('aria-hidden', 'true'); s.style.aspectRatio = '1 / ' + p.ar; const f = () => { const w = host.clientWidth - 12, h = host.clientHeight - 12; if (w < 1) return; if (w * p.ar > h) { s.style.width = 'auto'; s.style.height = '100%'; } else { s.style.width = '100%'; s.style.height = 'auto'; } }; if (host.isConnected) f(); else requestAnimationFrame(f); }
/* pictures one at a time, only those in sight, never under a writing hand */
function ivPic(host, log, v) {
  const key = log.id + '/' + v.id, put = (p) => { host.textContent = ''; if (!p) { host.appendChild(ivEl('small', '', tr('ไม่มีภาพ', 'No picture'))); return; } if (p.asset) { const im = ivEl('img'); im.alt = ''; host.appendChild(im); setAssetSrc(im, p.asset); } else { ivFit(host, p); } };
  if (IVS.pic.has(key)) { put(IVS.pic.get(key)); return; } const job = async () => { if (!host.isConnected) return; if (!IVS.pic.has(key)) { const b = await ivBoxOf(log, v), p = b && (await ivPart(ivField(b))) ? ivShow(b) : null; IVS.pic.set(key, p); while (IVS.pic.size > 80) IVS.pic.delete(IVS.pic.keys().next().value); } put(IVS.pic.get(key)); };
  if (!window.IntersectionObserver) { IVS.q.push(job); ivWork(); return; } if (!IVS.io) IVS.io = new IntersectionObserver((L) => { for (const x of L) if (x.isIntersecting && x.target._iv) { IVS.q.push(x.target._iv); x.target._iv = null; IVS.io.unobserve(x.target); ivWork(); } }, { rootMargin: '200px' }); host._iv = job; IVS.io.observe(host);
}
async function ivWork() { if (IVS.busy) return; IVS.busy = 1; try { while (IVS.q.length) { while (S.penDown > 0 || P.size) await new Promise((r) => setTimeout(r, 200)); try { await IVS.q.shift()(); } catch (e) { /* the next one */ } await new Promise((r) => setTimeout(r, 0)); } } finally { IVS.busy = 0; } }

/* ---------- a version is kept ---------- */
/* -> { v, log, first } kept; { same: v, log } it stands on one already; { no: why } */
async function ivKeep(it, o) {
  o = o || {}; const f = ivField(it); if (!ivMine(it)) return { no: tr('ชิ้นนี้เก็บรุ่นไม่ได้', 'No versions can be kept of this') }; await ivPart(f); it = findItem(it.id) || it;
  const F = await ivFind(it); let log = F.log, V = [], T = []; const key = ivKey(it); if (log) { const q = await ivLoad(log.id); V = q.V; T = q.T; const s = V.slice().reverse().find((v) => v.key === key); if (s) { if (o.why && !s.why) await S.store.update('invs/' + log.id + '/v/' + s.id, { why: o.why }); if (log.cur !== s.id) await S.store.update('invs/' + log.id, { cur: s.id }); return { same: s, log, set: !!(o.why && !s.why) }; } }
  if (V.length >= IV_MAX.n) return { no: tr('เก็บครบ ' + IV_MAX.n + ' รุ่นแล้ว ลบรุ่นที่ไม่ใช้ก่อน', 'There are ' + IV_MAX.n + ' versions already. Delete some first') };
  const P = ivPack(ivStrip(it)), size = JSON.stringify(P.d).length, more = Object.keys(P.B).reduce((n, h) => n + P.B[h].length, 0); if (size > IV_MAX.row || V.reduce((n, v) => n + (v.size || 0), 0) + size + more > IV_MAX.all) return { no: tr('แบบนี้ใหญ่เกินกว่าจะเก็บเป็นรุ่นได้', 'This is too large to be kept as a version') };
  const t = now(), first = !log, id = 'v' + uid(), lid = log ? log.id : 'g' + uid(); if (first) { log = { v: 1, nid: S.nid, pid: S.pid, box: it.id, f, t: '', prob: '', at: t }; if (F.of) { const q = await ivLoad(F.of.id), s = q && q.V.length ? q.V[q.V.length - 1] : null; log.from = { l: F.of.id, n: s ? s.lab : 1 }; } if (o.from) log.from = o.from; await S.store.set('invs/' + lid, log); log.id = lid; }
  const B = {}; for (const r of await ivRows('invs/' + lid + '/b')) B[r.id] = 1; for (const h of Object.keys(P.B)) if (!B[h]) await S.store.set('invs/' + lid + '/b/' + h, { s: P.B[h], at: now() });
  const v = { v: 1, no: ivNextNo(V), at: t, dev: DEV, why: ivWords(o.why, IV_MAX.why), pa: log.cur || '', key, d: P.d, size: size + more, sim: ivSims(it) }; if (o.auto) v.auto = o.auto; await S.store.set('invs/' + lid + '/v/' + id, v); await S.store.update('invs/' + lid, { cur: id }); log.cur = id; ivTie(it, lid); uz('iv:keep');
  const q = await ivLoad(lid); return { v: q.V.find((x) => x.id === id), log: q.log, first, T };
}
/* a version by the word that was used for it */
function ivNth(V, n) { if (!V.length) return null; if (n === 'last' || n === 'now') return V[V.length - 1]; if (n === 'prev') return V[V.length - 2] || null; return V.find((v) => v.lab === n) || null; }
/* taken back: what stands there now is kept first, then one step of undo */
async function ivBack(it, log, v) {
  if (pageLock()) return { no: tr('หน้านี้ล็อกเป็นบันทึกถาวร แก้ไม่ได้', 'This page is a locked record') }; if (zoPin(it) || it.lock) return { no: tr('ชิ้นนี้ล็อกอยู่ แก้ไม่ได้', 'This is locked') };
  const b = await ivBoxOf(log, v); if (!b || !(await ivPart(ivField(b)))) return { no: tr('ข้อมูลของรุ่นนี้ยังมาไม่ครบ ต่ออินเทอร์เน็ตแล้วลองอีกครั้ง', 'Not all of this version is here yet. Go online and try again') }; it = findItem(it.id); if (!it) return { no: tr('ชิ้นงานไม่อยู่บนหน้านี้แล้ว', 'The thing is not on this page any more') };
  if (ivKey(it) === v.key) return { same: 1 }; const k = await ivKeep(it, { auto: 'back' }); if (k.no) return k; it = findItem(it.id); const p = ivStill(b), nx = Object.assign({}, b, { id: it.id, x: it.x, y: it.y, by: it.by, iv: log.id }); for (const q of ['zhide', 'zlock', 'zk', 'np', 'g']) if (it[q] !== undefined) nx[q] = it[q]; if (p && p.svg) { nx.svg = p.svg; nx.ar = p.ar; }
  const before = clone(S.page.items || []); setItems(before.map((x) => (x.id === it.id ? nx : x)), before); await S.store.update('invs/' + log.id, { cur: v.id }); uz('iv:back'); return { ok: 1, kept: k.v || null };
}
/* another thing from a version, beside the first, with a log of its own that says where it came from */
async function ivFork(log, v, put) {
  if (pageLock()) return { no: tr('หน้านี้ล็อกเป็นบันทึกถาวร แก้ไม่ได้', 'This page is a locked record') }; const b = await ivBoxOf(log, v); if (!b || !(await ivPart(ivField(b)))) return { no: tr('ข้อมูลของรุ่นนี้ยังมาไม่ครบ ต่ออินเทอร์เน็ตแล้วลองอีกครั้ง', 'Not all of this version is here yet. Go online and try again') };
  if (!b.proto && !(b.solid && b.solid.mark) && !planSimOk({})) return { no: '' }; const p = ivStill(b), id = 'i' + uid(), w = b.w || 400, h = w * ((p && p.ar) || b.ar || 0.8), src = findItem(log.box), ps = src ? picSpot([src.x, src.y, src.x + (src.w || 400), src.y + (src.w || 400) * (src.ar || 0.8)], w, h) : null, at = ps ? ps.at : viewSpot(w, h), nx = Object.assign({}, b, { id, x: Math.round(at[0]), y: Math.round(at[1]) }); if (p && p.svg) { nx.svg = p.svg; nx.ar = p.ar; } if (ps && ps.w) nx.w = Math.round(ps.w);
  addItem(nx); const it = findItem(id); if (!it) return { no: tr('วางไม่ได้', 'It could not be put') }; if (put) { await S.store.update('invs/' + log.id, { box: id, pid: S.pid, nid: S.nid, cur: v.id }); ivTie(it, log.id); return { ok: 1, it }; }
  const k = await ivKeep(it, { from: { l: log.id, n: v.lab }, why: tr('แยกมาจากรุ่นที่ ', 'Branched from version ') + v.lab }); uz('iv:fork'); return { ok: 1, it, k };
}
async function ivReally(log, v, r) { const id = 'r' + uid(); await S.store.set('invs/' + log.id + '/t/' + id, { v: 1, vid: v.id, n: ivWords(r.l, 60), x: ivWords(r.x, 60), u: ivWords(r.u, 24), at: now() }); uz('iv:real'); return id; }
async function ivDrop(log, v) { for (const t of await ivRows('invs/' + log.id + '/t')) if (t.vid === v.id) await S.store.del('invs/' + log.id + '/t/' + t.id); await S.store.del('invs/' + log.id + '/v/' + v.id); if (log.cur === v.id) await S.store.update('invs/' + log.id, { cur: v.pa || '' }); }

/* ---------- the sheet ---------- */
function ivCss() {
  if ($('#ivCss')) return; const s = document.createElement('style'); s.id = 'ivCss'; const Q = '#ivSheet ';
  s.textContent = Q + '.panel{width:min(880px,calc(100 * var(--vw, 1vw) - 24px))}' + Q + '.nw{white-space:nowrap}' + Q + 'h2{min-width:0;overflow-wrap:anywhere}' + Q + '.ivsub{color:var(--muted);font-size:14px;margin:2px 0 0}'
    + Q + '.ivkeep{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0 4px;padding:12px;border-radius:14px;background:var(--surface-2)}' + Q + '.ivkeep input{flex:1 1 220px;min-width:0}' + Q + 'input,' + Q + 'textarea{font:inherit;font-size:16px;color:inherit;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:9px 12px;min-height:44px;box-sizing:border-box}' + Q + 'textarea{width:100%;min-height:84px;resize:vertical}' + Q + '.btn{min-height:44px}'
    + Q + '.ivtl{position:relative;margin:14px 0 0;padding:0;list-style:none}' + Q + '.ivv{position:relative;display:grid;grid-template-columns:34px 168px minmax(0,1fr);gap:0 14px;padding:0 0 22px}' + Q + '.ivv:before{content:"";position:absolute;left:16px;top:32px;bottom:-2px;width:2px;background:var(--line)}' + Q + '.ivv:last-child:before{display:none}'
    + Q + '.ivno{width:34px;height:34px;border-radius:50%;border:2px solid var(--line);background:var(--surface);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;box-sizing:border-box;z-index:1}' + Q + '.ivv.now .ivno{border-color:var(--accent);background:var(--accent);color:var(--accent-fg,#fff)}'
    + Q + '.ivpic{background:#fff;border:1px solid var(--line);border-radius:12px;height:126px;display:flex;align-items:center;justify-content:center;overflow:hidden;color:#5B6675;padding:6px;box-sizing:border-box}' + Q + '.ivpic svg,' + Q + '.ivpic img{width:100%;height:100%;object-fit:contain;display:block}'
    + Q + '.ivb{min-width:0}' + Q + '.ivh{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline}' + Q + '.ivh b{font-size:17px}' + Q + '.ivh time{color:var(--muted);font-size:14px}' + Q + '.ivtag{font-size:13px;color:var(--accent);font-weight:600}' + Q + '.ivwhy{margin:4px 0 0;font-size:16px;overflow-wrap:anywhere}'
    + Q + '.ivch{list-style:none;margin:6px 0 0;padding:0;font-size:15px;line-height:1.55}' + Q + '.ivch li{padding-left:18px;position:relative;overflow-wrap:anywhere}' + Q + '.ivch li:before{content:"";position:absolute;left:3px;top:.62em;width:6px;height:6px;border-radius:50%;background:var(--muted)}' + Q + '.ivch li.new:before,' + Q + '.ivch li.gone:before{content:"+";background:none;top:0;left:1px;width:auto;height:auto;color:var(--ok);font-weight:700}' + Q + '.ivch li.gone:before{content:"\\2212";color:var(--danger)}'
    + Q + '.ivch s{color:var(--muted)}' + Q + '.ivch b{font-weight:600}' + Q + '.ivsw{display:inline-block;width:14px;height:14px;border-radius:4px;border:1px solid var(--line);vertical-align:-2px;margin-right:4px}'
    + Q + '.ivlink{background:none;border:0;padding:6px 0;min-height:36px;font:inherit;font-size:15px;color:var(--accent);cursor:pointer;text-align:left}'
    + Q + 'table{border-collapse:collapse;width:100%;font-size:15px;margin:8px 0 0}' + Q + 'th,' + Q + 'td{text-align:left;vertical-align:top;padding:6px 10px 6px 0;border-top:1px solid var(--line);font-weight:400;overflow-wrap:anywhere}' + Q + 'thead th{border-top:0;color:var(--muted);font-size:13px;padding-bottom:3px}' + Q + '.ivreal{font-weight:600}' + Q + '.ivmk{font-size:12px;font-weight:600;border-radius:6px;padding:1px 6px;background:var(--ok-soft);color:var(--ok);margin-right:6px;white-space:nowrap}' + Q + '.ivmk.sim{background:var(--accent-soft);color:var(--accent)}'
    + Q + '.ivact{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0}' + Q + '.ivform{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1fr) auto;gap:8px;margin:10px 0 0;align-items:end}' + Q + '.ivform label{display:flex;flex-direction:column;gap:3px;font-size:13px;color:var(--muted);min-width:0}' + Q + '.ivform input{color:var(--fg);min-width:0;width:100%}'
    + Q + '.ivfoot{border-top:1px solid var(--line);margin-top:6px;padding-top:14px}' + Q + '.ivfoot label{display:block;font-size:14px;color:var(--muted);margin:0 0 10px}' + Q + '.ivfoot input,' + Q + '.ivfoot textarea{display:block;width:100%;margin-top:4px;color:var(--fg)}' + Q + '.ivsaid{margin:10px 0 0}'
    + Q + '.ivtwo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;margin-top:12px}' + Q + '.ivtwo .ivpic{height:260px}' + Q + '.ivtwo select{font:inherit;font-size:16px;min-height:44px;width:100%;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:inherit;padding:0 10px;margin-bottom:8px}' + Q + '.ivtwo .ivwhy{font-size:15px}'
    + Q + 'td.was{color:var(--muted)}' + Q + 'td.is{font-weight:600}' + Q + 'tr.new td.is{color:var(--ok)}' + Q + 'tr.gone td.was{color:var(--danger)}' + Q + 'h3{font-size:16px;margin:18px 0 0}'
    + Q + '.ivcode{font:14px/1.5 ui-monospace,Menlo,Consolas,monospace;border:1px solid var(--line);border-radius:12px;overflow:auto;margin-top:8px;padding:6px 0}' + Q + '.ivcode div{white-space:pre;padding:0 12px;min-width:max-content}' + Q + '.ivcode .p{background:var(--ok-soft);color:var(--ok)}' + Q + '.ivcode .m{background:var(--danger-soft);color:var(--danger)}' + Q + '.ivcode .g{color:var(--muted)}'
    + Q + '.ivlist{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-top:14px}' + Q + '.ivcard{display:flex;flex-direction:column;gap:6px;text-align:left;font:inherit;color:inherit;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px;cursor:pointer;min-width:0}' + Q + '.ivcard small{color:var(--muted);font-size:14px}' + Q + '.ivcard b{font-size:16px;overflow-wrap:anywhere}'
    + '.ivhist{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}'
    + '@media (max-width:640px){' + Q + '.ivv{grid-template-columns:34px minmax(0,1fr);gap:0 12px}' + Q + '.ivv .ivpic{grid-column:2;height:150px;margin:2px 0 8px}' + Q + '.ivv .ivb{grid-column:2}' + Q + '.ivtwo{gap:8px}' + Q + '.ivtwo .ivpic{height:150px}' + Q + '.ivform{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}' + Q + '.ivform label:first-child{grid-column:1/-1}' + Q + '.ivform .btn{grid-column:1/-1}}';
  document.head.appendChild(s);
}
function ivSheet() {
  let sh = $('#ivSheet'); if (sh) return sh; ivCss(); sh = ivEl('div', 'sheet'); sh.id = 'ivSheet'; sh.hidden = true; sh.innerHTML = '<div class="panel" role="dialog" aria-label="บันทึกการประดิษฐ์"><div class="histtop"><h2>บันทึกการประดิษฐ์</h2><button class="btn" id="bIvOff" type="button">ปิด</button></div><div id="ivBody"></div></div>';
  document.body.appendChild(sh); $('#bIvOff').onclick = () => { ivSaveHead(); sh.hidden = true; }; return sh;
}
const ivIsOpen = () => { const s = $('#ivSheet'); return !!s && !s.hidden; };
/* opened for a box, for a log, or for all of the notebook */
async function ivOpen1(id, logId) {
  const it = id ? findItem(id) : null; IVS.it = null; IVS.log = null; IVS.V = []; IVS.T = []; IVS.cmp = null; IVS.open = ''; IVS.form = ''; IVS.say = ''; IVS.report = 0; closeSheets(); if (it) { IVS.it = it.id; await ivPart(ivField(it)); const F = await ivFind(it); if (F.log) await ivTake(F.log.id); else IVS.of = F.of || null; } else if (logId) await ivTake(logId); const sh = ivSheet(); sh.hidden = false; ivDraw(); const p = sh.querySelector('.panel'); if (p) p.scrollTop = 0; uz('iv:open');
}
async function ivTake(id) { const q = await ivLoad(id); if (!q) { IVS.log = null; return; } IVS.log = q.log; IVS.V = q.V; IVS.T = q.T; if (q.V.length) await ivPart(q.log.f); IVS.F = new Map(); for (const v of q.V) { const b = await ivBoxOf(q.log, v); IVS.F.set(v.id, b ? ivFacts(b, ivX) : []); } }
async function ivAgain() { if (IVS.log) await ivTake(IVS.log.id); if (ivIsOpen()) ivDraw(); }
const ivHere = () => { const it = IVS.it && findItem(IVS.it); if (it) return it; const b = IVS.log && findItem(IVS.log.box); return b || null; };
/* a change as an element: what it was, struck through, and what it is */
function ivChange(c) {
  const li = ivEl('li', c.t === 'new' || c.t === 'test' ? 'new' : c.t === 'gone' ? 'gone' : ''), val = (v, u, tag) => { const e = ivEl(tag); if (/^#[0-9a-f]{6}$/i.test(v || '')) { const s = ivEl('i', 'ivsw'); s.style.background = v; e.append(s); } e.append(ivVal(v, u)); return e; };
  if (c.t !== 'set' || c.k === 'at') { li.append(ivTxt('span', '', c.t === 'new' ? c.n : c.t === 'gone' ? c.n : ivSay(c))); if (c.t === 'new' && c.v.length) li.append(' ', ivEl('span', 'ivsub', c.v.map((x) => x[1] + IV_NB + ivVal(x[2], x[3])).join('  '))); return li; }
  li.append(ivTxt('span', '', c.n + ' ' + c.l), ' ', val(c.a, c.b != null && typeof c.a === 'number' ? '' : c.u, 's'), ' ', val(c.b, c.u, 'b')); return li;
}
/* what is only shifted, and the settings of a test, after what was made different */
const ivBy = (a, b) => { const w = (c) => (c.small ? 1 : c.id === '~test' ? 0.5 : 0); return w(a) - w(b); };
const ivFactsOf = (v) => (IVS.F && IVS.F.get(v.id)) || [];
function ivDraw() {
  const body = $('#ivBody'); if (!body) return; const h2 = $('#ivSheet h2'), keepY = $('#ivSheet .panel').scrollTop; body.textContent = ''; if (!IVS.log && !IVS.it) { delete h2.dataset.notr; h2.textContent = 'บันทึกการประดิษฐ์'; ivDrawList(body); return; }
  const it = ivHere(), log = IVS.log, V = IVS.V; h2.textContent = ''; { /* a name breaks between its words only, never inside one */ const T = ivTxt('span', '', (log && log.t) || (it && ivCalls(it)) || (V.length && ivCalls(V[V.length - 1].d)) || 'ชิ้นงาน'), L = T.textContent.split(' '); T.textContent = ''; L.forEach((w, i) => { if (i) T.append(' '); T.append(w.length <= 22 ? ivTxt('span', 'nw', w) : w); }); h2.append(T); } if (log && log.t) ivOwn(h2); else delete h2.dataset.notr; if (IVS.report) { ivDrawReport(body); return; } if (IVS.cmp) { ivDrawTwo(body); return; }
  const sub = ivEl('p', 'ivsub'); if (log && log.from) sub.append(ivTxt('span', '', tr('แยกมาจากรุ่นที่ ' + log.from.n + ' ของอีกชิ้นหนึ่ง', 'Branched from version ' + log.from.n + ' of another thing'))); else if (!V.length) sub.append(ivTxt('span', '', IVS.of ? 'ชิ้นนี้ทำสำเนามา เก็บรุ่นแรกแล้วจะมีบันทึกของตัวเอง' : 'เก็บแบบตอนนี้ไว้เป็นรุ่น แล้วแก้ต่อได้เลย เทียบและย้อนกลับมาได้ทุกเมื่อ')); if (sub.childNodes.length) body.append(sub);
  /* keeping it, only for a thing that is on this page */
  const key = it ? ivKey(it) : '', at = it && V.slice().reverse().find((v) => v.key === key);
  if (it && !at) { const k = ivEl('div', 'ivkeep'), w = ivEl('input'); w.type = 'text'; w.maxLength = IV_MAX.why; w.placeholder = V.length ? 'แก้เพราะอะไร เว้นว่างได้' : 'จดไว้ว่ารุ่นนี้เป็นอย่างไร เว้นว่างได้'; w.setAttribute('aria-label', 'เหตุที่แก้'); w.id = 'ivWhy'; const go = ivBtn1('เก็บรุ่นนี้', async () => { if (go.disabled) return; go.disabled = true; const r = await ivKeep(it, { why: w.value }).catch(() => ({ no: 'เก็บไม่สำเร็จ ลองอีกครั้ง' })); if (r.no) { go.disabled = false; ivTold(r.no); return; } IVS.log = r.log; IVS.say = ''; await ivAgain(); }, 'solid', 'keep'); w.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) go.click(); }; k.append(w, go); body.append(k); }
  if (it && !at && V.length) { const P0 = V.find((v) => log && v.id === log.cur) || V[V.length - 1], D = ivDiff(ivFactsOf(P0), ivFacts(it, ivX)); if (D.length) { body.append(ivTxt('p', 'ivsub', tr('แก้แล้วจากรุ่นที่ ' + P0.lab, 'Changed since version ' + P0.lab))); body.append(ivChanges(D, 'now')); } }
  if (IVS.say) body.append(ivTxt('div', 'note ivsaid', IVS.say)); if (!V.length) { return; }
  const ol = ivEl('ol', 'ivtl'); for (const v of V.slice().reverse()) ol.append(ivRow(v, at === v, it)); body.append(ol); body.append(ivFoot(it)); $('#ivSheet .panel').scrollTop = keepY;
}
function ivTold(t) { IVS.say = t; ivDraw(); }
function ivChanges(D, id) { const all = IVS['all' + id], ul = ivEl('ul', 'ivch'), box = ivEl('div'), S0 = D.slice().sort(ivBy); for (const c of all ? S0 : S0.slice(0, 5)) ul.append(ivChange(c)); box.append(ul); if (!all && D.length > 5) box.append(Object.assign(ivEl('button', 'ivlink', tr('อีก ' + (D.length - 5) + ' เรื่อง', (D.length - 5) + ' more')), { type: 'button', onclick: () => { IVS['all' + id] = 1; ivDraw(); } })); return box; }
/* results: what the app worked out and what was measured, each marked */
function ivResults(V, big) {
  let R = ivTable(V, IVS.T), more = 0; if (!R.length) return null; const k = 'r' + V[0].id; if (!big && !IVS[k] && R.length > 3) { more = R.length - 3; const real = R.filter((x) => x.c[0].real.length); R = R.filter((x) => real.includes(x) || real.length + R.filter((y) => !real.includes(y)).indexOf(x) < 3); more = ivTable(V, IVS.T).length - R.length; } const t = ivEl('table'), mk = (sim) => ivEl('span', 'ivmk' + (sim ? ' sim' : ''), sim ? 'จำลอง' : tr('จริง', 'Measured'));
  if (big) { const h = ivEl('thead'), r = ivEl('tr'); r.append(ivEl('th', '', 'ผลทดสอบ')); for (const v of V) r.append(ivEl('th', '', v.lab ? tr('รุ่นที่ ' + v.lab, 'Version ' + v.lab) : tr('แบบตอนนี้', 'As it is now'))); h.append(r); t.append(h); }
  const b = ivEl('tbody'); t.append(b); let q0 = null; for (const x of R) { const r = ivEl('tr'), n = ivEl('th'); n.append(ivTxt('span', '', x.l)); if (x.q && x.q !== q0 && !/^(?:การทำงาน|Working)$/.test(x.q)) n.append(ivEl('div', 'ivsub', x.q)); q0 = x.q; r.append(n); for (const c of x.c) { const d = ivEl('td'); if (c.sim) { const l = ivEl('div'); l.append(mk(1), ivTxt('span', '', c.sim)); d.append(l); } for (const z of c.real) { const l = ivEl('div', 'ivreal'); l.append(mk(0), ivOwn(ivTxt('span', '', z))); d.append(l); } if (!c.sim && !c.real.length) d.append('–'); r.append(d); } b.append(r); } if (!more) return t; const box = ivEl('div'); box.append(t, Object.assign(ivEl('button', 'ivlink', tr('อีก ' + more + ' ค่า', more + ' more')), { type: 'button', onclick: () => { IVS[k] = 1; ivDraw(); } })); return box;
}
function ivRow(v, now1, it) {
  const li = ivEl('li', 'ivv' + (now1 ? ' now' : '')), b = ivEl('div', 'ivb'), h = ivEl('div', 'ivh'), pic = ivEl('div', 'ivpic'), V = IVS.V, on = IVS.open === v.id, log = IVS.log; li.dataset.v = v.id; li.append(ivEl('div', 'ivno', String(v.lab)), pic, b); ivPic(pic, log, v);
  const tm = ivEl('time', '', ivWhen(v.at)); h.append(ivEl('b', '', tr('รุ่นที่ ' + v.lab, 'Version ' + v.lab)), tm); if (now1) h.append(ivEl('span', 'ivtag', 'แบบตอนนี้')); b.append(h); const say = v.why || (v.auto === 'back' ? 'เก็บให้เองก่อนย้อนกลับ' : ''); if (say) { const w = ivTxt('p', 'ivwhy', say); b.append(v.why ? ivOwn(w) : w); }
  const pa = ivParent(V, v), D = pa ? ivDiff(ivFactsOf(pa), ivFactsOf(v)) : []; if (pa && V.indexOf(pa) !== V.indexOf(v) - 1) b.append(ivTxt('p', 'ivsub', tr('แก้ต่อจากรุ่นที่ ' + pa.lab, 'Made from version ' + pa.lab))); if (D.length) b.append(ivChanges(D, v.id)); const R = ivResults([v]); if (R) b.append(R);
  if (!on) { b.append(Object.assign(ivEl('button', 'ivlink', 'ทำต่อกับรุ่นนี้'), { type: 'button', onclick: () => { IVS.open = v.id; IVS.form = ''; ivDraw(); } })); return li; }
  const a = ivEl('div', 'ivact'), done = async (p) => { const r = await p.catch(() => ({ no: 'ทำไม่สำเร็จ ลองอีกครั้ง' })); if (r.no) { ivTold(r.no); return null; } return r; }; b.append(a);
  if (V.length > 1 || (it && !now1)) a.append(ivBtn1('เทียบ', () => { const o = !now1 && it ? 'now' : (pa || V.find((x) => x !== v)).id; IVS.cmp = o === 'now' ? [v.id, 'now'] : [o, v.id]; ivDraw(); }, '', 'cmp'));
  if (it && !now1) a.append(ivBtn1('ย้อนกลับมาใช้รุ่นนี้', async () => { const r = await done(ivBack(it, log, v)); if (r) { IVS.say = r.kept && !r.same ? tr('ใช้รุ่นที่ ' + v.lab + ' แล้ว แบบก่อนย้อนเก็บเป็นรุ่นที่ ' + r.kept.lab, 'Version ' + v.lab + ' is back. What stood there is version ' + r.kept.lab) : tr('ใช้รุ่นที่ ' + v.lab + ' แล้ว', 'Version ' + v.lab + ' is back'); IVS.open = ''; await ivAgain(); } }, '', 'back'));
  if (!it) a.append(ivBtn1('วางลงหน้านี้', async () => { const r = await done(ivFork(log, v, true)); if (r && r.it) { IVS.it = r.it.id; await ivAgain(); } }, '', 'put')); else a.append(ivBtn1('แยกเป็นชิ้นใหม่', async () => { const r = await done(ivFork(log, v)); if (r && r.ok) { $('#ivSheet').hidden = true; } }, '', 'fork'));
  a.append(ivBtn1('เพิ่มผลทดลองจริง', () => { IVS.form = IVS.form === 'real' ? '' : 'real'; ivDraw(); const q = $('#ivRl'); if (q) q.focus({ preventScroll: true }); }, '', 'real'), ivBtn1('แก้เหตุที่จด', () => { IVS.form = IVS.form === 'why' ? '' : 'why'; ivDraw(); const q = $('#ivWy'); if (q) q.focus({ preventScroll: true }); }, '', 'why'));
  const del = ivBtn1('ลบรุ่นนี้', async () => { if (!del._sure) { del._sure = 1; del.textContent = 'แตะอีกครั้งเพื่อลบ'; setTimeout(() => { if (del.isConnected) { del._sure = 0; del.textContent = 'ลบรุ่นนี้'; } }, 4000); return; } await ivDrop(log, v); IVS.open = ''; await ivAgain(); }, '', 'del'); a.append(del);
  const inp = (n, id, ph, mode) => { const l = ivEl('label', '', n), i = ivEl('input'); i.type = 'text'; i.id = id; i.placeholder = ph || ''; if (mode) i.setAttribute('inputmode', mode); i.onkeydown = (e) => e.stopPropagation(); l.append(i); return [l, i]; };
  if (IVS.form === 'real') { const f = ivEl('div', 'ivform'), [a1, n] = inp('วัดอะไร', 'ivRl', 'เช่น ระยะทาง'), [a2, x] = inp('ได้เท่าไร', 'ivRx', '3.2'), [a3, u] = inp('หน่วย', 'ivRu', 'เมตร'); n.setAttribute('list', 'ivRn'); const dl = ivEl('datalist'); dl.id = 'ivRn'; for (const t of new Set(ivTable(V, IVS.T).map((r) => r.l))) { const o = ivEl('option'); o.value = t; dl.append(o); } const go = ivBtn1('เพิ่ม', async () => { if (!x.value.trim()) { x.focus(); return; } await ivReally(log, v, { l: n.value, x: x.value, u: u.value }); IVS.form = ''; await ivAgain(); }, 'solid', 'realgo'); for (const i of [n, x, u]) i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) go.click(); }); f.append(a1, a2, a3, go, dl); b.append(f); for (const t of IVS.T.filter((z) => z.vid === v.id)) b.append(Object.assign(ivEl('button', 'ivlink', tr('ลบผล ', 'Delete ') + (t.n ? t.n + ' ' : '') + t.x + (t.u ? IV_NB + t.u : '')), { type: 'button', onclick: async () => { await S.store.del('invs/' + log.id + '/t/' + t.id); await ivAgain(); }, style: 'display:block' })); }
  if (IVS.form === 'why') { const f = ivEl('div', 'ivact'), i = ivEl('input'); i.type = 'text'; i.id = 'ivWy'; i.value = v.why || ''; i.maxLength = IV_MAX.why; i.style.flex = '1 1 240px'; i.setAttribute('aria-label', 'เหตุที่แก้'); const go = ivBtn1('บันทึก', async () => { await S.store.update('invs/' + log.id + '/v/' + v.id, { why: ivWords(i.value, IV_MAX.why) }); IVS.form = ''; await ivAgain(); }, 'solid', 'whygo'); i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) go.click(); }; f.append(i, go); b.append(f); }
  return li;
}
/* the name and the problem, for the report; the way out */
function ivFoot(it) {
  const f = ivEl('div', 'ivfoot'), log = IVS.log, l1 = ivEl('label', '', tr('ชื่องาน', 'Name of the project')), t = ivEl('input'), l2 = ivEl('label', '', 'ปัญหาที่อยากแก้'), p = ivEl('textarea'); t.type = 'text'; t.id = 'ivT'; t.maxLength = 80; t.value = log.t || ''; t.placeholder = it ? ivCalls(it) : ''; p.id = 'ivP'; p.maxLength = IV_MAX.prob; p.value = log.prob || ''; p.placeholder = 'งานนี้ช่วยใคร แก้เรื่องอะไร ใส่ทีหลังได้'; for (const e of [t, p]) { e.onkeydown = (q) => q.stopPropagation(); e.onchange = () => ivSaveHead(); } l1.append(t); l2.append(p);
  const a = ivEl('div', 'ivact'); a.append(ivBtn1('ทำรายงาน', () => { ivSaveHead(); ivReport(); }, 'solid', 'report')); f.append(l1, l2, a); return f;
}
function ivSaveHead() { const t = $('#ivT'), p = $('#ivP'), log = IVS.log; if (!t || !p || !log) return; const a = ivWords(t.value, 80), b = String(p.value).replace(/[<>]/g, ' ').trim().slice(0, IV_MAX.prob); if (a === (log.t || '') && b === (log.prob || '')) return; log.t = a; log.prob = b; S.store.update('invs/' + log.id, { t: a, prob: b }).catch(onStoreError); const h = $('#ivSheet h2'); if (a && h) h.textContent = a; }
/* two beside each other */
function ivSide(id) { if (id === 'now') { const it = ivHere(); return it ? { id: 'now', lab: 0, at: 0, sim: ivSims(it), now: it, F: ivFacts(it, ivX) } : null; } const v = IVS.V.find((x) => x.id === id); return v ? Object.assign({}, v, { F: ivFactsOf(v) }) : null; }
function ivDrawTwo(body) {
  const L = IVS.cmp.map(ivSide), it = ivHere(); if (!L[0] || !L[1]) { IVS.cmp = null; ivDraw(); return; } body.append(Object.assign(ivEl('button', 'ivlink', 'กลับไปที่ทุกรุ่น'), { type: 'button', onclick: () => { IVS.cmp = null; ivDraw(); } })); const two = ivEl('div', 'ivtwo'); body.append(two);
  L.forEach((v, i) => { const c = ivEl('div'), s = ivEl('select'), pic = ivEl('div', 'ivpic'); s.setAttribute('aria-label', i ? 'รุ่นทางขวา' : 'รุ่นทางซ้าย'); const o = (id, t) => { const e = ivEl('option', '', t); e.value = id; s.append(e); }; for (const x of IVS.V) o(x.id, tr('รุ่นที่ ' + x.lab, 'Version ' + x.lab)); if (it) o('now', tr('แบบตอนนี้', 'As it is now')); s.value = v.id; s.onkeydown = (e) => e.stopPropagation(); s.onchange = () => { IVS.cmp[i] = s.value; ivDraw(); }; c.append(s, pic); if (v.now) { const p = ivShow(v.now); if (p && p.svg) { ivFit(pic, p); } else if (p) { const im = ivEl('img'); im.alt = ''; pic.append(im); setAssetSrc(im, p.asset); } } else { ivPic(pic, IVS.log, v); c.append(ivEl('p', 'ivsub', ivWhen(v.at))); if (v.why) c.append(ivOwn(ivTxt('p', 'ivwhy', v.why))); } two.append(c); });
  const D = ivDiff(L[0].F, L[1].F).sort(ivBy), code = D.find((c) => c.t === 'code'), name = (v) => (v.lab ? tr('รุ่นที่ ' + v.lab, 'Version ' + v.lab) : tr('แบบตอนนี้', 'As it is now')); body.append(ivEl('h3', '', 'ต่างกันตรงไหน'));
  if (!D.length) body.append(ivTxt('p', 'ivsub', L[0].id === L[1].id ? 'เลือกคนละรุ่นเพื่อเทียบ' : 'แบบเหมือนกัน')); else {
    const t = ivEl('table'), h = ivEl('thead'), r0 = ivEl('tr'); r0.append(ivEl('th', '', ''), ivEl('th', '', name(L[0])), ivEl('th', '', name(L[1]))); h.append(r0); t.append(h); const b = ivEl('tbody'); t.append(b); const cell = (v, u, cls) => { const e = ivEl('td', cls); if (/^#[0-9a-f]{6}$/i.test(v || '')) { const s = ivEl('i', 'ivsw'); s.style.background = v; e.append(s); } e.append(v == null || v === '' ? '–' : ivVal(v, u)); return e; };
    for (const c of D) { if (c.t === 'code') continue; const r = ivEl('tr', c.t === 'test' ? 'new' : c.t), n = ivEl('th'); n.append(ivTxt('span', '', c.t === 'set' ? c.n + ' ' + c.l : c.t === 'shape' || c.t === 'moved' ? ivSay(c) : c.n)); r.append(n); if (c.t === 'set') r.append(cell(c.a, c.u, 'was'), cell(c.b, c.u, 'is')); else if (c.t === 'new' || c.t === 'test') r.append(cell('', '', 'was'), cell(c.t === 'test' ? c.b : tr('มี', 'yes'), '', 'is')); else if (c.t === 'gone') r.append(cell(tr('มี', 'yes'), '', 'was'), cell('', '', 'is')); else r.append(cell('', '', 'was'), cell(tr('เปลี่ยน', 'changed'), '', 'is')); b.append(r); } if (b.children.length) body.append(t);
    if (code) { body.append(ivEl('h3', '', 'โปรแกรม')); const q = ivEl('div', 'ivcode'); for (const r of ivCodeShort(code.rows)) q.append(r ? ivEl('div', r[0] === '+' ? 'p' : r[0] === '-' ? 'm' : '', (r[0] === '-' ? '−' : r[0]) + ' ' + r[1]) : ivEl('div', 'g', '⋯')); body.append(q); }
  }
  const R = ivResults(L, true); if (R) { body.append(ivEl('h3', '', 'ผลทดสอบ')); body.append(R); body.append(ivTxt('p', 'ivsub', 'จำลอง คือค่าที่แอปคำนวณ จริง คือค่าที่วัดเอง')); }
}
/* every log of this notebook */
async function ivDrawList(body) {
  const L = (await ivRows('invs')).filter((l) => l.nid === S.nid).sort((a, b) => (b.at || 0) - (a.at || 0)), T = ivThings(), box = ivEl('div', 'ivlist'); if (!body.isConnected || IVS.log || IVS.it) return; body.textContent = ''; const free = T.filter((it) => !L.some((l) => l.box === it.id));
  if (!L.length) body.append(ivTxt('p', 'ivsub', free.length ? 'ยังไม่มีรุ่นที่เก็บไว้ เลือกชิ้นงานบนหน้านี้เพื่อเริ่ม' : 'ยังไม่มีรุ่นที่เก็บไว้ในสมุดนี้ แตะชิ้นงานบนหน้าแล้วเลือก รุ่น')); const pg = (S.nb && S.nb.pages) || [];
  for (const l of L) { const V = ivOrder(await ivRows('invs/' + l.id + '/v')); if (!V.length) continue; const v = V[V.length - 1], c = ivEl('button', 'ivcard'), pic = ivEl('div', 'ivpic'), at = pg.indexOf(l.pid); c.type = 'button'; const b = ivCopy(v.d); c.append(pic, ivTxt('b', '', l.t || ivCalls(b)), ivTxt('small', '', tr(V.length + IV_NB + 'รุ่น', V.length + (V.length === 1 ? ' version' : ' versions')) + ' ' + ivWhen(v.at) + (at >= 0 ? ' ' + tr('หน้า ' + (at + 1), 'page ' + (at + 1)).replace(' ', IV_NB) : ''))); c.onclick = () => ivOpen1(l.pid === S.pid && findItem(l.box) ? l.box : '', l.id); box.append(c); body.isConnected && ivPic(pic, l, v); }
  for (const it of free.slice(0, 12)) { const c = ivEl('button', 'ivcard'), pic = ivEl('div', 'ivpic'); c.type = 'button'; c.append(pic, ivTxt('b', '', ivCalls(it)), ivTxt('small', '', 'ยังไม่เคยเก็บรุ่น')); c.onclick = () => ivOpen1(it.id); if (it.asset && !it.svg) { const im = ivEl('img'); im.alt = ''; pic.append(im); setAssetSrc(im, it.asset); } box.append(c); if (it.svg) pic.innerHTML = cleanSvg(it.svg) || ''; const s = pic.querySelector('svg'); if (s) { s.removeAttribute('width'); s.removeAttribute('height'); } } body.append(box);
}
/* a line in "earlier versions of this page": the things of this page that have a log */
async function ivInHist(body, before) { const L = (await ivRows('invs')).filter((l) => l.pid === S.pid && findItem(l.box)); if (!L.length || !body.isConnected) return; const d = ivEl('div', 'ivhist'); d.append(ivEl('span', '', 'รุ่นของชิ้นงานในหน้านี้')); for (const l of L) { const b = ivEl('button', 'chip', l.t || ivCalls(findItem(l.box))); b.type = 'button'; b.onclick = () => { $('#histSheet').hidden = true; ivOpen1(l.box); }; d.append(b); } body.insertBefore(d, before); }

/* ---------- the report ---------- */
/* before the first one on this device: what publishing may cost. Said once, calmly */
const IV_WARN = ['ถ้าคิดจะยื่นขอสิทธิบัตร ควรยื่นก่อนเผยแพร่', 'การโพสต์ ส่งประกวด หรือนำเสนอต่อคนทั่วไปก่อนยื่น อาจกระทบสิทธิ์ขอสิทธิบัตร แต่ละประเทศมีกติกาไม่เหมือนกัน ถามครู มหาวิทยาลัย หรือกรมทรัพย์สินทางปัญญาก่อนได้', 'รายงานนี้ช่วยให้เห็นลำดับการทำงาน วันที่มาจากนาฬิกาของเครื่อง จึงไม่ใช่หลักฐานทางสิทธิบัตร'];
async function ivReport() { if (!store_ls.get('tp-iv-told')) { IVS.report = 1; ivDraw(); $('#ivSheet .panel').scrollTop = 0; return; } await ivMakeReport(); }
function ivDrawReport(body) { const n = ivEl('div', 'note ivsaid'); n.style.cssText = 'font-size:16px;line-height:1.6;padding:14px 16px'; IV_WARN.forEach((t, i) => { const p = ivTxt(i ? 'p' : 'b', '', t); if (i) p.style.margin = '8px 0 0'; n.append(p); }); const a = ivEl('div', 'ivact'); a.append(ivBtn1('เข้าใจแล้ว ทำรายงาน', () => { store_ls.set('tp-iv-told', '1'); IVS.report = 0; ivMakeReport(); }, 'solid', 'told'), ivBtn1('ยังไม่ทำ', () => { IVS.report = 0; ivDraw(); }, '', 'nottold')); body.append(n, a); }
const ivMd = (s) => String(s == null ? '' : s).replace(/[|*_`#$\\]/g, (c) => (c === '|' ? '/' : c === '$' ? '\\$' : c === '*' || c === '_' ? '\\' + c : '')).replace(/\n+/g, ' ');
/* blocks laid down pages: words, or a picture beside words */
async function ivPages(log, V, T) {
  const w0 = 1000, h0 = 1414, L = 70, w = w0 - 2 * L, low = h0 - 50, pages = []; let pg = null, y = 0; const open = () => { pg = { paper: 'blank', items: [], strokes: [] }; pages.push(pg); y = 60; }, text = async (md, o) => { o = o || {}; const fs = o.fs || 20, tw = o.w || w; return { md, fs, tw, h: await measureMd(md, tw, fs) }; }, put = (b, x, yy) => pg.items.push({ id: 'i' + uid(), by: DEV, type: 'text', x: Math.round(x), y: Math.round(yy), w: Math.round(b.tw), fs: b.fs, md: b.md }), flow = async (md, o) => { const b = await text(md, o); if (y + b.h > ((o && o.low) || low) && pg.items.length) open(); put(b, L, y); y += b.h + ((o && o.gap) || 16); }; open();
  const last = V[V.length - 1], b0 = await ivBoxOf(log, last), name = log.t || (b0 && ivT(ivCalls(b0))) || tr('ชิ้นงาน', 'Made thing'), by = store_ls.get('tp-sx-by') || '', F = new Map(), day = (t) => ivWhen(t).replace(/\u00a0/g, ' '); for (const v of V) { const b = await ivBoxOf(log, v); F.set(v.id, b ? ivFacts(b, ivX) : []); }
  await flow('## ' + ivMd(name), { fs: 28, gap: 4 }); const d0 = (t) => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' }); await flow(tr('บันทึกการประดิษฐ์', 'Invention log') + '\n' + tr(V.length + ' รุ่น', V.length + (V.length === 1 ? ' version' : ' versions')) + '  ' + ivMd(d0(V[0].at)) + (d0(V[0].at) !== d0(last.at) ? ' ' + tr('ถึง', 'to') + ' ' + ivMd(d0(last.at)) : '') + (by ? '\n' + tr('ผู้ประดิษฐ์ ', 'By ') + ivMd(by) : ''), { fs: 18, gap: 18 });
  if (log.prob) { await flow('## ' + tr('ปัญหาที่อยากแก้', 'The problem') + '\n' + log.prob.split(/\n+/).map(ivMd).join('\n\n'), { gap: 20 }); }
  /* the last one large, as what it has become */
  if (b0 && (await ivPart(ivField(b0)))) { const p = ivShow(b0); if (p) { const pw = Math.min(w, Math.max(320, Math.min(560, 380 / (p.ar || 1)))), ph = pw * p.ar; if (y + ph > low) open(); ivPut(pg, p, L + (w - pw) / 2, y, pw, name); y += ph + 20; } }
  const head = ['', '---'], tb = [[tr('รุ่น', 'Version'), tr('วันที่', 'Date'), tr('เหตุที่แก้', 'Reason')]].concat(V.map((v) => [String(v.lab), day(v.at), v.why || (v.auto ? tr('แบบก่อนย้อนกลับ', 'As it was before going back') : '')])); void head;
  const tab = (R) => R.map((r, i) => '| ' + r.map(ivMd).join(' | ') + ' |' + (i ? '' : '\n|' + r.map(() => '---').join('|') + '|')).join('\n'), many = async (R, title, n) => { for (let i = 1; i < R.length; i += n) await flow((i === 1 ? '## ' + title + '\n\n' : '') + tab([R[0]].concat(R.slice(i, i + n))), { fs: 18, gap: 20 }); };
  await many(tb, tr('ทุกรุ่น', 'All versions'), 16);
  const X1 = ivTable(V, T), Q1 = [...new Set(X1.map((r) => r.q || ''))].filter((q) => q && !/^(?:การทำงาน|Working)$/.test(q)); if (X1.length) for (let i = 0; i < V.length; i += 5) { const S1 = V.slice(i, i + 5), R = X1.map((r) => [ivT(r.l) + (r.q && Q1.length > 1 && Q1.includes(r.q) ? ' (' + ivT(r.q) + ')' : '')].concat(r.c.slice(i, i + 5).map((c) => [c.sim ? tr('จำลอง ', 'simulated ') + ivT(c.sim) : ''].concat(c.real.map((z) => tr('จริง ', 'measured ') + z)).filter(Boolean).join(', ') || '–'))).filter((r) => r.slice(1).some((c) => c !== '–')); if (R.length) await many([[Q1.length === 1 ? ivT(Q1[0]) : tr('ค่า', 'Value')].concat(S1.map((v) => tr('รุ่นที่ ' + v.lab, 'Version ' + v.lab)))].concat(R), tr('ผลทดสอบ', 'Results'), 12); }
  /* one after another, the picture beside the words */
  for (const v of V) {
    const pa = ivParent(V, v), D = pa ? ivDiff(F.get(pa.id), F.get(v.id)).sort(ivBy) : [], shown = D.slice(0, 12), md = '## ' + tr('รุ่นที่ ' + v.lab, 'Version ' + v.lab) + '\n' + ivMd(day(v.at)) + (v.why ? '\n\n**' + ivMd(v.why) + '**' : '') + (shown.length ? '\n\n' + (pa && V.indexOf(pa) !== V.indexOf(v) - 1 ? tr('แก้ต่อจากรุ่นที่ ' + pa.lab, 'Made from version ' + pa.lab) + '\n' : '') + shown.map((c) => '- ' + ivMd(ivT(ivSay(c)))).join('\n') : '') + (D.length > 12 ? '\n- ' + tr('และอีก ' + (D.length - 12) + ' เรื่อง', 'and ' + (D.length - 12) + ' more') : '');
    const pw = 270, t = await text(md, { w: w - pw - 24, fs: 18 }), b = await ivBoxOf(log, v), p = b && ivShow(b), ph = p ? Math.min(330, pw * p.ar) : 0, hh = Math.max(t.h, ph + 8); if (y + hh > low && pg.items.length) open(); if (p) { const k = Math.min(pw, ph / p.ar); ivPut(pg, p, L + (pw - k) / 2, y + 8, k, tr('รุ่นที่ ' + v.lab, 'Version ' + v.lab)); } put(t, L + pw + 24, y); y += hh + 26;
  }
  const code = (F.get(last.id) || {}).code; if (code) { const C = code.split('\n'); for (let i = 0; i < C.length; i += 44) await flow((i ? '' : '## ' + tr('โปรแกรมของรุ่นล่าสุด', 'Program of the last version') + '\n\n') + C.slice(i, i + 44).map((x) => x.replace(/^ +/, (s) => '\u00a0'.repeat(2 * s.length)).replace(/([*_`#$|\\])/g, '\\$1') || '\u00a0').join('\n'), { fs: 17 }); }
  await flow(tr('วันที่และเวลาในรายงานนี้มาจากนาฬิกาของเครื่องที่ใช้ จึงไม่ใช่หลักฐานทางสิทธิบัตร ค่าจำลองเป็นค่าโดยประมาณที่แอปคำนวณ ไม่ใช่การรับรองความแข็งแรงหรือความปลอดภัย', 'Dates and times come from the clock of the device that was used, so this is not proof for a patent. Simulated values are estimates worked out by the app, not a statement that the thing is strong or safe') , { fs: 16, low: h0 - 12 }); return pages;
}
function ivPut(pg, p, x, y, w, alt) { const o = { id: 'i' + uid(), by: DEV, x: Math.round(x), y: Math.round(y), w: Math.round(w), ar: Math.round(p.ar * 1e4) / 1e4, alt }; pg.items.push(p.asset ? Object.assign(o, { type: 'img', asset: p.asset }) : Object.assign(o, { type: 'svg', svg: p.svg, tfit: 1 })); }
async function ivMakeReport() {
  const log = IVS.log; if (!log || !IVS.V.length) return false; await need('tpl').catch(() => {}); if (!MODEV.tpl) return false; const q = await ivLoad(log.id), L = await ivPages(q.log, q.V, q.T), n = S.undo.length; if (!(await MODEV.tpl('tplPut')(L, false))) return false; const op = S.undo[S.undo.length - 1], pids = (op && op.pids) || []; $('#ivSheet').hidden = true; void n; uz('iv:report');
  toast(tr('ทำรายงาน ' + L.length + IV_NB + 'หน้าต่อจากหน้านี้แล้ว', 'A report of ' + L.length + (L.length === 1 ? ' page' : ' pages') + ' is after this page'), 9000, 'ส่งออกไฟล์', () => { openExport(); if (pids.length) { EXP.sel = new Set(pids); $('#expRange').value = expRangeText(); expSync(); } }); return true;
}

/* ---------- offered once, quietly ---------- */
/* a drawing or a file was made of it: also a thing that has no log yet, once ever. light: a test was made, only for a thing with a log. Only while it
   differs from every version, once for one state of it, when the sheets are closed and the hands are off; a second time ignored is the last */
async function ivMade1(id, light) {
  const it = findItem(id); if (!ivMine(it) || it.lock || pageLock() || (LIVE.ch && LIVE.role === 'teacher')) return; const F = await ivFind(it); if (light && !F.log) return; const no = JSON.parse(store_ls.get('tp-iv-no') || '{}'), n = no[id] || 0; if (n > 1 || (!F.log && n)) return;
  for (let i = 0; i < 400; i++) { await new Promise((r) => setTimeout(r, 1500)); if (!findItem(id) || S.present) return; if (!document.querySelector('.sheet:not([hidden])') && !P.size && Date.now() - (S.lastPen || 0) > 2500 && $('#toast').hidden) break; if (i === 399) return; }
  const y = findItem(id), key = ivKey(y); if (IVS.offer.has(id + key)) return; IVS.offer.add(id + key); const G = await ivFind(y), V = G.log ? ivOrder(await ivRows('invs/' + G.log.id + '/v')) : []; if (V.some((v) => v.key === key)) return; no[id] = n + 1; const K = Object.keys(no); while (K.length > 200) delete no[K.shift()]; store_ls.set('tp-iv-no', JSON.stringify(no));
  toast(V.length ? tr('แบบนี้ต่างจากรุ่นที่ ' + V[V.length - 1].lab, 'This differs from version ' + V[V.length - 1].lab) : tr('เก็บแบบนี้ไว้เป็นรุ่นแรกได้', 'This can be kept as a first version'), 6000, 'เก็บรุ่นนี้', async () => { const no2 = JSON.parse(store_ls.get('tp-iv-no') || '{}'); delete no2[id]; store_ls.set('tp-iv-no', JSON.stringify(no2)); const r = await ivKeep(findItem(id) || y).catch(() => ({ no: 'เก็บไม่สำเร็จ ลองอีกครั้ง' })); toast(r.no || tr('เก็บเป็นรุ่นที่ ' + (r.v || r.same).lab + ' แล้ว', 'Kept as version ' + (r.v || r.same).lab), 2600); });
}

/* ---------- told to the companion ---------- the one line for app/palchat.js, first in pbLocal(t):
   if (ivMay(t) && !ppgOn()) { let v = null; try { await need('invlog'); v = await IV.said(t); } catch (e) { v = null; } if (v) { pbPoke(); return v; } } */
/* the thing that is meant: in the sheet, in hand, chosen, the only one */
function ivWho() {
  if (ivIsOpen() && ivHere()) return [ivHere()]; let c = null; try { c = MODEV.pal && MODEV.pal('typeof pmkCtx==="undefined"?null:pmkCtx()'); } catch (e) { c = null; } if (c && c.it && ivMine(c.it)) return [c.it]; const T = ivThings(), sel = S.sel && (S.sel.items || []), a = sel ? T.filter((i) => sel.includes(i.id)) : []; return a.length ? a : T;
}
/* two of one name are told apart by where they stand */
function ivWhere(it, L) { const n = ivT(ivCalls(it)), S1 = L.filter((q) => ivCalls(q) === ivCalls(it)); if (S1.length < 2) return n; if (S1.length > 2) return n + ' ' + (S1.slice().sort((a, b) => a.y - b.y || a.x - b.x).indexOf(it) + 1); const o = S1[0] === it ? S1[1] : S1[0]; return n + ' ' + (Math.abs(o.y - it.y) > Math.abs(o.x - it.x) ? (it.y < o.y ? tr('ตัวบน', 'upper') : tr('ตัวล่าง', 'lower')) : it.x < o.x ? tr('ตัวซ้าย', 'left') : tr('ตัวขวา', 'right')); }
async function ivSaid(text) {
  const r = ivRead(text); if (!r || !ivOn()) return null; const seen = typeof PAL !== 'undefined' && PAL && PAL.seen === 'all'; void seen; let L = ivWho(); const back = (say, act, o) => Object.assign({ say, act: act || 'happy' }, o || {}); if (!L.length) { if (r.do === 'show' && (await ivRows('invs')).some((l) => l.nid === S.nid)) { await ivOpen1(); return back(''); } if (r.do === 'show' || r.do === 'report' || r.do === 'keep') return back(tr('หน้านี้ยังไม่มีชิ้นงาน', 'There is no made thing on this page'), 'think'); return null; }
  if (L.length > 1) { const G = await ivRows('invs'), K = L.filter((i) => G.some((l) => l.box === i.id)); if (K.length === 1 || (K.length && r.do !== 'keep')) L = K; } if (L.length > 1) { if (r.do === 'show') { await ivOpen1(); return back(''); } return back(tr('หมายถึงชิ้นไหน', 'Which one do you mean?'), 'think', { acts: L.slice(0, 6).map((i) => [ivWhere(i, L), () => { ivDo(i, r).then((x) => { if (x && x.say) toast(x.say, 4000); }).catch(() => {}); }]) }); }
  return ivDo(L[0], r);
}
async function ivDo(it, r) {
  const back = (say, act, o) => Object.assign({ say, act: act || 'happy' }, o || {}), nb = (n) => tr('รุ่นที่ ' + n, 'version ' + n), after = async () => { if (ivIsOpen()) { const F = await ivFind(findItem(it.id) || it); if (F.log) await ivTake(F.log.id); ivDraw(); } }; await ivPart(ivField(it)); it = findItem(it.id) || it;
  if (r.do === 'keep') { const k = await ivKeep(it, { why: r.why }); await after(); if (k.no) return back(k.no, 'no'); if (k.same) return back(k.set ? tr('จดเหตุไว้กับ', 'The reason is written with ') + nb(k.same.lab) + tr(' แล้ว', '') : tr('ยังเหมือน', 'It is still the same as ') + nb(k.same.lab) + tr(' ไม่ต้องเก็บซ้ำ', '')); return back(tr('เก็บเป็น', 'Kept as ') + nb(k.v.lab) + tr(' แล้ว', '')); }
  const F = await ivFind(it), q = F.log ? await ivLoad(F.log.id) : null, V = q ? q.V : []; const first = () => back(tr('ชิ้นนี้ยังไม่มีรุ่นที่เก็บไว้', 'No version of this is kept yet'), 'think', { acts: [[tr('เก็บรุ่นนี้', 'Keep this version'), () => { ivKeep(findItem(it.id) || it).then((k) => { toast(k.no || tr('เก็บเป็นรุ่นที่ 1 แล้ว', 'Kept as version 1'), 2600); }).catch(() => {}); }]] });
  if (r.do === 'real') { let v = V.length ? ivNth(V, r.n) : null, log = F.log, told = ''; if (r.n === 'last' && (!V.length || ivKey(it) !== V[V.length - 1].key)) { const k = await ivKeep(it); if (k.no) return back(k.no, 'no'); v = k.v || k.same; log = k.log; told = k.v ? 1 : ''; } if (!v) return back(tr('ไม่มีรุ่นนั้น', 'There is no such version'), 'no'); await ivReally(log, v, r); await after(); return back((told ? tr('เก็บเป็น', 'Kept as ') + nb(v.lab) + tr(' พร้อมผลจริง ', ' with the measured ') : tr('จดผลจริงไว้กับ', 'Measured value written with ') + nb(v.lab) + ' ') + (r.l ? r.l + ' ' : '') + r.x + (r.u ? IV_NB + r.u : '')); }
  if (r.do === 'show') { await ivOpen1(it.id); return back(''); } if (!V.length) return first(); if (r.do === 'count') return back(tr('มี ', 'There ' + (V.length === 1 ? 'is ' : 'are ')) + V.length + IV_NB + tr('รุ่นแล้ว', V.length === 1 ? 'version' : 'versions'), 'happy', { acts: [[tr('ดูทุกรุ่น', 'See them'), () => ivOpen1(it.id)]] });
  if (r.do === 'why') { const v = ivNth(V, r.n); if (!v) return back(tr('ไม่มีรุ่นนั้น', 'There is no such version'), 'no'); await S.store.update('invs/' + q.log.id + '/v/' + v.id, { why: r.why }); await after(); return back(tr('จดเหตุไว้กับ', 'The reason is written with ') + nb(v.lab) + tr(' แล้ว', '')); }
  if (r.do === 'report') { IVS.it = it.id; await ivTake(q.log.id); IVS.cmp = null; if (!store_ls.get('tp-iv-told')) { closeSheets(); ivSheet().hidden = false; IVS.report = 1; ivDraw(); return back(''); } const ok = await ivMakeReport(); return back(ok ? '' : tr('ทำรายงานตอนนี้ไม่ได้', 'The report cannot be made now'), ok ? 'happy' : 'no'); }
  if (r.do === 'cmp') { const same = V[V.length - 1].key === ivKey(it), side = (n, o) => { if (n === 'now') return same ? V[V.length - 1] : 'now'; if (n === 'prev') return same || o !== 'now' ? V[V.length - 2] : V[V.length - 1]; return ivNth(V, n); }, a = side(r.a, r.b), b = side(r.b, r.a); if (!a || !b || a === b) return back(tr('ยังไม่มีสองรุ่นนั้นให้เทียบ', 'There are not two such versions to compare'), 'no'); await ivOpen1(it.id); IVS.cmp = [a, b].map((x) => (x === 'now' ? 'now' : x.id)); ivDraw(); const D = ivDiff(ivSide(IVS.cmp[0]).F, ivSide(IVS.cmp[1]).F); return back(D.length ? tr('ต่างกัน ', '') + D.length + IV_NB + tr('เรื่อง', D.length === 1 ? 'difference' : 'differences') : tr('แบบเหมือนกัน', 'They are the same')); }
  let v = ivNth(V, r.n); if (r.n === 'prev' && ivKey(it) !== V[V.length - 1].key) v = V[V.length - 1]; if (!v) return back(tr('ไม่มีรุ่นนั้น', 'There is no such version'), 'no');
  if (r.do === 'back') { const x = await ivBack(it, q.log, v); await after(); return x.no ? back(x.no, 'no') : back(x.same ? tr('ตอนนี้เป็น', 'It is already ') + nb(v.lab) + tr(' อยู่แล้ว', '') : tr('กลับมาเป็น', 'Back to ') + nb(v.lab) + tr(' แล้ว', '') + (x.kept ? ' ' + tr('แบบเมื่อกี้เก็บเป็น', 'What stood there is ') + nb(x.kept.lab) : '')); }
  if (r.do === 'fork') { const x = await ivFork(q.log, v); await after(); return x.no != null ? back(x.no, 'no') : back(tr('แยกจาก', 'A new thing from ') + nb(v.lab) + tr(' เป็นชิ้นใหม่แล้ว', '')); }
  return null;
}
const IV_X = { open: (id) => ivOpen1(id), made: ivMade1, said: ivSaid, inHist: ivInHist, read: ivRead, keep: ivKeep, x: { ivFind, ivLoad, ivBack, ivFork, ivReally, ivSims, ivFacts: (it) => ivFacts(it, ivX), ivDiff, ivStill, ivMakeReport, IVS } };

