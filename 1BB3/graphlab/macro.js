/* 1BB3 Graph Lab — the interactive explorers. Each lab is GL.labs.<name>(host); every number comes from models.js (GL.M). */
(function () {
  'use strict';
  const GL = window.GL, M = GL.M;
  const { el, fmt, clamp } = GL;
  const labs = GL.labs = GL.labs || {};
  const T = v => '$' + fmt(v, 3) + 'T';
  const pct = (v, d = 2) => fmt(v, d) + '%';
  const vline = (p, x, label, cls = 'c-lras', o = {}) => {
    if (x < p.o.x[0] || x > p.o.x[1]) return;
    const top = p.o.y[0] + (p.o.y[1] - p.o.y[0]) * 0.93;
    p.seg(x, p.o.y[0], x, top, { cls: 'gl-curve ' + cls });
    if (label) p.text(x, top, label, { cls: 'gl-clab ' + cls.split(' ')[0], anchor: 'middle', dy: -7, dx: o.dx || 0 });
  };
  const btn = (host, text, onclick, cls = '') => { const b = el('button', { type: 'button', class: 'gl-btn ' + cls, html: text, onclick }); host.append(b); return b; };

  /* ════════════ Ch 8 · the 45° diagram ════════════ */
  labs.ae = function (host) {
    const c = GL.labCard(host, 'The 45° diagram: where planned spending equals output', 'Ch 8');
    const p = new GL.Plot(c.plotHost, { x: [0, 6000], y: [0, 6000], xlabel: 'Real GDP, Y ($ billions)', ylabel: 'Planned expenditure ($ billions)', xfmt: v => fmt(v, 0), yfmt: v => fmt(v, 0) });
    const s = { a: 200, mpc: 0.75, I: 300, G: 400, NX: -100, Yp: 3400, probe: 2600 };
    const ctl = GL.ctrl(c.side, 'Spending');
    const sl = {};
    [['a', 'Autonomous consumption', 0, 800, 10], ['mpc', 'MPC', 0.5, 0.9, 0.05], ['I', 'Planned investment I', 0, 800, 10], ['G', 'Government purchases G', 0, 900, 10], ['NX', 'Net exports NX', -300, 300, 10]]
      .forEach(([k, label, min, max, step]) => sl[k] = GL.slider(ctl, { label, min, max, step, value: s[k], fmt: v => k === 'mpc' ? fmt(v, 2) : '$' + fmt(v, 0) + 'B', oninput: v => { s[k] = v; draw(); } }));
    const c2 = GL.ctrl(c.side, 'Try an output level');
    sl.probe = GL.slider(c2, { label: 'Output Y', min: 500, max: 5800, step: 50, value: s.probe, fmt: v => '$' + fmt(v, 0) + 'B', oninput: v => { s.probe = v; draw(); } });
    const row = el('div', { class: 'gl-btnrow' }); c.side.append(row);
    btn(row, 'Close the gap with G', () => { const m = M.ae(s); const g0 = s.G, g1 = clamp(s.G + m.dGneeded, 0, 900); GL.tween(g0, g1, 600, v => { s.G = v; sl.G.set(Math.round(v)); draw(); }, () => { s.G = g1; draw(); }); }, 'primary');
    btn(row, 'Reset', () => { Object.assign(s, { a: 200, mpc: 0.75, I: 300, G: 400, NX: -100, probe: 2600 }); Object.keys(sl).forEach(k => sl[k].set(s[k])); draw(); }, 'ghost');
    const ro = GL.readout(c.side), st = GL.status(c.side);
    function draw() {
      const m = M.ae(s);
      p.clear();
      p.fn(y => y, { cls: 'c-neutral thin', label: '45° line' });
      p.fn(m.AE, { cls: 'c-ae', label: 'AE' });
      vline(p, s.Yp, 'Potential', 'c-lras dash');
      if (m.Y <= p.o.x[1]) { p.guide(m.Y, m.Y); p.dot(m.Y, m.Y, { cls: 'c-ae' }); p.xmark(m.Y, fmt(m.Y, 0)); }
      const ae = m.AE(s.probe);
      p.seg(s.probe, Math.min(ae, s.probe), s.probe, Math.max(ae, s.probe), { cls: 'gl-curve c-sras', top: true });
      p.dot(s.probe, s.probe, { cls: 'c-ink', r: 4 }); p.dot(s.probe, ae, { cls: 'c-ae', r: 4 });
      ro.set([
        ['Autonomous spending (a + I + G + NX)', '$' + fmt(m.A, 0) + 'B'],
        ['Multiplier 1 ÷ (1 − MPC)', fmt(m.k, 2)],
        ['Equilibrium real GDP', '$' + fmt(m.Y, 0) + 'B', true],
        ['Potential GDP', '$' + fmt(s.Yp, 0) + 'B'],
        ['Gap (potential − equilibrium)', '$' + fmt(m.gap, 0) + 'B'],
        ['ΔG that closes it (gap ÷ multiplier)', '$' + fmt(m.dGneeded, 1) + 'B'],
        ['At Y = ' + fmt(s.probe, 0) + ': unplanned inventories', (s.probe - ae >= 0 ? '+' : '−') + '$' + fmt(Math.abs(s.probe - ae), 0) + 'B']
      ]);
      const inv = s.probe - ae;
      st.set(Math.abs(inv) < 1 ? 'ok' : 'warn', Math.abs(inv) < 1 ? 'At this output, planned spending equals output: no unplanned inventory change.' :
        inv > 0 ? `At Y = ${fmt(s.probe, 0)}, output exceeds planned spending by ${fmt(inv, 0)}: <b>shelves fill up → firms cut output</b> toward ${fmt(m.Y, 0)}.` :
          `At Y = ${fmt(s.probe, 0)}, planned spending exceeds output by ${fmt(-inv, 0)}: <b>inventories run down → firms raise output</b> toward ${fmt(m.Y, 0)}.`);
      if (m.Y > p.o.x[1]) st.set('warn', 'Equilibrium is off this chart — lower the MPC or autonomous spending.');
    }
    draw();
  };

  /* ════════════ Ch 6 · loanable funds and crowding out ════════════ */
  labs.lf = function (host) {
    const c = GL.labCard(host, 'Loanable funds: deficits and investment', 'Ch 6 · Ch 12');
    const p = new GL.Plot(c.plotHost, { x: [0, 400], y: [0, 10], xlabel: 'Loanable funds ($ billions)', ylabel: 'Real interest rate (%)', xfmt: v => fmt(v, 0), yfmt: v => fmt(v, 0) });
    const s = { def: 0, dD: 0 };
    const ctl = GL.ctrl(c.side, 'Shift the curves');
    const a = GL.slider(ctl, { label: 'Government deficit (− = surplus)', min: -100, max: 150, step: 10, value: 0, fmt: v => (v < 0 ? '−$' : '$') + fmt(Math.abs(v), 0) + 'B', oninput: v => { s.def = v; draw(); } });
    const b = GL.slider(ctl, { label: 'Investment demand shift', min: -100, max: 100, step: 10, value: 0, fmt: v => (v < 0 ? '−' : '+') + '$' + fmt(Math.abs(v), 0) + 'B', oninput: v => { s.dD = v; draw(); } });
    const row = el('div', { class: 'gl-btnrow' }); c.side.append(row);
    btn(row, 'Ottawa borrows $50B', () => { s.def = 50; s.dD = 0; a.set(50); b.set(0); draw(); });
    btn(row, 'Reset', () => { s.def = 0; s.dD = 0; a.set(0); b.set(0); draw(); }, 'ghost');
    const ro = GL.readout(c.side), st = GL.status(c.side);
    function draw() {
      const m0 = M.lf(), m = M.lf(s);
      p.clear();
      const moved = s.def || s.dD;
      p.fn(m0.S, { cls: 'c-lfs' + (moved ? ' faint thin' : ''), label: moved ? 'S₁' : 'S' });
      p.fn(m0.D, { cls: 'c-ad' + (moved ? ' faint thin' : ''), label: moved ? 'D₁' : 'D' });
      if (s.def) p.fn(m.S, { cls: 'c-lfs dash', label: 'S₂' });
      if (s.dD) p.fn(m.D, { cls: 'c-ad dash', label: 'D₂' });
      if (moved) p.dot(m0.Q, m0.r, { cls: 'c-old', r: 4.5 });
      p.guide(m.Q, m.r); p.dot(m.Q, m.r, { cls: 'c-ink' }); p.xmark(m.Q, fmt(m.Q, 0)); p.ymark(m.r, fmt(m.r, 2) + '%');
      ro.set([['Real interest rate', pct(m.r), true], ['Funds lent to private investment', '$' + fmt(m.Q, 1) + 'B', true], ['Change in the interest rate', (m.r - m0.r >= 0 ? '+' : '−') + fmt(Math.abs(m.r - m0.r), 2) + ' pts'], ['Change in private investment', (m.Q - m0.Q >= 0 ? '+' : '−') + '$' + fmt(Math.abs(m.Q - m0.Q), 1) + 'B']]);
      st.set(s.def > 0 ? 'warn' : '', s.def > 0 ? `Borrowing $${s.def}B shifts supply LEFT (Hubbard's convention): the rate rises and private investment falls by $${fmt(m0.Q - M.lf({ def: s.def }).Q, 1)}B — <b>crowding out</b>, smaller than the deficit because the higher rate also draws out more saving.` :
        s.def < 0 ? 'A surplus adds to national saving: supply shifts right, the rate falls and private investment rises.' :
          s.dD ? 'A demand shift moves the rate and the quantity in the SAME direction.' : 'Start: S and D cross at 5% and $200B.');
    }
    draw();
  };

  /* ════════════ Ch 9 · AD–AS: shocks and self-correction ════════════ */
  const EVENTS = [
    ['Bank of Canada raises rates', { dAD: -0.15 }, 'Interest rates (FIRE-G): C and I fall → AD left.'],
    ['Government purchases rise', { dAD: 0.15 }, 'Fiscal policy: G is part of AD → AD right.'],
    ['Firms turn pessimistic', { dAD: -0.15 }, 'Expectations: planned investment falls → AD left.'],
    ['Canadian dollar appreciates', { dAD: -0.1 }, 'Rate of exchange: exports fall, imports rise → NX down → AD left.'],
    ['US economy booms', { dAD: 0.12 }, 'Growth abroad: Canadian exports rise → AD right.'],
    ['Oil price spikes', { dSR: -0.25 }, 'Resource-price shock (CREPT): costs rise → SRAS left (up).'],
    ['Expected price level rises', { dSR: -0.15 }, 'Expected price level: wages and input prices rise → SRAS up/left.'],
    ['Technology improves', { dSR: 0.15, dLR: 0.15 }, 'Technology: potential GDP rises → LRAS and SRAS right.']
  ];
  const adasPlot = (host) => new GL.Plot(host, { x: [1.5, 2.5], y: [95, 135], xlabel: 'Real GDP ($ trillions)', ylabel: 'Price level', xfmt: v => fmt(v, 1), yfmt: v => fmt(v, 0), xstep: 0.1 });
  labs.adas = function (host) {
    const c = GL.labCard(host, 'AD–AS: shocks, the short run and the long run', 'Ch 9');
    const p = adasPlot(c.plotHost);
    const s = { dAD: 0, dSR: 0, dLR: 0, lr: 0, why: '' };
    const ctl = GL.ctrl(c.side, 'Pick an event');
    const grid = el('div', { class: 'gl-btnrow' }); ctl.append(grid);
    EVENTS.forEach(([label, sh, why]) => btn(grid, label, () => { Object.assign(s, { dAD: 0, dSR: 0, dLR: 0 }, sh, { lr: 0, why }); sync(); draw(); }));
    const c2 = GL.ctrl(c.side, '…or shift the curves yourself');
    const sa = GL.slider(c2, { label: 'AD shift', min: -0.3, max: 0.3, step: 0.01, value: 0, fmt: v => (v >= 0 ? '+' : '−') + fmt(Math.abs(v), 2) + 'T', oninput: v => { s.dAD = v; s.lr = 0; s.why = ''; draw(); } });
    const ss = GL.slider(c2, { label: 'SRAS shift', min: -0.3, max: 0.3, step: 0.01, value: 0, fmt: v => (v >= 0 ? '+' : '−') + fmt(Math.abs(v), 2) + 'T', oninput: v => { s.dSR = v; s.lr = 0; s.why = ''; draw(); } });
    const sL = GL.slider(c2, { label: 'LRAS shift', min: -0.2, max: 0.2, step: 0.01, value: 0, fmt: v => (v >= 0 ? '+' : '−') + fmt(Math.abs(v), 2) + 'T', oninput: v => { s.dLR = v; s.lr = 0; s.why = ''; draw(); } });
    const row = el('div', { class: 'gl-btnrow' }); c.side.append(row);
    btn(row, 'Long run: let wages adjust →', () => { GL.tween(0, 1, 900, v => { s.lr = v; draw(); }); }, 'primary');
    btn(row, 'Reset', () => { Object.assign(s, { dAD: 0, dSR: 0, dLR: 0, lr: 0, why: '' }); sync(); draw(); }, 'ghost');
    const ro = GL.readout(c.side), st = GL.status(c.side);
    function sync() { sa.set(s.dAD); ss.set(s.dSR); sL.set(s.dLR); }
    function draw() {
      const m = M.adas(s), base = M.adas();
      const dSRnow = m.dSR + (m.dSRlr - m.dSR) * s.lr;          /* SRAS sliding toward its long-run position */
      const n = M.adas(Object.assign({}, s, { dSR: dSRnow }));
      const moved = s.dAD || s.dSR || s.dLR;
      p.clear();
      if (s.dLR) vline(p, base.Yp, 'LRAS₁', 'c-lras faint thin', { dx: -14 });
      vline(p, m.YL, s.dLR ? 'LRAS₂' : 'LRAS', 'c-lras', { dx: s.dLR ? 14 : 0 });
      if (moved) { p.fn(base.AD, { cls: 'c-ad faint thin' }); p.fn(base.SR, { cls: 'c-sras faint thin' }); p.dot(2, 115, { cls: 'c-old', r: 4.5 }); p.text(2, 115, 'A', { cls: 'gl-note small', dx: 8, dy: -8 }); }
      p.fn(m.AD, { cls: 'c-ad', label: s.dAD ? 'AD₂' : 'AD' });
      p.fn(m.SR, { cls: 'c-sras' + (s.lr ? ' faint thin' : ''), label: s.dSR ? 'SRAS₂' : 'SRAS', labelX: 2.34 });
      if (s.lr) p.fn(n.SR, { cls: 'c-sras dash', label: 'SRAS (adjusting)', labelX: 2.2, lab: { dy: 16 } });
      const E = s.lr ? n : m;
      p.guide(E.Y, E.P); p.dot(E.Y, E.P, { cls: 'c-ink' }); p.text(E.Y, E.P, s.lr >= 1 ? 'C' : moved ? 'B' : 'A', { cls: 'gl-note', dx: 9, dy: -9 });
      p.xmark(E.Y, fmt(E.Y, 3)); p.ymark(E.P, fmt(E.P, 1));
      const gapB = (E.Y - m.YL) * 1000;
      ro.set([['Real GDP', T(E.Y), true], ['Price level', fmt(E.P, 2), true], ['Potential GDP (LRAS)', T(m.YL)],
        ['Output gap', (gapB >= 0 ? '+' : '−') + '$' + fmt(Math.abs(gapB), 0) + 'B'],
        ['Unemployment vs natural rate', Math.abs(gapB) < 0.5 ? 'at the natural rate' : gapB < 0 ? 'above it (cyclical unemployment)' : 'below it'],
        ['Long-run price level (after wages adjust)', fmt(m.PL, 2)]]);
      const dY = m.Y - base.Y, dP = m.P - base.P;
      let msg = s.why ? `<b>${s.why}</b> ` : '';
      if (!moved) msg = 'Long-run equilibrium: AD and SRAS cross on LRAS ($2.0T, 115). Pick an event.';
      else if (s.lr >= 1) msg += Math.abs(m.PL - 115) < 1e-6 ? 'Back at potential GDP.' : `Long run: wages and input prices ${m.dSRlr > m.dSR ? 'fell, SRAS shifted right' : 'rose, SRAS shifted left'} until real GDP returned to potential. Only the price level keeps the change (${fmt(m.PL, 1)}).`;
      else msg += `Short run: real GDP ${dY > 1e-9 ? 'up' : dY < -1e-9 ? 'down' : 'unchanged'}, price level ${dP > 1e-9 ? 'up' : dP < -1e-9 ? 'down' : 'unchanged'}. ${Math.sign(dY) && Math.sign(dP) ? (Math.sign(dY) === Math.sign(dP) ? 'Same direction → a demand-side story.' : 'Opposite directions → a supply-side story.') : ''}`;
      st.set(moved ? (s.lr >= 1 ? 'ok' : 'warn') : '', msg);
    }
    draw();
  };

  /* ════════════ Ch 9 · dynamic AD–AS ════════════ */
  labs.dyn = function (host) {
    const c = GL.labCard(host, 'Dynamic AD–AS: growth, expected inflation and the usual cause of inflation', 'Ch 9 · Ch 11 · Ch 12');
    const p = new GL.Plot(c.plotHost, { x: [2.85, 3.35], y: [150, 186], xlabel: 'Real GDP ($ trillions)', ylabel: 'Price level (CPI)', xfmt: v => fmt(v, 2), yfmt: v => fmt(v, 0), xstep: 0.05 });
    const D0 = { g: 0.1, s: 0.55 / 3, pe: 5 / 165 };
    const s = Object.assign({}, D0);
    const ctl = GL.ctrl(c.side, 'Year 2');
    const a = GL.slider(ctl, { label: 'Growth in potential GDP (LRAS shift)', min: 0, max: 0.2, step: 0.01, value: s.g, fmt: v => '+$' + fmt(v * 1000, 0) + 'B', oninput: v => { s.g = v; draw(); } });
    const b = GL.slider(ctl, { label: 'AD shift (spending growth)', min: 0, max: 0.35, step: 0.005, value: s.s, fmt: v => '+$' + fmt(v * 1000, 0) + 'B', oninput: v => { s.s = v; draw(); } });
    const e = GL.slider(ctl, { label: 'Expected inflation', min: 0, max: 0.08, step: 0.001, value: s.pe, fmt: v => pct(v * 100, 1), oninput: v => { s.pe = v; draw(); } });
    const row = el('div', { class: 'gl-btnrow' }); c.side.append(row);
    const set = o => { Object.assign(s, o); a.set(s.g); b.set(s.s); e.set(s.pe); draw(); };
    btn(row, 'Textbook Fig 9.8', () => set(D0));
    btn(row, 'US trade shock', () => set(Object.assign({}, D0, { s: D0.s - 0.1 })));
    btn(row, 'Growth, no inflation', () => set({ g: 0.1, s: 0.1, pe: 0 }));
    const ro = GL.readout(c.side), st = GL.status(c.side);
    function draw() {
      const m = M.dyn(s);
      p.clear();
      vline(p, 3.0, 'LRAS₁', 'c-lras faint thin', { dx: -14 }); vline(p, m.Yp2, 'LRAS₂', 'c-lras', { dx: 14 });
      p.fn(m.AD1, { cls: 'c-ad faint thin', label: 'AD₁' }); p.fn(m.SR1, { cls: 'c-sras faint thin', label: 'SRAS₁', to: 3.12 });
      p.fn(m.AD2, { cls: 'c-ad', label: 'AD₂' }); p.fn(m.SR2, { cls: 'c-sras', label: 'SRAS₂', to: 3.3 });
      p.dot(3.0, 165, { cls: 'c-old', r: 4.5 }); p.text(3.0, 165, 'A', { cls: 'gl-note small', dx: -14, dy: -6 });
      p.guide(m.Y, m.P); p.dot(m.Y, m.P, { cls: 'c-ink' }); p.text(m.Y, m.P, 'B', { cls: 'gl-note', dx: 9, dy: -9 });
      p.xmark(m.Y, fmt(m.Y, 3)); p.ymark(m.P, fmt(m.P, 1));
      const gapB = m.gap * 1000;
      ro.set([['Real GDP, year 2', T(m.Y), true], ['Potential GDP, year 2', T(m.Yp2)], ['Output gap', (gapB >= -0.05 ? '+' : '−') + '$' + fmt(Math.abs(gapB), 0) + 'B'],
        ['Price level, year 2', fmt(m.P, 2)], ['Inflation', pct(m.infl, 2), true], ['Expected inflation', pct(s.pe * 100, 2)], ['SRAS moved right by', '$' + fmt(m.srShift * 1000, 0) + 'B']]);
      st.set(Math.abs(gapB) < 1 ? 'ok' : 'warn', Math.abs(gapB) < 1 ? `Real GDP grew with potential. Inflation ${pct(m.infl, 1)} matches what people expected.` :
        gapB < 0 ? `AD grew too little: real GDP is $${fmt(-gapB, 0)}B below potential (unemployment rises) and inflation (${pct(m.infl, 1)}) is below the ${pct(s.pe * 100, 1)} expected. Expansionary policy would shift AD₂ right.` :
          `AD grew too much: real GDP is $${fmt(gapB, 0)}B above potential and inflation (${pct(m.infl, 1)}) beats the ${pct(s.pe * 100, 1)} expected. Contractionary policy would hold AD₂ back.`);
    }
    draw();
  };

  /* ════════════ Ch 10 · deposit expansion + the quantity theory ════════════ */
  labs.money = function (host) {
    const c = GL.labCard(host, 'How banks create money', 'Ch 10');
    const s = { dep: 2000, rd: 0.2 };
    const p1 = new GL.Plot(c.plotHost, { x: [-0.6, 11.6], y: [0, 2200], h: 250, xlabel: 'Bank (round)', ylabel: 'New deposits ($)', xstep: 1, xfmt: v => fmt(v + 1, 0), yfmt: v => fmt(v, 0) });
    const p2 = new GL.Plot(c.plotHost, { x: [0.5, 12.5], y: [0, 11000], h: 250, xlabel: 'Number of banks', ylabel: 'Total deposits ($)', xstep: 1, xfmt: v => fmt(v, 0), yfmt: v => fmt(v, 0) });
    const ctl = GL.ctrl(c.side, 'Deposit');
    GL.slider(ctl, { label: 'Cash deposited', min: 500, max: 10000, step: 500, value: s.dep, fmt: v => '$' + fmt(v, 0), oninput: v => { s.dep = v; draw(); } });
    GL.slider(ctl, { label: 'Desired reserve ratio r<sub>d</sub>', min: 0.05, max: 0.5, step: 0.05, value: s.rd, fmt: v => pct(v * 100, 0), oninput: v => { s.rd = v; draw(); } });
    const ro = GL.readout(c.side), st = GL.status(c.side);
    function draw() {
      const m = M.money(s.dep, s.rd);
      p1.setRange([-0.6, 11.6], [0, s.dep * 1.1]); p1.clear();
      m.rounds.forEach((v, i) => p1.rect(i - 0.35, 0, i + 0.35, v, { cls: i ? 'f-cs' : 'f-profit' }));
      p2.setRange([0.5, 12.5], [0, m.total * 1.1]); p2.clear();
      p2.fn(() => m.total, { cls: 'c-lras dash thin', label: 'limit ' + '$' + fmt(m.total, 0) });
      p2.line(m.cum.map((v, i) => [i + 1, v]), { cls: 'c-ae' }); m.cum.forEach((v, i) => p2.dot(i + 1, v, { cls: 'c-ae', r: 3.5 }));
      ro.set([['Deposit multiplier 1 ÷ r<sub>d</sub>', fmt(m.mult, 2)], ['Total deposits (deposit ÷ r<sub>d</sub>)', '$' + fmt(m.total, 0), true], ['Change in the money supply (total − cash)', '$' + fmt(m.dM, 0), true],
        ['After 5 banks', '$' + fmt(m.cum[4], 2)], ['Bank 1 lends', '$' + fmt(s.dep * (1 - s.rd), 0)]]);
      st.set('', `<b>Divide, then subtract:</b> $${fmt(s.dep, 0)} ÷ ${fmt(s.rd, 2)} = $${fmt(m.total, 0)} of deposits; minus the $${fmt(s.dep, 0)} of cash that left circulation = <b>$${fmt(m.dM, 0)}</b> of new money.`);
    }
    draw();
    const q = GL.labCard(host, 'The quantity theory: %ΔM + %ΔV = %ΔP + %ΔY', 'Ch 10');
    q.grid.classList.add('gl-grid1');
    const v = { gM: 7, gV: 0, gY: 2 };
    const qc = GL.ctrl(q.plotHost, 'Growth rates (% per year)');
    const qro = GL.readout(q.side);
    const qd = () => { const pi = M.qtm(v.gM, v.gV, v.gY); qro.set([['Inflation = %ΔM + %ΔV − %ΔY', pct(pi, 1), true], ['If velocity were constant', pct(M.qtm(v.gM, 0, v.gY), 1)], ['Verdict', pi > 0.05 ? 'inflation' : pi < -0.05 ? 'deflation' : 'stable prices']]); };
    [['gM', 'Money supply growth', -5, 60], ['gV', 'Velocity growth', -10, 20], ['gY', 'Real GDP growth', -5, 8]].forEach(([k, label, min, max]) => GL.slider(qc, { label, min, max, step: 0.5, value: v[k], fmt: x => pct(x, 1), oninput: x => { v[k] = x; qd(); } }));
    qd();
  };

  /* ════════════ Ch 11 · the overnight market and the operating band ════════════ */
  labs.band = function (host) {
    const c = GL.labCard(host, 'The overnight market: band, target and open-market operations', 'Ch 11');
    const p = new GL.Plot(c.plotHost, { x: [0, 160], y: [2, 2.8], xlabel: 'Reserves (settlement balances)', ylabel: 'Overnight rate (%)', xticks: false, yfmt: v => fmt(v, 2) });
    const s = { pol: 2.25, sys: 'floor', reg: 'ample', dem: 0, R: null };
    const b0 = M.band(s.pol, s.sys); s.R = M.resSupplyFor(s.pol, b0, M.REGIME[s.reg]);
    const ctl = GL.ctrl(c.side, 'System');
    GL.seg(ctl, [['floor', 'Floor (since 2025)'], ['sym', 'Symmetric (pre-2020)']], s.sys, v => { s.sys = v; s.reg = v === 'sym' ? 'scarce' : 'ample'; regSeg.set(s.reg); retarget(); });
    const regSeg = GL.seg(ctl, [['ample', 'Ample reserves'], ['scarce', 'Scarce reserves']], s.reg, v => { s.reg = v; retarget(); });
    const c2 = GL.ctrl(c.side, 'Bank of Canada');
    const pr = GL.slider(c2, { label: 'Policy rate (announced)', min: 0.5, max: 5, step: 0.25, value: s.pol, fmt: v => pct(v, 2), oninput: v => { s.pol = v; draw(); } });
    GL.slider(c2, { label: 'Shift in banks’ demand for reserves', min: -30, max: 30, step: 1, value: 0, fmt: v => (v >= 0 ? '+' : '−') + fmt(Math.abs(v), 0), oninput: v => { s.dem = v; draw(); } });
    const row = el('div', { class: 'gl-btnrow' }); c2.append(row);
    btn(row, 'Buy T-bills', () => { s.R = clamp(s.R + 6, 1, 159); draw(); });
    btn(row, 'Sell T-bills', () => { s.R = clamp(s.R - 6, 1, 159); draw(); });
    btn(row, 'Hit the target', () => retarget(true), 'primary');
    btn(row, 'Oct 28: 2.25% → 2.50%', () => { s.sys = 'floor'; s.reg = 'ample'; regSeg.set('ample'); s.dem = 0; s.pol = 2.25; retarget(); s.pol = 2.5; pr.set(2.5); draw(); });
    const ro = GL.readout(c.side), st = GL.status(c.side);
    function retarget(anim) {
      const b = M.band(s.pol, s.sys), R1 = M.resSupplyFor(s.pol, b, M.REGIME[s.reg], s.dem);
      if (anim) GL.tween(s.R, R1, 600, v => { s.R = v; draw(); }); else { s.R = R1; draw(); }
    }
    function draw() {
      const b = M.band(s.pol, s.sys), reg = M.REGIME[s.reg];
      p.setRange([0, 160], [b.F - 0.2, b.B + 0.2]); p.clear();
      p.rect(0, b.F, 160, b.B, { cls: 'gl-band' });
      p.fn(() => b.B, { cls: 'c-sras thin', label: 'Bank Rate ' + pct(b.B), lab: { dx: -150, dy: -6 } });
      p.fn(() => b.P, { cls: 'c-ink dotted', label: 'Target ' + pct(b.P), lab: { dx: -150, dy: -6 } });
      p.fn(() => b.F, { cls: 'c-lfs thin', label: 'Deposit Rate ' + pct(b.F), lab: { dx: -150, dy: 16 } });
      p.fn(R => M.resDemand(R, b, reg, s.dem), { cls: 'c-ad', label: 'Demand', labelX: 6, lab: { dx: 6, dy: -8 } });
      const r = M.resDemand(s.R, b, reg, s.dem);
      vline(p, s.R, 'Supply', 'c-pol');
      p.dot(s.R, r, { cls: 'c-ink' }); p.ymark(r, fmt(r, 3));
      const off = (r - b.P) * 100;
      ro.set([['Bank Rate (ceiling)', pct(b.B)], ['Policy rate (target)', pct(b.P)], ['Deposit Rate / IORB (floor)', pct(b.F)], ['Overnight rate', pct(r, 3), true], ['Off target by', (off >= 0 ? '+' : '−') + fmt(Math.abs(off), 1) + ' bps']]);
      st.set(Math.abs(off) < 0.5 ? 'ok' : 'warn', Math.abs(off) < 0.5 ? 'On target.' : off > 0 ? 'Above target → the Bank <b>buys</b> T-bills: reserves rise, supply shifts right, the rate falls.' : 'Below target → the Bank <b>sells</b> T-bills: reserves fall, supply shifts left, the rate rises.');
    }
    draw();
  };

  /* ════════════ Ch 11 · monetary policy against demand and supply shocks ════════════ */
  labs.mpol = function (host) {
    const c = GL.labCard(host, 'Monetary policy vs shocks: price-level target 115, potential $2.0T', 'Ch 11');
    const p = adasPlot(c.plotHost);
    const SH = { none: {}, dneg: { dAD: -0.2 }, dpos: { dAD: 0.2 }, sneg: { dSR: -8 / 25 }, spos: { dSR: 8 / 25 } };
    const s = { shock: 'dneg', aim: 'none' };
    const ctl = GL.ctrl(c.side, 'Shock');
    GL.seg(ctl, [['dneg', 'Demand ↓'], ['dpos', 'Demand ↑'], ['sneg', 'Oil shock (SRAS ↓)'], ['spos', 'SRAS ↑']], s.shock, v => { s.shock = v; draw(); });
    const c2 = GL.ctrl(c.side, 'Bank of Canada response');
    GL.seg(c2, [['none', 'Do nothing / look through'], ['price', 'Hit P = 115'], ['output', 'Hit potential GDP']], s.aim, v => { s.aim = v; draw(); });
    const ro = GL.readout(c.side), st = GL.status(c.side);
    function draw() {
      const m = M.adas(SH[s.shock]);
      const pol = s.aim === 'none' ? 0 : M.policyAD(m, s.aim);
      const f = M.adas(Object.assign({}, SH[s.shock], { dAD: (m.dAD || 0) + pol }));
      p.clear();
      vline(p, 2.0, 'LRAS');
      p.fn(M.adas().AD, { cls: 'c-ad faint thin' }); p.fn(M.adas().SR, { cls: 'c-sras faint thin' });
      p.fn(m.AD, { cls: 'c-ad', label: m.dAD ? 'AD₂' : 'AD' }); p.fn(m.SR, { cls: 'c-sras', label: m.dSR ? 'SRAS₂' : 'SRAS', labelX: 2.3 });
      if (pol) p.fn(f.AD, { cls: 'c-pol dash', label: 'AD after policy' });
      p.fn(() => 115, { cls: 'c-old thin dotted', label: 'target 115', labelX: 1.52, lab: { dx: 4, dy: -6 } });
      p.dot(m.Y, m.P, { cls: pol ? 'c-old' : 'c-ink', r: pol ? 4.5 : 5.5 }); p.text(m.Y, m.P, 'B', { cls: 'gl-note small', dx: 8, dy: -8 });
      if (pol) { p.guide(f.Y, f.P); p.dot(f.Y, f.P, { cls: 'c-ink' }); p.text(f.Y, f.P, 'C', { cls: 'gl-note', dx: 9, dy: -9 }); }
      const E = pol ? f : m;
      p.xmark(E.Y, fmt(E.Y, 3)); p.ymark(E.P, fmt(E.P, 1));
      ro.set([['Real GDP', T(E.Y), true], ['Price level', fmt(E.P, 2), true], ['Miss on the price target', (E.P - 115 >= 0 ? '+' : '−') + fmt(Math.abs(E.P - 115), 2)], ['Output gap', (E.Y - 2 >= 0 ? '+' : '−') + '$' + fmt(Math.abs(E.Y - 2) * 1000, 0) + 'B'], ['Policy', pol ? (pol > 0 ? 'expansionary (rates cut, AD right)' : 'contractionary (rates up, AD left)') : 'none']]);
      const supply = s.shock[0] === 's';
      st.set(supply && s.aim !== 'none' ? 'warn' : s.aim === 'none' ? '' : 'ok', !supply ? (s.aim === 'none' ? 'A demand shock moves output and prices the same way.' : 'One move fixes both: back to $2.0T AND 115. Demand shocks create no conflict.')
        : s.aim === 'none' ? 'A supply shock splits output and prices: looking through it leaves P off target until SRAS moves back.' : s.aim === 'price' ? `Hitting 115 means ${s.shock === 'sneg' ? 'a deeper recession' : 'pushing output above potential'} (real GDP ${T(f.Y)}).` : `Holding output at potential pushes the price level to ${fmt(f.P, 1)}. Supply shocks force a choice: pick your pain.`);
    }
    draw();
  };

  /* ════════════ Ch 12 · the multiplier with taxes, imports and crowding out ════════════ */
  labs.fiscal = function (host) {
    const c = GL.labCard(host, 'Fiscal multipliers: rounds, leaks and crowding out', 'Ch 12');
    const p = new GL.Plot(c.plotHost, { x: [-0.6, 11.6], y: [0, 60], xlabel: 'Round', ylabel: '$ billions', xstep: 1, xfmt: v => fmt(v, 0), yfmt: v => fmt(v, 0) });
    const s = { mpc: 0.8, t: 0, mpi: 0, dG: 10, dT: 0, cr: 0 };
    const ctl = GL.ctrl(c.side, 'Leaks');
    [['mpc', 'MPC', 0.5, 0.95, 0.05], ['t', 'Income-tax rate t', 0, 0.4, 0.05], ['mpi', 'Marginal propensity to import', 0, 0.3, 0.05]]
      .forEach(([k, label, min, max, step]) => GL.slider(ctl, { label, min, max, step, value: s[k], fmt: v => fmt(v, 2), oninput: v => { s[k] = v; draw(); } }));
    const c2 = GL.ctrl(c.side, 'Policy');
    [['dG', 'Change in G', -40, 40, 1], ['dT', 'Change in lump-sum taxes', -40, 40, 1], ['cr', 'Crowding out (% of the AD shift lost)', 0, 100, 5]]
      .forEach(([k, label, min, max, step]) => GL.slider(c2, { label, min, max, step, value: s[k], fmt: v => k === 'cr' ? fmt(v, 0) + '%' : (v < 0 ? '−$' : '$') + fmt(Math.abs(v), 0) + 'B', oninput: v => { s[k] = v; draw(); } }));
    const ro = GL.readout(c.side), st = GL.status(c.side);
    function draw() {
      const k = M.mult(s.mpc, s.t, s.mpi);
      const first = s.dG - s.mpc * s.dT;                 /* round-0 spending change: G directly, taxes through −MPC·ΔT */
      const rounds = Array.from({ length: 12 }, (_, i) => first * Math.pow(k.leak, i));
      const dY = k.kG * s.dG + k.kT * s.dT, net = dY * (1 - s.cr / 100);
      const cum = rounds.reduce((a, x, i) => (a.push((a[i - 1] || 0) + x), a), []);
      const lo = Math.min(0, ...cum, net) * 1.15, hi = Math.max(0, ...cum, net) * 1.15 || 10;
      p.setRange([-0.6, 11.6], [lo || 0, hi]); p.clear();
      rounds.forEach((v, i) => p.rect(i - 0.35, 0, i + 0.35, v, { cls: i ? 'f-cs' : 'f-profit' }));
      p.line(cum.map((v, i) => [i, v]), { cls: 'c-ae' }); cum.forEach((v, i) => p.dot(i, v, { cls: 'c-ae', r: 3.5 }));
      p.fn(() => dY, { cls: 'c-lras dash thin', label: 'total ' + (dY < 0 ? '−$' : '$') + fmt(Math.abs(dY), 1) + 'B', labelX: 7 });
      if (s.cr) p.fn(() => net, { cls: 'c-sras dash thin', label: 'after crowding out', labelX: 7, lab: { dy: 16 } });
      ro.set([['Spending kept each round MPC(1 − t) − MPI', fmt(k.leak, 3)], ['Government purchases multiplier', fmt(k.kG, 2), true], ['Tax multiplier', fmt(k.kT, 2), true], ['Balanced-budget multiplier', fmt(k.kBB, 2)],
        ['ΔY (constant prices)', (dY < 0 ? '−$' : '$') + fmt(Math.abs(dY), 2) + 'B', true], ['ΔY after crowding out', (net < 0 ? '−$' : '$') + fmt(Math.abs(net), 2) + 'B']]);
      st.set('', `Bars: each round's new spending (round 0 = ΔG − MPC × ΔT). Line: running total. Every leak — saving, taxes, imports — shrinks what is passed on, so the multiplier is 1 ÷ (1 − ${fmt(k.leak, 3)}) = ${fmt(k.kG, 2)}.`);
    }
    draw();
  };

  /* ════════════ Ch 13 · Phillips curves ════════════ */
  labs.pc = function (host) {
    const c = GL.labCard(host, 'Short-run and long-run Phillips curves', 'Ch 13');
    const p = new GL.Plot(c.plotHost, { x: [0, 10], y: [-2, 14], xlabel: 'Unemployment rate (%)', ylabel: 'Inflation rate (%)', xstep: 1, ystep: 2, xfmt: v => fmt(v, 0), yfmt: v => fmt(v, 0) });
    const s = { pe: 1.5, u: 3.5, hist: [] };
    const ctl = GL.ctrl(c.side, 'Expectations and the economy');
    const a = GL.slider(ctl, { label: 'Expected inflation π<sup>e</sup>', min: 0, max: 10, step: 0.5, value: s.pe, fmt: v => pct(v, 1), oninput: v => { s.pe = v; draw(); } });
    const b = GL.slider(ctl, { label: 'Unemployment rate', min: 2, max: 8, step: 0.1, value: s.u, fmt: v => pct(v, 1), oninput: v => { s.u = v; draw(); } });
    const row = el('div', { class: 'gl-btnrow' }); c.side.append(row);
    btn(row, 'Expectations catch up →', () => { const pi = M.pc(s.u, s.pe); s.hist.push(s.pe); const p0 = s.pe; GL.tween(p0, pi, 700, v => { s.pe = v; a.set(v); draw(); }, () => { s.pe = Math.round(pi * 2) / 2; a.set(s.pe); draw(); }); }, 'primary');
    btn(row, 'Back to the natural rate', () => { s.u = 5; b.set(5); draw(); });
    btn(row, 'Reset (late 1960s)', () => { Object.assign(s, { pe: 1.5, u: 3.5, hist: [] }); a.set(1.5); b.set(3.5); draw(); }, 'ghost');
    const ro = GL.readout(c.side), st = GL.status(c.side);
    function draw() {
      const pi = M.pc(s.u, s.pe);
      p.clear();
      vline(p, 5, 'LRPC');
      s.hist.slice(-3).forEach(h => p.fn(u => M.pc(u, h), { cls: 'c-pc faint thin' }));
      p.fn(u => M.pc(u, s.pe), { cls: 'c-pc', label: 'SRPC (πᵉ = ' + fmt(s.pe, 1) + '%)', from: 0.5, to: 9.5 });
      p.dot(5, s.pe, { cls: 'c-old', r: 4 });
      p.guide(s.u, pi); p.dot(s.u, pi, { cls: 'c-ink' }); p.xmark(s.u, fmt(s.u, 1)); p.ymark(pi, fmt(pi, 1));
      ro.set([['Inflation (on this SRPC)', pct(pi, 1), true], ['Expected inflation', pct(s.pe, 1)], ['Natural rate', '5%'], ['Surprise (π − πᵉ)', (pi - s.pe >= 0 ? '+' : '−') + fmt(Math.abs(pi - s.pe), 1) + ' pts']]);
      st.set(Math.abs(s.u - 5) < 0.05 ? 'ok' : 'warn', Math.abs(s.u - 5) < 0.05 ? 'At the natural rate, inflation equals expected inflation — stable. Each SRPC crosses the LRPC at its expected rate.'
        : s.u < 5 ? 'Below the natural rate inflation beats expectations. Press “Expectations catch up”: the SRPC shifts UP and the trade-off gets worse.' : 'Above the natural rate inflation falls short of expectations; as expectations fall, the SRPC shifts down.');
    }
    draw();
  };
})();
