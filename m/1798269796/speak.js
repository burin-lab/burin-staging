/* BURIN part: speak (loaded when first used) */
/* ---------- reading aloud, and larger letters (task 8.7, switch "speak") ----------
   For people with weak sight, people who read slowly, and anyone whose eyes are busy. Three parts:
   1. words: what is written is turned into what a Thai teacher says ($\frac{1}{2}mv^2$, 9.8 m/s^2, H2SO4, พ.ศ. 2569, ๆ).
      All on the device, no AI. It is kept free of the page, so tests can go through hundreds of cases
   2. the voice: the one the device already has (speechSynthesis), phrase by phrase, with the phrase being read marked on
      the page or on the question, a small control, and every case in which it must fall silent
   3. larger letters for the app's own menus, sheets, questions and homework; never for what is on a page
   Nothing is sent anywhere by this part. ---------- */

/* ===== 1. words ===== */
const SK_DG = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const SK_PL = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];
const skAr = (s) => String(s).replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 0xE50));
/* a whole number in words; a code (leading zero, very long) digit by digit */
function skInt(s) {
  s = skAr(s).replace(/,/g, ''); if (/^0\d/.test(s) || s.length > 13) return Array.from(s, (c) => SK_DG[+c]).join(' ');
  if (s === '0') return SK_DG[0];
  if (s.length > 6) { const hi = s.slice(0, -6), lo = s.slice(-6).replace(/^0+/, ''); return skInt(hi) + 'ล้าน' + (lo ? (lo === '1' ? 'เอ็ด' : skInt(lo)) : ''); }
  let o = ''; const n = s.length;
  for (let i = 0; i < n; i++) {
    const d = +s[i], p = n - 1 - i; if (!d) continue;
    if (p === 1) o += d === 1 ? 'สิบ' : d === 2 ? 'ยี่สิบ' : SK_DG[d] + 'สิบ';
    else if (p === 0 && d === 1 && n > 1) o += 'เอ็ด';
    else o += SK_DG[d] + SK_PL[p];
  }
  return o;
}
function skNum(s) {
  s = skAr(s).replace(/,/g, ''); const p = s.split('.');
  return skInt(p[0] || '0') + p.slice(1).map((f, i) => 'จุด' + (p.length > 2 ? skInt(f) : Array.from(f, (c) => SK_DG[+c]).join(''))).join('');
}
const SK_LT = { a: 'เอ', b: 'บี', c: 'ซี', d: 'ดี', e: 'อี', f: 'เอฟ', g: 'จี', h: 'เอช', i: 'ไอ', j: 'เจ', k: 'เค', l: 'แอล', m: 'เอ็ม', n: 'เอ็น', o: 'โอ', p: 'พี', q: 'คิว', r: 'อาร์', s: 'เอส', t: 'ที', u: 'ยู', v: 'วี', w: 'ดับเบิลยู', x: 'เอกซ์', y: 'วาย', z: 'แซด' };
const skSpell = (s) => Array.from(s, (c) => SK_LT[c.toLowerCase()] || (/\d/.test(c) ? SK_DG[+c] : c)).join(' ');
const SK_GK = { alpha: 'แอลฟา', beta: 'บีตา', gamma: 'แกมมา', delta: 'เดลตา', epsilon: 'เอปไซลอน', varepsilon: 'เอปไซลอน', zeta: 'ซีตา', eta: 'อีตา', theta: 'ทีตา', vartheta: 'ทีตา', iota: 'ไอโอตา', kappa: 'แคปปา', lambda: 'แลมบ์ดา', mu: 'มิว', nu: 'นิว', xi: 'ไซ', pi: 'พาย', varpi: 'พาย', rho: 'โร', varrho: 'โร', sigma: 'ซิกมา', varsigma: 'ซิกมา', tau: 'เทา', upsilon: 'อิปไซลอน', phi: 'ฟาย', varphi: 'ฟาย', chi: 'ไค', psi: 'พซาย', omega: 'โอเมกา' };
const SK_GC = { 'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta', 'ε': 'epsilon', 'ζ': 'zeta', 'η': 'eta', 'θ': 'theta', 'κ': 'kappa', 'λ': 'lambda', 'μ': 'mu', 'µ': 'mu', 'ν': 'nu', 'ξ': 'xi', 'π': 'pi', 'ρ': 'rho', 'σ': 'sigma', 'τ': 'tau', 'φ': 'phi', 'ϕ': 'phi', 'χ': 'chi', 'ψ': 'psi', 'ω': 'omega', 'Γ': 'Gamma', 'Δ': 'Delta', '∆': 'Delta', 'Θ': 'Theta', 'Λ': 'Lambda', 'Π': 'Pi', 'Σ': 'Sigma', 'Φ': 'Phi', 'Ψ': 'Psi', 'Ω': 'Omega', 'Ω': 'Omega' };

