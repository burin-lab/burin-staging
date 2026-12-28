/* BURIN part: fluid (loaded when first used) */
/* ---------- moving fluids, the computation (task 9.11): time-dependent flow in two dimensions on a grid. flCore() is one
   self-contained function on purpose: fluid.js starts it in a worker of its own (from its text), so the page never waits for it;
   without workers it runs a slice at a time in the page, and tests/t_fluid.js runs it alone, stepping the time itself.

   Method: lattice Boltzmann, D2Q9. Central moments are relaxed (De Rosis 2016): shear moments with the viscosity, all others at
   once to equilibrium, which stays stable at low viscosity; a small eddy viscosity (Smagorinsky, Cs = 0.12) stands for eddies
   smaller than a cell. Curved surfaces: the wall is met where it really is between two nodes (Bouzidi, Firdaouss, Lallemand 2001).
   Forces: momentum exchange at the surface. Why the processor and typed arrays, not WebGL: see the head of fluid.js.

   Grid: nx by ny nodes with one ghost node all round; row 1 is the top. Lattice units: dx = dt = 1, cs2 = 1/3, density about 1 ---------- */
function flCore() {
  'use strict';
  const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1], CY = [0, 0, 1, 0, -1, 1, 1, -1, -1], OP = [0, 3, 4, 1, 2, 7, 8, 5, 6];
  const WT = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
  const SUB = 4, CS2 = 0.12 * 0.12, UMAX = 0.36;
  const feq = (i, r, u, v) => { const cu = 3 * (CX[i] * u + CY[i] * v); return WT[i] * r * (1 + cu + 0.5 * cu * cu - 1.5 * (u * u + v * v)); };

  /* the inner loops as WebAssembly (tools/fluidk.c, written here by tools/fluidk.py); null: the JavaScript ones below run */
  const K_SIMD = 'AGFzbQEAAAABJgNgDH9/f39/f39/f399fQBgC39/f39/f39/f399AGAFf39/f38AAg8BA2VudgZtZW1vcnkCAAEDBAMAAQIEBQFwAQEBBgcBfwFBgCgLBxsDB2NvbGxpZGUAAAVjYXJyeQABBXNoYXJwAAIKrykDwgsDA3sSfxF7AkAgB0EBSA0AIAZBAUgNACAL/RMhDCAK/RMhDSAKjP0TIQ4gACAJQQV0Ig8gCEEDdCIQamohESAJQRhsIhIgCEECdCITaiABakEEaiEIIA8gE2ogAWpBBGohDyAJQRxsIhQgE2ogAWpBBGohFSAJQRRsIhYgE2ogAWpBBGohFyAJQQR0IhggE2ogAWpBBGohGSAJQQxsIBNqIhogAWpBBGohGyAUIBBqIABqQQhqIRQgGCAQaiAAakEEaiEQIBogAGpBCGohGCAFQQRqIRwgACAWaiEFIAlBA3QiHSAAakEEaiEWIAAgE2ohGiABIBNBBGoiHmohHyAEIB5qIQQgAyAeaiEDIAIgHmohHiASIABqQQhqIQIgACAJQQJ0IBNqIiBqIQkgHSATaiABakEEaiESICAgAWpBBGohHUEBISADQEEAIQFBASEAA0AgHyABaiAWIAFq/QAAACIhIBogAWpBBGr9AAAA/eQBIBAgAWr9AAAAIiL95AEgBSABav0AAAAiIyAJIAFq/QAAAP3kASARIAFq/QAAACIk/eQBIiUgAiABav0AAAAiJiAYIAFq/QAAAP3kASAUIAFq/QAAACIn/eQBIij95AEiKf3kAf0MzczMP83MzD/NzMw/zczMP/3qAf0MAAAAPwAAAD8AAAA/AAAAPyIq/esBIisgK/0Mq6qqPquqqj6rqqo+q6qqPv3mASIsICkgK/0MAACAPwAAgD8AAIA/AACAPyItICv95wEiLiAjICH95AEgJv3kASIvICcgIv3kASAk/eQBIjD95QH95gEgDf3qASAO/esBIiEgIf3mASIxIC4gJSAo/eUB/eYBIA396gEgDv3rASIiICL95gEiJf3lAf3mASAvIDD95AH95QH95AEiKCAq/eYBIC39DAAAAEAAAABAAAAAQAAAAEAgLiAM/eYBICggKP3mASAq/eYBICMgJ/3kASAmICT95AEgKyAiICH95gEiJv3mASIo/eQB/eUBIiMgI/3mASIkICT95AH95AH94wH95gEgHCABav0AAAAiJCAk/eYB/eQB/eMBICT95AH95wH95QEiLv3mASIk/eUBIikgMSAr/eYB/eQBIicgJSAr/eYBICz95AEgJP3kASIk/eQB/eUBICb9DAAAgEAAAIBAAACAQAAAgED95gEgLiAj/eYBIib95gEgK/0MOY7jPTmO4z05juM9OY7jPf3mAf3kASApICX95gH95AEgJCAx/eYB/eQBIiP95AH9CwAAIB0gAWogJCAj/eUBICr95gEiMSAiICv95gEgJyAi/eYBICYgJv3kASIlICH95gH95AEiLv3lASAq/eYBIin95AH9CwAAIBsgAWogMSAp/eUB/QsAACASIAFqICcgI/3lASAq/eYBIicgISAr/eYBICQgIf3mASAlICL95gH95AEiJP3lASAq/eYBIir95AH9CwAAIBkgAWogJyAq/eUB/QsAACAXIAFqICMgJiAo/eQBIib95AH9DAAAgD4AAIA+AACAPgAAgD4iKv3mASInIC4gJP3kASAq/eYBIjH95AH9CwAAIBUgAWogJyAx/eUB/QsAACAPIAFqICMgJv3lASAq/eYBIiMgLiAk/eUBICr95gEiKv3kAf0LAAAgHiABaiAr/QsAACADIAFqICL9CwAAIAQgAWogIf0LAAAgCCABaiAjICr95QH9CwAAIAFBEGohASAAQQRqIgAgBkwNAAsgCCATaiEIIA8gE2ohDyAVIBNqIRUgFyATaiEXIBkgE2ohGSASIBNqIRIgGyATaiEbIB0gE2ohHSAfIBNqIR8gBCATaiEEIAMgE2ohAyAeIBNqIR4gESATaiERIBQgE2ohFCACIBNqIQIgBSATaiEFIBAgE2ohECAYIBNqIRggFiATaiEWIAkgE2ohCSAaIBNqIRogICAHRiEBICBBAWohICABRQ0ACwsLsRYLEn8BfQN7AX0BewF9AXsSfwJ9CXsCfQJAIAZBAUgNACAEQQRqIgsgBUECdCIMaiENIAdBBEkgBUH8////A3FFciEOIAlBAnQhDyADQQRqIRAgAkEEaiERIAVB/P///wdxIRIgCEF/aiETIAdB/P///wdxIhRBAXIhFSAEIAxqIhYgB0ECdCIXaiEYIBYgB0EBaiIZQQJ0IhpqIRsgBCAaaiEcIApDAABAP5QiHf0TIR4gCkMAAIA+lCIK/RMhHyAF/REhICAGskOuR4G/kiIh/RMhIiAFskOuR4G/kiIj/RMhJEEAISUgB0EQSSAEIAVBDGwiJmoiJyAHQX9qIihBA3QiKWogJ0kgBCAFQQN0IipqIisgKWogK0kgCyAqaiIaIClqIBpJICdBBGoiLCApaiAsSXIgKEH/////AUtycnJyIBogJyAHQQN0IihqIilJICwgBCAoaiAqaiIoSXEgGiAEIBdqIi1JICggBEtxciAaIC1BBGoiLkkgCyAoSXFyIBogLUEIaiIvSSAEQQhqIjAgKElxciAaIAQgFyAMamoiMUkgFiAoSXFyIBogMUEEaiIySSAWQQRqIjMgKElxciAaIC8gDGoiNEkgFkEIaiI1IChJcXIgGiAoQXxqIhdJICsgKElxciAaIClBfGoiNkkgJyAoSXFyICwgLUkgKSAES3FyICcgLUkiGiALIClJcXIgLCAvSSAwIClJcXIgLCAxSSAWIClJcXIgJyAxSSIoIDMgKUlxciAsIDRJIDUgKUlxciAsIBdJICsgKUlxciAsIDZJICcgKUlxciAXIARLICsgLUlxciA2IARLIBpxciALIBdJICsgLklxciALIDZJICcgLklxciAwIBdJICsgL0lxciAwIDZJICcgL0lxciAWIBdJICsgMUlxciAWIDZJIChxciAzIBdJICsgMklxciAzIDZJICcgMklxciA1IBdJICsgNElxciA1IDZJICcgNElxciArIDZJICcgF0lxcnJBAXEhLgNAICUiMEEBaiElAkAgB0EBSCIzDQAgJUEBdkEBIDAbIhogEyAaIAhIIhobIS9DAACAP0MAAIA+QwAAQD8gMEEBcRtDAAAAACAwG0MAAIA/IBobIjeTIThBASEaAkAgDg0AIBAgDyAvbCIaaiEoIBEgGmohLCARIAkgL0ECdEEEamwiGmohFyAQIBpqITYgN/0TITkgOP0TITpBACEaIBQhKQNAIAsgGmogFyAaav0AAgAgOf3mASAsIBpq/QACACA6/eYB/eQB/QsCACANIBpqIDYgGmr9AAIAIDn95gEgKCAaav0AAgAgOv3mAf3kAf0LAgAgGkEQaiEaIClBfGoiKQ0ACyAVIRogFCAHRg0BCyACIA8gL2wiKSAaQQJ0IjFqIixqISggAyAsaiEsIAIgKSAJIBpqQQJ0aiIpaiEXIAMgKWohNiAZIBprISkgBCAxaiEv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', K_PLAIN = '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';
  let KM = null, kind = 'js';
  if (typeof WebAssembly === 'object' && typeof atob === 'function') for (const [k, b] of [['simd', K_SIMD], ['wasm', K_PLAIN]]) {
    if (KM || !b) continue;
    try { const by = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)); if (WebAssembly.validate(by)) { KM = new WebAssembly.Module(by); kind = k; } } catch (e) { KM = null; }
  }
  const use = (k) => { if (k === 'js') { KM = null; kind = 'js'; } return kind; };

  /* o: nx, ny, wall ('open' above and below, 'ground' a floor, 'pipe' walls on both sides, 'slip' the smooth walls of a wind tunnel), par (the pipe is fed with a developed profile) */
  function make(o) {
    const nx = o.nx, ny = o.ny, S = ((nx + 2 + 3) >> 2) << 2, N = S * (ny + 2);
    /* all arrays in one piece of memory, so the WebAssembly loops see them: 18 of the flow, density and speed, the relaxation time by
       column, and three of dye at twice the grid */
    const dn = nx * ny * 4, bytes = 4 * (N * 21 + S + dn * 3 + nx * 8 + 16) + 8192; let mem = null, ex = null;
    if (KM) try { mem = new WebAssembly.Memory({ initial: Math.ceil(bytes / 65536) }); ex = new WebAssembly.Instance(KM, { env: { memory: mem } }).exports; } catch (e) { mem = ex = null; }
    const buf = mem ? mem.buffer : new ArrayBuffer(bytes); let off = 8192; const arr = (n) => { const a = new Float32Array(buf, off, n); off += n * 4; return a; };
    const f = [], g = []; for (let i = 0; i < 9; i++) f.push(arr(N).fill(WT[i])); for (let i = 0; i < 9; i++) g.push(arr(N).fill(WT[i]));
    const s = { nx, ny, S, N, wall: o.wall || 'open', par: !!o.par, u: o.u || 0.08, nu: o.nu || 0.01, t: 0, ramp: 0, ri: 1, uo: 0,
      F: f, G: g, ex, solid: new Uint8Array(N), rho: arr(N).fill(1), ux: arr(N), uy: arr(N), tau: arr(S), dye: null, dy: [arr(dn), arr(dn), arr(dn)], rows: arr(nx * 8 + 16), dead: new Int32Array(0),
      mask: null, links: null, fx: 0, fy: 0, uin: new Float32Array(ny + 2), hist: [], open: 1, bad: 0 };
    setMask(s, null); return s;
  }
  /* shapes in units of the box width: { p: [[x, y], ...] } filled, { p, w } a line of that width. Painted at 4 x 4 a cell */
  function paint(nx, ny, shapes) {
    const w = nx * SUB, h = ny * SUB, m = new Uint8Array(w * h), k = w;
    for (const sh of shapes || []) {
      const P = sh.p; if (!P || !P.length) continue;
      if (sh.w == null) {
        let y0 = 1e9, y1 = -1e9; for (const q of P) { y0 = Math.min(y0, q[1] * k); y1 = Math.max(y1, q[1] * k); }
        for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.ceil(y1)); y++) {
          const yc = y + 0.5, X = [];
          for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const ya = P[a][1] * k, yb = P[b][1] * k; if ((ya <= yc) !== (yb <= yc)) X.push([(P[a][0] + (P[b][0] - P[a][0]) * (yc - ya) / (yb - ya)) * k, ya < yb ? 1 : -1]); }
          X.sort((a, b) => a[0] - b[0]); let wn = 0;
          for (let i = 0; i + 1 < X.length; i++) { wn += X[i][1]; if (!wn) continue; const a = Math.max(0, Math.ceil(X[i][0] - 0.5)), b = Math.min(w - 1, Math.ceil(X[i + 1][0] - 0.5) - 1); for (let x = a; x <= b; x++) m[y * w + x] = 1; }
        }
      } else {
        /* at least a cell and a half thick: thinner, and the flow would slip through between two nodes */
        const r = Math.max(sh.w * k / 2, 0.78 * SUB), r2 = r * r;
        for (let i = 0; i < P.length; i++) {
          const a = P[Math.max(0, i - 1)], b = P[i], ax = a[0] * k, ay = a[1] * k, dx = b[0] * k - ax, dy = b[1] * k - ay, L2 = dx * dx + dy * dy;
          const xa = Math.max(0, Math.floor(Math.min(ax, ax + dx) - r)), xb = Math.min(w - 1, Math.ceil(Math.max(ax, ax + dx) + r)), ya = Math.max(0, Math.floor(Math.min(ay, ay + dy) - r)), yb = Math.min(h - 1, Math.ceil(Math.max(ay, ay + dy) + r));
          for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const qx = x + 0.5 - ax, qy = y + 0.5 - ay, t = L2 ? Math.max(0, Math.min(1, (qx * dx + qy * dy) / L2)) : 0, ex = qx - dx * t, ey = qy - dy * t; if (ex * ex + ey * ey <= r2) m[y * w + x] = 1; }
        }
      }
    }
    return m;
  }
  /* a new shape, also while it flows: nodes that come free start with the density round them and the speed of the wall
     (vel: how fast the shape is being dragged, in cells a step) */
  function setMask(s, mask, vel) {
    const { nx, ny, S } = s, w = nx * SUB, was = s.solid, now = new Uint8Array(s.N); s.mask = mask;
    const at = (x, y) => { const X = Math.floor(x * SUB), Y = Math.floor(y * SUB); return X >= 0 && Y >= 0 && X < w && Y < ny * SUB && mask[Y * w + X]; };
    if (mask) for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++) if (at(x - 0.5, y - 0.5)) now[y * S + x] = 1;
    const L = [], Q = [], uw = vel || [0, 0];
    if (mask) for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++) {
      const n = y * S + x; if (now[n]) continue;
      for (let i = 1; i < 9; i++) {
        const sx = x - CX[i], sy = y - CY[i]; if (sx < 1 || sx > nx || sy < 1 || sy > ny || !now[sy * S + sx]) continue;
        let q = 0.5; for (let k = 1; k <= 16; k++) if (at(x - 0.5 - CX[i] * k / 16, y - 0.5 - CY[i] * k / 16)) { q = (k - 0.5) / 16; break; }
        const f = n + CX[i] + CY[i] * S; if (q < 0.5 && (now[f] || x + CX[i] < 1 || x + CX[i] > nx || y + CY[i] < 1 || y + CY[i] > ny)) q = 0.5;
        L.push(n, i); Q.push(q);
      }
    }
    for (let n = 0; n < s.N; n++) if (was[n] && !now[n]) {
      let r = 0, c = 0; for (let i = 1; i < 9; i++) { const m = n + CX[i] + CY[i] * S; if (m >= 0 && m < s.N && !was[m] && s.rho[m] > 0.5) { r += s.rho[m]; c++; } }
      r = c ? r / c : 1; for (let i = 0; i < 9; i++) s.F[i][n] = feq(i, r, uw[0], uw[1]); s.rho[n] = r; s.ux[n] = uw[0]; s.uy[n] = uw[1];
    } else if (now[n]) { if (!was[n]) for (let i = 0; i < 9; i++) s.F[i][n] = s.G[i][n] = WT[i]; s.rho[n] = 1; s.ux[n] = s.uy[n] = 0; }
    const D = []; for (let n = 0; n < s.N; n++) if (now[n]) D.push(n); s.dead = Int32Array.from(D);
    s.solid = now; s.links = Int32Array.from(L); s.q = Float32Array.from(Q); s.uw = uw;
    /* the least open share of the height: how much faster the fluid must go there (keeps the grid speed low enough) */
    let op = 1; if (mask) for (let x = 1; x <= nx; x++) { let c = 0; for (let y = 1; y <= ny; y++) c += now[y * S + x] ? 0 : 1; op = Math.min(op, c / ny); }
    s.open = op; inlet(s);
  }
  /* the inlet: even, or the profile of a developed pipe flow. Where a wall reaches the inlet it lets nothing in */
  function inlet(s) {
    const { ny, S } = s; let sum = 0, a = 0, b = 0;
    for (let y = 1; y <= ny; y++) if (!s.solid[y * S + 1]) { if (!a) a = y; b = y; }
    for (let y = 1; y <= ny; y++) { let v = 0; if (a && !s.solid[y * S + 1]) { const h = b - a + 1, e = (y - a + 0.5) / h; v = s.par ? 6 * e * (1 - e) : 1; } s.uin[y] = v; sum += v; }
    if (s.par && sum > 0) { const k = (b - a + 1) / sum; for (let y = 1; y <= ny; y++) s.uin[y] *= k; }
  }
  function collide(s) {
    const { nx, ny, S, F, G, solid } = s, R = s.rho, U = s.ux, V = s.uy, tq = s.tau;
    const f0 = F[0], f1 = F[1], f2 = F[2], f3 = F[3], f4 = F[4], f5 = F[5], f6 = F[6], f7 = F[7], f8 = F[8];
    const g0 = G[0], g1 = G[1], g2 = G[2], g3 = G[3], g4 = G[4], g5 = G[5], g6 = G[6], g7 = G[7], g8 = G[8];
    for (let y = 1; y <= ny; y++) {
      const r0 = y * S;
      for (let x = 1; x <= nx; x++) {
        const n = r0 + x; if (solid[n]) continue;
        const a0 = f0[n], a1 = f1[n - 1], a2 = f2[n - S], a3 = f3[n + 1], a4 = f4[n + S], a5 = f5[n - 1 - S], a6 = f6[n + 1 - S], a7 = f7[n + 1 + S], a8 = f8[n - 1 + S];
        const p = a1 + a5 + a8, m = a3 + a6 + a7, up = a2 + a5 + a6, dn = a4 + a7 + a8;
        let r = a0 + p + m + a2 + a4, u = (p - m) / r, v = (up - dn) / r;
        /* a guard that a flow within its limits never meets */
        if (u > UMAX) u = UMAX; else if (u < -UMAX) u = -UMAX; if (v > UMAX) v = UMAX; else if (v < -UMAX) v = -UMAX; if (r > 1.6) r = 1.6; else if (r < 0.5) r = 0.5;
        R[n] = r; U[n] = u; V[n] = v;
        const uu = u * u, vv = v * v, uv = u * v;
        /* the shear moments of the part out of balance */
        const nn = (p + m) - (up + dn) - r * (uu - vv), kk = (a5 + a7) - (a6 + a8) - r * uv;
        let tau = tq[x]; tau = 0.5 * (tau + Math.sqrt(tau * tau + 25.4558 * CS2 * Math.sqrt(0.5 * nn * nn + 2 * kk * kk) / r));
        const c = 1 - 1 / tau, d = 0.5 * c * nn, k11 = c * kk, r3 = r / 3, k20 = r3 + d, k02 = r3 - d;
        const m20 = k20 + r * uu, m02 = k02 + r * vv, m11 = k11 + r * uv, m21 = 2 * u * k11 + v * k20 + r * uu * v, m12 = 2 * v * k11 + u * k02 + r * u * vv;
        const m22 = r / 9 + uu * k02 + vv * k20 + 4 * uv * k11 + r * uu * vv, ru = r * u, rv = r * v;
        g0[n] = r - m20 - m02 + m22;
        const e1 = 0.5 * (m20 - m22), o1 = 0.5 * (ru - m12), e2 = 0.5 * (m02 - m22), o2 = 0.5 * (rv - m21), h1 = 0.25 * (m22 + m11), h2 = 0.25 * (m22 - m11), j1 = 0.25 * (m12 + m21), j2 = 0.25 * (m12 - m21);
        g1[n] = e1 + o1; g3[n] = e1 - o1; g2[n] = e2 + o2; g4[n] = e2 - o2; g5[n] = h1 + j1; g7[n] = h1 - j1; g8[n] = h2 + j2; g6[n] = h2 - j2;
      }
    }
  }
  function step(s) {
    const { nx, ny, S, F, G, solid, links, q, uw, uin } = s;
    const f0 = F[0], f1 = F[1], f2 = F[2], f3 = F[3], f4 = F[4], f5 = F[5], f6 = F[6], f7 = F[7], f8 = F[8];
    const g0 = G[0], R = s.rho, U = s.ux, V = s.uy;
    /* from rest: the inlet speeds up over the first moments, without a bang of sound */
    if (s.ramp < 1) s.ramp = Math.min(1, s.ramp + 1 / (1.2 * nx)); const rp = s.ramp * s.ramp * (3 - 2 * s.ramp) * s.u;
    /* left: the wanted speed, the density from inside. right: the pressure let go to the outside, the rest carried out */
    /* sound must leave by both ends, or the box rings like an organ pipe: a plane wave that comes to an end is let through (its
       speed and density go together, du = -+ cs d rho), only the slow mean is held to what was asked */
    let ri = 0, ci = 0, uo = 0, co = 0; for (let y = 1; y <= ny; y++) { const a = y * S + 1, b = y * S + nx; if (!solid[a]) { ri += R[a]; ci++; } if (!solid[b]) { uo += U[b]; co++; } }
    ri = ci ? ri / ci : 1; uo = co ? uo / co : 0; const lp = 1 / (2 * nx); s.ri += (ri - s.ri) * lp; s.uo += (uo - s.uo) * lp;
    const du = -0.577 * (ri - s.ri), ro1 = s.wall === 'pipe' || s.wall === 'slip' ? 1 + (uo - s.uo) / 0.577 : 1;
    /* at the start the stream is a little uneven, as in life: a perfectly even one would take minutes to begin to swing */
    const kick = s.wall !== 'pipe' && s.t < 3 * nx ? 0.25 * Math.sin(Math.PI * s.t / (3 * nx)) : 0;
    for (let y = 1; y <= ny; y++) {
      const a = y * S, n = a + 1, r = R[n], u = uin[y] * (rp + du) * (1 + kick * (y / ny - 0.5)), u2 = 1 - 1.5 * u * u, e = a + nx + 1, m = a + nx;
      f1[a] = r / 9 * (u2 + 3 * u + 4.5 * u * u); f5[a] = f8[a] = r / 36 * (u2 + 3 * u + 4.5 * u * u);
      if (solid[m]) continue;
      let ue = U[m], ve = V[m]; const ro = R[m]; if (ue < 0) { ue = 0; ve *= 0.5; }
      f3[e] = feq(3, ro1, ue, ve) + 0.9 * (f3[m] - feq(3, ro, U[m], V[m])); f6[e] = feq(6, ro1, ue, ve) + 0.9 * (f6[m] - feq(6, ro, U[m], V[m])); f7[e] = feq(7, ro1, ue, ve) + 0.9 * (f7[m] - feq(7, ro, U[m], V[m]));
    }
    /* above and below: a wall the fluid sticks to, one it slides along, or an open side: the pressure of the outside, so the
       stream can give way and a shape does not feel the box round it */
    const T = S, B = ny * S, T0 = 0, B0 = (ny + 1) * S;
    if (s.wall === 'pipe') for (let x = 0; x <= nx + 1; x++) { f2[T0 + x] = f4[T + x]; if (x <= nx) f5[T0 + x] = f7[T + x + 1]; if (x) f6[T0 + x] = f8[T + x - 1]; }
    else if (s.wall === 'slip') for (let x = 0; x <= nx + 1; x++) { f2[T0 + x] = f4[T + x]; f5[T0 + x] = f8[T + x]; f6[T0 + x] = f7[T + x]; }
    else for (let x = 0; x <= nx + 1; x++) { const n = T + Math.min(nx, Math.max(1, x)), v = V[n], m = Math.min(1, Math.max(0, v * 200)), u = U[n] + (rp - U[n]) * m, r = 1 - 1.5 * v * v * m; f2[T0 + x] = feq(2, r, u, v); f5[T0 + x] = feq(5, r, u, v); f6[T0 + x] = feq(6, r, u, v); }
    if (s.wall === 'pipe' || s.wall === 'ground') for (let x = 0; x <= nx + 1; x++) { f4[B0 + x] = f2[B + x]; if (x <= nx) f8[B0 + x] = f6[B + x + 1]; if (x) f7[B0 + x] = f5[B + x - 1]; }
    else if (s.wall === 'slip') for (let x = 0; x <= nx + 1; x++) { f4[B0 + x] = f2[B + x]; f8[B0 + x] = f5[B + x]; f7[B0 + x] = f6[B + x]; }
    else for (let x = 0; x <= nx + 1; x++) { const n = B + Math.min(nx, Math.max(1, x)), v = V[n], m = Math.min(1, Math.max(0, -v * 200)), u = U[n] + (rp - U[n]) * m, r = 1 - 1.5 * v * v * m; f4[B0 + x] = feq(4, r, u, v); f8[B0 + x] = feq(8, r, u, v); f7[B0 + x] = feq(7, r, u, v); }
    /* the surface of the shape: what hits it comes back, from where the surface is; the push on it is added up */
    let fx = 0, fy = 0;
    for (let k = 0, j = 0; k < links.length; k += 2, j++) {
      const n = links[k], i = links[k + 1], o = OP[i], d = CX[i] + CY[i] * S, qq = q[j], out = F[o][n]; let v = 6 * WT[i] * R[n] * (CX[i] * uw[0] + CY[i] * uw[1]);
      if (qq < 0.5) v += 2 * qq * out + (1 - 2 * qq) * F[o][n + d]; else v = (out + (2 * qq - 1) * F[i][n] + v) / (2 * qq);
      F[i][n - d] = v; const m = out + v - 2 * WT[i]; fx -= CX[i] * m; fy -= CY[i] * m;
    }
    s.fx = fx; s.fy = fy;
    const tau0 = 3 * s.nu + 0.5, sponge = Math.floor(nx * 0.92), tq = s.tau; for (let x = 0; x < S; x++) tq[x] = tau0 + (x > sponge ? 0.25 * (x - sponge) / (nx - sponge) : 0);
    if (s.ex) { s.ex.collide(f0.byteOffset, g0.byteOffset, R.byteOffset, U.byteOffset, V.byteOffset, tq.byteOffset, nx, ny, S, s.N, UMAX, 25.4558 * CS2); for (const n of s.dead) { R[n] = 1; U[n] = V[n] = 0; } }
    else collide(s);
    s.F = G; s.G = F; s.t++;
  }
  /* a checked run: a flow that broke anyway starts again thicker, never a picture of nonsense */
  function run(s, n, every) {
    for (let i = 0; i < n; i++) { step(s); if (!every || s.t % every === 0) { s.hist.push([s.t, s.fx, s.fy]); if (s.hist.length > 900) s.hist.splice(0, 300); } }
    let q = 0; for (let k = s.S + 1; k < s.N; k += 97) q += s.ux[k] + s.rho[k];
    if (!isFinite(q)) { s.bad++; s.nu *= 2; rest(s); }
  }
  function rest(s) { for (let i = 0; i < 9; i++) { s.F[i].fill(WT[i]); s.G[i].fill(WT[i]); } s.rho.fill(1); s.ux.fill(0); s.uy.fill(0); s.ramp = 0; s.t = 0; s.ri = 1; s.uo = 0; s.hist = []; }
  /* the speed or the thickness changed. Within the grid's limits the flow simply meets a new inlet; past them the step of time
     changes instead, and the flow now in the box is carried over in the new units (k: old speed in new units) */
  function speed(s, u, nu, k) {
    s.u = u; s.nu = nu; if (!k || Math.abs(k - 1) < 1e-6) return;
    for (let n = 0; n < s.N; n++) if (!s.solid[n]) { const r = 1 + Math.max(-0.3, Math.min(0.3, (s.rho[n] - 1) * k * k)), a = s.ux[n] * k, b = s.uy[n] * k; s.rho[n] = r; s.ux[n] = a; s.uy[n] = b; for (let i = 0; i < 9; i++) s.F[i][n] = feq(i, r, a, b); }
    s.ri = 1 + (s.ri - 1) * k * k; s.uo *= k; s.hist = [];
  }
  /* the same flow on a finer or coarser grid */
  function regrid(s, nx, ny, mask, nu) {
    const o = make({ nx, ny, wall: s.wall, par: s.par, u: s.u, nu }); setMask(o, mask); const kx = s.nx / nx, ky = s.ny / ny;
    for (let y = 1; y <= ny; y++) for (let x = 1; x <= nx; x++) { const n = y * o.S + x; if (o.solid[n]) continue; const X = Math.max(1, Math.min(s.nx, Math.round((x - 0.5) * kx + 0.5))), Y = Math.max(1, Math.min(s.ny, Math.round((y - 0.5) * ky + 0.5))), m = Y * s.S + X, r = s.rho[m], a = sample(s.ux, s, (x - 0.5) * kx, (y - 0.5) * ky), b = sample(s.uy, s, (x - 0.5) * kx, (y - 0.5) * ky); o.rho[n] = r; o.ux[n] = a; o.uy[n] = b; for (let i = 0; i < 9; i++) o.F[i][n] = feq(i, r, a, b); }
    o.ramp = s.ramp; o.t = s.t; o.ri = s.ri; o.uo = s.uo; return o;
  }
  function sample(A, s, x, y) { const fx = Math.max(1, Math.min(s.nx - 0.001, x + 0.5)), fy = Math.max(1, Math.min(s.ny - 0.001, y + 0.5)), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, n = j * s.S + i; return (A[n] * (1 - a) + A[n + 1] * a) * (1 - b) + (A[n + s.S] * (1 - a) + A[n + s.S + 1] * a) * b; }

  /* dye let in at the inlet in bands, carried on a grid twice as fine, forward and back again (MacCormack), so its edges stay sharp */
  function dyeMake(s) { const w = s.nx * 2, h = s.ny * 2; for (const a of s.dy) a.fill(0); return { w, h, a: s.dy[0], b: s.dy[1], c: s.dy[2] }; }
  function dyeStep(s, D, n, bands) {
    const { w, h } = D, { S, ux, uy } = s, k = 2 * n;
    const { a, b, c } = D, rows = s.rows, nx = s.nx, ny = s.ny, cl = (v, m) => (v < 0 ? 0 : v > m ? m : v);
    const pass = (src, dst, q) => {
      if (s.ex) { s.ex.carry(src.byteOffset, dst.byteOffset, ux.byteOffset, uy.byteOffset, rows.byteOffset, w, h, nx, ny, S, q); return; }
      const ub = rows, vb = rows.subarray(nx + 2), xm = w - 1.01, ym = h - 1.01;
      for (let y = 0; y < h; y++) {
        let j = (y + 1) >> 1, f = y & 1 ? 0.25 : 0.75; if (j < 1) { j = 1; f = 0; } if (j >= ny) { j = ny - 1; f = 1; } const m = j * S;
        for (let i = 1; i <= nx; i++) { ub[i] = ux[m + i] * (1 - f) + ux[m + i + S] * f; vb[i] = uy[m + i] * (1 - f) + uy[m + i + S] * f; }
        ub[0] = ub[1]; vb[0] = vb[1]; ub[nx + 1] = ub[nx]; vb[nx + 1] = vb[nx];
        for (let x = 0; x < w; x++) {
          const i = (x + 1) >> 1, e = x & 1 ? 0.25 : 0.75, X = cl(x - q * (ub[i] * (1 - e) + ub[i + 1] * e), xm), Y = cl(y - q * (vb[i] * (1 - e) + vb[i + 1] * e), ym);
          const C = X | 0, d = Y | 0, o = d * w + C, g = X - C, t = src[o] + (src[o + 1] - src[o]) * g, z = src[o + w] + (src[o + w + 1] - src[o + w]) * g; dst[y * w + x] = t + (z - t) * (Y - d);
        }
      }
    };
    pass(a, b, k); pass(b, c, -k);
    /* there and back again, and half of what was lost on the way added; kept between what is round it, so nothing darker than the dye appears */
    if (s.ex) s.ex.sharp(a.byteOffset, b.byteOffset, c.byteOffset, w, h);
    else for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = y * w + x, m = b[o]; if (!x || !y || x === w - 1 || y === h - 1) { c[o] = m; continue; }
      const v = m + 0.5 * (a[o] - c[o]), l = b[o - 1], r = b[o + 1], t = b[o - w], d = b[o + w]; let lo = l < r ? l : r, hi = l < r ? r : l; if (t < lo) lo = t; if (t > hi) hi = t; if (d < lo) lo = d; if (d > hi) hi = d; if (m < lo) lo = m; if (m > hi) hi = m;
      c[o] = v < lo ? lo : v > hi ? hi : v;
    }
    for (let y = 0; y < h; y++) { const z = ((y + 0.5) / h * bands) % 1, on = Math.max(0, Math.min(1, (0.25 - Math.abs(z - 0.5)) * h / bands + 0.5)); for (let x = 0; x < 3; x++) c[y * w + x] = on; }
    for (const n of s.dead) { const o = (((n / S) | 0) - 1) * 2 * w + (n % S - 1) * 2; c[o] = c[o + 1] = c[o + w] = c[o + w + 1] = 0; }
    D.a = c; D.c = a;
  }

  /* ---------- numbers ---------- */
  const flux = (s, x) => { let q = 0; for (let y = 1; y <= s.ny; y++) { const n = y * s.S + x; if (!s.solid[n]) q += s.ux[n] * s.rho[n]; } return q; };
  function press(s, x) { let p = 0, c = 0; for (let y = 1; y <= s.ny; y++) { const n = y * s.S + x; if (!s.solid[n]) { p += (s.rho[n] - 1) / 3; c++; } } return c ? p / c : 0; }
  /* the beat of the side force: times between its crossings of the middle, upward; 0 until it beats evenly */
  function beat(s) {
    const H = s.hist; if (H.length < 60) return { f: 0, amp: 0 };
    const A = H.slice(Math.floor(H.length * 0.35)); let m = 0, d = 0; for (const r of A) { m += r[2]; d += r[1]; } m /= A.length; d = Math.abs(d / A.length) || 1e-9;
    let am = 0; for (const r of A) am = Math.max(am, Math.abs(r[2] - m)); if (am < 0.02 * d) return { f: 0, amp: am };
    const T = []; let low = false; for (let i = 1; i < A.length; i++) { const a = A[i - 1][2] - m, b = A[i][2] - m; if (b < -0.2 * am) low = true; if (low && a < 0 && b >= 0) { T.push(A[i - 1][0] + (A[i][0] - A[i - 1][0]) * (-a) / (b - a)); low = false; } }
    if (T.length < 3) return { f: 0, amp: am }; const per = (T[T.length - 1] - T[0]) / (T.length - 1); let e = 0; for (let i = 1; i < T.length; i++) e = Math.max(e, Math.abs(T[i] - T[i - 1] - per) / per);
    return { f: e < 0.35 ? 1 / per : 0, amp: am, n: T.length };
  }

  /* what is closed all round (a ring drawn by hand) holds still fluid: filled. Tells whether anything can get through at all */
  function fill(m, nx, ny) {
    const w = nx * SUB, h = ny * SUB, q = new Int32Array(w * h); let a = 0, b = 0, through = false; const put = (o) => { if (!m[o]) { m[o] = 2; q[b++] = o; } };
    for (let y = 0; y < h; y++) put(y * w);
    while (a < b) { const o = q[a++], x = o % w; if (x === w - 1) through = true; if (x > 0) put(o - 1); if (x < w - 1) put(o + 1); if (o >= w) put(o - w); if (o < w * (h - 1)) put(o + w); }
    for (let y = 0; y < h; y++) put(y * w + w - 1);
    while (a < b) { const o = q[a++], x = o % w; if (x > 0) put(o - 1); if (x < w - 1) put(o + 1); if (o >= w) put(o - w); if (o < w * (h - 1)) put(o + w); }
    for (let i = 0; i < m.length; i++) m[i] = m[i] === 2 ? 0 : 1; return through;
  }

  /* ---------- the same answers in a worker or in the page: one message in, one out ---------- */
  const ALL = new Map();
  function serve(m) {
    let r = ALL.get(m.id);
    if (m.op === 'free') { ALL.delete(m.id); return null; }
    if (m.op === 'set') {
      const old = r && r.s; let s = old;
      if (!old || m.fresh || old.wall !== m.wall || old.par !== !!m.par) s = null; else if (old.nx !== m.nx) s = regrid(old, m.nx, m.ny, null, m.nu);
      const made = !s; if (!s) s = make({ nx: m.nx, ny: m.ny, wall: m.wall, par: m.par, u: m.u, nu: m.nu });
      if (!r) ALL.set(m.id, r = {}); if (s !== old) { r.dye = null; r.sent = false; } r.s = s;
      if (m.sh) { r.sh = m.sh; } if (m.sh || s !== old) { const k = paint(m.nx, m.ny, r.sh); r.through = fill(k, m.nx, m.ny); setMask(s, k, m.vel); r.sent = false; }
      if (m.vel) s.uw = m.vel;
      speed(s, r.through ? m.u : 0, m.nu, made ? 1 : m.k); s.L = m.L || 12; r.ev = Math.max(1, Math.round(s.L / (24 * Math.max(m.u, 0.005)))); r.bands = m.bands || 7; return null;
    }
    if (!r) return { id: m.id, lost: 1 };
    const s = r.s, t0 = performance.now(); let ax = 0, ay = 0, c = 0;
    const T = m.ms ? t0 + m.ms : 0; let n = 0; while (n < m.n) { const k = Math.min(4, m.n - n); run(s, k, r.ev); n += k; ax += s.fx; ay += s.fy; c++; if (T && performance.now() > T) break; }
    const { nx, ny, S } = s, N = nx * ny; let D = null;
    if (m.dye) { if (!r.dye) r.dye = dyeMake(s); dyeStep(s, r.dye, n, r.bands); const a = r.dye.a; D = m.b2 && m.b2.byteLength === a.length ? new Uint8Array(m.b2) : new Uint8Array(a.length); for (let i = 0; i < a.length; i++) D[i] = a[i] * 255; }
    const f = m.b1 && m.b1.byteLength === N * 12 ? new Float32Array(m.b1) : new Float32Array(N * 3);
    for (let y = 0; y < ny; y++) { const a = (y + 1) * S + 1; f.set(s.ux.subarray(a, a + nx), y * nx); f.set(s.uy.subarray(a, a + nx), N + y * nx); f.set(s.rho.subarray(a, a + nx), 2 * N + y * nx); }
    const x1 = Math.round(nx * 0.08), x2 = Math.round(nx * 0.88), out = { id: m.id, nx, ny, n, t: s.t, u: s.u, nu: s.nu, f: f.buffer, d: D && D.buffer, fx: ax / c, fy: ay / c, beat: beat(s), q: flux(s, Math.round(nx * 0.5)), p1: press(s, x1), p2: press(s, x2), pm: press(s, Math.round(nx * 0.5)), px: (x2 - x1) / nx, open: s.open, through: r.through, bad: s.bad, kind };
    if (!r.sent) { r.sent = true; out.mask = s.mask ? s.mask.slice().buffer : null; out.hasMask = 1; }
    out.ms = performance.now() - t0; return out;
  }
  return { SUB, serve, fill, use, kind: () => kind, make, paint, setMask, step, run, rest, speed, regrid, dyeMake, dyeStep, flux, press, beat, sample };
}
if (typeof module === 'object' && module && module.exports) module.exports = { flCore };

