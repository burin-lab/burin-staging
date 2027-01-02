/* BURIN part: palvisit (loaded when first used) */
/* ---------- task 9.12 part 1: the companion, drawing only. Five characters of our own (no owned cartoon is a model
   for any of them), each built from a few soft solids and limbs that are turned in three dimensions, sorted by
   depth and drawn as a hand would on a page: a line that swells, a thin wash, a pencil shadow. Everything is a pure function of the pose and of t: no clock, no random,
   no DOM, no network. Units are the height of the character: standing it is 1 tall, feet at (0,0), y up.
   yaw 0 faces the reader, yaw > 0 turns the face to the right of the screen, all the way round.
   The contract with app/pal.js is in docs/pal.md part 1. Names start with pl or PL_. ----- */
const PL_KINDS = [
  { id: 'puff', th: 'ปุยเมฆ', en: 'Cloud puff', names: ['ปุย', 'นุ่น', 'หมอก', 'สำลี', 'ฟูฟู'], c2: '#f6cdb0',
    cols: [['ครีม', '#f6efe2'], ['ชมพูพีช', '#f8d3c8'], ['ฟ้าหมอก', '#d3e3f0'], ['เทาควัน', '#cfccd6'], ['เหลืองนวล', '#f7e6ae'], ['มิ้นต์', '#d2ead9']] },
  { id: 'sprout', th: 'ถั่วงอก', en: 'Sprout', names: ['ถั่วงอก', 'ต้นกล้า', 'ก้าน', 'ใบเตย', 'งอกงาม'], c2: '#a98560',
    cols: [['เขียวอ่อน', '#c6e0a2'], ['ถั่วเหลือง', '#efdda6'], ['ชมพู', '#f4c4ca'], ['ฟ้า', '#bcdcea'], ['ม่วงอ่อน', '#d7c9ec'], ['ส้มอ่อน', '#f6cba0']] },
  { id: 'tail', th: 'หางฟู', en: 'Fluff tail', names: ['หางฟู', 'ส้มจี๊ด', 'คาราเมล', 'ขนุน', 'โกโก้'], c2: '#fcf3e4',
    cols: [['ส้มอิฐ', '#ea9a60'], ['คาราเมล', '#cf9c69'], ['เทาฟ้า', '#a4b6c9'], ['ครีม', '#f0dfbd'], ['ชมพูกุหลาบ', '#eaa7ac'], ['ถ่าน', '#77727f']] },
  { id: 'chick', th: 'จิ๊บ', en: 'Chick', names: ['จิ๊บ', 'ไข่ตุ๋น', 'ข้าวโพด', 'เจี๊ยบ', 'ปีกนุ่ม'], c2: '#fff7df',
    cols: [['เหลืองไข่', '#f9d96f'], ['ฟ้าไข่นก', '#afdbea'], ['ชมพู', '#f6bcc7'], ['ขาวนวล', '#f7f2e7'], ['เขียวมะนาว', '#d3e690'], ['ม่วง', '#cdbaec']] },
  { id: 'stick', th: 'มนุษย์เส้น', en: 'Stick figure', names: ['ขีด', 'เส้น', 'ดินสอ', 'หมึก', 'ก้านไม้ขีด'], c2: '#f6efe2',
    cols: [['หมึกดำ', '#2e3038'], ['น้ำเงิน', '#2f5bb7'], ['แดง', '#c8443c'], ['เขียว', '#2f8a5b'], ['ม่วง', '#7a4fb5'], ['ส้ม', '#d9772b']] }
];
const PL_ACC = [
  { id: 'beanie', th: 'หมวกไหมพรม', slot: 'head' }, { id: 'party', th: 'หมวกปาร์ตี้', slot: 'head' }, { id: 'flower', th: 'ดอกไม้ทัดหู', slot: 'head' },
  { id: 'glasses', th: 'แว่นกลม', slot: 'face' }, { id: 'shades', th: 'แว่นกันแดด', slot: 'face' },
  { id: 'scarf', th: 'ผ้าพันคอ', slot: 'neck' }, { id: 'bow', th: 'โบว์', slot: 'neck' }, { id: 'bag', th: 'กระเป๋าเป้', slot: 'back' },
  { id: 'mask', th: 'หน้ากากกันฝุ่น', slot: 'face' }, { id: 'raincoat', th: 'เสื้อกันฝน', slot: 'coat' }
];
/* things held or played (pose field prop): drawn in three dimensions by app/palown.js */
const PL_PROPS = [{ id: 'umbrella', th: 'ร่ม' }, { id: 'fan', th: 'พัด' }, { id: 'icecream', th: 'ไอศกรีม' }, { id: 'ukulele', th: 'อูคูเลเล่' }, { id: 'guitar', th: 'กีตาร์' }, { id: 'ranat', th: 'ระนาด' }, { id: 'khim', th: 'ขิม' },
  { id: 'drum', th: 'กลอง' }, { id: 'flute', th: 'ขลุ่ย' }, { id: 'piano', th: 'เปียโนเล็ก' }, { id: 'mic', th: 'ไมโครโฟน' }, { id: 'book', th: 'หนังสือ' }, { id: 'cards', th: 'บัตรคำ' }, { id: 'bell', th: 'กระดิ่ง' }, { id: 'stick', th: 'ไม้ชี้' }];
const PL_EYES = [{ id: 'oval', th: 'ตารี' }, { id: 'dot', th: 'ตาจุด' }, { id: 'round', th: 'ตากลมโต' }, { id: 'sleepy', th: 'ตาปรือ' }];
/* len in seconds; loop acts repeat every len (every len divides 4.8, the period of the blink); the others hold their
   last pose after len. root: the speed pal.js moves the character at, in heights per second, along the way it faces
   (climb: upward). jump, fall, land, hang and climb leave the place to pal.js. hang and climb: the hands hold at
   height grip above the origin. dangle: seated on an edge, the seat at the origin, the legs below it. */
const PL_ACTS = {
  idle: { th: 'ยืนเฉย ๆ', loop: true, len: 4.8, root: 0 }, walk: { th: 'เดิน', loop: true, len: 0.8, root: 0.55 },
  run: { th: 'วิ่ง', loop: true, len: 0.48, root: 1.5 }, jump: { th: 'กระโดด', loop: false, len: 0.5, root: 0 },
  fall: { th: 'ตก', loop: true, len: 0.4, root: 0 }, land: { th: 'ลงพื้น', loop: false, len: 0.5, root: 0 },
  climb: { th: 'ปีน', loop: true, len: 0.8, root: 0.35, up: true, grip: 1.02 }, hang: { th: 'ห้อยโหน', loop: true, len: 2.4, root: 0, grip: 1.1 },
  sit: { th: 'นั่ง', loop: true, len: 4.8, root: 0 }, dangle: { th: 'นั่งห้อยขา', loop: true, len: 2.4, root: 0 }, sleep: { th: 'หลับ', loop: true, len: 4.8, root: 0 },
  yawn: { th: 'หาว', loop: false, len: 2, root: 0 }, wake: { th: 'ตื่น', loop: false, len: 1.6, root: 0 },
  look: { th: 'มองไปรอบ ๆ', loop: false, len: 2.4, root: 0 }, wave: { th: 'โบกมือ', loop: false, len: 1.6, root: 0 },
  happy: { th: 'ดีใจ', loop: true, len: 0.8, root: 0 }, dance: { th: 'เต้น', loop: true, len: 2.4, root: 0 },
  eat: { th: 'กิน', loop: true, len: 1.6, root: 0 }, pet: { th: 'ถูกลูบหัว', loop: true, len: 1.2, root: 0 },
  shy: { th: 'เขิน', loop: false, len: 2, root: 0 }, hide: { th: 'ปิดตา', loop: false, len: 1, root: 0 },
  peek: { th: 'แอบมอง', loop: false, len: 2, root: 0 }, sulk: { th: 'งอน', loop: true, len: 4.8, root: 0 },
  startle: { th: 'ตกใจ', loop: false, len: 0.8, root: 0 }, dizzy: { th: 'มึนหัว', loop: true, len: 2.4, root: 0 },
  think: { th: 'คิด', loop: true, len: 4.8, root: 0 }, write: { th: 'เขียน', loop: true, len: 2.4, root: 0 },
  point: { th: 'ชี้', loop: true, len: 2.4, root: 0 }, no: { th: 'ส่ายหน้า', loop: false, len: 1.6, root: 0 }, bow: { th: 'ก้มหัว', loop: false, len: 2, root: 0 },
  tease: { th: 'แลบลิ้น', loop: false, len: 1.6, root: 0 }, sniff: { th: 'ดมกลิ่น', loop: false, len: 2, root: 0 },
  stretch: { th: 'บิดขี้เกียจ', loop: false, len: 2.4, root: 0 }, scratch: { th: 'เกาหัว', loop: false, len: 1.6, root: 0 },
  tilt: { th: 'เอียงคอ', loop: false, len: 1.2, root: 0 }, doze: { th: 'สัปหงก', loop: true, len: 4.8, root: 0 },
  watch: { th: 'จ้องมอง', loop: true, len: 4.8, root: 0 }, paw: { th: 'แตะดู', loop: false, len: 1.2, root: 0 },
  turn: { th: 'หันตัว', loop: false, len: 0.8, root: 0 },
  play: { th: 'เล่นดนตรี', loop: true, len: 2.4, root: 0 }, sing: { th: 'ร้องเพลง', loop: true, len: 2.4, root: 0 },
  rps0: { th: 'ออกค้อน', loop: false, len: 1.6, root: 0 }, rps1: { th: 'ออกกรรไกร', loop: false, len: 1.6, root: 0 }, rps2: { th: 'ออกกระดาษ', loop: false, len: 1.6, root: 0 },
  win: { th: 'ดีใจที่ชนะ', loop: false, len: 2, root: 0 }, lose: { th: 'ยอมแพ้', loop: false, len: 2.4, root: 0 },
  shiver: { th: 'หนาวสั่น', loop: true, len: 2.4, root: 0 }, hot: { th: 'ร้อน', loop: true, len: 2.4, root: 0 }
};
/* e eye, m mouth, b brow, bl blush (see plEye, plMouth) */
const PL_FACES = {
  calm: { th: 'สบาย ๆ', e: 0, m: 0, b: 0, bl: 0.22 }, happy: { th: 'ยิ้ม', e: 1, m: 1, b: 0, bl: 0.4 },
  sad: { th: 'เศร้า', e: 0, m: 2, b: 1, bl: 0 }, cross: { th: 'โกรธ', e: 8, m: 3, b: 2, bl: 0.3 },
  sleepy: { th: 'ง่วง', e: 7, m: 7, b: 0, bl: 0.1 }, love: { th: 'ปลื้ม', e: 5, m: 1, b: 0, bl: 0.6 },
  surprised: { th: 'แปลกใจ', e: 6, m: 4, b: 3, bl: 0 }, smug: { th: 'ได้ใจ', e: 7, m: 5, b: 4, bl: 0.2 }
};
/* the face an act wears when the caller names none */
const PL_ACTFACE = { happy: 'happy', wave: 'happy', dance: 'happy', pet: 'happy', eat: 'calm', sulk: 'cross', startle: 'surprised', fall: 'surprised', sleep: 'sleepy', yawn: 'sleepy', wake: 'sleepy', tease: 'smug', no: 'sad', shy: 'calm', hide: 'sad', doze: 'sleepy', stretch: 'sleepy', scratch: 'happy', play: 'happy', sing: 'happy', win: 'happy', shiver: 'sad', hot: 'sleepy' };
const PL_TAU = 6.283185307179586;
/* the floor is seen a little from above (the rule of depth in docs/pal.md: a step back of one height rises 0.124) */
const PL_GROUND = 0.124;

