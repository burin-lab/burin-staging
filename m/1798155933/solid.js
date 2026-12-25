/* BURIN part: solid (loaded when first used) */
/* ---------- solids (task 9.1): the geometry, by itself. No page, no canvas: it also runs in Node (tests/t_solidgeo.js).

   The world is that of a mathematics book: x comes towards the reader, y goes to the right, z goes up; lengths are in the unit of the
   box. A figure is { v: 1, unit, parts: [...], ax, cut, net, marks, view, cw (how wide the box is in units), as (its height by its
   width), ink, mark (drawn with the pen tool) }; a part is { id, k, at, rot, c, op, + its sizes }:
     at   the middle of the part (half way up), rot degrees round x, then y, then z
     box  l (along y) w (along x) h        cyl  r h            cone r h r2 (r2 > 0: its top is cut off)
     sph  r                                 pyr  n a h          prism n a h, or p (its outline, [[x, y], ...]) and h
     tube r ri h
   Another kind of part is one more entry in SGK: its mesh, its ray and its formulas; all else here works from those three.

   sgBody(part) gives what is needed again and again: world points, edges, corners, the box round it and ray(o, d), the stretches of a
   line that run inside the part. Picking, the lines that are hidden, standing on another part and cutting all ask that ray ---------- */
const SG_UNITS = ['cm', 'm', 'mm', 'นิ้ว', 'หน่วย'], SG_MAX = 40, SG_PTS = 40, SG_BIG = 2000, SG_TAU = 2 * Math.PI;
const sgAdd = (a, b, k) => { k = k == null ? 1 : k; return [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]]; }, sgSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], sgMul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const sgDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sgCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sgLen = (a) => Math.hypot(a[0], a[1], a[2]), sgUnit = (a) => { const l = sgLen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const sgDist = (a, b) => sgLen(sgSub(a, b)), sgMid = (a, b) => sgMul(sgAdd(a, b), 0.5), sgClamp = (v, a, b) => Math.min(b, Math.max(a, v));
/* the angle a b c at b, in degrees */
function sgAngle(a, b, c) { const u = sgSub(a, b), v = sgSub(c, b), l = sgLen(u) * sgLen(v); return l ? Math.atan2(sgLen(sgCross(u, v)), sgDot(u, v)) * 180 / Math.PI : 0; }

/* ---------- turning ---------- */
function sgRot(rot) {
  const [a, b, c] = (rot || [0, 0, 0]).map((v) => (v || 0) * Math.PI / 180), z = (v) => (Math.abs(v) < 1e-15 ? 0 : v), S = [z(Math.sin(a)), z(Math.sin(b)), z(Math.sin(c))], C = [z(Math.cos(a)), z(Math.cos(b)), z(Math.cos(c))];
  return [[C[2] * C[1], C[2] * S[1] * S[0] - S[2] * C[0], C[2] * S[1] * C[0] + S[2] * S[0]], [S[2] * C[1], S[2] * S[1] * S[0] + C[2] * C[0], S[2] * S[1] * C[0] - C[2] * S[0]], [-S[1], C[1] * S[0], C[1] * C[0]]];
}
const sgTurn = (R, v) => [sgDot(R[0], v), sgDot(R[1], v), sgDot(R[2], v)], sgBack = (R, v) => [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]];

/* ---------- flat outlines ---------- */
const sgArea2 = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };
const sgRound = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s; };
const sgSide2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
/* do two sides of the outline cross each other? */
function sgSelf(P) { const n = P.length; for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = P[i], b = P[i + 1], c = P[j], d = P[(j + 1) % n]; if (sgSide2(a, b, c) * sgSide2(a, b, d) <= 0 && sgSide2(c, d, a) * sgSide2(c, d, b) <= 0) return true; } return false; }
function sgIn2(P, x, y) { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) k = !k; } return k; }
/* triangles of a flat outline with holes, by cutting off ears; points stay the ones given (indices into all loops one after the other) */
function sgEars(loops) {
  const all = [].concat(...loops), at = []; let o = 0; for (const L of loops) { at.push(L.map((_, i) => o + i)); o += L.length; }
  let I = at[0].slice(); if (sgArea2(loops[0]) < 0) I.reverse();
  /* a hole is joined to the outline by a cut from its rightmost point */
  const H = at.slice(1).map((h, i) => (sgArea2(loops[i + 1]) > 0 ? h.slice().reverse() : h)).sort((a, b) => Math.max(...b.map((i) => all[i][0])) - Math.max(...a.map((i) => all[i][0])));
  for (const h of H) {
    let m = 0; for (let i = 1; i < h.length; i++) if (all[h[i]][0] > all[h[m]][0]) m = i; const q = all[h[m]]; let best = -1, bd = 1e99;
    for (let i = 0; i < I.length; i++) { const p = all[I[i]], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d >= bd) continue; let ok = true; for (const L of [I, h]) for (let j = 0; ok && j < L.length; j++) { const a = L[j], b = L[(j + 1) % L.length]; if (a === I[i] || b === I[i] || a === h[m] || b === h[m]) continue; if (sgSide2(q, p, all[a]) * sgSide2(q, p, all[b]) < 0 && sgSide2(all[a], all[b], q) * sgSide2(all[a], all[b], p) < 0) ok = false; } if (ok) { best = i; bd = d; } }
    if (best < 0) best = 0; I = I.slice(0, best + 1).concat(h.slice(m), h.slice(0, m + 1), I.slice(best));
  }
  const T = []; let guard = I.length * I.length + 9;
  while (I.length > 3 && guard-- > 0) {
    let cut = -1, soft = -1;
    for (let i = 0; i < I.length && cut < 0; i++) { const a = I[(i + I.length - 1) % I.length], b = I[i], c = I[(i + 1) % I.length], A = all[a], B = all[b], C = all[c], s = sgSide2(A, B, C); if (s <= 1e-14) { if (Math.abs(s) <= 1e-14 && soft < 0) soft = i; continue; } let ok = true; for (const j of I) { const p = all[j]; if (j === a || j === b || j === c || (p[0] === A[0] && p[1] === A[1]) || (p[0] === B[0] && p[1] === B[1]) || (p[0] === C[0] && p[1] === C[1])) continue; if (sgSide2(A, B, p) >= 0 && sgSide2(B, C, p) >= 0 && sgSide2(C, A, p) >= 0) { ok = false; break; } } if (ok) cut = i; }
    if (cut < 0) cut = soft < 0 ? 0 : soft; T.push([I[(cut + I.length - 1) % I.length], I[cut], I[(cut + 1) % I.length]]); I.splice(cut, 1);
  }
  if (I.length === 3) T.push(I); return T;
}

/* ---------- meshes: V points, T triangles (counter-clockwise from outside), F the face of each triangle, faces, E sharp edges, C corners.
   Every side of a triangle is shared by exactly two of them. A flat face has its normal n and its loops of points; a bent one has
   nf(point), its normal there, and Q, its four-cornered pieces */
function sgFlat(M, loops, n, th) {
  const f = M.faces.length; M.faces.push({ flat: 1, n, loops, th, d: sgDot(n, M.V[loops[0][0]]) }); const k = Math.abs(n[0]) > Math.abs(n[1]) && Math.abs(n[0]) > Math.abs(n[2]) ? 0 : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2, u = (k + 1) % 3, v = (k + 2) % 3, up = n[k] > 0;
  const all = [].concat(...loops); for (const t of sgEars(loops.map((L) => L.map((i) => [M.V[i][u], M.V[i][v]])))) { const [a, b, c] = t.map((i) => all[i]); M.T.push(up ? [a, b, c] : [a, c, b]); M.F.push(f); }
  return f;
}
const sgNormal = (V, L) => { let n = [0, 0, 0]; for (let i = 0; i < L.length; i++) n = sgAdd(n, sgCross(V[L[i]], V[L[(i + 1) % L.length]])); return sgUnit(n); };
/* a body of flat faces: each a loop of points, counter-clockwise seen from outside */
function sgPoly(V, L, names) {
  const M = { V, T: [], F: [], faces: [], E: [], C: V.map((_, i) => i) }, seen = {}; L.forEach((l, f) => { sgFlat(M, [l], sgNormal(V, l), names[f]); for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length], k = Math.min(a, b) + '_' + Math.max(a, b); if (seen[k] == null) { seen[k] = M.E.length; M.E.push({ p: [a, b], c: 0, f: [f] }); } else M.E[seen[k]].f.push(f); } }); return M;
}
/* rings round the z axis from the bottom up, [radius, z]; radius 0 is one point */
function sgRing(M, r, z, N) { if (r < 1e-12) { M.V.push([0, 0, z]); return [M.V.length - 1]; } const L = []; for (let i = 0; i < N; i++) { const t = SG_TAU * i / N; M.V.push([r * Math.cos(t), r * Math.sin(t), z]); L.push(M.V.length - 1); } return L; }
function sgBent(M, A, B, nf, th, inside) {
  const f = M.faces.length, Q = []; M.faces.push({ nf, Q, th }); const N = Math.max(A.length, B.length), tri = (a, b, c) => { M.T.push(inside ? [a, c, b] : [a, b, c]); M.F.push(f); };
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = A[i], b = A[j], c = B[j], d = B[i]; if (A.length === 1) { tri(A[0], c, d); Q.push([A[0], c, d]); } else if (B.length === 1) { tri(a, b, B[0]); Q.push([a, b, B[0]]); } else { tri(a, b, c); tri(a, c, d); Q.push([a, b, c, d]); } }
}
const sgHoop = (M, L, f) => { M.E.push({ p: L.concat(L[0]), c: 1, f }); };
function sgRevolve(r1, r2, h, N) {
  const M = { V: [], T: [], F: [], faces: [], E: [], C: [] }, A = sgRing(M, r1, -h / 2, N), B = sgRing(M, r2, h / 2, N), l = Math.hypot(h, r1 - r2), nz = (r1 - r2) / l, nr = h / l;
  if (A.length > 1) sgFlat(M, [A.slice().reverse()], [0, 0, -1], 'ฐาน'); if (B.length > 1) sgFlat(M, [B], [0, 0, 1], A.length > 1 && r1 !== r2 ? 'หน้าตัดบน' : 'ฐาน');
  sgBent(M, A, B, (p) => { const q = Math.hypot(p[0], p[1]) || 1; return [nr * p[0] / q, nr * p[1] / q, nz]; }, 'ผิวข้าง'); const s = M.faces.length - 1;
  if (A.length > 1) sgHoop(M, A, [0, s]); else M.C.push(A[0]); if (B.length > 1) sgHoop(M, B, [s - 1, s]); else M.C.push(B[0]); return M;
}

/* ---------- lines through a part, in its own frame: the stretches [from, to] that are inside ---------- */
const sgSlab = (o, d, z, I) => { if (Math.abs(d) < 1e-12) return Math.abs(o) <= z ? I : null; const a = (-z - o) / d, b = (z - o) / d, u = Math.max(I[0], Math.min(a, b)), v = Math.min(I[1], Math.max(a, b)); return v > u ? [u, v] : null; };
/* x^2 + y^2 <= (R + m z)^2 between the two ends */
function sgRayR(o, d, r1, r2, h) {
  const I = sgSlab(o[2], d[2], h / 2, [-1e9, 1e9]); if (!I) return []; const m = (r2 - r1) / h, R = (r1 + r2) / 2 + m * o[2], s = m * d[2], a = d[0] * d[0] + d[1] * d[1] - s * s, b = o[0] * d[0] + o[1] * d[1] - R * s, c = o[0] * o[0] + o[1] * o[1] - R * R;
  if (Math.abs(a) < 1e-13) { if (Math.abs(b) < 1e-13) return c <= 0 ? [I] : []; const t = -c / (2 * b), J = b > 0 ? [I[0], Math.min(I[1], t)] : [Math.max(I[0], t), I[1]]; return J[1] > J[0] ? [J] : []; }
  const D = b * b - a * c; if (D <= 0) return a < 0 ? [I] : []; const q = Math.sqrt(D), t0 = Math.min((-b - q) / a, (-b + q) / a), t1 = Math.max((-b - q) / a, (-b + q) / a);
  return (a > 0 ? [[Math.max(I[0], t0), Math.min(I[1], t1)]] : [[I[0], Math.min(I[1], t0)], [Math.max(I[0], t1), I[1]]]).filter((x) => x[1] > x[0]);
}
function sgRayFlat(M, o, d) { let I = [-1e9, 1e9]; for (const f of M.faces) { const a = sgDot(f.n, d), b = f.d - sgDot(f.n, o); if (Math.abs(a) < 1e-12) { if (b < 0) return []; continue; } const t = b / a; if (a > 0) I = [I[0], Math.min(I[1], t)]; else I = [Math.max(I[0], t), I[1]]; if (I[1] <= I[0]) return []; } return [I]; }
function sgRayOut(P, h, o, d) {
  const I = sgSlab(o[2], d[2], h / 2, [-1e9, 1e9]); if (!I) return []; if (Math.hypot(d[0], d[1]) < 1e-12) return sgIn2(P, o[0], o[1]) ? [I] : []; const T = [];
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], sa = (a[0] - o[0]) * d[1] - (a[1] - o[1]) * d[0], sb = (b[0] - o[0]) * d[1] - (b[1] - o[1]) * d[0]; if ((sa >= 0) === (sb >= 0)) continue; const k = sa / (sa - sb), x = a[0] + (b[0] - a[0]) * k - o[0], y = a[1] + (b[1] - a[1]) * k - o[1]; T.push(Math.abs(d[0]) > Math.abs(d[1]) ? x / d[0] : y / d[1]); }
  T.sort((a, b) => a - b); const out = []; for (let i = 0; i + 1 < T.length; i += 2) { const u = Math.max(I[0], T[i]), v = Math.min(I[1], T[i + 1]); if (v > u) out.push([u, v]); } return out;
}
const sgWithout = (A, B) => { let L = A; for (const [u, v] of B) { const N = []; for (const [a, b] of L) { if (v <= a || u >= b) { N.push([a, b]); continue; } if (u > a) N.push([a, u]); if (v < b) N.push([v, b]); } L = N; } return L; };

/* ---------- the kinds ----------
   th its name, s its sizes [key, name, the letter in the formulas], dims where the sizes are shown (lines in its own frame: several
   when they are the same length and the best one is chosen by how the figure is turned; in: a line inside, drawn dashed),
   grip where a size is pulled [key, place, way, how much the size grows per length pulled] */
const sgReg = (n, a) => { const R = a / 2 / Math.sin(Math.PI / n), P = []; for (let i = 0; i < n; i++) { const t = SG_TAU * (i + 0.5) / n - Math.PI / 2 - (n % 2 ? Math.PI / n : 0); P.push([R * Math.cos(t), R * Math.sin(t)]); } return P; };
const sgOutline = (q) => q.p || sgReg(q.n, q.a), sgBaseA = (q) => (q.p ? Math.abs(sgArea2(q.p)) : q.n * q.a * q.a / 4 / Math.tan(Math.PI / q.n)), sgBaseP = (q) => (q.p ? sgRound(q.p) : q.n * q.a), sgApo = (q) => q.a / 2 / Math.tan(Math.PI / q.n);
const sgSpan = (P, i) => Math.max(...P.map((v) => v[i])) - Math.min(...P.map((v) => v[i])), SG_PRI = ['ปริซึมสามเหลี่ยม', 'ปริซึมสี่เหลี่ยม', 'ปริซึมห้าเหลี่ยม', 'ปริซึมหกเหลี่ยม', 'ปริซึมเจ็ดเหลี่ยม', 'ปริซึมแปดเหลี่ยม', 'ปริซึมเก้าเหลี่ยม', 'ปริซึมสิบเหลี่ยม', 'ปริซึมสิบเอ็ดเหลี่ยม', 'ปริซึมสิบสองเหลี่ยม'],
  SG_PYR = ['พีระมิดฐานสามเหลี่ยมด้านเท่า', 'พีระมิดฐานสี่เหลี่ยมจัตุรัส', 'พีระมิดฐานห้าเหลี่ยม', 'พีระมิดฐานหกเหลี่ยม', 'พีระมิดฐานเจ็ดเหลี่ยม', 'พีระมิดฐานแปดเหลี่ยม', 'พีระมิดฐานเก้าเหลี่ยม', 'พีระมิดฐานสิบเหลี่ยม', 'พีระมิดฐานสิบเอ็ดเหลี่ยม', 'พีระมิดฐานสิบสองเหลี่ยม'],
  SG_GON = ['รูปสามเหลี่ยม', 'รูปสี่เหลี่ยม', 'รูปห้าเหลี่ยม', 'รูปหกเหลี่ยม', 'รูปเจ็ดเหลี่ยม', 'รูปแปดเหลี่ยม', 'รูปเก้าเหลี่ยม', 'รูปสิบเหลี่ยม', 'รูปสิบเอ็ดเหลี่ยม', 'รูปสิบสองเหลี่ยม'];
