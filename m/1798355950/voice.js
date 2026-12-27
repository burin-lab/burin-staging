/* BURIN part: voice (loaded when first used) */
// Voice command parser (task 3.10). Pure functions: no DOM, no app state, no AI.
// Voice is only a helper: silent unless called by name, acts only on a clear basic command.
// Old Safari: no optional chaining, no nullish operators, no regex lookbehind.

var VC_NAME = 'บุรินทร์';
var VC_MAX = 60; // longer speech after the name is talk, never guess from it

// Words allowed before the name
var VC_OPEN = ['สวัสดี', 'หวัดดี', 'โอเค', 'เอ่อ', 'อืม', 'น้อง', 'เฮ้', 'เฮ', 'นี่', 'hey', 'hi', 'ok'];
// One stray sound right before the name (a breath the recognizer wrote down), once only, longest first
var VC_STRAY = ['เอ้อ', 'เออ', 'เอ้า', 'อ้อ', 'อ่า', 'อ้า', 'อะ', 'เอ๊ะ', 'เอ๊', 'เอ', 'ย่ะ', 'ยะ', 'น่ะ', 'นะ'];
// Polite and filler words around a command
var VC_PRE = /^(?:ครับผม|ครับ|คับ|ค่ะ|คะ|จ๊ะ|จ๋า|จ้ะ|จ้า|ฮะ|เอ่อ|อืม|ช่วย|กรุณา|รบกวน|ขอ|ลอง|หน่อย|please)/;
var VC_POST = /(?:ครับผม|ครับ|คับ|ค่ะ|คะ|ค่า|จ้ะ|จ้า|จ๊ะ|จ๋า|ฮะ|ฮับ|ได้ไหม|ได้มั้ย|ได้หรือเปล่า|ให้หน่อย|หน่อย|ให้ที|ให้|ที|ด้วย|นะ|น่ะ|เลย|สิ|ซิ|ดิ|please)$/;

// Number as digits or Thai words, 1 to 999
var VC_D = 'หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า';
var VC_NUM = '(?:\\d{1,3}(?![\\d#])|(?:(?:' + VC_D + ')?ร้อย)(?:(?:ยี่|' + VC_D + ')?สิบ)?(?:เอ็ด|' + VC_D + ')?' +
  '|(?:ยี่|' + VC_D + ')?สิบ(?:เอ็ด|' + VC_D + ')?|' + VC_D + ')';

var VC_V = '(?:เปลี่ยนเป็น|เปลี่ยนมาใช้|เปลี่ยนไปใช้|กลับไปใช้|กลับมาใช้|สลับไปใช้|สลับเป็น|ใช้|เอา|เลือก|หยิบ|ขอ|เปิด)?';
var VC_HL = '(?:(?:ปากกา)?(?:เน้นข้อความ|เน้นคำ|ไฮ[ไใ]ล[้๊]?(?:ท์|ต์|ท|ต)?)|highlighter|highlight)';
var VC_COL = { 'แดง': 'red', 'น้ำเงิน': 'blue', 'ฟ้า': 'blue', 'เขียว': 'green', 'ดำ': 'black', 'เหลือง': 'yellow', 'ส้ม': 'orange', 'ม่วง': 'purple', 'ชมพู': 'pink', 'น้ำตาล': 'brown' };
var VC_GO = '(?:(?:ไป|เปิด|กลับไป|กระโดดไป|เลื่อนไป|ข้ามไป|ไปดู|ดู)(?:ที่|ยัง)?)?';
var VC_W = '(?:ทำ|ปรับ|ขอ|เอา)?';
var VC_TOOL = 'ปากกา(?!เน้น)|ดินสอ|' + VC_HL;

// re matches text with spaces and punctuation removed; tone marks matter (หน้า is not หนา)
var VC_CMDS = [
  { id: 'next', th: 'หน้าถัดไป', say: 'หน้าถัดไป', re: VC_GO + 'หน้า(?:ถัดไป|ต่อไป)|พลิกหน้า|ถัดไป|nextpage' },
  { id: 'prev', th: 'หน้าก่อน', say: 'หน้าก่อน', re: '(?:(?:ย้อนกลับไป|ย้อนกลับ|ย้อนไป|ย้อน|กลับไป|กลับ|ไป|เปิด|ดู)(?:ที่|ยัง)?)?หน้า(?:ก่อนหน้านี้|ก่อนหน้า|ก่อน|ที่แล้ว|เมื่อกี้)|(?:ย้อน|ถอย)หน้า|previouspage' },
  { id: 'goto', th: 'ไปหน้าที่ต้องการ', say: 'ไปหน้า 5', re: VC_GO + 'หน้า(?:ที่|หมายเลข|เลข)?(' + VC_NUM + ')' },
  { id: 'addpage', th: 'เพิ่มหน้าใหม่', say: 'เพิ่มหน้า', re: '(?:เพิ่ม|สร้าง|แทรก)หน้า(?:กระดาษ)?(?:ใหม่)?(?:อีก(?:หนึ่ง)?หน้า)?|(?:ขอ|เปิด|ต่อ|เอา|ขึ้น)?หน้า(?:กระดาษ)?ใหม่|(?:(?:ขอ|เพิ่ม)(?:หน้า)?)อีก(?:หนึ่ง)?หน้า(?:หนึ่ง)?|ขอหน้าเพิ่ม|newpage|addpage' },
  { id: 'pen', th: 'ปากกา', say: 'ใช้ปากกา', re: VC_V + 'ปากกา' },
  { id: 'pencil', th: 'ดินสอ', say: 'ใช้ดินสอ', re: VC_V + 'ดินสอ' },
  { id: 'highlighter', th: 'ปากกาเน้นข้อความ', say: 'ไฮไลต์', re: VC_V + VC_HL },
  { id: 'eraser', th: 'ยางลบ', say: 'ยางลบ', re: VC_V + '(?:ยางลบ|eraser)' },
  { id: 'lasso', th: 'บ่วงเลือก', say: 'บ่วง', re: VC_V + '(?:(?:เครื่องมือ)?บ่วง(?:เลือก)?|เครื่องมือเลือก|lasso)|เลือก' },
  { id: 'laser', th: 'เลเซอร์', say: 'เลเซอร์', re: VC_V + '(?:(?:ปากกา|แสง|ตัวชี้)?เลเซ[่้]?อ่?(?:ร์|ร)?(?:พอยเตอร์)?|laser)' },
  // the word สี is required: a bare colour word is not a command
  { id: 'color', th: 'เปลี่ยนสี', say: 'สีแดง', re: '(?:เปลี่ยน|ใช้|เอา|เลือก)?(?:เป็น)?(?:สี(' + VC_TOOL + ')(?:เป็น)?(?:สี)?|(' + VC_TOOL + ')?(?:เป็น)?สี(?:เป็นสี|เป็น)?)(' + Object.keys(VC_COL).join('|') + ')' },
  { id: 'thicker', th: 'เส้นหนาขึ้น', say: 'เส้นหนาขึ้น', re: VC_W + '(?:เส้น|ลายเส้น|หัวปากกา|ปากกา)(?:ให้)?(?:หนา|ใหญ่)(?:ขึ้น|กว่านี้)?(?:อีก)?|' + VC_W + '(?:ให้)?หนา(?:ขึ้น|กว่านี้)(?:อีก)?|เพิ่มความหนา(?:ของ)?(?:เส้น)?' },
  { id: 'thinner', th: 'เส้นบางลง', say: 'เส้นบางลง', re: VC_W + '(?:เส้น|ลายเส้น|หัวปากกา|ปากกา)(?:ให้)?(?:บาง|เล็ก)(?:ลง|กว่านี้)?(?:อีก)?|' + VC_W + '(?:ให้)?บาง(?:ลง|กว่านี้)(?:อีก)?|ลดความหนา(?:ของ)?(?:เส้น)?' },
  { id: 'undo', th: 'เลิกทำ', say: 'เลิกทำ', re: '(?:เลิกทำ|ย้อนกลับ|อันดู|อันโด|undo)(?:อีก(?:ครั้ง|ที)?)?|ย้อน' },
  { id: 'redo', th: 'ทำซ้ำ', say: 'ทำซ้ำ', re: '(?:ทำซ้ำ|รีดู|redo)(?:อีก(?:ครั้ง|ที)?)?' },
  { id: 'zoomin', th: 'ซูมเข้า', say: 'ซูมเข้า', re: '(?:ซูมเข้า|ซูมอิน|zoomin)(?:อีก)?|(?:ซูม)?ขยาย(?:หน้าจอ|หน้า|ภาพ)?(?:ขึ้น)?(?:อีก)?|ซูมให้ใหญ่ขึ้น' },
  { id: 'zoomout', th: 'ซูมออก', say: 'ซูมออก', re: '(?:ซูมออก|ซูมเอาท์|ซูมเอาต์|zoomout)(?:อีก)?|ย่อ(?:หน้าจอ|หน้า|ภาพ)?(?:ลง)?(?:อีก)?|ซูมให้เล็กลง' },
  { id: 'fit', th: 'พอดีหน้า', say: 'พอดีหน้า', re: '(?:(?:ซูม|ขยาย|ย่อ|ปรับ)?(?:ให้|ขนาด)?)?พอดี(?:หน้าจอ|หน้า|จอ)|(?:ซูม|ขยาย|ย่อ|ปรับ)ให้พอดี|ดูทั้งหน้า|พอดี(?:น่ะ|นะ|น่า|น้า|หนา)' },
  { id: 'stop', th: 'หยุดฟัง', say: 'หยุดฟัง', re: '(?:หยุดฟัง|เลิกฟัง|หยุดรับเสียง|ปิดรับเสียง|ปิดการฟัง)(?:เสียง)?(?:ได้แล้ว|ก่อน)?|ปิด(?:เสียง)?ไม(?:ค์|ค|ก์|ล์|โครโฟน)(?:ได้แล้ว|ก่อน|ลง|ไป)?|stoplistening' }
];