/* ---------- moving fluids in a box on the page (task 9.11, session 1: two dimensions). Part "fluid", switch "fluid".
   A box is ordinary data: { type: 'svg', svg: a still picture, fluid: { k, o, fl, U, w, ... } }, so a version of the app without this
   part, a thumbnail, an exported file and history show the still. What is written with the pen in the box (lines that keep the id of the
   box, s.on, switch boxink) stands in the stream.

   Where it is computed. The grid (fluidcore.js) runs in a worker of its own, in typed arrays and WebAssembly (SIMD where the
   browser has it), and the page only paints the last answer with the plain 2D canvas. WebGL was weighed and left out: on the owner's
   iPad Air 3 (A12) a heavy pass stopped the app for seconds and the clock says nothing about work the chip has not done yet; the
   particles, forces and graphs need the numbers back on the processor each frame, which is a wait for the chip every frame; and the
   worker already gives more nodes a second than the picture needs (measured: see flLog and tests/t_fluid.js). One message is under
   way at a time; nothing is asked for while the box is out of sight, stopped, or the page is being moved ---------- */
const FL_FL = { water: ['น้ำ', 998, 1.004e-6], sea: ['น้ำทะเล', 1025, 1.05e-6], air: ['อากาศ', 1.204, 1.51e-5], oil: ['น้ำมันพืช', 920, 6.5e-5], glyc: ['กลีเซอรีน', 1261, 1.12e-3], honey: ['น้ำผึ้ง', 1420, 7e-3], own: ['กำหนดเอง', 1000, 1e-6] };
const FL_G = 9.8, FL_LV = [128, 160, 200, 256, 320], FL_NB = '\u00a0';
const FLR = new Map();
const FLS = { w: null, dead: false, raf: 0, last: '', core: null, sync: false, log: [], late: 0 };
const flNum = (v, d, a, b) => { v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };

