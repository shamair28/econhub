/* site/search.js — Modular Spotlight Search for the Study Hub.
 *
 * Public API (window.HubSearch):
 *   open(query?)             open the Spotlight modal (optionally prefilled)
 *   close()                  close the modal and restore prior focus
 *   toggle()                 toggle open/close
 *   setScope(scope)          filter by 'all' | 'page' | '<COURSE_CODE>'
 *   registerSource(source)   register a custom search source:
 *                              { id: string, load: () => Item[] | Promise<Item[]> }
 *   mountTrigger(el)         wire a trigger button (click + ⌘K / Ctrl K label)
 *
 * Built-in sources:
 *   1. hub-sitemap       sync items from window.HUB_SITE (courses, chapters, tools, tool anchors)
 *   2. hub-current-page  sync sections from the current page's DOM (<main.page > section[id]>)
 *   3. hub-site-index    lazy-fetched /site/search-index.json (every section across the entire site)
 *
 * Integration: site/site.js lazy-loads this file on every shell page and mounts #searchBtn.
 * CSS (site/search.css) is lazy-loaded on first open so zero extra weight hits initial paint.
 */
(function () {
  'use strict';

  const V = ((document.currentScript && document.currentScript.src) || '').match(/\?v=\d+/);
  const VQ = V ? V[0] : '';
  const SITE = window.HUB_SITE || { courses: [], events: [] };
  const IS_MAC = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
  const RECENT_KEY = 'hub:search-recent';
  const MAX_RESULTS = 28;
  const MAX_RECENT = 6;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const stripHtml = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&ndash;/g, '–').replace(/&mdash;/g, '—').replace(/\s+/g, ' ').trim();
  const norm = s => String(s || '').toLowerCase()
    .replace(/[–—−]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

  /* Normalize current page pathname to clean route form (e.g. /1BB3/1BB3-ch11.html → /1BB3/ch11) */
  function canonicalPath(p) {
    let s = (p || location.pathname).replace(/\/+$/, '') || '/';
    let m;
    if ((m = s.match(/^\/([0-9A-Za-z]{4})\/\1-ch(\d+)(?:\.html?)?$/i))) return '/' + m[1].toUpperCase() + '/ch' + m[2];
    if ((m = s.match(/^\/([0-9A-Za-z]{4})\/\1-graphlab(?:\.html?)?$/i))) return '/' + m[1].toUpperCase() + '/graphs';
    if ((m = s.match(/^\/([0-9A-Za-z]{4})\/\1-takeaways(?:\.html?)?$/i))) return '/' + m[1].toUpperCase() + '/takeaways';
    if ((m = s.match(/^\/([0-9A-Za-z]{4})\/\1-testbank(?:\.html?)?$/i))) return '/' + m[1].toUpperCase() + '/testbank';
    return s;
  }

  const PAGE_PATH = canonicalPath(location.pathname);
  const PAGE_COURSE = (document.body.dataset.course || (PAGE_PATH.match(/^\/([0-9A-Z]{4})\//) || [])[1] || '').toUpperCase() || null;

  /* ── recent jumps storage ── */
  function getRecent() {
    try {
      const a = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function pushRecent(item) {
    try {
      const rec = { u: item.u, c: item.c || '', t: item.t, p: item.p || '', n: item.n || '•', k: item.k || 'sec', w: item.w || null };
      const list = [rec, ...getRecent().filter(x => x.u !== rec.u)].slice(0, MAX_RECENT);
      localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    } catch (e) { /* private mode */ }
  }
  function clearRecent() {
    try { localStorage.removeItem(RECENT_KEY); } catch (e) {}
  }

  /* ── lazy CSS loader ── */
  let cssReady = null;
  function loadCss() {
    if (cssReady) return cssReady;
    cssReady = new Promise(res => {
      if ($('link[data-sp-css]')) return res();
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = '/site/search.css' + VQ;
      l.dataset.spCss = '';
      l.onload = l.onerror = () => res();
      document.head.appendChild(l);
      setTimeout(res, 2000);
    });
    return cssReady;
  }

  /* ── pluggable source registry ── */
  const sources = [];
  const loadedBySource = new Map();
  let allItems = [];
  let indexState = 'idle'; // idle | loading | ready | error

  function prepareItem(raw) {
    const it = {
      u: raw.u,
      c: raw.c || '',
      k: raw.k || 'sec',
      t: raw.t || '',
      p: raw.p || '',
      n: raw.n || '•',
      ch: raw.ch != null ? raw.ch : null,
      w: raw.w != null ? raw.w : null,
      h: raw.h || '',
      b: raw.b || '',
      _path: canonicalPath((raw.u || '').split('#')[0] || '/'),
    };
    const metaBits = [
      it.c,
      it.ch != null ? `ch${it.ch} ch ${it.ch} chapter ${it.ch}` : '',
      it.w != null ? `wk${it.w} week ${it.w}` : '',
      it.k === 'lab' ? 'graph lab interactive' : '',
      it.k === 'tool' ? 'practice test tool interactive' : '',
    ].filter(Boolean).join(' ');
    it._t = norm(it.t);
    it._p = norm(it.p);
    it._h = norm(it.h);
    it._b = norm(it.b);
    it._m = norm(metaBits);
    it._all = `${it._t} ${it._h} ${it._p} ${it._m} ${it._b}`;
    return it;
  }

  function rebuildCorpus() {
    const byUrl = new Map();
    for (const src of sources) {
      const items = loadedBySource.get(src.id) || [];
      for (const it of items) {
        if (!it || !it.u) continue;
        const existing = byUrl.get(it.u);
        // Live DOM current-page items win over static JSON for the same URL
        if (!existing || src.priority > existing._prio) {
          it._prio = src.priority || 0;
          byUrl.set(it.u, it);
        }
      }
    }
    allItems = Array.from(byUrl.values());
  }

  function registerSource(src) {
    if (!src || !src.id || typeof src.load !== 'function') return;
    if (sources.some(s => s.id === src.id)) return;
    sources.push({ id: src.id, load: src.load, priority: src.priority || 0, lazy: !!src.lazy });
    if (!src.lazy) {
      Promise.resolve(src.load()).then(items => {
        loadedBySource.set(src.id, (items || []).map(prepareItem));
        rebuildCorpus();
        if (isOpen) render();
      }).catch(() => {});
    }
  }

  function ensureLazySources() {
    if (indexState === 'loading' || indexState === 'ready') return;
    indexState = 'loading';
    if (isOpen) updateStatus();
    const pending = sources.filter(s => s.lazy && !loadedBySource.has(s.id)).map(src =>
      Promise.resolve(src.load()).then(items => {
        loadedBySource.set(src.id, (items || []).map(prepareItem));
      })
    );
    Promise.all(pending).then(() => {
      indexState = 'ready';
      rebuildCorpus();
      if (isOpen) render();
    }).catch(() => {
      indexState = 'error';
      if (isOpen) updateStatus();
    });
  }

  /* ── Built-in Source 1: HUB_SITE sitemap (courses, chapters, tools, deep links) ── */
  registerSource({
    id: 'hub-sitemap',
    priority: 10,
    load() {
      const out = [];
      for (const c of SITE.courses || []) {
        const cname = `${c.dept} ${c.code}`;
        out.push({
          u: `/#c-${c.code}`,
          c: c.code,
          k: 'course',
          t: `${cname} — ${c.title}`,
          p: 'Course overview',
          n: c.code.slice(0, 4),
          h: stripHtml(c.book),
          b: `${c.chapters.length} chapter lessons · ${(c.tools || []).length} prep tools`,
        });
        for (const ch of c.chapters || []) {
          out.push({
            u: `/${c.code}/ch${ch.n}`,
            c: c.code,
            k: 'ch',
            ch: ch.n,
            w: ch.week || null,
            t: `Chapter ${ch.n}: ${ch.title}`,
            p: `${cname} · ${c.title}`,
            n: `Ch ${ch.n}`,
            h: ch.week ? `Week ${ch.week}` : '',
            b: `Full lesson page for ${cname} Chapter ${ch.n}`,
          });
        }
        for (const t of c.tools || []) {
          out.push({
            u: t.href,
            c: c.code,
            k: 'tool',
            t: t.title,
            p: `${cname} · ${t.kind}`,
            n: t.icon || '★',
            h: t.kind,
            b: stripHtml(t.desc),
          });
          if (t.chapters && !Array.isArray(t.chapters)) {
            for (const [chN, links] of Object.entries(t.chapters)) {
              for (const [hash, label] of links) {
                if (!hash || hash.startsWith('?')) continue;
                out.push({
                  u: `${t.href}${hash}`,
                  c: c.code,
                  k: t.href.includes('graphs') ? 'lab' : 'tool',
                  ch: Number(chN) || null,
                  t: label,
                  p: `${cname} · ${t.title}`,
                  n: t.icon || '↗',
                  h: `Ch. ${chN} · ${t.kind}`,
                  b: stripHtml(t.desc),
                });
              }
            }
          }
        }
      }
      return out;
    }
  });

  /* ── Built-in Source 2: Live sections on the current page ── */
  function readCurrentPageSections() {
    const secs = $$('main.page > section[id]').filter(s => s.id !== 'footer');
    if (!secs.length) return [];
    const h1 = $('main.page h1');
    const pageTitle = h1 ? h1.textContent.trim() : document.title;
    const chAttr = document.body.dataset.chapter ? Number(document.body.dataset.chapter) : null;
    const course = (SITE.courses || []).find(c => c.code === PAGE_COURSE);
    const chObj = course && chAttr ? (course.chapters || []).find(ch => ch.n === chAttr) : null;
    const kind = PAGE_PATH.includes('/graphs') ? 'lab' : PAGE_PATH.includes('/takeaways') ? 'takeaway' : 'sec';
    const parent = chObj ? `Ch. ${chObj.n} · ${chObj.title}` : pageTitle;

    return secs.map(s => {
      const h2 = $('h2', s);
      const lab = $('.section-number', s);
      const labTxt = lab ? lab.textContent.trim() : '';
      const nm = labTxt.match(/\d+[A-Za-z]?/);
      const tag = kind === 'lab' ? 'Lab' : nm ? '§' + nm[0] : /practice/i.test(labTxt + s.id) ? '✎' : /summary/i.test(labTxt + s.id) ? 'Σ' : '•';
      const heads = $$('h3, h4, .example-label, .callout > strong:first-child', s)
        .map(e => e.textContent.trim()).filter(Boolean).slice(0, 8).join(' · ');
      const clone = s.cloneNode(true);
      $$('script, style, svg, button, .xp-sec', clone).forEach(e => e.remove());
      const body = clone.textContent.replace(/\s+/g, ' ').trim().slice(0, 700);
      return {
        u: `${PAGE_PATH}#${s.id}`,
        c: PAGE_COURSE || '',
        k: kind,
        ch: chAttr,
        w: chObj && chObj.week ? chObj.week : null,
        t: h2 ? h2.textContent.trim() : s.id,
        p: parent,
        n: tag,
        h: heads,
        b: body,
      };
    });
  }

  registerSource({
    id: 'hub-current-page',
    priority: 20,
    load: readCurrentPageSections
  });

  /* ── Built-in Source 3: Full-site static search index (lazy-loaded on first open) ── */
  registerSource({
    id: 'hub-site-index',
    priority: 5,
    lazy: true,
    load() {
      return fetch('/site/search-index.json' + VQ)
        .then(r => (r.ok ? r.json() : { items: [] }))
        .then(j => (j && Array.isArray(j.items) ? j.items : []));
    }
  });

  /* ── Search scoring & snippet highlighting ── */
  const WORD_BOUNDARY_CACHE = new Map();
  function wordRegex(tok) {
    let re = WORD_BOUNDARY_CACHE.get(tok);
    if (!re) {
      const safe = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      re = new RegExp(`(?:^|[^a-z0-9])${safe}`, 'i');
      WORD_BOUNDARY_CACHE.set(tok, re);
    }
    return re;
  }

  function scoreItem(it, tokens, phrase) {
    for (let i = 0; i < tokens.length; i++) {
      if (!it._all.includes(tokens[i])) return 0;
    }
    let s = 0;
    if (phrase.length >= 2) {
      if (it._t === phrase) s += 160;
      else if (it._t.startsWith(phrase)) s += 105;
      else if (it._t.includes(phrase)) s += 78;
      else if (it._h.includes(phrase)) s += 46;
      else if (it._b.includes(phrase)) s += 26;
    }
    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i];
      const wr = wordRegex(tk);
      if (it._t.includes(tk)) {
        s += wr.test(it._t) ? 40 : 24;
      } else if (it._h.includes(tk)) {
        s += wr.test(it._h) ? 24 : 14;
      } else if (it._p.includes(tk) || it._m.includes(tk)) {
        s += wr.test(it._p + ' ' + it._m) ? 18 : 10;
      } else if (it._b.includes(tk)) {
        s += wr.test(it._b) ? 11 : 6;
      }
    }
    // Gentle structural & contextual boosts
    if (it.k === 'ch' || it.k === 'tool' || it.k === 'course') s += 8;
    if (it.k === 'lab') s += 4;
    if (PAGE_COURSE && it.c === PAGE_COURSE) s += 10;
    if (it._path === PAGE_PATH) s += 6;
    return s;
  }

  function highlight(text, tokens) {
    if (!text) return '';
    if (!tokens.length) return esc(text);
    const pats = tokens
      .filter(t => t.length >= 2 || tokens.length === 1)
      .sort((a, b) => b.length - a.length)
      .map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/-/g, '[-–—−]'));
    if (!pats.length) return esc(text);
    const re = new RegExp(`(${pats.join('|')})`, 'gi');
    const parts = String(text).split(re);
    return parts.map((p, idx) => (idx % 2 === 1 ? `<mark>${esc(p)}</mark>` : esc(p))).join('');
  }

  function makeSnippet(it, tokens) {
    const src = it.b || it.h || '';
    if (!src) return '';
    if (!tokens.length) return src.slice(0, 140) + (src.length > 140 ? '…' : '');
    const low = norm(src);
    let bestPos = -1;
    for (const tk of tokens) {
      const idx = low.indexOf(tk);
      if (idx !== -1 && (bestPos === -1 || idx < bestPos)) bestPos = idx;
    }
    if (bestPos === -1) {
      const alt = it.h || src;
      return alt.slice(0, 140) + (alt.length > 140 ? '…' : '');
    }
    const start = Math.max(0, bestPos - 44);
    const end = Math.min(src.length, start + 150);
    let snip = src.slice(start, end).trim();
    if (start > 0) snip = '…' + snip.replace(/^\S*\s+/, '');
    if (end < src.length) snip = snip.replace(/\s+\S*$/, '') + '…';
    return snip;
  }

  /* ── Spotlight DOM & state ── */
  let scrim, dialog, input, clearBtn, scopesEl, bodyEl, statEl;
  let isOpen = false;
  let scope = 'all';
  let activeIdx = 0;
  let flatRows = [];
  let lastFocus = null;

  function availableScopes() {
    const list = [{ id: 'all', label: 'All' }];
    if (loadedBySource.get('hub-current-page')?.length) {
      list.push({ id: 'page', label: 'This page', course: PAGE_COURSE });
    }
    for (const c of SITE.courses || []) {
      list.push({ id: c.code, label: c.code, course: c.code });
    }
    return list;
  }

  function buildModal() {
    if (scrim) return;
    scrim = document.createElement('div');
    scrim.className = 'sp-scrim';
    scrim.id = 'hubSearchScrim';
    scrim.hidden = true;
    scrim.innerHTML = `
      <div class="sp-dialog" role="dialog" aria-modal="true" aria-label="Search Study Hub">
        <div class="sp-head">
          <svg class="sp-glass" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7.5"></circle><path d="m20 20-3.8-3.8"></path>
          </svg>
          <input class="sp-input" id="spInput" type="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
            placeholder="Search chapters, concepts, graphs, weeks…"
            role="combobox" aria-expanded="true" aria-controls="spList" aria-autocomplete="list">
          <button class="sp-clear" id="spClear" type="button" aria-label="Clear search" hidden>✕</button>
          <button class="sp-esc" id="spEsc" type="button" title="Close (Esc)">ESC</button>
        </div>
        <div class="sp-scopes" id="spScopes" role="tablist" aria-label="Filter by course"></div>
        <div class="sp-body" id="spBody"></div>
        <div class="sp-foot">
          <div class="sp-hints">
            <span class="sp-hint"><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
            <span class="sp-hint"><kbd>↵</kbd> open</span>
            <span class="sp-hint"><kbd>Tab</kbd> scope</span>
            <span class="sp-hint"><kbd>Esc</kbd> close</span>
          </div>
          <span class="sp-stat" id="spStat"></span>
        </div>
      </div>`;
    document.body.appendChild(scrim);

    dialog = $('.sp-dialog', scrim);
    input = $('#spInput', scrim);
    clearBtn = $('#spClear', scrim);
    scopesEl = $('#spScopes', scrim);
    bodyEl = $('#spBody', scrim);
    statEl = $('#spStat', scrim);

    scrim.addEventListener('mousedown', e => { if (e.target === scrim) close(); });
    $('#spEsc', scrim).addEventListener('click', close);
    clearBtn.addEventListener('click', () => { input.value = ''; input.focus(); render(); });
    input.addEventListener('input', () => { activeIdx = 0; render(); });
    input.addEventListener('keydown', onInputKey);

    scopesEl.addEventListener('click', e => {
      const btn = e.target.closest('.sp-scope');
      if (!btn) return;
      setScope(btn.dataset.scope);
      input.focus();
    });

    bodyEl.addEventListener('click', e => {
      const tip = e.target.closest('.sp-tip-q');
      if (tip) {
        input.value = tip.dataset.q || '';
        activeIdx = 0;
        render();
        input.focus();
        return;
      }
      if (e.target.closest('#spClearRec')) {
        clearRecent();
        render();
        return;
      }
      const a = e.target.closest('.sp-item');
      if (!a) return;
      const idx = Number(a.dataset.idx);
      const item = flatRows[idx];
      if (!item) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) {
        pushRecent(item);
        return; // let browser open new tab
      }
      e.preventDefault();
      navigateTo(item);
    });

    bodyEl.addEventListener('mousemove', e => {
      const a = e.target.closest('.sp-item');
      if (!a) return;
      const idx = Number(a.dataset.idx);
      if (!Number.isNaN(idx) && idx !== activeIdx) {
        setActive(idx, false);
      }
    });
  }

  function renderScopes() {
    const list = availableScopes();
    if (!list.some(s => s.id === scope)) scope = 'all';
    scopesEl.innerHTML = list.map(s => {
      const on = s.id === scope;
      const dc = s.course ? ` data-course="${esc(s.course)}"` : '';
      const dot = s.course && s.id !== 'page' ? '<span class="sp-dot" aria-hidden="true"></span>' : '';
      return `<button class="sp-scope${on ? ' is-on' : ''}" type="button" role="tab" aria-selected="${on}" data-scope="${esc(s.id)}"${dc}>${dot}${esc(s.label)}</button>`;
    }).join('');
  }

  function filterByScope(items) {
    if (scope === 'all') return items;
    if (scope === 'page') return items.filter(it => it._path === PAGE_PATH);
    return items.filter(it => it.c === scope);
  }

  function renderRow(it, idx, tokens) {
    const act = idx === activeIdx;
    const dc = it.c ? ` data-course="${esc(it.c)}"` : '';
    const snip = tokens.length ? makeSnippet(it, tokens) : (it.k === 'tool' || it.k === 'course' ? it.b : '');
    const titleHtml = highlight(it.t, tokens);
    const pill = it.c ? `<span class="sp-pill">${esc(it.c)}</span>` : '';
    const wk = it.w ? `<span class="sp-wk">Week ${it.w}</span>` : '';
    return `<li><a class="sp-item${act ? ' is-act' : ''}" id="spOpt${idx}" role="option" aria-selected="${act}" data-idx="${idx}" href="${esc(it.u)}"${dc}>
      <span class="sp-ico" aria-hidden="true">${esc(it.n || '•')}</span>
      <span class="sp-main">
        <span class="sp-row1"><span class="sp-title">${titleHtml}</span>${pill}${wk}</span>
        ${it.p ? `<span class="sp-meta">${highlight(it.p, tokens)}</span>` : ''}
        ${snip ? `<span class="sp-snip">${highlight(snip, tokens)}</span>` : ''}
      </span>
      <span class="sp-go" aria-hidden="true">↵</span>
    </a></li>`;
  }

  function updateStatus(count, hasQuery) {
    if (!statEl) return;
    if (indexState === 'loading') {
      statEl.textContent = 'Loading full index…';
    } else if (hasQuery) {
      statEl.textContent = count === 0 ? 'No matches' : `${count}${count >= MAX_RESULTS ? '+' : ''} results`;
    } else {
      statEl.textContent = `${allItems.length} indexed items`;
    }
  }

  function render() {
    if (!scrim) return;
    renderScopes();
    const rawQ = input.value;
    clearBtn.hidden = !rawQ;
    const q = norm(rawQ);
    const tokens = q ? q.split(' ').filter(Boolean) : [];
    flatRows = [];

    if (!tokens.length) {
      const groups = [];
      // 1. Recent jumps (filtered by scope if active)
      const rec = getRecent()
        .map(r => allItems.find(it => it.u === r.u) || prepareItem(r))
        .filter(it => scope === 'all' || (scope === 'page' ? it._path === PAGE_PATH : it.c === scope));
      if (rec.length) {
        groups.push({ label: 'Recent', action: '<button class="sp-group-act" id="spClearRec" type="button">Clear</button>', items: rec });
      }
      // 2. Current page sections (when on a lesson/graphlab page and scope allows)
      const hereSecs = (loadedBySource.get('hub-current-page') || []).filter(it => scope === 'all' || scope === 'page' || it.c === scope);
      if (hereSecs.length) {
        groups.push({ label: 'On this page', items: hereSecs.slice(0, 10) });
      }
      // 3. Quick jumps: tools + chapters (filtered by scope or current course)
      const pool = filterByScope(allItems);
      const quickTools = pool.filter(it => it.k === 'tool');
      const quickCh = pool.filter(it => it.k === 'ch');
      if (scope !== 'page' && quickTools.length) {
        groups.push({ label: 'Interactive prep & tools', items: quickTools.slice(0, 6) });
      }
      if (scope !== 'page' && !hereSecs.length && quickCh.length) {
        groups.push({ label: scope === 'all' ? 'Chapters' : `${scope} Chapters`, items: quickCh.slice(0, 12) });
      }

      let html = '';
      for (const g of groups) {
        html += `<div class="sp-group"><span>${esc(g.label)}</span>${g.action || ''}</div><ul class="sp-list" id="${!html ? 'spList' : ''}" role="listbox">`;
        for (const it of g.items) {
          const idx = flatRows.length;
          flatRows.push(it);
          html += renderRow(it, idx, []);
        }
        html += '</ul>';
      }
      if (!flatRows.length) {
        html = `<div class="sp-empty"><strong>Search the Study Hub</strong>Type a concept, chapter, graph, or week number.</div>`;
      }
      bodyEl.innerHTML = html;
      activeIdx = Math.min(activeIdx, Math.max(0, flatRows.length - 1));
      syncAriaActive();
      updateStatus(flatRows.length, false);
      return;
    }

    // Scored search
    const pool = filterByScope(allItems);
    const scored = [];
    for (let i = 0; i < pool.length; i++) {
      const sc = scoreItem(pool[i], tokens, q);
      if (sc > 0) scored.push({ it: pool[i], sc });
    }
    scored.sort((a, b) => b.sc - a.sc || a.it.t.localeCompare(b.it.t));
    const top = scored.slice(0, MAX_RESULTS).map(x => x.it);
    flatRows = top;
    activeIdx = Math.min(activeIdx, Math.max(0, flatRows.length - 1));

    if (!top.length) {
      const tips = ['expansionary', 'multiplier', 'elasticity', 'operating band', 'shift or move along', 'phillips curve'];
      bodyEl.innerHTML = `<div class="sp-empty">
        <strong>No matches for “${esc(rawQ.trim())}”${scope !== 'all' ? ` in ${esc(scope === 'page' ? 'this page' : scope)}` : ''}</strong>
        Try another keyword${scope !== 'all' ? ', or press Tab to search all courses' : ''}.
        <div class="sp-tips">${tips.map(t => `<button class="sp-tip-q" type="button" data-q="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      </div>`;
      syncAriaActive();
      updateStatus(0, true);
      return;
    }

    bodyEl.innerHTML = `<div class="sp-group"><span>Results</span></div><ul class="sp-list" id="spList" role="listbox">${top.map((it, i) => renderRow(it, i, tokens)).join('')}</ul>`;
    syncAriaActive();
    updateStatus(scored.length, true);
  }

  function syncAriaActive() {
    if (flatRows.length && activeIdx >= 0) {
      input.setAttribute('aria-activedescendant', `spOpt${activeIdx}`);
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function setActive(idx, scroll) {
    const prev = $('.sp-item.is-act', bodyEl);
    if (prev) { prev.classList.remove('is-act'); prev.setAttribute('aria-selected', 'false'); }
    activeIdx = idx;
    const next = $(`#spOpt${idx}`, bodyEl);
    if (next) {
      next.classList.add('is-act');
      next.setAttribute('aria-selected', 'true');
      if (scroll) next.scrollIntoView({ block: 'nearest' });
    }
    syncAriaActive();
  }

  function navigateTo(item) {
    pushRecent(item);
    const [rawPath, hash] = item.u.split('#');
    const targetPath = canonicalPath(rawPath || '/');
    close();
    if (targetPath === PAGE_PATH && hash) {
      const target = document.getElementById(decodeURIComponent(hash));
      if (target) {
        history.pushState(null, '', '#' + hash);
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        target.classList.remove('sp-flash');
        void target.offsetWidth;
        target.classList.add('sp-flash');
        return;
      }
    }
    location.href = item.u;
  }

  function onInputKey(e) {
    if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) {
      e.preventDefault();
      if (flatRows.length) setActive((activeIdx + 1) % flatRows.length, true);
    } else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) {
      e.preventDefault();
      if (flatRows.length) setActive((activeIdx - 1 + flatRows.length) % flatRows.length, true);
    } else if (e.key === 'Enter') {
      const item = flatRows[activeIdx];
      if (!item) return;
      e.preventDefault();
      if (e.metaKey || e.ctrlKey) {
        pushRecent(item);
        window.open(item.u, '_blank', 'noopener');
      } else {
        navigateTo(item);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const list = availableScopes();
      const cur = list.findIndex(s => s.id === scope);
      const next = (cur + (e.shiftKey ? -1 : 1) + list.length) % list.length;
      setScope(list[next].id);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }

  function setScope(next) {
    scope = next || 'all';
    activeIdx = 0;
    if (isOpen) render();
  }

  function open(initialQuery) {
    buildModal();
    loadCss().then(() => {
      if (!isOpen) return;
      input.focus({ preventScroll: true });
    });
    ensureLazySources();
    if (!isOpen) lastFocus = document.activeElement;
    isOpen = true;
    scrim.hidden = false;
    document.body.classList.add('noscroll');
    if (typeof initialQuery === 'string') input.value = initialQuery;
    activeIdx = 0;
    render();
    requestAnimationFrame(() => {
      input.focus({ preventScroll: true });
      input.select();
    });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    if (scrim) scrim.hidden = true;
    document.body.classList.remove('noscroll');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }

  function toggle() {
    if (isOpen) close(); else open();
  }

  function mountTrigger(el) {
    if (!el || el.dataset.spBound) return;
    el.dataset.spBound = '1';
    const kbd = $('.search-kbd', el);
    if (kbd) kbd.textContent = IS_MAC ? '⌘K' : 'Ctrl K';
    el.addEventListener('click', () => open());
  }

  /* ── Global Spotlight shortcuts (⌘K / Ctrl+K, and / outside text fields) ── */
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      toggle();
      return;
    }
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isOpen) {
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      open();
    }
  });

  window.HubSearch = {
    open,
    close,
    toggle,
    setScope,
    registerSource,
    mountTrigger,
    get isOpen() { return isOpen; }
  };

  /* Auto-bind any #searchBtn already mounted by site.js, and flush any queued early open */
  const btn = $('#searchBtn');
  if (btn) mountTrigger(btn);
  if (window.__hubSearchQueued) {
    const q = window.__hubSearchQueued;
    delete window.__hubSearchQueued;
    open(typeof q === 'string' ? q : undefined);
  }
})();
