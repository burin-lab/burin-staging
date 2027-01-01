/* BURIN part: openin (loaded when first used) */
/* Files opened in BURIN from another app (task 6.1 session 3, switch "openin"): Open in or Share in Google Drive,
   OneDrive, Dropbox, Files, Mail or LINE gives the installed app a copy of the file. The app keeps the copies until the
   page has taken them, and tells the page through BurinShell (the same on iPad and Android, task 6.2):
     BurinShell.files()      -> Promise of [{ id, name, type, size, url }] the files waiting; url is the copy on this
                                device, fetched like any file of the app (capacitor://localhost/_capacitor_file_/...)
     BurinShell.fileDone(id) -> the app removes its copy
     'burin-files' on window -> new files came while the page is open (the page asks files() again)
   Each file goes the way the app already has for it, with nothing new on the page and no AI:
     PDF     the PDF sheet (openPdfFile), new pages in this notebook or a notebook of its own
     picture into the open page (prepImage as in insertImage), several at once in a grid in one undo step
     .burin  a backup: into the account (export.js expLoad) or into this device (keep.js keepLoad), only adds
   Files that come while nothing can take them (signed out, the sign-in or consent sheet, a sheet of the PDF open, the
   teacher's page on a student's device) wait on the app and open as soon as they can. With no notebook open, pictures
   get a notebook of their own and a PDF only the new-notebook button.
   Task 1.4 (switch "sharein", sharein.js after this file): the other kinds, the place chosen in the share sheet, and a store
   on this device, so nothing that was sent is lost. BurinShell.files({ v: 2 }) is how the page says it knows them; an app
   asked without it keeps them for a page that does. */
const IN = { busy: false, again: false };
const IN_MAX = { pdf: 300e6, img: 60e6, burin: 800e6, vid: 20971520, aud: 20971520, txt: 5e6, csv: 5e6, link: 1e5, office: 60e6 };
const IN_AUTO = 40;
const IN_IMG = /^(jpe?g|png|gif|webp|heic|heif|bmp|tiff?)$/;

function inExt(n) { const m = /\.([A-Za-z0-9]{1,6})$/.exec(String(n || '')); return m ? m[1].toLowerCase() : ''; }
function inKind(f) {
  const t = String(f.type || '').toLowerCase(), e = inExt(f.name);
  if (e === 'burin' || t === 'application/x-burin') return 'burin';
  if (e === 'pdf' || t === 'application/pdf') return 'pdf';
  if (IN_IMG.test(e) || /^image\//.test(t)) return 'img';
  return typeof sriOn === 'function' && sriOn() ? sriKind(f) : null;
}
function inMB(n) { return n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(n / 1e6)) + ' MB'; }
function inName(f) { return String(f.name || 'ไฟล์').slice(0, 80); }
function inShown(id) { const e = document.getElementById(id); return !!(e && !e.hidden); }

/* can the page take files now: the notebooks are there and nothing is asked of the person first */
function inBlocked(kinds) {
  if (!S.store) return 'wait';
  if (CLOUD && CLOUD.state === 'signedout' && !(S.store && S.store.kind === 'local')) return 'signin';
  if (['startSheet', 'authSheet', 'pdSheet', 'pdAISheet', 'devSheet'].some(inShown)) return 'signin';
  if (inShown('pdfSheet')) return 'busy';
  if (document.body.classList.contains('nodesk')) return '';
  if (!S.nid || !S.pid || S.pageLoaded !== S.pid) return 'wait';
  if ((kinds.img || kinds.pdf) && /^T/.test(S.pid)) return 'teacher';
  return '';
}
async function inWait(kinds, n) {
  let told = false;
  for (;;) {
    const b = inBlocked(kinds); if (!b) return;
    if (!told && b !== 'wait' && b !== 'busy') {
      told = true;
      toast(b === 'teacher' ? 'ได้รับไฟล์ ' + n + ' ไฟล์แล้ว จะเปิดให้เมื่อกลับมาที่สมุดของตัวเอง' : 'ได้รับไฟล์ ' + n + ' ไฟล์แล้ว จะเปิดให้เมื่อเข้าระบบหรือเลือกที่เก็บสมุดเสร็จ', 5000);
    }
    await new Promise((r) => setTimeout(r, 800));
  }
}

async function inRun() {
  const sh = window.BurinShell; if (!sh || sh.audience || typeof sh.files !== 'function') return;
  if (IN.busy) { IN.again = true; return; }
  IN.busy = true;
  try {
    for (let round = 0; round < 20; round++) {
      IN.again = false;
      let list = []; try { list = await (sriOn() ? sh.files({ v: 2 }) : sh.files()); } catch (e) { list = []; }
      list = (Array.isArray(list) ? list : []).filter((f) => f && typeof f.id === 'string' && typeof f.url === 'string');
      if (!list.length) break;
      await inTake(sh, list);
      if (!IN.again) break;
    }
  } finally { IN.busy = false; }
}

async function inTake(sh, list) {
  const done = (f) => Promise.resolve().then(() => sh.fileDone(f.id)).catch(() => {});
  const bad = [], big = [], kinds = {};
  const ok = [];
  for (const f of list) {
    const k = inKind(f);
    if (!k) { bad.push(f); done(f); continue; }
    if (+f.size > IN_MAX[k]) { big.push([f, k]); done(f); continue; }
    kinds[k] = 1; ok.push([f, k]);
  }
  if (bad.length) toast((sriOn() ? 'BURIN รับข้อความ ลิงก์ รูป PDF วิดีโอ เสียง และตาราง CSV ' : 'BURIN เปิดได้เฉพาะ PDF รูป และไฟล์สำรอง .burin ') + (bad.length === 1 ? 'ไฟล์ ' + inName(bad[0]) + ' จึงเปิดไม่ได้' : 'จึงเปิดไม่ได้ ' + bad.length + ' ไฟล์'), 6000);
  if (big.length) {
    const [f, k] = big[0];
    await inPause(bad.length);
    toast('ไฟล์ ' + inName(f) + ' ใหญ่ ' + inMB(+f.size) + ' เกินที่เปิดจากแอปอื่นได้ (' + (k === 'pdf' ? 'PDF ไม่เกิน 300 MB แบ่งไฟล์ก่อน' : k === 'img' ? 'รูปไม่เกิน 60 MB' : k === 'vid' ? 'วิดีโอไม่เกิน 20 MB ตัดให้สั้นลงในแอปรูปภาพก่อน' : k !== 'burin' ? 'ไม่เกิน ' + inMB(IN_MAX[k]) : 'ไฟล์สำรองไม่เกิน 800 MB ใช้ปุ่มนำคืนหรือนำเข้าในเมนู แท็บ ตั้งค่า แทน') + ')', 7000);
  }
  if (!ok.length) return;
  if (sriOn()) { if (!S.store || inBlocked(kinds) === 'signin') await inWait(kinds, ok.length); await sriTake(sh, ok); return; }
  await inWait(kinds, ok.length);
  /* the copy on the device, as a file of the page; the app's copy goes as soon as the page has it */
  const files = [];
  const FL = floatLine(ok.length > 1 ? 'กำลังรับไฟล์ ' + ok.length + ' ไฟล์' : 'กำลังรับไฟล์');
  try {
    for (const [f, k] of ok) {
      try {
        const r = await fetch(f.url); if (!r.ok) throw new Error('http ' + r.status);
        const b = await r.blob();
        const type = k === 'pdf' ? 'application/pdf' : (f.type || b.type || (k === 'img' ? 'image/' + (inExt(f.name) || 'jpeg').replace('jpg', 'jpeg') : ''));
        files.push([new File([b], String(f.name || 'file'), { type }), k]);
      } catch (e) { toast('รับไฟล์ ' + inName(f) + ' ไม่ได้ ลองเปิดจากแอปเดิมอีกครั้ง', 5000); }
      done(f);
    }
  } finally { FL(); }
  await inPut(files);
}
/* files dropped on the app or pasted in it on a computer (task 2.3): the same ways, no copy to fetch */
async function inDrop(list, at) {
  const ok = [], bad = [], big = [];
  for (const f of list) { const k = inKind(f); if (!k) bad.push(f); else if (f.size > IN_MAX[k]) big.push(f); else ok.push([f, k]); }
  if (bad.length || big.length) toast(big.length ? 'ไฟล์ ' + inName(big[0]) + ' ใหญ่เกินไป' : sriOn() ? 'BURIN รับข้อความ ลิงก์ รูป PDF วิดีโอ เสียง และตาราง CSV' : 'BURIN เปิดได้เฉพาะ PDF รูป วิดีโอ และไฟล์สำรอง .burin', 5000);
  if (!ok.length) return;
  const kinds = {}; ok.forEach((x) => { kinds[x[1]] = 1; }); const why = inBlocked(kinds);
  if (why && why !== 'wait') { toast(why === 'teacher' ? 'หน้านี้เป็นของผู้นำเสนอ เปิดสมุดของตัวเองก่อนแล้ววางไฟล์อีกครั้ง' : 'ทำสิ่งที่เปิดอยู่ให้เสร็จก่อน แล้ววางไฟล์อีกครั้ง', 4500); return; }
  await inPut(ok, at);
}
/* true when all of them are on the page (or were left by the person's own choice) */
async function inPut(files, at, auto) {
  let all = true;
  for (const [f, k] of files) if (k === 'office') sriOffice(f); else if (SRI_NAME[k] && k !== 'img' && k !== 'pdf' && k !== 'burin' && !(await sriPlace(f, k, at))) all = false;
  const of = (k) => files.filter((x) => x[1] === k).map((x) => x[0]);
  const imgs = of('img'); if (imgs.length && !(await inPictures(imgs, at))) all = false;
  for (const f of of('burin')) { if (imgs.length) await inPause(1); if (!(await inBackup(f))) all = false; }
  const pdfs = of('pdf');
  for (let i = 0; i < pdfs.length; i++) {
    await inWait({ pdf: 1 }, pdfs.length - i);
    if (pdfs.length > 1) { toast('PDF ที่ ' + (i + 1) + ' จาก ' + pdfs.length + ' ' + inName(pdfs[i]), 2600); await inPause(1); }
    if (!(await inPdf(pdfs[i], auto))) all = false;
  }
  return all;
}
function inPause(n) { return n ? new Promise((r) => setTimeout(r, 1800)) : Promise.resolve(); }

/* a PDF: the sheet of the PDF as from the insert sheet; with no notebook open only a notebook of its own */
async function inPdf(f, auto) {
  const was = S.nid + '|' + ((S.nb && S.nb.pages) || []).length;
  await openPdfFile(f);
  const here = $('#pdfHere');
  if (!inShown('pdfSheet')) return false;
  if (here) here.hidden = !S.nid;
  /* the place was chosen already (the share sheet, the tray): the pages go in at once, a long book still asks which of them */
  if (auto && here && S.nid && PDFI.doc && PDFI.doc.numPages <= IN_AUTO) here.click();
  while (inShown('pdfSheet')) await new Promise((r) => setTimeout(r, 500));
  if (here) here.hidden = false;
  return S.nid + '|' + ((S.nb && S.nb.pages) || []).length !== was; /* closed without taking a page: it stays in the store */
}

/* no notebook open: one of its own, named after what came */
async function inBook(name) {
  try {
    const nid = await createNotebook(String(name || '').replace(/\.[A-Za-z0-9]{1,6}$/, '').slice(0, 60) || 'รูปจากแอปอื่น');
    openNotebook(nid);
  } catch (e) { onStoreError(e); return false; }
  for (let i = 0; i < 40 && !(S.pid && S.pageLoaded === S.pid); i++) await new Promise((r) => setTimeout(r, 150));
  if (S.pid && S.pageLoaded === S.pid) return true;
  toast('เปิดสมุดใหม่ไม่ทัน ลองเปิดรูปอีกครั้ง', 4000); return false;
}
/* pictures: into the open page, one undo step; a notebook of their own when none is open */
async function inPictures(files, at) {
  const A = await getAssets();
  if (!A) { toast('มุมมองนี้แทรกรูปไม่ได้', 4000); return false; }
  if (!S.nid && !(await inBook(files[0].name))) return false;
  const pid = S.pid;
  const FL = floatLine(files.length > 1 ? 'กำลังแทรกรูป ' + files.length + ' รูป' : 'กำลังแทรกรูป');
  const got = [];
  let queued = false, fail = 0; IN.fail = [];
  try {
    for (const f of files) {
      try {
        const p = await prepImage(f);
        const r = await A.upload(p.blob, { type: p.type });
        if (r.queued) queued = true;
        got.push({ id: r.id, ar: p.ar });
      } catch (e) { fail++; IN.fail.push(f); if (fail === 1) toast(assetErr(e), 4500); }
    }
  } finally { FL(); }
  if (!got.length || S.pid !== pid) { if (got.length) toast('เปลี่ยนหน้าระหว่างแทรก เปิดรูปอีกครั้งในหน้าที่ต้องการ', 4000); return false; }
  /* one picture as the insert sheet puts it; several side by side in rows, the whole set in view */
  const n = got.length, cols = n === 1 ? 1 : n <= 4 ? 2 : 3, gap = 24;
  const rows = []; for (let i = 0; i < n; i += cols) rows.push(got.slice(i, i + cols));
  const size = (w) => { const rh = rows.map((r) => Math.max.apply(null, r.map((g) => Math.round(w * g.ar)))); return { rh, tw: cols * w + (cols - 1) * gap, th: rh.reduce((a, b) => a + b, 0) + (rows.length - 1) * gap }; };
  let w = n === 1 ? 480 : cols === 2 ? 400 : 290;
  if (n > 1) { /* the whole set in the part of the page on the screen, so nothing lands out of sight */
    let vw = W, vh = H; try { const z = vp.getBoundingClientRect(), a = toLogical(z.left, z.top), c = toLogical(z.right, z.bottom); vw = Math.min(W, c[0] - a[0]); vh = Math.min(H, c[1] - a[1]); } catch (e) { /* the page size then */ }
    const s0 = size(w), k = Math.min(1, (vw * 0.9) / s0.tw, (vh * 0.6) / s0.th); w = Math.max(120, Math.floor(w * k));
  }
  const { rh, th } = size(w), tw = Math.min(W - 40, size(w).tw);
  let [x0, y0] = at ? [Math.round(at[0] - tw / 2), Math.round(Math.min(at[1] - 20, H - th - 20))] : viewSpot(tw, Math.min(th, H - 40));
  x0 = Math.max(20, Math.min(x0, W - 20 - tw)); y0 = Math.max(20, y0);
  const before = clone((S.page && S.page.items) || []), items = before.slice();
  let y = y0;
  rows.forEach((r, ri) => {
    r.forEach((g, ci) => items.push({ id: 'i' + uid(), by: DEV, type: 'img', asset: g.id, x: x0 + ci * (w + gap), y, w, ar: Math.round(g.ar * 1000) / 1000 }));
    y += rh[ri] + gap;
  });
  setItems(items, before);
  toast((n === 1 ? 'แทรกรูปแล้ว' : 'แทรกรูปแล้ว ' + n + ' รูป') + (fail ? ' (แทรกไม่ได้ ' + fail + ' รูป)' : '') + (queued ? ' ยังส่งขึ้นคลาวด์ไม่ได้ เครื่องอื่นจะเห็นเมื่อส่งสำเร็จ' : ' ใช้บ่วงเลือกเพื่อย้าย ขยาย หรือย่อ'), queued ? 6000 : 3500);
  return !fail;
}