/* ---------- the data of a box, made safe (it may come from another device) ---------- */
function flClean(f) {
  f = f && typeof f === 'object' ? f : {}; const k = ['flow', 'depth', 'buoy', 'bern', 'jets'].includes(f.k) ? f.k : 'flow', o = { v: 1, k };
  o.fl = FL_FL[f.fl] ? f.fl : 'water'; if (o.fl === 'own') { o.rho = flNum(f.rho, 1000, 0.05, 2e4); o.nu = flNum(f.nu, 1e-6, 1e-8, 1); }
  if (k === 'flow') {
    o.sc = ['ven', 'step', 'pipe'].includes(f.sc) ? f.sc : ''; o.wall = o.sc ? 'pipe' : ['ground', 'pipe'].includes(f.wall) ? f.wall : 'open';
    o.o = (Array.isArray(f.o) ? f.o : []).slice(0, 5).filter((q) => Array.isArray(q) && ['cyl', 'sq', 'wing', 'bld', 'car'].includes(q[0])).map((q) => [q[0], flNum(q[1], 0.3, 0, 1), flNum(q[2], 0.25, 0, 0.5), flNum(q[3], 0.08, 0.02, 0.5), flNum(q[4], 0, -180, 180)]);
    o.U = flNum(f.U, 0.01, 1e-6, 300); o.Um = flNum(f.Um, o.U, 1e-5, 100); o.w = flNum(f.w, 0.4, 1e-3, 1e4);
    o.c = ['v', 'p', 'w'].includes(f.c) ? f.c : ''; o.par = f.par ? 1 : 0; o.str = f.str ? 1 : 0; o.dye = f.dye ? 1 : 0; o.mesh = f.mesh ? 1 : 0;
    o.g = ['lift', 'drag', 'dp'].includes(f.g) ? f.g : ''; o.cut = f.cut == null ? null : flNum(f.cut, 0.5, 0.05, 0.9);
  } else if (k === 'depth') { o.h = flNum(f.h, 1.2, 0, 10); o.air = f.air ? 1 : 0; }
  else if (k === 'buoy') { o.rb = flNum(f.rb, 700, 1, 2e4); o.s = flNum(f.s, 0.3, 0.05, 0.4); }
  else if (k === 'bern') { o.v = flNum(f.v, 1, 0.05, 6); o.r = flNum(f.r, 0.5, 0.35, 1); }
  else { o.H = flNum(f.H, 1, 0.2, 5); o.keep = f.keep === 0 ? 0 : 1; }
  if (Array.isArray(f.rf) && k === 'flow' && f.rf.length >= 2 && isFinite(f.rf[0]) && isFinite(f.rf[1])) o.rf = [f.rf[0] | 0, +f.rf[1], f.rf[2] ? 1 : 0];
  return o;
}
const flRho = (f) => (f.fl === 'own' ? f.rho : FL_FL[f.fl][1]), flNu = (f) => (f.fl === 'own' ? f.nu : FL_FL[f.fl][2]);
/* a number with its unit: three digits, the unit with it on the line */
function flU(v, u, d) {
  if (!isFinite(v)) return '-'; const a = Math.abs(v); if (a < 1e-12) return '0' + FL_NB + u;
  let p = '', k = 1; if (u && !d) { for (const [q, m] of [['M', 1e6], ['k', 1e3], ['', 1], ['m', 1e-3], ['μ', 1e-6], ['n', 1e-9]]) if (a >= m * 0.9995) { p = q; k = m; break; } if (a < 1e-9) { p = 'n'; k = 1e-9; } }
  const x = v / k, b = Math.abs(x), t = b >= 1000 ? Math.round(+x.toPrecision(3)).toLocaleString('en-US') : String(+x.toPrecision(3)); return t + (u ? FL_NB + p + u : '');
}
const flSpeed = (v) => (v >= 1 ? flU(v, 'm/s', 1) : v >= 0.01 ? flU(v * 100, 'cm/s', 1) : flU(v * 1000, 'mm/s', 1));
const flLen = (v) => (v >= 1 ? flU(v, 'm', 1) : v >= 0.01 ? flU(v * 100, 'cm', 1) : flU(v * 1000, 'mm', 1));

/* ---------- shapes, in shares of the width of the box, y down ---------- */
function flPoly(o) {
  const [k, x, y, s, a] = o, P = [];
  if (k === 'cyl') { for (let i = 0; i < 72; i++) P.push([x + s / 2 * Math.cos(i * Math.PI / 36), y + s / 2 * Math.sin(i * Math.PI / 36)]); return P; }
  if (k === 'wing') { const up = [], dn = []; for (let i = 0; i <= 36; i++) { const u = (1 - Math.cos(i * Math.PI / 36)) / 2, t = 0.6 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1036 * u * u * u * u); up.push([u, -t]); dn.unshift([u, t]); } for (const q of up.concat(dn)) P.push([(q[0] - 0.4) * s, q[1] * s]); }
  else if (k === 'sq') P.push([-s / 2, -s / 2], [s / 2, -s / 2], [s / 2, s / 2], [-s / 2, s / 2]);
  else if (k === 'bld') P.push([-s * 0.22, -s], [s * 0.22, -s], [s * 0.22, 0.02], [-s * 0.22, 0.02]);
  else for (const q of [[-0.5, -0.06], [-0.495, -0.14], [-0.44, -0.175], [-0.26, -0.2], [-0.13, -0.305], [-0.06, -0.325], [0.12, -0.325], [0.22, -0.3], [0.34, -0.21], [0.47, -0.19], [0.5, -0.15], [0.5, -0.06], [0.39, -0.045], [0.36, 0.01], [0.24, 0.01], [0.21, -0.045], [-0.2, -0.045], [-0.23, 0.01], [-0.35, 0.01], [-0.38, -0.045]]) P.push([q[0] * s, q[1] * s]);
  const c = Math.cos(a * Math.PI / 180), n = Math.sin(a * Math.PI / 180); return P.map(([u, v]) => [x + u * c - v * n, y + u * n + v * c]);
}
const FL_THR = 0.5; /* the throat of the Venturi pipe, a share of the wide part */
function flWalls(sc) {
  const R = [];
  if (sc === 'pipe') return [[[-0.01, -0.01], [1.01, -0.01], [1.01, 0.12], [-0.01, 0.12]], [[-0.01, 0.38], [1.01, 0.38], [1.01, 0.51], [-0.01, 0.51]]];
  if (sc === 'step') return [[[-0.01, 0.25], [0.24, 0.25], [0.24, 0.51], [-0.01, 0.51]]];
  if (sc === 'ven') { const h = (x) => { const t = Math.max(0, Math.min(1, x < 0.5 ? (x - 0.22) / 0.2 : (0.86 - x) / 0.28)); return 0.17 * FL_THR * (3 * t * t - 2 * t * t * t); }; const a = [[-0.01, -0.01]], b = [[-0.01, 0.51]]; for (let i = 0; i <= 60; i++) { const x = -0.01 + 1.02 * i / 60, d = 0.08 + h(x); a.push([x, d]); b.push([x, 0.5 - d]); } a.push([1.01, -0.01]); b.push([1.01, 0.51]); R.push(a, b); }
  return R;
}
/* the lines written in the box (never the highlighter), in shares of its width: [{ p, w }], a line that comes back to its start is filled */
function flInk(it, r) {
  const g = flBox(it, r), out = []; if (!g) return out;
  for (const q of allStrokes()) {
    const s = q.s; if (s.on !== it.id || s.k === 'h' || !s.p || s.p.length < 6) continue; const P = [], n = s.p.length; let L = 0;
    for (let i = 0; i < n; i += 3) { const a = [(s.p[i] / 10 - g.x) / g.w, (s.p[i + 1] / 10 - g.y) / g.w], b = P[P.length - 1]; if (b) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 0.0025) continue; L += d; } P.push(a); }
    if (P.length < 2) continue; const gap = Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]);
    if (P.length > 4 && L > 0.06 && gap < Math.max(0.03, L * 0.12)) out.push({ p: P }); out.push({ p: P, w: Math.min(0.03, (s.w || 3) / g.w) });
  }
  return out;
}
/* where the picture is on the page */
function flBox(it, r) { const cv = r.cv, d = r.el; if (!cv || !d || !d.isConnected || !cv.clientWidth) return r.gb || null; return (r.gb = { x: (it.x || 0) + d.clientLeft + cv.offsetLeft, y: (it.y || 0) + d.clientTop + cv.offsetTop, w: cv.clientWidth }); }

