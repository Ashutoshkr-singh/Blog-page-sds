// Article page: fills the header from the post data, and wires up listen, the share sheet,
// code copy buttons, heading links, next / previous post and the "Keep reading" row.
(function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const toast = m => window.toast && window.toast(m);
  const snd = k => window.sdsSound && window.sdsSound[k] && window.sdsSound[k]();
  const id = parseInt(new URLSearchParams(location.search).get('id'), 10) || 1;
  // a link to a post that doesn't exist goes to the not-found page instead of quietly showing another post
  if (!window.POSTS.some(x => x.id === id)) { location.replace('404.html?why=post'); return; }
  const A = window.findPost(id), P = A.post;

  /* ---------- Header ---------- */
  document.title = P.title + ' — SDSLabs Blog';
  document.querySelector('meta[name="description"]').content = P.sum;
  $('#title').textContent = P.title;
  $('#subtitle').textContent = A.subtitle;
  $('#readTime').textContent = P.read + ' min read';
  const d = new Date(P.date + 'T00:00:00');
  $('#date').dateTime = P.date;
  $('#date').textContent = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  $('#tags').innerHTML = P.topics.map(t => `<a class="tag t-label" href="index.html?topic=${encodeURIComponent(t)}">${esc(t)}</a>`).join('');
  $('#art').innerHTML = window.cardArt(P);
  // the hero shows the same 3D scene as the post's card, a little larger; it leans gently toward the pointer
  if (window.sdsScenes) {
    const art = $('#art'); window.sdsScenes.mount(art, P.post || P);
    if (matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      art.addEventListener('pointermove', e => { const r = art.getBoundingClientRect(); window.sdsScenes.tilt(art, ((e.clientY - r.top) / r.height - 0.5) * 2, ((e.clientX - r.left) / r.width - 0.5) * 2); });
      art.addEventListener('pointerleave', () => window.sdsScenes.tilt(art, 0, 0));
    }
  }
  // posts without their own text share post 1's body, so they share its takeaways too
  $('#takeaways').innerHTML = (A.takeaways || window.ARTICLE_EXTRA[1].takeaways).map(t => `<li>${esc(t)}</li>`).join('');

  /* ---------- Authors (stacked when there is more than one) ---------- */
  const initials = n => n.split(' ').map(w => w[0]).slice(0, 2).join('');
  $('#stack').innerHTML = A.authors.map((n, i) => `<span class="av av--${i % 4}" title="${esc(n)}" aria-hidden="true">${initials(n)}</span>`).join('');
  $('#names').innerHTML = A.authors.map(n => `<li><b class="t-ui-medium">${esc(n)}</b><span class="t-ui-small">${esc((window.AUTHOR_ROLES || {})[n] || 'SDSLabs')}</span></li>`).join('');
  $('#byLabel').textContent = A.authors.length > 1 ? 'Authors' : 'Author';

  /* ---------- Share sheet: apps + copy link in one place (opened by every Share button) ---------- */
  const url = location.href.split('#')[0], enc = encodeURIComponent;
  const APPS = [
    ['WhatsApp', `https://wa.me/?text=${enc(P.title + ' ' + url)}`, '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>'],
    ['X', `https://x.com/intent/post?url=${enc(url)}&text=${enc(P.title)}`, '<path style="fill:currentColor;stroke:none" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>'],
    ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`, '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/>'],
    ['Telegram', `https://t.me/share/url?url=${enc(url)}&text=${enc(P.title)}`, '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>'],
    ['Email', `mailto:?subject=${enc(P.title)}&body=${enc(P.sum + ' ' + url)}`, '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>']
  ];
  const sheet = $('#shareSheet');
  $('#apps').innerHTML = APPS.map(([n, href, icon]) => `<a class="app" href="${href}" ${href.startsWith('mailto') ? '' : 'target="_blank" rel="noopener"'}><span class="app__ic"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></span><span class="t-ui-small">${n}</span></a>`).join('')
    + (navigator.share ? `<button class="app" type="button" id="moreApps"><span class="app__ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></span><span class="t-ui-small">More</span></button>` : '');
  $('#shareUrl').textContent = url.replace(/^https?:\/\//, '');
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (er) {}
      document.body.removeChild(t); return ok;
    }
  }
  let opener = null;
  function place() {
    const r = opener.getBoundingClientRect(), w = sheet.offsetWidth, h = sheet.offsetHeight;
    if (innerWidth > 640) {                         // the popup sits over its button and grows out of it
      let top = r.top - 8; if (top + h > innerHeight - 12) top = r.bottom + 8 - h;
      const left = Math.min(Math.max(12, r.left - 8), innerWidth - w - 12);
      sheet.style.left = left + 'px'; sheet.style.top = Math.max(12, top) + 'px';
    } else { sheet.style.left = ''; sheet.style.top = ''; }   // phones: a sheet from the bottom
  }
  // the button's shape inside the popup, as a clip: the popup opens from it and closes back into it
  const btnClip = () => { const s = sheet.getBoundingClientRect(), b = opener.getBoundingClientRect(), c = v => Math.max(0, v).toFixed(1) + 'px';
    return `inset(${c(b.top - s.top)} ${c(s.right - b.right)} ${c(s.bottom - b.bottom)} ${c(b.left - s.left)} round ${b.height / 2}px)`; };
  const morphs = () => innerWidth > 640;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('[data-share] svg').forEach(svg => {
    const ps = [...svg.querySelectorAll('path')], tray = ps.find(p => p.getAttribute('d').startsWith('M4 12'));
    if (!tray) return;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'sh-arrow');
    ps.filter(p => p !== tray).forEach(p => g.appendChild(p)); svg.appendChild(g); tray.classList.add('sh-tray');
  });
  // arrow drops into the tray, tray closes, short hold, then the arrow shoots back up and settles (from the reference clip)
  function sendMorph(btn) {
    if (still) return;
    const a = btn.querySelector('.sh-arrow'), t = btn.querySelector('.sh-tray'); if (!a || !t) return;
    const o = { duration: 820, easing: 'linear' };
    a.animate([
      { transform: 'none', opacity: 1 },
      { transform: 'translateY(7px) scaleY(.3)', opacity: 0, offset: .22, easing: 'ease-in' },
      { transform: 'translateY(7px) scaleY(.3)', opacity: 0, offset: .48 },
      { transform: 'translateY(-3px) scaleY(1.08)', opacity: 1, offset: .7, easing: 'cubic-bezier(.22,1,.36,1)' },
      { transform: 'none', opacity: 1 }
    ], o);
    t.animate([
      { transform: 'none' },
      { transform: 'translateY(-3px) scale(.78,.62)', offset: .26, easing: 'cubic-bezier(.22,1,.36,1)' },
      { transform: 'translateY(-3px) scale(.78,.62)', offset: .48 },
      { transform: 'scale(1.1,.9)', offset: .68, easing: 'cubic-bezier(.22,1,.36,1)' },
      { transform: 'none' }
    ], o);
  }
  function openSheet(btn) {
    sendMorph(btn);
    opener = btn; sheet.hidden = false; sheet.classList.toggle('is-closing', false); place();
    if (morphs()) {
      sheet.style.transition = 'none'; sheet.style.clipPath = btnClip(); sheet.offsetWidth; sheet.style.transition = '';
      requestAnimationFrame(() => { sheet.classList.add('is-open'); sheet.style.clipPath = 'inset(0 round 16px)'; });
    } else { sheet.style.clipPath = ''; requestAnimationFrame(() => sheet.classList.add('is-open')); }
    btn.setAttribute('aria-expanded', 'true'); sheet.querySelector('.app').focus({ preventScroll: true });
  }
  function closeSheet(refocus) {
    if (sheet.hidden) return;
    if (morphs() && opener) { sheet.classList.add('is-closing'); sheet.style.clipPath = btnClip(); }
    sheet.classList.toggle('is-open', false);
    if (opener) { opener.setAttribute('aria-expanded', 'false'); if (refocus) opener.focus(); }
    setTimeout(() => { if (!sheet.classList.contains('is-open')) { sheet.hidden = true; sheet.classList.toggle('is-closing', false); } }, 420);
  }
  $$('[data-share]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); sheet.classList.contains('is-open') && opener === b ? closeSheet() : openSheet(b); }));
  document.addEventListener('click', e => { if (!e.target.closest('#shareSheet')) closeSheet(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(true); });
  // follow the button while scrolling; close once the button has left the screen
  addEventListener('scroll', () => { if (sheet.hidden || !opener || innerWidth <= 640) return; const r = opener.getBoundingClientRect(); (r.bottom < 0 || r.top > innerHeight) ? closeSheet() : place(); }, { passive: true });
  sheet.querySelector('[data-close]').addEventListener('click', () => closeSheet(true));
  $('#apps').addEventListener('click', e => { if (e.target.closest('a.app')) closeSheet(); });
  if (navigator.share) $('#moreApps').addEventListener('click', async () => { closeSheet(); try { await navigator.share({ title: P.title, text: P.sum, url }); } catch (e) {} });
  $('#copyLink').addEventListener('click', async () => {
    const ok = await copyText(url), b = $('#copyLink');
    b.textContent = ok ? 'Copied' : 'Copy failed'; b.classList.toggle('is-done', ok); snd('open');
    setTimeout(() => { b.textContent = 'Copy link'; b.classList.toggle('is-done', false); }, 1600);
  });

  /* Listen/Share pills: how wide each grows on hover (icon + its label) */
  function sizeActs() { $$('.act').forEach(b => { const t = b.querySelector('.act__txt'); if (t) b.style.setProperty('--w', (42 + t.scrollWidth + 2) + 'px'); }); }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(sizeActs);

  /* ---------- Listen (the browser reads the article aloud, one paragraph at a time) ---------- */
  const listen = $('#listen'), synth = window.speechSynthesis;
  const blocks = () => [$('#title'), ...$$('#takeaways li'), ...$$('#prose > p, #prose > h2, #prose > h3, #prose li, #prose blockquote p, #prose .callout p')]
    .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  let queue = [], qi = 0, state = 'idle';     // idle | playing | paused
  $('#listenMeta').textContent = P.read + ' min';
  function mark(el) { $$('.is-reading').forEach(e => e.classList.remove('is-reading')); if (el) el.classList.add('is-reading'); }
  function paintListen() {
    listen.classList.toggle('is-playing', state === 'playing'); listen.classList.toggle('is-paused', state === 'paused');
    if (state !== 'idle') startWave();
    $('#listenLabel').textContent = state === 'playing' ? 'Pause' : state === 'paused' ? 'Resume' : 'Listen';
    listen.setAttribute('aria-label', state === 'playing' ? 'Pause reading' : state === 'paused' ? 'Resume reading' : 'Listen to this article');
    floatState(); sizeActs();
  }
  function speakNext() {
    if (qi >= queue.length) { state = 'idle'; mark(null); paintListen(); return; }
    const el = queue[qi], u = new SpeechSynthesisUtterance(el.innerText);
    u.lang = 'en-IN'; u.rate = 1;
    u.onend = () => { if (state === 'playing') { qi++; speakNext(); } };
    beats = plan(u.text, 0); bi = 0; beatT = 0;
    u.onstart = () => { beatT = 0; startWave(); };
    u.onboundary = e => { if (e.name === 'word') { beats = plan(u.text, e.charIndex); bi = 0; beatT = 0; } };
    mark(el);
    const r = el.getBoundingClientRect();
    if (r.top < 90 || r.bottom > innerHeight - 40) window.sdsScrollTo(scrollY + r.top - innerHeight * 0.35);
    synth.speak(u);
  }
  /* Waves that follow the voice. Browser speech gives no audio stream, so we follow the words instead:
     each syllable is a pulse (quick rise, soft fall), commas and full stops are short silences.
     Word-boundary events from the voice keep us in step; if a voice sends none we keep our own clock. */
  const bars = $$('#listen .waves i'), shape = [0.55, 0.85, 1, 0.8, 0.6];
  let beats = [], bi = 0, beatT = 0, lvl = bars.map(() => 0), wraf = 0, lastT = 0;
  const MS = 62;                                   // about ms per letter at rate 1
  function plan(text, from) {                      // text -> list of {dur, amp}
    const out = [];
    text.slice(from).split(/(\s+)/).forEach(w => {
      if (!w.trim()) return;
      const syl = Math.max(1, (w.toLowerCase().match(/[aeiouy]+/g) || []).length), d = Math.max(90, w.replace(/\W/g, '').length * MS) / syl;
      for (let k = 0; k < syl; k++) out.push({ dur: d, amp: 0.55 + Math.random() * 0.45 });
      out.push({ dur: /[.!?:;]$/.test(w) ? 320 : /,$/.test(w) ? 170 : 40, amp: 0 });
    });
    return out;
  }
  function wave(t) {
    const dt = Math.min(50, t - (lastT || t)); lastT = t;
    if (state === 'playing') {
      beatT += dt;
      while (bi < beats.length && beatT > beats[bi].dur) { beatT -= beats[bi].dur; bi++; }
    }
    const b = state === 'playing' && beats[bi], k = b ? beatT / b.dur : 1;
    const env = b ? b.amp * (k < 0.18 ? k / 0.18 : 1 - (k - 0.18) / 0.82 * 0.7) : 0;
    bars.forEach((el, i) => {
      const target = env * shape[i] * (0.75 + Math.random() * 0.5);
      lvl[i] += (target - lvl[i]) * (target > lvl[i] ? 0.55 : 0.18);
      el.style.height = (3 + lvl[i] * 13).toFixed(1) + 'px';
    });
    wraf = state === 'idle' ? 0 : requestAnimationFrame(wave);
  }
  const startWave = () => { if (!wraf) { lastT = 0; wraf = requestAnimationFrame(wave); } };
  const lf = $('#listenFloat');
  const floatState = () => { const r = listen.getBoundingClientRect(), off = r.bottom < 0 || r.top > innerHeight; lf.classList.toggle('is-on', state !== 'idle' && off); lf.setAttribute('aria-label', state === 'playing' ? 'Pause reading' : 'Resume reading'); lf.classList.toggle('is-playing', state === 'playing'); };
  addEventListener('scroll', floatState, { passive: true });
  lf.addEventListener('click', () => listen.click());
  if (!synth) listen.hidden = true;
  else {
    listen.addEventListener('click', () => {
      if (state === 'idle') { synth.cancel(); queue = blocks(); qi = 0; state = 'playing'; speakNext(); }
      else if (state === 'playing') { synth.pause(); state = 'paused'; }
      else { synth.resume(); state = 'playing'; }
      paintListen();
    });
    addEventListener('pagehide', () => synth.cancel());
  }

  /* ---------- Code blocks: copy button ---------- */
  $$('.code').forEach(box => {
    const b = box.querySelector('.copy'); if (!b) return;
    b.addEventListener('click', async () => {
      const lines = [...box.querySelectorAll('pre code')].map(c => c.innerText).join('\n');
      const ok = await copyText(lines);
      b.classList.toggle('is-done', ok); b.querySelector('span').textContent = ok ? 'Copied' : 'Copy failed';
      setTimeout(() => { b.classList.remove('is-done'); b.querySelector('span').textContent = 'Copy'; }, 1600);
    });
  });

  /* ---------- Back to the blog: a short send-off before leaving ---------- */
  const back = document.querySelector('.back');
  if (back && !matchMedia('(prefers-reduced-motion: reduce)').matches) back.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); back.classList.add('is-going'); setTimeout(() => { location.href = back.href; }, 220);
  });
  addEventListener('pageshow', () => back && back.classList.remove('is-going'));

  /* ---------- Heading links ---------- */
  $$('#prose h2[id], #prose h3[id]').forEach(h => {
    const a = document.createElement('a'); a.className = 'anchor'; a.href = '#' + h.id;
    a.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"/></svg>';
    a.setAttribute('aria-label', 'Copy link to ' + h.textContent);
    a.addEventListener('click', async e => { e.preventDefault(); history.replaceState(null, '', '#' + h.id); await copyText(url + '#' + h.id); toast('Link to this section copied'); window.sdsScrollTo(scrollY + h.getBoundingClientRect().top - 96); });
    h.prepend(a);
  });

  /* ---------- Opened from a section link: spotlight that section ----------
     The section (its heading down to the next heading of the same or higher level) gets a ring and the
     rest of the page dims, like a guided tour. A click outside it, Esc, or scrolling well away ends it. */
  (function () {
    const spot = document.createElement('div'); spot.className = 'spot'; spot.setAttribute('aria-hidden', 'true'); document.body.appendChild(spot);
    let on = null, after = null;
    function range(h) {
      const lvl = +h.tagName[1], els = [h];
      for (let el = h.nextElementSibling; el; el = el.nextElementSibling) { if (/^H[1-6]$/.test(el.tagName) && +el.tagName[1] <= lvl) break; els.push(el); }
      return els;
    }
    function box(els) {
      let t = Infinity, l = Infinity, b = -Infinity, r = -Infinity;
      // the link icon sits outside the heading, keep it inside the box
      const pad = els.pad || 24, a = els[0].querySelector && els[0].querySelector('.anchor'); if (a) els = els.concat(a);
      els.flatMap(el => el.tagName === 'MARK' ? [...el.getClientRects()] : [el.getBoundingClientRect()]).forEach(q => { if (!q.height) return; t = Math.min(t, q.top); l = Math.min(l, q.left); b = Math.max(b, q.bottom); r = Math.max(r, q.right); });
      return { t: t + scrollY - pad, l: l + scrollX - pad, w: r - l + pad * 2, h: b - t + pad * 2 };
    }
    function paint() { if (!on) return; const q = box(on); Object.assign(spot.style, { top: q.t + 'px', left: q.l + 'px', width: q.w + 'px', height: q.h + 'px' }); }
    // els: the elements to ring; opts.pad: space round them; opts.onHide: runs when the spotlight ends
    function showEls(els, opts = {}) {
      hide(); els.pad = opts.pad; on = els; after = opts.onHide || null; paint();
      spot.classList.toggle('is-line', !!opts.line); spot.classList.add('is-on'); document.documentElement.classList.add('has-spot');
      const q = spot.getBoundingClientRect(), top = scrollY + q.top - Math.max(96, (innerHeight - q.height) / 2.4);
      requestAnimationFrame(() => window.sdsScrollTo ? window.sdsScrollTo(top) : scrollTo(0, top));
    }
    function show(id) {
      const h = id && document.getElementById(id); if (!h || !h.closest('#prose') || !/^H[23]$/.test(h.tagName)) return;
      showEls(range(h));
    }
    function hide() { if (!on) return; on = null; spot.classList.remove('is-on'); document.documentElement.classList.remove('has-spot'); const f = after; after = null; if (f) f(); }
    window.sdsSpot = { show: showEls, hide };
    document.addEventListener('pointerdown', e => {
      if (!on || e.target.closest('.anchor')) return;
      const r = spot.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) hide();
    });
    addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
    addEventListener('resize', paint);
    addEventListener('hashchange', () => show(decodeURIComponent(location.hash.slice(1))));
    // wait for fonts and the layout to settle, so the box fits the text
    const start = () => setTimeout(() => show(decodeURIComponent(location.hash.slice(1))), 250);
    document.fonts ? document.fonts.ready.then(start) : start();
  })();

  /* ---------- Next / previous post (by date) ---------- */
  const real = window.POSTS.filter(p => p.id < 100).sort((a, b) => b.date.localeCompare(a.date));
  const base = real.find(p => p.id === P.id % 100) || real[0], i = real.indexOf(base);
  const newer = real[i - 1], older = real[i + 1];
  const npHTML = (label, icon, p) => `<div class="np"><span class="t-ui-small">${label} <svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></span>${p ? `<a href="article.html?id=${p.id}" class="t-ui-medium">${esc(p.title)}</a>` : `<em class="t-ui-small">You are on the ${label === 'Next post' ? 'newest' : 'oldest'} post</em>`}</div>`;
  $('#nextprev').innerHTML = npHTML('Next post', '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>', newer) + npHTML('Previous post', '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>', older);

  /* ---------- Keep reading: same topics first, then the newest of the rest ---------- */
  const others = real.filter(p => p.id !== base.id);
  const score = p => p.topics.filter(t => base.topics.includes(t)).length;
  const picks = others.slice().sort((a, b) => score(b) - score(a) || b.date.localeCompare(a.date)).slice(0, 6);
  $('#moreSub').textContent = `If this one clicked, these will too. More on ${base.topics.join(' and ')} from the people at SDSLabs.`;
  $('#shelf').innerHTML = picks.map(window.cardHTML).join(''); window.mountCards($('#shelf'));
  /* Keep reading: a curved row. The middle card faces you; the others turn in toward it, like the inside of a ring.
     It is still a normal sideways scroll (trackpad, touch, keys), snapped to the middle; mouse users can drag it too.
     The middle card leans gently toward the pointer. */
  const shelf = $('#shelf'), prev = $('#shelfPrev'), next = $('#shelfNext'), cards = [...shelf.children];
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let mid = 0, tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  const centerOf = c => c.offsetLeft + c.offsetWidth / 2;
  const goTo = i => { i = Math.max(0, Math.min(cards.length - 1, i)); shelf.scrollTo({ left: centerOf(cards[i]) - shelf.clientWidth / 2, behavior: still ? 'auto' : 'smooth' }); };
  prev.addEventListener('click', () => goTo(mid - 1));
  next.addEventListener('click', () => goTo(mid + 1));
  // drag with the mouse (touch and trackpads already scroll natively)
  let drag = null, moved = false;
  shelf.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, left: shelf.scrollLeft }; moved = false;
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!moved && Math.abs(dx) > 4) { moved = true; shelf.classList.add('is-drag'); }
    if (moved) shelf.scrollLeft = drag.left - dx;
  });
  addEventListener('pointerup', () => {
    if (!drag) return; drag = null;
    if (moved) { shelf.classList.remove('is-drag'); const d = shelf.scrollLeft; requestAnimationFrame(() => { let best = 0, bd = 1e9; cards.forEach((c, i) => { const v = Math.abs(centerOf(c) - shelf.clientWidth / 2 - d); if (v < bd) { bd = v; best = i; } }); goTo(best); }); }
  });
  // a click on a side card brings it to the middle first; a click after a drag does nothing
  shelf.addEventListener('click', e => {
    if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; return; }
    const c = e.target.closest('.card'); if (!c) return; const i = cards.indexOf(c);
    if (i !== mid) { e.preventDefault(); e.stopPropagation(); goTo(i); }
  }, true);
  shelf.addEventListener('focusin', e => { const c = e.target.closest('.card'); if (c && cards.indexOf(c) !== mid) goTo(cards.indexOf(c)); });
  shelf.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); goTo(mid + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(mid - 1); } });
  if (fine && !still) {
    shelf.addEventListener('pointermove', e => {
      const c = cards[mid], r = c.getBoundingClientRect();
      if (drag || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { tilt.tx = tilt.ty = 0; return; }
      tilt.ty = ((e.clientX - r.left) / r.width - 0.5) * 12; tilt.tx = -((e.clientY - r.top) / r.height - 0.5) * 9;
    });
    shelf.addEventListener('pointerleave', () => { tilt.tx = tilt.ty = 0; });
  }
  function paintShelf() {
    const half = shelf.clientWidth / 2, sl = shelf.scrollLeft, step = cards.length > 1 ? centerOf(cards[1]) - centerOf(cards[0]) : 1;
    tilt.x += (tilt.tx - tilt.x) * 0.12; tilt.y += (tilt.ty - tilt.y) * 0.12;
    let best = 0, bd = 1e9;
    cards.forEach((c, i) => {
      const d = (centerOf(c) - sl - half) / step, a = Math.abs(d);
      if (a < bd) { bd = a; best = i; }
      if (still) return;
      const k = Math.min(a, 1.6), sign = Math.sign(d);
      const rotY = -sign * Math.min(a, 1.2) * (half < 320 ? 14 : 34), scale = 1 - k * 0.07, z = -k * 40, near = Math.max(0, 1 - a);
      const ry = rotY + tilt.y * near, rx = tilt.x * near;
      c.style.transform = `perspective(1100px) translateZ(${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      c.style.opacity = (1 - Math.max(0, a - 1.3) * 0.6).toFixed(3);
      c.style.zIndex = String(100 - Math.round(a * 10));
    });
    if (best !== mid) { mid = best; cards.forEach((c, i) => c.classList.toggle('is-mid', i === mid)); }
    prev.disabled = mid === 0; next.disabled = mid === cards.length - 1;
    requestAnimationFrame(paintShelf);
  }
  cards.forEach((c, i) => c.classList.toggle('is-mid', i === 0));
  requestAnimationFrame(paintShelf);

  /* Card → article: give the clicked card's picture the same name as the big picture, so it morphs */
  document.addEventListener('click', e => { const a = e.target.closest('.card__title a'); if (!a) return; const art = a.closest('.card').querySelector('.card__art'); $('#art').style.viewTransitionName = 'none'; art.style.viewTransitionName = 'hero-art'; });
  addEventListener('pageshow', () => { $('#art').style.viewTransitionName = ''; $$('.card__art').forEach(a => a.style.viewTransitionName = ''); });

})();