/* a backup: what is not in the account or on this device yet is added, nothing is replaced or removed */
async function inBackup(f) {
  const say = (t, k) => { toast(t, k ? 8000 : 120000); };
  const cloud = !!(S.store && S.store.kind === 'cloud');
  try {
    if (cloud) { await need('export'); if (typeof expLoad === 'function') return !!(await expLoad(f, say)); }
    else if (S.store && S.store.kind === 'local') { await need('keep'); if (typeof keepLoad === 'function') return !!(await keepLoad(f, say)); }
    else toast('มุมมองนี้นำคืนไฟล์สำรองไม่ได้', 4000);
  } catch (e) { toast('เปิดไฟล์สำรองไม่ได้ ส่วนนี้ปิดใช้ชั่วคราวหรือยังโหลดไม่ได้ ลองอีกครั้ง', 5000); }
  return false;
}

/* Taking from and giving to other apps (task 1.4, switch "sharein"; joined after openin.js in the part "openin").
   What comes in:
     the share button of any app (BurinShare on the iPad, ShareActivity on Android): words, links, pictures, PDF, video,
       sound, tables, Office files. The person chose the place there; it comes with the file as "to":
         p:<notebook>/<page>  that page      n:<notebook>/<page>  a new page after it
         b:<notebook>         where that notebook was open last     later  kept, nothing placed
         paste                the place that was pressed (the paste button of iOS, or Android's clipboard)
     pressing and holding an empty place of the page: paste. Dropping from the app beside this one.
   Nothing is lost: each thing is written into this device's own store (IndexedDB "burin-tray", kept per account, never
   uploaded, not in a backup) before the installed app lets its copy go, and leaves the store only when it is on the page.
   What could not be placed, or was kept for later, is listed on top of the insert sheet.
   While others look on (a live class, a second screen, a shared screen) nothing goes on the page until the presenter says
   so. The audience screen takes nothing. A link is never opened or fetched by the app: it becomes a card, opened by a tap.
   What goes out: the selection as a picture and as words on the system's clipboard, to the share sheet, or dragged. */
const SRI = { db: null, tray: [], at: null, pop: null, pic: null, boot: 0, own: null, clipN: 0, outAt: 0, drag: 0, busy: 0, sig: '' };
const sriOn = () => { try { return flagOn('sharein'); } catch (e) { return false; } };
const SRI_ROWS = 24, SRI_PARTS = 8, SRI_COLS = 12, SRI_PAGES = 12;

