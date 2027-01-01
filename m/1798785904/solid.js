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
    else { k = G.get(f.g); if (k == null) { k = M.faces.length; G.set(f.g, k); M.faces.push({ Q: [], nv: new Map(), th: f.th, tip: f.tip }); } const l = f.L[0], S = M.faces[k]; S.Q.push(l); if (l.length < 5) { /* a corner that points inward: cut from that corner, else a piece folds over */ const c = (i, j) => sgCross(sgSub(V[l[i]], V[l[0]]), sgSub(V[l[j]], V[l[0]])), o = l.length === 4 && sgDot(c(1, 2), c(2, 3)) < 0 ? [l[1], l[2], l[3], l[0]] : l; for (let i = 1; i + 1 < o.length; i++) { M.T.push([o[0], o[i], o[i + 1]]); M.F.push(k); } } else { const m = M.faces.length; sgFlat(M, f.L, n, ''); M.faces.length = m; for (let i = M.F.length - 1; i >= 0 && M.F[i] === m; i--) M.F[i] = k; }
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
const sgVol = (q) => SGK[q.k].vol(q), sgArea = (q) => SGK[q.k].area(q), sgName = (q) => (q.k === 'msh' && q.n) || SGK[q.k].th(q);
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
  o.c = /^#[0-9a-f]{6}$/i.test(q.c || '') ? q.c.toUpperCase() : ''; if (sgNum(q.op, 1, 0, 1) < 0.9) o.op = 0.4; if (/^[a-z0-9]{1,12}(?:\/[a-z0-9]{1,12})?$/.test(q.m || '')) o.m = q.m; if (q.k === 'msh') { const n = sgTxt(q.n, 40); if (n) o.n = n; } /* what it is made of (solidops.js, solidmat.js) */ return o;
}
/* every part is of a kind this app knows */
function sgKnown(s) { return !(s && Array.isArray(s.parts) && s.parts.some((q) => q && typeof q.k === 'string' && !Object.prototype.hasOwnProperty.call(SGK, q.k))); }
/* what is being tested on it (app/solidtest.js, switch "mattest"): only the settings, never results. q: el current, ht heat, fl a stream
   round it, dw seeping water, bu floating, ld a load. a, b: where: part, face, at (a place on that part, in its own axes, for a spot).
   s: other materials for this test only; own: values that were typed (os: the strength), om: of which material they are (another material: gone),
   by: the page a value was read on and the day; cmp: a part in a second material beside it */
function sgTest(t, parts) {
  if (!t || typeof t !== 'object' || !['el', 'ht', 'fl', 'dw', 'bu', 'ld'].includes(t.q) || !parts.length) return null; const o = { q: t.q }, has = (id) => typeof id === 'string' && parts.some((p) => p.id === id), mat = (m) => (typeof m === 'string' && /^[a-z0-9]{1,12}$/.test(m) ? m : ''), n = (k, a, b) => { if (typeof t[k] === 'number' && isFinite(t[k]) && t[k] >= a && t[k] <= b) o[k] = +t[k].toPrecision(6); };
  const spot = (x) => { if (!x || typeof x !== 'object' || !has(x.p)) return null; const c = { p: x.p, f: Math.round(sgNum(x.f, 0, 0, 5000)) }; if (Array.isArray(x.at)) c.at = sgV3(x.at, [0, 0, 0], SG_BIG); return c; }; for (const k of ['a', 'b', 'pt']) { const c = spot(t[k]); if (c) o[k] = c; }
  if (t.s && typeof t.s === 'object') { const m = {}; for (const p of parts) if (Object.prototype.hasOwnProperty.call(t.s, p.id) && mat(t.s[p.id])) m[p.id] = t.s[p.id]; if (Object.keys(m).length) o.s = m; }
  if (t.own && typeof t.own === 'object') { const m = {}; for (const p of parts) if (Object.prototype.hasOwnProperty.call(t.own, p.id)) { const v = t.own[p.id]; if (typeof v === 'number' && v > 1e-24 && v < 1e24) m[p.id] = +v.toPrecision(6); } if (Object.keys(m).length) o.own = m; }
  /* the strength that was typed, and what the values belong to: painted in another material, they are not its values */
  if (t.os && typeof t.os === 'object') { const m = {}; for (const p of parts) if (Object.prototype.hasOwnProperty.call(t.os, p.id)) { const v = t.os[p.id]; if (typeof v === 'number' && v > 1 && v < 1e13) m[p.id] = +v.toPrecision(6); } if (Object.keys(m).length) o.os = m; }
  if (t.om && typeof t.om === 'object' && (o.own || o.os)) { const m = {}; for (const p of parts) if (Object.prototype.hasOwnProperty.call(t.om, p.id) && typeof t.om[p.id] === 'string' && /^[a-z0-9]{0,12}$/.test(t.om[p.id])) { if (t.om[p.id] === String(p.m || '').split('/')[0]) m[p.id] = t.om[p.id]; else for (const k of ['own', 'os']) if (o[k]) delete o[k][p.id]; } for (const k of ['own', 'os']) if (o[k] && !Object.keys(o[k]).length) delete o[k]; if (Object.keys(m).length) o.om = m; }
  if (t.by && typeof t.by === 'object' && o.own) { const m = {}; for (const p of parts) { const b = Object.prototype.hasOwnProperty.call(o.own, p.id) && Object.prototype.hasOwnProperty.call(t.by, p.id) ? t.by[p.id] : null; if (Array.isArray(b) && typeof b[0] === 'string' && b[0].trim() && /^\d{4}-\d\d-\d\d$/.test(b[1])) m[p.id] = [b[0].replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 80), b[1]]; } if (Object.keys(m).length) o.by = m; }
  if (t.cmp && typeof t.cmp === 'object' && has(t.cmp.id) && mat(t.cmp.m)) o.cmp = { id: t.cmp.id, m: t.cmp.m }; if (mat(t.fl)) o.fl = t.fl; if (['two', 'twoall', 'arm', 'armall'].includes(t.how)) o.how = t.how;
  n('V', 1e-6, 1e6); n('T1', -273, 5000); n('T2', -273, 5000); n('t', 0.01, 1e8); n('dp', 1e-4, 1e5); n('U', 1e-4, 1000); n('F', 1e-3, 1e8); for (const k of ['run', 'air', 'spot', 'j', 'in']) if (t[k]) o[k] = 1; if (t.sur === 0 || t.sur === 1) o.sur = t.sur; if (t.un) o.un = 1; return o;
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
  const K = s.sk; if (K && typeof K === 'object' && ['ext', 'rev', 'swp', 'vws'].includes(K.r) && Array.isArray(K.L) && o.parts.some((p) => p.id === 'sk')) { const L = K.L.slice(0, 40).filter(Array.isArray).map((l) => l.slice(0, 400).map((x) => Math.round(sgNum(x, 0, -1e4, 1e4) * 2) / 2)).map((l) => (l.length % 2 ? l.slice(0, -1) : l)).filter((l) => l.length); if (L.length) o.sk = { r: K.r, an: K.an === 1 ? 1 : 3, L }; }
  if (s.test) { const t = sgTest(s.test, o.parts); if (t) o.test = t; }
  const D = s.dwg; if (D && typeof D === 'object') { const d = {}, n = sgTxt(D.n, 60), b = sgTxt(D.by, 40); if (n) d.n = n; if (b) d.by = b; if (D.a === 3) d.a = 3; if (D.p === 'A3') d.p = 'A3'; if (D.s === 0) d.s = 0; if (D.j) d.j = 1; if (Object.keys(d).length) o.dwg = d; } /* the drawing of it (solidout.js): name, by, third angle, paper, no section, parts that touch as one */
  o.cw = sgR(sgNum(s.cw, 0, 0, 1e5)); o.as = sgR(sgNum(s.as, 0.8, 0.3, 2)); if (/^#[0-9a-f]{6}$/i.test(s.ink || '')) o.ink = s.ink.toUpperCase(); if (s.mark) o.mark = 1; if (Array.isArray(s.lf) && s.lf.length === 6 && s.lf.every((x) => typeof x === 'number' && isFinite(x))) o.lf = s.lf.map((x) => +x.toPrecision(7)); /* the body of a lifted piece: where a place of the piece lies in it (liftstage.js) */
  return o;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { sgKnown, sgMissing, sgMake, sgDense, sgLoop, sgLoopA, sgLoopB, sgLoopMap, sgViews, sgCommon, sgNest, sgAbout, sgGet, sgSet, sgHollow, sgRevD, sgSkyM, sgFace, sgSelf, sgIn2, sgCircle, SGK, sgClean, sgPart, sgBody, sgSection, sgPlane, sgPick, sgSpots, sgNet, sgNets, sgVol, sgArea, sgFormula, sgAngle, sgDist, sgResize, sgRest, sgUnder, sgBounds, sgEars, sgFrame, sgArea2, sgDot, sgCross, sgSub, sgAdd, sgUnit, sgLen, sgSky, sgHalf, sgRot, sgTurn, sgSpan, sgName, sgLoops };

/* ---------- colours and surfaces of solids that look close to the real thing (task 9.1, prefix sm).
   A part says what it is made of in one word: m = '<material>' or '<material>/<finish>', with c = a colour ('' = the material's own).
   No m: the plain shading of a textbook, exactly as before.

   One surface is one small tile that repeats without a seam, made here by code from fixed seeds (never a photograph, always the same).
   Its four bytes are not a colour: R how light, G and B which way the surface leans, A a second colour (joints, veins, pores, bare
   paper). The colours come in when it is drawn, so one tile serves every colour. How light falls on a finish is looked up in one small
   picture of a lit ball (SM_LIT), one reading for metal, gloss, satin and cloth alike.
   A tile has a real size in centimetres. A figure too small to show its bricks is taken for a model at 1:2, 1:5, 1:10 ... (smRatio).

   The same sum is written twice: for WebGL (SM_F) and for the plain canvas (smShade: also the samples in the strip and, by its light
   alone, the still SVG). Runs in Node (tests/t_solidmat.js) apart from what needs a canvas or WebGL ---------- */

/* ---------- noise that repeats ---------- */
const SM_P = (() => { const P = new Uint8Array(512); let s = 20261225; for (let i = 0; i < 256; i++) P[i] = i; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1), t = P[i]; P[i] = P[j]; P[j] = t; } P.copyWithin(256, 0, 256); return P; })();
const smH = (x, y, s) => SM_P[SM_P[SM_P[x & 255] + (y & 255)] ^ (s & 255)] / 255;
const smMix = (a, b, t) => a + (b - a) * t, smCl = (v, a, b) => (v < a ? a : v > b ? b : v), smSt = (a, b, v) => { const t = smCl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* 0..1, repeats after px by py (whole numbers, at most 256) */
function smN(x, y, px, py, s) {
  let i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); i = ((i % px) + px) % px; j = ((j % py) + py) % py;
  const a = i + 1 === px ? 0 : i + 1, b = j + 1 === py ? 0 : j + 1, p = smH(i, j, s), q = smH(a, j, s), r = smH(i, b, s), t = smH(a, b, s); return p + (q - p) * f + (r - p) * g + (p - q - r + t) * f * g;
}
function smF(u, v, fx, fy, n, s) { let a = 0, k = 0.5, w = 0; for (let i = 0; i < n; i++) { a += k * smN(u * fx, v * fy, fx, fy, s + i * 17); w += k; k /= 2; fx = Math.min(256, fx * 2); fy = Math.min(256, fy * 2); } return a / w; }
/* the nearest of points scattered one to a cell: [distance to it, to the next, its number], cells wrap */
const smC = [0, 0, 0];
function smCell(x, y, px, py, s) { const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, n = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const ci = (((i + p) % px) + px) % px, cj = (((j + q) % py) + py) % py, dx = i + p + 0.15 + 0.7 * smH(ci, cj, s) - x, dy = j + q + 0.15 + 0.7 * smH(ci, cj, s + 91) - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; n = smH(ci, cj, s + 47); } else if (d < b) b = d; } smC[0] = Math.sqrt(a); smC[1] = Math.sqrt(b); smC[2] = n; return smC; }

/* ---------- the tiles ----------
   w h pixels, u v centimetres, k how much height counts; at(u, v, o) for u, v in 0..1 gives o.t light 0..1, o.h height, o.m second colour */
/* Wood sawn flat: the saw meets the rings of the trunk at a slant, so they show as nested arches in the middle and close lines at the
   sides. ring: centimetres to a year; late: how suddenly the dark late wood ends (soft woods); pore: open pores seen as short dashes
   (vessels of teak 0.1-0.3 mm across, in rows at the start of a year: Wood Sci.; Richter & Dallwitz, Commercial timbers) */
function smWood(p) {
  const L = 64, W = 32, S = p.s;
  return { w: 256, h: 512, u: L, v: W, k: 0.55, at(u, v, o) {
    const wob = (smF(u, v, 2, 3, 3, S) - 0.5) * p.fig * smSt(0, 0.14, Math.min(v, 1 - v)); let y = (v - 0.5) * W + wob, kn = 0, ka = 0;
    if (p.knot) for (const [ku, kv, r] of p.knot) { let du = u - ku; du -= Math.round(du); let dv = v - kv; dv -= Math.round(dv); du *= L * 0.72; dv *= W; const d = Math.hypot(du, dv), e = Math.exp(-(d * d) / (r * r * 5)); y += (dv > 0 ? 1 : -1) * e * r * 1.5 * smSt(0, r * 0.5, Math.abs(dv)); const c = 1 - smSt(r * 0.72, r * 1.05, d + 0.25 * r * (smN(u * 24, v * 24, 24, 24, S + 5) - 0.5)); if (c > kn) { kn = c; ka = d / r; } }
    const D = p.deep * (1.25 + Math.sin(6.2832 * (u + 0.13 * S)) * 0.62 + (smN(u * 5, 0.5, 5, 1, S + 3) - 0.5) * 0.7), r = Math.sqrt(y * y + D * D), q = r / p.ring + 1.6 * smN(r * 0.45, 0.5, 256, 1, S + 9), i = Math.floor(q), f = q - i, st = 0.45 + 0.55 * smH(i, 3, S);
    const late = p.late ? Math.pow(f, 2.4) * (1 - smSt(0.93, 1, f)) : 0.5 - 0.5 * Math.cos(6.2832 * f), vv = v + wob / W * 0.7, fib = smN(u * 14, vv * 256, 14, 256, S + 21), fi2 = smN(u * 5, vv * 90, 5, 90, S + 22), cl = smF(u, vv, 2, 9, 2, S + 33);
    let t = 0.8 - p.ringc * late * st - p.fib * (fib - 0.5) - p.fib * 0.9 * (fi2 - 0.5) + p.cloud * (cl - 0.5), m = 0, h = 0.25 * (fib - 0.5);
    if (p.streak) t -= p.streak * smSt(0.56, 0.78, smF(u, vv, 1, 14, 2, S + 41)) * (0.5 + 0.5 * st);
    if (p.pore) { const a = u * 60 + 7 * smH(Math.floor(vv * 256), 1, S), c = smH(Math.floor(a) % 60, Math.floor(vv * 256), S + 55), g = a - Math.floor(a), on = p.rp ? 0.25 + 0.75 * (1 - smSt(0.2, 0.5, f)) : 0.6; if (c < p.pore * on) { const e = Math.sin(3.1416 * g); m = 0.72 * e; h -= 0.9 * e; } }
    if (p.ray) { const c = smH(Math.floor(u * 40), Math.floor(vv * 170), S + 71); if (c < p.ray) t += 0.16; }
    if (kn > 0) { const g = 0.5 + 0.5 * Math.sin(ka * 15); t = smMix(t, 0.3 + 0.16 * g, kn); m = Math.max(m * (1 - kn), kn * (0.42 + 0.4 * smSt(0.75, 1, ka) + 0.2 * (1 - smSt(0, 0.25, ka)))); }
    o.t = t; o.h = h; o.m = m; } };
}
/* the end of a board: the rings themselves, as arcs, with thin rays across. Drawn mirrored where it repeats */
function smEnd(p) {
  const S = p.s, W = 26; return { w: 256, h: 256, u: W, v: W, k: 0.5, mir: 1, at(u, v, o) {
    const x = (u - 0.42) * W + (smF(u, v, 3, 3, 2, S) - 0.5) * 0.7, y = v * W + 3.5, r = Math.hypot(x, y), a = Math.atan2(x, y), q = r / p.ring + 1.1 * smN(r * 0.45, 0.5, 256, 1, S + 9), i = Math.floor(q), f = q - i, st = 0.5 + 0.5 * smH(i, 3, S), late = p.late ? Math.pow(f, 2.2) * (1 - smSt(0.9, 1, f)) : 0.5 - 0.5 * Math.cos(6.2832 * f);
    const g = smH(Math.floor(u * 256), Math.floor(v * 256), S + 4), ray = smN(a * 120 + 200, r * 0.5, 256, 256, S + 8); let t = 0.52 - (p.ringc + 0.08) * late * st + 0.1 * (g - 0.5) + 0.16 * (ray - 0.5), m = 0.06; if (p.pore && g < p.pore * 0.8 * (p.rp ? 1.3 - f : 0.7)) m = 0.7;
    if (a !== a) t = 0.5; o.t = t; o.h = -m; o.m = m; } };
}
const SM_W = { teak: { s: 3, ring: 0.62, fig: 5, deep: 3.4, ringc: 0.34, fib: 0.24, cloud: 0.3, pore: 0.1, rp: 1, streak: 0.36 }, pine: { s: 11, ring: 0.85, fig: 3.6, deep: 3, ringc: 0.62, late: 1, fib: 0.12, cloud: 0.22, knot: [[0.24, 0.3, 1.25], [0.71, 0.77, 0.8]] }, oak: { s: 23, ring: 0.5, fig: 4, deep: 3.6, ringc: 0.3, fib: 0.22, cloud: 0.18, pore: 0.26, rp: 1, ray: 0.02 }, walnut: { s: 37, ring: 0.8, fig: 7, deep: 3.8, ringc: 0.34, fib: 0.22, cloud: 0.5, pore: 0.09, streak: 0.5 }, birch: { s: 51, ring: 1.1, fig: 9, deep: 3.2, ringc: 0.16, fib: 0.1, cloud: 0.26, pore: 0.02 } };
/* Strokes laid one over the other (grass, brush, crayon): they need the whole tile at once, so they are painted into it first */
function smStrokes(w, h, list) {
  const T = new Float32Array(w * h).fill(-1), H = new Float32Array(w * h); let n = 0; return { T, H, step() { const s = list(n++); if (!s) return false; const [x, y, dx, dy, r, t, z, bend] = s, l = Math.max(1, Math.ceil(Math.hypot(dx, dy))); for (let i = 0; i <= l; i++) { const f = i / l, rr = r * (1 - 0.75 * f), cx = x + dx * f + (bend || 0) * f * f, cy = y + dy * f, R = Math.ceil(rr); for (let q = -R; q <= R; q++) for (let p = -R; p <= R; p++) { const d = Math.hypot(p, q); if (d > rr + 0.3) continue; const k = ((((Math.round(cy) + q) % h) + h) % h) * w + ((((Math.round(cx) + p) % w) + w) % w); T[k] = t + 0.3 * f - 0.14 * (p > 0 ? 1 : 0) * (rr > 0.8 ? 1 : 0); H[k] = z + f; } } return true; } };
}
const SM_T = {
  /* metals: rolled and brushed along u (No. 4 finish: scratches of some centimetres), plate with its thin mill skin, cast in sand */
  brush: { w: 256, h: 256, u: 12, v: 6, k: 0.9, at(u, v, o) { const a = smN(u * 3, v * 256, 3, 256, 5), b = smN(u * 7, v * 170, 7, 170, 6), c = smN(u * 2, v * 40, 2, 40, 7); o.t = 0.62 + 0.42 * (a - 0.5) + 0.26 * (b - 0.5) + 0.12 * (c - 0.5); o.h = 0.5 * a + 0.4 * b; o.m = 0; } },
  fine: { w: 128, h: 128, u: 8, v: 8, k: 0.35, at(u, v, o) { const a = smH(Math.floor(u * 128), Math.floor(v * 128), 9), b = smF(u, v, 4, 4, 2, 8); o.t = 0.62 + 0.1 * (a - 0.5) + 0.12 * (b - 0.5); o.h = a * 0.35 + b; o.m = 0; } },
  mill: { w: 256, h: 256, u: 40, v: 40, k: 0.5, at(u, v, o) { const a = smF(u, v, 3, 5, 4, 12), b = smN(u * 6, v * 200, 6, 200, 13), c = smH(Math.floor(u * 256), Math.floor(v * 256), 14); o.t = 0.56 + 0.62 * (a - 0.5) + 0.14 * (b - 0.5) + 0.06 * (c - 0.5); o.h = 0.7 * a + 0.12 * c; o.m = 0.3 * smSt(0.62, 0.85, smF(u, v, 5, 5, 4, 15)); } },
  cast: { w: 256, h: 256, u: 8, v: 8, k: 0.8, at(u, v, o) { const a = smF(u, v, 40, 40, 2, 18), b = smF(u, v, 5, 5, 3, 19); o.t = 0.5 + 0.5 * (a - 0.5) + 0.36 * (b - 0.5); o.h = 1.5 * a + b; o.m = 0; } },
  rust: { w: 256, h: 256, u: 30, v: 30, k: 1, at(u, v, o) { const q = smF(u, v, 3, 3, 3, 24), a = smF(u + 0.16 * q, v + 0.16 * (1 - q), 5, 5, 5, 25), b = smF(u, v, 28, 28, 3, 26), c = smF(u, v, 9, 9, 3, 27); o.t = smCl(0.5 + 1.7 * (a - 0.5) + 0.75 * (b - 0.5), 0, 1); o.h = 1.4 * a + 1.3 * b; o.m = 0.85 * smSt(0.56, 0.7, c + 0.3 * (b - 0.5)); } },
  /* birch plywood: about 1.4 mm to a sheet, the grain of each across that of the next (18 mm: 13 sheets). v 0..1 is two of them */
  plies: { w: 256, h: 64, u: 16, v: 0.28, k: 0.5, at(u, v, o) { const e = v < 0.5 ? 0 : 1, f = (v * 2) % 1, g = Math.min(f, 1 - f), a = smN(u * 256, v * 8, 256, 8, 31), b = smN(u * 8, v * 48, 8, 48, 32); o.t = e ? 0.86 + 0.16 * (b - 0.5) : 0.42 + 0.34 * (a - 0.5); o.m = 0.75 * (1 - smSt(0.02, 0.13, g)); o.h = -o.m * 0.5; } },
  /* board of bamboo strips glued side by side, 2 cm wide, a joint of the cane about every 26 cm */
  bamboo: { w: 256, h: 256, u: 52, v: 16, k: 0.6, at(u, v, o) { const n = Math.floor(v * 8), f = v * 8 - n, g = Math.min(f, 1 - f), s = smH(n, 5, 41), x = u * 2 + s, i = Math.floor(x), d = (x - i - 0.5) * 26, a = smN(u * 5, v * 256, 5, 256, 42), b = smN(u * 9, v * 96, 9, 96, 43), k = 0.75 * Math.exp(-d * d * 5), k2 = Math.exp(-(d - 0.75) * (d - 0.75) * 9); o.t = 0.66 + 0.26 * (s - 0.5) - 0.34 * (a - 0.5) - 0.16 * (b - 0.5) + 0.2 * k2; o.m = Math.max(0.55 * k, 0.6 * (1 - smSt(0, 0.05, g))); o.h = -1.1 * o.m - 0.2 * a; } },
  /* concrete cast against smooth boards: clouds, and holes of air bubbles 2 to 12 mm */
  concrete: { w: 256, h: 256, u: 60, v: 60, k: 0.8, at(u, v, o) { const a = smF(u, v, 3, 3, 4, 51), b = smF(u, v, 34, 34, 2, 52), g = smH(Math.floor(u * 256), Math.floor(v * 256), 53), c = smCell(u * 13, v * 13, 13, 13, 54), r = c[2] > 0.62 ? 0.05 + 0.16 * (c[2] - 0.62) : 0, p = r ? 1 - smSt(r * 0.6, r, c[0]) : 0; o.t = 0.56 + 0.85 * (a - 0.5) + 0.26 * (b - 0.5) + 0.12 * (g - 0.5) - 0.2 * p; o.m = 0.7 * p; o.h = 0.4 * b + 0.12 * g - 1.8 * p; } },
  plaster: { w: 256, h: 256, u: 60, v: 60, k: 0.8, at(u, v, o) { const a = smF(u, v, 4, 6, 3, 61), b = smF(u + 0.03 * a, v, 14, 26, 2, 62), g = smF(u, v, 110, 110, 1, 63); o.t = 0.7 + 0.34 * (a - 0.5) + 0.16 * (b - 0.5) + 0.14 * (g - 0.5); o.m = 0; o.h = 1.3 * b + 0.5 * g; } },
  /* common Thai brick, 14 x 6.5 x 4 cm (as in TIS 77-2545), laid in stretcher bond with joints of 1 cm: 15 x 5 cm to a brick */
  brick: { w: 512, h: 512, u: 60, v: 60, k: 1.1, mu: 15, mv: 5, at(u, v, o) { const y = v * 12, j = Math.floor(y), x = u * 4 + (j % 2) * 0.5, i = Math.floor(x), n = i % 4, wx = 0.35 * (smN(u * 60, v * 60, 60, 60, 71) - 0.5), wy = 0.35 * (smN(u * 60, v * 60, 60, 60, 72) - 0.5), a = (0.5 - Math.abs(x - i - 0.5)) * 15 + wx, b = (0.5 - Math.abs(y - j - 0.5)) * 5 + wy, d = Math.min(a, b), k = smSt(0.36, 0.62, d), c = smH(n, j, 73), g = smF(u, v, 64, 64, 2, 74), e = smF(u, v, 12, 24, 2, 75), z = smH(Math.floor(u * 512) & 255, Math.floor(v * 512) & 255, 76); o.t = smCl(0.52 + 0.62 * (c - 0.5) + 0.55 * (g - 0.5) + 0.36 * (e - 0.5) + (z > 0.985 ? -0.3 : 0), 0, 1); o.m = 1 - k; o.h = 2.6 * k * (0.86 + 0.14 * smSt(0.6, 1, d)) + 0.7 * g + 0.25 * z; } },
  /* granite: grains of 2 to 6 mm, light, grey and black */
  stone: { w: 256, h: 256, u: 14, v: 14, k: 0.6, at(u, v, o) { const c = smCell(u * 44, v * 44, 44, 44, 81), n = c[2], e = smF(u, v, 4, 4, 3, 82), d = smCell(u * 30, v * 30, 30, 30, 83)[2], g = smH(Math.floor(u * 256), Math.floor(v * 256), 84); o.t = smCl((n < 0.42 ? 0.86 : n < 0.74 ? 0.56 : 0.3) + 0.24 * (g - 0.5) + 0.3 * (e - 0.5), 0, 1); o.m = d < 0.2 ? 0.86 : 0; o.h = 0.5 * n + 0.4 * g; } },
  /* white marble: soft clouds, grey veins that wander and fork */
  marble: { w: 512, h: 512, u: 120, v: 120, k: 0.1, at(u, v, o) { const q = smF(u, v, 2, 2, 4, 91) - 0.5, r = smF(u, v, 3, 3, 4, 92) - 0.5, a = Math.abs(smF(u + 0.34 * q, v + 0.34 * r, 2, 3, 4, 93) - 0.5), b = Math.abs(smF(u + 0.24 * r, v - 0.24 * q, 5, 4, 2, 94) - 0.5), s = smSt(0.35, 0.7, smF(u, v, 3, 3, 2, 95)), c = smF(u + 0.2 * q, v + 0.2 * r, 3, 3, 4, 96); o.t = 0.78 + 0.9 * (c - 0.5); o.m = smCl(0.86 * Math.pow(1 - smSt(0, 0.055, a), 2) * (0.3 + 0.7 * s) + 0.34 * (1 - smSt(0, 0.1, a)) * s + 0.24 * Math.pow(1 - smSt(0, 0.03, b), 2) * s, 0, 1); o.h = 0; } },
  /* glazed tiles 20 x 20 cm (8 x 8 inches) with joints of 3 mm */
  tile: { w: 512, h: 512, u: 80, v: 80, k: 1, mu: 20, mv: 20, at(u, v, o) { const x = u * 4, y = v * 4, i = Math.floor(x), j = Math.floor(y), a = (0.5 - Math.abs(x - i - 0.5)) * 20, b = (0.5 - Math.abs(y - j - 0.5)) * 20, d = Math.min(a, b), c = smH(i, j, 101); o.t = 0.72 + 0.14 * (c - 0.5) + 0.08 * (smF(u, v, 8, 8, 2, 102) - 0.5); o.m = 1 - smSt(0.13, 0.24, d); o.h = 2.4 * smSt(0.1, 0.62, d) + 0.5 * smF(u, v, 12, 12, 2, 103); } },
  /* hammered rubber and moulded plastic are almost flat: 'fine' does for them. Leather: folds round pebbles of 2 to 4 mm */
  leather: { w: 256, h: 256, u: 9, v: 9, k: 0.8, at(u, v, o) { const q = smF(u, v, 8, 8, 2, 111) - 0.5, c = smCell((u + 0.05 * q) * 32, (v + 0.05 * smF(u, v, 8, 8, 2, 112)) * 32, 32, 32, 113), e = c[1] - c[0], k = smSt(0, 0.34, e), b = smF(u, v, 3, 3, 3, 114), g = smH(Math.floor(u * 256), Math.floor(v * 256), 115); o.t = smCl(0.26 + 0.42 * k + 0.5 * (b - 0.5) + 0.08 * (g - 0.5) + 0.1 * (c[2] - 0.5), 0, 1); o.m = 0; o.h = 1.7 * k; } },
  /* plain weave, 12 threads to a centimetre one way and the other (canvas) */
  cotton: { w: 256, h: 256, u: 2.7, v: 2.7, k: 0.8, at(u, v, o) { const n = 32, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = x - i - 0.5, g = y - j - 0.5, over = (i + j) % 2, a = over ? Math.sqrt(Math.max(0, 1 - 3.6 * g * g)) * (0.72 + 0.28 * Math.cos(3.1416 * f)) : Math.sqrt(Math.max(0, 1 - 3.6 * f * f)) * (0.72 + 0.28 * Math.cos(3.1416 * g)), s = over ? smN(u * 4, j, 4, n, 121) : smN(i, v * 4, n, 4, 122), t = over ? smN(x * 1, y * 8, n, 256, 123) : smN(x * 8, y * 1, 256, n, 124); o.t = smCl(0.24 + 0.6 * a + 0.26 * (s - 0.5) + 0.2 * (t - 0.5), 0, 1); o.m = 0; o.h = 1.5 * a; } },
  paper: { w: 256, h: 256, u: 12, v: 12, k: 0.7, at(u, v, o) { const a = smF(u, v, 60, 60, 2, 131), b = smF(u, v, 4, 4, 3, 132), c = smN(u * 12, v * 128, 12, 128, 133); o.t = 0.72 + 0.26 * (a - 0.5) + 0.16 * (b - 0.5) + 0.05 * (c - 0.5); o.m = 0; o.h = 0.9 * a; } },
  /* fired clay: the marks of the fingers run round it, grit shows */
  clay: { w: 256, h: 256, u: 20, v: 20, k: 0.8, at(u, v, o) { const a = smF(u, v, 1, 22, 2, 141), b = smF(u, v, 5, 5, 4, 142), g = smF(u, v, 90, 90, 1, 143), c = smCell(u * 40, v * 40, 40, 40, 144), p = c[2] > 0.8 ? 1 - smSt(0.1, 0.22, c[0]) : 0; o.t = 0.56 + 0.3 * (a - 0.5) + 0.6 * (b - 0.5) + 0.26 * (g - 0.5); o.m = 0.4 * p; o.h = 1.7 * a + 0.4 * g; } },
  /* lawn cut at some 4 cm, seen from above */
  grass: { w: 256, h: 256, u: 36, v: 36, k: 0.45, pre: (w, h) => { let q = 7919; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647; return smStrokes(w, h, (n) => { const N = w * h / 9; if (n >= N) return null; const f = n / N, a = rn() * 6.2832, l = w / 256 * (9 + 12 * rn()); return [rn() * w, rn() * h, Math.cos(a) * l * 0.7, Math.sin(a) * l, 1.2 * w / 256, 0.14 + 0.46 * f + 0.26 * (rn() - 0.5), 2 * f, (rn() - 0.5) * 7 * w / 256]; }); }, at(u, v, o, x, y, i, S) { const b = smF(u, v, 3, 3, 3, 159); o.t = smCl((S.T[i] < 0 ? 0.04 : S.T[i]) + 0.34 * (b - 0.5), 0, 1); o.m = smCl(1.6 * (b - 0.62), 0, 0.5) * (S.T[i] > 0.55 ? 1 : 0.3); o.h = S.H[i]; } },
  /* ---------- finishes ---------- */
  /* paint from a spray gun or can: a fine even mist, drops under 1 mm; A holds which grains go bare first where the mist thins out */
  mist: { w: 256, h: 256, u: 9, v: 9, k: 0.5, at(u, v, o) { const a = smF(u, v, 80, 80, 2, 161), b = smF(u, v, 3, 3, 3, 162), c = smCell(u * 64, v * 64, 64, 64, 163), d = 1 - smSt(0.12, 0.42, c[0]); o.t = 0.62 + 0.2 * (a - 0.5) + 0.2 * (b - 0.5) + 0.1 * d * (c[2] - 0.4); o.h = 0.8 * a + 0.3 * d; o.m = smCl(0.1 + 0.62 * c[2] + 0.3 * (b - 0.3) - 0.2 * d, 0, 1); } },
  /* acrylic from a flat brush some 2 cm wide: tracks of the bristles, ridges where one stroke ends on another */
  bristle: { w: 256, h: 256, u: 16, v: 16, k: 1, at(u, v, o) { let t = 0, h = 0, z = -1, m = 0; for (let q = 0; q < 3; q++) for (let p = 0; p < 2; p++) for (let e = 0; e < 7; e++) { const id = e + 7 * p, vv = v - (e + smH(id, 1, 171) * 0.7) / 7 - 0.018 * Math.sin(6.2832 * (u + smH(id, 2, 171))), uu = u - smH(id, 3, 171) - p * 0.5; let a = vv - Math.round(vv), b = uu - Math.round(uu); a *= 7 / 1.35; b *= 2 / 1.25; const en = 0.94 + 0.1 * (smN(v * 128, id, 128, 32, 172) - 0.5); if (Math.abs(a) > 0.5 || Math.abs(b) > 0.5 * en) continue; const pr = smH(id, 4 + q, 173); if (q && pr < 0.86) continue; const y = pr + q * 0.01; if (y < z) continue; z = y; const c = smN((v - 0.018 * Math.sin(6.2832 * (u + smH(id, 2, 171)))) * 150, u * 2, 150, 2, 174 + id), d = smSt(0.36, 0.5, Math.abs(a)); t = 0.56 + 0.34 * (c - 0.5) + 0.3 * (smH(id, 9, 175) - 0.5) + 0.1 * d; h = 1.5 * c + 0.9 * d; m = c < 0.1 ? 0.24 : 0; } if (z < 0) { const c = smN(v * 150, u * 2, 150, 2, 176); t = 0.5 + 0.34 * (c - 0.5); h = 1.4 * c; } o.t = t; o.h = h; o.m = m; } },
  /* coloured pencil: lines all one way, 1 to 2 mm apart; the wax stays on the high grains of the paper, the low ones stay bare (A) */
  crayon: { w: 256, h: 256, u: 5, v: 5, k: 0.25, at(u, v, o) { const s = u * 1 + v * 2 + 0.05 * (smF(u, v, 3, 3, 2, 181) - 0.5), q = s * 11, i = Math.floor(q), f = q - i, l = 0.5 - 0.5 * Math.cos(6.2832 * (f + 0.35 * smH(((i % 11) + 11) % 11, 3, 182))), a = smF(u, v, 90, 90, 2, 183), b = smF(u, v, 5, 5, 2, 184), w = smH(((i % 11) + 11) % 11, 7, 185); o.t = 0.62 - 0.4 * l * (0.5 + 0.5 * w) + 0.3 * (b - 0.5) + 0.2 * (a - 0.5); o.m = smCl(0.5 + 1.1 * (a - 0.5) - 0.2 * (l - 0.5) + 0.3 * (b - 0.5), 0, 1); o.h = a; } },
  /* water colour: washes that ran into one another, pigment settled in the grain */
  wash: { w: 256, h: 256, u: 16, v: 16, k: 0.25, at(u, v, o) { const q = smF(u, v, 3, 3, 3, 191) - 0.5, a = smF(u + 0.3 * q, v + 0.3 * q, 3, 3, 3, 192), r = Math.abs(smF(u + 0.2 * q, v, 2, 3, 4, 193) - 0.52), b = smF(u, v, 70, 70, 2, 194), e = Math.exp(-r * r * 2600); o.t = smCl(0.55 + 0.95 * (a - 0.5) + 0.26 * (b - 0.5) - 0.06 * e, 0, 1); o.m = smCl(0.1 + 0.16 * e + 0.5 * (0.52 - b), 0, 1); o.h = b; } },
  /* flakes of aluminium in clear lacquer: each lies a little askew, some catch the light */
  flake: { w: 256, h: 256, u: 4, v: 4, k: 0, lean: 0.24, at(u, v, o, x, y) { const c = smCell(u * 100, v * 100, 100, 100, 201)[2], a = smH(Math.floor(c * 255), 1, 202), b = smH(Math.floor(c * 255), 2, 202); o.t = 0.5 + 0.42 * (c - 0.5) + (c > 0.9 ? 0.36 : 0); o.x = a - 0.5; o.y = b - 0.5; o.h = 0; o.m = 0; } }
};
for (const k of Object.keys(SM_W)) { SM_T[k] = smWood(SM_W[k]); if (k !== 'birch') SM_T[k + 'E'] = smEnd(SM_W[k]); }

/* A tile is made a few rows at a time: step(ms) works for about so long and says whether there is more to do. half: a quarter of the points */
function smMaker(id, half) {
  const D = SM_T[id], s = half ? 2 : 1, w = D.w / s, h = D.h / s, d = new Uint8Array(w * h * 4), H = new Float32Array(w * h), o = { t: 0, h: 0, m: 0, x: 0, y: 0 }, S = D.pre ? D.pre(w, h) : null, by = (v) => Math.round(smCl(v, 0, 1) * 255); let y = 0, st = S ? 0 : 1;
  const row = () => { if (st === 0) { for (let n = 0; n < 60; n++) if (!S.step()) { st = 1; break; } return true; }
    if (st === 1) { for (let x = 0, i = y * w; x < w; x++, i++) { D.at((x + 0.5) / w, (y + 0.5) / h, o, x, y, i, S); d[i * 4] = by(o.t); d[i * 4 + 3] = by(o.m); H[i] = o.h; if (D.lean) { d[i * 4 + 1] = by(0.5 + D.lean * o.x); d[i * 4 + 2] = by(0.5 + D.lean * o.y); } } if (++y < h) return true; y = 0; st = D.lean ? 3 : 2; return st < 3; }
    if (st === 2) { const e = (a, n) => (D.mir ? smCl(a, 0, n - 1) : (a + n) % n), a = e(y - 1, h) * w, b = e(y + 1, h) * w; for (let x = 0, i = y * w; x < w; x++, i++) { d[i * 4 + 1] = by(0.5 + D.k * 0.25 * (H[y * w + e(x + 1, w)] - H[y * w + e(x - 1, w)])); d[i * 4 + 2] = by(0.5 + D.k * 0.25 * (H[b + x] - H[a + x])); } if (++y < h) return true; st = 3; } return false; };
  return { id, w, h, d, step(ms) { const t = Date.now(); do if (!row()) return false; while (!(Date.now() - t >= ms)); return true; } };
}
/* what is being made and what is ready (id, or id + '~' for the small one). Kept while used, the oldest go beyond 3 MB */
const SMK = { n: 0, q: [], at: null, have: new Map(), max: 3e6 };
const smHave = (k) => { const t = SMK.have.get(k); if (t) { SMK.have.delete(k); SMK.have.set(k, t); } return t || null; };
const smWant = (k) => { const t = smHave(k); if (!t && !SMK.q.includes(k) && !(SMK.at && SMK.at.key === k)) SMK.q.push(k); return t; };
/* call between frames; true while there is more to do */
function smWork(ms) {
  if (!SMK.at) { const k = SMK.q.shift(); if (!k) return false; SMK.at = smMaker(k.replace('~', ''), k.endsWith('~')); SMK.at.key = k; } const m = SMK.at; if (!m.step(ms)) { SMK.at = null; SMK.n++; SMK.have.set(m.key, { w: m.w, h: m.h, d: m.d }); let n = 0; for (const t of SMK.have.values()) n += t.d.length; for (const k of [...SMK.have.keys()]) { if (n <= SMK.max || k === m.key) break; n -= SMK.have.get(k).d.length; SMK.have.delete(k); } } return !!(SMK.at || SMK.q.length);
}
const smNow = (k) => { let t = smHave(k); if (!t) { const m = smMaker(k.replace('~', ''), k.endsWith('~')); while (m.step(1e9)); t = { w: m.w, h: m.h, d: m.d }; SMK.have.set(k, t); } return t; };

/* ---------- how light falls on a finish: a lit ball for each, side by side ----------
   n: the way the surface faces, seen by the reader (right, up, towards). R what a dull surface gives back, G what metal mirrors (a
   studio: bright above, a dark line at the height of the eye, a large lamp on the left, a narrow one on the right), B the shine of
   varnish, A how far the surface turns away. */
const SM_LIT = ['matte', 'satin', 'gloss', 'mirror', 'metal', 'dull', 'cloth', 'soft'], SM_LN = 64, SM_LV = [-0.337, 0.614, 0.713];
const SM_RG = { matte: 0.9, satin: 0.42, gloss: 0.06, mirror: 0.05, metal: 0.34, dull: 0.62, cloth: 1, soft: 1 };
function smLight(k, x, y, z) {
  const g = SM_RG[k], d = x * SM_LV[0] + y * SM_LV[1] + z * SM_LV[2], rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1, l = rx * SM_LV[0] + ry * SM_LV[1] + rz * SM_LV[2];
  const R = k === 'cloth' ? 0.56 + 0.42 * smCl(0.5 + 0.5 * d, 0, 1) + 0.12 * y : k === 'soft' ? 0.74 + 0.27 * Math.max(0, d) + 0.03 * y : 0.47 + 0.52 * Math.max(0, d) + 0.07 * y + 0.03 * (1 - z);
  const e = 0.03 + g * 0.75, up = smSt(-e, e, ry + 0.06), sky = 0.76 + 0.26 * smSt(0, 0.9 + e, ry), gr = 0.9 - 0.36 * smSt(0.25, 1, -y), line = Math.exp(-Math.pow((ry + 0.02 + 0.1 * rx) / (0.09 + 0.5 * g), 2)) * (0.4 - 0.34 * g), box = (cx, cy, w, h, s) => (1 - smSt(w - s, w + s, Math.abs(rx - cx))) * (1 - smSt(h - s, h + s, Math.abs(ry - cy))) * smSt(-0.6, 0.1, rz);
  const G = smMix(gr, sky, up) + (0.13 - 0.07 * g) * Math.cos(4.6 * rx + 2.2 * ry + 0.8) - line + (0.62 - 0.3 * g) * box(-0.42, 0.55, 0.26 + 0.1 * g, 0.3 + 0.1 * g, 0.03 + g * 0.62) + (0.34 - 0.2 * g) * box(0.72, 0.1, 0.07 + 0.2 * g, 0.62, 0.03 + g * 0.6) + 0.26 * smSt(0.45, 0.95, y) - 0.08 * (1 - z);
  const lobe = Math.pow(Math.max(0, l), 2.2 / (g * g + 0.012)), fr = Math.pow(1 - z, 4); let B = 0;
  if (k === 'gloss') B = 0.9 * box(-0.36, 0.6, 0.17, 0.22, 0.045) + 0.1 * Math.pow(Math.max(0, l), 9) + 0.5 * fr * smMix(0.35, 1, up) + 0.03 * up + 0.13 * (1 - smSt(-0.5, -0.44, ry + 0.3 * rx)) * z; else if (k === 'satin') B = 0.42 * Math.pow(Math.max(0, l), 11) + 0.2 * fr; else if (k === 'matte') B = 0.1 * Math.pow(Math.max(0, l), 4); else if (k !== 'cloth' && k !== 'soft') B = 0.3 * lobe;
  return [R, G, B, fr];
}
/* the picture: 8 balls of 64 points in a row of two; divided by 1.4 so that what is brighter than white fits in */
const smLitAt = (i) => [(i % 4) * SM_LN, Math.floor(i / 4) * SM_LN];
let smLitD = null;
function smLit() {
  if (smLitD) return smLitD; const w = SM_LN * 4, h = SM_LN * 2, d = new Uint8Array(w * h * 4), M = SM_LN / 2 - 1; SM_LIT.forEach((k, n) => { const [ox, oy] = smLitAt(n); for (let j = 0; j < SM_LN; j++) for (let i = 0; i < SM_LN; i++) { let x = (i + 0.5 - SM_LN / 2) / M, y = (j + 0.5 - SM_LN / 2) / M; const r = Math.hypot(x, y), q = r > 0.995 ? 0.995 / r : 1; x *= q; y *= q; const L = smLight(k, x, y, Math.sqrt(1 - x * x - y * y)), p = ((oy + j) * w + ox + i) * 4; for (let c = 0; c < 4; c++) d[p + c] = Math.round(255 * smCl(L[c] / (c < 3 ? 1.4 : 1), 0, 1)); } }); return (smLitD = { w, h, d });
}
function smLitGet(i, x, y, o) { const D = smLit(), M = SM_LN / 2 - 1, r = Math.hypot(x, y), q = r > 0.98 ? 0.98 / r : 1, [ox, oy] = smLitAt(i), a = SM_LN / 2 + x * q * M - 0.5, b = SM_LN / 2 + y * q * M - 0.5, m = Math.floor(a), n = Math.floor(b), f = a - m, g = b - n, at = (p, s) => ((oy + p) * D.w + ox + s) * 4, A = at(n, m), B = at(n + 1, m); for (let c = 0; c < 4; c++) o[c] = ((D.d[A + c] * (1 - f) + D.d[A + 4 + c] * f) * (1 - g) + (D.d[B + c] * (1 - f) + D.d[B + 4 + c] * f) * g) / 255 * (c < 3 ? 1.4 : 1); return o; }

const smLitN = (i, x, y, sx, sy, o) => { const k = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return smLitGet(i, x + sx * k, y + sy * k, o); };

/* ---------- materials ----------
   g: group, th: name; t: tile(s) for the broad face, the long edge and the end; c: dark, light and second colour; lit: how it shines;
   me: how much of a metal, sp shine, bu relief, rm brighter at the rim; map: grain (runs along the longest side), up (courses lie
   level), turn (brushed: round a turned part, along a sheet), free; own: the colour is the material's, a chosen one tints it;
   n: how many times the tile should at least go into the figure before it is taken for a model */
const SM_G = [['wood', 'ไม้'], ['metal', 'โลหะ'], ['wall', 'ปูน อิฐ หิน'], ['made', 'วัสดุอื่น']];
const SMAT = {
  plain: { g: '', th: 'พื้นเรียบ', t: ['fine'], c: ['#C9CDD2', '#E9ECEF', '#FFFFFF'], lit: 'satin', bu: 0.15, map: 'free', n: 1 },
  teak: { g: 'wood', th: 'ไม้สัก', t: ['teak', 'teak', 'teakE'], c: ['#7E4E22', '#CE9A5B', '#4E2E14'], lit: 'satin', sp: 0.32, bu: 0.5, map: 'grain', n: 0.5 },
  pine: { g: 'wood', th: 'ไม้สน', t: ['pine', 'pine', 'pineE'], c: ['#C07F3C', '#F1D6A2', '#7C431C'], lit: 'satin', sp: 0.22, bu: 0.4, map: 'grain', n: 0.5 },
  oak: { g: 'wood', th: 'ไม้โอ๊ก', t: ['oak', 'oak', 'oakE'], c: ['#9C7342', '#DBBB8C', '#6E4A26'], lit: 'satin', sp: 0.2, bu: 0.6, map: 'grain', n: 0.5 },
  walnut: { g: 'wood', th: 'ไม้วอลนัต', t: ['walnut', 'walnut', 'walnutE'], c: ['#2E1C12', '#8A6242', '#1E120B'], lit: 'satin', sp: 0.34, bu: 0.5, map: 'grain', n: 0.5 },
  ply: { g: 'wood', th: 'ไม้อัด', t: ['birch', 'plies', 'plies'], c: ['#C08F57', '#F0DAB2', '#7A4E28'], lit: 'matte', sp: 0.2, bu: 0.35, map: 'grain', n: 0.5, ply: 0.14 },
  bamboo: { g: 'wood', th: 'ไม้ไผ่', t: ['bamboo', 'bamboo', 'fine'], c: ['#B78F45', '#EDD793', '#8A6428'], lit: 'satin', sp: 0.34, bu: 0.6, map: 'grain', n: 0.6 },
  steel: { g: 'metal', th: 'เหล็ก', t: ['mill'], c: ['#6A727A', '#A7AFB6', '#4A5058'], lit: 'dull', me: 0.9, sp: 0.3, bu: 0.4, map: 'grain', n: 1, own: 1 },
  stainless: { g: 'metal', th: 'สเตนเลส', t: ['brush'], c: ['#A3A9AE', '#D8DCDF', '#808080'], lit: 'metal', me: 1, bu: 0.55, map: 'turn', n: 1.6, own: 1 },
  alu: { g: 'metal', th: 'อะลูมิเนียม', t: ['fine'], c: ['#B9BFC5', '#E3E7EA', '#808080'], lit: 'metal', me: 0.9, sp: 0.1, bu: 0.5, map: 'grain', n: 1.4, own: 1 },
  copper: { g: 'metal', th: 'ทองแดง', t: ['fine'], c: ['#A9532E', '#F0A078', '#6E2F1A'], lit: 'mirror', me: 1, bu: 0.2, map: 'grain', n: 1.4, own: 1 },
  brass: { g: 'metal', th: 'ทองเหลือง', t: ['fine'], c: ['#A07F2C', '#EBCB6E', '#6E5318'], lit: 'mirror', me: 1, bu: 0.25, map: 'grain', n: 1.4, own: 1 },
  gold: { g: 'metal', th: 'ทองคำ', t: ['fine'], c: ['#D08F1E', '#FFD766', '#8A5A10'], lit: 'mirror', me: 1, bu: 0.12, map: 'grain', n: 1.4, own: 1 },
  iron: { g: 'metal', th: 'เหล็กหล่อ', t: ['cast'], c: ['#3A3D42', '#70757B', '#24262A'], lit: 'dull', me: 0.55, sp: 0.35, bu: 1, map: 'free', n: 1.6, own: 1 },
  rust: { g: 'metal', th: 'เหล็กขึ้นสนิม', t: ['rust'], c: ['#5A2A14', '#C8713A', '#3F2C26'], lit: 'matte', sp: 0, bu: 1, map: 'free', n: 1.1, own: 1 },
  concrete: { g: 'wall', th: 'คอนกรีต', t: ['concrete'], c: ['#84857F', '#C4C4BC', '#54554F'], lit: 'matte', sp: 0.2, bu: 0.9, map: 'up', n: 1.1 },
  plaster: { g: 'wall', th: 'ปูนฉาบ', t: ['plaster'], c: ['#C3BFB2', '#F1EEE4', '#A8A498'], lit: 'matte', sp: 0.1, bu: 0.55, map: 'up', n: 1.1 },
  brick: { g: 'wall', th: 'อิฐ', t: ['brick'], c: ['#87391F', '#CD7546', '#BFB6A6'], lit: 'matte', sp: 0, bu: 1, map: 'up', n: 0.8 },
  stone: { g: 'wall', th: 'หินแกรนิต', t: ['stone'], c: ['#8C8C8E', '#EBE8E2', '#45474C'], lit: 'satin', sp: 0.35, bu: 0.3, map: 'free', n: 1.1 },
  marble: { g: 'wall', th: 'หินอ่อน', t: ['marble'], c: ['#C6C8CB', '#F1F0ED', '#767C86'], lit: 'gloss', sp: 0.5, bu: 0.05, map: 'free', n: 1.1 },
  tile: { g: 'wall', th: 'กระเบื้อง', t: ['tile'], c: ['#C2CED2', '#E6EDEE', '#8E8B82'], lit: 'gloss', sp: 0.6, bu: 0.7, map: 'up', n: 0.9 },
  clay: { g: 'wall', th: 'ดินเผา', t: ['clay'], c: ['#A5522F', '#DB8E62', '#EBC9A8'], lit: 'matte', sp: 0.15, bu: 0.7, map: 'turn', n: 1.1 },
  glass: { g: 'made', th: 'แก้ว', t: ['fine'], c: ['#8FC4B8', '#B4DAD2', '#6FA99C'], lit: 'gloss', sp: 1, bu: 0, map: 'free', n: 1, see: 0.24 },
  acrylicp: { g: 'made', th: 'แผ่นอะคริลิกใส', t: ['fine'], c: ['#9FC3E0', '#C2DCF0', '#7FA8CC'], lit: 'gloss', sp: 0.9, bu: 0, map: 'free', n: 1, see: 0.34 },
  plastic: { g: 'made', th: 'พลาสติก', t: ['fine'], c: ['#C4382E', '#DC5145', '#FFFFFF'], lit: 'gloss', sp: 0.6, bu: 0.12, map: 'free', n: 1 },
  rubber: { g: 'made', th: 'ยาง', t: ['cast'], c: ['#222427', '#3D4044', '#15171A'], lit: 'matte', sp: 0.7, bu: 0.4, map: 'free', n: 2 },
  leather: { g: 'made', th: 'แผ่นหนัง', t: ['leather'], c: ['#4F2A17', '#A9683E', '#2F180D'], lit: 'satin', sp: 0.7, bu: 0.8, map: 'free', n: 1.6 },
  cotton: { g: 'made', th: 'ผ้า', t: ['cotton'], c: ['#8F9BA8', '#DDE3E8', '#6E7985'], lit: 'cloth', sp: 0, bu: 0.8, rm: 0.25, map: 'free', n: 2.2 },
  paper: { g: 'made', th: 'กระดาษ', t: ['paper'], c: ['#D9D3C4', '#FBF8F0', '#C9C2B2'], lit: 'matte', sp: 0, bu: 0.35, map: 'free', n: 1.4 },
  grass: { g: 'made', th: 'หญ้า', t: ['grass'], c: ['#1D4315', '#92C24A', '#C9C46C'], lit: 'cloth', sp: 0, bu: 0.8, map: 'free', n: 1.2 }
};
/* the plain colour a part keeps in its data beside the material (the same as SO_MAT of solidops.js): what an app without surfaces draws.
   With it the material has its own colours; any other colour dyes it */
const SM_OWN = { stainless: '#CDD3DA', alu: '#D5DADF', rust: '#A85F3A', iron: '#5B616A', steel: '#9AA3AE', copper: '#C77B52', brass: '#CFA84C', gold: '#D9B13F', teak: '#B5803F', pine: '#E5C48C', walnut: '#75523A', ply: '#DDBE8F', bamboo: '#D6BC74', oak: '#CDA46B', concrete: '#B3B5B4', plaster: '#EDE8DF', brick: '#B9654A', marble: '#ECEBE8', stone: '#A5A39C', tile: '#E4EAEE', acrylicp: '#D3EAF3', glass: '#CFE7EE', plastic: '#DDE3EA', rubber: '#4A4C50', leather: '#8A5A3B', cotton: '#EFE9DD', paper: '#EFE3CC', clay: '#C98B66', grass: '#7FB569' };
const smCol = (m, c) => { c = String(c || '').toUpperCase(); return c && c === SM_OWN[String(m).split('/')[0]] ? '' : c; };
/* ---------- finishes ---------- cov: covers what is under it (its own tile, the chosen colour); the others change how the material shines.
   e: [how much more of the second colour at an edge, how much more in the light, how sharp, from where], band: how wide the edge is, as a part
   of the size of the figure; two: what the second colour is (base: the material under it, paper, deep: more of the same pigment) */
const SM_FIN = {
  gloss: { th: 'ผิวเงา', lit: 'gloss', sp: 0.75, me: 'mirror' }, satin: { th: 'กึ่งเงา', lit: 'satin', sp: 0.7, me: 'metal' }, matte: { th: 'ผิวด้าน', lit: 'matte', sp: 0.15, me: 'dull' },
  spray: { th: 'พ่นสี', cov: 'mist', lit: 'satin', sp: 0.62, bu: 0.34, lo: 0.9, hi: 1.05, two: 'base', e: [3.4, 0, 5, 0.98], band: 0.05, n: 2.2 },
  acrylic: { th: 'สีอะคริลิก', cov: 'bristle', lit: 'satin', sp: 0.5, bu: 0.5, lo: 0.8, hi: 1.1, two: 'base', e: [0, 0, 0.6, 0], n: 1.3, map: 'grain' },
  pencil: { th: 'สีไม้', cov: 'crayon', lit: 'soft', sp: 0, bu: 0, lo: 0.72, hi: 1.1, two: 'paper', e: [-0.25, 2.6, 2.5, 0.76], band: 0.03, n: 1, fit: 2.4 },
  watercolour: { th: 'สีน้ำ', cov: 'wash', lit: 'soft', sp: 0, bu: 0, lo: 0.98, hi: 1.02, wash: 1, two: 'deep', e: [0.62, -2.6, 0.8, -0.62], band: 0.02, n: 1, fit: 1.2 },
  stain: { th: 'ย้อมไม้', lit: 'satin', sp: 0.35, stain: 1 },
  metallic: { th: 'สีเมทัลลิก', cov: 'flake', lit: 'gloss', sp: 0.8, mt: 0.62, bu: 0.5, lo: 0.52, hi: 1.34, two: 'deep', e: [0, 0, 1, 0], n: 3 }
};
const smHas = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
/* does this finish go on this material */
const smFits = (m, f) => smHas(SMAT, m) && smHas(SM_FIN, f) && (f === 'stain' ? SMAT[m].g === 'wood' : SMAT[m].see ? !SM_FIN[f].cov || f === 'spray' : m === 'grass' ? false : true);
/* what others sent: a known material, a finish that goes on it, else nothing ('': as a textbook) */
function smClean(m) { if (typeof m !== 'string' || m.length > 40) return ''; const [a, b, x] = m.split('/'); if (x != null || !smHas(SMAT, a)) return ''; if (b != null && smFits(a, b)) return a + '/' + b; return a === 'plain' ? '' : a; }
const smName = (m) => { const [a, b] = smClean(m).split('/'); return !a ? '' : a === 'plain' ? SM_FIN[b].th : SMAT[a].th + (b ? ' ' + SM_FIN[b].th : ''); };

/* ---------- colours as people who make things ask for them ---------- [id, colour, name]; the names are plain words, of no maker */
const SM_SET = {
  spray: { th: 'สีพ่น', m: 'plain/spray', L: [['red', '#C5221F', 'แดงสด'], ['orange', '#E8641B', 'ส้ม'], ['yellow', '#F2B90F', 'เหลือง'], ['green', '#1F7A3E', 'เขียว'], ['sky', '#4C9FD0', 'ฟ้า'], ['blue', '#1D4E9E', 'น้ำเงิน'], ['cream', '#EFE3C2', 'ครีม'], ['white', '#F4F4F0', 'ขาว'], ['silver', '#AEB4B9', 'เทาเงิน'], ['black', '#1F2124', 'ดำ']] },
  acrylic: { th: 'สีอะคริลิก', m: 'plain/acrylic', L: [['lemon', '#F7DB2C', 'เหลืองมะนาว'], ['ochre', '#C88A2B', 'เหลืองดิน'], ['vermilion', '#DB3B22', 'แดงชาด'], ['crimson', '#9E1B34', 'แดงเลือดนก'], ['ultramarine', '#263C96', 'น้ำเงินเข้ม'], ['cerulean', '#2F86B8', 'ฟ้าคราม'], ['viridian', '#1C6B57', 'เขียวหัวเป็ด'], ['sap', '#5C7A28', 'เขียวใบไม้'], ['sienna', '#8C4526', 'น้ำตาลแดง'], ['umber', '#54392A', 'น้ำตาลเข้ม'], ['titan', '#F6F4EC', 'ขาว'], ['mars', '#26262A', 'ดำ']] },
  pencil: { th: 'สีไม้', m: 'plain/pencil', L: [['yellow', '#EDBE1C', 'เหลือง'], ['orange', '#E07A2A', 'ส้ม'], ['red', '#CB3A3A', 'แดง'], ['pink', '#DE7A9B', 'ชมพู'], ['violet', '#7A559F', 'ม่วง'], ['blue', '#2F5DA8', 'น้ำเงิน'], ['sky', '#5AA3CE', 'ฟ้า'], ['green', '#3B8A4C', 'เขียว'], ['lime', '#93AF3B', 'เขียวอ่อน'], ['brown', '#8A5A38', 'น้ำตาล'], ['skin', '#E2AE86', 'สีเนื้อ'], ['black', '#3A3A3E', 'ดำ']] },
  water: { th: 'สีน้ำ', m: 'plain/watercolour', L: [['yellow', '#E9B82A', 'เหลือง'], ['orange', '#E0762E', 'ส้ม'], ['red', '#CF3B34', 'แดง'], ['rose', '#D05A86', 'ชมพู'], ['violet', '#6F559E', 'ม่วง'], ['blue', '#2C5AA0', 'น้ำเงิน'], ['sky', '#2F8FC0', 'ฟ้า'], ['green', '#3A8557', 'เขียว'], ['olive', '#87963C', 'เขียวอ่อน'], ['brown', '#85553A', 'น้ำตาล'], ['grey', '#5B6470', 'เทา']] },
  stain: { th: 'สีย้อมไม้', m: 'pine/stain', L: [['clear', '#DDB377', 'ใสเห็นลายไม้'], ['honey', '#C98B3F', 'น้ำผึ้ง'], ['teak', '#A9713A', 'สีสัก'], ['cherry', '#8E4527', 'แดงเชอร์รี'], ['walnut', '#6A4329', 'วอลนัต'], ['ebony', '#38291F', 'โอ๊กดำ'], ['grey', '#8F877B', 'เทาไม้เก่า'], ['white', '#E2D9C8', 'ขาวเห็นลายไม้']] },
  house: { th: 'สีทาบ้าน', m: 'plaster/matte', L: [['white', '#F3F1EA', 'ขาวนวล'], ['cream', '#EFE4C8', 'ครีม'], ['sand', '#D9C6A3', 'ทราย'], ['terracotta', '#C47B57', 'สีอิฐ'], ['sage', '#A8B79A', 'เขียวหม่น'], ['mint', '#BFDCCB', 'เขียวมินต์'], ['sky', '#B7D0DE', 'ฟ้าอ่อน'], ['navy', '#33475F', 'กรมท่า'], ['grey', '#A9ABAA', 'เทา'], ['char', '#4A4D50', 'เทาเข้ม']] },
  car: { th: 'สีเมทัลลิก', m: 'plain/metallic', L: [['silver', '#A9AFB5', 'สีเงิน'], ['graphite', '#4C5259', 'เทาดำ'], ['red', '#8F1420', 'แดง'], ['blue', '#1C4377', 'น้ำเงิน'], ['green', '#1F5442', 'เขียว'], ['bronze', '#7D5B3C', 'บรอนซ์'], ['gold', '#B2904E', 'สีทอง'], ['pearl', '#D9DBDD', 'ขาวมุก']] }
};

/* ---------- a look ready to draw with ---------- */
const smRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), smHex = (c) => '#' + c.map((v) => ('0' + Math.round(255 * smCl(v, 0, 1)).toString(16)).slice(-2)).join('').toUpperCase(), smLum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
const smBlend = (a, b, t) => a.map((v, i) => smMix(v, b[i], t));
/* the three colours of a material dyed with another one: as far from the middle as its own are */
function smDye(L, c, k) { const m = smBlend(L[0], L[1], 0.62), lm = smLum(m); return L.map((x) => { const r = smLum(x) / (lm || 1); return r <= 1 ? c.map((v) => v * smMix(1, r, k)) : c.map((v) => v + (1 - v) * smCl((r - 1) * 0.75 * k, 0, 0.6)); }); }
const SM_LK = new Map();
function smLook(m, c) {
  m = smClean(m); if (!m) return null; c = /^#[0-9a-f]{6}$/i.test(c || '') ? smCol(m, c) : ''; const key = m + c; let L = SM_LK.get(key); if (L) return L; const [a, b] = m.split('/'), M = SMAT[a], F = b ? SM_FIN[b] : null, C = M.c.map(smRgb), rgb = c ? smRgb(c) : null, cov = F && F.cov;
  const own = rgb ? (a === 'brick' || a === 'tile' ? smDye(C, rgb, 0.9).slice(0, 2).concat([C[2]]) : smDye(C, rgb, F && F.stain ? 0.8 : 1)) : C, mid = smBlend(own[0], own[1], 0.62);
  L = { key, m, a, b: b || '', tile: cov ? [cov, cov, cov] : [0, 1, 2].map((i) => M.t[i] || M.t[0]), lit: SM_LIT.indexOf(F ? (M.me && !cov ? F.me || F.lit : F.lit) : M.lit), me: cov ? F.mt || 0 : M.me || 0, sp: F ? F.sp * (M.me && !cov ? 0.3 : 1) : M.sp || 0, bu: cov ? F.bu : (M.bu || 0) * (b === 'gloss' ? 0.45 : 1), rm: M.rm && !cov ? M.rm : 0, see: M.see ? (cov ? 0 : b === 'matte' ? 0.62 : M.see) : 0, e: [0, 0, 1, 0], band: 0, map: cov ? F.map || 'free' : M.map, n: cov ? F.n : M.n, fit: cov ? F.fit || 0 : 0, ply: cov ? 0 : M.ply || 0, c: own, mid };
  if (cov) { const base = rgb || (a === 'plain' ? smRgb('#D8E7FA') : mid), un = a === 'plain' ? smRgb(b === 'pencil' || b === 'watercolour' ? '#FBF8F0' : '#E7E3D8') : smBlend(C[0], C[1], 0.62), dk = (k) => base.map((v) => v * k), up = (k) => base.map((v) => smCl(v * k + (k > 1 ? (k - 1) * 0.35 : 0), 0, 1)); L.c = [dk(F.lo), up(F.hi), F.two === 'base' ? smBlend(un, base, b === 'spray' ? 0.45 : 0) : F.two === 'paper' ? smBlend(smRgb('#FBF8F0'), base, 0.2) : dk(0.6)];
    if (F.wash) { const pa = smRgb('#FCFAF4'); L.c = [smBlend(pa, base, 0.86), smBlend(pa, base, 0.36), smBlend(pa, dk(0.72), 0.95)]; } L.e = F.e; L.band = F.band || 0; L.mid = smBlend(L.c[0], L.c[1], 0.6); }
  /* the reader is near: across a flat face the light changes a little, so that metal and varnish are not one flat colour */
  { const k = L.me > 0.5 ? 1 : L.lit === SM_LIT.indexOf('gloss') ? 0.8 : 0.36; L.near = [0.85 * k, 0.7 * k]; }
  if (SM_LK.size > 200) SM_LK.clear(); SM_LK.set(key, L); return L;
}
/* the line round a part: dark on light things, light on dark ones, so that it is seen on both */
const smInk = (L) => { const l = smLum(L.mid); return smHex(l < 0.27 ? smBlend(L.mid, [1, 1, 1], 0.42) : L.mid.map((v) => v * (0.3 + 0.12 * l))); };

/* ---------- real size ---------- how many centimetres is one unit; what model scale the figure (size: its largest measure, in units) is taken for */
const SM_CM = { cm: 1, m: 100, mm: 0.1, 'นิ้ว': 2.54, 'หน่วย': 1 }, SM_SC = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
function smRatio(L, size, unit) { const D = SM_T[L.tile[0]], s = Math.max(1e-6, size) * (SM_CM[unit] || 1); if (L.fit) return D.u * L.fit / s; return SM_SC.find((r) => D.u / r * L.n <= s * 1.001) || SM_SC[SM_SC.length - 1]; }

/* ---------- where the tile lies on a part ----------
   a, b, c: the part's own three directions in the order the material wants them. Every point gets its place along them (vU, in units)
   and how much each of the three broad sides counts (vW); the tile on the side facing c is read at (a, b), facing b at (a, c), facing a
   at (b, c). Flat faces use one side, turned to lie in the face; a barrel is rolled out; the rest is blended by the way it faces */
function smAxes(B, L) {
  const V = B.M.V, q = B.q, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of V) for (let i = 0; i < 3; i++) { if (p[i] < lo[i]) lo[i] = p[i]; if (p[i] > hi[i]) hi[i] = p[i]; } const s = [0, 1, 2].map((i) => hi[i] - lo[i]), mid = [0, 1, 2].map((i) => (hi[i] + lo[i]) / 2), round = ['cyl', 'cone', 'tube'].includes(q.k) ? 1 : q.k === 'sph' ? 2 : 0;
  let o = [1, 0, 2]; if (L.map === 'grain' || (L.map === 'turn' && !round)) { const w = [s[0], s[1] * 1.001, s[2] * (round ? 1.1 : 0.999)]; o = [0, 1, 2].sort((x, y) => w[y] - w[x]); if (round && o[0] === 2) o = [2, 1, 0]; }
  const arc = round === 1 && (SM_T[L.tile[0]].mu || L.map === 'turn') ? 1 : round === 2 && (SM_T[L.tile[0]].mu || L.map === 'turn') ? 1 : round === 1 && L.map === 'grain' && o[0] === 2 ? 2 : 0; return { o, s: o.map((i) => s[i]), mid, arc, sz: s[2] };
}
/* a flat piece: n its direction in the part's own axes: the side it is nearest to, then two directions in it */
function smFace(n, X, L) {
  const [a, b, c] = X.o, N = [n[a], n[b], n[c]], g = N.map(Math.abs), i = g[2] >= g[1] - 1e-6 && g[2] >= g[0] - 1e-6 ? 0 : g[1] >= g[0] - 1e-6 ? 1 : 2, lead = L.map === 'up' ? (i === 0 ? 0 : 2) : i === 2 ? 1 : 0, e = [0, 0, 0]; e[lead] = 1; const dt = N[lead], u = [0, 1, 2].map((j) => e[j] - dt * N[j]), l = Math.hypot(...u) || 1; for (let j = 0; j < 3; j++) u[j] /= l;
  const v = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]], P2 = i === 0 ? [0, 1] : i === 1 ? [0, 2] : [1, 2], other = P2[0] === lead ? P2[1] : P2[0], sg = v[other] < 0 ? -1 : 1; return { i, lead, other, u, v: v.map((x) => x * sg) };
}
const smOn = (U, p) => { const h = [0, 0, 0]; h[U.lead] = p[0] * U.u[0] + p[1] * U.u[1] + p[2] * U.u[2]; h[U.other] = p[0] * U.v[0] + p[1] * U.v[1] + p[2] * U.v[2]; return h; };
/* A: nine numbers to a point as slTris gives them (place, direction, colour); out: thirteen (place, direction, vU, vW and how it is rolled: -1 flat, 0 blended, 1 2 round) */
function smVerts(B, A, L, ratio, unit) {
  const X = smAxes(B, L), M = B.M, n = A.length / 9, O = new Float32Array(n * 13), D = SM_T[L.tile[0]], cm = SM_CM[unit] || 1, V = M.V, [a, b, c] = X.o, w = [0, 0, 0], q = B.q, mu = D.mu ? D.mu / ratio / cm : 0;
  M.T.forEach((t, k) => {
    const f = M.faces[M.F[k]], fl = f.flat ? f.n : null; const U = fl ? smFace(fl, X, L) : null; let th0 = null;
    for (let j = 0; j < 3; j++) {
      const x = (k * 3 + j) * 9, y = (k * 3 + j) * 13, p0 = V[t[j]], p = [p0[0] - X.mid[0], p0[1] - X.mid[1], p0[2] - X.mid[2]], pc = [p[a], p[b], p[c]]; for (let i = 0; i < 6; i++) O[y + i] = A[x + i]; let roll = fl ? -1 : 0;
      if (U) { const h = smOn(U, pc); pc[0] = h[0]; pc[1] = h[1]; pc[2] = h[2]; w[0] = w[1] = w[2] = 0; w[U.i] = 1; }
      else { const N = B.ldir([A[x + 3], A[x + 4], A[x + 5]]);
        if (X.arc) { const R = q.k === 'sph' ? q.r : q.k === 'cone' ? Math.max(q.r, q.r2 || 0) * 0.8 : Math.hypot(p0[0], p0[1]), tip = Math.hypot(p0[0], p0[1]) < 1e-9; let th = tip ? null : Math.atan2(p0[1], p0[0]); if (th0 == null) { const m = t.map((e) => V[e]).filter((e) => Math.hypot(e[0], e[1]) > 1e-9); th0 = Math.atan2(m.reduce((e, z) => e + z[1], 0), m.reduce((e, z) => e + z[0], 0)); } th = tip ? th0 : th0 + Math.atan2(Math.sin(th - th0), Math.cos(th - th0)); let C = 6.28318531 * R; if (mu) C = Math.max(3, Math.round(C / mu)) * mu; const s = mu ? th / 6.28318531 * C : Math.abs(Math.atan2(Math.sin(th), Math.cos(th))) * R, z = q.k === 'sph' ? Math.asin(smCl(p0[2] / q.r, -1, 1)) * q.r : p[2]; roll = X.arc; if (roll === 1) { pc[0] = s; pc[1] = 0; pc[2] = z; w[0] = w[2] = 0; w[1] = 1; } else { pc[0] = z; pc[1] = s; pc[2] = 0; w[1] = w[2] = 0; w[0] = 1; } }
        else { w[0] = Math.pow(Math.abs(N[c]), 5); w[1] = Math.pow(Math.abs(N[b]), 5); w[2] = Math.pow(Math.abs(N[a]), 5); const e = w[0] + w[1] + w[2] || 1; w[0] /= e; w[1] /= e; w[2] /= e; } }
      O[y + 6] = pc[0]; O[y + 7] = pc[1]; O[y + 8] = pc[2]; O[y + 9] = w[0]; O[y + 10] = w[1]; O[y + 11] = w[2]; O[y + 12] = roll;
    }
  });
  return O;
}
/* a part without a material beside others that have one, where everything is drawn point by point: its plain colour (0..255) */
const smFlat = (c) => { const k = c.map((x) => x / 255); return { key: '', a: '', b: '', tile: ['mist', 'mist', 'mist'], lit: 0, me: 0, sp: 0, bu: 0, rm: 0, see: 0, e: [0, 0, 0, 0], band: 0, map: 'free', n: 1, fit: 0, ply: 0, c: [k, k, k], mid: k, near: [0, 0], flat: 1 }; };
/* where a part is cut: what it is made of inside. A covering colour lies on the outside only; under a plain colour there is nothing to see */
function smInner(L) { const I = !SM_FIN[L.b] || !SM_FIN[L.b].cov ? L : L.a === 'plain' ? null : smLook(L.a, ''); if (!I) return null; const w = [1, 1, 1], k = 0.2; return Object.assign({}, I, { c: I.c.map((x) => smBlend(x, w, k)), mid: smBlend(I.mid, w, k), of: I.key }); } /* freshly cut: a little lighter, so that the cut face stands out */
/* the cut face, T: its corners in the world, three to a piece, n its direction there, lit: the direction the light takes it for: thirteen numbers to a point as smVerts */
function smCut(B, L, T, n, lit) {
  const X = smAxes(B, L), U = smFace(B.ldir(n), X, L), O = new Float32Array(T.length * 13); T.forEach((p, k) => { const y = k * 13, q = B.loc(p), c = smOn(U, X.o.map((i) => q[i] - X.mid[i])); for (let i = 0; i < 3; i++) { O[y + i] = p[i]; O[y + 3 + i] = (lit || n)[i]; O[y + 6 + i] = c[i]; } O[y + 9 + U.i] = 1; O[y + 12] = -1; }); return O;
}
/* for the three sides: tile = place x (su, sv) + (ou, ov); the half sizes for the edge; the three directions in the world */
function smPlace(B, L, ratio, unit) {
  const X = smAxes(B, L), cm = SM_CM[unit] || 1, id = String(B.q.id || ''); let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) & 65535; const T = L.tile.map((t, i) => { const D = SM_T[t], su = ratio * cm / D.u; let sv = ratio * cm / D.v; const [p, q] = [[0, 1], [0, 2], [1, 2]][i];
    if (D.mu) { const hz = X.s[2]; let ov = 0, vv = sv; if (i > 0) { const n = hz * cm * ratio / D.mv, r = Math.max(1, Math.round(n)); if (n > 0.6 && n < 24.5 && X.arc !== 1) vv *= r / n; ov = 0.5 * hz * vv; } return [su, vv, X.arc ? 0 : 0.5 * X.s[p] * su + (i === 2 ? D.mu / D.u / 2 : 0), ov]; }
    if (L.ply && i > 0) { const th = X.s[2], n = smCl(2 * Math.round((th * cm * ratio / L.ply - 1) / 2) + 1, 3, 25); return [su, n / 2 / th, smH(h, i, 7), 0.25 * n % 1 + 0.25 + (n % 4 === 1 ? 0.5 : 0)]; }
    return [su, sv, D.mir ? 0.5 : smH(h, i, 5), D.mir ? 0.12 : L.map === 'grain' ? 0.5 + 0.22 * (smH(h, i, 6) - 0.5) : smH(h, i, 6)]; });
  const ax = X.o.map((i) => { const e = [0, 0, 0]; e[i] = 1; return B.dir(e); }), H = X.s.map((s) => s / 2); if (X.arc) H[X.arc === 1 ? 0 : 1] = 1e6; if (B.q.k === 'sph') H[0] = H[1] = H[2] = 1e6; return { T, ax, H, thin: Math.min(...H) };
}

/* ---------- WebGL ---------- the same picture as SL_V SL_F of solid.js with the tile and the light laid over it */
const SM_V = `attribute vec3 aP,aN,aU;attribute vec4 aW;uniform vec4 uX,uY,uZ;varying vec3 vP,vN,vU;varying vec4 vW;varying vec2 vS;void main(){vP=aP;vN=aN;vU=aU;vW=aW;vec4 p=vec4(aP,1.);vec4 g=vec4(dot(uX,p),dot(uY,p),dot(uZ,p),1.);vS=g.xy;gl_Position=g;}`;
const SM_F = `varying vec3 vP,vN,vU;varying vec4 vW;varying vec2 vS;uniform sampler2D u0,u1,u2,uM;uniform vec4 uK,uT[3],uE,uF;uniform vec3 uR,uB,uD,uAx[3],uC[3],uH,uQ;uniform vec2 uS,uL;
void main(){if(dot(uK.xyz,vP)>uK.w)discard;vec3 n=normalize(vN);if(dot(n,uD)<0.)n=-n;
vec4 a=texture2D(u0,vU.xy*uT[0].xy+uT[0].zw),b=texture2D(u1,vU.xz*uT[1].xy+uT[1].zw),c=texture2D(u2,vU.yz*uT[2].xy+uT[2].zw);vec4 t=a*vW.x+b*vW.y+c*vW.z;
vec3 A=uAx[0],B=uAx[1];if(vW.w>1.5)B=normalize(cross(A,n)+1e-5);else if(vW.w>.5)A=normalize(cross(uAx[2],n)+1e-5);
vec2 p=(a.gb-.498)*vW.x,q=(b.gb-.498)*vW.y,r=(c.gb-.498)*vW.z;vec3 m=normalize(n-uF.z*2.*(A*(p.x+q.x)+B*(p.y+r.x)+uAx[2]*(q.y+r.y)));
vec2 s=vec2(dot(m,uR),dot(m,uB));if(vW.w<-.5)s+=vS*uS*max(0.,dot(m,uD));float l=length(s);if(l>.98)s*=.98/l;vec4 g=texture2D(uM,uL+vec2(.25,.5)*(.5+s*.484));g.rgb*=1.4;
vec3 d=uH-abs(vU);float e=dot(vW.xyz,vec3(min(d.x,d.y),min(d.x,d.z),min(d.y,d.z)));e=1.-smoothstep(0.,uQ.x,e);
float k=clamp((t.a-uE.w)*uE.z+uE.x*e+uE.y*(g.r-.7)+uQ.y,0.,1.);vec3 o=mix(mix(uC[0],uC[1],t.r),uC[2],k);
o=o*(mix(g.r,g.g,uF.x)+uF.w*g.a)+uF.y*g.b;float al=uQ.z<1.?clamp(uQ.z+.7*g.a+uF.y*g.b*.8,0.,1.):1.;gl_FragColor=vec4(min(o,1.)*al,al);}`;
/* the program; pre: 'precision highp float;\n' as the caller found it. Throws when it does not compile */
function smStart(gl, pre) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, SM_V], [gl.FRAGMENT_SHADER, pre + SM_F]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); gl.deleteShader(h); } ['aP', 'aN', 'aU', 'aW'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
  const G = { p, u: {}, tx: new Map(), bytes: 0, an: gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic') }; for (const n of ['uX', 'uY', 'uZ', 'uK', 'uT', 'uE', 'uF', 'uR', 'uB', 'uD', 'uAx', 'uC', 'uH', 'uQ', 'uS', 'uL', 'u0', 'u1', 'u2', 'uM']) G.u[n] = gl.getUniformLocation(p, n);
  const T = smLit(); G.lit = smTex(gl, T, 0); G.one = smTex(gl, { w: 1, h: 1, d: new Uint8Array([158, 127, 127, 0]) }, 0); return G;
}
function smTex(gl, T, rep, an) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, T.w, T.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, T.d); const w = rep === 2 ? gl.MIRRORED_REPEAT : rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, rep ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (rep) { gl.generateMipmap(gl.TEXTURE_2D); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); } return t;
}
const SM_ROOM = 11.5e6;
/* are the tiles of these looks there? What is missing is asked for (smWork makes it, one frame after another) and at most one is sent to
   the chip in a call. Until then a part is drawn in its plain colours. Together they stay under 11.5 MB: a figure with more kinds gets
   the later ones at half size, and what no look here needs goes first */
function smReady(gl, G, looks) {
  const need = new Set(); for (const L of looks) for (const t of L.tile) need.add(t); const full = [...need].reduce((a, t) => a + SM_T[t].w * SM_T[t].h * 5.34, 0) <= SM_ROOM; let up = 0, ok = true;
  for (const t of need) { const x = G.tx.get(t); if (x) { G.tx.delete(t); G.tx.set(t, x); continue; } const k = t + (full ? '' : '~'), T = smWant(k); if (!T || up) { ok = false; continue; } const b = T.d.length * 1.334; for (const [i, y] of [...G.tx]) { if (G.bytes + b <= SM_ROOM) break; if (need.has(i)) continue; gl.deleteTexture(y.t); G.tx.delete(i); G.bytes -= y.b; } G.tx.set(t, { t: smTex(gl, T, SM_T[t].mir ? 2 : 1, G.an), b }); G.bytes += b; up++; }
  return ok;
}
/* no box shows a surface any more, or the chip is given back */
function smFree(gl, G) { if (!G) return; for (const x of G.tx.values()) gl.deleteTexture(x.t); G.tx.clear(); G.bytes = 0; }
/* one figure: X Y Z the rows that put a point on the picture (as in slSend), K the half that is kept */
function smView(gl, G, X, Y, Z, K, v) { const u = G.u; gl.useProgram(G.p); gl.uniform4fv(u.uX, X); gl.uniform4fv(u.uY, Y); gl.uniform4fv(u.uZ, Z); gl.uniform4fv(u.uK, K); gl.uniform3fv(u.uR, v.R); gl.uniform3fv(u.uB, v.U); gl.uniform3fv(u.uD, v.d); ['u0', 'u1', 'u2', 'uM'].forEach((n, i) => gl.uniform1i(u[n], i)); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, G.lit); gl.activeTexture(gl.TEXTURE0); }
function smAttr(gl, on) { let o = 0; [3, 3, 3, 4].forEach((n, i) => { if (on === false) { if (i > 2) gl.disableVertexAttribArray(i); return; } gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 52, o); o += n * 4; }); }
/* one part: its look, where the tile lies (smPlace), size: the largest measure of the figure; then the caller draws its triangles */
function smPart(gl, G, L, P, size, al) {
  const u = G.u, ready = L.tile.every((t) => G.tx.has(t)); for (let i = 0; i < 3; i++) { const x = G.tx.get(L.tile[i]); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x && ready ? x.t : G.one); } gl.uniform4fv(u.uT, [].concat(...P.T)); gl.uniform3fv(u.uAx, [].concat(...P.ax)); gl.uniform3fv(u.uC, [].concat(...L.c)); gl.uniform3fv(u.uH, P.H); gl.uniform4fv(u.uE, ready ? L.e : [0, 0, 0, 0]); gl.uniform4f(u.uF, L.me, L.sp, L.bu, L.rm); gl.uniform2fv(u.uS, L.near); gl.uniform3f(u.uQ, smBand(L, P, size), 0, al != null && al < 1 ? al : L.see || 1); const a = smLitAt(L.lit); gl.uniform2f(u.uL, a[0] / (SM_LN * 4), a[1] / (SM_LN * 2)); return ready;
}

/* ---------- the same by plain arithmetic ---------- one point: n the direction (world), U W as in smVerts, sx sy its place on the picture (-1..1) */
const smT4 = [0, 0, 0, 0], smG4 = [0, 0, 0, 0], smO4 = [0, 0, 0, 0];
function smRead(T, u, v, mir, o, w) { const W = T.w, H = T.h, f = (x, n) => { if (mir) { x = x - 2 * Math.floor(x / 2); if (x > 1) x = 2 - x; return smCl(x * n - 0.5, 0, n - 1.001); } return (x - Math.floor(x)) * n - 0.5; }, x = f(u, W), y = f(v, H), i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, a = (i + W) % W, b = (i + 1) % W, c = ((j + H) % H) * W, d = ((j + 1) % H) * W, D = T.d; for (let k = 0; k < 4; k++) o[k] += w * ((D[(c + a) * 4 + k] * (1 - p) + D[(c + b) * 4 + k] * p) * (1 - q) + (D[(d + a) * 4 + k] * (1 - p) + D[(d + b) * 4 + k] * p) * q) / 255; }
const smBand = (L, P, size) => Math.max(1e-6, Math.min(L.band * size, 0.4 * P.thin));
function smShade(L, P, T, v, size, n, U, W, sx, sy, al) {
  const X = P.ax, nx = n[0], ny = n[1], nz = n[2]; let A = X[0], B = X[1]; const cr = (a, f) => { const x = a[1] * nz - a[2] * ny, y = a[2] * nx - a[0] * nz, z = a[0] * ny - a[1] * nx, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }; if (W[3] > 1.5) B = cr(A); else if (W[3] > 0.5) A = cr(X[2]);
  smT4[0] = smT4[1] = smT4[2] = smT4[3] = 0; const sl = [0, 0, 0]; let r = 0, m = 0; if (T) for (let i = 0; i < 3; i++) { if (W[i] < 0.004) continue; const q = P.T[i], a = U[i === 2 ? 1 : 0], b = U[i === 0 ? 1 : 2]; smT4[0] = smT4[1] = smT4[2] = smT4[3] = 0; smRead(T[i], a * q[0] + q[2], b * q[1] + q[3], SM_T[L.tile[i]].mir, smT4, W[i]); r += smT4[0]; m += smT4[3]; sl[i === 2 ? 1 : 0] += smT4[1] - 0.498 * W[i]; sl[i === 0 ? 1 : 2] += smT4[2] - 0.498 * W[i]; } else r = 0.62;
  const k = 2 * L.bu; let x = nx - k * (A[0] * sl[0] + B[0] * sl[1] + X[2][0] * sl[2]), y = ny - k * (A[1] * sl[0] + B[1] * sl[1] + X[2][1] * sl[2]), z = nz - k * (A[2] * sl[0] + B[2] * sl[1] + X[2][2] * sl[2]); const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
  const g = smLitN(L.lit, x * v.R[0] + y * v.R[1] + z * v.R[2], x * v.U[0] + y * v.U[1] + z * v.U[2], W[3] < -0.5 ? sx * L.near[0] : 0, W[3] < -0.5 ? sy * L.near[1] : 0, smG4), H = P.H, d0 = H[0] - Math.abs(U[0]), d1 = H[1] - Math.abs(U[1]), d2 = H[2] - Math.abs(U[2]), e = L.band ? 1 - smSt(0, smBand(L, P, size), W[0] * Math.min(d0, d1) + W[1] * Math.min(d0, d2) + W[2] * Math.min(d1, d2)) : 0, E = L.e, f = T ? smCl((m - E[3]) * E[2] + E[0] * e + E[1] * (g[0] - 0.7), 0, 1) : 0;
  const lit = smMix(g[0], g[1], L.me) + L.rm * g[3]; for (let i = 0; i < 3; i++) { const a = smMix(L.c[0][i], L.c[1][i], r); smO4[i] = Math.min(1, smMix(a, L.c[2][i], f) * lit + L.sp * g[2]); } const s = al != null && al < 1 ? al : L.see || 1; smO4[3] = s < 1 ? smCl(s + 0.7 * g[3] + L.sp * g[2] * 0.8, 0, 1) : 1; return smO4;
}
/* the colour of a piece of a surface as a whole: for the still picture */
function smTone(L, n, v, sx, sy, q) { const g = smLitN(L.lit, n[0] * v.R[0] + n[1] * v.R[1] + n[2] * v.R[2], n[0] * v.U[0] + n[1] * v.U[1] + n[2] * v.U[2], (sx || 0) * L.near[0], (sy || 0) * L.near[1], [0, 0, 0, 0]), r = (x) => (q ? Math.round(x * q) / q : x), lit = r(smMix(g[0], g[1], L.me) + L.rm * g[3]), hot = r(L.sp * g[2]); return L.mid.map((c) => smCl(c * lit + hot, 0, 1)); }

/* a tile at half its size, l times: where it is seen small it would flicker */
function smSmall(T, l) { while (l-- > 0 && T.w > 2 && T.h > 2) { if (!T.half) { const w = T.w / 2, h = T.h / 2, d = new Uint8Array(w * h * 4), D = T.d, W = T.w * 4; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) { const i = y * 2 * W + x * 8 + c; d[(y * w + x) * 4 + c] = (D[i] + D[i + 4] + D[i + W] + D[i + W + 4] + 2) >> 2; } T.half = { w, h, d }; } T = T.half; } return T; }
/* A whole figure without WebGL: triangles into w by h points with their depth. parts: [{ L, P, T, A (smVerts), al }]; to(p): [x, y, depth]
   on that grid (v.k points to a unit), keep(p): is this point on the kept half. Gives RGBA bytes, not multiplied by alpha */
function smRaster(parts, w, h, to, v, size, keep) {
  const D = new Float32Array(w * h).fill(-1e9), C = new Uint8ClampedArray(w * h * 4), thin = parts.filter((p) => (p.al && p.al < 1) || p.L.see), solid = parts.filter((p) => !thin.includes(p)), n = [0, 0, 0], U = [0, 0, 0], W = [0, 0, 0, 0];
  const put = (q, back) => { const A = q.A, TT = q.T && q.T.map((t, i) => (t ? smSmall(t, Math.max(0, Math.round(Math.log2(Math.max(q.P.T[i][0] * t.w, q.P.T[i][1] * t.h) / v.k)))) : t)); for (let k = 0; k < A.length; k += 39) { const p = [0, 13, 26].map((e) => to([A[k + e], A[k + e + 1], A[k + e + 2]])), ar = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]); if (Math.abs(ar) < 1e-6 || (ar > 0) !== !!back) continue; const x0 = Math.max(0, Math.ceil(Math.min(p[0][0], p[1][0], p[2][0]) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(p[0][0], p[1][0], p[2][0]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(p[0][1], p[1][1], p[2][1]) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(p[0][1], p[1][1], p[2][1]) - 0.5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, b1 = ((px - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (py - p[0][1])) / ar, b2 = ((p[1][0] - p[0][0]) * (py - p[0][1]) - (px - p[0][0]) * (p[1][1] - p[0][1])) / ar, b0 = 1 - b1 - b2; if (b0 < -1e-4 || b1 < -1e-4 || b2 < -1e-4) continue; const z = p[0][2] * b0 + p[1][2] * b1 + p[2][2] * b2, i = y * w + x; if (z <= D[i]) continue; const at = (o) => A[k + o] * b0 + A[k + 13 + o] * b1 + A[k + 26 + o] * b2; if (keep && !keep([at(0), at(1), at(2)])) continue;
      for (let j = 0; j < 3; j++) { n[j] = at(3 + j); U[j] = at(6 + j); W[j] = at(9 + j); } W[3] = A[k + 12]; const l = Math.hypot(n[0], n[1], n[2]) * (n[0] * v.d[0] + n[1] * v.d[1] + n[2] * v.d[2] < 0 ? -1 : 1) || 1; n[0] /= l; n[1] /= l; n[2] /= l; const c = smShade(q.L, q.P, TT, v, size, n, U, W, px / w * 2 - 1, 1 - py / h * 2, q.al), a = c[3], b = C[i * 4 + 3] / 255, s = a + b * (1 - a); for (let j = 0; j < 3; j++) C[i * 4 + j] = 255 * (c[j] * a + C[i * 4 + j] / 255 * b * (1 - a)) / (s || 1); C[i * 4 + 3] = 255 * s; if (a > 0.97 && !thin.includes(q)) D[i] = z; } } };
  for (const q of solid) { put(q); if (keep) put(q, 1); } for (const q of thin) { put(q, 1); put(q); } return C;
}

/* ---------- the still picture ---------- flat colours, soft shades and a few lines, as text of an SVG that cleanSvg leaves alone.
   What it cannot show: grain and mist finer than a line, the shine moving. A shade that goes over the face is laid on top inside a group
   whose fill is none, so that an app that drops it shows the flat colour, never a black face. */
/* the lines of a surface between u0 v0 and u1 v1 (tile units), few enough for a small file; per: points of the picture to one v, area: how large the face is on it:
   [{ L: lines, c: colour, w: width at most, r: width as a part of the tile, a }] */
function smLines(L, i, u0, v0, u1, v1, per, area) {
  const t = L.tile[i], D = SM_T[t], out = [], c0 = smHex(L.c[0]), c2 = smHex(L.c[2]), few = (n, a) => Math.min(n, a), run = (f, n) => { const S = []; for (let k = 0; k <= n; k++) S.push(f(k / n)); return S; };
  if (D.mu) { const nu = D.u / D.mu, nv = D.v / D.mv, J = [], half = t === 'brick'; if ((v1 - v0) * nv > 40 || (u1 - u0) * nu > 40) return out; for (let j = Math.ceil(v0 * nv - 1e-6); j <= v1 * nv + 1e-6; j++) J.push([[u0, j / nv], [u1, j / nv]]); for (let j = Math.floor(v0 * nv); j < v1 * nv; j++) for (let k = Math.floor(u0 * nu) - 1; k <= u1 * nu + 1; k++) { const x = (k + (half && ((j % 2) + 2) % 2 ? 0.5 : 0)) / nu; if (x > u0 && x < u1) J.push([[x, Math.max(v0, j / nv)], [x, Math.min(v1, (j + 1) / nv)]]); if (J.length > 220) break; } out.push({ L: J, c: c2, r: half ? 1 / 60 : 0.5 / 80, w: 3, a: 0.95 }); }
  else if (t === 'plies') { const J = []; const e = Math.max(1, Math.ceil(4 / per)); for (let j = Math.ceil(v0 * 2); j <= v1 * 2 && J.length < 30; j += e) J.push([[u0, j / 2], [u1, j / 2]]); out.push({ L: J, c: c2, r: 0.08, w: 0.9, a: 0.7 }); }
  else if (D.mir) { const J = [], W = SM_W[t.slice(0, -1)]; for (let r = 4.5; r < 32 && J.length < 16; r += Math.max(W.ring * 2, 1.4)) J.push(run((k) => { const a = -1.4 + 2.8 * k; return [0.42 + r * Math.sin(a) / 26, (r * Math.cos(a) - 3.5) / 26]; }, 18)); out.push({ L: J, c: c0, w: 0.9, a: 0.6 }); }
  else if (SM_W[t] || t === 'bamboo') { const J = [], n = few(Math.max(3, Math.round((v1 - v0) * (t === 'bamboo' ? 8 : 16))), Math.round(smCl(Math.sqrt(area) / 6, 2, 16))), W = SM_W[t]; for (let k = 0; k < n; k++) { const y = t === 'bamboo' ? (Math.ceil(v0 * 8) + k) / 8 : v0 + (v1 - v0) * (k + 0.3 + 0.4 * smH(k, 1, 9)) / n; if (y > v1) break; J.push(run((e) => { const u = u0 + (u1 - u0) * e; return [u, W ? y + (smF(u, y, 2, 3, 2, W.s) - 0.5) * 0.12 : y]; }, W ? 10 : 1)); } out.push({ L: J, c: c0, w: 0.9, a: 0.5 }); }
  else if (t === 'marble') { const J = []; for (let k = 0; k < 5; k++) { const a = smH(k, 1, 95), b = smH(k, 2, 95); J.push(run((e) => [u0 + (u1 - u0) * (a * 1.2 - 0.35 + 0.6 * e + 0.1 * (smN(e * 7, k, 8, 8, 96) - 0.5)), v0 + (v1 - v0) * (b * 0.5 - 0.2 + 1.1 * e + 0.16 * (smN(e * 6, k, 8, 8, 97) - 0.5))], 12)); } out.push({ L: J, c: c2, w: 1.1, a: 0.45 }); }
  else if (t === 'brush' || t === 'crayon' || t === 'bristle') { const J = [], n = t === 'crayon' ? Math.round(smCl(Math.sqrt(area) / 3, 4, 46)) : Math.round(smCl(Math.sqrt(area) / 5, 3, 22)); for (let k = 0; k < n; k++) { const f = (k + smH(k, 3, 99)) / n; if (t === 'crayon') { const d = v1 - v0 + (u1 - u0) * 0.5; J.push([[u0, v0 + d * f], [u1, v0 + d * f - (u1 - u0) * 0.5]]); } else { const a = smH(k, 4, 99) * 0.5, y = v0 + (v1 - v0) * f; J.push([[u0 + (u1 - u0) * a, y], [u0 + (u1 - u0) * (a + 0.3 + 0.4 * smH(k, 5, 99)), y]]); } } out.push(t === 'crayon' ? { L: J, c: c2, w: 0.8, a: 0.42 } : { L: J, c: t === 'brush' ? smHex(L.c[1]) : c0, w: 0.9, a: 0.5 }); }
  else if (['stone', 'concrete', 'clay', 'rust', 'mist', 'grass'].includes(t)) { const J = [], few2 = { stone: 0.028, concrete: 0.006, clay: 0.008, rust: 0.02, mist: 0.012, grass: 0.05 }[t], n = Math.min(110, Math.round(few2 * area)), r = (t === 'grass' ? 7 : t === 'rust' ? 2 : 1) / per; for (let k = 0; k < n; k++) { const x = u0 + (u1 - u0) * smH(k, 6, 98), y = v0 + (v1 - v0) * smH(k, 7, 98), a = t === 'grass' ? 1.5 + smH(k, 8, 98) - 0.5 : 6.28 * smH(k, 8, 98); J.push([[x, y], [x + r * Math.cos(a), y + r * Math.sin(a)]]); } out.push({ L: J, c: t === 'mist' ? smHex(smBlend(L.c[0], L.c[1], 0.1)) : t === 'grass' ? c0 : c2, w: t === 'rust' ? 3 : t === 'stone' ? 2 : 1.2, a: t === 'mist' ? 0.35 : 0.6 }); }
  return out;
}
/* what of a line lies inside loops of points (picture) */
function smInside(loops, a, b) { const t = [0, 1], dx = b[0] - a[0], dy = b[1] - a[1]; for (const P of loops) for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], ex = q[0] - p[0], ey = q[1] - p[1], d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue; const s = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / d, u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / d; if (s > 0 && s < 1 && u >= 0 && u < 1) t.push(s); } t.sort((x, y) => x - y); const out = []; for (let i = 0; i + 1 < t.length; i++) { if (t[i + 1] - t[i] < 1e-6) continue; const m = (t[i] + t[i + 1]) / 2, x = a[0] + dx * m, y = a[1] + dy * m; let k = false; for (const P of loops) for (let e = 0, f = P.length - 1; e < P.length; f = e++) if ((P[e][1] > y) !== (P[f][1] > y) && x < (P[f][0] - P[e][0]) * (y - P[e][1]) / (P[f][1] - P[e][1]) + P[e][0]) k = !k; if (k) out.push([[a[0] + dx * t[i], a[1] + dy * t[i]], [a[0] + dx * t[i + 1], a[1] + dy * t[i + 1]]]); } return out; }
/* one part into out (pieces of SVG text): B its body, A as smVerts made it, v the view of slView, id: letters no other part has */
function smStill(out, B, A, L, P, v, id) {
  const n1 = (x) => String(Math.round(x * 10) / 10), path = (S, z) => S.map((p, i) => (i ? 'L' : 'M') + n1(p[0]) + ' ' + n1(p[1])).join('') + (z ? 'Z' : ''), M = B.M, S = (p) => [p[0] / v.w * 2 - 1, 1 - p[1] / v.h * 2], al = L.see ? ' fill-opacity="' + (L.see + 0.12).toFixed(2) + '"' : '', F = [], tri = new Map(); M.F.forEach((f, k) => { if (!tri.has(f)) tri.set(f, k); }); let g = 0;
  const shade = (stops, box, r) => { const k = 'm' + id + g++; out.push('<defs>' + (r ? '<radialGradient id="' + k + '" gradientUnits="userSpaceOnUse" cx="' + n1(box[0]) + '" cy="' + n1(box[1]) + '" r="' + n1(box[2]) + '" fx="' + n1(box[3]) + '" fy="' + n1(box[4]) + '">' : '<linearGradient id="' + k + '" gradientUnits="userSpaceOnUse" x1="' + n1(box[0]) + '" y1="' + n1(box[1]) + '" x2="' + n1(box[2]) + '" y2="' + n1(box[3]) + '">') + stops.map(([o, c]) => '<stop offset="' + o.toFixed(2) + '" stop-color="' + smHex(c) + '"/>').join('') + (r ? '</radialGradient>' : '</linearGradient>') + '</defs>'); return k; };
  if (B.q.k === 'sph') { const p = v.to(B.at), r = B.q.r * v.k, N = (x, y) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return [0, 1, 2].map((i) => v.R[i] * x + v.U[i] * y + v.d[i] * z); }, sh = L.me > 0.5, gl = L.lit === SM_LIT.indexOf('gloss'), L2 = gl ? Object.assign({}, L, { lit: SM_LIT.indexOf('satin'), sp: L.sp * 0.5 }) : L; const k = sh ? shade(Array.from({ length: 13 }, (_, i) => { const y = 0.98 - i * 1.96 / 12; return [i / 12, smTone(L2, N(0.1 * Math.sqrt(1 - y * y), y), v)]; }), [p[0] - r * 0.1, p[1] - r, p[0] + r * 0.1, p[1] + r]) : shade(Array.from({ length: 10 }, (_, i) => { const t = i / 9, x = -0.18 + 0.55 * t, y = 0.33 - 0.9 * t, l = Math.hypot(x, y), e = l > 0.985 ? 0.985 / l : 1; return [t, smTone(L2, N(x * e, y * e), v)]; }), [p[0], p[1], r * 1.02, p[0] - r * 0.18, p[1] - r * 0.33], 1), c = ' cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="' + n1(r) + '"'; out.push('<circle' + c + ' fill="' + smHex(smTone(L, v.d, v)) + '"' + al + '/><g fill="none"><circle' + c + ' fill="url(#' + k + ')"' + al + '/></g>'); if (gl) { const w = (x, y) => [p[0] + r * x, p[1] - r * y]; out.push('<path d="' + path([w(-0.27, 0.42), w(-0.08, 0.44), w(-0.09, 0.22), w(-0.24, 0.21)], 1) + '" fill="#FFFFFF" fill-opacity="' + 0.8 + '" stroke="#FFFFFF" stroke-opacity="0.3" stroke-width="' + n1(r * 0.03) + '" stroke-linejoin="round"/>'); } return; }
  M.faces.forEach((f, i) => { if (f.flat) { const n = B.nf[i], z = n[0] * v.d[0] + n[1] * v.d[1] + n[2] * v.d[2]; if (z <= 1e-3) return; const H = f.loops.map((l) => l.map((e) => v.to(B.P[e]))); F.push([H[0].reduce((a, p) => a + p[2], 0) / H[0].length, () => {
      const xs = H[0].map((p) => p[0]), ys = H[0].map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), mid = S([(x0 + x1) / 2, (y0 + y1) / 2]), d = H.map((l) => path(l, 1)).join(''); out.push('<path d="' + d + '" fill="' + smHex(smTone(L, n, v, mid[0], mid[1])) + '" fill-rule="evenodd"' + al + '/>');
      if (L.me > 0.3 || L.sp > 0.3) { const k = shade([0, 0.25, 0.5, 0.75, 1].map((t) => { const s = S([smMix(x0, x1, t), smMix(y0, y1, t)]); return [t, smTone(L, n, v, s[0], s[1])]; }), [x0, y0, x1, y1]); out.push('<g fill="none"><path d="' + d + '" fill="url(#' + k + ')" fill-rule="evenodd"' + al + '/></g>'); }
      /* its lines: from the tile to the picture by three known points */
      const k = tri.get(i), o = k * 39, w = [A[o + 9], A[o + 10], A[o + 11]], s = w[0] > 0.5 ? 0 : w[1] > 0.5 ? 1 : 2, T = P.T[s], uv = (e) => [A[o + e + (s === 2 ? 7 : 6)] * T[0] + T[2], A[o + e + (s === 0 ? 7 : 8)] * T[1] + T[3]], q = [0, 13, 26].map((e) => uv(e)), pt = [0, 13, 26].map((e) => v.to([A[o + e], A[o + e + 1], A[o + e + 2]])), a = q[1][0] - q[0][0], b = q[2][0] - q[0][0], c = q[1][1] - q[0][1], e = q[2][1] - q[0][1], dt = a * e - b * c; if (Math.abs(dt) < 1e-12 || L.see) return;
      const to = (u, y) => { const x = u - q[0][0], z = y - q[0][1], m = (x * e - b * z) / dt, h = (a * z - x * c) / dt; return [pt[0][0] + m * (pt[1][0] - pt[0][0]) + h * (pt[2][0] - pt[0][0]), pt[0][1] + m * (pt[1][1] - pt[0][1]) + h * (pt[2][1] - pt[0][1])]; }, ia = (p) => { const X1 = pt[1][0] - pt[0][0], Y1 = pt[1][1] - pt[0][1], X2 = pt[2][0] - pt[0][0], Y2 = pt[2][1] - pt[0][1], D = X1 * Y2 - X2 * Y1 || 1e-9, x = p[0] - pt[0][0], y = p[1] - pt[0][1], m = (x * Y2 - X2 * y) / D, h = (X1 * y - x * Y1) / D; return [q[0][0] + m * a + h * b, q[0][1] + m * c + h * e]; }, U = H[0].map(ia), us = U.map((x) => x[0]), vs = U.map((x) => x[1]);
      const o0 = to(0, 0), o1 = to(0, 1), per = Math.hypot(o1[0] - o0[0], o1[1] - o0[1]) || 1, area = Math.abs(H[0].reduce((s, p, i) => { const q = H[0][(i + 1) % H[0].length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0)) / 2, lit = smLum(smTone(L, n, v, mid[0], mid[1])) / (smLum(L.mid) || 1); for (const X of smLines(L, s, Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs), per, area)) { let d2 = ''; for (const l of X.L) { let last = null; for (let j = 0; j + 1 < l.length; j++) for (const [m, h] of smInside(H, to(l[j][0], l[j][1]), to(l[j + 1][0], l[j + 1][1]))) { const A1 = n1(m[0]) + ' ' + n1(m[1]), B1 = n1(h[0]) + ' ' + n1(h[1]); if (A1 === B1) continue; d2 += (last === A1 ? '' : 'M' + A1) + 'L' + B1; last = B1; } if (d2.length > 7000) break; } if (d2) out.push('<path d="' + d2 + '" fill="none" stroke="' + smHex(smRgb(X.c).map((x) => x * Math.min(1.1, lit))) + '" stroke-width="' + (X.r ? n1(smCl(X.r * per, 0.4, X.w)) : X.w) + '" stroke-opacity="' + X.a + '" stroke-linecap="round" stroke-linejoin="round"/>'); }
    }]); return; }
    /* bent: strips, each in the colour the light gives it */
    const st = Math.max(1, Math.round(f.Q.length / 96)); for (let j = 0; j < f.Q.length; j += st) { const Q = f.Q[j].map((e) => B.P[e]), m = M.V, l = f.Q[j], c = [0, 1, 2].map((x) => (m[l[0]][x] + m[l[1]][x]) / 2), n = B.dir(f.nv ? f.nv.get(l[0]) : f.nf(c)); if (n[0] * v.d[0] + n[1] * v.d[1] + n[2] * v.d[2] <= 1e-3) continue; const H = Q.map(v.to), col = smHex(smTone(L, n, v)); F.push([H.reduce((a, p) => a + p[2], 0) / H.length, () => out.push('<path d="' + path(H, 1) + '" fill="' + col + '"' + (al || ' stroke="' + col + '" stroke-width="0.7" stroke-linejoin="round"') + '/>')]); } });
  F.sort((a, b) => a[0] - b[0]); for (const f of F) f[1]();
}

/* ---------- samples and the choosing ---------- */
/* a ball of the look, by the same sum: RGBA of px by px points. T: its three tiles or null (then plain) */
function smBall(L, px, T) {
  const C = new Uint8ClampedArray(px * px * 4), v = { R: [1, 0, 0], U: [0, 1, 0], d: [0, 0, 1] }, wood = SM_T[L.tile[0]], s = L.a === 'brick' ? 0.34 : L.a === 'tile' ? 0.42 : wood.v < 20 ? 0.5 : 0.36, r = px / 2 - 1, sc = L.tile.map((t) => { const D = SM_T[t], k = D.u / D.v; return [s * 1.0, s * k * (t === 'plies' ? 0.14 : 1), 0.3, 0.42]; }), P = { T: sc, ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], H: [1e6, 1e6, 1e6], thin: 1e6 }, W = [0, 0, 0, 0], N = [0, 0, 0], tall = SM_W[L.tile[0]] ? 1 : 0;
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) { const x = (i + 0.5 - px / 2) / r, y = (px / 2 - j - 0.5) / r, q = Math.hypot(x, y); if (q > 1 + 1 / r) continue; const e = q > 0.995 ? 0.995 / q : 1; N[0] = x * e; N[1] = y * e; N[2] = Math.sqrt(1 - N[0] * N[0] - N[1] * N[1]); const b = 1 + 0.3 * (1 - N[2]); W[0] = 1; const c = smShade(L, P, T, v, 1, N, [N[0] * b * (tall ? 0.8 : 1), N[1] * b, 0], W, 0, 0), k = (j * px + i) * 4; for (let z = 0; z < 3; z++) C[k + z] = 255 * c[z]; C[k + 3] = 255 * c[3] * smCl((1 - q) * r + 0.5, 0, 1); }
  return C;
}
const SMB = new Map();
/* paints the sample on a canvas; false while its tiles are still being made (plain colours until then) */
function smSample(cv, m, c, px) { const L = smLook(m, c), k = m + '|' + c + '|' + px; cv.width = cv.height = px; if (!L) { const x = cv.getContext('2d'); x.fillStyle = c || '#D8E7FA'; x.beginPath(); x.arc(px / 2, px / 2, px / 2 - 1, 0, 6.3); x.fill(); return true; } let I = SMB.get(k), ok = true; if (!I) { const T = L.tile.map((t) => smWant(t + '~')); ok = T.every(Boolean); I = new ImageData(smBall(L, px, ok ? T : null), px, px); if (ok) { if (SMB.size > 160) SMB.clear(); SMB.set(k, I); } } cv.getContext('2d').putImageData(I, 0, 0); return ok; }
/* used last on this device, newest first, at most six: [m, c] */
const SM_RK = 'tp-sm-last'; function smLast() { try { const L = JSON.parse(localStorage.getItem(SM_RK) || '[]'); return (Array.isArray(L) ? L : []).filter((x) => Array.isArray(x) && smClean(x[0])).map((x) => [smClean(x[0]), /^#[0-9A-F]{6}$/.test(x[1] || '') ? x[1] : '']).slice(0, 6); } catch (e) { return []; } }
function smUsed(m, c) { if (!smClean(m)) return; try { localStorage.setItem(SM_RK, JSON.stringify([[m, c || '']].concat(smLast().filter((x) => x[0] !== m || x[1] !== (c || ''))).slice(0, 6))); } catch (e) { /* full: nothing lost but the order */ } }
/* the rows of words; the ones after the materials are colours for one way of painting */
const smRows = () => SM_G.map(([k, th]) => ({ k, th, L: Object.keys(SMAT).filter((m) => SMAT[m].g === k).map((m) => [m, '', SMAT[m].th]) })).concat(Object.keys(SM_SET).map((k) => ({ k: 's-' + k, th: SM_SET[k].th, L: SM_SET[k].L.map((x) => [SM_SET[k].m, x[1], SM_SET[k].th + ' ' + x[2]]) })));
/* which row is open first: that of the part, else what the other parts have, else by size: rooms and houses are walls, things are wood */
function smFirst(parts, i, unit) { const g = (q) => { const m = smClean(q && q.m); if (!m) return ''; const [a, b] = m.split('/'); if (b) { const s = Object.keys(SM_SET).find((k) => SM_SET[k].m.split('/')[1] === b && (SM_SET[k].m.split('/')[0] === a || SM_FIN[b].cov)); if (s) return 's-' + s; } return SMAT[a].g || 's-spray'; }; return g(parts[i]) || parts.map(g).find(Boolean) || (unit === 'm' ? 'wall' : 'wood'); }
/* a choice goes on a part: a material brings its own colour; a way of painting keeps the material under it when it goes on it */
function smPut(q, m, c) { const o = Object.assign({}, q), was = SMAT[smClean(q.m).split('/')[0]]; if (was && was.see) delete o.op; m = smClean(m); if (!m) { delete o.m; if (c) o.c = c; return o; } o.m = m; o.c = c || SM_OWN[m.split('/')[0]] || ''; if (SMAT[m.split('/')[0]].see) delete o.op; return o; }
/* the finishes that go on this part, for the row under the samples */
const smFins = (m) => { const a = smClean(m).split('/')[0] || 'plain'; return ['gloss', 'satin', 'matte', 'spray', 'acrylic', 'pencil', 'watercolour', 'stain', 'metallic'].filter((f) => smFits(a, f)); };
function smFin(q, f) { const a = smClean(q.m).split('/')[0] || 'plain', b = smClean(q.m).split('/')[1]; return smClean(b === f ? a : a + '/' + f); }
/* goes with the style of .slbar in solid.js: samples are balls without a frame, the chosen one has a ring; words of the rows are smaller */
const SM_CSS = '.solidbox .slbar .smb{width:calc(44px*var(--k));min-height:calc(44px*var(--k));padding:0;border:2px solid transparent;background:transparent;border-radius:50%;display:inline-flex;align-items:center;justify-content:center}.solidbox .slbar .smb canvas{width:calc(34px*var(--k));height:calc(34px*var(--k));display:block}.solidbox .slbar .smb[aria-pressed="true"]{background:transparent;border-color:#2F4BB8}.solidbox .slbar .smc{gap:calc(2px*var(--k))}.solidbox .slbar .smv{width:1px;height:calc(30px*var(--k));background:#CBD3DE;margin:0 calc(6px*var(--k))}';
/* the rows under the word for colour. o: { parts, i, unit, set(parts), open: the row that is open (kept by the caller in o.st), plain: [colour, name] of a textbook,
   btn(text, on, fn, class) as slBtn, ask(fn): calls fn between frames while there is something to make } */
function smStrip(o) {
  const q = o.parts[o.i], st = o.st, rows = smRows(), cur = smClean(q.m), px = Math.round(34 * Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1)), out = [], wait = [], line = (cls, ...L) => { const e = document.createElement('div'); e.className = 'slr ' + cls; e.append(...L.filter(Boolean)); out.push(e); return e; };
  if (!st.g) st.g = cur ? smFirst(o.parts, o.i, o.unit) : q.c ? 'plain' : 'plain'; const put = (m, c) => { smUsed(m, c); o.set(o.parts.map((x, j) => (j === o.i ? smPut(x, m, c) : x))); };
  const ball = (m, c, name) => { const b = o.btn('', cur === smClean(m) && smCol(m, q.c) === smCol(m, c), () => put(m, c), 'smb'), cv = document.createElement('canvas'); b.setAttribute('aria-label', name); b.title = name; b.appendChild(cv); if (!smSample(cv, m, c, px)) wait.push(() => smSample(cv, m, c, px)); return b; };
  const last = smLast(); line('smg', o.btn('สีเรียบ', st.g === 'plain', () => { st.g = 'plain'; o.draw(); }), ...SM_G.map(([k, th]) => o.btn(th, st.g === k, () => { st.g = k; o.draw(); })), o.btn('ลงสี', /^s-/.test(st.g), () => { st.g = 's-spray'; o.draw(); }));
  if (/^s-/.test(st.g)) line('smg sm2', ...rows.filter((r) => /^s-/.test(r.k) && (r.k !== 's-stain' || !cur || SMAT[cur.split('/')[0]].g === 'wood')).map((r) => o.btn(r.th, st.g === r.k, () => { st.g = r.k; o.draw(); })));
  if (st.g === 'plain') line('smc', ...o.plain.map(([c, n]) => { const b = o.btn('', !cur && (q.c || o.c) === c, () => o.set(o.parts.map((x, j) => (j === o.i ? smPut(x, '', c) : x))), 'slc'); b.style.background = c; b.setAttribute('aria-label', n); return b; }), last.length ? Object.assign(document.createElement('span'), { className: 'smv' }) : null, ...last.map(([m, c]) => ball(m, c, smName(m))));
  else { const r = rows.find((x) => x.k === st.g) || rows[0], paint = /^s-/.test(st.g) && cur && cur.split('/')[0] !== 'plain'; line('smc', ...r.L.map(([m, c, n]) => ball(paint && smFits(cur.split('/')[0], m.split('/')[1]) ? cur.split('/')[0] + '/' + m.split('/')[1] : m, c, n))); }
  if (cur) { const a = cur.split('/')[0]; line('smf', Object.assign(document.createElement('b'), { textContent: smName(cur) }), .../^s-/.test(st.g) ? [] : ['gloss', 'satin', 'matte'].filter((f) => smFits(a, f)).map((f) => o.btn(SM_FIN[f].th, cur === a + '/' + f, () => { const m = smFin(q, f); o.set(o.parts.map((x, j) => (j === o.i ? smPut(x, m, smCol(cur, x.c)) : x))); })), o.parts.length > 1 ? o.btn('ใช้กับทุกชิ้น', null, () => o.set(o.parts.map((x) => smPut(x, cur, smCol(cur, q.c))))) : null); }
  if (wait.length) o.ask(() => { const more = smWork(6); for (let k = 0; k < wait.length; k++) if (wait[k]()) wait.splice(k--, 1); return more && wait.length > 0; }); return out;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { SMAT, SM_FIN, SM_SET, SM_T, SM_G, SM_LIT, SM_ROOM, SMK, smMaker, smWork, smWant, smHave, smNow, smLit, smLight, smClean, smName, smLook, smInk, smFits, smRatio, smAxes, smVerts, smCut, smInner, smFlat, SM_OWN, smPlace, smShade, smTone, smRaster, smStill, smBall, smRows, smFirst, smPut, smFin, smFins, smHex, smRgb, smLum };

/* ---------- what a made thing is made of, and what that does (tasks 9.1, 9.15, 9.16): the computation, by itself.
   No page, no canvas; needs app/solidgeo.js before it (in Node it is required). Tests: tests/t_matcore.js, tests/t_matflow.js.

   What is here
     MT_MAT MT_FLU   what is known of the materials and fluids, each number with where it was read; what was not found is not there
     mtGrid          an it.solid as a grid of cells (runs in slices)          mtSpots   a chosen face or patch as points on the surface
     mtCore          one self-contained function, for a worker of its own like fl3Core(): div(k grad u) = c du/dt on that grid
     mtBar mtLayers mtShell mtPoise mtDarcy   the formulas as they are taught, with the numbers put in
     mtBody          mass, centre of mass, tipping, floating                  mtBeam mtColumn   first load tests by beam theory
     mtMask mtPour   the thing as an obstacle in app/fluid3core.js

   What the numbers are worth: approximate, for learning and for comparing, not an engineering certificate. Real materials differ
   from piece to piece; every property carries the range that was found.

   Units inside are SI. The grid: planes X, Y, Z of any spacing, laid on the flat faces of the parts, so layers and boxes are met
   exactly; every cell is divided in S x S x S small ones, each belonging to one part. What passes between two cells is counted by the
   small faces that are solid on both sides, and the way through different materials in series (harmonic mean); so a body that lies
   aslant carries a uniform current exactly, without steps. A fixed value is set where the surface really is, not at the cell ---------- */
const MT_G = typeof module === 'object' && module && module.exports && typeof sgBody === 'undefined' ? require('./solidgeo.js') : { sgBody: typeof sgBody === 'undefined' ? null : sgBody, sgVol: typeof sgVol === 'undefined' ? null : sgVol, sgIn2: typeof sgIn2 === 'undefined' ? null : sgIn2, sgLoop: typeof sgLoop === 'undefined' ? null : sgLoop, sgArea2: typeof sgArea2 === 'undefined' ? null : sgArea2 };
const MT_UNIT = { cm: 0.01, m: 1, mm: 0.001, 'นิ้ว': 0.0254, 'หน่วย': 0.01 }, MT_g = 9.80665;

/* ---------- materials ----------
   Read on 25 Dec 2569 (2026) through a web search that shows extracts of the pages, because the machine could not open the pages
   themselves: whoever can, should compare them once with the page named.
   each property: [typical, lowest, highest, source]; typical null: only a range was found, or too wide a one to name one value;
   a property that is missing was not found. '~' after a source: the typical value is the middle of the range (geometric for r, K).
     d density kg/m3          r resistivity ohm m (rd dry, rw wet)     k thermal conductivity W/(m K)     c specific heat J/(kg K)
     e emissivity             p porosity (share)                       K permeability m2                  E Young's modulus Pa
     a expansion 1/K          T highest sensible temperature, C (Tk: melt, soft, use)
     s strength Pa: { w: ductile, brittle or wood; y yield; t in bending or tension; z crushing }, for wood along the grain */
const MT_SRC = {
  a36: 'MakeItFrom, AZoM 6117 and Wikipedia, ASTM A36', ksu: 'King Saud Univ., resistivity table (faculty.ksu.edu.sa .../table.pdf)', hyp: 'HyperPhysics, Tables/rstiv.html', byu: 'BYU Cleanroom, Resistivities; RF Cafe, resistivity.htm', a304: 'UPMET 304 datasheet; Austral Wright 304; ASTM A240 minimum strengths', al6: 'AZoM 6636, MakeItFrom and Wikipedia, 6061-T6 (AA typical)',
  cu: 'AZoM 6312, MakeItFrom and National Bronze, C11000', br: 'AZoM 6341, Concast and nuclear-power.com, C26000', brr: 'Concast C26000, 28 % IACS (100 % is 1.7241e-8 ohm m); Electronics Notes 6 to 9e-8', au: 'WebElements; AZoM 1965 (Goodfellow); MIT 6.777 material database', gg: 'Matmatch, DIN 1691 GG-20 and grey iron; MakeItFrom, ASTM grade 30', em: 'Engineering ToolBox, emissivity d_447', emf: 'Fluke, emissivity table', emn: 'Neutrium, total normal emissivities; ThermoWorks',
  brc: 'Engineering ToolBox, specific heat d_391 with its readers\' notes (about 380)', ex: 'Engineering ToolBox d_95; Missouri S&T PHYS 2211 table', exm: 'Misumi, thermal expansion coefficients; MakeItFrom', teak: 'AdvantageLumber, teak; CIRAD Tropix 2023, teak', oak: 'AdvantageLumber, white oak; The Wood Book sample (102 to 105 MPa)', pine: 'NIBIO (after Wagenfuehr, Holzatlas 1996); WoodSolutions, Scots pine', wal: 'Engineering ToolBox, timber d_1789, black walnut', ply: 'Engineering ToolBox d_1789; Wood Handbook table, sheathing plywood', plk: 'Engineering ToolBox d_429',
  wk: 'worked out: Wood Handbook ch. 4, k = G (0.1941 + 0.004064 M) + 0.01864 across the grain, M = 12 % (as in chemics.wood)', wc: 'worked out: Wood Handbook ch. 4, heat capacity of wood at 20 C, 12 % moisture (as in chemics.wood)', wr: 'King Saud Univ. table: oven-dry wood 1e14 to 1e16, damp wood 1e3 to 1e4', wK: 'Kawabe and Mori, J. Soc. Mater. Sci. Japan 30 (1981) 666: air-dried conifers 0.04 to 1.2 darcy along the grain',
  bam: 'J. Mater. Sci. 2015 (Moso, Guadua): density, E 5 to 25 GPa, tension 100 (inner) to 800 MPa (outer); Moso crushing 45 to 65 MPa', con: 'Engineering ToolBox, concrete d_1223', conk: 'IES VE table 6 (CIBSE), dense cast concrete; NCC 2022 J, solid concrete; reinforced 2.3', conr: 'RILEM TC 154-EMC: 1e1 (wet) to 1e6 (dry) ohm m', conp: 'PMC4269331 (16.5 %); PMC8745793 (11 to 17 %, 1e-21 m2)', wsh: 'Wikipedia, table of specific heat capacities; LibreTexts appendix G',
  gy: 'IES VE table 6: gypsum plaster 1200 kg/m3 0.42; light 0.18; with sand 0.82', bri: 'Incropera, table of common materials: brick, common', brk: 'Engineering ToolBox: brickwork 0.6 to 1.0; dense 1.31', brp: 'C. Hall, NQ11 (English common brick 0.309); firing studies 0.17 to 0.33', brz: 'a study of fired bricks, 16.1 to 28.9 MPa (extract only, one of SciELO Rev. Materia and PMC7918474)', gra: 'MakeItFrom, granite; ASTM C615 (at least 10.34 MPa bending, 131 MPa crushing); building tables 2500 to 2700 kg/m3', tel: 'Telford et al., Applied Geophysics, resistivity of rocks (as copied by AGI and U. Alberta)',
  hc: 'AQTESOLV, aquifer properties (after Freeze and Cherry 1979, Domenico and Schwartz), K = conductivity x 1.02e-7 m s at 20 C', mar: 'MakeItFrom, marble; Engineering ToolBox 2.08 to 2.94', til: 'makers\' data sheets of porcelain stoneware (ISO 10545)', tik: 'building table: clay tiles 2000 kg/m3, 1.0', gl: 'Pilkington ATS-129; National Glass Association FM05-12; MakeItFrom', pm: 'Perspex, GEHR, Build It Solar and MakeItFrom, cast acrylic', ab: 'MakeItFrom, Netzsch and Powertec, ABS',
  nr: 'Netzsch, natural rubber; Matmatch', nrr: 'King Saud Univ. table and Engineering ToolBox, hard rubber', nrE: 'Wikidoc, Young\'s modulus: rubber at small strain', lea: 'heat transfer tables: leather, dry 860 kg/m3, 1.5 kJ/(kg K), 0.12 to 0.15', ler: 'NBS J. Res. 48 (1952): over 1e14 dry, under 1e7 ohm m at 30 % moisture', cot: 'Engineering ToolBox d_429 and d_447', pap: 'Physics Hypertextbook, conduction; Neutrium', air: 'Cengel and Cimbala, table of air at 20 C', wat: 'Anton Paar, water (IAPWS 2008); wood science literature 0.61 W/(m K)', solid: 'solid metal or glass: nothing passes'
};
const mtWood = (d) => { const g = d / 1.12 / 1000; return Math.round((g * (0.1941 + 0.004064 * 12) + 0.01864) * 1000) / 1000; }, MT_WC = [1620, 1200, 2900, 'wc'], MT_NIL = [0, 0, 0, 'solid'], MT_WR = { r: [1e15, 1e3, 1e16, 'wr~'], rd: 1e15, rw: 3e3 };
const MT_MAT = {
  steel: { d: [7850, 7800, 7900, 'a36'], r: [1.42e-7, 1.42e-7, 1.43e-7, 'a36'], k: [50, 25, 93, 'a36'], c: [470, 420, 470, 'a36'], e: [0.79, null, null, 'em'], p: MT_NIL, K: MT_NIL, E: [2e11, 2e11, 2e11, 'a36'], a: [1.2e-5, 1.08e-5, 1.2e-5, 'ex'], T: [1420, 1420, 1460, 'a36'], Tk: 'melt', s: { w: 'ductile', y: [2.5e8, 2.2e8, 2.5e8, 'a36'], t: [4e8, 4e8, 5.5e8, 'a36'] } },
  stainless: { d: [8000, 7900, 8030, 'a304'], r: [7.2e-7, 6.9e-7, 7.2e-7, 'a304'], k: [16.2, 15, 16.3, 'a304'], c: [500, 500, 500, 'a304'], e: [0.85, null, null, 'em'], p: MT_NIL, K: MT_NIL, E: [1.93e11, 1.93e11, 2e11, 'a304'], a: [1.73e-5, null, null, 'ex'], T: [1400, 1399, 1454, 'a304'], Tk: 'melt', s: { w: 'ductile', y: [2.05e8, 2.05e8, 1.05e9, 'a304'], t: [5.15e8, 5.15e8, null, 'a304'] } },
  alu: { d: [2700, 2700, 2700, 'al6'], r: [3.99e-8, 3.25e-8, 3.99e-8, 'al6'], k: [167, 151, 202, 'al6'], c: [896, 896, 900, 'al6'], e: [0.09, 0.05, 0.77, 'em'], p: MT_NIL, K: MT_NIL, E: [6.89e10, 6.8e10, 6.89e10, 'al6'], a: [2.3e-5, null, null, 'ex'], T: [582, 580, 652, 'al6'], Tk: 'melt', s: { w: 'ductile', y: [2.76e8, 2.4e8, 2.76e8, 'al6'] } },
  copper: { d: [8890, null, null, 'cu'], r: [1.72e-8, 1.68e-8, 1.72e-8, 'hyp'], k: [390, 390, 391, 'cu'], c: [385, 385, 390, 'cu'], e: [0.037, 0.023, 0.052, 'em~'], p: MT_NIL, K: MT_NIL, E: [1.17e11, 1.15e11, 1.17e11, 'cu'], a: [1.66e-5, 1.6e-5, 1.7e-5, 'ex'], T: [1065, 1065, 1083, 'cu'], Tk: 'melt', s: { w: 'ductile', y: [6.9e7, 6.9e7, 3.9e8, 'cu'] } },
  brass: { d: [8530, 8530, 8530, 'br'], r: [6.16e-8, 6e-8, 9e-8, 'brr'], k: [120, 120, 121.2, 'br'], c: [380, 377, 380, 'brc'], e: [0.22, 0.03, 0.6, 'emf'], p: MT_NIL, K: MT_NIL, E: [1.1e11, null, null, 'br'], a: [1.99e-5, 1.9e-5, 1.99e-5, 'br'], T: [916, 916, 954, 'br'], Tk: 'melt' },
  gold: { d: [19300, 19280, 19300, 'au'], r: [2.44e-8, 2.44e-8, 2.44e-8, 'ksu'], k: [318, 315, 320, 'au'], c: [129, 128.7, 129, 'au'], e: [0.47, null, null, 'em'], p: MT_NIL, K: MT_NIL, E: [7.8e10, 7.8e10, 7.9e10, 'au'], a: [1.42e-5, 1.4e-5, 1.42e-5, 'ex'], T: [1064, 1064, 1064, 'au'], Tk: 'melt', s: { w: 'ductile', t: [1.2e8, 1.2e8, 2.2e8, 'au'] } },
  /* grey cast iron */
  iron: { d: [7150, 7150, 7500, 'gg'], r: [7.7e-7, null, null, 'gg'], k: [46, 20, 80, 'gg'], c: [490, 460, 490, 'gg'], p: MT_NIL, K: MT_NIL, E: [1e11, 8.8e10, 1.13e11, 'gg~'], a: [1.1e-5, 1.1e-5, 1.5e-5, 'gg'], s: { w: 'brittle', t: [2.4e8, 1.6e8, 4.5e8, 'gg'], z: [null, 5.7e8, 1.29e9, 'gg'] } },
  /* a skin on steel, not a material to build with: the inside is steel */
  rust: { as: 'steel' },
  teak: Object.assign({ d: [655, null, null, 'teak'], k: [mtWood(655), null, null, 'wk'], c: MT_WC, E: [1.228e10, 1.228e10, 1.374e10, 'teak'], s: { w: 'wood', t: [9.71e7, 9.71e7, 1.011e8, 'teak'], z: [5.48e7, 5.48e7, 5.6e7, 'teak'] } }, MT_WR),
  pine: Object.assign({ d: [510, 330, 890, 'pine'], k: [mtWood(510), null, null, 'wk'], c: MT_WC, K: [2e-13, 4e-14, 1.2e-12, 'wK~'], E: [1.03e10, 6.9e9, 2.01e10, 'pine'], s: { w: 'wood', t: [8.2e7, 4.4e7, null, 'pine'], z: [4.6e7, 3.5e7, 9.4e7, 'pine'] } }, MT_WR),
  oak: Object.assign({ d: [755, null, null, 'oak'], k: [mtWood(755), null, null, 'wk'], c: MT_WC, e: [0.89, null, null, 'em'], E: [1.23e10, 1.215e10, 1.23e10, 'oak'], a: [5e-6, null, null, 'ex'], s: { w: 'wood', t: [1.02e8, 1.02e8, 1.05e8, 'oak'], z: [5.13e7, null, null, 'oak'] } }, MT_WR),
  walnut: Object.assign({ d: [550, null, null, 'wal'], k: [mtWood(550), null, null, 'wk'], c: MT_WC, E: [1.16e10, null, null, 'wal'], s: { w: 'wood', t: [1.01e8, null, null, 'wal'], z: [5.23e7, null, null, 'wal'] } }, MT_WR),
  ply: Object.assign({ d: [500, 400, 600, 'ply~'], k: [0.13, null, null, 'plk'], c: MT_WC, E: [7.8e9, 7e9, 8.6e9, 'ply~'], s: { w: 'wood', t: [3.4e7, 2.07e7, 4.83e7, 'ply~'] } }, MT_WR),
  bamboo: { d: [575, 500, 650, 'bam~'], E: [1.5e10, 5e9, 2.5e10, 'bam~'], s: { w: 'wood', t: [1e8, 1e8, 8e8, 'bam'], z: [5.5e7, 4.5e7, 6.5e7, 'bam~'] } },
  concrete: { d: [2320, 2240, 2400, 'con~'], r: [3e3, 1e1, 1e6, 'conr~'], rd: 1e6, rw: 1e1, k: [1.4, 1.4, 2.3, 'conk'], c: [880, 840, 880, 'wsh'], e: [0.85, 0.85, 0.92, 'em'], p: [0.165, 0.11, 0.17, 'conp'], K: [null, 1e-21, 8.1e-13, 'conp'], E: [2.75e10, 1.4e10, 4.1e10, 'con~'], a: [1.2e-5, 9e-6, 1.4e-5, 'ex'], s: { w: 'brittle', t: [4e6, 3e6, 5e6, 'con~'], z: [3e7, 2e7, 4e7, 'con~'] } },
  plaster: { d: [1200, 600, 1682, 'gy'], k: [0.42, 0.18, 0.82, 'gy'], c: [1090, 837, 1090, 'wsh'] },
  brick: { d: [1920, 1200, 1920, 'bri'], k: [0.72, 0.6, 1.31, 'bri'], c: [835, 835, 840, 'bri'], e: [0.93, 0.81, 0.93, 'emn'], p: [0.309, 0.17, 0.33, 'brp'], a: [5.5e-6, 5.5e-6, 9e-6, 'exm'], s: { w: 'brittle', z: [2.25e7, 1.61e7, 2.89e7, 'brz~'] } },
  /* granite */
  stone: { d: [2600, 2500, 2700, 'gra~'], r: [2e4, 3e2, 1.3e6, 'tel~'], k: [2.8, 1.7, 4, 'gra'], K: [2.5e-19, 3e-21, 2e-17, 'hc~'], E: [7e10, null, null, 'gra'], a: [7.4e-6, null, null, 'gra'], s: { w: 'brittle', t: [1.034e7, 1.034e7, 2.4e7, 'gra'], z: [1.31e8, 1.31e8, null, 'gra'] } },
  marble: { d: [2700, null, null, 'mar'], r: [1.6e5, 1e2, 2.5e8, 'tel~'], k: [3.1, 2.08, 3.1, 'mar'], c: [880, 870, 880, 'wsh'], e: [0.95, null, null, 'em'], K: [2.5e-19, 3e-21, 2e-17, 'hc~'], E: [5.4e10, null, null, 'mar'], a: [null, 2.5e-6, 2.1e-5, 'exm'], s: { w: 'brittle', t: [9e6, null, null, 'mar'] } },
  tile: { d: [2258, null, null, 'til'], k: [1, null, null, 'tik'], e: [0.924, null, null, 'emn'], a: [7e-6, 6.8e-6, 9e-6, 'til'], s: { w: 'brittle', t: [3.5e7, 3.5e7, 5.29e7, 'til'] } },
  glass: { d: [2500, 2500, 2500, 'gl'], r: [1e12, 1e10, 1e15, 'byu~'], k: [0.94, 0.9, 1.1, 'gl'], c: [880, 720, 880, 'gl'], e: [0.84, 0.84, 0.94, 'gl'], p: MT_NIL, K: MT_NIL, E: [7.2e10, 7e10, 7.2e10, 'gl'], a: [8.3e-6, 8.3e-6, 9e-6, 'gl'], T: [715, null, null, 'gl'], Tk: 'soft', s: { w: 'brittle', t: [4.1e7, null, null, 'gl'] } },
  acrylicp: { d: [1190, 1180, 1190, 'pm'], r: [1e13, 1e13, 1.6e14, 'pm'], k: [0.19, 0.17, 0.2, 'pm'], c: [1470, 1470, 2160, 'pm'], E: [3.2e9, 2.9e9, 3.3e9, 'pm'], a: [7.6e-5, 6.8e-5, 7.7e-5, 'pm'], T: [80, 60, 90, 'pm'], Tk: 'use', s: { w: 'brittle', t: [7.2e7, 6.9e7, 7.5e7, 'pm'] } },
  /* ABS */
  plastic: { d: [1050, 1030, 1100, 'ab'], r: [1e13, 1e13, 2.26e14, 'ab'], k: [0.17, 0.15, 0.23, 'ab'], c: [1400, 1260, 1680, 'ab'], E: [2.3e9, null, null, 'ab'], a: [9.5e-5, 8e-5, 1.2e-4, 'ab'], T: [100, 100, 110, 'ab'], Tk: 'soft', s: { w: 'ductile', y: [4.41e7, 4.1e7, 4.41e7, 'ab'] } },
  rubber: { d: [920, 910, 930, 'nr'], r: [1e13, 1e13, 1e15, 'nrr'], k: [0.14, 0.13, 0.28, 'nr'], c: [1990, 1400, 2100, 'nr'], e: [0.945, null, null, 'emn'], E: [null, 1e7, 1e8, 'nrE'] },
  leather: { d: [860, null, null, 'lea'], r: [1e14, 1e7, 1e14, 'ler'], rd: 1e14, rw: 1e7, k: [0.135, 0.12, 0.15, 'lea~'], c: [1500, null, null, 'lea'] },
  cotton: { k: [0.04, null, null, 'cot'], e: [0.77, null, null, 'cot'] },
  paper: { k: [0.05, 0.04, 0.09, 'pap'], e: [0.93, 0.93, 0.94, 'pap'] },
  clay: { r: [1e1, 1, 1e2, 'tel~'], K: [2.2e-17, 1e-18, 4.8e-16, 'hc~'] },
  grass: {},
  /* two more, for water that seeps */
  sand: { K: [6.5e-13, 2e-14, 2e-11, 'hc~'] },
  sandstone: { r: [1e3, 1e2, 1e4, 'tel~'], K: [4.3e-15, 3e-17, 6e-13, 'hc~'] },
  water: { d: [998.2, null, null, 'wat'], k: [0.61, null, null, 'wat'], c: [4180, null, null, 'wat'], e: [0.96, 0.96, 0.98, 'emf'] },
  air: { d: [1.204, null, null, 'air'], r: [1e12, 1e9, 1e15, 'byu~'], k: [0.02514, null, null, 'air'], c: [1007, null, null, 'air'] }
};
const mtMat = (id) => { const m = Object.prototype.hasOwnProperty.call(MT_MAT, id) ? MT_MAT[id] : null; return m && m.as ? MT_MAT[m.as] : m; };
/* one property as a number, or null. wet true or false: for those that change with water */
function mtProp(id, k, wet) { const m = mtMat(id); if (!m) return null; if (k === 'r' && wet != null && m.rd) return wet ? m.rw : m.rd; const v = m[k]; return Array.isArray(v) && v[0] != null ? v[0] : null; }
/* { v, lo, hi, src, mid } for showing */
function mtFact(id, k) { const m = mtMat(id), v = m && m[k]; if (!Array.isArray(v)) return null; const s = String(v[3] || ''); return { v: v[0], lo: v[1], hi: v[2], src: MT_SRC[s.replace('~', '')] || '', mid: /~$/.test(s) }; }

/* ---------- fluids: [name, density kg/m3, dynamic viscosity Pa s, temperature C, g(as) or l(iquid), source, lowest and highest viscosity].
   water, sea, air, oil, glyc and honey have the ids of FL_FL in app/fluid.js */
const MT_FLU = {
  air: ['อากาศ', 1.204, 1.825e-5, 20, 'g', 'Cengel and Cimbala, table of air at 20 C'], water: ['น้ำ', 998.2, 1.002e-3, 20, 'l', 'IAPWS 2008; NIST standard 1002 uPa s'], hot: ['น้ำร้อน', 971.8, 3.54e-4, 80, 'l', 'Anton Paar, water (IAPWS 2008)'],
  sea: ['น้ำทะเล', 1024.8, 1.08e-3, 20, 'l', 'J. E. Hall sea water sheet, 35 g/kg; Engineering ToolBox d_840', 1.08e-3, 1.09e-3], eth: ['เอทานอล', 791, 1.2e-3, 20, 'l', 'SFU density table; Engineering ToolBox (1.074e-3 at 25 C)', 1.074e-3, 1.2e-3],
  oil: ['น้ำมันพืช', 920, 5.98e-2, 20, 'l', 'the value of app/fluid.js; between sunflower 4.9e-2 at 25 C and olive 8.4e-2 at 20 C (Wikipedia, FAMU)', 4.9e-2, 8.4e-2], eng: ['น้ำมันเครื่อง', 881.5, 0.239, 20, 'l', 'Anton Paar, SAE 30 (Engineering ToolBox 0.31)', 0.239, 0.31],
  glyc: ['กลีเซอรีน', 1261, 1.412, 20, 'l', 'Wikipedia list of viscosities; 1.49 in FAMU table', 1.412, 1.49], honey: ['น้ำผึ้ง', 1420, 9.94, 20, 'l', 'physics.info density; viscosity: the value of app/fluid.js, the thick end of the 2 to 10 Pa s found', 2, 10],
  blood: ['เลือด', 1060, 3.5e-3, 37, 'l', 'hemorheology reviews: high shear plateau 2.9e-3 to 4.1e-3; taken as a Newtonian fluid, which blood in small or slow vessels is not', 2.9e-3, 4.1e-3], hg: ['ปรอท', 13550, 1.526e-3, 20, 'l', 'SFU density table; Wikipedia list of viscosities'],
  co2: ['คาร์บอนไดออกไซด์', 1.842, 1.463e-5, 20, 'g', 'Engineering ToolBox d_158 (NTP); Perry viscosity table'], he: ['ฮีเลียม', 0.166, 1.946e-5, 20, 'g', 'Particle Data Group; Perry viscosity table']
};
const mtFlu = (f) => { const a = Object.prototype.hasOwnProperty.call(MT_FLU, f) ? MT_FLU[f] : MT_FLU.water; return { id: a === MT_FLU[f] ? f : 'water', th: a[0], rho: a[1], mu: a[2], T: a[3], gas: a[4] === 'g', nu: a[2] / a[1], src: a[5] }; };

/* ---------- words ---------- */
const MT_TH = {
  about: 'ค่าโดยประมาณ ใช้เพื่อเรียนรู้และเปรียบเทียบ ไม่ใช่ใบรับรองทางวิศวกรรม', no: 'คำนวณแบบพื้นฐานไม่ได้', nopath: 'ไม่มีทางให้ไหลผ่านจากจุดหนึ่งไปอีกจุดหนึ่ง', insul: 'วัสดุนี้แทบไม่นำไฟฟ้า ถือว่าเป็นฉนวน', thin: 'ส่วนนี้บางเกินไปสำหรับความละเอียดที่ใช้คำนวณ', unknown: 'ยังไม่มีค่าที่เชื่อถือได้ของวัสดุนี้', noref: 'ต้องมีอย่างน้อยหนึ่งด้านที่รู้อุณหภูมิ หรือสัมผัสอากาศ',
  dry: 'แห้ง น้ำต้องเติมรูพรุนให้เต็มก่อนจึงจะไหลออก', wet: 'เปียกชุ่ม น้ำไหลซึมผ่านได้', tight: 'แทบไม่ซึม', solid: 'เนื้อทึบ น้ำไม่ซึมผ่าน', fine: 'ของไหลแยกเป็นชั้น สูตรนี้ใช้ได้', turb: 'ไหลเร็วเกินไปสำหรับสูตรนี้ การไหลเริ่มปั่นป่วน', short: 'ท่อสั้นเกินไปสำหรับสูตรนี้',
  float: 'ลอย', sink: 'จม', hang: 'ลอยปริ่มอยู่ในของไหล', tip: 'ลอยได้แต่จะพลิก', fly: 'เบากว่าอากาศโดยรอบ จะลอยขึ้น', stub: 'สั้นเกินไปสำหรับทฤษฎีคาน', bigsag: 'แอ่นมากเกินไป สูตรนี้ใช้ไม่ได้แล้ว', brk: 'เกินกำลังของวัสดุ', hold: 'รับน้ำหนักได้', stocky: 'เสานี้ไม่ชะลูด จะแตกหรือยุบก่อนโก่ง', grain: 'คิดว่าเสี้ยนไม้ไปตามความยาว', stream: 'ดูการไหลเป็นภาพได้ แต่ยังไม่แสดงแรงเป็นตัวเลข'
};

/* ---------- numbers in formulas ---------- */
function mtNum(v) { if (!isFinite(v)) return String(v); if (!v) return '0'; const a = Math.abs(v); if (a >= 1e4 || a < 1e-2) { const e = Math.floor(Math.log10(a) + 1e-12), m = +(v / Math.pow(10, e)).toPrecision(3); return m === 1 ? '10^{' + e + '}' : m + '\\times10^{' + e + '}'; } return String(+v.toPrecision(4)); }
const mtF = (f, put, v, u, more) => Object.assign({ f, put, v, u }, more || {});

/* ---------- the grid ----------
   mtGrid(solid, { n: 32, S }) gives { step(ms) -> done?, out }. out: { nx, ny, nz, S, X, Y, Z (planes, m), sub (part number + 1 of every
   small cell), flat (planes that lie in a flat face), h (usual cell, m), L (unit, m), parts, thin: ids of parts thinner than two cells } */
const MT_CELLS = 262144;
function mtPlanes(lo, hi, snap, h, two) {
  const L = hi - lo, P = [lo, hi].concat(snap.filter((x) => x > lo + 1e-6 * L && x < hi - 1e-6 * L)).sort((a, b) => a - b), Q = [P[0]]; for (const x of P) if (x - Q[Q.length - 1] > 1e-5 * L) Q.push(x); Q[Q.length - 1] = hi;
  while (Q.length > 42) { let k = 1, d = 1e99; for (let i = 1; i + 1 < Q.length; i++) if (Q[i + 1] - Q[i - 1] < d) { d = Q[i + 1] - Q[i - 1]; k = i; } Q.splice(k, 1); }
  const out = [lo], least = two && Q.length < 14 ? 2 : 1; for (let i = 1; i < Q.length; i++) { const n = Math.max(least, Math.round((Q[i] - Q[i - 1]) / h)); for (let j = 1; j <= n; j++) out.push(j === n ? Q[i] : Q[i - 1] + (Q[i] - Q[i - 1]) * j / n); } return Float64Array.from(out);
}
function mtGrid(solid, o) {
  o = o || {}; const u = MT_UNIT[solid.unit] || 0.01, parts = solid.parts || [], B = parts.map((q) => MT_G.sgBody(q, 72)), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], snap = [[], [], []], flat = [[], [], []];
  B.forEach((b) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], b.bb[0][i]); hi[i] = Math.max(hi[i], b.bb[1][i]); snap[i].push(b.bb[0][i], b.bb[1][i]); } b.nf.forEach((n, f) => { if (!n) return; for (let i = 0; i < 3; i++) if (Math.abs(n[i]) > 1 - 1e-10) { const v = b.P[b.M.faces[f].loops[0][0]][i]; snap[i].push(v); flat[i].push(v); } }); });
  const D = [0, 1, 2].map((i) => hi[i] - lo[i]), big = Math.max(D[0], D[1], D[2]); let n = Math.max(8, Math.min(128, o.n || 32)), pl = null; for (;;) { pl = [0, 1, 2].map((i) => mtPlanes(lo[i], hi[i], snap[i], big / n, true)); if ((pl[0].length - 1) * (pl[1].length - 1) * (pl[2].length - 1) <= (o.max || MT_CELLS) || n <= 8) break; n = Math.floor(n * 0.94); }
  const nx = pl[0].length - 1, ny = pl[1].length - 1, nz = pl[2].length - 1, S = o.S || 4, sx = nx * S, sy = ny * S, sub = new Uint8Array(sx * sy * nz * S), cen = (P, m) => { const c = new Float64Array(m * S); for (let i = 0; i < m; i++) for (let a = 0; a < S; a++) c[i * S + a] = P[i] + (P[i + 1] - P[i]) * (a + 0.5) / S; return c; }, cx = cen(pl[0], nx), cy = cen(pl[1], ny), cz = cen(pl[2], nz);
  const d = [1, 0, 0], first = (v) => { let a = 0, b = sx; while (a < b) { const m = (a + b) >> 1; if (cx[m] < v) a = m + 1; else b = m; } return a; }, clock = () => (typeof performance === 'object' ? performance.now() : Date.now());
  let K = 0, J = 0; const g = {
    done: 0, get share() { return (K * sy + J) / (sy * nz * S); }, out: null, bodies: B,
    step(ms) {
      const t0 = clock(); let c = 0; while (K < nz * S) {
        const y = cy[J], z = cz[K], w = (K * sy + J) * sx; B.forEach((b, k) => { if (y < b.bb[0][1] || y > b.bb[1][1] || z < b.bb[0][2] || z > b.bb[1][2]) return; for (const [a, e] of b.ray([0, y, z], d)) { const i0 = first(a), i1 = first(e); for (let i = i0; i < i1; i++) sub[w + i] = k + 1; } });
        if (++J === sy) { J = 0; K++; } if (ms > 0 && (++c & 15) === 0 && clock() - t0 > ms) return false;
      }
      const thin = parts.filter((q, k) => { const b = B[k].bb; let v = 0; for (let i = 0; i < 3; i++) { const L = b[1][i] - b[0][i]; if (L < 1.99 * big / n) { let m = 0; for (let j = 0; j + 1 < pl[i].length; j++) if (pl[i][j] >= b[0][i] - 1e-9 && pl[i][j + 1] <= b[1][i] + 1e-9) m++; if (m < 2) v = 1; } } if (q.k === 'tube' && q.r - q.ri < 2 * big / n) v = 1; if (q.t && q.t < 2 * big / n) v = 1; return v; }).map((q) => q.id);
      g.out = { nx, ny, nz, S, X: pl[0].map((v) => v * u), Y: pl[1].map((v) => v * u), Z: pl[2].map((v) => v * u), sub, flat: pl.map((v, i) => Uint8Array.from(v, (x) => (flat[i].some((y) => Math.abs(x - y) < 1e-6 * big) ? 1 : 0))), h: big / n * u, L: u, n, parts: parts.map((q) => q.id), thin }; g.done = 1; return true;
    }
  }; return g;
}
/* ---------- places on the surface ----------
   what: { part, face } a whole face; { part, p: [x, y, z], r } a round patch (figure units); { air: 1, not: [ ... ] } all that touches the
   air; a list of these. Answers points (m), ways out, areas and part numbers, about two to four across a cell */
function mtSpots(solid, g, what) {
  const u = g.L, h = g.h / u, L = Array.isArray(what) ? what : [what], out = { P: [], N: [], A: [], k: [] }, bodies = solid.parts.map((q) => MT_G.sgBody(q, 144));
  const inside = (p, me) => bodies.some((b, k) => k !== me && [0, 1, 2].every((i) => p[i] >= b.bb[0][i] - 1e-9 && p[i] <= b.bb[1][i] + 1e-9) && b.ray(p, [0.5773, 0.5774, 0.57735]).some((s) => s[0] < 0 && s[1] > 0));
  const hit = (w, k, f, p) => solid.parts[k].id === w.part && (w.p ? Math.hypot(p[0] - w.p[0], p[1] - w.p[1], p[2] - w.p[2]) <= w.r && (w.face == null || w.face === f) : w.face === f);
  for (const w of L) bodies.forEach((b, k) => {
    if (!w.air && solid.parts[k].id !== w.part) return; const M = b.M, step = w.air ? h / 2 : w.p ? Math.min(h / 4, w.r / 6) : h / 4;
    M.T.forEach((t, ti) => {
      const f = M.F[ti]; if (!w.air && w.face != null && f !== w.face) return; const a = b.P[t[0]], e = b.P[t[1]], c = b.P[t[2]], U = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], V = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-14) return; for (let i = 0; i < 3; i++) n[i] /= l;
      /* the longest side is halved until all are short */
      const put = (p, A) => { if (w.p && Math.hypot(p[0] - w.p[0], p[1] - w.p[1], p[2] - w.p[2]) > w.r) return; if (w.air) { if (w.not && w.not.some((z) => hit(z, k, f, p))) return; if (bodies.length > 1 && inside([p[0] + n[0] * 1e-4 * h, p[1] + n[1] * 1e-4 * h, p[2] + n[2] * 1e-4 * h], k)) return; } out.P.push(p[0] * u, p[1] * u, p[2] * u); out.N.push(n[0], n[1], n[2]); out.A.push(A * u * u); out.k.push(k); };
      const cut = (a, b, c, A, deep) => { const q = (x, y) => (x[0] - y[0]) * (x[0] - y[0]) + (x[1] - y[1]) * (x[1] - y[1]) + (x[2] - y[2]) * (x[2] - y[2]), ab = q(a, b), bc = q(b, c), ca = q(c, a), l = Math.max(ab, bc, ca); if (l <= step * step * 2.01 || deep > 24) { put([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], A); return; } const half = (x, y) => [(x[0] + y[0]) / 2, (x[1] + y[1]) / 2, (x[2] + y[2]) / 2]; if (l === ab) { const m = half(a, b); cut(a, m, c, A / 2, deep + 1); cut(m, b, c, A / 2, deep + 1); } else if (l === bc) { const m = half(b, c); cut(a, b, m, A / 2, deep + 1); cut(a, m, c, A / 2, deep + 1); } else { const m = half(c, a); cut(a, b, m, A / 2, deep + 1); cut(m, b, c, A / 2, deep + 1); } };
      cut(a, e, c, l / 2, 0);
    });
  });
  return { P: Float64Array.from(out.P), N: Float32Array.from(out.N), A: Float64Array.from(out.A), k: Uint8Array.from(out.k) };
}

/* ---------- the solver: self-contained, runs in a worker from its text (see serve at its end) ---------- */
function mtCore() {
  'use strict';
  const clock = typeof performance === 'object' ? () => performance.now() : () => Date.now(), GM = 1 - Math.SQRT1_2;
  const find = (P, v) => { let a = 0, b = P.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (P[m] <= v) a = m; else b = m; } return a; };
  /* what lies in each cell: once for a grid, whatever the materials */
  function make(m) {
    const { nx, ny, nz, S, X, Y, Z, sub } = m, N = nx * ny * nz, sx = nx * S, sy = ny * S, w = (P, n) => { const h = new Float64Array(n); for (let i = 0; i < n; i++) h[i] = P[i + 1] - P[i]; return h; }, c = (P, n) => { const h = new Float64Array(n); for (let i = 0; i < n; i++) h[i] = (P[i + 1] + P[i]) / 2; return h; };
    const g = { nx, ny, nz, S, X, Y, Z, sub, flat: m.flat, N, hx: w(X, nx), hy: w(Y, ny), hz: w(Z, nz), cx: c(X, nx), cy: c(Y, ny), cz: c(Z, nz), dom: new Uint8Array(N), fill: new Float32Array(N), full: new Uint8Array(N), np: m.np || 40 }, cnt = new Int32Array(256), S3 = S * S * S;
    for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, n++) { let f = 0, b = 0, bc = 0; for (let a = 0; a < S; a++) for (let e = 0; e < S; e++) { let q = ((k * S + a) * sy + j * S + e) * sx + i * S; for (let s = 0; s < S; s++, q++) { const v = sub[q]; if (v) { f++; const t = ++cnt[v]; if (t > bc) { bc = t; b = v; } } } } if (f) { for (let a = 0; a < S; a++) for (let e = 0; e < S; e++) { const q = ((k * S + a) * sy + j * S + e) * sx + i * S; for (let s = 0; s < S; s++) cnt[sub[q + s]] = 0; } g.dom[n] = b; g.fill[n] = f / S3; if (bc === S3) g.full[n] = 1; } }
    return g;
  }
  /* what passes between neighbours. Where only one side of a small face is solid the surface runs through it: it counts half, but not on a
     plane that is a flat face itself. kp: the property of each part + 1 (0 for none). Gx[n]: between n and the next in x */
  function join(g, kp) {
    const { nx, ny, nz, S, N, sub, hx, hy, hz } = g, sx = nx * S, sy = ny * S, H = S >> 1, G = [new Float32Array(N), new Float32Array(N), new Float32Array(N)], W = [new Float32Array(N), new Float32Array(N), new Float32Array(N)], st = [1, sx, sx * sy], cs = [1, nx, nx * ny], h = [hx, hy, hz];
    for (let ax = 0; ax < 3; ax++) {
      const s = st[ax], u = st[(ax + 1) % 3], v = st[(ax + 2) % 3], ha = h[ax], hu = h[(ax + 1) % 3], hv = h[(ax + 2) % 3], at = [0, 0, 0], lim = [nx, ny, nz];
      for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, n++) {
        at[0] = i; at[1] = j; at[2] = k; const half = g.flat[ax][at[ax] + 1] ? 0 : 0.5; if (at[ax] + 1 >= lim[ax] || !g.dom[n] || !g.dom[n + cs[ax]]) continue; const l1 = ha[at[ax]] / S, l2 = ha[at[ax] + 1] / S, q0 = (k * S * sy + j * S) * sx + i * S + (S - 1) * s; let sum = 0, bot = 0, odd = 0;
        /* inside a part nothing needs counting */
        if (g.full[n] && g.full[n + cs[ax]]) { const a = kp[g.dom[n]], b = kp[g.dom[n + cs[ax]]]; if (a > 0 && b > 0) { G[ax][n] = hu[at[(ax + 1) % 3]] * hv[at[(ax + 2) % 3]] / (H * (l1 / a + l2 / b)); W[ax][n] = a < b ? a : b; } continue; }
        for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) {
          let q = q0 + a * u + b * v, k1 = kp[sub[q]], k2 = kp[sub[q + s]]; if (!(k1 > 0) || !(k2 > 0)) { if (half && (!sub[q] || !sub[q + s])) { const w = k1 > 0 ? k1 : k2; if (w > 0) odd += 1 / (H * (l1 + l2) / w); } continue; } let r = l1 / k1 + l2 / k2, lo = k1 < k2 ? k1 : k2;
          for (let t = 1; t < H; t++) { const p = sub[q - t * s], w = sub[q + (1 + t) * s]; if (p) { const x = kp[p]; if (x > 0) k1 = x; else { r = Infinity; break; } } if (w) { const x = kp[w]; if (x > 0) k2 = x; else { r = Infinity; break; } } r += l1 / k1 + l2 / k2; if (k1 < lo) lo = k1; if (k2 < lo) lo = k2; }
          if (r < Infinity) { sum += 1 / r; if (lo > bot) bot = lo; }
        }
        if (sum) { sum += half * odd; G[ax][n] = sum * hu[at[(ax + 1) % 3]] * hv[at[(ax + 2) % 3]] / (S * S); W[ax][n] = bot; }
      }
    } return { G, W };
  }
  /* the places of the surface, gathered cell by cell: area, middle, way out */
  function touch(g, s, kp) {
    const M = new Map(), m = s.A.length, { nx, ny, nz } = g; let lost = 0;
    for (let t = 0; t < m; t++) {
      const x = s.P[3 * t], y = s.P[3 * t + 1], z = s.P[3 * t + 2], a = s.N[3 * t], b = s.N[3 * t + 1], c = s.N[3 * t + 2]; let n = -1;
      for (const w of [0.02, 0.5, 1, 1.5]) { const i0 = find(g.X, x), j0 = find(g.Y, y), k0 = find(g.Z, z), hn = w * (Math.abs(a) * g.hx[i0] + Math.abs(b) * g.hy[j0] + Math.abs(c) * g.hz[k0]), i = find(g.X, x - a * hn), j = find(g.Y, y - b * hn), k = find(g.Z, z - c * hn), q = (k * ny + j) * nx + i; if (g.dom[q] && g.fill[q] > 0.02) { n = q; break; } }
      const kw = kp[s.k[t] + 1]; if (n < 0) { lost += s.A[t]; continue; } let o = M.get(n); if (!o) M.set(n, o = { n, a: 0, p: [0, 0, 0], v: [0, 0, 0], ka: 0 }); const A = s.A[t]; o.a += A; o.p[0] += A * x; o.p[1] += A * y; o.p[2] += A * z; o.v[0] += A * a; o.v[1] += A * b; o.v[2] += A * c; if (kw > 0) o.ka += A * kw;
    }
    for (const o of M.values()) { const l = Math.hypot(o.v[0], o.v[1], o.v[2]) || 1; for (let i = 0; i < 3; i++) { o.p[i] /= o.a; o.v[i] /= l; } o.k = o.ka / o.a; const i = o.n % nx, j = ((o.n / nx) | 0) % ny, k = (o.n / (nx * ny)) | 0; o.d = (o.p[0] - g.cx[i]) * o.v[0] + (o.p[1] - g.cy[j]) * o.v[1] + (o.p[2] - g.cz[k]) * o.v[2]; o.hn = Math.abs(o.v[0]) * g.hx[i] + Math.abs(o.v[1]) * g.hy[j] + Math.abs(o.v[2]) * g.hz[k]; }
    return { L: [...M.values()], lost };
  }
  /* o: { q: 'el' current, 'ht' heat, 'dw' seeping water; k: property of every part (0, null: unknown); c: heat held per m3 of every part;
     bc: [{ t: 'fix', v, z (added per metre of height), s } | { t: 'flux', q (W/m2), s } | { t: 'conv', h, T, s }]; src: W in every cell;
     u0: start; tend: in time, up to then } */
  function setup(g, o) {
    const { nx, ny, nz, N } = g, cs = [1, nx, nx * ny], bc = o.bc || [], P = { g, o, why: '', bc: bc.map(() => ({ q: 0, a: 0 })), it: 0, res: 1, t: 0, frames: [], sum: 0 }, raw = new Float64Array(g.np + 1); for (let i = 0; i < o.k.length; i++) raw[i + 1] = o.k[i] > 0 ? o.k[i] : 0;
    let kp = raw, F = join(g, kp), T1 = null; const fixed = bc.map((b, i) => (b.t === 'fix' ? i : -1)).filter((i) => i >= 0);
    /* the best conductors that join the two contacts: from the best one down, until there is a way */
    if (o.q !== 'ht' && fixed.length >= 2) {
      const T0 = T1 = bc.map((b) => touch(g, b.s, kp)), vals = [...new Set([].concat(...F.W.map((w) => { const s = new Set(); for (let i = 0; i < N; i++) if (w[i]) s.add(w[i]); return [...s]; })))].sort((a, b) => b - a), up = new Int32Array(N + bc.length).map((_, i) => i), root = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
      let way = 0; const A = N + fixed[0], B = N + fixed[1]; for (const v of vals.length ? vals : [...new Set(raw)].filter((x) => x > 0).sort((a, b) => b - a)) { for (let ax = 0; ax < 3; ax++) { const w = F.W[ax]; for (let i = 0; i < N; i++) if (w[i] === v) { const a = root(i), b = root(i + cs[ax]); if (a !== b) up[a] = b; } } T0.forEach((t, i) => { for (const c of t.L) if (c.k >= v * 0.999) { const a = root(c.n), b = root(N + i); if (a !== b) up[a] = b; } }); if (root(A) === root(B)) { way = v; break; } }
      if (!way) { P.why = 'nopath'; return P; } P.way = way;
      /* what conducts a hundred thousand times worse than the way itself is left out; a million times better counts as a million */
      const k2 = raw.map((v) => (v < way * 1e-5 ? 0 : v > way * 1e6 ? way * 1e6 : v)); P.left = []; P.cap = 0; raw.forEach((v, i) => { if (v && !k2[i]) P.left.push(i - 1); if (v > k2[i] && k2[i]) P.cap = 1; }); if (P.left.length || P.cap) { kp = k2; F = join(g, kp); T1 = null; }
    }
    P.kp = kp; P.G = F.G; const u = P.u = new Float64Array(N).fill(NaN), hold = P.hold = new Uint8Array(N), T = P.T = T1 || bc.map((b) => touch(g, b.s, kp)), G = F.G, fx = new Map();
    /* wall links: [cell, conductance, value, which] */
    const wall = P.wall = [], src = P.src = new Float64Array(N); if (o.src) for (let i = 0; i < N; i++) src[i] = o.src[i] || 0; let ref = false;
    T.forEach((t, b) => { const B = bc[b], val = (c) => B.v + (B.z || 0) * c.p[2]; for (const c of t.L) {
      P.bc[b].a += c.a; if (B.t === 'flux') { src[c.n] += B.q * c.a; continue; } if (!(c.k > 0)) continue; ref = true; if (B.t === 'conv') { wall.push([c.n, c.a / (1 / B.h + Math.max(0, c.d) / c.k), B.T, b]); continue; }
      if (c.d >= 0.25 * c.hn) wall.push([c.n, c.k * c.a / c.d, val(c), b]); else if (hold[c.n]) P.why = 'thin'; else { hold[c.n] = 1; u[c.n] = val(c); fx.set(c.n, [c, b]); }
    } }); P.fx = fx;
    if (P.why) return P; if (!ref && !(o.tend > 0)) { P.why = 'noref'; return P; }
    /* a cell whose middle is at the surface or outside it holds the value of the surface; what goes on to its neighbour is measured from the surface */
    for (const [n, [c, b]] of fx) { const at = [n % nx, ((n / nx) | 0) % ny, (n / (nx * ny)) | 0], H = [g.hx, g.hy, g.hz]; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const q = at[ax] + s; if (q < 0 || q >= H[ax].length) continue; const m = n + s * cs[ax], e = s > 0 ? n : m; if (!G[ax][e]) continue; const l = (H[ax][at[ax]] + H[ax][q]) / 2, w = -s * c.v[ax]; if (hold[m]) { if (fx.has(m) && fx.get(m)[1] !== b) { P.why = 'thin'; return P; } G[ax][e] = 0; continue; } G[ax][e] *= w > 0.02 ? l * w / Math.max(0.25 * c.hn, c.d + l * w) : 0; } }
    /* cells that any known value can reach; the others are not part of it */
    const on = P.on = new Uint8Array(N), Q = new Int32Array(N); let a = 0, z = 0; const put = (n) => { if (!on[n]) { on[n] = 1; Q[z++] = n; } }; for (const w of wall) put(w[0]); for (const n of fx.keys()) put(n); if (!ref || o.tend > 0) for (let i = 0; i < N; i++) if (g.dom[i] && kp[g.dom[i]] > 0) put(i);
    while (a < z) { const n = Q[a++]; for (let ax = 0; ax < 3; ax++) { if (G[ax][n]) put(n + cs[ax]); const m = n - cs[ax]; if (m >= 0 && G[ax][m]) put(m); } }
    /* the unknowns in order, each with its three neighbours before it */
    const no = new Int32Array(N).fill(-1); let m = 0; for (let i = 0; i < N; i++) if (on[i] && !hold[i]) no[i] = m++; P.no = no; P.m = m; P.ix = new Int32Array(m); for (let i = 0; i < N; i++) if (no[i] >= 0) P.ix[no[i]] = i;
    const lx = P.lx = [0, 1, 2].map(() => new Int32Array(m).fill(-1)), lg = P.lg = [0, 1, 2].map(() => new Float32Array(m)), D = P.D = new Float64Array(m), b = P.b = new Float64Array(m); P.fl = [];
    for (let i = 0; i < m; i++) { const n = P.ix[i]; b[i] += src[n]; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const q = s > 0 ? n + cs[ax] : n - cs[ax], e = s > 0 ? n : q; if (e < 0 || !G[ax][e]) continue; const w = G[ax][e]; D[i] += w; if (hold[q]) { b[i] += w * u[q]; P.fl.push([i, w, u[q], fx.get(q)[1]]); } else if (s < 0) { lx[ax][i] = no[q]; lg[ax][i] = w; } } }
    for (const [n, w, v, k] of wall) { const i = no[n]; if (i < 0) continue; D[i] += w; b[i] += w * v; P.fl.push([i, w, v, k]); }
    P.x = new Float64Array(m); P.r = new Float64Array(m); P.p = new Float64Array(m); P.z = new Float64Array(m); P.q = new Float64Array(m); P.e = new Float64Array(m); P.D2 = D;
    if (o.tend > 0) {
      const C = P.C = new Float64Array(m), { S, sub } = g, sx = nx * S, sy = ny * S; P.noC = 0; for (let t = 0; t < m; t++) { const n = P.ix[t], i = n % nx, j = ((n / nx) | 0) % ny, k = (n / (nx * ny)) | 0, V = g.hx[i] * g.hy[j] * g.hz[k] / (S * S * S); for (let a = 0; a < S; a++) for (let e = 0; e < S; e++) { const q = ((k * S + a) * sy + j * S + e) * sx + i * S; for (let s = 0; s < S; s++) { const v = sub[q + s]; if (v) { const c = o.c[v - 1]; if (c > 0) C[t] += c * V; else P.noC = 1; } } } if (!(C[t] > 0)) C[t] = 1e-30; }
      if (P.noC) { P.why = 'unknown'; return P; } let dt = 1e99; for (let i = 0; i < m; i++) if (D[i] > 0) dt = Math.min(dt, C[i] / D[i]); const u0 = o.u0 || 0; for (let i = 0; i < m; i++) P.x[i] = typeof u0 === 'number' ? u0 : u0[P.ix[i]]; P.un = P.x.slice(); P.y1 = new Float64Array(m); P.b0 = b; P.dt = Math.max(3 * dt, o.tend * 1e-6); P.top = o.tend / (o.steps || 60); P.D2 = new Float64Array(m); P.rhs = new Float64Array(m); P.stage = 0; P.t = 0; P.in = 0;
    } else { let s = 0, w = 0; for (const [, g1, v] of P.fl) { s += g1 * v; w += g1; } P.x.fill(w ? s / w : 0); }
    P.scale = Math.max(1e-300, Math.sqrt(P.fl.reduce((s, [, w, v]) => Math.max(s, w * w * v * v), 0))); return P;
  }
  /* modified incomplete Cholesky: the sum of what is dropped stays on the diagonal */
  function pre(P) {
    const { m, lx, lg, D2: D, e } = P, [ax, ay, az] = lx, [gx, gy, gz] = lg, U = [new Float32Array(m), new Float32Array(m), new Float32Array(m)], tau = P.plain ? 0 : 0.97; for (let i = 0; i < m; i++) { if (ax[i] >= 0) U[0][ax[i]] = gx[i]; if (ay[i] >= 0) U[1][ay[i]] = gy[i]; if (az[i] >= 0) U[2][az[i]] = gz[i]; }
    for (let i = 0; i < m; i++) { let d = D[i]; for (let a = 0; a < 3; a++) { const l = lx[a][i]; if (l < 0) continue; const w = lg[a][i], q = w * e[l] * e[l]; d -= w * q + tau * q * (U[(a + 1) % 3][l] + U[(a + 2) % 3][l]); } if (!(d > 0.2 * D[i])) d = D[i]; e[i] = 1 / Math.sqrt(d || 1); }
  }
  function apply(P) { /* z = M^-1 r */
    const { m, lx, lg, e, r, z } = P, [ax, ay, az] = lx, [gx, gy, gz] = lg; for (let i = 0; i < m; i++) { let t = r[i], l = ax[i]; if (l >= 0) t += gx[i] * e[l] * z[l]; l = ay[i]; if (l >= 0) t += gy[i] * e[l] * z[l]; l = az[i]; if (l >= 0) t += gz[i] * e[l] * z[l]; z[i] = t * e[i]; }
    for (let i = m - 1; i >= 0; i--) { const t = z[i] * e[i]; z[i] = t; let l = ax[i]; if (l >= 0) z[l] += gx[i] * t * e[l]; l = ay[i]; if (l >= 0) z[l] += gy[i] * t * e[l]; l = az[i]; if (l >= 0) z[l] += gz[i] * t * e[l]; }
  }
  function mul(P, x, y) { const { m, lx, lg, D2: D } = P, [ax, ay, az] = lx, [gx, gy, gz] = lg; for (let i = 0; i < m; i++) { const v = x[i]; let t = D[i] * v, l = ax[i]; if (l >= 0) { t -= gx[i] * x[l]; y[l] -= gx[i] * v; } l = ay[i]; if (l >= 0) { t -= gy[i] * x[l]; y[l] -= gy[i] * v; } l = az[i]; if (l >= 0) { t -= gz[i] * x[l]; y[l] -= gz[i] * v; } y[i] = t; } }
  const dot = (a, b, m) => { let s = 0; for (let i = 0; i < m; i++) s += a[i] * b[i]; return s; };
  function begin(P, b) { const { m, x, r, z, p, q } = P; mul(P, x, q); let bb = 0; for (let i = 0; i < m; i++) { r[i] = b[i] - q[i]; bb += b[i] * b[i]; } P.bn = Math.sqrt(bb) || 1; apply(P); p.set(z); P.rz = dot(r, z, m); P.res = Math.sqrt(dot(r, r, m)) / P.bn; P.k = 0; P.best = P.res; }
  /* one step of conjugate gradients; true when done */
  function iter(P, tol) { if (P.res <= tol) return true; const { m, x, r, z, p, q } = P; mul(P, p, q); const pq = dot(p, q, m); if (!(pq > 0)) return true; const a = P.rz / pq; for (let i = 0; i < m; i++) { x[i] += a * p[i]; r[i] -= a * q[i]; } P.res = Math.sqrt(dot(r, r, m)) / P.bn; P.it++; P.k++; if (P.res <= tol || P.k > 4000) return true; apply(P); const n = dot(r, z, m), b = n / P.rz; P.rz = n; for (let i = 0; i < m; i++) p[i] = z[i] + b * p[i]; return false; }
  const flows = (P, x, w) => { let s = 0; for (const [i, g, v, k] of P.fl) { const f = g * (v - x[i]) * w; if (k >= 0) P.bc[k].e = (P.bc[k].e || 0) + f; s += f; } return s; };
  /* goes on for ms milliseconds; true when finished */
  function run(P, ms, one) {
    if (P.why || P.over) return true; const t0 = clock(), late = () => ms > 0 && clock() - t0 > ms, o = P.o; if (!P.m) { P.over = 1; return true; }
    if (!(o.tend > 0)) { const tol = o.tol || 1e-10; if (!P.on1) { P.on1 = 1; pre(P); begin(P, P.b); } while (!iter(P, tol)) if (late()) return false; P.over = 1; return true; }
    const { m, x, un, y1, rhs, C, b0 } = P, tol = o.tol || 1e-7;
    for (;;) {
      if (P.stage === 0) { if (P.t >= o.tend * (1 - 1e-9)) { P.over = 1; return true; } let dt = Math.min(P.dt, P.top, o.tend - P.t); if (o.tend - P.t - dt < 0.2 * dt) dt = o.tend - P.t; const gd = GM * dt; if (gd !== P.gd) { P.gd = gd; for (let i = 0; i < m; i++) P.D2[i] = P.D[i] + C[i] / gd; pre(P); } P.dn = dt; for (let i = 0; i < m; i++) rhs[i] = C[i] / gd * un[i] + b0[i]; begin(P, rhs); P.stage = 1; }
      while (!iter(P, tol)) if (late()) return false;
      if (P.stage === 1) { y1.set(x); const gd = P.gd, dt = P.dn, w = (1 - GM) * dt / gd; for (let i = 0; i < m; i++) rhs[i] = C[i] / gd * (un[i] + w * (y1[i] - un[i])) + b0[i]; begin(P, rhs); P.stage = 2; continue; }
      let s = 0; for (let i = 0; i < m; i++) s += P.src[P.ix[i]]; P.in += P.dn * s + flows(P, y1, (1 - GM) * P.dn) + flows(P, x, GM * P.dn); un.set(x); P.t += P.dn; P.dt = P.dn * (o.grow || 1.25); P.stage = 0; if (o.probe) P.frames.push([P.t].concat(o.probe.map((p) => at(P, p)))); if (one || late()) return false;
    }
  }
  /* the value at a cell of the whole grid */
  function whole(P) { const { u, ix, m, x } = P, y = P.o.tend > 0 ? P.un : x; for (let i = 0; i < m; i++) u[ix[i]] = y[i]; return u; }
  function slope(P, n) { const { g, u, G } = P, { nx, ny, nz } = g, i = n % nx, j = ((n / nx) | 0) % ny, k = (n / (nx * ny)) | 0, I = [i, j, k], c = [g.cx, g.cy, g.cz], cs = [1, nx, nx * ny], L = [nx, ny, nz], s = [0, 0, 0]; for (let a = 0; a < 3; a++) { let t = 0, w = 0; if (I[a] + 1 < L[a] && G[a][n]) { const d = c[a][I[a] + 1] - c[a][I[a]]; t += G[a][n] * d * (u[n + cs[a]] - u[n]) / d; w += G[a][n] * d; } const m = n - cs[a]; if (I[a] && G[a][m]) { const d = c[a][I[a]] - c[a][I[a] - 1]; t += G[a][m] * d * (u[n] - u[m]) / d; w += G[a][m] * d; } s[a] = w ? t / w : 0; } return s; }
  /* the value at a place (m): of its cell and the slope there; null outside */
  function at(P, p) { const g = P.g; whole(P); const i = find(g.X, p[0]), j = find(g.Y, p[1]), k = find(g.Z, p[2]); let n = (k * g.ny + j) * g.nx + i; if (!(P.on && P.on[n])) { n = -1; let bd = 1e99; for (let c = Math.max(0, k - 2); c <= Math.min(g.nz - 1, k + 2); c++) for (let b = Math.max(0, j - 2); b <= Math.min(g.ny - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(g.nx - 1, i + 2); a++) { const q = (c * g.ny + b) * g.nx + a; if (!P.on[q]) continue; const d = (g.cx[a] - p[0]) ** 2 + (g.cy[b] - p[1]) ** 2 + (g.cz[c] - p[2]) ** 2; if (d < bd) { bd = d; n = q; } } if (n < 0) return null; } const s = slope(P, n), a = n % g.nx, b = ((n / g.nx) | 0) % g.ny, c = (n / (g.nx * g.ny)) | 0; return P.u[n] + s[0] * (p[0] - g.cx[a]) + s[1] * (p[1] - g.cy[b]) + s[2] * (p[2] - g.cz[c]); }
  /* totals: what goes in at each place (A, W, m3/s), how well in and out agree */
  function sums(P) { const y = P.o.tend > 0 ? P.un : P.x; for (const b of P.bc) b.q = 0; let s = 0, a = 0; for (const [i, g, v, k] of P.fl) { const f = g * (v - y[i]); P.bc[k].q += f; } for (let k = 0; k < P.bc.length; k++) { const B = P.o.bc[k]; if (B.t === 'flux') P.bc[k].q = B.q * P.bc[k].a; } let src = 0; for (let i = 0; i < P.m; i++) src += P.src[P.ix[i]]; const fl = P.o.bc.reduce((t, B, k) => t + (B.t === 'flux' ? P.bc[k].q : 0), 0); s = src - fl; for (const b of P.bc) { s += b.q; a = Math.max(a, Math.abs(b.q)); } return { q: P.bc.map((b) => b.q), area: P.bc.map((b) => b.a), off: a ? Math.abs(s) / a : 0 }; }
  /* pictures: 'u' the value, 'j' how much passes per area, 'w' heat made there per volume, 'jv' its three parts. Cells beside the solid get
     the value of their neighbours, so a face can be painted by reading between cells */
  function field(P, want, raw) {
    const { g, G } = P, { N, nx, ny } = g, u = whole(P), out = new Float32Array(want === 'jv' ? 3 * N : N).fill(NaN), cs = [1, nx, nx * ny]; if (want === 'w') { const w = joule(P); for (let i = 0; i < N; i++) if (P.on[i]) { const a = i % nx, b = ((i / nx) | 0) % ny, c = (i / (nx * ny)) | 0; out[i] = w[i] / (g.hx[a] * g.hy[b] * g.hz[c] * Math.max(0.05, g.fill[i])); } }
    else for (let i = 0; i < N; i++) if (P.on[i]) { if (want === 'u') out[i] = u[i]; else { const s = slope(P, i), k = P.kp[g.dom[i]]; if (want === 'jv') for (let a = 0; a < 3; a++) out[3 * i + a] = -k * s[a]; else out[i] = k * Math.hypot(s[0], s[1], s[2]); } }
    if (raw || want === 'jv') return out; for (let t = 0; t < 2; t++) { const add = []; for (let i = 0; i < N; i++) if (out[i] !== out[i]) { let s = 0, c = 0; const a = i % nx, b = ((i / nx) | 0) % ny, e = (i / (nx * ny)) | 0, I = [a, b, e], L = [nx, ny, g.nz]; for (let x = 0; x < 3; x++) { if (I[x] + 1 < L[x]) { const v = out[i + cs[x]]; if (v === v) { s += v; c++; } } if (I[x]) { const v = out[i - cs[x]]; if (v === v) { s += v; c++; } } } if (c) add.push(i, s / c); } for (let k = 0; k < add.length; k += 2) out[add[k]] = add[k + 1]; } return out;
  }
  /* heat made in every cell by the current, W: all of it together is voltage times current */
  function joule(P) { const { g, G } = P, { N, nx, ny } = g, u = whole(P), cs = [1, nx, nx * ny], w = new Float64Array(N); for (let a = 0; a < 3; a++) for (let i = 0; i < N; i++) { const q = G[a][i]; if (!q || !P.on[i] || !P.on[i + cs[a]]) continue; const d = u[i] - u[i + cs[a]], h = q * d * d; if (P.hold[i]) w[i + cs[a]] += h; else if (P.hold[i + cs[a]]) w[i] += h; else { w[i] += h / 2; w[i + cs[a]] += h / 2; } } for (const [n, c, v] of P.wall) { const d = v - u[n]; w[n] += c * d * d; } return w; }
  /* heat held above the start, J */
  function held(P) { const u0 = P.o.u0 || 0; let s = 0; for (let i = 0; i < P.m; i++) s += P.C[i] * (P.un[i] - (typeof u0 === 'number' ? u0 : u0[P.ix[i]])); return s; }

  /* ---------- the same in a worker or in the page: one message in, at most one out ----------
     { op: 'grid', id, ...mtGrid().out }          { op: 'job', id, job, q, k, c, bc, tend, u0, probe, joule: heat the job made here }
     { op: 'run', id, job, ms, want: ['u', 'j'], look: 1 pictures also on the way, one: 1 at most one step } -> { id, job, done, why, q, off, res, it, t, frames, f: { u, j } }
     { op: 'stop', id, job }                      { op: 'free', id } */
  const ALL = new Map();
  function serve(m) {
    if (m.op === 'grid') { ALL.set(m.id, { g: make(m), J: new Map() }); return null; } if (m.op === 'free') { ALL.delete(m.id); return null; } const a = ALL.get(m.id); if (!a) return m.op === 'run' ? { id: m.id, job: m.job, lost: 1 } : null;
    if (m.op === 'job') { const o = Object.assign({}, m); if (m.joule != null) { const e = a.J.get(m.joule); if (e && e.over) o.src = joule(e); } if (a.J.size > 3) a.J.delete(a.J.keys().next().value); a.J.set(m.job, setup(a.g, o)); return null; } if (m.op === 'stop') { a.J.delete(m.job); return null; }
    const P = a.J.get(m.job); if (!P) return m.op === 'run' ? { id: m.id, job: m.job, lost: 1 } : null; const t0 = clock(), done = run(P, m.ms > 0 ? m.ms : 0, m.one), out = { id: m.id, job: m.job, done, why: P.why, res: P.res, it: P.it, t: P.t, way: P.way || 0, left: P.left || [], frames: P.frames.splice(0), q: [], off: 0, f: {}, ms: 0 };
    if (!P.why && (done || P.o.tend > 0)) { const s = sums(P); out.q = s.q; out.off = s.off; out.area = s.area; if (done || m.look) for (const w of m.want || []) out.f[w] = field(P, w); } out.ms = clock() - t0; return out;
  }
  return { make, join, setup, run, at, sums, field, joule, held, whole, serve };
}
/* what to give to postMessage so that nothing is copied */
const mtCarry = (r) => Object.keys((r && r.f) || {}).map((k) => r.f[k].buffer);
/* the value of a picture f at a place of the surface or a section (m), read between the cells around it; NaN where nothing is */
function mtAt(g, f, p) {
  const ax = [[g.X, g.nx], [g.Y, g.ny], [g.Z, g.nz]], I = [], W = []; for (let a = 0; a < 3; a++) { const [P, n] = ax[a], c = (i) => (P[i] + P[i + 1]) / 2; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m] <= p[a]) lo = m; else hi = m; } let i = p[a] < c(lo) ? lo - 1 : lo; i = Math.max(0, Math.min(n - 2, i)); if (n < 2) { I.push(0); W.push(0); continue; } I.push(i); W.push(Math.max(-0.5, Math.min(1.5, (p[a] - c(i)) / (c(i + 1) - c(i))))); }
  let s = 0, w = 0; for (let e = 0; e < 8; e++) { const i = I[0] + (e & 1), j = I[1] + ((e >> 1) & 1), k = I[2] + (e >> 2); if (i >= g.nx || j >= g.ny || k >= g.nz) continue; const v = f[(k * g.ny + j) * g.nx + i], q = (e & 1 ? W[0] : 1 - W[0]) * (e & 2 ? W[1] : 1 - W[1]) * (e & 4 ? W[2] : 1 - W[2]); if (v !== v) continue; s += q * v; w += q; } return Math.abs(w) > 0.05 ? s / w : NaN;
}
/* the property of every part for a kind of test. mats: { part id: material }, else the part's own m. wet: true or false */
function mtPick(solid, q, o) {
  o = o || {}; const miss = [], fl = mtFlu(o.fluid), id = (p) => (o.mats && o.mats[p.id]) || (typeof p.m === 'string' ? p.m : p.m && typeof p.m === 'object' && typeof p.m.k === 'string' ? p.m.k : '') || o.def || 'steel', k = [], c = [];
  for (const p of solid.parts) { const m = id(p), own = o.own && o.own[p.id] > 0 ? o.own[p.id] : 0; let v = null; /* own: a value of ours, typed: ohm m, W/(m K) or m2 */ if (own) v = q === 'el' ? 1 / own : q === 'ht' ? own : own / fl.mu; else if (q === 'el') { const r = mtProp(m, 'r', o.wet); v = r > 0 ? 1 / r : null; } else if (q === 'ht') v = mtProp(m, 'k'); else { v = o.K && o.K[p.id] > 0 ? o.K[p.id] : mtProp(m, 'K'); if (v != null) v /= fl.mu; } if (v == null) miss.push(p.id); k.push(v || 0); const d = mtProp(m, 'd'), s = mtProp(m, 'c'); c.push(d && s ? d * s : 0); } return { k, c, miss };
}

/* ---------- formulas first, where the shape allows ---------- */
/* a bar between its two ends. q: 'el' ohm, 'ht' K/W, 'dw' Pa s/m3 */
function mtBar(q, L, A, prop) {
  if (!(L > 0) || !(A > 0) || !(prop > 0)) return null; const n = mtNum;
  if (q === 'el') return mtF('R=\\dfrac{\\rho L}{A}', '\\dfrac{(' + n(prop) + ')(' + n(L) + ')}{' + n(A) + '}', prop * L / A, 'Ω'); if (q === 'ht') return mtF('R_{th}=\\dfrac{L}{kA}', '\\dfrac{' + n(L) + '}{(' + n(prop) + ')(' + n(A) + ')}', L / prop / A, 'K/W');
  return null;
}
/* layers one behind the other: [[thickness m, k], ...], area m2, films [h inside, h outside] W/(m2 K) */
function mtLayers(L, A, films) { if (!L.length || !(A > 0) || L.some((l) => !(l[0] > 0) || !(l[1] > 0))) return null; const f = (films || []).filter((h) => h > 0), r = L.map((l) => l[0] / l[1]).concat(f.map((h) => 1 / h)), R = r.reduce((a, b) => a + b, 0); return mtF('R=\\dfrac{1}{A}\\left(' + (f.length ? '\\sum\\dfrac{1}{h}+' : '') + '\\sum\\dfrac{L_i}{k_i}\\right)', '\\dfrac{1}{' + mtNum(A) + '}\\left(' + f.map((h) => '\\dfrac{1}{' + mtNum(h) + '}').concat(L.map((l) => '\\dfrac{' + mtNum(l[0]) + '}{' + mtNum(l[1]) + '}')).join('+') + '\\right)', R / A, 'K/W', { m2: R, each: r, U: 1 / R }); }
/* from the inside of a tube to its outside. prop: k, or 1 / resistivity */
function mtShell(q, a, b, L, prop) { if (!(a > 0) || !(b > a) || !(L > 0) || !(prop > 0)) return null; const s = q === 'el' ? '\\sigma' : 'k'; return mtF('R=\\dfrac{\\ln(r_2/r_1)}{2\\pi ' + s + 'L}', '\\dfrac{\\ln(' + mtNum(b) + '/' + mtNum(a) + ')}{2\\pi(' + mtNum(prop) + ')(' + mtNum(L) + ')}', Math.log(b / a) / (2 * Math.PI * prop * L), q === 'el' ? 'Ω' : 'K/W'); }
/* water or another fluid seeping: K m2, dp Pa. wet false: how long until it comes through */
function mtDarcy(K, A, L, dp, fluid, o) {
  o = o || {}; const f = mtFlu(fluid), hk = K * f.rho * MT_g / f.mu; if (K === 0) return { v: 0, u: 'm³/s', state: 'solid', th: MT_TH.solid }; if (!(K > 0) || !(A > 0) || !(L > 0)) return { v: null, state: 'unknown', th: MT_TH.unknown }; const Q = K * A * dp / (f.mu * L), v = Q / A;
  /* a grain Reynolds number over about one: the law no longer holds; sqrt(K) stands for the size of a pore */
  const Re = f.rho * Math.abs(v) * Math.sqrt(K) / f.mu, state = hk < 1e-9 && !f.gas ? 'tight' : o.wet === false ? 'dry' : 'wet';
  return mtF('Q=\\dfrac{KA\\,\\Delta p}{\\mu L}', '\\dfrac{(' + mtNum(K) + ')(' + mtNum(A) + ')(' + mtNum(dp) + ')}{(' + mtNum(f.mu) + ')(' + mtNum(L) + ')}', Q, 'm³/s', { speed: v, hk, Re, ok: Re < 0.1, state, th: MT_TH[state], fill: o.p > 0 && Q ? o.p * A * L / Math.abs(Q) : null, fluid: f.id });
}
/* flow in a round pipe: r, L m, dp Pa. Laminar and developed, or no number */
function mtPoise(r, L, dp, fluid) {
  const f = mtFlu(fluid); if (!(r > 0) || !(L > 0)) return null; const Q = Math.PI * Math.pow(r, 4) * dp / (8 * f.mu * L), v = Q / (Math.PI * r * r), Re = f.rho * Math.abs(v) * 2 * r / f.mu, Le = 0.06 * Re * 2 * r, why = Re > 2000 ? 'turb' : Le > 0.1 * L ? 'short' : 'fine', ok = why === 'fine';
  return mtF('Q=\\dfrac{\\pi r^4\\Delta p}{8\\mu L}', '\\dfrac{\\pi(' + mtNum(r) + ')^4(' + mtNum(dp) + ')}{8(' + mtNum(f.mu) + ')(' + mtNum(L) + ')}', ok ? Q : null, 'm³/s', { speed: ok ? v : null, max: ok ? 2 * v : null, Re, Le, ok, why, th: MT_TH[why], lim: 2000 * f.mu * 8 * f.mu * L / (2 * f.rho * Math.pow(r, 3)), fluid: f.id });
}
/* the open ways through a part: [{ r (m), L (m), round }] : the bore of a tube, holes of a pulled up drawing, the inside of a bent pipe */
function mtWays(q, unit) {
  const u = MT_UNIT[unit] || 0.01, out = []; if (q.k === 'tube') out.push({ r: q.ri * u, L: q.h * u, round: 1 }); if ((q.k === 'ext' || q.k === 'swp') && q.hs) for (const l of q.hs) { const L = (q.k === 'ext' ? q.h : q.pl) * u; if (!Array.isArray(l) && Math.abs(l.a - l.b) < 1e-3 * l.a) out.push({ r: l.a * u, L, round: 1 }); else out.push({ r: null, L, round: 0 }); } return out;
}
/* which formula fits the thing between two faces A and B ({ part, face }) ? { R, how } or null: then the grid */
function mtClosed(solid, q, A, B, o) {
  const u = MT_UNIT[solid.unit] || 0.01, P = solid.parts, pk = mtPick(solid, q, o), one = P.length === 1 ? P[0] : null; if (pk.k.some((v) => !(v > 0)) || !A || !B || A.p || B.p || A.face == null || B.face == null) return null; const bod = P.map((p) => MT_G.sgBody(p, 72)), i = P.findIndex((p) => p.id === A.part), j = P.findIndex((p) => p.id === B.part); if (i < 0 || j < 0) return null; const a = bod[i].nf[A.face], b = bod[j].nf[B.face];
  if (one && one.k === 'tube' && !a && !b && A.face !== B.face) return mtShell(q, one.ri * u, one.r * u, one.h * u, pk.k[0]); if (!a || !b || a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > -1 + 1e-9) return null;
  if (one) { const same = ['cyl', 'prism', 'tube', 'ext'].includes(one.k), z = Math.abs(bod[0].ldir(a)[2]); if (one.k !== 'box' && !(same && z > 1 - 1e-9)) return null; const p = bod[0].P[bod[0].M.faces[A.face].loops[0][0]], r = bod[0].P[bod[0].M.faces[B.face].loops[0][0]], L = Math.abs((p[0] - r[0]) * a[0] + (p[1] - r[1]) * a[1] + (p[2] - r[2]) * a[2]) * u, Ar = MT_G.sgVol(one) * u * u * u / L; return q === 'el' ? mtBar('el', L, Ar, 1 / pk.k[0]) : q === 'ht' ? mtBar('ht', L, Ar, pk.k[0]) : null; }
  /* boxes in a row, all of one cross-section, each touching the next */
  if (!P.every((p) => p.k === 'box' && p.rot.every((x) => x % 90 === 0)) || q === 'dw') return null; const ax = [0, 1, 2].find((k) => Math.abs(a[k]) > 0.99), S = bod.map((x, k) => ({ k, lo: x.bb[0][ax], hi: x.bb[1][ax], c: [0, 1, 2].filter((m) => m !== ax).map((m) => [x.bb[0][m], x.bb[1][m]]).flat() })).sort((x, y) => x.lo - y.lo), e = 1e-6 * (S[S.length - 1].hi - S[0].lo); for (let k = 1; k < S.length; k++) if (Math.abs(S[k].lo - S[k - 1].hi) > e || S[k].c.some((v, m) => Math.abs(v - S[0].c[m]) > e)) return null; if (!((S[0].k === i && S[S.length - 1].k === j) || (S[0].k === j && S[S.length - 1].k === i))) return null;
  const Ar = (S[0].c[1] - S[0].c[0]) * (S[0].c[3] - S[0].c[2]) * u * u, f = mtLayers(S.map((s) => [(s.hi - s.lo) * u, pk.k[s.k]]), Ar); if (f && q === 'el') { f.f = 'R=\\dfrac{1}{A}\\sum\\rho_i L_i'; f.put = '\\dfrac{1}{' + mtNum(Ar) + '}\\left(' + S.map((s) => '(' + mtNum(1 / pk.k[s.k]) + ')(' + mtNum((s.hi - s.lo) * u) + ')').join('+') + '\\right)'; f.u = 'Ω'; } return f;
}

/* ---------- mass, balance, floating ----------
   g: mtGrid().out; mats as in mtPick. Hollow things that are open at the top keep the water out until it reaches the rim */
function mtBody(solid, g, o) {
  o = o || {}; const { nx, ny, nz, S, X, Y, Z, sub } = g, id = solid.parts.map((p) => (o.mats && o.mats[p.id]) || (typeof p.m === 'string' ? p.m : p.m && p.m.k) || o.def || 'steel'), rho = id.map((m, i) => (o.rho && o.rho[solid.parts[i].id] > 0 ? o.rho[solid.parts[i].id] : mtProp(m, 'd'))), miss = solid.parts.filter((p, i) => !(rho[i] > 0)).map((p) => p.id), sx = nx * S, sy = ny * S, f = mtFlu(o.fluid), N = nx * ny * nz, V = new Float64Array(N), part = new Float64Array(solid.parts.length), c = [0, 0, 0]; let M = 0, vol = 0, low = 1e99;
  const mid = (P, i, a) => P[i] + (P[i + 1] - P[i]) * (a + 0.5) / S, foot = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const dv = (X[i + 1] - X[i]) * (Y[j + 1] - Y[j]) * (Z[k + 1] - Z[k]) / (S * S * S), n = (k * ny + j) * nx + i; for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) { let q = ((k * S + a) * sy + j * S + b) * sx + i * S; for (let s = 0; s < S; s++, q++) { const p = sub[q]; if (!p) continue; const m = dv * (rho[p - 1] || 0); V[n] += dv; part[p - 1] += dv; M += m; c[0] += m * mid(X, i, s); c[1] += m * mid(Y, j, b); c[2] += m * mid(Z, k, a); if (k * S + a < 1) { foot.push([X[i] + (X[i + 1] - X[i]) * s / S, Y[j] + (Y[j + 1] - Y[j]) * b / S], [X[i] + (X[i + 1] - X[i]) * (s + 1) / S, Y[j] + (Y[j + 1] - Y[j]) * (b + 1) / S]); low = Z[0]; } } } vol += V[n]; }
  /* parts that do not overlap have their exact volumes; the grid only says where they are */
  const u3 = Math.pow(g.L, 3), ex = solid.parts.map((q) => MT_G.sgVol(q) * u3), se = ex.reduce((a, b) => a + b, 0), clean = ex.length === 1 || Math.abs(se - vol) < 0.03 * vol, com = c.map((x) => x / (M || 1)), mass = miss.length ? null : clean ? ex.reduce((s, v, i) => s + v * rho[i], 0) : M, out = { mass, vol: clean ? se : vol, com, miss, dens: mass == null ? null : mass / (clean ? se : vol) };
  if (miss.length) { out.th = MT_TH.unknown; return out; }
  /* standing on level ground: how far it can lean before it falls: from the middle of mass to the nearest edge of the foot */
  { const P = foot.sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (L) => { const H = []; for (const p of L) { while (H.length > 1 && (H[H.length - 1][0] - H[H.length - 2][0]) * (p[1] - H[H.length - 2][1]) - (H[H.length - 1][1] - H[H.length - 2][1]) * (p[0] - H[H.length - 2][0]) <= 0) H.pop(); H.push(p); } H.pop(); return H; }, H = half(P).concat(half(P.slice().reverse())); let d = 1e99; H.forEach((a, i) => { const b = H[(i + 1) % H.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l) d = Math.min(d, ((b[0] - a[0]) * (com[1] - a[1]) - (b[1] - a[1]) * (com[0] - a[0])) / l); }); out.tip = H.length > 2 ? Math.atan2(d, com[2] - Z[0]) * 180 / Math.PI : 0; out.stands = out.tip > 0; }
  if (f.gas) { out.float = out.dens < f.rho ? 'fly' : 'sink'; out.th = MT_TH[out.float]; return out; }
  /* upright in the fluid: the level rises layer by layer; air that the fluid cannot reach goes down with the thing */
  const up = new Int32Array(N + 1).map((_, i) => i), root = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; }, tie = (a, b) => { a = root(a); b = root(b); if (a !== b) up[a] = b; }, sizeOf = (n) => { const i = n % nx, j = ((n / nx) | 0) % ny, k = (n / (nx * ny)) | 0; return (X[i + 1] - X[i]) * (Y[j + 1] - Y[j]) * (Z[k + 1] - Z[k]); }, open = (n) => V[n] < 0.5 * sizeOf(n), wall = new Uint8Array(N); let was = 0, deep = null; const D = [0], cg = [0];
  /* a wall thinner than a cell keeps the fluid out all the same: what a straight line from the middle of a cell to the next one meets. 1, 2, 4: towards smaller x, y, z; 8, 16: out of the far sides */
  { const u = MT_UNIT[solid.unit] || 0.01, B = solid.parts.map((q) => MT_G.sgBody(q, 48)), C = [X, Y, Z].map((P, a) => Float64Array.from({ length: [nx, ny, nz][a] }, (_, i) => (P[i] + P[i + 1]) / 2 / u)), m = [nx, ny, nz], st = [1, nx, nx * ny]; for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, e = (a + 2) % 3, d = [0, 0, 0]; d[a] = 1; for (let j = 0; j < m[b]; j++) for (let k = 0; k < m[e]; k++) { const p = [0, 0, 0]; p[b] = C[b][j]; p[e] = C[e][k]; for (const w of B) { if (p[b] < w.bb[0][b] || p[b] > w.bb[1][b] || p[e] < w.bb[0][e] || p[e] > w.bb[1][e]) continue; for (const [x, y] of w.ray(p, d)) for (let i = 0; i <= m[a]; i++) if ((i === m[a] || x < C[a][i]) && (!i || y > C[a][i - 1])) wall[Math.min(i, m[a] - 1) * st[a] + j * st[b] + k * st[e]] |= (i === m[a] ? 8 : 1) << a; } } } }
  for (let k = 0; k < nz && deep == null; k++) {
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const n = (k * ny + j) * nx + i; if (!open(n)) continue; const e = wall[n]; if ((!i && !(e & 1)) || (!j && !(e & 2)) || (i === nx - 1 && !(e & 8)) || (j === ny - 1 && !(e & 16)) || (!k && !(e & 4))) tie(n, N); if (i && !(wall[n] & 1) && open(n - 1)) tie(n, n - 1); if (j && !(wall[n] & 2) && open(n - nx)) tie(n, n - nx); if (k && !(wall[n] & 4) && open(n - nx * ny)) tie(n, n - nx * ny); }
    let v = 0, z = 0, ix = 0, iy = 0, ax = 0, ay = 0, ar = 0; const hz = Z[k + 1] - Z[k]; for (let n = 0; n < (k + 1) * nx * ny; n++) { const dry = open(n) && root(n) !== root(N), w = V[n] + (dry ? sizeOf(n) - V[n] : 0); if (!w) continue; if (dry && k) out.dry = 1; /* it keeps air inside below the surface */ const kk = (n / (nx * ny)) | 0; v += w; z += w * (Z[kk] + Z[kk + 1]) / 2; if (kk === k) { const x = (X[n % nx] + X[n % nx + 1]) / 2, y = (Y[((n / nx) | 0) % ny] + Y[((n / nx) | 0) % ny + 1]) / 2, a = w / hz, bx = X[n % nx + 1] - X[n % nx], by = Y[((n / nx) | 0) % ny + 1] - Y[((n / nx) | 0) % ny]; ar += a; ax += a * x; ay += a * y; ix += a * (y * y + by * by / 12); iy += a * (x * x + bx * bx / 12); } }
    const need = out.mass / f.rho; if (v >= need * (1 - 1e-9)) { const t = v > was ? Math.max(0, Math.min(1, (need - was) / (v - was))) : 1; deep = Z[k] + t * hz - Z[0]; const zb = (cg[k] * was + (v - was ? (z - cg[k] * was) * t : 0)) / need, I = Math.min(ix - ay * ay / (ar || 1), iy - ax * ax / (ar || 1)); out.gm = I / need + zb - com[2]; } was = v; cg.push(v ? z / v : 0); D.push(v);
  }
  if (deep == null) { out.float = Math.abs(out.dens / f.rho - 1) < 0.002 ? 'hang' : 'sink'; out.under = 1; } else { out.deep = deep; out.under = deep / (Z[nz] - Z[0]); out.float = out.gm > 0 ? 'float' : 'tip'; } out.th = MT_TH[out.float]; out.fluid = f.id; return out;
}

/* ---------- first load tests: beam theory, for bars and plates that are such ---------- */
/* a part seen as a bar: length and cross-section (m). For a load straight down on a bar that lies level: I and the outermost fibre */
function mtAsBar(q, unit) {
  const u = MT_UNIT[unit] || 0.01, R = MT_G.sgBody(q, 72), way = (v) => R.dir(v), no = null; let L, ax, A, Ih, Iv, ch, cv;
  if (q.k === 'box') { const s = [q.w * u, q.l * u, q.h * u], k = s.indexOf(Math.max(...s)), o = [0, 1, 2].filter((i) => i !== k), e = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; L = s[k]; ax = way(e[k]); const z = [way(e[o[0]]), way(e[o[1]])], up = Math.abs(z[0][2]) > Math.abs(z[1][2]) ? 0 : 1, t = s[o[up]], b = s[o[1 - up]]; if (Math.abs(ax[2]) < 0.02 && Math.abs(z[up][2]) < 0.999) return no; A = b * t; Iv = b * t * t * t / 12; Ih = t * b * b * b / 12; cv = t / 2; ch = b / 2; }
  else if (q.k === 'cyl' || q.k === 'tube') { const r = q.r * u, i = (q.ri || 0) * u; L = q.h * u; ax = way([0, 0, 1]); A = Math.PI * (r * r - i * i); Iv = Ih = Math.PI * (Math.pow(r, 4) - Math.pow(i, 4)) / 4; cv = ch = r; }
  else if (q.k === 'ext') { const loops = [q.p].concat(q.hs || []).map((l) => MT_G.sgLoop(l, 96)); L = q.h * u; ax = way([0, 0, 1]); let a = 0, x = 0, y = 0, xx = 0, yy = 0, xy = 0; loops.forEach((P, k) => { const s = k ? -1 : 1; P.forEach((p, i) => { const e = P[(i + 1) % P.length], c = (p[0] * e[1] - p[1] * e[0]) * s; a += c / 2; x += (p[0] + e[0]) * c / 6; y += (p[1] + e[1]) * c / 6; xx += (p[0] * p[0] + p[0] * e[0] + e[0] * e[0]) * c / 12; yy += (p[1] * p[1] + p[1] * e[1] + e[1] * e[1]) * c / 12; xy += (p[0] * e[1] + 2 * p[0] * p[1] + 2 * e[0] * e[1] + e[0] * p[1]) * c / 24; }); }); if (a < 0) return no; x /= a; y /= a; xx -= a * x * x; yy -= a * y * y; xy -= a * x * y; const X = way([1, 0, 0]), Y = way([0, 1, 0]), X1 = Math.abs(X[2]) > Math.abs(Y[2]); if (Math.abs(xy) > 0.01 * Math.min(xx, yy) && Math.abs(xx - yy) > 0.01 * Math.max(xx, yy) || Math.abs(ax[2]) < 0.02 && Math.max(Math.abs(X[2]), Math.abs(Y[2])) < 0.999) return no; const far = (i, c) => Math.max(...loops[0].map((p) => Math.abs(p[i] - c))); A = a * u * u; Iv = (X1 ? xx : yy) * Math.pow(u, 4); Ih = (X1 ? yy : xx) * Math.pow(u, 4); cv = (X1 ? far(0, x) : far(1, y)) * u; ch = (X1 ? far(1, y) : far(0, x)) * u; }
  else return no; return { L, A, Iv, Ih, cv, ch, level: Math.abs(ax[2]) < 0.02, up: Math.abs(ax[2]) > 0.9998 };
}
const mtNo = (why) => ({ no: 1, why, th: MT_TH.no + (why && MT_TH[why] ? ' ' + MT_TH[why] : '') });
/* how: 'two' rests on both ends, load in the middle; 'twoall' the same, load spread out; 'arm' held at one end, load at the free end;
   'armall' load spread out. F in newtons, its own weight added (own: 0 leaves it out) */
const MT_HOW = { two: [1 / 4, 1 / 48, 'M=\\dfrac{FL}{4}', '\\delta=\\dfrac{FL^3}{48EI}'], twoall: [1 / 8, 5 / 384, 'M=\\dfrac{FL}{8}', '\\delta=\\dfrac{5FL^3}{384EI}'], arm: [1, 1 / 3, 'M=FL', '\\delta=\\dfrac{FL^3}{3EI}'], armall: [1 / 2, 1 / 8, 'M=\\dfrac{FL}{2}', '\\delta=\\dfrac{FL^3}{8EI}'] };
function mtBeam(solid, id, mat, how, F, o) {
  o = o || {}; const q = solid.parts.find((p) => p.id === id), H = MT_HOW[how], m = mtMat(mat); if (!q || !H || !m) return mtNo(); if (solid.parts.length > 1 && !o.alone) return mtNo(); const b = mtAsBar(q, solid.unit); if (!b || !b.level) return mtNo(); if (b.L < 10 * 2 * b.cv) return mtNo('stub'); const E = o.E > 0 ? o.E : mtProp(mat, 'E'), s = m.s, d = mtProp(mat, 'd'); if (!(E > 0)) return mtNo('unknown'); /* o.E, o.S: values that were typed */
  const lim = s ? (s.w === 'ductile' ? s.y || s.t : s.t) : null, S = o.S > 0 ? o.S : lim && lim[0] != null ? lim[0] : null, W = o.own === 0 || !d ? 0 : d * b.A * b.L * MT_g, all = how.startsWith('two') ? MT_HOW.twoall : MT_HOW.armall, M = F * b.L * H[0] + W * b.L * all[0], sag = (F * H[1] + W * all[1]) * Math.pow(b.L, 3) / (E * b.Iv), sig = M * b.cv / b.Iv, safe = S ? S / sig : null, cap = S ? (S * b.Iv / b.cv - W * b.L * all[0]) / (b.L * H[0]) : null, far = sag > b.L / 10;
  return { M, sig, sag: far ? null : sag, safe, cap: cap != null && cap > 0 ? cap : cap == null ? null : 0, S, W, bar: b, kind: s ? s.w : '', f: [mtF(H[2], '', M, 'N·m'), mtF('\\sigma=\\dfrac{Mc}{I}', '\\dfrac{(' + mtNum(M) + ')(' + mtNum(b.cv) + ')}{' + mtNum(b.Iv) + '}', sig, 'Pa'), mtF(H[3], '', sag, 'm')], say: [safe == null ? 'unknown' : safe < 1 ? 'brk' : 'hold'].concat(far ? ['bigsag'] : [], s && s.w === 'wood' ? ['grain'] : [], ['about']) };
}
/* a straight post under a load from above. ends: 'pin' both free to turn, 'fix' both held, 'flag' foot held and top free, 'mix' */
function mtColumn(solid, id, mat, F, ends, o) {
  const q = solid.parts.find((p) => p.id === id), m = mtMat(mat); if (!q || !m || solid.parts.length > 1) return mtNo(); const b = mtAsBar(q, solid.unit); if (!b || !b.up) return mtNo(); o = o || {}; const E = o.E > 0 ? o.E : mtProp(mat, 'E'); if (!(E > 0)) return mtNo('unknown'); const K = { pin: 1, fix: 0.5, flag: 2, mix: 0.7 }[ends] || 1, I = Math.min(b.Iv, b.Ih), Pc = Math.PI * Math.PI * E * I / Math.pow(K * b.L, 2), s = m.s, z = s ? s.z || (s.w === 'ductile' ? s.y : null) : null, Z = o.S > 0 ? o.S : z && z[0] != null ? z[0] : null, sig = F / b.A, lam = K * b.L / Math.sqrt(I / b.A), slim = Z ? Pc / b.A < Z / 2 : lam > 100;
  return { Pc: slim ? Pc : null, sig, lam, slim, safe: slim ? Pc / F : Z ? Z / sig : null, by: slim ? 'buckle' : 'crush', f: [mtF('P_{cr}=\\dfrac{\\pi^2EI}{(KL)^2}', '\\dfrac{\\pi^2(' + mtNum(E) + ')(' + mtNum(I) + ')}{(' + mtNum(K * b.L) + ')^2}', Pc, 'N')], say: (slim ? [] : ['stocky']).concat(s && s.w === 'wood' ? ['grain'] : [], ['about']) };
}

/* ---------- the made thing in a stream: an obstacle for app/fluid3core.js ----------
   fl3Core keeps an obstacle as: solid (one byte a node, node n = z P + y S + x, the outer nodes empty), dead (the nodes inside), links
   (pairs: a node of the fluid beside a surface, the way i in which what bounced back leaves it), q (how far along the link the surface
   is, 0 to 1) and skin (pairs: a node just under the surface, the fluid node that touches it). mtMask makes these from an it.solid by
   sending lines through it along the nine directions of the lattice, so a wall thinner than a cell still stops what comes: it is met
   between two nodes from both sides.
   The stream runs along +y of the figure (from left to right for the reader), up stays up.
   o: { nx, ny, nz (inside, as in fl3Core), w: metres the box is long, at: [x, y, z] of the middle of the thing in shares of the length, floor: as in fl3Core } */
function mtMask(solid, o) {
  const u = MT_UNIT[solid.unit] || 0.01, nx = o.nx, ny = o.ny || nx / 2, nz = o.nz || nx / 2, S = nx + 4, P = S * (ny + 2), N = P * (nz + 2), B = solid.parts.map((q) => MT_G.sgBody(q, 96)), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; B.forEach((b) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], b.bb[0][i]); hi[i] = Math.max(hi[i], b.bb[1][i]); } });
  const at = o.at || [0.32, 0.25, 0.25], cell = o.w / nx / u, c = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2), CX = [0, 1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0], CY = [0, 0, 0, 1, -1, 0, 0, 1, -1, -1, 1, 0, 0, 0, 0, 1, -1, 1, -1], CZ = [0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, 1, -1, -1, 1, 1, -1, -1, 1], OP = CX.map((_, i) => (i ? (i & 1 ? i + 1 : i - 1) : 0));
  /* node (x, y, z) of the lattice in the units of the figure: stream x is its y, stream y its z, stream z its x */
  const pos = (x, y, z) => [c[0] + ((z - 0.5) - at[2] * nx) * cell, c[1] + ((x - 0.5) - at[0] * nx) * cell, c[2] + ((y - 0.5) - at[1] * nx) * cell], back = (p) => [(p[1] - c[1]) / cell + at[0] * nx + 0.5, (p[2] - c[2]) / cell + at[1] * nx + 0.5, (p[0] - c[0]) / cell + at[2] * nx + 0.5], now = new Uint8Array(N), a = back(lo), b = back(hi), R = [[0, nx], [1, ny], [2, nz]].map(([i, n]) => [Math.max(1, Math.floor(Math.min(a[i], b[i])) - 1), Math.min(n, Math.ceil(Math.max(a[i], b[i])) + 1)]);
  const cuts = (p, d) => { let L = []; for (const k of B) { const s = k.ray(p, d); for (const v of s) L.push([v[0], v[1]]); } if (L.length > 1) { L.sort((x, y) => x[0] - y[0]); const M = [L[0]]; for (const v of L.slice(1)) { const e = M[M.length - 1]; if (v[0] <= e[1] + 1e-6) e[1] = Math.max(e[1], v[1]); else M.push(v); } L = M; } return L; };
  const [X, Y, Z] = R, at0 = (x, y, z) => z * P + y * S + x, hit = new Map(); if (X[1] >= X[0] && Y[1] >= Y[0] && Z[1] >= Z[0]) {
    for (let z = Z[0]; z <= Z[1]; z++) for (let y = Y[0]; y <= Y[1]; y++) for (const [s, e] of cuts(pos(0, y, z), [0, cell, 0])) for (let x = Math.max(X[0], Math.ceil(s - 1e-6)); x <= Math.min(X[1], Math.floor(e + 1e-6)); x++) now[at0(x, y, z)] = 1;
    let walls = 0; for (let i = 1; i < 19; i += 2) {
      const dx = CX[i], dy = CY[i], dz = CZ[i], d = [dz * cell, dx * cell, dy * cell], j = OP[i];
      for (let z = Z[0]; z <= Z[1]; z++) for (let y = Y[0]; y <= Y[1]; y++) for (let x = X[0]; x <= X[1]; x++) {
        /* only where a line enters the box of the thing */
        const px = x - dx, py = y - dy, pz = z - dz; if (px >= X[0] && px <= X[1] && py >= Y[0] && py <= Y[1] && pz >= Z[0] && pz <= Z[1]) continue; const C = cuts(pos(x, y, z), d); let t = 0, m = 0, xx = x, yy = y, zz = z;
        for (;; t++, xx += dx, yy += dy, zz += dz) { const x2 = xx + dx, y2 = yy + dy, z2 = zz + dz; if (x2 < X[0] || x2 > X[1] || y2 < Y[0] || y2 > Y[1] || z2 < Z[0] || z2 > Z[1]) break; const n = at0(xx, yy, zz), n2 = at0(x2, y2, z2), f1 = !now[n], f2 = !now[n2]; if (!f1 && !f2) continue; while (m < C.length && C[m][1] < t - 1e-9) m++; let g = -1, h = -1; for (let k = m; k < C.length && C[k][0] <= t + 1 + 1e-9; k++) { if (g < 0 && C[k][0] >= t - 1e-9) g = C[k][0] - t; if (C[k][1] <= t + 1 + 1e-9) h = t + 1 - C[k][1]; }
          if (f1 && f2) { if (g < 0 || h < 0 || (g + h > 1 - 1e-7)) continue; walls++; } if (f1) hit.set(n * 19 + i, Math.max(0.001, Math.min(1, g < 0 ? 1 : g))); if (f2) hit.set(n2 * 19 + j, Math.max(0.001, Math.min(1, h < 0 ? 1 : h))); }
      }
    }
    hit.walls = walls;
    /* the smooth sides are mirrors: what goes slanting at a side meets behind it what stands before it */
    for (const key of [...hit.keys()]) { const n = Math.floor(key / 19), j = key % 19, z = Math.floor(n / P), y = Math.floor((n - z * P) / S); for (let i = 7; i < 19; i++) { const oy = (y + CY[i] < 1 && !o.floor) || y + CY[i] > ny, oz = z + CZ[i] < 1 || z + CZ[i] > nz; if ((oy || oz) && CX[i] === CX[j] && (oy ? 0 : CY[i]) === CY[j] && (oz ? 0 : CZ[i]) === CZ[j]) hit.set(n * 19 + i, hit.get(key)); } }
  }
  const L = [], Q = [], dead = [], skin = []; for (let n = 0; n < N; n++) if (now[n]) dead.push(n); const keys = [...hit.keys()].sort((p, q) => p - q);
  for (const key of keys) { const n = Math.floor(key / 19), o1 = key % 19, i = OP[o1], z = Math.floor(n / P), y = Math.floor((n - z * P) / S), x = n - z * P - y * S; let q = hit.get(key); const x2 = x + CX[i], y2 = y + CY[i], z2 = z + CZ[i]; if (x + CX[o1] < 1 || x + CX[o1] > nx) continue; if (q < 0.5 && (hit.has(n * 19 + i) || x2 < 1 || x2 > nx || y2 < 1 || y2 > ny || z2 < 1 || z2 > nz)) q = 0.5; L.push(n, i); Q.push(q); const m = n + CX[o1] + CY[o1] * S + CZ[o1] * P; if (now[m]) skin.push(m, n); }
  /* walls: links that a wall thinner than a cell stops. gap: a way through narrower than four cells carries too little to be believed */
  const gaps = []; for (const q of solid.parts) for (const w of mtWays(q, solid.unit)) if (w.r != null && 2 * w.r / (o.w / nx) < 6) gaps.push(q.id);
  const pairs = []; for (let i = 0; i < skin.length; i += 2) pairs.push([skin[i], skin[i + 1]]); pairs.sort((p, q) => p[0] - q[0]);
  return { nx, ny, nz, solid: now, links: Int32Array.from(L), q: Float32Array.from(Q), dead: Int32Array.from(dead), skin: Int32Array.from(pairs.flat()), walls: hit.walls || 0, gaps, area: mtFront(now, nx, ny, nz, S, P) };
}
/* how much of the stream the thing stands in, in cells */
function mtFront(solid, nx, ny, nz, S, P) { let a = 0; for (let z = 1; z <= nz; z++) for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++) if (solid[z * P + y * S + x]) { a++; break; } return a; }
/* put it into a box of fluid that fl3Core().make() gave, in place of its shapes (the box was made with o: []) */
function mtPour(s, m) { if (s.nx !== m.nx || s.ny !== m.ny || s.nz !== m.nz) return false; s.o = []; s.solid = m.solid; s.links = m.links; s.q = m.q; s.back = new Float32Array(m.q.length); s.dead = m.dead; s.skin = m.skin; const W = [1 / 3, 1 / 18, 1 / 36]; for (const n of s.dead) for (let i = 0; i < 19; i++) s.F[s.at + i * s.M + n] = W[i ? (i < 7 ? 1 : 2) : 0]; return true; }
/* which numbers of a stream may be shown. thing: { ball: 1 } for a single ball, else only what is seen */
function mtShow(solid, fluid, U, w) { const f = mtFlu(fluid), u = MT_UNIT[solid.unit] || 0.01, one = solid.parts.length === 1 && solid.parts[0].k === 'sph' ? solid.parts[0] : null, B = solid.parts.map((q) => MT_G.sgBody(q, 48)), L = (Math.max(...B.map((b) => b.bb[1][2])) - Math.min(...B.map((b) => b.bb[0][2]))) * u, Re = f.rho * U * L / f.mu; return { Re, L, ball: !!one, a: L / w, th: one ? '' : MT_TH.stream }; }
if (typeof module === 'object' && module && module.exports) Object.assign(module.exports, { MT_MAT, MT_SRC, MT_FLU, MT_TH, MT_UNIT, MT_HOW, mtMat, mtProp, mtFact, mtFlu, mtNum, mtGrid, mtSpots, mtCore, mtCarry, mtAt, mtPick, mtBar, mtLayers, mtShell, mtDarcy, mtPoise, mtWays, mtClosed, mtBody, mtAsBar, mtBeam, mtColumn, mtMask, mtPour, mtShow });

/* ---------- the value of a material, from a page that can be opened and read (switch "matfind", names begin sf) ----------
   Owner, 26 Dec 2026: people type the values themselves, or the companion looks for what is known today and tells it. Nothing is asked of an
   AI, which would make numbers up: the page of the material and the page of the property are fetched from Wikipedia (free, no key), and a
   number is taken only where the page itself has it next to the name of the property and its unit. The words of the page are shown with
   it, up to three finds, and one is used only by a tap. Only the name of the material leaves the device, and only when asked.
   sfFind(material or { en }, property) -> { L: [{ lo, hi, v, page, url, quote }], url }; sfRead* are pure (Node: tests/t_matfind.js) */
const SF_SUP = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9, '⁻': '-', '⁺': '' };
/* one way to write what pages write in many: powers as ^, one kind of minus, one dot between units */
const sfPlain = (s) => String(s == null ? '' : s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (m) => '^' + [...m].map((c) => SF_SUP[c]).join('')).replace(/[−‐‑]/g, '-').replace(/[–—]/g, '~').replace(/[·⋅∙•*]/g, '.').replace(/[\u00a0\u2009\u202f\u200a\s]+/g, ' ').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/Ω|Ω|[Oo]hms?\b/g, 'Ω').replace(/[μµ]/g, 'u').replace(/\[(?:\d+|[a-z]|note \d+|citation needed)\]/gi, '').trim();
/* w: the property in the words of a page, no: words that make it another property, P: its own page, U: units and what makes them ours, lo hi: no material is outside */
const SF_P = {
  d: { w: /\bdensit(?:y|ies)\b/i, no: /magma|molten|lava|current|energy|optical|population|number density|flux|charge|linear density|areal|relative|vapou?r/i, P: ['Density'], lo: 0.5, hi: 25000, U: [[/kg ?(?:\/|\.) ?m\^-?3/, 1], [/kg\/m3/, 1], [/g ?(?:\/|\.) ?cm\^-?3|g\/cm3|g\/cc|g\/ml|g\/mL|kg\/[lL]\b|t\/m\^3/, 1000], [/g\/[lL]\b/, 1], [/(?:kg|kilograms?) per cubic met(?:er|re)/, 1], [/(?:g|grams?) per cubic centimet(?:er|re)|(?:Mg|t)\/m\^3/, 1000], [/lb\/(?:cu ft|ft\^3)/, 16.0185]] },
  r: { w: /\bresistivit(?:y|ies)\b/i, no: /thermal|temperature coefficient|coefficient of/i, P: ['Electrical resistivity and conductivity'], lo: 1e-9, hi: 1e26, U: [[/nΩ ?\.? ?m\b/, 1e-9], [/uΩ ?\.? ?cm\b/, 1e-8], [/uΩ ?\.? ?m\b/, 1e-6], [/mΩ ?\.? ?m\b/, 1e-3], [/kΩ ?\.? ?m\b/, 1e3], [/Ω ?\.? ?cm\b/, 0.01], [/Ω ?\.? ?m\b/, 1]] },
  k: { w: /\bthermal conductivit(?:y|ies)\b/i, no: /electrical conductivity|diffusivity/i, P: ['List of thermal conductivities', 'Thermal conductivity and resistivity'], lo: 0.005, hi: 3000, U: [[/mW ?\/ ?\(? ?m ?\.? ?K|mW\.m\^-1\.K\^-1/, 1e-3], [/W ?\/ ?\(? ?cm ?\.? ?K|W\.cm\^-1\.K\^-1/, 100], [/W ?\/ ?\(? ?m ?\.? ?(?:K|°C)|W ?\.? ?m\^-1 ?\.? ?K\^-1|W ?\/ ?m ?\/ ?K/, 1]] },
  K: { w: /\bpermeabilit(?:y|ies)\b/i, no: /magnetic|relative permeability|vacuum/i, P: ['Permeability (porous media)', 'Permeability (materials science)', 'Hydraulic conductivity'], lo: 1e-24, hi: 1e-5, U: [[/\bcm\^2/, 1e-4], [/\bm\^2/, 1], [/\b(?:mD|millidarcys?|millidarcies)\b/, 9.869e-16], [/\b(?:D|darcys?|darcies)\b/, 9.869e-13]] },
  E: { w: /\b(?:young'?s?'? ?mod(?:ulus|uli)|young’s mod(?:ulus|uli)|modulus of elasticity|elastic modulus|tensile modulus)\b/i, no: /shear modulus|bulk modulus|specific modulus/i, P: ["Young's modulus"], lo: 1e4, hi: 1.5e12, U: [[/\bGPa\b|\bgigapascals?\b/, 1e9], [/\bMPa\b|\bmegapascals?\b/, 1e6], [/\bkPa\b/, 1e3], [/\bPa\b/, 1]] }
};
/* the materials of the app on those pages: the page, and how a row of a table begins */
const SF_M = { steel: ['A36 steel', /^(?:structural |mild |carbon |a36 )?steel(?:,? (?:carbon|structural|mild|a36|astm[- ]a36).*)?$|^(?:mild|carbon|structural) steel|^steel,? (?:carbon|structural|mild|a36|astm)/i, /stainless|wool|galvan/i], stainless: ['SAE 304 stainless steel', /stainless steel|steel,? stainless/i], alu: ['6061 aluminium alloy', /^alumini?um/i], copper: ['Copper', /^copper(?!.*(?:nickel|beryllium|oxide))/i], brass: ['Brass', /^brass/i], gold: ['Gold', /^gold/i], iron: ['Cast iron', /cast iron|iron,? cast/i], rust: ['A36 steel', /^(?:carbon |mild )?steel/i, /stainless|wool|galvan/i], teak: ['Teak', /\bteak\b/i], pine: ['Pine', /\bpine\b/i], oak: ['Oak', /\boak\b/i], walnut: ['Juglans nigra', /\bwalnut\b/i], ply: ['Plywood', /\bplywood\b/i], bamboo: ['Bamboo', /\bbamboo\b/i], concrete: ['Concrete', /^concrete/i], plaster: ['Plaster', /\bplaster\b|gypsum/i], brick: ['Brick', /\bbrick/i], stone: ['Granite', /\bgranite\b/i], marble: ['Marble', /\bmarble\b/i], tile: ['Ceramic', /\b(?:porcelain|ceramic tile|tile)\b/i], glass: ['Soda–lime glass', /^glass\b(?!.*(?:fiber|fibre|wool|reinforced))|soda.lime/i], acrylicp: ['Poly(methyl methacrylate)', /\bpmma\b|acrylic|methyl methacrylate|plexiglas/i], plastic: ['Acrylonitrile butadiene styrene', /\babs\b|acrylonitrile/i], rubber: ['Natural rubber', /\brubber\b/i], leather: ['Leather', /\bleather\b/i], cotton: ['Cotton', /\bcotton\b/i], paper: ['Paper', /\bpaper\b/i], clay: ['Clay', /\bclay\b/i], sand: ['Sand', /\bsand\b(?!stone)/i], sandstone: ['Sandstone', /\bsandstone\b/i], water: ['Water', /^water\b/i], air: ['Atmosphere of Earth', /^air\b/i] };
const sfRow = (en) => new RegExp('(?:^|[^a-z])' + String(en).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:$|[^a-z])', 'i');

/* ---------- numbers and units ---------- */
const SF_N = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+', SF_X = '(?:\\(\\d+\\))?(?: ?(?:x|×|\\.) ?10 ?\\^ ?\\(?([-+]?\\d+)\\)?|[eE]([-+]?\\d+))?';
const sfOne = (a, p, q) => parseFloat(a.replace(/[, ]/g, '')) * Math.pow(10, p != null ? +p : q != null ? +q : 0);
/* the first number, or the range, of a text: [low, high, where it ends]; null when there is none */
function sfNum(s) {
  s = s.replace(/(^|[^\w.^×x-]|[^\d)×x. ] )10 ?\^ ?([-+]?\d+)/g, '$11e$2');   const one = '(' + SF_N + ')' + SF_X, m = new RegExp('(^|[^\\w.^-])' + one + '(?: ?(?:~|-|to|and|…|\\.\\.\\.) ?' + one + ')?').exec(s); if (!m) return null; let a = sfOne(m[2], m[3], m[4]), b = m[5] != null ? sfOne(m[5], m[6], m[7]) : a; const pa = m[3] != null || m[4] != null, pb = m[6] != null || m[7] != null; if (m[5] != null && pb && !pa) a *= Math.pow(10, +(m[6] != null ? m[6] : m[7])); /* 1.0~1.4 x 10^3 */
  if (!(a > 0) || !(b > 0)) return null; if (b < a) { if (m[5] != null && a > 5 * b) b = a; else { const c = a; a = b; b = c; } } return [a, b, m.index + m[0].length];
}
const sfUnit = (s, U) => { let best = null; for (const [re, k] of U) { const m = re.exec(s); if (m && (!best || m.index < best[1] || (m.index === best[1] && m[0].length > best[2]))) best = [k, m.index, m[0].length]; } return best; };
/* a cell of a column whose head has the unit: it must begin with its value. 36~43 or 204.3-205-220-250: from the least to the most.
   A cell that begins with words, a year or a share of something is a list of other people's samples, and is not read */
function sfLead(s, k, D) {
  s = s.replace(/^[\s~≈<>≤≥]+/, '').replace(/(^|[^\w.^×x-]|[^\d)×x. ] )10 ?\^ ?([-+]?\d+)/g, '$11e$2'); const one = '(?:' + SF_N + ')' + SF_X.replace(/\(\[/g, '(?:['), m = new RegExp('^' + one + '(?: ?(?:~|-|to) ?' + one + ')*').exec(s); if (!m || /^[A-Za-z]|^\s?(?:%|bar\b|k?Pa\b|K\b|Kelvin|°|cm\b|mm\b|kg)/.test(s.slice(m[0].length))) return null;
  const L = m[0].split(/ ?~ ?| to /).join('|').replace(/([\d.)])\s*-\s*(?=[\d.])/g, (q, a, i, t) => (/[eE^(]$/.test(t.slice(0, i)) ? q : a + '|')).split('|'), z = /[eE]([-+]?\d+)\)?$|10 ?\^ ?\(?([-+]?\d+)\)?$/.exec(L[L.length - 1]); const V = L.map((x, i) => { const n = sfNum(x), k = z && i < L.length - 1 && !/[eE^]/.test(x) ? Math.pow(10, +(z[1] || z[2])) : 1; /* 3-5 x 10^-8 */ return n && [n[0] * k, n[1] * k]; }).filter(Boolean); if (!V.length) return null; return sfOk(Math.min(...V.map((x) => x[0])) * k, Math.max(...V.map((x) => x[1])) * k, D);
}
/* number, then its unit right behind it (words such as "about" are before it) */
function sfTight(s, D) {
  let at = 0; for (let g = 0; g < 12; g++) { const r = s.slice(at), n = sfNum(r); if (!n) return null; const u = sfUnit(r.slice(n[2], n[2] + 42), D.U); if (u && u[1] <= 2) return sfOk(n[0] * u[0], n[1] * u[0], D); at += n[2]; } return null;
}
const sfOk = (lo, hi, D) => (lo >= D.lo && hi <= D.hi && hi / lo < 1e8 ? { lo: +lo.toPrecision(4), hi: +hi.toPrecision(4), v: +(hi / lo > 50 ? Math.sqrt(lo * hi) : (lo + hi) / 2).toPrecision(4) } : null);
const sfCut = (s) => (s.length > 170 ? s.slice(0, 168).replace(/\s\S*$/, '') + ' …' : s);

/* another substance with the name in it */
const SF_ELSE = /nitride|oxide|carbide|sul(?:f|ph)ide|chloride|sul(?:f|ph)ate|vapou?r|molten|liquid|powder|foam/i;

/* ---------- what a page says ----------  tables: [[row: [cell, ...], ...], ...] with every cell written out, text: [paragraph, ...] */
function sfTables(T, D, row, own, not) {
  const out = []; for (const G of T) {
    const w = G.reduce((a, r) => Math.max(a, r.length), 0); if (!w || G.length > 900) continue; let head = null, hn = 0; /* the lines at the top without a number of a value are its head */
    if (w > 2 || (G[0] && !sfNum(G[0].slice(1).join(' ')))) { while (hn < Math.min(3, G.length - 1) && (hn === 0 || G[hn].every((c) => !c || !/^\W*\d/.test(c)))) hn++; head = []; for (let c = 0; c < w; c++) head.push([...new Set(G.slice(0, hn).map((r) => r[c] || ''))].join(' ')); }
    for (let i = 0; i < G.length; i++) {
      const r = G[i], name = r[0] || ''; if (own && D.w.test(name) && !D.no.test(name) && name.length < 90) { /* a fact box: property, value */ const v = r.slice(1).join(' '), n = sfTight(v, D) || (() => { const u = sfUnit(name, D.U); return u ? sfLead(v, u[0], D) : null; })(); if (n) out.push(Object.assign(n, { quote: sfCut(name + ': ' + v), rank: 0 })); continue; }
      if (!head || i < hn) continue; const at = r.slice(0, 2).findIndex((c) => c && row.test(c.split(/ ?[(,;] ?/)[0]) || row.test(c || '') && (c || '').length < 60); if (at < 0 || (not && not.test(r[at])) || (SF_ELSE.test(r[at]) && !SF_ELSE.test(row.source))) continue;
      for (let c = at + 1; c < w; c++) { const h = head[c] || '', all = head.join(' '); if (!r[c] || r[c] === r[at] || D.no.test(h)) continue; const u = sfUnit(h, D.U), hit = D.w.test(h) || (u && w <= 4 && !/conductivity.*S\/m/i.test(h)); if (!hit) continue; const n = sfTight(r[c], D) || (u ? sfLead(r[c], u[0], D) : null); if (n) { out.push(Object.assign(n, { quote: sfCut(r[at] + ': ' + r[c] + (u ? ' (' + h + ')' : '')), rank: 1 })); break; } if (all.length > 4000) break; }
    }
  } return out;
}
function sfWords(P, D, row, own) {
  const out = []; for (const p of P) for (const s of p.replace(/\b(approx|ca|c|e\.g|i\.e|vs|no|fig)\. /gi, '$1 ').split(/\. (?=[A-Z])/)) {
    const m = D.w.exec(s); if (!m || s.length > 700 || D.no.test(s.slice(Math.max(0, m.index - 24), m.index + m[0].length + 14)) || (!own && !row.test(s))) continue; /* "the density of lead" on the page of gold */ const of = /^,? (?:of|for) (?:the |an? )?(?:pure |solid |dry |liquid |average )?([A-Za-z][\w-]*(?: [a-z][\w-]*)?)/.exec(s.slice(m.index + m[0].length)); if (of && !row.test(of[1]) && !/^(?:about|around|approx|roughly|between|up|it|its|this|these|most|some|material|wood|mm|cm)\b/i.test(of[1])) continue; const n = sfTight(s.slice(m.index), D) || sfTight(s.slice(0, m.index), D); if (n && /\b(?:rang\w*|var\w+) from\b|\bfrom about\b/i.test(s) && n.lo === n.hi) { const L = []; let t = s.slice(m.index); for (let g = 0; g < 4 && t; g++) { const x = sfTight(t, D); if (!x) break; L.push(x); const k = t.search(/\bto\b/); t = k < 0 ? '' : t.slice(k + 2); } const lo = Math.min(...L.map((x) => x.lo)), hi = Math.max(...L.map((x) => x.hi)), y = L.length > 1 && sfOk(lo, hi, D); if (y) Object.assign(n, y); } if (n) out.push(Object.assign(n, { quote: sfCut(s.trim()), rank: 2 }));
  } return out;
}
/* the page as lines and cells, from its HTML; nothing in it is run or loaded */
function sfDoc(html) {
  const d = new DOMParser().parseFromString(String(html || ''), 'text/html'); d.querySelectorAll('style,script,sup.reference,.mw-editsection,.navbox,.reflist,.references,.hatnote,.sortkey,[style*="display:none"]').forEach((e) => e.remove()); d.querySelectorAll('sup').forEach((e) => { e.textContent = '^' + e.textContent; }); d.querySelectorAll('br').forEach((e) => e.replaceWith(' '));
  const T = []; [...d.querySelectorAll('table')].reverse().forEach((t) => { /* the inner ones first, then out of the way */ const G = [], held = []; [...t.rows].slice(0, 900).forEach((tr, y) => { const r = G[y] = []; let x = 0; const next = () => { while (held[x] && held[x][0] > 0) { r[x] = held[x][1]; held[x][0]--; x++; } }; for (const c of tr.cells) { next(); const s = sfPlain(c.textContent), cs = Math.min(12, c.colSpan || 1), rs = Math.min(200, c.rowSpan || 1); for (let k = 0; k < cs; k++) { r[x] = s; held[x] = [rs - 1, s]; x++; } } next(); }); if (G.length) T.push(G); if (t.parentElement && t.parentElement.closest('table')) t.remove(); });
  return { T, P: [...d.querySelectorAll('p, li')].filter((e) => !e.closest('table')).map((e) => sfPlain(e.textContent)).filter((s) => s.length > 20 && s.length < 6000) };
}
/* the best of them first, the same number once */
function sfBest(L) { const out = []; L.sort((a, b) => a.rank - b.rank); for (const x of L) if (!out.some((y) => Math.abs(x.v / y.v - 1) < 0.005) && out.length < 3) out.push(x); return out; }

/* ---------- asking ---------- */
const SFC = new Map(), sfOn = () => typeof flagOn !== 'function' || flagOn('matfind');
const sfUrl = (page) => 'https://en.wikipedia.org/wiki/' + encodeURIComponent(page.replace(/ /g, '_')).replace(/%2C/g, ',');
async function sfPage(title) {
  if (SFC.has(title)) return SFC.get(title); const c = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = setTimeout(() => { if (c) c.abort(); }, 12000);
  try { const r = await fetch('https://en.wikipedia.org/w/api.php?action=parse&format=json&origin=*&redirects=1&prop=text&disabletoc=1&page=' + encodeURIComponent(title), c ? { signal: c.signal } : {}); if (!r.ok) throw new Error('http ' + r.status); const j = await r.json(), p = j && j.parse, o = p && p.text ? Object.assign(sfDoc(p.text['*']), { title: String(p.title || title) }) : null; SFC.set(title, o); if (SFC.size > 12) SFC.delete(SFC.keys().next().value); return o; } finally { clearTimeout(tm); }
}
/* the English page of a name that is not one of ours, by the link between the two languages */
async function sfName(th) {
  if (/^[\x20-\x7e]+$/.test(th)) return th; const j = await (await fetch('https://th.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=langlinks&lllang=en&titles=' + encodeURIComponent(th))).json(), p = Object.values((j.query && j.query.pages) || {})[0], l = p && p.langlinks && p.langlinks[0]; return l ? String(l['*'] || '') : '';
}
/* m: a material of the app, or the name of any other */
async function sfFind(m, prop) {
  const D = SF_P[prop]; if (!D) return { L: [], why: 'prop' }; if ((typeof webBlocked === 'function' && webBlocked()) || (typeof navigator === 'object' && navigator.onLine === false)) return { L: [], why: 'net' };
  try {
    let M = Object.prototype.hasOwnProperty.call(SF_M, m) ? SF_M[m] : null; if (!M) { const en = await sfName(m); if (!en) return { L: [], why: 'name' }; M = [en, sfRow(en.replace(/\s*\(.*\)$/, ''))]; }
    const got = await Promise.all([M[0]].concat(D.P).map((t) => sfPage(t).catch(() => 0))); if (got.every((x) => x === 0)) return { L: [], why: 'net' }; const L = [];
    got.forEach((p, i) => { if (!p) return; for (const x of sfTables(p.T, D, M[1], !i, M[2]).concat(sfWords(p.P, D, M[1], !i))) L.push(Object.assign(x, { page: p.title, url: sfUrl(p.title) })); }); return { L: sfBest(L), url: sfUrl(got[0] ? got[0].title : M[0]) };
  } catch (e) { return { L: [], why: 'net' }; }
}
/* outside what any material has: the unit is most likely wrong */
const sfOdd = (prop, v) => !!SF_P[prop] && !(v >= (prop === 'd' ? 5 : SF_P[prop].lo) && v <= SF_P[prop].hi); /* 0.7 for wood: g/cm3 was meant */
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { SF_P, SF_M, sfPlain, sfNum, sfTight, sfLead, sfTables, sfWords, sfBest, sfRow, sfOdd });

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
  if (f.test && !f.net && sxOn()) { P.push(...sxRoom(f)); o.tank = sxTank(f); o.tested = 1; }
  const lo = [0, 1, 2].map((i) => Math.min(...P.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...P.map((p) => p[i]))); o.C = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2); o.R = Math.max(1e-6, ...P.map((p) => sgDist(p, o.C))); if (f.ax && !f.net) o.R = Math.max(o.R, ...['x', 'y', 'z'].map((_, i) => { const e = [0, 0, 0]; e[i] = f.ax.L * 1.12; return sgDist(e, o.C); }));
  if (o.tested) { /* fitted to the way it is seen, not to the ball round it: a long bar is worth the whole width */ const m = new Map(); for (const p of P) { const a = Math.hypot(p[0] - o.C[0], p[1] - o.C[1]), z = Math.abs(p[2] - o.C[2]), k = Math.round(a / o.R * 40), q = m.get(k); m.set(k, q ? [Math.max(a, q[0]), Math.max(z, q[1])] : [a, z]); } o.tP = [...m.values()]; }
  if (f.parts.length === 1 && f.parts[0].k === 'sph' && !f.ax && !f.test) o.R = f.parts[0].r;
  if (o.net) { const n = o.netB.dir(o.net.n), up = o.netB.dir(o.net.up), e = [sgCross(up, n), up, n].map((u) => Math.max(...P.map((p) => Math.abs(sgDot(sgSub(p, o.C), u))))); o.nX = Math.max(e[0], e[2]) + 1e-6; o.nY = Math.max(e[1], e[2]) + 1e-6; }
  if (f.cut && !f.net && o.L.length) { const b = sgBounds(o.L); o.cc = sgMid(b[0], b[1]); o.cr = Math.max(...o.L.map((B) => sgDist(B.at, o.cc) + B.rad)); o.pl = sgPlane(f.cut, o.cc); o.sec = o.L.map((B) => sgSection(B, o.pl.n, o.pl.d)); o.half = !f.cut.all; }
  return o;
}
/* pixels to a unit: as large as was drawn or chosen, smaller when it would not fit */
const slFit = (o, w, h, tilt) => { const b = Math.abs(tilt || 0) * Math.PI / 180, m = o.tP ? Math.min((w / 2 - (o.f.lf && o.f.test && o.f.test.q === 'fl' ? 14 : 44)) / o.tP.reduce((s, p) => Math.max(s, p[0]), 1e-6), (h / 2 - (o.f.lf && o.f.test && o.f.test.q === 'fl' ? 12 : 34)) / o.tP.reduce((s, p) => Math.max(s, p[0] * Math.sin(b) + p[1] * Math.cos(b)), 1e-6)) : o.nX ? Math.min((w / 2 - SL_PAD) / o.nX, (h / 2 - SL_PAD) / o.nY) : (Math.min(w, h) / 2 - SL_PAD) / o.R; return o.f.cw > 0 ? Math.min(w / o.f.cw, m) : m; };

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
const slLook = (q) => (q.m && flagOn('solidmat') ? smLook(q.m, q.c) : null), slFace = (q, i) => { const L = slLook(q); return L ? L.mid.map((x) => x * 255) : slRgb(q.c || SL_COL[i % 6]); };
/* what the parts are made of (solidmat.js): B.sk of every part that has a material, made once for a size; true when there is one */
function slSurf(o) {
  if (o.surf != null) return o.surf; o.surf = false; o.L.forEach((B, i) => { const L = slLook(B.q); if (!L) { B.sk = null; return; } if (!o.size) { const b = sgBounds(o.L); o.size = Math.max(1e-6, ...b[1].map((x, k) => x - b[0][k])); } o.surf = true; const u = o.f.unit, ratio = smRatio(L, o.size, u), key = L.key + '|' + ratio + '|' + u; if (!B.sk || B.sk.key !== key) { const I = smInner(L); B.sk = { key, L, P: smPlace(B, L, ratio, u), A: smVerts(B, B.gl || (B.gl = slTris(B, slFace(B.q, i))), L, ratio, u), I, IP: I ? smPlace(B, I, smRatio(I, o.size, u), u) : null }; } }); return o.surf;
}
/* a cut face is the thing looked at: it is lit as if it were turned to the lamp */
const slCutLit = (n, v) => sgUnit(sgAdd(n, slLight(v), 1.3)), slTone = (L, n, v, k) => slHex(smTone(L, n, v, 0, 0, k).map((x) => x * 255));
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
const SL_ROOM = 70000;
function slSoft(P, o, v, pal) {
  if (o.sx) { sxSoft(P, o, v); return; } if (o.tank && !o.half) { sxSoftTank(P, o, v, pal, (q) => slSoft(P, q, v, pal)); return; }
  const l = slLight(v), all = o.f.cut && !o.half, hot = slRgb(SL_CUT), SV = new Map(); slSurf(o);
  /* the still picture shows the surface as lines and soft shades; a figure of many parts gives the longest of them up, so that the page stays small */
  if (P.out && !o.half && !all) { o.L.forEach((B, i) => { if (!B.sk || B.q.op && !B.sk.L.see || B.M.gen) return; const t = []; smStill(t, B, B.sk.A, B.sk.L, B.sk.P, v, 'a' + i); SV.set(i, t.join('')); }); let n = [...SV.values()].reduce((a, x) => a + x.length, 0); for (const [i, t] of [...SV].sort((a, b) => b[1].length - a[1].length)) { if (n <= SL_ROOM) break; SV.delete(i); n -= t.length; } }
  for (const i of slOrder(o, v)) {
    if (SV.has(i)) { P.out.push(SV.get(i)); continue; } const B = o.L[i], q = B.q, K = B.sk && B.sk.L, c = slFace(q, i), al = all ? 0.34 : K && K.see ? K.see + 0.12 : q.op ? 0.42 : 1, tint = K ? (n) => slTone(K, n, v) : (n) => slHex(c.map((x) => x * slLit(n, l))), G = [];
    if (q.k === 'sph' && !o.half) { const p = v.to(B.at), r = q.r * v.k, m = al < 1 ? 1 : 24, lx = sgDot(l, v.R), ly = -sgDot(l, v.U); for (let j = 0; j < m; j++) { const t = j / m; P.dot(p[0] + lx * r * t * 0.72, p[1] + ly * r * t * 0.72, r * (1 - t) * (1 - 0.04 * t), al < 1 ? slHex(c.map((x) => x * 0.95 * al + 255 * (1 - al))) : slHex(c.map((x) => x * (0.82 + 0.22 * t)))); } }
    else if (B.M.gen) slSoftM(P, B.M.T.length > 1200 ? B.soft || (B.soft = sgBody(q, 26)) : B, o, v, K ? (n) => slTone(K, n, v, 30) : (n) => slHex(c.map((x) => x * Math.round(slLit(n, l) * 36) / 36)), al);
    else {
      B.M.faces.forEach((f, k) => {
        if (f.flat) { const n = B.nf[k]; if (sgDot(n, v.d) <= 1e-9) return; let H = f.loops.map((L) => L.map((e) => B.P[e])); if (o.half) H = H.map((L) => slClipPoly(L, o.pl)).filter((L) => L.length > 2); if (H.length) G.push([H, tint(n), sgDot(H[0].reduce((a, p) => sgAdd(a, p, 1 / H[0].length), [0, 0, 0]), v.d), 1]); return; }
        const Q = f.Q, step = 1; for (let j = 0; j < Q.length; j += step) { const a = Q[j], b = Q[Math.min(j + step, Q.length) - 1], W = (step === 1 || b === a ? a : a.length === 3 ? (B.M.V[a[2]][2] > 0 ? [a[0], a[1], b[1], a[2]] : [a[0], a[1], b[2]]) : [a[0], a[1], b[1], b[2], a[2], a[3]]).map((e) => B.P[e]); const n = B.dir(f.nf(B.loc(sgMid(W[0], W[1])))); if (sgDot(n, v.d) <= 1e-3) continue; const H = o.half ? slClipPoly(W, o.pl) : W; if (H.length > 2) G.push([[H], tint(n), sgDot(H[0], v.d), 0]); }
      });
      if (q.k === 'tube' || q.p) G.sort((a, b) => a[2] - b[2]); for (const [H, col, , flat] of G) P.poly(H.map((L) => L.map(v.to)), col, al, al === 1 && !flat ? true : null);
    }
    if (o.half && o.sec[i] && sgDot(o.pl.n, v.d) > 0) P.poly(o.sec[i].loops.map((L) => L.map(v.to)), B.sk && B.sk.I ? slTone(B.sk.I, slCutLit(o.pl.n, v), v) : slHex(hot.map((x) => x * slLit(o.pl.n, l))));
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
  try { if (!window.__slNoGL && G.lost < 3) { gl = cv.getContext('webgl2', o); g2 = !!gl; gl = gl || cv.getContext('webgl', o); } } catch (e) { gl = null; } if (!gl) { G.no = true; return null; } if (gl.isContextLost()) { G.lost++; return null; } /* taken back at once: drawn without it this time, asked for again next time */
  try {
    const pre = 'precision ' + (glHigh(gl) ? 'highp' : 'mediump') + ' float;\n', p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, SL_V], [gl.FRAGMENT_SHADER, pre + SL_F]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
    ['aP', 'aN', 'aC'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link'); G.p = p; G.u = {}; for (const n of ['uX', 'uY', 'uZ', 'uK', 'uL', 'uD', 'uA']) G.u[n] = gl.getUniformLocation(p, n); G.b = gl.createBuffer(); G.c = gl.createBuffer(); G.key = null;
  } catch (e) { if (gl.isContextLost()) { G.lost++; return null; } G.no = true; G.why = String(e && e.message).slice(0, 160); return null; }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (G.cv !== cv) return; G.gl = G.cv = G.job = G.m = null; G.lost++; for (const r of SLR.values()) r.need = 1; slKick(); });
  G.g2 = g2; G.cv = cv; G.m = G.mk = null; G.gen++; return (G.gl = gl);
}
/* nine numbers to a point: place, direction, colour */
function slTris(B, col) {
  const M = B.M, A = new Float32Array(M.T.length * 27); let o = 0; M.T.forEach((t, k) => { const f = M.faces[M.F[k]], W = t.map((i) => B.P[i]), n = f.flat ? B.nf[M.F[k]] : null, tip = f.flat ? -1 : f.nv ? t.indexOf(f.tip) : B.q.k === 'cone' ? t.findIndex((i) => Math.hypot(M.V[i][0], M.V[i][1]) < 1e-9) : -1; W.forEach((p, j) => { const m = n || B.dir(f.nv ? (j === tip ? sgUnit(sgAdd(f.nv.get(t[(j + 1) % 3]), f.nv.get(t[(j + 2) % 3]))) : f.nv.get(t[j])) : f.nf(j === tip ? sgMid(M.V[t[(j + 1) % 3]], M.V[t[(j + 2) % 3]]) : M.V[t[j]])); A[o++] = p[0]; A[o++] = p[1]; A[o++] = p[2]; A[o++] = m[0]; A[o++] = m[1]; A[o++] = m[2]; for (let c = 0; c < 3; c++) A[o++] = col[c] / 255; }); }); return A;
}
/* the cut face of a part in triangles: its corners */
function slCapT(s, n) { const P = [].concat(...s.loops), T = []; if (s.grp) { const [u, w] = sgFrame(n); for (const g of s.grp) { const I = g.map((i) => s.loops[i]), Q = [].concat(...I); for (const t of sgEars(I.map((L) => L.map((p) => [sgDot(p, u), sgDot(p, w)])))) T.push(...t.map((i) => Q[i])); } } else if (s.loops.length === 1 && s.k !== 'poly') { const c = P.reduce((a, p) => sgAdd(a, p, 1 / P.length), [0, 0, 0]); P.forEach((p, i) => T.push(c, p, P[(i + 1) % P.length])); } else { const [u, w] = sgFrame(n), F = (L) => L.map((p) => [sgDot(p, u), sgDot(p, w)]), LL = s.loops.map(F); let k = 0; const nest = LL.length > 1 && LL.every((L, i) => !i || sgIn2(LL[0], L[0][0], L[0][1]) || sgIn2(L, LL[0][0][0], LL[0][0][1])); if (nest) { const I = s.loops.slice().sort((a, b) => Math.abs(sgArea2(F(b))) - Math.abs(sgArea2(F(a)))), Q = [].concat(...I); for (const t of sgEars(I.map(F))) T.push(...t.map((i) => Q[i])); } else LL.forEach((L, i) => { for (const t of sgEars([L])) T.push(...t.map((j) => s.loops[i][j])); k += L.length; }); } return T; }
function slCaps(o) {
  if (o.sx) return sxCaps(o);
  const out = [], n = o.pl.n, col = slRgb(SL_CUT).map((x) => x / 255); o.sec.forEach((s, i) => { if (!s || (o.L[i].sk && o.L[i].sk.I)) return; for (const p of slCapT(s, n)) out.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2]); });
  return new Float32Array(out);
}
/* the second program, for the parts that have a material: made the first time one is seen, its points kept beside the plain ones. r.sm: some
   of its pictures are still being made, slTick makes them between two frames and draws again */
function slMat(gl, r, o, key) {
  const G = SLG; if (G.mno) return null; if (!G.m) { try { G.m = smStart(gl, 'precision ' + (glHigh(gl) ? 'highp' : 'mediump') + ' float;\n'); G.mb = gl.createBuffer(); G.mk = null; } catch (e) { G.m = null; if (gl.isContextLost()) return null; G.mno = String(e && e.message).slice(0, 160); gl.useProgram(G.p); return null; } }
  const K = []; o.L.forEach((B) => { if (B.sk) { K.push(B.sk.L); if (o.half && B.sk.I) K.push(B.sk.I); } }); r.sm = smReady(gl, G.m, K) ? 0 : 1;
  if (G.mk !== key) { const A = new Float32Array(o.L.reduce((a, B) => a + (B.sk ? B.sk.A.length : 0), 0)); let k = 0; G.mat = o.L.map((B) => { if (!B.sk) return null; A.set(B.sk.A, k); k += B.sk.A.length; return [(k - B.sk.A.length) / 13, B.sk.A.length / 13]; }); gl.bindBuffer(gl.ARRAY_BUFFER, G.mb); gl.bufferData(gl.ARRAY_BUFFER, A, gl.DYNAMIC_DRAW); G.mk = key; } gl.bindBuffer(gl.ARRAY_BUFFER, G.b); gl.useProgram(G.p); return G.m;
}
/* no box on the page shows a material any more: the chip gets its room back */
function slRest() { clearTimeout(SLT.rest); SLT.rest = setTimeout(() => { const G = SLG; if (!G.gl || !G.m || !G.m.tx.size || [...SLR.values()].some((r) => r.cv && r.cv.isConnected && r.o && r.o.surf)) return; smFree(G.gl, G.m); G.gl.bindBuffer(G.gl.ARRAY_BUFFER, G.mb); G.gl.bufferData(G.gl.ARRAY_BUFFER, 4, G.gl.STATIC_DRAW); G.mk = null; }, 1200); }
/* without WebGL, once the hand is still: point by point */
function slPoints2(c, r, o, v) {
  const s = Math.min(1, Math.sqrt(2.4e5 / (v.w * v.h))), w = Math.round(v.w * s), h = Math.round(v.h * s), to = (p) => { const q = v.to(p); return [q[0] * s, q[1] * s, q[2]]; }, all = o.f.cut && !o.half, L = [], u = o.f.unit, ask = new Set(), tiles = (K) => { if (K.flat) return null; const T = K.tile.map((t) => { t += '~'; if (ask.size < 10) ask.add(t); return ask.has(t) ? smWant(t) : smHave(t); }); if (T.some((t) => !t)) { if (K.tile.every((t) => ask.has(t + '~'))) r.sm = 1; return null; } return T; }; r.sm = 0;
  o.L.forEach((B, i) => { const K = B.sk ? B.sk.L : smFlat(slFace(B.q, i)), A = B.sk ? B.sk.A : smVerts(B, B.gl || (B.gl = slTris(B, slFace(B.q, i))), K, 1, u); L.push({ L: K, P: B.sk ? B.sk.P : smPlace(B, K, 1, u), A, T: tiles(K), al: all ? 0.34 : K.see ? null : B.q.op ? 0.42 : null }); if (o.half && o.sec[i]) { const I = B.sk && B.sk.I ? B.sk.I : smFlat(slRgb(SL_CUT)); L.push({ L: Object.assign({}, I, { see: 0 }), P: B.sk && B.sk.I ? B.sk.IP : smPlace(B, I, 1, u), A: smCut(B, I, slCapT(o.sec[i], o.pl.n), o.pl.n, slCutLit(o.pl.n, v)), T: tiles(I) }); } });
  const D = smRaster(L, w, h, to, Object.assign({}, v, { k: v.k * s }), o.size, o.half ? (p) => sgDot(o.pl.n, p) <= o.pl.d + 1e-5 * o.R : null), q = document.createElement('canvas'); q.width = w; q.height = h; q.getContext('2d').putImageData(new ImageData(D, w, h), 0, 0); c.drawImage(q, 0, 0, v.w, v.h); q.width = q.height = 1;
}
function slSend(gl, r, o, v, px) {
  const G = SLG, pw = Math.round(v.w * px), ph = Math.round(v.h * px), f = o.f, all = f.cut && !o.half, key = r.id + '|' + r.pk + (o.sx ? '|' + r.sxv : ''); if (G.cv.width < pw || G.cv.height < ph) { G.cv.width = Math.max(G.cv.width, pw); G.cv.height = Math.max(G.cv.height, ph); }
  gl.viewport(0, 0, pw, ph); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(G.p);
  const at = () => { for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, 12 * i); } }, u = G.u, ax = (a, s) => [a[0] * s, a[1] * s, a[2] * s, -sgDot(a, v.C) * s], l = slLight(v), deep = 1 / (2.2 * o.R + 1e-6);
  gl.bindBuffer(gl.ARRAY_BUFFER, G.b); if (G.key !== key) { const L = o.L.map((B, i) => B.gl || (B.gl = slTris(B, slFace(B.q, i)))), A = new Float32Array(L.reduce((a, x) => a + x.length, 0)); let k = 0; G.at = L.map((x) => { A.set(x, k); k += x.length; return [(k - x.length) / 9, x.length / 9]; }); gl.bufferData(gl.ARRAY_BUFFER, A, gl.DYNAMIC_DRAW); G.key = key; } at();
  gl.uniform4fv(u.uX, ax(v.R, 2 * v.k / v.w)); gl.uniform4fv(u.uY, ax(v.U, 2 * v.k / v.h)); gl.uniform4fv(u.uZ, ax(v.d, -deep)); gl.uniform3fv(u.uL, l); gl.uniform3fv(u.uD, v.d); gl.uniform4f(u.uK, ...(o.half ? [...o.pl.n, o.pl.d] : [0, 0, 0, 1])); gl.uniform1f(u.uA, 1);
  gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW); const thin = [], later = [], m = slSurf(o) && slMat(gl, r, o, key), K0 = o.half ? [...o.pl.n, o.pl.d] : [0, 0, 0, 1], see = (B) => m && B.sk && B.sk.L.see;
  o.L.forEach((B, i) => { if (all || B.q.op || see(B)) thin.push([sgDot(sgSub(B.at, v.C), v.d), i]); else if (m && B.sk) later.push(i); else gl.drawArrays(gl.TRIANGLES, ...G.at[i]); });
  let now = 0; const base = () => { if (!now) return; now = 0; smAttr(gl, false); gl.useProgram(G.p); gl.bindBuffer(gl.ARRAY_BUFFER, G.b); at(); }, skin = () => { if (now) return; now = 1; smView(gl, m, ax(v.R, 2 * v.k / v.w), ax(v.U, 2 * v.k / v.h), ax(v.d, -deep), K0, v); gl.bindBuffer(gl.ARRAY_BUFFER, G.mb); smAttr(gl); };
  for (const i of later) { skin(); const S1 = o.L[i].sk; smPart(gl, m, S1.L, S1.P, o.size); gl.drawArrays(gl.TRIANGLES, ...G.mat[i]); }
  if (o.half) {
    const A = slCaps(o); gl.disable(gl.CULL_FACE); if (A.length) { base(); gl.uniform4f(u.uK, 0, 0, 0, 1); gl.bindBuffer(gl.ARRAY_BUFFER, G.c); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STREAM_DRAW); at(); gl.drawArrays(gl.TRIANGLES, 0, A.length / 9); gl.uniform4f(u.uK, ...K0); gl.bindBuffer(gl.ARRAY_BUFFER, G.b); at(); }
    /* what it is made of shows where it is cut */
    o.sec.forEach((s, i) => { const S1 = o.L[i].sk; if (!s || !S1 || !S1.I) return; const T = slCapT(s, o.pl.n); if (!m) return; skin(); gl.uniform4f(m.u.uK, 0, 0, 0, 1); gl.bindBuffer(gl.ARRAY_BUFFER, G.c); const C = smCut(o.L[i], S1.I, T, o.pl.n, slCutLit(o.pl.n, v)); gl.bufferData(gl.ARRAY_BUFFER, C, gl.STREAM_DRAW); smAttr(gl); smPart(gl, m, S1.I, S1.IP, o.size, S1.I.see ? 0.86 : null); gl.drawArrays(gl.TRIANGLES, 0, C.length / 13); gl.uniform4f(m.u.uK, ...K0); gl.bindBuffer(gl.ARRAY_BUFFER, G.mb); smAttr(gl); });
    gl.enable(gl.CULL_FACE);
  }
  gl.depthMask(false); thin.sort((a, b) => a[0] - b[0]).forEach(([, i]) => { const S1 = m && o.L[i].sk; if (!S1) { base(); gl.uniform1f(u.uA, all ? 0.34 : 0.42); gl.drawArrays(gl.TRIANGLES, ...G.at[i]); return; } skin(); smPart(gl, m, S1.L, S1.P, o.size, all ? 0.34 : S1.L.see ? null : 0.42); if (S1.L.see && !all) { gl.cullFace(gl.FRONT); gl.drawArrays(gl.TRIANGLES, ...G.mat[i]); gl.cullFace(gl.BACK); } gl.drawArrays(gl.TRIANGLES, ...G.mat[i]); }); if (o.tank) { base(); const A = sxSheet(o, v); gl.disable(gl.CULL_FACE); gl.uniform1f(u.uA, 0.3); gl.uniform4f(u.uK, 0, 0, 0, 1); gl.bindBuffer(gl.ARRAY_BUFFER, G.c); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STREAM_DRAW); at(); gl.drawArrays(gl.TRIANGLES, 0, A.length / 9); gl.enable(gl.CULL_FACE); } gl.depthMask(true); if (now) smAttr(gl, false);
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
  if (f.net) { slNetDraw(P, o, v, pal, w0, put, z); return; } const tst = f.test && sxOn();
  const cen = v.to(o.C), G = [], H = [], pl = o.pl, V = o.L.map(() => []);
  /* the plane that cuts: a sheet a little larger than the figure, behind the lines */
  let sheet = null; if (pl) { const [a, b] = sgFrame(pl.n), q = 1.12, X = [0, 0, 0, 0]; o.L.forEach((B) => { const e = (u) => { let m = -1e9, n = 1e9; const pts = B.q.k === 'sph' ? [sgAdd(B.at, u, B.q.r), sgAdd(B.at, u, -B.q.r)] : B.P; for (const p of pts) { const s = sgDot(sgSub(p, pl.c), u); m = Math.max(m, s); n = Math.min(n, s); } return [n, m]; }, x = e(a), y = e(b); X[0] = Math.min(X[0], x[0]); X[1] = Math.max(X[1], x[1]); X[2] = Math.min(X[2], y[0]); X[3] = Math.max(X[3], y[1]); }); sheet = [[X[0], X[2]], [X[1], X[2]], [X[1], X[3]], [X[0], X[3]]].map(([s, t]) => sgAdd(sgAdd(pl.c, a, s * q), b, t * q)); if (!o.half) o.sec.forEach((s) => { if (s) P.poly(s.loops.map((L) => L.map(v.to)), SL_CUT, 0.86); }); P.poly([sheet.map(v.to)], pal.accent, 0.09); }
  o.L.forEach((B, i) => { const put1 = (s, R) => { if (s === 3) G.push(R); else if (s === 1) H.push(R); else if (s === 0) V[i].push(R); }, line = (L) => slRuns(o, v, L, i, put1); for (const e of B.M.E) { const L = e.p.map((k) => B.P[k]); if (e.n) L.n = e.n.map(B.dir); line(L); } for (const L of sgSky(B, v.d)) slRuns(o, v, L, i, L.n ? (s, R) => { if (s !== 1) put1(s, R); } : put1, null, 1); });
  if (sheet) { const E = [[], []]; const Q = sheet.concat([sheet[0]]); slRuns(Object.assign({}, o, { half: false, f: Object.assign({}, f, { cut: null }) }), v, Q, -1, (s, R) => E[s ? 1 : 0].push(R), pl.n); P.line(E[1], pal.accent, 1.1, [3, 4], 0.45); P.line(E[0], pal.accent, 1.3, null, 0.75); }
  P.line(G, pal.soft, 1.1, null, 0.55); P.line(H, pal.soft, w0 * 0.72, D);
  o.L.forEach((B, i) => P.line(V[i], i === sel && !tst ? pal.accent : o.sx ? '#1B222C' : slLook(B.q) ? smInk(slLook(B.q)) : pal.ink, i === sel && !tst ? w0 * 1.25 : o.sx ? w0 * 0.7 : w0));
  if (pl) o.sec.forEach((s, i) => { if (!s) return; const A = [], C = []; for (const L of s.loops) slRuns(o, v, L.concat([L[0]]), i, (t, R) => (t === 0 ? A : C).push(R), pl.n); P.line(C, '#9A5B0B', 1.3, D); P.line(A, '#9A5B0B', w0); });
  if (f.ax) slAxes(P, o, v, pal, r, put, z, w0);
  /* the sizes: of all parts when asked for, else of the one that is chosen */
  o.L.forEach((B, i) => { if (!tst && ((f.marks && f.marks.d) || i === sel)) slSizes(P, o, v, pal, B, i, put, free, z, cen); });
  if (f.marks && f.marks.l) { let n = 0; for (const B of o.L) for (const c of B.M.C) { if (n > 25) break; const p = v.to(B.P[c]), m = v.to(B.at), l = Math.hypot(p[0] - m[0], p[1] - m[1]) || 1; put(String.fromCharCode(65 + n++), p[0] + (p[0] - m[0]) / l * 13 * tk, p[1] + (p[1] - m[1]) / l * 13 * tk, { z: z * 1.06, s: 1, c: pal.ink, halo: pal.bg }); } }
  if (f.marks && f.marks.p) slPoints(P, o, v, pal, put, z, w0);
  if (tst) { sxOver(P, o, v, pal, r, v.hh || v.h); if (r && r.mode === 'test') return; }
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
  const W1 = [...SLR.values()].filter((r) => r.sm && r.cv && r.cv.isConnected && !offView(r.cv)); if (W1.length) { any = true; if (!hold) { const n = SMK.n; if (!smWork(5) || SMK.n !== n) for (const r of W1) { r.sm = 0; r.need = 1; } } }
  for (const r of SLR.values()) if (r.need && r.cv && r.cv.isConnected && !offView(r.cv)) any = true; if (any || SLG.job) slKick();
}
/* a box that was out of sight is drawn when it comes into view */
let slSeen = null; const slWatch = (cv) => { if (!('IntersectionObserver' in window)) return; if (!slSeen) slSeen = new IntersectionObserver((L) => { if (L.some((e) => e.isIntersecting) && [...SLR.values()].some((r) => r.need || r.sm)) slKick(); if (L.some((e) => !e.isIntersecting)) slRest(); }); slSeen.observe(cv); };
function slWake(r) { r.need = 1; r.at = SLT.fr; slKick(); }
function slDraw(r) {
  const t0 = performance.now(), f = r.f, w = r.w = r.cv.clientWidth || r.w || 400, h = w * f.as, N = r.L && r.fk === r.pk ? 0 : 1; r.need = 0;
  const h1 = h - sxBand(f, h, r.tk || 1); if (N) { r.o = slReady(sxFig(f)); r.fk = r.pk; r.L = 1; } const o = r.o; o.f0 = f; if (!f.test) o.f = f; else { o.f = Object.assign({}, o.f, { marks: f.marks, test: f.test }); if (sxOn()) { if (sxGrids(f.test.q) || f.test.q === 'fl') sxNeed(f); sxDress(r, o); sxKick(); } } if (r.h1 !== h1) { r.h1 = h1; r.jump = 1; } const k = slFit(o, w, h1, r.cam[1]), to = { C: o.C, k };
  /* another size of figure: the box follows gently, and not at all while a hand is on it */
  if (!r.fit || r.jump) { r.fit = to; r.jump = 0; } else if (!r.held || r.held.k === 'view') { const near = sgDist(r.fit.C, to.C) < 0.004 * o.R && Math.abs(r.fit.k / to.k - 1) < 0.004; if (near || slLow()) r.fit = to; else { r.fit = { C: sgAdd(r.fit.C, sgSub(to.C, r.fit.C), 0.3), k: r.fit.k * Math.pow(to.k / r.fit.k, 0.3) }; r.need = 1; } }
  const v = slView(r.cam, r.fit.C, r.fit.k, w, h1), pg = $('#page'), zp = pg ? pg.getBoundingClientRect().width / W : 1; v.hh = h; r.v = v; const tk0 = r.tk; r.tk = sgClamp(0.82 / (zp || 1), 1, 1.9); if (f.test && Math.abs(r.tk - (tk0 || 1)) > 0.02) r.need = 1;
  const px = Math.min((window.devicePixelRatio || 1) * Math.max(0.5, zp), Math.sqrt((r.held ? 9e5 : 1.6e6) / (w * h))), gl = f.lf || f.net || !o.L.length ? null : slGL();
  if (f.lf && !f.net && sxOn() && sxLift(r, o, v, px)) return; /* a lifted piece is drawn as it is */
  if (gl) slSend(gl, r, o, v, px); else { const c = slCanvas(r, w, px); c.setTransform(px, 0, 0, px, 0, 0); const P = slOnCanvas(c); if (!f.net) { if (o.L.length && slSurf(o) && !r.held) slPoints2(c, r, o, v); else slSoft(P, o, v, r.pal); } slOver(P, o, v, r.pal, r); r.how = 'canvas'; r.shown++; }
  const ms = performance.now() - t0; r.ms = r.ms ? r.ms * 0.9 + ms * 0.1 : ms;
}

/* ---------- the still picture, and the item ---------- */
function slStill(f, w, framed) {
  f = sgClean(f); const h = Math.round(w * f.as), h1 = h - sxBand(f, h, 1), g = sxFig(f), X0 = f.test && !f.net && sxOn(), o = slReady(g, X0 ? (g.parts.length > 2 ? 16 : 24) : 40), v = slView(f.view || SL_CAM, o.C, slFit(o, w, h1, (f.view || SL_CAM)[1]), w, h1), pal = slPaper(f, framed), P = slOnSvg(), R = f.test && !f.net ? sxHave(f) : null, X = f.test && !f.net && sxOn() ? sxPaint(f, R, null) : null, o2 = slReady(g); o.sx = o2.sx = X; o.f0 = o2.f0 = f; v.hh = h; if (!f.net) slSoft(P, o, v, pal); slOver(P, o2, v, pal, null);
  return '<svg xmlns="http://www.w3.org/2000/svg"' + (f.test && sxOn() && (!R || R.st === 'done') ? ' data-sx="' + sxTag(f) + '"' : '') + ' viewBox="0 0 ' + w + ' ' + h + '">' + P.out.join('') + '</svg>';
}
const slTitle = (f) => { const n = {}; f.parts.forEach((q) => { const t = sgName(q); n[t] = (n[t] || 0) + 1; }); return Object.keys(n).join(' ') || 'แกน x y z'; };
function slItem(f, w) { f = sgClean(f); w = Math.round(w); return { solid: f, svg: slStill(f, w), ar: Math.round(f.as * 1e4) / 1e4, w, tfit: 1, alt: slTitle(f) }; }
const slMine = (it) => !!it && !S.present && !S.show && !it.lock && !(typeof pageLock === 'function' && pageLock()) && !(it.by === 'teacher' && isStudentSide()) && !(typeof zoPin === 'function' && zoPin(it));
function slSig(it) { const d = itemsEl.querySelector('.item[data-id="' + it.id + '"]'); if (d) d._sig = JSON.stringify(Object.assign({}, it, { x: 0, y: 0, w: 0 })); }
const slKey = (f) => JSON.stringify([f.parts, f.ax, f.cut, f.net, f.unit].concat(f.test && sxOn() ? [f.test.q, f.test.cmp, f.test.q === 'fl' || f.test.q === 'bu' ? f.test : 0] : []));
/* a change: at once on the screen (slSet), and kept as one step of undo when the hand lets go (slSave). How it is turned is kept too, but
   that is not a step of undo */
function slSet(r, fn) { fn(r.f); r.f = sgClean(r.f); r.pk = slKey(r.f); slWake(r); }
function slSave(r, quiet) {
  const it = findItem(r.id); if (!slMine(it)) return; if (it.type === 'img') { sxLfSave(r, it, quiet); return; } r.f.view = r.cam.map(sgR); const f = sgClean(r.f), js = JSON.stringify(f); if (js === r.saved) return;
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
    + '.solidbox .slbar button{font:500 calc(14.5px*var(--k))/1.2 var(--ui);min-height:calc(44px*var(--k));padding:0 calc(12px*var(--k));border-radius:calc(11px*var(--k));border:1px solid #CBD3DE;background:#FFFFFF;color:#14181F;cursor:pointer;white-space:nowrap;touch-action:manipulation}.solidbox .slbar button[aria-pressed="true"]{background:#2F4BB8;border-color:#2F4BB8;color:#FFFFFF}'
    + '.solidbox .slbar .slc{width:calc(44px*var(--k));padding:0;border-radius:50%;border:2px solid #CBD3DE}.solidbox .slbar .slc[aria-pressed="true"]{border-color:#2F4BB8;border-width:3px}.solidbox .sln{display:inline-flex;align-items:center;gap:calc(5px*var(--k));white-space:nowrap}.solidbox .sln input{font:600 calc(16px*var(--k))/1.2 var(--ui);width:calc(58px*var(--k));min-height:calc(44px*var(--k));box-sizing:border-box;padding:0 calc(8px*var(--k));border:1px solid #CBD3DE;border-radius:calc(10px*var(--k));background:#FFFFFF;color:#14181F;text-align:right}'
    + '.solidbox .sls{display:flex;flex:1 1 calc(210px*var(--k));align-items:center;gap:calc(8px*var(--k));white-space:nowrap}.solidbox .sls input{flex:1 1 calc(80px*var(--k));min-width:0;height:calc(44px*var(--k));margin:0;accent-color:#2F4BB8;touch-action:none}.solidbox .sls output{min-width:calc(58px*var(--k));text-align:right;font-weight:600;font-variant-numeric:tabular-nums}'
    + '.solidbox .slt{font-size:calc(15.5px*var(--k));line-height:1.55;font-variant-numeric:tabular-nums}.solidbox .slt span{display:inline-block}.solidbox .slt i{font-family:"Times New Roman",serif;font-size:1.08em}.solidbox .slt div{overflow-wrap:break-word}'
    + 'body.slopen #bAddBelow{visibility:hidden}body.present .solidbox .slbar,body.showscr .solidbox .slbar{display:none}'; s.textContent += SM_CSS + SX_CSS; document.head.appendChild(s);
}
function slBuild(d, it) {
  slCss(); for (const [id, q] of SLR) if (q.cv && !q.cv.isConnected && !findItem(id)) { if (slSeen) slSeen.unobserve(q.cv); q.cv.width = q.cv.height = 1; if (q.bar) q.bar.remove(); SLR.delete(id); slRest(); }
  if (!sgKnown(it.solid)) { d.innerHTML = cleanSvg(it.svg) || ''; return; } /* from a newer app: its picture, and nothing of it is written over */
  const f = sgClean(it.solid), js = JSON.stringify(f); let r = SLR.get(it.id); if (!r) { r = { id: it.id, sel: -1, mode: '', shown: 0, gone: 0, at: 0, need: 1, cam: (f.view || SL_CAM).slice(), jump: 1 }; SLR.set(it.id, r); }
  if (r.saved !== js) { if (r.f && f.view && JSON.stringify(f.view) !== JSON.stringify(r.cam.map(sgR))) r.cam = f.view.slice(); r.f = f; r.saved = js; if (typeof r.sel === 'number' && r.sel >= f.parts.length) r.sel = -1; if (r.mode === 'net' && !f.net) r.mode = ''; if (r.mode === 'cut' && !f.cut) r.mode = ''; if (r.mode === 'test' && !f.test) r.mode = ''; if (sxOn() && f.test && sxTimed(f.test) && r.sxp == null) { r.sxp = 0; r.sxgo = { t0: sxNow(), p0: 0 }; } }
  r.pk = slKey(r.f); r.pal = slPaper(r.f, it.fr); r.mine = slMine(it) && !it.still; if (!r.mine) slShut(r); d.innerHTML = ''; d.classList.remove('svg'); d.classList.add('solidbox', 'live', 'no-ink'); r.el = d;
  if (!r.cv) { r.cv = slEl('canvas', 'slcv'); r.cv.setAttribute('role', 'img'); slHands(r.cv, r); slWatch(r.cv); if ('ResizeObserver' in window) new ResizeObserver(() => { if (r.cv.clientWidth && Math.abs(r.cv.clientWidth - r.w) > 0.5) { r.jump = 1; slWake(r); } }).observe(r.cv); }
  r.cv.setAttribute('aria-label', slTitle(r.f)); r.cv.style.aspectRatio = '1000 / ' + Math.round(1000 * f.as); if (!('aspectRatio' in r.cv.style)) r.cv.style.height = Math.round((it.w || 400) * f.as) + 'px'; d.appendChild(r.cv); if (f.test && f.test.q === 'fl' && sxOn()) { if (!r.cv2) r.cv2 = slEl('canvas', 'sxcv'); d.appendChild(r.cv2); sxKick(); } d._hot = (e) => slHot(r, e); if (r.open) slBar(r); slWake(r);
}
/* the page was enlarged: drawn again, as sharp as it now is */
function slRedraw() { for (const r of SLR.values()) if (r.cv && r.cv.isConnected) { r.need = 1; if (r.open) slPlace(r); } slKick(); }

/* ---------- the strip under the figure ---------- opened by a tap on a part, gone with a tap anywhere else */
function slOpen(r, sel) { r.sel = sel; r.open = true; for (const q of SLR.values()) if (q !== r) slShut(q); if (r.mode === 'net' && (!r.f.net || !r.f.parts[sel] || r.f.net.id !== r.f.parts[sel].id)) r.mode = ''; if (!r.mode && r.f.test && sxOn() && typeof sel === 'number') r.mode = 'test'; slBar(r); slWake(r); }
function slShut(r) { if (!r.open) return; r.open = false; r.sel = -1; r.mode = ''; r.pal2 = 0; if (r.bar) { r.bar.remove(); r.bar = null; } if (r.el) r.el.classList.remove('slon'); if (![...SLR.values()].some((q) => q.open)) document.body.classList.remove('slopen'); slWake(r); }
document.addEventListener('pointerdown', (e) => { for (const r of SLR.values()) if (r.open && !(r.el && r.el.contains(e.target))) slShut(r); }, true);
function slPlace(r) {
  const b = r.bar, d = r.el; if (!b || !d || !d.isConnected) return; const pg = $('#page'), z = pg ? pg.getBoundingClientRect().width / W : 1, k = z > 0.05 ? sgClamp(0.98 / z, 1, 3.1) : 1; b.style.setProperty('--k', k.toFixed(3));
  const x = d.offsetLeft, w = Math.min(W - 16, Math.max(d.offsetWidth, 470 * k)), l = Math.min(W - 8 - w, Math.max(8, x + (d.offsetWidth - w) / 2)) - x; b.style.width = Math.round(w) + 'px'; b.style.left = Math.round(l) + 'px'; b.style.maxHeight = 'none';
  /* on the side where the reader sees more of it, under the tools; what does not fit there scrolls inside */
  const vp = $('#viewport').getBoundingClientRect(), dk = $('#dock'), db = dk ? dk.getBoundingClientRect() : null, box = r.cv.getBoundingClientRect(), top = db && db.height && db.width > vp.width * 0.4 && db.top < vp.top + 120 ? Math.max(vp.top, db.bottom) : vp.top, g = 8 * z * k, nv = $('.pagenav'), nb = nv && nv.getBoundingClientRect(), dn = (nb && nb.height && nb.top > box.bottom && nb.right > box.left && nb.left < box.right ? nb.top : vp.bottom) - box.bottom - g, up = box.top - top - g, h = b.offsetHeight * z, side = dn >= h || dn >= up ? 0 : 1; b.classList.toggle('up', !!side); b.style.maxHeight = Math.round(Math.max(side ? up : dn, 190) / (z || 1)) + 'px';
}
function slBtn(t, on, fn, cls) { const b = slEl('button', cls || '', t); b.type = 'button'; if (on != null) b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.onclick = fn; return b; }
/* a number that is typed; dragging a handle on the figure writes into it too (r.sync) */
function slField(r, name, get, set, unit, o) {
  o = o || {}; const l = slEl('label', 'sln'), i = slEl('input'); l.append(slEl('span', '', name), i); if (unit) l.append(slEl('span', '', unit)); i.type = 'text'; i.inputMode = 'decimal'; i.autocomplete = 'off'; i.setAttribute('aria-label', name); if (o.wide) i.style.width = 'calc(92px*var(--k))'; const val = () => (o.un && o.un() ? '' : (o.fmt || slN)(get()).replace(/,/g, '').replace('−', '-')), show = () => { if (document.activeElement !== i) i.value = val(); }; show(); r.sync.push(show);
  i.onfocus = () => i.select(); i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }; i.onchange = () => { const v = parseFloat(o.wide ? String(i.value).replace(/,(?=\d{3})/g, '').replace(',', '.').replace(/−/g, '-').replace(/\s*(?:[x×*]\s*)10\s*\^?\s*(?=[-+]?\d)/i, 'e') : String(i.value).replace(',', '.').replace('−', '-')); if (isFinite(v) && (o.neg || v > 0)) { slSet(r, () => set(v)); slSave(r); } i.value = ''; slSync(r, true); i.value = val(); }; return l;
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
/* the materials and ways of painting (smStrip of solidmat.js) for part i, into the bar b */
function slStrip(r, b, i) {
  if (!r.st || r.st.i !== i) r.st = { i }; b.append(...smStrip({ parts: r.f.parts, i, unit: r.f.unit, st: r.st, c: SL_COL[i % 6], plain: SL_COL.map((c, n) => [c, 'สี' + SL_CNAME[n]]), btn: slBtn, draw: () => slBar(r), set: (P) => { slSet(r, () => { r.f.parts = P; }); slSave(r); slBar(r); }, ask: (fn) => { const g = () => { if (b.isConnected && (S.penDown > 0 || fn())) requestAnimationFrame(g); }; requestAnimationFrame(g); } }));
}
function slBar(r) {
  if (!r.mine || !r.el) return; const f = r.f, u = f.unit, b = slEl('div', 'slbar'), row = (...L) => { const e = slEl('div', 'slr'); e.append(...L.filter(Boolean)); b.appendChild(e); return e; }, i = r.sel, q = typeof i === 'number' ? f.parts[i] : null, act = (fn) => () => { slSet(r, fn); slSave(r); slBar(r); }, mode = (m, on, off) => () => { const was = r.mode === m; r.mode = was ? '' : m; r.pal2 = 0; slSet(r, () => (was ? off && off() : on && on())); slSave(r); slBar(r); }; r.sync = [];
  for (const t of ['pointerdown', 'pointerup', 'pointermove', 'wheel']) b.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  if (q) {
    const S1 = SGK[q.k].s(q), last = S1.filter((x) => x[0] !== 'n').length - 1; row(slEl('b', '', sgName(q)), ...((r.pal2 && !r.mode && flagOn('solidmat')) || r.mode === 'test' ? [] : S1) /* while a colour is chosen the samples need the room */.map(([k, n], j) => slField(r, n, () => { return sgGet(r.f.parts[i] || q, k); }, (v) => { r.f.parts = sgResize(r.f.parts, i, k, k === 'n' ? Math.round(v) : v); }, j === last ? u : '')));
    if (!r.mode && SGK[q.k].turn) row(slSlide(r, 'หมุนรอบแกน', 10, 360, 1, () => r.f.parts[i].a, (v) => { r.f.parts[i] = sgSet(r.f.parts[i], 'a', Math.abs(v / 45 - Math.round(v / 45)) < 0.06 ? 45 * Math.round(v / 45) : v); }, (v) => slN(v) + '°'), ...(sgHollow(sgLoop(q.p), 0.05 * q.r) ? [slBtn('กลวง', !!q.t, act(() => { r.f.parts[i] = sgSet(r.f.parts[i], 't', q.t ? 0 : Math.max(0.05, Math.round(q.r * 0.12 * 10) / 10)); })), q.t ? slField(r, 'ผนังหนา', () => r.f.parts[i].t || 0, (v) => { r.f.parts[i] = sgSet(r.f.parts[i], 't', v); }, u) : null] : []));
    if (!r.mode && f.sk && q.id === SK_ID) slSkRow(r, i, row, act);
    if (r.mode) b.firstChild.insertBefore({ cut: () => slBtn('ภาคตัด', true, mode2('cut')), net: () => slBtn('คลี่', true, mode2('net')), mea: () => slBtn('วัด', true, mode('mea')), add: () => slBtn('เพิ่มรูป', true, mode('add')), test: () => slBtn('ทดสอบ', true, act(() => { r.f.test = null; r.mode = ''; r.sxgo = null; r.sxp = null; })) }[r.mode](), b.firstChild.children[1] || null);
    else { const mats = r.pal2 && flagOn('solidmat'); /* the choosing comes right under the name, the other words after it */ if (mats) { b.firstChild.insertBefore(slBtn('สี', true, () => { r.pal2 = 0; slBar(r); }), b.firstChild.children[1] || null); slStrip(r, b, i); } row(mats ? null : slBtn('สี', !!r.pal2, () => { r.pal2 = r.pal2 ? 0 : 1; slBar(r); }), slBtn('โปร่งใส', !!q.op, act(() => { const x = r.f.parts[i]; if (x.op) delete x.op; else x.op = 0.4; })), slBtn('ขนาด', !!(f.marks && f.marks.d), act(() => slMark(r.f, 'd'))), slBtn('ภาคตัด', !!f.cut, mode2('cut')), slBtn('วัด', r.mode === 'mea', mode('mea')), sxOn() ? slBtn('ทดสอบ', !!f.test, () => { sxStart(r); r.mode = 'test'; r.pal2 = 0; slSave(r); slBar(r); }) : null, flagOn('solidout') ? slBtn('เขียนแบบ', null, () => slDraft(r)) : null, ivOn() ? slBtn(tr('รุ่น', 'Versions'), null, () => { slShut(r); ivOpen(r.id); }) : null, sgNets(q) ? slBtn('คลี่', !!f.net, mode2('net')) : null, slBtn('เพิ่มรูป', r.mode === 'add', mode('add')), f.ax ? null : slBtn('แกน x y z', false, act(() => { r.f.ax = { L: Math.max(1, Math.ceil(1.35 * Math.max(...sgBounds(r.o.L)[1]))), tick: 1 }; })), SGK[q.k].round || !slNamed(r, i) ? null : slBtn('ชื่อมุม', !!(f.marks && f.marks.l), act(() => slMark(r.f, 'l'))), f.parts.length > 1 || f.ax ? slBtn('ลบรูปนี้', null, act(() => { r.f.parts.splice(i, 1); if (r.f.net) r.f.net = null; r.sel = r.f.parts.length ? Math.max(0, i - 1) : 'ax'; })) : null); }
    if (r.pal2 && !flagOn('solidmat')) row(...SL_COL.map((c, n) => { const e = slBtn('', (q.c || SL_COL[i % 6]) === c, act(() => { r.f.parts[i].c = c; }), 'slc'); e.style.background = c; e.setAttribute('aria-label', 'สี' + SL_CNAME[n]); return e; }));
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
  r.sxSay = r.sxT = null; if (r.mode === 'test' && f.test && q) sxStrip(r, b, i, row, act);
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
  const pts = new Map(); let d0 = 0, z0 = 1, moved = 0, t0 = 0, last = 0, ht = 0;
  cv.addEventListener('pointerdown', (e) => {
    clearTimeout(ht); if (e.button > 0 || slBusy(r) || (e.pointerType === 'touch' && S.penDown > 0)) return; const p = slAt(r, e); if (e.pointerType === 'pen' && !slHot(r, e) && (S.tool === 'pen' || S.tool === 'hl' || S.tool === 'eraser')) return; if (!pts.size && !slNear(r, p, p[2]) && !slKnob(r, p, p[2], e)) { slShut(r); return; }
    e.stopPropagation(); e.preventDefault(); if (document.activeElement && r.bar && r.bar.contains(document.activeElement)) document.activeElement.blur(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } if (e.isPrimary) pts.clear(); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) { moved = 0; t0 = performance.now(); const h = r.mine && r.open ? slKnob(r, p, p[2], e) : null; r.held = h ? Object.assign({ f0: JSON.parse(JSON.stringify(r.f)), x0: p[0], y0: p[1], hit: 1 }, { h, k: h.k }) : { k: 'view' }; /* pressed and held, it is taken along, as a picture is */ if (!h && r.mine) { const at = { pointerId: e.pointerId, pointerType: e.pointerType, clientX: e.clientX, clientY: e.clientY }; ht = setTimeout(() => { if (pts.size === 1 && moved < 8 && r.held && r.held.k === 'view' && boxTake(r.id, at)) { pts.clear(); r.held = null; slShut(r); try { if (navigator.vibrate) navigator.vibrate(12); } catch (x) { /* fine */ } } }, 450); } } else { r.held = { k: 'view', two: 1 }; const [a, b] = [...pts.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = r.cam[2]; }
  });
  cv.addEventListener('pointermove', (e) => {
    const o = pts.get(e.pointerId); if (!o || !r.held) return; e.stopPropagation(); const dx = e.clientX - o[0], dy = e.clientY - o[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.hypot(dx, dy);
    if (pts.size >= 2) { const [a, b] = [...pts.values()]; if (d0 > 8) r.cam[2] = sgClamp(z0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / d0, 0.5, 5); slWake(r); return; }
    if (r.held.two || (moved < 6 && r.held.k === 'view')) return; if (r.held.k === 'view') { r.cam[0] -= dx * 0.55; r.cam[1] = sgClamp(r.cam[1] + dy * 0.5, -90, 90); slWake(r); return; } const p = slAt(r, e); slPull(r, p[0] - r.held.x0, p[1] - r.held.y0); slSync(r);
  });
  const up = (e) => {
    clearTimeout(ht); if (!pts.delete(e.pointerId)) return; e.stopPropagation(); if (pts.size) { d0 = 0; return; } const h = r.held, t = performance.now(), tap = e.type === 'pointerup' && moved < 8 && t - t0 < 500; r.held = null; slWake(r); if (h && h.k !== 'view') { if (moved < 1) return; if (h.k === 'move') slSet(r, () => { r.f.parts[r.sel] = sgRest(r.f.parts, r.sel); }); slSave(r); slBar(r); return; }
    if (!tap) { last = 0; if (moved >= 6 || (h && h.two)) slSave(r, true); return; }
    if (t - last < 340) { last = 0; r.cam = SL_CAM.slice(); if (r.f.net) { r.cam0 = r.cam.slice(); slFace3(r); } slWake(r); slSave(r, true); return; } last = t; slTap(r, slAt(r, e));
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  let wt = 0; cv.addEventListener('wheel', (e) => { if (slBusy(r) || !slNear(r, slAt(r, e), 1)) return; e.preventDefault(); e.stopPropagation(); r.cam[2] = sgClamp(r.cam[2] * Math.exp(-e.deltaY * 0.0015), 0.5, 5); slWake(r); clearTimeout(wt); wt = setTimeout(() => slSave(r, true), 400); }, { passive: false });
}
function slTap(r, p) {
  if (!r.mine || !r.o) return; const f = r.f; if (f.net) { slOpen(r, f.parts.findIndex((q) => q.id === f.net.id)); if (r.mode !== 'net') { r.mode = 'net'; slBar(r); } return; } const k = p[2], q = slPick(r, p, 14 * k);
  if (r.mode === 'test' && f.test) { sxTap(r, p); return; }
  if (r.mode === 'mea') { if (!q) { slShut(r); return; } const s = q.snap ? q.snap.p : q.hit.p; slSet(r, () => { const m = Object.assign({}, r.f.marks), L = (m.p || []).slice(); if (L.length > 2) L.length = 0; if (L.length && sgDist(L[L.length - 1], s) < 1e-6 * r.o.R) return; L.push(s.map(sgR)); m.p = L; r.f.marks = m; }); slSave(r); slBar(r); return; }
  if (q && q.hit) { slOpen(r, q.hit.i); return; } if (q && q.snap && !f.ax) { slOpen(r, q.snap.i); return; } if (f.ax) { slOpen(r, 'ax'); return; } slShut(r);
}
/* pulling a handle by (x, y) from where it was taken; round numbers when the figure is large enough for them */
function slPull(r, x, y) {
  if (r.held.h.k[0] === '*') { sxPull(r, r.held.h, r.held.x0 + x, r.held.y0 + y); return; }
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
  const to = (k, an) => () => { const m = slSolid(R, k, an); if (m.say) { toast(m.say, 3600); return; } slSet(r, () => { m.part.c = r.f.parts[i].c; if (r.f.parts[i].m) m.part.m = r.f.parts[i].m; r.f.parts[i] = m.part; r.f.sk.r = k; r.f.sk.an = an; r.f.net = r.f.cut = null; if (r.f.marks) delete r.f.marks.p; }); r.cam = slSkView(m.part); r.jump = 1; slSave(r); slBar(r); }, L = R.list.length > 1 ? R.list.map((k) => slBtn(SK_NAME[k], f.sk.r === k, to(k, R.an))) : [];
  if (f.sk.r === 'vws') L.push(...[1, 3].map((n) => slBtn('มุมที่' + SL_NB + n, f.sk.an === n, to('vws', n)))); if (f.sk.r === 'ext' || f.sk.r === 'swp') L.push(slBtn('ตั้งขึ้น', !!r.f.parts[i].rot[1], act(() => { const q = r.f.parts[i]; q.rot = q.rot[1] ? [0, 0, 0] : [0, 90, 0]; r.f.parts[i] = sgRest(r.f.parts, i); }))); if (L.length) row(...L);
}
/* from the strokes that are selected: the drawing stays, the solid comes beside it as large as it was drawn, ready to be pulled */
/* test: straight on to its tests of electricity, heat, flow and load (solidtest.js) */
/* told: { V: the voltage written beside it } or { un: 1 }, written and not read */
function slFromSel(test, told, mat) {
  if (!S.sel || !S.page) return; const st = S.sel.strokes.map(findStroke).filter((s) => s && s.p && s.k !== 'h'), box = S.sel.box.slice(); if (!st.length) return; const K = srKeep(st.map((s) => strokePts(s.p))), R = srRead(srBackL(K)); if (!R) { toast('ยังไม่เห็นเส้นขอบที่ปิดหรือเส้นข้างแกน ลองวงให้ครบทุกเส้น', 3600); return; }
  const k = R.list[0], m = slSolid(R, k, R.an); if (m.say) { toast(m.say, 4200); return; } if (typeof mat === 'string' && Object.prototype.hasOwnProperty.call(SX_MN, mat)) m.part.m = mat; const f = { v: 1, unit: 'cm', mark: 1, as: 0.9, parts: [m.part], sk: { r: k, an: R.an, L: K }, view: slSkView(m.part), ink: /^#[0-9a-f]{6}$/i.test(st[0].c || '') ? st[0].c : '' };
  const o = slReady(sgClean(f)), full = Math.round(2 * (o.R * SL_U + SL_PAD) / f.as), top = Math.min(640, Math.max(260, full)); let at = null, w = top; for (const x of [1, 0.88, 0.76, 0.64, 0.54].map((z) => Math.round(top * z))) { if (x < 220) break; const q = placeNear(box, x, x * f.as, { side: true }); if (q && (q[0] >= box[2] - 4 || q[0] + x <= box[0] + 4)) { at = q; w = x; break; } }
  if (!at) { w = Math.min(top, 420); at = placeNear(box, w, w * f.as, {}) || freeSpot(w, w * f.as, [box[0], box[3] + 8], true) || [clamp(box[0], PAGE_M, W - w - PAGE_M), Math.min(box[3] + 16, H - w * f.as)]; } f.cw = w / Math.min(SL_U, (w * f.as / 2 - SL_PAD) / o.R);
  const had = new Set((S.page.items || []).map((x) => x.id)); clearSel(); addItem(Object.assign({ type: 'svg', x: Math.round(at[0]), y: Math.round(at[1]) }, slItem(f, w))); const it = (S.page.items || []).find((x) => !had.has(x.id)); if (!it) return; if (S.tool === 'lasso') setTool('pen');
  const z = S.base * S.zoom, vh = vp.clientHeight, y0 = S.ty + at[1] * z, y1 = y0 + w * f.as * z, low = 236, go = y0 < 80 ? 80 - y0 : y1 > vh - low ? -Math.min(y1 - vh + low, y0 - 80) : 0; if (go) { S.ty += go; clampT(); applyT(); } const r = SLR.get(it.id); if (r) slOpen(r, 0); if (r && test === 'test' && sxOn()) { sxStart(r); if (told) r.f.test = Object.assign({}, r.f.test, told); r.mode = 'test'; r.pal2 = 0; slSave(r); slBar(r); }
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
/* the drawing of the figure and the files to print it (solidout.js) */
const slDraft = (r) => planGate('solidout') && (ivMade(r.id), 1) && withMod('solidout', () => sxOpen({ f: r.f, shut: () => slShut(r), box: () => { const it = findItem(r.id); return it ? [it.x, it.y, it.x + (it.w || 400), it.y + (it.w || 400) * (it.ar || 1)] : [60, 60, 460, 400]; }, keep: (d) => { if (!SLR.has(r.id) || !r.mine || JSON.stringify(sgClean(Object.assign({}, r.f, { dwg: d })).dwg || 0) === JSON.stringify(r.f.dwg || 0)) return; slSet(r, () => { r.f.dwg = d; }); slSave(r, true); } }))();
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

/* ---------- testing what a made thing does (tasks 9.15, 9.16; switch "mattest"; in the part "solid") ----------
   A solid (it.solid) with it.solid.test = { q: el | ht | fl | dw | bu | ld, ... } (sgTest in solidgeo.js: only what was chosen) is shown as it
   answers: current, heat, a stream round it, seeping water, floating, a load. The properties, formulas and solvers are app/matcore.js, the
   stream app/fluid3core.js; this file decides what is worked out when, and draws it into the box of app/solid.js.

   What is worked out is kept by what it was worked out from (sxKey), in memory only: every device does it for itself, an older app sees
   the still picture. In a worker, in slices; nothing is asked while a pen or a finger is on the page or the box is out of sight; without
   a worker the same goes a few milliseconds a frame in the page. First a coarse grid (32 cells along the longest side), then 48 where a
   picture that stands is looked at and no formula gives the number; what runs in time stays on 32.
   Formulas come first: where the shape has one, the number is that of the formula and the grid only paints ---------- */
const SX_Q = { el: 'ไฟฟ้า', ht: 'ความร้อน', fl: 'ของไหล', dw: 'น้ำซึม', bu: 'ลอยหรือจม', ld: 'รับน้ำหนัก' }, SX_DEF = { el: 'copper', ht: 'copper', fl: 'pine', dw: 'sand', bu: 'pine', ld: 'steel' }, SX_PROP = { el: 'r', ht: 'k', dw: 'K', fl: 'd', bu: 'd', ld: 'E' };
const SX_PN = { r: ['สภาพต้านทานไฟฟ้า', 'Ω·m'], k: ['สภาพนำความร้อน', 'W/(m·K)'], K: ['ความซึมผ่านได้', 'm²'], d: ['ความหนาแน่น', 'kg/m³'], E: ['มอดุลัสของยัง', 'Pa'], c: ['ความร้อนจำเพาะ', 'J/(kg·K)'] };
const SX_MN = { steel: 'เหล็กกล้า', stainless: 'สเตนเลส', alu: 'อะลูมิเนียม', copper: 'ทองแดง', brass: 'ทองเหลือง', gold: 'ทองคำ', iron: 'เหล็กหล่อ', rust: 'เหล็กขึ้นสนิม', teak: 'ไม้สัก', pine: 'ไม้สน', oak: 'ไม้โอ๊ก', walnut: 'ไม้วอลนัต', ply: 'ไม้อัด', bamboo: 'ไม้ไผ่', concrete: 'คอนกรีต', plaster: 'ปูนปลาสเตอร์', brick: 'อิฐ', stone: 'หินแกรนิต', marble: 'หินอ่อน', tile: 'กระเบื้อง', glass: 'กระจก', acrylicp: 'แผ่นอะคริลิก', plastic: 'พลาสติก', rubber: 'ยาง', leather: 'หนัง', cotton: 'ผ้าฝ้าย', paper: 'กระดาษ', clay: 'ดินเหนียว', sand: 'ทราย', sandstone: 'หินทราย', grass: 'หญ้า' };
const SX = { R: new Map(), G: new Map(), w: null, dead: false, core: null, busy: 0, fw: null, fdead: false, fcore: null, fbusy: 0, raf: 0, tm: 0, n: 0, B: new Map() }, SX_NB = '\u00A0', SX_AIR = 10 /* W/(m2 K), still air with what a warm thing radiates */;
const sxOn = () => typeof flagOn !== 'function' || flagOn('mattest'), sxT = (t) => (typeof UI_LANG === 'string' && UI_LANG !== 'th' && typeof i18nText === 'function' ? i18nText(t) || t : t), sxMat = (id) => sxT(SX_MN[id] || id);
const sxNow = () => (typeof performance === 'object' ? performance.now() : Date.now());

/* ---------- numbers with units, three figures at the most ---------- */
const SX_UP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻' };
const sxSci = (v) => { const e = Math.floor(Math.log10(Math.abs(v)) + 1e-9), m = +(v / Math.pow(10, e)).toPrecision(3); return (m === 1 ? '' : String(m).replace('-', '−') + SX_NB + '×' + SX_NB) + '10' + String(e).replace(/./g, (c) => SX_UP[c]); };
const sxN = (v) => { if (!v) return '0'; const a = Math.abs(v); return a >= 1e5 || a < 1e-3 ? sxSci(v) : (+v.toPrecision(3)).toLocaleString('en-US', { maximumFractionDigits: 6 }).replace('-', '−'); };
function sxU(v, u) { const P = [['p', 1e-12], ['n', 1e-9], ['µ', 1e-6], ['m', 1e-3], ['', 1], ['k', 1e3], ['M', 1e6], ['G', 1e9], ['T', 1e12]]; if (!v) return '0' + SX_NB + u; const a = Math.abs(v) * (1 + 1e-9); let k = P[0]; for (const p of P) if (a >= p[1]) k = p; return a < 1e-12 || a >= 1e15 ? sxSci(v) + SX_NB + u : sxN(v / k[1]) + SX_NB + k[0] + u; }
/* a flow so that the number is one to think of */
const sxFlow = (Q) => { const a = Math.abs(Q); for (const [u, k] of [['ลิตร/วินาที', 1e-3], ['mL/วินาที', 1e-6], ['mL/นาที', 1e-6 / 60], ['mL/ชั่วโมง', 1e-6 / 3600], ['mL/วัน', 1e-6 / 86400]]) if (a >= k * 0.999) return sxN(Q / k) + SX_NB + sxT(u); return sxN(Q * 86400 / 1e-6) + SX_NB + sxT('mL/วัน'); };
const sxTime = (s) => { for (const [u, k] of [['วัน', 86400], ['ชั่วโมง', 3600], ['นาที', 60]]) if (s >= 1.99 * k) return sxN(+(s / k).toPrecision(2)) + SX_NB + sxT(u); return sxN(+s.toPrecision(2)) + SX_NB + sxT('วินาที'); };
const sxLen = (m) => (Math.abs(m) >= 1 ? sxN(m) + SX_NB + 'm' : Math.abs(m) >= 0.01 ? sxN(m * 100) + SX_NB + 'cm' : Math.abs(m) >= 1e-5 ? sxN(m * 1000) + SX_NB + 'mm' : sxU(m, 'm')), sxNice = (x) => { const L = [1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400, 172800, 432000, 864000, 2592000, 7776000]; return x < 1 ? +x.toPrecision(1) : L.find((v) => v >= x * 0.8) || L[L.length - 1]; };
/* LaTeX of matcore (fractions, powers, a few Greek letters) as ordinary letters on the page: works offline and at once */
const SX_G = { rho: 'ρ', pi: 'π', mu: 'μ', Delta: 'Δ', delta: 'δ', sigma: 'σ', times: '×', sum: '∑', ln: 'ln', left: '', right: '', ',': '\u2009' };
function sxTex(t) {
  let i = 0; const el = (g, c, x) => { const e = document.createElement(g); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const run = (end) => { const o = el('span', 'sxf'); let last = o; while (i < t.length && t[i] !== end) { const c = t[i]; if (c === '\\') { const m = /^\\([a-zA-Z]+|,)/.exec(t.slice(i)); i += m[0].length; if (m[1] === 'dfrac') { i++; const a = run('}'); i++; i++; const b = run('}'); i++; const f = el('span', 'sxd'); f.append(a, b); o.appendChild(f); last = f; } else { last = el('span', '', SX_G[m[1]] == null ? m[1] : SX_G[m[1]]); o.appendChild(last); } } else if (c === '^' || c === '_') { i++; let x; if (t[i] === '{') { i++; x = run('}'); i++; } else { x = el('span', '', t[i]); i++; } const s = el(c === '^' ? 'sup' : 'sub'); s.appendChild(x); o.appendChild(s); } else if (c === '{') { i++; o.appendChild(run('}')); i++; } else { const m = /^[a-zA-Z]+/.exec(t.slice(i)); if (m) { o.appendChild(el('i', '', m[0])); i += m[0].length; } else { let s = ''; while (i < t.length && t[i] !== end && !/[a-zA-Z\\^_{}]/.test(t[i])) s += t[i++]; if (!s) { i++; continue; } o.appendChild(document.createTextNode(s.replace(/[=+]/g, (z) => SX_NB + z + SX_NB).replace(/-/g, '−'))); } } } return o; };
  return run('');
}

/* ---------- what is meant: materials, places ---------- */
const sxBase = (q) => { const m = String(q.m || '').split('/')[0]; return m && Object.prototype.hasOwnProperty.call(MT_MAT, m) ? m : ''; };
function sxMats(f, c) { const t = f.test, o = {}; for (const q of f.parts) o[q.id] = c && t.cmp && t.cmp.id === q.id ? t.cmp.m : (t.s && t.s[q.id]) || sxBase(q) || SX_DEF[t.q]; return o; }
const sxOwn = (f, c) => { const t = f.test; if (!t.own) return null; const o = Object.assign({}, t.own); if (c && t.cmp) delete o[t.cmp.id]; return o; };
const sxGeo = (f) => JSON.stringify([f.unit, f.parts.map((q) => { const o = Object.assign({}, q); delete o.c; delete o.m; delete o.op; return o; })]);
function sxBodies(f) { const k = sxGeo(f); let L = SX.B.get(k); if (!L) { L = f.parts.map((q) => sgBody(q)); SX.B.set(k, L); while (SX.B.size > 6) SX.B.delete(SX.B.keys().next().value); } return L; }
const sxBox = (L) => { const b = sgBounds(L); return { lo: b[0], hi: b[1], c: sgMid(b[0], b[1]), s: [0, 1, 2].map((i) => b[1][i] - b[0][i]), big: Math.max(1e-6, ...[0, 1, 2].map((i) => b[1][i] - b[0][i])) }; };
const sxIn = (L, p, me) => L.some((B, i) => i !== me && B.ray(p, [0.5773, 0.5774, 0.57735]).some((s) => s[0] < 0 && s[1] > 0));
/* a point on a face: its middle, or beside the hole in it */
function sxMid(B, f) { const F = B.M.faces[f]; if (F && F.flat && F.loops && F.loops[0]) { const L = F.loops.map((l) => l.map((e) => B.P[e])), c = L[0].reduce((s, p) => sgAdd(s, p, 1 / L[0].length), [0, 0, 0]); if (L.length < 2) return c; let a = L[0][0], b = L[1][0], d = 1e99; for (const p of L[0]) for (const l of L.slice(1)) for (const q of l) { const x = sgDist(p, q) - 1e-3 * p[0]; if (x < d) { d = x; a = p; b = q; } } let far = 0, A = a; for (const p of L[0]) { let m = 1e99, z = null; for (const l of L.slice(1)) for (const q of l) { const x = sgDist(p, q); if (x < m) { m = x; z = q; } } const s = m + 1e-4 * p[0]; if (s > far) { far = s; A = p; b = z; } } return sgMid(A, b); } const t = B.M.T.findIndex((_, i) => B.M.F[i] === f), v = B.M.T[t < 0 ? 0 : t].map((i) => B.P[i]); return sgMul(sgAdd(sgAdd(v[0], v[1]), v[2]), 1 / 3); }
const sxWhole = (B, f) => { const F = B.M.faces[f]; return !!F && (F.flat || B.q.k === 'tube'); };
/* a mark as places on the surface. A flat plate, a flame or a bath meets everything that lies in one plane, so do whole faces: list
   for mtSpots, p where it is written, loops what is outlined, spot: its size */
/* two whole faces that meet in an edge would be joined at once there: then each is touched at a place only */
function sxTouch(f, B, m, face) { const M = sxMarks(f), e = M.a.p === m.p && M.a.f === m.f ? M.b : M.a; if (!e || e.p !== m.p || e.f === m.f || (f.test.q === 'ht' && f.test.air)) return false; const F = B.M.faces[face], G = B.M.faces[e.f]; if (!F || !G || !F.loops || !G.loops) return false; const S = new Set([].concat(...F.loops)); return [].concat(...G.loops).some((i) => S.has(i) || B.P.length < 200 && [...S].some((j) => sgDist(B.P[i], B.P[j]) < 1e-6 * B.rad)); }
function sxPlace(f, L, m) {
  const i = Math.max(0, f.parts.findIndex((q) => q.id === m.p)), B = L[i], face = Math.min(m.f, B.M.faces.length - 1), X = sxBox(L); if (f.test.spot || !sxWhole(B, face) || sxTouch(f, B, m, face)) { const p = m.at ? B.W(m.at) : sxMid(B, face); return { i, face, spot: 0.085 * X.big, list: [{ part: f.parts[i].id, p, r: 0.085 * X.big }], p, n: B.nf[face] || sgUnit(sgSub(p, B.at)), loops: [] }; }
  const o = { i, face, list: [{ part: f.parts[i].id, face }], p: sxMid(B, face), n: B.nf[face], loops: [] }, out = (B, k) => { const F = B.M.faces[k]; if (F.flat) for (const l of F.loops) o.loops.push(l.map((e) => B.P[e])); };
  out(B, face); if (o.n) { const d = sgDot(o.n, B.P[B.M.faces[face].loops[0][0]]); L.forEach((A, j) => A.M.faces.forEach((F, k) => { if ((j === i && k === face) || !F.flat || !A.nf[k] || sgDot(A.nf[k], o.n) < 0.99999 || Math.abs(sgDot(o.n, A.P[F.loops[0][0]]) - d) > 1e-5 * X.big) return; const c = sxMid(A, k); if (sxIn(L, sgAdd(c, o.n, 1e-4 * X.big), j)) return; o.list.push({ part: f.parts[j].id, face: k }); out(A, k); })); } else o.n = sgUnit(sgSub(o.p, B.at));
  return o;
}
/* the two sides that are taken when nobody chose: across a wall of layers through it, else along the longest side; the left, the front or
   the bottom is the first. A thing without flat ends: spots on its far points */
function sxEnds(f) {
  const L = sxBodies(f), X = sxBox(L), same = (a) => f.parts.length > 1 && L.every((B) => [0, 1, 2].every((k) => k === a || (Math.abs(B.bb[0][k] - X.lo[k]) < 1e-3 * X.big && Math.abs(B.bb[1][k] - X.hi[k]) < 1e-3 * X.big))) && L.some((B) => B.bb[1][a] - B.bb[0][a] < X.s[a] * 0.95);
  const pile = [0, 1, 2].filter(same), ax = pile.concat([1, 2, 0].sort((a, b) => X.s[b] - X.s[a] || 0)), end = (a, s) => { let best = null, A = 0; L.forEach((B, i) => B.M.faces.forEach((F, k) => { if (!F.flat || !B.nf[k] || B.nf[k][a] * s < 0.95) return; const v = B.P[F.loops[0][0]][a]; if (Math.abs(v - (s > 0 ? X.hi : X.lo)[a]) > 1e-3 * X.big) return; const b = [0, 1, 2].map((q) => { const w = F.loops[0].map((e) => B.P[e][q]); return Math.max(...w) - Math.min(...w); }), S = b.reduce((x, y, q) => (q === a ? x : x * Math.max(y, 1e-9)), 1); if (S > A * 1.001) { A = S; best = { p: f.parts[i].id, f: k }; } })); return best; };
  if (f.test && f.test.q === 'dw') ax.unshift(2); for (const a of ax) { const u = end(a, a === 0 || (a === 2 && f.test && f.test.q === 'dw') ? 1 : -1), w = end(a, a === 0 || (a === 2 && f.test && f.test.q === 'dw') ? -1 : 1); if (u && w && (u.p !== w.p || u.f !== w.f)) return { a: u, b: w }; }
  const a = ax[0], far = (s) => { let b = null, d = -1e99; L.forEach((B, i) => { if (B.q.k === 'sph') { const v = B.at[a] * s + B.q.r; if (v > d) { d = v; const p = B.at.slice(); p[a] += s * B.q.r; b = { p: f.parts[i].id, f: 0, at: B.loc(p) }; } return; } B.M.T.forEach((t, k) => { const p = t.map((e) => B.P[e]), c = sgMul(sgAdd(sgAdd(p[0], p[1]), p[2]), 1 / 3), v = c[a] * s; if (v > d) { d = v; b = { p: f.parts[i].id, f: B.M.F[k], at: B.loc(c) }; } }); }); return b; }; return { a: far(-1), b: far(1) };
}
const sxMarks = (f) => { const t = f.test, has = (m) => m && f.parts.some((q) => q.id === m.p); if (has(t.a) && has(t.b)) return { a: t.a, b: t.b }; const e = sxEnds(f); return { a: has(t.a) ? t.a : e.a, b: has(t.b) ? t.b : e.b }; };
/* the side of a thing that is named: a flat face that looks that way, the farthest first; else its far point */
function sxSide(f, side) { const [a, s] = { left: [1, -1], right: [1, 1], top: [2, 1], bottom: [2, -1], front: [0, 1], back: [0, -1] }[side] || [1, -1], L = sxBodies(f); let b = null, best = -1e99; L.forEach((B, i) => { B.M.faces.forEach((F, k) => { if (!F.flat || !B.nf[k] || B.nf[k][a] * s < 0.7) return; const v = Math.max(...F.loops[0].map((e) => B.P[e][a] * s)); if (v > best + 1e-9) { best = v; b = { p: f.parts[i].id, f: k }; } }); }); if (b) return b; let d = -1e99; L.forEach((B, i) => { if (B.q.k === 'sph') { const v = B.at[a] * s + B.q.r; if (v > d) { d = v; const p = B.at.slice(); p[a] += s * B.q.r; b = { p: f.parts[i].id, f: 0, at: B.loc(p).map(sgR) }; } return; } B.M.T.forEach((t, k) => { const p = t.map((e) => B.P[e]), c = sgMul(sgAdd(sgAdd(p[0], p[1]), p[2]), 1 / 3); if (c[a] * s > d) { d = c[a] * s; b = { p: f.parts[i].id, f: B.M.F[k], at: B.loc(c).map(sgR) }; } }); }); return b; }
/* questions answered from the table: which of these conducts better, does it float, what is its resistance. One line */
function sxAnswer(f, o) {
  if (o.what === 'float') { const g = Object.assign({}, f, { test: { q: 'bu' } }), b = sxBody(g, 0); if (f.parts.some((q) => !sxBase(q))) return 'บอกก่อนว่าทำจากอะไร เช่น ทำเป็นไม้สัก'; return b.mass == null ? 'ยังไม่มีค่าความหนาแน่นที่เชื่อถือได้ของวัสดุนี้' : b.deep != null ? (b.float === 'tip' ? 'ลอยแต่จะพลิก' : 'ลอยน้ำ') + ' จมลึก' + SX_NB + sxLen(b.deep) : 'จม ความหนาแน่น' + SX_NB + sxN(b.dens) + SX_NB + 'kg/m³ มากกว่าน้ำ'; }
  if (o.what === 'R') { const g = Object.assign({}, f, { test: f.test && f.test.q === 'el' ? f.test : { q: 'el' } }), c = sxClosed(g, 0), R = SX.R.get(sxKey(g)), J = R && R.jobs[0], v = c.v != null ? c.v : J && J.done && J.q && !J.why ? 1 / Math.abs(J.q[0]) : null; return v == null ? 'แตะ ทดสอบ แล้วเลือก ไฟฟ้า แอปจะคำนวณให้' : 'ราว' + SX_NB + sxU(v, 'Ω') + ' เมื่อเป็น' + SX_MN[sxMats(g, 0)[f.parts[0].id]]; }
  const p = o.p, L = (o.m || []).map((m) => ({ m, v: mtProp(m, p) })), W = { k: 'นำความร้อน', r: 'นำไฟฟ้า', c: 'เก็บความร้อนต่อมวล', T: 'ทนความร้อน', d: 'หนาแน่น' }[p], n = SX_PN[p] || ['อุณหภูมิที่ทนได้', '°C'], val = (x) => SX_MN[x.m] + SX_NB + sxN(x.v), no = L.find((x) => x.v == null); if (!L.length) return ''; if (no) return 'ยังไม่มีค่า' + n[0] + 'ที่เชื่อถือได้ของ' + SX_MN[no.m];
  if (o.one || L.length < 2) { const x = L[0], w = p === 'k' ? (x.v > 40 ? 'นำความร้อนได้ดี' : x.v > 5 ? 'นำความร้อนได้ปานกลาง' : 'นำความร้อนได้น้อย') : p === 'r' ? (x.v < 1e-5 ? 'นำไฟฟ้าได้ดี' : x.v > 1e6 ? 'แทบไม่นำไฟฟ้า' : 'นำไฟฟ้าได้น้อย') : ''; return SX_MN[x.m] + (w ? ' ' + w : '') + ' ' + n[0] + SX_NB + sxN(x.v) + SX_NB + n[1]; }
  L.sort((a, b) => (p === 'r' ? a.v - b.v : b.v - a.v)); if (o.less) L.reverse(); const a = L[0], b = L[1], k = Math.max(a.v, b.v) / Math.min(a.v, b.v); return SX_MN[a.m] + W + (o.less ? 'น้อยกว่า' : p === 'd' ? 'มากกว่า' : 'ได้ดีกว่า') + (p !== 'T' && k > 1.05 ? 'ราว' + SX_NB + sxN(+k.toPrecision(2)) + SX_NB + 'เท่า' : '') + ' ' + n[0] + ' ' + L.map(val).join(' ') + SX_NB + n[1];
}
/* the figure as it is shown: with a second material the whole thing stands there twice, side by side, or one above the other when it is long */
function sxTwin(f) { const X = sxBox(sxBodies(f)); return X.s[1] > 1.5 * Math.max(X.s[2], 0.6 * X.s[0]) ? [0, 0, X.s[2] + 0.3 * X.s[1]] : [0, X.s[1] * 1.12 + 0.25 * Math.max(X.s[0], X.s[2] * 0.4), 0]; }
function sxFig(f) { const t = f.test; if (!t || !t.cmp || !sxPaints(t.q) || !sxOn()) return f; const d = sxTwin(f); return Object.assign({}, f, { parts: f.parts.concat(f.parts.map((q) => Object.assign({}, q, { id: q.id + '~', at: sgAdd(q.at, d) }))) }); }
const sxPaints = (q) => q === 'el' || q === 'ht' || q === 'dw' || q === 'ld', sxGrids = (q) => q === 'el' || q === 'ht' || q === 'dw', sxTimed = (t) => t.q === 'ht' && !!t.run;
/* values that stand when nothing was typed */
const sxV = (t) => (t.V || 1.5), sxT1 = (t) => (t.T1 != null ? t.T1 : 100), sxT2 = (t) => (t.T2 != null ? t.T2 : 25), sxDp = (t) => (t.dp || 1), sxFl = (t) => (t.fl && Object.prototype.hasOwnProperty.call(MT_FLU, t.fl) ? t.fl : t.q === 'fl' && !t.sur ? 'air' : 'water');
const sxU0 = (t) => t.U || (mtFlu(sxFl(t)).gas ? 5 : 0.5);
/* how long a heating is watched: until it has gone through, by the middle of what the parts are */
function sxSpan(f) { const t = f.test; if (t.t) return t.t; const X = sxBox(sxBodies(f)), u = MT_UNIT[f.unit] || 0.01, L = []; for (const c of t.cmp ? [0, 1] : [0]) { const m = sxMats(f, c); for (const q of f.parts) { const k = mtProp(m[q.id], 'k'), d = mtProp(m[q.id], 'd'), s = mtProp(m[q.id], 'c'); if (k && d && s) L.push(Math.log(k / d / s)); } } const a = L.length ? Math.exp(L.reduce((x, y) => x + y, 0) / L.length) : 1e-6, M = sxMarks(f), P = sxPlace(f, sxBodies(f), M.a), n = P.n || [0, 1, 0], l = [0, 1, 2].reduce((s, i) => s + Math.abs(n[i]) * X.s[i], 0) * u; return sxNice(0.6 * l * l / a); }

/* ---------- what is known at once: formulas ---------- */
/* -> { v: resistance (ohm, K/W) or null, F: [what matcore gave], ins } for copy c */
function sxClosed(f, c) {
  const t = f.test, L = sxBodies(f), M = sxMarks(f), A = sxPlace(f, L, M.a), B = sxPlace(f, L, M.b), mats = sxMats(f, c), own = sxOwn(f, c), pk = mtPick(f, t.q, { mats, own, fluid: sxFl(t) }); if (pk.miss.length) return { miss: pk.miss[0] }; if (A.i === B.i && A.face === B.face && !A.spot) return { same: 1 };
  if (A.spot || B.spot || A.list.length > 1 || B.list.length > 1 || (t.q === 'ht' && t.air)) return {}; let r = null;
  if (t.q === 'dw') { /* the shape as length over area, from the same formula */ const g = f.parts.length === 1 ? mtClosed(f, 'el', A.list[0], B.list[0], { mats: { [f.parts[0].id]: 'copper' } }) : null; if (g && f.parts[0].k !== 'tube') { const s = g.v / mtProp('copper', 'r'), V = sgVol(f.parts[0]) * Math.pow(MT_UNIT[f.unit] || 0.01, 3), Ar = Math.sqrt(V / s), fl = mtFlu(sxFl(t)); r = mtDarcy(pk.k[0] * fl.mu, Ar, V / Ar, sxPa(t), sxFl(t), {}); } return r && r.v != null ? { Q: r.v, F: [r], state: r.state } : {}; }
  r = mtClosed(f, t.q, A.list[0], B.list[0], { mats, own }); return r ? { v: r.v, F: [r] } : {};
}
const sxPa = (t) => { const f = mtFlu(sxFl(t)); return f.gas ? sxDp(t) * 1000 : f.rho * MT_g * sxDp(t); };

/* ---------- the work: which, in which order ---------- */
const sxKey = (f) => { const t = f.test; if (t.q === 'fl') return JSON.stringify([sxGeo(f), 'fl', sxFl(t), sxU0(t), sxSur(f), t.in]); return JSON.stringify([sxGeo(f), t.q, t.spot, sxMarks(f), sxMats(f, 0), t.cmp ? sxMats(f, 1) : 0, t.own, t.q === 'el' ? 0 : t.q === 'dw' ? sxFl(t) : [sxT1(t), sxT2(t), t.air, t.run ? sxSpan(f) : 0]]); };
const sxHave = (f) => (f.test && sxOn() && (sxGrids(f.test.q) || f.test.q === 'fl') ? SX.R.get(sxKey(f)) || null : null);
function sxNeed(f) { const k = sxKey(f); let R = SX.R.get(k); if (R) { SX.R.delete(k); SX.R.set(k, R); return R; } R = { key: k, q: f.test.q, f: sgClean(f), st: f.test.q === 'fl' ? 'mask' : 'grid', n: 32, rev: 0, jobs: [], span: sxTimed(f.test) ? sxSpan(f) : 0 }; if (R.q !== 'fl') { const m = [0].concat(f.test.cmp ? [1] : []).map((c) => sxClosed(f, c)); R.cl = m; if (m.some((x) => x.miss || x.same)) { R.st = 'fail'; R.miss = (m.find((x) => x.miss) || {}).miss; R.mc = m.findIndex((x) => x.miss); } }
  SX.R.set(k, R); while (SX.R.size > 8) { const a = SX.R.keys().next().value; sxFree(SX.R.get(a)); SX.R.delete(a); } return R; }
function sxFree(R) { if (R && R.q === 'fl' && R.sid) sxFask({ op: 'free', id: R.sid }); }
function sxGrid(R) {
  const k = sxGeo(R.f) + '|' + R.n; let G = SX.G.get(k); if (!G) { G = { id: 'g' + (++SX.n), w: mtGrid(R.f, { n: R.n }), sent: 0 }; SX.G.set(k, G); while (SX.G.size > 3) { const a = SX.G.keys().next().value; sxAsk({ op: 'free', id: SX.G.get(a).id }); SX.G.delete(a); } } return G;
}
/* one small piece of work for R; false: nothing to do now */
function sxWork(R) {
  if (R.st === 'grid') { const G = sxGrid(R); if (!G.w.done) { G.w.step(6); if (!G.w.done) return true; } if (!G.sent) { sxAsk(Object.assign({ op: 'grid', id: G.id, np: R.f.parts.length }, G.w.out)); G.sent = 1; } R.st = 'job'; return true; }
  if (R.st === 'job') {
    const f = R.f, t = f.test, G = sxGrid(R), g = G.w.out; if (!g) { R.st = 'grid'; return true; } const L = sxBodies(f), M = sxMarks(f), A = sxPlace(f, L, M.a), B = sxPlace(f, L, M.b), sa = mtSpots(f, g, A.list), air = t.q === 'ht' && t.air, sb = air ? mtSpots(f, g, [{ air: 1, not: A.list }]) : mtSpots(f, g, B.list); R.G = G; R.run = [];
    for (const c of t.cmp ? [0, 1] : [0]) { const pk = mtPick(f, t.q, { mats: sxMats(f, c), own: sxOwn(f, c), fluid: sxFl(t) }), up = t.q === 'el' ? 1 : t.q === 'dw' ? sxPa(t) : sxT1(t), job = 'j' + (++SX.n), J = { job, c, frames: [], done: 0, n: R.n }; sxAsk({ op: 'job', id: G.id, job, q: t.q, k: pk.k, c: pk.c, bc: [{ t: 'fix', v: up, s: sa }, air ? { t: 'conv', h: SX_AIR, T: sxT2(t), s: sb } : { t: 'fix', v: t.q === 'ht' ? sxT2(t) : 0, s: sb }], tend: R.span, u0: sxT2(t) }); R.run.push(J); } R.st = 'run'; return true;
  }
  if (R.st === 'run') { if (SX.busy) return false; const J = R.run.find((j) => !j.done); if (!J) { sxDoneR(R); return true; } SX.busy = R.key; SX.at = sxNow(); sxAsk({ op: 'run', id: R.G.id, job: J.job, ms: SX.dead ? 6 : 30, one: R.span ? 1 : 0, look: R.span ? 1 : 0, want: R.span ? ['u'] : ['u', 'j', 'jv'] }); return !SX.dead || true; }
  if (R.st === 'mask' || R.st === 'flow') return sxStream(R); return false;
}
function sxDoneR(R) { R.jobs = R.run; R.g = R.G.w.out; R.rev++; if (!R.span && R.n === 32 && !R.jobs.some((j) => j.why)) { if (R.cl.some((x) => x.v == null && x.Q == null)) { R.n = 48; R.st = 'grid'; return; } } R.st = 'done'; }
function sxGot(m) {
  SX.busy = 0; for (const R of SX.R.values()) { const J = R.run && R.run.find((j) => j.job === m.job); if (!J) continue; if (m.lost) { R.st = 'grid'; for (const [k, G] of SX.G) if (G === R.G) SX.G.delete(k); break; }
    if (m.why) { J.why = m.why; J.done = 1; } else { if (R.span && m.f.u) { const last = J.frames[J.frames.length - 1]; if (!last || m.t > last.t + R.span / 62 || m.done) { if (!last || m.t > last.t) J.frames.push({ t: m.t, u: m.f.u }); R.rev++; } J.u = m.f.u; if (!R.jobs.length || R.jobs !== R.run) { R.jobs = R.run; R.g = R.G.w.out; } } if (m.done) { J.done = 1; J.u = m.f.u || J.u; J.jj = m.f.j; J.q = m.q; J.off = m.off; if (m.f.jv) J.L = sxTrace(R, m.f.jv, J); } } break; }
  sxKick();
}
/* a stream line of what flows, from places on the first contact, both ends inside */
function sxTrace(R, jv, J) {
  const g = R.G.w.out, N = g.nx * g.ny * g.nz, F = [0, 1, 2].map((a) => { const x = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = jv[3 * i + a]; return x; }), f = R.f, L = sxBodies(f), A = sxPlace(f, L, sxMarks(f).a), s = mtSpots(f, g, A.list), n = s.A.length, at = (i) => [s.P[3 * i], s.P[3 * i + 1], s.P[3 * i + 2]], pick = []; let top = 0; const cell = (P, n, x) => { let lo = 0, hi = n; if (!(x >= P[0] && x <= P[n])) return -1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m] <= x) lo = m; else hi = m; } return lo; }, v = (p) => { const i = cell(g.X, g.nx, p[0]), j = cell(g.Y, g.ny, p[1]), k = cell(g.Z, g.nz, p[2]); if (i < 0 || j < 0 || k < 0) return null; const e = jv[3 * ((k * g.ny + j) * g.nx + i)]; if (e !== e) return null; const a = mtAt(g, F[0], p); if (a !== a) return null; const w = [a, mtAt(g, F[1], p), mtAt(g, F[2], p)]; return w[1] === w[1] && w[2] === w[2] ? w : null; };
  /* places as far from one another as can be, away from the rim */
  const step = Math.max(1, Math.floor(n / 400)), C = []; for (let i = 0; i < n; i += step) { const p = at(i), w = [0, 1, 2].map((a) => p[a] - s.N[3 * i + a] * 0.8 * g.h); const u = v(w); if (!u) continue; const l = Math.hypot(...u); top = Math.max(top, l); C.push([w, l]); } if (!C.length || !top) return []; const E = C.filter((c) => c[1] > 0.03 * top); let cur = E[Math.floor(E.length / 2)]; const D = E.map(() => 1e99); for (let k = 0; k < 11 && cur; k++) { pick.push(cur[0]); let b = -1, d = 0; E.forEach((c, i) => { D[i] = Math.min(D[i], sgDist(c[0], cur[0])); if (D[i] > d) { d = D[i]; b = i; } }); cur = d > 1.2 * g.h ? E[b] : null; }
  return pick.map((p0) => { const P = [p0]; let p = p0; for (let i = 0; i < 260; i++) { const a = v(p); if (!a) break; const l = Math.hypot(...a); if (!(l > 1e-4 * top)) break; const m = [0, 1, 2].map((k) => p[k] + a[k] / l * 0.35 * g.h), b = v(m); if (!b) break; const l2 = Math.hypot(...b) || 1; p = [0, 1, 2].map((k) => p[k] + b[k] / l2 * 0.7 * g.h); if (!v(p)) break; P.push(p); } return P.map((q) => sgMul(q, 1 / g.L)); }).filter((P) => P.length > 5);
}
/* the worker, or the page itself */
function sxAsk(m) {
  if (!SX.dead) { if (!SX.w) try { const u = URL.createObjectURL(new Blob(['const C = (' + mtCore.toString() + ')(); onmessage = (e) => { const r = C.serve(e.data); if (r) postMessage(r, Object.keys(r.f || {}).map((k) => r.f[k].buffer)); };'], { type: 'text/javascript' })); SX.w = new Worker(u); SX.w.onmessage = (e) => sxGot(e.data); SX.w.onerror = sxLost; setTimeout(() => URL.revokeObjectURL(u), 4000); } catch (e) { SX.w = null; SX.dead = true; } if (SX.w) { try { SX.w.postMessage(m); return; } catch (e) { SX.dead = true; } } }
  const r = (SX.core || (SX.core = mtCore())).serve(m); if (r) sxGot(r);
}
function sxLost() { if (SX.dead) return; SX.dead = true; try { SX.w.terminate(); } catch (e) { /* never ran */ } SX.w = null; SX.busy = 0; SX.G.clear(); for (const R of SX.R.values()) if (R.q !== 'fl' && R.st !== 'done' && R.st !== 'fail') R.st = 'grid'; sxKick(); }

/* ---------- the stream ---------- */
const sxBody = (f, c) => { const t = f.test, k = 'b' + sxGeo(f) + JSON.stringify([sxMats(f, c), sxFl(t), t.own]); let b = SX.B.get(k); if (!b) { const g = mtGrid(f, { n: 32, S: 2 }); g.step(0); b = mtBody(f, g.out, { mats: sxMats(f, c), fluid: sxFl(t), rho: sxOwn(f, c) }); SX.B.set(k, b); } return b; };
/* does it lie in the surface of the liquid? */
function sxSur(f) { const t = f.test; if (t.in || mtFlu(sxFl(t)).gas) return 0; if (t.sur == null && f.parts.some((q) => !sxBase(q) && !(t.s && t.s[q.id]))) return 0; /* what it is made of was never said */ if (t.sur != null) return t.sur && sxLevel(f) != null ? 1 : 0; return sxLevel(f) != null ? 1 : 0; }
const sxLevel = (f) => { const b = sxBody(f, 0); return b.deep != null ? sxBox(sxBodies(f)).lo[2] + b.deep / (MT_UNIT[f.unit] || 0.01) : null; };
/* the box of fluid round it: w metres long, the thing a third from the front; a floating thing is cut by the lid, which is the surface */
function sxBasin(f, nx) {
  const X = sxBox(sxBodies(f)), u = MT_UNIT[f.unit] || 0.01, sur = sxSur(f), wet = sur ? sxLevel(f) - X.lo[2] : X.s[2], ball = f.parts.length === 1 && f.parts[0].k === 'sph', w = ball && !sur ? X.s[1] / 0.15 : Math.max(X.s[1] / 0.42, X.s[0] / 0.24, wet / (sur ? 0.2 : 0.24)), at = [ball ? 0.32 : Math.max(0.3, 0.12 + X.s[1] / w / 2), 0.25, 0.25]; if (sur) at[1] = 0.5 - (sxLevel(f) - X.c[2]) / w;
  const L = Math.max(wet, X.s[0]) / w * nx, F = mtFlu(sxFl(f.test)), Re = F.rho * sxU0(f.test) * Math.max(wet, X.s[0]) * u / F.mu; let s = 0.08; if (s * L / Re > 0.3) s = Math.max(0.004, 0.3 * Re / L); return { nx, w, at, sur, u: s, nu: Math.min(0.8, s * L / Re), Re, a: X.s[1] / w, ball: ball && !sur, X, cell: w / nx };
}
function sxStream(R) {
  const f = R.f; if (f.test.in) { R.st = 'done'; R.rev++; return false; } if (!SX.fc) { if (!SX.fwait) { SX.fwait = 1; need('fluid').then(() => { SX.fc = MODEV.fluid('fl3Core'); SX.fs = MODEV.fluid('[fl3Sure, fl3Free]'); sxKick(); }).catch(() => { SX.fwait = 0; R.st = 'fail'; R.off = 1; sxKick(); }); } return false; }
  if (R.st === 'mask') { const b = R.b = sxBasin(f, 64), u = MT_UNIT[f.unit] || 0.01, m = mtMask(f, { nx: b.nx, w: b.w * u, at: b.at }); R.gaps = m.gaps; R.sid = 's' + (++SX.n); R.solid = m.solid; sxFask({ op: 'make', id: R.sid, nx: b.nx, u: b.u, nu: b.nu, o: [], mask: m }); R.x = 0; R.F = null; R.fn = 0; R.st = 'flow'; return true; }
  if (SX.fbusy) return false; const seen = R.x > 0.7; SX.fbusy = R.key; SX.at = sxNow(); sxFask({ op: 'run', id: R.sid, ms: SX.fdead ? 6 : 60, max: 0, want: { v: seen && (R.x - (R.seen || 0) > 0.22 || R.x > 3.9) ? 1 : 0 } }); return true;
}
function sxFgot(m) {
  SX.fbusy = 0; const R = [...SX.R.values()].find((q) => q.sid === m.id); if (R) { if (m.lost) { R.st = 'mask'; sxKick(); return; } const b = R.b; R.x = m.t * b.u / b.nx; if (m.bad) R.bad = 1; if (m.steps && m.f && R.x > 2.5) { R.fs = (R.fs || 0) + m.f[0] * m.steps; R.fk = (R.fk || 0) + m.steps; }
    if (m.v) { R.seen = R.x; const k = R.x < 1.8 ? 1 : 1 / (++R.fn); if (!R.F || k === 1) R.F = m.v; else for (let i = 0; i < R.F.length; i++) R.F[i] += (m.v[i] - R.F[i]) * k; sxLines(R); R.rev++; if (R.x > 4) { R.st = 'done'; sxFask({ op: 'free', id: R.sid }); } } }
  sxKick();
}
/* the lines of the stream: through places round the thing and in its openings, on the plane across its middle, followed both ways */
function sxLines(R) {
  const b = R.b, nx = b.nx, ny = nx / 2, nz = nx / 2, F = R.F, V = [0, 0, 0], q = 1 / b.u, X = b.X, cell = b.cell, at = (x, y, z) => { if (x < 0.5 || x > nx - 1.5 || y < 0 || y > ny - 1 || z < 0 || z > nz - 1) return false; const i = Math.min(nx - 2, x | 0), j = Math.min(ny - 2, y | 0), k = Math.min(nz - 2, z | 0), a = x - i, c = y - j, e = z - k, n = 3 * ((k * ny + j) * nx + i), Y = 3 * nx, Z = Y * ny; for (let d = 0; d < 3; d++) { const m = n + d; V[d] = q * (((F[m] * (1 - a) + F[m + 3] * a) * (1 - c) + (F[m + Y] * (1 - a) + F[m + Y + 3] * a) * c) * (1 - e) + ((F[m + Z] * (1 - a) + F[m + Z + 3] * a) * (1 - c) + (F[m + Z + Y] * (1 - a) + F[m + Z + Y + 3] * a) * c) * e); } return true; };
  const S = nx + 4, PP = S * (ny + 2), stop = (x, y, z) => R.solid[(Math.round(z) + 1) * PP + (Math.round(y) + 1) * S + Math.round(x) + 1];
  const x0 = b.at[0] * nx - 0.5, y0 = b.at[1] * nx - 0.5, z0 = b.at[2] * nx - 0.5, hy = X.s[2] / cell / 2, hz = X.s[0] / cell / 2, hx = X.s[1] / cell / 2, back = (x, y, z) => [X.c[0] + (z - z0) * cell, X.c[1] + (x - x0) * cell, X.c[2] + (y - y0) * cell], out = [], lim = [x0 - hx - Math.max(6, 0.6 * hx), x0 + hx + Math.max(14, 1.3 * hx)];
  const go = (x, y, z, s) => { const P = []; for (let i = 0; i < 420; i++) { if (!at(x, y, z)) break; const l = Math.hypot(...V); if (l < 0.015) break; const h = 0.45 / l, mx = x + s * V[0] * h, my = y + s * V[1] * h, mz = z + s * V[2] * h; if (!at(mx, my, mz)) break; const l2 = Math.hypot(...V); if (l2 < 0.01) break; const k = s * 0.9 / l2; x += V[0] * k; y += V[1] * k; z += V[2] * k; if (stop(x, y, z)) break; P.push([x, y, z, l2]); if (x < lim[0] || x > lim[1]) break; } return P; };
  const my = 7, mz = 6, seed = []; for (let j = 0; j < my; j++) for (let k = 0; k < mz; k++) { const y = b.sur ? y0 - hy - 3.4 + (j + 0.6) / my * (ny - 0.9 - (y0 - hy - 3.4)) : y0 + ((j + 0.5) / my * 2 - 1) * (hy * 1.12 + 2.4), z = z0 + ((k + 0.5 + (j % 2 ? 0.2 : -0.2)) / mz * 2 - 1) * (hz * 1.12 + 2.4); if (y > 0.3 && y < (b.sur ? ny - 0.7 : ny - 1)) seed.push([x0, y, z]); }
  /* ways through: free places inside the outline that move */
  let more = 0; for (let y = y0 - hy + 0.5; y < y0 + hy && y < ny - 1; y += 1.5) for (let z = z0 - hz + 0.5; z < z0 + hz; z += 1.5) if (more < 14 && !stop(x0, y, z) && at(x0, y, z) && Math.hypot(...V) > 0.15 && seed.every((p) => Math.hypot(p[1] - y, p[2] - z) > 1.4)) { seed.push([x0, y, z]); more++; }
  for (const [x, y, z] of seed) { if (stop(x, y, z)) { /* in the middle there is the thing: begin before it */ const P = go(lim[0] + 1, y, z, 1); if (P.length > 12) out.push(P); continue; } const A = go(x, y, z, -1).reverse(), B = go(x, y, z, 1); if (A.length + B.length > 14) out.push(A.concat(B)); }
  R.L = out.map((P) => { let t = 0; return { P: P.map((p) => back(p[0], p[1], p[2])), s: P.map((p) => p[3]), T: P.map((p, i) => (t += i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]) / Math.max(0.05, p[3]) : 0)) }; });
}
function sxFask(m) {
  if (!SX.fdead) { if (!SX.fw) try { const u = URL.createObjectURL(new Blob(['const C = (' + SX.fc.toString() + ')(); onmessage = (e) => { const r = C.serve(e.data); if (r) postMessage(r, r.v ? [r.v.buffer] : []); };'], { type: 'text/javascript' })); SX.fw = new Worker(u); SX.fw.onmessage = (e) => sxFgot(e.data); SX.fw.onerror = () => { if (SX.fdead) return; SX.fdead = true; SX.fw = null; SX.fbusy = 0; for (const R of SX.R.values()) if (R.q === 'fl' && R.st === 'flow') R.st = 'mask'; sxKick(); }; setTimeout(() => URL.revokeObjectURL(u), 4000); } catch (e) { SX.fw = null; SX.fdead = true; } if (SX.fw) { try { SX.fw.postMessage(m); return; } catch (e) { SX.fdead = true; } } }
  const r = (SX.fcore || (SX.fcore = SX.fc())).serve(m); if (r) sxFgot(r);
}
/* the drag of the ball as a number, only where fluid3core.js was compared with what is published */
function sxDrag(R) { const b = R.b; if (!b || !b.ball || R.bad || R.st !== 'done' || !R.fk || !SX.fs || !SX.fs[0]('ball', b.Re, b.nx, { a: b.a, x: b.at[0], y: b.at[1], z: b.at[2] })) return null; const a = b.a * b.nx, A = Math.PI * a * a / 4, c = R.fs / R.fk / (0.5 * b.u * b.u * A) / SX.fs[1]('ball', b.a), f = R.f, F = mtFlu(sxFl(f.test)), d = b.X.s[1] * (MT_UNIT[f.unit] || 0.01); return { cd: c, F: c * 0.5 * F.rho * Math.pow(sxU0(f.test), 2) * Math.PI * d * d / 4 }; }

/* ---------- colours ---------- */
const sxLut = (S) => { const C = S.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))), o = new Float32Array(768); for (let i = 0; i < 256; i++) { const x = i / 255 * (C.length - 1), k = Math.min(C.length - 2, x | 0), e = x - k; for (let c = 0; c < 3; c++) o[3 * i + c] = C[k][c] * (1 - e) + C[k + 1][c] * e; } return o; };
const SX_LUT = { ht: sxLut(['#2C5FA8', '#6FA9D2', '#CFE3E2', '#F8DF9C', '#EE9A4D', '#C2381F']), el: sxLut(['#46307A', '#3466A2', '#2A9793', '#74C06A', '#F3E55B']), j: sxLut(['#F4F1EA', '#F6D08A', '#EA8A3F', '#BE3A34', '#5E1A3E']), dw: sxLut(['#F1ECDC', '#B9D9DD', '#5FA9CC', '#2C6CAE', '#1B3A7A']), ld: sxLut(['#E3EAF1', '#F7E3A6', '#EFA052', '#C63A2B']), v: sxLut(['#24246A', '#1F5FA8', '#2C9F9A', '#E9A233', '#D6571F']) };
const sxCol = (L, t) => { const i = 3 * Math.round(255 * Math.min(1, Math.max(0, t || 0))); return [L[i], L[i + 1], L[i + 2]]; }, sxHex = (c) => '#' + c.map((v) => ('0' + Math.round(Math.min(255, Math.max(0, v))).toString(16)).slice(-2)).join('');

/* ---------- what is painted: { L: colours, lo, hi, at(place, copy, moment) -> value } ---------- */
function sxPaint(f, R, p1) {
  const t = f.test, u = MT_UNIT[f.unit] || 0.01, d = t.cmp ? sxTwin(f) : [0, 0, 0], back = (p, c) => (c ? [(p[0] - d[0]) * u, (p[1] - d[1]) * u, (p[2] - d[2]) * u] : [p[0] * u, p[1] * u, p[2] * u]); if (t.q === 'ld') return sxStress(f, back, u);
  if (!R || !R.g || !R.jobs.length || !R.jobs[0].u) return null; const g = R.g, F = R.jobs.map((J) => { if (t.q === 'el' && t.j) return J.jj; if (!J.frames.length) return J.u; const T = p1 == null ? R.span : p1 * R.span; let k = J.frames.length - 1; while (k > 0 && J.frames[k].t > T * 1.0001) k--; return J.frames[k].u; });
  if (F.some((x) => !x)) return null; let lo = 0, hi = 1; if (t.q === 'el' && t.j) { if (!R.jtop) { let m = []; for (const x of F) for (let i = 0; i < x.length; i += 7) if (x[i] === x[i]) m.push(x[i]); m.sort((a, b) => a - b); R.jtop = m[Math.floor(m.length * 0.985)] || 1; } hi = R.jtop * sxV(t); } else if (t.q === 'el') hi = sxV(t); else if (t.q === 'dw') hi = sxPa(t); else { lo = Math.min(sxT1(t), sxT2(t)); hi = Math.max(sxT1(t), sxT2(t)); if (hi - lo < 1e-9) hi = lo + 1; }
  const lim = !(t.q === 'el' && t.j), k = t.q === 'el' ? sxV(t) : 1; /* a current is worked out for one volt */ return { L: SX_LUT[t.q === 'el' && t.j ? 'j' : t.q], lo, hi, g, F, u, at: (p, c) => { const v = k * mtAt(g, F[c] || F[0], back(p, c)); return lim ? Math.min(hi, Math.max(lo, v)) : v; } };
}
/* the bending stress of a bar by beam theory, as large above as below the middle; of a post: the same everywhere */
function sxLoad(f, c) {
  const t = f.test, q = f.parts.length === 1 ? f.parts[0] : null; if (!q) return mtNo(); const m = sxMats(f, c)[q.id], O = { E: (sxOwn(f, c) || {})[q.id], S: c ? 0 : t.os && t.os[q.id] }, b = mtAsBar(q, f.unit), up = b && b.up; if (!b) return mtNo(); let F = t.F ? t.F * MT_g : 0; if (!F) { const x = up ? mtColumn(f, q.id, SX_DEF.ld, 1, 'pin') : mtBeam(f, q.id, SX_DEF.ld, t.how || 'two', 1, {}); F = MT_g * sxKg(((x.cap || x.Pc || x.safe || 1e3) * 0.1) / MT_g); } const o = up ? mtColumn(f, q.id, m, F, 'pin', O) : mtBeam(f, q.id, m, t.how || 'two', F, O); return Object.assign({ F, up }, o);
}
const sxKg = (x) => { const e = Math.pow(10, Math.floor(Math.log10(Math.max(1e-3, Math.min(x, 5e4))))), m = x / e; return +((m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e).toPrecision(2); };
function sxStress(f, back, u) {
  const O = (f.test.cmp ? [0, 1] : [0]).map((c) => sxLoad(f, c)); if (O[0].no) return null; const q = f.parts[0], B = sxBodies(f)[0], X = sxBox([B]), ax = [0, 1].sort((a, b) => X.s[b] - X.s[a])[0], how = f.test.how || 'two', two = how.startsWith('two'), H = MT_HOW[how], own = two ? MT_HOW.twoall : MT_HOW.armall, spread = /all$/.test(how), hi = Math.max(...O.map((o) => o.sig)) || 1;
  const val = O.map((o) => { if (o.up) return () => o.sig; const b = o.bar, l = X.s[ax], shape = (s, all) => (two ? (all ? 1 - 4 * s * s : 1 - 2 * Math.abs(s)) : all ? (0.5 - s) * (0.5 - s) : 0.5 - s), M1 = o.F * b.L * H[0], M2 = o.W * b.L * own[0]; return (p) => { const s = Math.min(0.5, Math.max(-0.5, (p[ax] - X.c[ax]) / l)); return (M1 * shape(s, spread) + M2 * shape(s, true)) * Math.abs(p[2] - X.c[2]) * u / b.Iv; }; }); return { L: SX_LUT.ld, lo: 0, hi, at: (p, c) => { const w = back(p, c); return val[c || 0](w.map((x) => x / u)); }, O, ax, X };
}
/* the faces in small triangles, once for a figure: nine numbers a point as slTris has them */
function sxFine(A, step) {
  const out = [], q = (a, b) => (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) + (a[2] - b[2]) * (a[2] - b[2]), s2 = step * step * 1.6, mid = (a, b) => { const o = []; for (let i = 0; i < 6; i++) o.push((a[i] + b[i]) / 2); return o; };
  const cut = (a, b, c, k) => { const x = q(a, b), y = q(b, c), z = q(c, a), m = Math.max(x, y, z); if (m <= s2 || k > 16) { for (const p of [a, b, c]) out.push(p[0], p[1], p[2], p[3], p[4], p[5], 0, 0, 0); return; } if (m === x) { const d = mid(a, b); cut(a, d, c, k + 1); cut(d, b, c, k + 1); } else if (m === y) { const d = mid(b, c); cut(a, b, d, k + 1); cut(a, d, c, k + 1); } else { const d = mid(c, a); cut(a, b, d, k + 1); cut(d, b, c, k + 1); } };
  for (let i = 0; i < A.length; i += 27) { const p = [0, 9, 18].map((k) => Array.from(A.subarray(i + k, i + k + 6))); cut(p[0], p[1], p[2], 0); } return new Float32Array(out);
}
function sxTint(A, P, c, dark) { for (let i = 0; i < A.length; i += 9) { const v = P.at([A[i], A[i + 1], A[i + 2]], c), k = v === v ? sxCol(P.L, (v - P.lo) / (P.hi - P.lo)) : [205, 210, 216]; A[i + 6] = k[0] / 255; A[i + 7] = k[1] / 255; A[i + 8] = k[2] / 255; } return A; }
/* the figure o in the colours of what was worked out; its section too (slCaps) */
function sxDress(r, o) {
  const f = r.f, t = f.test, R = sxHave(f), p1 = sxTimed(t) ? r.sxp : null, P = sxPaint(f, R, p1), n = f.parts.length, was = r.sxk, k = !P ? '' : [R ? R.key : '', R ? R.rev : 0, p1 == null ? '' : Math.round(p1 * 62), t.j, t.q === 'ld' ? JSON.stringify([t, f.unit]) : ''].join('|'); o.sx = P; if (P) o.surf = false; if (k === was && r.sxo === o) return; r.sxk = k; r.sxo = o; r.sxv = (r.sxv || 0) + 1; if (!P || f.lf) return;
  const X = sxBox(o.L); if (!o.sxS) { o.sxS = X.big / 26; for (let z = 0; z < 6; z++) { o.sxA = o.L.map((B) => sxFine(slTris(B, [0, 0, 0]), o.sxS)); if (o.sxA.reduce((a, x) => a + x.length, 0) < 9 * (sxTimed(t) ? 16000 : 30000)) break; o.sxS *= 1.45; } }
  o.L.forEach((B, i) => { B.sk = null; B.gl = sxTint(o.sxA[i], P, i >= n ? 1 : 0); });
}
function sxCaps(o) { const out = [], n = o.pl.n, m = o.f.test && o.f.test.cmp ? o.L.length / 2 : 1e9, S = o.sxS || sxBox(o.L).big / 20; o.sec.forEach((s, i) => { if (!s) return; const T = slCapT(s, n), A = new Float32Array(T.length * 9); T.forEach((p, k) => { A.set(p, 9 * k); A.set(n, 9 * k + 3); }); for (const v of sxTint(sxFine(A, S), o.sx, i >= m ? 1 : 0)) out.push(v); }); return new Float32Array(out); }
/* the same for the plain canvas and the still picture: bands of one colour with smooth edges, the far ones first */
function sxSoft(P, o, v) {
  const p1 = o.sx, N = P.out ? 14 : 18, l = slLight(v), X = sxBox(o.L), S = X.big / (P.out ? 7 : 14), n = o.f.test.cmp ? o.L.length / 2 : 1e9, G = [], L = [], ray = o.L.map((B) => B.rad);
  const tri = (a, m, nm, c, sec) => { let W = a; const al = Math.round(slLit(nm, sec ? slCutLit(nm, v) : l) * 16) / 16, V = W.map((p) => { const x = p1.at(p, c); return x === x ? Math.min(1, Math.max(0, (x - p1.lo) / (p1.hi - p1.lo))) * N : 0; }), lo = Math.min(...V), hi = Math.max(...V); for (let k = Math.min(N - 1, Math.max(0, Math.floor(lo))); k <= Math.min(N - 1, Math.floor(hi)); k++) { let Q = W.map((p, i) => [p, V[i]]); for (const [lim, s] of [[k, 1], [k + 1, -1]]) { if ((s > 0 && !k) || (s < 0 && k === N - 1)) continue; const O = []; for (let i = 0; i < Q.length; i++) { const A = Q[i], B = Q[(i + 1) % Q.length], x = (A[1] - lim) * s, y = (B[1] - lim) * s; if (x >= 0) O.push(A); if ((x >= 0) !== (y >= 0)) { const e = x / (x - y); O.push([sgAdd(A[0], sgSub(B[0], A[0]), e), lim]); } } Q = O; } if (Q.length < 3) continue; const D = Q.map((z) => v.to(z[0])); L.push({ A: D, d: D.reduce((s, z) => s + z[2], 0) / D.length, c: sxHex(sxCol(p1.L, (k + 0.5) / N).map((x) => x * al)), sec }); } };
  o.L.forEach((B, i) => { const A = sxFine(slTris(B, [0, 0, 0]), S), c = i >= n ? 1 : 0; for (let k = 0; k < A.length; k += 27) { let W = [0, 9, 18].map((j) => [A[k + j], A[k + j + 1], A[k + j + 2]]); const m = sgUnit([0, 1, 2].map((j) => A[k + 3 + j] + A[k + 12 + j] + A[k + 21 + j])), fn = sgCross(sgSub(W[1], W[0]), sgSub(W[2], W[0])); if (sgDot(fn, v.d) <= 1e-9 * sgLen(fn)) continue; if (o.half) { W = slClipPoly(W, o.pl); if (W.length < 3) continue; } const mid = W.reduce((s, p) => sgAdd(s, p, 1 / W.length), [0, 0, 0]); if ([mid].concat(W.map((p) => sgAdd(mid, sgSub(p, mid), 0.85))).every((p) => slState(o, v, p, i, m) > 0)) continue; tri(W, m, m, c); } });
  if (o.half && sgDot(o.pl.n, v.d) > 0) o.sec.forEach((s, i) => { if (!s) return; const T = slCapT(s, o.pl.n), A = new Float32Array(T.length * 9); T.forEach((p, k) => { A.set(p, 9 * k); A.set(o.pl.n, 9 * k + 3); }); const Z = sxFine(A, S); for (let k = 0; k < Z.length; k += 27) tri([0, 9, 18].map((j) => [Z[k + j], Z[k + j + 1], Z[k + j + 2]]), o.pl.n, o.pl.n, i >= n ? 1 : 0, 1); });
  L.sort((a, b) => a.d - b.d); for (const q of L) { const b = [1e9, 1e9, -1e9, -1e9]; for (const p of q.A) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } q.b = b; let to = null; for (let i = G.length - 1; i >= 0 && i > G.length - 50; i--) { const g = G[i]; if (g.c === q.c && g.L.length < 120) { to = g; break; } if (g.L.some((x) => slOnTop(x, q))) break; } if (!to) G.push(to = { c: q.c, L: [] }); to.L.push(q); } for (const g of G) P.poly(g.L.map((x) => x.A), g.c, 1, true, 1);
}

/* ---------- room round the figure: water, the stream, the load ---------- */
function sxRoom(f) {
  const t = f.test; if (!t || !sxOn()) return []; const X = sxBox(sxBodies(f)), B = X.big; if (t.q === 'fl') { if (t.in) return []; if (f.lf) return [[X.c[0], X.lo[1] - 0.16 * X.s[1], X.c[2]], [X.c[0], X.hi[1] + 0.2 * X.s[1], X.c[2]]]; const y = Math.max(0.35 * X.s[1], 0.18 * B); return [[X.c[0], X.lo[1] - y, X.c[2]], [X.c[0], X.hi[1] + 1.5 * y, X.c[2]], [X.c[0], X.c[1], X.lo[2] - 0.3 * B], [X.c[0], X.c[1], X.hi[2] + (sxSur(f) ? 0 : 0.3 * B)]]; }
  if (t.q === 'bu') { const w = sxTank(f); return w ? [[w.lo[0], w.lo[1], w.lo[2]], [w.hi[0], w.hi[1], w.lo[2]], [w.lo[0], w.hi[1], w.level], [w.hi[0], w.lo[1], w.level]] : []; }
  if (t.q === 'ld') return [[X.c[0], X.c[1], X.hi[2] + 0.2 * B], [X.c[0], X.c[1], X.lo[2] - 0.13 * B]]; return [];
}
/* the water a thing floats or lies in: { lo, hi, level }; the surface of a stream round a floating thing: only its top */
function sxTank(f) {
  const t = f.test; if (!t || !sxOn()) return null; const X = sxBox(sxBodies(f)), b = 0.32 * Math.max(X.s[0], X.s[1]) + 0.05 * X.big; if (t.q === 'fl') { if (t.in || !sxSur(f)) return null; return { lo: [X.lo[0] - b, X.lo[1] - 1.1 * b, X.lo[2]], hi: [X.hi[0] + b, X.hi[1] + 1.6 * b, X.hi[2]], level: sxLevel(f), top: 1, hole: sxHull(f) }; } if (t.q !== 'bu') return null;
  const o = sxBody(f, 0); if (o.mass == null || mtFlu(sxFl(t)).gas) return null; const lv = o.deep != null ? sxLevel(f) : X.hi[2] + 0.3 * X.s[2] + 0.1 * X.big; return { lo: [X.lo[0] - b, X.lo[1] - b, o.deep != null ? X.lo[2] - 0.3 * X.s[2] - 0.12 * X.big : X.lo[2]], hi: [X.hi[0] + b, X.hi[1] + b, lv], level: lv, hole: o.deep != null ? sxHull(f) : null };
}
/* a boat keeps the water out: the outline of the thing in the surface, when there is air inside it; else null */
function sxHull(f) {
  if (!sxBody(f, 0).dry) return null; const z = sxLevel(f), L = [].concat(...sxBodies(f).map((B) => (sgSection(B, [0, 0, 1], z) || { loops: [] }).loops)), ar = (l) => Math.abs(l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)); if (!L.length) return null; if (f.parts.length === 1) return L.sort((a, b) => ar(b) - ar(a))[0];
  const P = [].concat(...L).sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (Q) => { const H = []; for (const p of Q) { while (H.length > 1) { const a = H[H.length - 2], b = H[H.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-9) break; H.pop(); } H.push(p); } H.pop(); return H; }; return half(P).concat(half(P.slice().reverse()));
}
const sxWaterC = { el: 0, water: '#5BA6D6', hot: '#6FB0D6', sea: '#3F93B5', eth: '#A9CBE3', oil: '#D9B84C', eng: '#8A6A2E', glyc: '#C6D3DA', honey: '#D88F1E', blood: '#A8242B', hg: '#A9B0B8' };
const sxHue = (f) => slRgb(sxWaterC[sxFl(f.test)] || '#5BA6D6');
function sxQuads(w, v) { const [a, b] = [w.lo, w.hi], z = w.level, Q = [[[a[0], a[1], z], [b[0], a[1], z], [b[0], b[1], z], [a[0], b[1], z], [0, 0, 1]]]; if (!w.top) for (const [s, q] of [[[1, 0, 0], [[b[0], a[1], a[2]], [b[0], b[1], a[2]], [b[0], b[1], z], [b[0], a[1], z]]], [[-1, 0, 0], [[a[0], a[1], a[2]], [a[0], b[1], a[2]], [a[0], b[1], z], [a[0], a[1], z]]], [[0, 1, 0], [[a[0], b[1], a[2]], [b[0], b[1], a[2]], [b[0], b[1], z], [a[0], b[1], z]]], [[0, -1, 0], [[a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], a[1], z], [a[0], a[1], z]]]]) if (sgDot(s, v.d) > 1e-6) Q.push(q.concat([s])); return Q; }
/* as nine numbers a point, for the pass of what is seen through (slSend) */
function sxSheet(o, v) { const c = sxHue(o.f).map((x) => x / 255), out = []; sxQuads(o.tank, v).forEach((q, k) => { for (const p of !k && o.tank.hole ? slCapT({ loops: [q.slice(0, 4), o.tank.hole], k: 'poly' }, [0, 0, 1]) : [0, 1, 2, 0, 2, 3].map((i) => q[i])) out.push(...p, ...q[4], ...c); }); return new Float32Array(out); }
function sxSoftTank(P, o, v, pal, soft) {
  const w = o.tank, pl = { n: [0, 0, 1], d: w.level, c: o.C }, half = (n, d) => Object.assign({}, o, { half: true, pl: { n, d, c: o.C }, sec: o.L.map(() => null), tank: null }), sheet = () => { const c = sxHex(sxHue(o.f)); sxQuads(w, v).forEach((q, k) => P.poly([q.slice(0, 4).map(v.to)].concat(!k && w.hole ? [w.hole.map(v.to)] : []), c, 0.3)); }; if (v.d[2] < 0) { soft(half([0, 0, -1], -w.level)); soft(half([0, 0, 1], w.level)); sheet(); return; } soft(half([0, 0, 1], w.level)); sheet(); soft(half([0, 0, -1], -w.level)); return pl;
}

/* ---------- where the figure ends and the numbers begin ---------- */
function sxBand(f, h, tk) { const t = f.test; if (!t || !sxOn() || f.net) return 0; const g = sxTimed(t) ? 0.34 * h : 0; return Math.min(0.55 * h, 46 * tk + (t.cmp && !sxTimed(t) ? 16 * tk : 0) + g); }
/* the numbers that stand under the picture: a line for every copy */
function sxNums(f, R) {
  const t = f.test, C = t.cmp ? [0, 1] : [0], out = [];
  for (const c of C) {
    let s = ''; if (sxGrids(t.q)) { const cl = R && R.cl ? R.cl[c] : sxClosed(f, c), J = R && R.jobs[c]; if (cl.miss || cl.same) { out.push(''); continue; }
      if (t.q === 'el' && t.un) { out.push(''); continue; }
      if (t.q === 'el') { const v = cl.v != null ? cl.v : J && J.q && J.done && !J.why ? 1 / Math.abs(J.q[0]) : null; out.push(J && J.why ? sxT(MT_TH[J.why]) : v == null ? '' : v > 1e9 ? sxT('เป็นฉนวน') : 'R' + SX_NB + '=' + SX_NB + sxU(v, 'Ω') + '   I' + SX_NB + '=' + SX_NB + sxU(sxV(t) / v, 'A')); continue; }
      if (t.q === 'ht') { const q = cl.v != null ? (sxT1(t) - sxT2(t)) / cl.v : J && J.q && J.done && !R.span ? J.q[0] : null; s = q == null ? '' : sxT('ความร้อนไหล') + SX_NB + sxU(Math.abs(q), 'W'); out.push(sxTimed(t) ? '' : s); continue; }
      const q = cl.Q != null ? cl.Q : J && J.q && J.done && !J.why ? J.q[0] : null; out.push(J && J.why ? sxT(MT_TH[J.why]) : q == null ? '' : sxT('ซึมผ่าน') + SX_NB + sxFlow(q)); continue; }
    if (t.q === 'bu') { const o = sxBody(f, 0); out.push(o.mass == null ? '' : (o.deep != null ? sxT(o.float === 'tip' ? 'ลอยแต่จะพลิก' : 'ลอย') + ' ' + sxT('จมลึก') + SX_NB + sxLen(o.deep) : sxT(o.float === 'fly' ? 'เบากว่าแก๊สนี้ ลอยขึ้น' : o.float === 'hang' ? 'ลอยปริ่ม' : 'จม')) + '   ' + sxT('มวล') + SX_NB + (o.mass >= 1 ? sxN(o.mass) + SX_NB + 'kg' : sxN(o.mass * 1000) + SX_NB + 'g')); break; }
    if (t.q === 'ld') { const o = sxLoad(f, c); out.push(o.no ? '' : o.up ? (o.slim ? sxT('โก่งเมื่อรับ') + SX_NB + sxU(o.Pc, 'N') : sxT('ความเค้น') + SX_NB + sxU(o.sig, 'Pa')) : (o.sag == null ? sxT('แอ่นมากเกินไป') : sxT('แอ่น') + SX_NB + sxLen(o.sag)) + '   ' + sxT('ความเค้น') + SX_NB + sxU(o.sig, 'Pa')); continue; }
    if (t.q === 'fl') { const F = mtFlu(sxFl(t)); if (t.in) { const o = sxPipe(f); out.push(o && o.ok ? sxT('ไหลผ่าน') + SX_NB + sxFlow(o.v) : ''); break; } const D = R ? sxDrag(R) : null, b = sxBasin(f, 64); out.push('Re' + SX_NB + '=' + SX_NB + sxN(+b.Re.toPrecision(2)) + (D ? '   ' + sxT('แรงต้าน') + SX_NB + '≈' + SX_NB + sxU(D.F, 'N') : '')); break; }
  } return out;
}
/* the bore of a pipe by itself, with a push from end to end */
function sxPipe(f) { const q = f.parts.length === 1 ? f.parts[0] : null, w = q ? mtWays(q, f.unit).find((x) => x.round) : null; return w ? Object.assign({ r: w.r, L: w.L }, mtPoise(w.r, w.L, f.test.dp ? f.test.dp : 100, sxFl(f.test))) : null; }

/* ---------- the lines, marks and letters over the picture; r null: the still one ---------- */
const sxTone = { a: '#C2381F', b: '#2F5FB3' };
function sxOver(P, o, v, pal, r, h) {
  const f = o.f0 || o.f, t = f.test, tk = r ? r.tk : 1, R = sxHave(f), z = 14.5 * tk, T = { z, c: pal.ink, halo: pal.bg }, L = sxBodies(f), p1 = sxTimed(t) ? (r ? (r.sxp == null ? 1 : r.sxp) : 1) : null, d = t.cmp && sxPaints(t.q) ? sxTwin(f) : null, held = r && r.held;
  /* what flows inside: light lines from one contact to the other */
  if (R && !R.span && R.jobs.length && !t.j) R.jobs.forEach((J, c) => { if (!J.L) return; const Q = J.L.map((l) => l.map((p) => v.to(c && d ? sgAdd(p, d) : p))), dark = '#1B222C'; P.line(Q, '#FFFFFF', 2.6 * tk, null, 0.4); P.line(Q, dark, 1.15 * tk, null, 0.62); for (const q of Q) { const k = Math.floor(q.length * 0.55), a = q[Math.max(0, k - 3)], b = q[k]; let x = b[0] - a[0], y = b[1] - a[1]; const m = Math.hypot(x, y); if (m < 0.8) continue; x /= m; y /= m; const s = 4.4 * tk; P.poly([[[b[0] + x * s, b[1] + y * s], [b[0] - x * s - y * s * 0.72, b[1] - y * s + x * s * 0.72], [b[0] - x * s + y * s * 0.72, b[1] - y * s - x * s * 0.72]]], dark, 0.8); } });
  if (t.q === 'fl') { sxFlowDraw(P, o, v, R, r, tk); if (o.fade) o.fade(); } if (t.q === 'ld' && o.sx) sxLoadDraw(P, o, v, tk, pal, d);
  if (o.tank) { const w = o.tank, [a, b] = [w.lo, w.hi], c = sxHex(sxHue(f).map((x) => x * 0.72)), E = []; const rim = [[a[0], a[1], w.level], [b[0], a[1], w.level], [b[0], b[1], w.level], [a[0], b[1], w.level]]; rim.forEach((p, i) => E.push([p, rim[(i + 1) % 4]])); if (!w.top) rim.forEach((p, i) => { const e = rim[(i + 1) % 4]; E.push([p, [p[0], p[1], a[2]]], [[p[0], p[1], a[2]], [e[0], e[1], a[2]]]); }); const S = []; for (const e of E) if (held) S.push(e.map(v.to)); else slRuns(o, v, e, -1, (s, Q) => { if (!s) S.push(Q); }); P.line(S, c, 1.3 * tk, null, 0.7);
    /* where the surface meets the thing */ if (o.deepL == null) o.deepL = w.hole ? [{ loops: [w.hole] }] : L.map((B) => sgSection(B, [0, 0, 1], w.level)).filter(Boolean); const W = []; for (const s of o.deepL) for (const l of s.loops) { const q = l.concat([l[0]]); if (held) W.push(q.map(v.to)); else slRuns(o, v, q, -1, (s, Q) => { if (!s) W.push(Q); }); } P.line(W, c, 1.8 * tk, null, 0.9); }
  if (sxGrids(t.q) && (!R || !(R.cl || []).some((x) => x.miss))) sxMarkDraw(P, o, v, pal, r, tk, d);
  /* the place whose value is read */
  if (t.pt && o.sx && f.parts.some((q) => q.id === t.pt.p)) { const i = f.parts.findIndex((q) => q.id === t.pt.p), p = L[i].W(t.pt.at || [0, 0, 0]); for (const c of d ? [0, 1] : [0]) { const w = c ? sgAdd(p, d) : p, x = o.sx.at(w, c), s = v.to(w); P.dot(s[0], s[1], 4.6 * tk, '#FFFFFF', '#1B222C', 1.8 * tk); if (x === x) P.text(sxRead(f, x), s[0] + 9 * tk, s[1] - 8 * tk, Object.assign({}, T, { a: 'left', b: 1 })); } }
  if (d && sxPaints(t.q)) [0, 1].forEach((c) => { const X = sxBox(L), up = d[2] > 0, p = v.to(sgAdd([X.c[0], X.c[1], X.lo[2]], c ? d : [0, 0, 0])), id = t.cmp.id, m = sxMats(f, c)[id]; P.text(sxMat(m), up ? Math.min(p[0], v.w * 0.5) : p[0], Math.min(v.h - 3, p[1] + 20 * tk), Object.assign({}, T, { b: 1 })); });
  /* under the figure: the scale at the left, the numbers at the right, the graph of what runs in time below */
  const y0 = v.h, S = o.sx, N = sxNums(f, R).filter(Boolean), w = Math.min(0.36 * v.w, 150 * tk), x0 = 12 * tk; let y = y0 + 8 * tk;
  if (S) { const n = 24; for (let i = 0; i < n; i++) P.poly([[[x0 + w * i / n, y], [x0 + w * (i + 1) / n + 0.4, y], [x0 + w * (i + 1) / n + 0.4, y + 9 * tk], [x0 + w * i / n, y + 9 * tk]]], sxHex(sxCol(S.L, (i + 0.5) / n))); const q = { z: 12.5 * tk, c: pal.ink }; P.text(sxRead(f, S.lo), x0, y + 23 * tk, Object.assign({ a: 'left' }, q)); P.text(sxRead(f, S.hi), x0 + w, y + 23 * tk, Object.assign({ a: 'right' }, q)); }
  else if (t.q === 'fl' && R && R.L && R.L.length) { const n = 24; for (let i = 0; i < n; i++) P.poly([[[x0 + w * i / n, y], [x0 + w * (i + 1) / n + 0.4, y], [x0 + w * (i + 1) / n + 0.4, y + 9 * tk], [x0 + w * i / n, y + 9 * tk]]], sxHex(sxCol(SX_LUT.v, (i + 0.5) / n))); const q = { z: 12.5 * tk, c: pal.ink }; P.text('0', x0, y + 23 * tk, Object.assign({ a: 'left' }, q)); P.text(sxN(+(1.45 * sxU0(t)).toPrecision(2)) + SX_NB + 'm/s', x0 + w, y + 23 * tk, Object.assign({ a: 'right' }, q)); }
  const left = S || (t.q === 'fl' && R && R.L) ? x0 + w + 16 * tk : x0; if (N.length) { const fit = (s) => { let k = 16 * tk; while (k > 10 && slWide(s, { z: k, b: 1 }) > v.w - left - 8 * tk) k *= 0.94; return k; }; N.forEach((s, i) => { const l = d && N.length > 1 ? sxMat(sxMats(f, i)[t.cmp.id]) + '  ' + s : s; P.text(l, v.w - 10 * tk, y + (N.length > 1 ? 9 : 14) * tk + i * 19 * tk, { z: fit(l), b: 1, a: 'right', c: pal.ink }); }); }
  if (sxTimed(t) && R) sxGraph(P, f, R, [x0, y0 + 40 * tk, v.w - 2 * x0, h - y0 - 46 * tk], tk, pal, p1);
}
const sxRead = (f, x) => { const t = f.test; return t.un && t.q === 'el' ? '?' : t.q === 'ht' ? (Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 10) / 10) + SX_NB + '°C' : t.q === 'el' ? (t.j ? sxN(+x.toPrecision(2)) + SX_NB + 'A/m²' : sxU(+x.toPrecision(3), 'V')) : sxU(+x.toPrecision(2), 'Pa'); };
/* the two marks: outlined faces and a round sign that can be dragged */
function sxMarkDraw(P, o, v, pal, r, tk, d) {
  const f = o.f0 || o.f, t = f.test, L = sxBodies(f), M = sxMarks(f), air = t.q === 'ht' && t.air, sign = t.q === 'el' ? { a: '+', b: '−' } : t.q === 'ht' ? { a: Math.round(sxT1(t) * 10) / 10 + '°C', b: Math.round(sxT2(t) * 10) / 10 + '°C' } : { a: sxT('ด้านเปียก'), b: sxT('ออก') }, at = {};
  for (const k of air ? ['a'] : ['a', 'b']) { const A = sxPlace(f, L, M[k]), col = t.q === 'dw' ? sxTone.b : k === 'b' && t.q === 'ht' && sxT2(t) > sxT1(t) ? sxTone.a : k === 'a' && t.q === 'ht' && sxT1(t) < sxT2(t) ? sxTone.b : sxTone[k];
    for (const e of d ? [[0, 0, 0], d] : [[0, 0, 0]]) { if (!f.lf) for (const l of A.loops) { const a = [], b = [], q = l.concat([l[0]]).map((p) => sgAdd(p, e)); if (r && r.held) a.push(q.map(v.to)); else slRuns(o, v, q, -1, (s, Q) => (s ? b : a).push(Q), A.n); P.line(b, col, 1.5 * tk, [4 * tk, 4 * tk], 0.7); P.line(a, col, 3 * tk, null, 0.95); }
      if (f.lf) { if (e[1] || e[2]) { const p = v.to(sgAdd(A.p, e)); P.dot(p[0], p[1], 5 * tk, col, '#FFFFFF', 1.6 * tk); } } else if (A.spot) { const [x, y] = sgFrame(A.n), C = []; for (let i = 0; i <= 24; i++) C.push(v.to(sgAdd(sgAdd(sgAdd(A.p, e), x, A.spot * Math.cos(i * Math.PI / 12)), y, A.spot * Math.sin(i * Math.PI / 12)))); P.line([C], col, 3 * tk, null, 0.95); } }
    const p = v.to(A.p), c = v.to(o.C), n = [sgDot(A.n, v.R), -sgDot(A.n, v.U)], l = Math.hypot(...n), out = l > 0.25 ? [n[0] / l, n[1] / l] : (() => { const x = p[0] - c[0], y = p[1] - c[1], m = Math.hypot(x, y); return m > 4 ? [x / m, y / m] : [0, -1]; })(), rd = 13 * tk, w = Math.max(rd, slWide(sign[k], { z: 13 * tk, b: 1 }) / 2 + 7 * tk), dist = 25 * tk + (w - rd) * Math.abs(out[0]); let x = p[0] + out[0] * dist, y = p[1] + out[1] * dist; x = Math.min(v.w - w - 3, Math.max(w + 3, x)); y = Math.min(v.h - rd - 3, Math.max(rd + 3, y)); if (at.a && Math.abs(at.a[0] - x) < w + at.a[2] && Math.abs(at.a[1] - y) < 2.1 * rd) y = at.a[1] + (y >= at.a[1] ? 1 : -1) * 2.15 * rd; at[k] = [x, y, w];
    P.line([[[p[0], p[1]], [x, y]]], col, 1.6 * tk, null, 0.85); P.dot(p[0], p[1], 3 * tk, col, '#FFFFFF', 1.2 * tk); const C = []; for (let i = 0; i <= 20; i++) C.push([x + (w - rd) + rd * Math.cos(-Math.PI / 2 + i * Math.PI / 20), y + rd * Math.sin(-Math.PI / 2 + i * Math.PI / 20)]); for (let i = 0; i <= 20; i++) C.push([x - (w - rd) + rd * Math.cos(Math.PI / 2 + i * Math.PI / 20), y + rd * Math.sin(Math.PI / 2 + i * Math.PI / 20)]); P.poly([C], '#FFFFFF', 1); P.poly([C.map(([a, b]) => [x + (a - x) * (1 - 1.6 * tk / w), y + (b - y) * (1 - 1.6 * tk / rd)])], col); P.text(sign[k], x, y + (sign[k].length > 1 ? 4.6 : 6) * tk, { z: (sign[k].length > 1 ? 13 : 18) * tk, b: 1, c: '#FFFFFF' });
    if (r && r.mine && r.open && r.mode === 'test' && !f.net) r.hd.push({ k: '*' + k, x, y }, { k: '*' + k, x: p[0], y: p[1] }); }
}
/* a load on a bar: what carries it, the arrows, and how it bends, drawn larger than it is */
function sxLoadDraw(P, o, v, tk, pal, d) {
  const S = o.sx, X = S.X, a = S.ax, how = o.f.test.how || 'two', u = X.big, col = '#C2381F', grey = pal.soft; S.O.forEach((O, c) => { const e = c ? d : [0, 0, 0], at = (s, z) => { const p = X.c.slice(); p[a] += s * X.s[a]; p[2] = z; return v.to(sgAdd(p, e)); }, arrow = (s, z0, z1, w) => { const A = at(s, z0), B = at(s, z1); P.line([[A, [A[0] + (B[0] - A[0]) * 0.8, A[1] + (B[1] - A[1]) * 0.8]]], col, w * tk); slArrow(P, A, B, col, w * tk); };
    if (O.up) { const p = v.to(sgAdd([X.c[0], X.c[1], X.hi[2] + 0.17 * u], e)), q = v.to(sgAdd([X.c[0], X.c[1], X.hi[2]], e)); P.line([[p, [p[0], p[1] + (q[1] - p[1]) * 0.8]]], col, 3.4 * tk); slArrow(P, p, q, col, 3.4 * tk); return; }
    const prop = (s) => { const p = at(s, X.lo[2]), w = 8 * tk; P.poly([[[p[0], p[1]], [p[0] - w, p[1] + 1.7 * w], [p[0] + w, p[1] + 1.7 * w]]], grey); }; if (how.startsWith('two')) { prop(-0.485); prop(0.485); } else { const p = at(-0.5, X.hi[2] + 0.09 * u), q = at(-0.5, X.lo[2] - 0.09 * u); P.line([[p, q]], grey, 6 * tk); }
    const L = /all$/.test(how) ? [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45] : [how === 'arm' ? 0.49 : 0]; for (const s of L) arrow(s, X.hi[2] + (L.length > 1 ? 0.11 : 0.18) * u, X.hi[2], L.length > 1 ? 2 : 3.4);
    const C = []; for (let i = 0; i <= 30; i++) { const s = i / 30 - 0.5, y = how.startsWith('two') ? Math.cos(Math.PI * s) : (s + 0.5) * (s + 0.5) * (1.5 - 0.5 * (s + 0.5)); C.push(at(s, X.lo[2] - 0.085 * u * y)); } P.line([C], col, 1.8 * tk, [6 * tk, 4 * tk], 0.9); });
}
/* temperature against time: the farthest place of every part that is heated, and the place that was tapped */
const SX_LINE = ['#C2381F', '#2F5FB3', '#1F8A5B', '#8A4FBF', '#B9781A', '#3C8FA8'];
function sxProbes(f, R) {
  if (R.pb && R.pbk === JSON.stringify([f.test.pt, f.test.cmp])) return R.pb; const t = f.test, L = sxBodies(f), M = sxMarks(f), A = sxPlace(f, L, M.a), u = MT_UNIT[f.unit] || 0.01, out = [], X = sxBox(L), many = A.list.length > 1, d = t.cmp ? [0, 1] : [0], far = !t.cmp && !t.pt && t.air && f.parts.length > 1 && !many ? f.parts.map((q, i) => i).filter((i) => f.parts[i].id !== A.list[0].part) : null, mats = sxMats(f, 0), dup = far && new Set(far.map((i) => mats[f.parts[i].id])).size < far.length; if (t.pt && f.parts.some((q) => q.id === t.pt.p)) for (const c of d) { const p = L[f.parts.findIndex((q) => q.id === t.pt.p)].W(t.pt.at || [0, 0, 0]); out.push({ p, c, n: sxMat(sxMats(f, c)[t.pt.p]) }); } else if (far) for (const i of far) { const q = f.parts[i]; let b = null, e = -1; for (const p of q.k === 'sph' ? [sgAdd(L[i].at, sgUnit(sgSub(L[i].at, A.p)), q.r)] : L[i].P) { const x = sgDist(p, A.p); if (x > e) { e = x; b = p; } } out.push({ p: b, c: 0, n: dup ? sgName(q) : sxMat(mats[q.id]) }); } else for (const w of many ? A.list : [A.list[0]]) for (const c of d) { if (c && many && w.part !== t.cmp.id) continue; const Q = many ? [L[f.parts.findIndex((q) => q.id === w.part)]] : L; let b = null, bd = -1; for (const B of Q) for (const p of B.q.k === 'sph' ? [sgAdd(B.at, sgUnit(sgSub(B.at, A.p)), B.q.r)] : B.P) { const x = sgDist(p, A.p); if (x > bd) { bd = x; b = p; } } if (!t.air) b = sgMid(A.p, sxPlace(f, L, M.b).p); out.push({ p: b, c, n: sxMat(sxMats(f, c)[w.part]) }); }
  for (const q of out) { const J = R.jobs[q.c], w = sgMul(q.p, u); q.J = J; q.w = w; } if (out.length > 6) out.length = 6; R.pb = out; R.pbk = JSON.stringify([f.test.pt, f.test.cmp]); return out;
}
function sxGraph(P, f, R, b, tk, pal, p1) {
  if (!R.jobs.length || b[3] < 40) return; const t = f.test, z = 12 * tk, lo = Math.min(sxT1(t), sxT2(t)), hi = Math.max(sxT1(t), sxT2(t)), l = b[0] + 32 * tk, r = b[0] + b[2] - 66 * tk, top = b[1] + 6 * tk, bot = b[1] + b[3] - 17 * tk, X = (s) => l + (r - l) * s / R.span, Y = (v) => bot - (bot - top) * (v - lo) / (hi - lo || 1), q = { z, c: pal.soft };
  P.line([[[l, top], [l, bot], [r, bot]]], pal.soft, 1.2 * tk); P.text(String(Math.round(hi)), l - 5 * tk, top + 4 * tk, Object.assign({ a: 'right' }, q)); P.text(String(Math.round(lo)), l - 5 * tk, bot + 3 * tk, Object.assign({ a: 'right' }, q)); P.text('°C', l - 5 * tk, (top + bot) / 2 + 4 * tk, Object.assign({ a: 'right' }, q)); P.text('0', l, bot + 14 * tk, q); P.text(sxTime(R.span), r, bot + 14 * tk, q); P.text(sxT('เวลา'), (l + r) / 2, bot + 14 * tk, q); P.line([[[l, top], [r, top]]], pal.soft, 0.7 * tk, [2, 4], 0.7);
  const now = p1 == null ? 1 : p1, tags = []; sxProbes(f, R).forEach((g, i) => { const col = SX_LINE[i % 6], u0 = sxT2(t), pts = [[l, Y(u0)]]; if (!g.v) g.v = []; for (let k = g.v.length; k < g.J.frames.length; k++) g.v.push(mtAt(R.g, g.J.frames[k].u, g.w)); let last = u0; for (let k = 0; k < g.v.length; k++) { if (g.J.frames[k].t > now * R.span * 1.0001) break; if (g.v[k] === g.v[k]) { last = Math.min(hi, Math.max(lo, g.v[k])); pts.push([X(g.J.frames[k].t), Y(last)]); } } P.line([pts], col, 2.2 * tk); const e = pts[pts.length - 1]; P.dot(e[0], e[1], 3.2 * tk, col); tags.push({ x: e[0], y: e[1], n: g.n, col }); });
  tags.sort((a, b) => a.y - b.y); for (let i = 1; i < tags.length; i++) tags[i].y = Math.max(tags[i].y, tags[i - 1].y + 13 * tk); const over = tags.length ? tags[tags.length - 1].y - bot : 0; if (over > 0) for (let i = tags.length - 1; i >= 0; i--) tags[i].y = Math.min(tags[i].y, bot - (tags.length - 1 - i) * 13 * tk); for (const g of tags) P.text(g.n, Math.min(g.x + 7 * tk, b[0] + b[2] - slWide(g.n, { z: 12.5 * tk, b: 1 })), g.y + 4 * tk, { z: 12.5 * tk, a: 'left', b: 1, c: g.col, halo: pal.bg });
}
/* the stream: its lines where the thing does not hide them, slow to fast. What moves along them is on a canvas of its own (sxRun) */
function sxFlowDraw(P, o, v, R, r, tk) {
  const f = o.f; if (f.test.in) { const w = sxPipe(f); if (!w) return; const B = sxBodies(f)[0], h = B.q.h / 2 || 1, ri = w.r / (MT_UNIT[f.unit] || 0.01), L = []; for (const k of [-0.86, -0.58, -0.29, 0, 0.29, 0.58, 0.86]) { const e = B.ldir(v.U), l = Math.hypot(e[0], e[1]) || 1, x = [e[0] / l * k * ri, e[1] / l * k * ri]; const a = B.W([x[0], x[1], -h * 1.05]), b = B.W([x[0], x[1], h * (0.2 + 0.85 * (1 - k * k))]); L.push([a, b, 1 - k * k]); } for (const [a, b, s] of L) { const A = v.to(a), Z = v.to(b), c = sxHex(sxCol(SX_LUT.v, 0.15 + 0.8 * s)); P.line([[A, Z]], '#FFFFFF', 4 * tk, null, 0.6); P.line([[A, Z]], c, 2.2 * tk); slArrow(P, A, Z, c, 2.4 * tk); } return; }
  if (!R || !R.L) return; const key = R.rev + '|' + [...v.C, v.k, ...v.d, v.w].map((x) => Math.round(x * 1e3)).join(); let K = r && r.sxl; if (!K || K.key !== key) { const quick = r && r.held && !o.hide; K = { key, quick, A: (f.lf ? R.L.filter((l, i) => i % Math.max(1, Math.round(R.L.length / (v.w / tk / 8))) === 0) : R.L).map((l) => { const Q = l.P.map((p) => v.to(p)), st = new Uint8Array(Q.length); if (!quick) for (let i = 0; i < Q.length; i++) st[i] = i % 2 && i + 1 < Q.length ? 0 : sxHid(o, v, l.P[i]) ? 1 : 0; if (!quick) for (let i = 1; i + 1 < Q.length; i += 2) st[i] = st[i - 1] & st[i + 1] ? 1 : st[i - 1] | st[i + 1] ? sxHid(o, v, l.P[i]) ? 1 : 0 : 0; return { Q, st, s: l.s, T: l.T }; }) }; if (r) r.sxl = K; }
  const N = 8, G = Array.from({ length: N }, () => []); for (const l of K.A) { let run = null, c = -1; for (let i = 0; i < l.Q.length; i++) { const k = Math.min(N - 1, Math.floor(l.s[i] / 1.45 * N)); if (l.st[i]) { run = null; continue; } if (!run || k !== c) { const n = run ? [run[run.length - 1]] : []; run = n; G[c = k].push(run); } run.push(l.Q[i]); } }
  G.forEach((g, i) => { const c = sxHex(sxCol(SX_LUT.v, (i + 0.5) / N)); P.line(g.filter((x) => x.length > 1), c, 1.5 * tk, null, K.quick ? 0.5 : 0.8); });
}

/* ---------- every frame, while something is worked out or moves ---------- */
const sxBoxes = () => [...SLR.values()].filter((r) => r.f && r.f.test && sxOn() && r.cv && r.cv.isConnected && !offView(r.cv));
function sxKick() { if (typeof SLR === 'undefined') return; if (!SX.raf) SX.raf = requestAnimationFrame(sxTick); }
function sxLater(ms) { if (!SX.tm) SX.tm = setTimeout(() => { SX.tm = 0; sxKick(); }, ms); }
function sxTick() {
  SX.raf = 0; const B = sxBoxes(); if (!B.length) return; if (document.hidden) { sxLater(600); return; } if (S.penDown > 0 || flowMoving() && !B.some((r) => r.held)) { sxLater(120); return; } if (SX.busy && sxNow() - SX.at > 20000) SX.busy = 0; if (SX.fbusy && sxNow() - SX.at > 20000) SX.fbusy = 0; const now = sxNow(); let more = false;
  if (!B.some((r) => r.held)) for (const r of B) { const t = r.f.test; if (!sxGrids(t.q) && t.q !== 'fl') continue; const R = sxNeed(r.f); if (R.st !== 'done' && R.st !== 'fail') { if (sxWork(R)) more = true; break; } }
  for (const r of B) { const t = r.f.test, R = sxHave(r.f), mark = R ? R.key + R.rev + R.st : ''; if (r.sxm !== mark) { r.sxm = mark; slWake(r); if (r.sxSay) r.sxSay(); if (R && R.st === 'done') sxKeep(r); }
    if (R && R.span && r.sxgo) { const go = (now - r.sxgo.t0) / 6500 + r.sxgo.p0, have = Math.min(...R.jobs.map((J) => (J.done ? 1 : J.frames.length ? J.frames[J.frames.length - 1].t / R.span : 0)).concat(R.jobs.length ? [] : [0])); let p = Math.min(1, go); if (p > have) { p = have; r.sxgo = { t0: now, p0: have }; } if (Math.round(p * 62) !== Math.round((r.sxp == null ? -1 : r.sxp) * 62)) { r.sxp = p; r.need = 1; slKick(); if (r.sxT) r.sxT(); } if (p >= 1 && R.st === 'done') { r.sxgo = null; r.sxp = 1; slWake(r); if (r.sxSay) r.sxSay(); } else more = true; }
    if (t.q === 'fl' && !t.in && r.cv2) { if (!slLow() && r.sxstop !== 1) { sxRun(r, now); more = true; } } }
  if (more) sxKick();
}
/* small bright dashes that go along the lines, as fast as the fluid does there */
function sxRun(r, now) {
  const K = r.sxl, cv = r.cv2, v = r.v; if (!v || now - (r.sxr || 0) < 30) return; r.sxr = now; const px = Math.min(2, (r.cv.width / v.w) || 1), w = Math.round(v.w * px), h = Math.round(v.h * px); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); if (!K || r.held || r.need) return; c.setTransform(px, 0, 0, px, 0, 0); c.lineCap = 'round'; c.lineWidth = 2.6 * r.tk; c.strokeStyle = '#FFFFFF'; const W = [], tm = now / 1000 * 16;
  c.beginPath(); K.A.forEach((l, i) => { const T = l.T, E = T[T.length - 1], gap = 26; for (let s = (tm + i * 7.3) % gap; s < E; s += gap) { let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= s) a = m; else b = m; } let first = true; for (let k = a; k >= 0 && T[k] > s - 3.4; k--) { if (l.st[k]) break; const p = l.Q[k]; if (first) { c.moveTo(p[0], p[1]); first = false; } else c.lineTo(p[0], p[1]); } W.push(1); } }); c.globalAlpha = 0.95; c.stroke(); if (r.f.lf) sxFade(c, v);
}
/* the still picture shows the last result; only this is written, no step of undo */
const sxTag = (f) => { let h = 5381; const s = sxKey(f) + JSON.stringify(f.test) + JSON.stringify([f.cut, f.view]); for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
function sxKeep(r) { const it = findItem(r.id); if (it && it.type === 'img') { sxLfStill(r); return; } if (!it || !slMine(it) || r.held || r.saved !== JSON.stringify(sgClean(it.solid)) || String(it.svg || '').includes('data-sx="' + sxTag(sgClean(it.solid)) + '"')) return; try { it.svg = slStill(it.solid, it.w || 400, it.fr); } catch (e) { return; } slSig(it); savePage(); }

/* ---------- a lifted piece (liftstage.js) ---------- drawn as it is; only the numbers come from the body. The still is a picture */
const sxHid = (o, v, p) => (o.hide ? o.hide(p) : slState(o, v, p, -1, v.d));
function sxFade(c, v) { const g = c.createLinearGradient(0, 0, v.w, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.08, '#000'); g.addColorStop(0.92, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.globalAlpha = 1; c.globalCompositeOperation = 'destination-in'; c.fillStyle = g; c.fillRect(0, 0, v.w, v.h); c.restore(); }
function sxLfDraw(it, r, o, v, px, c) {
  const f = r.f, t = f.test || {}, d = t.cmp && sxPaints(t.q) ? sxTwin(f) : null, q = SX.lift && SX.lift(it, v, { px, live: !!r.held, at: d ? [[0, 0, 0], d] : [[0, 0, 0]], heat: o.sx && o.sx.g ? o.sx : null, key: r.sxk || '', hide: t.q === 'fl' && !t.in }); if (!q) return false;
  c.setTransform(px, 0, 0, px, 0, 0); c.imageSmoothingQuality = 'high'; c.drawImage(q.cv, 0, 0, v.w, v.h); o.hide = q.hide; /* the stream comes out of the paper and goes back into it */ o.fade = () => sxFade(c, v); if (f.test) sxOver(slOnCanvas(c), o, v, r.pal, r, v.hh); return true;
}
function sxLift(r, o, v, px) {
  const it = findItem(r.id); if (!it || !it.rel || !SX.lift) return false; const R = sxHave(r.f), im = r.lfim, w = v.w, h = v.hh; if (im && !(R && (R.st === 'done' || R.span && R.jobs.length)) && !r.held && it.sxt === sxTag(sgClean(r.f)) && im.naturalWidth) { const c = slCanvas(r, w, px); c.drawImage(im, 0, 0, r.cv.width, r.cv.height); r.how = 'still'; r.shown++; return true; }
  if (!SX.lfc) SX.lfc = document.createElement('canvas'); const T = SX.lfc, W1 = Math.round(w * px), H1 = Math.round(h * px); if (T.width !== W1 || T.height !== H1) { T.width = W1; T.height = H1; } const g = T.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W1, H1); if (!sxLfDraw(it, r, o, v, px, g)) { if (!r.shown && im && im.naturalWidth) { slCanvas(r, w, px).drawImage(im, 0, 0, r.cv.width, r.cv.height); r.shown++; } return true; } slCanvas(r, w, px).drawImage(T, 0, 0); r.how = 'lift'; r.shown++; return true;
}
/* the pictures of the piece are there: every box of it is drawn */
function sxLfGo(id) { const r = SLR.get(id); if (r) slWake(r); }
function sxLfStill0(id, im) { const r = SLR.get(id); if (r) { r.lfim = im; slWake(r); } }
/* that box as a picture by itself; r: as it stands now (a moment of the heating), else its last state */
function sxLfShot(it, r) {
  const f = sgClean(r ? r.f : it.solid), w = it.w || 400, h = w * f.as, h1 = h - sxBand(f, h, 1), cam = r ? r.cam : f.view || SL_CAM, o = slReady(sxFig(f)), v = slView(cam, o.C, slFit(o, w, h1, cam[1]), w, h1), px = Math.min(2.4, Math.sqrt(2.2e6 / (w * h))), q = { id: it.id, f, tk: 1, cam, hd: [], pal: slPaper(f, it.fr), sxp: r && r.sxp != null ? r.sxp : 1, sel: -1 }; if (r && r.fit) { const a = r.fit.k / (r.w || w) * w; v.k = a * cam[2]; v.C = r.fit.C; const z = slView(cam, r.fit.C, a, w, h1); Object.assign(v, z); } v.hh = h; o.f0 = f; o.f = Object.assign({}, o.f, { test: f.test }); if (f.test) sxDress(q, o); q.sxk = 's' + q.sxk;
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); return sxLfDraw(it, q, o, v, px, c.getContext('2d')) ? c : null;
}
function sxLfSave(r, it, quiet) {
  r.f.view = r.cam.map(sgR); const f = sgClean(r.f), js = JSON.stringify(f); if (js === r.saved) return; r.saved = js; if (quiet) { it.solid = f; slSig(it); savePage(); } else { const before = clone(S.page.items || []), items = clone(before), x = items.find((t) => t.id === r.id); x.solid = f; x.ar = Math.round(f.as * 1e4) / 1e4; slSig(x); setItems(items, before); } sxLfStill(r);
}
/* its still, once the hand rests and all is worked out: no step of undo */
function sxLfStill(r) {
  clearTimeout(r.lft); r.lft = setTimeout(async () => { const it = findItem(r.id); if (!slMine(it) || it.type !== 'img') return; if (r.held || r.lfb || S.penDown > 0 || P.size) { sxLfStill(r); return; } const f = sgClean(it.solid), tag = sxTag(f), R = f.test && sxOn() ? sxHave(f) : null; if (it.sxt === tag || (f.test && !(R && (R.st === 'done' || R.st === 'fail')))) return; const c = sxLfShot(it, null); if (!c) return; r.lfb = 1; try { const b = await new Promise((ok) => c.toBlob(ok, 'image/png')), A = b && await getAssets(); if (!A) return; const u = await A.upload(b, { type: 'image/png', soon: true }).catch(() => null), x = u && findItem(r.id); if (!x || sxTag(sgClean(x.solid)) !== tag) return; x.asset = u.id; x.sxt = tag; x.ar = Math.round(c.height / c.width * 1e4) / 1e4; slSig(x); savePage(); } finally { r.lfb = 0; } }, 700);
}
/* how high the box must be for this piece to fill it, turned and tipped a little */
function sxLfAs(f, w) { const t = f.test, X = sxBox(sxFig(f).parts.map((q) => sgBody(q, 12))), e = t && t.q === 'fl' ? 0.18 * X.s[1] : 0, rp = Math.hypot(X.s[0], X.s[1] + 2 * e) / 2, b = 16 * Math.PI / 180, V = rp * Math.sin(b) + X.s[2] / 2 * Math.cos(b), fl = t && t.q === 'fl', h1 = 2 * (V * (fl ? 1.25 : 1) * (w / 2 - (fl ? 14 : 44)) / rp + (fl ? 12 : 34)); return sgR(sgClamp(t && sxTimed(t) ? (h1 + 46) / 0.66 / w : (h1 + 46) / w, 0.4, 1.6)); }

/* ---------- the hand on the figure ---------- */
const sxPickAt = (r, p) => { const q = slPick(r, p, 14 * p[2]); if (!q || !q.hit) return null; const n = r.f.parts.length, i = q.hit.i % n, c = q.hit.i >= n ? 1 : 0, B = r.o.L[q.hit.i]; return { i, c, p: r.f.parts[i].id, f: q.hit.face, at: B.loc(q.hit.p) }; };
/* a mark is dragged: to the face under the finger */
function sxPull(r, h, x, y) { const q = sxPickAt(r, [x, y, r.tk]); if (!q) return; const k = h.k.slice(1); slSet(r, () => { const M = sxMarks(r.f), t = Object.assign({}, r.f.test, { a: M.a, b: M.b }); t[k] = { p: q.p, f: q.f, at: q.at.map(sgR) }; r.f.test = t; }); }
function sxTap(r, p) { const q = sxPickAt(r, p); if (!q) { slShut(r); return; } r.sel = q.i; if (sxPaints(r.f.test.q)) { slSet(r, () => { r.f.test = Object.assign({}, r.f.test, { pt: { p: q.p, f: q.f, at: q.at.map(sgR) } }); }); slSave(r); } slBar(r); }

/* ---------- its rows in the strip of the box ---------- */
/* turned on: the kind last used in this session, or what the thing is good for */
/* a bar that points at the eye shows nothing of what goes through it: turned once, so that it lies across the picture */
function sxTurn(r) { const f = r.f; if (!sxGrids(f.test.q) && f.test.q !== 'ld') return; let e; if (f.test.q === 'ld') { const s = sxBox(sxBodies(f)).s; e = s[2] > Math.max(s[0], s[1]) ? null : s[0] > s[1] ? [1, 0, 0] : [0, 1, 0]; } else { const L = sxBodies(f), M = sxMarks(f); e = sgSub(sxPlace(f, L, M.b).p, sxPlace(f, L, M.a).p); } if (!e || Math.hypot(e[0], e[1]) < 0.6 * sgLen(e)) return; const y = Math.atan2(e[1], e[0]) * 180 / Math.PI, a = r.cam[0] * Math.PI / 180, x = (-Math.sin(a) * e[0] + Math.cos(a) * e[1]) / Math.hypot(e[0], e[1]); if (Math.abs(x) > 0.6) return; let c = y - 64; while (c > 180) c -= 360; while (c < -180) c += 360; r.cam = [sgR(c), Math.min(35, Math.max(12, r.cam[1])), r.cam[2]]; f.view = r.cam.slice(); }
function sxStart(r, q) { slSet(r, () => { r.f.net = null; if (!r.f.test) r.f.test = { q: q || SX.last || 'el' }; else if (q) r.f.test = Object.assign({}, r.f.test, { q }); sxTurn(r); }); SX.last = r.f.test.q; if (r.id && typeof ivMade === 'function') ivMade(r.id, 1); r.sxp = null; r.sxgo = null; if (sxTimed(r.f.test)) r.sxgo = { t0: sxNow(), p0: 0 }; }
function sxStrip(r, b, i, row, act) {
  const f = r.f, t = f.test, q = f.parts[i] || f.parts[0], T = (fn) => act(() => { const x = Object.assign({}, r.f.test); fn(x); r.f.test = x; }), id = q.id, prop = SX_PROP[t.q]; SX.last = t.q;
  row(...Object.keys(SX_Q).map((k) => slBtn(SX_Q[k], t.q === k, () => { slSet(r, () => { const x = Object.assign({}, r.f.test, { q: k }); for (const z of ['own', 'pt', 'a', 'b', 'dp', 'in']) delete x[z]; if (x.s) for (const z in x.s) if (z && /^sand/.test(x.s[z]) && k !== 'dw') delete x.s[z]; r.f.test = x; }); r.sxinf = 0; if (sxTimed(r.f.test)) r.sxgo = { t0: sxNow(), p0: 0 }; slSave(r); slBar(r); })));
  b.lastChild.classList.add('sxk'); const n0 = b.children.length, now = sxMats(f, 0)[id], list = Object.keys(SX_MN).filter((m) => (m === now || (m !== 'rust' && m !== 'grass')) && (!/^sand/.test(m) || t.q === 'dw')), pick = (name, v, opts, set) => { const l = slEl('label', 'sln'), s = slEl('select'); l.append(slEl('span', '', name), s); s.setAttribute('aria-label', name); for (const [k, n] of opts) { const o = slEl('option', '', n); o.value = k; s.appendChild(o); } s.value = v; s.onchange = () => set(s.value); s.onkeydown = (e) => e.stopPropagation(); return l; };
  const mats = pick(f.parts.length > 1 ? sgName(q) : 'วัสดุ', now, list.map((m) => [m, SX_MN[m]]), (m) => { T((x) => { const s = Object.assign({}, x.s); delete s[id]; if (/^sand/.test(m)) s[id] = m; else r.f.parts = r.f.parts.map((p) => (p.id === id ? smPut(p, m, '') : p)); if (Object.keys(s).length) x.s = s; else delete x.s; sxForget(x, id); })(); });
  const cmp = sxPaints(t.q) ? pick('เทียบกับ', t.cmp && t.cmp.id === id ? t.cmp.m : '', [['', 'ไม่เทียบ']].concat(list.filter((m) => m !== now).map((m) => [m, SX_MN[m]])), (m) => T((x) => { if (m) x.cmp = { id, m }; else delete x.cmp; })()) : null;
  const num = (name, get, set, unit, o) => slField(r, name, get, (v) => { const x = Object.assign({}, r.f.test); set(x, v); r.f.test = x; if (sxTimed(x)) r.sxgo = { t0: sxNow(), p0: 0 }; }, unit, o), fl = (name) => pick(name, sxFl(t), Object.keys(MT_FLU).map((k) => [k, MT_FLU[k][0]]), (v) => T((x) => { x.fl = v; delete x.sur; delete x.U; })()), again = slBtn(r.sxgo ? 'กำลังเล่น' : 'เล่น', null, () => { r.sxgo = { t0: sxNow(), p0: 0 }; sxKick(); slBar(r); });
  if (t.q === 'el') { row(mats, cmp, num('ความต่างศักย์', () => sxV(r.f.test), (x, v) => { x.V = v; delete x.un; }, 'V', { un: () => r.f.test.un })); row(slBtn('แตะเป็นจุด', !!t.spot, T((x) => { if (x.spot) delete x.spot; else x.spot = 1; })), slBtn('ความหนาแน่นกระแส', !!t.j, T((x) => { if (x.j) delete x.j; else x.j = 1; })), slBtn('ใช้เป็นตัวต้านทาน', null, () => sxResistor(r))); }
  if (t.q === 'ht') { row(mats, cmp, num('ด้านแรก', () => sxT1(r.f.test), (x, v) => { x.T1 = v; }, '°C', { neg: 1 }), num(t.air ? 'อากาศ' : 'อีกด้าน', () => sxT2(r.f.test), (x, v) => { x.T2 = v; }, '°C', { neg: 1 })); row(slBtn('ตามเวลา', !!t.run, () => { T((x) => { if (x.run) delete x.run; else x.run = 1; })(); if (r.f.test.run) { r.sxp = 0; r.sxgo = { t0: sxNow(), p0: 0 }; slBar(r); } }), slBtn('ที่เหลืออยู่ในอากาศ', !!t.air, T((x) => { if (x.air) delete x.air; else x.air = 1; })), slBtn('แตะเป็นจุด', !!t.spot, T((x) => { if (x.spot) delete x.spot; else x.spot = 1; })));
    if (t.run) { const l = slEl('label', 'sls'), s = slEl('input'), o = slEl('output'); s.type = 'range'; s.min = 0; s.max = 62; s.step = 1; s.setAttribute('aria-label', 'เวลา'); l.append(slEl('span', '', 'เวลา'), s, o); r.sxT = () => { const p = r.sxp == null ? 1 : r.sxp; s.value = Math.round(p * 62); o.textContent = sxTime(p * sxSpan(r.f)); }; r.sxT(); s.oninput = () => { r.sxgo = null; r.sxp = +s.value / 62; o.textContent = sxTime(r.sxp * sxSpan(r.f)); slWake(r); }; row(l, again, num('ดูนาน', () => sxSpan(r.f), (x, v) => { x.t = v; }, 'วินาที')); } }
  if (t.q === 'dw') { row(mats, cmp, fl('ของไหล'), num(mtFlu(sxFl(t)).gas ? 'ความดันต่าง' : 'ระดับต่างกัน', () => sxDp(r.f.test), (x, v) => { x.dp = v; }, mtFlu(sxFl(t)).gas ? 'kPa' : 'm')); }
  if (t.q === 'bu') row(mats, fl('ลอยใน'));
  if (t.q === 'ld') { const up = (sxLoad(f, 0) || {}).up; row(mats, cmp, num('วางน้ำหนัก', () => { const o = sxLoad(r.f, 0); return r.f.test.F || (o.F ? o.F / MT_g : 1); }, (x, v) => { x.F = v; }, 'kg')); if (!up) row(...[['two', 'รองรับสองปลาย'], ['arm', 'ยึดปลายเดียว']].map(([k, n]) => slBtn(n, (t.how || 'two').startsWith(k), T((x) => { x.how = k + (/all$/.test(x.how || '') ? 'all' : ''); }))), slBtn('กระจายทั้งท่อน', /all$/.test(t.how || ''), T((x) => { const h = x.how || 'two'; x.how = /all$/.test(h) ? h.slice(0, -3) : h + 'all'; }))); }
  if (t.q === 'fl') {
    const pipe = f.parts.length === 1 && mtWays(q, f.unit).some((w) => w.round), gas = mtFlu(sxFl(t)).gas; row(fl('ของไหล'), t.in ? num('ความดันต่าง', () => r.f.test.dp || 100, (x, v) => { x.dp = v; }, 'Pa') : null, mats);
    if (!t.in) row(slSlide(r, 'ความเร็ว', -3, gas ? 1.7 : 1, 0.05, () => Math.log10(sxU0(r.f.test)), (v) => { r.f.test = Object.assign({}, r.f.test, { U: +Math.pow(10, v).toPrecision(2) }); }, () => sxN(sxU0(r.f.test)) + SX_NB + 'm/s'));
    const L = [pipe ? slBtn('ไหลในท่อ', !!t.in, T((x) => { if (x.in) delete x.in; else x.in = 1; delete x.dp; })) : null, !t.in && !gas && sxLevel(f) != null ? slBtn('ลอยที่ผิวน้ำ', !!sxSur(f), T((x) => { x.sur = sxSur(r.f) ? 0 : 1; })) : null, t.in ? null : slBtn(r.sxstop ? 'เล่น' : 'หยุด', null, () => { r.sxstop = r.sxstop ? 0 : 1; if (r.sxstop && r.cv2) r.cv2.width = r.cv2.width; sxKick(); slBar(r); })].filter(Boolean); if (L.length) row(...L);
  }
  /* what came out, in words */
  const box = slEl('div', 'slt sxt'); /* right under what is chosen first; the finer choices come after it */ b.insertBefore(box, b.children[n0 + 1] || null); r.sxSay = () => { if (box.isConnected || !r.bar) sxTell(box, r, i); }; r.sync.push(() => sxTell(box, r, i)); sxTell(box, r, i);
  if (prop && !(t.q === 'fl' && !sxSur(f))) { const k = b.children.length; sxValue(r, b, q, row, prop); for (const e of [...b.children].slice(k)) b.insertBefore(e, box); /* right under the material */ }
  if (prop && r.sxinf) sxFacts(r, b, i, row, prop);
}
/* the lines of the result: the formula with its numbers, what it means, and once, small, what it is worth */
function sxTell(box, r, i) {
  const f = r.f, t = f.test; if (!t) return; const R = sxHave(f), add = (...L) => { const d = slEl('div'); L.filter((x) => x != null && x !== '').forEach((x, k) => { if (k) d.appendChild(document.createTextNode(' ')); d.appendChild(typeof x === 'string' ? slEl('span', '', x) : x); }); box.appendChild(d); return d; }, F = (o, v) => { const e = sxTex(o.f + '=' + (o.put || '')); e.append(slEl('span', '', (o.put ? SX_NB + '=' : '') + SX_NB + v)); return e; }, say = (s) => s.split(' '); box.textContent = '';
  const C = t.cmp ? [0, 1] : [0], tag = (c) => (t.cmp && sxPaints(t.q) ? slEl('b', '', SX_MN[sxMats(f, c)[t.cmp.id]] || '') : null); let est = true;
  if (sxGrids(t.q)) for (const c of C) {
    const cl = sxClosed(f, c), J = R && R.jobs[c]; if (cl.same) { add('เลือกให้สองเครื่องหมายอยู่คนละด้าน'); est = false; break; }
    if (cl.miss) { const m = sxMats(f, c)[cl.miss]; add(tag(c), ...say('ยังไม่มีค่า' + SX_PN[SX_PROP[t.q]][0] + 'ที่เชื่อถือได้ของ' + (SX_MN[m] || m)), 'ใส่ค่าที่รู้เองได้'); if (!c && cl.miss !== (f.parts[i] || f.parts[0]).id) { const d = add(), id = cl.miss; d.appendChild(slField(r, SX_PN[SX_PROP[t.q]][0], () => 0, (v) => { const x = Object.assign({}, r.f.test); x.own = Object.assign({}, x.own, { [id]: v }); r.f.test = x; }, SX_PN[SX_PROP[t.q]][1])); } est = false; continue; }
    if (J && J.why) { add(tag(c), ...say(MT_TH[J.why])); continue; }
    if (t.q === 'el' && t.un) { add(...say('ความต่างศักย์ที่เขียนไว้ยังไม่ได้อ่าน'), 'พิมพ์ค่าได้'); break; }
    if (t.q === 'el') { const v = cl.v != null ? cl.v : J && J.done && J.q ? 1 / Math.abs(J.q[0]) : null; if (cl.F) add(tag(c), F(cl.F[0], sxU(cl.v, 'Ω'))); else if (v != null) add(tag(c), 'คำนวณบนตารางได้', F({ f: 'R=\\dfrac{V}{I}', put: '\\dfrac{' + mtNum(sxV(t)) + '}{' + mtNum(sxV(t) / v) + '}' }, sxU(v, 'Ω'))); else { add('กำลังคำนวณ'); break; } if (v > 1e9) add('แทบไม่นำไฟฟ้า ถือว่าเป็นฉนวน'); else { add('กระแส', F({ f: 'I=\\dfrac{V}{R}' }, sxU(sxV(t) / v, 'A')), sxV(t) / v > 50 ? 'มากกว่าที่ถ่านไฟฉายจ่ายได้จริง' : ''); } }
    else if (t.q === 'ht') { if (cl.v != null) { add(tag(c), F(cl.F[0], sxU(cl.v, 'K/W'))); add('ความร้อนไหล', F({ f: 'Q=\\dfrac{\\Delta T}{R}' }, sxU(Math.abs(sxT1(t) - sxT2(t)) / cl.v, 'W')), cl.F[0].m2 ? 'ค่า' + SX_NB + 'R' + SX_NB + 'ของผนัง' + SX_NB + sxN(cl.F[0].m2) + SX_NB + 'm²·K/W' : ''); } else if (!R || (!J || !J.done)) { add('กำลังคำนวณ'); break; } else if (!R.span) add(tag(c), 'คำนวณบนตารางได้', 'ความร้อนไหล' + SX_NB + sxU(Math.abs(J.q[0]), 'W')); if (sxTimed(t) && R && R.g) for (const g of sxProbes(f, R)) if (g.c === c) { const v = g.J.done ? mtAt(R.g, g.J.u, g.w) : null; if (v === v && v != null) add('หลัง' + SX_NB + sxTime(R.span), slEl('b', '', g.n), t.pt ? 'ที่จุดที่แตะ' : t.air ? 'ที่ปลายไกล' : 'ตรงกลาง', Math.round(v * 10) / 10 + SX_NB + '°C'); } }
    else { if (cl.F) add(tag(c), F(cl.F[0], sxFlow(cl.Q))); else if (J && J.done && J.q) add(tag(c), 'คำนวณบนตารางได้', 'ซึมผ่าน' + SX_NB + sxFlow(J.q[0])); else { add('กำลังคำนวณ'); break; } const m = sxMats(f, c), K = f.parts.map((p) => mtProp(m[p.id], 'K')), F1 = mtFlu(sxFl(t)); if (K.some((k) => k != null && k * F1.rho * MT_g / F1.mu < 1e-9) && !F1.gas) add('แทบไม่ซึม'); else { const p = mtProp(m[f.parts[0].id], 'p'), Q = cl.Q != null ? cl.Q : J && J.q ? J.q[0] : 0; if (f.parts.length === 1 && p && Q) add('ถ้าเริ่มจากแห้ง', 'น้ำใช้เวลาเติมรูพรุนราว' + SX_NB + sxTime(p * sgVol(f.parts[0]) * Math.pow(MT_UNIT[f.unit] || 0.01, 3) / Q)); else add('คิดเมื่อเปียกชุ่มแล้ว'); } }
  }
  if (t.q === 'bu') { const o = sxBody(f, 0), F1 = mtFlu(sxFl(t)); if (o.mass == null) { const m = sxMats(f, 0)[o.miss[0]]; add(...say('ยังไม่มีค่าความหนาแน่นที่เชื่อถือได้ของ' + (SX_MN[m] || m)), 'ใส่ค่าที่รู้เองได้'); if (o.miss[0] !== (f.parts[i] || f.parts[0]).id) { const d = add(); d.appendChild(slField(r, 'ความหนาแน่น', () => 0, (v) => { const x = Object.assign({}, r.f.test); x.own = Object.assign({}, x.own, { [o.miss[0]]: v }); r.f.test = x; }, 'kg/m³')); } est = false; } else { add('ความหนาแน่น' + SX_NB + sxN(o.dens) + SX_NB + 'kg/m³', F1.th + SX_NB + sxN(F1.rho) + SX_NB + 'kg/m³', o.deep != null && o.dens > F1.rho ? 'เนื้อหนักกว่า แต่รูปทรงแทนที่น้ำได้มาก' : ''); if (o.deep != null) { add('แรงลอยตัว', F({ f: 'F_B=\\rho gV', put: '(' + mtNum(F1.rho) + ')(9.81)(' + mtNum(o.mass / F1.rho) + ')' }, sxU(o.mass * MT_g, 'N')), 'เท่ากับน้ำหนัก'); add('จมลึก' + SX_NB + sxLen(o.deep), o.float === 'tip' ? 'แต่ตั้งแบบนี้ไม่ทรงตัว จะพลิก' : 'และทรงตัวได้'); } else if (o.float === 'sink') add('แรงลอยตัว', F({ f: 'F_B=\\rho gV' }, sxU(F1.rho * MT_g * o.vol, 'N')), 'น้อยกว่าน้ำหนัก' + SX_NB + sxU(o.mass * MT_g, 'N')); } }
  if (t.q === 'ld') for (const c of C) { const o = sxLoad(f, c); if (o.no) { add(...say(f.parts.length > 1 ? 'ทดสอบได้ทีละแท่ง ชิ้นนี้มีหลายส่วน' : o.why === 'unknown' ? 'ยังไม่มีค่ามอดุลัสของยังที่เชื่อถือได้ของ' + (SX_MN[sxMats(f, c)[f.parts[0].id]] || '') : o.why === 'stub' ? 'คำนวณแบบพื้นฐานไม่ได้ ต้องยาวอย่างน้อยสิบเท่าของความหนา' : 'คำนวณแบบพื้นฐานไม่ได้ ใช้ได้กับแท่งตรงที่วางนอนหรือตั้งตรง')); est = false; break; }
    const g = o.f; add(tag(c), F(g[0], sxU(g[0].v, g[0].u))); if (g[1]) add(F(g[1], sxU(g[1].v, 'Pa'))); if (g[2] && o.sag != null) add(F(g[2], sxLen(g[2].v)), 'รวมน้ำหนักตัวเอง'); if (o.safe != null) add(o.safe < 1 ? 'เกินกำลังของวัสดุ' : 'รับได้', 'กำลังของวัสดุเป็น' + SX_NB + sxN(+o.safe.toPrecision(2)) + SX_NB + 'เท่าของที่ใช้'); if (o.say.includes('grain')) add('คิดว่าเสี้ยนไม้ไปตามความยาว'); }
  if (t.q === 'fl') { const F1 = mtFlu(sxFl(t)); if (t.in) { const o = sxPipe(f); if (o) { if (o.ok) { add(F(o, sxFlow(o.v))); add('เร็วเฉลี่ย' + SX_NB + sxN(o.speed) + SX_NB + 'm/s', 'ตรงกลางเร็วสองเท่า', 'Re' + SX_NB + '=' + SX_NB + sxN(+o.Re.toPrecision(2))); } else add(...say(MT_TH[o.why]), 'Re' + SX_NB + '=' + SX_NB + sxN(+o.Re.toPrecision(2))); } } else { const b = sxBasin(f, 64), D = R ? sxDrag(R) : null; add(F({ f: 'Re=\\dfrac{\\rho UL}{\\mu}', put: '\\dfrac{(' + mtNum(F1.rho) + ')(' + mtNum(sxU0(t)) + ')(' + mtNum(b.Re * F1.mu / F1.rho / sxU0(t)) + ')}{' + mtNum(F1.mu) + '}' }, sxN(+b.Re.toPrecision(2)))); if (!R || !R.L) add(R && R.off ? 'ส่วนของไหลปิดใช้ชั่วคราว' : 'กระแสกำลังเริ่มไหล'); else if (D) add('แรงต้าน' + SX_NB + '≈' + SX_NB + sxU(D.F, 'N'), 'ต่างจากค่าที่ตีพิมพ์ไม่เกินราว' + SX_NB + '10%'); else add('ดูการไหลเป็นภาพได้', 'แต่ยังไม่แสดงแรงเป็นตัวเลข'); if (R && R.gaps && R.gaps.length) add('ช่องนี้แคบกว่าที่ตารางเห็นได้', 'น้ำที่ลอดไปอาจน้อยกว่าจริง'); } }
  const p = SX_PROP[t.q], m = sxMats(f, 0)[(f.parts[i] || f.parts[0]).id]; if (est && !(t.q === 'fl' && !sxSur(f))) { const d = add(); d.className = 'sxa'; const e = slBtn('ค่าโดยประมาณ', !!r.sxinf, () => { r.sxinf = r.sxinf ? 0 : 1; slBar(r); }); d.append(e, slEl('span', '', 'ใช้เพื่อเรียนรู้และเปรียบเทียบ')); if (p && !mtFact(m, p) && !(t.own && t.own[(f.parts[i] || f.parts[0]).id])) e.disabled = true; } else if (est) { const d = add('ผลคำนวณโดยประมาณ', 'ใช้เพื่อเรียนรู้และเปรียบเทียบ'); d.className = 'sxa'; }
}
/* ---------- the value of the material: typed at any time, or looked for (solidfind.js) ---------- */
const SX_BIG = { E: [1e9, 'GPa'] }, sxFull = (v) => String(+(+v).toPrecision(4));
function sxForget(x, id) { for (const k of ['own', 'os', 'om', 'by']) if (x[k]) { x[k] = Object.assign({}, x[k]); delete x[k][id]; if (!Object.keys(x[k]).length) delete x[k]; } }
/* v is of this part, in units without prefixes; by: [page, day] when it was read somewhere. k: own, or os for the strength */
function sxTake(f, id, k, v, by) { const x = Object.assign({}, f.test), q = f.parts.find((p) => p.id === id); x[k] = Object.assign({}, x[k], { [id]: v }); x.om = Object.assign({}, x.om, { [id]: String((q && q.m) || '').split('/')[0] }); if (k === 'own') { x.by = Object.assign({}, x.by); delete x.by[id]; if (by) x.by[id] = by; if (!Object.keys(x.by).length) delete x.by; } f.test = x; }
const sxDay = () => { const d = new Date(), z = (n) => ('0' + n).slice(-2); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
const sxRange = (x, prop) => { const [k, u] = SX_BIG[prop] || [1, SX_PN[prop][1]]; return (x.lo !== x.hi ? sxN(+(x.lo / k).toPrecision(4)) + SX_NB + 'ถึง' + SX_NB : '') + sxN(+(x.hi / k).toPrecision(4)) + SX_NB + u; };
const SX_WHY = { net: 'ยังติดต่อ Wikipedia ไม่ได้ ใส่ค่าเองได้', name: 'ยังไม่พบหน้าของวัสดุนี้ ใส่ค่าเองได้', none: 'หน้าอ้างอิงไม่มีค่านี้ ใส่ค่าเองได้', prop: 'ใส่ค่าเองได้' };
function sxValue(r, b, q, row, prop) {
  const f = r.f, t = f.test, id = q.id, m = sxMats(f, 0)[id], x = mtFact(m, prop), own = t.own && t.own[id], [k, u] = SX_BIG[prop] || [1, SX_PN[prop][1]], big = { fmt: sxFull, wide: 1 }, key = id + ' ' + m + ' ' + prop, W = r.sxfd && r.sxfd.key === key ? r.sxfd : null;
  const s = t.q === 'ld' ? (mtMat(m) || {}).s : null, up = t.q === 'ld' && (sxLoad(f, 0) || {}).up, lim = s ? (up ? s.z || s.y : s.w === 'ductile' ? s.y || s.t : s.t) : null;
  row(slField(r, SX_PN[prop][0], () => (own || (x && x.v) || 0) / k, (v) => { sxTake(r.f, id, 'own', v * k); if (sfOdd(prop, v * k)) toast('ค่านี้อยู่นอกช่วงของวัสดุทั่วไป ตรวจหน่วยอีกครั้ง', 4000); }, u, big),
    t.q === 'ld' ? slField(r, 'กำลังวัสดุ', () => ((t.os && t.os[id]) || (lim && lim[0]) || 0) / 1e6, (v) => sxTake(r.f, id, 'os', v * 1e6), 'MPa', big) : null,
    sfOn() ? slBtn(W && W.st === 'wait' ? 'กำลังหา' : 'หาค่าให้', !!(W && W.st === 'wait'), () => sxLook(r, key, m, prop)) : null,
    own || (t.os && t.os[id]) ? slBtn('ใช้ค่าในตาราง', null, () => { slSet(r, () => { const y = Object.assign({}, r.f.test); sxForget(y, id); r.f.test = y; }); slSave(r); slBar(r); }) : null);
  if (own && t.by && t.by[id]) { const w = slEl('div', 'slt sxi'); slSay(w, [['ค่าจาก Wikipedia', 'หน้า' + SX_NB + t.by[id][0], t.by[id][1]]]); w.setAttribute('data-notr', '1'); b.appendChild(w); }
  if (!W || W.st === 'wait') return; if (!W.L.length) { const w = slEl('div', 'slt'); slSay(w, [(SX_WHY[W.why] || SX_WHY.none).split(' ')]); b.appendChild(w); if (W.url && !W.why) row(sxLink(W.url)); return; }
  for (const c of W.L) { const w = slEl('div', 'slt sxfd'), e = slEl('span', 'sxq', c.quote); slSay(w, [[sxRange(c, prop), 'จาก Wikipedia', 'หน้า' + SX_NB + c.page].concat(x && x.v && (c.v > 3 * x.v || c.v < x.v / 3) ? ['ต่างจากค่าในตารางมาก', 'อ่านหน้าอ้างอิงก่อนใช้'] : [])]); e.setAttribute('data-notr', '1'); e.lang = 'en'; w.appendChild(e); b.appendChild(w); row(slBtn('ใช้ค่านี้', null, () => { r.sxfd = null; slSet(r, () => sxTake(r.f, id, 'own', c.v, [c.page, sxDay()])); slSave(r); slBar(r); }), sxLink(c.url)); }
}
const sxLink = (url) => { const a = slEl('a', 'btn', 'เปิดหน้าอ้างอิง'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
function sxLook(r, key, m, prop) { if (r.sxfd && r.sxfd.key === key && r.sxfd.st === 'wait') return; const W = r.sxfd = { key, st: 'wait', L: [] }; slBar(r); sfFind(m, prop).then((x) => { if (r.sxfd !== W) return; Object.assign(W, x, { st: 'done' }); if (!r.bar || !r.open) return; slBar(r); const e = r.bar.querySelector('.sxfd'), g = r.bar; if (e) g.scrollTop += (e.getBoundingClientRect().top - g.getBoundingClientRect().top) * (g.offsetHeight / (g.getBoundingClientRect().height || 1)) - 64; /* what was found is seen at once, its question above it */ }); }
/* where a value comes from and how far it goes */
function sxFacts(r, b, i, row, prop) {
  const f = r.f, t = f.test, q = f.parts[i] || f.parts[0], m = sxMats(f, 0)[q.id], x = mtFact(m, prop), n = SX_PN[prop], own = t.own && t.own[q.id], w = slEl('div', 'slt sxi'), L = []; if (x) { L.push([n[0] + 'ของ' + (SX_MN[m] || m), (x.v != null ? sxN(x.v) : '') + SX_NB + n[1]]); if (x.lo != null && x.hi != null && x.lo !== x.hi) L.push(['ที่พบอยู่ในช่วง', sxN(x.lo) + SX_NB + 'ถึง' + SX_NB + sxN(x.hi)].concat(x.mid ? ['ใช้ค่ากลางของช่วง'] : [])); if (x.src) L.push(['ที่มา', x.src]); } if (own) L.push(['ตอนนี้ใช้ค่าที่ใส่เอง', sxN(own) + SX_NB + n[1]].concat(t.by && t.by[q.id] ? ['อ่านจาก Wikipedia', t.by[q.id][0], t.by[q.id][1]] : [])); slSay(w, L); b.appendChild(w);
}
/* what was found becomes a part of a circuit: the resistor in the circuit on this page, or a small new one beside the box */
function sxResistor(r) {
  const f = r.f, cl = sxClosed(f, 0), R = sxHave(f), J = R && R.jobs[0], v = cl.v != null ? cl.v : J && J.done && J.q && !J.why ? 1 / Math.abs(J.q[0]) : null; if (v == null) { toast('ยังไม่ได้ค่าความต้านทาน รอผลคำนวณสักครู่', 3000); return; } if (v < 1e-3) { toast('ความต้านทานน้อยกว่า' + SX_NB + '1' + SX_NB + 'mΩ ในวงจรนี่คือสายไฟเส้นหนึ่ง', 4000); return; } if (v > 1e9) { toast('ชิ้นนี้เป็นฉนวน ต่อในวงจรแล้วกระแสไม่ไหล', 4000); return; }
  need('circuit').then(() => { const it = findItem(r.id); if (!it || !S.page) return; const name = sxMat(sxMats(f, 0)[f.parts[0].id]).slice(0, 24), C = S.page.items.filter((x) => x.circ && !(x.by === 'teacher' && isStudentSide()) && x.circ.p && x.circ.p.some((p) => p.k === 'res')); const V = +v.toPrecision(3);
    if (C.length) { const x = C[C.length - 1]; const g = MODEV.circuit('((id, v, n) => { const it = findItem(id), C = ckClean(JSON.parse(JSON.stringify(it.circ))), p = C.p.find((q) => q.k === "res" && q.n === n) || C.p.find((q) => q.k === "res"); p.v = v; p.n = n; delete p.h; ckSave(id, C); })'); g(x.id, V, name); return; }
    const g = MODEV.circuit('((v, n, at) => ckNew(ckTree(["s", ckP("sw"), ckP("res", v, { n }), ckP("amm")], ckP("bat", 1.5), { vals: 1 }), at))'), w = 300, box = [it.x, it.y, it.x + (it.w || 400), it.y + (it.w || 400) * (it.ar || 0.86)], at = placeNear(box, w, 220, {}) || [clamp(box[0], 12, W - w - 12), Math.min(box[3] + 14, H - 230)]; g(V, name, [Math.round(at[0]), Math.round(at[1]), w]); slShut(r); /* it may lie under the strip */ }).catch(() => {});
}
const SX_CSS = '.solidbox .slr a.btn{display:inline-flex;align-items:center;min-height:calc(44px*var(--k));box-sizing:border-box;padding:0 calc(12px*var(--k));font:600 calc(15px*var(--k))/1.2 var(--ui);border:1px solid #CBD3DE;border-radius:calc(10px*var(--k));background:#FFFFFF;color:#14181F;text-decoration:none}.solidbox .slt .sxq{display:block;color:#4A5465;font-size:.93em;overflow-wrap:anywhere}.solidbox .slbar select{font:600 calc(15px*var(--k))/1.2 var(--ui);min-height:calc(44px*var(--k));max-width:calc(170px*var(--k));box-sizing:border-box;padding:0 calc(8px*var(--k));border:1px solid #CBD3DE;border-radius:calc(10px*var(--k));background:#FFFFFF;color:#14181F}.solidbox .sxt{display:flex;flex-direction:column;gap:calc(4px*var(--k))}.solidbox .sxf{white-space:nowrap}.solidbox .sxf i{font-family:"Times New Roman",serif;font-size:1.08em}.solidbox .slbar .sxk{gap:calc(4px*var(--k))}.solidbox .slbar .sxk button{padding:0 calc(7px*var(--k))}.solidbox .slt span.sxd{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;margin:0 .15em;font-size:.94em;line-height:1.25}.solidbox .slt .sxd>:first-child{border-bottom:1px solid currentColor;padding:0 .2em}.solidbox .slt .sxd>:last-child{padding:0 .2em}.solidbox .sxf sup,.solidbox .sxf sub{font-size:.72em;line-height:0}.solidbox .slbar .sxa{color:#4A5563;font-size:calc(13.5px*var(--k));display:flex;flex-wrap:wrap;align-items:center;gap:calc(4px*var(--k)) calc(8px*var(--k))}.solidbox .slbar .sxa button{min-height:calc(44px*var(--k));font-size:calc(13.5px*var(--k));padding:0 calc(10px*var(--k))}.solidbox .slbar .sxa button:disabled{opacity:.45}.solidbox .sxi{color:#4A5563;font-size:calc(14px*var(--k))}.solidbox .sxcv{position:absolute;left:0;top:0;width:100%;pointer-events:none}';

/* ---------- orders for a solid (task 9.3; the switch is that of the part, "solid") ----------
   One list of small commands changes a figure (it.solid), whoever gives them: words that are typed or said (slOps.read, on the device,
   no AI), an AI (slOps.schema, slOps.clean), the pen (slOps.marks, app/inkorder.js). slOps.run is pure: it gives the new data and the still picture, nothing is
   changed here. The geometry is app/solidgeo.js; this file also runs in Node (tests/t_solidops.js).

   A command is { do, id, ... }; id is one id, a list of them or "all". Lengths are in the unit of the figure.
     new    { make | k, l, w, h, r, r2, ri, n, a, t, style, c, m }        a new thing: a ready one (SO_MAKE) or one solid
     add    { k, rel, to, at, id, c, m, rot, sizes, p, hs, t }            rel: on under right left front back in
     add    { make, rel, to, sizes, c, m }     kind { id, k, n }  the same part as another solid
     del copy { id }          size { id, key, to | by | times }           key: h w l r d r2 ri a t n all
     move   { id, by: [x, y, z] }    place { id, to, rel }    floor { id }
     turn   { id, ax: x y z, by } or { id, rot: [x, y, z] }
     color  { id, c } or { id, shade }    mat { id, m, c }    clear { id, on }
     hole   { id, s: round square, d, l, w, deep, side, at: [u, v] or "corners" }    holes { id, to | by | times | off }
     hollow { id, t, open }    row { id, n, by: [x, y, z] }    ring { id, n, r }
     test { q: el ht dw bu ld fl, a, b: left right top bottom front back, V, T1, T2, dp, fl, U, F, how, run, air } or { off }   cmp { id, m } (off)   the tests of solidtest.js
     tell { what: best float R, p, m }   answers from the table of materials (matcore.js)
     unit { u }   view { v }   cut { dir, z, p, deg, off }   net { id, t, off }   marks { d, l }   tell { id, what }
   A name (id) such as leg1 or top says what a part is for: "ขา" means all legs (SO_ROLE) ---------- */
const SO_NB = '\u00A0', SO_KEYS = ['h', 'w', 'l', 'r', 'd', 'r2', 'ri', 'a', 't', 'n', 'all'], SO_REL = ['on', 'under', 'right', 'left', 'front', 'back', 'in'], SO_IN = { cm: 1, m: 100, mm: 0.1, 'นิ้ว': 2.54 };
/* colours as they are seen as paint, light enough for the lines and numbers on them */
const SO_COL = [['แดง', '#DC564E', 'red'], ['ส้ม', '#EE954A', 'orange'], ['เหลือง', '#F5D35B', 'yellow'], ['เขียวน้ำทะเล', '#5FC2B9', 'teal'], ['เขียว', '#6FBE7C', 'green'], ['ฟ้า', '#8CC3EE', 'sky|light blue'], ['น้ำเงิน', '#4C74C8', 'blue'], ['ม่วง', '#A586D8', 'purple|violet'], ['ชมพู', '#F09CB5', 'pink'], ['น้ำตาล', '#A8774F', 'brown'], ['เทา', '#B4BCC7', 'gr[ea]y'], ['ดำ', '#40454E', 'black'], ['ขาว', '#FFFFFF', 'white'], ['ครีม', '#F4EAD2', 'cream|beige'], ['ทอง', '#D8B24A', 'gold'], ['เงิน', '#C6CCD4', 'silver']];
/* materials and finishes: the ids are those of SMAT (app/solidmat.js); the colour is what is shown where that table is missing */
const SO_MAT = [['stainless', 'ส(?:แ)?ตนเลส|สเตนเลส|สแตนเลส', '#CDD3DA', 'stainless(?: steel)?'], ['alu', 'อะลูมิเนียม|อลูมิเนียม|อลูมิเนี่ยม', '#D5DADF', 'alumini?um'], ['rust', 'เหล็กขึ้นสนิม|สนิม', '#A85F3A', 'rust(?:y|ed)?'], ['iron', 'เหล็กหล่อ|เหล็กดำ', '#5B616A', '(?:cast |wrought )?iron'], ['steel', 'เหล็กกล้า|เหล็ก|โลหะ', '#9AA3AE', 'steel|metal'], ['copper', 'ทองแดง', '#C77B52', 'copper'], ['brass', 'ทองเหลือง', '#CFA84C', 'brass'], ['gold', 'ทองคำ', '#D9B13F', 'gold'],
  ['teak', 'ไม้สัก', '#B5803F', 'teak'], ['pine', 'ไม้สน', '#E5C48C', 'pine'], ['walnut', 'ไม้วอลนัต|ไม้วอลนัท|วอลนัท', '#75523A', 'walnut'], ['ply', 'ไม้อัด', '#DDBE8F', 'plywood'], ['bamboo', 'ไม้ไผ่|ไผ่', '#D6BC74', 'bamboo'], ['oak', 'ไม้โอ๊ก|ไม้โอ๊ค|ไม้โอค|ไม้', '#CDA46B', 'oak|wood(?:en)?'], ['concrete', 'ปูนเปลือย|คอนกรีต|ปูนซีเมนต์|ซีเมนต์', '#B3B5B4', 'concrete|cement'], ['plaster', 'ปูนปลาสเตอร์|ปูนปั้น|ปูนฉาบ|ปูน', '#EDE8DF', 'plaster'],
  ['brick', 'อิฐ', '#B9654A', 'brick'], ['marble', 'หินอ่อน', '#ECEBE8', 'marble'], ['stone', 'หินแกรนิต|หิน', '#A5A39C', 'stone|granite'], ['tile', 'กระเบื้อง|เซรามิก', '#E4EAEE', 'tiles?|ceramic'], ['acrylicp', 'แผ่นอะคริลิก|อะคริลิกใส', '#D3EAF3', 'acrylic sheet|perspex'], ['glass', 'กระจก|แก้วใส', '#CFE7EE', 'glass'], ['plastic', 'พลาสติก|พลาสติค', '#DDE3EA', 'plastic'], ['rubber', 'ยางพารา|ยาง', '#4A4C50', 'rubber'], ['leather', 'หนังแท้|หนัง', '#8A5A3B', 'leather'], ['cotton', 'ผ้าฝ้าย|ผ้า', '#EFE9DD', 'cotton|cloth|fabric'], ['paper', 'กระดาษแข็ง|กระดาษลัง|กระดาษ', '#EFE3CC', 'paper|cardboard'], ['clay', 'ดินเผา|ดินเหนียว|ดินปั้น', '#C98B66', 'clay|terracotta'], ['grass', 'หญ้า', '#7FB569', 'grass']];
const SO_FIN = [['satin', 'กึ่งเงา|กึ่งด้าน', 'satin'], ['matte', 'แบบด้าน|ผิวด้าน|ด้าน(?![บลขซหนอใ])', 'matt?e?'], ['gloss', 'ขึ้นเงา|เงาวับ|มันวาว|เคลือบเงา|ผิวมัน|เงา', 'gloss(?:y)?|shiny'], ['metallic', 'เมทัลลิก|เมทัลลิค', 'metallic'], ['watercolour', 'สีน้ำ(?!เงิน|ตาล|ทะเล)', 'waterc?olou?r'], ['pencil', 'สีไม้', 'colou?red pencil|pencil'], ['acrylic', 'สีอะคริลิก|สีอะคริลิค|สีอคริลิก|อะคริลิก|อะคริลิค', 'acrylic(?: paint)?'], ['stain', 'ย้อมสีไม้|สีย้อม|ย้อม', 'stain(?:ed)?'], ['spray', 'สีสเปรย์|สเปรย์|พ่น', 'spray(?:ed)?(?: paint)?']];
const SO_MID = new Set(SO_MAT.map((x) => x[0])), SO_FID = new Set(SO_FIN.map((x) => x[0]));
/* what a part is for, from its id: how people call it */
const SO_ROLE = { top: ['แผ่นหน้าโต๊ะ', 'หน้าโต๊ะ', 'แผ่นบน', 'ท็อป', 'top'], leg: ['ขาโต๊ะ', 'ขาเก้าอี้', 'ขาตั้ง', 'ขา', 'legs?'], seat: ['ที่นั่ง', 'เบาะ', 'seat'], back: ['พนักพิง', 'พนัก', 'backrest'], step: ['ขั้นบันได', 'ขั้น', 'steps?'], roof: ['หลังคา', 'roof'], wall: ['ตัวบ้าน', 'ผนังบ้าน', 'walls?'], door: ['ประตู', 'door'], win: ['หน้าต่าง', 'windows?'], shelf: ['ชั้นวาง', 'แผ่นชั้น', 'ชั้น', 'shel(?:f|ves)'], side: ['แผ่นข้าง', 'side panels?'], lid: ['ฝาปิด', 'ฝา', 'lid'], handle: ['หูจับ', 'ที่จับ', 'หูแก้ว', 'ด้าม', 'handle'], body: ['ตัวถัง', 'ลำตัว', 'body'], base: ['ฐานรอง', 'base'], trunk: ['ลำต้น', 'trunk'], leaf: ['พุ่มใบ', 'ใบไม้', 'leaves'] };
const soRole = (id) => { const m = /^([a-z]+)\d*$/.exec(id || ''); return m && SO_ROLE[m[1]] ? m[1] : ''; };

/* ---------- small helpers ---------- */
const soN = (v) => { const a = Math.abs(v), r = a >= 1000 ? +v.toPrecision(6) : a >= 0.1 || !a ? Math.round(v * 100) / 100 : +v.toPrecision(2); return String(r).replace('-', '−'); }, soQ = (v, u, p) => soN(v) + SO_NB + u + (p === 3 ? '³' : p === 2 ? '²' : '');
const soCopy = (x) => JSON.parse(JSON.stringify(x)), soBody = (q) => sgBody(q, 32), soBox = (L) => sgBounds(L.map(soBody)), soMidOf = (b) => [0, 1, 2].map((i) => (b[0][i] + b[1][i]) / 2);
const soMix = (h, to, k) => { const p = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), a = p(h), b = p(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('').toUpperCase(); };
/* degrees round x, then y, then z of a turning */
function soEuler(R) { const d = 180 / Math.PI, s = sgClamp(-R[2][0], -1, 1), z = (v) => { v = Math.round(v * d * 1e4) / 1e4; return v <= -180 ? v + 360 : v || 0; }; if (Math.abs(s) > 1 - 1e-9) return [z(s > 0 ? Math.atan2(R[0][1], R[0][2]) : Math.atan2(-R[0][1], -R[0][2])), s > 0 ? 90 : -90, 0]; return [z(Math.atan2(R[2][1], R[2][2])), z(Math.asin(s)), z(Math.atan2(R[1][0], R[0][0]))]; }
const soTimes = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
/* the name of a colour: the nearest one, by hue first */
function soHue(hex) { if (!hex) return 'ฟ้า'; const q = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), c = M - m, H = !c ? 0 : M === r ? ((g - b) / c + 6) % 6 : M === g ? (b - r) / c + 2 : (r - g) / c + 4; return [H * 60, M ? c / M : 0, M]; }, a = q(hex); let best = '', bd = 1e9; for (const [n, h] of SO_COL) { const b = q(h), dh = Math.min(Math.abs(a[0] - b[0]), 360 - Math.abs(a[0] - b[0])) / 60 * Math.min(1, 4 * Math.min(a[1], b[1])), d = dh * 1.5 + Math.abs(a[1] - b[1]) * 0.7 + Math.abs(a[2] - b[2]) * 0.8; if (d < bd) { bd = d; best = n; } } return best; }
const soFam = (q) => (q.k === 'cyl' || (q.k === 'tube') || (q.k === 'ext' && sgCircle(q.p)) ? 'cyl' : q.k === 'cone' ? 'cone' : q.k === 'sph' ? 'sph' : q.k === 'pyr' ? 'pyr' : q.k === 'prism' ? 'prism' : q.k === 'box' || (q.k === 'ext' && Array.isArray(q.p) && q.p.length === 4) || q.k === 'msh' ? 'box' : q.k === 'rev' ? (/กรวย/.test(sgName(q)) ? 'cone' : /กลม/.test(sgName(q)) ? 'sph' : 'cyl') : 'ext');

/* ---------- which size a word means ----------
   by the way it runs in the world, so a box that lies on its side, or was drilled from the front, is still as tall as it looks.
   -> [the size of the part, how often it goes into what was said] */
function soKey(q, key) {
  const S = SGK[q.k].s(q).map((x) => x[0]), has = (k) => S.includes(k); if (key === 'n') return has('n') ? ['n', 1] : null;
  if (q.k === 'sph') return key === 'r' ? ['r', 1] : ['r', 0.5];
  if (key === 'r') return has('r') ? ['r', 1] : null; if (key === 'd') return has('r') ? ['r', 0.5] : null; if (key === 'r2') return q.k === 'cone' ? ['r2', 1] : q.k === 'tube' ? ['ri', 1] : null; if (key === 'ri') return q.k === 'tube' ? ['ri', 1] : null; if (key === 'a') return has('a') ? ['a', 1] : null;
  if (has('r')) { const up = Math.abs(sgRot(q.rot)[2][2]) > 0.7; if (key === 't') return null; return key === 'l' ? ['h', 1] : key === 'h' ? (up ? ['h', 1] : ['r', 0.5]) : ['r', 0.5]; }
  if (has('a')) return key === 'h' ? ['h', 1] : ['a', 1];
  const A = { box: [['w', 0], ['l', 1], ['h', 2]], msh: [['w', 0], ['l', 1], ['h', 2]], ext: [['by', 0], ['bx', 1], ['h', 2]], prism: [['px', 0], ['py', 1], ['h', 2]], swp: [['sw', 0], ['pl', 1]] }[q.k]; if (!A) return has(key) ? [key, 1] : null;
  if (key === 't') { const s = A.slice().sort((a, b) => sgGet(q, a[0]) - sgGet(q, b[0]))[0]; return [s[0], 1]; }
  const R = sgRot(q.rot), w = { w: 0, l: 1, h: 2 }[key], s = A.slice().sort((a, b) => Math.abs(R[w][b[1]]) - Math.abs(R[w][a[1]]))[0]; return Math.abs(R[w][s[1]]) > 0.5 ? [s[0], 1] : [key === 'h' ? 'h' : A[w][0], 1];
}
/* all sizes of a part k times as large */
function soScale(q, k) {
  const o = soCopy(q), pt = (L) => (Array.isArray(L) ? L.map((p) => [p[0] * k, p[1] * k].concat(p[2] ? 1 : [])) : { c: [L.c[0] * k, L.c[1] * k], a: L.a * k, b: L.b * k, t: L.t || 0 }); for (const s of ['l', 'w', 'h', 'r', 'r2', 'ri', 't']) if (typeof o[s] === 'number') o[s] *= k; if (o.a && o.k !== 'rev') o.a *= k; if (o.p) o.p = pt(o.p); if (o.hs) o.hs = o.hs.map(pt); if (Array.isArray(o.w)) o.w = pt(o.w); if (o.v) o.v = o.v.map((x) => x * k); return o;
}
/* a part changed where it stands: its foot stays, what stands on it goes along */
function soSwap(parts, i, q) {
  const A = soBody(parts[i]), N = soBody(q); q = Object.assign({}, q, { at: [q.at[0], q.at[1], q.at[2] + A.bb[0][2] - N.bb[0][2]] }); const up = N.bb[1][2] - N.bb[0][2] - (A.bb[1][2] - A.bb[0][2]), out = parts.slice(); out[i] = q; if (Math.abs(up) > 1e-9) for (const j of soAbove(parts, i)) out[j] = Object.assign({}, parts[j], { at: [parts[j].at[0], parts[j].at[1], parts[j].at[2] + up] }); return out;
}
/* what stands on part i, and on that */
function soAbove(parts, i, not) { const L = parts.map(soBody), seen = new Set([i].concat(not || [])), out = [], go = (j) => L.forEach((B, k) => { if (seen.has(k)) return; const J = L[j], p = B.at; if (Math.abs(B.bb[0][2] - J.bb[1][2]) < 2e-3 * (J.rad + B.rad) && p[0] >= J.bb[0][0] - 1e-6 && p[0] <= J.bb[1][0] + 1e-6 && p[1] >= J.bb[0][1] - 1e-6 && p[1] <= J.bb[1][1] + 1e-6) { seen.add(k); out.push(k); go(k); } }); go(i); return out; }
/* the whole thing longer along one way: what reaches from one end to the other is stretched, what is thin keeps its size and its
   distance to the nearer end (the legs of a table get longer, its top does not get thicker). null: some part cannot */
function soStretch(parts, ax, T2) {
  const B = parts.map(soBody), b = sgBounds(B), lo = b[0][ax], T = b[1][ax] - lo, d = T2 - T, out = []; if (!(T > 0)) return null;
  const far = (i) => { const x0 = B[i].bb[0][ax] - lo, x1 = B[i].bb[1][ax] - lo; return x0 < 0.45 * T && x1 > 0.55 * T && x1 - x0 > 0.3 * T; }, own = (q) => { const R = sgRot(q.rot), j = [0, 1, 2].find((k) => Math.abs(R[ax][k]) > 0.9999), K = { box: ['w', 'l', 'h'], ext: ['by', 'bx', 'h'], msh: ['w', 'l', 'h'], cyl: [0, 0, 'h'], tube: [0, 0, 'h'], cone: [0, 0, 'h'], pyr: [0, 0, 'h'], prism: [0, 0, 'h'], rev: [0, 0, 'h'] }[q.k]; return (K && j != null && K[j]) || ''; };
  /* nothing reaches across: all of it in proportion, so what stands on another still does */
  if (!parts.some((q, i) => far(i))) return parts.every(own) ? parts.map((q, i) => { const at = q.at.slice(); at[ax] = lo + (at[ax] - lo) * T2 / T; return Object.assign({}, sgSet(q, own(q), sgGet(q, own(q)) * T2 / T), { at }); }) : null;
  for (let i = 0; i < parts.length; i++) {
    const q = parts[i], x0 = B[i].bb[0][ax] - lo, x1 = B[i].bb[1][ax] - lo, c = (x0 + x1) / 2, at = q.at.slice(); let o = q; 
    if (far(i)) { const len = x1 - x0 + d, k = own(q); if (!k || !(len > 0.02 * T2)) return null; o = sgSet(q, k, len); at[ax] = lo + x0 + len / 2; }
    else at[ax] += c < 0.35 * T ? 0 : c > 0.65 * T ? d : d * c / T; out.push(Object.assign({}, o, { at })); }
  return out;
}

/* ---------- holes ---------- */
/* the straight outline all t further in; null when there is nothing left */
function soInset(P, t) { if (sgArea2(P) < 0) P = P.slice().reverse(); const n = P.length, L = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; return [a[0] + m[0] * t, a[1] + m[1] * t, b[0] - a[0], b[1] - a[1]]; }), O = []; for (let i = 0; i < n; i++) { const a = L[(i + n - 1) % n], b = L[i], D = a[2] * b[3] - a[3] * b[2]; if (Math.abs(D) < 1e-9) return null; const k = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / D; O.push([a[0] + a[2] * k, a[1] + a[3] * k]); } if (!(sgArea2(O) > 1e-6) || sgSelf(O) || O.some((p) => !sgIn2(P, p[0], p[1]))) return null; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], c = O[i], e = O[(i + 1) % n]; if ((b[0] - a[0]) * (e[0] - c[0]) + (b[1] - a[1]) * (e[1] - c[1]) <= 0) return null; } return O; }
/* the part as an outline pulled up, seen from the side that is drilled: { p, hs, h, R, at } in the world, or null. side: 0 1 2 the own axis it runs along */
function soPull(q, ax) {
  const R = sgRot(q.rot); if (q.k === 'box') { const x = q.w / 2, y = q.l / 2, z = q.h / 2, A = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]][ax], s = [[y, z, q.w], [z, x, q.l], [x, y, q.h]][ax]; return { p: [[-s[0], -s[1]], [s[0], -s[1]], [s[0], s[1]], [-s[0], s[1]]], hs: [], h: s[2], R: soTimes(R, A), at: q.at }; }
  if (ax !== 2) return null; if (q.k === 'cyl' || q.k === 'tube') return { p: { c: [0, 0], a: q.r, b: q.r, t: 0 }, hs: q.k === 'tube' ? [{ c: [0, 0], a: q.ri, b: q.ri, t: 0 }] : [], h: q.h, R, at: q.at };
  if (q.k === 'ext') return { p: q.p, hs: q.hs || [], h: q.h, R, at: q.at }; if (q.k === 'prism') return { p: sgOutline(q), hs: [], h: q.h, R, at: q.at }; return null;
}
/* side as it is seen in the world -> the own axis of the part and whether it is the far end */
function soSide(q, side) { const v = { top: [0, 0, 1], bottom: [0, 0, -1], front: [1, 0, 0], back: [-1, 0, 0], right: [0, 1, 0], left: [0, -1, 0] }[side] || [0, 0, 1], l = sgBack(sgRot(q.rot), v), i = [0, 1, 2].sort((a, b) => Math.abs(l[b]) - Math.abs(l[a]))[0]; return Math.abs(l[i]) > 0.94 ? [i, l[i] > 0 ? 1 : -1] : null; }
/* outline and holes pulled up, with pockets sunk from one end, as one closed mesh */
function soPocket(E, pk, deep, up) {
  const V = [], F = [], N = 96, z0 = -E.h / 2, z1 = E.h / 2, id = { n: 1 }, put = (P, z) => P.map((p) => { V.push(p[0], p[1], z); return V.length / 3 - 1; }), lp = (L, inn) => { let P = sgLoop(L, N); if (inn) { P = P.slice().reverse(); const c = P.findIndex((p) => !p[2]); if (c > 0) P = P.slice(c).concat(P.slice(0, c)); } return P; };
  const wall = (P, A, B) => { const g = sgRuns(P, true, id), n = P.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([g[i], [A[i], A[j], B[j], B[i]]]); } }, bot = [], top = []; [E.p].concat(E.hs).forEach((L, k) => { const P = lp(L, k), A = put(P, z0), B = put(P, z1); wall(P, A, B); bot.push(A.slice().reverse()); top.push(B); });
  for (const L of pk) { if (up > 0) { const P = lp(L, 1), B = put(P, z1), A = put(P, z1 - deep); wall(P, A, B); top.push(B); F.push([0, A.slice().reverse()]); } else { const P = lp(L, 1), A = put(P, z0), B = put(P, z0 + deep); wall(P, A, B); bot.push(A.slice().reverse()); F.push([0, B]); } } F.push([0].concat(bot), [0].concat(top)); return { k: 'msh', v: V, f: F };
}
/* a part from an outline that has moved off its middle: put back where it was */
function soExt(q, E, part) { let c = [0, 0]; if (part.k === 'ext') { const b = sgLoopB(part.p); c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; } else if (part.k === 'msh') { const b = [0, 1].map((i) => { let a = 1e9, z = -1e9; for (let j = i; j < part.v.length; j += 3) { a = Math.min(a, part.v[j]); z = Math.max(z, part.v[j]); } return (a + z) / 2; }); c = b; } const o = Object.assign({}, part, { id: q.id, c: q.c, at: sgAdd(E.at, sgTurn(E.R, [c[0], c[1], 0])), rot: soEuler(E.R) }); if (q.op) o.op = q.op; if (q.m) o.m = q.m; return sgPart(o, 0); }
/* -> { q } or { why } */
function soHole(q, o) {
  const s = soSide(q, o.side || 'top'); if (!s) return { why: 'ชิ้นนี้เอียงอยู่ เจาะตรงด้านนั้นไม่ได้' }; const E = soPull(q, s[0]); if (!E) return { why: q.k === 'cyl' || q.k === 'tube' || q.k === 'ext' || q.k === 'prism' ? 'ชิ้นนี้เจาะได้จากด้านบนลงล่าง ด้านข้างยังเจาะไม่ได้' : 'เจาะรูได้ในกล่อง ทรงกระบอก และปริซึม ชิ้นนี้ยังเจาะไม่ได้' };
  if (o.at === 'corners' && sgCircle(E.p)) return { why: 'ชิ้นนี้กลม ไม่มีมุมให้เจาะ' };
  const b = sgLoopB(E.p), W = b[2] - b[0], H = b[3] - b[1], mid = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], small = Math.min(W, H), sq = o.s === 'square', d = o.d || (o.l || o.w ? 0 : small * (o.at === 'corners' ? 0.12 : 0.3)), a = (sq ? o.l || d || o.w : d || o.l || o.w) / 2, c = (sq ? o.w || d || o.l : d || o.l || o.w) / 2;
  /* u to the right and v up (or away) as one looks at that side */
  const want = { top: [[0, 1, 0], [-1, 0, 0]], bottom: [[0, 1, 0], [1, 0, 0]], front: [[0, 1, 0], [0, 0, 1]], back: [[0, -1, 0], [0, 0, 1]], right: [[-1, 0, 0], [0, 0, 1]], left: [[1, 0, 0], [0, 0, 1]] }[o.side || 'top'].map((v) => sgBack(E.R, v)), to = (u, v) => [0, 1].map((i) => mid[i] + want[0][i] * u + want[1][i] * v), flip = Math.abs(want[0][0]) < 0.5, ha = flip ? c : a, hc = flip ? a : c;
  const spots = o.at === 'corners' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [mid[0] + x * Math.max(0, W / 2 - ha - small * 0.1), mid[1] + y * Math.max(0, H / 2 - hc - small * 0.1)]) : [to(...(Array.isArray(o.at) ? o.at : [0, 0]))], made = spots.map((p) => (sq ? [[p[0] - ha, p[1] - hc], [p[0] + ha, p[1] - hc], [p[0] + ha, p[1] + hc], [p[0] - ha, p[1] + hc]] : { c: p, a, b: a, t: 0 }));
  if (o.deep && o.deep < E.h * 0.999) {
    const ok = {}; if (!sgOutline2({ p: E.p, hs: E.hs.concat(made) }, ok) || (ok.hs || []).length < E.hs.length + made.length) return { why: 'รูใหญ่กว่าเนื้อที่เหลืออยู่ หรือทับรูเดิม' };
    if (!sq && q.k === 'cyl' && made.length === 1 && Math.hypot(...made[0].c) < 1e-9 && s[1] > 0) { const h = q.h / 2, z = h - o.deep, p = sgPart(Object.assign(soCopy(q), { k: 'rev', a: 360, p: [[0, -h], [q.r, -h], [q.r, h], [a, h], [a, z], [0, z]] }), 0); if (p) return { q: p }; }
    const m = soExt(q, E, soPocket(E, made, o.deep, s[1])); return m ? { q: m } : { why: 'หลุมแบบนี้ยังทำไม่ได้' };
  }
  if (!sq && q.k === 'cyl' && made.length === 1 && Math.hypot(...made[0].c) < 1e-9) return a < q.r * 0.98 ? { q: sgPart(Object.assign({}, q, { k: 'tube', ri: a }), 0) } : { why: 'รูใหญ่กว่าเนื้อที่มี' };
  if (E.hs.length + made.length > SG_HOLE) return { why: 'เจาะได้ไม่เกิน' + SO_NB + SG_HOLE + SO_NB + 'รูต่อชิ้น' }; const p = soExt(q, E, { k: 'ext', p: E.p, hs: E.hs.concat(made), h: E.h }); return p && (p.hs || []).length === E.hs.length + made.length ? { q: p } : { why: 'รูใหญ่กว่าเนื้อที่เหลืออยู่ หรือทับรูเดิม' };
}
function soHollow(q, o) {
  const s = q.k === 'box' ? Math.min(q.l, q.w, q.h) : q.k === 'ext' ? Math.min(q.bx, q.by, q.h) : q.r ? Math.min(2 * q.r, q.h || 2 * q.r) : Math.min(sgSpan(sgOutline(q), 0), sgSpan(sgOutline(q), 1), q.h), t = o.t || Math.max(0.01, +(s * 0.08).toPrecision(1)), thick = { why: 'ผนังหนาเกินไป ไม่เหลือที่ว่างข้างใน' }, up = soSide(q, 'top');
  if (q.k === 'tube') return t < q.r * 0.98 ? { q: sgPart(Object.assign({}, q, { ri: q.r - t }), 0) } : thick; if (o.open === 'both') { if (q.k === 'cyl') return t < q.r * 0.98 ? { q: sgPart(Object.assign({}, q, { k: 'tube', ri: q.r - t }), 0) } : thick; const E = soPull(q, 2), P = E && Array.isArray(E.p) && !E.p.some((p) => p[2]) && !E.hs.length ? soInset(E.p, t) : null; if (!P) return E && Array.isArray(E.p) ? thick : { why: 'ชิ้นนี้ทำให้กลวงทะลุไม่ได้' }; return { q: soExt(q, E, { k: 'ext', p: E.p, hs: [P], h: E.h }) }; }
  if (q.k === 'cyl' || (q.k === 'cone' && q.r2)) { const h = q.h / 2, r2 = q.k === 'cone' ? q.r2 : q.r, k = Math.hypot(q.h, q.r - r2) / q.h, x = (z) => q.r + (r2 - q.r) * (z + h) / q.h - t * k; if (t >= q.h * 0.9 || x(h) < 0.02 * q.r || x(-h + t) < 0.02 * q.r) return thick; const p = sgPart(Object.assign(soCopy(q), { k: 'rev', a: 360, p: [[0, -h], [q.r, -h], [r2, h], [x(h), h], [x(-h + t), -h + t], [0, -h + t]] }), 0); return p ? { q: p } : thick; }
  if (q.k === 'rev') { const p = sgPart(Object.assign(soCopy(q), { t }), 0); return p && p.t && Math.abs(p.t - t) < 1e-3 * t ? { q: p } : { why: q.a < 359.9 ? 'ชิ้นนี้ทำให้กลวงไม่ได้' : 'ผนังหนาเท่านี้ทำกับรูปนี้ไม่ได้ ลองบางกว่านี้' }; }
  const E = up && soPull(q, up[0]); if (!E || !Array.isArray(E.p) || E.p.some((p) => p[2]) || E.hs.length) return { why: 'ทำให้กลวงได้ในกล่อง ทรงกระบอก ปริซึม และทรงจากการหมุน' }; const P = soInset(E.p, t); if (!P || t >= E.h * 0.9) return thick; const m = soExt(q, E, soPocket(E, [P], E.h - t, up[1])); return m ? { q: m } : thick;
}

/* ---------- ready things, stood on the floor; lengths in centimetres unless the unit says otherwise ---------- */
const SO_WOOD = '#E2BE8C', SO_WOOD2 = '#C99B66', SO_MAKE = {
  table: { th: 'โต๊ะ', w: 'โต๊ะกลม|โต๊ะ', en: '(?:round )?table|desk', d: { l: 120, w: 60, h: 75 }, f(o) { const t = o.t || o.h * 0.05, g = Math.max(Math.min(o.l, o.w) * 0.07, o.h * 0.03), n = o.style.has('round') ? 1 : 0, z = o.h - t, L = n ? [{ id: 'top', k: 'cyl', r: o.l / 2, h: t, at: [0, 0, z + t / 2], c: SO_WOOD, m: 'oak' }] : [{ id: 'top', k: 'box', l: o.l, w: o.w, h: t, at: [0, 0, z + t / 2], c: SO_WOOD, m: 'oak' }], x = (n ? o.l * 0.29 : o.w / 2 - g), y = (n ? o.l * 0.29 : o.l / 2 - g); [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([a, b], i) => L.push({ id: 'leg' + (i + 1), k: 'box', l: g, w: g, h: z, at: [a * x, b * y, z / 2], c: SO_WOOD2, m: 'oak' })); return L; } },
  chair: { th: 'เก้าอี้', w: 'เก้าอี้', en: 'chair', d: { l: 42, w: 42, h: 85 }, f(o) { const s = o.h * 0.53, t = o.h * 0.045, g = Math.min(o.l, o.w) * 0.1, L = [{ id: 'seat', k: 'box', l: o.l, w: o.w, h: t, at: [0, 0, s - t / 2], c: SO_WOOD, m: 'oak' }, { id: 'back', k: 'box', l: o.l, w: t, h: o.h - s, at: [-o.w / 2 + t / 2, 0, (o.h + s) / 2], c: SO_WOOD, m: 'oak' }]; [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([a, b], i) => L.push({ id: 'leg' + (i + 1), k: 'box', l: g, w: g, h: s - t, at: [a * (o.w - g) / 2, b * (o.l - g) / 2, (s - t) / 2], c: SO_WOOD2, m: 'oak' })); return L; } },
  stool: { th: 'ม้านั่งกลม', w: 'เก้าอี้กลม|สตูล', en: 'stool', d: { l: 32, h: 45 }, f(o) { const t = o.h * 0.08, r = o.l * 0.055, z = o.h - t, L = [{ id: 'seat', k: 'cyl', r: o.l / 2, h: t, at: [0, 0, z + t / 2], c: SO_WOOD, m: 'oak' }]; for (let i = 0; i < 3; i++) { const a = SG_TAU * i / 3; L.push({ id: 'leg' + (i + 1), k: 'cyl', r, h: z, at: [o.l * 0.36 * Math.cos(a), o.l * 0.36 * Math.sin(a), z / 2], c: SO_WOOD2, m: 'oak' }); } return L; } },
  bench: { th: 'ม้านั่ง', w: 'ม้านั่งยาว(?!<)|ม้านั่ง', en: 'bench', d: { l: 120, w: 35, h: 45 }, f(o) { const t = o.h * 0.1, g = o.l * 0.05, z = o.h - t; return [{ id: 'seat', k: 'box', l: o.l, w: o.w, h: t, at: [0, 0, z + t / 2], c: SO_WOOD, m: 'oak' }].concat([-1, 1].map((s, i) => ({ id: 'leg' + (i + 1), k: 'box', l: g, w: o.w * 0.9, h: z, at: [0, s * o.l * 0.38, z / 2], c: SO_WOOD2, m: 'oak' }))); } },
  shelf: { th: 'ชั้นวางของ', w: 'ชั้นวางหนังสือ|ชั้นหนังสือ|ชั้นวางของ|ตู้หนังสือ|ชั้นวาง', en: '(?:book)?shel(?:f|ves)|bookcase', d: { l: 80, w: 30, h: 120, n: 4 }, f(o) { const t = Math.min(o.l, o.h) * 0.03, n = Math.max(2, Math.min(12, o.n + 1)), L = [-1, 1].map((s, i) => ({ id: 'side' + (i + 1), k: 'box', l: t, w: o.w, h: o.h, at: [0, s * (o.l - t) / 2, o.h / 2], c: SO_WOOD2, m: 'oak' })); for (let i = 0; i < n; i++) L.push({ id: 'shelf' + (i + 1), k: 'box', l: o.l - 2 * t, w: o.w, h: t, at: [0, 0, t / 2 + (o.h - t) * i / (n - 1)], c: SO_WOOD, m: 'oak' }); return L; } },
  stairs: { th: 'บันได', w: 'บันได', en: 'stairs?|staircase|steps', d: { l: 100, w: 150, h: 90, n: 5 }, f(o) { const n = Math.max(2, Math.min(20, o.n)), L = []; for (let i = 0; i < n; i++) { const h = o.h * (i + 1) / n, w = o.w / n; L.push({ id: 'step' + (i + 1), k: 'box', l: o.l, w, h, at: [o.w / 2 - w * (i + 0.5), 0, h / 2], c: i % 2 ? '#D5DBE2' : '#E4E8ED', m: 'concrete' }); } return L; } },
  house: { th: 'บ้าน', w: 'บ้าน', en: 'house', d: { l: 8, w: 6, h: 6 }, u: 'm', f(o) { const H = o.h * 0.58, e = Math.min(o.l, o.w) * 0.05, r = o.h - H, a = o.w / 2 + e; return [{ id: 'wall', k: 'box', l: o.l, w: o.w, h: H, at: [0, 0, H / 2], c: '#F4EAD2', m: 'plaster' }, { id: 'roof', k: 'prism', p: [[-r / 2, -a], [r / 2, 0], [-r / 2, a]], h: o.l + 2 * e, rot: [0, -90, -90], at: [0, 0, H + r / 2], c: '#D27A5E', m: 'tile/matte' }, { id: 'door', k: 'box', l: o.l * 0.13, w: e, h: H * 0.62, at: [o.w / 2 + e / 2, 0, H * 0.31], c: '#A8774F', m: 'teak' }].concat([-1, 1].map((s, i) => ({ id: 'win' + (i + 1), k: 'box', l: o.l * 0.16, w: e, h: H * 0.3, at: [o.w / 2 + e / 2, s * o.l * 0.29, H * 0.55], c: '#B7DDF2', m: 'plain/gloss' }))); } },
  vase: { th: 'แจกัน', w: 'แจกันดอกไม้|แจกัน', en: 'vase', d: { l: 16, h: 24, t: 0.6 }, f(o) { const S = o.style, tall = S.has('tall') ? 1.45 : S.has('low') ? 0.62 : 1, fat = S.has('fat') ? 1.3 : S.has('slim') ? 0.74 : 1, R = o.l / 2 * (o.own.l || o.own.r ? 1 : fat), h = o.h * (o.own.h ? 1 : tall), m = S.has('narrow') ? 0.3 : S.has('flared') ? 0.98 : 0.56, k = S.has('longneck') || S.has('narrow') ? 0.24 : 0.42, P = [[0, 0], [R * 0.55, 0], [R * 0.9, h * 0.2, 1], [R, h * 0.4, 1], [R * 0.72, h * (S.has('longneck') ? 0.56 : 0.66), 1], [R * k, h * (S.has('longneck') ? 0.76 : 0.84), 1], [R * m, h], [0, h]]; return [{ id: 'body', k: 'rev', a: 360, p: P, t: Math.min(o.t, R * k * 0.5), at: [0, 0, h / 2], c: '#9CC7DC', m: 'plain/gloss' }]; } },
  pot: { th: 'กระถาง', w: 'กระถางต้นไม้|กระถาง', en: '(?:flower ?|plant ?)?pot', d: { l: 24, h: 22, t: 1 }, f(o) { const R = o.l / 2, h = o.h, t = Math.min(o.t, R * 0.4), b = R * 0.68; return [{ id: 'body', k: 'rev', a: 360, p: [[0, 0], [b, 0], [R * 0.9, h * 0.8], [R, h * 0.8], [R, h], [R - t, h], [b - t * 0.6, t], [0, t]], at: [0, 0, h / 2], c: '#D08F68', m: 'clay' }]; } },
  cup: { th: 'แก้วน้ำ', w: 'แก้วกาแฟ|แก้วน้ำ|ถ้วยกาแฟ|แก้วมัค|แก้ว|ถ้วย', en: 'mug|cup', d: { l: 8, h: 9.5, t: 0.35 }, f(o) { const R = o.l / 2, h = o.h, t = Math.min(o.t, R * 0.4), H = 0.3 * h, g = R * 0.11, x = R - t * 0.5; return [{ id: 'body', k: 'rev', a: 360, p: [[0, 0], [R, 0], [R, h], [R - t, h], [R - t, t], [0, t]], at: [0, 0, h / 2], c: '#8CC3EE', m: 'plain/gloss' }, { id: 'handle', k: 'swp', p: { c: [0, 0], a: g, b: g, t: 0 }, w: [[-H, 0], [-H * 0.86, R * 0.42, 1], [0, R * 0.66, 1], [H * 0.86, R * 0.42, 1], [H, 0]], rot: [0, 90, 0], at: [0, x + R * 0.33, h * 0.52], c: '#8CC3EE', m: 'plain/gloss' }]; } },
  bowl: { th: 'ชาม', w: 'ชาม', en: 'bowl', d: { l: 18, h: 8, t: 0.5 }, f(o) { const R = o.l / 2, h = o.h; return [{ id: 'body', k: 'rev', a: 360, p: [[0, 0], [R * 0.42, 0], [R * 0.78, h * 0.35, 1], [R, h], [0, h]], t: o.t, at: [0, 0, h / 2], c: '#F4EAD2', m: 'plain/gloss' }]; } },
  bottle: { th: 'ขวด', w: 'ขวดน้ำ|ขวด', en: 'bottle', d: { l: 7, h: 24, t: 0.25 }, f(o) { const R = o.l / 2, h = o.h; return [{ id: 'body', k: 'rev', a: 360, p: [[0, 0], [R, 0], [R, h * 0.62, 1], [R * 0.72, h * 0.75, 1], [R * 0.38, h * 0.84, 1], [R * 0.36, h], [0, h]], t: Math.min(o.t, R * 0.2), at: [0, 0, h / 2], c: '#A9DCC3', m: 'glass' }]; } },
  tray: { th: 'กล่องเปิดฝา', w: 'กล่องเปิดฝา|กล่องไม่มีฝา|กล่องใส่ของ|กล่องกลวง|ถาด|ลังไม้|ลังใส่ของ', en: 'open box|tray|crate', d: { l: 30, w: 20, h: 10, t: 0.8 }, f(o) { const q = soHollow(sgPart({ id: 'body', k: 'box', l: o.l, w: o.w, h: o.h, at: [0, 0, o.h / 2], c: SO_WOOD, m: 'pine' }, 0), { t: Math.min(o.t, Math.min(o.l, o.w, o.h) * 0.3) }).q; return [q]; } },
  tree: { th: 'ต้นไม้', w: 'ต้นไม้', en: 'tree', d: { l: 3, h: 5 }, u: 'm', f(o) { const t = o.h * 0.35, r = o.l / 2; return [{ id: 'trunk', k: 'cyl', r: r * 0.17, h: t, at: [0, 0, t / 2], c: '#A8774F', m: 'oak' }].concat([0, 1, 2].map((i) => { const h = (o.h - t) * 0.5; return { id: 'leaf' + (i + 1), k: 'cone', r: r * (1 - 0.24 * i), h, at: [0, 0, t + (o.h - t) * 0.25 * i + h / 2], c: ['#5FAE6E', '#6FBE7C', '#83CC8E'][i], m: 'grass' }; })); } }
};
const SO_STYLE = ['tall', 'low', 'fat', 'slim', 'narrow', 'flared', 'longneck', 'round'];
/* -> { unit, parts } */
function soMake(o) {
  const own = {}; for (const k of ['l', 'w', 'h', 'r', 'd', 'n', 't']) if (o[k] != null) own[k] = o[k]; const T = SO_MAKE[o.make], u = o.u || (T.u && T.d.l && !Object.keys(own).some((k) => own[k] > 40) ? T.u : 'cm'), k = SO_IN[T.u || 'cm'] / (SO_IN[u] || SO_IN[T.u || 'cm']), v = { style: new Set(Array.isArray(o.style) ? o.style : o.style ? [o.style] : []), own, n: own.n || T.d.n }; for (const s of ['l', 'w', 'h', 't']) if (T.d[s]) v[s] = own[s] || T.d[s] * k; if (own.r) v.l = 2 * own.r; if (own.d) v.l = own.d; const wide = !T.d.w || v.style.has('round'); if (wide && own.w && !own.l) v.l = own.w;
  /* one size alone: the others go along, so it keeps its looks */
  const got = ['l', 'w', 'h'].filter((s) => own[s] || (s === 'l' && (own.r || own.d || (wide && own.w)))); if (got.length === 1 && T.d.h && !(T.d.t && got[0] === 'h' && v.style.has('tall'))) { const f = v[got[0]] / (T.d[got[0]] * k); if (f < 0.6 || f > 1.7 || T.d.t) for (const s of ['l', 'w', 'h']) if (v[s] && s !== got[0]) v[s] *= f; if (v.t && !own.t) v.t *= f; }
  return { unit: u, parts: T.f(v).map((q, i) => sgPart(q, i)).filter(Boolean) };
}

/* ---------- commands, one after the other. f a cleaned figure (changed), W what could not be done, T what is told ---------- */
const soIds = (f, id) => (id === 'all' || id == null ? f.parts.map((q) => q.id) : (Array.isArray(id) ? id : [id]).filter((x) => f.parts.some((q) => q.id === x))), soAt = (f, id) => f.parts.findIndex((q) => q.id === id);
function soFree(f, base) { base = String(base || 'p').replace(/\d+$/, '').slice(0, 10) || 'p'; let n = 1; while (soAt(f, base + n) >= 0) n++; return base + n; }
/* one part beside another: its middle over the middle of the other; what it lies on (or the floor) carries it */
function soPlace(q, J, rel, gap) { const N = soBody(q), a = J.bb, b = N.bb, c = soMidOf(a), m = soMidOf(b), h = [0, 1, 2].map((i) => (b[1][i] - b[0][i]) / 2), g = gap || 0, z = a[0][2] + h[2], to = rel === 'on' ? [c[0], c[1], a[1][2] + h[2]] : rel === 'under' ? [c[0], c[1], a[0][2] - h[2]] : rel === 'in' ? [c[0], c[1], Math.min(z, c[2])] : rel === 'left' ? [c[0], a[0][1] - g - h[1], z] : rel === 'front' ? [a[1][0] + g + h[0], c[1], z] : rel === 'back' ? [a[0][0] - g - h[0], c[1], z] : [c[0], a[1][1] + g + h[1], z]; return Object.assign({}, q, { at: sgAdd(q.at, sgSub(to, m)) }); }
function soFloor(f) { const z = soBox(f.parts)[0][2]; if (z < -1e-9) f.parts = f.parts.map((q) => Object.assign({}, q, { at: [q.at[0], q.at[1], q.at[2] - z] })); }
/* sizes of a new part from what was said, the rest fitting to what it goes with */
function soSizes(o, J) {
  const s = J ? [0, 1, 2].map((i) => J.bb[1][i] - J.bb[0][i]) : [4, 4, 4], rel = o.rel || 'on', b = rel === 'in' ? 0.6 : rel === 'on' || rel === 'under' ? 1 : 0.8, m = Math.min(s[0], s[1]) * b, q = { k: o.k }, d = o.d || (o.r ? 2 * o.r : 0) || (['cyl', 'cone', 'sph', 'tube'].includes(o.k) ? o.l || o.w : 0), H = o.h || (rel === 'in' ? s[2] * 0.6 : rel === 'on' || rel === 'under' ? Math.min(s[2], m) * (o.k === 'cone' || o.k === 'pyr' ? 1 : 0.6) : s[2] * 0.8), R = (v) => +v.toPrecision(3);
  if (o.k === 'box') { const flat = o.flat; q.l = o.l || o.a || o.w || R(rel === 'on' || rel === 'under' ? s[1] * (flat || rel === 'under' ? 1 : 0.6) : s[1] * b); q.w = o.w || o.a || o.l || R(rel === 'on' || rel === 'under' ? s[0] * (flat || rel === 'under' ? 1 : 0.6) : s[0] * b); q.h = o.h || (o.cube ? o.a || Math.min(q.l, q.w) : flat ? o.t || R(s[2] * 0.08) : R(H)); if (o.cube && !o.a && !o.l && !o.w && !o.h) q.l = q.w = q.h = R(m * 0.7); else if (o.cube) q.l = q.w = q.h = o.a || o.l || o.w || o.h; }
  else if (o.k === 'sph') q.r = d ? d / 2 : R(m / 2 * (rel === 'on' ? 0.8 : 1)); else if (o.k === 'pyr' || o.k === 'prism') { q.n = o.n || (o.k === 'pyr' ? 4 : 6); q.a = o.a || o.l || o.w || R(m * (q.n > 4 ? Math.sin(Math.PI / q.n) : q.n === 3 ? 0.8 : 1)); q.h = R(H); if (o.p) q.p = o.p; }
  else if (['ext', 'rev', 'swp', 'msh'].includes(o.k)) { for (const x of ['p', 'hs', 'h', 't', 'a', 'w']) if (o[x] != null) q[x] = o[x]; } else { q.r = d ? d / 2 : R(m / 2); q.h = R(H); if (o.k === 'cone' && o.r2) q.r2 = o.r2; if (o.k === 'tube') q.ri = o.ri || (o.t ? q.r - o.t : R(q.r * 0.7)); } return q;
}
function soPaint(q, m, c) { const o = Object.assign({}, q); if (c) o.c = c; if (m) o.m = m; else if (m === '') delete o.m; return o; }
/* a finish goes on what the part is made of; on nothing it lies on a plain body; only wood is stained. A material said of a whole ready thing
   goes on its body: a brick house keeps its roof, its door and its windows */
const SO_TREE = ['teak', 'pine', 'walnut', 'ply', 'bamboo', 'oak'], SO_REST = /^(roof|door|win|leaf)\d*$/;
const soFin = (m, b) => { const a = String(m || 'plain').split('/')[0]; return (b === 'stain' && !SO_TREE.includes(a) ? 'oak' : a) + '/' + b; };
function soSkin(L, m, c) { const k = /^(?:keep|plain)\/(.+)$/.exec(m || ''), some = m && !k && L.some((q) => !SO_REST.test(q.id)); return L.map((q) => (some && SO_REST.test(q.id) ? q : soPaint(q, k ? soFin(q.m, k[1]) : m, c || (k ? '' : soMatC(m))))); }
const soMatC = (m) => { const a = SO_MAT.find((x) => x[0] === String(m || '').split('/')[0]); return a ? a[2] : ''; };
const SO_DO = {
  new(f, o, W) { let n; if (o.make) n = soMake(o); else { const q = soSizes(Object.assign({ rel: 'on' }, o), null); n = { unit: o.u || 'cm', parts: [sgPart(Object.assign(q, { id: 'p1', rot: o.rot }), 0)].filter(Boolean) }; } if (!n.parts.length) { W.push('ขนาดนี้ทำไม่ได้'); return; } f.unit = n.unit; f.parts = o.m || o.c ? soSkin(n.parts, o.m, o.c) : n.parts; for (const k of ['ax', 'cut', 'net', 'sk', 'mark', 'ink']) delete f[k]; f.marks = f.parts.length === 1 ? { d: 1 } : undefined; delete f.view; f.cw = 0; const z = soBox(f.parts)[0][2]; f.parts.forEach((q) => { q.at[2] -= z; }); },
  add(f, o, W) {
    if (o.make) { /* a ready thing on what there is, in its real size; smaller only when it would hang over the edge */
      const m = soMake(Object.assign({}, o, { u: f.unit })).parts, L = f.parts.map(soBody), t = o.to ? soAt(f, o.to) : -1, rel = o.rel || 'on'; if (f.parts.length + m.length > SG_MAX) { W.push('ใส่ได้ไม่เกิน' + SO_NB + SG_MAX + SO_NB + 'ชิ้น'); return; } const J = t >= 0 ? L[t].bb : rel === 'on' ? L.slice().sort((a, b) => b.bb[1][2] - a.bb[1][2])[0].bb : sgBounds(L); let b = soBox(m), Q = m; const room = Math.min(J[1][0] - J[0][0], J[1][1] - J[0][1]), wide = Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1]);
      if (rel === 'on' && wide > room && !['l', 'w', 'h', 'r', 'd'].some((k) => o[k])) { const k = 0.6 * room / wide; Q = m.map((q) => sgPart(Object.assign(soScale(q, k), { at: q.at.map((v) => v * k) }), 0) || q); b = soBox(Q); } const c = soMidOf(b), h = [0, 1, 2].map((i) => (b[1][i] - b[0][i]) / 2), g = rel === 'on' ? 0 : 0.1 * Math.max(h[0], h[1]), j = soMidOf(J), to = rel === 'on' ? [j[0], j[1], J[1][2] + h[2]] : rel === 'left' ? [j[0], J[0][1] - h[1] - g, J[0][2] + h[2]] : rel === 'front' ? [J[1][0] + h[0] + g, j[1], J[0][2] + h[2]] : rel === 'back' ? [J[0][0] - h[0] - g, j[1], J[0][2] + h[2]] : [j[0], J[1][1] + h[1] + g, J[0][2] + h[2]], d = sgSub(to, c); let last;
      for (const q of (o.m || o.c ? soSkin(Q, o.m, o.c) : Q)) { last = soFree(f, q.id); f.parts.push(Object.assign({}, q, { id: last, at: sgAdd(q.at, d) })); } f.net = null; if (f.marks) delete f.marks.d; return Q.length === 1 ? last : undefined; }
    if (f.parts.length >= SG_MAX) { W.push('ใส่ได้ไม่เกิน' + SO_NB + SG_MAX + SO_NB + 'ชิ้น'); return; } const L = f.parts.map(soBody), t = o.to ? soAt(f, o.to) : -1, rel = o.rel || 'on', J = !L.length ? null : t >= 0 ? L[t] : { bb: rel === 'on' ? (() => { const B = L.slice().sort((a, b) => b.bb[1][2] - a.bb[1][2])[0]; return B.bb; })() : sgBounds(L) }, id = o.id && soAt(f, o.id) < 0 ? o.id : soFree(f, 'p');
    let q = sgPart(Object.assign(soSizes(o, J), { id, c: o.c || (o.m ? soMatC(o.m) : o.at ? '' : ['#FBE5BC', '#D5EED6', '#FADADD', '#E6DDF7', '#CCEDEA'][(f.parts.length + 4) % 5]), rot: o.rot, m: o.m, op: o.op }), f.parts.length); if (!q) { W.push('ขนาดนี้ทำไม่ได้'); return; }
    if (o.at) q.at = o.at.slice(); else if (J) q = soPlace(q, J, rel, o.gap); else q = Object.assign({}, q, { at: sgSub(q.at, [0, 0, soBody(q).bb[0][2]]) }); f.parts.push(q); if (rel === 'in' && !o.at) { const k = t >= 0 ? [t] : L.map((B, i) => i).filter((i) => i < f.parts.length - 1); for (const i of k) f.parts[i] = Object.assign({}, f.parts[i], { op: 0.4 }); } if (!o.at) soFloor(f); f.net = null; if (f.marks) delete f.marks.d; return id;
  },
  kind(f, o, W) { const i = soAt(f, soIds(f, o.id)[0]), q = f.parts[i], B = soBody(Object.assign({}, q, { rot: [0, 0, 0] })).bb, s = [0, 1, 2].map((k) => sgR(B[1][k] - B[0][k])), m = Math.min(s[0], s[1]), rnd = o.k !== 'box', e = { k: o.k, rel: 'on', n: o.n, h: o.k === 'sph' ? undefined : s[2] }; if (o.k === 'box') { e.w = s[0]; e.l = s[1]; if (o.cube) { delete e.h; delete e.w; delete e.l; e.cube = 1; e.a = m; } } else if (o.k === 'pyr' || o.k === 'prism') { const n = o.n || (o.k === 'pyr' ? 4 : 6); e.a = sgR(n === 4 ? m : m * Math.sin(Math.PI / n)); } else if (rnd) e.d = m; const n = sgPart(Object.assign(soSizes(e, null), { id: q.id, at: q.at, rot: q.rot, c: q.c, m: q.m, op: q.op }), 0); if (!n) { W.push('ขนาดนี้ทำไม่ได้'); return; } f.parts = soSwap(f.parts, i, n); if (f.net && f.net.id === q.id) f.net = null; },
  del(f, o, W) { const I = soIds(f, o.id); if (I.length >= f.parts.length && !f.ax) { W.push('เหลือชิ้นเดียว ลบทั้งกล่องได้ที่ปุ่มลบ'); return; } const on = new Set(); for (const id of I) { const i = soAt(f, id), B = f.parts.map(soBody); soAbove(f.parts, i).forEach((k) => { if (!I.includes(f.parts[k].id)) on.add(f.parts[k].id); }); if (!B) continue; } f.parts = f.parts.filter((q) => !I.includes(q.id)); [...on].sort((a, b) => f.parts[soAt(f, a)].at[2] - f.parts[soAt(f, b)].at[2]).forEach((id) => { const i = soAt(f, id), L = f.parts.map(soBody), top = Math.max(0, ...L.filter((B, j) => j !== i && B.bb[1][2] <= L[i].bb[0][2] + 1e-6 && B.bb[0][0] < L[i].bb[1][0] - 1e-6 && B.bb[1][0] > L[i].bb[0][0] + 1e-6 && B.bb[0][1] < L[i].bb[1][1] - 1e-6 && B.bb[1][1] > L[i].bb[0][1] + 1e-6).map((B) => B.bb[1][2])); f.parts[i] = Object.assign({}, f.parts[i], { at: [f.parts[i].at[0], f.parts[i].at[1], f.parts[i].at[2] - L[i].bb[0][2] + top] }); }); },
  size(f, o, W) {
    const I = soIds(f, o.id), ax = { w: 0, l: 1, h: 2, d: 1 }[o.key]; if (!I.length) return;
    if (I.length === f.parts.length && I.length > 1) { const b = soBox(f.parts), T = ax == null ? 0 : b[1][ax] - b[0][ax], v = o.to != null ? o.to : o.by != null ? T + o.by : T * o.times; let k = o.key === 'all' ? (o.times || (o.to || 0) / Math.max(...[0, 1, 2].map((i) => b[1][i] - b[0][i]))) : 0;
      if (o.key !== 'all' && ax == null) { W.push('บอกทีละชิ้นนะ ว่าจะปรับชิ้นไหน'); return; } if (!k) { if (!(v > 0.01)) { W.push('เล็กเกินไป ทำไม่ได้'); return; } const L = soStretch(f.parts, ax, v); if (L) { f.parts = L; return; } k = v / T; }
      const c = soMidOf(b); c[2] = b[0][2]; f.parts = f.parts.map((q) => { const p = sgPart(Object.assign(soScale(q, k), { at: sgAdd(c, sgSub(q.at, c), k) }), 0); return p || q; }); return; }
    /* legs that are made longer carry what stands on them once */
    const was = f.parts.slice(); let up = 0, some = false; const J = I.map((x) => soAt(f, x)), carried = [];
    if (I.length > 1) { const L = was.map(soBody), u = sgBounds(J.map((i) => L[i])); L.forEach((B, k) => { const m = soMidOf(B.bb); if (!J.includes(k) && !carried.includes(k) && Math.abs(B.bb[0][2] - u[1][2]) < 2e-3 * (B.rad + L[J[0]].rad) && m[0] > u[0][0] && m[0] < u[1][0] && m[1] > u[0][1] && m[1] < u[1][1]) carried.push(k, ...soAbove(was, k, J).filter((x) => !carried.includes(x))); }); }
    for (const id of I) {
      const i = soAt(f, id), q = f.parts[i]; let n = null; if (o.key === 'all') { const s = soBody(q).bb, k = o.times || (o.to || 0) / Math.max(...[0, 1, 2].map((j) => s[1][j] - s[0][j])); if (!(k > 0)) { W.push('เล็กเกินไป ทำไม่ได้'); continue; } n = sgPart(soScale(q, k), 0); }
      else {
        if (o.key === 't' && (q.k === 'tube' || q.t)) { const t0 = q.k === 'tube' ? q.r - q.ri : q.t, t = o.to != null ? o.to : o.by != null ? t0 + o.by : t0 * o.times, r = soHollow(q, { t }); if (r.q) n = r.q; else { W.push(r.why); continue; } }
        else if (q.k === 'cone' && o.key === 'r2' && !q.r2 && o.to != null) n = sgPart(Object.assign({}, q, { r2: o.to }), 0);
        else { const K = soKey(q, o.key); if (!K) { W.push('ชิ้นนี้ไม่มีขนาดแบบนั้น'); continue; } const v0 = sgGet(q, K[0]) / K[1], v = (o.to != null ? o.to : o.by != null ? v0 + o.by : v0 * o.times) * K[1]; if (K[0] === 'n' ? v < 3 || v > 12 : !(v >= 0.01 && v <= SG_BIG)) { W.push('ขนาดนั้นทำไม่ได้'); continue; } if (q.k === 'tube' && ((K[0] === 'r' && v <= q.ri) || (K[0] === 'ri' && v >= q.r))) { W.push('รัศมีในต้องเล็กกว่ารัศมีนอก'); continue; } n = sgSet(q, K[0], K[0] === 'n' ? Math.round(v) : v); }
      }
      if (!n) { W.push('ขนาดนั้นทำไม่ได้'); continue; } some = true; if (I.length === 1) f.parts = soSwap(f.parts, i, n); else { const A = soBody(q), B = soBody(n); n.at = [q.at[0], q.at[1], q.at[2] + A.bb[0][2] - B.bb[0][2]]; up = B.bb[1][2] - B.bb[0][2] - A.bb[1][2] + A.bb[0][2]; f.parts[i] = n; }
    }
    if (some && Math.abs(up) > 1e-9) for (const i of carried) f.parts[i] = Object.assign({}, f.parts[i], { at: [f.parts[i].at[0], f.parts[i].at[1], f.parts[i].at[2] + up] });
  },
  move(f, o) { const I = soIds(f, o.id); f.parts = f.parts.map((q) => (I.includes(q.id) ? Object.assign({}, q, { at: sgAdd(q.at, o.by) }) : q)); soFloor(f); },
  place(f, o, W) { const i = soAt(f, o.id), t = soAt(f, o.to); if (i < 0 || t === i) return; const up = soAbove(f.parts, i), was = f.parts[i], L = f.parts.map(soBody); if (o.to != null && t < 0) { W.push('หาชิ้นที่ให้ไปวางไม่เจอ'); return; } const rest = L.filter((B, j) => j !== i && !up.includes(j)), J = t >= 0 ? L[t] : rest.length ? { bb: sgBounds(rest) } : null; if (!J) { f.parts[i] = Object.assign({}, was, { at: [0, 0, was.at[2]] }); return; } const n = soPlace(was, J, o.rel || 'on', o.gap), d = sgSub(n.at, was.at); [i].concat(t >= 0 && up.includes(t) ? [] : up).forEach((j) => { f.parts[j] = Object.assign({}, f.parts[j], { at: sgAdd(f.parts[j].at, d) }); }); soFloor(f); },
  floor(f, o) { const I = soIds(f, o.id); if (I.length === f.parts.length) { const z = soBox(f.parts)[0][2]; f.parts = f.parts.map((q) => Object.assign({}, q, { at: sgAdd(q.at, [0, 0, -z]) })); return; } f.parts = f.parts.map((q) => (I.includes(q.id) ? Object.assign({}, q, { at: sgAdd(q.at, [0, 0, -soBody(q).bb[0][2]]) }) : q)); },
  turn(f, o, W, T) {
    const I = soIds(f, o.id), P = f.parts.filter((q) => I.includes(q.id)); if (!P.length) return; const b = soBox(P), c = soMidOf(b), M = o.rot ? null : sgRot(['x', 'y', 'z'].map((a) => (a === o.ax ? o.by : 0))), one = P.length === 1; if (!o.rot && o.ax === 'z' && one && (P[0].k === 'sph' || (soKeyRound(P[0]) && Math.abs(sgRot(P[0].rot)[2][2]) > 0.9999))) { T.push('หมุนแล้ว แต่ทรงกลมรอบแกนนี้ จึงดูเหมือนเดิม'); }
    const on = one ? soAbove(f.parts, soAt(f, P[0].id)) : []; let L = P.map((q) => (o.rot ? sgPart(Object.assign({}, q, { rot: o.rot }), 0) : sgPart(Object.assign({}, q, { rot: soEuler(soTimes(M, sgRot(q.rot))), at: sgAdd(c, sgTurn(M, sgSub(q.at, c))) }), 0))); const z = b[0][2] - soBox(L)[0][2], top = soBox(L)[1][2] + z - b[1][2]; L = L.map((q) => Object.assign({}, q, { at: sgAdd(q.at, [0, 0, z]) })); f.parts = f.parts.map((q, i) => { const j = P.findIndex((p) => p.id === q.id); return j >= 0 ? L[j] : on.includes(i) ? Object.assign({}, q, { at: sgAdd(q.at, [0, 0, top]) }) : q; });
  },
  color(f, o) { const I = soIds(f, o.id); f.parts = f.parts.map((q) => { if (!I.includes(q.id)) return q; const c = o.c || (o.shade ? soMix(q.c || '#D8E7FA', o.shade > 0 ? '#1B222C' : '#FFFFFF', Math.min(0.6, Math.abs(o.shade) * 0.2)) : ''); return soPaint(q, q.m && !/\//.test(q.m) && !o.shade && !/^(?:brick|tile|glass|acrylicp|grass)$/.test(q.m) ? q.m + (/^(?:steel|stainless|alu|iron|rust|copper|brass|gold)$/.test(q.m) ? '/spray' : '/satin') : undefined, c); }); },
  mat(f, o) { const I = soIds(f, o.id), some = o.id === 'all' && !/^keep/.test(o.m) && f.parts.some((q) => !SO_REST.test(q.id)); f.parts = f.parts.map((q) => { if (!I.includes(q.id) || (some && SO_REST.test(q.id))) return q; const [a, b] = o.m.split('/'), m = a === 'keep' ? soFin(q.m, b) : o.m, p = soPaint(q, m, o.c || (a === 'keep' ? q.c : soMatC(m))); if (/^(glass|acrylicp)/.test(m)) p.op = 0.4; else if (a !== 'keep') delete p.op; return p; }); },
  clear(f, o) { const I = soIds(f, o.id); f.parts = f.parts.map((q) => { if (!I.includes(q.id)) return q; const p = Object.assign({}, q); if (o.on === 0) delete p.op; else p.op = 0.4; return p; }); },
  hole(f, o, W) { for (const id of soIds(f, o.id)) { const i = soAt(f, id), r = soHole(f.parts[i], o); if (r.q) { f.parts[i] = r.q; if (f.net && f.net.id === id) f.net = null; } else W.push(r.why); } },
  holes(f, o, W) { let any = false; for (const id of soIds(f, o.id)) { const i = soAt(f, id), q = f.parts[i]; if (q.k === 'tube') { any = true; if (o.off) { f.parts[i] = sgPart(Object.assign({}, q, { k: 'cyl' }), 0); continue; } const v = o.to != null ? o.to / 2 : o.by != null ? q.ri + o.by / 2 : q.ri * o.times; if (v > 0.005 && v < q.r * 0.98) f.parts[i] = sgPart(Object.assign({}, q, { ri: v }), 0); else W.push('รูใหญ่กว่าเนื้อที่มี'); continue; } if (q.k !== 'ext' || !q.hs) continue; any = true; const n = soCopy(q); if (o.off) delete n.hs; else n.hs = q.hs.map((h) => { const b = sgLoopB(h), d = Math.min(b[2] - b[0], b[3] - b[1]), k = (o.to != null ? o.to : o.by != null ? d + o.by : d * o.times) / d, c = sgLoopC(h); return k > 0 ? sgLoopMap(sgLoopMap(h, -c[0], -c[1], k, k), c[0], c[1], 1, 1) : h; }); const p = sgPart(n, 0); if (p && (o.off || (p.hs || []).length === q.hs.length)) f.parts[i] = p; else W.push('รูใหญ่กว่าเนื้อที่เหลืออยู่ หรือทับรูอื่น'); } if (!any) W.push('ชิ้นนี้ไม่มีรูที่ปรับได้'); },
  hollow(f, o, W) { for (const id of soIds(f, o.id)) { const i = soAt(f, id), r = soHollow(f.parts[i], o); if (r.q) { f.parts[i] = r.q; if (f.net && f.net.id === id) f.net = null; } else W.push(r.why); } },
  copy(f, o, W) { const I = soIds(f, o.id); if (f.parts.length + I.length > SG_MAX) { W.push('ใส่ได้ไม่เกิน' + SO_NB + SG_MAX + SO_NB + 'ชิ้น'); return; } const P = I.map((id) => f.parts[soAt(f, id)]), b = soBox(P), r = o.rel || 'right', s = [0, 1, 2].map((i) => b[1][i] - b[0][i]), g = 0.15 * Math.max(s[0], s[1]), d = { right: [0, s[1] + g, 0], left: [0, -s[1] - g, 0], front: [s[0] + g, 0, 0], back: [-s[0] - g, 0, 0], on: [0, 0, s[2]], under: [0, 0, -s[2]], in: [0, 0, 0] }[r]; let last; for (const q of P) { last = soFree(f, q.id); f.parts.push(Object.assign(soCopy(q), { id: last, at: sgAdd(q.at, d) })); } soFloor(f); return last; },
  row(f, o, W) { const I = soIds(f, o.id), P = I.map((id) => f.parts[soAt(f, id)]), n = Math.min(o.n, 1 + Math.floor((SG_MAX - f.parts.length) / Math.max(1, P.length))); if (n < o.n) W.push('ใส่ได้ไม่เกิน' + SO_NB + SG_MAX + SO_NB + 'ชิ้น'); const b = soBox(P), s = [0, 1, 2].map((i) => b[1][i] - b[0][i]), g = 0.25 * Math.max(s[0], s[1]), by = o.by || (o.dir === 'back' ? [-s[0] - (o.gap != null ? o.gap : g), 0, 0] : o.dir === 'front' ? [s[0] + (o.gap != null ? o.gap : g), 0, 0] : o.dir === 'up' ? [0, 0, s[2] + (o.gap || 0)] : [0, (o.dir === 'left' ? -1 : 1) * (s[1] + (o.gap != null ? o.gap : g)), 0]); for (let k = 1; k < n; k++) for (const q of P) f.parts.push(Object.assign(soCopy(q), { id: soFree(f, q.id), at: sgAdd(q.at, by, k) })); soFloor(f); },
  ring(f, o, W) { const id = soIds(f, o.id)[0], i = soAt(f, id), q = f.parts[i], n = Math.min(o.n, 1 + SG_MAX - f.parts.length), rest = f.parts.filter((p) => p.id !== id), B = soBody(q), w = Math.max(B.bb[1][0] - B.bb[0][0], B.bb[1][1] - B.bb[0][1]), b = rest.length ? soBox(rest) : null, c = b ? soMidOf(b) : [q.at[0], q.at[1], 0], out = b ? Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1]) / 2 : 0, r = o.r || (out ? out + w * 0.9 : Math.max(w * 1.6, w * 0.7 / Math.sin(Math.PI / Math.max(3, n)))); if (n < o.n) W.push('ใส่ได้ไม่เกิน' + SO_NB + SG_MAX + SO_NB + 'ชิ้น'); f.parts.splice(i, 1); for (let k = 0; k < n; k++) { const a = SG_TAU * k / n, M = sgRot([0, 0, 360 * k / n]); f.parts.push(sgPart(Object.assign(soCopy(q), { id: k ? soFree(f, q.id) : id, rot: soEuler(soTimes(M, sgRot(q.rot))), at: [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), q.at[2]] }), 0)); } },
  unit(f, o, W) { if (o.u === f.unit) return; const k = SO_IN[f.unit] && SO_IN[o.u] && !o.keep ? SO_IN[f.unit] / SO_IN[o.u] : 1; if (k !== 1) { const b = soBox(f.parts), m = Math.max(...b[0].concat(b[1]).map(Math.abs)) * k; if (m > SG_BIG || Math.min(...f.parts.map((q) => soBody(q).rad)) * k < 0.02) { W.push('ตัวเลขจะใหญ่หรือเล็กเกินไปในหน่วยนั้น'); return; } f.parts = f.parts.map((q) => sgPart(Object.assign(soScale(q, k), { at: q.at.map((v) => v * k) }), 0) || q); if (f.cw) f.cw *= k; if (f.ax) { f.ax.L *= k; f.ax.p = f.ax.p.map((v) => v * k); } if (f.cut) f.cut.p *= k; if (f.marks) delete f.marks.p; } f.unit = o.u; },
  view(f, o) { f.view = { front: [0, 0, 1], back: [180, 0, 1], right: [90, 0, 1], left: [-90, 0, 1], top: [0, 90, 1], bottom: [0, -90, 1], iso: [22, 20, 1] }[o.v]; },
  cut(f, o) { if (o.off) { f.cut = null; return; } f.net = null; const b = soBox(f.parts), c = soMidOf(b), t = o.dir === 'front' || o.dir === 'side' ? 90 : o.dir === 'slant' ? o.deg || 30 : 0; f.cut = { p: o.z != null && !t ? o.z - c[2] : o.p || 0, t, a: o.dir === 'side' ? 90 : 0 }; },
  net(f, o, W) { if (o.off) { f.net = null; return; } const q = f.parts[soAt(f, soIds(f, o.id)[0])]; if (!sgNets(q)) { W.push('รูปนี้คลี่ให้แบนพอดีไม่ได้'); return; } f.cut = null; f.net = { id: q.id, t: o.t != null ? o.t : 1 }; f.view = o.t != null && o.t < 0.9 ? [22, 30, 1] : soNetView(q); },
  marks(f, o) { const m = Object.assign({}, f.marks); if (o.d != null) { if (o.d) m.d = 1; else delete m.d; } if (o.l != null) { if (o.l) m.l = 1; else delete m.l; } f.marks = m; },
  test(f, o, W) {
    if (o.off) { f.test = null; return; } if (!f.parts.length) return; f.net = null; const t = f.test && f.test.q === o.q ? Object.assign({}, f.test) : { q: o.q }; if (f.test && f.test.q !== o.q && f.test.cmp) t.cmp = f.test.cmp;
    for (const k of ['V', 'T1', 'T2', 'dp', 'U', 'F', 'fl', 'how', 'run', 'air', 't']) if (o[k] != null) t[k] = o[k]; if (o.fl || o.q === 'bu') delete t.sur; if (o.fl && o.U == null) delete t.U; f.test = t; if ((o.a || o.b) && typeof sxSide === 'function') { const e = sxMarks(f), a = o.a ? sxSide(f, o.a) : e.a, b = o.b ? sxSide(f, o.b) : o.a ? sxSide(f, { left: 'right', right: 'left', top: 'bottom', bottom: 'top', front: 'back', back: 'front' }[o.a]) : e.b; if (a && b) { t.a = a; t.b = b; } else W.push('ด้านนั้นไม่มีที่ให้ต่อ'); }
  },
  /* a value that was typed or read: of this part, in the test it belongs to */
  own(f, o) { const id = soIds(f, o.id)[0], Q = { r: 'el', k: 'ht', K: 'dw', d: 'bu', E: 'ld' }; if (!id || typeof sxTake !== 'function') return; const ok = f.test && (f.test.q === Q[o.p] || (o.p === 'd' && f.test.q === 'fl')); if (!ok) { SO_DO.test(f, { do: 'test', q: Q[o.p] }, []); if (!f.test) return; f.test = Object.assign({}, f.test); delete f.test.own; delete f.test.by; } sxTake(f, id, 'own', o.v, o.by); },
  cmp(f, o, W) { if (o.off) { if (f.test) { f.test = Object.assign({}, f.test); delete f.test.cmp; } return; } const id = soIds(f, o.id)[0]; if (!id) return; if (!f.test || !['el', 'ht', 'dw', 'ld'].includes(f.test.q)) { f.net = null; f.test = { q: 'ht', run: 1, air: 1 }; } f.test = Object.assign({}, f.test, { cmp: { id, m: o.m } }); },
  tell(f, o, W, T) {
    if (o.what === 'best' || o.what === 'float' || o.what === 'R') { const r = typeof sxAnswer === 'function' ? sxAnswer(f, o) : ''; if (r) T.push(r); else W.push('ยังตอบเรื่องนี้ไม่ได้'); return; }
    const I = soIds(f, o.id), P = f.parts.filter((q) => I.includes(q.id)), u = f.unit, eq = (v, near, p) => (near || Math.abs(v - +soN(v).replace('−', '-')) > 1e-7 * Math.max(1, v) ? 'ประมาณ' : '') + SO_NB + soQ(v, u, p);
    if (o.what === 'V' || o.what === 'A' || o.what === 'C') { if (o.what === 'C') { const q = P.find((x) => x.t || x.k === 'rev'), g = q && q.k === 'rev' ? sgFormula(q).find((x) => x[0] === 'C') : null; if (g) { T.push('จุได้' + eq(g[3], 1, 3)); return; } const c = q && soInside(q); if (c) { T.push('จุได้' + eq(c, 0, 3)); return; } W.push('ชิ้นนี้ไม่ได้กลวง หรือยังคิดความจุให้ไม่ได้'); return; } const g = o.what === 'V' ? sgVol : sgArea; if (P.length > 1) { const L = P.map(soBody), over = L.some((A, i) => L.some((B, j) => j > i && [0, 1, 2].every((k) => Math.min(A.bb[1][k], B.bb[1][k]) - Math.max(A.bb[0][k], B.bb[0][k]) > 1e-4 * (A.rad + B.rad)))); if (over || o.what === 'A') { W.push('หลายชิ้นซ้อนหรือชิดกันอยู่ ถามทีละชิ้นได้ เช่น ' + sgName(P[0]).replace(/ /g, SO_NB) + 'ปริมาตรเท่าไร'); return; } } const v = P.reduce((s, q) => s + g(q), 0); T.push((o.what === 'V' ? 'ปริมาตร' : 'พื้นที่ผิว') + (P.length > 1 ? 'รวม' : '') + eq(v, P.some(sgAbout), o.what === 'V' ? 3 : 2)); return; }
    const b = soBox(P), s = [0, 1, 2].map((i) => b[1][i] - b[0][i]); if (P.length === 1 && P[0].r && o.what !== 'h') T.push((o.what === 'r' ? 'รัศมี' + eq(P[0].r) : 'กว้าง' + eq(2 * P[0].r)) + (o.what === 'size' && P[0].h ? ' สูง' + eq(P[0].h) : '')); else T.push(o.what === 'h' ? 'สูง' + eq(s[2]) : o.what === 'l' ? 'ยาว' + eq(s[1]) : o.what === 'w' ? 'กว้าง' + eq(s[0]) : 'กว้าง' + eq(s[0]) + ' ยาว' + eq(s[1]) + ' สูง' + eq(s[2]));
  }
};
const soKeyRound = (q) => q.k === 'cyl' || q.k === 'cone' || q.k === 'tube' || (q.k === 'rev' && q.a > 359.9);
/* what a cup made of straight lines holds: the inside of its half outline turned round */
function soInside(q) { if (q.k !== 'rev' || q.a < 359.9 || q.p.some((p) => p[2])) return 0; const n = q.p.length, k = q.p.findIndex((p, i) => p[0] < 1e-9 && q.p[(i + n - 1) % n][0] < 1e-9 && p[1] < q.p[(i + n - 1) % n][1]); if (k < 0) return 0; const P = q.p.slice(k).concat(q.p.slice(0, k)), top = Math.max(...P.map((p) => p[1])), a = P.map((p) => p[1] > top - 1e-9).lastIndexOf(true), I = P.slice(a); if (I.length < 3 || P[n - 1][1] > top - 1e-6) return 0; let v = 0; for (let i = 0; i + 1 < I.length; i++) { const x = I[i], y = I[i + 1]; v += Math.PI * (x[1] - y[1]) * (x[0] * x[0] + x[0] * y[0] + y[0] * y[0]) / 3; } return v; }
function soNetView(q) { const N = sgNet(q, 1), n = sgTurn(sgRot(q.rot), N.n); return [Math.round(Math.atan2(n[1], n[0]) * 180 / Math.PI) || 0, Math.round(Math.asin(sgClamp(n[2], -1, 1)) * 180 / Math.PI), 1]; }

/* ---------- commands made safe: they may come from an AI or another device ---------- */
const soNum = (v, a, b) => (typeof v === 'number' && isFinite(v) && v >= a && v <= b ? sgR(v) : null), soHex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? String(c).toUpperCase() : ''), soMatOk = (m) => { const x = /^([a-z0-9]{1,12})(?:\/([a-z0-9]{1,12}))?$/.exec(m || ''); return x && (SO_MID.has(x[1]) || x[1] === 'keep' || x[1] === 'plain') && (x[2] ? SO_FID.has(x[2]) : x[1] !== 'keep' && x[1] !== 'plain') ? m : ''; };
function soCleanOps(ops, it) {
  const f = sgClean(it && it.solid), ids = new Set(it && it.solid ? f.parts.map((q) => q.id) : []), out = [], why = []; if (!Array.isArray(ops)) return { ops: [], why: ['ไม่ใช่รายการคำสั่ง'] };
  ops.slice(0, 60).forEach((o, i) => {
    const no = (t) => { why.push((i + 1) + ': ' + t); return null; }; if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.do !== 'string' || !Object.prototype.hasOwnProperty.call(SO_DO, o.do)) { no('ไม่รู้จักคำสั่ง'); return; } const c = { do: o.do }; let bad = '';
    const num = (k, a, b, must) => { if (o[k] == null) { if (must) bad = bad || k; return; } const v = soNum(o[k], a, b); if (v == null) bad = bad || k; else c[k] = v; }, L = () => ['l', 'w', 'h', 'r', 'd', 'r2', 'ri', 'a', 't'].forEach((k) => { if (!(k === 'a' && o.k === 'rev') && !(k === 'w' && Array.isArray(o.w))) num(k, 0.01, SG_BIG); }), v3 = (k, m) => { if (o[k] == null) return; const v = Array.isArray(o[k]) && o[k].length === 3 ? o[k].map((x) => soNum(x, -m, m)) : null; if (!v || v.includes(null)) bad = bad || k; else c[k] = v; }, one = (k, S, must) => { if (o[k] == null) { if (must) bad = bad || k; return; } if (S.includes(o[k])) c[k] = o[k]; else bad = bad || k; }, look = () => { if (o.c != null) { const h = soHex(o.c); if (h) c.c = h; else bad = bad || 'c'; } if (o.m != null) { const m = soMatOk(o.m); if (m) c.m = m; else bad = bad || 'm'; } };
    const id = (k, must, many) => { const v = o[k]; if (v == null) { if (must) { if (ids.size === 1) c[k] = [...ids][0]; else if (many) c[k] = 'all'; else bad = bad || k; } return; } if (many && v === 'all') { c[k] = 'all'; return; } const A = (Array.isArray(v) ? v.slice(0, SG_MAX) : [v]).filter((x) => typeof x === 'string' && ids.has(x)); if (!A.length || (!many && A.length > 1)) bad = bad || k; else c[k] = many && A.length > 1 ? A : A[0]; };
    const name = () => { let n = typeof o.id === 'string' && /^[a-z][\w-]{0,15}$/i.test(o.id) && o.id !== 'all' && !ids.has(o.id) ? o.id : ''; if (!n) { let k = 1; while (ids.has('p' + k)) k++; n = 'p' + k; } c.id = n; };
    const curve = (k, m) => { if (o[k] == null) return; const ok = (P) => Array.isArray(P) && P.length > 1 && P.length <= m && P.every((p) => Array.isArray(p) && p.length > 1 && p.length < 4 && p.slice(0, 2).every((x) => soNum(x, -SG_BIG, SG_BIG) != null)); if (ok(o[k])) c[k] = o[k].map((p) => [sgR(p[0]), sgR(p[1])].concat(p[2] ? 1 : [])); else bad = bad || k; };
    switch (o.do) {
      case 'new': if (o.make != null) one('make', Object.keys(SO_MAKE), 1); else one('k', ['box', 'cyl', 'cone', 'sph', 'pyr', 'prism', 'tube', 'rev', 'ext'], 1); L(); num('n', 2, 20); one('u', SG_UNITS); look(); if (o.k === 'rev' || o.k === 'ext') curve('p', SG_LOOP); if (o.style != null) { const S = (Array.isArray(o.style) ? o.style : [o.style]).filter((x) => SO_STYLE.includes(x)); if (S.length) c.style = S; } if (o.cube) c.cube = 1; if (!bad) { ids.clear(); try { const g = { parts: [] }; SO_DO.new(g, c, []); g.parts.forEach((q) => ids.add(q.id)); if (!g.parts.length) bad = 'ขนาด'; } catch (e) { bad = 'ขนาด'; } } break;
      case 'add': if (o.make != null) one('make', Object.keys(SO_MAKE), 1); else one('k', ['box', 'cyl', 'cone', 'sph', 'pyr', 'prism', 'tube', 'rev', 'ext'], 1); L(); num('n', c.make ? 2 : 3, c.make ? 20 : 12); if (c.make && o.style != null) { const S = (Array.isArray(o.style) ? o.style : [o.style]).filter((x) => SO_STYLE.includes(x)); if (S.length) c.style = S; } one('rel', SO_REL); id('to'); v3('at', SG_BIG); v3('rot', 360); look(); num('gap', 0, SG_BIG); if (o.k === 'rev' || o.k === 'ext' || o.k === 'prism') curve('p', o.k === 'prism' ? 12 : SG_LOOP); if (o.cube) c.cube = 1; if (o.flat) c.flat = 1; if ((o.k === 'rev' || o.k === 'ext') && !c.p) bad = bad || 'p'; if (!bad && (c.p || o.k === 'rev') && !sgPart(Object.assign({}, c, { a: 360 }), 0)) bad = 'p'; if (!bad && c.make) { delete c.at; delete c.rot; for (const q of soMake(c).parts) { const b = q.id.replace(/\d+$/, '').slice(0, 10) || 'p'; let j = 1; while (ids.has(b + j)) j++; ids.add(b + j); } } else if (!bad) { name(); ids.add(c.id); } break;
      case 'kind': id('id', 1); one('k', ['box', 'cyl', 'cone', 'sph', 'pyr', 'prism', 'tube'], 1); num('n', 3, 12); if (o.cube) c.cube = 1; break;
      case 'del': id('id', 1, 1); if (c.id === 'all') bad = 'id'; if (!bad) (Array.isArray(c.id) ? c.id : [c.id]).forEach((x) => ids.delete(x)); break;
      case 'copy': id('id', 1, 1); one('rel', SO_REL); break;
      case 'size': id('id', 1, 1); one('key', SO_KEYS, 1); num('to', 0.01, SG_BIG); num('by', -SG_BIG, SG_BIG); num('times', 0.02, 50); if ([c.to, c.by, c.times].filter((x) => x != null).length !== 1) bad = bad || 'to'; if (c.key === 'all' && c.by != null) bad = 'by'; break;
      case 'move': id('id', 1, 1); v3('by', SG_BIG); if (!c.by) bad = bad || 'by'; break;
      case 'place': id('id', 1); id('to'); one('rel', SO_REL); num('gap', 0, SG_BIG); break;
      case 'floor': id('id', 1, 1); break;
      case 'turn': id('id', 1, 1); if (o.rot != null) v3('rot', 360); else { one('ax', ['x', 'y', 'z'], 1); num('by', -360, 360, 1); } break;
      case 'color': id('id', 1, 1); if (o.c != null) look(); else { num('shade', -3, 3, 1); } delete c.m; break;
      case 'mat': id('id', 1, 1); if (o.m == null) bad = 'm'; look(); break;
      case 'clear': id('id', 1, 1); c.on = o.on === 0 || o.on === false ? 0 : 1; break;
      case 'hole': id('id', 1, 1); one('s', ['round', 'square']); num('d', 0.01, SG_BIG); num('l', 0.01, SG_BIG); num('w', 0.01, SG_BIG); num('deep', 0.01, SG_BIG); one('side', ['top', 'bottom', 'front', 'back', 'left', 'right']); if (o.at === 'corners') c.at = 'corners'; else if (o.at != null) { const v = Array.isArray(o.at) && o.at.length === 2 ? o.at.map((x) => soNum(x, -SG_BIG, SG_BIG)) : null; if (!v || v.includes(null)) bad = bad || 'at'; else c.at = v; } break;
      case 'holes': id('id', 1, 1); if (o.off) c.off = 1; else { num('to', 0.01, SG_BIG); num('by', -SG_BIG, SG_BIG); num('times', 0.02, 50); if ([c.to, c.by, c.times].filter((x) => x != null).length !== 1) bad = bad || 'to'; } break;
      case 'hollow': id('id', 1, 1); num('t', 0.01, SG_BIG); one('open', ['top', 'both']); break;
      case 'row': id('id', 1, 1); num('n', 2, SG_MAX, 1); v3('by', SG_BIG); one('dir', ['right', 'left', 'front', 'back', 'up']); num('gap', 0, SG_BIG); break;
      case 'ring': id('id', 1); num('n', 2, SG_MAX, 1); num('r', 0.01, SG_BIG); break;
      case 'test': if (o.off) { c.off = 1; break; } one('q', ['el', 'ht', 'fl', 'dw', 'bu', 'ld'], 1); one('a', SO_SIDES); one('b', SO_SIDES); num('V', 1e-6, 1e6); num('T1', -273, 5000); num('T2', -273, 5000); num('dp', 1e-4, 1e5); num('U', 1e-4, 1000); num('F', 1e-3, 1e8); num('t', 0.01, 1e8); one('fl', SO_FLU.map((x) => x[0])); one('how', ['two', 'twoall', 'arm', 'armall']); if (o.run) c.run = 1; if (o.air) c.air = 1; break;
      case 'own': id('id', 1, 1); one('p', ['r', 'k', 'K', 'd', 'E'], 1); if (typeof o.v === 'number' && o.v > 1e-24 && o.v < 1e24) c.v = +o.v.toPrecision(6); else bad = bad || 'v'; if (Array.isArray(o.by)) c.by = o.by.slice(0, 2).map(String); break;
      case 'cmp': if (o.off) { c.off = 1; break; } id('id', 1, 1); if (SO_MID.has(o.m)) c.m = o.m; else bad = 'm'; break;
      case 'unit': one('u', SG_UNITS, 1); if (o.keep) c.keep = 1; break;
      case 'view': one('v', ['front', 'back', 'left', 'right', 'top', 'bottom', 'iso'], 1); break;
      case 'cut': if (o.off) c.off = 1; else { one('dir', ['level', 'front', 'side', 'slant']); num('z', -SG_BIG, SG_BIG); num('p', -SG_BIG, SG_BIG); num('deg', 1, 89); } break;
      case 'net': if (o.off) c.off = 1; else { id('id', 1); num('t', 0, 1); } break;
      case 'marks': if (o.d != null) c.d = o.d ? 1 : 0; if (o.l != null) c.l = o.l ? 1 : 0; if (c.d == null && c.l == null) bad = 'd'; break;
      default: if (['best', 'float', 'R'].includes(o.what)) { c.what = o.what; if (o.what === 'best') { one('p', ['r', 'k', 'd', 'c', 'T'], 1); if (Array.isArray(o.m)) c.m = o.m.filter((x) => SO_MID.has(x)).slice(0, 6); if (o.less) c.less = 1; if (o.one) c.one = 1; } break; } id('id', 1, 1); one('what', ['V', 'A', 'C', 'h', 'w', 'l', 'r', 'size'], 1);
    }
    for (const k of ['n']) if (c[k] != null) c[k] = Math.round(c[k]); if (bad) { no(o.do + ' ' + bad); return; }
    if (['copy', 'row', 'ring'].includes(o.do)) { /* the names the copies will have */ const I = c.id === 'all' ? [...ids] : [].concat(c.id), n = o.do === 'copy' ? 2 : c.n; for (let k = 1; k < n; k++) for (const x of I) { if (ids.size >= SG_MAX) break; const b = x.replace(/\d+$/, '').slice(0, 10) || 'p'; let j = 1; while (ids.has(b + j)) j++; ids.add(b + j); } } out.push(c);
  });
  if (ops.length > 60) why.push('ยาวเกิน 60 คำสั่ง'); return { ops: out, why };
}
function soRun(it, ops) {
  const f = it && it.solid ? sgClean(it.solid) : { v: 1, unit: 'cm', parts: [], cw: 0, as: 0.86 }, W = [], T = [], c = soCleanOps(ops, it); W.push(...(c.ops.length ? [] : c.why.length ? ['ทำแบบนั้นไม่ได้'] : [])); let last = '', did = 0; const js = JSON.stringify(f);
  for (const o of c.ops) { const n = W.length; try { const r = SO_DO[o.do](f, o, W, T); if (typeof r === 'string') last = r; else if (o.do === 'new') last = f.parts.length === 1 ? f.parts[0].id : ''; else if (typeof o.id === 'string' && o.id !== 'all' && o.do !== 'del') last = o.id; } catch (e) { W.push('ทำแบบนั้นไม่ได้'); } if (W.length === n) did++; if (!Array.isArray(f.parts)) f.parts = []; }
  const data = sgClean(f), same = JSON.stringify(data) === js, why = [...new Set(W)], w = Math.round((it && it.w) || 400); let svg = ''; if (typeof slStill === 'function') svg = slStill(data, w, it && it.fr);
  return { data, svg, said: (T.concat(why)[0] || ''), why, same, last: soAt(data, last) >= 0 ? last : '', did };
}

/* ---------- what can be meant ---------- */
function soThings(it) {
  const f = sgClean(it.solid), n = {}, tot = {}; f.parts.forEach((q) => { const r = soRole(q.id) || sgName(q); tot[r] = (tot[r] || 0) + 1; });
  return f.parts.map((q) => { const r = soRole(q.id), nm = r ? SO_ROLE[r][SO_ROLE[r].length > 2 ? 1 : 0].replace(/โต๊ะ|เก้าอี้/, (m) => (r === 'top' ? m : '')) || SO_ROLE[r][0] : sgName(q), k = r || nm; n[k] = (n[k] || 0) + 1; const B = soBody(q).bb, o = { id: q.id, name: nm + (tot[k] > 1 ? SO_NB + n[k] : ''), words: (r ? SO_ROLE[r].slice(0, -1) : []).concat(sgName(q)), at: q.at.map((v) => Math.round(v * 100) / 100), size: [0, 1, 2].map((i) => Math.round((B[1][i] - B[0][i]) * 100) / 100), k: q.k, note: 'สี' + soHue(q.c) + (q.m ? ' ' + q.m : '') }; for (const s of SGK[q.k].s(q)) o[s[0]] = Math.round(sgGet(q, s[0]) * 100) / 100; return o; });
}
/* where each stands in the picture, 0 to 1 of its width and height */
function soSpots(it) { if (typeof slReady !== 'function') return {}; const f = sgClean(it.solid), w = it.w || 400, h = Math.round(w * f.as), o = slReady(f, 24), v = slView(f.view || SL_CAM, o.C, slFit(o, w, h), w, h), out = {}; f.parts.forEach((q, i) => { const p = v.to(soMidOf(o.L[i].bb)); out[q.id] = [p[0] / w, p[1] / h]; }); return out; }

/* ---------- words become commands (Thai or English, on the device) ----------
   soNorm makes one line without spaces out of what was typed or heard: numbers in words become <12|cm>, the usual slips of a Thai
   recognizer are mended. A sentence is cut into clauses; each reader takes the words it understands out of its clause, and only when
   nothing but small talk words is left is the order sure. What is a question or a story is null: it is talk */
const SO_DIG = { ศูนย์: 0, หนึ่ง: 1, นึง: 1, เอ็ด: 1, สอง: 2, ยี่: 2, สาม: 3, สี่: 4, ห้า: 5, หก: 6, เจ็ด: 7, แปด: 8, เก้า: 9 }, SO_DW = 'ศูนย์(?!กลาง)|หนึ่ง|นึง|เอ็ด|สอง|ยี่(?=สิบ)|สาม(?!ารถ)|สี่|ห้า(?![มง])|หก(?!ล้ม)|เจ็ด|แปด|เก้า(?!อี้)';
const SO_UW = [['%', 'เปอร์เซ็นต์|เปอร์เซนต์|เปอเซ็น|เปอร์เซ็น|percent|%'], ['mm', 'มิลลิเมตร|มิลลิเมต|มิลิเมตร|มิลลิ|มิล|มม\\.?|millimet(?:er|re)s?|mm'], ['cm', 'เซนติเมตร|เซ็นติเมตร|เซนติเมต|เซ็นติเมต|เซนต์ติเมตร|เซ็นต์ติเมตร|เซ็นต์|เซนต์|เซ็น|เซน|ซม\\.?|centimet(?:er|re)s?|cm'], ['m', 'เมตร|เมต(?!า)|ม\\.|met(?:er|re)s?|m(?![a-z])'], ['นิ้ว', 'นิ้ว|นิว|inch(?:es)?|in(?![a-z])'], ['ft', 'ฟุต|feet|foot|ft'], ['°', 'องศา|degrees?|deg|°'], ['x', 'เท่าตัว|เท่า(?!กั[นบ]|เดิม|ไ|ที่|นี้|นั้น)|times|x(?![a-z0-9])'], ['หน่วย', 'หน่วย|units?']];
const SO_TO = { cm: 1, m: 100, mm: 0.1, 'นิ้ว': 2.54, ft: 30.48 }, SO_N = '<(-?\\d+(?:\\.\\d+)?)\\|([^>]*)>', SO_NQ = '<-?\\d+(?:\\.\\d+)?\\|[^>]*>';
/* the few English orders are first said in Thai words */
const SO_EN = [[/\b(?:please|can you|could you|let'?s|just|the|its|it is|it'?s|a bit of)\b/g, ' '], [/\bhollow cylinder\b/g, 'ทรงกระบอกกลวง'], [/\b(?:make it|make this|turn it into|turn it|make)(?=\s+(?:red|orange|yellow|green|blue|purple|pink|brown|gr[ae]y|black|white|gold|silver|cream|teal))/g, 'เปลี่ยนเป็น'], [/\bturn it upside down\b/g, 'พลิกคว่ำ'], [/\b(?:rotate|turn|spin)\b/g, 'หมุน'], [/\btilt\b/g, 'เอียง'], [/\b(?:make|create|build|draw)\b(?=\s+(?:an?\s|\d))/g, 'สร้าง'], [/\b(?:make it|make this|make)\b/g, 'ทำให้'], [/\b(?:put|place|add|insert)\b/g, 'วาง'], [/\b(?:remove|delete|take away)\b/g, 'ลบ'], [/\b(?:drill|cut|make|bore)\b(?=[^.]*\bholes?\b)/g, 'เจาะ'], [/\bholes?\b/g, 'รู'], [/\bhollow\b/g, 'กลวง'], [/\bwalls?\b(?=[^.]*(?:thick|\d))/g, 'ผนัง'], [/\bthrough\b/g, 'ทะลุ'], [/\b(?:on top of|on top|on(?= (?:it|box|cylinder|cube|table)))\b/g, 'บน'], [/\bnext to|beside\b/g, 'ข้าง'], [/\bmove\b/g, 'ย้าย'], [/\bpaint\b/g, 'ทาสี'], [/\bcop(?:y|ies)|duplicate\b/g, 'ทำสำเนา'],
  [/\b(?:in the|at the|in)? ?(?:middle|cent(?:er|re))\b/g, 'ตรงกลาง'], [/\bto the right|right\b/g, 'ทางขวา'], [/\bto the left|left\b/g, 'ทางซ้าย'], [/\bup\b/g, 'ขึ้น'], [/\bdown\b/g, 'ลง'], [/\bfront view\b/g, 'ดูด้านหน้า'], [/\btop view\b/g, 'ดูด้านบน'], [/\bside view\b/g, 'ดูด้านข้าง'], [/\b(?:show )?cross ?section\b/g, 'ผ่าดูข้างใน'], [/\b(?:unfold|show net|net)\b/g, 'คลี่ออก'], [/\bopen box\b/g, 'กล่องเปิดฝา'], [/\b(?:transparent|see[- ]through|clear)\b/g, 'โปร่งใส'], [/\btwice\b/g, '<2|x>'], [/\bhalf\b/g, '<0.5|x>'], [/\btaller\b/g, 'สูงขึ้น'], [/\bshorter\b/g, 'เตี้ยลง'], [/\bwider\b/g, 'กว้างขึ้น'], [/\bnarrower\b/g, 'แคบลง'], [/\blonger\b/g, 'ยาวขึ้น'], [/\bthicker\b/g, 'หนาขึ้น'], [/\bthinner\b/g, 'บางลง'], [/\b(?:bigger|larger)\b/g, 'ใหญ่ขึ้น'], [/\bsmaller\b/g, 'เล็กลง']];
const SO_EAD = [['tall|high|height', 'สูง'], ['wide|width|across', 'กว้าง'], ['long|length', 'ยาว'], ['deep|depth', 'ลึก'], ['thick', 'หนา'], ['radius', 'รัศมี'], ['diameter', 'เส้นผ่านศูนย์กลาง']];
function soNorm(text) {
  let s = ' ' + String(text || '').replace(/[<>]/g, ' ').replace(/[๐-๙]/g, (c) => c.charCodeAt(0) - 3664).replace(/[\u200b-\u200f\u2060]/g, '').replace(/[\u00A0\s]+/g, ' ').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/[×✕]/g, ' x ').replace(/(\d)\s*[xX]\s*(?=\d)/g, '$1คูณ').replace(/°/g, ' องศา ').toLowerCase() + ' '; s = s.replace(/ๆ/g, ' ').replace(/ํา/g, 'ำ').replace(/เเ/g, 'แ');
  if (/[a-z]{3}/.test(s) && !/[ก-๙]{3}/.test(s)) { for (const [a, b] of SO_EN) s = s.replace(a, ' ' + b + ' '); const num = '(\\d+(?:\\.\\d+)?(?: ?(?:cm|mm|m|centimet(?:er|re)s?|millimet(?:er|re)s?|met(?:er|re)s?|inch(?:es)?|ft|feet))?|<[^>]*>)'; s = s.replace(/\s+/g, ' '); const dims = SO_EAD.map((x) => x[0]).join('|'), post = s.search(new RegExp(num + '[ -]?(?:in )?(?:' + dims + ')\\b')), pre = s.search(new RegExp('\\b(?:' + dims + ')\\b (?:of |is |to |= ?)?' + num)), after = post >= 0 && (pre < 0 || post < pre); for (const [e, t] of SO_EAD) { if (!after) s = s.replace(new RegExp('\\b(?:' + e + ')\\b (?:of |is |to |= ?)?' + num, 'g'), ' ' + t + ' $1 '); s = s.replace(new RegExp(num + '[ -]?(?:in )?(?:' + e + ')\\b', 'g'), ' ' + t + ' $1 '); } for (const [n, , e] of SO_COL) s = s.replace(new RegExp('\\b(?:' + e + ')\\b', 'g'), ' สี' + n + ' '); for (const [id, th, , e] of SO_MAT) s = s.replace(new RegExp('\\b(?:' + e + ')\\b', 'g'), ' ' + th.split('|').filter((x) => !/[()?]/.test(x))[0] + ' '); for (const k in SO_MAKE) s = s.replace(new RegExp('\\b(?:' + SO_MAKE[k].en + ')\\b', 'g'), ' ' + (k === 'table' && /\bround\b/.test(s) ? 'โต๊ะกลม' : SO_MAKE[k].w.split('|').pop() === 'แก้ว' ? 'แก้วน้ำ' : k === 'shelf' ? 'ชั้นวางของ' : k === 'tray' ? 'กล่องเปิดฝา' : k === 'stool' ? 'สตูล' : SO_MAKE[k].th) + ' '); for (const [e, t] of [['cylinder', 'ทรงกระบอก'], ['cone', 'กรวย'], ['sphere|ball', 'ทรงกลม'], ['cube', 'ลูกบาศก์'], ['box|cuboid|block', 'กล่อง'], ['pyramid', 'พีระมิด'], ['tube|pipe', 'ท่อ'], ['square', 'สี่เหลี่ยม'], ['legs?', 'ขา'], ['by|percent more', 'อีก'], ['and then|then', 'แล้ว'], ['and', 'และ'], ['with|of|to|at|an?|is|for|in|me|this|it|that|on', ' ']]) s = s.replace(new RegExp('\\b(?:' + e + ')\\b', 'g'), ' ' + t + ' '); }
  /* the slips of a recognizer */
  for (const [a, b] of [[/ปิรามิด|พีรามิด|ปีรามิด|พิรามิด|ปีระมิด|พีระมิท|ปิระมิด/g, 'พีระมิด'], [/(?:ทรง|ทง|ธง|ตรง)?\s?(?:กะบอก|กระบอก)/g, 'ทรงกระบอก'], [/ลูกบาท|ลูกบาด|ลูกบาส(?!เก)|ลูกบาศ(?!ก์)/g, 'ลูกบาศก์'], [/(วาง|ใส่|เพิ่ม|เอา|ต่อ|เติม|ทรง|ลบ|สร้าง|ทำ|สวม)\s?(?:กล้วย|กวย|กรวด|กลวย)/g, '$1กรวย'], [/กล่องสี่เหลี่ยม|กร่อง|ก่อง(?=\s|$|สี|ไว้|บน)/g, 'กล่อง'], [/ทรงกลม|ลูกกลม|ซงกลม|ทงกลม/g, 'ทรงกลม'], [/แจ๊กกัน|แจ้กัน|แจ๊กัน|แจกัญ/g, 'แจกัน'], [/เจอะ(?=รู|\s?รู)|เจาะลู|จอดรู/g, (m) => (/ลู|จอด/.test(m) ? 'เจาะรู' : 'เจาะ')], [/บรรได|บันใด/g, 'บันได'], [/เก้าอี(?!้)|เก้าอี๊/g, 'เก้าอี้'], [/โต๊(?!ะ)|โตะ|โต้ะ/g, 'โต๊ะ'], [/องศ์ษา|องค์ศา|องสา|อง\sศา/g, 'องศา'], [/รัสมี|รัดสมี|ลัดสมี|รัศหมี/g, 'รัศมี'], [/ศูนกลาง|สูนย์กลาง|ศูนย์กาง/g, 'ศูนย์กลาง'], [/แดงๆ/g, 'แดง'], [/สีเคียว/g, 'สีเขียว'], [/กวาง(?=\s?(?:<|\d|ขึ้น|เป็น))/g, 'กว้าง'], [/ยาวน์/g, 'ยาว'], [/หมุ่น|หมุณ/g, 'หมุน'], [/ทะลุ๊|ทลุ/g, 'ทะลุ']]) s = s.replace(a, b);
  s = s.replace(/(สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ)\s?เหลี่ยม/g, (m, a) => '{' + (a === 'สิบ' ? 10 : SO_DIG[a]) + '}').replace(/(\d+)\s?เหลี่ยม/g, '{$1}').replace(/ครึ่ง\s?(?:หนึ่ง|นึง|เดียว)/g, '<0.5|x>').replace(/ครึ่งวงกลม|ทรงครึ่ง/g, 'ซีกกลม');
  const U = SO_UW.map((u) => u[1]).join('|'), unit = (w) => { for (const [k, r] of SO_UW) if (new RegExp('^(?:' + r + ')$').test(w)) return k; return ''; };
  /* sound-alikes of digits, only right before a unit */
  s = s.replace(new RegExp('(สูง|กว้าง|ยาว|หนา|ลึก|เป็น|อีก|รัศมี|ขึ้น|ลง|เหลือ|รู|ขวา|ซ้าย|สิบ)\\s?(สี|ห่า|หา|ก้าว|เก่า|ซอง|ซาม|เจ็บ|แปล|ซิบ|หก|หนึ้ง)\\s?(?=(?:' + U + '))', 'g'), (m, a, b) => a + { สี: 'สี่', ห่า: 'ห้า', หา: 'ห้า', ก้าว: 'เก้า', เก่า: 'เก้า', ซอง: 'สอง', ซาม: 'สาม', เจ็บ: 'เจ็ด', แปล: 'แปด', ซิบ: 'สิบ', หก: 'หก', หนึ้ง: 'หนึ่ง' }[b]);
  /* numbers in words */
  const W = '(?:' + SO_DW + ')', T = '(?:(?:' + W + '\\s?)?สิบ(?:\\s?' + W + ')?|' + W + ')', big = '(?:(?:' + W + '|\\d+)\\s?พัน(?!ธ)(?:\\s?' + W + '\\s?ร้อย)?(?:\\s?' + T + ')?|(?:(?:' + W + '|\\d+)\\s?)?ร้อย(?:\\s?' + T + ')?|' + T + ')';
  const val = (w) => { w = w.replace(/\s/g, ''); let v = 0, m = /^(.*?)พัน/.exec(w); if (m) { v += 1000 * (/\d/.test(m[1]) ? +m[1] : SO_DIG[m[1]]); w = w.slice(m[0].length); } m = /^(.*?)ร้อย/.exec(w); if (m) { v += 100 * (m[1] ? (/\d/.test(m[1]) ? +m[1] : SO_DIG[m[1]]) : 1); w = w.slice(m[0].length); } m = /^(.*?)สิบ/.exec(w); if (m) { v += 10 * (m[1] ? SO_DIG[m[1]] : 1); w = w.slice(m[0].length); } if (w) v += SO_DIG[w] || 0; return v; };
  s = s.replace(new RegExp(big + '(?:\\s?จุด\\s?(?:' + W + '\\s?)+)?', 'g'), (m) => { const [a, b] = m.split('จุด'); let v = String(val(a)); if (b) { const d = b.replace(/\s/g, '').match(new RegExp(W, 'g')) || []; v += '.' + d.map((x) => SO_DIG[x]).join(''); } return ' ' + v + ' '; });
  s = s.replace(/(\d)\s?จุด\s?(\d+)/g, '$1.$2'); s = s.replace(new RegExp('(<[^>]*>)|(\\d+(?:\\.\\d+)?)\\s*(' + U + ')?', 'g'), (m, k, n, u) => (k || '<' + n + '|' + (u ? unit(u) : '') + '>')).replace(/\{<(\d+)\|>\}/g, '{$1}');
  s = s.replace(/\s+/g, '').replace(/;/g, 'แล้ว').replace(/(\d)\.(?=\d)/g, '$1\u0001').replace(/[,.!"'“”()]+/g, '').replace(/\u0001/g, '.').replace(new RegExp('ครึ่ง(' + SO_UW.slice(1, 5).map((u) => u[1]).join('|') + ')'), (m, u) => '<0.5|' + unit(u) + '>');
  /* หนึ่งเมตรยี่สิบ, เมตรครึ่ง, สองเซนครึ่ง */
  s = s.replace(/(^|[^ก-๙<|>a-z]|ยาว|สูง|กว้าง|เป็น|อีก|ลึก|ขึ้น|ลง|เหลือ)(เมตร|นิ้ว|เซน|เซ็น)ครึ่ง/g, (m, a, u) => a + '<1.5|' + unit(u) + '>').replace(/<(\d+)\|m><(\d{1,2})\|(cm)?>/g, (m, a, b) => '<' + +(+a + +b / (b.length === 1 && !/cm/.test(m) ? 10 : 100)).toFixed(3) + '|m>').replace(/<(\d+(?:\.\d+)?)\|([^>]*)>ครึ่ง/g, (m, a, u) => '<' + (+a + 0.5) + '|' + u + '>').replace(new RegExp('<(\\d+(?:\\.\\d+)?)\\|><0\\.5\\|x>', 'g'), '<$1|>');
  return s;
}

/* kinds as they are said -> what is made */
const SO_KIND = [['tube', 'ทรงกระบอกกลวง|ท่อกลม|ท่อ|หลอด'], ['frus', 'กรวย(?:ยอด)?ตัด'], ['cyl', 'ทรงกระบอก|แท่งกลม|เสากลม|เสา|จานกลม'], ['cone', '(?:ทรง)?กรวย(?:กลม)?|โคน'], ['sph', 'ทรงกลม|ลูกบอล|ลูกแก้ว|บอล'], ['cube', '(?:ทรง)?ลูกบาศก์|ลูกเต๋า'], ['plate', 'แผ่น(?:สี่เหลี่ยม|\\{4\\})?|กระดาน'], ['pyr', '(?:ทรง)?พีระมิด(?:ฐาน)?(?:รูป)?(?:\\{(\\d+)\\})?(?:จัตุรัส|ด้านเท่า)?'], ['prism', '(?:แท่ง)?ปริซึม(?:ฐาน)?(?:รูป)?(?:\\{(\\d+)\\})?(?:ด้านเท่า)?|(?:แท่ง|เสา)\\{([35-9]|1[0-2])\\}'], ['box', 'กล่อง(?:\\{4\\})?|(?:ทรง|แท่ง|เสา)\\{4\\}(?:มุมฉาก|ผืนผ้า)?|บล็อก|บล็อค|ก้อน\\{4\\}']];
const SO_KRE = SO_KIND.map(([k, r]) => [k, new RegExp(r), new RegExp('^(?:' + r + ')')]);
const SO_CRE = (() => { const n = SO_COL.map((x) => x[0]).sort((a, b) => b.length - a.length).join('|'); return { n, any: new RegExp('สี(' + n + ')(อ่อน|เข้ม|สด)?') }; })(), soColHex = (n, m) => { const h = SO_COL.find((x) => x[0] === n)[1]; return m === 'อ่อน' ? soMix(h, '#FFFFFF', 0.45) : m === 'เข้ม' ? soMix(h, '#1B222C', 0.35) : h; };
const SO_MRE = SO_MAT.map(([id, th]) => [id, new RegExp(th)]), SO_FRE = SO_FIN.map(([id, th]) => [id, new RegExp(th)]);
/* words that carry no order by themselves; what is left besides them makes an order unsure */
const SO_FILL = new RegExp('ให้มีขนาด|ให้หน่อย|ให้ที|หน่อย|ช่วย|รบกวน|ขอให้|ขอ|ลอง|เอาเป็น|เอา|ทำให้|ทำเป็น|ทำ|ปรับให้|ปรับ|เปลี่ยนให้|เปลี่ยน|แก้ให้|แก้|ให้มัน|ให้|เป็น|มัน|ตัวนี้|อันนี้|ชิ้นนี้|นี้|ตรงนี้|ของ|ทั้งหมด|ทั้งอัน|ทั้งชิ้น|ทุกชิ้น|ทุกอัน|ทุก|ขนาด|ความ|ตรง|ที่|มี|ด้วย|แบบ|จาก|เดิม|ไป|มา|ไว้|อยู่|ออก|ซัก|สัก|อัน|ชิ้น|ตัว|แท่ง|ลูก|ใบ|หลัง|ดู|ผิว|สี|ทาง|ด้าน|โดย|เท่ากับ|เท่า|ประมาณ|พอดี|นะ|ครับ|คับ|ค่ะ|คะ|จ้ะ|จ้า|จ๊ะ|สิ|ซิ|ที|เลย|กว่า|อีก|ใหม่|โมเดล|แบบจำลอง|รูปทรง|ทรง|รูป|ละ|และ|กับ|ก็|แล้ว|พวก|สำหรับ|<1\\|>', 'g');
const soLeft = (s) => s.replace(SO_FILL, '').replace(/[\s?.=x-]+/g, '');
const SO_TALK = /โลก|ทำไม|อะไร|ยังไง|อย่างไร|ไหน|หรือเปล่า|หรือยัง|หรือป่าว|รึ(?:เปล่า|ยัง|ป่าว)|ใคร|เมื่อไ|หมายถึง|หมายความ|แปลว่า|คือ|สมมติ|สมมุติ|ถ้า|เพราะ|เมื่อวาน|เมื่อกี้|เมื่อก่อน|พรุ่งนี้|วันก่อน|เคย|ครูบอก|เพื่อน(?!ช่วย)|เขา|แม่|พ่อ(?!ค้า)|น้อง|ฉัน|ผม(?!ขอ)|หนู|เรา|กำลัง|อย่าเพิ่ง|อย่า|ไม่ต้อง|ไม่อยาก|ไม่ได้|ไม่ชอบ|ไม่(?=[ก-๙]*(?:เจาะ|หมุน|ทำ))|ชอบ|เรียกว่า|เรียกว่า|ต่างกัน|เหมือนกัน|เปรียบ|อธิบาย|สอน|บอกวิธี|วิธี|สูตร|ทฤษฎี|นิยาม|ตัวอย่าง|ในชีวิต|ซื้อ|ขาย|ราคา|บาท|สวยจัง|เก่ง|ดีจัง|น่ารักจัง|จังเลย|มากเลย|ชะมัด|เหรอ|หรอ|เนอะ|นี่นา|ใช่ไหม|จริงไหม|\bwhy\b|\bwhat\b|\bhow\b|\bwho\b|\bwhen\b/;
/* things of the page that are not ours */
const SO_PAGE = /การบ้าน|ข้อสอบ|รูปที่|รูปแรก|รูปสุดท้าย|นาที|ชั่วโมง|ไฮไล|เส้น(?!ผ่า|บอก|รอบ)|หัวข้อ|ข้อ<|คำว่า|^ทำซ้ำ(?:อีก(?:ครั้ง|ที)?)?$|^ย้ายหน้า$|ข้อความ|ตัวหนังสือ|ตัวอักษร|ลายมือ|กราฟ|วิดีโอ|ตาราง|หน้า(?=นี้|ถัดไป|ก่อน|ใหม่|ที่|<|กระดาษ|แรก|สุดท้าย)|สมุด|โจทย์|ปากกา|ยางลบ|ไฮไลท์|เส้นที่เขียน|รูปภาพ|รูปถ่าย|ภาพ|กระดาษ(?=เส้น|เปล่า)|เลิกทำ|ทำซ้ำอีกครั้ง|พื้นหลัง|จอ|แผ่น(?=งาน|คำสั่ง)|เสียง|เพลง|เตือน/;
const SO_TELL = [['C', /ความจุ|จุได้|จุน้ำ|ใส่น้ำได้/], ['V', /ปริมาตร|volume/], ['A', /พื้นที่ผิว|surface/], ['r', /รัศมี/], ['h', /สูง|height/], ['l', /ยาว/], ['w', /กว้าง/], ['size', /ขนาด|ใหญ่/]];
const SO_LIKE = new RegExp('เท่า(?:ไร|ไหร่|ไหร|ไหล่|รัย|ไห)|กี่');
const SO_SIZE = [['d', 'เส้นผ่านศูนย์กลาง|เส้นผ่าศูนย์กลาง|เส้นผ่านสูนย์กลาง|เส้นผ่าน', 1], ['r2', 'รัศมี(?:ปาก|ด้านบน|บน)|ปากกว้าง|ปาก(?=[ก-๙]*<)', 1], ['ri', 'รัศมี(?:ด้าน)?ใน|รูกว้าง', 1], ['r', 'รัศมี', 1], ['a', 'ด้านละ|ด้านฐาน|ฐานยาว|ฐานกว้าง|ฐาน', 1], ['h', 'ความสูง|สูง|เตี้ย|เตี๊ย', 1], ['w', 'ความกว้าง|กว้าง|แคบ', 1], ['l', 'ความยาว|ยาว|สั้น', 1], ['x', 'ความลึก|ลึก|ตื้น', 1], ['t', 'ความหนา|หนา|บาง(?!ชิ้น|อัน)', 1], ['all', 'ขนาด|ใหญ่|โต(?!๊)|เล็ก|ย่อ|ขยาย', 1]], SO_LESS = /เตี้ย|แคบ|สั้น|ตื้น|บาง|เล็ก|ย่อ|น้อย|ลด|ลง/;

/* one clause: s what is left of it; take cuts out what a reader understands */
class SoSay {
  constructor(s, f, sel) { this.s = s; this.f = f; this.sel = sel; this.sure = true; this.u = f.unit; this.ops = []; this.ask = null; }
  has(re) { return re.test(this.s); }
  take(re) { const m = (typeof re === 'string' ? new RegExp(re) : re).exec(this.s); if (!m) return null; this.s = this.s.slice(0, m.index) + this.s.slice(m.index + m[0].length); return m; }
  /* a length in the unit of the figure */
  len(v, u) { v = +v; if (!u || u === 'หน่วย') return v; this.said = this.said || u; const a = SO_TO[u], b = SO_TO[this.u]; return a && b ? +(v * a / b).toPrecision(9) : v; }
  colour() { const m = this.take(new RegExp('(?:ให้)?(?:เป็น)?(?:โทน)?สี(' + SO_CRE.n + ')(อ่อน|เข้ม|สด)?')) || this.take(new RegExp('(?:เป็น)(?:โทน)?(' + SO_CRE.n + ')(อ่อน|เข้ม|สด)?(?=$|[^ก-๙]|ให้|แล้ว|นะ|หน่อย|เลย|ครับ|ค่ะ|ด้าน|เงา|แบบ)')); return m ? soColHex(m[1], m[2]) : ''; }
  matter() { let m = '', f = ''; for (const [id, re] of SO_FRE) { if (/^(satin|matte|gloss)$/.test(f) ) break; const x = re.exec(this.s); if (x && !(id === 'pencil' && /สีไม้(?:สัก|สน|อัด|ไผ่|โอ|วอล)/.test(this.s))) { this.s = this.s.replace(re, /^สี(?!สเปรย์)/.test(x[0]) ? 'สี' : ''); f = f || id; if (id !== 'spray' && id !== 'acrylic') continue; } } for (const [id, re] of SO_MRE) { const x = re.exec(this.s); if (x) { this.s = this.s.replace(re, ''); this.s = this.s.replace(/ลาย(?=$|[^ก-๙])/, ''); m = id; break; } } return m || f ? (m || 'keep') + (f ? '/' + f : '') : ''; }
  /* which part: { ids } | { ask } | { none }. def what is meant when nothing is said: 'sel' or 'all' */
  aim(def, fit) {
    const P = this.f.parts; let L = null, m, named = false, many = false; const F = fit || (() => true);
    if (this.take(/ทั้งหมด|ทุกชิ้น|ทุกอัน|ทุกส่วน|ทั้งอัน|ทั้งชิ้น|ทั้งตัว|ทั้งรูป|ทั้งโมเดล/)) return { ids: P.map((q) => q.id), all: true, named: true };
    if (this.take(/ทั้ง<\d+\|>|ทุก/)) many = true; for (const r in SO_ROLE) { if (!P.some((q) => soRole(q.id) === r)) continue; const re = new RegExp(SO_ROLE[r].slice(0, -1).join('|')); if ((m = re.exec(this.s)) && !(r === 'base' && /ฐาน[^ก-๙]*</.test(this.s))) { this.s = this.s.replace(re, ''); L = P.filter((q) => soRole(q.id) === r); named = true; many = true; if (r === 'top') this.take(/โต๊ะ/); break; } }
    if (!L) for (const [k, re] of SO_KRE) { if (!(m = re.exec(this.s))) continue; const w = { frus: 'cone', tube: 'cyl', cube: 'box', plate: 'box' }[k] || k; let C = P.filter((q) => soFam(q) === w); if (k === 'cube') { const c = C.filter((q) => q.k === 'box' && q.l === q.w && q.w === q.h); if (c.length) C = c; } if (k === 'tube') { const c = C.filter((q) => q.k === 'tube'); if (c.length) C = c; } if (k === 'plate') { const c = C.filter((q) => { const z = [q.l || q.by, q.w || q.bx, q.h].sort((a, b) => a - b); return z[0] < 0.3 * z[1]; }); if (c.length) C = c; } this.s = this.s.replace(re, ''); if (!C.length) return { none: true }; L = C; named = true; break; }
    if (!L) for (const k in SO_MAKE) { if ((m = new RegExp(SO_MAKE[k].w).exec(this.s)) && P.length) { const roles = new Set(P.map((q) => soRole(q.id))); this.s = this.s.replace(m[0], ''); if (P.length > 1 && !roles.has('')) return { ids: P.map((q) => q.id), all: true, named: true }; if (P.length === 1) return { ids: [P[0].id], named: true }; return { none: true }; } }
    const base = L || P; if ((m = this.take(new RegExp('(?:อัน|ตัว|ชิ้น|ลูก)?(?:ที่(?:เป็น)?)?สี(' + SO_CRE.n + ')(?:อ่อน|เข้ม|สด)?')))) { const C = base.filter((q) => soHue(q.c) === m[1]); if (!C.length) return { none: true }; L = C; named = true; }
    if ((m = this.take(/(?:อัน|ตัว|ชิ้น|ลูก)?(?:ที่)?(?:อยู่)?(?:ข้าง|ด้าน|ทาง)?(บนสุด|ล่างสุด|ซ้ายสุด|ขวาสุด|หน้าสุด|หลังสุด|ใหญ่(?:ที่)?สุด|เล็ก(?:ที่)?สุด)|(?:อัน|ตัว|ชิ้น|ลูก)(?:ที่อยู่)?(?:ข้าง|ด้าน|ทาง)?(บน|ล่าง|ซ้าย|ขวา|หน้า|หลัง|ใหญ่|เล็ก|กลาง)(?!ขึ้น|ลง)/))) { const w = m[1] || m[2], B = new Map((L || P).map((q) => [q.id, soBody(q).bb])), c = (q, i) => (B.get(q.id)[0][i] + B.get(q.id)[1][i]) / 2, vol = (q) => [0, 1, 2].reduce((s, i) => s * (B.get(q.id)[1][i] - B.get(q.id)[0][i]), 1), g = /บน/.test(w) ? (q) => -B.get(q.id)[1][2] : /ล่าง/.test(w) ? (q) => c(q, 2) : /ซ้าย/.test(w) ? (q) => c(q, 1) : /ขวา/.test(w) ? (q) => -c(q, 1) : /หน้า/.test(w) ? (q) => -c(q, 0) : /หลัง/.test(w) ? (q) => c(q, 0) : /ใหญ่/.test(w) ? (q) => -vol(q) : /เล็ก/.test(w) ? vol : (q) => { const b = soBox(P), k = soMidOf(b); return Math.hypot(c(q, 0) - k[0], c(q, 1) - k[1]); }; L = [(L || P).slice().sort((a, b) => g(a) - g(b))[0]]; named = true; }
    if ((m = this.take(/(?:อัน|ตัว|ชิ้น|ลูก)?ที่<(\d+)\|>|(?:อัน|ตัว|ชิ้น)(แรก|สุดท้าย)/))) { const A = L || P, q = m[1] ? A[+m[1] - 1] : m[2] === 'แรก' ? A[0] : A[A.length - 1]; if (!q) return { none: true }; L = [q]; named = true; }
    const sel = P.find((q) => q.id === this.sel); if (L) { if (this.take(/อันนี้|ตัวนี้|ชิ้นนี้|นี้/) && sel && L.includes(sel)) return { ids: [sel.id], named }; const G = L.filter(F); if (G.length) L = G; if (L.length === 1 || many) return { ids: L.map((q) => q.id), named }; if (sel && L.includes(sel)) return { ids: [sel.id], named }; return { ask: L.map((q) => q.id), named }; }
    if (P.length === 1) return { ids: [P[0].id] }; if (sel && (def === 'sel' || this.has(/อันนี้|ตัวนี้|ชิ้นนี้|มัน/))) return { ids: [sel.id] }; if (this.has(/อันนี้|ตัวนี้|ชิ้นนี้/)) return { ask: P.map((q) => q.id) }; if (def === 'all' || def === 'sel') return { ids: P.map((q) => q.id), all: true }; const G = P.filter(F); return G.length === 1 ? { ids: [G[0].id] } : { ask: (G.length ? G : P).map((q) => q.id) };
  }
  put(a, o) { if (a.none) return false; if (a.ask) { this.ask = a.ask; o.id = '?'; } else o.id = a.all ? 'all' : a.ids.length === 1 ? a.ids[0] : a.ids; this.ops.push(o); return true; }
  /* sizes with a number: for something new, or for what there is */
  sizes(neu) {
    const out = [], both = this.has(/ลึก/) && this.has(/กว้าง/) && !this.has(/ยาว/); let m;
    if ((m = this.take(new RegExp('(?:ขนาด)?' + SO_N + '(?:x|คูณ|<x>)' + SO_N + '(?:(?:x|คูณ)' + SO_N + ')?')))) { const u = m[6] || m[4] || m[2], v = [m[1], m[3], m[5]].filter(Boolean).map((x) => this.len(x, u)); out.push({ key: 'w', to: v[0] }, { key: 'l', to: v[1] }); if (v[2]) out.push({ key: 'h', to: v[2] }); }
    for (const [k, w] of SO_SIZE) {
      if (neu && k === 'all') continue; const re = new RegExp('(เพิ่ม|ลด|ขยาย|ย่อ|ปรับ)?(' + w + ')((?:ขึ้น|ลง|เป็น|เหลือ|ให้|ได้|อีก|กว่า|ไป|ออก|เดิม|นี้|เพิ่ม|น้อย|มาก|แค่|เพียง|ประมาณ|สัก|ซัก|ของ|มัน|จาก|ทั้งหมด|อยู่|ด้าน|กลาง|ที่|ฐาน|ปาก|รู){0,4})' + SO_N + '(ของเดิม|จากเดิม|ของตอนนี้)?', 'g'), M = re.exec(this.s); if (!M) continue;
      const key = k === 'x' ? 'w' : k === 'w' && both ? 'l' : k, less = SO_LESS.test((M[1] || '') + M[2] + M[3]) && !/ขึ้น/.test(M[3]), n = +M[4], u = M[5], to = /เป็น|เหลือ|ให้|แค่|เพียง/.test(M[3]) || (!/ขึ้น|ลง|อีก|เพิ่ม|กว่า/.test(M[3]) && !/เพิ่ม|ลด|ขยาย|ย่อ/.test(M[1] || '')); if (u === '°') continue; this.s = this.s.slice(0, M.index) + this.s.slice(M.index + M[0].length); let o;
      if (u === 'x') o = { key, times: less && n > 1 ? 1 / n : !to && !less && n < 1 ? 1 + n : n }; else if (u === '%') o = { key, times: to ? n / 100 : less ? 1 - n / 100 : 1 + n / 100 }; else if (to) o = { key, to: this.len(n, u) }; else o = { key, by: (less ? -1 : 1) * this.len(n, u) }; if (o.times) o.times = +o.times.toFixed(4); if (o.key === 'all' && o.by != null) { this.sure = false; continue; } out.push(o);
    }
    return out;
  }
}
const SO_SIDE = [['top', /(?:จาก)?(?:ด้าน|ข้าง)บน|จากบน(?:ลงล่าง)?|บนลงล่าง/], ['bottom', /(?:จาก)?(?:ด้าน|ข้าง)(?:ล่าง|ใต้)/], ['front', /(?:จาก)?(?:ด้าน|ข้าง|หน้า)หน้า/], ['back', /(?:จาก)?(?:ด้าน|ข้าง)หลัง/], ['left', /(?:จาก)?(?:ด้าน|ข้าง)(?:ด้าน)?ซ้าย/], ['right', /(?:จาก)?(?:ด้าน|ข้าง)(?:ด้าน)?ขวา|(?:จาก)?ด้านข้าง|ข้างๆ|จากข้าง/]];
const SO_TAIL = '(?:ๆ|ของ(?:มัน|ชิ้นนี้|อันนี้|เดิม))?';
const SO_WHERE = [['in', 'ไว้ข้างใน|ข้างใน|ด้านใน|ใน(?=ทรง|กล่อง|ลูก|ท่อ|กรวย|กลาง)'], ['under', 'ไว้?(?:ข้าง|ด้าน)?(?:ใต้|ล่าง)|(?:ข้าง|ด้าน)(?:ใต้|ล่าง)|ใต้|รองฐาน'], ['left', '(?:ทาง|ด้าน|ข้าง)(?:ด้าน)?ซ้าย(?:มือ)?|ซ้ายมือ'], ['right', '(?:ทาง|ด้าน|ข้าง)(?:ด้าน)?ขวา(?:มือ)?|ขวามือ'], ['back', '(?:ทาง|ด้าน|ข้าง)หลัง'], ['front', '(?:ทาง|ด้าน|ข้าง)หน้า'], ['on', '(?:ไว้|ลง)?(?:ข้าง|ด้าน)บน|บนยอด|ไว้บน|ซ้อนบน|ลงบน|ต่อบน|บน|ยอด'], ['right', 'ข้างกัน|ข้างกับ|ข้าง|ติดกับ|ชิดกับ']];

function soClause(s0, f, sel, ctx) {
  const c = new SoSay(s0, f, sel), P = f.parts, n = P.length, back = (sure) => ({ ops: c.ops, sure: sure !== false && c.sure && !soLeft(c.s), left: soLeft(c.s), ask: c.ask, u: c.said }); let m;
  const verbNew = /^(?:ช่วย|ขอ|ลอง|เอา|อยากได้)*(สร้าง|ทำ(?!ให้)|ขอ|ปั้น|วาด|ออกแบบ|อยากได้|ประกอบ|ต่อ(?=โต๊ะ|เก้าอี้|ตู้|ชั้น|บ้าน))/, off = c.has(/^(?:ช่วย)?(?:เลิก|ปิด|ซ่อน|หยุด|ไม่ต้อง|เอา)/) && c.has(/เลิก|ปิด|ซ่อน|หยุด|ไม่ต้อง|ออก$|ออกไป|ทิ้ง/);
  if (n && /^(?:ช่วย|ขอ|ลอง)*(?:ดู|เปิดดู|โชว์|แสดง)(?:ให้เห็น)?(?:ข้าง|ด้าน)ใน/.test(c.s)) { c.take(/(?:ดู|เปิดดู|โชว์|แสดง)(?:ให้เห็น)?(?:ข้าง|ด้าน)ใน/); c.ops.push({ do: 'cut', dir: 'front' }); return back(); }
  /* the same part as another solid */
  if (n && (m = new RegExp('^(?:ช่วย|ขอ|ลอง)*(?:เปลี่ยน|ทำ|แปลง)(.*?)(?:ให้)?(?:กลาย)?เป็น(' + SO_KIND.map((k) => k[1].replace(/\((?!\?)/g, '(?:')).join('|') + ')(?:แทน)?$').exec(c.s.replace(/(?:หน่อย|นะ|ครับ|ค่ะ|ที|ให้ที)+$/, ''))) && !/ท่อ|หลอด/.test(m[2]) && !/กลวง/.test(m[2])) { const x = SO_KRE.find(([, , re]) => re.test(m[2])), k = x[2].exec(m[2]), t = new SoSay(m[1], f, sel), a = t.aim('sel'); if (a.none || a.all || (a.ids && a.ids.length > 1)) return null; const o = { do: 'kind', k: { cube: 'box', plate: 'box', frus: 'cone', tube: 'tube' }[x[0]] || x[0] }; if (x[0] === 'cube') o.cube = 1; if ((x[0] === 'pyr' || x[0] === 'prism') && (k[1] || k[2])) o.n = +(k[1] || k[2]); c.s = t.s; if (!c.put(a, o)) return null; return back(); }
  /* a way to look */
  if (n && (m = c.take(/(?:ขอดู|ดู|มอง|หันไปดู|หัน|เปลี่ยนมุมมองเป็น|มุมมอง)(?:มัน|จาก|ที่|ทาง|ไปที่|เป็น|ให้เห็น)*(ด้านหน้า|ข้างหน้า|หน้าตรง|ด้านบน|ข้างบน|บนลงล่าง|ด้านล่าง|ข้างล่าง|ข้างใต้|ใต้|ด้านหลัง|ข้างหลัง|ด้านซ้าย|ข้างซ้าย|ด้านขวา|ข้างขวา|ด้านข้าง|ข้างๆ|ข้าง(?=$)|เฉียง|มุมเฉียง|มุมเดิม|สามมิติ|บน(?=$)|หน้า(?=$))/)) && !c.has(/ข้างใน/)) { const w = m[1]; c.ops.push({ do: 'view', v: /บน/.test(w) ? 'top' : /ล่าง|ใต้/.test(w) ? 'bottom' : /หลัง/.test(w) ? 'back' : /ซ้าย/.test(w) ? 'left' : /หน้า/.test(w) ? 'front' : /เฉียง|เดิม|มิติ/.test(w) ? 'iso' : 'right' }); return back(); }
  /* inside, unfolded, numbers, names, the unit */
  if (n && c.has(/ผ่า(?!น)|หน้าตัด|ตัดขวาง|ภาคตัด|ตัดครึ่ง|ตัด(?=ตาม|ที่|แนว)|ระนาบตัด/) && !c.has(/ปรับหน้าตัด|เส้นผ่า/)) { if (off || c.has(/ปิด|เลิก|เอา.*ออก|กลับ/)) { c.take(/(?:เลิก|ปิด|ซ่อน|เอา)?(?:การ)?(?:ผ่า(?:ครึ่ง|ซีก)?|ดู)*(?:หน้าตัด|ตัดขวาง|ภาคตัด|ตัดครึ่ง|ระนาบตัด)?(?:ออก|ทิ้ง|กลับ)?/); c.take(/ปิด|เลิก|ออก|กลับ/); c.ops.push({ do: 'cut', off: 1 }); return back(); } const o = { do: 'cut' }; if ((m = c.take(new RegExp('(?:เอียง|เฉียง|มุม)(?:ทำมุม)?' + SO_N)))) { o.dir = 'slant'; o.deg = +m[1]; } else if (c.take(/เฉียง|เอียง/)) o.dir = 'slant'; else if (c.take(/(?:ตาม)?แนวตั้ง|แนวดิ่ง|ตรงกลางลงมา|จากบนลงล่าง|ผ่าซีก|ข้างใน/)) o.dir = 'front'; else if (c.take(/(?:ตาม)?แนวนอน|แนวราบ|ตัดขวาง/)) o.dir = 'level'; else o.dir = c.has(/ผ่า/) ? 'front' : 'level'; if ((m = c.take(new RegExp('(?:ที่|ตรง)?(?:ระดับ|ความสูง|สูง)(?:จากพื้น)?' + SO_N)))) { o.dir = 'level'; o.z = c.len(m[1], m[2]); } c.take(/(?:ดู|แสดง|โชว์|ขอดู)?(?:ผ่า(?:ครึ่ง|ซีก|กลาง)?|ตัดครึ่ง|ตัด)?(?:ดู|ให้เห็น)?(?:หน้าตัด|ตัดขวาง|ภาคตัด|ข้างใน|<0\.5\|x>|ครึ่ง|ระนาบตัด|ตัด)*/); c.take(/ผ่าครึ่ง|ผ่า|หน้าตัด|ครึ่ง|ข้างใน|แสดง|กลาง|ตรงกลาง|ตาม/); c.ops.push(o); return back(); }
  if (n && c.has(/คลี่|กางออกเป็นแผ่น|พับกลับ/)) { if (off || c.has(/พับกลับ|เลิก/)) { c.take(/เลิกคลี่|พับกลับ(?:เป็นทรง|เหมือนเดิม)?|เลิก|คลี่/); c.take(/คลี่/); c.ops.push({ do: 'net', off: 1 }); return back(); } const half = c.take(/ครึ่งทาง|<0\.5\|x>|นิดหนึ่ง|นิดนึง|นิดเดียว|ครึ่ง/); c.take(/(?:ดู|แสดง|ขอดู)?(?:รูป)?(?:คลี่|กาง)(?:ออก)?(?:เป็นแผ่น)?(?:แบน)?(?:ราบ)?/); const a = c.aim('sel', sgNets); if (!c.put(a.all ? { ask: a.ids } : a, half ? { do: 'net', t: 0.5 } : { do: 'net' })) return null; return back(); }
  if (n && c.has(/ชื่อมุม|ชื่อจุดยอด|ชื่อจุด|ตัวอักษรที่มุม/)) { c.take(/(?:ใส่|ตั้ง|แสดง|บอก|โชว์|ซ่อน|เอา|ลบ|ปิด)?(?:ชื่อมุม|ชื่อจุดยอด|ชื่อจุด|ตัวอักษรที่มุม)(?:ออก)?/); c.ops.push({ do: 'marks', l: off || /ลบ/.test(s0) ? 0 : 1 }); return back(); }
  if (n && (m = c.take(/(แสดง|บอก|โชว์|ซ่อน|เอา|ลบ|ปิด|ใส่)(?:ตัวเลข|ขนาด|ความยาว|เส้นบอก)+(?:ทุกด้าน|กำกับ|ออก|ไว้|ให้ดู)*(?=$|ให้|หน่อย|นะ|ด้วย|ที|ครับ|ค่ะ)/))) { c.ops.push({ do: 'marks', d: /ซ่อน|เอา|ลบ|ปิด/.test(m[1]) ? 0 : 1 }); return back(); }
  if (n && (m = c.take(new RegExp('(?:เปลี่ยน|ใช้|แปลง|ปรับ)?หน่วย(?:วัด)?(?:เป็น|ให้เป็น|ไปเป็น)?(' + SO_UW.slice(1, 5).map((u) => u[1]).join('|') + ')(?:แทน)?')))) { const u = SO_UW.find((x) => new RegExp('^(?:' + x[1] + ')$').test(m[1]))[0]; c.ops.push({ do: 'unit', u }); return back(); }
  /* the figure under a hand: turned, laid, tipped */
  if (n && c.has(/หมุน|เอียง|ตะแคง|วางนอน|จับนอน|นอนลง|ล้มลง|พลิก|คว่ำ|หงาย|ตั้งขึ้น|ตั้งตรง/) && !c.has(/เจาะ/)) {
    const num = c.take(new RegExp('(?:ไป|อีก|สัก|ซัก|มุม|เป็นมุม)?' + SO_N)), deg = num && /°|^$/.test(num[2]) ? +num[1] : num && num[2] === 'x' ? 180 : null; if (num && deg == null) return null; const L = c.take(/ไปทางซ้าย|(?:ทาง|ด้าน|ไป)?ซ้าย|ทวนเข็ม(?:นาฬิกา)?/), R = L ? null : c.take(/ไปทางขวา|(?:ทาง|ด้าน|ไป)?ขวา|ตามเข็ม(?:นาฬิกา)?/), ccw = L && /ทวน/.test(L[0]), cw = R && /ตาม/.test(R[0]), fr = c.take(/(?:ไป)?(?:ข้าง|ด้าน|ทาง)หน้า/), bk = fr ? null : c.take(/(?:ไป)?(?:ข้าง|ด้าน|ทาง)หลัง/); let o;
    if (c.take(/ครึ่งรอบ/)) o = { do: 'turn', ax: 'z', by: 180 }; else if (c.take(/รอบหนึ่ง|<1\|>รอบ|รอบ(?=$)/)) o = null;
    if (c.take(/ตั้งขึ้น|ตั้งตรง/)) o = { do: 'turn', rot: [0, 0, 0] }; else if (c.take(/(?:พลิก)?คว่ำ(?:ลง)?|หงาย(?:ขึ้น)?|พลิก(?:กลับหัว|กลับ)?|กลับหัว/)) { c.take(/กลับหัว|กลับด้าน|ลง/); o = { do: 'turn', ax: 'x', by: 180 }; } else if (c.take(/(?:จับ|วาง)?(?:ให้)?(?:มัน)?(?:ตะแคง|วางนอน|นอนลง|ล้มลง|จับนอน|นอน)(?:ข้าง|ลง)?/)) { o = fr || bk ? { do: 'turn', ax: 'y', by: fr ? 90 : -90 } : { do: 'turn', ax: 'x', by: L ? 90 : -90 }; } else if (c.take(/เอียง(?:ไป|ลง)?/)) { const d = deg == null ? 20 : deg; o = fr || bk ? { do: 'turn', ax: 'y', by: fr ? d : -d } : { do: 'turn', ax: 'x', by: L ? d : -d }; } else if (!o && c.take(/หมุน(?:ไป|รอบตัว|รอบแกน(?:ตั้ง)?)?/)) o = { do: 'turn', ax: 'z', by: (cw ? -1 : ccw ? 1 : L ? -1 : 1) * (deg == null ? 45 : deg) };
    if (!o) return null; c.take(/หมุน/); const a = c.aim('sel'); if (!c.put(a, o)) return null; return back();
  }
  /* holes: sizes of one that is there, or a new one */
  if (n && c.has(/รู|เจาะ|คว้าน|หลุม/) && !c.has(/รูป/)) {
    const had = (q) => q.k === 'tube' || !!q.hs; if (!c.has(/เจาะ|คว้าน|ทำรู(?!ให้)|ทำหลุม(?!ให้)|เพิ่มรู|ใส่รู/)) { if (c.has(/ปิดรู|อุดรู|ลบรู|เอารู.*ออก|ถมรู/)) { c.take(/ปิดรู|อุดรู|ลบรู|เอารู|ถมรู/); c.take(/ออก|ทิ้ง/); if (!c.put(c.aim('sel', had), { do: 'holes', off: 1 })) return null; return back(); } c.take(/ขนาดรู|รู|หลุม/); const Z = c.sizes().concat(soMore(c)); if (Z.length !== 1) return null; const o = { do: 'holes' }; for (const k of ['to', 'by', 'times']) if (Z[0][k] != null) o[k] = Z[0][k]; if (Z[0].key === 'r') { if (o.to) o.to *= 2; if (o.by) o.by *= 2; } if (!P.some(had)) return null; if (!c.put(c.aim('sel', had), o)) return null; return back(); }
    const o = { do: 'hole' }, pocket = c.has(/หลุม/), thru = c.take(/(?:ให้)?ทะลุ(?:ถึงกัน|ไปเลย|ลงไป)?/); if (c.take(/\{4\}(?:จัตุรัส|ผืนผ้า)?|จัตุรัส/)) o.s = 'square'; c.take(/รูปวงกลม|กลม/); if ((m = c.take(new RegExp('ลึก(?:ลงไป)?' + SO_N)))) { if (m[2] === 'x' || m[2] === '%') o.dk = m[2] === '%' ? m[1] / 100 : +m[1]; else o.deep = c.len(m[1], m[2]); } else if (pocket && !thru) o.dk = 0.5;
    if (c.take(/(?:ที่|ตรง)?(?:ทั้ง)?(?:<4\|>)?(?:รู)?(?:ที่|ตรง)?มุม(?:ทั้ง)?(?:<4\|>)?(?:มุม)?/)) { o.at = 'corners'; c.take(/<4\|>(?:รู|มุม)?/); }
    if ((m = c.take(new RegExp('รัศมี(?:เป็น)?' + SO_N)))) o.d = 2 * c.len(m[1], m[2]); if ((m = c.take(new RegExp('ยาว(?:เป็น)?' + SO_N)))) { o.l = c.len(m[1], m[2]); o.s = 'square'; } if ((m = c.take(new RegExp('(?:ขนาด|กว้าง|เส้นผ่าน?ศูนย์กลาง|โต|ใหญ่)(?:รู)?(?:เป็น|ขนาด)?' + SO_N)) || c.take(new RegExp('(?:รู)' + SO_N + '(?!รู)')) || c.take(new RegExp(SO_N.replace('[^>]*', 'cm|mm|m|นิ้ว')))) && m[2] !== 'x') { if (o.l) o.w = c.len(m[1], m[2]); else o.d = c.len(m[1], m[2]); }
    for (const [k, re] of SO_SIDE) if (c.take(re)) { o.side = k; break; } const off2 = c.take(/(?:ไป|ค่อนไป)?(?:ทาง)(ซ้าย|ขวา|หน้า|หลัง|บน|ล่าง)/); c.take(/(?:ที่|ตรง|กึ่ง)*กลาง(?:ๆ)?/); c.take(/(?:เจาะ|คว้าน|ทำ|เพิ่ม|ใส่)(?:ให้)?(?:เป็น)?(?:รู|หลุม|ช่อง)?/); c.take(/รู|หลุม|เล็ก(?!ลง)|ใหญ่/); c.take(/เส้นผ่านศูนย์กลาง/); if (c.has(/<\d+\|>(?:รู)?/) && !o.d) { const k = c.take(/<(\d+)\|>(?:รู)?/); if (+k[1] === 4) o.at = 'corners'; else if (+k[1] > 1) c.sure = false; }
    c.take(/^(?:ที่|ใน|บน|ลงใน|ลงบน|ลง)/); const a = c.aim('sel', (q) => !!soPull(q, 2)); let T = a.all ? null : (a.ids || a.ask || []); if (a.none) return null; if (a.all) { const g = P.filter((q) => soPull(q, 2)); if (!g.length) return null; T = g.length === 1 ? [g[0].id] : g.map((q) => q.id); } const q = P.find((x) => x.id === T[0]); if (off2 && q) { const b = soBody(q).bb, i = { ซ้าย: [-1, 0], ขวา: [1, 0], หน้า: [0, -1], หลัง: [0, 1], บน: [0, 1], ล่าง: [0, -1] }[off2[1]]; o.at = [sgR(i[0] * (b[1][1] - b[0][1]) / 4), sgR(i[1] * (/บน|ล่าง/.test(off2[1]) ? b[1][2] - b[0][2] : b[1][0] - b[0][0]) / 4)]; } if (o.dk) { if (q) { const s = soSide(q, o.side || 'top'), E = s && soPull(q, s[0]); if (E) o.deep = +(E.h * o.dk).toPrecision(4); } delete o.dk; } if (!o.d && !o.l) delete o.d; c.take(/ใน|บน|ลง/);
    if (!c.put(a.all && T.length > 1 ? { ask: T } : { ids: T.length && !a.ask ? T : null, ask: a.ask }, o)) return null; return back();
  }
  if (n && c.has(/กลวง|ผนัง(?!บ้าน)|เป็นท่อ|เป็นหลอด/) && !(verbNew.test(c.s) && /กล่องกลวง|ทรงกระบอกกลวง/.test(c.s))) { const o = { do: 'hollow' }; if (c.take(/(?:ให้)?ทะลุ(?:ถึงกัน)?|(?:ทำ)?(?:ให้)?เป็น(?:ท่อ|หลอด)/)) o.open = 'both'; if ((m = c.take(new RegExp('(?:ผนัง)?(?:หนา|บาง)?(?:เป็น|ให้|เหลือ)?' + SO_N)))) o.t = c.len(m[1], m[2]); else if (c.take(/ผนังบาง/)) o.t = null; c.take(/(?:ข้าง|ด้าน)ใน/); if (c.take(/กลวง/) || o.open || o.t) { c.take(/ผนัง|หนา/); if (o.t == null) delete o.t; const a = c.aim('sel', (q) => q.k !== 'sph' && q.k !== 'pyr'); if (!c.put(a.all ? { ask: a.ids } : a, o)) return null; return back(); } return null; }
  if (n && c.has(/ใส(?!่)|โปร่ง|ทึบ|มองทะลุ/) && !c.has(/กระจก|อะคริลิกใส|แก้วใส|สร้าง|รูปทรงใส่/)) { const no = /ทึบ|เลิก/.test(c.s); c.take(/(?:เลิก)?(?:ทำ)?(?:ให้)?(?:มอง)?(?:โปร่ง(?:ใส(?!่)|แสง)?|ใส(?!่)|ทึบ|มองทะลุ|ทะลุ)(?:แสง|ได้)?/); c.take(/ใส(?!่)|ทะลุ|แสง|ได้/); const a = c.aim('sel'); if (!c.put(a, no ? { do: 'clear', on: 0 } : { do: 'clear' })) return null; return back(); }
  /* copies in a row or a ring */
  if (n && (c.has(/เรียง|เป็นแถว|ทำสำเนา|ก๊อป|คัดลอก|ทำซ้ำ|ล้อมรอบ|เป็นวงกลม|วนรอบ/) || c.has(/^(?:ช่วย|ขอ)?(?:เพิ่ม|เอา|ทำ|ขอ)(?:มา|แบบนี้|อันนี้|เป็น|อีก|แบบเดียวกัน|มัน)*<\d+\|>(?:อัน|ชิ้น|ตัว|ลูก|ใบ)/)) && !c.has(/เรียง(?:ความ|ใหม่|ข้อ)/)) {
    const ring = c.take(/(?:ล้อม|วน)รอบ|(?:เรียง)?(?:กัน)?เป็น(?:รูป)?วงกลม|รอบวง|เป็นวง/); let k = c.take(/(อีก)?<(\d+)\|>(?:อัน|ชิ้น|ตัว|ลูก|ใบ|ต้น|ขา|แท่ง)?/), N = k ? +k[2] + (k[1] ? 1 : 0) : 0; const dir = c.take(/ขึ้นไป|ซ้อนกัน(?:ขึ้นไป)?|แนวตั้ง/) ? 'up' : c.take(/(?:ไป)?(?:ทาง|ด้าน|ข้าง)ซ้าย/) ? 'left' : c.take(/(?:ไป)?(?:ทาง|ด้าน|ข้าง)หลัง/) ? 'back' : c.take(/(?:ไป)?(?:ทาง|ด้าน|ข้าง)หน้า/) ? 'front' : 'right'; c.take(/(?:ไป)?(?:ทาง|ด้าน|ข้าง)ขวา/); const g = c.take(new RegExp('(?:เว้น(?:ระยะ|ห่าง)?|ห่าง(?:กัน)?|ระยะห่าง)(?:กัน)?(?:อันละ|ทีละ|ละ)?' + SO_N)), r = c.take(new RegExp('รัศมี' + SO_N)), copy = c.take(/ทำสำเนา|ก๊อปปี้|ก๊อป|คัดลอก|ทำซ้ำ/); c.take(/(?:เรียง)?(?:กัน)?(?:เป็นแถว|แถวเดียว|หน้ากระดาน)?(?:ต่อกัน)?/); c.take(/เรียง(?:กัน)?|เป็นแถว|เพิ่ม|กัน/); c.take(/เรียง(?:กัน)?|เป็นแถว|แบบเดียวกัน|แบบนี้|กัน/); const a = c.aim('sel'); if (!N) { if (!copy) return null; if (!c.put(a, { do: 'copy', rel: dir === 'up' ? 'on' : dir })) return null; return back(); } if (N < 2 || N > SG_MAX) return null; if (copy && k && !k[1] && !ring) N++;
    if (ring) { const o = { do: 'ring', n: N }; if (r) o.r = c.len(r[1], r[2]); if (!c.put(a.all ? { ask: a.ids } : a, o)) return null; return back(); } const o = { do: 'row', n: N, dir }; if (g) o.gap = c.len(g[1], g[2]); if (!c.put(a, o)) return null; return back();
  }
  /* taken out, put on the floor */
  if (n > 1 && c.has(/^(?:ช่วย|ขอ)*(?:ลบ|เอา|ถอด|ตัด|ไม่เอา|กำจัด)/) && c.has(/ลบ|ออก(?!แบบ)|ทิ้ง|ไม่เอา|ถอด|กำจัด/)) { c.take(/ลบ(?:ทิ้ง)?|ถอด|ไม่เอา|กำจัด|ตัด|เอา/); c.take(/ออก(?:ไป)?|ทิ้ง(?:ไป)?/); const a = c.aim('sel'); if (a.none || a.all) return null; if (!c.put(a, { do: 'del' })) return null; return back(); }
  if (n && (m = c.take(/(?:วาง|ตั้ง|เอา|ลง)(มัน|อันนี้|ชิ้นนี้|[ก-๙{}\d]*?)(?:ลง|ไว้|ไป|ให้)*(?:บน|ติด|ที่|กับ|ถึง)?พื้น/))) { c.s = (m[1] || '') + c.s; const a = c.aim('sel'); if (!c.put(a, { do: 'floor' })) return null; return back(); }
  /* moved */
  if (n && (m = /^(?:ช่วย|ขอ|ลอง)*(ย้าย|เลื่อน|ขยับ|เขยิบ|ดัน|ยก|ลด(?=ลงมา|ระดับ)|เอา)/.exec(c.s)) && !(m[1] === 'เอา' && !c.has(/ไป|ไว้/))) {
    const verb = m[1]; c.take(new RegExp('^(?:ช่วย|ขอ|ลอง)*' + verb)); const to = c.take(new RegExp('(?:ไป|มา)?(?:วาง|ไว้|อยู่|ตั้ง|ต่อ)*(' + SO_WHERE.map((w) => w[1]).join('|') + ')((?:ของ)?(?:' + SO_KIND.map((k) => k[1].replace(/\((?!\?)/g, '(?:')).join('|') + '|' + Object.keys(SO_ROLE).map((r) => SO_ROLE[r].slice(0, -1).join('|')).join('|') + ')(?:สี(?:' + SO_CRE.n + '))?)')); if (to) { const rel = SO_WHERE.find((w) => new RegExp('^(?:' + w[1] + ')$').test(to[1])), t = new SoSay(to[2].replace(/^ของ/, ''), f, ''), b = t.aim('sel'); if (!b.ids || b.ids.length !== 1) return null; const a = c.aim('sel'); if (a.none || a.all || (a.ids && a.ids.length !== 1)) return null; if (!c.put(a, { do: 'place', to: b.ids[0], rel: rel ? rel[0] : 'on' })) return null; return back(); }
    if (c.take(/(?:ไป|มา)?(?:ไว้|อยู่)?(?:ที่|ตรง|กึ่ง)*กลาง/)) { const a = c.aim('sel'); if (a.none || a.all) return null; const I = a.ids && a.ids[0], q = P.find((x) => x.id === I); if (!q || n < 2) return null; const r = soMidOf(soBox(P.filter((x) => x !== q))), b = soMidOf(soBody(q).bb); c.ops.push({ do: 'move', id: I, by: [sgR(r[0] - b[0]), sgR(r[1] - b[1]), 0] }); return back(); }
    const num = c.take(new RegExp('(?:อีก|สัก|ซัก)?' + SO_N)), d = c.take(/(?:ไป|มา|ให้|ขึ้น|ลง)*(?:ทาง|ด้าน|ข้าง)?(ซ้าย|ขวา|หน้า|หลัง|บน|ล่าง)(?:มือ)?|(ขึ้น|ลง)(?:ไป|มา)?/); if (num && (num[2] === '°' || num[2] === '%' || num[2] === 'x')) return null; const w = d ? d[1] || d[2] : verb === 'ยก' ? 'ขึ้น' : ''; if (!w) return null; const i = { ซ้าย: [0, -1, 0], ขวา: [0, 1, 0], หน้า: [1, 0, 0], หลัง: [-1, 0, 0], บน: [0, 0, 1], ขึ้น: [0, 0, 1], ล่าง: [0, 0, -1], ลง: [0, 0, -1] }[w]; c.take(/ขึ้น|ลง/); const bit = c.take(/นิดเดียว|นิดหน่อย|นิดนึง|นิด<1\|>|เล็กน้อย|นิด/), far = c.take(/เยอะ|ไกล|มาก/); const a = c.aim('sel'); if (a.none || a.all) return null; const q = P.find((x) => x.id === (a.ids || a.ask)[0]), B = soBody(q).bb, s = Math.abs(i[0]) ? B[1][0] - B[0][0] : Math.abs(i[1]) ? B[1][1] - B[0][1] : B[1][2] - B[0][2], v = num ? c.len(num[1], num[2]) : +(s * (bit ? 0.15 : far ? 1.5 : 0.5)).toPrecision(2); if (!num) c.soft = true; if (!c.put(a, { do: 'move', by: i.map((x) => sgR(x * v)) })) return null; const b2 = back(); b2.soft = !num && !a.named; return b2;
  }
  /* something new: a ready thing, a solid beside what there is, or a solid by itself */
  const addV = /วาง|เพิ่ม|ใส่|เติม|ต่อ|สวม|เสริม/, isNew = verbNew.test(c.s) || /^อยากได้/.test(c.s), kindAt = SO_KRE.map(([k, re]) => { const x = re.exec(c.s); return x ? [k, x.index, x] : null; }).filter(Boolean).sort((a, b) => a[1] - b[1] || b[2][0].length - a[2][0].length)[0], makeAt = Object.keys(SO_MAKE).map((k) => { const x = new RegExp(SO_MAKE[k].w).exec(c.s); return x ? [k, x.index, x] : null; }).filter(Boolean).sort((a, b) => a[1] - b[1] || b[2][0].length - a[2][0].length)[0];
  if (n && makeAt && addV.test(c.s.slice(0, makeAt[1])) && makeAt[0] !== 'house' && new RegExp('^(?:สี(?:' + SO_CRE.n + ')(?:อ่อน|เข้ม)?)?(?:ไว้|ลง|อยู่|ที่|ไป|อีก|<1\\|>|ใบ|อัน|ตัว|หลัง|ต้น)*(?:บน|ข้าง|ทาง|ด้าน|$|ให้|หน่อย|นะ)').test(c.s.slice(makeAt[1] + makeAt[2][0].length))) {
    const o = { do: 'add', make: makeAt[0] }; c.s = c.s.replace(makeAt[2][0], '@'); const h = c.colour(), W2 = c.take(new RegExp('@(?:ไว้|ลง|อยู่|ที่|ตรง|ไป|วาง|อีก|<1\\|>|ใบ|อัน|ตัว|หลัง|ต้น)*(' + SO_WHERE.map((w) => w[1]).join('|') + ')(.*)$')); o.rel = 'right'; if (W2) { const rel = SO_WHERE.find((w) => new RegExp('^(?:' + w[1] + ')$').test(W2[1])); o.rel = rel ? rel[0] : 'on'; if (o.rel === 'in' || o.rel === 'under') return null; const T = new SoSay(W2[2], f, sel); if (soLeft(T.s)) { const t = T.aim('none'); if (t.none) return null; if (t.ids && t.ids.length === 1) o.to = t.ids[0]; else if (t.ask && !t.all) { o.to = '?'; c.ask = t.ask; } c.s += T.s; } } if (h) o.c = h; c.s = c.s.replace('@', ''); c.take(/(?:เอา|ขอ)?(?:วาง|เพิ่ม|ใส่|เติม|ต่อ|เสริม)+/); c.take(/<1\|>/); c.ops.push(o); return back();
  }
  if (makeAt && !(n && /^(?:ช่วย|ขอ|ลอง)*ทำ(?:ให้)?เป็น(?:แก้ว|กระจก)/.test(c.s)) && !c.has(/เป็นขนาด/) && ((isNew && !c.has(/^(?:ช่วย|ขอ|ลอง|เอา)*ทำ(?:ขา|พนัก|หลังคา|หน้า|ชั้น(?!วาง|หนังสือ)|ฝา)/) && !(n && /^(?:ช่วย|ขอ|ลอง)*ทำ/.test(c.s) && c.s.slice(makeAt[1] + makeAt[2][0].length).match(/^(?:นี้|ให้|เป็น(?!ไม้|เหล็ก|สี))/))) || (ctx.bare && makeAt[1] === 0))) {
    c.take(verbNew); c.take(/^(?:สร้าง|ทำ|ขอ|ปั้น|วาด|ประกอบ|ให้|เป็น)+/); const o = { do: 'new', make: makeAt[0] }, st = [], ST = [['tall', /ทรงสูง|สูงๆ|สูงโปร่ง|ทรงยาว/], ['low', /ทรงเตี้ย|เตี้ย(?!<|ลง|เป็น)|ทรงแบน/], ['longneck', /คอยาว/], ['narrow', /ปาก(?:แคบ|เล็ก)|คอ(?:แคบ|เล็ก)/], ['flared', /ปาก(?:กว้าง|บาน|ใหญ่)(?!<)/], ['fat', /อ้วน|ป้อม|ตัวใหญ่|พุงป่อง/], ['slim', /ผอม|เพรียว|เรียว/]]; if (/กลม/.test(makeAt[2][0]) && makeAt[0] === 'table') st.push('round'); c.s = c.s.replace(makeAt[2][0], ''); for (const [k, re] of ST) if (c.take(re)) st.push(k); if (st.length) o.style = st; c.u = 'cm'; const big = /<\d+(?:\.\d+)?\|m>/.test(c.s), T = SO_MAKE[makeAt[0]]; if (T.u === 'm' && !/\|(?:cm|mm|นิ้ว)>/.test(c.s)) c.u = 'm'; else if (/\|mm>/.test(c.s) && !/\|(?:cm|m)>/.test(c.s)) c.u = 'mm'; else if (/\|นิ้ว>/.test(c.s) && !/\|(?:cm|m)>/.test(c.s)) c.u = 'นิ้ว'; if (big && T.u !== 'm') c.u = 'cm'; o.u = c.u;
    if ((m = c.take(/<(\d+)\|>(?:ขั้น|ชั้น|step)/))) { o.n = +m[1]; if (!T.d.n) return null; } const Z = c.sizes(true); for (const z of Z) if (z.to != null) o[{ a: 'l', r2: '_', ri: '_', all: 'l' }[z.key] || z.key] = z.to; delete o._; c.take(/<\d+\|>(?:ขา|ตัว|ใบ|หลัง|อัน|ชิ้น|ลูก)/); c.take(/ขั้น|ชั้น/); const h = c.colour(), g = c.matter(); if (g && !/^keep/.test(g)) o.m = g; if (h) o.c = h; if (g && /^keep/.test(g)) { o.m = 'plain' + g.slice(4); } if (o.d && !T.d.w) { o.l = o.d; delete o.d; } if (!T.d.t) { if (o.t && o.make !== 'table') delete o.t; } c.ops.push(o); return Object.assign(back(), { neu: true });
  }
  if (kindAt && (isNew || addV.test(c.s.slice(0, kindAt[1])) || /^(?:ช่วย|ขอ)?เอา/.test(c.s) && c.has(/มา(?:วาง|ใส่|ต่อ|ไว้)/)) && !(n && c.has(/^(?:ช่วย|ขอ|ลอง)*(?:ทำ|เปลี่ยน)(?:ให้)?(?:ทรง|กล่อง|กรวย|ลูก|แท่ง|ท่อ|แผ่น|พี|ปริ)[ก-๙{}\d]*?(?:(?:เป็น|ให้|สูง|ใหญ่|เล็ก|กว้าง|ยาว)(?:สี|ขึ้น|ลง|เป็น|ไม้|เหล็ก|กว่า)|ให้(?:มัน)?(?:สูง|ใหญ่|เล็ก|กว้าง|ยาว|หนา|เตี้ย|แคบ|บาง|มี))/))) {
    const add = n > 0 && !(isNew && !addV.test(c.s) && !/ข้างบน|ด้านบน|บนยอด|ข้างๆ|ด้านข้าง|ข้างใน/.test(c.s)) && !/^(?:ช่วย|ขอ)*สร้าง/.test(c.s), [k, , x] = kindAt, o = { do: add ? 'add' : 'new', k: { frus: 'cone', cube: 'box', plate: 'box' }[k] || k }; c.s = c.s.replace(x[0], '@'); c.take(verbNew); c.take(/(?:เอา|ขอ)?(?:วาง|เพิ่ม|ใส่|เติม|ต่อ|สวม|เสริม)+(?:ด้วย)?|เอา|สร้าง|ทำ/); if (k === 'cube') o.cube = 1; if (k === 'plate') o.flat = 1; if (k === 'pyr' || k === 'prism') { const g = x[1] || x[2]; if (g) o.n = +g; } if (!add) { delete o.flat; c.u = /\|(m|mm|นิ้ว)>/.test(c.s) && !/\|cm>/.test(c.s) ? /\|(m|mm|นิ้ว)>/.exec(c.s)[1] : 'cm'; o.u = c.u; }
    const h = c.colour(); let t = null; if (add) { const W2 = c.take(new RegExp('@(' + SO_NQ + '|[ก-๙<>|.\\d]*?)??(?:ไว้|ลง|อยู่|ที่|ตรง|ไป|วาง|ต่อ|ซ้อน)*(' + SO_WHERE.map((w) => w[1]).join('|') + ')(.*)$')); if (W2) { c.s += '@' + (W2[1] || ''); const rel = SO_WHERE.find((w) => new RegExp('^(?:' + w[1] + ')$').test(W2[2])); o.rel = rel ? rel[0] : 'on'; const T = new SoSay(W2[3], f, sel); if (soLeft(T.s.replace(new RegExp(SO_NQ, 'g'), '').replace(/รัศมี|สูง|กว้าง|ยาว|หนา|ขนาด|เส้นผ่านศูนย์กลาง/g, ''))) { t = T.aim('none'); if (t.none) return null; c.s += T.s; } else c.s += W2[3]; } else o.rel = 'right'; if (!t) { const q = P.find((z) => z.id === sel); if (q && o.rel !== 'right') t = { ids: [q.id] }; } if (t && t.ids && t.ids.length === 1) o.to = t.ids[0]; else if (t && t.ask) { o.to = '?'; c.ask = t.ask; } }
    c.s = c.s.replace(/@/g, ''); const Z = c.sizes(true), one = Z.length ? null : c.take(new RegExp('(?:ขนาด|ใหญ่)?' + SO_N)); if (one && !/[°%x]/.test(one[2])) { const v = c.len(one[1], one[2]); if (k === 'cube') o.a = v; else if (k === 'sph') o.d = v; else c.sure = false; } for (const z of Z) if (z.to != null) o[z.key] = z.to; if (o.a && k === 'box') { o.l = o.w = o.a; delete o.a; } if ((k === 'cyl' || k === 'cone' || k === 'tube' || k === 'frus') && o.l && !o.h) { o.h = o.l; delete o.l; } if (k === 'frus') o.r2 = o.r2 || (o.r || 2) / 2; if (o.t && k === 'plate' && !o.h) { o.h = o.t; delete o.t; } const g = c.matter(); if (g) o.m = /^keep/.test(g) ? 'plain' + g.slice(4) : g; if (h) o.c = h; c.take(/สูงๆ|(?:ตรง)?กลาง|เล็ก|ใหญ่/); if (o.rel === 'right' && add && c.has(/ใน/)) return null; c.ops.push(o); return Object.assign(back(), add ? {} : { neu: true });
  }
  if (!n) return null;
  /* what it is made of, its colour */
  if (c.has(/สี|เป็น|ผิว|ทา|พ่น|ระบาย|เคลือบ|ย้อม|วัสดุ|ลาย/) && !new RegExp(SO_N).test(c.s)) {
    const p = c.has(/^(?:ช่วย|ขอ|ลอง)*(?:เปลี่ยน|ทำ|ปรับ|ทา|พ่น|ระบาย|ลง|ใส่|เคลือบ|ย้อม|ให้|เอา|แก้|ผิว|เป็น|วัสดุ|ใช้|สี)/), last = /เป็น(?:โทน)?(?:สี)?[ก-๙]*$/.exec(c.s), keep = last ? c.s.slice(0, last.index) : ''; let h, g; if (last && keep) { const t = new SoSay(last[0], f, sel); g = t.matter(); h = t.colour() || ''; if (!h && (m = t.take(new RegExp('(?:เป็น)?(?:สี)?(' + SO_CRE.n + ')(อ่อน|เข้ม|สด)?')))) h = soColHex(m[1], m[2]); if (g || h) c.s = keep + t.s; } if (!g && !h) { g = c.matter(); h = c.colour(); if (!h && !g && (m = c.take(new RegExp('(?:เป็น|ทาสี|พ่นสี|ลงสี|ระบายสี)(' + SO_CRE.n + ')(อ่อน|เข้ม|สด)?$')))) h = soColHex(m[1], m[2]); }
    if (g || h) { const roleFirst = c.aim('sel'); c.take(/^(?:ช่วย|ขอ|ลอง)*(?:เปลี่ยน|ทำ|ปรับ|ทา|พ่น|ระบาย|ลง|ใส่|เคลือบ|ย้อม|แก้)(?:วัสดุ|ผิว|สี|ลาย)*/); c.take(/วัสดุ|ผิว|ลาย|ใช้|เนื้อ|ทา|พ่น|ระบาย|ลงสี|เคลือบ/); if (!c.put(roleFirst, g ? Object.assign({ do: 'mat', m: g }, h ? { c: h } : {}) : { do: 'color', c: h })) return null; const r = back(p); r.soft = !roleFirst.named && !g; return r; }
    if ((m = c.take(/(?:ทำ|เปลี่ยน|ปรับ)?(?:ให้)?สี(?:ให้)?(เข้ม|อ่อน|จาง|สว่าง|มืด)(?:ขึ้น|ลง|กว่านี้|กว่าเดิม)?/))) { if (!c.put(c.aim('sel'), { do: 'color', shade: /เข้ม|มืด/.test(m[1]) ? 1 : -1 })) return null; return back(); }
  }
  /* sizes */
  { const Z = c.sizes(), more = Z.length ? [] : soMore(c), all = Z.concat(more); if (!all.length) return null; c.take(/^(?:ช่วย|ขอ|ลอง)*(?:เพิ่ม|ลด|ขยาย|ย่อ|ปรับ|ทำ|เปลี่ยน)/); c.take(/เพิ่ม|ลด|ขึ้น|ลง/); if ((m = c.take(/<(\d+)\|>(?:ด้าน|เหลี่ยม)|\{(\d+)\}/))) all.push({ key: 'n', to: +(m[1] || m[2]) }); const a = c.aim(all.every((z) => ['r', 'd', 'r2', 'ri', 'a', 't'].includes(z.key)) ? 'sel' : 'sel'); if (a.none) return null; if (n > 1 && a.all && !a.named && all.some((z) => ['r', 'd', 'r2', 'ri', 'a', 't', 'n'].includes(z.key))) { const G = P.filter((q) => all.every((z) => (z.key === 't' ? q.k === 'tube' || q.t || soKey(q, 't') : soKey(q, z.key)))).map((q) => q.id); if (!G.length) return null; delete a.all; a.ids = G.length === 1 ? G : null; a.ask = G.length === 1 ? null : G; } for (const z of all) { /* a longer leg is a taller one */ if (z.key === 'l' && a.ids && a.ids.every((x) => ['leg', 'trunk'].includes(soRole(x)))) z.key = 'h'; if (!c.put(a, Object.assign({ do: 'size' }, z))) return null; } const r = back(); r.soft = more.length > 0 && !a.named; return r; }
}
/* taller, a little smaller: without a number */
function soMore(c) {
  const W = '(สูง|เตี้ย|กว้าง|แคบ|ยาว|สั้น|หนา|บาง|ใหญ่|เล็ก|โต(?!๊)|อ้วน|ผอม|เรียว|ลึก)', m = c.take(new RegExp(W + '(ขึ้น|ลง|กว่านี้|กว่าเดิม)(อีก)?(นิดเดียว|นิดหน่อย|นิดนึง|นิด<1\\|>|เล็กน้อย|นิด|เยอะ|มาก)?')) || c.take(/(ขยาย|ย่อ)(ให้)?(ขึ้น|ลง|ใหญ่ขึ้น|เล็กลง)?(อีก)?(นิดเดียว|นิดหน่อย|นิดนึง|เล็กน้อย|นิด|เยอะ|มาก)?(?=$|หน่อย|นะ|ที|ให้|ครับ|ค่ะ|ทั้ง|ทรง|กล่อง|กรวย|ลูก|อัน|ชิ้น|ขา)/); if (!m) return []; const w = m[1], how = m[0], k = /นิด|เล็กน้อย/.test(how.slice(w.length)) ? 1.1 : /เยอะ|มาก/.test(how.slice(w.length)) ? 1.6 : 1.25, less = /เตี้ย|แคบ|สั้น|บาง|เล็ก|ผอม|เรียว|ย่อ/.test(w) || (/ลง/.test(how) && !/ใหญ่ขึ้น/.test(how));
  const key = /สูง|เตี้ย/.test(w) ? 'h' : /กว้าง|แคบ|อ้วน|ผอม|เรียว/.test(w) ? 'w' : /ยาว|สั้น/.test(w) ? 'l' : /หนา|บาง/.test(w) ? 't' : /ลึก/.test(w) ? 'w' : 'all'; return [{ key, times: +(less ? 1 / k : k).toFixed(4) }];
}
/* ---------- what it does: tests, a second material, a stream, and questions the table of materials answers. The whole sentence must be
   one of these, or it is left to the others ---------- */
const SO_SIDES = ['left', 'right', 'top', 'bottom', 'front', 'back'], SO_FLU = [['sea', 'น้ำทะเล|น้ำเค็ม', 'sea ?water'], ['hot', 'น้ำร้อน', 'hot water'], ['eng', 'น้ำมันเครื่อง', 'engine oil'], ['oil', 'น้ำมันพืช|น้ำมัน', 'oil'], ['honey', 'น้ำผึ้ง', 'honey'], ['glyc', 'กลีเซอรีน|กลีเซอรอล', 'glycerine?'], ['eth', 'เอทานอล|แอลกอฮอล์', 'ethanol|alcohol'], ['blood', 'เลือด', 'blood'], ['hg', 'ปรอท', 'mercury'], ['co2', 'คาร์บอนไดออกไซด์', 'carbon dioxide|co2'], ['he', 'ฮีเลียม', 'helium'], ['water', 'น้ำ', 'water'], ['air', 'อากาศ|กระแสลม|สายลม|ลม', 'air|wind']], SO_GAS = ['air', 'co2', 'he'];
function soTest(raw, s0, f, sel) {
  if (!f.parts.length) return null; const say = (o) => ({ ops: [].concat(o), sure: true }), P = '(?:เซลเซียส|°|องศา|c)?', N = '<(-?\\d+(?:\\.\\d+)?)\\|[^>]*>', SIDE = '(?:ที่)?(?:ด้าน|ข้าง|ปลาย|ทาง|ฝั่ง)(?:ด้าน)?(ซ้าย|ขวา|บน|ล่าง|หน้า|หลัง)', SD = { ซ้าย: 'left', ขวา: 'right', บน: 'top', ล่าง: 'bottom', หน้า: 'front', หลัง: 'back' }, FL = SO_FLU.map((x) => x[1]).join('|'), flu = (t) => SO_FLU.find((x) => new RegExp('^(?:' + x[1] + ')$').test(t))[0], MT = SO_MAT.map((x) => x[1].replace(/\((?!\?)/g, '(?:')).join('|'), mat = (t) => (SO_MRE.find(([, re]) => { const m = re.exec(t); return m && m[0] === t; }) || [])[0]; let m;
  const id = sel && f.parts.some((q) => q.id === sel) ? sel : f.parts[0].id, asks = /(?:ไหม|มั้ย|มั๊ย|มัย|หรือเปล่า|หรือป่าว|รึเปล่า)(?:นะ|ครับ|คับ|ค่ะ|คะ|จ๊ะ)*$/, q = asks.test(s0), s = s0.replace(asks, '').replace(/^(?:ช่วย|ลอง|ขอ|รบกวน|ต่อไป|ทีนี้|แล้ว)+/, '').replace(/(?:ให้หน่อย|หน่อย|ให้ที|ดู(?=$)|ด้วย|เลย|นะ|ครับ|คับ|ค่ะ|คะ|จ้ะ|สิ|ซิ)+$/, '').replace(/(?:ให้)?ดู$/, '').replace(/^ลอง/, ''), is = (re) => (m = new RegExp('^(?:' + re + ')$', 'i').exec(s));
  /* questions */
  const PR = [['k', 'นำความร้อน|ถ่ายเทความร้อน'], ['r', 'นำไฟฟ้า|นำกระแส(?:ไฟฟ้า)?'], ['c', 'เก็บความร้อน|จุความร้อน'], ['T', 'ทนความร้อน|ทนร้อน'], ['d', 'หนาแน่น(?=มาก|น้อย|กว่า|ที่สุด|สุด|$)|หนัก|เบา']], pr = (t) => PR.find((x) => new RegExp('^(?:' + x[1] + ')$').test(t))[0], PX = PR.map((x) => x[1]).join('|'), BEST = '(?:ได้)?(ดี|เร็ว|ช้า|มาก|แย่|น้อย)?(?:กว่ากัน|กว่า|ที่สุด|สุด)', WH = '(?:วัสดุ|โลหะ|แท่ง|อัน|ชิ้น|ตัว|อย่าง|แบบ)?ไหน';
  if (is('(?:ระหว่าง)?(?:(' + MT + ')(?:กับ|และ|หรือ)(' + MT + ')(?:กับ|และ|หรือ)?(' + MT + ')?)?(?:' + WH + ')(' + PX + ')' + BEST) || is('(?:' + WH + ')(' + PX + ')' + BEST + '(?:ระหว่าง)?(' + MT + ')(?:กับ|และ|หรือ)(' + MT + ')')) { const w = m[0], pm = new RegExp(PX).exec(w.replace(new RegExp(MT, 'g'), (x) => ' '.repeat(x.length)))[0], L = [...w.matchAll(new RegExp(MT, 'g'))].map((x) => mat(x[0])).filter(Boolean), mine = [...new Set(f.parts.map((x) => String(x.m || '').split('/')[0]).concat(f.test && f.test.cmp ? [f.test.cmp.m] : []).filter((x) => SO_MID.has(x)))], use = L.length > 1 ? [...new Set(L)] : mine; if (use.length < 2) return null; return say(Object.assign({ do: 'tell', what: 'best', p: pr(pm), m: use }, /ช้า|แย่|น้อย/.test(w) !== (pm === 'เบา') ? { less: 1 } : {})); }
  if (q) {
    if (is('(?:(?:อันนี้|ชิ้นนี้|ตัวนี้|มัน|แบบนี้|(' + MT + '))?(?:จะ)?(' + PX + ')(?:ได้)?(?:ดี)?)') && !/^(?:หนัก|เบา)$/.test(m[2])) { const a = m[1] ? mat(m[1]) : String((f.parts.find((x) => x.id === id) || {}).m || '').split('/')[0]; return SO_MID.has(a) ? say({ do: 'tell', what: 'best', p: pr(m[2]), m: [a], one: 1 }) : null; }
    if (is('(?:อันนี้|ชิ้นนี้|ตัวนี้|มัน|แบบนี้)?(?:จะ)?(?:ลอย(?:ใน)?(?:น้ำ)?(?:ได้)?|จม(?:ใน)?(?:น้ำ)?)')) return say({ do: 'tell', what: 'float' }); return null;
  }
  if (is('(?:มี)?(?:ค่า)?ความต้านทาน(?:ไฟฟ้า)?(?:ของ(?:อันนี้|ชิ้นนี้|มัน))?(?:เป็น)?(?:เท่าไร|เท่าไหร่|กี่โอห์ม)')) return say({ do: 'tell', what: 'R' });
  /* orders */
  if (is('(?:หยุด|เลิก|ปิด|จบ|ยกเลิก)(?:การ)?(?:ทดสอบ|ทดลอง)(?:ได้แล้ว|แล้ว)?')) return say({ do: 'test', off: 1 }); if (is('(?:เลิก|หยุด|ไม่ต้อง)เทียบ(?:แล้ว)?')) return say({ do: 'cmp', off: 1 });
  if (is('(?:ทดสอบ|ทดลอง|เทสต์|เทส)(?:การ|เรื่อง|ว่า)*(นำไฟฟ้า|ไฟฟ้า|กระแสไฟฟ้า|นำความร้อน|ความร้อน|ลอยตัว|ลอยน้ำ|ลอย|ลอยหรือจม|รับน้ำหนัก|รับแรง|น้ำซึม|ซึมน้ำ|ซึมของน้ำ|ของไหล|ไหล|แรงลม|ลม)')) { const w = m[1]; return say({ do: 'test', q: /ไฟฟ้า/.test(w) ? 'el' : /ร้อน/.test(w) ? 'ht' : /ลอย/.test(w) ? 'bu' : /รับ/.test(w) ? 'ld' : /ซึม/.test(w) ? 'dw' : 'fl' }); }
  if (is('(?:ต่อ|จ่าย|ปล่อย)(?:กระแส)?(?:ไฟฟ้า|ไฟ|แบตเตอรี่|ถ่าน)(?:เข้า|ให้)?(?:(?:ที่)?(?:ทั้ง)?<2\\|>(?:ปลาย|ด้าน|ข้าง|ขั้ว|ฝั่ง))?(?:' + N + '(?:โวลต์|โวลท์|โวล|v))?')) return say(Object.assign({ do: 'test', q: 'el' }, m[1] ? { V: +m[1] } : {}));
  const TM = '(ตามเวลา|เป็นเวลา)?'; if (is('(?:ให้ความร้อน|ใส่ความร้อน|ทำให้ร้อน|เผา|ลน|อุ่น)(?:' + SIDE + ')?(?:' + N + P + ')?' + TM) || is(SIDE + '(?:ให้)?ร้อน(?:เป็น)?(?:' + N + P + ')?' + TM)) return say(Object.assign({ do: 'test', q: 'ht' }, m[1] ? { a: SD[m[1]] } : {}, m[2] ? { T1: +m[2] } : {}, m[3] ? { run: 1 } : {}));
  if (is(SIDE + '(?:ให้)?(?:ร้อน)?(?:เป็น)?' + N + P + '(?:และ|แล้ว|ส่วน|อีก)?' + SIDE + '(?:ให้)?(?:เย็น)?(?:เป็น)?' + N + P)) return say({ do: 'test', q: 'ht', a: SD[m[1]], b: SD[m[3]], T1: +m[2], T2: +m[4] });
  if (is('(?:เปรียบ)?เทียบ(?:กับ|เป็น)(' + MT + ')')) { const a = mat(m[1]); return a ? say({ do: 'cmp', id, m: a }) : null; } if (is('(?:เปรียบ)?เทียบ(?:ระหว่าง)?(' + MT + ')(?:กับ|และ)(' + MT + ')')) { const a = mat(m[1]), b = mat(m[2]); return a && b && a !== b ? say([{ do: 'mat', id, m: a }, { do: 'cmp', id, m: b }]) : null; }
  if (is('(?:เป่า|ให้)?(' + FL + ')(?:พัด|เป่า|ไหล)(?:ผ่าน|ใส่|รอบ(?:ๆ)?|อ้อม)?(?:มัน|ชิ้นนี้|อันนี้)?(?:(?:ความ)?(?:เร็ว|แรง)?' + N + '(?:เมตร)?ต่อวินาที)?') && /พัด|ให้|เป่า|ผ่าน|ใส่|รอบ/.test(s) || is('เป่า(ลม)(?:ใส่|ผ่าน)?(?:มัน|ชิ้นนี้|อันนี้)?(?:(?:ความ)?(?:เร็ว|แรง)?' + N + '(?:เมตร)?ต่อวินาที)?')) return say(Object.assign({ do: 'test', q: 'fl', fl: flu(m[1]) }, m[2] ? { U: +m[2] } : {}));
  if (is('(?:เอา|จับ|ลอง)?(?:มัน|ชิ้นนี้|อันนี้)?(?:ไป)?(?:ไว้|วาง|ใส่|แช่|จุ่ม|ลอย|โยน|หย่อน|ปล่อย)(?:ไว้|ลง)*(?:ใน)?(' + FL + ')') && /ใน|ลง|ลอย|แช่|จุ่ม/.test(s)) { const g = flu(m[1]); return say({ do: 'test', q: SO_GAS.includes(g) ? 'fl' : 'bu', fl: g }); }
  if (is('(?:วาง|ใส่|กด|แขวน|ทับ|รับ|เพิ่ม)(?:ด้วย)?(?:น้ำหนัก|ของหนัก|ของ|แรงกด|แรง)(?:หนัก)?' + N + '(กิโลกรัม|กิโล|นิวตัน|ตัน|กรัม|kg)?(?:ลงไป|ลง)?(ตรงกลาง|กลาง|ข้างบน|ด้านบน|ที่ปลาย|ตรงปลาย|ปลาย|ทั้งแท่ง|กระจายทั้งแท่ง|กระจาย)?')) { const u = m[2] || '', w = m[3] || ''; if (!u && !/น้ำหนัก|แรง/.test(s)) return null; return say(Object.assign({ do: 'test', q: 'ld', F: +(+m[1] * (u === 'นิวตัน' ? 1 / 9.80665 : u === 'ตัน' ? 1000 : u === 'กรัม' ? 0.001 : 1)).toPrecision(6) }, /ปลาย/.test(w) ? { how: 'arm' } : /กระจาย|ทั้ง/.test(w) ? { how: 'twoall' } : /กลาง/.test(w) ? { how: 'two' } : {})); }
  /* English */
  const e = raw.toLowerCase().replace(/^\s*(?:please|can you|could you|let'?s)\s+/, '').replace(/[.!?\s]+$/, ''), en = (re) => (m = new RegExp('^(?:' + re + ')$').exec(e)), EF = SO_FLU.map((x) => x[2]).join('|'), ef = (t) => SO_FLU.find((x) => new RegExp('^(?:' + x[2] + ')$').test(t))[0], EM = SO_MAT.map((x) => x[3].replace(/\((?!\?)/g, '(?:')).join('|'), em = (t) => (SO_MAT.find((x) => new RegExp('^(?:' + x[3] + ')$').test(t)) || [])[0];
  if (en('(?:stop|end) (?:the )?test(?:ing)?')) return say({ do: 'test', off: 1 }); if (en('test (?:its |the )?(electricity|current|heat|floating|load|seepage|flow)')) return say({ do: 'test', q: { electricity: 'el', current: 'el', heat: 'ht', floating: 'bu', load: 'ld', seepage: 'dw', flow: 'fl' }[m[1]] }); if (en('heat (?:up )?(?:the |its )?(left|right|top|bottom|front|back)(?: side| end| face)?(?: to (\\d+)(?: ?(?:°|degrees?)(?: ?c)?)?)?')) return say(Object.assign({ do: 'test', q: 'ht', a: m[1] }, m[2] ? { T1: +m[2] } : {}));
  if (en('compare (?:it |this )?(?:with|to) (' + EM + ')')) { const a = em(m[1]); return a ? say({ do: 'cmp', id, m: a }) : null; } if (en('(?:put|place|float|drop) (?:it|this) (?:in|into|on) (?:the |some )?(' + EF + ')')) { const g = ef(m[1]); return say({ do: 'test', q: SO_GAS.includes(g) ? 'fl' : 'bu', fl: g }); } if (en('(?:blow|run|let) (?:the |some )?(' + EF + ')(?: flow| run| blow)? (?:over|past|through|on|at|around) (?:it|this)')) return say({ do: 'test', q: 'fl', fl: ef(m[1]) }); if (en('(?:load|press) it with (\\d+(?:\\.\\d+)?) ?(?:kg|kilograms?|kilos?)')) return say({ do: 'test', q: 'ld', F: +m[1] });
  return null;
}
/* -> { ops, sure, ask, neu } or null. sel: the part that is chosen, or the one ordered last */
function soRead(text, it, sel) {
  const raw = String(text || ''); if (!raw.trim() || raw.length > 240 || /^\W*(?:why|what|how|who|when|where|which|is|are|was|does|did|do|my|i|we|he|she|they|the)\b/i.test(raw)) return null; const f = it && it.solid ? sgClean(it.solid) : { v: 1, unit: 'cm', parts: [], cw: 0, as: 0.86 }, had = !!(it && it.solid && (f.parts.length > 1 || it.solid.parts)); if (!had) f.parts = [];
  let s = soNorm(raw).replace(/\?/g, 'ไหม'); if (typeof flagOn !== 'function' || flagOn('mattest')) { const w = soTest(raw, s, f, sel); if (w) return w; } if (SO_PAGE.test(s.replace(/หน้าต่าง|หน้าโต๊ะ|หน้าตัด/g, ''))) return null;
  /* a question the figure can answer by itself */
  if (SO_LIKE.test(s)) { if (!f.parts.length || /ราคา|บาท|คน|วัน|ปี|ข้อ|หน้า(?!ตัด)|ถ้า|ทำไม|สูตร|วิธี|คำนวณยังไง/.test(s)) return null; const w = SO_TELL.find((x) => x[1].test(s)); if (!w) return null; const c = new SoSay(s.replace(SO_LIKE, '').replace(w[1], '').replace(/เซนติเมตร|เมตร|ลิตร|ซีซี|หา|คำนวณ|เป็น/g, ''), f, sel), a = c.aim('all'); if (a.none || soLeft(c.s).length > 3) return null; if (a.ask) return { ops: [{ do: 'tell', id: '?', what: w[0] }], sure: true, ask: a.ask }; return { ops: [{ do: 'tell', id: a.all ? 'all' : a.ids.length === 1 ? a.ids[0] : a.ids, what: w[0] }], sure: true }; }
  const polite = /^(?:ช่วย|รบกวน|ขอ)/.test(s), asks = /(?:ไหม|มั้ย|มั๊ย|มัย|ไม๊)(?:นะ|ครับ|คับ|ค่ะ|คะ|จ๊ะ)*$/; if (asks.test(s)) { if (!polite && !/^(?:เจาะ|หมุน|ลบ|วาง|สร้าง|เพิ่ม)[ก-๙<>|\d.{}]*(?:ให้|ได้)(?:หน่อย|ที)?(?:ได้)?(?:ไหม|มั้ย)/.test(s)) return null; s = s.replace(/(?:ได้)?(?:ไหม|มั้ย|มั๊ย|มัย|ไม๊)(?:นะ|ครับ|คับ|ค่ะ|คะ|จ๊ะ)*$/, ''); }
  if (SO_TALK.test(s)) return null; s = s.replace(/^(?:เอ้า|โอเค|โอเคร|อ่ะ|เอ่อ|อืม|งั้น|ต่อไป|จากนั้น|แล้วก็|แล้ว|ทีนี้|นี่)+/, '');
  if (/แล้ว(?:นะ|ครับ|ค่ะ|จ้า|ล่ะ|อะ)*$/.test(s) || /(?:อยู่|ได้)(?:แล้ว|นะ|ครับ|ค่ะ)*$/.test(s) && !/มองทะลุได้$/.test(s)) return null;
  const parts = s.split(/(?:แล้วก็|จากนั้นก็|จากนั้น|หลังจากนั้น|แล้ว)(?=[ก-๙<{])|และ(?=(?:ให้)?(?:วาง|เพิ่ม|ใส่|เจาะ|หมุน|ทำ|เปลี่ยน|ทา|พ่น|ลบ|ย้าย|เอียง|เติม|คว้าน))/).filter((x) => x && soLeft(x)); if (!parts.length) return soClause0(s, f, sel); const out = { ops: [], sure: true }; let cur = it && had ? { solid: f } : null, id = sel || '', neu = false;
  for (const p of parts) {
    const g = cur ? sgClean(cur.solid) : { v: 1, unit: 'cm', parts: [], cw: 0, as: 0.86 }; let r = null; try { r = soClause(p, g, id, { bare: parts.length === 1 && !had }); } catch (e) { r = null; } if (!r || !r.ops.length || (r.left || '').length > 7 || (r.left && r.left.length > 0.5 * p.replace(new RegExp(SO_NQ, 'g'), '#').length)) return null; if (r.ask && out.ask) return null; out.ops.push(...r.ops); if (!r.sure) out.sure = false; if (r.ask) out.ask = r.ask; if (r.neu) neu = true; if (r.soft && parts.length === 1) out.soft = true;
    if (parts.length > 1 && !r.ask) { const q = soRun0(cur, r.ops); cur = { solid: q.data }; id = q.last || id; } else if (parts.length > 1 && p !== parts[parts.length - 1]) return null;
  }
  if (neu) out.neu = true; return out;
}
const soClause0 = () => null;
/* the same as soRun, without the picture */
function soRun0(it, ops) { const f = it && it.solid ? sgClean(it.solid) : { v: 1, unit: 'cm', parts: [], cw: 0, as: 0.86 }; let last = ''; for (const o of soCleanOps(ops, it).ops) { try { const r = SO_DO[o.do](f, o, [], []); if (typeof r === 'string') last = r; else if (o.do === 'new') last = f.parts.length === 1 ? f.parts[0].id : ''; else if (typeof o.id === 'string' && o.id !== 'all') last = o.id; } catch (e) { /* nothing */ } } return { data: sgClean(f), last }; }

const SO_SCHEMA = 'A figure is a list of solids. World: x towards the viewer, y to the right, z up, the floor is z = 0; lengths in the unit of the figure. Answer with a JSON list of commands, each {"do": ..., ...}. id is the id of a part, a list of ids, or "all".\n'
  + 'new {make: table chair stool bench shelf stairs house vase pot cup bowl bottle tray tree, l (left-right), w (front-back), h, n (steps, shelves), t (wall), style: [tall low fat slim narrow flared longneck], u: cm m mm, c, m} or {k: box cyl cone sph pyr prism tube rev, sizes}: starts afresh\n'
  + 'add {k: box (l w h) cyl (r h) cone (r h r2) sph (r) pyr (n a h) prism (n a h) tube (r ri h) rev (p: half outline [[radius, z], ... , third number 1 where the line is bent], closed along the axis, t: wall, hollow and open on top) ext (p: outline [[x, y], ...] and h), id: a name you give, such as leg1 seat back roof door handle, at: [x, y, z] its MIDDLE, or rel: on under right left front back in with to: an id, rot: [degrees round x, y, z], c, m}\n'
  + 'del copy {id}; kind {id, k}: becomes another solid; add {make, rel, to}: a ready thing beside or on it; size {id, key: h w l r d r2 ri a t n all, to | by | times}; move {id, by: [x, y, z]}; place {id, to, rel}; turn {id, ax: x y z, by: degrees}; color {id, c: "#RRGGBB"}; mat {id, m: "material" or "material/finish"}; clear {id}; hole {id, s: round square, d, deep (without it: through), side: top front right, at: [u, v] from the middle or "corners"}; hollow {id, t}; row {id, n, by: [x, y, z]}; ring {id, n, r}; unit {u}\n'
  + 'test {q: el (current) ht (heat) dw (seeping) bu (floating) ld (load) fl (stream), a: left right top bottom front back (hot or plus side), b, V, T1, T2, run: 1 (in time), air: 1 (the rest in air), fl: ' + SO_FLU.map((x) => x[0]).join(' ') + ', U: m/s, F: kg} or {off: 1}: shows what the thing does; the app works it out, never you; cmp {id, m}: a second material beside it\n'
  + 'materials: ' + SO_MAT.map((x) => x[0]).join(' ') + '; finishes: ' + SO_FIN.map((x) => x[0]).join(' ') + '\n'
  + 'At most 40 parts. Give every part c or m. Parts that belong together touch each other, nothing floats, everything stands on the floor. Example, a stool: [{"do":"new","k":"cyl","r":16,"h":4,"m":"oak"},{"do":"move","id":"p1","by":[0,0,41]},{"do":"add","id":"leg1","k":"cyl","r":1.6,"h":41,"at":[11,0,20.5]},{"do":"ring","id":"leg1","n":3,"r":11}]\n';
/* what soCleanOps dropped, as sentences: "2: size to" is "ปรับขนาดไม่ได้ ค่าที่บอกใช้ไม่ได้" (palops.js) */
/* ---------- the pen over the figure (inoMarks of inkorder.js): what each mark may mean ----------
   it: the box, M: the marks, T: writing that was read [{ t, ids, b }], all in units of the picture. -> [{ ids, alt: [{ ops, say }] }]. The
   figure is asked, not the paper: what lies under the ring, whether all of it is one face, which part a cross covers, along which edge an
   arrow runs. What is not certain is left out */
const SO_AXN = [['ย้ายออกมาด้านหน้า', 'ย้ายไปด้านหลัง'], ['ย้ายไปทางขวา', 'ย้ายไปทางซ้าย'], ['ย้ายขึ้น', 'ย้ายลง']], SO_AXM = [['กว้างขึ้น', 'แคบลง'], ['ยาวขึ้น', 'สั้นลง'], ['สูงขึ้น', 'เตี้ยลง']], SO_AXK = ['w', 'l', 'h'], SO_AXW = ['กว้าง', 'ยาว', 'สูง'], SO_SIDE3 = [['front', 'back'], ['right', 'left'], ['top', 'bottom']];
/* a number as one says it: 2.5, 12, 4.2 */
const soNeat = (v) => { const p = Math.pow(10, Math.floor(Math.log10(Math.abs(v) || 1))), m = Math.abs(v) / p, k = m < 2 ? 10 : m < 5 ? 5 : 2; return +(Math.sign(v) * Math.round(m * k) / k * p).toPrecision(4); };
function soMarks(it, M, T) {
  if (typeof slReady !== 'function' || !M.length && !T.length) return []; const f = sgClean(it.solid); if (f.net || f.test || !f.parts.length) return [];
  const w = it.w || 400, h = w * f.as, o = slReady(f, 24), cam = f.view || SL_CAM, v = slView(cam, o.C, slFit(o, w, h, cam[1]), w, h), far = 6 * o.R + 10, u = f.unit, out = [], used = new Set(), n = f.parts.length, nm = new Map(soThings(it).map((q) => [q.id, q.name])), whole = soBox(f.parts), on = (i) => (n > 1 ? nm.get(f.parts[i].id) + ' ' : '');
  const hit = (p) => { const r = sgPick(o.L, sgAdd(v.from(p[0], p[1]), v.d, far), sgMul(v.d, -1), 1e-9, o.half ? o.pl : null); return r && r.hit; }, B = o.L.map((b) => b.bb), mid2 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], some = (P, k) => Array.from({ length: Math.min(k, P.length) }, (_, i) => P[Math.floor(i * P.length / Math.min(k, P.length))]), along = (a, b, k) => Array.from({ length: k }, (_, i) => [a[0] + (b[0] - a[0]) * (i + 0.5) / k, a[1] + (b[1] - a[1]) * (i + 0.5) / k]);
  /* the axes as they lie on the paper */ const ax = [0, 1, 2].map((i) => { const e = [0, 0, 0]; e[i] = 1; return [v.k * sgDot(e, v.R), -v.k * sgDot(e, v.U)]; }), axis = (d) => { const l = Math.hypot(d[0], d[1]), L = ax.map((s, i) => { const m = Math.hypot(s[0], s[1]); return { i, m, c: m > 0.28 * v.k ? (s[0] * d[0] + s[1] * d[1]) / (m * l) : 0 }; }).sort((a, b) => Math.abs(b.c) - Math.abs(a.c)); return Math.abs(L[0].c) > 0.95 && Math.abs(L[0].c) - Math.abs(L[1].c) > 0.05 ? { i: L[0].i, by: Math.sign(L[0].c) * l / L[0].m } : null; };
  const most = (H, k) => { const c = {}; let b = -1; for (const x of H) if (x) { c[x.i] = (c[x.i] || 0) + 1; if (b < 0 || c[x.i] > c[b]) b = x.i; } return b >= 0 && c[b] >= k * H.length ? b : -1; }, put = (ids, alt) => { alt = alt.filter(Boolean); if (alt.length) { ids.forEach((i) => used.add(i)); out.push({ ids, alt }); } };
  const gap = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0), boxOf = (P) => P.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]);
  /* a length that was written: { v } in the unit of the figure, or null */
  const len = (t) => { const m = /^[⌀øØ=:\s]*(\d+(?:[.,]\d+)?)\s*(.*?)\s*$/.exec(String(t).replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d)).replace(/\$/g, '')); if (!m) return null; let k = 1; if (m[2]) { const U = SO_UW.slice(1, 5).find((x) => new RegExp('^(?:' + x[1] + ')$', 'i').test(m[2])); if (!U) return null; k = u === U[0] ? 1 : SO_IN[u] && SO_IN[U[0]] ? SO_IN[U[0]] / SO_IN[u] : 0; } const x = +(+m[1].replace(',', '.') * k).toPrecision(6); return x > 0.01 && x < SG_BIG ? { v: x } : null; };
  const N = T.map((t) => Object.assign({ L: len(t.t) }, t)), beside = (b, d) => { const L = N.filter((t) => t.L && !used.has(t.ids[0]) && gap(t.b, b) < d).sort((p, q) => gap(p.b, b) - gap(q.b, b)); return L[0]; };
  /* rings: all on one flat face, clearly smaller than it */
  for (const m of M.filter((x) => x.k === 'ring')) {
    const H = some(m.P, 28).map(hit).concat(hit(m.c)); if (H.some((x) => !x) || new Set(H.map((x) => x.i)).size > 1) continue; const i = H[0].i, q = f.parts[i], P = H.map((x) => x.p), s = [0, 1, 2].map((k) => { const a = P.map((p) => p[k]); return Math.max(...a) - Math.min(...a); }), a = [0, 1, 2].find((k) => s[k] < 1e-6 * o.R); if (a == null) continue; const c = soMidOf(B[i]), side = SO_SIDE3[a][P[0][a] > c[a] ? 0 : 1], S1 = soSide(q, side), E = S1 && soPull(q, S1[0]); if (!E) continue;
    const want = { top: [[0, 1, 0], [-1, 0, 0]], bottom: [[0, 1, 0], [1, 0, 0]], front: [[0, 1, 0], [0, 0, 1]], back: [[0, -1, 0], [0, 0, 1]], right: [[-1, 0, 0], [0, 0, 1]], left: [[1, 0, 0], [0, 0, 1]] }[side], b = sgLoopB(E.p), at0 = sgAdd(E.at, sgTurn(E.R, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0])), R1 = P.slice(0, -1).map((p) => want.map((e) => sgDot(sgSub(p, at0), e))), X = [0, 1].map((k) => [Math.min(...R1.map((p) => p[k])), Math.max(...R1.map((p) => p[k]))]), face = want.map((e) => { const k = e.findIndex((z) => Math.abs(z) > 0.5); return B[i][1][k] - B[i][0][k]; });
    const t = beside(boxOf(m.P), 34), d = t ? t.L.v : soNeat(Math.sqrt((X[0][1] - X[0][0]) * (X[1][1] - X[1][0]))); if (!t && (d > 0.86 * Math.min(...face) || d < 0.02 * Math.min(...face))) continue; const at = X.map((x, k) => { const z = (x[0] + x[1]) / 2; return Math.abs(z) < 0.07 * face[k] ? 0 : +(Math.round(z / (0.01 * Math.max(...face))) * 0.01 * Math.max(...face)).toPrecision(4); });
    put(m.ids.concat(t ? t.ids : []), [{ ops: [{ do: 'hole', id: q.id, side, at, d }], say: on(i) + 'เจาะรูกว้าง' + SO_NB + soQ(d, u) }]);
  }
  /* crossed out: most of the cross lies on one part, and it is not a small letter in a corner of it */
  const seen = B.map(() => null), view = (i) => { if (seen[i]) return seen[i]; const C = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => v.to([B[i][k & 1][0], B[i][k >> 1 & 1][1], B[i][k >> 2 & 1][2]])), b = boxOf(C), G = [], g = 22; for (let x = 0; x < g; x++) for (let y = 0; y < g; y++) { const p = [b[0] + (b[2] - b[0]) * (x + 0.5) / g, b[1] + (b[3] - b[1]) * (y + 0.5) / g], r = hit(p); if (r && r.i === i) G.push([p, r.face]); } return (seen[i] = { b, G, dx: (b[2] - b[0]) / g, dy: (b[3] - b[1]) / g }); };
  const del = (i) => (n > 1 ? { ops: [{ do: 'del', id: f.parts[i].id }], say: 'ลบ ' + nm.get(f.parts[i].id) } : null), big = (b, V) => { const e = boxOf(V.G.map((x) => x[0])); return V.G.length > 3 && Math.max((b[2] - b[0]) / Math.max(1, e[2] - e[0]), (b[3] - b[1]) / Math.max(1, e[3] - e[1])) > 0.45 && (b[2] - b[0]) * (b[3] - b[1]) > 0.08 * (e[2] - e[0]) * (e[3] - e[1]); };
  for (const m of M.filter((x) => x.k === 'cross')) { const b = m.b, H = along([b[0], b[1]], [b[2], b[3]], 13).concat(along([b[2], b[1]], [b[0], b[3]], 13)).map(hit), c = hit(m.c), i = c ? c.i : -1; if (i < 0 || most(H.filter(Boolean), 0.6) !== i || !big(b, view(i))) continue; put(m.ids, [del(i)]); }
  /* rubbed over or shaded: the face, or the part, is covered. A highlighter colours; a pen in a colour may mean either */
  for (const m of M.filter((x) => x.k === 'shade')) {
    if (m.mix) continue; const P = some(m.P, 160), H = P.map(hit), i = most(H, 0.72); if (i < 0) continue; const V = view(i), r = Math.max((m.w || 3) * 0.6, 1.1 * Math.max(V.dx, V.dy), m.many ? 9 : 7), cov = (G) => (G.length ? G.filter((g) => m.P.some((p) => Math.abs(p[0] - g[0][0]) < r && Math.abs(p[1] - g[0][1]) < r)).length / G.length : 0), F1 = {}; for (const g of V.G) (F1[g[1]] = F1[g[1]] || []).push(g); if (Math.max(cov(V.G), ...Object.values(F1).filter((G) => G.length > 0.12 * V.G.length).map(cov)) < 0.5) continue;
    const c = /^#[0-9a-f]{6}$/i.test(m.c || '') ? m.c.toUpperCase() : '', x = c ? [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)) : [0, 0, 0], ink = Math.max(...x) - Math.min(...x) < 60 && !m.hl, col = c && !ink ? { ops: [{ do: 'color', id: f.parts[i].id, c }], say: on(i) + 'ทาสีนี้' } : null; put(m.ids, m.hl ? [col] : m.many ? [col] : [del(i), col]);
  }
  /* an arrow from a part: that way along an edge. From the side it points to, the part may be made longer; it may be moved as well */
  for (const m of M.filter((x) => x.k === 'arrow')) {
    if (T.concat((M.words || [])).some((t) => gap(t.b, [m.b[0], m.b[1], m.b[0], m.b[1]]) < 30)) continue; /* a note with an arrow from what it is about */
    const d = [m.b[0] - m.a[0], m.b[1] - m.a[1]], l = Math.hypot(d[0], d[1]) || 1, A = axis(d); if (!A) continue; let s = null; for (let k = 0; k < 7 && !s; k++) s = hit([m.a[0] - d[0] / l * k * 3, m.a[1] - d[1] / l * k * 3]); if (!s) continue; const i = s.i, q = f.parts[i], a = A.i, g = Math.sign(A.by), by = Math.abs(soNeat(A.by)), e = B[i], z = (s.p[a] - e[0][a]) / (e[1][a] - e[0][a] || 1), edge = g > 0 ? z : 1 - z, L0 = e[1][a] - e[0][a]; if (!(by > 0.02 * L0)) continue;
    const step = [0, 0, 0]; step[a] = g * by / 2; const fits = (sg) => { const ops = [{ do: 'size', id: q.id, key: SO_AXK[a], by: sg * by }].concat(a === 2 ? [] : [{ do: 'move', id: q.id, by: step }]); let y = null; try { y = soRun0(it, ops); } catch (x) { return null; } const P2 = y && y.data.parts.find((x) => x.id === q.id); if (!P2) return null; const b2 = soBody(P2).bb, dl = b2[1][a] - b2[0][a] - L0; return Math.abs(dl - sg * by) < 0.03 * by + 1e-6 ? { ops, say: on(i) + SO_AXM[a][sg > 0 ? 0 : 1] + SO_NB + soQ(by, u) } : null; };
    const mv = [0, 0, 0]; mv[a] = g * by; const move = n > 1 ? { ops: [{ do: 'move', id: q.id, by: mv }], say: on(i) + SO_AXN[a][g > 0 ? 0 : 1] + SO_NB + soQ(by, u) } : null, longer = edge > 0.55 && !(a === 2 && g < 0) ? fits(1) : null, shorter = edge < 0.2 && by < 0.9 * L0 && !(a === 2 && g > 0) ? fits(-1) : null; put(m.ids, [longer || shorter, move]);
  }
  /* one line right across the figure, level or upright: cut there */
  const K = M.filter((x) => x.k === 'line').map((m) => { const H = along(m.a, m.b, 40).map(hit), a = H.findIndex(Boolean), z = H.length - 1 - H.slice().reverse().findIndex(Boolean), g = Math.abs(Math.atan2(m.b[1] - m.a[1], m.b[0] - m.a[0]) * 180 / Math.PI) % 180, lv = Math.min(g, 180 - g); return a > 0 && z < H.length - 1 && z - a > 12 && !hit(m.a) && !hit(m.b) && H.slice(a, z + 1).every(Boolean) ? { m, H: H.slice(a, z + 1), lv } : null; }).filter(Boolean);
  if (K.length === 1 && (K[0].lv < 13 || K[0].lv > 78)) { const { m, H, lv } = K[0], c = soMidOf(whole); if (lv < 13) { const z = H.map((x) => x.p[2]).sort((p, q) => p - q)[H.length >> 1], z1 = Math.max(...H.map((x) => x.p[2])) - Math.min(...H.map((x) => x.p[2])); if (z1 < 0.85 * (whole[1][2] - whole[0][2])) put(m.ids, [{ ops: [{ do: 'cut', dir: 'level', z: +z.toPrecision(4) }], say: 'ผ่าแนวนอน ตามเส้นที่ขีด' }]); }
    else { const s = [0, 1].map((k) => Math.max(...H.map((x) => x.p[k])) - Math.min(...H.map((x) => x.p[k]))), k = s[1] <= s[0] ? 1 : 0, p = H.reduce((t, x) => t + x.p[k], 0) / H.length - c[k]; if (s[k] < 0.3 * (whole[1][k] - whole[0][k])) put(m.ids, [{ ops: [{ do: 'cut', dir: k ? 'side' : 'front', p: +p.toPrecision(4) }], say: 'ผ่าแนวตั้ง ตามเส้นที่ขีด' }]); } }
  /* what was written and read: an order in words, a number on a dimension line, a number beside a part */
  const partAt = (b) => { const c = hit([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); if (c) return c.i; const L = B.map((_, i) => [i, view(i).G.length ? gap(b, boxOf(view(i).G.map((x) => x[0]))) : 1e9]).sort((p, q) => p[1] - q[1]); return L[0][1] < 60 && (L.length < 2 || L[1][1] > L[0][1] + 12) ? L[0][0] : n === 1 ? 0 : -1; };
  for (const t of N) {
    if (t.ids.some((x) => used.has(x))) continue; const i = partAt(t.b), id = i >= 0 ? f.parts[i].id : '';
    if (!t.L) { let r = null; try { r = soRead(t.t, it, id); } catch (e) { r = null; } if (r && r.sure && !r.ask && !r.neu && r.ops.length && !r.ops.some((x) => x.do === 'tell' || x.do === 'new')) put(t.ids, [{ ops: r.ops, say: t.t.slice(0, 60) }]); continue; }
    const D = M.filter((m) => (m.k === 'dim' || (m.k === 'line' && Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) > 40)) && !m.ids.some((x) => used.has(x)) && gap(t.b, boxOf([m.a, m.b])) < 30).sort((p, q) => (p.k === 'dim' ? 0 : 1) - (q.k === 'dim' ? 0 : 1))[0];
    if (D) { const A = axis([D.b[0] - D.a[0], D.b[1] - D.a[1]]); if (!A) continue; const a = A.i, l = Math.abs(A.by), m = mid2(D.a, D.b), near = B.map((b, j) => { const G = view(j).G; return { j, r: (b[1][a] - b[0][a]) / l, g: G.length ? gap([m[0], m[1], m[0], m[1]], boxOf(G.map((x) => x[0]))) : 1e9 }; }).filter((x) => Math.abs(x.r - 1) < 0.2 && x.g < 90).sort((p, q) => p.g - q.g || Math.abs(p.r - 1) - Math.abs(q.r - 1)), all = (whole[1][a] - whole[0][a]) / l, W1 = n > 1 && Math.abs(all - 1) < 0.2 && !near.some((x) => Math.abs((B[x.j][1][a] - B[x.j][0][a]) / l - all) < 0.01), alt = near.slice(0, 1).map((x) => ({ ops: [{ do: 'size', id: f.parts[x.j].id, key: SO_AXK[a], to: t.L.v }], say: on(x.j) + SO_AXW[a] + SO_NB + soQ(t.L.v, u) })).concat(W1 ? [{ ops: [{ do: 'size', id: 'all', key: SO_AXK[a], to: t.L.v }], say: 'ทั้งชิ้น ' + SO_AXW[a] + SO_NB + soQ(t.L.v, u) }] : []); put(t.ids.concat(D.ids), alt); continue; }
    if (i < 0) continue; const q = f.parts[i], K1 = q.k === 'sph' ? [['d', 'กว้าง']] : [2, 1, 0].map((a) => [SO_AXK[a], SO_AXW[a]]), had = new Set(); put(t.ids, K1.map(([k, name]) => { const ops = [{ do: 'size', id: q.id, key: k, to: t.L.v }]; let j = ''; try { j = JSON.stringify(soRun0(it, ops).data.parts); } catch (e) { return null; } if (had.has(j)) return null; had.add(j); return { ops, say: on(i) + name + SO_NB + soQ(t.L.v, u) }; }));
  }
  return out;
}

const SO_VERB = { new: 'สร้างชิ้นใหม่', add: 'เพิ่มชิ้น', kind: 'เปลี่ยนรูปทรง', del: 'ลบ', copy: 'ทำสำเนา', size: 'ปรับขนาด', move: 'ย้าย', place: 'วาง', floor: 'วางบนพื้น', turn: 'หมุน', color: 'เปลี่ยนสี', mat: 'เปลี่ยนวัสดุ', clear: 'ทำให้ใส', hole: 'เจาะรู', holes: 'ปรับรู', hollow: 'ทำให้กลวง', row: 'เรียงเป็นแถว', ring: 'เรียงเป็นวง', test: 'ทดสอบ', own: 'ใส่ค่าวัสดุ', cmp: 'เทียบวัสดุ', unit: 'เปลี่ยนหน่วย', view: 'เปลี่ยนมุมมอง', cut: 'ผ่า', net: 'คลี่', marks: 'แสดงเส้นบอกขนาด' }, SO_NOS = { id: 'หาชิ้นนั้นไม่เจอ', to: 'ค่าที่บอกใช้ไม่ได้', c: 'ไม่รู้จักสีนั้น', m: 'ไม่รู้จักวัสดุนั้น', k: 'ไม่รู้จักรูปทรงนั้น', make: 'ไม่รู้จักของชิ้นนั้น', rel: 'ไม่รู้จักตำแหน่งนั้น', p: 'เส้นรูปทรงใช้ไม่ได้' };
const soNot = (why) => why.map((w) => { const m = /^\d+: (\w+) (\S+)$/.exec(w); return !m ? w.replace(/^\d+: /, '') : (SO_VERB[m[1]] || 'ทำแบบนั้น') + 'ไม่ได้ ' + (Object.prototype.hasOwnProperty.call(SO_NOS, m[2]) ? SO_NOS[m[2]] : SO_NOS.to); });
const slOps = {
  field: 'solid', schema: SO_SCHEMA, name: (it) => { const P = sgClean(it.solid).parts; return P.length === 1 ? sgName(P[0]) : 'รูปทรง' + SO_NB + P.length + SO_NB + 'ชิ้น'; }, things: soThings, no: soNot, read: soRead, clean: soCleanOps, run: soRun, marks: soMarks,
  /* beyond the contract, each may be missing in another room: spots where the parts are in the picture; talk of making something; the
     words by which a new thing may be ordered; a figure newer than this app is left alone; put it on the page */
  touched: () => { if (typeof SLR === 'undefined') return null; for (const r of SLR.values()) if (r.open && r.cv && r.cv.isConnected) { const q = r.f.parts[r.sel]; return { id: r.id, part: q ? q.id : '' }; } return null; }, spots: soSpots, makes: (t) => { const s = soNorm(t); const k = Object.keys(SO_MAKE).find((x) => new RegExp(SO_MAKE[x].w).test(s)); return k ? { make: k, th: SO_MAKE[k].th } : null; }, known: (it) => sgKnown(it.solid), title: (d) => (typeof slTitle === 'function' ? slTitle(d) : ''), put: (d) => (typeof slPut === 'function' ? slPut(d) : false)
};
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { slOps, soNorm, soNeat, soHole, soHollow, soMake, soStretch, soEuler, soClause, soTest, SO_MAKE, SO_DO, SO_MAT, SO_FIN, soKey });

