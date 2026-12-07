(function () {
  const $ = s => document.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PER_PAGE = 6;
  const state = { topics: new Set(), sort: 'new', page: 1, q: '' };
  const toastEl = $('#toast'); let toastT;
  const toast = m => { toastEl.textContent = m; toastEl.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('is-on'), 2200); };

  /* ---------- Smooth scroll (Lenis + GSAP) ---------- */
  let lenis = null;
  if (window.Lenis && !reduced) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    if (window.gsap) { gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
    else { const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); }
  }
  const nav = $('#nav');
  window.toast = toast;
  const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- Search shortcut ---------- */
  const q = $('#q');
  addEventListener('keydown', e => { if (e.key === '/' && document.activeElement !== q && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });
  q.addEventListener('input', () => { state.q = q.value.trim().toLowerCase(); state.page = 1; render(true); });

  /* ---------- Dropdowns ---------- */
  const ddT = $('#ddTopics'), ddS = $('#ddSort');
  const SORTS = [['new', 'Newest'], ['old', 'Oldest'], ['short', 'Quickest read'], ['long', 'Longest read']];
  const check = '<span class="tick"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></span>';
  function buildMenus() {
    $('#topicMenu').innerHTML = window.TOPICS.map(t => {
      const n = window.POSTS.filter(p => p.topics.includes(t)).length;
      return `<button class="mi t-ui-medium" role="menuitemcheckbox" aria-checked="${state.topics.has(t)}" data-t="${t}"><span style="display:flex;gap:12px;align-items:center">${check}${t}</span><span class="n t-ui-small">${n}</span></button>`;
    }).join('');
    $('#sortMenu').innerHTML = SORTS.map(([k, l]) => `<button class="mi t-ui-medium" role="menuitemradio" aria-checked="${state.sort === k}" data-s="${k}"><span>${l}</span>${state.sort === k ? '<svg viewBox="0 0 24 24" style="width:16px;height:16px;color:var(--link)"><path d="M20 6 9 17l-5-5"/></svg>' : ''}</button>`).join('');
  }
  function toggleDD(dd, open) {
    [ddT, ddS].forEach(d => { const o = d === dd ? (open ?? !d.classList.contains('is-open')) : false; d.classList.toggle('is-open', o); d.querySelector('.fbtn').setAttribute('aria-expanded', o); });
  }
  ddT.querySelector('.fbtn').addEventListener('click', e => { e.stopPropagation(); toggleDD(ddT); });
  ddS.querySelector('.fbtn').addEventListener('click', e => { e.stopPropagation(); toggleDD(ddS); });
  document.addEventListener('click', e => { if (!e.target.closest('.dd')) toggleDD(null); });
  addEventListener('keydown', e => { if (e.key === 'Escape') toggleDD(null); });
  $('#topicMenu').addEventListener('click', e => {
    const b = e.target.closest('.mi'); if (!b) return; e.stopPropagation();
    const t = b.dataset.t; state.topics.has(t) ? state.topics.delete(t) : state.topics.add(t);
    b.setAttribute('aria-checked', state.topics.has(t)); state.page = 1; render(true);
  });
  $('#sortMenu').addEventListener('click', e => {
    const b = e.target.closest('.mi'); if (!b) return;
    state.sort = b.dataset.s; $('#sortLabel').textContent = SORTS.find(s => s[0] === state.sort)[1];
    buildMenus(); toggleDD(null); state.page = 1; render(true);
  });
  const resetAll = () => { state.topics.clear(); state.sort = 'new'; state.q = ''; q.value = ''; $('#sortLabel').textContent = 'Newest'; state.page = 1; buildMenus(); render(true); toast('Filters cleared'); };
  $('#reset').addEventListener('click', resetAll); $('#emptyReset').addEventListener('click', resetAll);

  /* ---------- Data ---------- */
  function filtered() {
    let list = window.POSTS.filter(p => (!state.topics.size || p.topics.some(t => state.topics.has(t))) && (!state.q || (p.title + ' ' + p.sum + ' ' + p.author + ' ' + p.topics.join(' ')).toLowerCase().includes(state.q)));
    const by = { new: (a, b) => b.date.localeCompare(a.date), old: (a, b) => a.date.localeCompare(b.date), short: (a, b) => a.read - b.read, long: (a, b) => b.read - a.read }[state.sort];
    return list.sort(by);
  }
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cardHTML = p => `<article class="card">
      <div class="card__art">${window.cardArt(p)}</div>
      <div class="card__body">
        <p class="meta t-label"><span>By ${esc(p.author)}</span><i></i><span>${p.read} min read</span></p>
        <h3 class="card__title t-h4"><a href="article.html?id=${p.id}">${esc(p.title)}</a></h3>
        <p class="card__sum t-small">${esc(p.sum)}</p>
        <div class="tags">${p.topics.map(t => `<span class="tag t-label">${t}</span>`).join('')}</div>
      </div></article>`;

  /* ---------- Render ---------- */
  const grid = $('#grid');
  function render(animate) {
    const list = filtered(), pagesN = Math.max(1, Math.ceil(list.length / PER_PAGE));
    state.page = Math.min(state.page, pagesN);
    const slice = list.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);
    const sel = [...state.topics];
    $('#viewLabel').textContent = sel.length ? sel.join(', ') : (state.q ? `Results for “${state.q}”` : 'All blogs');
    $('#countBadge').textContent = list.length;
    $('#range').textContent = list.length ? `Showing ${(state.page - 1) * PER_PAGE + 1}–${(state.page - 1) * PER_PAGE + slice.length} of ${list.length} posts` : '';
    const tc = $('#topicCount'); tc.hidden = !sel.length; tc.textContent = sel.length;
    $('#empty').hidden = list.length > 0;
    const paint = () => { grid.innerHTML = slice.map(cardHTML).join(''); bindCards(); applyCards(); renderPager(pagesN);
      if (animate && window.gsap && !reduced) gsap.fromTo(grid.children, { opacity: 0, '--enter': 24 }, { opacity: 1, '--enter': 0, duration: 0.6, ease: 'expo.out', stagger: 0.05, onUpdate: applyCards }); };
    if (animate && window.gsap && !reduced && grid.children.length) gsap.to(grid.children, { opacity: 0, '--enter': -12, duration: 0.18, ease: 'power2.in', stagger: 0.02, onUpdate: applyCards, onComplete: paint });
    else paint();
  }

  /* ---------- Pagination: a compact pill that unfolds into separate tiles ---------- */
  // Every page number is always in the DOM. Far-away numbers fold to zero width when the pager
  // is compact, and unfold (as separate tiles) on hover or keyboard focus. A spring moves the highlight.
  const pager = $('#pager'); let hlX = null, hlW = 36, hlRaf = 0, closeT = 0;
  const near = (p, n, c) => p === 1 || p === n || Math.abs(p - c) <= 1;
  function moveHL() {
    const pill = pager.firstElementChild; if (!pill) return;
    cancelAnimationFrame(hlRaf); let still = 0;
    const step = () => {
      const on = pill.querySelector('.is-on'), hl = pill.querySelector('.hl'); if (!on) return;
      const tx = on.getBoundingClientRect().left - pill.getBoundingClientRect().left - 1, tw = on.offsetWidth;
      if (hlX === null || reduced) { hlX = tx; hlW = tw; } else { hlX += (tx - hlX) * 0.2; hlW += (tw - hlW) * 0.25; }
      hl.style.transform = `translateX(${hlX}px)`; hl.style.width = hlW + 'px';
      still = Math.abs(tx - hlX) < 0.3 && Math.abs(tw - hlW) < 0.3 ? still + 1 : 0;
      if (still < 30) hlRaf = requestAnimationFrame(step);      // keep following while the layout morphs
    };
    step();
  }
  function renderPager(n) {
    const c = state.page;
    pager.hidden = !filtered().length;
    if (pager._n !== n) {
      let h = '<div class="pill"><span class="hl"></span><button class="pbtn pbtn--arrow" data-dir="-1" aria-label="Previous page"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg></button><span class="pdiv"></span>';
      for (let p = 1; p <= n; p++) h += (p > 1 ? `<span class="pdots t-ui-medium" data-before="${p}" aria-hidden="true">…</span>` : '') + `<button class="pbtn" data-p="${p}">${p}</button>`;
      pager.innerHTML = h + '<span class="pdiv"></span><button class="pbtn pbtn--arrow" data-dir="1" aria-label="Next page"><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button></div>';
      pager._n = n; hlX = null;
    }
    const pill = pager.firstElementChild;
    pill.querySelectorAll('.pbtn[data-p]').forEach(b => { const p = +b.dataset.p, on = p === c;
      b.classList.toggle('is-on', on); b.classList.toggle('is-far', !near(p, n, c));
      on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    pill.querySelectorAll('.pdots').forEach(d => { const p = +d.dataset.before; d.classList.toggle('is-gap', near(p, n, c) && !near(p - 1, n, c)); });
    pill.querySelector('[data-dir="-1"]').disabled = c === 1; pill.querySelector('[data-dir="1"]').disabled = c === n;
    moveHL();
  }
  const setOpen = open => { clearTimeout(closeT);
    const go = () => { if (pager.classList.contains('is-open') !== open) { pager.classList.toggle('is-open', open); moveHL(); } };
    open ? go() : (closeT = setTimeout(go, 220)); };
  pager.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') setOpen(true); });
  pager.addEventListener('pointerleave', () => { if (!pager.querySelector(':focus-visible')) setOpen(false); });
  pager.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) setOpen(true); });
  pager.addEventListener('focusout', e => { if (!pager.contains(e.relatedTarget) && !pager.matches(':hover')) setOpen(false); });
  const pageCount = () => Math.max(1, Math.ceil(filtered().length / PER_PAGE));
  pager.addEventListener('click', e => {
    const b = e.target.closest('.pbtn'); if (!b || b.disabled || b.classList.contains('is-on')) return;
    state.page = b.dataset.dir ? state.page + +b.dataset.dir : +b.dataset.p;
    renderPager(pageCount());                       // slide the highlight right away
    if (!b.matches(':focus-visible')) { b.blur(); setOpen(false); }   // mouse click: fold back while the page scrolls up
    window.sdsSound && sdsSound.tick && sdsSound.tick(0);
    const top = $('#filters').getBoundingClientRect().top + scrollY - 96;
    lenis ? lenis.scrollTo(top, { duration: 1.1 }) : scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
    render(true);
  });

  /* ---------- Scroll reveal, in three steps ----------
     1. At the top the cards overlap the bottom of the hero.
     2. Scrolling down, they drop back until they sit just below the hero (the hero slides up past them).
     3. Then the cards float down a little more and the filter bar fades in above them; after that it's normal scrolling. */
  const filtersEl = $('#filters'), listing = $('#posts'), heroEl = $('#hero');
  const overlap = () => parseFloat(getComputedStyle(heroEl).getPropertyValue('--overlap')) || 0; let prog = reduced ? 1 : 0, t0 = performance.now();
  const clamp = v => Math.max(0, Math.min(1, v)), ease = v => 1 - Math.pow(1 - v, 3);
  function bindCards() {
    [...grid.children].forEach(card => {
      card._tx = 0; card._ty = 0;
    });
  }
  function applyCards() {
    const fh = filtersEl.offsetHeight, now = (performance.now() - t0) / 1000;
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    [...grid.children].forEach((card, i) => {
      const col = i % cols, row = Math.floor(i / cols), lag = col * 0.06 + row * 0.04;
      const p = ease(clamp((prog - 0.4 - lag) / 0.5));
      const float = (1 - p) * Math.sin(now * 1.2 + i * 0.8) * 2;
      const enter = parseFloat(card.style.getPropertyValue('--enter')) || 0;
      const y = -fh * (1 - p) + float + enter, rx = 6 * (1 - p);
      // once settled the card is left flat (no transform) so hovering never shifts what is under the pointer
      card.style.transform = p > 0.999 && !enter ? '' : `perspective(1200px) translate3d(0,${y.toFixed(2)}px,0) rotateX(${rx.toFixed(2)}deg)`;
    });
    listing.style.marginTop = (-overlap() * (1 - ease(clamp(prog / 0.45)))).toFixed(1) + 'px';
    const fo = clamp((prog - 0.6) / 0.35);
    filtersEl.style.opacity = fo.toFixed(3); filtersEl.style.pointerEvents = fo > 0.5 ? '' : 'none';
    filtersEl.style.transform = `translateY(${((1 - ease(clamp((prog - 0.6) / 0.35))) * -16).toFixed(1)}px)`;
  }
  if (window.gsap && window.ScrollTrigger && !reduced) {
    gsap.registerPlugin(ScrollTrigger);
    if (lenis) lenis.on('scroll', ScrollTrigger.update);
    const proxy = { p: 0 };
    ScrollTrigger.create({ start: 0, end: () => Math.max(480, overlap() * 1.5 + filtersEl.offsetHeight * 2), onUpdate: s => gsap.to(proxy, { p: s.progress, duration: 0.6, ease: 'power3.out', overwrite: true, onUpdate: () => { prog = proxy.p; } }) });
  }
  (function tick() { applyCards(); requestAnimationFrame(tick); })();

  /* ---------- Card → article: the clicked card's picture morphs into the article picture ---------- */
  grid.addEventListener('click', e => {
    const card = e.target.closest('.card'); if (!card || e.target.closest('a,button')) return;
    card.querySelector('.card__title a').click();
  });
  grid.addEventListener('click', e => { const a = e.target.closest('.card__title a'); if (a) a.closest('.card').querySelector('.card__art').style.viewTransitionName = 'hero-art'; });
  addEventListener('pageshow', () => grid.querySelectorAll('.card__art').forEach(el => el.style.viewTransitionName = ''));

  /* ---------- Coming from another page: ?q=search or ?topic=Design ---------- */
  const params = new URLSearchParams(location.search);
  if (params.get('q')) { q.value = params.get('q'); state.q = q.value.trim().toLowerCase(); }
  if (params.get('topic') && window.TOPICS.includes(params.get('topic'))) state.topics.add(params.get('topic'));

  buildMenus(); render(false);
})();