/* ---- what a thing is ---- */
function sriKind(f) {
  const t = String(f.type || '').toLowerCase().split(';')[0].trim(), e = inExt(f.name);
  if (t === 'application/x-burin-link') return 'link';
  if (/^video\//.test(t) || /^(mp4|m4v|mov|webm|avi|mkv|3gp)$/.test(e)) return 'vid';
  if (/^audio\//.test(t) || /^(m4a|mp3|wav|aac|ogg|oga|flac|caf|amr)$/.test(e)) return 'aud';
  if (/^text\/(csv|comma-separated-values|tab-separated-values)$/.test(t) || /^(csv|tsv)$/.test(e)) return 'csv';
  if (/^(docx?|pptx?|xlsx?|rtf|odt|odp|ods|pages|numbers|key)$/.test(e) || /officedocument|msword|ms-excel|ms-powerpoint|opendocument|application\/rtf|text\/rtf/.test(t)) return 'office';
  if (t === 'text/plain' || /^(txt|md|log)$/.test(e)) return 'txt';
  return null;
}
const SRI_NAME = { img: 'รูป', pdf: 'PDF', burin: 'ไฟล์สำรอง', vid: 'วิดีโอ', aud: 'เสียง', csv: 'ตาราง', txt: 'ข้อความ', link: 'ลิงก์', office: 'ไฟล์ Office' };

/* ---- the store on this device ---- */
function sriDb() {
  if (SRI.db) return SRI.db;
  SRI.db = new Promise((res, rej) => {
    if (!window.indexedDB) { rej(new Error('no idb')); return; }
    const r = indexedDB.open('burin-tray', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('t')) r.result.createObjectStore('t', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
  });
  SRI.db.catch(() => { SRI.db = null; });
  return SRI.db;
}
async function sriTx(mode, fn) {
  const d = await sriDb();
  return new Promise((res, rej) => { const t = d.transaction('t', mode), q = fn(t.objectStore('t')); t.oncomplete = () => res(q && 'result' in q ? q.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort')); });
}
/* kept as bytes: Safari has lost Blobs kept in IndexedDB */
async function sriKeep(file, k, to, nid) {
  const r = { id: nid || 'q' + uid() + uid(), sc: tqScope(), k, name: String(file.name || ''), type: file.type || '', size: file.size, to: to || '', at: now(), seen: 0 };
  const buf = await file.arrayBuffer();
  await sriTx('readwrite', (s) => s.put(Object.assign({ buf }, r)));
  SRI.tray = SRI.tray.filter((x) => x.id !== r.id).concat([r]);
  return r;
}
async function sriFile(r) {
  const x = await sriTx('readonly', (s) => s.get(r.id));
  if (!x || !x.buf) return null; const f = new File([x.buf], x.name || 'file', { type: x.type || '' }); f.sri = r.id; return f; /* sri: which one it is, for shUsed */
}
async function sriDrop(id) { SRI.tray = SRI.tray.filter((x) => x.id !== id); try { await sriTx('readwrite', (s) => s.delete(id)); } catch (e) { /* gone at the next look */ } sriDot(); }
async function sriMark(ids, o) { for (const id of ids) try { const x = await sriTx('readonly', (s) => s.get(id)); if (x) await sriTx('readwrite', (s) => s.put(Object.assign(x, o))); } catch (e) { /* only the dot */ } SRI.tray.forEach((r) => { if (ids.includes(r.id)) Object.assign(r, o); }); sriDot(); }
/* what waits, of this account only */
async function sriLoad() {
  if (!S.store) return;
  const sc = tqScope(); let all = [];
  try { all = await sriTx('readonly', (s) => s.getAll()); } catch (e) { all = []; }
  SRI.tray = (all || []).filter((x) => x && x.sc === sc).map((x) => { const y = Object.assign({}, x); delete y.buf; return y; }).sort((a, b) => a.at - b.at);
  sriDot();
}

/* ---- things handed over by the installed app ---- */
/* is anyone else looking at this screen or at this page */
async function sriSeen() {
  if (PALH.mirror || (LIVE.role === 'teacher' && LIVE.ch) || S.watchers > 0 || SHD.count > 0 || SHD.share || (AUD.win && !AUD.win.closed)) return true;
  const sh = window.BurinShell;
  try { if (sh && typeof sh.captured === 'function') return !!(await sh.captured()); } catch (e) { /* cannot tell */ }
  return false;
}
/* list of [f, kind] as the app holds them: first into the store here, then the app's copy goes, then to the page */
async function sriTake(sh, list) {
  const done = (f) => Promise.resolve().then(() => sh.fileDone(f.id)).catch(() => {});
  const recs = [], loose = [];
  const FL = floatLine(list.length > 1 ? 'กำลังรับ ' + list.length + ' รายการ' : 'กำลังรับ');
  try {
    for (let [f, k] of list) {
      let file = null;
      try {
        let url = f.url, name = f.name;
        if (k === 'office') { /* the iPad can turn it into a PDF by itself (BurinOffice); else the person is told how */
          const p = typeof sh.officePdf === 'function' ? await sh.officePdf(f.id).catch(() => null) : null;
          if (!p || typeof p.url !== 'string') { done(f); sriOffice(f); await inPause(list.length > 1 ? 1 : 0); continue; }
          url = p.url; name = String(f.name || 'เอกสาร').replace(/\.[A-Za-z0-9]{1,6}$/, '') + '.pdf'; k = 'pdf';
        }
        const r = await fetch(url); if (!r.ok) throw new Error('http ' + r.status);
        const b = await r.blob();
        file = new File([b], String(name || 'file'), { type: k === 'pdf' ? 'application/pdf' : (f.type || b.type || (k === 'img' ? 'image/' + (inExt(name) || 'jpeg').replace('jpg', 'jpeg') : '')) });
      } catch (e) { toast('ไม่ได้รับ ' + inName(f) + ' ลองส่งจากแอปเดิมอีกครั้ง', 5000); done(f); continue; }
      /* the app's own id names the record, so the same thing taken twice (the app closed in between) stays one */
      try { recs.push(await sriKeep(file, k, f.to, 'a' + String(f.id).replace(/[^A-Za-z0-9]/g, ''))); done(f); }
      catch (e) { loose.push([file, k, f]); } /* no room in the store: the app keeps its copy until it is on the page */
    }
  } finally { FL(); }
  for (const [file, k, f] of loose) { if (await inPut([[file, k]])) done(f); }
  const mine = recs.filter((r) => r.to === 'paste'), now1 = shuArrived(recs.filter((r) => r.to !== 'paste')).filter((r) => r.to !== 'later');
  if (mine.length) { const at = SRI.at && SRI.at.pid === S.pid && now() - SRI.at.t < 90000 ? SRI.at.p : null; SRI.at = null; await sriLay(mine, at); }
  sriDot();
  if (!now1.length) return;
  if (await sriSeen()) { sriAsk(now1); return; }
  /* one place after another, in the order they came */
  const tos = [...new Set(now1.map((r) => r.to))];
  for (const to of tos) {
    const g = now1.filter((r) => r.to === to);
    if (!(await sriGo(to, g.every((r) => r.k === 'pdf')))) continue; /* stays in the insert sheet */
    await sriLay(g, null);
  }
}
/* others are looking: the presenter says when. No name is shown, the bar may be on the big screen too */
function sriAsk(recs) {
  const ids = recs.map((r) => r.id);
  const go = async () => { const left = SRI.tray.filter((r) => ids.includes(r.id)); if (left.length) await sriLay(left, null); };
  const t = 'มีของใหม่ส่งเข้ามา ยังไม่ขึ้นบนหน้า';
  if ($('#laBar') && $('#laBar').hidden) { laBar(t, 'วางบนหน้านี้', go); setTimeout(() => { if ($('#laMsg') && $('#laMsg').textContent === t) laBar(null); }, 20000); }
}
function sriOffice(f) {
  const e = inExt(f.name), app = /^doc|rtf|odt/.test(e) ? 'Word' : /^ppt|odp/.test(e) ? 'PowerPoint' : /^xls|ods/.test(e) ? 'Excel' : 'แอปเดิม';
  toast('เครื่องนี้แปลงไฟล์ ' + inName(f) + ' เป็นหน้ากระดาษเองไม่ได้ เปิดใน ' + app + ' แล้วส่งออกเป็น PDF จากนั้นแชร์ PDF มาที่ BURIN', 9000);
}
const sriReady = async (nid, pid) => { for (let i = 0; i < 60; i++) { if ((!nid || S.nid === nid) && S.pid && (!pid || S.pid === pid) && S.pageLoaded === S.pid) return true; await new Promise((r) => setTimeout(r, 130)); } return false; };
/* to the place chosen in the share sheet; true when the page to put things on is open */
async function sriGo(to, pdfOnly) {
  const m = /^([pnb]):([\w-]+)(?:\/([\w-]+))?$/.exec(String(to || '')); if (!m) return true;
  const nb = (S.nbs || []).find((n) => n.id === m[2]);
  if (!nb) { toast('ไม่พบสมุดที่เลือกไว้ จึงใช้หน้าที่เปิดอยู่', 3500); return true; }
  const want = m[3] && (nb.pages || []).includes(m[3]) ? m[3] : '';
  if (S.nid !== nb.id || (want && S.pid !== want)) openNotebook(nb.id, want || undefined);
  if (!(await sriReady(nb.id, want))) { toast('เปิดสมุดที่เลือกไม่ทัน ของอยู่ในแผ่นแทรก', 4000); return false; }
  if (m[1] === 'n' && !pdfOnly) { const pid = await addPage(); if (!pid || !(await sriReady(nb.id, pid))) return false; }
  return true;
}
/* records onto the open page (at: the place, on the page); each leaves the store when it is there */
async function sriLay(recs, at, sure) {
  const wait = {}; recs.forEach((r) => { wait[r.k === 'pdf' || r.k === 'burin' ? r.k : 'img'] = 1; });
  await inWait(wait, recs.length);
  SRI.busy++;
  let left = 0;
  try {
    const pics = recs.filter((r) => r.k === 'img'), rest = recs.filter((r) => r.k !== 'img');
    if (pics.length) { const got = []; for (const r of pics) { const f = await sriFile(r).catch(() => null); if (f) got.push([r, f]); else left++; } IN.fail = []; const ok = got.length && await inPictures(got.map((x) => x[1]), at); for (const [r, f] of got) if (ok || (IN.fail.length && !IN.fail.includes(f))) await sriDrop(r.id); else left++; }
    for (const r of rest) {
      const f = await sriFile(r).catch(() => null); if (!f) { left++; continue; }
      if (await inPut([[f, r.k]], at, sure || /^[pnb]:/.test(r.to))) await sriDrop(r.id); else left++;
    }
  } finally { SRI.busy--; }
  sriDot();
  return !left;
}

/* ---- each kind onto the page; true when it is there ---- */
async function sriPlace(f, k, at) {
  if (!S.nid) { if (!(await inBook(k === 'txt' || k === 'link' ? 'จากแอปอื่น' : f.name))) return false; }
  if (k === 'link') { let o = null; try { o = JSON.parse(await f.text()); } catch (e) { o = null; } return o ? sriLink(o.u, o.t, at) : false; }
  if (k === 'txt') return sriWords(await sriText(f), at);
  if (k === 'csv') return sriTable(sriRows(await sriText(f), inExt(f.name) === 'tsv' ? '\t' : ''), at, f);
  const n = ((S.page && S.page.items) || []).length;
  if (k === 'vid') { if (!at) { const q = freeSpot(560, 400); if (q) at = [q[0] + 280, q[1] + 20]; } await insertVideo(f); if (((S.page && S.page.items) || []).length <= n) return false; if (at) sriMove(at); return true; }
  if (k === 'aud') return sriSound(f, at);
  return false;
}
/* the box just added goes to the place that was pointed at */
function sriMove(at) {
  const L = S.page.items || [], it = L[L.length - 1]; if (!it) return;
  const h = (it.w || 300) * (it.ar || 0.3); it.x = Math.round(clamp(at[0] - it.w / 2, 10, W - it.w - 10)); it.y = Math.round(clamp(at[1] - 20, 10, Math.max(10, H - h - 10))); savePage(); renderItems();
  const u = S.undo[S.undo.length - 1]; if (u && u.t === 'items' && u.after) { const a = u.after.find((x) => x.id === it.id); if (a) { a.x = it.x; a.y = it.y; } }
}
/* words of a file: UTF-8, UTF-16 with its mark, or the old Thai code page Excel still writes */
async function sriText(f) {
  const b = await f.arrayBuffer(), u = new Uint8Array(b);
  let t = '';
  if (u[0] === 0xFF && u[1] === 0xFE) t = new TextDecoder('utf-16le').decode(b);
  else if (u[0] === 0xFE && u[1] === 0xFF) t = new TextDecoder('utf-16be').decode(b);
  else { try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-874').decode(b); } }
  return t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F]/g, '');
}
const sriUrl = (t) => { try { const u = new URL(String(t || '').trim()); return /^https?:$/.test(u.protocol) && u.host ? u.href : ''; } catch (e) { return ''; } };
async function sriWords(t, at) {
  t = String(t || '').replace(/[ \t]+$/gm, '').replace(/\n{4,}/g, '\n\n\n').trim();
  if (!t) return true; /* nothing in it */
  if (!/\s/.test(t) && sriUrl(t)) return sriLink(t, '', at);
  /* a link shared with its title on the line above or below (LINE, YouTube, Chrome on Android) */
  const ls = t.split('\n').map((x) => x.trim()).filter(Boolean), us = ls.filter((x) => !/\s/.test(x) && sriUrl(x));
  if (us.length === 1 && ls.length <= 3 && ls.filter((x) => x !== us[0]).join(' ').length <= 200) return sriLink(us[0], ls.filter((x) => x !== us[0]).join(' '), at);
  const one = /^(\S[^\n]{0,180}?)\s+(https?:\/\/\S+)$/.exec(t); if (one && sriUrl(one[2])) return sriLink(one[2], one[1], at);
  /* cells copied from a sheet */
  const tab = t.split('\n').filter((x) => x.trim()); if (tab.length > 1 && tab.every((x) => x.indexOf('\t') >= 0)) return sriTable(sriRows(t, '\t'), at, new File([t], 'ตารางที่คัดลอกมา.tsv', { type: 'text/tab-separated-values' }));
  const m = /https?:\/\/[^\s<>"']+/.exec(t), lk = m ? sriUrl(m[0]) : '';
  const long = Math.max.apply(null, t.split('\n').map((x) => x.length)), w = Math.round(clamp(long * 12 + 30, 160, 640));
  /* a long passage goes on over new pages, cut between paragraphs, else between words */
  const room = H - 170, parts = []; let cur = '';
  for (let p of t.split('\n')) {
    while (estTextH(p, w, 20) > room) { let c = Math.floor(p.length * room / estTextH(p, w, 20)); const sp = p.lastIndexOf(' ', c); if (sp > c * 0.5) c = sp; if (cur) { parts.push(cur); cur = ''; } parts.push(p.slice(0, c)); p = p.slice(c).trim(); }
    if (cur && estTextH(cur + '\n' + p, w, 20) > room) { parts.push(cur); cur = p; } else cur = cur ? cur + '\n' + p : p;
  }
  if (cur.trim()) parts.push(cur);
  if (parts.length > SRI_PAGES) {
    const rest = parts.slice(SRI_PAGES).join('\n');
    try { await sriKeep(new File([rest], 'ข้อความส่วนที่เหลือ.txt', { type: 'text/plain' }), 'txt', 'later'); parts.length = SRI_PAGES; toast('ข้อความยาวมาก วางให้ ' + SRI_PAGES + ' ส่วนแรก ที่เหลืออยู่ในแผ่นแทรก', 5000); } catch (e) { /* all of it then */ }
  }
  for (let i = 0; i < parts.length; i++) {
    const r = await placeText(parts[i], i ? null : at, w, 20); if (r === 'none') return false;
    if (r === 'newpage' && !(await sriReady(S.nid))) return i > 0;
    if (lk && r === 'here' && !i) { const L = S.page.items, it = L[L.length - 1]; if (it && it.md === parts[i]) { it.lk = lk; savePage(); } }
  }
  sriShow(); return true;
}
/* a link: a card with its title and where it leads. Nothing is fetched; a tap on it offers to open it */
const sriYt = (u) => /^https?:\/\/((www\.|m\.|music\.)?youtube\.com\/(watch|shorts|live|playlist|embed)|youtu\.be\/)/i.test(u);
async function sriLink(u, title, at) {
  u = sriUrl(u); if (!u) return false;
  const p = new URL(u); let path = p.pathname + p.search; try { path = decodeURI(path); } catch (e) { /* as it is */ }
  let where = p.host.replace(/^www\./, '') + (path === '/' ? '' : path); if (where.length > 58) where = where.slice(0, 56) + '…';
  const clean = (s) => String(s || '').replace(/[\n\r\t]+/g, ' ').replace(/[*$]/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 160);
  const name = clean(title) || (sriYt(u) ? 'วิดีโอจาก YouTube' : p.host.replace(/^www\./, ''));
  const md = '**' + name + '**\n' + clean(where), w = Math.round(clamp(Math.max(name.length * 11, where.length * 10) + 40, 240, 460)), h = estTextH(md, w, 18) + 10;
  const sp = freeSpot(w, h, at || null);
  if (!sp) { const pid = await addPage(); if (!pid || !(await sriReady(S.nid, pid))) return false; }
  const xy = sp || [60, 60];
  addItem({ type: 'text', x: xy[0], y: xy[1], w, md, fs: 18, fr: 1, lk: u });
  sriShow(); return true;
}
/* rows of a table in words: quotes, and the mark between cells found from the first lines */
function sriRows(t, d) {
  t = String(t || ''); if (!d) { const head = t.split('\n').slice(0, 5).join('\n'), n = (c) => head.split(c).length; d = [',', ';', '\t'].sort((a, b) => n(b) - n(a))[0]; }
  const rows = []; let row = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x === '"' && !c) q = true;
    else if (x === d) { row.push(c); c = ''; }
    else if (x === '\n') { row.push(c); rows.push(row); row = []; c = ''; }
    else c += x;
  }
  if (c || row.length) { row.push(c); rows.push(row); }
  return rows.map((r) => r.map((v) => v.replace(/\s+/g, ' ').trim())).filter((r) => r.some(Boolean));
}
async function sriTable(rows, at, file) {
  if (!rows.length) return true;
  let n = Math.max.apply(null, rows.map((r) => r.length)); const cut = n > SRI_COLS; n = Math.min(n, SRI_COLS);
  if (n < 2 && rows.length < 2) return sriWords(rows[0][0], at);
  const cell = (v) => String(v || '').replace(/\|/g, '\u2223').replace(/\$/g, '').slice(0, 80) || ' ';
  const line = (r) => '| ' + Array.from({ length: n }, (_, i) => cell(r[i])).join(' | ') + ' |', head = line(rows[0]) + '\n|' + ' --- |'.repeat(n);
  const body = rows.slice(1), most = SRI_ROWS * SRI_PARTS, w = Math.round(clamp(n * 118, 260, W - 60)), fs = n > 8 ? 14 : n > 5 ? 16 : 18;
  for (let i = 0; i === 0 || (i < body.length && i < most); i += SRI_ROWS) {
    const r = await placeText(head + body.slice(i, i + SRI_ROWS).map((x) => '\n' + line(x)).join(''), i ? null : at, w, fs);
    if (r === 'none') return i > 0; if (r === 'newpage' && !(await sriReady(S.nid))) return i > 0;
  }
  sriShow();
  if (body.length > most || cut) { /* all of it stays within reach */
    let kept = true; try { await sriKeep(file, 'csv', 'later'); } catch (e) { kept = false; }
    toast('ตารางใหญ่ วางให้ ' + Math.min(body.length, most) + ' แถวแรก' + (cut ? ' ' + SRI_COLS + ' คอลัมน์แรก' : '') + (kept ? ' ไฟล์เต็มอยู่ในแผ่นแทรก' : ''), 6000);
  }
  return true;
}
/* a sound: the video box plays it as it is, with its name under it */
async function sriSound(f, at) {
  const A = await getAssets(); if (!A) { toast('มุมมองนี้แทรกเสียงไม่ได้', 4000); return false; }
  const e = inExt(f.name), type = /^audio\/(x-m4a|m4a|mp4a-latm)$/.test(f.type) || e === 'm4a' ? 'audio/mp4' : /^audio\//.test(f.type) ? f.type : { mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg' }[e] || 'audio/mpeg';
  const v = document.createElement('audio'); if (!v.canPlayType(type)) { toast('เครื่องนี้เล่นไฟล์เสียง ' + inName(f) + ' ไม่ได้ ใช้ไฟล์ M4A หรือ MP3', 5000); return false; }
  const FL = floatLine('กำลังแทรกเสียง');
  try {
    const r = await A.upload(new Blob([f], { type }), { type }), w = 380, sp = (at && [clamp(at[0] - w / 2, 10, W - w - 10), clamp(at[1] - 20, 10, H - 130)]) || freeSpot(w, 120) || viewSpot(w, 120);
    addItem({ type: 'video', asset: r.id, x: Math.round(sp[0]), y: Math.round(sp[1]), w, ar: 0.2, credit: 'เสียง ' + String(f.name || '').replace(/\.[A-Za-z0-9]{1,6}$/, '').slice(0, 80) });
    sriShow(); return true;
  } catch (er) { toast(assetErr(er), 5000); return false; } finally { FL(); }
}
/* the box just added comes into view when it landed off the screen */
function sriShow() {
  const pid = S.pid; requestAnimationFrame(() => {
    if (S.pid !== pid || !S.page) return; const L = S.page.items || [], it = L[L.length - 1], el = it && itemElOf(it.id); if (!el) return;
    const a = el.getBoundingClientRect(), v = vp.getBoundingClientRect(); if (a.top < v.bottom - 40 && a.bottom > v.top + 90) return;
    glideStop(); S.ty += v.top + v.height * 0.35 - a.top; clampT(); applyT();
  });
}

/* ---- the tray: on top of the insert sheet, only while something is in it ---- */
function sriStyle() {
  if ($('#sriStyle')) return; const s = document.createElement('style'); s.id = 'sriStyle';
  s.textContent = '#sriTray{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr);gap:8px}#sriTray[hidden]{display:none}.srils{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;max-height:330px;overflow:auto;overscroll-behavior:contain}'
    + '.srirow{display:flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:14px;background:var(--surface);padding:4px}'
    + '.srirow .srigo{flex:1;min-width:0;min-height:52px;display:flex;align-items:center;gap:12px;border:0;background:none;color:inherit;font:inherit;text-align:left;padding:4px 8px;border-radius:10px;cursor:pointer}'
    + '.srirow .srigo:active{background:var(--accent-soft)}.srith{flex:none;width:44px;height:44px;border-radius:9px;background:var(--surface-2);display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;color:var(--muted);overflow:hidden;text-align:center;line-height:1.1}'
    + '.srith img{width:100%;height:100%;object-fit:cover}.sritx{min-width:0;display:block}.sritx b,.sritx small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sritx b{font-size:15px}.sritx small{font-size:12px;color:var(--muted)}'
    + '.srix{flex:none;width:44px;height:44px;border:0;border-radius:10px;background:none;color:var(--muted);cursor:pointer;font-size:13px}.srix.sure{width:auto;padding:0 10px;color:var(--danger,#B3372F);font-weight:700}'
    + '.sridot::after{content:"";position:absolute;right:5px;top:5px;width:8px;height:8px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 2px var(--surface);pointer-events:none}#bInsert.sridot{position:relative}'
    + '#sriPop{position:fixed;z-index:30;display:flex;align-items:center;gap:2px;padding:4px;border-radius:14px;background:var(--surface);color:var(--text,inherit);border:1px solid var(--line);box-shadow:0 6px 22px rgba(20,26,34,.2);max-width:calc(100% - 16px);touch-action:none}'
    + '#sriPop button{min-height:44px;padding:0 14px;border:0;border-radius:10px;background:none;color:inherit;font:inherit;font-size:15px;font-weight:600;white-space:nowrap;cursor:pointer}#sriPop button:active{background:var(--accent-soft)}'
    + '#sriPop small{font-weight:400;color:var(--muted);margin-left:6px}#sriPop img{height:44px;max-width:88px;object-fit:contain;border-radius:8px;border:1px solid var(--line);background:#fff;-webkit-user-drag:element;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto;touch-action:auto;margin:0 4px}';
  document.head.appendChild(s);
}
/* a small dot on the insert button for what came and was not looked at; nothing pops up */
function sriDot() { shuPaint(); const b = $('#bInsert'); if (!b) return; sriStyle(); b.classList.toggle('sridot', SRI.tray.some((r) => !r.seen)); if (!$('#insSheet').hidden) sriTray(); }
function sriTray() {
  const g = $('#insSheet .insgrid'); if (!g) return; let box = $('#sriTray');
  if (!box) { box = document.createElement('div'); box.id = 'sriTray'; box.className = 'no-ink'; g.insertBefore(box, g.firstChild); }
  const L = SRI.tray.slice().reverse(); box.hidden = !L.length; box.innerHTML = ''; if (!L.length) return;
  const h = document.createElement('h3'); h.className = 'insh'; h.textContent = 'ของที่ส่งเข้ามา'; box.appendChild(h);
  const list = document.createElement('div'); list.className = 'srils'; box.appendChild(list);
  for (const r of L) {
    const row = document.createElement('div'); row.className = 'srirow'; row.dataset.id = r.id;
    const go = document.createElement('button'); go.type = 'button'; go.className = 'srigo';
    const th = document.createElement('span'); th.className = 'srith'; th.textContent = r.k === 'office' ? 'Office' : SRI_NAME[r.k] || '';
    const tx = document.createElement('span'); tx.className = 'sritx'; const b = document.createElement('b'), sm = document.createElement('small');
    b.textContent = r.k === 'txt' || r.k === 'link' ? SRI_NAME[r.k] : r.name || SRI_NAME[r.k]; sm.textContent = 'แตะเพื่อวางลงหน้านี้';
    if (b.textContent !== SRI_NAME[r.k]) b.dataset.c = ''; tx.appendChild(b); tx.appendChild(sm); go.appendChild(th); go.appendChild(tx); row.appendChild(go);
    if (r.k === 'img' || r.k === 'txt' || r.k === 'link') sriFile(r).then(async (f) => {
      if (!f || !row.isConnected) return;
      if (r.k === 'img') { const u = URL.createObjectURL(f), im = document.createElement('img'); im.alt = ''; im.onload = im.onerror = () => URL.revokeObjectURL(u); im.src = u; th.textContent = ''; th.appendChild(im); return; }
      let t = await sriText(f); if (r.k === 'link') { try { const o = JSON.parse(t); t = o.t || o.u; } catch (e) { t = ''; } } if (t) { b.dataset.c = ''; b.textContent = t.slice(0, 90); }
    }).catch(() => {});
    go.onclick = async () => { $('#insSheet').hidden = true; await sriLay([r], null, true); };
    const x = document.createElement('button'); x.type = 'button'; x.className = 'srix'; x.textContent = 'ลบ'; x.setAttribute('aria-label', 'ลบออกจากของที่ส่งเข้ามา');
    x.onclick = () => { if (!x.classList.contains('sure')) { x.classList.add('sure'); x.textContent = 'ลบเลย'; setTimeout(() => { if (x.isConnected) { x.classList.remove('sure'); x.textContent = 'ลบ'; } }, 3500); return; } sriDrop(r.id); };
    row.appendChild(x); list.appendChild(row); shuRow(row, x, r, r === L[0]);
  }
  const fresh = L.filter((r) => !r.seen).map((r) => r.id); if (fresh.length) { const n = fresh; setTimeout(() => sriMark(n, { seen: 1 }), 0); }
}

/* ---- the names of the last notebooks, for the share sheet of the installed app: they stay on the device ---- */
function sriPlaces() {
  const sh = window.BurinShell; if (!sh || typeof sh.places !== 'function') return;
  let o = null;
  if (sriOn() && !S.present && !S.show && S.store && !(CLOUD && CLOUD.state === 'signedout' && S.store.kind !== 'local')) {
    const own = (S.nbs || []).filter((n) => n && n.id && !nbFromTeacher(n)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const pages = (S.nb && S.nb.pages) || [], nm = (n) => String((n && n.title) || 'สมุด').slice(0, 60);
    o = { lang: UI_LANG, books: own.filter((n) => n.id !== S.nid).slice(0, 5).map((n) => ({ id: n.id, title: nm(n) })) };
    if (S.nid && S.pid && S.nb && !/^T/.test(S.pid)) o.here = { id: S.nid + '/' + S.pid, title: nm(S.nb), page: pages.indexOf(S.pid) + 1, add: !nbFromTeacher(S.nb) || planOn('addpage') };
  }
  const s = JSON.stringify(o); if (s === SRI.sig) return; SRI.sig = s;
  try { Promise.resolve(sh.places(s)).catch(() => {}); } catch (e) { SRI.sig = ''; }
}

/* ---- a small menu at a place on the screen ---- */
function sriPopOff() { if (!SRI.pop) return; clearTimeout(SRI.pop.t); SRI.pop.el.remove(); const u = SRI.pop.url; if (u) setTimeout(() => URL.revokeObjectURL(u), 60000); SRI.pop = null; }
function sriPop(x, y, acts, below) {
  sriPopOff(); sriStyle();
  const el = document.createElement('div'); el.id = 'sriPop'; el.setAttribute('role', 'menu');
  for (const [t, f, sub] of acts) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; s.dataset.c = ''; b.appendChild(s); } b.onclick = (e) => { e.stopPropagation(); f(); sriPopOff(); }; el.appendChild(b); }
  document.body.appendChild(el); const p = SRI.pop = { el, x, y, below, t: 0, url: '' };
  sriPopFit(); p.t = setTimeout(() => { if (SRI.pop === p) sriPopOff(); }, 7000); return p;
}
function sriPopFit() { const p = SRI.pop; if (!p) return; const r = p.el.getBoundingClientRect(); p.el.style.left = Math.round(clamp(p.x - r.width / 2, 8, Math.max(8, innerWidth - r.width - 8))) + 'px'; p.el.style.top = Math.round(p.below ? Math.min(innerHeight - r.height - 8, p.y + 14) : p.y - r.height - 26 > 60 ? p.y - r.height - 26 : Math.min(innerHeight - r.height - 8, p.y + 34)) + 'px'; }

/* ---- pressing and holding: paste on an empty place, copy and paste on what is selected ---- */
const SRH = { id: null, x: 0, y: 0, t: 0, sel: false, ids: 0 };
const sriHoldOff = () => { if (SRH.t) clearTimeout(SRH.t); SRH.t = 0; SRH.id = null; };
function sriDown(e) {
  if (SRI.pop && !SRI.pop.el.contains(e.target)) sriPopOff();
  if (SRI.nat) { SRI.nat = 0; const sh = window.BurinShell; if (sh && sh.pasteHide) sh.pasteHide(); }
  if (e.pointerType !== 'touch') { sriHoldOff(); return; }
  if (SRH.id != null) { sriHoldOff(); return; } /* a second finger */
  if (!sriOn() || S.present || S.show || editing || !S.page || !S.pid || !vp.contains(e.target) || Math.max(e.width || 0, e.height || 0) > 70 || S.penDown > 0 || now() - (S.lastPen || 0) < 1500) return;
  if (e.target.closest('button,input,select,textarea,video,.dock,.selbar,.pagenav,.item.live,.item.editing,[contenteditable="true"]')) return;
  const p = toLogical(e.clientX, e.clientY), b = S.sel && S.sel.box, on = !!(b && !S.sel.quiet && p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3]);
  if (!on && now() - (S.lastPen || 0) < 6000) return; /* a hand put down again between two words */
  if (!on && (p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H || itemAt(p[0], p[1]))) return;
  SRH.id = e.pointerId; SRH.x = e.clientX; SRH.y = e.clientY; SRH.sel = on;
  SRH.t = setTimeout(() => { SRH.t = 0; const q = P.get(SRH.id); SRH.id = null; if (q && P.size === 1 && (q.moved || 0) <= 8 && !G) sriHeld(q, p, on); }, 620);
}
function sriMoved(e) { if (SRH.id === e.pointerId && Math.hypot(e.clientX - SRH.x, e.clientY - SRH.y) > 9) sriHoldOff(); else if (SRI.pop && SRI.pop.sel && e.pointerType === 'touch' && !SRI.pop.el.contains(e.target) && Math.hypot(e.clientX - SRH.x, e.clientY - SRH.y) > 12) sriPopOff(); }
function sriUp(e) { if (SRH.id === e.pointerId) sriHoldOff(); }
async function sriHeld(q, p, on) {
  if (!on && q.mode !== 'pan' && q.mode !== 'draw') return;
  const sh = window.BurinShell, x = SRH.x, y = SRH.y;
  if (on) { sriSelMenu(x, y, p, await sriClip()); return; }
  const c = await sriClip(); if (!c.any) return;
  if (q.mode === 'draw') { /* a finger that writes held still: no dot is left behind */ clearTimeout(q.holdT); try { emitInkDrop(q); } catch (e) { /* nobody looks on */ } q.stroke = null; clearLive(); }
  q.mode = 'ignore';
  if (c.own) { sriPop(x, y, [['วางตรงนี้', () => clipPaste(p)]]); return; }
  SRI.at = { pid: S.pid, p, t: now() };
  /* the system's own paste button on an iPad: with it iOS does not ask again whether BURIN may paste */
  if (sh && typeof sh.pasteShow === 'function') { if (await Promise.resolve(sh.pasteShow({ x, y })).catch(() => false)) { SRI.nat = 1; return; } }
  sriPop(x, y, [['วางตรงนี้', () => sriPaste(p)]]);
}
/* what there is to paste: own, copied last in this app; any, something at all (a browser does not say before it is asked) */
async function sriClip() {
  const sh = window.BurinShell; let has = null, n = 0;
  if (sh && typeof sh.clipInfo === 'function') { const i = await Promise.resolve(sh.clipInfo()).catch(() => null); if (i) { has = !!i.has; n = +i.n || 0; } }
  const own = !!KEYS.clip && (n ? SRI.clipN === n : !KEYS.away);
  if (has == null) has = !!(navigator.clipboard && navigator.clipboard.read);
  return { own, any: own || has || !!KEYS.clip };
}
async function sriPaste(p) {
  const sh = window.BurinShell; SRI.at = { pid: S.pid, p, t: now() };
  if (sh && typeof sh.clipTake === 'function') { const r = await Promise.resolve(sh.clipTake()).catch(() => 0); if (!r) { if (KEYS.clip) clipPaste(p); else toast('ยังไม่มีสิ่งที่คัดลอกไว้', 1800); } return; }
  let got = null;
  try { got = await navigator.clipboard.read(); } catch (e) { if (KEYS.clip) clipPaste(p); else toast('เบราว์เซอร์ยังไม่ให้อ่านสิ่งที่คัดลอกไว้', 3000); return; }
  for (const c of got) {
    const im = c.types.find((t) => /^image\//.test(t));
    if (im) { const b = await c.getType(im); await inPictures([new File([b], 'pasted.' + im.slice(6), { type: im })], p); return; }
    if (c.types.includes('text/plain')) { const t = await (await c.getType('text/plain')).text(); if (KEYS.clip && KEYS.clip.text && t.trim() === KEYS.clip.text.trim()) break; if (t.trim()) { await sriWords(t, p); return; } }
  }
  if (KEYS.clip) clipPaste(p); else toast('ยังไม่มีสิ่งที่คัดลอกไว้', 1800);
}

/* ---- out of the app ---- */
/* the words of the selection as other apps read them: typed words, tables with tabs, handwriting that was read before */
async function sriSelText(sel) {
  const its = (S.page.items || []).filter((i) => sel.items.includes(i.id) && (!i.type || i.type === 'text') && i.md).sort((a, b) => a.y - b.y || a.x - b.x);
  const out = its.map((i) => (i.lk && i.fr === 1 ? i.md.split('\n')[0] + '\n' + i.lk : i.md).split('\n').filter((l) => !/^\s*\|[\s:|-]+\|\s*$/.test(l)).map((l) => (/^\s*\|.*\|\s*$/.test(l) ? l.trim().slice(1, -1).split('|').map((c) => c.trim()).join('\t') : l)).join('\n').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^#{2,3}\s+/gm, '').replace(/[\u200B\u2060]/g, ''));
  if (!out.length && sel.strokes.length) { const m = await inkGet('text', sel.strokes); if (m && typeof m.text === 'string') out.push(m.text); }
  const by = shuBy((S.page.items || []).filter((i) => sel.items.includes(i.id))); if (by) out.push(by);
  return out.join('\n\n').trim();
}
/* the selection as a picture, on the paper's colour without its lines */
async function sriSelPic(sel) {
  const b = sel.box; if (!b) return null; const m = 14, x = Math.max(0, b[0] - m), y = Math.max(0, b[1] - m), w = Math.min(W, b[2] + m) - x, h = Math.min(H, b[3] + m) - y; if (!(w > 2 && h > 2)) return null;
  const ids = new Set(sel.items), st = sel.strokes.map((r) => ({ layer: r.layer, s: findStroke(r) })).filter((r) => r.s);
  /* tables and equations are drawn as they stand on the page (html2canvas, as the exported PDF); plain words are written by dpShot */
  const its = (S.page.items || []).filter((i) => ids.has(i.id)), rich = [], k = clamp(Math.max(w, h) * 2, 600, 2000) / Math.max(w, h);
  for (const i of its) if ((!i.type || i.type === 'text') && /\$|^\s*\|.*\|\s*$|\*\*/m.test(i.md || '')) { const c = await sriBoxPic(i, k); if (c) rich.push([i, c]); }
  const shot = await dpShot(Object.assign({}, S.page, { paper: 'blank', items: its.filter((i) => !rich.some((r) => r[0] === i)) }), st, { rect: [x, y, w, h], long: Math.round(k * Math.max(w, h)), q: 0.95, video: true });
  if (!rich.length && (!shot || !shot.blob)) return null;
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = Math.round(w * k); cv.height = Math.round(h * k); c.fillStyle = bgHex(curBg()); c.fillRect(0, 0, cv.width, cv.height);
  if (shot && shot.blob) { const bm = await createImageBitmap(shot.blob); c.drawImage(bm, 0, 0, cv.width, cv.height); if (bm.close) bm.close(); }
  for (const [i, p] of rich) { c.drawImage(p, (i.x - x) * k, (i.y - y) * k); p.width = p.height = 0; }
  const png = await new Promise((r) => cv.toBlob(r, 'image/png')); cv.width = cv.height = 1; return png;
}
async function sriBoxPic(it, k) {
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-30000px;top:0;width:' + ((it.w || 600) + 8) + 'px;pointer-events:none'; if (darkBg(curBg())) host.className = 'xdark';
  try {
    await loadLib('h2c'); const el = buildItemEl(Object.assign({}, it, { x: 0, y: 0 }), true); host.appendChild(el); document.body.appendChild(host); await typeset(el); host.style.height = (el.offsetHeight + 6) + 'px';
    return await window.html2canvas(host, { scale: k, backgroundColor: null, logging: false });
  } catch (e) { return null; } finally { host.remove(); } /* no library while offline: written plainly */
}
const sriB64 = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => { const s = String(r.result); res(s.slice(s.indexOf(',') + 1)); }; r.onerror = () => rej(r.error); r.readAsDataURL(b); });
/* copied here: on the system's clipboard too, as a picture and as words. Called while the tap still counts */
function sriOut() {
  if (!sriOn() || !S.sel || !S.page) return Promise.resolve(false); SRI.outAt = now();
  const sel = { items: S.sel.items.slice(), strokes: S.sel.strokes.slice(), box: S.sel.box && S.sel.box.slice() }, sh = window.BurinShell;
  const pic = (SRI.pic && SRI.pic.key === sriKey() ? SRI.pic.p : sriSelPic(sel)).catch(() => null), txt = sriSelText(sel).catch(() => '');
  shuCopied(pic, txt, sel); const html = shuHtml((S.page.items || []).filter((i) => sel.items.includes(i.id)));
  if (sh && typeof sh.clipPut === 'function') return Promise.all([pic, txt]).then(async ([p, t]) => { const n = await sh.clipPut({ text: t, png: p ? await sriB64(p) : '' }); SRI.clipN = +n || 0; return !!n; }).catch(() => false);
  if (!window.ClipboardItem || !navigator.clipboard || !navigator.clipboard.write) return Promise.resolve(false);
  try {
    const o = { 'image/png': pic.then((p) => { if (!p) throw new Error('no picture'); return p; }) }; if (sel.items.length) o['text/plain'] = txt.then((t) => new Blob([t], { type: 'text/plain' })); if (html) o['text/html'] = new Blob([html], { type: 'text/html' });
    return navigator.clipboard.write([new ClipboardItem(o)]).then(() => true, () => false);
  } catch (e) { return Promise.resolve(false); }
}
const sriKey = () => (S.sel ? S.pid + '|' + S.sel.items.join() + '|' + S.sel.strokes.map((r) => r.id).join() + '|' + (S.sel.box || []).join() : '');
async function sriSelMenu(x, y, p, c) {
  if (!S.sel) return; const sh = window.BurinShell;
  SRI.pic = { key: sriKey(), p: sriSelPic(S.sel) }; SRI.pic.p.catch(() => {}); const pic = SRI.pic.p;
  const acts = [['คัดลอก', () => { clipCopy(); if (now() - SRI.outAt > 500) sriOut(); }]];
  if (c.own || (c.any && !(sh && sh.pasteShow))) acts.push(['วางตรงนี้', () => (c.own ? clipPaste(p) : sriPaste(p))]);
  const can = (() => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([new Uint8Array(4)], 'a.png', { type: 'image/png' })] })); } catch (e) { return false; } })();
  if (can) acts.push(['ส่งไปแอปอื่น', () => { const d = new Date(); pic.then((b) => { if (b) return navigator.share({ files: [new File([b], 'BURIN ' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + '.png', { type: 'image/png' })] }); }).catch(() => {}); }]);
  for (const [t, make] of shuFiles((S.page.items || []).filter((i) => S.sel.items.includes(i.id)))) if (!S.sel.strokes.length || S.sel.ride) acts.push([t, () => { shuGive(make); }]);
  const o = sriPop(x, y, acts); o.sel = true;
  /* an iPad beside another app: the picture itself can be dragged over there */
  const pad = (sh && sh.platform === 'ios') || (/Mac|iPad/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  if (pad && innerWidth >= 480) pic.then((b) => { if (!b || SRI.pop !== o) return; o.url = URL.createObjectURL(b); const im = document.createElement('img'); im.draggable = true; im.alt = 'ลากรูปนี้ไปวางในแอปข้าง ๆ'; im.title = im.alt; im.src = o.url; im.onload = sriPopFit; o.el.appendChild(im); }).catch(() => {});
}