// Too weak to guess from when found inside a longer sentence
var VC_WEAK = /^(?:เลือก|ย้อน|ย่อ|ขยาย|ถัดไป|พอดี(?:น่ะ|นะ|น่า|น้า|หนา))$/;
// Never guess: negation, past talk, questions, deleting, sending, switching off
var VC_NOGUESS = /อย่า|ไม่|ห้าม|don'?t|เมื่อวาน|เคย|ไปแล้ว|อะไร|ยังไง|อย่างไร|ทำไม|ไหม|มั้ย|หรือ|ส่ง|แชร์|ล้าง|เคลียร์|ปิด(?!ไม)|เลิกใช้|เอา(?!.*ซูมออก).*ออก/;

var VC_COMBINE = /[\u0E30-\u0E3A\u0E45\u0E47-\u0E4E]/; // vowel or mark that continues a Thai syllable

function vcFix(s) {
  return String(s || '').replace(/\u0E4D([\u0E48-\u0E4B]?)\u0E32/g, '$1\u0E33').replace(/เเ/g, 'แ').replace(/[\u200B\u2060\u00A0]/g, ' ');
}

// Loose form used for the NAME only
function vcNorm(s) {
  return vcFix(s).toLowerCase().replace(/[\s.\-]/g, '').replace(/ทร์/g, '').replace(/[ก-ฮ][ิุ]?์/g, '')
    .replace(/[\u0E48-\u0E4B]/g, '').replace(/ู/g, 'ุ').replace(/ี/g, 'ิ').replace(/ล/g, 'ร').replace(/นทร$/, 'น');
}

// Length of the name at the start of s, or 0. Only the longest look-alike counts, so
// a longer word that merely starts with the name (บุรินทราชูทิศ) is not a call
function vcAt(s, targets, max) {
  for (var n = Math.min(s.length, max); n > 0; n--) {
    var p = s.slice(0, n), next = s.charAt(n);
    if (/[\s.\-]$/.test(p) || targets.indexOf(vcNorm(p)) < 0) continue;
    return VC_COMBINE.test(next) || (/[a-z]$/i.test(p) && /[a-z0-9]/i.test(next)) ? 0 : n;
  }
  return 0;
}

