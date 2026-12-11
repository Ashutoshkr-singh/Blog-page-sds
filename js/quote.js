// Quote a line: select text in the article and a small "Quote" button appears. Press it and the selection is
// cut out along a dashed line, lifts off the page and drops into a chip at the bottom, ready to copy or share
// as a link to that exact line. Opening such a link marks the line and spotlights it (click outside to clear).
//
// Link format: article.html?id=1#q=B.S.E  (B = which paragraph or list item, S..E = character range in it)
(function () {
  const prose = document.getElementById('prose'); if (!prose) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BLOCKS = 'p, li';
  const blocks = () => [...prose.querySelectorAll(BLOCKS)].filter(b => !b.closest('.chart, pre, figure'));
  const base = () => location.href.split('#')[0];
  const toast = m => typeof window.toast === 'function' && window.toast(m);
  const ease = 'cubic-bezier(.22,1,.36,1)';
  const SCISSORS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/></svg>';
  const ICON = {
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>'
  };

  /* ---------- text offsets inside a block ---------- */
  function offsetIn(block, node, off) { const r = document.createRange(); r.setStart(block, 0); r.setEnd(node, off); return r.toString().length; }
  function rangeAt(block, s, e) {       // a Range covering characters s..e of the block's text
    const w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT); let n, pos = 0; const r = document.createRange(); let started = false;
    while ((n = w.nextNode())) {
      const len = n.data.length;
      if (!started && s <= pos + len) { r.setStart(n, s - pos); started = true; }
      if (started && e <= pos + len) { r.setEnd(n, e - pos); return r; }
      pos += len;
    }
    return started ? (r.setEndAfter(block.lastChild), r) : null;
  }
  // wrap a Range in <mark>s, one per text node, so it works across bold, code and links
  function markRange(r, cls) {
    const out = [], w = document.createTreeWalker(r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentNode, NodeFilter.SHOW_TEXT);
    const nodes = []; let n; while ((n = w.nextNode())) if (r.intersectsNode(n)) nodes.push(n);
    nodes.forEach(t => {
      let a = t === r.startContainer ? r.startOffset : 0, b = t === r.endContainer ? r.endOffset : t.data.length; if (b <= a) return;
      if (b < t.data.length) t.splitText(b); if (a > 0) t = t.splitText(a);
      const m = document.createElement('mark'); m.className = cls; t.replaceWith(m); m.appendChild(t); out.push(m);
    });
    return out;
  }
  const unmark = ms => ms.forEach(m => { const p = m.parentNode; if (!p) return; while (m.firstChild) p.insertBefore(m.firstChild, m); m.remove(); p.normalize(); });

  /* ---------- the "Quote" button over a selection ---------- */
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'cutbtn t-ui-small'; btn.hidden = true;
  btn.innerHTML = SCISSORS + '<span>Quote</span>'; document.body.appendChild(btn);
  let pick = null;                      // { block, b, s, e, text, range }
  function readSelection() {
    const sel = getSelection(); if (!sel.rangeCount || sel.isCollapsed) return null;
    const r = sel.getRangeAt(0), el = n => (n.nodeType === 1 ? n : n.parentNode);
    const b1 = el(r.startContainer).closest(BLOCKS), b2 = el(r.endContainer).closest(BLOCKS);
    if (!b1 || b1 !== b2 || !prose.contains(b1)) return null;
    const list = blocks(), b = list.indexOf(b1); if (b < 0) return null;
    let s = offsetIn(b1, r.startContainer, r.startOffset), e = offsetIn(b1, r.endContainer, r.endOffset);
    const full = b1.textContent; while (s < e && /\s/.test(full[s])) s++; while (e > s && /\s/.test(full[e - 1])) e--;
    const text = full.slice(s, e); if (text.length < 3) return null;
    return { block: b1, b, s, e, text, range: rangeAt(b1, s, e) };
  }
  function placeBtn() {
    pick = readSelection(); if (!pick) { btn.hidden = true; return; }
    const q = pick.range.getBoundingClientRect(), touch = matchMedia('(pointer: coarse)').matches;
    btn.hidden = false;
    const w = btn.offsetWidth, h = btn.offsetHeight;
    const x = Math.max(8, Math.min(innerWidth - w - 8, q.left + q.width / 2 - w / 2));
    const y = touch || q.top < 80 ? q.bottom + 12 : q.top - h - 10;     // below on phones (the system menu sits above)
    btn.style.left = x + 'px'; btn.style.top = y + 'px';
    if (!reduced) btn.animate([{ opacity: 0, transform: 'translateY(4px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: ease });
  }
  prose.addEventListener('pointerup', () => setTimeout(placeBtn, 10));
  prose.addEventListener('keyup', e => { if (e.shiftKey || e.key === 'Shift') placeBtn(); });
  document.addEventListener('selectionchange', () => { if (!btn.hidden && getSelection().isCollapsed) btn.hidden = true; });
  addEventListener('scroll', () => { if (!btn.hidden) btn.hidden = true; }, { passive: true });
  btn.addEventListener('pointerdown', e => e.preventDefault());          // keep the selection while clicking
  btn.addEventListener('click', () => { if (pick) cut(pick); });

  /* ---------- the cut ---------- */
  const dock = document.createElement('div'); dock.className = 'qchip'; dock.hidden = true; dock.setAttribute('role', 'status');
  document.body.appendChild(dock);
  let current = null;
  const link = p => `${base()}#q=${p.b}.${p.s}.${p.e}`;
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (er) {} t.remove(); return ok; }
  }
  function fillDock(p) {
    const short = p.text.length > 90 ? p.text.slice(0, 88).trimEnd() + '…' : p.text;
    dock.innerHTML = `<span class="qchip__text t-small">“${short.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}”</span>
      <button type="button" class="qchip__btn t-ui-small" data-act="copy">${ICON.link}<span>Copy link</span></button>
      ${navigator.share ? `<button type="button" class="qchip__btn t-ui-small" data-act="share">${ICON.share}<span>Share</span></button>` : ''}
      <button type="button" class="qchip__x" data-act="close" aria-label="Close">${ICON.close}</button>`;
  }
  dock.addEventListener('click', async e => {
    const a = e.target.closest('[data-act]'); if (!a || !current) return;
    if (a.dataset.act === 'copy') { if (await copy(link(current))) toast('Link to this line copied'); }
    if (a.dataset.act === 'share') { try { await navigator.share({ title: document.title, text: `“${current.text}”`, url: link(current) }); } catch (er) {} }
    if (a.dataset.act === 'close') closeDock();
  });
  function closeDock() {
    if (dock.hidden) return;
    const done = () => { dock.hidden = true; current = null; };
    reduced ? done() : dock.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%, 12px)' }], { duration: 180, easing: 'ease-in' }).onfinish = done;
  }
  addEventListener('keydown', e => { if (e.key === 'Escape') closeDock(); });

  // Scissors drawn as two blades that open and close while cutting
  const SNIP = `<svg viewBox="0 0 40 24" aria-hidden="true">
    <g class="qsc__a"><path d="M18 12 39 7.5" /><circle cx="9" cy="6" r="5"/></g>
    <g class="qsc__b"><path d="M18 12 39 16.5" /><circle cx="9" cy="18" r="5"/></g><circle class="qsc__pin" cx="18" cy="12" r="1.6"/></svg>`;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const rr = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}z`;
  const lineRects = ms => { const out = []; ms.forEach(m => [...m.getClientRects()].forEach(q => { if (q.width < 1) return; const l = out.find(o => Math.abs(o.top - q.top) < 4); if (l) { l.left = Math.min(l.left, q.left); l.right = Math.max(l.right, q.right); l.bottom = Math.max(l.bottom, q.bottom); } else out.push({ left: q.left, right: q.right, top: q.top, bottom: q.bottom }); })); return out; };

  // The cut, after the reference: gaps open round the words and a dashed cut line appears; the scissors run
  // along the top, then back along the bottom; the strip peels up from its right end like paper and comes
  // free, leaving an empty dashed slot; then it drops into the chip at the bottom and the text closes up.
  async function cut(p) {
    btn.hidden = true; current = p; fillDock(p);
    getSelection().removeAllRanges();
    if (reduced) { dock.hidden = false; return; }
    const ms = markRange(rangeAt(p.block, p.s, p.e), 'qpiece');
    if (!ms.length) { dock.hidden = false; return; }
    ms[0].classList.add('is-first'); ms[ms.length - 1].classList.add('is-last');
    // 1. gaps open, the cut line shows
    p.block.classList.add('qcutting'); await wait(20); p.block.classList.add('is-open');
    await wait(220);
    // 2. the strip: a copy of the paragraph, clipped to just the cut words, laid exactly over it
    const br = p.block.getBoundingClientRect(), lines = lineRects(ms), pad = 4;
    const wrap = document.createElement('div'); wrap.className = 'qstrip';
    Object.assign(wrap.style, { left: br.left + 'px', top: br.top + 'px', width: br.width + 'px', height: br.height + 'px' });
    // same classes (so the same gaps) and the same type as the paragraph, since it now sits outside the article
    const copyEl = p.block.cloneNode(true), cs = getComputedStyle(p.block); copyEl.classList.add('qstrip__in');
    Object.assign(copyEl.style, { font: cs.font, letterSpacing: cs.letterSpacing, color: cs.color, margin: 0, width: '100%', listStyle: 'none' });
    copyEl.style.clipPath = `path('${lines.map(l => rr(l.left - br.left - pad, l.top - br.top - 1, l.right - l.left + pad * 2, l.bottom - l.top + 2, 5)).join(' ')}')`;
    wrap.appendChild(copyEl); document.body.appendChild(wrap);
    const L = lines[0], Z = lines[lines.length - 1];
    const hx = L.left - pad - br.left, hy = L.bottom - br.top;                      // the hinge: bottom-left of the strip
    wrap.style.transformOrigin = `${hx}px ${hy}px`;
    p.block.classList.add('is-cut');                                               // the page keeps an empty dashed slot
    // 3. scissors: along the top (left to right), down the end, back along the bottom (right to left)
    const sc = document.createElement('div'); sc.className = 'qsc'; sc.innerHTML = SNIP; document.body.appendChild(sc);
    const x0 = L.left - pad - 6, x1 = Math.max(L.right, Z.right) + pad, yT = L.top - 2, yB = Z.bottom + 2;
    sc.classList.add('is-snipping');                                               // blades open and close (CSS)
    const span = x1 - x0, tTop = Math.max(380, Math.min(700, span * 2.2)), tBot = tTop * 0.9;
    const pos = (x, y, deg) => `translate(${x}px, ${y}px) translate(-11px, -12px) rotate(${deg}deg)`;
    sc.animate([{ transform: pos(x0, yT, 0) }, { transform: pos(x1, yT, 0) }], { duration: tTop, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' });
    await wait(tTop);
    sc.animate([{ transform: pos(x1, yT, 0) }, { transform: pos(x1 + 4, yB, 90) }, { transform: pos(x1, yB, 180) }], { duration: 160, easing: 'ease-in-out', fill: 'forwards' });
    await wait(160);
    sc.animate([{ transform: pos(x1, yB, 180) }, { transform: pos(x0, yB, 180) }], { duration: tBot, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' });
    // the strip peels up from its right end while the bottom is cut
    wrap.animate([{ transform: 'none' }, { transform: 'translateY(-2px) rotate(-3deg)', offset: 0.5 }, { transform: 'translateY(-6px) rotate(-7deg)' }],
      { duration: tBot, easing: 'cubic-bezier(.3,.1,.4,1)', fill: 'forwards' });
    wrap.classList.add('is-lifted');
    await wait(tBot);
    // 4. free: the scissors leave, the strip settles, lifted off the page
    sc.classList.remove('is-snipping');
    sc.animate([{ opacity: 1 }, { opacity: 0, transform: pos(x0 - 24, yB + 10, 200) }], { duration: 220, fill: 'forwards' }).onfinish = () => sc.remove();
    wrap.animate([{ transform: 'translateY(-6px) rotate(-7deg)' }, { transform: 'translate(2px, -12px) rotate(-1.5deg)' }], { duration: 320, easing: ease, fill: 'forwards' });
    await wait(480);
    // 5. into the chip at the bottom; the text closes back up
    dock.hidden = false; dock.style.visibility = 'hidden';
    const d = dock.getBoundingClientRect(), cx = (L.left + Z.right) / 2, cy = (L.top + Z.bottom) / 2;
    const dx = d.left + d.width / 2 - cx, dy = d.top + d.height / 2 - cy;
    wrap.style.transformOrigin = `${cx - br.left}px ${cy - br.top}px`;
    wrap.animate([{ transform: 'translate(2px, -12px) rotate(-1.5deg)', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) rotate(2deg) scale(.5)`, opacity: 0 }],
      { duration: 560, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).onfinish = () => {
      wrap.remove(); dock.style.visibility = '';
      dock.animate([{ transform: 'translate(-50%, 0) scale(.92)', opacity: 0 }, { transform: 'translate(-50%, 0) scale(1.02)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%, 0) scale(1)', opacity: 1 }], { duration: 260, easing: ease });
    };
    await wait(200);
    p.block.classList.remove('is-cut', 'is-open');
    await wait(260); p.block.classList.remove('qcutting'); unmark(ms);
  }

  /* ---------- opened from a line link: only that text stays lit, the rest of the page dims ---------- */
  let hit = [], veil = null;
  function paintVeil() {
    if (!veil) return;
    const W = document.documentElement.scrollWidth, H = document.documentElement.scrollHeight, pad = 2;
    veil.setAttribute('width', W); veil.setAttribute('height', H); veil.style.width = W + 'px'; veil.style.height = H + 'px';   // beat the site-wide icon size veil.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const holes = lineRects(hit).map(l => rr(l.left + scrollX - pad, l.top + scrollY - pad + 1, l.right - l.left + pad * 2, l.bottom - l.top + pad * 2 - 2, 4));
    veil.querySelector('.qveil__dim').setAttribute('d', `M0 0H${W}V${H}H0Z ` + holes.join(' '));
  }
  function clearHit() {
    if (!veil) return; const v = veil; veil = null;
    v.classList.remove('is-on'); setTimeout(() => v.remove(), 450);
    unmark(hit); hit = [];
  }
  function openFromHash() {
    const m = /^#q=(\d+)\.(\d+)\.(\d+)$/.exec(location.hash); if (!m) return;
    const block = blocks()[+m[1]]; if (!block) return;
    const r = rangeAt(block, +m[2], Math.min(+m[3], block.textContent.length)); if (!r) return;
    clearHit(); hit = markRange(r, 'qhit'); if (!hit.length) return;
    veil = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); veil.setAttribute('class', 'qveil'); veil.setAttribute('aria-hidden', 'true');
    veil.innerHTML = '<path class="qveil__dim" fill-rule="evenodd"/>';
    document.body.appendChild(veil); paintVeil();
    requestAnimationFrame(() => veil && veil.classList.add('is-on'));
    const q = hit[0].getBoundingClientRect(), top = scrollY + q.top - innerHeight * 0.38;
    window.sdsScrollTo ? window.sdsScrollTo(top) : scrollTo(0, top);
  }
  // a click anywhere but on the lit text brings the page back
  document.addEventListener('pointerdown', e => {
    if (!veil) return;
    const on = lineRects(hit).some(l => e.clientX >= l.left - 6 && e.clientX <= l.right + 6 && e.clientY >= l.top - 6 && e.clientY <= l.bottom + 6);
    if (!on) clearHit();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') clearHit(); });
  addEventListener('resize', paintVeil);
  addEventListener('hashchange', openFromHash);
  const start = () => setTimeout(openFromHash, 300);
  document.fonts ? document.fonts.ready.then(start) : start();
})();
