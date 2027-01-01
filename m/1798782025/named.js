/* BURIN part: named (loaded when first used) */
/* ---------- what is said about a named thing (task 9.20 step 3, switch "named") ----------
   Held by two parts: the companion (palmove.js) and the models of named things (nmplay.js).
   nwRead(text) -> which of them is asked for: 'heat' 'ice' 'magnet' 'wind' 'turn' or ''. The whole sentence has to be the order;
   a question, a "why", a wish about something else is talk ---------- */
const NW_SAY = (() => {
  const A = '^(?:ช่วย|ลอง|ขอ|please )?\\s*(?:ทำ|สั่ง|อยาก)?ให้\\s*', P = '^(?:ช่วย|ลอง|ขอ|please )?\\s*', E = '\\s*(?:หน่อย|ที|นะ|สิ|ซิ|เลย|ให้ดู|ดู|ครับ|ค่ะ|คะ|จ้า|จ้ะ)*\\s*$', M = '^(?:please )?(?:let|make|have) (?:the |this |that )?', L = '(?:ใบไม้|กระดาษ|ขนนก|ธง|ว่าว|ต้นไม้|ลูกโป่ง)', LE = '(?:leaf|leaves|paper|feather|flag|kite|tree|balloon)', F = '(?:ไฟ|กองไฟ|เปลวไฟ|เทียน|เทียนไข)(?:นี้)?', R = (s) => new RegExp(s, 'i');
  return [
    ['heat', [R(A + F + '\\s*(?:ลุก|ลุกไหม้|ติด|ติดไฟ)' + E), R(P + 'จุด(?:ไฟ|กองไฟ|เทียน|เทียนไข|ตะเกียง)(?:นี้)?' + E), R(A + '(?:ไฟ|กองไฟ|เทียน|หลอดไฟ|เตา|เตาแก๊ส)(?:นี้)?\\s*ร้อน' + E), R(A + '(?:มี)?ควันลอย(?:ขึ้น)?' + E), R('^(?:please )?light the (?:fire|candle|stove)$'), R(M + '(?:fire|candle) burn$')]],
    ['ice', [R(A + '(?:ก้อน)?น้ำแข็ง(?:ก้อน)?(?:นี้)?\\s*ละลาย' + E), R(P + 'ละลาย(?:ก้อน)?น้ำแข็ง(?:นี้)?' + E), R(M + 'ice(?: cube)? melt$'), R('^(?:please )?melt the ice(?: cube)?$')]],
    ['magnet', [R(A + '(?:แท่ง)?แม่เหล็ก(?:นี้)?\\s*(?:ดูด|ดึงดูด)\\s*(?:แท่งเหล็ก|เหล็ก|ตะปู|นิกเกิล|มัน)?' + E), R(A + '(?:เหล็ก|แท่งเหล็ก|ตะปู)\\s*ถูกแม่เหล็กดูด' + E), R(M + 'magnet (?:pull|attract|pick up) (?:the )?(?:iron|nail|steel|nickel|it)$')]],
    ['wind', [R(A + '(?:ลม|พัดลม)\\s*(?:พัด|เป่า)\\s*' + L + '(?:นี้)?\\s*(?:ปลิว|ไหว|สะบัด|ลอย)?(?:ไป)?' + E), R(A + L + '(?:นี้)?\\s*(?:ปลิว|สะบัด|ไหว)\\s*(?:ตามลม|ไปตามลม)' + E), R(A + '(?:ใบไม้|กระดาษ|ขนนก)(?:นี้)?\\s*ปลิว(?:ไป)?' + E), R(P + 'เป่า' + L + '(?:นี้)?' + E), R(M + '(?:wind|fan) blow (?:the )?' + LE + '(?: away)?$'), R('^(?:please )?blow the ' + LE + '(?: away)?$')]],
    ['turn', [R(A + '(?:กังหัน|กังหันลม|กังหันน้ำ|ใบพัด)(?:นี้)?\\s*หมุน' + E), R(A + '(?:ลม|น้ำ)\\s*(?:พัด|หมุน|ดัน)\\s*(?:กังหัน|กังหันลม|กังหันน้ำ)' + E), R(M + '(?:windmill|wind turbine|turbine|water wheel) (?:turn|spin|rotate)$')]]
  ];
})();
function nwRead(t) { const s = String(t == null ? '' : t).replace(/[\u00a0\u200b\u2060\s]+/g, ' ').replace(/[.!"'“”]+/g, '').trim(); if (!s || s.length > 60 || /[?？]|ไหม|มั้ย|อะไร|ทำไม|ยังไง|อย่างไร|ไม่|อย่า|ถ้า|เพราะ|หรือ|\bnot\b|don.?t|\bwhy\b|\bhow\b|\bwhat\b/i.test(s)) return ''; const x = NW_SAY.find(([, L]) => L.some((r) => r.test(s))); return x ? x[0] : ''; }
if (typeof module === 'object' && module && module.exports) module.exports = Object.assign(module.exports, { nwRead });

/* ---------- one name for one drawn thing (task 9.20, switch "names") ----------
   Nothing here asks, shows or guesses: from words to a thing of the table, or to nothing.
   NMT: what the app knows, by its key: { th: [names, the first is shown], en: [names], m: what it is made of (keys of matcore.js), mat: 1
   the name of a material, amb: 1 a name that stands beside something as often as for it: taken only when somebody says so }
   nmWord(text)  a short label -> { k, m } or null. All of the label has to be the name; a thing with a material before or after it is both
   nmTold(text)  "this is a lamp", "it is called Lek" -> { k, m } or { n: a name of its own } or null ---------- */
const NMT = {
  fire: { th: ['ไฟ', 'กองไฟ', 'เปลวไฟ', 'เตาไฟ', 'คบไฟ'], en: ['fire', 'flame', 'campfire'] }, candle: { th: ['เทียน', 'เทียนไข'], en: ['candle'], m: 'wax' }, lamp: { th: ['หลอดไฟ', 'โคมไฟ'], en: ['lamp', 'light bulb', 'bulb'] }, stove: { th: ['เตา', 'เตาแก๊ส', 'ฮีตเตอร์', 'เครื่องทำความร้อน'], en: ['stove', 'heater', 'burner', 'bunsen burner'] },
  spirit: { th: ['ตะเกียง', 'ตะเกียงแอลกอฮอล์'], en: ['spirit lamp', 'alcohol lamp', 'oil lamp'] }, sun: { th: ['ดวงอาทิตย์', 'พระอาทิตย์'], en: ['sun'] }, moon: { th: ['ดวงจันทร์', 'พระจันทร์'], en: ['moon'] }, earth: { th: ['โลก'], en: ['earth'] }, cloud: { th: ['เมฆ', 'ก้อนเมฆ'], en: ['cloud'] },
  icecube: { th: ['ก้อนน้ำแข็ง', 'น้ำแข็งก้อน'], en: ['ice cube'], m: 'ice' }, boat: { th: ['เรือ', 'เรือใบ', 'แพ'], en: ['boat', 'ship', 'raft', 'sailboat'] }, leaf: { th: ['ใบไม้'], en: ['leaf'] }, feather: { th: ['ขนนก'], en: ['feather'] }, flag: { th: ['ธง'], en: ['flag'] }, plane: { th: ['เครื่องบิน'], en: ['airplane', 'plane', 'aeroplane'] }, kite: { th: ['ว่าว'], en: ['kite'] }, balloon: { th: ['ลูกโป่ง', 'บอลลูน'], en: ['balloon'] },
  turbine: { th: ['กังหันลม', 'กังหัน', 'ใบพัด'], en: ['turbine', 'windmill', 'wind turbine', 'propeller'] }, waterwheel: { th: ['กังหันน้ำ'], en: ['water wheel', 'waterwheel'] }, fan: { th: ['พัดลม'], en: ['fan'] }, magnet: { th: ['แม่เหล็ก', 'แท่งแม่เหล็ก'], en: ['magnet', 'bar magnet'] }, nail: { th: ['ตะปู', 'ตะปูเหล็ก'], en: ['nail'], m: 'steel' }, spring: { th: ['สปริง'], en: ['spring'] }, pendulum: { th: ['ลูกตุ้ม'], en: ['pendulum'] },
  ball: { th: ['ลูกบอล', 'บอล', 'ลูกกลม', 'ทรงกลม'], en: ['ball', 'sphere'] }, box: { th: ['กล่อง', 'ลัง', 'บล็อก'], en: ['box', 'block', 'crate'] }, car: { th: ['รถ', 'รถยนต์'], en: ['car'] }, person: { th: ['คน', 'เด็ก'], en: ['person', 'man', 'woman', 'child'] }, house: { th: ['บ้าน'], en: ['house'] }, tree: { th: ['ต้นไม้'], en: ['tree'] }, rocket: { th: ['จรวด'], en: ['rocket'] }, bridge: { th: ['สะพาน'], en: ['bridge'] },
  cat: { th: ['แมว'], en: ['cat'] }, dog: { th: ['หมา', 'สุนัข'], en: ['dog'] }, bird: { th: ['นก'], en: ['bird'] }, fish: { th: ['ปลา'], en: ['fish'] },
  battery: { th: ['แบตเตอรี่', 'ถ่านไฟฉาย'], en: ['battery', 'cell'] }, resistor: { th: ['ตัวต้านทาน'], en: ['resistor'] }, switch: { th: ['สวิตช์'], en: ['switch'] }, capacitor: { th: ['ตัวเก็บประจุ'], en: ['capacitor'] }, coil: { th: ['ขดลวด'], en: ['coil'] }, wire: { th: ['สายไฟ'], en: ['wire'] }, motor: { th: ['มอเตอร์'], en: ['motor'] },
  iron: { th: ['เหล็ก', 'แท่งเหล็ก', 'ก้อนเหล็ก'], en: ['iron', 'steel'], m: 'steel', mat: 1 }, nickel: { th: ['นิกเกิล', 'แท่งนิกเกิล'], en: ['nickel'], m: 'nickel', mat: 1 }, copper: { th: ['ทองแดง', 'แท่งทองแดง'], en: ['copper'], m: 'copper', mat: 1 }, alu: { th: ['อะลูมิเนียม', 'อลูมิเนียม'], en: ['aluminium', 'aluminum'], m: 'alu', mat: 1 }, brass: { th: ['ทองเหลือง'], en: ['brass'], m: 'brass', mat: 1 }, gold: { th: ['ทองคำ', 'ทอง'], en: ['gold'], m: 'gold', mat: 1 }, wood: { th: ['ไม้', 'ไม้สน', 'ท่อนไม้'], en: ['wood', 'pine'], m: 'pine', mat: 1 }, teak: { th: ['ไม้สัก'], en: ['teak'], m: 'teak', mat: 1 }, cork: { th: ['ไม้ก๊อก', 'จุกคอร์ก'], en: ['cork'], m: 'cork', mat: 1 }, glass: { th: ['แก้ว', 'กระจก'], en: ['glass'], m: 'glass', mat: 1 }, rubber: { th: ['ยาง'], en: ['rubber'], m: 'rubber', mat: 1 }, plastic: { th: ['พลาสติก'], en: ['plastic'], m: 'plastic', mat: 1 }, stone: { th: ['หิน', 'ก้อนหิน', 'หินแกรนิต'], en: ['stone', 'rock', 'granite'], m: 'stone', mat: 1 }, brick: { th: ['อิฐ', 'ก้อนอิฐ'], en: ['brick'], m: 'brick', mat: 1 }, foam: { th: ['โฟม'], en: ['foam'], m: 'foam', mat: 1 }, ice: { th: ['น้ำแข็ง'], en: ['ice'], m: 'ice', mat: 1 }, wax: { th: ['ขี้ผึ้ง'], en: ['wax'], m: 'wax', mat: 1 }, paper: { th: ['กระดาษ'], en: ['paper'], m: 'paper', mat: 1 },
  water: { th: ['น้ำ'], en: ['water'], amb: 1 }, wind: { th: ['ลม'], en: ['wind'], amb: 1 }, air: { th: ['อากาศ'], en: ['air'], amb: 1 }, ground: { th: ['พื้น', 'พื้นดิน'], en: ['ground', 'floor'], amb: 1 }
};
const NM_IX = (() => { const M = new Map(); for (const k in NMT) for (const w of NMT[k].th.concat(NMT[k].en)) M.set(w.toLowerCase(), k); return M; })(), nmHas = (k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(NMT, k);
const nmTidy = (t) => String(t == null ? '' : t).replace(/[*_`#$\u2060\u200b]/g, '').replace(/[\u00a0\s]+/g, ' ').replace(/^[\s"'“”(:=.-]+|[\s"'“”):=.-]+$/g, '').trim().toLowerCase().replace(/^(?:the|a|an) (?=\S)/, '');
/* never made of anything: นกแก้ว is a parrot and ปลาทอง a goldfish */ const NM_LIVE = new Set(['person', 'cat', 'dog', 'bird', 'fish', 'tree', 'leaf', 'sun', 'moon', 'earth', 'cloud', 'fire']);
function nmWord(text, told) {
  let t = nmTidy(text); if (!t || t.length > 40) return null; const known = (w) => NM_IX.get(w) || (/s$/.test(w) && NM_IX.get(w.slice(0, -1))) || '', ok = (k, m) => (NMT[k].amb && !told ? null : { k, m: m || NMT[k].m || '' }); let k = known(t); if (k) return ok(k);
  /* a number with it is a quantity (inkvals.js), not part of the name */
  t = t.replace(/(?:^|\s)[a-z]?\s*=?\s*\d[\d.,]*\s*(?:kg|g|cm|mm|m|n|°c|กก\.?|กรัม|กิโลกรัม|ซม\.?|เซนติเมตร|เมตร|นิวตัน)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim(); k = known(t); if (k) return ok(k);
  /* a steel boat, เรือเหล็ก, ลูกบอลยาง: the two of them and nothing else */
  for (const [w, a] of NM_IX) { if (NMT[a].mat || NMT[a].amb || NM_LIVE.has(a)) continue; const th = /[\u0E00-\u0E7F]/.test(w); if (th && t.startsWith(w)) { const r = t.slice(w.length).replace(/^\s*(?:ทำ(?:ด้วย|จาก))?\s*/, ''), b = known(r); if (b && NMT[b].mat) return ok(a, NMT[b].m); } else if (!th && (t.endsWith(' ' + w) || t.startsWith(w + ' '))) { const r = t.endsWith(' ' + w) ? t.slice(0, -w.length - 1).replace(/^(?:a|an|the)\s+/, '').replace(/en$/, 'en') : t.slice(w.length + 1).replace(/^(?:of|made of)\s+/, ''), b = known(r === 'wooden' ? 'wood' : r); if (b && NMT[b].mat) return ok(a, NMT[b].m); } }
  return null;
}
const NM_THIS = '(?:อันนี้|อันนั้น|สิ่งนี้|สิ่งนั้น|นี่|ตัวนี้|ตัวนั้น|รูปนี้|รูปที่วง(?:ไว้)?|ภาพนี้|ที่วง(?:ไว้)?|ชิ้นนี้|this one|this thing|this|that one|that|it)';
function nmTold(text) {
  const t = String(text == null ? '' : text).replace(/[\u00a0\s]+/g, ' ').trim(); if (!t || t.length > 60 || /[?？]|อะไร|ไหม|มั้ย|หรือ|ไหน|ใคร|ทำไม|ยังไง|อย่างไร|ไม่ใช่|ไม่|เท่าไ|what|why|who|\bnot\b|\bor\b/i.test(t)) return null;
  let m = new RegExp('^(?:ช่วย|ลอง)?(?:จำ(?:ไว้)?(?:ว่า)?\\s*|บอกว่า\\s*)?' + NM_THIS + '\\s*(คือ|เป็น|ทำ(?:ด้วย|จาก)|ชื่อ(?:ว่า)?|เรียกว่า|is called|is named|is made of|is made from|is|s)\\s*(?:an? |the |รูป|ภาพ)?(.+?)\\s*(?:นะ|ครับ|ค่ะ|คะ|จ้ะ|จ้า|แล้วกัน)*[.!]?$', 'i').exec(t.replace(/^(it|this|that)['’]s\b/i, '$1 is')); if (!m) return null; const how = m[1].toLowerCase(), w = nmWord(m[2], true);
  if (/^(ทำ|is made)/.test(how)) return w && NMT[w.k].mat ? { k: '', m: w.m } : null; if (w) return w; if (!/ชื่อ|เรียก|called|named/.test(how)) return null; const n = m[2].replace(/[<>\u2190-\u21ff\u{1F000}-\u{1FFFF}]/gu, '').trim(); return n && n.length <= 20 && n.split(' ').length <= 3 ? { k: '', m: '', n } : null;
}
/* names written beside things. T: [[x0, y0, x1, y1]] where the drawn things are, L: [{ w: { k, m }, b }] the labels that are names
   -> Map index -> { k, m }. A label belongs to the thing it stands by, when no other stands nearly as near; two names for one are none */
function nmGive(T, L, far) {
  far = far || 70; const gap = (a, b) => Math.hypot(Math.max(a[0] - b[2], b[0] - a[2], 0), Math.max(a[1] - b[3], b[1] - a[3], 0)), out = new Map(), odd = new Set();
  for (const l of L) { const D = T.map((b, i) => [gap(b, l.b), i]).filter((d) => d[0] <= 2 * far + 14).sort((a, b) => a[0] - b[0]); if (!D.length || D[0][0] > far) continue; let i = D[0][1]; const near = D.filter((d) => d[0] <= 2 * D[0][0] + 14); if (near.length > 1) { /* inside one of them, and that one alone */ const c = [(l.b[0] + l.b[2]) / 2, (l.b[1] + l.b[3]) / 2], In = near.filter((d) => { const b = T[d[1]]; return c[0] > b[0] && c[0] < b[2] && c[1] > b[1] && c[1] < b[3]; }); if (In.length === 1) i = In[0][1]; else { /* straight under or over the nearest, and under no other: things side by side with a word to each */ const over = (d) => c[0] > T[d[1]][0] && c[0] < T[d[1]][2]; if (near.filter(over).length !== 1 || !over(near[0]) || near[1][0] < 1.5 * near[0][0] + 8) continue; } }
    const was = out.get(i), w = l.w; if (!was) out.set(i, { k: w.k, m: w.m || '' }); else if (was.k !== w.k || (was.m || '') !== (w.m || '')) { /* a boat, and beside it: steel */ const A = nmHas(was.k) && NMT[was.k].mat, B = nmHas(w.k) && NMT[w.k].mat; if (A && !B) out.set(i, { k: w.k, m: was.m }); else if (B && !A && (!was.m || was.m === w.m)) out.set(i, { k: was.k, m: w.m }); else odd.add(i); } }
  for (const i of odd) out.delete(i); return out;
}
const nmShown = (v) => (v ? v.n || (nmHas(v.k) ? NMT[v.k].th[0] : '') : '');
if (typeof module === 'object' && module && module.exports) module.exports = Object.assign(module.exports, { NMT, nmWord, nmTold, nmGive, nmShown });

/* ---------- what named things do to one another, by the numbers (task 9.20 step 3, switch "named") ----------
   Nothing here draws or touches the page, so a test in Node runs it. SI units, y of a place downwards as on the page. Each is the
   simple form of a law and an estimate where it says so:
   heat   A flame of width D and height L gives Q = ((L + 1.02 D) / 0.235)^(5/2) kW (Heskestad's flame height, turned round). A share of it
          is radiated, E = share x Q / (4 pi r^2); the rest rises. Above it: warmer than the room by 25 q^(2/3) z^(-5/3), rising at
          1.03 q^(1/3) z^(-1/3), its warmth falling off to the side over 0.12 z (Heskestad, McCaffrey; q the rising share in kW)
   ice    A cube in the air of the room. Heat in = h A (T air - 0) + absorbed radiation; it all melts ice: dm/dt = - heat / L,
          L = 334 kJ/kg. h = 15 W/m2 K in still air (air, radiation of the room and damp together), 3.8 more for each m/s. The table under it is left out
   iron   Two poles at the ends of the magnet, B = Br A / (4 pi r^2) each. A small round piece of iron is magnetised 3 B / u0 and no more
          than it can hold, and pulled with M grad B; it slides when that is more than the friction of a table (0.3 of its weight)
   wind   Push 0.5 rho Cd v^2 on each m2 against friction 0.4 of the weight on each m2. From a fan: as fast as at the fan to 6.2 of its
          widths, then falling as 1 / distance (a round jet)
   blades Turning = tip ratio x v / R, power = 0.5 rho pi R^2 v^3 Cp ---------- */
const NW_G = 9.8, NW_RHO = 1.2, NW_LF = 334000, NW_U0 = 4e-7 * Math.PI;
/* density kg/m3 and specific heat J/kg K: the numbers of matcore.js (a test compares them), and those it has not */
const NW_MAT = { steel: [7850, 470], iron: [7150, 490], nickel: [8900, 440], copper: [8890, 385], alu: [2700, 896], brass: [8530, 380], gold: [19300, 129], pine: [510, 1620], teak: [655, 1620], cork: [200, 1900], glass: [2500, 880], rubber: [920, 1990], plastic: [1050, 1400], stone: [2600, 790], brick: [1920, 835], foam: [30, 1300], ice: [917, 2100], wax: [900, 2500], water: [998.2, 4180] };
/* where a material stops being what it was, about: [C, 0 melts, 1 burns, 2 softens]. Near a fire it warms up to there and the strip says
   so (checked 28 Dec 2026: wax over a fire was told to be 900 C). Stone and brick: hotter than any fire here */
const NW_TOP = { wax: [60, 0], alu: [660, 0], brass: [900, 0], gold: [1064, 0], copper: [1085, 0], nickel: [1455, 0], steel: [1450, 0], iron: [1200, 0], pine: [300, 1], teak: [300, 1], cork: [300, 1], glass: [700, 2], rubber: [200, 2], plastic: [100, 2], foam: [100, 2] };
/* saturation in tesla: what a magnet pulls hard. Everything else of the table is pulled far too little to be seen */
const NW_FE = { steel: 2, iron: 2.1, nickel: 0.6 };
/* what each named thing is here. H its real height or L its real length in m; s: weight on each m2 of it that the wind sees, kg */
const NW_ROLE = {
  fire: { r: 'heat', H: 0.4, ch: 0.3, smoke: 1, wet: 1 }, candle: { r: 'heat', H: 0.12, Q: 0.08, ch: 0.2, smoke: 0.25, wet: 1 }, lamp: { r: 'heat', H: 0.1, Q: 0.06, ch: 0.8 }, stove: { r: 'heat', H: 0.15, Q: 1.5, ch: 0.2 }, spirit: { r: 'heat', H: 0.12, Q: 0.15, ch: 0.2 },
  icecube: { r: 'ice', L: 0.03 }, ice: { r: 'ice', L: 0.03 }, magnet: { r: 'magnet', L: 0.05 }, fan: { r: 'fan', H: 0.4 }, water: { r: 'water' },
  leaf: { r: 'light', L: 0.08, s: 0.15 }, paper: { r: 'light', L: 0.21, s: 0.08 }, feather: { r: 'light', L: 0.08, s: 0.03 }, balloon: { r: 'light', L: 0.28, s: 0.05 },
  tree: { r: 'bend', H: 5 }, flag: { r: 'bend', L: 1.5 }, kite: { r: 'bend', L: 0.8 }, turbine: { r: 'turn' }, waterwheel: { r: 'turn' }
};
const nwRole = (v) => { if (!v) return null; const R = Object.prototype.hasOwnProperty.call(NW_ROLE, v.k) ? NW_ROLE[v.k] : null; if (R) return R; if (v.m === 'ice') return NW_ROLE.ice; return Object.prototype.hasOwnProperty.call(NW_MAT, v.m) ? { r: 'mat' } : null; };
const nwFe = (v) => !!v && v.k !== 'magnet' && Object.prototype.hasOwnProperty.call(NW_FE, v.m);
/* which of the models the named things of a circle make: the first of these that is there. T: [{ v, b, rot }], want: one that was asked for */
function nwModes(T) {
  const has = (r) => T.filter((t) => { const R = nwRole(t.v); return R && R.r === r; }), o = []; if (has('ice').length) o.push('ice'); if (has('magnet').length && T.some((t) => nwFe(t.v))) o.push('magnet'); if (has('turn').some((t) => t.rot)) o.push('turn');
  if (has('light').length || has('bend').length || (has('fan').length && T.some((t) => nwRole(t.v) && nwRole(t.v).r === 'mat'))) o.push('wind'); if (has('heat').length) o.push('heat'); return o;
}
/* metres to one unit of the page: from the first thing whose real size is known */
function nwScale(T) {
  for (const r of ['heat', 'magnet', 'fan', 'ice', 'light', 'bend']) for (const t of T) { const R = nwRole(t.v); if (!R || R.r !== r) continue; const w = t.b[2] - t.b[0], h = t.b[3] - t.b[1]; return R.H ? R.H / Math.max(12, h) : R.L / Math.max(12, w, h); } return 0.001;
}

/* ---------- heat ---------- */
const nwFlameQ = (D, L) => Math.pow((L + 1.02 * D) / 0.235, 2.5);
/* the power of a source in kW as it is drawn: w, h in m */
const nwPower = (v, w, h) => { const R = nwRole(v); return R.Q || Math.min(400, nwFlameQ(Math.min(w, 2 * h), h)); };
/* above a source with q kW rising, at the height z over it */
const nwPlume = (q, z) => { const Z = Math.max(z, 0.02); return { dT: Math.min(900, 25 * Math.pow(q, 2 / 3) * Math.pow(Z, -5 / 3)), u: 1.03 * Math.cbrt(q) * Math.pow(Z, -1 / 3), b: 0.12 * Z }; };
/* how far the wind W has carried the rising air to the side at the height z */
const nwLean = (q, z, W) => (z <= 0 ? 0 : W * 0.75 * Math.pow(z, 4 / 3) / (1.03 * Math.cbrt(q)));
const nwRad = (Q, share, r) => share * Q * 1000 / (4 * Math.PI * r * r);
const nwH = (u) => 15 + 3.8 * Math.abs(u);
/* what reaches a place dx to the side and z above the top of a source; r the distance from its middle. -> { dT, u, E } */
function nwFrom(src, dx, z, r, W) { const q = src.Q * (1 - src.ch), E = nwRad(src.Q, src.ch, Math.max(r, 0.01)); if (z <= 0 || !q) return { dT: 0, u: 0, E }; const p = nwPlume(q, z), s = Math.max(p.b, src.w / 2 * 0.7), k = Math.exp(-Math.pow((dx - nwLean(q, z, W)) / s, 2)); return { dT: p.dT * k, u: p.u * k, E }; }
/* heat into a melting cube of side s, W */
const nwIceIn = (s, Ta, E, u) => nwH(u) * 6 * s * s * Ta + 0.9 * E * s * s;
/* the side after dt: rho 3 s^2 ds = - heat dt / L */
const nwIceStep = (s, Ta, E, u, dt) => Math.max(0, s - nwIceIn(1, Ta, E, u) / (3 * NW_MAT.ice[0] * NW_LF) * dt);
const nwIceTime = (s, Ta, E, u) => { const v = nwIceIn(1, Ta, E, u) / (3 * NW_MAT.ice[0] * NW_LF); return v > 0 ? s / v : Infinity; };
/* another thing of side s and a known material: where its temperature goes to, and how slowly (s) */
const nwWarm = (m, s, Ta, E, u) => { const M = NW_MAT[m], h = nwH(u); return { T: Ta + 0.9 * E / (6 * h), t: M[0] * M[1] * s / (6 * h) }; };
/* heat that a kg of water takes from T to steam, J */
const nwSteam = (T) => 4180 * (100 - T) + 2.257e6;

/* ---------- a magnet and iron: places in m ---------- */
/* poles: [[x, y, sign x Br A / (4 pi)]] */
const nwPoles = (c, a, L, w, Br) => { const q = Br * w * w / (4 * Math.PI), x = Math.cos(a) * L / 2, y = Math.sin(a) * L / 2; return [[c[0] + x, c[1] + y, q], [c[0] - x, c[1] - y, -q]]; };
function nwB(P, x, y) { let bx = 0, by = 0; for (const p of P) { const dx = x - p[0], dy = y - p[1], r2 = Math.max(dx * dx + dy * dy, 1e-6), k = p[2] / (r2 * Math.sqrt(r2)); bx += k * dx; by += k * dy; } return Math.hypot(bx, by); }
/* acceleration of a small piece of iron at x, y: M grad B / rho */
function nwPull(P, x, y, m) { const e = 2e-4, B = nwB(P, x, y), M = Math.min(3 * B, NW_FE[m]) / NW_U0, k = M / NW_MAT[m][0] / (2 * e); return [k * (nwB(P, x + e, y) - nwB(P, x - e, y)), k * (nwB(P, x, y + e) - nwB(P, x, y - e)), B]; }
const NW_MU = 0.3;

/* ---------- wind ---------- */
const nwJet = (U, D, x) => (x <= 6.2 * D ? U : U * 6.2 * D / x);
/* weight on each m2 the wind sees: a sheet by its table, a lump of side d by its density */
const nwLoad = (v, d) => { const R = nwRole(v); return R && R.s ? R.s : R && NW_MAT[v.m] ? NW_MAT[v.m][0] * d : Infinity; };
const NW_CD = 1.1, NW_MUW = 0.4, nwLift = (s) => Math.sqrt(2 * NW_MUW * s * NW_G / (NW_RHO * NW_CD));
/* change of speed of what lies there, moving at v in the wind u */
function nwBlow(s, u, v) { const d = u - v, a = 0.5 * NW_RHO * NW_CD * d * Math.abs(d) / s, f = NW_MUW * NW_G; if (Math.abs(v) < 1e-4 && Math.abs(a) <= f) return 0; return a - Math.sign(Math.abs(v) < 1e-4 ? a : v) * f; }

/* ---------- blades ---------- */
/* n blades, real width D, wind v -> { w: rad/s, P: W, on } */
function nwTurn(n, D, v) {
  const V = Math.abs(v), R = D / 2, few = n <= 3, lo = few ? 3 : 2, L = few ? 7 : n === 4 ? 2.5 : 1, Cp = few ? 0.4 : n === 4 ? 0.25 : 0.2; if (V < lo || (few && V > 25)) return { w: 0, P: 0, on: V > 25 ? 'over' : 'low' }; const u = Math.min(V, 12); return { w: L * u / R, P: 0.5 * NW_RHO * Math.PI * R * R * u * u * u * Cp, on: V > 12 ? 'full' : 'yes' };
}
/* a wheel in a stream: its rim goes at half the speed of the water, where it takes the most power */
const nwWheel = (D, v) => 0.5 * Math.abs(v) / (D / 2);
/* which lines are the blades. L: strokes as [[x, y], ...]. -> { c: hub, R, n, idx: strokes that turn, dir: 1 clockwise -1 the other way 0 the drawing
   does not tell } or null when blades and tower cannot be told apart */
function nwRotor(L, wheel) {
  const S = L.map((P) => { const b = P.reduce((a, p) => [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[2], p[0]), Math.max(a[3], p[1])], [1e9, 1e9, -1e9, -1e9]); let l = 0; const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), n = Math.max(1, Math.ceil(d / 4)); l += d; for (let j = 1; j <= n; j++) Q.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * j / n, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * j / n]); } const z = Math.max(b[2] - b[0], b[3] - b[1]), a = P[0], e = P[P.length - 1]; return { P: Q, b, l, z, c: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], ring: Math.hypot(a[0] - e[0], a[1] - e[1]) < 0.25 * z && l > 2.5 * z && Math.min(b[2] - b[0], b[3] - b[1]) > 0.7 * z }; }).filter((s) => s.l > 3); if (!S.length) return null;
  const all = L.map((P, i) => i).filter((i) => L[i].length > 0), far = (s, c) => Math.max(...s.P.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))), near = (s, c) => Math.min(...s.P.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))), of = (s) => all[L.findIndex((P) => P[0] === s.P[0])];
  if (wheel) { const r = S.filter((s) => s.ring).sort((a, b) => b.z - a.z)[0]; if (!r) return null; const R = far(r, r.c), I = S.filter((s) => far(s, r.c) < 1.3 * R); return I.length < 2 ? null : { c: r.c, R, n: I.length, idx: I.map(of), dir: 0 }; }
  const C = []; for (const s of S) { C.push(s.P[0], s.P[s.P.length - 1], s.c); } for (let i = 0; i < S.length && C.length < 160; i++) for (let j = i + 1; j < S.length; j++) { let d = 1e9, at = null; for (const p of S[i].P) for (const q of S[j].P) { const e = Math.hypot(p[0] - q[0], p[1] - q[1]); if (e < d) { d = e; at = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; } } if (d < 6) C.push(at); }
  let best = null; for (const c0 of C) {
    const c = c0; {
      const up = S.map((s) => Math.max(0, ...s.P.filter((p) => p[1] <= c[1]).map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])))), R = Math.max(...up); if (R < 18) continue; const I = S.filter((s) => far(s, c) <= 1.13 * R && near(s, c) < 0.34 * R); if (!I.length) continue;
      /* the ink away from the middle, by its direction: a gap between two blades is empty */
      const N = 72, h = new Array(N).fill(0); let ink = 0; for (const s of I) for (const p of s.P) { const dx = p[0] - c[0], dy = p[1] - c[1], r = Math.hypot(dx, dy); if (r < 0.62 * R || r > 1.14 * R) continue; h[Math.floor((Math.atan2(dy, dx) / (2 * Math.PI) + 1) * N) % N]++; ink++; } const z0 = h.findIndex((x, i) => !x && !h[(i + 1) % N]); if (z0 < 0 || !ink) continue;
      const G = []; let g = null, empty = 9; for (let i = 0; i < N; i++) { const k = (z0 + i) % N; if (h[k]) { if (!g || empty > 1) { g = { a: 0, n: 0 }; G.push(g); } g.a += (z0 + i + 0.5) * h[k]; g.n += h[k]; empty = 0; } else empty++; } const n = G.length; if (n < 3 || n > 16) continue; const A = G.map((x) => x.a / x.n * 360 / N), st = 360 / n; let off = 0; for (let i = 0; i < n; i++) { const d = (i + 1 < n ? A[i + 1] : A[0] + 360) - A[i]; off = Math.max(off, Math.abs(d - st) / st); } if (off > 0.36) continue;
      /* the tips lie round the middle */ if (n >= 3) { const T = A.map((q) => { const a = q * Math.PI / 180; let top = 0, at = c; for (const s of I) for (const p of s.P) { const dx = p[0] - c[0], dy = p[1] - c[1], r = Math.hypot(dx, dy); if (r > top && dx * Math.cos(a) + dy * Math.sin(a) > 0.9 * r) { top = r; at = p; } } return at; }); if (Math.hypot(T.reduce((a, p) => a + p[0], 0) / n - c[0], T.reduce((a, p) => a + p[1], 0) / n - c[1]) > 0.2 * R) continue; }
      const q = (1 - off) * Math.sqrt(I.reduce((a, s) => a + s.l, 0)); if (!best || q > best.q) {
        /* blades swept to one side: the tips trail */ let sw = 0; for (const a0 of A) { const a = a0 * Math.PI / 180, I1 = [0, 0], O1 = [0, 0]; for (const s of I) for (const p of s.P) { const r = Math.hypot(p[0] - c[0], p[1] - c[1]) / R, t = Math.atan2(p[1] - c[1], p[0] - c[0]), d = ((t - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; if (Math.abs(d) > Math.PI / n) continue; const B = r > 0.75 ? O1 : r > 0.3 && r < 0.6 ? I1 : null; if (B) { B[0] += d; B[1]++; } } if (I1[1] && O1[1]) sw += Math.sign(O1[0] / O1[1] - I1[0] / I1[1]) * (Math.abs(O1[0] / O1[1] - I1[0] / I1[1]) > 0.14 ? 1 : 0); }
        best = { q, c, R, n, idx: I.map(of), dir: Math.abs(sw) >= 0.7 * n ? -Math.sign(sw) : 0 }; } } }
  return best;
}
if (typeof module === 'object' && module && module.exports) module.exports = Object.assign(module.exports, { NW_MAT, NW_TOP, NW_FE, NW_ROLE, NW_MU, nwRole, nwFe, nwModes, nwScale, nwFlameQ, nwPower, nwPlume, nwLean, nwRad, nwH, nwFrom, nwIceIn, nwIceStep, nwIceTime, nwWarm, nwSteam, nwPoles, nwB, nwPull, nwJet, nwLoad, nwLift, nwBlow, nwTurn, nwWheel, nwRotor });

/* ---------- a drawing that has a name does what such a thing does (task 9.20 step 3, switch "named") ----------
   it.nmd { v: 1, w, h: the size of the box when it was made, u: metres to a unit of the page, W: wind (or stream) in m/s, plus to the right, Ta: the room in °C,
   D: real width of the blades in m, g: 1 a weak magnet, out: 1 the fire is out, rev: 1 blades turned round, un: 1 a speed is written and not read,
   T: [{ k, m the name, s: [which lines of it.dr], b: its place from the corner of the box, x, y: moved by hand, L: its real size in m, a: direction of a magnet,
   r: { c, R, n, d } blades }] }. The lines themselves are in it.dr and come back when the box goes (drBack). Older versions show the still
   picture, which is the drawing. The numbers are in nmcore.js; what is only made to be seen (the flicker, the smoke, how fast a leaf crosses) says so
   in the strip. Nothing moves with the pen down, off the screen, or when all has come to rest ---------- */
const NWR = new Map(); let nwRaf = 0, nwLast = 0;
const nwN = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d), nwIs = (k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(NMT, k);
function nwClean(f, count) {
  if (!f || !Array.isArray(f.T) || !f.T.length || f.T.length > 24) return null; const o = { v: 1, w: nwN(f.w, 40, 3000, 400), h: nwN(f.h, 40, 3000, 300), u: nwN(f.u, 1e-5, 1, 0.001), W: nwN(f.W, -20, 20, 0), Ta: nwN(f.Ta, 5, 45, 30), D: nwN(f.D, 1, 150, 80) }; for (const k of ['g', 'out', 'rev', 'un', 'n']) if (f[k]) o[k] = 1; const used = new Set();
  o.T = f.T.map((t) => { if (!t || !Array.isArray(t.s) || !Array.isArray(t.b) || t.b.length !== 4) return null; const s = t.s.filter((i) => Number.isInteger(i) && i >= 0 && i < count && !used.has(i)).slice(0, 80); s.forEach((i) => used.add(i)); if (!s.length) return null; const b = t.b.map((v) => nwN(v, -3000, 3000, 0)); if (b[2] < b[0] || b[3] < b[1]) return null; const q = { k: nwIs(t.k) ? t.k : '', m: typeof t.m === 'string' && Object.prototype.hasOwnProperty.call(NW_MAT, t.m) ? t.m : t.m === 'paper' ? 'paper' : '', s, b, x: nwN(t.x, -3000, 3000, 0), y: nwN(t.y, -3000, 3000, 0) }; if (t.L != null) q.L = nwN(t.L, 1e-3, 200, 0.05); if (t.a != null) q.a = nwN(t.a, -7, 7, 0); const r = t.r; if (r && Array.isArray(r.c)) q.r = { c: [nwN(r.c[0], -3000, 3000, 0), nwN(r.c[1], -3000, 3000, 0)], R: nwN(r.R, 5, 2000, 40), n: Math.round(nwN(r.n, 2, 40, 3)), d: r.d === 1 || r.d === -1 ? r.d : 0, s: Array.isArray(r.s) ? r.s.filter((i) => s.includes(i)) : [] }; return q; }).filter(Boolean); return o.T.length ? o : null;
}

/* ---------- which model, and the box ---------- */
const NW_CARD = { ice: ['น้ำแข็งละลาย', 'หดจากด้านนอกตามความร้อนที่ได้รับ เหลือเป็นน้ำ'], magnet: ['แม่เหล็กดูดเหล็ก', 'แรงมากเมื่อใกล้ ลากเข้าหากันได้'], turn: ['กังหันหมุน', 'เร็วขึ้นตามความเร็วที่พัดหรือไหลผ่าน'], wind: ['ลมพัด', 'ของเบาปลิว ของหนักอยู่กับที่'], heat: ['ไฟให้ความร้อน', 'อากาศร้อนลอยขึ้น ของที่อยู่ใกล้อุ่นขึ้น'] };
const nwLines = (t) => t.refs.map(findStroke).filter((s) => s && s.p && s.k !== 'n').map((s) => strokePts(s.p));
/* T: the named things (NM.parts). -> { modes, card: [title, words], T } or null */
function nwPlan(T0) {
  const T = T0.filter((t) => t.v && nwRole(t.v)); if (!T.length) return null; for (const t of T) { const R = nwRole(t.v); if (R.r === 'turn' || R.r === 'fan') t.rot = nwRotor(nwLines(t), t.v.k === 'waterwheel'); } const modes = nwModes(T); if (!modes.length || T.reduce((a, t) => a + t.refs.length, 0) > 80) return null; const c = NW_CARD[modes[0]].slice(); if (modes[0] === 'heat') { const k = T.find((t) => nwRole(t.v).r === 'heat').v.k; if (k !== 'fire') c[0] = { candle: 'เทียนให้ความร้อน', lamp: 'หลอดไฟให้ความร้อน', stove: 'เตาให้ความร้อน' }[k]; } return { modes, card: c, T };
}
/* only what takes part in what was asked for, and near it */
function nwOnly(P, mode) {
  if (!P || !P.modes.includes(mode)) return null; const R = (t) => nwRole(t.v).r, main = { ice: (t) => R(t) === 'ice', magnet: (t) => R(t) === 'magnet', turn: (t) => R(t) === 'turn' && t.rot, wind: (t) => /^(light|bend|fan)$/.test(R(t)), heat: (t) => R(t) === 'heat' }[mode], also = { ice: (t) => R(t) === 'heat', magnet: (t) => nwFe(t.v), turn: () => false, wind: (t) => R(t) === 'mat' && P.T.some((x) => R(x) === 'fan'), heat: (t) => /^(ice|mat|water)$/.test(R(t)) }[mode], A = P.T.filter(main), gap = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0), T = A.concat(P.T.filter((t) => !A.includes(t) && also(t) && A.some((a) => gap(a.b, t.b) < 420))); return { modes: nwModes(T), T, card: P.card };
}
/* the direction of what is long */
function nwAxis(L) { let n = 0, x = 0, y = 0, a = 0, b = 0, c = 0; for (const P of L) for (const p of P) { n++; x += p[0]; y += p[1]; } x /= n; y /= n; for (const P of L) for (const p of P) { a += (p[0] - x) * (p[0] - x); b += (p[0] - x) * (p[1] - y); c += (p[1] - y) * (p[1] - y); } const t = 0.5 * Math.atan2(2 * b, a - c); for (const q of [0, Math.PI / 2, -Math.PI / 2]) if (Math.abs(t - q) < 0.12) return q; return t; }
/* o: { v: a written speed, null when not known; kg: a written mass } */
async function nwMake(P, o) {
  if (!P || !P.T.length || !planSimOk({ nmd: 1 })) return null; await need('lassomodel'); o = o || {}; const T = P.T, R = (t) => nwRole(t.v).r, has = (r) => T.some((t) => R(t) === r), B = T.map((t) => (t.rot && /^(turn|fan)$/.test(R(t)) ? [Math.min(t.b[0], t.rot.c[0] - t.rot.R - 4), Math.min(t.b[1], t.rot.c[1] - t.rot.R - 4), Math.max(t.b[2], t.rot.c[0] + t.rot.R + 4), Math.max(t.b[3], t.rot.c[1] + t.rot.R + 4)] : t.b)).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]), m = [16, 16, 16, 16], more = (a, b, c, d) => [a, b, c, d].forEach((v, i) => { m[i] = Math.max(m[i], v); });
  if (has('heat')) more(70, 190, 70, 18); if (has('ice')) more(40, 20, 40, 20); if (has('light') || has('fan')) more(has('fan') ? 30 : 60, 60, 190, 24); if (has('bend')) { /* a flag may blow to either side */ const k = Math.max(50, ...T.filter((t) => t.v.k === 'flag').map((t) => t.b[2] - t.b[0] + 24)); more(k, 30, k, 16); } if (has('magnet')) more(40, 40, 40, 40);
  /* a name written under a thing stays above the strip */ { const under = (b) => { if (b[1] > B[3] - 12 && b[1] < B[3] + 46 && b[2] > B[0] - 30 && b[0] < B[2] + 30 && b[3] - b[1] < 90) m[3] = Math.min(90, Math.max(m[3], b[3] - B[3] + 6)); }; for (const i of S.page.items) if (!i.type || i.type === 'text') under(tightItemBox(i)); const mine = new Set([].concat(...T.map((t) => t.refs.map((r) => r.id)))); for (const q of shownStrokes()) if (!mine.has(q.s.id) && q.s.p && q.s.p.length > 2) under(strokePts(q.s.p).reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9])); }
  /* wide enough for its strip */ { const w = B[2] - B[0] + m[0] + m[2], k = Math.min(360, W - 8) - w; if (k > 0) { const l = clamp(k / 2, 0, Math.max(0, B[0] - m[0] - 4)), q = Math.min(k - l, Math.max(0, W - 4 - B[2] - m[2])); m[2] += q; m[0] += Math.min(k - q, Math.max(0, B[0] - m[0] - 4)); } }
  const x0 = Math.round(Math.max(2, B[0] - m[0])), y0 = Math.round(Math.max(2, B[1] - m[1])), x1 = Math.round(Math.min(W - 2, B[2] + m[2])), y1 = Math.round(Math.min(H - 2, B[3] + m[3])), w = x1 - x0, h = y1 - y0, n = (v) => Math.round(v * 10) / 10, u = nwScale(T), refs = [], L = [];
  for (const t of T) { const rs = t.refs.filter((r) => { const s = findStroke(r); return s && s.p && s.k !== 'n'; }), Q = rs.map((r) => strokePts(findStroke(r).p)), q = { k: t.v.k || '', m: t.v.m || '', s: rs.map((r, i) => refs.length + i), b: [n(t.b[0] - x0), n(t.b[1] - y0), n(t.b[2] - x0), n(t.b[3] - y0)], x: 0, y: 0 }, Ro = nwRole(t.v); if (Ro.r === 'magnet') q.a = Math.round(nwAxis(Q) * 1000) / 1000; if (Ro.r === 'ice') q.L = o.kg > 0 && T.filter((x) => R(x) === 'ice').length === 1 ? clamp(Math.cbrt(o.kg / NW_MAT.ice[0]), 1e-3, 5) : Ro.L; if (Ro.r === 'mat') q.L = 0.05; if (t.rot) q.r = { c: [n(t.rot.c[0] - x0), n(t.rot.c[1] - y0)], R: n(t.rot.R), n: t.rot.n, d: t.rot.dir, s: t.rot.idx.map((i) => q.s[i]).filter((i) => i != null) }; refs.push(...rs); L.push(q); }
  const f = { v: 1, w, h, u, W: 0, Ta: 30, T: L }, wheel = L.find((t) => t.r && t.k === 'waterwheel'), mill = L.find((t) => t.r && t.k === 'turbine'), fan = L.find((t) => t.k === 'fan'); if (fan) { const c = (fan.b[0] + fan.b[2]) / 2, r = L.filter((t) => t !== fan).reduce((a, t) => a + Math.sign((t.b[0] + t.b[2]) / 2 - c), 0); f.W = r < 0 ? -4 : 4; } else if (has('light') || has('bend')) f.W = 4; else if (wheel) f.W = 1.5; else if (mill) f.W = 8; if (mill) f.D = mill.r.n <= 3 ? 80 : mill.r.n === 4 ? 20 : 3; else if (wheel) f.D = 4;
  if (o.v > 0) f.W = clamp(o.v, 0.5, 20) * (f.W < 0 ? -1 : 1); else if (o.v === null) f.un = 1; const it = { type: 'svg', tfit: 1, fr: 0, x: x0, y: y0, w, ar: Math.round(h / w * 1000) / 1000, nmd: f, alt: P.card[0] }; it.dr = { x: x0, y: y0, w, s: refs.map(findStroke), i: [] }; it.svg = nwStill(it); const id = laPut(it, refs, []); if (id) nwSee(id, B); return id;
}
/* the strip too on the screen, as long as the things themselves stay on it */
function nwSee(id, B) { const r = PLB.get(id), z = S.base * S.zoom; if (!r || !r.pan) return; const a = r.pan.getBoundingClientRect(), v = vp.getBoundingClientRect(), go = Math.min(a.bottom - v.bottom + 14, v.top + S.ty + B[1] * z - v.top - 96); if (go > 2) { S.ty -= go; clampT(); applyT(); } }
/* the still picture: the drawing itself, with a little warmth round a fire */
function nwStill(it) {
  const S1 = (it.dr && it.dr.s) || [], f = nwClean(it.nmd, S1.length); if (!f) return ''; const n = (v) => Math.round(v * 10) / 10, o = [], X = it.dr.x, Y = it.dr.y; let size = 0;
  for (const t of f.T) { const R = nwRole(t); if (R && R.r === 'heat' && !f.out) o.push('<ellipse cx="' + n((t.b[0] + t.b[2]) / 2 + t.x) + '" cy="' + n(t.b[1] + (t.b[3] - t.b[1]) * 0.55 + t.y) + '" rx="' + n((t.b[2] - t.b[0]) * 0.75 + 10) + '" ry="' + n((t.b[3] - t.b[1]) * 0.7 + 8) + '" fill="#FFB45A" fill-opacity="0.2"/>');
    for (const i of t.s) { const s = S1[i]; if (!s || !Array.isArray(s.p)) continue; const P = strokePts(s.p).filter((p, j, a) => !j || j === a.length - 1 || Math.hypot(p[0] - a[j - 1][0], p[1] - a[j - 1][1]) > 0.7).map((p) => n(p[0] - X + t.x) + ' ' + n(p[1] - Y + t.y)); if (P.length === 1) P.push(P[0]); if (size > 60000) continue; const d = 'M' + P.join('L'); size += d.length; o.push('<path d="' + d + '" fill="none" stroke="' + (/^#[0-9a-f]{3,8}$/i.test(s.c) ? s.c : '#1B222C') + '" stroke-width="' + n(clamp(s.w || 3, 0.6, 30)) + '" stroke-linecap="round" stroke-linejoin="round"' + (s.k === 'h' ? ' stroke-opacity="0.36"' : '') + '/>'); } }
  return cleanSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n(f.w) + ' ' + n(f.h) + '">' + o.join('') + '</svg>');
}

/* ---------- what happens ---------- */
const NW_FAST = [1, 2, 5, 10, 30, 60, 120, 300, 600, 1200, 1800], nwMid = (q) => [(q.t.b[0] + q.t.b[2]) / 2 + q.t.x + q.x, (q.t.b[1] + q.t.b[3]) / 2 + q.t.y + q.y];
function nwStart(r) {
  const f = r.f; r.X = f.T.map((t) => { const R = nwRole(t) || { r: '' }, q = { t, R, r: R.r, x: 0, y: 0, vx: 0, vy: 0, th: 0, T: R.r === 'ice' ? 0 : f.Ta, s: t.L || 0.03, fade: 1 }, w = (t.b[2] - t.b[0]) * f.u, h = (t.b[3] - t.b[1]) * f.u; if (R.r === 'heat') { q.src = { Q: nwPower(t, w, h), ch: R.ch, w }; q.top = t.k === 'fire' ? t.b[3] : t.k === 'lamp' ? (t.b[1] + t.b[3]) / 2 : t.b[1] + (t.k === 'candle' ? 0.02 / f.u : 0); } if (R.r === 'light' || R.r === 'mat') q.load = nwLoad(t, t.L || 0.05); q.fe = nwFe(t); return q; }); r.smoke = []; r.t = 0; r.steam = 0; nwPace(r);
}
/* what comes from every fire to a thing: the air round it, the wind there and the radiation on it */
function nwAt(r, q) {
  const f = r.f, c = nwMid(q), foot = q.t.b[3] + q.t.y + q.y, W1 = nwWindAt(r, c); let dT = 0, E = 0, u = 0, near = Infinity; for (const s of r.X) { if (!s.src || f.out && s.R.wet) continue; const a = nwMid(s), d = Math.hypot(c[0] - a[0], c[1] - a[1]) * f.u, p = nwFrom(s.src, (c[0] - a[0]) * f.u, (s.top + s.t.y + s.y - foot) * f.u, d, W1); dT = Math.max(dT, p.dT); u = Math.max(u, p.u); E += p.E; near = Math.min(near, d); } return { dT, E, u: Math.max(u, Math.abs(W1)), near };
}
/* the wind at a place: of the fan, or the same everywhere */
function nwWindAt(r, c) { const fan = r.X.find((q) => q.r === 'fan'), f = r.f; if (r.X.some((q) => q.r === 'turn') && !fan) return 0; if (!fan) return f.W; const a = nwMid(fan), D = fan.t.b[3] - fan.t.b[1], dx = (c[0] - a[0]) * Math.sign(f.W || 1), dy = Math.abs(c[1] - a[1]); if (dx <= 0) return 0; const half = D / 2 + 0.1 * dx, U = nwJet(f.W, D, dx); return dy < half ? U : U * Math.exp(-Math.pow((dy - half) / (0.35 * half), 2)); }
/* how much faster than real the melting and warming go, so that it takes less than half a minute */
function nwPace(r) { let t = 0; for (const q of r.X) { if (q.r === 'ice' && q.s > 0.0005) { const a = nwAt(r, q); t = Math.max(t, nwIceTime(q.s, r.f.Ta + a.dT, a.E, a.u)); } } if (!t) for (const q of r.X) if (q.r === 'mat' && NW_MAT[q.t.m]) t = Math.max(t, 2.5 * nwWarm(q.t.m, q.t.L || 0.05, 0, 0, 0).t); r.fast = t ? NW_FAST.reduce((a, b) => (Math.abs(Math.log(b / (t / 22))) < Math.abs(Math.log(a / (t / 22))) ? b : a)) : 1; }
function nwStep(r, dt) {
  const f = r.f; r.t += dt; let live = false; const mags = r.X.filter((q) => q.r === 'magnet');
  if (r.X.some((q) => q.src)) for (const q of r.X) { if (q.src) { if (!(f.out && q.R.wet)) live = true; continue; } if (q.r !== 'mat' && !q.fe || !NW_MAT[q.t.m]) continue; const a = nwAt(r, q), w = nwWarm(q.t.m, q.t.L || 0.05, f.Ta + a.dT, a.E, a.u), top = NW_TOP[q.t.m]; q.lim = null; if (top && w.T > top[0]) { w.T = top[0]; q.lim = top; } q.T += (w.T - q.T) * (1 - Math.exp(-dt * r.fast / w.t)); q.goal = w.T; if (Math.abs(q.T - w.T) > 0.3) live = true; }
  for (const q of r.X) if (q.r === 'ice' && q.s > 0) { const a = nwAt(r, q); q.s = nwIceStep(q.s, f.Ta + a.dT, a.E, a.u, dt * r.fast); q.a = a; if (q.s > 0) live = true; }
  /* water that touches a fire */
  if (!f.out && r.X.some((q) => q.src && q.R.wet)) for (const q of r.X) if (q.r === 'water' && r.X.some((s) => s.src && s.R.wet && nwTouch(q, s))) { nwOut(r, true); live = true; }
  if (r.steam > 0) { r.steam -= dt; live = true; }
  if (mags.length) for (const q of r.X) { if (!q.fe || q.held) continue; if (nwSlide(r, q, mags, dt)) live = true; }
  for (const q of r.X) { if (q.r === 'light' && !q.held) { if (nwFly(r, q, dt)) live = true; } if (q.r === 'mat' && r.X.some((s) => s.r === 'fan') && !q.held && q.load < Infinity && nwFly(r, q, dt)) live = true; if (q.r === 'bend') { if (Math.abs(nwWindAt(r, nwMid(q))) > 0.2) live = true; const want = Math.sign(f.W) || q.face || 1; q.face = q.face == null ? want : q.face + (want - q.face) * Math.min(1, dt * 3); } if (q.r === 'fan' && f.W) { q.th += 9 * dt * Math.min(1.5, 0.4 + Math.abs(f.W) / 8); live = true; } if (q.r === 'turn') { const g = nwSpin(r, q); if (g.w) { q.th += g.d * Math.min(g.w, 9) * dt; live = true; } } } return live;
}
const nwTouch = (a, b) => { const A = a.t.b, B = b.t.b, p = [a.t.x + a.x, a.t.y + a.y], q = [b.t.x + b.x, b.t.y + b.y]; return A[0] + p[0] < B[2] + q[0] && B[0] + q[0] < A[2] + p[0] && A[1] + p[1] < B[3] + q[1] && B[1] + q[1] < A[3] + p[1]; };
/* { w: rad/s, d: 1 clockwise, P: W } */
function nwSpin(r, q) { const f = r.f, b = q.t.r; if (!b) return { w: 0, d: 1, P: 0 }; if (q.t.k === 'waterwheel') return { w: nwWheel(f.D, f.W), d: f.W >= 0 ? -1 : 1, P: 0 }; const g = nwTurn(b.n, f.D, f.W); return { w: g.w, on: g.on, P: g.P, d: (b.d || 1) * (f.rev ? -1 : 1) }; }
/* the points of a thing that stand for its edge, moved to where it is */
const nwEdge = (r, q) => { if (!q.edge) { const P = [].concat(...q.t.s.map((i) => strokePts(r.st[i].p))), n = Math.max(1, Math.ceil(P.length / 70)); q.edge = P.filter((p, i) => i % n === 0).map((p) => [p[0] - r.at[0], p[1] - r.at[1]]); } return q.edge; };
function nwSlide(r, q, mags, dt) {
  const f = r.f, k = 0.1; /* ten times slower than real */ let P = [], best = null, d0 = 1e9; for (const m of mags) { const b = m.t.b, c = nwMid(m), a = m.t.a || 0, w = b[2] - b[0], h = b[3] - b[1], L = Math.max(w * Math.abs(Math.cos(a)), h * Math.abs(Math.sin(a)), 20) * f.u, thick = Math.max(6, Math.min(w, h, 0.45 * Math.max(w, h))) * f.u; P = P.concat(nwPoles([c[0] * f.u, c[1] * f.u], a, L, thick, f.g ? 0.4 : 1.2)); const E = nwEdge(r, m); for (const e of nwEdge(r, q)) for (const g of E) { const d = Math.hypot(e[0] + q.t.x + q.x - g[0] - m.t.x - m.x, e[1] + q.t.y + q.y - g[1] - m.t.y - m.y); if (d < d0) { d0 = d; best = [e, g, m]; } } }
  const c = nwMid(q), p = [best[0][0] + q.t.x + q.x, best[0][1] + q.t.y + q.y], half = clamp(Math.min(q.t.b[2] - q.t.b[0], q.t.b[3] - q.t.b[1]) / 2, 3, 24), l = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1, at = [(p[0] + (c[0] - p[0]) / l * Math.min(half, l)) * f.u, (p[1] + (c[1] - p[1]) / l * Math.min(half, l)) * f.u], g = nwPull(P, at[0], at[1], q.t.m), G = Math.hypot(g[0], g[1]), fr = NW_MU * NW_G; q.pull = G / NW_G; q.stuck = d0 < 5; const v = Math.hypot(q.vx, q.vy);
  if (q.stuck) { q.vx = q.vy = 0; return false; } if (v < 1e-6 && G <= fr) return false; const e = [best[1][0] + best[2].t.x + best[2].x - p[0], best[1][1] + best[2].t.y + best[2].y - p[1]], el = Math.hypot(e[0], e[1]) || 1; /* towards the nearest place of the magnet: there it holds */
  const a = Math.max(0, Math.min(G, 400) - fr), s = dt * k; q.vx = e[0] / el * (v + a * s); q.vy = e[1] / el * (v + a * s); if (G < fr) { q.vx = q.vy = 0; return false; } const go = Math.min(d0 - 3, Math.hypot(q.vx, q.vy) * s / f.u, 14); q.x += e[0] / el * go; q.y += e[1] / el * go; return true;
}
function nwFly(r, q, dt) {
  const f = r.f, u = nwWindAt(r, nwMid(q)); if (q.back > 0) { q.back -= dt; if (q.back <= 0) { q.x = q.y = q.vx = q.up = q.th = 0; q.fade = 0.02; } return true; } if (q.fade < 1) { q.fade = Math.min(1, q.fade + dt * 1.6); return true; }
  const k = clamp(200 * f.u / Math.max(1, Math.abs(f.W)), 0.002, 1); r.slow = k; const a = nwBlow(q.load, u, q.vx); if (!a && Math.abs(q.vx) < 1e-4) { q.up = Math.max(0, (q.up || 0) - 60 * dt); q.th *= 1 - Math.min(1, 3 * dt); return q.up > 0 || Math.abs(q.th) > 0.01; } const v0 = q.vx; q.vx += clamp(a * dt * k, -Math.abs(u) - 1, Math.abs(u) + 1) || 0; if (Math.abs(q.vx) > Math.abs(u)) q.vx = Math.sign(q.vx) * Math.max(Math.abs(u) * 0.98, Math.abs(v0) * 0.9); if (Math.sign(q.vx) !== Math.sign(u) && v0 && Math.sign(v0) !== Math.sign(q.vx)) q.vx = 0; q.x += q.vx * dt * k / f.u;
  /* it tumbles up and over: only to be seen */ if (q.r === 'light') { const s = clamp(Math.abs(q.vx) / 6, 0, 1); q.w = (q.w || 0) + dt * (2 + 3 * s); q.up = clamp((q.up || 0) + (s * 90 * (0.75 + 0.5 * Math.sin(q.w)) - (q.up || 0)) * dt * 1.6, 0, 160); q.th = Math.sin(q.w * 1.3) * 0.9 * s + Math.sign(q.vx) * 0.25 * s; } const c = nwMid(q), half = (q.t.b[2] - q.t.b[0]) / 2; if (c[0] - half > f.w - 6 || c[0] + half < 6) { q.fade = 1; q.back = 1.4; } return true;
}
function nwOut(r, out) { if (out) { r.f.out = 1; r.steam = 2.2; r.smoke = []; } else delete r.f.out; nwPace(r); nwKeep(r); if (r.bar) r.bar(); }

/* ---------- to be seen ---------- */
let NW_PUFF = null;
function nwPuff() { if (NW_PUFF) return NW_PUFF; const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'), g = x.createRadialGradient(24, 24, 1, 24, 24, 23); g.addColorStop(0, 'rgba(120,126,136,0.55)'); g.addColorStop(1, 'rgba(120,126,136,0)'); x.fillStyle = g; x.fillRect(0, 0, 48, 48); return (NW_PUFF = c); }
/* the lines of a thing as one picture, made once for a size on the screen */
function nwSprite(r, q, part, ids) { const key = 'p' + part, K = r.k, o = q[key]; if (o && o.K === K) return o; const b = ids.reduce((a, i) => { const s = r.st[i], g = strokePts(s.p); for (const p of g) { a[0] = Math.min(a[0], p[0]); a[1] = Math.min(a[1], p[1]); a[2] = Math.max(a[2], p[0]); a[3] = Math.max(a[3], p[1]); } return a; }, [1e9, 1e9, -1e9, -1e9]), m = 4 + Math.max(...ids.map((i) => r.st[i].w || 3)), x = b[0] - r.at[0] - m, y = b[1] - r.at[1] - m, w = b[2] - b[0] + 2 * m, h = b[3] - b[1] + 2 * m, c = (o && o.c) || document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * K)); c.height = Math.max(1, Math.ceil(h * K)); const g = c.getContext('2d'); g.setTransform(K, 0, 0, K, -x * K, -y * K); g.translate(-r.at[0], -r.at[1]); if (q.r === 'ice') for (const i of ids) nwTint(g, strokePts(r.st[i].p), 'rgba(150,205,245,0.3)'); for (const i of ids) drawStroke(g, r.st[i]); return (q[key] = { K, c, x, y, w, h }); }
const nwBlit = (c, s) => c.drawImage(s.c, s.x, s.y, s.c.width / s.K, s.c.height / s.K);
/* inside a closed line a light colour: the flame, the ice */
const nwShut = (P) => { let w = [1e9, 1e9, -1e9, -1e9]; for (const p of P) w = [Math.min(w[0], p[0]), Math.min(w[1], p[1]), Math.max(w[2], p[0]), Math.max(w[3], p[1])]; const z = Math.hypot(w[2] - w[0], w[3] - w[1]); return P.length > 5 && z > 8 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.28 * z ? w : null; };
function nwTint(c, P, kind) { const w = nwShut(P); if (!w) return; if (kind === 'fire') { const g = c.createLinearGradient(0, w[3], 0, w[1]); g.addColorStop(0, 'rgba(255,226,110,0.75)'); g.addColorStop(0.45, 'rgba(255,170,50,0.62)'); g.addColorStop(1, 'rgba(235,80,30,0.5)'); c.fillStyle = g; } else c.fillStyle = kind; c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }
/* lines whose points go elsewhere. fn(x, y) -> [x, y], places in the box */
function nwBent(c, r, ids, fn, tint) { c.save(); c.translate(-r.at[0], -r.at[1]); for (const i of ids) { const s = r.st[i], p = s.p.slice(); for (let j = 0; j < p.length; j += 3) { const a = fn(p[j] / 10 - r.at[0], p[j + 1] / 10 - r.at[1]); p[j] = (a[0] + r.at[0]) * 10; p[j + 1] = (a[1] + r.at[1]) * 10; } if (tint) nwTint(c, strokePts(p), tint); drawStroke(c, Object.assign({}, s, { p })); } c.restore(); }
function nwPaint(c, r, dt) {
  const f = r.f, t = r.t, calm = r.calm; c.clearRect(0, 0, f.w, f.h);
  /* warmth, smoke, water: behind the lines */
  for (const q of r.X) if (q.src && !(f.out && q.R.wet)) nwHeatDraw(c, r, q, dt); if (r.steam > 0) for (const q of r.X) if (q.src && q.R.wet) { const m = nwMid(q), z = (2.2 - r.steam) / 2.2; c.globalAlpha = 0.8 * (1 - z); for (let i = 0; i < 7; i++) { const w = 26 + 60 * z + i * 5; c.drawImage(nwPuff(), m[0] - w / 2 + Math.sin(i * 2.4) * 26, m[1] - 90 * z - i * 13 - w / 2, w, w); } c.globalAlpha = 1; }
  if (r.X.some((q) => q.r === 'light' || q.r === 'bend' || q.r === 'fan') && Math.abs(f.W) > 0.2) nwAirDraw(c, r);
  for (const q of r.X) if (q.r === 'ice') { const b = q.t.b, k = q.s / (q.t.L || 0.03), wet = 1 - k * k * k, w = b[2] - b[0]; if (wet > 0.01) { const m = (b[0] + b[2]) / 2 + q.t.x + q.x, y = b[3] + q.t.y + q.y; c.fillStyle = 'rgba(74,144,217,0.34)'; c.beginPath(); c.ellipse(m, y, w * (0.35 + 0.45 * wet), 2 + 5 * wet, 0, 0, 6.2832); c.fill(); } } else if (q.t.k === 'waterwheel' && q.t.r) nwStream(c, r, q);
  for (const q of r.X) {
    const T = q.t, b = T.b, m = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], hot = q.T > f.Ta + 4 && (q.r === 'mat' || q.fe); if (q.r === 'ice' && q.s <= 0) continue; c.save(); c.translate(T.x + q.x, T.y + q.y); if (q.back > 0) { c.restore(); continue; } if (q.fade < 1) c.globalAlpha = q.fade;
    if (hot) { const R = Math.hypot(b[2] - b[0], b[3] - b[1]) * 0.7, g = c.createRadialGradient(m[0], m[1], 2, m[0], m[1], R), a = clamp((q.T - f.Ta) / 260, 0.05, 0.5); g.addColorStop(0, 'rgba(240,90,40,' + a.toFixed(3) + ')'); g.addColorStop(1, 'rgba(240,90,40,0)'); c.fillStyle = g; c.fillRect(m[0] - R, m[1] - R, 2 * R, 2 * R); }
    if (q.r === 'ice') { const k = q.s / (T.L || 0.03); c.translate(m[0], b[3]); c.scale(k, k); c.translate(-m[0], -b[3]); nwBlit(c, nwSprite(r, q, 'a', T.s)); }
    else if (q.r === 'heat' && !(f.out && q.R.wet) && !calm && /^(fire|candle)$/.test(T.k)) { const flame = T.k === 'fire' ? T.s : T.s.filter((i) => { const P = strokePts(r.st[i].p); return Math.max(...P.map((p) => p[1])) - r.at[1] < b[1] + 0.5 * (b[3] - b[1]); }), rest = T.s.filter((i) => !flame.includes(i)), y1 = T.k === 'fire' ? b[3] : flame.length ? Math.max(...[].concat(...flame.map((i) => strokePts(r.st[i].p))).map((p) => p[1])) - r.at[1] : b[3], h = Math.max(8, y1 - b[1]), w = b[2] - b[0], lean = clamp(nwWindAt(r, nwMid(q)) * 0.07, -0.6, 0.6); if (rest.length) nwBlit(c, nwSprite(r, q, 'r', rest)); nwBent(c, r, flame, (x, y) => { const z = clamp((y1 - y) / h, 0, 1), s = z * z; return [x + s * (lean * h + (T.k === 'fire' ? 0.05 * w : 1.6) * (Math.sin(t * 7 + z * 5 + x * 0.05) + 0.5 * Math.sin(t * 12.3 + x * 0.11))), y + s * h * 0.04 * Math.sin(t * 9 + x * 0.07)]; }, 'fire'); }
    else if (q.r === 'bend') nwBendDraw(c, r, q);
    else if (T.r && T.r.s.length && (q.r === 'turn' || q.r === 'fan')) { const rest = T.s.filter((i) => !T.r.s.includes(i)); if (rest.length) nwBlit(c, nwSprite(r, q, 'r', rest)); c.translate(T.r.c[0], T.r.c[1]); c.rotate(q.th); c.translate(-T.r.c[0], -T.r.c[1]); nwBlit(c, nwSprite(r, q, 'a', T.r.s)); }
    else { if (q.up || q.th) { c.translate(m[0], m[1] - (q.up || 0)); c.rotate(q.th); c.translate(-m[0], -m[1]); } nwBlit(c, nwSprite(r, q, 'a', T.s)); } c.restore();
  }
}
function nwHeatDraw(c, r, q, dt) {
  const f = r.f, b = q.t.b, X = q.t.x + q.x, Y = q.t.y + q.y, w = b[2] - b[0], h = b[3] - b[1], m = (b[0] + b[2]) / 2 + X, k = q.t.k, top = k === 'fire' ? b[1] + 0.25 * h + Y : (k === 'lamp' ? b[1] : k === 'candle' ? b[1] : b[1]) + Y, cy = k === 'fire' ? b[1] + 0.6 * h + Y : k === 'candle' ? b[1] + 0.12 * h + Y : k === 'lamp' ? b[1] + 0.4 * h + Y : b[1] + 0.2 * h + Y, R = k === 'fire' ? 0.8 * Math.max(w, h) : k === 'candle' ? 0.35 * h : 0.75 * Math.max(w, h), fl = r.calm || k === 'lamp' || k === 'stove' ? 0 : 0.05 * Math.sin(r.t * 11) + 0.03 * Math.sin(r.t * 17), g = c.createRadialGradient(m, cy, 1, m, cy, R); g.addColorStop(0, 'rgba(255,' + (k === 'lamp' ? '214,90' : '160,50') + ',' + (0.42 + fl).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,170,70,0)'); c.fillStyle = g; c.fillRect(m - R, cy - R, 2 * R, 2 * R);
  /* the rising air: three waves that lean as far as the wind carries it */
  const src = q.src, Qc = src.Q * (1 - src.ch), Wd = nwWindAt(r, nwMid(q)), z0 = Math.max(0, (q.top + Y - top) * f.u), at = (y) => nwLean(Qc, (top - y) * f.u + z0, Wd) / f.u, H1 = Math.min(top - 4, 240); if (H1 > 24) { const G = c.createLinearGradient(0, top, 0, top - H1); G.addColorStop(0, 'rgba(238,120,50,0)'); G.addColorStop(0.5, 'rgba(238,120,50,0.42)'); G.addColorStop(1, 'rgba(238,120,50,0)'); c.strokeStyle = G; c.lineJoin = 'round'; c.lineWidth = 2.2; for (let i = -1; i < 2; i++) { c.beginPath(); for (let j = 0; j <= 28; j++) { const y = top - H1 * j / 28, s = clamp(w * 0.28, 8, 40) + 0.1 * (top - y), x = m + i * s * 0.8 + at(y) + 3.5 * Math.sin(y * 0.055 + (r.calm ? 0 : r.t * 4.2) + i * 2); if (j) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); } }
  if (q.R.smoke && !r.calm) { const M = Math.round(14 * q.R.smoke), L = q.smoke || (q.smoke = Array.from({ length: M }, (_, i) => ({ z: i / M, o: Math.sin(i * 2.4) }))); for (const s of L) { s.z += dt * 0.28; if (s.z > 1) s.z -= 1; const y = top - s.z * (top + 10), d = clamp(w * 0.18, 5, 26) + 0.16 * (top - y); c.globalAlpha = 0.6 * Math.sin(Math.PI * Math.min(1, s.z * 1.02)) * clamp(y / (1.3 * d) - 0.3, 0, 1); c.drawImage(nwPuff(), m + at(y) + s.o * d * 0.9 - d, y - d, 2 * d, 2 * d); } c.globalAlpha = 1; }
}
/* the wind itself, faint: short lines that go with it */
function nwAirDraw(c, r) {
  const f = r.f, s = Math.sign(f.W), fan = r.X.find((q) => q.r === 'fan'), a = fan && nwMid(fan), D = fan ? fan.t.b[3] - fan.t.b[1] : 0, x0 = fan ? a[0] + s * (fan.t.b[2] - fan.t.b[0]) * 0.45 : s > 0 ? 0 : f.w, L = fan ? (s > 0 ? f.w - x0 : x0) : f.w; if (L < 40) return; c.strokeStyle = 'rgba(90,130,175,0.5)'; c.lineWidth = 1.8; c.lineCap = 'round'; const n = fan ? 7 : clamp(Math.round(f.h / 34), 4, 11);
  for (let i = 0; i < n; i++) { const p = r.calm ? (i * 0.37) % 1 : (r.t * 0.12 * (1 + Math.abs(f.W) / 5) + i * 0.618) % 1, x = x0 + s * p * L, y = fan ? a[1] + (i / (n - 1) - 0.5) * (D * 0.9 + 0.2 * p * L) : (i + 0.5) / n * f.h, l = 14 + 3 * Math.abs(f.W); c.globalAlpha = Math.sin(Math.PI * p); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - s * l / 2, y + 3 * Math.sin(i + r.t), x - s * l, y); c.stroke(); } c.globalAlpha = 1;
}
function nwStream(c, r, q) { const f = r.f, b = q.t.r, y = b.c[1] + b.R * 0.82 + q.t.y, x0 = b.c[0] - b.R * 1.5, x1 = b.c[0] + b.R * 1.5; c.strokeStyle = 'rgba(74,144,217,0.75)'; c.lineWidth = 2.4; for (let k = 0; k < 2; k++) { c.beginPath(); for (let x = x0; x <= x1; x += 6) { const Y = y + 7 * k + 2.4 * Math.sin(0.09 * (x - (r.calm ? 0 : r.t * f.W * 34)) + k * 2); if (x === x0) c.moveTo(x, Y); else c.lineTo(x, Y); } c.stroke(); } }
function nwBendDraw(c, r, q) {
  const T = q.t, b = T.b, w = Math.max(8, b[2] - b[0]), h = Math.max(8, b[3] - b[1]), t = r.calm ? 0 : r.t, V = nwWindAt(r, nwMid(q)), s = Math.sign(V), v = Math.abs(V);
  if (T.k === 'tree') { const A = 0.24 * h * (1 - Math.exp(-Math.pow(v / 12, 2))), g = 1.2 * Math.min(1, v / 3); nwBent(c, r, T.s, (x, y) => { const z = clamp((b[3] - y) / h, 0, 1), k = Math.pow(z, 1.7); return [x + k * (s * A * (1 + 0.22 * Math.sin(t * 2.1)) + g * (0.8 + v * 0.22) * Math.sin(t * 6 + x * 0.09 + y * 0.13)), y + k * k * 0.18 * A + k * g * 0.7 * Math.sin(t * 7.3 + x * 0.12)]; }); return; }
  if (T.k === 'flag') {
    if (q.pole === undefined) { let best = null; for (const i of T.s) { const P = strokePts(r.st[i].p), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), W1 = Math.max(...xs) - Math.min(...xs), H1 = Math.max(...ys) - Math.min(...ys); if (H1 > 0.55 * h && W1 < 0.22 * H1 && (!best || H1 > best[1])) best = [(Math.max(...xs) + Math.min(...xs)) / 2 - r.at[0], H1, i]; } q.pole = best || null; } const px = q.pole ? q.pole[0] : b[0], side = b[2] - px >= px - b[0] ? 1 : -1, d1 = Math.max(10, side > 0 ? b[2] - px : px - b[0]), face = q.face == null ? 1 : q.face, amp = Math.min(0.09 * d1, 1.2 * v) * Math.min(1, v / 1.5), cloth = T.s.filter((i) => !q.pole || i !== q.pole[2]); if (q.pole) nwBlit(c, nwSprite(r, q, 'r', [q.pole[2]])); nwBent(c, r, cloth, (x, y) => { const d = Math.abs(x - px) / d1; return [px + (x - px) * side * (v > 0.2 ? face : side), y + d * amp * Math.sin(d * 7 - t * (3 + 0.7 * v)) + (v < 1.5 ? d * d * d1 * 0.35 * (1 - v / 1.5) : 0)]; }); return;
  }
  const m = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], k = Math.min(1, v / 5); c.translate(m[0] + s * k * 10 * Math.sin(t * 1.3), m[1] + k * 9 * Math.sin(t * 1.9)); c.rotate(k * 0.12 * Math.sin(t * 1.6)); c.translate(-m[0], -m[1]); nwBlit(c, nwSprite(r, q, 'a', T.s));
}
function nwDraw(r, dt) { const cv = r.cv, f = r.f; if (!cv) return; const w = cv.clientWidth || f.w, sc = Math.max(0.1, (S.base || 1) * (S.zoom || 1)), dpr = Math.min(2.5, (window.devicePixelRatio || 1) * Math.max(1, sc), Math.sqrt(1.3e6 / (w * w * f.h / f.w))), X = Math.round(w * dpr), Y = Math.round(w * dpr * f.h / f.w); if (cv.width !== X || cv.height !== Y) { cv.width = X; cv.height = Y; } r.k = X / f.w; const c = cv.getContext('2d'); c.setTransform(r.k, 0, 0, r.k, 0, 0); nwPaint(c, r, dt || 0); r.n = (r.n || 0) + 1; if (r.out && (!dt || r.n % 12 === 0)) r.out(); }
function nwRedraw() { for (const r of NWR.values()) if (r.cv && r.cv.isConnected) nwDraw(r, 0); }
/* thirty pictures a second are enough */
function nwTick(ts) {
  nwRaf = 0; if (nwLast && ts - nwLast < 30) { nwRaf = requestAnimationFrame(nwTick); return; } const dt = nwLast ? Math.min(0.05, (ts - nwLast) / 1000) : 1 / 30; nwLast = ts; let any = false; const wait = S.penDown > 0 || (typeof flowMoving === 'function' && flowMoving());
  for (const [id, r] of NWR) { if (!r.cv || !r.cv.isConnected) { if (!findItem(id)) NWR.delete(id); continue; } if (!r.on) continue; if ((wait && !r.held) || offView(r.cv)) { any = true; continue; } let live = false; for (let i = 0; i < 3; i++) live = nwStep(r, dt / 3) || live; if (r.held) live = true; r.on = live; any = any || live; nwDraw(r, dt); if (!live && r.out) r.out(); }
  if (any) nwRaf = requestAnimationFrame(nwTick); else nwLast = 0;
}
function nwGo(r) { r.on = true; if (!nwRaf) { nwLast = 0; nwRaf = requestAnimationFrame(nwTick); } }
const nwMine = (it) => !S.present && !S.show && !(typeof pageLock === 'function' && pageLock()) && !(it.by === 'teacher' && isStudentSide()) && !(typeof zoPin === 'function' && zoPin(it));
function nwKeep(r) { const it = findItem(r.id); if (!it || !nwMine(it)) return; const before = clone(S.page.items || []), items = clone(before), x = items.find((t) => t.id === r.id), f = clone(r.f); if (JSON.stringify(f) === JSON.stringify(it.nmd)) return; x.nmd = f; x.svg = nwStill(x); r.saved = JSON.stringify(nwClean(f, r.st.length)); const d = itemsEl.querySelector('.item[data-id="' + r.id + '"]'); if (d) d._sig = JSON.stringify(Object.assign({}, x, { x: 0, y: 0, w: 0 })); setItems(items, before); }
function nwBuild(d, it) {
  const dr = it.dr || {}, st = (Array.isArray(dr.s) ? dr.s : []).slice(0, 80), ok = st.every((s) => s && Array.isArray(s.p) && s.p.length >= 3 && s.p.length < 30000 && s.p.every((v) => typeof v === 'number' && isFinite(v))), f = ok && isFinite(dr.x) && isFinite(dr.y) ? nwClean(it.nmd, st.length) : null; if (!f) { d.innerHTML = cleanSvg(it.svg) || ''; return; } nwCss(); d.innerHTML = ''; d.classList.add('nmdbox', 'live', 'no-ink'); d.classList.remove('modwait'); d.style.minHeight = '';
  const js = JSON.stringify(f); let r = NWR.get(it.id); if (!r || r.saved !== js) { r = { id: it.id, saved: js, f, st, at: [+dr.x, +dr.y] }; nwStart(r); NWR.set(it.id, r); } r.st = st; r.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; const cv = document.createElement('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', it.alt || ''); cv.height = Math.round(300 * f.h / f.w); d.appendChild(cv); r.cv = cv; r.out = r.bar = null; if (!S.present && !S.show) nwStrip(d, r); nwBind(cv, it, r); nwDraw(r, 0); if (!it.still) nwGo(r);
}
/* a thing is dragged with a finger or the mouse: the ice nearer to the fire, the magnet to the nail, the water onto the flame */
function nwBind(cv, it, r) {
  const at = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * r.f.w / (b.width || 1), (e.clientY - b.top) * r.f.h / (b.height || 1)]; }, hot = (e) => { if (S.present || S.show || it.still || r.held || e.pointerType === 'pen' || /^(lasso|eraser|laser)$/.test(S.tool) || (S.sel && S.sel.items.includes(it.id)) || (e.pointerType === 'touch' && S.penDown > 0)) return null; const p = at(e), m = 10; return r.X.slice().reverse().find((q) => { const b = q.t.b, x = q.t.x + q.x, y = q.t.y + q.y - (q.up || 0); return !(q.back > 0) && q.r !== 'turn' && !(q.r === 'ice' && q.s <= 0) && p[0] > b[0] + x - m && p[0] < b[2] + x + m && p[1] > b[1] + y - m && p[1] < b[3] + y + m; }) || null; };
  cv.addEventListener('pointerdown', (e) => { if (e.button) return; const q = hot(e); if (!q || r.X.length < 2 && q.r !== 'light') return; e.stopPropagation(); e.preventDefault(); const id = e.pointerId, p = at(e), x0 = q.x, y0 = q.y; let on = false; try { cv.setPointerCapture(id); } catch (x) { /* fine */ } const b = q.t.b;
    const move = (v) => { if (v.pointerId !== id) return; v.stopPropagation(); const o = at(v); if (!on && Math.hypot(o[0] - p[0], o[1] - p[1]) < 6) return; on = true; r.held = q; q.held = true; q.vx = q.vy = q.up = q.th = 0; q.x = clamp(x0 + o[0] - p[0], 2 - b[0] - q.t.x, r.f.w - 2 - b[2] - q.t.x); q.y = clamp(y0 + o[1] - p[1], 2 - b[1] - q.t.y, r.f.h - 2 - b[3] - q.t.y); nwGo(r); }, up = (v) => { if (v.pointerId !== id) return; for (const [n, fn] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) cv.removeEventListener(n, fn); r.held = null; q.held = false; if (!on) return; q.t.x += q.x; q.t.y += q.y; q.x = q.y = 0; nwPace(r); nwKeep(r); nwGo(r); }; cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); });
  cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) cv.style.cursor = hot(e) ? 'grab' : ''; });
}

/* ---------- the strip: comes with a tap on the picture (plainBox in the page) ---------- */
const nwU = (v, u) => fmtNum(Number(v.toPrecision(2))) + '\u00A0' + u, nwLen = (m) => (m < 1 ? nwU(m * 100, 'cm') : nwU(m, 'm')), nwCalled = (t) => { const k = nwIs(t.k) ? t.k : Object.keys(NMT).find((x) => NMT[x].mat && NMT[x].m === t.m); return k ? (UI_LANG === 'th' ? NMT[k].th[0] : NMT[k].en[0]) : ''; };
const nwClock = (s) => { const m = Math.round(s / 60); return s < 90 ? Math.round(s) + '\u00A0วินาที' : m < 90 ? m + '\u00A0นาที' : nwU(s / 3600, 'ชั่วโมง'); }, nwWatt = (kW) => (kW < 1 ? nwU(kW * 1000, 'W') : nwU(kW, 'kW'));
function nwTell(r) {
  const f = r.f, big = [], low = [], has = (k) => r.X.some((q) => q.r === k), out = f.out && r.X.some((q) => q.src && q.R.wet), burns = r.X.some((q) => q.src && !(f.out && q.R.wet)); let named = 0;
  for (const q of r.X) { const n = nwCalled(q.t); if (q.src) big.push(f.out && q.R.wet ? n + ' ดับแล้ว' : n + (q.t.k === 'lamp' ? ' แบบไส้' : '') + ' ให้ความร้อนราว ' + nwWatt(q.src.Q));
    if (q.r === 'ice') { const L = q.t.L || 0.03, a = nwAt(r, q), t = nwIceTime(q.s, f.Ta + a.dT, a.E, a.u); big.push(q.s <= 0 ? n + ' ละลายหมดแล้ว รับความร้อนไป ' + nwU(NW_MAT.ice[0] * L * L * L * NW_LF / 1000, 'kJ') : n + ' ' + nwU(NW_MAT.ice[0] * q.s * q.s * q.s * 1000, 'g') + (burns ? ' ห่างไฟ ' + nwLen(a.near) : '') + ' ได้ความร้อน ' + nwU(nwIceIn(q.s, f.Ta + a.dT, a.E, a.u), 'W') + ' ละลายหมดในราว ' + nwClock(t)); }
    if (burns && (q.r === 'mat' || q.fe) && named++ < 4) { const L = q.lim && q.T > q.lim[0] - 2 ? q.lim : null; big.push(n + ' อุณหภูมิ ' + (L ? 'ราว ' + L[0] : Math.round(q.T)) + '\u00A0°C' + (L ? [' เริ่มหลอมเหลว', ' เริ่มไหม้', ' เริ่มอ่อนตัว'][L[1]] : '')); } if (q.fe && r.X.some((s) => s.r === 'magnet')) big.push(n + (q.stuck ? ' ติดแม่เหล็กแล้ว' : ' ถูกดึงด้วยแรงราว ' + (q.pull >= 0.01 ? nwU(q.pull, 'เท่า') + 'ของน้ำหนัก' : 'น้อยมาก') + (q.pull < NW_MU ? ' ยังไม่พอชนะแรงเสียดทาน ลากเข้าใกล้อีก' : ''))); else if (q.r === 'mat' && r.X.some((s) => s.r === 'magnet')) big.push(n + ' ไม่ถูกดูด');
    if (q.r === 'light' || (q.r === 'mat' && has('fan'))) big.push(n + ' เริ่มปลิวเมื่อลมเร็วราว ' + nwU(nwLift(q.load), 'm/s')); if (q.r === 'turn') { const g = nwSpin(r, q); big.push(!g.w ? (g.on === 'over' ? 'ลมแรงเกินไป กังหันหยุดเพื่อความปลอดภัย' : 'ช้าเกินไป ยังไม่หมุน') : 'หมุนราว ' + nwU(g.w * 60 / (2 * Math.PI), 'รอบต่อนาที') + (g.P ? ' กำลังที่ได้ราว ' + (g.P >= 1e6 ? nwU(g.P / 1e6, 'MW') : nwWatt(g.P / 1000)) : '')); } }
  if (out) low.push('น้ำ 1\u00A0kg ที่กลายเป็นไอรับความร้อนไปราว ' + nwU(nwSteam(f.Ta) / 1e6, 'MJ') + ' ไฟจากน้ำมันหรือไฟฟ้าห้ามใช้น้ำดับ'); if (has('heat')) low.push('ภาพไม่ตามสเกล คิดว่า' + r.X.filter((q) => q.src).slice(0, 1).map((q) => nwCalled(q.t) + 'สูง ' + nwLen(q.R.H)).join('') + ' ระยะอื่นคิดตามนั้น'); if (has('ice')) low.push('คิดเป็นก้อนลูกบาศก์กว้าง ' + nwLen(r.X.find((q) => q.r === 'ice').t.L || 0.03) + ' ในอากาศ ไม่นับความร้อนจากพื้นที่วาง'); if (r.fast > 1 && r.X.some((q) => q.r === 'ice' || (burns && q.r === 'mat'))) low.push('เวลาเร็วกว่าจริง ' + r.fast + '\u00A0เท่า'); if (has('heat')) low.push('เปลวและควันไม่ได้เร่ง');
  if (has('magnet') && r.X.some((q) => q.fe)) low.push('คิดเหมือนมองจากด้านบน วางบนโต๊ะ แม่เหล็กยาว ' + nwLen(0.05) + ' ค่าแรงเป็นค่าประมาณ ภาพช้ากว่าจริง'); if (has('light')) low.push('ภาพช้ากว่าจริง การพลิกตัวทำให้ดูเท่านั้น'); if (has('turn')) { const q = r.X.find((x) => x.r === 'turn'); low.push(q.t.k === 'waterwheel' ? 'คิดว่าขอบกังหันเร็วครึ่งหนึ่งของน้ำ' : 'ลมพัดเข้าหาหน้าใบพัด ค่าโดยประมาณ' + (q.t.r && !q.t.r.d ? ' รูปไม่บอกว่าหมุนทางไหน จึงให้หมุนตามเข็มนาฬิกา' : '')); } if (f.un) low.push('ความเร็วที่เขียนไว้ยังไม่ได้อ่าน'); return [big, low];
}
function nwStrip(d, r) {
  const s = document.createElement('div'); s.className = 'nws no-ink'; for (const e of ['pointerdown', 'pointerup']) s.addEventListener(e, (x) => x.stopPropagation()); const has = (k) => r.X.some((q) => q.r === k), f = r.f, redo = () => { nwPace(r); nwGo(r); nwDraw(r, 0); };
  const slide = (k, name, a, b, st, say) => { const l = document.createElement('label'), t = document.createElement('span'), g = document.createElement('input'), o = document.createElement('output'); t.textContent = name; g.type = 'range'; g.min = a; g.max = b; g.step = st; g.dataset.k = k; g.value = f[k]; o.textContent = say(f[k]); g.oninput = () => { f[k] = +g.value; if (k === 'W') delete f.un; o.textContent = say(f[k]); redo(); }; g.onchange = () => nwKeep(r); l.append(t, g, o); s.appendChild(l); };
  const way = (v) => (Math.abs(v) < 0.05 ? 'นิ่ง' : nwU(Math.abs(v), 'm/s') + (v > 0 ? ' ไปทางขวา' : ' ไปทางซ้าย')), wheel = r.X.some((q) => q.t.k === 'waterwheel'); if (wheel) slide('W', 'กระแสน้ำ', -4, 4, 0.1, way); else if (has('turn') && !has('fan')) slide('W', 'ความเร็วลม', 0, 20, 0.5, (v) => nwU(v, 'm/s')); else if (has('fan') || has('light') || has('bend') || has('heat') || has('ice')) slide('W', 'ลม', -20, 20, 0.5, way);
  if (has('turn')) slide('D', wheel ? 'กังหันกว้าง' : 'ใบพัดกว้าง', 1, wheel ? 12 : 150, 1, (v) => nwU(v, 'm')); if (has('ice') || has('heat')) slide('Ta', 'อุณหภูมิห้อง', 5, 45, 1, (v) => v + '\u00A0°C');
  const but = (k, name, fn, on) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = name; if (on != null) b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.onclick = () => fn(b); s.appendChild(b); return b; };
  if (r.X.some((q) => q.src && q.R.wet)) { const b = but('out', '', () => nwOut(r, !f.out) || nwGo(r)); (r.bar = () => { b.textContent = f.out ? 'จุดไฟ' : 'ราดน้ำ'; })(); } if (has('magnet')) for (const [v, n] of [[0, 'แม่เหล็กแรงสูง'], [1, 'แม่เหล็กธรรมดา']]) but('g' + v, n, () => { if (v) f.g = 1; else delete f.g; s.querySelectorAll('[data-k^="g"]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.k === 'g' + (f.g ? 1 : 0) ? 'true' : 'false')); nwKeep(r); redo(); }, !!f.g === !!v); if (has('turn') && !wheel) but('rev', 'กลับทางหมุน', () => { if (f.rev) delete f.rev; else f.rev = 1; nwKeep(r); redo(); });
  if (has('ice') || has('light') || (has('magnet') && r.X.some((q) => q.fe))) but('again', 'เริ่มใหม่', () => { nwStart(r); redo(); }); const p = document.createElement('p'); s.appendChild(p); let was = ''; r.out = () => { const T = nwTell(r), j = JSON.stringify(T); if (j === was) return; was = j; p.textContent = ''; p.hidden = !T[0].length && !T[1].length; for (const x of T[0]) { const b = document.createElement('b'); b.textContent = x; p.appendChild(b); } const m = document.createElement('small'); for (const x of T[1]) { const i = document.createElement('span'); i.textContent = x; m.append(i, ' '); } p.appendChild(m); }; d.appendChild(s);
}
function nwCss() {
  if ($('#nwCss')) return; const s = document.createElement('style'); s.id = 'nwCss';
  s.textContent = '.item.nmdbox{padding:0;font-family:var(--ui);line-height:1.35}.nmdbox canvas{display:block;width:100%;height:auto;touch-action:none}.nmdbox .nws{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:15.5px}.nmdbox .nws label{display:flex;align-items:center;gap:8px;white-space:nowrap;flex:1 1 290px;min-width:0}.nmdbox .nws input{flex:1 1 90px;min-width:56px;height:44px;margin:0;accent-color:#2F4BB8;touch-action:none}.nmdbox .nws button{min-height:44px;font:600 15px/1.2 var(--ui);padding:0 14px;border-radius:12px;border:1.5px solid rgba(90,105,130,0.4);background:transparent;color:inherit}.nmdbox .nws button[aria-pressed="true"]{background:#2F4BB8;border-color:#2F4BB8;color:#FFFFFF}.nmdbox .nws p{flex:1 1 100%;margin:0}.nmdbox .nws p b{display:block;font-weight:600}.nmdbox .nws small{display:block;color:#5A6472;margin-top:3px}'; document.head.appendChild(s);
}
/* asked of the companion (palmove.js) or in words in the sheet. What is circled, or all the drawings of the page -> true when it was made */
async function nwAsk(mode, refs) { await need('naming'); const L = refs && refs.length ? refs : shownStrokes().filter((x) => x.layer !== 'teacher' && x.s && x.s.p && !x.s.on).map((x) => ({ layer: x.layer, id: x.s.id })), P = nwOnly(nwPlan(await NM.parts(L, [])), mode); if (!P) return false; return !!(await nwMake(P, {})); }
const NWH = { plan: nwPlan, only: nwOnly, make: nwMake, ask: nwAsk, read: nwRead, at: (id) => NWR.get(id), tell: nwTell, step: nwStep, draw: nwDraw };

