/* BURIN part: buy (loaded when first used) */
/* ---------- buying a plan in the app (task 4.4) ----------
   Only in the installed apps (BurinShell.storeBuy: StoreKit 2 on the iPad and iPhone, Play Billing on Android), signed in
   to the cloud of the site, with plans on (config.js plans: true, switch "plans") and the switch "buy" on.
   The store sells; the server function "store" (supabase/functions/store) asks the store itself and writes the plan of
   the account; the page only carries what the store gave it to that function and then reads the plan again (planLoad).
   The plan belongs to the account, so every device signed in with it has it, the website on a computer as well.
   What a purchase gives is never decided here.
   - buyStart(product): buy one product (the plans page of task 4.3 calls it)
   - buySync(manual): send what the store says this person owns (restore purchases; quietly when the app opens and when
     the store tells of a purchase that finished by itself, such as one paid later at a shop)
   - buyCard(box): the lines under the plan in the account sheet: restore purchases, more space for those who bought once,
     and on the website: where to buy */
const BUY = { busy: false, info: null };
const BUY_P = 'com.burinwebapp.burin.';
const BUY_SPACE = BUY_P + 'space20.year';
const buyShell = () => { const sh = window.BurinShell; return sh && typeof sh.storeBuy === 'function' && typeof sh.storeOwned === 'function' ? sh : null; };
const buyKey = () => 'tp-buy-' + ((CLOUD.user && CLOUD.user.id) || '');
/* bought once for real (not a test purchase, which has an end): the yearly space is for these */
const buyLife = () => PLAN.paid === 'creator' && !PLAN.until && (PLAN.source === 'apple' || PLAN.source === 'google');

async function buyToken() {
  try { const r = await CLOUD.client.auth.getSession(); return (r && r.data && r.data.session && r.data.session.access_token) || ''; } catch (e) { return ''; }
}
/* to the server function; null when it cannot be reached */
async function buySend(body) {
  const tok = await buyToken(); if (!tok) return null;
  const url = String(CLOUD.cfg.url || '').replace(/\/+$/, '') + '/functions/v1/store/verify';
  try {
    const r = await Promise.race([
      fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok, apikey: CLOUD.cfg.key || '' }, body: JSON.stringify(body) }),
      new Promise((res, rej) => setTimeout(() => rej(new Error('timeout')), 25000))
    ]);
    const j = await r.json().catch(() => null);
    return r.ok && j && j.ok ? j : (j && j.error ? j : null);
  } catch (e) { return null; }
}
/* what the store gave, in the shape the server function takes */
function buyBody(r) {
  if (!r) return null;
  if (r.store === 'apple') { const tx = Array.isArray(r.tx) ? r.tx : (r.tx ? [r.tx] : []); return tx.length ? { store: 'apple', tx: tx.slice(0, 20) } : null; }
  if (r.store === 'google') {
    const items = Array.isArray(r.items) ? r.items : (r.token ? [{ product: r.product, token: r.token }] : []);
    const ok = items.filter((x) => x && x.token && x.product && x.state !== 'pending').map((x) => ({ product: String(x.product), token: String(x.token) }));
    return ok.length ? { store: 'google', items: ok.slice(0, 20) } : null;
  }
  return null;
}
/* the server has them: StoreKit may let the transactions go (Google: acknowledged by the server already) */
function buyDone(body, ans) {
  const sh = buyShell(); if (!sh || !body || !ans || !Array.isArray(ans.done)) return;
  if (body.store === 'apple' && typeof sh.storeDone === 'function') {
    /* a store error is sent again later; everything else is settled (owned by another account stays there for good) */
    const ok = ans.done.every((d) => !d.error || d.error === 'owned' || d.error === 'bundle' || d.error === 'product');
    if (ok) Promise.resolve(sh.storeDone(body.tx)).catch(() => {});
  }
}
async function buyAfter() {
  await planLoad(true).catch(() => {});
  if (typeof ppSubs === 'function') await ppSubs().catch(() => {});
  /* AI เสริม (task 3.3): what is left this month comes with the next look */
  if (typeof baiLoad === 'function') await baiLoad(true);
  if (PLAN.redraw) PLAN.redraw();
  /* the plans page, when it is open (planpage.js, the same part) */
  if (typeof ppRefresh === 'function') ppRefresh();
}

/* o: { replace: the plan subscription this one takes the place of, mode: 'now' or 'later' } (planpage.js decides).
   App Store changes a plan in its subscription group by itself; Google Play needs to be told which one it replaces,
   or it starts a second subscription and charges both */
async function buyStart(product, o) {
  const sh = buyShell();
  if (!sh || !buyOn()) { toast('ซื้อแผนได้ในแอป BURIN บน iPad iPhone และ Android', 4000); return; }
  if (BUY.busy) return; BUY.busy = true;
  const FL = floatLine('กำลังเปิดหน้าซื้อของร้าน');
  let r = null;
  try { r = await sh.storeBuy({ product, account: CLOUD.user.id, replace: (o && o.replace) || '', mode: (o && o.mode) || '' }); } catch (e) { r = { state: 'failed' }; } finally { FL(); }
  try {
    const st = r && r.state;
    if (st === 'cancelled') return;
    if (st === 'other') { toast('การสมัครแผนเดิมไม่ได้อยู่ในบัญชี Google ที่เปิดอยู่ในเครื่องนี้ สลับเป็นบัญชี Google ที่ใช้ซื้อใน Google Play แล้วลองอีกครั้ง ร้านยังไม่ได้เก็บเงิน', 8000); return; }
    if (st === 'pending') { toast('รอการชำระเงินจากร้าน เมื่อชำระแล้วแผนจะเปิดให้เอง', 6000); return; }
    if (st === 'owned') { await buySync(true); return; }
    const body = st === 'ok' ? buyBody(r) : null;
    if (!body) { toast('ซื้อไม่สำเร็จ ร้านยังไม่ได้เก็บเงิน ลองอีกครั้ง', 5000); return; }
    const W = floatLine('กำลังเปิดแผนให้บัญชีนี้');
    let ans = null;
    try { ans = await buySend(body); } finally { W(); }
    buyTell(body, ans, true, product);
  } finally { BUY.busy = false; }
}
/* say what happened, in plain Thai */
function buyTell(body, ans, bought, product) {
  if (!ans || !Array.isArray(ans.done)) {
    toast(bought ? 'ร้านรับการซื้อแล้ว แต่ยังส่งถึงเซิร์ฟเวอร์ไม่ได้ แอปจะส่งให้เองเมื่อเปิดครั้งหน้า หรือกด กู้คืนการซื้อ ในแผ่นบัญชี' : 'ยังติดต่อเซิร์ฟเวอร์ไม่ได้ ลองอีกครั้งเมื่อต่ออินเทอร์เน็ต', 8000);
    return false;
  }
  buyDone(body, ans);
  const bad = ans.done.filter((d) => d.error), good = ans.done.filter((d) => !d.error);
  if (bad.some((d) => d.error === 'owned')) toast('การซื้อนี้เป็นของบัญชี BURIN อื่นที่ใช้ Apple ID หรือบัญชี Google เดียวกัน เข้าระบบบัญชีนั้นเพื่อใช้แผน', 8000);
  else if (good.length) {
    buyAfter().then(() => {
      if (/\.ai\.(month|year)$/.test(product || '')) { toast(BAI.st && BAI.st.paid ? 'บัญชีนี้มี AI เสริมแล้ว ใช้ AI ของ BURIN ได้มากขึ้นทุกเครื่องที่เข้าระบบด้วยบัญชีนี้' : 'ส่งการซื้อถึงเซิร์ฟเวอร์แล้ว AI เสริมจะใช้ได้เมื่อเซิร์ฟเวอร์ยืนยันกับร้าน', 6000); return; }
      const p = planNow();
      toast(p !== 'free' ? 'บัญชีนี้ได้แผน ' + PLAN_NAMES[p] + ' แล้ว ใช้ได้ทุกเครื่องที่เข้าระบบด้วยบัญชีนี้ รวมเว็บบนคอม' : 'ส่งการซื้อถึงเซิร์ฟเวอร์แล้ว แต่ไม่มีแผนที่ยังใช้ได้ (หมดอายุหรือคืนเงินแล้ว)', 6000);
    });
  } else if (bad.length) toast('เซิร์ฟเวอร์ยังตรวจการซื้อกับร้านไม่ได้ ลองอีกครั้งภายหลัง', 6000);
  return true;
}
/* what this person owns in the store, sent to the server: manual is the button (asks the store first, may ask for the
   password); quietly at start only when something new is there or a day has passed */
