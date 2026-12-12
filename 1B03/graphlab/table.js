/* 1B03 Graph Lab — "Build it from a table": type or paste a short-run cost table (FC + rows of labour,
 * output and variable or total cost). The lab computes MPL, APL, TC, MC, AVC, AFC and ATC, draws the
 * per-unit, total and product curves from the points, adds an optional market price (profit box,
 * shutdown and break-even prices), and has a practice mode that checks the columns you fill in. */
(function () {
  'use strict';
  const GL = window.GL;
  const { el, fmt, money } = GL;
  const labs = GL.labs = GL.labs || {};

  /* ── presets ── */
  const PRESETS = {
    mine: { name: 'Example: FC $5,000, 6 workers', FC: 5000, zero: false, price: null,
      rows: [[1, 10, 2000], [2, 25, 6000], [3, 45, 9000], [4, 58, 12000], [5, 65, 15000], [6, 70, 18000]] },
    u7lec: { name: 'Mang Unit 7 lecture (wage $30, P = $10)', FC: 500, zero: false, price: 10,
      rows: [[10, 100, 300], [20, 240, 600], [30, 300, 900], [40, 320, 1200]] },
    u7: { name: 'Mang Unit 7 slides (wage $20, materials $50/unit, P = $55)', FC: 400, zero: false, price: 55, zoom: true,
      rows: [[8, 104, 5360], [10, 160, 8200], [15, 204, 10500], [20, 234, 12100], [30, 270, 14100], [45, 315, 16650]] },
    u8: { name: 'Mang Unit 8 (FC $10, P = $20)', FC: 10, zero: true, price: 20,
      rows: [[null, 1, 10], [null, 2, 15], [null, 3, 25], [null, 4, 40], [null, 5, 60], [null, 6, 90]] },
    ebba: { name: 'Hubbard Table 9.2 (Ebba Kantzen’s pizzas)', FC: 800, zero: true, price: null,
      rows: [[1, 200, 650], [2, 450, 1300], [3, 550, 1950], [4, 600, 2600], [5, 625, 3250], [6, 640, 3900]] }
  };

  /* ── maths ── */
  const num = s => {
    if (s == null) return NaN;
    let t = String(s).trim();
    if (!t) return NaN;
    const neg = /^\(.*\)$/.test(t) || /^[−-]/.test(t);
    t = t.replace(/[()$,\s−-]/g, '').replace(/^\+/, '');
    const v = parseFloat(t);
    return isFinite(v) ? (neg ? -v : v) : NaN;
  };
  /* monotone cubic (Fritsch–Carlson): smooth through the points without overshooting them */
  function interp(pts, smooth) {
    const n = pts.length, X = pts.map(p => p[0]), Y = pts.map(p => p[1]);
    if (n < 2) return x => (n === 1 && Math.abs(x - X[0]) < 1e-9 ? Y[0] : NaN);
    const d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
    }
    return x => {
      if (x < X[0] - 1e-9 || x > X[n - 1] + 1e-9) return NaN;
      let i = 0; while (i < n - 2 && x > X[i + 1]) i++;
      const h = X[i + 1] - X[i], t = (x - X[i]) / h;
      if (!smooth) return Y[i] + (Y[i + 1] - Y[i]) * t;
      const t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * Y[i + 1] + (t3 - t2) * h * m[i + 1];
    };
  }
  const niceMax = v => {
    if (!(v > 0)) return 10;
    const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 1.2 ? 1.2 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10) * p;
  };

  /* columns the student can fill in practice mode */
  const CALC = [['MPL', 'MPL', 'ΔQ ÷ ΔL'], ['APL', 'APL', 'Q ÷ L'], ['MC', 'MC', 'ΔTC ÷ ΔQ'], ['AVC', 'AVC', 'VC ÷ Q'], ['AFC', 'AFC', 'FC ÷ Q'], ['ATC', 'ATC', 'TC ÷ Q']];

  labs.table = function (host) {
    let FC = 5000, zero = false, rows = [], view = 'unit', mcAt = 'mid', smooth = false, dp = 0, zoom = false;
    const show = { MC: true, AVC: true, ATC: true, AFC: true };
    let priceOn = false, P = 0, practice = false, checked = false, revealed = false;
    let guess = {};   /* practice entries: guess[rowIndex][col] = string */

    const card = GL.labCard(host, 'Build the cost curves from a table', 'Unit 7–8');
    /* plots: per-unit / totals use one plot; product view uses two stacked plots */
    const pU = new GL.Plot(card.plotHost, { x: [0, 100], y: [0, 100], w: 640, h: 420 });
    const prodWrap = el('div', { style: 'display:none' }); card.plotHost.append(prodWrap);
    const pT = new GL.Plot(prodWrap, { x: [0, 10], y: [0, 100], w: 640, h: 250, xlabel: 'Labour (L)', ylabel: 'Output', title: 'Total product (TP)' });
    const pM = new GL.Plot(prodWrap, { x: [0, 10], y: [0, 10], w: 640, h: 250, xlabel: 'Labour (L)', ylabel: 'Output per worker', title: 'Marginal and average product' });
    const legendHost = el('div'); card.plotHost.append(legendHost);
    const note = el('p', { class: 'gl-tnote' }); card.plotHost.append(note);

    /* ── side controls ── */
    const c0 = GL.ctrl(card.side, 'Start from');
    const pre = el('select', { class: 'gl-select', 'aria-label': 'Load an example table' },
      [el('option', { value: '', text: 'Load an example…' })].concat(Object.keys(PRESETS).map(k => el('option', { value: k, text: PRESETS[k].name }))));
    pre.addEventListener('change', () => { if (pre.value) load(PRESETS[pre.value]); pre.value = ''; });
    c0.append(pre);
    const c1 = GL.ctrl(card.side, 'Graph');
    GL.seg(c1, [['unit', 'Per-unit costs'], ['total', 'Total costs'], ['prod', 'Product']], view, v => { view = v; draw(); });
    const tg = el('div', { class: 'gl-toggles', style: 'margin-top:8px' }); c1.append(tg);
    const tgl = {};
    ['MC', 'AVC', 'ATC', 'AFC'].forEach(k => { tgl[k] = GL.toggle(tg, k, show[k], v => { show[k] = v; draw(); }); });
    GL.toggle(tg, 'Smooth curves through the points', smooth, v => { smooth = v; draw(); });
    const zTg = GL.toggle(tg, 'Zoom the $ axis to MC, AVC and ATC', zoom, v => { zoom = v; draw(); });
    const c1b = el('div', { style: 'margin-top:8px' }); c1.append(c1b);
    c1b.append(el('p', { class: 'gl-ctrl-sub', text: 'Plot marginal values (MC, MPL) at' }));
    GL.seg(c1b, [['mid', 'Midpoint of the interval'], ['end', 'End of the interval']], mcAt, v => { mcAt = v; draw(); });
    const c2 = GL.ctrl(card.side, 'Market price (Unit 8)');
    const pTog = GL.toggle(c2, 'Add a price line: P = MR', priceOn, v => { priceOn = v; if (v && !(P > 0)) P = suggestP(); pInp.value = P ? String(P) : ''; draw(); });
    const pRow = el('label', { class: 'gl-inrow' }, [el('span', { text: 'P = $' })]);
    const pInp = el('input', { type: 'text', inputmode: 'decimal', class: 'gl-num', 'aria-label': 'Market price' });
    pInp.addEventListener('input', () => { const v = num(pInp.value); if (v >= 0) { P = v; if (!priceOn) { priceOn = true; pTog.set(true); } draw(); } });
    pRow.append(pInp); c2.append(pRow);
    const st = GL.status(card.side);

    /* ── the table ── */
    const below = el('div', { class: 'gl-tbelow' }); card.card.append(below);
    const bar = el('div', { class: 'gl-tbar' }); below.append(bar);
    const fcLab = el('label', { class: 'gl-inrow' }, [el('span', { html: '<strong>Fixed cost FC</strong> = $' })]);
    const fcInp = el('input', { type: 'text', inputmode: 'decimal', class: 'gl-num', 'aria-label': 'Fixed cost' });
    fcInp.addEventListener('input', () => { const v = num(fcInp.value); if (v >= 0) { FC = v; rows.forEach(r => syncTC(r, 'VC')); soft(); } });
    fcLab.append(fcInp); bar.append(fcLab);
    const zTog = GL.toggle(bar, 'Start from a zero row (L = 0, Q = 0, VC = $0)', zero, v => { zero = v; refresh(); });
    const btns = el('div', { class: 'gl-btnrow' }); bar.append(btns);
    const addB = el('button', { type: 'button', class: 'gl-btn', text: '+ Add row' });
    const delB = el('button', { type: 'button', class: 'gl-btn', text: '− Remove last row' });
    const clrB = el('button', { type: 'button', class: 'gl-btn ghost', text: 'Clear' });
    const pasteB = el('button', { type: 'button', class: 'gl-btn', text: 'Paste a table…' });
    btns.append(addB, delB, clrB, pasteB);
    addB.onclick = () => { const last = rows[rows.length - 1]; rows.push({ L: last && isFinite(last.L) ? String(last.L + 1) : '', Q: '', VC: '', TC: '' }); renderTable(); draw(); focusRow(rows.length - 1); };
    delB.onclick = () => { if (rows.length) { rows.pop(); refresh(); } };
    clrB.onclick = () => { rows = [{ L: '', Q: '', VC: '', TC: '' }]; FC = 0; fcInp.value = ''; guess = {}; checked = revealed = false; refresh(); };

    const pasteBox = el('div', { class: 'gl-paste', style: 'display:none' });
    const ta = el('textarea', { rows: 6, placeholder: 'Copy the cells from Google Sheets or Excel (with the header row) and paste them here.\nColumns it understands: Fixed cost, Labour/Workers, Output/Quantity, Variable cost, Total cost. Computed columns are ignored.', 'aria-label': 'Paste a table' });
    const goB = el('button', { type: 'button', class: 'gl-btn primary', text: 'Load the pasted table' });
    const pMsg = el('span', { class: 'gl-pmsg' });
    pasteBox.append(ta, el('div', { class: 'gl-btnrow' }, [goB, pMsg]));
    below.append(pasteBox);
    pasteB.onclick = () => { pasteBox.style.display = pasteBox.style.display === 'none' ? '' : 'none'; if (pasteBox.style.display === '') ta.focus(); };
    goB.onclick = () => { const r = parsePaste(ta.value); pMsg.textContent = r.msg; pMsg.className = 'gl-pmsg ' + (r.ok ? 'ok' : 'bad'); if (r.ok) { load(r.data); pasteBox.style.display = 'none'; } };

    const pbar = el('div', { class: 'gl-tbar' }); below.append(pbar);
    const prTog = GL.toggle(pbar, '<strong>Practice:</strong> I’ll fill in MPL, APL, MC, AVC, AFC and ATC myself', practice, v => { practice = v; checked = revealed = false; refresh(); });
    const pbtns = el('div', { class: 'gl-btnrow' }); pbar.append(pbtns);
    const chkB = el('button', { type: 'button', class: 'gl-btn primary', text: 'Check my answers' });
    const revB = el('button', { type: 'button', class: 'gl-btn', text: 'Show the answers' });
    pbtns.append(chkB, revB);
    chkB.onclick = () => { checked = true; renderTable(); draw(); };
    revB.onclick = () => { revealed = true; checked = true; renderTable(); draw(); };
    const rnd = el('div', { class: 'gl-inrow' }); pbar.append(rnd);
    rnd.append(el('span', { text: 'Round money to' }));
    const dpSeg = GL.seg(rnd, [['0', '$1'], ['2', '$0.01']], String(dp), v => { dp = +v; renderTable(); draw(); });

    const twrap = el('div', { class: 'gl-twrap' }); below.append(twrap);
    const tbl = el('table', { class: 'gl-ttab' }); twrap.append(tbl);
    const tmsg = el('p', { class: 'gl-tnote' }); below.append(tmsg);

    /* ── data ── */
    function load(d) {
      FC = d.FC; zero = !!d.zero; zTog.set(zero); zoom = !!d.zoom; zTg.set(zoom);
      rows = d.rows.map(r => ({ L: r[0] == null ? '' : String(r[0]), Q: String(r[1]), VC: r[2] == null ? '' : String(r[2]), TC: r[3] == null ? '' : String(r[3]) }));
      rows.forEach(r => syncTC(r, r.VC !== '' ? 'VC' : 'TC'));
      fcInp.value = String(FC);
      if (d.price != null) { P = d.price; priceOn = true; } else { priceOn = false; }
      pTog.set(priceOn); pInp.value = priceOn ? String(P) : '';
      guess = {}; checked = revealed = false;
      /* round to cents when the per-unit costs are small (Mang shows $50.71, not $51) */
      const per = compute().R.flatMap(r => [r.MC, r.AVC, r.ATC]).filter(isFinite);
      dp = per.length && Math.min(...per) < 100 ? 2 : 0; dpSeg.set(String(dp));
      refresh();
    }
    /* keep VC and TC consistent: TC = FC + VC */
    function syncTC(r, from) {
      const v = num(r[from]);
      if (from === 'VC') r.TC = isFinite(v) ? String(+(v + FC).toFixed(6)) : '';
      else r.VC = isFinite(v) ? String(+(v - FC).toFixed(6)) : '';
    }
    function compute() {
      const R = [];
      if (zero) R.push({ L: 0, Q: 0, VC: 0, origin: true });
      rows.forEach((r, i) => R.push({ L: num(r.L), Q: num(r.Q), VC: num(r.VC), src: i }));
      const warn = [];
      R.forEach(r => {
        r.TC = isFinite(r.VC) ? FC + r.VC : NaN;
        r.AVC = r.Q > 0 && isFinite(r.VC) ? r.VC / r.Q : NaN;
        r.AFC = r.Q > 0 ? FC / r.Q : NaN;
        r.ATC = r.Q > 0 && isFinite(r.TC) ? r.TC / r.Q : NaN;
        r.APL = r.L > 0 && isFinite(r.Q) ? r.Q / r.L : NaN;
        r.MC = r.MPL = NaN;
      });
      for (let i = 1; i < R.length; i++) {
        const a = R[i - 1], b = R[i], dQ = b.Q - a.Q, dL = b.L - a.L;
        if (isFinite(dQ) && dQ > 0 && isFinite(b.TC) && isFinite(a.TC)) b.MC = (b.TC - a.TC) / dQ;
        if (isFinite(dL) && dL > 0 && isFinite(dQ)) b.MPL = dQ / dL;
        if (isFinite(dQ) && dQ <= 0) warn.push(`Row ${rowNo(b)}: output must rise from one row to the next (it goes ${fmt(a.Q, 2)} → ${fmt(b.Q, 2)}), so MC can’t be computed there.`);
        if (isFinite(b.VC) && isFinite(a.VC) && b.VC < a.VC) warn.push(`Row ${rowNo(b)}: variable cost falls (${money(a.VC, 0)} → ${money(b.VC, 0)}); producing more should never cost less.`);
      }
      return { R, warn };
    }
    const rowNo = r => (r.origin ? 0 : r.src + 1);
    const fmtC = (k, v) => !isFinite(v) ? '' : (k === 'MPL' || k === 'APL') ? fmt(v, 2) : money(v, dp);
    const near = (want, got) => Math.abs(want - got) <= Math.max(dp ? 0.011 : 0.51, Math.abs(want) * 0.005);
    /* the value of a computed column the graph should use: the student's own entry in practice mode */
    function val(r, k, i) {
      if (!practice || revealed || r.origin) return r[k];
      const g = guess[r.src] && guess[r.src][k]; const v = num(g);
      return isFinite(v) ? v : NaN;
    }
    function suggestP() {
      const { R } = compute(); const a = R.map(r => r.ATC).filter(isFinite);
      return a.length ? Math.round(Math.max(...a) * 0.8) : 10;
    }

    /* ── table rendering ── */
    function renderTable() {
      const { R, warn } = compute();
      const head = ['', 'Labour L', 'Output Q', 'Variable cost VC', 'Total cost TC'].concat(CALC.map(c => `${c[1]}<small>${c[2]}</small>`));
      if (priceOn && P > 0) head.push('Profit<small>P × Q − TC</small>');
      tbl.innerHTML = '';
      const thead = el('thead'); thead.append(el('tr', {}, head.map((h, j) => el('th', { html: h, class: j >= 5 && j < 11 ? 'calc' : '' }))));
      tbl.append(thead);
      const tb = el('tbody'); tbl.append(tb);
      let right = 0, total = 0;
      const best = priceOn && P > 0 ? decide(R) : null;
      R.forEach((r, i) => {
        const tr = el('tr', { class: (r.origin ? 'origin ' : '') + (best && best.row === r && !best.shut ? 'best' : '') });
        tr.append(el('td', { class: 'rn', text: r.origin ? '0' : String(r.src + 1) }));
        ['L', 'Q', 'VC', 'TC'].forEach(k => {
          const td = el('td');
          if (r.origin) td.textContent = k === 'TC' ? money(FC, dp) : (k === 'VC' ? money(0, dp) : '0');
          else {
            const inp = el('input', { type: 'text', inputmode: 'decimal', class: 'gl-num', value: rows[r.src][k], 'aria-label': `Row ${r.src + 1} ${k}` });
            inp.addEventListener('input', () => {
              rows[r.src][k] = inp.value;
              if (k === 'VC' || k === 'TC') { syncTC(rows[r.src], k); const other = tr.querySelector(`input[data-k="${k === 'VC' ? 'TC' : 'VC'}"]`); if (other) other.value = rows[r.src][k === 'VC' ? 'TC' : 'VC']; }
              soft();
            });
            inp.dataset.k = k; td.append(inp);
          }
          tr.append(td);
        });
        CALC.forEach(([k]) => {
          const td = el('td', { class: 'calc' });
          const want = r[k];
          if (practice && !revealed && !r.origin && isFinite(want)) {
            const gi = r.src; guess[gi] = guess[gi] || {};
            const inp = el('input', { type: 'text', inputmode: 'decimal', class: 'gl-num', value: guess[gi][k] || '', 'aria-label': `Row ${r.src + 1} ${k}`, placeholder: '?' });
            inp.addEventListener('input', () => { guess[gi][k] = inp.value; td.classList.remove('ok', 'bad'); soft(true); });
            td.append(inp);
            if (checked) {
              total++;
              const got = num(guess[gi][k]);
              if (isFinite(got) && near(want, got)) { td.classList.add('ok'); right++; } else td.classList.add('bad');
            }
          } else td.textContent = fmtC(k, want);
          tr.append(td);
        });
        if (priceOn && P > 0) tr.append(el('td', { class: 'calc', text: isFinite(r.TC) && isFinite(r.Q) ? money(P * r.Q - r.TC, dp) : '' }));
        tb.append(tr);
      });
      const msgs = warn.slice();
      if (practice && checked && !revealed) msgs.unshift(`<strong>${right} of ${total}</strong> correct.${right < total ? ' Red cells are off (rounding to the nearest ' + (dp ? 'cent' : 'dollar') + ' is fine). Fix them, or press “Show the answers”.' : ' All right!'}`);
      if (!practice) msgs.push('Edit any white cell. VC and TC stay linked (TC = FC + VC). Marginal values compare each row with the one above it' + (zero ? ' (row 0 is the zero row).' : '; the first row has none unless you add a zero row.'));
      tmsg.innerHTML = msgs.join('<br>');
    }
    let tmr = null;
    /* after typing: redraw the graph now, re-render the table after a pause (keeps the cursor where it is) */
    function soft(keepGuess) {
      draw();
      clearTimeout(tmr);
      tmr = setTimeout(() => { const a = document.activeElement, pos = a && a.selectionStart; const key = a && a.getAttribute('aria-label'); renderTable(); if (key) { const n = tbl.querySelector(`input[aria-label="${key}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } } }, 700);
    }
    function focusRow(i) { const n = tbl.querySelector(`input[aria-label="Row ${i + 1} L"]`) || tbl.querySelector(`input[aria-label="Row ${i + 1} Q"]`); if (n) n.focus(); }
    function refresh() { renderTable(); draw(); }

    /* ── Unit 8 decision on a discrete table ── */
    function decide(R) {
      const ok = R.filter(r => isFinite(r.Q) && isFinite(r.TC));
      if (!ok.length) return null;
      let best = null;
      /* ties go to the larger output: the last unit's MC equals P, so producing it is the MR = MC choice */
      ok.forEach(r => { const pi = P * r.Q - r.TC; if (r.Q > 0 && (!best || pi >= best.pi - 1e-9)) best = { row: r, pi }; });
      if (!best) return null;
      const avc = ok.filter(r => isFinite(r.AVC)), atc = ok.filter(r => isFinite(r.ATC));
      const minAVC = avc.reduce((m, r) => (!m || r.AVC < m.AVC ? r : m), null), minATC = atc.reduce((m, r) => (!m || r.ATC < m.ATC ? r : m), null);
      const shut = best.pi < -FC - 1e-9;          /* operating loses more than shutting down (FC) */
      return { row: best.row, pi: best.pi, shut, minAVC, minATC };
    }

    /* ── graph ── */
    function draw() {
      const { R } = compute();
      const pts = R.map((r, i) => ({ r, i })).filter(o => isFinite(o.r.Q) && o.r.Q >= 0);
      const items = [];
      pU.wrap.style.display = view === 'prod' ? 'none' : ''; prodWrap.style.display = view === 'prod' ? '' : 'none';
      [['MC', 'AVC', 'ATC', 'AFC']].flat().forEach(k => tgl[k].el.style.display = view === 'unit' ? '' : 'none');
      legendHost.innerHTML = '';
      const midX = (a, b) => mcAt === 'mid' ? (a + b) / 2 : b;
      if (view === 'unit') {
        const series = {};
        const add = (k, cls, list) => { if (show[k] && list.length) series[k] = { cls, list }; };
        add('ATC', 'c-atc', pts.filter(o => o.r.Q > 0).map(o => [o.r.Q, val(o.r, 'ATC', o.i)]).filter(p => isFinite(p[1])));
        add('AVC', 'c-avc', pts.filter(o => o.r.Q > 0).map(o => [o.r.Q, val(o.r, 'AVC', o.i)]).filter(p => isFinite(p[1])));
        add('AFC', 'c-afc', pts.filter(o => o.r.Q > 0).map(o => [o.r.Q, val(o.r, 'AFC', o.i)]).filter(p => isFinite(p[1])));
        const mc = [];
        for (let j = 1; j < pts.length; j++) { const a = pts[j - 1].r, b = pts[j].r, v = val(b, 'MC', pts[j].i); if (isFinite(v) && b.Q > a.Q) mc.push([midX(a.Q, b.Q), v]); }
        add('MC', 'c-mc', mc);
        const all = Object.values(series).flatMap(s => s.list);
        const qMax = Math.max(1, ...pts.map(o => o.r.Q));
        const dec = priceOn && P > 0 ? decide(R) : null;
        let y0 = 0, yTop = niceMax(Math.max(1, ...all.map(p => p[1]), priceOn ? P : 0) * 1.12);
        if (zoom) {
          /* fit the axis to MC, AVC, ATC (and P); AFC may drop below the frame */
          const core = ['MC', 'AVC', 'ATC'].filter(k => series[k]).flatMap(k => series[k].list.map(p => p[1])).concat(priceOn && P > 0 ? [P] : []);
          if (core.length) {
            const lo = Math.min(...core), hi = Math.max(...core), pad = Math.max((hi - lo) * 0.15, hi * 0.01);
            const step = niceMax((hi - lo + 2 * pad) / 5) / 2;
            y0 = Math.max(0, Math.floor((lo - pad) / step) * step); yTop = Math.ceil((hi + pad) / step) * step;
          }
        }
        pU.setRange([0, niceMax(qMax * 1.08)], [y0, yTop]); pU.clear();
        if (dec && !dec.shut) {
          const r = dec.row, a = val(r, 'ATC', R.indexOf(r));
          if (isFinite(a) && r.Q > 0) pU.rect(0, Math.max(pU.o.y[0], Math.min(P, a)), r.Q, Math.max(P, a), { cls: P >= a ? 'f-profit' : 'f-loss', label: (P >= a ? 'profit ' : 'loss ') + money(Math.abs((P - a) * r.Q), 0) });
        }
        Object.entries(series).forEach(([k, s]) => {
          const f = interp(s.list.sort((x, y) => x[0] - y[0]), smooth);
          if (s.list.length > 1) pU.fn(f, { cls: s.cls + (k === 'AFC' ? ' thin' : ''), from: s.list[0][0], to: s.list[s.list.length - 1][0], label: k, n: 300 });
          s.list.forEach(p => pU.dot(p[0], p[1], { cls: s.cls, r: 4 }));
          if (s.list.length === 1) pU.text(s.list[0][0], s.list[0][1], k, { cls: 'gl-clab ' + s.cls, dx: 6, dy: -7 });
        });
        if (checked && practice && !revealed) {
          /* overlay the correct curves, faint, so wrong entries stand out */
          const ok = (k, list) => { if (show[k] && list.length > 1) pU.fn(interp(list, smooth), { cls: 'c-ink thin faint dotted', from: list[0][0], to: list[list.length - 1][0] }); };
          ok('ATC', pts.filter(o => o.r.Q > 0 && isFinite(o.r.ATC)).map(o => [o.r.Q, o.r.ATC]));
          ok('AVC', pts.filter(o => o.r.Q > 0 && isFinite(o.r.AVC)).map(o => [o.r.Q, o.r.AVC]));
          const mcT = []; for (let j = 1; j < pts.length; j++) { const a = pts[j - 1].r, b = pts[j].r; if (isFinite(b.MC) && b.Q > a.Q) mcT.push([midX(a.Q, b.Q), b.MC]); }
          ok('MC', mcT);
        }
        if (priceOn && P > 0) {
          pU.seg(0, P, pU.o.x[1], P, { cls: 'c-p' });
          pU.text(pU.o.x[0], P, 'P = MR = ' + money(P, P % 1 ? 2 : 0), { cls: 'gl-clab c-p', dx: 6, dy: -7 });
          if (dec && !dec.shut) { pU.dot(dec.row.Q, P); pU.guide(dec.row.Q, P, { h: false }); pU.xmark(dec.row.Q, 'q = ' + fmt(dec.row.Q, 2)); }
        }
        GL.legend(legendHost, [['c-mc', 'MC'], ['c-avc', 'AVC'], ['c-atc', 'ATC'], ['c-afc', 'AFC']].filter(x => show[x[1]]).concat(priceOn ? [['c-p', 'P = MR']] : []));
        note.innerHTML = `Dots are the rows of your table; the lines just join them${smooth ? ' (smoothed)' : ''}. MC is measured <em>between</em> two rows, so it’s plotted ${mcAt === 'mid' ? 'halfway between their outputs' : 'at the larger output'}.`;
      } else if (view === 'total') {
        const tc = pts.filter(o => isFinite(o.r.TC)).map(o => [o.r.Q, o.r.TC]), vc = pts.filter(o => isFinite(o.r.VC)).map(o => [o.r.Q, o.r.VC]);
        const qMax = Math.max(1, ...pts.map(o => o.r.Q));
        const tr = priceOn && P > 0 ? P * qMax : 0;
        const yTop = niceMax(Math.max(1, FC, ...tc.map(p => p[1]), tr) * 1.1);
        pU.setRange([0, niceMax(qMax * 1.08)], [0, yTop]); pU.clear();
        const line = (list, cls, lab) => { if (list.length > 1) pU.fn(interp(list, smooth), { cls, from: list[0][0], to: list[list.length - 1][0], label: lab, n: 300 }); list.forEach(p => pU.dot(p[0], p[1], { cls, r: 4 })); };
        line(tc, 'c-tc', 'TC'); line(vc, 'c-vc', 'VC');
        pU.fn(() => FC, { cls: 'c-fc thin', label: 'FC' });
        if (priceOn && P > 0) {
          pU.fn(x => P * x, { cls: 'c-p', label: 'TR = P × Q' });
          const dec = decide(R);
          if (dec && !dec.shut) { const r = dec.row; pU.brace(r.Q, r.TC, r.Q, P * r.Q, (P * r.Q >= r.TC ? 'profit ' : 'loss ') + money(Math.abs(P * r.Q - r.TC), 0), { dx: 8 }); }
        }
        GL.legend(legendHost, [['c-tc', 'TC'], ['c-vc', 'VC'], ['c-fc', 'FC']].concat(priceOn ? [['c-p', 'TR']] : []));
        note.innerHTML = 'The gap between TC and VC is always FC. The slope of TC between two rows is that interval’s MC.';
      } else {
        const hasL = pts.filter(o => isFinite(o.r.L));
        if (hasL.length < 2) {
          pT.setRange([0, 10], [0, 10]); pT.clear(); pM.setRange([0, 10], [0, 10]); pM.clear();
          pT.text(5, 5, 'Add a Labour column to see the product curves', { anchor: 'middle', cls: 'gl-note' });
          note.innerHTML = 'This table has no labour column, so there are no product curves.';
        } else {
          const tp = hasL.map(o => [o.r.L, o.r.Q]);
          const mpl = [], apl = hasL.filter(o => o.r.L > 0).map(o => [o.r.L, val(o.r, 'APL', o.i)]).filter(p => isFinite(p[1]));
          for (let j = 1; j < hasL.length; j++) { const a = hasL[j - 1].r, b = hasL[j].r, v = val(b, 'MPL', hasL[j].i); if (isFinite(v) && b.L > a.L) mpl.push([midX(a.L, b.L), v]); }
          const lMax = niceMax(Math.max(...tp.map(p => p[0])) * 1.08);
          pT.setRange([0, lMax], [0, niceMax(Math.max(...tp.map(p => p[1])) * 1.12)]); pT.clear();
          if (tp.length > 1) pT.fn(interp(tp, smooth), { cls: 'c-ink', from: tp[0][0], to: tp[tp.length - 1][0], label: 'TP', n: 300 });
          tp.forEach(p => pT.dot(p[0], p[1], { r: 4 }));
          const yv = mpl.concat(apl).map(p => p[1]);
          pM.setRange([0, lMax], [Math.min(0, ...yv), niceMax(Math.max(1, ...yv) * 1.15)]); pM.clear();
          [[mpl, 'c-mc', 'MPL'], [apl, 'c-atc', 'APL']].forEach(([list, cls, lab]) => {
            if (list.length > 1) pM.fn(interp(list, smooth), { cls, from: list[0][0], to: list[list.length - 1][0], label: lab, n: 300 });
            list.forEach(p => pM.dot(p[0], p[1], { cls, r: 4 }));
          });
          GL.legend(legendHost, [['c-ink', 'TP'], ['c-mc', 'MPL'], ['c-atc', 'APL']]);
          note.innerHTML = `MPL is measured between two rows, so it’s plotted ${mcAt === 'mid' ? 'halfway between their labour amounts' : 'at the larger labour amount'}. Diminishing marginal returns start once MPL begins to fall.`;
        }
      }
      status(R);
    }

    /* ── what the table says ── */
    function status(R) {
      const rows2 = R.filter(r => isFinite(r.Q) && r.Q > 0);
      if (rows2.length < 2) { st.set('', 'Enter at least two rows (output and variable or total cost) to see the curves.'); return; }
      if (practice && !revealed) { st.set('', `Practice mode: the graph draws <em>your</em> numbers. ${checked ? 'The dotted lines are the correct MC, AVC and ATC. Where yours bend away, check those cells.' : 'Fill the shaded columns, then press “Check my answers”.'}`); return; }
      /* the lowest value of a column, and every row that ties for it */
      const minBy = k => {
        const ok = rows2.filter(r => isFinite(r[k])); if (!ok.length) return null;
        const lo = Math.min(...ok.map(r => r[k]));
        return { v: lo, qs: ok.filter(r => Math.abs(r[k] - lo) < 1e-6).map(r => fmt(r.Q, 2)) };
      };
      const mAVC = minBy('AVC'), mATC = minBy('ATC');
      const at = m => (m.qs.length > 1 ? 'both q = ' : 'q = ') + m.qs.join(' and q = ');
      const parts = [];
      if (mAVC) parts.push(`Lowest AVC in the table: <b>${money(mAVC.v, dp)}</b> at ${at(mAVC)}: the shutdown price.`);
      if (mATC) parts.push(`Lowest ATC: <b>${money(mATC.v, dp)}</b> at ${at(mATC)}: the break-even price.`);
      /* average–marginal check across the rows */
      let sub = 'MC below an average pulls it down; MC above pulls it up, so MC crosses AVC and ATC near their lowest points.';
      const mplR = R.filter(r => isFinite(r.MPL));
      const peak = mplR.reduce((m, r) => (!m || r.MPL > m.MPL ? r : m), null);
      if (peak && mplR.indexOf(peak) < mplR.length - 1) sub += ` Diminishing marginal returns set in after L = ${fmt(peak.L, 2)} (MPL peaks at ${fmt(peak.MPL, 2)}).`;
      if (priceOn && P > 0) {
        const d = decide(R);
        if (d) {
          if (d.shut) parts.unshift(`<b>Shut down.</b> At P = ${money(P, 2)} the best row still loses more than the fixed cost (${money(-d.pi, 0)} &gt; FC ${money(FC, 0)}): P is below AVC, so producing nothing loses only ${money(FC, 0)}.`);
          else {
            const k = R.indexOf(d.row), nxt = R[k + 1];
            const why = isFinite(d.row.MC) && d.row.MC <= P + 1e-9 && (!nxt || !isFinite(nxt.MC) || nxt.MC > P) ? ` The last unit’s MC (${money(d.row.MC, 2)}) is ≤ P${nxt && isFinite(nxt.MC) ? `, and the next row’s MC (${money(nxt.MC, 2)}) is above P` : ''}: MR = MC as closely as the table allows.` : '';
            parts.unshift(`At P = ${money(P, 2)} the best row is <b>q = ${fmt(d.row.Q, 2)}</b>${isFinite(d.row.L) ? ` (L = ${fmt(d.row.L, 2)})` : ''}: profit = P × Q − TC = <b>${money(d.pi, dp)}</b>${d.pi < 0 ? ' (a loss, but smaller than FC, so keep operating in the short run)' : ''}.${why}`);
          }
        }
      }
      st.set(priceOn && P > 0 ? 'ok' : '', parts.join('<br>') + `<small>${sub}</small>`);
    }

    /* ── paste parsing ── */
    function parsePaste(text) {
      const lines = text.split(/\r?\n/).map(l => l.replace(/\s+$/, '')).filter(l => l.trim());
      if (!lines.length) return { ok: false, msg: 'Nothing to load: paste some rows first.' };
      const split = l => (l.includes('\t') ? l.split('\t') : l.includes(';') ? l.split(';') : l.includes('|') ? l.split('|') : /\s{2,}/.test(l) ? l.split(/\s{2,}/) : l.split(/,(?=\s*[^\d\s])|\s+/)).map(c => c.trim());
      let cells = lines.map(split);
      const isHead = cells[0].some(c => /[a-z]{2,}/i.test(c) && !isFinite(num(c)));
      let idx = {};
      if (isHead) {
        cells[0].forEach((h, j) => {
          const s = h.toLowerCase();
          if (/fixed|^fc$/.test(s)) idx.FC ??= j;
          else if (/lab|work|hour|employ|^l$/.test(s)) idx.L ??= j;
          else if (/variable|^vc$/.test(s)) idx.VC ??= j;
          else if (/total\s*cost|^tc$/.test(s)) idx.TC ??= j;
          else if (/output|quantity|^q$|produc|total\s*product|^tp$/.test(s)) idx.Q ??= j;
        });
        cells = cells.slice(1);
      } else {
        const n = cells[0].length;
        idx = n >= 3 ? { L: 0, Q: 1, VC: 2 } : { Q: 0, VC: 1 };
      }
      if (idx.Q == null) return { ok: false, msg: 'Couldn’t find an output column (head it “Output” or “Quantity”).' };
      if (idx.VC == null && idx.TC == null) return { ok: false, msg: 'Couldn’t find a cost column (“Variable cost” or “Total cost”).' };
      const fcs = idx.FC != null ? cells.map(c => num(c[idx.FC])).filter(isFinite) : [];
      const fc = fcs.length ? fcs[0] : (idx.TC != null && idx.VC != null ? (() => { const r = cells.find(c => isFinite(num(c[idx.TC])) && isFinite(num(c[idx.VC]))); return r ? num(r[idx.TC]) - num(r[idx.VC]) : 0; })() : FC);
      const out = [];
      cells.forEach(c => {
        const q = num(c[idx.Q]); if (!isFinite(q)) return;
        const L = idx.L != null ? num(c[idx.L]) : NaN;
        let vc = idx.VC != null ? num(c[idx.VC]) : NaN;
        if (!isFinite(vc) && idx.TC != null) vc = num(c[idx.TC]) - fc;
        out.push([isFinite(L) ? L : null, q, isFinite(vc) ? vc : null]);
      });
      if (!out.length) return { ok: false, msg: 'No numeric rows found under the header.' };
      return { ok: true, msg: `Loaded ${out.length} rows${fcs.length ? `, FC = ${money(fc, 0)}` : ''}.`, data: { FC: fc, zero: false, price: priceOn ? P : null, rows: out.map(r => [r[0], r[1], r[2]]) } };
    }

    load(PRESETS.mine);
  };
})();