const SGK = {
  box: {
    th: (q) => (q.l === q.w && q.w === q.h ? 'ลูกบาศก์' : 'ทรงสี่เหลี่ยมมุมฉาก'), s: () => [['l', 'ยาว', 'l'], ['w', 'กว้าง', 'w'], ['h', 'สูง', 'h']], def: { l: 4, w: 3, h: 3 },
    mesh(q) { const x = q.w / 2, y = q.l / 2, z = q.h / 2; return sgPoly([[x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, -z], [x, -y, z], [x, y, z], [-x, y, z], [-x, -y, z]], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], ['ฐานล่าง', 'หน้าบน', 'หน้าด้านหน้า', 'หน้าด้านขวา', 'หน้าด้านหลัง', 'หน้าด้านซ้าย']); },
    ray(q, M, o, d) { let I = sgSlab(o[0], d[0], q.w / 2, [-1e9, 1e9]); if (I) I = sgSlab(o[1], d[1], q.l / 2, I); if (I) I = sgSlab(o[2], d[2], q.h / 2, I); return I ? [I] : []; },
    vol: (q) => q.l * q.w * q.h, area: (q) => 2 * (q.l * q.w + q.w * q.h + q.l * q.h),
    dims(q) { const x = q.w / 2, y = q.l / 2, z = q.h / 2, B = [[1, 1], [1, -1], [-1, 1], [-1, -1]]; return [{ k: 'l', L: B.map(([a, b]) => [[a * x, -y, b * z], [a * x, y, b * z]]) }, { k: 'w', L: B.map(([a, b]) => [[-x, a * y, b * z], [x, a * y, b * z]]) }, { k: 'h', L: B.map(([a, b]) => [[a * x, b * y, -z], [a * x, b * y, z]]) }]; },
    grip: (q) => [['h', [0, 0, q.h / 2], [0, 0, 1], 1], ['l', [0, q.l / 2, 0], [0, 1, 0], 2], ['w', [q.w / 2, 0, 0], [1, 0, 0], 2]]
  },
  cyl: {
    th: () => 'ทรงกระบอก', s: () => [['r', 'รัศมี', 'r'], ['h', 'สูง', 'h']], def: { r: 1.5, h: 4 }, round: 1, mesh: (q, N) => sgRevolve(q.r, q.r, q.h, N), ray: (q, M, o, d) => sgRayR(o, d, q.r, q.r, q.h), vol: (q) => Math.PI * q.r * q.r * q.h, area: (q) => SG_TAU * q.r * (q.r + q.h),
    dims: (q) => [{ k: 'r', in: 1, L: [[[0, 0, q.h / 2], null, q.r], [[0, 0, -q.h / 2], null, q.r]] }, { k: 'h', side: 1 }], grip: (q) => [['h', [0, 0, q.h / 2], [0, 0, 1], 1], ['r', null, null, 1, -q.h / 2]]
  },
  cone: {
    th: (q) => (q.r2 ? 'กรวยยอดตัด' : 'กรวย'), s: (q) => (q.r2 ? [['r', 'รัศมีล่าง', 'R'], ['r2', 'รัศมีบน', 'r'], ['h', 'สูง', 'h']] : [['r', 'รัศมี', 'r'], ['h', 'สูง', 'h']]), def: { r: 1.8, h: 4 }, round: 1, mesh: (q, N) => sgRevolve(q.r, q.r2 || 0, q.h, N), ray: (q, M, o, d) => sgRayR(o, d, q.r, q.r2 || 0, q.h),
    vol: (q) => Math.PI * q.h * (q.r * q.r + q.r * (q.r2 || 0) + (q.r2 || 0) * (q.r2 || 0)) / 3, area: (q) => { const b = q.r2 || 0; return Math.PI * (q.r * q.r + b * b + (q.r + b) * Math.hypot(q.h, q.r - b)); },
    dims: (q) => [{ k: 'r', in: 1, L: [[[0, 0, -q.h / 2], null, q.r]] }].concat(q.r2 ? [{ k: 'r2', in: 1, L: [[[0, 0, q.h / 2], null, q.r2]] }] : [], [{ k: 'h', in: 1, sq: 1, L: [[[0, 0, -q.h / 2], [0, 0, q.h / 2]]] }]), grip: (q) => [['h', [0, 0, q.h / 2], [0, 0, 1], 1], ['r', null, null, 1, -q.h / 2]].concat(q.r2 ? [['r2', null, null, 1, q.h / 2]] : [])
  },
  sph: {
    th: () => 'ทรงกลม', s: () => [['r', 'รัศมี', 'r']], def: { r: 2 }, round: 1,
    mesh(q, N) { const M = { V: [], T: [], F: [], faces: [], E: [], C: [] }, m = Math.max(4, N >> 1), nf = (p) => sgUnit(p), f = { nf, Q: [], th: 'ผิวทรงกลม' }; let A = sgRing(M, 0, -q.r, N); for (let j = 1; j <= m; j++) { const t = Math.PI * j / m, B = sgRing(M, j === m ? 0 : q.r * Math.sin(t), -q.r * Math.cos(t), N), k = M.faces.length; sgBent(M, A, B, nf, ''); f.Q.push(...M.faces.pop().Q); for (let i = 0; i < M.F.length; i++) if (M.F[i] === k) M.F[i] = 0; A = B; } M.faces = [f]; return M; },
    ray(q, M, o, d) { const a = sgDot(d, d), b = sgDot(o, d), D = b * b - a * (sgDot(o, o) - q.r * q.r); if (D <= 0) return []; const s = Math.sqrt(D); return [[(-b - s) / a, (-b + s) / a]]; },
    vol: (q) => 4 / 3 * Math.PI * q.r ** 3, area: (q) => 4 * Math.PI * q.r * q.r, dims: (q) => [{ k: 'r', in: 1, L: [[[0, 0, 0], null, q.r]] }], grip: () => [['r', null, null, 1]]
  },
  pyr: {
    th: (q) => SG_PYR[q.n - 3], s: () => [['a', 'ด้านฐาน', 'a'], ['h', 'สูง', 'h'], ['n', 'จำนวนด้าน', 'n']], def: { n: 4, a: 3, h: 4 },
    mesh(q) { const n = q.n, V = sgReg(n, q.a).map((p) => [p[0], p[1], -q.h / 2]), L = [V.map((_, i) => n - 1 - i)], N = ['ฐาน']; V.push([0, 0, q.h / 2]); for (let i = 0; i < n; i++) { L.push([i, (i + 1) % n, n]); N.push('หน้าข้าง'); } return sgPoly(V, L, N); },
    ray: (q, M, o, d) => sgRayFlat(M, o, d), vol: (q) => sgBaseA(q) * q.h / 3, area: (q) => sgBaseA(q) + q.n * q.a * Math.hypot(q.h, sgApo(q)) / 2,
    dims(q) { const P = sgReg(q.n, q.a).map((p) => [p[0], p[1], -q.h / 2]); return [{ k: 'a', L: P.map((p, i) => [p, P[(i + 1) % q.n]]) }, { k: 'h', in: 1, sq: 1, L: [[[0, 0, -q.h / 2], [0, 0, q.h / 2]]] }]; },
    grip(q) { const P = sgReg(q.n, q.a), m = [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2], l = Math.hypot(m[0], m[1]); return [['h', [0, 0, q.h / 2], [0, 0, 1], 1], ['a', [m[0], m[1], -q.h / 2], [m[0] / l, m[1] / l, 0], 2 * Math.tan(Math.PI / q.n)]]; }
  },
  prism: {
    th: (q) => SG_PRI[(q.p ? q.p.length : q.n) - 3] || 'ปริซึมหลายเหลี่ยม',
    s: (q) => (q.p ? [['px', 'กว้างหน้าตัด', 'b'], ['py', 'สูงหน้าตัด', 'c'], ['h', 'ยาว', 'h']] : [['a', 'ด้านฐาน', 'a'], ['h', 'สูง', 'h'], ['n', 'จำนวนด้าน', 'n']]), def: { n: 6, a: 1.6, h: 4 },
    mesh(q) { const P = sgOutline(q), n = P.length, V = P.map((p) => [p[0], p[1], -q.h / 2]).concat(P.map((p) => [p[0], p[1], q.h / 2])), L = [P.map((_, i) => n - 1 - i), P.map((_, i) => n + i)], N = ['ฐาน', 'ฐาน']; for (let i = 0; i < n; i++) { const j = (i + 1) % n; L.push([i, j, n + j, n + i]); N.push('หน้าข้าง'); } return sgPoly(V, L, N); },
    ray: (q, M, o, d) => sgRayOut(M.out || (M.out = sgOutline(q)), q.h, o, d), vol: (q) => sgBaseA(q) * q.h, area: (q) => 2 * sgBaseA(q) + sgBaseP(q) * q.h,
    dims(q) { const P = sgOutline(q), n = P.length, z = q.h / 2, H = { k: 'h', L: P.map((p) => [[p[0], p[1], -z], [p[0], p[1], z]]) }; if (!q.p) return [{ k: 'a', L: [].concat(...[-z, z].map((e) => P.map((p, i) => [[p[0], p[1], e], [P[(i + 1) % n][0], P[(i + 1) % n][1], e]]))) }, H]; const x = Math.max(...P.map((v) => v[0])), y0 = Math.min(...P.map((v) => v[1])), y1 = Math.max(...P.map((v) => v[1])), x0 = Math.min(...P.map((v) => v[0])), top = P.find((p) => p[1] === y1); return [{ k: 'px', L: [[[x0, y0, z], [x, y0, z]], [[x0, y0, -z], [x, y0, -z]]] }, { k: 'py', in: 1, sq: 1, L: [[[top[0], y0, z], [top[0], y1, z]], [[top[0], y0, -z], [top[0], y1, -z]]] }, H]; },
    grip(q) { const P = sgOutline(q); if (q.p) return [['h', [0, 0, q.h / 2], [0, 0, 1], 2], ['px', [Math.max(...P.map((v) => v[0])), Math.min(...P.map((v) => v[1])), q.h / 2], [1, 0, 0], 2], ['py', [(P.find((p) => p[1] === Math.max(...P.map((v) => v[1]))))[0], Math.max(...P.map((v) => v[1])), q.h / 2], [0, 1, 0], 1]]; const m = [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2], l = Math.hypot(m[0], m[1]); return [['h', [0, 0, q.h / 2], [0, 0, 1], 1], ['a', [m[0], m[1], 0], [m[0] / l, m[1] / l, 0], 2 * Math.tan(Math.PI / q.n)]]; }
  },
  tube: {
    th: () => 'ทรงกระบอกกลวง', s: () => [['r', 'รัศมีนอก', 'R'], ['ri', 'รัศมีใน', 'r'], ['h', 'สูง', 'h']], def: { r: 1.8, ri: 1.1, h: 4 }, round: 1,
    mesh(q, N) { const M = { V: [], T: [], F: [], faces: [], E: [], C: [] }, z = q.h / 2, A = sgRing(M, q.r, -z, N), B = sgRing(M, q.r, z, N), C = sgRing(M, q.ri, -z, N), D = sgRing(M, q.ri, z, N), o = (p) => sgUnit([p[0], p[1], 0]); sgFlat(M, [A.slice().reverse(), C], [0, 0, -1], 'ฐานวงแหวน'); sgFlat(M, [B, D.slice().reverse()], [0, 0, 1], 'ฐานวงแหวน'); sgBent(M, A, B, o, 'ผิวข้างด้านนอก'); sgBent(M, C, D, (p) => sgMul(o(p), -1), 'ผิวข้างด้านใน', true); sgHoop(M, A, [0, 2]); sgHoop(M, B, [1, 2]); sgHoop(M, C, [0, 3]); sgHoop(M, D, [1, 3]); return M; },
    ray: (q, M, o, d) => sgWithout(sgRayR(o, d, q.r, q.r, q.h), sgRayR(o, d, q.ri, q.ri, q.h + 1)), vol: (q) => Math.PI * (q.r * q.r - q.ri * q.ri) * q.h, area: (q) => SG_TAU * (q.r * q.r - q.ri * q.ri + (q.r + q.ri) * q.h),
    dims: (q) => [{ k: 'ri', in: 1, L: [[[0, 0, q.h / 2], null, q.ri]] }, { k: 'r', in: 1, L: [[[0, 0, -q.h / 2], null, q.r]] }, { k: 'h', side: 1 }], grip: (q) => [['h', [0, 0, q.h / 2], [0, 0, 1], 1], ['r', null, null, 1, -q.h / 2], ['ri', null, null, 1, q.h / 2]]
  }
};
const sgVol = (q) => SGK[q.k].vol(q), sgArea = (q) => SGK[q.k].area(q), sgName = (q) => SGK[q.k].th(q);
/* the formulas as they are taught: [letter, formula, with the numbers in (a function of how numbers are written), value, unit power] */
function sgFormula(q) {
  const P = 'π', N = (f) => f, S = '²', C = '³', x = ' × ';
  if (q.k === 'box') return q.l === q.w && q.w === q.h ? [['V', 'a' + C, (n) => n(q.l) + C, sgVol(q), 3], ['A', '6a' + S, (n) => '6' + x + n(q.l) + S, sgArea(q), 2]] : [['V', 'lwh', (n) => [q.l, q.w, q.h].map(n).join(x), sgVol(q), 3], ['A', '2(lw + wh + lh)', (n) => '2(' + [[q.l, q.w], [q.w, q.h], [q.l, q.h]].map((e) => e.map(n).join(x)).join(' + ') + ')', sgArea(q), 2]];
  if (q.k === 'cyl') return [['V', P + 'r' + S + 'h', (n) => P + x + n(q.r) + S + x + n(q.h), sgVol(q), 3], ['A', '2' + P + 'r' + S + ' + 2' + P + 'rh', (n) => '2' + P + x + n(q.r) + S + ' + 2' + P + x + n(q.r) + x + n(q.h), sgArea(q), 2]];
  if (q.k === 'sph') return [['V', '(4/3)' + P + 'r' + C, (n) => '(4/3)' + P + x + n(q.r) + C, sgVol(q), 3], ['A', '4' + P + 'r' + S, (n) => '4' + P + x + n(q.r) + S, sgArea(q), 2]];
  if (q.k === 'tube') return [['V', P + '(R' + S + ' − r' + S + ')h', (n) => P + '(' + n(q.r) + S + ' − ' + n(q.ri) + S + ')' + x + n(q.h), sgVol(q), 3], ['A', '2' + P + '(R' + S + ' − r' + S + ') + 2' + P + '(R + r)h', (n) => '2' + P + '(' + n(q.r) + S + ' − ' + n(q.ri) + S + ') + 2' + P + '(' + n(q.r) + ' + ' + n(q.ri) + ')' + x + n(q.h), sgArea(q), 2]];
  if (q.k === 'cone') { const b = q.r2 || 0, l = Math.hypot(q.h, q.r - b); if (b) return [['V', '(1/3)' + P + 'h(R' + S + ' + Rr + r' + S + ')', (n) => '(1/3)' + P + x + n(q.h) + '(' + n(q.r) + S + ' + ' + n(q.r) + x + n(b) + ' + ' + n(b) + S + ')', sgVol(q), 3], ['s', '√(h' + S + ' + (R − r)' + S + ')', (n) => '√(' + n(q.h) + S + ' + ' + n(q.r - b) + S + ')', l, 1], ['A', P + '(R' + S + ' + r' + S + ') + ' + P + '(R + r)s', (n) => P + '(' + n(q.r) + S + ' + ' + n(b) + S + ') + ' + P + '(' + n(q.r) + ' + ' + n(b) + ')' + x + n(l), sgArea(q), 2]];
    return [['V', '(1/3)' + P + 'r' + S + 'h', (n) => '(1/3)' + P + x + n(q.r) + S + x + n(q.h), sgVol(q), 3], ['s', '√(r' + S + ' + h' + S + ')', (n) => '√(' + n(q.r) + S + ' + ' + n(q.h) + S + ')', l, 1], ['A', P + 'r' + S + ' + ' + P + 'rs', (n) => P + x + n(q.r) + S + ' + ' + P + x + n(q.r) + x + n(l), sgArea(q), 2]]; }
  const B = sgBaseA(q), base = q.p ? (q.p.length === 3 ? ['B', '(1/2)bc', (n) => '(1/2)' + x + n(sgSpan(q.p, 0)) + x + n(sgSpan(q.p, 1)), B, 2] : ['B', 'พื้นที่ฐาน', null, B, 2]) : q.n === 4 ? ['B', 'a' + S, (n) => n(q.a) + S, B, 2] : q.n === 3 ? ['B', '(√3/4)a' + S, (n) => '(√3/4)' + x + n(q.a) + S, B, 2] : q.n === 6 ? ['B', '(3√3/2)a' + S, (n) => '(3√3/2)' + x + n(q.a) + S, B, 2] : ['B', q.n + 'a' + S + ' / (4 tan(180°/' + q.n + '))', (n) => q.n + x + n(q.a) + S + ' / (4 tan(180°/' + q.n + '))', B, 2];
  if (q.k === 'pyr') { const s = Math.hypot(q.h, sgApo(q)); return [base, ['V', '(1/3)Bh', (n) => '(1/3)' + x + n(B) + x + n(q.h), sgVol(q), 3], ['s', '√(h' + S + ' + d' + S + ')', (n) => '√(' + n(q.h) + S + ' + ' + n(sgApo(q)) + S + ')', s, 1], ['A', 'B + (1/2)(' + q.n + 'a)s', (n) => n(B) + ' + (1/2)' + x + n(q.n * q.a) + x + n(s), sgArea(q), 2]]; }
  return [base, ['V', 'Bh', (n) => n(B) + x + n(q.h), sgVol(q), 3], ['A', '2B + Ph', (n) => '2' + x + n(B) + ' + ' + n(sgBaseP(q)) + x + n(q.h), sgArea(q), 2]].map(N);
}

/* ---------- a part in the world ---------- */
const SG_N = 72;
function sgBody(q, N) {
  const K = SGK[q.k], M = K.mesh(q, N || SG_N), R = sgRot(q.rot), at = q.at, W = (p) => sgAdd(sgTurn(R, p), at), P = M.V.map(W), b = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]], ray0 = (o, d) => K.ray(q, M, sgBack(R, sgSub(o, at)), sgBack(R, d));
  if (q.k === 'sph') for (let i = 0; i < 3; i++) { b[0][i] = at[i] - q.r; b[1][i] = at[i] + q.r; } else for (const p of P) for (let i = 0; i < 3; i++) { b[0][i] = Math.min(b[0][i], p[i]); b[1][i] = Math.max(b[1][i], p[i]); }
  let rad = 0; if (q.k === 'sph') rad = q.r; else for (const p of P) rad = Math.max(rad, sgDist(p, at));
  return { q, K, M, R, at, W, P, bb: b, rad, ray: ray0, dir: (v) => sgTurn(R, v), loc: (p) => sgBack(R, sgSub(p, at)), ldir: (v) => sgBack(R, v), nf: M.faces.map((f) => (f.flat ? sgTurn(R, f.n) : null)) };
}
function sgBounds(L) { const b = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (const B of L) for (let i = 0; i < 3; i++) { b[0][i] = Math.min(b[0][i], B.bb[0][i]); b[1][i] = Math.max(b[1][i], B.bb[1][i]); } return L.length ? b : [[0, 0, 0], [0, 0, 0]]; }
/* only what is on the kept side of a plane: n . p <= d */
function sgHalf(I, o, v, n, d) { const a = sgDot(n, v), b = d - sgDot(n, o); if (Math.abs(a) < 1e-12) return b >= 0 ? I : []; const t = b / a; return I.map(([x, y]) => (a > 0 ? [x, Math.min(y, t)] : [Math.max(x, t), y])).filter((x) => x[1] > x[0]); }
/* the outline of a bent part against the sky, seen along d (from the figure to the reader): lines in the world */
function sgSky(B, d) {
  const q = B.q, v = B.ldir(d), out = [], W = (p) => B.W(p);
  if (q.k === 'sph') { const u = sgUnit(Math.abs(d[2]) < 0.9 ? sgCross(d, [0, 0, 1]) : sgCross(d, [1, 0, 0])), w = sgCross(d, u), L = []; for (let i = 0; i <= SG_N; i++) { const t = SG_TAU * i / SG_N; L.push(sgAdd(sgAdd(B.at, u, q.r * Math.cos(t)), w, q.r * Math.sin(t))); } return [L]; }
  const rows = q.k === 'cyl' ? [[q.r, q.r, 1]] : q.k === 'cone' ? [[q.r, q.r2 || 0, 1]] : q.k === 'tube' ? [[q.r, q.r, 1], [q.ri, q.ri, 1]] : [], h = Math.hypot(v[0], v[1]);
  for (const [a, b] of rows) { if (h < 1e-9) continue; const c = -(a - b) / q.h * v[2] / h; if (Math.abs(c) >= 1) continue; const f = Math.atan2(v[1], v[0]), e = Math.acos(c); for (const t of [f + e, f - e]) out.push([W([a * Math.cos(t), a * Math.sin(t), -q.h / 2]), W([b * Math.cos(t), b * Math.sin(t), q.h / 2])]); }
  return out;
}

/* ---------- picking: the line o + t d comes from the reader ---------- */
function sgFace(B, p) { let best = 0, bd = 1e9; const l = B.loc(p); B.M.faces.forEach((f, i) => { let d; if (f.flat) { d = Math.abs(sgDot(f.n, l) - f.d); if (B.q.p && Math.abs(f.n[2]) < 0.5) { const a = B.M.V[f.loops[0][0]], b = B.M.V[f.loops[0][1]], u = [b[0] - a[0], b[1] - a[1]], t = sgClamp(((l[0] - a[0]) * u[0] + (l[1] - a[1]) * u[1]) / (u[0] * u[0] + u[1] * u[1]), 0, 1); d = Math.hypot(l[0] - a[0] - t * u[0], l[1] - a[1] - t * u[1]); } } else { const q = B.q, r = Math.hypot(l[0], l[1]); d = q.k === 'sph' ? Math.abs(sgLen(l) - q.r) : q.k === 'tube' ? Math.abs(r - (/ใน/.test(f.th) ? q.ri : q.r)) : Math.abs(r - (q.k === 'cone' ? (q.r + (q.r2 || 0)) / 2 + ((q.r2 || 0) - q.r) * l[2] / q.h : q.r)); } if (d < bd - 1e-9) { bd = d; best = i; } }); return best; }
/* the places worth a point: corners, the middles of edges, the middles of round faces and of a ball */
function sgSpots(B) {
  const L = B.M.C.map((i) => ({ k: 'corner', p: B.P[i] })); for (const e of B.M.E) if (!e.c) L.push({ k: 'mid', p: sgMid(B.P[e.p[0]], B.P[e.p[1]]) });
  const q = B.q; if (q.k === 'sph') L.push({ k: 'centre', p: B.at }); else if (B.K.round) for (const z of [-1, 1]) { if (z > 0 && q.k === 'cone' && !q.r2) continue; L.push({ k: 'centre', p: B.W([0, 0, z * q.h / 2]) }); } else for (const f of B.M.faces) { let c = [0, 0, 0]; for (const i of f.loops[0]) c = sgAdd(c, B.P[i]); L.push({ k: 'centre', p: sgMul(c, 1 / f.loops[0].length) }); } return L;
}
/* tol: how far beside the line still counts. snap true: a corner, a middle or an edge near the line is taken */
function sgPick(L, o, d, tol, plane) {
  let hit = null; L.forEach((B, i) => { let I = B.ray(o, d); if (plane) I = sgHalf(I, o, d, plane.n, plane.d); for (const [a] of I) if (!hit || a < hit.t) hit = { i, t: a, p: sgAdd(o, d, a) }; }); if (hit) hit.face = sgFace(L[hit.i], hit.p);
  let best = null, bs = 1e9; const off = (p) => { const v = sgSub(p, o), t = sgDot(v, d); return [sgLen(sgAdd(v, d, -t)), t]; };
  L.forEach((B, i) => { for (const s of sgSpots(B)) { const [e, t] = off(s.p); if (e > tol) continue; const far = hit && t > hit.t + tol, sc = e + (far ? tol * 0.55 : 0) + (s.k === 'centre' ? tol * 0.3 : 0); if (sc < bs) { bs = sc; best = { i, k: s.k, p: s.p, t }; } } });
  if (!best) L.forEach((B, i) => { for (const E of B.M.E) for (let j = 0; j + 1 < E.p.length; j++) { const a = B.P[E.p[j]], u = sgSub(B.P[E.p[j + 1]], a), w = sgSub(a, o), A = sgDot(u, u), b = sgDot(u, d), c = sgDot(u, w), e = sgDot(d, w), D = A - b * b, s = D < 1e-12 ? 0 : sgClamp((b * e - c) / D, 0, 1), p = sgAdd(a, u, s), [dst, t] = off(p); if (dst > tol * 0.7) continue; const sc = dst + (hit && t > hit.t + tol ? tol : 0); if (sc < bs) { bs = sc; best = { i, k: 'edge', p, t }; } } });
  return hit || best ? { hit, snap: best } : null;
}

