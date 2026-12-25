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
function sgSelf(P) { const n = P.length; for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = P[i], b = P[i + 1], c = P[j], d = P[(j + 1) % n]; const u = sgSide2(a, b, c), v = sgSide2(a, b, d); if (u * v <= 0 && sgSide2(c, d, a) * sgSide2(c, d, b) <= 0) { if (Math.abs(u) + Math.abs(v) < 1e-12) { /* on one line: only where they lie over each other */ const k = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 0 : 1; if (Math.max(a[k], b[k]) < Math.min(c[k], d[k]) - 1e-9 || Math.max(c[k], d[k]) < Math.min(a[k], b[k]) - 1e-9) continue; } return true; } } return false; }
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
/* ---------- solids made from a drawing (task 9.2; app/solidraw.js reads the drawing) ----------
   ext  an outline p with holes hs, pulled up to h        rev  a half outline p ([r, z], closed along the axis) turned round z by a
   swp  a section p, hs moved along a path w (flat)       msh  a stored mesh: what three views have in common (sgViews)
   An outline is a list of points [x, y], [x, y, 1] when the line is bent there, or an ellipse { c: [x, y], a, b, t }.
   All four are a mesh first (sgMake: closed, faces that are flat or smooth, sharp edges between them) and share one ray (sgRayMesh) ---------- */
const SG_LOOP = 48 /* points of an outline */, SG_HOLE = 8, SG_MV = 1600, SG_MF = 1600, SG_BEST = 4;
/* bent stretches of a line drawn finer: a curve through the points, corner to corner; k pieces between two points */
function sgDense(P, shut, k) {
  const n = P.length; if (k > 2) k = Math.max(2, Math.min(k, Math.round(52 / n))); const out = [], at = (i) => (shut ? P[(i + n) % n] : P[i]), m = shut ? n : n - 1, d = (a, b) => Math.sqrt(Math.max(1e-9, Math.hypot(b[0] - a[0], b[1] - a[1])));
  for (let i = 0; i < m; i++) {
    const b = at(i), c = at(i + 1); out.push([b[0], b[1], b[2] ? 1 : 0]); if (!(b[2] || c[2]) || k < 2) continue; const a = (b[2] && at(i - 1)) || [2 * b[0] - c[0], 2 * b[1] - c[1]], e = (c[2] && at(i + 2)) || [2 * c[0] - b[0], 2 * c[1] - b[1]], u = d(a, b), v = d(b, c), w = d(c, e);
    const s = [0, 1].map((j) => [v * ((b[j] - a[j]) / u - (c[j] - a[j]) / (u + v) + (c[j] - b[j]) / v), v * ((c[j] - b[j]) / v - (e[j] - b[j]) / (v + w) + (e[j] - c[j]) / w)]);
    for (let q = 1; q < k; q++) { const t = q / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => (2 * t3 - 3 * t2 + 1) * b[j] + (t3 - 2 * t2 + t) * s[j][0] + (3 * t2 - 2 * t3) * c[j] + (t3 - t2) * s[j][1]).concat(1)); }
  }
  if (!shut) { const z = P[n - 1]; out.push([z[0], z[1], z[2] ? 1 : 0]); } return out;
}
const sgFine = (N) => (N == null || N >= 40 ? SG_BEST : 2);
/* a place well inside the area of an outline with holes: where a handle can stand */
function sgSeat(q) { const P = sgLoop(q.p, 24), H = sgHoles(q).map((l) => sgLoop(l, 24)), c = sgLoopC(q.p), ok = (x, y) => sgIn2(P, x, y) && !H.some((h) => sgIn2(h, x, y)); if (ok(c[0], c[1])) return c; let b = c, bd = -1; for (const t of sgEars([P].concat(H))) { const A = [].concat(P, ...H), m = [0, 1].map((i) => (A[t[0]][i] + A[t[1]][i] + A[t[2]][i]) / 3), d = Math.abs(sgSide2(A[t[0]], A[t[1]], A[t[2]])) + (m[0] > c[0] ? 0.1 * q.by * q.bx : 0); if (d > bd) { bd = d; b = m; } } return b; }
/* the points of an outline, counter-clockwise */
function sgLoop(L, N) {
  if (!Array.isArray(L)) { const n = N == null ? SG_N : Math.max(16, N), c = Math.cos(L.t || 0), s = Math.sin(L.t || 0), P = []; for (let i = 0; i < n; i++) { const w = SG_TAU * i / n, x = L.a * Math.cos(w), y = L.b * Math.sin(w); P.push([L.c[0] + x * c - y * s, L.c[1] + x * s + y * c, 1]); } return P; }
  const P = sgDense(L, true, sgFine(N)); if (sgArea2(P) < 0) P.reverse(); const k = P.findIndex((p) => !p[2]); return k > 0 ? P.slice(k).concat(P.slice(0, k)) : P;
}
const sgLoopA = (L) => (Array.isArray(L) ? Math.abs(sgArea2(sgLoop(L))) : Math.PI * L.a * L.b), sgLoopP = (L) => { if (Array.isArray(L)) return sgRound(sgLoop(L)); const h = ((L.a - L.b) / (L.a + L.b)) ** 2; return Math.PI * (L.a + L.b) * (1 + 3 * h / (10 + Math.sqrt(4 - 3 * h))); };
/* the middle of the area; how far it reaches [x0, y0, x1, y1] */
function sgLoopC(L) { if (!Array.isArray(L)) return L.c.slice(); const P = sgLoop(L); let A = 0, x = 0, y = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length], c = a[0] * b[1] - a[1] * b[0]; A += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; }); return [x / (3 * A), y / (3 * A)]; }
function sgLoopB(L) { if (!Array.isArray(L)) { const c = Math.cos(L.t || 0), s = Math.sin(L.t || 0), w = Math.hypot(L.a * c, L.b * s), h = Math.hypot(L.a * s, L.b * c); return [L.c[0] - w, L.c[1] - h, L.c[0] + w, L.c[1] + h]; } const P = sgLoop(L), f = (g, i) => g(...P.map((p) => p[i])); return [f(Math.min, 0), f(Math.min, 1), f(Math.max, 0), f(Math.max, 1)]; }
/* moved, then stretched along x and y; a round one that is stretched unevenly while it lies aslant becomes points */
function sgLoopMap(L, dx, dy, kx, ky) {
  if (Array.isArray(L)) return L.map((p) => [(p[0] + dx) * kx, (p[1] + dy) * ky].concat(p[2] ? 1 : [])); const c = [(L.c[0] + dx) * kx, (L.c[1] + dy) * ky], q = Math.abs(kx - ky) < 1e-9, up = Math.abs(Math.sin(2 * (L.t || 0))) < 1e-9; if (q || Math.abs(L.a - L.b) < 1e-9 || up) { const side = !q && up && Math.abs(Math.sin(L.t || 0)) > 0.5; return { c, a: L.a * (side ? ky : kx), b: L.b * (side ? kx : ky), t: q || up ? L.t || 0 : 0 }; }
  return sgLoopMap(sgLoop(L, 24), dx, dy, kx, ky);
}
const sgAllBent = (L) => !Array.isArray(L) || L.some((p) => p[2]), sgCircle = (L) => !Array.isArray(L) && Math.abs(L.a - L.b) < 1e-6 * L.a;

/* V points, F facets { g, L: loops of points counter-clockwise from outside, th, tip }: facets of one g are one smooth face, g 0 is a flat
   face by itself. Where two faces meet is a sharp edge { p, c, n: the way out at every piece }; where three meet, a corner */
function sgMake(V, F) {
  const M = { V, T: [], F: [], faces: [], E: [], C: [], gen: 1 }, G = new Map(), K = V.length, H = new Map();
  for (const f of F) {
    const n = sgNormal(V, f.L[0]); let k; if (!f.g) k = sgFlat(M, f.L, n, f.th);
    else { k = G.get(f.g); if (k == null) { k = M.faces.length; G.set(f.g, k); M.faces.push({ Q: [], nv: new Map(), th: f.th, tip: f.tip }); } const l = f.L[0], S = M.faces[k]; S.Q.push(l); if (l.length < 5) for (let i = 1; i + 1 < l.length; i++) { M.T.push([l[0], l[i], l[i + 1]]); M.F.push(k); } else { const m = M.faces.length; sgFlat(M, f.L, n, ''); M.faces.length = m; for (let i = M.F.length - 1; i >= 0 && M.F[i] === m; i--) M.F[i] = k; }
      let w = [0, 0, 0]; for (let i = 1; i + 1 < l.length; i++) w = sgAdd(w, sgCross(sgSub(V[l[i]], V[l[0]]), sgSub(V[l[i + 1]], V[l[0]]))); for (const i of l) { const o = S.nv.get(i); S.nv.set(i, o ? sgAdd(o, w) : w); } }
    for (const l of f.L) for (let i = 0; i < l.length; i++) H.set(l[i] * K + l[(i + 1) % l.length], [k, n]);
  }
  for (const f of M.faces) if (f.nv) for (const [i, n] of f.nv) f.nv.set(i, sgUnit(n));
  /* sharp edges, joined into lines as long as the same two faces meet */
  const S = new Map(), deg = new Map(); for (const [k, [a, n]] of H) { const i = Math.floor(k / K), j = k % K; if (i > j) continue; const o = H.get(j * K + i); if (!o || o[0] === a) continue; const w = Math.min(a, o[0]) + '_' + Math.max(a, o[0]); if (!S.has(w)) S.set(w, []); S.get(w).push([i, j, sgUnit(sgAdd(n, o[1])), a, o[0]]); for (const e of [i, j]) deg.set(e, (deg.get(e) || 0) + 1); }
  for (const L of S.values()) {
    const at = new Map(), done = new Set(), put = (v, i) => { if (!at.has(v)) at.set(v, []); at.get(v).push(i); }; L.forEach((e, i) => { put(e[0], i); put(e[1], i); }); const go = (v, i) => { const p = [v], n = []; while (i != null && !done.has(i)) { done.add(i); const e = L[i]; v = e[0] === v ? e[1] : e[0]; p.push(v); n.push(e[2]); const N = at.get(v); i = N.length === 2 && deg.get(v) === 2 ? N.find((x) => !done.has(x)) : null; } return [p, n]; };
    const keep = ([p, n]) => { if (p.length < 2) return; const a = V[p[0]], z = V[p[p.length - 1]], u = sgSub(z, a), l = sgLen(u); const flat = p[0] !== p[p.length - 1] && l > 0 && p.every((i) => sgLen(sgCross(sgSub(V[i], a), u)) / l < 1e-6 * l); M.E.push(flat ? { p: [p[0], p[p.length - 1]], c: 0, n: [n[0]], f: L[0].slice(3) } : { p, c: 1, n, f: L[0].slice(3) }); };
    for (const [v, N] of at) if (N.length !== 2 || deg.get(v) !== 2) for (const i of N) if (!done.has(i)) keep(go(v, i)); L.forEach((e, i) => { if (!done.has(i)) keep(go(e[0], i)); });
  }
  const C = new Set(); for (const [v, n] of deg) if (n > 2) C.add(v); for (const f of M.faces) if (f.tip != null) C.add(f.tip); M.C = [...C]; return M;
}
/* where the line o + t d is inside a closed mesh. Nearly all lines asked for run one way (to the reader), so the mesh is laid flat along that
   way once, sorted into squares, and each line only asks the triangles of its square */