/* ---------- the worker, or the page itself where there is none ---------- */
function flAsk(m, tr) {
  if (!FLS.sync && !FLS.dead) {
    if (!FLS.w) try {
      const u = URL.createObjectURL(new Blob(['const C = (' + flCore.toString() + ')(); onmessage = (e) => { const r = C.serve(e.data); if (r) { const t = [r.f, r.d, r.mask].filter(Boolean); postMessage(r, t); } };'], { type: 'text/javascript' }));
      FLS.w = new Worker(u); FLS.w.onmessage = (e) => flGot(e.data); FLS.w.onerror = () => flLost(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    } catch (e) { FLS.w = null; FLS.dead = true; }
    if (FLS.w) { try { FLS.w.postMessage(m, tr || []); return; } catch (e) { FLS.dead = true; } }
  }
  if (!FLS.core) FLS.core = flCore(); const r = FLS.core.serve(m); if (r) flGot(r);
}
/* a browser that does not start the worker: everything again in the page, coarser, a few milliseconds a frame */
function flLost() { if (FLS.dead) return; FLS.dead = true; try { FLS.w.terminate(); } catch (e) { /* never ran */ } FLS.w = null; for (const r of FLR.values()) { r.busy = false; r.key = ''; r.lv = 0; r.nx = 0; } flKick(); }

/* ---------- one box ---------- */
function flRt(it) {
  let r = FLR.get(it.id);
  if (!r) { r = { id: it.id, f: flClean(it.fluid), lv: 2, key: '', nx: 0, playing: animOn() && !matchMedia('(prefers-reduced-motion: reduce)').matches, seen: 0, P: null, hist: [], bufs: [], ms: 0, cnt: 0, acc: 0, st: null, t: 0 }; if (FLS.dead) r.lv = 0; FLR.set(it.id, r); }
  return r;
}
/* tells the computation what stands in the stream and how fast it is; only what changed. All lengths in cells here */
function flSend(it, r) {
  const f = r.f, nx = FL_LV[r.lv], ny = nx / 2, ink = flInk(it, r), drag = r.dragV; r.inkN = ink.length;
  const sh = flWalls(f.sc).map((p) => ({ p })).concat(f.o.map((o) => ({ p: flPoly(o) })), ink), key = JSON.stringify([f.wall, f.sc, nx, f.o]) + ink.map((s) => s.p.length + ':' + s.p[0].map((v) => v.toFixed(4)) + s.p[s.p.length - 1].map((v) => v.toFixed(4)) + (s.w || 0)).join();
  /* the height of what stands in the stream, for the Reynolds number, the coefficients and the beat */
  if (key !== r.key || !r.L) {
    let y0 = 9, y1 = -9, open = 1; const B = new Uint8Array(200 * 100);
    for (const s of f.o.map(flPoly).concat(ink.map((q) => q.p))) for (const q of s) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    r.Lp = f.sc === 'pipe' ? 0.26 : f.sc === 'ven' ? 0.34 : f.sc === 'step' ? 0.25 : y1 > y0 ? Math.min(0.5, Math.max(0.01, y1 - Math.max(0, y0))) : 0; r.has = f.o.length + ink.length;
    r.L = f.o.length === 1 && !ink.length && f.o[0][0] === 'wing' ? f.o[0][3] : r.Lp || 0.1; r.lab = f.sc ? 'ความสูงของท่อ' : f.o.length === 1 && !ink.length && f.o[0][0] === 'wing' ? 'ความยาวปีก' : r.has ? 'ความสูงของสิ่งกีดขวาง' : 'หนึ่งในสิบของกล่อง';
    open = f.sc === 'ven' ? 0.5 : f.sc === 'pipe' ? 1 : f.sc === 'step' ? 1 : Math.max(0.3, 1 - 2 * r.Lp); r.u0 = Math.min(0.085, Math.max(0.03, 0.1 * open)); void B;
  }
  /* a wing alone is seen as in a wind tunnel with smooth walls: with open sides the stream bends away from it and half the lift is gone */
  const wall = f.wall === 'open' && f.o.length && !ink.length && f.o.every((o) => o[0] === 'wing') ? 'slip' : f.wall, dx = f.w / nx, nu = flNu(f), fresh = !r.nx || r.wallK !== wall + f.sc; let u = r.u || r.u0, k = 1;
  if (fresh) u = r.u0; else if (r.Uw && r.Uw !== f.U) { const want = u * f.U / r.Uw; u = Math.min(1.35 * r.u0, Math.max(0.4 * r.u0, want)); k = u / want; } else if (u > 1.35 * r.u0) { k = 1.35 * r.u0 / u; u = 1.35 * r.u0; }
  const cap = 0.6 * f.U * dx / nu; if (u > cap) { const v = Math.max(0.0015, cap); k *= v / u; u = v; }
  const nl = Math.min(0.9, nu * u / (f.U * dx)), S = [key, u.toFixed(6), nl.toExponential(4), drag ? 1 : 0].join('|');
  if (S === r.sentK && !drag && !fresh) return;
  r.sentK = S; r.dt = dx * u / f.U; r.dx = dx; r.u = u; r.Uw = f.U; r.wallK = wall + f.sc;
  flAsk({ op: 'set', id: r.id, nx, ny, wall, par: f.sc === 'pipe' || f.sc === 'ven', u, nu: nl, k, L: r.L * nx, fresh, bands: f.sc ? 9 : 7, vel: drag ? drag.map((v) => Math.max(-0.045, Math.min(0.045, v * nx)) /* faster than this and the wall sends out sound */) : r.hadV ? [0, 0] : null, sh: key !== r.key ? sh : null });
  r.hadV = !!drag; if (fresh) { r.P = null; r.hist = []; r.avg = null; r.t = 0; r.live = null;} r.key = key; r.nx = nx;
}
const flOne = () => { let a = null; for (const r of FLR.values()) if (r.el && r.el.isConnected && r.playing && (!a || r.touch > a.touch)) a = r; return a; };
const flFree = (id) => { flAsk({ op: 'free', id }); FLR.delete(id); };

/* every frame: the box last touched runs at the full rate, the others at a sixth; while a pen writes elsewhere the picture
   changes a quarter as often, and while the page moves not at all */
function flKick() { if (!FLS.raf && !FLS.sync) FLS.raf = requestAnimationFrame(flTick); }
function flTick(ts) {
  FLS.raf = 0; if (FLS.sync) return; let any = false; const top = flOne(), pen = S.penDown > 0 || (P.size > 0 && !FLS.drag), gap = Math.min(0.05, (ts - (FLS.ts || ts)) / 1000); FLS.ts = ts; FLS.fr = (FLS.fr || 0) + 1;
  for (const [id, r] of FLR) {
    const it = findItem(id); if (!it || !it.fluid || !r.el || !r.el.isConnected) { r.gone = (r.gone || 0) + 1; if (r.gone > 600) flFree(id); else any = true; continue; } r.gone = 0;
    if (!r.playing && !r.once) continue; if (r.lost > 6) continue; any = true;
    if (FLS.fr % 8 === 0) r.off = offView(r.cv); if (r.off || (!FLS.drag && flowMoving() && !pen) || (pen && FLS.fr % 4)) continue;
    if (r !== top && !r.once && FLS.fr % 6) continue;
    if (r.f.k !== 'flow') { flStat(it, r, gap); flPaint(it, r); continue; }
    if (r.new && !r.rush) { r.new = false; flPaint(it, r); }
    if (!r.busy) flGo(it, r);
  }
  if (any) FLS.raf = requestAnimationFrame(flTick);
}
/* the next slice. A crossing of the box takes about three seconds at the usual speed, on any grid */
function flGo(it, r, n) {
  if (FLS.fr % 8 === 0 || !r.nx || r.dirty || r.dragV || r.hadV) { flSend(it, r); r.dirty = false; }
  r.busy = true; r.askT = performance.now(); if (!n) n = Math.min(26, Math.max(2, Math.round(r.nx / (r.u0 * 185) * (r.u0 < 0.05 ? 0.7 : 1)))); if (r.rush) { n = 60; }
  const b = r.bufs.pop() || {}; flAsk({ op: 'step', id: r.id, n, dye: r.f.dye, b1: b.f, b2: b.d, ms: FLS.w || FLS.sync ? 0 : 4 }, [b.f, b.d].filter(Boolean));
}
function flGot(m) {
  const r = FLR.get(m.id); if (!r) return; r.busy = false; if (m.lost) { r.key = ''; r.nx = 0; r.sentK = ''; r.lost = (r.lost || 0) + 1; return; } r.lost = 0;
  if (r.live && r.live.f && r.live.f.byteLength) r.bufs.push({ f: r.live.f, d: r.live.d }); if (r.bufs.length > 2) r.bufs.shift();
  if (m.hasMask) { r.mask = m.mask ? new Uint8Array(m.mask) : null; r.maskN = [m.nx, m.ny]; r.maskNew = true; } m.F = new Float32Array(m.f); r.live = m; r.new = true; r.bad = m.bad; r.nsum = (r.nsum || 0) + m.n; r.tot = (r.tot || 0) + m.n;
  const dt = r.dt; r.t += m.n * dt; flMeasure(r, m);
  /* the grid follows what this device can do: the time of a slice, over half a second */
  r.ms += m.ms; r.cnt++; if (r.cnt >= 30) { const a = r.ms / r.cnt; r.msA = a; r.ms = r.cnt = 0; const top = FLS.dead ? 1 : 4, hi = FLS.dead ? 5 : 12, lo = FLS.dead ? 1.2 : 4.5; if (!FLS.sync && !r.rush) { if (a > hi && r.lv > 0) { r.lv--; r.up = 9; r.dirty = true; } else if (a < lo && r.lv < top && !(r.up > 0 && r.up--)) { r.lv++; r.up = 2; r.dirty = true; } } }
  if (r.once) { r.once -= m.n; if (r.once <= 0) { r.once = 0; r.rush = false; const it = findItem(r.id); if (it) flPaint(it, r); } }
}
/* the numbers of the box in units, smoothed over a few passes of the stream */
/* Which numbers may be shown. The app never shows a number that can be wrong by a factor, so units and coefficients appear only
   where the computation has been held against known answers (tests/t_fluidphys.js):
   'lab'   one circle or square in the middle of an open stream, laminar, Re 10 to 190: drag, C_D, swing of the lift, St. The box is small
           and the inlet near, which makes the drag 12% too high all over this range; divided out (FL_BOX), it agrees with published
           values to about 10%
   'pipe'  the straight pipe while it is laminar: the exact law of Poiseuille
   'ven'   the narrowing pipe from Re 2000: pressure lost at the throat, within a fifth of Bernoulli
   'free'  nothing in the way
   ''      all the rest (cars, buildings, wings, what is drawn, high Re). A turbulent wake is three-dimensional and finer than this grid, and
           the drag of a building came out twice too high even in a box three times as high: only how many times more than before */
const FL_BOX = 1.12;
function flSure(r) {
  const f = r.f, n = f.o.length, Re = f.U * r.L * f.w / flNu(f); if (r.inkN) return ''; if (f.sc) return n ? '' : f.sc === 'pipe' && Re <= 1400 ? 'pipe' : f.sc === 'ven' && Re >= 2000 ? 'ven' : ''; if (!n) return f.wall === 'open' ? 'free' : '';
  const [k, x, y, s, a] = f.o[0]; return n === 1 && f.wall === 'open' && (k === 'cyl' || (k === 'sq' && !a)) && s >= 0.045 && s <= 0.105 && x >= 0.235 && x <= 0.365 && y >= 0.2 && y <= 0.3 && Re >= 10 && Re <= 190 ? 'lab' : '';
}
/* The drag of all else is only compared, by the law that holds for a turbulent wake: it goes with density, size and the square of the speed. The
   computed drag of a building follows that to a few parts in a hundred, but its value is twice too high, the wake of a drawn plate
   changes between two states, and from one angle to another a wing stalls too late: no such numbers are shown. The law asks for a
   coefficient that stays the same: Re from 1000, and for what is round or drawn below 2 x 10^5, where it drops; not for a wing, nor from one shape or
   place to another (that starts a new comparison). Compared with the state the box was placed in, or one the person has chosen; it goes
   into the data of the box with the first change, the same after opening again and on other screens */
function flRange(r) { const f = r.f, Re = f.U * r.L * f.w / flNu(f), round = r.inkN || f.o.some((q) => q[0] === 'cyl'); return r.has && !f.sc && !f.o.some((q) => q[0] === 'wing') && Re >= 1000 && !(round && Re > 2e5); }
const flRefKey = (r) => { let h = 7; const t = [r.f.wall].join() + JSON.stringify(r.f.o) + (r.inkN ? String(r.key).split(']]').pop() : ''); for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; };
const flPush = (f) => flRho(f) * f.U * f.U * f.w;
function flCompare(r) {
  if (r.dragV) return; const k = flRefKey(r), R = r.f.rf, B = r.refs || (r.refs = {}); r.refK = k; if (R && R[0] === k && r.refS !== R.join()) { r.refS = R.join(); B[k] = { q: R[1], own: !!R[2] }; }
  if (!B[k] && flRange(r)) B[k] = { q: flPush(r.f) }; r.ref = B[k] || null;
}
const flTimes = (r) => (r.ref && r.ref.q > 0 && flRange(r) ? flPush(r.f) / r.ref.q : null);
/* the lift of a wing alone: the law of a thin wing, C_L = 2 pi sin(angle), while a real one follows it (to about a sixth): no more than
   8 degrees, Re from 50 000, well below the speed of sound */
function flThin(r) { const f = r.f, o = f.o[0]; return f.o.length === 1 && o[0] === 'wing' && !r.inkN && !f.sc && Math.abs(o[4]) <= 8 && f.U <= 100 && f.U * o[3] * f.w / flNu(f) >= 5e4 ? 0.5 * flRho(f) * f.U * f.U * o[3] * f.w * 2 * Math.PI * Math.sin(o[4] * Math.PI / 180) : null; }
const flX = (v) => { const a = Math.abs(v); return String(+v.toPrecision(a >= 0.095 ? 2 : 1)) + FL_NB + 'เท่า'; };
function flMeasure(r, m) {
  const f = r.f, ro = flRho(f), dx = r.dx, dt = r.dt, kF = ro * dx * dx * dx / (dt * dt), kP = ro * dx * dx / (dt * dt), D = r.L, q = 0.5 * ro * f.U * f.U * D * f.w || 1;
  const v = { drag: m.fx * kF, lift: -m.fy * kF, dp: (m.p1 - (f.sc === 'ven' ? m.pm : m.p2)) * kP, Q: m.q * dx * dx / dt }, a = r.avg || (r.avg = Object.assign({}, v)), c = Math.min(1, m.n * m.u / (3 * D * r.nx + 1)); for (const k in v) a[k] += (v[k] - a[k]) * c;
  r.num = { Re: f.U * D * f.w / flNu(f), Cd: a.drag / q, Cl: a.lift / q, f: m.beat.f / dt, amp: m.beat.f ? m.beat.amp * kF / FL_BOX : 0, kP }; r.sure = flSure(r); flCompare(r);
  if (r.dragV || performance.now() - (r.dragT || -1e9) < 700) return; /* pushed by hand: that is not the stream */
  if (!r.hl || r.t < r.hl || r.t - r.hl > D * f.w / f.U / 16) { r.hl = r.t; r.hist.push([r.t, v.drag, v.lift, v.dp]); if (r.hist.length > 420) r.hist.shift(); }
}

/* ---------- painting ---------- */
const flLut = (st) => { const L = new Uint32Array(256); for (let i = 0; i < 256; i++) { const x = i / 255 * (st.length - 1), j = Math.min(st.length - 2, x | 0), t = x - j, c = [0, 1, 2].map((k) => Math.round(st[j][k] + (st[j + 1][k] - st[j][k]) * t)); L[i] = (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]; } return L; };
const FL_LUT = { v: flLut([[250, 250, 240], [214, 238, 214], [142, 211, 201], [78, 172, 201], [42, 118, 186], [35, 72, 148]]), p: flLut([[33, 82, 164], [96, 156, 214], [190, 219, 240], [250, 250, 248], [248, 205, 180], [224, 122, 92], [176, 42, 48]]), w: flLut([[104, 58, 160], [172, 140, 210], [226, 216, 240], [251, 251, 249], [250, 222, 178], [234, 160, 72], [190, 100, 20]]) };
const flCanvas = (r, k, w, h) => { let c = r['c' + k]; if (!c || c.width !== w || c.height !== h) { c = r['c' + k] = document.createElement('canvas'); c.width = w; c.height = h; r['i' + k] = c.getContext('2d').createImageData(w, h); r['u' + k] = new Uint32Array(r['i' + k].data.buffer); } return c; };
const FL_IN = '#14213D', FL_SO = '#5B6675', FL_W = '#C2571A', FL_B = '#2F4BB8';
/* a vector's name: the letter in italics with the half-headed arrow over it, as written by hand, and what goes under it */
function flVecName(c, t, sub, x, y, col, z) {
  z = z || 18; c.save(); c.font = 'italic bold ' + z + 'px "Times New Roman", serif'; c.textAlign = 'left'; const w = c.measureText(t).width; c.font = 'bold ' + Math.round(z * 0.62) + 'px "Times New Roman", serif'; const ws = sub ? c.measureText(sub).width : 0;
  for (const p of [1, 0]) { c.lineWidth = p ? 4 : 1.7; c.strokeStyle = p ? 'rgba(255,255,255,0.92)' : col; c.fillStyle = col; c.lineJoin = c.lineCap = 'round'; c.font = 'italic bold ' + z + 'px "Times New Roman", serif'; p ? c.strokeText(t, x, y) : c.fillText(t, x, y); if (sub) { c.font = 'bold ' + Math.round(z * 0.62) + 'px "Times New Roman", serif'; p ? c.strokeText(sub, x + w + 1, y + z * 0.22) : c.fillText(sub, x + w + 1, y + z * 0.22); } const a = y - z * 0.86, b = x + w + 3; c.beginPath(); c.moveTo(x - 1, a); c.lineTo(b, a); c.lineTo(b - 6, a - 4.5); c.stroke(); }
  c.restore(); return w + ws;
}
function flArrow(c, x1, y1, x2, y2, col, w) { const L = Math.hypot(x2 - x1, y2 - y1); if (L < 3) return; const u = (x2 - x1) / L, v = (y2 - y1) / L, h = Math.min(13, L * 0.55); c.lineCap = 'round'; c.lineJoin = 'round'; for (const p of [1, 0]) { c.strokeStyle = p ? 'rgba(255,255,255,0.85)' : col; c.fillStyle = col; c.lineWidth = (w || 3.5) + (p ? 3 : 0); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - u * h * 0.8, y2 - v * h * 0.8); c.stroke(); } c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - u * h - v * h * 0.48, y2 - v * h + u * h * 0.48); c.lineTo(x2 - u * h + v * h * 0.48, y2 - v * h - u * h * 0.48); c.closePath(); c.fill(); }
function flText(c, t, x, y, o) { o = o || {}; c.font = (o.b ? '600 ' : '') + (o.z || 14) + 'px Sarabun, "Noto Sans Thai", sans-serif'; c.textAlign = o.a || 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.strokeText(t, x, y); c.fillStyle = o.c || FL_IN; c.fillText(t, x, y); c.textAlign = 'left'; }
/* the size of the canvas: sharp when the page is enlarged, at most a million points (it is painted sixty times a second) */
function flFit(r) {
  const cv = r.cv, w = cv.clientWidth || 600, h = cv.clientHeight || 300, k = Math.min((window.devicePixelRatio || 1) * Math.max(1, (S.base || 1) * (S.zoom || 1)), Math.sqrt(1.0e6 / (w * h)));
  const a = Math.round(w * k), b = Math.round(h * k); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } const c = cv.getContext('2d'); c.setTransform(a / w, 0, 0, a / w, 0, 0); return [c, w, h];
}
const flAt = (F, nx, ny, x, y, o) => { x = Math.max(0, Math.min(nx - 1.001, x * nx - 0.5)); y = Math.max(0, Math.min(ny - 1.001, y * nx - 0.5)); const i = x | 0, j = y | 0, a = x - i, b = y - j, n = o + j * nx + i; return (F[n] * (1 - a) + F[n + 1] * a) * (1 - b) + (F[n + nx] * (1 - a) + F[n + nx + 1] * a) * b; };
const flSolid = (r, x, y) => { if (!r.mask) return 0; const w = r.maskN[0] * 4, i = Math.floor(x * w), j = Math.floor(y * w); return i >= 0 && j >= 0 && i < w && j < r.maskN[1] * 4 ? r.mask[j * w + i] : 0; };

