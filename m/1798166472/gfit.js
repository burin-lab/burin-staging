/* BURIN part: gfit (loaded when first used) */
/* ---------- a graph drawn by hand becomes one with sliders (owner 23 Dec 2026; switch "gfit") ----------
   A teacher draws two axes and a curve; the app finds the axes, works out which function the curve is (least squares, on this
   device, no AI) and puts the app's own graph beside the drawing, with a slider for every number of the function. Several curves
   on the same axes (supply and demand) make one graph.
   - The simplest function that explains the curve as well as a hand can draw it is taken; the others stay one tap away (gfPanel),
     now and later, since the box keeps the points of the drawing (it.gf)
   - Numbers are made plain (2 rather than 1.97) as far as the drawing allows
   - The axes end at 5 or 10 until the person says otherwise, or asks for the numbers written beside them to be read: only that
     writing goes to the AI, once, after a tap; the scale is worked out here from where each number stands (gfAxes)
   - The drawing itself is never changed */

/* ---------- the functions: words, expression, names of the numbers, first guesses, value ---------- */
const GF_E = Math.exp, GF_S = (v, a, b) => Math.max(a, Math.min(b, v));
/* kinds of numbers, for the reach of their slider: x along, y up, w a width, r a rate or shape (never nothing), m a slope, p an angle */
const GF_KIND = [
  { id: 'line', tx: 'mx + c', th: 'เส้นตรง', ex: (n, x) => n[0] + '*' + x + ' + ' + n[1], nm: ['m', 'c'], lb: ['ความชัน', 'จุดตัดแกนตั้ง'], kd: 'my', f: (p, x) => p[0] * x + p[1], g: (d) => { const s = d.slope; return [[s, d.ym - s * d.xm]]; } },
  { id: 'quad', tx: 'a(x − h)² + k', th: 'พาราโบลา', ex: (n, x) => n[0] + '*(' + x + ' - ' + n[1] + ')^2 + ' + n[2], nm: ['a', 'h', 'k'], lb: ['ความกว้างและทิศ', 'จุดยอดแนวนอน', 'จุดยอดแนวตั้ง'], kd: 'rxy', f: (p, x) => p[0] * (x - p[1]) * (x - p[1]) + p[2], g: (d) => { const w = d.w * d.w / 4; return [[-d.h / w, d.xhi, d.hi], [d.h / w, d.xlo, d.lo]]; } },
  { id: 'abs', tx: 'a|x − h| + k', th: 'ค่าสัมบูรณ์', ex: (n, x) => n[0] + '*abs(' + x + ' - ' + n[1] + ') + ' + n[2], nm: ['a', 'h', 'k'], lb: ['ความชัน', 'มุมแนวนอน', 'มุมแนวตั้ง'], kd: 'rxy', f: (p, x) => p[0] * Math.abs(x - p[1]) + p[2], g: (d) => [[-2 * d.h / d.w, d.xhi, d.hi], [2 * d.h / d.w, d.xlo, d.lo]] },
  { id: 'cubic', tx: 'ax³ + bx² + cx + d', th: 'กำลังสาม', ex: (n, x) => n[0] + '*' + x + '^3 + ' + n[1] + '*' + x + '^2 + ' + n[2] + '*' + x + ' + ' + n[3], nm: ['a', 'b', 'c', 'd'], lb: ['a', 'b', 'c', 'จุดตัดแกนตั้ง'], kd: 'rmmy', f: (p, x) => ((p[0] * x + p[1]) * x + p[2]) * x + p[3], g: () => [[0.1, 0, 0, 0]] },
  { id: 'sine', tx: 'A sin(wx + q) + k', th: 'ไซน์', ex: (n, x) => n[0] + '*sin(' + n[1] + '*' + x + ' + ' + n[2] + ') + ' + n[3], nm: ['A', 'w', 'q', 'k'], lb: ['แอมพลิจูด', 'ความถี่เชิงมุม', 'เฟส', 'แนวกลาง'], kd: 'yrpy', wave: 1, f: (p, x) => p[0] * Math.sin(p[1] * x + p[2]) + p[3], g: (d) => { const L = []; for (const c of d.cross) { const w = Math.PI * c / d.w; for (const q of [0, 1.57, 3.14, 4.71]) L.push([d.h / 2, w, q - w * d.x0, (d.hi + d.lo) / 2]); } return L; } },
  { id: 'damp', tx: 'A e⁻ᵇˣ cos(wx + q)', th: 'แกว่งแล้วค่อย ๆ หยุด', ex: (n, x) => n[0] + '*exp(-' + n[1] + '*' + x + ')*cos(' + n[2] + '*' + x + ' + ' + n[3] + ')', nm: ['A', 'b', 'w', 'q'], lb: ['แอมพลิจูดเริ่มต้น', 'ความหน่วง', 'ความถี่เชิงมุม', 'เฟส'], kd: 'yrrp', wave: 1, late: 1, f: (p, x) => p[0] * GF_E(GF_S(-p[1] * x, -50, 50)) * Math.cos(p[2] * x + p[3]), g: (d) => { const L = []; for (const c of d.cross) for (const q of [0, 1.57, -1.57]) L.push([d.h * 0.7, 1.2 / d.w, Math.PI * c / d.w, q]); return L; } },
  { id: 'exp', tx: 'a eᵇˣ + c', th: 'เอกซ์โพเนนเชียล', ex: (n, x) => n[0] + '*exp(' + n[1] + '*' + x + ') + ' + n[2], nm: ['a', 'b', 'c'], lb: ['ขนาด', 'อัตรา', 'ค่าที่เข้าใกล้'], kd: 'yry', f: (p, x) => p[0] * GF_E(GF_S(p[1] * x, -50, 50)) + p[2], g: (d) => { const L = []; for (const b of [0.7, 2, 5]) for (const s of [1, -1]) { const r = s * b / d.w, e0 = GF_E(r * d.x0), e1 = GF_E(r * d.x1), a = (d.yb - d.ya) / (e1 - e0 || 1); L.push([a, r, d.ya - a * e0]); } return L; } },
  { id: 'log', tx: 'a ln x + c', th: 'ลอการิทึม', ex: (n, x) => n[0] + '*log(' + x + ') + ' + n[1], nm: ['a', 'c'], lb: ['ขนาด', 'ค่าเมื่อแกนนอนเป็น 1'], kd: 'yy', pos: 1, f: (p, x) => (x > 1e-6 ? p[0] * Math.log(x) + p[1] : NaN), g: () => [[1, 0]] },
  { id: 'root', tx: 'a√(x − h) + k', th: 'รากที่สอง', ex: (n, x) => n[0] + '*sqrt(' + x + ' - ' + n[1] + ') + ' + n[2], nm: ['a', 'h', 'k'], lb: ['ขนาด', 'จุดเริ่มแนวนอน', 'จุดเริ่มแนวตั้ง'], kd: 'yxy', f: (p, x) => p[0] * Math.sqrt(Math.max(0, x - p[1])) + p[2], g: (d) => [0.003, 0.03, 0.12].map((t) => [(d.yb - d.ya) / Math.sqrt(d.w), d.x0 - t * d.w, d.ya]) },
  { id: 'inv', tx: 'a/(x − h) + k', th: 'แปรผกผัน', ex: (n, x) => n[0] + '/(' + x + ' - ' + n[1] + ') + ' + n[2], nm: ['a', 'h', 'k'], lb: ['ขนาด', 'เส้นกำกับแนวตั้ง', 'เส้นกำกับแนวนอน'], kd: 'rxy', pole: 1, f: (p, x) => { const u = x - p[1]; return p[0] / (Math.abs(u) < 1e-3 ? (u < 0 ? -1e-3 : 1e-3) : u) + p[2]; }, g: (d) => { const L = [], s = d.x0 < -0.2 * d.w && d.x1 > 0.2 * d.w ? [0] : [0, d.x0 - 0.1 * d.w, d.x1 + 0.1 * d.w]; for (const h of s) for (const a of [1, -1]) L.push([a * d.h * d.w * 0.12, h, 0]); return L; } },
  { id: 'bell', tx: '', th: 'ระฆังคว่ำ', ex: (n, x) => n[0] + '*exp(-(' + x + ' - ' + n[1] + ')^2/(2*' + n[2] + '^2)) + ' + n[3], nm: ['a', 'm', 's', 'k'], lb: ['ความสูง', 'จุดกลาง', 'ความกว้าง', 'ฐาน'], kd: 'yxwy', f: (p, x) => { const z = (x - p[1]) / (Math.abs(p[2]) + 1e-6); return p[0] * GF_E(-Math.min(50, z * z / 2)) + p[3]; }, g: (d) => [[d.h, d.xhi, d.w / 6, d.lo], [-d.h, d.xlo, d.w / 6, d.hi]] },
  { id: 'logi', tx: '', th: 'โค้งรูปตัว S', ex: (n, x) => n[0] + '/(1 + exp(-' + n[1] + '*(' + x + ' - ' + n[2] + '))) + ' + n[3], nm: ['L', 'r', 'h', 'k'], lb: ['ความสูงทั้งหมด', 'ความชัน', 'จุดกลาง', 'ค่าเริ่มต้น'], kd: 'yrxy', f: (p, x) => p[0] / (1 + GF_E(GF_S(-p[1] * (x - p[2]), -50, 50))) + p[3], g: (d) => { const s = d.yb > d.ya ? 1 : -1; return [[d.h, s * 8 / d.w, d.xm, d.lo], [d.h, s * 14 / d.w, d.xm, d.lo]]; } },
  { id: 'bent', tx: '', th: 'เส้นหัก', ex: (n, x) => n[0] + ' + ' + n[1] + '*' + x + ' + (' + n[2] + ' - ' + n[1] + ')*max(0, ' + x + ' - ' + n[3] + ')', nm: ['c', 'm', 'n', 'h'], lb: ['จุดตัดแกนตั้ง', 'ความชันช่วงแรก', 'ความชันช่วงหลัง', 'จุดหัก'], kd: 'ymmx', f: (p, x) => p[0] + p[1] * x + (p[2] - p[1]) * Math.max(0, x - p[3]), g: (d) => [0.25, 0.5, 0.75].map((t) => gfBent(d, [t])) },
  { id: 'bent2', tx: '', th: 'เส้นหักสองจุด', ex: (n, x) => n[0] + ' + ' + n[1] + '*' + x + ' + (' + n[2] + ' - ' + n[1] + ')*max(0, ' + x + ' - ' + n[4] + ') + (' + n[3] + ' - ' + n[2] + ')*max(0, ' + x + ' - ' + n[5] + ')', nm: ['c', 'm', 'n', 'o', 'h', 'j'], lb: ['จุดตัดแกนตั้ง', 'ความชันช่วงที่ 1', 'ความชันช่วงที่ 2', 'ความชันช่วงที่ 3', 'จุดหักที่ 1', 'จุดหักที่ 2'], kd: 'ymmmxx', f: (p, x) => p[0] + p[1] * x + (p[2] - p[1]) * Math.max(0, x - p[4]) + (p[3] - p[2]) * Math.max(0, x - p[5]), g: (d) => [[0.25, 0.6], [0.33, 0.67], [0.4, 0.8], [0.2, 0.8]].map((t) => gfBent(d, t)) }
];
/* curves that turn back over themselves, as an equation of both x and y. F: [value, slope along x, slope along y], nothing on the
   curve. The graph box draws heights only, so each is two lines with the same sliders (ex). edge: [what is under the root, how far
   inside its ends], both as text */