function sgRayMesh(M, o, d) {
  const R = M.rc || (M.rc = []); let c = R.find((x) => x.d[0] === d[0] && x.d[1] === d[1] && x.d[2] === d[2]);
  if (!c) {
    const l = sgDot(d, d), n = sgUnit(d), [u, v] = sgFrame(n), K = M.V.length, X = new Float64Array(K), Y = new Float64Array(K), Z = new Float64Array(K); let x0 = 1e99, y0 = 1e99, x1 = -1e99, y1 = -1e99; for (let i = 0; i < K; i++) { const p = M.V[i]; X[i] = sgDot(p, u); Y[i] = sgDot(p, v); Z[i] = sgDot(p, d) / l; x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); }
    const m = Math.max(2, Math.min(48, Math.round(Math.sqrt(M.T.length)))), sx = m / (x1 - x0 || 1), sy = m / (y1 - y0 || 1), at = new Int32Array(m * m + 1), box = (t) => { const [a, b, e] = t, q = (f, g, s) => Math.min(m - 1, Math.max(0, Math.floor((f - g) * s))); return [q(Math.min(X[a], X[b], X[e]), x0, sx), q(Math.max(X[a], X[b], X[e]), x0, sx), q(Math.min(Y[a], Y[b], Y[e]), y0, sy), q(Math.max(Y[a], Y[b], Y[e]), y0, sy)]; }, B = M.T.map(box);
    for (const b of B) for (let j = b[2]; j <= b[3]; j++) for (let i = b[0]; i <= b[1]; i++) at[j * m + i + 1]++; for (let i = 0; i < m * m; i++) at[i + 1] += at[i]; const T = new Int32Array(at[m * m]), w = at.slice(); B.forEach((b, k) => { for (let j = b[2]; j <= b[3]; j++) for (let i = b[0]; i <= b[1]; i++) T[w[j * m + i]++] = k; });
    c = { d: d.slice(), u, v, l, X, Y, Z, x0, y0, x1, y1, m, sx, sy, at, T }; R.push(c); if (R.length > 3) R.shift();
  }
  const { X, Y, Z } = c, x = sgDot(o, c.u), y = sgDot(o, c.v), z = sgDot(o, d) / c.l; if (x < c.x0 || x > c.x1 || y < c.y0 || y > c.y1) return []; const q = Math.min(c.m - 1, Math.floor((y - c.y0) * c.sy)) * c.m + Math.min(c.m - 1, Math.floor((x - c.x0) * c.sx)), I = [];
  /* a side is asked the same way for both of its triangles, so a line never slips between them */
  const s = (i, j) => (i < j ? (X[j] - X[i]) * (y - Y[i]) - (Y[j] - Y[i]) * (x - X[i]) : -((X[i] - X[j]) * (y - Y[j]) - (Y[i] - Y[j]) * (x - X[j]))), pos = (i, j, e) => (e === 0 ? i < j : e > 0);
  for (let k = c.at[q]; k < c.at[q + 1]; k++) { const [a, b, e] = M.T[c.T[k]], p = s(b, e), r = s(e, a), t = s(a, b), f = pos(b, e, p); if (pos(e, a, r) !== f || pos(a, b, t) !== f) continue; const A = p + r + t; if (!A) continue; I.push([(p * Z[a] + r * Z[b] + t * Z[e]) / A - z, f ? -1 : 1]); }
  I.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const out = []; let w = 0, from = 0; for (const [t, k] of I) { const was = w; w += k; if (was <= 0 && w > 0) from = t; else if (was > 0 && w <= 0 && t > from) { const z0 = out[out.length - 1]; if (z0 && from - z0[1] < 1e-9) z0[1] = t; else out.push([from, t]); } } return out;
}
/* the runs of an outline from corner to corner: the smooth face each side belongs to, 0 a flat one */
function sgRuns(P, shut, id) { const n = P.length, g = []; let k = 0; for (let i = 0; i < (shut ? n : n - 1); i++) { const a = P[i], b = P[(i + 1) % n]; if (!a[2] || !k) k = id.n++; g.push(a[2] || b[2] ? k : 0); } return g; }
const sgHoles = (q) => q.hs || [], sgFaceA = (q) => sgLoopA(q.p) - sgHoles(q).reduce((s, l) => s + sgLoopA(l), 0), sgFaceP = (q) => [q.p].concat(sgHoles(q)).reduce((s, l) => s + sgLoopP(l), 0);
/* an outline of its own middle and size, everything in it going along; null when it is none */
function sgOutL(L, m) {
  if (L && typeof L === 'object' && !Array.isArray(L)) { if (!Array.isArray(L.c)) return null; const a = sgNum(L.a, 0, 0, SG_BIG), b = sgNum(L.b, 0, 0, SG_BIG), x = sgNum(L.c[0], NaN, -SG_BIG, SG_BIG), y = sgNum(L.c[1], NaN, -SG_BIG, SG_BIG); return a > 1e-3 && b > 1e-3 && isFinite(x) && isFinite(y) ? { c: [sgR(x), sgR(y)], a: sgR(a), b: sgR(b), t: sgR(sgNum(L.t, 0, -7, 7)) } : null; }
  const P = sgPts(L, m || SG_LOOP); if (!P || P.length < 3) return null; const D = sgDense(P, true, SG_BEST), s = Math.max(sgSpan(D, 0), sgSpan(D, 1)), A = sgArea2(D); if (!(s > 1e-3) || Math.abs(A) < 1e-4 * s * s || sgSelf(D)) return null; return A < 0 ? P.reverse() : P;
}
function sgPts(L, m) { if (!Array.isArray(L)) return null; const P = []; for (const v of L.slice(0, m)) { if (!Array.isArray(v)) return null; const a = sgNum(v[0], NaN, -SG_BIG, SG_BIG), b = sgNum(v[1], NaN, -SG_BIG, SG_BIG); if (!isFinite(a) || !isFinite(b)) return null; const z = P[P.length - 1]; if (z && Math.hypot(z[0] - a, z[1] - b) < 1e-4) continue; P.push([sgR(a), sgR(b)].concat(v[2] ? 1 : [])); } if (P.length > 1 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-4) P.pop(); return P; }
/* the outline and its holes, the holes really inside it and apart from each other */
function sgOutline2(q, o) {
  const p = sgOutL(q.p); if (!p) return false; const hs = [], P = sgLoop(p, 48), cross = (A, B) => { for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) { const a = A[i], b = A[(i + 1) % A.length], c = B[j], d = B[(j + 1) % B.length]; if (sgSide2(a, b, c) * sgSide2(a, b, d) <= 0 && sgSide2(c, d, a) * sgSide2(c, d, b) <= 0) return true; } return false; };
  for (const h of (Array.isArray(q.hs) ? q.hs : []).slice(0, SG_HOLE)) { const l = sgOutL(h); if (!l) continue; const H = sgLoop(l, 48); if (!H.every((v) => sgIn2(P, v[0], v[1])) || cross(P, H) || hs.some((x) => { const X = sgLoop(x, 48); return cross(X, H) || sgIn2(X, H[0][0], H[0][1]) || sgIn2(H, X[0][0], X[0][1]); })) continue; hs.push(l); }
  const b = sgLoopB(p), m = (l) => sgLoopR(sgLoopMap(l, -(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2, 1, 1)); o.p = m(p); if (hs.length) o.hs = hs.map(m); o.by = sgR(b[2] - b[0]); o.bx = sgR(b[3] - b[1]); return true;
}
const sgLoopR = (L) => (Array.isArray(L) ? L.map((p) => p.map(sgR)) : { c: L.c.map(sgR), a: sgR(L.a), b: sgR(L.b), t: sgR(L.t || 0) });
const sgStretch = (q, kx, ky) => { const o = Object.assign({}, q, { p: sgLoopMap(q.p, 0, 0, kx, ky) }); if (q.hs) o.hs = q.hs.map((l) => sgLoopMap(l, 0, 0, kx, ky)); return o; };
/* the sharp corners that say which prism it is; 0 when a side is bent */
const sgCorners = (L) => (sgAllBent(L) ? 0 : L.length);
/* sides of an outline pulled up, or moved along: ring k to ring k + 1 */
function sgWalls(F, rows, g, th) { for (let k = 0; k + 1 < rows.length; k++) { const A = rows[k], B = rows[k + 1], n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push({ g: g(i, k), L: [[A[i], A[j], B[j], B[i]]], th }); } } }

/* a half outline: does it run up the axis and out again, one radius at each height? then the bent side from the bottom to the top */
function sgSideOf(D) { const n = D.length, k = D.findIndex((p, i) => p[0] < 1e-9 && D[(i + n - 1) % n][0] < 1e-9 && p[1] < D[(i + n - 1) % n][1]); if (k < 0) return null; const S = D.slice(k).concat(D.slice(0, k)); for (let i = 1; i < n; i++) if (S[i][1] < S[i - 1][1] - 1e-9 || (S[i][0] < 1e-9 && i < n - 1)) return null; return S; }
const sgRim = (S) => { let i = S.length - 1; while (i > 0 && S[i - 1][1] > S[S.length - 1][1] - 1e-9) i--; return i; };
/* the wall t thick, measured straight through it: the inside is all that is farther than t from the outside; open at the top. null: too thick,
   or nothing to open */
function sgHollow(D, t) {
  const S = sgSideOf(D); if (!S) return null; const rim = sgRim(S), z0 = S[0][1], z1 = S[rim][1], C = []; if (S[rim][0] < t * 1.4) return null;
  for (let i = 0; i < rim; i++) { const a = S[i], b = S[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (t / 6))); for (let j = 0; j <= Math.min(n, 400); j++) { const k = Math.min(1, j / n); C.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } }
  const rin = (z) => { let r = 1e9; for (const p of C) { const e = Math.abs(p[1] - z); if (e < t) r = Math.min(r, p[0] - Math.sqrt(t * t - e * e)); } return r; }, N = 34, L = []; let lo = null; for (let i = N; i >= 0; i--) { const z = z0 + (z1 - z0) * i / N, r = rin(z); if (!(r > 1e-6) || r > 1e8) { lo = z; break; } L.push([r, z, 1]); } if (L.length < 3 || lo == null) return null;
  let a = lo, b = L[L.length - 1][1]; for (let i = 0; i < 40; i++) { const m = (a + b) / 2, r = rin(m); if (r > 1e-6 && r < 1e8) b = m; else a = m; } if (L[L.length - 1][1] - b > 1e-3 * (z1 - z0)) L.push([rin(b), b, 1]); else L[L.length - 1][1] = b; L[0][2] = 0; const e = L[L.length - 1]; if (e[0] > 1e-3 * S[rim][0]) { e[2] = 0; L.push([0, b, 0]); } else { e[0] = 0; e[2] = 0; }
  return { D: S.slice(0, rim).concat([[S[rim][0], z1, 0]], L), in: L.map((p) => p.slice(0, 2)) };
}
function sgRevD(q, N) { const D = sgLoop(q.p, N), H = q.t ? sgHollow(sgLoop(q.p), q.t) : null; if (!H) return D; return sgFine(N) > 2 ? H.D : H.D.filter((p, i) => !p[2] || i % 2); }
const sgTurnV = (D) => { let s = 0; D.forEach((a, i) => { const b = D[(i + 1) % D.length]; s += (a[0] * a[0] + a[0] * b[0] + b[0] * b[0]) * (b[1] - a[1]) / 6; }); return s; };
/* along a path: where it is, its way across at every point (longer at a corner, so the pipe keeps its width) */
function sgPath(q, N) {
  const D = sgDense(q.w, false, sgFine(N)), n = D.length, u = []; for (let i = 0; i + 1 < n; i++) { const l = Math.hypot(D[i + 1][0] - D[i][0], D[i + 1][1] - D[i][1]) || 1; u.push([(D[i + 1][0] - D[i][0]) / l, (D[i + 1][1] - D[i][1]) / l]); }
  const m = D.map((_, i) => { const a = u[Math.max(0, i - 1)], b = u[Math.min(n - 2, i)], k = 1 + a[0] * b[0] + a[1] * b[1]; return k < 0.3 ? null : [-(a[1] + b[1]) / k, (a[0] + b[0]) / k]; }); return m.some((x) => !x) ? null : { D, u, m };
}
/* how long the line is that runs beside the path at distance s */
const sgLong = (W, s) => { let l = 0; for (let k = 0; k < W.u.length; k++) l += sgAlong(W, k, s); return l; }, sgAlong = (W, k, s) => { const a = W.D[k], b = W.D[k + 1], x = W.m[k], y = W.m[k + 1], u = W.u[k]; return (b[0] + y[0] * s - a[0] - x[0] * s) * u[0] + (b[1] + y[1] * s - a[1] - x[1] * s) * u[1]; };
/* no piece runs backwards inside a bend, and the strip it covers never meets itself */
function sgClear(W, s0, s1) { for (let k = 0; k < W.u.length; k++) if (sgAlong(W, k, s0) < 1e-3 * (s1 - s0) || sgAlong(W, k, s1) < 1e-3 * (s1 - s0)) return false; const at = (s) => W.D.map((p, i) => [p[0] + W.m[i][0] * s, p[1] + W.m[i][1] * s]); return !sgSelf(at(s0).concat(at(s1).reverse())); }

