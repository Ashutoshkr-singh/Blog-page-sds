// Reading ruler, pinned to the right edge of the screen (like makingsoftware.com, made ours).
// At rest: just ticks and a small red line with how much you've read (0.00 → 1.00).
// Hover: section names fade in one after another, the ticks under the pointer grow, the number hides.
// Click a tick (or drag) to jump. Small screens get a top reading bar + a Contents button instead.
(function () {
  const $ = s => document.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ruler = $('#ruler'), ticksEl = $('#ticks'), labelsEl = $('#labels'), needle = $('#needle'), pctEl = $('#pct');
  const start = $('#tldr'), prose = $('#prose'), more = document.querySelector('.more');
  const STEP = 8;                                       // one tick every 8px (4px grid)
  const snd = () => window.sdsSound;
  const OFF = 96;                                      // where a heading lands when you jump to it

  const secs = [{ el: start, name: 'In short', id: 'tldr' }, ...[...prose.querySelectorAll('h2[id]')].map(h => ({ el: h, name: h.textContent.trim(), id: h.id }))];

  let over = false, top0 = 0, top1 = 1, H = 0, ticks = [], labels = [], p = 0, shown = 0, cur = -1, hot = -1, hoverY = null, drag = false, lastNotch = -1;
  const docTop = el => el.getBoundingClientRect().top + scrollY;
  const clamp = v => Math.max(0, Math.min(1, v));
  const toP = y => clamp((y - top0) / (top1 - top0));          // scroll position → 0..1 (article only)
  const toY = q => top0 + q * (top1 - top0);
  const secP = s => toP(docTop(s.el) - OFF);

  function measure() {
    top0 = docTop(start) - OFF;
    top1 = Math.max(top0 + 1, docTop(prose) + prose.offsetHeight - innerHeight + 120);
    H = ruler.clientHeight;
    const n = Math.max(2, Math.floor(H / STEP) + 1);
    const majors = new Set(secs.map(s => Math.round(secP(s) * (n - 1))));
    ticksEl.innerHTML = ''; ticks = [];
    for (let i = 0; i < n; i++) {
      const t = document.createElement('i'); t.className = 'tk' + (majors.has(i) ? ' is-major' : '');
      t.style.top = (i * STEP) + 'px'; ticksEl.appendChild(t); ticks.push(t);
    }
    // section names: never wider than the empty space right of the text, wrapped, spaced by their real height
    const gutter = innerWidth - prose.getBoundingClientRect().right - 40 - 48;
    ruler.style.setProperty('--rl-max', Math.max(96, Math.min(200, gutter)) + 'px');
    labelsEl.innerHTML = ''; labels = [];
    secs.forEach((s, k) => {
      const a = document.createElement('a'); a.className = 'rl t-label'; a.href = '#' + s.id; a.textContent = s.name;
      a.style.transitionDelay = (k * 50) + 'ms';
      a.addEventListener('click', e => { e.preventDefault(); go(secP(s)); });
      labelsEl.appendChild(a); labels.push(a);
    });
    let lastY = -99, lastH = 0;
    labels.forEach((a, k) => {
      const h = a.offsetHeight, want = Math.round(secP(secs[k]) * (n - 1)) * STEP;
      const y = Math.max(want, lastY + lastH / 2 + h / 2 + 6); a.style.top = y + 'px'; lastY = y; lastH = h;
    });
    labels.forEach((l, k) => l.classList.toggle('is-on', k === cur));
    $('#tocSheet').innerHTML = secs.map(s => `<a href="#${s.id}" data-id="${s.id}">${s.name}</a>`).join('');
  }

  function go(q, instant) { const y = toY(q) + 1; if (instant || !window.sdsScrollTo) window.sdsLenis ? window.sdsLenis.scrollTo(y, { immediate: true }) : scrollTo(0, y); else window.sdsScrollTo(y); }

  // ---------- hover / click / drag ----------
  const yIn = e => clamp((e.clientY - ruler.getBoundingClientRect().top) / H) * H;
  ruler.addEventListener('pointermove', e => {
    if (!drag && !e.movementX && !e.movementY) return;           // page scrolled under a still mouse: not a hover
    if (e.pointerType === 'mouse') over = true;                  // names stay open while the mouse is anywhere on the ruler
    if (e.target.closest('.rl')) { hoverY = null; hot = -1; return; }   // over a name: no magnify
    if (e.pointerType !== 'mouse' && !drag) return;
    hoverY = yIn(e);
    const ti = Math.round(hoverY / STEP);
    if (ti !== hot) { hot = ti; snd() && snd().tiny && snd().tiny(ticks[ti] && ticks[ti].classList.contains('is-major') ? 1 : 0); }
    if (drag) go(hoverY / H, true);
  });
  ruler.addEventListener('pointerleave', () => { over = false; if (!drag) { hoverY = null; hot = -1; } });
  ruler.addEventListener('pointerdown', e => {
    if (e.target.closest('.rl')) return;
    drag = true; ruler.classList.add('is-drag'); ruler.setPointerCapture(e.pointerId);
    hoverY = yIn(e); go(hoverY / H, true);
  });
  const endDrag = e => { if (!drag) return; drag = false; ruler.classList.remove('is-drag'); if (e.pointerType !== 'mouse') { hoverY = null; hot = -1; } };
  ruler.addEventListener('pointerup', endDrag); ruler.addEventListener('pointercancel', endDrag);

  // ---------- small screens: contents button ----------
  const tocBtn = $('#tocBtn'), sheet = $('#tocSheet');
  const openToc = o => { sheet.classList.toggle('is-open', o); tocBtn.setAttribute('aria-expanded', o); };
  tocBtn.addEventListener('click', e => { e.stopPropagation(); openToc(!sheet.classList.contains('is-open')); });
  document.addEventListener('click', e => {
    const a = e.target.closest('#tocSheet a');
    if (a) { e.preventDefault(); go(secP(secs.find(x => x.id === a.dataset.id))); }
    if (!e.target.closest('#tocBtn')) openToc(false);
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') openToc(false); });

  // ---------- every frame ----------
  // how fast the page is moving (px per ms, smoothed): slow = reading, fast = skimming. The tick gets louder with speed.
  let lastY = scrollY, lastT = performance.now(), speed = 0;
  function frame() {
    const nowT = performance.now(), dtT = Math.max(1, nowT - lastT), v = Math.abs(scrollY - lastY) / dtT;
    speed += (v - speed) * (v > speed ? 0.35 : 0.08); lastY = scrollY; lastT = nowT;
    p = toP(scrollY);
    shown = reduced || drag ? p : shown + (p - shown) * 0.25;
    if (Math.abs(p - shown) < 0.0005) shown = p;
    const y = shown * H;
    needle.style.transform = `translateY(${y.toFixed(1)}px)`;
    pctEl.textContent = p.toFixed(2);
    for (let i = 0; i < ticks.length; i++) {
      const ty = i * STEP, t = ticks[i];
      const s = hoverY === null || reduced ? 1 : 1 + 1.2 * Math.exp(-Math.pow((ty - hoverY) / 18, 2));   // gentle dock swell
      if (t._s !== s) { t.style.transform = `scaleX(${s.toFixed(3)})`; t._s = s; }
      const past = ty <= y; if (t._p !== past) { t.classList.toggle('is-past', past); t._p = past; }
      const h = hoverY !== null && i === hot; if (t._h !== h) { t.classList.toggle('is-hot', h); t._h = h; }
    }
    ruler.classList.toggle('is-hover', over || drag);
    // fade away once the article is over (so it never sits on top of "Keep reading" or the footer)
    // look a little ahead (where a fast scroll is heading), so it is gone before the section arrives
    const ahead = window.sdsLenis ? Math.max(0, window.sdsLenis.targetScroll - scrollY) : 0;
    const away = more.getBoundingClientRect().top - ahead < innerHeight * 1.05;
    ruler.classList.toggle('is-away', away);
    // the floating contents button also waits until reading has started, so it never covers the "In short" box
    const prose = document.getElementById('prose'), early = prose && prose.getBoundingClientRect().top > innerHeight * 0.5;
    tocBtn.classList.toggle('is-away', away || early);
    // scroll ratchet: one soft click each time the number changes (0.01 steps), a firmer one on every 0.10
    // (sound starts after the first click on the page)
    const notch = Math.round(p * 100);
    if (notch !== lastNotch) { if (lastNotch !== -1 && hoverY === null && !drag) snd() && snd().tiny && snd().tiny(notch % 10 === 0 ? 1 : 0, speed); lastNotch = notch; }
    // current section (same rule as the needle)
    let c = 0; secs.forEach((s, k) => { if (p + 0.004 >= secP(s)) c = k; });
    if (c !== cur) {
      if (cur !== -1 && !drag) snd() && snd().tiny && snd().tiny(2, speed);
      cur = c;
      labels.forEach((l, k) => l.classList.toggle('is-on', k === c));
      document.querySelectorAll('#tocSheet a').forEach((a, k) => a.classList.toggle('is-on', k === c));
      $('#tocNow').textContent = secs[c].name;
    }
    $('#readbar').style.transform = `scaleX(${p.toFixed(4)})`;
    $('#ring').style.strokeDashoffset = (69.1 * (1 - p)).toFixed(2);
    requestAnimationFrame(frame);
  }

  // scrolling with the wheel never opens the names; only moving the mouse over the ruler does
  addEventListener('wheel', () => { if (!drag) { over = false; hoverY = null; hot = -1; } }, { passive: true });
  addEventListener('resize', measure);
  document.fonts.ready.then(measure);
  addEventListener('load', measure);
  new ResizeObserver(measure).observe(prose);
  measure(); requestAnimationFrame(frame);
})();