function flPaint(it, r) {
  if (!r.cv || !r.cv.isConnected) return; const t0 = performance.now(), [c, w, H] = flFit(r), f = r.f; c.clearRect(0, 0, w, H); c.fillStyle = '#FDFDFB'; c.fillRect(0, 0, w, H);
  if (f.k !== 'flow') { flStatDraw(c, w, H, it, r); flRead(r); return; }
  const h = w / 2; if (r.live) flFlow(c, w, h, r); else flStand(c, w, h, r);
  if (f.g) flGraph(c, w, h, H - h, r); flRead(r); r.draw = (r.draw || 0) * 0.9 + (performance.now() - t0) * 0.1;
}
/* the scale of the colours: near the largest value there is, changing slowly so the picture does not flicker */
function flScale(r, m, kind) {
  const F = m.F, N = m.nx * m.ny, nx = m.nx, A = []; for (let n = nx + 3; n < N - nx; n += 23) { const x = n % nx; if (x < 2 || x > nx * 0.9) continue; A.push(kind === 'v' ? Math.hypot(F[n], F[N + n]) : kind === 'p' ? Math.abs(F[2 * N + n] - 1 - r.pm) : Math.abs(F[N + n + 1] - F[N + n - 1] - F[n + nx] + F[n - nx])); }
  A.sort((a, b) => a - b); const v = Math.max(1e-7, A[Math.floor(A.length * (kind === 'w' ? 0.94 : 0.985))] || 0), o = r.sk === kind && r.sv ? r.sv : v; r.sk = kind; return (r.sv = o + (v - o) * 0.15);
}
function flFlow(c, w, h, r) {
  const f = r.f, m = r.live, { nx, ny, F } = m, N = nx * ny, k = f.c;
  if (k) {
    if (k === 'p') { let a = 0, b = 0; for (let y = 0; y < ny; y += 3) { a += F[2 * N + y * nx + Math.round(nx * 0.88)]; b++; } r.pm = f.sc ? 0 : a / b - 1; }
    if (!(r.sn = (r.sn || 0) + 1) || r.sn % 6 === 1 || r.sk !== k) flScale(r, m, k); const L = FL_LUT[k], cc = flCanvas(r, 'C', nx, ny), u = r.uC, z = r.sv;
    if (k === 'v') { const q = 255 / z; for (let n = 0; n < N; n++) { const v = Math.sqrt(F[n] * F[n] + F[N + n] * F[N + n]) * q; u[n] = L[v > 255 ? 255 : v | 0]; } }
    else if (k === 'p') { const q = 127 / z, p0 = 1 + r.pm; for (let n = 0; n < N; n++) { const v = 128 + (F[2 * N + n] - p0) * q; u[n] = L[v > 255 ? 255 : v < 0 ? 0 : v | 0]; } }
    else { const q = 127 / z; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const n = y * nx + x, v = x && y && x < nx - 1 && y < ny - 1 ? 128 + (F[N + n + 1] - F[N + n - 1] - F[n + nx] + F[n - nx]) * q : 128; u[n] = L[v > 255 ? 255 : v < 0 ? 0 : v | 0]; } }
    cc.getContext('2d').putImageData(r.iC, 0, 0); c.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in c) c.imageSmoothingQuality = 'medium'; c.drawImage(cc, 0, 0, w, h);
  }
  if (f.dye && m.d) { const D = new Uint8Array(m.d), cc = flCanvas(r, 'D', nx * 2, ny * 2), u = r.uD, col = f.fl === 'air' ? 0x5A4636 : 0xB0481E; for (let n = 0; n < D.length; n++) u[n] = ((D[n] * (k ? 0.55 : 0.86)) << 24) | col; cc.getContext('2d').putImageData(r.iD, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(cc, 0, 0, w, h); }
  if (f.mesh) { c.strokeStyle = 'rgba(20,33,61,0.16)'; c.lineWidth = 0.5; c.beginPath(); const s = nx > 200 ? 2 : 1; for (let x = 0; x <= nx; x += s) { c.moveTo(x / nx * w, 0); c.lineTo(x / nx * w, h); } for (let y = 0; y <= ny; y += s) { c.moveTo(0, y / nx * w); c.lineTo(w, y / nx * w); } c.stroke(); }
  if (f.str) flLines(c, w, r, m);
  if (f.par) flDots(c, w, r, m);
  flStand(c, w, h, r);
  if (f.cut != null) flCut(c, w, h, r, m);
  if (r.has && !f.sc) flForces(c, w, h, r);
  if (k) flKey(c, w, h, r);
  if (!m.through) flText(c, 'ทางไหลถูกปิดหมด เว้นช่องให้ของไหลผ่าน', w / 2, h / 2, { a: 'center', z: 17, b: 1, c: FL_W });
}
/* lines along the flow of this moment, from the inlet and from behind the shape */
function flLines(c, w, r, m) {
  const { nx, ny, F } = m, N = nx * ny, hh = ny / nx; c.strokeStyle = r.f.c ? 'rgba(20,33,61,0.55)' : 'rgba(47,107,184,0.85)'; c.lineWidth = 1.4; c.lineJoin = 'round'; c.beginPath();
  for (let i = 0; i < 21; i++) { let x = 0.004, y = (i + 0.5) / 21 * hh, st = 0; c.moveTo(x * w, y * w); while (x < 1 && x >= 0 && y > 0 && y < hh && st++ < 260) { const a = flAt(F, nx, ny, x, y, 0), b = flAt(F, nx, ny, x, y, N), s = Math.hypot(a, b); if (s < 1e-5 || flSolid(r, x, y)) break; const d = 0.006 / s, u = flAt(F, nx, ny, x + a * d / 2, y + b * d / 2, 0), v = flAt(F, nx, ny, x + a * d / 2, y + b * d / 2, N), z = Math.hypot(u, v) || 1; x += u / z * 0.006; y += v / z * 0.006; c.lineTo(x * w, y * w); } } c.stroke();
}
/* particles carried along: a short streak each, longer where it is faster */
function flDots(c, w, r, m) {
  const { nx, ny, F } = m, N = nx * ny, hh = ny / nx, K = 420; let Q = r.P; const rn = () => { r.sd = ((r.sd || 7) * 16807) % 2147483647; return r.sd / 2147483647; };
  if (!Q) { Q = r.P = new Float32Array(K * 3); for (let i = 0; i < K; i++) { Q[3 * i] = rn(); Q[3 * i + 1] = rn() * hh; Q[3 * i + 2] = rn() * 400; } }
  const st = r.nsum || 0, q = st / nx, L = 5.5 / nx / (r.u0 || 0.08); r.nsum = 0; c.strokeStyle = r.f.c ? 'rgba(14,24,48,0.62)' : 'rgba(30,78,160,0.75)'; c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath();
  for (let i = 0; i < K; i++) {
    let x = Q[3 * i], y = Q[3 * i + 1], a = flAt(F, nx, ny, x, y, 0), b = flAt(F, nx, ny, x, y, N); const xa = x + a * q / 2, ya = y + b * q / 2; if (q) { a = flAt(F, nx, ny, xa, ya, 0); b = flAt(F, nx, ny, xa, ya, N); x += a * q; y += b * q; Q[3 * i + 2] -= 1; }
    if (x > 1 || x < 0 || y < 0 || y > hh || Q[3 * i + 2] < 0 || flSolid(r, x, y)) { const back = x > 1 || rn() < 0.5; x = back ? rn() * 0.02 : rn(); y = rn() * hh; Q[3 * i + 2] = 200 + rn() * 500; Q[3 * i] = x; Q[3 * i + 1] = y; continue; }
    Q[3 * i] = x; Q[3 * i + 1] = y; c.moveTo(x * w, y * w); c.lineTo((x - a * L) * w + 0.01, (y - b * L) * w);
  }
  c.stroke();
}
/* what stands in the stream */
function flPath(c, P, w) { c.beginPath(); P.forEach((q, i) => (i ? c.lineTo(q[0] * w, q[1] * w) : c.moveTo(q[0] * w, q[1] * w))); c.closePath(); }
function flStand(c, w, h, r) {
  const f = r.f; if (r.mask && r.inkN) { const W4 = r.maskN[0] * 4, H4 = r.maskN[1] * 4, cc = flCanvas(r, 'M', W4, H4); if (r.maskNew) { r.maskNew = false; const u = r.uM; for (let n = 0; n < u.length; n++) u[n] = r.mask[n] ? 0xFF8C7D6E : 0; cc.getContext('2d').putImageData(r.iM, 0, 0); } c.drawImage(cc, 0, 0, w, h); }
  for (const p of flWalls(f.sc)) { flPath(c, p, w); c.fillStyle = '#DDE2E9'; c.fill(); c.save(); c.clip(); c.strokeStyle = '#A9B2BF'; c.lineWidth = 1; c.beginPath(); for (let x = -h; x < w; x += 11) { c.moveTo(x, h); c.lineTo(x + h, 0); } c.stroke(); c.restore(); flPath(c, p, w); c.strokeStyle = '#39424F'; c.lineWidth = 2; c.stroke(); }
  if (f.wall === 'ground') { c.fillStyle = '#39424F'; c.fillRect(0, h - 3, w, 3); } else if (f.wall === 'pipe' && !f.sc) { c.fillStyle = '#39424F'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3); }
  if (f.sc === 'step') { c.fillStyle = '#39424F'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3); }
  f.o.forEach((o, i) => { const P = flPoly(o); flPath(c, P, w); const g = c.createLinearGradient(0, (o[2] - o[3] * 0.5) * w, 0, (o[2] + o[3] * 0.5) * w); g.addColorStop(0, '#8592A3'); g.addColorStop(1, '#4C5766'); c.fillStyle = g; c.fill(); c.strokeStyle = r.pick === i ? FL_B : '#2B3340'; c.lineWidth = r.pick === i ? 3 : 1.6; c.stroke(); if (o[0] === 'car') { c.save(); c.translate(o[1] * w, o[2] * w); c.rotate(o[4] * Math.PI / 180); const s = o[3] * w; c.fillStyle = '#DCE8F4'; c.beginPath(); c.moveTo(-0.19 * s, -0.205 * s); c.lineTo(-0.11 * s, -0.295 * s); c.lineTo(0.12 * s, -0.3 * s); c.lineTo(0.27 * s, -0.215 * s); c.closePath(); c.fill(); c.fillStyle = '#20262F'; for (const x of [-0.29, 0.3]) { c.beginPath(); c.arc(x * s, -0.052 * s, 0.06 * s, 0, 6.3); c.fill(); } c.restore(); } if (o[0] === 'bld') { c.fillStyle = 'rgba(255,255,255,0.55)'; const s = o[3] * w; for (let y = 0.1; y < 0.9; y += 0.16) for (const x of [-0.12, 0.03]) c.fillRect(o[1] * w + x * s, (o[2]) * w - s + y * s, s * 0.09, s * 0.08); } });
}
/* lift up and drag along the stream, from the middle of the shape */
function flForces(c, w, h, r) {
  const a = r.avg; if (!a || r.t < 0.6 * r.f.w / r.f.U || r.hist.length < 5) return; const n = r.num, f = r.f; let x = 0, y = 0, q = 0; for (const o of f.o) { x += o[1]; y += o[0] === 'bld' || o[0] === 'car' ? o[2] - o[3] * (o[0] === 'car' ? 0.17 : 0.55) : o[2]; q++; }
  if (!q || r.inkN) { if (r.maskC !== r.key) { let sx = 0, sy = 0, m = 0; const W4 = r.maskN ? r.maskN[0] * 4 : 1; if (r.mask) for (let i = 0; i < r.mask.length; i += 7) if (r.mask[i]) { sx += i % W4; sy += (i / W4) | 0; m++; } r.mc = m ? [sx / m / W4, sy / m / W4] : [0.5, 0.25]; r.maskC = r.key; } [x, y] = r.mc; q = 1; } x = x / q * w; y = y / q * w;
  const h1 = r.hist[r.hist.length - 1], s = 0.17 * w, len = (v) => Math.sign(v) * Math.min(1.35, Math.sqrt(Math.abs(v)) * 0.85) * s, L = len((h1[2] * 0.6 + a.lift * 0.4) / (a.lift / (n.Cl || 1e-9) || 1)), D = len(n.Cd); r.lx = (r.lx || 0) + (L - (r.lx || 0)) * 0.15;
  if (Math.abs(D) > 8) { flArrow(c, x, y, x + D, y, FL_W, 4); flVecName(c, 'F', 'D', Math.min(w - 40, x + D + 8), y + 7, FL_W, 20); } if (Math.abs(r.lx) > 10) { flArrow(c, x, y, x, y - r.lx, FL_B, 4); const yy = y - r.lx; flVecName(c, 'F', 'L', x + 9, Math.max(26, Math.min(h - 8, r.lx > 0 ? yy + 4 : yy + 6)), FL_B, 20); }
}
/* the speed across the stream at one place, as arrows */
function flCut(c, w, h, r, m) {
  const { nx, ny, F } = m, x0 = r.f.cut * w, i = Math.min(nx - 1, Math.round(r.f.cut * nx)), A = []; let mx = 1e-9; for (let y = 0; y < ny; y++) { const v = r.live && F[y * nx + i]; A.push(v); mx = Math.max(mx, Math.abs(v)); } const s = r.cs = (r.cs || mx) + (mx - (r.cs || mx)) * 0.1, k = 0.16 * w / s;
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.moveTo(x0, 0); A.forEach((v, y) => c.lineTo(x0 + v * k, (y + 0.5) / nx * w)); c.lineTo(x0, h); c.closePath(); c.fill(); c.strokeStyle = '#B3261E'; c.lineWidth = 2.6; c.beginPath(); A.forEach((v, y) => c[y ? 'lineTo' : 'moveTo'](x0 + v * k, (y + 0.5) / nx * w)); c.stroke();
  c.lineWidth = 1.3; c.beginPath(); for (let j = 0; j < 17; j++) { const y = (j + 0.5) / 17 * h, v = A[Math.min(ny - 1, Math.floor(y / w * nx))] * k; if (Math.abs(v) < 6) continue; const g = Math.sign(v); c.moveTo(x0, y); c.lineTo(x0 + v, y); c.moveTo(x0 + v - 5 * g, y - 3); c.lineTo(x0 + v, y); c.lineTo(x0 + v - 5 * g, y + 3); } c.stroke();
  c.strokeStyle = '#7A1712'; c.lineWidth = 1.6; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0, h); c.stroke(); c.setLineDash([]); c.fillStyle = '#B3261E'; c.beginPath(); c.arc(x0, h - 14, 8, 0, 6.3); c.fill(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 2; c.stroke(); if (r.sure) flText(c, 'เร็วสุด ' + flSpeed(mx * r.dx / r.dt), Math.min(w - 120, x0 + 12), h - 9, { c: '#7A1712', b: 1 });
}
function flKey(c, w, h, r) {
  const k = r.f.c, L = Math.min(150, w * 0.26), x = 10, y = 9, l = FL_LUT[k], z = r.sv, V = r.dx / r.dt; c.fillStyle = 'rgba(255,255,255,0.86)'; c.fillRect(x - 5, y - 4, L + 10, 34); for (let i = 0; i < L; i++) { const q = l[Math.floor(i / L * 255)]; c.fillStyle = 'rgb(' + (q & 255) + ',' + ((q >> 8) & 255) + ',' + ((q >> 16) & 255) + ')'; c.fillRect(x + i, y, 1.5, 9); }
  const nm = { v: 'ความเร็ว', p: 'ความดัน', w: 'หมุนวน' }[k], hi = k === 'v' ? (r.sure ? flSpeed(z * V) : 'เร็ว') : k === 'p' ? (r.sure ? '±' + flU(z / 3 * r.num.kP, 'Pa') : 'สูง') : ''; flText(c, nm, x, y + 25, { z: 13 }); flText(c, hi, x + L, y + 25, { z: 13, a: 'right' });
}
const FL_GN = { lift: ['แรงยก', 2, FL_B], drag: ['แรงต้าน', 1, FL_W], dp: ['ความดันที่ลดลง', 3, '#7B4FC9'] };
function flGraph(c, w, y0, h, r) {
  const [nm, i, col] = FL_GN[r.f.g], A = r.hist, x0 = 12, x1 = w - 12, a = y0 + 22, b = y0 + h - 8; c.fillStyle = '#FFFFFF'; c.fillRect(0, y0, w, h); c.strokeStyle = '#D6DCE4'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y0 + 0.5); c.lineTo(w, y0 + 0.5); c.stroke();
  const g = r.f.g, x = !r.sure && g === 'drag' ? flTimes(r) : null, v = !r.num ? '' : r.sure === 'lab' ? (g === 'drag' ? (r.num.amp || r.num.Re < 47 ? flU(r.avg.drag / FL_BOX, 'N/m') : '') : g === 'lift' && r.num.amp ? '±' + flU(r.num.amp, 'N/m') : '') : g === 'dp' && r.sure === 'pipe' ? flU(flPois(r.f), 'Pa') : g === 'dp' && r.sure === 'ven' ? flU(r.avg.dp, 'Pa') : x != null ? flX(x) : ''; flText(c, nm + (v ? ' ' + v : ''), x0, y0 + 17, { z: 13, b: 1, c: col });
  const B = A.filter((q) => q[0] > 0.7 * r.f.w / r.f.U); if (B.length < 3) return; let lo = 0, hi = 0; for (const q of B) { lo = Math.min(lo, q[i]); hi = Math.max(hi, q[i]); } r.gl = r.gl == null ? lo : r.gl + (lo - r.gl) * 0.1; r.gh = r.gh == null ? hi : r.gh + (hi - r.gh) * 0.1; const d = r.gh - r.gl || 1, t0 = B[0][0], t1 = B[B.length - 1][0], Y = (q) => b - (q - r.gl) / d * (b - a);
  c.save(); c.beginPath(); c.rect(0, y0 + 18, w, h - 20); c.clip(); c.strokeStyle = '#C5CDD8'; c.beginPath(); c.moveTo(x0, Y(0)); c.lineTo(x1, Y(0)); c.stroke(); c.strokeStyle = col; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath(); B.forEach((q, j) => c[j ? 'lineTo' : 'moveTo'](x0 + (q[0] - t0) / (t1 - t0) * (x1 - x0), Y(q[i]))); c.stroke(); c.restore(); flText(c, 'เวลา ' + flTime(t1 - t0), x1, y0 + 17, { z: 13, a: 'right', c: '#5A6472' });
}
const flTime = (t) => (t >= 120 ? flU(t / 60, 'นาที', 1) : t >= 0.1 ? flU(t, 'วินาที', 1) : flU(t, 's'));

/* ---------- numbers under the picture ---------- */
const flPois = (f) => 12 * flRho(f) * flNu(f) * f.U * f.w / (0.26 * f.w * 0.26 * f.w); /* 12 mu U L / h^2, over the whole pipe */
function flRead(r) {
  if (!r.ro || (r.roT && performance.now() - r.roT < 180 && !FLS.sync)) return; r.roT = performance.now(); let L = [];
  if (r.f.k !== 'flow') L = r.read || []; else if (r.num) {
    const f = r.f, n = r.num, a = r.avg; L.push(['Re', n.Re >= 1e4 ? flSci(n.Re) : String(+n.Re.toPrecision(3))]); const warm = r.t > 0.8 * f.w / f.U;
const S = r.sure, open = !r.live || r.live.through;
    if (S === 'pipe') L.push(['ความดันลดลงตลอดท่อ', open ? flU(flPois(f), 'Pa') : '-']); else if (S === 'ven') L.push(['ความดันที่คอลดลง', warm && open ? flU(a.dp, 'Pa') : '-'], ['แบร์นูลลีทำนาย', flU(0.5 * flRho(f) * f.U * f.U * (1 / (FL_THR * FL_THR) - 1), 'Pa')]);
    if (f.sc) L.push(['อัตราการไหล', open ? flQ(f.U * r.Lp * f.w) : '0']); /* continuity: what comes in goes through */
    if (r.has && S === 'lab') { /* settled: the vortices leave in rhythm, or below Re 47, where there are none, after three passes */ const ok = n.f > 0 || (n.Re < 47 && r.t > 3 * f.w / f.U); L.push(['แรงต้าน', ok ? flU(a.drag / FL_BOX, 'N/m') : '-'], ['C_D', ok ? (n.Cd / FL_BOX).toFixed(1) : '-']); if (n.f > 0) L.push(['แรงยกแกว่ง', '±' + flU(n.amp, 'N/m')], ['กระแสวน', n.f >= 1 ? flU(n.f, 'Hz', 1) : 'ทุก ' + flTime(1 / n.f)], ['St', (n.f * r.L * f.w / f.U).toFixed(2)]); }
    else if (r.has && !S) { const of = r.ref && r.ref.own ? 'ของค่าที่ตั้งไว้' : 'ของตอนแรก', d = flTimes(r), l = flThin(r); if (d != null) L.push(['แรงต้าน', flX(d) + of]); if (l != null) L.push(['แรงยกตามทฤษฎีปีกบาง', flU(l, 'N/m')]); }
  }
  const s = L.map(([k, v]) => '<span><i>' + (k === 'C_D' ? 'C<sub>D</sub>' : esc(k)) + '</i> <b>' + esc(v) + '</b></span>').join(''); if (r.roS !== s) { r.roS = s; r.ro.innerHTML = s; }
  if (r.why && (r.why.dataset.s !== String(r.sure) || r.why.dataset.w !== (r.f.o.some((o) => o[0] === 'wing') ? '1' : '0'))) { r.why.dataset.s = String(r.sure); r.why.textContent = { lab: 'แรง C_D และ St เทียบกับค่าที่ตีพิมพ์แล้ว คลาดเคลื่อนราว 10%', pipe: 'ความดันคิดจากกฎของปัวซอยซึ่งใช้ได้เมื่อไหลราบเรียบ', ven: 'ความดันที่คอเทียบกับสมการแบร์นูลลีแล้ว ต่างกันไม่เกินหนึ่งในห้า', free: '' }[r.sure] || (r.f.sc ? 'ไม่บอกความดันเป็นตัวเลข เพราะการไหลแบบนี้ยังเทียบกับค่าจริงไม่ได้' : r.f.o.some((o) => o[0] === 'wing') ? 'แรงยกคิดจากทฤษฎีปีกบาง ใช้ได้เมื่อมุมปะทะไม่เกิน 8 องศา มุมมากกว่านั้นปีกเริ่มสูญเสียแรงยก จึงไม่บอกตัวเลข' : 'กระแสปั่นป่วนจริงเป็นสามมิติและละเอียดกว่าตารางนี้ จึงบอกแรงต้านเป็นเท่าตามกฎกำลังสองของความเร็ว'); if (r.refB) r.why.dataset.w = r.f.o.some((o) => o[0] === 'wing') ? 1 : 0; } if (r.refB) r.refB.hidden = flTimes(r) == null;
  if (r.inf && r.inf.offsetParent) { const m = r.live; r.inf.textContent = m ? 'ตาราง ' + m.nx + ' x ' + m.ny + ' จุด คำนวณ ' + (r.msA ? r.msA.toFixed(1) : '-') + ' ms ต่อภาพ วาด ' + (r.draw || 0).toFixed(1) + ' ms' + ' 1 วินาทีบนจอเท่ากับ ' + flTime(m.n * r.dt * 60) + ' จริง' : ''; }
}
const flSci = (v) => { const e = Math.floor(Math.log10(v)), sup = '⁰¹²³⁴⁵⁶⁷⁸⁹'; return (v / Math.pow(10, e)).toFixed(1) + ' × 10' + String(e).split('').map((d) => sup[+d]).join(''); };
const flQ = (q) => (q >= 0.1 ? flU(q, 'm³/s', 1) : flU(q * 1000, 'L/s', 1)) + ' ต่อ 1' + FL_NB + 'm';
/* one line that says what runs and how fast, for the log the owner copies */
function flLog() { const L = ['fluid ' + (FLS.dead ? 'page' : FLS.w ? 'worker' : 'none')]; for (const r of FLR.values()) if (r.live) L.push(r.live.kind + ' ' + r.live.nx + 'x' + r.live.ny + ' steps ' + r.live.n + ' compute ' + (r.msA || r.live.ms).toFixed(1) + ' ms draw ' + (r.draw || 0).toFixed(1) + ' ms broke ' + (r.bad || 0) + ' Re ' + (r.num ? r.num.Re.toPrecision(3) : '-')); return L.join('; '); }