const GF_DX = () => (typeof GRAPH_EDGE !== 'undefined' ? 0 : GF.dx || 0.05);
/* the two halves meet at the ends of the curve: the graph finds the ends itself (GRAPH_EDGE), or a step more is drawn, level */
const gfTwo = (mid, b, root, inside) => ['+', '-'].map((s) => mid + ' ' + s + ' ' + b + (GF_DX() ? 'sqrt(max(0, ' + root + ')) + 1e-9*sqrt(' + inside + ' + ' + GF_DX() + ')' : 'sqrt(' + root + ')'));
const GF_TURN = [
  { id: 'circle', tx: '(x − h)² + (y − k)² = r²', th: 'วงกลม', ex: (n, x) => gfTwo(n[1], '', n[2] + '^2 - (' + x + ' - ' + n[0] + ')^2', n[2] + ' - abs(' + x + ' - ' + n[0] + ')'), nm: ['h', 'k', 'r'], lb: ['ศูนย์กลางแนวนอน', 'ศูนย์กลางแนวตั้ง', 'รัศมี'], kd: 'xyw', F: (p, x, y) => { const u = x - p[0], v = y - p[1]; return [u * u + v * v - p[2] * p[2], 2 * u, 2 * v]; }, g: (d) => [[d.cx, d.cy, (d.a + d.b) / 2]] },
  { id: 'ellipse', tx: '', th: 'วงรี', ex: (n, x) => gfTwo(n[1], n[3] + '*', '1 - ((' + x + ' - ' + n[0] + ')/' + n[2] + ')^2', n[2] + ' - abs(' + x + ' - ' + n[0] + ')'), nm: ['h', 'k', 'a', 'b'], lb: ['ศูนย์กลางแนวนอน', 'ศูนย์กลางแนวตั้ง', 'ครึ่งแกนแนวนอน', 'ครึ่งแกนแนวตั้ง'], kd: 'xyww', F: (p, x, y) => { const u = (x - p[0]) / p[2], v = (y - p[1]) / p[3]; return [u * u + v * v - 1, 2 * u / p[2], 2 * v / p[3]]; }, g: (d) => [[d.cx, d.cy, d.a, d.b]] },
  { id: 'tilt', tx: '', th: 'วงรีเอียง', ex: (n, x) => gfTwo(n[1] + ' + ' + n[4] + '*(' + x + ' - ' + n[0] + ')', n[3] + '*', '1 - ((' + x + ' - ' + n[0] + ')/' + n[2] + ')^2', n[2] + ' - abs(' + x + ' - ' + n[0] + ')'), nm: ['h', 'k', 'a', 'b', 'm'], lb: ['ศูนย์กลางแนวนอน', 'ศูนย์กลางแนวตั้ง', 'ครึ่งความกว้าง', 'ครึ่งความหนา', 'ความเอียง'], kd: 'xywwm', F: (p, x, y) => { const u = (x - p[0]) / p[2], v = (y - p[1] - p[4] * (x - p[0])) / p[3]; return [u * u + v * v - 1, 2 * u / p[2] - 2 * v * p[4] / p[3], 2 * v / p[3]]; }, g: (d) => [[d.cx, d.cy, d.a, d.t, d.m]] },
  { id: 'side', tx: 'x = a(y − k)² + h', th: 'พาราโบลาตะแคง', ex: (n, x) => gfTwo(n[2], '', '(' + x + ' - ' + n[1] + ')/' + n[0], '(' + x + ' - ' + n[1] + ')*sign(' + n[0] + ')'), nm: ['a', 'h', 'k'], lb: ['ความกว้างและทิศ', 'จุดยอดแนวนอน', 'จุดยอดแนวตั้ง'], kd: 'rxy', F: (p, x, y) => { const v = y - p[2]; return [x - p[1] - p[0] * v * v, 1, -2 * p[0] * v]; }, g: (d) => [[2 * d.a / (d.b * d.b), d.cx - d.a, d.cy], [-2 * d.a / (d.b * d.b), d.cx + d.a, d.cy]] },
  { id: 'hypx', tx: '', th: 'ไฮเพอร์โบลาซ้ายขวา', ex: (n, x) => gfTwo(n[1], n[3] + '*', '((' + x + ' - ' + n[0] + ')/' + n[2] + ')^2 - 1', 'abs(' + x + ' - ' + n[0] + ') - ' + n[2]), nm: ['h', 'k', 'a', 'b'], lb: ['ศูนย์กลางแนวนอน', 'ศูนย์กลางแนวตั้ง', 'ระยะถึงจุดยอด', 'ความชันของแขน'], kd: 'xyww', two: 1, F: (p, x, y) => { const u = (x - p[0]) / p[2], v = (y - p[1]) / p[3]; return [u * u - v * v - 1, 2 * u / p[2], -2 * v / p[3]]; }, g: (d) => (d.gx > 0.08 * d.a ? [[d.cx, d.cy, d.gx, d.b / Math.sqrt(Math.max(0.05, d.a * d.a / (d.gx * d.gx) - 1))]] : []) },
  { id: 'hypy', tx: '', th: 'ไฮเพอร์โบลาบนล่าง', ex: (n, x) => ['+', '-'].map((s) => n[1] + ' ' + s + ' ' + n[3] + '*sqrt(1 + ((' + x + ' - ' + n[0] + ')/' + n[2] + ')^2)'), nm: ['h', 'k', 'a', 'b'], lb: ['ศูนย์กลางแนวนอน', 'ศูนย์กลางแนวตั้ง', 'ความกว้างของโค้ง', 'ระยะถึงจุดยอด'], kd: 'xyww', two: 1, F: (p, x, y) => { const u = (x - p[0]) / p[2], v = (y - p[1]) / p[3]; return [v * v - u * u - 1, -2 * u / p[2], 2 * v / p[3]]; }, g: (d) => (d.gy > 0.08 * d.b ? [[d.cx, d.cy, d.a / Math.sqrt(Math.max(0.05, d.b * d.b / (d.gy * d.gy) - 1)), d.gy]] : []) },
  { id: 'eight', tx: '', th: 'เลขแปดนอน', ex: (n, x) => gfTwo(n[1], '2*' + n[3] + '*(' + x + ' - ' + n[0] + ')/' + n[2] + '*', '1 - ((' + x + ' - ' + n[0] + ')/' + n[2] + ')^2', n[2] + ' - abs(' + x + ' - ' + n[0] + ')'), nm: ['h', 'k', 'a', 'b'], lb: ['จุดตัดแนวนอน', 'จุดตัดแนวตั้ง', 'ครึ่งความกว้าง', 'ครึ่งความสูง'], kd: 'xyww', F: (p, x, y) => { const u = (x - p[0]) / p[2], v = (y - p[1]) / p[3]; return [v * v - 4 * u * u * (1 - u * u), (16 * u * u * u - 8 * u) / p[2], 2 * v / p[3], 0.5]; }, g: (d) => (d.gx < 0.12 * d.a && d.waist < 0.36 * d.b ? [[d.cx, d.cy, d.a, d.b]] : []) }
];
const gfKind = (id) => GF_KIND.find((k) => k.id === id) || GF_TURN.find((k) => k.id === id);
/* slopes read off the curve between the bends */
function gfBent(d, t) {
  const at = (x) => { let b = d.P[0]; for (const q of d.P) if (Math.abs(q[0] - x) < Math.abs(b[0] - x)) b = q; return b; }, X = [d.x0].concat(t.map((u) => d.x0 + u * d.w), [d.x1]).map(at), m = [];
  for (let i = 1; i < X.length; i++) m.push((X[i][1] - X[i - 1][1]) / (X[i][0] - X[i - 1][0] || 1));
  return [X[0][1] - m[0] * X[0][0]].concat(m, t.map((u) => d.x0 + u * d.w));
}
function gfFacts(P) {
  let lo = P[0], hi = P[0], sx = 0, sy = 0; for (const q of P) { if (q[1] < lo[1]) lo = q; if (q[1] > hi[1]) hi = q; sx += q[0]; sy += q[1]; }
  const n = P.length, xm = sx / n, ym = sy / n; let a = 0, b = 0; for (const q of P) { a += (q[0] - xm) * (q[1] - ym); b += (q[0] - xm) * (q[0] - xm); }
  const x0 = P[0][0], x1 = P[n - 1][0], h = hi[1] - lo[1] || 1e-6;
  /* how many half turns: ups and downs larger than an eighth of the height */
  let turn = 0, dir = 0, ext = P[0][1]; for (const q of P) { const v = q[1] - ext; if (dir >= 0 && v > 0) ext = q[1]; else if (dir <= 0 && v < 0) ext = q[1]; if (!dir) { if (Math.abs(q[1] - P[0][1]) > h / 8) { dir = Math.sign(q[1] - P[0][1]); ext = q[1]; } } else if (dir * (q[1] - ext) < -h / 8) { dir = -dir; turn++; ext = q[1]; } }
  return { P, x0, x1, w: x1 - x0 || 1e-6, lo: lo[1], hi: hi[1], xlo: lo[0], xhi: hi[0], h, xm, ym, slope: a / (b || 1), ya: P[0][1], yb: P[n - 1][1], turn, cross: [turn + 0.3, turn + 0.7, turn + 1.1].map((v) => Math.max(0.5, v)) };
}
/* least squares by Levenberg and Marquardt, few numbers and at most 90 points */
function gfErr(k, p, P) { let s = 0; for (const q of P) { const v = k.f(p, q[0]); if (!isFinite(v)) return 1e30; const e = v - q[1]; s += e * e; } return s; }
function gfSolve(A, b) {
  const n = b.length, M = A.map((r, i) => r.concat(b[i]));
  for (let i = 0; i < n; i++) { let m = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[m][i])) m = j; if (Math.abs(M[m][i]) < 1e-14) return null; [M[i], M[m]] = [M[m], M[i]]; for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; for (let c = i; c <= n; c++) M[j][c] -= f * M[i][c]; } }
  const x = []; for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x;
}
function gfLM(k, p, P, max, lock) {
  p = p.slice(); let e = gfErr(k, p, P), l = 0.01; const n = p.length, free = []; for (let i = 0; i < n; i++) if (!lock || !lock[i]) free.push(i); if (!free.length) return { p, e };
  for (let it = 0; it < (max || 40); it++) {
    const A = free.map(() => free.map(() => 0)), b = free.map(() => 0), st = free.map((i) => 1e-5 * (Math.abs(p[i]) + 0.01));
    for (const q of P) { const v = k.f(p, q[0]), r = q[1] - v, J = free.map((i, c) => { const o = p[i]; p[i] = o + st[c]; const u = k.f(p, q[0]); p[i] = o; return (u - v) / st[c]; }); for (let i = 0; i < J.length; i++) { b[i] += J[i] * r; for (let j = 0; j < J.length; j++) A[i][j] += J[i] * J[j]; } }
    let ok = false; for (let t = 0; t < 7; t++) { const d = gfSolve(A.map((r, i) => r.map((v, j) => (i === j ? v * (1 + l) + 1e-9 : v))), b); if (d) { const q = p.slice(); free.forEach((i, c) => { q[i] += d[c]; }); const f = gfErr(k, q, P); if (f < e) { const gain = (e - f) / (e + 1e-12); p = q; e = f; l = Math.max(1e-7, l / 5); ok = gain > 1e-6; break; } } l *= 6; }
    if (!ok) break;
  }
  return { p, e };
}
/* every function tried on one curve, best first: { id, p, r } where r is the usual distance from the drawing as a part of its
   height. More numbers must earn their place */