async function buySync(manual, fresh) {
  const sh = buyShell(); if (!sh || !buyOn()) return;
  let r = null;
  try { r = await sh.storeOwned({ sync: !!manual }); } catch (e) { r = null; }
  const body = buyBody(r);
  if (!body) { if (manual) toast('ไม่พบการซื้อในบัญชีร้านนี้ ถ้าเคยซื้อด้วย Apple ID หรือบัญชี Google อื่น ให้เข้าระบบร้านด้วยบัญชีนั้นก่อน', 7000); return; }
  const sig = JSON.stringify(body);
  if (!manual && !fresh) {
    let last = null; try { last = JSON.parse(store_ls.get(buyKey()) || 'null'); } catch (e) { last = null; }
    if (last && last.sig === sig && now() - (+last.at || 0) < 864e5) return;
  }
  const FL = manual ? floatLine('กำลังกู้คืนการซื้อ') : () => {};
  let ans = null;
  try { ans = await buySend(body); } finally { FL(); }
  if (ans && Array.isArray(ans.done)) store_ls.set(buyKey(), JSON.stringify({ sig, at: now() }));
  if (manual) buyTell(body, ans, false);
  else if (ans && Array.isArray(ans.done)) { buyDone(body, ans); if (ans.done.some((d) => !d.error)) buyAfter(); }
}

/* the subscriptions page of the store: only the store cancels a subscription, turns renewing back on or undoes a change
   waiting for the next renewal. An app built before this answers nothing: say where it is */
async function buyManage(product) {
  const sh = buyShell(), and = sh && sh.platform === 'android';
  const where = and ? 'เปิดแอป Google Play แตะรูปโปรไฟล์ แล้วเลือก การชำระเงินและการสมัครใช้บริการ แล้วเลือก การสมัครใช้บริการ' : 'เปิดการตั้งค่าของเครื่อง แตะชื่อของคุณ แล้วเลือก การสมัครสมาชิก';
  if (!sh || typeof sh.storeManage !== 'function') { toast(where, 8000); return false; }
  let r = null;
  try { r = await sh.storeManage({ product: product || '' }); } catch (e) { r = null; }
  if (!r || r.state !== 'shown') { toast(where, 8000); return false; }
  /* back from the store: what changed there comes with the next look */
  setTimeout(() => { buySync(false, true).catch(() => {}); }, 1500);
  return true;
}

function buyStyle() {
  if ($('#buyStyle')) return;
  const s = document.createElement('style'); s.id = 'buyStyle';
  s.textContent = '.buyrow { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 0; }\n.buyrow .btn { min-height: 44px; }\n'
    + '.buynote { font-size: 13px; color: var(--muted); line-height: 1.6; margin-top: 6px; }\n.buynote .nw { white-space: nowrap; }';
  document.head.appendChild(s);
}
/* the lines under the plan in the account sheet */
function buyCard(box) {
  buyStyle();
  const old = box.querySelector('.buyarea'); if (old) old.remove();
  const a = document.createElement('div'); a.className = 'buyarea'; box.appendChild(a);
  const sh = buyShell();
  if (!sh) {
    a.innerHTML = '<div class="buynote">ซื้อแผนได้ในแอป <span class="nw">BURIN</span> บน <span class="nw">iPad</span> <span class="nw">iPhone</span> และ <span class="nw">Android</span> แล้วเข้าระบบด้วยบัญชีนี้ แผนใช้ได้ทุกเครื่องที่เข้าระบบด้วยบัญชีนี้ รวมเว็บบนคอม</div>';
    return;
  }
  const row = document.createElement('div'); row.className = 'buyrow'; a.appendChild(row);
  const btn = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = t; b.onclick = f; row.appendChild(b); return b; };
  if (buyLife()) {
    const sp = btn('ซื้อพื้นที่เพิ่ม 20\u00a0GB ต่อปี', () => buyStart(BUY_SPACE));
    sp.id = 'bBuySpace';
    Promise.resolve(BUY.info || sh.storeInfo([BUY_SPACE])).then((l) => {
      BUY.info = l; const p = (l || []).filter((x) => x.id === BUY_SPACE)[0];
      if (p && p.price && sp.isConnected) sp.textContent = 'ซื้อพื้นที่เพิ่ม 20\u00a0GB ต่อปี ' + ppShow(p.price);
    }).catch(() => {});
  }
  btn('กู้คืนการซื้อ', () => buySync(true)).id = 'bBuyRestore';
  const n = document.createElement('div'); n.className = 'buynote';
  /* the names of menus and stores stay on one line */
  n.innerHTML = sh.platform === 'android' ? 'ยกเลิกหรือจัดการการสมัครได้ใน <span class="nw">Google Play</span> หัวข้อ <span class="nw">การชำระเงินและ</span><span class="nw">การสมัครใช้บริการ</span>' : 'ยกเลิกหรือจัดการการสมัครได้ในการตั้งค่าของเครื่อง แตะชื่อของคุณ แล้วเลือก <span class="nw">การสมัครสมาชิก</span>';
  a.appendChild(n);
}

/* ---------- the plans page (task 4.3, switch "planpage"; built after buy.js in the part "buy") ----------
   The three plans side by side (free, presenter, creator) with what each gives, monthly or yearly, the plan of this
   account marked. In the installed apps the prices come from the store (storeInfo, in the person's own currency and
   with the free trial the store offers this person) and the buttons buy through buyStart (buy.js). On the website there
   is no button and no link to a store (the stores do not allow pointing elsewhere to pay); it says to buy in the app and
   that the plan then works here with the same account. The first-edition offer (bought once) shows while store_offer()
   says some are left and the date has not passed. What the stores want next to a subscription: the price and period,
   that it renews by itself until cancelled, how to cancel, the terms and the privacy policy.
   Also here: a word before a plan given for a time ends (7 days and 1 day before, once each), so nobody is surprised;
   a store subscription renews by itself, so it is not warned (the store tells its own people). */