/* ---------- moving fluids, second half of the part "fluid": the four boxes that need no grid (exact formulas, moving pictures), the
   box on the page with its few controls, the still picture other versions of the app show, and what a finger does in it ---------- */
/* ----- time of the exact ones ----- */
function flStat(it, r, dt) {
  const f = r.f, s = r.st || (r.st = {}), ro = flRho(f); if (r.stK !== f.k) { r.stK = f.k; for (const k in s) delete s[k]; s.t = 0; } s.t += dt;
  if (f.k === 'depth') { s.h = s.h == null ? f.h : s.h + (f.h - s.h) * Math.min(1, dt * 9); s.b = (s.b == null ? 0 : s.b) + dt * 0.28; if (s.b > 1) s.b = 0; }
  else if (f.k === 'buoy') {
    /* Newton's law for the block: weight, buoyant force on the part under water, drag, and the water that must move with it */
    const a = f.s, m = f.rb * a * a * a, H = 1; if (s.y == null) { s.y = -a * 0.75; s.v = 0; } if (s.hold) { s.v = 0; return; }
    for (let i = 0; i < 8; i++) { const q = dt / 8, u = Math.max(0, Math.min(1, (s.y + a / 2) / a)), B = ro * FL_G * a * a * a * u, D = u * (0.5 * ro * 1.05 * a * a * Math.abs(s.v) + 1.1 * ro * a * a * Math.sqrt(FL_G * a) * 0.35), M = m + 0.5 * ro * a * a * a * u; s.v = (s.v + q * (m * FL_G - B) / M) / (1 + q * D / M); s.y += q * s.v; if (s.y > H - a / 2) { s.y = H - a / 2; if (s.v > 0) s.v = 0; } }
    s.u = Math.max(0, Math.min(1, (s.y + a / 2) / a)); s.B = ro * FL_G * a * a * a * s.u; s.W = m * FL_G; s.floor = s.y >= H - a / 2 - 1e-6;
  } else if (f.k === 'bern') { s.k = Math.min(1, 0.6 / f.v); s.x = (s.x || 0) + dt * f.v * s.k; }
  else { if (s.H == null || s.H0 !== f.H) { s.H = s.H0 = f.H; } if (!f.keep) { for (const y of [0.25, 0.5, 0.75]) { const h = s.H - y * f.H; if (h > 0) s.H -= dt * 0.012 * Math.sqrt(2 * FL_G * h); } if (s.H < f.H * 0.3) { s.wait = (s.wait || 0) + dt; if (s.wait > 1.5) { s.H = f.H; s.wait = 0; } } } else s.H += (f.H - s.H) * Math.min(1, dt * 4); s.k = Math.min(1, 0.45 * Math.sqrt(f.H)); s.d = ((s.d || 0) + dt * s.k); }
}
/* ----- their pictures ----- */
function flWater(c, x, y, w, h) { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#D6E9FA'); g.addColorStop(1, '#8FBDE8'); c.fillStyle = g; c.fillRect(x, y, w, h); }
function flTank(c, x, y, w, h) { c.strokeStyle = '#39424F'; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.lineTo(x + w, y + h); c.lineTo(x + w, y); c.stroke(); }
function flFormula(c, t, x, y, z) { flText(c, t, x, y, { z: z || 17, b: 1 }); }
function flStatDraw(c, w, h, it, r) {
  if (!r.st || r.stK !== r.f.k) flStat(it, r, 0); const f = r.f, s = r.st, ro = flRho(f), F = (v) => String(+v.toPrecision(3));
  if (f.k === 'depth') {
    const x = w * 0.05, y = h * 0.1, W2 = w * 0.5, H2 = h * 0.8, Hm = f.h > 2 ? 10 : 2, top = y + H2 * 0.06, k = (H2 * 0.94) / (Hm * 1.04), p = ro * FL_G * s.h, pm = ro * FL_G * Hm, px = x + W2 * 0.5, py = top + s.h * k;
    flWater(c, x, top, W2, y + H2 - top); flTank(c, x, y - 6, W2, H2 + 6);
    for (let i = 0; i <= 4; i++) { const q = top + Hm * i / 4 * k; c.strokeStyle = 'rgba(57,66,79,0.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x + 2, q); c.lineTo(x + 12, q); c.stroke(); flText(c, F(Hm * i / 4) + (i ? '' : FL_NB + 'm'), x + 16, q + 5, { z: 13 }); }
    /* a bubble let go at the bottom grows on the way up as the pressure falls (Boyle's law) */
    { const d = Hm * 0.98 * (1 - s.b), R0 = 11, P0 = 101325, R = R0 * Math.cbrt(P0 / (P0 + ro * FL_G * d)); if (s.b > 0 && ro > 500) { c.strokeStyle = '#FFFFFF'; c.fillStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.6; c.beginPath(); c.arc(x + W2 * 0.86 + Math.sin(s.t * 5) * 3, top + d * k, R, 0, 6.3); c.fill(); c.stroke(); } }
    c.strokeStyle = 'rgba(194,87,26,0.8)'; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(px - W2 * 0.3, top); c.lineTo(px - W2 * 0.3, py); c.moveTo(px - W2 * 0.33, py); c.lineTo(px - 18, py); c.stroke(); c.setLineDash([]); if (s.h * k > 26) flText(c, 'h', px - W2 * 0.3 + 7, (top + py) / 2 + 5, { z: 17, b: 1, c: FL_W });
    const L = 8 + 34 * p / pm + Math.sin(s.t * 4) * 1.2; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, u = Math.cos(a), v = Math.sin(a); if (p > pm * 0.01) flArrow(c, px + u * (15 + L), py + v * (15 + L), px + u * 14, py + v * 14, FL_W, 2.6); }
    c.fillStyle = '#4C5766'; c.beginPath(); c.arc(px, py, 13, 0, 6.3); c.fill(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 2.5; c.stroke();
    /* pressure against depth */
    const gx = w * 0.66, gy = h * 0.2, gw = w * 0.28, gh = h * 0.5; c.strokeStyle = '#39424F'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(gx, gy - 6); c.lineTo(gx, gy + gh); c.lineTo(gx + gw + 6, gy + gh); c.stroke(); c.strokeStyle = FL_B; c.lineWidth = 3; c.beginPath(); c.moveTo(gx, gy + gh); c.lineTo(gx + gw, gy); c.stroke(); { const a = gx + gw * s.h / Hm, b = gy + gh - gh * s.h / Hm; c.strokeStyle = 'rgba(194,87,26,0.7)'; c.lineWidth = 1.4; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(a, gy + gh); c.lineTo(a, b); c.lineTo(gx, b); c.stroke(); c.setLineDash([]); c.fillStyle = FL_W; c.beginPath(); c.arc(a, b, 6.5, 0, 6.3); c.fill(); }
    flText(c, 'ความดัน', gx - 4, gy - 14, { z: 14, b: 1 }); flText(c, 'ความลึก', gx + gw + 6, gy + gh + 19, { z: 14, b: 1, a: 'right' }); flFormula(c, 'p = ρgh = ' + flU(p, 'Pa'), gx - 14, h * 0.93, 18);
    r.read = [['ความลึก', flLen(s.h)], ['ความดันของเหลว', flU(p, 'Pa')], ['รวมบรรยากาศ', flU(p + 101325, 'Pa')]];
  } else if (f.k === 'buoy') {
    const x = w * 0.06, W2 = w * 0.52, top = h * 0.36, k = (h * 0.92 - top) / 1, a = f.s * k, cx = x + W2 * 0.5, cy = top + s.y * k, big = Math.max(s.W || 1, ro * FL_G * f.s * f.s * f.s), len = (v) => v / big * h * 0.3;
    const wv = Math.min(5, Math.abs(s.v || 0) * 14); const g = c.createLinearGradient(0, top, 0, h); g.addColorStop(0, '#D6E9FA'); g.addColorStop(1, '#8FBDE8'); c.fillStyle = g; c.beginPath(); c.moveTo(x, h * 0.92); for (let i = 0; i <= 40; i++) c.lineTo(x + W2 * i / 40, top + Math.sin(i * 0.7 + s.t * 6) * wv * 0.5); c.lineTo(x + W2, h * 0.92); c.closePath(); c.fill(); flTank(c, x, h * 0.08, W2, h * 0.84);
    const den = f.rb, col = den < 400 ? ['#EFD9A7', '#C9A55C'] : den < 1000 ? ['#D9A55B', '#9A6A2B'] : den < 4000 ? ['#A9B2BF', '#6B7686'] : ['#7E8796', '#3E4652']; c.fillStyle = col[0]; c.strokeStyle = col[1]; c.lineWidth = 2.5; c.fillRect(cx - a / 2, cy - a / 2, a, a); c.beginPath(); c.moveTo(cx - a / 2, cy - a / 2); c.lineTo(cx + a / 2, cy - a / 2); c.lineTo(cx + a / 2, cy + a / 2); c.lineTo(cx - a / 2, cy + a / 2); c.closePath(); c.stroke();
    if (s.u > 0) { c.fillStyle = 'rgba(80,140,205,0.28)'; const y0 = Math.max(cy - a / 2, top); c.fillRect(cx - a / 2, y0, a, cy + a / 2 - y0); }
    const N = s.floor ? Math.max(0, s.W - s.B) : 0; if (s.W) { flArrow(c, cx - 7, cy, cx - 7, cy + len(s.W), FL_W, 4); flVecName(c, 'W', '', cx - 34, Math.min(h - 6, cy + len(s.W) - 2), FL_W, 19); } if (s.B > big * 0.02) { flArrow(c, cx + 7, cy, cx + 7, cy - len(s.B), FL_B, 4); flVecName(c, 'F', 'B', cx + 18, Math.max(24, cy - len(s.B) + 12), FL_B, 19); } if (N > big * 0.02) { flArrow(c, cx + a / 2 + 8, cy + a / 2, cx + a / 2 + 8, cy + a / 2 - len(N), '#2E8B57', 4); flVecName(c, 'N', '', cx + a / 2 + 18, cy + a / 2 - len(N) + 14, '#2E8B57', 19); }
    const q = w * 0.62, e = f.rb / ro, st = Math.abs(e - 1) < 0.004 ? 'ลอยปริ่มในของเหลว' : e < 1 ? 'ลอย จมอยู่ ' + Math.round(e * 100) + '%' : 'จม'; flText(c, st, q, h * 0.2, { z: 21, b: 1 }); flText(c, 'ความหนาแน่นวัตถุ', q, h * 0.35, { z: 14, c: '#5A6472' }); flText(c, F(f.rb) + FL_NB + 'kg/m³', q, h * 0.35 + 21, { z: 17, b: 1, c: FL_W }); flText(c, 'ความหนาแน่นของเหลว', q, h * 0.56, { z: 14, c: '#5A6472' }); flText(c, F(ro) + FL_NB + 'kg/m³', q, h * 0.56 + 21, { z: 17, b: 1, c: FL_B });
    flVecName(c, 'F', 'B', q, h * 0.88, FL_IN, 18); flFormula(c, '= ρ g V ส่วนที่จม', q + 26, h * 0.88, 16);
    r.read = [['น้ำหนัก', flU(s.W || 0, 'N')], ['แรงลอยตัว', flU(s.B || 0, 'N')], ['แรงลัพธ์', flU(Math.abs((s.W || 0) - (s.B || 0) - N), 'N')]]; if (N > 0) r.read.push(['แรงจากก้นถัง', flU(N, 'N')]);
  } else if (f.k === 'bern') {
    const v1 = f.v, v2 = f.v / f.r, dp = 0.5 * ro * (v2 * v2 - v1 * v1), dh = dp / (ro * FL_G), my = h * 0.72, R1 = h * 0.17, R2 = R1 * Math.sqrt(f.r), e = (x) => { const t = Math.max(0, Math.min(1, (x / w - 0.44) / 0.14)); return R1 + (R2 - R1) * (3 * t * t - 2 * t * t * t); };
    c.beginPath(); for (let x = 0; x <= w; x += 6) c[x ? 'lineTo' : 'moveTo'](x, my - e(x)); for (let x = Math.ceil(w / 6) * 6; x >= 0; x -= 6) c.lineTo(x, my + e(x)); c.closePath(); c.fillStyle = '#CFE4F7'; c.fill();
    /* slugs of the same volume: in the narrow part they are longer and pass at the same rate (continuity) */
    const px = w * 0.34, V = w * 0.075, off = s.x * px; let q = -off, open = false; c.fillStyle = 'rgba(47,107,184,0.34)'; let A = []; const flush = () => { if (A.length > 1) { c.beginPath(); A.forEach((x, i) => c[i ? 'lineTo' : 'moveTo'](x, my - e(x))); for (let i = A.length - 1; i >= 0; i--) c.lineTo(A[i], my + e(A[i])); c.closePath(); c.fill(); } A = []; }; for (let x = 0; x <= w; x += 2) { const on = ((Math.floor(q / V) % 2) + 2) % 2 === 0; if (on) A.push(x); else if (open) flush(); open = on; q += 2 * Math.pow(e(x) / R1, 2); } flush();
    c.strokeStyle = '#39424F'; c.lineWidth = 3.5; for (const g of [-1, 1]) { c.beginPath(); for (let x = 0; x <= w; x += 6) c[x ? 'lineTo' : 'moveTo'](x, my + g * e(x)); c.stroke(); }
    const xa = w * 0.25, xb = w * 0.78, room = h * 0.4, sc = Math.min(room * 0.72 / Math.max(dh, 1e-9), room / 0.12), ha = room * 0.86, hb = Math.max(4, ha - dh * sc), base = my - R1, tw = 11;
    for (const [x, H2] of [[xa, ha], [xb, hb]]) { const b = my - e(x) + 2, t = base - H2; c.fillStyle = '#7DB4E6'; c.fillRect(x - tw, t, tw * 2, b - t); c.strokeStyle = '#39424F'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - tw, base - room - 4); c.lineTo(x - tw, b - 1); c.moveTo(x + tw, base - room - 4); c.lineTo(x + tw, b - 1); c.stroke(); }
    if (dh * sc > 5) { c.strokeStyle = FL_W; c.lineWidth = 1.6; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(xa + tw, base - ha); c.lineTo(xb - tw - 12, base - ha); c.moveTo(xb - tw - 46, base - hb); c.lineTo(xb - tw, base - hb); c.stroke(); c.setLineDash([]); if (dh * sc > 26) flArrow(c, xb - tw - 26, base - ha, xb - tw - 26, base - hb, FL_W, 2.6); flText(c, 'Δh = ' + flLen(dh), xb - tw - 36, base - ha + Math.max(20, dh * sc / 2 + 5), { a: 'right', z: 16, b: 1, c: FL_W }); }
    const u = 0.1 * w * Math.min(1, Math.max(0.35, v1 / 1.2)), u2 = Math.min(0.28 * w, u / f.r); flArrow(c, xa - u / 2, my, xa + u / 2, my, FL_B, 4); flVecName(c, 'v', '1', xa - 8, my + 26, FL_B, 19); flArrow(c, xb - u2 / 2, my, xb + u2 / 2, my, FL_B, 4); flVecName(c, 'v', '2', xb - 8, my + Math.min(26, R2 - 3 < 24 ? R2 + 24 : 26), FL_B, 19);
    r.read = [['v₁', flSpeed(v1)], ['v₂ = v₁A₁/A₂', flSpeed(v2)], ['p₁ − p₂', flU(dp, 'Pa')], ['A₂/A₁', F(f.r)]]; if (s.k < 0.95) r.read.push(['ภาพช้าลง', F(1 / s.k) + FL_NB + 'เท่า']);
  } else {
    const gy = h * 0.93, k = Math.min(h * 0.84 / f.H, w * 0.72 / f.H), tx = w * 0.05, tw = w * 0.16, xr = tx + tw, lv = s.H, cols = ['#2E8B57', FL_W, FL_B];
    c.fillStyle = '#E9ECF1'; c.fillRect(0, gy, w, h - gy); c.strokeStyle = '#39424F'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(w, gy); c.stroke(); flWater(c, tx, gy - lv * k, tw, lv * k); r.read = [];
    [0.75, 0.5, 0.25].forEach((q, i) => { const y = q * f.H, d = lv - y, oy = gy - y * k; if (d <= 0.004 * f.H) return; const v = Math.sqrt(2 * FL_G * d), T = Math.sqrt(2 * y / FL_G), X = v * T; c.strokeStyle = 'rgba(94,160,222,0.55)'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); for (let j = 0; j <= 30; j++) { const t = T * j / 30; c[j ? 'lineTo' : 'moveTo'](xr + v * t * k, oy + 0.5 * FL_G * t * t * k); } c.stroke();
      /* drops at equal times: further apart where the water is faster */
      c.fillStyle = '#2F6BB8'; const n = 9; for (let j = 0; j < n; j++) { const t = ((j / n + s.d / T) % 1) * T; c.beginPath(); c.arc(xr + v * t * k, oy + 0.5 * FL_G * t * t * k, 3.4, 0, 6.3); c.fill(); } c.fillStyle = cols[i]; c.beginPath(); c.arc(xr + X * k, gy, 5, 0, 6.3); c.fill();
      flArrow(c, xr + 2, oy, xr + 2 + Math.min(0.17 * w, v / Math.sqrt(2 * FL_G * f.H) * 0.17 * w), oy, cols[i], 3); r.read.push(['รูที่ ' + (i + 1), flSpeed(v) + ' ไกล ' + flLen(X)]); flText(c, String(i + 1), xr - 16, oy + 5, { z: 15, b: 1, c: cols[i] }); });
    flTank(c, tx, gy - f.H * k - 14, tw, f.H * k + 14); c.fillStyle = '#FDFDFB'; for (const q of [0.25, 0.5, 0.75]) c.fillRect(xr - 3, gy - q * f.H * k - 4, 6, 8); flText(c, '2gh', w - 12, h * 0.13, { z: 18, b: 1, a: 'right' }); { const q = w - 12 - c.measureText('2gh').width, y = h * 0.13; flText(c, 'v = ', q - 14, y, { z: 18, b: 1, a: 'right' }); c.strokeStyle = FL_IN; c.lineWidth = 1.8; c.beginPath(); c.moveTo(q - 13, y - 6); c.lineTo(q - 10, y - 8); c.lineTo(q - 6, y + 2); c.lineTo(q - 2, y - 16); c.lineTo(w - 10, y - 16); c.stroke(); }
    flText(c, 'h วัดจากผิวน้ำลงมาถึงรู', w - 12, h * 0.13 + 22, { a: 'right', z: 14, c: '#5A6472' }); r.read.push(['ระดับน้ำ', flLen(lv)]);
  }
}

