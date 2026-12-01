/* 1B03 Graph Lab — Unit 12 Public Economics (Ch 5 and Ch 15): externalities, public goods,
 * the excess burden of a tax, and the Lorenz curve. Labs + drill generators. */
(function () {
  'use strict';
  const GL = window.GL;
  const { el, fmt, money, pick, rint, shuffle, bisect } = GL;
  const labs = GL.labs = GL.labs || {};
  const add = GL.addGen;
  const mcq = (prompt, right, wrong, explain, extra = {}) => {
    const opts = shuffle([right].concat(wrong));
    return Object.assign({ kind: 'mc', prompt, options: opts, answer: opts.indexOf(right), explain }, extra);
  };

  /* ════════════ externality lab ════════════ */
  labs.externality = function (host) {
    let side = 'neg', ext = 15, pol = 'none', amt = 15, quota = 50;
    const card = GL.labCard(host, 'Externalities: private vs social, and the fix', 'Unit 12 · Ch 5');
    const p = new GL.Plot(card.plotHost, { x: [0, 120], y: [0, 110], w: 640, h: 420 });
    GL.legend(card.plotHost, [['c-d', 'D (private benefit)'], ['c-lrac', 'SB (social benefit)'], ['c-mc', 'S (private cost)'], ['c-atc', 'SC (social cost)'], ['f-dwl', 'DWL', 1], ['f-tax', 'tax / subsidy', 1]]);
    const st = GL.status(card.plotHost), ro = GL.readout(card.plotHost);
    st.el.style.marginTop = '10px'; ro.el.style.marginTop = '8px';
    const c1 = GL.ctrl(card.side, 'Which externality?');
    GL.seg(c1, [['neg', 'Negative (pollution)'], ['pos', 'Positive (flu shots)']], side, v => { side = v; ext = v === 'neg' ? 15 : 10; sE.set(ext); setPol('none'); });
    const sE = GL.slider(c1, { label: 'External cost / benefit per unit', min: 0, max: 40, step: 1, value: ext, fmt: v => money(v, 0), oninput: v => { ext = v; draw(); } });
    const c2 = GL.ctrl(card.side, 'Policy');
    const segBox = el('div'); c2.append(segBox);
    let polSeg = null;
    const sA = GL.slider(c2, { label: 'Tax / subsidy per unit', min: 0, max: 40, step: 1, value: amt, fmt: v => money(v, 0), oninput: v => { amt = v; draw(); } });
    const sQ = GL.slider(c2, { label: 'Quota (max quantity)', min: 0, max: 90, step: 1, value: quota, fmt: v => fmt(v, 0), oninput: v => { quota = v; draw(); } });
    const match = el('button', { type: 'button', class: 'gl-btn', text: 'Set it equal to the external cost', style: 'margin-top:6px' });
    match.onclick = () => { if (pol === 'quota') { quota = Math.round(model().QE); sQ.set(quota); } else { amt = ext; sA.set(amt); } draw(); };
    c2.append(match);
    function setPol(v) {
      pol = v;
      const opts = side === 'neg' ? [['none', 'None'], ['quota', 'Quota'], ['tax', 'Pigouvian tax']] : [['none', 'None'], ['subF', 'Subsidy to firms'], ['subC', 'Subsidy to consumers'], ['gov', 'Government provides']];
      segBox.innerHTML = ''; polSeg = GL.seg(segBox, opts, v, setPol);
      sA.el.style.display = v === 'tax' || v === 'subF' || v === 'subC' ? '' : 'none';
      sQ.el.style.display = v === 'quota' ? '' : 'none';
      match.style.display = v === 'none' || v === 'gov' ? 'none' : '';
      match.textContent = v === 'quota' ? 'Set the quota at Q_E' : side === 'neg' ? 'Set the tax = external cost' : 'Set the subsidy = external benefit';
      if (v !== 'none') { amt = ext; sA.set(amt); quota = Math.round(model().QE); sQ.set(quota); }
      draw();
    }
    function model() {
      if (side === 'neg') {
        const D = q => 100 - q, S = q => 10 + 0.5 * q, SC = q => S(q) + ext;
        const Qs = 60, QE = Math.max(0, (90 - ext) / 1.5);
        const TS = q => (90 - ext) * q - 0.75 * q * q;
        return { D, S, SC, Qs, QE, TS, social: SC };
      }
      const D = q => 60 - 0.5 * q, S = q => 10 + 0.5 * q, SB = q => D(q) + ext;
      const Qs = 50, QE = 50 + ext;
      const TS = q => (50 + ext) * q - 0.5 * q * q;
      return { D, S, SB, Qs, QE, TS, social: SB };
    }
    function draw() {
      const m = model();
      p.clear();
      let Q = m.Qs, Pc, Ps, rev = 0, cost = 0;
      if (side === 'neg') {
        if (pol === 'quota') Q = Math.min(m.Qs, quota);
        if (pol === 'tax') Q = Math.max(0, (90 - amt) / 1.5);
        Pc = m.D(Q); Ps = pol === 'tax' ? Pc - amt : (pol === 'quota' ? m.S(Q) : Pc); rev = pol === 'tax' ? amt * Q : 0;
      } else {
        if (pol === 'subF' || pol === 'subC') Q = 50 + amt;
        if (pol === 'gov') Q = m.QE;
        Ps = m.S(Q); Pc = (pol === 'subF' || pol === 'subC') ? Ps - amt : (pol === 'gov' ? m.D(Q) : m.D(Q)); cost = (pol === 'subF' || pol === 'subC') ? amt * Q : 0;
      }
      const dwl = Math.max(0, m.TS(m.QE) - m.TS(Q));
      /* areas */
      if (dwl > 0.05) {
        const a = Math.min(Q, m.QE), b = Math.max(Q, m.QE), other = side === 'neg' ? m.D : m.S;
        p.between(x => Math.max(m.social(x), other(x)), x => Math.min(m.social(x), other(x)), a, b, { cls: 'f-dwl' });
      }
      if (rev > 0) p.rect(0, Ps, Q, Pc, { cls: 'f-tax', label: 'tax revenue ' + money(rev, 0) });
      if (cost > 0) p.rect(0, Pc, Q, Ps, { cls: 'f-tax', label: 'subsidy cost ' + money(cost, 0) });
      /* curves */
      p.fn(m.D, { cls: 'c-d', label: 'D', labelX: side === 'neg' ? 94 : 110 });
      p.fn(m.S, { cls: 'c-mc', label: 'S', labelX: side === 'neg' ? 112 : 96 });
      if (side === 'neg') { if (ext > 0) p.fn(m.SC, { cls: 'c-atc', label: 'SC', labelX: 104 }); if (pol === 'tax') p.fn(x => m.S(x) + amt, { cls: 'c-p dotted', label: 'S + tax', labelX: 82 }); if (pol === 'quota') p.seg(quota, 0, quota, 110, { cls: 'c-ink thin', top: true }); }
      else { if (ext > 0) p.fn(m.SB, { cls: 'c-lrac', label: 'SB', labelX: 112 }); if (pol === 'subF') p.fn(x => m.S(x) - amt, { cls: 'c-p dotted', label: 'S − subsidy', labelX: 100 }); if (pol === 'subC') p.fn(x => m.D(x) + amt, { cls: 'c-p dotted', label: 'D + subsidy', labelX: 70 }); }
      /* points */
      const yE = side === 'neg' ? m.D(m.QE) : m.S(m.QE);
      p.dot(m.Qs, side === 'neg' ? m.D(m.Qs) : m.D(m.Qs), { cls: 'c-neutral', r: 5 });
      if (ext > 0) { p.dot(m.QE, yE, { cls: side === 'neg' ? 'c-atc' : 'c-lrac', r: 6 }); p.xmark(m.QE, 'Q_E'); }
      p.xmark(m.Qs, 'Q*');
      if (pol !== 'none') { p.dot(Q, Pc, { r: 6.5 }); p.guide(Q, Math.max(Pc, Ps)); if (Math.abs(Q - m.Qs) > 1 && Math.abs(Q - m.QE) > 1) p.xmark(Q, 'Q ' + fmt(Q, 1)); }
      ro.set([['Market quantity (no policy) Q*', fmt(m.Qs, 1)], ['Efficient quantity Q_E', fmt(m.QE, 1), true], ['Quantity now', fmt(Q, 1), true],
        ['Buyers pay', money(Pc)], ['Sellers receive', money(Ps)], rev ? ['Tax revenue', money(rev, 0)] : null, cost ? ['Subsidy cost', money(cost, 0)] : null,
        ['Deadweight loss', money(dwl), true]]);
      const gap = side === 'neg' ? 'external cost' : 'external benefit';
      if (ext === 0) st.set('ok', 'No externality: private = social, so the market quantity is efficient. Move the slider.');
      else if (dwl < 0.05) st.set('ok', `Efficient: Q = Q<sub>E</sub> = ${fmt(m.QE, 1)}. ${pol === 'tax' || pol === 'subF' || pol === 'subC' ? `The ${pol === 'tax' ? 'tax' : 'subsidy'} equals the ${gap} per unit (${money(ext, 0)}), so the market now “sees” the full social ${side === 'neg' ? 'cost' : 'benefit'}.` : ''}`);
      else if (Q > m.QE) st.set('bad', `Overproduction: ${fmt(Q, 1)} units vs the efficient ${fmt(m.QE, 1)}. DWL = ${money(dwl)}.<small>${side === 'neg' ? 'The market ignores the ' + money(ext, 0) + ' external cost. Fix: a quota at Q<sub>E</sub> or a Pigouvian tax equal to the external cost.' : 'The subsidy is bigger than the external benefit, so now there is too much.'}</small>`);
      else st.set('warn', `Too little: ${fmt(Q, 1)} units vs the efficient ${fmt(m.QE, 1)}. DWL = ${money(dwl)}.<small>${side === 'pos' ? 'Buyers ignore the ' + money(ext, 0) + ' benefit to others. Fix: a subsidy (to firms or consumers) equal to the external benefit, or government provision.' : 'The tax or quota is too strict: it cuts units that are worth more than their full social cost.'}</small>`);
    }
    setPol('none');
  };

  /* ════════════ public good lab ════════════ */
  labs.publicgood = function (host) {
    let mc = 10, three = false, wrong = false;
    const P = [['Joe', 15, 'c-d'], ['Jill', 10, 'c-avc'], ['Kim', 8, 'c-afc']];
    const card = GL.labCard(host, 'Public goods: add willingness to pay vertically', 'Unit 12 · Ch 5');
    const p = new GL.Plot(card.plotHost, { x: [0, 40], y: [0, 36], w: 640, h: 400, xlabel: 'Hours of security patrol', ylabel: '$ per hour' });
    const c = GL.ctrl(card.side, 'Set up');
    GL.slider(c, { label: 'Marginal cost of an hour', min: 2, max: 30, step: 1, value: mc, fmt: v => money(v, 0), oninput: v => { mc = v; draw(); } });
    const tg = el('div', { class: 'gl-toggles' }); c.append(tg);
    GL.toggle(tg, 'Add a third shop (Kim)', three, v => { three = v; draw(); });
    GL.toggle(tg, 'Show the WRONG way (add sideways)', wrong, v => { wrong = v; draw(); });
    const ro = GL.readout(card.side), st = GL.status(card.side);
    function draw() {
      const ppl = three ? P : P.slice(0, 2);
      const ind = ppl.map(([, a]) => q => Math.max(0, a - 0.5 * q));
      const SB = q => ind.reduce((s, f) => s + f(q), 0);
      p.clear();
      ppl.forEach(([n, a, cls], i) => p.fn(ind[i], { cls: cls + ' thin dotted', label: n, to: 2 * a, labelX: [24, 15, 11][i], lab: { dy: -6 } }));
      p.fn(SB, { cls: 'c-lrac', label: 'SB = sum of prices', labelX: 4, lab: { dy: -8 } });
      if (wrong) {
        const Qh = P0 => ppl.reduce((s, [, a]) => s + Math.max(0, 2 * (a - P0)), 0);
        const pts = []; for (let pr = 0; pr <= ppl[0][1]; pr += 0.25) pts.push([Qh(pr), pr]);
        p.line(pts, { cls: 'c-ink thin dotted' });
        p.text(Math.min(38, pts[0][0]) - 1, 1.4, 'horizontal sum (private-good rule)', { anchor: 'end', cls: 'gl-note small' });
      }
      p.fn(() => mc, { cls: 'c-mc', label: 'MC', labelX: 36 });
      const maxQ = 2 * ppl[0][1];
      const Qe = SB(0) <= mc ? 0 : bisect(q => SB(q) - mc, 0, maxQ);
      const alone = ppl.map(([, a]) => Math.max(0, 2 * (a - mc)));
      if (Qe > 0) { p.dot(Qe, mc, { r: 7 }); p.guide(Qe, mc); p.xmark(Qe, 'efficient ' + fmt(Qe, 1)); }
      if (alone[0] > 0 && Math.abs(alone[0] - Qe) > 0.5) { p.dot(alone[0], mc, { cls: 'c-neutral', r: 5 }); p.text(alone[0], mc, 'Joe alone', { anchor: 'middle', dy: 18, cls: 'gl-note small' }); }
      ro.set([['Efficient hours (SB = MC)', fmt(Qe, 1), true]].concat(ppl.map(([n, a], i) => [`${n} values the last hour at`, money(Math.max(0, a - 0.5 * Qe))]))
        .concat([['Sum = MC', money(SB(Qe))], ['Joe would buy on his own', fmt(alone[0], 1)]]));
      const riders = ppl.slice(1).map(([n]) => n).join(' and ');
      st.set(Qe > alone[0] + 0.5 ? 'warn' : 'ok', Qe > 0 ? `Efficient: <b>${fmt(Qe, 1)} hours</b>, where the summed willingness to pay equals MC. On his own Joe buys only ${fmt(alone[0], 1)}; ${riders} would pay nothing and enjoy his patrol anyway — <b>free riding</b>.<small>Every shop consumes the same hours (non-rival), so add each person’s price at each quantity. ${wrong ? 'The dotted horizontal sum is the private-good rule: it would be right for sandwiches, wrong here.' : ''}</small>` : 'MC is above everyone’s combined willingness to pay: no patrol is worth providing.');
    }
    draw();
  };

  /* ════════════ tax excess burden lab ════════════ */
  labs.taxburden = function (host) {
    let t = 10, bd = 1, bs = 1;
    const card = GL.labCard(host, 'The excess burden of a tax, and who pays it', 'Unit 12 · Ch 15');
    const p = new GL.Plot(card.plotHost, { x: [0, 80], y: [0, 120], w: 640, h: 420 });
    const c = GL.ctrl(card.side, 'Tax and elasticities');
    GL.slider(c, { label: 'Tax per unit', min: 0, max: 40, step: 1, value: t, fmt: v => money(v, 0), oninput: v => { t = v; draw(); } });
    GL.slider(c, { label: 'Demand: elastic ←→ inelastic', min: 0.2, max: 3, step: 0.05, value: bd, fmt: v => 'slope ' + fmt(v, 2), oninput: v => { bd = v; draw(); } });
    GL.slider(c, { label: 'Supply: elastic ←→ inelastic', min: 0.2, max: 3, step: 0.05, value: bs, fmt: v => 'slope ' + fmt(v, 2), oninput: v => { bs = v; draw(); } });
    c.append(el('p', { class: 'gl-key', text: 'Both curves pivot around the no-tax equilibrium (Q = 40, P = $60). Flatter = more elastic.' }));
    const ro = GL.readout(card.side), st = GL.status(card.side);
    function draw() {
      const D = q => 60 + 40 * bd - bd * q, S = q => 60 - 40 * bs + bs * q;
      const Qt = Math.max(0, 40 - t / (bd + bs)), Pc = D(Qt), Ps = Pc - t;
      const rev = t * Qt, dwl = 0.5 * t * (40 - Qt);
      p.clear();
      if (t > 0) { p.rect(0, Ps, Qt, Pc, { cls: 'f-tax', label: 'revenue ' + money(rev, 0) }); p.poly([[Qt, Pc], [40, 60], [Qt, Ps]], { cls: 'f-dwl' }); }
      p.fn(D, { cls: 'c-d', label: 'D' }); p.fn(S, { cls: 'c-mc', label: 'S' });
      if (t > 0) p.fn(q => S(q) + t, { cls: 'c-p dotted', label: 'S + tax' });
      p.dot(40, 60, { cls: 'c-neutral', r: 5 });
      if (t > 0) { p.dot(Qt, Pc, { r: 6.5 }); p.dot(Qt, Ps, { cls: 'c-mc' }); p.guide(Qt, Pc); p.guide(Qt, Ps, { v: false }); p.ymark(Pc, 'P_C ' + fmt(Pc, 2)); p.ymark(Ps, 'P_S ' + fmt(Ps, 2)); p.xmark(Qt, fmt(Qt, 1)); }
      const buy = t ? (Pc - 60) / t : 0;
      ro.set([['Quantity (was 40)', fmt(Qt, 2), true], ['Buyers pay (was $60)', money(Pc)], ['Sellers keep', money(Ps)], ['Buyers’ share of the tax', Math.round(buy * 100) + '%'],
        ['Tax revenue', money(rev)], ['Excess burden (DWL)', money(dwl), true], ['Burden per $1 of revenue', rev ? '$' + fmt(dwl / rev, 3) : '—']]);
      if (!t) { st.set('', 'Add a tax with the first slider.'); return; }
      st.set(dwl / rev < 0.08 ? 'ok' : dwl / rev < 0.2 ? 'warn' : 'bad', `Buyers bear ${Math.round(buy * 100)}% of the tax, sellers ${100 - Math.round(buy * 100)}%: the <b>less elastic</b> side pays more. Excess burden ${money(dwl)} on ${money(rev, 0)} of revenue.<small>Bigger tax → the burden grows with the square of the tax. More elastic demand or supply → more trades disappear → bigger burden (Mang, Lesson 12.3).</small>`);
    }
    draw();
  };

  /* ════════════ Lorenz curve lab ════════════ */
  const giniOf = sh => { let cum = 0, B = 0; sh.forEach(s => { const prev = cum; cum += s / 100; B += 0.2 * (prev + cum) / 2; }); return { B, A: 0.5 - B, G: (0.5 - B) / 0.5 }; };
  GL.giniOf = giniOf;
  labs.lorenz = function (host) {
    const PRE = { equal: ['Perfect equality', [20, 20, 20, 20, 20]], ex: ['Ch 15 Worked Example 6', [5, 10, 15, 25, 45]], y: ['Ch 15 Problem 5, Country Y', [4, 9, 15, 23, 49]], ext: ['Very unequal', [1, 3, 6, 15, 75]] };
    let sh = PRE.ex[1].slice();
    const card = GL.labCard(host, 'Lorenz curve and Gini coefficient', 'Unit 12 · Ch 15');
    const p = new GL.Plot(card.plotHost, { x: [0, 100], y: [0, 100], w: 520, h: 480, xlabel: 'Cumulative % of households (poorest first)', ylabel: 'Cumulative % of income', xstep: 20, ystep: 20 });
    const c = GL.ctrl(card.side, 'Income share of each fifth (%)');
    GL.seg(c, Object.keys(PRE).map(k => [k, PRE[k][0]]), 'ex', v => { sh = PRE[v][1].slice(); inputs.forEach((i, j) => i.value = sh[j]); draw(); });
    const row = el('div', { class: 'gl-fields', style: 'margin-top:10px' }); c.append(row);
    const inputs = ['Poorest', '2nd', '3rd', '4th', 'Richest'].map((n, j) => {
      const inp = el('input', { type: 'number', min: 0, max: 100, step: 1, value: sh[j], style: 'width:70px' });
      inp.addEventListener('input', () => { sh[j] = Math.max(0, +inp.value || 0); draw(); });
      row.append(el('label', { class: 'gl-field' }, [el('span', { text: n }), inp])); return inp;
    });
    const ptsKey = el('p', { class: 'gl-key' }); c.append(ptsKey); const ro = GL.readout(card.side), st = GL.status(card.side);
    function draw() {
      const tot = sh.reduce((a, b) => a + b, 0);
      p.clear();
      const pts = [[0, 0]]; let cum = 0; sh.forEach((s, i) => { cum += s; pts.push([20 * (i + 1), tot ? cum / tot * 100 : 0]); });
      p.poly(pts.concat([[100, 0]]), { cls: 'f-cs' });
      p.poly([[0, 0], [100, 100]].concat(pts.slice().reverse()), { cls: 'f-ps' });
      p.seg(0, 0, 100, 100, { cls: 'c-ink thin dotted' }); p.text(42, 50, 'perfect equality', { cls: 'gl-note small', anchor: 'end' });
      p.line(pts, { cls: 'c-atc' }); pts.forEach(([x, y]) => p.dot(x, y, { cls: 'c-atc', r: 4.5 }));
      const g = giniOf(tot ? sh.map(s => s / tot * 100) : [20, 20, 20, 20, 20]);
      p.text(58, 40, 'A = ' + fmt(g.A, 3), { cls: 'gl-flab', anchor: 'middle' }); p.text(80, 18, 'B = ' + fmt(g.B, 3), { cls: 'gl-flab', anchor: 'middle' });
      ptsKey.innerHTML = '<b>Lorenz points:</b> ' + pts.slice(1).map(([x, y]) => `${x}% → ${fmt(y, 1)}%`).join(' · '); ro.set([['Area A (gap)', fmt(g.A, 3)], ['Area B (under the curve)', fmt(g.B, 3)], ['Gini = A ÷ (A + B)', fmt(g.G, 3), true]]);
      const sorted = sh.every((s, i) => !i || s >= sh[i - 1]);
      if (Math.abs(tot - 100) > 0.01) st.set('warn', `Shares add to ${fmt(tot, 1)}%, not 100%; they’re rescaled for the graph.`);
      else if (!sorted) st.set('warn', 'Shares should rise from the poorest fifth to the richest (households are lined up poorest first).');
      else st.set(g.G < 0.25 ? 'ok' : g.G < 0.4 ? 'warn' : 'bad', `Gini = ${fmt(g.G, 3)}. ${g.G < 0.01 ? 'Perfect equality: the Lorenz curve is the 45° line.' : 'The further the curve sags below the equality line, the bigger area A and the higher the Gini.'}<small>Gini = 2A because A + B is always 0.5. Canada’s after-tax Gini is roughly 0.3.</small>`);
    }
    draw();
  };

  /* ════════════ drills ════════════ */
  const ext = (sign) => {
    const b = pick([0.5, 1, 2]), d = pick([0.5, 1, 2]), s = b + d, k = pick([5, 10, 15, 20]), e = s * k;
    const Qs = pick([30, 40, 50, 60, 80]), c = pick([10, 20]), a = c + s * Qs;
    return { b, d, s, k, e, Qs, c, a, Ps: a - b * Qs, QE: Qs + sign * k };
  };
  add({ id: 'u12-neg', unit: 'u12', skill: 'neg-externality', label: 'Negative externality', make() {
    const m = ext(-1); const PE = m.a - m.b * m.QE;
    return { kind: 'num', prompt: `Demand is <b>P = ${m.a} − ${m.b}Q</b> and supply (private cost) is <b>P = ${m.c} + ${m.d}Q</b>. Each unit imposes an external cost of <b>$${m.e}</b> on others. Find the market quantity, the efficient quantity, the deadweight loss, and the Pigouvian tax that fixes it.`,
      fields: [{ label: 'Q*', answer: m.Qs, tol: 0.01 }, { label: 'Q_E', answer: m.QE, tol: 0.01 }, { label: 'DWL', answer: 0.5 * m.k * m.e, rel: 0.01, pre: '$' }, { label: 'Tax per unit', answer: m.e, tol: 0.01, pre: '$' }],
      explain: 'Social cost = supply + external cost; efficient where D meets SC. The DWL triangle sits between SC and D from Q<sub>E</sub> to Q*. The Pigouvian tax = the external cost per unit.',
      work: `D = S: ${m.a} − ${m.b}Q = ${m.c} + ${m.d}Q → Q* = ${m.Qs}\nSC = ${m.c + m.e} + ${m.d}Q → ${m.a} − ${m.b}Q = ${m.c + m.e} + ${m.d}Q → Q_E = ${m.QE} (P_E = ${PE})\nDWL = ½ × (${m.Qs} − ${m.QE}) × ${m.e} = ${0.5 * m.k * m.e}\nTax = external cost = $${m.e}` };
  } });
  add({ id: 'u12-pos', unit: 'u12', skill: 'pos-externality', label: 'Positive externality', make() {
    const m = ext(1);
    return { kind: 'num', prompt: `Private demand is <b>P = ${m.a} − ${m.b}Q</b> and supply is <b>P = ${m.c} + ${m.d}Q</b>. Each unit gives <b>$${m.e}</b> of benefit to people outside the market. Find the market quantity, the efficient quantity, the deadweight loss, and the per-unit subsidy that fixes it.`,
      fields: [{ label: 'Q*', answer: m.Qs, tol: 0.01 }, { label: 'Q_E', answer: m.QE, tol: 0.01 }, { label: 'DWL', answer: 0.5 * m.k * m.e, rel: 0.01, pre: '$' }, { label: 'Subsidy per unit', answer: m.e, tol: 0.01, pre: '$' }],
      explain: 'Social benefit = demand + external benefit; efficient where SB meets S (more than the market makes). A subsidy equal to the external benefit — to firms or to consumers — gets there.',
      work: `D = S → Q* = ${m.Qs}\nSB = ${m.a + m.e} − ${m.b}Q → ${m.a + m.e} − ${m.b}Q = ${m.c} + ${m.d}Q → Q_E = ${m.QE}\nDWL = ½ × (${m.QE} − ${m.Qs}) × ${m.e} = ${0.5 * m.k * m.e}\nSubsidy = external benefit = $${m.e}` };
  } });
  add({ id: 'u12-goods', unit: 'u12', skill: 'goods', label: 'Four kinds of goods', make() {
    const G = [['a slice of pizza', 0], ['a pair of jeans', 0], ['a Netflix subscription', 1], ['a members-only golf course on a quiet day', 1], ['satellite radio', 1], ['fish in the open ocean', 2], ['a free public pasture', 2], ['groundwater pumped by nearby farms', 2], ['national defence', 3], ['a lighthouse’s light', 3], ['a city fireworks show', 3], ['basic scientific research findings', 3]];
    const g = pick(G); const names = ['Private good (rival, excludable)', 'Club / quasi-public good (non-rival, excludable)', 'Common property (rival, non-excludable)', 'Public good (non-rival, non-excludable)'];
    return { kind: 'mc', prompt: `Classify <b>${g[0]}</b>.`, options: names, answer: g[1], explain: 'Ask two questions: can people be kept from using it without paying (excludable)? Does one person’s use leave less for others (rival)? Common property is overused; public goods are underprovided (free riders).' };
  } });
  add({ id: 'u12-policy', unit: 'u12', skill: 'ext-policy', label: 'Fixes and the Coase theorem', make() {
    return pick([
      () => mcq('A Pigouvian tax on a good with a negative externality should be set equal to…', 'the external cost per unit at the efficient quantity', ['the market price', 'the private marginal cost', 'whatever raises the most revenue'], 'The tax makes the private cost equal the social cost, so the market chooses Q<sub>E</sub>.'),
      () => mcq('Which policy would NOT help correct a positive externality?', 'A tax on the good', ['A subsidy to producers', 'A subsidy to consumers', 'The government producing the good'], 'Positive externality → too little; a tax would make it even less. Mang’s three fixes are subsidies to firms, subsidies to consumers, and government production.'),
      () => mcq('The Coase theorem says that if transactions costs are low…', 'private bargaining reaches the efficient outcome, whoever holds the property rights', ['the government must impose a Pigouvian tax', 'whoever holds the property rights will get the efficient outcome only if they are the polluter', 'pollution will fall to zero'], 'Property rights decide who pays whom, not the efficient amount. High transactions costs (many parties) break it.'),
      () => mcq('Why is the efficient amount of pollution usually not zero?', 'Beyond some point the marginal cost of further reduction exceeds its marginal benefit', ['Polluters have property rights', 'Pollution has no social cost', 'Firms are price takers'], 'Reduce pollution until MB of reduction = MC of reduction (Textbook).'),
      () => mcq('Cap-and-trade differs from a Pigouvian tax because it…', 'fixes the total quantity of emissions and lets the permit price adjust', ['fixes the price of emissions and lets the quantity adjust', 'requires every firm to install the same equipment', 'is a command-and-control policy'], 'Tax = set the price; cap-and-trade = set the quantity. Both are market-based.'),
      () => mcq('When the government enforces product standards, it mainly corrects…', 'incomplete information, raising demand and total surplus', ['a negative externality', 'market power', 'the free-rider problem'], 'Mang slide 18: standards reduce uncertainty, so demand rises.'),
      () => mcq('Which pair is correct?', 'Common property → overused; public good → underprovided', ['Common property → underprovided; public good → overused', 'Both are excludable', 'Both are rival'], 'Common property is rival (tragedy of the commons); public goods are non-rival (free riders).')
    ])();
  } });
  add({ id: 'u12-public', unit: 'u12', skill: 'public-good-q', label: 'Public good quantity', make() {
    const a1 = pick([14, 16, 18, 20]), a2 = pick([6, 8, 10, 12]), mc = pick([6, 8, 10]);
    /* both positive at the answer: Q = a1 + a2 − mc (slopes 0.5 each → sum slope 1) */
    let Q = a1 + a2 - mc; if (a2 - 0.5 * Q <= 0) Q = 2 * (a1 - mc);
    return { kind: 'num', prompt: `Two neighbours value a shared snow-clearing service (hours per month). Ana: <b>P = ${a1} − 0.5Q</b>. Bo: <b>P = ${a2} − 0.5Q</b> (zero beyond ${2 * a2} hours). It costs <b>$${mc}</b> an hour. Find the efficient number of hours, and how many Ana would buy on her own.`,
      fields: [{ label: 'Efficient hours', answer: Q, rel: 0.01 }, { label: 'Ana alone', answer: Math.max(0, 2 * (a1 - mc)), tol: 0.01 }],
      explain: 'Public good → add willingness to pay vertically (add the prices), then set the sum equal to MC. Check whether the lower curve is still positive at your answer.',
      work: `Sum (both positive): (${a1} + ${a2}) − Q = ${a1 + a2} − Q\n${a1 + a2} − Q = ${mc} → Q = ${a1 + a2 - mc}${Q !== a1 + a2 - mc ? `\n…but Bo’s value is 0 beyond ${2 * a2}, so use Ana alone: ${a1} − 0.5Q = ${mc} → Q = ${Q}` : ''}\nAna alone: ${a1} − 0.5Q = ${mc} → Q = ${2 * (a1 - mc)}` };
  } });
  add({ id: 'u12-vote', unit: 'u12', skill: 'voting', label: 'Voting paradox', make() {
    const O = pick([['Hospital', 'School', 'Rink'], ['Park', 'Library', 'Pool'], ['Transit', 'Roads', 'Bike lanes']]);
    const V = ['Voter 1', 'Voter 2', 'Voter 3'];
    const ranks = V.map(() => shuffle([0, 1, 2]));     /* ranks[v] = order of options, best first */
    const pref = (v, x, y) => ranks[v].indexOf(x) < ranks[v].indexOf(y);
    const win = (x, y) => [0, 1, 2].filter(v => pref(v, x, y)).length >= 2 ? x : y;
    const w01 = win(0, 1), w12 = win(1, 2), w02 = win(0, 2);
    const cyc = (w01 === 0 && w12 === 1 && w02 === 2) || (w01 === 1 && w12 === 2 && w02 === 0);
    const tbl = '<div class="table-wrap"><table><tr><th></th>' + O.map(o => `<th>${o}</th>`).join('') + '</tr>' + V.map((v, i) => `<tr><td>${v}</td>${O.map((_, j) => `<td>${['1st', '2nd', '3rd'][ranks[i].indexOf(j)]}</td>`).join('')}</tr>`).join('') + '</table></div>';
    return { kind: 'select', prompt: 'Three voters rank three projects:' + tbl + 'Find the winner of each two-way vote, then say whether there is a voting paradox (a cycle).',
      fields: [{ label: `${O[0]} vs ${O[1]}`, options: [O[0], O[1]], answer: w01 === 0 ? 0 : 1 }, { label: `${O[1]} vs ${O[2]}`, options: [O[1], O[2]], answer: w12 === 1 ? 0 : 1 }, { label: `${O[0]} vs ${O[2]}`, options: [O[0], O[2]], answer: w02 === 0 ? 0 : 1 },
        { label: 'Voting paradox?', options: ['Yes: the winners cycle', 'No: one option beats both others'], answer: cyc ? 0 : 1 }],
      explain: 'For each pair, each voter picks whichever of the two they rank higher; 2 of 3 wins. If A beats B, B beats C and C beats A, majority voting has no stable winner (Mang Lesson 12.3; Arrow impossibility theorem).' };
  } });
  add({ id: 'u12-median', unit: 'u12', skill: 'median-voter', label: 'Median voter', make() {
    const n = pick([5, 7]); const v = Array.from({ length: n }, () => rint(0, 20)).sort((a, b) => a - b);
    return { kind: 'num', prompt: `${n} voters’ preferred spending on a program ($ millions): <b>${v.join(', ')}</b>. What does the median voter theorem predict a majority vote will choose?`,
      fields: [{ label: 'Spending ($M)', answer: v[(n - 1) / 2], tol: 0.01 }],
      explain: 'Line voters up and take the middle one, not the average. Any proposal above the median loses the median voter and everyone below; any below loses the median voter and everyone above.',
      work: `Sorted: ${v.join(', ')} → middle (#${(n + 1) / 2}) = ${v[(n - 1) / 2]}   (average would be ${fmt(v.reduce((a, b) => a + b, 0) / n, 2)})` };
  } });
  add({ id: 'u12-taxrate', unit: 'u12', skill: 'tax-rates', label: 'Marginal & average tax', make() {
    const inc = rint(30, 300) * 1000;
    /* Hubbard Table 15.2: 2024 federal brackets for a single taxpayer */
    const br = [[55867, 0.15], [111733, 0.205], [173205, 0.26], [246752, 0.29], [Infinity, 0.33]];
    let tax = 0, prev = 0, marg = 0;
    br.forEach(([top, r]) => { if (inc > prev) { tax += (Math.min(inc, top) - prev) * r; marg = r; } prev = top; });
    return { kind: 'num', prompt: `Hubbard’s 2024 federal brackets (Table 15.2): 15% up to $55,867; 20.5% to $111,733; 26% to $173,205; 29% to $246,752; 33% above. Ignoring deductions, for taxable income of <b>${money(inc, 0)}</b>, find the federal tax, the marginal rate and the average rate (in %).`,
      fields: [{ label: 'Total tax', answer: tax, tol: 1.5, pre: '$' }, { label: 'Marginal rate %', answer: marg * 100, tol: 0.01 }, { label: 'Average rate %', answer: tax / inc * 100, tol: 0.06 }],
      explain: 'Each rate applies only to the income inside its bracket. Marginal = the rate on the last dollar; average = total tax ÷ income (always below the marginal rate in a progressive system).',
      work: br.map(([top, r], i) => { const lo = i ? br[i - 1][0] : 0; const amt = Math.max(0, Math.min(inc, top) - lo); return amt ? `${(r * 100).toFixed(1)}% × ${fmt(amt, 0)} = ${fmt(amt * r, 2)}` : ''; }).filter(Boolean).join('\n') + `\nTotal = ${fmt(tax, 2)} · marginal ${(marg * 100).toFixed(1)}% · average ${fmt(tax / inc * 100, 2)}%` };
  } });
  add({ id: 'u12-burden', unit: 'u12', skill: 'excess-burden', label: 'Excess burden', make() {
    const a = pick([80, 90, 100, 120]), c = pick([10, 20]), t = pick([4, 6, 8, 10, 12]);
    const Q0 = (a - c) / 2, Qt = (a - c - t) / 2, Pc = a - Qt;
    return { kind: 'num', prompt: `Demand is <b>P = ${a} − Q</b> and supply is <b>P = ${c} + Q</b>. A tax of <b>$${t}</b> per unit is imposed. Find the new quantity, the price buyers pay, the revenue and the excess burden.`,
      fields: [{ label: 'Q with tax', answer: Qt, tol: 0.01 }, { label: 'P buyers pay', answer: Pc, tol: 0.01, pre: '$' }, { label: 'Revenue', answer: t * Qt, tol: 0.01, pre: '$' }, { label: 'Excess burden', answer: 0.5 * t * (Q0 - Qt), tol: 0.01, pre: '$' }],
      explain: 'Shift supply up by the tax, find the new Q, read P<sub>C</sub> off demand (P<sub>S</sub> = P<sub>C</sub> − tax). Excess burden = ½ × tax × the drop in Q.',
      work: `No tax: ${a} − Q = ${c} + Q → Q = ${Q0}\nTax: ${a} − Q = ${c + t} + Q → Q = ${Qt}; P_C = ${Pc}, P_S = ${Pc - t}\nRevenue = ${t} × ${Qt} = ${t * Qt}\nExcess burden = ½ × ${t} × (${Q0} − ${Qt}) = ${0.5 * t * (Q0 - Qt)}` };
  } });
  add({ id: 'u12-incidence', unit: 'u12', skill: 'tax-incidence', label: 'Incidence & regressivity', make() {
    return pick([
      () => mcq('Demand for insulin is very inelastic and supply is elastic. Who bears most of a tax on insulin?', 'Buyers', ['Sellers', 'It is split evenly', 'Whoever the law says must pay'], 'The less elastic side can’t escape the tax, so it bears more. Legal incidence doesn’t matter.'),
      () => mcq('For a given supply curve, a tax’s excess burden is larger when demand is…', 'more elastic', ['less elastic', 'perfectly inelastic', 'unaffected by elasticity'], 'More elastic → quantity falls more → more lost trades (Hubbard Solved Problem 15.1).'),
      () => mcq('Doubling a per-unit tax (with linear supply and demand) multiplies the excess burden by about…', '4', ['2', '1', '0.5'], 'Both the height (the tax) and the base (the drop in Q) of the triangle double.'),
      () => {
        const i1 = rint(3, 5) * 10000, s1 = i1 - rint(0, 2) * 1000, i2 = rint(15, 25) * 10000, s2 = Math.round(i2 * pick([0.5, 0.55, 0.6]) / 1000) * 1000;
        const r1 = 13 * s1 / i1, r2 = 13 * s2 / i2;
        return mcq(`A 13% HST. Household A earns ${money(i1, 0)} and spends ${money(s1, 0)}; Household B earns ${money(i2, 0)} and spends ${money(s2, 0)}. The HST takes ${fmt(r1, 1)}% of A’s income and ${fmt(r2, 1)}% of B’s. So the HST is…`, 'regressive', ['progressive', 'proportional', 'impossible to classify'], 'Compare the share of income, not the dollars: the lower-income household pays the larger share → regressive.');
      },
      () => mcq('A tax is progressive if…', 'higher-income people pay a larger share of their income in tax', ['higher-income people pay more dollars in tax', 'everyone pays the same rate', 'it is collected by the federal government'], 'Progressive/regressive is about the share of income.')
    ])();
  } });
  add({ id: 'u12-gini', unit: 'u12', skill: 'gini', label: 'Lorenz & Gini', make() {
    let sh; do { const cuts = shuffle(Array.from({ length: 60 }, (_, i) => i + 2)).slice(0, 4).sort((x, y) => x - y); sh = [0].concat(cuts, [100]).slice(1).map((v, i, arr) => v - ([0].concat(cuts))[i]).sort((x, y) => x - y); } while (sh[0] < 2 || sh[4] > 70);
    const g = giniOf(sh); const cum = sh.reduce((a, s) => (a.push((a.length ? a[a.length - 1] : 0) + s), a), []);
    return { kind: 'num', prompt: `Income shares by fifth (poorest to richest): <b>${sh.join('%, ')}%</b>. Find the cumulative share of the poorest 60%, area B under the Lorenz curve, and the Gini coefficient.`,
      fields: [{ label: 'Poorest 60% earn (%)', answer: cum[2], tol: 0.01 }, { label: 'Area B', answer: g.B, tol: 0.0015 }, { label: 'Gini', answer: g.G, tol: 0.003 }],
      explain: 'Accumulate the shares first. B = five trapezoids of width 0.2; A = 0.5 − B; Gini = A ÷ 0.5 = 2A.',
      work: `Cumulative: ${cum.join(', ')}\nB = 0.2 × [${cum.map((c, i) => `(${(i ? cum[i - 1] : 0) / 100}+${c / 100})/2`).join(' + ')}] = ${fmt(g.B, 4)}\nA = 0.5 − ${fmt(g.B, 4)} = ${fmt(g.A, 4)} → Gini = ${fmt(g.G, 3)}` };
  } });
})();