/* ---------- a plane through the parts: n . p = d ---------- */
function sgFrame(n) { const u = sgUnit(Math.abs(n[2]) < 0.99 ? sgCross([0, 0, 1], n) : [0, 1, 0]), v = sgCross(n, u); return [u, v]; }
/* tilt from level and the way it leans, in degrees; pos along the normal from c */
function sgPlane(cut, c) { const t = cut.t * Math.PI / 180, a = cut.a * Math.PI / 180, n = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)].map((x) => (Math.abs(x) < 1e-14 ? 0 : x)); return { n, d: sgDot(n, c) + cut.p, c: sgAdd(c, n, cut.p) }; }
function sgLoops(P, T, n, d) {
  const s = P.map((p) => sgDot(n, p) - d), next = new Map(), at = new Map(), K = P.length, put = (a, b) => { const lo = Math.min(a, b), hi = Math.max(a, b), k = lo * K + hi; if (!at.has(k)) { const t = s[lo] / (s[lo] - s[hi]); at.set(k, sgAdd(P[lo], sgSub(P[hi], P[lo]), t)); } return k; };
  for (const t of T) { const m = t.map((i) => s[i] >= 0); if (m[0] === m[1] && m[1] === m[2]) continue; let from, to; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; if (m[i] && !m[(i + 1) % 3]) from = put(a, b); else if (!m[i] && m[(i + 1) % 3]) to = put(a, b); } next.set(from, to); }
  const out = []; while (next.size) { const s0 = next.keys().next().value, L = []; let k = s0; while (next.has(k)) { L.push(at.get(k)); const j = next.get(k); next.delete(k); k = j; } out.push(L); } return out;
}
/* points that say nothing (twice the same, or on the line between their neighbours) go */
function sgTidy(L, eps) { let P = L.filter((p, i) => sgDist(p, L[(i + 1) % L.length]) > eps); for (let i = 0; i < P.length && P.length > 2; i++) { const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length], u = sgSub(c, a), l = sgLen(u); if (l < eps || sgLen(sgCross(sgSub(b, a), u)) / l < eps) { P.splice(i, 1); i = Math.max(-1, i - 2); } } return P; }
function sgPolyName(P) {
  const n = P.length, S = P.map((p, i) => sgSub(P[(i + 1) % n], p)), l = S.map(sgLen), m = Math.max(...l), eq = (a, b) => Math.abs(a - b) < 2e-3 * m, all = l.every((x) => eq(x, l[0])), ang = P.map((p, i) => sgAngle(P[(i + n - 1) % n], p, P[(i + 1) % n]));
  if (n === 3) return all ? 'รูปสามเหลี่ยมด้านเท่า' : eq(l[0], l[1]) || eq(l[1], l[2]) || eq(l[0], l[2]) ? 'รูปสามเหลี่ยมหน้าจั่ว' : ang.some((x) => Math.abs(x - 90) < 0.1) ? 'รูปสามเหลี่ยมมุมฉาก' : 'รูปสามเหลี่ยม';
  if (n === 4) { const par = (a, b) => sgLen(sgCross(sgUnit(a), sgUnit(b))) < 3e-3, p1 = par(S[0], S[2]), p2 = par(S[1], S[3]), sq = Math.abs(ang[0] - 90) < 0.15; return p1 && p2 ? (sq ? (all ? 'รูปสี่เหลี่ยมจัตุรัส' : 'รูปสี่เหลี่ยมผืนผ้า') : all ? 'รูปสี่เหลี่ยมขนมเปียกปูน' : 'รูปสี่เหลี่ยมด้านขนาน') : p1 || p2 ? 'รูปสี่เหลี่ยมคางหมู' : 'รูปสี่เหลี่ยม'; }
  if (n === 6 && all && ang.every((x) => Math.abs(x - ang[0]) < 0.15)) return 'รูปหกเหลี่ยมด้านเท่ามุมเท่า'; return SG_GON[n - 3] || 'รูปหลายเหลี่ยม';
}
/* what the plane cuts out of a part: its loops in the world, its area and its name; null when it goes by */
function sgSection(B, n, d) {
  const q = B.q, h = q.h / 2, dist = d - sgDot(n, B.at), sum = (L) => { const [u, v] = sgFrame(n); return Math.abs(L.reduce((a, P) => a + sgArea2(P.map((p) => [sgDot(p, u), sgDot(p, v)])), 0)); };
  if (q.k === 'sph') { if (Math.abs(dist) >= q.r * (1 - 1e-9)) return null; const r = Math.sqrt(q.r * q.r - dist * dist), c = sgAdd(B.at, n, dist), [u, v] = sgFrame(n), L = []; for (let i = 0; i < 96; i++) { const t = SG_TAU * i / 96; L.push(sgAdd(sgAdd(c, u, r * Math.cos(t)), v, r * Math.sin(t))); } return { loops: [L], area: Math.PI * r * r, th: Math.abs(dist) < 1e-9 * q.r ? 'วงกลมใหญ่' : 'วงกลม', k: 'circle' }; }
  if (!B.K.round) { const L = sgLoops(B.P, B.M.T, n, d).map((l) => sgTidy(l, 1e-6 * B.rad)).filter((l) => l.length > 2), a = L.length ? sum(L) : 0; return a > 1e-9 * B.rad * B.rad ? { loops: L, area: a, th: L.length > 1 ? 'รูปหลายเหลี่ยม ' + L.length + '\u00A0ชิ้น' : sgPolyName(L[0]), k: 'poly' } : null; }
  const F = B.fine || (B.fine = (() => { const m = B.K.mesh(q, 360); return { P: m.V.map(B.W), T: m.T }; })()), raw = sgLoops(F.P, F.T, n, d).map((l) => sgTidy(l, 2e-7 * B.rad)).filter((l) => l.length > 2); if (!raw.length) return null; let area = sum(raw); if (area < 1e-7 * B.rad * B.rad) return null;
  const a = B.ldir(n), c = Math.min(1, Math.abs(a[2])), tan = Math.sqrt(1 - c * c) / (c || 1e-12), level = c > 1 - 1e-9, up = c < 1e-6, z = [].concat(...raw).map((p) => B.loc(p)[2]), free = level || (Math.max(...z) < h - 1e-7 * B.rad && Math.min(...z) > -h + 1e-7 * B.rad);
  let th, k;
  if (q.k === 'tube') { if (level) { th = 'วงแหวน'; k = 'ring'; area = Math.PI * (q.r * q.r - q.ri * q.ri); } else if (up) { th = raw.length > 1 ? 'รูปสี่เหลี่ยมผืนผ้าสองรูป' : 'รูปสี่เหลี่ยมผืนผ้า'; k = 'poly'; } else if (free) { th = 'วงแหวนรูปวงรี'; k = 'ring'; area = Math.PI * (q.r * q.r - q.ri * q.ri) / c; } else { th = 'ส่วนของวงแหวนรูปวงรี'; k = 'part'; } }
  else if (q.k === 'cyl' || Math.abs(q.r - (q.r2 || 0)) < 1e-9) { if (level) { th = 'วงกลม'; k = 'circle'; area = Math.PI * q.r * q.r; } else if (up) { const w = 2 * Math.sqrt(Math.max(0, q.r * q.r - dist * dist)); th = Math.abs(w - q.h) < 2e-3 * q.h ? 'รูปสี่เหลี่ยมจัตุรัส' : 'รูปสี่เหลี่ยมผืนผ้า'; k = 'poly'; area = w * q.h; } else if (free) { th = 'วงรี'; k = 'ellipse'; area = Math.PI * q.r * q.r / c; } else { th = 'ส่วนของวงรี'; k = 'part'; } }
  else { /* a cone: circle, ellipse, parabola or hyperbola by how steep the plane is against its side */
    const b = q.r2 || 0, m = (q.r - b) / q.h, za = -h + q.r / m, s = Math.sign(a[2]) || 1, D = up ? 0 : (dist * s) / c, e = Math.abs(m) * tan, H = Math.abs(za - D), tip = up ? Math.abs(dist) < 1e-6 * q.r : H < 1e-6 * q.h;
    if (level) { const zz = D, r = q.r + (b - q.r) * (zz + h) / q.h; th = 'วงกลม'; k = 'circle'; area = Math.PI * r * r; } else if (tip) { th = b ? 'รูปสี่เหลี่ยมคางหมู' : 'รูปสามเหลี่ยมหน้าจั่ว'; k = 'poly'; } else if (Math.abs(e - 1) < 4e-3) { th = 'รูปพาราโบลา'; k = 'parabola'; } else if (e > 1) { th = 'รูปไฮเพอร์โบลา'; k = 'hyperbola'; } else if (free) { const x = Math.abs(m) * H / (1 - e * e); th = 'วงรี'; k = 'ellipse'; area = Math.PI * x * x * Math.sqrt(1 - e * e) / c; } else { th = 'ส่วนของวงรี'; k = 'part'; } }
  return { loops: raw, area, th, k };
}

/* ---------- unfolding: t from 0 (closed) to 1 (flat). Faces in the part's own frame: P a flat outline, or Q the pieces of a bent sheet with
   L its outline; n where the reader looks from when it is flat, up which way is up there ---------- */
const sgNets = (q) => !!q && ['box', 'cyl', 'cone', 'pyr', 'prism'].includes(q.k);
const sgSpin = (p, o, u, a) => { const v = sgSub(p, o), c = Math.cos(a), s = Math.sin(a); return sgAdd(o, sgAdd(sgAdd(sgMul(v, c), sgCross(u, v), s), u, sgDot(u, v) * (1 - c))); };
function sgNet(q, t) {
  const h = q.h / 2, out = [];
  if (q.k === 'pyr') { /* the sides fall outwards on to the plane of the base */
    const P = sgReg(q.n, q.a).map((p) => [p[0], p[1], -h]), top = [0, 0, h], w = (Math.PI - Math.atan2(q.h, sgApo(q))) * t; out.push({ P, th: 'ฐาน' });
    P.forEach((a, i) => { const b = P[(i + 1) % q.n]; out.push({ P: [a, b, sgSpin(top, a, sgUnit(sgSub(b, a)), w)], th: 'หน้าข้าง' }); }); return { faces: out, n: [0, 0, 1], up: [-1, 0, 0] };
  }
  if (q.k === 'box' || q.k === 'prism') { /* the sides open into one row, the two ends stay on the first one */
    const O = q.k === 'box' ? [[q.w / 2, -q.l / 2], [q.w / 2, q.l / 2], [-q.w / 2, q.l / 2], [-q.w / 2, -q.l / 2]] : sgOutline(q), n = O.length, nr = (i) => { const a = O[i], b = O[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, l]; };
    let r0 = -1, best = -1e9; for (let i = 0; i < n; i++) { const m = nr(i), c = O[i][0] * m[0] + O[i][1] * m[1]; if (O.some((p) => p[0] * m[0] + p[1] * m[1] > c + 1e-9)) continue; const s = m[0] + 1e-3 * m[2] - 1e-6 * i; if (s > best) { best = s; r0 = i; } } if (r0 < 0) r0 = 0;
    const N0 = nr(r0), dir0 = Math.atan2(O[(r0 + 1) % n][1] - O[r0][1], O[(r0 + 1) % n][0] - O[r0][0]), wall = (a, b) => ({ P: [[a[0], a[1], -h], [b[0], b[1], -h], [b[0], b[1], h], [a[0], a[1], h]], th: 'หน้าข้าง' }); out.push(wall(O[r0], O[(r0 + 1) % n]));
    const R = Math.floor(n / 2), bend = (i) => { const a = nr((i + n - 1) % n), b = nr(i); return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]); };
    let p = O[(r0 + 1) % n], d = dir0; for (let k = 1; k <= R; k++) { const i = (r0 + k) % n, l = nr(i)[2]; d += bend(i) * (1 - t); const e = [p[0] + l * Math.cos(d), p[1] + l * Math.sin(d)]; out.push(wall(p, e)); p = e; }
    p = O[r0]; d = dir0; for (let k = 1; k <= n - 1 - R; k++) { const i = (r0 - k + n) % n, l = nr(i)[2]; d -= bend((i + 1) % n) * (1 - t); const e = [p[0] - l * Math.cos(d), p[1] - l * Math.sin(d)]; out.push(wall(e, p)); p = e; }
    const A = O[r0], u = [Math.cos(dir0), Math.sin(dir0), 0]; for (const e of [1, -1]) out.push({ P: (e > 0 ? O : O.slice().reverse()).map((v) => sgSpin([v[0], v[1], e * h], [A[0], A[1], e * h], u, e * t * Math.PI / 2)), th: 'ฐาน' });
    return { faces: out, n: [N0[0], N0[1], 0], up: [0, 0, 1] };
  }
  const N = 60, disc = (r, z, x, spin) => { const P = []; for (let i = 0; i < N; i++) { const a = SG_TAU * i / N; P.push(spin([r * Math.cos(a), r * Math.sin(a), z])); } out.push({ P, th: 'ฐาน', round: 1 }); };
  if (q.k === 'cyl') {
    const r = q.r, k = (1 - t) / r, at = (u, z) => (k < 1e-6 ? [r, u, z] : [r - (1 - Math.cos(k * u)) / k, Math.sin(k * u) / k, z]), Q = [], L = [], M = []; for (let i = 0; i < N; i++) { const a = Math.PI * r * (2 * i / N - 1), b = Math.PI * r * (2 * (i + 1) / N - 1); Q.push([at(a, -h), at(b, -h), at(b, h), at(a, h)]); L.push(at(a, -h)); M.push(at(a, h)); }
    L.push(at(Math.PI * r, -h)); M.push(at(Math.PI * r, h)); out.push({ Q, L: L.concat(M.reverse()), th: 'ผิวข้าง' }); for (const e of [1, -1]) disc(r, e * h, 0, (p) => sgSpin(p, [r, 0, e * h], [0, 1, 0], e * t * Math.PI / 2)); return { faces: out, n: [1, 0, 0], up: [0, 0, 1] };
  }
  /* a cone: its side is part of a wider and wider cone, that ends flat; the line in front stays where it is */
  const flip = (q.r2 || 0) > q.r, r1 = flip ? q.r2 : q.r, r2 = flip ? q.r : q.r2 || 0, S = Math.hypot(q.h, r1 - r2), al = Math.asin((r1 - r2) / S), s1 = r1 / Math.sin(al), s0 = r2 / Math.sin(al), Phi = SG_TAU * Math.sin(al), a2 = al + t * (Math.PI / 2 - al), apex = [0, 0, -h + s1 * Math.cos(al)], g = [Math.sin(al), 0, -Math.cos(al)], nn = [Math.cos(al), 0, Math.sin(al)], ax = sgAdd(sgMul(g, Math.cos(a2)), nn, -Math.sin(a2)), e = sgUnit(sgAdd(g, ax, -Math.cos(a2)));
  const fl = (p) => (flip ? [p[0], -p[1], -p[2]] : p), at = (s, u) => { const th = u / Math.sin(a2); return fl(sgAdd(apex, sgAdd(sgAdd(sgMul(ax, s * Math.cos(a2)), e, s * Math.sin(a2) * Math.cos(th)), [0, 1, 0], s * Math.sin(a2) * Math.sin(th)))); }, Q = [], L = [], M = [];
  for (let i = 0; i <= N; i++) { const u = Phi * (i / N - 0.5); L.push(at(s1, u)); M.push(at(s0, u)); if (i) Q.push(s0 > 1e-9 ? [L[i - 1], L[i], M[i], M[i - 1]] : [L[i - 1], L[i], M[i]]); } out.push({ Q, L: L.concat(s0 > 1e-9 ? M.reverse() : [M[0]]), th: 'ผิวข้าง' });
  disc(r1, -h, 0, (p) => fl(sgSpin(p, [r1, 0, -h], [0, 1, 0], -t * (Math.PI / 2 + al)))); if (r2 > 1e-9) disc(r2, h, 0, (p) => fl(sgSpin(p, [r2, 0, h], [0, 1, 0], t * (Math.PI / 2 - al)))); return { faces: out, n: fl(nn), up: fl(sgMul(g, -1)) };
}

/* ---------- standing on each other ---------- */
/* how high the parts below (x, y) reach under z, or the floor */
function sgUnder(L, i, x, y, z) { let top = 0; L.forEach((B, j) => { if (j === i) return; for (const [a, b] of B.ray([x, y, 0], [0, 0, 1])) if (b > top && (z == null || a < z)) top = b; }); return top; }
/* part i put down where it is: on what is below its middle */
function sgRest(parts, i) { const L = parts.map((q) => sgBody(q, 24)), B = L[i], q = parts[i], z = sgUnder(L, i, q.at[0], q.at[1]); return Object.assign({}, q, { at: [q.at[0], q.at[1], q.at[2] + z - B.bb[0][2]] }); }
/* one size of part i, its foot staying where it is; what stands on it goes up or down with its top */
function sgResize(parts, i, key, v) {
  const L = parts.map((q) => sgBody(q, 24)), A = L[i], q = sgSet(parts[i], key, v), N = sgBody(q, 24); q.at = [q.at[0], q.at[1], q.at[2] + A.bb[0][2] - N.bb[0][2]]; const up = N.bb[1][2] + A.bb[0][2] - N.bb[0][2] - A.bb[1][2], out = parts.slice(); out[i] = q; if (Math.abs(up) < 1e-9) return out;
  const seen = new Set([i]), go = (j) => { L.forEach((B, k) => { if (seen.has(k)) return; const p = B.at, J = L[j]; if (Math.abs(B.bb[0][2] - J.bb[1][2]) < 1e-3 * (J.rad + B.rad) && p[0] >= J.bb[0][0] - 1e-6 && p[0] <= J.bb[1][0] + 1e-6 && p[1] >= J.bb[0][1] - 1e-6 && p[1] <= J.bb[1][1] + 1e-6) { seen.add(k); out[k] = Object.assign({}, parts[k], { at: [p[0], p[1], p[2] + up] }); go(k); } }); }; go(i); return out;
}
function sgSet(q, key, v) {
  const o = Object.assign({}, q, { at: q.at.slice() }); if (key === 'px' || key === 'py') { const i = key === 'px' ? 0 : 1, k = sgClamp(+v || 1, 0.01, SG_BIG) / (sgSpan(q.p, i) || 1); o.p = q.p.map((p) => (i ? [p[0], p[1] * k] : [p[0] * k, p[1]])); } else o[key] = v; return sgPart(o, 0) || q;
}