const PP_P = 'com.burinwebapp.burin.';
/* the plans and what each gives (PLAN.md step 4, Plans and prices); the price in baht when the store does not say */
const PP_PLANS = [
  { id: 'free', name: 'เริ่มต้น', price: 'ฟรี', who: 'เข้าร่วมห้องและจดบันทึก',
    cmp: ['3\u00a0เล่ม เล่มละ 300\u00a0หน้า', 'ใช้ได้เครื่องเดียว', '10\u00a0คน ครั้งละ 30\u00a0นาที', 'การบ้าน 1\u00a0ห้อง เปิดรับ 3\u00a0งาน', '3\u00a0แบบต่อสมุด สัตว์ 5\u00a0ชนิด'],
    has: ['รับสมุดจากผู้นำเสนอ ไม่จำกัดเล่ม เขียนบนหน้านั้นได้', 'สมุดของตัวเอง 3\u00a0เล่ม เล่มละ 300\u00a0หน้า รวมหน้า PDF', 'ส่งการบ้าน ทำแบบฝึก เข้าห้องเรียนสด', 'ใช้ได้เครื่องเดียว', 'AI ที่เชื่อมเอง กราฟ ตาราง ตรวจหน่วย แก้สมการ', 'ถ่ายโจทย์หรือกระดาน ให้ AI อ่านและเฉลย', 'สอนห้องสดไม่เกิน 10\u00a0คน ครั้งละ 30\u00a0นาที', 'การบ้าน 1\u00a0ห้อง เปิดรับ 3\u00a0งาน', 'แบบจำลอง 3\u00a0แบบต่อสมุด สัตว์ 5\u00a0ชนิด'] },
  { id: 'learner', name: 'ผู้เรียน', month: 49, year: 490, who: 'เรียนเองและสร้างสรรค์เอง',
    cmp: ['ไม่จำกัดเล่มและหน้า', '2\u00a0เครื่อง ซิงก์ 2\u00a0GB', '10\u00a0คน ครั้งละ 30\u00a0นาที', 'ฝึกเองจากคลังข้อสอบ', 'ไม่จำกัด สัตว์ครบ 87\u00a0ชนิด คนอื่นเห็นเป็นภาพนิ่ง'],
    has: ['ทุกอย่างของแผนเริ่มต้น', 'สมุดของตัวเองไม่จำกัด ไม่จำกัดหน้า เพิ่มหน้าในสมุดของผู้นำเสนอได้', 'ใช้ได้ 2\u00a0เครื่อง ซิงก์ 2\u00a0GB', 'วิธีทำ ระดับพลังงาน รูปจากตัวเลข และโครงสร้างสารที่แอปคำนวณเอง', 'แบบฝึกที่ทำให้ตัวเองจากคลังข้อสอบ ถ่ายกระดานให้ AI อ่าน', 'แบบจำลองไม่จำกัด สัตว์ครบ 87\u00a0ชนิด สัตว์เดินบนหน้า สตอรี่บอร์ด AR', 'งานที่สร้างเคลื่อนที่ได้ในสมุดของตัวเอง ส่งให้คนอื่นเห็นเป็นภาพนิ่ง', 'เครื่องมือสอนเท่าแผนเริ่มต้น'] },
  { id: 'presenter', name: 'ผู้นำเสนอ', month: 99, year: 890, who: 'สอนหรือนำเสนอทุกสัปดาห์',
    cmp: ['ไม่จำกัดเล่มและหน้า', '3\u00a0เครื่อง ซิงก์ 5\u00a0GB', 'ไม่จำกัดเวลา มีจอผู้ชม', 'ชุดโจทย์ คลังข้อสอบ ตรวจอัตโนมัติ', '3\u00a0แบบต่อสมุด สัตว์ 5\u00a0ชนิด'],
    has: ['ทุกอย่างของแผนเริ่มต้น', 'สมุดและหน้าไม่จำกัด ใช้ได้ 3\u00a0เครื่อง ซิงก์ 5\u00a0GB', 'จอผู้ชมและจอแสดงผลของห้อง', 'ห้องสดไม่จำกัดเวลา ห้องและงานไม่จำกัด', 'ชุดโจทย์ แบบฝึก คลังข้อสอบ ตรวจอัตโนมัติ', 'ตั้งเวลาเห็นงาน เพิ่มข้อหลังมอบงาน', 'สร้างโจทย์และสไลด์ทั้งเล่ม', 'ระดับพลังงาน รูปจากตัวเลข ชื่อสารเป็นโครงสร้าง'] },
  { id: 'creator', name: 'ผู้สร้างสื่อ', month: 199, year: 1790, who: 'ทำสื่อที่เคลื่อนที่ได้',
    cmp: ['ไม่จำกัดเล่มและหน้า', '3\u00a0เครื่อง ซิงก์ 20\u00a0GB', 'ไม่จำกัดเวลา มีจอผู้ชม', 'ชุดโจทย์ คลังข้อสอบ ตรวจอัตโนมัติ', 'ไม่จำกัด สัตว์ครบ 87\u00a0ชนิด คนอื่นเห็นเคลื่อนที่ได้'], trial: 30,
    has: ['ทุกอย่างของแผนผู้นำเสนอ', 'ซิงก์ 20\u00a0GB', 'แบบจำลองไม่จำกัด สัตว์ครบ 87\u00a0ชนิด', 'สัตว์และภาพเดินบนหน้ากระดาษ', 'สร้างโปรแกรมจากที่เขียน (ใช้ AI\u00a0เสริม หรือ AI ของคุณเอง)', 'พิมพ์โจทย์การเคลื่อนที่ แล้วได้แบบจำลอง', 'สตอรี่บอร์ด คำค้นสื่อ ลองดูในห้องจริง (AR)'] }
];
/* the lines compared on every card, in this order (cmp above); everything else of a plan (has) is under ดูทั้งหมด */
const PP_CMP = ['สมุดของตัวเอง', 'เครื่องและพื้นที่', 'ห้องเรียนสด', 'โจทย์และการบ้าน', 'แบบจำลองและสัตว์'];
/* the learner plan shows with its switch on (owner 2 Dec 2026) */
const ppPlans = () => PP_PLANS.filter((p) => p.id !== 'learner' || flagOn('learner'));
const PP_LIFE = { id: PP_P + 'lifetime', price: 2990 };
/* AI เสริม (task 3.3, owner 2 Dec 2026): more of AI of BURIN each month, with any plan; its own subscription group */
const PP_AI = { month: 39, year: 390 };
const ppAIProd = (per) => PP_P + 'ai.' + per;
const PP = { per: 'year', info: {}, offer: null, subs: null, own: null, acts: [], ask: null, all: false, open: '', mode: '' };
/* ---- changing plans (owner 2 Dec 2026: every case closed) ----
   PP.subs: the purchases of the account as the server knows them (my_store, 012_change.sql): which subscription runs,
   whether it renews, what it changes to at its next renewal. PP.own: the products the store account of this device
   holds (storeOwned), so a plan bought with another Apple ID or Google account is not bought a second time here.
   Every card says what pressing it does: buy, upgrade now, change at the end of the period paid, switch monthly and
   yearly, cancel or resubscribe (only the store does those, buyManage opens its page), or nothing with the reason */
const ppPer = (prod) => (/\.year$/.test(String(prod || '')) ? 'year' : 'month');
const ppWhen = (t) => { const d = Date.parse(t || ''); return isFinite(d) ? ppNw(new Date(d).toLocaleDateString(LOC, { dateStyle: 'long' })) : ''; };
const ppStoreName = (st) => (st === 'google' ? 'Google Play' : 'App Store');
/* devices and space of each plan, as the plan cards say (docs/cloud_setup.md part 3.1) */
const PP_LIM = { free: 'ใช้ได้เครื่องเดียว', learner: 'ใช้ได้ 2\u00a0เครื่อง ซิงก์ 2\u00a0GB', presenter: 'ใช้ได้ 3\u00a0เครื่อง ซิงก์ 5\u00a0GB', creator: 'ใช้ได้ 3\u00a0เครื่อง ซิงก์ 20\u00a0GB' };
async function ppSubs() {
  if (!(CLOUD.client && planCloud())) { PP.subs = []; return; }
  try {
    const r = await Promise.race([Promise.resolve(CLOUD.client.rpc('my_store')), new Promise((res) => setTimeout(() => res(null), 6000))]);
    PP.subs = r && !r.error && Array.isArray(r.data) ? r.data : null;
  } catch (e) { PP.subs = null; }
  ppRefresh();
}
async function ppOwn() {
  PP.own = null;
  const sh = buyShell(); if (!sh || !buyOn()) return;
  try {
    const r = await Promise.race([Promise.resolve(sh.storeOwned({ sync: false })), new Promise((res) => setTimeout(() => res(null), 6000))]);
    /* an app built before this gives ids only: then it cannot be told, and nothing is blocked for it */
    if (r && Array.isArray(r.items)) PP.own = r.items.map((x) => String((x && x.product) || ''));
  } catch (e) { PP.own = null; }
}
/* what the account has now, for every card */
function ppCtx() {
  const sh = buyShell(), app = !!(sh && buyOn()), mine = sh && sh.platform === 'android' ? 'google' : 'apple';
  const subs = PP.subs || [];
  const live = subs.filter((x) => x.kind === 'plan' && x.live).sort((a, b) => (PLAN_RANK[b.plan] || 0) - (PLAN_RANK[a.plan] || 0));
  const cur = live[0] || null;
  const c = { app, mine, cur, plan: planNow(), life: planLife(), pending: subs.some((x) => x.state === 'pending'), block: '', why: '' };
  c.storePlan = PLAN.source === 'apple' || PLAN.source === 'google';
  c.grantUntil = !c.storePlan && c.plan !== 'free' && PLAN.until ? PLAN.until : null;
  c.renewing = live.filter((x) => x.renews !== false);
  if (!app) return c;
  if (PP.subs === null && c.storePlan) c.block = 'unknown';
  else if (c.life) c.block = 'life';
  else if (c.pending) c.block = 'pending';
  else if (cur && cur.store !== mine) c.block = 'store';
  else if (cur && PP.own && PP.own.indexOf(cur.product) < 0) c.block = 'account';
  return c;
}
/* what is lost going from one plan to another: the things of PLAN_NEED, in plain words */
/* things only the owner sees so far (ownerTry in the main file): never named to a customer as something a plan gives or
   takes away. Take the name out of here when it opens for everyone */
