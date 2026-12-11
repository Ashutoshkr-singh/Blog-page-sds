// Search: a small, Google-style search over the blog, built in the browser from the post data.
//
// How it finds things
//   - Index: every post's title, summary, topics, authors and section headings, split into words.
//   - Ranking: a match in the title counts most, then a section heading, a topic, an author, the summary.
//     Newer posts and posts this reader has opened from search before get a small lift.
//   - Forgiving: the last word matches as you type ("kube" finds Kubernetes), small typos still match
//     ("embedings"), and a few short forms mean the same thing (ci = pipeline, ml = machine learning).
//   - "Did you mean": when nothing matches, the closest word we know is offered.
// What it suggests before you type
//   - Trending: searches picked by us (window.TRENDING), with this reader's own most repeated searches first.
//     Real trending across all readers needs a small server to count searches; this site has none yet.
//   - Recent: this reader's last searches (kept on their device only), and the topics.
// How it behaves
//   - A search icon that slides open on hover; click, "/" or Ctrl K to type. One highlight glides between
//     results (arrows or the pointer). Enter opens the highlighted result; the first row searches all posts.
(function () {
  const POSTS = (window.POSTS || []).filter(p => p.id < 100), SECTIONS = window.POST_SECTIONS || {};
  const TOPICS = window.TOPICS || [], TRENDING = window.TRENDING || [];
  const onHome = !!document.getElementById('grid');
  const prose = document.getElementById('prose');      // on an article page, search looks inside the article first
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- words ---------- */
  const norm = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '');
  const stem = w => (w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
  const words = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean).map(stem);
  const SYN = { ci: ['pipeline', 'action', 'build'], ml: ['machine', 'learning', 'model'], ai: ['model', 'machine', 'learning'], k8: ['kubernete'], k8s: ['kubernete'],
    db: ['database', 'postgre'], ui: ['design'], ux: ['design'], css: ['design'], devop: ['deploy', 'ci'], infra: ['infrastructure', 'deploy'], doc: ['docs', 'documentation'] };
  function lev(a, b, max) {                      // edit distance, gives up early past `max`
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); best = Math.min(best, cur[j]); }
      if (best > max) return max + 1; prev = cur;
    }
    return prev[b.length];
  }

  /* ---------- the index ---------- */
  const W = { title: 10, head: 6, topic: 5, author: 4, sum: 2 };
  const docs = [], vocab = new Set();
  const add = (d, f) => { d.f = f.map(([k, txt]) => ({ k, w: words(txt) })); d.f.forEach(x => x.w.forEach(w => vocab.add(w))); docs.push(d); };
  const newest = Math.max(...POSTS.map(p => Date.parse(p.date)));
  POSTS.forEach(p => {
    const authors = p.authors || [p.author];
    add({ type: 'post', p, href: `article.html?id=${p.id}`, age: (newest - Date.parse(p.date)) / 864e5 },
      [['title', p.title], ['sum', p.sum], ['topic', p.topics.join(' ')], ['author', authors.join(' ')], ['head', (SECTIONS[p.id] || []).map(s => s[1]).join(' ')]]);
    (SECTIONS[p.id] || []).forEach(([id, text]) => add({ type: 'section', p, text, href: `article.html?id=${p.id}#${id}` }, [['title', text], ['sum', p.title]]));
  });
  TOPICS.forEach(t => add({ type: 'topic', text: t, href: `index.html?topic=${encodeURIComponent(t)}#posts` }, [['title', t]]));
  [...new Set(POSTS.flatMap(p => p.authors || [p.author]))].forEach(a => add({ type: 'author', text: a, href: `index.html?q=${encodeURIComponent(a)}#posts` }, [['title', a]]));

  /* ---------- this reader's history (on this device only) ---------- */
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
  const recent = () => store('sds-recent') || [], counts = () => store('sds-searches') || {}, opened = () => store('sds-opened') || {};
  function remember(q) {
    q = q.trim(); if (q.length < 2) return;
    store('sds-recent', [q, ...recent().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 5));
    const c = counts(); c[q.toLowerCase()] = (c[q.toLowerCase()] || 0) + 1; store('sds-searches', c);
  }
  const markOpened = href => { const o = opened(); o[href] = (o[href] || 0) + 1; store('sds-opened', o); };

  /* ---------- matching ---------- */
  function search(q) {
    const qs = words(q); if (!qs.length) return { hits: [], fix: null };
    const last = qs.length - 1, op = opened();
    const hits = [];
    for (const d of docs) {
      let score = 0, ok = true;
      for (let i = 0; i < qs.length; i++) {
        const t = qs[i], alts = [t, ...(SYN[t] || [])]; let best = 0;
        for (const f of d.f) for (const w of f.w) {
          let m = 0;
          for (const a of alts) {
            const syn = a !== t ? 0.7 : 1;
            if (w === a) m = Math.max(m, 1 * syn);
            else if (i === last && a.length >= 2 && w.startsWith(a)) m = Math.max(m, 0.85 * syn);
            else if (a.length >= 4 && lev(a, w, a.length >= 7 ? 2 : 1) <= (a.length >= 7 ? 2 : 1)) m = Math.max(m, 0.55 * syn);
          }
          best = Math.max(best, m * W[f.k]);
        }
        if (!best) { ok = false; break; } score += best;
      }
      if (!ok) continue;
      if (d.type === 'post') score += Math.max(0, 1.5 - d.age / 60) + Math.min(2, (op[d.href] || 0) * 0.5);
      if (d.type === 'section' || d.type === 'topic' || d.type === 'author') score *= 0.92;
      hits.push({ d, score });
    }
    hits.sort((a, b) => b.score - a.score);
    let fix = null;
    if (!hits.length) {                          // did you mean: swap each unknown word for the closest known one
      const out = qs.map(t => { if (vocab.has(t)) return t; let bw = t, bd = 3; vocab.forEach(w => { const dd = lev(t, w, 2); if (dd < bd) { bd = dd; bw = w; } }); return bw; });
      if (out.join(' ') !== qs.join(' ')) fix = out.join(' ');
    }
    return { hits, fix };
  }
  // put <mark> round the parts of `text` that match what was typed
  function marked(text, q) {
    const qs = norm(q).split(/[^a-z0-9]+/).filter(w => w.length >= 2); if (!qs.length) return esc(text);
    const low = norm(text), on = new Array(text.length).fill(false);
    qs.forEach(w => { let i = -1; while ((i = low.indexOf(w, i + 1)) !== -1) { if (i === 0 || /[^a-z0-9]/.test(low[i - 1])) for (let k = i; k < i + w.length; k++) on[k] = true; } });
    let html = '', open = false;
    for (let i = 0; i < text.length; i++) { if (on[i] !== open) { html += on[i] ? '<mark>' : '</mark>'; open = on[i]; } html += esc(text[i]); }
    return html + (open ? '</mark>' : '');
  }

  /* ---------- in this article: like the browser's find, but in the search box ---------- */
  const FIND_IN = 'h2, h3, p, li, td';
  function findInArticle(q) {
    if (!prose) return [];
    const needle = q.toLowerCase().replace(/\s+/g, ' ').trim(); if (needle.length < 2) return [];
    const out = []; let section = '';
    prose.querySelectorAll(FIND_IN).forEach(b => {
      if (b.closest('.chart') || (b.tagName === 'LI' && b.querySelector('p'))) return;
      if (/^H[23]$/.test(b.tagName)) section = b.textContent.trim();
      const text = b.textContent, low = text.toLowerCase().replace(/\s/g, ' ');
      let i = -1; while ((i = low.indexOf(needle, i + 1)) !== -1) out.push({ block: b, s: i, e: i + needle.length, section: /^H[23]$/.test(b.tagName) ? '' : section });
    });
    return out;
  }
  function snippet(m) {
    const t = m.block.textContent, a = Math.max(0, m.s - 28), z = Math.min(t.length, m.e + 60);
    return (a > 0 ? '…' : '') + esc(t.slice(a, m.s).replace(/^\S*\s/, a > 0 ? '' : '$&')) + '<mark>' + esc(t.slice(m.s, m.e)) + '</mark>' + esc(t.slice(m.e, z));
  }
  function rangeIn(block, s, e) {
    const w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), r = document.createRange(); let n, pos = 0, started = false;
    while ((n = w.nextNode())) { const len = n.data.length;
      if (!started && s < pos + len) { r.setStart(n, s - pos); started = true; }
      if (started && e <= pos + len) { r.setEnd(n, e - pos); return r; } pos += len; }
    return null;
  }
  function wrap(r) {
    const root = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentNode;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [], out = []; let n;
    while ((n = w.nextNode())) if (r.intersectsNode(n)) nodes.push(n);
    nodes.forEach(t => { const a = t === r.startContainer ? r.startOffset : 0, b = t === r.endContainer ? r.endOffset : t.data.length; if (b <= a) return;
      if (b < t.data.length) t.splitText(b); const x = a > 0 ? t.splitText(a) : t;
      const m = document.createElement('mark'); m.className = 'sfind'; x.replaceWith(m); m.appendChild(x); out.push(m); });
    return out;
  }
  let finds = [];
  function clearFinds() { finds.flat().forEach(m => { const p = m.parentNode; if (!p) return; while (m.firstChild) p.insertBefore(m.firstChild, m); m.remove(); p.normalize(); }); finds = []; }
  // mark every match in the article, make one the current one and bring it into view
  function showFind(q, k) {
    clearFinds();
    const all = findInArticle(q);
    // wrap from the last match back, so earlier offsets stay true
    for (let i = all.length - 1; i >= 0; i--) { const r = rangeIn(all[i].block, all[i].s, all[i].e); finds[i] = r ? wrap(r) : []; }
    const cur = finds[k] || finds[0] || []; cur.forEach(m => m.classList.add('is-current'));
    if (cur[0]) { const top = scrollY + cur[0].getBoundingClientRect().top - innerHeight * 0.4; window.sdsScrollTo ? window.sdsScrollTo(top) : scrollTo(0, top); }
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && finds.length && document.activeElement !== input) clearFinds(); });

  /* ---------- the box ---------- */
  const label = document.querySelector('.search'); if (!label) return;
  const input = label.querySelector('input');
  const box = document.createElement('div'); box.className = 'sbox'; label.replaceWith(box); box.appendChild(label);
  const panel = document.createElement('div'); panel.className = 'spanel'; panel.id = 'spanel'; panel.hidden = true;
  panel.innerHTML = '<div class="spanel__hl" aria-hidden="true"></div><div class="spanel__list" role="listbox" id="slist" aria-label="Search suggestions"></div>';
  box.appendChild(panel);
  const list = panel.querySelector('.spanel__list'), hl = panel.querySelector('.spanel__hl');
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-controls', 'slist'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-autocomplete', 'list');
  if (!input.id) input.id = 'q';

  const I = {
    trend: '<svg viewBox="0 0 24 24"><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    hash: '<svg viewBox="0 0 24 24"><path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/></svg>',
    tag: '<svg viewBox="0 0 24 24"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    find: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h10M4 18h7"/><circle cx="17.5" cy="16.5" r="2.5"/><path d="m19.5 18.5 2 2"/></svg>',
    enter: '<svg viewBox="0 0 24 24"><path d="M20 5v7a3 3 0 0 1-3 3H5"/><path d="m9 11-4 4 4 4"/></svg>'
  };
  let rows = [], at = 0, openState = false;

  const row = (r, i) => `<a class="srow" role="option" id="sr${i}" href="${esc(r.href || '#')}" data-i="${i}">
      <span class="srow__ic">${r.icon}</span><span class="srow__text"><span class="srow__main">${r.main}</span>${r.sub ? `<span class="srow__sub t-ui-small">${r.sub}</span>` : ''}</span>
      ${r.side ? `<span class="srow__side t-label">${r.side}</span>` : ''}<span class="srow__enter">${I.enter}</span></a>`;
  const group = (name, items, extra = '') => items.length ? `<div class="sgroup"><div class="sgroup__name t-label"><span>${name}</span>${extra}</div>${items.join('')}</div>` : '';

  function build() {
    const q = input.value.trim(); rows = []; let html = '';
    const push = r => { rows.push(r); return row(r, rows.length - 1); };
    if (!q) {
      const mine = Object.entries(counts()).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([k]) => k);
      const trend = [...new Set([...mine, ...TRENDING.map(t => t.toLowerCase())])].slice(0, 5)
        .map(t => push({ icon: I.trend, main: esc(TRENDING.find(x => x.toLowerCase() === t) || t), query: t }));
      const rec = recent().slice(0, 4).map(t => push({ icon: I.clock, main: esc(t), query: t }));
      html = group('Trending', trend) + group('Recent', rec, rec.length ? '<button class="sgroup__clear t-label" type="button" data-clear>Clear</button>' : '')
        + `<div class="sgroup"><div class="sgroup__name t-label"><span>Topics</span></div><div class="stopics">${TOPICS.map(t => `<a class="tag t-label" href="index.html?topic=${encodeURIComponent(t)}#posts">${esc(t)}</a>`).join('')}</div></div>`;
    } else {
      const { hits, fix } = search(q);
      const inArt = findInArticle(q);
      const here = inArt.slice(0, 6).map((m, k) => push({ icon: I.find, main: snippet(m), sub: m.section ? esc(m.section) : '', find: k, query: q }));
      const herePart = prose ? (here.length ? group(`In this article · ${inArt.length}`, here) : `<div class="sgroup"><div class="sgroup__name t-label"><span>In this article</span></div><div class="sempty t-small">Not in this article.</div></div>`) : '';
      const allRow = { icon: I.search, main: `Search all posts for “${esc(q)}”`, query: q, all: true };
      let all = prose ? '' : push(allRow);              // on an article it goes last, after this article's matches
      const by = t => hits.filter(h => h.d.type === t);
      const posts = by('post').slice(0, 5).map(({ d }) => push({ icon: I.doc, main: marked(d.p.title, q), sub: esc(d.p.topics.join(' · ')), side: d.p.read + ' min', href: d.href, query: q }));
      const secs = by('section').slice(0, 3).map(({ d }) => push({ icon: I.hash, main: marked(d.text, q), sub: esc(d.p.title), href: d.href, query: q }));
      const tops = by('topic').slice(0, 3).map(({ d }) => push({ icon: I.tag, main: marked(d.text, q), href: d.href, query: q }));
      const auth = by('author').slice(0, 3).map(({ d }) => push({ icon: I.user, main: marked(d.text, q), href: d.href, query: q }));
      if (prose) all = push(allRow);
      html = prose
        ? herePart + group('Other posts', posts) + group('Sections', secs) + group('Topics', tops) + group('Authors', auth) + `<div class="sgroup">${all}</div>`
        : `<div class="sgroup">${all}</div>` + group('Articles', posts) + group('Sections', secs) + group('Topics', tops) + group('Authors', auth);
      if (!hits.length) html += fix ? `<div class="sempty t-small">No results. Did you mean <button class="sfix" type="button" data-fix="${esc(fix)}">${esc(fix)}</button>?</div>` : '<div class="sempty t-small">No results.</div>';
    }
    list.innerHTML = html;
    // long titles fade out at the end instead of ending in "…"
    list.querySelectorAll('.srow__main').forEach(el => el.classList.toggle('is-long', el.scrollWidth > el.clientWidth + 1));
    at = rows.length ? 0 : -1; paintHl(true);
    if (openState) fitPanel();
  }
  // the highlight is one shape that glides to the active row
  function paintHl(jump) {
    const el = at >= 0 ? list.querySelector('#sr' + at) : null;
    list.querySelectorAll('.srow.is-on').forEach(x => x.classList.remove('is-on'));
    if (!el) { hl.style.opacity = 0; input.removeAttribute('aria-activedescendant'); return; }
    el.classList.add('is-on'); input.setAttribute('aria-activedescendant', el.id);
    const y = el.offsetTop - list.scrollTop + list.offsetTop;
    if (jump || reduced) hl.style.transition = 'none';
    hl.style.transform = `translateY(${y}px)`; hl.style.height = el.offsetHeight + 'px'; hl.style.opacity = 1;
    if (jump || reduced) { hl.getBoundingClientRect(); hl.style.transition = ''; }
    const lt = el.offsetTop, lb = lt + el.offsetHeight;
    if (lt < list.scrollTop) list.scrollTop = lt - 8; else if (lb > list.scrollTop + list.clientHeight) list.scrollTop = lb - list.clientHeight + 8;
  }
  list.addEventListener('scroll', () => paintHl(true));
  // the page's smooth scrolling would take the wheel; keep it for the list (the page only scrolls when the list can't)
  list.setAttribute('data-lenis-prevent', '');
  ['wheel', 'touchmove'].forEach(t => list.addEventListener(t, e => e.stopPropagation(), { passive: true }));
  // grow / shrink the panel smoothly when the results change
  let lastH = 0;
  function fitPanel() {
    const h = Math.min(list.scrollHeight, innerHeight * 0.62); list.style.height = h + 'px';
    if (!reduced && lastH && Math.abs(lastH - h) > 2) panel.animate([{ height: lastH + 'px' }, { height: h + 'px' }], { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' });
    lastH = h; paintHl(true);
  }

  function open() {
    if (openState) return; openState = true; box.classList.add('is-open', 'is-wide'); panel.hidden = false; input.setAttribute('aria-expanded', 'true');
    build(); lastH = 0; fitPanel();
    if (!reduced) panel.animate([{ opacity: 0, transform: 'translateY(-6px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  function close(blur) {
    if (!openState) return; openState = false; box.classList.remove('is-open'); input.setAttribute('aria-expanded', 'false');
    const done = () => { if (!openState) panel.hidden = true; };
    reduced ? done() : panel.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-4px) scale(.98)' }], { duration: 140, easing: 'ease-in' }).onfinish = done;
    if (blur) input.blur();
  }
  function go(r) {
    if (!r) return;
    if (r.query) remember(r.query);
    if (r.find !== undefined) { showFind(r.query, r.find); close(true); return; }
    if (r.all) {
      if (onHome && window.sdsApplySearch) { window.sdsApplySearch(r.query); close(true); }
      else location.href = `index.html?q=${encodeURIComponent(r.query)}#posts`;
      return;
    }
    if (r.href) { markOpened(r.href); location.href = r.href; return; }
    input.value = r.query; build(); input.focus();         // a suggestion: fill it in and show its results
  }

  input.addEventListener('focus', open);
  input.addEventListener('input', () => { open(); build(); if (onHome && !input.value.trim() && window.sdsApplySearch) window.sdsApplySearch(''); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!rows.length) return; at = (at + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length; paintHl(); }
    else if (e.key === 'Enter') { e.preventDefault(); go(rows[at]); }
    else if (e.key === 'Escape') { if (input.value) { input.value = ''; clearFinds(); build(); if (onHome && window.sdsApplySearch) window.sdsApplySearch(''); } else close(true); }
  });
  list.addEventListener('pointermove', e => { const r = e.target.closest('.srow'); if (r && +r.dataset.i !== at) { at = +r.dataset.i; paintHl(); } });
  list.addEventListener('mousedown', e => e.preventDefault());          // keep the focus in the box
  list.addEventListener('click', e => {
    if (e.target.closest('[data-clear]')) { store('sds-recent', []); build(); return; }
    const f = e.target.closest('[data-fix]'); if (f) { input.value = f.dataset.fix; build(); input.focus(); return; }
    const r = e.target.closest('.srow'); if (r) { e.preventDefault(); go(rows[+r.dataset.i]); }
    const t = e.target.closest('.stopics a'); if (t) remember(t.textContent);
  });
  document.addEventListener('pointerdown', e => { if (openState && !box.contains(e.target)) close(true); });
  addEventListener('keydown', e => {
    const typing = /input|textarea|select/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); input.focus(); }
  });
  // the icon slides open on hover; it stays open while focused or holding text
  box.addEventListener('pointerenter', () => box.classList.add('is-wide'));
  box.addEventListener('pointerleave', () => { if (document.activeElement !== input && !input.value) box.classList.remove('is-wide'); });
  input.addEventListener('blur', () => setTimeout(() => { if (!input.value && !box.matches(':hover')) box.classList.remove('is-wide'); }, 120));
  input.addEventListener('focus', () => box.classList.add('is-wide'));
  setTimeout(() => { if (input.value) box.classList.add("is-wide"); });
  window.sdsSearch = { search, open, close };
})();