/* ---------- the data of a box, made safe: it may come from another device ---------- */
const sgNum = (v, d, a, b) => { v = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? +v : NaN; return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; }, sgR = (v) => Math.round(v * 1e6) / 1e6, sgV3 = (v, d, m) => (Array.isArray(v) && v.length >= 3 ? [0, 1, 2].map((i) => sgR(sgNum(v[i], d[i], -m, m))) : d.slice());
const sgTxt = (s, n) => (typeof s === 'string' ? s.replace(/[<>\u0000-\u001f\u2190-\u21ff]/g, '').trim().slice(0, n) : '');
function sgOut(p) {
  if (!Array.isArray(p)) return null; let P = []; for (const v of p.slice(0, SG_PTS)) { if (!Array.isArray(v)) return null; const a = sgNum(v[0], NaN, -SG_BIG, SG_BIG), b = sgNum(v[1], NaN, -SG_BIG, SG_BIG); if (!isFinite(a) || !isFinite(b)) return null; P.push([a, b]); }
  const m = Math.max(sgSpan(P.length ? P : [[0, 0]], 0), sgSpan(P.length ? P : [[0, 0]], 1)); P = P.filter((a, i) => { const b = P[(i + 1) % P.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-4 * m; }); if (P.length < 3 || sgSelf(P)) return null; const A = sgArea2(P); if (Math.abs(A) < 1e-4 * m * m) return null; if (A < 0) P.reverse();
  const c = [0, 1].map((i) => (Math.max(...P.map((v) => v[i])) + Math.min(...P.map((v) => v[i]))) / 2); return P.map((v) => [sgR(v[0] - c[0]), sgR(v[1] - c[1])]);
}
function sgPart(q, i) {
  if (!q || typeof q !== 'object' || typeof q.k !== 'string' || !Object.prototype.hasOwnProperty.call(SGK, q.k)) return null; const D = SGK[q.k].def, o = { id: /^[\w-]{1,16}$/.test(q.id || '') ? String(q.id) : 'p' + (i + 1), k: q.k, at: sgV3(q.at, [0, 0, 0], SG_BIG), rot: sgV3(q.rot, [0, 0, 0], 360) }, L = (k) => sgR(sgNum(q[k], D[k], 0.01, SG_BIG));
  if (q.k === 'box') { o.l = L('l'); o.w = L('w'); o.h = L('h'); } else if (q.k === 'sph') o.r = L('r'); else if (q.k === 'pyr' || q.k === 'prism') { const p = q.k === 'prism' && q.p ? sgOut(q.p) : null; if (p) o.p = p; else { o.n = Math.round(sgNum(q.n, D.n, 3, 12)); o.a = L('a'); } o.h = L('h'); } else { o.r = L('r'); o.h = L('h'); if (q.k === 'tube') o.ri = sgR(Math.min(o.r * 0.98, L('ri'))); else if (q.k === 'cone') { const b = sgR(sgNum(q.r2, 0, 0, SG_BIG)); if (b > 0) o.r2 = b; } }
  o.c = /^#[0-9a-f]{6}$/i.test(q.c || '') ? q.c.toUpperCase() : ''; if (sgNum(q.op, 1, 0, 1) < 0.9) o.op = 0.4; return o;
}
function sgClean(s) {
  s = s && typeof s === 'object' ? s : {}; const o = { v: 1, unit: SG_UNITS.includes(s.unit) ? s.unit : 'cm', parts: [] }, ids = new Set();
  for (const q of (Array.isArray(s.parts) ? s.parts : []).slice(0, SG_MAX)) { const p = sgPart(q, o.parts.length); if (!p) continue; while (ids.has(p.id)) p.id = 'p' + (ids.size + 1) + (ids.has('p' + (ids.size + 1)) ? 'x' + ids.size : ''); ids.add(p.id); o.parts.push(p); }
  const A = s.ax; if (A && typeof A === 'object') { o.ax = { L: sgNum(A.L, 4, 0.1, SG_BIG), k: ['pt', 'cyl', 'sph'].includes(A.k) ? A.k : '', p: sgV3(A.p, [2, 3, 2.5], SG_BIG) }; if (A.vec) o.ax.vec = 1; if (A.tick) o.ax.tick = 1; const n = sgTxt(A.n, 6); if (n) o.ax.n = n; }
  if (!o.parts.length && !o.ax) o.parts.push(sgPart({ k: 'box', l: 3, w: 3, h: 3, at: [0, 0, 1.5] }, 0));
  const C = s.cut; if (C && typeof C === 'object') { o.cut = { p: sgR(sgNum(C.p, 0, -SG_BIG, SG_BIG)), t: sgR(sgNum(C.t, 0, 0, 90)), a: sgR(sgNum(C.a, 0, -360, 360)) }; if (C.all) o.cut.all = 1; }
  const N = s.net; if (N && typeof N === 'object') { const q = o.parts.find((p) => p.id === N.id); if (sgNets(q)) o.net = { id: q.id, t: sgR(sgNum(N.t, 0, 0, 1)) }; }
  const M = s.marks; if (M && typeof M === 'object') { const m = {}; if (M.d) m.d = 1; if (M.l) m.l = 1; if (Array.isArray(M.p)) { const P = M.p.slice(0, 3).filter((v) => Array.isArray(v) && v.length >= 3 && v.every((x) => typeof x === 'number' && isFinite(x))).map((v) => sgV3(v, [0, 0, 0], 2 * SG_BIG)); if (P.length) m.p = P; } if (Object.keys(m).length) o.marks = m; }
  if (Array.isArray(s.view)) o.view = [sgR(sgNum(s.view[0], 30, -720, 720)), sgR(sgNum(s.view[1], 20, -90, 90)), sgR(sgNum(s.view[2], 1, 0.5, 5))];
  o.cw = sgR(sgNum(s.cw, 0, 0, 1e5)); o.as = sgR(sgNum(s.as, 0.8, 0.3, 2)); if (/^#[0-9a-f]{6}$/i.test(s.ink || '')) o.ink = s.ink.toUpperCase(); if (s.mark) o.mark = 1;
  return o;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { SGK, sgClean, sgPart, sgBody, sgSection, sgPlane, sgPick, sgSpots, sgNet, sgNets, sgVol, sgArea, sgFormula, sgAngle, sgDist, sgResize, sgRest, sgUnder, sgBounds, sgEars, sgFrame, sgArea2, sgDot, sgCross, sgSub, sgAdd, sgUnit, sgLen, sgSky, sgHalf, sgRot, sgTurn, sgSpan, sgName, sgLoops };

/* ---------- solids on the page (task 9.1). Switch "solid", part "solid"; the geometry is app/solidgeo.js.
   A box is { type: 'svg', svg: a still picture, solid: {...} (sgClean) }: where this part is missing, in a class, in a file and as a
   thumbnail the still picture is what is seen.

   How one picture is made: the faces by ordinary light WebGL (one small shader, no loops, nothing read back; one canvas serves all
   boxes and is copied to the canvas of the box when a fence says it is done, see rcPoll in recipe.js), or without WebGL by the plain
   canvas, far things first. Every line is then drawn by the plain canvas on top, sharp at any size: whether a piece of an edge is seen
   or lies behind is asked of the geometry (ray of sgBody), not of the picture. The still picture is the same drawing into an SVG.
   Nothing is drawn while nothing changes ---------- */
const SL_U = 50 /* page units to a centimetre, as the ruler (geo.js) has it */, SL_CAM = [22, 20, 1], SL_PAD = 24, SL_NB = '\u00A0', SL_BLUE = '#2F4BB8', SL_CUT = '#F9CD85', SL_MARK = '#C2571A';
const SL_COL = ['#D8E7FA', '#FBE5BC', '#D5EED6', '#FADADD', '#E6DDF7', '#CCEDEA', '#E6EAEF', '#FFFFFF'], SL_CNAME = ['ฟ้า', 'เหลือง', 'เขียว', 'ชมพู', 'ม่วง', 'เขียวน้ำทะเล', 'เทา', 'ขาว'];
const SLR = new Map(), SLT = { raf: 0, fr: 0 }, SLG = { gl: null, cv: null, no: false, lost: 0, gen: 0, job: null };
const slEl = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const slLow = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
/* numbers as a book writes them: at most two decimals, four digits that count when large */
const slN = (v) => { const a = Math.abs(v), r = a >= 1000 ? +v.toPrecision(5) : a >= 0.1 || !a ? Math.round(v * 100) / 100 : +v.toPrecision(2); return Math.abs(r) >= 1000 ? r.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(r).replace('-', '−'); };
const slSame = (v) => Math.abs(v - +slN(v).replace(/,/g, '').replace('−', '-')) < 1e-7 * Math.max(1, Math.abs(v));
const slUnit = (u, p) => SL_NB + u + (p === 3 ? '³' : p === 2 ? '²' : ''), slQ = (v, u, p) => slN(v) + slUnit(u, p);

/* ---------- where a point of the world is on the box ---------- */
function slView(cam, C, k, w, h) {
  const a = cam[0] * Math.PI / 180, b = cam[1] * Math.PI / 180, d = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)], R = [-Math.sin(a), Math.cos(a), 0], U = sgCross(d, R), K = k * cam[2];
  return { d, R, U, k: K, C, w, h, to(p) { const v = sgSub(p, C); return [w / 2 + K * sgDot(v, R), h / 2 - K * sgDot(v, U), sgDot(v, d)]; }, from(x, y) { return sgAdd(sgAdd(C, R, (x - w / 2) / K), U, (h / 2 - y) / K); } };
}
/* what is in the box: its parts ready for use, what they fill, and the plane that cuts */
function slReady(f, N) {
  const o = { f, L: f.parts.map((q) => sgBody(q, N)) }, P = []; if (f.net) { const i = f.parts.findIndex((q) => q.id === f.net.id), B = o.L[i]; o.net = sgNet(B.q, f.net.t); o.netB = B; for (const g of o.net.faces) { g.W = (g.Q || [g.P]).map((l) => l.map(B.W)); g.O = (g.L || g.P).map(B.W); P.push(...g.O); } }
  else for (const B of o.L) { if (B.q.k === 'sph') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const p = B.at.slice(); p[i] += s * B.q.r; P.push(p); } else P.push(...B.P); }
  if (f.ax && !f.net) { const l = f.ax.L; P.push([0, 0, 0], [l, 0, 0], [0, l, 0], [0, 0, l]); if (f.ax.k || f.ax.vec) P.push(f.ax.p); }
  const lo = [0, 1, 2].map((i) => Math.min(...P.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...P.map((p) => p[i]))); o.C = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2); o.R = Math.max(1e-6, ...P.map((p) => sgDist(p, o.C))); if (f.ax && !f.net) o.R = Math.max(o.R, ...['x', 'y', 'z'].map((_, i) => { const e = [0, 0, 0]; e[i] = f.ax.L * 1.12; return sgDist(e, o.C); }));
  if (f.parts.length === 1 && f.parts[0].k === 'sph' && !f.ax) o.R = f.parts[0].r;
  if (o.net) { const n = o.netB.dir(o.net.n), up = o.netB.dir(o.net.up), e = [sgCross(up, n), up, n].map((u) => Math.max(...P.map((p) => Math.abs(sgDot(sgSub(p, o.C), u))))); o.nX = Math.max(e[0], e[2]) + 1e-6; o.nY = Math.max(e[1], e[2]) + 1e-6; }
  if (f.cut && !f.net && o.L.length) { const b = sgBounds(o.L); o.cc = sgMid(b[0], b[1]); o.cr = Math.max(...o.L.map((B) => sgDist(B.at, o.cc) + B.rad)); o.pl = sgPlane(f.cut, o.cc); o.sec = o.L.map((B) => sgSection(B, o.pl.n, o.pl.d)); o.half = !f.cut.all; }
  return o;
}
/* pixels to a unit: as large as was drawn or chosen, smaller when it would not fit */
const slFit = (o, w, h) => { const m = o.nX ? Math.min((w / 2 - SL_PAD) / o.nX, (h / 2 - SL_PAD) / o.nY) : (Math.min(w, h) / 2 - SL_PAD) / o.R; return o.f.cw > 0 ? Math.min(w / o.f.cw, m) : m; };

/* ---------- two ways to put lines on something: a canvas, or the text of an SVG ---------- */
const slFont = (o) => (o.i ? 'italic ' : '') + (o.b ? '700 ' : '') + o.z + 'px ' + (o.i || o.s ? '"Times New Roman", serif' : 'Sarabun, "Noto Sans Thai", sans-serif');
let slMc = null; function slWide(t, o) { if (!slMc) slMc = document.createElement('canvas').getContext('2d'); slMc.font = slFont(o); return slMc.measureText(t).width; }
function slOnCanvas(c) {
  const path = (P) => { P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); }; c.lineJoin = c.lineCap = 'round';
  return { poly(LL, fill, al, edge) { c.beginPath(); for (const P of LL) { path(P); c.closePath(); } c.globalAlpha = al == null ? 1 : al; c.fillStyle = fill; c.fill('evenodd'); if (edge) { c.strokeStyle = edge === true ? fill : edge; c.lineWidth = edge === true ? 0.7 : 1.2; c.stroke(); } c.globalAlpha = 1; },
    line(LL, col, w, dash, al) { if (!LL.length) return; c.beginPath(); LL.forEach(path); c.strokeStyle = col; c.lineWidth = w; c.globalAlpha = al == null ? 1 : al; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; },
    dot(x, y, r, fill, st, w) { c.beginPath(); c.arc(x, y, r, 0, 6.3); if (fill) { c.fillStyle = fill; c.fill(); } if (st) { c.strokeStyle = st; c.lineWidth = w || 1.5; c.stroke(); } },
    text(t, x, y, o) { c.font = slFont(o); c.textAlign = o.a || 'center'; c.textBaseline = 'alphabetic'; if (o.halo) { c.lineWidth = o.z * 0.26; c.strokeStyle = o.halo; c.strokeText(t, x, y); } c.fillStyle = o.c; c.fillText(t, x, y); } };
}
function slOnSvg() {
  const out = [], n = (v) => String(Math.round(v * 10) / 10), path = (P, z) => P.map((p, i) => (i ? 'L' : 'M') + n(p[0]) + ' ' + n(p[1])).join('') + (z ? 'Z' : ''), al = (k, v) => (v == null || v >= 1 ? '' : ' ' + k + '="' + v + '"');
  return { out, poly(LL, fill, a, edge) { out.push('<path d="' + LL.map((P) => path(P, 1)).join('') + '" fill="' + fill + '" fill-rule="evenodd"' + al('opacity', a) + (edge ? ' stroke="' + (edge === true ? fill : edge) + '" stroke-width="' + (edge === true ? 0.7 : 1.2) + '" stroke-linejoin="round"' : '') + '/>'); },
    line(LL, col, w, dash, a) { if (LL.length) out.push('<path d="' + LL.map((P) => path(P)).join('') + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (dash ? ' stroke-dasharray="' + dash.join(' ') + '"' : '') + al('opacity', a) + '/>'); },
    dot(x, y, r, fill, st, w) { out.push('<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '" fill="' + (fill || 'none') + '"' + (st ? ' stroke="' + st + '" stroke-width="' + (w || 1.5) + '"' : '') + '/>'); },
    text(t, x, y, o) { const a = ' x="' + n(x) + '" y="' + n(y) + '" font-size="' + n(o.z) + '" font-family="' + (o.i || o.s ? 'Times New Roman, serif' : 'Sarabun, sans-serif') + '"' + (o.b ? ' font-weight="bold"' : '') + (o.i ? ' font-style="italic"' : '') + ((o.a || 'center') === 'center' ? ' text-anchor="middle"' : o.a === 'right' ? ' text-anchor="end"' : ''); if (o.halo) out.push('<text' + a + ' fill="none" stroke="' + o.halo + '" stroke-width="' + n(o.z * 0.26) + '" stroke-linejoin="round">' + esc(t) + '</text>'); out.push('<text' + a + ' fill="' + o.c + '">' + esc(t) + '</text>'); } };
}

/* ---------- colours ---------- lines in the ink that was drawn with, when it can be read on this paper */
function slPaper(f, framed) {
  const pg = S.page && S.page.paper, bg = framed ? '#FFFFFF' : pg === 'board' ? '#24352E' : pg === 'art' ? '#FBF8F1' : (PAPER_BG.find((x) => x[0] === curBg()) || PAPER_BG[0])[1], a = lum(bg), dark = a < 0.3, far = (c) => { const b = lum(c); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 3; };
  return { bg, dark, ink: f.ink && far(f.ink) ? f.ink : dark ? '#EEF1F5' : '#1B222C', soft: dark ? '#B9C4D2' : '#5A6675', on: '#1B222C', accent: dark ? '#9DB8FF' : SL_BLUE };
}
const slRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), slHex = (c) => '#' + c.map((v) => ('0' + Math.round(Math.min(255, Math.max(0, v))).toString(16)).slice(-2)).join('');
const slFace = (q, i) => slRgb(q.c || SL_COL[i % 6]);
/* the light comes over the reader's left shoulder and stays there when the figure turns */
const slLight = (v) => sgUnit(sgAdd(sgAdd(sgMul(v.R, -0.34), v.U, 0.62), v.d, 0.72)), slLit = (n, l) => 0.84 + 0.19 * Math.max(0, sgDot(n, l));

/* ---------- the faces with the plain canvas ---------- */
function slClipPoly(P, pl) { const s = P.map((p) => sgDot(pl.n, p) - pl.d), out = []; for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; if (s[i] <= 0) out.push(P[i]); if ((s[i] <= 0) !== (s[j] <= 0)) out.push(sgAdd(P[i], sgSub(P[j], P[i]), s[i] / (s[i] - s[j]))); } return out; }
/* which part is drawn first: where two of them share a piece of the picture, the one behind */
function slOrder(o, v) {
  const L = o.L, far = 4 * o.R + 10, S = L.map((B) => { const p = v.to(B.at), q = B.P.map(v.to), r = B.q.k === 'sph' ? B.q.r * v.k : 0; return r ? [p[0] - r, p[1] - r, p[0] + r, p[1] + r] : [Math.min(...q.map((x) => x[0])), Math.min(...q.map((x) => x[1])), Math.max(...q.map((x) => x[0])), Math.max(...q.map((x) => x[1]))]; });
  const after = L.map(() => new Set()), at = (B, x, y) => { let I = B.ray(sgAdd(v.from(x, y), v.d, far), sgMul(v.d, -1)); if (o.half) I = sgHalf(I, sgAdd(v.from(x, y), v.d, far), sgMul(v.d, -1), o.pl.n, o.pl.d); return I.length ? (I[0][0] + I[I.length - 1][1]) / 2 : null; };
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = S[i], b = S[j], x0 = Math.max(a[0], b[0]), y0 = Math.max(a[1], b[1]), x1 = Math.min(a[2], b[2]), y1 = Math.min(a[3], b[3]); if (x1 - x0 < 0.5 || y1 - y0 < 0.5) continue; let s = 0; for (let m = 0; m < 6 && !s; m++) for (let n = 0; n < 6 && !s; n++) { const x = x0 + (x1 - x0) * (m + 0.5) / 6, y = y0 + (y1 - y0) * (n + 0.5) / 6, p = at(L[i], x, y), q = p == null ? null : at(L[j], x, y); if (q != null && Math.abs(p - q) > 1e-6) s = p < q ? 1 : -1; } if (s > 0) after[i].add(j); else if (s < 0) after[j].add(i); }
  const rest = L.map((_, i) => i).sort((a, b) => v.to(L[a].at)[2] - v.to(L[b].at)[2]), out = []; while (rest.length) { let k = rest.findIndex((i) => ![...after[i]].some((j) => rest.includes(j))); if (k < 0) k = 0; out.push(rest.splice(k, 1)[0]); } return out;
}
function slSoft(P, o, v, pal) {
  const l = slLight(v), all = o.f.cut && !o.half, hot = slRgb(SL_CUT);
  for (const i of slOrder(o, v)) {
    const B = o.L[i], q = B.q, c = slFace(q, i), al = all ? 0.34 : q.op ? 0.42 : 1, tint = (n) => slHex(c.map((x) => x * slLit(n, l))), G = [];
    if (q.k === 'sph' && !o.half) { const p = v.to(B.at), r = q.r * v.k, m = al < 1 ? 1 : 24, lx = sgDot(l, v.R), ly = -sgDot(l, v.U); for (let j = 0; j < m; j++) { const t = j / m; P.dot(p[0] + lx * r * t * 0.72, p[1] + ly * r * t * 0.72, r * (1 - t) * (1 - 0.04 * t), al < 1 ? slHex(c.map((x) => x * 0.95 * al + 255 * (1 - al))) : slHex(c.map((x) => x * (0.82 + 0.22 * t)))); } }
    else {
      B.M.faces.forEach((f, k) => {
        if (f.flat) { const n = B.nf[k]; if (sgDot(n, v.d) <= 1e-9) return; let H = f.loops.map((L) => L.map((e) => B.P[e])); if (o.half) H = H.map((L) => slClipPoly(L, o.pl)).filter((L) => L.length > 2); if (H.length) G.push([H, tint(n), sgDot(H[0].reduce((a, p) => sgAdd(a, p, 1 / H[0].length), [0, 0, 0]), v.d), 1]); return; }
        const Q = f.Q, step = 1; for (let j = 0; j < Q.length; j += step) { const a = Q[j], b = Q[Math.min(j + step, Q.length) - 1], W = (step === 1 || b === a ? a : a.length === 3 ? (B.M.V[a[2]][2] > 0 ? [a[0], a[1], b[1], a[2]] : [a[0], a[1], b[2]]) : [a[0], a[1], b[1], b[2], a[2], a[3]]).map((e) => B.P[e]); const n = B.dir(f.nf(B.loc(sgMid(W[0], W[1])))); if (sgDot(n, v.d) <= 1e-3) continue; const H = o.half ? slClipPoly(W, o.pl) : W; if (H.length > 2) G.push([[H], tint(n), sgDot(H[0], v.d), 0]); }
      });
      if (q.k === 'tube' || q.p) G.sort((a, b) => a[2] - b[2]); for (const [H, col, , flat] of G) P.poly(H.map((L) => L.map(v.to)), col, al, al === 1 && !flat ? true : null);
    }
    if (o.half && o.sec[i] && sgDot(o.pl.n, v.d) > 0) P.poly(o.sec[i].loops.map((L) => L.map(v.to)), slHex(hot.map((x) => x * slLit(o.pl.n, l))));
  }
}

/* ---------- the faces with WebGL ---------- */
const SL_V = `attribute vec3 aP,aN,aC;uniform vec4 uX,uY,uZ;varying vec3 vP,vN,vC;void main(){vP=aP;vN=aN;vC=aC;vec4 p=vec4(aP,1.);gl_Position=vec4(dot(uX,p),dot(uY,p),dot(uZ,p),1.);}`;
const SL_F = `varying vec3 vP,vN,vC;uniform vec4 uK;uniform vec3 uL,uD;uniform float uA;
void main(){if(dot(uK.xyz,vP)>uK.w)discard;vec3 n=normalize(vN);if(dot(n,uD)<0.)n=-n;gl_FragColor=vec4(min(vC*(.84+.19*max(0.,dot(n,uL))),1.)*uA,uA);}`;
function slGL() {
  const G = SLG; if (G.gl || G.no) return G.gl; const cv = document.createElement('canvas'), o = { antialias: true, depth: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }; cv.width = cv.height = 16; let gl = null, g2 = false;
  try { if (!window.__slNoGL && G.lost < 3) { gl = cv.getContext('webgl2', o); g2 = !!gl; gl = gl || cv.getContext('webgl', o); } } catch (e) { gl = null; } if (!gl) { G.no = true; return null; }
  try {
    const pre = 'precision ' + (gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision > 0 ? 'highp' : 'mediump') + ' float;\n', p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, SL_V], [gl.FRAGMENT_SHADER, pre + SL_F]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
    ['aP', 'aN', 'aC'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link'); G.p = p; G.u = {}; for (const n of ['uX', 'uY', 'uZ', 'uK', 'uL', 'uD', 'uA']) G.u[n] = gl.getUniformLocation(p, n); G.b = gl.createBuffer(); G.c = gl.createBuffer(); G.key = null;
  } catch (e) { G.no = true; G.why = String(e && e.message).slice(0, 160); return null; }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (G.cv !== cv) return; G.gl = G.cv = G.job = null; G.lost++; for (const r of SLR.values()) r.need = 1; slKick(); });
  G.g2 = g2; G.cv = cv; G.gen++; return (G.gl = gl);
}
/* nine numbers to a point: place, direction, colour */
function slTris(B, col) {
  const M = B.M, A = new Float32Array(M.T.length * 27); let o = 0; M.T.forEach((t, k) => { const f = M.faces[M.F[k]], W = t.map((i) => B.P[i]), n = f.flat ? B.nf[M.F[k]] : null, tip = !f.flat && B.q.k === 'cone' ? t.findIndex((i) => Math.hypot(M.V[i][0], M.V[i][1]) < 1e-9) : -1; W.forEach((p, j) => { const m = n || B.dir(f.nf(j === tip ? sgMid(M.V[t[(j + 1) % 3]], M.V[t[(j + 2) % 3]]) : M.V[t[j]])); A[o++] = p[0]; A[o++] = p[1]; A[o++] = p[2]; A[o++] = m[0]; A[o++] = m[1]; A[o++] = m[2]; for (let c = 0; c < 3; c++) A[o++] = col[c] / 255; }); }); return A;
}
function slCaps(o) {
  const out = [], n = o.pl.n, col = slRgb(SL_CUT).map((x) => x / 255); o.sec.forEach((s) => { if (!s) return; const P = [].concat(...s.loops), T = []; if (s.loops.length === 1 && s.k !== 'poly') { const c = P.reduce((a, p) => sgAdd(a, p, 1 / P.length), [0, 0, 0]); P.forEach((p, i) => T.push(c, p, P[(i + 1) % P.length])); } else { const [u, w] = sgFrame(n), F = (L) => L.map((p) => [sgDot(p, u), sgDot(p, w)]), LL = s.loops.map(F); let k = 0; const nest = LL.length > 1 && LL.every((L, i) => !i || sgIn2(LL[0], L[0][0], L[0][1]) || sgIn2(L, LL[0][0][0], LL[0][0][1])); if (nest) { const I = s.loops.slice().sort((a, b) => Math.abs(sgArea2(F(b))) - Math.abs(sgArea2(F(a)))), Q = [].concat(...I); for (const t of sgEars(I.map(F))) T.push(...t.map((i) => Q[i])); } else LL.forEach((L, i) => { for (const t of sgEars([L])) T.push(...t.map((j) => s.loops[i][j])); k += L.length; }); } for (const p of T) out.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2]); });
  return new Float32Array(out);
}
function slSend(gl, r, o, v, px) {
  const G = SLG, pw = Math.round(v.w * px), ph = Math.round(v.h * px), f = o.f, all = f.cut && !o.half, key = r.id + '|' + r.pk; if (G.cv.width < pw || G.cv.height < ph) { G.cv.width = Math.max(G.cv.width, pw); G.cv.height = Math.max(G.cv.height, ph); }
  gl.viewport(0, 0, pw, ph); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(G.p);
  const at = () => { for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, 12 * i); } }, u = G.u, ax = (a, s) => [a[0] * s, a[1] * s, a[2] * s, -sgDot(a, v.C) * s], l = slLight(v), deep = 1 / (2.2 * o.R + 1e-6);
  gl.bindBuffer(gl.ARRAY_BUFFER, G.b); if (G.key !== key) { const L = o.L.map((B, i) => B.gl || (B.gl = slTris(B, slFace(B.q, i)))), A = new Float32Array(L.reduce((a, x) => a + x.length, 0)); let k = 0; G.at = L.map((x) => { A.set(x, k); k += x.length; return [(k - x.length) / 9, x.length / 9]; }); gl.bufferData(gl.ARRAY_BUFFER, A, gl.DYNAMIC_DRAW); G.key = key; } at();
  gl.uniform4fv(u.uX, ax(v.R, 2 * v.k / v.w)); gl.uniform4fv(u.uY, ax(v.U, 2 * v.k / v.h)); gl.uniform4fv(u.uZ, ax(v.d, -deep)); gl.uniform3fv(u.uL, l); gl.uniform3fv(u.uD, v.d); gl.uniform4f(u.uK, ...(o.half ? [...o.pl.n, o.pl.d] : [0, 0, 0, 1])); gl.uniform1f(u.uA, 1);
  gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW); const thin = []; o.L.forEach((B, i) => { if (all || B.q.op) thin.push([sgDot(sgSub(B.at, v.C), v.d), i]); else gl.drawArrays(gl.TRIANGLES, ...G.at[i]); });
  if (o.half) { const A = slCaps(o); if (A.length) { gl.disable(gl.CULL_FACE); gl.uniform4f(u.uK, 0, 0, 0, 1); gl.bindBuffer(gl.ARRAY_BUFFER, G.c); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STREAM_DRAW); at(); gl.drawArrays(gl.TRIANGLES, 0, A.length / 9); gl.enable(gl.CULL_FACE); gl.uniform4f(u.uK, ...o.pl.n, o.pl.d); gl.bindBuffer(gl.ARRAY_BUFFER, G.b); at(); } }
  gl.depthMask(false); gl.uniform1f(u.uA, all ? 0.34 : 0.42); thin.sort((a, b) => a[0] - b[0]).forEach(([, i]) => gl.drawArrays(gl.TRIANGLES, ...G.at[i])); gl.depthMask(true);
  G.job = { r, o, v, pw, ph, px, fr: SLT.fr, t: performance.now(), s: G.g2 ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null }; gl.flush();
}
/* is the picture that was sent there? then it goes to its box, with its lines */
function slDone() {
  const G = SLG, J = G.job, gl = G.gl; if (!J) return true; if (!gl || gl.isContextLost()) { G.job = null; return true; } const late = performance.now() - J.t > 4000; if (J.s ? !late && gl.clientWaitSync(J.s, 0, 0) === gl.TIMEOUT_EXPIRED : SLT.fr - J.fr < 2) return false; if (J.s) gl.deleteSync(J.s); G.job = null; if (late) { G.no = true; G.gl = null; J.r.need = 1; return true; }
  const r = J.r, cv = r.cv; if (!cv || !cv.isConnected) return true; const c = slCanvas(r, J.v.w, J.px); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(G.cv, 0, G.cv.height - J.ph, J.pw, J.ph, 0, 0, J.pw, J.ph); c.setTransform(J.px, 0, 0, J.px, 0, 0); slOver(slOnCanvas(c), J.o, J.v, r.pal, r); r.how = 'webgl'; r.shown++; return true;
}
function slCanvas(r, w, px) { const cv = r.cv, a = Math.round(w * px), b = Math.round(w * r.f.as * px); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, a, b); return c; }

