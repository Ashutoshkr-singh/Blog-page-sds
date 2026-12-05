// Menu dial: scroll (or arrow keys) to move the page names under the red needle. Click / Enter opens that page.
(function () {
  const dial = document.getElementById('dial'); if (!dial) return;
  const track = dial.querySelector('.dial__track');
  const pages = window.SITE_PAGES;
  const URLS = { Projects: 'page.html?p=Projects', News: 'page.html?p=News', Blog: 'index.html', About: 'page.html?p=About', Contact: 'page.html?p=Contact' };
  const here = document.body.dataset.page || 'Blog';
  let cur = Math.max(0, pages.indexOf(here)), acc = 0, lastStep = 0;
  track.innerHTML = pages.map(p => `<span>${p}</span>`).join('');
  const spans = [...track.children];

  const snd = () => window.sdsSound;
  function set(i, animate = true) {
    const prev = cur;
    if (animate && (i < 0 || i > pages.length - 1)) {            // tried to go past the first/last page
      snd() && snd().edge();
      track.animate([{ translate: '0 0' }, { translate: `${i < 0 ? 4 : -4}px 0` }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      return;
    }
    cur = Math.max(0, Math.min(pages.length - 1, i));
    if (animate && cur !== prev && snd()) snd().tick(cur);
    const s = spans[cur];
    track.style.transition = animate ? 'transform var(--duration-slow) var(--ease-spring)' : 'none';
    track.style.transform = `translateX(${-(s.offsetLeft + s.offsetWidth / 2)}px)`;
    spans.forEach((el, k) => el.classList.toggle('is-on', k === cur));
    dial.setAttribute('aria-valuenow', cur); dial.setAttribute('aria-valuetext', pages[cur]);
    dial.classList.toggle('is-away', pages[cur] !== here);
    const hint = dial.querySelector('.dial__hint');
    if (hint) hint.textContent = pages[cur] === here ? 'Scroll to browse pages' : `Click to open ${pages[cur]}`;
  }
  dial.addEventListener('wheel', e => {
    e.preventDefault(); e.stopPropagation();
    acc += e.deltaY + e.deltaX; const now = performance.now();
    if (Math.abs(acc) > 30 && now - lastStep > 140) { set(cur + Math.sign(acc)); acc = 0; lastStep = now; }
  }, { passive: false });
  dial.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); set(cur + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); set(cur - 1); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
  });
  dial.addEventListener('click', open);
  function open() {
    const target = pages[cur];
    if (target === here) { dial.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0)' }], { duration: 360 }); return; }
    snd() && snd().open();
    dial.classList.add('is-going');
    setTimeout(() => { location.href = URLS[target]; }, 180);
  }
  document.fonts.ready.then(() => set(cur, false));
})();