const PP_SOON = {}; /* programs opened to customers 28 Dec 2026 */
function ppLost(from, to) {
  const out = [];
  Object.keys(PLAN_NEED).forEach((k) => { if (!PP_SOON[k] && planHas(from, k) && !planHas(to, k)) { const t = PLAN_NEED[k][1]; if (out.indexOf(t) < 0) out.push(t); } });
  return out;
}
/* what pressing a card does; null: no button */
function ppAct(p, c) {
  if (!c.app || c.block) return null;
  const cur = c.cur, ios = c.mine === 'apple', name = p.name, pr = PLAN_RANK[p.id] || 0;
  if (cur) {
    const cr = PLAN_RANK[cur.plan] || 0, end = ppWhen(cur.until);
    if (p.id === 'free') return { label: 'ยกเลิกการสมัคร', manage: cur.product, ask: { from: cur.plan, to: 'free', end, cancel: true } };
    if (!p.month) return null;
    const prod = ppProd(p.id, PP.per);
    if (cur.next_product && cur.next_product === prod) {
      return ios ? { label: 'ยกเลิกการเปลี่ยนแผน', prod: cur.product, o: {}, note: 'ตอนนี้จะเปลี่ยนเป็นแผนนี้เมื่อ ' + end + ' กดเพื่อใช้แผนเดิมต่อ' }
        : { label: 'ยกเลิกการเปลี่ยนแผนใน Google Play', manage: cur.product, note: 'ตอนนี้จะเปลี่ยนเป็นแผนนี้เมื่อ ' + end };
    }
    if (p.id === cur.plan) {
      if (PP.per === ppPer(cur.product)) {
        if (cur.renews !== false) return null;
        return ios ? { label: 'สมัครต่อ', prod: cur.product, o: {}, note: 'ยกเลิกไว้แล้ว ใช้ได้ถึง ' + end + ' กดเพื่อให้ต่ออายุเหมือนเดิม' }
          : { label: 'สมัครต่อใน Google Play', manage: cur.product, note: 'ยกเลิกไว้แล้ว ใช้ได้ถึง ' + end };
      }
      const toYear = PP.per === 'year', soon = toYear && !ios;
      return { label: toYear ? 'เปลี่ยนเป็นรายปี' : 'เปลี่ยนเป็นรายเดือน', prod, o: { replace: cur.product, mode: soon ? 'now' : 'later' },
        note: soon ? 'มีผลทันที ร้านหักส่วนที่เหลือของรอบเดิมให้' : 'มีผลเมื่อครบรอบ ' + end };
    }
    if (pr > cr) {
      const lost = ppLost(cur.plan, p.id);
      return { label: 'อัปเกรดเป็นแผน' + name, prod, o: { replace: cur.product, mode: 'now' }, note: 'มีผลทันที ร้านหักส่วนที่เหลือของรอบเดิมให้',
        ask: lost.length ? { from: cur.plan, to: p.id, end, now: true } : null };
    }
    return { label: 'เปลี่ยนเป็นแผน' + name, prod, o: { replace: cur.product, mode: 'later' }, note: 'มีผลเมื่อครบรอบ ' + end + ' ใช้แผนเดิมได้จนถึงวันนั้น',
      ask: { from: cur.plan, to: p.id, end } };
  }
  if (!p.month) return null;
  const prod = ppProd(p.id, PP.per), nr = PLAN_RANK[c.plan] || 0, lost = ppLost(c.plan, p.id);
  if (pr > nr) return { label: 'เลือกแผน' + name, prod, o: {}, ask: lost.length ? { from: c.plan, to: p.id, now: true } : null };
  /* a plan given for a time: the store plan to go on with once it ends (charged from the day it is bought) */
  if (c.grantUntil) {
    return { label: 'ซื้อไว้ใช้ต่อ', prod, o: {}, note: 'แผนที่ได้รับใช้ได้ถึง ' + ppWhen(c.grantUntil) + ' ร้านเริ่มเก็บเงินวันที่ซื้อ',
      ask: { from: c.plan, to: p.id, grant: ppWhen(c.grantUntil) } };
  }
  return null;
}
/* the line above the cards when something stops the buttons, or needs doing */
function ppBanner(c) {
  const cur = c.cur, sh = buyShell(), manage = (prod, t) => (c.app && (!cur || cur.store === c.mine) ? '<button type="button" class="btn ppmanage" data-prod="' + esc(prod || '') + '">' + esc(t || 'เปิดหน้าการสมัครของร้าน') + '</button>' : '');
  const box = (t, b) => '<div class="ppnote" role="status"><div>' + t + '</div>' + (b || '') + '</div>';
  let h = '';
  if (c.life && c.renewing.length) {
    const r = c.renewing[0];
    h += box('บัญชีนี้ซื้อขาดแล้ว ได้แผนผู้สร้างสื่อตลอดไป แต่การสมัครแผน' + esc(PLAN_NAMES[r.plan] || '') + ' ใน ' + ppNw(ppStoreName(r.store)) + ' ยังต่ออายุอยู่ ยกเลิกการสมัครนั้นเพื่อไม่ให้ถูกเก็บเงินซ้ำ', r.store === c.mine ? manage(r.product, 'ยกเลิกการสมัครเดิม') : '');
  }
  if (c.app && c.block === 'store' && cur) h += box('แผน' + esc(PLAN_NAMES[cur.plan] || '') + 'ของบัญชีนี้ซื้อผ่าน ' + ppNw(ppStoreName(cur.store)) + ' เปลี่ยนหรือยกเลิกได้ในแอปบนเครื่องที่ใช้ซื้อ ไม่ต้องซื้อซ้ำที่นี่ แผนใช้ได้ทุกเครื่องอยู่แล้ว');
  if (c.app && c.block === 'account' && cur) h += box('แผน' + esc(PLAN_NAMES[cur.plan] || '') + 'ของบัญชีนี้ซื้อด้วย' + (c.mine === 'google' ? 'บัญชี Google อื่น' : ' Apple ID อื่น') + ' เปลี่ยนแผนได้เมื่อเครื่องนี้เข้าบัญชีร้านนั้น ซื้อซ้ำที่นี่จะถูกเก็บเงินสองรายการ', '<button type="button" class="btn" id="bPpRestore2">กู้คืนการซื้อ</button>');
  if (c.app && c.block === 'pending') h += box('มีการซื้อที่รอชำระเงินอยู่ เมื่อชำระแล้วแผนจะเปิดให้เอง ระหว่างนี้ยังซื้อหรือเปลี่ยนแผนไม่ได้ เพื่อไม่ให้ถูกเก็บเงินซ้ำ');
  if (c.app && c.block === 'unknown') h += box('ยังอ่านการสมัครของบัญชีนี้ไม่ได้ ต่ออินเทอร์เน็ตแล้วเปิดหน้านี้อีกครั้งเพื่อเปลี่ยนแผน');
  if (cur && cur.state === 'grace') h += box('ร้านเก็บเงินรอบนี้ไม่สำเร็จ ยังใช้แผนได้ระหว่างที่ร้านลองเก็บอีกครั้ง ตรวจวิธีชำระเงินใน ' + ppNw(ppStoreName(cur.store)), cur.store === c.mine ? manage(cur.product, 'ตรวจวิธีชำระเงิน') : '');
  if (!c.app && cur) h += box('แผนนี้ซื้อผ่าน ' + ppNw(ppStoreName(cur.store)) + ' เปลี่ยนหรือยกเลิกได้ในแอปบนเครื่องที่ใช้ซื้อ');
  return h;
}
/* the state of the plan now, on its card */
function ppStatus(c) {
  const cur = c.cur;
  if (c.life) return 'ซื้อขาดแล้ว ไม่มีวันหมดอายุ';
  if (cur) {
    const end = ppWhen(cur.until);
    if (cur.next_plan) return 'จะเปลี่ยนเป็นแผน' + esc(PLAN_NAMES[cur.next_plan] || '') + ' เมื่อ ' + end;
    if (cur.renews === false) return 'ยกเลิกแล้ว ใช้ได้ถึง ' + end + ' แล้วเป็นแผนเริ่มต้น';
    return 'ต่ออายุอัตโนมัติ ' + end;
  }
  return PLAN.until ? 'ใช้ได้ถึง ' + ppWhen(PLAN.until) : 'ไม่มีวันหมดอายุ';
}
/* asked before a change that takes something away, or costs twice for a while */
function ppAskBox(a) {
  const from = PLAN_NAMES[a.from] || '', to = PLAN_NAMES[a.to] || '', lost = ppLost(a.from, a.to);
  let t = a.cancel ? '<b>ยกเลิกการสมัครแผน' + esc(from) + '</b><br>ยกเลิกได้ในหน้าการสมัครของร้าน ใช้แผน' + esc(from) + 'ได้ถึง ' + a.end + ' แล้วเป็นแผนเริ่มต้น'
    : '<b>' + (a.grant ? 'ซื้อแผน' + esc(to) : 'เปลี่ยนจากแผน' + esc(from) + ' เป็นแผน' + esc(to)) + '</b><br>'
      + (a.grant ? 'แผน' + esc(from) + 'ที่ได้รับใช้ได้ถึง ' + a.grant + ' ร้านเริ่มเก็บเงินวันที่ซื้อ แผนที่ซื้อเริ่มใช้เมื่อแผนที่ได้รับหมด' : a.now ? 'มีผลทันที' : 'มีผลเมื่อครบรอบ ' + a.end);
  if (lost.length) t += '<br>แผน' + esc(a.cancel ? 'เริ่มต้น' : to) + 'ไม่มี<ul>' + lost.map((x) => '<li>' + ppPh(x) + '</li>').join('') + '</ul>';
  t += '<br>' + ppPh((PP_LIM[a.to] || '') + ' สมุดและงานทั้งหมดยังอยู่ ส่วนที่เกินแผนใหม่เปิดและแก้ได้ แต่เพิ่มใหม่ไม่ได้');
  if (a.from === 'learner' && a.to === 'presenter') t += '<br>' + ppPh('อยากได้ทั้งเครื่องมือสอนและแบบจำลอง สัตว์ สตอรี่บอร์ด ให้เลือกแผนผู้สร้างสื่อ');
  return '<div class="ppask" id="ppAsk" role="alertdialog"><div>' + t + '</div><div class="pprow"><button type="button" class="btn solid" id="bPpYes">' + (a.cancel ? 'เปิดหน้าการสมัครของร้าน' : 'ยืนยัน') + '</button><button type="button" class="btn" id="bPpNo">ไม่เปลี่ยน</button></div></div>';
}
function ppGo(act) {
  PP.ask = null;
  const after = () => { if ($('#ppSheet') && !$('#ppSheet').hidden) ppRender(); };
  if (act.manage != null) return buyManage(act.manage).then(after);
  return buyStart(act.prod, act.o).then(after);
}
const ppProd = (plan, per) => PP_P + plan + '.' + per;
const ppBaht = (n) => n.toLocaleString('th-TH') + '\u00a0บาท';
/* an amount in a store currency: baht as the list writes it, any other with its own sign */
function ppMoney(n, cur) {
  if (!cur || cur === 'THB') return Math.round(n).toLocaleString('th-TH') + '\u00a0บาท';
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(n); } catch (e) { return n.toFixed(2) + '\u00a0' + cur; }
}
/* a price from the store: whole baht as the list writes it (฿490.00 is 490 บาท), any other money as the store wrote it */
function ppShow(s) {
  const m = /^\s*(?:฿|THB)\s*([\d,]+)(\.\d+)?\s*$/.exec(String(s || ''));
  return m ? m[1] + (m[2] && +m[2] ? m[2] : '') + '\u00a0บาท' : String(s || '');
}
/* the page for the room it really has (never the unit vw, which an iPad keeps from before a split screen): all plans side
   by side ('row'), two by two on an iPad held upright ('two'), and in half a screen or on a phone a list with one plan
   open ('list'), so that every name and price is seen at once and the button is near */