/* ---------- the still picture: the same drawing, written down as SVG ---------- */
function flSvgCtx() {
  const out = [], st = []; let d = '', tf = [1, 0, 0, 1, 0, 0], clip = 0; const n = (v) => (Math.round(v * 10) / 10).toString(), col = (v) => (typeof v === 'string' ? v : v && v.mid) || '#888888', X = (x, y) => n(tf[0] * x + tf[2] * y + tf[4]) + ' ' + n(tf[1] * x + tf[3] * y + tf[5]);
  const paint = (v) => { const m = /^rgba?\(([^)]+)\)/.exec(v); if (!m) return [v, 1]; const p = m[1].split(',').map(Number); return ['#' + p.slice(0, 3).map((q) => ('0' + Math.round(q).toString(16)).slice(-2)).join(''), p[3] == null ? 1 : p[3]]; };
  const at = (k, v) => { const [a, b] = paint(col(v)); return ' ' + k + '="' + a + '"' + (b < 1 ? ' ' + k + '-opacity="' + b + '"' : ''); }, xs = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const text = (c, t, x, y, k) => { if (clip) return; const m = /([\d.]+)px/.exec(c.font), an = { right: 'end', center: 'middle' }[c.textAlign]; const [a, b] = X(x, y).split(' '); out.push('<text x="' + a + '" y="' + b + '" font-size="' + (m ? m[1] : 14) + '" font-family="' + (/Times/.test(c.font) ? 'Times New Roman, serif' : 'Sarabun, sans-serif') + '"' + (/bold|600/.test(c.font) ? ' font-weight="bold"' : '') + (/italic/.test(c.font) ? ' font-style="italic"' : '') + (an ? ' text-anchor="' + an + '"' : '') + (k ? ' fill="none" stroke="#FFFFFF" stroke-width="' + c.lineWidth + '" stroke-linejoin="round"' : at('fill', c.fillStyle)) + '>' + xs(t) + '</text>'); };
  const c = { font: '14px', textAlign: 'left', lineWidth: 1, strokeStyle: '#000000', fillStyle: '#000000', lineCap: 'butt', out,
    beginPath() { d = ''; }, moveTo(x, y) { d += 'M' + X(x, y); }, lineTo(x, y) { d += (d ? 'L' : 'M') + X(x, y); }, closePath() { d += 'Z'; }, rect() {}, arc(x, y, r) { d += 'M' + X(x - r, y) + 'A' + n(r) + ' ' + n(r) + ' 0 1 0 ' + X(x + r, y) + 'A' + n(r) + ' ' + n(r) + ' 0 1 0 ' + X(x - r, y); },
    fill() { if (d && !clip) out.push('<path d="' + d + '"' + at('fill', c.fillStyle) + '/>'); }, stroke() { if (d && !clip) out.push('<path d="' + d + '" fill="none"' + at('stroke', c.strokeStyle) + ' stroke-width="' + n(c.lineWidth) + '" stroke-linecap="round" stroke-linejoin="round"' + (c.dash ? ' stroke-dasharray="' + c.dash + '"' : '') + '/>'); },
    fillRect(x, y, w, h) { const p = d; d = 'M' + X(x, y) + 'L' + X(x + w, y) + 'L' + X(x + w, y + h) + 'L' + X(x, y + h) + 'Z'; c.fill(); d = p; }, clearRect() {}, setLineDash(a) { c.dash = a.length ? a.join(' ') : ''; }, fillText(t, x, y) { text(c, t, x, y, 0); }, strokeText(t, x, y) { text(c, t, x, y, 1); },
    measureText(t) { const m = /([\d.]+)px/.exec(c.font); return { width: String(t).length * (m ? +m[1] : 14) * 0.62 }; }, drawImage() {}, clip() {},
    save() { st.push([tf.slice(), c.font, c.lineWidth, c.strokeStyle, c.fillStyle, c.textAlign, c.dash, clip]); }, restore() { [tf, c.font, c.lineWidth, c.strokeStyle, c.fillStyle, c.textAlign, c.dash, clip] = st.pop(); },
    translate(x, y) { tf[4] += tf[0] * x + tf[2] * y; tf[5] += tf[1] * x + tf[3] * y; }, rotate(a) { const o = Math.cos(a), s = Math.sin(a), [A, B, C, D] = tf; tf[0] = A * o + C * s; tf[1] = B * o + D * s; tf[2] = C * o - A * s; tf[3] = D * o - B * s; },
    createLinearGradient() { const g = { s: [], addColorStop(a, b) { g.s.push(b); g.mid = g.s[Math.floor(g.s.length / 2)]; } }; return g; } };
  return c;
}
/* a small quick run (64 by 32) for the picture of a box that has not run yet */
function flQuick(f, r) {
  const C = FLS.core || (FLS.core = flCore()), nx = 64, u = f.sc ? 0.05 : 0.08; r.L = r.L || 0.1; r.u0 = u; r.dx = f.w / nx; r.dt = r.dx * u / f.U; const m = { id: '__q', nx, ny: 32, wall: f.wall, par: f.sc === 'pipe' || f.sc === 'ven', u, nu: Math.min(0.6, Math.max(0.002, flNu(f) * u / (f.U * r.dx))), L: 8, sh: flWalls(f.sc).map((p) => ({ p })).concat(f.o.map((o) => ({ p: flPoly(o) }))), op: 'set', fresh: true };
  C.serve(m); let g = null; C.serve({ op: 'step', id: '__q', n: 700 }); g = C.serve({ op: 'step', id: '__q', n: 60 }); C.serve({ op: 'free', id: '__q' }); g.F = new Float32Array(g.f); return g;
}
const FL_HEAD = 53, FL_SIDE = 13;
const flTall = (f) => 0.5 + (f.g && f.k === 'flow' ? 0.13 : 0);
function flStill(it) {
  const f = flClean(it.fluid), w0 = Math.max(240, it.w || 620), w = w0 - 2 * FL_SIDE, h = w * flTall(f), c = flSvgCtx(), live = FLR.get(it.id); let r = { f, st: null, hist: [], inkN: 0 };
  if (live) r = Object.assign({}, live, { f, ro: null, inf: null, mask: live.mask, maskNew: false, inkN: 0, st: live.st && Object.assign({}, live.st) });
  try { if (f.k === 'flow') { if (!r.live || !r.live.F) { r.live = flQuick(f, r); r.num = null; } f.str = 1; flLines(c, w, r, r.live); flStand(c, w, w / 2, r); if (r.num) { if (f.cut != null) flCut(c, w, w / 2, r, r.live); if (r.has && !f.sc) flForces(c, w, w / 2, r); if (f.g) flGraph(c, w, w / 2, h - w / 2, r); } } else flStatDraw(c, w, h, it, r); } catch (e) { /* the frame and what stands in it are enough */ }
  const L = []; if (r.num) L.push('Re ' + (r.num.Re >= 1e4 ? flSci(r.num.Re) : +r.num.Re.toPrecision(3))); L.push(FL_FL[f.fl][0]); if (f.k === 'flow') L.push('ความเร็ว ' + flSpeed(f.U)); else if (r.read) L.push(...r.read.map(([a, b]) => a + ' ' + b)); const H = Math.round(FL_HEAD + h + 40), xs = (s) => esc(String(s));
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w0 + ' ' + H + '"><rect x="0.5" y="0.5" width="' + (w0 - 1) + '" height="' + (H - 1) + '" rx="12" fill="#FFFFFF" stroke="#D6DCE4"/><text x="' + FL_SIDE + '" y="33" font-size="16" font-weight="bold" font-family="Sarabun, sans-serif" fill="#14181F">' + xs(flTitle(it.fluid)) + '</text><g transform="translate(' + FL_SIDE + ' ' + FL_HEAD + ')"><rect x="0" y="0" width="' + w + '" height="' + Math.round(h) + '" fill="#FDFDFB"/>' + c.out.join('') + '</g><text x="' + FL_SIDE + '" y="' + (H - 14) + '" font-size="14" font-family="Sarabun, sans-serif" fill="#39424F">' + xs(L.join('   ')) + '</text></svg>';
}
const flTitle = (f) => String((f && f.t) || { depth: 'ความดันกับความลึก', buoy: 'แรงลอยตัว', bern: 'สมการความต่อเนื่องและแบร์นูลลี', jets: 'น้ำพุ่งจากรูถัง' }[f && f.k] || 'การไหลของของไหล').replace(/[<>]/g, '').slice(0, 60);

/* ---------- the box ---------- */
const flEl = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
function flCss() {
  if ($('#flCss')) return; const s = document.createElement('style'); s.id = 'flCss';
  s.textContent = '.item.flbox .flcv{display:block;width:100%;border-radius:8px;border:0;background:#FDFDFB;touch-action:none}'
    + '.item.flbox .flrow{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin-top:8px}.item.flbox .chip{min-height:calc(44px*var(--k,1));padding:0 calc(13px*var(--k,1));font-size:calc(14px*var(--k,1));background:#FFFFFF;color:#14181F;border:1px solid #D6DCE4;white-space:nowrap}.item.flbox .chip[aria-pressed="true"]{background:#2F4BB8;color:#FFFFFF;border-color:transparent}'
    + '.item.flbox .gh{height:44px;font-size:calc(16px*min(var(--k,1),1.6));white-space:nowrap}.item.flbox .gh button{height:44px;font-size:calc(14px*min(var(--k,1),1.7));white-space:nowrap}.item.flbox .gh button[aria-expanded="true"]{background:#EEF2FF;border-color:#2F4BB8;color:#2F4BB8}'
    + '.item.flbox .flsl{display:flex;align-items:center;gap:8px;flex:1 1 calc(220px*var(--k,1));min-width:0;font-size:calc(14px*var(--k,1))}.item.flbox .flsl span{white-space:nowrap}.item.flbox .flsl input{flex:1 1 90px;min-width:70px;height:calc(44px*var(--k,1));margin:0;accent-color:#2F4BB8;touch-action:none}.item.flbox .flsl output{min-width:calc(66px*var(--k,1));text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}'
    + '.item.flbox .sro{display:flex;flex-wrap:wrap;gap:2px 16px;min-height:calc(23px*var(--k,1));margin:7px 2px 0;font-size:calc(15px*var(--k,1));font-variant-numeric:tabular-nums}.item.flbox .sro span{white-space:nowrap}.item.flbox .sro i{font-style:normal;color:#5A6472}'
    + '.item.flbox .flmore{border-top:1px solid #E1E6EC;margin-top:8px;padding-top:2px}.item.flbox .flmore[hidden],.item.flbox .flrow [hidden],.item.flbox .flrow[hidden]{display:none}.item.flbox .flcap{font-size:calc(13px*var(--k,1));color:#5A6472;flex:0 0 auto;white-space:nowrap}.item.flbox select{max-width:100%;min-height:calc(44px*var(--k,1));border-radius:10px;border:1px solid #D6DCE4;background:#FFFFFF;color:#14181F;font:inherit;font-size:calc(14px*var(--k,1));padding:0 8px;width:auto}'
    + '.item.flbox .flnote{font-size:calc(13px*var(--k,1));line-height:1.5;color:#5A6472;margin-top:8px}.item.flbox .flinf{display:block;width:100%;text-align:left;border:0;background:none;padding:4px 0 0;font:inherit;font-size:calc(12px*var(--k,1));color:#7A8699;cursor:pointer;min-height:30px}'
    + 'body.present .item.flbox .flrow,body.present .item.flbox .flmore,body.present .item.flbox .gh .sbtns,.item.flbox.look .flrow,.item.flbox.look .flmore,.item.flbox.look .gh .sbtns{display:none}'
    + '.item.flbox.froff{background:transparent;border-color:transparent;box-shadow:none}';
  document.head.appendChild(s);
}
/* one change, one step of undo; the box takes a new still picture with it */
function flSave(r, fn, own) {
  const it0 = findItem(r.id); if (!it0) return; const before = clone(S.page.items || []), items = clone(before), it = items.find((x) => x.id === r.id), t = it.fluid && it.fluid.t; if (fn) fn(r.f); it.fluid = Object.assign(flClean(r.f), t ? { t } : {}); r.f = flClean(it.fluid);
  if (r.f.k === 'flow') { const bare = (q) => { q = Object.assign({}, flClean(q)); delete q.rf; return JSON.stringify(q); }; if (own) r.ref = r.refs[r.refK] = own; if (r.ref && (own || bare(it.fluid) !== bare(it0.fluid))) { r.f.rf = it.fluid.rf = [r.refK, +r.ref.q.toPrecision(5), r.ref.own ? 1 : 0]; r.refS = r.f.rf.join(); } }
  try { it.svg = flStill(it); } catch (e) { /* the picture before stays */ } if (JSON.stringify(it.fluid) === JSON.stringify(it0.fluid)) return; setItems(items, before);
}
const flChip = (r, t, get, set) => { const b = flEl('button', 'chip', t); b.onclick = () => { r.touch = performance.now(); flSave(r, set); }; r.sync.push(() => { b.setAttribute('aria-pressed', get(r.f) ? 'true' : 'false'); }); return b; };
/* a slider on a scale of powers (or even steps); moves the running flow at once, saved when let go */
function flSlide(r, name, o) {
  const l = flEl('label', 'flsl'), i = flEl('input'), v = flEl('output'), n = flEl('span', '', name); i.type = 'range'; i.min = 0; i.max = 1000; i.step = o.st || 1; i.setAttribute('aria-label', name); l.append(n, i, v);
  const lo = () => (typeof o.lo === 'function' ? o.lo(r.f) : o.lo), hi = () => (typeof o.hi === 'function' ? o.hi(r.f) : o.hi), val = (x) => (o.log ? lo() * Math.pow(hi() / lo(), x / 1000) : lo() + (hi() - lo()) * x / 1000), pos = (y) => (o.log ? 1000 * Math.log(y / lo()) / Math.log(hi() / lo()) : 1000 * (y - lo()) / (hi() - lo()));
  i.oninput = () => { r.touch = performance.now(); let y = val(+i.value); y = o.log ? +y.toPrecision(2) : Math.round(y / o.d) * o.d; o.set(r.f, y); v.textContent = o.show(o.get(r.f), r.f); r.dirty = true; flWake(r); }; i.onchange = () => flSave(r);
  i.addEventListener('pointerdown', (e) => e.stopPropagation()); r.sync.push(() => { l.hidden = !!(o.no && o.no(r.f)); if (document.activeElement !== i || !i.matches(':active')) i.value = Math.max(0, Math.min(1000, pos(o.get(r.f)))); v.textContent = o.show(o.get(r.f), r.f); if (o.name) n.textContent = o.name(r.f); }); return l;
}
const flPickSel = (r, cap, L, get, set) => { const l = flEl('label', 'flsl'), s = flEl('select'); l.style.flex = '0 1 auto'; l.append(flEl('span', '', cap), s); for (const [k, n] of L) { const o = flEl('option', '', n); o.value = k; s.appendChild(o); } s.onchange = () => { r.touch = performance.now(); flSave(r, (f) => set(f, s.value)); }; r.sync.push(() => { s.value = get(r.f); }); return l; };
/* a stopped box works out its new picture out of sight, then shows it */
function flWake(r) { if (r.playing) { flKick(); return; } if (r.f.k === 'flow') { r.once = Math.round(1.6 * FL_LV[r.lv] / (r.u0 || 0.08)); r.rush = true; } else { r.st = null; } r.dirty = true; const it = findItem(r.id); if (it && r.f.k !== 'flow') { if (r.f.k === 'buoy') for (let i = 0; i < 400; i++) flStat(it, r, 0.03); requestAnimationFrame(() => flPaint(it, r)); } flKick(); }