/* ----- units ----- */
const SK_UB = { m: 'เมตร', s: 'วินาที', g: 'กรัม', N: 'นิวตัน', J: 'จูล', W: 'วัตต์', Pa: 'ปาสกาล', Hz: 'เฮิรตซ์', V: 'โวลต์', A: 'แอมแปร์', 'Ω': 'โอห์ม', C: 'คูลอมบ์', F: 'ฟารัด', H: 'เฮนรี', T: 'เทสลา', Wb: 'เวเบอร์', K: 'เคลวิน', mol: 'โมล', L: 'ลิตร', l: 'ลิตร', eV: 'อิเล็กตรอนโวลต์', cal: 'แคลอรี', Wh: 'วัตต์ชั่วโมง', B: 'ไบต์', b: 'บิต', M: 'โมลาร์', Bq: 'เบ็กเคอเรล', Sv: 'ซีเวิร์ต', Gy: 'เกรย์', cd: 'แคนเดลา', lm: 'ลูเมน', lx: 'ลักซ์', bar: 'บาร์' };
const SK_UP = { k: 'กิโล', M: 'เมกะ', G: 'จิกะ', T: 'เทระ', h: 'เฮกโต', d: 'เดซิ', c: 'เซนติ', m: 'มิลลิ', 'μ': 'ไมโคร', u: 'ไมโคร', n: 'นาโน', p: 'พิโก', f: 'เฟมโต' };
const SK_UX = { min: 'นาที', h: 'ชั่วโมง', hr: 'ชั่วโมง', hrs: 'ชั่วโมง', sec: 'วินาที', day: 'วัน', yr: 'ปี', year: 'ปี', atm: 'บรรยากาศ', mmHg: 'มิลลิเมตรปรอท', rad: 'เรเดียน', rev: 'รอบ', rpm: 'รอบต่อนาที', dB: 'เดซิเบล', '°C': 'องศาเซลเซียส', '°F': 'องศาฟาเรนไฮต์', '°': 'องศา', '%': 'เปอร์เซ็นต์', kph: 'กิโลเมตรต่อชั่วโมง', 'Å': 'อังสตรอม', ft: 'ฟุต', lb: 'ปอนด์', cc: 'ซีซี', ha: 'เฮกตาร์', u: 'ยู', pH: 'พีเอช', molar: 'โมลาร์', ly: 'ปีแสง', AU: 'หน่วยดาราศาสตร์', cm: 'เซนติเมตร' };
const SK_LEN = /^(m|km|cm|mm|μm|um|nm|dm|ft|pm)$/;
function skUnit1(u) {
  if (Object.prototype.hasOwnProperty.call(SK_UX, u)) return SK_UX[u]; if (Object.prototype.hasOwnProperty.call(SK_UB, u)) return SK_UB[u];
  const p = u[0], r = u.slice(1); if (r && SK_UP[p] && Object.prototype.hasOwnProperty.call(SK_UB, r) && !/^(Wb|cd|lx|bar)$/.test(r)) { if ((r === 'B' || r === 'b') && !/[kMGT]/.test(p)) return null; return SK_UP[p] + SK_UB[r]; }
  return null;
}
const SK_SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+', 'ⁿ': 'n' };
const skSup = (s) => s.replace(/[⁰¹²³⁴-⁹⁻⁺ⁿ]+/g, (x) => '^{' + Array.from(x, (c) => SK_SUP[c]).join('') + '}').replace(/[₀-₉]+/g, (x) => '_{' + Array.from(x, (c) => String(c.charCodeAt(0) - 0x2080)).join('') + '}');
/* m/s^2, kg·m/s, W m^{-2} K^{-1}, J/(kg·K): in words, or null when it is not made of units only */
function skUnit(s) {
  s = skSup(String(s).trim()).replace(/[µ]/g, 'μ').replace(/Ω/g, 'Ω').replace(/−/g, '-').replace(/\^\{([^{}]*)\}/g, '^$1').replace(/[()]/g, ''); if (!s || s.length > 40) return null;
  const T = s.split(/(\s*\/\s*|\s*[·⋅*]\s*|\s+)/); let o = '', per = false, n = 0;
  for (let i = 0; i < T.length; i++) {
    const t = T[i]; if (i % 2) { if (/\//.test(t)) per = true; continue; } if (!t) { if (i === 0 && per === false) continue; return null; }
    const m = /^([A-Za-zμΩ°Å%]+)(?:\^?(-?\d+))?$/.exec(t); if (!m) return null; const w = skUnit1(m[1]); if (!w) return null;
    let e = m[2] ? +m[2] : 1, neg = e < 0; e = Math.abs(e); if (e > 9 || !e) return null;
    const v = e === 1 ? w : SK_LEN.test(m[1]) && e < 4 ? (e === 2 ? 'ตาราง' : 'ลูกบาศก์') + w : w + (e < 4 ? 'กำลัง' : 'ยกกำลัง') + SK_DG[e];
    o += (per && !neg) || (neg && !per) ? (n || neg ? 'ต่อ' : '') + v : v; per = false; n++;
  }
  return n ? o : null;
}

/* ----- substances: letter by letter, small numbers the way chemistry teachers say them ----- */
const SK_EL = new Set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am'.split(' '));
const SK_EN = ['ซีโร', 'วัน', 'ทู', 'ทรี', 'โฟร์', 'ไฟว์', 'ซิกซ์', 'เซเวน', 'เอต', 'ไนน์', 'เทน', 'อีเลฟเวน', 'ทเวลฟ์'];
const SK_ST = { s: 'ของแข็ง', l: 'ของเหลว', g: 'แก๊ส', aq: 'ละลายน้ำ' };
const skEn = (n) => SK_EN[+n] || skInt(n);
/* the parts of a formula written on one line, or null. sure: written as chemistry (\ce) */
function skChem(s, sure) {
  s = skSup(String(s)).replace(/−/g, '-').replace(/[{}]/g, '').replace(/_/g, '');
  const m = /^(\d+(?:\/\d+)?)?((?:[A-Z][a-z]?\d*|\((?:[A-Z][a-z]?\d*)+\)\d*|·\d*(?=[A-Z]))+?)(\^?\d*[+-]{1,3})?(\((?:s|l|g|aq)\))?$/.exec(s); if (!m) return null;
  let body = m[2], ch = (m[3] || '').replace('^', ''), hat = /\^/.test(m[3] || ''); const els = body.match(/[A-Z][a-z]?/g) || [], two = els.length > 1, num = /\d/.test(body);
  if (els.some((e) => !SK_EL.has(e)) || (!sure && two && /^(?:[A-Z]\d)+$/.test(body) && !/[HCON]/.test(body))) return null;
  /* one capital with a number is a name (P1, B12), unless it is a gas everybody writes so */
  if (!sure) { if (!two && !ch && !(num && /^(H|O|N|F|Cl|Br|I)[23]$/.test(body))) return null; if (!two && ch && !/^(H|K|I|F|O|S|N|[A-Z][a-z])\d?$/.test(body)) return null; if (two && !num && !ch && !/[a-z]/.test(body)) return null; if (two && !num && !ch && /^(In|As|At|No|He|Is|Be|Am)/.test(body)) return null; }
  /* Fe2+ and SO42-: the last figure belongs to the charge */
  if (ch && !hat && !/\d/.test(ch)) { const q = two ? /^(.*\d)(\d)$/.exec(body) : /^([A-Z][a-z]?)(\d)$/.exec(body); if (q) { body = q[1]; ch = q[2] + ch; } }
  const o = []; if (m[1]) o.push(/\//.test(m[1]) ? 'เศษ' + skInt(m[1].split('/')[0]) + 'ส่วน' + skInt(m[1].split('/')[1]) : skInt(m[1]));
  body.replace(/[A-Z][a-z]?|\d+|[()·]/g, (t) => { if (/^\d/.test(t)) o.push(skEn(t)); else if (t === '(') o.push('วงเล็บ'); else if (t === ')') o.push('ปิดวงเล็บ'); else if (t === '·') o.push('ดอต'); else o.push(skSpell(t)); return ''; });
  if (ch) { const d = /^\d+/.exec(ch); if (d && d[0] !== '1') o.push(skEn(d[0])); o.push(/-/.test(ch) ? (ch.replace(/\d/g, '').length === 2 ? 'ทู ลบ' : 'ลบ') : (ch.replace(/\d/g, '').length === 2 ? 'ทู บวก' : 'บวก')); }
  if (m[4]) o.push(SK_ST[m[4].slice(1, -1)]);
  return o.join(' ');
}
/* 2H2 + O2 -> 2H2O typed on the line: said as chemistry when every part is a substance and one of them has a small number */
function skCeq(t) {
  const u = skSup(t).replace(/_\{(\d+)\}/g, '$1').replace(/-->|⟶|→|=(?!>)/g, '->').replace(/⇌|<->/g, '<=>').replace(/(\d) (?=[A-Z(])/g, '$1').replace(/\s*(\+|<=>|->)\s*/g, ' $1 ');
  const L = u.split(' ').filter((x) => x && !/^(\+|->|<=>)$/.test(x)); return L.every((x) => skChem(x, true)) && L.some((x) => /[A-Z][a-z]?\d/.test(x) && skChem(x, false)) ? skCe(u) : null;
}
/* the inside of \ce{...} */
function skCe(s) {
  return String(s).trim().replace(/([^\s+])\s*(<=>|<->|->|→|⇌)/g, '$1 $2 ').split(/\s+/).filter(Boolean).map((t) => {
    if (/^(->|→)/.test(t)) return 'ได้เป็น'; if (/^(<=>|<->|⇌)/.test(t)) return 'ผันกลับได้เป็น'; if (t === '+') return 'บวก'; if (/^\d+$/.test(t)) return skInt(t); if (t === '^') return 'เกิดแก๊ส'; if (t === 'v') return 'ตกตะกอน';
    if (/^\((s|l|g|aq)\)$/.test(t)) return SK_ST[t.slice(1, -1)]; if (/^e\^?-$/.test(t)) return 'อิเล็กตรอน';
    return skChem(t, true) || skFlat(t);
  }).join(' ');
}

/* ----- mathematics written in TeX ----- */
const SK_FN = { sin: 'ไซน์', cos: 'โคไซน์', tan: 'แทนเจนต์', cot: 'โคแทนเจนต์', sec: 'ซีแคนต์', csc: 'โคซีแคนต์', cosec: 'โคซีแคนต์', arcsin: 'อาร์กไซน์', arccos: 'อาร์กโคไซน์', arctan: 'อาร์กแทนเจนต์', sinh: 'ไซน์ไฮเพอร์โบลิก', cosh: 'โคไซน์ไฮเพอร์โบลิก', tanh: 'แทนเจนต์ไฮเพอร์โบลิก', log: 'ล็อก', ln: 'แอล เอ็น', exp: 'เอกซ์โพเนนเชียล', det: 'ดีเทอร์มิแนนต์', max: 'ค่าสูงสุดของ', min: 'ค่าต่ำสุดของ', gcd: 'หารร่วมมากของ', dim: 'มิติของ' };
const SK_OP = { '+': 'บวก', '-': 'ลบ', '−': 'ลบ', '=': 'เท่ากับ', '<': 'น้อยกว่า', '>': 'มากกว่า', '*': 'คูณ', '×': 'คูณ', '÷': 'หาร', '·': 'คูณ', '±': 'บวกลบ', '≤': 'น้อยกว่าหรือเท่ากับ', '≥': 'มากกว่าหรือเท่ากับ', '≠': 'ไม่เท่ากับ', '≈': 'ประมาณ', '∝': 'แปรผันตรงกับ', '∞': 'อนันต์', '→': 'ไปเป็น', '⇒': 'ดังนั้น', '∴': 'ดังนั้น', '∈': 'เป็นสมาชิกของ', '∪': 'ยูเนียน', '∩': 'อินเตอร์เซกชัน', '∠': 'มุม', '△': 'สามเหลี่ยม', '⊥': 'ตั้งฉากกับ', '∥': 'ขนานกับ', '≅': 'เท่ากันทุกประการกับ', ':': 'ต่อ', '!': 'แฟกทอเรียล', '%': 'เปอร์เซ็นต์', '°': 'องศา', '∂': 'พาร์เชียล', '∇': 'เดล' };
const SK_CM = { times: 'คูณ', cdot: 'คูณ', ast: 'คูณ', div: 'หาร', pm: 'บวกลบ', mp: 'ลบบวก', le: 'น้อยกว่าหรือเท่ากับ', leq: 'น้อยกว่าหรือเท่ากับ', leqslant: 'น้อยกว่าหรือเท่ากับ', ge: 'มากกว่าหรือเท่ากับ', geq: 'มากกว่าหรือเท่ากับ', geqslant: 'มากกว่าหรือเท่ากับ', lt: 'น้อยกว่า', gt: 'มากกว่า', ll: 'น้อยกว่ามาก', gg: 'มากกว่ามาก', ne: 'ไม่เท่ากับ', neq: 'ไม่เท่ากับ', approx: 'ประมาณ', simeq: 'ประมาณ', sim: 'คล้ายกับ', equiv: 'สมมูลกับ', cong: 'เท่ากันทุกประการกับ', propto: 'แปรผันตรงกับ', infty: 'อนันต์', to: 'ไปเป็น', rightarrow: 'ไปเป็น', longrightarrow: 'ไปเป็น', xrightarrow: 'ไปเป็น', leftarrow: 'มาจาก', leftrightarrow: 'ไปกลับ', rightleftharpoons: 'ผันกลับได้เป็น', Rightarrow: 'ดังนั้น', implies: 'ดังนั้น', Leftrightarrow: 'ก็ต่อเมื่อ', iff: 'ก็ต่อเมื่อ', therefore: 'ดังนั้น', because: 'เพราะว่า', in: 'เป็นสมาชิกของ', notin: 'ไม่เป็นสมาชิกของ', cup: 'ยูเนียน', cap: 'อินเตอร์เซกชัน', subset: 'เป็นสับเซตของ', subseteq: 'เป็นสับเซตของ', emptyset: 'เซตว่าง', varnothing: 'เซตว่าง', forall: 'สำหรับทุก', exists: 'มี', neg: 'นิเสธ', land: 'และ', wedge: 'และ', lor: 'หรือ', vee: 'หรือ', angle: 'มุม', measuredangle: 'มุม', triangle: 'สามเหลี่ยม', square: 'สี่เหลี่ยม', parallel: 'ขนานกับ', perp: 'ตั้งฉากกับ', degree: 'องศา', circ: 'วงกลม', partial: 'พาร์เชียล', nabla: 'เดล', hbar: 'เอชบาร์', ell: 'แอล', Re: 'ส่วนจริงของ', Im: 'ส่วนจินตภาพของ', prime: 'ไพรม์', star: 'สตาร์', mid: 'โดยที่', setminus: 'ลบ', ldots: 'ไปเรื่อยจนถึง', cdots: 'ไปเรื่อยจนถึง', dots: 'ไปเรื่อยจนถึง', vdots: '', ddots: '', '%': 'เปอร์เซ็นต์', '&': 'และ', '#': '', '$': 'ดอลลาร์' };
const SK_AC = { vec: 1, overrightarrow: 1, overrightharpoon: 1, hat: 'แฮต', widehat: 'แฮต', bar: 'บาร์', overline: 'บาร์', dot: 'ดอต', ddot: 'ดับเบิลดอต', tilde: 'ทิลดา', widetilde: 'ทิลดา' };
const SK_DROP = /^(left|right|big|Big|bigg|Bigg|bigl|bigr|Bigl|Bigr|displaystyle|textstyle|scriptstyle|limits|nolimits|,|;|:|!|quad|qquad| |hspace|vspace|nonumber|boldsymbol|mathbf|mathit|mathbb|mathcal|mathsf|bf|it|bm|boxed|underline|cancel|phantom|hfill|small|large)$/;
function skTexParse(src, depth) {
  depth = depth || 0;
  const s = src.replace(/\{,\}/g, ',').replace(/\\(?:right|left)\s*\./g, ' ').replace(/~/g, ' '); let i = 0;
  const raw = () => { while (s[i] === ' ') i++; if (s[i] !== '{') { if (s[i] === '\\') { const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i)); i += m ? m[0].length : 1; return m ? m[0] : ''; } return s[i++] || ''; } let d = 0; const a = i; for (; i < s.length; i++) { if (s[i] === '\\') { i++; continue; } if (s[i] === '{') d++; else if (s[i] === '}' && !--d) { i++; break; } } return s.slice(a + 1, d ? i : i - 1); };
  const sub = (t) => (depth > 12 ? [] : skTexParse(t, depth + 1));
  const out = [];
  while (i < s.length) {
    const c = s[i]; let a = null;
    if (/\s/.test(c) || c === '}') { i++; continue; }
    if (c === '{') { a = { t: 'g', l: sub(raw()) }; }
    else if (c === '^' || c === '_') { i++; const r = raw(), b = out[out.length - 1]; if (b && !b[c] && b.t !== 'o') { b[c] = sub(r); b[c + 'r'] = r; } else if (b && b.t === 'o' && b.big && !b[c]) { b[c] = sub(r); } else { const e = { t: 'e' }; e[c] = sub(r); e[c + 'r'] = r; out.push(e); } continue; }
    else if (c === "'" || c === '′') { i++; const b = out[out.length - 1]; if (b) b.pr = (b.pr || 0) + 1; continue; }
    else if (/[0-9๐-๙]/.test(c)) { const m = /^(?:[0-9๐-๙]{1,3}(?:,[0-9]{3})+(?![0-9])|[0-9๐-๙]+)(?:\.[0-9๐-๙]+)?/.exec(s.slice(i)); i += m[0].length; a = { t: 'n', s: m[0] }; }
    else if (/[A-Za-z]/.test(c)) { i++; a = { t: 'v', s: c }; }
    else if (/[\u0E00-\u0E7F]/.test(c)) { const m = /^[\u0E00-\u0E7F.\s]+/.exec(s.slice(i)); i += m[0].length; a = { t: 'x', s: m[0] }; }
    else if (SK_GC[c]) { i++; a = { t: 'k', s: SK_GC[c] }; }
    else if (c === '\\') {
      const m = /^\\([A-Za-z]+|.)\*?/.exec(s.slice(i)); if (!m) { i++; continue; } const k = m[1]; i += m[0].length;
      if (k === '\\') { a = { t: 'br' }; const sp = /^\s*\[[^\]]*\]/.exec(s.slice(i)); if (sp) i += sp[0].length; }
      else if (SK_DROP.test(k)) { if (/space$/.test(k)) raw(); continue; }
      else if (/^[dt]?frac$|^cfrac$/.test(k)) { const x = raw(), y = raw(); a = { t: 'f', a: sub(x), b: sub(y), ar: x, br: y }; }
      else if (k === 'binom' || k === 'dbinom') { const x = raw(), y = raw(); a = { t: 'bin', a: sub(x), b: sub(y) }; }
      else if (k === 'sqrt') { let n = ''; const q = /^\s*\[([^\]]*)\]/.exec(s.slice(i)); if (q) { n = q[1]; i += q[0].length; } a = { t: 'r', n: n ? sub(n) : null, a: sub(raw()) }; }
      else if (k === 'overset' || k === 'stackrel') { const x = raw(), y = raw(); a = /harpoon|arrow/.test(x) ? { t: 'a', k: 'vec', a: sub(y) } : { t: 'g', l: sub(y).concat(sub(x)) }; }
      else if (k === 'underset' || k === 'underbrace' || k === 'overbrace') { const x = raw(); a = { t: 'g', l: k === 'underset' ? sub(raw()) : sub(x) }; }
      else if (Object.prototype.hasOwnProperty.call(SK_AC, k)) a = { t: 'a', k: /arrow|harpoon/.test(k) ? 'vec' : k, a: sub(raw()) };
      else if (/^(mathrm|text|textrm|rm|mbox|textit|textbf|operatorname|mathop|si|unit|textsf)$/.test(k)) { const x = raw(); a = { t: 'x', s: x.replace(/\\[ ,;:!]/g, ' ').replace(/\\(?:cdot|times)\b\s*/g, '·').replace(/\\(?:mu|micro)\b\s*/g, 'μ').replace(/\\(?:Omega|ohm)\b\s*/g, 'Ω').replace(/\\degree\b\s*|\^\{?\\circ\}?\s*/g, '°'), rm: 1 }; }
      else if (k === 'ce') a = { t: 'ce', s: raw() };
      else if (k === 'color' || k === 'textcolor') { raw(); if (k === 'textcolor') a = { t: 'g', l: sub(raw()) }; }
      else if (k === 'begin') { const e = raw(); if (e === 'array') raw(); const z = s.indexOf('\\end{' + e + '}', i), t = s.slice(i, z < 0 ? s.length : z); i = z < 0 ? s.length : z + 6 + e.length; a = { t: 'env', k: e, rows: t.split(/\\\\(?:\s*\[[^\]]*\])?/).filter((r) => r.trim()).map((r) => r.split('&').map((q) => sub(q))) }; }
      else if (k === 'end') { raw(); continue; }
      else if (/^(sum|prod|int|iint|iiint|oint|lim)$/.test(k)) a = { t: 'o', big: k };
      else if (/^(lvert|rvert|vert|lVert|rVert|Vert|\|)$/.test(k)) a = { t: 'bar' };
      else if (/^(lbrace|\{|langle|lbrack|lfloor|lceil)$/.test(k)) a = { t: 'op', s: k === 'langle' ? '<' : '{' };
      else if (/^(rbrace|\}|rangle|rbrack|rfloor|rceil)$/.test(k)) a = { t: 'cl', s: k === 'rangle' ? '>' : '}' };
      else if (Object.prototype.hasOwnProperty.call(SK_FN, k)) a = { t: 'fn', s: k };
      else if (SK_GK[k] || SK_GK[k.toLowerCase()]) a = { t: 'k', s: k };
      else if (Object.prototype.hasOwnProperty.call(SK_CM, k)) a = { t: 'o', s: SK_CM[k], k };
      else { if (/^[A-Za-z]{3,}$/.test(k)) a = { t: 'x', s: k }; else continue; }
    }
    else if (c === '(' || c === '[') { i++; a = { t: 'op', s: c }; } else if (c === ')' || c === ']') { i++; a = { t: 'cl', s: c }; }
    else if (c === '|') { i++; a = { t: 'bar' }; } else if (c === '/') { i++; a = { t: 'sl' }; } else if (c === ',' || c === ';') { i++; a = { t: 'cm' }; } else if (c === '&') { i++; continue; } else if (c === '√') { i++; while (s[i] === ' ') i++; if (s[i] === '(') { let d = 0; const p = i; for (; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')' && !--d) { i++; break; } } a = { t: 'r', a: sub(s.slice(p + 1, i - 1)) }; } else { const m = /^(?:[\d.]+|[A-Za-zα-ω])/.exec(s.slice(i)); const x = m ? m[0] : ''; i += x.length; a = { t: 'r', a: sub(x) }; } }
    else { i++; if (SK_OP[c]) a = { t: 'o', s: SK_OP[c], k: c }; else if (c === '.') { if (out.length) a = { t: 'cm', dot: 1 }; } }
    if (a) out.push(a);
  }
  return out;
}
const skOne = (l) => l && l.length === 1 && !l[0]['^'] && !l[0]._ && /^[nvk]$/.test(l[0].t);
/* nothing added or taken away in it: may stand beside "ส่วน" without "เศษ" */
const skPlain = (l) => !!l && l.length > 0 && l.length <= 4 && l.every((x) => /^[nvkxa]$/.test(x.t));
function skMath(src) { return skList(skTexParse(String(src))).replace(/\s+/g, ' ').replace(/ ?, (?:, )*/g, ', ').replace(/^[ ,]+|[ ,]+$/g, ''); }
function skBase(a) {
  if (a.t === 'n') return skNum(a.s); if (a.t === 'v') return SK_LT[a.s.toLowerCase()]; if (a.t === 'k') return SK_GK[a.s] || SK_GK[a.s.toLowerCase()];
  if (a.t === 'g') return skList(a.l); if (a.t === 'ce') return skCe(a.s); if (a.t === 'fn') return SK_FN[a.s];
  if (a.t === 'r') { const n = a.n && a.n.length === 1 && a.n[0].t === 'n' ? a.n[0].s : ''; return 'รากที่' + (a.n ? (n ? skInt(n) : skList(a.n)) : 'สอง') + 'ของ ' + skList(a.a) + (skPlain(a.a) ? '' : ' ,'); }
  if (a.t === 'a') { const w = skList(a.a); return a.k === 'vec' ? 'เวกเตอร์' + w : /^(hat|widehat)$/.test(a.k) && skOne(a.a) && /^[ijkrnxyz]$/.test(a.a[0].s) ? 'เวกเตอร์หนึ่งหน่วย ' + w : a.k === 'overline' && a.a.length > 1 ? 'ส่วนของเส้นตรง ' + w : w + ' ' + SK_AC[a.k]; }
  if (a.t === 'bin') return 'การเลือก ' + skList(a.b) + ' จาก ' + skList(a.a);
  if (a.t === 'f') return skFrac(a); if (a.t === 'env') return skEnv(a); if (a.t === 'x') return skText(a.s); return '';
}
function skText(t) {
  t = String(t); const x = t.trim(); if (!x) return ''; if (/[\u0E00-\u0E7F]/.test(x)) return skFlat(x);
  const c = skChem(x.replace(/\s+/g, ''), false); if (c) return c; if (/^[A-Z][a-z]?$/.test(x) || /^[a-z]$/.test(x) || /^[A-Z]{2,4}$/.test(x)) return skSpell(x);
  return /[_^\\]/.test(x) ? skMath(x) : x;
}
function skFrac(a) {
  const U = (l, r) => (l.length && l.every((q) => q.t === 'x' || q.t === 'sl' || q.t === 'o') && l.some((q) => q.t === 'x') ? skUnit(skRaw(l)) : null), u = U(a.a, a.ar), v = U(a.b, a.br); if (u && v) return u + 'ต่อ' + v;
  /* dy/dx */
  const isD = (q) => q && ((q.t === 'v' && q.s === 'd') || (q.t === 'o' && q.k === 'partial') || (q.t === 'o' && q.k === '∂')); if (isD(a.a[0]) && isD(a.b[0]) && a.b.length > 1) return skList(a.a) + ' บาย ' + skList(a.b) + (a.a.length === 1 ? ' ของ' : '');
  const p = skList(a.a), q = skList(a.b); const N = (z) => z.length === 1 && z[0].t === 'n' && !z[0]['^']; return skPlain(a.a) && skPlain(a.b) && !(N(a.a) && N(a.b)) ? p + ' ส่วน ' + q : 'เศษ ' + p + ' ส่วน ' + q + (skPlain(a.b) ? '' : ' ,');
}
function skEnv(a) {
  if (/matrix|array/.test(a.k)) return 'เมทริกซ์ ' + a.rows.map((r, i) => 'แถวที่' + skInt(String(i + 1)) + ' ' + r.map(skList).join(' , ')).join(' , ');
  return a.rows.map((r) => r.map(skList).join(' ')).join(' , ');
}
/* back to one line, for a unit or a formula set with \mathrm and its powers */
function skRaw(l) { return l.map((q) => (q.t === 'x' || q.t === 'v' ? q.s : q.t === 'k' ? (q.s === 'mu' ? 'μ' : q.s === 'Omega' ? 'Ω' : '?') : q.t === 'sl' ? '/' : q.t === 'n' ? q.s : q.t === 'o' && q.k === 'cdot' ? '·' : q.t === 'o' && q.k === 'degree' ? '°' : '?') + (q['^r'] != null ? '^' + String(q['^r']).replace(/\\circ/, '°').replace(/^°$/, '°') : '') + (q._r != null ? '_' + q._r : '')).join(' ').replace(/\^°/g, '°').replace(/ ?([/·]) ?/g, '$1'); }
function skList(l) {
  const o = []; let bar = 0; const op = [];
  for (let i = 0; i < l.length; i++) {
    const a = l[i], p = l[i - 1], n = l[i + 1];
    /* a unit: the longest run of roman letters, / and dots that makes one, after a number (or by itself when it has a / or a power) */
    if ((a.t === 'x' && !/[\u0E00-\u0E7F]/.test(a.s)) || (a.t === 'k' && (a.s === 'mu' || a.s === 'Omega') && (n && n.t === 'x' && a.s === 'mu' || p && p.t === 'n'))) {
      const after = p && (p.t === 'n' || (p.t === 'g' && p.l.length) || (p.t === 'f')), par = p && p.t === 'op'; let j = i, best = -1, w = '';
      while (j < l.length && /^(x|sl|k)$|^o$/.test(l[j].t) && (l[j].t !== 'o' || l[j].k === 'cdot') && (l[j].t !== 'k' || /^(mu|Omega)$/.test(l[j].s)) && !l[j]._) { j++; const u = skUnit(skRaw(l.slice(i, j)).replace(/μ /g, 'μ').replace(/([kMm]) Ω/, '$1Ω')); if (u) { best = j; w = u; } }
      if (best > 0) { const r = skRaw(l.slice(i, best)), end = l[best]; if (after || (par && end && end.t === 'cl') || /[/^]/.test(r) || (!p && best === l.length)) { o.push(w); i = best - 1; continue; } }
    }
    /* a formula set in italics: H_2SO_4 */
    if (a.t === 'v' && /[A-Z]/.test(a.s)) {
      let j = i, t = '', subs = 0, els = 0; while (j < l.length && l[j].t === 'v' && !l[j].pr) { const q = l[j]; if (/[A-Z]/.test(q.s)) els++; else if (!(j > i && /[A-Z]/.test(l[j - 1].s) && !l[j - 1]._ && !l[j - 1]['^'])) break; t += q.s; if (q._) { if (!skOne(q._) || q._[0].t !== 'n') { t = ''; break; } t += q._[0].s; subs++; } if (q['^']) { const c = String(q['^r']).replace(/[{}\s]/g, ''); if (!/^\d*[+-]$/.test(c)) { t = ''; break; } t += '^' + c; subs++; j++; break; } j++; }
      const solo = els === 1 && /^(H|O|N)2$/.test(t); if (t && subs && (els > 1 || solo || /\^/.test(t)) && /[HOCN]|Cl|Na/.test(t) && !/^(?:[A-Z]\d)+$/.test(t.replace(/^(H|O|N)2$/, 'x'))) { const w = skChem(t, true); if (w) { o.push(w); i = j - 1; continue; } }
    }
    if (a.t === 'o') {
      if (a.big) {
        const lo = a._, hi = a['^'];
        if (a.big === 'lim') { const q = lo ? skList(lo.map((x) => (x.t === 'o' && /^(to|rightarrow|→|longrightarrow)$/.test(x.k) ? { t: 'o', s: 'เข้าใกล้' } : x))) : ''; o.push('ลิมิต' + (q ? ' เมื่อ ' + q : '') + ' ของ'); }
        else if (/int/.test(a.big)) o.push((a.big === 'oint' ? 'อินทิกรัลวงปิด' : a.big === 'iint' ? 'อินทิกรัลสองชั้น' : a.big === 'iiint' ? 'อินทิกรัลสามชั้น' : 'อินทิกรัล') + (lo && hi ? ' จาก ' + skList(lo) + ' ถึง ' + skList(hi) : lo ? ' ' + skList(lo) : '') + ' ของ');
        else o.push((a.big === 'sum' ? 'ผลรวม' : 'ผลคูณ') + (lo ? ' เมื่อ ' + skList(lo) + (hi ? ' ถึง ' + skList(hi) : '') : '') + ' ของ');
        continue;
      }
      if (a.k === 'cdot' && p && n && p.t === 'a' && n.t === 'a' && p.k === 'vec') { o.push('ดอต'); continue; } if (a.k === 'times' && p && n && p.t === 'a' && n.t === 'a' && p.k === 'vec') { o.push('ครอส'); continue; }
      if (a.k === 'circ' && p && n) { o.push('คอมโพสิต'); continue; }
      if (a.k === 'degree' || a.k === '°') { if (n && (n.t === 'x' || n.t === 'v') && /^\s*[CF]\s*$/.test(n.s)) { o.push(skUnit1('°' + n.s.trim())); i++; } else o.push('องศา'); continue; }
      if (/^(rightarrow|to|longrightarrow|→|xrightarrow)$/.test(a.k) && l.some((x) => x.t === 'ce' || (x.t === 'x' && skChem(x.s.replace(/\s+/g, ''), false)) || (x.t === 'v' && /[A-Z]/.test(x.s) && x._ && skOne(x._) && x._[0].t === 'n' && !l.some((y) => y.t === 'o' && y.k === '=')))) { o.push('ได้เป็น'); continue; }
      o.push(a.s); continue;
    }
    if (a.t === 'bar') { if (!bar) { bar = 1; o.push(n && n.t === 'a' && n.k === 'vec' ? 'ขนาดของ' : 'ค่าสัมบูรณ์ของ'); } else { bar = 0; o.push(skTail(a)); if (n) o.push(','); } continue; }
    if (a.t === 'cm') { if (a.dot) { if (n) o.push(','); } else o.push(op.length ? 'คอมมา' : ','); continue; }
    if (a.t === 'br') { o.push(','); continue; }
    if (a.t === 'sl') { if (p && n && p.t === 'n' && n.t === 'n') { o.pop(); o.push('เศษ ' + skNum(p.s) + ' ส่วน'); } else o.push('ส่วน'); continue; }
    if (a.t === 'op') {
      const c = l.slice(i + 1).findIndex((x) => x.t === 'cl' || x.t === 'op'), arg = c > 0 ? l.slice(i + 1, i + 1 + c) : [], cl = l[i + 1 + c];
      if (a.s === '(' && cl && cl.t === 'cl' && c === 1 && arg[0].t === 'v' && /^(s|l|g)$/.test(arg[0].s) && o.length && l.some((x) => x.t === 'o' && /arrow|harpoon|→/.test(x.k || '')) && /[A-Z]/.test((p && p.s) || '')) { o.push(SK_ST[arg[0].s]); i += 2; continue; }
      if (a.s === '(' && cl && cl.t === 'cl' && c === 1 && arg[0].t === 'x' && SK_ST[arg[0].s.trim()] && p && /^(v|x|ce)$/.test(p.t)) { o.push(SK_ST[arg[0].s.trim()]); i += 2; continue; }
      /* f(x), v(t): said without the brackets */
      if (a.s === '(' && cl && cl.t === 'cl' && !cl['^'] && skOne(arg) && p && (p.t === 'v' || p.t === 'k' || p.t === 'fn') && (/^(v|k)$/.test(arg[0].t) || p.t === 'fn' || /^[fghFGPn]$/.test(p.s)) && !(p.t === 'v' && /[a-z]/.test(arg[0].s) && /^[abckmn]$/.test(p.s))) { o.push(skBase(arg[0])); i += 2; continue; }
      if (a.s === '[' && cl && cl.t === 'cl' && cl.s === ']' && !cl['^'] && arg.length && l.length > 1 && /^(v|x|ce)$/.test(arg[0].t) && /^\s*[A-Z]/.test(arg[0].s) && arg.every((q) => /^(v|x|ce)$/.test(q.t))) { o.push('ความเข้มข้นของ ' + (arg.length === 1 && arg[0].t !== 'v' ? skBase(arg[0]) + skTail(arg[0]) : skList(arg)) + (l[i + 2 + c] ? ' ,' : '')); i += c + 1; continue; }
      op.push(a.s); o.push(a.s === '{' ? 'เซตของ' : a.s === '<' ? '' : a.s === '[' ? 'วงเล็บเหลี่ยมเปิด' : 'วงเล็บเปิด'); continue;
    }
    if (a.t === 'cl') { const w = op.pop() || a.s; o.push(w === '{' ? (n ? ',' : '') : w === '<' ? '' : w === '[' ? 'วงเล็บเหลี่ยมปิด' : 'วงเล็บปิด'); if (a['^']) o.push('ทั้งหมด' + skTail(a)); else o.push(skTail(a)); continue; }
    /* 30^\circ, 25^\circ\mathrm{C} */
    if (a['^r'] != null && /^\s*\\(circ|degree)\s*$/.test(a['^r'])) { o.push(skBase(a)); if (n && (n.t === 'x' || n.t === 'v') && /^\s*[CF]\s*$/.test(n.s)) { o.push(skUnit1('°' + n.s.trim())); i++; } else o.push('องศา'); continue; }
    if (a.t === 'fn') { if (a._ && a.s === 'log') { o.push('ล็อกฐาน' + (skOne(a._) ? '' : ' ') + skList(a._)); if (a['^']) o.push(skTail({ t: 'fn', '^': a['^'], '^r': a['^r'] })); } else o.push(skBase(a) + skTail(a)); continue; }
    if (a.t === 'e' && n && a._ && a['^']) { o.push('เลขมวล ' + skList(a['^']) + ' เลขอะตอม ' + skList(a._)); continue; }
    if (a.t === 'e' && !a._ && n && (n.t === 'x' || n.t === 'v')) { o.push('เลขมวล ' + skList(a['^'] || [])); continue; }
    o.push((a.t === 'x' && a.rm && a._ && skOne(a._) && a._[0].t === 'n' && SK_EL.has(a.s.trim()) ? skSpell(a.s.trim()) + ' ' + skEn(a._[0].s) + skTail({ t: 'x', '^': a['^'], '^r': a['^r'] }) : skBase(a) + skTail(a)));
    /* F/m x: a breath, so the x is not heard as part of what is below the line */
    if (a.t === 'f' && n && /^[vkgarxf]$/.test(n.t) && !(a.b.length === 1 && a.b[0].t === 'n') && !/ ,$/.test(o[o.length - 1])) o.push(',');
  }
  return o.filter(Boolean).join(' ');
}
/* what stands below and above a sign */
const SK_SUB = { max: 'แมกซ์', min: 'มิน', net: 'เน็ต', avg: 'เฉลี่ย', av: 'เฉลี่ย', eq: 'สมมูล', tot: 'รวม', total: 'รวม', rms: 'อาร์ เอ็ม เอส', out: 'เอาต์', in: 'อิน' };
function skTail(a) {
  let o = ''; if (a._ && a._.length) { const w = a._.every((q) => q.t === 'v' && !q['^'] && !q._) ? a._.map((q) => q.s).join('') : ''; o += ' ' + (SK_SUB[w] || skList(a._)); } if (a.pr) o += a.pr === 2 ? ' ดับเบิลไพรม์' : a.pr > 2 ? ' ทริปเปิลไพรม์' : ' ไพรม์';
  const e = a['^']; if (!e || !e.length) return o; const r = String(a['^r'] == null ? '' : a['^r']).replace(/[{}\s]/g, '');
  if (r === '2' || r === '3') return o + 'กำลัง' + SK_DG[+r]; if (r === '-1' && (a.t === 'fn' || (a.t === 'v' && /^[fgh]$/.test(a.s)))) return o + ' อินเวอร์ส'; if (r === 'T' && (a.t === 'v' || a.t === 'cl' || a.t === 'env')) return o + ' ทรานสโพส';
  if (/^\d*[+-]$/.test(r)) return o + ' ' + (r.length > 1 ? skEn(r.slice(0, -1)) + ' ' : '') + (r.slice(-1) === '+' ? 'บวก' : 'ลบ'); if (r === '*' || r === '\\ast' || r === '\\star') return o + ' สตาร์'; if (/^(\\prime|′|')+$/.test(r)) return o + (/prime.*prime|''/.test(r) ? ' ดับเบิลไพรม์' : ' ไพรม์');
  return o + 'ยกกำลัง ' + skList(e) + (skPlain(e) || e.length < 3 ? '' : ' ,');
}

/* ----- ordinary text ----- */
const SK_MON = { 'ม.ค.': 'มกราคม', 'ก.พ.': 'กุมภาพันธ์', 'มี.ค.': 'มีนาคม', 'เม.ย.': 'เมษายน', 'พ.ค.': 'พฤษภาคม', 'มิ.ย.': 'มิถุนายน', 'ก.ค.': 'กรกฎาคม', 'ส.ค.': 'สิงหาคม', 'ก.ย.': 'กันยายน', 'ต.ค.': 'ตุลาคม', 'พ.ย.': 'พฤศจิกายน', 'ธ.ค.': 'ธันวาคม' };
const SK_AB = Object.assign({ 'พ.ศ.': 'พุทธศักราช', 'ค.ศ.': 'คริสต์ศักราช', 'ร.ศ.': 'รัตนโกสินทร์ศก', 'จ.ศ.': 'จุลศักราช', 'ม.ศ.': 'มหาศักราช', 'ผศ.': 'ผู้ช่วยศาสตราจารย์', 'รศ.': 'รองศาสตราจารย์', 'ศ.': 'ศาสตราจารย์', 'ดร.': 'ด็อกเตอร์', 'นพ.': 'นายแพทย์', 'พญ.': 'แพทย์หญิง', 'ทพ.': 'ทันตแพทย์', 'ภก.': 'เภสัชกร', 'น.ส.': 'นางสาว', 'ด.ช.': 'เด็กชาย', 'ด.ญ.': 'เด็กหญิง', 'กม.': 'กิโลเมตร', 'ซม.': 'เซนติเมตร', 'มม.': 'มิลลิเมตร', 'กก.': 'กิโลกรัม', 'มก.': 'มิลลิกรัม', 'มล.': 'มิลลิลิตร', 'ลบ.ม.': 'ลูกบาศก์เมตร', 'ลบ.ซม.': 'ลูกบาศก์เซนติเมตร', 'ตร.ม.': 'ตารางเมตร', 'ตร.ซม.': 'ตารางเซนติเมตร', 'ตร.กม.': 'ตารางกิโลเมตร', 'ตร.ว.': 'ตารางวา', 'ชม.': 'ชั่วโมง', 'รร.': 'โรงเรียน', 'ร.ร.': 'โรงเรียน', 'กทม.': 'กรุงเทพมหานคร', 'โทร.': 'โทรศัพท์', 'อบต.': 'องค์การบริหารส่วนตำบล', 'อบจ.': 'องค์การบริหารส่วนจังหวัด', 'สพฐ.': 'สำนักงานคณะกรรมการการศึกษาขั้นพื้นฐาน', 'สสวท.': 'สอสอวอท', 'สอวน.': 'สอวน', 'ปวช.': 'ประกาศนียบัตรวิชาชีพ', 'ปวส.': 'ประกาศนียบัตรวิชาชีพชั้นสูง', 'ห.ร.ม.': 'หารร่วมมาก', 'ค.ร.น.': 'คูณร่วมน้อย', 'หรม.': 'หารร่วมมาก', 'ครน.': 'คูณร่วมน้อย', 'จก.': 'จำกัด', 'บจก.': 'บริษัทจำกัด', 'หจก.': 'ห้างหุ้นส่วนจำกัด', 'บมจ.': 'บริษัทมหาชนจำกัด', 'น.น.': 'น้ำหนัก', 'นน.': 'น้ำหนัก', 'ป.ป.ช.': 'ปอปอชอ', 'สส.': 'สมาชิกสภาผู้แทนราษฎร', 'ส.ส.': 'สมาชิกสภาผู้แทนราษฎร', 'ถ.': 'ถนน', 'ซ.': 'ซอย', 'ต.': 'ตำบล', 'จ.': 'จังหวัด', 'รพ.': 'โรงพยาบาล', 'พ.ร.บ.': 'พระราชบัญญัติ', 'ว.ด.ป.': 'วันเดือนปี' }, SK_MON);
const skRe = (l) => l.sort((a, b) => b.length - a.length).map((x) => x.replace(/\./g, '\\.')).join('|');
const SK_ABR = new RegExp('(?:' + skRe(Object.keys(SK_AB)) + ')', 'y'), SK_MOR = skRe(Object.keys(SK_MON));
const SK_CN = { 'ก': 'กอ', 'ข': 'ขอ', 'ค': 'คอ', 'ฆ': 'คอ', 'ง': 'งอ', 'จ': 'จอ', 'ฉ': 'ฉอ', 'ช': 'ชอ', 'ซ': 'ซอ', 'ฌ': 'ชอ', 'ญ': 'ยอ', 'ฎ': 'ดอ', 'ฏ': 'ตอ', 'ฐ': 'ถอ', 'ฑ': 'ทอ', 'ฒ': 'ทอ', 'ณ': 'นอ', 'ด': 'ดอ', 'ต': 'ตอ', 'ถ': 'ถอ', 'ท': 'ทอ', 'ธ': 'ทอ', 'น': 'นอ', 'บ': 'บอ', 'ป': 'ปอ', 'ผ': 'ผอ', 'ฝ': 'ฝอ', 'พ': 'พอ', 'ฟ': 'ฟอ', 'ภ': 'พอ', 'ม': 'มอ', 'ย': 'ยอ', 'ร': 'รอ', 'ล': 'ลอ', 'ว': 'วอ', 'ศ': 'สอ', 'ษ': 'สอ', 'ส': 'สอ', 'ห': 'หอ', 'ฬ': 'ลอ', 'อ': 'ออ', 'ฮ': 'ฮอ' };
const SK_TU = 'เมตร|กิโลเมตร|เซนติเมตร|มิลลิเมตร|กรัม|กิโลกรัม|ลิตร|นิวตัน|จูล|วัตต์|โมล|บาท|คน|ครั้ง|รอบ|ชั่วโมง|นาที|วินาที|วัน|เดือน|ปี|หน่วย|องศา|แคลอรี|ไมล์';
const SK_N = '(?:[0-9๐-๙]{1,3}(?:,[0-9๐-๙]{3})+(?![0-9๐-๙])|[0-9๐-๙]+)(?:\\.[0-9๐-๙]+)*';
const SK_EW = "[A-Za-z][A-Za-z'’]*[A-Za-z]";
const skIsEn = (s) => { const w = (s.match(/[A-Za-z][A-Za-z'’]+/g) || []).filter((x) => /[aeiouy]/i.test(x) && !/^[A-Z]{2,5}$/.test(x)); return w.length > 0 && (w.length > 1 || w[0].length > 2); };
let skSeg = null;
function skWordsOf(t) { try { if (!skSeg && typeof Intl !== 'undefined' && Intl.Segmenter) skSeg = new Intl.Segmenter('th', { granularity: 'word' }); if (skSeg) return Array.from(skSeg.segment(t), (x) => x.segment); } catch (e) { /* none */ } return t.split(/(\s+)/).filter(Boolean); }
/* a formula written on the line without $: y = 2x + 1, F = ma, x^2 */
const SK_EQ = /[-+−√]?[A-Za-z0-9(\u0370-\u03ffµ∆√|][A-Za-z0-9\u0370-\u03ffµ\s+\-−*×÷·/^_=()<>≤≥≠≈±√²³¹⁰⁴-⁹⁻ⁿ₀-₉.,'′|∆°{}\[\]]*/y;
function skEq(run) {
  let t = run.replace(/[\s,.(]+$/, ''); const o = (t.match(/\(/g) || []).length, c = (t.match(/\)/g) || []).length; if (o > c && /\([^)]*$/.test(t) && !/[=^]/.test(t.slice(t.lastIndexOf('(')))) t = t.slice(0, t.lastIndexOf('(')).replace(/[\s,.]+$/, '');
  if (!/[=^√²³¹⁴-⁹⁻≤≥≠≈±]|[A-Za-z0-9]\s*[<>+×÷*]\s*[A-Za-z0-9]|[A-Za-z]_|\|[^|]+\|/.test(t) || !/[A-Za-z0-9\u0370-\u03ff]/.test(t) || t.length < 2) return null;
  if (/^\d+(?:st|nd|rd|th)\b/.test(t)) return null;
  /* 9.8 m/s² at the end of it is a unit, not letters */
  let x = t.replace(/([\d⁰¹²³⁴-⁹}])(\s*)((?:°[CF]?|[A-Za-zμµΩ]+)(?:\s*[/·]?\s*(?:[A-Za-zμµΩ]+|(?:\^\{?-?\d\}?|[⁻²³]+)))*)(?![A-Za-z0-9])/g, (m, d, sp, u, at, all) => {
    const k = skUnit(u); if (!k) return m; const rest = all.slice(at + m.length).trim(); if (!sp && /^[a-z]$/.test(u) && !/^$/.test(rest) && /^[-+−*×=^)<>]/.test(rest)) return m; if (!sp && /^[a-z]$/.test(u) && !rest) return m; return d + '\u0001' + u + '\u0002'; });
  const bare = x.replace(/\u0001[^\u0002]*\u0002/g, ' '); const ws = (bare.match(/[A-Za-z]{3,}/g) || []).filter((w) => !SK_FN[w] && !SK_GK[w.toLowerCase()] && w !== 'sqrt' && !(/^[a-zA-Z]{3}$/.test(w) && !/[aeiou]/i.test(w)) && !/^(mgh|nRT|kQq|mvr|Fnet|GMm)$/.test(w)); if (ws.length) return null;
  x = skSup(x).replace(/\b(sin|cos|tan|cot|sec|csc|log|ln|sqrt|arcsin|arccos|arctan)(?![A-Za-z])/g, '\\$1 ').replace(/\\sqrt\s*\(([^()]*)\)/g, '\\sqrt{$1}').replace(/\b(alpha|beta|gamma|delta|theta|lambda|mu|pi|rho|sigma|omega|phi)(?![A-Za-z])/gi, '\\$1 ').replace(/\*/g, '\\times ').replace(/>=/g, '≥').replace(/<=/g, '≤').replace(/!=/g, '≠')
    .replace(/\^\(([^()]*)\)/g, '^{$1}').replace(/\^(-?\d+)/g, '^{$1}').replace(/_(\d+)/g, '_{$1}').replace(/\u0001([^\u0002]*)\u0002/g, (m, u) => '\\mathrm{' + u.replace(/[{}]/g, '') + '}').replace(/(\d)\s+[xX]\s+(\d)/g, '$1 \\times $2').replace(/%/g, '\\%');
  return { n: t.length, s: skMath(x) };
}
/* one stretch of text → the pieces to say, each knowing which letters it stands for.
   { s: said, a, b, lit: the letters as they are, en: for an English voice } */
function skSay(src) {
  const T = String(src), out = []; let i = 0;
  const put = (n, s, x) => { const a = i; i += n; const l = out[out.length - 1]; if (x === 'lit' && l && l.lit && l.b === a) { l.s += s; l.b = i; } else out.push({ s, a, b: i, lit: x === 'lit' ? 1 : 0, en: x === 'en' ? 1 : 0 }); };
  const at = (re) => { re.lastIndex = i; return re.exec(T); };
  const R = SK_RX;
  while (i < T.length) {
    const c = T[i], pv = i ? T[i - 1] : ''; let m;
    if (c === '\n') { put(1, ' '); continue; }
    if (c === '$' || (c === '\\' && /[(\[]/.test(T[i + 1] || ''))) { m = at(R.tex); if (m) { const t = m[1] != null ? m[1] : m[2] != null ? m[2] : m[3] != null ? m[3] : m[4]; put(m[0].length, skPad(skMath(t))); continue; } }
    if (c === '\\') { m = at(R.ce); if (m) { put(m[0].length, skPad(skCe(m[1]))); continue; } }
    if ((m = at(R.url))) { put(m[0].length, 'ลิงก์ ' + m[1].replace(/^www\./, ''), 'en'); continue; } if (/[A-Za-z0-9]/.test(c) && !/[A-Za-z0-9]/.test(pv) && (m = at(R.mail))) { put(m[0].length, m[0], 'en'); continue; }
    if ((m = at(R.blank))) { put(m[0].length, ' เว้นว่าง '); continue; } if ((m = at(R.dots))) { put(m[0].length, ', '); continue; }
    if ((m = at(R.lae))) { put(m[0].length, 'และอื่นอื่น'); continue; }
    if (/[ก-ฮเ-ไ]/.test(c) && !/[ก-๎]/.test(pv)) {
      if ((m = at(R.grade))) { put(m[0].length, { 'ม': 'มัธยมศึกษาปีที่', 'ป': 'ประถมศึกษาปีที่', 'อ': 'อนุบาล' }[m[1]] + skInt(m[2]) + (m[3] ? 'ทับ' + skInt(m[3]) : '')); continue; }
      if (/^\s*$/.test(T.slice(0, i)) === false && /[0-9๐-๙]\s*$/.test(T.slice(0, i))) { if ((m = at(R.after))) { const w = { 'ม.': 'เมตร', 'ก.': 'กรัม', 'น.': 'นาฬิกา', 'ล.': 'ลิตร', 'บ.': 'บาท', 'ส.': 'วินาที', 'ว.': 'วินาที' }[m[0]]; if (w) { put(m[0].length, w); continue; } } }
      SK_ABR.lastIndex = i; m = SK_ABR.exec(T); if (m && SK_MON[m[0]]) { const q = at(R.initials); if (q && q[0].length > m[0].length) m = null; } if (m && !(/^[ก-ฮ]\.$/.test(m[0]) && !/^\s?[ก-ฮเ-ไ]/.test(T.slice(i + 2)))) { const w = SK_AB[m[0]]; put(m[0].length, w); continue; }
      if ((m = at(R.ajarn))) { put(m[0].length, m[0][0] === 'ม' ? 'มหาวิทยาลัย' : /(?:(?:^|\s)ต\.|ตำบล)\s?\S+\s*$/.test(T.slice(Math.max(0, i - 40), i)) || /^..\s?\S+\s+(?:จ\.|จังหวัด)/.test(T.slice(i, i + 50)) ? 'อำเภอ' : 'อาจารย์'); continue; }
      if ((m = at(R.initials))) { put(m[0].length, Array.from(m[0].replace(/\./g, ''), (x) => SK_CN[x] || x).join('')); continue; }
      if ((m = at(R.choice)) && c !== 'ณ' && c !== 'ธ') { put(1, SK_CN[c] || c); if (T[i] === '.' || T[i] === ')') put(1, ', '); continue; }
    }
    if (c === 'ๆ') { let j = i; while (j > 0 && /\s/.test(T[j - 1])) j--; const th = /[ก-๎]+$/.exec(T.slice(Math.max(0, j - 40), j)); const w = th ? skWordsOf(th[0]) : []; put(1, w.length ? w[w.length - 1] : ''); continue; }
    if (c === 'ฯ') { put(1, ''); continue; }
    if (/[0-9A-Z(]/.test(c) && !/[A-Za-z0-9]/.test(pv) && (m = at(R.ceq))) { const w = skCeq(m[0]); if (w) { put(m[0].length, skPad(w)); continue; } }
    if (/[x×]/i.test(c) && /[A-Za-z0-9ก-๙]\s$/.test(T.slice(0, i)) && /^.\s\d/.test(T.slice(i, i + 3)) && /\d\s*[A-Za-zก-๙]*\s$/.test(T.slice(Math.max(0, i - 16), i))) { put(1, 'คูณ'); continue; }
    /* numbers and what goes with them */
    if (/[0-9๐-๙]/.test(c) && !/[A-Za-z]/.test(pv)) {
      if ((m = at(R.time))) { put(m[0].length, skInt(String(+skAr(m[1]))) + 'นาฬิกา' + (+skAr(m[2]) ? skInt(String(+skAr(m[2]))) + 'นาที' : '')); continue; }
      if ((m = at(R.phone))) { put(m[0].length, m[0].split(/[-\s]/).map((x) => Array.from(skAr(x), (d) => SK_DG[+d]).join('')).join(' ')); continue; }
      if ((m = at(R.date))) { const mo = Object.values(SK_MON)[+skAr(m[2]) - 1], y = skAr(m[3]); if (mo && +skAr(m[1]) <= 31) { put(m[0].length, skInt(String(+skAr(m[1]))) + ' ' + mo + ' ' + skInt(y)); continue; } }
      if ((m = at(R.sps))) { put(m[0].length, skNum(m[0].replace(/\s/g, ''))); continue; }
      if ((m = skEqAt(T, i))) { put(m.n, skPad(m.s)); continue; }
      if ((m = at(R.coef)) && skChem(m[0].replace(/\s/g, ''))) { put(m[0].length, skPad(skChem(m[0].replace(/\s/g, '')))); continue; }
      if ((m = at(R.frac)) && !/[\/.]/.test(T[i + m[0].length] || '')) { const x = +skAr(m[1]), y = +skAr(m[2]); if (y >= 2400 && y < 2700) put(m[0].length, skInt(m[1]) + 'ทับ' + skInt(m[2])); else if (y) put(m[0].length, 'เศษ' + skInt(String(x)) + 'ส่วน' + skInt(String(y))); else put(m[0].length, skInt(m[1]) + 'ทับ' + skInt(m[2])); continue; }
      if ((m = at(R.range))) { put(m[0].length, skNum(m[1]) + 'ถึง' + skNum(m[2])); if ((m = skUnitAt(T, i))) put(m.n, m.s); continue; }
      if ((m = at(R.ratio)) && !/:/.test(T[i + m[0].length] || '')) { put(m[0].length, m[0].split(':').map((x) => skNum(x.trim())).join('ต่อ')); continue; }
      if ((m = at(R.num))) {
        put(m[0].length, skNum(m[0].replace(/\.$/, ''))); { const q = /^\.(?=\s|$)/.exec(T.slice(i)); if (q && /(^|\n)\s*$/.test(T.slice(0, i - m[0].length))) put(1, ', '); }
        const u = skUnitAt(T, i); if (u) put(u.n, u.s); continue;
      }
    }
    if ((m = at(R.baht))) { put(m[0].length, skNum(m[1]) + 'บาท'); continue; }
    if ((m = at(R.minus)) && !/[A-Za-z0-9ก-๙๐-๙)]/.test(pv)) { put(1, 'ลบ'); continue; }
    /* letters of the Latin and Greek alphabets */
    if (/[A-Za-z\u0370-\u03ffµ∆√(|\-−]/.test(c) && !/[A-Za-z]/.test(pv)) {
      if (c === '(' && (m = at(R.unitp)) && /[/^²³°]|^\((?:m|s|kg|g|N|J|W|V|A|K|cm|km|mm|Pa|Hz|mol|min|h|Ω|L|mL)\)$/.test(m[0])) { const u = skUnit(m[1]); if (u) { put(m[0].length, ', ' + u + ', '); continue; } }
      if (/[A-Z(]/.test(c) && (m = at(R.chem)) && /[\d+\-₀-₉⁺⁻]/.test(m[0])) { const w = skChem(m[0]); if (w) { put(m[0].length, skPad(w)); continue; } }
      if (/[A-Za-zμ]/.test(c) && (m = at(R.unitb)) && (/\/|\^|[²³]/.test(m[0]) || /หน่วย(?:เป็น|คือ)?\s*$/.test(T.slice(0, i)))) { const u = skUnit(m[0]); if (u) { put(m[0].length, skPad(u)); continue; } }
      m = skEqAt(T, i); if (m) { put(m.n, skPad(m.s)); continue; }
      if ((m = at(R.fnp))) { put(m[0].length, skPad(skMath(m[0]))); continue; }
      if ((m = at(R.sci))) { put(m[0].length, m[0].replace(/[^.]+(?=\.)|[a-z]+/g, (x) => x), 'en'); continue; }
      if (/[A-Za-z]/.test(c)) {
        if ((m = at(R.fnw))) { put(m[1].length, SK_FN[m[1]]); continue; }
        if ((m = at(R.chem))) { const w = skChem(m[0]); if (w) { put(m[0].length, skPad(w)); continue; } }
        m = at(R.en); if (m && skIsEn(m[0])) { const t = m[0].replace(/[\s(,;:“"\-–]+$/, ''); put(t.length, t, 'en'); continue; }
        if ((m = at(R.name)) && (/^(NASA|STEM|AIDS|PISA|LINE|TOEFL|IELTS)$/.test(m[0]) || (m[0].length > 4 && /[AEIOU]/.test(m[0]) && /[^AEIOU]/.test(m[0])))) { put(m[0].length, m[0].toLowerCase(), 'en'); continue; }
        if (T.slice(i, i + 2) === 'pH' && !/[a-z]/i.test(T[i + 2] || '')) { put(2, ' พี เอช '); continue; }
        if ((m = at(R.acr))) { put(m[0].length, skPad(skSpell(m[1]) + (m[2] ? ' ' + skInt(m[2]) : ''))); continue; }
        m = at(R.word); if (m) { put(m[0].length, m[0], 'en'); continue; }
      }
      if (SK_GC[c]) { put(1, skPad(SK_GK[SK_GC[c].toLowerCase()])); continue; }
    }
    if (/[²³⁰¹⁴-⁹⁻]/.test(c)) { m = at(R.sup); const e = Array.from(m[0], (x) => SK_SUP[x]).join(''); put(m[0].length, e === '2' || e === '3' ? 'กำลัง' + SK_DG[+e] : 'ยกกำลัง' + (e[0] === '-' ? 'ลบ' + skInt(e.slice(1) || '0') : skInt(e))); continue; }
    if (c === '/') { const l = new RegExp('(?:' + SK_TU + ')\\s*$').test(T.slice(0, i)), r = new RegExp('^/\\s*(?:' + SK_TU + ')').test(T.slice(i)); put(1, l && r ? 'ต่อ' : /^\/\s*หรือ/.test(T.slice(i)) ? ' ' : /[ก-๙]$/.test(pv) ? ' หรือ ' : ' ทับ '); continue; }
    if (c === '=' || c === '±' || /[≤≥≠≈×÷∴∞∠△⊥∥]/.test(c)) { put(1, skPad(SK_OP[c])); continue; }
    if (c === '+' && (/(?:^|[^A-Za-z])[A-D]$/.test(T.slice(0, i)) && !/[A-Za-z0-9]/.test(T[i + 1] || ''))) { put(1, ' บวก '); continue; }
    if (c === '+' && /[A-Za-z0-9ก-๙)]\s*$/.test(T.slice(0, i)) && /^\+\s*[A-Za-z0-9ก-๙(]/.test(T.slice(i))) { put(1, ' บวก '); continue; }
    if (c === '<' || c === '>') { put(1, skPad(SK_OP[c])); continue; }
    if (c === '%') { put(1, 'เปอร์เซ็นต์'); continue; } if (c === '°') { put(1, 'องศา'); continue; } if (c === '&') { put(1, 'และ'); continue; } if (c === '@') { put(1, 'แอต'); continue; } if (c === '~') { put(1, /\d/.test(T[i + 1] || '') ? 'ประมาณ' : ' '); continue; } if (c === '½') { put(1, 'เศษหนึ่งส่วนสอง'); continue; } if (c === '¼') { put(1, 'เศษหนึ่งส่วนสี่'); continue; } if (c === '¾') { put(1, 'เศษสามส่วนสี่'); continue; }
    if (/[→⟶➔⇒]/.test(c)) { put(1, ' ไปเป็น '); continue; } if (/[-–—−]/.test(c)) { put(1, /\s/.test(pv) || !pv ? ', ' : ' '); continue; }
    /* marks that are seen, not said */
    if (/[*#_^{}\\|•·▪●○◦■□◆★☆✓✔✗✘←↑↓↔\u200b\u2060\ufeff\u00ad]/.test(c)) { put(1, ' '); continue; }
    if (/[\ud800-\udbff]/.test(c)) { put(T[i + 1] ? 2 : 1, ''); continue; } if (/[\u2190-\u2bff\ufe0f\u200d]/.test(c)) { put(1, ''); continue; }
    if ((m = at(R.th))) { put(m[0].length, m[0].replace(/\u0E4D\u0E32/g, 'ำ'), m[0].indexOf('\u0E4D\u0E32') < 0 ? 'lit' : ''); continue; }
    put(1, c, 'lit');
  }
  return out;
}
const SK_FM = '(?:[A-Z][a-z]?[\\d₀-₉]*|\\((?:[A-Z][a-z]?[\\d₀-₉]*)+\\)[\\d₀-₉]*)+(?:\\((?:aq|s|l|g)\\))?';
const SK_RX = {
  tex: /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/y, ce: /\\ce\{((?:[^{}]|\{[^{}]*\})*)\}/y,
  url: /(?:https?:\/\/|www\.)([A-Za-z0-9.-]+)[^\s\u0E00-\u0E7F]*/y, mail: /[A-Za-z0-9._-]+@[A-Za-z0-9.-]+\.[a-z]+/y, blank: /_{3,}|\.{4,}|…{2,}|(?:_\s){3,}/y, dots: /\.{2,3}|…/y,
  lae: /ฯลฯ/y, grade: /([มปอ])\.\s?([1-6๑-๖])(?![0-9๐-๙])(?:\/(\d{1,2}))?/y, after: /[มกนลบสว]\.(?![ก-ฮ]\.)/y, ajarn: /[อม]\.(?=\s?[ก-ฮเ-ไ])(?![ก-ฮ]\.)/y, initials: /(?:[ก-ฮ]{1,2}\.){2,}/y, choice: /[ก-ฮ](?=[\s.)\]:,\u2003]|$)/y,
  sps: /\d{1,3}(?: \d{3}){2,}(?!\d)/y, time: /([0-2]?[0-9]|[๐-๒]?[๐-๙])[.:]([0-5][0-9]|[๐-๕][๐-๙])\s?น\./y, phone: /0\d{1,2}[-\s]\d{3}[-\s]\d{3,4}(?!\d)/y, date: /([0-3]?\d)\/([01]?\d)\/((?:19|20|24|25)\d\d)(?!\d)/y,
  frac: /([0-9๐-๙]{1,4})\/([0-9๐-๙]{1,4})(?![0-9๐-๙])/y, range: new RegExp('(' + SK_N + ')\\s?[-–—]\\s?(' + SK_N + ')(?![-–\\/0-9])', 'y'), ratio: new RegExp(SK_N + '(?:\\s?:\\s?' + SK_N + ')+', 'y'), num: new RegExp(SK_N, 'y'), baht: new RegExp('฿\\s?(' + SK_N + ')', 'y'),
  minus: /[-−](?=\d)/y, unitp: /\(([A-Za-zμµΩ°%][A-Za-zμµΩ°0-9²³⁻¹^/·.\s-]*)\)/y, coef: /\d+\s?(?:[A-Z][a-z]?[\d₀-₉]*|\((?:[A-Z][a-z]?[\d₀-₉]*)+\)[\d₀-₉]*)+(?![A-Za-z0-9₀-₉])/y,
  ceq: new RegExp('(?:\\d+ ?)?' + SK_FM + '(?:\\s*\\+\\s*(?:\\d+ ?)?' + SK_FM + ')*\\s*(?:->|-->|→|⟶|⇌|<=>|=)\\s*(?:\\d+ ?)?' + SK_FM + '(?:\\s*\\+\\s*(?:\\d+ ?)?' + SK_FM + ')*(?![A-Za-z0-9₀-₉])', 'y'),
  chem: /(?:[A-Z][a-z]?[\d₀-₉]*|\((?:[A-Z][a-z]?[\d₀-₉]*)+\)[\d₀-₉]*)+(?:\^?\d*[+−-](?![A-Za-z0-9])|[⁰¹²³⁴-⁹]*[⁺⁻])?(?:\((?:aq|s|l|g)\))?(?![A-Za-z0-9])/y,
  unitb: /[A-Za-zμµΩ]+(?:[²³]|\^\{?-?\d\}?)?(?:\s?[/·]\s?[A-Za-zμµΩ]+(?:[²³23]|\^\{?-?\d\}?)?)*(?![A-Za-z0-9^²³(])/y, fnp: /[A-Za-z]'?\([A-Za-z0-9θ, +−-]{1,12}\)/y, name: /[A-Z]{4,}(?![A-Za-z0-9])/y,
  fnw: /(sin|cos|tan|log|ln|cot|sec|csc)(?=\s*[\d(θαβφx])/y, acr: /([A-Z]{1,6}|[a-z])[-\s]?(?:(\d{1,3})(?![\d.,]*\d))?(?![A-Za-z])/y, word: /[A-Za-z][A-Za-z'’]*/y, sci: /[A-Z]\.\s?[a-z]{3,}/y,
  en: new RegExp('(?:[AaI] (?=[a-z]{2}))?' + SK_EW + '(?:[,;:.!?)”"]*[ \\-/]["“(]*(?:' + SK_EW + '|[aAI](?= [a-z])|\\d[\\d.,%]*(?: ?[A-Za-z]{1,3}(?:/[a-z]{1,3})?\\d?)?(?=[ .,)]|$)))*[.!?)]?', 'y'), sup: /[⁰¹²³⁴-⁹⁻]+/y, th: /[\u0E01-\u0E2E\u0E30-\u0E3A\u0E40-\u0E45\u0E47-\u0E4E]+/y
};
const skPad = (s) => ' ' + s + ' ';
function skEqAt(T, i) { SK_EQ.lastIndex = i; const m = SK_EQ.exec(T); return m ? skEq(m[0]) : null; }
/* the unit right after a number */
function skUnitAt(T, i) {
  const m = /^\s?((?:°\s?[CF]?|[A-Za-zμµΩÅ]+)(?:[²³23]|\^\{?-?\d\}?)?(?:\s?[/·]\s?\(?[A-Za-zμµΩ]+(?:[²³23]|⁻[¹²³]|\^\{?-?\d\}?)?\)?|\s[A-Za-zμµΩ]+(?:⁻[¹²³]|\^\{?-\d\}?))*)(?![A-Za-z0-9₀-₉])/.exec(T.slice(i, i + 40)); if (!m) return null;
  const u = skUnit(m[1].replace(/°\s/, '°')); if (!u || /^(?:u|b|B|ha)$/.test(m[1])) return null; return { n: m[0].length, s: ' ' + u + ' ' };
}
const skTidy = (s) => s.replace(/\s+/g, ' ').replace(/ ,/g, ',').replace(/,(?: ?,)+/g, ',').replace(/^[ ,]+/, '').trim();
function skFlat(t) { return skTidy(skSay(t).map((p) => p.s).join('')); }

/* ----- where to breathe: [a, b) of each phrase; maths is never cut ----- */
function skPhrases(T) {
  const out = [], n = T.length; let a = 0, i = 0, len = 0, sp = -1;
  const cut = (b) => { let x = a, y = b; while (x < y && /\s/.test(T[x])) x++; while (y > x && /\s/.test(T[y - 1])) y--; if (y > x) out.push([x, y]); a = b; len = 0; sp = -1; };
  while (i < n) {
    const c = T[i];
    if (c === '$') { SK_RX.tex.lastIndex = i; const m = SK_RX.tex.exec(T); if (m) { i += m[0].length; len += Math.min(40, m[0].length); continue; } }
    if (c === '\n') { cut(i + 1); i++; continue; }
    if (/[\s\u2003]/.test(c)) {
      const nx = T.slice(i + 1, i + 8), pr = T.slice(Math.max(a, i - 8), i), bad = /^\s*(ๆ|[$\d๐-๙,.)=+\-/×÷<>]|พ\.ศ|ค\.ศ|น\.|ฯ)/.test(nx) || (/[\d$]$/.test(pr) && /^\s*[A-Za-zμΩ°ก-๙]/.test(nx)) || /(^|\s)[ก-ฮ][.)]?$|(^|\s)\d+[.)]?$|[=+\-/×÷<>(]$|ข้อ$/.test(pr);
      if (/\u2003/.test(c) && len > 6) { cut(i + 1); i++; continue; }
      if (!bad && (len >= 60 || (len >= 25 && /[?!]$|[^ก-ฮ.]\.$/.test(pr)))) { cut(i + 1); i++; continue; } sp = bad ? sp : i;
    }
    len++; i++;
    if (len > 130) { if (sp > a + 20) { const s = sp; cut(s + 1); i = s + 1; continue; } const w = skWordsOf(T.slice(a, i)); let k = a, g = a; for (const x of w) { if (k - a > 100) break; g = k; k += x.length; } if (g > a + 20 && T.slice(a, g).split('$').length % 2) { cut(g); i = g; } else len = 60; }
  }
  cut(n); return out;
}

/* ===== 2. the voice ===== */
const SK = { run: 0, ph: [], i: 0, rate: 1, bar: null, hl: null, wd: null, tick: 0, th: null, en: null, u: null, kind: '', pid: '', host: null, paused: false, at: 0, rects: null };
const SK_RATES = [[0.65, 'ช้ามาก'], [0.82, 'ช้า'], [1, 'ปกติ'], [1.25, 'เร็ว'], [1.5, 'เร็วมาก']];
const skSyn = () => { try { return window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null; } catch (e) { return null; } };
const skWait = (ms) => new Promise((r) => setTimeout(r, ms));
{ const v = parseFloat(store_ls.get('tp-rd-rate')); SK.rate = SK_RATES.some((x) => x[0] === v) ? v : 1; }

/* the voices of the device; some browsers give the list only a moment after it was asked for */
async function skVoices() {
  const s = skSyn(); if (!s) return []; let l = s.getVoices() || []; if (l.length) return l;
  await new Promise((r) => { let done = false; const f = () => { if (!done && (s.getVoices() || []).length) { done = true; r(); } }; try { if (s.addEventListener) s.addEventListener('voiceschanged', f); else s.onvoiceschanged = f; } catch (e) { /* asked again below */ } let n = 0; const t = setInterval(() => { f(); if (done || ++n > 12) { clearInterval(t); done = true; r(); } }, 150); });
  return s.getVoices() || [];
}
/* one that works on the device first, then the better sounding */
function skPick(l, re) {
  const sc = (v) => (v.localService === false ? 0 : 10) + (/premium/i.test(v.voiceURI + v.name) ? 4 : /enhanced|siri|natural/i.test(v.voiceURI + v.name) ? 3 : 0) + (v.default ? 1 : 0) + (/kanya|narisa/i.test(v.name) ? 1 : 0) - (/eloquence|compact\.en|albert|bahh|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|grandma|grandpa|flo|eddy|reed|rocko|sandy|shelley/i.test(v.voiceURI + v.name) ? 5 : 0);
  return l.filter((v) => re.test(String(v.lang || '').replace('_', '-'))).sort((a, b) => sc(b) - sc(a))[0] || null;
}
/* where a Thai voice is added, in one sentence for this device */
function skHow() {
  const n = navigator.userAgent || '', pad = /iPad|iPhone|iPod/.test(n) || (/Macintosh/.test(n) && navigator.maxTouchPoints > 1);
  if (pad) return 'เครื่องนี้ยังไม่มีเสียงอ่านภาษาไทย เพิ่มได้ในการตั้งค่าของเครื่อง หัวข้อ การช่วยการเข้าถึง เนื้อหาที่พูด เสียง แล้วเลือก ไทย';
  if (/Android/.test(n)) return window.BurinShell || /; wv\)/.test(n) ? 'แอปบนเครื่องนี้ยังอ่านออกเสียงไม่ได้ เปิดเว็บ BURIN ใน Chrome ของเครื่องเดียวกันแทนได้' : 'เครื่องนี้ยังไม่มีเสียงอ่านภาษาไทย เพิ่มได้ในการตั้งค่าของเครื่อง ค้นคำว่า อ่านออกเสียงข้อความ แล้วดาวน์โหลดเสียงภาษาไทย';
  if (/Windows/.test(n)) return 'เครื่องนี้ยังไม่มีเสียงอ่านภาษาไทย เพิ่มได้ในการตั้งค่าของ Windows หัวข้อ เวลาและภาษา คำพูด แล้วเพิ่มเสียง ไทย';
  if (/Macintosh/.test(n)) return 'เครื่องนี้ยังไม่มีเสียงอ่านภาษาไทย เพิ่มได้ในการตั้งค่าระบบ หัวข้อ การช่วยการเข้าถึง เนื้อหาที่พูด แล้วเพิ่มเสียง ไทย';
  return 'เบราว์เซอร์นี้ยังไม่มีเสียงอ่านภาษาไทย ลองเปิดใน Chrome หรือ Edge หรือเพิ่มเสียงภาษาไทยในการตั้งค่าของเครื่อง';
}

/* ----- what is read: units, each a text and where its letters are on the screen ----- */
const SK_BLOCK = /^(DIV|P|TR|LI|UL|OL|TABLE|TBODY|THEAD|H[1-6]|SECTION|BR)$/;
const skTexs = (md) => { const o = []; String(md || '').replace(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g, (m, a, b, c, d) => { o.push(a || b || c || d); return ''; }); return o; };
/* the words of a box as they stand on the screen. Set mathematics is matched with what was written, one by one */
function skDom(el, md) {
  const map = [], cs = Array.from(el.querySelectorAll('mjx-container')), tx = md != null ? skTexs(md) : []; let t = '', k = 0;
  const own = (c) => { if (tx.length === cs.length) return tx[k]; try { for (const it of window.MathJax.startup.document.math) if (it.typesetRoot === c) return it.math; } catch (e) { /* not set by it */ } return null; };
  const br = () => { if (t && !/\n$/.test(t)) t += '\n'; };
  const walk = (n) => {
    if (n.nodeType === 3) { const v = n.nodeValue.replace(/\u00a0/g, ' ').replace(/[\r\n]/g, ' '); if (v) { map.push({ a: t.length, b: t.length + v.length, n }); t += v; } return; }
    if (n.nodeType !== 1) return; const g = n.tagName.toUpperCase();
    if (g === 'MJX-CONTAINER') { const s = own(n); k++; if (s == null) return; const v = '$' + String(s).replace(/\$/g, '').replace(/\n/g, ' ') + '$'; map.push({ a: t.length, b: t.length + v.length, el: n }); t += v; return; }
    if (n !== el && (g === 'BUTTON' || g === 'SVG' || g === 'SELECT' || g === 'INPUT' || g === 'STYLE' || g === 'SCRIPT' || g === 'CANVAS' || n.hidden || n.getAttribute('aria-hidden') === 'true' || /(^| )(credit|tsize|tgrab|rdhl|sbbar|stillnote)( |$)/.test(typeof n.className === 'string' ? n.className : ''))) return;
    const bl = SK_BLOCK.test(g) || (n.classList && (n.classList.contains('ch') || n.classList.contains('mh'))); if (bl) br();
    for (const c of Array.from(n.childNodes)) walk(c);
    if (g === 'TD' || g === 'TH') t += ' , '; if (bl) br();
  };
  walk(el); return { t, map };
}
/* the rectangles of the letters [a, b) in client coordinates, one a line */
function skLines(R) {
  const L = []; for (const r of R) { if (r.width < 1 || r.height < 2) continue; const q = L.find((x) => Math.min(x[3], r.bottom) - Math.max(x[1], r.top) > 0.5 * Math.min(x[3] - x[1], r.height) && r.left < x[2] + 40 && r.right > x[0] - 40); if (q) { q[0] = Math.min(q[0], r.left); q[1] = Math.min(q[1], r.top); q[2] = Math.max(q[2], r.right); q[3] = Math.max(q[3], r.bottom); } else L.push([r.left, r.top, r.right, r.bottom]); }
  return L;
}
function skClient(u, a, b) {
  const R = [], g = document.createRange();
  for (const m of u.map) {
    if (m.b <= a || m.a >= b) continue;
    try { if (m.el) { R.push(m.el.getBoundingClientRect()); continue; } const n = m.n.nodeValue.length, x = Math.max(0, a - m.a), y = Math.min(n, b - m.a); if (y <= x) continue; g.setStart(m.n, x); g.setEnd(m.n, y); for (const r of g.getClientRects()) R.push(r); } catch (e) { /* drawn again meanwhile */ }
  }
  return skLines(R);
}
/* the same in the coordinates of what holds the mark: the page, or the card of the question */
function skRects(u, a, b) {
  if (u.k === 'box') return u.r ? [u.r] : [];
  if (u.k === 'pdf') { const L = []; for (const m of u.map) { if (m.b <= a || m.a >= b) continue; const n = m.b - m.a, w = m.r[2] - m.r[0], x0 = m.r[0] + w * Math.max(0, a - m.a) / n, x1 = m.r[0] + w * Math.min(n, b - m.a) / n; L.push({ left: x0, right: x1, top: m.r[1], bottom: m.r[3], width: x1 - x0, height: m.r[3] - m.r[1] }); } return skLines(L); }
  /* the box was drawn again: its words are looked up anew, as long as they are the same */
  if (u.id && !u.el.isConnected) { const el = itemElOf(u.id); if (!el) return []; const d = skDom(el, u.md); u.el = el; u.map = d.t === u.t ? d.map : []; }
  const L = skClient(u, a, b); if (!L.length && u.id) { const it = findItem(u.id); return it ? [tightItemBox(it)] : []; }
  if (SK.host) { const h = SK.host.getBoundingClientRect(), bx = SK.host.clientLeft, by = SK.host.clientTop; return L.map((r) => [r[0] - h.left - bx, r[1] - h.top - by, r[2] - h.left - bx, r[3] - h.top - by]); }
  return L.map((r) => { const p = toLogical(r[0], r[1]), q = toLogical(r[2], r[3]); return [p[0], p[1], q[0], q[1]]; });
}
/* the printed words of a PDF page, line by line where they stand; two columns are read one after the other */
const SK_PUA = 'ฐ\u0e34\u0e35\u0e36\u0e37\u0e48\u0e49\u0e4a\u0e4b\u0e4c\u0e48\u0e49\u0e4a\u0e4b\u0e4cญ\u0e31\u0e4d\u0e47\u0e48\u0e49\u0e4a\u0e4b\u0e4c\u0e38\u0e39\u0e3a';
async function skPdf(it) {
  const doc = await pdfVecDoc(it.pdf.a), pg = doc && await doc.getPage(it.pdf.p); if (!pg) return null;
  const v = pg.getViewport({ scale: 1 }), k = (it.w || 1000) / v.width, tc = await pg.getTextContent(), I = [];
  for (const x of tc.items) { const s = String(x.str || '').replace(/[\uF700-\uF71A]/g, (c) => SK_PUA[c.charCodeAt(0) - 0xF700]).replace(/[\uE000-\uF8FF]/g, '').replace(/\n/g, ' '); if (!s.trim()) continue; const p = v.convertToViewportPoint(x.transform[4], x.transform[5]), h = Math.hypot(x.transform[2], x.transform[3]) || x.height || 10; I.push({ s, x0: p[0], x1: p[0] + (x.width || h * 0.5 * s.length), y: p[1], h }); }
  if (typeof pdfPageDone === 'function' && !(typeof PDFV !== 'undefined' && PDFV.pgs && PDFV.pgs.indexOf(pg) >= 0)) pdfPageDone(pg);
  if (!I.length) return null;
  /* a clear strip near the middle that hardly anything crosses, with lines on both sides */
  let mid = 0; for (let q = 0.38; q <= 0.62 && !mid; q += 0.02) { const X = v.width * q, cr = I.filter((t) => t.x0 < X - 3 && t.x1 > X + 3).length, l = I.filter((t) => t.x1 <= X + 3), r = I.filter((t) => t.x0 >= X - 3), near = l.filter((t) => t.x1 > X - 14).length + r.filter((t) => t.x0 < X + 14).length; const rows = (a) => new Set(a.map((t) => Math.round(t.y / 8))).size; if (cr <= I.length * 0.06 && near < I.length * 0.12 && rows(l) > 5 && rows(r) > 5) { const fr = r.filter((t) => t.x0 < X + v.width * 0.12).length; if (fr > 4) mid = X; } }
  const lines = (a) => { const R = []; for (const t of a) { let r = R.find((q) => Math.abs(q.y - t.y) < Math.max(3, t.h * 0.35)); if (!r) R.push(r = { y: t.y, h: t.h, l: [] }); r.l.push(t); r.h = Math.max(r.h, t.h); } R.sort((p, q) => p.y - q.y); for (const r of R) r.l.sort((p, q) => p.x0 - q.x0); return R; };
  let G = []; if (!mid) G = lines(I); else { const wide = lines(I.filter((t) => t.x0 < mid - 3 && t.x1 > mid + 3)), rest = I.filter((t) => !(t.x0 < mid - 3 && t.x1 > mid + 3)); let y0 = -1e9; for (const w of wide.concat([{ y: 1e9, l: [] }])) { const b = rest.filter((t) => t.y > y0 && t.y <= w.y); G = G.concat(lines(b.filter((t) => t.x0 < mid)), lines(b.filter((t) => t.x0 >= mid))); if (w.l.length) G.push(w); y0 = w.y; } }
  let t = '', pr = null; const map = [], right = Math.max.apply(null, I.map((q) => q.x1));
  for (const r of G) {
    const a = r.l[0], z = r.l[r.l.length - 1];
    if (pr) { /* a line that went on to the edge continues in the next one */ const e = pr.l[pr.l.length - 1], R = mid && e.x1 < mid ? mid : right, on = e.x1 > R - Math.max(30, (R - pr.l[0].x0) * 0.14) && r.y - pr.y < pr.h * 2.2 && r.y > pr.y && Math.abs(r.h - pr.h) < 2.5 && !/^\s*(?:\d{1,3}[.)]|[ก-ฮ][.)]|[-•])/.test(a.s); t += !on ? '\n' : /[A-Za-z,.]\s*$/.test(t) || /^[A-Za-z]/.test(a.s) ? ' ' : ''; }
    let x = null; for (const q of r.l) { if (x != null && q.x0 - x > q.h * 0.28 && !/\s$/.test(t)) t += q.x0 - x > q.h * 2.5 ? '\u2003' : ' '; const b = t.length; t += q.s; map.push({ a: b, b: t.length, r: [(it.x || 0) + q.x0 * k, (it.y || 0) + (q.y - q.h * 1.02) * k, (it.x || 0) + q.x1 * k, (it.y || 0) + (q.y + q.h * 0.34) * k] }); x = q.x1; } pr = r; 
  }
  return t.trim() ? { k: 'pdf', t: t.replace(/\u0E4D\u0E32/g, '\u0E33\u200b'), map } : null;
}
/* the handwriting read before (by the person's own asking) and still the same; unread: how many lines nobody has read */
async function skInk(units, only) {
  const st = shownStrokes().filter((r) => !only || only.has(r.s.id)).filter((r) => r.s && r.s.k !== 'h' && (r.s.p || []).length > 6), out = []; let left = new Set(st.map((r) => r.s.id));
  if (!st.length) return { out, left: [] }; const by = new Map(st.map((r) => [r.s.id, r]));
  const size = (ids) => { let b = null; for (const i of ids) { const q = sbox(by.get(i).s); b = b ? [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])] : q.slice(0, 4); } return b; };
  if (inkOn()) try {
    await need('aipages'); const pid = S.pid, ks = ((await ikIndex()).get(pid) || []).filter((k) => k[0] === 'i'), mem = ks.length ? await MODEV.aipages('apMem')() : null;
    const L = []; for (const k of ks) { const v = mem.get(k), t = (await ikTexts(pid, [k]))[0]; if (v && t && (v.ids || []).every((i) => by.has(i))) L.push({ ids: v.ids, t }); }
    L.sort((a, b) => b.ids.length - a.ids.length); for (const x of L) { if (x.ids.some((i) => !left.has(i))) continue; x.ids.forEach((i) => left.delete(i)); const b = size(x.ids); out.push({ k: 'box', t: x.t, r: b, y: b[1], x: b[0] }); }
    if (left.size && !only) { const pt = await ikPage(pid); if (pt) { /* a whole page read at once also has the typed words: only what is not among them */ const nz = (s) => s.replace(/[\s$*#_.,\\{}]/g, ''), had = nz(units.concat(out).map((u) => u.t).join('')); const l = pt.split('\n').filter((x) => { const q = nz(x); return q.length > 1 && had.indexOf(q) < 0 && !/^\[/.test(x.trim()); }); if (l.length) { const b = size(left); out.push({ k: 'box', t: l.join('\n'), r: b, y: b[1], x: b[0] }); } left = new Set(); } }
  } catch (e) { /* nothing read before */ }
  return { out, left: Array.from(left).map((i) => by.get(i)) };
}
async function skItems(l) {
  const out = [];
  for (const it of l) {
    if (!it) continue;
    if (it.pdf && it.pdf.a && isBgItem(it)) { const u = await skPdf(it).catch(() => null); if (u) out.push(Object.assign(u, { y: it.y || 0, x: it.x || 0 })); continue; }
    if ((!it.type || it.type === 'text') && it.md) { const el = itemElOf(it.id); if (!el) continue; const d = skDom(el, it.md); if (d.t.trim()) out.push({ k: 'dom', id: it.id, md: it.md, el, t: d.t, map: d.map, y: it.y || 0, x: it.x || 0 }); continue; }
    const cap = String(it.alt || it.caption || '').trim(), t = it.type === 'graph' && (it.exprs || []).length ? 'กราฟของ ' + it.exprs.map((e) => { e = String(e); return /\\/.test(e) ? '$' + e + '$' : e; }).join(' และ ') : cap && /^(img|svg|video|scene)$/.test(it.type) ? 'รูป ' + cap : ''; if (t) { const b = itemBox(it); out.push({ k: 'box', t, r: b, y: b[1], x: b[0] }); }
  }
  return out;
}
/* top to bottom; boxes that begin at about the same height, left to right */
function skOrder(u) { u.sort((a, b) => a.y - b.y); const o = []; let row = [], y = -1e9; const f = () => { row.sort((a, b) => a.x - b.x); o.push(...row); row = []; }; for (const x of u) { if (x.y > y + 22) { f(); y = x.y; } row.push(x); } f(); return o; }

/* ----- the ways in ----- */
async function rdPage() {
  if (!skMay()) return; const g = ++SK.run, pid = S.pid; if (!pid) return; const its = visibleItems().filter((it) => it && !(it.by === 'teacher' && it.hide === true));
  const U = await skItems(its), K = await skInk(U); if (g !== SK.run || pid !== S.pid) return; const all = skOrder(U.concat(K.out));
  if (!all.length) { if (K.left.length) skAskInk(K.left, false); else toast('หน้านี้ยังไม่มีข้อความให้อ่าน', 3200); return; }
  await skStart(all, 'page', null, K.left.length > 3 ? K.left : null);
}
async function rdSel() {
  if (!skMay()) return; const g = ++SK.run, sel = S.sel; if (!sel) return; const ride = sel.ride || new Set(), refs = sel.strokes.filter((r) => !ride.has(r.id)), U = await skItems(sel.items.map(findItem));
  if (refs.length) { const K = await skInk(U, new Set(refs.map((r) => r.id))); if (K.out.length) U.push(...K.out); else if (!U.length) { if (g === SK.run) skAskInk(refs, true); return; } }
  if (g !== SK.run) return; if (!U.length) { toast('ส่วนที่เลือกไม่มีข้อความให้อ่าน', 3000); return; }
  clearSel(); await skStart(skOrder(U), 'page');
}
/* a question of a set or of homework: the question and the choices as they stand, never which one is right */
async function rdQ(q) {
  if (!skMay()) return; ++SK.run; const p = q.parentNode, U = []; const add = (el, pre) => { const d = skDom(el); if (d.t.trim()) U.push({ k: 'dom', el, t: d.t, map: d.map, pre }); };
  add(q); const op = p.querySelector('.exopts');
  if (op) for (const b of op.querySelectorAll('.exopt')) { const l = b.querySelector('b'), s = b.querySelector('span'); if (s) { const d = skDom(b); U.push({ k: 'dom', el: b, t: d.t.replace(/^([ก-ฮ])\s*/, '$1 '), map: skShift(d, l) }); } }
  else if (p.querySelector('.siyn')) for (const x of p.querySelectorAll('.siyn .siyt')) add(x); /* statements answered yes or no (situ.js) */
  else { const n = q.nextElementSibling && Array.from(p.querySelectorAll('.note')).find((x) => /^\s*ก\./.test(x.textContent)); if (n) add(n); }
  if (U.length) await skStart(U, 'q', p, null, q);
}
/* a space goes in after the letter of a choice, so it is said by itself */
function skShift(d) { const m = /^([ก-ฮ])(\s*)/.exec(d.t); if (!m || m[2].length === 1) return d.map; const k = 1 - m[2].length; return d.map.map((x) => (x.a === 0 && x.b <= 1 + m[2].length ? x : Object.assign({}, x, { a: x.a + k, b: x.b + k }))); }
function skMay() { if (S.present || S.show || !flagOn('speak')) return false; if (RD.on) rdStop(); return true; }
/* handwriting is a picture until it has been read: offered, never done by itself */
function skAskInk(refs, sel) {
  toast((sel ? 'ลายมือที่เลือกยังไม่เคยอ่านเป็นข้อความ' : 'หน้านี้มีแต่ลายมือที่ยังไม่เคยอ่านเป็นข้อความ'), 9000, 'ให้ AI อ่าน', () => skAI(refs));
}
async function skAI(refs) {
  if (!needAI('read')) return; const pid = S.pid, g = ++SK.run, l = refs.map((r) => (r.s ? { layer: r.layer, id: r.s.id } : r)); const close = floatLine('กำลังอ่านลายมือ', true);
  try {
    const t = await readInkText(l); close(); if (g !== SK.run || pid !== S.pid) return; if (!t) { toast('อ่านลายมือส่วนนี้ไม่ออก', 3000); return; }
    let b = null; for (const r of l) { const s = findStroke(r); if (!s) continue; const q = sbox(s); b = b ? [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])] : q.slice(0, 4); }
    await skStart([{ k: 'box', t, r: b }], 'page');
  } catch (e) { close(); if (!(e && e.code === 'cancelled')) toast('อ่านลายมือไม่สำเร็จ ' + aiErr(e), 4000); }
}

/* ----- reading ----- */
async function skStart(units, kind, host, left, q) {
  const g = SK.run, s = skSyn(); if (!s) { toast(skHow(), 11000); return; }
  const ph = []; for (const u of units) for (const [a, b] of skPhrases(u.t)) { const say = skSay(u.t.slice(a, b)); if (say.some((p) => /[ก-๙A-Za-z]/.test(p.s))) ph.push({ u, a, b, say }); }
  if (!ph.length) { toast('ไม่มีข้อความให้อ่าน', 2600); return; }
  /* the microphone of the companion rests first: it would hear this voice */
  RD.on = true; window.dispatchEvent(new CustomEvent('burin-read', { detail: true }));
  SK.kind = kind; SK.host = host || null; SK.pid = S.pid; SK.nid = S.nid; SK.ph = ph; SK.i = 0; SK.paused = false; SK.left = left || null; SK.fails = 0; SK.begun = false; SK.q = q || null;
  skBar(true);
  const l = await skVoices(); if (g !== SK.run) return; SK.th = skPick(l, /^th/i); SK.en = skPick(l, /^en/i);
  const thai = ph.some((p) => p.say.some((x) => !x.en && /[ก-๙]/.test(x.s))); if (!SK.th && (thai || !SK.en)) { rdStop(); toast(skHow(), 11000); return; }
  const v = SK.th || SK.en; if (v.localService === false && store_ls.get('tp-rd-net') !== '1') { rdStop(); toast('เสียงของเบราว์เซอร์นี้แปลงที่เซิร์ฟเวอร์ของผู้ให้บริการเสียง ข้อความที่อ่านจะถูกส่งไปที่นั่น', 12000, 'ตกลง อ่านเลย', () => { store_ls.set('tp-rd-net', '1'); try { s.speak(new SpeechSynthesisUtterance(' ')); } catch (e) { /* said below */ } SK.run++; skStart(units, kind, host, left, q); }); return; }
  try { s.cancel(); } catch (e) { /* none */ } await skWait(window.BurinShell ? 320 : 90); if (g !== SK.run || !RD.on) return;
  clearInterval(SK.tick); SK.tick = setInterval(skLook, 200); skPhrase(0);
}
/* one phrase: cut where the voice changes, one utterance each, the next when it has ended. Short utterances one by one are what
   Safari needs: it falls silent some fifteen seconds into a long one */
async function skPhrase(i, soft) {
  const n = ++SK.turn, P0 = SK.ph[i]; clearTimeout(SK.wd); if (!RD.on) return; if (!P0) { skEnd(); return; }
  SK.i = i; SK.at = performance.now(); SK.paused = false; skBarSync(); skMark(P0); if (soft) { await skWait(120); if (n !== SK.turn || !RD.on) return; }
  const segs = []; for (const p of P0.say) { const en = !!(p.en && SK.en) || !SK.th, l = segs[segs.length - 1]; let t = p.s; if (!t) continue; if (!en) t = t.replace(/\s+/g, ' '); if (l && (l.en === en || !/[A-Za-zก-๙0-9]/.test(t))) { l.p.push({ at: l.t.length, p }); l.t += t; } else segs.push({ t, en, p: [{ at: 0, p }] }); }
  for (const g of segs) { g.t = g.t.replace(/[\s(“",]+$/, '').replace(/^([A-Za-z][^()]*)\)$/, '$1'); if (!/[A-Za-zก-๙0-9]/.test(g.t)) continue; const ok = await skUtter(g, P0, n); if (n !== SK.turn || !RD.on || SK.paused) return; if (!ok) { skFail(i); return; } }
  if (n === SK.turn) skPhrase(i + 1);
}
SK.turn = 0;
function skUtter(g, P0, n) {
  return new Promise((done) => {
    const s = skSyn(), u = new SpeechSynthesisUtterance(g.t.trim()), lead = g.t.length - g.t.replace(/^\s+/, '').length, v = g.en ? SK.en : SK.th; SK.u = u; /* kept: Chrome drops the end of one nobody holds */
    u.voice = v; u.lang = v.lang; u.rate = SK.rate; let over = false, started = false, tries = 0; const t0 = performance.now(), est = 2500 + g.t.length * 130 / SK.rate;
    const end = (ok) => { if (over) return; over = true; clearTimeout(SK.wd); done(ok); };
    u.onstart = () => { started = true; SK.begun = true; SK.fails = 0; }; u.onend = () => end(true); u.onerror = (e) => end(!!(e && /interrupted|canceled/.test(e.error || '')) || started);
    u.onboundary = (e) => { if (n !== SK.turn || over || typeof e.charIndex !== 'number') return; const at = e.charIndex + lead; let q = null; for (const x of g.p) if (x.at <= at) q = x; if (!q) return; const p = q.p, o = at - q.at; let a = p.a, b = p.b; if (p.lit || p.en) { const w = e.charLength || skWordAt(p.s, o); a = Math.min(p.b, p.a + o); b = Math.min(p.b, a + Math.max(1, w)); } skWord(P0, P0.a + a, P0.a + b); };
    const look = () => { if (over || n !== SK.turn) { end(true); return; } const t = performance.now() - t0;
      if (!started && t > 2600 && !s.speaking && !s.pending) { end(false); return; }
      if (!started && t > 3500 && tries < 1) { tries++; try { s.resume(); } catch (e) { /* none */ } }
      if (!started && t > 5000) { end(false); return; }
      if (started && t > est * 0.5 && !s.speaking && !s.pending) { end(true); return; } if (t > est * 3 + 6000) { end(true); return; } SK.wd = setTimeout(look, 400); };
    try { if (s.paused) s.resume(); s.speak(u); } catch (e) { end(false); return; } SK.wd = setTimeout(look, 400);
  });
}
/* a few words said for the companion that presents (palshow.js), at a pace of their own, without a mark or a control. Gives ok, stop,
   none (no voice for it here), net (made on a server: it has to be agreed to first) or fail */
async function skSpeak(text, rate, live) {
  const s = skSyn(); if (!s) return 'none'; if (!s.getVoices().length || !SK.got) { const l = await skVoices(); if (!live()) return 'stop'; SK.got = l.length > 0; SK.th = skPick(l, /^th/i); SK.en = skPick(l, /^en/i); }
  const say = skSay(text), thai = say.some((x) => !x.en && /[ก-๙]/.test(x.s)), v = thai ? SK.th : SK.th || SK.en; if (!v) return 'none'; if (v.localService === false && store_ls.get('tp-rd-net') !== '1') return 'net';
  const segs = []; for (const p of say) { const en = !!(p.en && SK.en) || !SK.th, l = segs[segs.length - 1], t = en ? p.s : String(p.s || '').replace(/\s+/g, ' '); if (!t) continue; if (l && (l.en === en || !/[A-Za-zก-๙0-9]/.test(t))) l.t += t; else segs.push({ t, en, p: [] }); }
  const n = ++SK.turn, P0 = { a: 0, b: 0, u: { k: 'box' } }; clearTimeout(SK.wd);
  for (const g of segs) { if (!/[A-Za-zก-๙0-9]/.test(g.t)) continue; const keep = SK.rate; SK.rate = rate; const q = skUtter(g, P0, n); SK.rate = keep; const ok = await q; if (n !== SK.turn || !live()) return 'stop'; if (!ok) return 'fail'; }
  return 'ok';
}
function skHush() { SK.turn++; clearTimeout(SK.wd); try { const s = skSyn(); if (s && (s.speaking || s.pending)) s.cancel(); } catch (e) { /* none */ } }
function skWordAt(t, o) { const m = /^[^\sก-๙]+/.exec(t.slice(o)); if (m) return m[0].length; const w = skWordsOf(t.slice(o, o + 40)); return w.length ? w[0].length : 1; }
/* it would not begin: once more after a pause, then said plainly */
async function skFail(i) { const n = SK.turn; SK.fails++; try { skSyn().cancel(); } catch (e) { /* none */ } await skWait(300); if (n !== SK.turn || !RD.on) return; if (SK.fails < 2) { skPhrase(i); return; } rdStop(); toast('เครื่องนี้ยังไม่ยอมอ่านออกเสียง ลองแตะอีกครั้ง', 4000); }
/* everything has been said: the marks leave; what could not be read is told, once, with the way to have it read */
function skEnd() { const l = SK.left; rdStop(); if (l && !SK.toldInk) { SK.toldInk = true; skAskMore(l); } }
function skAskMore(l) { toast('อ่านข้อความครบแล้ว ลายมือในหน้านี้ยังไม่เคยอ่านเป็นข้อความ', 7000, 'ให้ AI อ่าน', () => skAI(l)); }
function rdStop() {
  SK.run++; SK.turn++; clearTimeout(SK.wd); clearInterval(SK.tick); SK.tick = 0; const was = RD.on; RD.on = false; try { const s = skSyn(); if (s) s.cancel(); } catch (e) { /* none */ }
  if (SK.hl) { SK.hl.remove(); SK.hl = null; } if (SK.bar) { SK.bar.remove(); SK.bar = null; } if (SK.q) { const b = SK.q._rd; if (b) b.hidden = false; } SK.u = null; SK.ph = []; SK.host = null; SK.q = null;
  if (was) window.dispatchEvent(new CustomEvent('burin-read', { detail: false }));
}
function skHold() { if (SK.paused) { skPhrase(SK.i, true); return; } SK.turn++; clearTimeout(SK.wd); SK.paused = true; try { skSyn().cancel(); } catch (e) { /* none */ } skWord(null); skBarSync(); } /* the pause of some devices never comes back: it stops, and says the phrase again */
function skGo(d) { let i = SK.i + d; if (d < 0 && (performance.now() - SK.at > 1500 || SK.paused)) i = SK.i; i = Math.max(0, i); SK.turn++; clearTimeout(SK.wd); try { skSyn().cancel(); } catch (e) { /* none */ } if (i >= SK.ph.length) { rdStop(); return; } skPhrase(i, true); }
function skSpeed() { const k = SK_RATES.findIndex((x) => x[0] === SK.rate); skRate(SK_RATES[(k + 1) % SK_RATES.length][0]); if (RD.on && !SK.paused) { SK.turn++; clearTimeout(SK.wd); try { skSyn().cancel(); } catch (e) { /* none */ } skPhrase(SK.i, true); } }
function skRate(v) { SK.rate = v; store_ls.set('tp-rd-rate', String(v)); skBarSync(); document.querySelectorAll('#rdRate button').forEach((b) => b.setAttribute('aria-pressed', String(parseFloat(b.dataset.v) === v))); }
/* what ends it: another page or notebook, the question gone from the screen, a microphone, a hand that writes, the background */
function skLook() {
  if (!RD.on) return; if (SK.kind === 'page' ? S.pid !== SK.pid || S.nid !== SK.nid : !SK.host || !SK.host.isConnected || !SK.host.getClientRects().length || (SK.q && !SK.q.isConnected)) { rdStop(); return; }
  for (const q of P.values()) if (/^(draw|erase|shape|lasso|laser)$/.test(q.mode || '')) { rdStop(); return; }
  if (SK.kind === 'page') { skFitLayer(); skPlace(); }
}
window.addEventListener('pointerdown', (e) => { if (!RD.on) return; const t = e.target; if (SK.bar && SK.bar.contains(t)) return; if (e.pointerType === 'pen' && SK.kind === 'page' && vp.contains(t) && !(t.closest && t.closest('button'))) rdStop(); else setTimeout(skLook, 30); }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden && RD.on) rdStop(); }); window.addEventListener('pagehide', () => { if (RD.on) rdStop(); });

/* ----- the mark on what is being read, and the control ----- */
function skStyle() {
  if (document.getElementById('skStyle')) return; const s = document.createElement('style'); s.id = 'skStyle';
  s.textContent = '.rdhl { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; pointer-events: none; z-index: 4; }\n.rdhl.lt { mix-blend-mode: multiply; }\n.rdhl i { position: absolute; border-radius: 6px; background: rgba(255, 190, 40, 0.26); }\n.rdhl i.w { background: rgba(255, 160, 0, 0.34); }\n.rdhl i.b { background: rgba(255, 190, 40, 0.1); box-shadow: 0 0 0 2px rgba(214, 140, 0, 0.75); }\n'
    + '.rdhost { position: relative; }\n#rdBar { position: fixed; z-index: 19; display: flex; align-items: center; gap: 0; padding: 4px; border-radius: 16px; background: var(--surface); color: var(--fg); box-shadow: var(--shadow); box-sizing: border-box; font-family: var(--ui); }\n#rdBar.in { position: static; align-self: flex-start; width: max-content; max-width: 100%; box-shadow: none; border: 1px solid var(--line); margin: 6px 0; }\n'
    + '.rdbox { display: flex; flex-direction: column; gap: 12px; margin-bottom: 8px; }\n.rdrow { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 14px; }\n#rdBar button { min-width: 48px; height: 48px; padding: 0 10px; border: 0; border-radius: 12px; background: transparent; color: inherit; font: 600 15px/1.2 var(--ui); display: flex; align-items: center; justify-content: center; cursor: pointer; white-space: nowrap; touch-action: manipulation; }\n#rdBar button svg { width: 22px; height: 22px; display: block; }\n#rdBar button:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; }\n#rdBar .pl { background: var(--accent); color: var(--accent-fg); }\n#rdBar .sp { min-width: 76px; color: var(--accent); }\n@media (hover: hover) { #rdBar button:not(.pl):hover { background: var(--surface-2); } }';
  document.head.appendChild(s);
}
const SK_IC = { back: '<path d="M4.5 4v4.6h4.6 M4.9 8.4A7 7 0 1 1 4 12.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>', pause: '<path d="M7.5 5v12 M14.5 5v12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>', play: '<path d="M7 4.6l10 6.4-10 6.4z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>', next: '<path d="M5 5l7.5 6L5 17z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M16.5 5v12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>', x: '<path d="M6 6l10 10 M16 6L6 16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' };
function skBar() {
  skStyle(); if (SK.bar) SK.bar.remove(); const b = SK.bar = document.createElement('div'); b.id = 'rdBar'; b.className = 'no-ink'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'การอ่านออกเสียง');
  const mk = (k, label, f, cls) => { const x = document.createElement('button'); x.type = 'button'; x.dataset.k = k; if (cls) x.className = cls; if (SK_IC[k]) x.innerHTML = '<svg viewBox="0 0 22 22" aria-hidden="true">' + SK_IC[k] + '</svg>'; x.title = label; x.setAttribute('aria-label', label); x.onclick = (e) => { e.stopPropagation(); f(); }; b.appendChild(x); return x; };
  mk('back', 'อ่านซ้ำ', () => skGo(-1)); mk('pause', 'พัก', skHold, 'pl'); mk('next', 'ข้ามไปช่วงถัดไป', () => skGo(1)); mk('sp', 'ความเร็วของเสียง', skSpeed, 'sp'); mk('x', 'หยุดอ่าน', rdStop);
  if (SK.kind === 'q') { b.classList.add('in'); const h = SK.q._rd; h.after(b); h.hidden = true; } else { document.body.appendChild(b); skPlace(); } skBarSync();
}
function skBarSync() {
  const b = SK.bar; if (!b) return; const p = b.querySelector('[data-k="pause"]'), q = b.querySelector('[data-k="sp"]'); p.innerHTML = '<svg viewBox="0 0 22 22" aria-hidden="true">' + (SK.paused ? SK_IC.play : SK_IC.pause) + '</svg>'; p.title = SK.paused ? 'อ่านต่อ' : 'พัก'; p.setAttribute('aria-label', p.title); q.textContent = (SK_RATES.find((x) => x[0] === SK.rate) || SK_RATES[2])[1];
}
/* the first place that covers neither what is read nor the app's own bars */
function skPlace() {
  const b = SK.bar; if (!b || SK.kind === 'q') return; const v = vp.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, X = [], W0 = window.innerWidth; const add = (r, m) => { if (r && r.width > 2 && r.height > 2) X.push([r.left - m, r.top - m, r.right + m, r.bottom + m]); };
  for (const q of ['#dock', '.pagenav', '#selbar', '#laBar', '#audDot', '#livePill', '#studentPill', '#palEar', '#fdPanel', '.lpbox', '#toast']) for (const e of document.querySelectorAll(q)) if (!e.hidden && e.offsetParent !== null) add(e.getBoundingClientRect(), 6);
  const now1 = X.length; if (SK.hl) for (const e of SK.hl.children) add(e.getBoundingClientRect(), 10);
  const L = v.left + 12, R = v.right - w - 12, C = Math.round((v.left + v.right - w) / 2), T = Math.max(v.top, 0) + 12, B = Math.min(v.bottom, window.innerHeight) - h - 14; const try1 = (n) => { for (const y of [B, B - 58, T, T + 64, T + 124]) for (const x of [C, R, L]) { if (x < 4 || x + w > W0 - 4) continue; if (!X.slice(0, n).some((r) => r[0] < x + w && r[2] > x && r[1] < y + h && r[3] > y)) return [x, y]; } return null; };
  const old = SK.spot, ok = old && b.style.left && !X.some((r) => r[0] < old[0] + w && r[2] > old[0] && r[1] < old[1] + h && r[3] > old[1]) && old[0] >= 4 && old[0] + w <= W0 - 4 && old[1] <= B; if (ok) return;
  const at = try1(X.length) || try1(now1) || [Math.max(4, Math.min(C, W0 - w - 4)), B]; SK.spot = at; b.style.left = at[0] + 'px'; b.style.top = at[1] + 'px';
}
/* on light paper the mark lies under the letters like ink of a marker */
function skLight() { if (!SK.host) return !darkBg(curBg()); const m = /^\s*#(..)/.exec(getComputedStyle(document.documentElement).getPropertyValue('--surface')); return !m || parseInt(m[1], 16) > 127; }
function skLayer() { if (SK.hl && SK.hl.isConnected) return SK.hl; const d = SK.hl = document.createElement('div'); d.className = 'rdhl'; d.setAttribute('aria-hidden', 'true'); if (skLight()) d.classList.add('lt'); if (SK.host) { SK.host.classList.add('rdhost'); SK.host.appendChild(d); } else pageEl.appendChild(d); skFitLayer(); return d; }
function skFitLayer() { const d = SK.hl; if (d && !SK.host && d.style.transform !== itemsEl.style.transform) d.style.transform = itemsEl.style.transform; } /* the page is drawn at its own scale, like its boxes */
function skDraw(L, cls, pad) { const d = skLayer(); for (const r of L) { const i = document.createElement('i'); if (cls) i.className = cls; i.style.cssText = 'left:' + (r[0] - pad).toFixed(1) + 'px;top:' + (r[1] - 1).toFixed(1) + 'px;width:' + (r[2] - r[0] + 2 * pad).toFixed(1) + 'px;height:' + (r[3] - r[1] + 2).toFixed(1) + 'px'; d.appendChild(i); } }
function skMark(p) { const d = skLayer(); d.textContent = ''; const L = skRects(p.u, p.a, p.b); skDraw(L, p.u.k === 'box' ? 'b' : '', p.u.k === 'box' ? 6 : 3); skShow(L); if (SK.kind === 'page') skPlace(); }
function skWord(p, a, b) { const d = SK.hl; if (!d) return; d.querySelectorAll('i.w').forEach((x) => x.remove()); if (p && p.u.k !== 'box' && b > a) skDraw(skRects(p.u, a, b), 'w', 1); }
/* what is read is brought into view, never while a hand is on the page, nor when others see this page through this one */
function skShow(L) {
  if (!L.length) return; if (SK.kind === 'q') { const e = SK.hl.firstChild; if (!e) return; const r = e.getBoundingClientRect(), z = SK.hl.lastChild.getBoundingClientRect(); if (r.top < 90 || z.bottom > window.innerHeight - 90) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  if (P.size || S.watchers > 0 || (typeof LIVE !== 'undefined' && LIVE.on && !isStudentSide()) || (typeof LIVE !== 'undefined' && LIVE.follow)) return;
  const k = S.base * S.zoom, h = vp.clientHeight, y0 = S.ty + L[0][1] * k, y1 = S.ty + L[L.length - 1][3] * k, w = vp.clientWidth, x0 = S.tx + Math.min.apply(null, L.map((r) => r[0])) * k, x1 = S.tx + Math.max.apply(null, L.map((r) => r[2])) * k; let ch = false;
  if (y0 < topY() - 4 || y1 > h - 80) { S.ty += h * 0.36 - y0; ch = true; } if (x1 - x0 < w - 20 && (x0 < 4 || x1 > w - 4)) { S.tx += w / 2 - (x0 + x1) / 2; ch = true; } if (ch) { S.pull = 0; clampT(); applyT(); }
}

/* ===== 3. larger letters for the app itself =====
   Every size written in the app's own style sheets is written again, multiplied by --rds, after them and in the same order. --rds is
   set on the sheets, the drawers, the menu and the messages only, and is 1 again on anything that is a page or a picture of one:
   what is on a page, and what others see, stays as it is. Off (normal letters), nothing of this is on the page */
const SK_SIZE = [['', 'ปกติ', 1], ['l', 'ใหญ่', 1.18], ['x', 'ใหญ่มาก', 1.38]];
const SK_ROOT = '.sheet, .drawer, #hwStudent, #toast, .labar, #rdBar, .tgpop, .pop, #acctPop', SK_KEEP = '.item, #page, .fpeek, #paSheet, #deckView, .tplpic, .nbcover, .cover, .bk, svg';
const SK_B = { el: null, t: 0, mo: null };
const skSizeNow = () => { const v = store_ls.get('tp-rd-size') || ''; return SK_SIZE.find((x) => x[0] === v) || SK_SIZE[0]; };
const skMul = (v) => { v = String(v).trim(); return /px|vw|vh|pt|rem/.test(v) ? 'calc(' + (/^calc|^min|^max|^clamp/.test(v) ? v : /^[\d.]+\w+$/.test(v) ? v : '(' + v + ')') + ' * var(--rds, 1))' : v; };
function skRules(L, out) {
  for (const r of Array.from(L)) {
    if (r.cssRules && !r.selectorText) { const head = r.media ? '@media ' + r.media.mediaText : r.conditionText && /^@supports/.test(r.cssText) ? '@supports ' + r.conditionText : ''; if (!head) continue; const q = []; skRules(r.cssRules, q); if (q.length) out.push(head + ' {\n' + q.join('\n') + '\n}'); continue; }
    if (!r.style || !r.selectorText) continue; const st = r.style; let fs = st.getPropertyValue('font-size'), im = st.getPropertyPriority('font-size'), lh = st.getPropertyValue('line-height');
    if (!fs) { const f = st.getPropertyValue('font') || (/(?:^|[{;\s])font:\s*([^;}]+)/.exec(r.cssText) || [])[1] || ''; if (!f) { if (!/px/.test(lh)) continue; } else { im = im || st.getPropertyPriority('font'); if (/\binherit\b/.test(f)) fs = 'inherit'; else { const m = /(?:^|\s)((?:[\d.]+(?:px|em|rem|pt|%))|(?:clamp|calc|min|max)\([^)]*\))(?:\s*\/\s*([\d.]+(?:px)?))?/.exec(f); if (!m) continue; fs = m[1]; if (m[2] && /px/.test(m[2])) lh = m[2]; } } }
    const t = (fs ? 'font-size: ' + skMul(fs) + (im ? ' !important' : '') + ';' : '') + (/px/.test(lh) ? ' line-height: ' + skMul(lh) + ';' : ''); if (t) out.push(r.selectorText + ' { ' + t + ' }');
  }
}
function rdBig() {
  const z = skSizeNow(), bold = store_ls.get('tp-rd-bold') === '1', on = (z[2] > 1 || bold) && flagOn('speak') && !S.present && !S.show; if (SK_B.mo) { SK_B.mo.disconnect(); SK_B.mo = null; }
  if (!on) { if (SK_B.el) { SK_B.el.remove(); SK_B.el = null; } return; }
  const out = []; if (z[2] > 1) for (const s of Array.from(document.styleSheets)) { if (!s.ownerNode || s.ownerNode.tagName !== 'STYLE' || s.ownerNode.id === 'skBig' || (s.ownerNode.closest && s.ownerNode.closest('mjx-container, .item'))) continue; try { skRules(s.cssRules, out); } catch (e) { /* not ours to read */ } }
  const head = z[2] > 1 ? SK_ROOT + ' { --rds: ' + z[2] + '; }\n.sheet, .drawer, #hwStudent { font-size: calc(15px * var(--rds, 1)); }\n' + SK_KEEP.split(', ').map((x) => '.sheet ' + x + ', .drawer ' + x + ', #hwStudent ' + x).join(', ') + ', #paSheet, #deckView { --rds: 1; }\n@media (max-width: 480px) { ' + SK_ROOT + ' { --rds: ' + Math.min(z[2], 1.28) + '; } }\n' : '';
  const e = document.createElement('style'); e.id = 'skBig'; e.textContent = out.join('\n') + '\n' + head + SK_FIX + (bold ? '.sheet, .drawer, #hwStudent, #toast, .labar { --muted: var(--fg); font-weight: 500; }\n.sheet .item, .drawer .item, #hwStudent .item { font-weight: 400; }\n' : '');
  if (SK_B.el) SK_B.el.remove(); document.head.appendChild(e); SK_B.el = e;
  /* a part loaded later brings its own style: taken in as well */
  SK_B.mo = new MutationObserver((l) => { if (!l.some((m) => Array.from(m.addedNodes).some((x) => x.tagName === 'STYLE' && x.id !== 'skBig' && !/^MJX/.test(x.id)))) return; clearTimeout(SK_B.t); SK_B.t = setTimeout(rdBig, 60); }); SK_B.mo.observe(document.head, { childList: true });
}
/* the few places made for one size of letter */
const SK_FIX = '.exch span { white-space: nowrap; }\n.sheet .psw, .sheet .pap, .drawer .pap { --rds: 1.12; }\n';

/* ----- the settings ----- */
function rdSet() { const h = document.getElementById('rdSet'); if (!h) return; h.hidden = !flagOn('speak') || S.present || S.show; if (!h.hidden) skSetDraw(); }
function skSetDraw() {
  const box = document.getElementById('rdSetBox'); if (!box) return; const z = skSizeNow()[0]; skStyle();
  const seg = (id, label, L, cur) => '<div class="rdrow"><span class="label" id="' + id + 'L">' + label + '</span><span class="seg" id="' + id + '" role="group" aria-labelledby="' + id + 'L">' + L.map((x) => '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (String(x[0]) === String(cur)) + '">' + x[1] + '</button>').join('') + '</span></div>';
  box.innerHTML = seg('rdSize', 'ขนาดตัวอักษรของแอป', SK_SIZE, z) + '<div class="note"><span class="nowrap">มีผลกับเมนู แผ่น</span> <span class="nowrap">โจทย์ และการบ้าน</span> <span class="nowrap">เฉพาะเครื่องนี้</span> <span class="nowrap">ไม่เปลี่ยนสิ่งที่อยู่ในหน้า</span>' + (flagOn('loupe') && S.pid ? ' <span class="nowrap">ดูจุดเล็กในหน้า</span> <span class="nowrap">ใช้แว่นขยาย</span>' : '') + '</div>'
    + '<div class="switch"><span><b>ตัวอักษรเข้มขึ้น</b><small>ข้อความสีเทาเป็นสีเข้ม และเส้นอักษรหนาขึ้น</small></span><button class="tg" id="rdBold" role="switch" aria-checked="' + (store_ls.get('tp-rd-bold') === '1') + '" aria-label="ตัวอักษรเข้มขึ้น"><i></i></button></div>'
    + seg('rdRate', 'ความเร็วของเสียงอ่าน', SK_RATES, SK.rate) + '<div class="row2"><button class="btn" id="bRdTry" type="button">ลองฟังเสียง</button>' + (S.pid ? '<button class="btn" id="bRdPage2" type="button">อ่านหน้านี้ออกเสียง</button>' : '') + (flagOn('loupe') && S.pid ? '<button class="btn" id="bRdLoupe" type="button">เปิดแว่นขยาย</button>' : '') + '</div><div class="note" id="rdTryT" hidden></div>';
  box.querySelectorAll('#rdSize button').forEach((b) => { b.onclick = () => { if (b.dataset.v) store_ls.set('tp-rd-size', b.dataset.v); else store_ls.del('tp-rd-size'); rdBig(); skSetDraw(); }; });
  box.querySelectorAll('#rdRate button').forEach((b) => { b.onclick = () => skRate(parseFloat(b.dataset.v)); });
  box.querySelector('#rdBold').onclick = () => { if (store_ls.get('tp-rd-bold') === '1') store_ls.del('tp-rd-bold'); else store_ls.set('tp-rd-bold', '1'); rdBig(); skSetDraw(); };
  box.querySelector('#bRdTry').onclick = () => rdTap(rdTry); const p = box.querySelector('#bRdPage2'), l = box.querySelector('#bRdLoupe'); if (p) p.onclick = () => { $('#menu').hidden = true; rdTap(() => rdPage()); }; if (l) l.onclick = () => { $('#menu').hidden = true; lpToggle(); };
}
/* one line to hear the voice and its speed, with a formula and a unit in it */
async function rdTry() {
  if (!skMay()) return; ++SK.run; const h = document.getElementById('rdTryT'); if (!h) return; h.hidden = false; h.textContent = 'รถวิ่งด้วยความเร็ว 20 m/s เป็นเวลา 5 s ได้ระยะทาง s = vt เท่ากับ 100 เมตร'; const d = skDom(h);
  h._rd = h._rd || (() => { const a = document.createElement('span'); a.hidden = true; h.after(a); return a; })(); await skStart([{ k: 'dom', el: h, t: d.t, map: d.map }], 'q', h.parentNode, null, h);
}