/* ----- small maths ----- */
function plCl(v, a, b) { return v < a ? a : v > b ? b : v; }
function plSm(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
function plSg(t, a, b) { return plSm((t - a) / (b - a)); }
/* up over e after a, held, down over e before b */
function plPu(t, a, b, e) { return plSm(Math.min((t - a) / e, (b - t) / e)); }
/* arrives with a small overshoot */
function plOb(u) { u = plCl(u, 0, 1) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; }
function plMod(t, m) { t = t % m; return t < 0 ? t + m : t; }
function plRgb(h) { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function plHexOk(c, d) { return /^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c) : d; }
function plMix(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
function plCss(a) { return 'rgb(' + Math.round(plCl(a[0], 0, 255)) + ',' + Math.round(plCl(a[1], 0, 255)) + ',' + Math.round(plCl(a[2], 0, 255)) + ')'; }

/* ----- frames: a stack of 3 x 4 matrices (rows), frame 0 is the root in view space ----- */
const PL_F = new Float64Array(12 * 12); let plFi = 0;
function plFpush() { const o = plFi * 12; for (let i = 0; i < 12; i++) PL_F[o + 12 + i] = PL_F[o + i]; plFi++; }
function plFpop() { plFi--; }
function plFt(x, y, z) { const F = PL_F, o = plFi * 12; F[o + 9] += F[o] * x + F[o + 1] * y + F[o + 2] * z; F[o + 10] += F[o + 3] * x + F[o + 4] * y + F[o + 5] * z; F[o + 11] += F[o + 6] * x + F[o + 7] * y + F[o + 8] * z; }
function plFrot(a, i, j) { if (!a) return; const F = PL_F, o = plFi * 12, c = Math.cos(a), s = Math.sin(a); for (let r = 0; r < 9; r += 3) { const p = F[o + r + i], q = F[o + r + j]; F[o + r + i] = p * c + q * s; F[o + r + j] = q * c - p * s; } }
function plFrz(a) { plFrot(a, 0, 1); }
function plFrx(a) { plFrot(a, 1, 2); }
function plFry(a) { plFrot(a, 2, 0); }
function plFs(x, y, z) { const F = PL_F, o = plFi * 12; for (let r = 0; r < 9; r += 3) { F[o + r] *= x; F[o + r + 1] *= y; F[o + r + 2] *= z; } }
let plX = 0, plY = 0, plZ = 0;
/* a point of the current frame, in view space */
function plP(x, y, z) { const F = PL_F, o = plFi * 12; plX = F[o] * x + F[o + 1] * y + F[o + 2] * z + F[o + 9]; plY = F[o + 3] * x + F[o + 4] * y + F[o + 5] * z + F[o + 10]; plZ = F[o + 6] * x + F[o + 7] * y + F[o + 8] * z + F[o + 11]; }
/* a point (w 1) or a direction (w 0) of the root frame */
function plV(x, y, z, w) { const F = PL_F; plX = F[0] * x + F[1] * y + F[2] * z + w * F[9]; plY = F[3] * x + F[4] * y + F[5] * z + w * F[10]; plZ = F[6] * x + F[7] * y + F[8] * z + w * F[11]; }

/* ----- what is drawn: a pool of items (k 0 solid, 1 limb, 2 mark) and of marks on a solid (decals) ----- */
const PL_IT = []; let plN = 0, plQn = 0; const PL_Q = new Float64Array(3000), PL_W = new Float64Array(120), PL_J = new Float64Array(26), PL_LG = new Float64Array(6);
function plQ(x, y, w) { const o = plQn * 3; PL_Q[o] = x; PL_Q[o + 1] = y; PL_Q[o + 2] = w; plQn++; }
const PL_DC = []; let plDn = 0; const PL_ORD = [];
function plItem(k, z) {
  let it = PL_IT[plN]; if (!it) { it = { k: 0, z: 0, x: 0, y: 0, a: 0, b: 0, r: 0, c: 0, g: 0, s: 0, d0: 0, dn: 0, x1: 0, y1: 0, q: 0, n: 0, p: 0 }; PL_IT[plN] = it; }
  plN++; it.k = k; it.z = z; it.dn = 0; it.g = 0; it.s = 0; return it;
}
/* the frame of the solid that takes the next decals: its three axes times its radii, and its centre */
const PL_O = new Float64Array(12); let plOwn = null;
/* a solid: centre and radii in the current frame; c colour slot, g group whose members share one outline, s shaded */
function plEll(x, y, z, rx, ry, rz, c, g, s, bias) {
  const F = PL_F, o = plFi * 12, O = PL_O;
  O[0] = F[o] * rx; O[1] = F[o + 1] * ry; O[2] = F[o + 2] * rz; O[3] = F[o + 3] * rx; O[4] = F[o + 4] * ry; O[5] = F[o + 5] * rz; O[6] = F[o + 6] * rx; O[7] = F[o + 7] * ry; O[8] = F[o + 8] * rz;
  plP(x, y, z); O[9] = plX; O[10] = plY; O[11] = plZ;
  const qa = O[0] * O[0] + O[1] * O[1] + O[2] * O[2], qb = O[0] * O[3] + O[1] * O[4] + O[2] * O[5], qd = O[3] * O[3] + O[4] * O[4] + O[5] * O[5];
  const h = (qa + qd) / 2, df = (qa - qd) / 2, rt = Math.sqrt(df * df + qb * qb), it = plItem(0, plZ + (bias || 0));
  it.x = plX; it.y = plY; it.a = Math.sqrt(h + rt); it.b = Math.sqrt(Math.max(h - rt, 1e-9)); it.r = 0.5 * Math.atan2(2 * qb, qa - qd); it.c = c; it.g = g || 0; it.s = s || 0; it.d0 = plDn;
  plOwn = it; return it;
}
/* a soft limb through three points of view space, w wide at its root and w2 at its end */
function plLimb(x0, y0, z0, x1, y1, x2, y2, z2, w, c, bias, w2) { const it = plItem(1, (z0 + z2) / 2 + (bias || 0)); it.c = c; it.a = 0; it.q = plQn; it.n = 3; plQ(x0, y0, w); plQ(x1, y1, (w + w2) / 2); plQ(x2, y2, w2); return it; }
/* a mark that floats beside the character (view space): c shape, a size, b strength, p a turn or a phase */
function plFx(c, x, y, z, a, b, p) { const it = plItem(2, z); it.x = x; it.y = y; it.a = a; it.b = b; it.c = c; it.p = p || 0; return it; }
/* a mark on the last solid at (az, el) on its surface, moved (du, dv) along it: k kind, w h size, c colour, p q extra.
   Its own frame keeps real sizes along the surface and shortens as the surface turns away. */
let plDx = 0, plDy = 0, plDz = 0;
function plDec(k, az, el, du, dv, w, h, c, p, q) {
  const O = PL_O, sa = Math.sin(az), ca = Math.cos(az), se = Math.sin(el), ce = Math.cos(el);
  const dx = sa * ce, dy = se, dz = ca * ce, vx0 = -sa * se, vy0 = ce, vz0 = -ca * se;
  const ux = O[0] * ca - O[2] * sa, uy = O[3] * ca - O[5] * sa, uz = O[6] * ca - O[8] * sa;
  const vx = O[0] * vx0 + O[1] * vy0 + O[2] * vz0, vy = O[3] * vx0 + O[4] * vy0 + O[5] * vz0, vz = O[6] * vx0 + O[7] * vy0 + O[8] * vz0;
  const lu = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1, lv = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
  const nz = (ux * vy - uy * vx) / (lu * lv);
  plDx = O[0] * dx + O[1] * dy + O[2] * dz + O[9] + (ux * du) / lu + (vx * dv) / lv; plDy = O[3] * dx + O[4] * dy + O[5] * dz + O[10] + (uy * du) / lu + (vy * dv) / lv; plDz = O[6] * dx + O[7] * dy + O[8] * dz + O[11];
  if (k < 0 || nz < 0.1) return null;
  let d = PL_DC[plDn]; if (!d) { d = { k: 0, ux: 0, uy: 0, vx: 0, vy: 0, x: 0, y: 0, w: 0, h: 0, c: 0, p: 0, q: 0, n: 0 }; PL_DC[plDn] = d; }
  plDn++; plOwn.dn++; d.k = k; d.ux = ux / lu; d.uy = uy / lu; d.vx = vx / lv; d.vy = vy / lv; d.x = plDx; d.y = plDy; d.w = w; d.h = h; d.c = c; d.p = p || 0; d.q = q || 0; d.n = nz;
  return d;
}

/* ----- colours: slot 0 body, 1 second colour, 2 dark of the body, 3 white, 4 orange, 5 pink, 6 7 things worn,
   8 ink, 9 leaf, 10 red, 11 yellow, 12 blue, 13 wood, 14 dark wood, 15 metal, 16 teal. For each: fill, shade, line; one set for light paper, one for dark ----- */
const PL_FIX = ['#ffffff', '#f2a24a', '#f4a6ae', '#e8695c', '#5f8fd0', '#3d3632', '#74b45e', '#e25b55', '#f6cf58', '#6fa8dc', '#e2b98a', '#a9703f', '#c5cad3', '#58b8a8'];
function plPal(col, col2, dark) {
  const ink = dark ? [245, 238, 226] : [62, 52, 48], P = { f: [], s: [], l: [], h: [] }, b = plRgb(col);
  const list = [b, plRgb(col2), plMix(b, [70, 50, 60], 0.45)].concat(PL_FIX.map(plRgb));
  for (let i = 0; i < list.length; i++) {
    const c = list[i]; P.f.push(plCss(c)); P.s.push(plCss(plMix(c, [112, 84, 120], 0.22))); P.h.push(plCss(plMix(c, [255, 252, 244], 0.5)));
    P.l.push(plCss(dark ? plMix(plMix(c, [255, 255, 255], 0.55), ink, 0.35) : plMix(plMix(c, [0, 0, 0], 0.5), ink, 0.62)));
  }
  P.ink = plCss(dark ? [34, 30, 30] : [52, 44, 42]); P.mark = plCss(ink); P.paper = dark ? 'rgba(255,255,255,0.5)' : 'rgba(60,50,46,0.5)'; P.sh = dark ? 'rgba(0,0,0,0.6)' : 'rgba(70,56,50,0.36)';
  return P;
}

/* ----- the five characters, in heights of the tallest. hip leg foot: the legs (kn: which way and how far the knee
   bends, stg: one foot before the other, sz: feet forward when sitting); body: centre height and radii; head: 0 when
   the face is on the body; face: eye az, eye el, eye size, mouth el; sh: shoulder in the body frame; arm: length,
   half width, width of the hand to that, colour; top neck back: where things are worn ----- */
const PL_K = {
  puff: { hipY: 0.1, hipX: 0.12, legW: 0.026, legC: 1, foot: [0.055, 0.034, 0.07], footC: 1, fx: 0.12, by: 0.37, br: [0.35, 0.27, 0.29], drop: 0.075, kn: 0.62, stg: 0.02, sz: 0.1,
    head: 0, face: [0.42, 0.02, 0.04, -0.48], sh: [0.3, -0.1, 0.13], arm: [0.1, 0.03, 1.15, 1], top: [0.3, 0.15], neck: [-0.2, 0.3, 0.27], back: [-0.02, -0.29], shw: 0.36, eye: 4, rest: [0.03, 0.1, 0.1, 0.1, 0, 0.08] },
  sprout: { root: 1, hipY: 0.11, hipX: 0.065, legW: 0.016, legC: 1, foot: [0.02, 0.01, 0.05], footC: 1, fx: 0.075, by: 0.33, br: [0.18, 0.22, 0.17], drop: 0.07, kn: 0.62, stg: 0.02, sz: 0.1,
    head: 0, face: [0.44, -0.12, 0.045, -0.62], sh: [0.15, 0.06, 0.03], arm: [0.16, 0.018, 0.75, 0], top: [0.35, 0.13], neck: [0.1, 0.165, 0.155], back: [0.04, -0.17], shw: 0.26, eye: 5, rest: [-0.05, -0.06, -0.12, 0, 0.12, -0.08] },
  tail: { hipY: 0.13, hipX: 0.06, legW: 0.03, legC: 0, foot: [0.05, 0.03, 0.072], footC: 2, fx: 0.07, by: 0.27, br: [0.13, 0.15, 0.12], drop: 0.09, kn: 0.62, stg: 0.025, sz: 0.13,
    head: [0.31, 0.03, 0.2, 0.155, 0.165], face: [0.52, 0.0, 0.04, -0.62], sh: [0.11, 0.07, 0.03], arm: [0.13, 0.028, 0.95, 0], top: [0.14, 0.15], neck: [0.14, 0.11, 0.1], back: [0.0, -0.12], shw: 0.27, eye: 6, rest: [0.05, -0.12, 0.22, 0.05, 0.05, -0.04] },
  chick: { hipY: 0.3, hipX: 0.075, legW: 0.014, legC: 4, foot: [0.068, 0.017, 0.085], footC: 4, fx: 0.085, by: 0.55, br: [0.215, 0.235, 0.2], drop: 0.27, kn: -0.62, stg: 0.03, sz: 0.1,
    head: 0, face: [0.42, 0.14, 0.046, -0.1], sh: [0.2, -0.02, -0.01], arm: [0.15, 0.058, 0.35, 0], top: [0.33, 0.12], neck: [-0.12, 0.215, 0.2], back: [-0.02, -0.2], shw: 0.26, eye: 7, rest: [0, 0.06, -0.08, 0.12, 0.12, -0.1] },
  /* the stick figure: one pen line; ink marks it for the painter */
  stick: { ink: 1, hipY: 0.45, hipX: 0, legW: 0.0125, legC: 0, foot: [0.022, 0.012, 0.055], footC: 0, fx: 0.065, by: 0.6, br: [0.08, 0.16, 0.05], drop: 0.41, kn: 0.62, stg: 0.03, sz: 0.36,
    head: [0.28, 0.0, 0.135, 0.135, 0.135], face: [0.5, 0.0, 0.03, -0.5], sh: [0.07, 0.085, 0], arm: [0.31, 0.013, 1, 0], top: [0.115, 0.115], neck: [0.13, 0.035, 0.035], back: [0.0, -0.06], shw: 0.17, eye: 8, rest: [0.06, 0.07, 0.25, 0.03, 0.1, 0] }
};

/* ----- the pose: numbers only, so two acts blend field by field ----- */
const PL_PF = ['bx', 'by', 'bz', 'ln', 'bd', 'tw', 'sq', 'cr', 'hn', 'ht', 'hy', 'lhx', 'lhy', 'lhz', 'rhx', 'rhy', 'rhz', 'hw', 'lhf', 'rhf', 'hfx', 'hfy',
  'lfx', 'lfy', 'lfz', 'lfp', 'rfx', 'rfy', 'rfz', 'rfp', 'ea', 'ew', 'eb', 'tl', 'tg', 'eo', 'mo', 'bl', 'lx', 'ly', 'tn', 'gs',
  'sw', 'zz', 'hr', 'st', 'du', 'nt', 'th', 'sp', 'ex', 'px', 'pz', 'lfa', 'rfa', 'lf', 'lk', 'e1', 'li', 'fz', 'pl', 'pa'];
function plPose0() { const P = { em: -1, mm: -1, pr: 0 }; for (let i = 0; i < PL_PF.length; i++) P[PL_PF[i]] = 0; return P; }
const PL_P0 = plPose0(), PL_P1 = plPose0(), PL_P2 = plPose0(), PL_P3 = plPose0();
function plRest(P, K) {
  for (let i = 0; i < PL_PF.length; i++) P[PL_PF[i]] = 0;
  P.sq = 1; P.eo = 1; P.gs = 1; P.lf = 1; P.lk = 0.22; P.lhx = P.rhx = 0.2; P.lhy = P.rhy = -0.95; P.lhz = P.rhz = 0.08; P.em = -1; P.mm = -1; P.pr = 0; P.lfz = K.stg; P.rfz = -K.stg;
}
/* one foot of a gait: ph phase, d the part of the cycle on the ground, S stride, lift. Sets plGz plGy plGp.
   On the ground the foot goes back at exactly the root speed: S = speed * d * period. */
let plGz = 0, plGy = 0, plGp = 0;
function plGait(ph, d, S, lift) {
  if (ph < d) { const u = ph / d; plGz = S / 2 - S * u; plGy = 0; plGp = 0.55 * plSm((u - 0.72) / 0.28); return; }
  /* in the air: it leaves and meets the ground at the speed of the ground, and comes down softly */
  const u = (ph - d) / (1 - d), m = S * (1 - d) / d, sn = Math.sin(Math.PI * u); plGz = S * (u * u * (3 - 2 * u) - 0.5) - m * u * (1 - u) * (1 - 2 * u); plGy = lift * sn * sn; plGp = 0.55 * (1 - plSm(u * 2.2)) - 0.35 * plPu(u, 0.45, 1, 0.27);
}
/* breathing: a slow wave and a fast one, mixed by how hard the breath is (plBw 0 calm, 1 panting), so a change of
   rate never jumps. plTurn: how far the act "turn" turns */
let plBw = 0.25, plTurn = 3.14159, plProp = '', plMo = -1, plHand = '';
/* where an instrument that stands before the character has its top: within reach of the arms */
function plTabY(K) { return Math.max(0.15, K.by + K.sh[1] - 0.5 * K.arm[0] - 0.05); }
function plTabZ(K) { return K.br[2] + 0.21; }
/* how the right hand carries a thing when the act does not say (x out, y up, z forward, in arm lengths; how much) */
const PL_CARRY = { umbrella: [0.25, -0.2, 0.45], fan: [0.3, -0.55, 0.4], icecream: [0.2, -0.25, 0.55], mic: [0.2, -0.5, 0.5], cards: [0.25, -0.3, 0.5], book: [0.12, -0.62, 0.42], bell: [0.3, -0.75, 0.25], flute: [0.3, -0.8, 0.2], stick: [0.3, -0.35, 0.6] }, PL_PI = {};
for (let i = 0; i < PL_PROPS.length; i++) PL_PI[PL_PROPS[i].id] = 1; PL_PI.stickl = PL_PI.sticku = PL_PI.stickul = PL_PI.stickd = PL_PI.stickdl = 1; /* the stick in the other hand, for the other side; up and down, at a button over or under it (palguide.js) */
function plWave(t) { return (1 - plBw) * Math.sin(PL_TAU * t / 3.2) + plBw * Math.sin(PL_TAU * t / 1.2); }
/* the pen figure lies down on its back, turned a little so that it is never seen end on: a of the way down */
function plLie(P, a, br) {
  const s = Math.sin(0.95), c = Math.cos(0.95); P.li = a; P.tw = P.lfa = P.rfa = 0.95 * a; P.bd *= 1 - a; P.hn += (-0.12 + 0.02 * br - P.hn) * a; P.ht *= 1 - a; P.ln *= 1 - a; P.rfz -= 0.13 * a; P.lfp += (-0.5 - P.lfp) * a; P.rfp = P.lfp;
  P.lhx += (0.75 * s + 0.45 * c - P.lhx) * a; P.lhz += (0.75 * c - 0.45 * s - P.lhz) * a; P.lhy += (-0.22 - P.lhy) * a; P.rhx += (0.25 * c - 0.4 * s - P.rhx) * a; P.rhz += (0.4 * c + 0.25 * s - P.rhz) * a; P.rhy += (0.2 - P.rhy) * a;
}
/* the pose of one act at time t (seconds of the act) */
function plAct(P, id, t, K) {
  plRest(P, K);
  const A = PL_ACTS[id] || PL_ACTS.idle, S = Math.sin, C = Math.cos, T = PL_TAU, L = A.len;
  const br = plWave(t);
  if (A.loop) t = plMod(t, 4.8); else t = plCl(t, 0, L);
  let u, v, w, q, f;
  switch (A === PL_ACTS.idle ? 'idle' : id) {
    case 'idle':
      w = S(T * t / 4.8); P.sq = 1 + 0.018 * br; P.lhy = P.rhy = -0.95 + 0.03 * br; P.bx = 0.012 * w; P.ln = -0.025 * w; P.ht = 0.045 * S(T * t / 4.8 + 1); P.hy = 0.07 * S(T * t / 4.8 + 2.2);
      P.tg = 0.3 * S(T * t / 2.4); P.ea = -0.4 * plPu(t, 3.2, 3.52, 0.1); P.lfp = -0.25 * plPu(t, 1.2, 1.7, 0.16); break;
    case 'walk':
      u = plMod(t / 0.8, 1); q = T * u; f = 0.55 * 0.55 * 0.8;
      plGait(u, 0.55, f, 0.065); P.lfz = plGz; P.lfy = plGy; P.lfp = plGp; plGait(plMod(u + 0.5, 1), 0.55, f, 0.065); P.rfz = plGz; P.rfy = plGy; P.rfp = plGp;
      P.by = -0.018 * C(2 * q - 0.7) - 0.006; P.bx = 0.03 * S(q); P.ln = -0.045 * S(q); P.tw = -0.11 * C(q); P.bd = 0.05; P.hy = 0.05 * C(q); P.ht = 0.035 * S(q + 0.4);
      P.lhz = 0.08 - 0.42 * C(q); P.rhz = 0.08 + 0.42 * C(q); P.lhy = -0.93 + 0.07 * C(q) * C(q); P.rhy = P.lhy; P.eb = 0.12; P.tg = 0.3 * S(q - 0.6); P.sq = 1 + 0.02 * S(2 * q + 0.6); break;
    case 'run':
      u = plMod(t / 0.48, 1); q = T * u; f = 1.5 * 0.34 * 0.48;
      plGait(u, 0.34, f, 0.15); P.lfz = plGz - 0.02; P.lfy = plGy; P.lfp = plGp * 1.5; plGait(plMod(u + 0.5, 1), 0.34, f, 0.15); P.rfz = plGz - 0.02; P.rfy = plGy; P.rfp = plGp * 1.5;
      P.by = 0.03 * S(2 * q - 1.9) + 0.012; P.bx = 0.012 * S(q); P.tw = -0.2 * C(q); P.bd = 0.3; P.hn = -0.16; P.hy = 0.09 * C(q); P.sq = 1 + 0.05 * S(2 * q - 1.2);
      P.lhz = 0.1 - 0.85 * C(q); P.rhz = 0.1 + 0.85 * C(q); P.lhy = P.rhy = -0.6; P.lhx = P.rhx = 0.3; P.eb = 0.6; P.tl = 0.3; P.du = 1; P.sp = 1; P.mo = 0.25; break;
    case 'jump':
      u = plSg(t, 0, 0.2); v = plSg(t, 0.2, 0.32); w = u * (1 - v); P.sq = 1 - 0.26 * w + 0.2 * v * (1 - 0.55 * plSg(t, 0.32, 0.5));
      P.lhy = P.rhy = -0.95 + 0.25 * w + 1.75 * v; P.lhx = P.rhx = 0.2 + 0.35 * v + 0.25 * w; P.lhz = P.rhz = 0.08 - 0.6 * w + 0.1 * v; P.bd = 0.2 * w - 0.06 * v; P.hn = 0.15 * w - 0.18 * v;
      P.lfp = P.rfp = 0.7 * v; P.lfy = P.rfy = 0.02 * v; P.gs = 1 - v; P.ea = 0.3 * w; P.tl = -0.3 * w + 0.4 * v; P.mo = 0.3 * v; break;
    case 'fall':
      q = T * t / 0.4; P.sq = 1.06; P.lhx = P.rhx = 0.7; P.lhy = 0.75 + 0.2 * S(q); P.rhy = 0.75 - 0.2 * S(q); P.lfy = 0.03 + 0.02 * S(q); P.rfy = 0.03 - 0.02 * S(q); P.lfx = P.rfx = 0.03;
      P.lfp = P.rfp = 0.6; P.ea = -0.75 + 0.1 * S(2 * q); P.tl = 0.8; P.mo = 0.5; P.gs = 0; P.ly = -0.6; P.ht = 0.05 * S(q); break;
    case 'land':
      w = Math.exp(-t * 9); P.sq = 1 - 0.34 * w * C(t * 20); u = 1 - plSg(t, 0.12, 0.45); P.lhx = P.rhx = 0.2 + 0.75 * u; P.lhy = P.rhy = -0.95 + 0.7 * u; P.lfx = P.rfx = 0.03 * u; P.bd = 0.12 * u;
      P.du = 1; P.px = t; P.ea = 0; break;
    case 'climb':
      u = plMod(t / 0.8, 1); q = T * u; f = 0.35 * 0.55 * 0.8; P.hw = 1; P.gs = 0; v = A.grip;
      plGait(u, 0.55, f, 0.06); P.lhy = v - 0.05 + plGz + f / 2; P.lhz = 0.13 - plGy; P.rfy = 0.06 + plGz + f / 2; P.rfz = 0.1 - plGy * 0.6;
      plGait(plMod(u + 0.5, 1), 0.55, f, 0.06); P.rhy = v - 0.05 + plGz + f / 2; P.rhz = 0.13 - plGy; P.lfy = 0.06 + plGz + f / 2; P.lfz = 0.1 - plGy * 0.6;
      P.lhx = P.rhx = K.sh[0] * 0.75; P.lfp = P.rfp = -0.5; P.lfx = P.rfx = 0.02; P.by = Math.max(0, v - 0.1 - K.by - K.sh[1] - K.arm[0] * 1.35) + 0.012 * S(2 * q); P.bx = 0.02 * S(q); P.ln = 0.07 * S(q); P.bz = 0.03; P.hn = -0.2; P.tg = 0.4 * S(q); break;
    case 'hang':
      q = T * t / 2.4; P.hw = 1; P.gs = 0; v = A.grip; P.lhy = P.rhy = v; P.lhx = P.rhx = 0.085; P.lhz = P.rhz = 0;
      w = Math.max(0, v - K.by - K.sh[1] - K.arm[0] * 1.5); P.by = w; P.sq = 1.05; P.ln = 0.11 * S(q); P.bx = 0.05 * S(q);
      P.lfy = w + 0.02 + 0.02 * S(q * 2); P.rfy = w + 0.02 - 0.02 * S(q * 2); P.lfx = 0.1 * S(q - 0.7); P.rfx = -0.1 * S(q - 0.7); P.lfp = P.rfp = 0.7; P.hn = -0.15; P.tg = 0.5 * S(q - 0.8); P.ew = 0.2 * S(q - 0.6); break;
    case 'sit':
      P.cr = 1; P.lfz = P.rfz = K.sz; P.lfx = P.rfx = 0.025; P.lfp = P.rfp = -0.95 + 0.12 * S(T * t / 1.2) * plPu(t, 2.4, 4.4, 0.4); P.lhx = P.rhx = 0.45; P.lhy = P.rhy = -0.8; P.lhz = P.rhz = 0.4;
      P.sq = 1 + 0.018 * br; P.ht = 0.06 * S(T * t / 4.8); P.hy = 0.1 * S(T * t / 4.8 + 1); P.tg = 0.4 * S(T * t / 2.4); P.tl = -0.2;
      if (K.ink) { P.rfz = 0.21; P.rfp = -0.2; P.lfp = -0.5; P.bd = -0.16; P.lhx = P.rhx = 0.5; P.lhy = P.rhy = -0.72; P.lhz = P.rhz = -0.45; } break;
    case 'dangle':
      /* on an edge: the seat at the origin, the legs hang below it and swing, the hands rest on the edge */
      q = T * t / 2.4; u = K.ink ? K.hipY : K.by - K.br[1]; v = K.hipY * 0.1 - u; w = 0.3 * K.hipY; P.by = -u; P.gs = 0; P.sq = 1 + 0.012 * br; P.bd = -0.07 + 0.03 * S(q);
      P.lfy = v + 0.02 * K.hipY * C(q); P.rfy = v - 0.02 * K.hipY * C(q); P.lfz = 0.06 + w * S(q); P.rfz = 0.06 - w * S(q); P.lfp = 0.35 - 0.5 * S(q + 0.6); P.rfp = 0.35 + 0.5 * S(q + 0.6); P.lfx = P.rfx = -0.01;
      P.lhx = P.rhx = 0.55; P.lhy = P.rhy = K.ink ? -0.74 : -0.85; P.lhz = P.rhz = -0.15; P.ht = 0.1 * S(q); P.hy = 0.12 * S(q / 2 + 1); P.hn = -0.05; P.tg = 0.5 * S(q); P.tl = -0.3; P.ea = -0.15 * S(q); break;
    case 'sleep':
      P.cr = 1; P.lfz = P.rfz = K.sz; P.lfx = P.rfx = 0.03; P.lfp = P.rfp = -0.8; P.lhx = P.rhx = 0.3; P.lhy = P.rhy = -0.85; P.lhz = P.rhz = 0.45;
      P.sq = 1 + 0.035 * br; P.bd = 0.2 + 0.03 * br; P.hn = 0.4 + 0.04 * br; P.ht = 0.22; P.ln = 0.06; P.em = 2; P.zz = 1; P.ea = 0.55; P.tl = -0.5; P.mm = 4; P.mo = 0.12 + 0.08 * br;
      if (K.ink) plLie(P, 1, br); break;
    case 'yawn':
      u = plPu(t, 0.2, 1.55, 0.35); v = plPu(t, 0.55, 1.6, 0.3); P.hn = -0.38 * u; P.mo = u; P.em = u > 0.45 ? 3 : -1; P.sq = 1 + 0.09 * v; P.eo = 1 - 0.5 * plSg(t, 0, 0.2);
      P.lhy = P.rhy = -0.95 + 1.9 * v; P.lhx = P.rhx = 0.2 + 0.45 * v; P.bd = -0.1 * u; P.ea = 0.3 * u; P.sw = 0.6 * plPu(t, 1.1, 1.9, 0.15); P.ht = 0.1 * S(T * 4 * t) * plPu(t, 1.6, 2, 0.12); break;
    case 'wake':
      u = plSg(t, 0, 0.7); v = 1 - plSg(t, 0.5, 1.05); w = plPu(t, 0.95, 1.5, 0.2); P.cr = v; P.lfz = P.rfz = K.sz * v; P.lfp = P.rfp = -0.8 * v; P.hn = 0.4 * (1 - u); P.ht = 0.22 * (1 - u); P.bd = 0.2 * (1 - u);
      P.eo = t < 0.2 ? 0 : t < 0.7 ? 0.45 * plSg(t, 0.2, 0.4) : t < 0.9 ? 0.45 * (1 - plPu(t, 0.7, 0.9, 0.07)) + 0.55 * plSg(t, 0.82, 0.9) : 1; P.em = t < 0.2 ? 2 : -1;
      P.sq = 1 + 0.09 * w; P.lhy = P.rhy = -0.95 + 1.8 * w; P.lhx = P.rhx = 0.2 + 0.5 * w; P.ea = 0.55 * (1 - u) - 0.3 * w; P.hy = 0.25 * S(T * 5 * t) * plPu(t, 0.3, 0.75, 0.12); if (K.ink) plLie(P, 1 - plSg(t, 0, 0.6), 0); break;
    case 'look':
      f = function (x) { return plSg(x, 0.15, 0.45) - 2 * plSg(x, 1.05, 1.4) + plSg(x, 2, 2.35); }; u = f(t); P.hy = 0.62 * u - 0.06 * plPu(t, 0, 0.2, 0.08); P.lx = f(t + 0.12); P.tw = 0.28 * f(t - 0.14); P.ea = -0.2 * Math.abs(u);
      P.sq = 1 + 0.018 * br; P.ht = 0.08 * u; P.lhz = 0.08 - 0.2 * u; P.rhz = 0.08 + 0.2 * u; break;
    case 'wave':
      u = plPu(t, 0.1, 1.5, 0.22); q = T * 3.1 * t; P.lhx = 0.2 + 0.55 * u + 0.38 * S(q) * u; P.lhy = -0.95 + 1.75 * u - 0.1 * C(q * 2) * u; P.lhz = 0.08 + 0.2 * u;
      P.ln = -0.07 * u; P.ht = 0.13 * u + 0.05 * S(q) * u; P.by = 0.018 * Math.abs(S(q / 2)) * u; P.tg = 0.7 * S(q) * u; P.rhx = 0.2 + 0.15 * u; P.ea = -0.2 * u; P.sq = 1 + 0.03 * u; break;
    case 'happy':
      u = plMod(t / 0.8, 1); v = u < 0.22 ? 0 : u > 0.78 ? 0 : S(Math.PI * (u - 0.22) / 0.56); w = u < 0.22 ? S(Math.PI * u / 0.22) * u * 7.3 : 0; q = u > 0.78 ? S(Math.PI * (u - 0.78) / 0.22) * (1 - u) * 7.3 : 0;
      P.by = 0.15 * v + 0.6 * K.hipY * (0.2 * w + 0.17 * q) * 0; P.sq = 1 - 0.2 * w - 0.17 * q + 0.1 * S(Math.PI * plCl((u - 0.22) / 0.2, 0, 1)) * (v > 0 ? 1 : 0);
      f = plSg(u, 0.12, 0.34) * (1 - plSg(u, 0.7, 0.92)); P.lhy = P.rhy = -0.95 + 1.9 * f; P.lhx = P.rhx = 0.2 + 0.5 * f; P.lfy = P.rfy = 0.13 * v; P.lfp = P.rfp = 0.6 * v; P.lfx = P.rfx = 0.025 * v;
      P.gs = 1 - 0.5 * v; P.tg = 0.6 * S(T * u * 2); P.st = 1; P.ht = 0.06 * S(T * u); break;
    case 'dance':
      q = T * t / 1.2; u = S(q); v = plSg(t, 1.8, 2.36); w = plPu(t, 1.58, 1.84, 0.1); f = plPu(t, 1.8, 2.4, 0.15);
      P.bx = 0.07 * u * (1 - f); P.ln = -0.13 * u * (1 - f); P.tw = 0.28 * S(q + 1) * (1 - f) - 0.35 * w + T * v; P.by = -0.025 * (1 - C(T * t / 0.6)) + 0.05 * f; P.sq = 1 - 0.03 * (1 - C(T * t / 0.6)) - 0.08 * w + 0.1 * f;
      P.lhy = -0.2 + 0.85 * u * (1 - f) + 0.5 * f; P.rhy = -0.2 - 0.85 * u * (1 - f) + 0.5 * f; P.lhx = P.rhx = 0.75; P.lhz = P.rhz = 0.2;
      P.lfy = 0.05 * Math.max(0, -u) * (1 - f) + 0.03 * f; P.rfy = 0.05 * Math.max(0, u) * (1 - f) + 0.03 * f; P.lfx = 0.03 * Math.max(0, u); P.rfx = 0.03 * Math.max(0, -u); P.lfp = 0.5 * Math.max(0, -u); P.rfp = 0.5 * Math.max(0, u);
      P.ht = 0.16 * S(T * t / 0.6) * (1 - f); P.hy = -0.2 * u * (1 - f); P.nt = 1; P.tg = 0.6 * S(q * 2); break;
    case 'eat':
      u = plPu(t, 0.08, 0.9, 0.1); q = T * 7.5 * t; v = plPu(t, 0.95, 1.55, 0.12); P.lhf = P.rhf = 1; P.hfx = 0.34; P.hfy = -0.42 + 0.03 * S(q) * u; P.pr = 2;
      P.hn = 0.1 + 0.05 * S(q) * u; P.mo = 0.32 * (0.5 + 0.5 * S(q)) * u + 0.1 * (0.5 + 0.5 * S(T * 5 * t)) * v; P.em = v > 0.4 ? 1 : -1; P.bl = 0.3 * v; P.by = 0.012 * S(T * 5 * t) * v; P.ht = 0.08 * S(T * 2.5 * t) * v;
      P.tg = 0.5 * S(T * t / 0.4); P.px = u; P.sq = 1 + 0.015 * br; break;
    case 'pet':
      q = T * t / 1.2; u = 0.5 - 0.5 * C(q); P.sq = 1 - 0.08 * u; P.hn = 0.1 + 0.1 * u; P.ln = 0.06 * S(q); P.ht = -0.1 * S(q); P.em = 1; P.bl = 0.5; P.ea = 0.35 + 0.3 * u; P.tg = 0.8 * S(T * t / 0.4); P.hr = 1; P.tl = 0.3;
      P.lhy = P.rhy = -0.8; P.lhz = P.rhz = 0.35; P.lhx = P.rhx = 0.1; break;
    case 'shy':
      w = plSg(t, 0, 0.5); u = plPu(t, 1.25, 1.8, 0.15); P.tw = 0.6 * w; P.hy = -0.2 * w + 0.35 * u; P.hn = 0.3 * w - 0.12 * u; P.lhf = P.rhf = w; P.hfx = 1.25; P.hfy = -0.42; P.bl = 0.9 * w; P.lx = -0.9 * w + 1.7 * u; P.ly = -0.3 * w;
      q = T * t; P.lfp = 0.6 * w; P.lfx = (0.01 + 0.025 * C(q)) * w; P.lfz = 0.03 * S(q) * w; P.lfy = 0.012 * w; P.sq = 1 - 0.04 * w; P.ea = 0.35 * w; P.sw = 0.5 * plSg(t, 0.5, 0.8); P.ln = 0.05 * w * S(q / 2); P.mm = 6; break;
    case 'hide':
      w = plOb(plSg(t, 0, 0.36)); P.cr = 0.8 * w; P.sq = 1 - 0.1 * w; P.lhf = P.rhf = plSg(t, 0, 0.3); P.hfx = 0.95; P.hfy = 0.02; P.hn = 0.18 * w; P.ea = 0.6 * w; P.bx = 0.005 * S(t * 55) * plSg(t, 0.3, 0.5); P.lfx = P.rfx = -0.02 * w; P.mm = 6; P.tl = -0.5 * w; break;
    case 'peek':
      w = plOb(plSg(t, 0.25, 0.7)); P.cr = 0.8 - 0.25 * w; P.sq = 0.9 + 0.05 * w; P.lhf = P.rhf = 1; P.hfx = 0.95 + 0.4 * plSg(t, 0, 0.3); P.hfy = 0.02 - 0.44 * plSg(t, 0, 0.3); P.bx = 0.1 * w; P.ln = -0.26 * w; P.ht = -0.12 * w;
      P.lx = 0.9 * plSg(t, 0.3, 0.6) - 1.5 * plPu(t, 1.2, 1.7, 0.12); P.ea = 0.6 - 0.9 * plSg(t, 0.5, 0.75); P.ew = 0.2 * w; P.lfx = P.rfx = -0.02; P.mm = 4; P.hn = 0.18 - 0.2 * w; P.tl = -0.5; break;
    case 'sulk':
      u = plPu(t, 3.0, 3.95, 0.22); v = plPu(t, 3.95, 4.3, 0.1); P.tw = 2.35; P.hy = -1.25 * u; P.lx = -0.9 * u; P.cr = 0.6; P.lfz = P.rfz = 0.05; P.lhx = P.rhx = -0.5; P.lhy = P.rhy = -0.5; P.lhz = P.rhz = 0.75;
      P.sq = 1 + 0.02 * br + 0.07 * v; P.hn = 0.16 - 0.3 * v; P.tl = -0.55 + 0.5 * plPu(plMod(t, 1.2), 0, 0.36, 0.12); P.ea = 0.25 - 0.3 * v; P.bl = 0.25; P.th = 0; P.ex = 0; P.du = 0; P.sp = 0; P.zz = 0; P.nt = 0; P.px = v; P.pr = 3; break;
    case 'startle':
      u = plPu(t, 0.04, 0.44, 0.15); v = plPu(t, 0.04, 0.62, 0.08); P.by = 0.14 * u; P.sq = 1 - 0.12 * plPu(t, 0, 0.07, 0.03) + 0.24 * plPu(t, 0.05, 0.32, 0.09) - 0.12 * plPu(t, 0.4, 0.62, 0.09);
      P.lhx = P.rhx = 0.2 + 0.85 * v; P.lhy = P.rhy = -0.95 + 1.25 * v; P.lfx = P.rfx = 0.06 * v; P.lfy = P.rfy = 0.13 * u; P.lfp = P.rfp = 0.4 * u; P.ea = -0.8 * v; P.tl = 0.9 * v; P.gs = 1 - 0.5 * u;
      w = plSg(t, 0.42, 0.5) * (1 - plSg(t, 0.62, 0.8)); P.bx = 0.008 * S(t * 70) * w; P.sw = plSg(t, 0.3, 0.45); P.ex = plPu(t, 0.04, 0.7, 0.08); P.mo = 0.45 * v; P.hn = -0.1 * v; P.fz = v; break;
    case 'dizzy':
      q = T * t / 1.2; P.bx = 0.06 * C(q); P.ln = -0.17 * C(q); P.bd = 0.1 * S(q); P.ht = 0.24 * C(q - 1); P.hy = 0.2 * S(q - 0.5); P.hn = 0.1 * S(q - 1); P.em = 4; P.st = 2; P.mm = 6;
      P.lfx = 0.035 * Math.max(0, C(q)); P.rfx = 0.035 * Math.max(0, -C(q)); P.lfy = 0.03 * Math.max(0, S(q)); P.rfy = 0.03 * Math.max(0, -S(q)); P.lhx = P.rhx = 0.5; P.lhy = -0.65 + 0.25 * S(q + 1); P.rhy = -0.65 - 0.25 * S(q + 1); P.ea = 0.3; P.ew = 0.25 * C(q - 1.4); P.px = t; break;
    case 'think':
      u = plPu(t, 3.7, 4.5, 0.15); P.lhf = 1; P.hfx = 0.3; P.hfy = -0.7; P.rhx = -0.35; P.rhy = -0.5; P.rhz = 0.6; P.ht = 0.15 - 0.1 * u; P.hy = 0.16 * (1 - u); P.lx = 0.7 * (1 - u); P.ly = 0.75 * (1 - u);
      P.rfp = -0.4 * plPu(plMod(t, 0.6), 0, 0.3, 0.1) * (1 - u); P.th = 1; P.px = t; P.ea = -0.45 * u; P.eo = 1 + 0.2 * u; P.sq = 1 + 0.018 * br + 0.04 * u; P.tg = 0.3 * S(T * t / 2.4); P.mm = u > 0.3 ? 1 : 7; P.ln = -0.03; break;
    case 'write':
      q = T * t / 0.6; P.pr = 1; P.hw = 1; P.px = 0.05 + 0.045 * S(q) + 0.04 * S(T * t / 2.4); P.pz = 0.27 + 0.02 * S(T * t / 0.4); P.bd = 0.3; P.hn = 0.32; P.ly = -0.9; P.lx = 0.5 * S(q) + 0.3;
      P.lhx = P.px - 0.03; P.lhy = 0.36; P.lhz = P.pz - 0.085; P.rhx = -(P.px - 0.045); P.rhy = 0.5; P.rhz = P.pz - 0.12; P.tn = 0.8; P.mm = 7; P.by = 0.006 * S(q * 2); P.ht = 0.06 * S(q); P.tg = 0.25 * S(T * t / 1.2); P.ea = -0.25 * plPu(t, 1.3, 1.6, 0.1); P.lfx = P.rfx = 0.02; break;
    case 'no':
      u = plPu(t, 0.1, 1.3, 0.16); q = T * 2.5 * t; P.hy = 0.5 * S(q) * u; P.em = u > 0.3 ? 3 : -1; P.bd = -0.09 * u; P.lhx = 0.5 * u + 0.2 * (1 - u) + 0.22 * S(q + 3.1) * u; P.rhx = 0.5 * u + 0.2 * (1 - u) - 0.22 * S(q + 3.1) * u;
      P.lhy = P.rhy = -0.95 + 0.95 * u; P.lhz = P.rhz = 0.08 + 0.75 * u; P.bl = 0.55 * u; P.sw = plSg(t, 0.2, 0.4); P.mm = u > 0.2 ? 6 : 0; P.ea = 0.3 * u; P.ew = -0.3 * S(q - 0.9) * u; P.sq = 1 - 0.03 * u; P.tw = 0.1 * S(q - 0.5) * u; break;
    case 'bow':
      u = plPu(t, 0.25, 1.6, 0.36); v = plPu(t, 0, 0.3, 0.12); w = plPu(t, 1.55, 1.95, 0.15); P.bd = 0.95 * u - 0.07 * v - 0.05 * w; P.hn = 0.4 * u; P.lhx = P.rhx = 0.2 - 0.3 * u; P.lhy = P.rhy = -0.95 + 0.2 * u; P.lhz = P.rhz = 0.08 + 0.4 * u;
      P.em = u > 0.5 ? 2 : -1; P.sq = 1 + 0.03 * v - 0.03 * u + 0.02 * w; P.mm = 0; P.bz = -0.03 * u; break;
    case 'sniff':
      u = plPu(t, 0.15, 1.75, 0.3); v = plPu(t, 0.5, 1.5, 0.12); q = T * 7 * t; P.bd = 0.42 * u - 0.05 * plPu(t, 0, 0.25, 0.1); P.hn = 0.2 * u + 0.05 * S(q) * v; P.bz = 0.03 * u; P.cr = 0.25 * u;
      P.hy = 0.3 * S(T * t / 1.3) * u; P.ea = -0.35 * u; P.tl = 0.5 * u; P.tg = 0.15 * S(q) * v; P.ly = -0.6 * u; P.lx = 0.5 * S(T * t / 1.3 + 0.5) * u; P.lhz = P.rhz = 0.08 + 0.3 * u; P.by = 0.006 * S(q) * v; P.lf = 0.4; P.mm = 7; break;
    case 'stretch':
      u = plPu(t, 0.25, 1.75, 0.45); v = plPu(t, 0.8, 1.6, 0.2); w = plPu(t, 1.7, 2.35, 0.22); P.sq = 1 - 0.06 * plPu(t, 0, 0.35, 0.15) + 0.17 * u - 0.05 * w; P.lhy = P.rhy = -0.95 + 2.0 * u; P.lhx = P.rhx = 0.2 + 0.25 * u;
      P.lfp = P.rfp = 0.5 * u; P.lfy = P.rfy = 0.02 * u; P.hn = -0.3 * u + 0.1 * w; P.em = u > 0.4 ? 3 : -1; P.mo = 0.5 * v; P.ln = 0.12 * S(T * t / 1.1) * v; P.bx = 0.004 * S(t * 46) * v; P.ea = 0.4 * u - 0.3 * w; P.tl = 0.6 * u; P.lf = 0.3; break;
    case 'scratch':
      u = plPu(t, 0.1, 1.4, 0.2); q = T * 6.5 * t; P.lhf = u; P.hfx = 1.9; P.hfy = 0.45 + 0.18 * S(q); P.ht = 0.3 * u + 0.03 * S(q) * u; P.hn = 0.08 * u; P.ln = 0.07 * u; P.rfp = 0.3 * u; P.em = u > 0.5 ? 1 : -1;
      P.e1 = 0.6 * u; P.tg = 0.5 * S(q / 2) * u; P.by = 0.005 * S(q) * u; P.sq = 1 - 0.03 * u; P.lf = 0.4; break;
    case 'tilt':
      u = plOb(plSg(t, 0.12, 0.5)); v = plPu(t, 0, 0.22, 0.09); P.ht = 0.34 * u - 0.05 * v; P.bd = 0.1 * u; P.bz = 0.02 * u; P.hn = -0.06 * u; P.ea = -0.4 * u; P.e1 = -0.3 * u; P.tl = 0.3 * u; P.eo = 1 + 0.15 * u - plPu(t, 0.02, 0.2, 0.07); P.sq = 1 - 0.03 * v + 0.02 * u; P.mm = 7; break;
    case 'doze':
      /* nodding off: droops, catches itself, gives in a little deeper, catches itself again */
      u = plSg(t, 0, 2.5) - plSg(t, 2.6, 2.78) * 0.85 + 0.6 * plSg(t, 3.1, 4.6) - 0.75 * plSg(t, 4.66, 4.8); v = plPu(t, 2.62, 3.05, 0.1); w = plPu(t, 4.68, 4.92, 0.08) + plPu(t, -0.12, 0.12, 0.08);
      P.hn = 0.5 * u * u + 0.03 * br - 0.1 * v; P.bd = 0.12 * u; P.ht = 0.16 * u; P.ln = 0.07 * u * S(T * t / 4.8); P.bx = 0.02 * u * S(T * t / 4.8); P.eo = plCl(0.75 - 0.75 * u + 1.1 * v + 0.9 * w, 0, 1.2); P.ea = 0.5 * u - 0.5 * v - 0.3 * w;
      P.sq = 1 + 0.028 * br - 0.03 * u + 0.05 * v; P.lf = 0; P.lhy = P.rhy = -0.95 + 0.1 * v; P.tl = -0.4 * u; P.mm = 4; P.mo = 0.1 * u; break;
    case 'watch':
      P.lk = 0.5; P.bd = 0.08; P.bz = 0.015; P.ea = -0.3; P.sq = 1 + 0.012 * br; P.tl = 0.25; P.tg = 0.25 * plPu(plMod(t, 1.6), 0, 0.4, 0.15) * S(T * t / 0.4); P.lf = 0.35; P.eo = 1.08; P.ht = 0.05 * S(T * t / 4.8); P.mm = 7; break;
    case 'paw':
      u = plPu(t, 0.2, 1.05, 0.16); v = plPu(t, 0, 0.26, 0.1); w = Math.max(0, S(T * (t - 0.36) / 0.3)) * plPu(t, 0.36, 0.96, 0.05); P.lhz = 0.08 + 0.85 * u + 0.25 * w - 0.4 * v; P.lhy = -0.95 + 0.75 * u - 0.12 * w + 0.15 * v; P.lhx = 0.2 - 0.15 * u;
      P.bd = 0.2 * u - 0.07 * v; P.ht = -0.15 * u; P.hn = 0.14 * u; P.ly = -0.5 * u; P.lx = 0.2 * u; P.ea = -0.3 * u + 0.25 * w; P.tw = -0.14 * u; P.bz = 0.02 * u - 0.02 * v; P.tl = 0.3 * u; P.lf = 0.3; P.mm = 7; break;
    case 'point':
      /* one arm held out to what is beside it, its body and its eyes going there too (palshow.js) */
      w = S(T * t / 2.4); P.pl = 1; P.rhz = 1.05; P.rhy = 0.02 + 0.05 * w; P.rhx = 0.3; P.lhz = 0.15; P.lhy = -0.8; P.lhx = 0.4; if (plProp[5] === 'u') { P.rhy = 0.62 + 0.05 * w; P.rhz = 0.75; } else if (plProp[5] === 'd') P.rhy = -0.35 + 0.05 * w; if (plProp.slice(0, 5) === 'stick' && plProp.slice(-1) === 'l') { u = P.lhx; P.lhx = P.rhx; P.rhx = u; u = P.lhy; P.lhy = P.rhy; P.rhy = u; u = P.lhz; P.lhz = P.rhz; P.rhz = u; } P.bd = 0.05; P.ht = -0.06 - 0.03 * w; P.hn = -0.04; P.lx = 0.3; P.tw = -0.12; P.ea = -0.2; P.tl = 0.3; P.tg = 0.25 * w; P.sq = 1 + 0.014 * br; P.lf = 0.5; P.mm = 1; break;
    case 'turn':
      /* a real turn: the pose starts plTurn before the facing asked for; the head goes first, then each foot steps round */
      q = plTurn; u = plOb(plSg(t, 0.14, 0.62)); v = plSg(t, 0.1, 0.4); w = plSg(t, 0.36, 0.68); f = plSg(t, 0, 0.3);
      P.tw = -q * (1 - u); P.lfa = -q * (1 - (q > 0 ? v : w)); P.rfa = -q * (1 - (q > 0 ? w : v)); P.lfy = 0.05 * S(Math.PI * (q > 0 ? v : w)); P.rfy = 0.05 * S(Math.PI * (q > 0 ? w : v));
      P.hy = plCl(q * (f - u), -0.85, 0.85); P.lx = plCl(q, -1, 1) * plPu(t, 0, 0.5, 0.12); P.sq = 1 - 0.05 * plPu(t, 0, 0.2, 0.08) + 0.04 * plPu(t, 0.2, 0.6, 0.15) - 0.03 * plPu(t, 0.58, 0.8, 0.08); P.ln = -0.06 * (q > 0 ? 1 : -1) * plPu(t, 0.1, 0.6, 0.15); P.lf = 0.3; break;
    case 'tease':
      u = plPu(t, 0.1, 1.45, 0.15); q = T * 3 * t; P.bd = 0.24 * u; P.ht = 0.22 * S(q) * u; P.tn = u; P.bx = 0.03 * S(q) * u; P.ln = -0.08 * S(q) * u; P.lhf = P.rhf = u; P.hfx = 2.1; P.hfy = 0.25 + 0.12 * S(q * 2);
      P.em = u > 0.3 ? 7 : -1; P.tg = 0.9 * S(q); P.by = 0.015 * Math.abs(S(q)) * u; P.mm = 1; P.mo = 0.3 * u; P.ea = -0.2 * u; break;
    case 'rps0': case 'rps1': case 'rps2':
      /* three pumps of the fist, then the hand comes out with what it chose (plMarks draws the sign over it) */
      w = plSg(t, 0.1, 0.2) * (1 - plSg(t, 1, 1.08)); u = (0.5 - 0.5 * C(T * (t - 0.15) / 0.3)) * w; v = plOb(plSg(t, 1.02, 1.22)); f = plSg(t, 0, 0.18);
      P.lhx = 0.2 + 0.1 * f; P.lhz = 0.08 + 0.5 * f + 0.3 * v; P.lhy = -0.95 + 0.55 * f + 0.38 * u + 0.25 * v; P.by = 0.014 * u; P.hn = 0.07 * u - 0.05 * v; P.bd = 0.06 * f + 0.08 * v; P.sq = 1 - 0.025 * u + 0.03 * v;
      P.lx = 0.35 * f; P.ly = -0.3 * f; P.tg = 0.4 * u; P.ea = -0.3 * v; P.pr = 4 + (+id.charAt(3)); P.px = plSg(t, 1.05, 1.16); P.lf = 0.4; break;
    case 'win':
      f = function (a) { const x = plCl((t - a) / 0.5, 0, 1), s = S(Math.PI * x); return s * s; }; u = f(0.12) + f(0.68); v = plSg(t, 0.04, 0.3); w = plSg(t, 1.3, 1.75);
      P.by = 0.15 * u; P.sq = 1 + 0.1 * u - 0.07 * plPu(t, 0, 0.16, 0.07) - 0.05 * plPu(t, 1.14, 1.34, 0.08); P.lhy = P.rhy = -0.95 + 1.85 * v - 1.45 * w; P.lhx = P.rhx = 0.2 + 0.45 * v - 0.08 * w; P.lhz = P.rhz = 0.08 - 0.25 * w;
      P.lfy = P.rfy = 0.11 * u; P.lfp = P.rfp = 0.5 * u; P.lfx = P.rfx = 0.02 * u; P.gs = 1 - 0.45 * u; P.st = plPu(t, 0.1, 1.9, 0.2); P.em = t < 1.3 ? 1 : -1; P.mo = 0.3 * v * (1 - w); P.ht = 0.1 * S(T * t / 1.1) * v; P.hn = -0.14 * v + 0.1 * w; P.tg = 0.7 * S(T * t / 0.4); P.ea = -0.4 * v; P.tl = 0.5 * v; P.bl = 0.3; break;
    case 'lose':
      /* droops, a drop of sweat, then a shrug and the tip of the tongue: no hard feelings */
      u = plSg(t, 0, 0.6); v = plSg(t, 1.35, 1.9); w = u * (1 - v); q = plPu(t, 1.5, 2.3, 0.2);
      P.bd = 0.32 * w; P.hn = 0.42 * w - 0.05 * v; P.sq = 1 - 0.06 * w + 0.02 * q; P.lhz = P.rhz = 0.08 + 0.3 * w; P.lhy = P.rhy = -0.95 + 0.5 * v; P.lhx = P.rhx = 0.2 + 0.45 * v; P.ht = 0.22 * v; P.ea = 0.6 * w - 0.2 * v; P.tl = -0.6 * w;
      P.sw = plPu(t, 0.45, 1.5, 0.15); P.em = v > 0.5 ? 1 : u > 0.5 ? 2 : -1; P.tn = 0.7 * v; P.mm = v > 0.5 ? 1 : 2; P.bl = 0.45 * v; P.cr = 0.2 * w; P.tg = 0.3 * S(T * t / 0.6) * v; P.by = 0.01 * q; break;
    case 'shiver':
      q = T * t * 20 / 2.4; u = 0.6 + 0.4 * S(T * t / 2.4); P.bx = 0.007 * S(q) * u; P.lhx = P.rhx = -0.3; P.lhy = -0.45 + 0.03 * S(q + 1) * u; P.rhy = -0.55 + 0.03 * S(q + 2) * u; P.lhz = P.rhz = 0.6; P.cr = 0.22; P.hn = 0.16; P.ht = 0.02 * S(q) * u;
      P.ea = 0.55; P.tl = -0.5; P.tg = 0.12 * S(q) * u; P.lfx = P.rfx = -0.018; P.mm = 6; P.eo = 0.85; P.em = plPu(t, 1.5, 2.2, 0.1) > 0.5 ? 3 : -1; P.sq = 0.97 + 0.008 * S(q) * u; P.lf = 0.3; P.bd = 0.08; break;
    case 'hot':
      /* fans itself with the right hand (the hand that holds a fan), head back, the tip of the tongue out */
      q = T * t / 0.3; P.pl = 1; P.rhx = 0.5; P.rhy = 0.12 + 0.1 * S(q); P.rhz = 0.55; P.pa = 0.6 * S(q + 0.8); P.hn = -0.18; P.mo = 0.24 + 0.08 * S(T * t / 1.2); P.tn = 0.5; P.sw = 1; P.ea = 0.4; P.tl = -0.4;
      P.sq = 0.97 + 0.02 * br; P.bd = -0.05; P.lhy = -0.9; P.lhx = 0.32; P.ln = 0.05 * S(T * t / 2.4); P.em = 7; P.bl = 0.5; P.ht = -0.08; P.lf = 0.5; break;
    case 'play':
      /* with what it holds (plProp). On an instrument the hands are placed on the thing itself, which app/palown.js
         draws at the same place: f its height on the body, g the table an instrument stands on */
      if (plProp !== 'mic') {
        q = T * t / 0.6; u = S(q); v = S(T * t / 2.4); w = plProp; f = K.by - (K.head ? 0.03 : 0.62 * K.br[1]); const g = plTabY(K), z = plTabZ(K), hl = 0.5 + 0.5 * u, hr = 0.5 - 0.5 * u;
        P.pl = 1; P.nt = 1; P.by = 0.008 * (1 - C(q)); P.ht = 0.09 * S(T * t / 1.2); P.hn = 0.08 + 0.04 * C(q); P.tg = 0.5 * u; P.rfp = 0.18 * (1 + S(q - 1)); P.ln = -0.04 * v; P.bx = 0.012 * v; P.lf = 0.5;
        if (w === 'ukulele' || w === 'guitar') { const s = w === 'guitar' ? 1.3 : 1; P.hw = 1; P.rhx = 0.035 + 0.012 * u; P.rhy = f + 0.035 * S(q + 0.5); P.rhz = K.br[2] + 0.115; P.lhx = 0.17 * s + 0.02 * S(T * t / 1.2); P.lhy = f + 0.095 * s; P.lhz = K.br[2] + 0.085; P.ly = -0.3; P.lx = 0.3; }
        else if (w === 'ranat' || w === 'khim' || w === 'drum') { P.pa = w === 'drum' ? 0 : 0.6 * S(T * t / 1.2) + 0.4 * v; P.lhx = 0.3 + 0.2 * P.pa; P.rhx = 0.3 - 0.2 * P.pa; P.lhy = -0.5 + 0.45 * hl * hl; P.rhy = -0.5 + 0.45 * hr * hr; P.lhz = P.rhz = 0.75; P.hn = 0.2; P.ly = -0.6; P.lx = 0.5 * P.pa; P.bd = 0.1; }
        else if (w === 'piano') { P.hw = 1; P.pa = 0.6 * S(T * t / 1.2) + 0.4 * v; P.lhx = 0.085 + 0.035 * P.pa; P.rhx = 0.085 - 0.03 * S(T * t / 0.8); P.lhy = g + 0.03 + 0.03 * hl; P.rhy = g + 0.03 + 0.03 * hr; P.lhz = P.rhz = z - 0.035; P.hn = 0.22; P.ly = -0.6; P.bd = 0.12; }
        else if (w === 'flute') { P.lhf = 0.8; P.rhf = 0.62; P.hfx = 0.22; P.hfy = -0.95; P.lhx = P.rhx = 0.1; P.lhy = -0.4 + 0.02 * u; P.rhy = -0.6 - 0.02 * u; P.lhz = P.rhz = 0.75; P.mm = 4; P.em = 1; P.bl = 0.3; P.hn = 0.02 + 0.03 * C(q); P.ln = -0.07 * v; }
        else if (w === 'bell') { P.rhx = 0.42; P.rhy = 0.05 + 0.05 * C(q * 2); P.rhz = 0.45; P.pa = 0.7 * S(q * 2); }
        else if (w === 'book') { P.hw = 1; P.nt = 0; P.lhx = P.rhx = 0.085; P.lhy = P.rhy = f + 0.03; P.lhz = P.rhz = K.br[2] + 0.13; P.hn = 0.3; P.ly = -0.8; P.lx = 0.6 * S(T * t / 1.2); P.by = 0; P.tg = 0.2 * u; P.rfp = 0; P.mm = 7; }
        else if (w === 'cards') { P.nt = 0; P.rhx = 0.3; P.rhy = -0.05; P.rhz = 0.55; P.lhx = 0.1; P.lhy = -0.2 + 0.1 * u; P.lhz = 0.6; P.lx = -0.4; P.ly = 0.1; P.rfp = 0; }
        else if (w === 'fan') { P.nt = 0; P.rhx = 0.5; P.rhy = 0.12 + 0.1 * S(q * 2); P.rhz = 0.55; P.pa = 0.6 * S(q * 2 + 0.8); }
        else if (w === 'icecream') { const k = plPu(plMod(t, 1.2), 0.15, 0.85, 0.2); P.nt = 0; P.rhf = 0.82 * k; P.hfx = 0.2; P.hfy = -0.85; P.rhx = 0.2; P.rhy = -0.25; P.rhz = 0.55; P.tn = 0.8 * k; P.em = 1; P.bl = 0.35; P.hn = 0.08 * k; P.rfp = 0; }
        else if (w === 'umbrella') { P.nt = 0; P.rhx = 0.25; P.rhy = -0.2 + 0.03 * u; P.rhz = 0.45; P.pa = 0.25 * v; P.ht = 0.12 * v; }
        else { P.pl = 0; P.lhx = P.rhx = 0.06 + 0.2 * hl; P.lhy = P.rhy = -0.25; P.lhz = P.rhz = 0.7; }
        break;
      }
    /* falls through: playing a microphone is singing */
    case 'sing':
      q = T * t / 1.2; u = S(q); P.bx = 0.03 * u; P.ln = -0.06 * u; P.ht = 0.1 * S(q + 0.5); P.hn = -0.12 - 0.06 * C(q * 2); P.by = 0.012 * (1 - C(q * 2)); P.nt = 1; P.tg = 0.5 * S(q * 2); P.rfp = 0.2 * (1 + S(q * 2));
      P.mo = plMo >= 0 ? plMo : plCl(0.34 + 0.25 * S(T * t / 0.6) + 0.14 * S(T * t / 0.8 + 1), 0.05, 1); P.mm = 1; P.lhx = 0.7; P.lhy = -0.15 + 0.3 * u; P.lhz = 0.3; P.sq = 1 + 0.02 * br; P.lf = 0.5;
      if (plProp === 'mic') { P.pl = 1; P.rhf = 0.9; P.hfx = 0.3; P.hfy = -0.95; P.rhx = 0.2; P.rhy = -0.4; P.rhz = 0.6; } else { P.rhx = 0.7; P.rhy = -0.15 - 0.3 * u; P.rhz = 0.3; } break;
  }
  if (A.own && typeof PPL_POSE === 'object') PPL_POSE[id](P, t, K, br); /* the poses of palplay.js */
  if (plHand) plfAct(P, id);
}
/* the pose asked for, dt seconds earlier (0 for now): the act, blended from another when the caller says so */
function plPoseAt(P, r, o, dt) {
  plBw = plCl(((o.breath == null ? 1 : +o.breath) - 0.5) / 2, 0, 1); plTurn = o.turn == null ? Math.PI : plCl(+o.turn, -Math.PI, Math.PI);
  plProp = PL_PI[o.prop] === 1 ? o.prop : ''; plMo = o.mouth == null ? -1 : plCl(+o.mouth || 0, 0, 1);
  plHand = plProp ? '' : r.hold || ''; /* a thing of a festival gives way to any other thing (app/palown.js) */
  plPoseR(P, o, dt, r.K, 0); plVary(P, o.vary, o.act); if (plHand) plfCarry(P, o);
  const C = plProp && PL_CARRY[plProp]; if (C) { const w = (1 - plCl(P.pl, 0, 1)) * (1 - plCl(P.rhf, 0, 1)) * (1 - plCl(P.hw, 0, 1)); P.rhx += (C[0] - P.rhx) * w; P.rhy += (C[1] - P.rhy) * w; P.rhz += (C[2] - P.rhz) * w; }
  return P;
}
/* from may itself be a blend (from.from and from.mix, three deep): a blend cut short starts from the pose shown */
const PL_NEST = true, PL_PN = [plPose0(), plPose0(), plPose0(), plPose0(), plPose0(), plPose0()];
function plPoseR(P, o, dt, K, lv) {
  const m = o.from && lv < 3 ? plSm(o.mix == null ? 1 : +o.mix) : 1;
  if (m >= 1) { plAct(P, o.act, (+o.t || 0) - dt, K); return; }
  const A = PL_PN[lv * 2], B = PL_PN[lv * 2 + 1];
  plPoseR(A, o.from, dt, K, lv + 1); plAct(B, o.act, (+o.t || 0) - dt, K);
  /* a whole turn (the spin of the dance) is the same pose: blend the short way */
  const d = plTwDiff(B.tw, A.tw), tw = A.tw + d * m;
  for (let i = 0; i < PL_PF.length; i++) { const f = PL_PF[i]; P[f] = A[f] + (B[f] - A[f]) * m; }
  P.tw = tw; const W = m < 0.5 ? A : B; P.em = W.em; P.mm = W.mm; P.pr = W.pr;
}
/* the same act a little different each time: vary is a whole number; odd ones play the act the other way round
   (the other hand waves), and the small moves are a little bigger or smaller */
const PL_SW = ['lhx', 'rhx', 'lhy', 'rhy', 'lhz', 'rhz', 'lhf', 'rhf', 'lfx', 'rfx', 'lfy', 'rfy', 'lfz', 'rfz', 'lfp', 'rfp', 'lfa', 'rfa'], PL_NG = ['bx', 'ln', 'tw', 'ht', 'hy', 'lx', 'ew', 'tg', 'lfa', 'rfa'];
function plHash(n) { const x = Math.sin(n * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); }
function plVary(P, v, act) {
  v = Math.floor(+v || 0); if (!v) return;
  const a = 0.86 + 0.3 * plHash(v); P.ht *= a; P.ea *= a; P.tg *= 2 - a; P.hn *= 2 - a;
  if ((v & 1) && act !== 'turn') { for (let i = 0; i < PL_SW.length; i += 2) { const x = P[PL_SW[i]]; P[PL_SW[i]] = P[PL_SW[i + 1]]; P[PL_SW[i + 1]] = x; } for (let i = 0; i < PL_NG.length; i++) P[PL_NG[i]] = -P[PL_NG[i]]; P.e1 = -P.e1; if (P.pr === 1) P.px = -P.px; }
}

/* ----- a character ----- */
function plNew(o) {
  o = o || {};
  let D = PL_KINDS[0]; for (let i = 0; i < PL_KINDS.length; i++) if (PL_KINDS[i].id === o.kind) D = PL_KINDS[i];
  const col = plHexOk(o.col, D.cols[0][1]), col2 = plHexOk(o.col2, D.c2), acc = [];
  if (Array.isArray(o.acc)) for (let i = 0; i < o.acc.length; i++) for (let j = 0; j < PL_ACC.length; j++) if (PL_ACC[j].id === o.acc[i] && acc.indexOf(PL_ACC[j].id) < 0) acc.push(PL_ACC[j].id);
  const K0 = PL_K[D.id] || PL_K.puff; let eyes = K0.eye; for (let i = 0; i < PL_EYES.length; i++) if (PL_EYES[i].id === o.eyes) eyes = i;
  const seed = Math.abs(Math.floor(+o.seed || 0)) % 9973;
  const r = { kind: D.id, K: K0, col: col, col2: col2, size: plCl(+o.size || 1, 0.5, 2), eyes: eyes, acc: acc, seed: seed, pal: plPal(col, col2, false), pald: plPal(col, col2, true), has: {} };
  for (let i = 0; i < acc.length; i++) r.has[acc[i]] = 1;
  /* the kind a person draws (app/palown.js): its parts come from the drawing */
  if (typeof poNew === 'function') poNew(r, o);
  /* pen ink that is dark on light paper turns light on dark paper */
  if (r.K.ink) { const b = plRgb(col), l = (b[0] * 3 + b[1] * 6 + b[2]) / 10; if (l < 150) { const m = plMix(b, [250, 244, 232], Math.max(b[0], b[1], b[2]) - Math.min(b[0], b[1], b[2]) < 40 ? 0.95 : 0.6); r.pald = plPal('#' + ((1 << 24) + (Math.round(m[0]) << 16) + (Math.round(m[1]) << 8) + Math.round(m[2])).toString(16).slice(1), col2, true); } }
  if (r.K.ink) { r.pal.ink = r.pal.f[0]; r.pald.ink = r.pald.f[0]; }
  return r;
}
/* eyes: one or two blinks every 4.8 s; the seed moves them so that two companions do not blink together */
function plBlink(t, seed) {
  const x = plMod(t + (seed % 16) * 0.3, 4.8), b = function (a) { return x > a && x < a + 0.16 ? 1 - Math.abs((x - a) / 0.08 - 1) : 0; };
  return 1 - Math.max(b(1.9), b(4.1), seed % 3 === 1 ? 0 : b(4.34));
}

/* ----- build: the pose into solids, limbs and marks. Returns nothing: the pools hold the picture ----- */
const PL_S = { e: 0, m: 0, b: 0, bl: 0, eo: 1, mo: 0, tn: 0, lx: 0, ly: 0, t: 0 };
const PL_HF = new Float64Array(12); let plHx = 0, plHy = 0, plHz = 0, plHr = 0;
function plTwDiff(a, b) { let d = (a - b) % PL_TAU; if (d > Math.PI) d -= PL_TAU; if (d < -Math.PI) d += PL_TAU; return d; }
function plBuild(r, o) {
  o = o || {};
  const K = r.K, P = plPoseAt(PL_P0, r, o, 0), P1 = plPoseAt(PL_P1, r, o, 0.09), P2 = plPoseAt(PL_P2, r, o, 0.2), PF = plPoseAt(PL_P3, r, o, -0.14), S = PL_S, F = PL_F, t = +o.t || 0, tn = o.now == null ? t : +o.now || 0;
  plN = 0; plDn = 0; plFi = 0; plQn = 0;
  const LG = PL_LG; LG[0] = (P1.lhx - P.lhx) * 0.6; LG[1] = (P1.lhy - P.lhy) * 0.6; LG[2] = (P1.lhz - P.lhz) * 0.6; LG[3] = (P1.rhx - P.rhx) * 0.6; LG[4] = (P1.rhy - P.rhy) * 0.6; LG[5] = (P1.rhz - P.rhz) * 0.6;
  /* ----- alive: on top of every act, small things that never repeat exactly. en: how lively, te: how tense ----- */
  const en = plCl(o.energy == null ? 0.5 : +o.energy, 0, 1), te = plCl(+o.tense || 0, 0, 1), le = plCl(+o.lean || 0, -1, 1), lf = P.lf * (0.45 + 1.1 * en), sd = r.seed * 0.37 + (+o.vary || 0) * 1.9, yw = +o.yaw || 0;
  P.bx += lf * (0.006 * Math.sin(tn * 0.53 + sd) + 0.004 * Math.sin(tn * 0.91 + sd * 2)) + 0.05 * le + 0.004 * te * Math.sin(tn * 52);
  P.ln += -lf * 0.012 * Math.sin(tn * 0.53 + sd + 0.5) - 0.13 * le; P.ht += lf * 0.025 * Math.sin(tn * 0.37 + sd * 3) - 0.08 * le; P.hy += lf * 0.035 * Math.sin(tn * 0.29 + sd * 5); P.hn += lf * 0.02 * Math.sin(tn * 0.43 + sd * 4) - (en - 0.5) * 0.14 - 0.05 * te;
  const RS = K.rest; P.ln += RS[0] * lf; P.bx -= RS[0] * 0.3 * lf; P.ht += RS[1] * lf; P.tw += RS[2] * lf; P.hy -= RS[2] * 0.8 * lf; P.lhx += RS[3] * lf; P.rhx += RS[4] * lf; P.hn += RS[5] * lf;
  P.sq += (en - 0.5) * 0.024 - 0.035 * te; P.lhy += 0.12 * te; P.rhy += 0.12 * te; P.lhx -= 0.08 * te; P.rhx -= 0.08 * te; P.tl += (en - 0.5) * 0.5 - 0.6 * te;
  P.tg += lf * 0.2 * Math.sin(tn * 1.7 + sd) * (0.5 + 0.5 * Math.sin(tn * 0.23 + sd)) + (+o.tail || 0); P.ea += -(en - 0.5) * 0.5 + (+o.ear || 0); P.eb += 0.35 * te;
  /* an ear flicks now and then, one ear more than the other; the eyes dart and rest */
  const ei = Math.floor(tn / 2.3 + sd), eh = plHash(ei + sd), ef = eh < 0.4 ? plPu(tn / 2.3 + sd - ei, 0.3 + eh, 0.42 + eh, 0.05) * lf : 0; P.ea -= 0.25 * ef; P.e1 += (eh < 0.2 ? 0.5 : -0.5) * ef;
  const gi = Math.floor(tn / 1.1 + sd), gu = plSm((tn / 1.1 + sd - gi) / 0.09), g0 = plHash(gi - 1 + sd * 7), g1 = plHash(gi + sd * 7), h0 = plHash(gi - 1 + sd * 3), h1 = plHash(gi + sd * 3);
  const dgx = ((g0 < 0.55 ? 0 : g0 - 0.78) * (1 - gu) + (g1 < 0.55 ? 0 : g1 - 0.78) * gu) * 2.4 * lf, dgy = ((g0 < 0.55 ? 0 : h0 - 0.5) * (1 - gu) + (g1 < 0.55 ? 0 : h1 - 0.5) * gu) * 1.2 * lf;
  /* follow-through: what the body did a moment ago, and how fast the caller moves it, still move the soft parts */
  const cy = Math.cos(yw), sy = Math.sin(yw), mvx = plCl(+o.vx || 0, -3, 3), mvy = plCl(+o.vy || 0, -3, 3);
  const vy1 = (P.by - P1.by) / 0.09 + (P.sq - P1.sq) * 3 + mvy * 0.7, vy2 = (P1.by - P2.by) / 0.11 + (P1.sq - P2.sq) * 2.4 + mvy * 0.8;
  const vx1 = (P.bx - P1.bx) / 0.09 - (P.ln - P1.ln) * 4 + plTwDiff(P.tw + P.hy, P1.tw + P1.hy) * 2.2 + mvx * cy * 1.1, vx2 = (P1.bx - P2.bx) / 0.11 - (P1.ln - P2.ln) * 3.4 + plTwDiff(P1.tw + P1.hy, P2.tw + P2.hy) * 1.9 + mvx * cy * 1.3;
  const vb1 = (P.bd + P.hn - P1.bd - P1.hn) * 3.2 - mvx * sy * 0.5, vb2 = (P1.bd + P1.hn - P2.bd - P2.hn) * 2.7 - mvx * sy * 0.6;
  const EA = P.ea + plCl(vy1 * 0.42, -0.7, 0.7), EA2 = P.ea + plCl(vy2 * 0.5, -0.8, 0.8), EW = P.ew + plCl(-vx1 * 0.3, -0.6, 0.6), EW2 = P.ew + plCl(-vx2 * 0.36, -0.7, 0.7);
  const EB = P.eb + plCl(-vb1 * 0.5, -0.6, 0.6), EB2 = P.eb + plCl(-vb2 * 0.6, -0.7, 0.7), E1 = P.e1;
  /* the face. The eyes go first: they look where the head will be in a moment, and blink on a big turn */
  const fid = o.face && PL_FACES[o.face] ? o.face : (PL_ACTFACE[o.act] || 'calm'), FC = PL_FACES[fid], ld = plTwDiff(PF.hy + PF.tw, P.hy + P.tw), am = Math.abs(ld);
  S.e = P.em >= 0 ? P.em : FC.e; S.m = P.mm >= 0 ? P.mm : FC.m; S.b = P.em >= 0 && P.em !== 7 ? 0 : FC.b; S.bl = plCl(FC.bl + P.bl, 0, 1); S.mo = P.mo; S.tn = P.tn; S.t = t;
  if (r.eyes === 3 && S.e === 0) S.e = 7;
  S.eo = plCl(P.eo * (0.84 + 0.32 * en) * (1 + 0.15 * te), 0, 1.3) * (o.blink == null ? plBlink(tn, r.seed + (+o.vary || 0)) * (1 - plSm((am - 0.22) / 0.2) * plSm((0.9 - am) / 0.2)) : 1 - plCl(+o.blink, 0, 1));
  const lk = o.look || 0, lkx = lk ? +lk[0] || 0 : 0, lky = lk ? +lk[1] || 0 : 0; S.lx = plCl(P.lx + lkx + dgx + plCl(ld * 2.6, -1, 1), -1, 1); S.ly = plCl(P.ly + lky + dgy, -1, 1);
  /* the root: the reader's view, then the turn of the character, then a squash the caller asks for */
  const es = plCl(o.squash == null ? 1 : +o.squash || 1, 0.4, 1.8), ew = 1 / Math.sqrt(es);
  F[0] = 1; F[1] = 0; F[2] = 0; F[3] = 0; F[4] = 1; F[5] = 0; F[6] = 0; F[7] = 0; F[8] = 1; F[9] = 0; F[10] = 0; F[11] = 0;
  plFrx(o.pitch != null ? +o.pitch || 0 : o.ground != null ? +o.ground || 0 : PL_GROUND); plFry(yw); plFs(ew, es, ew);
  /* the body: lowered by a crouch and by a squash (the legs fold), turned about the hips */
  const sq = plCl(P.sq, 0.5, 1.5), sw = 1 / Math.sqrt(sq), hipY = K.hipY, pv = K.by - hipY;
  const lie = plSm(P.li * 2 - 1), crr = P.cr + (1 - P.cr) * plSm(P.li * 2), byy = P.by - crr * K.drop - (1 - sq) * hipY * 0.7, hy = P.hy + plCl(P.lx + lkx, -1, 1) * P.lk, hn = P.hn - plCl(P.ly + lky, -1, 1) * P.lk * 0.55;
  if (r.own) return poBuild(r, o, P, yw, es, ew, sq, sw, byy, hy, hn, t);
  plFpush(); plFt(P.bx, hipY + byy, P.bz); plFry(P.tw); plFrz(P.ln + (K.head ? 0 : P.ht * 0.5)); plFrx(P.bd - 1.35 * lie); plFs(sw, sq, sw); plFt(0, pv, 0);
  /* joints of the body, in view space */
  plP(K.hipX, -pv, 0); const hlx = plX, hly = plY, hlz = plZ; plP(-K.hipX, -pv, 0); const hrx = plX, hry = plY, hrz = plZ;
  plP(K.sh[0], K.sh[1], K.sh[2]); const slx = plX, sly = plY, slz = plZ; plP(-K.sh[0], K.sh[1], K.sh[2]); const srx = plX, sry = plY, srz = plZ;
  const kind = r.kind, br = K.br; let face = null, faz = 0, fel = 0, nkx = 0, nky = 0;
  if (kind === 'puff') {
    /* a low cloud of wool on tiny feet: lumps in one outline, a tuft that tells the mood, a face that turns in the wool */
    plEll(0, 0, -0.02, br[0], br[1], br[2], 0, 1, 1, 0);
    for (let i = 0; i < 7; i++) { const a = 0.45 + i * PL_TAU / 7, s = Math.sin(a), w = 0.125 + 0.025 * s; plEll(Math.cos(a) * 0.28, 0.01 + s * 0.19, 0.08, w, w, 0.13, 0, 1, 0, 0); if (i !== 5) plDec(9, 0.5 * Math.cos(a), 0.3 * s, 0, 0, 0.026, 0, 0, 0, i * 2.2); }
    for (let i = -1; i < 2; i += 2) { plEll(i * 0.2, 0.02, -0.19, 0.17, 0.18, 0.15, 0, 1, 0, 0); plDec(9, i * 1.2, 0.2, 0, 0, 0.03, 0, 0, 0, i); plDec(9, 3.3 - i * 0.75, 0.3 * i - 0.05, 0, 0, 0.034 - 0.008 * i, 0, 0, 0, 2.3 * i); plDec(9, 3.0 + i * 0.3, -0.55 - 0.2 * i, 0, 0, 0.022, 0, 0, 0, i + 4); }
    plFpush(); plFt(0.04, br[1] - 0.05, -0.02); plFrz(EW * 0.5 - 0.2); plFrx(-EB * 0.5); plEll(0, 0.07, 0, 0.125, 0.11 - EA * 0.03, 0.12, 0, 1, 0, 0); plDec(9, 0.2, 0.3, 0, 0, 0.026, 0, 0, 0, 1);
    plFt(0.05, 0.15, 0); plFrz(EW2 * 0.7 - EA2 * 0.6 - 0.3 * E1); plEll(0.015, 0.02, 0, 0.066, 0.07 - EA * 0.02, 0.066, 0, 1, 0, 0); plFpop();
    plFpush(); plFt(0, -0.08, -0.27); plFry(P.tg * 0.5 - EW2 * 0.5); plFrx(-P.tl * 0.5 + EA2 * 0.4); plEll(0, 0, -0.06, 0.085, 0.085, 0.085, 0, 1, 0, 0); plFpop();
    plFpush(); plFry(hy * 0.75); plFrx(hn * 0.75); plFrz(P.ht);
    const cb = r.coat ? 0.2 * plSm((F[plFi * 12 + 8] + 0.4) / 0.6) : 0; /* above a coat */
    face = plEll(0, -0.035, 0.165, 0.21, 0.165, 0.14, 1, 0, 1, 0.12 + cb); for (let i = 0; i < 12; i++) PL_HF[i] = PL_O[i];
    plFace(r, K, 0, 0, 1);
    plEll(-0.075, 0.115, 0.235, 0.095, 0.058, 0.07, 0, 2, 0, 0.3 + cb); plEll(0.07, 0.135, 0.225, 0.08, 0.052, 0.07, 0, 2, 0, 0.3 + cb); plFpop();
  } else if (kind === 'sprout') {
    /* one bean, bent like a comma: the belly leads, the face is high on the upper half, a seam runs down its side.
       It still wears its seed coat as a hood, and its two seed leaves open from under the hood like ears */
    plEll(0, 0, 0.03, br[0], br[1], br[2], 0, 9, 1, 0); plDec(9, 1.35, 0.1, 0, 0, 0.15, 0, 0, 3); plDec(8, -0.6, 0.3, 0, 0, 0.06, 0.09, 0, 1, 0.4);
    plFpush(); plFt(0.01, 0.11, 0); plFry(hy * 0.6); plFrx(hn * 0.6); plFrz(P.ht * 0.5 + 0.2);
    plEll(0, 0.19, -0.035, 0.172, 0.19, 0.16, 1, 2, 1, 0); plFpush(); plFt(0, 0.27, -0.165); plFrx(-1.25 - EB2 * 0.5); plEll(0, 0.035, 0, 0.034, 0.06, 0.034, 1, 2, 0, -0.01); plFpop();
    for (let i = -1; i < 2; i += 2) { const s = i > 0 ? 1 : 0.7; plFpush(); plFt(i * 0.14, 0.2, -0.07); plFrz(i * (-0.55 - 0.8 * (EA2 + i * E1)) + EW2 * 0.5); plFrx(-0.3 - EB2 * 0.6); plEll(i * 0.085 * s, 0, 0, 0.098 * s, 0.026, 0.056 * s, 9, 0, 0, -0.02); plDec(9, 0, 1.3, 0, 0, 0.06 * s, 0, 9, 3); plFpop(); }
    face = plEll(0, 0.15, 0, 0.165, 0.2, 0.155, 0, 9, 1, 0.03); for (let i = 0; i < 12; i++) PL_HF[i] = PL_O[i];
    faz = hy * 0.3; fel = -hn * 0.3; plDec(1, 0.1, 1.5, 0, 0, 0.15, 0.125, 1); plDec(1, 3.14, 0.45, 0, 0, 0.2, 0.23, 1); plDec(1, 2, 0.6, 0, 0, 0.1, 0.2, 1); plDec(1, -2, 0.6, 0, 0, 0.1, 0.2, 1); plFace(r, K, faz, fel, 1); plAccHead(r, K, face, faz, fel, EW2, EA2); plFpop();
  } else if (kind === 'stick') {
    /* the spine: one line from the hip to the neck, bowed by the lean and the bend: the line of action */
    plP(0, -pv, 0); const ax = plX, ay = plY, az = plZ; plP(-P.ln * 0.16 + 0.012, -0.02, -0.03 - P.bd * 0.09); const cx = plX, cy = plY; plP(0, K.head[0] - 0.12, 0); nkx = plX; nky = plY;
    plLimb(ax, ay, az, cx, cy, nkx, nky, plZ, 0.016, 0, 0, 0.0105);
  } else if (kind === 'tail') {
    plEll(0, 0, 0, br[0], br[1], br[2], 0, 8, 1, 0); plDec(1, 0, -0.1, 0, 0, 0.085, 0.11, 1); plDec(9, 1.2, 0.1, 0, 0, 0.03, 0, 0, 1); plDec(1, 2.8, 0.2, 0, 0, 0.02, 0.1, 2); plDec(1, -2.8, 0.2, 0, 0, 0.02, 0.1, 2);
    /* the tail is the character: a plume bigger than the body, carried to one side so the head shows from behind,
       swung round as a seat and a blanket when the body is down, streaming behind a run */
    const wr = P.cr, up = 1 - 0.75 * wr - 0.6 * P.sp, ti = plItem(1, 0), fz = P.fz, W = [0.06, 0.11, 0.142, 0.125, 0.08]; ti.c = 0; ti.g = 3; ti.a = 1; ti.q = plQn; ti.n = 5;
    plFpush(); plFt(0.02, -0.07, -0.08); plFry(1.05 + 0.75 * wr + P.tg * 0.3 - EW * 0.3); plFrz(-0.72 * up); plFrx(-P.tl * 0.25 + EA * 0.12 - 0.5 * P.sp - 0.3 * wr);
    for (let i = 0; i < 5; i++) {
      if (i === 1) { plFt(0, 0.11, -0.17); plFry(P.tg * 0.35 - EW2 * 0.4 + 0.5 * wr); plFrx(-P.tl * 0.3 + EA * 0.2); }
      else if (i === 2) { plFt(0, 0.17 * up + 0.02, -0.03 - 0.16 * (1 - up)); plFry(P.tg * 0.3 - EW2 * 0.4 + 0.5 * wr); plFrx((-0.3 - P.tl * 0.3) * up + EA2 * 0.3 + 0.9 * fz); }
      else if (i) { plFt(0, (0.22 - i * 0.03) * up + 0.01, 0.01 + i * 0.02 - 0.14 * (1 - up)); plFrx(-0.45 * up + EA2 * 0.35 - 0.75 * fz); plFrz(0.5 * fz); }
      plP(0, 0, i ? 0 : -0.04); plQ(plX, plY, W[i] * (1 + (i ? 0.42 : 0) * fz)); ti.z += plZ / 5;
    }
    /* the tip in the second colour: the end of the same plume, in the same outline */
    const q = plQn * 3 - 6, tp = plItem(1, ti.z + 0.002); tp.c = 1; tp.g = 3; tp.a = 0; tp.q = plQn; tp.n = 2; plQ(PL_Q[q] * 0.4 + PL_Q[q + 3] * 0.6, PL_Q[q + 1] * 0.4 + PL_Q[q + 4] * 0.6, 0.098); plQ(PL_Q[q + 3], PL_Q[q + 4], 0.08);
    plFpop();
  } else if (typeof PL_X !== 'undefined' && PL_X[kind]) PL_X[kind].body(r, K, P, { EW2, EA2 });
  else {
    /* an egg on long legs: the wide end below with the face low on it, the narrow end above, one curl of down */
    face = plEll(0, 0, 0, br[0], br[1], br[2], 0, 1, 1, 0); for (let i = 0; i < 12; i++) PL_HF[i] = PL_O[i];
    faz = hy * 0.85; fel = -hn * 0.7;
    plDec(1, 0, -0.85, 0, 0, 0.15, 0.13, 1); plDec(9, 1.5, 0.1, 0, 0, 0.03, 0, 0, 2); plDec(9, -1.6, -0.1, 0, 0, 0.03, 0, 0, 2); plDec(9, 3, 0.2, 0, 0, 0.03, 0, 0, 2); plFace(r, K, faz, fel, r.has.ghost);
    plEll(0, 0.15, -0.005, 0.155, 0.2, 0.145, 0, 1, 0, -0.08);
    /* beak: two halves, the lower one drops when the mouth opens */
    const bo = plCl(S.mo + (S.m === 1 ? 0.25 : 0) + (S.m === 4 ? 0.2 : 0), 0, 1), bz = Math.cos(faz) * Math.cos(K.face[3] + fel), bxx = Math.sin(faz) * Math.cos(K.face[3] + fel), byb = Math.sin(K.face[3] + fel);
    plFpush(); plFt(bxx * br[0] * 0.98, byb * br[1] * 0.98, bz * br[2] * 0.98); plFry(faz); plFrx(-(K.face[3] + fel) * 0.5);
    plFpush(); plFrx(bo * 0.5); plEll(0, -0.011, 0.01, 0.034, 0.016, 0.04, 4, 0, 0, 0.03); plFpop(); plEll(0, 0.005, 0.016, 0.04, 0.02, 0.052, 4, 0, 0, 0.032);
    if (r.has.mask) plEll(0, -0.004, 0.026, 0.058, 0.044, 0.046, 3, 0, 1, 0.05);
    plFpop();
    /* a curl of down on the narrow end, and a tail that perks */
    plFpush(); plFt(0, 0.33, -0.01); plFrz(EW * 0.6 + 0.25); plFrx(-0.2 - EB2 * 0.8); plEll(0, 0.04, 0, 0.026, 0.06, 0.026, 0, 2, 0, 0.004); plFt(0, 0.085, 0); plFrz(-0.9 - EA2 * 0.7 + EW2 * 0.5); plEll(0, 0.035, 0, 0.022, 0.05, 0.022, 0, 2, 0, 0.004); plFpop();
    plFpush(); plFt(0, -0.1, -br[2] + 0.03); plFry(P.tg * 0.5 - EW2 * 0.4); plFrx(0.95 + P.tl * 0.5 - EA2 * 0.4); plEll(0, 0, -0.09, 0.05, 0.026, 0.1, 0, 0, 0, 0); plFpop();
  }
  plAccBody(r, K, P, EW2, EA2); if (r.coat) plfCoat(r, K);
  /* the head, when it is a part of its own */
  if (K.head) {
    const H = K.head, hs = Math.pow(sq, 0.25);
    plFpush(); plFt(0, H[0] - 0.14, H[1]); plFs(hs, 1 / (hs * hs), hs); plFry(hy); plFrx(hn); plFrz(P.ht); plFt(0, 0.14, 0);
    if (kind === 'tail') for (let i = -1; i < 2; i += 2) {
      /* small round ears set low and wide, and full cheeks: a head wider than it is tall, in one outline */
      plFpush(); plFt(i * 0.15, 0.085, -0.02); plFrz(-i * (0.75 + (EA + i * E1) * 0.75) + EW * 0.5); plFrx(-0.1 - EB2 * 0.7);
      plEll(0, 0.06, 0, 0.05, 0.078, 0.028, 0, 9, 0, 0.09); plDec(1, 0, -0.1, 0, 0, 0.026, 0.046, 5); plFpop();
      plEll(i * 0.15, -0.065, 0.03, 0.085, 0.07, 0.09, 1, 9, 0, 0.1);
    }
    if (typeof PL_X !== 'undefined' && PL_X[kind]) face = PL_X[kind].head(r, K, P, { EA, EW, EB2, E1 }); else {
    face = plEll(0, 0, 0, H[2], H[3], H[4], 0, kind === 'tail' ? 9 : 0, K.ink ? 2 : 1, 0.12);
    for (let i = 0; i < 12; i++) PL_HF[i] = PL_O[i];
    if (kind === 'tail') { plDec(1, 0, -0.75, 0, 0, 0.17, 0.11, 1); for (let i = -1; i < 2; i += 2) { plDec(1, i * 0.3, 0.95, 0, 0, 0.02, 0.085, 2); plDec(1, 3.14 + i * 0.5, 0.5, 0, 0, 0.022, 0.1, 2); } } else if (!K.ink) plDec(8, 0.7, 0.5, 0, 0, 0.06, 0.04, 0, 0, 0.3);
    plFace(r, K, 0, 0, 1);
    /* a small nose that stands out, so the side view has one */
    if (kind === 'tail') { plEll(0, -0.045, H[4] - 0.015, 0.045, 0.034, 0.04, 1, 0, 0, 0.14); plDec(7, 0, 0.55, 0, 0, 0.02, 0.013, 8); }
    }
    plAccHead(r, K, face, 0, 0, EW2, EA2);
    plFpop();
  } else if (!K.root) plAccHead(r, K, face, faz, fel, EW2, EA2);
  plHx = PL_HF[9]; plHy = PL_HF[10]; plHz = PL_HF[11]; plHr = K.head ? K.head[2] : br[0];
  if (r.has.ghost) plfSheet(r, K, P, face, EW2);
  plFpop();
  /* legs: the foot is placed in the root frame, so a twist of the body never slides it. The knee never snaps
     straight; a leg in the colour of the body shares its outline (no line across the hip); the pen runs on to the toe */
  const J = PL_J; J[24] = plHx; J[25] = plHy;
  for (let i = 0; i < 2; i++) {
    const sg = i ? -1 : 1, fx = sg * (K.fx + (i ? P.rfx : P.lfx)), fy = i ? P.rfy : P.lfy, fz = i ? P.rfz : P.lfz, fp = i ? P.rfp : P.lfp, hx = i ? hrx : hlx, hyy = i ? hry : hly, hz = i ? hrz : hlz, ft = K.foot;
    const fa = i ? P.rfa : P.lfa; let tx = 0, ty = 0; plFpush(); plFry(fa); plFt(fx, fy, fz); plFrx(fp); plFry(sg * 0.12);
    if (K.ink) { plP(0, 0.012, ft[2]); tx = plX; ty = plY; } else if (K.root) { plP(sg * 0.012, 0.03, ft[2]); tx = plX; ty = plY; } else plEll(0, ft[1], 0.022, ft[0], ft[1], ft[2], K.footC, 0, 0, -0.02);
    plP(0, ft[1] * 1.5, -0.01); plFpop();
    const ax = plX, ay = plY, az = plZ, dx = ax - hx, dy = ay - hyy, dz = az - hz, L = hipY - ft[1] * 1.5, h2 = L * L - dx * dx - dy * dy - dz * dz, e = 0.045 * L * L, sl = K.kn * Math.sqrt((h2 + Math.sqrt(h2 * h2 + e * e)) / 2);
    plV(sg * 0.25 * Math.cos(fa) + Math.sin(fa), K.ink ? 0.4 : 0.1, Math.cos(fa) - sg * 0.25 * Math.sin(fa), 0);
    /* the knee of the pen goes across its leg: up when the leg lies along the floor */
    if (K.ink) { const dd = (plX * dx + plY * dy + plZ * dz) / (dx * dx + dy * dy + dz * dz + 1e-6), px = plX - dx * dd, py = plY - dy * dd, pz = plZ - dz * dd, pl = Math.sqrt(px * px + py * py + pz * pz + 0.03); plX = px / pl; plY = py / pl; }
    const kx = (hx + ax) / 2 + plX * sl, ky = (hyy + ay) / 2 + plY * sl, it = plLimb(hx, hyy, hz, kx, ky, ax, ay, az, K.legW * (K.ink ? 1.2 : 1), K.legC, -0.06, K.legW * (K.ink ? 1.05 : 0.85));
    if (K.ink || K.root) { plQ(tx, ty, K.legW * (K.ink ? 0.55 : 0.3)); it.n++; } else if (!K.legC) it.g = 8;
    J[i * 6] = hx; J[i * 6 + 1] = hyy; J[i * 6 + 2] = kx; J[i * 6 + 3] = ky; J[i * 6 + 4] = ax; J[i * 6 + 5] = ay;
  }
  /* arms: to a place beside the body, in the root frame, or on the face. The hand comes a moment after the
     shoulder (PL_LG); the line is left open at the shoulder; the pen draws both arms out of the neck */
  const AR = K.arm, AL = AR[0]; let hlX = 0, hlY = 0, hlZ = 0, hrX = 0, hrY = 0, hrZ = 0;
  for (let i = 0; i < 2; i++) {
    const sg = i ? -1 : 1, ox = (i ? P.rhx : P.lhx) + LG[i * 3], oy = (i ? P.rhy : P.lhy) + LG[i * 3 + 1], oz = (i ? P.rhz : P.lhz) + LG[i * 3 + 2], sx = i ? srx : slx, sy = i ? sry : sly, sz = i ? srz : slz, hf = i ? P.rhf : P.lhf;
    plV(sg * ox * AL, oy * AL, oz * AL, 0); let tx = sx + plX, ty = sy + plY, tz = sz + plZ;
    if (P.hw > 0) { plV(sg * ox, oy, oz, 1); tx += (plX - tx) * P.hw; ty += (plY - ty) * P.hw; tz += (plZ - tz) * P.hw; }
    if (plHand && plfHand(K, P, i)) { plV(PLF_T[1], PLF_T[2], PLF_T[3], 1); tx += (plX - tx) * PLF_T[0]; ty += (plY - ty) * PLF_T[0]; tz += (plZ - tz) * PLF_T[0]; }
    if (hf > 0) {
      for (let j = 0; j < 12; j++) PL_O[j] = PL_HF[j];
      plDec(-1, sg * K.face[0] * P.hfx + faz, K.face[1] + P.hfy + fel, 0, 0, 0, 0, 0);
      const ox2 = plDx - PL_HF[9], oy2 = plDy - PL_HF[10], oz2 = plDz - PL_HF[11];
      tx += (plDx + ox2 * 0.12 - tx) * hf; ty += (plDy + oy2 * 0.12 - ty) * hf; tz += (plDz + oz2 * 0.12 + 0.02 - tz) * hf;
    }
    const dx = tx - sx, dy = ty - sy, dz = tz - sz, h2 = AL * AL - dx * dx - dy * dy - dz * dz, e = 0.14 * AL * AL, sl = 0.5 * Math.sqrt((h2 + Math.sqrt(h2 * h2 + e * e)) / 2), bs = 0.03 + 0.2 * plSm(hf * 2 - 0.3);
    plV(sg * 0.45, -0.35, -0.6, 0);
    const ex = (sx + tx) / 2 + plX * sl, ey = (sy + ty) / 2 + plY * sl;
    if (K.ink) { const it = plItem(1, (sz + tz) / 2 + bs); it.c = 0; it.a = 0; it.q = plQn; it.n = 4; plQ(nkx, nky, 0.0105); plQ(sx, sy, 0.011); plQ(ex, ey, 0.008); plQ(tx, ty, 0.012); }
    else plLimb(sx, sy, sz, ex, ey, tx, ty, tz, AR[1], AR[3], bs, AR[1] * AR[2]).s = AR[3] ? 0 : 3;
    if (r.coat || r.has.ghost) plfSleeve(r, K);
    J[12 + i * 6] = sx; J[13 + i * 6] = sy; J[14 + i * 6] = ex; J[15 + i * 6] = ey; J[16 + i * 6] = tx; J[17 + i * 6] = ty;
    if (i) { hrX = tx; hrY = ty; hrZ = tz; } else { hlX = tx; hlY = ty; hlZ = tz; }
  }
  plMarks(r, K, P, t, hlX, hlY, hlZ, hrX, hrY, hrZ);
  if (plProp && typeof plpDraw === 'function') plpDraw(plProp, r, K, P, t, hlX, hlY, hlZ, hrX, hrY, hrZ);
  if (plHand) plfDraw(r, K, P, tn, hlX, hlY, hlZ, hrX, hrY, hrZ);
  return P;
}
/* eyes, brows, mouth, cheeks and glasses on the solid that is the face; faz fel turn the face on a body without a
   head of its own; mouth 0 for the one with a beak */
function plFace(r, K, faz, fel, mouth) {
  const S = PL_S, FA = K.face, es = FA[2], lx = S.lx * es * 0.55, ly = S.ly * es * 0.4;
  if (S.bl > 0.02) { plDec(5, FA[0] * 1.42 + faz, FA[1] - 0.26 + fel, 0, 0, es * 1.35, es * 0.8, 5, S.bl); plDec(5, -FA[0] * 1.42 + faz, FA[1] - 0.26 + fel, 0, 0, es * 1.35, es * 0.8, 5, S.bl); }
  for (let i = -1; i < 2; i += 2) {
    const d = plDec(2, i * FA[0] + faz, FA[1] + fel, lx * 0.5, ly * 0.5, es, i, r.eyes, lx, ly);
    if (d && S.b) plDec(4, i * FA[0] + faz, FA[1] + fel, 0, es * 2.1, es, i, 8);
    if (d && (r.has.glasses || r.has.shades)) plDec(6, i * FA[0] + faz, FA[1] + fel, 0, 0, es * 2.3, i, r.has.shades ? 1 : 0);
  }
  if ((r.has.glasses || r.has.shades)) plDec(6, faz, FA[1] + fel, 0, 0, es * 2.3, 0, 2, FA[0]);
  if (mouth) plDec(3, faz, FA[3] + fel, lx * 0.3, 0, es, 0, 8);
  else if (S.tn > 0.05 && !r.has.mask) plDec(3, faz, FA[3] + fel - 0.12, 0, 0, es, 1, 8);
  /* a dust mask over the mouth: it moves a little with the jaw */
  if (r.has.mask) plDec(10, faz, FA[3] + fel + (mouth ? 0.1 : 0.02), 0, 0, es * 3.1, es * (1.9 + 0.5 * S.mo), 12);
}
/* things worn on the body: scarf, bow, bag */
function plAccBody(r, K, P, ew, ea) {
  const N = K.neck, B = K.back;
  if (r.has.scarf) {
    plEll(0, N[0], 0, N[1] * 1.04, 0.045, N[2] * 1.04, 6, 4, 0, 0.06);
    plFpush(); plFt(N[1] * 0.62, N[0] - 0.01, N[2] * 0.7); plFrz(0.2 + ew * 0.9); plFrx(-ea * 0.5 - P.eb * 1.2); plEll(0, -0.07, 0, 0.04, 0.085, 0.022, 6, 4, 0, 0.07); plFpop();
  }
  if (r.has.bow) {
    plFpush(); plFt(0, N[0] - 0.01, N[2] * 1.02);
    plEll(0.05, 0, 0, 0.05, 0.036, 0.02, 10, 5, 0, 0.07); plEll(-0.05, 0, 0, 0.05, 0.036, 0.02, 10, 5, 0, 0.07); plEll(0, 0, 0.01, 0.02, 0.022, 0.02, 10, 0, 0, 0.08); plFpop();
  }
  if (r.has.raincoat) {
    /* a cape: over a body with a head of its own; behind one that has its face on it, where it shows as a rim */
    const b = K.br; if (K.head) plEll(0, -0.012, 0, Math.max(b[0] * 1.28, 0.11), b[1] * 1.04, Math.max(b[2] * 1.32, 0.08), 11, 0, 1, 0.015); else plEll(0, -0.02, -b[2] * 0.42, b[0] * 1.1, b[1] * 1.03, b[2] * 0.9, 11, 0, 1, -0.06);
    plEll(0.022, N[0] - (K.head ? 0.01 : 0.03), N[2] * 1.03 + (K.head ? 0.03 : 0), 0.02, 0.022, 0.014, 11, 0, 0, 0.09); plEll(-0.022, N[0] - (K.head ? 0.01 : 0.03), N[2] * 1.03 + (K.head ? 0.03 : 0), 0.02, 0.022, 0.014, 11, 0, 0, 0.09);
  }
  if (r.has.bag) { plEll(0, B[0], B[1] - 0.05, 0.13, 0.14, 0.08, 12, 0, 1, 0); plEll(0, B[0] - 0.04, B[1] - 0.12, 0.07, 0.05, 0.03, 11, 0, 0, 0); }
}
/* things worn on the head: hats and the flower */
function plAccHead(r, K, face, faz, fel, ew, ea) {
  const T = K.top, y = T[0], w = T[1];
  if (r.has.beanie) {
    plEll(0, y - 0.035, -0.01, w * 1.04, 0.045, w * 1.0, 3, 0, 0, 0.16); plEll(0, y + 0.02, -0.01, w * 0.94, 0.085, w * 0.9, 7, 0, 1, 0.15);
    plFpush(); plFt(0, y + 0.1, -0.01); plFrz(ew * 0.6); plEll(0, 0.02, 0, 0.042, 0.042, 0.042, 3, 0, 0, 0.17); plFpop();
  }
  if (r.has.party) {
    plFpush(); plFt(0.03, y - 0.01, 0); plFrz(-0.22 + ew * 0.3);
    plEll(0, 0.0, 0, 0.075, 0.03, 0.075, 12, 6, 0, 0.15); plEll(0, 0.05, 0, 0.055, 0.045, 0.055, 12, 6, 0, 0.152); plEll(0, 0.105, 0, 0.036, 0.045, 0.036, 11, 6, 0, 0.154); plEll(0, 0.155, 0, 0.02, 0.04, 0.02, 12, 6, 0, 0.156);
    plEll(0, 0.2, 0, 0.026, 0.026, 0.026, 10, 0, 0, 0.16); plFpop();
  }
  if (r.has.raincoat && !r.has.beanie && !r.has.party) {
    /* its rain hat: a wide brim, longer behind */
    plEll(0, y - 0.03, -0.03, w * 1.22, 0.02, w * 1.34, 11, 0, 0, 0.15); plEll(0, y + 0.012, -0.01, w * 0.84, 0.07, w * 0.84, 11, 0, 1, 0.152);
  }
  if (r.has.flower) {
    plFpush(); plFt(w * 0.82, y - 0.07, 0.07); plFrz(-0.6); plFrx(0.5);
    for (let i = 0; i < 5; i++) { const a = i * PL_TAU / 5; plEll(Math.cos(a) * 0.035, 0.012, Math.sin(a) * 0.035, 0.026, 0.012, 0.026, 5, 7, 0, 0.17); }
    plEll(0, 0.02, 0, 0.018, 0.014, 0.018, 11, 0, 0, 0.18); plFpop();
  }
}
/* marks beside the character and things held */
function plMarks(r, K, P, t, lx, ly, lz, rx, ry, rz) {
  const T = PL_TAU, hx = plHx, hy = plHy, hz = plHz, R = plHr, top = hy + R * 0.9;
  if (P.gs > 0.02 && !r.air) { plV(P.bx * 0.7, 0, P.bz, 1); plFx(0, plX, plY, -9, K.shw * (0.75 + 0.25 * P.gs), P.gs); }
  if (P.zz > 0.02) for (let i = 0; i < 3; i++) { const u = plMod(t / 2.4 + i / 3, 1); plFx(1, hx + R * 0.9 + 0.2 * u + 0.03 * Math.sin(T * u * 1.5), top + 0.05 + 0.34 * u, 9, 0.035 + 0.045 * u, P.zz * plPu(u, 0, 1, 0.2), 0.2 * Math.sin(T * u)); }
  if (P.sw > 0.02) plFx(2, hx + R * 1.02, hy + R * 0.55 - 0.05 * plMod(t, 0.8) * 0, 9, 0.055, P.sw, 0);
  if (P.hr > 0.02) for (let i = 0; i < 3; i++) { const u = plMod(t / 1.2 + i / 3, 1); plFx(3, hx + (i - 1) * R * 0.85 + 0.03 * Math.sin(T * (u + i * 0.3)), top + 0.02 + 0.26 * u, 9, 0.03 + 0.03 * plSm(u * 3), P.hr * plPu(u, 0, 1, 0.22), 0.25 * (i - 1)); }
  if (P.st > 1.5) for (let i = 0; i < 3; i++) { const a = T * (t / 1.2 + i / 3); plFx(4, hx + Math.sin(a) * R * 1.15, top + 0.05 + 0.03 * Math.cos(a * 2), hz + Math.cos(a) * R * 1.3, 0.04, 1, a); }
  else if (P.st > 0.02) for (let i = 0; i < 4; i++) { const u = plMod(t / 0.8 + i * 0.25, 1); plFx(10, hx + (i % 2 ? 1 : -1) * R * (1.15 + 0.2 * (i > 1 ? 1 : 0)), hy + R * (i > 1 ? 0.9 : 0.2) + 0.05 * u, 9, 0.035, P.st * plPu(u, 0.1, 0.9, 0.25), 0); }
  if (P.nt > 0.02) for (let i = 0; i < 2; i++) { const u = plMod(t / 1.2 + i * 0.5, 1); plFx(7, hx + (i ? -1 : 1) * (R * 1.1 + 0.1 * u), top + 0.3 * u - 0.05, 9, 0.05, P.nt * plPu(u, 0, 1, 0.2), (i ? 0.3 : -0.3) * Math.sin(T * u)); }
  if (P.th > 0.02) for (let i = 0; i < 3; i++) { const u = plPu(plMod(P.px, 4.8), 0.5 + i * 0.7, 3.9, 0.25); plFx(8, hx + R * (0.85 + i * 0.3), top + 0.02 + i * 0.075, 9, 0.016 + i * 0.011, P.th * u, 0); }
  if (P.ex > 0.02) plFx(11, hx - R * 0.95, top + 0.08, 9, 0.075, P.ex, 0.25);
  if (P.du > 0.02) {
    if (P.sp > 0.02) for (let i = 0; i < 2; i++) { const u = plMod(t / 0.48 + i * 0.5, 1); plV((i ? -1 : 1) * K.fx, 0.03 + 0.05 * u, -0.1 - 0.3 * u, 1); plFx(5, plX, plY, plZ - 0.2, 0.03 + 0.05 * u, P.du * (1 - u), i); }
    else for (let i = 0; i < 4; i++) { const u = plCl(P.px / 0.45, 0, 1), a = i * 1.6 + 0.4; plV(Math.cos(a) * (0.12 + 0.2 * plSm(u)), 0.025 + 0.06 * u, Math.sin(a) * (0.1 + 0.16 * u), 1); plFx(5, plX, plY, plZ, 0.035 + 0.035 * u, P.du * (1 - u) * (1 - u), i); }
  }
  if (P.sp > 0.02) for (let i = 0; i < 3; i++) { const u = plMod(t / 0.48 * 1.5 + i * 0.37, 1); plV(0, 0.2 + i * 0.22, -0.3 - 0.3 * u, 1); plFx(6, plX, plY, plZ - 0.5, 0.1, P.sp * plPu(u, 0, 1, 0.3) * 0.8, 0); const it = PL_IT[plN - 1]; plV(0, 0, -1, 0); it.x1 = plX; it.y1 = plY; }
  if (P.pr === 3 && P.px > 0.02) for (let i = 0; i < 2; i++) plFx(5, hx + (i ? 0.7 : -0.7) * R * (1 + P.px * 0.5), top + 0.02 + 0.07 * P.px, 9, 0.03 + 0.03 * P.px, 0.9 * P.px, i);
  if (P.pr >= 4 && P.px > 0.02) { const L = ly >= ry; plFx(15, L ? lx : rx, (L ? ly : ry) + 0.12, (L ? lz : rz) + 0.3, 0.072, P.px, P.pr - 4); }
  if (P.pr === 1) {
    /* a pencil as tall as the writer: the point on the paper, the hands on the shaft */
    plV(P.px, 0, P.pz, 1); const ax = plX, ay = plY, az = plZ; plV(P.px - 0.07, 0.72, P.pz - 0.17, 1);
    const it = plFx(13, ax, ay, (az + plZ) / 2 + 0.04, 0.03, 1, 0); it.x1 = plX; it.y1 = plY;
  } else if (P.pr === 2) plFx(14, (lx + rx) / 2, (ly + ry) / 2 + 0.01, Math.max(lz, rz) + 0.3, 0.062, 1, P.px);
}

/* ----- drawing: as a hand would, with a soft pencil and a little watercolour ----- */
function plEllPath(c, it, grow, ox, oy) { c.beginPath(); c.ellipse(it.x + ox, it.y + oy, it.a + grow, it.b + grow, it.r, 0, PL_TAU); }
/* the line round a part: the same shape a little bigger, moved away from the light: thin, now and then open,
   toward the light and heavy underneath. i: the number of the part, so each keeps its own small irregularity */
function plOutline(c, it, P, ol, i) {
  c.fillStyle = P.l[it.c];
  if (it.k) { plPen(c, it.q, it.n, ol * 0.72, ol * 0.4, -ol * 0.5, it.s); return; }
  const h = plHash(i + 3), m = Math.min(ol * 0.56, it.b * 0.4), g = m * (1.22 + 0.36 * h);
  c.beginPath(); c.ellipse(it.x + m * (0.72 + 0.3 * h), it.y - m * (0.98 - 0.3 * h), it.a + g, it.b + g, it.r, 0, PL_TAU); c.fill();
}
/* a limb: a smooth line through points (x, y, half width) of PL_Q, filled as one stroke whose width follows them.
   g grows it, (ox, oy) moves it, s0: begin so far along (the line left open where the limb joins the body) */
function plPen(c, q, n, g, ox, oy, s0) {
  const Q = PL_Q, W = PL_W, m = (n - 1) * 5 + 1; let k = 0;
  for (let i = 0; i < m; i++) {
    const s = Math.min(Math.floor(i / 5), n - 2), u = i / 5 - s, b = (q + s) * 3, a = s > 0 ? b - 3 : b, d = b + 3, e = s < n - 2 ? d + 3 : d;
    const u2 = u * u, u3 = u2 * u, f0 = -0.5 * u3 + u2 - 0.5 * u, f1 = 1.5 * u3 - 2.5 * u2 + 1, f2 = -1.5 * u3 + 2 * u2 + 0.5 * u, f3 = 0.5 * u3 - 0.5 * u2;
    W[k++] = f0 * Q[a] + f1 * Q[b] + f2 * Q[d] + f3 * Q[e] + ox; W[k++] = f0 * Q[a + 1] + f1 * Q[b + 1] + f2 * Q[d + 1] + f3 * Q[e + 1] + oy; W[k++] = Math.max(0.002, Q[b + 2] + (Q[d + 2] - Q[b + 2]) * u + (s0 ? g * plCl((i - s0) / 3, 0, 1) : g));
  }
  c.beginPath();
  for (let j = 0; j < 2 * (m - s0); j++) {
    const bk = j >= m - s0, i = bk ? 2 * m - s0 - 1 - j : s0 + j, o = i * 3, o0 = i > 0 ? o - 3 : o, o1 = i < m - 1 ? o + 3 : o, tx = W[o1] - W[o0], ty = W[o1 + 1] - W[o0 + 1], l = (bk ? -1 : 1) * W[o + 2] / (Math.sqrt(tx * tx + ty * ty) || 1);
    c.lineTo(W[o] - ty * l, W[o + 1] + tx * l);
  }
  c.closePath(); k = (m - 1) * 3; c.moveTo(W[k] + W[k + 2], W[k + 1]); c.arc(W[k], W[k + 1], W[k + 2], 0, PL_TAU, true);
  if (!s0) { c.moveTo(W[0] + W[2], W[1]); c.arc(W[0], W[1], W[2], 0, PL_TAU, true); }
  c.fill();
}
let plDp = 0;
function plPaint(c, r, o) {
  const P = o.dark ? r.pald : r.pal, k = (+o.k || 96) * r.size, dp = plCl(+o.depth || 0, -0.35, 3), ol = Math.max(1.15 / k, 0.011 + 0.6 / k) * (1 - 0.08 * dp), la = 1 - 0.1 * Math.max(0, dp), n = plN, ord = PL_ORD, IT = PL_IT;
  plDp = dp;
  let done = 0; const ink = r.K.ink;
  for (let i = 0; i < n; i++) ord[i] = i;
  for (let i = 1; i < n; i++) { const v = ord[i], z = IT[v].z; let j = i - 1; while (j >= 0 && IT[ord[j]].z > z) { ord[j + 1] = ord[j]; j--; } ord[j + 1] = v; }
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let q = 0; q < n; q++) {
    const it = IT[ord[q]];
    if (it.k === 2) { plMark(c, it, P, ol); continue; }
    if (it.k === 3) { c.globalAlpha = 1; plpBox(c, it, P, ol); continue; }
    if (it.k === 4) { poPaint(c, r, P, ol, k, la); continue; }
    if (it.k > 4) { c.globalAlpha = 1; plfPaint(c, it, P, ol, r); continue; }
    const pen = ink && it.c === 0; c.globalAlpha = la;
    if (it.g) { const bit = 1 << it.g; if (!(done & bit)) { done |= bit; for (let j = q; j < n; j++) { const o2 = IT[ord[j]]; if (o2.k < 2 && o2.g === it.g) plOutline(c, o2, P, ol, ord[j]); } } }
    else if (!pen) plOutline(c, it, P, ol, ord[q]);
    if (it.k === 1) {
      if (!pen) c.globalAlpha = 1; c.fillStyle = it.a ? P.s[it.c] : P.f[it.c]; plPen(c, it.q, it.n, 0, 0, 0, 0); c.globalAlpha = 1;
      if (it.a) {
        /* a plume: shaded as the solids are, with a few strokes of fur that stay where they are on it */
        c.save(); c.clip(); c.fillStyle = P.f[it.c]; plPen(c, it.q, it.n, -0.004, -0.022, 0.026, 0); c.strokeStyle = P.l[it.c]; c.globalAlpha = 0.45; c.lineWidth = ol * 0.6; c.beginPath();
        for (let j = 9; j < 54; j += 6) { const w = PL_W[j + 2] * (j % 4 ? 1 : -0.5), x = PL_W[j] + w * 0.35, y = PL_W[j + 1] - w * 0.1; c.moveTo(x, y); c.lineTo(x + w * 0.22, y - w * 0.36); }
        c.stroke(); c.restore();
      }
      continue;
    }
    if (pen) {
      /* the head: a ring of the same pen, heavier low on the right, that hides what is behind it */
      const w = 0.024 * (1 - 0.08 * dp); c.fillStyle = P.f[0]; plEllPath(c, it, w * 0.45, 0, 0); c.fill(); c.globalAlpha = 1;
      c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.ellipse(it.x - w * 0.16, it.y + w * 0.2, it.a - w * 0.55, it.b - w * 0.62, 0.5, 0, PL_TAU); c.fill(); c.globalCompositeOperation = 'source-over';
      c.save(); c.clip(); for (let j = 0; j < it.dn; j++) plDecal(c, PL_DC[it.d0 + j], P, it, ol, r); c.restore();
      continue;
    }
    c.globalAlpha = 1; plEllPath(c, it, 0, 0, 0);
    if (it.s || it.dn) {
      c.save(); c.clip();
      if (it.s) {
        /* shade low on the right, a thin wash in the light, colour gathered at the edge, pencil strokes in the shade */
        const m = Math.min(it.a, it.b), h = plHash(ord[q] + 9);
        c.fillStyle = P.s[it.c]; c.fillRect(it.x - it.a - 0.01, it.y - it.a - 0.01, 2 * it.a + 0.02, 2 * it.a + 0.02);
        c.fillStyle = P.f[it.c]; c.beginPath(); c.ellipse(it.x - m * 0.17, it.y + m * 0.19, it.a * 0.98, it.b * 0.98, it.r, 0, PL_TAU); c.fill();
        if (dp < 1.2) {
          c.strokeStyle = P.h[it.c]; c.globalAlpha = 0.7; c.lineWidth = ol * 0.9; c.beginPath(); for (let j = 0; j < 3; j++) { const hx = it.x - it.a * (0.5 - j * 0.14 - 0.05 * h), hy = it.y + it.b * (0.18 + j * 0.13); c.moveTo(hx, hy); c.lineTo(hx + m * (0.16 + 0.04 * j), hy + m * 0.2); } c.stroke();
          c.strokeStyle = P.l[it.c];
          if (!(it.g & 7)) { c.globalAlpha = 0.16; c.lineWidth = ol * 3.2; plEllPath(c, it, 0, 0, 0); c.stroke(); }
          c.globalAlpha = 0.24; c.lineWidth = ol * 0.55; c.beginPath();
          for (let j = 0; j < 4; j++) { const hx = it.x + it.a * (0.3 + j * 0.13 + 0.06 * h), hy = it.y - it.b * (0.62 - j * 0.15); c.moveTo(hx, hy); c.lineTo(hx + m * (0.17 + 0.05 * (j % 2)), hy + m * (0.22 + 0.08 * h)); }
          c.stroke(); c.globalAlpha = 1;
        }
      } else { c.fillStyle = P.f[it.c]; c.fill(); }
      for (let j = 0; j < it.dn; j++) plDecal(c, PL_DC[it.d0 + j], P, it, ol, r);
      c.restore();
    } else { c.fillStyle = P.f[it.c]; c.fill(); }
  }
}
/* one mark on a solid, drawn in its own frame (1 = one unit along the surface) */
function plDecal(c, d, P, own, ol, r) {
  const S = PL_S, lw = ol * 1.15;
  c.save(); c.transform(d.ux, d.uy, d.vx, d.vy, d.x, d.y);
  if (d.k === 1) { c.fillStyle = P.f[d.c]; c.beginPath(); c.ellipse(0, 0, d.w, d.h, 0, 0, PL_TAU); c.fill(); }
  else if (d.k === 5) { c.globalAlpha = 0.5 * d.p; c.fillStyle = P.f[5]; c.beginPath(); c.ellipse(0, 0, d.w, d.h, 0, 0, PL_TAU); c.fill(); c.globalAlpha = 1; }
  else if (d.k === 7) { c.fillStyle = P.ink; c.beginPath(); c.ellipse(0, 0, d.w, d.h, 0, 0, PL_TAU); c.fill(); }
  else if (d.k === 8) {
    /* the wash is uneven: a patch a little deeper (p 0) or a little thinner (p 1), fixed to the body */
    c.globalAlpha = 0.13; c.fillStyle = d.p ? P.h[d.c] : P.l[d.c]; c.beginPath(); c.ellipse(0, 0, d.w, d.h, d.q, 0, PL_TAU); c.ellipse(d.w * 0.5, -d.h * 0.4, d.w * 0.7, d.h * 0.6, -d.q, 0, PL_TAU); c.fill(); c.globalAlpha = 1;
  } else if (d.k === 9) {
    /* pencil marks of what it is made of: p 0 a curl of wool, 1 fur, 2 a feather, 3 a vein */
    const w = d.w; c.globalAlpha = 0.5; c.strokeStyle = P.l[d.c]; c.lineWidth = lw * 0.62; c.beginPath();
    if (d.p === 0) c.arc(0, 0, w, 0.6 + d.q, 4.6 + d.q);
    else if (d.p === 1) { c.moveTo(-w, w * 0.5); c.lineTo(-w * 0.55, -w * 0.5); c.moveTo(-w * 0.1, w * 0.6); c.lineTo(w * 0.3, -w * 0.6); c.moveTo(w * 0.75, w * 0.4); c.lineTo(w, -w * 0.4); }
    else if (d.p === 2) { c.arc(-w * 0.9, 0, w * 0.9, 3.5, 5.9); c.moveTo(w * 1.7, -w * 0.35); c.arc(w * 0.9, 0, w * 0.9, 5.9, 3.5, true); }
    else { c.moveTo(0, -w); c.quadraticCurveTo(w * 0.3, 0, 0, w); }
    c.stroke(); c.globalAlpha = 1;
  }
  else if (d.k === 10) {
    /* a dust mask: a soft pleated cloth, its straps run off round the face */
    const w = d.w, h = d.h; c.strokeStyle = P.l[d.c]; c.lineWidth = lw * 0.8; c.beginPath(); c.moveTo(-w * 0.9, h * 0.3); c.lineTo(-w * 3, h * 0.75); c.moveTo(-w * 0.9, -h * 0.3); c.lineTo(-w * 3, -h * 0.2); c.moveTo(w * 0.9, h * 0.3); c.lineTo(w * 3, h * 0.75); c.moveTo(w * 0.9, -h * 0.3); c.lineTo(w * 3, -h * 0.2); c.stroke();
    c.fillStyle = P.f[3]; c.beginPath(); c.moveTo(-w, h * 0.42); c.quadraticCurveTo(0, h * 0.72, w, h * 0.42); c.quadraticCurveTo(w * 1.12, 0, w, -h * 0.42); c.quadraticCurveTo(0, -h * 0.8, -w, -h * 0.42); c.quadraticCurveTo(-w * 1.12, 0, -w, h * 0.42); c.fill(); c.lineWidth = lw; c.stroke();
    c.globalAlpha = 0.6; c.lineWidth = lw * 0.6; c.beginPath(); c.moveTo(-w * 0.7, h * 0.12); c.quadraticCurveTo(0, h * 0.3, w * 0.7, h * 0.12); c.moveTo(-w * 0.7, -h * 0.2); c.quadraticCurveTo(0, -h * 0.02, w * 0.7, -h * 0.2); c.stroke(); c.globalAlpha = 1;
  }
  else if (d.k === 11) { const h = d.w; c.fillStyle = P.f[d.c]; c.beginPath(); c.moveTo(0, -h); c.bezierCurveTo(-h * 1.7, h * 0.1, -h * 0.75, h * 1.3, 0, h * 0.5); c.bezierCurveTo(h * 0.75, h * 1.3, h * 1.7, h * 0.1, 0, -h); c.fill(); }
  else if (d.k === 12) { c.fillStyle = P.f[d.c]; c.strokeStyle = P.ink; c.lineWidth = lw * 0.6; c.beginPath(); c.moveTo(-d.w, 0); c.quadraticCurveTo(-d.w * 0.5, d.h * 0.8, d.p * d.w * 0.3, d.h); c.quadraticCurveTo(d.w * 0.8, d.h * 0.6, d.w, 0); c.fill(); c.stroke(); }
  else if (d.k === 13) { c.rotate(d.p * d.q); c.fillStyle = P.f[d.c]; c.beginPath(); c.ellipse(0, 0, d.w, d.h, 0, 0, PL_TAU); c.fill(); }
  else if (d.k > 13) plfDecal(c, d, P, lw);
  else if (d.k === 2) plEye(c, d, P, own, lw, S);
  else if (d.k === 3) plMouth(c, d, P, lw, S);
  else if (d.k === 4) {
    /* brow: 1 sad, 2 cross, 3 raised, 4 one raised */
    const i = d.h, e = d.w, b = S.b; let a = 0, y = 0; if (b === 1) a = 0.42 * i; else if (b === 2) { a = -0.5 * i; y = -e * 0.7; } else if (b === 3) y = e * 0.5; else if (b === 4) { y = i > 0 ? e * 0.6 : -e * 0.5; a = i > 0 ? 0.15 : -0.1; }
    c.strokeStyle = P.ink; c.lineWidth = lw * 1.2; c.beginPath(); c.moveTo(-e * 0.95, y + e * 0.95 * Math.sin(a)); c.quadraticCurveTo(0, y + e * 0.18, e * 0.95, y - e * 0.95 * Math.sin(a)); c.stroke();
  } else if (d.k === 6) {
    c.strokeStyle = P.ink; c.lineWidth = lw;
    if (d.c === 2) { c.beginPath(); c.moveTo(-0.03, 0.004); c.quadraticCurveTo(0, 0.02, 0.03, 0.004); c.stroke(); }
    else { c.beginPath(); c.ellipse(0, 0, d.w, d.w * 0.95, 0, 0, PL_TAU); if (d.c === 1) { c.fillStyle = P.ink; c.fill(); c.strokeStyle = P.f[3]; c.lineWidth = lw * 0.7; c.beginPath(); c.moveTo(-d.w * 0.45, d.w * 0.35); c.lineTo(-d.w * 0.05, d.w * 0.5); } c.stroke(); }
  }
  c.restore();
}
/* eyes: half width, half height, outer corner raised, lights, weight of the lid, a white. 0 to 3 are PL_EYES;
   4 puff (a soft bead), 5 sprout (tall), 6 tail (an almond with a lash), 7 chick (round, two lights), 8 stick (a tick) */
const PL_EY = [[0.8, 1.2, 0, 1, 0.6, 0], [0.72, 0.72, 0, 1, 0, 0], [1, 1.2, 0, 1, 1, 1], [0.8, 1.2, 0, 1, 0.6, 0], [1.05, 0.95, 0, 1, 0.9, 0], [0.64, 1.4, 0, 1, 0.7, 0], [0.9, 1.2, 0.25, 1, 0.95, 0], [1.08, 1.1, 0, 2, 1, 0], [0.45, 0.8, 0, 0, 0, 0]];
/* an eye. modes: 0 open, 1 a happy arc, 2 closed, 3 squeezed shut, 4 a swirl, 5 a heart, 6 wide, 7 half closed, 8 cross */
function plEye(c, d, P, own, lw, S) {
  const e = d.w, i = d.h, Y = PL_EY[d.c], m = S.e, eo = S.eo, pen = own.s === 2, tl = Y[2] * i; let rx = e * Y[0], ry = e * Y[1];
  c.strokeStyle = P.ink; c.fillStyle = P.ink; c.lineWidth = lw * 1.3;
  if (m === 1) { c.beginPath(); c.moveTo(-e * 1.1, -e * 0.4); c.quadraticCurveTo(0, e * 1.4, e * 1.1, -e * 0.4); c.stroke(); return; }
  if (m === 3) { c.beginPath(); c.moveTo(-i * e * 0.9, e * 0.6); c.lineTo(i * e * 0.5, 0); c.lineTo(-i * e * 0.9, -e * 0.6); c.stroke(); return; }
  if (m === 4) { const a0 = S.t * 9; c.beginPath(); for (let j = 0; j <= 14; j++) { const a = a0 + j * 0.75, rr = e * 1.35 * j / 14; if (j) c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.moveTo(0, 0); } c.lineWidth = lw * 0.85; c.stroke(); return; }
  if (m === 5) { const h = e * 1.5; c.fillStyle = P.f[10]; c.beginPath(); c.moveTo(0, -h * 0.85); c.bezierCurveTo(-h * 1.5, h * 0.1, -h * 0.6, h * 1.15, 0, h * 0.35); c.bezierCurveTo(h * 0.6, h * 1.15, h * 1.5, h * 0.1, 0, -h * 0.85); c.fill(); return; }
  if (m === 2 || eo < 0.22) { c.beginPath(); c.moveTo(-e * 1.05, e * 0.2); c.quadraticCurveTo(0, -e * 0.8, e * 1.05, e * 0.2); c.stroke(); return; }
  if (m === 6) { rx *= 1.12; ry *= 1.12; }
  const oy = (m === 7 ? 0.62 : 1) * eo, lid = m === 7 || m === 8;
  if (pen) {
    if (m === 6) { c.lineWidth = lw; c.beginPath(); c.arc(0, 0, e * 0.8, 0, PL_TAU); c.stroke(); }
    else { c.beginPath(); c.ellipse(d.p * 0.4, d.q * 0.4, rx, ry * (lid ? 0.5 : oy), 0, 0, PL_TAU); c.fill(); }
    if (lid) { const a = m === 8 ? -0.5 * i : 0; c.lineWidth = lw; c.beginPath(); c.moveTo(-e * 1.1, e * 0.75 + e * a); c.lineTo(e * 1.1, e * 0.75 - e * a); c.stroke(); }
    return;
  }
  if (Y[5] || m === 6) {
    /* a white eye with a pupil that looks */
    const pr = m === 6 ? 0.45 : 0.74;
    c.fillStyle = P.f[3]; c.beginPath(); c.ellipse(0, 0, rx * 1.12, ry * 1.05 * oy, 0, 0, PL_TAU); c.fill(); c.lineWidth = lw * 0.8; c.stroke();
    c.fillStyle = P.ink; c.beginPath(); c.ellipse(d.p * 0.7, d.q * 0.7 * oy, rx * pr, ry * pr * oy, 0, 0, PL_TAU); c.fill();
    c.fillStyle = P.f[3]; c.beginPath(); c.arc(d.p * 0.7 + rx * 0.24, d.q * 0.7 * oy + ry * 0.3 * oy, rx * 0.24, 0, PL_TAU); c.fill();
  } else {
    c.beginPath(); c.ellipse(0, 0, rx, ry * oy, tl, 0, PL_TAU); c.fill();
    if (Y[3]) { c.fillStyle = P.f[3]; c.beginPath(); c.arc(rx * 0.3 - d.p * 0.5, ry * 0.38 * oy - d.q * 0.3, rx * 0.36, 0, PL_TAU); if (Y[3] > 1) { c.moveTo(0, 0); c.arc(-rx * 0.35 - d.p * 0.5, -ry * 0.4 * oy - d.q * 0.3, rx * 0.17, 0, PL_TAU); } c.fill(); }
  }
  if (lid) {
    /* a lid in the colour of the face, and its line */
    const a = m === 8 ? -0.45 * i : 0, y0 = m === 8 ? ry * 0.45 : ry * 0.3 * oy, sx = rx * 1.5, dy = sx * Math.sin(a);
    c.fillStyle = P.f[own.c]; c.beginPath(); c.moveTo(-sx, y0 + dy); c.lineTo(sx, y0 - dy); c.lineTo(sx, ry * 1.6); c.lineTo(-sx, ry * 1.6); c.fill();
    c.lineWidth = lw * 1.3; c.beginPath(); c.moveTo(-sx * 0.9, y0 + dy * 0.9); c.lineTo(sx * 0.9, y0 - dy * 0.9); c.stroke();
  } else if (Y[4] && m !== 6) {
    /* the upper lid: a heavier line over the eye that runs out past the outer corner */
    c.lineWidth = lw * Y[4]; c.beginPath(); c.ellipse(0, 0, rx * 1.1, ry * oy * 1.06, tl, i > 0 ? -0.12 * Y[4] : 0.62, i > 0 ? 2.52 : 3.14 + 0.12 * Y[4]); c.stroke();
  }
}
/* a mouth. modes: 0 a small smile, 1 open and glad, 2 a frown, 3 a pout, 4 a small o, 5 a smirk, 6 wavy, 7 flat.
   d.h 1: only the tongue (the one with a beak) */
function plMouth(c, d, P, lw, S) {
  const e = d.w, m = S.m, mo = S.mo, w = e * 1.25;
  c.strokeStyle = P.ink; c.lineWidth = lw; c.fillStyle = P.ink;
  if (d.h === 1) { c.fillStyle = P.f[5]; c.beginPath(); c.ellipse(0, -e * 0.4, e * 0.5, e * 0.8 * S.tn, 0, 0, PL_TAU); c.fill(); return; }
  if (mo > 0.08 || m === 1 || m === 4) {
    const h = m === 4 && mo < 0.3 ? e * 0.55 : e * (0.55 + 1.5 * Math.max(mo, m === 1 ? 0.35 : 0)), ww = m === 4 && mo < 0.3 ? e * 0.5 : w * (m === 1 ? 1.05 : 0.8);
    c.beginPath();
    if (m === 1 && mo < 0.5) { c.moveTo(-ww, 0); c.quadraticCurveTo(0, e * 0.25, ww, 0); c.bezierCurveTo(ww * 0.9, -h * 1.5, -ww * 0.9, -h * 1.5, -ww, 0); }
    else c.ellipse(0, -h * 0.5, ww * 0.8, h * 0.62, 0, 0, PL_TAU);
    c.fill();
    if (h > e * 0.7) { c.save(); c.clip(); c.fillStyle = P.f[5]; c.beginPath(); c.ellipse(0, -h * 1.15, ww * 0.6, h * 0.5, 0, 0, PL_TAU); c.fill(); c.restore(); }
  } else {
    c.beginPath();
    if (m === 0) { c.moveTo(-w * 0.75, 0); c.quadraticCurveTo(0, -e * 0.95, w * 0.75, 0); }
    else if (m === 2) { c.moveTo(-w * 0.7, -e * 0.55); c.quadraticCurveTo(0, e * 0.35, w * 0.7, -e * 0.55); }
    else if (m === 3) { c.moveTo(-w * 0.45, -e * 0.45); c.quadraticCurveTo(0, e * 0.25, w * 0.45, -e * 0.45); }
    else if (m === 5) { c.moveTo(-w * 0.6, -e * 0.3); c.quadraticCurveTo(w * 0.2, -e * 0.75, w * 0.85, e * 0.25); }
    else if (m === 6) { c.moveTo(-w * 0.85, -e * 0.2); c.quadraticCurveTo(-w * 0.42, e * 0.35, 0, -e * 0.2); c.quadraticCurveTo(w * 0.42, -e * 0.75, w * 0.85, -e * 0.2); }
    else { c.moveTo(-w * 0.4, -e * 0.2); c.lineTo(w * 0.4, -e * 0.2); }
    c.stroke();
  }
  if (S.tn > 0.05) { c.fillStyle = P.f[5]; c.strokeStyle = P.l[5]; c.lineWidth = lw * 0.7; c.beginPath(); c.ellipse(e * 0.25, -e * (0.5 + 0.7 * S.tn), e * 0.55, e * 0.85 * S.tn, 0, 0, PL_TAU); c.fill(); c.stroke(); }
}
let plBare = 0;
/* marks beside the character: 0 shadow on the paper, 1 z, 2 drop, 3 heart, 4 star, 5 puff of dust, 6 speed line,
   7 note, 8 thought dot, 10 sparkle, 11 surprise, 13 pencil, 14 biscuit, 15 the hand of rock paper scissors */
function plMark(c, it, P, ol) {
  const s = it.a, k = it.c;
  if (k === 0) {
    if (plBare) return; /* a house draws its own (palhome.js) */
    /* the shadow on the paper: a faint wash and a few strokes of a soft pencil */
    const a = 1 / (1 + 0.5 * Math.max(0, plDp)); c.fillStyle = c.strokeStyle = P.sh; c.globalAlpha = 0.28 * a; c.beginPath(); c.ellipse(it.x, it.y, s, s * 0.19, 0, 0, PL_TAU); c.fill();
    c.globalAlpha = 0.6 * a; c.lineWidth = ol * 0.8; c.beginPath();
    for (let i = 0; i < 5; i++) { const v = (i - 2) / 2.7, w = s * Math.sqrt(1 - v * v) * (0.9 - 0.14 * (i * 7 % 3)), x = it.x + s * 0.07 * (i * 5 % 3 - 1), y = it.y + v * s * 0.17; c.moveTo(x - w, y - 0.004); c.quadraticCurveTo(x, y + 0.007, x + w * 0.9, y + 0.003 * (i % 2 ? 1 : -1)); }
    c.stroke(); c.globalAlpha = 1; return;
  }
  if (it.b <= 0.01) return;
  if (k === 13) {
    const dx = it.x1 - it.x, dy = it.y1 - it.y, L = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / L, uy = dy / L, w = s;
    c.lineCap = 'butt'; c.strokeStyle = P.l[11]; c.lineWidth = 2 * (w + ol); c.beginPath(); c.moveTo(it.x + ux * 0.07, it.y + uy * 0.07); c.lineTo(it.x1, it.y1); c.stroke();
    c.strokeStyle = P.f[11]; c.lineWidth = 2 * w; c.beginPath(); c.moveTo(it.x + ux * 0.075, it.y + uy * 0.075); c.lineTo(it.x1 - ux * 0.06, it.y1 - uy * 0.06); c.stroke();
    c.strokeStyle = P.f[5]; c.beginPath(); c.moveTo(it.x1 - ux * 0.05, it.y1 - uy * 0.05); c.lineTo(it.x1 - ux * ol, it.y1 - uy * ol); c.stroke(); c.lineCap = 'round';
    c.fillStyle = P.f[13]; c.strokeStyle = P.l[11]; c.lineWidth = ol; c.beginPath(); c.moveTo(it.x, it.y); c.lineTo(it.x + ux * 0.08 - uy * w, it.y + uy * 0.08 + ux * w); c.lineTo(it.x + ux * 0.08 + uy * w, it.y + uy * 0.08 - ux * w); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = P.ink; c.beginPath(); c.moveTo(it.x, it.y); c.lineTo(it.x + ux * 0.03 - uy * w * 0.38, it.y + uy * 0.03 + ux * w * 0.38); c.lineTo(it.x + ux * 0.03 + uy * w * 0.38, it.y + uy * 0.03 - ux * w * 0.38); c.fill(); return;
  }
  if (k === 16) { plfGlow(c, it); return; }
  c.save(); c.translate(it.x, it.y); c.globalAlpha = Math.min(1, it.b); c.lineWidth = ol; c.strokeStyle = P.mark;
  if (k === 1) { c.rotate(it.p); c.lineWidth = ol * 1.1; c.beginPath(); c.moveTo(-s, s); c.lineTo(s, s); c.lineTo(-s, -s); c.lineTo(s, -s); c.stroke(); }
  else if (k === 2) { c.fillStyle = P.f[12]; c.strokeStyle = P.l[12]; c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(s * 1.1, -s * 0.2, s * 0.55, -s, 0, -s); c.bezierCurveTo(-s * 0.55, -s, -s * 1.1, -s * 0.2, 0, s); c.fill(); c.stroke(); }
  else if (k === 3) { c.rotate(it.p); c.fillStyle = P.f[10]; c.strokeStyle = P.l[10]; c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(-s * 1.7, s * 0.1, -s * 0.7, s * 1.3, 0, s * 0.4); c.bezierCurveTo(s * 0.7, s * 1.3, s * 1.7, s * 0.1, 0, -s); c.fill(); c.stroke(); }
  else if (k === 4 || k === 10) {
    const n = k === 4 ? 5 : 4, inr = k === 4 ? 0.45 : 0.3; c.rotate(k === 4 ? it.p : 0); c.fillStyle = P.f[11]; c.strokeStyle = P.l[11]; c.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n + Math.PI / 2, rr = i % 2 ? s * inr : s; if (i) c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.closePath(); c.fill(); c.stroke();
  } else if (k === 5) { c.strokeStyle = P.paper; c.lineWidth = ol * 0.9; c.beginPath(); c.arc(0, 0, s, 0.4 + it.p, 0.4 + it.p + 4.6); c.stroke(); c.beginPath(); c.arc(s * 0.9, -s * 0.3, s * 0.55, 3.6, 3.6 + 4.2); c.stroke(); }
  else if (k === 6) { c.strokeStyle = P.paper; c.lineWidth = ol * 0.9; c.beginPath(); c.moveTo(0, 0); c.lineTo(it.x1 * s * 1.6, it.y1 * s * 1.6); c.stroke(); }
  else if (k === 7) { c.rotate(it.p); c.fillStyle = P.mark; c.lineWidth = ol * 1.1; c.beginPath(); c.ellipse(-s * 0.3, -s * 0.5, s * 0.36, s * 0.27, 0.4, 0, PL_TAU); c.fill(); c.beginPath(); c.moveTo(s * 0.03, -s * 0.45); c.lineTo(s * 0.03, s * 0.7); c.quadraticCurveTo(s * 0.5, s * 0.55, s * 0.5, s * 0.15); c.stroke(); }
  else if (k === 8) { c.fillStyle = P.f[3]; c.beginPath(); c.arc(0, 0, s, 0, PL_TAU); c.fill(); c.stroke(); }
  else if (k === 11) { c.rotate(it.p); c.strokeStyle = P.f[10]; c.fillStyle = P.f[10]; c.lineWidth = ol * 1.6; c.beginPath(); c.moveTo(0, s); c.lineTo(0, -s * 0.25); c.stroke(); c.beginPath(); c.arc(0, -s * 0.8, ol * 1.1, 0, PL_TAU); c.fill(); }
  else if (k === 15) {
    /* the hand that was chosen: p 0 a fist, 1 two fingers, 2 an open hand */
    const g = s * (0.6 + 0.4 * Math.min(1, it.b)); c.fillStyle = P.f[3]; c.lineWidth = ol * 1.15;
    if (it.p > 0.5) { c.beginPath(); const n = it.p > 1.5 ? 4 : 2; for (let i = 0; i < n; i++) { const a = n === 4 ? (i - 1.5) * 0.3 : (i - 0.5) * 0.62; c.moveTo(Math.sin(a) * g * 0.4, g * 0.2); c.lineTo(Math.sin(a) * g * 1.45, g * 0.2 + Math.cos(a) * g * 1.25); } c.strokeStyle = P.mark; c.lineWidth = g * 0.42 + ol; c.stroke(); c.strokeStyle = P.f[3]; c.lineWidth = g * 0.42 - ol; c.stroke(); c.strokeStyle = P.mark; c.lineWidth = ol * 1.15; }
    c.beginPath(); c.ellipse(0, 0, g * (it.p > 1.5 ? 0.8 : 0.72), g * 0.66, 0, 0, PL_TAU); c.fill(); c.stroke();
    if (it.p < 0.5) { c.beginPath(); for (let i = -1; i < 2; i++) { c.moveTo(i * g * 0.36 + g * 0.16, g * 0.5); c.arc(i * g * 0.36, g * 0.5, g * 0.16, 0, Math.PI); } c.stroke(); }
  }
  else if (k === 14) {
    /* a biscuit that gets smaller as it is eaten */
    c.fillStyle = P.f[13]; c.strokeStyle = P.l[13]; c.beginPath(); c.arc(0, 0, s, 0.5, PL_TAU - 0.5 * (1 - it.p) + 0.5); c.arc(s * 0.85, s * 0.3, s * 0.42 * (0.4 + 0.6 * it.p), 2.6, 4.4, true); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = P.l[13]; c.beginPath(); c.arc(-s * 0.35, s * 0.2, s * 0.13, 0, PL_TAU); c.arc(-s * 0.1, -s * 0.4, s * 0.13, 0, PL_TAU); c.arc(s * 0.2, -s * 0.05, s * 0.11, 0, PL_TAU); c.fill();
  }
  c.restore();
}
/* draw the character at the origin of the canvas: o.k pixels to one height, y up from the origin */
function plDraw(c, r, o) {
  o = o || {}; const k = (+o.k || 96) * r.size;
  plBuild(r, o);
  c.save(); c.scale(k, -k); plPaint(c, r, o); c.restore();
}
/* the box the picture uses, [x0, y0, x1, y1] in heights (y up), never smaller than the picture */
function plBox(r, o) {
  o = o || {}; plBuild(r, o);
  const k = (+o.k || 96) * r.size, ol = Math.max(1.15 / k, 0.011 + 0.6 / k) * 1.5 + 0.012; let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
  for (let i = 0; i < plN; i++) {
    const it = PL_IT[i]; let m = ol, n = 1;
    if (it.k === 0) m += it.a; else if (it.k === 1) { n = it.n; m += 0.04; } else if (it.k === 3 || it.k === 6) n = it.n; else if (it.k === 4) { n = 2; m = 0; } else if (it.c === 13) { n = 2; m += it.a; } else m += it.a * (it.c === 6 ? 1.7 : it.c === 5 ? 1.6 : it.c === 15 ? 2.2 : 1.45);
    for (let j = 0; j < n; j++) {
      let x = j ? it.x1 : it.x, y = j ? it.y1 : it.y, w = m; if (it.k === 1 || it.k === 3 || it.k === 6) { const q = (it.q + j) * 3; x = PL_Q[q]; y = PL_Q[q + 1]; w += it.k === 6 && !j ? Math.max(it.a, PL_Q[q + 2]) : PL_Q[q + 2]; }
      if (x - w < x0) x0 = x - w; if (x + w > x1) x1 = x + w; if (y - w < y0) y0 = y - w; if (y + w > y1) y1 = y + w;
    }
  }
  const s = r.size; return [x0 * s, y0 * s, x1 * s, y1 * s];
}
/* where the joints are in the picture, in heights from the origin (x right, y up): hip, knee, foot of the left leg
   and of the right, shoulder, elbow, hand of the left arm and of the right, the head: 13 points */
function plJoints(r, o) { plBuild(r, o); const a = []; for (let i = 0; i < 26; i++) a.push(PL_J[i] * r.size); return a; }
/* where the feet are, in the frame of the character (x to its left, y up, z the way it faces), in heights:
   [left x, y, z, right x, y, z]. For the life in pal.js and for the test that the feet do not slide. */
function plFeet(r, o) {
  const P = plPoseAt(PL_P0, r, o || {}, 0), K = r.K, s = r.size;
  return [(K.fx + P.lfx) * s, P.lfy * s, P.lfz * s, -(K.fx + P.rfx) * s, P.rfy * s, P.rfz * s];
}

/* ---------- a companion after the Tasmanian devil, the animal (owner 23 Dec 2026; docs/pal.md) ----------
   Drawn from the real one of the forests of Tasmania: dark coarse fur, a white band on the chest, big pink ears, a broad pale
   muzzle, a thick tail. It scowls, shows two small fangs and mumbles words nobody knows, and is the kindest of them all: the
   white on its chest is a heart. Its own design: nothing of any character of a cartoon (no whirling, no tan and brown).
   The parts are solids like those of the others (app/palart.js calls body and head); the joints and acts are shared */
PL_KINDS.push({ id: 'tass', th: 'งึมงำ', en: 'Mumbler', names: ['งึมงำ', 'ง่ำ', 'ฮึ่ม', 'หม่ำ', 'ถ่านอ้วน'], c2: '#f6ead8',
  cols: [['ถ่าน', '#77707e'], ['น้ำตาลดิน', '#94786a'], ['น้ำเงินค่ำ', '#6f7e9c'], ['ลูกพลัม', '#8d6c8a'], ['เขียวมอส', '#77876c'], ['แดงอิฐ', '#aa7268']] });
PL_K.tass = { hipY: 0.115, hipX: 0.085, legW: 0.04, legC: 0, foot: [0.062, 0.034, 0.078], footC: 2, fx: 0.095, by: 0.28, br: [0.185, 0.175, 0.155], drop: 0.08, kn: 0.62, stg: 0.02, sz: 0.12,
  head: [0.31, 0.045, 0.235, 0.18, 0.185], face: [0.4, 0.2, 0.044, -0.62], sh: [0.15, 0.075, 0.035], arm: [0.14, 0.038, 1.05, 0], top: [0.165, 0.165], neck: [0.15, 0.145, 0.13], back: [0.0, -0.155], shw: 0.32, eye: 2, rest: [0.02, 0.08, 0.12, 0.06, 0.03, 0.1] };
const PL_X = {
  tass: {
    body(r, K, P, m) {
      const b = K.br;
      /* a thick short tail, that wags when it forgets to be fierce */
      plFpush(); plFt(0, -0.09, -b[2] + 0.03); plFry(P.tg * 0.45 - m.EW2 * 0.4); plFrx(0.5 + P.tl * 0.45 - m.EA2 * 0.3); plEll(0, 0, -0.06, 0.062, 0.058, 0.09, 0, 8, 0, 0); plEll(0, 0.005, -0.15, 0.045, 0.042, 0.07, 0, 8, 0, 0); plFpop();
      plEll(0, 0, 0, b[0], b[1], b[2], 0, 8, 1, 0);
      plDec(11, 0, 0.22, 0, 0, 0.088, 0, 1); /* the heart on its chest */
      plDec(9, 1.25, 0.1, 0, 0, 0.032, 0, 0, 1); plDec(9, -1.25, -0.1, 0, 0, 0.032, 0, 0, 1); plDec(9, 2.7, 0.2, 0, 0, 0.036, 0, 0, 1); plDec(9, -2.8, -0.1, 0, 0, 0.034, 0, 0, 1);
    },
    head(r, K, P, m) {
      const H = K.head, S = PL_S;
      for (let i = -1; i < 2; i += 2) {
        /* big round ears, wide apart, pink inside; laid back when it is unsure */
        plFpush(); plFt(i * 0.165, 0.115, -0.015); plFrz(-i * (0.55 + (m.EA + i * m.E1) * 0.7) + m.EW * 0.45); plFrx(-0.08 - m.EB2 * 0.6);
        plEll(0, 0.055, 0, 0.074, 0.084, 0.03, 0, 9, 0, 0.02); plDec(1, 0, -0.05, 0, 0, 0.045, 0.054, 5); plFpop();
        /* a ruff on the cheeks: two tufts a side */
        plFpush(); plFt(i * 0.205, -0.07, 0.0); plFrz(i * 0.85); plEll(0, 0, 0, 0.04, 0.075, 0.06, 0, 9, 0, 0.0); plFpop();
        plFpush(); plFt(i * 0.175, -0.125, 0.01); plFrz(i * 0.4); plEll(0, 0, 0, 0.036, 0.062, 0.055, 0, 9, 0, 0.0); plFpop();
      }
      const f = plEll(0, 0, 0, H[2], H[3], H[4], 0, 9, 1, 0.12); for (let i = 0; i < 12; i++) PL_HF[i] = PL_O[i];
      plDec(1, 0, -0.55, 0, 0, 0.165, 0.115, 1); /* the pale of the muzzle */
      plDec(9, 0, 1.0, 0, 0, 0.036, 0, 0, 1);
      plFace(r, K, 0, 0, 1);
      /* two small fangs that stand up over the lip, whatever the mouth does */
      if (S.e !== 2 || S.mo > 0.1) for (let i = -1; i < 2; i += 2) plDec(12, i * 0.3, K.face[3] - 0.02 - 0.12 * S.mo, 0, 0, 0.0175, 0.042, 3, i);
      /* the scowl: heavy brows that come down over the eyes, and lift the moment it is glad */
      if (S.e !== 5) { const up = S.b === 3 || S.b === 1 ? 1 : S.e === 1 || S.m === 1 ? 0.75 : S.e === 6 ? 1 : 0; for (let i = -1; i < 2; i += 2) plDec(13, i * K.face[0], K.face[1] + 0.33 + 0.12 * up, 0, 0, 0.062, 0.016, 2, i, 0.42 * (1 - 1.5 * up)); }
      plEll(0, -0.018, H[4] - 0.008, 0.048, 0.033, 0.044, 8, 0, 0, 0.14); plDec(1, -0.35, 0.65, 0, 0, 0.012, 0.008, 3);
      return f;
    }
  }
};

/* ---------- ground it keeps off: the royal institution and religion (by words, on this device) ----------
   Too wide on purpose: when unsure it does not climb. "วัด" is also "to measure", so the usual measuring words come out first */
const PB_WAT = /(การ|เครื่อง|หน่วย|ค่า|ผล|ใช้|วิธี|ชี้|แบบ|ตัว|มาตร|ราง|จาน|สาย|เทป|ถ้วย|ตวง)(ที่)?วัด|วัด(ความ|ค่า|ผล|ขนาด|ระยะ|เวลา|แรง|มุม|อุณหภูมิ|ได้|ด้วย|ปริมาณ|ปริมาตร|กระแส|มวล|ดวง|ใจ|จาก|เป็น|และ|ตัว|แสง|เสียง|พื้นที่|น้ำหนัก|ส่วนสูง|รอบ|ซ้ำ|ไข้|สายตา|ครั้ง|กี่|เส้น|ดู|ไว้|พลังงาน|ศักย์|แอมแปร์|ใหม่|ที่จุด)/g;
const PB_BAD = /พระ|วัด|โบสถ์|วิหาร|เจดีย์|สถูป|มัสยิด|สุเหร่า|ศาลเจ้า|เทวาลัย|เทวรูป|เทพเจ้า|เทวดา|ไม้กางเขน|คัมภีร์|กุรอาน|กุรอ่าน|ไบเบิล|ไบเบิ้ล|สวดมนต์|ละหมาด|จีวร|สามเณร|ภิกษุ|แม่ชี|บาทหลวง|สังฆ|อิหม่าม|โต๊ะครู|ศาสดา|ศาสนา|ศาสนิก|พุทธ|คริสต์|อิสลาม|มุสลิม|ฮินดู|พราหมณ์|ซิกข์|เยซู|อัลลอฮ|มูฮัมหมัด|ธรรมะ|ธรรมจักร|กษัตริย์|ราชวงศ์|ราชินี|ราชา|ราชัน|ราชวัง|ราชสำนัก|ราชาภิเษก|ราชนิเวศน์|บรม|มหาราช|รัชกาล|รัชทายาท|ในหลวง|สมเด็จ|เจ้าฟ้า|เจ้าชาย|เจ้าหญิง|เจ้าอาวาส|หม่อม|สถาบันสูงสุด|ทรงพระ|ร\.\s?\d{1,2}(?!\d)/;
const PB_BADEN = /\b(kings?|queens?|royal(ty|s)?|monarch\w*|majesty|highness|princ(e|ess)(es|s)?|throne|coronation|god(s|dess)?|buddh\w*|temples?|church(es)?|mosques?|pagodas?|shrines?|chapels?|cathedrals?|bible|qur'?an|koran|crucifix\w*|jesus|christ\w*|allah|islam\w*|muslims?|hindu\w*|sikh\w*|jewish|judaism|torah|prophet\w*|monks?|nuns?|priests?|pope|prayers?|religio\w*|holy|sacred)\b/i;
function pbBad(text) { const t = String(text || '').normalize('NFC'); if (!t) return false; return PB_BAD.test(t.replace(PB_WAT, ' ')) || PB_BADEN.test(t); }
/* a name: nothing crude, and nothing of the above */
const PB_RUDE = /เหี้ย|เหี่ย|สัส|สัตว์นรก|ควย|หี(?![ดบมว])|เย็ด|แตด|จัญไร|ระยำ|ชาติหมา|อีดอก|ดอกทอง|กะหรี่|เงี่ยน|ไอ้|อีสัตว์|มึง|กู(?![้่ฏล])|ส้นตีน|ตอแหล|fuck|shit|bitch|cunt|dick|cock|pussy|whore|slut|nigg|bastard|asshole|porn|sex/i;
function pbNameBad(s) { const t = String(s || '').replace(/[\s.\-_*]/g, ''); return PB_RUDE.test(t) || pbBad(s) || pbBad(t); }

/* ---------- the presenter's companion on the participants' devices (task 9.18 ก, switch "palvisit"; docs/pal.md) ----------
   It goes only when the presenter says so, each time anew, and is gone from every device the moment it is called back. Each device
   draws it by itself from a few words in one small message:
     palv     { k: this visit, n: counts up, p: the page, nm: its name, lk: { kind, col, eyes, acc }, x, y: where it stands on
                the page, a: what it does, t, tn: words the presenter gave it for the whole room }   the whole state each time
     palvend  { k }   it is back. Not among LIVE_CONTENT, so it also goes out while another notebook is open
     dig      (the summary of the page every 2 s) carries pv: k, so no message of its own is needed to say that it is still there,
              and a device that missed palvend finds out within 10 s
   Nothing else of the companion is ever sent: no talk, no memory, no offers.
   This file is in two parts of the app. In "pal" it is the presenter's side (pvs*). In "palvisit", a small part that is loaded on
   a participant's device when a companion really comes, it is the guest (pvv*): drawn on a layer of its own that takes no touch,
   only on the presenter's page, away from the pen and from what the participant wrote, silent but for the words it was given */
const PVS_ACTS = ['idle', 'sit', 'sleep', 'wave', 'happy', 'think', 'point', 'bow'], PVS_MAX = 120, PVS_GONE = 10000, PVS_GAP = 2000, PVS_REST = 12000;
const pvsOn = () => flagOn('palvisit');
const pvsClean = (t, n) => Array.from(String(t == null ? '' : t).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff<>]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, n).join('').trim();
/* hidden on this device by the participant, kept with the notebook of the room */
const pvsHid = () => !!S.nid && store_ls.get('tp-pvs-' + S.nid) === '0';
function pvsHide(on) { if (!S.nid) return; if (on) store_ls.set('tp-pvs-' + S.nid, '0'); else store_ls.del('tp-pvs-' + S.nid); if (PVX) PVX.sync(); }

/* ---------- the orders, read on the device. { do: 'go' | 'back' | 'call' | 'say' | 'hide' | 'show', text } or null ---------- */
const PVS_WHO = /(?:ผู้เข้าร่วม|ผู้ร่วม|นักเรียน|นักศึกษา|นิสิต|ผู้เรียน|เด็ก(?! ?(?:คนนั้น|คนนี้|ชาย|หญิง|เล็ก))|ทุก ?ๆ ?คน|ทุกคน|ทั้งห้อง|คนในห้อง)(?: ?(?:ทุก ?ๆ ?คน|ทุกคน|ทั้งห้อง|ในห้อง|ทั้งหมด|ของฉัน|ๆ))*/.source;
const PVS_POL = /(?: ?(?:ครับ|ค่ะ|คะ|นะ|หน่อย|ที|เลย|ด้วย|แล้ว|ได้|สิ|ซิ|ก่อน|จ้า|จ๊ะ|ตอนนี้|เถอะ|ๆ|please|now))*/.source;
const PVS_EN = '(?:all )?(?:the |my )?(?:participants?|students?|learners?|class|room|everyone|everybody)(?:\'s?)?';
const PVS_AT = /(?:หา|เยี่ยม|ทักทาย|ทัก|อยู่กับ|เล่นกับ|(?:โผล่|อยู่|เดิน)?(?:ที่|ใน|บน)? ?(?:หน้า|จอ|เครื่อง)(?:จอ|สมุด)?(?:ของ)?)/.source;
const PVS_GO = new RegExp('^(?:ช่วย|ลอง|ขอให้|อนุญาตให้|ให้)? ?(?:แวะ|ออก)?ไป ?' + PVS_AT + ' ?' + PVS_WHO + PVS_POL + '$');
const PVS_GOEN = new RegExp('^(?:please )?(?:you (?:can|may) )?(?:go (?:and )?(?:visit|see|greet|join|to)|visit) ' + PVS_EN + '(?: (?:pages?|devices?|screens?))?(?: now| please)*$');
const PVS_BACK = new RegExp('^(?:ช่วย)? ?(?:(?:กลับ|กลับมา|ออกมา|กลับออกมา|ออก|หายไป) ?จาก ?(?:หน้า|จอ|เครื่อง)?(?:จอ)?(?:ของ)?|(?:เลิก|หยุด|ไม่ต้อง|อย่า|ห้าม)(?:เพิ่ง)? ?ไป ?' + PVS_AT + ') ?' + PVS_WHO + PVS_POL + '$');
const PVS_BACKEN = new RegExp('^(?:please )?(?:come back from|leave|stop visiting|do not visit|don\'t visit|do not go to|don\'t go to) ' + PVS_EN + '(?: (?:pages?|devices?|screens?))?(?: now| please)*$');
const PVS_ME = /(?: ?(?:ฉัน|ผม|หนู|เรา|ครู|พี่|อาจารย์|ที่นี่|ตรงนี้|หน้านี้|หน้าฉัน|บ้าน))/.source;
const PVS_SHORT = new RegExp('^(?:(?:เรียก)?กลับ(?:มา)?(?:หา|อยู่กับ|ที่)?' + PVS_ME + '?|ออกมา|มานี่|มาหา' + PVS_ME + '?|พอแล้วกลับมา)' + PVS_POL + '$|^(?:please )?come (?:back|home)(?: here| home)?(?: to me)?(?: now| please)*$|^come here(?: now| please)*$');
const PVS_CALL = new RegExp('^กลับมา(?:หา|อยู่กับ)' + PVS_ME + PVS_POL + '$|^come back to me(?: now| please)*$');
const PVS_SAY = new RegExp('^(?:ช่วย|ฝาก|ไป)? ?(?:บอก|พูดกับ|ประกาศให้|ประกาศกับ|แจ้ง)(?:กับ|ให้)? ?' + PVS_WHO + ' ?(?:ฟัง|ทราบ|รู้)? ?(?:หน่อย|ที|ด้วย)? ?ว่า ?(.+)$'), PVS_SAYEN = /^(?:please )?(?:(?:tell|say to|announce to) (?:the whole class|the whole room|the class|the room|the students|the participants|everyone|everybody)(?: that |[:,] ?)(.+)|say (.+) to (?:the whole class|the whole room|the class|everyone|everybody|the participants|the students))$/i;
const PVS_MINE = /^(?:ช่วย)? ?(ซ่อน|ปิด|ไม่เอา|เอา|แสดง|เปิด|ให้เห็น) ?เพื่อนของ(?:ผู้นำเสนอ|ครู|อาจารย์|คนสอน)(?:ออก(?:ไป)?|กลับมา)?(?: ?(?:ครับ|ค่ะ|คะ|นะ|หน่อย|ที|เลย|ด้วย|ไว้|ก่อน))*$|^(hide|show) the (?:presenter|teacher)'s companion$/;
const PVS_ASKS = /\?|ไหม|มั้ย|มั๊ย|หรือเปล่า|หรือยัง|ยังไง|อย่างไร|ทำไม|อะไร|เมื่อไ|ที่ไหน|ตรงไหน|ได้ไง|\b(?:how|why|what|when|where|can|could|should)\b/;
function pvsRead(words) {
  if (!pvsOn()) return null; const raw = String(words || '').replace(/\s+/g, ' ').trim(); if (!raw || raw.length > 400) return null;
  let m = PVS_SAY.exec(raw) || PVS_SAYEN.exec(raw);
  if (m) { const x = (m[1] || m[2] || '').replace(/^["“«\s]+|["”»\s]+$/g, '').trim(); return !x || /^(?:อะไร|ยังไง|อย่างไร|ไง|ใคร)(?:ดี|บ้าง|ล่ะ|นะ|\?| )*$|^what\b/i.test(x) ? null : { do: 'say', text: x }; }
  const t = raw.toLowerCase().replace(/[.,!！"“”]/g, ' ').replace(/\s+/g, ' ').trim(); if (t.length > 70 || PVS_ASKS.test(t)) return null;
  m = PVS_MINE.exec(t); if (m) return isStudentSide() ? { do: /^(?:ซ่อน|ปิด|ไม่เอา|hide)$/.test(m[1] || m[2]) || /ออก/.test(t) ? 'hide' : 'show' } : null;
  if (PVS_BACK.test(t) || PVS_BACKEN.test(t)) return { do: 'back' };
  if (PVS_GO.test(t) || PVS_GOEN.test(t)) return { do: 'go' };
  if (PVS.k && PVS_SHORT.test(t)) return { do: 'back' };
  return PVS_CALL.test(t) ? { do: 'call' } : null;
}
/* a plain กลับ on a walk through a house is the room before (palhome.js), not a call to come back */
const pvsWalk = (t) => typeof phmUp === 'function' && phmUp() && /^กลับ(?:ไป)?(?:ก่อน|หน่อย|ที|เลย|นะ|ครับ|ค่ะ|คะ| )*$/.test(String(t || '').trim());
const pvsSaid = (t) => { try { return !pvsWalk(t) && !!pvsRead(t); } catch (e) { return false; } };

/* ---------- the presenter's side ---------- */
const PVS = { k: null, n: 0, tm: 0, sent: null, sentAt: 0, ok: 0, seen: null, words: null, told: '' };
const pvsRoom = () => LIVE.role === 'teacher' && !!LIVE.ch && !!LIVE.ready;
/* what of its look goes out. One the presenter drew by hand stays at home: a drawing is large and may show anybody, so the others see a
   stick figure in the ink of its main colour under the same name */
function pvsLook() { const l = PAL.st.look || {}, own = !!pbKind(l.kind).own, o = { kind: own ? 'stick' : l.kind, col: l.col }; if (own) { const c = { stick: '#2e3038' }; o.col = /^#[0-9a-f]{6}$/i.test(l.col || '') ? l.col : c.stick; } if (l.eyes && !own) o.eyes = l.eyes; if (Array.isArray(l.acc) && l.acc.length) o.acc = l.acc.slice(0, 4); return o; }
const PVS_AS = { sit: 'sit', dangle: 'sit', sleep: 'sleep', doze: 'sleep', wave: 'wave', happy: 'happy', dance: 'happy', win: 'happy', think: 'think', write: 'think', point: 'point', bow: 'bow' };
function pvsNow() {
  const o = { p: String(S.pid || ''), x: -1, y: -1, a: PVS_AS[String(PAL.act).replace(/[-+~]+$/, '')] || 'idle' };
  if (PAL.b && PAL.vis && !PAL.duck) { const v = pbView(), q = pbAt(PAL.b), x = (q[0] - v.x) / v.k, y = (q[1] - v.y) / v.k; if (x > -60 && x < W + 60 && y > 0 && y < H + 60) { o.x = Math.round(clamp(x, 0, W)); o.y = Math.round(clamp(y, 0, H)); } }
  return o;
}
function pvsSend(now1) {
  const t = now(), c = now1 || pvsNow(), w = PVS.words, m = { k: PVS.k, n: (PVS.n = Math.max(t, PVS.n + 1)), p: c.p, nm: pvsClean(PAL.st.name, 20), lk: pvsLook(), x: c.x, y: c.y, a: c.a };
  if (w && t - w.at < 6000) { m.t = w.t; m.tn = w.n; } else PVS.words = null;
  PVS.sent = c; PVS.sentAt = t; PVS.due = 0; PVS.look = JSON.stringify([m.nm, m.lk]); liveSend('palv', m); return m;
}
function pvsGo() {
  if (PVS.k) return; const t = now(); PVS.k = 'v' + uid(); PVS.ok = t; PVS.at = t; PVS.cur = null; PVS.curAt = t; PVS.words = null; LIVE.pv = PVS.k; LIVE.pvAt = t; if (t - PVS.sentAt >= PVS_GAP) pvsSend(); else PVS.due = 1;
  clearInterval(PVS.tm); PVS.tm = setInterval(pvsTick, 500);
  if (PAL.b && PAL.vis && PAL.mode === 'free') { pbSay([{ k: 'act', act: 'wave', dur: pbA('wave').len, face: 'happy', yaw: 0 }]); pbPoke(); }
}
/* back from every device at once; what is said to the others is one message */
function pvsBack() { const k = PVS.k; if (!k) return false; PVS.k = null; clearInterval(PVS.tm); PVS.tm = 0; PVS.words = null; if (LIVE.pv === k) LIVE.pv = null; if (LIVE.role === 'teacher' && LIVE.ch) liveSend('palvend', { k }); return true; }
function pvsTick() {
  if (!PVS.k) return; const t = now(), ch = LIVE.ch;
  /* another room, the room closed, the switch, another notebook, the companion put away or told to go: it is back, and is asked anew */
  if (LIVE.pv !== PVS.k || !ch || LIVE.role !== 'teacher' || !pvsOn() || liveOffNb() || !PAL.st || !PAL.st.on || PAL.hid || t - PVS.at > PVS_GONE) { pvsBack(); return; }
  PVS.at = t; if (LIVE.ready && (!ch.state || ch.state === 'joined') && navigator.onLine !== false) PVS.ok = t; else if (t - PVS.ok > PVS_GONE) { pvsBack(); return; }
  LIVE.pvAt = t; if (t - PVS.sentAt < PVS_GAP || t !== PVS.ok || !S.pid) return;
  const c = pvsNow(), o = PVS.sent, far = (a, b) => (a.x < 0) !== (b.x < 0) || Math.hypot(a.x - b.x, a.y - b.y) > PAL.h / pbView().k * 1.5, w = PVS.words;
  if (!PVS.cur || PVS.cur.p !== c.p || PVS.cur.a !== c.a || far(PVS.cur, c)) { PVS.cur = c; PVS.curAt = t; } /* where it has settled, not every step of the way */
  const look = JSON.stringify([pvsClean(PAL.st.name, 20), pvsLook()]);
  if (PVS.due || !o || o.p !== c.p || (w && w.n !== w.out) || look !== PVS.look || (t - PVS.sentAt > PVS_REST && t - PVS.curAt > 1500 && (o.a !== c.a || far(o, c))) || (!liveV2() && (LIVE.peers || []).length && t - PVS.sentAt > 6000) /* an older app in the room: no dig */) { if (w) w.out = w.n; pvsSend(c); }
}
/* somebody came (or came back): the state again, as soon as the two seconds allow */
function pvsJoined() { if (PVS.k) PVS.due = 1; }
function pvsTell(text) {
  const bab = pwMumbles(), t = bab ? pwBabble(text) : pvsClean(text, PVS_MAX); PVS.words = { t, n: now(), at: now() + PVS_GAP, bab }; if (now() - PVS.sentAt >= PVS_GAP) { PVS.words.out = PVS.words.n; pvsSend(); }
  if (!PAL.tk) pbBubble({ text, ms: 4200 });
}
const PVS_NOROOM = 'ต้องเปิดห้องเรียนสดก่อน เพื่อนจึงไปหาผู้เข้าร่วมได้';
/* does it: { say, act, acts } as its own replies are */
function pvsOrder(q) {
  const no = (say) => ({ say, act: 'no' });
  if (q.do === 'hide' || q.do === 'show') { pvsHide(q.do === 'hide'); return { say: q.do === 'hide' ? 'ซ่อนเพื่อนของผู้นำเสนอในเครื่องนี้แล้ว' : 'แสดงเพื่อนของผู้นำเสนอแล้ว', act: 'happy' }; }
  if (q.do === 'call') { pbCall(); return { say: '', done: true }; }
  if (q.do === 'back') { if (pvsBack()) { pbSay([{ k: 'act', act: 'happy', dur: 1.4, face: 'happy', yaw: 0 }]); pbPoke(); return { say: 'กลับมาแล้ว ผู้เข้าร่วมไม่เห็นแล้ว', act: 'happy' }; } return { say: 'อยู่แต่หน้านี้ ไม่ได้ไปหาผู้เข้าร่วม', act: 'happy' }; }
  if (q.do === 'say') { const t = pvsClean(q.text, 400); if (PB_RUDE.test(t) || PB_ROYAL.test(t) || PB_LOVE.test(t)) return no('เรื่องนี้ขอไม่พูดกับทั้งห้องนะ'); if (Array.from(t).length > PVS_MAX) return no('ยาวไปหน่อย ขอสั้นกว่านี้ ผู้เข้าร่วมจะได้อ่านทัน'); q.text = t; }
  if (isStudentSide() && LIVE.role !== 'teacher') return no('ไปหาคนอื่นในห้องได้เฉพาะเพื่อนของผู้นำเสนอ');
  if (!pvsRoom()) return no(PVS_NOROOM); if (liveOffNb()) return no('ตอนนี้เปิดสมุดอื่นอยู่ กลับไปสมุดของห้องก่อน');
  const own = pbKind(PAL.st.look.kind).own ? '\n' + 'ผู้เข้าร่วมเห็นเป็นมนุษย์เส้นแทนตัวที่วาดเอง' : '', go = () => { pvsGo(); return { say: 'ไปหาผู้เข้าร่วมแล้ว บอกว่า กลับมา ได้ทุกเมื่อ' + own, act: 'happy' }; }, tell = () => { pvsTell(q.text); return { say: pwMumbles() ? 'บอกแล้ว ด้วยภาษาของตัวเอง' : 'บอกทุกคนแล้ว', act: 'happy' }; };
  if (q.do === 'go') { if (!PVS.k) return go(); pvsBack(); pvsGo(); return { say: 'อยู่กับผู้เข้าร่วมอยู่แล้ว', act: 'happy' }; } /* a new visit all the same: a device that had lost the presenter for a while has it again */
  if (!PVS.k) return { say: 'ยังไม่ได้ไปหาผู้เข้าร่วม ให้ไปแล้วบอกเลยไหม', act: 'think', acts: [['ไปแล้วบอกเลย', () => { if (pvsRoom() && !liveOffNb()) { pvsGo(); tell(); } }, true]] };
  return tell();
}
function pvsSay(text) { const q = pvsRead(text); return q ? pvsOrder(q) : null; }
/* said aloud: no card. Only what cannot be seen on the page is told, in a line that goes by itself */
function pvsAloud(text) { const r = pvsSay(text); if (!r) return false; if (r.say) { const a = (r.acts || [])[0]; if (a) toast(r.say, 6000, a[0], a[1]); else toast(r.say.split('\n').join(' '), 2600); } pbPoke(); return true; }
/* a whole sentence heard, with its name first, while no card is open (palear.js): true when it was for this */
function pvsEnds(x) { if (x.e !== 'end' || x.k === 'quiet' || x.acted || PAL.tk) return false; const w = PE2.hear(x.words, PE2.name).rest.trim(); if (!pvsSaid(w)) return false; PE2.bad = 0; PE2.col = null; if (PAL.hid || PAL.gone) pbCall(); pvsAloud(w); return true; }
function pvsMenu(add) { if (!pvsOn() || !(PVS.k || (pvsRoom() && !liveOffNb()))) return; const t = PVS.k ? 'กลับมาจากผู้เข้าร่วม' : 'ไปหาผู้เข้าร่วม', b = add('palVisit', t, () => pvsAloud(t)); if (b) b.style.gridColumn = '1 / -1'; /* a whole row: the words are long */ }
if (typeof pbAddOn === 'function') pbAddOn({ id: 'visit', hold: () => !!PVS.k });

/* ---------- the guest, on a participant's device ---------- */
const PVV = { k: null, m: null, beat: 0, over: [], el: null, b: null, cv: null, r: null, pos: null, act: 'idle', t: 0, now: 0, yaw: 0, live: 0, seen: false, pen: null, h: 58, tm: 0, raf: 0, last: 0, tn: 0, key: '', row: null };
const PVV_BARS = ['#dock', '.pagenav', '#livePill', '#laBar', '#selbar', '#tinkPill', '#peek', '#palTalk', '.palfly', '#palWish', '#diaryBar', '#exMini', '#updBar', '#zoPanel'];
/* nothing received is believed: every field is read again, what is not known is left out */
function pvvRead(d) {
  if (!d || typeof d !== 'object' || typeof d.k !== 'string' || !/^v[a-z0-9]{4,24}$/.test(d.k) || typeof d.p !== 'string' || !d.p || d.p.length > 60) return null;
  const num = (v, a, b) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : -1), L = d.lk && typeof d.lk === 'object' ? d.lk : {}, K = PL_KINDS.find((x) => x.id === L.kind && !x.own) || PL_KINDS[0];
  const m = { k: d.k, n: typeof d.n === 'number' && isFinite(d.n) ? d.n : 0, p: lpidOf(d.p), x: num(d.x, 0, 1500), y: num(d.y, 0, 1500), a: PVS_ACTS.includes(d.a) ? d.a : 'idle' };
  const nm = typeof d.nm === 'string' ? pvsClean(d.nm.slice(0, 200), 20) : ''; m.nm = nm && !pbNameBad(nm) ? nm : '';
  m.lk = { kind: K.id, col: typeof L.col === 'string' && /^#[0-9a-f]{6}$/i.test(L.col) ? L.col : K.cols[0][1], acc: (Array.isArray(L.acc) ? L.acc.slice(0, 8) : []).filter((a) => PL_ACC.some((x) => x.id === a)).slice(0, 4) }; if (PL_EYES.some((x) => x.id === L.eyes)) m.lk.eyes = L.eyes;
  if (typeof d.t === 'string' && typeof d.tn === 'number' && isFinite(d.tn)) { const t = pvsClean(d.t.slice(0, 1200), PVS_MAX); if (t && !PB_RUDE.test(t)) { m.t = t; m.tn = d.tn; } }
  /* the one that mumbles says no word of a human language, whatever is sent */ if (m.lk.kind === 'tass' && m.t && !/^(?:(?:งึม|งำ|ง่ำ|ฮึ่ม|หม่ำ|บรื๋อ|แง่ง|ฮื่อ|กรึ่ม|หงึก|งุ|ฟุด|กร่อม|อึ๊ก|ๆ| )+)!?$/.test(m.t)) { delete m.t; delete m.tn; }
  return m;
}
/* still in the room it came to, which is open */
const pvvIn = () => pvsOn() && LIVE.role === 'student' && !!LIVE.ch && !LIVE.tpEnd && LIVE.code === PVV.code && !S.show && !S.present;
function pvvHear(w, d) {
  if (w === 'end') { if (d && typeof d.k === 'string') { PVV.over.push(d.k.slice(0, 30)); PVV.over = PVV.over.slice(-20); if (d.k === PVV.k) pvvOff('back'); } return; }
  if (w === 'beat') { if (PVV.k && d && d.pv === PVV.k) { PVV.beat = now(); if (PVV.lost) pvvTick(); } return; }
  const m = pvvRead(d); if (!m || PVV.over.includes(m.k) || LIVE.role !== 'student' || LIVE.tpEnd) return;
  if (PVV.k === m.k && PVV.code === LIVE.code && m.n <= PVV.m.n) return; /* an old one */
  const was = PVV.k === m.k && PVV.code === LIVE.code ? PVV.m : null, look = JSON.stringify(m.lk); if (!was) { PVV.pos = null; PVV.tn = 0; PVV.lost = false; }
  PVV.k = m.k; PVV.code = LIVE.code; PVV.m = m; PVV.beat = PVV.at = now(); if (look !== PVV.look) { PVV.look = look; PVV.r = plNew(Object.assign({ size: 1, seed: 7 }, m.lk)); }
  pvvLayer(); pvvTag();
  if (!was || was.p !== m.p || Math.hypot(was.x - m.x, was.y - m.y) > 20) PVV.move = 1; if ((!was || was.a !== m.a) && !PVV.pl) { PVV.act = m.a; PVV.t = 0; PVV.live = now() + 2600; }
  if (m.t && m.tn !== PVV.tn) { PVV.tn = m.tn; PVV.say = { t: m.t, till: 0, at: now() }; pvvSize(PVV.say); PVV.move = 1; }
  if (!PVV.tm) PVV.tm = setInterval(pvvBeat, 250); pvvTick(); pvvRow();
}
function pvvOff(how) { const was = PVV.seen && PVV.inside !== false && !PVV.b.hidden; PVV.pl = PVV.from = null; PVV.gy = 0; PVV.k = null; PVV.m = null; PVV.say = null; PVV.pos = null; PVV.lost = false; clearInterval(PVV.tm); PVV.tm = 0; cancelAnimationFrame(PVV.raf); PVV.raf = 0; if (PALH.guest === pvvPlace) PALH.guest = null; if (PVV.el) PVV.el.remove(); PVV.el = null; PVV.seen = false; PVV.look = ''; pvvRow(); if (PALH.poke) PALH.poke(); if (PALH.pair) PALH.pair('gone', how, PVV.sx, PVV.sy, was); /* the participant's own companion may look after it (palpair.js); it has gone already */ }
function pvvLayer() {
  if (PVV.el) return;
  if (!document.getElementById('pvsCss')) { const s = document.createElement('style'); s.id = 'pvsCss'; s.textContent = `
#pvsLayer { position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: 7; pointer-events: none; }
#pvsLayer, #pvsLayer * { pointer-events: none !important; user-select: none; -webkit-user-select: none; }
#pvsBody { position: absolute; left: 0; top: 0; opacity: 0; transition: opacity 0.22s linear; }
#pvsBody.in { opacity: 1; }
#pvsBody canvas { position: absolute; display: block; }
#pvsTag { position: absolute; top: 3px; transform: translateX(-50%); white-space: nowrap; font-size: 12px; line-height: 17px; padding: 0 7px; border-radius: 9px; color: var(--fg); background: var(--surface); border: 1px solid var(--line); opacity: 0.94; }
#pvsSay { position: absolute; width: max-content; max-width: min(260px, calc(62 * var(--vw, 1vw))); font-size: 17px; line-height: 1.45; padding: 8px 14px; border-radius: 16px; color: var(--fg); background: var(--surface); border: 1.5px solid currentColor; overflow-wrap: break-word; }
#pvsSay::after { content: ''; position: absolute; left: var(--tail, 50%); bottom: -7px; width: 11px; height: 11px; margin-left: -6px; background: inherit; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); }
#pvsSay.dn::after { bottom: auto; top: -7px; transform: rotate(225deg); }
@media (prefers-reduced-motion: reduce) { #pvsBody { transition: none; } }`; document.head.appendChild(s); }
  const mk = (tag, id, to) => { const e = document.createElement(tag); e.id = id; to.appendChild(e); return e; }, L = mk('div', 'pvsLayer', document.body); PVV.el = L; PVV.b = mk('div', 'pvsBody', L); PVV.b.hidden = true; PVV.cv = mk('canvas', 'pvsCv', PVV.b); PVV.tag = mk('div', 'pvsTag', PVV.b); PVV.word = mk('div', 'pvsSay', PVV.b); PVV.word.hidden = true; PVV.word.setAttribute('role', 'status'); PVV.word.setAttribute('data-notr', '1');
  PVV.h = Math.min(window.innerWidth, window.innerHeight) < 600 ? 46 : 56; try { PVV.red = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { PVV.red = false; } PALH.guest = pvvPlace;
}
function pvvTag() { const T = PVV.tag, n = PVV.m.nm; T.textContent = ''; if (n) { const b = document.createElement('b'); b.textContent = n; b.setAttribute('data-notr', '1'); T.append(b, ' '); } const s = document.createElement('span'); s.textContent = 'เพื่อนของผู้นำเสนอ'; T.append(s); }
/* homework, a question, a sheet, typing: it is not there */
const PVV_OFF = ['hwStudent', 'deckView', 'sbPlay'];
function pvvBusy() {
  if (S.clean || editing || KB.dy) return true; for (const id of PVV_OFF) { const e = document.getElementById(id); if (e && !e.hidden && e.offsetHeight) return true; }
  for (const e of document.querySelectorAll('.sheet,.lqbar,.hwbar,.deckview,.scanview,#paSheet')) if (!e.hidden && e.offsetHeight) return true; return false;
}
const pvvView = () => { const r = vp.getBoundingClientRect(), k = (S.base || 1) * (S.zoom || 1); return { l: r.left, t: r.top, r: r.right, b: r.bottom, k, x: r.left + S.tx, y: r.top + S.ty + rubber(S.pull || 0) + (BNC ? BNC.y : 0) }; };
/* what it must keep off, in page units: [x0, y0, x1, y1, weight]; the participant's own writing, boxes, the pen and the bars are never covered */
function pvvKeep(v) {
  const L = [], put = (b, w, m) => L.push([b[0] - m, b[1] - m, b[2] + m, b[3] + m, w]), g = 6; let n = 0;
  for (const r of shownStrokes()) { const mine = r.layer !== 'teacher'; if (!mine && ++n > 600) continue; put(sbox(r.s), mine ? 1e6 : 2, mine ? g : 0); }
  for (const it of visibleItems()) if (!isBgItem(it)) { const own = it.by !== 'teacher' && it.by !== 'tfree'; put(!it.type || it.type === 'text' ? tightItemBox(it) : itemBox(it), own ? 1e6 : 3, own ? g : 0); }
  for (const q of PVV_BARS) for (const e of document.querySelectorAll(q)) { if (e.hidden) continue; const r = e.getBoundingClientRect(); if (r.width > 1 && r.height > 1) put([(r.left - v.x) / v.k, (r.top - v.y) / v.k, (r.right - v.x) / v.k, (r.bottom - v.y) / v.k], 1e6, 3 / v.k); }
  const o = PALH.pairBox && PALH.pairBox(); if (o) put([(o[0] - v.x) / v.k, (o[1] - v.y) / v.k, (o[2] - v.x) / v.k, (o[3] - v.y) / v.k], 60, 8 / v.k); /* the participant's own companion: beside it, not before it, as long as there is room */
  const p = PVV.pen; if (p && now() - p.at < 45000) { const x = (p.x - v.x) / v.k, y = (p.y - v.y) / v.k, m = Math.max(110, PVV.h * 2) / v.k; put([x, y, x, y], 1e6, m); }
  return L;
}
function pvvBoxes(x, y, v) { const h = PVV.h / v.k, w = (PVV.half || 0.45) * h, tw = ((PVV.tag && PVV.tag.offsetWidth) || 150) / 2 / v.k, th = 22 / v.k; const L = [[x - w, y - h * 1.15, x + w, y, 1], [x - tw, y, x + tw, y + th, 1]], q = PVV.say; if (q && q.w) { /* and its words, which cover nothing either when that can be had */ const a = pvvWordAt(v.x + x * v.k, v.y + y * v.k, q.w, q.h, v), l = x + a[0] / v.k, t = y + a[1] / v.k; L.push([l, t, l + q.w / v.k, t + q.h / v.k, 6]); } return L; }
/* where the words go from its feet, on the screen: over its head, under its name when there is no room; inside the page area */
function pvvWordAt(x, y, w, h, v) { const up = PVV.h * (PVV.top || 1.1) + 12, over = y - up - h < v.t + 4; return [clamp(x - w / 2, v.l + 6, Math.max(v.l + 6, v.r - w - 6)) - x, over ? 26 : -up - h, over]; }
function pvvCost(x, y, v, L) { let s = 0; for (const q of pvvBoxes(x, y, v)) for (const r of L) { const a = Math.min(q[2], r[2]) - Math.max(q[0], r[0]), b = Math.min(q[3], r[3]) - Math.max(q[1], r[1]); if (a > 0 && b > 0) { if (r[4] > 1e5) return 1e9; s += q[4] * r[4] * Math.min(1, a * b / Math.min((q[2] - q[0]) * (q[3] - q[1]), Math.max(1, (r[2] - r[0]) * (r[3] - r[1])))); } } return s; }
/* a free place as near as can be to where the presenter has it; none: it is not seen */
function pvvFind(v) {
  const h = PVV.h / v.k, m = PVV.m, tw = ((PVV.tag && PVV.tag.offsetWidth) || 150) / 2 / v.k + 4 / v.k, x0 = Math.max(0, (v.l - v.x) / v.k) + tw, x1 = Math.min(W, (v.r - v.x) / v.k) - tw, y0 = Math.max(0, (v.t - v.y) / v.k) + h * 1.25, y1 = Math.min(H, (v.b - v.y) / v.k) - 26 / v.k; if (x1 < x0 || y1 < y0) return null;
  const wx = m.x < 0 ? x0 + (x1 - x0) * 0.12 : m.x, wy = m.y < 0 ? y1 : m.y, L = pvvKeep(v); let best = null, bs = 1e8;
  const at = (x, y) => { x = clamp(x, x0, x1); y = clamp(y, y0, y1); const s = Math.hypot(x - wx, y - wy) / (h * 3) + pvvCost(x, y, v, L); if (s < bs) { bs = s; best = [x, y]; } };
  at(wx, wy); for (const dy of [0, -0.6, 0.6, -1.2, 1.2, 2, -2]) for (const dx of [0.8, -0.8, 1.6, -1.6, 2.6, -2.6]) at(wx + dx * h, wy + dy * h);
  const sx = Math.max(h * 0.8, (x1 - x0) / 16), sy = Math.max(h * 0.6, (y1 - y0) / 16); for (let y = y0; y <= y1 + 1; y += sy) for (let x = x0; x <= x1 + 1; x += sx) at(x, y);
  if (!best && PVV.say && PVV.say.w) { const w = PVV.say.w; PVV.say.w = 0; best = pvvFind(v); PVV.say.w = w; } /* no room for both: the place is chosen for itself */ return best;
}
function pvvPlace() { /* with the page, each time it moves */
  const q = PVV.pos; if (!q || !PVV.el || PVV.b.hidden) return; if (S.pid !== PVV.m.p) { pvvSeen(false); return; } const v = pvvView(), x = v.x + q[0] * v.k, y = v.y + q[1] * v.k; PVV.sx = x; PVV.sy = y; PVV.b.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)';
  PVV.inside = x > v.l + 10 && x < v.r - 10 && y - PVV.h > v.t - 8 && y < v.b + 2; PVV.b.style.visibility = PVV.inside ? '' : 'hidden';
}
function pvvSeen(on) {
  if (PVV.seen === on || !PVV.el) return; PVV.seen = on; if (!on) { PVV.pl = PVV.from = null; PVV.gy = 0; } if (on) { PVV.b.hidden = false; pvvPlace(); requestAnimationFrame(() => { if (PVV.seen && PVV.el) PVV.b.classList.add('in'); }); PVV.live = now() + 2600; pvvRun(); } else { PVV.b.classList.remove('in'); PVV.word.hidden = true; clearTimeout(PVV.hideT); PVV.hideT = setTimeout(() => { if (!PVV.seen && PVV.el) PVV.b.hidden = true; }, 240); }
  if (PALH.poke) setTimeout(() => { if (PALH.poke) PALH.poke(); }, 260); /* the participant's own companion makes way (pal.js PB_BARS) */
}
/* and then what the participant's own companion and this one do about each other (palpair.js) */
const pvvBeat = () => { pvvTick(); if (PALH.pair) PALH.pair('tick'); };
function pvvTick() {
  if (!PVV.k) return; if (!pvvIn()) { pvvOff('off'); return; } const t = now(), m = PVV.m, ch = LIVE.ch;
  /* nothing of it heard for 10 s. This device itself slept or lost its connection: it is only not shown till then. Else the presenter is gone,
     which means it has gone home: this visit is over here, and the next one has to be allowed anew */
  if (t - PVV.at > 3000) PVV.beat = t; PVV.at = t; PVV.lost = t - PVV.beat > PVS_GONE; if (PVV.lost && (!ch.state || ch.state === 'joined') && LIVE.ready && navigator.onLine !== false) { PVV.over.push(PVV.k); pvvOff('lost'); return; }
  const may = !PVV.lost && !pvsHid() && S.nid === LIVE.nid && S.pid === m.p && S.pageLoaded === S.pid && !pvvBusy();
  if (!may) { pvvSeen(false); PVV.walk = null; if (PVV.say && t - PVV.say.at > 5000) PVV.say = null; return; }
  if (P.size) { if (!PVV.duck) pvvPen0(); return; } if (flowMoving()) return; /* it goes with the page (pvvPlace) */
  if (PVV.pen && t - PVV.pen.at < 1300) return;
  const v = pvvView(), key = [S.mine.length, S.mine.length && S.mine[S.mine.length - 1].id, ((S.page && S.page.items) || []).length, v.k.toFixed(3), Math.round(v.x), Math.round(v.y), Math.round(v.r), W].join();
  if (PVV.duck || PVV.move || !PVV.pos || key !== PVV.key) {
    const stay = !PVV.duck && !PVV.move && PVV.pos && PVV.inside !== false && pvvCost(PVV.pos[0], PVV.pos[1], v, pvvKeep(v)) < 1e8; PVV.key = key;
    if (!stay) { const to = pvvFind(v), from = PVV.pos; PVV.duck = false; PVV.move = 0; if (!to) { PVV.pos = null; PVV.walk = null; pvvSeen(false); return; } pvvGoTo(from, to, v); }
  }
  if (PVV.pos && !PVV.seen && !PVV.fade) pvvSeen(true);
  if (PVV.say) { const q = PVV.say; if (!q.till) { if (PVV.seen && PVV.inside !== false && !PVV.walk) { q.till = t + clamp(2600 + Array.from(q.t).length * 75, 3800, 11000); pvvWord(q.t, v); PVV.pl = PVV.from = null; PVV.act = m.a === 'sleep' ? 'sit' : 'wave'; PVV.t = 0; PVV.live = t + 2600; } else if (t - q.at > 8000) PVV.say = null; } else if (t > q.till) { PVV.say = null; PVV.word.hidden = true; } }
  if (PVV.pl && t > PVV.pl.until) pvvPlay(null);
  if (!PVV.red && PVV.seen && t > PVV.live && t - PVV.live > 9000) PVV.live = t + 1700; /* a small sign of life now and then; a still picture in between */
  pvvRun();
}
/* a short clear way is walked, any other it takes unseen */
function pvvGoTo(a, b, v) {
  const h = PVV.h / v.k; if (!a || !PVV.seen || PVV.b.hidden) { PVV.pos = b; PVV.walk = null; PVV.px = null; pvvPlace(); return; } if (Math.hypot(a[0] - b[0], a[1] - b[1]) < h * 0.25) return;
  const L = pvvKeep(v), o = PALH.pairBox && PALH.pairBox(), clear = () => { if (o && v.x + Math.max(a[0], b[0]) * v.k > o[0] - PVV.h * 0.5 && v.x + Math.min(a[0], b[0]) * v.k < o[2] + PVV.h * 0.5 && v.y + Math.max(a[1], b[1]) * v.k > o[1] && v.y + Math.min(a[1], b[1]) * v.k - PVV.h < o[3]) return false; /* never through the own one */ for (let i = 1; i < 8; i++) if (pvvCost(a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8, v, L) >= 1e8) return false; return true; };
  if (!PVV.red && Math.abs(b[0] - a[0]) < h * 5 && Math.abs(b[1] - a[1]) < h * 0.6 && clear()) { PVV.walk = { a, b, d: Math.hypot(b[0] - a[0], b[1] - a[1]) / h, u: 0 }; PVV.pl = PVV.from = null; PVV.act = 'walk'; PVV.t = 0; pvvRun(); return; }
  PVV.walk = null; PVV.fade = 1; pvvSeen(false); setTimeout(() => { PVV.fade = 0; if (!PVV.k || !PVV.el) return; PVV.pos = b; pvvTick(); }, 260);
}
function pvvWord(t, v) {
  const e = PVV.word; e.textContent = t; e.hidden = false; const w = e.offsetWidth, h = e.offsetHeight, a = pvvWordAt(PVV.sx, PVV.sy, w, h, v); e.style.left = Math.round(a[0]) + 'px'; e.style.top = Math.round(a[1]) + 'px'; e.style.setProperty('--tail', Math.round(clamp(-a[0], 16, w - 16)) + 'px'); e.classList.toggle('dn', a[2]);
}
function pvvSize(q) { const b = PVV.b, e = PVV.word, was = b.hidden, no = e.hidden, t = e.textContent; b.hidden = false; e.hidden = false; e.textContent = q.t; q.w = e.offsetWidth; q.h = e.offsetHeight; e.textContent = t; e.hidden = no; b.hidden = was; }
/* the pen: it is out of the way in the same moment, numbers only, nothing is measured or drawn here */
function pvvPen0() { for (const q of P.values()) if (q.mode !== 'pan' && q.mode !== 'gesture' && q.mode !== 'ignore') pvvPenAt(q.lx || q.sx || 0, q.ly || q.sy || 0); }
function pvvPenAt(x, y) { PVV.pen = { x, y, at: now() }; const h = PVV.h; if (PVV.seen && !PVV.duck && Math.abs(x - PVV.sx) < h * 2.2 && y > PVV.sy - h * 3 && y < PVV.sy + h * 1.6) { PVV.duck = true; PVV.walk = null; pvvSeen(false); } }
for (const ev of ['pointerdown', 'pointermove']) window.addEventListener(ev, (e) => { if (!PVV.k || !(e.buttons || ev === 'pointerdown')) return; if (e.pointerType === 'pen' || (P.size && S.tool !== 'hand' && [...P.values()].some((q) => q.mode === 'draw' || q.mode === 'erase' || q.mode === 'shape' || q.mode === 'lasso'))) pvvPenAt(e.clientX, e.clientY); }, { capture: true, passive: true });
function pvvRun() { if (!PVV.raf && PVV.k && PVV.seen && (PVV.walk || now() < PVV.live || PVV.px == null)) { PVV.last = performance.now(); PVV.raf = requestAnimationFrame(pvvFrame); } }
function pvvFrame(t0) {
  PVV.raf = 0; if (!PVV.k || !PVV.seen || !PVV.el) return; const dt = clamp((t0 - PVV.last) / 1000, 0, 0.1); if (P.size || (dt < 0.038 && PVV.px != null)) { if (P.size) return; PVV.raf = requestAnimationFrame(pvvFrame); return; } PVV.last = t0;
  pvvMove(dt); if (PVV.walk || now() < PVV.live) PVV.raf = requestAnimationFrame(pvvFrame);
}
function pvvMove(dt) {
  PVV.now += dt; const w = PVV.walk, pl = PVV.pl; if (pl && pl.still) PVV.t = pl.still; else PVV.t += dt; let yaw = pl ? PVV.gy : 0; if (PVV.from && (PVV.mix += dt / 0.32) >= 1) PVV.from = null;
  if (w) { const v = pvvView(); w.u = Math.min(1, w.u + dt * 0.62 / Math.max(0.05, w.d)); PVV.pos = [w.a[0] + (w.b[0] - w.a[0]) * w.u, w.a[1] + (w.b[1] - w.a[1]) * w.u]; yaw = w.b[0] < w.a[0] ? -1.2 : 1.2; if (w.u >= 1) { PVV.walk = null; PVV.act = PVV.m.a; PVV.t = 0; PVV.live = now() + 1200; } pvvPlace(v); }
  const A = pvvActs()[PVV.act] || PL_ACTS.idle, L = PVV.lk || (PVV.lk = [0, 0]), to = (pl && PVV.gl) || [0, 0]; for (let i = 0; i < 2; i++) L[i] += (to[i] - L[i]) * Math.min(1, dt * 12);
  if (pl) { if (!pl.still && !A.loop && PVV.t > A.len + 0.1) { pvvTo('idle'); PVV.face = ''; } } else if (!A.loop && PVV.t > A.len) { PVV.act = PVV.m.a === 'sit' || PVV.m.a === 'sleep' ? PVV.m.a : 'idle'; PVV.t = 0; }
  PVV.yaw += clamp(yaw - PVV.yaw, -dt * 7, dt * 7); pvvDraw();
}
/* asked to do something with the participant's own companion (palpair.js, which is there only when they have one and lends the larger set
   of acts): { act, face, yaw, look, dur in s, rest: the head turns and the picture stands, still: one picture }, null: over */
const pvvActs = () => (PALH.pairDraw && (PVV.pl || PVV.from) ? PALH.pairDraw.acts : PL_ACTS);
function pvvTo(a) { if (a === PVV.act) { if (!(pvvActs()[a] || {}).loop) PVV.t = 0; return; } PVV.from = PVV.red ? null : { act: PVV.act, t: PVV.t }; PVV.mix = 0; PVV.act = a; PVV.t = 0; }
function pvvPlay(o) {
  if (!PVV.k || !PVV.seen || PVV.walk) { PVV.pl = null; return; } const t = now(); if (!o) { if (!PVV.pl) return; PVV.live = Math.max(t + 800, Math.min(PVV.live, t + 1600)); pvvTo(/^(wave|bow)$/.test(PVV.m.a) ? 'idle' : PVV.m.a); PVV.pl = null; PVV.face = ''; PVV.px = null; pvvRun(); return; }
  PVV.pl = { until: t + o.dur * 1000, still: o.still || 0 }; pvvTo(o.act); PVV.gy = o.yaw || 0; PVV.gl = o.look; PVV.face = o.face || ''; PVV.live = t + (o.rest || o.still ? 900 : o.dur * 1000); pvvRun();
}
function pvvDraw() {
  const d = Math.min(2, window.devicePixelRatio || 1), h = PVV.h, c = PVV.cv, X = Math.ceil(h * 1.25), up = Math.ceil(h * 1.75), dn = Math.ceil(h * 0.35), w = X * 2, q = up + dn;
  if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(q * d); c.style.width = w + 'px'; c.style.height = q + 'px'; c.style.left = -X + 'px'; c.style.top = -up + 'px'; const b = plBox(PVV.r, { act: 'idle', t: 0, yaw: 0.35, k: h }); PVV.half = Math.max(0.4, -b[0], b[2]); PVV.top = Math.max(1, b[3]); }
  const g = c.getContext('2d'), dark = !!(S.page && (S.page.paper === 'board' || darkBg(curBg()))); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(d, 0, 0, d, X * d, up * d);
  const D = PALH.pairDraw && (PVV.pl || PVV.from) ? PALH.pairDraw.draw : plDraw; D(g, PVV.r, Object.assign({ act: PVV.act, t: PVV.t, now: PVV.now, yaw: PVV.yaw, look: PVV.lk || [0, 0], energy: 0.4, k: h, dark }, PVV.pl && PVV.face ? { face: PVV.face } : {}, PVV.from ? { from: PVV.from, mix: PVV.mix } : {})); PVV.px = 1; PVV.frames = (PVV.frames || 0) + 1;
}
/* hidden or shown on this device: a row in the part "หน้านี้" of the page drawer, beside the presenter's handwriting. It is there while a
   companion is here, and while one is hidden */
function pvvRow() {
  const at = $('#pfTInk'); if (!at) return; let e = PVV.row;
  if (!e) { e = PVV.row = document.createElement('div'); e.className = 'pfrow col'; e.id = 'pfPvs'; e.innerHTML = '<span class="label">เพื่อนของผู้นำเสนอ</span><div class="seg flowseg" id="pvsSeg" role="group" aria-label="เพื่อนของผู้นำเสนอ"><button type="button" data-v="1">แสดง</button><button type="button" data-v="0">ซ่อน</button></div>'; at.after(e); for (const b of e.querySelectorAll('button')) b.onclick = () => pvsHide(b.dataset.v === '0'); }
  const hid = pvsHid(); e.hidden = !(PVV.k && S.nid === LIVE.nid); for (const b of e.querySelectorAll('button')) b.setAttribute('aria-pressed', (b.dataset.v === '0') === hid ? 'true' : 'false');
}
const PVX_X = { hear: pvvHear, sync: () => { pvvRow(); pvvTick(); }, st: PVV, play: pvvPlay };