// Words after the name, or null when not called
function vcCalled(s, name) {
  var own = vcNorm(name) ? String(name) : VC_NAME, t = [vcNorm(own)];
  if (t[0] === vcNorm(VC_NAME)) t.push('burin');
  var max = own.length * 2 + 8, stray = false;
  for (var i = 0; i < 4; i++) {
    s = s.replace(/^[\s.,!?…"'“”]+/, '');
    var n = vcAt(s, t, max);
    if (n) return s.slice(n).replace(/^[\s.,!?…"'“”:\-]+|[\s.,!?…"'“”]+$/g, '');
    var low = s.toLowerCase(), cut = 0;
    for (var j = 0; j < VC_OPEN.length && !cut; j++) {
      var o = VC_OPEN[j];
      if (low.indexOf(o) === 0 && !(/^[a-z]/.test(o) && /[a-z]/.test(low.charAt(o.length)))) cut = o.length;
    }
    for (j = 0; j < VC_STRAY.length && !cut && !stray; j++) if (low.indexOf(VC_STRAY[j]) === 0) { cut = VC_STRAY[j].length; stray = true; }
    if (!cut) return null;
    s = s.slice(cut);
  }
  return null;
}

// Text for command matching. '#' keeps "5 6" or "1.5" from joining into one number
function vcSquash(s) {
  return s.toLowerCase().replace(/[๐-๙]/g, function (c) { return String(c.charCodeAt(0) - 0x0E50); })
    .replace(/(\d)[\s.,:\-]+(?=\d)/g, '$1#').replace(/[\s.,!?…"'“”‘’():;\-–ๆ]/g, '');
}

function vcNum(s) {
  if (/^\d+$/.test(s)) return Number(s);
  var d = { 'หนึ่ง': 1, 'เอ็ด': 1, 'สอง': 2, 'ยี่': 2, 'สาม': 3, 'สี่': 4, 'ห้า': 5, 'หก': 6, 'เจ็ด': 7, 'แปด': 8, 'เก้า': 9 };
  var n = 0, m = /^(.*?)ร้อย(.*)$/.exec(s);
  if (m) { n = (d[m[1]] || 1) * 100; s = m[2]; }
  m = /^(.*?)สิบ(.*)$/.exec(s);
  if (m) { n += (d[m[1]] || 1) * 10; s = m[2]; }
  return n + (d[s] || 0);
}

// Command object from a regex match, or null
function vcMake(c, m) {
  if (c.id === 'goto') {
    var n = vcNum(m[1]);
    return n >= 1 && n <= 999 ? { id: c.id, arg: n } : null;
  }
  if (c.id !== 'color') return { id: c.id };
  var out = { id: c.id, arg: VC_COL[m[3]] }, tool = m[1] || m[2];
  if (tool) out.tool = tool === 'ปากกา' ? 'pen' : tool === 'ดินสอ' ? 'pencil' : 'highlighter';
  return out;
}

function vcExact(t) {
  for (var i = 0; i < VC_CMDS.length; i++) {
    var c = VC_CMDS[i];
    if (!c.full) c.full = new RegExp('^(?:' + c.re + ')$');
    var m = c.full.exec(t);
    if (m) return vcMake(c, m);
  }
  return null;
}

// Remove filler one word at a time, trying the command before each cut
function vcStrip(t) {
  var seen = [t], k = 0;
  while (k < seen.length && seen.length < 60) {
    var s = seen[k++];
    var cmd = vcExact(s);
    if (cmd) return { cmd: cmd, bare: false };
    var a = s.replace(VC_PRE, ''), b = s.replace(VC_POST, '');
    if (!a || !b) return { cmd: null, bare: true };
    if (a !== s && seen.indexOf(a) < 0) seen.push(a);
    if (b !== s && seen.indexOf(b) < 0) seen.push(b);
  }
  return { cmd: null, bare: false };
}

// The one command contained in a sentence, or null when none or several
function vcGuess(t) {
  if (t.length > VC_MAX || VC_NOGUESS.test(t) || /ลบ/.test(t.replace(/ยางลบ/g, ''))) return null;
  var hits = [];
  VC_CMDS.forEach(function (c) {
    if (!c.part) c.part = new RegExp(c.re, 'g');
    var re = c.part, m;
    re.lastIndex = 0;
    while ((m = re.exec(t))) {
      var cmd = vcMake(c, m);
      if (cmd && !VC_WEAK.test(m[0])) hits.push({ a: m.index, b: m.index + m[0].length, cmd: cmd });
      re.lastIndex = m.index + 1;
    }
  });
  // longest first; drop a hit that overlaps one already kept
  hits.sort(function (x, y) { return (y.b - y.a) - (x.b - x.a); });
  var kept = [];
  hits.forEach(function (h) {
    if (!kept.some(function (q) { return h.a < q.b && q.a < h.b; })) kept.push(h);
  });
  var one = kept.length ? JSON.stringify(kept[0].cmd) : '';
  return one && kept.every(function (h) { return JSON.stringify(h.cmd) === one; }) ? kept[0].cmd : null;
}

// The share of what was said after the name that is the guessed command itself, 0 to 1: near 1 it was
// meant as a command and misheard, low it is talk that happens to have such a word in it
function vcShare(rest) {
  var t = vcSquash(vcFix(rest)), c = vcGuess(t), n = 0;
  if (!c) return 0;
  VC_CMDS.forEach(function (d) {
    var re = d.part, m;
    if (!re) return;
    re.lastIndex = 0;
    while ((m = re.exec(t))) {
      var x = vcMake(d, m);
      if (x && !VC_WEAK.test(m[0]) && JSON.stringify(x) === JSON.stringify(c)) n = Math.max(n, m[0].length);
      re.lastIndex = m.index + 1;
    }
  });
  return n / t.length;
}
// Told to stop listening, for one who listens: the plain order alone, also without the name, or after a name that was
// misheard. Turning a microphone off must never depend on being heard well. Not when it is told not to. near: a talk is
// going on; else "stop listening" alone may be said to a class, and only the microphone by its name counts
function vcStop(words, name, near) {
  var t = vcSquash(vcFix(words)), own = String(name || VC_NAME), max = Math.min(t.length - 5, vcSquash(own).length + 6);
  if (t.length > 40) return false;
  for (var i = 0; i <= max; i++) {
    if (i && VC_COMBINE.test(t.charAt(i))) continue;
    var a = t.slice(0, i), c = vcStrip(t.slice(i)).cmd;
    if (!c || c.id !== 'stop') continue;
    if (!i && (near || /ไม(?:ค|ก์|ล์|โคร)/.test(t))) return true;
    if (!i) continue;
    if (!VC_NOGUESS.test(a) && vcLike(a, own) >= 0.4) return true;
  }
  return false;
}
// The command in a few Thai words
function vcWords(c) {
  if (c.id === 'goto') return 'ไปหน้า\u00a0' + c.arg;
  if (c.id === 'color') for (var k in VC_COL) if (VC_COL[k] === c.arg) return 'สี' + k;
  for (var i = 0; i < VC_CMDS.length; i++) if (VC_CMDS[i].id === c.id) return VC_CMDS[i].say;
  return '';
}

// k: quiet (not called, nothing kept), name, cmd, unsure
function vcHear(text, name) {
  var said = vcFix(text).trim();
  var rest = vcCalled(said, name);
  if (rest === null) return { k: 'quiet', cmd: null, rest: '', said: '' };
  var t = vcSquash(rest);
  var r = t ? vcStrip(t) : { cmd: null, bare: true };
  if (r.cmd) return { k: 'cmd', cmd: r.cmd, rest: rest, said: said };
  if (r.bare) return { k: 'name', cmd: null, rest: '', said: said };
  return { k: 'unsure', cmd: vcGuess(t), rest: rest, said: said };
}

// Can more words still turn this command into another one ("ไปหน้า 1" then "2", "ปากกา" then "สีแดง")
var VC_MORE = ['สีแดง', 'แดง', 'เน้นข้อความ', 'เลเซอร์', 'หนาขึ้น', 'บางลง', 'หนา', 'บาง', 'หน้า', 'หน้าก่อน', 'ไปหน้าก่อน', 'ไปหน้าสอง', 'ก่อน', 'ที่แล้ว',
  'ให้พอดี', 'พอดีหน้า', 'สิบ', 'ร้อย', 'เอ็ด', 'สอง', '2'];
function vcGrows(words, name) {
  var rest = vcCalled(vcFix(words).trim(), name), t = rest === null ? '' : vcSquash(rest), now = t ? vcStrip(t).cmd : null;
  if (!now) return true;
  return VC_MORE.some(function (x) { var c = vcStrip(t + x).cmd; return !!c && JSON.stringify(c) !== JSON.stringify(now); });
}

// Two pieces of one utterance as one text. over: the head of b may say the end of a again,
// with a syllable cut or misheard at the seam
function vcJoin(a, b, over) {
  a = String(a || '').trim(); b = String(b || '').trim();
  if (!a || !b) return a || b;
  if (over) {
    var A = vcSpaceless(a), B = vcSpaceless(b);
    if (A.t.slice(-24).indexOf(B.t) >= 0) return a; // only the repeated part so far
    for (var k = Math.min(40, A.t.length, B.t.length); k >= 2; k--) {
      for (var cut = 0; cut <= (k >= 4 ? 4 : 0); cut++) {
        for (var skip = 0; skip <= (k >= 4 ? 4 : 0); skip++) {
          var e = A.t.length - cut;
          if (e < k || skip + k > B.t.length || A.t.slice(e - k, e) !== B.t.slice(skip, skip + k)) continue;
          var tail = b.slice(B.at[skip + k - 1] + 1);
          if (!tail && cut) return a;
          return a.slice(0, A.at[e - 1] + 1) + tail;
        }
      }
    }
  }
  return a + ' ' + b;
}
function vcSpaceless(s) {
  var t = '', at = [];
  for (var i = 0; i < s.length; i++) if (!/\s/.test(s.charAt(i))) { t += s.charAt(i); at.push(i); }
  return { t: t, at: at };
}

/* What one utterance after another means, for both engines and for the browser. It is given the words as they come
   and asked again when wait() says. Times are in ms and come from outside.
   Events: { e: 'act', cmd, ms, early } do it now; { e: 'end', k, cmd, words, cuts, acted, same } the utterance is over
   (same false: it was obeyed early, but its words became something else).
   Words said without the name live here only until the utterance is over. */
var VC_SOON = 400;   // a complete command, unchanged for this long, need not wait for the end of the utterance
var VC_REST = 1500;  // the rest of an utterance that was cut is awaited this long
var VC_CALL = 4500;  // from the name said alone to the command that follows (about 4 s, and the recognizer's own delay)
var VC_LATE = 6000;  // sound given twice can still arrive this long after
var VC_SURE = 24;    // so many letters without the name in front, for VC_SURET ms: talk to somebody else
var VC_SURET = 1500;

function vcEar(name) {
  var E = { name: name, words: '', call: null, left: null }, base, at, first, acted, open, rest, cuts;
  function clear() { E.words = ''; E.head = ''; base = ''; at = 0; first = 0; acted = ''; open = false; rest = false; cuts = 0; }
  function read() {
    var r = vcHear(E.words, E.name);
    if (r.k === 'quiet' && E.call && first - E.call.at <= VC_CALL) {
      var j = vcHear(E.call.words + ' ' + E.words, E.name);
      if (j.k === 'cmd') return { k: 'cmd', cmd: j.cmd, words: E.call.words + ' ' + E.words };
    }
    return { k: r.k, cmd: r.cmd, words: E.words };
  }
  function act(r, ms, early) { acted = JSON.stringify(r.cmd); return { e: 'act', cmd: r.cmd, ms: ms, early: early }; }
  function end(now, ms) {
    var out = [], r = read(), was = E.words, a;
    if (r.k === 'cmd' && !acted) out.push(act(r, ms, false));
    a = acted;
    out.push({ e: 'end', k: r.k, cmd: r.cmd, words: was, cuts: cuts, acted: !!a, same: !a || (r.k === 'cmd' && JSON.stringify(r.cmd) === a) });
    E.call = r.k === 'name' || (r.k === 'unsure' && !r.cmd) ? { words: was, at: now - ms } : null;
    E.left = rest ? { words: was, at: now, acted: a } : null;
    clear();
    return out;
  }
  E.hear = function (d, now) {
    var t = String(d.text || '').trim();
    if (!open) {
      if (!t) return [];
      open = true; first = now;
      if (d.over && E.left && now - E.left.at <= VC_LATE) { base = E.left.words; acted = E.left.acted; }
      E.left = null;
    }
    var w = t ? (base ? vcJoin(base, t, d.over) : t) : E.words;
    if (w !== E.words) { E.words = w; at = now; }
    rest = false;
    if (!d.final) return [];
    if (!d.more) return end(now, d.ms == null ? now - at : d.ms);
    // so long a talk is no command; the mark in front keeps its new beginning from being taken for a call
    base = w.length > 400 ? '~' + w.slice(-300) : w;
    rest = true; at = now; cuts++;
    return [];
  };
  E.tick = function (now) {
    if (E.left && now - E.left.at > VC_LATE) E.left = null;
    if (!open) return [];
    if (rest && now - at >= VC_REST) return end(now, now - at);
    if (!acted && now - at >= VC_SOON) {
      var r = read();
      if (r.k === 'cmd' && !vcGrows(r.words, E.name)) return [act(r, now - at, true)];
    }
    return [];
  };
  // ms until tick is worth calling, or -1
  E.wait = function (now) {
    var t = [];
    if (open && !acted && now - at < VC_SOON) t.push(VC_SOON - (now - at));
    if (open && rest) t.push(Math.max(0, VC_REST - (now - at)));
    if (E.left) t.push(Math.max(0, VC_LATE + 1 - (now - E.left.at)));
    return t.length ? Math.min.apply(null, t) : -1;
  };
  E.isOpen = function () { return open; };
  // for a talk that flows (palflow.js): the words so far; and a complete command done now, whatever might still follow
  E.peek = function () { return open ? { words: E.words, first: first, at: at, acted: !!acted } : null; };
  E.obey = function (now) { var r = open && !acted ? read() : null; return r && r.k === 'cmd' ? [act(r, now - at, true)] : []; };
  // Surely not meant for the companion: the name can only stand in front, and what stands there has settled. Not while a
  // command may follow the name said alone. The recognizer need not hear the rest (drop)
  E.idle = function (now) {
    if (!open || acted || now - first < VC_SURET || (E.call && first - E.call.at <= VC_CALL)) return false;
    var head = vcSquash(E.words);
    if (head.length < Math.max(VC_SURE, vcSquash(String(E.name || '')).length + 18)) return false; // room for a greeting and a long name
    head = head.slice(0, 12);
    var same = head === E.head;
    E.head = head;
    return same && vcCalled(vcFix(E.words).trim(), E.name) === null;
  };
  E.drop = function () { E.call = null; E.left = null; clear(); };
  // listening stops: the words so far are all there is
  E.flush = function (now) { return open ? end(now, now - at) : []; };
  E.reset = E.drop;
  clear();
  return E;
}

// How alike two sentences sound, 0 to 1. Digits count as their Thai words
function vcFlat(s) {
  return vcNorm(vcSquash(vcFix(s)).replace(/#/g, '').replace(/\d{1,3}/g, function (x) {
    var d = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'], n = Number(x), h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, u = n % 10;
    return (h ? d[h] + 'ร้อย' : '') + (t ? (t === 1 ? '' : t === 2 ? 'ยี่' : d[t]) + 'สิบ' : '') + (u || !n ? (u === 1 && n > 10 ? 'เอ็ด' : d[u]) : '');
  }));
}
function vcLike(a, b) {
  a = vcFlat(a); b = vcFlat(b);
  if (!a || !b) return 0;
  var row = [], i, j;
  for (j = 0; j <= b.length; j++) row[j] = j;
  for (i = 1; i <= a.length; i++) {
    var diag = row[0]; row[0] = i;
    for (j = 1; j <= b.length; j++) {
      var up = row[j];
      row[j] = Math.min(up + 1, row[j - 1] + 1, diag + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      diag = up;
    }
  }
  return 1 - row[b.length] / Math.max(a.length, b.length);
}
// Words said while one sentence gave way to the next: [what belongs to a, what belongs to b]
function vcSplit(w, a, b) {
  var la = vcLike(w, a), lb = vcLike(w, b), best = Math.max(la, lb) + 0.1, out = la >= lb ? [w, ''] : ['', w];
  if (w.length > 200) return out;
  for (var i = 1; i < w.length; i++) {
    if (VC_COMBINE.test(w.charAt(i))) continue;
    var v = (vcLike(w.slice(0, i), a) + vcLike(w.slice(i), b)) / 2;
    if (v > best) { best = v; out = [w.slice(0, i).trim(), w.slice(i).trim()]; }
  }
  return out;
}
// Of the pieces heard, the run up to the last one that is most like the sentence
function vcBest(pieces, want) {
  var out = { text: '', like: -1, n: 0 }, t = '';
  for (var i = pieces.length - 1; i >= 0; i--) {
    t = t ? pieces[i] + ' ' + t : pieces[i];
    var v = vcLike(t, want);
    if (v > out.like) out = { text: t, like: v, n: pieces.length - i };
  }
  return out;
}

// Warning only, for the screen where the user names the companion
var VC_COMMON = 'ครับ ค่ะ คะ ดี นะ ครู หน้า สี ไป มา ได้ ใช่ ไม่ แล้ว เลย ด้วย เอา อัน นี่ นั่น โอเค ก็ คือ แบบ อะไร ผม เรา คุณ ทุกคน อาจารย์ นักเรียน สวัสดี ok yes no hey hi';
var VC_STARTS = 'หน้าถัดไป ถัดไป ไปหน้า พลิกหน้า ย้อนกลับ ย้อนหน้า กลับหน้า เพิ่มหน้า สร้างหน้า ปากกา ดินสอ ไฮไลต์ ยางลบ บ่วง เลือก เลเซอร์ สีแดง เปลี่ยนสี เส้นหนา เส้นบาง เลิกทำ อันดู ทำซ้ำ ซูมเข้า ซูมออก ขยาย พอดีหน้า หยุดฟัง ปิดไมค์ undo redo zoom';

function vcNameOk(name) {
  var n = vcNorm(name);
  var has = function (list) { return list.split(' ').map(vcNorm); };
  var why = has(VC_COMMON).indexOf(n) >= 0 ? 'common'
    : n.length < 3 ? 'short'
    : has(VC_STARTS).some(function (p) { return p.indexOf(n) === 0; }) ? 'command' : '';
  return { ok: !why, why: why };
}

/* ---------- task 3.10, first step: a sheet that tries the voice on this device (switch voice). It answers three
   questions before any voice command goes into the notebook: can this device turn Thai speech into text by itself, is the
   name heard, and does writing stay as fast while it listens. Nothing said here changes the notebook.
   Two ways of hearing: the iPad app (BurinShell.voice..., listening on and on only when the device does it by itself) and
   the browser's own speech recognition (one sentence per press, the browser sends the sound to its maker).
   What is said without the name is thrown away at once: only the sentences of the guided try are shown.
   The name and the commands are told apart by app/vcmd.js (the same part), which also joins the pieces of a sentence and
   says when a command may be obeyed (vcEar).
   The person sets the pace: a sentence stays until the next one is asked for, and can be read again as often as wanted.
   In the first test the sheet moved on by itself, so half a sentence counted as the answer and the rest fell on the next
   ones, and the report could not tell a slow reader from a word the device had lost ---------- */
const VX = { on: false, mode: '', busy: false, info: null, rec: null, ping: 0, i: 0, top: 0, res: [], quiet: 0, called: 0, ink: { off: [], on: [] }, last: '', log: [], ear: null, due: 0, own: 0, acts: [], was: -1, turned: 0, redo: '', engine: '', input: '', getting: false };
/* the sentences to read aloud: k is what the app should make of it, id the command, a its value. {n} is the name */
const VX_SAY = [
  { t: '{n} เพิ่มหน้าใหม่', k: 'cmd', id: 'addpage' },
  { t: '{n} หน้าถัดไป', k: 'cmd', id: 'next' },
  { t: 'วันนี้เราจะเรียนเรื่องการเคลื่อนที่แนวตรง', k: 'quiet' },
  { t: '{n} ย้อนหน้า', k: 'cmd', id: 'prev' },
  { t: '{n} ขอปากกาสีแดงหน่อย', k: 'cmd', id: 'color', a: 'red' },
  { t: 'ใครตอบได้ว่าความเร่งมีหน่วยเป็นอะไร', k: 'quiet' },
  { t: '{n} เปลี่ยนเป็นยางลบ', k: 'cmd', id: 'eraser' },
  { t: '{n} เลิกทำ', k: 'cmd', id: 'undo' },
  { t: 'เมื่อวาน {n} วาดรูปสวยมาก', k: 'quiet' },
  { t: '{n} ไปหน้าสิบสอง', k: 'cmd', id: 'goto', a: 12 },
  { t: 'ปีที่แล้วไปเที่ยวจังหวัดบุรีรัมย์', k: 'quiet' },
  { t: '{n} พอดีหน้า', k: 'cmd', id: 'fit' }
];
const VX_WHY = { away: 'หยุดฟังแล้ว เพราะออกจากแอป', ping: 'หยุดฟังแล้ว', interrupted: 'หยุดฟังแล้ว เพราะมีสายเข้าหรือแอปอื่นใช้ไมโครโฟน', error: 'หยุดฟังแล้ว เพราะการแปลงเสียงมีปัญหา', limit: 'หยุดฟังแล้ว เพราะครบเวลาของการกดหนึ่งครั้ง', hot: 'หยุดฟังแล้ว เพราะเครื่องร้อน พักสักครู่แล้วลองใหม่' };
const VX_ERR = {
  denied: 'ยังไม่ได้อนุญาตให้แปลงเสียงเป็นข้อความ เปิดได้ที่ การตั้งค่า ของเครื่อง แล้วเลือก BURIN',
  mic: 'ยังไม่ได้อนุญาตให้ใช้ไมโครโฟน เปิดได้ที่ การตั้งค่า ของเครื่อง',
  device: 'เครื่องนี้แปลงภาษาไทยในเครื่องไม่ได้ จึงไม่ฟังต่อเนื่อง ใช้แบบกดพูดได้',
  busy: 'การแปลงเสียงยังไม่พร้อม ลองอีกครั้งในอีกสักครู่',
  network: 'การแปลงเสียงของเบราว์เซอร์ต้องใช้อินเทอร์เน็ต',
  audio: 'เปิดไมโครโฟนไม่ได้ ลองปิดแอปอื่นที่ใช้ไมโครโฟนอยู่',
  none: 'เครื่องนี้ยังแปลงเสียงเป็นข้อความไม่ได้'
};
function vxPh(t) { return String(t).split(/ (?!ๆ)/).map((w) => '<span class="nowrap">' + esc(w) + '</span>').join(' '); }
/* the long sentences have no space in them: those may turn at a word, the short pieces (the name, a command) may not */
function vxBig(t) { return String(t).split(' ').map((w) => (w.length > 16 ? esc(w) : '<span class="nowrap">' + esc(w) + '</span>')).join(' '); }
function vxName() { return (store_ls.get('tp-vxname') || '').trim().slice(0, 20) || 'บุรินทร์'; }
function vxSay(i) { return VX_SAY[i].t.replace('{n}', vxName()); }
function vxShell() { const B = window.BurinShell; return B && B.voiceInfo && B.voiceStart ? B : null; }
function vxWeb() { return window.BurinShell ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null; }
/* what this device can do: way is app, web or none */
async function vxAsk() {
  const B = vxShell(); let r = null;
  if (B) { try { r = await B.voiceInfo(); } catch (e) { r = null; } VX.info = r && r.state === 'ready' ? Object.assign({ way: 'app' }, r) : { way: 'none' }; }
  else VX.info = vxWeb() ? { way: 'web', onDevice: false } : { way: 'none' };
  return VX.info;
}
/* before the first permission an iPad may say it cannot do Thai by itself: listening is offered and the app looks again */
function vxMay() { const I = VX.info || {}; return I.way === 'app' && (I.onDevice || I.auth === 'ask'); }
function vxAway() { const I = VX.info || {}; return I.way === 'web' || (I.way === 'app' && !I.onDevice); }
function vxMaker() { const I = VX.info || {}; return I.way === 'app' || /iPad|iPhone|Macintosh.*Safari/.test(navigator.userAgent) && !/Chrome|Edg/.test(navigator.userAgent) ? 'Apple' : 'ผู้ให้บริการของเบราว์เซอร์นี้'; }

/* ----- hearing ----- */
async function vxStart(mode) {
  if (VX.on || VX.busy) return;
  const I = VX.info || await vxAsk();
  if (I.way === 'none') { vxTell(VX_ERR.none, true); return; }
  if (mode === 'listen' && !vxMay()) { vxTell(VX_ERR.device, true); return; }
  /* the sound of a press leaves the device here: said once, before the first press */
  if (mode === 'push' && vxAway() && store_ls.get('tp-vxok') !== '1') { vxAskAway(mode); return; }
  VX.busy = true; vxTell(''); rdHush();
  try {
    if (I.way === 'app') {
      const r = await vxShell().voiceStart({ mode, names: [vxName()], gate: flagOn('earlight') });
      if (!r || !r.ok) { vxLog('start ' + ((r && r.error) || 'none')); await vxAsk(); if (r && r.message === 'stopped') return; vxTell(VX_ERR[(r && r.error)] || VX_ERR.audio, true); return; }
      const sh = $('#vxSheet');
      if (!sh || sh.hidden || document.hidden) { vxShell().voiceStop(); return; } /* closed while the device was asking */
      vxEngine(r); vxOn(mode); vxAsk().then(vxDraw);
      VX.ping = setInterval(() => { const B = vxShell(); if (B && VX.on) B.voicePing(); }, 4000);
    } else vxWebStart();
  } catch (e) { vxTell(VX_ERR.audio, true); } finally { VX.busy = false; vxDraw(); }
}
function vxWebStart() {
  const R = vxWeb(), rec = new R(); let text = '', err = '';
  rec.lang = 'th-TH'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  rec.onresult = (e) => { text = ''; for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript; if (VX.rec === rec) vxHear({ text, final: false }); };
  rec.onerror = (e) => { err = e.error || 'audio'; };
  rec.onend = () => {
    if (VX.rec !== rec) return;
    VX.rec = null;
    if (text.trim()) vxHear({ text, final: true });
    vxOff();
    if (text.trim()) return;
    if (err !== 'aborted') { vxLog('web ' + (err || 'nothing heard')); vxTell(err === 'not-allowed' ? VX_ERR.mic : err === 'service-not-allowed' ? VX_ERR.denied : err === 'network' ? VX_ERR.network : err && err !== 'no-speech' ? VX_ERR.audio : 'ไม่ได้ยินเสียงพูด ลองอีกครั้ง', true); }
  };
  VX.rec = rec; rec.start(); vxEngine({ engine: 'browser' }); vxOn('push');
}
function vxStop() {
  if (VX.rec) { try { VX.rec.stop(); } catch (e) { VX.rec = null; vxOff(); } return; } /* its end gives the last words */
  const B = vxShell(), push = VX.mode === 'push';
  if (B && (VX.on || VX.busy)) { try { B.voiceStop(); } catch (e) { /* the app stops by itself without the ping */ } }
  if (!push) vxOff();
}
/* the sheet is closed or the app goes away: nothing said from now on is used */
function vxDrop() {
  const r = VX.rec; VX.rec = null; if (r) { try { r.abort(); } catch (e) { /* ended */ } }
  if (vxShell() && (VX.on || VX.busy)) { try { vxShell().voiceStop(); } catch (e) { /* the app stops without the ping */ } }
  if (VX.ear) VX.ear.reset(); VX.acts = [];
  vxOff();
}
function vxOn(mode) { VX.on = true; VX.mode = mode; VX.ear = vcEar(vxName()); VX.acts = []; VX.redo = ''; vxDraw(); }
/* what was being said when it stopped still counts (vxDrop has emptied the ear before) */
function vxOff() {
  clearInterval(VX.ping); clearTimeout(VX.due);
  if (VX.on && VX.ear) vxDo(VX.ear.flush(Date.now()));
  VX.on = false; VX.mode = ''; vxPart(''); vxDraw();
}
/* which engine and which kind of microphone, for the report */
function vxEngine(d) {
  const e = String(d.engine || ''), m = String(d.input || '');
  if (e && e !== VX.engine) { if (VX.engine && VX.on) vxLog('engine ' + e); VX.engine = e; }
  if (m) VX.input = m;
}
window.addEventListener('burin-voice', (e) => {
  const d = e.detail || {};
  if (!VX.on) return;
  if (d.k === 'text') vxHear(d);
  else if (d.k === 'state' && d.on) vxEngine(d);
  else if (d.k === 'state') { vxLog('stop ' + d.why); vxOff(); if (VX_WHY[d.why]) vxTell(VX_WHY[d.why], true); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) vxDrop(); });

/* ----- what was said ----- */
function vxPart(t) { const el = $('#vxHeard'); if (el) el.textContent = VX.i < VX_SAY.length ? String(t || '').slice(0, 200) : ''; }
function vxHear(d) {
  if (!VX.on || !VX.ear) return;
  const now = Date.now(), open = VX.ear.isOpen();
  if (!open && String(d.text || '').trim()) { VX.own = VX.i; VX.acts = []; VX.redo = ''; } /* the sentence on the sheet when it began */
  vxDo(VX.ear.hear({ text: d.text, final: !!d.final, more: !!d.more, over: !!d.over, ms: d.ms }, now));
  if (VX.ear.isOpen()) vxPart(VX.ear.words);
  vxDue();
}
function vxDue() {
  clearTimeout(VX.due); const w = VX.on ? VX.ear.wait(Date.now()) : -1;
  if (w >= 0) VX.due = setTimeout(() => { if (!VX.on) return; vxDo(VX.ear.tick(Date.now())); vxDue(); }, w + 5);
}
function vxDo(evs) {
  if (!evs.length) return;
  const n = VX_SAY.length;
  evs.forEach((ev) => {
    if (ev.e === 'act') {
      VX.acts.push({ id: ev.cmd.id, a: ev.cmd.arg, ms: Math.round(ev.ms), early: ev.early });
      if (VX.own >= n) { VX.called++; VX.last = 'จะทำ: ' + vxCmd(ev.cmd); }
      return;
    }
    vxPart('');
    if (VX.own < n) vxPlace(ev);
    else if (ev.acted) { if (!ev.same) VX.last = 'ทำคำสั่งไปแล้ว แต่ประโยคมีคำต่อท้าย'; }
    else if (ev.k === 'quiet') { VX.quiet++; VX.last = ''; }
    else { VX.called++; VX.last = ev.k === 'name' ? 'ได้ยินชื่อแล้ว รอฟังคำสั่ง' : ev.cmd ? 'ไม่แน่ใจ จะถามก่อนว่า ' + vxCmd(ev.cmd) + ' ใช่ไหม' : 'ได้ยินชื่อ แต่ไม่รู้จักคำสั่งนี้'; }
    VX.acts = []; VX.redo = '';
  });
  vxDraw();
}
/* an utterance is over: which sentence was it. Someone may have gone on while the last words were still on their way, or
   read two sentences without a pause */
function vxPlace(ev) {
  const n = VX_SAY.length, own = VX.own, cur = VX.i, acts = VX.acts, w = ev.words;
  if (VX.redo) { /* read again was tapped in the middle: only what came after counts */
    const p = vcSplit(w, VX.redo, vxSay(own));
    if (p[1] && vcLike(p[1], vxSay(own)) >= 0.35) vxTake(own, p[1], ev.k, p[0] ? [] : acts);
    return;
  }
  if (own !== cur && cur < n) {
    const p = vcSplit(w, vxSay(own), vxSay(cur));
    if (p[0]) vxTake(own, p[0], ev.k, acts);
    if (p[1]) vxTake(cur, p[1], p[0] ? 'quiet' : ev.k, p[0] ? [] : acts);
    return;
  }
  /* the text comes later than the voice: just after a turn it can still be the sentence before */
  if (own === cur && VX.was >= 0 && VX.was < n && VX.was !== cur && Date.now() - VX.turned < 4000) {
    const a = vcLike(w, vxSay(VX.was));
    if (a >= 0.5 && a > vcLike(w, vxSay(cur)) + 0.2) { vxTake(VX.was, w, ev.k, acts); return; }
  }
  vxTake(own, w, ev.k, acts, ev.cuts);
}
function vxTake(i, words, k, acts, cuts) {
  const w = VX_SAY[i], want = vxSay(i), one = vcLike(words, want);
  const r = VX.res[i] || (VX.res[i] = { now: [], tries: 1, again: 0, like: 0 });
  /* a word to someone else after the sentence was read well */
  if (r.now.length && r.like >= 0.6 && one < 0.35 && k === 'quiet' && !acts.length) return;
  /* the whole sentence once more, without a tap */
  if (r.now.length && one >= 0.7 && one >= vcLike(r.now.map((p) => p.t).concat(words).join(' '), want)) { r.now = []; r.tries++; }
  if (r.back) { r.back = false; r.now = []; r.tries++; } /* gone back to and read again */
  r.now.push({ t: words.slice(0, 200), k, acts, cuts });
  if (r.now.length > 8) r.now.shift();
  const best = vcBest(r.now.map((p) => p.t), want), h = vcHear(best.text, vxName());
  const did = [].concat(...r.now.map((p) => p.acts)), hit = (c) => !!c && c.id === w.id && (w.a === undefined || c.a === w.a);
  const read = h.k === 'cmd' ? { id: h.cmd.id, a: h.cmd.arg } : null;
  r.cuts = r.now.reduce((a, p) => a + (p.cuts || 0), 0);
  r.heard = best.text; r.like = best.like; r.n = best.n; r.k = did.length ? 'cmd' : h.k; r.id = did.length ? did[did.length - 1].id : h.cmd ? h.cmd.id : '';
  r.ok = w.k === 'cmd' ? (did.some(hit) || hit(read)) && did.every(hit) : !did.length && h.k === 'quiet' && r.now.every((p) => p.k === 'quiet');
  const a = did.find(hit); r.ms = a ? a.ms : null; r.early = !!(a && a.early); r.mode = VX.mode || r.mode || 'push';
}
/* the person turns to another sentence; nothing else does */
function vxTurn(i) {
  if (i === VX.i) return;
  VX.was = VX.i; VX.turned = Date.now(); VX.i = Math.max(0, Math.min(VX_SAY.length, i)); VX.top = Math.max(VX.top, VX.i);
  if (vxHas(VX.i)) VX.res[VX.i].back = true;
  vxDraw();
}
function vxRedo() {
  const r = VX.res[VX.i];
  if (VX.i >= VX_SAY.length) return;
  if (VX.ear && VX.ear.isOpen() && VX.own === VX.i) { VX.redo = VX.ear.words; VX.acts = []; vxPart(''); }
  const had = r && r.now.length;
  if (had || VX.redo) VX.res[VX.i] = { now: [], tries: (r ? r.tries : 1) + 1, again: (r ? r.again : 0) + 1, like: 0 };
  vxDraw();
}
function vxHas(i) { const r = VX.res[i]; return !!(r && r.now.length); }
function vxCount(k) { return VX_SAY.filter((s, i) => s.k === k && vxHas(i) && VX.res[i].ok).length + '\u00a0จาก\u00a0' + VX_SAY.filter((s) => s.k === k).length; }
const VX_COL = { red: 'สีแดง', blue: 'สีน้ำเงิน', green: 'สีเขียว', black: 'สีดำ', yellow: 'สีเหลือง', orange: 'สีส้ม', purple: 'สีม่วง', pink: 'สีชมพู', brown: 'สีน้ำตาล' };
function vxCmd(c) { const d = VC_CMDS.find((x) => x.id === c.id); return (d ? d.th : c.id) + (c.arg != null ? ' ' + (VX_COL[c.arg] || c.arg) : ''); }

/* ----- the sheet ----- */
function vxStyle() {
  if ($('#vxStyle')) return;
  const s = document.createElement('style'); s.id = 'vxStyle';
  s.textContent = '#vxSheet .panel{width:min(860px,100%);max-width:860px}#vxSheet h3{margin:18px 0 6px}.vxbtns{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.vxbtns .btn{min-height:44px}.vxbtns[hidden]{display:none}'
    + '.vxpill{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:22px;border:0;background:#c0392b;color:#fff;font:600 15px/1.2 inherit;font-family:inherit;cursor:pointer}.vxpill[hidden]{display:none}#vxSheet .vxpill{white-space:nowrap;margin-left:auto}@media (max-width:600px){#vxSheet.vxon h2{display:none}#vxSheet .vxpill{margin-left:0}}.vxpill i{width:10px;height:10px;border-radius:50%;background:#fff}'
    + '.vxsay{font-size:clamp(30px,calc(5.4 * var(--vw, 1vw)),46px);line-height:1.45;font-weight:600;margin:10px 0;min-height:1.45em}@media (max-width:900px){.vxsay{min-height:2.9em}}.vxsoon{font-size:18px;line-height:1.5;color:var(--muted);opacity:.65}.vxheard{min-height:30px;font-size:18px;line-height:1.5;color:var(--muted);overflow-wrap:anywhere}#vxNow{min-height:60px;font-size:18px;line-height:1.6;overflow-wrap:anywhere}#vxNow .ok{color:var(--ok)}#vxNow .no{color:var(--danger)}#vxSheet .vxbig{min-height:64px;font-size:22px;padding:0 28px;flex:1 1 220px}.vxgo{margin-left:auto;flex:none;min-height:44px}'
    + '.vxrow{display:flex;gap:10px;padding:8px 2px;border-top:1px solid var(--line);font-size:14px;line-height:1.5}.vxrow b{flex:0 0 64px}.vxrow.ok b{color:var(--ok)}.vxrow.no b{color:var(--danger)}.vxrow div{min-width:0;overflow-wrap:anywhere}'
    + '#vxName{font:16px/1.3 inherit;font-family:inherit;min-height:44px;padding:0 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);width:min(260px,100%);box-sizing:border-box}'
    + '#vxInk{display:block;width:100%;height:150px;border:1px solid var(--line);border-radius:12px;background:var(--surface);touch-action:none}';
  document.head.appendChild(s);
}
function vxSheet() {
  let sh = $('#vxSheet'); if (sh) return sh;
  vxStyle();
  sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'vxSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel" role="dialog" aria-label="ทดสอบเสียง"><div class="histtop"><h2>ทดสอบเสียง (ทดลอง)</h2><button class="vxpill" id="bVxStop" type="button" hidden><i></i>กำลังฟัง แตะเพื่อหยุด</button><button class="btn" id="bVxClose" type="button">ปิด</button></div>'
    + '<div class="note" id="vxInfo"></div><div id="vxMsg" role="status"></div>'
    + '<div id="vxGet" hidden><div class="note">' + vxPh('ตัวฟังภาษาไทยแบบใหม่ ต้องดาวน์โหลดจาก Apple ก่อน ใช้อินเทอร์เน็ตครั้งเดียว ระหว่างนี้ใช้ตัวฟังแบบเดิมได้') + '</div><div class="vxbtns"><button class="btn" id="bVxGet" type="button">ดาวน์โหลดตัวฟังแบบใหม่</button></div></div><div class="vxbtns"><button class="btn solid" id="bVxListen" type="button">เริ่มฟังต่อเนื่อง</button><button class="btn" id="bVxPush" type="button">กดแล้วพูดหนึ่งประโยค</button></div>'
    + '<h3>อ่านออกเสียงทีละประโยค</h3><div id="vxGuide"></div><div class="vxheard" id="vxHeard" aria-live="off"></div><div id="vxNow"></div><div class="vxbtns"><button class="btn vxbig" id="bVxRe" type="button">อ่านใหม่</button><button class="btn solid vxbig" id="bVxNext" type="button">ข้อต่อไป</button></div><div id="vxSoon" class="vxsoon"></div><div class="vxbtns"><button class="btn" id="bVxBack" type="button">ข้อก่อนหน้า</button><button class="btn" id="bVxAgain" type="button">เริ่มใหม่ทั้งหมด</button></div><div id="vxRows"></div>'
    + '<h3>ชื่อที่ใช้เรียก</h3><input id="vxName" type="text" maxlength="20" placeholder="บุรินทร์" aria-label="ชื่อที่ใช้เรียก" autocomplete="off"><div id="vxNameMsg"></div>'
    + '<h3 id="vxInkHead">เขียนระหว่างฟัง</h3><div class="note">' + vxPh('เขียนสองช่วง ช่วงหนึ่งตอนหยุดฟัง อีกช่วงตอนกำลังฟัง แอปเทียบว่าเส้นช้าลงหรือไม่') + '</div><div id="vxInkDo" role="status"></div><div class="vxbtns"><button class="btn solid" id="bVxInk" type="button" hidden></button></div><canvas id="vxInk" aria-label="ที่ลองเขียน"></canvas><div class="note" id="vxInkMsg"></div>'
    + '<div class="vxbtns"><button class="btn solid" id="bVxCopy" type="button">คัดลอกผล</button></div></div>';
  document.body.appendChild(sh);
  $('#bVxClose').onclick = vxClose;
  sh.addEventListener('click', (e) => { if (e.target === sh) vxClose(); });
  /* closed in any other way (Escape, the menu): the microphone goes off as well */
  new MutationObserver(() => { if (sh.hidden && (VX.on || VX.busy)) vxDrop(); }).observe(sh, { attributes: true, attributeFilter: ['hidden'] });
  $('#bVxListen').onclick = () => vxStart('listen');
  $('#bVxPush').onclick = () => vxStart('push');
  $('#bVxStop').onclick = vxStop;
  $('#vxName').oninput = () => { store_ls.set('tp-vxname', $('#vxName').value.trim().slice(0, 20)); if (VX.ear) VX.ear.name = vxName(); vxDraw(); };
  $('#bVxNext').onclick = () => vxTurn(VX.i + 1);
  $('#bVxBack').onclick = () => vxTurn(VX.i - 1);
  $('#bVxRe').onclick = vxRedo;
  $('#vxRows').onclick = (e) => { const b = e.target.closest('.vxgo'); if (!b) return; vxTurn(Number(b.dataset.i)); $('#vxGuide').scrollIntoView({ block: 'center' }); };
  $('#bVxAgain').onclick = () => { if (VX.ear) VX.ear.reset(); VX.i = VX.top = 0; VX.res = []; VX.quiet = VX.called = 0; VX.last = ''; VX.was = -1; VX.acts = []; VX.redo = ''; vxPart(''); vxDraw(); };
  $('#bVxGet').onclick = vxGet;
  $('#bVxInk').onclick = () => { if (VX.on) vxStop(); else vxStart(vxMay() ? 'listen' : 'push'); };
  $('#bVxCopy').onclick = async () => { if (vxShell()) await vxAsk(); logOut(vxReport()); };
  vxInkOn();
  return sh;
}
async function vxOpen() {
  const sh = vxSheet(); sh.hidden = false;
  $('#vxName').value = (store_ls.get('tp-vxname') || '').slice(0, 20);
  vxTell(''); await vxAsk(); vxDraw();
}
function vxClose() { vxDrop(); $('#vxSheet').hidden = true; }
function vxTell(t, warn) { const m = $('#vxMsg'); if (m) m.innerHTML = t ? '<div class="note' + (warn ? ' warn' : '') + '" style="margin-top:8px">' + vxPh(t) + '</div>' : ''; }
/* only when asked for: it can be a large download */
async function vxGet() {
  const B = vxShell(); if (!B || !B.voiceFetch || VX.getting) return;
  VX.getting = true; vxTell('กำลังดาวน์โหลด อยู่ในหน้านี้จนเสร็จ'); vxDraw(); let r = null;
  try { r = await B.voiceFetch(); } catch (e) { r = null; }
  VX.getting = false; vxLog('download ' + (r && r.ok ? 'done' : 'failed'));
  vxTell(r && r.ok ? 'ดาวน์โหลดแล้ว กดเริ่มฟังต่อเนื่องอีกครั้งเพื่อใช้ตัวฟังแบบใหม่' : 'ดาวน์โหลดไม่สำเร็จ ใช้ตัวฟังแบบเดิมได้ตามปกติ', !(r && r.ok));
  await vxAsk(); vxDraw();
}
function vxAskAway(mode) {
  vxTell('เสียงช่วงที่กดพูดจะถูกส่งไปให้ ' + vxMaker() + ' แปลงเป็นข้อความ BURIN ไม่เก็บเสียง ไม่กดก็ไม่ฟัง', true);
  const b = document.createElement('button'); b.className = 'btn solid'; b.id = 'bVxOk'; b.type = 'button'; b.textContent = 'ตกลง ใช้แบบกดพูด'; b.style.cssText = 'min-height:44px;margin-top:8px';
  b.onclick = () => { store_ls.set('tp-vxok', '1'); vxStart(mode); };
  $('#vxMsg').appendChild(b);
}
function vxInfoText() {
  const I = VX.info || {};
  if (I.way === 'app' && !I.onDevice && I.auth === 'ask') return 'เครื่องนี้จะบอกได้ว่าแปลงภาษาไทยในเครื่องได้หรือไม่ หลังคุณอนุญาตครั้งแรก กด เริ่มฟังต่อเนื่อง เพื่อลอง';
  if (I.way === 'app') return I.onDevice ? 'เครื่องนี้แปลงภาษาไทยในเครื่องได้ เสียงไม่ออกจากเครื่อง ฟังต่อเนื่องได้' + (VX.on && VX.engine === 'stream' ? ' กำลังใช้ตัวฟังแบบใหม่' : VX.on && VX.engine === 'request' ? ' กำลังใช้ตัวฟังแบบเดิม' : '') : 'เครื่องนี้แปลงภาษาไทยในเครื่องไม่ได้ จึงใช้ได้เฉพาะแบบกดพูด';
  if (I.way === 'web') return 'ในเบราว์เซอร์ลองได้เฉพาะแบบกดพูด การฟังต่อเนื่องต้องลองในแอปที่ติดตั้ง';
  return VX_ERR.none;
}
function vxDraw() {
  const sh = $('#vxSheet'); if (!sh) return;
  const I = VX.info || {}, name = vxName(), n = VX_SAY.length, done = VX.i >= n, w = VX_SAY[VX.i];
  $('#vxInfo').innerHTML = vxPh(vxInfoText() + ' คำสั่งในหน้านี้เป็นการลอง ไม่เปลี่ยนสมุด');
  $('#vxGet').hidden = !(I.newer && (I.newer.assets === 'download' || VX.getting) && vxShell() && vxShell().voiceFetch); $('#bVxGet').disabled = VX.getting;
  $('#bVxListen').hidden = VX.on || !vxMay();
  $('#bVxPush').hidden = VX.on || I.way === 'none' || !I.way;
  $('#bVxListen').parentNode.hidden = $('#bVxListen').hidden && $('#bVxPush').hidden;
  $('#bVxStop').hidden = !VX.on; sh.classList.toggle('vxon', VX.on); /* in the head of the sheet, so it is in sight wherever the sheet is scrolled */
  const ok = vcNameOk(name), msg = { short: 'ชื่อสั้นมาก อาจตอบผิดจังหวะบ่อย', common: 'คำนี้พูดบ่อย อาจตอบผิดจังหวะ', command: 'ชื่อนี้เหมือนคำสั่ง อาจฟังสับสน' }[ok.why];
  $('#vxNameMsg').innerHTML = msg ? '<div class="note warn" style="margin-top:8px">' + vxPh(msg + ' แต่ยังใช้ได้') + '</div>' : '';
  $('#vxGuide').innerHTML = done
    ? '<div class="note ok">' + vxPh('ครบทุกประโยคแล้ว ทำตามคำสั่ง ' + vxCount('cmd') + ' เงียบถูกต้อง ' + vxCount('quiet') + ' ตอนนี้ลองพูดเองได้ คำพูดที่ไม่ได้เรียกชื่อถูกทิ้งทันที' + (VX.ink.on.length < VX_INK || VX.ink.off.length < VX_INK ? ' จากนั้นเลื่อนลงไปเขียนในกรอบด้านล่าง' : '')) + '</div>'
      + '<div class="vxheard">' + vxPh((VX.last ? VX.last + ' ' : '') + 'เรียกชื่อ ' + VX.called + '\u00a0ครั้ง ไม่ได้เรียกและทิ้งแล้ว ' + VX.quiet + '\u00a0ครั้ง') + '</div>'
    : '<div>' + vxPh('ข้อ\u00a0' + (VX.i + 1) + '\u00a0จาก\u00a0' + n + ' ' + (w.k === 'quiet' ? 'ประโยคนี้แอปต้องเงียบ' : 'ประโยคนี้แอปต้องรับคำสั่ง')) + '</div><div class="vxsay">' + vxBig(vxSay(VX.i)) + '</div>';
  const r = VX.res[VX.i], got = !done && vxHas(VX.i);
  $('#vxNow').innerHTML = done ? '' : got
    ? '<b class="' + (r.ok ? 'ok' : 'no') + '">' + (r.ok ? (w.k === 'quiet' ? 'เงียบถูกต้อง' : 'รับคำสั่งแล้ว') : 'ยังไม่ตรง') + '</b> ' + vxPh('ได้ยินว่า') + ' ' + esc(r.heard) + (r.ok ? '' : '<br>' + vxPh('ถ้าอ่านผิดหรืออ่านไม่ทัน กด อ่านใหม่ ได้กี่ครั้งก็ได้'))
    : vxPh(VX.on ? 'อ่านเมื่อพร้อม ประโยคนี้อยู่จนกว่าคุณจะกด ข้อต่อไป' : 'กดเริ่มฟังก่อน แล้วอ่านประโยคนี้ออกเสียง');
  $('#bVxNext').parentNode.hidden = $('#vxNow').hidden = $('#vxHeard').hidden = done; $('#bVxNext').textContent = VX.i === n - 1 ? 'ดูผล' : 'ข้อต่อไป';
  $('#vxSoon').innerHTML = VX.i + 1 < n ? vxPh('ข้อถัดไป') + ' ' + vxBig(vxSay(VX.i + 1)) : '';
  $('#bVxBack').disabled = VX.i === 0;
  $('#vxRows').innerHTML = VX_SAY.map((s, i) => {
    if (i === VX.i || (i > VX.top && !vxHas(i)) || (i === VX.top && !vxHas(i))) return '';
    const r = vxHas(i) ? VX.res[i] : null;
    return '<div class="vxrow ' + (r ? (r.ok ? 'ok' : 'no') : '') + '"><b>' + (r ? (r.ok ? 'ตรง' : 'ไม่ตรง') : 'ยังไม่ได้อ่าน') + '</b><div>' + (i + 1) + '.\u00a0' + vxBig(vxSay(i)) + (r ? '<br>' + vxPh('ได้ยินว่า') + ' ' + esc(r.heard) : '') + '</div><button class="btn vxgo" type="button" data-i="' + i + '">กลับไปข้อนี้</button></div>';
  }).reverse().join('');
  vxInkText();
}
function vxLog(s) { VX.log.push(s); if (VX.log.length > 40) VX.log.shift(); }

/* ----- writing while it listens: from the pen's own time to the next frame, once a frame ----- */
function vxInkOn() {
  const c = $('#vxInk'); let last = null, wait = false;
  const at = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.addEventListener('pointerdown', (e) => {
    e.preventDefault(); const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(r.width * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
    try { c.setPointerCapture(e.pointerId); } catch (x) { /* not a real pointer */ }
    last = { id: e.pointerId, p: at(e), d };
  });
  c.addEventListener('pointermove', (e) => {
    if (!last || last.id !== e.pointerId) return;
    const g = c.getContext('2d'), p = at(e);
    g.setTransform(last.d, 0, 0, last.d, 0, 0); g.lineWidth = 2.4; g.lineCap = 'round'; g.strokeStyle = getComputedStyle(c).color;
    g.beginPath(); g.moveTo(last.p[0], last.p[1]); g.lineTo(p[0], p[1]); g.stroke(); last.p = p;
    if (wait) return; wait = true;
    const t0 = e.timeStamp, to = VX.on ? VX.ink.on : VX.ink.off;
    requestAnimationFrame(() => { wait = false; const ms = performance.now() - t0; if (ms >= 0 && ms < 5000 && to.length < 4000) { to.push(ms); if (to.length % 15 === 0) vxInkDo(); } });
  });
  const up = () => { if (!last) return; last = null; vxInkText(); };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
}
function vxQ(a, q) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; }
/* two stretches of writing, asked for one at a time: in the first test nobody was told to write again while it listened */
const VX_INK = 150;
function vxInkDo() {
  const off = VX.ink.off.length, on = VX.ink.on.length, b = $('#bVxInk'), pc = (k) => Math.min(100, Math.floor(k / VX_INK * 100)) + '%';
  let t, press = '';
  if (off >= VX_INK && on >= VX_INK) t = 'เขียนครบทั้งสองช่วงแล้ว กดคัดลอกผลได้';
  else if (VX.on && on < VX_INK) t = 'กำลังฟังอยู่ เขียนในกรอบต่อเนื่องราวสิบวินาที ช่วงนี้ได้แล้ว ' + pc(on);
  else if (!VX.on && off < VX_INK) t = 'ตอนนี้หยุดฟัง เขียนในกรอบต่อเนื่องราวสิบวินาที ช่วงนี้ได้แล้ว ' + pc(off);
  else if (VX.on) { t = 'ช่วงกำลังฟังครบแล้ว เหลือช่วงหยุดฟัง'; press = 'หยุดฟัง แล้วเขียนอีกครั้ง'; }
  else { t = 'ช่วงหยุดฟังครบแล้ว เหลือช่วงกำลังฟัง'; press = 'เริ่มฟัง แล้วเขียนอีกครั้ง'; }
  $('#vxInkDo').innerHTML = '<div class="note" style="margin-top:8px">' + vxPh(t) + '</div>'; b.hidden = !press; b.textContent = press;
}
function vxInkText() {
  const m = $('#vxInkMsg'); if (!m) return; vxInkDo();
  const L = (n, a) => n + ' ' + (a.length < 30 ? 'ยังเขียนไม่พอ' : 'ครึ่งหนึ่งเร็วกว่า ' + vxQ(a, 0.5).toFixed(0) + '\u00a0ms ช้าสุดหนึ่งในสิบ ' + vxQ(a, 0.9).toFixed(0) + '\u00a0ms');
  m.innerHTML = vxPh(L('หยุดฟัง', VX.ink.off)) + '<br>' + vxPh(L('ระหว่างฟัง', VX.ink.on));
}
/* for the owner to send: the sentences are the ones shown on this sheet, nothing else that was said is in it */
function vxReport() {
  const I = VX.info || {}, y = (v) => (v == null ? 'ไม่ทราบ' : v ? 'ได้' : 'ไม่ได้'), n = vxName(), o = [];
  o.push('BURIN ทดสอบเสียง รุ่น ' + (typeof VERSION !== 'undefined' ? VERSION : '') + (window.BurinShell ? ' แอป ' + window.BurinShell.app : ''), navigator.userAgent);
  o.push('ทาง ' + (I.way || 'none') + ', แปลงไทยในเครื่อง ' + y(I.way === 'app' ? I.onDevice : null) + (I.newer ? ', ตัวแปลงใหม่ของ iOS 26: transcriber ' + y(I.newer.transcriber) + ' dictation ' + y(I.newer.dictation) : ''));
  o.push('ตัวฟัง ' + ({ stream: 'stream (ใหม่)', request: 'request (เดิม)', browser: 'browser' }[VX.engine] || 'ไม่ทราบ') + (I.newer && I.newer.assets ? ', ข้อมูลภาษาของตัวใหม่ ' + I.newer.assets : '') + ', ไมโครโฟน ' + (VX.input || 'ไม่ทราบ'));
  o.push('ชื่อ ' + n + ', ทำตามคำสั่ง ' + vxCount('cmd').replace(/\u00a0/g, ' ') + ', เงียบถูกต้อง ' + vxCount('quiet').replace(/\u00a0/g, ' '));
  VX_SAY.forEach((s, i) => {
    const r = VX.res[i];
    o.push((i + 1) + '. ' + vxSay(i) + ' | ' + (vxHas(i) ? (r.ok ? 'ตรง' : 'ไม่ตรง') + ' | ' + r.heard + ' | ' + r.k + (r.id ? ' ' + r.id : '') + ' | ' + r.mode + (r.ms == null ? (r.ok && s.k === 'cmd' ? ' (พูดติดกับข้ออื่น)' : '') : ' ' + r.ms + ' ms' + (r.early ? ' ทำทันที' : ''))
      + ' | คล้ายประโยค ' + Math.round(r.like * 100) + '%, ' + r.n + ' ท่อน' + (r.cuts ? ' ตัวฟังตัดกลาง ' + r.cuts : '') : 'ไม่ได้ยิน') + (r ? ' | อ่าน ' + r.tries + ' ครั้ง' + (r.again ? ', กดอ่านใหม่ ' + r.again : '') : ''));
  });
  o.push('พูดเอง เรียกชื่อ ' + VX.called + ' ไม่ได้เรียก ' + VX.quiet);
  [['หยุดฟัง', VX.ink.off], ['ระหว่างฟัง', VX.ink.on]].forEach(([t, a]) => o.push('เขียน ' + t + ' ' + a.length + ' ค่า' + (a.length ? ' p50 ' + vxQ(a, 0.5).toFixed(1) + ' p90 ' + vxQ(a, 0.9).toFixed(1) + ' p99 ' + vxQ(a, 0.99).toFixed(1) + ' ms' : '')));
  /* how much the app had to do while it listened (this sheet or the companion), for a device that gets slow */
  if (I.load) { const L = I.load; o.push('load ' + L.ran + '% of ' + L.secs + ' s, ' + JSON.stringify(L).replace(/["{}]/g, '').replace(/,/g, ' ')); }
  if (VX.log.length) o.push('เหตุการณ์ ' + VX.log.join(', '));
  return o.join('\n');
}