/* ---------- the lines ----------
   a piece of an edge is seen (0), lies behind the part it belongs to or behind something that is seen through (1, dashed), or behind
   another part (2, not drawn) */
function slState(o, v, p, i, out, far) {
  const all = o.f.cut && !o.half; let s = 0; const B = o.L[i], e = 3e-3 * (B ? B.rad : o.R), a = out || (B ? sgUnit(sgSub(p, B.at)) : v.d), P = sgAdd(p, a, (far ? 0.9 : 0.36) * e);
  for (let j = 0; j < o.L.length; j++) { const A = o.L[j], w = sgSub(P, A.at), t = sgDot(w, v.d), h = sgDot(w, w) - t * t; if (h > A.rad * A.rad * 1.0001 || t > A.rad) continue; let I = A.ray(P, v.d); if (o.half) I = sgHalf(I, P, v.d, o.pl.n, o.pl.d); if (!I.some(([x, y]) => y - Math.max(0, x) > e)) continue; const k = j === i || all || A.q.op ? 1 : 2; if (k > s) s = k; if (s === 2) break; }
  return s;
}
/* a line of the world cut into runs of one state: put(state, screen points) */
function slRuns(o, v, L, i, put, out, far) {
  let run = [], st = -1; const say = (p) => (o.half && !out && sgDot(o.pl.n, p) > o.pl.d + 1e-6 * o.R ? 3 : slState(o, v, p, i, out, far)), add = (p, s, a) => { if (s !== st) { if (run.length > 1) put(st, run); run = [v.to(a)]; st = s; } run.push(v.to(p)); };
  for (let j = 0; j + 1 < L.length; j++) {
    const a = L[j], b = L[j + 1], A = v.to(a), Z = v.to(b), n = Math.max(1, Math.min(90, Math.ceil(Math.hypot(Z[0] - A[0], Z[1] - A[1]) / 7))), at = (t) => sgAdd(a, sgSub(b, a), t); let p0 = a, s0 = say(at(0.5 / n));
    for (let m = 0; m < n; m++) { const s1 = m + 1 < n ? say(at((m + 1.5) / n)) : s0; if (s1 === s0) { if (m === n - 1 || n === 1) add(b, s0, p0); continue; } let lo = (m + 0.5) / n, hi = (m + 1.5) / n; for (let k = 0; k < 6; k++) { const q = (lo + hi) / 2; if (say(at(q)) === s0) lo = q; else hi = q; } const p = at((lo + hi) / 2); add(p, s0, p0); p0 = p; s0 = s1; if (m === n - 2) { add(b, s0, p0); break; } }
  }
  if (run.length > 1) put(st, run);
}
const slDash = (tk) => [6.5 * tk, 5 * tk];
function slArrow(P, a, b, col, w) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 2) return; const u = (b[0] - a[0]) / l, z = (b[1] - a[1]) / l, h = Math.min(4.6 * w + 3, l * 0.6), g = h * 0.42; P.poly([[[b[0], b[1]], [b[0] - u * h - z * g, b[1] - z * h + u * g], [b[0] - u * h * 0.78, b[1] - z * h * 0.78], [b[0] - u * h + z * g, b[1] - z * h - u * g]]], col); }

/* everything that is lines and letters; r null: the still picture */
function slOver(P, o, v, pal, r) {
  const f = o.f, tk = r ? r.tk : 1, z = 17 * tk, w0 = 2 * Math.max(1, tk * 0.85), taken = [], sel = r && r.sel >= 0 && !f.net ? r.sel : -1, D = slDash(tk); if (r) r.hd = [];
  const put = (t, x, y, q) => { const ww = slWide(t, q), hh = q.z * 0.62; x = Math.min(v.w - ww / 2 - 3, Math.max(ww / 2 + 3, x)); y = Math.min(v.h - 4, Math.max(hh + 4, y + hh / 2)); taken.push([x - ww / 2, y - hh, x + ww / 2, y + 3]); P.text(t, x, y, q); }, free = (t, x, y, q) => { const ww = slWide(t, q) / 2 + 2, hh = q.z * 0.36; return !taken.some((b) => x + ww > b[0] && x - ww < b[2] && y + hh > b[1] && y - hh < b[3]); };
  if (f.net) { slNetDraw(P, o, v, pal, w0, put, z); return; }
  const cen = v.to(o.C), G = [], H = [], pl = o.pl, V = o.L.map(() => []);
  /* the plane that cuts: a sheet a little larger than the figure, behind the lines */
  let sheet = null; if (pl) { const [a, b] = sgFrame(pl.n), q = 1.12, X = [0, 0, 0, 0]; o.L.forEach((B) => { const e = (u) => { let m = -1e9, n = 1e9; const pts = B.q.k === 'sph' ? [sgAdd(B.at, u, B.q.r), sgAdd(B.at, u, -B.q.r)] : B.P; for (const p of pts) { const s = sgDot(sgSub(p, pl.c), u); m = Math.max(m, s); n = Math.min(n, s); } return [n, m]; }, x = e(a), y = e(b); X[0] = Math.min(X[0], x[0]); X[1] = Math.max(X[1], x[1]); X[2] = Math.min(X[2], y[0]); X[3] = Math.max(X[3], y[1]); }); sheet = [[X[0], X[2]], [X[1], X[2]], [X[1], X[3]], [X[0], X[3]]].map(([s, t]) => sgAdd(sgAdd(pl.c, a, s * q), b, t * q)); if (!o.half) o.sec.forEach((s) => { if (s) P.poly(s.loops.map((L) => L.map(v.to)), SL_CUT, 0.86); }); P.poly([sheet.map(v.to)], pal.accent, 0.09); }
  o.L.forEach((B, i) => { const put1 = (s, R) => { if (s === 3) G.push(R); else if (s === 1) H.push(R); else if (s === 0) V[i].push(R); }, line = (L) => slRuns(o, v, L, i, put1); for (const e of B.M.E) line(e.p.map((k) => B.P[k])); for (const L of sgSky(B, v.d)) slRuns(o, v, L, i, put1, null, 1); });
  if (sheet) { const E = [[], []]; const Q = sheet.concat([sheet[0]]); slRuns(Object.assign({}, o, { half: false, f: Object.assign({}, f, { cut: null }) }), v, Q, -1, (s, R) => E[s ? 1 : 0].push(R), pl.n); P.line(E[1], pal.accent, 1.1, [3, 4], 0.45); P.line(E[0], pal.accent, 1.3, null, 0.75); }
  P.line(G, pal.soft, 1.1, null, 0.55); P.line(H, pal.soft, w0 * 0.72, D);
  o.L.forEach((B, i) => P.line(V[i], i === sel ? pal.accent : pal.ink, i === sel ? w0 * 1.25 : w0));
  if (pl) o.sec.forEach((s, i) => { if (!s) return; const A = [], C = []; for (const L of s.loops) slRuns(o, v, L.concat([L[0]]), i, (t, R) => (t === 0 ? A : C).push(R), pl.n); P.line(C, '#9A5B0B', 1.3, D); P.line(A, '#9A5B0B', w0); });
  if (f.ax) slAxes(P, o, v, pal, r, put, z, w0);
  /* the sizes: of all parts when asked for, else of the one that is chosen */
  o.L.forEach((B, i) => { if ((f.marks && f.marks.d) || i === sel) slSizes(P, o, v, pal, B, i, put, free, z, cen); });
  if (f.marks && f.marks.l) { let n = 0; for (const B of o.L) for (const c of B.M.C) { if (n > 25) break; const p = v.to(B.P[c]), m = v.to(B.at), l = Math.hypot(p[0] - m[0], p[1] - m[1]) || 1; put(String.fromCharCode(65 + n++), p[0] + (p[0] - m[0]) / l * 13 * tk, p[1] + (p[1] - m[1]) / l * 13 * tk, { z: z * 1.06, s: 1, c: pal.ink, halo: pal.bg }); } }
  if (f.marks && f.marks.p) slPoints(P, o, v, pal, put, z, w0);
  if (r) slKnobs(P, o, v, pal, r, sheet);
}
/* a size written beside the best of the lines that have it */
function slSizes(P, o, v, pal, B, i, put, free, z, cen) {
  const q = B.q, u = o.f.unit, m0 = v.to(B.at), T = { z, c: pal.ink, halo: pal.bg }, ld = B.ldir(v.R), h = Math.hypot(ld[0], ld[1]) || 1, rd = [ld[0] / h, ld[1] / h, 0], soft = pal.soft;
  for (const d of B.K.dims(q)) {
    const val = d.k === 'px' ? sgSpan(q.p, 0) : d.k === 'py' ? sgSpan(q.p, 1) : q[d.k], t = slQ(val, u); let L = d.L;
    if (d.side) { const R = sgSky(Object.assign({}, B, { q: Object.assign({}, q, { ri: q.r }) }), v.d); L = R.length ? R.sort((a, b) => v.to(sgMid(b[0], b[1]))[0] - v.to(sgMid(a[0], a[1]))[0]).slice(0, 2) : [[B.W([0, 0, -q.h / 2]), B.W([0, 0, q.h / 2])]]; }
    else L = L.map(([a, b, r, back]) => { if (b) return [B.W(a), B.W(b)]; const e = q.k === 'sph' ? v.R : B.dir(rd); return [B.W(a), sgAdd(B.W(a), e, back ? -r : r)]; });
    const can = L.map(([a, b], n) => { const A = v.to(a), Z = v.to(b), l = Math.hypot(Z[0] - A[0], Z[1] - A[1]), m = [(A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2], N = l > 1 ? [-(Z[1] - A[1]) / l, (Z[0] - A[0]) / l] : [0, -1]; let sg = N[0] * (m[0] - m0[0]) + N[1] * (m[1] - m0[1]); if (d.in) sg = N[1] || -N[0]; if (sg < 0) { N[0] = -N[0]; N[1] = -N[1]; } const see = slState(o, v, sgMid(a, b), i); return { a, b, A, Z, m, N, l, sc: (d.in ? (see ? 0 : 60) : Math.hypot(m[0] - m0[0], m[1] - m0[1]) + (see ? -400 : 0) + 0.2 * (m[1] - m0[1])) - n * 1e-3 }; }).filter((x) => x.l > 6).sort((a, b) => b.sc - a.sc); if (!can.length) continue;
    const c = can[0]; if (d.in) { P.line([[c.A, c.Z]], soft, 1.3, slDash(z / 17)); P.dot(c.A[0], c.A[1], 2.1, soft); if (d.sq) { const g = Math.min(11, c.l * 0.25), e = B.dir(q.p ? [1, 0, 0] : rd), y = v.to(sgAdd(c.a, e, g / v.k)), k = v.to(sgAdd(c.a, sgUnit(sgSub(c.b, c.a)), g / v.k)); P.line([[y, [y[0] + k[0] - c.A[0], y[1] + k[1] - c.A[1]], k]], soft, 1.1); } }
    const ww = slWide(t, T) / 2, spots = (d.sq ? [0.32, 0.2, 0.45, 0.6, 0.75] : [0.5, 0.36, 0.64, 0.25, 0.75]).map((k) => { const x = c.A[0] + (c.Z[0] - c.A[0]) * k, y = c.A[1] + (c.Z[1] - c.A[1]) * k, e = 6 + Math.abs(c.N[0]) * ww + Math.abs(c.N[1]) * z * 0.42; return [x + c.N[0] * e, y + c.N[1] * e]; }), at = spots.find((p) => free(t, p[0], p[1], T)) || spots[0]; put(t, at[0], at[1], T);
  }
}
/* the name of a vector: a letter with a half-headed harpoon over it */
function slVecName(P, put, t, x, y, z, col, halo) { const o = { z: z * 1.2, i: 1, c: col, halo }; put(t, x, y, o); const w = slWide(t, o), a = y - z * 0.72, l = x - w / 2 - 1, e = x + w / 2 + 3; P.line([[[l, a], [e, a], [e - 6 * z / 17, a - 4.5 * z / 17]]], col, 1.6); }
function slStep(L) { const a = Math.pow(10, Math.floor(Math.log10(L))), m = L / a; return m >= 6 ? a : m >= 3 ? a / 2 * (m >= 5 ? 2 : 1) : m >= 2 ? a / 2 : a / 5; }
function slAxes(P, o, v, pal, r, put, z, w0) {
  const A = o.f.ax, l = A.L, D = slDash(z / 17), T = (t, p, dx, dy, x) => { const q = v.to(p); put(t, q[0] + dx * z / 17, q[1] + dy * z / 17, Object.assign({ z, c: pal.ink, halo: pal.bg }, x)); }, O = [0, 0, 0], o0 = v.to(O), run = (L, w, col, hid) => slRuns(Object.assign({}, o, { half: false }), v, L, -1, (s, R) => { if (s !== 2) P.line([R], s ? pal.soft : col || pal.ink, s ? w * 0.8 : w, s || hid ? D : null); });
  ['x', 'y', 'z'].forEach((n, i) => {
    const e = [0, 0, 0], b = [0, 0, 0]; e[i] = l; b[i] = -0.22 * l; const E = v.to(e), dx = E[0] - o0[0], dy = E[1] - o0[1], L = Math.hypot(dx, dy); run([O, b], 1.2, pal.soft, 1); if (L > 3) { const c = e.slice(); c[i] = l * (1 - Math.min(0.5, 8 / L)); run([O, c], w0); slArrow(P, o0, E, pal.ink, w0); }
    const u = L > 3 ? [dx / L, dy / L] : [0, -1]; T(n, e, u[0] * 14, u[1] * 14, { i: 1, z: z * 1.25 });
    if (L > 40) { const st = slStep(l), k = [-u[1], u[0]], side = i === 1 ? (k[1] > 0 ? 1 : -1) : (k[0] < 0 ? 1 : -1), Q = []; for (let t = st; t < l * 0.93; t += st) { const p = [0, 0, 0]; p[i] = t; const q = v.to(p); Q.push([[q[0] - k[0] * 3.5, q[1] - k[1] * 3.5], [q[0] + k[0] * 3.5, q[1] + k[1] * 3.5]]); if (A.tick && L * st / l > 24) put(slN(t), q[0] + k[0] * side * 14, q[1] + k[1] * side * 13, { z: z * 0.74, c: pal.soft, halo: pal.bg }); } P.line(Q, pal.ink, 1.3); }
  });
  { put('O', o0[0] - 12 * z / 17, o0[1] - 13 * z / 17, { z: z * 0.95, i: 1, c: pal.ink, halo: pal.bg }); }
  if (!A.k && !A.vec) return; const p = A.p, F = [p[0], p[1], 0], q = v.to(p), g = v.to(F), thin = 1.35, dash = (L) => P.line(L.map((X) => X.map(v.to)), pal.soft, thin, D), col = pal.accent, rho = Math.hypot(p[0], p[1]), R = sgLen(p), ph = Math.atan2(p[1], p[0]), arc = (c, a, b, u, w, s) => { const L = []; for (let i = 0; i <= 28; i++) { const t = a + (b - a) * i / 28; L.push(v.to(sgAdd(sgAdd(c, u, s * Math.cos(t)), w, s * Math.sin(t)))); } return L; }, half = (L) => L[L.length >> 1], beside = (t, L, m, c) => { const e = half(L), l2 = Math.hypot(e[0] - o0[0], e[1] - o0[1]) || 1; put(t, e[0] + (e[0] - o0[0]) / l2 * m, e[1] + (e[1] - o0[1]) / l2 * m, { z: z * 1.1, i: 1, c, halo: pal.bg }); };
  const midway = (t, a, b, m) => { const x = v.to(a), y = v.to(b), L = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1, n = [-(y[1] - x[1]) / L, (y[0] - x[0]) / L], s = n[0] * ((x[0] + y[0]) / 2 - o0[0]) + n[1] * ((x[1] + y[1]) / 2 - o0[1]) < -0.5 || (Math.abs(n[1]) > 0.3 && n[1] < 0 && m > 0) ? -1 : 1; put(t, (x[0] + y[0]) / 2 + n[0] * s * Math.abs(m), (x[1] + y[1]) / 2 + n[1] * s * Math.abs(m), { z: z * 1.15, i: 1, c: pal.ink, halo: pal.bg }); };
  if (A.k === 'pt' || !A.k) { if (A.k) { const [x, y, c] = p; dash([[[x, 0, 0], [x, y, 0], [0, y, 0]], [[0, 0, c], [x, 0, c], [x, y, c], [0, y, c], [0, 0, c]], [[x, 0, 0], [x, 0, c]], [[0, y, 0], [0, y, c]], [[x, y, 0], [x, y, c]]]); } }
  else if (A.k === 'cyl') { dash([[O, F], [p, [0, 0, p[2]]]]); P.line([[g, q]], pal.ink, 1.8); midway('r', O, F, 13); midway('z', F, p, 12); const a = arc(O, 0, ph, [1, 0, 0], [0, 1, 0], Math.min(0.32 * l, rho * 0.6 || 0.2 * l)); P.line([a], SL_MARK, 1.7); beside('φ', a, 13, SL_MARK); P.dot(g[0], g[1], 2.6, pal.ink); }
  else { const th = Math.acos(sgClamp(p[2] / (R || 1), -1, 1)), e = rho > 1e-9 ? [p[0] / rho, p[1] / rho, 0] : [1, 0, 0]; dash([[O, F], [F, p]]); if (!A.vec) P.line([[o0, q]], pal.ink, 1.9); midway('r', O, p, 13); const a = arc(O, 0, ph, [1, 0, 0], [0, 1, 0], Math.min(0.3 * l, rho * 0.6 || 0.2 * l)), b = arc(O, 0, th, [0, 0, 1], e, Math.min(0.34 * l, R * 0.55)); P.line([a, b], SL_MARK, 1.7); beside('φ', a, 13, SL_MARK); beside('θ', b, 13, SL_MARK); P.dot(g[0], g[1], 2.6, pal.ink); }
  if (A.vec) { const L = Math.hypot(q[0] - o0[0], q[1] - o0[1]); if (L > 6) { const k = 1 - Math.min(0.5, 10 / L); P.line([[o0, [o0[0] + (q[0] - o0[0]) * k, o0[1] + (q[1] - o0[1]) * k]]], col, 3); slArrow(P, o0, q, col, 3); const n = [(q[1] - o0[1]) / L, -(q[0] - o0[0]) / L], s = n[1] > 0 ? -1 : 1; slVecName(P, put, A.n || 'A', o0[0] + (q[0] - o0[0]) * (A.k === 'sph' ? 0.74 : 0.5) + n[0] * s * z, o0[1] + (q[1] - o0[1]) * (A.k === 'sph' ? 0.74 : 0.5) + n[1] * s * z, z, col, pal.bg); } } else P.dot(q[0], q[1], 4.2, pal.ink);
  const t = A.k === 'cyl' || A.k === 'sph' ? 'P' : (A.vec && !A.k ? '' : 'P') + '(' + p.map(slN).join(', ') + ')'; put(t, q[0] + (slWide(t, { z }) / 2 + 8), q[1] - 10 * z / 17, { z, c: pal.ink, halo: pal.bg });
}
/* the points that were tapped: a length between two, an angle between three */
function slPoints(P, o, v, pal, put, z, w0) {
  const L = o.f.marks.p, Q = L.map(v.to), u = o.f.unit; if (L.length > 1) P.line([Q], SL_MARK, w0 * 1.15);
  if (L.length === 2) { const [a, b] = Q, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], s = n[1] > 0 ? -1 : 1, t = slQ(sgDist(L[0], L[1]), u); put(t, (a[0] + b[0]) / 2 + n[0] * s * (8 + Math.abs(n[0]) * slWide(t, { z }) / 2 + 5), (a[1] + b[1]) / 2 + n[1] * s * 13, { z, b: 1, c: SL_MARK, halo: pal.bg }); }
  if (L.length === 3) { const e = sgUnit(sgSub(L[0], L[1])), g = sgSub(L[2], L[1]), w = sgUnit(sgAdd(g, e, -sgDot(g, e))), A = sgAngle(...L) * Math.PI / 180, R = Math.min(24 * z / 17, 0.45 * Math.min(Math.hypot(Q[0][0] - Q[1][0], Q[0][1] - Q[1][1]), Math.hypot(Q[2][0] - Q[1][0], Q[2][1] - Q[1][1])) + 4) / v.k, C = []; for (let i = 0; i <= 24; i++) C.push(v.to(sgAdd(sgAdd(L[1], e, R * Math.cos(A * i / 24)), w, R * Math.sin(A * i / 24)))); P.line([C], SL_MARK, 1.8); const m = C[12], d = Math.hypot(m[0] - Q[1][0], m[1] - Q[1][1]) || 1; put(slN(sgAngle(...L)) + '°', m[0] + (m[0] - Q[1][0]) / d * 38 * z / 17, m[1] + (m[1] - Q[1][1]) / d * 15 * z / 17, { z, b: 1, c: SL_MARK, halo: pal.bg }); }
  for (const q of Q) P.dot(q[0], q[1], 4.6, '#FFFFFF', SL_MARK, 2.2);
}
/* unfolding: every face is drawn, the far ones first */
function slNetDraw(P, o, v, pal, w0, put, z) {
  const B = o.netB, i = o.L.indexOf(B), c = slFace(B.q, i), l = slLight(v), G = [], t = o.f.net.t; for (const f of o.net.faces) { for (const W of f.W) { let n = [0, 0, 0]; W.forEach((p, k) => { n = sgAdd(n, sgCross(sgSub(p, W[0]), sgSub(W[(k + 1) % W.length], W[0]))); }); n = sgUnit(n); if (sgDot(n, v.d) < 0) n = sgMul(n, -1); G.push([sgDot(W.reduce((a, p) => sgAdd(a, p, 1 / W.length), [0, 0, 0]), v.d), W, slHex(c.map((x) => x * slLit(n, l))), f]); } }
  const see = t < 0.999 ? 0.8 : 1; for (const [, W, col, f] of G.sort((a, b) => a[0] - b[0])) { P.poly([W.map(v.to)], col, see, f.Q && see === 1 ? true : null); if (!f.Q) { const L = W.concat([W[0]]).map(v.to); P.line([L], pal.ink, w0); } } for (const f of o.net.faces) if (f.L) { const L = f.O.concat([f.O[0]]).map(v.to); P.line([L], pal.ink, w0); }
  if (t > 0.98 && o.f.marks && o.f.marks.d) { const q = B.q, u = o.f.unit, T = { z, c: pal.ink, halo: pal.bg }, along = (a, b, s, k, j) => { const A = v.to(a), Z = v.to(b), l2 = Math.hypot(Z[0] - A[0], Z[1] - A[1]) || 1, m = [A[0] + (Z[0] - A[0]) * (j || 0.5), A[1] + (Z[1] - A[1]) * (j || 0.5)], n = [-(Z[1] - A[1]) / l2, (Z[0] - A[0]) / l2]; if (n[1] * k < 0) { n[0] *= -1; n[1] *= -1; } put(s, m[0] + n[0] * (6 + Math.abs(n[0]) * slWide(s, T) / 2 + Math.abs(n[1]) * z * 0.42), m[1] + n[1] * (6 + Math.abs(n[0]) * slWide(s, T) / 2 + Math.abs(n[1]) * z * 0.42), T); }, side = o.net.faces.find((f) => f.L);
    if (q.k === 'cyl') { const n = side.O.length; along(side.O[0], side.O[n / 2 - 1], '2πr = ' + slQ(2 * Math.PI * q.r, u), 1, 0.17); along(side.O[0], side.O[n - 1], 'h = ' + slQ(q.h, u), 1); } else if (q.k === 'cone' && !q.r2) along(side.O[0], side.O[side.O.length - 1], 's = ' + slQ(Math.hypot(q.r, q.h), u), 1); }
}
/* what can be pulled: r.hd is where, for the finger */
function slKnobs(P, o, v, pal, r, sheet) {
  if (!r.mine || !r.open) return; const f = o.f, k = r.tk, knob = (h, col) => { r.hd.push(h); P.dot(h.x, h.y, 7.5 * k, col || '#FFFFFF', col ? '#FFFFFF' : pal.accent, 2.4 * k); }, scr = (d) => [sgDot(d, v.R) * v.k, -sgDot(d, v.U) * v.k];
  if (f.cut && sheet && r.mode === 'cut') { const C = sheet.map(v.to).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0], s = scr(o.pl.n); knob({ k: 'cut', x: C[0], y: C[1], s: Math.hypot(...s) > 6 ? s : [0, -v.k] }, '#B3261E'); return; }
  if (r.mode === 'mea') return;
  if (r.sel === 'ax' && (f.ax.k || f.ax.vec)) { const p = f.ax.p, a = v.to(p), b = v.to([p[0], p[1], 0]); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 18 * k) knob({ k: 'foot', x: b[0], y: b[1] }); knob({ k: 'pz', x: a[0], y: a[1], s: scr([0, 0, 1]) }); return; }
  const B = o.L[r.sel]; if (!B) return; const q = B.q, ld = B.ldir(v.R), h = Math.hypot(ld[0], ld[1]) || 1, rd = [ld[0] / h, ld[1] / h, 0], used = [];
  if (o.L.length > 1 || f.ax) { const p = v.to(B.at); used.push(p); r.hd.push({ k: 'move', x: p[0], y: p[1] }); P.dot(p[0], p[1], 10 * k, pal.accent, '#FFFFFF', 2 * k); const a = 5.5 * k, b = 2.2 * k; P.line([[[p[0] - a, p[1]], [p[0] + a, p[1]]], [[p[0], p[1] - a], [p[0], p[1] + a]], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [[p[0] + x * (a - b) - y * b, p[1] + y * (a - b) - x * b], [p[0] + x * a, p[1] + y * a], [p[0] + x * (a - b) + y * b, p[1] + y * (a - b) + x * b]])], '#FFFFFF', 1.6 * k); }
  for (const [key, at, way, m, zz] of B.K.grip(q)) { let p, d; if (at) { p = B.W(at); d = B.dir(way); } else if (q.k === 'sph') { p = sgAdd(B.at, v.R, q.r); d = v.R; } else { const e = key === 'ri' ? sgMul(rd, -1) : rd; p = B.W([e[0] * q[key], e[1] * q[key], zz || 0]); d = B.dir(e); } const s = v.to(p), g = scr(d); if (Math.hypot(...g) < 0.25 * v.k || used.some((u) => Math.hypot(u[0] - s[0], u[1] - s[1]) < 20 * k)) continue; used.push(s); knob({ k: 'size', key, x: s[0], y: s[1], s: g, m }); }
}