function ppRoom() {
  const b = $('#ppBody'), d = document.documentElement, w = (b && b.clientWidth) || d.clientWidth - 68, n = ppPlans().length;
  if (w < 640 || d.clientHeight < 500) return 'list';
  return w >= 860 || (n === 3 && w >= 680) ? 'row' : 'two';
}
/* what lines up across the cards beside each other: the same line of every card gets the height of the tallest */
function ppEven() {
  const cs = [...document.querySelectorAll('#ppBody .ppcard')], k = PP.mode === 'row' ? cs.length : PP.mode === 'two' ? 2 : 1;
  const parts = ['.pphead', '.ppsub', '.ppact'].concat(PP_CMP.map((x, i) => '.ppl' + i));
  for (let i = 0; i < cs.length && k > 1; i += k) parts.forEach((q) => {
    const e = cs.slice(i, i + k).map((c) => c.querySelector(q)).filter(Boolean); e.forEach((x) => { x.style.minHeight = ''; });
    const h = Math.max(0, ...e.map((x) => x.getBoundingClientRect().height)); e.forEach((x) => { x.style.minHeight = Math.ceil(h) + 'px'; });
  });
}
/* Thai breaks only at its spaces, everywhere on this page (rule 4; owner 22 Dec 2026: ผู้นำเสนอได้ was cut inside the word):
   every piece between two spaces is kept whole, and only one wider than its own line is let go */
function ppWhole(box) {
  if (UI_LANG !== 'th') return;
  const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), l = []; while (w.nextNode()) l.push(w.currentNode);
  l.forEach((n) => {
    if (!/[ก-๙]/.test(n.data) || n.parentNode.closest('.nw, button.btn, .ppper')) return;
    const f = document.createDocumentFragment();
    n.data.split(/( )/).forEach((s) => { if (!s) return; if (s === ' ') { f.appendChild(document.createTextNode(s)); return; } const e = document.createElement('span'); e.className = 'nw'; e.textContent = s; f.appendChild(e); });
    n.parentNode.replaceChild(f, n);
  });
}
function ppLoose() {
  document.querySelectorAll('#ppBody .nw').forEach((e) => {
    e.style.whiteSpace = ''; let b = e.parentNode; while (b && getComputedStyle(b).display === 'inline') b = b.parentNode;
    if (!b || !b.clientWidth) return;
    const c = getComputedStyle(b); if (e.offsetWidth > b.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) + 1) {
      e.style.whiteSpace = 'normal'; /* let go, though never inside these words (a word joiner between their parts) */
      const t = e.textContent.replace(/ผู้นำเสนอ(ได้)?|ผู้สร้างสื่อ|ของตัวเอง|หน้ากระดาษ|ไม่จำกัด|เริ่มต้น/g, (x) => x.replace(/(ผู้|นำ|สร้าง|ของ|ตัว|หน้า|ไม่|เริ่ม|เสนอ)(?=.)/g, '$1\u2060'));
      if (t !== e.textContent) e.textContent = t;
    }
  });
}
function ppCols() { if (ppRoom() !== PP.mode) ppRender(); else { ppLoose(); ppEven(); } }
/* phrases kept whole on one line, so Thai never breaks inside a name or a number with its unit */
const ppNw = (t) => '<span class="nw">' + esc(t) + '</span>';
/* Thai text that breaks only at its spaces (each phrase whole, as in the start sheet) */
/* only Thai is cut into pieces: other languages are matched and wrapped as whole sentences */
const ppPh = (t) => UI_LANG !== 'th' ? esc(t) : String(t).split(' ').map((w) => (w.length <= 22 ? ppNw(w) : esc(w))).join(' ');
function ppOn() { return flagOn('planpage') && plansOn() && !S.student && !S.present && !S.show && !isStudentSide(); }