/* ---- a tap on a link: offered, never opened by itself ---- */
function sriTap(e) {
  if (!sriOn() || S.present || S.show || editing || e.pointerType === 'pen' || !SRI.dn || SRI.dn.id !== e.pointerId) return;
  const d = SRI.dn; SRI.dn = null; if (now() - d.t > 380 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9 || P.size > 1) return;
  if (S.tool !== 'lasso' && !(e.pointerType === 'touch' && !S.finger)) return;
  if (!vp.contains(d.el) || d.el.closest('button,input,a,.dock,.selbar')) return;
  const p = toLogical(e.clientX, e.clientY), it = itemAt(p[0], p[1]), u = it && sriUrl(it.lk); if (!u) return;
  const el = itemElOf(it.id), r = el ? el.getBoundingClientRect() : { left: e.clientX, width: 0, bottom: e.clientY };
  setTimeout(() => sriPop(r.left + r.width / 2, r.bottom, [[sriYt(u) ? 'เปิดวิดีโอใน YouTube' : 'เปิดลิงก์', () => { try { window.open(u, '_blank', 'noopener'); } catch (er) { /* none */ } }, sriYt(u) ? '' : new URL(u).host.slice(0, 40)]], true), 0);
}

/* ---- from the app beside this one: where it is let go ---- */
const sriHas = (e) => { const t = e.dataTransfer ? [...(e.dataTransfer.types || [])] : []; return t.includes('Files') || t.includes('text/uri-list') || t.includes('text/plain'); };
const sriOurs = (e) => sriOn() && !SRI.drag && !S.present && !S.show && sriHas(e) && !(e.target && e.target.closest && e.target.closest('input,textarea,[contenteditable="true"],.sheet:not([hidden]),#paSheet,#deckView'));
function sriOver(e) { if (!sriOurs(e) || [...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }
function sriDropped(e) {
  if (!sriOurs(e)) return;
  const fs = [...(e.dataTransfer.files || [])], url = String(e.dataTransfer.getData('text/uri-list') || '').split('\n').find((x) => x && x[0] !== '#'), txt = String(e.dataTransfer.getData('text/plain') || '');
  if (!fs.length && !url && !txt.trim()) return;
  const at = vp.contains(e.target) ? toLogical(e.clientX, e.clientY) : null;
  e.preventDefault(); e.stopImmediatePropagation(); document.body.classList.remove('filedrag');
  const why = inBlocked({ img: 1 }); if (why === 'teacher' || why === 'signin') { toast(why === 'teacher' ? 'หน้านี้เป็นของผู้นำเสนอ เปิดสมุดของตัวเองก่อนแล้ววางไฟล์อีกครั้ง' : 'ทำสิ่งที่เปิดอยู่ให้เสร็จก่อน แล้ววางไฟล์อีกครั้ง', 4500); return; }
  if (fs.length) { inDrop(fs, at).catch(() => {}); return; }
  const u = sriUrl(url), t = txt.trim();
  (u ? sriPlace(new File([JSON.stringify({ u, t: sriUrl(t) ? '' : t.slice(0, 200) })], 'link', { type: 'application/x-burin-link' }), 'link', at) : sriPlace(new File([t], 'text.txt', { type: 'text/plain' }), 'txt', at)).catch(() => {});
}

function sriBoot() {
  if (SRI.boot || !sriOn() || S.present || S.show) return; SRI.boot = 1;
  const o = { capture: true, passive: true };
  document.addEventListener('pointerdown', (e) => { SRI.dn = { id: e.pointerId, x: e.clientX, y: e.clientY, t: now(), el: e.target }; sriDown(e); }, o);
  document.addEventListener('pointermove', sriMoved, o); document.addEventListener('pointercancel', sriUp, o);
  document.addEventListener('pointerup', (e) => { sriUp(e); try { sriTap(e); } catch (er) { /* the tap still does what it did */ } }, o);
  document.addEventListener('wheel', () => { sriPopOff(); }, o);
  document.addEventListener('dragstart', () => { SRI.drag = 1; }, true); document.addEventListener('dragend', () => { SRI.drag = 0; }, true);
  document.addEventListener('dragover', sriOver, true); document.addEventListener('drop', sriDropped, true);
  /* an account taken off this device: what waited for it goes too (account.js) */
  window.addEventListener('burin-forget', (e) => { const sc = String(e.detail || ''); if (sc) sriTx('readwrite', (s) => { const q = s.openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return; if (c.value.sc === sc) c.delete(); c.continue(); }; return null; }).then(sriLoad).catch(() => {}); });
  window.addEventListener('burin-copied', () => { sriOut(); }); /* clipCopy: the keyboard and the right-button menu */
  new MutationObserver(() => { if (!$('#insSheet').hidden) sriTray(); }).observe($('#insSheet'), { attributes: true, attributeFilter: ['hidden'] });
  const sync = () => { try { sriPlaces(); } catch (e) { /* not ready */ } };
  if (window.BurinShell && typeof window.BurinShell.places === 'function') { sync(); setInterval(sync, 5000); document.addEventListener('visibilitychange', sync); window.addEventListener('blur', sync); }
  const t0 = now(), go = () => { if (S.store && (S.nid || now() - t0 > 20000)) sriLoad().catch(() => {}); else setTimeout(go, 700); }; go();
}
try { sriBoot(); } catch (e) { /* the files still open as before */ }

/* What came in from another app, used by the functions of this one, and what this one makes, given to other apps
   (task 1.4, switch "sharein"; joined after sharein.js in the part "openin"). docs/share.md has the grid.
   SHK is the one table: a kind of thing, the functions here that take it, and what it is outside BURIN. A later kind is one more row.
   shuOffer(host, kinds, take, o)  a place of the app that asks for a picture or a file shows, under its own buttons, what was sent
       (and what was copied last in the app), only what fits. The main page calls it as shOffer(...). A thing stays in the list until the
       function has truly used it: the function says so with shUsed(file) (or take answers true). Closed or failed: it is still there.
   shuUses(rec)   the functions a row of the insert sheet offers under "ใช้กับ", the likeliest first, four at the most
   shuRun(id, rec) opens that function with the thing in it. Nothing is sent and nothing costs anything until the function's own button
   shuOrder(text), shuSay(text)  the same told to the companion; read here, no AI
   shuFiles(items)  files of what is selected in the form the receiver can work with (a table and a graph as CSV, a drawing as SVG, code) */
const SHU = { hosts: new Map(), open: '', g: {}, want: null, clip: null, seen: false, qs: null };
const SHK = {
  img: { use: ['s3', 'board', 'cut', 'meas', 'pq'], out: ['png'] }, pdf: { use: ['pq'], out: ['pdf'] }, csv: { use: ['data', 'roster', 'stats'], out: ['csv'] }, txt: { use: ['bank', 'mind', 'roster'], out: ['txt'] },
  vid: { use: ['vid'], out: ['video'] }, link: { use: ['cite'], out: ['txt'] }, aud: { use: [], out: ['audio'] }, burin: { use: [], out: ['burin'] }, office: { use: [], out: [] },
  graph: { use: [], out: ['png', 'csv'] }, lab: { use: [], out: ['png', 'csv'] }, svg: { use: [], out: ['png', 'svg'] }, code: { use: [], out: ['png', 'ino', 'py'] }, solid: { use: [], out: ['png', 'stl', '3mf', 'pdf', 'dxf'] }, model: { use: [], out: ['png'] }
};
const shuPupil = () => isStudentSide(), shuOwn = () => !(isStudentSide() && (nbFromTeacher(S.nb) || /^T/.test(S.pid || '')));
/* t is the name the function has on its own button; may: who can use it (the function asks for its plan and its AI itself) */
const SHF = {
  s3: { t: 'เป็นสามมิติ', may: () => flagOn('sketch3') && flagOn('solid') && flagOn('palmake') && shuOwn(), go: (r) => shuPicked(r, async () => { showSelbar(); if ($('#sSol3').hidden) return false; SG.open = 'sgbSee'; sgFold(); selGroups(); placeSelbar(); shuGlow($('#sSol3')); }) },
  board: { t: 'ถ่ายโจทย์ เอกสาร กระดาน', may: () => flagOn('board') && !!S.nb && shuOwn(), go: async (r, f) => { await need('board'); await bdOpen(f); } },
  cut: { t: 'ตัดพื้นหลัง', may: shuOwn, go: (r) => shuPicked(r, async () => { await need('sketch'); await openBgCut(); }) },
  meas: { t: 'วัดบนรูป', may: shuOwn, go: (r) => shuPicked(r, async (id) => { await need('imgmeas'); for (let i = 0; i < 40; i++) { const im = underImgEl(findItem(id)) || itemsEl.querySelector('[data-id="' + id + '"] img'); if (im && im.complete && im.naturalWidth) break; await shuWait(100); } openImgMeasure(id); }) },
  pq: { t: 'แยกตัวอย่างและแบบฝึกเป็นรายข้อ', may: () => !shuPupil(), go: async (r, f) => { const p = r.k === 'pdf' ? f : await shuPdf(f); await openPdfFile(p); if (!$('#pdfSheet').hidden) shuGlow($('#pdfSplit')); } },
  data: { t: 'เป็นข้อมูล', may: () => shuOwn() && !!S.page, go: async (r, f) => {
    let R = sriRows(await sriText(f), inExt(f.name) === 'tsv' || r.tab ? '\t' : ''); if (!R.length) return false; const long = R.length > 201 || R.some((x) => x.length > 8); R = R.slice(0, 201).map((x) => x.slice(0, 8));
    const num = (x) => x.filter((v) => v && isFinite(parseFloat(v.replace(/,/g, '')))).length, hd = R.length > 1 && num(R[0]) < num(R[1]), n = Math.max.apply(null, R.map((x) => x.length)), at = viewSpot(560, 300);
    await need('data'); openAI(); const d = aiCard(''); MODEV.data('dsCard')(d, { kind: 'table', head: hd ? R[0] : Array.from({ length: n }, (_, i) => 'x' + (i + 1)), rows: hd ? R.slice(1) : R, line: null, box: [at[0], at[1], at[0] + 560, at[1] + 40], file: f }); shuGlow(d, 'start');
    if (long) toast('ตารางใหญ่ ใช้ 200 แถวแรก และ 8 คอลัมน์แรก', 4000);
  } },
  stats: { t: 'สถิติ', may: () => shuOwn() && !!S.page, go: async (r, f) => { const R = sriRows(await sriText(f), inExt(f.name) === 'tsv' || r.tab ? '\t' : ''); await need('stats'); openStats(R.map((x) => x.map((v) => v.replace(/\s+/g, '_')).join('\t')).join('\n')); const p = $('#statSheet'); if (p) p._sri = f; } },
  roster: { t: 'รายชื่อ', may: () => !shuPupil(), go: async (r) => { if (!CLS.loaded) await clsLoad(); const id = nbClass(); if (id) { CLS.cur = id; CLS.view = 'roster'; } else CLS.cur = null; EX.tab = 'cls'; await shuExam(r); } },
  bank: { t: 'เพิ่มโจทย์ของฉัน', may: () => !shuPupil(), go: async (r) => { EX.tab = 'bank'; await shuExam(r); } },
  mind: { t: 'สรุปและทำผัง', may: () => flagOn('mindmap') && !!S.nb && shuOwn(), go: async (r, f) => { if (!planGate('mindmap')) return false; await need('mindmap'); await mmOpen(await sriText(f), f); } },
  vid: { t: 'วิเคราะห์วิดีโอ', may: () => shuOwn() && !!S.page, go: async (r, f) => { await need('video'); openVideoLab(f); } },
  cite: { t: 'อ้างอิงและบรรณานุกรม', may: () => shuOwn() && !!S.nb, go: async (r) => { shuWant(r); await need('cite'); openCite(); } }
};
/* the sheet draws itself again once the marks are read: the thing goes in after that */
async function shuExam(r) { await openExam(); await exLoad(); await shuWait(30); shuWant(r); exRender(); }
const shuWait = (ms) => new Promise((r) => setTimeout(r, ms));
function shuGlow(el, at) { if (!el) return; el.classList.add('bkglow'); try { el.scrollIntoView({ block: at || 'nearest' }); } catch (e) { /* old browser */ } setTimeout(() => el.classList.remove('bkglow'), 2600); }

/* ---- the likeliest use, found on the device ---- */
const SHU_CH = /(?:^|\s)([กขคงจ]|[A-Ea-e])[.)]\s*\S/g;
function shuWords(t) {
  const L = t.split('\n').filter((x) => x.trim()), ch = (t.match(SHU_CH) || []).length, list = L.filter((x) => /^\s*(?:[-*•]|#{1,4}\s|\d{1,2}[.)])/.test(x)).length;
  const R = parseRoster(t), named = R.filter((x) => /^[A-Za-z]?\d{4,}$/.test(x.sid)).length;
  if (L.length > 2 && named >= L.length * 0.6) return 'roster'; if (ch >= 3) return 'bank'; return list >= 3 ? 'mind' : '';
}
async function shuGuess(r) {
  if (SHU.g[r.id] != null) return SHU.g[r.id]; let g = '';
  try {
    if (r.k === 'txt') g = shuWords(await sriText(await sriFile(r)));
    else if (r.k === 'csv') { const t = await sriText(await sriFile(r)); g = shuWords(sriRows(t.slice(0, 20000), '').map((x) => x.join('\t')).join('\n')) === 'roster' ? 'roster' : 'data'; }
    else if (r.k === 'img') {
      const f = await sriFile(r);
      if (!/png|gif/.test(r.type) && r.size > 60000 && flagOn('board')) { await need('board'); const cv = await MODEV.board('bdLoad')(f); if (MODEV.board('bdFind')(cv).auto) g = 'board'; cv.width = cv.height = 1; }
      if (!g && (await shuPaper(f))) g = 'pq';
    }
  } catch (e) { g = ''; }
  return (SHU.g[r.id] = g);
}
/* mostly plain light paper: a sheet of questions rather than a thing */
async function shuPaper(f) {
  const bm = await createImageBitmap(f), cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#888'; c.fillRect(0, 0, 64, 64); c.drawImage(bm, 0, 0, 64, 64); if (bm.close) bm.close();
  const d = c.getImageData(0, 0, 64, 64).data; let n = 0; for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]); if (lo > 165 && hi - lo < 40) n++; } cv.width = cv.height = 1; return n > 64 * 64 * 0.6;
}
async function shuUses(r) {
  const base = ((SHK[r.k] || {}).use || []).filter((id) => { try { return SHF[id].may(); } catch (e) { return false; } }); if (!base.length) return [];
  const g = base.length > 1 ? await Promise.race([shuGuess(r), shuWait(1500).then(() => '')]) : '';
  /* words are offered only where they look like it: a passage is neither a class list nor a question */
  const L = r.k === 'txt' ? base.filter((id) => id !== 'roster' || g === 'roster') : base.slice();
  return (g && L.includes(g) ? [g].concat(L.filter((x) => x !== g)) : L).slice(0, 4);
}
async function shuRun(id, r) {
  const F = SHF[id]; if (!F) return false; $('#insSheet').hidden = true;
  let f = null; try { f = r.file || (await sriFile(r)); } catch (e) { f = null; } if (!f) { toast('เปิดของชิ้นนี้ไม่ได้ ลองส่งมาอีกครั้ง', 3500); return false; }
  const FL = floatLine('กำลังเปิด'); try { return (await F.go(r, f)) !== false; } catch (e) { toast('เปิดส่วนนี้ไม่ได้ ของที่ส่งมายังอยู่ในแผ่นแทรก', 4000); return false; } finally { FL(); }
}
/* the functions that work on a picture of the page: it goes on the page first, chosen */
async function shuPicked(r, then) {
  const had = new Set(((S.page && S.page.items) || []).map((x) => x.id)); if (r.file) { if (!(await inPictures([r.file], null))) return false; } else if (!(await sriLay([r], null, true))) return false;
  const it = ((S.page && S.page.items) || []).filter((x) => !had.has(x.id) && x.type === 'img').pop(); if (!it) return false;
  for (let i = 0; i < 20 && !itemElOf(it.id); i++) await shuWait(50);
  if (S.tool !== 'lasso') setTool('lasso'); S.sel = { strokes: [], items: [it.id], box: null }; S.sel.box = selBox(S.sel); drawSelBox(); showSelbar();
  return then(it.id);
}
/* a photo of questions as a PDF of one page, for the sheet that splits a PDF */
async function shuPdf(f) {
  await loadLib('jspdf'); const p = await prepImage(f), url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(p.blob); });
  const w = 595, h = Math.round(w * p.ar), d = new window.jspdf.jsPDF({ unit: 'pt', format: [w, h], orientation: h > w ? 'p' : 'l', compress: true }); d.addImage(url, /png/.test(p.type) ? 'PNG' : 'JPEG', 0, 0, w, h);
  const o = new File([d.output('blob')], String(f.name || 'รูปโจทย์').replace(/\.\w+$/, '') + '.pdf', { type: 'application/pdf' }); o.sri = f.sri; return o;
}