/* ---------- every frame, only while something has to be drawn; the pen that writes and the page that moves come first ---------- */
function slKick() { if (!SLT.raf) SLT.raf = requestAnimationFrame(slTick); }
function slTick() {
  SLT.raf = 0; SLT.fr++; let any = false; const hold = S.penDown > 0 || (![...SLR.values()].some((r) => r.held) && flowMoving());
  for (const [id, r] of SLR) if (!r.cv || !r.cv.isConnected) { if (r.need && ++r.gone > 600 && !findItem(id)) SLR.delete(id); } else r.gone = 0;
  const free = slDone(); if (!hold && free) { const L = [...SLR.values()].filter((r) => r.need && r.cv && r.cv.isConnected && !offView(r.cv)).sort((a, b) => (b.held ? 1 : 0) - (a.held ? 1 : 0) || a.at - b.at); if (L[0]) slDraw(L[0]); }
  for (const r of SLR.values()) if (r.need && r.cv && r.cv.isConnected && !offView(r.cv)) any = true; if (any || SLG.job) slKick();
}
/* a box that was out of sight is drawn when it comes into view */
let slSeen = null; const slWatch = (cv) => { if (!('IntersectionObserver' in window)) return; if (!slSeen) slSeen = new IntersectionObserver((L) => { if (L.some((e) => e.isIntersecting) && [...SLR.values()].some((r) => r.need)) slKick(); }); slSeen.observe(cv); };
function slWake(r) { r.need = 1; r.at = SLT.fr; slKick(); }
function slDraw(r) {
  const t0 = performance.now(), f = r.f, w = r.w = r.cv.clientWidth || r.w || 400, h = w * f.as, N = r.L && r.fk === r.pk ? 0 : 1; r.need = 0;
  if (N) { r.o = slReady(f); r.fk = r.pk; r.L = 1; } const o = r.o; o.f = f; const k = slFit(o, w, h), to = { C: o.C, k };
  /* another size of figure: the box follows gently, and not at all while a hand is on it */
  if (!r.fit || r.jump) { r.fit = to; r.jump = 0; } else if (!r.held || r.held.k === 'view') { const near = sgDist(r.fit.C, to.C) < 0.004 * o.R && Math.abs(r.fit.k / to.k - 1) < 0.004; if (near || slLow()) r.fit = to; else { r.fit = { C: sgAdd(r.fit.C, sgSub(to.C, r.fit.C), 0.3), k: r.fit.k * Math.pow(to.k / r.fit.k, 0.3) }; r.need = 1; } }
  const v = slView(r.cam, r.fit.C, r.fit.k, w, h), pg = $('#page'), zp = pg ? pg.getBoundingClientRect().width / W : 1; r.v = v; r.tk = sgClamp(0.82 / (zp || 1), 1, 1.9);
  const px = Math.min((window.devicePixelRatio || 1) * Math.max(0.5, zp), Math.sqrt((r.held ? 9e5 : 1.6e6) / (w * h))), gl = f.net || !o.L.length ? null : slGL();
  if (gl) slSend(gl, r, o, v, px); else { const c = slCanvas(r, w, px); c.setTransform(px, 0, 0, px, 0, 0); const P = slOnCanvas(c); if (!f.net) slSoft(P, o, v, r.pal); slOver(P, o, v, r.pal, r); r.how = 'canvas'; r.shown++; }
  const ms = performance.now() - t0; r.ms = r.ms ? r.ms * 0.9 + ms * 0.1 : ms;
}

/* ---------- the still picture, and the item ---------- */
function slStill(f, w, framed) {
  f = sgClean(f); const h = Math.round(w * f.as), o = slReady(f, 40), v = slView(f.view || SL_CAM, o.C, slFit(o, w, h), w, h), pal = slPaper(f, framed), P = slOnSvg(); if (!f.net) slSoft(P, o, v, pal); slOver(P, slReady(f), v, pal, null);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '">' + P.out.join('') + '</svg>';
}
const slTitle = (f) => { const n = {}; f.parts.forEach((q) => { const t = sgName(q); n[t] = (n[t] || 0) + 1; }); return Object.keys(n).join(' ') || 'แกน x y z'; };
function slItem(f, w) { f = sgClean(f); w = Math.round(w); return { solid: f, svg: slStill(f, w), ar: Math.round(f.as * 1e4) / 1e4, w, tfit: 1, alt: slTitle(f) }; }
const slMine = (it) => !!it && !S.present && !S.show && !it.lock && !(typeof pageLock === 'function' && pageLock()) && !(it.by === 'teacher' && isStudentSide()) && !(typeof zoPin === 'function' && zoPin(it));
function slSig(it) { const d = itemsEl.querySelector('.item[data-id="' + it.id + '"]'); if (d) d._sig = JSON.stringify(Object.assign({}, it, { x: 0, y: 0, w: 0 })); }
const slKey = (f) => JSON.stringify([f.parts, f.ax, f.cut, f.net, f.unit]);
/* a change: at once on the screen (slSet), and kept as one step of undo when the hand lets go (slSave). How it is turned is kept too, but
   that is not a step of undo */
function slSet(r, fn) { fn(r.f); r.f = sgClean(r.f); r.pk = slKey(r.f); slWake(r); }
function slSave(r, quiet) {
  const it = findItem(r.id); if (!slMine(it)) return; r.f.view = r.cam.map(sgR); const f = sgClean(r.f), js = JSON.stringify(f); if (js === r.saved) return;
  let svg = it.svg; try { svg = slStill(f, it.w || 400, it.fr); } catch (e) { /* the picture before stays */ } r.saved = js;
  if (quiet) { it.solid = f; it.svg = svg; slSig(it); savePage(); return; }
  const before = clone(S.page.items || []), items = clone(before), x = items.find((t) => t.id === r.id); x.solid = f; x.svg = svg; x.alt = slTitle(f); slSig(x); setItems(items, before);
}

/* ---------- the box ---------- */
function slCss() {
  if ($('#slCss')) return; const s = document.createElement('style'); s.id = 'slCss';
  s.textContent = '.item.solidbox{padding:0;font-family:var(--ui);line-height:1.35}.solidbox .slcv{display:block;width:100%;height:auto;touch-action:none}.item.solidbox:not(.fron){background:transparent}'
    + '.solidbox .slbar{--k:1;position:absolute;z-index:4;left:0;top:100%;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;box-sizing:border-box;margin-top:calc(6px*var(--k));padding:calc(8px*var(--k)) calc(10px*var(--k));border-radius:calc(14px*var(--k));background:#FFFFFF;border:1px solid #D6DCE4;box-shadow:0 3px 14px rgba(20,26,34,0.14);color:#14181F;font-size:calc(15px*var(--k));display:flex;flex-direction:column;gap:calc(7px*var(--k));cursor:default}.solidbox .slbar>*{flex:none}.item.solidbox.slon{z-index:6}.solidbox .slbar.up{top:auto;bottom:100%;margin:0 0 calc(6px*var(--k))}'
    + '.solidbox .slr{display:flex;flex-wrap:wrap;align-items:center;gap:calc(6px*var(--k)) calc(8px*var(--k))}.solidbox .slr[hidden]{display:none}.solidbox .slbar b{font-weight:600;white-space:nowrap}'
    + '.solidbox .slbar button{font:500 calc(14.5px*var(--k))/1.2 var(--ui);min-height:calc(42px*var(--k));padding:0 calc(12px*var(--k));border-radius:calc(11px*var(--k));border:1px solid #CBD3DE;background:#FFFFFF;color:#14181F;cursor:pointer;white-space:nowrap;touch-action:manipulation}.solidbox .slbar button[aria-pressed="true"]{background:#2F4BB8;border-color:#2F4BB8;color:#FFFFFF}'
    + '.solidbox .slbar .slc{width:calc(42px*var(--k));padding:0;border-radius:50%;border:2px solid #CBD3DE}.solidbox .slbar .slc[aria-pressed="true"]{border-color:#2F4BB8;border-width:3px}.solidbox .sln{display:inline-flex;align-items:center;gap:calc(5px*var(--k));white-space:nowrap}.solidbox .sln input{font:600 calc(16px*var(--k))/1.2 var(--ui);width:calc(58px*var(--k));min-height:calc(42px*var(--k));box-sizing:border-box;padding:0 calc(8px*var(--k));border:1px solid #CBD3DE;border-radius:calc(10px*var(--k));background:#FFFFFF;color:#14181F;text-align:right}'
    + '.solidbox .sls{display:flex;flex:1 1 calc(210px*var(--k));align-items:center;gap:calc(8px*var(--k));white-space:nowrap}.solidbox .sls input{flex:1 1 calc(80px*var(--k));min-width:0;height:calc(42px*var(--k));margin:0;accent-color:#2F4BB8;touch-action:none}.solidbox .sls output{min-width:calc(58px*var(--k));text-align:right;font-weight:600;font-variant-numeric:tabular-nums}'
    + '.solidbox .slt{font-size:calc(15.5px*var(--k));line-height:1.55;font-variant-numeric:tabular-nums}.solidbox .slt span{display:inline-block}.solidbox .slt i{font-family:"Times New Roman",serif;font-size:1.08em}.solidbox .slt div{overflow-wrap:break-word}'
    + 'body.slopen #bAddBelow{visibility:hidden}body.present .solidbox .slbar,body.showscr .solidbox .slbar{display:none}'; document.head.appendChild(s);
}
function slBuild(d, it) {
  slCss(); for (const [id, q] of SLR) if (q.cv && !q.cv.isConnected && !findItem(id)) { if (slSeen) slSeen.unobserve(q.cv); q.cv.width = q.cv.height = 1; if (q.bar) q.bar.remove(); SLR.delete(id); }
  const f = sgClean(it.solid), js = JSON.stringify(f); let r = SLR.get(it.id); if (!r) { r = { id: it.id, sel: -1, mode: '', shown: 0, gone: 0, at: 0, need: 1, cam: (f.view || SL_CAM).slice(), jump: 1 }; SLR.set(it.id, r); }
  if (r.saved !== js) { if (r.f && f.view && JSON.stringify(f.view) !== JSON.stringify(r.cam.map(sgR))) r.cam = f.view.slice(); r.f = f; r.saved = js; if (typeof r.sel === 'number' && r.sel >= f.parts.length) r.sel = -1; if (r.mode === 'net' && !f.net) r.mode = ''; if (r.mode === 'cut' && !f.cut) r.mode = ''; }
  r.pk = slKey(r.f); r.pal = slPaper(r.f, it.fr); r.mine = slMine(it) && !it.still; if (!r.mine) slShut(r); d.innerHTML = ''; d.classList.remove('svg'); d.classList.add('solidbox', 'live', 'no-ink'); r.el = d;
  if (!r.cv) { r.cv = slEl('canvas', 'slcv'); r.cv.setAttribute('role', 'img'); slHands(r.cv, r); slWatch(r.cv); if ('ResizeObserver' in window) new ResizeObserver(() => { if (r.cv.clientWidth && Math.abs(r.cv.clientWidth - r.w) > 0.5) { r.jump = 1; slWake(r); } }).observe(r.cv); }
  r.cv.setAttribute('aria-label', slTitle(r.f)); r.cv.style.aspectRatio = '1000 / ' + Math.round(1000 * f.as); if (!('aspectRatio' in r.cv.style)) r.cv.style.height = Math.round((it.w || 400) * f.as) + 'px'; d.appendChild(r.cv); d._hot = (e) => slHot(r, e); if (r.open) slBar(r); slWake(r);
}
/* the page was enlarged: drawn again, as sharp as it now is */
function slRedraw() { for (const r of SLR.values()) if (r.cv && r.cv.isConnected) { r.need = 1; if (r.open) slPlace(r); } slKick(); }

