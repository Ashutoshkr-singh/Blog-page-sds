// Post card, shared by the home page and the article page.
// - Picture area: a small 3D scene about the post (scenes.js). Without WebGL it keeps the flat illustration.
// - Who wrote it: a small round avatar per author (overlapping when there are several) and their names.
// - Tilt: the card face leans a few degrees toward the cursor. Only the face moves; the card's box
//   (what the mouse is over) stays still, so hovering never flickers.
(function () {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const initials = n => n.split(' ').map(w => w[0]).slice(0, 2).join('');
  window.postAuthors = p => p.authors || [p.author];

  // one author: full name. Several: first names, "Aarav, Riya & Ishaan" (full names in the tooltip)
  function byline(names) {
    if (names.length === 1) return names[0];
    const first = names.map(n => n.split(' ')[0]);
    return first.slice(0, -1).join(', ') + ' & ' + first[first.length - 1];
  }

  window.cardHTML = function (p) {
    const names = window.postAuthors(p);
    return `<article class="card" data-id="${p.id}">
      <div class="card__in">
        <div class="card__art" data-scene>${window.cardArt(p)}</div>
        <div class="card__body">
          <div class="meta">
            <span class="who" title="${esc(names.join(', '))}">
              <span class="who__avs" aria-hidden="true">${names.slice(0, 3).map((n, i) => `<span class="av av--${i % 4}">${esc(initials(n))}</span>`).join('')}</span>
              <span class="who__name t-ui-small"><span class="sr">By </span>${esc(byline(names))}</span>
            </span><i></i><span class="meta__read t-label">${p.read} min read</span>
          </div>
          <h3 class="card__title t-h4"><a href="article.html?id=${p.id}">${esc(p.title)}</a></h3>
          <p class="card__sum t-small">${esc(p.sum)}</p>
          <div class="tags">${p.topics.map(t => `<span class="tag t-label">${esc(t)}</span>`).join('')}</div>
        </div>
      </div></article>`;
  };

  // after cards are added to the page: start their 3D pictures
  window.mountCards = function (root) {
    const posts = window.POSTS || [];
    root.querySelectorAll('.card').forEach(c => {
      const p = posts.find(x => x.id === +c.dataset.id), art = c.querySelector('.card__art');
      if (p && art && window.sdsScenes) window.sdsScenes.mount(art, p);
    });
  };

  /* ---------- Tilt toward the cursor ---------- */
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduced) return;
  const MAX = 5;                                  // degrees: subtle on purpose
  const live = new Map();                         // card -> { x, y, tx, ty }
  let raf = 0, over = null;
  const st = c => { let s = live.get(c); if (!s) { s = { x: 0, y: 0, tx: 0, ty: 0 }; live.set(c, s); } return s; };
  function aim(card, e) {
    const r = card.getBoundingClientRect(), s = st(card);
    const u = (e.clientX - r.left) / r.width - 0.5, v = (e.clientY - r.top) / r.height - 0.5;
    s.ty = u * 2 * MAX; s.tx = -v * 2 * MAX;      // lean toward the cursor
    if (!raf) raf = requestAnimationFrame(step);
  }
  function release(card) { const s = live.get(card); if (s) { s.tx = 0; s.ty = 0; if (!raf) raf = requestAnimationFrame(step); } }
  function step() {
    raf = 0;
    live.forEach((s, card) => {
      s.x += (s.tx - s.x) * 0.12; s.y += (s.ty - s.y) * 0.12;
      const face = card.querySelector('.card__in'), art = card.querySelector('.card__art');
      const done = !s.tx && !s.ty && Math.abs(s.x) < 0.02 && Math.abs(s.y) < 0.02;
      if (face) face.style.transform = done ? '' : `perspective(1000px) rotateX(${s.x.toFixed(2)}deg) rotateY(${s.y.toFixed(2)}deg)`;
      if (art && window.sdsScenes) window.sdsScenes.tilt(art, s.x / MAX, s.y / MAX);
      if (done || !card.isConnected) live.delete(card);
    });
    if (live.size) raf = requestAnimationFrame(step);
  }
  addEventListener('pointermove', e => {
    const card = e.target.closest && e.target.closest('.card');
    if (card !== over) { if (over) release(over); over = card; }
    if (card && card.querySelector('.card__in')) aim(card, e);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (over) release(over); over = null; });
})();
