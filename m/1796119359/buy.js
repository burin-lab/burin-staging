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
  if (PLAN.redraw) PLAN.redraw();
}

async function buyStart(product) {
  const sh = buyShell();
  if (!sh || !buyOn()) { toast('ซื้อแผนได้ในแอป BURIN บน iPad iPhone และ Android', 4000); return; }
  if (BUY.busy) return; BUY.busy = true;
  const FL = floatLine('กำลังเปิดหน้าซื้อของร้าน');
  let r = null;
  try { r = await sh.storeBuy({ product, account: CLOUD.user.id }); } catch (e) { r = { state: 'failed' }; } finally { FL(); }
  try {
    const st = r && r.state;
    if (st === 'cancelled') return;
    if (st === 'pending') { toast('รอการชำระเงินจากร้าน เมื่อชำระแล้วแผนจะเปิดให้เอง', 6000); return; }
    if (st === 'owned') { await buySync(true); return; }
    const body = st === 'ok' ? buyBody(r) : null;
    if (!body) { toast('ซื้อไม่สำเร็จ ร้านยังไม่ได้เก็บเงิน ลองอีกครั้ง', 5000); return; }
    const W = floatLine('กำลังเปิดแผนให้บัญชีนี้');
    let ans = null;
    try { ans = await buySend(body); } finally { W(); }
    buyTell(body, ans, true);
  } finally { BUY.busy = false; }
}
/* say what happened, in plain Thai */
function buyTell(body, ans, bought) {
  if (!ans || !Array.isArray(ans.done)) {
    toast(bought ? 'ร้านรับการซื้อแล้ว แต่ยังส่งถึงเซิร์ฟเวอร์ไม่ได้ แอปจะส่งให้เองเมื่อเปิดครั้งหน้า หรือกด กู้คืนการซื้อ ในแผ่นบัญชี' : 'ยังติดต่อเซิร์ฟเวอร์ไม่ได้ ลองอีกครั้งเมื่อต่ออินเทอร์เน็ต', 8000);
    return false;
  }
  buyDone(body, ans);
  const bad = ans.done.filter((d) => d.error), good = ans.done.filter((d) => !d.error);
  if (bad.some((d) => d.error === 'owned')) toast('การซื้อนี้เป็นของบัญชี BURIN อื่นที่ใช้ Apple ID หรือบัญชี Google เดียวกัน เข้าระบบบัญชีนั้นเพื่อใช้แผน', 8000);
  else if (good.length) {
    buyAfter().then(() => {
      const p = planNow();
      toast(p !== 'free' ? 'บัญชีนี้ได้แผน ' + PLAN_NAMES[p] + ' แล้ว ใช้ได้ทุกเครื่องที่เข้าระบบด้วยบัญชีนี้ รวมเว็บบนคอม' : 'ส่งการซื้อถึงเซิร์ฟเวอร์แล้ว แต่ไม่มีแผนที่ยังใช้ได้ (หมดอายุหรือคืนเงินแล้ว)', 6000);
    });
  } else if (bad.length) toast('เซิร์ฟเวอร์ยังตรวจการซื้อกับร้านไม่ได้ ลองอีกครั้งภายหลัง', 6000);
  return true;
}
/* what this person owns in the store, sent to the server: manual is the button (asks the store first, may ask for the
   password); quietly at start only when something new is there or a day has passed */
async function buySync(manual) {
  const sh = buyShell(); if (!sh || !buyOn()) return;
  let r = null;
  try { r = await sh.storeOwned({ sync: !!manual }); } catch (e) { r = null; }
  const body = buyBody(r);
  if (!body) { if (manual) toast('ไม่พบการซื้อในบัญชีร้านนี้ ถ้าเคยซื้อด้วย Apple ID หรือบัญชี Google อื่น ให้เข้าระบบร้านด้วยบัญชีนั้นก่อน', 7000); return; }
  const sig = JSON.stringify(body);
  if (!manual) {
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
      if (p && p.price && sp.isConnected) sp.textContent = 'ซื้อพื้นที่เพิ่ม 20\u00a0GB ต่อปี ' + p.price;
    }).catch(() => {});
  }
  btn('กู้คืนการซื้อ', () => buySync(true)).id = 'bBuyRestore';
  const n = document.createElement('div'); n.className = 'buynote';
  /* the names of menus and stores stay on one line */
  n.innerHTML = sh.platform === 'android' ? 'ยกเลิกหรือจัดการการสมัครได้ใน <span class="nw">Google Play</span> หัวข้อ <span class="nw">การชำระเงินและ</span><span class="nw">การสมัครใช้บริการ</span>' : 'ยกเลิกหรือจัดการการสมัครได้ในการตั้งค่าของเครื่อง แตะชื่อของคุณ แล้วเลือก <span class="nw">การสมัครสมาชิก</span>';
  a.appendChild(n);
}