/* ---------- the strip under the figure ---------- opened by a tap on a part, gone with a tap anywhere else */
function slOpen(r, sel) { r.sel = sel; r.open = true; for (const q of SLR.values()) if (q !== r) slShut(q); if (r.mode === 'net' && (!r.f.net || !r.f.parts[sel] || r.f.net.id !== r.f.parts[sel].id)) r.mode = ''; slBar(r); slWake(r); }
function slShut(r) { if (!r.open) return; r.open = false; r.sel = -1; r.mode = ''; r.pal2 = 0; if (r.bar) { r.bar.remove(); r.bar = null; } if (r.el) r.el.classList.remove('slon'); if (![...SLR.values()].some((q) => q.open)) document.body.classList.remove('slopen'); slWake(r); }
document.addEventListener('pointerdown', (e) => { for (const r of SLR.values()) if (r.open && !(r.el && r.el.contains(e.target))) slShut(r); }, true);
function slPlace(r) {
  const b = r.bar, d = r.el; if (!b || !d || !d.isConnected) return; const pg = $('#page'), z = pg ? pg.getBoundingClientRect().width / W : 1, k = z > 0.05 ? sgClamp(0.94 / z, 1, 2.8) : 1; b.style.setProperty('--k', k.toFixed(3));
  const x = d.offsetLeft, w = Math.min(W - 16, Math.max(d.offsetWidth, 470 * k)), l = Math.min(W - 8 - w, Math.max(8, x + (d.offsetWidth - w) / 2)) - x; b.style.width = Math.round(w) + 'px'; b.style.left = Math.round(l) + 'px'; b.style.maxHeight = 'none';
  /* on the side where the reader sees more of it, under the tools; what does not fit there scrolls inside */
  const vp = $('#viewport').getBoundingClientRect(), dk = $('#dock'), db = dk ? dk.getBoundingClientRect() : null, box = r.cv.getBoundingClientRect(), top = db && db.height && db.width > vp.width * 0.4 && db.top < vp.top + 120 ? Math.max(vp.top, db.bottom) : vp.top, g = 8 * z * k, nv = $('.pagenav'), nb = nv && nv.getBoundingClientRect(), dn = (nb && nb.height && nb.top > box.bottom && nb.right > box.left && nb.left < box.right ? nb.top : vp.bottom) - box.bottom - g, up = box.top - top - g, h = b.offsetHeight * z, side = dn >= h || dn >= up ? 0 : 1; b.classList.toggle('up', !!side); b.style.maxHeight = Math.round(Math.max(side ? up : dn, 190) / (z || 1)) + 'px';
}
function slBtn(t, on, fn, cls) { const b = slEl('button', cls || '', t); b.type = 'button'; if (on != null) b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.onclick = fn; return b; }
/* a number that is typed; dragging a handle on the figure writes into it too (r.sync) */
function slField(r, name, get, set, unit, o) {
  o = o || {}; const l = slEl('label', 'sln'), i = slEl('input'); l.append(slEl('span', '', name), i); if (unit) l.append(slEl('span', '', unit)); i.type = 'text'; i.inputMode = 'decimal'; i.autocomplete = 'off'; i.setAttribute('aria-label', name); const show = () => { if (document.activeElement !== i) i.value = slN(get()).replace(/,/g, '').replace('−', '-'); }; show(); r.sync.push(show);
  i.onfocus = () => i.select(); i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }; i.onchange = () => { const v = parseFloat(String(i.value).replace(',', '.').replace('−', '-')); if (isFinite(v) && (o.neg || v > 0)) { slSet(r, () => set(v)); slSave(r); } i.value = ''; slSync(r, true); i.value = slN(get()).replace(/,/g, '').replace('−', '-'); }; return l;
}
function slSlide(r, name, lo, hi, step, get, set, show) {
  const l = slEl('label', 'sls'), i = slEl('input'), o = slEl('output'); i.type = 'range'; i.min = lo; i.max = hi; i.step = step; i.setAttribute('aria-label', name); l.append(slEl('span', '', name), i, o); const up = () => { i.value = get(); o.textContent = show(get()); }; up(); r.sync.push(up); i.oninput = () => { r.held = { k: 'slide' }; slSet(r, () => set(+i.value)); slSync(r); }; i.onchange = () => { r.held = null; slWake(r); slSave(r); }; return l;
}
const slSync = (r, all) => { for (const g of r.sync) g(); if (all) slBar(r); };
/* Thai lines break at the spaces only */
function slSay(host, L) { host.textContent = ''; for (const t of L) { const d = slEl('div'); (Array.isArray(t) ? t : [t]).forEach((x, i) => { if (i) d.appendChild(document.createTextNode(' ')); d.appendChild(typeof x === 'string' ? slEl('span', '', x) : x); }); host.appendChild(d); } }
/* V = πr²h = π × 3² × 10 = 282.74 cm³ */
function slFormula(q, u) {
  const it = (s) => { const e = slEl('span'); s.split(/([a-zA-Z]+)/).forEach((x, i) => { if (!x) return; if (i % 2 && !/^tan$/.test(x)) e.appendChild(slEl('i', '', x)); else e.appendChild(document.createTextNode(x)); }); return e; }, nm = { V: 'ปริมาตร', A: 'พื้นที่ผิว', B: 'พื้นที่ฐาน', s: q.k === 'pyr' ? 'สูงเอียง' : 'สูงเอียง' };
  return sgFormula(q).map(([a, f, g, v, p]) => [nm[a], it(a + SL_NB + '=' + SL_NB + (g ? f.replace(/ /g, SL_NB) : '')), ...(g ? ['=' + SL_NB + g((x) => slN(x)).replace(/ /g, SL_NB)] : []), (g ? (slSame(v) ? '=' : '≈') + SL_NB : '') + slQ(v, u, p)]);
}
const SL_ADD = [['box1', 'ลูกบาศก์'], ['box', 'กล่อง'], ['cyl', 'ทรงกระบอก'], ['cone', 'กรวย'], ['sph', 'ทรงกลม'], ['pyr', 'พีระมิด'], ['prism', 'ปริซึม'], ['tube', 'ท่อ']];
function slBar(r) {
  if (!r.mine || !r.el) return; const f = r.f, u = f.unit, b = slEl('div', 'slbar'), row = (...L) => { const e = slEl('div', 'slr'); e.append(...L.filter(Boolean)); b.appendChild(e); return e; }, i = r.sel, q = typeof i === 'number' ? f.parts[i] : null, act = (fn) => () => { slSet(r, fn); slSave(r); slBar(r); }, mode = (m, on, off) => () => { const was = r.mode === m; r.mode = was ? '' : m; r.pal2 = 0; slSet(r, () => (was ? off && off() : on && on())); slSave(r); slBar(r); }; r.sync = [];
  for (const t of ['pointerdown', 'pointerup', 'pointermove', 'wheel']) b.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  if (q) {
    const S1 = SGK[q.k].s(q), last = S1.filter((x) => x[0] !== 'n').length - 1; row(slEl('b', '', sgName(q)), ...S1.map(([k, n], j) => slField(r, n, () => { const x = r.f.parts[i] || q; return k === 'px' ? sgSpan(x.p, 0) : k === 'py' ? sgSpan(x.p, 1) : x[k]; }, (v) => { r.f.parts = sgResize(r.f.parts, i, k, k === 'n' ? Math.round(v) : v); }, j === last ? u : '')));
    if (r.mode) b.firstChild.insertBefore({ cut: () => slBtn('ภาคตัด', true, mode2('cut')), net: () => slBtn('คลี่', true, mode2('net')), mea: () => slBtn('วัด', true, mode('mea')), add: () => slBtn('เพิ่มรูป', true, mode('add')) }[r.mode](), b.firstChild.children[1] || null);
    else row(slBtn('สี', !!r.pal2, () => { r.pal2 = r.pal2 ? 0 : 1; slBar(r); }), slBtn('โปร่งใส', !!q.op, act(() => { const x = r.f.parts[i]; if (x.op) delete x.op; else x.op = 0.4; })), slBtn('ขนาด', !!(f.marks && f.marks.d), act(() => slMark(r.f, 'd'))), slBtn('ภาคตัด', !!f.cut, mode2('cut')), slBtn('วัด', r.mode === 'mea', mode('mea')), sgNets(q) ? slBtn('คลี่', !!f.net, mode2('net')) : null, slBtn('เพิ่มรูป', r.mode === 'add', mode('add')), f.ax ? null : slBtn('แกน x y z', false, act(() => { r.f.ax = { L: Math.max(1, Math.ceil(1.35 * Math.max(...sgBounds(r.o.L)[1]))), tick: 1 }; })), SGK[q.k].round ? null : slBtn('ชื่อมุม', !!(f.marks && f.marks.l), act(() => slMark(r.f, 'l'))), f.parts.length > 1 || f.ax ? slBtn('ลบรูปนี้', null, act(() => { r.f.parts.splice(i, 1); if (r.f.net) r.f.net = null; r.sel = r.f.parts.length ? Math.max(0, i - 1) : 'ax'; })) : null);
    if (r.pal2) row(...SL_COL.map((c, n) => { const e = slBtn('', (q.c || SL_COL[i % 6]) === c, act(() => { r.f.parts[i].c = c; }), 'slc'); e.style.background = c; e.setAttribute('aria-label', 'สี' + SL_CNAME[n]); return e; }));
  } else if (i === 'ax' && f.ax) {
    const A = f.ax, p = () => r.f.ax.p, kind = (k, n) => slBtn(n, A.k === k, act(() => { r.f.ax.k = r.f.ax.k === k ? '' : k; })), deg = (v) => v * 180 / Math.PI, polar = (rr, ph, z) => { r.f.ax.p = [rr * Math.cos(ph * Math.PI / 180), rr * Math.sin(ph * Math.PI / 180), z]; }, rho = () => Math.hypot(p()[0], p()[1]), phi = () => (deg(Math.atan2(p()[1], p()[0])) + 360) % 360, R = () => sgLen(p()), th = () => deg(Math.acos(sgClamp(p()[2] / (R() || 1), -1, 1)));
    row(slEl('b', '', 'แกน x y z'), kind('pt', 'จุด (x, y, z)'), kind('cyl', 'พิกัดทรงกระบอก'), kind('sph', 'พิกัดทรงกลม'), slBtn('เวกเตอร์', !!A.vec, act(() => { if (r.f.ax.vec) delete r.f.ax.vec; else r.f.ax.vec = 1; })), slBtn('ตัวเลขบนแกน', !!A.tick, act(() => { if (r.f.ax.tick) delete r.f.ax.tick; else r.f.ax.tick = 1; })), slField(r, 'แกนยาว', () => r.f.ax.L, (v) => { r.f.ax.L = v; }, ''), slBtn('เพิ่มรูป', r.mode === 'add', mode('add')), f.parts.length ? slBtn('ลบแกน', null, act(() => { r.f.ax = null; r.sel = 0; })) : null);
    if (A.k || A.vec) { const n = { neg: 1 }; if (A.k === 'cyl') row(slField(r, 'r', rho, (v) => polar(v, phi(), p()[2]), ''), slField(r, 'φ', phi, (v) => polar(rho(), v, p()[2]), '°', n), slField(r, 'z', () => p()[2], (v) => { p()[2] = v; }, '', n)); else if (A.k === 'sph') row(slField(r, 'r', R, (v) => { r.f.ax.p = sgMul(sgUnit(p()), v); }, ''), slField(r, 'θ', th, (v) => { const a = v * Math.PI / 180, l = R(); polar(l * Math.sin(a), phi(), l * Math.cos(a)); }, '°', n), slField(r, 'φ', phi, (v) => polar(rho(), v, p()[2]), '°', n)); else row(...['x', 'y', 'z'].map((x, j) => slField(r, x, () => p()[j], (v) => { p()[j] = v; }, '', n)));
      const t = slEl('div', 'slt'); b.appendChild(t); const say = () => { const v = p(), l = R(), s = (x) => (x < 0 ? '(' + slN(x) + ')' : slN(x)); slSay(t, [[(A.vec ? 'ขนาดของเวกเตอร์' : 'ระยะจากจุดกำเนิด'), '√(' + v.map((x) => s(x) + '²').join(SL_NB + '+' + SL_NB) + ')', (slSame(l) ? '=' : '≈') + SL_NB + slN(l)]].concat(A.vec ? [['มุมกับแกน x y z', ...v.map((x) => slN(deg(Math.acos(sgClamp(x / (l || 1), -1, 1)))) + '°')]] : [])); }; say(); r.sync.push(say); }
  } else { slShut(r); return; }
  function mode2(m) { return () => { const on = !(m === 'cut' ? r.f.cut : r.f.net) || r.mode !== m; const have = !!(m === 'cut' ? r.f.cut : r.f.net); if (have && r.mode === m) { r.mode = ''; slSet(r, () => { r.f[m] = null; }); if (m === 'net') r.cam = (r.cam0 || SL_CAM).slice(); } else if (on) { r.mode = m; r.pal2 = 0; if (!have) slSet(r, () => { if (m === 'cut') r.f.cut = { p: 0, t: 0, a: 0 }; else { r.f.net = { id: q.id, t: 0.35 }; r.cam0 = r.cam.slice(); slFace3(r); } }); } slSave(r); slBar(r); }; }
  if (r.mode === 'cut' && f.cut) {
    const cr = () => (r.o && r.o.cr) || sgReach(r.f); row(slSlide(r, 'เลื่อน', -1, 1, 0.005, () => r.f.cut.p / cr(), (v) => { r.f.cut.p = v * cr(); }, () => slQ(r.f.cut.p, u)), slSlide(r, 'เอียง', 0, 90, 1, () => r.f.cut.t, (v) => { const c = r.f.parts.find((x) => x.k === 'cone'), e = c ? Math.atan2(c.h, c.r - (c.r2 || 0)) * 180 / Math.PI : 0; r.f.cut.t = Math.abs(v - e) < 0.75 ? e : v; }, (v) => slN(v) + '°'), slSlide(r, 'หันระนาบ', -180, 180, 5, () => r.f.cut.a, (v) => { r.f.cut.a = v; }, (v) => v + '°'), slBtn('เห็นทั้งรูป', !!f.cut.all, act(() => { if (r.f.cut.all) delete r.f.cut.all; else r.f.cut.all = 1; })));
    const t = slEl('div', 'slt'); b.insertBefore(t, b.lastChild); const say = () => { const o = slReady(r.f), L = o.sec.map((s, j) => s && [...(o.L.length > 1 ? [sgName(o.L[j].q)] : []), 'รอยตัด', s.th.replace(/ /g, SL_NB), 'พื้นที่', '≈' + SL_NB + slQ(s.area, u, 2)]).filter(Boolean); slSay(t, L.length ? L : ['ระนาบไม่ตัดรูป']); }; say(); r.sync.push(say);
  }
  if (r.mode === 'net' && f.net) { row(slSlide(r, 'คลี่ออก', 0, 1, 0.01, () => r.f.net.t, (v) => { r.f.net.t = v; slFace3(r); }, (v) => Math.round(v * 100) + '%')); const t = slEl('div', 'slt'); b.appendChild(t); slSay(t, slFormula(q, u).filter((x) => x[0] !== 'ปริมาตร')); }
  if (r.mode === 'mea') { const t = slEl('div', 'slt'); if (q) slSay(t, slFormula(q, u).concat([['แตะสองจุดได้ระยะ', 'แตะสามจุดได้มุม']])); b.appendChild(t); if (f.marks && f.marks.p) row(slBtn('ล้างจุด', null, act(() => { delete r.f.marks.p; }))); }
  if (r.mode === 'add') row(...SL_ADD.map(([k, n]) => slBtn(n, null, () => { slSet(r, () => slAddPart(r, k)); r.mode = ''; r.sel = r.f.parts.length - 1; slSave(r); slBar(r); })));
  const st = r.bar ? r.bar.scrollTop : 0, y = r.bar && r.bar.parentNode === r.el; if (y) r.el.replaceChild(b, r.bar); else r.el.appendChild(b); r.bar = b; r.el.classList.add('slon'); document.body.classList.add('slopen'); slPlace(r); b.scrollTop = st;
}
const sgReach = (f) => { const L = f.parts.map((q) => sgBody(q, 24)), b = sgBounds(L), c = sgMid(b[0], b[1]); return Math.max(...L.map((B) => sgDist(B.at, c) + B.rad)); };
function slMark(f, k) { const m = Object.assign({}, f.marks); if (m[k]) delete m[k]; else m[k] = 1; f.marks = m; }
/* another part: on top of the chosen one when it is flat there, else beside everything */
function slAddPart(r, k) {
  const f = r.f, i = typeof r.sel === 'number' ? r.sel : -1, q = f.parts[i], L = f.parts.map((x) => sgBody(x, 24)), B = L[i], size = B ? Math.min(B.bb[1][0] - B.bb[0][0], B.bb[1][1] - B.bb[0][1]) / 2 : f.ax ? f.ax.L * 0.25 : 1.5, R = Math.round(size * 100) / 100 || 1, one = { box1: { k: 'box', l: 2 * R * 0.7, w: 2 * R * 0.7, h: 2 * R * 0.7 }, box: { k: 'box', l: 2 * R, w: 1.4 * R, h: R }, cyl: { k: 'cyl', r: R, h: 2 * R }, cone: { k: 'cone', r: R, h: 2 * R }, sph: { k: 'sph', r: R }, pyr: { k: 'pyr', n: 4, a: q && q.k === 'box' ? 2 * R : 1.4 * R, h: 2 * R }, prism: { k: 'prism', n: 6, a: R, h: 2 * R }, tube: { k: 'tube', r: R, ri: R * 0.6, h: 2 * R } }[k];
  for (const s in one) if (typeof one[s] === 'number' && s !== 'n') one[s] = Math.round(one[s] * 100) / 100; const p = sgPart(Object.assign({ id: 'q' + Date.now().toString(36).slice(-7) }, one), 0), top = B && ['box', 'cyl', 'prism', 'tube'].includes(q.k) || (q && q.k === 'cone' && q.r2), N = sgBody(p, 24); if (top && !(q.rot[0] || q.rot[1]) && L.every((x, j) => j === i || x.bb[0][2] < B.bb[1][2] - 1e-6 || Math.hypot(x.at[0] - B.at[0], x.at[1] - B.at[1]) > x.rad)) p.at = [B.at[0], B.at[1], B.bb[1][2] - N.bb[0][2]]; else { const b = L.length ? sgBounds(L) : [[0, 0, 0], [0, 0, 0]]; p.at = [B ? B.at[0] : R + 0.5, L.length ? b[1][1] - N.bb[0][1] : R + 0.5, -N.bb[0][2]]; } f.parts.push(p); f.net = null;
}
/* the more it is open, the more the reader looks straight at the flat net */
function slFace3(r) { const f = r.f, q = f.parts.find((x) => x.id === f.net.id); if (!q) return; const n = sgTurn(sgRot(q.rot), sgNet(q, 1).n), t = f.net.t * f.net.t * (3 - 2 * f.net.t), a = r.cam0 || (r.cam0 = r.cam.slice()), p1 = Math.asin(sgClamp(n[2], -1, 1)) * 180 / Math.PI; let y1 = Math.abs(n[2]) > 0.99 ? 0 : Math.atan2(n[1], n[0]) * 180 / Math.PI; while (y1 - a[0] > 180) y1 -= 360; while (y1 - a[0] < -180) y1 += 360; r.cam = [a[0] + (y1 - a[0]) * t, a[1] + (p1 - a[1]) * t, a[2]]; }

/* ---------- the hand ---------- one finger or the mouse turns, two enlarge, a tap on a part chooses it, two taps bring the start view
   back. The pen writes, except on a handle and while points are being tapped */