function ppStyle() {
  if ($('#ppStyle')) return;
  const s = document.createElement('style'); s.id = 'ppStyle';
  s.textContent = '#ppSheet .panel { width: min(1160px, 100%); }\n'
    + '#ppSheet .pptop { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 24px; margin: 0 0 12px; }\n'
    + '#ppSheet .pplead { color: var(--muted); font-size: 14px; line-height: 1.6; margin: 0; flex: 1 1 300px; max-width: 640px; }\n#ppSheet .pptop + .pplead, #ppSheet .ppgrid + .pplead { margin: 0 0 12px; }\n#ppSheet .ppgrid + .pplead { margin-top: 12px; }\n'
    + '#ppSheet .nw { white-space: nowrap; }\n'
    + '#ppSheet .ppper { display: inline-flex; border: 1px solid var(--line); border-radius: 14px; padding: 3px; gap: 3px; }\n'
    + '#ppSheet .ppper button { min-height: 44px; padding: 0 16px; border: 0; border-radius: 11px; background: transparent; color: var(--fg); font: inherit; font-size: 14px; }\n'
    + '#ppSheet .ppper button.on { background: var(--accent); color: var(--accent-fg); }\n'
    /* one sheet ruled into columns, not a card for each: the hairlines run through every plan at the same height */
    + '#ppSheet .ppgrid { display: grid; gap: 1px; background: var(--line); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }\n'
    + '#ppSheet .ppcard { display: flex; flex-direction: column; min-width: 0; padding: 14px 14px 6px; background: var(--surface); }\n'
    + '#ppSheet .ppcard.now { background: var(--accent-soft); }\n'
    + '#ppSheet .pphead { display: block; width: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; }\n'
    + '#ppSheet .ppcard h3 { margin: 0; color: var(--fg); font-size: 17px; line-height: 1.5; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; }\n'
    + '#ppSheet .ppcard h3 small { font-size: 12px; font-weight: 600; line-height: 1.6; color: var(--accent); border: 1px solid var(--accent); border-radius: 999px; padding: 0 8px; white-space: nowrap; }\n'
    + '#ppSheet .ppcard h3 small.pprec { border-color: transparent; background: var(--accent-soft); }\n'
    + '#ppSheet .ppwho { display: block; font-size: 13px; line-height: 1.5; color: var(--muted); }\n'
    + '#ppSheet .ppprice { display: block; margin-top: 6px; font-size: 23px; line-height: 1.35; font-weight: 700; white-space: nowrap; }\n#ppSheet .ppprice small { font-size: 13px; font-weight: 400; color: var(--muted); }\n'
    + '#ppSheet .ppsub { font-size: 13px; color: var(--muted); line-height: 1.5; }\n'
    + '#ppSheet .ppact { padding: 8px 0 10px; box-sizing: border-box; }\n'
    + '#ppSheet .ppact .btn { width: 100%; min-height: 44px; padding: 4px 8px; }\n#ppSheet .ppact .ppsub { margin-top: 4px; }\n'
    + '#ppSheet .ppr { padding: 7px 0; border-top: 1px solid var(--line); font-size: 14px; line-height: 1.45; box-sizing: border-box; }\
'
    + '#ppSheet .ppr small { display: block; font-size: 12px; color: var(--muted); }\n'
    + '#ppBody:not([data-m="row"]) .ppr { display: flex; gap: 10px; align-items: baseline; }\n#ppBody:not([data-m="row"]) .ppr small { flex: 0 0 112px; font-size: 13px; }\n#ppBody:not([data-m="row"]) .ppr > span { flex: 1 1 0; min-width: 0; }\n'
    + '#ppSheet .ppcard ul { margin: 0; padding: 8px 0 8px 18px; border-top: 1px solid var(--line); font-size: 14px; line-height: 1.6; }\n'
    + '#ppSheet .ppmore { width: 100%; min-height: 44px; margin-top: 4px; border: 0; background: none; color: var(--accent); font: inherit; font-size: 14px; font-weight: 600; }\n'
    /* the list: name and price on one line, one plan open */
    + '#ppBody[data-m="list"] .ppcard { padding: 0 14px; }\n#ppBody[data-m="list"] .pphead { display: flex; align-items: center; gap: 10px; min-height: 60px; padding: 8px 0; }\n'
    + '#ppBody[data-m="list"] .pphead > span:first-child { flex: 1 1 0; min-width: 0; }\n#ppBody[data-m="list"] .ppprice { margin: 0; font-size: 18px; text-align: right; }\n'
    + '#ppBody[data-m="list"] .pphead svg { flex: none; width: 16px; height: 16px; color: var(--muted); }\n#ppBody[data-m="list"] .open .pphead svg { transform: rotate(180deg); }\n'
    + '@media (max-height: 500px) { #ppSheet .pptop { margin-bottom: 6px; } #ppBody[data-m="list"] .pphead { min-height: 44px; padding: 2px 0; } #ppBody[data-m="list"] .ppact { padding-top: 4px; } }\n'
    + '#ppSheet .pphead:focus-visible, #ppSheet .ppmore:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: 8px; }\n'
    + '#ppSheet .pplife { margin-top: 10px; padding: 12px 14px; border: 1px dashed var(--line); border-radius: 14px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }\n'
    + '#ppSheet .pplife div { flex: 1 1 260px; font-size: 14px; line-height: 1.6; }\n#ppSheet .pplife .btn { min-height: 44px; }\n'
    + '#ppSheet .ppfoot { margin-top: 12px; font-size: 12.5px; color: var(--muted); line-height: 1.7; }\n'
    + '#ppSheet .pprow { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }\n#ppSheet .pprow .btn { min-height: 44px; }\n'
    + '#ppSheet .ppnote, #ppSheet .ppask { margin: 0 0 10px; padding: 12px 14px; border-radius: 14px; font-size: 14px; line-height: 1.65; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }\n'
    + '#ppSheet .ppnote { border: 1px solid var(--line); background: var(--surface); }\n#ppSheet .ppnote div { flex: 1 1 260px; }\n#ppSheet .ppnote .btn { min-height: 44px; }\n'
    + '#ppSheet .ppask { border: 2px solid var(--accent); background: var(--surface); display: block; }\n#ppSheet .ppask ul { margin: 4px 0; padding-left: 20px; }\n'
    + '#ppSheet .ppstate { color: var(--ink); font-weight: 600; }\n'
    + '#ppSheet .ppai { margin-top: 10px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }\n'
    + '#ppSheet .ppai div { flex: 1 1 260px; font-size: 14px; line-height: 1.6; }\n#ppSheet .ppai .btn { min-height: 44px; }\n#ppSheet .ppai .ppstate { display: block; margin-top: 2px; }';
  document.head.appendChild(s);
}
function ppSheet() {
  let sh = $('#ppSheet'); if (sh) return sh;
  ppStyle();
  sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'ppSheet'; sh.hidden = true;
  sh.innerHTML = '<div class="panel" role="dialog" aria-label="แผนและราคา"><div class="histtop"><h2>แผนและราคา</h2><button class="btn" id="bPpClose" type="button">ปิด</button></div><div id="ppBody"></div></div>';
  document.body.appendChild(sh);
  sh.addEventListener('click', (e) => { if (e.target === sh) ppClose(); });
  let w = 0; const fit = () => { if (sh.hidden) return; const b = $('#ppBody'), k = b.clientWidth + 'x' + document.documentElement.clientHeight; if (k !== w) { w = k; ppCols(); } };
  window.addEventListener('resize', fit);
  if (window.ResizeObserver) { try { new ResizeObserver(fit).observe(sh.querySelector('.panel')); } catch (e) { /* resize above */ } }
  $('#bPpClose').onclick = ppClose;
  return sh;
}
function ppRefresh() { const sh = $('#ppSheet'); if (sh && !sh.hidden) ppRender(); }
function ppClose() { const sh = $('#ppSheet'); if (sh) sh.hidden = true; }

/* prices as the store shows them to this person (in the app); the baht prices otherwise */
async function ppPrices() {
  const sh = buyShell(); if (!sh || typeof sh.storeInfo !== 'function') return;
  const ids = []; ppPlans().forEach((p) => { if (p.month) { ids.push(ppProd(p.id, 'month'), ppProd(p.id, 'year')); } }); ids.push(PP_LIFE.id);
  try { const l = await sh.storeInfo(ids); (l || []).forEach((x) => { if (x && x.id) PP.info[x.id] = x; }); } catch (e) { /* the baht prices */ }
}
/* the prices of AI เสริม, asked once AI of BURIN is known to be open here */
async function ppAIPrices() {
  const sh = buyShell(); if (!sh || typeof sh.storeInfo !== 'function' || !ppAIOn() || PP.info[ppAIProd('month')]) return;
  try { const l = await sh.storeInfo([ppAIProd('month'), ppAIProd('year')]); (l || []).forEach((x) => { if (x && x.id) PP.info[x.id] = x; }); } catch (e) { /* the baht prices */ }
}
/* the same for the one button of AI of BURIN outside this page (aeBuyHtml in the main file): the store's prices, and buying */
async function ppAIPrice() {
  await ppAIPrices(); const of = (per) => { const x = PP.info[ppAIProd(per)]; return x && x.price ? ppShow(x.price) : ''; };
  return { month: of('month'), year: of('year') };
}
function ppAIBuy(per) { return buyStart(ppAIProd(per === 'year' ? 'year' : 'month')); }
/* whether the first-edition offer is still sold */
async function ppOffer() {
  PP.offer = null;
  if (!(CLOUD.client && planCloud())) return;
  try {
    const r = await Promise.race([Promise.resolve(CLOUD.client.rpc('store_offer')), new Promise((res) => setTimeout(() => res(null), 6000))]);
    const row = r && !r.error ? (Array.isArray(r.data) ? r.data[0] : r.data) : null;
    if (!row) return;
    const until = row.life_until ? Date.parse(row.life_until) : NaN, sn = Date.parse(row.server_now || '') || now();
    PP.offer = { left: row.life_left == null ? null : +row.life_left, open: (row.life_left == null || +row.life_left > 0) && !(isFinite(until) && until <= sn), until };
  } catch (e) { PP.offer = null; }
}
/* a plan's year and month prices in one money: the store's when it gave both, else the baht of the list; y 0 when
   the store gave the year in a money the list does not have the month of */
