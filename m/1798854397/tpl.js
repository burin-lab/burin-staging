/* BURIN part: tpl (loaded when first used) */
/* ---------- page templates (task 8.4, switch "tpl") ----------
   แทรก > แม่แบบหน้า: a sheet of real small pictures; one tap makes the page (or pages) after this one, or lays the
   template on this page while it is still empty. Everything is made on the device, no AI, works offline.

   What a template is made of, and why:
   - the rules and tinted areas of a page are ONE locked `svg` box with the field tp (its kind). isBgItem in the app
     counts it as a page picture, so it lies under the ink like an imported PDF page: the lasso, the eraser, scribbling
     to delete and the layers panel never meet it, and handwriting is never crossed by a line. A vector: sharp at any
     zoom and in a printed file, 1 to 4 KB, no file to upload, there offline and in a live room at once. An app from
     before this task shows the same lines (above the ink instead of under it).
     Not a picture (a file per page, soft when zoomed, a white sheet on dark paper) and not a new kind of paper (undo,
     older apps and every place that copies the paper of this page to the next would have had to learn it)
   - every word is an ordinary text box (tp: 1 gives it the printed look), so it can be changed, moved or deleted
   - the paper is plain; the colours come from the notebook's cover, and are light on dark paper
   The tab on the right edge stands at a height of its own for each template, as in a ring binder: pages of one kind are
   found again by running an eye down the edge of the pages.

   A person's own templates: one record each, settings/tpl-<id> of the same store as the notebooks (so they follow the
   account and are in the backup file): { name, at, paper, orient, items, strokes (only when chosen) } */
const TPL = { busy: false, or: null, lang: 'th', own: [], ask: null, own0: 0 };
const TPL_STEP = 40, TPL_MAX = 400000;
/* id, name, what it is for, group, teaching only */
const TPL_LIST = [
  ['cornell', 'คอร์เนลล์', 'จดด้านขวา ตั้งคำถามด้านซ้าย แล้วสรุปจากที่จำได้', 'note'],
  ['solve', 'แก้โจทย์ทีละขั้น', 'รู้อะไร หาอะไร ใช้หลักใด ลงมือทำ แล้วตรวจ', 'note'],
  ['wrong', 'สมุดข้อผิดพลาด', 'ผิดตรงไหน เพราะอะไร และนัดวันลองทำใหม่', 'note'],
  ['lab', 'รายงานการทดลอง', 'ตั้งแต่สมมติฐานถึงสรุป มีตารางผลและพื้นที่กราฟ', 'note'],
  ['plan', 'แผนการจัดการเรียนรู้', 'ครบสิบหัวข้อตามที่โรงเรียนใช้ ถึงบันทึกหลังสอน', 'teach', 1],
  ['plan5', 'แผนการจัดการเรียนรู้ 5E', 'สืบเสาะห้าขั้น ตั้งแต่สร้างความสนใจ ถึงประเมินผล', 'teach', 1],
  ['plan1', 'แผนการสอนหน้าเดียว', 'เฉพาะสิ่งที่ต้องดู ระหว่างสอน พร้อมนาทีของแต่ละขั้น', 'teach', 1],
  ['planu', 'แผนการสอนระดับมหาวิทยาลัย', 'ผลลัพธ์การเรียนรู้ กิจกรรม การประเมิน ที่สอดคล้องกัน', 'teach', 1],
  ['sheet', 'ใบงาน', 'ช่องชื่อ ชั้น เลขที่ และที่ว่างให้เขียนตอบ', 'teach', 1],
  ['week', 'แผนสัปดาห์', 'เจ็ดวันในหน้าเดียว กับสามเรื่องที่สำคัญที่สุด', 'work'],
  ['meet', 'บันทึกการประชุม', 'เป้าหมาย สิ่งที่ตกลง และใครทำอะไรภายในวันไหน', 'work']
];
/* the height of the tab on the edge: the lesson plans share theirs */
const TPL_TAB = ['cornell', 'solve', 'wrong', 'lab', 'plan', 'sheet', 'week', 'meet'];
/* the words of a form in English, for whoever writes in it (owner 23 Dec 2026: academic English). The words of the school forms are
   those of the English edition of the Basic Education Core Curriculum. A word box is printed on the page, so this is the language
   of the paper (the choice in the sheet), not the language of the app: i18n does not touch it */