Object.assign(SGK, {
  ext: {
    th: (q) => { const n = sgCorners(q.p); return (q.hs ? 'แท่งมีรู' : n ? SG_PRI[n - 3] || 'ปริซึมหลายเหลี่ยม' : sgCircle(q.p) ? 'ทรงกระบอก' : !Array.isArray(q.p) ? 'ทรงกระบอกฐานวงรี' : 'แท่งหน้าตัดโค้ง'); }, s: () => [['bx', 'กว้าง', 'b'], ['by', 'ลึก', 'c'], ['h', 'สูง', 'h']], def: { h: 2 },
    mesh(q, N) {
      const V = [], F = [], id = { n: 1 }, bot = [], top = []; [q.p].concat(sgHoles(q)).forEach((l, k) => { let P = sgLoop(l, N == null ? SG_N : N); if (k) { P = P.slice().reverse(); const c = P.findIndex((p) => !p[2]); if (c > 0) P = P.slice(c).concat(P.slice(0, c)); } const n = V.length, m = P.length; for (const e of [-1, 1]) for (const p of P) V.push([p[0], p[1], e * q.h / 2]); const A = P.map((_, i) => n + i), B = P.map((_, i) => n + m + i), g = sgRuns(P, true, id); sgWalls(F, [A, B], (i) => g[i], k ? 'ผิวในรู' : 'หน้าข้าง'); bot.push(A.slice().reverse()); top.push(B); });
      F.unshift({ g: 0, L: bot, th: 'ฐาน' }, { g: 0, L: top, th: 'ฐาน' }); return sgMake(V, F);
    },
    ray: (q, M, o, d) => sgRayMesh(M, o, d), vol: (q) => sgFaceA(q) * q.h, area: (q) => 2 * sgFaceA(q) + sgFaceP(q) * q.h, about: (q) => [q.p].concat(sgHoles(q)).some((l) => Array.isArray(l) && sgAllBent(l)),
    dims(q) { const x = q.by / 2, y = q.bx / 2, z = q.h / 2, P = sgLoop(q.p, 24), ext = [0, 1].map((i) => [P.reduce((a, b) => (b[i] > a[i] ? b : a)), P.reduce((a, b) => (b[i] < a[i] ? b : a))]).flat(); return [{ k: 'bx', L: [[[x, -y, -z], [x, y, -z]], [[x, -y, z], [x, y, z]], [[-x, -y, z], [-x, y, z]]] }, { k: 'by', L: [[[-x, y, -z], [x, y, -z]], [[-x, -y, -z], [x, -y, -z]], [[-x, y, z], [x, y, z]]] }, { k: 'h', L: ext.map((p) => [[p[0], p[1], -z], [p[0], p[1], z]]) }]; },
    grip(q) { const P = sgLoop(q.p, 24), a = P.reduce((s, p) => (p[1] > s[1] ? p : s)), b = P.reduce((s, p) => (p[0] > s[0] ? p : s)); const t = sgSeat(q); return [['h', [t[0], t[1], q.h / 2], [0, 0, 1], 1], ['bx', [a[0], a[1], -q.h / 2], [0, 1, 0], 2], ['by', [b[0], b[1], -q.h / 2], [1, 0, 0], 2]]; },
    set(q, k, v) { return k === 'h' ? Object.assign({}, q, { h: v }) : sgStretch(q, k === 'by' ? v / q.by : 1, k === 'bx' ? v / q.bx : 1); }, part(q, o) { if (!sgOutline2(q, o)) return false; o.h = sgR(sgNum(q.h, 2, 0.01, SG_BIG)); return true; }
  },
  rev: {
    th(q) { const D = q.p, n = D.length, ax = D.filter((p) => p[0] < 1e-9).length, full = q.a > 359.9, R = Math.max(...D.map((p) => p[0])), f = (t) => (full ? t : 'ส่วนของ' + t); if (q.t) return 'ทรงกลวงจากการหมุน'; if (!D.some((p) => p[2])) { if (n === 3 && ax === 2) { const c = D.find((p) => p[0] > 1e-9); if (Math.abs(Math.abs(c[1]) - q.h / 2) < 1e-6) return f('กรวย'); } if (n === 4 && ax === 2) { const L = D.filter((p) => p[0] > 1e-9); if (L.every((p) => Math.abs(Math.abs(p[1]) - q.h / 2) < 1e-6) && L[0][1] * L[1][1] < 0) return f(Math.abs(L[0][0] - L[1][0]) < 1e-6 ? 'ทรงกระบอก' : 'กรวยยอดตัด'); } } else if (ax === 2 && D.every((p) => Math.abs(Math.hypot(p[0], p[1]) - R) < 2e-3 * R)) return f('ทรงกลม'); return 'ทรงจากการหมุน'; },
    s: () => [['r', 'รัศมี', 'r'], ['h', 'สูง', 'h']], def: { a: 360 }, turn: 1,
    mesh(q, N) {
      N = N || SG_N; const D = sgRevD(q, N), n = D.length, full = q.a > 359.9, m = full ? N : Math.max(3, Math.round(N * q.a / 360)), c = full ? m : m + 1, t0 = (q.lf ? 270 - q.a : 90) * Math.PI / 180, V = [], F = [], id = { n: 1 }, g = sgRuns(D, true, id), at = D.map((p) => { if (p[0] < 1e-9) { V.push([0, 0, p[1]]); return Array(m + 1).fill(V.length - 1); } const L = []; for (let j = 0; j < c; j++) { const w = t0 + (full ? SG_TAU : q.a * Math.PI / 180) * j / m; V.push([p[0] * Math.cos(w), p[0] * Math.sin(w), p[1]]); L.push(V.length - 1); } if (full) L.push(L[0]); return L; });
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n, a = D[i], b = D[k], A = at[i], B = at[k], one = (L) => L[0] === L[1]; if (one(A) && one(B)) continue; const inner = q.t && b[1] < a[1] - 1e-9;
        if (Math.abs(a[1] - b[1]) < 1e-9 && !g[i]) { /* a flat ring or disc */ const up = b[0] < a[0], O = up ? A : B, I = up ? B : A, ro = (L) => (up ? L : L.slice().reverse()), e = m + (full ? 0 : 1); F.push({ g: 0, th: 'ฐาน', L: full ? [ro(O.slice(0, m))].concat(one(I) ? [] : [ro(I.slice(0, m)).slice().reverse()]) : [ro(O.slice(0, e)).concat(one(I) ? [I[0]] : ro(I.slice(0, e)).slice().reverse())] }); continue; }
        const tip = one(A) ? A[0] : one(B) ? B[0] : null, sharp = tip != null && Math.abs(b[1] - a[1]) > 0.3 * Math.abs(b[0] - a[0]) ? tip : null, G = g[i] || id.n++; for (let j = 0; j < m; j++) F.push({ g: G, th: inner ? 'ผิวด้านใน' : 'ผิวข้าง', tip: sharp, L: [one(A) ? [A[0], B[j + 1], B[j]] : one(B) ? [A[j], A[j + 1], B[0]] : [A[j], A[j + 1], B[j + 1], B[j]]] });
      }
      if (!full) { F.push({ g: 0, th: 'หน้าที่หมุน', L: [at.map((L) => L[0])] }, { g: 0, th: 'หน้าที่หมุน', L: [at.map((L) => L[m]).reverse()] }); } return sgMake(V, F);
    },
    ray: (q, M, o, d) => sgRayMesh(M, o, d), vol: (q) => sgTurnV(sgRevD(q)) * q.a * Math.PI / 180, about: (q) => q.p.some((p) => p[2]) || !!q.t,
    area(q) { const D = sgRevD(q); let s = 0; D.forEach((a, i) => { const b = D[(i + 1) % D.length]; s += (a[0] + b[0]) * Math.hypot(b[0] - a[0], b[1] - a[1]) / 2; }); return s * q.a * Math.PI / 180 + (q.a > 359.9 ? 0 : 2 * Math.abs(sgArea2(D))); },
    dims(q) { const z = sgWide(q), s = q.lf ? -1 : 1; return [{ k: 'r', in: 1, L: q.a > 359.9 ? [[[0, 0, z], null, q.r]] : [[[0, 0, z], [0, s * q.r, z]]] }, { k: 'h', in: 1, L: [[[0, 0, -q.h / 2], [0, 0, q.h / 2]]] }]; }, grip: (q) => [['h', [0, 0, q.h / 2], [0, 0, 1], 1], q.a > 359.9 ? ['r', null, null, 1, sgWide(q)] : ['r', [0, (q.lf ? -1 : 1) * q.r, sgWide(q)], [0, q.lf ? -1 : 1, 0], 1]],
    set(q, k, v) { const o = Object.assign({}, q); if (k === 'r' || k === 'h') { const a = k === 'r' ? v / q.r : 1, b = k === 'h' ? v / q.h : 1; o.p = q.p.map((p) => [p[0] * a, p[1] * b].concat(p[2] ? 1 : [])); } else o[k] = v; return o; },
    part(q, o) {
      let P = sgOutL(q.p); if (!P || !Array.isArray(P)) return false; P = P.map((p) => [Math.max(0, p[0]) < 1e-4 ? 0 : p[0]].concat(p.slice(1))); const D = sgDense(P, true, SG_BEST), R = Math.max(...D.map((p) => p[0])), a = Math.min(...D.map((p) => p[1])), b = Math.max(...D.map((p) => p[1])); if (D.some((p) => p[0] < -1e-3 * R) || sgSelf(D) || !(R > 0.004) || !(b - a > 0.004)) return false;
      o.p = P.map((p) => [sgR(p[0]), sgR(p[1] - (a + b) / 2)].concat(p[2] ? 1 : [])); o.r = sgR(R); o.h = sgR(b - a); o.a = sgR(sgNum(q.a, 360, 5, 360)); if (q.lf) o.lf = 1; const t = sgNum(q.t, 0, 0, SG_BIG); if (t > 0) for (let k = t; k > t / 9 && k > 1e-3; k *= 0.8) if (sgHollow(sgLoop(o.p), k)) { o.t = sgR(k); break; } return true;
    }
  },
  swp: {
    th: (q) => (q.hs ? 'ท่อ' : 'รูปกวาดตามเส้น'), s: () => [['sw', 'หน้าตัดกว้าง', 'b'], ['pl', 'ยาวตามแนว', 'L']], def: {},
    mesh(q, N) {
      const W = sgPath(q, N), V = [], F = [], id = { n: 1 }, gp = sgRuns(W.D, false, { n: 1 }), A = [], Z = [], n = W.D.length; [q.p].concat(sgHoles(q)).forEach((l, k) => { let P = sgLoop(l, Math.min(28, N || 28)); if (k) { P = P.slice().reverse(); const c = P.findIndex((p) => !p[2]); if (c > 0) P = P.slice(c).concat(P.slice(0, c)); } const gs = sgRuns(P, true, id), key = {};
        const rows = W.D.map((c, j) => P.map((p) => { V.push([c[0] + W.m[j][0] * p[0], c[1] + W.m[j][1] * p[0], p[1]]); return V.length - 1; })), base = k * 1e6;
        sgWalls(F, rows, (i, j) => { const a = gs[i], b = gp[j]; if (!a && !b) return 0; const w = (a || 5000 + i) * 1000 + (b || 500 + j); return key[w] || (key[w] = base + Object.keys(key).length + 1); }, k ? 'ผิวด้านใน' : 'ผิวข้าง'); A.push(rows[0].slice().reverse()); Z.push(rows[n - 1]); });
      F.push({ g: 0, L: A, th: 'หน้าตัด' }, { g: 0, L: Z, th: 'หน้าตัด' }); return sgMake(V, F);
    },
    ray: (q, M, o, d) => sgRayMesh(M, o, d), about: (q) => q.w.some((p) => p[2]) || [q.p].concat(sgHoles(q)).some((l) => Array.isArray(l) && sgAllBent(l)),
    vol(q) { const W = sgPath(q); return [q.p].concat(sgHoles(q)).reduce((s, l, i) => s + (i ? -1 : 1) * sgLoopA(l) * sgLong(W, sgLoopC(l)[0]), 0); },
    area(q) { const W = sgPath(q); return 2 * sgFaceA(q) + [q.p].concat(sgHoles(q)).reduce((s, l) => { if (!Array.isArray(l)) return s + sgLoopP(l) * sgLong(W, l.c[0]); const P = sgLoop(l); return s + P.reduce((t, a, i) => { const b = P[(i + 1) % P.length]; return t + Math.hypot(b[0] - a[0], b[1] - a[1]) * sgLong(W, (a[0] + b[0]) / 2); }, 0); }, 0); },
    dims(q) { const W = sgPath(q, 24), e = W.D.length - 1, b = sgLoopB(q.p), at = (j, s, z) => [W.D[j][0] + W.m[j][0] * s, W.D[j][1] + W.m[j][1] * s, z]; return [{ k: 'sw', L: [[at(0, b[0], b[3]), at(0, b[2], b[3])], [at(e, b[0], b[3]), at(e, b[2], b[3])]] }]; }, grip(q) { const W = sgPath(q, 24), b = sgLoopB(q.p), u = W.m[0]; return [['sw', [W.D[0][0] + u[0] * b[2], W.D[0][1] + u[1] * b[2], 0], [u[0], u[1], 0], 2]]; },
    set(q, k, v) { if (k === 'sw') return sgStretch(q, v / q.sw, v / q.sw); const o = Object.assign({}, q), a = v / q.pl; o.w = q.w.map((p) => [p[0] * a, p[1] * a].concat(p[2] ? 1 : [])); return o; },
    part(q, o) {
      const w = sgPts(q.w, 40); if (!w || w.length < 2 || !sgOutline2(q, o)) return false; const x = [0, 1].map((i) => (Math.max(...w.map((p) => p[i])) + Math.min(...w.map((p) => p[i]))) / 2); o.w = w.map((p, i) => [sgR(p[0] - x[0]), sgR(p[1] - x[1])].concat(p[2] && i && i < w.length - 1 ? 1 : [])); const W = sgPath(o); if (!W) return false;
      let k = 1; const half = o.by / 2; while (k > 0.04 && !sgClear(W, -half * k, half * k)) k *= 0.88; if (k <= 0.04) return false; if (k < 1) Object.assign(o, sgStretch(o, k, k)); o.p = sgLoopR(o.p); if (o.hs) o.hs = o.hs.map(sgLoopR); o.sw = sgR(o.by * k); delete o.bx; delete o.by; o.pl = sgR(sgLong(W, 0)); return true;
    }
  },
  msh: {
    th: () => 'ชิ้นงานจากสามด้าน', s: () => [['l', 'กว้าง', 'l'], ['w', 'ลึก', 'w'], ['h', 'สูง', 'h']], def: {}, mesh: (q) => sgMake(Array.from({ length: q.v.length / 3 }, (_, i) => q.v.slice(3 * i, 3 * i + 3)), q.f.map((f) => ({ g: f[0], L: f.slice(1), th: f[0] ? 'ผิวโค้ง' : 'หน้าเรียบ' }))),
    ray: (q, M, o, d) => sgRayMesh(M, o, d), about: (q) => q.f.some((f) => f[0]), vol: (q) => { let v = 0; const M = SGK.msh.mesh(q); for (const [a, b, c] of M.T) v += sgDot(M.V[a], sgCross(M.V[b], M.V[c])) / 6; return v; }, area: (q) => { let a = 0; const M = SGK.msh.mesh(q); for (const [x, y, z] of M.T) a += sgLen(sgCross(sgSub(M.V[y], M.V[x]), sgSub(M.V[z], M.V[x]))) / 2; return a; },
    dims: (q) => SGK.box.dims(q), grip(q) { const top = (i) => { let c = [0, 0, 0], n = 0, m = -1e9; for (let j = 0; j < q.v.length; j += 3) m = Math.max(m, q.v[j + i]); for (const f of q.f) { const l = f[1]; if (!l.every((x) => q.v[3 * x + i] > m - 1e-3)) continue; c = l.reduce((a, x) => sgAdd(a, q.v.slice(3 * x, 3 * x + 3), 1 / l.length), [0, 0, 0]); n = 1; break; } if (!n) for (let j = 0; j < q.v.length; j += 3) if (q.v[j + i] > m - 1e-3) c = q.v.slice(j, j + 3); return c; }; return [['h', top(2), [0, 0, 1], 1], ['l', top(1), [0, 1, 0], 2], ['w', top(0), [1, 0, 0], 2]]; }, set(q, k, v) { const i = { w: 0, l: 1, h: 2 }[k], m = v / q[k]; return Object.assign({}, q, { v: q.v.map((x, j) => (j % 3 === i ? x * m : x)) }); },
    part(q, o) {
      if (!Array.isArray(q.v) || !Array.isArray(q.f) || q.v.length % 3 || q.v.length < 12 || q.v.length > 3 * SG_MV || q.f.length < 4 || q.f.length > SG_MF) return false; const v = q.v.map((x) => sgNum(x, NaN, -SG_BIG, SG_BIG)), n = v.length / 3; if (v.some((x) => !isFinite(x))) return false; const f = [], V = Array.from({ length: n }, (_, i) => v.slice(3 * i, 3 * i + 3)), H = new Set(), b = [0, 1, 2].map((i) => [Math.min(...V.map((p) => p[i])), Math.max(...V.map((p) => p[i]))]), size = Math.max(...b.map((x) => x[1] - x[0])); if (b.some((x) => !(x[1] - x[0] > 0.004))) return false;
      for (const x of q.f) { if (!Array.isArray(x) || x.length < 2 || x.length > 30) return false; const g = Math.round(sgNum(x[0], 0, 0, 999)), L = []; for (const l of x.slice(1)) { if (!Array.isArray(l) || l.length < 3 || l.length > 400 || l.some((i) => !Number.isInteger(i) || i < 0 || i >= n)) return false; L.push(l.slice()); for (let i = 0; i < l.length; i++) { const e = l[i] * n + l[(i + 1) % l.length]; if (l[i] === l[(i + 1) % l.length] || H.has(e)) return false; H.add(e); } } const m = sgNormal(V, L[0]), d = sgDot(m, V[L[0][0]]); if (!(sgLen(m) > 0.5) || L.some((l) => l.some((i) => Math.abs(sgDot(m, V[i]) - d) > 4e-3 * size))) return false; f.push([g].concat(L)); }
      for (const e of H) if (!H.has((e % n) * n + Math.floor(e / n))) return false; const c = b.map((x) => (x[0] + x[1]) / 2); o.v = v.map((x, i) => Math.round((x - c[i % 3]) * 1e4) / 1e4); o.f = f; o.w = sgR(b[0][1] - b[0][0]); o.l = sgR(b[1][1] - b[1][0]); o.h = sgR(b[2][1] - b[2][0]); return SGK.msh.vol(o) > 1e-9;
    }
  }
});
/* the height at which a turned figure is widest */
const sgWide = (q) => { const D = sgLoop(q.p, 24), R = Math.max(...D.map((p) => p[0])), L = D.filter((p) => p[0] > R * 0.999); return Math.min(...L.map((p) => p[1])); };
const sgGet = (q, k) => (k === 'px' ? sgSpan(q.p, 0) : k === 'py' ? sgSpan(q.p, 1) : q[k]);
/* is a number only close (a line drawn by hand was bent, or a round side is many flat ones)? */
const sgAbout = (q) => !!(SGK[q.k].about && SGK[q.k].about(q));