function flBuild(d, it) {
  flCss(); const r = flRt(it), kind = r.f.k; r.f = flClean(it.fluid); if (r.host && kind !== r.f.k) r.host = null;
  d.classList.remove('svg'); d.classList.add('graph', 'sim', 'live', 'no-ink', 'flbox'); if (S.present || S.show) d.classList.add('look'); if (!r.host) flMake(r); r.host[0].firstChild.textContent = flTitle(it.fluid);
  d.textContent = ''; for (const e of r.host) d.appendChild(e); r.el = d; if (!r.touch) r.touch = performance.now(); r.cv.style.aspectRatio = '1000 / ' + Math.round(1000 * flTall(r.f)); if (!('aspectRatio' in r.cv.style)) r.cv.style.height = Math.round(((it.w || 620) - 2 * FL_SIDE) * flTall(r.f)) + 'px';
  /* a page shown small (a phone): what is under the picture is made larger; the head and the picture keep their size so that what is
     written on the picture lies at the same place on every device */
  { const pg = $('#page'), z = pg ? pg.getBoundingClientRect().width / W : 1; d.style.setProperty('--k', String(z > 0.05 ? Math.max(1, Math.min(2.8, 0.92 / z)) : 1)); }
  for (const f of r.sync) f(); r.dirty = true; r.off = false;
  requestAnimationFrame(() => { const x = findItem(it.id); if (!x || !r.el || !r.el.isConnected) return; if (r.playing) { flPaint(x, r); flKick(); } else flWake(r); });
}
function flPlay(r, on) { r.playing = on; r.touch = performance.now(); if (on) { r.once = 0; r.rush = false; } if (r.pb) r.pb.textContent = on ? 'หยุด' : 'เล่น'; if (on) flKick(); }
function flMake(r) {
  r.sync = []; const f = r.f, head = flEl('div', 'gh'), ti = flEl('span'), sb = flEl('span', 'sbtns'), pb = r.pb = flEl('button', '', r.playing ? 'หยุด' : 'เล่น'), rb = flEl('button', '', 'เริ่มใหม่'), mb = flEl('button', '', 'ปรับ'); pb.dataset.s = 'play'; head.append(ti, sb); sb.append(pb, rb, mb);
  const cv = r.cv = flEl('canvas', 'flcv'), row = flEl('div', 'flrow'), ro = r.ro = flEl('div', 'sro'), more = flEl('div', 'flmore'); more.hidden = true; mb.setAttribute('aria-expanded', 'false'); cv.setAttribute('role', 'img'); r.sync.push(() => cv.setAttribute('aria-label', head.firstChild.textContent));
  pb.onclick = () => flPlay(r, !r.playing); rb.onclick = () => { r.nx = 0; r.key = ''; r.sentK = ''; r.st = null; r.gl = r.gh = null; r.lx = 0; if (r.playing) flKick(); else flWake(r); }; mb.onclick = () => { more.hidden = !more.hidden; mb.setAttribute('aria-expanded', more.hidden ? 'false' : 'true'); r.touch = performance.now(); r.roT = 0; if (!more.hidden) flRead(r); };
  const fluids = Object.keys(FL_FL).filter((k) => k !== 'own').map((k) => [k, FL_FL[k][0]]), liquids = fluids.filter((k) => k[0] !== 'air'), setFl = (g, v) => { g.fl = v; if (v !== 'own') { delete g.rho; delete g.nu; } else { g.rho = g.rho || 1000; g.nu = g.nu || 1e-6; } }, line = (...a) => { const l = flEl('div', 'flrow'); l.append(...a); more.appendChild(l); return l; }, cap = (t) => flEl('span', 'flcap', t);
  if (f.k === 'flow') {
    const col = (k, n) => flChip(r, n, (g) => g.c === k, (g) => { g.c = g.c === k ? '' : k; }), dye = flChip(r, 'หมึก', (g) => g.dye, (g) => { g.dye = g.dye ? 0 : 1; }); r.sync.push(() => { dye.textContent = r.f.fl === 'air' ? 'ควัน' : 'หมึก'; });
    const spd = flSlide(r, 'ความเร็วเข้า', { log: 1, lo: (g) => g.Um / 25, hi: (g) => g.Um * 25, get: (g) => g.U, set: (g, v) => { g.U = v; }, show: (v) => flSpeed(v) }), wing = (g) => g.o.find((o) => o[0] === 'wing'), ang = flSlide(r, 'มุมปะทะ', { lo: -20, hi: 30, d: 1, get: (g) => (wing(g) ? wing(g)[4] : 0), set: (g, v) => { if (wing(g)) wing(g)[4] = v; }, show: (v) => v + '°', no: (g) => !wing(g) });
    row.append(col('v', 'สีความเร็ว'), col('p', 'สีความดัน'), dye, spd, ang);
    line(flPickSel(r, 'ของไหล', fluids.concat([['own', FL_FL.own[0]]]), (g) => g.fl, (g, v) => { if (v === 'own') { g.rho = flRho(g); g.nu = flNu(g); } setFl(g, v); }), flSlide(r, 'ความหนืด', { log: 1, lo: 1e-7, hi: 0.02, get: (g) => flNu(g), set: (g, v) => { g.rho = flRho(g); g.nu = v; g.fl = 'own'; }, show: (v, g) => flU(v * flRho(g), 'Pa·s') }));
    line(flSlide(r, 'ความกว้างกล่อง', { log: 1, lo: 0.01, hi: 200, get: (g) => g.w, set: (g, v) => { g.w = v; }, show: (v) => flLen(v) }), ...(f.sc ? [] : [flPickSel(r, 'ขอบบนล่าง', [['open', 'เปิดโล่ง'], ['ground', 'มีพื้น'], ['pipe', 'ผนังสองด้าน']], (g) => g.wall, (g, v) => { g.wall = v; })]));
    line(cap('แสดง'), flChip(r, 'อนุภาค', (g) => g.par, (g) => { g.par = g.par ? 0 : 1; }), flChip(r, 'เส้นกระแส', (g) => g.str, (g) => { g.str = g.str ? 0 : 1; }), col('w', 'สีการหมุนวน'), flChip(r, 'ความเร็วที่หน้าตัด', (g) => g.cut != null, (g) => { g.cut = g.cut == null ? 0.6 : null; }), flChip(r, 'ตารางคำนวณ', (g) => g.mesh, (g) => { g.mesh = g.mesh ? 0 : 1; }));
    line(flPickSel(r, 'กราฟตามเวลา', [['', 'ไม่แสดง'], ['lift', 'แรงยก'], ['drag', 'แรงต้าน'], ['dp', 'ความดันที่ลดลง']], (g) => g.g, (g, v) => { g.g = v; }));
    if (!f.sc) { const put = (k, n, s) => { const b = flEl('button', 'chip', n); b.onclick = () => { r.touch = performance.now(); flSave(r, (g) => { if (g.o.length >= 5) g.o.shift(); if ((k === 'bld' || k === 'car') && g.wall === 'open') g.wall = 'ground'; const near = (x) => g.o.some((o) => Math.abs(o[1] - x) < 0.14); let x = 0.28; while (near(x) && x < 0.8) x += 0.16; g.o.push([k, x, k === 'bld' || k === 'car' ? 0.5 : 0.25, s, k === 'wing' ? 8 : 0]); }); }; return b; }, off = flEl('button', 'chip', 'เอารูปทรงออก'); off.onclick = () => flSave(r, (g) => { g.o = []; }); r.sync.push(() => { off.hidden = !r.f.o.length; }); line(cap('วางในกระแส'), put('cyl', 'วงกลม', 0.08), put('sq', 'สี่เหลี่ยม', 0.08), put('wing', 'ปีก', 0.26), put('bld', 'อาคาร', 0.18), put('car', 'รถ', 0.3), off); }
    more.append(flEl('div', 'flnote', f.sc ? 'ลากเส้นประเพื่อดูความเร็วที่หน้าตัดอื่น วาดในท่อด้วยปากกาเพื่อขวางกระแสได้' : 'วาดในกล่องด้วยปากกาแล้วกลายเป็นสิ่งกีดขวาง ลบด้วยยางลบ ลากรูปทรงด้วยนิ้วเพื่อย้าย'), flEl('div', 'flnote', 'ผลเป็นการคำนวณโดยประมาณบนตารางหยาบเพื่อการเรียนรู้ ไม่ใช่ผลรับรองทางวิศวกรรม แรงคิดต่อความยาว 1' + FL_NB + 'm'));
    { const w = r.why = flEl('div', 'flnote'), b = r.refB = flEl('button', 'chip', 'ตั้งเป็นค่าเทียบ'); w.dataset.s = '?'; b.hidden = true; b.onclick = () => { if (r.refs) { flSave(r, null, { q: flPush(r.f), own: 1 }); r.roT = 0; flRead(r); } }; line(b).style.marginTop = '0'; more.appendChild(w); }
    r.inf = flEl('button', 'flinf'); r.inf.title = 'คัดลอกบันทึก'; r.inf.onclick = () => logOut('fluid log ' + VERSION + ' ' + navigator.userAgent + '\n' + flLog()); more.appendChild(r.inf);
  } else {
    if (f.k === 'depth') row.append(flSlide(r, 'ความลึก', { lo: 0, hi: (g) => (g.h > 2 ? 10 : 2), d: 0.05, get: (g) => g.h, set: (g, v) => { g.h = +v.toFixed(2); }, show: (v) => flLen(v) }), flPickSel(r, 'ของเหลว', liquids, (g) => g.fl, setFl));
    else if (f.k === 'buoy') row.append(flSlide(r, 'ความหนาแน่นวัตถุ', { log: 1, lo: 50, hi: 12000, get: (g) => g.rb, set: (g, v) => { g.rb = v; }, show: (v) => flU(v, 'kg/m³', 1) }), flPickSel(r, 'ของเหลว', liquids, (g) => g.fl, setFl)), line(cap('วัตถุ'), ...[['โฟม', 60], ['ไม้', 650], ['น้ำแข็ง', 917], ['คน', 985], ['อะลูมิเนียม', 2700], ['เหล็ก', 7870]].map(([n, v]) => flChip(r, n, (g) => g.rb === v, (g) => { g.rb = v; r.st = null; })), flSlide(r, 'ความยาวด้าน', { lo: 0.05, hi: 0.4, d: 0.01, get: (g) => g.s, set: (g, v) => { g.s = +v.toFixed(2); }, show: (v) => flLen(v) }));
    else if (f.k === 'bern') row.append(flSlide(r, 'ความเร็วในท่อกว้าง', { lo: 0.1, hi: 6, d: 0.1, get: (g) => g.v, set: (g, v) => { g.v = +v.toFixed(2); }, show: (v) => flSpeed(v) }), flSlide(r, 'พื้นที่ท่อแคบ', { lo: 0.35, hi: 1, d: 0.05, get: (g) => g.r, set: (g, v) => { g.r = +v.toFixed(2); }, show: (v) => Math.round(v * 100) + '%' })), line(flPickSel(r, 'ของไหล', fluids, (g) => g.fl, setFl));
    else row.append(flSlide(r, 'ความสูงน้ำ', { lo: 0.2, hi: 5, d: 0.1, get: (g) => g.H, set: (g, v) => { g.H = +v.toFixed(1); }, show: (v) => flLen(v) }), flChip(r, 'เติมน้ำให้เต็มตลอด', (g) => g.keep, (g) => { g.keep = g.keep ? 0 : 1; }));
    more.append(flEl('div', 'flnote', { depth: 'ความดันขึ้นกับความลึกและความหนาแน่น ไม่ขึ้นกับทิศและรูปร่างของภาชนะ ฟองอากาศโตขึ้นเมื่อลอยขึ้นตามกฎของบอยล์', buoy: 'ลากวัตถุแล้วปล่อยได้ แรงลอยตัวเท่ากับน้ำหนักของของเหลวส่วนที่ถูกแทนที่', bern: 'แถบสีแต่ละแถบมีปริมาตรเท่ากัน ในท่อแคบแถบยาวขึ้นและเคลื่อนที่เร็วขึ้น คิดว่าของไหลไม่มีความหนืด', jets: 'คิดว่ารูเล็กมากและไม่มีแรงต้านอากาศ น้ำจริงพุ่งช้ากว่านี้เล็กน้อย' }[f.k]));
  }
  r.host = [head, cv, row, ro, more]; flHands(cv, r);
  if (window.ResizeObserver) new ResizeObserver(() => { const it = findItem(r.id); if (it && !r.playing && !r.once && r.el && r.el.isConnected && (r.live || r.st)) flPaint(it, r); }).observe(cv);
}
/* a finger or the mouse on the picture: the shape, the cut line, the gauge or the block goes with it; elsewhere the page moves as
   always, and a mouse or finger that writes draws an obstacle (the pen comes in by the app's own way, boxink) */
function flHands(cv, r) {
  cv.addEventListener('pointerdown', (e) => {
    const it = findItem(r.id); if (!it || S.present || S.show || e.button > 0 || S.tool === 'lasso' || S.tool === 'laser') return; const rc = cv.getBoundingClientRect(), at = (v) => [(v.clientX - rc.left) / rc.width, (v.clientY - rc.top) / rc.width], [x, y] = at(e), f = r.f, big = e.pointerType === 'touch' ? 0.025 : 0.008; r.touch = performance.now(); let mv = null, end = null;
    if (f.k === 'flow') {
      const i = f.o.map((o, j) => [j, flHit(flPoly(o), x, y, big)]).filter((q) => q[1]).map((q) => q[0]).pop();
      if (S.tool === 'eraser' && i == null) { /* the eraser rubs out what is written */ }
      else if (i != null) { const o = f.o[i], dx = x - o[1], dy = y - o[2]; let px = x, py = y, t = performance.now(), out = false; r.pick = i; mv = (u, v) => { const T = performance.now(); o[1] = Math.max(-0.1, Math.min(1.1, u - dx)); o[2] = o[0] === 'bld' || (o[0] === 'car' && f.wall === 'ground') ? 0.5 : Math.max(-0.05, Math.min(0.55, v - dy)); out = u < 0 || u > 1 || v < 0 || v > 0.5; const g = Math.max(8, T - t), n = r.playing ? 1000 / 60 / Math.max(1, (r.live ? r.live.n : 12)) : 0; { const o = r.dragV || [0, 0]; r.dragV = [o[0] * 0.7 + (u - px) / g * n * 0.3, o[1] * 0.7 + (v - py) / g * n * 0.3]; } px = u; py = v; t = T; r.dragT = T; r.dirty = true; }; end = () => { r.pick = null; r.dragV = null; if (out) f.o.splice(i, 1); flSave(r); }; }
      else if (f.cut != null && Math.abs(x - f.cut) < (e.pointerType === 'touch' ? 0.035 : 0.015)) { mv = (u) => { f.cut = Math.max(0.05, Math.min(0.9, u)); }; end = () => flSave(r); }
      else if (e.pointerType === 'touch' && !S.finger && r.inkN && flSolid(r, x, y)) { /* what was drawn: moved like any other lines, by the app's own way */
        const L = allStrokes().filter((q) => q.s.on === r.id && q.s.k !== 'h' && q.layer !== 'teacher').map((q) => ({ layer: q.layer, id: q.s.id })); if (!L.length) return; e.preventDefault(); e.stopPropagation(); try { vp.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } const p = toLogical(e.clientX, e.clientY); S.sel = { strokes: L, items: [], box: null }; S.sel.box = selBox(S.sel); drawInk(); drawSelBox(); P.set(e.pointerId, { id: e.pointerId, type: e.pointerType, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, t0: now(), moved: 0, mode: 'move', last: p, dx: 0, dy: 0 }); FLS.drag = true; const up = () => { FLS.drag = false; window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); setTimeout(() => { if (typeof showSelbar === 'function' && S.sel) showSelbar(); }, 60); }; window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true); return; }
      if (!mv && (e.pointerType === 'mouse' ? !mouseHandOn() : e.pointerType === 'touch' && S.finger) && ['pen', 'hl', 'eraser'].includes(S.tool) && boxInkOn()) { e.stopPropagation(); e.__boxInk = r.id; onDown(e); return; }
    } else if (f.k === 'depth' && x > 0.05 && x < 0.55 && y > 0.05) { const Hm = f.h > 2 ? 10 : 2, k = (0.4 * 0.94) / (Hm * 1.04); mv = (u, v) => { f.h = Math.round(Math.max(0, Math.min(Hm, (v - 0.05 - 0.4 * 0.06) / k)) * 20) / 20; }; mv(x, y); end = () => flSave(r); }
    else if (f.k === 'buoy' && r.st && Math.abs(x - 0.32) < f.s * 0.28 / 2 + big) { const k = 0.28, y0 = y - (0.18 + r.st.y * k); if (Math.abs(y0) > f.s * k / 2 + big) return; mv = (u, v) => { r.st.hold = true; r.st.y = Math.max(-0.45, Math.min(1 - f.s / 2, (v - y0 - 0.18) / k)); r.st.v = 0; flStat(it, Object.assign(r, {}), 0); }; end = () => { if (r.st) r.st.hold = false; if (!r.playing) flPlay(r, true); }; }
    if (!mv) return; e.preventDefault(); e.stopPropagation(); FLS.drag = true; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } const id = e.pointerId;
    const go = (v) => { if (v.pointerId !== id) return; v.stopPropagation(); mv(...at(v)); if (!r.playing) { const q = findItem(r.id); if (q) flPaint(q, r); } }, up = (v) => { if (v.pointerId !== id) return; v.stopPropagation(); cv.removeEventListener('pointermove', go); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); FLS.drag = false; if (end) end(); flKick(); };
    cv.addEventListener('pointermove', go); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); flKick();
  });
}
/* inside a shape, or within m of it */
function flHit(A, x, y, m) { let c = false, d = 9; for (let i = 0, j = A.length - 1; i < A.length; j = i++) { const a = A[i], b = A[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); d = Math.min(d, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)); } return c || d < m; }

/* lines written or rubbed out in a stopped box; a running one looks by itself */
setInterval(() => { if (document.hidden || FLS.sync) return; for (const [id, r] of FLR) { if (r.playing || r.once || r.f.k !== 'flow' || !r.el || !r.el.isConnected) continue; const it = findItem(id); if (!it) continue; const s = flInk(it, r).map((q) => q.p.length + ':' + q.p[0][0].toFixed(3)).join(); if (r.inkS != null && r.inkS !== s) flWake(r); r.inkS = s; } }, 700);

Object.assign(FLU, {
  build: flBuild, still: flStill, log: flLog, read: (id) => FLR.get(id),
  /* the drawing sent out in a file or shown beside another page: the still, with the picture of this moment over it when it is running here */
  out(d, it) { d.innerHTML = cleanSvg(flStill(it)) || ''; const r = FLR.get(it.id); if (r && r.cv && r.cv.width > 2 && r.cv.isConnected) { const c = document.createElement('canvas'); c.width = r.cv.width; c.height = r.cv.height; try { c.getContext('2d').drawImage(r.cv, 0, 0); } catch (e) { return; } c.style.cssText = 'position:absolute;left:' + FL_SIDE + 'px;top:' + FL_HEAD + 'px;width:' + ((it.w || 620) - 2 * FL_SIDE) + 'px;height:auto'; d.appendChild(c); } },
  step(id, dt, n) { const r = FLR.get(id), it = findItem(id); if (r && it && r.f.k !== 'flow') { for (let i = 0; i < (n || 1); i++) flStat(it, r, dt); flPaint(it, r); } }, /* the exact ones, by hand (tests) */
  noWorker: () => flLost(),
  playing: (id) => { const r = FLR.get(id); return !!(r && r.playing); }, play(id, on) { const r = FLR.get(id); if (r) flPlay(r, on); },
  insert(f, at) {
    if (!S.page) return; const pg = $('#page'), small = pg && pg.getBoundingClientRect().width / W < 0.6, w = small ? W - 24 : Math.min(640, W - 24), /* on a phone as wide as the page */ t = flTitle(f), g = Object.assign(flClean(Object.assign({ Um: f.U }, f)), { t }), it = { type: 'svg', tfit: 1, w, fluid: g }, [x, y] = at || viewSpot(w, w * flTall(g) + (small ? 560 : 190)); it.x = x; it.y = y; it.svg = flStill(it); addItem(it);
  }
});