const TPL_EN = {
  'เรื่อง': 'Topic', 'วันที่': 'Date', 'คำถามและคำสำคัญ': 'Cues and Questions', 'จดระหว่างเรียน': 'Notes', 'สรุปด้วยคำของตัวเอง': 'Summary', 'ปิดส่วนที่จดไว้ก่อน แล้วเขียนจากที่จำได้': 'Cover the notes, then write from memory',
  'โจทย์': 'Problem', 'สิ่งที่รู้': 'Given', 'พร้อมหน่วย': 'with units', 'สิ่งที่ต้องหา': 'Unknown', 'วาดภาพสถานการณ์': 'Diagram', 'หลักการที่ใช้': 'Governing Principles', 'และใช้ได้เพราะอะไร': 'and why they apply', 'ลงมือทำ': 'Solution', 'ทีละบรรทัด': 'line by line', 'คำตอบ': 'Answer',
  'ตรวจอีกครั้ง': 'Verification', 'หน่วยถูกต้อง': 'Units are consistent', 'ตอบตรงคำถาม': 'Answers the question', 'ขนาดของคำตอบเป็นไปได้จริง': 'Magnitude is plausible',
  'ข้อที่ผิด': 'Item', 'ที่ฉันทำไป': 'My Attempt', 'วิธีที่ถูก': 'Correct Solution', 'ผิดเพราะ': 'Source of Error', 'ไม่เข้าใจหลักการ': 'Conceptual', 'อ่านโจทย์พลาด': 'Misread the question', 'คำนวณผิด': 'Computational', 'ลืมหน่วย': 'Units', 'ครั้งหน้าจะคิดอย่างไร': 'Strategy for Next Time', 'ลองทำใหม่': 'Retry', '3\u00a0วัน': '3\u00a0days', '1\u00a0สัปดาห์': '1\u00a0week', '1\u00a0เดือน': '1\u00a0month',
  'รายงานการทดลอง': 'Laboratory Report', 'ผู้ทดลอง': 'Experimenters', 'ผลการทดลอง': 'Results', 'หัวตารางใส่ปริมาณและหน่วย': 'head each column with quantity and unit', 'กราฟ': 'Graph', 'ชื่อแกนและหน่วยเขียนไว้นอกเส้น': 'label the axes with quantity and unit', 'จุดประสงค์': 'Objectives', 'สมมติฐาน': 'Hypothesis', 'ถ้า แล้ว เพราะ': 'if, then, because',
  'ตัวแปรต้น': 'Independent variable', 'ตัวแปรตาม': 'Dependent variable', 'ตัวแปรควบคุม': 'Controlled variables', 'อุปกรณ์': 'Apparatus', 'วิธีทดลอง': 'Procedure', 'วิเคราะห์ผล': 'Analysis and Discussion', 'และที่มาของความคลาดเคลื่อน': 'with sources of error', 'สรุปผล': 'Conclusion',
  'ใบงานที่': 'Worksheet', 'คะแนน': 'Score', 'ชื่อ': 'Name', 'ชั้น': 'Class', 'เลขที่': 'No.', 'คำชี้แจง': 'Instructions',
  'แผนการจัดการเรียนรู้': 'Lesson Plan', 'แผนการจัดการเรียนรู้ที่': 'Lesson Plan No.', 'กลุ่มสาระการเรียนรู้': 'Learning Area', 'รายวิชา': 'Course', 'รหัสวิชา': 'Course Code', 'หน่วยการเรียนรู้ที่': 'Learning Unit', 'ผู้สอน': 'Instructor', 'วันที่สอน': 'Date', 'เวลา (ชั่วโมง)': 'Hours', 'ภาคเรียนที่': 'Semester',
  'มาตรฐานการเรียนรู้และตัวชี้วัด': 'Learning Standards and Indicators', 'สาระสำคัญ': 'Key Concepts', 'จุดประสงค์การเรียนรู้': 'Learning Objectives', 'ความรู้': 'Knowledge', 'ทักษะกระบวนการ': 'Process Skills', 'คุณลักษณะ': 'Attributes', 'สาระการเรียนรู้': 'Learning Content',
  'สมรรถนะสำคัญของผู้เรียน': 'Learners\u2019 Key Competencies', 'การสื่อสาร': 'Communication', 'การคิด': 'Thinking', 'การแก้ปัญหา': 'Problem-solving', 'การใช้ทักษะชีวิต': 'Life skills', 'การใช้เทคโนโลยี': 'Technological application',
  'คุณลักษณะอันพึงประสงค์': 'Desirable Characteristics', 'รักชาติ ศาสน์ กษัตริย์': 'Love of nation, religion and king', 'ซื่อสัตย์สุจริต': 'Honesty and integrity', 'มีวินัย': 'Self-discipline', 'ใฝ่เรียนรู้': 'Avidity for learning', 'อยู่อย่างพอเพียง': 'Sufficiency in daily life', 'มุ่งมั่นในการทำงาน': 'Dedication to work', 'รักความเป็นไทย': 'Cherishing Thai identity', 'มีจิตสาธารณะ': 'Public-mindedness',
  'กิจกรรมการเรียนรู้': 'Learning Activities', 'ขั้นนำ': 'Introduction', 'ทบทวน ตั้งคำถาม สร้างความสนใจ': 'prior knowledge, guiding question', 'ขั้นสอน': 'Instruction', 'ผู้เรียนลงมือทำอะไร ครูถามอะไร': 'learner tasks and teacher questions', 'ขั้นสรุป': 'Conclusion', 'ผู้เรียนสรุปเอง และตรวจความเข้าใจ': 'synthesis and check for understanding',
  'สร้างความสนใจ': 'Engagement', 'คำถามหรือปรากฏการณ์ที่ชวนสงสัย': 'a puzzling question or phenomenon', 'สำรวจและค้นหา': 'Exploration', 'ผู้เรียนลงมือสืบเสาะ เก็บข้อมูล': 'learners investigate and collect data', 'อธิบายและลงข้อสรุป': 'Explanation', 'ใช้หลักฐานอธิบาย แล้วจึงให้คำศัพท์': 'evidence first, terminology after', 'ขยายความรู้': 'Elaboration', 'ใช้กับสถานการณ์ใหม่': 'transfer to a new context', 'ประเมินผล': 'Evaluation', 'ผู้เรียนรู้อะไร และรู้ได้อย่างไร': 'evidence of learning',
  'สื่อและแหล่งเรียนรู้': 'Instructional Media and Learning Resources', 'การวัดและประเมินผล': 'Assessment and Evaluation', 'สิ่งที่วัด': 'Domain', 'วิธีการ': 'Method', 'เครื่องมือ': 'Instrument', 'เกณฑ์ผ่าน': 'Criteria',
  'บันทึกหลังสอน': 'Post-Lesson Reflection', 'ผลการสอน': 'Learning outcomes achieved', 'ปัญหาและอุปสรรค': 'Problems and constraints', 'แนวทางแก้ไขครั้งต่อไป': 'Improvements for the next lesson', 'ความเห็นของผู้ตรวจ': 'Reviewer\u2019s Comments', 'ลงชื่อ': 'Signature', 'ผู้ตรวจ': 'Reviewer',
  'แผนการสอน': 'Lesson Outline', 'ผู้เรียนทำอะไรได้เมื่อจบคาบ': 'by the end of the lesson, learners can', 'เตรียมก่อนเข้าสอน': 'Preparation', 'นาที': 'Min', 'ขั้น': 'Stage', 'ผู้เรียนทำอะไร': 'Learner activity', 'คำถามสำคัญ': 'Key question', 'จุดที่มักเข้าใจผิด': 'Common Misconceptions', 'ตรวจความเข้าใจก่อนจบ': 'Exit Check',
  'สัปดาห์ที่': 'Week', 'หลักสูตร': 'Program', 'ผลลัพธ์การเรียนรู้ระดับรายวิชา (CLO)': 'Course Learning Outcomes (CLO)', 'ที่เกี่ยวข้องกับครั้งนี้': 'addressed in this session', 'ผลลัพธ์การเรียนรู้ของครั้งนี้': 'Session Learning Outcomes', 'ใช้กริยาที่วัดได้': 'use measurable verbs', 'เนื้อหาและแนวคิดหลัก': 'Content and Core Concepts', 'ก่อนเรียน': 'Pre-class', 'อ่าน ดู หรือทำอะไรมาก่อน': 'assigned reading or task', 'ในชั้นเรียน': 'In-class', 'หลังเรียน': 'Post-class', 'งานและการทบทวน': 'assignment and review',
  'ความสอดคล้องของการประเมิน': 'Constructive Alignment', 'ผลลัพธ์': 'Outcome', 'กิจกรรม': 'Activity', 'การประเมิน': 'Assessment', 'เกณฑ์': 'Criteria', 'เอกสารอ้างอิงและสื่อ': 'References and Media', 'ทบทวนหลังสอน': 'Reflection and Improvement',
  'จันทร์': 'Monday', 'อังคาร': 'Tuesday', 'พุธ': 'Wednesday', 'พฤหัสบดี': 'Thursday', 'ศุกร์': 'Friday', 'เสาร์': 'Saturday', 'อาทิตย์': 'Sunday', 'สัปดาห์นี้': 'This Week', 'สามเรื่องที่สำคัญที่สุด': 'Top Three Priorities', 'ยกไปสัปดาห์หน้า': 'Carry Forward',
  'ผู้เข้าร่วม': 'Attendees', 'งานที่ต้องทำ': 'Action Items', 'ทำอะไร': 'Action', 'ใครทำ': 'Owner', 'ภายใน': 'Due', 'คุยวันนี้เพื่ออะไร': 'Purpose', 'ประเด็นที่คุย': 'Discussion', 'ตกลงกันว่า': 'Decisions', 'นัดครั้งต่อไป': 'Next Meeting', 'หน้า': 'page'
};
/* a word of a form in the language of the paper; a number in front (3. ...) and a page after it stay */
function tplTr(t) {
  t = String(t); if (TPL.lang !== 'en' || !/[ก-๙]/.test(t)) return t; if (TPL_EN[t]) return TPL_EN[t];
  let m = /^(\d+\. )(.+)$/.exec(t); if (m) return m[1] + tplTr(m[2]); m = /^(.+) หน้า\u00a0(\d+)$/.exec(t); return m ? tplTr(m[1]) + ', page\u00a0' + m[2] : t;
}
const TPL_GROUP = [['note', 'เรียนและจด'], ['teach', 'สอน'], ['work', 'ทำงาน']];

/* ----- colours: the hue of the notebook's cover, calmed ----- */
function tplHue(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return [222, 0.3];
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, a = Math.max(r, g, b), i = Math.min(r, g, b), d = a - i;
  if (d < 0.02) return [222, 0.08];
  const h = a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4, l = (a + i) / 2;
  return [Math.round(h * 60), d / (1 - Math.abs(2 * l - 1))];
}
function tplHex(h, s, l) {
  const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}
function tplInk() {
  const [h, s0] = tplHue(S.nb && S.nb.color), dk = darkBg(curBg()), s = Math.min(0.5, s0);
  return dk ? { dk, main: tplHex(h, s * 0.8, 0.8), text: tplHex(h, s * 0.3, 0.94), soft: tplHex(h, s * 0.35, 0.72), line: 0.42, faint: 0.24, wash: tplHex(h, s, 0.72), tint: 0.12 }
    : { dk, main: tplHex(h, s, 0.36), text: tplHex(h, s * 0.45, 0.17), soft: tplHex(h, s * 0.28, 0.4), line: 0.5, faint: 0.28, wash: tplHex(h, Math.min(0.75, s0), 0.5), tint: 0.1 };
}