/* ---------- three views become one solid: what is inside all three outlines pulled through ----------
   F the front (y, z), R the side (x, z), T from above (x, y), each { p, hs } round its own middle and of the same sizes. Two of them plain
   rectangles: the third one pulled up says it exactly. Else the three are cut with each other (a tree of planes), pieces in one plane are
   put together again, and the result is kept only when it is closed */
function sgViews(F, R, T) {
  const B = [F, R, T].map((v) => sgLoopB(v.p)), box = (v) => !v.hs && Array.isArray(v.p) && v.p.length === 4 && !sgAllBent(v.p) && v.p.every((p, i) => { const q = v.p[(i + 1) % 4]; return Math.abs(p[0] - q[0]) < 1e-6 || Math.abs(p[1] - q[1]) < 1e-6; }), [f, r, t] = [F, R, T].map(box), w = B[1][2] - B[1][0], l = B[0][2] - B[0][0], h = B[0][3] - B[0][1];
  if (f && r && t) return { k: 'box', l, w, h }; const pull = (v, d, rot, E) => { const q = sgCircle(v.p) && !v.hs ? { k: 'cyl', r: v.p.a, h: d } : sgCircle(v.p) && v.hs && v.hs.length === 1 && sgCircle(v.hs[0]) && Math.hypot(v.hs[0].c[0] - v.p.c[0], v.hs[0].c[1] - v.p.c[1]) < 0.02 * v.p.a ? { k: 'tube', r: v.p.a, ri: v.hs[0].a, h: d } : Object.assign({ k: 'ext', p: E ? E(v.p) : v.p, h: d }, v.hs ? { hs: E ? v.hs.map(E) : v.hs } : {}); if (rot) q.rot = rot; return q; };
  if (f && r) return pull(T, h); if (r && t) return pull(F, w, [90, 0, 90]); if (f && t) return pull(R, l, [0, -90, -90], (L) => sgSwap(L));
  for (const n of [64, 48, 56, 40]) { const m = sgCommon([F, R, T], n); if (m) return m; } return null;
}
/* x and y change places */
const sgSwap = (L) => (Array.isArray(L) ? L.map((p) => [p[1], p[0]].concat(p[2] ? 1 : [])).reverse() : { c: [L.c[1], L.c[0]], a: L.a, b: L.b, t: Math.PI / 2 - (L.t || 0) });
function sgCommon(views, n) {
  const ends = views.map((v) => sgLoopB(v.p)), big = Math.max(...ends.map((b) => Math.max(b[2] - b[0], b[3] - b[1]))), far = big + 1, eps = 1e-6 * big, planes = []; let gid = 0;
  const poly = (v, id, g) => { const m = sgNormal(v, v.map((_, i) => i)); return { v, n: m, d: sgDot(m, v[0]), id, g }; }, plane = (p) => { let k = planes.findIndex((o) => sgDot(o.n, p.n) > 1 - 1e-10 && Math.abs(o.d - p.d) < 1e-5 * big); if (k < 0) { k = planes.length; planes.push({ n: p.n, d: p.d }); } return k; };
  const to = [(a, b, c) => [c, a, b], (a, b, c) => [a, c, b], (a, b, c) => [a, b, c]], solid = (v, k) => { const out = [], P = [v.p].concat(sgHoles(v)).map((l, i) => { const D = Array.isArray(l) ? sgDense(l, true, 3) : sgLoop(l, n); if ((sgArea2(D) < 0) !== i > 0) D.reverse(); return D; }), all = [].concat(...P), flip = k === 1, put = (L, id, g) => { const V = flip ? L.slice().reverse() : L, p = poly(V, 0, g || 0); p.id = plane(p); out.push(p); };
    for (const D of P) { let g = 0; const c = D.findIndex((p) => !p[2]), Q = c > 0 ? D.slice(c).concat(D.slice(0, c)) : D; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]; if (!a[2] || !g) g = ++gid; put([to[k](a[0], a[1], -far), to[k](b[0], b[1], -far), to[k](b[0], b[1], far), to[k](a[0], a[1], far)], 0, a[2] || b[2] ? g : 0); }); }
    for (const t of sgEars(P)) { put(t.map((i) => to[k](all[i][0], all[i][1], far)), 0); put(t.map((i) => to[k](all[i][0], all[i][1], -far)).reverse(), 0); } return out; };
  const flipP = (p) => ({ v: p.v.slice().reverse(), n: sgMul(p.n, -1), d: -p.d, id: p.id, g: p.g });
  const split = (P, p, cf, cb, f, b) => { const s = p.v.map((x) => { const e = sgDot(P.n, x) - P.d; return e < -eps ? 2 : e > eps ? 1 : 0; }), k = s.reduce((a, x) => a | x, 0); if (!k) (sgDot(P.n, p.n) > 0 ? cf : cb).push(p); else if (k === 1) f.push(p); else if (k === 2) b.push(p); else { const A = [], C = []; for (let i = 0; i < p.v.length; i++) { const j = (i + 1) % p.v.length, x = p.v[i], y = p.v[j]; if (s[i] !== 2) A.push(x); if (s[i] !== 1) C.push(x); if ((s[i] | s[j]) === 3) { const t = (P.d - sgDot(P.n, x)) / sgDot(P.n, sgSub(y, x)), q = sgAdd(x, sgSub(y, x), t); A.push(q); C.push(q); } } if (A.length > 2) f.push(Object.assign({}, p, { v: A })); if (C.length > 2) b.push(Object.assign({}, p, { v: C })); } };
  const grow = (N, L) => { if (!L.length) return N; N = N || { P: null, L: [], f: null, b: null }; if (!N.P) { const m = L[L.length >> 1]; N.P = { n: m.n, d: m.d }; } const f = [], b = []; for (const p of L) split(N.P, p, N.L, N.L, f, b); if (f.length) N.f = grow(N.f, f); if (b.length) N.b = grow(N.b, b); return N; };
  const turn = (N) => { if (!N) return N; N.L = N.L.map(flipP); N.P = { n: sgMul(N.P.n, -1), d: -N.P.d }; const f = turn(N.b); N.b = turn(N.f); N.f = f; return N; }, clip = (N, L) => { let f = [], b = []; for (const p of L) split(N.P, p, f, b, f, b); if (N.f) f = clip(N.f, f); b = N.b ? clip(N.b, b) : []; return f.concat(b); }, clipTo = (N, O) => { if (!N) return; N.L = clip(O, N.L); clipTo(N.f, O); clipTo(N.b, O); }, list = (N) => (N ? N.L.concat(list(N.f), list(N.b)) : []);
  const both = (A, C) => { let a = turn(grow(null, A)); const c = grow(null, C); clipTo(c, a); turn(c); clipTo(a, c); clipTo(c, a); a = grow(a, list(c)); return list(turn(a)); };
  let L; try { L = both(both(solid(views[0], 0), solid(views[1], 1)), solid(views[2], 2)); } catch (e) { return null; } if (!L.length) return null;
  /* points that are one; pieces with every point that lies on their sides; then sides that two pieces of one plane share go */
  const V = [], cell = new Map(), tol = 2e-5 * big, ix = (p) => { const c = p.map((x) => Math.floor(x / (4 * tol))); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) for (const i of cell.get((c[0] + a) + ',' + (c[1] + b) + ',' + (c[2] + e)) || []) if (sgDist(V[i], p) < tol) return i; V.push(p); const k = c.join(); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(V.length - 1); return V.length - 1; };
  const by = new Map(); for (const p of L) { const l = p.v.map(ix).filter((x, i, a) => x !== a[(i + 1) % a.length]); if (l.length < 3) continue; if (!by.has(p.id)) by.set(p.id, { g: p.g, n: planes[p.id].n, L: [] }); by.get(p.id).L.push(l); } if (V.length > 6000) return null;
  const cut = new Map(), pieces = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; let c = cut.get(k); if (!c) { const p = V[Math.min(a, b)], u = sgSub(V[Math.max(a, b)], p), l = sgLen(u), w = sgMul(u, 1 / l); c = []; for (let i = 0; i < V.length; i++) { if (i === a || i === b) continue; const q = sgSub(V[i], p), t = sgDot(q, w); if (t > tol && t < l - tol && sgLen(sgAdd(q, w, -t)) < tol) c.push([t, i]); } c = c.sort((x, y) => x[0] - y[0]).map((x) => x[1]); cut.set(k, c); } return [a].concat(a < b ? c : c.slice().reverse()); };
  let faces = []; for (const o of by.values()) {
    const E = new Map(), K = V.length; for (const l of o.L) { const m = [].concat(...l.map((a, i) => pieces(a, l[(i + 1) % l.length]))); for (let i = 0; i < m.length; i++) { const a = m[i], b = m[(i + 1) % m.length], r = b * K + a; if (a === b) continue; if (E.get(r)) { if (E.get(r) === 1) E.delete(r); else E.set(r, E.get(r) - 1); } else E.set(a * K + b, (E.get(a * K + b) || 0) + 1); } }
    const next = new Map(); for (const [k, m] of E) for (let i = 0; i < m; i++) { const a = Math.floor(k / K); if (!next.has(a)) next.set(a, []); next.get(a).push(k % K); } const [u, w] = sgFrame(o.n), D2 = (a, b) => { const d = sgSub(V[b], V[a]); return Math.atan2(sgDot(d, w), sgDot(d, u)); }, loops = [];
    while (next.size) { const s = next.keys().next().value, l = [s]; let a = s, b = next.get(s)[0], guard = 5000, was = null; while (guard--) { const N = next.get(a); if (was != null && N.length > 1) { const d = D2(was, a); b = N.slice().sort((x, y) => { const f = (z) => { let q = D2(a, z) - d; while (q <= -Math.PI) q += SG_TAU; while (q > Math.PI) q -= SG_TAU; return q; }; return f(y) - f(x); })[0]; } else b = N[0]; N.splice(N.indexOf(b), 1); if (!N.length) next.delete(a); if (b === s) break; l.push(b); was = a; a = b; if (!next.has(a)) return null; } if (l.length > 2) loops.push(l); }
    const flat = (l) => l.map((i) => [sgDot(V[i], u), sgDot(V[i], w)]), ar = loops.map((l) => sgArea2(flat(l))), out = loops.map((l, i) => i).filter((i) => ar[i] > 0).sort((a, b) => ar[a] - ar[b]).map((i) => ({ i, L: [loops[i]], P: flat(loops[i]) })); loops.forEach((l, i) => { if (ar[i] > 0) return; const c = flat(l), z = out.find((x) => c.some((p) => sgIn2(x.P, p[0], p[1])) && c.filter((p) => sgIn2(x.P, p[0], p[1])).length >= c.length / 2); if (z) z.L.push(l); }); for (const x of out) faces.push({ g: o.g, L: x.L });
  }
  /* a point in the middle of a straight side of all its faces says nothing */
  const need = new Set(); for (const f of faces) for (const l of f.L) l.forEach((b, i) => { const a = V[l[(i + l.length - 1) % l.length]], c = V[l[(i + 1) % l.length]], u = sgSub(c, a), n = sgLen(u); if (n < tol || sgLen(sgCross(sgSub(V[b], a), u)) / n > tol * 0.5) need.add(b); });
  const nu = new Map(), v = []; faces = faces.map((f) => [f.g].concat(f.L.map((l) => l.filter((i) => need.has(i)).map((i) => { if (!nu.has(i)) { nu.set(i, v.length / 3); v.push(...V[i].map((x) => Math.round(x * 1e4) / 1e4)); } return nu.get(i); })))); if (faces.some((f) => f.slice(1).some((l) => l.length < 3))) return null; const gs = [...new Set(faces.map((f) => f[0]))].filter(Boolean); for (const f of faces) f[0] = f[0] ? gs.indexOf(f[0]) + 1 : 0;
  const o = {}, q = { k: 'msh', v, f: faces }; return SGK.msh.part(q, o) ? q : null;
}
/* does the solid look from the front, the side and above as it was drawn? the first view that does not (0 1 2), or -1 */
function sgMissing(q, views) { const B = sgBody(Object.assign({}, q, { at: [0, 0, 0] }), 40), n = 26; for (let k = 0; k < 3; k++) { const P = sgLoop(views[k].p), H = sgHoles(views[k]).map((l) => sgLoop(l)), b = sgLoopB(views[k].p), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; let all = 0, no = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = b[0] + (b[2] - b[0]) * (i + 0.5) / n, y = b[1] + (b[3] - b[1]) * (j + 0.5) / n; if (!sgIn2(P, x, y) || H.some((h) => sgIn2(h, x, y))) continue; all++; const u = x - c[0], v = y - c[1]; if (!B.ray(k === 0 ? [0, u, v] : k === 1 ? [u, 0, v] : [u, v, 0], k === 0 ? [1, 0, 0] : k === 1 ? [0, 1, 0] : [0, 0, 1]).length) no++; } if (no > 0.05 * all + 2) return k; } return -1; }
/* outlines inside each other: [outside, its holes ...] each */
function sgNest(L) { const up = L.map((a, i) => L.filter((b, j) => j !== i && sgIn2(b, a[0][0], a[0][1])).length), out = L.map((_, i) => i).filter((i) => up[i] % 2 === 0).map((i) => [i]); L.forEach((a, i) => { if (up[i] % 2) { const h = out.find((o) => up[o[0]] === up[i] - 1 && sgIn2(L[o[0]], a[0][0], a[0][1])); if (h) h.push(i); } }); return out; }
const sgVol = (q) => SGK[q.k].vol(q), sgArea = (q) => SGK[q.k].area(q), sgName = (q) => SGK[q.k].th(q);
/* the formulas as they are taught: [letter, formula, with the numbers in (a function of how numbers are written), value, unit power] */
function sgFormula(q) {
  const P = 'π', N = (f) => f, S = '²', C = '³', x = ' × '; if (SGK[q.k].about && q.k !== 'prism') return sgFormula2(q);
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

/* the same for a solid made from a drawing. A sixth entry: the number is only close */
function sgFormula2(q) {
  const P = 'π', S = '²', C = '³', x = ' × ', e = sgAbout(q) ? 1 : 0, V = sgVol(q), A = sgArea(q);
  if (q.k === 'ext') {
    const B = sgFaceA(q), L = sgFaceP(q), c = !Array.isArray(q.p) && !q.hs ? q.p : null, b = c && sgCircle(c) ? ['B', P + 'r' + S, (n) => P + x + n(c.a) + S, B, 2] : c ? ['B', P + 'ab', (n) => P + x + n(c.a) + x + n(c.b), B, 2] : ['B', '', null, B, 2, e];
    return [b, ['V', 'Bh', (n) => n(B) + x + n(q.h), V, 3, e], ['A', '2B + Ph', (n) => '2' + x + n(B) + ' + ' + n(L) + x + n(q.h), A, 2, e]];
  }
  if (q.k === 'swp') { const B = sgFaceA(q); return [['B', '', null, B, 2, e], ['V', 'BL', (n) => n(B) + x + n(V / B), V, 3, e], ['A', '', null, A, 2, e]]; }
  if (q.k === 'msh') return [['V', '', null, V, 3, e], ['A', '', null, A, 2, e]];
  /* turned round an axis: slices across it when there is one radius at each height, else the way the middle of the outline goes */
  const D = sgRevD(q), a = q.a > 359.9 ? '' : '(θ/360°)', part = q.a > 359.9 ? 1 : q.a / 360, z = sgSideOf(D), out = [];
  if (z) out.push(['V', a + P + '∫r' + S + 'dz', null, V, 3, e]); else { const B = Math.abs(sgArea2(D)), R = V / part / (SG_TAU * B); out.push(['B', '', null, B, 2, e], ['R', '', null, R, 1, e], ['V', a + '2' + P + 'RB', (n) => (a ? '(' + n(q.a) + '°/360°) × ' : '') + '2' + P + x + n(R) + x + n(B), V, 3, e]); }
  if (q.t) { const H = sgHollow(sgLoop(q.p), q.t); if (H) out.push(['C', '', null, Math.abs(sgTurnV([[0, H.in[H.in.length - 1][1]], [0, H.in[0][1]]].concat(H.in))) * SG_TAU * part, 3, 1]); }
  const side = D.reduce((s, p, i) => { const w = D[(i + 1) % D.length]; return Math.abs(p[1] - w[1]) < 1e-9 ? s : s + (p[0] + w[0]) * Math.hypot(w[0] - p[0], w[1] - p[1]) / 2; }, 0) * SG_TAU * part; out.push(['L', a + '2' + P + '∫r ds', null, side, 2, e], ['A', '', null, A, 2, e]); return out;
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
  const q = B.q, v = B.ldir(d), out = [], W = (p) => B.W(p); if (B.M.gen) return sgSkyM(B, v);
  if (q.k === 'sph') { const u = sgUnit(Math.abs(d[2]) < 0.9 ? sgCross(d, [0, 0, 1]) : sgCross(d, [1, 0, 0])), w = sgCross(d, u), L = []; for (let i = 0; i <= SG_N; i++) { const t = SG_TAU * i / SG_N; L.push(sgAdd(sgAdd(B.at, u, q.r * Math.cos(t)), w, q.r * Math.sin(t))); } return [L]; }
  const rows = q.k === 'cyl' ? [[q.r, q.r, 1]] : q.k === 'cone' ? [[q.r, q.r2 || 0, 1]] : q.k === 'tube' ? [[q.r, q.r, 1], [q.ri, q.ri, 1]] : [], h = Math.hypot(v[0], v[1]);
  for (const [a, b] of rows) { if (h < 1e-9) continue; const c = -(a - b) / q.h * v[2] / h; if (Math.abs(c) >= 1) continue; const f = Math.atan2(v[1], v[0]), e = Math.acos(c); for (const t of [f + e, f - e]) out.push([W([a * Math.cos(t), a * Math.sin(t), -q.h / 2]), W([b * Math.cos(t), b * Math.sin(t), q.h / 2])]); }
  return out;
}

/* the same for smooth faces of any form: where they turn away from the reader, joined into lines; n: the way out at each piece */
function sgSkyM(B, v) {
  const M = B.M, out = [], K = M.V.length; for (const f of M.faces) {
    if (!f.nv) continue; const s = new Map(); let up = 0, dn = 0; for (const [i, n] of f.nv) { const e = i === f.tip ? 0 : sgDot(n, v); s.set(i, e); if (e >= 0) up++; else dn++; } if (!up || !dn) continue;
    const at = new Map(), link = new Map(), put = (a, b) => { const lo = Math.min(a, b), hi = Math.max(a, b), k = lo * K + hi; if (!at.has(k)) { const x = s.get(lo), y = s.get(hi), t = x / (x - y); at.set(k, [sgAdd(M.V[lo], sgSub(M.V[hi], M.V[lo]), t), sgUnit(sgAdd(sgMul(f.nv.get(lo), 1 - t), f.nv.get(hi), t))]); link.set(k, []); } return k; };
    for (const q of f.Q) { const X = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; if ((s.get(a) >= 0) !== (s.get(b) >= 0)) X.push(put(a, b)); } for (let i = 0; i + 1 < X.length; i += 2) { link.get(X[i]).push(X[i + 1]); link.get(X[i + 1]).push(X[i]); } }
    const done = new Set(), walk = (k) => { const L = [k]; done.add(k); for (;;) { const j = link.get(k).find((x) => !done.has(x)); if (j == null) { if (L.length > 2 && link.get(k).includes(L[0])) L.push(L[0]); break; } L.push(j); done.add(j); k = j; } if (L.length < 2) return; const P = L.map((x) => B.W(at.get(x)[0])); P.n = L.slice(1).map((x, i) => B.dir(sgUnit(sgAdd(at.get(x)[1], at.get(L[i])[1])))); out.push(P); };
    for (const [k, l] of link) if (l.length === 1 && !done.has(k)) walk(k); for (const k of link.keys()) if (!done.has(k)) walk(k);
  } return out;
}

