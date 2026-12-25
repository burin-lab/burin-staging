/* BURIN part: sample (loaded when first used) */
/* ---------- the sample notebook of the first open (step 5, 3 Dec 2026) ----------
   On the first open of the app on a device with no notebook at all (teacher side, not the audience screen or the room
   screen), the notebook the app used to make empty (สมุดเล่มแรก) is this one instead, so it counts the same against a
   plan: four short pages that show in a minute what the app does without any AI or account:
     1. welcome: write anywhere, scrub to erase, where the next page is
     2. a typed equation drawn as a graph with a slider, and a quadratic to solve with its worked steps
     3. a model that moves (projectile) and a cat in 3D that walks on the paper and answers a tap
     4. teaching: live room, homework, PDF, the AI, and how to start a notebook of one's own
   Everything is ordinary boxes of the app (text, graph, scene), so they can be written on, moved or deleted, and the
   whole notebook can go to the bin. A part that is turned off or cannot load (scene, animals) is left out and its words
   say less. The notebook has the new field sample: 1, so "เปิดสมุดตัวอย่าง" in the settings finds it again.
   Switch: "sample" in flags.json (off: the empty notebook as before) */
const SM_W = 1000;
/* Thai lines break only at the spaces written here: inside a phrase (up to 22 letters in a narrow box, 44 in a wide
   one, so a phrase always fits a line) the words are joined with U+2060 (no break), so รูปถ่าย or ทุกหน้า never
   split. Markdown and math pieces are left as they are */