function gfTry(P0, view, only) {
  let P = P0.slice().sort((a, b) => a[0] - b[0]); if (P.length > 90) P = Array.from({ length: 90 }, (_, i) => P[Math.round(i * (P.length - 1) / 89)]);
  const d = gfFacts(P), size = Math.max(d.h, 0.12 * (view.y1 - view.y0)), out = [];
  for (const k of GF_KIND) {
    if (only && k.id !== only) continue; if (k.pos && d.x0 < 0) continue; if (!only && k.wave && d.turn < (k.late ? 2 : 1)) continue;
    let b = null; for (const g of k.g(d)) { const r = gfLM(k, g, P, 14); if (!b || r.e < b.e) b = r; } if (!b || b.e > 1e29) continue; b = gfLM(k, b.p, P, 60); let p = b.p.slice();
    if (k.id === 'sine') { if (p[1] < 0) { p[1] = -p[1]; p[2] = Math.PI - p[2]; } if (p[0] < 0) { p[0] = -p[0]; p[2] += Math.PI; } } if (k.id === 'damp') { if (p[2] < 0) { p[2] = -p[2]; p[3] = -p[3]; } if (p[0] < 0) { p[0] = -p[0]; p[3] += Math.PI; } }
    const q = k.kd.indexOf('p'); if (q >= 0) { p[q] = p[q] % (2 * Math.PI); if (p[q] > Math.PI) p[q] -= 2 * Math.PI; if (p[q] < -Math.PI) p[q] += 2 * Math.PI; } if (k.id === 'bell') p[2] = Math.abs(p[2]);
    if (k.id === 'bent2' && p[4] > p[5]) continue; if (!only && /^bent/.test(k.id) && p.slice(k.id === 'bent' ? 3 : 4).some((x) => x < d.x0 + 0.04 * d.w || x > d.x1 - 0.04 * d.w)) continue;
    if (p.some((v) => !isFinite(v) || Math.abs(v) > 1e4)) continue;
    /* no real damping, or a pole far off: another function says it better */
    if (!only && k.id === 'damp' && p[1] * d.w < 0.5) continue; const off = k.pole && (p[1] < d.x0 - 0.35 * d.w || p[1] > d.x1 + 0.35 * d.w) ? 8 : 0;
    const r = Math.sqrt(gfErr(k, p, P) / P.length) / size, noise = 0.014; out.push({ id: k.id, p, r, s: 40 * Math.log(r * r + noise * noise) + p.length * 5 + (/^bent/.test(k.id) ? 5 : k.late ? 4 : 0) + off + (k.id === 'cubic' || k.id === 'logi' ? 2 : 0) });
  }
  out.sort((a, b) => a.s - b.s); for (const o of out) o.p = gfPlain(gfKind(o.id), o.p, P, size); return out;
}
/* the same for a curve that turns back: r is the usual distance from the drawing as a part of its half size. u: how many units one step
   on the page is, along and up, so the distance is the one seen */
function gfTurn(P, u, only) {
  if (P.length > 100) P = Array.from({ length: 100 }, (_, i) => P[Math.round(i * (P.length - 1) / 99)]); const b = gfBox(P), d = { cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, a: (b[2] - b[0]) / 2 || 1e-6, b: (b[3] - b[1]) / 2 || 1e-6 }, size = Math.max(d.a / u.x, d.b / u.y), out = [];
  let xx = 0, xy = 0; d.gx = d.a; d.gy = d.b; for (const q of P) { const x = q[0] - d.cx, y = q[1] - d.cy; xx += x * x; xy += x * y; d.gx = Math.min(d.gx, Math.abs(x)); d.gy = Math.min(d.gy, Math.abs(y)); } d.m = xy / (xx || 1); { const z = P.map((q) => q[1] - d.m * q[0]); d.t = (Math.max(...z) - Math.min(...z)) / 2 || 1e-6; }
  d.waist = 0; for (const q of P) if (Math.abs(q[0] - d.cx) < 0.12 * d.a) d.waist = Math.max(d.waist, Math.abs(q[1] - d.cy));
  const Q = P.map((q) => [q, 0]);
  for (const k of GF_TURN) {
    if (only && (Array.isArray(only) ? !only.includes(k.id) : k.id !== only)) continue;
    const z = { id: k.id, kd: k.kd, f: (p, q) => { const o = k.F(p, q[0], q[1]); return o[0] / (Math.hypot(o[1] * u.x, o[2] * u.y, (o[3] || 0) / size) + 1e-9); } };
    let c = null; for (const g of k.g(d)) { const r = gfLM(z, g, Q, 40); if (!c || r.e < c.e) c = r; } if (!c && only === k.id) c = gfLM(z, k.id === 'hypx' ? [d.cx, d.cy, d.a / 2, d.b] : [d.cx, d.cy, d.a, d.b / 2], Q, 40); if (!c || c.e > 1e29) continue;
    let p = c.p.slice(); for (let i = 0; i < p.length; i++) if (k.kd[i] === 'w') p[i] = Math.abs(p[i]); if (p.some((v) => !isFinite(v) || Math.abs(v) > 1e4)) continue;
    /* the pieces of a hyperbola are on both sides of its middle */ if (!only && k.two && (p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3])) continue;
    const r = Math.sqrt(gfErr(z, p, Q) / Q.length) / size, noise = 0.02; out.push({ id: k.id, p, r, s: 40 * Math.log(r * r + noise * noise) + p.length * 7 + (k.id === 'eight' ? 6 : 0), z });
  }
  out.sort((a, c) => a.s - c.s); for (const o of out) { o.p = gfPlain(o.z, o.p, Q, size); delete o.z; } return out;
}
/* plain numbers, one at a time from the coarsest step that the drawing still allows, the rest fitted again */
function gfPlain(k, p, P, size) {
  const rms = (e) => Math.sqrt(e / P.length) / size, top = Math.max(rms(gfErr(k, p, P)) * 1.2, 0) + 0.008, lock = p.map(() => 0), ord = p.map((_, i) => i).sort((a, b) => 'xymrwp'.indexOf(k.kd[a]) - 'xymrwp'.indexOf(k.kd[b]));
  for (const i of ord) {
    let done = false; const v = p[i], steps = k.kd[i] === 'p' ? [Math.PI / 2, Math.PI / 4, Math.PI / 6] : k.kd[i] === 'r' || k.kd[i] === 'm' ? [1, 0.5, 0.25, 0.1, 0.05] : [1, 0.5, 0.25, 0.1];
    for (const s of steps) { const w = Math.round(v / s) * s; if ((k.kd[i] === 'r' || k.kd[i] === 'w') && !w) continue; const q = p.slice(); q[i] = w; const l = lock.slice(); l[i] = 1; const r = gfLM(k, q, P, 12, l); if (rms(r.e) <= top) { p = r.p; p[i] = k.kd[i] === 'p' ? w : +w.toFixed(4); done = true; break; } }
    if (!done) { const m = Math.pow(10, 2 - Math.floor(Math.log10(Math.abs(p[i]) || 1))); p = p.slice(); p[i] = Math.round(p[i] * m) / m; } lock[i] = 1;
  }
  return p.map((v) => +v.toFixed(4) + 0);
}