/* ---- offered where the app asks for a file ---- */
/* the next place of the app that takes this thing gets it at once: that is what the tap asked for */
function shuWant(r) { SHU.want = { r, t: now() }; }
const shuFits = (r, H) => H.kinds.includes(r.k) && !(H.o.not && H.o.not(r)) && !(SHU.qs && SHU.qs.box.isConnected && SHU.qs.f.sri === r.id);
function shuOffer(host, kinds, take, o) {
  if (!sriOn() || S.present || S.show || !host) return; sriStyle(); shuStyle();
  const H = { host, kinds, take, o: o || {}, sig: null, el: null }, old = SHU.hosts.get(host); if (old && old.el) old.el.remove();
  for (const h of SHU.hosts.keys()) if (!h.isConnected) SHU.hosts.delete(h);
  SHU.hosts.set(host, H); const W = SHU.want;
  if (W && H.kinds.includes(W.r.k)) setTimeout(() => { if (SHU.want === W && now() - (W.done || W.t) < (W.done ? 2500 : 9000) && shuSeen(host) && SHU.hosts.get(host) === H) { W.done = W.done || now(); shuTake(H, W.r); } }, 60); /* a sheet that draws itself again a moment later (the marks were read meanwhile) gets it again */
  shuPaint();
}
const shuSeen = (h) => h.isConnected && h.getClientRects().length > 0;
async function shuTake(H, r) {
  let f = null; try { f = r.file || (await sriFile(r)); } catch (e) { f = null; } if (!f) return;
  try { if ((await H.take(f, r)) === true && !r.file) await sriDrop(r.id); } catch (e) { toast('ใช้ของชิ้นนี้ไม่ได้ ยังอยู่ในแผ่นแทรก', 3500); }
  H.sig = null; shuPaint();
}
/* what was copied last in the app, for a quarter of an hour: a picture of it, a table as cells, words */
function shuClips() { const C = SHU.clip; return C && now() - C.at < 900000 ? C.list : []; }
function shuCopied(pic, txt, sel) {
  const its = (S.page.items || []).filter((i) => sel.items.includes(i.id)), at = now(), mk = (k, file) => ({ id: 'clip-' + k + at, k, name: 'ที่คัดลอกไว้', type: file.type, size: file.size, file, tab: k === 'csv', clip: 1, by: shuBy(its) });
  Promise.all([pic, txt]).then(([p, t]) => {
    const list = []; if (p) list.push(mk('img', new File([p], 'copied.png', { type: 'image/png' })));
    const table = its.length === 1 && /^\s*\|.*\|\s*$/m.test(its[0].md || '');
    if (t && table) list.push(mk('csv', new File([t.split('\n').filter((l) => l.includes('\t')).join('\n')], 'copied.tsv', { type: 'text/tab-separated-values' }))); else if (t) list.push(mk('txt', new File([t], 'copied.txt', { type: 'text/plain' })));
    SHU.clip = { at, list }; shuPaint();
  }).catch(() => {});
}
function shuPaint() {
  for (const [h, H] of SHU.hosts) {
    if (!h.isConnected) { SHU.hosts.delete(h); continue; }
    const L = SRI.tray.filter((r) => shuFits(r, H)).reverse().slice(0, 8), C = shuClips().filter((r) => shuFits(r, H)), all = L.concat(C), sig = all.map((r) => r.id).join();
    if (H.el && H.el.isConnected && H.sig === sig) continue; H.sig = sig; if (H.el) H.el.remove(); H.el = null; if (!all.length) continue;
    const box = H.el = document.createElement('div'); box.className = 'srioff no-ink';
    for (const [name, G] of [['ของที่ส่งเข้ามา', L], ['ที่คัดลอกไว้', C]]) {
      if (!G.length) continue; const s = document.createElement('small'), row = document.createElement('div'); s.textContent = name; row.className = 'srioffl'; box.append(s, row);
      for (const r of G) { const b = document.createElement('button'); b.type = 'button'; b.className = 'sriot'; b.dataset.id = r.id; const th = document.createElement('span'), nm = document.createElement('span'); th.className = 'srith'; nm.className = 'sriotn'; b.append(th, nm); row.appendChild(b); shuFace(r, th, nm); b.setAttribute('aria-label', 'ใช้ ' + SRI_NAME[r.k]); b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); if (b.disabled) return; b.disabled = true; shuTake(H, r).then(() => { b.disabled = false; }); }; }
    }
    h.appendChild(box);
  }
}
/* its picture, or the kind and its first words. While others look on the screen only the kind is shown */
async function shuFace(r, th, nm) {
  th.textContent = SRI_NAME[r.k] || ''; nm.textContent = SRI_NAME[r.k] || ''; if (await sriSeen()) return;
  try {
    if (r.k === 'img') { const f = r.file || (await sriFile(r)), u = URL.createObjectURL(f), im = document.createElement('img'); im.alt = ''; im.onload = im.onerror = () => URL.revokeObjectURL(u); im.src = u; th.textContent = ''; th.appendChild(im); }
    let t = r.clip ? '' : r.name; if (r.k === 'txt' || r.k === 'link') { t = await sriText(r.file || (await sriFile(r))); if (r.k === 'link') { const o = JSON.parse(t); t = o.t || o.u; } }
    if (t) { nm.dataset.c = ''; nm.textContent = t.replace(/\s+/g, ' ').slice(0, 40); }
  } catch (e) { /* the kind is enough */ }
}
/* a sheet that takes it is open as it arrives: it is offered there and not put on the page behind. What is left goes its way */
function shuArrived(recs) {
  const open = [...SHU.hosts.values()].filter((H) => shuSeen(H.host)); if (!open.length) return recs;
  const mine = recs.filter((r) => open.some((H) => shuFits(r, H))); if (!mine.length) return recs; shuPaint();
  const H = open.find((x) => mine.some((r) => shuFits(r, x)) && x.el); if (H) setTimeout(() => { if (H.el) { shuGlow(H.el.querySelector('.sriot'), 'center'); } }, 60);
  return recs.filter((r) => !mine.includes(r));
}
function shuStyle() {
  if ($('#shuStyle')) return; const s = document.createElement('style'); s.id = 'shuStyle';
  s.textContent = '.srioff{display:grid;gap:6px;margin:8px 0 2px;min-width:0;flex-basis:100%}.srioff>small{font-size:12.5px;color:var(--muted)}.srioffl{display:flex;gap:8px;overflow-x:auto;padding:4px 3px 6px;-webkit-overflow-scrolling:touch}'
    + '.sriot{flex:none;width:92px;min-height:86px;padding:6px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:inherit;font:inherit;font-size:11.5px;line-height:1.3;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:5px}.sriot:active{background:var(--accent-soft)}.sriot .srith{width:52px;height:48px}'
    + '.sriot.bkglow{outline-offset:-3px}.sriotn{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.srirow{flex-wrap:wrap}.sriuse{flex:none;min-height:44px;padding:0 10px;border:0;border-radius:10px;background:none;color:var(--accent);font:inherit;font-size:14px;font-weight:600;cursor:pointer}.sriuse[aria-expanded="true"]{background:var(--accent-soft)}'
    + '.sriuses{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;padding:2px 6px 6px;min-height:44px}.sriuses button{min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:22px;background:var(--surface-2);color:inherit;font:inherit;font-size:14px;cursor:pointer}.sriuses button:first-child{border-color:var(--accent);color:var(--accent);font-weight:600}'
    + '.shuq{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.shuq button{min-height:44px;text-align:left}';
  document.head.appendChild(s);
}
/* the part of a row of the insert sheet: ใช้กับ, open on the newest one */
function shuRow(row, x, r, first) {
  shuStyle(); if (!((SHK[r.k] || {}).use || []).some((id) => { try { return SHF[id].may(); } catch (e) { return false; } })) return;
  const b = document.createElement('button'), box = document.createElement('div'); b.type = 'button'; b.className = 'sriuse'; b.textContent = 'ใช้กับ'; box.className = 'sriuses'; row.insertBefore(b, x);
  const show = async (on) => {
    b.setAttribute('aria-expanded', on ? 'true' : 'false'); if (!on) { box.remove(); return; }
    box.innerHTML = ''; row.appendChild(box); const L = await shuUses(r); if (!box.isConnected || box.childElementCount) return;
    for (const id of L) { const c = document.createElement('button'); c.type = 'button'; c.dataset.use = id; c.textContent = SHF[id].t; c.onclick = () => { shuRun(id, r); }; box.appendChild(c); }
  };
  b.onclick = () => { const on = b.getAttribute('aria-expanded') !== 'true'; SHU.open = on ? r.id : '-'; const p = row.parentNode; if (on && p) p.querySelectorAll('.sriuse[aria-expanded="true"]').forEach((o) => { if (o !== b) o.onclick(); }); SHU.open = on ? r.id : '-'; show(on); };
  show(SHU.open === r.id || (first && (!SHU.open || (SHU.open !== '-' && !SRI.tray.some((q) => q.id === SHU.open)))));
}