/* ---------- picking: the line o + t d comes from the reader ---------- */
function sgFace(B, p) {
  if (B.M.gen) { const l = B.loc(p), M = B.M; let k = 0, bd = 1e99; M.T.forEach((t, i) => { const [a, b, c] = t.map((x) => M.V[x]), u = sgSub(b, a), v = sgSub(c, a), w = sgSub(l, a), n = sgCross(u, v), A = sgDot(n, n); if (!A) return; const y = sgDot(sgCross(w, v), n) / A, z = sgDot(sgCross(u, w), n) / A, x = Math.max(0, -y, -z, y + z - 1), d = Math.abs(sgDot(w, n)) / Math.sqrt(A) + x * Math.sqrt(A); if (d < bd) { bd = d; k = M.F[i]; } }); return k; }
  return sgFace0(B, p);
}
function sgFace0(B, p) { let best = 0, bd = 1e9; const l = B.loc(p); B.M.faces.forEach((f, i) => { let d; if (f.flat) { d = Math.abs(sgDot(f.n, l) - f.d); if (B.q.p && Math.abs(f.n[2]) < 0.5) { const a = B.M.V[f.loops[0][0]], b = B.M.V[f.loops[0][1]], u = [b[0] - a[0], b[1] - a[1]], t = sgClamp(((l[0] - a[0]) * u[0] + (l[1] - a[1]) * u[1]) / (u[0] * u[0] + u[1] * u[1]), 0, 1); d = Math.hypot(l[0] - a[0] - t * u[0], l[1] - a[1] - t * u[1]); } } else { const q = B.q, r = Math.hypot(l[0], l[1]); d = q.k === 'sph' ? Math.abs(sgLen(l) - q.r) : q.k === 'tube' ? Math.abs(r - (/ใน/.test(f.th) ? q.ri : q.r)) : Math.abs(r - (q.k === 'cone' ? (q.r + (q.r2 || 0)) / 2 + ((q.r2 || 0) - q.r) * l[2] / q.h : q.r)); } if (d < bd - 1e-9) { bd = d; best = i; } }); return best; }
/* the places worth a point: corners, the middles of edges, the middles of round faces and of a ball */
function sgSpots(B) {
  const L = B.M.C.map((i) => ({ k: 'corner', p: B.P[i] })); for (const e of B.M.E) if (!e.c) L.push({ k: 'mid', p: sgMid(B.P[e.p[0]], B.P[e.p[1]]) });
  if (B.M.gen) { if (L.length > 160) L.length = 160; const q = B.q; if (q.k === 'rev') for (const z of [-1, 1]) L.push({ k: 'centre', p: B.W([0, 0, z * q.h / 2]) }); else if (q.k === 'ext') for (const l of [q.p].concat(sgHoles(q))) for (const z of [-1, 1]) L.push({ k: 'centre', p: B.W(sgLoopC(l).concat(z * q.h / 2)) }); return L; }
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
  if (B.M.gen) return sgSectionM(B, n, d, sum);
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

/* the same for a solid made from a drawing: grp says which outlines are holes of which */
function sgSectionM(B, n, d, sum) {
  const q = B.q, L = sgLoops(B.P, B.M.T, n, d).map((l) => sgTidy(l, 1e-6 * B.rad)).filter((l) => l.length > 2); if (!L.length) return null; let area = sum(L); if (!(area > 1e-7 * B.rad * B.rad)) return null;
  const [u, v] = sgFrame(n), grp = sgNest(L.map((P) => P.map((p) => [sgDot(p, u), sgDot(p, v)]))), a = B.ldir(n), level = Math.abs(a[2]) > 1 - 1e-9, holes = L.length > grp.length, one = grp.length === 1; let th = holes ? 'รูปที่มีช่องข้างใน' : L[0].length > 12 ? 'รูปขอบโค้ง' : sgPolyName(L[0]), k = 'poly'; if (!one) th = grp.length + '\u00A0ชิ้น';
  if (level && q.k === 'ext') { th = 'รูปเดียวกับฐาน'; area = sgFaceA(q); }
  if (q.k === 'rev') {
    const full = q.a > 359.9, D = sgRevD(q);
    if (level) { const z = (d - sgDot(n, B.at)) * Math.sign(a[2]), R = []; D.forEach((p, i) => { const w = D[(i + 1) % D.length]; if ((p[1] > z) !== (w[1] > z)) R.push(p[0] + (w[0] - p[0]) * (z - p[1]) / (w[1] - p[1])); }); R.sort((x, y) => x - y); let s = 0; for (let i = 0; i + 1 < R.length; i += 2) s += R[i + 1] ** 2 - R[i] ** 2; if (s > 0) area = s * q.a * Math.PI / 360; th = R.length === 2 && R[0] < 1e-9 ? 'วงกลม' : R.length === 2 ? 'วงแหวน' : 'วงแหวนซ้อนกัน'; if (!full) th = 'ส่วนของ' + th; }
    else if (full && Math.abs(a[2]) < 1e-6 && Math.abs(d - sgDot(n, B.at)) < 1e-6 * B.rad) { th = 'รูปที่หมุนและภาพสะท้อน'; area = 2 * Math.abs(sgArea2(D)); }
  }
  return { loops: L, area, th, k, grp };
}

/* ---------- unfolding: t from 0 (closed) to 1 (flat). Faces in the part's own frame: P a flat outline, or Q the pieces of a bent sheet with
   L its outline; n where the reader looks from when it is flat, up which way is up there ---------- */
const sgNets = (q) => !!q && (['box', 'cyl', 'cone', 'pyr', 'prism'].includes(q.k) || (q.k === 'ext' && !q.hs && sgCorners(q.p) > 0));
const sgSpin = (p, o, u, a) => { const v = sgSub(p, o), c = Math.cos(a), s = Math.sin(a); return sgAdd(o, sgAdd(sgAdd(sgMul(v, c), sgCross(u, v), s), u, sgDot(u, v) * (1 - c))); };
function sgNet(q, t) {
  const h = q.h / 2, out = [];
  if (q.k === 'pyr') { /* the sides fall outwards on to the plane of the base */
    const P = sgReg(q.n, q.a).map((p) => [p[0], p[1], -h]), top = [0, 0, h], w = (Math.PI - Math.atan2(q.h, sgApo(q))) * t; out.push({ P, th: 'ฐาน' });
    P.forEach((a, i) => { const b = P[(i + 1) % q.n]; out.push({ P: [a, b, sgSpin(top, a, sgUnit(sgSub(b, a)), w)], th: 'หน้าข้าง' }); }); return { faces: out, n: [0, 0, 1], up: [-1, 0, 0] };
  }
  if (q.k === 'box' || q.k === 'prism' || q.k === 'ext') { /* the sides open into one row, the two ends stay on the first one */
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
  const o = Object.assign({}, q, { at: q.at.slice() }), K = SGK[q.k]; if (K.set) return sgPart(Object.assign(K.set(o, key, key === 'a' || key === 't' ? v : sgClamp(+v || 1, 0.01, SG_BIG)), { at: q.at.slice() }), 0) || q; if (key === 'px' || key === 'py') { const i = key === 'px' ? 0 : 1, k = sgClamp(+v || 1, 0.01, SG_BIG) / (sgSpan(q.p, i) || 1); o.p = q.p.map((p) => (i ? [p[0], p[1] * k] : [p[0] * k, p[1]])); } else o[key] = v; return sgPart(o, 0) || q;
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
  if (SGK[q.k].part) { if (!SGK[q.k].part(q, o)) return null; } else if (q.k === 'box') { o.l = L('l'); o.w = L('w'); o.h = L('h'); } else if (q.k === 'sph') o.r = L('r'); else if (q.k === 'pyr' || q.k === 'prism') { const p = q.k === 'prism' && q.p ? sgOut(q.p) : null; if (p) o.p = p; else { o.n = Math.round(sgNum(q.n, D.n, 3, 12)); o.a = L('a'); } o.h = L('h'); } else { o.r = L('r'); o.h = L('h'); if (q.k === 'tube') o.ri = sgR(Math.min(o.r * 0.98, L('ri'))); else if (q.k === 'cone') { const b = sgR(sgNum(q.r2, 0, 0, SG_BIG)); if (b > 0) o.r2 = b; } }
  o.c = /^#[0-9a-f]{6}$/i.test(q.c || '') ? q.c.toUpperCase() : ''; if (sgNum(q.op, 1, 0, 1) < 0.9) o.op = 0.4; return o;
}
/* every part is of a kind this app knows */
function sgKnown(s) { return !(s && Array.isArray(s.parts) && s.parts.some((q) => q && typeof q.k === 'string' && !Object.prototype.hasOwnProperty.call(SGK, q.k))); }
function sgClean(s) {
  s = s && typeof s === 'object' ? s : {}; const o = { v: 1, unit: SG_UNITS.includes(s.unit) ? s.unit : 'cm', parts: [] }, ids = new Set();
  for (const q of (Array.isArray(s.parts) ? s.parts : []).slice(0, SG_MAX)) { const p = sgPart(q, o.parts.length); if (!p) continue; while (ids.has(p.id)) p.id = 'p' + (ids.size + 1) + (ids.has('p' + (ids.size + 1)) ? 'x' + ids.size : ''); ids.add(p.id); o.parts.push(p); }
  const A = s.ax; if (A && typeof A === 'object') { o.ax = { L: sgNum(A.L, 4, 0.1, SG_BIG), k: ['pt', 'cyl', 'sph'].includes(A.k) ? A.k : '', p: sgV3(A.p, [2, 3, 2.5], SG_BIG) }; if (A.vec) o.ax.vec = 1; if (A.tick) o.ax.tick = 1; const n = sgTxt(A.n, 6); if (n) o.ax.n = n; }
  if (!o.parts.length && !o.ax) o.parts.push(sgPart({ k: 'box', l: 3, w: 3, h: 3, at: [0, 0, 1.5] }, 0));
  const C = s.cut; if (C && typeof C === 'object') { o.cut = { p: sgR(sgNum(C.p, 0, -SG_BIG, SG_BIG)), t: sgR(sgNum(C.t, 0, 0, 90)), a: sgR(sgNum(C.a, 0, -360, 360)) }; if (C.all) o.cut.all = 1; }
  const N = s.net; if (N && typeof N === 'object') { const q = o.parts.find((p) => p.id === N.id); if (sgNets(q)) o.net = { id: q.id, t: sgR(sgNum(N.t, 0, 0, 1)) }; }
  const M = s.marks; if (M && typeof M === 'object') { const m = {}; if (M.d) m.d = 1; if (M.l) m.l = 1; if (Array.isArray(M.p)) { const P = M.p.slice(0, 3).filter((v) => Array.isArray(v) && v.length >= 3 && v.every((x) => typeof x === 'number' && isFinite(x))).map((v) => sgV3(v, [0, 0, 0], 2 * SG_BIG)); if (P.length) m.p = P; } if (Object.keys(m).length) o.marks = m; }
  if (Array.isArray(s.view)) o.view = [sgR(sgNum(s.view[0], 30, -720, 720)), sgR(sgNum(s.view[1], 20, -90, 90)), sgR(sgNum(s.view[2], 1, 0.5, 5))];
  const K = s.sk; if (K && typeof K === 'object' && ['ext', 'rev', 'swp', 'vws'].includes(K.r) && Array.isArray(K.L) && o.parts.some((p) => p.id === 'sk')) { const L = K.L.slice(0, 40).filter(Array.isArray).map((l) => l.slice(0, 400).map((x) => Math.round(sgNum(x, 0, -1e4, 1e4) * 2) / 2)).map((l) => (l.length % 2 ? l.slice(0, -1) : l)).filter((l) => l.length); if (L.length) o.sk = { r: K.r, an: K.an === 1 ? 1 : 3, L }; }
  o.cw = sgR(sgNum(s.cw, 0, 0, 1e5)); o.as = sgR(sgNum(s.as, 0.8, 0.3, 2)); if (/^#[0-9a-f]{6}$/i.test(s.ink || '')) o.ink = s.ink.toUpperCase(); if (s.mark) o.mark = 1;
  return o;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { sgKnown, sgMissing, sgMake, sgDense, sgLoop, sgLoopA, sgLoopB, sgLoopMap, sgViews, sgCommon, sgNest, sgAbout, sgGet, sgSet, sgHollow, sgRevD, sgSkyM, sgFace, sgSelf, sgIn2, sgCircle, SGK, sgClean, sgPart, sgBody, sgSection, sgPlane, sgPick, sgSpots, sgNet, sgNets, sgVol, sgArea, sgFormula, sgAngle, sgDist, sgResize, sgRest, sgUnder, sgBounds, sgEars, sgFrame, sgArea2, sgDot, sgCross, sgSub, sgAdd, sgUnit, sgLen, sgSky, sgHalf, sgRot, sgTurn, sgSpan, sgName, sgLoops };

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
  else for (const B of o.L) { if (B.q.k === 'sph') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const p = B.at.slice(); p[i] += s * B.q.r; P.push(p); } else P.push(...B.P); if (B.q.k === 'rev' && B.q.a < 359.9) for (const z of [-1, 1]) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) P.push(B.W([x * B.q.r, y * B.q.r, z * B.q.h / 2])); }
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
  return { poly(LL, fill, al, edge, all) { c.beginPath(); for (const P of LL) { path(P); c.closePath(); } c.globalAlpha = al == null ? 1 : al; c.fillStyle = fill; c.fill(all ? 'nonzero' : 'evenodd'); if (edge) { c.strokeStyle = edge === true ? fill : edge; c.lineWidth = edge === true ? 0.7 : 1.2; c.stroke(); } c.globalAlpha = 1; },
    line(LL, col, w, dash, al) { if (!LL.length) return; c.beginPath(); LL.forEach(path); c.strokeStyle = col; c.lineWidth = w; c.globalAlpha = al == null ? 1 : al; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; },
    dot(x, y, r, fill, st, w) { c.beginPath(); c.arc(x, y, r, 0, 6.3); if (fill) { c.fillStyle = fill; c.fill(); } if (st) { c.strokeStyle = st; c.lineWidth = w || 1.5; c.stroke(); } },
    text(t, x, y, o) { c.font = slFont(o); c.textAlign = o.a || 'center'; c.textBaseline = 'alphabetic'; if (o.halo) { c.lineWidth = o.z * 0.26; c.strokeStyle = o.halo; c.strokeText(t, x, y); } c.fillStyle = o.c; c.fillText(t, x, y); } };
}
function slOnSvg() {
  const out = [], n = (v) => String(Math.round(v * 10) / 10), path = (P, z) => P.map((p, i) => (i ? 'L' : 'M') + n(p[0]) + ' ' + n(p[1])).join('') + (z ? 'Z' : ''), al = (k, v) => (v == null || v >= 1 ? '' : ' ' + k + '="' + v + '"');
  return { out, poly(LL, fill, a, edge, all) { out.push('<path d="' + LL.map((P) => path(P, 1)).join('') + '" fill="' + fill + (all ? '"' : '" fill-rule="evenodd"') + al('opacity', a) + (edge ? ' stroke="' + (edge === true ? fill : edge) + '" stroke-width="' + (edge === true ? 0.7 : 1.2) + '" stroke-linejoin="round"' : '') + '/>'); },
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
    else if (B.M.gen) slSoftM(P, B.M.T.length > 1200 ? B.soft || (B.soft = sgBody(q, 26)) : B, o, v, (n) => slHex(c.map((x) => x * Math.round(slLit(n, l) * 36) / 36)), al);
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

/* a solid of any form, its pieces drawn from the far ones to the near ones: a tree of planes, made once, gives the order from everywhere */
function slTree(M) {
  const L = []; M.faces.forEach((f) => { f.at = []; }); M.T.forEach((t, i) => M.faces[M.F[i]].at.push(t)); for (const f of M.faces) for (const l of f.flat || !f.Q.length ? f.at : f.Q) { const v = l.map((i) => M.V[i]), n = f.flat ? f.n : sgNormal(M.V, l); let m = n; if (!f.flat) { m = [0, 0, 0]; for (const i of l) if (i !== f.tip) m = sgAdd(m, f.nv.get(i)); m = sgUnit(m); } if (sgLen(n) > 0.5) L.push({ v, n, m, d: sgDot(n, v[0]) }); }
  const eps = 1e-6 * Math.max(...M.V.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]))), 1e-3), side = (p, q) => { let a = 0; for (const x of q.v) { const e = sgDot(p.n, x) - p.d; a |= e > eps ? 1 : e < -eps ? 2 : 0; } return a; };
  const make = (L) => { if (!L.length) return null; let p = L[0], bs = 1e9; const st = Math.max(1, Math.floor(L.length / 7)); for (let i = 0; i < L.length; i += st) { let cut = 0, a = 0, b = 0; for (let j = 0; j < L.length; j += L.length > 300 ? 3 : 1) { const k = side(L[i], L[j]); if (k === 3) cut++; else if (k === 1) a++; else if (k === 2) b++; } const w = cut * 4 + Math.abs(a - b) * 0.25; if (w < bs) { bs = w; p = L[i]; } }
    const on = [], f = [], b = []; for (const q of L) { const k = side(p, q); if (!k) on.push(q); else if (k === 1) f.push(q); else if (k === 2) b.push(q); else { const A = [], C = [], s = q.v.map((x) => { const e = sgDot(p.n, x) - p.d; return Math.abs(e) <= eps ? 0 : e; }); q.v.forEach((x, i) => { const j = (i + 1) % q.v.length, y = q.v[j]; if (s[i] >= 0) A.push(x); if (s[i] <= 0) C.push(x); if (s[i] * s[j] < 0) { const z = sgAdd(x, sgSub(y, x), s[i] / (s[i] - s[j])); A.push(z); C.push(z); } }); if (A.length > 2) f.push(Object.assign({}, q, { v: A })); if (C.length > 2) b.push(Object.assign({}, q, { v: C })); } } return { p, on, f: make(f), b: make(b) }; };
  return make(L);
}
/* do two flat convex pieces of the picture cover a common place? */
function slOnTop(p, q) { const e = 0.35; if (p.b[0] > q.b[2] - e || q.b[0] > p.b[2] - e || p.b[1] > q.b[3] - e || q.b[1] > p.b[3] - e) return false; for (const [A, B] of [[p.A, q.A], [q.A, p.A]]) for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const x = (b[1] - a[1]) / l, y = (a[0] - b[0]) / l; let m = -1e9, n = 1e9; for (const r of A) m = Math.max(m, r[0] * x + r[1] * y); for (const r of B) n = Math.min(n, r[0] * x + r[1] * y); let m2 = 1e9, n2 = -1e9; for (const r of A) m2 = Math.min(m2, r[0] * x + r[1] * y); for (const r of B) n2 = Math.max(n2, r[0] * x + r[1] * y); if (n > m - e || m2 > n2 - e) return false; } return true; }
function slSoftM(P, B, o, v, tint, al) {
  const M = B.M, d = B.ldir(v.d), t = M.tree || (M.tree = slTree(M)), N = new Map(), G = [];
  const put = (q) => { if (sgDot(q.n, d) <= 1e-6) return; let W = q.v.map(B.W); if (o.half) W = slClipPoly(W, o.pl); else if (al === 1 && M.T.length > 300 && W.length < 5) { const e = 4e-3 * B.rad, n = B.dir(q.n), m = W.reduce((s, p) => sgAdd(s, p, 1 / W.length), [0, 0, 0]); if ([m].concat(W).every((p) => B.ray(sgAdd(sgAdd(m, sgSub(p, m), 0.9), n, e), v.d).some((x) => x[1] - Math.max(0, x[0]) > e))) return; } /* wholly behind something */ if (W.length < 3) return; let c = N.get(q.m); if (!c) N.set(q.m, c = tint(B.dir(q.m))); const A = W.map(v.to), b = [1e9, 1e9, -1e9, -1e9]; for (const p of A) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }
    /* one path for one colour, as long as nothing drawn in between lies under this piece */
    let to = null; for (let i = G.length - 1; i >= 0 && i > G.length - 70; i--) { const g = G[i]; if (g.c === c && g.L.length < 90) { to = g; break; } if (al !== 1 || g.L.some((o) => slOnTop(o, { A, b }))) break; } if (!to) G.push(to = { c, L: [] }); to.L.push({ A, b }); };
  const walk = (n) => { if (!n) return; const up = sgDot(n.p.n, d) > 0; walk(up ? n.b : n.f); n.on.forEach(put); walk(up ? n.f : n.b); }; walk(t); for (const g of G) P.poly(g.L.map((x) => x.A), g.c, al, al === 1 ? true : null, 1);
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
  const M = B.M, A = new Float32Array(M.T.length * 27); let o = 0; M.T.forEach((t, k) => { const f = M.faces[M.F[k]], W = t.map((i) => B.P[i]), n = f.flat ? B.nf[M.F[k]] : null, tip = f.flat ? -1 : f.nv ? t.indexOf(f.tip) : B.q.k === 'cone' ? t.findIndex((i) => Math.hypot(M.V[i][0], M.V[i][1]) < 1e-9) : -1; W.forEach((p, j) => { const m = n || B.dir(f.nv ? (j === tip ? sgUnit(sgAdd(f.nv.get(t[(j + 1) % 3]), f.nv.get(t[(j + 2) % 3]))) : f.nv.get(t[j])) : f.nf(j === tip ? sgMid(M.V[t[(j + 1) % 3]], M.V[t[(j + 2) % 3]]) : M.V[t[j]])); A[o++] = p[0]; A[o++] = p[1]; A[o++] = p[2]; A[o++] = m[0]; A[o++] = m[1]; A[o++] = m[2]; for (let c = 0; c < 3; c++) A[o++] = col[c] / 255; }); }); return A;
}
function slCaps(o) {
  const out = [], n = o.pl.n, col = slRgb(SL_CUT).map((x) => x / 255); o.sec.forEach((s) => { if (!s) return; const P = [].concat(...s.loops), T = []; if (s.grp) { const [u, w] = sgFrame(n); for (const g of s.grp) { const I = g.map((i) => s.loops[i]), Q = [].concat(...I); for (const t of sgEars(I.map((L) => L.map((p) => [sgDot(p, u), sgDot(p, w)])))) T.push(...t.map((i) => Q[i])); } } else if (s.loops.length === 1 && s.k !== 'poly') { const c = P.reduce((a, p) => sgAdd(a, p, 1 / P.length), [0, 0, 0]); P.forEach((p, i) => T.push(c, p, P[(i + 1) % P.length])); } else { const [u, w] = sgFrame(n), F = (L) => L.map((p) => [sgDot(p, u), sgDot(p, w)]), LL = s.loops.map(F); let k = 0; const nest = LL.length > 1 && LL.every((L, i) => !i || sgIn2(LL[0], L[0][0], L[0][1]) || sgIn2(L, LL[0][0][0], LL[0][0][1])); if (nest) { const I = s.loops.slice().sort((a, b) => Math.abs(sgArea2(F(b))) - Math.abs(sgArea2(F(a)))), Q = [].concat(...I); for (const t of sgEars(I.map(F))) T.push(...t.map((i) => Q[i])); } else LL.forEach((L, i) => { for (const t of sgEars([L])) T.push(...t.map((j) => s.loops[i][j])); k += L.length; }); } for (const p of T) out.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2]); });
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
  let run = [], st = -1; const at0 = { j: 0 }, say = (p) => (o.half && !out && sgDot(o.pl.n, p) > o.pl.d + 1e-6 * o.R ? 3 : slState(o, v, p, i, L.n ? L.n[at0.j] : out, far)), add = (p, s, a) => { if (s !== st) { if (run.length > 1) put(st, run); run = [v.to(a)]; st = s; } run.push(v.to(p)); };
  for (let j = 0; j + 1 < L.length; j++) {
    at0.j = j; const a = L[j], b = L[j + 1], A = v.to(a), Z = v.to(b), n = Math.max(1, Math.min(90, Math.ceil(Math.hypot(Z[0] - A[0], Z[1] - A[1]) / 7))), at = (t) => sgAdd(a, sgSub(b, a), t); let p0 = a, s0 = say(at(0.5 / n));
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
  o.L.forEach((B, i) => { const put1 = (s, R) => { if (s === 3) G.push(R); else if (s === 1) H.push(R); else if (s === 0) V[i].push(R); }, line = (L) => slRuns(o, v, L, i, put1); for (const e of B.M.E) { const L = e.p.map((k) => B.P[k]); if (e.n) L.n = e.n.map(B.dir); line(L); } for (const L of sgSky(B, v.d)) slRuns(o, v, L, i, L.n ? (s, R) => { if (s !== 1) put1(s, R); } : put1, null, 1); });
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
    const val = sgGet(q, d.k), t = slQ(val, u); let L = d.L;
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
  if (!sgKnown(it.solid)) { d.innerHTML = cleanSvg(it.svg) || ''; return; } /* from a newer app: its picture, and nothing of it is written over */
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
  const it = (s) => { const e = slEl('span'); s.split(/([a-zA-Z]+)/).forEach((x, i) => { if (!x) return; if (i % 2 && !/^tan$/.test(x)) e.appendChild(slEl('i', '', x)); else e.appendChild(document.createTextNode(x)); }); return e; }, nm = { V: 'ปริมาตร', A: 'พื้นที่ผิว', B: q.k === 'swp' ? 'พื้นที่หน้าตัด' : q.k === 'rev' ? 'พื้นที่ของรูปที่หมุน' : 'พื้นที่ฐาน', s: 'สูงเอียง', R: 'จุดศูนย์ถ่วงของรูปห่างแกน', L: 'ผิวข้าง', C: 'ความจุ' };
  return sgFormula(q).map(([a, f, g, v, p, near]) => { const eq = slSame(v) && !near ? '=' : '≈'; if (!g && near != null) return f ? [nm[a], it(a + SL_NB + '=' + SL_NB + f), eq + SL_NB + slQ(v, u, p)] : [nm[a], it(a), eq + SL_NB + slQ(v, u, p)]; return [nm[a], it(a + SL_NB + '=' + SL_NB + (g ? f.replace(/ /g, SL_NB) : '')), ...(g ? ['=' + SL_NB + g((x) => slN(x)).replace(/ /g, SL_NB)] : []), (g ? eq + SL_NB : '') + slQ(v, u, p)]; });
}
const SL_ADD = [['box1', 'ลูกบาศก์'], ['box', 'กล่อง'], ['cyl', 'ทรงกระบอก'], ['cone', 'กรวย'], ['sph', 'ทรงกลม'], ['pyr', 'พีระมิด'], ['prism', 'ปริซึม'], ['tube', 'ท่อ']];
function slBar(r) {
  if (!r.mine || !r.el) return; const f = r.f, u = f.unit, b = slEl('div', 'slbar'), row = (...L) => { const e = slEl('div', 'slr'); e.append(...L.filter(Boolean)); b.appendChild(e); return e; }, i = r.sel, q = typeof i === 'number' ? f.parts[i] : null, act = (fn) => () => { slSet(r, fn); slSave(r); slBar(r); }, mode = (m, on, off) => () => { const was = r.mode === m; r.mode = was ? '' : m; r.pal2 = 0; slSet(r, () => (was ? off && off() : on && on())); slSave(r); slBar(r); }; r.sync = [];
  for (const t of ['pointerdown', 'pointerup', 'pointermove', 'wheel']) b.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  if (q) {
    const S1 = SGK[q.k].s(q), last = S1.filter((x) => x[0] !== 'n').length - 1; row(slEl('b', '', sgName(q)), ...S1.map(([k, n], j) => slField(r, n, () => { return sgGet(r.f.parts[i] || q, k); }, (v) => { r.f.parts = sgResize(r.f.parts, i, k, k === 'n' ? Math.round(v) : v); }, j === last ? u : '')));
    if (!r.mode && SGK[q.k].turn) row(slSlide(r, 'หมุนรอบแกน', 10, 360, 1, () => r.f.parts[i].a, (v) => { r.f.parts[i] = sgSet(r.f.parts[i], 'a', Math.abs(v / 45 - Math.round(v / 45)) < 0.06 ? 45 * Math.round(v / 45) : v); }, (v) => slN(v) + '°'), ...(sgHollow(sgLoop(q.p), 0.05 * q.r) ? [slBtn('กลวง', !!q.t, act(() => { r.f.parts[i] = sgSet(r.f.parts[i], 't', q.t ? 0 : Math.max(0.05, Math.round(q.r * 0.12 * 10) / 10)); })), q.t ? slField(r, 'ผนังหนา', () => r.f.parts[i].t || 0, (v) => { r.f.parts[i] = sgSet(r.f.parts[i], 't', v); }, u) : null] : []));
    if (!r.mode && f.sk && q.id === SK_ID) slSkRow(r, i, row, act);
    if (r.mode) b.firstChild.insertBefore({ cut: () => slBtn('ภาคตัด', true, mode2('cut')), net: () => slBtn('คลี่', true, mode2('net')), mea: () => slBtn('วัด', true, mode('mea')), add: () => slBtn('เพิ่มรูป', true, mode('add')) }[r.mode](), b.firstChild.children[1] || null);
    else row(slBtn('สี', !!r.pal2, () => { r.pal2 = r.pal2 ? 0 : 1; slBar(r); }), slBtn('โปร่งใส', !!q.op, act(() => { const x = r.f.parts[i]; if (x.op) delete x.op; else x.op = 0.4; })), slBtn('ขนาด', !!(f.marks && f.marks.d), act(() => slMark(r.f, 'd'))), slBtn('ภาคตัด', !!f.cut, mode2('cut')), slBtn('วัด', r.mode === 'mea', mode('mea')), sgNets(q) ? slBtn('คลี่', !!f.net, mode2('net')) : null, slBtn('เพิ่มรูป', r.mode === 'add', mode('add')), f.ax ? null : slBtn('แกน x y z', false, act(() => { r.f.ax = { L: Math.max(1, Math.ceil(1.35 * Math.max(...sgBounds(r.o.L)[1]))), tick: 1 }; })), SGK[q.k].round || !slNamed(r, i) ? null : slBtn('ชื่อมุม', !!(f.marks && f.marks.l), act(() => slMark(r.f, 'l'))), f.parts.length > 1 || f.ax ? slBtn('ลบรูปนี้', null, act(() => { r.f.parts.splice(i, 1); if (r.f.net) r.f.net = null; r.sel = r.f.parts.length ? Math.max(0, i - 1) : 'ax'; })) : null);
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
    else if (h.k === 'size') { const q = f0.parts[r.sel], a = sgGet(q, h.key), n = Math.max(st, round(a + along(h.s) * h.m)); r.f.parts = sgResize(f0.parts, r.sel, h.key, Math.round(n * 1000) / 1000); }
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

/* ---------- drawn by hand (task 9.2, switch "sketch3"): app/solidraw.js says what the strokes are, the solid stands beside them ----------
   f.sk = { r: which way they are read, an: first or third angle, L: the strokes } so that the strip can read them another way */
const SK_ID = 'sk', SK_NAME = { ext: 'ดันเป็นแท่ง', rev: 'หมุนเส้น', swp: 'กวาดตามเส้น', vws: 'ประกอบสามด้าน' };
const slNamed = (r, i) => { const n = r.o && r.o.L[i] ? r.o.L[i].M.C.length : 0; return n > 0 && n < 27; };
/* { part } or { say } */
function slSolid(R, r, an) {
  const m = R && R.make(r, an); if (!m || m.say) return { say: (m && m.say) || 'ยังอ่านรูปนี้ไม่ออก ลองวาดเส้นขอบให้ต่อกัน' }; let q = m.part; if (m.views) { q = sgViews(...m.views); if (!q) return { say: 'สามภาพนี้ประกอบเป็นชิ้นเดียวไม่ได้ ลองตรวจรูปร่างของแต่ละด้าน' }; }
  const p = sgPart(Object.assign({}, q, { id: SK_ID }), 0); if (!p) return { say: 'เส้นขอบตัดกันเอง ลองวาดใหม่ให้ไม่ทับกัน' }; if (m.views) { const w = sgMissing(p, m.views); if (w >= 0) return { say: ['ภาพด้านหน้าไม่เข้ากับอีกสองภาพ ลองตรวจรูปร่าง', 'ภาพด้านข้างไม่เข้ากับอีกสองภาพ ลองตรวจรูปร่าง', 'ภาพด้านบนหรือด้านล่างไม่เข้ากับอีกสองภาพ ลองตรวจรูปร่าง'][w] }; } p.at = [0, 0, -sgBody(p, 24).bb[0][2]]; return { part: p };
}
const slSkView = (q) => (q.k === 'msh' || q.k === 'rev' || q.rot.some(Boolean) ? [28, 22, 1] : [24, 34, 1]);
const slSkRead = (f) => { try { return srRead(srBackL(f.sk.L)); } catch (e) { return null; } };
function slSkRow(r, i, row, act) {
  const f = r.f; if (!flagOn('sketch3')) return; if (!MODOK.sketch3) { need('sketch3').then(() => { if (r.open) slBar(r); }).catch(() => {}); return; } const key = JSON.stringify(f.sk.L); if (r.skk !== key) { r.skk = key; r.skr = slSkRead(f); } const R = r.skr; if (!R) return;
  const to = (k, an) => () => { const m = slSolid(R, k, an); if (m.say) { toast(m.say, 3600); return; } slSet(r, () => { m.part.c = r.f.parts[i].c; r.f.parts[i] = m.part; r.f.sk.r = k; r.f.sk.an = an; r.f.net = r.f.cut = null; if (r.f.marks) delete r.f.marks.p; }); r.cam = slSkView(m.part); r.jump = 1; slSave(r); slBar(r); }, L = R.list.length > 1 ? R.list.map((k) => slBtn(SK_NAME[k], f.sk.r === k, to(k, R.an))) : [];
  if (f.sk.r === 'vws') L.push(...[1, 3].map((n) => slBtn('มุมที่' + SL_NB + n, f.sk.an === n, to('vws', n)))); if (f.sk.r === 'ext' || f.sk.r === 'swp') L.push(slBtn('ตั้งขึ้น', !!r.f.parts[i].rot[1], act(() => { const q = r.f.parts[i]; q.rot = q.rot[1] ? [0, 0, 0] : [0, 90, 0]; r.f.parts[i] = sgRest(r.f.parts, i); }))); if (L.length) row(...L);
}
/* from the strokes that are selected: the drawing stays, the solid comes beside it as large as it was drawn, ready to be pulled */
function slFromSel() {
  if (!S.sel || !S.page) return; const st = S.sel.strokes.map(findStroke).filter((s) => s && s.p && s.k !== 'h'), box = S.sel.box.slice(); if (!st.length) return; const K = srKeep(st.map((s) => strokePts(s.p))), R = srRead(srBackL(K)); if (!R) { toast('ยังไม่เห็นเส้นขอบที่ปิดหรือเส้นข้างแกน ลองวงให้ครบทุกเส้น', 3600); return; }
  const k = R.list[0], m = slSolid(R, k, R.an); if (m.say) { toast(m.say, 4200); return; } const f = { v: 1, unit: 'cm', mark: 1, as: 0.9, parts: [m.part], sk: { r: k, an: R.an, L: K }, view: slSkView(m.part), ink: /^#[0-9a-f]{6}$/i.test(st[0].c || '') ? st[0].c : '' };
  const o = slReady(sgClean(f)), full = Math.round(2 * (o.R * SL_U + SL_PAD) / f.as), top = Math.min(640, Math.max(260, full)); let at = null, w = top; for (const x of [1, 0.88, 0.76, 0.64, 0.54].map((z) => Math.round(top * z))) { if (x < 220) break; const q = placeNear(box, x, x * f.as, { side: true }); if (q && (q[0] >= box[2] - 4 || q[0] + x <= box[0] + 4)) { at = q; w = x; break; } }
  if (!at) { w = Math.min(top, 420); at = placeNear(box, w, w * f.as, {}) || freeSpot(w, w * f.as, [box[0], box[3] + 8], true) || [clamp(box[0], PAGE_M, W - w - PAGE_M), Math.min(box[3] + 16, H - w * f.as)]; } f.cw = w / Math.min(SL_U, (w * f.as / 2 - SL_PAD) / o.R);
  const had = new Set((S.page.items || []).map((x) => x.id)); clearSel(); addItem(Object.assign({ type: 'svg', x: Math.round(at[0]), y: Math.round(at[1]) }, slItem(f, w))); const it = (S.page.items || []).find((x) => !had.has(x.id)); if (!it) return; if (S.tool === 'lasso') setTool('pen');
  const z = S.base * S.zoom, vh = vp.clientHeight, y0 = S.ty + at[1] * z, y1 = y0 + w * f.as * z, low = 236, go = y0 < 80 ? 80 - y0 : y1 > vh - low ? -Math.min(y1 - vh + low, y0 - 80) : 0; if (go) { S.ty += go; clampT(); applyT(); } const r = SLR.get(it.id); if (r) slOpen(r, 0);
}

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

