/* 1BB3 Graph Lab — the macro models. Pure math, no DOM: every number the labs and drills show comes from here.
 * Each model mirrors a lesson page (Ch 6, 8, 9, 10, 11, 12, 13) and its default reproduces that page's example.
 * Runs in the browser (window.GL.M) and in Node (module.exports) so it can be tested headless. */
(function (root) {
  'use strict';
  const M = {};

  /* ── Ch 6 · loanable funds. S: r = s0 + s1(Q + def)  (a deficit shifts S LEFT by def — Hubbard's convention)
   *                          D: r = d0 − d1(Q − dD)  (dD > 0 shifts D right, e.g. an investment tax incentive) */
  M.lf = function (o = {}) {
    const p = Object.assign({ s0: 1, s1: 0.02, d0: 9, d1: 0.02, def: 0, dD: 0 }, o);
    const S = Q => p.s0 + p.s1 * (Q + p.def), D = Q => p.d0 - p.d1 * (Q - p.dD);
    const Q = (p.d0 - p.s0 + p.d1 * p.dD - p.s1 * p.def) / (p.s1 + p.d1);
    return Object.assign(p, { S, D, Q, r: D(Q) });
  };

  /* ── Ch 8 · aggregate expenditure (no income taxes, as in Ch 8): C = a + mpc·Y, AE = A + mpc·Y.
   * Default = the Ch 8 page's Problem 3: C = 200 + 0.75Y, I = 300, G = 400, NX = −100, Yp = 3,400 → Y = 3,200. */
  M.ae = function (o = {}) {
    const p = Object.assign({ a: 200, mpc: 0.75, I: 300, G: 400, NX: -100, Yp: 3400 }, o);
    const A = p.a + p.I + p.G + p.NX, k = 1 / (1 - p.mpc);
    const Y = A * k;
    return Object.assign(p, { A, k, Y, C: y => p.a + p.mpc * y, AE: y => A + p.mpc * y, gap: p.Yp - Y, dGneeded: (p.Yp - Y) / k });
  };

  /* ── Ch 9 · static AD–AS in $ trillions (Dr. Letendre's slide economy: Yp = 2.0, P = 115).
   * AD: P = P0 − bAD(Y − Yp − dAD);  SRAS: P = P0 + bSR(Y − Yp − dSR);  LRAS: Y = Yp + dLR.
   * dAD, dSR, dLR are horizontal shifts (+ = right). An SRAS shift "up by ΔP" is dSR = −ΔP / bSR. */
  M.adas = function (o = {}) {
    const p = Object.assign({ Yp: 2.0, P0: 115, bAD: 40, bSR: 25, dAD: 0, dSR: 0, dLR: 0 }, o);
    const AD = Y => p.P0 - p.bAD * (Y - p.Yp - p.dAD);
    const SR = Y => p.P0 + p.bSR * (Y - p.Yp - p.dSR);
    const Y = (p.bAD * (p.Yp + p.dAD) + p.bSR * (p.Yp + p.dSR)) / (p.bAD + p.bSR);
    const P = AD(Y), YL = p.Yp + p.dLR;
    /* long run: wages/input prices adjust until SRAS crosses AD on LRAS */
    const dSRlr = YL - (AD(YL) - p.P0) / p.bSR - p.Yp;
    return Object.assign(p, { AD, SR, Y, P, YL, gap: Y - YL, dSRlr, PL: AD(YL), SRlr: y => p.P0 + p.bSR * (y - p.Yp - dSRlr) });
  };
  /* the AD shift the Bank (or Parliament) needs: hit the price target P0, or hit potential output */
  M.policyAD = function (m, aim) {
    if (aim === 'price') return m.dSR - m.dAD;                       /* AD through (Yp + dSR, P0) */
    if (aim === 'output') return m.dLR + m.bSR * (m.dLR - m.dSR) / m.bAD - m.dAD;   /* AD through (YL, SR(YL)) */
    return 0;
  };

  /* ── Ch 9 · dynamic AD–AS with the textbook's numbers: year 1 at A = ($3.0T, 165).
   * LRAS → 3.0 + g;  AD₂: P = 165 − 60(Y − 3.0 − s);  SRAS₂ crosses LRAS₂ at the EXPECTED price level 165(1 + πe), slope 100.
   * Default (g 0.1, s 0.18333, πe 5/165) gives B = ($3.1T, 170) as in Fig 9.8. */
  M.dyn = function (o = {}) {
    const p = Object.assign({ g: 0.1, s: 0.55 / 3, pe: 5 / 165, P1: 165, Y1: 3.0, bAD: 60, bSR: 100 }, o);
    const Yp2 = p.Y1 + p.g;
    const AD1 = Y => p.P1 - p.bAD * (Y - p.Y1), SR1 = Y => p.P1 + p.bSR * (Y - p.Y1);
    const AD2 = Y => p.P1 - p.bAD * (Y - p.Y1 - p.s);
    const SR2 = Y => p.P1 * (1 + p.pe) + p.bSR * (Y - Yp2);
    const Y = (p.bAD * (p.Y1 + p.s) - p.P1 * p.pe + p.bSR * Yp2) / (p.bAD + p.bSR);
    const P = AD2(Y);
    return Object.assign(p, { Yp2, AD1, SR1, AD2, SR2, Y, P, infl: (P / p.P1 - 1) * 100, gap: Y - Yp2, srShift: Yp2 - p.Y1 - p.P1 * p.pe / p.bSR });
  };

  /* ── Ch 10 · deposit expansion and the quantity theory */
  M.money = function (dep, rd, n = 12) {
    const rounds = []; let d = dep;
    for (let i = 0; i < n; i++) { rounds.push(d); d *= (1 - rd); }
    const total = dep / rd;
    return { rounds, total, dM: total - dep, mult: 1 / rd, cum: rounds.reduce((a, x, i) => (a.push((a[i - 1] || 0) + x), a), []) };
  };
  M.qtm = (gM, gV, gY) => gM + gV - gY;            /* %ΔM + %ΔV = %ΔP + %ΔY */

  /* ── Ch 11 · the market for settlement balances (reserves).
   * Demand: r(R) = F + (B − F) / (1 + e^((R − c)/k)) — at the Bank Rate B when reserves are scarce, at the floor F when ample.
   * Systems: 'floor' = current (30-bp band, target 5 bps above the Deposit Rate); 'sym' = pre-2020 (50-bp band, target at the midpoint). */
  M.band = function (pol, sys = 'floor') {
    return sys === 'sym' ? { F: pol - 0.25, P: pol, B: pol + 0.25 } : { F: pol - 0.05, P: pol, B: pol + 0.25 };
  };
  M.REGIME = { ample: { c: 20, k: 20 }, scarce: { c: 80, k: 9 } };
  M.resDemand = (R, b, reg, shift = 0) => b.F + (b.B - b.F) / (1 + Math.exp((R - reg.c - shift) / reg.k));
  M.resSupplyFor = (r, b, reg, shift = 0) => reg.c + shift + reg.k * Math.log((b.B - b.F) / (r - b.F) - 1);   /* R that gives rate r */
  M.taylor = (pi, gap, rstar = 2, target = 2) => pi + rstar + 0.5 * (pi - target) + 0.5 * gap;

  /* ── Ch 12 · multipliers. kG = 1 / (1 − [MPC(1 − t) − MPI]); lump-sum tax multiplier = −MPC · kG; balanced budget = kG + kT */
  M.mult = function (mpc, t = 0, mpi = 0) {
    const leak = mpc * (1 - t) - mpi, kG = 1 / (1 - leak), kT = -mpc * kG;
    return { leak, kG, kT, kBB: kG + kT, rounds: (dG, n = 10) => Array.from({ length: n }, (_, i) => dG * Math.pow(leak, i)) };
  };

  /* ── Ch 13 · Phillips curves: SRPC π = πe − β(u − un), LRPC at un. Default un 5%, β 2 (the textbook's 1.5% → 4.5% story). */
  M.pc = (u, pe, un = 5, beta = 2) => pe - beta * (u - un);
  M.pcU = (pi, pe, un = 5, beta = 2) => un - (pi - pe) / beta;

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else { root.GL = root.GL || {}; root.GL.M = M; }
})(typeof window !== 'undefined' ? window : globalThis);