/* ---------- the drawing: which strokes are the axes, which are curves ---------- */
const gfLen = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };
const gfBox = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
/* points every 3 units, as a straight line keeps only its two ends */
function gfDense(p) { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let j = 1; j <= n; j++) o.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } return o; }
/* L: lists of points on the page. { ax: { x0, x1, y0, y1, ox, oy, found }, curves: [points] } or null */
function gfRead(L) {
  L = L.filter((p) => p && p.length > 1).map(gfDense); if (!L.length) return null;
  const all = gfBox([].concat(...L)), W0 = all[2] - all[0], H0 = all[3] - all[1]; if (W0 < 60 || H0 < 30) return null;
  /* an axis of the first quarter is often one stroke round the corner */
  const parts = []; for (const p of L) { const c = gfCorner(p); if (c) parts.push(c[0], c[1]); else parts.push(p); }
  const flat = (p, v) => { const b = gfBox(p), w = b[2] - b[0], h = b[3] - b[1], a = v ? h : w, o = v ? w : h; return a >= 0.45 * (v ? H0 : W0) && a > 40 && o <= Math.max(9, 0.1 * a) && gfLen(p) < 1.35 * a + 40; };
  const cand = (v) => parts.filter((p) => flat(p, v)); const hz = cand(false), vt = cand(true); let best = null;
  for (const h of hz) for (const v of vt) {
    const a = gfBox(h), b = gfBox(v), ox = (b[0] + b[2]) / 2, oy = (a[1] + a[3]) / 2, gx = Math.max(0, a[0] - ox, ox - a[2]), gy = Math.max(0, b[1] - oy, oy - b[3]); if (gx > 0.12 * W0 + 8 || gy > 0.12 * H0 + 8) continue;
    /* the pair whose lines are the longest and the straightest */ const s = (a[2] - a[0]) / W0 + (b[3] - b[1]) / H0 - (a[3] - a[1]) / 60 - (b[2] - b[0]) / 60; if (!best || s > best.s) best = { s, h, v, ax: { x0: Math.min(a[0], ox), x1: Math.max(a[2], ox), y0: Math.min(b[1], oy), y1: Math.max(b[3], oy), ox, oy, found: true } };
  }
  const rest = parts.filter((p) => !best || (p !== best.h && p !== best.v)), ax = best ? best.ax : { x0: all[0], x1: all[2], y0: all[1], y1: all[3], ox: all[0], oy: all[3], found: false }, aw = ax.x1 - ax.x0, ah = ax.y1 - ax.y0;
  /* ticks, letters, arrow heads: small beside the axes */
  const big = rest.filter((p) => { const b = gfBox(p); return b[2] - b[0] >= 0.13 * aw && Math.hypot(b[2] - b[0], b[3] - b[1]) >= 0.2 * Math.min(aw, ah); }).map((p) => (p[0][0] <= p[p.length - 1][0] ? p : p.slice().reverse())).sort((p, q) => gfBox(p)[0] - gfBox(q)[0]);
  const curves = gfJoin(big, aw); /* a ring without axes: the crossing is its middle, and its half size is three of the five */
  if (!best && curves.length === 1 && !gfSingle(curves[0]) && gfRound(curves[0])) { const b = gfBox(curves[0]), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, r = Math.max(b[2] - b[0], b[3] - b[1]) * 5 / 6; Object.assign(ax, { x0: x - r, x1: x + r, y0: y - r, y1: y + r, ox: x, oy: y, mid: true }); }
  return curves.length ? { ax, curves: curves.slice(0, 3), small: best ? rest.filter((p) => !big.some((q) => q === p || (q.length === p.length && q[0] === p[p.length - 1]))) : [] } : null;
}
/* pieces side by side are one curve (1/x, a pen lifted halfway); above one another they are two */
function gfJoin(big, aw) {
  const curves = []; for (const p of big) { const b = gfBox(p), shut = gfShutLine(p), on = shut ? null : curves.find((c) => !c.shut && b[0] > gfBox(c)[2] - 0.05 * aw); if (on) on.push(...p); else { const c = p.slice(); c.shut = shut; curves.push(c); } }
  return gfPairs(curves);
}
/* a line that ends where it began, as a ring does */
const gfShutLine = (p) => { const b = gfBox(p), a = p[0], z = p[p.length - 1], s = Math.max(b[2] - b[0], b[3] - b[1]); return Math.hypot(a[0] - z[0], a[1] - z[1]) < 0.3 * s && gfLen(p) > 1.9 * s; };
/* which curve that turns back is it, on the page: the list of gfTurn, or null when none is near. Kept with the points */
function gfRound(c, only) { if (!only && c.rd !== undefined) return c.rd; const L = gfTurn(c.map((q) => [q[0], -q[1]]), { x: 1, y: 1 }, only), r = L[0] && L[0].r < 0.075 ? L : null; if (!only) c.rd = r; return r; }
/* two lines that are the halves of one curve: a ring drawn as an upper and a lower half, a parabola on its side, a hyperbola */
function gfPairs(L) {
  if (L.length < 2) return L;
  for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++) {
    if (i === j || L[i].shut || L[j].shut) continue; const p = gfSingle(L[i]), q = gfSingle(L[j]); if (!p || !q) continue; const a = gfBox(L[i]), b = gfBox(L[j]), w = Math.max(a[2] - a[0], b[2] - b[0]); if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) < 0.7 * w) continue;
    const m = (z) => z[z.length >> 1][1]; if (m(p) >= m(q)) continue; /* p is the upper one */
    const near = (s, t) => Math.hypot(s[0] - t[0], s[1] - t[1]) < 0.14 * w + 6, l = near(p[0], q[0]), r = near(p[p.length - 1], q[q.length - 1]), bow = (z) => ((z[0][1] + z[z.length - 1][1]) / 2 - m(z)) / w;
    /* a half ring stands up at its ends, two functions that meet do not */
    const steep = (z, e) => { const n = Math.max(2, Math.round(z.length * 0.06)), s = e ? z[z.length - 1] : z[0], t = e ? z[z.length - 1 - n] : z[n]; return Math.abs(t[1] - s[1]) / ((k) => k[3] - k[1])(gfBox(z)) / (Math.abs(t[0] - s[0]) / w + 1e-6); };
    let only = null; if (l && r && [steep(p, 0), steep(q, 0), steep(p, 1), steep(q, 1)].filter((v) => v > 5.2).length >= 3) only = ['circle', 'ellipse', 'tilt']; else if (l !== r && Math.min(steep(p, r), steep(q, r)) > 2.3) only = ['side']; else if (!l && !r && bow(p) < -0.06 && bow(q) > 0.06) only = ['hypy']; if (!only) continue;
    const c = L[i].concat(L[j].slice().reverse()), f = gfRound(c, only); if (!f || f[0].r > 0.05) continue;
    /* two parabolas, one up and one down, are left as they are */ if (only[0] === 'hypy') { const s = [p, q].map((z) => { const g = z.map((o) => [o[0], -o[1]]), k = gfFacts(g), h = Math.max(k.h, 1), y = gfTry(g, { y0: 0, y1: h }, 'quad')[0]; return y ? y.r * h : 1e9; }); if (Math.hypot(s[0], s[1]) / 1.414 < 1.15 * f[0].r * Math.max(w, gfBox(c)[3] - gfBox(c)[1]) / 2) continue; } c.turn = 1; return gfPairs(L.filter((z, k) => k !== i && k !== j).concat([c]));
  }
  return L;
}
function gfCorner(p) {
  if (p.length < 20) return null; const a = p[0], b = p[p.length - 1], c = Math.hypot(b[0] - a[0], b[1] - a[1]); if (c < 60) return null; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((p[i][0] - a[0]) * (b[1] - a[1]) - (p[i][1] - a[1]) * (b[0] - a[0])) / c; if (d > m) { m = d; k = i; } }
  if (m < 0.25 * c) return null; const u = p.slice(0, k + 1), v = p.slice(k), st = (q) => { const x = gfBox(q), w = x[2] - x[0], h = x[3] - x[1]; return Math.min(w, h) <= Math.max(7, 0.07 * Math.max(w, h)) && Math.max(w, h) > 40 ? (w > h ? 'h' : 'v') : ''; }; const s = st(u) + st(v); return s === 'hv' || s === 'vh' ? [u, v] : null;
}
/* one height for each place along: null when the line turns back over itself, as a circle does */
function gfSingle(p) {
  if (p.turn) return null; const b = gfBox(p), n = 90, w = (b[2] - b[0]) / n, B = Array.from({ length: n }, () => []); if (!(w > 0)) return null;
  for (const q of p) B[Math.min(n - 1, Math.floor((q[0] - b[0]) / w))].push(q); const out = []; let bad = 0;
  B.forEach((l) => { if (!l.length) return; let lo = 1e9, hi = -1e9, sx = 0, sy = 0; for (const q of l) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); sx += q[0]; sy += q[1]; } out.push([sx / l.length, sy / l.length]); l.s = l.slice().sort((u, v) => u[1] - v[1]); let g = 0; for (let i = 1; i < l.s.length; i++) g = Math.max(g, l.s[i][1] - l.s[i - 1][1]); if (g > 0.16 * (b[3] - b[1]) && g > 12) bad++; });
  return bad > 0.12 * n || out.length < 8 ? null : out;
}
/* the drawing in the numbers of its axes. e: { x, y } where the axes end */
function gfScale(R, e) {
  const a = R.ax, right = a.x1 - a.ox, left = a.ox - a.x0, up = a.oy - a.y0, down = a.y1 - a.oy, ux = e.x / Math.max(right, left), uy = e.y / Math.max(up, down), z = (v, m) => (Math.abs(v) < 0.08 * m ? 0 : Math.abs(v) > 0.93 * m ? Math.sign(v) * m : v);
  return { view: { x0: +z(-left * ux, e.x).toFixed(2), x1: +z(right * ux, e.x).toFixed(2), y0: +z(-down * uy, e.y).toFixed(2), y1: +z(up * uy, e.y).toFixed(2) }, P: R.curves.map(gfSingle).map((c) => c && c.map((q) => [+((q[0] - a.ox) * ux).toFixed(3), +((a.oy - q[1]) * uy).toFixed(3)])) };
}
function gfEnds(R) { const a = R.ax, two = Math.min(a.x1 - a.ox, a.ox - a.x0) > 0.2 * (a.x1 - a.x0) || Math.min(a.oy - a.y0, a.y1 - a.oy) > 0.2 * (a.y1 - a.y0); return two ? { x: 5, y: 5 } : { x: 10, y: 10 }; }

/* the writing beside the axes: small strokes near one another are one word. [{ a: 'x' | 'y', at: how far along from the crossing, as
   a part of the longer side, end: beside the end of the axis, s: strokes }]. Ticks and arrow heads touch the axis and are left out */
function gfWords(R) {
  const a = R.ax, aw = a.x1 - a.x0, ah = a.y1 - a.y0, B = R.small.map((p) => ({ s: [p], b: gfBox(p) })).filter(({ b }) => {
    const w = b[2] - b[0], h = b[3] - b[1], onX = b[1] <= a.oy + 2 && b[3] >= a.oy - 2 && b[0] > a.x0 - 14 && b[2] < a.x1 + 14, onY = b[0] <= a.ox + 2 && b[2] >= a.ox - 2 && b[1] > a.y0 - 14 && b[3] < a.y1 + 14; return !onX && !onY && Math.max(w, h) >= 4 && Math.max(w, h) < 0.4 * Math.max(aw, ah);
  });
  const hs = B.map((o) => o.b[3] - o.b[1]).sort((u, v) => u - v), H = hs.length ? Math.max(10, hs[Math.floor(hs.length * 0.6)]) : 0;
  for (let go = true; go;) { go = false; for (let i = 0; i < B.length && !go; i++) for (let j = i + 1; j < B.length; j++) { const p = B[i].b, q = B[j].b, gx = Math.max(p[0], q[0]) - Math.min(p[2], q[2]), gy = Math.max(p[1], q[1]) - Math.min(p[3], q[3]); if (gx < 0.55 * H && gy < 0.15 * H) { B[i] = { s: B[i].s.concat(B[j].s), b: [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])] }; B.splice(j, 1); go = true; break; } } }
  const mx = Math.max(a.x1 - a.ox, a.ox - a.x0), my = Math.max(a.oy - a.y0, a.y1 - a.oy), out = [];
  for (const o of B) {
    const cx = (o.b[0] + o.b[2]) / 2, cy = (o.b[1] + o.b[3]) / 2, dx = Math.abs(cy - a.oy), dy = Math.abs(cx - a.ox), fy = 0.28 * ah + 12, fx = 0.28 * aw + 12;
    const top = Math.hypot(Math.max(0, o.b[0] - a.ox, a.ox - o.b[2]), Math.max(0, o.b[1] - a.y0, a.y0 - o.b[3])) < 0.13 * ah + 14, right = Math.hypot(Math.max(0, o.b[0] - a.x1, a.x1 - o.b[2]), Math.max(0, o.b[1] - a.oy, a.oy - o.b[3])) < 0.13 * aw + 14;
    const X = { a: 'x', at: (cx - a.ox) / mx, end: right, s: o.s, b: o.b }, Y = { a: 'y', at: (a.oy - cy) / my, end: top, s: o.s, b: o.b };
    if (cy > a.oy && dx < fy && cx > a.ox - 6) out.push(X); else if (cx < a.ox && dy < fx && cy < a.oy + 6) out.push(Y); else if (cy > a.oy && dx < fy) out.push(X); else if (cx < a.ox && dy < fx) out.push(Y); else if (right) out.push(X); else if (top) out.push(Y);
  }
  return out.slice(0, 24);
}
/* what was read, in the order of the words: { e, n, l } with only what is certain. The numbers must fall on one scale from the
   crossing; one that does not (a misread 7) is left out when the others agree */