function smGlue(t, max) {
  if (typeof Intl === 'undefined' || !Intl.Segmenter) return t;
  const sg = new Intl.Segmenter('th', { granularity: 'word' });
  return String(t).split(' ').map((w) => (w.length > (max || 22) || /[*#$\\]/.test(w) || !/[\u0E00-\u0E7F]/.test(w) ? w : Array.from(sg.segment(w), (x) => x.segment).join('\u2060'))).join(' ');
}
function smText(md, x, y, w, fs, extra) { return Object.assign({ id: 'i' + uid(), by: DEV, md: smGlue(md, (w || 860) >= 600 ? 44 : 22), x, y, w: w || 860, fs: fs || 24 }, extra || {}); }
async function smParts() {
  const got = { scene: null, cat: null };
  try {
    await need('scene');
    const t = (SCENE_TPL && SCENE_TPL.phys || []).find((x) => x[0] === 'โพรเจกไทล์');
    if (t) got.scene = scClean(clone(t[2]));
    try { await need('animals'); const a = anSpec('cat'); if (a && (typeof planAnimalOk !== 'function' || planAnimalOk('cat'))) got.cat = scClean(a); } catch (e) { got.cat = null; }
  } catch (e) { got.scene = null; }
  return got;
}
function smPages(got) {
  const H1 = 44, T = 30, S2 = 26;
  const p1 = [
    smText('## ยินดีต้อนรับสู่ BURIN', 70, 70, 860, H1),
    smText('สมุดเล่มนี้ พาลองใช้ภายในหนึ่งนาที เขียนทับ ย้าย หรือลบอะไรก็ได้ ลบทั้งเล่มได้เมื่อไม่ใช้แล้ว', 70, 170, 860, T),
    smText('**1.** เขียนด้วยปากกาหรือนิ้วตรงไหนก็ได้ในหน้า', 70, 330, 860, T),
    smText('**2.** ถูไปมาบนสิ่งที่เขียนสี่ห้ารอบ เส้นนั้นจะหายไปเหมือนใช้ยางลบ', 70, 410, 860, T),
    smText('**3.** เลื่อนลงไปหน้าถัดไป หรือแตะเลขหน้าที่มุมล่างซ้าย เพื่อดูทุกหน้า', 70, 490, 860, T),
    smText('ลองเขียนชื่อของคุณตรงนี้', 70, 680, 860, S2, { ink: '#8A93A3' })
  ];
  const p2 = [
    smText('## พิมพ์สมการ ได้กราฟทันที', 70, 70, 860, H1),
    smText('เลื่อนแถบ a ใต้กราฟ แล้วดูพาราโบลาเปลี่ยนรูป แอปคำนวณเองในเครื่อง ไม่ต้องใช้ AI หรืออินเทอร์เน็ต', 70, 165, 860, S2),
    smText('$y = a x^2 - 4$', 70, 280, 400, T),
    { id: 'i' + uid(), by: DEV, type: 'graph', title: 'y = ax² − 4', xvar: 'x', exprs: ['a*x^2 - 4'], params: { a: { label: 'a', v: 1, min: -3, max: 3, step: 0.1 } }, order: ['a'], xl: 'x', yl: 'y', x0: -5, x1: 5, y0: null, y1: null, x: 70, y: 350, w: 560 },
    smText('ลองเอง: พิมพ์สมการในกล่องใหม่ เลือกกล่องนั้น แล้วแตะ สร้างรูป', 660, 370, 290, S2),
    smText('$x^2 - 5x + 6 = 0$', 70, 820, 500, T),
    smText('เลือกกล่องสมการข้างบน แล้วแตะ แก้สมการ ได้คำตอบ x\u00a0=\u00a02 และ x\u00a0=\u00a03 พร้อมวิธีทำทีละบรรทัด', 70, 890, 860, S2)
  ];
  const p3 = [smText('## ของในหน้าเคลื่อนที่ได้', 70, 70, 860, H1)];
  if (got.scene) {
    p3.push(smText('กด เล่น ที่แบบจำลอง เลื่อนแถบเปลี่ยนความเร็วต้น ดูลูกบอลกับแรงโน้มถ่วง', 70, 165, 860, S2));
    p3.push({ id: 'i' + uid(), by: DEV, type: 'scene', spec: got.scene, x: 70, y: 260, w: 600 });
  }
  if (got.cat) {
    p3.push(smText('แมวตัวนี้ เดินบนหน้ากระดาษเอง แตะตัวมัน แล้วดูว่าทำอะไร ลากเพื่อหมุนดูรอบตัว วาดเส้นให้มันเดินขึ้นได้', 70, got.scene ? 940 : 165, 860, S2));
    p3.push({ id: 'i' + uid(), by: DEV, type: 'scene', spec: got.cat, x: 330, y: got.scene ? 1060 : 300, w: 340 });
  }
  if (!got.scene && !got.cat) p3.push(smText('วาดรูปง่าย ๆ เช่น ลูกบอลหรือรถ เลือกรูปนั้น แล้วแตะ เคลื่อนที่ได้ รูปของคุณ จะเคลื่อนที่ตามหลักฟิสิกส์', 70, 165, 860, S2));
  const p4 = [
    smText('## สอนและแชร์', 70, 70, 860, H1),
    smText('**ห้องเรียนสด** ผู้เข้าร่วมสแกน QR แล้วเห็นสิ่งที่คุณเขียน ทันทีบนเครื่องของตัวเอง', 70, 180, 860, T),
    smText('**การบ้าน** มอบหมายจากหน้าในสมุด ผู้เรียนส่งด้วยลายมือหรือรูปถ่าย', 70, 300, 860, T),
    smText('**PDF และรูป** นำเข้าแล้วเขียนทับได้ทุกหน้า', 70, 420, 860, T),
    smText('**AI** อ่านลายมือ สร้างโจทย์ และตอบคำถามในหน้า เมื่อเชื่อมต่อ AI ในเมนู', 70, 500, 860, T),
    smText('พร้อมแล้ว เปิด เมนู แล้วแตะ สร้างสมุดเล่มใหม่ สมุดตัวอย่างเล่มนี้ลบได้เมื่อไม่ใช้แล้ว', 70, 640, 860, T)
  ];
  return [p1, p2, p3, p4];
}
/* makes the sample notebook and returns its id (or null when it could not be written) */
async function smMake() {
  const got = await smParts(), pages = smPages(got);
  const nid = await createNotebook('สมุดตัวอย่าง', 'mp');
  const nb = await S.store.get('notebooks/' + nid); if (!nb) return nid;
  const pids = [nb.pages[0]];
  for (let i = 1; i < pages.length; i++) pids.push('p' + uid());
  for (let i = 0; i < pages.length; i++) await S.store.set('pages/' + pids[i], { nb: nid, paper: 'grid', items: pages[i], rev: now() });
  await S.store.set('notebooks/' + nid, Object.assign({}, nb, { pages: pids, sample: 1 }));
  store_ls.set('tp-sample', '1');
  return nid;
}
/* the button in the settings: the sample notebook again, or a new one when it was deleted */
async function smOpen() {
  const have = (S.nbsAll || []).find((n) => n && n.sample && !n.from);
  if (have) { closeSheets(); openNotebook(have.id); return have.id; }
  if (typeof planNbOk === 'function' && !planNbOk()) return null;
  const FL = floatLine('กำลังทำสมุดตัวอย่าง');
  try { const nid = await smMake(); closeSheets(); openNotebook(nid); return nid; } catch (e) { onStoreError(e); return null; } finally { FL(); }
}

