/* practice/engine.js — PracticeEngine
 *
 * A reusable, single-question-at-a-time practice-test runner.
 *
 *   PracticeEngine.mount(rootElement, config)
 *
 * config:
 *   id            unique key for localStorage (e.g. '1B03-midterm1')
 *   course        'ECON 1B03'
 *   courseTitle   'Introductory Microeconomics'
 *   title         'Midterm 1 Practice'
 *   subtitle      optional
 *   homeHref      link for the back button
 *   banks         ['banks/a.json', 'banks/b.json']   – question banks (see SCHEMA.md)
 *   scope         { id, label, units:[1,2,3,4], note }  – questions whose unit is not
 *                 in `units` (or that carry tag 'out-of-scope') are excluded by default
 *   unitNames     { 1:'Introduction', ... }
 *   exam          { questions: 40, minutes: 80 }      – exam-simulation defaults
 *   glossary      'banks/x-glossary.json' (or a list)  – optional: terms defined in the 💡 hint card
 *                 (practice mode only); a question's own `hint` is shown first (see SCHEMA.md)
 *
 * Question types: mc | multi | tf | numeric | graph   (see SCHEMA.md)
 *
 * Depends on graph.js (window.EconGraph) for figure rendering and graph questions.
 */
(function (global) {
  'use strict';

  const LS = 'pe:';
  const KIND_LABEL = { 'past-test': 'Past test', slides: 'Lecture slides', textbook: 'Textbook', generated: 'Generated', custom: 'Custom' };
  const LETTERS = 'abcdefghij';
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ANIM_MS = REDUCED ? 0 : 220;

  // ────────────────────────────────────────────────────────────────────────
  // DOM + text helpers
  // ────────────────────────────────────────────────────────────────────────
  function h(tag, attrs, ...children) {
    const e = document.createElement(tag);
    if (typeof attrs === 'string' || typeof attrs === 'number' || attrs instanceof Node) { children.unshift(attrs); attrs = null; }
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = sanitize(v);
      else if (k === 'text') e.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'dataset') Object.assign(e.dataset, v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    }
    return e;
  }
  // Content in banks is authored in-repo (trusted), but strip anything executable anyway.
  function sanitize(html) {
    if (html == null) return '';
    const t = document.createElement('template');
    t.innerHTML = String(html);
    t.content.querySelectorAll('script,style,iframe,object,embed,link,meta').forEach(n => n.remove());
    t.content.querySelectorAll('*').forEach(n => {
      for (const a of Array.from(n.attributes)) {
        if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name);
      }
    });
    return t.innerHTML;
  }
  // Minimal inline markup: **bold**, *italic*, `code`, newline → <br>, blank line → paragraph
  function md(s) {
    if (s == null) return '';
    s = String(s);
    const hasHtml = /<\/?[a-z][^>]*>/i.test(s);
    const hasBlock = /<(p|ul|ol|div|table|h\d|blockquote|pre|figure)\b/i.test(s);
    const t = hasHtml ? s : s.replace(/&(?!#?\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // `*` is only italic when it opens after a non-word char, so P*, Q* (equilibrium) are left alone
    const inline = p => p.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*\w])\*([^*\n]+?)\*(?!\*)/g, '$1<i>$2</i>')
      .replace(/`([^`]+?)`/g, '<code>$1</code>');
    if (hasBlock) return inline(t);
    return t.split(/\n{2,}/).map(p => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`).join('');
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }
  function fmtDate(ts) { try { return new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(arr, rng) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((rng || Math.random)() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function pct(n, d) { return d ? Math.round(100 * n / d) : 0; }
  function parseNumber(str) {
    if (str == null) return NaN;
    let s = String(str).trim().replace(/[$,%\s]/g, '').replace(/[−–]/g, '-');
    if (!s) return NaN;
    const frac = s.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
    if (frac) { const d = parseFloat(frac[2]); return d ? parseFloat(frac[1]) / d : NaN; }
    const n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  // ────────────────────────────────────────────────────────────────────────
  // Engine
  // ────────────────────────────────────────────────────────────────────────
  class Engine {
    constructor(root, config) {
      this.root = root;
      this.cfg = Object.assign({
        title: 'Practice Test', homeHref: '/', banks: [], unitNames: {},
        exam: { questions: 40, minutes: 80 }, scope: null
      }, config);
      this.banks = [];
      this.questions = [];     // normalised question list
      this.byId = {};
      this.scenarios = {};     // key `${bankId}:${scenarioId}`
      this.session = null;
      this.screen = 'start';
      this.graphs = {};        // question/part id → EconGraph widget on the current card
      this._timer = null;
      this._scenarioCollapsed = {};
      this.glossary = [];      // { term, def, re } for the 💡 hint card
      this.topicHints = {};    // question topic → glossary term, used when the stem names no term
      this.root.classList.add('pe');
      this._onKey = this._onKey.bind(this);
    }

    async init() {
      this.root.innerHTML = '';
      this.root.appendChild(h('div', { class: 'pe-loading' }, h('div', { class: 'pe-spinner' }), h('p', { text: 'Loading question banks…' })));
      try {
        await this._loadBanks();
      } catch (err) {
        this.root.innerHTML = '';
        this.root.appendChild(h('div', { class: 'pe-error' }, h('h2', { text: 'Could not load the question banks' }), h('p', { text: String(err && err.message || err) }), h('p', { class: 'pe-muted', text: 'If you opened this file directly from disk, serve the site over HTTP instead (the banks are fetched as JSON).' })));
        return;
      }
      this.store = this._loadStore();
      document.addEventListener('keydown', this._onKey);
      this.renderStart();
    }

    // ── loading & normalisation ─────────────────────────────────────────
    async _loadBanks() {
      const list = Array.isArray(this.cfg.banks) ? this.cfg.banks : [];
      if (!list.length) throw new Error('No banks configured.');
      const loaded = await Promise.all(list.map(async (src) => {
        if (typeof src === 'object') return src;               // inline bank
        const res = await fetch(src, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`);
        return res.json();
      }));
      let n = 0;
      for (const bank of loaded) {
        if (!bank || !Array.isArray(bank.questions)) throw new Error('Bank is missing a "questions" array.');
        bank.id = bank.id || ('bank' + (this.banks.length + 1));
        this.banks.push(bank);
        for (const sid in (bank.scenarios || {})) this.scenarios[`${bank.id}:${sid}`] = Object.assign({ id: sid }, bank.scenarios[sid]);
        bank.questions.forEach((q, i) => {
          const nq = this._normalize(q, bank, i);
          if (this.byId[nq.id]) nq.id = `${bank.id}:${nq.id}`;
          this.byId[nq.id] = nq;
          this.questions.push(nq);
          n++;
        });
      }
      if (!n) throw new Error('The banks contain no questions.');
      this._buildGroups();
      await this._loadGlossary();
    }

    // Optional glossary for hints. A missing or broken glossary only costs the hints, never the test.
    async _loadGlossary() {
      const g = this.cfg.glossary;
      const list = !g ? [] : Array.isArray(g) ? g : [g];
      for (const src of list) {
        try {
          const data = typeof src === 'object' ? src : await (await fetch(src, { cache: 'no-cache' })).json();
          for (const t of (data.terms || [])) {
            const names = [t.term].concat(t.match || []).filter(Boolean)
              .sort((a, b) => b.length - a.length)
              .map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]").replace(/[-–]/g, '[-–\\s]?').replace(/\s+/g, '\\s+'));
            this.glossary.push({ term: t.term, def: t.def, re: new RegExp('(^|[^A-Za-z])(' + names.join('|') + ')(?![A-Za-z])', 'gi') });
          }
          Object.assign(this.topicHints, data.topics || {});
        } catch (err) { console.warn('glossary not loaded:', src, err); }
      }
    }

    // Terms whose name appears in the stem, in the order they appear; overlapping hits keep the longer one.
    _hintTerms(text) {
      const plain = String(text || '').replace(/<[^>]+>/g, ' ').replace(/[*_`]/g, '');
      const hits = [];
      for (const g of this.glossary) {
        g.re.lastIndex = 0;
        const m = g.re.exec(plain);
        if (m) { const start = m.index + m[1].length; hits.push({ g, start, end: start + m[2].length }); }
      }
      hits.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
      const out = [];
      for (const hit of hits) {
        if (out.some(o => hit.start < o.end && o.start < hit.end)) continue;
        if (!out.some(o => o.g.term === hit.g.term)) out.push(hit);
      }
      return out.slice(0, 4).map(o => o.g);
    }

    _hintFor(q) {
      if (!q || this.session.mode === 'exam') return null;   // never in exam simulation (or its review)
      const scen = q.scenarioKey ? this.scenarios[q.scenarioKey] : null;
      let terms = this._hintTerms([scen && (scen.text || scen.body), q.prompt].filter(Boolean).join(' '));
      if (!terms.length && q.topic && this.topicHints[q.topic]) {   // a definition-style stem names no term: show its topic's family card
        const fam = this.glossary.find(g => g.term === this.topicHints[q.topic]);
        if (fam) terms = [fam];
      }
      if (!q.hint && !terms.length) return null;
      return { text: q.hint || '', terms };
    }

    toggleHint(btn) {
      const s = this.session, card = this.stageEl.querySelector('.pe-card');
      const q = this.activePart();
      const hint = this._hintFor(q);
      if (!card || !hint) return;
      const open = card.querySelector('.pe-hint');
      const b = btn || card.querySelector('.pe-help');
      if (open) { open.remove(); if (b) { b.classList.remove('is-on'); b.setAttribute('aria-expanded', 'false'); } return; }
      const box = h('aside', { class: 'pe-hint', role: 'note', 'aria-label': 'Hint' },
        h('div', { class: 'pe-hint-head', text: '💡 Hint' }),
        hint.text ? h('div', { class: 'pe-hint-text', html: md(hint.text) }) : null,
        hint.terms.length ? h('dl', { class: 'pe-hint-terms' }, ...hint.terms.flatMap(t => [h('dt', { text: t.term }), h('dd', { html: md(t.def) })])) : null);
      const anchor = card.querySelector('.pe-part.is-active .pe-prompt') || card.querySelector('.pe-prompt');
      if (anchor) anchor.after(box); else card.appendChild(box);
      if (b) { b.classList.add('is-on'); b.setAttribute('aria-expanded', 'true'); }
      s.hints = s.hints || {};
      s.hints[q.id] = true;
    }

    // Questions sharing a `group` become one multi-part question: it counts once everywhere (totals,
    // filters, draws, palette, score) and reveals its parts one at a time. The parts stay in byId so
    // sessions saved before grouping still resume.
    _buildGroups() {
      const members = {};
      for (const q of this.questions) if (q.groupKey) (members[q.groupKey] = members[q.groupKey] || []).push(q);
      const out = [];
      for (const q of this.questions) {
        const m = q.groupKey && members[q.groupKey];
        if (!m || m.length < 2) { out.push(q); continue; }
        if (m[0] !== q) continue;
        const bank = this.banks.find(b => b.id === q.bankId) || {};
        const meta = (bank.groups || {})[q.group] || {};
        const g = {
          id: 'grp:' + q.groupKey, type: 'group', kind: 'multipart', parts: m,
          bankId: q.bankId, bankTitle: q.bankTitle,
          source: Object.assign({}, q.source, meta.ref ? { ref: meta.ref } : {}),
          tags: [...new Set(m.flatMap(p => p.tags))], unit: q.unit, topic: meta.title || q.topic,
          difficulty: Math.max(...m.map(p => p.difficulty)), scenarioKey: q.scenarioKey,
          inScope: m.every(p => p.inScope), scopeNote: q.scopeNote, prompt: q.prompt
        };
        this.byId[g.id] = g;
        out.push(g);
      }
      this.questions = out;
    }

    _normalize(q, bank, idx) {
      const nq = Object.assign({}, q);
      nq.id = q.id || `${bank.id}-q${idx + 1}`;
      nq.bankId = bank.id;
      nq.bankTitle = bank.title || bank.id;
      nq.type = q.type || 'mc';
      if (nq.type === 'tf') {
        nq.type = 'mc';
        nq.kind = 'tf';   // graded as mc; kept separate in the type filter and results
        nq.options = [{ id: 'a', text: 'True' }, { id: 'b', text: 'False' }];
        nq.answer = (q.answer === true || q.answer === 'true' || q.answer === 'a') ? 'a' : 'b';
      }
      if (Array.isArray(nq.options)) nq.options = nq.options.map((o, i) => typeof o === 'string' ? { id: LETTERS[i], text: o } : Object.assign({ id: LETTERS[i] }, o));
      nq.source = Object.assign({ label: bank.title || bank.id, kind: 'custom' }, bank.defaultSource || {}, q.source || {});
      nq.tags = Array.isArray(q.tags) ? q.tags : [];
      nq.unit = q.unit != null ? Number(q.unit) : (bank.defaultUnit != null ? Number(bank.defaultUnit) : null);
      nq.topic = q.topic || bank.defaultTopic || '';
      nq.difficulty = q.difficulty || 2;
      nq.scenarioKey = q.scenario ? `${bank.id}:${q.scenario}` : null;
      nq.groupKey = q.group ? `${bank.id}:${q.group}` : null;
      // scope
      const sc = this.cfg.scope;
      nq.inScope = true;
      if (sc && Array.isArray(sc.units)) {
        if (nq.unit != null && !sc.units.includes(nq.unit)) nq.inScope = false;
        if (nq.tags.includes('out-of-scope')) nq.inScope = false;
      }
      if (q.inScope === false) nq.inScope = false;
      return nq;
    }

    // Course divisions: 'Unit' by default; e.g. { unitWord: 'Ch.', unitNoun: 'chapter' } for chapter-based courses.
    get unitWord() { return this.cfg.unitWord || 'Unit'; }
    get unitNoun() { return this.cfg.unitNoun || 'unit'; }
    unitName(u) { return this.cfg.unitNames && this.cfg.unitNames[u] ? this.cfg.unitNames[u] : (u != null ? `${this.unitWord} ${u}` : 'General'); }
    sourceText(q) { return q.source.label + (q.source.ref ? ` · ${q.source.ref}` : ''); }

    // ── persistence ─────────────────────────────────────────────────────
    _loadStore() { try { return JSON.parse(localStorage.getItem(LS + this.cfg.id)) || { history: [] }; } catch (e) { return { history: [] }; } }
    _saveStore() { try { localStorage.setItem(LS + this.cfg.id, JSON.stringify(this.store)); } catch (e) { /* ignore quota / privacy errors */ } }
    saveSession() { if (this.session && !this.session.finished) { this.store.session = this.session; this._saveStore(); } }
    clearSession() { delete this.store.session; this._saveStore(); }

    // ── start screen ────────────────────────────────────────────────────
    renderStart() {
      this.screen = 'start';
      this._stopTimer();
      const cfg = this.cfg;
      const root = this.root;
      root.innerHTML = '';

      const sources = {};
      const units = {};
      const types = {};
      for (const q of this.questions) {
        sources[q.source.label] = sources[q.source.label] || { n: 0, kind: q.source.kind, inScope: 0 };
        sources[q.source.label].n++;
        if (q.inScope) sources[q.source.label].inScope++;
        const uk = q.unit != null ? q.unit : 'none';
        units[uk] = (units[uk] || 0) + 1;
        types[q.kind || q.type] = (types[q.kind || q.type] || 0) + 1;
      }
      const outOfScope = this.questions.filter(q => !q.inScope).length;
      const saved = this.store.session && !this.store.session.finished ? this.store.session : null;
      // Preferences store *exclusions* so anything added to the banks later defaults to selected.
      const prefs = Object.assign({ mode: 'practice', scopeOnly: true, shuffle: true, count: 'all', weighted: true, sourcesOff: [], unitsOff: [], typesOff: [] }, this.store.prefs || {});
      const minus = (all, off) => new Set(all.filter(k => !off.includes(k)));
      const form = { mode: prefs.mode, scopeOnly: !!cfg.scope && prefs.scopeOnly, shuffle: prefs.shuffle, grouped: !!prefs.grouped && prefs.shuffle, count: prefs.count, weighted: prefs.weighted !== false,
        sources: minus(Object.keys(sources), prefs.sourcesOff), units: minus(Object.keys(units).map(String), prefs.unitsOff.map(String)), types: minus(Object.keys(types), prefs.typesOff) };

      const countEl = h('span', { class: 'pe-count-num' });
      const mixEl = this.blueprint ? h('div', { class: 'pe-mix' }) : null;
      const updateMix = (pool) => {
        if (!mixEl) return;
        mixEl.innerHTML = '';
        if (!form.weighted) { mixEl.appendChild(h('p', { class: 'pe-muted pe-small', text: 'Even mix: questions are drawn at random from everything selected, whatever the topic.' })); return; }
        if (form.count === 'all') { mixEl.appendChild(h('p', { class: 'pe-muted pe-small', text: 'Pick a number under “How many” (or use the real-test button above) to draw in these proportions. “All matching” uses every selected question.' })); }
        const n = form.count === 'all' ? null : Math.min(Number(form.count), pool.length);
        const want = n != null ? this.blueprintCounts(n) : this.blueprint.map(g => g.n);
        const have = this.blueprint.map((_, i) => pool.filter(q => this.blueprintGroup(q) === i).length);
        mixEl.appendChild(h('ul', { class: 'pe-mix-list' }, ...this.blueprint.map((g, i) => h('li', {},
          h('b', { text: String(want[i]) }),
          h('span', { text: g.label }),
          n != null && have[i] < want[i] ? h('span', { class: 'pe-mix-short', text: `only ${have[i]} selected — topped up from other topics` }) : null))));
      };
      const updateCount = () => {
        const pool = this._selectQuestions(form), n = pool.length;
        updateMix(pool);
        countEl.textContent = n;
        startBtn.disabled = n === 0;
        startBtn.textContent = n ? (form.mode === 'exam' ? `Start exam simulation` : `Start practising`) : 'No questions match';
      };

      const modeCard = (id, title, desc, icon) => {
        const el = h('button', { type: 'button', class: 'pe-mode' + (form.mode === id ? ' is-selected' : ''), 'aria-pressed': form.mode === id, onClick: () => {
          form.mode = id;
          modeWrap.querySelectorAll('.pe-mode').forEach(m => { m.classList.toggle('is-selected', m === el); m.setAttribute('aria-pressed', m === el); });
          // an exam simulation defaults to the real test's length
          if (id === 'exam' && form.count === 'all') { form.count = String(examN); const sel = root.querySelector('.pe-select'); if (sel) sel.value = form.count; }
          updateCount();
        } },
          h('span', { class: 'pe-mode-icon', text: icon }), h('span', { class: 'pe-mode-title', text: title }), h('span', { class: 'pe-mode-desc', text: desc }));
        return el;
      };
      const examN = cfg.exam && cfg.exam.questions ? cfg.exam.questions : 40;
      const examM = cfg.exam && cfg.exam.minutes ? cfg.exam.minutes : 80;
      const modeWrap = h('div', { class: 'pe-modes' },
        modeCard('practice', 'Practice', 'Instant feedback and an explanation after every question. Untimed.', '✎'),
        modeCard('exam', 'Exam simulation', `Timed like the real test (${examM} min). No feedback until you finish.`, '⏱'));

      const chip = (label, set, key, sub) => {
        const b = h('button', { type: 'button', class: 'pe-chip' + (set.has(key) ? ' is-on' : ''), 'aria-pressed': set.has(key), onClick: () => { if (set.has(key)) set.delete(key); else set.add(key); b.classList.toggle('is-on', set.has(key)); b.setAttribute('aria-pressed', set.has(key)); updateCount(); } }, label, sub ? h('span', { class: 'pe-chip-sub', text: sub }) : null);
        return b;
      };

      const unitKeys = Object.keys(units).sort((a, b) => (a === 'none') - (b === 'none') || Number(a) - Number(b));
      const typeLabel = { mc: 'Multiple choice', tf: 'True / false', multi: 'Select all that apply', numeric: 'Numeric', graph: 'Graph drawing', multipart: 'Multi-part' };

      const scopeToggle = cfg.scope ? h('label', { class: 'pe-switch' },
        h('input', { type: 'checkbox', checked: form.scopeOnly, onChange: (e) => { form.scopeOnly = e.target.checked; updateCount(); } }),
        h('span', { class: 'pe-switch-track' }),
        h('span', { class: 'pe-switch-label' }, `Only ${cfg.scope.label} material`, h('span', { class: 'pe-muted' }, outOfScope ? ` — hides ${outOfScope} question${outOfScope === 1 ? '' : 's'} on topics the test doesn't cover` : ''))) : null;

      const startBtn = h('button', { type: 'button', class: 'pe-btn pe-btn-primary pe-btn-lg', onClick: () => {
        const off = (all, on) => all.filter(k => !on.has(k));
        this.store.prefs = { mode: form.mode, scopeOnly: form.scopeOnly, shuffle: form.shuffle, grouped: form.grouped, count: form.count, weighted: form.weighted,
          sourcesOff: off(Object.keys(sources), form.sources), unitsOff: off(Object.keys(units).map(String), form.units), typesOff: off(Object.keys(types), form.types) };
        this._saveStore(); this.startSession(form); } });

      const hist = (this.store.history || []).slice(-6).reverse();

      /* blueprint pages: a one-click replica of the real test, and a real-vs-even topic-mix choice */
      const bpCfg = cfg.exam || {};
      const realBox = this.blueprint ? h('div', { class: 'pe-real' },
        h('div', {},
          h('b', { text: bpCfg.realTitle || `Simulate the real ${cfg.scope ? cfg.scope.label : 'test'}` }),
          h('span', { class: 'pe-muted', text: ` ${examN} questions · ${examM} min · ${bpCfg.realNote || 'real topic mix'}` })),
        h('button', { type: 'button', class: 'pe-btn pe-btn-primary', onClick: () => {
          const realTypes = (bpCfg.realTypes || Object.keys(types)).filter(t => types[t]);
          this.startSession({ mode: 'exam', scopeOnly: !!cfg.scope, shuffle: true, count: String(examN), weighted: true,
            sources: new Set(Object.keys(sources)), units: new Set(Object.keys(units).map(String)), types: new Set(realTypes) });
        } }, 'Start')) : null;
      /* question order: shuffled · grouped by week/unit (random within each) · bank order */
      const groupWord = this.blueprint ? (bpCfg.groupWord || 'week') : this.unitNoun;
      const orderOpts = [['random', 'Shuffled'], ['grouped', `By ${groupWord}`], ['bank', 'Bank order']];
      const orderOf = () => (!form.shuffle ? 'bank' : form.grouped ? 'grouped' : 'random');
      const orderHint = { random: 'Random questions in a random mix of topics.',
        grouped: `Random questions, asked one ${groupWord} at a time in order (shuffled within each ${groupWord}).`,
        bank: 'The banks’ own order. With a number under “How many”, you get the first questions each time.' };
      const orderHintEl = h('p', { class: 'pe-muted pe-small', text: orderHint[orderOf()] });
      const orderBtns = orderOpts.map(([val, label]) => {
        const b = h('button', { type: 'button', class: 'pe-chip' + (orderOf() === val ? ' is-on' : ''), 'aria-pressed': orderOf() === val, onClick: () => {
          form.shuffle = val !== 'bank'; form.grouped = val === 'grouped';
          orderBtns.forEach(x => { const on = x.dataset.v === val; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
          orderHintEl.textContent = orderHint[val];
        } }, label);
        b.dataset.v = val; return b;
      });
      const orderField = h('div', { class: 'pe-field' },
        h('span', { class: 'pe-field-label', text: 'Order' }), h('div', { class: 'pe-chips' }, ...orderBtns), orderHintEl);

      const mixBtns = [];
      const mixChip = (val, label) => {
        const b = h('button', { type: 'button', class: 'pe-chip' + (form.weighted === val ? ' is-on' : ''), 'aria-pressed': form.weighted === val, onClick: () => {
          form.weighted = val;
          mixBtns.forEach(x => { const on = x.dataset.v === String(val); x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
          updateCount();
        } }, label);
        b.dataset.v = String(val); mixBtns.push(b); return b;
      };
      const mixField = this.blueprint ? h('div', { class: 'pe-field' },
        h('span', { class: 'pe-field-label', text: 'Topic mix' }),
        h('div', { class: 'pe-chips' }, mixChip(true, bpCfg.mixLabel || 'Real test distribution'), mixChip(false, 'Even mix')),
        mixEl) : null;

      root.appendChild(h('div', { class: 'pe-shell pe-start' },
        h('header', { class: 'pe-topbar' },
          h('a', { class: 'pe-back', href: cfg.homeHref, 'aria-label': 'Back to study hub' }, '←', h('span', { text: ' Study Hub' })),
          h('div', { class: 'pe-topbar-title' }, h('span', { class: 'pe-course', text: cfg.course || '' }), h('span', { class: 'pe-topbar-sep' }), h('span', { text: cfg.title }))),
        h('main', { class: 'pe-stage' },
          h('section', { class: 'pe-card pe-card-start' },
            h('div', { class: 'pe-hero' },
              h('span', { class: 'pe-eyebrow', text: (cfg.course || '') + (cfg.courseTitle ? ' · ' + cfg.courseTitle : '') }),
              h('h1', { class: 'pe-title', text: cfg.title }),
              cfg.subtitle ? h('p', { class: 'pe-subtitle', text: cfg.subtitle }) : null,
              cfg.scope && cfg.scope.note ? h('p', { class: 'pe-note', html: md(cfg.scope.note) }) : null),

            h('div', { class: 'pe-stats' },
              h('div', { class: 'pe-stat' }, h('b', { text: this.questions.length }), h('span', { text: 'questions in the bank' })),
              ...Object.entries(sources).map(([label, s]) => {
                const link = (cfg.sourceLinks || {})[label];   // optional: a page listing that source's questions
                const inner = [h('b', { text: s.n }), h('span', {}, h('span', { class: 'pe-badge pe-badge-' + (s.kind || 'custom'), text: label })),
                  link ? h('span', { class: 'pe-stat-arrow', 'aria-hidden': 'true', text: '→' }) : null];
                return link ? h('a', { class: 'pe-stat pe-stat-link', href: link.href || link, title: link.title || '' }, ...inner) : h('div', { class: 'pe-stat' }, ...inner);
              }),
              types.graph ? h('div', { class: 'pe-stat' }, h('b', { text: types.graph }), h('span', { text: 'graph-drawing drills' })) : null),

            saved ? h('div', { class: 'pe-resume' },
              h('div', {}, h('b', { text: 'Resume your last session?' }), h('span', { class: 'pe-muted', text: ` ${saved.mode === 'exam' ? 'Exam simulation' : 'Practice'} · ${saved.order.filter(id => this.byId[id] && this._itemAnswered(this.byId[id], saved.answers)).length}/${saved.order.length} answered · started ${fmtDate(saved.createdAt)}` })),
              h('div', { class: 'pe-resume-actions' },
                h('button', { type: 'button', class: 'pe-btn pe-btn-primary', onClick: () => this.resumeSession() }, 'Resume'),
                h('button', { type: 'button', class: 'pe-btn pe-btn-ghost', onClick: () => { this.clearSession(); this.renderStart(); } }, 'Discard'))) : null,

            realBox,

            h('h2', { class: 'pe-h2', text: 'Mode' }),
            modeWrap,

            h('h2', { class: 'pe-h2', text: 'Questions' }),
            scopeToggle,
            h('div', { class: 'pe-field' }, h('span', { class: 'pe-field-label', text: 'Sources' }),
              h('div', { class: 'pe-chips' }, ...Object.entries(sources).map(([label, s]) => chip(label, form.sources, label, String(s.n))))),
            h('div', { class: 'pe-field' }, h('span', { class: 'pe-field-label', text: this.unitNoun.charAt(0).toUpperCase() + this.unitNoun.slice(1) + 's' }),
              h('div', { class: 'pe-chips' }, ...unitKeys.map(u => chip(u === 'none' ? 'General' : `${this.unitWord} ${u} · ${this.unitName(Number(u))}`, form.units, String(u), String(units[u]))))),
            h('div', { class: 'pe-field' }, h('span', { class: 'pe-field-label', text: 'Question types' }),
              h('div', { class: 'pe-chips' }, ...Object.keys(types).map(t => chip(typeLabel[t] || t, form.types, t, String(types[t]))))),
            h('div', { class: 'pe-field pe-field-row' },
              h('label', { class: 'pe-select-wrap' }, h('span', { class: 'pe-field-label', text: 'How many' }),
                h('select', { class: 'pe-select', onChange: (e) => { form.count = e.target.value; updateCount(); } },
                  ...['all', '10', '20', examN > 60 ? '50' : null, String(examN)].filter((v, i, a) => v && a.indexOf(v) === i).map(v => h('option', { value: v, selected: form.count === v, text: v === 'all' ? 'All matching' : v }))))),
            orderField,
            mixField,

            h('div', { class: 'pe-start-actions' },
              h('span', { class: 'pe-count' }, countEl, ' questions selected'),
              startBtn),

            hist.length ? h('div', { class: 'pe-history' },
              h('h2', { class: 'pe-h2', text: 'Recent attempts' }),
              h('ul', {}, ...hist.map(a => h('li', {},
                h('span', { class: 'pe-history-score ' + (a.pct >= 80 ? 'is-good' : a.pct >= 60 ? 'is-ok' : 'is-low'), text: a.pct + '%' }),
                h('span', { text: `${a.correct}/${a.total} · ${a.mode === 'exam' ? 'Exam' : 'Practice'} · ${fmtDate(a.at)}` }))))) : null,

            h('p', { class: 'pe-kbd-help' }, 'Keyboard: ', h('kbd', 'A'), '–', h('kbd', 'E'), ' or ', h('kbd', '1'), '–', h('kbd', '5'), ' choose · ', h('kbd', 'Enter'), ' check / next · ', h('kbd', '←'), h('kbd', '→'), ' navigate · ', h('kbd', 'F'), ' flag')))));
      updateCount();
    }

    _selectQuestions(form) {
      return this.questions.filter(q =>
        (!form.scopeOnly || q.inScope) &&
        form.sources.has(q.source.label) &&
        form.units.has(String(q.unit != null ? q.unit : 'none')) &&
        form.types.has(q.kind || q.type) &&
        // a multi-part question also needs every type its parts use (Numeric off hides problems with numeric
        // parts) — unless Multi-part is the only type selected, which means "every multi-part problem"
        (q.kind !== 'multipart' || ![...form.types].some(t => t !== 'multipart') ||
          q.parts.every(p => form.types.has(p.kind || p.type))));
    }

    // exam.blueprint: [{ label, n, tags: [...] }] — the real test's topic weights. A question belongs to the
    // first group whose tags it carries. A fixed-size draw takes from each group in proportion to n
    // (largest remainder), then tops up from whatever is left if a group runs short.
    get blueprint() { const b = this.cfg.exam && this.cfg.exam.blueprint; return Array.isArray(b) && b.length ? b : null; }
    /* a group may also list `units: [n, …]` — then any question of those units belongs to it */
    blueprintGroup(q) { const b = this.blueprint; if (!b) return null; const i = b.findIndex(g => (g.tags || []).some(t => q.tags.includes(t)) || (g.units || []).includes(q.unit)); return i < 0 ? null : i; }

    blueprintCounts(count) {   // questions per group for a draw of `count` (largest remainder)
      const bp = this.blueprint, total = bp.reduce((s, g) => s + g.n, 0);
      const raw = bp.map(g => g.n * count / total);
      const want = raw.map(Math.floor);
      raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).slice(0, count - want.reduce((s, n) => s + n, 0)).forEach(([, i]) => want[i]++);
      return want;
    }

    _drawByBlueprint(pool, count, rng, keepShuffled) {
      const bp = this.blueprint, want = this.blueprintCounts(count);
      const picked = new Set();
      bp.forEach((g, i) => { let k = want[i]; for (const q of pool) { if (!k) break; if (this.blueprintGroup(q) === i) { picked.add(q); k--; } } });
      for (const q of pool) { if (picked.size >= count) break; picked.add(q); }
      const out = pool.filter(q => picked.has(q));   // keeps the pool's order (shuffled or bank order)
      return keepShuffled ? this._shuffleKeepingScenarios(out, rng) : out;
    }

    // ── session lifecycle ───────────────────────────────────────────────
    startSession(form, idsOverride) {
      let qs = idsOverride ? idsOverride.map(id => this.byId[id]).filter(Boolean) : this._selectQuestions(form);
      const seed = Date.now() & 0xffffffff;
      const rng = mulberry32(seed);
      if (form.shuffle) qs = this._shuffleKeepingScenarios(qs, rng);
      if (form.count !== 'all' && !idsOverride && this.blueprint && form.weighted !== false) qs = this._drawByBlueprint(qs, Number(form.count), rng, form.shuffle);
      else if (form.count !== 'all') qs = qs.slice(0, Number(form.count));
      if (form.grouped) qs = this._groupInOrder(qs);
      const examM = this.cfg.exam && this.cfg.exam.minutes ? this.cfg.exam.minutes : 80;
      const examN = this.cfg.exam && this.cfg.exam.questions ? this.cfg.exam.questions : 40;
      this.session = {
        id: 's' + seed.toString(36), createdAt: Date.now(), mode: form.mode, seed,
        order: qs.map(q => q.id), index: 0, answers: {}, flags: {},
        optionOrder: {},   // qid → shuffled option ids (when the question allows it)
        timeLimit: form.mode === 'exam' ? Math.round(examM * 60 * qs.length / examN) : null,
        elapsed: 0, finished: false
      };
      for (const q of qs) for (const p of this.partsOf(q)) if (p.shuffleOptions && p.options) this.session.optionOrder[p.id] = shuffle(p.options.map(o => o.id), rng);
      this._scenarioCollapsed = {};
      this.saveSession();
      this.renderQuiz();
    }

    // "By week/unit" order: stable sort by blueprint group (or unit), so each group keeps its shuffled order.
    _groupInOrder(qs) {
      const key = (q) => {
        if (this.blueprint) { const g = this.blueprintGroup(q); return g == null ? Infinity : g; }
        return q.unit != null && !isNaN(Number(q.unit)) ? Number(q.unit) : Infinity;
      };
      return qs.map((q, i) => [key(q), i, q]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
    }

    // Shuffle questions but keep questions that share a scenario adjacent (like the real test).
    _shuffleKeepingScenarios(qs, rng) {
      const groups = [], seen = {};
      for (const q of qs) {
        const key = q.scenarioKey || ('solo:' + q.id);
        if (!seen[key]) { seen[key] = []; groups.push(seen[key]); }
        seen[key].push(q);
      }
      return shuffle(groups, rng).flat();
    }

    resumeSession() {
      this.session = this.store.session;
      this._scenarioCollapsed = {};
      this.renderQuiz();
    }

    // ── quiz screen ─────────────────────────────────────────────────────
    renderQuiz() {
      this.screen = 'quiz';
      const s = this.session;
      const root = this.root;
      root.innerHTML = '';
      this.paletteOpen = false;

      this.progressEl = h('div', { class: 'pe-progress-bar' });
      this.counterEl = h('span', { class: 'pe-counter' });
      this.timerEl = s.mode === 'exam' && !s.review ? h('span', { class: 'pe-timer', role: 'timer' }) : null;
      this.paletteBtn = h('button', { type: 'button', class: 'pe-btn pe-btn-ghost pe-btn-sm', onClick: () => this.togglePalette() }, 'Questions');
      this.paletteEl = h('div', { class: 'pe-palette', hidden: true });
      this.stageEl = h('main', { class: 'pe-stage' });

      root.appendChild(h('div', { class: 'pe-shell pe-quiz' },
        h('header', { class: 'pe-topbar' },
          h('button', { type: 'button', class: 'pe-back', onClick: () => this.confirmExit(), 'aria-label': 'Exit to start screen' }, '←', h('span', { text: ' Exit' })),
          h('div', { class: 'pe-topbar-title' }, h('span', { class: 'pe-course', text: this.cfg.course || '' }), h('span', { class: 'pe-topbar-sep' }), h('span', { text: this.cfg.title })),
          h('div', { class: 'pe-topbar-right' }, this.timerEl, this.counterEl, this.paletteBtn),
          h('div', { class: 'pe-progress' }, this.progressEl)),
        this.paletteEl,
        this.stageEl));

      this.renderQuestion(0);
      if (s.mode === 'exam' && s.timeLimit && !s.review) this._startTimer();
    }

    _startTimer() {
      this._stopTimer();
      const s = this.session;
      this._tickAt = Date.now();
      const tick = () => {
        const now = Date.now();
        s.elapsed += (now - this._tickAt) / 1000;
        this._tickAt = now;
        const left = s.timeLimit - s.elapsed;
        if (this.timerEl) {
          this.timerEl.textContent = fmtTime(left);
          this.timerEl.classList.toggle('is-warn', left <= 300);
          this.timerEl.classList.toggle('is-danger', left <= 60);
        }
        if (left <= 0) { this._stopTimer(); this.finish(true); return; }
        if (Math.round(s.elapsed) % 15 === 0) this.saveSession();
      };
      tick();
      this._timer = setInterval(tick, 1000);
    }
    _stopTimer() { if (this._timer) { clearInterval(this._timer); this._timer = null; } }

    currentQuestion() { return this.byId[this.session.order[this.session.index]]; }
    // Feedback is shown immediately in practice mode, and for every question when reviewing a finished session.
    showsFeedback() { const s = this.session; return s.mode === 'practice' || !!s.review; }

    // ── multi-part questions ────────────────────────────────────────────
    // A session's `order` holds question ids; a multi-part question's answers are stored per part.
    partsOf(q) { return q && q.parts ? q.parts : [q]; }
    // A part is finished once checked (practice) or handed in with "Next part" (exam); a finished part is locked.
    _partLocked(p) { const a = this.session.answers[p.id]; return !!a && (this.showsFeedback() ? !!a.checked : !!a.submitted); }
    // Parts are revealed one at a time: everything up to and including the first unfinished part.
    _revealed(q) {
      const ps = this.partsOf(q);
      if (this.session.review) return ps.length;
      let k = 0;
      while (k < ps.length - 1 && this._partLocked(ps[k])) k++;
      return k + 1;
    }
    activePart(q) { q = q || this.currentQuestion(); return this.partsOf(q)[this._revealed(q) - 1]; }
    _itemAnswered(q, answers) { answers = answers || this.session.answers; return this.partsOf(q).every(p => answers[p.id] && this._hasResponse(p, answers[p.id].response)); }
    _itemChecked(q) { return this.partsOf(q).every(p => this.session.answers[p.id] && this.session.answers[p.id].checked); }
    // Score 0–1: each part is worth an equal share of the question.
    _itemScore(q) { const ps = this.partsOf(q); return ps.filter(p => { const a = this.session.answers[p.id]; return a && a.graded && a.graded.correct; }).length / ps.length; }
    _answeredCount() { const s = this.session; return s.order.filter(id => this.byId[id] && this._itemAnswered(this.byId[id])).length; }
    _partEl(card, p) { return card.dataset.qid === p.id ? card : card.querySelector(`[data-qid="${CSS.escape(p.id)}"]`); }
    _destroyGraphs() { for (const k in this.graphs) this.graphs[k].destroy(); this.graphs = {}; }

    renderQuestion(dir) {
      const s = this.session;
      const q = this.currentQuestion();
      if (!q) return;
      const total = s.order.length;
      this.progressEl.style.width = pct(this._answeredCount(), total) + '%';
      this.counterEl.textContent = `${s.index + 1} / ${total}`;
      if (this.paletteOpen) this._renderPalette();

      const old = this.stageEl.querySelector('.pe-card');
      const card = this._buildQuestionCard(q);
      const swap = () => {
        this._destroyGraphs();
        this.stageEl.innerHTML = '';
        this.stageEl.appendChild(card);
        this._mountQuestionWidgets(q, card);
        if (ANIM_MS) { card.classList.add(dir < 0 ? 'pe-enter-left' : 'pe-enter-right'); const clear = () => card.classList.remove('pe-enter-left', 'pe-enter-right'); requestAnimationFrame(() => requestAnimationFrame(clear)); setTimeout(clear, 80); }
        const focusTarget = card.querySelector('.pe-part.is-active .pe-option, .pe-part.is-active .pe-input') || card.querySelector('.pe-option, .pe-input, .pe-btn-primary');
        if (focusTarget && !('ontouchstart' in window)) focusTarget.focus({ preventScroll: true });
        this.stageEl.scrollTop = 0;
        window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
      };
      if (old && ANIM_MS) {
        old.classList.add(dir < 0 ? 'pe-exit-right' : 'pe-exit-left');
        setTimeout(swap, ANIM_MS);
      } else swap();
    }

    _optionsFor(q) {
      const order = this.session.optionOrder[q.id];
      if (!order) return q.options;
      return order.map(id => q.options.find(o => o.id === id)).filter(Boolean);
    }

    _buildMeta(q, revealTopic) {
      const s = this.session;
      return h('div', { class: 'pe-meta' },
        h('span', { class: 'pe-badge pe-badge-' + (q.source.kind || 'custom'), title: KIND_LABEL[q.source.kind] || '' }, this.sourceText(q)),
        // the topic often gives the answer away, so until feedback shows it the badge names only the unit/chapter
        q.unit != null || q.topic ? h('span', { class: 'pe-badge pe-badge-unit', text: this._unitBadgeText(q, revealTopic) }) : null,
        q.parts ? h('span', { class: 'pe-badge pe-badge-parts', text: `${q.parts.length} parts` }) : null,
        !q.inScope && this.cfg.scope ? h('span', { class: 'pe-badge pe-badge-warn', title: q.scopeNote || '' }, `Not on ${this.cfg.scope.label}`) : null,
        this._hintFor(q.parts ? this.activePart() : q) ? h('button', { type: 'button', class: 'pe-help', 'aria-expanded': 'false', title: 'Help me: a hint or definition (H)', onClick: (e) => this.toggleHint(e.currentTarget) }, h('span', { 'aria-hidden': 'true', text: '💡' }), h('span', { class: 'pe-help-label', text: 'Help me' })) : null,
        h('button', { type: 'button', class: 'pe-flag' + (s.flags[q.id] ? ' is-on' : ''), 'aria-pressed': !!s.flags[q.id], title: 'Flag for review (F)', onClick: (e) => this.toggleFlag(e.currentTarget) }, '⚑', h('span', { class: 'pe-sr', text: 'Flag' })));
    }

    _buildFigures(q) {
      return Array.isArray(q.figure)
        ? h('div', { class: 'pe-figure-row' }, ...q.figure.map(f => this._buildFigure(f)))
        : (q.figure ? this._buildFigure(q.figure) : null);
    }

    _buildActions() {
      return h('div', { class: 'pe-actions' },
        h('button', { type: 'button', class: 'pe-btn pe-btn-ghost', disabled: this.session.index === 0, onClick: () => this.go(-1) }, '← Previous'),
        h('div', { class: 'pe-actions-right' },
          h('button', { type: 'button', class: 'pe-btn pe-btn-primary pe-primary-action', onClick: () => this.primaryAction() }, 'Check')));
    }

    _buildQuestionCard(q) {
      if (q.parts) return this._buildGroupCard(q);
      const s = this.session;
      const a = s.answers[q.id];
      const locked = this.showsFeedback() && a && a.checked;
      const meta = this._buildMeta(q, locked || !!s.review);
      const scenario = q.scenarioKey ? this._buildScenario(this.scenarios[q.scenarioKey]) : null;
      const figure = this._buildFigures(q);
      const prompt = h('div', { class: 'pe-prompt', html: md(q.prompt) });
      const answerArea = this._buildAnswerArea(q, a, locked);
      const feedback = h('div', { class: 'pe-feedback', hidden: true });
      const card = h('article', { class: 'pe-card pe-card-q', dataset: { qid: q.id } },
        meta, scenario, figure, prompt, answerArea, feedback, this._buildActions());
      this._refreshPrimary(card, q);
      if (locked) this._showFeedback(card, q, a);
      return card;
    }

    // One card, parts stacked in order; only the revealed ones are built. Finished parts stay visible
    // (locked, with feedback in practice) above the part being answered.
    _buildGroupCard(q) {
      const s = this.session;
      const ps = q.parts, n = this._revealed(q);
      const allDone = n === ps.length && this._partLocked(ps[n - 1]);
      const scenario = q.scenarioKey ? this._buildScenario(this.scenarios[q.scenarioKey]) : null;
      let lastFig = null;
      const blocks = ps.slice(0, n).map((p, i) => {
        const a = s.answers[p.id];
        const locked = this._partLocked(p);
        const figKey = p.figure ? JSON.stringify(p.figure) : null;   // parts often repeat the same figure: show it once
        const figure = figKey && figKey !== lastFig ? this._buildFigures(p) : null;
        if (figKey) lastFig = figKey;
        const block = h('section', { class: 'pe-part' + (!locked && i === n - 1 && !s.review ? ' is-active' : ''), dataset: { qid: p.id } },
          h('div', { class: 'pe-part-head' }, h('span', { class: 'pe-part-num', text: `Part ${i + 1} of ${ps.length}` })),
          figure,
          h('div', { class: 'pe-prompt', html: md(p.prompt) }),
          this._buildAnswerArea(p, a, locked),
          h('div', { class: 'pe-feedback', hidden: true }));
        if (locked && this.showsFeedback()) this._showFeedback(block, p, a);
        return block;
      });
      const left = ps.length - n;
      const pending = left ? h('p', { class: 'pe-parts-pending', text: `${left} more part${left === 1 ? '' : 's'} — ${s.mode === 'exam' && !s.review ? 'shown when you go on to the next part' : 'shown after you check this one'}` }) : null;
      const card = h('article', { class: 'pe-card pe-card-q pe-card-group', dataset: { qid: q.id } },
        this._buildMeta(q, allDone && this.showsFeedback()), scenario, ...blocks, pending, this._buildActions());
      this._refreshPrimary(card, q);
      return card;
    }

    _buildAnswerArea(q, a, locked) {
      let answerArea;
      if (q.type === 'mc' || q.type === 'multi') {
        const multi = q.type === 'multi';
        const chosen = a ? (multi ? new Set(a.response || []) : a.response) : (multi ? new Set() : null);
        answerArea = h('div', { class: 'pe-options', role: multi ? 'group' : 'radiogroup' },
          ...this._optionsFor(q).map((o, i) => {
            const sel = multi ? chosen.has(o.id) : chosen === o.id;
            const btn = h('button', { type: 'button', class: 'pe-option' + (sel ? ' is-selected' : ''), role: multi ? 'checkbox' : 'radio', 'aria-checked': sel, dataset: { id: o.id }, disabled: locked, onClick: () => this.selectOption(q, o.id) },
              h('span', { class: 'pe-option-key', text: LETTERS[i].toUpperCase() }),
              h('span', { class: 'pe-option-text', html: md(o.text) }));
            return btn;
          }));
        if (multi) answerArea = h('div', {}, h('p', { class: 'pe-muted pe-small', text: 'Select all that apply.' }), answerArea);
      } else if (q.type === 'numeric') {
        const ans = q.answer || {};
        answerArea = h('div', { class: 'pe-numeric' },
          ans.prefix ? h('span', { class: 'pe-affix', text: ans.prefix }) : null,
          h('input', { class: 'pe-input', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: ans.placeholder || 'Your answer', value: a ? a.response : '', disabled: locked, 'aria-label': 'Numeric answer', onInput: (e) => this.setResponse(q, e.target.value, false), onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); this.primaryAction(); } } }),
          ans.suffix ? h('span', { class: 'pe-affix', text: ans.suffix }) : null,
          ans.hint ? h('span', { class: 'pe-muted pe-small pe-inline-md', html: md(ans.hint) }) : null);
      } else if (q.type === 'graph') {
        answerArea = h('div', { class: 'pe-graph-wrap' }, h('div', { class: 'pe-graph' }));
      } else {
        answerArea = h('p', { class: 'pe-error-inline', text: `Unsupported question type "${q.type}".` });
      }
      return answerArea;
    }

    _buildScenario(sc) {
      if (!sc) return null;
      const key = sc.id;
      const body = h('div', { class: 'pe-scenario-body' },
        sc.body ? h('div', { html: md(sc.body) }) : null,
        sc.table ? this._buildTable(sc.table) : null,
        sc.figure ? this._buildFigure(sc.figure) : null);
      const det = h('details', { class: 'pe-scenario', open: !this._scenarioCollapsed[key] },
        h('summary', {}, h('span', { class: 'pe-scenario-tag', text: 'Scenario' }), h('span', { class: 'pe-scenario-title', text: sc.title || 'Refer to the following information' }), h('span', { class: 'pe-scenario-toggle', 'aria-hidden': true })),
        body);
      det.addEventListener('toggle', () => { this._scenarioCollapsed[key] = !det.open; });
      return det;
    }

    _buildTable(t) {
      return h('div', { class: 'pe-table-wrap' },
        t.caption ? h('div', { class: 'pe-table-caption', text: t.caption }) : null,
        h('table', { class: 'pe-table' },
          t.headers ? h('thead', {}, h('tr', {}, ...t.headers.map(x => h('th', { html: md(String(x)) })))) : null,
          h('tbody', {}, ...(t.rows || []).map(r => h('tr', {}, ...r.map((c, i) => h(i === 0 && t.rowHeaders ? 'th' : 'td', { html: md(String(c)) })))))));
    }

    _buildFigure(f) {
      if (!f) return null;
      if (f.type === 'image') return h('figure', { class: 'pe-figure' }, h('img', { src: f.src, alt: f.alt || '' }), f.caption ? h('figcaption', { text: f.caption }) : null);
      if (f.type === 'table') return this._buildTable(f);
      if (f.type === 'graph') return h('figure', { class: 'pe-figure pe-figure-graph' }, h('div', { class: 'pe-static-graph', dataset: { spec: JSON.stringify(f.spec || {}) } }), f.caption ? h('figcaption', { text: f.caption }) : null);
      return null;
    }

    _mountQuestionWidgets(q, card) {
      // static graphs
      card.querySelectorAll('.pe-static-graph').forEach(el => {
        try { new global.EconGraph(el, JSON.parse(el.dataset.spec), { interactive: false }); } catch (e) { el.textContent = 'Figure could not be rendered.'; }
      });
      for (const p of this.partsOf(q).slice(0, this._revealed(q))) {
        if (p.type !== 'graph') continue;
        const a = this.session.answers[p.id];
        const el = this._partEl(card, p);
        const host = el && el.querySelector('.pe-graph');
        if (!host) continue;
        const g = this.graphs[p.id] = new global.EconGraph(host, p.graph, {
          interactive: true, showTasks: true, drawings: a ? a.response : null,
          onChange: (d) => this.setResponse(p, d, false)
        });
        if (this._partLocked(p)) { g.lock(); if (this.showsFeedback()) g.showModel(); }
      }
    }

    _refreshPrimary(card, q) {
      const s = this.session;
      const btn = card.querySelector('.pe-primary-action');
      const p = this.activePart(q);
      const a = s.answers[p.id];
      const last = s.index === s.order.length - 1;
      const has = a && this._hasResponse(p, a.response);
      const morePartsHidden = this._revealed(q) < this.partsOf(q).length;
      if (s.review) { btn.textContent = last ? 'Back to results' : 'Next →'; btn.disabled = false; return; }
      if (s.mode === 'practice') {
        if (a && a.checked) btn.textContent = last ? 'Finish →' : 'Next →';
        else btn.textContent = 'Check answer';
        btn.disabled = !(a && a.checked) && !has;
        btn.classList.toggle('pe-btn-primary', true);
      } else {
        btn.textContent = morePartsHidden && has ? 'Next part →' : last ? 'Finish exam' : 'Next →';
        btn.disabled = false;
      }
    }

    // Rebuild the current card in place (no slide animation) after a part is finished, then bring the
    // newly revealed part into view.
    _rerenderCard() {
      const q = this.currentQuestion();
      const old = this.stageEl.querySelector('.pe-card');
      if (!old) return;
      this._destroyGraphs();
      const card = this._buildQuestionCard(q);
      old.replaceWith(card);
      this._mountQuestionWidgets(q, card);
      const active = card.querySelector('.pe-part.is-active');
      const el = active || card.querySelector('.pe-part:last-of-type .pe-feedback');
      if (el) {
        el.scrollIntoView({ block: active ? 'start' : 'nearest', behavior: REDUCED ? 'auto' : 'smooth' });
        const f = el.querySelector('.pe-option, .pe-input');
        if (f && !('ontouchstart' in window)) f.focus({ preventScroll: true });
        else { const btn = card.querySelector('.pe-primary-action'); if (btn) btn.focus({ preventScroll: true }); }
      }
    }

    _hasResponse(q, r) {
      if (r == null) return false;
      if (q.type === 'multi') return Array.isArray(r) && r.length > 0;
      if (q.type === 'numeric') return String(r).trim() !== '';
      if (q.type === 'graph') return r && Object.keys(r).length > 0;
      return true;
    }

    // ── responses & grading ─────────────────────────────────────────────
    selectOption(q, id) {
      const s = this.session;
      const a = s.answers[q.id];
      if (s.review || this._partLocked(q)) return;
      let resp;
      if (q.type === 'multi') {
        const set = new Set(a && Array.isArray(a.response) ? a.response : []);
        if (set.has(id)) set.delete(id); else set.add(id);
        resp = [...set];
      } else resp = id;
      this.setResponse(q, resp, true);
    }

    setResponse(q, resp, rerender) {
      const s = this.session;
      if (s.review || s.finished) return;
      const prev = s.answers[q.id] || {};
      const entry = Object.assign({}, prev, { response: resp, at: Date.now(), checked: !!prev.checked });
      entry.graded = this.grade(q, resp);
      s.answers[q.id] = entry;
      this.saveSession();
      const card = this.stageEl.querySelector('.pe-card');
      const el = card && this._partEl(card, q);
      if (el && (q.type === 'mc' || q.type === 'multi') && rerender) {
        el.querySelectorAll('.pe-option').forEach(o => {
          const sel = q.type === 'multi' ? resp.includes(o.dataset.id) : resp === o.dataset.id;
          o.classList.toggle('is-selected', sel); o.setAttribute('aria-checked', sel);
        });
      }
      if (card) this._refreshPrimary(card, this.currentQuestion());
      if (s.mode === 'exam') this.progressEl.style.width = pct(this._answeredCount(), s.order.length) + '%';
    }

    grade(q, resp) {
      if (!this._hasResponse(q, resp)) return { correct: false, empty: true };
      if (q.type === 'mc') return { correct: resp === q.answer };
      if (q.type === 'multi') {
        const want = new Set(Array.isArray(q.answer) ? q.answer : [q.answer]);
        const got = new Set(resp);
        return { correct: want.size === got.size && [...want].every(x => got.has(x)) };
      }
      if (q.type === 'numeric') {
        const ans = q.answer || {};
        const n = parseNumber(resp);
        if (!isFinite(n)) return { correct: false, invalid: true };
        const targets = [ans.value].concat(ans.accept || []).filter(v => v != null);
        const ok = targets.some(v => {
          const tol = ans.tolerancePct != null ? Math.abs(v) * ans.tolerancePct / 100 : (ans.tolerance != null ? ans.tolerance : 0.01);
          return Math.abs(n - v) <= tol + 1e-9;
        });
        return { correct: ok, value: n };
      }
      if (q.type === 'graph') {
        try { const r = global.EconGraph.gradeDrawings(q.graph, resp); return { correct: r.ok, results: r.results }; }
        catch (e) { return { correct: false, error: String(e) }; }
      }
      return { correct: false };
    }

    primaryAction() {
      const s = this.session;
      const q = this.currentQuestion();
      const p = this.activePart(q);
      const a = s.answers[p.id];
      if (s.review) { if (s.index === s.order.length - 1) this.renderResults(); else this.go(1); return; }
      if (s.mode === 'practice') {
        if (!(a && a.checked)) { this.checkCurrent(); return; }
      } else if (this._revealed(q) < this.partsOf(q).length && a && this._hasResponse(p, a.response)) {
        // exam: hand in this part (it locks, ungraded) and reveal the next one
        a.submitted = true;
        this.saveSession();
        this._rerenderCard();
        return;
      }
      if (s.index === s.order.length - 1) this.finish(false);
      else this.go(1);
    }

    checkCurrent() {
      const s = this.session;
      const q = this.currentQuestion();
      const p = this.activePart(q);
      const a = s.answers[p.id];
      if (!a || !this._hasResponse(p, a.response)) return;
      a.checked = true;
      a.graded = this.grade(p, a.response);
      this.saveSession();
      this.progressEl.style.width = pct(this._answeredCount(), s.order.length) + '%';
      if (q.parts) { this._rerenderCard(); return; }
      const card = this.stageEl.querySelector('.pe-card');
      card.querySelectorAll('.pe-option, .pe-input').forEach(el => el.disabled = true);
      const g = this.graphs[p.id];
      if (g) { g.lock(); g.showModel(); }
      this._showFeedback(card, q, a);
      this._refreshPrimary(card, q);
      const btn = card.querySelector('.pe-primary-action');
      if (btn) btn.focus({ preventScroll: true });
    }

    _unitBadgeText(q, revealTopic) {
      if (q.unit == null) return revealTopic ? q.topic : 'General';
      const unit = `${this.unitWord} ${q.unit}`;
      if (revealTopic && q.topic) return `${unit} · ${q.topic}`;
      const name = this.cfg.unitNames && this.cfg.unitNames[q.unit];
      return name ? `${unit} · ${name}` : unit;
    }

    _showFeedback(card, q, a) {
      const unitBadge = card.querySelector('.pe-badge-unit');
      if (unitBadge) unitBadge.textContent = this._unitBadgeText(q, true);
      const fb = card.querySelector('.pe-feedback');
      const g = a.graded || this.grade(q, a.response);
      fb.innerHTML = '';
      fb.hidden = false;
      fb.className = 'pe-feedback ' + (g.correct ? 'is-correct' : 'is-wrong');
      const head = h('div', { class: 'pe-feedback-head' }, h('span', { class: 'pe-feedback-icon', text: g.correct ? '✓' : '✕' }), h('b', { text: g.correct ? 'Correct' : 'Not quite' }));
      fb.appendChild(head);
      if (q.type === 'mc' || q.type === 'multi') {
        const want = new Set(Array.isArray(q.answer) ? q.answer : [q.answer]);
        const got = new Set(q.type === 'multi' ? (a.response || []) : [a.response]);
        card.querySelectorAll('.pe-option').forEach(o => {
          const id = o.dataset.id;
          if (want.has(id)) o.classList.add('is-correct');
          else if (got.has(id)) o.classList.add('is-wrong');
        });
        if (!g.correct) {
          const opts = this._optionsFor(q);
          const letters = opts.map((o, i) => want.has(o.id) ? LETTERS[i].toUpperCase() : null).filter(Boolean);
          fb.appendChild(h('p', { class: 'pe-feedback-answer' }, `Correct answer: ${letters.join(', ')}`));
        }
      } else if (q.type === 'numeric') {
        const ans = q.answer || {};
        const shown = ans.display != null ? ans.display : `${ans.prefix || ''}${ans.value}${ans.suffix || ''}`;
        if (g.invalid) fb.appendChild(h('p', { class: 'pe-feedback-answer', text: 'Your entry was not a number. ' + `Correct answer: ${shown}` }));
        else if (!g.correct) fb.appendChild(h('p', { class: 'pe-feedback-answer', text: `Correct answer: ${shown}` }));
      } else if (q.type === 'graph' && g.results) {
        fb.appendChild(h('ul', { class: 'pe-task-results' }, ...g.results.map(r => h('li', { class: r.ok ? 'is-ok' : 'is-bad' }, h('span', { class: 'pe-task-mark', text: r.ok ? '✓' : '✕' }), h('span', { html: md(r.message) })))));
        if (!g.correct) fb.appendChild(h('p', { class: 'pe-muted pe-small', text: 'The dashed green lines/points show a model answer.' }));
      }
      if (q.explanation) fb.appendChild(h('div', { class: 'pe-explanation', html: md(q.explanation) }));
      if (q.source && q.source.note) fb.appendChild(h('p', { class: 'pe-muted pe-small', html: md(q.source.note) }));
      if (ANIM_MS) { fb.classList.add('pe-pop'); }
      const bad = card.querySelector('.pe-option.is-wrong');
      if (bad && ANIM_MS) bad.classList.add('pe-shake');
    }

    toggleFlag(btn) {
      const s = this.session, q = this.currentQuestion();
      s.flags[q.id] = !s.flags[q.id];
      if (!s.flags[q.id]) delete s.flags[q.id];
      const b = btn || this.stageEl.querySelector('.pe-flag');
      if (b) { b.classList.toggle('is-on', !!s.flags[q.id]); b.setAttribute('aria-pressed', !!s.flags[q.id]); }
      this.saveSession();
      if (this.paletteOpen) this._renderPalette();
    }

    go(delta) {
      const s = this.session;
      const next = s.index + delta;
      if (next < 0 || next >= s.order.length) return;
      s.index = next;
      this.saveSession();
      this.renderQuestion(delta);
    }
    goTo(i) {
      const s = this.session;
      if (i < 0 || i >= s.order.length || i === s.index) return;
      const dir = i > s.index ? 1 : -1;
      s.index = i;
      this.saveSession();
      this.renderQuestion(dir);
    }

    togglePalette() {
      this.paletteOpen = !this.paletteOpen;
      this.paletteEl.hidden = !this.paletteOpen;
      this.paletteBtn.classList.toggle('is-on', this.paletteOpen);
      if (this.paletteOpen) this._renderPalette();
    }
    _renderPalette() {
      const s = this.session;
      this.paletteEl.innerHTML = '';
      const grid = h('div', { class: 'pe-palette-grid' }, ...s.order.map((id, i) => {
        const q = this.byId[id];
        let cls = 'pe-pal';
        if (i === s.index) cls += ' is-current';
        if (q && this._itemAnswered(q)) {
          cls += ' is-answered';
          if (this.showsFeedback() && this._itemChecked(q)) cls += this._itemScore(q) === 1 ? ' is-correct' : ' is-wrong';
        }
        if (s.flags[id]) cls += ' is-flagged';
        return h('button', { type: 'button', class: cls, onClick: () => { this.goTo(i); this.togglePalette(); }, 'aria-label': `Question ${i + 1}` }, String(i + 1));
      }));
      const unanswered = s.order.length - this._answeredCount();
      this.paletteEl.appendChild(grid);
      this.paletteEl.appendChild(h('div', { class: 'pe-palette-foot' },
        h('span', { class: 'pe-muted pe-small', text: `${unanswered} unanswered · ${Object.keys(s.flags).length} flagged` }),
        s.review
          ? h('button', { type: 'button', class: 'pe-btn pe-btn-primary pe-btn-sm', onClick: () => this.renderResults() }, 'Back to results')
          : h('button', { type: 'button', class: 'pe-btn pe-btn-primary pe-btn-sm', onClick: () => this.finish(false) }, s.mode === 'exam' ? 'Submit exam' : 'Finish & see results')));
    }

    confirmExit() {
      if (confirm('Leave this session? Your progress is saved and you can resume it from the start screen.')) { this._stopTimer(); this.renderStart(); }
    }

    // ── finish & results ────────────────────────────────────────────────
    finish(auto) {
      const s = this.session;
      if (s.finished) { this.renderResults(); return; }
      s.order = s.order.filter(id => this.byId[id]);   // drop questions removed from the banks since the session began
      const unanswered = s.order.length - this._answeredCount();
      if (!auto && unanswered > 0 && !confirm(`You have ${unanswered} unanswered question${unanswered === 1 ? '' : 's'}. Finish anyway?`)) return;
      this._stopTimer();
      for (const id of s.order) {
        for (const p of this.partsOf(this.byId[id])) {
          const a = s.answers[p.id] || (s.answers[p.id] = { response: null, at: Date.now() });
          a.checked = true;
          a.graded = this.grade(p, a.response);
        }
      }
      s.finished = true;
      s.finishedAt = Date.now();
      const correct = Math.round(10 * s.order.reduce((t, id) => t + this._itemScore(this.byId[id]), 0)) / 10;
      this.store.history = (this.store.history || []).concat([{ at: s.finishedAt, mode: s.mode, correct, total: s.order.length, pct: pct(correct, s.order.length), elapsed: Math.round(s.elapsed) }]).slice(-30);
      this.store.lastResult = s;
      this.clearSession();
      this.renderResults();
    }

    renderResults() {
      this.screen = 'results';
      const s = this.session;
      const root = this.root;
      root.innerHTML = '';
      const total = s.order.length;
      const score = {};   // id → 0–1 (multi-part questions earn a share per correct part)
      for (const id of s.order) score[id] = this._itemScore(this.byId[id]);
      const num = (x) => Number.isInteger(x) ? String(x) : x.toFixed(1);
      const correct = Math.round(10 * s.order.reduce((t, id) => t + score[id], 0)) / 10;
      const p = pct(correct, total);
      const missed = s.order.filter(id => score[id] < 1);

      const byUnit = {}, bySource = {}, byType = {}, byGroup = {};
      const bump = (m, k, ok) => { m[k] = m[k] || { n: 0, ok: 0 }; m[k].n++; m[k].ok += ok; };
      for (const id of s.order) {
        const q = this.byId[id];
        bump(byUnit, q.unit != null ? q.unit : 'none', score[id]);
        bump(bySource, q.source.label, score[id]);
        // question types are counted per part, so a multi-part question shows up under each type it uses
        for (const part of this.partsOf(q)) bump(byType, part.kind || part.type, s.answers[part.id].graded.correct ? 1 : 0);
        if (this.blueprint) bump(byGroup, this.blueprintGroup(q) ?? 'none', score[id]);
      }
      const breakdown = (title, map, labelFn) => h('div', { class: 'pe-breakdown' },
        h('h3', { text: title }),
        ...Object.keys(map).sort((a, b) => (a === 'none') - (b === 'none') || (isNaN(a) ? a.localeCompare(b) : a - b)).map(k => {
          const r = map[k], pp = pct(r.ok, r.n);
          return h('div', { class: 'pe-bd-row' },
            h('span', { class: 'pe-bd-label', text: labelFn(k) }),
            h('span', { class: 'pe-bd-bar' }, h('span', { class: 'pe-bd-fill ' + (pp >= 80 ? 'is-good' : pp >= 60 ? 'is-ok' : 'is-low'), style: { width: pp + '%' } })),
            h('span', { class: 'pe-bd-num', text: `${num(r.ok)}/${r.n}` }));
        }));

      const ring = (() => {
        const r = 52, c = 2 * Math.PI * r;
        const wrap = h('div', { class: 'pe-ring ' + (p >= 80 ? 'is-good' : p >= 60 ? 'is-ok' : 'is-low') });
        wrap.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="pe-ring-bg" cx="60" cy="60" r="${r}"/><circle class="pe-ring-fg" cx="60" cy="60" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c}"/></svg>`;
        wrap.appendChild(h('div', { class: 'pe-ring-text' }, h('b', { text: '0%' }), h('span', { text: `${num(correct)} / ${total}` })));
        requestAnimationFrame(() => {
          const fg = wrap.querySelector('.pe-ring-fg');
          fg.style.strokeDashoffset = c * (1 - p / 100);
          const b = wrap.querySelector('b');
          const t0 = performance.now(), dur = REDUCED ? 0 : 900;
          const step = (t) => { const k = dur ? Math.min(1, (t - t0) / dur) : 1; b.textContent = Math.round(p * (1 - Math.pow(1 - k, 3))) + '%'; if (k < 1) requestAnimationFrame(step); };
          requestAnimationFrame(step);
          setTimeout(() => { b.textContent = p + '%'; }, dur + 50); // rAF can be throttled in background tabs
        });
        return wrap;
      })();

      const typeLabel = { mc: 'Multiple choice', tf: 'True / false', multi: 'Select all', numeric: 'Numeric', graph: 'Graph drawing', multipart: 'Multi-part' };
      const verdict = p >= 90 ? 'Excellent — you are in great shape.' : p >= 80 ? 'Strong. Review the misses and you are there.' : p >= 65 ? 'Decent foundation — focus on the weakest units below.' : 'Keep going: work through the missed questions, then retry.';

      root.appendChild(h('div', { class: 'pe-shell pe-results' },
        h('header', { class: 'pe-topbar' },
          h('button', { type: 'button', class: 'pe-back', onClick: () => this.renderStart() }, '←', h('span', { text: ' Start screen' })),
          h('div', { class: 'pe-topbar-title' }, h('span', { class: 'pe-course', text: this.cfg.course || '' }), h('span', { class: 'pe-topbar-sep' }), h('span', { text: 'Results' }))),
        h('main', { class: 'pe-stage' },
          h('section', { class: 'pe-card pe-card-results' },
            h('div', { class: 'pe-results-hero' },
              ring,
              h('div', { class: 'pe-results-text' },
                h('h1', { class: 'pe-title', text: s.mode === 'exam' ? 'Exam simulation complete' : 'Practice complete' }),
                h('p', { class: 'pe-subtitle', text: verdict }),
                h('p', { class: 'pe-muted pe-small', text: `${s.mode === 'exam' ? 'Time used: ' + fmtTime(s.elapsed) + ' of ' + fmtTime(s.timeLimit) + ' · ' : ''}${Object.keys(s.flags).length} flagged · ${missed.length} to review` }))),
            h('div', { class: 'pe-results-actions' },
              h('button', { type: 'button', class: 'pe-btn pe-btn-primary', onClick: () => this.startReview(0) }, 'Review all questions'),
              missed.length ? h('button', { type: 'button', class: 'pe-btn', onClick: () => this.startReview(s.order.indexOf(missed[0])) }, `Review ${missed.length} missed`) : null,
              missed.length ? h('button', { type: 'button', class: 'pe-btn', onClick: () => this.startSession({ mode: 'practice', shuffle: true, count: 'all' }, missed) }, 'Retry missed questions') : null,
              h('button', { type: 'button', class: 'pe-btn pe-btn-ghost', onClick: () => this.renderStart() }, 'New session')),
            h('div', { class: 'pe-breakdowns' },
              this.blueprint ? breakdown(this.cfg.exam.blueprintTitle || 'By exam topic', byGroup, k => k === 'none' ? 'Other' : `${this.blueprint[k].label} (${this.blueprint[k].n} on the exam)`) : null,
              breakdown(`By ${this.unitNoun}`, byUnit, k => k === 'none' ? 'General' : `${this.unitWord} ${k} · ${this.unitName(Number(k))}`),
              breakdown('By source', bySource, k => k),
              breakdown('By question type', byType, k => typeLabel[k] || k)),
            missed.length ? h('div', { class: 'pe-missed' },
              h('h3', { text: 'Missed questions' }),
              h('ol', {}, ...missed.map(id => {
                const q = this.byId[id], i = s.order.indexOf(id);
                const sc = q.parts && q.scenarioKey && this.scenarios[q.scenarioKey];
                const text = String(sc && sc.title ? sc.title : q.prompt);
                const partial = q.parts ? h('span', { class: 'pe-muted pe-small', text: ` · ${Math.round(score[id] * q.parts.length)}/${q.parts.length} parts` }) : null;
                return h('li', {}, h('button', { type: 'button', class: 'pe-link', onClick: () => this.startReview(i) }, `Q${i + 1}`), ' ', h('span', { class: 'pe-badge pe-badge-' + (q.source.kind || 'custom'), text: this.sourceText(q) }), partial, ' ', h('span', { class: 'pe-missed-text', html: md(text.slice(0, 140) + (text.length > 140 ? '…' : '')) }));
              }))) : null))));
    }

    // Review = walk through the finished session with feedback visible, inputs locked.
    startReview(index) {
      const s = this.session;
      s.index = index;
      s.review = true;
      this.renderQuiz();
      // replace the palette's finish button semantics
      this.paletteBtn.textContent = 'Questions';
      const back = this.root.querySelector('.pe-back');
      back.replaceWith(h('button', { type: 'button', class: 'pe-back', onClick: () => this.renderResults() }, '←', h('span', { text: ' Results' })));
    }

    // ── keyboard ────────────────────────────────────────────────────────
    _onKey(e) {
      if (this.screen !== 'quiz' || !this.session) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!this.currentQuestion()) return;
      const q = this.activePart();   // keys answer the part being worked on
      const k = e.key;
      if (k === 'ArrowRight') { e.preventDefault(); this.go(1); return; }
      if (k === 'ArrowLeft') { e.preventDefault(); this.go(-1); return; }
      if (k === 'Enter') { e.preventDefault(); this.primaryAction(); return; }
      if (k === 'f' || k === 'F') { e.preventDefault(); this.toggleFlag(); return; }
      if ((k === 'h' || k === 'H') && this.session.mode !== 'exam') { e.preventDefault(); this.toggleHint(); return; }
      if ((q.type === 'mc' || q.type === 'multi') && q.options) {
        let idx = -1;
        if (/^[1-9]$/.test(k)) idx = Number(k) - 1;
        else if (/^[a-jA-J]$/.test(k)) idx = LETTERS.indexOf(k.toLowerCase());
        const opts = this._optionsFor(q);
        if (idx >= 0 && idx < opts.length) { e.preventDefault(); this.selectOption(q, opts[idx].id); }
      }
    }
  }

  const PracticeEngine = {
    mount(root, config) { const e = new Engine(root, config); e.init(); return e; },
    _internals: { md, sanitize, parseNumber }
  };
  global.PracticeEngine = PracticeEngine;
})(window);