const gfNum = (t) => { const v = String(t).replace(/[−–]/g, '-').replace(/[๐-๙]/g, (c) => c.charCodeAt(0) - 0x0E50).replace(/,/g, '').trim(); return /^-?\d+(\.\d+)?$/.test(v) ? +v : /^-?\d+\/\d+$/.test(v) ? v.split('/')[0] / v.split('/')[1] : /^-?\d*(π|pi)(\/\d+)?$/.test(v) ? (parseFloat(v) || (v[0] === '-' ? -1 : 1)) * Math.PI / (+(v.split('/')[1] || 1)) : NaN; };
function gfAxes(words, said) {
  const out = { e: {}, n: {}, l: {}, bad: [] };
  for (const k of ['x', 'y']) {
    const N = [], W = words.map((w, i) => ({ w, t: String(said[i] || '').trim() })).filter((o) => o.w.a === k && o.t); for (const o of W) { const v = gfNum(o.t); if (isFinite(v)) N.push([o.w.at, v]); }
    let Q = N.filter((q) => q[1] && Math.abs(q[0]) > 0.06); const had = Q.length; const fit = (L) => { let a = 0, b = 0; for (const q of L) { a += q[0] * q[1]; b += q[0] * q[0]; } return a / b; }, off = (q, m) => Math.abs(q[1] / m - q[0]);
    if (Q.length) {
      let m = fit(Q); if (Q.length > 2 && Q.some((q) => off(q, m) > 0.08)) { const c = Q.map((q) => { const z = q[1] / q[0], L = Q.filter((u) => off(u, z) <= 0.08); return L; }).sort((u, v) => v.length - u.length)[0]; if (c.length >= 2 && c.length > Q.length / 2) { Q = c; m = fit(Q); } }
      if (m > 0 && isFinite(m) && Q.every((q) => off(q, m) <= 0.1)) { const z = +m.toPrecision(2); out.e[k] = Math.abs(z / m - 1) < 0.02 ? z : +m.toPrecision(3); } else if (had) out.bad.push(k);
    }
    /* the name stands at the end: v, t (s), เวลา (s) */
    const nm = W.filter((o) => !isFinite(gfNum(o.t))).sort((u, v) => (v.w.end - u.w.end) || Math.abs(v.w.at) - Math.abs(u.w.at))[0]; if (nm && (nm.w.end || Math.abs(nm.w.at) > 0.6)) { const t = nm.t.replace(/[<>$\\{}]/g, '').slice(0, 24), g = /^([A-Za-z])\s*(?:[([/]\s*([^)\]]{1,12})[)\]]?)?$/.exec(t); if (g && !/[ei]/.test(g[1])) { out.n[k] = g[1]; out.l[k] = g[2] ? g[1] + ' (' + g[2].trim() + ')' : ''; } else if (/[A-Za-z\u0E00-\u0E7F]/.test(t)) out.l[k] = t; }
  }
  return out;
}
/* each word in a square of its own with its number, so nothing else of the page is sent and none is lost or read twice */
async function gfSheet(words, pic) {
  const C = 5, w = 190, h = 130, c = document.createElement('canvas'), n = words.length; c.width = w * Math.min(C, n); c.height = h * Math.ceil(n / C); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.lineJoin = x.lineCap = 'round';
  words.forEach((o, i) => {
    const X = (i % C) * w, Y = Math.floor(i / C) * h, b = o.b, k = Math.min((w - 40) / Math.max(8, b[2] - b[0]), (h - 46) / Math.max(8, b[3] - b[1]), 5), dx = X + w / 2 - k * (b[0] + b[2]) / 2, dy = Y + h / 2 + 12 - k * (b[1] + b[3]) / 2; x.strokeStyle = '#C8CED8'; x.lineWidth = 1; x.strokeRect(X + 0.5, Y + 0.5, w - 1, h - 1); x.fillStyle = '#B42318'; x.font = 'bold 16px sans-serif'; x.fillText('#' + (i + 1), X + 6, Y + 18);
    if (o.s[0].src) { /* cut from the photo itself */ const r = [1, 1, 0, 0], W = pic.naturalWidth, H = pic.naturalHeight; for (const p of o.s) { r[0] = Math.min(r[0], p.src[0]); r[1] = Math.min(r[1], p.src[1]); r[2] = Math.max(r[2], p.src[2]); r[3] = Math.max(r[3], p.src[3]); } const e = 0.006, sx = Math.max(0, r[0] - e) * W, sy = Math.max(0, r[1] - e) * H, sw = Math.min(1, r[2] + e) * W - sx, sh = Math.min(1, r[3] + e) * H - sy, z = Math.min((w - 40) / sw, (h - 40) / sh); x.drawImage(pic, sx, sy, sw, sh, X + (w - sw * z) / 2, Y + 14 + (h - 14 - sh * z) / 2, sw * z, sh * z); return; }
    x.strokeStyle = '#14181F'; x.lineWidth = 4; for (const p of o.s) { x.beginPath(); p.forEach((q, j) => (j ? x.lineTo(q[0] * k + dx, q[1] * k + dy) : x.moveTo(q[0] * k + dx, q[1] * k + dy))); x.stroke(); }
  });
  return new Promise((r) => c.toBlob(r, 'image/png'));
}
async function gfHear(words, pic) {
  const blob = await gfSheet(words, pic), res = await AI.run('read', 'The picture is a sheet of ' + words.length + ' numbered squares. Each holds one piece of handwriting from beside an axis of a graph a teacher drew: a number, or the name of a quantity, perhaps with its unit in brackets, in Latin or Thai.\nReply with one line for each square and nothing else:\n#1 | what is written\nWrite numbers in digits (keep a minus sign and a decimal point), pi as π, and leave the part after | empty when it cannot be read. The squares marked ' + (words.map((w, i) => (w.a === 'x' ? '#' + (i + 1) : '')).filter(Boolean).join(' ') || 'none') + ' stand along the horizontal axis from the crossing outwards, the others along the vertical one.', { images: [blob], ink: true, maxTokens: 600 });
  const said = []; for (const l of String((res && res.text) || '').split('\n')) { const m = /^\s*#?\s*(\d+)\s*[|:]\s*(.*)$/.exec(l); if (m && +m[1] >= 1 && +m[1] <= words.length) said[+m[1] - 1] = m[2].replace(/\|/g, ' ').trim(); } return said;
}

/* ---------- a picture of a graph: a photo, a scan, a figure of a book. Everything here works on its points alone ---------- */
/* D: rgba, w by h, the longer side about GF_PX. Lines darker than the paper around them (lighter, on a dark board); light that falls
   unevenly and a pale grid are left out */
const GF_PX = 520;
function gfInk(D, w, h) {
  const n = w * h, G = new Uint8Array(n), c = 20, H = new Int32Array(256); let dark = 0, m = 0; for (let i = 0; i < n; i += 7) H[(D[i * 4] * 3 + D[i * 4 + 1] * 6 + D[i * 4 + 2]) / 10 | 0]++; for (let v = 0, a = 0; v < 256; v++) { a += H[v]; if (a * 7 >= n / 2) { m = v; break; } } dark = m < 105;
  for (let i = 0, j = 0; i < n; i++, j += 4) { const r = D[j], g = D[j + 1], b = D[j + 2]; G[i] = dark ? 255 - Math.max(r, g, b) : (Math.min(r, g, b) * 3 + r + g + b) / 6; }
  const X = Math.ceil(w / c), Y = Math.ceil(h / c), B = new Float32Array(X * Y); for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { H.fill(0); let k = 0; for (let v = y * c; v < Math.min(h, y * c + c); v++) for (let u = x * c; u < Math.min(w, x * c + c); u++) { H[G[v * w + u]]++; k++; } let a = 0, q = 0; for (let v = 255; v >= 0; v--) { a += H[v]; if (a >= k * 0.35) { q = v; break; } } B[y * X + x] = q; }
  const A = new Float32Array(X * Y); for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const l = []; for (let v = Math.max(0, y - 1); v <= Math.min(Y - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(X - 1, x + 1); u++) l.push(B[v * X + u]); l.sort((a, b) => a - b); A[y * X + x] = l[l.length >> 1]; }
  const E = new Uint8Array(n); H.fill(0); for (let y = 0; y < h; y++) { const fy = GF_S(y / c - 0.5, 0, Y - 1), y0 = fy | 0, y1 = Math.min(Y - 1, y0 + 1), ty = fy - y0; for (let x = 0; x < w; x++) { const fx = GF_S(x / c - 0.5, 0, X - 1), x0 = fx | 0, x1 = Math.min(X - 1, x0 + 1), tx = fx - x0, b = (A[y0 * X + x0] * (1 - tx) + A[y0 * X + x1] * tx) * (1 - ty) + (A[y1 * X + x0] * (1 - tx) + A[y1 * X + x1] * tx) * ty, e = GF_S(b - G[y * w + x], 0, 255) | 0; E[y * w + x] = e; H[e]++; } }
  let top = 0; for (let v = 255, a = 0; v > 0; v--) { a += H[v]; if (a > n * 0.004) { top = v; break; } } let mid = 0; for (let v = 0, a = 0; v < 256; v++) { a += H[v]; if (a > n * 0.75) { mid = v; break; } } const T = Math.max(14, 0.42 * top, 3.2 * mid); if (top < 24 || T > top) return null;
  const M = new Uint8Array(n); let k = 0; for (let i = 0; i < n; i++) if (E[i] >= T) { M[i] = 1; k++; } return { M, E, n: k, dark };
}
/* long straight lines near one direction (v: near upright). [{ s: slope, c: place at the origin, a, b: from, to, t: thickness, e: how dark }] */
function gfLines(I, w, h, v) {
  const M = I.M, L = v ? h : w, O = v ? w : h, P = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (M[y * w + x]) P.push(v ? y : x, v ? x : y); const pad = Math.ceil(L * 0.16) + 2, C = [], N = O + 2 * pad, A = new Int32Array(N), at = (l, o) => (l < 0 || o < 0 || l >= L || o >= O ? 0 : v ? l * w + o : o * w + l);
  for (let a = -8; a <= 8; a += 0.5) { const s = Math.tan(a * Math.PI / 180); A.fill(0); for (let i = 0; i < P.length; i += 2) A[Math.round(P[i + 1] - s * P[i]) + pad]++; for (let c = 1; c < N - 1; c++) if (A[c] > 0.24 * L && A[c] >= A[c - 1] && A[c] >= A[c + 1]) C.push({ s, c: c - pad, n: A[c] }); }
  C.sort((a, b) => b.n - a.n); const out = [];
  for (const q of C.slice(0, 160)) {
    if (out.some((o) => { const m = (o.a + o.b) / 2; return Math.abs(o.c + o.s * m - q.c - q.s * m) < Math.max(5, o.t); })) continue;
    /* the longest stretch, over small holes */ let a = -1, last = -99, b0 = 0, b1 = -1, on = 0; const hole = Math.max(6, L * 0.02); for (let l = 0; l < L; l++) { const o = Math.round(q.c + q.s * l); let z = 0; for (let d = -1; d <= 1 && !z; d++) z = o + d >= 0 && o + d < O && M[at(l, o + d)]; if (z) { if (l - last > hole) a = l; last = l; if (l - a > b1 - b0) { b0 = a; b1 = l; } } }
    if (b1 - b0 < 0.2 * L) continue;
    /* a hand does not draw it quite straight: followed both ways from the middle, near the line, over small holes */
    const tr = new Float32Array(L).fill(-1), lim = Math.max(5, L * 0.016), mid = (b0 + b1) >> 1; let t = 0, e = 0, k = 0; for (const g of [1, -1]) { let d = 0, last = mid; for (let l = mid; l >= 0 && l < L; l += g) {
      const c = q.c + q.s * l; let best = 99, z = 0, w = 0, m = 0; for (let o = Math.round(c + d) - 4; o <= Math.round(c + d) + 4; o++) { if (!M[at(l, o)] || o < 0 || o >= O) continue; let u = o, x = I.E[at(l, o)]; while (u - o < 14 && u + 1 < O && M[at(l, u + 1)]) { u++; x = Math.max(x, I.E[at(l, u)]); } const f = (o + u) / 2 - c, cost = Math.abs(f - d) + 0.2 * Math.abs(f); if (u - o < 12 && cost < best && Math.abs(f - d) < 3.5 && Math.abs(f) < lim) { best = cost; z = f; w = u - o + 1; m = x; } o = u; }
      if (best < 99) { d += (z - d) * 0.35; tr[l] = c + z; last = l; if (g > 0) b1 = l; else b0 = l; t += w; e += m; k++; } else if (Math.abs(l - last) > hole) break; } }
    if (b1 - b0 < 0.24 * L) continue;
    if (k < (b1 - b0) * 0.72 || t / k > 9) continue; let sx = 0, sy = 0, xx = 0, xy = 0, n = 0; for (let l = b0; l <= b1; l++) if (tr[l] >= 0) { sx += l; sy += tr[l]; n++; } sx /= n; sy /= n; for (let l = b0; l <= b1; l++) if (tr[l] >= 0) { xx += (l - sx) * (l - sx); xy += (l - sx) * (tr[l] - sy); } const s = xy / (xx || 1), o1 = { s, c: sy - s * sx, a: b0, b: b1, t: t / k, e: e / k, tr };
    if (out.some((o) => { const m = (Math.max(o.a, b0) + Math.min(o.b, b1)) / 2; return Math.abs(o.c + o.s * m - o1.c - s * m) < Math.max(5, o.t) && Math.abs(o.s - s) < 0.06; })) continue; out.push(o1); if (out.length > 40) break;
  }
  return out;
}
/* thin lines one point wide (Zhang and Suen), then the pieces between ends and crossings */
function gfThin(M, w, h) {
  let L = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (M[y * w + x]) L.push(y * w + x); else continue; for (let x = 0; x < w; x++) M[x] = M[(h - 1) * w + x] = 0; for (let y = 0; y < h; y++) M[y * w] = M[y * w + w - 1] = 0;
  const R = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1]; for (let go = true, it = 0; go && it < 14; it++) { go = false; for (let s = 0; s < 2; s++) { const del = []; for (const i of L) { let b = 0, a = 0, p = M[i + R[7]]; for (let k = 0; k < 8; k++) { const q = M[i + R[k]]; b += q; if (q && !p) a++; p = q; } if (b < 2 || b > 6 || a !== 1) continue; const N = M[i + R[0]], E = M[i + R[2]], S = M[i + R[4]], W = M[i + R[6]]; if (s ? (N && E && W) || (N && S && W) : (N && E && S) || (E && S && W)) continue; del.push(i); } if (del.length) { go = true; for (const i of del) M[i] = 0; L = L.filter((i) => M[i]); } } }
  return L;
}
function gfPieces(M, L, w) {
  const R = [-w, 1, w, -1, -w + 1, w + 1, w - 1, -w - 1], nb = (i) => R.map((d) => i + d).filter((j) => M[j]), deg = new Map(); for (const i of L) { let a = 0, p = M[i - w - 1]; for (const d of [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1]) { const q = M[i + d]; if (q && !p) a++; p = q; } deg.set(i, a); }
  const used = new Set(), out = [], walk = (i, j) => { const p = [i]; let a = i, b = j; for (;;) { p.push(b); used.add(b); if (deg.get(b) !== 2) break; const n = nb(b).filter((z) => z !== a && !used.has(z) && !(p.length > 2 && z === p[p.length - 3])); let z = n.find((q) => deg.get(q) !== 2); if (z === undefined) z = n[0]; if (z === undefined) break; a = b; b = z; } return p; };
  for (const i of L) if (deg.get(i) !== 2) { used.add(i); for (const j of nb(i)) if (!used.has(j) || (deg.get(j) !== 2 && j > i)) out.push(walk(i, j)); } for (const i of L) if (!used.has(i)) { used.add(i); const n = nb(i); const a = n.length ? walk(i, n[0]) : [i], r = n.find((z) => !used.has(z)); if (r !== undefined) { const b = walk(i, r); out.push(b.reverse().concat(a.slice(1))); } else out.push(a); }
  return out.map((p) => p.map((i) => [i % w, (i / w) | 0]));
}
/* pieces that go on in the same direction over a crossing, or over the gap an axis left, are one line */
function gfChain(S, reach) {
  const E = []; S.forEach((p, i) => { for (const e of [0, 1]) { const n = p.length, a = e ? p[n - 1] : p[0], k = Math.min(n - 1, 12), b = e ? p[n - 1 - k] : p[k], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; E.push({ i, e, a, k: n, d: [(a[0] - b[0]) / d, (a[1] - b[1]) / d] }); } });
  const C = []; for (let x = 0; x < E.length; x++) for (let y = x + 1; y < E.length; y++) { const p = E[x], q = E[y], dx = q.a[0] - p.a[0], dy = q.a[1] - p.a[1], d = Math.hypot(dx, dy); if (d > reach || (p.i === q.i && S[p.i].length < 40)) continue; if (d > Math.min(p.k, q.k) * 1.6 + 6) continue; const t = -(p.d[0] * q.d[0] + p.d[1] * q.d[1]); if (t < 0.72) continue; const l = d < 5 ? 1 : (p.d[0] * dx + p.d[1] * dy) / d, m = d < 5 ? 1 : -(q.d[0] * dx + q.d[1] * dy) / d; if (l < 0.78 || m < 0.78) continue; C.push([d / reach + (1 - t) * 4 + (2 - l - m) * 2, x, y]); }
  C.sort((a, b) => a[0] - b[0]); const to = {}; for (const [, x, y] of C) if (to[x] === undefined && to[y] === undefined) { to[x] = y; to[y] = x; }
  const done = new Set(), out = []; const run = (i, e) => { let p = []; for (;;) { if (done.has(i)) break; done.add(i); p = p.concat(e ? S[i].slice().reverse() : S[i]); const x = i * 2 + (e ? 0 : 1), y = to[x]; if (y === undefined) break; i = E[y].i; e = E[y].e; } return p; };
  S.forEach((p, i) => { if (!done.has(i) && (to[i * 2] === undefined || to[i * 2 + 1] === undefined)) out.push(run(i, to[i * 2] === undefined ? 0 : 1)); }); S.forEach((p, i) => { if (!done.has(i)) out.push(run(i, 0)); }); return out;
}
/* the picture as gfRead gives a drawing: axes and curves, upright whatever the tilt of the camera. good: very likely a graph */
function gfPhoto(D, w, h) {
  const I = gfInk(D, w, h); if (!I || I.n > 0.24 * w * h) return null; const hz = gfLines(I, w, h, false), vt = gfLines(I, w, h, true); if (!hz.length || !vt.length || hz.length + vt.length > 60) return null;
  /* many lines the same way are a ruled grid: an axis is drawn stronger than those */
  const strong = (L) => L.filter((o) => { const z = L.filter((q) => Math.abs(q.s - o.s) < 0.04 && q.b - q.a > 0.55 * (o.b - o.a)).map((q) => q.e * q.t).sort((a, b) => a - b); return z.length < 5 || o.e * o.t > 1.3 * z[z.length >> 1]; }), hs = strong(hz), vs = strong(vt); let best = null;
  for (const a of hs) for (const b of vs) {
    if (Math.abs(a.s + b.s) > 0.12) continue; const y = (a.c + a.s * b.c) / (1 - a.s * b.s), x = b.c + b.s * y, gx = Math.max(0, a.a - x, x - a.b), gy = Math.max(0, b.a - y, y - b.b), la = a.b - a.a, lb = b.b - b.a; if (gx > 0.1 * la + 5 || gy > 0.1 * lb + 5 || Math.min(la, lb) < 60) continue;
    const s = la / w + lb / h + 0.35 * (a.e * a.t + b.e * b.t) / 600 + 0.1 * (y / h) - 0.1 * (x / w); if (!best || s > best.s) best = { s, a, b, x, y };
  }
  if (!best) return null; const { a, b, x: ox, y: oy } = best, M = I.M;
  for (const [o, v] of hz.map((o) => [o, 0]).concat(vt.map((o) => [o, 1]))) { const r = Math.round(o.t / 2 + 1), axis = o === a || o === b; if (!axis && (Math.abs(o.s - (v ? b : a).s) > 0.05 || o.b - o.a < 0.6 * (v ? b.b - b.a : a.b - a.a))) continue; /* a frame, a grid */ for (let l = Math.max(0, o.a - 3); l <= Math.min((v ? h : w) - 1, o.b + 3); l++) { const f = l >= o.a && l <= o.b && o.tr[l] >= 0 ? o.tr[l] : o.c + o.s * l, c = Math.round(f); for (let d = -r; d <= r; d++) { const z = c + d; if (z >= 0 && z < (v ? w : h)) M[v ? l * w + z : z * w + l] = 0; } } }
  /* upright: along the two axes themselves */
  const det = 1 - a.s * b.s, up = (q) => { const x = q[0] - ox, y = q[1] - oy, u = (x - b.s * y) / det, v = (y - a.s * x) / det; return [ox + u, oy + v]; }, ax = { x0: Math.min(a.a, ox), x1: Math.max(a.b, ox), y0: Math.min(b.a, oy), y1: Math.max(b.b, oy), ox, oy, found: true }, aw = ax.x1 - ax.x0, ah = ax.y1 - ax.y0;
  /* what is left, blob by blob: for the writing beside the axes */
  const seen = new Uint8Array(w * h), blobs = []; for (let i = 0; i < w * h; i++) if (M[i] && !seen[i]) { const q = [i]; seen[i] = 1; let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let k = 0; k < q.length; k++) { const j = q[k], x = j % w, y = (j / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) { const z = v * w + u; if (M[z] && !seen[z]) { seen[z] = 1; q.push(z); } } } if (q.length < 5) { for (const j of q) M[j] = 0; continue; } blobs.push({ n: q.length, b: [x0, y0, x1, y1] }); }
  const L = gfThin(M, w, h); if (L.length > 9000) return null; const S = gfPieces(M, L, w).filter((p) => p.length > 4), chains = gfChain(S, Math.max(12, 0.05 * Math.min(w, h), (a.t + b.t) * 1.5)); let odd = 0;
  const big = chains.map((p) => p.map(up)).filter((p) => { const c = gfBox(p), W = c[2] - c[0], H = c[3] - c[1], mx = (c[0] + c[2]) / 2, my = (c[1] + c[3]) / 2; if (W < 0.16 * aw || Math.hypot(W, H) < 0.24 * Math.min(aw, ah)) { if (H > 0.24 * ah) odd++; return false; } if (H < 0.03 * ah + 2 || mx < ax.x0 - 0.04 * aw || mx > ax.x1 + 0.06 * aw || my < ax.y0 - 0.06 * ah || my > ax.y1 + 0.06 * ah) { odd++; return false; } return true; }).map((p) => (gfShutLine(p) || p[0][0] <= p[p.length - 1][0] ? p : p.slice().reverse())).sort((p, q) => gfBox(p)[0] - gfBox(q)[0]);
  const curves = gfJoin(big, aw); if (!curves.length) return null; const R = { ax, curves: curves.slice(0, 3), small: blobs.filter((o) => Math.max(o.b[2] - o.b[0], o.b[3] - o.b[1]) < 0.2 * Math.max(aw, ah)).map((o) => { const p = [up([o.b[0], o.b[1]]), up([o.b[2], o.b[3]])]; p.src = [o.b[0] / w, o.b[1] / h, (o.b[2] + 1) / w, (o.b[3] + 1) / h]; return p; }), all: curves.length, odd, lines: hz.length + vt.length };
  R.good = gfPicGood(R, w, h); return R;
}
/* very likely a graph: long axes, one to three curves that a known function fits closely, little else that is long */
function gfPicGood(R, w, h) {
  const a = R.ax, aw = a.x1 - a.x0, ah = a.y1 - a.y0; R.why = ''; if (aw < 0.4 * w || ah < 0.4 * h) { R.why = 'short'; return false; } if (R.all > 3 || R.odd > 2) { R.why = 'odd'; return false; } if (R.small.length > 70) { R.why = 'words'; return false; }
  const s = gfScale(R, { x: 1, y: 1 }); let ok = 0;
  for (let i = 0; i < R.curves.length; i++) {
    const c = R.curves[i], P = s.P[i], b = gfBox(c); if (!P) { const L = gfRound(c); if (!L || L[0].r > 0.03) { R.why = 'turn'; return false; } ok++; continue; } if (b[2] - b[0] < 0.3 * aw) { R.why = 'narrow'; return false; }
    const o = gfTry(P, s.view)[0]; if (!o || o.r > 0.035) { R.why = 'fit'; return false; }
    /* a straight line from the end of one axis to the end of the other is a triangle */ const e = (p) => Math.min(Math.hypot((p[0] - a.x1) / aw, (p[1] - a.oy) / ah), Math.hypot((p[0] - a.x0) / aw, (p[1] - a.oy) / ah), Math.hypot((p[0] - a.ox) / aw, (p[1] - a.y0) / ah), Math.hypot((p[0] - a.ox) / aw, (p[1] - a.y1) / ah)) < 0.06; if (o.id === 'line' && e(c[0]) && e(c[c.length - 1])) { R.why = 'triangle'; return false; } ok++;
  }
  return ok > 0;
}

