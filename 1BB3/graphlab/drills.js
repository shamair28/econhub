/* 1BB3 Graph Lab — randomized drills. Every answer is computed (models.js or plain arithmetic on the generated numbers). */
(function () {
  'use strict';
  const GL = window.GL, M = GL.M;
  const { fmt, pick, rint, shuffle } = GL;
  const add = GL.addGen;
  /* multiple choice from a correct answer and distractors; options shuffled, answer = index */
  const mc = (prompt, right, wrong, explain, extra = {}) => {
    const opts = shuffle([right, ...wrong.filter(w => w !== right)].slice(0, 5));
    return Object.assign({ kind: 'mc', prompt, options: opts, answer: opts.indexOf(right), explain }, extra);
  };
  const num = (prompt, fields, explain, work) => ({ kind: 'num', prompt, fields, explain, work });
  const DIR4 = ['Y ↑, P ↑', 'Y ↓, P ↓', 'Y ↓, P ↑', 'Y ↑, P ↓'];

  /* ───────── Ch 6 · loanable funds ───────── */
  const LF_EV = [
    ['The federal government runs a larger deficit', 'S left', 'r ↑, Q ↓', 'Government borrowing lowers national saving: supply shifts left (Hubbard), so the rate rises and the quantity of funds (private investment) falls.'],
    ['Ottawa introduces an investment tax credit', 'D right', 'r ↑, Q ↑', 'Firms want to borrow more at every rate: demand shifts right, so the rate and the quantity both rise.'],
    ['Households decide to save more of their income', 'S right', 'r ↓, Q ↑', 'More saving shifts supply right: the rate falls and the quantity rises.'],
    ['Firms become pessimistic about future profits', 'D left', 'r ↓, Q ↓', 'Less investment demand shifts demand left: the rate and the quantity both fall.'],
    ['The government moves from a deficit to a surplus', 'S right', 'r ↓, Q ↑', 'A surplus adds to national saving: supply shifts right, the rate falls and private investment rises.']
  ];
  add({ id: 'lf_dir', unit: 'c6', skill: 'lf-dir', label: 'Loanable funds: shift → r and Q', make() {
    const e = pick(LF_EV);
    return mc(`<b>${e[0]}.</b> What happens to the real interest rate (r) and the equilibrium quantity of loanable funds (Q)?`, e[2], ['r ↑, Q ↑', 'r ↑, Q ↓', 'r ↓, Q ↑', 'r ↓, Q ↓'], `${e[1]}. ${e[3]}`);
  } });
  add({ id: 'lf_num', unit: 'c6', skill: 'lf-num', label: 'Loanable funds: solve and shift', make() {
    const Q = rint(15, 30) * 10, r = rint(3, 7), s1 = pick([0.01, 0.02]), d1 = pick([0.01, 0.02, 0.03]);
    const s0 = +(r - s1 * Q).toFixed(2), d0 = +(r + d1 * Q).toFixed(2), def = rint(2, 6) * 10;
    const m = M.lf({ s0, s1, d0, d1, def });
    return num(`Supply of loanable funds: r = ${s0} + ${s1}Q. Demand: r = ${d0} − ${d1}Q (Q in $ billions, r in %). (a) Find equilibrium Q and r. (b) The government now borrows $${def}B more, shifting supply left: r = ${s0} + ${s1}(Q + ${def}). Find the new r and Q.`,
      [{ label: '(a) Q ($B)', answer: Q, tol: 0.5 }, { label: '(a) r (%)', answer: r, tol: 0.01 }, { label: '(b) r (%)', answer: m.r, tol: 0.01 }, { label: '(b) Q ($B)', answer: m.Q, tol: 0.5 }],
      'Set supply equal to demand. Borrowing raises the rate and crowds out private investment.',
      `(a) ${s0} + ${s1}Q = ${d0} − ${d1}Q → Q = ${fmt(d0 - s0, 2)} ÷ ${fmt(s1 + d1, 2)} = ${fmt(Q, 2)}; r = ${fmt(r, 2)}%\n(b) ${s0} + ${s1}(Q + ${def}) = ${d0} − ${d1}Q → Q = ${fmt(m.Q, 2)}; r = ${fmt(m.r, 3)}%`);
  } });

  /* ───────── Ch 8 · aggregate expenditure ───────── */
  const KS = [[0.5, 2], [0.6, 2.5], [0.75, 4], [0.8, 5], [0.9, 10]];
  add({ id: 'ae_eq', unit: 'c8', skill: 'ae-eq', label: 'Equilibrium GDP and the multiplier', make() {
    const [mpc, k] = pick(KS), a = rint(5, 30) * 10, I = rint(10, 40) * 10, G = rint(20, 50) * 10, NX = rint(-10, 5) * 10;
    const m = M.ae({ a, mpc, I, G, NX });
    return num(`C = ${a} + ${mpc}Y, I = ${I}, G = ${G}, NX = ${NX} ($ billions). Find (a) the multiplier and (b) equilibrium real GDP.`,
      [{ label: '(a) multiplier', answer: k, tol: 0.01 }, { label: '(b) Y ($B)', answer: m.Y, tol: 0.5 }],
      'Autonomous spending × multiplier. Keep the sign of NX.', `Autonomous = ${a} + ${I} + ${G} + (${NX}) = ${m.A}\nMultiplier = 1 ÷ (1 − ${mpc}) = ${fmt(k, 2)}\nY = ${m.A} × ${fmt(k, 2)} = ${fmt(m.Y, 2)}`);
  } });
  add({ id: 'ae_gap', unit: 'c8', skill: 'ae-gap', label: 'Closing a gap with G', make() {
    const [mpc, k] = pick(KS), gap = pick([20, 40, 50, 60, 80, 100, 120]) * (Math.random() < 0.75 ? 1 : -1);
    return num(`The MPC is ${mpc}. Equilibrium real GDP is $${Math.abs(gap)}B ${gap > 0 ? 'below' : 'above'} potential. By how much must government purchases change to close the gap? (Use − for a cut.)`,
      [{ label: 'ΔG ($B)', answer: gap / k, tol: 0.05 }], `ΔG = gap ÷ multiplier = ${gap} ÷ ${fmt(k, 2)}.`, `multiplier = 1 ÷ (1 − ${mpc}) = ${fmt(k, 2)}\nΔG = ${gap} ÷ ${fmt(k, 2)} = ${fmt(gap / k, 2)}`);
  } });
  add({ id: 'ae_inv', unit: 'c8', skill: 'ae-inv', label: 'The inventory signal', make() {
    const Y = rint(80, 120) * 10, AE = Y + pick([-1, 1]) * rint(2, 8) * 10;
    const up = Y > AE;
    return mc(`Real GDP is $${Y}B and planned aggregate expenditure is $${AE}B. What happens next?`, up ? `Inventories rise by $${Y - AE}B; firms cut output` : `Inventories fall by $${AE - Y}B; firms raise output`,
      [`Inventories rise by $${Math.abs(Y - AE)}B; firms cut output`, `Inventories fall by $${Math.abs(Y - AE)}B; firms raise output`, `Inventories rise by $${Math.abs(Y - AE)}B; firms raise output`, 'Nothing: the economy is in equilibrium'],
      up ? 'Output > planned spending: unsold goods pile up (unplanned inventory investment), so firms cut production.' : 'Planned spending > output: shelves empty, so firms raise production.');
  } });

  /* ───────── Ch 9 · AD–AS ───────── */
  const SHIFTS = [
    ['The Bank of Canada raises interest rates', 'AD shifts left'], ['The government increases purchases of goods and services', 'AD shifts right'],
    ['Personal income taxes rise', 'AD shifts left'], ['Households become optimistic about future income', 'AD shifts right'],
    ['The Canadian dollar appreciates', 'AD shifts left'], ['Canada grows faster than its trading partners', 'AD shifts left'],
    ['The US economy grows rapidly', 'AD shifts right'], ['The world price of oil rises unexpectedly', 'SRAS shifts left'],
    ['Workers and firms expect a higher price level next year', 'SRAS shifts left'], ['Workers catch up after underestimating past inflation', 'SRAS shifts left'],
    ['A technological advance raises productivity', 'LRAS and SRAS shift right'], ['The labour force grows through immigration', 'LRAS and SRAS shift right'],
    ['The price level rises', 'Movement along AD and SRAS (no shift)'], ['The capital stock increases', 'LRAS and SRAS shift right']
  ];
  add({ id: 'as_shift', unit: 'c9', skill: 'adas-shift', label: 'Which curve shifts? (FIRE-G / CREPT)', make() {
    const e = pick(SHIFTS);
    return mc(`<b>${e[0]}.</b> In the AD–AS model, what happens?`, e[1], shuffle(['AD shifts left', 'AD shifts right', 'SRAS shifts left', 'SRAS shifts right', 'LRAS and SRAS shift right', 'Movement along AD and SRAS (no shift)']).slice(0, 5),
      'FIRE-G moves AD (Fiscal, Interest rates, Rate of exchange, Expectations, Growth at home vs abroad). CREPT moves SRAS; only Capital/labour and Technology move LRAS too. A change in the price level itself is a movement along the curves.');
  } });
  const OUT = [['A fall in AD', 'Y ↓, P ↓'], ['A rise in AD', 'Y ↑, P ↑'], ['An adverse supply shock (SRAS left)', 'Y ↓, P ↑'], ['A favourable supply shock (SRAS right)', 'Y ↑, P ↓']];
  add({ id: 'as_out', unit: 'c9', skill: 'adas-out', label: 'Short-run effect on Y and P', make() {
    const e = pick(OUT);
    return mc(`Starting in long-run equilibrium: <b>${e[0]}</b>. Short-run effect on real GDP (Y) and the price level (P)?`, e[1], DIR4, 'Demand moves them together; supply splits them up.');
  } });
  add({ id: 'as_type', unit: 'c9', skill: 'adas-type', label: 'Name the shock from the data', make() {
    const e = pick([['fell', 'rose', 'Adverse supply shock (SRAS left)'], ['fell', 'fell', 'Fall in aggregate demand'], ['rose', 'rose', 'Rise in aggregate demand'], ['rose', 'fell', 'Favourable supply shock (SRAS right)']]);
    return mc(`Over a year, real GDP <b>${e[0]}</b> and the price level <b>${e[1]}</b>. Which single shock fits?`, e[2], ['Adverse supply shock (SRAS left)', 'Fall in aggregate demand', 'Rise in aggregate demand', 'Favourable supply shock (SRAS right)'], 'Same direction → AD shift; opposite directions → SRAS shift (COVID-19: GDP and CPI both fell, so the demand shock dominated).');
  } });
  add({ id: 'as_lr', unit: 'c9', skill: 'adas-lr', label: 'Long-run adjustment', make() {
    const e = pick([['AD fell; the economy is below potential', 'Wages and input prices fall; SRAS shifts right; P ends LOWER than at the start'],
      ['AD rose; the economy is above potential', 'Wages and input prices rise; SRAS shifts left; P ends HIGHER than at the start']]);
    return mc(`<b>${e[0]}</b>, and no policy is used. What happens in the long run?`, e[1], ['Wages and input prices fall; SRAS shifts right; P ends LOWER than at the start', 'Wages and input prices rise; SRAS shifts left; P ends HIGHER than at the start', 'AD shifts back by itself; P returns to its original level', 'LRAS shifts to the new level of real GDP'],
      'The automatic mechanism works through SRAS: real GDP returns to potential and only the price level keeps the change.');
  } });
  add({ id: 'as_click', unit: 'c9', skill: 'adas-click', label: 'Find the new equilibrium on the graph', make() {
    const kind = pick(['ad', 'sr']), d = pick([-0.25, -0.2, -0.15, 0.15, 0.2, 0.25]);
    const sh = kind === 'ad' ? { dAD: d } : { dSR: d };
    const m = M.adas(sh), b = M.adas();
    const what = kind === 'ad' ? (d < 0 ? 'Aggregate demand falls' : 'Aggregate demand rises') : (d < 0 ? 'An oil shock shifts SRAS left' : 'Input costs fall and SRAS shifts right');
    return { kind: 'click', prompt: `${what}: the dashed curve is the new one. <b>Click the new short-run equilibrium.</b>`,
      figure(host) { const p = new GL.Plot(host, { x: [1.5, 2.5], y: [95, 135], xlabel: 'Real GDP ($ trillions)', ylabel: 'Price level', xstep: 0.1, xfmt: v => fmt(v, 1), yfmt: v => fmt(v, 0), w: 600, h: 360 });
        p.seg(2, 95, 2, 132, { cls: 'gl-curve c-lras' }); p.text(2, 132, 'LRAS', { cls: 'gl-clab c-lras', anchor: 'middle', dy: -6 });
        p.fn(b.AD, { cls: 'c-ad' + (kind === 'ad' ? ' faint thin' : ''), label: kind === 'ad' ? 'AD₁' : 'AD' }); p.fn(b.SR, { cls: 'c-sras' + (kind === 'sr' ? ' faint thin' : ''), label: kind === 'sr' ? 'SRAS₁' : 'SRAS' });
        if (kind === 'ad') p.fn(m.AD, { cls: 'c-ad dash', label: 'AD₂' }); else p.fn(m.SR, { cls: 'c-sras dash', label: 'SRAS₂' });
        return p; },
      click: { axis: 'xy', x: m.Y, y: m.P, tolX: 0.05, tolY: 2.5, hint: 'Click where the dashed curve crosses the other short-run curve.',
        show(p) { p.guide(m.Y, m.P); p.dot(m.Y, m.P, { cls: 'c-ink' }); p.xmark(m.Y, fmt(m.Y, 3)); p.ymark(m.P, fmt(m.P, 1)); } },
      explain: `The new short-run equilibrium is where ${kind === 'ad' ? 'AD₂ meets SRAS' : 'SRAS₂ meets AD'}: real GDP ${fmt(m.Y, 3)}T, price level ${fmt(m.P, 1)}. Not on LRAS — it is a short-run point.` };
  } });
  add({ id: 'as_num', unit: 'c9', skill: 'adas-num', label: 'Solve AD = SRAS, compare with potential', make() {
    const Y = rint(18, 22) / 10, P = rint(105, 125), bA = pick([20, 30, 40, 50]), bS = pick([10, 20, 25]);
    const a = +(P + bA * Y).toFixed(1), c = +(P - bS * Y).toFixed(1), Yp = +(Y + pick([-0.2, -0.1, 0.1, 0.2])).toFixed(1);
    const gap = Y < Yp ? 'recessionary (below potential)' : 'expansionary (above potential)';
    return Object.assign(num(`AD: P = ${a} − ${bA}Y. SRAS: P = ${c} + ${bS}Y (Y in $ trillions). Find short-run equilibrium real GDP and price level.`, [{ label: 'Y ($T)', answer: Y, tol: 0.005 }, { label: 'P', answer: P, tol: 0.05 }], `Potential GDP is $${Yp}T, so this is a ${gap} gap of $${fmt(Math.abs(Y - Yp) * 1000, 0)}B.`, `${a} − ${bA}Y = ${c} + ${bS}Y → ${bA + bS}Y = ${fmt(a - c, 1)} → Y = ${fmt(Y, 2)}\nP = ${a} − ${bA} × ${fmt(Y, 2)} = ${fmt(P, 1)}`));
  } });
  add({ id: 'dyn_infl', unit: 'c9', skill: 'dyn', label: 'Dynamic AD–AS', make() {
    if (Math.random() < 0.5) {
      const P1 = rint(150, 180), P2 = P1 + rint(2, 8);
      return num(`In the dynamic AD–AS model the price level moves from ${P1} to ${P2}. What is the inflation rate (%)?`, [{ label: 'inflation (%)', answer: (P2 / P1 - 1) * 100, tol: 0.02 }], 'Inflation = (P₂ − P₁) ÷ P₁ × 100.', `(${P2} − ${P1}) ÷ ${P1} × 100 = ${fmt((P2 / P1 - 1) * 100, 2)}%`);
    }
    const e = pick([['AD shifts right by MORE than LRAS', 'Inflation (P rises)'], ['AD, SRAS and LRAS all shift right by the same amount', 'Growth with a stable price level'], ['AD shifts right by LESS than expected after a shock to exports', 'Real GDP below potential and lower inflation than expected']]);
    return mc(`Dynamic AD–AS: <b>${e[0]}</b>. Result?`, e[1], ['Inflation (P rises)', 'Growth with a stable price level', 'Real GDP below potential and lower inflation than expected', 'Real GDP falls and the price level falls absolutely'], 'Inflation in the dynamic model = spending (AD) growing faster than production (LRAS).');
  } });

  /* ───────── Ch 8–9 · shift or move along? (Axis = Along) ───────── */
  const AE_EV = [
    ['Real GDP (income) rises', 'Movement along AE (no shift)', 'Real GDP is on the horizontal axis, so a change in it slides you along the AE line (induced consumption). Axis = Along.'],
    ['Real GDP (income) falls', 'Movement along AE (no shift)', 'Current income is the axis variable: you slide down along AE. Only a change in spending at EVERY income level shifts the line.'],
    ['Household wealth rises after a stock-market boom', 'AE shifts up', 'Wealth is the W in I WIPE: consumption rises at every income level, so AE shifts up.'],
    ['Households expect higher future incomes', 'AE shifts up', 'EXPECTED income (the E in I WIPE) is not on the axis, so it shifts AE up. Only current income slides you along.'],
    ['Interest rates rise', 'AE shifts down', 'Interest rates cut C (I WIPE) and planned investment (P-R-T), so AE shifts down.'],
    ['The price level rises', 'AE shifts down', 'The price level is NOT on the AE graph’s axes, so it shifts AE (down, via W-T-I: wealth, trade, interest). On the AD graph the same event is a movement along the curve.'],
    ['The price level falls', 'AE shifts up', 'P is hidden in the AE graph, so it shifts the line — up, as real wealth rises, rates fall and NX rises. On AD this is a slide down along the curve.'],
    ['Firms expect higher future profits', 'AE shifts up', 'Expected profitability is the P in P-R-T: planned investment rises at every income level, so AE shifts up.'],
    ['The Canadian dollar appreciates', 'AE shifts down', 'A stronger dollar is the E in P-E-G: exports fall and imports rise, NX falls, so AE shifts down.'],
    ['Federal government purchases rise', 'AE shifts up', 'G is autonomous spending: AE shifts up by the increase (and GDP rises by the multiplier).'],
    ['Personal income taxes rise', 'AE shifts down', 'Lower disposable income at every level of GDP cuts consumption, so AE shifts down.'],
    ['Incomes in the United States rise', 'AE shifts up', 'Foreign growth raises Canadian exports (G in P-E-G), NX rises, so AE shifts up.']
  ];
  add({ id: 'sm_ae', unit: 'c8', skill: 'sm-ae', label: 'AE: shift or move along?', make() {
    const e = pick(AE_EV);
    return mc(`<b>${e[0]}.</b> On the 45° (aggregate expenditure) diagram, what happens?`, e[1], ['AE shifts up', 'AE shifts down', 'Movement along AE (no shift)'], e[2]);
  } });
  const XG = [
    ['The price level rises', 'AE shifts down · slide up along AD · slide up along SRAS · LRAS unchanged',
      'Axis = Along: P is on the AD and SRAS axes, so you slide along both; P is hidden in the AE graph, so it shifts AE down. LRAS is vertical, so output at potential doesn’t change.'],
    ['The price level falls', 'AE shifts up · slide down along AD · slide down along SRAS · LRAS unchanged',
      'P is visible on AD and SRAS (slide), hidden in AE (shift). Visible slides, hidden shifts.'],
    ['Government purchases rise', 'AE shifts up · AD shifts right · SRAS and LRAS unchanged',
      'G is autonomous spending: AE shifts up at the old price level, which is why AD shifts right (FIRE-G). Supply curves don’t depend on G.'],
    ['The Bank of Canada raises interest rates', 'AE shifts down · AD shifts left · SRAS and LRAS unchanged',
      'Higher rates cut C and I at every income level (AE down) and so at every price level (AD left).'],
    ['Workers and firms expect a higher price level next year', 'AE and AD unchanged · SRAS shifts left · LRAS unchanged',
      'The EXPECTED price level is off the axes, so it shifts SRAS (up/left). The ACTUAL price level would only slide you along. Expected shifts, actual slides.'],
    ['An unexpected jump in the world price of oil', 'AE and AD unchanged · SRAS shifts left · LRAS unchanged',
      'A resource-price shock (R in CREPT) raises costs: SRAS shifts left. Potential GDP depends on labour, capital and technology, so LRAS stays.'],
    ['A new technology raises productivity', 'AE and AD unchanged · SRAS and LRAS shift right',
      'Technology is the T in CREPT and one of the three things that set potential GDP: SRAS and LRAS both shift right.'],
    ['The labour force grows through immigration', 'AE and AD unchanged · SRAS and LRAS shift right',
      'More labour (the C in CREPT covers capital and labour) raises output at every price level and potential GDP. (Over time the newcomers’ spending raises AD too.)']
  ];
  const XG_TRAPS = ['AE shifts down · AD shifts left · SRAS and LRAS unchanged', 'AE unchanged · slide up along AD · SRAS shifts left · LRAS unchanged',
    'AE and AD unchanged · SRAS shifts left · LRAS shifts left', 'AE shifts up · AD shifts right · SRAS and LRAS shift right'];
  add({ id: 'sm_cross', unit: 'c9', skill: 'sm-cross', label: 'One event, four graphs', make() {
    const e = pick(XG);
    const wrong = shuffle(XG.map(x => x[1]).concat(XG_TRAPS).filter(x => x !== e[1]));
    if (e[0].startsWith('The price level rises')) wrong.unshift('AE shifts down · AD shifts left · SRAS and LRAS unchanged');
    return mc(`<b>${e[0]}.</b> What happens on each graph — the AE line, AD, SRAS and LRAS?`, e[1], [...new Set(wrong)].slice(0, 3), e[2]);
  } });
  const LR_EV = [
    ['The price level rises', 'LRAS does not shift', 'LRAS is vertical at potential GDP: a different price level leaves potential output unchanged.'],
    ['Workers and firms expect a higher price level next year', 'LRAS does not shift', 'Expectations move SRAS, not potential GDP. Only Capital & labour and Technology (the C and T of CREPT) move LRAS.'],
    ['An unexpected rise in the world price of oil', 'LRAS does not shift', 'A supply shock shifts SRAS left; it doesn’t change the economy’s labour, capital or technology.'],
    ['Government purchases rise', 'LRAS does not shift', 'G shifts AD. In the long run real GDP returns to potential, which G doesn’t change (in this model).'],
    ['A flood destroys factories and machinery', 'LRAS shifts left', 'Less capital means less potential output: LRAS (and SRAS) shift left.'],
    ['Widespread adoption of AI raises productivity', 'LRAS shifts right', 'Better technology raises potential GDP — a structural change, as in the Bank of Canada’s Dec 2026 explainer.'],
    ['The labour force grows through immigration', 'LRAS shifts right', 'More workers raise potential GDP.'],
    ['Firms build new factories (the capital stock grows)', 'LRAS shifts right', 'More capital raises potential GDP.']
  ];
  add({ id: 'sm_lras', unit: 'c9', skill: 'sm-lras', label: 'Does LRAS shift?', make() {
    const e = pick(LR_EV);
    return mc(`<b>${e[0]}.</b> What happens to the long-run aggregate supply (LRAS) curve?`, e[1], ['LRAS shifts right', 'LRAS shifts left', 'LRAS does not shift'], e[2]);
  } });

  /* ───────── Ch 10 · money ───────── */
  add({ id: 'mc_create', unit: 'c10', skill: 'money-create', label: 'Money creation: divide, then subtract', make() {
    const dep = rint(2, 20) * 500, rd = pick([0.05, 0.1, 0.2, 0.25]), m = M.money(dep, rd);
    return num(`Someone deposits $${fmt(dep, 0)} of cash. The desired reserve ratio is ${rd * 100}% and banks lend out everything else. (a) How much does the first bank lend? (b) Maximum total increase in deposits? (c) Change in the money supply?`,
      [{ label: '(a) $', answer: dep * (1 - rd), tol: 0.5 }, { label: '(b) $', answer: m.total, tol: 0.5 }, { label: '(c) $', answer: m.dM, tol: 0.5 }],
      'Divide by r<sub>d</sub>, then subtract the cash that left circulation.', `(a) ${dep} × (1 − ${rd}) = ${fmt(dep * (1 - rd), 2)}\n(b) ${dep} ÷ ${rd} = ${fmt(m.total, 2)}\n(c) ${fmt(m.total, 2)} − ${dep} = ${fmt(m.dM, 2)}`);
  } });
  add({ id: 'mc_qtm', unit: 'c10', skill: 'qtm', label: 'Quantity theory', make() {
    const gM = rint(2, 15), gY = rint(1, 4), gV = pick([0, 0, 0, -1, 1, 2]);
    return num(`Money supply grows ${gM}%, velocity ${gV === 0 ? 'is constant' : 'grows ' + gV + '%'}, real GDP grows ${gY}%. What inflation rate does the quantity equation imply?`, [{ label: 'inflation (%)', answer: M.qtm(gM, gV, gY), tol: 0.01 }],
      '%ΔM + %ΔV = %ΔP + %ΔY.', `π = ${gM} + ${gV} − ${gY} = ${M.qtm(gM, gV, gY)}%`);
  } });
  add({ id: 'mc_vel', unit: 'c10', skill: 'velocity', label: 'Velocity', make() {
    const M1 = rint(10, 25) / 10, V = pick([1.2, 1.5, 1.6, 2, 2.5]), PY = +(M1 * V).toFixed(3);
    return num(`Nominal GDP (P × Y) is $${PY} trillion and M1+ is $${M1} trillion. What is velocity?`, [{ label: 'V', answer: V, tol: 0.01 }], 'V = (P × Y) ÷ M.', `${PY} ÷ ${M1} = ${V}`);
  } });
  add({ id: 'mc_m1', unit: 'c10', skill: 'm1', label: 'What counts as money', make() {
    const e = pick([['You withdraw $100 of cash from your chequing account', 'M1+ unchanged'], ['You move $2,000 from chequing into a mutual fund', 'M1+ falls; M2++ unchanged'], ['You pay a $500 bill with your credit card', 'M1+ unchanged until you pay the card from chequing'], ['You deposit $300 of cash into chequing', 'M1+ unchanged']]);
    return mc(`<b>${e[0]}.</b> Effect on the money supply (ignore any bank lending)?`, e[1], ['M1+ unchanged', 'M1+ falls; M2++ unchanged', 'M1+ unchanged until you pay the card from chequing', 'M1+ rises', 'M1+ and M2++ both fall'], 'Currency outside banks and chequable deposits are both in M1+; moving between them changes nothing. Cards are not money — the deposit that pays them is.');
  } });

  /* ───────── Ch 11 · monetary policy ───────── */
  add({ id: 'mp_band', unit: 'c11', skill: 'band', label: 'Operating band arithmetic', make() {
    const pol = rint(2, 18) * 0.25, sys = pick(['floor', 'sym']), b = M.band(pol, sys);
    return num(`The policy rate is ${fmt(pol, 2)}% under the ${sys === 'floor' ? 'current floor system (30-bp band, target 5 bps above the Deposit Rate)' : 'old symmetric system (50-bp band, target at the midpoint)'}. Find the Deposit Rate and the Bank Rate.`,
      [{ label: 'Deposit Rate (%)', answer: b.F, tol: 0.001 }, { label: 'Bank Rate (%)', answer: b.B, tol: 0.001 }],
      'Floor: Deposit = target − 0.05, Bank = Deposit + 0.30. Symmetric: ±0.25 around the target.', `Deposit Rate = ${fmt(b.F, 2)}%\nBank Rate = ${fmt(b.B, 2)}%`);
  } });
  add({ id: 'mp_omo', unit: 'c11', skill: 'omo', label: 'Buy or sell T-bills?', make() {
    const tgt = rint(4, 16) * 0.25, off = pick([-3, -2, 2, 3, 4]), r = tgt + off / 100;
    return mc(`The target for the overnight rate is ${fmt(tgt, 2)}% but the overnight rate is ${fmt(r, 2)}%. What does the Bank of Canada do?`, off > 0 ? 'Buy T-bills: reserves rise, the rate falls' : 'Sell T-bills: reserves fall, the rate rises',
      ['Buy T-bills: reserves rise, the rate falls', 'Sell T-bills: reserves fall, the rate rises', 'Buy T-bills: reserves fall, the rate rises', 'Raise the Bank Rate only'], 'Buy → bigger reserves → rate falls; sell → smaller reserves → rate rises.');
  } });
  add({ id: 'mp_taylor', unit: 'c11', skill: 'taylor', label: 'Taylor rule', make() {
    const pi = pick([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5]), gap = pick([-3, -2, -1, -0.5, 0, 0.5, 1, 2]);
    const t = M.taylor(pi, gap);
    return num(`Taylor rule (equilibrium real rate 2%, inflation target 2%, weights ½ and ½): inflation is ${pi}% and the output gap is ${gap}%. What overnight-rate target does it give?`, [{ label: 'target (%)', answer: t, tol: 0.01 }],
      'target = π + 2 + ½(π − 2) + ½ × gap.', `${pi} + 2 + ½(${fmt(pi - 2, 2)}) + ½(${gap}) = ${fmt(t, 2)}%`);
  } });
  add({ id: 'mp_resp', unit: 'c11', skill: 'mp-resp', label: 'Policy response to a shock', make() {
    const e = pick([['A stock-market crash cuts household wealth', 'Lower the policy rate; this fixes both output and the price level'],
      ['Exports surge on a US boom', 'Raise the policy rate; this fixes both output and the price level'],
      ['World oil prices jump (SRAS shifts left)', 'There is a trade-off: raising rates hits the price target but deepens the recession'],
      ['Firms turn pessimistic and cut investment', 'Lower the policy rate; this fixes both output and the price level']]);
    return mc(`The Bank targets a price level of 115 with real GDP at potential. <b>${e[0]}.</b> Which statement is right?`, e[1], ['Lower the policy rate; this fixes both output and the price level', 'Raise the policy rate; this fixes both output and the price level', 'There is a trade-off: raising rates hits the price target but deepens the recession', 'Monetary policy shifts LRAS, so it can restore potential GDP directly'], 'Demand shocks: one move fixes both. Supply shocks: pick your pain. Monetary policy never shifts LRAS.');
  } });
  add({ id: 'mp_goal', unit: 'c11', skill: 'mp-goal', label: 'Bank of Canada goals (lecture)', make() {
    const e = pick([['primary objective of monetary policy', 'Price stability: 2% CPI inflation, the midpoint of 1%–3%'], ['goal of the Bank of Canada that is NOT a monetary-policy goal', 'Stability of financial markets and institutions'], ['secondary objectives of monetary policy', 'High employment and sustained economic growth']]);
    return mc(`According to Dr. Letendre's slides, what is the Bank of Canada's <b>${e[0]}</b>?`, e[1], ['Price stability: 2% CPI inflation, the midpoint of 1%–3%', 'Stability of financial markets and institutions', 'High employment and sustained economic growth', 'A dual mandate of price stability and maximum employment'], 'Only the US Fed has a dual mandate.');
  } });

  /* ───────── Ch 12 · fiscal policy ───────── */
  add({ id: 'fp_mult', unit: 'c12', skill: 'mult', label: 'Multipliers with taxes and imports', make() {
    const mpc = pick([0.6, 0.75, 0.8, 0.9]), t = pick([0, 0, 0.1, 0.2, 0.25]), mpi = t ? pick([0, 0.1, 0.15]) : 0;
    const k = M.mult(mpc, t, mpi), dG = rint(1, 6) * 5;
    return num(`MPC = ${mpc}${t ? ', income-tax rate t = ' + t : ''}${mpi ? ', MPI = ' + mpi : ''}${!t && !mpi ? ' (fixed taxes, closed economy)' : ''}. Constant prices. (a) Government purchases multiplier? (b) Effect on real GDP of +$${dG}B of G?`,
      [{ label: '(a) multiplier', answer: k.kG, tol: 0.01 }, { label: '(b) ΔY ($B)', answer: k.kG * dG, rel: 0.005 }],
      'kG = 1 ÷ (1 − [MPC(1 − t) − MPI]). Every leak shrinks it.', `spending kept per round = ${mpc}(1 − ${t}) − ${mpi} = ${fmt(k.leak, 4)}\nkG = 1 ÷ ${fmt(1 - k.leak, 4)} = ${fmt(k.kG, 3)}\nΔY = ${fmt(k.kG, 3)} × ${dG} = ${fmt(k.kG * dG, 2)}`);
  } });
  add({ id: 'fp_tax', unit: 'c12', skill: 'taxmult', label: 'Tax multiplier and balanced budget', make() {
    const [mpc, kG] = pick([[0.5, 2], [0.75, 4], [0.8, 5], [0.9, 10]]), d = rint(1, 6) * 5;
    return num(`MPC = ${mpc}, fixed taxes, constant prices. (a) Tax multiplier? (b) Effect of a $${d}B tax CUT? (c) Effect of +$${d}B of G paid for with +$${d}B of taxes?`,
      [{ label: '(a)', answer: -mpc * kG, tol: 0.01 }, { label: '(b) ΔY ($B)', answer: mpc * kG * d, tol: 0.05 }, { label: '(c) ΔY ($B)', answer: d, tol: 0.05 }],
      'Tax multiplier = −MPC ÷ (1 − MPC); balanced-budget multiplier = 1.', `(a) −${mpc} ÷ ${fmt(1 - mpc, 2)} = ${fmt(-mpc * kG, 2)}\n(b) ${fmt(-mpc * kG, 2)} × (−${d}) = ${fmt(mpc * kG * d, 2)}\n(c) ${kG} × ${d} + ${fmt(-mpc * kG, 2)} × ${d} = ${d}`);
  } });
  add({ id: 'fp_class', unit: 'c12', skill: 'fiscal-class', label: 'Classify fiscal actions', make() {
    const e = pick([['EI payments rise automatically during a recession', 'Automatic stabilizer'], ['Parliament passes a new infrastructure package to fight a recession', 'Discretionary expansionary policy'],
      ['Parliament raises income-tax rates to cool an overheating economy', 'Discretionary contractionary policy'], ['A cut in marginal tax rates aimed at raising labour supply and investment', 'Supply-side policy (shifts LRAS right)'],
      ['Tax revenue falls in a recession with no change in tax rates', 'Automatic stabilizer']]);
    return mc(`<b>${e[0]}.</b> This is…`, e[1], ['Automatic stabilizer', 'Discretionary expansionary policy', 'Discretionary contractionary policy', 'Supply-side policy (shifts LRAS right)', 'Monetary policy'], 'Automatic stabilizers move with the cycle without a new decision; discretionary policy needs Parliament.');
  } });
  add({ id: 'fp_crowd', unit: 'c12', skill: 'crowd', label: 'Complete crowding out', make() {
    const C = rint(55, 62), I = rint(14, 20), NX = rint(-2, 3), G = 100 - C - I - NX, dG = rint(2, 6);
    return num(`Potential GDP is 100 with C = ${C}, I = ${I}, NX = ${NX}, G = ${G}. G rises permanently by ${dG}. In the long run real GDP is back at potential. What is C + I + NX now?`, [{ label: 'C + I + NX', answer: 100 - G - dG, tol: 0.01 }],
      'Complete crowding out: every extra dollar of G displaces a dollar of private spending.', `Before: C + I + NX = ${C + I + NX}\nAfter: 100 − (${G} + ${dG}) = ${100 - G - dG}`);
  } });

  /* ───────── Ch 13 · Phillips curves ───────── */
  add({ id: 'pc_move', unit: 'c13', skill: 'pc-move', label: 'Along or shift?', make() {
    const e = pick([['The Bank of Canada cuts rates; unemployment falls and inflation rises', 'Movement up along the short-run Phillips curve'],
      ['Workers and firms come to expect higher inflation', 'The short-run Phillips curve shifts up'],
      ['AD grows slowly; unemployment rises and inflation falls', 'Movement down along the short-run Phillips curve'],
      ['Expected inflation falls after years of low inflation', 'The short-run Phillips curve shifts down']]);
    return mc(`<b>${e[0]}.</b>`, e[1], ['Movement up along the short-run Phillips curve', 'Movement down along the short-run Phillips curve', 'The short-run Phillips curve shifts up', 'The short-run Phillips curve shifts down', 'The long-run Phillips curve shifts right'], 'AD changes move you along the SRPC; changes in expected inflation shift it. The LRPC stays at the natural rate.');
  } });
  add({ id: 'pc_num', unit: 'c13', skill: 'pc-num', label: 'Read the SRPC', make() {
    const pe = pick([1, 1.5, 2, 3, 4.5]), u = pick([3.5, 4, 4.5, 5.5, 6]), un = 5, beta = 2;
    return num(`SRPC: π = πᵉ − ${beta}(u − ${un}). Expected inflation is ${pe}% and unemployment is ${u}%. What is inflation?`, [{ label: 'π (%)', answer: M.pc(u, pe, un, beta), tol: 0.01 }],
      'Below the natural rate inflation beats expectations; above it, inflation falls short.', `${pe} − ${beta}(${u} − ${un}) = ${fmt(M.pc(u, pe, un, beta), 2)}%`);
  } });
  add({ id: 'pc_lr', unit: 'c13', skill: 'pc-lr', label: 'The long run', make() {
    return mc('Why is the long-run Phillips curve vertical at the natural rate of unemployment?', 'Because LRAS is vertical: in the long run real GDP is at potential whatever the price level, so unemployment is at the natural rate whatever the inflation rate',
      ['Because the Bank of Canada targets 2% inflation', 'Because higher inflation permanently lowers unemployment', 'Because wages never adjust to inflation', 'Because structural unemployment rises with inflation'], 'Friedman and Phelps: vertical LRAS ⇔ vertical LRPC ("vertical twins").');
  } });
})();