/* ---- a class list out of a table or words: added under the names already there ---- */
async function shuRoster(ta, f) {
  let t = await sriText(f); if (sriKind(f) === 'csv') t = sriRows(t, inExt(f.name) === 'tsv' ? '\t' : '').map((x) => x.join('\t')).join('\n');
  const L = t.split('\n').filter((x) => x.trim()), dig = (x) => /\d/.test(x); if (L.length > 1 && !dig(L[0]) && dig(L[1])) L.shift();
  const had = parseRoster(ta.value), key = (r) => r.sid + '|' + r.name, was = new Set(had.map(key)), more = parseRoster(L.join('\n')).filter((r) => !was.has(key(r)));
  if (!more.length) { toast(had.length ? 'รายชื่อนี้มีอยู่ครบแล้ว' : 'ไม่พบรายชื่อในของชิ้นนี้', 3000); return; }
  ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + more.map((r) => r.no + '\t' + r.sid + '\t' + r.name).join('\n'); ta._sri = f; if (ta.oninput) ta.oninput(); shuGlow(ta);
}
/* ---- questions out of words: number, stem, choices ก to ง, and the key when it is written. No key: the person says which is right ---- */
function shuQs(t) {
  const out = []; let q = null, last = null; const TH = 'กขคงจ', idx = (c) => { const i = TH.indexOf(c); return i >= 0 ? i : 'abcde'.indexOf(c.toLowerCase()); };
  const num = /^\s*(?:ข้อ(?:ที่)?\s*)?(\d{1,3}|[๐-๙]{1,3})\s*[.)]\s*(?=\S)/, start = (s) => { q = { q: s, c: [], a: -1, e: '' }; last = 'q'; out.push(q); };
  for (const raw of String(t || '').split('\n')) {
    const s = raw.trim(); if (!s) continue; let m = num.exec(raw);
    if (m && !(q && q.c.length === 0 && /^\s{3,}/.test(raw))) { start(raw.slice(m[0].length).trim()); const cut = q.q; const w = shuChoices(cut, idx); if (w) { q.q = w.q; q.c = w.c; last = 'c'; } continue; }
    if (!q) { if (shuChoices(s, idx)) continue; start(s); continue; }
    m = /^(?:เฉลย|คำตอบ|ตอบ|answer|key)\s*(?:คือ|ข้อ)?\s*[:：]?\s*(?:ข้อ\s*)?([กขคงจ]|[A-Ea-e])(?=[.)\s]|$)[.)]?\s*(.*)$/i.exec(s); if (m && idx(m[1]) >= 0) { q.a = idx(m[1]); if (m[2] && m[2] !== q.c[q.a]) q.e = m[2]; last = 'e'; continue; }
    m = /^(?:เหตุผล|คำอธิบาย|วิธีทำ|because)\s*[:：]?\s*(.+)$/i.exec(s); if (m) { q.e += (q.e ? '\n' : '') + m[1]; last = 'e'; continue; }
    const w = shuChoices(s, idx, q.c.length); if (w) { if (w.q) q.q += '\n' + w.q; q.c = q.c.concat(w.c); last = 'c'; continue; }
    if (last === 'c' && q.c.length) q.c[q.c.length - 1] += ' ' + s; else if (last === 'e') q.e += '\n' + s; else q.q += '\n' + s;
  }
  return out.filter((x) => x.q && x.c.length >= 2).map((x) => Object.assign(x, { a: x.a < x.c.length ? x.a : -1 }));
}
/* choices on one line or one a line, in their order from the one that is due */
function shuChoices(s, idx, from) {
  const re = /(^|\s)([กขคงจ]|[A-Ea-e])[.)]\s*/g, at = []; let m, want = from || 0;
  while ((m = re.exec(s))) if (idx(m[2]) === want) { at.push([m.index + m[1].length, re.lastIndex]); want++; }
  if (!at.length || (!from && at.length < 2 && at[0][0] > 0)) return null;
  return { q: s.slice(0, at[0][0]).trim(), c: at.map((p, i) => s.slice(p[1], i + 1 < at.length ? at[i + 1][0] : s.length).trim()).filter(Boolean) };
}
async function shuBank(f, box) {
  const L = shuQs(await sriText(f)); if (!L.length) { $('#eqQ').value = (await sriText(f)).trim().slice(0, 4000); SHU.qs = { L: [], i: 0, f, box }; toast('ไม่พบตัวเลือก ก ข ค ง ใส่เป็นโจทย์ให้แล้ว เติมตัวเลือกเอง', 4000); shuGlow($('#eqQ')); return; }
  SHU.qs = { L, i: 0, f, box }; shuNext(); shuPaint();
}
function shuNext() {
  const Q = SHU.qs; if (!Q || !$('#eqQ')) return; let p = $('#shuq'); if (p) p.remove(); const q = Q.L[Q.i]; if (!q) return;
  $('#eqQ').value = q.q; $('#eqE').value = q.e; const put = (a) => { const rest = q.c.filter((_, i) => i !== a); $('#eqA0').value = a < 0 ? '' : q.c[a]; [1, 2, 3].forEach((i) => { $('#eqA' + i).value = a < 0 ? '' : rest[i - 1] || ''; }); }; put(q.a);
  p = document.createElement('div'); p.id = 'shuq'; p.className = 'note'; const t = document.createElement('div'); p.appendChild(t); t.append(document.createTextNode('ข้อ ' + (Q.i + 1) + ' จาก ' + Q.L.length + ' '));
  const say = document.createElement('span'); say.textContent = q.a < 0 ? 'ไม่มีเฉลยมาด้วย แตะตัวเลือกที่ถูก' : 'ตรวจแล้วแตะ เก็บโจทย์นี้'; t.appendChild(say);
  if (q.a < 0) { const r = document.createElement('div'); r.className = 'shuq'; q.c.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.c = ''; b.textContent = 'กขคงจ'[i] + '. ' + c; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { put(i); r.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); say.textContent = 'ตรวจแล้วแตะ เก็บโจทย์นี้'; }; r.appendChild(b); }); p.appendChild(r); }
  Q.box.appendChild(p); shuGlow(p);
}
/* a question of the form was kept: the next one comes, and with the last the thing has been used */
function shuKept() { const Q = SHU.qs; if (!Q) return; Q.i++; if (Q.i >= Q.L.length) { SHU.qs = null; const p = $('#shuq'); if (p) p.remove(); if (Q.f.sri) sriDrop(Q.f.sri); } else shuNext(); }