function slAt(r, e) { const b = r.cv.getBoundingClientRect(), k = r.cv.clientWidth / (b.width || 1); return [(e.clientX - b.left) * k, (e.clientY - b.top) * k, k]; }
function slKnob(r, p, k, e) { let best = null, d0 = (e.pointerType === 'mouse' ? 13 : e.pointerType === 'pen' ? 16 : 24) * k; for (const h of r.hd || []) { const d = Math.hypot(h.x - p[0], h.y - p[1]); if (d < d0) { d0 = d; best = h; } } return best; }
const slLine = (r, p) => { const v = r.v, far = 6 * r.o.R + 10; return [sgAdd(v.from(p[0], p[1]), v.d, far), sgMul(v.d, -1)]; };
const slPick = (r, p, tol) => sgPick(r.o.L, ...slLine(r, p), tol / r.v.k, r.o.half ? r.o.pl : null);
const slBusy = (r) => S.present || S.show || !r.v || S.tool === 'lasso' || S.tool === 'laser' || (S.sel && S.sel.items.includes(r.id));
function slHot(r, e) { if (e.target !== r.cv || slBusy(r) || !r.mine || !r.open || S.tool === 'eraser') return false; const p = slAt(r, e); return !!slKnob(r, p, p[2], e) || (r.mode === 'mea' && !!slPick(r, p, 14 * p[2])); }
/* on the figure or close to it; farther off, the page does what it always does */
function slNear(r, p, k) { const v = r.v, o = r.o, c = v.to(o.C), R = Math.min(o.R * v.k, Math.min(v.w, v.h) / 2) + 6 * k; return Math.hypot(p[0] - c[0], p[1] - c[1]) < Math.max(R, 40 * k); }
function slHands(cv, r) {
  const pts = new Map(); let d0 = 0, z0 = 1, moved = 0, t0 = 0, last = 0;
  cv.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || slBusy(r) || (e.pointerType === 'touch' && S.penDown > 0)) return; const p = slAt(r, e); if (e.pointerType === 'pen' && !slHot(r, e) && (S.tool === 'pen' || S.tool === 'hl' || S.tool === 'eraser')) return; if (!pts.size && !slNear(r, p, p[2]) && !slKnob(r, p, p[2], e)) { slShut(r); return; }
    e.stopPropagation(); e.preventDefault(); if (document.activeElement && r.bar && r.bar.contains(document.activeElement)) document.activeElement.blur(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } if (e.isPrimary) pts.clear(); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) { moved = 0; t0 = performance.now(); const h = r.mine && r.open ? slKnob(r, p, p[2], e) : null; r.held = h ? Object.assign({ f0: JSON.parse(JSON.stringify(r.f)), x0: p[0], y0: p[1], hit: 1 }, { h, k: h.k }) : { k: 'view' }; } else { r.held = { k: 'view', two: 1 }; const [a, b] = [...pts.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = r.cam[2]; }
  });
  cv.addEventListener('pointermove', (e) => {
    const o = pts.get(e.pointerId); if (!o || !r.held) return; e.stopPropagation(); const dx = e.clientX - o[0], dy = e.clientY - o[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.hypot(dx, dy);
    if (pts.size >= 2) { const [a, b] = [...pts.values()]; if (d0 > 8) r.cam[2] = sgClamp(z0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / d0, 0.5, 5); slWake(r); return; }
    if (r.held.two || (moved < 6 && r.held.k === 'view')) return; if (r.held.k === 'view') { r.cam[0] -= dx * 0.55; r.cam[1] = sgClamp(r.cam[1] + dy * 0.5, -90, 90); slWake(r); return; } const p = slAt(r, e); slPull(r, p[0] - r.held.x0, p[1] - r.held.y0); slSync(r);
  });
  const up = (e) => {
    if (!pts.delete(e.pointerId)) return; e.stopPropagation(); if (pts.size) { d0 = 0; return; } const h = r.held, t = performance.now(), tap = e.type === 'pointerup' && moved < 8 && t - t0 < 500; r.held = null; slWake(r); if (h && h.k !== 'view') { if (moved < 1) return; if (h.k === 'move') slSet(r, () => { r.f.parts[r.sel] = sgRest(r.f.parts, r.sel); }); slSave(r); slBar(r); return; }
    if (!tap) { last = 0; if (moved >= 6 || (h && h.two)) slSave(r, true); return; }
    if (t - last < 340) { last = 0; r.cam = SL_CAM.slice(); if (r.f.net) { r.cam0 = r.cam.slice(); slFace3(r); } slWake(r); slSave(r, true); return; } last = t; slTap(r, slAt(r, e));
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  let wt = 0; cv.addEventListener('wheel', (e) => { if (slBusy(r) || !slNear(r, slAt(r, e), 1)) return; e.preventDefault(); e.stopPropagation(); r.cam[2] = sgClamp(r.cam[2] * Math.exp(-e.deltaY * 0.0015), 0.5, 5); slWake(r); clearTimeout(wt); wt = setTimeout(() => slSave(r, true), 400); }, { passive: false });
}
function slTap(r, p) {
  if (!r.mine || !r.o) return; const f = r.f; if (f.net) { slOpen(r, f.parts.findIndex((q) => q.id === f.net.id)); if (r.mode !== 'net') { r.mode = 'net'; slBar(r); } return; } const k = p[2], q = slPick(r, p, 14 * k);
  if (r.mode === 'mea') { if (!q) { slShut(r); return; } const s = q.snap ? q.snap.p : q.hit.p; slSet(r, () => { const m = Object.assign({}, r.f.marks), L = (m.p || []).slice(); if (L.length > 2) L.length = 0; if (L.length && sgDist(L[L.length - 1], s) < 1e-6 * r.o.R) return; L.push(s.map(sgR)); m.p = L; r.f.marks = m; }); slSave(r); slBar(r); return; }
  if (q && q.hit) { slOpen(r, q.hit.i); return; } if (q && q.snap && !f.ax) { slOpen(r, q.snap.i); return; } if (f.ax) { slOpen(r, 'ax'); return; } slShut(r);
}
/* pulling a handle by (x, y) from where it was taken; round numbers when the figure is large enough for them */
function slPull(r, x, y) {
  const h = r.held.h, f0 = r.held.f0, v = r.v, st = v.k * 0.1 >= 1.6 ? 0.1 : v.k * 0.5 >= 1.6 ? 0.5 : 1, round = (a) => Math.round(a / st) * st, along = (s) => (x * s[0] + y * s[1]) / (s[0] * s[0] + s[1] * s[1]);
  const flat = () => { const a = [v.R[0] * v.k, v.R[1] * v.k], b = [-v.U[0] * v.k, -v.U[1] * v.k], D = a[0] * b[1] - a[1] * b[0]; return Math.abs(D) < 0.08 * v.k * v.k ? [v.R[0] * x / v.k, v.R[1] * x / v.k] : [(x * b[1] - y * a[1]) / D, (a[0] * y - b[0] * x) / D]; };
  slSet(r, () => {
    if (h.k === 'cut') r.f.cut.p = sgClamp(f0.cut.p + along(h.s), -r.o.cr, r.o.cr);
    else if (h.k === 'pz') r.f.ax.p = [f0.ax.p[0], f0.ax.p[1], round(f0.ax.p[2] + along(h.s))];
    else if (h.k === 'foot') { const d = flat(); r.f.ax.p = [round(f0.ax.p[0] + d[0]), round(f0.ax.p[1] + d[1]), f0.ax.p[2]]; }
    else if (h.k === 'size') { const q = f0.parts[r.sel], a = h.key === 'px' ? sgSpan(q.p, 0) : h.key === 'py' ? sgSpan(q.p, 1) : q[h.key], n = Math.max(st, round(a + along(h.s) * h.m)); r.f.parts = sgResize(f0.parts, r.sel, h.key, Math.round(n * 1000) / 1000); }
    else if (h.k === 'move') { const d = flat(), q = f0.parts[r.sel]; let a = round(q.at[0] + d[0]), b = round(q.at[1] + d[1]); f0.parts.forEach((o, i) => { if (i === r.sel) return; if (Math.abs(o.at[0] - q.at[0] - d[0]) < 9 / v.k) a = o.at[0]; if (Math.abs(o.at[1] - q.at[1] - d[1]) < 9 / v.k) b = o.at[1]; }); r.f.parts = f0.parts.slice(); r.f.parts[r.sel] = Object.assign({}, q, { at: [a, b, q.at[2]] }); }
  });
}

/* ---------- drawn with the shape tool: the figure of that kind that fills the rectangle that was drawn ---------- */
const SL_KIND = { cube: 'box', cuboid: 'box', cyl3: 'cyl', cone: 'cone', sph: 'sph', pyr: 'pyr', prism: 'prism', c3: 1, c3p: 1, ccyl: 1, csph: 1 };
function slDrawn(kind, a, b, ink) {
  if (!SL_KIND[kind]) return null; let x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]); const tap = x1 - x0 < 40 || y1 - y0 < 40, f = { v: 1, unit: 'cm', parts: [], ink, mark: 1, as: 1 };
  if (SL_KIND[kind] === 1) { const s = tap ? 150 : Math.min(x1 - x0, y1 - y0) * 0.8, O = tap ? a.slice() : [x0 + (x1 - x0) * 0.4, y0 + (y1 - y0) * 0.62], L = Math.max(1, Math.round(s / SL_U)); f.unit = 'หน่วย'; f.ax = { L, tick: 1, k: { c3p: 'pt', ccyl: 'cyl', csph: 'sph' }[kind] || '', p: [0.6, 0.7, 0.75].map((x) => Math.max(0.5, Math.round(x * L * 2) / 2)) }; f.cw = 1; const o = slReady(sgClean(f)), w = Math.round(2 * (o.R * s / L + SL_PAD)); f.cw = w / (s / L); const v = slView(SL_CAM, o.C, s / L, w, w), q = v.to([0, 0, 0]); return { f, w, x: O[0] - q[0], y: O[1] - q[1] }; }
  if (tap) { x0 = a[0]; y0 = a[1]; x1 = x0 + (kind === 'cube' || kind === 'sph' ? 150 : 190); y1 = y0 + (kind === 'cuboid' ? 120 : 150); } const sq = kind === 'cube' || kind === 'sph' ? Math.min(x1 - x0, y1 - y0) : 0, X = (sq || x1 - x0) / SL_U, Y = (sq || y1 - y0) / SL_U, m = Math.min(X, Y), rd = (v) => Math.max(0.1, Math.round(v * 10) / 10);
  const make = (u, t, D) => { D = D || rd; if (kind === 'cube') { const s = D(m * Math.min(u, t)); return { k: 'box', l: s, w: s, h: s }; } if (kind === 'cuboid') return { k: 'box', l: D(X * u), w: D(m * 0.5), h: D(Y * t) }; if (kind === 'cyl3') return { k: 'cyl', r: D(X * u / 2), h: D(Y * t) }; if (kind === 'cone') return { k: 'cone', r: D(X * u / 2), h: D(Y * t) }; if (kind === 'sph') return { k: 'sph', r: D(m / 2) }; if (kind === 'pyr') return { k: 'pyr', n: 4, a: D(X * u), h: D(Y * t) }; const l = D(X * u), c = D(Y * t); return { k: 'prism', p: [[-l / 2, -c / 2], [l / 2, -c / 2], [0, c / 2]], h: D(m * 0.6), rot: [90, 0, 90] }; };
  const box = (q) => { const p = sgPart(q, 0), B = sgBody(p, 40), v = slView(SL_CAM, [0, 0, 0], 1, 0, 0), P = q.k === 'sph' ? [[-p.r, -p.r], [p.r, p.r]] : B.P.map(v.to); return [Math.min(...P.map((x) => x[0])), Math.min(...P.map((x) => x[1])), Math.max(...P.map((x) => x[0])), Math.max(...P.map((x) => x[1]))]; };
  let u = 0.8, t = 0.8; const id = (v) => Math.max(0.05, v); for (let i = 0; i < 14; i++) { const s = box(make(u, t, id)); u = sgClamp(u * X / (s[2] - s[0]), 0.05, 1.3); t = sgClamp(t * Y / (s[3] - s[1]), 0.08, 1.3); } const q = make(u, t), p = sgPart(q, 0), z = sgBody(p, 40); p.at = [0, 0, -z.bb[0][2]]; f.parts = [p]; f.cw = 1;
  const o = slReady(sgClean(f)), w = Math.round(2 * (o.R * SL_U + SL_PAD)); f.cw = w / SL_U; const v = slView(SL_CAM, o.C, SL_U, w, w), P = q.k === 'sph' ? [[w / 2 - p.r * SL_U, w / 2 - p.r * SL_U], [w / 2 + p.r * SL_U, w / 2 + p.r * SL_U]] : o.L[0].P.map(v.to), c = [0, 1].map((i) => (Math.min(...P.map((e) => e[i])) + Math.max(...P.map((e) => e[i]))) / 2); return { f, w, x: (x0 + x1) / 2 - c[0], y: (y0 + y1) / 2 - c[1] };
}
function slCommit(kind, a, b, ink) { const m = slDrawn(kind, a, b, ink); if (!m) return false; addItem(Object.assign({ type: 'svg', x: Math.round(m.x), y: Math.round(m.y) }, slItem(m.f, m.w))); return true; }

/* ---------- from the sheet of models, the search for commands and typed words ---------- */
const slStand = (L) => { let z = 0; return L.map((q, i) => { const p = sgPart(Object.assign({}, q), i), B = sgBody(p, 24); if (!q.at) p.at = [0, 0, z - B.bb[0][2]]; z = Math.max(z, p.at[2] + B.bb[1][2]); return p; }); };
const SL_TPL = {
  cube: { parts: [{ k: 'box', l: 4, w: 4, h: 4 }] }, box: { parts: [{ k: 'box', l: 6, w: 4, h: 3 }] }, cyl: { parts: [{ k: 'cyl', r: 3, h: 7 }] }, cone: { parts: [{ k: 'cone', r: 3, h: 6 }] }, frus: { parts: [{ k: 'cone', r: 3, r2: 1.5, h: 4 }] }, sph: { parts: [{ k: 'sph', r: 3 }] }, pyr: { parts: [{ k: 'pyr', n: 4, a: 6, h: 6 }] }, tri: { parts: [{ k: 'prism', p: [[-2, -1.5], [2, -1.5], [-2, 1.5]], h: 6, rot: [90, 0, 90] }] }, hex: { parts: [{ k: 'prism', n: 6, a: 2, h: 6 }] }, tube: { parts: [{ k: 'tube', r: 3, ri: 2, h: 6 }] },
  silo: { parts: [{ k: 'cyl', r: 3, h: 5 }, { k: 'cone', r: 3, h: 3, c: SL_COL[1] }] }, arch: { parts: [{ k: 'cyl', r: 3, h: 6, op: 0.4 }, { k: 'sph', r: 3, c: SL_COL[1], at: [0, 0, 3] }] }, con: { parts: [{ k: 'cone', r: 3, h: 6 }], cut: { p: 0, t: 30, a: 0 }, marks: null }, net: { parts: [{ k: 'cyl', r: 2, h: 5 }], net: { t: 0.45 } },
  ax: { ax: { L: 5, tick: 1 }, unit: 'หน่วย' }, pt: { ax: { L: 5, tick: 1, k: 'pt', p: [3, 4, 3.5] }, unit: 'หน่วย' }, vec: { ax: { L: 5, tick: 1, k: 'pt', vec: 1, p: [3, 4, 3.5] }, unit: 'หน่วย' }, ccyl: { ax: { L: 5, k: 'cyl', p: [3, 4, 3.5] }, unit: 'หน่วย' }, csph: { ax: { L: 5, k: 'sph', p: [3, 4, 3.5] }, unit: 'หน่วย' }
};
function slMake(t) { const f = Object.assign({ v: 1, marks: t.ax ? null : { d: 1 } }, JSON.parse(JSON.stringify(t))); f.parts = slStand(f.parts || []); if (f.net) f.net.id = f.parts[0].id; if (f.net) { const r = { f, cam: SL_CAM.slice() }; slFace3(r); f.view = r.cam; } return f; }
function slPut(f, at, w) {
  if (!S.page || !planSimOk({})) return false; const pg = $('#page'), small = pg && pg.getBoundingClientRect().width / W < 0.6; w = w || (small ? Math.min(W - 60, 640) : 400); f = Object.assign({ as: 0.86 }, f); const o = slReady(sgClean(f)); f.cw = w / ((Math.min(w, w * f.as) / 2 - SL_PAD) / o.R); const [x, y] = at || viewSpot(w, w * f.as); addItem(Object.assign({ type: 'svg', x: Math.round(x), y: Math.round(y) }, slItem(f, w))); return true;
}
const slAdd = (k) => (SL_TPL[k] ? slPut(slMake(SL_TPL[k])) : false);
/* its group in the sheet of models; the number shown */
function slSheet(host, q) {
  const L = SOL_LIST.filter((x) => !q || (x[1] + ' ' + x[2] + ' ' + x[3]).toLowerCase().includes(q)); host.innerHTML = ''; if (!L.length) return 0; host.id = 'slPick'; const h = slEl('h3', '', 'รูปทรงและพิกัดสามมิติ'), g = slEl('div', 'simgrid'); host.append(h, g);
  for (const [k, n, d] of L) { const b = slEl('button', 'simpick'); b.type = 'button'; const f = slMake(SL_TPL[k]); f.as = 0.6; b.innerHTML = cleanSvg(slStill(Object.assign({}, f, { marks: null }), 300, 1)) || ''; const sv = b.querySelector('svg'); if (sv) sv.style.cssText = 'width:100%;height:auto;display:block;border-radius:8px;background:#FFFFFF;border:1px solid var(--line)'; b.append(slEl('b', '', n), slEl('span', '', d)); b.onclick = () => { $('#simSheet').hidden = true; slAdd(k); }; g.appendChild(b); } return L.length;
}
/* typed words that say one solid and its sizes and nothing else; null: not surely one, the other readers go on */
function slText(text) {
  let t = String(text || '').replace(/[๐-๙]/g, (c) => c.charCodeAt(0) - 3664).replace(/\$|\\text\{([^}]*)\}|\\,/g, (m, a) => (a ? ' ' + a + ' ' : ' ')).replace(/\\times|[×✕]/g, ' x ').replace(/\^\{?\\circ\}?/g, '°').replace(/\u00A0/g, ' ').replace(/,(?=\d{3}\b)/g, '').toLowerCase().trim(); if (!t || t.length > 160 || t.split('\n').length > 3) return null;
  const N = '(\\d+(?:\\.\\d+)?)', U = '(?:\\s*(cm|ซม\\.?|เซนติเมตร|mm|มม\\.?|มิลลิเมตร|เมตร|ม\\.|m|นิ้ว|หน่วย|inch(?:es)?|units?)(?![a-zก-๙]))?', un = {}, take = (re) => { const m = new RegExp(re).exec(t); if (!m) return null; t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); return m; }, num = (words) => { const m = take('(?:' + words + ')\\s*(?:ยาว|เป็น|เท่ากับ|=)?\\s*' + N + U); if (!m) return null; if (m[2]) un[/^(cm|ซม|เซน)/.test(m[2]) ? 'cm' : /^(mm|มม|มิล)/.test(m[2]) ? 'mm' : /^(m|ม\.|เมตร)/.test(m[2]) ? 'm' : /^(นิ้ว|inch)/.test(m[2]) ? 'นิ้ว' : 'หน่วย'] = 1; return +m[1]; };
  const kinds = [['tube', 'ทรงกระบอกกลวง|hollow cylinder'], ['cyl', 'ทรงกระบอก(?:ตรง)?|cylinder'], ['frus', 'กรวย(?:ยอด)?ตัด|frustum(?: of a cone)?'], ['cone', '(?:ทรง)?กรวย(?:กลม)?(?:ตรง)?|cone'], ['sph', 'ทรงกลม(?:ตัน)?|sphere'], ['cube', '(?:ทรง)?ลูกบาศก์|cube'], ['pyr3', 'พีระมิดฐาน(?:เป็น)?(?:รูป)?สามเหลี่ยม(?:ด้านเท่า)?'], ['pyr6', 'พีระมิดฐาน(?:เป็น)?(?:รูป)?หกเหลี่ยม(?:ด้านเท่า)?'], ['pyr4', 'พีระมิด(?:ฐาน(?:เป็น)?(?:รูป)?สี่เหลี่ยม(?:จัตุรัส)?)?(?:ตรง)?|square pyramid|pyramid'], ['pr3', 'ปริซึม(?:ฐาน)?สามเหลี่ยมด้านเท่า'], ['pr6', 'ปริซึม(?:ฐาน)?หกเหลี่ยม(?:ด้านเท่า)?|hexagonal prism'], ['box', '(?:กล่อง|ทรง|ปริซึม)สี่เหลี่ยม(?:มุมฉาก|ผืนผ้า)?|กล่อง|cuboid|rectangular (?:prism|box)']];
  let k = null; for (const [n, re] of kinds) if (take(re)) { k = n; break; } if (!k) return null; let q = null;
  const three = take(N + '\\s*[x*]\\s*' + N + '\\s*[x*]\\s*' + N + U), r2 = k === 'frus' ? num('รัศมี(?:ด้าน|ฐาน)?บน') : k === 'tube' ? num('รัศมี(?:ภาย)?ใน|inner radius') : null, dia = num('เส้นผ่านศูนย์กลาง|เส้นผ่านศก\\.?|diameter|d(?= *=)'), rad = num('รัศมี(?:ของ)?(?:ฐาน)?(?:ด้านล่าง|ล่าง|(?:ภาย)?นอก)?|(?:outer )?radius|r(?= *=| *\\d)'), side = num('ด้าน(?:ของ)?(?:ฐาน)?(?:ละ)?|ความยาวด้าน(?:ฐาน)?|ขอบ|side|a(?= *=)'), wide = num('(?:ความ)?กว้าง|width|w(?= *=)'), high = num('(?:ส่วน|ความ)?สูง|height|h(?= *=)'), long = num('(?:ความ)?ยาว|length|l(?= *=)'), r = rad != null ? rad : dia != null ? dia / 2 : null;
  if (three && three[4]) un[/^(cm|ซม|เซน)/.test(three[4]) ? 'cm' : /^(mm|มม|มิล)/.test(three[4]) ? 'mm' : /^(m|ม\.|เมตร)/.test(three[4]) ? 'm' : /^(นิ้ว|inch)/.test(three[4]) ? 'นิ้ว' : 'หน่วย'] = 1; if (Object.keys(un).length > 1) return null;
  t = t.replace(/รูป(?:ทรง)?|วาด|ขนาด|จงหา|ปริมาตร|พื้นที่ผิว|ของ|และ|ที่มี|ซึ่งมี|มี|กับ|ให้|เป็น|ความ|อันหนึ่ง|นี้|ด้วย|draw|find|volume|surface area|\bof\b|\band\b|\bwith\b|\bthe\b|\ban?\b|[.,;:?()=\s]/g, ''); if (t) return null;
  const only = (...L) => L.every((x) => x == null), P = (x) => x != null && x > 0 && x <= SG_BIG;
  if (k === 'box') { if (three) q = { k: 'box', w: +three[1], l: +three[2], h: +three[3] }; else if (P(wide) && P(long) && P(high)) q = { k: 'box', w: wide, l: long, h: high }; if (!only(r, side, r2) || (three && !only(wide, long, high))) return null; } else if (three) return null;
  else if (k === 'cube') { const s = side != null ? side : long; if (P(s) && only(r, wide, high)) q = { k: 'box', l: s, w: s, h: s }; } else if (k === 'sph') { if (P(r) && only(side, wide, high, long)) q = { k: 'sph', r }; }
  else if (k === 'cyl' || k === 'cone' || k === 'tube' || k === 'frus') { const h = high != null ? high : long; if (P(r) && P(h) && only(side, wide)) { if (k === 'cyl') q = { k: 'cyl', r, h }; else if (k === 'cone') q = { k: 'cone', r, h }; else if (P(r2) && r2 < r) q = k === 'tube' ? { k: 'tube', r, ri: r2, h } : { k: 'cone', r, r2, h }; } }
  else { const s = side != null ? side : wide != null && long != null && wide === long ? wide : null, h = high != null ? high : k.startsWith('pr') ? long : null; if (P(s) && P(h) && r == null) q = { k: k.startsWith('pyr') ? 'pyr' : 'prism', n: +k.slice(-1), a: s, h }; }
  return q ? { unit: Object.keys(un)[0] || (/[0-9]/.test(text) ? 'หน่วย' : 'cm'), parts: [q] } : null;
}
/* beside the words that say it; false when they are not surely a solid */
function slFromText(text, box) { const t = slText(text); if (!t) return false; const w = 380, h = w * 0.86, ps = picSpot(box, w, h), at = ps ? ps.at : [sgClamp(box[0], 12, W - w - 12), sgClamp(box[3] + 10, 12, H - 12 - h)]; clearSel(); slPut(slMake(t), at, ps ? ps.w : w); return true; }
const slLog = () => [...SLR.values()].filter((r) => r.shown).map((r) => 'solid ' + r.f.parts.length + ' parts ' + r.how + ' ' + (r.ms || 0).toFixed(1) + ' ms ' + r.cv.width + 'x' + r.cv.height).join('; ') + (SLG.why ? ' ' + SLG.why : '');