/* ---------- on the page ---------- */
const GF = { el: null, id: '', all: false, ax: false, box: null, w: null, busy: 0, dx: 0, pic: null, pics: null };
/* new ends of the axes: a circle stays one, so its other axis follows, unless both ends are given */
function gfEven(gf, e) { const o = Object.assign({}, gf.e, e), r = (v) => +v.toPrecision(3); if (gf.q && gf.k.includes('circle')) { if (!e.y) o.y = r(o.x * gf.q); else if (!e.x) o.x = r(o.y / gf.q); } return o; }
const gfNice = (v) => { const p = Math.pow(10, Math.floor(Math.log10(Math.abs(v) || 1))), f = Math.abs(v) / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
/* the reach of a slider: the page of the graph for places, three times the number for the rest */
function gfReach(kd, v, w) {
  const X = w.x1 - w.x0, Y = Math.max(Math.abs(w.y0), Math.abs(w.y1)); let a, b;
  if (kd === 'x') { a = w.x0; b = w.x1; } else if (kd === 'y') { b = Math.max(Y, Math.abs(v)); a = -b; } else if (kd === 'w') { a = 0; b = Math.max(X / 2, v); } else if (kd === 'p') { a = -3.14; b = 3.14; } else { b = gfNice(Math.max(Math.abs(v) * 2, kd === 'm' ? Y / X : 0.1)); a = -b; }
  a = Math.min(a, v); b = Math.max(b, v); const step = kd === 'p' ? 0.01 : niceStep(b - a, 100); return { min: kd === 'w' ? step : +(Math.floor(a / step + 1e-6) * step).toFixed(6), max: +(Math.ceil(b / step - 1e-6) * step).toFixed(6), step };
}
/* what is kept with the box: the points as parts of the axes, so new ends of the axes only stretch them */
function gfKeep(R) {
  const o = gfScale(R, { x: 1, y: 1 }), a = R.ax, mx = Math.max(a.x1 - a.ox, a.ox - a.x0), my = Math.max(a.oy - a.y0, a.y1 - a.oy), q = my / mx, e = gfEnds(R), c = [], m = []; let ring = false;
  const some = (P, most) => { const n = Math.min(most, P.length); return Array.from({ length: n }, (_, i) => P[Math.round(i * (P.length - 1) / (n - 1))]); };
  o.P.forEach((P, i) => {
    if (P) { c.push(some(P, 60)); m.push(0); return; } const L = gfRound(R.curves[i], R.curves[i].turn ? GF_TURN.map((k) => k.id) : null); if (!L) return; if (L[0].id === 'circle') ring = true;
    c.push(some(R.curves[i], 80).map((z) => [+((z[0] - a.ox) / mx).toFixed(4), +((a.oy - z[1]) / my).toFixed(4)])); m.push(1);
  });
  /* a ring seen as a circle is one: a step up is as long as a step along */
  if (ring && Math.abs(q - 1) > 0.03) { if (q < 1) e.y = +(e.x * q).toFixed(q > 0.2 ? 1 : 2); else e.x = +(e.y / q).toFixed(q < 5 ? 1 : 2); } const gf = { c, v: o.view, e, n: ['x', 'y'], k: [] }; if (m.some(Boolean)) { gf.m = m; gf.q = +q.toFixed(4); } return gf;
}
/* units of a curve that turns back for one step on the page */
const gfUnit = (gf) => ({ x: gf.e.x, y: gf.e.y / (gf.q || 1) });
const gfFit = (gf, i, v, only) => { const P = gf.c[i].map((q) => [q[0] * gf.e.x, q[1] * gf.e.y]); return gf.m && gf.m[i] ? gfTurn(P, gfUnit(gf), only) : gfTry(P, v, only); };
function gfWork(gf) { const v = { x0: gf.v.x0 * gf.e.x, x1: gf.v.x1 * gf.e.x, y0: gf.v.y0 * gf.e.y, y1: gf.v.y1 * gf.e.y }; return { v, L: gf.c.map((P, i) => gfFit(gf, i, v)) }; }
/* a graph with a ring looks like the drawing: the shorter side of the plot (528 by 300) reaches further, on the sides the drawing has */
function gfWide(gf, v) {
  if (!gf.m || !gf.m.some(Boolean)) return v; const w = Object.assign({}, v), X = v.x1 - v.x0, Y = v.y1 - v.y0, r = 1.76 * (gf.q || 1) * gf.e.x / gf.e.y, more = (a, b, d) => (v[a] >= 0 ? [0, d] : v[b] <= 0 ? [d, 0] : [d / 2, d / 2]);
  if (X / Y < r) { const d = more('x0', 'x1', Y * r - X); w.x0 -= d[0]; w.x1 += d[1]; } else { const d = more('y0', 'y1', X / r - Y); w.y0 -= d[0]; w.y1 += d[1]; } return w;
}
/* the graph box of the app: gf.k names a function for each curve, where the person chose one */
function gfGraph(gf) {
  const W = gfWork(gf), V = gfWide(gf, W.v), xv = gf.n[0], many = gf.c.length > 1, g = { type: 'graph', xvar: xv, exprs: [], params: {}, order: [], xl: (gf.l && gf.l[0]) || xv, yl: (gf.l && gf.l[1]) || gf.n[1], x0: +V.x0.toFixed(3), x1: +V.x1.toFixed(3), y0: +V.y0.toFixed(3), y1: +V.y1.toFixed(3) }, names = [], cc = []; let plain = true;
  W.L.forEach((L, i) => {
    const o = (gf.k[i] && (L.find((x) => x.id === gf.k[i]) || gfFit(gf, i, W.v, gf.k[i])[0])) || L[0]; if (!o || g.exprs.length > (gf.m && gf.m[i] ? 2 : 3)) return; /* the sheet of the graph holds four lines */ const k = gfKind(o.id); names.push(k); gf.k[i] = o.id;
    const nm = k.nm.map((n) => { let r = n + (many ? i + 1 : ''); while (r === xv || r === gf.n[1] || g.params[r]) r += '0'; return r; }); if (nm.join() !== k.nm.join()) plain = false;
    nm.forEach((n, j) => { g.params[n] = Object.assign({ label: k.lb[j] === n ? n : n + ' ' + k.lb[j], v: o.p[j] }, gfReach(k.kd[j], o.p[j], W.v)); g.order.push(n); }); GF.dx = +(((V.x1 - V.x0) / 260) * 1.001).toFixed(4); for (const z of [].concat(k.ex(nm, xv))) { g.exprs.push(z); cc.push(i); }
  });
  if (cc.some((z, i) => z !== i)) g.cc = cc; /* one colour for the two halves */ const turned = names[0] && names[0].F;
  g.title = !many && names[0] ? names[0].th + (names[0].tx && plain ? '  ' + (turned ? names[0].tx.replace(/[xy]/g, (z) => gf.n[z === 'x' ? 0 : 1]) : gf.n[1] + ' = ' + names[0].tx.replace(/x/g, xv).replace(/ˣ/g, xv === 'x' ? 'ˣ' : xv === 't' ? 'ᵗ' : 'ˣ')) : '') : 'กราฟจากเส้นที่วาด'; g.gf = gf; return { g, L: W.L };
}
/* is there a graph among what is selected: two axes that are real lines, and a curve. For the button in front */
function gfSeen(refs) {
  if (refs.length < 2 || refs.length > 80) return false; const R = gfRead(refs.map(findStroke).filter(Boolean).map((s) => strokePts(s.p))); return !!R && R.ax.found && R.ax.x1 - R.ax.x0 >= 90 && R.ax.y1 - R.ax.y0 >= 70 && R.curves.some((c) => gfSingle(c) || gfRound(c));
}
/* a picture of the page read as a graph, once for each picture; null when none is found or it may not be looked into */
function gfPicEl(it) { return [underImgEl(it), itemsEl.querySelector('[data-id="' + it.id + '"] img')].find((e) => e && e.complete && e.naturalWidth); }
function gfPicRead(it) {
  const im = it && gfPicEl(it); if (!im) return null; const key = it.id + '|' + im.src, M = GF.pics || (GF.pics = new Map()); if (M.has(key)) return M.get(key); let R = null; const k = Math.min(1, GF_PX / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
  if (w > 80 && h > 80) try { /* halved step by step, or thin lines are lost */ let c = im, cw = im.naturalWidth, ch = im.naturalHeight; const cut = (W, H) => { const n = document.createElement('canvas'); n.width = W; n.height = H; const x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(c, 0, 0, W, H); if (c !== im) c.width = c.height = 0; c = n; cw = W; ch = H; return x; }; while (cw > w * 2) cut(Math.max(w, Math.ceil(cw / 2)), Math.max(h, Math.ceil(ch / 2))); const x = cut(w, h), D = x.getImageData(0, 0, w, h).data; c.width = c.height = 0; R = gfPhoto(D, w, h); } catch (e) { R = null; }
  M.set(key, R); if (M.size > 8) M.delete(M.keys().next().value); return R;
}
/* for the button in front: looked at once, when no hand is on the screen and the picture has come */
async function gfPicSeen(sel) {
  const id = sel.items[0]; for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 260)); if (S.sel !== sel) return false; if (P.size || (typeof flowMoving === 'function' && flowMoving())) continue; const it = findItem(id); if (!it) return false; if (!gfPicEl(it)) continue; const R = gfPicRead(it); return !!R && R.good; } return false;
}
async function gfFromSel() {
  if (!S.sel) return; const refs = S.sel.strokes.slice(), pic = !refs.length && S.sel.items.length === 1 ? findItem(S.sel.items[0]) : null; if (!refs.length && !(pic && pic.type === 'img')) return; const box = S.sel.box.slice(), R = pic ? gfPicRead(pic) : gfRead(refs.map(findStroke).filter(Boolean).map((s) => strokePts(s.p)));
  if (!R && pic) { toast('ยังไม่เห็นแกนและเส้นกราฟในภาพนี้ ลองตัดภาพให้เหลือเฉพาะกราฟ', 3600); return; }
  if (!R) { toast('ยังไม่เห็นเส้นกราฟ วงให้ครบทั้งแกนและเส้น', 3200); return; }
  const gf = gfKeep(R); if (!gf.c.length) { toast('เส้นนี้ยังไม่ใกล้เส้นโค้งที่รู้จัก ลองวาดใหม่ให้เรียบขึ้น', 3600); return; }
  try { await loadLib('math'); } catch (e) { toast('เปิดเครื่องคำนวณไม่ได้ ลองอีกครั้งเมื่อมีอินเทอร์เน็ต', 3200); return; }
  const m = gfGraph(gf); if (!m.g.exprs.length) { toast('ยังหาฟังก์ชันที่ใกล้เส้นนี้ไม่ได้ ลองวาดให้ยาวขึ้น', 3200); return; }
  const had = new Set((S.page.items || []).map((x) => x.id)); clearSel(); gfPut(m.g, box); const it = (S.page.items || []).find((x) => !had.has(x.id)); if (!it) return;
  if (R.ax.found) $('#toast').hidden = true; else toast(R.ax.mid ? 'ไม่เห็นแกน จึงให้กลางรูปเป็นจุดตัดของแกน' : 'ไม่เห็นแกน จึงใช้ขอบของเส้นเป็นแกน', 3200); GF.all = GF.ax = false; GF.box = box; GF.busy = 0; GF.w = R.ax.found ? gfWords(R) : null; GF.pic = pic && GF.w.length ? gfPicEl(pic) : null; gfPanel(it.id, m.L);
}
/* beside the drawing, to be compared with it, smaller when the room asks for it; under it only when there is none. Then on the screen */
function gfPut(g, box) {
  let at = null, w = 560; const tall = (x) => Math.round(x * 0.62 + 60 + 34 * g.order.length); for (const x of [560, 500, 440, 390]) { const h = tall(x), r = placeNear(box, x, h, { side: true }); if (r && (r[0] >= box[2] - 4 || r[0] + x <= box[0] + 4)) { at = r; w = x; break; } }
  if (!at) at = placeNear(box, w, tall(w), {}) || freeSpot(w, tall(w), [box[0], box[3] + 8], true) || [clamp(box[0], PAGE_M, W - w - PAGE_M), Math.min(box[3] + 16, H - tall(w))];
  addItem(Object.assign({ x: Math.round(at[0]), y: Math.round(at[1]), w }, g));
  const k = S.base * S.zoom, vh = vp.clientHeight, top = S.ty + at[1] * k, end = top + tall(w) * k, low = 28 + 50 * g.exprs.length; const go = top < 80 ? 80 - top : end > vh - low ? -Math.min(end - vh + low, top - 80) : 0; if (go) { S.ty += go; clampT(); applyT(); }
}
/* which function, where the axes end and what they are called. Beside the graph; gone at the next touch of the page */
function gfPanel(id, L) {
  gfShut(); const it = findItem(id); if (!it || !it.gf) return; if (!$('#gfCss')) { const s = document.createElement('style'); s.id = 'gfCss'; s.textContent = '#gfPanel{position:fixed;z-index:18;box-sizing:border-box;max-width:min(780px,calc(100 * var(--vw, 1vw) - 24px));padding:8px 10px;border-radius:16px;background:var(--surface);color:var(--fg);border:1px solid var(--line);box-shadow:var(--shadow);display:flex;flex-direction:column;gap:6px}#gfPanel .gfc,#gfPanel .gfa{display:flex;flex-wrap:wrap;align-items:center;gap:6px}#gfPanel b{font-size:15px;white-space:nowrap;margin:0 4px}#gfPanel .chip,#gfPanel .btn{min-height:44px;font-size:15px;white-space:nowrap}#gfPanel .gfa{gap:8px;font-size:15px}#gfPanel .gfa span{white-space:nowrap}#gfPanel .gfa i{font-style:normal;display:flex;align-items:center;gap:8px;margin-right:10px}#gfPanel input{box-sizing:border-box;width:58px;min-height:44px;font-size:16px;text-align:center}'; document.head.appendChild(s); }
  GF.id = id; L = L || gfWork(it.gf).L; const d = GF.el = document.createElement('div'); d.id = 'gfPanel'; d.className = 'no-ink'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'แบบของเส้นกราฟ');
  const again = (ch, hid) => { const now = findItem(id); if (!now) { gfShut(); return; } const gf = Object.assign(clone(now.gf), ch); if (gf.q && Math.abs(gf.e.x * gf.q / gf.e.y - 1) > 0.06) gf.k = gf.k.map((z) => (z === 'circle' ? '' : z)); const m = gfGraph(gf), items = clone(S.page.items || []), i = items.findIndex((x) => x.id === id), was = clone(S.page.items || []); if (i < 0 || !m.g.exprs.length) return; items[i] = Object.assign({}, items[i], m.g); setItems(items, was); if (!hid) gfPanel(id, m.L); };
  L.forEach((l, c) => {
    const h = document.createElement('b'), box = document.createElement('div'); h.textContent = L.length > 1 ? 'เส้นที่ ' + (c + 1) : 'เส้นนี้คือ'; box.className = 'gfc'; box.append(h); d.append(box);
    const turned = !!(it.gf.m && it.gf.m[c]), near = l.filter((x, i) => !i || !turned || x.r < 0.12).map((x) => x.id), ids = GF.all ? near.concat((turned ? GF_TURN : GF_KIND).map((k) => k.id).filter((x) => !near.includes(x) && !(gfKind(x).pos && it.gf.c[c][0][0] < 0))) : near.slice(0, L.length > 1 ? 2 : 3); if (!ids.includes(it.gf.k[c])) ids.push(it.gf.k[c]);
    for (const k of ids) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.k = k; b.textContent = gfKind(k).th; b.setAttribute('aria-pressed', k === it.gf.k[c] ? 'true' : 'false'); b.onclick = () => { const ks = it.gf.k.slice(); ks[c] = k; again({ k: ks }); }; box.append(b); }
  });
  if (!GF.all) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.id = 'gfMore'; b.textContent = 'แบบอื่น'; b.onclick = () => { GF.all = true; gfPanel(id, L); }; d.lastElementChild.append(b); }
  const ax = document.createElement('button'), ok = document.createElement('button'), rows = document.createElement('div'); ax.type = ok.type = 'button'; ax.className = 'chip'; ax.id = 'gfAx'; ax.textContent = 'แกน'; ax.setAttribute('aria-expanded', GF.ax ? 'true' : 'false'); ax.title = 'ชื่อแกน และค่าที่ปลายแกน'; ax.onclick = () => { GF.ax = !GF.ax; gfPanel(id, L); }; ok.className = 'btn solid'; ok.id = 'gfOk'; ok.textContent = 'เสร็จ'; ok.onclick = gfShut; if (GF.w && GF.w.length && AI.ready('read') && (AI.limits('read') || {}).images !== 0) {
    const rd = document.createElement('button'); rd.type = 'button'; rd.className = 'chip'; rd.id = 'gfRd'; rd.textContent = GF.busy ? 'กำลังอ่าน' : 'อ่านตัวเลขบนแกน'; rd.disabled = !!GF.busy; rd.title = 'ให้ AI อ่านตัวเลขและชื่อที่เขียนข้างแกน'; d.lastElementChild.append(rd);
    rd.onclick = async () => {
      const w = GF.w, me = (GF.busy = Date.now()); gfPanel(id, L); let said = null, er = null; try { said = await gfHear(w, GF.pic); } catch (e) { er = e; } if (GF.busy !== me) return; GF.busy = 0; const now = findItem(id), open = !!GF.el && GF.id === id;
      if (er || !now || !now.gf) { if (er && er.code !== 'cancelled') toast(aiErr(er), 3600); if (open) gfPanel(id, L); return; }
      const g = gfAxes(w, said), any = ['x', 'y'].some((k) => g.e[k] || g.n[k] || g.l[k]); if (!any) { toast(g.bad.length ? 'ตัวเลขบนแกนเว้นระยะไม่เท่ากัน ใส่ค่าที่ปลายแกนเองได้ที่ แกน' : 'ยังอ่านตัวเลขบนแกนไม่ออก ใส่เองได้ที่ แกน', 4200); if (open) gfPanel(id, L); return; }
      GF.w = null; const n = now.gf.n.slice(), l = (now.gf.l || ['', '']).slice(); ['x', 'y'].forEach((k, i) => { if (g.n[k] && g.n[k] !== n[1 - i]) n[i] = g.n[k]; if (g.l[k]) l[i] = g.l[k]; }); again({ e: gfEven(now.gf, g.e), n, l }, !open);
      if (g.bad.length) toast('ตัวเลขของแกนหนึ่งเว้นระยะไม่เท่ากัน จึงคงค่าเดิมไว้', 3200); /* the rest is seen on the graph */
    };
  }
  d.lastElementChild.append(ax, ok); rows.className = 'gfa'; rows.hidden = !GF.ax; if (GF.ax) d.append(rows);
  [['แกนนอน', 'x', 0, 'ชื่อแกนนอน', 'ค่าที่ปลายแกนนอน'], ['แกนตั้ง', 'y', 1, 'ชื่อแกนตั้ง', 'ค่าที่ปลายแกนตั้ง']].forEach(([w, k, i, an, ae]) => {
    const r = document.createElement('i'), a = document.createElement('span'), n = document.createElement('input'), u = document.createElement('span'), e = document.createElement('input'); a.textContent = w; u.textContent = 'ปลายแกนคือ'; n.value = it.gf.n[i]; n.maxLength = 2; n.id = 'gfN' + k; n.autocapitalize = 'off'; n.setAttribute('aria-label', an); e.value = String(it.gf.e[k]); e.inputMode = 'decimal'; e.id = 'gfE' + k; e.setAttribute('aria-label', ae);
    n.onchange = () => { const v = n.value.trim(); if (!/^[A-Za-z]\d?$/.test(v) || /^[ei]$/.test(v) || v === it.gf.n[1 - i]) { n.value = it.gf.n[i]; return; } const nm = it.gf.n.slice(), l = (it.gf.l || ['', '']).slice(); nm[i] = v; l[i] = ''; again({ n: nm, l }); };
    e.onchange = () => { const v = parseFloat(e.value); if (!(v > 0.001 && v < 1e4)) { e.value = String(it.gf.e[k]); return; } again({ e: gfEven(it.gf, { [k]: v }) }); }; r.append(a, n, u, e); rows.append(r);
  });
  document.body.appendChild(d); gfAt(); GF.off = (e) => { if (GF.el && !GF.el.contains(e.target)) gfShut(); else gfIdle(); }; window.addEventListener('pointerdown', GF.off, true); gfIdle();
}
/* under the graph, or where there is room: over neither the graph nor the drawing it came from, as the two are compared */
function gfAt() {
  const d = GF.el, e = itemsEl.querySelector('[data-id="' + GF.id + '"]'); if (!d || !e) return; const r = e.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, vw = innerWidth, vh = innerHeight; let best = null; const v = vp.getBoundingClientRect(), k = S.base * S.zoom, no = [r], q = GF.box; if (q) no.push({ left: v.left + S.tx + q[0] * k, top: v.top + S.ty + q[1] * k, right: v.left + S.tx + q[2] * k, bottom: v.top + S.ty + q[3] * k });
  const bot = Math.max(...no.map((z) => z.bottom)), top = Math.min(...no.map((z) => z.top)), mid = (r.left + r.right) / 2 - w / 2;
  for (const [x, y] of [[mid, r.bottom + 8], [mid, bot + 8], [mid, top - h - 8], [r.right + 10, r.top], [r.left - w - 10, r.top], [mid, vh - h - 10]]) { const X = GF_S(x, 12, vw - w - 12), Y = GF_S(y, 12, vh - h - 10); let o = Y < v.top ? 12000 : 0; /* the bars stay in reach */ no.forEach((z, i) => { o += (i ? 0.7 : 1) * Math.max(0, Math.min(X + w, z.right) - Math.max(X, z.left)) * Math.max(0, Math.min(Y + h, z.bottom) - Math.max(Y, z.top)); }); if (!best || o < best[0] - 200) best = [o, X, Y]; }
  d.style.left = Math.round(best[1]) + 'px'; d.style.top = Math.round(best[2]) + 'px';
}
/* it is in the way of nobody: gone as soon as anything else is touched, the sliders too, or when it is left alone for a while.
   The button on the graph brings it back */
function gfIdle() { clearTimeout(GF.tm); GF.tm = setTimeout(() => { if (GF.busy || (GF.el && GF.el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) gfIdle(); else gfShut(); }, GF.ms || 9000); }
function gfShut() { clearTimeout(GF.tm); if (GF.off) window.removeEventListener('pointerdown', GF.off, true); GF.off = null; if (GF.el) GF.el.remove(); GF.el = null; }
function gfOpen(id) { GF.all = GF.ax = false; GF.box = GF.w = GF.pic = null; gfPanel(id); }