/* ---- told to the companion ---- */
const SHO_CAME = /(?:ที่|ซึ่ง)?\s*(?:เพิ่ง|พึ่ง)?\s*(?:ส่ง|แชร์)(?:มา|เข้ามา|เข้าแอป|มาให้|เข้า)(?:เมื่อกี้|เมื่อกี๊|เมื่อสักครู่|ล่าสุด|แล้ว)?|ที่(?:เพิ่ง|พึ่ง)?ได้(?:รับ)?มาจากแอปอื่น|ที่มาจาก(?:แอปอื่น|ไลน์|line)|(?:i |just |i just )?(?:sent|shared) (?:in|here|over|me)|(?:i(?:'ve)? |just |i just )(?:sent|shared)/i;
const SHO_ASK = /ตรงไหน|ที่ไหน|อยู่ไหน|ไหน(?:ดี|ไป)|ไหม|มั้ย|มั๊ย|หรือเปล่า|รึเปล่า|หรือยัง|รึยัง|ทำไม|ยังไง|อย่างไร|ใคร|เมื่อไร|เมื่อไหร่|กี่|อะไรบ้าง|คืออะไร|\?|^(?:why|who|when|how|did|do|does|is|are|what)\b/i;
const SHO_NOT = /ไม่ต้อง|อย่า|ห้าม|ยังไม่|ไม่ได้|ครู(?:เพิ่ง|พึ่ง)?ส่งมา|เพื่อน(?:เพิ่ง|พึ่ง)?ส่งมา|แม่ส่งมา|เขาส่งมา|don't|do not/i;
const SHO_KIND = [['pdf', /pdf|พีดีเอฟ/i], ['vid', /วิดีโอ|วีดีโอ|คลิป|video|clip/i], ['aud', /เสียง|audio|sound/i], ['csv', /ตาราง|ข้อมูล|excel|เอ็กเซล|csv|table|data/i], ['link', /ลิงก์|ลิงค์|เว็บ|บทความ|link/i], ['img', /รูป|ภาพ|picture|photo|image/i], ['txt', /ข้อความ|เนื้อหา|text|words/i], ['*', /ไฟล์|ของ|อัน|สิ่ง|โจทย์|รายชื่อ|file|thing|one\b/i]];
/* [function, what is asked, the kinds it is said of] in the order they are tried */
const SHO_DO = [
  ['hw', /(?:ใส่|แนบ|ส่ง|เอา|ใช้).*(?:ใน|กับ|เข้า|เป็น|ลง)\s*(?:การบ้าน|งานที่ส่ง|งานของฉัน|งานครู|ข้อ(?:ที่)?\s*\d+)|แนบ.*(?:การบ้าน|ส่งครู)|(?:attach|put|add).*(?:homework|assignment)/i, 'img pdf txt'],
  ['roster', /(?:รายชื่อ|ชื่อนักเรียน)|class list|roster/i, 'csv txt'],
  ['pq', /แยก.*(?:โจทย์|ข้อ|แบบฝึก)|(?:โจทย์|ข้อสอบ|แบบฝึก).*(?:เข้า|ใส่|ลง|เก็บ).*คลัง|split.*question|question.*bank/i, 'pdf img txt'],
  ['s3', /สามมิติ|3\s*มิติ|3\s*d\b|ถอดแบบ/i, 'img'], ['board', /กระดาน|ดึง(?:ให้)?ตรง|ทำให้ตรง|(?:white)?board/i, 'img'],
  ['cut', /(?:ตัด|ลบ|เอา).*(?:พื้นหลัง|ฉากหลัง|แบ็กกราวด์)(?:ออก)?|ไดคัท|cut.*background|remove.*background/i, 'img'],
  ['vid', /วิเคราะห์|หาความเร็ว|วัดความเร็ว|จับการเคลื่อนที่|analy[sz]e|track/i, 'vid'], ['meas', /วัด|ไม้บรรทัด|measure/i, 'img'],
  ['stats', /สถิติ|ค่าเฉลี่ย|statistic|average/i, 'csv'], ['data', /กราฟ|พล็อต|plot|graph|chart/i, 'csv'],
  ['mind', /ผัง|แผนผัง|มายด์แมพ|สรุป|mind ?map|summar/i, 'txt'], ['cite', /อ้างอิง|บรรณานุกรม|cite|reference/i, 'link'],
  ['lay', /วาง|แปะ|(?:ใส่|ลง|เอา|เพิ่ม).*(?:หน้า(?:นี้|กระดาษ|สมุด)?|ตรงนี้|สมุด|กระดาษ)|นำเข้า|แทรก|put|paste|place|insert|import/i, 'img pdf csv txt vid aud link']
];
function shuOrder(text) {
  const t = String(text || '').replace(/[\u200B\u2060]/g, '').replace(/\s+/g, ' ').trim(); if (!t || t.length > 90 || !SHO_CAME.test(t) || SHO_NOT.test(t)) return null;
  const k0 = SHO_KIND.find((x) => x[1].test(t.replace(SHO_CAME, ' '))); if (!k0) return null;
  const polite = t.replace(/(?:ให้|ได้)?(?:หน่อย)?(?:ได้)?(?:ไหม|มั้ย|มั๊ย)\s*(?:ครับ|คะ|ค่ะ|นะ|จ๊ะ)?\s*\??$/, ''); if (SHO_ASK.test(polite) && !/^(?:ช่วย|เอา|can you|could you)/i.test(t)) return null; if (SHO_ASK.test(polite.replace(/^(?:can|could) you /i, ''))) return null;
  /* a request begins with what to do: "the picture I sent is pretty" does not */
  if (!/^(?:เฮ้ |นี่ |โอเค |งั้น|ช่วย|ขอ|รบกวน|เอา|ใส่|แนบ|แยก|ทำ|สร้าง|ตัด|ลบ|ดึง|วัด|วาง|แปะ|แทรก|นำ|ใช้|วิเคราะห์|หา|จับ|พล็อต|สรุป|อ้างอิง|เพิ่ม|เก็บ|ถอด|ส่ง|เปลี่ยน|แปลง|เปิด|please |can you |could you |make |put |attach |add |split |cut |remove |measure |analy|track |plot |graph |place |paste |insert |import |turn |use |summar|cite |straighten )/i.test(t) && !/^(?:รูป|ภาพ|ไฟล์|pdf|ตาราง|คลิป|วิดีโอ|ข้อความ|ลิงก์|โจทย์|รายชื่อ)[^ ]{0,24}\s*(?:ทำ|เอา|ใส่|แนบ|แยก|วาง|ตัด|วัด|ช่วย)/i.test(t)) return null;
  const rest = t.replace(SHO_CAME, ' '); for (const [id, re, ks] of SHO_DO) { if (!re.test(rest)) continue; const L = ks.split(' '); if (k0[0] !== '*' && !L.includes(k0[0]) && !(id === 'pq' && k0[0] === 'csv')) { if (id === 'roster' || id === 'data' || id === 'stats') { if (k0[0] !== 'img') return { f: id, k: L }; } continue; } return { f: id === 'pq' && k0[0] === 'txt' ? 'bank' : id, k: k0[0] === '*' ? L : [k0[0]] }; }
  return null;
}
async function shuSay(text) {
  if (!sriOn() || S.present || S.show) return null; const o = shuOrder(text); if (!o) return null;
  const r = SRI.tray.slice().reverse().find((x) => o.k.includes(x.k)); if (!r) return { say: SRI.tray.length ? 'ไม่พบของแบบนั้น ในของที่ส่งเข้ามา' : 'ยังไม่มีของที่ส่งเข้ามา ส่งจากปุ่มแชร์ของแอปอื่นได้เลย' };
  if (o.f === 'hw') {
    const H = [...SHU.hosts.values()].find((x) => x.o.hw && shuSeen(x.host) && shuFits(r, x)); if (H) { await shuTake(H, r); return { say: 'แนบให้แล้ว ตรวจก่อนส่งนะ', act: 'happy' }; }
    return { say: shuPupil() ? 'เปิดงานที่จะส่งก่อน แล้วของที่ส่งมาจะขึ้นให้แตะแนบ' : 'แนบได้ตอนเปิดงานที่จะส่ง ของที่ส่งมาจะขึ้นใต้ปุ่มแนบไฟล์' };
  }
  if (o.f === 'lay') { if (!(await sriSeen())) { sriLay([r], null, true); return { say: 'วางให้แล้ว', act: 'happy' }; } sriAsk([r]); return { say: 'มีคนดูอยู่ แตะ วางบนหน้านี้ เมื่อพร้อม' }; }
  let id = o.f; if (id === 'pq' && r.k === 'txt') id = 'bank'; const F = SHF[id]; let may = false; try { may = F.may(); } catch (e) { may = false; }
  if (!may) return { say: shuOwn() ? 'ส่วนนี้ใช้ในสมุดนี้ไม่ได้' : 'สมุดนี้เป็นของผู้นำเสนอ เปิดสมุดของตัวเองก่อนนะ' };
  setTimeout(() => shuRun(id, r), 60); return { say: 'เปิดให้แล้ว ดูแล้วแตะต่อได้เลย', act: 'happy' };
}

/* ---- out: files other apps can work with ---- */
const shuCsv = (rows) => new Blob(['\ufeff' + rows.map((r) => r.map((v) => (typeof v === 'number' ? v : '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"')).join(',')).join('\r\n')], { type: 'text/csv' });
/* the cells of a table box; maths and bold marks left out of the cells */
function shuCells(md) { return String(md || '').split('\n').filter((l) => /^\s*\|.*\|\s*$/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l)).map((l) => l.trim().slice(1, -1).split('|').map((c) => c.trim().replace(/\u2223/g, '|').replace(/\*\*([^*]+)\*\*/g, '$1'))); }
/* the kind of a box of the page */
function shuBox(it) {
  if (!it) return ''; if (!it.type || it.type === 'text') return shuCells(it.md).length > 1 ? 'csv' : 'txt'; if (it.type === 'graph' || it.type === 'lab' || it.type === 'img') return it.type; if (it.type === 'video') return 'vid';
  if (it.type === 'svg') return it.maker ? 'code' : it.solid ? 'solid' : it.circ || it.mag || it.fluid || it.flo || it.liv || it.mov || it.body || it.nmd || it.proto ? 'model' : 'svg'; return 'model';
}
/* [what it is called, () => the files] of the selection */
function shuFiles(its) {
  const out = [], one = its.length === 1 ? its[0] : null, k = shuBox(one); if (!one) return out; const base = expBase().replace(/\.\w+$/, '');
  if (k === 'csv') out.push(['เป็นไฟล์ตาราง CSV', async () => [{ name: base + '.csv', blob: shuCsv(shuCells(one.md)) }]]);
  if (k === 'lab' && Array.isArray(one.rows)) out.push(['เป็นไฟล์ตาราง CSV', async () => { const h = (n, u) => String(n || '') + (u ? ' (' + u + ')' : ''), n = Math.max(1, ...one.rows.map((r) => r.length - 1)); return [{ name: base + '.csv', blob: shuCsv([[h(one.xn || 'x', one.xu)].concat(Array.from({ length: n }, (_, i) => h(one.yn || 'y', one.yu) + (n > 1 ? ' ' + (i + 1) : '')))].concat(one.rows.map((r) => r.map((v) => (v === '' || v == null || !isFinite(+v) ? '' : +v))))) }]; }]);
  if (k === 'graph') out.push(['เป็นไฟล์ตาราง CSV', async () => { await loadLib('math'); return [{ name: base + '.csv', blob: shuCsv(shuCurve(one)) }]; }]);
  if (k === 'svg' && one.svg) out.push(['เป็นไฟล์ SVG', async () => { const s = cleanSvg(one.svg) || ''; return [{ name: base + '.svg', blob: new Blob([/\sxmlns=/.test(s) ? s : s.replace(/<svg/, '<svg xmlns="http://www.w3.org/2000/svg"')], { type: 'image/svg+xml' }) }]; }]);
  if (k === 'code') out.push(['เป็นไฟล์โค้ด', async () => { await need('maker'); const o = MODEV.maker('bvExport')(MODEV.maker('bvClean')(one.maker)); if (o.err) { toast('แก้บรรทัดที่ผิดก่อน แล้วส่งออกอีกครั้ง', 3500); return []; } return [{ name: base.replace(/\s+/g, '_') + '.' + o.ext, blob: new Blob([o.text], { type: 'text/plain;charset=utf-8' }) }]; }]);
  return out;
}
/* the values a graph draws, as it stands with its sliders */
function shuCurve(g) {
  const sc = {}; for (const [n, p] of Object.entries(g.params || {})) sc[n] = +p.v; const x0 = +g.x0, x1 = +g.x1, N = 200, X = g.xvar || 'x', r6 = (v) => (isFinite(v) ? +(+v).toPrecision(8) : ''), codes = (g.exprs || []).map((e) => { try { return compileExpr(e).code; } catch (e2) { return null; } });
  const rows = [[g.xl || X].concat((g.exprs || []).map((e, i) => (codes.length === 1 && g.yl ? g.yl : 'y' + (codes.length > 1 ? i + 1 : '') + ' = ' + e)))];
  for (let i = 0; i <= N; i++) { const x = +(x0 + (x1 - x0) * i / N).toPrecision(10); sc[X] = x; rows.push([x].concat(codes.map((c) => (c ? r6(evalAt(c, sc)) : '')))); }
  return rows;
}
async function shuGive(make) { const FL = floatLine('กำลังเตรียมไฟล์'); let F = []; try { F = await make(); } catch (e) { toast('เตรียมไฟล์ไม่สำเร็จ', 3000); } finally { FL(); } if (F.length) { if (expToOn()) expToSheet(F, 'ไฟล์'); else saveFile(F[0].name, F[0].blob); } }
/* a table for a program that reads cells out of what is pasted (Excel, Docs, Word on a computer) */
function shuHtml(its) { const T = its.length === 1 ? shuCells(its[0].md) : []; return T.length > 1 ? '<table>' + T.map((r, i) => '<tr>' + r.map((c) => (i ? '<td>' : '<th>') + esc(c) + (i ? '</td>' : '</th>')).join('') + '</tr>').join('') + '</table>' : ''; }
/* who made the pictures goes with them */
const shuBy = (its) => [...new Set(its.filter((i) => i.credit).map((i) => String(i.credit)))].join('\n');