function ppYear(p) {
  const x = PP.info[ppProd(p.id, 'year')], xm = PP.info[ppProd(p.id, 'month')];
  if (!(x && x.price) || (!(+x.micros > 0) && /฿|THB|บาท/.test(String(x.price)))) return { y: p.year, m: p.month, money: (n) => Math.round(n) + '\u00a0บาท' };
  if (xm && +xm.micros > 0 && +x.micros > 0 && xm.currency && xm.currency === x.currency) return { y: +x.micros / 1e6, m: +xm.micros / 1e6, money: (n) => ppMoney(n, x.currency) };
  return { y: 0, m: 0, money: String };
}
/* the most a year saves over twelve months, for the switch */
function ppSaveMax() {
  let best = 0;
  ppPlans().forEach((p) => { if (!p.month) return; const { y, m } = ppYear(p); if (y && m) best = Math.max(best, Math.round((1 - y / (m * 12)) * 100)); });
  return best;
}
function ppPriceOf(p) {
  if (!p.month) return { main: esc(p.price), sub: '' };
  const x = PP.info[ppProd(p.id, PP.per)], base = PP.per === 'year' ? p.year : p.month;
  const main = (x && x.price ? esc(ppShow(x.price)) : ppBaht(base)) + ' <small>ต่อ' + (PP.per === 'year' ? 'ปี' : 'เดือน') + '</small>';
  let sub = '';
  if (PP.per === 'year') {
    /* the month it comes to and the saving, in the money of the price shown: the store's own prices when it gave them
       (a store account of another country shows dollars, owner found 18 Dec 2026), else the baht of the list */
    const { y, m, money } = ppYear(p);
    const save = y && m ? Math.round((1 - y / (m * 12)) * 100) : 0;
    if (y) sub = ppNw('เดือนละ ' + money(y / 12)) + (save > 0 ? ' ' + ppNw('ประหยัด ' + save + '%') : '');
  }
  const trial = x ? +x.trial || 0 : (buyShell() ? 0 : p.trial || 0);
  if (trial > 0) sub += (sub ? ' ' : '') + ppNw('ทดลองฟรี ' + trial + ' วัน');
  return { main, sub, trial: trial > 0 && !!buyShell() };
}
const ppMore = () => '<button type="button" class="ppmore" aria-expanded="' + PP.all + '">' + (PP.all ? 'ย่อรายละเอียด' : 'ดูทั้งหมดที่ได้') + '</button>';
function ppRender() {
  const box = $('#ppBody'); if (!box) return;
  const now0 = planNow(), app = buyShell() && buyOn(), cloud = planCloud(), L = ppPlans();
  PP.mode = ppRoom(); box.dataset.m = PP.mode;
  /* what buying does: beside the choice of month or year, and in the list under the plans, so all of them are on screen */
  const lead = '<p class="pplead">' + (app ? 'เลือกแผนแล้วซื้อผ่าน ' + ppNw(buyShell().platform === 'android' ? 'Google Play' : 'App Store') + ' แผนผูกกับบัญชีนี้ ใช้ได้ทุกเครื่องที่เข้าระบบด้วยบัญชีนี้ รวมเว็บบนคอม'
    : 'ซื้อแผนได้ในแอป ' + ppNw('BURIN') + ' บน ' + ppNw('iPad') + ' ' + ppNw('iPhone') + ' และ ' + ppNw('Android') + ' แล้วเข้าระบบด้วยบัญชีเดียวกัน แผนจะใช้ได้ที่นี่ทันที') + '</p>';
  /* in the installed app, where buying waits only for the presenter's side or for signing in: that is said, not "buy it in the
     app" to somebody who is in it (owner's Android phone, 29 Dec 2026) */
  const side = !app && !!buyShell() && cloud && !S.student && isStudentSide(), door = !app && !!buyShell() && !cloud;
  let h = '<div class="pptop">' + (side ? '<p class="pplead">' + ppPh('ซื้อแผนได้ที่ฝั่งผู้นำเสนอ สมุดฝั่งผู้เข้าร่วมยังอยู่ครบ สลับกลับได้ในเมนู') + '</p><div class="pprow"><button type="button" class="btn solid" id="bPpSide">สลับไปฝั่งผู้นำเสนอ</button></div>' : PP.mode === 'list' || door ? '' : lead);
  h += '<div class="ppper" role="radiogroup" aria-label="รอบการจ่าย"><button type="button" data-per="month" role="radio" aria-checked="' + (PP.per === 'month') + '" class="' + (PP.per === 'month' ? 'on' : '') + '">รายเดือน</button>'
    + '<button type="button" data-per="year" role="radio" aria-checked="' + (PP.per === 'year') + '" class="' + (PP.per === 'year' ? 'on' : '') + '">รายปี' + (ppSaveMax() > 0 ? ' ' + ppNw('ประหยัดถึง ' + ppSaveMax() + '%') : '') + '</button></div></div>';
  if (!cloud) h += '<p class="pplead">ตอนนี้ยังไม่ได้เข้าระบบบัญชีคลาวด์ของ ' + ppNw('BURIN') + ' แผนใช้ได้เมื่อเข้าระบบบัญชีที่มีแผนนั้น</p>';
  const C = ppCtx(); PP.acts = [];
  if (PP.ask) h += ppAskBox(PP.ask.ask);
  h += ppBanner(C);
  /* the plan that stands out (owner 22 Dec 2026): the presenter's, for those not on it or above yet. It has the one filled
     button and says for whom it is recommended; nobody is pointed to a plan below their own. In the list the plan of this
     account comes first and then that one, which is open */
  const list = PP.mode === 'list', rec = PLAN_RANK[now0] < PLAN_RANK.presenter ? 'presenter' : '', open = PP.open || rec || now0;
  if (list) L.sort((a, b) => (b.id === now0) - (a.id === now0) || (b.id === rec) - (a.id === rec));
  let trial = false;
  h += '<div class="ppgrid" style="grid-template-columns: repeat(' + (list ? 1 : PP.mode === 'two' ? 2 : L.length) + ', minmax(0, 1fr))">';
  for (const p of L) {
    const pr = ppPriceOf(p), mine = cloud && now0 === p.id, act = ppAct(p, C), on = !list || p.id === open; trial = trial || pr.trial;
    h += '<div class="ppcard' + (mine ? ' now' : '') + (list && on ? ' open' : '') + '" data-plan="' + p.id + '"><' + (list ? 'button type="button" aria-expanded="' + on + '"' : 'div') + ' class="pphead"><span><h3>' + esc(p.name) + (mine ? ' <small>แผนตอนนี้</small>' : p.id === rec ? ' <small class="pprec">แนะนำสำหรับครู</small>' : '') + '</h3><span class="ppwho">' + ppPh(p.who) + '</span></span>'
      + '<span class="ppprice">' + pr.main + '</span>' + (list ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '</div>')
      + '<div class="ppin"' + (on ? '' : ' hidden') + '><div class="ppsub">' + pr.sub + '</div><div class="ppact">';
    if (act) {
      PP.acts.push(act);
      h += '<button type="button" class="btn ' + (p.id === rec && act.manage == null ? 'solid ' : '') + 'ppbuy" data-i="' + (PP.acts.length - 1) + '" data-prod="' + esc(act.prod || act.manage || '') + '">' + ppNw(act.label) + '</button>'
        + (act.note ? '<div class="ppsub ppnote2">' + act.note + '</div>' : '');
    }
    /* under the button, so that the buttons of all plans stay in one line */
    if (mine && p.id !== 'free') h += '<div class="ppsub ppstate">' + ppStatus(C) + '</div>';
    h += '</div>' + PP_CMP.map((c, i) => '<div class="ppr ppl' + i + '"><small>' + esc(c) + '</small><span>' + ppPh(p.cmp[i]) + '</span></div>').join('')
      + '<ul' + (PP.all ? '' : ' hidden') + '>' + p.has.map((t) => '<li>' + ppPh(t) + '</li>').join('') + '</ul>' + (list ? ppMore() : '') + '</div></div>';
  }
  h += '</div>' + (list ? '' : ppMore());
  if (list && !side && !door) h += lead;
  if (trial) h += '<div class="ppsub pptrial">' + ppPh('แผนที่ทดลองฟรีได้ ร้านจะเก็บเงินเมื่อครบวันทดลอง ยกเลิกก่อนครบได้') + '</div>';
  if (ppAIOn()) h += ppAIHtml(app, C);
  if (app && PP.offer && PP.offer.open && !(planLife()) && !C.block) {
    const x = PP.info[PP_LIFE.id];
    h += '<div class="pplife" id="ppLife"><div><b>ข้อเสนอรุ่นแรก ซื้อครั้งเดียว ' + ppNw(x && x.price ? ppShow(x.price) : ppBaht(PP_LIFE.price)) + '</b><br>ได้เท่าแผนผู้สร้างสื่อตลอดไป พื้นที่ ' + ppNw('5 GB') + ' ซื้อพื้นที่เพิ่มรายปีได้'
      + (PP.offer.left != null ? ' เหลือ ' + ppNw(PP.offer.left + ' สิทธิ์') : '') + (isFinite(PP.offer.until) ? ' ถึง ' + ppNw(new Date(PP.offer.until).toLocaleDateString(LOC, { dateStyle: 'long' })) : '')
      + ' ความสามารถใหม่ที่มีค่าบริการรายเดือนไม่รวม' + (C.cur ? ' ' + ppPh('ซื้อแล้วยกเลิกการสมัครแผน' + (PLAN_NAMES[C.cur.plan] || '') + 'เดิมในร้านด้วย ไม่งั้นร้านยังเก็บเงินต่อ') : '') + '</div><button type="button" class="btn ppbuy" data-prod="' + PP_LIFE.id + '">ซื้อครั้งเดียว</button></div>';
  }
  h += '<div class="ppfoot">' + (app ? 'การสมัครรายเดือนและรายปีต่ออายุอัตโนมัติ ร้านเก็บเงินจากบัญชีร้านของคุณทุกรอบจนกว่าจะยกเลิก ยกเลิกได้ทุกเมื่ออย่างน้อย ' + ppNw('24 ชั่วโมง') + ' ก่อนสิ้นรอบ '
      + (buyShell().platform === 'android' ? 'ใน ' + ppNw('Google Play') + ' หัวข้อ ' + ppNw('การชำระเงินและการสมัครใช้บริการ') : 'ในการตั้งค่าของเครื่อง แตะชื่อของคุณ แล้วเลือก ' + ppNw('การสมัครสมาชิก')) + ' ' : '')
    + 'หยุดจ่ายหรือแผนหมดอายุแล้ว สมุดและงานทั้งหมดยังอยู่ เปิดอ่านและส่งออกได้เสมอ ผู้เข้าร่วมและผู้ชมใช้ฟรีโดยไม่ต้องมีบัญชี</div>'
    + '<div class="pprow">' + (app ? '<button type="button" class="btn" id="bPpRestore">กู้คืนการซื้อ</button>' : '')
    + '<button type="button" class="btn" id="bPpTerms">ข้อตกลงการใช้</button><button type="button" class="btn" id="bPpPriv">นโยบายความเป็นส่วนตัว</button></div>';
  box.innerHTML = h;
  ppWhole(box); ppLoose(); ppEven();
  box.querySelectorAll('.ppmore').forEach((b) => { b.onclick = () => { PP.all = !PP.all; ppRender(); }; });
  if (list) box.querySelectorAll('.pphead').forEach((b) => { b.onclick = () => { const id = b.parentNode.dataset.plan; PP.open = id === open ? 'none' : id; ppRender(); const f = $('#ppBody .ppcard[data-plan="' + id + '"] .pphead'); if (f) f.focus({ preventScroll: true }); }; });
  box.querySelectorAll('.ppper button').forEach((b) => { b.onclick = () => { PP.per = b.dataset.per; try { store_ls.set('tp-ppper', PP.per); } catch (e) { /* only a choice */ } ppRender(); }; });
  box.querySelectorAll('.ppbuy').forEach((b) => {
    b.onclick = () => {
      const act = b.dataset.i != null ? PP.acts[+b.dataset.i] : { prod: b.dataset.prod, o: {} };
      if (!act) return;
      if (act.ask) { PP.ask = act; ppRender(); const a = $('#ppAsk'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' }); return; }
      ppGo(act);
    };
  });
  if ($('#bPpYes')) $('#bPpYes').onclick = () => { const act = PP.ask; if (act) ppGo(act); };
  if ($('#bPpSide')) $('#bPpSide').onclick = () => { setRole('teacher'); planPageOpen(); };
  if ($('#bPpNo')) $('#bPpNo').onclick = () => { PP.ask = null; ppRender(); };
  box.querySelectorAll('.ppmanage').forEach((b) => { b.onclick = () => buyManage(b.dataset.prod).then(() => ppRender()); });
  if ($('#bPpRestore2')) $('#bPpRestore2').onclick = () => buySync(true).then(() => ppOwn()).then(() => ppRender());
  if ($('#bPpRestore')) $('#bPpRestore').onclick = () => buySync(true).then(() => ppRender());
  $('#bPpTerms').onclick = () => ppDoc('terms'); $('#bPpPriv').onclick = () => ppDoc('privacy');
}
/* the terms and the privacy policy: the sheet of the app, else the public page of the site */
function ppDoc(kind) {
  const web = () => { try { window.open(siteBase().replace(/[^/]*$/, '') + (kind === 'terms' ? 'terms.html' : 'privacy.html'), '_blank', 'noopener'); } catch (e) { /* none */ } };
  if (flagOn('consent') && window.BURIN_CONFIG && window.BURIN_CONFIG.consent) need('consent').then(() => pdDoc(kind)).catch(web); else web();
}
async function planPageOpen(at) {
  const sh = ppSheet(); closeSheets();
  const per = store_ls.get('tp-ppper'); if (per === 'month' || per === 'year') PP.per = per;
  PP.ask = null; PP.all = false; PP.open = '';
  sh.hidden = false; ppRender();
  const go = () => { const a = at === 'ai' && $('#ppAI'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'center' }); };
  go();
  await Promise.all([ppPrices(), ppOffer(), planLoad(true).catch(() => {}), ppSubs(), ppOwn(), baiLoad(true).then(() => ppAIPrices())]);
  if (!sh.hidden) { ppRender(); go(); }
}
/* AI เสริม on the plans page: shown when AI of BURIN is open on this server (my_ai answered, a price is set) */
function ppAIOn() { return flagOn('burinai') && typeof baiThere === 'function' && baiThere(); }
function ppAIHtml(app, c) {
  const x = PP.info[ppAIProd(PP.per)], base = PP.per === 'year' ? PP_AI.year : PP_AI.month;
  const price = (x && x.price ? ppShow(x.price) : ppBaht(base)) + ' ต่อ' + (PP.per === 'year' ? 'ปี' : 'เดือน');
  const sub = (PP.subs || []).filter((s) => s.kind === 'ai' && s.live)[0] || null, st = BAI.st || {};
  let h = '<div class="ppai" id="ppAI"><div><b>AI เสริม ' + ppNw(price) + '</b><br>'
    + ppPh('ใช้ AI ของ BURIN ได้มากขึ้นทุกเดือน อ่านลายมือด้วย AI ที่แม่นยำกว่า สร้างโจทย์ ตรวจงาน โดยไม่ต้องสมัครหรือเชื่อมต่อ AI เอง ซื้อเพิ่มได้กับทุกแผน รวมแผนเริ่มต้น')
    + ' ' + ppPh('แผนเริ่มต้นใช้ได้เดือนละ ' + (st.free || 10) + ' ครั้งเมื่อยืนยันอีเมลแล้ว');
  if (st.paid) h += '<span class="ppsub ppstate">' + ppPh('บัญชีนี้มี AI เสริมแล้ว' + (st.left != null ? ' งบของเดือนนี้เหลือ ' + st.left + '%' : '') + (st.sleft != null ? (st.strong ? ' อ่านลายมือแบบแม่นยำสูงเหลือ ' + st.sleft + '%' : ' เดือนนี้อ่านลายมือแบบแม่นยำสูงครบแล้ว ใช้แบบมาตรฐานต่อได้ถึงสิ้นเดือน') : '')) + (sub && sub.renews === false ? ' ' + ppPh('ยกเลิกแล้ว ใช้ได้ถึง ') + ppWhen(sub.until) : '') + '</span>';
  else if (!st.ok && st.why) h += '<span class="ppsub ppstate">' + ppPh(baiWhy(st)) + '</span>';
  h += '</div>';
  if (!app) return h + '</div>';
  if (st.paid && sub && sub.store === c.mine) h += '<button type="button" class="btn ppmanage" data-prod="' + esc(sub.product) + '">จัดการ AI เสริม</button>';
  else if (st.paid && sub) h += '<span class="ppsub">' + ppPh('ซื้อไว้ใน ' + ppStoreName(sub.store) + ' จัดการได้ที่ร้านนั้น') + '</span>';
  else if (!st.paid) h += '<button type="button" class="btn ppbuy" data-prod="' + esc(ppAIProd(PP.per)) + '">ซื้อ AI เสริม</button>';
  return h + '</div>';
}
/* a plan given for a time (not a store subscription, which renews by itself): told 7 days and 1 day before it ends */
function planWarn() {
  if (!ppOn() || !planCloud() || !PLAN.until) return;
  if (PLAN.source === 'apple' || PLAN.source === 'google') return;
  const p = planNow(); if (p === 'free') return;
  const end = Date.parse(PLAN.until), left = end - (now() + PLAN.skew);
  if (!isFinite(end) || left <= 0) return;
  const lvl = left <= 864e5 ? 1 : (left <= 7 * 864e5 ? 7 : 0); if (!lvl) return;
  const key = 'tp-planwarn-' + CLOUD.user.id, seen = store_ls.get(key) || '';
  if (seen === PLAN.until + '|' + lvl || (lvl === 7 && seen === PLAN.until + '|1')) return;
  store_ls.set(key, PLAN.until + '|' + lvl);
  const when = new Date(end).toLocaleDateString(LOC, { dateStyle: 'long' });
  toast('แผน ' + PLAN_NAMES[p] + ' ของบัญชีนี้ใช้ได้ถึง ' + when.replace(/ /g, ' ') + ' หลังจากนั้นเป็นแผนเริ่มต้น สมุดและงานทั้งหมดยังอยู่ ดูแผนต่อได้ที่แผ่นบัญชี', 8000);
}