/* ----- the drawing board of one page ----- */
let tplCtx = null;
function tplWide(t, fs, bold) {
  if (!tplCtx) tplCtx = document.createElement('canvas').getContext('2d');
  tplCtx.font = (bold ? '700 ' : '400 ') + fs + "px 'IBM Plex Sans Thai', sans-serif";
  return tplCtx.measureText(tplTr(t)).width;
}
const tplN = (v) => Math.round(v * 10) / 10;
function tplBoard(kind, land) {
  const [w, h] = pageDims(land ? { orient: 'land' } : null), K = tplInk(), o = { line: '', faint: '', dots: '', tint: '', tick: '' }, items = [];
  const g = {
    W: w, H: h, land, L: 64, R: w - 72, T: 64, B: h - 56,
    /* words with their baseline at b; the box is as wide as its words, so a lasso around writing next to them leaves them */
    t(t, x, b, fs, look) {
      const bold = look === 'title' || look === 'head', ln = tplTr(t).split('\n'), wd = Math.max(...ln.map((q) => tplWide(q, fs, bold)));
      items.push({ id: 'i' + uid(), by: DEV, tp: 1, md: ln.map((q) => (bold ? '**' + q + '**' : q)).join('\n'), x: Math.round(x - 10), y: Math.round(b - 6 - fs * 1.14), w: Math.min(Math.round(w - x), Math.ceil(wd * 1.08 + 26)), fs, ink: look === 'title' ? K.text : look === 'head' ? K.main : K.soft });
      return wd;
    },
    title(t, x, b) { return g.t(t, x, b, 34, 'title'); },
    head(t, x, b, hint) { const wd = g.t(t, x, b, 21, 'head'); if (hint) g.t(hint, x + wd + 16, b, 16, 'soft'); return wd; },
    line(x1, y1, x2, y2, s) { o[s || 'line'] += 'M' + tplN(x1) + ' ' + tplN(y1) + (y1 === y2 ? 'H' + tplN(x2) : x1 === x2 ? 'V' + tplN(y2) : 'L' + tplN(x2) + ' ' + tplN(y2)); },
    /* n writing lines, the first one step below y */
    rows(x, y, wd, n, s) { for (let i = 1; i <= n; i++) g.line(x, y + i * TPL_STEP, x + wd, y + i * TPL_STEP, s || 'faint'); },
    /* writing lines that fill a height */
    fill(x, y, wd, hh) { g.rows(x, y, wd, Math.max(1, Math.floor((hh + 2) / TPL_STEP))); },
    /* a label with a dotted line to write on */
    field(t, x, b, wd) { const lw = g.t(t, x, b, 18, 'soft'); g.line(x + lw + 14, b + 6, x + wd, b + 6, 'dots'); },
    panel(x, y, wd, hh, r) { r = r == null ? 10 : r; o.tint += 'M' + tplN(x + r) + ' ' + tplN(y) + 'h' + tplN(wd - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + tplN(hh - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 -' + r + ' ' + r + 'h-' + tplN(wd - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 -' + r + ' -' + r + 'v-' + tplN(hh - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' -' + r + 'z'; },
    /* a square to tick, standing on the baseline b */
    box(x, b) { const s = 20; o.tick += 'M' + tplN(x + 4) + ' ' + tplN(b - s + 3) + 'h' + (s - 8) + 'a4 4 0 0 1 4 4v' + (s - 8) + 'a4 4 0 0 1 -4 4h-' + (s - 8) + 'a4 4 0 0 1 -4 -4v-' + (s - 8) + 'a4 4 0 0 1 4 -4z'; },
    tick(t, x, b) { g.box(x, b); return 30 + g.t(t, x + 30, b, 17, 'soft'); },
    /* ticks one after another, on as many lines as they need; gives the last baseline */
    ticks(list, x, b, wd) { let cx = x; for (const t of list) { const need1 = 30 + tplWide(t, 17); if (cx > x && cx + need1 > x + wd) { cx = x; b += TPL_STEP; } g.tick(t, cx, b); cx += need1 + 32; } return b; },
    /* a grid for a graph or a drawing */
    grid(x, y, wd, hh, st) { for (let i = 0; i * st <= wd + 1; i++) g.line(x + i * st, y, x + i * st, y + hh, 'faint'); for (let i = 0; i * st <= hh + 1; i++) g.line(x, y + i * st, x + wd, y + i * st, 'faint'); },
    done() {
      const p = (d, a) => (d ? '<path d="' + d + '" ' + a + '/>' : ''), i = Math.max(0, TPL_TAB.indexOf(/^plan/.test(kind) ? 'plan' : kind)), th = Math.round((h - 128 - 7 * 12) / 8), ty = 64 + i * (th + 12);
      const st = (op, wd, more) => 'stroke="' + K.main + '" stroke-opacity="' + op + '" stroke-width="' + wd + '"' + (more || '');
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" fill="none">'
        + p(o.tint, 'fill="' + K.wash + '" fill-opacity="' + K.tint + '"') + p(o.faint, st(K.faint, 1)) + p(o.line, st(K.line, 1.3))
        + p(o.dots, st(K.line + 0.12, 2, ' stroke-linecap="round" stroke-dasharray="0 7"')) + p(o.tick, st(K.line + 0.2, 1.5))
        + '<path d="M' + w + ' ' + ty + 'h-6a8 8 0 0 0 -8 8v' + (th - 16) + 'a8 8 0 0 0 8 8h6z" fill="' + K.main + '" fill-opacity="0.85"/></svg>';
      return { paper: 'blank', orient: land ? 'land' : undefined, items: [{ id: 'i' + uid(), by: DEV, type: 'svg', tp: kind, lock: true, gbv: 1, tb: [], x: 0, y: 0, w, ar: Math.round(h / w * 10000) / 10000, svg }].concat(items) };
    }
  };
  return g;
}

/* ----- a long form: blocks { min, grow, draw(g, x, y, w, h) } laid down the page, in two columns on a wide page, over as
   many pages as they need; the room left in a column goes to the blocks that can use it ----- */
function tplFlow(kind, land, top, blocks) {
  const pages = [], gap = 30; let g = null, col = 0, cols = 1, y0 = 0, run = [];
  const colW = () => (g.R - g.L - (cols - 1) * 48) / cols, colX = () => g.L + col * (colW() + 48);
  const open = () => { g = tplBoard(kind, land); pages.push(g); cols = land ? 2 : 1; col = 0; y0 = top(g, pages.length); };
  const close = () => {
    if (!run.length) return;
    const used = run.reduce((a, b) => a + b.min, 0) + gap * (run.length - 1), room = g.B - y0 - used, sum = run.reduce((a, b) => a + (b.grow || 0), 0);
    let y = y0, left = Math.max(0, Math.floor(room / TPL_STEP));
    const give = run.map((b) => (sum ? Math.floor(left * (b.grow || 0) / sum) : 0)); left -= give.reduce((a, b) => a + b, 0);
    for (let i = 0; sum && left > 0; i = (i + 1) % run.length) if (run[i].grow) { give[i]++; left--; }
    run.forEach((b, i) => { const hh = b.min + give[i] * TPL_STEP; b.draw(g, colX(), y, colW(), hh); y += hh + gap; });
    run = [];
  };
  open();
  for (const b of blocks) {
    const used = run.reduce((a, q) => a + q.min + gap, 0);
    if (run.length && (b.brk || y0 + used + b.min > g.B)) { close(); if (col < cols - 1) col++; else open(); }
    run.push(b);
  }
  close();
  return pages.map((p) => p.done());
}
/* a titled part with writing lines */
const tplSec = (t, n, more) => Object.assign({ min: 30 + n * TPL_STEP, grow: 1, draw(g, x, y, w, h) { g.head(t, x, y + 20, more && more.hint); g.fill(x, y + 30, w, h - 30); } }, more || {});

const TPL_DRAW = {
  cornell(land) {
    const g = tplBoard('cornell', land), cx = g.L + (land ? 330 : 250), top = 132, bh = land ? 206 : 246, sy = g.H - bh;
    g.field('เรื่อง', g.L, 92, g.R - g.L - 270); g.field('วันที่', g.R - 240, 92, 240);
    g.head('คำถามและคำสำคัญ', g.L, top + 32); g.head('จดระหว่างเรียน', cx + 26, top + 32);
    g.line(cx, top + 8, cx, sy - 24);
    g.fill(cx + 26, top + 48, g.R - cx - 26, sy - 24 - top - 48);
    g.panel(0, sy, g.W, bh, 0);
    g.head('สรุปด้วยคำของตัวเอง', g.L, sy + 40, 'ปิดส่วนที่จดไว้ก่อน แล้วเขียนจากที่จำได้'); g.fill(g.L, sy + 52, g.R - g.L, bh - 52 - 26);
    return [g.done()];
  },
  solve(land) {
    const g = tplBoard('solve', land), wd = g.R - g.L, G = 40;
    if (!land) {
      g.panel(g.L - 24, 56, wd + 48, 210); g.head('โจทย์', g.L, 94);
      const c = (wd - G) / 2, x2 = g.L + c + G;
      g.head('สิ่งที่รู้', g.L, 314, 'พร้อมหน่วย'); g.fill(g.L, 324, c, 160); g.head('สิ่งที่ต้องหา', x2, 314); g.fill(x2, 324, c, 160);
      g.head('วาดภาพสถานการณ์', g.L, 536); g.grid(g.L, 556, Math.floor(c / 24) * 24, 240, 24); g.head('หลักการที่ใช้', x2, 536, 'และใช้ได้เพราะอะไร'); g.fill(x2, 556, c, 240);
      g.head('ลงมือทำ', g.L, 850, 'ทีละบรรทัด'); g.fill(g.L, 860, wd, 320);
      g.panel(g.L - 24, 1212, wd + 48, 146); g.head('คำตอบ', g.L, 1252); g.head('ตรวจอีกครั้ง', x2, 1252); g.line(x2 - 20, 1232, x2 - 20, 1338);
      g.ticks(['หน่วยถูกต้อง', 'ตอบตรงคำถาม', 'ขนาดของคำตอบเป็นไปได้จริง'], x2, 1294, c);
    } else {
      const c = 500, x2 = g.L + c + G + 14, w2 = g.R - x2;
      g.panel(g.L - 24, 48, c + 24 + 14, 190); g.head('โจทย์', g.L, 86);
      const h2 = (c - 30) / 2; g.head('สิ่งที่รู้', g.L, 286, 'พร้อมหน่วย'); g.fill(g.L, 296, h2, 160); g.head('สิ่งที่ต้องหา', g.L + h2 + 30, 286); g.fill(g.L + h2 + 30, 296, h2, 160);
      g.head('วาดภาพสถานการณ์', g.L, 508); g.grid(g.L, 528, 480, 408, 24);
      g.head('หลักการที่ใช้', x2, 86, 'และใช้ได้เพราะอะไร'); g.fill(x2, 96, w2, 160);
      g.head('ลงมือทำ', x2, 310, 'ทีละบรรทัด'); g.fill(x2, 320, w2, 440);
      g.panel(x2 - 20, 796, w2 + 40, 148); g.head('คำตอบ', x2, 836); const x3 = x2 + w2 * 0.42; g.line(x3 - 20, 816, x3 - 20, 924); g.head('ตรวจอีกครั้ง', x3, 836); g.ticks(['หน่วยถูกต้อง', 'ตอบตรงคำถาม', 'ขนาดของคำตอบเป็นไปได้จริง'], x3, 878, w2 * 0.58);
    }
    return [g.done()];
  },
  wrong(land) {
    const g = tplBoard('wrong', land);
    const one = (x, y, wd, hh) => {
      const c = (wd - 32) / 2, x2 = x + c + 32, low = land ? 250 : 236, mh = hh - 66 - low;
      g.field('ข้อที่ผิด', x, y + 26, wd - 200); g.field('วันที่', x + wd - 176, y + 26, 176);
      g.head('ที่ฉันทำไป', x, y + 82); g.fill(x, y + 92, c, mh - 50);
      g.panel(x2 - 18, y + 50, c + 36, mh + 4); g.head('วิธีที่ถูก', x2, y + 82); g.fill(x2, y + 92, c, mh - 50);
      const y3 = y + 78 + mh; g.head('ผิดเพราะ', x, y3 + 24); const k = land ? 0 : tplWide('ผิดเพราะ', 21, true) + 28;
      const b = g.ticks(['ไม่เข้าใจหลักการ', 'อ่านโจทย์พลาด', 'คำนวณผิด', 'ลืมหน่วย'], x + k, y3 + 24 + (land ? 34 : 0), wd - k);
      g.head('ครั้งหน้าจะคิดอย่างไร', x, b + 50); g.rows(x, b + 54, wd, land ? 1 : 2);
      const b2 = y + hh - 4, lw = g.head('ลองทำใหม่', x, b2); g.ticks(['3\u00a0วัน', '1\u00a0สัปดาห์', '1\u00a0เดือน'], x + lw + 28, b2, wd - lw - 28);
    };
    if (land) { const c = (g.R - g.L - 72) / 2; one(g.L, 64, c, 868); g.line(g.L + c + 36, 64, g.L + c + 36, 932); one(g.L + c + 72, 64, c, 868); }
    else { one(g.L, 60, g.R - g.L, 610); g.line(g.L, 708, g.R, 708); one(g.L, 744, g.R - g.L, 610); }
    return [g.done()];
  },
  lab(land) {
    const top = (g, n) => {
      if (n > 1) { g.t('รายงานการทดลอง หน้า\u00a0' + n, g.L, 74, 17, 'soft'); return 110; }
      g.title('รายงานการทดลอง', g.L, 98); const w = g.R - g.L;
      g.field('เรื่อง', g.L, 158, w - 270); g.field('วันที่', g.R - 240, 158, 240); g.field('ผู้ทดลอง', g.L, 204, w); return 246;
    };
    const cols3 = (names) => ({ min: 150, grow: 1, draw(g, x, y, w, h) { const c = (w - 48) / 3; names.forEach((t, i) => { const cx = x + i * (c + 24); g.head(t, cx, y + 20); g.fill(cx, y + 30, c, h - 30); }); } });
    const table = { min: 350, grow: 1, brk: 1, draw(g, x, y, w, h) { g.head('ผลการทดลอง', x, y + 20, 'หัวตารางใส่ปริมาณและหน่วย'); const n = Math.floor((h - 40) / TPL_STEP), yy = y + 38, c = w / 5; g.panel(x, yy, w, TPL_STEP, 0); for (let i = 0; i <= n; i++) g.line(x, yy + i * TPL_STEP, x + w, yy + i * TPL_STEP, i < 2 || i === n ? 'line' : 'faint'); for (let i = 1; i < 5; i++) g.line(x + i * c, yy, x + i * c, yy + n * TPL_STEP, 'faint'); } };
    const graph = { min: 430, grow: 0, draw(g, x, y, w, h) { g.head('กราฟ', x, y + 20, 'ชื่อแกนและหน่วยเขียนไว้นอกเส้น'); const st = 24, x0 = x + 48, yy = y + 40, nx = Math.floor((w - 48) / st), ny = Math.floor((h - 88) / st); g.grid(x0, yy, nx * st, ny * st, st); g.line(x0, yy, x0, yy + ny * st); g.line(x0, yy + ny * st, x0 + nx * st, yy + ny * st); } };
    return tplFlow('lab', land, top, [tplSec('จุดประสงค์', 2), tplSec('สมมติฐาน', 2, { hint: 'ถ้า แล้ว เพราะ' }), cols3(['ตัวแปรต้น', 'ตัวแปรตาม', 'ตัวแปรควบคุม']), tplSec('อุปกรณ์', 2), tplSec('วิธีทดลอง', 6, { grow: 2 }), table, graph, tplSec('วิเคราะห์ผล', 4, { grow: 2, hint: 'และที่มาของความคลาดเคลื่อน' }), tplSec('สรุปผล', 3)]);
  },
  plan5(land) { return TPL_DRAW.plan(land, '5e'); },
  /* one page to keep in sight while teaching */
  plan1(land) {
    const g = tplBoard('plan1', land), w = g.R - g.L, two = land ? (w - 48) / 2 : w;
    const wd = g.title('แผนการสอน', g.L, 98); g.field('เรื่อง', g.L + wd + 30, 98, w - wd - 30);
    if (land) { const c = w / 4; g.field('รายวิชา', g.L, 146, 2 * c - 24); g.field('ชั้น', g.L + 2 * c, 146, c - 24); g.field('วันที่สอน', g.L + 3 * c, 146, c); } else { g.field('รายวิชา', g.L, 146, w - 420); g.field('ชั้น', g.R - 396, 146, 150); g.field('วันที่สอน', g.R - 222, 146, 222); }
    const part = (t, hint, x, y, ww, n) => { g.head(t, x, y + 20, hint); g.rows(x, y + 30, ww, n); return y + 30 + n * TPL_STEP + 26; };
    const table = (x, y, ww, n) => {
      const a = x + 84, b = x + 84 + (ww - 84) * 0.24, c = x + 84 + (ww - 84) * 0.66, r = 80; g.head('กิจกรรมการเรียนรู้', x, y + 20); y += 38; g.panel(x, y, ww, 44, 0);
      [['นาที', x], ['ขั้น', a], ['ผู้เรียนทำอะไร', b], ['คำถามสำคัญ', c]].forEach((q) => g.t(q[0], q[1] + 10, y + 29, 17, 'head')); y += 44;
      for (let i = 1; i <= n; i++) g.line(x, y + i * r, x + ww, y + i * r, i === n ? 'line' : 'faint'); for (const q of [a, b, c]) g.line(q, y - 44, q, y + n * r, 'faint'); return y + n * r + 26;
    };
    if (land) { let y = 180; y = part('จุดประสงค์การเรียนรู้', 'ผู้เรียนทำอะไรได้เมื่อจบคาบ', g.L, y, two, 4); y = part('เตรียมก่อนเข้าสอน', '', g.L, y, two, 4); part('จุดที่มักเข้าใจผิด', '', g.L, y, two, 4); const x = g.L + two + 48; y = table(x, 180, two, 6); part('ตรวจความเข้าใจก่อนจบ', '', x, y, two, 2); }
    else { let y = 180; y = part('จุดประสงค์การเรียนรู้', 'ผู้เรียนทำอะไรได้เมื่อจบคาบ', g.L, y, w, 3); y = part('เตรียมก่อนเข้าสอน', '', g.L, y, w, 2); y = table(g.L, y, w, 6); y = part('จุดที่มักเข้าใจผิด', '', g.L, y, w, 3); part('ตรวจความเข้าใจก่อนจบ', '', g.L, y, w, 2); }
    return [g.done()];
  },
  /* a session of a university course: outcomes first, then what is done for them and how they are assessed */
  planu(land) {
    const top = (g, n) => {
      if (n > 1) { g.t('แผนการจัดการเรียนรู้ หน้า\u00a0' + n, g.L, 74, 17, 'soft'); return 110; }
      const w = g.R - g.L, c = w / 2; g.title('แผนการจัดการเรียนรู้', g.L, 98); g.field('สัปดาห์ที่', g.R - 210, 98, 210);
      g.field('รายวิชา', g.L, 156, c + 30); g.field('รหัสวิชา', g.L + c + 54, 156, w - c - 54); g.field('หลักสูตร', g.L, 200, c + 30); g.field('ภาคเรียนที่', g.L + c + 54, 200, w - c - 54);
      g.field('เรื่อง', g.L, 244, w); g.field('ผู้สอน', g.L, 288, c - 60); g.field('วันที่สอน', g.L + c - 36, 288, 220); g.field('เวลา (ชั่วโมง)', g.L + c + 208, 288, w - c - 208); return 330;
    };
    const step = (t, hint, n, grow) => ({ min: 26 + n * TPL_STEP, grow, draw(g, x, y, w, h) { const lw = g.t(t, x + 18, y + 18, 19, 'title'); g.t(hint, x + 18 + lw + 14, y + 18, 16, 'soft'); g.line(x, y, x, y + h - 6); g.fill(x + 18, y + 26, w - 18, h - 26); } });
    const pre = step('ก่อนเรียน', 'อ่าน ดู หรือทำอะไรมาก่อน', 2, 1), pre0 = { min: pre.min + 44, grow: 1, brk: land ? 1 : 0, draw(g, x, y, w, h) { g.head('4. กิจกรรมการเรียนรู้', x, y + 20); pre.draw(g, x, y + 44, w, h - 44); } };
    const tab = { min: 40 + 5 * 66, grow: 0, draw(g, x, y, w) { g.head('5. ความสอดคล้องของการประเมิน', x, y + 20); const yy = y + 38, c = [0, 0.2, 0.47, 0.75]; g.panel(x, yy, w, 46, 0); ['ผลลัพธ์', 'กิจกรรม', 'การประเมิน', 'เกณฑ์'].forEach((t, i) => { g.t(t, x + c[i] * w + 10, yy + 29, 17, 'head'); if (i) g.line(x + c[i] * w, yy, x + c[i] * w, yy + 46 + 4 * 66, 'faint'); }); for (let i = 1; i <= 4; i++) g.line(x, yy + 46 + i * 66, x + w, yy + 46 + i * 66, i === 4 ? 'line' : 'faint'); } };
    return tplFlow('planu', land, top, [tplSec('1. ผลลัพธ์การเรียนรู้ระดับรายวิชา (CLO)', 3, { hint: 'ที่เกี่ยวข้องกับครั้งนี้' }), tplSec('2. ผลลัพธ์การเรียนรู้ของครั้งนี้', 3, { hint: 'ใช้กริยาที่วัดได้' }), tplSec('3. เนื้อหาและแนวคิดหลัก', 4, { grow: 2 }), pre0, step('ในชั้นเรียน', 'ผู้เรียนลงมือทำอะไร ครูถามอะไร', 7, 3), step('หลังเรียน', 'งานและการทบทวน', 2, 1), Object.assign(tab, { brk: 1 }), tplSec('6. เอกสารอ้างอิงและสื่อ', 3), tplSec('7. ทบทวนหลังสอน', 4)]);
  },
  sheet(land) {
    const g = tplBoard('sheet', land), w = g.R - g.L;
    const wd = g.title('ใบงานที่', g.L, 98); g.line(g.L + wd + 14, 104, g.L + wd + 84, 104, 'dots'); g.field('เรื่อง', g.L + wd + 110, 98, w - wd - 110 - 180);
    g.panel(g.R - 140, 52, 140, 76); g.t('คะแนน', g.R - 122, 78, 16, 'soft');
    const n = (land ? 560 : 400); g.field('ชื่อ', g.L, 172, n); g.field('ชั้น', g.L + n + 24, 172, 130); g.field('เลขที่', g.L + n + 178, 172, 110); g.field('วันที่', g.L + n + 312, 172, w - n - 312);
    g.head('คำชี้แจง', g.L, 232); g.line(g.L + tplWide('คำชี้แจง', 21, true) + 18, 238, g.R, 238, 'dots');
    const q = (no, x, y, ww, h) => { g.t(no + '.', x, y + 26, 22, 'head'); g.fill(x + 40, y + 74, ww - 40, h - 74); };
    if (land) { const c = (w - 56) / 2, h = (g.B - 262 - 24) / 2; for (let i = 0; i < 4; i++) q(i + 1, g.L + (i % 2) * (c + 56), 262 + (i >> 1) * (h + 24), c, h); g.line(g.L + c + 28, 274, g.L + c + 28, g.B); }
    else { const h = (g.B - 262 - 3 * 14) / 4; for (let i = 0; i < 4; i++) q(i + 1, g.L, 262 + i * (h + 14), w, h); }
    return [g.done()];
  },
  plan(land, v) {
    const top = (g, n) => {
      if (n > 1) { g.t('แผนการจัดการเรียนรู้ หน้า\u00a0' + n, g.L, 74, 17, 'soft'); return 110; }
      const w = g.R - g.L, wd = g.title('แผนการจัดการเรียนรู้ที่', g.L, 98); g.line(g.L + wd + 14, 104, g.L + wd + 100, 104, 'dots');
      if (land) {
        const c = w / 4; g.field('กลุ่มสาระการเรียนรู้', g.L, 156, 2 * c - 24); g.field('รายวิชา', g.L + 2 * c, 156, c - 24); g.field('รหัสวิชา', g.L + 3 * c, 156, c);
        g.field('หน่วยการเรียนรู้ที่', g.L, 200, c - 24); g.field('เรื่อง', g.L + c, 200, 2 * c - 24); g.field('ชั้น', g.L + 3 * c, 200, c);
        g.field('ผู้สอน', g.L, 244, 2 * c - 24); g.field('วันที่สอน', g.L + 2 * c, 244, c - 24); g.field('เวลา (ชั่วโมง)', g.L + 3 * c, 244, c); return 286;
      }
      const c = w / 2; g.field('กลุ่มสาระการเรียนรู้', g.L, 156, c + 30); g.field('ชั้น', g.L + c + 54, 156, 120); g.field('ภาคเรียนที่', g.L + c + 198, 156, w - c - 198);
      g.field('รายวิชา', g.L, 200, c + 30); g.field('รหัสวิชา', g.L + c + 54, 200, w - c - 54);
      g.field('หน่วยการเรียนรู้ที่', g.L, 244, 220); g.field('เรื่อง', g.L + 244, 244, w - 244);
      g.field('ผู้สอน', g.L, 288, c - 60); g.field('วันที่สอน', g.L + c - 36, 288, 220); g.field('เวลา (ชั่วโมง)', g.L + c + 208, 288, w - c - 208); return 330;
    };
    const goals = { min: 30 + 3 * 92, grow: 0, draw(g, x, y, w) { g.head('3. จุดประสงค์การเรียนรู้', x, y + 20); [['K', 'ความรู้'], ['P', 'ทักษะกระบวนการ'], ['A', 'คุณลักษณะ']].forEach((q, i) => { const yy = y + 38 + i * 92; g.panel(x, yy, 136, 80, 8); g.t(q[0], x + 14, yy + 38, 26, 'title'); g.t(q[1], x + 14, yy + 64, 14, 'soft'); g.rows(x + 156, yy - 2, w - 156, 2); }); } };
    const tick = (t, list, n) => ({ min: 0, grow: 0, t, list, n, draw(g, x, y, w) { g.head(t, x, y + 20); g.ticks(list, x, y + 60, w); } });
    const five = tick('5. สมรรถนะสำคัญของผู้เรียน', ['การสื่อสาร', 'การคิด', 'การแก้ปัญหา', 'การใช้ทักษะชีวิต', 'การใช้เทคโนโลยี']), eight = tick('6. คุณลักษณะอันพึงประสงค์', ['รักชาติ ศาสน์ กษัตริย์', 'ซื่อสัตย์สุจริต', 'มีวินัย', 'ใฝ่เรียนรู้', 'อยู่อย่างพอเพียง', 'มุ่งมั่นในการทำงาน', 'รักความเป็นไทย', 'มีจิตสาธารณะ']);
    { const w = (land ? (1414 - 136 - 48) / 2 : 1000 - 136); for (const b of [five, eight]) { let cx = 0, n = 1; for (const t of b.list) { const q = 30 + tplWide(t, 17); if (cx > 0 && cx + q > w) { cx = 0; n++; } cx += q + 32; } b.min = 30 + n * TPL_STEP; } }
    const step = (t, hint, n, grow) => ({ min: 26 + n * TPL_STEP, grow, draw(g, x, y, w, h) { const lw = g.t(t, x + 18, y + 18, 19, 'title'); g.t(hint, x + 18 + lw + 14, y + 18, 16, 'soft'); g.line(x, y, x, y + h - 6); g.fill(x + 18, y + 26, w - 18, h - 26); } });
    const five5 = [['สร้างความสนใจ', 'คำถามหรือปรากฏการณ์ที่ชวนสงสัย', 3], ['สำรวจและค้นหา', 'ผู้เรียนลงมือสืบเสาะ เก็บข้อมูล', 4], ['อธิบายและลงข้อสรุป', 'ใช้หลักฐานอธิบาย แล้วจึงให้คำศัพท์', 4], ['ขยายความรู้', 'ใช้กับสถานการณ์ใหม่', 3], ['ประเมินผล', 'ผู้เรียนรู้อะไร และรู้ได้อย่างไร', 3]];
    const L = v === '5e' ? five5.map((q) => step(q[0], q[1], q[2], 1)) : [step('ขั้นนำ', 'ทบทวน ตั้งคำถาม สร้างความสนใจ', 3, 1), step('ขั้นสอน', 'ผู้เรียนลงมือทำอะไร ครูถามอะไร', 9, 3), Object.assign(step('ขั้นสรุป', 'ผู้เรียนสรุปเอง และตรวจความเข้าใจ', 3, 1), { brk: land })];
    const act = L[0], act0 = { min: act.min + 44, grow: 1, brk: 1, draw(g, x, y, w, h) { g.head('7. กิจกรรมการเรียนรู้', x, y + 20); act.draw(g, x, y + 44, w, h - 44); } };
    const eva = { min: 40 + 5 * 46, grow: 0, draw(g, x, y, w) { g.head('9. การวัดและประเมินผล', x, y + 20); const yy = y + 38, r = 46, c = [0, 0.27, 0.5, 0.73]; g.panel(x, yy, w, r, 0); ['สิ่งที่วัด', 'วิธีการ', 'เครื่องมือ', 'เกณฑ์ผ่าน'].forEach((t, i) => { g.t(t, x + c[i] * w + 10, yy + 29, 17, 'head'); if (i) g.line(x + c[i] * w, yy, x + c[i] * w, yy + 4 * r, 'faint'); }); for (let i = 1; i <= 4; i++) g.line(x, yy + i * r, x + w, yy + i * r, i === 1 || i === 4 ? 'line' : 'faint'); ['K', 'P', 'A'].forEach((t, i) => g.t(t, x + 10, yy + (i + 1) * r + 30, 18, 'head')); } };
    const after = (t, n, k) => ({ min: 26 + n * TPL_STEP + (k ? 44 : 0), grow: 1, draw(g, x, y, w, h) { if (k) { g.head('10. บันทึกหลังสอน', x, y + 20); y += 44; h -= 44; } g.t(t, x, y + 18, 18, 'soft'); g.fill(x, y + 26, w, h - 26); } });
    const sign = { min: 92, grow: 0, draw(g, x, y, w) { const c = (w - 40) / 2; ['ผู้สอน', 'ผู้ตรวจ'].forEach((t, i) => { const q = x + i * (c + 40); const e = Math.max(70, tplWide(t, 18) + 20); g.field('ลงชื่อ', q, y + 40, c - e); g.t(t, q + c - e + 12, y + 40, 18, 'soft'); g.field('วันที่', q, y + 84, c - e); }); } };
    return tplFlow(v === '5e' ? 'plan5' : 'plan', land, top, [tplSec('1. มาตรฐานการเรียนรู้และตัวชี้วัด', 3), tplSec('2. สาระสำคัญ', 2), goals, tplSec('4. สาระการเรียนรู้', 2), five, eight,
      act0, ...L.slice(1), tplSec('8. สื่อและแหล่งเรียนรู้', 3),
      Object.assign(eva, { brk: 1 }), after('ผลการสอน', 3, 1), after('ปัญหาและอุปสรรค', 2), Object.assign(after('แนวทางแก้ไขครั้งต่อไป', 2), { brk: land }), tplSec('ความเห็นของผู้ตรวจ', 2), sign]);
  },
  week(land) {
    const g = tplBoard('week', land), w = g.R - g.L, D = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];
    const wd = g.title('สัปดาห์นี้', g.L, 98); g.field('วันที่', g.L + wd + 40, 98, 330);
    if (land) {
      const x2 = 700; g.panel(x2, 48, g.R - x2, 164); g.head('สามเรื่องที่สำคัญที่สุด', x2 + 22, 82); for (let i = 0; i < 3; i++) { g.box(x2 + 22, 118 + i * 36); g.line(x2 + 54, 122 + i * 36, g.R - 22, 122 + i * 36, 'faint'); }
      const c = (w - 5 * 18) / 6; for (let i = 0; i < 6; i++) { const x = g.L + i * (c + 18), y = 262; if (i < 5) { g.head(D[i], x, y); g.line(x, y + 14, x + c, y + 14); g.fill(x, y + 14, c, 480); } else { g.head(D[5], x, y); g.line(x, y + 14, x + c, y + 14); g.fill(x, y + 14, c, 200); g.head(D[6], x, y + 256); g.line(x, y + 270, x + c, y + 270); g.fill(x, y + 270, c, 224); } }
      g.head('ยกไปสัปดาห์หน้า', g.L, 812); g.fill(g.L, 818, w, 126);
    } else {
      g.panel(g.L - 24, 132, w + 48, 172); g.head('สามเรื่องที่สำคัญที่สุด', g.L, 170); for (let i = 0; i < 3; i++) { g.box(g.L, 208 + i * 38); g.line(g.L + 34, 212 + i * 38, g.R, 212 + i * 38, 'faint'); }
      let y = 330; for (let i = 0; i < 7; i++) { const n = i < 5 ? 3 : 2, hh = n * TPL_STEP + 14; g.line(g.L, y, g.R, y); g.head(D[i], g.L, y + 32); g.rows(g.L + 150, y, w - 150, n - 1); y += hh; }
      g.line(g.L, y, g.R, y); g.head('ยกไปสัปดาห์หน้า', g.L, y + 46); g.fill(g.L, y + 52, w, g.B - y - 52);
    }
    return [g.done()];
  },
  meet(land) {
    const g = tplBoard('meet', land), w = g.R - g.L;
    g.field('เรื่อง', g.L, 92, w - 270); g.field('วันที่', g.R - 240, 92, 240); g.field('ผู้เข้าร่วม', g.L, 140, w);
    const todo = (x, y, ww, n) => {
      g.head('งานที่ต้องทำ', x, y + 20); const yy = y + 36, r = 46, a = x + ww * 0.58, b = x + ww * 0.8; g.panel(x, yy, ww, 38, 0);
      g.t('ทำอะไร', x + 40, yy + 25, 17, 'soft'); g.t('ใครทำ', a + 12, yy + 25, 17, 'soft'); g.t('ภายใน', b + 12, yy + 25, 17, 'soft');
      for (let i = 0; i < n; i++) { const q = yy + 38 + (i + 1) * r; g.line(x, q, x + ww, q, i === n - 1 ? 'line' : 'faint'); g.box(x + 8, q - 14); }
      g.line(a, yy + 38, a, yy + 38 + n * r, 'faint'); g.line(b, yy + 38, b, yy + 38 + n * r, 'faint');
    };
    if (land) {
      const c = (w - 56) / 2, x2 = g.L + c + 56; g.panel(g.L - 24, 170, c + 24 + 14, 132); g.head('คุยวันนี้เพื่ออะไร', g.L, 206);
      g.head('ประเด็นที่คุย', g.L, 348); g.fill(g.L, 358, c, g.B - 358);
      g.head('ตกลงกันว่า', x2, 206); g.fill(x2, 216, c, 200); todo(x2, 440, c, 8); g.field('นัดครั้งต่อไป', x2, g.B - 10, c);
    } else {
      g.panel(g.L - 24, 172, w + 48, 132); g.head('คุยวันนี้เพื่ออะไร', g.L, 210);
      g.head('ประเด็นที่คุย', g.L, 354); g.fill(g.L, 364, w, 320);
      g.head('ตกลงกันว่า', g.L, 738); g.fill(g.L, 748, w, 160); todo(g.L, 944, w, 6); g.field('นัดครั้งต่อไป', g.L, g.B - 8, w);
    }
    return [g.done()];
  }
};
function tplPages(kind, land) { return TPL_DRAW[kind](!!land); }

/* ----- putting a template down ----- */
const tplMine = () => !!S.pid && !/^T/.test(S.pid); /* not a presenter's page on a participant's device */
function tplEmpty() { return tplMine() && !!S.page && S.pageLoaded === S.pid && S.ownLoaded && !S.page.lock && !(S.page.items || []).length && !allStrokes().length; }
/* new ids for a copy; what points at a box (writing on it, labels of a picture) follows it */
function tplFresh(pg) {
  const m = {}, items = clone(pg.items || []); for (const it of items) { const id = 'i' + uid(); m[it.id] = id; it.id = id; it.by = DEV; }
  for (const it of items) for (const k of ['igl', 'bdk']) if (it[k] && m[it[k]]) it[k] = m[it[k]];
  const strokes = clone(pg.strokes || []).map((s) => { s.id = uid(); delete s.ck; if (s.on) { if (m[s.on]) s.on = m[s.on]; else delete s.on; } return s; });
  return { paper: pg.paper || 'blank', orient: pg.orient, items, strokes };
}
async function tplWrite(pid, pg) {
  await S.store.set('pages/' + pid, Object.assign({ nb: S.nid, paper: pg.paper, items: clone(pg.items), rev: now() }, pg.orient === 'land' ? { orient: 'land' } : {}));
  if (pg.strokes.length) for (const [id, part] of Object.entries(chunkDocs(DEV, clone(pg.strokes)))) await S.store.set('pages/' + pid + '/layers/' + id, { strokes: part, rev: now(), dev: DEV });
}
async function tplOrder(pages) { await S.store.update('notebooks/' + S.nid, { pages, updatedAt: now() }); S.nb = Object.assign({}, S.nb, { pages }); }
/* the page open now takes a look (the template, or the empty page again) */
function tplWear(pg, strokes) {
  S.page = { nb: S.page.nb || S.nid, paper: pg.paper, orient: pg.orient, items: clone(pg.items) };
  S.mine = clone(strokes || []); clearSel(); applyOrient(S.page); drawBg(); drawInk(); renderItems(); renderPaperChips(); saveMine(); savePage(); if (typeof refreshCurThumb === 'function') refreshCurThumb();
}
async function tplPut(list, here) {
  if (TPL.busy || !S.nb || !list.length) return false;
  here = !!here && tplEmpty();
  const more = list.length - (here ? 1 : 0);
  if (more && !planPageOk(null, more)) return false;
  TPL.busy = true;
  try {
    saveMine.flush(); savePage.flush();
    const pgs = list.map(tplFresh), pids = pgs.slice(here ? 1 : 0).map(() => 'p' + uid()), rest = here ? pgs.slice(1) : pgs, from = S.pid;
    for (let i = 0; i < pids.length; i++) await tplWrite(pids[i], rest[i]);
    if (pids.length) { const pages = ((S.nb && S.nb.pages) || []).slice(), at = pages.indexOf(from); pages.splice(at < 0 ? pages.length : at + 1, 0, ...pids); await tplOrder(pages); }
    const op = { t: 'tpl', from, pids, rest };
    if (here) { op.was = { paper: S.page.paper || 'grid', orient: S.page.orient, items: [] }; op.now = pgs[0]; tplWear(op.now, op.now.strokes); } else openPage(pids[0]);
    pushUndo(op); renderPageList(); renderTitle(); if (pids.length) tpOrderSent();
    if (typeof uz === 'function') uz('page');
    return true;
  } catch (e) { onStoreError(e); return false; } finally { TPL.busy = false; }
}
/* one step back takes the new pages out again (or gives the empty page back); one step forward puts them in */
async function tplUndo(op, dir) {
  if (TPL.busy) return; TPL.busy = true;
  try {
    if (op.now) tplWear(dir < 0 ? op.was : op.now, dir < 0 ? [] : op.now.strokes);
    if (op.pids.length) {
      const all = (S.nb.pages || []).slice();
      if (dir < 0) {
        for (let i = 0; i < op.pids.length; i++) { /* written on from another device meanwhile: the pages stay */
          const had = new Set(op.rest[i].strokes.map((s) => s.id)), ls = op.pids[i] === S.pid ? [{ strokes: allStrokes().map((r) => r.s) }] : await S.store.list('pages/' + op.pids[i] + '/layers').catch(() => []);
          if (ls.some((l) => (l.strokes || []).some((s) => !had.has(s.id)))) { toast('มีลายมือในหน้าใหม่แล้ว ลบหน้าได้ที่ลิ้นชักหน้า', 3000); S.redo = []; updUndo(); return; }
        }
        await tplOrder(all.filter((p) => !op.pids.includes(p)));
        if (!op.now) openPage(S.nb.pages.includes(op.from) ? op.from : S.nb.pages[0]);
        for (const pid of op.pids) { const ls = await S.store.list('pages/' + pid + '/layers').catch(() => []); for (const l of ls) Promise.resolve(S.store.del('pages/' + pid + '/layers/' + l.id)).catch(() => {}); Promise.resolve(S.store.del('pages/' + pid)).catch(() => {}); }
      } else {
        for (let i = 0; i < op.pids.length; i++) await tplWrite(op.pids[i], op.rest[i]);
        const at = all.indexOf(op.from); all.splice(at < 0 ? all.length : at + 1, 0, ...op.pids); await tplOrder(all);
        if (!op.now) openPage(op.pids[0]);
      }
      if (!op.now) { op.pid = S.pid; S.undo = dir < 0 ? [] : [op]; S.redo = dir < 0 ? [op] : []; updUndo(); } /* opening a page starts its list of steps afresh */
      renderPageList(); renderTitle(); tpOrderSent();
    }
  } catch (e) { onStoreError(e); } finally { TPL.busy = false; }
}
/* the lines and printed words out of this page; the writing stays */
function tplOff() {
  const before = clone((S.page && S.page.items) || []), left = before.filter((it) => !it.tp); if (left.length === before.length) return;
  setItems(left, before); tplClose(); toast('เอาแม่แบบออกแล้ว ลายมืออยู่ครบ กดเลิกทำเพื่อให้กลับมา', 3000);
}

/* ----- a person's own templates ----- */
async function tplOwnLoad() {
  let l = []; try { l = await S.store.list('settings'); } catch (e) { l = []; }
  TPL.own = (l || []).filter((d) => d && /^tpl-/.test(d.id || '') && Array.isArray(d.items)).sort((a, b) => (b.at || 0) - (a.at || 0));
  return TPL.own;
}
async function tplOwnSave(name, ink) {
  const items = clone((S.page.items || []).filter((it) => !it.teacher && it.by !== 'teacher')); for (const it of items) delete it.qy;
  const strokes = ink ? allStrokes().filter((r) => r.layer !== 'teacher').map((r) => { const s = clone(r.s); delete s.ck; return s; }) : [];
  const d = { name: String(name || '').trim().slice(0, 60) || 'แม่แบบของฉัน', at: now(), paper: S.page.paper || 'grid', items };
  if (S.page.orient === 'land') d.orient = 'land'; if (strokes.length) d.strokes = strokes;
  if (JSON.stringify(d).length > TPL_MAX) { tplSay(strokes.length ? 'หน้านี้มีลายมือมากเกินกว่าจะเก็บเป็นแม่แบบ ลองเก็บแบบไม่เอาลายมือ' : 'หน้านี้มีของมากเกินกว่าจะเก็บเป็นแม่แบบ'); return null; }
  const id = 'tpl-' + uid(); await S.store.set('settings/' + id, d); return id;
}

/* ----- the sheet ----- */
function tplStyle() {
  if ($('#tplStyle')) return;
  const s = document.createElement('style'); s.id = 'tplStyle';
  s.textContent = '#tplSheet .panel { width: min(980px, 100%); gap: 0; }\n#tplSheet .tplhd { display: flex; justify-content: space-between; align-items: center; gap: 10px; }\n#tplSheet .btn, #tplSheet .seg button, #tplSheet input[type="text"] { min-height: 44px; }\n'
    + '#tplSheet .tplbar { display: flex; flex-wrap: wrap; gap: 10px 14px; margin: 10px 0 2px; }\n#tplSheet .tplbar .seg { flex: 0 1 auto; }\n#tplSheet .seg button:disabled { opacity: 0.45; }\n'
    + '#tplSheet h3 { margin: 22px 0 10px; font-size: 15px; font-weight: 600; color: var(--fg); }\n#tplSheet .tplgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); gap: 20px 18px; }\n'
    + '@media (min-width: 900px) { #tplList { display: grid; grid-template-columns: 1fr 1fr; column-gap: 18px; } #tplList .tplgrp { min-width: 0; } #tplList .tplgrp.four { grid-column: 1 / -1; } #tplList .four .tplgrid, #tplOwn { grid-template-columns: repeat(4, minmax(0, 1fr)); } #tplList .tplgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }\n'
    + '#tplSheet .tplcard { min-width: 0; display: flex; flex-direction: column; }\n#tplSheet .tplgo { border: 0; background: none; padding: 0; margin: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; display: block; width: 100%; border-radius: 6px; }\n'
    + '#tplSheet .tplpic { position: relative; margin: 0 8px 8px 1px; }\n#tplSheet .tplleaf { position: relative; overflow: hidden; border-radius: 4px; box-shadow: 0 0 0 1px rgba(20,26,34,0.12), 0 2px 7px rgba(20,26,34,0.12); z-index: 2; }\n'
    + '#tplSheet .tplback { position: absolute; inset: 0; border-radius: 4px; box-shadow: 0 0 0 1px rgba(20,26,34,0.14); }\n#tplSheet .tplin { position: absolute; left: 0; top: 0; transform-origin: 0 0; pointer-events: none; }\n#tplSheet .tplin > canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }\n#tplSheet .tplin.dk .item:not(.hand) { color: #EEF1F5; }\n'
    + '#tplSheet .tplgo:hover .tplleaf, #tplSheet .tplgo:focus-visible .tplleaf { box-shadow: 0 0 0 2px var(--accent), 0 4px 14px rgba(20,26,34,0.18); }\n#tplSheet .tplgo:focus-visible { outline: none; }\n#tplSheet .tplgo:active .tplleaf { transform: scale(0.985); }\n'
    + '#tplSheet .tplnm { display: block; font-size: 16px; font-weight: 600; line-height: 1.5; }\n#tplSheet .tplwh { display: block; font-size: 13px; line-height: 1.55; color: var(--muted); }\n#tplSheet .nw { white-space: nowrap; }\n'
    + '#tplSheet .tplown { display: flex; gap: 6px; margin-top: 4px; }\n#tplSheet .tplown .btn { flex: 1; padding: 0 8px; font-size: 14px; }\n#tplSheet .tplsave { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }\n#tplSheet .tplsave input[type="text"], #tplSheet .tplcard > input { flex: 1 1 220px; border: 1px solid var(--line); border-radius: 10px; padding: 0 12px; font: inherit; font-size: 16px; background: var(--surface); color: var(--fg); min-width: 0; min-height: 44px; box-sizing: border-box; }\n'
    + '#tplSheet label.tplchk { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-size: 15px; }\n#tplSheet label.tplchk input { width: 22px; height: 22px; }\n#tplSheet .note { margin: 0; }\n#tplSheet .tplsay:empty { display: none; }\n#tplSheet .tplsay { margin-top: 8px; }\n'
    + '@media (max-width: 600px) { #tplSheet .tplgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 10px; } #tplSheet .tplbar .seg { flex: 1 1 100%; } #tplSheet .tplown { flex-direction: column; } }';
  document.head.appendChild(s);
}
/* Thai text that breaks only at its spaces */
const tplPh = (t) => UI_LANG !== 'th' ? esc(t) : esc(t).split(' ').map((w) => '<span class="nw">' + w + '</span>').join(' ');
function tplSay(t) { const e = $('#tplSay'); if (e) e.innerHTML = t ? tplPh(t) : ''; }
/* the page itself, made small: the same boxes and lines that will be on the paper */
function tplPic(pages) {
  const pg = pages[0], [w, h] = pageDims(pg), bg = curBg(), box = document.createElement('div'); box.className = 'tplpic';
  for (let i = Math.min(2, pages.length - 1); i > 0; i--) { const b = document.createElement('div'); b.className = 'tplback'; b.style.cssText = 'transform:translate(' + i * 4 + 'px,' + i * 4 + 'px);z-index:' + (2 - i) + ';background:' + bgHex(bg); box.appendChild(b); }
  const leaf = document.createElement('div'); leaf.className = 'tplleaf'; leaf.style.aspectRatio = w + ' / ' + h; leaf.style.background = bgHex(bg);
  const inn = document.createElement('div'); inn.className = 'tplin' + (darkBg(bg) || pg.paper === 'board' ? ' dk' : ''); inn.style.width = w + 'px'; inn.style.height = h + 'px'; inn.dataset.w = w;
  if ((pg.paper || 'grid') !== 'blank') { const cv = document.createElement('canvas'), k = 0.5; cv.width = w * k; cv.height = h * k; const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); const keep = [W, H]; W = w; H = h; try { paper(c, pg.paper || 'grid'); } catch (e) { /* plain */ } [W, H] = keep; inn.appendChild(cv); }
  const put = (it) => { try { inn.appendChild(buildItemEl(it, true)); } catch (e) { /* left out */ } }, its = pg.items || [];
  its.filter(isUnderItem).forEach(put);
  if ((pg.strokes || []).length) { const cv = document.createElement('canvas'), k = 0.5; cv.width = w * k; cv.height = h * k; const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); drawInto(c, pg.strokes.map((s) => ({ s })), null); inn.appendChild(cv); }
  its.filter((it) => !isUnderItem(it)).forEach(put);
  if (its.some((it) => /\$/.test(it.md || ''))) typeset(inn);
  leaf.appendChild(inn); box.appendChild(leaf); return box;
}
function tplFit() { const l = document.querySelectorAll('#tplSheet .tplleaf'), ws = [...l].map((x) => x.clientWidth); l.forEach((x, i) => { const q = x.firstElementChild; if (ws[i]) q.style.transform = 'scale(' + ws[i] / +q.dataset.w + ')'; }); }
function tplCard(id, name, what, pages) {
  const d = document.createElement('div'); d.className = 'tplcard'; const b = document.createElement('button'); b.type = 'button'; b.className = 'tplgo'; b.dataset.t = id;
  b.setAttribute('aria-label', name + (pages.length > 1 ? ' ' + pages.length + '\u00a0หน้า' : ''));
  b.appendChild(tplPic(pages)); b.insertAdjacentHTML('beforeend', '<b class="tplnm"></b>' + (what || pages.length > 1 ? '<small class="tplwh">' + tplPh((what || '') + (pages.length > 1 ? ' รวม\u00a0' + pages.length + '\u00a0หน้า' : '')) + '</small>' : ''));
  b.querySelector('.tplnm').textContent = name;
  b.onclick = () => tplTake(pages, name);
  d.appendChild(b); return d;
}
async function tplTake(pages, name) {
  const here = TPL.here && tplEmpty(), n = pages.length; if (!(await tplPut(pages, here))) return;
  tplClose(); toast('วาง' + name + 'แล้ว' + (n > 1 ? ' ' + n + '\u00a0หน้า' : '') + ' เขียนได้เลย', 2400);
}
function tplClose() { const sh = $('#tplSheet'); if (sh) sh.hidden = true; }
function tplSheet() {
  let sh = $('#tplSheet'); if (sh) return sh;
  tplStyle(); sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'tplSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel" role="dialog" aria-label="แม่แบบหน้า"><div class="tplhd"><h2>แม่แบบหน้า</h2><button class="btn" id="bTplX" type="button">ปิด</button></div>'
    + '<div class="tplbar"><div class="seg" id="tplAt" role="group" aria-label="วางที่ไหน"><button type="button" data-v="new">หน้าใหม่ต่อจากหน้านี้</button><button type="button" data-v="here">บนหน้านี้</button></div>'
    + '<div class="seg" id="tplOr" role="group" aria-label="แนวกระดาษ"><button type="button" data-v="port">แนวตั้ง</button><button type="button" data-v="land">แนวนอน</button></div><div class="seg" id="tplLang" role="group" aria-label="ภาษาในแบบฟอร์ม"><button type="button" data-v="th" data-notr="1">ไทย</button><button type="button" data-v="en" data-notr="1">English</button></div><button class="btn" id="bTplOff" type="button" hidden>เอาแม่แบบออกจากหน้านี้</button></div>'
    + '<div id="tplList"></div><h3>แม่แบบของฉัน</h3><div class="tplsave" id="tplSave"><input type="text" id="tplName" maxlength="60" placeholder="ตั้งชื่อแม่แบบ" aria-label="ชื่อแม่แบบใหม่" autocomplete="off"><button class="btn" id="bTplSave" type="button">เก็บหน้านี้เป็นแม่แบบ</button><label class="tplchk" id="tplInkRow"><input type="checkbox" id="tplInk"><span>เก็บลายมือไปด้วย</span></label></div><div class="note tplsay" id="tplSay" role="status"></div><div class="tplgrid" id="tplOwn" style="margin-top:14px"></div></div>';
  document.body.appendChild(sh);
  sh.addEventListener('click', (e) => { if (e.target === sh) tplClose(); });
  $('#bTplX').onclick = tplClose; $('#bTplOff').onclick = tplOff;
  $('#tplAt').onclick = (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; TPL.here = b.dataset.v === 'here'; tplBar(); };
  $('#tplOr').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; TPL.or = b.dataset.v; tplBar(); tplDraw(); };
  $('#tplLang').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; TPL.lang = b.dataset.v; store_ls.set('tp-tpl-lang', TPL.lang); tplBar(); tplDraw(); };
  $('#bTplSave').onclick = async () => { const b = $('#bTplSave'); if (b.disabled) return; b.disabled = true; tplSay(''); try { const id = await tplOwnSave($('#tplName').value, $('#tplInk').checked); if (id) { $('#tplName').value = ''; $('#tplInk').checked = false; await tplOwnLoad(); tplOwnDraw(); tplSay('เก็บเป็นแม่แบบแล้ว ใช้ได้ในทุกสมุดของคุณ'); } } catch (e) { onStoreError(e); } finally { tplBar(); } };
  window.addEventListener('resize', () => { if (!sh.hidden) tplFit(); });
  return sh;
}
const tplLand = () => TPL.or === 'land';
function tplBar() {
  const e = tplEmpty(), here = TPL.here && e, full = !!(S.page && (S.page.items || []).length) || !!allStrokes().length, press = (q, v) => document.querySelectorAll(q + ' button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v ? 'true' : 'false'));
  press('#tplAt', here ? 'here' : 'new'); press('#tplOr', TPL.or); press('#tplLang', TPL.lang); const h = $('#tplAt [data-v="here"]'); h.disabled = !e; h.title = e ? '' : 'วางบนหน้านี้ได้เมื่อหน้ายังว่าง';
  $('#bTplOff').hidden = !(tplMine() && S.page && (S.page.items || []).some((it) => it.tp && it.lock));
  $('#tplSave').hidden = !(tplMine() && full); $('#bTplSave').disabled = false; $('#tplInkRow').hidden = !allStrokes().some((r) => r.layer !== 'teacher');
}
function tplDraw() {
  const box = $('#tplList'); box.innerHTML = '';
  const stu = isStudentSide();
  for (const [k, n] of TPL_GROUP) {
    const list = TPL_LIST.filter((q) => q[3] === k && !(stu && q[4])); if (!list.length) continue;
    const h = document.createElement('h3'); h.textContent = n; const g = document.createElement('div'); g.className = 'tplgrid';
    for (const q of list) g.appendChild(tplCard(q[0], q[1], q[2], tplPages(q[0], tplLand())));
    const q = document.createElement('section'); q.className = 'tplgrp' + (list.length > 2 ? ' four' : ''); q.append(h, g); box.appendChild(q);
  }
  tplFit();
}
function tplOwnDraw() {
  const box = $('#tplOwn'); box.innerHTML = '';
  if (!TPL.own.length) { box.innerHTML = ''; if (!$('#tplSay').textContent) tplSay($('#tplSave').hidden ? 'จัดหน้าที่ใช้บ่อยไว้หนึ่งหน้า แล้วเปิดแผ่นนี้จากหน้านั้น เพื่อเก็บเป็นแม่แบบ' : 'ยังไม่มีแม่แบบของคุณ เก็บหน้าที่จัดไว้แล้ว มาใช้ซ้ำได้ทุกสมุด'); return; }
  for (const d of TPL.own) {
    const c = tplCard(d.id, d.name || 'แม่แบบของฉัน', '', [d]), r = document.createElement('div'); r.className = 'tplown';
    const mk = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = t; b.onclick = () => f(b); r.appendChild(b); return b; };
    mk('เปลี่ยนชื่อ', (b) => {
      let i = c.querySelector(':scope > input');
      if (!i) { i = document.createElement('input'); i.type = 'text'; i.maxLength = 60; i.value = d.name || ''; i.setAttribute('aria-label', 'ชื่อใหม่'); c.insertBefore(i, r); b.textContent = 'บันทึกชื่อ'; i.onkeydown = (e) => { if (e.key === 'Enter') b.click(); }; i.focus(); return; }
      const v = i.value.trim().slice(0, 60), q = clone(d); if (!v || v === d.name) { tplOwnDraw(); return; }
      delete q.id; q.name = v; Promise.resolve(S.store.set('settings/' + d.id, q)).then(tplOwnLoad).then(tplOwnDraw).catch(onStoreError);
    });
    mk('ลบ', (b) => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'แตะอีกครั้งเพื่อลบ'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'ลบ'; } }, 4000); return; }
      Promise.resolve(S.store.del('settings/' + d.id)).then(tplOwnLoad).then(() => { tplSay('ลบแม่แบบแล้ว หน้าที่เคยวางไว้ยังอยู่'); tplOwnDraw(); }).catch(onStoreError);
    });
    c.appendChild(r); box.appendChild(c);
  }
  tplFit();
}
async function tplOpen() {
  if (!S.nb || !S.page || S.present || S.show) return;
  const sh = tplSheet(); closeSheets(); TPL.or = S.page.orient === 'land' ? 'land' : 'port'; TPL.here = false; { const l = store_ls.get('tp-tpl-lang'); TPL.lang = l === 'en' || l === 'th' ? l : UI_LANG === 'th' ? 'th' : 'en'; } tplSay(''); $('#tplInk').checked = false; $('#tplName').value = '';
  sh.hidden = false; sh.firstElementChild.scrollTop = 0; tplBar(); tplDraw();
  await tplOwnLoad(); if (!sh.hidden) tplOwnDraw();
}

